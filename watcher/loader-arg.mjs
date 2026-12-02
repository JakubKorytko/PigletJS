import * as nodeModule from "node:module";
import { pathToFileURL } from "node:url";

const loaderUrl = new URL("__dirname", pathToFileURL("./"));

// register() is deprecated, registerHooks() needs Node 22.15 or newer
if (nodeModule.registerHooks) {
  const { resolve } = await import(loaderUrl.href);
  nodeModule.registerHooks({ resolve });
} else {
  nodeModule.register(loaderUrl, pathToFileURL("./"));
}
