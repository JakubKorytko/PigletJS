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

One case it does not recognize: a regex literal written directly after a closing parenthesis, such as `if (x) /a  b/.test(s)`. It is read as a division and the spaces inside it are collapsed. Put the regex in a variable, or write the `if` with braces.

The build also writes minified copies of the `.mjs`, `.js` and `.css` files of `src/modules` and `src/public` into `build/modules` and `build/public`, and the production server sends those copies. Files that are already minified (`*.min.js`, `*.min.css`), images, fonts and other file types are not touched, and `Pig.html` is read from your project as it is.

### Compression and caching :id=caching

In production the server compresses text files (HTML, JavaScript, CSS, JSON, SVG) with Brotli when the browser sends `Accept-Encoding: br`, or with gzip when it sends `gzip`. An encoding the browser refuses with `q=0` is never used. Files under 1 KB are sent as they are. Each file is compressed once and kept in memory.

Files that are not compressed, such as images, audio and video, are sent with `Accept-Ranges: bytes`. A request with a `Range` header gets `206` with the part it asks for, so video can be played and sought, which Safari needs. Only one range per request is supported, and development mode behaves the same.

Every file also gets an `ETag` and `Cache-Control: no-cache`. The browser may keep the file, but it asks the server before using it, and the server answers `304 Not Modified` with no body when the file did not change.
This applies to the framework files, the compiled components, `public`, `src/modules` and the HTML page. It does not apply to your API routes, those answer with whatever your controllers write.

Development mode sends every file as it is.

The framework files and the compiled components are the exception to `no-cache`. In production the page loads them as `/Piglet?v=<id>` and every import inside them carries the same `v`, where the id is a hash of the framework files and of the route values the server writes into them. A request with the matching `v` gets `Cache-Control: public, max-age=31536000, immutable`, so the browser reuses the files without asking the server. A new framework version or a new route set gives a new id, so old copies are never used. A request with a different `v` is answered with `no-cache`.
The compiled components work the same way. The server hashes every compiled HTML, script and layout file when it starts, and the page asks for `/component/html/Name?v=<hash>`, `/component/script/Name?v=<hash>` and `/component/layout/Name?v=<hash>`, so a file that did not change is not requested again. A rebuild that changes a file gives it a new hash. Components that have no compiled file of their own (a built-in `NavLink`, a component without a script) are asked for without a version and stay on `no-cache`.
Your own files in `public` and `src/modules` stay on `ETag` revalidation, their URLs do not change when the content does.

### Server settings :id=server

In production the server reads these environment variables:

| Variable | Default | Effect |
| --- | --- | --- |
| `PORT` | `2137` | the port `CONST.PORT` holds, so `server.listen(CONST.PORT, ...)` in your `server/index.mjs` uses it |
| `HOST` | all interfaces | the address to listen on, for example `127.0.0.1` behind a reverse proxy. Ignored when you pass a host to `server.listen` yourself |
| `ALLOWED_ORIGINS` | none | other sites that may send `POST`, `PUT`, `PATCH` and `DELETE` requests to `/api`, comma separated, for example `https://app.example.com`. See [Cross-site requests](Structure#api-cross-site) |
| `CSP` | the default policy below | the whole `Content-Security-Policy` header value, or `off` to send none |

On `SIGTERM` and `SIGINT` the server stops accepting connections, lets running requests finish, and exits with code `0`. If it is still running after 10 seconds it exits with code `1`.
On Windows a process cannot handle `SIGTERM` (the system ends it at once), only `SIGINT` (Ctrl+C) reaches the handler.

Every response carries `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin` and a `Content-Security-Policy`. The development server sends only `X-Content-Type-Options` and `Referrer-Policy`, so a page can still be framed and use inline scripts while you work.

Pages, public files, modules and components answer only `GET` and `HEAD`, anything else gets `405` with `Allow: GET, HEAD`. Your `server.middleware` still sees such a request first, so it can answer it itself. The `/api` routes accept any method.

The default policy is `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'`.
Scripts, images, fonts, API calls and everything else must come from your own origin. Inline styles are allowed, because components bring `<style>` blocks, inline scripts and inline event handlers such as `onclick="..."` are blocked.
If your app loads something from another origin (a CDN, an analytics script, an embedded video), set `CSP` to a policy that lists it, or `off`. A header set in your `server.middleware` replaces the one the server sends. Development mode sends no policy.
