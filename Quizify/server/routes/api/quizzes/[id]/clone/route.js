const prisma = require("../../../../../lib/prisma");
const { apiError, errorResponse, json, readJson } = require("../../../../../lib/api");
const { getRequestUser, isSameOrigin } = require("../../../../../lib/security");
const { publicQuiz, questionAcceptedAnswers, questionCreateData, questionOptions, questionStudyData } = require("../../../../../lib/quiz");

exports.POST = async function POST(request, context) {
  try {
    if (!isSameOrigin(request)) throw apiError("Cross-origin request rejected.", 403);
    const user = await getRequestUser(request);
    if (!user) throw apiError("Sign in required.", 401);
    const { id } = await context.params;
    const input = await readJson(request);
    const source = await prisma.quiz.findFirst({
      where: { id, approved: true, isPublic: true },
      include: { questions: { orderBy: { position: "asc" } } },
    });
    if (!source) throw apiError("Community quiz not found.", 404);

    const questions = source.questions.map((question) => ({
      type: question.type || "MCQ",
      prompt: question.prompt,
      options: questionOptions(question),
      acceptedAnswers: questionAcceptedAnswers(question),
      studyNotes: questionStudyData(question).notes || "",
      correctIndex: question.correctIndex,
      marks: question.marks,
      difficulty: question.difficulty,
    }));
    const title = typeof input.title === "string" && input.title.trim().length >= 3
      ? input.title.trim().slice(0, 120)
      : `${source.title} (copy)`.slice(0, 120);
    const quiz = await prisma.quiz.create({
      data: {
        title,
        subject: source.subject,
        category: source.category,
        difficulty: source.difficulty,
        timeLimitSec: source.timeLimitSec,
        attemptLimit: source.attemptLimit,
        approved: true,
        isPublic: false,
        clonedFromId: source.id,
        creatorId: user.id,
        questions: { create: questionCreateData(questions) },
      },
      include: { creator: { select: { id: true, name: true } }, questions: { orderBy: { position: "asc" } } },
    });
    return json({ quiz: publicQuiz(quiz) }, 201);
  } catch (error) {
    return errorResponse(error);
  }
};
