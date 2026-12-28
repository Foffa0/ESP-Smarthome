import { Prisma } from "@prisma/client";
import prisma from "@lib/db";
import { HttpError, ValidationError } from "@lib/validation";

export const assertLightsExist = async (ids: number[]) => {
    if (await prisma.device.count({ where: { id: { in: ids } } }) !== ids.length) {
        throw new ValidationError("One of the lights doesn't exist any more");
    }
};

// Saves a plug, and explains the two things that can go wrong with it
export const savePlug = async <T>(save: () => Promise<T>): Promise<T> => {
    try {
        return await save();
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
            if (error.code === "P2002") throw new HttpError(409, "Another plug already uses this prefix");
            if (error.code === "P2025") throw new HttpError(404, "Plug not found");
        }
        throw error;
    }
};
