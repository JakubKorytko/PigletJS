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

export default (req, res) => {
  const urlPath = decodeUrlPath(req.url);
  const pathWithoutModule = urlPath?.replace(
    `${CONST.customRouteAliases.module}/`,
    "",
  );

  const filePath =
    pathWithoutModule && resolvePath(`@/src/modules/${pathWithoutModule}.mjs`);
  if (
    !filePath ||
    !isInsideDir(resolvePath("@/src/modules"), filePath) ||
    hasHiddenSegment(resolvePath("@/src/modules"), filePath)
  ) {
    // noinspection JSIgnoredPromiseFromCall
    notFound(res, req.url);
    return;
  }

  const ext = path.extname(filePath);
  const contentType = CONST.mimeTypes[ext] || "application/javascript";

  const served = builtCopy(
    resolvePath("@/src/modules"),
    resolvePath("@/builtModules"),
    filePath,
  );

  const bases = [resolvePath("@/src/modules"), resolvePath("@/builtModules")];
  isRealPathInside(bases, served).then((inside) =>
    inside ? send() : notFound(res, req.url),
  );

  const send = () =>
    fs.readFile(served, (err, data) => {
      if (err) {
        // noinspection JSIgnoredPromiseFromCall
        notFound(res, req.url);
      } else {
        sendBody(req, res, data, contentType);
      }
    });
};
