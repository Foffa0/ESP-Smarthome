import type { HomeState, Light, LightState, PlugInfo } from "@db/data";

// How long an ESP may take to boot and reconnect before it counts as offline
const STARTUP_MS = 30_000;

export const lightState = (
    connected: boolean,
    plug: { online: boolean; on: boolean | null; onSince: Date | null } | null,
    now: Date,
): LightState => {
    if (plug !== null) {
        if (!plug.online || plug.on === null) return "unreachable";
        if (!plug.on) return "off";
    }
    if (connected) return "on";
    const starting = plug?.onSince != null && now.getTime() - plug.onSince.getTime() < STARTUP_MS;
    return starting ? "starting" : "offline";
};

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

export const groupLights = ({ lights, plugs }: HomeState): { plug: PlugInfo | null; lights: Light[] }[] => {
    const sorted = [...lights].sort(byName);
    return [
        ...[...plugs].sort(byName).map((plug) => ({ plug, lights: sorted.filter((l) => l.plugId === plug.id) })),
        ...sorted.filter((l) => l.plugId === null).map((l) => ({ plug: null, lights: [l] })),
    ];
};

export const isLit = (light: Light): boolean => light.state === "on" && light.brightness > 0;

export const summary = (lights: Light[]): string =>
    lights.length === 0
        ? "No lights yet"
        : `${lights.filter(isLit).length} of ${lights.length} ${lights.length === 1 ? "light" : "lights"} on`;

// Which plugs a scene switches, and to what. Plugs the scene has no record of are turned on if they
// power one of its lights, which covers scenes saved before plugs existed.
export const sceneTargets = (
    recorded: { plugId: number; on: boolean }[],
    sceneLights: { plugId: number | null }[],
): Map<number, boolean> => {
    const targets = new Map(recorded.map(({ plugId, on }) => [plugId, on]));
    for (const { plugId } of sceneLights) {
        if (plugId !== null && !targets.has(plugId)) targets.set(plugId, true);
    }
    return targets;
};

export const formatPower = (watts: number): string => `${watts < 10 ? Number(watts.toFixed(1)) : Math.round(watts)} W`;

export const percent = (brightness: number): string => `${Math.round((brightness / 255) * 100)}%`;
