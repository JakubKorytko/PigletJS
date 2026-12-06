import CONST from "../misc/CONST.mjs";
import fs from "fs";
import path from "path";

/**
 * Resolves an input path, replacing aliases with corresponding directory paths.
 * If the input path contains an alias (e.g., "@/src/index.html"), it is resolved
 * to the appropriate file system path.
 *
 * @param {string} inputPath - The path to resolve, which may contain an alias.
 * @returns {string} - The resolved file system path.
 */
function resolvePath(inputPath) {
  if (inputPath.startsWith("@/") || inputPath.startsWith("@Piglet/")) {
    const modifiedPath = inputPath.replace(
      "@Piglet/",
      `@/${CONST.frameworkDir}/`,
    );
    const aliasPath = modifiedPath.replace("@/", "");

    if (
      !Object.keys(CONST.directories).some(
        (alias) => aliasPath.startsWith(`${alias}/`) || aliasPath === alias,
      )
    ) {
      return path.resolve(CONST.directories["@"], aliasPath);
    }

    for (const alias in CONST.directories) {
      if (aliasPath.startsWith(`${alias}/`) || aliasPath === alias) {
        const newPath = modifiedPath.replace(
          `@/${alias}`,
          CONST.directories[alias],
        );
        return path.resolve(newPath);
      }
    }
  }

  return path.resolve(inputPath);
}

/**
 * Extracts the root directory path from the command line arguments.
 * The root directory is specified via the "--rootDir=" flag in the process arguments.
 *
 * @param {Array<string>} processArgvArray - The array of command line arguments.
 * @returns {string|null} - The root directory path, or null if not specified.
 */
const getRootDirFromArgv = (processArgvArray) => {
  const arg = processArgvArray.find((value) => value.startsWith("--rootDir="));
  return arg ? arg.replace("--rootDir=", "") : null;
};

/**
 * Checks that a resolved path stays inside a base directory (the directory itself does not count).
 *
 * @param {string} baseDir - The directory that must contain the path.
 * @param {string} filePath - The resolved path to check.
 * @returns {boolean}
 */
const isInsideDir = (baseDir, filePath) => {
  const relative = path.relative(baseDir, filePath);
  return (
    relative !== "" &&
    relative !== ".." &&
    !relative.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relative)
  );
};

/**
 * In production, returns the minified copy of a source file when the build made one.
 *
 * @param {string} sourceDir - The directory the source file lives in.
 * @param {string} builtDir - The build directory that mirrors it.
 * @param {string} filePath - The resolved path of the source file.
 * @returns {string}
 */
const builtCopy = (sourceDir, builtDir, filePath) => {
  if (!CONST.isProd) return filePath;
  const copy = path.join(builtDir, path.relative(sourceDir, filePath));
  return fs.existsSync(copy) ? copy : filePath;
};

/**
 * Returns the path part of a request url with the percent escapes decoded, or null when it is malformed.
 *
 * @param {string} url - The url of a request.
 * @returns {string|null}
 */
const decodeUrlPath = (url) => {
  try {
    const decoded = decodeURIComponent(url.split("?")[0]);
    return decoded.includes("\u0000") ? null : decoded;
  } catch {
    return null;
  }
};

/**
 * Resolves a request url to the path a controller works on: decoded, backslashes as slashes, dot segments and
 * repeated slashes resolved, no trailing slash. Returns null when the url is malformed.
 *
 * @param {string} url - The url of a request.
 * @returns {string|null}
 */
const normalizeRequestPath = (url) => {
  const decoded = decodeUrlPath(url);
  if (decoded === null) return null;
  const normalized = path.posix.normalize(decoded.replace(/\\/g, "/"));
  if (!normalized.startsWith("/")) return null;
  return normalized.replace(/\/+$/, "") || "/";
};

/**
 * Tells whether a path below a base directory goes through a hidden file or directory.
 * `.well-known` at the top is not hidden, because that is where standard files such as security.txt live.
 *
 * @param {string} baseDir - The directory the path is served from.
 * @param {string} filePath - The resolved path.
 * @returns {boolean}
 */
const hasHiddenSegment = (baseDir, filePath) =>
  path
    .relative(baseDir, filePath)
    .split(path.sep)
    .some((segment, index) => {
      return (
        segment.startsWith(".") && !(index === 0 && segment === ".well-known")
      );
    });

/**
 * Tells whether a file, with its symbolic links followed, is inside one of the directories.
 *
 * @param {Array<string>} baseDirs - The directories a file may be served from.
 * @param {string} filePath - The path of the file.
 * @returns {Promise<boolean>}
 */
const isRealPathInside = async (baseDirs, filePath) => {
  try {
    const real = await fs.promises.realpath(filePath);
    for (const baseDir of baseDirs) {
      const realBase = await fs.promises.realpath(baseDir).catch(() => null);
      if (realBase && isInsideDir(realBase, real)) return true;
    }
  } catch {
    // A file that is not there is not inside anything
  }
  return false;
};

export {
  hasHiddenSegment,
  isRealPathInside,
  normalizeRequestPath,
  resolvePath,
  getRootDirFromArgv,
  isInsideDir,
  builtCopy,
  decodeUrlPath,
};
