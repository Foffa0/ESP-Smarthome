import type { MqttClient } from "mqtt";
import { connect } from "./connect";

export class FakeShelly {
    on = true;
    watts = 12;
    ignoreCommands = false;
    reportsChanges = true; // the plug's "generic status update over MQTT" setting
    commands: string[] = [];
    onSwitched?: (on: boolean) => void;
    private client?: MqttClient;

    constructor(readonly prefix: string) {}

    async connect() {
        const client = await connect({
            will: { topic: `${this.prefix}/online`, payload: Buffer.from("false"), qos: 0, retain: false },
        });
        client.on("message", (_topic, payload) => this.handle(payload.toString()));
        this.client = client;
        await client.subscribeAsync(`${this.prefix}/command/switch:0`);
        await client.publishAsync(`${this.prefix}/online`, "true");
        if (this.reportsChanges) await this.report();
    }

    async pressButton() {
        this.set(!this.on);
        if (this.reportsChanges) await this.report();
    }

    async disconnect() {
        await this.client?.publishAsync(`${this.prefix}/online`, "false");
        await this.stop();
    }

    async stop() {
        await this.client?.endAsync();
        this.client = undefined;
    }

    private set(on: boolean) {
        this.on = on;
        this.onSwitched?.(on);
    }

    private handle(command: string) {
        this.commands.push(command);
        if (this.ignoreCommands) return;
        if (command === "status_update") {
            void this.report();
        } else {
            this.set(command === "on");
            if (this.reportsChanges) void this.report();
        }
    }

    private async report() {
        await this.client?.publishAsync(`${this.prefix}/status/switch:0`, JSON.stringify({
            id: 0, source: "mqtt", output: this.on, apower: this.on ? this.watts : 0, voltage: 230.1, current: 0.05,
            aenergy: { total: 11.7 }, temperature: { tC: 46.4, tF: 115.6 },
        }));
    }
}
