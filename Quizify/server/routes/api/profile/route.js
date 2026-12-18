const { z } = require("zod");
const prisma = require("../../../lib/prisma");
const { apiError, errorResponse, json, readJson, safeUser } = require("../../../lib/api");
const { getRequestUser, isSameOrigin } = require("../../../lib/security");
const { recordActivity } = require("../../../lib/activity");

const profileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  studentNumber: z.string().trim().max(40).optional().transform((value) => value || null),
  bio: z.string().trim().max(240).optional().transform((value) => value || null),
});

function currentStreak(attempts) {
  const days = new Set(attempts.map((attempt) => new Date(attempt.createdAt).toISOString().slice(0, 10)));
  const today = new Date();
  const utcToday = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  if (!days.has(utcToday.toISOString().slice(0, 10))) utcToday.setUTCDate(utcToday.getUTCDate() - 1);

  let streak = 0;
  while (days.has(utcToday.toISOString().slice(0, 10))) {
    streak += 1;
    utcToday.setUTCDate(utcToday.getUTCDate() - 1);
  }
  return streak;
}

exports.GET = async function GET(request) {
  try {
    const user = await getRequestUser(request);
    if (!user) throw apiError("Sign in required.", 401);
    const attempts = await prisma.attempt.findMany({
      where: { userId: user.id },
      select: { score: true, totalMarks: true, percentage: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    });
    const total = attempts.length;
    const averagePercentage = total ? Math.round(attempts.reduce((sum, attempt) => sum + attempt.percentage, 0) / total) : 0;
    const highest = attempts.reduce((best, attempt) => !best || attempt.percentage > best.percentage ? attempt : best, null);
    const streak = currentStreak(attempts);
    const badges = [
      { id: "first", title: "First Quiz Completed", description: "Complete your first quiz.", earned: total > 0 },
      { id: "ninety", title: "90%+ Scorer", description: "Score at least 90% on a quiz.", earned: attempts.some((attempt) => attempt.percentage >= 90) },
      { id: "streak", title: "Quiz Streak", description: "Complete quizzes on three consecutive days.", earned: streak >= 3 },
    ];

    return json({
      profile: {
        ...safeUser(user),
        studentNumber: user.studentNumber,
        bio: user.bio,
      },
      stats: {
        totalQuizzesAttempted: total,
        averagePercentage,
        highestScore: highest ? { score: highest.score, totalMarks: highest.totalMarks, percentage: highest.percentage } : null,
        currentStreak: streak,
      },
      badges,
    });
  } catch (error) {
    return errorResponse(error);
  }
};

exports.PATCH = async function PATCH(request) {
  try {
    if (!isSameOrigin(request)) throw apiError("Cross-origin request rejected.", 403);
    const user = await getRequestUser(request);
    if (!user) throw apiError("Sign in required.", 401);
    const input = profileSchema.parse(await readJson(request));
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: input,
    });
    await recordActivity(user.id, "PROFILE_UPDATED", "Updated profile details");
    return json({ profile: { ...safeUser(updated), studentNumber: updated.studentNumber, bio: updated.bio } });
  } catch (error) {
    if (error.code === "P2002") return json({ error: "That student ID is already in use." }, 409);
    return errorResponse(error);
  }
};