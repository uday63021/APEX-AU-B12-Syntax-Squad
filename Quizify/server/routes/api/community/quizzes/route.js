const prisma = require("../../../../lib/prisma");
const { errorResponse, json } = require("../../../../lib/api");
const { publicQuiz } = require("../../../../lib/quiz");

exports.GET = async function GET(request) {
  try {
    const url = new URL(request.url);
    const where = { approved: true, isPublic: true };
    const subject = url.searchParams.get("subject");
    const category = url.searchParams.get("category");
    const difficulty = url.searchParams.get("difficulty");
    const search = url.searchParams.get("search")?.trim();
    if (subject) where.subject = subject;
    if (category) where.category = category;
    if (["EASY", "MEDIUM", "HARD"].includes(difficulty)) where.difficulty = difficulty;
    if (search) where.title = { contains: search };

    const quizzes = await prisma.quiz.findMany({
      where,
      include: {
        creator: { select: { id: true, name: true } },
        _count: { select: { questions: true, attempts: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 100,
    });
    return json({ quizzes: quizzes.map((quiz) => publicQuiz(quiz, false)) });
  } catch (error) {
    return errorResponse(error);
  }
};
