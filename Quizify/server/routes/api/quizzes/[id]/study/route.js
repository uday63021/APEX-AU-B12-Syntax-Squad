const prisma = require("../../../../../lib/prisma");
const { apiError, errorResponse, json } = require("../../../../../lib/api");
const { getRequestUser } = require("../../../../../lib/security");
const { publicQuiz } = require("../../../../../lib/quiz");

exports.GET = async function GET(request, context) {
  try {
    const user = await getRequestUser(request);
    if (!user || user.role !== "STUDENT") throw apiError("Student sign-in required.", 403);
    const { id } = await context.params;
    const [quiz, attempt] = await Promise.all([
      prisma.quiz.findUnique({
        where: { id },
        include: {
          creator: { select: { id: true, name: true } },
          questions: { orderBy: { position: "asc" } },
          _count: { select: { questions: true } },
        },
      }),
      prisma.attempt.findFirst({ where: { userId: user.id, quizId: id }, select: { id: true } }),
    ]);
    if (!quiz || (!quiz.isPublic && quiz.creatorId !== user.id) || (!quiz.approved && quiz.creatorId !== user.id)) throw apiError("Quiz not found.", 404);
    if (!attempt) throw apiError("Complete this quiz before opening its study modes.", 403);
    return json({ quiz: publicQuiz(quiz, true, true) });
  } catch (error) {
    return errorResponse(error);
  }
};
