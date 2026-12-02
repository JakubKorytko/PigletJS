import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import CONST from "../misc/CONST.mjs";
import { decodeUrlPath, isInsideDir, resolvePath } from "../utils/paths.mjs";

test("percent escapes in a url path are decoded", () => {
  assert.equal(decodeUrlPath("/public/a%20b.txt?v=1"), "/public/a b.txt");
  assert.equal(decodeUrlPath("/public/Za%C5%BC.txt"), "/public/Zaż.txt");
});

test("malformed escapes and null bytes are refused", () => {
  assert.equal(decodeUrlPath("/public/%E0%A4%A"), null);
  assert.equal(decodeUrlPath("/public/a%00b"), null);
});

test("an encoded traversal is caught after decoding", () => {
  const base = resolvePath("@/public");
  const decoded = decodeUrlPath("/public/%2e%2e/Pig.html");
  assert.equal(isInsideDir(base, resolvePath(`@${decoded}`)), false);
});

test("an alias must match a whole path segment", () => {
  const resolved = resolvePath("@/publicity/logo.png");
  assert.equal(
    resolved,
    path.resolve(CONST.directories["@"], "publicity/logo.png"),
  );
});
