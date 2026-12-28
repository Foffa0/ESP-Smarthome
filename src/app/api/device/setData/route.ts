import prisma from "@lib/db";
import mqttClient from "@lib/mqtt";
import { parseDevice, withValidation } from "@lib/validation";

export const POST = withValidation(async (request) => {
    const data = await parseDevice(request);

    // Only publish to devices that exist
    const device = await prisma.device.findUnique({ where: { id: data.id } });
    if (device == null) {
        return new Response('Device not found', { status: 404 });
    }

    mqttClient.publish(`/device/${data.id}/set`, JSON.stringify(data), { qos: 1, retain: false }, (error, packet) => {
        if (error) {
          console.error(error)
        }
    });

    await prisma.device.update({
        where: { id: data.id },
        data: {
            parameter: data.parameter,
            mode: data.mode,
            brightness: data.brightness
        }
    });
    
    return new Response('Success!', {
        status: 200,
    });
});
