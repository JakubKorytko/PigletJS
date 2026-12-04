import crypto from "crypto";
import fs from "fs";
import path from "path";
import { resolvePath } from "@Piglet/utils/paths";
import Parser from "@Piglet/parser/values";

let cachedId;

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
  hash.update(JSON.stringify([Parser.routeAliases, Parser.notFoundPages]));

  cachedId = hash.digest("hex").slice(0, 12);
  return cachedId;
}

export { getBuildId };
