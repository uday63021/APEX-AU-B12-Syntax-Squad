const mongoose = require("mongoose");

const User = require("./user");
const Quiz = require("./quiz");
const Question = require("./question");
const Attempt = require("./attempt");
const Bookmark = require("./bookmark");
const LiveRoom = require("./live-room");

async function connectMongoDB(uri = process.env.DATABASE_URL) {
  if (!uri) throw new Error("DATABASE_URL is required.");
  if (mongoose.connection.readyState === 1) return mongoose;

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
  });
  return mongoose;
}

async function disconnectMongoDB() {
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
}

module.exports = {
  mongoose,
  connectMongoDB,
  disconnectMongoDB,
  User,
  Quiz,
  Question,
  Attempt,
  Bookmark,
  LiveRoom,
};
