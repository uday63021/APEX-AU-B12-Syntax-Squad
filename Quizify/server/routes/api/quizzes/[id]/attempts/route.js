const { z } = require("zod");
const prisma = require("../../../../../lib/prisma");
const { apiError, errorResponse, json, readJson } = require("../../../../../lib/api");
const { getRequestUser, isSameOrigin } = require("../../../../../lib/security");
const { recordActivity } = require("../../../../../lib/activity");
const { evaluateAnswer, questionAcceptedAnswers, questionOptions, questionStudyData } = require("../../../../../lib/quiz");

const schema = z.object({
  answers: z.array(z.union([z.number().int().min(0).max(3), z.string().max(500), z.boolean(), z.null()])).min(1).max(80),
});

exports.POST = async function POST(request, context) {
  try {
    if (!isSameOrigin(request)) throw apiError("Cross-origin request rejected.", 403);
    const user = await getRequestUser(request);
    if (!user) throw apiError("Sign in required.", 401);
    const { id } = await context.params;
    const input = schema.parse(await readJson(request));
    const quiz = await prisma.quiz.findUnique({
      where: { id },
      include: { questions: { orderBy: { position: "asc" } } },
    });
    if (!quiz || !quiz.approved || (!quiz.isPublic && quiz.creatorId !== user.id)) throw apiError("Quiz not found.", 404);
    if (input.answers.length !== quiz.questions.length) throw apiError("Submit one answer for every question.", 400);

    const totalMarks = quiz.questions.reduce((total, question) => total + question.marks, 0);
    const reviewedAnswers = quiz.questions.map((question, index) => {
      const grade = evaluateAnswer(question, input.answers[index]);
      const options = questionOptions(question);
      const acceptedAnswers = questionAcceptedAnswers(question);
      const type = question.type || "MCQ";
      return {
        questionId: question.id,
        type,
        selectedIndex: input.answers[index],
        correctIndex: question.correctIndex,
        correctAnswer: ["FILL_BLANK", "SHORT_ANSWER"].includes(type) ? acceptedAnswers : options[question.correctIndex],
        correct: grade.correct,
        earnedMarks: grade.earnedMarks,
        marks: question.marks,
        acceptedAnswers: ["FILL_BLANK", "SHORT_ANSWER"].includes(type) ? acceptedAnswers : undefined,
        explanation: questionStudyData(question).notes || "",
      };
    });
    const correctCount = reviewedAnswers.filter((answer) => answer.correct).length;
    const exactScore = reviewedAnswers.reduce((total, answer) => total + answer.earnedMarks, 0);
    const score = Math.round(exactScore);
    const attempt = await prisma.$transaction(async (transaction) => {
      if (quiz.attemptLimit > 0) {
        const previousAttempts = await transaction.attempt.count({ where: { userId: user.id, quizId: quiz.id } });
        if (previousAttempts >= quiz.attemptLimit) throw apiError("You have reached the attempt limit for this quiz.", 409);
      }
      return transaction.attempt.create({
        data: {
          userId: user.id,
          quizId: quiz.id,
          answers: JSON.stringify(reviewedAnswers),
          score,
          totalMarks,
          correctCount,
          incorrectCount: quiz.questions.length - correctCount,
          percentage: totalMarks ? Math.round((exactScore / totalMarks) * 100) : 0,
        },
      });
    });
    await recordActivity(user.id, "QUIZ_ATTEMPT", `Completed quiz: ${quiz.title}`);

    return json({
      attempt: {
        id: attempt.id,
        score,
        totalMarks,
        correctCount,
        incorrectCount: attempt.incorrectCount,
        percentage: attempt.percentage,
        createdAt: attempt.createdAt,
        review: reviewedAnswers.map((answer, index) => ({
          ...answer,
          prompt: quiz.questions[index].prompt,
          options: questionOptions(quiz.questions[index]),
        })),
      },
    }, 201);
  } catch (error) {
    return errorResponse(error);
  }
};