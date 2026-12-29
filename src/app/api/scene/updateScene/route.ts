import prisma from "@lib/db";
import { HttpError, parseSceneUpdate, withValidation } from "@lib/validation";

export const POST = withValidation(async (request) => {
    const { id, ...fields } = await parseSceneUpdate(request);
    const { count } = await prisma.scene.updateMany({ where: { id }, data: fields });
    if (count === 0) throw new HttpError(404, "Scene not found");
    return new Response("Success!");
});
