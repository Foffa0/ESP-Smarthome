import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from "vitest";
import type { HomeState } from "@db/data";
import { POST as setData } from "@app/api/device/setData/route";
import { GET } from "@app/api/state/route";
import { getMqtt } from "@lib/mqtt";
import { brokerDown, connectSite, db, post, resetDb, seedLight, seedPlug, until } from "../helpers";
import { FakeEsp } from "../sim/esp";

const state = async (): Promise<HomeState> => (await GET()).json();
const light = (id: number) => db.device.findUniqueOrThrow({ where: { id } });
const wait = () => new Promise((resolve) => setTimeout(resolve, 200));
let esp: FakeEsp;

beforeAll(connectSite);
afterAll(() => getMqtt().endAsync());
beforeEach(async () => {
    await resetDb();
    esp = new FakeEsp(4);
});
afterEach(() => esp.stop());

// Connects a light that isn't known yet, so nothing is sent to it
const connected = async () => {
    await esp.connect();
    await until(async () => (await db.device.count({ where: { id: 4 } })) === 1);
};

it("returns everything the browser needs and publishes nothing", async () => {
    await connected();
    const plug = await seedPlug({ power: 12 });
    await seedLight({ id: 1, name: "Off", plugId: (await seedPlug({ name: "B", mqttPrefix: "b", on: false })).id });
    await seedLight({ id: 2, name: "Booting", status: 0, plugId: plug.id });
    await db.scene.create({ data: { name: "Movie", fadeTime: 20, dimmerFadeTime: 10, devices: { create: [{ deviceId: 1, mode: 0, parameter: "1,2,3", brightness: 9 }] } } });

    const s = await state();
    expect(s.connected).toBe(true);
    expect(s.lights.map((l) => [l.id, l.state])).toEqual([[1, "off"], [2, "starting"], [4, "on"]]);
    expect(s.lights[2]).toEqual({
        id: 4, type: 0, name: "Light 4", effects: ["Ocean", "Lava"], plugId: null, state: "on",
        mode: 0, parameter: "255,200,0", brightness: 255,
    });
    expect(s.plugs[0]).toEqual({ id: plug.id, name: "Desk plug", mqttPrefix: "desk", on: true, online: true, power: 12 });
    expect(s.scenes).toEqual([{
        id: expect.any(Number), name: "Movie", fadeTime: 20, dimmerFadeTime: 10, controlsPlugs: false,
        looks: [{ type: 0, powered: true, mode: 0, parameter: "1,2,3", brightness: 9 }],
    }]);
    await wait();
    expect(esp.received).toEqual([]);
});

it("returns the fades that lights really use for a scene without any", async () => {
    await db.scene.create({ data: { name: "Old", fadeTime: 0, dimmerFadeTime: 0 } });
    expect((await state()).scenes[0]).toMatchObject({ fadeTime: 50, dimmerFadeTime: 1 });
});

it("tells which lights a scene leaves without power", async () => {
    const { id } = await seedPlug();
    await seedLight({ id: 1, plugId: id });
    await seedLight({ id: 2, type: 2 });
    const look = { mode: 0, parameter: "1,2,3", brightness: 9 };
    await db.scene.create({
        data: {
            name: "Night", controlsPlugs: true,
            devices: { create: [{ deviceId: 1, ...look }, { deviceId: 2, ...look }] },
            plugs: { create: [{ plugId: id, on: false }] },
        },
    });
    expect((await state()).scenes[0].looks).toEqual([
        { ...look, type: 0, powered: false },
        { ...look, type: 2, powered: true },
    ]);
    await db.scene.updateMany({ data: { controlsPlugs: false } });
    expect((await state()).scenes[0].looks.map((l) => l.powered)).toEqual([true, true]);
});

it("returns a valid look for old data that doesn't fit its mode", async () => {
    await seedLight({ mode: 2, parameter: "255,200,0" });
    expect((await state()).lights[0]).toMatchObject({ mode: 2, parameter: "0?128" });
});

it("saves a look and sends it", async () => {
    await connected();
    expect((await post(setData, { id: 4, mode: 2, parameter: "1?90", brightness: 50 })).status).toBe(200);
    await until(() => esp.received.length === 1);
    expect(esp.received[0]).toEqual(
        { id: 4, type: 0, name: "Light 4", status: 1, mode: 2, parameter: "1?90", brightness: 50, effects: [] });
    expect(await light(4)).toMatchObject({ mode: 2, parameter: "1?90", brightness: 50 });
});

it("also sends to a light that is wrongly marked offline", async () => {
    await connected();
    await db.device.update({ where: { id: 4 }, data: { status: 0 } });
    await post(setData, { id: 4, mode: 0, parameter: "1,2,3", brightness: 50 });
    await until(() => esp.received.length === 1);
});

it("only saves while the plug is off, and sends the look once the light connects", async () => {
    await connected();
    const plug = await seedPlug({ on: false });
    await db.device.update({ where: { id: 4 }, data: { plugId: plug.id, status: 0 } });
    expect((await post(setData, { id: 4, mode: 0, parameter: "7,8,9", brightness: 50 })).status).toBe(200);
    await wait();
    expect(esp.received).toEqual([]);
    await esp.stop();
    await esp.connect();
    await until(() => esp.received.length === 1);
    expect(esp.received[0]).toMatchObject({ parameter: "7,8,9", brightness: 50 });
});

it("changes nothing without a broker", async () => {
    await seedLight({ id: 1 });
    const restore = brokerDown();
    const response = await post(setData, { id: 1, mode: 0, parameter: "7,8,9", brightness: 50 });
    const s = await state();
    restore();
    expect([response.status, await response.text()]).toEqual([503, "No connection to the lights"]);
    expect(await light(1)).toMatchObject({ parameter: "10,20,30", brightness: 100 });
    expect(s.connected).toBe(false);
});

it.each([
    ["six stops", 0, 1, Array.from({ length: 6 }, (_, i) => `1,2,3,${i * 20}`).join("|"), 400],
    ["one stop", 0, 1, "1,2,3,0", 400],
    ["a gradient on a matrix", 2, 1, "1,2,3,0|4,5,6,100", 400],
    ["a color during an effect", 0, 2, "1,2,3", 400],
])("rejects %s", async (_name, type, mode, parameter, status) => {
    await seedLight({ id: 1, type });
    expect((await post(setData, { id: 1, mode, parameter, brightness: 1 })).status).toBe(status);
    expect(await light(1)).toMatchObject({ mode: 0, parameter: "10,20,30" });
});

it("rejects unknown lights", async () => {
    expect((await post(setData, { id: 99, mode: 0, parameter: "1,2,3", brightness: 1 })).status).toBe(404);
});
