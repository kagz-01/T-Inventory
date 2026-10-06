import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

// The existing tests are plain node:assert scripts, so they run under tsx
// without a test framework. This runner executes each file in its own process
// so one failure doesn't hide the rest, and exits non-zero on any failure.
const testDir = __dirname;
const files = readdirSync(testDir)
  .filter((f) => f.endsWith(".test.ts"))
  .sort();

if (files.length === 0) {
  console.error("No test files found in scripts/");
  process.exit(1);
}

let failed = 0;

for (const file of files) {
  const result = spawnSync(
    process.execPath,
    [require.resolve("tsx/cli"), join(testDir, file)],
    { stdio: "inherit", env: process.env }
  );

  if (result.status === 0) {
    console.log(`  PASS  ${file}`);
  } else {
    failed++;
    console.log(`  FAIL  ${file}`);
  }
}

console.log(`\n${files.length - failed}/${files.length} passing`);
process.exit(failed > 0 ? 1 : 0);