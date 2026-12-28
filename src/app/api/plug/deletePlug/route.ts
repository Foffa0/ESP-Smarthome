import prisma from "@lib/db";
import { savePlug } from "@lib/plugs";
import { parseId, withValidation } from "@lib/validation";

export const POST = withValidation(async (request) => {
    const id = await parseId(request);
    await savePlug(() => prisma.plug.delete({ where: { id } }));
    return new Response("Success!");
});
