const prisma = require("../../../../lib/prisma");
const { apiError, errorResponse, json } = require("../../../../lib/api");
const { getRequestUser } = require("../../../../lib/security");
const { questionOptions } = require("../../../../lib/quiz");

function parseAnswers(serialized) {
  try {
    const answers = JSON.parse(serialized || "[]");
    return Array.isArray(answers) ? answers : [];
  } catch {
    return [];
  }
}

exports.GET = async function GET(request) {
  try {
    const user = await getRequestUser(request);
    if (!user || user.role !== "STUDENT") throw apiError("Student sign-in required.", 403);

    const [questions, attempts, bookmarks] = await Promise.all([
      prisma.question.findMany({
        where: { quiz: { approved: true, isPublic: true } },
        include: { quiz: { select: { id: true, title: true, subject: true, category: true } } },
        orderBy: [{ quizId: "asc" }, { position: "asc" }],
      }),
      prisma.attempt.findMany({ where: { userId: user.id }, select: { answers: true } }),
      prisma.bookmark.findMany({ where: { userId: user.id }, select: { questionId: true } }),
    ]);

    const activityByQuestion = new Map();
    for (const attempt of attempts) {
      for (const answer of parseAnswers(attempt.answers)) {
        if (!answer.questionId) continue;
        const stats = activityByQuestion.get(answer.questionId) || { attempts: 0, correct: 0 };
        stats.attempts += 1;
        if (answer.correct) stats.correct += 1;
        activityByQuestion.set(answer.questionId, stats);
      }
    }
    const bookmarkedIds = new Set(bookmarks.map((bookmark) => bookmark.questionId));
    const items = questions.map((question) => {
      const stats = activityByQuestion.get(question.id) || { attempts: 0, correct: 0 };
      const accuracy = stats.attempts ? Math.round((stats.correct / stats.attempts) * 100) : null;
      const bookmarked = bookmarkedIds.has(question.id);
      const status = bookmarked || (stats.attempts > 0 && accuracy < 80)
        ? "TO_REVIEW"
        : stats.attempts > 0 ? "MASTERED" : "NEW";
      return {
        id: question.id,
        prompt: question.prompt,
        type: question.type || "MCQ",
        options: questionOptions(question),
        marks: question.marks,
        difficulty: question.difficulty,
        position: question.position,
        quiz: question.quiz,
        attempts: stats.attempts,
        accuracy,
        bookmarked,
        status,
      };
    });
    const attemptedCount = items.reduce((total, item) => total + item.attempts, 0);
    const correctCount = items.reduce((total, item) => total + (activityByQuestion.get(item.id)?.correct || 0), 0);

    return json({
      metrics: {
        accuracy: attemptedCount ? Math.round((correctCount / attemptedCount) * 100) : 0,
        mastered: items.filter((item) => item.status === "MASTERED").length,
        toReview: items.filter((item) => item.status === "TO_REVIEW").length,
        new: items.filter((item) => item.status === "NEW").length,
      },
      items,
    });
  } catch (error) {
    return errorResponse(error);
  }
};
