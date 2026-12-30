import { Mode, type Look } from "@db/data";
import prisma from "@lib/db";
import { sceneTargets } from "@lib/home";
import { normalizeParameter } from "@lib/look";
import { BrokerDownError, isConnected, publish } from "@lib/mqtt";
import { lookMessage, plugMessage, sceneMessage } from "@lib/outbound";
import { HttpError, ValidationError } from "@lib/validation";

const CONFIRM_MS = 3000;
const POLL_MS = 100;

// Asks a plug for its state. Its answer is handled like any other status message.
export const requestStatus = (mqttPrefix: string): void => {
    if (isConnected()) publish(plugMessage(mqttPrefix, "status_update"));
};

// Switches a plug and resolves to whether it confirmed the new state in time
export const switchPlug = async (plug: { id: number; mqttPrefix: string }, on: boolean): Promise<boolean> => {
    publish(plugMessage(plug.mqttPrefix, on ? "on" : "off"));
    // Plugs only report changes by themselves if they are set up to
    publish(plugMessage(plug.mqttPrefix, "status_update"));

    const end = Date.now() + CONFIRM_MS;
    while (Date.now() < end) {
        const current = await prisma.plug.findUnique({ where: { id: plug.id }, select: { on: true } });
        if (current === null) return false;
        if (current.on === on) return true;
        await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    }
    return false;
};

// The type of a LED matrix, whose firmware ignores gradients
const MATRIX = 2;

// Saves a light's look and sends it. A light without power gets it when it next connects.
export const changeLook = async (id: number, { mode, parameter, brightness }: Look): Promise<void> => {
    const device = await prisma.device.findUnique({ where: { id }, include: { plug: true } });
    if (device === null) throw new HttpError(404, "Light not found");
    if (mode === Mode.Gradient && device.type === MATRIX) {
        throw new ValidationError("This light can't show gradients");
    }
    if (!isConnected()) throw new BrokerDownError();

    const updated = await prisma.device.update({
        where: { id },
        data: { mode, parameter: normalizeParameter(mode, parameter), brightness },
    });
    const hasNoPower = device.plug !== null && device.plug.online && device.plug.on === false;
    if (!hasNoPower) publish(lookMessage(updated));
};

// Applies as much of a scene as possible and returns the names of the plugs that didn't follow
export const activateScene = async (id: number): Promise<{ failedPlugs: string[] }> => {
    const scene = await prisma.scene.findUnique({
        where: { id },
        include: { devices: { include: { device: true } }, plugs: true },
    });
    if (scene === null) throw new HttpError(404, "Scene not found");
    if (!isConnected()) throw new BrokerDownError();

    // Saved before anything is switched, so that lights which get power now start with their new look
    await prisma.$transaction(scene.devices.map(({ deviceId, mode, parameter, brightness }) =>
        prisma.device.update({
            where: { id: deviceId },
            data: { mode, parameter: normalizeParameter(mode, parameter), brightness },
        })));

    const targets = scene.controlsPlugs
        ? sceneTargets(scene.plugs, scene.devices.map(({ device }) => device))
        : new Map<number, boolean>();
    for (const { device, ...look } of scene.devices) {
        const losesPower = device.plugId !== null && targets.get(device.plugId) === false;
        if (!losesPower) publish(sceneMessage(device.id, look, scene.fadeTime, scene.dimmerFadeTime));
    }

    const plugs = await prisma.plug.findMany({ where: { id: { in: [...targets.keys()] } }, orderBy: { name: "asc" } });
    const followed = await Promise.all(plugs.map((plug) => plug.online && switchPlug(plug, targets.get(plug.id)!)));
    return { failedPlugs: plugs.filter((_, i) => !followed[i]).map(({ name }) => name) };
};
