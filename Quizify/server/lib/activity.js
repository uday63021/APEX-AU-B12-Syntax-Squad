const prisma = require("./prisma");

async function recordActivity(userId, action, summary) {
  try {
    await prisma.activity.create({ data: { userId: userId || null, action, summary } });
  } catch (error) {
    console.error("Unable to record activity", error);
  }
}

module.exports = { recordActivity };