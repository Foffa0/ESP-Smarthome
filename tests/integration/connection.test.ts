import { afterEach, beforeEach, expect, it, vi } from "vitest";
import prisma from "@lib/db";
import { getMqtt, isConnected, publish } from "@lib/mqtt";
import { plugMessage } from "@lib/outbound";
import { connectSite, db, resetDb, seedPlug, until } from "../helpers";
import { FakeLink } from "../sim/link";
import { FakeShelly } from "../sim/shelly";

let link: FakeLink;
let shelly: FakeShelly;
let count = 0;

beforeEach(async () => {
    await resetDb();
    link = new FakeLink();
    process.env.MQTT_URL = await link.open();
    shelly = new FakeShelly(`link-${++count}`);
});
afterEach(async () => {
    vi.restoreAllMocks();
    await shelly.stop();
    await getMqtt().endAsync(true);
    (globalThis as { mqttGlobal?: unknown }).mqttGlobal = undefined;
    await link.close();
});

it("never delivers a plug command later when the connection was dead", async () => {
    await seedPlug({ mqttPrefix: shelly.prefix });
    await connectSite();
    await shelly.connect();
    await new Promise((resolve) => setTimeout(resolve, 200));
    shelly.commands = [];

    link.goDead();
    expect(isConnected()).toBe(true); // nobody has noticed yet
    publish(plugMessage(shelly.prefix, "off"));
    await new Promise((resolve) => setTimeout(resolve, 200));
    link.reset();

    // The site asks for the plug's state once it is connected again
    await until(() => shelly.commands.includes("status_update"), 5000);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(shelly.commands).toEqual(["status_update"]);
    expect(shelly.on).toBe(true);
});

it("starts listening even if the database isn't ready when it connects", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { id } = await seedPlug({ mqttPrefix: shelly.prefix, online: false, on: null });
    const update = vi.spyOn(prisma.plug, "updateMany").mockRejectedValueOnce(new Error("starting up"));
    await connectSite();
    expect(update).toHaveBeenCalledOnce();
    await shelly.connect();
    await until(async () => (await db.plug.findUniqueOrThrow({ where: { id } })).online, 5000);
}, 10_000);
