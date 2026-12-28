import prisma from "@lib/db";
import { parseScene, withValidation } from "@lib/validation";

export const POST = withValidation(async (request) => {
    const { name, fadeTime, dimmerFadeTime } = await parseScene(request);
    const [devices, plugs] = await Promise.all([prisma.device.findMany(), prisma.plug.findMany()]);
    await prisma.scene.create({
        data: {
            name,
            fadeTime,
            dimmerFadeTime,
            devices: {
                createMany: {
                    data: devices.map(({ id, brightness, mode, parameter }) => ({ deviceId: id, brightness, mode, parameter })),
                },
            },
            plugs: {
                createMany: {
                    // A plug that has never reported has no state to save
                    data: plugs.flatMap(({ id, on }) => (on === null ? [] : [{ plugId: id, on }])),
                },
            },
        },
    });
    return new Response("Success!");
});
