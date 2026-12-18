const prisma = require("../../../../lib/prisma");
const { apiError, errorResponse, json } = require("../../../../lib/api");
const { getRequestUser } = require("../../../../lib/security");

exports.GET = async function GET(request) {
  try {
    const user = await getRequestUser(request);
    if (!user || user.role !== "STUDENT") throw apiError("Student sign-in required.", 403);
    const attempts = await prisma.attempt.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        score: true,
        totalMarks: true,
        correctCount: true,
        incorrectCount: true,
        percentage: true,
        isLive: true,
        createdAt: true,
        quiz: { select: { id: true, title: true, subject: true, category: true } },
      },
    });
    return json({ attempts });
  } catch (error) {
    return errorResponse(error);
  }
};