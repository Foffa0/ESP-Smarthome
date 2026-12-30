export enum Mode {
    Color,
    Gradient,
    Effect
}

// What a light shows: brightness is 0 to 255, parameter depends on the mode
export interface Look {
    mode: Mode,
    parameter: string,
    brightness: number,
}

export type LightState = "on" | "off" | "starting" | "offline" | "unreachable";

export interface Light extends Look {
    id: number,
    type: number,
    name: string,
    effects: string[],
    plugId: number | null,
    state: LightState,
}

export interface PlugInfo {
    id: number,
    name: string,
    mqttPrefix: string,
    on: boolean | null, // null until the plug has reported for the first time
    online: boolean,
    power: number | null, // watts
}

// How a scene sets one of its lights
export interface SceneLook extends Look {
    type: number,
    powered: boolean, // false if the scene turns off the light's plug
}

export interface SceneInfo {
    id: number,
    name: string,
    fadeTime: number, // milliseconds per step of a color fade, 1 is instant
    dimmerFadeTime: number, // the same for brightness
    controlsPlugs: boolean, // whether it also switches the plugs
    looks: SceneLook[],
}

// Everything the browser needs, returned by GET /api/state
export interface HomeState {
    connected: boolean, // whether the site has a connection to the MQTT broker
    lights: Light[],
    plugs: PlugInfo[],
    scenes: SceneInfo[],
}
