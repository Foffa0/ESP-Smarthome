import type { Look } from "@db/data";
import { normalizeParameter } from "@lib/look";

export type Message = { topic: string; payload: string };

// The ESPs' MQTT library silently drops packets of more than 256 bytes. Besides the topic and
// payload, a packet has up to 5 bytes of header and 2 bytes for the topic's length.
const MAX_PACKET = 255;
const PACKET_OVERHEAD = 7;

const byteLength = (text: string) => new TextEncoder().encode(text).length;

export const lookMessage = (
    { id, type, name, status, mode, parameter, brightness }: Look & { id: number; type: number; name: string; status: number },
): Message => {
    const topic = `/device/${id}/set`;
    const build = (shownName: string) => JSON.stringify({
        id, type, name: shownName, status, mode, parameter: normalizeParameter(mode, parameter), brightness, effects: [],
    });
    // The firmware ignores the name, so it is what gives way when a packet would be too large
    const characters = Array.from(name);
    while (characters.length > 0
        && byteLength(topic) + byteLength(build(characters.join(""))) + PACKET_OVERHEAD > MAX_PACKET) {
        characters.pop();
    }
    return { topic, payload: build(characters.join("")) };
};

export const sceneMessage = (id: number, look: Look, fadeTime: number, dimmerFadeTime: number): Message => ({
    topic: `/device/${id}/set`,
    payload: JSON.stringify({
        brightness: look.brightness,
        mode: look.mode,
        parameter: normalizeParameter(look.mode, look.parameter),
        fadeRate: fadeTime,
        dimmerFadeRate: dimmerFadeTime,
    }),
});

export const plugMessage = (prefix: string, command: "on" | "off" | "status_update"): Message => ({
    topic: `${prefix}/command/switch:0`,
    payload: command,
});
