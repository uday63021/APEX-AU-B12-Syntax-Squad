const bcrypt = require("bcryptjs");
const { z } = require("zod");
const prisma = require("../../../../lib/prisma");
const { apiError, errorResponse, json, readJson } = require("../../../../lib/api");
const { createSessionToken, getRequestUser, isSameOrigin, sessionCookie } = require("../../../../lib/security");
const { recordActivity } = require("../../../../lib/activity");

const passwordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(10).max(128),
});

exports.POST = async function POST(request) {
  try {
    if (!isSameOrigin(request)) throw apiError("Cross-origin request rejected.", 403);
    const user = await getRequestUser(request);
    if (!user) throw apiError("Sign in required.", 401);
    const input = passwordSchema.parse(await readJson(request));
    if (!await bcrypt.compare(input.currentPassword, user.passwordHash)) throw apiError("Current password is incorrect.", 403);
    if (await bcrypt.compare(input.newPassword, user.passwordHash)) throw apiError("Choose a password you have not used before.", 400);

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await bcrypt.hash(input.newPassword, 12), authVersion: { increment: 1 } },
    });
    globalThis.quickQuizIO?.in(`user:${user.id}`).disconnectSockets(true);
    await recordActivity(user.id, "PASSWORD_CHANGED", "Changed account password");
    return json({ ok: true }, 200, { "Set-Cookie": sessionCookie(createSessionToken(updated)) });
  } catch (error) {
    return errorResponse(error);
  }
};