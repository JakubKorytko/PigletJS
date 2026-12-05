import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

// The helpers a component script can use, as the parser lists them for the scripts
const frameworkHelpers = () => {
  const list = /exportValues: \[([^\]]*)\]/.exec(read("parser/values.mjs"))[1];
  return [...list.matchAll(/"([^"]+)"/g)].map((match) => match[1]).sort();
};

// The helpers the VS Code hover describes
const hoverHelpers = () =>
  [
    ...read("ide/vscode/extension.js").matchAll(
      /^ {2}(\$[$A-Za-z]*|[A-Za-z]+): "/gm,
    ),
  ]
    .map((match) => match[1])
    .filter(
      (name) =>
        name === "out" || name === "resolvePath" || name.startsWith("$"),
    )
    .sort();

test("the VS Code web-types are the framework ones", () => {
  assert.equal(
    read("ide/vscode/data/web-types.json"),
    read("builder/native-web-types.json"),
  );
});

test("the package points at the framework web-types", () => {
  const pkg = JSON.parse(read("package.json"));
  assert.equal(pkg["web-types"], "./builder/native-web-types.json");
});

test("the web-types carry the package name and version", () => {
  const pkg = JSON.parse(read("package.json"));
  const types = JSON.parse(read("builder/native-web-types.json"));
  assert.equal(types.name, pkg.name);
  assert.equal(types.version, pkg.version);
});

test("the JetBrains plugin takes the framework web-types from the repository", () => {
  assert.ok(
    !fs.existsSync(
      path.join(root, "ide/jetbrains/src/main/resources/web-types"),
    ),
    "a copy of the web-types is committed",
  );
  assert.ok(
    read("ide/jetbrains/build.gradle.kts").includes(
      "../../builder/native-web-types.json",
    ),
  );
});

test("the VS Code hover describes every helper of a component script", () => {
  assert.deepEqual(hoverHelpers(), frameworkHelpers());
});

test("the VS Code grammar knows every helper of a component script", () => {
  const grammar = read("ide/vscode/syntaxes/pig-html.tmLanguage.json");
  const missing = frameworkHelpers()
    .filter((name) => /\w/.test(name))
    .filter((name) => !grammar.includes(name.replace(/^\$+/, "")));
  assert.deepEqual(missing, []);
});
