const { errorResponse, json, safeUser } = require("../../../../lib/api");
const { getRequestUser } = require("../../../../lib/security");

exports.GET = async function GET(request) {
  try {
    const user = await getRequestUser(request);
    return user ? json({ user: safeUser(user) }) : json({ user: null }, 200);
  } catch (error) {
    return errorResponse(error);
  }
};