import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { TEST_ENV } from "./tests/services.mjs";

const src = (folder: string) => fileURLToPath(new URL(`./src/${folder}`, import.meta.url));

// VS Code starts Windows terminals in "d:\\..." while Node resolves "D:\\...". Vitest would then load
// itself twice and fail, so always use the real path.
const root = realpathSync.native(process.cwd());
process.chdir(root);

export default defineConfig({
    root,
    resolve: {
        alias: {
            "@lib": src("lib"),
            "@db": src("db"),
            "@components": src("components"),
            "@app": src("app"),
        },
    },
    test: {
        projects: [
            {
                extends: true,
                test: { name: "unit", include: ["tests/unit/**/*.test.ts"] },
            },
            {
                extends: true,
                test: {
                    name: "integration",
                    include: ["tests/integration/**/*.test.ts"],
                    globalSetup: "tests/integration/setup.ts",
                    env: TEST_ENV,
                    fileParallelism: false,
                },
            },
        ],
    },
});
