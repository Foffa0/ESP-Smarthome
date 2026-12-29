import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleConnect, handleMessage } from "@lib/messages";
import { getMqtt, isConnected } from "@lib/mqtt";
import { lookMessage, type Message } from "@lib/outbound";
import { db, resetDb, seedLight, seedPlug, until } from "../helpers";
import { connect } from "../sim/connect";
import { FakeEsp } from "../sim/esp";

const secondsAgo = (s: number) => new Date(Date.now() - s * 1000);
const register = (id: number, over = {}) => JSON.stringify({
    id, type: 0, name: "LED Rope", brightness: 255, mode: 0, parameter: "255,200,0", effects: ["Ocean", "Lava"], ...over,
});
const status = (over = {}) => JSON.stringify({ id: 0, output: true, apower: 12.4, ...over });

let sent: Message[] = [];
const publish = (m: Message) => { sent.push(m); };
const receive = (topic: string, payload: string) => handleMessage(topic, payload, publish);
const light = (id: number) => db.device.findUniqueOrThrow({ where: { id } });
const plug = (mqttPrefix = "desk") => db.plug.findUniqueOrThrow({ where: { mqttPrefix } });

beforeEach(async () => {
    sent = [];
    await resetDb();
});

describe("lights", () => {
    it("tracks lights whose id has several digits", async () => {
        await seedLight({ id: 1 });
        await receive("/device/12/register", register(12));
        expect((await light(12)).status).toBe(1);
        await db.device.update({ where: { id: 12 }, data: { registeredAt: secondsAgo(60) } });
        await receive("/device/12/status", "0");
        expect((await light(12)).status).toBe(0);
        expect((await light(1)).status).toBe(1);
    });

    it("stores a valid look for a new light that reports a color during an effect", async () => {
        await receive("/device/4/register", register(4, { mode: 2 }));
        expect(await light(4)).toMatchObject({ mode: 2, parameter: "0?128", brightness: 255, name: "LED Rope" });
        expect(await db.effect.findMany({ orderBy: { id: "asc" }, select: { name: true } }))
            .toEqual([{ name: "Ocean" }, { name: "Lava" }]);
        expect(sent).toEqual([]);
    });

    it("stores a color for a new light whose mode was never set", async () => {
        await receive("/device/4/register", register(4, { mode: 255 }));
        expect(await light(4)).toMatchObject({ mode: 0, parameter: "255,200,0" });
    });

    it("sends a known light its saved look when it registers", async () => {
        const saved = await seedLight({ id: 4, status: 0, mode: 2, parameter: "4?90", brightness: 70 });
        await receive("/device/4/register", register(4, { name: "Strip" }));
        expect(await light(4)).toMatchObject({ status: 1, mode: 2, parameter: "4?90", brightness: 70 });
        expect(sent).toEqual([lookMessage({ ...saved, status: 1 })]);
    });

    it("ignores the previous connection's last will just after a light registers", async () => {
        await seedLight({ id: 4, registeredAt: secondsAgo(29) });
        await receive("/device/4/status", "0");
        expect((await light(4)).status).toBe(1);
        await db.device.update({ where: { id: 4 }, data: { registeredAt: secondsAgo(31) } });
        await receive("/device/4/status", "0");
        expect((await light(4)).status).toBe(0);
    });

    it("marks a light as connected when it says so", async () => {
        await seedLight({ id: 4, status: 0 });
        await receive("/device/4/status", "1");
        expect((await light(4)).status).toBe(1);
    });

    it("takes over the type and effects of a light with new firmware", async () => {
        await receive("/device/4/register", register(4));
        await receive("/device/4/register", register(4, { type: 2, effects: ["Lava", "Ocean", "Random"] }));
        expect((await light(4)).type).toBe(2);
        expect((await db.effect.findMany({ orderBy: { id: "asc" } })).map((e) => e.name)).toEqual(["Lava", "Ocean", "Random"]);
    });

    it("leaves the stored effects alone when they didn't change", async () => {
        await receive("/device/4/register", register(4));
        const before = await db.effect.findMany({ orderBy: { id: "asc" } });
        await receive("/device/4/register", register(4));
        expect(await db.effect.findMany({ orderBy: { id: "asc" } })).toEqual(before);
    });

    it.each([
        ["no effects", { effects: undefined }],
        ["effects that aren't text", { effects: ["Ocean", null] }],
        ["no name", { name: "" }],
        ["a type that isn't a number", { type: "0" }],
        ["an impossible brightness", { brightness: 256 }],
        ["a parameter that isn't text", { parameter: 5 }],
    ])("rejects a registration with %s", async (_what, over) => {
        await expect(receive("/device/4/register", register(4, over))).rejects.toThrow("Invalid registration");
        expect(await db.device.count()).toBe(0);
    });

    it("sends every light its saved look after connecting to the broker", async () => {
        const on = await seedLight({ id: 1 });
        const off = await seedLight({ id: 2, status: 0, mode: 2, parameter: "4?90" });
        await handleConnect(async () => { expect(sent).toEqual([]); }, publish);
        expect(sent).toEqual([lookMessage(on), lookMessage(off)]);
    });
});

describe("plugs", () => {
    it("records what the plug reports", async () => {
        await seedPlug({ on: null, online: false, onSince: null });
        await receive("desk/status/switch:0", status());
        const first = await plug();
        expect(first).toMatchObject({ on: true, online: true, power: 12.4 });
        expect(first.onSince).toBeInstanceOf(Date);
        await receive("desk/status/switch:0", status());
        expect((await plug()).onSince).toEqual(first.onSince);
    });

    it("marks only its own lights as not connected when it turns off", async () => {
        const desk = await seedPlug();
        const shelf = await seedPlug({ name: "Shelf", mqttPrefix: "shelf" });
        await seedLight({ id: 1, plugId: desk.id });
        await seedLight({ id: 2, plugId: desk.id });
        await seedLight({ id: 3, plugId: shelf.id });
        await receive("desk/status/switch:0", status({ output: false, apower: 0 }));
        expect(await plug()).toMatchObject({ on: false });
        expect([(await light(1)).status, (await light(2)).status, (await light(3)).status]).toEqual([0, 0, 1]);
    });

    it("goes offline but keeps its last state", async () => {
        await seedPlug();
        await receive("desk/online", "false");
        expect(await plug()).toMatchObject({ online: false, on: true });
    });

    it("ignores unknown plugs and reports without a state", async () => {
        const before = await seedPlug();
        await receive("other/status/switch:0", status({ output: false }));
        await receive("other/online", "true");
        await receive("desk/status/switch:0", JSON.stringify({ id: 0, apower: 3 }));
        expect(await plug()).toEqual(before);
        expect(sent).toEqual([]);
        expect(await db.plug.count()).toBe(1);
    });

    it("asks every plug for its state after connecting", async () => {
        await seedPlug();
        await seedPlug({ name: "Shelf", mqttPrefix: "shelf" });
        let onlineWhenSubscribing = -1;
        await handleConnect(async () => {
            expect(sent).toEqual([]);
            onlineWhenSubscribing = await db.plug.count({ where: { online: true } });
        }, publish);
        expect(onlineWhenSubscribing).toBe(0);
        expect(sent.map((m) => `${m.topic} ${m.payload}`).sort())
            .toEqual(["desk/command/switch:0 status_update", "shelf/command/switch:0 status_update"]);
    });
});

describe("with a real broker", () => {
    let esp: FakeEsp;
    beforeEach(async () => {
        esp = new FakeEsp(4);
        getMqtt();
        await until(isConnected);
        await new Promise((resolve) => setTimeout(resolve, 100)); // let it finish subscribing
    });
    afterEach(() => esp.stop());
    afterAll(() => getMqtt().endAsync());

    it("restores a light's look when it connects", async () => {
        await seedLight({ id: 4, status: 0, parameter: "10,20,30" });
        await esp.connect();
        await until(() => esp.received.length === 1);
        expect(esp.received[0]).toMatchObject({ mode: 0, parameter: "10,20,30", brightness: 100 });
    });

    it("keeps a light connected when the old last will arrives late", async () => {
        await seedLight({ id: 4, status: 0 });
        await esp.connect();
        await until(async () => (await light(4)).status === 1);
        await esp.losePower(500);
        await esp.connect();
        await new Promise((resolve) => setTimeout(resolve, 900));
        expect((await light(4)).status).toBe(1);
    });

    it("keeps working after a malformed message", async () => {
        const log = vi.spyOn(console, "error").mockImplementation(() => {});
        const other = await connect();
        await other.publishAsync("/device/5/register", "{not json");
        await other.publishAsync("/device/6/register", register(6));
        await until(async () => (await db.device.count({ where: { id: 6 } })) === 1);
        expect(log).toHaveBeenCalledOnce();
        log.mockRestore();
        await other.endAsync();
    });
});
