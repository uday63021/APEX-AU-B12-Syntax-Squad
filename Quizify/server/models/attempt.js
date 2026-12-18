const mongoose = require("mongoose");

const answerReviewSchema = new mongoose.Schema(
  {
    questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
    type: { type: String, required: true },
    selectedIndex: Number,
    responseText: String,
    correctIndex: Number,
    acceptedAnswers: [String],
    correct: { type: Boolean, required: true },
    earnedMarks: { type: Number, default: 0 },
    marks: { type: Number, required: true },
  },
  { _id: false },
);

const attemptSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    quizId: { type: mongoose.Schema.Types.ObjectId, ref: "Quiz", required: true, index: true },
    answers: { type: [answerReviewSchema], default: [] },
    score: { type: Number, required: true, min: 0 },
    totalMarks: { type: Number, required: true, min: 0 },
    correctCount: { type: Number, required: true, min: 0 },
    incorrectCount: { type: Number, required: true, min: 0 },
    percentage: { type: Number, required: true, min: 0, max: 100 },
    isLive: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

attemptSchema.index({ userId: 1, createdAt: -1 });
attemptSchema.index({ quizId: 1, score: -1 });

module.exports = mongoose.models.Attempt || mongoose.model("Attempt", attemptSchema);
