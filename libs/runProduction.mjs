import path from "path";
import * as nodeModule from "node:module";
import { pathToFileURL } from "node:url";

/**
 * Starts the app in this process, without the watcher, hot reload and debug tools.
 * With the `build` argument it only compiles the app into the `build` directory and exits.
 * The framework modules are imported only after NODE_ENV is set, because they read it once on load.
 *
 * @param {string} rootDir - The project root directory (the one with the `server` directory).
 * @param {string[]} [args] - The command line arguments, without `node` and the script.
 * @returns {Promise<void>}
 */
const runProduction = async (rootDir, args = []) => {
  process.env.NODE_ENV = "production";
  process.argv.push(`--rootDir=${pathToFileURL(rootDir)}`);

  const loaderUrl = new URL("../watcher/loader.mjs", import.meta.url);

  // register() is deprecated, registerHooks() needs Node 22.15 or newer
  if (nodeModule.registerHooks) {
    const { resolve } = await import(loaderUrl.href);
    nodeModule.registerHooks({ resolve });
  } else {
    nodeModule.register(loaderUrl, pathToFileURL("./"));
  }

  if (args.includes("build")) {
    const { runBuild } = await import(
      new URL("./build.mjs", import.meta.url).href
    );
    process.exit((await runBuild()) ? 0 : 1);
  }

  await import(pathToFileURL(path.join(rootDir, "server", "index.mjs")).href);
};

export default runProduction;
