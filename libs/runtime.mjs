import path from "node:path";

// Imports here stay relative: this runs before the "@Piglet/" alias is known to resolve

const MIN_BUN = [1, 4];

const currentBun = () => process.versions.bun ?? null;

/**
 * @param {string | null} [version] - The Bun version, null under Node.js.
 * @returns {string | null} Why this Bun cannot run PigletJS, or null when it can.
 */
export const bunVersionProblem = (version = currentBun()) => {
  if (version === null) return null;

  const [major, minor] = version.split(".").map(Number);
  if (major > MIN_BUN[0] || (major === MIN_BUN[0] && minor >= MIN_BUN[1])) {
    return null;
  }

  return `PigletJS needs Bun ${MIN_BUN.join(".")} or newer, this is ${version}.`;
};

/**
 * Bun has no module hooks, so it needs the project config to resolve "@Piglet/".
 *
 * @param {string} frameworkDir - The directory of the framework inside the project.
 * @returns {string | null} How to fix the config, or null when the alias resolves.
 */
export const bunAliasProblem = (frameworkDir) => {
  const { Bun } =
    /** @type {{ Bun?: { resolveSync: (specifier: string, from: string) => string } }} */ (
      /** @type {unknown} */ (globalThis)
    );
  if (!Bun) return null;

  try {
    Bun.resolveSync("@Piglet/misc/CONST", path.join(frameworkDir, "libs"));
    return null;
  } catch {
    const target = `./${path.basename(frameworkDir)}/*`;
    return (
      'Bun cannot resolve "@Piglet/". Add this to compilerOptions in tsconfig.json, ' +
      "or in jsconfig.json when there is no tsconfig.json:\n" +
      `  "paths": { "@Piglet/*": ["${target}"] }`
    );
  }
};

/**
 * @param {string | null} [bun] - The Bun version, null under Node.js.
 * @returns {string} The command that runs a package without installing it.
 */
export const packageRunner = (bun = currentBun()) =>
  bun === null ? "npx" : "bunx --bun";

/**
 * @param {Record<string, string>} scripts - Scripts that start with `node`.
 * @param {string | null} [bun] - The Bun version, null under Node.js.
 * @returns {Record<string, string>} The scripts for the runtime in use.
 */
export const scriptsForRuntime = (scripts, bun = currentBun()) =>
  Object.fromEntries(
    Object.entries(scripts).map(([name, command]) => [
      name,
      bun === null ? command : command.replace(/^node /, "bun "),
    ]),
  );

/**
 * @param {boolean} withScripts - Whether the project has the dev script.
 * @param {string | null} [bun] - The Bun version, null under Node.js.
 * @returns {string} The command that starts the app.
 */
export const startCommand = (withScripts, bun = currentBun()) => {
  if (withScripts) return bun === null ? "npm run dev" : "bun run dev";
  return bun === null ? "node pig.mjs" : "bun pig.mjs";
};
