const prisma = require("../../../../lib/prisma");
const { apiError, errorResponse, json, readJson } = require("../../../../lib/api");
const { getRequestUser, isSameOrigin } = require("../../../../lib/security");
const { recordActivity } = require("../../../../lib/activity");
const { publicQuiz, questionCreateData, quizInputSchema } = require("../../../../lib/quiz");

async function findAccessibleQuiz(id, user) {
  const quiz = await prisma.quiz.findUnique({
    where: { id },
    include: {
      creator: { select: { id: true, name: true } },
      questions: { orderBy: { position: "asc" } },
      _count: { select: { questions: true, attempts: true } },
    },
  });
  if (!quiz) throw apiError("Quiz not found.", 404);
  if ((!quiz.approved || !quiz.isPublic) && quiz.creatorId !== user?.id && user?.role !== "ADMIN") {
    throw apiError("Quiz not found.", 404);
  }
  return quiz;
}

exports.GET = async function GET(request, context) {
  try {
    const { id } = await context.params;
    const user = await getRequestUser(request);
    const quiz = await findAccessibleQuiz(id, user);
    const canManage = user && (user.role === "ADMIN" || user.id === quiz.creatorId);
    return json({ quiz: publicQuiz(quiz, true, canManage) });
  } catch (error) {
    return errorResponse(error);
  }
};

exports.PATCH = async function PATCH(request, context) {
  try {
    if (!isSameOrigin(request)) throw apiError("Cross-origin request rejected.", 403);
    const user = await getRequestUser(request);
    if (!user) throw apiError("Sign in required.", 401);
    const { id } = await context.params;
    const existing = await prisma.quiz.findUnique({ where: { id }, include: { _count: { select: { attempts: true } } } });
    if (!existing) throw apiError("Quiz not found.", 404);
    if (existing.creatorId !== user.id && user.role !== "ADMIN") throw apiError("You cannot edit this quiz.", 403);
    if (existing._count.attempts > 0) throw apiError("A quiz with recorded attempts cannot be edited.", 409);

    const input = quizInputSchema.parse(await readJson(request));
    const quiz = await prisma.$transaction(async (transaction) => {
      await transaction.question.deleteMany({ where: { quizId: id } });
      return transaction.quiz.update({
        where: { id },
        data: {
          title: input.title,
          subject: input.subject,
          category: input.category,
          difficulty: input.difficulty,
          timeLimitSec: input.timeLimitSec,
          attemptLimit: input.attemptLimit,
          isPublic: input.isPublic,
          approved: user.role === "ADMIN" ? existing.approved : false,
          questions: { create: questionCreateData(input.questions) },
        },
        include: { creator: { select: { id: true, name: true } }, questions: { orderBy: { position: "asc" } } },
      });
    });
    await recordActivity(user.id, "QUIZ_UPDATED", `Updated quiz: ${quiz.title}`);
    return json({ quiz: publicQuiz(quiz) });
  } catch (error) {
    return errorResponse(error);
  }
};

exports.DELETE = async function DELETE(request, context) {
  try {
    if (!isSameOrigin(request)) throw apiError("Cross-origin request rejected.", 403);
    const user = await getRequestUser(request);
    if (!user) throw apiError("Sign in required.", 401);
    const { id } = await context.params;
    const quiz = await prisma.quiz.findUnique({ where: { id }, include: { _count: { select: { attempts: true } } } });
    if (!quiz) throw apiError("Quiz not found.", 404);
    if (quiz.creatorId !== user.id && user.role !== "ADMIN") throw apiError("You cannot delete this quiz.", 403);
    if (quiz._count.attempts > 0) throw apiError("A quiz with recorded attempts cannot be deleted.", 409);
    await prisma.quiz.delete({ where: { id } });
    await recordActivity(user.id, "QUIZ_DELETED", `Deleted quiz: ${quiz.title}`);
    return json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
};