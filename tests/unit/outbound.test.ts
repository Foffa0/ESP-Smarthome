import { expect, it } from "vitest";
import { lookMessage, plugMessage, sceneMessage } from "@lib/outbound";

it("keeps the payload the firmware expects", () => {
    expect(lookMessage({ id: 4, type: 0, name: "LED Rope", status: 1, mode: 0, parameter: "1,2,3", brightness: 80 })).toEqual({
        topic: "/device/4/set",
        payload: '{"id":4,"type":0,"name":"LED Rope","status":1,"mode":0,"parameter":"1,2,3","brightness":80,"effects":[]}',
    });
});

it("stays under the 256-byte packet limit by shortening the name", () => {
    const stops = Array.from({ length: 5 }, (_, i) => `255,255,255,${i * 25}`).join("|");
    const m = lookMessage({ id: 2147483647, type: 0, name: "ä".repeat(200), status: 1, mode: 1, parameter: stops, brightness: 255 });
    expect(Buffer.byteLength(m.topic) + Buffer.byteLength(m.payload) + 7).toBeLessThan(256);
    expect(JSON.parse(m.payload).parameter).toBe(stops);
});

it("corrects gradients on the way out", () => {
    const look = { mode: 1, parameter: "255,0,0,10|0,255,0,80", brightness: 1 };
    expect(JSON.parse(sceneMessage(1, look, 10, 5).payload)).toEqual(
        { brightness: 1, mode: 1, parameter: "255,0,0,0|0,255,0,100", fadeRate: 10, dimmerFadeRate: 5 });
});

it("addresses the plug's switch", () => {
    expect(plugMessage("desk", "on")).toEqual({ topic: "desk/command/switch:0", payload: "on" });
});
