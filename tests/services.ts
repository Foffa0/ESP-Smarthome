// Where docker-compose.test.yml puts the test services
export const TEST_ENV = {
    DATABASE_URL: "postgresql://test:test@localhost:55432/smarthome_test",
    MQTT_URL: "mqtt://localhost:51883",
};
