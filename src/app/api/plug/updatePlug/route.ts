import { requestStatus } from "@lib/control";
import prisma from "@lib/db";
import { assertLightsExist, savePlug } from "@lib/plugs";
import { HttpError, parsePlugUpdate, withValidation } from "@lib/validation";

export const POST = withValidation(async (request) => {
    const { id, name, mqttPrefix, deviceIds } = await parsePlugUpdate(request);
    const current = await prisma.plug.findUnique({ where: { id } });
    if (current === null) throw new HttpError(404, "Plug not found");
    await assertLightsExist(deviceIds);

    // A different prefix is a different plug, so nothing known about the old one applies
    const isOtherPlug = current.mqttPrefix !== mqttPrefix;
    await savePlug(() => prisma.plug.update({
        where: { id },
        data: {
            name,
            mqttPrefix,
            devices: { set: deviceIds.map((deviceId) => ({ id: deviceId })) },
            ...(isOtherPlug && { online: false, on: null, power: null, onSince: null }),
        },
    }));
    if (isOtherPlug) requestStatus(mqttPrefix);
    return new Response("Success!");
});
