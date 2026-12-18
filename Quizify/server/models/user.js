const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    studentNumber: { type: String, unique: true, sparse: true, trim: true },
    bio: { type: String, trim: true, maxlength: 500 },
    passwordHash: { type: String, required: true, select: false },
    authVersion: { type: Number, default: 0 },
    role: { type: String, enum: ["STUDENT", "CREATOR", "HOST", "ADMIN"], default: "STUDENT", index: true },
    isDisabled: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

module.exports = mongoose.models.User || mongoose.model("User", userSchema);
