import { describe, expect, it } from "vitest";
import { Mode } from "@db/data";
import { colorAt, formatGradient, lookBackground, normalizeParameter, parseEffect } from "@lib/look";

describe("normalizeParameter", () => {
    it.each([
        [Mode.Color, "1,2,3", "1,2,3"],
        [Mode.Effect, "4?200", "4?200"],
        [Mode.Gradient, "255,0,0,0|0,255,0,100", "255,0,0,0|0,255,0,100"],
        // ends are pinned to 0 and 100
        [Mode.Gradient, "255,0,0,10|0,255,0,80", "255,0,0,0|0,255,0,100"],
        // sorted by position
        [Mode.Gradient, "0,255,0,100|255,0,0,0", "255,0,0,0|0,255,0,100"],
        // more than five stops: keep the first four and the last
        [Mode.Gradient, "1,0,0,0|2,0,0,20|3,0,0,40|4,0,0,60|5,0,0,80|6,0,0,100",
            "1,0,0,0|2,0,0,20|3,0,0,40|4,0,0,60|6,0,0,100"],
        // one stop becomes a flat gradient
        [Mode.Gradient, "9,9,9,50", "9,9,9,0|9,9,9,100"],
        // a parameter that belongs to another mode falls back to the default
        [Mode.Effect, "255,200,0", "0?128"],
        [Mode.Gradient, "255,200,0", "255,200,0,0|255,0,80,100"],
        [Mode.Color, "0?128", "255,200,0"],
    ])("mode %s: %s -> %s", (mode, input, expected) => {
        expect(normalizeParameter(mode, input)).toBe(expected);
    });
});

it("rounds positions when formatting", () => {
    expect(formatGradient([{ r: 1, g: 2, b: 3, pos: 0 }, { r: 4, g: 5, b: 6, pos: 33.4 }, { r: 7, g: 8, b: 9, pos: 100 }]))
        .toBe("1,2,3,0|4,5,6,33|7,8,9,100");
});

it("reads the saved effect and speed", () => {
    expect(parseEffect("7?90")).toEqual({ index: 7, speed: 90 });
});

it("renders backgrounds", () => {
    expect(lookBackground({ mode: Mode.Color, parameter: "1,2,3", brightness: 9 })).toBe("rgb(1 2 3)");
    expect(lookBackground({ mode: Mode.Gradient, parameter: "1,2,3,0|4,5,6,100", brightness: 9 }))
        .toBe("linear-gradient(90deg, rgb(1 2 3) 0%, rgb(4 5 6) 100%)");
});

it("mixes the color at a position of a gradient", () => {
    const stops = [{ r: 0, g: 0, b: 0, pos: 0 }, { r: 255, g: 255, b: 255, pos: 100 }];
    expect(colorAt(stops, 50)).toEqual({ r: 128, g: 128, b: 128 });
    expect(colorAt(stops, 0)).toEqual({ r: 0, g: 0, b: 0 });
    expect(colorAt([...stops.slice(0, 1), { r: 9, g: 9, b: 9, pos: 50 }, stops[1]], 50)).toEqual({ r: 9, g: 9, b: 9 });
});
