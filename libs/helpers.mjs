/** @import {CustomServer, PigletRequest, ServerResponse} from "@Piglet/libs/server.mjs"; */

import CONST from "@Piglet/misc/CONST";
import fs from "fs";
import path from "path";
import { processAllComponents } from "@Piglet/parser/component";
import { loadBuild } from "@Piglet/libs/build";
import { computeComponentVersions } from "@Piglet/libs/version";
import { watchDirectory } from "@Piglet/watcher/methods";
import { routes } from "@Piglet/libs/routes";
import { mergeWebTypes } from "@Piglet/builder/webTypes";
import console from "@Piglet/utils/console";
import {
  extractComponentTagsFromString,
  toKebabCase,
  toPascalCase,
  componentSourceName,
} from "@Piglet/browser/sharedHelpers";
import { resolvePath, normalizeRequestPath } from "@Piglet/utils/paths";
import Parser from "@Piglet/parser/values";
import { startServerInfo } from "@Piglet/builder/serverInfo";
import { isAllowedHost, devListenHost } from "@Piglet/libs/hostGuard";
import { isSameSiteWrite } from "@Piglet/libs/originGuard";

/**
 * Symbolic representation of route names defined in the application.
 * Used to safely identify routes without name collisions.
 *
 * @type {Record<string, symbol>}
 */
const routeNames = CONST.routes.reduce((acc, route) => {
  acc[route] = Symbol(route);
  return acc;
}, {});

/**
 * Determines the route type based on the incoming HTTP request.
 *
 * @param {import("http").IncomingMessage} req - The HTTP request object.
 * @returns {symbol} One of the symbols from `routeNames` representing the route type.
 */
const getRouteFromRequest = (req) => {
  const path = req.url.split("?")[0];

  const startsWithExact = (prefix) =>
    path === prefix || path.startsWith(prefix + "/");

  if (startsWithExact(CONST.customRouteAliases.api)) return routeNames.api;
  if (startsWithExact(CONST.customRouteAliases.module))
    return routeNames.module;
  if (startsWithExact(CONST.customRouteAliases.component))
    return routeNames.component;
  if (startsWithExact(CONST.customRouteAliases.piglet))
    return routeNames.piglet;

  // The routes of a build are known up front, the source files may not even be there
  const page = routes[path];
  if (page && (CONST.isProd || fs.existsSync(page))) return routeNames.page;
  return routeNames.file;
};

/**
 * Converts CSS selectors written in PascalCase to snake-case.
 *
 * @param {string} cssText - The CSS text containing selectors to be converted.
 * @returns {string} - The CSS text with PascalCase selectors converted to snake-case.
 */
function convertSelectorsPascalToSnake(cssText) {
  return cssText.replace(/([^{]+){/g, (match, group) => {
    // The group also holds the declarations of the previous rule, only the text after them is a selector
    const start = Math.max(group.lastIndexOf("}"), group.lastIndexOf(";")) + 1;
    const selectorGroup = group.slice(start);
    const converted = selectorGroup.replace(
      /(?<![#.:\-\w])([A-Z][a-z0-9]+(?:[A-Z][a-z0-9]+)*)(?![\w-])/g,
      (_, name) => {
        return name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
      },
    );
    return group.slice(0, start) + converted + "{";
  });
}

/**
 * Runs the component watcher. It compiles all components,
 * merges web types, and watches for file system changes.
 * In production it loads the build, or compiles the components when there is none. There is nothing to watch.
 *
 * Also handles restart logs and error reporting.
 *
 * @returns {Promise<void>}
 */
async function runWatcher() {
  if (CONST.isProd) {
    try {
      if (!(await loadBuild())) {
        console.msg("server.noBuild");
        await processAllComponents();
      }
      Parser.componentVersions = computeComponentVersions();
      console.msg("server.runningProduction", CONST.PORT);
    } catch (err) {
      // A server without its routes would only answer 404, so it must not start
      console.msg("server.initError", err);
      process.exit(1);
    }
    return;
  }

  startServerInfo();
  if ([...process.argv].includes("--restart")) {
    console.msg("server.restarted");
  } else {
    console.msg("server.running", CONST.PORT);
  }
  console.msg("server.pressReload");
  console.msg("server.pressRestart");

  try {
    const descriptions = await processAllComponents();
    await mergeWebTypes(descriptions);
    watchDirectory();
  } catch (err) {
    console.msg("server.initError", err);
  }
}

const listenInProduction = (target, args) => {
  const host = process.env.HOST;
  const isPort = /^\d+$/.test(String(args[0]));
  if (host && isPort && typeof args[1] !== "string") args.splice(1, 0, host);
  target.listen(...args);
  closeOnSignal(target);
};

const listenInDev = (target, args) => {
  const isPort = /^\d+$/.test(String(args[0]));
  if (isPort && typeof args[1] !== "string") args.splice(1, 0, devListenHost());
  target.listen(...args);
};

/**
 * Proxy handler that dynamically routes requests
 * to the appropriate handler based on custom route symbols.
 */
const proxyHandler = {
  customRoutes: {},

  set(target, prop, value, receiver) {
    if (Object.values(routeNames).includes(prop)) {
      const newValue = { ...this.customRoutes, [prop]: value };
      this.customRoutes = newValue;
      return Reflect.set(target, "customRoutes", newValue, receiver);
    } else {
      return Reflect.set(target, prop, value, receiver);
    }
  },

  get(target, prop, receiver) {
    if (prop === "listen") {
      return (...args) => {
        runWatcher()
          .then(() => {
            if (!CONST.isProd) return listenInDev(target, args);
            listenInProduction(target, args);
          })
          .catch((err) => {
            console.msg("watcher.errorInRunWatcher", err);
          });
      };
    }
    if (Object.values(routeNames).includes(prop)) {
      return this.customRoutes[prop];
    } else {
      return Reflect.get(target, prop, receiver);
    }
  },
};

/**
 * Stops accepting connections on SIGTERM and SIGINT, lets running requests finish, then exits.
 *
 * @param {import("http").Server} server
 * @returns {void}
 */
const closeOnSignal = (server) => {
  let closing = false;
  const close = () => {
    // A second signal ends the process at once
    if (closing) process.exit(1);
    closing = true;
    server.close(() => process.exit(0));
    // A keep-alive socket becomes idle only after its last response, so idle sockets are closed repeatedly
    setInterval(() => server.closeIdleConnections(), 250).unref();
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on("SIGTERM", close);
  process.on("SIGINT", close);
};

/**
 * @type {(req: import("http").IncomingMessage) => req is typeof req & { socket: { server: { customRoutes: Record<symbol, Function> } } }}
 */
const isRequestFromServer = (req) => {
  if ("server" in req.socket) {
    /** @type {object} */
    const server = req.socket.server;
    if ("customRoutes" in server) {
      return true;
    }
  }
  return false;
};

/**
 * Determines the type of component based on its route name.
 *
 * @param {string} routeName - The route name to analyze.
 * @returns {string} - The type of the component, which can be "HTML", "Script", "Layout", "Component", or "Unknown".
 */
function determineComponentType(routeName) {
  const { html, script, layout } = CONST.customRouteSubAliases.component;
  const { component } = CONST.customRouteAliases;
  if (routeName.startsWith(html)) return "HTML";
  if (routeName.startsWith(script)) return "Script";
  if (routeName.startsWith(layout)) return "Layout";
  if (routeName.startsWith(component)) return "Component";
  return "Unknown";
}

/**
 * Transforms a route name and HTTP request into a readable request object.
 * The transformation includes determining the type of the route, extracting parameters,
 * and cleaning up the route value for specific types like "Component" and "Page".
 *
 * @param {unique symbol} routeName - The symbolic representation of the route name.
 * @param {PigletRequest} req - The HTTP request object.
 * @returns {PigletRequest["pigDescription"] | undefined} - A readable request object containing the type, value, and parameters,
 * or `undefined` if the route type is "Piglet".
 */
const transformIntoReadableRequest = (routeName, req) => {
  let type =
    routeName.description.charAt(0).toUpperCase() +
    routeName.description.slice(1);

  if (type === "Piglet") return undefined;

  const url = new URL(req.url, "fake:/");
  const paramsDict = Object.fromEntries(url.searchParams.entries());
  delete paramsDict["noCache"];
  let value = req.url.split("?")[0];

  // Middleware gets the path the controller works on, so a variant of it cannot slip past
  if (type === "Api" || type === "File" || type === "Module") {
    value = normalizeRequestPath(req.url) ?? value;
  }

  if (type === "Component") {
    const { html, script, layout } = CONST.customRouteSubAliases.component;
    const { component } = CONST.customRouteAliases;
    const replaceRegex = new RegExp(
      `${html}|${script}|${layout}|${component}|/`,
      "g",
    );
    const componentType = determineComponentType(value);

    value = value.replace(replaceRegex, "");
    type = `Component:${componentType}`;
  }

  if (type === "Page") {
    value = Parser.routeAliases[value] || value;
    type = "Page";
  }

  return {
    type,
    value,
    params: paramsDict,
  };
};

/**
 * Gives an api path the letter case of its controller directory, as a case insensitive file system accepts any.
 *
 * @param {string} value - The normalized api path.
 * @returns {Promise<string>}
 */
const withRealCase = async (value) => {
  const realpath = (target) =>
    new Promise((resolve, reject) =>
      fs.realpath.native(target, (err, real) =>
        err ? reject(err) : resolve(real),
      ),
    );
  try {
    const apiDir = resolvePath("@/server/api");
    const subPath = value.slice(CONST.customRouteAliases.api.length);
    const real = await realpath(`${apiDir}/${subPath}/controller.mjs`);
    const relative = path
      .relative(await realpath(apiDir), path.dirname(real))
      .split(path.sep)
      .join("/");
    return `${CONST.customRouteAliases.api}${relative ? `/${relative}` : ""}`;
  } catch {
    return value;
  }
};

/**
 * HTTP server request handler that dispatches
 * to the appropriate custom route handler.
 *
 * @param {PigletRequest} req - The HTTP request object.
 * @param {import("http").ServerResponse} res - The HTTP response object.
 * @returns {Promise<*>}
 */
const serverHandler = async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  if (CONST.isProd) {
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    if (CONST.contentSecurityPolicy) {
      res.setHeader("Content-Security-Policy", CONST.contentSecurityPolicy);
    }
  }

  // A page on another site that resolves its own name to this machine must not read the dev server
  if (!CONST.isProd && !isAllowedHost(req.headers.host)) {
    res.writeHead(403, { "Content-Type": "text/plain" });
    res.end(
      "Blocked request: the host is not allowed. Add it to the ALLOWED_HOSTS environment variable.",
    );
    return;
  }

  if (isRequestFromServer(req)) {
    try {
      const routeName = getRouteFromRequest(req);
      const route = req.socket.server.customRoutes[routeName];

      // A page on another site must not make a visitor's browser change state through the api
      if (routeName === routeNames.api && !isSameSiteWrite(req)) {
        res.writeHead(403, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Cross-site request refused" }));
        return;
      }
      req.pigDescription = transformIntoReadableRequest(routeName, req);
      if (req.pigDescription?.type === "Api") {
        req.pigDescription.value = await withRealCase(req.pigDescription.value);
      }

      if (typeof req.socket.server.customRoutes.middleware === "function") {
        const middleware = req.socket.server.customRoutes.middleware;
        await middleware(req, res);
      }

      // Pages, files and components are only read, the api and the middleware take care of the rest
      const isRead = req.method === "GET" || req.method === "HEAD";
      if (
        !res.writableEnded &&
        !res.headersSent &&
        !isRead &&
        routeName !== routeNames.api
      ) {
        res.writeHead(405, {
          Allow: "GET, HEAD",
          "Content-Type": "text/plain",
        });
        res.end("Method Not Allowed");
        return;
      }

      if (!res.writableEnded && !res.headersSent) {
        return await route(req, res);
      }
    } catch (err) {
      console.msg("server.controllerError", err);
      if (!res.headersSent) res.writeHead(500);
      if (!res.writableEnded) res.end("Internal Server Error");
    }
  } else {
    res.writeHead(500);
    res.end("Internal Server Error");
  }
};

/**
 * Retrieves the content of the `paths.json` file if it exists.
 *
 * @returns {string|false} - The content of the `paths.json` file as a string, or `false` if the file does not exist.
 */
function getPaths() {
  if (!fs.existsSync(resolvePath("@/builtLayouts/paths.json"))) return false;
  return fs.readFileSync(resolvePath("@/builtLayouts/paths.json"), "utf-8");
}

/**
 * Resolves the file path of a layout file for a given component.
 *
 * @param {string} componentName - The name of the component to find the layout for.
 * @param {string|false} paths - The content of the `paths.json` file as a string, or `false` if the file does not exist.
 * @returns {string|false} - The resolved file path of the layout file, or `false` if the layout file does not exist.
 */
function getLayoutFilePath(componentName, paths) {
  if (!paths) return false;
  const pathsObj = JSON.parse(paths);
  const path = pathsObj[componentName]?.layout;
  const layoutValue = pathsObj?.layouts[path];
  const layoutFilePath = resolvePath(`@/builtLayouts/${layoutValue}.html`);
  if (!fs.existsSync(layoutFilePath)) {
    return false;
  }
  return layoutFilePath;
}

export {
  routeNames,
  proxyHandler,
  getRouteFromRequest,
  serverHandler,
  runWatcher,
  toPascalCase,
  toKebabCase,
  componentSourceName,
  extractComponentTagsFromString,
  getLayoutFilePath,
  getPaths,
  convertSelectorsPascalToSnake,
};
