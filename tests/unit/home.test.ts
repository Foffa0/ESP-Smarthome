import { describe, expect, it } from "vitest";
import { type HomeState, type Light, type LightState, Mode, type PlugInfo } from "@db/data";
import { formatPower, groupLights, lightState, percent, sceneTargets, summary } from "@lib/home";

const now = new Date("2026-01-01T12:00:00Z");
const ago = (s: number) => new Date(now.getTime() - s * 1000);
const plug = (over = {}) => ({ online: true, on: true, onSince: ago(5), ...over });

const light = (state: LightState, brightness: number, over: Partial<Light> = {}): Light => ({
    id: 1, type: 0, name: "Strip", effects: [], plugId: null, mode: Mode.Color, parameter: "1,2,3", state, brightness, ...over,
});
const plugInfo = (id: number, name: string): PlugInfo => ({ id, name, mqttPrefix: name, on: true, online: true, power: null });

describe("lightState", () => {
    it.each([
        ["plug offline wins", true, plug({ online: false }), "unreachable"],
        ["plug has never reported", true, plug({ on: null }), "unreachable"],
        ["plug off", true, plug({ on: false }), "off"],
        ["powered and connected", true, plug(), "on"],
        ["booting", false, plug({ onSince: ago(29) }), "starting"],
        ["did not come back", false, plug({ onSince: ago(31) }), "offline"],
        ["no plug, connected", true, null, "on"],
        ["no plug, not connected", false, null, "offline"],
    ])("%s", (_name, connected, p, expected) => {
        expect(lightState(connected, p, now)).toBe(expected);
    });
});

it("counts connected lights with brightness as on", () => {
    expect(summary([light("on", 200), light("on", 0), light("off", 200)])).toBe("1 of 3 lights on");
    expect(summary([light("on", 200)])).toBe("1 of 1 light on");
    expect(summary([])).toBe("No lights yet");
});

it("groups lights by plug, then lists lights without a plug", () => {
    const state: HomeState = {
        connected: true,
        scenes: [],
        plugs: [plugInfo(1, "Shelf"), plugInfo(2, "Desk")],
        lights: [
            light("on", 1, { id: 1, name: "Rope" }),
            light("on", 1, { id: 2, name: "Strip", plugId: 2 }),
            light("on", 1, { id: 3, name: "Matrix", plugId: 2 }),
        ],
    };
    expect(groupLights(state).map((g) => [g.plug?.name ?? null, g.lights.map((l) => l.name)])).toEqual([
        ["Desk", ["Matrix", "Strip"]],
        ["Shelf", []],
        [null, ["Rope"]],
    ]);
});

it("uses recorded plug states and powers unrecorded plugs that feed the scene's lights", () => {
    expect(sceneTargets([{ plugId: 1, on: false }], [{ plugId: 1 }, { plugId: 2 }, { plugId: null }]))
        .toEqual(new Map([[1, false], [2, true]]));
});

it("formats power and brightness", () => {
    expect([formatPower(0), formatPower(4.26), formatPower(12.4)]).toEqual(["0 W", "4.3 W", "12 W"]);
    expect([percent(0), percent(153), percent(255)]).toEqual(["0%", "60%", "100%"]);
});
