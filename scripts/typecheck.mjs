// Type checks the framework sources with tsc, on a temporary copy where the @Parser markers are plain code.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCES = [
  "@jsdocs",
  "@types",
  "bin",
  "browser",
  "builder",
  "controllers",
  "libs",
  "misc",
  "parser",
  "utils",
  "watcher",
  "pig.mjs",
  "setup.mjs",
  "tsconfig.json",
];
const TOOLS = ["typescript@5", "@types/node@22"];

// The server turns `@Parser name = value;` into code at request time, so the marker is not valid JavaScript
const MARKER = /@Parser\s+(?=[a-zA-Z_$])/g;

const toolsDir = path.join(os.tmpdir(), "pigletjs-typecheck-tools");
const tsc = path.join(toolsDir, "node_modules", "typescript", "bin", "tsc");

if (!fs.existsSync(tsc)) {
  fs.mkdirSync(toolsDir, { recursive: true });
  fs.writeFileSync(path.join(toolsDir, "package.json"), "{}");
  const install = spawnSync(
    "npm",
    ["install", "--no-audit", "--no-fund", "--silent", ...TOOLS],
    { cwd: toolsDir, stdio: "inherit", shell: process.platform === "win32" },
  );
  if (install.status !== 0 || !fs.existsSync(tsc)) {
    console.error("typecheck: could not install " + TOOLS.join(", "));
    process.exit(3);
  }
}

const work = fs.mkdtempSync(path.join(os.tmpdir(), "pigletjs-check-"));
let status = 1;

try {
  for (const name of SOURCES) {
    fs.cpSync(path.join(root, name), path.join(work, name), {
      recursive: true,
      filter: (src) => !src.includes("node_modules"),
    });
  }

  // Plain relative paths: Node 20.11 has no parentPath on directory entries
  const files = fs.readdirSync(work, { recursive: true, encoding: "utf8" });
  for (const relative of files) {
    if (!/\.(mjs|js)$/.test(relative)) continue;
    const file = path.join(work, relative);
    const code = fs.readFileSync(file, "utf8");
    if (MARKER.test(code)) {
      fs.writeFileSync(file, code.replace(MARKER, ""));
    }
    MARKER.lastIndex = 0;
  }

  fs.copyFileSync(
    path.join(root, "scripts", "typecheck-globals.d.ts"),
    path.join(work, "typecheck-globals.d.ts"),
  );

  fs.writeFileSync(
    path.join(work, "tsconfig.check.json"),
    JSON.stringify({
      extends: "./tsconfig.json",
      compilerOptions: {
        noEmit: true,
        emitDeclarationOnly: false,
        declaration: false,
        checkJs: true,
        allowJs: true,
        typeRoots: [path.join(toolsDir, "node_modules", "@types")],
        types: ["node"],
      },
      include: ["**/*.mjs", "**/*.js", "**/*.d.ts"],
      exclude: ["node_modules", "templates"],
    }),
  );

  status = spawnSync(process.execPath, [tsc, "-p", "tsconfig.check.json"], {
    cwd: work,
    stdio: "inherit",
  }).status;
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}

process.exit(status ?? 1);
