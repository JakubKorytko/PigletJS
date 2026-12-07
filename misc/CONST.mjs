// noinspection JSUnusedGlobalSymbols

import path from "path";
import { fileURLToPath } from "url";
import BROWSER_CONST from "../browser/CONST.mjs";
import { componentSourceName } from "../browser/sharedHelpers.mjs";
import { packageRunner } from "../libs/runtime.mjs";

const rootDirArg = process.argv.find((value) => value.startsWith("--rootDir="));

const rootDir = rootDirArg
  ? fileURLToPath(rootDirArg.replace("--rootDir=", ""))
  : process.cwd();

const isProd = process.env.NODE_ENV === "production";

// Directory name of the framework in the project: the one this file lives in
const frameworkDir = path.basename(path.resolve(import.meta.dirname, ".."));

// Directory the setup builds the minified framework copy into
const builtDir = "piglet";

const PORT = (isProd && Number(process.env.PORT)) || 2137;

// Components bring their own <style> blocks, so styles may be inline. Scripts must come from the same origin.
const defaultContentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

// The CSP variable replaces the policy, "off" sends none. Development mode sends none.
const contentSecurityPolicy =
  !isProd || process.env.CSP === "off"
    ? null
    : process.env.CSP || defaultContentSecurityPolicy;

// noinspection HttpUrlsUsage
export default {
  PORT,
  // Address of the dev server when `HOST` is not set
  devHost: "127.0.0.1",
  isProd,
  contentSecurityPolicy,
  frameworkDir,
  builtDir,
  directories: {
    "@": rootDir,
    components: path.resolve(rootDir, "src", "components"),
    builtScript: path.resolve(rootDir, "build", "script"),
    builtHTML: path.resolve(rootDir, "build", "html"),
    builtLayouts: path.resolve(rootDir, "build", "layouts"),
    builtModules: path.resolve(rootDir, "build", "modules"),
    builtPublic: path.resolve(rootDir, "build", "public"),
    pages: path.resolve(rootDir, "src", "pages"),
    public: path.resolve(rootDir, "src", "public"),
    browser: path.resolve(rootDir, frameworkDir, "browser"),
  },
  voidTags: [
    "area",
    "base",
    "br",
    "col",
    "embed",
    "hr",
    "img",
    "input",
    "link",
    "meta",
    "source",
    "track",
    "wbr",
  ],
  mimeTypes: {
    ".html": "text/html",
    ".js": "text/javascript",
    ".css": "text/css",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
    ".json": "application/json",
    ".txt": "text/plain",
    ".mjs": "text/javascript",
    ".map": "application/json",
    ".xml": "application/xml",
    ".webmanifest": "application/manifest+json",
    ".webp": "image/webp",
    ".avif": "image/avif",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
    ".ttf": "font/ttf",
    ".otf": "font/otf",
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".mp3": "audio/mpeg",
    ".wav": "audio/wav",
    ".wasm": "application/wasm",
    ".pdf": "application/pdf",
  },
  customRouteAliases: {
    component: "/component",
    piglet: "/Piglet",
    module: "/modules",
    api: "/api",
    public: "/public",
  },
  customRouteSubAliases: {
    component: {
      html: "/component/html",
      script: "/component/script",
      layout: "/component/layout",
    },
  },
  routes: ["component", "page", "file", "piglet", "module", "api"],
  consoleMessages: {
    server: {
      shuttingDown: "\n👋 Shutting down the server...",
      restarting: "\n🔁 Restarting server...",
      restarted: "\n🔁 Server restarted",
      running: (port) =>
        `\n🚀 Server running at http://piglet.js:${port} if host exists and on http://localhost:${port}`,
      runningProduction: (port) =>
        `Production server running at http://localhost:${port}`,
      pressReload: '🔁 Press "r" to reload components.',
      pressRestart: '🔁 Press "s" to restart server.\n',
      initError: (err) => ["❌ Error during server initialization:", err],
      missingComponentName: "❌ Component name is missing",
      controllerError: (err) => err,
      noBuild:
        "No build found, compiling components on start. Run 'node pig.mjs build' to build ahead of time.",
    },
    build: {
      started: "Building the app...",
      done: (dir) => `Build finished: ${dir}`,
      failed: (count) => `Build failed, ${count} file(s) with errors.`,
    },
    consoleMsg: {
      invalidMessageType: (path) =>
        `⚠️ Message at "${path}" is neither a string nor a function.`,
      missingMessage: (path) => `⚠️ Message path "${path}" not found.`,
      invalidPath: "⚠️ No valid path provided.",
      evaluatingError: (path) =>
        `⚠️ Error while evaluating message function at "${path}"`,
    },
    components: {
      reloading: "\n🔁 Reloading all components...",
      regenerated: "✅ Components have been successfully regenerated.",
      regeneratingError: "❌ Error while regenerating components:",
      singleWordName: (name, filePath) =>
        `⚠️ Component name "${name}" (${filePath}) is one word. The browser accepts only custom element names with a hyphen, so it will not load. Use two words, for example "${name}Box".`,
      nameCollision: (name, filePath, otherPath) =>
        `⚠️ Component "${name}" (${filePath}) has the same name as ${otherPath}, apart from letter case. They write the same build files, so one of them will be lost. Rename one.`,
      missingContent: (filePath) =>
        `❌ Missing <content> tag in file: ${filePath}`,
      generated: (outputPath) => `✅ Component generated: ${outputPath}`,
      generatingFrom: (fileName) =>
        `⏳ Generating component from file: ${fileName}`,
      processingError: (err) => ["❌ Error while processing components:", err],
      outputGenerationError: (err) => [
        "❌ Error generating component, wrong number of arguments were passed to the output method",
        err,
      ],
      generationError: (filePath, err) => [
        `❌ Error generating component from file: ${filePath}`,
        err,
      ],
      watchingForChanges: (path) =>
        `👀 Watching for changes in directory: ${path}`,
      directoryDoNotExist: (path) => `Directory ${path} does not exist`,
      generatingError: (err) => ["❌ Error while generating component:", err],
      changed: (filename) => `✅ File changed: ${filename}`,
      removed: (filename) => `✅ File removed: ${filename}`,
      notFound: (componentName) =>
        `Component file for "${componentName}" not found.`,
      pageWithoutRoute: (filePath) =>
        `⚠️ ${filePath} is in the pages directory but App.pig.html has no route for it, so it is never shown.`,
      fullReloadTriggered: "✅ Sent full reload to socket clients",
    },
    pages: {
      failedToLoad: (pageName, err) => [
        `❌ Failed to load page: ${pageName}`,
        err,
      ],
      htmlGeneratingError: (err) => [
        `❌ Error generating HTML: ${err.message}`,
        err,
      ],
    },
    hosts: {
      addedToHosts: "✅ Added piglet.js to hosts!",
      failedToAddHost:
        "❌ Failed to write to hosts file. Try running with elevated permissions.\n",
      hostExists: "✔️ Hosts entry already exists.",
      couldntReadHostFile: (message) => [
        "❌ Could not read hosts file:",
        message,
      ],
      unsupportedOS: (platform) => ["❌ Unsupported OS:", platform],
      doYouWantToAdd:
        "🔧 Do you want to add piglet.js to your hosts file? (Requires admin privileges)",
      adding: "➕ Adding piglet.js to your hosts...",
    },
    template: {
      doYouWantExtension:
        "🧩 Do you want to include the browser extension for development tools?",
      copyExtension: "🧩 Copying browser extension...",
      skipExtension:
        "⚠️ Skipping browser extension: 'extension/' already exists.",
      copiedFile: (fileName) => `✅ Copied: ${fileName}`,
      skipExistingFile: (fileName) => `⚠️ Skipping existing file: ${fileName}`,
      createdFolder: (folder) => `📁 Created: ${folder}`,
      existsFolder: (folder) => `📁 Exists: ${folder}`,
      applyingTemplate: (template) => `🛠  Applying "${template}" template...`,
      skipTemplate: "⚠️ Skipping template initialization.",
      templatesRemoved: "🗑️ Removed 'Piglet/templates' directory.",
      templatesDoNotExists: "⚠️ 'Piglet/templates' directory does not exist.",
      extensionRemoved: "🗑️ Removed 'Piglet/extension' directory.",
      extensionDoNotExists: "⚠️ 'Piglet/extension' directory does not exist.",
      errorRemoving: (err) => ["❌ Error removing directories:", err],
      whichTemplate: "Which template do you want to use?\n",
      structureOnly: "🧱 Structure only (minimal setup)",
      exampleApp: "⭐ Full example (structure + sample app)",
      initialize: "📦 Do you want to initialize the project with a template?",
    },
    builder: {
      noPigletFolder: "❌ PigletJS folder not found.",
      skippingExistingFile: (file) =>
        `⚠️ File ${file} already exists - skipping.`,
      copiedFile: (file) => `✅ Copied ${file}`,
      promptExtras:
        "Do you want to copy additional files? (README, jsconfig, IDE config, .gitignore) (y/n): ",
      copiedProfile: (file) => `✅ Copied ${file}`,
      profileExists: (file) => `⚠️ File ${file} already exists - skipping.`,
      start: "🔧 Running build script...\n",
      errorParsingDescription: (err) => ["❌ Error parsing description:", err],
      errorReadingFile: (err) => ["❌ Error reading file:", err],
    },
    webTypes: {
      failedToLoad: (path, err) => [`❌ Failed to load ${path}:`, err.message],
      added: (addedCount) =>
        `✅ Added ${addedCount} custom element(s) into web-types.json`,
      failedToWrite: (path, err) => [
        `❌ Failed to write ${path}:`,
        err.message,
      ],
    },
    watcher: {
      errorInRunWatcher: (error) => ["❌ Error in runWatcher:", error],
      errorInCreateSubprocess: (error) => [
        "❌ Error in createSubprocess:",
        error,
      ],
      entryFileNotFound: (path) => ["❌ Entry file not found:", path],
      pleaseCreateEntryFile: (path) => [
        "💡 Please create '@/server/index.mjs' before running the process.\n",
        path,
      ],
    },
  },
  browser: BROWSER_CONST,
  productionExclude: {
    dirs: new Set([
      "@types",
      "bin",
      "docs",
      "extension",
      "ide",
      "node_modules",
      "scripts",
      "templates",
      "test",
    ]),
    files: new Set([
      "CODE_OF_CONDUCT.md",
      "CONTRIBUTING.md",
      "SECURITY.md",
      "eslint.config.mjs",
      "jsconfig.json",
      "LICENSE",
      "package.json",
      "package-lock.json",
      "README.md",
      "tsconfig.json",
      "typedoc.config.js",
      "web-types.json",
      "pig.mjs",
      "setup.mjs",
    ]),
  },
  defaultWebType: (fileName) => ({
    name: componentSourceName(
      path.basename(fileName, ".pig.html"),
      path.basename(path.dirname(fileName)),
    ),
    description: "No description found",
    // Relative to the web-types.json in the project root, so IDEs can open the component file
    source: {
      file: path.relative(process.cwd(), fileName).split(path.sep).join("/"),
      offset: 0,
    },
    attributes: [
      {
        name: "fragment",
        description:
          "Indicates that the component should be rendered as a fragment.",
        value: {
          type: "boolean",
        },
        default: "false",
      },
    ],
  }),
  wizardSteps: [
    {
      type: "multi",
      name: "files",
      prompt:
        "Select config files to copy (not required for app to run, git/IDE related):",
      options: [
        {
          label: "jsconfig.json",
          description:
            "If skipped, consider adding @Piglet/* -> ./piglet/* path to your ts/jsconfig",
          checked: true,
        },
        {
          label: "package.json",
          description:
            'Can be skipped, the only important thing is setting "web-types" to "./web-types.json" in your package.json',
          checked: true,
        },
        {
          label: ".gitignore",
          description:
            'Can be skipped if "build" is already in your .gitignore',
          checked: true,
        },
      ],
    },
    {
      type: "single",
      name: "template",
      prompt: "Which template do you want to use?:",
      options: [
        "Showcase example app",
        "Directories structure only",
        "No template at all",
      ],
    },
    {
      type: "multi",
      name: "additional",
      prompt: "Additional options:",
      options: [
        {
          label: "Add dev, start and build scripts to package.json",
          description:
            "Scripts you already have are kept",
          checked: true,
        },
        {
          label: "Add piglet/ to .gitignore",
          description:
            `Pick it if you do not commit the framework copy and install it on deploy with ${packageRunner()} pigletjs --template=none --files=none`,
        },
        {
          label: "Copy extension to project root",
          description:
            "When added to your browser, it allows inspecting components tree & state + changing the state in real time",
        },
        {
          label: "Add piglet.js to hosts file",
          description:
            "Allows you to access the website using http://piglet.js:PORT instead of localhost (requires admin privileges)",
        },
      ],
    },
  ],
  consoleCodes: {
    colorReset: "\x1b[0m",
    colors: {
      blue: "\x1b[34m",
      green: "\x1b[32m",
      yellow: "\x1b[33m",
      gray: "\x1b[90m",
      bold: "\x1b[1m",
      orange: "\x1b[38;5;208m",
      black: "\x1b[30m",
      cyan: "\x1b[36m",
      magenta: "\x1b[35m",
      red: "\x1b[31m",
      white: "\x1b[37m",
    },
    bgColors: {
      orange: "\x1b[48;5;208m",
      green: "\x1b[48;5;34m",
      inverse: "\x1b[7m",
    },
    hideCursor: "\x1B[?25l",
    showCursor: "\x1B[?25h",
    clearScreen: "\x1Bc",
    ctrlC: "\u0003",
    esc: "\u001B",
    arrowUp: "\u001B\u005B\u0041",
    arrowDown: "\u001B\u005B\u0042",
    arrowRight: "\u001B\u005B\u0043",
    arrowLeft: "\u001B\u005B\u0044",
  },
  wizardFilesToCopy: {
    built: [
      { src: "pig.mjs" },
      { src: path.join("builder", "app_gitignore"), target: ".gitignore" },
      {
        src: path.join("builder", "app_package.json"),
        target: "package.json",
      },
      {
        src: path.join("builder", "app_jsconfig.json"),
        target: "jsconfig.json",
      },
    ],
    source: [
      { src: "README.md" },
      { src: path.join("builder", "app_gitignore"), target: ".gitignore" },
      {
        src: path.join("builder", "app_package.source.json"),
        target: "package.json",
      },
      { src: "pig.mjs" },
      {
        src: path.join("builder", "app_jsconfig.json"),
        target: "jsconfig.json",
      },
    ],
  },
  parserRegex: function () {
    return new RegExp(/@Parser\s+(?<name>[a-zA-Z_$][0-9a-zA-Z_$]+)(.*);/g);
  },
};
