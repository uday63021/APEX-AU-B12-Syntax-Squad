const jwt = require("jsonwebtoken");
const prisma = require("./prisma");

const COOKIE_NAME = "quickquiz_session";
const COOKIE_MAX_AGE = 60 * 60 * 8;

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET must be set to at least 32 characters.");
  }
  return secret;
}

function createSessionToken(user) {
  return jwt.sign(
    { role: user.role, ver: user.authVersion },
    getSecret(),
    { subject: user.id, issuer: "quickquiz", audience: "quickquiz-web", expiresIn: COOKIE_MAX_AGE },
  );
}

function verifySessionToken(token) {
  try {
    return jwt.verify(token, getSecret(), {
      algorithms: ["HS256"],
      issuer: "quickquiz",
      audience: "quickquiz-web",
    });
  } catch {
    return null;
  }
}

function readCookieHeader(header) {
  const value = header?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE_NAME}=`));
  return value ? decodeURIComponent(value.slice(COOKIE_NAME.length + 1)) : null;
}

async function getUserForToken(token) {
  const claims = token && verifySessionToken(token);
  if (!claims?.sub) return null;

  const user = await prisma.user.findUnique({ where: { id: claims.sub } });
  if (!user || user.isDisabled || claims.ver !== user.authVersion) return null;
  return user;
}

async function getRequestUser(request) {
  return getUserForToken(readCookieHeader(request.headers.get("cookie")));
}

function sessionCookie(token) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Strict; Max-Age=${COOKIE_MAX_AGE}${secure}`;
}

function clearedSessionCookie() {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Strict; Max-Age=0${secure}`;
}

function isSameOrigin(request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const allowedOrigins = (process.env.CLIENT_ORIGINS || "http://localhost:5173,http://localhost:5174,http://localhost:5050").split(",").map((value) => value.trim());
    return new URL(origin).host === request.headers.get("host") || allowedOrigins.includes(origin);
  } catch {
    return false;
  }
}

module.exports = {
  COOKIE_NAME,
  createSessionToken,
  clearedSessionCookie,
  getRequestUser,
  isSameOrigin,
  readCookieHeader,
  sessionCookie,
  verifySessionToken,
};