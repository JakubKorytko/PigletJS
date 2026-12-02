// Builds store zips from ../../extension: one per browser, manifest keys trimmed per target.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.resolve(here, "..", "..", "extension");
const dist = path.join(here, "dist");
const manifest = JSON.parse(fs.readFileSync(path.join(src, "manifest.json"), "utf8"));
const { version } = manifest;

// Git Bash puts GNU tar first on PATH, which misreads "D:" as a host; use bsdtar explicitly on Windows.
const tarBin = process.platform === "win32" ? path.join(process.env.SystemRoot, "System32", "tar.exe") : "tar";

// The source manifest loads unpacked in Chrome as it is, Firefox has no service workers and needs its own keys.
const targets = {
  chrome: () => {},
  firefox: (m) => {
    m.background = { scripts: [m.background.service_worker] };
    m.browser_specific_settings = {
      gecko: {
        id: "pigletjs-devtools@jakubkorytko.github.io",
        strict_min_version: "140.0",
        data_collection_permissions: { required: ["none"] },
      },
      gecko_android: { strict_min_version: "142.0" },
    };
  },
};

// Runtime files only: skip type stubs and anything not referenced by the extension.
const skip = new Set(["src/chrome.d.js"]);

const walk = (dir, base = "") =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const rel = base ? `${base}/${e.name}` : e.name;
    return e.isDirectory() ? walk(path.join(dir, e.name), rel) : [rel];
  });

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

for (const [name, patch] of Object.entries(targets)) {
  const stage = fs.mkdtempSync(path.join(os.tmpdir(), `piglet-${name}-`));
  const files = walk(src).filter((f) => !skip.has(f) && f !== "manifest.json");
  for (const f of files) {
    fs.mkdirSync(path.dirname(path.join(stage, f)), { recursive: true });
    fs.copyFileSync(path.join(src, f), path.join(stage, f));
  }
  const m = structuredClone(manifest);
  patch(m);
  fs.writeFileSync(path.join(stage, "manifest.json"), JSON.stringify(m, null, 2) + "\n");

  const out = path.join(dist, `pigletjs-devtools-${name}-${version}.zip`);
  // bsdtar (bundled with Windows 10+, also on macOS/Linux) writes forward-slash zip entries.
  execFileSync(tarBin, ["-a", "-c", "-f", out, "-C", stage, "manifest.json", ...files]);
  fs.rmSync(stage, { recursive: true, force: true });
  console.log(`built ${path.relative(process.cwd(), out)}`);
}
