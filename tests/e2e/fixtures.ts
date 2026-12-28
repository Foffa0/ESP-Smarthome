import { test as base } from "@playwright/test";
import type { Look } from "@db/data";
import { db, resetDb, seedPlug, until } from "../helpers";
import { FakeEsp } from "../sim/esp";
import { FakeShelly } from "../sim/shelly";

export { expect } from "@playwright/test";
export { db, seedLight, seedPlug, until } from "../helpers";

type EspOptions = Partial<Look> & { id?: number; type?: number; name?: string; effects?: string[] };
type ShellyOptions = { name?: string; on?: boolean; lights?: FakeEsp[] };

interface Fixtures {
    // A light that is connected and known to the site
    esp(options?: EspOptions): Promise<FakeEsp>;
    // A plug that is online and known to the site. It really cuts the power of its lights.
    shelly(options?: ShellyOptions): Promise<FakeShelly & { id: number }>;
}

const BOOT_MS = 1200;
let count = 0;

export const test = base.extend<{ cleanDb: void } & Fixtures>({
    cleanDb: [async ({}, use) => {
        await resetDb();
        await use();
    }, { auto: true }],

    esp: async ({ cleanDb: _ }, use) => {
        const all: FakeEsp[] = [];
        await use(async ({ id = all.length + 1, type = 0, name = `Light ${id}`, effects, ...look } = {}) => {
            const esp = new FakeEsp(id, { type, name, ...(effects && { effects }) });
            all.push(esp);
            await esp.connect();
            await until(async () => (await db.device.count({ where: { id } })) === 1);
            await db.device.update({ where: { id }, data: look });
            return esp;
        });
        await Promise.all(all.map((esp) => esp.stop()));
    },

    shelly: async ({ cleanDb: _ }, use) => {
        const all: FakeShelly[] = [];
        await use(async ({ name = "Desk plug", on = true, lights = [] } = {}) => {
            const shelly = new FakeShelly(`e2e-${Date.now().toString(36)}-${++count}`);
            all.push(shelly);
            shelly.on = on;
            const { id } = await seedPlug({ name, mqttPrefix: shelly.prefix, on: null, online: false, onSince: null });
            await db.device.updateMany({ where: { id: { in: lights.map((l) => l.id) } }, data: { plugId: id } });
            shelly.onSwitched = (isOn) => {
                for (const light of lights) {
                    if (isOn) setTimeout(() => light.connect(), BOOT_MS);
                    else void light.losePower(300);
                }
            };
            if (!on) await Promise.all(lights.map((l) => l.stop()));
            await shelly.connect();
            await until(async () => (await db.plug.findUniqueOrThrow({ where: { id } })).on === on);
            // The site asks a plug for its state when it comes online
            await until(() => shelly.commands.length > 0);
            shelly.commands = [];
            return Object.assign(shelly, { id });
        });
        await Promise.all(all.map((shelly) => shelly.stop()));
    },
});
