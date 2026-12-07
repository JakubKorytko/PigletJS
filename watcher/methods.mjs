import fs from "fs";
import path from "path";
import { fork } from "child_process";
import { getRootDirFromArgv, resolvePath } from "@Piglet/utils/paths";
import { buildComponent, processAllComponents } from "@Piglet/parser/component";
import { mergeWebTypes } from "@Piglet/builder/webTypes";
import { subprocessRef } from "@Piglet/watcher/subprocessRef";
import { reloadClients, fullReload } from "@Piglet/libs/socket";
import { toKebabCase } from "@Piglet/libs/helpers";
import {
  componentSourceName,
  toPascalCase,
} from "@Piglet/browser/sharedHelpers";
import console from "@Piglet/utils/console";
import { setServerInfoForward } from "@Piglet/builder/serverInfo";
import { isNotFoundPage, notFoundRegistryName } from "@Piglet/parser/notfound";
/**
 * Creates a subprocess for running the server.
 *
 * @param {Array<string>} [args=[]] - Optional arguments to pass to the server subprocess.
 * @returns {import("child_process").ChildProcess} - The forked subprocess.
 */
const createSubprocess = (args = []) => {
  try {
    const entryPath = resolvePath("@/server/index.mjs");

    if (!fs.existsSync(entryPath)) {
      console.msg("watcher.entryFileNotFound", entryPath);
      console.msg("watcher.pleaseCreateEntryFile", entryPath);
      process.exit(1);
      return null;
    }

    const child = fork(
      entryPath,
      [`--rootDir=${getRootDirFromArgv(process.argv)}`, ...args],
      {},
    );
    child.on(
      "message",
      (/** @type {{ type?: string, enabled?: boolean }} */ msg) => {
        if (!msg || msg.type !== "serverInfoReady") return;
        if (subprocessRef.instance !== child) return;
        if (!msg.enabled) {
          setServerInfoForward(null);
          return;
        }
        setServerInfoForward((payload) => {
          const current = subprocessRef.instance;
          if (!current || !current.connected) {
            throw new Error("detached");
          }
          current.send(payload, () => {});
        });
        for (const fullPath of missingWatchDirs) {
          console.msg("components.directoryDoNotExist", fullPath);
        }
      },
    );
    return child;
  } catch (error) {
    console.msg("watcher.errorInCreateSubprocess", error);
    return null;
  }
};

const missingWatchDirs = [];

/**
 * Remembers a watch path that is not on disk.
 * The status view clears the terminal, so the warning is sent again once
 * the child screen is up, including after a restart.
 *
 * @param {string} fullPath
 */
function noteMissingWatchDir(fullPath) {
  missingWatchDirs.push(fullPath);
}

let debounceTimeout;

/**
 * Resets the server subprocess if a relevant file change is detected.
 *
 * @param {string} eventType - The type of the file system event (e.g., "change").
 * @param {string} filename - The name of the file that triggered the event.
 * @param {boolean} [forced=false] - Whether to force a restart regardless of file type.
 */
let restartRunning = false;
let restartQueued = false;

const resetSubprocess = (eventType, filename, forced = false) => {
  if (forced || (filename && filename.endsWith(".mjs"))) {
    clearTimeout(debounceTimeout);
    debounceTimeout = setTimeout(async () => {
      // A change during a restart waits for it, so two servers never start at once
      if (restartRunning) {
        restartQueued = true;
        return;
      }
      restartRunning = true;
      setServerInfoForward(null);
      const old = subprocessRef.instance;
      subprocessRef.instance = null;
      // The new server starts after the old one released the port
      if (old && old.exitCode === null && old.signalCode === null) {
        await new Promise((resolve) => {
          const forced = setTimeout(() => old.kill("SIGKILL"), 5000);
          old.once("exit", () => {
            clearTimeout(forced);
            resolve();
          });
          old.kill("SIGINT");
        });
      }
      subprocessRef.instance = createSubprocess(["--restart"]);
      restartRunning = false;

      if (restartQueued) {
        restartQueued = false;
        resetSubprocess("change", "", true);
      }
    }, 500);
  }
};

const pigSourceName = (htmlFilename, isPage = false) => {
  const fullPath = resolvePath(`@/pages/${htmlFilename}`);
  if (isPage && isNotFoundPage(fullPath)) return notFoundRegistryName(fullPath);
  return componentSourceName(
    path.basename(htmlFilename, ".pig.html"),
    path.basename(path.dirname(htmlFilename)),
  );
};

/**
 * Deletes what the build made for a source file that is gone, so the server stops serving it.
 *
 * @param {string} htmlFilename - The path of the source file below `components` or `pages`.
 * @param {boolean} isPage
 */
const removeBuiltOutput = (htmlFilename, isPage) => {
  const source = pigSourceName(htmlFilename, isPage);
  const name =
    isNotFoundPage(resolvePath(`@/pages/${htmlFilename}`)) && isPage
      ? source
      : toPascalCase(source);

  fs.rmSync(resolvePath(`@/builtHTML/${name}.html`), { force: true });
  fs.rmSync(resolvePath(`@/builtScript/${name}.mjs`), { force: true });

  const pathsFile = resolvePath("@/builtLayouts/paths.json");
  try {
    const paths = JSON.parse(fs.readFileSync(pathsFile, "utf-8"));
    if (name in paths) {
      delete paths[name];
      fs.writeFileSync(pathsFile, JSON.stringify(paths, null, 2));
    }
  } catch {
    // No layouts were built, there is nothing to clean
  }
};

/**
 * Builds everything again and reloads the browsers, for changes that reach beyond one component:
 * the routes of App.pig.html, and a page that was removed or renamed.
 */
const rebuildAll = () =>
  processAllComponents()
    .then((descriptions) => mergeWebTypes(descriptions))
    .then(() => fullReload())
    .catch((err) => console.msg("components.generatingError", err));

/**
 * Watches the components directory for changes and rebuilds modified components.
 */
const watchDirectory = () => {
  /** Debounces per file, so changes to two files within the delay both rebuild. */
  const timeouts = new Map();
  const debounce = (key, callback) => {
    clearTimeout(timeouts.get(key));
    timeouts.set(key, setTimeout(callback, 500));
  };

  if (fs.existsSync(resolvePath("@/components")))
    fs.watch(
      resolvePath("@/components"),
      { recursive: true },
      (eventType, filename) => {
        if (filename && filename.includes(".pig.")) {
          const htmlFilename = path.format({
            ...path.parse(filename),
            base: "",
            ext: ".html",
          });

          const socketData = toKebabCase(pigSourceName(htmlFilename));

          debounce(`components/${htmlFilename}`, () => {
            const filePath = resolvePath(`@/components/${htmlFilename}`);
            if (!fs.existsSync(filePath)) {
              console.msg("components.removed", htmlFilename);
              removeBuiltOutput(htmlFilename, false);
              reloadClients(socketData);
              return;
            }
            console.msg("components.changed", htmlFilename);
            buildComponent(filePath)
              .catch((err) => console.msg("components.generatingError", err))
              .then(() => reloadClients(socketData));
          });
        }
      },
    );

  console.msg("components.watchingForChanges", resolvePath("@/components"));

  if (fs.existsSync(resolvePath("@/pages")))
    fs.watch(
      resolvePath("@/pages"),
      { recursive: true },
      (eventType, filename) => {
        if (filename && filename.includes(".pig.")) {
          const htmlFilename = path.format({
            ...path.parse(filename),
            base: "",
            ext: ".html",
          });

          const fileName = path.basename(htmlFilename, ".pig.html");
          const isLayout = fileName.toLowerCase() === "layout";
          const socketData = toKebabCase(pigSourceName(htmlFilename, true));

          debounce(`pages/${htmlFilename}`, () => {
            const filePath = resolvePath(`@/pages/${htmlFilename}`);
            if (!fs.existsSync(filePath)) {
              console.msg("components.removed", htmlFilename);
              removeBuiltOutput(htmlFilename, true);
              rebuildAll();
              return;
            }
            console.msg("components.changed", htmlFilename);
            buildComponent(filePath)
              .catch((err) => console.msg("components.generatingError", err))
              .then(() => reloadClients(isLayout ? "layout" : socketData));
          });
        }
      },
    );

  console.msg("components.watchingForChanges", resolvePath("@/pages"));

  const filesForFullReload = [resolvePath("@/Pig.html")];

  // The routes and the not found pages come from App.pig.html
  const appFile = resolvePath("@/src/App.pig.html");
  fs.watchFile(appFile, { interval: 500 }, (curr, prev) => {
    if (curr.mtimeMs !== prev.mtimeMs) {
      console.msg("components.changed", "App.pig.html");
      rebuildAll();
    }
  });
  console.msg("components.watchingForChanges", appFile);

  for (const file of filesForFullReload) {
    fs.watchFile(file, { interval: 500 }, (curr, prev) => {
      if (curr.mtimeMs !== prev.mtimeMs) {
        console.msg("components.fullReloadTriggered", file);
        fullReload();
      }
    });

    console.msg("components.watchingForChanges", file);
  }
};

export {
  watchDirectory,
  resetSubprocess,
  createSubprocess,
  noteMissingWatchDir,
};
