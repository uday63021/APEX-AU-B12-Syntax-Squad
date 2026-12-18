const mongoose = require("mongoose");

const embeddedQuestionSchema = new mongoose.Schema(
  {
    prompt: { type: String, required: true, trim: true },
    type: { type: String, enum: ["MCQ", "TRUE_FALSE", "FILL_BLANK", "SHORT_ANSWER"], default: "MCQ", set: (value) => { const normalized = String(value || "MCQ").trim().toUpperCase().replace(/[\s-]+/g, "_"); if (["TRUEFALSE", "TRUE_FALSE", "TRUE/FALSE", "BOOLEAN", "TF"].includes(normalized)) return "TRUE_FALSE"; if (["FILLBLANK", "FILL_IN_THE_BLANK", "BLANK"].includes(normalized)) return "FILL_BLANK"; if (["SHORTANSWER", "TEXT"].includes(normalized)) return "SHORT_ANSWER"; if (["MULTIPLECHOICE", "MULTIPLE_CHOICE"].includes(normalized)) return "MCQ"; return normalized; } },
    options: [{ type: String, trim: true }],
    correctIndex: { type: Number, min: 0 },
    acceptedAnswers: [{ type: String, trim: true }],
    studyData: { title: String, summary: String, facts: [String] },
    marks: { type: Number, default: 1, min: 0 },
    difficulty: { type: String, enum: ["EASY", "MEDIUM", "HARD"], default: "MEDIUM", set: (value) => String(value || "MEDIUM").trim().toUpperCase() },
    position: { type: Number, required: true, min: 0 },
  },
  { _id: true },
);

const quizSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    subject: { type: String, required: true, trim: true, index: true },
    category: { type: String, required: true, trim: true, index: true },
    difficulty: { type: String, enum: ["EASY", "MEDIUM", "HARD"], default: "MEDIUM", index: true },
    timeLimitSec: { type: Number, default: 15, min: 1 },
    attemptLimit: { type: Number, default: 0, min: 0 },
    approved: { type: Boolean, default: false, index: true },
    isPublic: { type: Boolean, default: true, index: true },
    creatorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    clonedFromId: { type: mongoose.Schema.Types.ObjectId, ref: "Quiz", default: null },
    questions: [embeddedQuestionSchema],
  },
  { timestamps: true },
);

quizSchema.index({ approved: 1, subject: 1, category: 1, difficulty: 1 });
quizSchema.index({ creatorId: 1, createdAt: -1 });

module.exports = mongoose.models.Quiz || mongoose.model("Quiz", quizSchema);
