const mongoose = require("mongoose");

const bookmarkSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    quizId: { type: mongoose.Schema.Types.ObjectId, ref: "Quiz", required: true },
    questionId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  },
  { timestamps: true },
);

bookmarkSchema.index({ userId: 1, quizId: 1, questionId: 1 }, { unique: true });

module.exports = mongoose.models.Bookmark || mongoose.model("Bookmark", bookmarkSchema);
