import mqtt, { type MqttClient } from "mqtt";
import { handleConnect, handleMessage } from "@lib/messages";
import type { Message } from "@lib/outbound";

const TOPICS = ["/device/+/register", "/device/+/status", "+/online", "+/status/switch:0"];

export class BrokerDownError extends Error {}

declare const globalThis: {
    mqttGlobal: MqttClient | undefined;
} & typeof global;

const createClient = (): MqttClient => {
    const client = mqtt.connect(process.env.MQTT_URL ?? "mqtt://mqtt-smarthome:1883", {
        clientId: `mqtt_${Math.random().toString(16).slice(3)}`,
        connectTimeout: 4000,
        username: process.env.MQTT_USER ?? "user1",
        password: process.env.MQTT_PASSWORD ?? "esp-smarthome",
        // handleConnect subscribes itself, after it has reset the plugs
        resubscribe: false,
        queueQoSZero: false,
    });

    // Handles one thing at a time, so that messages take effect in the order they arrived
    let queue = Promise.resolve();
    const enqueue = (description: string, work: () => Promise<void>) => {
        queue = queue.then(work).catch((error) => console.error(`Failed to handle ${description}:`, error));
    };

    client.on("connect", () => {
        console.log("Connected to the MQTT broker");
        enqueue("connecting", () => handleConnect(async () => { await client.subscribeAsync(TOPICS); }, publish));
    });
    client.on("message", (topic, payload) => {
        enqueue(topic, () => handleMessage(topic, payload.toString(), publish));
    });
    client.on("error", (error) => console.error("MQTT error:", error.message));
    return client;
};

// Next.js bundles routes separately, so the client has to live outside of this module to be shared
export const getMqtt = (): MqttClient => (globalThis.mqttGlobal ??= createClient());

export const isConnected = (): boolean => getMqtt().connected;

// Refuses to publish without a connection. MQTT.js would otherwise keep the message and send it
// later, when nobody expects a light to switch any more.
export const publish = ({ topic, payload }: Message): void => {
    if (!isConnected()) throw new BrokerDownError();
    getMqtt().publish(topic, payload, { qos: 1, retain: false }, (error) => {
        if (error) console.error(`Failed to publish to ${topic}:`, error);
    });
};
