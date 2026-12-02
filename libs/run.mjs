/**
 * Starts the app in development mode (watcher, hot reload, dev tools)
 * or in production mode with `--prod` or `NODE_ENV=production`. The `build` argument runs in production mode.
 *
 * @param {string} rootDir - The project root directory.
 */
const run = async (rootDir) => {
  const args = process.argv.slice(2);
  const production =
    args.includes("--prod") ||
    args.includes("build") ||
    process.env.NODE_ENV === "production";

  const { default: start } = production
    ? await import("./runProduction.mjs")
    : await import("../watcher/spawn.mjs");

  await start(rootDir, args);
};

export default run;
