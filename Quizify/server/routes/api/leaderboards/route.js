const prisma = require("../../../lib/prisma");
const { errorResponse, json } = require("../../../lib/api");

exports.GET = async function GET(request) {
  try {
    const url = new URL(request.url);
    const quizId = url.searchParams.get("quizId");
    const attempts = await prisma.attempt.findMany({
      where: quizId ? { quizId, quiz: { approved: true, isPublic: true } } : { quiz: { approved: true, isPublic: true } },
      include: { user: { select: { id: true, name: true } }, quiz: { select: { id: true, title: true } } },
      orderBy: [{ percentage: "desc" }, { score: "desc" }, { createdAt: "asc" }],
      take: 500,
    });

    const bestByStudent = new Map();
    for (const attempt of attempts) {
      const current = bestByStudent.get(attempt.userId);
      if (!current || attempt.percentage > current.percentage || (attempt.percentage === current.percentage && attempt.score > current.score)) {
        bestByStudent.set(attempt.userId, {
          userId: attempt.userId,
          name: attempt.user.name,
          quiz: attempt.quiz,
          score: attempt.score,
          totalMarks: attempt.totalMarks,
          percentage: attempt.percentage,
          createdAt: attempt.createdAt,
        });
      }
    }
    const leaderboard = [...bestByStudent.values()]
      .sort((left, right) => right.percentage - left.percentage || right.score - left.score)
      .slice(0, 100)
      .map((entry, index) => ({ rank: index + 1, ...entry }));
    return json({ leaderboard });
  } catch (error) {
    return errorResponse(error);
  }
};