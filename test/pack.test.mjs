import { test } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";

const root = new URL("..", import.meta.url);

test("the npm package stays small and holds no dev files", () => {
  const output = execSync("npm pack --dry-run --json", {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  const [info] = JSON.parse(output);
  const paths = info.files.map((file) => file.path);

  assert.ok(info.size < 3 * 1024 * 1024, `packed size is ${info.size} bytes`);
  for (const dir of ["ide/", "docs/", "test/", ".github/"]) {
    assert.ok(
      !paths.some((p) => p.startsWith(dir)),
      `${dir} is in the package`,
    );
  }
  for (const file of ["bin/pigletjs.mjs", "setup.mjs", "pig.mjs"]) {
    assert.ok(paths.includes(file), `${file} is missing`);
  }
});
