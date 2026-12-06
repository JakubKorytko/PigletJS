import path from "path";
import { pathToFileURL } from "url";
import fs from "fs/promises";
import {
  resolvePath,
  isInsideDir,
  normalizeRequestPath,
} from "@Piglet/utils/paths";
import console from "@Piglet/utils/console";

export default async (req, res) => {
  const requestPath = normalizeRequestPath(req.url) ?? "";
  const segments = requestPath
    .replace(/^\/api\/?/, "")
    .split("/")
    .filter(Boolean);

  const controllerPath = path.join(...segments, "controller.mjs");
  const filePath = resolvePath(`@/server/api/${controllerPath}`);

  /** API clients get a short JSON error, not the HTML of the not found page. */
  const fail = (status, message) => {
    if (res.headersSent) return;
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: message }));
  };

  const exists = isInsideDir(resolvePath("@/server/api"), filePath)
    ? await fs.access(filePath).then(
        () => true,
        () => false,
      )
    : false;

  if (!exists) return fail(404, "Not found");

  try {
    const controller = (await import(pathToFileURL(filePath).href)).default;

    if (typeof controller === "function") {
      return await controller(req, res);
    } else {
      fail(500, "Controller must export a default function");
    }
  } catch (err) {
    console.msg("server.controllerError", err);
    fail(500, "Internal Server Error");
  }
};
