import { connect as openSocket, createServer, type Server, type Socket } from "node:net";
import { TEST_ENV } from "../services.mjs";

// A connection to the test broker that can go dead without either side noticing
export class FakeLink {
    private server?: Server;
    private sockets = new Set<Socket>();
    private dead = false;

    // Resolves to the address to use instead of the broker's
    async open(): Promise<string> {
        const broker = new URL(TEST_ENV.MQTT_URL);
        this.server = createServer((near) => {
            const far = openSocket(Number(broker.port), broker.hostname);
            for (const [from, to] of [[near, far], [far, near]]) {
                this.sockets.add(from);
                from.on("data", (data) => { if (!this.dead) to.write(data); });
                from.on("close", () => { this.sockets.delete(from); to.destroy(); });
                from.on("error", () => {});
            }
        });
        await new Promise<void>((resolve) => this.server!.listen(0, "127.0.0.1", resolve));
        const { port } = this.server.address() as { port: number };
        return `mqtt://127.0.0.1:${port}`;
    }

    goDead() {
        this.dead = true;
    }

    // Closes the current connection. New ones work again.
    reset() {
        for (const socket of this.sockets) socket.destroy();
        this.dead = false;
    }

    async close() {
        this.reset();
        await new Promise((resolve) => this.server?.close(resolve));
    }
}
