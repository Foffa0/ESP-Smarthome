import { Mode } from "@db/data";
import prisma from "@lib/db";
import { normalizeParameter } from "@lib/look";
import { lookMessage, plugMessage, type Message } from "@lib/outbound";

export type Publish = (message: Message) => void;

// After a power cycle, the broker may only now notice that the light's previous connection is gone.
// Its last will then arrives after the light has already registered again.
const STALE_WILL_MS = 30_000;

interface Registration {
    name: string,
    type: number,
    brightness: number,
    mode: number,
    parameter: string,
    effects: string[],
}

const isText = (value: unknown): value is string => typeof value === "string" && value !== "";
const isInt = (value: unknown, max: number): value is number =>
    Number.isInteger(value) && (value as number) >= 0 && (value as number) <= max;

const parseRegistration = (payload: string): Registration => {
    const data = JSON.parse(payload) as Partial<Record<keyof Registration, unknown>> | null;
    const valid = data !== null && isText(data.name) && isInt(data.type, 255) && isInt(data.brightness, 255)
        && isInt(data.mode, 255) && isText(data.parameter) && Array.isArray(data.effects) && data.effects.every(isText);
    if (!valid) throw new Error(`Invalid registration: ${payload}`);
    return data as Registration;
};

// An effect's position is what gets sent to the light, so the order matters too
const updateEffects = async (deviceId: number, names: string[]) => {
    const stored = await prisma.effect.findMany({ where: { deviceId }, orderBy: { id: "asc" } });
    if (stored.length === names.length && stored.every(({ name }, i) => name === names[i])) return;
    await prisma.$transaction([
        prisma.effect.deleteMany({ where: { deviceId } }),
        prisma.effect.createMany({ data: names.map((name) => ({ deviceId, name })) }),
    ]);
};

const handleRegister = async (id: number, payload: string, publish: Publish) => {
    const data = parseRegistration(payload);
    const registeredAt = new Date();
    // A chip whose memory was never written reports 255
    const mode: Mode = data.mode in Mode ? data.mode : Mode.Color;
    const known = await prisma.device.findUnique({ where: { id } });
    if (known !== null) {
        const device = await prisma.device.update({
            where: { id },
            data: { name: data.name, type: data.type, status: 1, registeredAt },
        });
        publish(lookMessage(device));
        // New firmware can bring other effects
        await updateEffects(id, data.effects);
        return;
    }
    await prisma.device.create({
        data: {
            id,
            type: data.type,
            name: data.name,
            brightness: data.brightness,
            mode,
            // The firmware reports a color whatever its mode is
            parameter: normalizeParameter(mode, data.parameter),
            status: 1,
            registeredAt,
            effects: { createMany: { data: data.effects.map((name) => ({ name })) } },
        },
    });
};

const handleLightStatus = async (id: number, payload: string) => {
    if (payload === "1") {
        await prisma.device.updateMany({ where: { id }, data: { status: 1 } });
    } else if (payload === "0") {
        await prisma.device.updateMany({
            where: {
                id,
                OR: [{ registeredAt: null }, { registeredAt: { lt: new Date(Date.now() - STALE_WILL_MS) } }],
            },
            data: { status: 0 },
        });
    }
};

const handlePlugStatus = async (mqttPrefix: string, payload: string) => {
    const plug = await prisma.plug.findUnique({ where: { mqttPrefix } });
    if (plug === null) return;
    const { output, apower } = JSON.parse(payload) as { output?: unknown; apower?: unknown };
    if (typeof output !== "boolean") return;

    const turnedOn = output && plug.on !== true;
    await prisma.$transaction([
        prisma.plug.update({
            where: { id: plug.id },
            data: {
                online: true,
                on: output,
                power: typeof apower === "number" ? apower : null,
                ...(turnedOn && { onSince: new Date() }),
            },
        }),
        // Without power the lights are gone, even if the broker hasn't noticed yet
        ...(output ? [] : [prisma.device.updateMany({ where: { plugId: plug.id }, data: { status: 0 } })]),
    ]);
};

export const handleMessage = async (topic: string, payload: string, publish: Publish): Promise<void> => {
    const light = topic.match(/^\/device\/(\d+)\/(register|status)$/);
    if (light !== null) {
        const id = Number(light[1]);
        return light[2] === "register" ? handleRegister(id, payload, publish) : handleLightStatus(id, payload);
    }
    const plug = topic.match(/^([^/]+)\/(online|status\/switch:0)$/);
    if (plug === null) return;
    if (plug[2] === "online") {
        const online = payload === "true";
        const { count } = await prisma.plug.updateMany({ where: { mqttPrefix: plug[1] }, data: { online } });
        // It may have been switched, or restarted in another state, while it was away
        if (online && count > 0) publish(plugMessage(plug[1], "status_update"));
    } else {
        await handlePlugStatus(plug[1], payload);
    }
};

// It isn't documented whether Shelly retains its messages, so ask every plug instead of relying on it
export const handleConnect = async (subscribe: () => Promise<void>, publish: Publish): Promise<void> => {
    await prisma.plug.updateMany({ data: { online: false } });
    await subscribe();
    for (const { mqttPrefix } of await prisma.plug.findMany()) {
        publish(plugMessage(mqttPrefix, "status_update"));
    }
    // Lights that restarted while the site was away have registered without getting their look
    for (const device of await prisma.device.findMany({ orderBy: { id: "asc" } })) {
        publish(lookMessage(device));
    }
};
