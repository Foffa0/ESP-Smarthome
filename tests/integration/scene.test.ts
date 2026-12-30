import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from "vitest";
import { POST as activate } from "@app/api/scene/activateScene/route";
import { POST as deleteScene } from "@app/api/scene/deleteScene/route";
import { POST as setScene } from "@app/api/scene/setScene/route";
import { POST as updateScene } from "@app/api/scene/updateScene/route";
import { getMqtt } from "@lib/mqtt";
import { brokerDown, connectSite, db, post, resetDb, seedLight, seedPlug, until } from "../helpers";
import { FakeEsp } from "../sim/esp";
import { FakeShelly } from "../sim/shelly";

let count = 0;
let stop: (() => Promise<void>)[] = [];
const wait = () => new Promise((resolve) => setTimeout(resolve, 200));
const light = (id: number) => db.device.findUniqueOrThrow({ where: { id } });
const look = (n: number) => ({ mode: 0, parameter: `${n},${n},${n}`, brightness: n });

beforeAll(connectSite);
afterAll(() => getMqtt().endAsync());
beforeEach(resetDb);
afterEach(async () => {
    await Promise.all(stop.map((s) => s()));
    stop = [];
});

// A plug that is already known and online
const plugIn = async (name: string, on: boolean) => {
    const shelly = new FakeShelly(`scene-${++count}`);
    shelly.on = on;
    stop.push(() => shelly.stop());
    const { id } = await seedPlug({ name, mqttPrefix: shelly.prefix, on: null, online: false });
    await shelly.connect();
    await until(async () => (await db.plug.findUniqueOrThrow({ where: { id } })).on === on);
    // The site asks a plug for its state when it comes online
    await until(() => shelly.commands.length > 0);
    shelly.commands = [];
    return { id, shelly };
};

// A light that is already known and connected
const lightUp = async (id: number, plugId: number | null = null) => {
    const esp = new FakeEsp(id);
    stop.push(() => esp.stop());
    await esp.connect();
    await until(async () => (await db.device.count({ where: { id } })) === 1);
    await db.device.update({ where: { id }, data: { plugId } });
    return esp;
};

const scene = (looks: Record<number, number>, plugs: Record<number, boolean> = {}, controlsPlugs = true) => db.scene.create({
    data: {
        name: "Movie", fadeTime: 20, dimmerFadeTime: 10, controlsPlugs,
        devices: { create: Object.entries(looks).map(([id, n]) => ({ deviceId: Number(id), ...look(n) })) },
        plugs: { create: Object.entries(plugs).map(([id, on]) => ({ plugId: Number(id), on })) },
    },
});

it("saves looks and the last known state of plugs", async () => {
    const on = await seedPlug({ name: "On", mqttPrefix: "a" });
    const offline = await seedPlug({ name: "Offline", mqttPrefix: "b", on: false, online: false });
    await seedPlug({ name: "New", mqttPrefix: "c", on: null });
    await seedLight({ id: 1, ...look(7), plugId: on.id });
    expect((await post(setScene, { name: "Movie", fadeTime: 5, dimmerFadeTime: 6, controlsPlugs: true })).status).toBe(200);
    const saved = await db.scene.findFirstOrThrow({ include: { devices: true, plugs: { orderBy: { plugId: "asc" } } } });
    expect(saved).toMatchObject({ name: "Movie", fadeTime: 5, dimmerFadeTime: 6, controlsPlugs: true });
    expect(saved.devices).toMatchObject([{ deviceId: 1, ...look(7) }]);
    expect(saved.plugs.map((p) => [p.plugId, p.on])).toEqual([[on.id, true], [offline.id, false]]);
});

it("switches plugs, saves all looks, and sends them with the scene's fades", async () => {
    const a = await plugIn("A", true);
    const b = await plugIn("B", true);
    const espA = await lightUp(11, a.id);
    const espB = await lightUp(12, b.id);
    const { id } = await scene({ 11: 30, 12: 40 }, { [a.id]: false, [b.id]: true });

    const response = await post(activate, { id });
    expect([response.status, await response.json()]).toEqual([200, { failedPlugs: [] }]);
    expect(a.shelly.on).toBe(false);
    expect(b.shelly.commands).toContain("on");
    await until(() => espB.received.length === 1);
    expect(espB.received[0]).toEqual({ ...look(40), fadeRate: 20, dimmerFadeRate: 10 });
    await wait();
    expect(espA.received).toEqual([]);
    expect(await light(11)).toMatchObject(look(30));
    expect(await light(12)).toMatchObject(look(40));
});

it("leaves the plugs alone unless the scene controls them", async () => {
    const a = await plugIn("A", true);
    const b = await plugIn("B", false);
    await seedPlug({ name: "Gone", mqttPrefix: "gone", online: false });
    const espA = await lightUp(17, a.id);
    await seedLight({ id: 18, status: 0, ...look(1), plugId: b.id });
    const { id } = await scene({ 17: 30, 18: 40 }, { [a.id]: false, [b.id]: true }, false);

    const response = await post(activate, { id });
    expect([response.status, await response.json()]).toEqual([200, { failedPlugs: [] }]);
    await until(() => espA.received.length === 1);
    expect(espA.received[0]).toMatchObject(look(30));
    await wait();
    expect([a.shelly.on, a.shelly.commands, b.shelly.on, b.shelly.commands]).toEqual([true, [], false, []]);
    // For when somebody turns its plug on
    expect(await light(18)).toMatchObject(look(40));
});

it("doesn't control plugs by default", async () => {
    expect(await db.scene.create({ data: { name: "Movie" } })).toMatchObject({ controlsPlugs: false });
});

it("gives a light its scene look once it has started", async () => {
    const a = await plugIn("A", false);
    await seedLight({ id: 13, status: 0, ...look(1), plugId: a.id });
    const { id } = await scene({ 13: 50 }, { [a.id]: true });
    await post(activate, { id });
    const esp = new FakeEsp(13);
    stop.push(() => esp.stop());
    await esp.connect();
    await until(() => esp.received.length === 1);
    expect(esp.received[0]).toMatchObject(look(50));
});

it("turns on the plugs of its lights if it was saved before plugs existed", async () => {
    const a = await plugIn("A", false);
    const other = await plugIn("Other", false);
    await seedLight({ id: 14, plugId: a.id });
    const { id } = await scene({ 14: 50 });
    await post(activate, { id });
    expect(a.shelly.on).toBe(true);
    expect(other.shelly.commands).toEqual([]);
});

it("applies the rest when a plug is offline", async () => {
    const a = await seedPlug({ name: "A", mqttPrefix: "gone", online: false });
    const b = await plugIn("B", false);
    await seedLight({ id: 15, plugId: a.id });
    await seedLight({ id: 16, plugId: b.id });
    const { id } = await scene({ 15: 60, 16: 70 }, { [a.id]: true, [b.id]: true });
    const response = await post(activate, { id });
    expect([response.status, await response.json()]).toEqual([200, { failedPlugs: ["A"] }]);
    expect(b.shelly.on).toBe(true);
    expect(await light(15)).toMatchObject(look(60));
    expect(await light(16)).toMatchObject(look(70));
});

it("changes nothing without a broker", async () => {
    await seedLight({ id: 1, ...look(1) });
    const { id } = await scene({ 1: 60 });
    const restore = brokerDown();
    const response = await post(activate, { id });
    restore();
    expect(response.status).toBe(503);
    expect(await light(1)).toMatchObject(look(1));
});

it("applies the rest after a light and a plug were deleted", async () => {
    const { POST: deleteDevice } = await import("@app/api/device/deleteDevice/route");
    const { POST: deletePlug } = await import("@app/api/plug/deletePlug/route");
    const a = await seedPlug({ name: "A", mqttPrefix: "a" });
    const b = await plugIn("B", false);
    await seedLight({ id: 1, plugId: a.id });
    await seedLight({ id: 2, plugId: a.id });
    const { id } = await scene({ 1: 60, 2: 70 }, { [a.id]: false, [b.id]: true });
    expect((await post(deleteDevice, { id: 1 })).status).toBe(200);
    expect((await post(deletePlug, { id: a.id })).status).toBe(200);
    const response = await post(activate, { id });
    expect([response.status, await response.json()]).toEqual([200, { failedPlugs: [] }]);
    expect(await light(2)).toMatchObject(look(70));
    expect(b.shelly.on).toBe(true);
});

it("changes a scene's settings, and nothing else", async () => {
    const plug = await seedPlug();
    await seedLight({ id: 1, ...look(1) });
    const { id } = await scene({ 1: 60 }, { [plug.id]: true });
    const other = await scene({ 1: 70 });
    expect((await post(updateScene, { id, name: "Cinema", fadeTime: 80, dimmerFadeTime: 40, controlsPlugs: false })).status).toBe(200);
    const saved = await db.scene.findUniqueOrThrow({ where: { id }, include: { devices: true, plugs: true } });
    expect(saved).toMatchObject({
        name: "Cinema", fadeTime: 80, dimmerFadeTime: 40, controlsPlugs: false,
        devices: [{ deviceId: 1, ...look(60) }], plugs: [{ plugId: plug.id, on: true }],
    });
    expect(await db.scene.findUniqueOrThrow({ where: { id: other.id } })).toEqual(other);
    expect(await light(1)).toMatchObject(look(1));
});

it("rejects bad changes to a scene", async () => {
    const { id } = await scene({});
    const fields = { id, name: "Cinema", fadeTime: 80, dimmerFadeTime: 40, controlsPlugs: false };
    expect((await post(updateScene, { ...fields, id: 999999 })).status).toBe(404);
    for (const bad of [{ name: " " }, { fadeTime: 101 }, { dimmerFadeTime: 51 }, { fadeTime: "5" }, { controlsPlugs: 1 }]) {
        expect((await post(updateScene, { ...fields, ...bad })).status).toBe(400);
    }
    expect(await db.scene.findUniqueOrThrow({ where: { id } })).toMatchObject({ name: "Movie", fadeTime: 20, dimmerFadeTime: 10 });
});

it("rejects unknown scenes and deletes known ones", async () => {
    expect((await post(activate, { id: 999 })).status).toBe(404);
    const plug = await seedPlug();
    await seedLight({ id: 1 });
    const { id } = await scene({ 1: 5 }, { [plug.id]: true });
    expect((await post(deleteScene, { id })).status).toBe(200);
    expect(await db.scene.count()).toBe(0);
});
