const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "../..");
const envPath = path.join(root, ".env");

if (fs.existsSync(envPath)) {
  console.log("Keeping existing .env file.");
  process.exit(0);
}

const example = fs.readFileSync(path.join(root, ".env.example"), "utf8");
const generated = example.replace(
  /^JWT_SECRET=.*$/m,
  `JWT_SECRET="${crypto.randomBytes(48).toString("base64url")}"`,
);
fs.writeFileSync(envPath, generated, { flag: "wx", mode: 0o600 });
console.log("Created .env with a generated local JWT secret.");