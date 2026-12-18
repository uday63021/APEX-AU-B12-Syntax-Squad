const prisma = require("../../../../lib/prisma");
const { apiError, errorResponse, json } = require("../../../../lib/api");
const { getRequestUser } = require("../../../../lib/security");

exports.GET = async function GET(request) {
  try {
    const user = await getRequestUser(request);
    if (!user || user.role !== "ADMIN") throw apiError("Administrator access required.", 403);
    const activity = await prisma.activity.findMany({
      include: { user: { select: { id: true, name: true, email: true, role: true } } },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return json({ activity });
  } catch (error) {
    return errorResponse(error);
  }
};