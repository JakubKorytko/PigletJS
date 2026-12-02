import { runCli } from "./builder/cli.mjs";

await runCli(import.meta.dirname, process.argv.slice(2));
