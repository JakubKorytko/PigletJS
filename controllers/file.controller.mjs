import {
  resolvePath,
  isInsideDir,
  builtCopy,
  decodeUrlPath,
  hasHiddenSegment,
  isRealPathInside,
} from "@Piglet/utils/paths";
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
  const urlPath = decodeUrlPath(req.url);
  const filePath = urlPath && resolvePath(`@${urlPath}`);

  if (
    !filePath ||
    !isInsideDir(resolvePath("@/public"), filePath) ||
    hasHiddenSegment(resolvePath("@/public"), filePath)
  ) {
    // noinspection JSIgnoredPromiseFromCall
    notFound(res, req.url);
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = CONST.mimeTypes[ext] || "application/octet-stream";

  const served = builtCopy(
    resolvePath("@/public"),
    resolvePath("@/builtPublic"),
    filePath,
  );

  const bases = [resolvePath("@/public"), resolvePath("@/builtPublic")];
  isRealPathInside(bases, served).then((inside) =>
    inside ? send() : notFound(res, req.url),
  );

  const send = () =>
    fs.readFile(served, (err, data) => {
      if (err) {
        // noinspection JSIgnoredPromiseFromCall
        notFound(res, req.url);
      } else {
        /** @type {string | Buffer} */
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
