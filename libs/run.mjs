/**
 * Starts the app in development mode (watcher, hot reload, dev tools)
 * or in production mode with `--prod` or `NODE_ENV=production`.
 *
 * @param {string} rootDir - The project root directory.
 */
const run = async (rootDir) => {
  const production =
    process.argv.includes("--prod") || process.env.NODE_ENV === "production";

  const { default: start } = production
    ? await import("./runProduction.mjs")
    : await import("../watcher/spawn.mjs");

  await start(rootDir);
};

export default run;
