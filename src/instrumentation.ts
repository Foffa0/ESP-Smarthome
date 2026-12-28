// Connects to the broker as soon as the server starts, not only once somebody opens a page
export async function register() {
    if (process.env.NEXT_RUNTIME === "nodejs") {
        const { getMqtt } = await import("@lib/mqtt");
        getMqtt();
    }
}
