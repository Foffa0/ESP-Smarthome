import { IDevice, Mode } from "@db/data";
import { BrokerDownError } from "@lib/mqtt";

// Upper limit of a Postgres INTEGER column
const MAX_INT = 2147483647;

type Body = Record<string, unknown>;

// An error whose message is meant for the person using the site
export class HttpError extends Error {
    constructor(readonly status: number, message: string) {
        super(message);
    }
}

export class ValidationError extends HttpError {
    constructor(message: string) {
        super(400, message);
    }
}

// Turns expected errors into plain text responses, which the frontend shows as they are
export const withValidation = (handler: (request: Request) => Promise<Response>) =>
    async (request: Request) => {
        try {
            return await handler(request);
        } catch (error) {
            if (error instanceof HttpError) {
                return new Response(error.message, { status: error.status });
            }
            if (error instanceof BrokerDownError) {
                return new Response("No connection to the lights", { status: 503 });
            }
            throw error;
        }
    };

const parseBody = async (request: Request): Promise<Body> => {
    let body: unknown;
    try {
        body = await request.json();
    } catch {
        throw new ValidationError("Body must be valid JSON");
    }
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
        throw new ValidationError("Body must be a JSON object");
    }
    return body as Body;
};

const int = (body: Body, field: string, min: number, max: number): number => {
    const value = body[field];
    if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
        throw new ValidationError(`${field} must be an integer between ${min} and ${max}`);
    }
    return value;
};

const text = (body: Body, field: string, maxLength: number): string => {
    const value = body[field];
    if (typeof value !== "string" || value.trim() === "" || value.length > maxLength) {
        throw new ValidationError(`${field} must be a non-empty string of at most ${maxLength} characters`);
    }
    return value;
};

const isIntUpTo = (value: string, max: number) => /^\d{1,3}$/.test(value) && Number(value) <= max;

const isColor = (parts: string[]) => parts.length === 3 && parts.every((part) => isIntUpTo(part, 255));

const isValidParameter = (mode: Mode, parameter: string): boolean => {
    switch (mode) {
        case Mode.Color: // "r,g,b"
            return isColor(parameter.split(","));
        case Mode.Gradient: // "r,g,b,position|r,g,b,position|..."
            return parameter.split("|").every((stop) => {
                const parts = stop.split(",");
                return parts.length === 4 && isColor(parts.slice(0, 3)) && isIntUpTo(parts[3], 100);
            });
        case Mode.Effect: { // "effectIndex?speed"
            const parts = parameter.split("?");
            return parts.length === 2 && parts.every((part) => isIntUpTo(part, 255));
        }
        default:
            return false;
    }
};

export const parseIdParam = (value: string | null): number => {
    if (value === null || !/^\d{1,10}$/.test(value) || Number(value) > MAX_INT) {
        throw new ValidationError("id must be a number");
    }
    return Number(value);
};

export const parseId = async (request: Request): Promise<number> =>
    int(await parseBody(request), "id", 0, MAX_INT);

export const parseDevice = async (request: Request): Promise<IDevice> => {
    const body = await parseBody(request);
    const mode: Mode = int(body, "mode", Mode.Color, Mode.Effect);
    const parameter = text(body, "parameter", 1000);
    if (!isValidParameter(mode, parameter)) {
        throw new ValidationError("parameter has the wrong format for this mode");
    }
    return {
        id: int(body, "id", 0, MAX_INT),
        type: int(body, "type", 0, MAX_INT),
        name: text(body, "name", 200),
        status: int(body, "status", 0, 1),
        mode,
        parameter,
        brightness: int(body, "brightness", 0, 255),
        effects: [],
    };
};

export const parseScene = async (request: Request) => {
    const body = await parseBody(request);
    return {
        name: text(body, "name", 100),
        fadeTime: int(body, "fadeTime", 0, 100),
        dimmerFadeTime: int(body, "dimmerFadeTime", 0, 50),
    };
};

const boolean = (body: Body, field: string): boolean => {
    const value = body[field];
    if (typeof value !== "boolean") {
        throw new ValidationError(`${field} must be true or false`);
    }
    return value;
};

const ids = (body: Body, field: string): number[] => {
    const value = body[field];
    if (!Array.isArray(value) || value.length > 100
        || !value.every((id) => Number.isInteger(id) && id >= 0 && id <= MAX_INT)) {
        throw new ValidationError(`${field} must be a list of ids`);
    }
    return [...new Set<number>(value)];
};

const plugFields = (body: Body) => {
    const mqttPrefix = text(body, "mqttPrefix", 300);
    // Has to be a single topic level without wildcards, because it becomes part of a topic
    if (!/^[A-Za-z0-9_.-]+$/.test(mqttPrefix)) {
        throw new ValidationError("The MQTT prefix can only contain letters, digits, _, - and .");
    }
    return { name: text(body, "name", 100), mqttPrefix, deviceIds: ids(body, "deviceIds") };
};

export const parsePlug = async (request: Request) => plugFields(await parseBody(request));

export const parsePlugUpdate = async (request: Request) => {
    const body = await parseBody(request);
    return { id: int(body, "id", 0, MAX_INT), ...plugFields(body) };
};

export const parsePower = async (request: Request) => {
    const body = await parseBody(request);
    return { id: int(body, "id", 0, MAX_INT), on: boolean(body, "on") };
};
