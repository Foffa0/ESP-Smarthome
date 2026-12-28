import { requestStatus } from "@lib/control";
import prisma from "@lib/db";
import { assertLightsExist, savePlug } from "@lib/plugs";
import { parsePlug, withValidation } from "@lib/validation";

export const POST = withValidation(async (request) => {
    const { name, mqttPrefix, deviceIds } = await parsePlug(request);
    await assertLightsExist(deviceIds);
    await savePlug(() => prisma.plug.create({
        data: { name, mqttPrefix, devices: { connect: deviceIds.map((id) => ({ id })) } },
    }));
    requestStatus(mqttPrefix);
    return new Response("Success!");
});
