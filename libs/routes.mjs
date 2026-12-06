import fs from "fs";
import path from "path";
import console from "@Piglet/utils/console";
import Parser from "@Piglet/parser/values";
import {
  componentSourceName,
  toPascalCase,
} from "@Piglet/browser/sharedHelpers";

import {
  isNotFoundPage,
  notFoundDirKey,
  notFoundRegistryName,
} from "@Piglet/parser/notfound";

const { routes, routeAliases } = Parser;

/**
 * Recursively finds all .pig.html component files in a directory.
 *
 * @param {string} dir - Directory to search for component files.
 * @param {Array} componentFiles - Array to store full paths of component files.
 */
function findComponentFiles(dir, componentFiles = []) {
  const files = fs.readdirSync(dir, { withFileTypes: true });

  for (const file of files) {
    const filePath = path.join(dir, file.name);

    if (file.isDirectory()) {
      findComponentFiles(filePath, componentFiles);
    } else if (file.name.endsWith(".pig.html")) {
      componentFiles.push(filePath);
    }
  }

  return componentFiles;
}

const routeAliasFor = (componentFile) => {
  if (isNotFoundPage(componentFile)) return notFoundRegistryName(componentFile);
  const fileBase = path.basename(componentFile, ".pig.html");
  if (fileBase !== "index") return fileBase;
  const source = componentSourceName(
    fileBase,
    path.basename(path.dirname(componentFile)),
  );
  return toPascalCase(source);
};

/**
 * Parses the HTML content and creates a route-to-component mapping.
 * It looks for component files in the 'pages' directory (and subdirectories).
 *
 * @param {string} html - HTML content to parse.
 * @param {string} pagesDir - The base directory where component files are located.
 */
export function parseRoutes(html, pagesDir) {
  const routeRegex = /<route\s+value="([^"]+)">[^<]*<(\w+) \/>[^<]*<\/route>/g;
  let match;

  // The routes of a previous parse must not outlive an edit of App.pig.html
  for (const key of Object.keys(routes)) delete routes[key];
  for (const key of Object.keys(routeAliases)) delete routeAliases[key];

  const componentFiles = findComponentFiles(pagesDir);

  while ((match = routeRegex.exec(html)) !== null) {
    const pathValue = match[1];
    const componentName = match[2];

    const wanted = componentName.toLowerCase();
    const namedFiles = componentFiles.filter((file) => {
      const fileBase = path.basename(file, ".pig.html");
      if (fileBase === "index") return false;
      return fileBase.toLowerCase() === wanted;
    });
    const rootNotFound = namedFiles.find(
      (file) => isNotFoundPage(file) && notFoundDirKey(file) === "",
    );
    const componentFile =
      (rootNotFound ?? namedFiles[0]) ||
      componentFiles.find((file) => {
        const fileBase = path.basename(file, ".pig.html");
        if (fileBase !== "index") return false;
        const source = componentSourceName(
          fileBase,
          path.basename(path.dirname(file)),
        );
        return toPascalCase(source).toLowerCase() === wanted;
      });

    if (componentFile) {
      routes[pathValue] = componentFile;
      routeAliases[pathValue] = routeAliasFor(componentFile);
    } else {
      console.msg("components.notFound", componentName);
    }
  }

  const routed = new Set(Object.values(routes));
  for (const file of componentFiles) {
    const isLayout = path.basename(file) === "Layout.pig.html";
    if (routed.has(file) || isLayout || isNotFoundPage(file)) continue;
    console.msg("components.pageWithoutRoute", file);
  }
}

export { routes, routeAliases };
