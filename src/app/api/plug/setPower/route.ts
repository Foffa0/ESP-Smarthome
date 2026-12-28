import { switchPlug } from "@lib/control";
import prisma from "@lib/db";
import { BrokerDownError, isConnected } from "@lib/mqtt";
import { HttpError, parsePower, withValidation } from "@lib/validation";

export const POST = withValidation(async (request) => {
    const { id, on } = await parsePower(request);
    const plug = await prisma.plug.findUnique({ where: { id } });
    if (plug === null) throw new HttpError(404, "Plug not found");
    if (!isConnected()) throw new BrokerDownError();
    if (!plug.online) throw new HttpError(409, "The plug is offline");
    if (!(await switchPlug(plug, on))) throw new HttpError(504, "The plug didn't respond");
    return new Response("Success!");
});
