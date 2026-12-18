const { z } = require("zod");
const prisma = require("../../../../lib/prisma");
const { apiError, errorResponse, json, readJson } = require("../../../../lib/api");
const { getRequestUser, isSameOrigin } = require("../../../../lib/security");
const { publicQuiz, questionAcceptedAnswers, questionCreateData, questionOptions, questionStudyData } = require("../../../../lib/quiz");

const schema = z.object({
  title: z.string().trim().min(3).max(120),
  subject: z.string().trim().min(2).max(80),
  category: z.string().trim().min(2).max(80),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD"]),
  timeLimitSec: z.number().int().min(5).max(180),
  questionIds: z.array(z.string().min(1).max(40)).min(1).max(80),
});

exports.GET = async function GET(request) {
  try {
    const user = await getRequestUser(request);
    if (!user || user.role !== "STUDENT") throw apiError("Student sign-in required.", 403);
    const quizzes = await prisma.quiz.findMany({
      where: { creatorId: user.id, isPublic: false },
      include: { creator: { select: { id: true, name: true } }, _count: { select: { questions: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return json({ quizzes: quizzes.map((quiz) => publicQuiz(quiz, false)) });
  } catch (error) {
    return errorResponse(error);
  }
};

exports.POST = async function POST(request) {
  try {
    if (!isSameOrigin(request)) throw apiError("Cross-origin request rejected.", 403);
    const user = await getRequestUser(request);
    if (!user || user.role !== "STUDENT") throw apiError("Student sign-in required.", 403);
    const input = schema.parse(await readJson(request));
    const questionIds = [...new Set(input.questionIds)];
    if (questionIds.length !== input.questionIds.length) throw apiError("Choose each question only once.", 400);

    const [bookmarks, attempts] = await Promise.all([
      prisma.bookmark.findMany({ where: { userId: user.id, questionId: { in: questionIds } }, select: { questionId: true } }),
      prisma.attempt.findMany({ where: { userId: user.id }, select: { answers: true } }),
    ]);
    const allowedIds = new Set(bookmarks.map((bookmark) => bookmark.questionId));
    for (const attempt of attempts) {
      try {
        for (const answer of JSON.parse(attempt.answers || "[]")) {
          if (answer.questionId && !answer.correct) allowedIds.add(answer.questionId);
        }
      } catch { }
    }
    if (questionIds.some((id) => !allowedIds.has(id))) throw apiError("Custom quizzes can only use questions you bookmarked or need to review.", 403);

    const sourceQuestions = await prisma.question.findMany({
      where: { id: { in: questionIds }, OR: [{ quiz: { approved: true, isPublic: true } }, { quiz: { creatorId: user.id } }] },
      include: { quiz: { select: { id: true, title: true } } },
    });
    if (sourceQuestions.length !== questionIds.length) throw apiError("One or more selected questions are unavailable.", 404);
    const byId = new Map(sourceQuestions.map((question) => [question.id, question]));
    const clonedQuestions = questionIds.map((id) => {
      const question = byId.get(id);
      return {
        type: question.type || "MCQ",
        prompt: question.prompt,
        options: questionOptions(question),
        acceptedAnswers: questionAcceptedAnswers(question),
        studyNotes: questionStudyData(question).notes || "",
        correctIndex: question.correctIndex,
        marks: question.marks,
        difficulty: question.difficulty,
      };
    });
    const quiz = await prisma.quiz.create({
      data: {
        title: input.title,
        subject: input.subject,
        category: input.category,
        difficulty: input.difficulty,
        timeLimitSec: input.timeLimitSec,
        attemptLimit: 0,
        isPublic: false,
        approved: true,
        creatorId: user.id,
        questions: { create: questionCreateData(clonedQuestions) },
      },
      include: { creator: { select: { id: true, name: true } }, questions: { orderBy: { position: "asc" } } },
    });
    return json({ quiz: publicQuiz(quiz) }, 201);
  } catch (error) {
    return errorResponse(error);
  }
};
