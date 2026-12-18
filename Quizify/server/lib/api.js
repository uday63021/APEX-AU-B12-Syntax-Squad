const { ZodError } = require("zod");

function json(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers });
}

function errorResponse(error) {
  if (error instanceof ZodError) {
    return json({ error: "Please check the submitted fields.", details: error.flatten().fieldErrors }, 400);
  }
  if (error?.status) return json({ error: error.message }, error.status);
  if (error?.code === "P2031") return json({ error: "Account creation is temporarily unavailable because the database write service is offline. Please try again." }, 503);
  if (error?.code === "P2024" || error?.code === "P2028") return json({ error: "The database did not respond in time. Please try again." }, 503);
  console.error(error);
  return json({ error: "An unexpected error occurred." }, 500);
}

function apiError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    throw apiError("Request body must be valid JSON.", 400);
  }
}

function safeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

module.exports = { apiError, errorResponse, json, readJson, safeUser };