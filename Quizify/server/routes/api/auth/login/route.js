const bcrypt = require("bcryptjs");
const { z } = require("zod");
const prisma = require("../../../../lib/prisma");
const { apiError, errorResponse, json, readJson, safeUser } = require("../../../../lib/api");
const { createSessionToken, isSameOrigin, sessionCookie } = require("../../../../lib/security");
const { recordActivity } = require("../../../../lib/activity");
const { allowAttempt } = require("../../../../lib/rate-limit");

const schema = z.object({
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(128),
});

exports.POST = async function POST(request) {
  try {
    if (!isSameOrigin(request)) throw apiError("Cross-origin request rejected.", 403);
    const address = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    if (!allowAttempt(address)) throw apiError("Too many sign-in attempts. Try again later.", 429);
    const input = schema.parse(await readJson(request));
    const user = await prisma.user.findUnique({ where: { email: input.email } });
    const matches = user && await bcrypt.compare(input.password, user.passwordHash);
    if (!user || !matches || user.isDisabled) throw apiError("Email or password is incorrect.", 401);

    await recordActivity(user.id, "LOGIN", "User signed in");
    return json({ user: safeUser(user) }, 200, { "Set-Cookie": sessionCookie(createSessionToken(user)) });
  } catch (error) {
    return errorResponse(error);
  }
};