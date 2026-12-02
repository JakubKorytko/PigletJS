import { resolvePath, isInsideDir } from "@Piglet/utils/paths";
import path from "path";
import CONST from "@Piglet/misc/CONST";
import fs from "fs";
import notFound from "@Piglet/libs/notfound";
import { sendBody } from "@Piglet/libs/respond";
import { convertSelectorsPascalToSnake } from "@Piglet/libs/helpers";

export default (req, res) => {
  if (!req.url.startsWith(CONST.customRouteAliases.public)) {
    // noinspection JSIgnoredPromiseFromCall
    notFound(res, req.url);
    return;
  }
  const filePath = resolvePath(`@${req.url.split("?")[0]}`);

  if (!isInsideDir(resolvePath("@/public"), filePath)) {
    // noinspection JSIgnoredPromiseFromCall
    notFound(res, req.url);
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = CONST.mimeTypes[ext] || "application/octet-stream";

  fs.readFile(filePath, (err, data) => {
    if (err) {
      // noinspection JSIgnoredPromiseFromCall
      notFound(res, req.url);
    } else {
      let result = data;
      if (
        contentType === CONST.mimeTypes[".css"] &&
        filePath.endsWith("pig.css")
      ) {
        result = convertSelectorsPascalToSnake(data.toString());
      }
      sendBody(req, res, result, contentType);
    }
  });
};
