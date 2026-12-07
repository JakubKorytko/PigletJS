import test from "node:test";
import assert from "node:assert/strict";
import {
  bunVersionProblem,
  packageRunner,
  scriptsForRuntime,
  startCommand,
} from "../libs/runtime.mjs";

test("Bun older than 1.4 is refused, Node.js is not affected", () => {
  assert.equal(bunVersionProblem(null), null);
  assert.equal(bunVersionProblem("1.4.0"), null);
  assert.equal(bunVersionProblem("2.0.0"), null);
  assert.match(bunVersionProblem("1.3.14"), /Bun 1\.4 or newer/);
  assert.match(bunVersionProblem("0.9.0"), /this is 0\.9\.0/);
});

test("commands and scripts follow the runtime", () => {
  const scripts = { dev: "node pig.mjs", start: "node pig.mjs --prod" };

  assert.deepEqual(scriptsForRuntime(scripts, null), scripts);
  assert.deepEqual(scriptsForRuntime(scripts, "1.4.0"), {
    dev: "bun pig.mjs",
    start: "bun pig.mjs --prod",
  });
  assert.equal(packageRunner(null), "npx");
  assert.equal(packageRunner("1.4.0"), "bunx --bun");
  assert.equal(startCommand(true, "1.4.0"), "bun run dev");
  assert.equal(startCommand(false, null), "node pig.mjs");
});
