import fsp from "fs/promises";
import path from "path";
import { buildErrors, processAllComponents } from "@Piglet/parser/component";
import Parser from "@Piglet/parser/values";
import { resolvePath } from "@Piglet/utils/paths";
import { minifyCSS, minifyJS } from "@Piglet/utils/minify";
import console from "@Piglet/utils/console";

const manifestPath = () => resolvePath("@/build/manifest.json");

const minifyStyleBlocks = (html) =>
  html.replace(
    /(<style\b[^>]*>)([\s\S]*?)(<\/style>)/g,
    (_, open, css, close) => open + minifyCSS(css) + close,
  );

/**
 * Rewrites every file with the given extension in a directory.
 *
 * @param {string} dir
 * @param {string} extension
 * @param {(content: string) => string} transform
 * @returns {Promise<void>}
 */
async function transformFiles(dir, extension, transform) {
  let names;
  try {
    names = await fsp.readdir(dir);
  } catch {
    return;
  }

  for (const name of names.filter((n) => n.endsWith(extension))) {
    const file = path.join(dir, name);
    await fsp.writeFile(file, transform(await fsp.readFile(file, "utf-8")));
  }
}

/**
 * Minifies the compiled scripts, the style blocks of the compiled HTML and the layout paths.
 *
 * @returns {Promise<void>}
 */
async function optimizeBuild() {
  await transformFiles(resolvePath("@/builtScript"), ".mjs", minifyJS);
  await transformFiles(resolvePath("@/builtHTML"), ".html", minifyStyleBlocks);
  await transformFiles(
    resolvePath("@/builtLayouts"),
    ".html",
    minifyStyleBlocks,
  );
  await transformFiles(resolvePath("@/builtLayouts"), ".json", (json) =>
    JSON.stringify(JSON.parse(json)),
  );
}

/**
 * Compiles the app into the `build` directory and writes the manifest the production server starts from.
 * The build fails when any component, page or layout fails to compile.
 *
 * @returns {Promise<boolean>} True when the build finished without errors.
 */
async function runBuild() {
  console.msg("build.started");
  buildErrors.length = 0;

  await fsp.rm(resolvePath("@/build"), { recursive: true, force: true });
  await processAllComponents();

  if (buildErrors.length > 0) {
    console.msg("build.failed", buildErrors.length);
    return false;
  }

  await optimizeBuild();

  const root = resolvePath("@/");
  const routes = Object.fromEntries(
    Object.entries(Parser.routes).map(([route, file]) => [
      route,
      path.relative(root, file),
    ]),
  );

  const manifest = {
    routes,
    routeAliases: Parser.routeAliases,
    notFoundPages: Parser.notFoundPages,
  };

  await fsp.writeFile(manifestPath(), JSON.stringify(manifest, null, 2));
  console.msg("build.done", resolvePath("@/build"));
  return true;
}

/**
 * Loads the routes of a finished build into the parser values the server reads.
 *
 * @returns {Promise<boolean>} False when there is no build.
 */
async function loadBuild() {
  let manifest;
  try {
    manifest = JSON.parse(await fsp.readFile(manifestPath(), "utf-8"));
  } catch {
    return false;
  }

  const root = resolvePath("@/");
  for (const [route, file] of Object.entries(manifest.routes)) {
    Parser.routes[route] = path.resolve(root, file);
  }
  Object.assign(Parser.routeAliases, manifest.routeAliases);
  Parser.notFoundPages = manifest.notFoundPages;

  return true;
}

export { runBuild, loadBuild };
