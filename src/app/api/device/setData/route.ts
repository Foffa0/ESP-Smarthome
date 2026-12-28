import { changeLook } from "@lib/control";
import { parseLookUpdate, withValidation } from "@lib/validation";

export const POST = withValidation(async (request) => {
    const { id, ...look } = await parseLookUpdate(request);
    await changeLook(id, look);
    return new Response("Success!");
});
