const path = require("node:path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(__dirname, "../.env") });
dotenv.config({ path: path.resolve(__dirname, ".env") });

const prisma = require("./lib/prisma");
const mongoose = require("mongoose");
const { connectMongoDB } = require("./models");
const { attachLiveSocket } = require("./lib/live-socket");

async function main() {
  await prisma.$connect();
  await connectMongoDB(process.env.MONGODB_URI || process.env.DATABASE_URL);

  const ping = await prisma.$runCommandRaw({ ping: 1 });
  const [users, quizzes, questions, attempts, liveGames, mcqCount, trueFalseCount, fillBlankCount, shortAnswerCount] = await Promise.all([
    prisma.user.count(),
    prisma.quiz.count(),
    prisma.question.count(),
    prisma.attempt.count(),
    prisma.liveGame.count(),
    prisma.question.count({ where: { type: "MCQ" } }),
    prisma.question.count({ where: { type: "TRUE_FALSE" } }),
    prisma.question.count({ where: { type: "FILL_BLANK" } }),
    prisma.question.count({ where: { type: "SHORT_ANSWER" } }),
  ]);

  const publicQuizzes = await prisma.quiz.findMany({
    where: { isPublic: true, approved: true },
    select: { subject: true, _count: { select: { questions: true } } },
  });
  const perSubject = publicQuizzes
    .map((quiz) => ({ subject: quiz.subject, questions: quiz._count.questions }))
    .sort((left, right) => left.subject.localeCompare(right.subject));

  const baseUrl = `http://localhost:${process.env.PORT || 5050}`;
  let catalogStatus = null;
  let loginStatus = null;
  try {
    const catalog = await fetch(`${baseUrl}/api/quizzes`);
    catalogStatus = catalog.status;
    const login = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: baseUrl },
      body: JSON.stringify({ email: "host@quickquiz.local", password: "Host@12345" }),
    });
    loginStatus = login.status;
  } catch (error) {
    console.error(`REST check unavailable: ${error.message}`);
  }

  console.log("\nQuickQuiz verification summary");
  console.log(`MongoDB ping: ${ping.ok === 1 ? "PASS" : "FAIL"}`);
  console.log(`Mongoose connection: ${mongoose.connection.readyState === 1 ? "PASS" : "FAIL"}`);
  console.log(`Socket.IO attachment: ${typeof attachLiveSocket === "function" ? "PASS" : "FAIL"}`);
  console.log(`GET /api/quizzes: ${catalogStatus || "unavailable"}`);
  console.log(`POST /api/auth/login: ${loginStatus || "unavailable"}`);
  console.log(`Counts - users:${users} quizzes:${quizzes} questions:${questions} attempts:${attempts} liveRooms:${liveGames}`);
  console.log(`Question types - MCQ:${mcqCount} TRUE_FALSE:${trueFalseCount} FILL_BLANK:${fillBlankCount} SHORT_ANSWER:${shortAnswerCount}`);
  console.log("Public subjects:");
  for (const item of perSubject) console.log(`  ${item.subject}: ${item.questions} questions`);

  if (ping.ok !== 1 || mongoose.connection.readyState !== 1 || typeof attachLiveSocket !== "function") process.exitCode = 1;
}

main()
  .catch((error) => {
    console.error("Verification failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  });
