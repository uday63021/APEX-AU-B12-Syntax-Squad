const { z } = require("zod");
const prisma = require("../../../../../lib/prisma");
const { apiError, errorResponse, json, readJson } = require("../../../../../lib/api");
const { getRequestUser, isSameOrigin } = require("../../../../../lib/security");
const { recordActivity } = require("../../../../../lib/activity");

const schema = z.object({ approved: z.boolean() });

exports.PATCH = async function PATCH(request, context) {
  try {
    if (!isSameOrigin(request)) throw apiError("Cross-origin request rejected.", 403);
    const user = await getRequestUser(request);
    if (!user || user.role !== "ADMIN") throw apiError("Administrator access required.", 403);
    const { id } = await context.params;
    const input = schema.parse(await readJson(request));
    const quiz = await prisma.quiz.update({ where: { id }, data: { approved: input.approved } });
    await recordActivity(user.id, input.approved ? "QUIZ_APPROVED" : "QUIZ_UNPUBLISHED", `${input.approved ? "Approved" : "Unpublished"} quiz: ${quiz.title}`);
    return json({ quiz: { id: quiz.id, approved: quiz.approved } });
  } catch (error) {
    if (error.code === "P2025") return json({ error: "Quiz not found." }, 404);
    return errorResponse(error);
  }
};