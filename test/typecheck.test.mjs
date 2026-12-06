import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(
  new URL("../scripts/typecheck.mjs", import.meta.url),
);

test("the framework sources pass the type check", (t) => {
  const run = spawnSync(process.execPath, [script], { encoding: "utf8" });

  // Exit code 3 means the TypeScript package could not be installed, for example without network
  if (run.status === 3) return t.skip("typescript is not available");
  assert.equal(run.status, 0, run.stdout + run.stderr);
});
