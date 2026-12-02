#!/usr/bin/env node
import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";

const fromSource = process.argv.slice(2).includes("--source");
const packageRoot = path.resolve(import.meta.dirname, "..");

let pigletDir = packageRoot;

if (fromSource) {
  // The source layout runs the framework from ./PigletJS of the project, so the package files are copied there
  pigletDir = path.join(process.cwd(), "PigletJS");

  if (!fs.existsSync(pigletDir) && pigletDir !== packageRoot) {
    fs.cpSync(packageRoot, pigletDir, {
      recursive: true,
      filter: (src) => !src.split(path.sep).includes("node_modules"),
    });
  }
}

const builder = await import(
  pathToFileURL(path.join(pigletDir, "builder", "index.mjs")).href
);

builder.default(pigletDir, fromSource);
