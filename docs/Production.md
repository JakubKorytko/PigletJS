## Production

<p id="top" style="position: absolute; top: -50px"></p>

Setup creates `pig.mjs` next to your project. `node pig.mjs` starts the app in development mode, `node pig.mjs --prod` starts it in production mode.

The mode does not depend on how you ran the setup. The setup only picks the layout: by default your project gets a minified copy of the framework in `piglet/`, and `node PigletJS/setup.mjs --source` keeps the framework source in `PigletJS/` without minifying it. Both layouts run in both modes.

### What production mode does differently :id=modes

| | Development | Production |
| --- | --- | --- |
| Processes | the watcher and the server | one, the server |
| File watching and hot reload | yes | no |
| Live reload connection (a WebSocket to the server) | opened by the page, served by the server | not opened, not served |
| Debug extension | follows `allowDebugging` | always off, even if `allowDebugging` is `true` in `piglet-config` |
| Server status view and the `r` and `s` keys | yes | no |
| `web-types.json` update on start | yes | no |

`--prod` and `NODE_ENV=production` do the same. `pig.mjs` sets `NODE_ENV` to `production` before anything else is loaded, and the server sends the same flag to the browser with the framework files, so the page does not try to open the live reload WebSocket.

Nothing is rebuilt while the server runs, a change to a file needs a new build and a restart. The server prints one line when it is ready.

### Build :id=build

```bash
node pig.mjs build
```

compiles the components, pages and layouts into the `build` directory and writes `build/manifest.json` with the routes. The `build` directory is removed first, so a deleted component does not stay in it.
The command exits with code `1` and writes no manifest when any file fails to compile (a component without a `<content>` tag, for example), so it can stop a deploy.

`node pig.mjs --prod` loads the build when `build/manifest.json` exists, and compiles nothing on start. Without a build it compiles the components on start, like development mode does, and prints a note.

The build also minifies what it compiled: the component scripts, the `<style>` blocks of the components and layouts, and `paths.json`.
The minifier removes comments and extra whitespace. It never touches the inside of strings, template literals and regex literals, and it keeps line breaks so code that relies on automatic semicolons still works.

The build does not copy `Pig.html`, the `public` directory or `src/modules`, and it does not minify them. The server reads them from your project as they are.

### Compression and caching :id=caching

In production the server compresses text files (HTML, JavaScript, CSS, JSON, SVG) with Brotli when the browser sends `Accept-Encoding: br`, or with gzip when it sends `gzip`. Files under 1 KB are sent as they are. Each file is compressed once and kept in memory.

Every file also gets an `ETag` and `Cache-Control: no-cache`. The browser may keep the file, but it asks the server before using it, and the server answers `304 Not Modified` with no body when the file did not change.
This applies to the framework files, the compiled components, `public`, `src/modules` and the HTML page. It does not apply to your API routes, those answer with whatever your controllers write.

Development mode sends every file as it is.
