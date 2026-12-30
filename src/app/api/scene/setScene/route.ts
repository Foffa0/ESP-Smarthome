import prisma from "@lib/db";
import { parseScene, withValidation } from "@lib/validation";

export const POST = withValidation(async (request) => {
    const fields = await parseScene(request);
    const [devices, plugs] = await Promise.all([prisma.device.findMany(), prisma.plug.findMany()]);
    await prisma.scene.create({
        data: {
            ...fields,
            devices: {
                createMany: {
                    data: devices.map(({ id, brightness, mode, parameter }) => ({ deviceId: id, brightness, mode, parameter })),
                },
            },
            plugs: {
                createMany: {
                    // Recorded even if the scene doesn't control plugs, because that can be changed later.
                    // A plug that has never reported has no state to save
                    data: plugs.flatMap(({ id, on }) => (on === null ? [] : [{ plugId: id, on }])),
                },
            },
        },
    });
    return new Response("Success!");
});
