const { z } = require("zod");
const prisma = require("../../../../lib/prisma");
const { apiError, errorResponse, json, readJson } = require("../../../../lib/api");
const { getRequestUser, isSameOrigin } = require("../../../../lib/security");
const { questionAcceptedAnswers, questionOptions, questionStudyData } = require("../../../../lib/quiz");

const bookmarkSchema = z.object({ questionId: z.string().min(1).max(40) });

exports.GET = async function GET(request) {
  try {
    const user = await getRequestUser(request);
    if (!user || user.role !== "STUDENT") throw apiError("Student sign-in required.", 403);
    const bookmarks = await prisma.bookmark.findMany({
      where: { userId: user.id },
      include: { question: { include: { quiz: { select: {
        id: true,
        title: true,
        subject: true,
        category: true,
        attempts: { where: { userId: user.id }, select: { id: true }, take: 1 },
      } } } } },
      orderBy: { createdAt: "desc" },
    });
    return json({ bookmarks: bookmarks.map(({ id, createdAt, question }) => {
      const { attempts, ...quiz } = question.quiz;
      const reviewed = attempts.length > 0;
      return {
        id,
        createdAt,
        question: {
          id: question.id,
          prompt: question.prompt,
          type: question.type || "MCQ",
          options: questionOptions(question),
          acceptedAnswers: reviewed ? questionAcceptedAnswers(question) : [],
          studyData: reviewed ? questionStudyData(question) : {},
          correctIndex: reviewed && !["FILL_BLANK", "SHORT_ANSWER"].includes(question.type) ? question.correctIndex : null,
          reviewed,
          difficulty: question.difficulty,
          marks: question.marks,
          quiz,
        },
      };
    }) });
  } catch (error) {
    return errorResponse(error);
  }
};

exports.POST = async function POST(request) {
  try {
    if (!isSameOrigin(request)) throw apiError("Cross-origin request rejected.", 403);
    const user = await getRequestUser(request);
    if (!user || user.role !== "STUDENT") throw apiError("Student sign-in required.", 403);
    const { questionId } = bookmarkSchema.parse(await readJson(request));
    const question = await prisma.question.findFirst({
      where: { id: questionId, quiz: { approved: true, OR: [{ isPublic: true }, { creatorId: user.id }] } },
      select: { id: true },
    });
    if (!question) throw apiError("Question not found.", 404);
    const bookmark = await prisma.bookmark.upsert({
      where: { userId_questionId: { userId: user.id, questionId } },
      update: {},
      create: { userId: user.id, questionId },
      select: { id: true, questionId: true, createdAt: true },
    });
    return json({ bookmark }, 201);
  } catch (error) {
    return errorResponse(error);
  }
};

exports.DELETE = async function DELETE(request) {
  try {
    if (!isSameOrigin(request)) throw apiError("Cross-origin request rejected.", 403);
    const user = await getRequestUser(request);
    if (!user || user.role !== "STUDENT") throw apiError("Student sign-in required.", 403);
    const { questionId } = bookmarkSchema.parse(await readJson(request));
    await prisma.bookmark.deleteMany({ where: { userId: user.id, questionId } });
    return json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
};