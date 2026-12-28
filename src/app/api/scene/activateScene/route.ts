import { activateScene } from "@lib/control";
import { parseId, withValidation } from "@lib/validation";

export const POST = withValidation(async (request) => Response.json(await activateScene(await parseId(request))));
