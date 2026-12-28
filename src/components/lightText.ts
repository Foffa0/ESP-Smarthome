import { Mode, type Light, type LightState } from "@db/data";
import { percent } from "@lib/home";
import { parseEffect } from "@lib/look";

const texts: Record<Exclude<LightState, "on">, string> = {
    off: "Off",
    starting: "Starting…",
    offline: "Offline",
    unreachable: "Plug unreachable",
};

// What a light is doing, in a few words
export const lightText = (light: Light): string => {
    if (light.state !== "on") return texts[light.state];
    const effect = light.mode === Mode.Effect ? light.effects[parseEffect(light.parameter).index] : undefined;
    return effect ? `${effect}, ${percent(light.brightness)}` : percent(light.brightness);
};
