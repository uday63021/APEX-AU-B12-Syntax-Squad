const prisma = require("../../../../lib/prisma");
const { apiError, errorResponse, json } = require("../../../../lib/api");
const { getRequestUser } = require("../../../../lib/security");

exports.GET = async function GET(request) {
  try {
    const user = await getRequestUser(request);
    if (!user || user.role !== "ADMIN") throw apiError("Administrator access required.", 403);
    const users = await prisma.user.findMany({
      select: { id: true, name: true, email: true, role: true, isDisabled: true, createdAt: true, _count: { select: { attempts: true, quizzes: true } } },
      orderBy: { createdAt: "desc" },
      take: 500,
    });
    return json({ users });
  } catch (error) {
    return errorResponse(error);
  }
};