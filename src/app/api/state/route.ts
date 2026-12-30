import type { HomeState, Look, SceneInfo } from "@db/data";
import prisma from "@lib/db";
import { lightState, sceneTargets } from "@lib/home";
import { normalizeParameter } from "@lib/look";
import { isConnected } from "@lib/mqtt";

export const dynamic = "force-dynamic";

const look = ({ mode, parameter, brightness }: Look): Look =>
    ({ mode, parameter: normalizeParameter(mode, parameter), brightness });

export const GET = async () => {
    const [devices, plugs, scenes] = await Promise.all([
        prisma.device.findMany({
            // An effect's position is what gets sent to the ESP
            include: { effects: { orderBy: { id: "asc" } }, plug: true },
            orderBy: { id: "asc" },
        }),
        prisma.plug.findMany({ orderBy: { id: "asc" } }),
        prisma.scene.findMany({
            include: { devices: { include: { device: true }, orderBy: { deviceId: "asc" } }, plugs: true },
            orderBy: { id: "asc" },
        }),
    ]);
    const now = new Date();
    const state: HomeState = {
        connected: isConnected(),
        lights: devices.map((device) => ({
            id: device.id,
            type: device.type,
            name: device.name,
            effects: device.effects.map(({ name }) => name),
            plugId: device.plugId,
            state: lightState(device.status === 1, device.plug, now),
            ...look(device),
        })),
        plugs: plugs.map(({ id, name, mqttPrefix, on, online, power }) => ({ id, name, mqttPrefix, on, online, power })),
        scenes: scenes.map(({ id, name, fadeTime, dimmerFadeTime, controlsPlugs, devices, plugs: recorded }): SceneInfo => {
            const targets = sceneTargets(recorded, devices.map(({ device }) => device));
            return {
                id,
                name,
                // What the firmware makes of 0, which older scenes can have
                fadeTime: fadeTime || 50,
                dimmerFadeTime: dimmerFadeTime || 1,
                controlsPlugs,
                looks: devices.map(({ device, ...saved }) => ({
                    ...look(saved),
                    type: device.type,
                    powered: !controlsPlugs || device.plugId === null || targets.get(device.plugId) === true,
                })),
            };
        }),
    };
    return Response.json(state);
};
