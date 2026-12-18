const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");
const prisma = require("./prisma");
const { readCookieHeader, verifySessionToken } = require("./security");
const { recordActivity } = require("./activity");
const { evaluateAnswer, questionAcceptedAnswers, questionOptions } = require("./quiz");

const activeRooms = new Map();
const QUESTION_REVEAL_MS = 2500;

function roomSummary(room) {
  return {
    pin: room.pin,
    hostId: room.hostId,
    quizId: room.quizId,
    quizTitle: room.quizTitle,
    phase: room.phase,
    questionCount: room.questions.length,
    participants: [...room.participants.values()].map(({ userId, name, score }) => ({ userId, name, score })),
  };
}

function leaderboard(room) {
  return [...room.participants.values()]
    .map(({ userId, name, score, correctCount }) => ({ userId, name, score, correctCount }))
    .sort((left, right) => right.score - left.score || right.correctCount - left.correctCount || left.name.localeCompare(right.name))
    .map((entry, index) => ({ rank: index + 1, ...entry }));
}

function publicQuestion(question, position, secondsLeft) {
  return {
    position,
    prompt: question.prompt,
    type: question.type || "MCQ",
    options: questionOptions(question),
    secondsLeft,
  };
}

function clearTimers(room) {
  if (room.tickTimer) clearInterval(room.tickTimer);
  if (room.advanceTimer) clearTimeout(room.advanceTimer);
  room.tickTimer = null;
  room.advanceTimer = null;
}

async function finishRoom(io, room) {
  clearTimers(room);
  room.phase = "COMPLETE";
  const totalMarks = room.questions.reduce((total, question) => total + question.marks, 0);

  await prisma.$transaction(async (transaction) => {
    for (const participant of room.participants.values()) {
      const review = room.questions.map((question, index) => {
        const grade = evaluateAnswer(question, participant.answers[index]);
        return {
          questionId: question.id,
          type: question.type || "MCQ",
          selectedIndex: participant.answers[index] ?? null,
          correctIndex: question.correctIndex,
          correct: grade.correct,
          earnedMarks: grade.earnedMarks,
          marks: question.marks,
          acceptedAnswers: ["FILL_BLANK", "SHORT_ANSWER"].includes(question.type) ? questionAcceptedAnswers(question) : undefined,
        };
      });
      const exactScore = review.reduce((total, answer) => total + answer.earnedMarks, 0);
      const correctCount = review.filter((answer) => answer.correct).length;
      const score = Math.round(exactScore);
      await transaction.attempt.create({
        data: {
          userId: participant.userId,
          quizId: room.quizId,
          answers: JSON.stringify(review),
          score,
          totalMarks,
          correctCount,
          incorrectCount: room.questions.length - correctCount,
          percentage: totalMarks ? Math.round((exactScore / totalMarks) * 100) : 0,
          isLive: true,
        },
      });
    }
    await transaction.liveGame.update({ where: { id: room.id }, data: { status: "COMPLETE", endedAt: new Date() } });
  });

  const finalRanks = leaderboard(room);
  io.to(room.pin).emit("live:finished", { leaderboard: finalRanks });
  await recordActivity(room.hostId, "LIVE_QUIZ_FINISHED", `Finished live quiz: ${room.quizTitle}`);
  activeRooms.delete(room.pin);
}

async function finishQuestion(io, room) {
  if (room.phase !== "QUESTION") return;
  if (room.tickTimer) clearInterval(room.tickTimer);
  room.tickTimer = null;
  const question = room.questions[room.questionIndex];

  for (const participant of room.participants.values()) {
    const grade = evaluateAnswer(question, participant.answers[room.questionIndex]);
    participant.score = Math.round(room.questions.slice(0, room.questionIndex + 1).reduce((total, item, index) => total + evaluateAnswer(item, participant.answers[index]).earnedMarks, 0));
    participant.correctCount = room.questions.slice(0, room.questionIndex + 1).filter((item, index) => evaluateAnswer(item, participant.answers[index]).correct).length;
    await prisma.liveParticipant.update({
      where: { gameId_userId: { gameId: room.id, userId: participant.userId } },
      data: { score: participant.score, correctCount: participant.correctCount, answers: JSON.stringify(participant.answers) },
    });
  }

  room.phase = "REVEAL";
  const ranks = leaderboard(room);
  io.to(room.pin).emit("live:question-result", {
    position: room.questionIndex,
    correctIndex: question.correctIndex,
    acceptedAnswers: ["FILL_BLANK", "SHORT_ANSWER"].includes(question.type) ? questionAcceptedAnswers(question) : undefined,
    leaderboard: ranks,
  });
  io.to(room.pin).emit("live:leaderboard", ranks);
  room.advanceTimer = setTimeout(async () => {
    room.questionIndex += 1;
    if (room.questionIndex >= room.questions.length) {
      try {
        await finishRoom(io, room);
      } catch (error) {
        console.error("Unable to finalize live quiz", error);
        io.to(room.pin).emit("live:error", { error: "Unable to save the final live results." });
      }
      return;
    }
    startQuestion(io, room);
  }, QUESTION_REVEAL_MS);
}

function startQuestion(io, room) {
  room.phase = "QUESTION";
  room.questionEndsAt = Date.now() + room.timeLimitSec * 1000;
  io.to(room.pin).emit("live:question", publicQuestion(room.questions[room.questionIndex], room.questionIndex, room.timeLimitSec));
  room.tickTimer = setInterval(() => {
    const secondsLeft = Math.max(0, Math.ceil((room.questionEndsAt - Date.now()) / 1000));
    io.to(room.pin).emit("live:tick", { secondsLeft });
    if (secondsLeft === 0) finishQuestion(io, room).catch((error) => console.error("Unable to advance live question", error));
  }, 250);
}

function attachLiveSocket(httpServer) {
  const allowedOrigins = (process.env.CLIENT_ORIGINS || "http://localhost:5173,http://localhost:5174,http://localhost:5050").split(",").map((value) => value.trim());
  const io = new Server(httpServer, {
    serveClient: false,
    cookie: false,
    cors: { origin: allowedOrigins, credentials: true },
  });
  globalThis.quickQuizIO = io;

  io.use(async (socket, next) => {
    try {
      const token = readCookieHeader(socket.handshake.headers.cookie);
      const claims = token && verifySessionToken(token);
      if (!claims?.sub) return next(new Error("Sign in required."));
      const user = await prisma.user.findUnique({ where: { id: claims.sub } });
      if (!user || user.isDisabled || claims.ver !== user.authVersion) return next(new Error("Account unavailable."));
      socket.user = { id: user.id, name: user.name, role: user.role };
      socket.join(`user:${user.id}`);
      next();
    } catch (error) {
      next(error);
    }
  });

  io.on("connection", (socket) => {
    socket.on("host:create", async (payload = {}, acknowledge = () => {}) => {
      try {
        const user = socket.user;
        const quiz = await prisma.quiz.findUnique({ where: { id: payload.quizId }, include: { questions: { orderBy: { position: "asc" } } } });
        const isOwner = quiz?.creatorId === user.id;
        const isApprovedPublic = quiz?.approved && quiz.isPublic;
        if (!quiz || (!isApprovedPublic && !isOwner)) return acknowledge({ ok: false, error: "Only approved public quizzes or your own quizzes can be hosted." });
        if (!quiz.questions.length) return acknowledge({ ok: false, error: "Add at least one question before hosting." });

        let game;
        for (let attempt = 0; attempt < 8 && !game; attempt += 1) {
          const pin = String(100000 + Math.floor(Math.random() * 900000));
          try {
            game = await prisma.liveGame.create({ data: { pin, quizId: quiz.id, hostId: user.id } });
          } catch (error) {
            if (error.code !== "P2002") throw error;
          }
        }
        if (!game) return acknowledge({ ok: false, error: "Unable to reserve a game PIN. Please try again." });

        const requestedTimeLimit = Number(payload.timeLimitSec);
        const timeLimitSec = Number.isInteger(requestedTimeLimit) && requestedTimeLimit >= 5 && requestedTimeLimit <= 180
          ? requestedTimeLimit
          : quiz.timeLimitSec;
        const room = {
          id: game.id,
          pin: game.pin,
          quizId: quiz.id,
          quizTitle: quiz.title,
          hostId: user.id,
          timeLimitSec,
          questions: quiz.questions,
          questionIndex: 0,
          phase: "LOBBY",
          participants: new Map(),
          tickTimer: null,
          advanceTimer: null,
        };
        activeRooms.set(room.pin, room);
        socket.join(room.pin);
        await recordActivity(user.id, "LIVE_ROOM_CREATED", `Created live room for: ${quiz.title}`);
        acknowledge({ ok: true, room: roomSummary(room) });
        io.to(room.pin).emit("live:state", roomSummary(room));
      } catch (error) {
        console.error("Unable to create live room", error);
        acknowledge({ ok: false, error: "Unable to create a live quiz room." });
      }
    });

    socket.on("live:join", async (payload = {}, acknowledge = () => {}) => {
      try {
        const user = socket.user;
        const pin = String(payload.pin || "");
        if (!/^\d{6}$/.test(pin)) return acknowledge({ ok: false, error: "Enter a six-digit PIN." });
        const room = activeRooms.get(pin);
        if (!room || room.phase === "COMPLETE") return acknowledge({ ok: false, error: "That room is not available." });

        const existingParticipant = room.participants.get(user.id);
        if (!existingParticipant) {
          const [attemptCount, activeParticipationCount] = await Promise.all([
            prisma.attempt.count({ where: { quizId: room.quizId, userId: user.id } }),
            prisma.liveParticipant.count({ where: { userId: user.id, game: { quizId: room.quizId, status: { in: ["LOBBY", "LIVE"] } } } }),
          ]);
          const quiz = await prisma.quiz.findUnique({ where: { id: room.quizId }, select: { attemptLimit: true } });
          if (quiz?.attemptLimit && attemptCount + activeParticipationCount >= quiz.attemptLimit) return acknowledge({ ok: false, error: "You have reached the attempt limit for this quiz." });
          const participant = await prisma.liveParticipant.create({ data: { gameId: room.id, userId: user.id, displayName: user.name } });
          room.participants.set(user.id, { userId: user.id, name: user.name, score: 0, correctCount: 0, answers: [], dbId: participant.id });
        }

        socket.join(pin);
        acknowledge({ ok: true, room: roomSummary(room) });
        io.to(pin).emit("live:state", roomSummary(room));
      } catch (error) {
        if (error.code === "P2002") return acknowledge({ ok: false, error: "You already joined this room." });
        console.error("Unable to join live room", error);
        acknowledge({ ok: false, error: "Unable to join this room." });
      }
    });

    socket.on("host:rejoin", async (payload = {}, acknowledge = () => {}) => {
      const room = activeRooms.get(String(payload.pin || ""));
      if (!room || room.hostId !== socket.user.id) return acknowledge({ ok: false, error: "You are not the creator of this room." });
      socket.join(room.pin);
      acknowledge({ ok: true, room: roomSummary(room) });
      io.to(room.pin).emit("live:state", roomSummary(room));
    });

    socket.on("host:start", async (payload = {}, acknowledge = () => {}) => {
      const room = activeRooms.get(String(payload.pin || ""));
      if (!room || room.hostId !== socket.user.id || room.phase !== "LOBBY") return acknowledge({ ok: false, error: "This room cannot be started." });
      if (room.participants.size === 0) return acknowledge({ ok: false, error: "Wait for at least one student to join." });
      room.phase = "QUESTION";
      await prisma.liveGame.update({ where: { id: room.id }, data: { status: "LIVE" } });
      acknowledge({ ok: true });
      startQuestion(io, room);
    });

    socket.on("host:next", async (payload = {}, acknowledge = () => {}) => {
      const room = activeRooms.get(String(payload.pin || ""));
      if (!room || room.hostId !== socket.user.id) return acknowledge({ ok: false, error: "Only the room creator can advance this room." });
      try {
        if (room.phase === "QUESTION") {
          await finishQuestion(io, room);
        } else if (room.phase === "REVEAL") {
          if (room.advanceTimer) clearTimeout(room.advanceTimer);
          room.advanceTimer = null;
          room.questionIndex += 1;
          if (room.questionIndex >= room.questions.length) await finishRoom(io, room);
          else startQuestion(io, room);
        } else {
          return acknowledge({ ok: false, error: "The room is not in an active question phase." });
        }
        acknowledge({ ok: true });
      } catch (error) {
        console.error("Unable to advance live room", error);
        acknowledge({ ok: false, error: "Unable to advance the room." });
      }
    });

    socket.on("host:end", async (payload = {}, acknowledge = () => {}) => {
      const room = activeRooms.get(String(payload.pin || ""));
      if (!room || room.hostId !== socket.user.id) return acknowledge({ ok: false, error: "Only the room creator can end this room." });
      try {
        await finishRoom(io, room);
        acknowledge({ ok: true });
      } catch (error) {
        console.error("Unable to end live room", error);
        acknowledge({ ok: false, error: "Unable to end the room." });
      }
    });

    socket.on("live:answer", (payload = {}, acknowledge = () => {}) => {
      const room = activeRooms.get(String(payload.pin || ""));
      const participant = room?.participants.get(socket.user.id);
      if (!room || !participant || room.phase !== "QUESTION") return acknowledge({ ok: false, error: "There is no active question." });
      const submittedAnswer = payload.answer ?? payload.answerIndex;
      const validIndex = Number.isInteger(submittedAnswer) && submittedAnswer >= 0 && submittedAnswer <= 3;
      const validText = typeof submittedAnswer === "string" && submittedAnswer.trim().length > 0 && submittedAnswer.length <= 500;
      if (!validIndex && !validText && typeof submittedAnswer !== "boolean") return acknowledge({ ok: false, error: "Submit an answer for this question." });
      if (participant.answers[room.questionIndex] !== undefined) return acknowledge({ ok: false, error: "Your answer is already locked in." });
      participant.answers[room.questionIndex] = submittedAnswer;
      acknowledge({ ok: true });
    });
  });

  return io;
}

module.exports = { attachLiveSocket };