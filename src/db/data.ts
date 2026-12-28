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

export interface IDevice {
    id: number,
    type: number,
    name: string,
    effects: string[],
    status: number,
    mode: Mode,
    parameter: string,
    brightness: number,
}

export interface IScene {
    id: number,
    name: string,
    fadeTime: number,
    dimmerFadeTime: number,
    devices: IDevice[],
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

export interface SceneInfo {
    id: number,
    name: string,
    looks: Look[],
}

// Everything the browser needs, returned by GET /api/state
export interface HomeState {
    connected: boolean, // whether the site has a connection to the MQTT broker
    lights: Light[],
    plugs: PlugInfo[],
    scenes: SceneInfo[],
}
