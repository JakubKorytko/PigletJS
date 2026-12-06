import { spawn } from "child_process";
import { pathToFileURL } from "url";
import fs from "fs";
import path from "path";
import CONST from "../misc/CONST.mjs";

/**
 * Runs the application by spawning a child process and executing the necessary scripts.
 *
 * This function launches the application using `node`, passing a data URL that includes a
 * dynamically loaded script (`loader-arg.mjs`), along with an additional script (`index.mjs`).
 * It sets the `rootDir` argument as a URL for the application to use.
 *
 * @param {string} rootDir - The root directory path for the application, which will be passed to the loader script.
 */
const runApplication = (rootDir) => {
  const child = spawn(
    process.execPath,
    [
      "--import",
      `data:text/javascript,${encodeURIComponent(
        fs
          .readFileSync(
            path.join(rootDir, CONST.frameworkDir, "watcher", "loader-arg.mjs"),
            "utf8",
          )
          .toString()
          .replace("__dirname", `./${CONST.frameworkDir}/watcher/loader.mjs`),
      )}`,
      `./${CONST.frameworkDir}/watcher/index.mjs`,
      `--rootDir=${pathToFileURL(rootDir)}`,
    ],
    {
      // The loader and the watcher are found relative to the project, wherever the launcher was started from
      cwd: rootDir,
      env: {
        ...process.env,
        NODE_ENV: "development",
      },
      stdio: "inherit",
    },
  );

  // The launcher ends with the watcher and with its exit code, so scripts and process managers see the real result
  child.on("error", (err) => {
    console.error(`Could not start the watcher: ${err.message}`);
    process.exit(1);
  });
  child.on("exit", (code, signal) => process.exit(code ?? (signal ? 1 : 0)));

  /** @type {NodeJS.Signals[]} */
  const signals = ["SIGINT", "SIGTERM"];
  for (const signal of signals) {
    process.on(signal, () => child.kill(signal));
  }
};

export default runApplication;
