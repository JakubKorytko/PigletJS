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

The server still compiles your components when it starts and prints one line when it is ready. Nothing is rebuilt after that, a change to a file needs a restart.
