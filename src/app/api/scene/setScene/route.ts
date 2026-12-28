import prisma from "@lib/db";
import { parseScene, withValidation } from "@lib/validation";

export const POST = withValidation(async (request) => {
    const data = await parseScene(request);

    const devices = await prisma.device.findMany();
    await prisma.scene.create({
        data: {
            name: data.name,
            fadeTime: data.fadeTime,
            dimmerFadeTime: data.dimmerFadeTime,
            devices: {
                createMany: {
                    data: devices.map((dev) => ({
                        brightness: dev.brightness,
                        mode: dev.mode,
                        parameter: dev.parameter,
                        deviceId: dev.id
                    })),
                }
            }
        }
    })

    return new Response('Success!', {
        status: 200,
    });
});
