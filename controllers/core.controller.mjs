import { resolvePath, isInsideDir } from "@Piglet/utils/paths";
import path from "path";
import CONST from "@Piglet/misc/CONST";
import fs from "fs";
import { routeAliases } from "@Piglet/libs/routes";
import notFound from "@Piglet/libs/notfound";
import { sendBody } from "@Piglet/libs/respond";
import { getBuildId } from "@Piglet/libs/version";
import Parser from "@Piglet/parser/values";

export default (req, res) => {
  const [pathname, query] = req.url.split("?");
  let pathWithoutPiglet = pathname.replace("/Piglet/", "");

  if (pathname === "/Piglet" || pathname === "/Piglet/") {
    pathWithoutPiglet = "index";
  }

  const filePath = resolvePath(`@/browser/${pathWithoutPiglet}.mjs`);
  if (!isInsideDir(resolvePath("@/browser"), filePath)) {
    // noinspection JSIgnoredPromiseFromCall
    notFound(res, req.url);
    return;
  }

  const ext = path.extname(filePath);
  const contentType = CONST.mimeTypes[ext] || "application/javascript";

  fs.readFile(filePath, (err, data) => {
    if (err) {
      // noinspection JSIgnoredPromiseFromCall
      notFound(res, req.url);
    } else {
      let code = data.toString();

      if (CONST.isProd) {
        // The version in the URL lets the browser keep the file for good
        code = code.replace(
          /(['"])@Piglet\/browser\/([^'"]+)/g,
          `$1/Piglet/$2?v=${getBuildId()}`,
        );
      } else {
        code = code.replace(/(['"])@Piglet\/browser\//g, "$1/Piglet/");
      }

      const parserRegex = new CONST.parserRegex();

      const parserCalls = code.matchAll(parserRegex);

      for (const call of parserCalls) {
        const str = call[0];
        const { name } = call.groups;
        const value = Parser.map(name);

        if (value) {
          // A function replacer, so a $ in the value is not read as a replacement pattern
          code = code.replace(str, () => `${name} = ${value};`);
        } else {
          code = code.replace(str, () => str.replace("@Parser", ""));
        }
      }

      const routesInjection = `const routes = ${JSON.stringify(routeAliases)};\n`;

      code = routesInjection + code;

      const versioned =
        CONST.isProd &&
        new URLSearchParams(query).get("v") === getBuildId();
      sendBody(req, res, code, contentType, { immutable: versioned });
    }
  });
};
