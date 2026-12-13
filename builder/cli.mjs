import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";

const TEMPLATES = {
  example: "exampleApp",
  exampleApp: "exampleApp",
  structure: "structureOnly",
  structureOnly: "structureOnly",
  none: "none",
};

// Only the part below the package root counts, because the root itself sits in a node_modules directory under npx
const isCopied = (root, src) =>
  !path.relative(root, src).split(path.sep).includes("node_modules");

const CONFIG_FILES = ["jsconfig.json", "package.json", ".gitignore"];

const parseConfigFiles = (value) => {
  if (value === "all") return CONFIG_FILES;
  if (value === "none") return [];
  return (value ?? "").split(",");
};

const USAGE = `Usage: pigletjs [options]

Sets up a PigletJS project in the current directory. Without options it asks questions in the terminal.

Options:
  --source              keep the framework source: copies it into ./PigletJS, with no minified copy
  --yes, -y             no questions, use the defaults below
  --template=<name>     example (default), structure or none
  --extension           copy the browser extension into the project
  --hosts               add piglet.js to the hosts file (needs admin rights)
  --files=<list>        config files to copy: all (default), none or a comma separated list of
                        jsconfig.json, package.json, .gitignore
  --no-scripts          do not add the dev, start and build scripts to package.json (added by default,
                        scripts you already have are kept)
  --ignore-framework    add piglet/ to .gitignore, for projects that install the framework on deploy
                        with npx pigletjs --template=none --files=none instead of committing it
                        (not with --source)
  --cwd=<dir>           set up the project in <dir> instead of the current directory
  --help, -h            show this text
  --version, -v         show the version

Any of --yes, --template, --extension, --hosts, --files, --no-scripts and --ignore-framework turns the questions
off, options that are not given use the defaults. Without a terminal (CI, scripts) one of them is required.
`;

/**
 * @typedef {{
 *   template: "exampleApp" | "structureOnly" | "none",
 *   extension: boolean,
 *   host: boolean,
 *   files: string[],
 *   scripts: boolean,
 *   ignoreFramework: boolean,
 * }} SetupPreset
 */

/**
 * Reads the command line of the setup.
 *
 * @param {string[]} argv - The arguments after the script name.
 * @returns {{
 *   source: boolean, help: boolean, version: boolean, cwd?: string,
 *   preset: SetupPreset | null, errors: string[]
 * }}
 */
function parseCli(argv) {
  const result = {
    source: false,
    help: false,
    version: false,
    cwd: undefined,
    preset: null,
    errors: [],
  };
  let asked = false;
  /** @type {SetupPreset} */
  const preset = {
    template: "exampleApp",
    extension: false,
    host: false,
    files: [...CONFIG_FILES],
    scripts: true,
    ignoreFramework: false,
  };

  for (const arg of argv) {
    const eq = arg.indexOf("=");
    const flag = eq === -1 ? arg : arg.slice(0, eq);
    const value = eq === -1 ? undefined : arg.slice(eq + 1);

    if (flag === "--source") result.source = true;
    else if (flag === "--help" || flag === "-h") result.help = true;
    else if (flag === "--version" || flag === "-v") result.version = true;
    else if (flag === "--yes" || flag === "-y") asked = true;
    else if (flag === "--extension") {
      asked = true;
      preset.extension = true;
    } else if (flag === "--hosts") {
      asked = true;
      preset.host = true;
    } else if (flag === "--no-scripts") {
      asked = true;
      preset.scripts = false;
    } else if (flag === "--ignore-framework") {
      asked = true;
      preset.ignoreFramework = true;
    } else if (flag === "--template") {
      asked = true;
      if (value && Object.hasOwn(TEMPLATES, value))
        preset.template = TEMPLATES[value];
      else
        result.errors.push(
          `--template must be one of: ${Object.keys(TEMPLATES).join(", ")}`,
        );
    } else if (flag === "--files") {
      asked = true;
      const list = parseConfigFiles(value);
      const unknown = list.filter((name) => !CONFIG_FILES.includes(name));
      if (value === undefined || value === "" || unknown.length) {
        result.errors.push(
          `--files must be all, none or a list of: ${CONFIG_FILES.join(", ")}`,
        );
      } else {
        preset.files = [...list];
      }
    } else if (flag === "--cwd") {
      if (value) result.cwd = value;
      else
        result.errors.push(
          "--cwd needs a directory, for example --cwd=./my-app",
        );
    } else {
      result.errors.push(`Unknown option: ${arg}`);
    }
  }

  if (result.source && preset.ignoreFramework) {
    result.errors.push(
      "--ignore-framework does not apply to --source, there is no piglet/ copy",
    );
  }

  if (asked) result.preset = preset;
  return result;
}

/**
 * Runs the setup for the given command line. Shared by `npx pigletjs` and `node PigletJS/setup.mjs`.
 *
 * @param {string} packageRoot - The directory that holds `builder/` and the framework files.
 * @param {string[]} argv - The arguments after the script name.
 * @returns {Promise<void>}
 */
async function runCli(packageRoot, argv) {
  const opts = parseCli(argv);

  if (opts.help) {
    console.log(USAGE);
    process.exit(0);
  }

  if (opts.version) {
    const pkg = JSON.parse(
      fs.readFileSync(path.join(packageRoot, "package.json"), "utf8"),
    );
    console.log(pkg.version);
    process.exit(0);
  }

  if (opts.errors.length) {
    console.error(`${opts.errors.join("\n")}\n\n${USAGE}`);
    process.exit(2);
  }

  if (opts.cwd) {
    const dir = path.resolve(opts.cwd);
    if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
      console.error(`--cwd is not an existing directory: ${dir}`);
      process.exit(2);
    }
    process.chdir(dir);
  }

  if (!opts.source && !opts.preset && !process.stdin.isTTY) {
    console.error(
      `There is no terminal to ask questions in. Pass --yes or any of the options below.\n\n${USAGE}`,
    );
    process.exit(2);
  }

  let pigletDir = packageRoot;

  if (opts.source) {
    // The source layout runs the framework from ./PigletJS of the project, so the package files are copied there
    pigletDir = path.join(process.cwd(), "PigletJS");

    if (fs.existsSync(pigletDir) && pigletDir !== packageRoot) {
      const version = (dir) => {
        try {
          return JSON.parse(
            fs.readFileSync(path.join(dir, "package.json"), "utf8"),
          ).version;
        } catch {
          return undefined;
        }
      };
      if (version(pigletDir) !== version(packageRoot)) {
        console.log(
          `PigletJS/ is version ${version(pigletDir)}, this is ${version(packageRoot)}. Delete the PigletJS directory and run the setup again to update it.`,
        );
      }
    }

    if (!fs.existsSync(pigletDir) && pigletDir !== packageRoot) {
      fs.cpSync(packageRoot, pigletDir, {
        recursive: true,
        filter: (src) => isCopied(packageRoot, src),
      });
    }
  }

  const builder = await import(
    pathToFileURL(path.join(pigletDir, "builder", "index.mjs")).href
  );

  try {
    await builder.default(pigletDir, opts.source, opts.preset);
  } catch (err) {
    console.error(`Setup failed: ${err instanceof Error ? err.message : err}`);
    process.exit(1);
  }
}

export { isCopied, parseCli, runCli, USAGE };
