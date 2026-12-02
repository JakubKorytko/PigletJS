// Copies the framework web-types into the bundled data, so a packaged extension is never behind.
import fs from "node:fs";
import path from "node:path";

const source = path.resolve(import.meta.dirname, "..", "..", "builder", "native-web-types.json");
const target = path.join(import.meta.dirname, "data", "web-types.json");

fs.copyFileSync(source, target);
console.log(`copied ${path.relative(process.cwd(), source)} to ${path.relative(process.cwd(), target)}`);
