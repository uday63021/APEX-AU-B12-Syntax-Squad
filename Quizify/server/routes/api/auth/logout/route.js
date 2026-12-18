const { errorResponse, json } = require("../../../../lib/api");
const { clearedSessionCookie, getRequestUser, isSameOrigin } = require("../../../../lib/security");
const { recordActivity } = require("../../../../lib/activity");

exports.POST = async function POST(request) {
  try {
    if (!isSameOrigin(request)) return json({ error: "Cross-origin request rejected." }, 403);
    const user = await getRequestUser(request);
    if (user) {
      globalThis.quickQuizIO?.in(`user:${user.id}`).disconnectSockets(true);
      await recordActivity(user.id, "LOGOUT", "User signed out");
    }
    return json({ ok: true }, 200, { "Set-Cookie": clearedSessionCookie() });
  } catch (error) {
    return errorResponse(error);
  }
};