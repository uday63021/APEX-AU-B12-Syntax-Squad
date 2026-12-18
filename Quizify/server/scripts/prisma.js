const path = require("node:path");
const { spawnSync } = require("node:child_process");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const prismaCli = require.resolve("prisma/build/index.js");
const schemaPath = path.resolve(__dirname, "../prisma/schema.prisma");
const result = spawnSync(process.execPath, [prismaCli, ...process.argv.slice(2), "--schema", schemaPath], {
  env: process.env,
  stdio: "inherit",
});

if (result.error) {
  console.error(result.error);
  process.exitCode = 1;
} else {
  process.exitCode = result.status ?? 1;
}