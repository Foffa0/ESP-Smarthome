import { Mode, type Look } from "@db/data";

export type Rgb = { r: number; g: number; b: number };
export type Stop = Rgb & { pos: number };

export const MAX_STOPS = 5;

const DEFAULTS = {
    [Mode.Color]: "255,200,0",
    [Mode.Gradient]: "255,200,0,0|255,0,80,100",
    [Mode.Effect]: "0?128",
};

// Effects have no colors the site could know, so they all share this one
const EFFECT_BACKGROUND =
    "linear-gradient(90deg, rgb(255 80 80) 0%, rgb(255 200 60) 25%, rgb(70 220 130) 50%, rgb(60 150 255) 75%, rgb(200 90 255) 100%)";

// Splits "1,2,3" into numbers, or returns null unless there is one valid integer per maximum
const numbers = (text: string, separator: string, maxima: number[]): number[] | null => {
    const parts = text.split(separator);
    const valid = parts.length === maxima.length
        && parts.every((part, i) => /^\d{1,3}$/.test(part) && Number(part) <= maxima[i]);
    return valid ? parts.map(Number) : null;
};

const readColor = (parameter: string): Rgb | null => {
    const n = numbers(parameter, ",", [255, 255, 255]);
    return n && { r: n[0], g: n[1], b: n[2] };
};

const readStops = (parameter: string): Stop[] | null => {
    const stops = parameter.split("|").map((stop): Stop | null => {
        const n = numbers(stop, ",", [255, 255, 255, 100]);
        return n && { r: n[0], g: n[1], b: n[2], pos: n[3] };
    });
    return stops.every((stop): stop is Stop => stop !== null) ? stops : null;
};

const readEffect = (parameter: string) => {
    const n = numbers(parameter, "?", [255, 255]);
    return n && { index: n[0], speed: n[1] };
};

// The firmware handles at most five stops, and reads past its memory unless the last one is at 100
const fixStops = (stops: Stop[]): Stop[] => {
    const sorted = [...stops].sort((a, b) => a.pos - b.pos);
    const last = sorted[sorted.length - 1];
    const others = sorted.length > 1 ? sorted.slice(0, -1).slice(0, MAX_STOPS - 1) : sorted;
    const fixed = [...others, last];
    return fixed.map((stop, i) => ({ ...stop, pos: i === 0 ? 0 : i === fixed.length - 1 ? 100 : stop.pos }));
};

export const parseColor = (parameter: string): Rgb =>
    readColor(parameter) ?? readColor(DEFAULTS[Mode.Color])!;

export const formatColor = ({ r, g, b }: Rgb): string => [r, g, b].map(Math.round).join(",");

export const parseGradient = (parameter: string): Stop[] =>
    fixStops(readStops(parameter) ?? readStops(DEFAULTS[Mode.Gradient])!);

export const formatGradient = (stops: Stop[]): string =>
    fixStops(stops).map((stop) => `${formatColor(stop)},${Math.round(stop.pos)}`).join("|");

export const parseEffect = (parameter: string): { index: number; speed: number } =>
    readEffect(parameter) ?? readEffect(DEFAULTS[Mode.Effect])!;

export const formatEffect = (index: number, speed: number): string => `${index}?${speed}`;

export const isValidParameter = (mode: Mode, parameter: string): boolean => {
    switch (mode) {
        case Mode.Color:
            return readColor(parameter) !== null;
        case Mode.Gradient: {
            const stops = readStops(parameter);
            return stops !== null && stops.length >= 2 && stops.length <= MAX_STOPS;
        }
        case Mode.Effect:
            return readEffect(parameter) !== null;
        default:
            return false;
    }
};

export const normalizeParameter = (mode: Mode, parameter: string): string => {
    switch (mode) {
        case Mode.Gradient:
            return formatGradient(parseGradient(parameter));
        case Mode.Effect: {
            const { index, speed } = parseEffect(parameter);
            return formatEffect(index, speed);
        }
        default:
            return formatColor(parseColor(parameter));
    }
};

export const cssColor = ({ r, g, b }: Rgb): string => `rgb(${r} ${g} ${b})`;

export const lookBackground = ({ mode, parameter }: Look): string => {
    switch (mode) {
        case Mode.Gradient:
            return `linear-gradient(90deg, ${parseGradient(parameter).map((s) => `${cssColor(s)} ${s.pos}%`).join(", ")})`;
        case Mode.Effect:
            return EFFECT_BACKGROUND;
        default:
            return cssColor(parseColor(parameter));
    }
};

// The color at a position between 0 and 100. Expects sorted stops that cover the whole range.
export const colorAt = (stops: Stop[], pos: number): Rgb => {
    const next = stops.findIndex((stop) => stop.pos >= pos);
    const to = stops[next === -1 ? stops.length - 1 : next];
    const from = stops[Math.max(0, stops.indexOf(to) - 1)];
    const share = to.pos === from.pos ? 1 : (pos - from.pos) / (to.pos - from.pos);
    const mix = (a: number, b: number) => Math.round(a + (b - a) * share);
    return { r: mix(from.r, to.r), g: mix(from.g, to.g), b: mix(from.b, to.b) };
};
