const path = require("node:path");
const dotenv = require("dotenv");
dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const bcrypt = require("bcryptjs");
const prisma = require("../lib/prisma");

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password || password.length < 12 || email === "admin@example.com" || password.toLowerCase().startsWith("replace-")) {
    throw new Error("Set ADMIN_EMAIL and an ADMIN_PASSWORD of at least 12 characters before running npm run db:admin.");
  }

  const user = await prisma.user.upsert({
    where: { email },
    update: { role: "ADMIN", isDisabled: false, passwordHash: await bcrypt.hash(password, 12) },
    create: { name: "Platform Administrator", email, role: "ADMIN", passwordHash: await bcrypt.hash(password, 12) },
  });
  console.log(`Administrator ready: ${user.email}`);
}

main()
  .catch((error) => {
    console.error(error.message || error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
