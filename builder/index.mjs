/** @import {Logger} from "./stackedLogger.mjs" */

import fsp from "fs/promises";
import path from "path";
import fs from "fs";
import { spawn } from "child_process";
import CONST from "../misc/CONST.mjs";
import console from "../utils/console.mjs";
import { minifyJS } from "../utils/minify.mjs";
import runSetup from "./wizard.mjs";
import { createStackedLogger } from "./stackedLogger.mjs";
import { withIgnoreRule, withMissingScripts } from "./projectFiles.mjs";
import {
  packageRunner,
  scriptsForRuntime,
  startCommand,
} from "../libs/runtime.mjs";
import { writeMarker } from "../libs/installCheck.mjs";

const CURRENT_DIR = process.cwd();

/**
 * Minifies all MJS files in the given directory.
 *
 * @param {string} dir - The directory to minify.
 * @param {Logger['log']} logger - Optional logger function to log messages.
 * @returns {Promise<void>}
 */
async function minifyMjsFiles(dir, logger) {
  const entries = await fsp.readdir(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      await minifyMjsFiles(fullPath, logger);
    } else if (entry.isFile() && entry.name.endsWith(".mjs")) {
      const content = await fsp.readFile(fullPath, "utf-8");
      const minified = minifyJS(content);
      await fsp.writeFile(fullPath, minified, "utf-8");
      logger("minify", entry.name);
    }
  }
}

/**
 * Checks if a file exists at the given path.
 *
 * @param {string} filepath The path to the file to check.
 * @returns {Promise<boolean>} A promise that resolves to `true` if the file exists, `false` otherwise.
 */
async function fileExists(filepath) {
  try {
    await fsp.access(filepath, fs.constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

/**
 * Recursively copies all files and directories from a source directory to a destination directory,
 * excluding specified paths.
 *
 * @param {string} srcDir - The source directory to copy from.
 * @param {string} destDir - The destination directory to copy to.
 * @param {string[]} [excludedPaths=[]] - Array of paths to exclude.
 * @param {Logger['log']} [logger] - Optional logger function to log messages.
 * @returns {Promise<void>}
 */
async function copyRecursive(srcDir, destDir, excludedPaths = [], logger) {
  await fsp.mkdir(destDir, { recursive: true });
  const entries = await fsp.readdir(srcDir, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);

    if (
      // Dot entries are tooling of a framework checkout
      entry.name.startsWith(".") ||
      excludedPaths.some((excluded) => srcPath.includes(excluded)) ||
      CONST.productionExclude.dirs.has(entry.name) ||
      CONST.productionExclude.files.has(entry.name)
    ) {
      continue;
    }

    if (entry.isDirectory()) {
      await copyRecursive(srcPath, destPath, excludedPaths, logger);
    } else {
      await fsp.copyFile(srcPath, destPath);
      logger("copy", entry.name);
    }
  }
}

/**
 * Prepares the production build by removing the output directory, copying the project root,
 * minifying MJS files, removing production side-effects, and logging a message.
 *
 * @param {string} pigletPath - The PigletJS directory path.
 * @param {string} targetDir - The target directory where the production build will be created.
 * @param {Logger['log']} logger - Optional logger function to log messages.
 */
async function prepareProd(pigletPath, targetDir, logger) {
  const outputDir = path.join(targetDir, CONST.builtDir);

  await fsp.rm(outputDir, { recursive: true, force: true });
  await copyRecursive(
    pigletPath,
    outputDir,
    [
      path.join("builder", "wizard.mjs"),
      path.join("builder", "index.mjs"),
      path.join("builder", "app_jsconfig.json"),
      path.join("builder", "app_package.json"),
      path.join("builder", "app_package.source.json"),
      path.join("builder", "app_gitignore"),
      path.join("builder", "projectFiles.mjs"),
      path.join("builder", "host.mjs"),
    ],
    logger,
  );
  await minifyMjsFiles(outputDir, logger);

  const { version } = JSON.parse(
    await fsp.readFile(path.join(pigletPath, "package.json"), "utf8"),
  );
  writeMarker(outputDir, version);
}

/**
 * Copies a file from `src` to `dest` if the destination does not already exist.
 *
 * @param {string} src The source file path.
 * @param {string} dest The destination file path.
 * @param {Logger['log']} logger Optional logger function to log messages.
 * @param {(text: string) => string} [edit] Changes the text on the way.
 * @returns {Promise<void>} A promise that resolves when the file is copied, or skips if the file exists.
 */
async function copyFileSafe(src, dest, logger, edit) {
  const exists = await fileExists(dest);
  if (exists) {
    logger("skip", path.basename(dest));
    return;
  }
  if (edit) {
    await fsp.writeFile(dest, edit(await fsp.readFile(src, "utf8")));
  } else {
    await fsp.copyFile(src, dest);
  }
  logger("copy", path.basename(dest));
}

/**
 * Writes the package.json of the project from the template. When the project already has one, only the
 * scripts of the template that are missing are added to it.
 *
 * @param {string} src The template path.
 * @param {string} dest The package.json path of the project.
 * @param {boolean} withScripts Whether the dev, start and build scripts are wanted.
 * @param {Logger['log']} logger Optional logger function to log messages.
 * @returns {Promise<void>}
 */
async function setupPackageJson(src, dest, withScripts, logger) {
  const template = JSON.parse(await fsp.readFile(src, "utf8"));
  template.scripts = scriptsForRuntime(template.scripts ?? {});

  if (!(await fileExists(dest))) {
    if (!withScripts) delete template.scripts;
    await fsp.writeFile(dest, JSON.stringify(template, null, 2) + "\n");
    logger("copy", "package.json");
    return;
  }

  let updated = null;
  if (withScripts) {
    try {
      updated = withMissingScripts(
        await fsp.readFile(dest, "utf8"),
        template.scripts,
      );
    } catch {
      // A package.json that is not valid JSON is left for the user to fix
    }
  }

  if (updated === null) {
    logger("skip", "package.json");
    return;
  }

  await fsp.writeFile(dest, updated);
  logger("copy", "package.json (scripts added)");
}

/**
 * Adds a rule to the .gitignore of the project, creating the file when it is missing.
 *
 * @param {string} dest The .gitignore path of the project.
 * @param {string} rule The rule to add.
 * @param {Logger['log']} logger Optional logger function to log messages.
 * @returns {Promise<void>}
 */
async function ensureIgnoreRule(dest, rule, logger) {
  const current = (await fileExists(dest))
    ? await fsp.readFile(dest, "utf8")
    : "";
  const updated = withIgnoreRule(current, rule);

  if (updated === null) {
    logger("skip", `.gitignore (${rule} is ignored)`);
    return;
  }

  await fsp.writeFile(dest, updated);
  logger("copy", `.gitignore (${rule} added)`);
}

/**
 * Recursively copies all files and folders from a template directory to a target directory,
 * skipping files that already exist.
 *
 * @param {string} pigletDir - Source directory containing the template files.
 * @param {string} targetDir - Target directory to copy files to.
 * @param {Logger['log']} logger - Optional logger function to log messages.
 * @returns {Promise<void>}
 */
async function copyTemplateFiles(pigletDir, targetDir, logger) {
  const entries = await fsp.readdir(pigletDir, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(pigletDir, entry.name);
    const destPath = path.join(targetDir, entry.name);

    const exists = fs.existsSync(destPath);
    if (exists) {
      logger("skip", entry.name);
      continue;
    }

    if (entry.isDirectory()) {
      await fsp.mkdir(destPath, { recursive: true });
      await copyTemplateFiles(srcPath, destPath, logger);
    } else {
      await fsp.copyFile(srcPath, destPath);
      logger("copy", entry.name);
    }
  }
}

/**
 * Optionally applies a selected project template and sets up directory structure.
 *
 * @param {string} pigletDir - The PigletJS directory containing the templates.
 * @param {string} targetDir - The target directory where the template should be applied.
 * @param {string} template - The template to apply (e.g., "exampleApp" or "structureOnly").
 * @param {Logger['log']} logger - Optional logger function to log messages.
 * @returns {Promise<void>}
 */
async function maybeUseTemplate(pigletDir, targetDir, template, logger) {
  if (template === "none") return;

  const templatePath = path.join(pigletDir, "templates", template);

  await copyTemplateFiles(templatePath, targetDir, logger);

  if (template !== "structureOnly") return;

  const foldersToCreate = [
    "src/components",
    "src/modules",
    "src/public",
    "server/api",
  ];

  for (const folder of foldersToCreate) {
    const fullPath = path.join(targetDir, folder);
    if (!fs.existsSync(fullPath)) {
      await fsp.mkdir(fullPath, { recursive: true });
      logger("copy", folder);
    } else {
      logger("skip", folder);
    }
  }
}

/**
 * Optionally copies a browser extension template if user confirms.
 * @param {string} pigletDir - The PigletJS directory containing the extension.
 * @param {string} targetDir - The target directory where the extension should be copied.
 * @param {Logger['log']} logger - Optional logger function to log messages.
 * @returns {Promise<void>}
 */
async function maybeCopyExtension(pigletDir, targetDir, logger) {
  const extensionSrc = path.join(pigletDir, "extension");
  const extensionDest = path.join(targetDir, "extension");

  if (fs.existsSync(extensionDest)) {
    logger("skip", "extension");
  } else {
    await fsp.mkdir(extensionDest, { recursive: true });
    await copyTemplateFiles(extensionSrc, extensionDest, logger);
  }
}

/**
 * Runs a script to add the dev host to the system and starts the application.
 *
 * @param {string} dirname - The working directory in which to run the script.
 * @returns {Promise<void>} Resolves when the script completes successfully.
 */
function runAddHostAndStartApp(dirname) {
  return new Promise((resolve, reject) => {
    console.log("");
    console.msg("hosts.adding");

    const child = spawn(
      process.execPath,
      [path.join(dirname, "builder", "host.mjs")],
      {
        cwd: dirname,
        stdio: "inherit",
      },
    );

    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`The hosts file was not changed (exit code ${code})`));
      }
    });

    child.on("error", (err) => {
      reject(err);
    });
  });
}

/**
 * Starts the Piglet app setup process, optionally clearing templates,
 * applying a template, copying extension files, and setting up host entries.
 *
 * @param {string} dirname - Project root directory.
 * @param {boolean} fromSource - Keep the framework source in the project instead of a minified copy.
 * @param {import("./cli.mjs").SetupPreset | null} [preset] - Answers that replace the questions.
 * @returns {Promise<void>}
 */
async function start(dirname, fromSource, preset = null) {
  if (!fromSource) {
    const setup = await runSetup(preset);

    if (setup.aborted === true) {
      console.log("Setup cancelled.");
      process.exit(130);
    }

    const {
      host,
      extension,
      files,
      scripts,
      ignoreFramework,
      preLog,
      template,
    } = setup;

    const logger = createStackedLogger({ preLog });

    logger.create("copy", "Copied files");
    logger.create("skip", "Skipped files (existing)");
    logger.create("minify", "Minified files");

    for (const file of CONST.wizardFilesToCopy.built) {
      const src = path.join(dirname, file.src);
      const dest = path.join(CURRENT_DIR, file.target ?? file.src);

      if (
        (files && files.includes(file.target ?? file.src)) ||
        file.src === "pig.mjs"
      ) {
        if (file.target === "package.json") {
          await setupPackageJson(src, dest, scripts, logger.log);
        } else {
          await copyFileSafe(src, dest, logger.log);
        }
      }
    }

    if (ignoreFramework) {
      await ensureIgnoreRule(
        path.join(CURRENT_DIR, ".gitignore"),
        "/piglet/",
        logger.log,
      );
    }

    await maybeUseTemplate(dirname, CURRENT_DIR, template, logger.log);
    if (extension) await maybeCopyExtension(dirname, CURRENT_DIR, logger.log);

    await prepareProd(dirname, CURRENT_DIR, logger.log);

    if (host) await runAddHostAndStartApp(dirname);

    logger.stop();

    console.log(
      CONST.consoleCodes.colors.orange +
        `\nRun '${startCommand(scripts)}' to start the app!\n` +
        CONST.consoleCodes.colorReset,
    );

    if (ignoreFramework) {
      const { version } = JSON.parse(
        fs.readFileSync(path.join(dirname, "package.json"), "utf8"),
      );
      console.log(
        `piglet/ is in .gitignore. After a clone, or on deploy, install it with: ${packageRunner()} pigletjs@${version} --template=none --files=none\n`,
      );
    }

    process.exit(0);
  } else {
    const logger = createStackedLogger();

    logger.create("copy", "Copied files");
    logger.create("skip", "Skipped files (existing)");

    for (const file of CONST.wizardFilesToCopy.source) {
      const src = path.join(dirname, file.src);
      const dest = path.join(CURRENT_DIR, file.target ?? file.src);

      if (file.target === "package.json") {
        await setupPackageJson(src, dest, preset?.scripts ?? true, logger.log);
      } else if (file.target === "jsconfig.json") {
        // The template points at the built copy, the source layout keeps the framework elsewhere
        await copyFileSafe(src, dest, logger.log, (text) =>
          text.replace("./piglet/", `./${CONST.frameworkDir}/`),
        );
      } else {
        await copyFileSafe(src, dest, logger.log);
      }
    }

    await maybeUseTemplate(
      dirname,
      CURRENT_DIR,
      preset?.template ?? "exampleApp",
      logger.log,
    );

    logger.stop();
  }
}

// noinspection JSUnusedGlobalSymbols
export default start;
