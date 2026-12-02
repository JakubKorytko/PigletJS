import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source = fs.readFileSync(
  new URL("../extension/src/background.js", import.meta.url),
  "utf8",
);

// Runs the background script against a fake chrome object and returns what it registered
const load = (activeTabId) => {
  const sent = [];
  let onConnect;
  let onMessage;
  const chrome = {
    runtime: {
      onConnect: { addListener: (fn) => (onConnect = fn) },
      onMessage: { addListener: (fn) => (onMessage = fn) },
    },
    tabs: {
      query: (_, callback) => callback([{ id: activeTabId }]),
      sendMessage: (tabId, message) => {
        sent.push({ tabId, message });
        return Promise.resolve();
      },
    },
  };
  vm.runInNewContext(source, { chrome, globalThis: { chrome }, console });
  const connect = (name) => {
    const received = [];
    let listener;
    onConnect({
      name,
      postMessage: (message) => received.push(message),
      onMessage: { addListener: (fn) => (listener = fn) },
      onDisconnect: { addListener() {} },
    });
    return { received, send: (message) => listener(message) };
  };
  const fromContent = (tabId, type) =>
    onMessage(
      { source: "PIGLET_CONTENT", type, payload: 1 },
      { tab: { id: tabId } },
      () => {},
    );
  return { sent, connect, fromContent };
};

test("a panel only gets the messages of the tab it inspects", () => {
  const bg = load(1);
  const panelA = bg.connect("10");
  const panelB = bg.connect("20");

  bg.fromContent(10, "STATE");

  assert.equal(panelA.received.length, 1);
  assert.equal(panelB.received.length, 0);
});

test("requests go to the inspected tab, not the active one", () => {
  const bg = load(1);
  const panel = bg.connect("20");

  panel.send({ type: "INITIAL_REQUEST", payload: 20 });
  panel.send({ type: "MODIFY_STATE", payload: { a: 1 }, tabId: 20 });

  assert.deepEqual(
    bg.sent.map((entry) => entry.tabId),
    [20, 20],
  );
});

test("a port without a tab id falls back to the active tab", () => {
  const bg = load(7);
  const panel = bg.connect("undefined");

  panel.send({ type: "INITIAL_REQUEST" });

  assert.deepEqual(
    bg.sent.map((entry) => entry.tabId),
    [7],
  );
});
