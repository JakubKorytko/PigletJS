import { test } from "node:test";
import assert from "node:assert/strict";
import { isSameSiteWrite } from "../libs/originGuard.mjs";

const request = (method, headers) => ({ method, headers });
const host = "app.test:2137";

test("reads are never refused", () => {
  const cross = { host, origin: "https://evil.example" };
  assert.equal(isSameSiteWrite(request("GET", cross)), true);
  assert.equal(isSameSiteWrite(request("HEAD", cross)), true);
});

test("a write from the same origin or without browser headers passes", () => {
  assert.equal(
    isSameSiteWrite(request("POST", { host, origin: `http://${host}` })),
    true,
  );
  assert.equal(isSameSiteWrite(request("POST", { host })), true);
  assert.equal(
    isSameSiteWrite(
      request("DELETE", { host, "sec-fetch-site": "same-origin" }),
    ),
    true,
  );
});

test("a write from another site is refused", () => {
  for (const headers of [
    { host, origin: "https://evil.example" },
    { host, origin: "null" },
    { host, origin: "not a url" },
    { host, "sec-fetch-site": "cross-site" },
    { host, "sec-fetch-site": "same-site" },
  ]) {
    assert.equal(isSameSiteWrite(request("POST", headers)), false);
  }
});

test("ALLOWED_ORIGINS lets chosen sites write", () => {
  const before = process.env.ALLOWED_ORIGINS;
  try {
    process.env.ALLOWED_ORIGINS = "https://app.example.com/, https://b.test";
    const headers = { host, origin: "https://app.example.com" };
    assert.equal(isSameSiteWrite(request("PUT", headers)), true);
    assert.equal(
      isSameSiteWrite(request("PUT", { host, origin: "https://c.test" })),
      false,
    );
  } finally {
    if (before === undefined) delete process.env.ALLOWED_ORIGINS;
    else process.env.ALLOWED_ORIGINS = before;
  }
});
