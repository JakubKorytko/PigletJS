import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import CONST from "../misc/CONST.mjs";
import {
  decodeUrlPath,
  hasHiddenSegment,
  isInsideDir,
  normalizeRequestPath,
  resolvePath,
} from "../utils/paths.mjs";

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

test("every spelling of a request path gives the same normalized path", () => {
  for (const url of [
    "/api/crypto",
    "/api/crypto/",
    "/api//crypto",
    "/api/x/../crypto",
    "/api/%2e%2e/api/crypto",
    "/api/%63rypto?x=1",
    "/api\\crypto",
  ]) {
    assert.equal(normalizeRequestPath(url), "/api/crypto", url);
  }
  assert.equal(normalizeRequestPath("/a%00b"), null);
  assert.equal(normalizeRequestPath("/%E0%A4%A"), null);
});

test("hidden files are refused except under .well-known", () => {
  const base = resolvePath("@/public");
  const inside = (name) => path.join(base, name);
  assert.equal(hasHiddenSegment(base, inside(".env")), true);
  assert.equal(hasHiddenSegment(base, inside("a/.git/config")), true);
  assert.equal(
    hasHiddenSegment(base, inside(".well-known/security.txt")),
    false,
  );
  assert.equal(hasHiddenSegment(base, inside("a/.well-known/x")), true);
  assert.equal(hasHiddenSegment(base, inside("a/b.txt")), false);
});
