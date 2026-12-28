import prisma from "@lib/db";
import { isConnected, publish } from "@lib/mqtt";
import { plugMessage } from "@lib/outbound";

const CONFIRM_MS = 3000;
const POLL_MS = 100;

// Asks a plug for its state. Its answer is handled like any other status message.
export const requestStatus = (mqttPrefix: string): void => {
    if (isConnected()) publish(plugMessage(mqttPrefix, "status_update"));
};

// Switches a plug and resolves to whether it confirmed the new state in time
export const switchPlug = async (plug: { id: number; mqttPrefix: string }, on: boolean): Promise<boolean> => {
    publish(plugMessage(plug.mqttPrefix, on ? "on" : "off"));
    // Plugs only report changes by themselves if they are set up to
    publish(plugMessage(plug.mqttPrefix, "status_update"));

    const end = Date.now() + CONFIRM_MS;
    while (Date.now() < end) {
        const current = await prisma.plug.findUnique({ where: { id: plug.id }, select: { on: true } });
        if (current === null) return false;
        if (current.on === on) return true;
        await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    }
    return false;
};
