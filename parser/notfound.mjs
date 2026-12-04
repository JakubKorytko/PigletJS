import fs from "fs";
import { createHash } from "crypto";
import path from "path";
import { resolvePath } from "@Piglet/utils/paths";
import Parser from "@Piglet/parser/values";
import { toPascalCase } from "@Piglet/browser/sharedHelpers";

const NOT_FOUND_FILE = "NotFound.pig.html";

/**
 * @param {string} filePath
 * @returns {boolean} True for a `NotFound.pig.html` inside `src/pages`.
 */
function isNotFoundPage(filePath) {
  if (path.basename(filePath) !== NOT_FOUND_FILE) return false;
  const relative = path.relative(resolvePath("@/pages"), filePath);
  return !relative.startsWith("..") && !path.isAbsolute(relative);
}

/**
 * @param {string} filePath
 * @returns {string[]} Directory names between `src/pages` and the file.
 */
function notFoundSegments(filePath) {
  const relative = path.relative(
    resolvePath("@/pages"),
    path.dirname(filePath),
  );
  return relative.split(path.sep).filter(Boolean);
}

/**
 * Directory key under `src/pages` in URL form, `""` for the pages root.
 *
 * @param {string} filePath
 * @returns {string}
 */
function notFoundDirKey(filePath) {
  return notFoundSegments(filePath).join("/");
}

/**
 * Registry name of a NotFound page. The root file keeps `NotFound`, nested
 * ones get their directories appended so two files never share a name.
 *
 * @param {string} filePath
 * @returns {string}
 */
function notFoundRegistryName(filePath) {
  const segments = notFoundSegments(filePath);
  const suffix = segments
    .map((segment) => toPascalCase(segment).replace(/[^A-Za-z0-9]/g, ""))
    .join("");
  const lossy = segments.some((segment) => !/^[a-z][a-z0-9]*$/.test(segment));
  const tag = lossy
    ? createHash("md5").update(segments.join("/")).digest("hex").slice(0, 6)
    : "";
  return `NotFound${suffix}${tag}`;
}

/**
 * @param {string} filePath
 */
function registerNotFoundPage(filePath) {
  Parser.notFoundPages[notFoundDirKey(filePath)] =
    notFoundRegistryName(filePath);
}

/**
 * @param {string} dir
 * @param {string[]} [found]
 * @returns {string[]} Full paths of every `NotFound.pig.html` under `dir`.
 */
function findNotFoundFiles(dir, found = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const entryPath = path.join(dir, entry.name);
    if (entry.isDirectory()) findNotFoundFiles(entryPath, found);
    else if (entry.name === NOT_FOUND_FILE) found.push(entryPath);
  }
  return found;
}

/**
 * @returns {boolean} True when the app defines its own NotFound page.
 */
function hasCustomNotFound() {
  return (
    Object.keys(Parser.notFoundPages).length > 0 ||
    Object.keys(Parser.routeAliases).some((route) => route.endsWith("*"))
  );
}

export {
  isNotFoundPage,
  notFoundDirKey,
  notFoundRegistryName,
  registerNotFoundPage,
  findNotFoundFiles,
  hasCustomNotFound,
};
