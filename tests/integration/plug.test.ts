import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { POST as addPlug } from "@app/api/plug/addPlug/route";
import { POST as deletePlug } from "@app/api/plug/deletePlug/route";
import { POST as setPower } from "@app/api/plug/setPower/route";
import { POST as updatePlug } from "@app/api/plug/updatePlug/route";
import { getMqtt } from "@lib/mqtt";
import { brokerDown, connectSite, db, post, resetDb, seedLight, seedPlug, until } from "../helpers";
import { FakeShelly } from "../sim/shelly";

// A new prefix for every test, so that a late report from one can't reach the next
let prefix = "";
let count = 0;
let shelly: FakeShelly;
const plug = (id: number) => db.plug.findUniqueOrThrow({ where: { id } });

beforeAll(connectSite);
afterAll(() => getMqtt().endAsync());
beforeEach(async () => {
    await resetDb();
    prefix = `desk-${++count}`;
    shelly = new FakeShelly(prefix);
});
afterEach(() => shelly.stop());

// Connects the plug and waits until the site knows it
const connected = async (over = {}) => {
    const { id } = await seedPlug({ mqttPrefix: prefix, online: false, on: null, onSince: null, ...over });
    await shelly.connect();
    await until(async () => (await plug(id)).online && (await plug(id)).on === shelly.on);
    // The site asks a plug for its state when it comes online
    await until(() => shelly.commands.length > 0);
    shelly.commands = [];
    return id;
};

describe("setPower", () => {
    it("switches the plug and waits until it confirms", async () => {
        shelly.on = false;
        const id = await connected();
        const response = await post(setPower, { id, on: true });
        expect(response.status).toBe(200);
        expect((await plug(id)).on).toBe(true);
        expect(shelly.commands).toEqual(["on", "status_update"]);
    });

    it("works when the plug doesn't report changes by itself", async () => {
        shelly.reportsChanges = false;
        const id = await connected();
        expect((await post(setPower, { id, on: false })).status).toBe(200);
        expect((await plug(id)).on).toBe(false);
    });

    it("learns the state of a plug that comes back switched differently", async () => {
        shelly.reportsChanges = false;
        shelly.on = false;
        const { id } = await seedPlug({ mqttPrefix: prefix, online: false, on: true });
        await shelly.connect();
        await until(async () => (await plug(id)).on === false);
        expect(await plug(id)).toMatchObject({ online: true });
    });

    it("fails when the plug doesn't answer", async () => {
        const id = await connected();
        shelly.ignoreCommands = true;
        const start = Date.now();
        const response = await post(setPower, { id, on: false });
        expect([response.status, await response.text()]).toEqual([504, "The plug didn't respond"]);
        expect(Date.now() - start).toBeGreaterThanOrEqual(2900);
        expect(Date.now() - start).toBeLessThan(4000);
        expect((await plug(id)).on).toBe(true);
    });

    it("doesn't send anything to an offline plug", async () => {
        const id = await connected();
        await db.plug.update({ where: { id }, data: { online: false } });
        const response = await post(setPower, { id, on: false });
        expect([response.status, await response.text()]).toEqual([409, "The plug is offline"]);
        await new Promise((resolve) => setTimeout(resolve, 200));
        expect(shelly.commands).toEqual([]);
    });

    it("rejects unknown plugs and bad values", async () => {
        expect((await post(setPower, { id: 999, on: true })).status).toBe(404);
        expect((await post(setPower, { id: 1, on: "on" })).status).toBe(400);
    });

    it("fails at once without a broker", async () => {
        const id = await connected();
        const restore = brokerDown();
        const response = await post(setPower, { id, on: false });
        restore();
        expect([response.status, await response.text()]).toEqual([503, "No connection to the lights"]);
        await new Promise((resolve) => setTimeout(resolve, 200));
        expect(shelly.commands).toEqual([]);
    });
});

describe("addPlug", () => {
    it("links its lights and asks the plug for its state", async () => {
        await seedLight({ id: 1 });
        await seedLight({ id: 2 });
        await shelly.connect();
        const response = await post(addPlug, { name: "Desk", mqttPrefix: prefix, deviceIds: [1, 2] });
        expect(response.status).toBe(200);
        const added = await db.plug.findUniqueOrThrow({ where: { mqttPrefix: prefix }, include: { devices: true } });
        expect(added.devices.map((d) => d.id).sort()).toEqual([1, 2]);
        await until(async () => (await plug(added.id)).online);
    });

    it("rejects a prefix in use", async () => {
        await seedPlug({ mqttPrefix: prefix });
        const response = await post(addPlug, { name: "Other", mqttPrefix: prefix, deviceIds: [] });
        expect([response.status, await response.text()]).toEqual([409, "Another plug already uses this prefix"]);
    });

    it.each(["a/b", "+", "#", "", "a b", 5])("rejects the prefix %j", async (mqttPrefix) => {
        expect((await post(addPlug, { name: "Desk", mqttPrefix, deviceIds: [] })).status).toBe(400);
    });

    it("rejects lights that don't exist", async () => {
        expect((await post(addPlug, { name: "Desk", mqttPrefix: prefix, deviceIds: [77] })).status).toBe(400);
        expect(await db.plug.count()).toBe(0);
    });

    it("works without a broker", async () => {
        const restore = brokerDown();
        const response = await post(addPlug, { name: "Desk", mqttPrefix: prefix, deviceIds: [] });
        restore();
        expect(response.status).toBe(200);
    });
});

describe("updatePlug", () => {
    it("forgets the old state when the prefix changes, and asks the new plug", async () => {
        const { id } = await seedPlug({ mqttPrefix: "old", power: 5 });
        expect((await post(updatePlug, { id, name: "Desk", mqttPrefix: "nobody", deviceIds: [] })).status).toBe(200);
        expect(await plug(id)).toMatchObject({ name: "Desk", online: false, on: null, power: null, onSince: null });
        await shelly.connect();
        shelly.commands = [];
        await post(updatePlug, { id, name: "Desk", mqttPrefix: prefix, deviceIds: [] });
        await until(async () => (await plug(id)).online);
        expect(shelly.commands).toEqual(["status_update"]);
    });

    it("keeps the state when only the name changes", async () => {
        const { id } = await seedPlug({ mqttPrefix: prefix, power: 5 });
        await post(updatePlug, { id, name: "New", mqttPrefix: prefix, deviceIds: [] });
        expect(await plug(id)).toMatchObject({ name: "New", online: true, on: true, power: 5 });
    });

    it("moves lights between plugs and releases the others", async () => {
        const desk = await seedPlug({ mqttPrefix: prefix });
        const shelf = await seedPlug({ name: "Shelf", mqttPrefix: "shelf" });
        await seedLight({ id: 1, plugId: desk.id });
        await seedLight({ id: 2, plugId: shelf.id });
        await post(updatePlug, { id: shelf.id, name: "Shelf", mqttPrefix: "shelf", deviceIds: [1] });
        expect(await db.device.findMany({ orderBy: { id: "asc" }, select: { plugId: true } }))
            .toEqual([{ plugId: shelf.id }, { plugId: null }]);
    });

    it("rejects unknown plugs", async () => {
        expect((await post(updatePlug, { id: 999, name: "X", mqttPrefix: "x", deviceIds: [] })).status).toBe(404);
    });
});

it("deletes a plug but keeps its lights and its power", async () => {
    const id = await connected();
    await seedLight({ id: 1, plugId: id });
    expect((await post(deletePlug, { id })).status).toBe(200);
    expect(await db.plug.count()).toBe(0);
    expect((await db.device.findUniqueOrThrow({ where: { id: 1 } })).plugId).toBeNull();
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(shelly.commands).toEqual([]);
    expect((await post(deletePlug, { id })).status).toBe(404);
});
