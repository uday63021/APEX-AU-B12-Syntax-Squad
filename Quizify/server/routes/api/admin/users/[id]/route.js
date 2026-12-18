const { z } = require("zod");
const prisma = require("../../../../../lib/prisma");
const { apiError, errorResponse, json, readJson } = require("../../../../../lib/api");
const { getRequestUser, isSameOrigin } = require("../../../../../lib/security");
const { recordActivity } = require("../../../../../lib/activity");

const schema = z.object({
  role: z.enum(["STUDENT", "CREATOR", "ADMIN"]).optional(),
  isDisabled: z.boolean().optional(),
}).refine((value) => value.role !== undefined || value.isDisabled !== undefined);

exports.PATCH = async function PATCH(request, context) {
  try {
    if (!isSameOrigin(request)) throw apiError("Cross-origin request rejected.", 403);
    const actor = await getRequestUser(request);
    if (!actor || actor.role !== "ADMIN") throw apiError("Administrator access required.", 403);
    const { id } = await context.params;
    const input = schema.parse(await readJson(request));
    if (actor.id === id && (input.role && input.role !== "ADMIN" || input.isDisabled === true)) {
      throw apiError("You cannot remove your own administrator access.", 400);
    }
    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) throw apiError("User not found.", 404);
    const removesAdmin = target.role === "ADMIN" && (input.role && input.role !== "ADMIN" || input.isDisabled === true);
    if (removesAdmin) {
      const activeAdmins = await prisma.user.count({ where: { role: "ADMIN", isDisabled: false } });
      if (activeAdmins <= 1) throw apiError("The platform must retain at least one active administrator.", 409);
    }
    const updated = await prisma.user.update({
      where: { id },
      data: { ...(input.role ? { role: input.role } : {}), ...(input.isDisabled !== undefined ? { isDisabled: input.isDisabled } : {}) },
      select: { id: true, name: true, email: true, role: true, isDisabled: true, createdAt: true },
    });
    if (input.role !== undefined || input.isDisabled !== undefined) {
      globalThis.quickQuizIO?.in(`user:${id}`).disconnectSockets(true);
    }
    await recordActivity(actor.id, "USER_UPDATED", `Updated access for ${target.email}`);
    return json({ user: updated });
  } catch (error) {
    return errorResponse(error);
  }
};