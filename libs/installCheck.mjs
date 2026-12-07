import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { packageRunner, startCommand } from "./runtime.mjs";

export const markerName = ".install.json";
export const ignoreName = ".install-ignore";

const prefix = "[piglet]";
const updateCacheMs = 24 * 60 * 60 * 1000;
const shownChanges = 5;

/**
 * Hash of a file with line endings normalized, so a git checkout with CRLF does not look like an edit.
 *
 * @param {string} file
 * @returns {string}
 */
const hashFile = (file) =>
  crypto
    .createHash("sha256")
    .update(fs.readFileSync(file).toString("latin1").replace(/\r\n/g, "\n"))
    .digest("hex");

/**
 * Hashes every file of the directory except the install marker and the ignore list.
 *
 * @param {string} dir
 * @returns {Record<string, string>} Relative path with forward slashes to hash.
 */
export const hashTree = (dir) => {
  const files = {};
  const walk = (current) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      const rel = path.relative(dir, full).split(path.sep).join("/");
      if (rel === markerName || rel === ignoreName) continue;
      files[rel] = hashFile(full);
    }
  };
  walk(dir);
  return Object.fromEntries(
    Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1)),
  );
};

/**
 * Records the version and the file hashes of a fresh install.
 *
 * @param {string} dir
 * @param {string} version
 */
export const writeMarker = (dir, version) => {
  const marker = { version, files: hashTree(dir) };
  fs.writeFileSync(
    path.join(dir, markerName),
    `${JSON.stringify(marker, null, 2)}\n`,
  );
};

/**
 * @param {string} dir
 * @returns {{version: string, files: Record<string, string>} | null}
 */
export const readMarker = (dir) => {
  try {
    const marker = JSON.parse(
      fs.readFileSync(path.join(dir, markerName), "utf8"),
    );
    return marker && typeof marker.files === "object" ? marker : null;
  } catch {
    return null;
  }
};

/**
 * Reads the files the user marked as edited on purpose, one relative path per line.
 *
 * @param {string} dir
 * @returns {Set<string>}
 */
const readIgnored = (dir) => {
  try {
    return new Set(
      fs
        .readFileSync(path.join(dir, ignoreName), "utf8")
        .split(/\r?\n/)
        .map((line) => line.trim().replace(/\\/g, "/"))
        .filter((line) => line && !line.startsWith("#")),
    );
  } catch {
    return new Set();
  }
};

/**
 * Files that differ from the recorded install, without the ones listed in the ignore file.
 *
 * @param {string} dir
 * @param {{files: Record<string, string>}} marker
 * @returns {string[]} Entries like `libs/x.mjs (changed)`.
 */
export const changedFiles = (dir, marker) => {
  const now = hashTree(dir);
  const ignored = readIgnored(dir);
  const changes = [];
  for (const file of Object.keys(marker.files)) {
    if (ignored.has(file)) continue;
    if (!(file in now)) changes.push(`${file} (missing)`);
    else if (now[file] !== marker.files[file])
      changes.push(`${file} (changed)`);
  }
  for (const file of Object.keys(now)) {
    if (!(file in marker.files) && !ignored.has(file)) {
      changes.push(`${file} (added)`);
    }
  }
  return changes;
};

/**
 * @param {string} latest
 * @param {string} current
 * @returns {boolean} True when `latest` is a higher x.y.z than `current`.
 */
export const isNewer = (latest, current) => {
  const parse = (v) => /^(\d+)\.(\d+)\.(\d+)$/.exec(v)?.slice(1).map(Number);
  const a = parse(latest);
  const b = parse(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return false;
};

/**
 * Asks the npm registry for the latest version, at most once a day.
 *
 * @returns {Promise<string | null>}
 */
const latestVersion = async () => {
  const cacheFile = path.join(os.tmpdir(), "pigletjs-latest.json");
  try {
    const cached = JSON.parse(fs.readFileSync(cacheFile, "utf8"));
    if (Date.now() - cached.checked < updateCacheMs) return cached.latest;
  } catch {
    // no usable cache
  }

  const response = await fetch("https://registry.npmjs.org/pigletjs/latest", {
    signal: AbortSignal.timeout(2000),
  });
  const { version } = await response.json();
  try {
    fs.writeFileSync(
      cacheFile,
      JSON.stringify({ checked: Date.now(), latest: version }),
    );
  } catch {
    // the cache is optional
  }
  return typeof version === "string" ? version : null;
};

/**
 * On a dev start of an installed `piglet/`: warns about edited files and, in the background, about a newer
 * version. `PIGLET_NO_UPDATE_CHECK=1` and `CI` turn the network check off.
 *
 * @param {string} dir - The piglet directory.
 * @param {(message: string) => void} [log]
 */
export const checkInstall = (dir, log = console.log) => {
  const marker = readMarker(dir);
  if (!marker) return;

  const changes = changedFiles(dir, marker);
  if (changes.length) {
    const more = changes.length - shownChanges;
    log(
      `${prefix} piglet/ differs from the installed ${marker.version}: ${changes.slice(0, shownChanges).join(", ")}${more > 0 ? ` and ${more} more` : ""}. ` +
        `To keep the edits, list the files in piglet/${ignoreName}. To restore them: node pig.mjs --reinstall`,
    );
  }

  if (process.env.PIGLET_NO_UPDATE_CHECK || process.env.CI) return;

  latestVersion()
    .then((latest) => {
      if (latest && isNewer(latest, marker.version)) {
        log(
          `${prefix} pigletjs ${latest} is available, installed is ${marker.version}. Update: ${startCommand(false)} --reinstall=latest`,
        );
      }
    })
    .catch(() => {});
};

/**
 * Installs the framework again with the setup of the npm package, without touching the app files.
 *
 * @param {string} dir - The piglet directory.
 * @param {string} rootDir - The project root.
 * @param {string} [target] - `latest`, or empty for the installed version.
 * @returns {number} Exit code.
 */
export const reinstall = (dir, rootDir, target) => {
  const marker = readMarker(dir);
  const version = target || marker?.version;
  if (!version || !(version === "latest" || /^\d+\.\d+\.\d+$/.test(version))) {
    console.error(
      `${prefix} no installed version is recorded in piglet/${markerName}, run: ${packageRunner()} pigletjs@latest --template=none --files=none`,
    );
    return 1;
  }

  const bun = Boolean(process.versions.bun);
  const result = spawnSync(
    bun ? process.execPath : "npx",
    [
      ...(bun ? ["x", "--bun"] : ["--yes"]),
      `pigletjs@${version}`,
      "--template=none",
      "--files=none",
    ],
    {
      cwd: rootDir,
      stdio: "inherit",
      // npx is a .cmd file on Windows, which needs a shell
      shell: !bun && process.platform === "win32",
    },
  );
  return result.status ?? 1;
};
