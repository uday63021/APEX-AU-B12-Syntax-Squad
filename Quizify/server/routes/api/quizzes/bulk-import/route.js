const { z } = require("zod");
const prisma = require("../../../../lib/prisma");
const { apiError, errorResponse, json, readJson } = require("../../../../lib/api");
const { getRequestUser, isSameOrigin } = require("../../../../lib/security");
const { normalizeQuestionType, normalizeDifficulty, questionCreateData } = require("../../../../lib/quiz");

const questionSchema = z.object({
  type: z.preprocess(normalizeQuestionType, z.enum(["MCQ", "TRUE_FALSE", "FILL_BLANK", "SHORT_ANSWER"])),
  prompt: z.string().trim().min(8).max(500),
  options: z.array(z.string().trim().min(1).max(160)).max(4).optional().default([]),
  correctIndex: z.union([z.number().int().min(0).max(3), z.string()]).optional().default(0),
  acceptedAnswers: z.array(z.string().trim().min(1).max(240)).max(30).optional().default([]),
  answer: z.union([z.string(), z.number().int().min(0).max(3), z.boolean()]).optional(),
  correctAnswer: z.union([z.string(), z.number().int().min(0).max(3), z.boolean()]).optional(),
  studyNotes: z.string().trim().max(800).optional().default(""),
  explanation: z.string().trim().max(800).optional().default(""),
  marks: z.number().int().min(1).max(100).default(1),
  difficulty: z.preprocess(normalizeDifficulty, z.enum(["EASY", "MEDIUM", "HARD"])),
}).superRefine((question, context) => {
  if (question.type === "MCQ" && question.options.length !== 4) {
    context.addIssue({ code: "custom", path: ["options"], message: "MCQ questions require exactly four options." });
  }
  if (question.type === "TRUE_FALSE" && question.correctIndex > 1) {
    context.addIssue({ code: "custom", path: ["correctIndex"], message: "True/False answers must use 0 or 1." });
  }
  const aliasAnswer = question.correctAnswer ?? question.answer;
  if (["FILL_BLANK", "SHORT_ANSWER"].includes(question.type) && question.acceptedAnswers.length === 0 && typeof aliasAnswer !== "string") {
    context.addIssue({ code: "custom", path: ["acceptedAnswers"], message: "Text answers require at least one accepted answer." });
  }
});

const bulkSchema = z.object({
  title: z.string().trim().min(3).max(120),
  subject: z.string().trim().min(2).max(80),
  category: z.string().trim().min(2).max(80),
  difficulty: z.preprocess(normalizeDifficulty, z.enum(["EASY", "MEDIUM", "HARD"])),
  timeLimitSec: z.number().int().min(5).max(180).default(15),
  attemptLimit: z.number().int().min(0).max(100).default(0),
  isPublic: z.boolean().default(true),
  questions: z.array(questionSchema).min(1).max(500),
});

exports.POST = async function POST(request) {
  try {
    if (!isSameOrigin(request)) throw apiError("Cross-origin request rejected.", 403);
    const user = await getRequestUser(request);
    if (!user) throw apiError("Sign in required.", 401);

    const input = bulkSchema.parse(await readJson(request));
    const questions = input.questions.map((question, position) => {
      const aliasAnswer = question.correctAnswer ?? question.answer;
      let correctIndex = question.correctIndex;
      if (typeof aliasAnswer === "boolean") correctIndex = aliasAnswer ? 0 : 1;
      if (typeof aliasAnswer === "string" && /^[\s]*(true|t|yes|1)[\s]*$/i.test(aliasAnswer)) correctIndex = 0;
      if (typeof aliasAnswer === "string" && /^[\s]*(false|f|no|0)[\s]*$/i.test(aliasAnswer)) correctIndex = 1;
      const acceptedAnswers = (question.acceptedAnswers || []).length
        ? question.acceptedAnswers
        : typeof aliasAnswer === "string" && ["FILL_BLANK", "SHORT_ANSWER"].includes(question.type)
          ? [aliasAnswer]
          : [];
      return {
        ...question,
        correctIndex,
        acceptedAnswers,
        studyNotes: question.studyNotes || question.explanation,
        position,
      };
    });

    const quiz = await prisma.quiz.create({
      data: {
        title: input.title,
        subject: input.subject,
        category: input.category,
        difficulty: normalizeDifficulty(input.difficulty),
        timeLimitSec: input.timeLimitSec,
        attemptLimit: input.attemptLimit,
        isPublic: input.isPublic,
        approved: user.role === "ADMIN",
        creatorId: user.id,
        questions: { create: questionCreateData(questions) },
      },
      include: {
        creator: { select: { id: true, name: true } },
        questions: { orderBy: { position: "asc" } },
      },
    });

    return json({
      quiz: {
        id: quiz.id,
        title: quiz.title,
        subject: quiz.subject,
        category: quiz.category,
        difficulty: quiz.difficulty,
        approved: quiz.approved,
        isPublic: quiz.isPublic,
        questionCount: quiz.questions.length,
      },
      imported: quiz.questions.length,
    }, 201);
  } catch (error) {
    return errorResponse(error);
  }
};
