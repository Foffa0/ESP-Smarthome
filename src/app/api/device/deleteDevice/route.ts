import prisma from "@lib/db";
import { parseId, withValidation } from "@lib/validation";

export const POST = withValidation(async (request) => {
    const id = await parseId(request);

    const deleteEffects = prisma.effect.deleteMany({
        where: {
            deviceId: id,
        },
    });

    const deleteDeviceData = prisma.deviceData.deleteMany({
        where: {
            deviceId: id,
        },
    });

    const deleteDevice = prisma.device.delete({
        where: {
            id,
        },
    });

    const transaction = await prisma.$transaction([deleteEffects, deleteDeviceData, deleteDevice]);

    return new Response('Success!', {
        status: 200,
    });
});
