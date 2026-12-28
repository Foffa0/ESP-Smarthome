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
