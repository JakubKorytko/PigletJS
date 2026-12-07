This page describes what PigletJS does under the hood.
You do not need it to build an app, but it helps when you debug, write a middleware or want to know why something reloads.

## How components are built, rendered, and updated :id=components-lifecycle

### Build

The parser turns `.pig.html` files into files in the `build` directory. At start it builds every component in `src/components`, the pages that `App.pig.html` uses and the `NotFound.pig.html` files. Other pages are built the first time they change while the watcher runs. The output is:

- `build/html/<Name>.html` holds the `<style>` and the `<content>` of the component. PascalCase tags are rewritten to kebab-case (`<NavLink />` becomes `<nav-link></nav-link>`), and PascalCase selectors in the CSS are rewritten the same way.
- `build/script/<Name>.mjs` holds the script. The inline `<script>` and the external `.pig.mjs` file are merged into one module. Its `import` lines are moved to the top and the rest becomes the body of a default function that receives the helpers (`$attrs`, `$P`, `$B`, `$`, `$this`, `$element`, `$navigate`, `$api`, `$H` and the others). A `"use async"` line at the top makes that function `async`.
- `build/layouts/` holds the layout files, see [Parser](#parser).

The component name comes from the file name. `index.pig.html` takes the name of its directory and reads `index.pig.css` and `index.pig.mjs` from that directory. `NotFound.pig.html` reads `NotFound.pig.css` and `NotFound.pig.mjs` from its own directory too. Other files look for `<Name>.pig.css` and `<Name>.pig.mjs` anywhere in `src`.

The server hands these files out under `/component/html/<Name>`, `/component/script/<Name>` and `/component/layout/<Name>`.

A component that has no file of a kind (no script, no layout, or an unknown name) is answered with status `200` and the body `export default false;`, not `404`. The script is loaded with `import()`, which needs a module, and a component without a script is normal. Monitoring that watches for `404` on these routes will not see missing components. The browser console warns when a used component has no HTML, for example after a typo in a tag.

### Render

The browser never gets a component tree from the server. It builds it:

1. `<app-root>` (the `<App />` from `Pig.html`) resolves the route and fetches the page component. For every component name it creates a class that extends `ReactiveComponent` and registers it with `customElements.define`, using the kebab-case name as the tag.
2. `AppRoot.loadCustomComponents` scans the page HTML for tags with a dash and loads those components first, recursively, so every tag is defined before it is used.
3. A component element mounts when it is connected. If its parent is not mounted yet it waits in the parent's waiter list, so a parent always mounts before its children.
4. Mounting runs in order. The component script module is fetched and registered, then the HTML is fetched and rendered into an open shadow root. Custom tags inside that HTML are replaced with real component instances that get their attributes and their parent. Children written between the tags of a component are moved into its `<KinderGarten />`.
5. After the HTML is in place the script function runs for the first time. Its `$reason.name` is `Component rendered` when the parent was already mounted, and `Parent mounted - waiter callback` for a child that waited for its parent. Then the waiting children mount.

Each mount has a generation number. If the component is unmounted or mounted again before an `await` finishes, the older run stops instead of writing to a stale DOM.

### Update

PigletJS does not diff a virtual DOM. The HTML of a component is rendered once per mount, and updates re-run the script of the component:

- Reading or assigning `$P.name` or `$B.name` creates a state that belongs to that component. `$P` is the regular state and `$B` is its by-reference variant.
- Assigning a new value to a `$P` state notifies the observers of that state. The component collects changes made in the same tick and runs its script once with `$reason.name` set to `stateChange` and the changes in `$reason.data`. A `Herd` change (`herdUpdate`), a `Litter` change (`litterUpdate`) and an attribute change made with `.pass()` (`Attributes changed`) run the script with their own reasons. A hot reload (`WS Reload`) is a full remount: the script and the HTML are fetched again without the cache and the shadow DOM is replaced.
- Script runs of one component are queued, so two updates never run at the same time.
- `$onBeforeUpdate` and `$onAfterUpdate` are registered by the script while it runs. The `$onBeforeUpdate` callback is checked before the next run and can return `false` to skip it, so the first run cannot be skipped. `$onAfterUpdate` runs right after the run that registered it. Register both on every run, because each run starts with empty callbacks.
- `<render-if>` elements watch the states used in their `condition` and show or hide their content when those change.

Because the script runs again on every update, code that must run once should check `$reason`.

## Watcher :id=watcher

`node pig.mjs` (development mode) spawns the watcher: `watcher/index.mjs` run with a loader that resolves the `@/` and `@Piglet/` import aliases and the `--rootDir` of your project.
With `--prod` it has no watcher. It registers the same loader in its own process and imports your `server/index.mjs` directly, see [Production](Production).

The watcher is the parent process. It does three jobs:

- **Server process.** It forks `server/index.mjs` as a child with an IPC channel. The child creates the HTTP server, so a crash or a restart never takes the watcher down.
- **Restarts.** It watches `@/server` and the framework folders `watcher`, `utils`, `libs` and `controllers`. A changed `.mjs` file restarts the child after a 500 ms debounce: the child gets `SIGINT` and a new one is forked with `--restart`.
- **Keys.** It owns `stdin` and reads single keys: `r` rebuilds every component and tells the browsers to reload, `s` restarts the server, `Ctrl+C` shuts everything down.

Component watching runs inside the child. When the server starts, `listen` first calls `runWatcher`, which builds every component, merges the web types for your IDE and starts `fs.watch` on `src/components` and `src/pages`. Only then does the server listen. A changed `.pig.` file is rebuilt after a 500 ms debounce and the server sends a WebSocket message to every connected browser. The browser reloads only the mounted components with that tag. A change in a `Layout.pig.html` reloads the whole route, and a change in `Pig.html` forces a full page reload. A change in `src/App.pig.html` builds everything again, so new and removed routes apply without a restart. Deleting a component or a page removes its build output, and deleting a page also rebuilds everything.

The status view described in [Server status](Getting_started#server-status) is drawn by the child. The parent forwards its own messages to it over IPC, which keeps the keys and the screen in separate processes.

New routes and new `NotFound.pig.html` files are read when the server starts, so restart the server with `s` after adding them.

## Parser :id=parser

The parser lives in `parser/` and runs on the server. It has these parts:

- **Routes.** `App.pig.html` is read with a pattern that expects `<route value="/path"><Component /></route>`. Each component name is matched, ignoring case, to a `.pig.html` file in `src/pages`. The result is two maps, path to file and path to component name. The component name map is injected into the browser code as `_routes`.
- **Components.** `buildComponent` reads one file, finds the `<content>`, `<script>` and `<style>` parts and the external files, and writes the build output. The HTML and the script are passed through a small formatter before they are saved.
- **Layouts.** For every page the parser looks for `Layout.pig.html` in the directory of the page and then in each parent up to `src/pages`. The layout is written to `build/layouts/<id>.html`, one id per layout directory, and `build/layouts/paths.json` records which layout belongs to which page. The browser reads `paths.json` to know when two pages share a layout.
- **The app shell.** `Pig.html` becomes the response for every page. `<App />` is replaced with `<app-root route="...">` holding the requested URL, and the script tag for the PigletJS browser code is added before `</body>`.
- **Browser code.** Files under `/Piglet/` are the framework's browser modules. While serving them the server rewrites `@Piglet/browser/` imports to real URLs and replaces properties marked with `@Parser` (`_routes`, `_notFoundPages`) with values computed on the server.

## Routing & SPA :id=routing

### The server side

The server serves the app shell with status `200` only for the exact paths that are routes in `App.pig.html`. Every other request goes to the matching controller: `/api`, `/modules`, `/component`, `/Piglet` or a file from `/public`. When the API, module, file or `/Piglet` controller finds nothing, the answer is `404`. The `/component` routes are the exception: for a missing file they answer `200` with `export default false;`. The one exception is the HTML of `NotFound`, which falls back to a built-in "Page Not Found" heading. If your app has a custom NotFound page the body is still the app shell, opened at the URL that was requested, so the browser can draw the NotFound page. Without one the body is a short plain text message.

### The browser side

`<app-root>` is a single page application router:

1. The `route` of the root changes when the shell loads, on `$navigate` and on a `NavLink` click, and on back and forward. The root first fetches the target URL. A `4xx` or `5xx` status cancels the navigation and fires `piglet:canceledByMiddleware`. The exceptions are back and forward, and a page that the server answered with `404` and the app shell, on the first load and on `$navigate` or a `NavLink` click: those render the NotFound page.
2. A route chain then runs: it loads the layout paths (on the first navigation and on a reload), picks the page, loads the custom components of the page and of its layout, and renders them.
3. The page is picked in this order: an exact route, the longest matching `*` route, the nearest `NotFound.pig.html` found by walking the URL up through the `src/pages` directories, and finally the built-in `NotFound` page, a "Page Not Found" heading. See [NotFound page](Structure#notfound-page).
4. If the new page uses the same layout as the previous one, the layout and its components stay mounted and only the page content is replaced. Components that sit outside the page content, such as the ones in the layout, keep their state. The state of the components inside the page content is dropped on every navigation.
5. The swap runs inside a view transition when the browser supports the View Transition API. Other browsers get a fade, or the CSS animation the app defines for the `page-transition-out` and `page-transition-in` parts. See [Page transitions](Page_transitions).
6. When the render is done, the new URL is pushed to the history. Back and forward go through the same chain without a new history entry.

If a newer navigation starts while an older one is still loading, the older one is marked stale and stops. Query parameters of the current route are available as `window.location.params`.
