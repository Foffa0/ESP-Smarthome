import prisma from "@lib/db";
import { parseId, withValidation } from "@lib/validation";

export const POST = withValidation(async (request) => {
    const id = await parseId(request);

    const deleteDeviceData = prisma.deviceData.deleteMany({
        where: {
            sceneId: id,
        },
    });

    const deleteScene = prisma.scene.delete({
        where: {
            id,
        },
    });

    const transaction = await prisma.$transaction([deleteDeviceData, deleteScene]);

    return new Response('Success!', {
        status: 200,
    });
});
