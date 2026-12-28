import { defineConfig } from "@playwright/test";
import { TEST_ENV } from "./tests/services.mjs";

const PORT = 3100;

export default defineConfig({
    testDir: "tests/e2e",
    outputDir: "node_modules/.cache/playwright",
    globalSetup: "./tests/integration/setup.ts",
    workers: 1, // the tests share one database
    timeout: 20_000,
    use: { baseURL: `http://localhost:${PORT}`, channel: "chrome", viewport: { width: 1000, height: 900 } },
    webServer: {
        command: `npx next dev -p ${PORT}`,
        url: `http://localhost:${PORT}/api/state`,
        env: TEST_ENV,
        reuseExistingServer: true,
        timeout: 60_000,
    },
});
