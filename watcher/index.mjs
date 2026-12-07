import fs from "fs";
import { resolvePath } from "@Piglet/utils/paths";
import { processAllComponents } from "@Piglet/parser/component";
import {
  createSubprocess,
  noteMissingWatchDir,
  resetSubprocess,
} from "@Piglet/watcher/methods";
import console from "@Piglet/utils/console";
import { setServerInfoForward } from "@Piglet/builder/serverInfo";
import { subprocessRef } from "@Piglet/watcher/subprocessRef";
import { mergeWebTypes } from "@Piglet/builder/webTypes";

/**
 * Resets the server subprocess based on the event type and filename.
 *
 * @param {string} eventType - The type of the event that triggered the reset.
 * @param {string} filename - The filename that caused the reset.
 */
const resetServer = (eventType, filename) =>
  resetSubprocess(eventType, filename, false);

/**
 * Resets the server subprocess on a button click (manual reset).
 */
const resetServerOnButtonClick = () =>
  resetSubprocess(undefined, undefined, true);

const directoriesToWatch = [
  "@/server",
  "@Piglet/watcher",
  "@Piglet/utils",
  "@Piglet/libs",
  "@Piglet/controllers",
];

for (const directory of directoriesToWatch) {
  const fullPath = resolvePath(directory);
  if (fs.existsSync(fullPath)) {
    fs.watch(fullPath, { recursive: true }, (...args) => {
      resetServer(...args);
    });
  } else {
    noteMissingWatchDir(fullPath);
    console.msg("components.directoryDoNotExist", fullPath);
  }
}

/** Sends to the server subprocess unless it already exited, so the watcher survives a crashed server. */
const sendToServer = (payload) => {
  const child = subprocessRef.instance;
  if (child && child.connected) child.send(payload, () => {});
};

process.stdin.setEncoding("utf-8");
if (process.stdin.isTTY) process.stdin.setRawMode(true);
process.stdin.resume();

/**
 * Creates a subprocess instance for handling background tasks.
 * @type {import('@Piglet/watcher/subprocessRef').subprocessRef}
 */
subprocessRef.instance = createSubprocess();

/** Stops the server subprocess and ends the watcher. */
const shutdown = () => {
  setServerInfoForward(null);
  console.msg("server.shuttingDown");
  if (subprocessRef.instance) {
    subprocessRef.instance.kill("SIGINT");
    subprocessRef.instance = null;
  }
  process.exit();
};

/**
 * Handles stdin input events for specific key presses:
 * - "r" triggers component regeneration.
 * - "s" restarts the server.
 * - "^C" shuts down the server.
 */
process.stdin.on("data", async (key) => {
  if (typeof key === "string" && key === "r") {
    console.msg("components.reloading");
    try {
      const descriptions = await processAllComponents();
      await mergeWebTypes(descriptions);
      console.msg("components.regenerated");
      sendToServer({ type: "reload" });
    } catch (err) {
      console.msg("components.regeneratingError", err);
    }
  }

  if (typeof key === "string" && key === "s") {
    sendToServer({ type: "serverRestart" });
    console.msg("server.restarting");
    resetServerOnButtonClick();
  }

  if (typeof key === "string" && key === "\u0003") shutdown();
});

// The server is a child process, which would outlive this one and keep the port
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
