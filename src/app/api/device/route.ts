import prisma from "@lib/db";
import { parseIdParam, withValidation } from "@lib/validation";

// Listening for new Devices
export const GET = withValidation(async (request) => {
    const { searchParams } = new URL(request.url);
    const id = parseIdParam(searchParams.get('id'));
    const device = await prisma.device.findUnique({
        where: {
            id,
        },
        include: {
            effects: {
                select: {
                    name: true,
                },
            },
        },
    });
    return Response.json({ device: device })
});
