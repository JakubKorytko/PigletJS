import { generateAppHtml } from "@Piglet/parser/page";
import { hasCustomNotFound } from "@Piglet/parser/notfound";
import { resolvePath } from "@Piglet/utils/paths";
import fs from "fs";

/**
 * Handles 404 Not Found responses.
 *
 * If the app has its own NotFound page (a `NotFound.pig.html` file or a `*` route),
 * the app shell is served and the client picks that page. Otherwise, a plain text 404 message is sent.
 *
 * @param {import("http").ServerResponse} res - The HTTP response object.
 * @param {string} [route="/notfound"] - Requested URL the app shell opens with.
 * @returns {Promise<void>}
 */
const notFound = async (res, route = "/notfound") => {
  const builtNotFound = resolvePath("@/builtHTML/NotFound.html");
  if (!hasCustomNotFound() && !fs.existsSync(builtNotFound)) {
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("404 Not Found");
    return;
  }

  // `//host/path` would make the browser fetch from another host, so the route keeps one leading slash
  const html = await generateAppHtml(route.replace(/^[/\\]{2,}/, "/"));

  res.writeHead(404, { "Content-Type": "text/html" });
  res.end(html);
};

export default notFound;
