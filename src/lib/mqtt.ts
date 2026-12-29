import mqtt, { type MqttClient } from "mqtt";
import { handleConnect, handleMessage } from "@lib/messages";
import type { Message } from "@lib/outbound";

const TOPICS = ["/device/+/register", "/device/+/status", "+/online", "+/status/switch:0"];

const RETRY_MS = 1000;

export class BrokerDownError extends Error {}

declare const globalThis: {
    mqttGlobal: MqttClient | undefined;
} & typeof global;

const createClient = (): MqttClient => {
    const client = mqtt.connect(process.env.MQTT_URL ?? "mqtt://mqtt-smarthome:1883", {
        clientId: `mqtt_${Math.random().toString(16).slice(3)}`,
        connectTimeout: 4000,
        // A dead connection goes unnoticed for up to 1.5 times this long, and commands sent
        // meanwhile are lost. The default is a minute.
        keepalive: 15,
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
        enqueue("connecting", async () => {
            // The database may still be starting. Giving up would leave the site without any messages.
            while (client.connected) {
                try {
                    return await handleConnect(async () => { await client.subscribeAsync(TOPICS); }, publish);
                } catch (error) {
                    console.error("Failed to start listening, trying again:", error);
                    await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
                }
            }
        });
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
// later, when nobody expects a light to switch any more. For the same reason it uses QoS 0: messages
// with QoS 1 are sent again after reconnecting if the broker didn't confirm them.
export const publish = ({ topic, payload }: Message): void => {
    if (!isConnected()) throw new BrokerDownError();
    getMqtt().publish(topic, payload, { qos: 0, retain: false }, (error) => {
        if (error) console.error(`Failed to publish to ${topic}:`, error);
    });
};
