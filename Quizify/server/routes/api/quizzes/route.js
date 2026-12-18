const prisma = require("../../../lib/prisma");
const { apiError, errorResponse, json, readJson } = require("../../../lib/api");
const { getRequestUser, isSameOrigin } = require("../../../lib/security");
const { recordActivity } = require("../../../lib/activity");
const { publicQuiz, questionCreateData, quizInputSchema } = require("../../../lib/quiz");

function normalizeSearch(value) {
  return String(value || "")
    .trim()
    .toLocaleLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
}

function searchAliases(value) {
  const search = normalizeSearch(value);
  if (/fill(\s+in)?\s+(the\s+)?blank(s)?/.test(search)) return ["FILL_BLANK", "fill in the blank", "fill in the blanks", "fill blank"];
  if (/true\s*(\/|or)?\s*false/.test(search) || search === "tf") return ["TRUE_FALSE", "true or false", "true/false", "true false"];
  if (/short\s*[_ ]?answer/.test(search)) return ["SHORT_ANSWER", "short answer"];
  if (/(multiple\s*choice|\bmcq\b)/.test(search)) return ["MCQ", "multiple choice", "mcq"];
  return [search];
}

function quizMatchesSearch(quiz, rawSearch) {
  if (!rawSearch) return true;
  const search = normalizeSearch(rawSearch);
  const aliases = searchAliases(search);
  const quizText = normalizeSearch([
    quiz.title,
    quiz.subject,
    quiz.category,
    quiz.difficulty,
  ].filter(Boolean).join(" "));

  if (aliases.some((alias) => quizText.includes(normalizeSearch(alias)))) return true;

  return (quiz.questions || []).some((question) => {
    const type = normalizeSearch(String(question.type || "MCQ").replace(/_/g, " "));
    const rawType = normalizeSearch(question.type || "");
    const questionText = normalizeSearch([
      question.prompt,
      question.optionA,
      question.optionB,
      question.optionC,
      question.optionD,
      question.optionsJson,
      question.acceptedAnswersJson,
      question.studyDataJson,
      type,
      rawType,
    ].filter(Boolean).join(" "));
    return aliases.some((alias) => questionText.includes(normalizeSearch(alias)));
  });
}

exports.GET = async function GET(request) {
  try {
    const url = new URL(request.url);
    const user = await getRequestUser(request);
    const mine = url.searchParams.get("mine") === "true";
    if (mine && !user) throw apiError("Sign in required.", 401);

    const where = mine
      ? user.role === "ADMIN" ? {} : { creatorId: user.id }
      : { approved: true, isPublic: true };
    const subject = url.searchParams.get("subject");
    const category = url.searchParams.get("category");
    const difficulty = url.searchParams.get("difficulty");
    const search = (url.searchParams.get("search") || url.searchParams.get("q") || "").trim();
    if (subject) where.subject = { equals: subject };
    if (category) where.category = { equals: category };
    if (["EASY", "MEDIUM", "HARD"].includes(difficulty)) where.difficulty = difficulty;

    let quizzes = await prisma.quiz.findMany({
      where,
      include: {
        creator: { select: { id: true, name: true } },
        questions: true,
        _count: { select: { questions: true, attempts: true } },
      },
      orderBy: { updatedAt: "desc" },
    });
    if (search) quizzes = quizzes.filter((quiz) => quizMatchesSearch(quiz, search));

    const facets = await prisma.quiz.findMany({
      where: mine ? where : { approved: true, isPublic: true },
      select: { subject: true, category: true },
      distinct: ["subject", "category"],
    });

    return json({
      quizzes: quizzes.map((quiz) => publicQuiz(quiz, false)),
      subjects: [...new Set(facets.map((item) => item.subject))].sort(),
      categories: [...new Set(facets.map((item) => item.category))].sort(),
    });
  } catch (error) {
    return errorResponse(error);
  }
};

exports.POST = async function POST(request) {
  try {
    if (!isSameOrigin(request)) throw apiError("Cross-origin request rejected.", 403);
    const user = await getRequestUser(request);
    if (!user) throw apiError("Sign in required.", 401);
    const input = quizInputSchema.parse(await readJson(request));
    const quiz = await prisma.quiz.create({
      data: {
        title: input.title,
        subject: input.subject,
        category: input.category,
        difficulty: input.difficulty,
        timeLimitSec: input.timeLimitSec,
        attemptLimit: input.attemptLimit,
        approved: user.role === "ADMIN",
        isPublic: input.isPublic,
        creatorId: user.id,
        questions: { create: questionCreateData(input.questions) },
      },
      include: { creator: { select: { id: true, name: true } }, questions: { orderBy: { position: "asc" } } },
    });
    await recordActivity(user.id, "QUIZ_CREATED", `Created quiz: ${quiz.title}`);
    return json({ quiz: publicQuiz(quiz) }, 201);
  } catch (error) {
    return errorResponse(error);
  }
};