import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  withIgnoreRule,
  withMissingScripts,
} from "../builder/projectFiles.mjs";

const root = path.resolve(import.meta.dirname, "..");
const template = { dev: "node pig.mjs", start: "node pig.mjs --prod" };

test("missing scripts are added and existing ones are kept", () => {
  const current = '{\n  "name": "x",\n  "scripts": { "dev": "vite" }\n}\n';
  const updated = JSON.parse(withMissingScripts(current, template));
  assert.deepEqual(updated.scripts, {
    dev: "vite",
    start: "node pig.mjs --prod",
  });
  assert.equal(updated.name, "x");
});

test("a package.json without scripts gets all of them, with its indent and ending", () => {
  const updated = withMissingScripts('{\n\t"name": "x"\n}', template);
  assert.equal(
    updated,
    '{\n\t"name": "x",\n\t"scripts": {\n\t\t"dev": "node pig.mjs",\n\t\t"start": "node pig.mjs --prod"\n\t}\n}',
  );
});

test("nothing is written when no script is missing", () => {
  const current = JSON.stringify({ scripts: { ...template } });
  assert.equal(withMissingScripts(current, template), null);
});

test("an ignore rule is added once, whatever way it is written", () => {
  assert.equal(withIgnoreRule("", "/piglet/"), "/piglet/\n");
  assert.equal(
    withIgnoreRule("node_modules/", "/piglet/"),
    "node_modules/\n/piglet/\n",
  );
  assert.equal(
    withIgnoreRule("a\r\nb\r\n", "/piglet/"),
    "a\r\nb\r\n/piglet/\r\n",
  );
  for (const written of ["/piglet/", "piglet/", "/piglet", " piglet "]) {
    assert.equal(withIgnoreRule(`a\n${written}\n`, "/piglet/"), null);
  }
  assert.notEqual(withIgnoreRule("piglet-extra/\n", "/piglet/"), null);
});

describe("the setup in a project", () => {
  const setup = (dir, ...args) => {
    const result = spawnSync(
      process.execPath,
      [
        path.join(root, "setup.mjs"),
        "--template=none",
        `--cwd=${dir}`,
        ...args,
      ],
      { encoding: "utf8" },
    );
    assert.equal(result.status, 0, result.stderr);
  };
  const runtime = process.versions.bun ? "bun" : "node";
  const project = () => fs.mkdtempSync(path.join(os.tmpdir(), "piglet-setup-"));
  const read = (dir, file) => fs.readFileSync(path.join(dir, file), "utf8");

  test("a new project gets the scripts and no ignore rule by default", () => {
    const dir = project();
    setup(dir, "--yes");
    const pkg = JSON.parse(read(dir, "package.json"));
    assert.deepEqual(Object.keys(pkg.scripts), ["dev", "start", "build"]);
    assert.ok(!read(dir, ".gitignore").includes("piglet/"));
  });

  test("the built copy leaves out the tooling of the repository", () => {
    const dir = project();
    setup(dir, "--yes");
    const built = fs.readdirSync(path.join(dir, "piglet"));
    assert.deepEqual(
      built.filter((name) => name.startsWith(".")),
      [".install.json"],
    );
    for (const name of ["scripts", "SECURITY.md", "eslint.config.mjs"]) {
      assert.ok(!built.includes(name), name);
    }
  });

  test("--no-scripts creates a package.json without scripts", () => {
    const dir = project();
    setup(dir, "--no-scripts");
    assert.equal(JSON.parse(read(dir, "package.json")).scripts, undefined);
  });

  test("an existing package.json only gets the missing scripts", () => {
    const dir = project();
    fs.writeFileSync(
      path.join(dir, "package.json"),
      '{\n  "name": "mine",\n  "scripts": { "build": "tsc" }\n}\n',
    );
    setup(dir, "--yes");
    const pkg = JSON.parse(read(dir, "package.json"));
    assert.equal(pkg.name, "mine");
    assert.deepEqual(pkg.scripts, {
      build: "tsc",
      dev: `${runtime} pig.mjs`,
      start: `${runtime} pig.mjs --prod`,
    });
  });

  test("--source points the jsconfig alias at the framework source", () => {
    const dir = project();
    setup(dir, "--source");
    const { compilerOptions } = JSON.parse(read(dir, "jsconfig.json"));
    assert.deepEqual(compilerOptions.paths["@Piglet/*"], ["./PigletJS/*"]);
  });

  test("an existing package.json is left alone with --no-scripts", () => {
    const dir = project();
    const text = '{ "name": "mine" }\n';
    fs.writeFileSync(path.join(dir, "package.json"), text);
    setup(dir, "--no-scripts");
    assert.equal(read(dir, "package.json"), text);
  });

  test("--ignore-framework adds piglet/ to a new and to an existing .gitignore", () => {
    const fresh = project();
    setup(fresh, "--ignore-framework");
    assert.ok(read(fresh, ".gitignore").split("\n").includes("/piglet/"));

    const existing = project();
    fs.writeFileSync(path.join(existing, ".gitignore"), "dist/\n");
    setup(existing, "--ignore-framework", "--files=none");
    assert.equal(read(existing, ".gitignore"), "dist/\n/piglet/\n");
    setup(existing, "--ignore-framework", "--files=none");
    assert.equal(read(existing, ".gitignore"), "dist/\n/piglet/\n");
  });
});
