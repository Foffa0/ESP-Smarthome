// Where docker-compose.test.yml puts the test services
export const TEST_ENV = {
    DATABASE_URL: "postgresql://test:test@127.0.0.1:55432/smarthome_test",
    MQTT_URL: "mqtt://127.0.0.1:51883",
};
