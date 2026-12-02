## Production

<p id="top" style="position: absolute; top: -50px"></p>

Setup creates `pig.mjs` next to your project. `node pig.mjs` starts the app in production mode, `node start.mjs` (from the `--dev` setup) starts it in development mode.

### What production mode does differently :id=modes

| | Development | Production |
| --- | --- | --- |
| Processes | the watcher and the server | one, the server |
| File watching and hot reload | yes | no |
| Live reload connection (a WebSocket to the server) | opened by the page, served by the server | not opened, not served |
| Debug extension | follows `allowDebugging` | always off, even if `allowDebugging` is `true` in `piglet-config` |
| Server status view and the `r` and `s` keys | yes | no |
| `web-types.json` update on start | yes | no |

The mode comes from `NODE_ENV`. `pig.mjs` sets it to `production` before anything else is loaded, and the server sends the same flag to the browser with the framework files, so the page does not try to open the live reload WebSocket.

The server still compiles your components when it starts. Nothing is rebuilt after that, a change to a file needs a restart.
