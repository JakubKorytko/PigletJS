import { test } from "node:test";
import assert from "node:assert/strict";
import { isAllowedHost, devListenHost } from "../libs/hostGuard.mjs";

test("names that resolve to the machine and IP addresses are allowed", () => {
  for (const host of [
    "localhost:2137",
    "app.localhost:2137",
    "piglet.js:2137",
    "127.0.0.1:2137",
    "192.168.1.20:2137",
    "[::1]:2137",
    "LOCALHOST",
  ]) {
    assert.equal(isAllowedHost(host), true, host);
  }
});

test("other names are refused unless ALLOWED_HOSTS lists them", () => {
  const before = process.env.ALLOWED_HOSTS;
  try {
    delete process.env.ALLOWED_HOSTS;
    for (const host of [
      "evil.example:2137",
      "localhost.evil.example",
      "",
      undefined,
    ]) {
      assert.equal(isAllowedHost(host), false, String(host));
    }

    process.env.ALLOWED_HOSTS = "mac.local, *.dev.test";
    assert.equal(isAllowedHost("mac.local:2137"), true);
    assert.equal(isAllowedHost("a.dev.test"), true);
    assert.equal(isAllowedHost("dev.test.evil.example"), false);
  } finally {
    if (before === undefined) delete process.env.ALLOWED_HOSTS;
    else process.env.ALLOWED_HOSTS = before;
  }
});

test("the dev server listens on the loopback address unless HOST says otherwise", () => {
  const before = process.env.HOST;
  try {
    delete process.env.HOST;
    assert.equal(devListenHost(), "127.0.0.1");
    process.env.HOST = "0.0.0.0";
    assert.equal(devListenHost(), "0.0.0.0");
  } finally {
    if (before === undefined) delete process.env.HOST;
    else process.env.HOST = before;
  }
});
