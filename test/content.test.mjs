import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source = fs.readFileSync(
  new URL("../extension/src/content.js", import.meta.url),
  "utf8",
);

// Runs the content script against a fake window and returns what it relays to the extension
const load = () => {
  const relayed = [];
  const posted = [];
  let onPageMessage;
  let onExtensionMessage;
  const window = {
    location: { origin: "http://localhost:2137" },
    addEventListener: (_, fn) => (onPageMessage = fn),
    postMessage: (message, origin) => posted.push({ message, origin }),
  };
  const chrome = {
    runtime: {
      sendMessage: (message) => relayed.push(message),
      onMessage: { addListener: (fn) => (onExtensionMessage = fn) },
    },
  };
  vm.runInNewContext(source, { chrome, globalThis: { chrome }, window });
  return {
    relayed,
    posted,
    fromPage: (data) => onPageMessage({ source: window, data }),
    fromOtherFrame: (data) => onPageMessage({ source: {}, data }),
    fromExtension: (message) => onExtensionMessage(message),
  };
};

const injected = (type, payload) => ({
  source: "PIGLET_INJECTED",
  type,
  payload,
});

test("only the messages of the injected script are relayed", () => {
  const page = load();
  page.fromPage(injected("STATE_UPDATE", { a: 1 }));
  page.fromPage(injected("TREE_UPDATE", []));
  page.fromPage(injected("INITIAL_DATA", {}));
  page.fromPage(injected("SOMETHING_ELSE", {}));
  page.fromPage({ source: "OTHER", type: "STATE_UPDATE" });
  page.fromOtherFrame(injected("STATE_UPDATE", {}));
  assert.deepEqual(
    page.relayed.map((m) => m.type),
    ["STATE_UPDATE", "TREE_UPDATE", "INITIAL_DATA"],
  );
});

test("a payload over the size limit is dropped", () => {
  const page = load();
  page.fromPage(injected("STATE_UPDATE", "x".repeat(9_000_000)));
  assert.equal(page.relayed.length, 0);
});

test("messages to the page name the origin of the page", () => {
  const page = load();
  page.fromExtension({ source: "PIGLET_BACKGROUND", type: "INITIAL_REQUEST" });
  assert.equal(page.posted[0].origin, "http://localhost:2137");
});
