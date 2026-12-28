import { PrismaClient, type Device, type Plug, type Prisma } from "@prisma/client";
import { getMqtt, isConnected } from "@lib/mqtt";
import { TEST_ENV } from "./services.mjs";

// Always the test database, whatever DATABASE_URL says
export const db = new PrismaClient({ datasourceUrl: TEST_ENV.DATABASE_URL });

export const resetDb = async () => {
    const [{ name }] = await db.$queryRaw<{ name: string }[]>`SELECT current_database()::text AS name`;
    if (name !== "smarthome_test") throw new Error(`Refusing to clear the database "${name}"`);
    const clear = () => db.$transaction([
        db.scenePlug.deleteMany(),
        db.deviceData.deleteMany(),
        db.effect.deleteMany(),
        db.scene.deleteMany(),
        db.device.deleteMany(),
        db.plug.deleteMany(),
    ]);
    // The site may still be saving something from the previous test, which can end in a deadlock
    await clear().catch(clear);
};

export const seedLight = (over: Partial<Prisma.DeviceUncheckedCreateInput> = {}): Promise<Device> =>
    db.device.create({
        data: { id: 1, type: 0, name: "Strip", status: 1, mode: 0, parameter: "10,20,30", brightness: 100, ...over },
    });

export const seedPlug = (over: Partial<Prisma.PlugUncheckedCreateInput> = {}): Promise<Plug> =>
    db.plug.create({ data: { name: "Desk plug", mqttPrefix: "desk", on: true, online: true, onSince: new Date(), ...over } });

export const until = async (check: () => Promise<boolean> | boolean, ms = 2000) => {
    const end = Date.now() + ms;
    while (!(await check())) {
        if (Date.now() > end) throw new Error(`Not true within ${ms} ms: ${check}`);
        await new Promise((resolve) => setTimeout(resolve, 25));
    }
};

export const post = (handler: (request: Request) => Promise<Response>, body: unknown) =>
    handler(new Request("http://site.test", { method: "POST", body: JSON.stringify(body) }));

// Starts the site's own MQTT connection
export const connectSite = async () => {
    getMqtt();
    await until(isConnected);
    await new Promise((resolve) => setTimeout(resolve, 100)); // let it finish subscribing
};

// Makes the site believe the broker is gone, until the returned function is called
export const brokerDown = () => {
    const client = getMqtt();
    Object.defineProperty(client, "connected", { value: false, configurable: true, writable: true });
    return () => {
        Object.defineProperty(client, "connected", { value: true, configurable: true, writable: true });
    };
};
