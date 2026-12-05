import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { isCopied, parseCli } from "../builder/cli.mjs";

test("no options means the questions are asked", () => {
  const result = parseCli([]);
  assert.equal(result.preset, null);
  assert.equal(result.source, false);
  assert.deepEqual(result.errors, []);
});

test("--yes uses the defaults", () => {
  const { preset } = parseCli(["--yes"]);
  assert.deepEqual(preset, {
    template: "exampleApp",
    extension: false,
    host: false,
    files: ["jsconfig.json", "package.json", ".gitignore"],
    scripts: true,
    ignoreFramework: false,
  });
});

test("options set their part of the preset", () => {
  const { preset, errors } = parseCli([
    "--template=structure",
    "--extension",
    "--hosts",
    "--files=package.json",
  ]);
  assert.deepEqual(errors, []);
  assert.deepEqual(preset, {
    template: "structureOnly",
    extension: true,
    host: true,
    files: ["package.json"],
    scripts: true,
    ignoreFramework: false,
  });
});

test("--no-scripts and --ignore-framework turn the questions off", () => {
  const scripts = parseCli(["--no-scripts"]);
  assert.equal(scripts.preset.scripts, false);
  assert.equal(scripts.preset.ignoreFramework, false);

  const ignore = parseCli(["--ignore-framework"]);
  assert.equal(ignore.preset.ignoreFramework, true);
  assert.equal(ignore.preset.scripts, true);
});

test("--ignore-framework is refused with --source", () => {
  const { errors } = parseCli(["--source", "--ignore-framework"]);
  assert.equal(errors.length, 1);
});

test("--files accepts none and all", () => {
  assert.deepEqual(parseCli(["--files=none"]).preset.files, []);
  assert.equal(parseCli(["--files=all"]).preset.files.length, 3);
});

test("wrong values are reported", () => {
  assert.equal(parseCli(["--template=nope"]).errors.length, 1);
  assert.equal(parseCli(["--files=readme.md"]).errors.length, 1);
  assert.equal(parseCli(["--files="]).errors.length, 1);
  assert.equal(parseCli(["--cwd"]).errors.length, 1);
  assert.equal(parseCli(["--bogus"]).errors.length, 1);
});

test("--help, --version, --source and --cwd are read", () => {
  assert.equal(parseCli(["-h"]).help, true);
  assert.equal(parseCli(["--version"]).version, true);
  assert.equal(parseCli(["--source"]).source, true);
  assert.equal(parseCli(["--cwd=app"]).cwd, "app");
});

test("the source copy skips nested node_modules but not a package root inside one", () => {
  const root = path.join("npx", "node_modules", "pigletjs");
  assert.equal(isCopied(root, root), true);
  assert.equal(isCopied(root, path.join(root, "builder", "cli.mjs")), true);
  assert.equal(isCopied(root, path.join(root, "node_modules", "x")), false);
});
