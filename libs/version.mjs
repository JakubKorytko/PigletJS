import crypto from "crypto";
import fs from "fs";
import path from "path";
import { resolvePath } from "@Piglet/utils/paths";
import Parser from "@Piglet/parser/values";

let cachedId;

const hashOf = (content) =>
  crypto.createHash("sha1").update(content).digest("hex").slice(0, 12);

// Not localeCompare, the build id must not depend on the locale of the machine
const compareNames = (a, b) => {
  if (a.name < b.name) return -1;
  if (a.name > b.name) return 1;
  return 0;
};

/**
 * Id of what the browser gets from `/Piglet`: the framework files and the values the server writes into them.
 * It changes when either of them changes, so a file with this id in its URL can be cached for good.
 *
 * @returns {string}
 */
function getBuildId() {
  if (cachedId) return cachedId;

  const hash = crypto.createHash("sha1");
  const walk = (dir) => {
    const entries = fs
      .readdirSync(dir, { withFileTypes: true })
      .sort(compareNames);
    for (const entry of entries) {
      const entryPath = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(entryPath);
      else hash.update(entry.name).update(fs.readFileSync(entryPath));
    }
  };

  walk(resolvePath("@/browser"));
  // The controller rewrites the browser files before sending them, so a change in it changes what the browser gets
  for (const file of ["controllers/core.controller.mjs", "parser/values.mjs"]) {
    hash.update(fs.readFileSync(path.join(import.meta.dirname, "..", file)));
  }
  hash.update(
    JSON.stringify([
      Parser.routeAliases,
      Parser.notFoundPages,
      Parser.componentVersions,
    ]),
  );

  cachedId = hash.digest("hex").slice(0, 12);
  return cachedId;
}

/**
 * Hashes the compiled files the browser asks for by component name, so a request with the hash
 * in its URL can be cached for good. The browser gets the result as `_componentVersions`.
 *
 * @returns {Record<"html"|"script"|"layout", Record<string, string>>}
 */
function computeComponentVersions() {
  const versions = { html: {}, script: {}, layout: {} };

  const hashDir = (dir, extension, target) => {
    let names;
    try {
      names = fs.readdirSync(dir);
    } catch {
      return;
    }
    for (const name of names.filter((n) => n.endsWith(extension))) {
      const content = fs.readFileSync(path.join(dir, name));
      target[name.slice(0, -extension.length)] = hashOf(content);
    }
  };

  hashDir(resolvePath("@/builtHTML"), ".html", versions.html);
  hashDir(resolvePath("@/builtScript"), ".mjs", versions.script);

  const layoutsDir = resolvePath("@/builtLayouts");
  let pathsText;
  try {
    pathsText = fs.readFileSync(path.join(layoutsDir, "paths.json"), "utf-8");
  } catch {
    return versions;
  }
  versions.layout.paths = hashOf(pathsText);

  // A layout request is made by the name of a route component, and the answer is the layout file of that route
  const paths = JSON.parse(pathsText);
  for (const [name, entry] of Object.entries(paths)) {
    if (name === "layouts") continue;
    try {
      const file = path.join(layoutsDir, `${paths.layouts[entry.layout]}.html`);
      versions.layout[name] = hashOf(fs.readFileSync(file));
    } catch {
      continue;
    }
  }
  return versions;
}

export { getBuildId, computeComponentVersions };
