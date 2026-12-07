#!/usr/bin/env node
import { fileURLToPath } from "url";

const [major, minor] = process.versions.node.split(".").map(Number);

// Checked before anything that uses import.meta.dirname, which older versions do not have
if (major < 20 || (major === 20 && minor < 11)) {
  console.error(
    `PigletJS needs Node.js 20.11 or newer, this is ${process.versions.node}.`,
  );
  process.exit(1);
}

const { bunVersionProblem } = await import("../libs/runtime.mjs");
const oldBun = bunVersionProblem();
if (oldBun) {
  console.error(oldBun);
  process.exit(1);
}

const packageRoot = fileURLToPath(new URL("..", import.meta.url));
const { runCli } = await import("../builder/cli.mjs");

await runCli(packageRoot, process.argv.slice(2));
