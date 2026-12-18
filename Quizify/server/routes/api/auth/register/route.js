const bcrypt = require("bcryptjs");
const { z } = require("zod");
const prisma = require("../../../../lib/prisma");
const { apiError, errorResponse, json, readJson, safeUser } = require("../../../../lib/api");
const { createSessionToken, isSameOrigin, sessionCookie } = require("../../../../lib/security");
const { recordActivity } = require("../../../../lib/activity");

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(10).max(128),
});

exports.POST = async function POST(request) {
  try {
    if (!isSameOrigin(request)) throw apiError("Cross-origin request rejected.", 403);
    const input = schema.parse(await readJson(request));
    const existing = await prisma.user.findUnique({ where: { email: input.email }, select: { id: true } });
    if (existing) throw apiError("An account with this email is already registered. Try signing in instead.", 409);

    const user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash: await bcrypt.hash(input.password, 12),
        role: "STUDENT",
      },
    });
    await recordActivity(user.id, "ACCOUNT_CREATED", "Student account registered");
    return json({ user: safeUser(user) }, 201, { "Set-Cookie": sessionCookie(createSessionToken(user)) });
  } catch (error) {
    if (error.code === "P2002") {
      const target = String(error.meta?.target || "");
      if (target.includes("email") || target.includes("Email")) {
        return json({ error: "An account with this email is already registered. Try signing in instead." }, 409);
      }
      return json({ error: "A unique account detail is already in use. Please check the submitted fields and try again." }, 409);
    }
    if (error.code === "P2031") {
      return json({ error: "Account creation is temporarily unavailable because the database write service is offline. Please try again." }, 503);
    }
    if (error.code === "P2024" || error.code === "P2028") {
      return json({ error: "The database did not respond in time. Please try again." }, 503);
    }
    return errorResponse(error);
  }
};