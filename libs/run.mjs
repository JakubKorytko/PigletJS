import path from "node:path";
import { checkInstall, reinstall } from "./installCheck.mjs";
import { bunAliasProblem, bunVersionProblem } from "./runtime.mjs";

/**
 * Starts the app in development mode (watcher, hot reload, dev tools)
 * or in production mode with `--prod` or `NODE_ENV=production`. The `build` argument runs in production mode.
 * `--reinstall` installs the framework again and exits.
 *
 * @param {string} rootDir - The project root directory.
 */
const run = async (rootDir) => {
  const args = process.argv.slice(2);
  const frameworkDir = path.resolve(import.meta.dirname, "..");

  const oldBun = bunVersionProblem();
  if (oldBun) {
    console.error(oldBun);
    process.exit(1);
  }

  const reinstallArg = args.find(
    (arg) => arg === "--reinstall" || arg.startsWith("--reinstall="),
  );
  if (reinstallArg) {
    process.exit(reinstall(frameworkDir, rootDir, reinstallArg.split("=")[1]));
  }

  const aliasProblem = bunAliasProblem(frameworkDir);
  if (aliasProblem) {
    console.error(aliasProblem);
    process.exit(1);
  }

  const production =
    args.includes("--prod") ||
    args.includes("build") ||
    process.env.NODE_ENV === "production";

  if (!production) checkInstall(frameworkDir);

  const { default: start } = production
    ? await import("./runProduction.mjs")
    : await import("../watcher/spawn.mjs");

  await start(rootDir, args);
};

export default run;
