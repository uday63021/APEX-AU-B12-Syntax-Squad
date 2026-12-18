const prisma = require("../../../../lib/prisma");
const { apiError, errorResponse, json } = require("../../../../lib/api");
const { getRequestUser } = require("../../../../lib/security");
const { publicQuiz } = require("../../../../lib/quiz");

exports.GET = async function GET(request) {
  try {
    const user = await getRequestUser(request);
    if (!user || user.role !== "ADMIN") throw apiError("Administrator access required.", 403);
    const quizzes = await prisma.quiz.findMany({
      include: {
        creator: { select: { id: true, name: true } },
        _count: { select: { questions: true, attempts: true, liveGames: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return json({ quizzes: quizzes.map((quiz) => publicQuiz(quiz, false)) });
  } catch (error) {
    return errorResponse(error);
  }
};