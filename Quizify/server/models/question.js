const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema(
  {
    quizId: { type: mongoose.Schema.Types.ObjectId, ref: "Quiz", required: true, index: true },
    prompt: { type: String, required: true, trim: true },
    type: { type: String, enum: ["MCQ", "TRUE_FALSE", "FILL_BLANK", "SHORT_ANSWER"], default: "MCQ", index: true, set: (value) => { const normalized = String(value || "MCQ").trim().toUpperCase().replace(/[\s-]+/g, "_"); if (["TRUEFALSE", "TRUE_FALSE", "TRUE/FALSE", "BOOLEAN", "TF"].includes(normalized)) return "TRUE_FALSE"; if (["FILLBLANK", "FILL_IN_THE_BLANK", "BLANK"].includes(normalized)) return "FILL_BLANK"; if (["SHORTANSWER", "TEXT"].includes(normalized)) return "SHORT_ANSWER"; if (["MULTIPLECHOICE", "MULTIPLE_CHOICE"].includes(normalized)) return "MCQ"; return normalized; } },
    options: [{ type: String, trim: true }],
    correctIndex: { type: Number, min: 0 },
    acceptedAnswers: [{ type: String, trim: true }],
    studyData: { title: String, summary: String, facts: [String] },
    marks: { type: Number, default: 1, min: 0 },
    difficulty: { type: String, enum: ["EASY", "MEDIUM", "HARD"], default: "MEDIUM", index: true, set: (value) => String(value || "MEDIUM").trim().toUpperCase() },
    position: { type: Number, required: true, min: 0 },
  },
  { timestamps: true },
);

questionSchema.index({ quizId: 1, position: 1 }, { unique: true });

module.exports = mongoose.models.Question || mongoose.model("Question", questionSchema);
