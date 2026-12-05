import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  changedFiles,
  ignoreName,
  isNewer,
  markerName,
  readMarker,
} from "../libs/installCheck.mjs";

const root = path.resolve(import.meta.dirname, "..");
const pkg = JSON.parse(
  fs.readFileSync(path.join(root, "package.json"), "utf8"),
);

test("only a higher x.y.z counts as newer", () => {
  assert.equal(isNewer("0.0.3", "0.0.2"), true);
  assert.equal(isNewer("0.1.0", "0.0.9"), true);
  assert.equal(isNewer("0.0.2", "0.0.2"), false);
  assert.equal(isNewer("0.0.1", "0.0.2"), false);
  assert.equal(isNewer("1.0.0-beta.1", "0.0.2"), false);
  assert.equal(isNewer("nonsense", "0.0.2"), false);
});

describe("an installed piglet/", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "piglet-install-"));
  const installed = path.join(dir, "piglet");
  const result = spawnSync(
    process.execPath,
    [
      path.join(root, "setup.mjs"),
      "--template=none",
      "--files=none",
      `--cwd=${dir}`,
    ],
    { encoding: "utf8" },
  );

  test("the setup records the package version and is clean afterwards", () => {
    assert.equal(result.status, 0, result.stderr);
    const marker = readMarker(installed);
    assert.equal(marker.version, pkg.version);
    assert.ok(Object.keys(marker.files).includes("libs/run.mjs"));
    assert.ok(!(markerName in marker.files));
    assert.deepEqual(changedFiles(installed, marker), []);
  });

  test("edited, added and missing files are listed, line endings are not an edit", () => {
    const marker = readMarker(installed);
    const run = path.join(installed, "libs", "run.mjs");
    const original = fs.readFileSync(run, "utf8");

    fs.writeFileSync(run, original.replace(/\n/g, "\r\n"));
    assert.deepEqual(changedFiles(installed, marker), []);

    fs.writeFileSync(run, `${original}// edit\n`);
    fs.writeFileSync(path.join(installed, "extra.txt"), "x");
    fs.rmSync(path.join(installed, "libs", "respond.mjs"));
    assert.deepEqual(changedFiles(installed, marker).sort(), [
      "extra.txt (added)",
      "libs/respond.mjs (missing)",
      "libs/run.mjs (changed)",
    ]);
  });

  test("files in the ignore list are not reported", () => {
    const marker = readMarker(installed);
    fs.writeFileSync(
      path.join(installed, ignoreName),
      "# mine\nlibs/run.mjs\nextra.txt\n",
    );
    assert.deepEqual(changedFiles(installed, marker), [
      "libs/respond.mjs (missing)",
    ]);
  });
});
