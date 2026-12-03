import fs from "fs";

// The project has either the minified copy (piglet) or the framework source (PigletJS)
const dir = fs.existsSync(new URL("./piglet", import.meta.url))
  ? "piglet"
  : "PigletJS";
const { default: run } = await import(`./${dir}/libs/run.mjs`);

await run(import.meta.dirname);
