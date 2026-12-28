import mqtt, { type IClientOptions, type MqttClient } from "mqtt";
import { TEST_ENV } from "../services.mjs";

export const connect = (options: IClientOptions = {}): Promise<MqttClient> =>
    mqtt.connectAsync(TEST_ENV.MQTT_URL, { reconnectPeriod: 0, username: "user1", password: "test", ...options });
