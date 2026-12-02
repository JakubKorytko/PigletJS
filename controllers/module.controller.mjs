import { resolvePath, isInsideDir } from "@Piglet/utils/paths";
import path from "path";
import CONST from "@Piglet/misc/CONST";
import fs from "fs";
import notFound from "@Piglet/libs/notfound";
import { sendBody } from "@Piglet/libs/respond";

export default (req, res) => {
  const pathWithoutModule = req.url
    .split("?")[0]
    .replace(`${CONST.customRouteAliases.module}/`, "");

  const filePath = resolvePath(`@/src/modules/${pathWithoutModule}.mjs`);
  if (!isInsideDir(resolvePath("@/src/modules"), filePath)) {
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
      sendBody(req, res, data, contentType);
    }
  });
};
