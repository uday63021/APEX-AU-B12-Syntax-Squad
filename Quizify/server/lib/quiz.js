const { z } = require("zod");

const normalizeQuestionType = (value) => {
  const normalized = String(value ?? "MCQ").trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (["TRUEFALSE", "TRUE_FALSE", "TRUE/FALSE", "BOOLEAN", "TF"].includes(normalized)) return "TRUE_FALSE";
  if (["FILLBLANK", "FILL_IN_THE_BLANK", "FILL_BLANK", "BLANK"].includes(normalized)) return "FILL_BLANK";
  if (["SHORTANSWER", "SHORT_ANSWER", "TEXT"].includes(normalized)) return "SHORT_ANSWER";
  if (["MULTIPLE_CHOICE", "MULTIPLECHOICE", "MCQ"].includes(normalized)) return "MCQ";
  return normalized;
};

const normalizeDifficulty = (value) => String(value ?? "MEDIUM").trim().toUpperCase();
const difficultySchema = z.preprocess(normalizeDifficulty, z.enum(["EASY", "MEDIUM", "HARD"]));
const questionTypeSchema = z.preprocess(normalizeQuestionType, z.enum(["MCQ", "TRUE_FALSE", "FILL_BLANK", "SHORT_ANSWER"]));

const questionInputSchema = z.object({
  type: questionTypeSchema.default("MCQ"),
  prompt: z.string().trim().min(8).max(500),
  options: z.array(z.string().trim().min(1).max(160)).max(4).optional(),
  acceptedAnswers: z.array(z.string().trim().min(1).max(240)).max(30).optional().default([]),
  studyNotes: z.string().trim().max(800).optional().default(""),
  correctIndex: z.number().int().min(0).max(3).default(0),
  marks: z.number().int().min(1).max(100),
  difficulty: difficultySchema,
}).superRefine((question, context) => {
  if (question.type === "MCQ" && question.options?.length !== 4) {
    context.addIssue({ code: "custom", path: ["options"], message: "MCQ questions require four options." });
  }
  if (question.type === "TRUE_FALSE" && question.correctIndex > 1) {
    context.addIssue({ code: "custom", path: ["correctIndex"], message: "True/False answers must use True or False." });
  }
  if (["FILL_BLANK", "SHORT_ANSWER"].includes(question.type) && question.acceptedAnswers.length === 0) {
    context.addIssue({ code: "custom", path: ["acceptedAnswers"], message: "Add at least one accepted answer." });
  }
});

const quizInputSchema = z.object({
  title: z.string().trim().min(3).max(120),
  subject: z.string().trim().min(2).max(80),
  category: z.string().trim().min(2).max(80),
  difficulty: difficultySchema,
  timeLimitSec: z.number().int().min(5).max(180),
  attemptLimit: z.number().int().min(0).max(100),
  isPublic: z.boolean().default(true),
  questions: z.array(questionInputSchema).min(1).max(80),
});

function questionCreateData(questions) {
  return questions.map((question, index) => {
    const normalizedType = normalizeQuestionType(question.type);
    const options = normalizedType === "MCQ" ? (question.options || []) : normalizedType === "TRUE_FALSE" ? ["True", "False"] : [];
    const legacyOptions = [...options, "", "", "", ""].slice(0, 4);
    return {
      prompt: question.prompt,
      optionA: legacyOptions[0],
      optionB: legacyOptions[1],
      optionC: legacyOptions[2],
      optionD: legacyOptions[3],
      correctIndex: normalizedType === "TRUE_FALSE" && typeof question.correctIndex === "string"
        ? (/^(true|t|yes|1)$/i.test(question.correctIndex) ? 0 : 1)
        : Number(question.correctIndex ?? 0),
      type: normalizedType,
      optionsJson: JSON.stringify(options),
      acceptedAnswersJson: (question.acceptedAnswers || []).length ? JSON.stringify(question.acceptedAnswers) : null,
      studyDataJson: question.studyNotes ? JSON.stringify({ notes: question.studyNotes }) : null,
      marks: question.marks,
      difficulty: normalizeDifficulty(question.difficulty),
      position: index,
    };
  });
}

function questionOptions(question) {
  question = { ...question, type: normalizeQuestionType(question.type) };
  if (question.optionsJson) {
    try {
      const options = JSON.parse(question.optionsJson);
      if (Array.isArray(options) && options.every((option) => typeof option === "string")) return options;
    } catch { }
  }
  if (question.type === "TRUE_FALSE") return ["True", "False"];
  if (question.type === "FILL_BLANK" || question.type === "SHORT_ANSWER") return [];
  return [question.optionA, question.optionB, question.optionC, question.optionD];
}

function questionAcceptedAnswers(question) {
  try {
    const answers = question.acceptedAnswersJson ? JSON.parse(question.acceptedAnswersJson) : [];
    return Array.isArray(answers) ? answers.filter((answer) => typeof answer === "string") : [];
  } catch {
    return [];
  }
}

function questionStudyData(question) {
  try {
    const data = question.studyDataJson ? JSON.parse(question.studyDataJson) : {};
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch {
    return {};
  }
}

function normalizeText(value) {
  return String(value ?? "").trim().toLocaleLowerCase().replace(/\s+/g, " ");
}

function answerTokens(value) {
  const ignored = new Set(["a", "an", "and", "are", "as", "at", "by", "for", "from", "in", "is", "of", "on", "or", "the", "to", "was", "were", "with"]);
  return new Set((String(value ?? "").toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter((token) => !ignored.has(token)));
}

function evaluateAnswer(question, submittedAnswer) {
  const type = normalizeQuestionType(question.type);
  const marks = question.marks || 1;
  const acceptedAnswers = questionAcceptedAnswers(question);
  if (type === "MCQ" || type === "TRUE_FALSE") {
    let selectedIndex = submittedAnswer;
    if (type === "TRUE_FALSE" && typeof submittedAnswer === "boolean") selectedIndex = submittedAnswer ? 0 : 1;
    if (type === "TRUE_FALSE" && typeof submittedAnswer === "string") {
      const normalized = normalizeText(submittedAnswer);
      if (normalized === "true") selectedIndex = 0;
      if (normalized === "false") selectedIndex = 1;
    }
    const correct = Number.isInteger(selectedIndex) && selectedIndex === question.correctIndex;
    return { correct, earnedMarks: correct ? marks : 0 };
  }

  const normalized = normalizeText(submittedAnswer);
  if (acceptedAnswers.some((answer) => normalizeText(answer) === normalized)) return { correct: true, earnedMarks: marks };
  if (type === "FILL_BLANK" || !normalized) return { correct: false, earnedMarks: 0 };

  const submittedTokens = answerTokens(normalized);
  if (!submittedTokens.size) return { correct: false, earnedMarks: 0 };
  const overlap = acceptedAnswers.reduce((best, answer) => {
    const expectedTokens = answerTokens(answer);
    if (!expectedTokens.size) return best;
    let shared = 0;
    for (const token of submittedTokens) if (expectedTokens.has(token)) shared += 1;
    const f1 = (2 * shared) / (submittedTokens.size + expectedTokens.size);
    return Math.max(best, f1);
  }, 0);
  const earnedMarks = Math.round(marks * overlap * 100) / 100;
  return { correct: earnedMarks >= marks, earnedMarks };
}

function publicQuestion(question, includeAnswer = false) {
  const type = normalizeQuestionType(question.type);
  const options = questionOptions(question);
  const acceptedAnswers = questionAcceptedAnswers(question);
  const studyData = questionStudyData(question);
  const correctAnswer = ["FILL_BLANK", "SHORT_ANSWER"].includes(type)
    ? acceptedAnswers
    : options[question.correctIndex];

  return {
    id: question.id,
    prompt: question.prompt,
    type,
    options,
    marks: question.marks,
    difficulty: question.difficulty,
    position: question.position,
    ...(includeAnswer ? {
      correctIndex: question.correctIndex,
      correctAnswer,
      acceptedAnswers,
      explanation: studyData.notes || "",
      studyData,
    } : {}),
  };
}

function publicQuiz(quiz, includeQuestions = true, includeAnswers = false) {
  return {
    id: quiz.id,
    title: quiz.title,
    subject: quiz.subject,
    category: quiz.category,
    difficulty: quiz.difficulty,
    clonedFromId: quiz.clonedFromId || null,
    timeLimitSec: quiz.timeLimitSec,
    attemptLimit: quiz.attemptLimit,
    approved: quiz.approved,
    isPublic: quiz.isPublic ?? true,
    createdAt: quiz.createdAt,
    updatedAt: quiz.updatedAt,
    creator: quiz.creator ? { id: quiz.creator.id, name: quiz.creator.name } : undefined,
    questions: includeQuestions && quiz.questions ? quiz.questions.map((question) => publicQuestion(question, includeAnswers)) : undefined,
    questionCount: quiz._count?.questions ?? quiz.questions?.length ?? 0,
  };
}

module.exports = {
  normalizeQuestionType,
  normalizeDifficulty,
  difficultySchema,
  evaluateAnswer,
  publicQuestion,
  publicQuiz,
  questionAcceptedAnswers,
  questionCreateData,
  questionOptions,
  questionStudyData,
  questionTypeSchema,
  quizInputSchema,
};