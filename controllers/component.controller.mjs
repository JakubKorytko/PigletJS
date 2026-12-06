import CONST from "@Piglet/misc/CONST";
import fs from "fs";
import { resolvePath, isInsideDir } from "@Piglet/utils/paths";
import { getLayoutFilePath, getPaths } from "@Piglet/libs/helpers";
import { sendBody } from "@Piglet/libs/respond";
import Parser from "@Piglet/parser/values";

/**
 * Names the build directory that holds the files of a component route.
 *
 * @param {string} url
 * @returns {string}
 */
const buildDirFor = (url) => {
  const { html, script } = CONST.customRouteSubAliases.component;
  if (url.startsWith(html)) return "builtHTML";
  if (url.startsWith(script)) return "builtScript";
  return "builtLayouts";
};

/**
 * Names the group of `Parser.componentVersions` that holds the version of a component route.
 *
 * @param {string} url
 * @returns {"html"|"script"|"layout"}
 */
const versionKindFor = (url) => {
  const { html, script } = CONST.customRouteSubAliases.component;
  if (url.startsWith(html)) return "html";
  if (url.startsWith(script)) return "script";
  return "layout";
};

export default (req, res) => {
  const { html, script, layout } = CONST.customRouteSubAliases.component;
  const { component } = CONST.customRouteAliases;
  const replaceRegex = new RegExp(
    `${html}|${script}|${layout}|${component}|/`,
    "g",
  );

  const [pathname, query] = req.url.split("?");
  const componentName = pathname.replace(replaceRegex, "");

  // A version in the URL that matches the compiled file lets the browser keep the answer for good
  const isVersioned = (kind) =>
    CONST.isProd &&
    new URLSearchParams(query).get("v") ===
      Parser.componentVersions[kind]?.[componentName];

  if (componentName === "paths") {
    const paths = getPaths();
    if (paths) {
      sendBody(req, res, paths, "application/json", {
        immutable: isVersioned("layout"),
      });
      return;
    }
  }

  let filePath;

  if (req.url.startsWith(html)) {
    filePath = resolvePath(`@/builtHTML/${componentName}.html`);
  } else if (req.url.startsWith(script)) {
    filePath = resolvePath(`@/builtScript/${componentName}.mjs`);
  } else if (req.url.startsWith(layout)) {
    filePath = getLayoutFilePath(componentName, getPaths());
  }

  if (!componentName) {
    res.writeHead(400, { "Content-Type": "text/plain" });
    res.end(CONST.consoleMessages.server.missingComponentName);
    return;
  }

  if (
    req.url.startsWith(html) &&
    componentName === "NotFound" &&
    !(filePath && fs.existsSync(filePath))
  ) {
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end(`<h1>${CONST.browser.pageNotFound}</h1>`);
    return;
  }

  if (
    !filePath ||
    !isInsideDir(resolvePath(`@/${buildDirFor(req.url)}`), filePath) ||
    !fs.existsSync(filePath)
  ) {
    res.writeHead(200, { "Content-Type": "application/javascript" });
    res.end(CONST.browser.componentNotFound);
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(200, { "Content-Type": "application/javascript" });
      res.end(CONST.browser.componentNotFound);
    } else {
      const ext = filePath.split(".").pop();
      let contentType = "text/plain";

      if (ext === "html") {
        contentType = "text/html";
      } else if (ext === "mjs" || ext === "js") {
        contentType = "application/javascript";
      }

      sendBody(req, res, data, contentType, {
        immutable: isVersioned(versionKindFor(req.url)),
      });
    }
  });
};
