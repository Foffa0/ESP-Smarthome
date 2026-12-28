import type { MqttClient } from "mqtt";
import { connect } from "./connect";

// Behaves like the real firmware: a new client id for every connection, an unretained last will,
// subscribe before register, and no other messages.
export class FakeEsp {
    received: Record<string, unknown>[] = [];
    private client?: MqttClient;

    constructor(
        readonly id: number,
        readonly info: { type?: number; name?: string; effects?: string[]; brightness?: number; mode?: number } = {},
    ) {}

    async connect() {
        const topic = `/device/${this.id}`;
        const client = await connect({
            keepalive: 15,
            will: { topic: `${topic}/status`, payload: Buffer.from("0"), qos: 0, retain: false },
        });
        client.on("message", (t, payload) => {
            if (t === `${topic}/set`) this.received.push(JSON.parse(payload.toString()));
        });
        this.client = client;
        await client.subscribeAsync(`${topic}/#`);
        await client.publishAsync(`${topic}/register`, JSON.stringify({
            id: this.id, type: 0, name: `Light ${this.id}`, brightness: 255, mode: 0, effects: ["Ocean", "Lava"],
            ...this.info, parameter: "255,200,0",
        }));
    }

    // The broker only notices a power cut later, so the last will arrives after a delay
    async losePower(lateWillMs = 0) {
        await this.client?.endAsync();
        this.client = undefined;
        const helper = await connect();
        setTimeout(async () => {
            await helper.publishAsync(`/device/${this.id}/status`, "0");
            await helper.endAsync();
        }, lateWillMs);
    }

    async stop() {
        await this.client?.endAsync();
        this.client = undefined;
    }
}
