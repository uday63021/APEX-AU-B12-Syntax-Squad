const mongoose = require("mongoose");

const playerSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    displayName: { type: String, required: true, trim: true },
    score: { type: Number, default: 0 },
    correctCount: { type: Number, default: 0 },
    answers: [{ type: mongoose.Schema.Types.Mixed }],
  },
  { _id: false },
);

const liveRoomSchema = new mongoose.Schema(
  {
    pin: { type: String, required: true, unique: true, match: /^\d{6}$/ },
    quizId: { type: mongoose.Schema.Types.ObjectId, ref: "Quiz", required: true, index: true },
    hostId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    hostUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    status: { type: String, enum: ["LOBBY", "QUESTION", "REVEAL", "COMPLETE", "CANCELLED"], default: "LOBBY", index: true },
    questionIndex: { type: Number, default: 0, min: 0 },
    players: { type: [playerSchema], default: [] },
    endedAt: Date,
  },
  { timestamps: true },
);

liveRoomSchema.index({ hostId: 1, status: 1 });
liveRoomSchema.index({ hostUserId: 1, status: 1 });
liveRoomSchema.set("toJSON", { virtuals: true });

module.exports = mongoose.models.LiveRoom || mongoose.model("LiveRoom", liveRoomSchema);
