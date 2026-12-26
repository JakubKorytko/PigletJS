# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## 0.1.4 (2026-12-26)

### Changed

- The example app has new pig images

## 0.1.3 (2026-12-13)

### Fixed

- `RenderIf`, `NavLink` and the other built-in elements no longer get the same key when created in the same millisecond, which could break their layout or mix up their state

## 0.1.2 (2026-12-07)

### Added

- Support for Bun 1.4 or newer: `bunx --bun pigletjs` writes `bun` scripts, `--reinstall` uses `bunx`, and a project where Bun cannot resolve `@Piglet/` says how to fix it
- Warnings in development mode for components with a one word name, for two files that build the same component name, and for pages that no route points to
- A warning in the browser console for a used component that has no HTML, for example after a typo in a tag
- `npm run typecheck` runs `tsc` over the framework sources, and the tests run it too
- `ALLOWED_HOSTS` (comma separated, `*.example.test` allowed) lists extra host names the dev server answers to, `HOST` sets the address it listens on
- `ALLOWED_ORIGINS` lists extra origins that may write to the api
- Byte range requests (`Range`) for files in `public`
- The JetBrains plugin does not report an empty tag for components in `.pig.html` files

### Changed

- The dev server listens on `127.0.0.1` and refuses requests whose `Host` is not a local name, an IP address or listed in `ALLOWED_HOSTS` (DNS rebinding protection). Use `HOST=0.0.0.0` and `ALLOWED_HOSTS` to reach it from other devices
- Writes to the api from another origin are refused with 403
- Middleware, api and file handlers see the normalized request path: decoded, dot segments and repeated slashes resolved, no trailing slash
- Files and directories that start with a dot (except `.well-known`) and symbolic links that leave `public` or `modules` are not served
- Writes to pages and files answer 405, the dev server sends `X-Content-Type-Options: nosniff`, and the live reload socket accepts 100 clients and only from the same origin
- Navigating to an unknown path in the browser shows the NotFound page
- `<NavLink>` is `display: inline` and has a box, so the focus ring shows
- The browser extension relays only the messages it knows, and only from local hosts
- The docs mention the supported browsers, and the README and the docs front page show the EcoCity example with the editor, browser and runtime support

### Fixed

- Stopping the dev server with `SIGINT` or `SIGTERM` also stops its server process, which kept the port
- Hot reload renders a component whose tag was just added to an open page, without a page refresh
- The setup run from a clone of the repository no longer copies its tooling files into `piglet/`
- The `jsconfig.json` that the setup writes with `--source` points `@Piglet/` at `PigletJS/`
- `<RenderIf>` follows a `State` object given as its condition, it used to stay visible whatever the value was
- `pass()` updates `NavLink` and `RenderIf` (`to` and `condition`)
- The dev server follows changes of `App.pig.html` and removes the output of deleted components and pages
- The first page load adds no extra history entry
- The browser extension panel shows the new value after you edit state in it, so a boolean switch can be flipped back
- The switch in the extension panel moves at once, and the panel tab has one icon
- The extension panel updates only what changed, so it no longer blinks and keeps the focus and typed text
- The not found route cannot start with two slashes
- The example app reserves the height of its navbar, so the page no longer shifts down when the navbar loads (CLS 0.107 to 0)
- The example hash api reads the request body as bytes
- The dev launcher works from any directory
- Templates use `lang="en"`, pig images keep their size in Safari, the key generation card fits narrow phones, buttons and links do not zoom on double tap, and text is left aligned on narrow screens
- The example pigs page has space between its titles and file paths
- Type errors reported by `tsc` in the framework sources and the `@jsdocs` typings

## 0.1.1 (2026-12-05)

### Added

- The setup adds the `dev`, `start` and `build` scripts to `package.json`, also to an existing one (only the missing scripts). `--no-scripts` and a setup question turn it off
- `--ignore-framework` and a setup question add `/piglet/` to `.gitignore`, for projects that install the framework on deploy
- `piglet/` records its version and file hashes, development mode warns about edited files (`piglet/.install-ignore` silences it) and about a newer version on npm (`PIGLET_NO_UPDATE_CHECK=1` turns the request off), and `node pig.mjs --reinstall[=latest]` installs the framework again

### Changed

- The browser extension has the same behavior, an unused variable was removed

### Fixed

- `<RenderIf condition="$attrs.name">` follows the attribute when `pass()` changes it, it used to read the attribute only once
- `<RenderIf condition="$attrs.name">` hides its content for `name="false"` and `name="0"` written in the HTML tag, they were read as true
- The config of a new example app lists all core log levels, so warnings and errors are not switched off by a config that only sets `info`
- The IDE plugins show the library as `pigletjs` with the package version, not `@piglet/components@1.0.0`

## 0.0.2 (2026-12-04)

### Added

- Better server status view
- Customizable NotFound page
- A directory named after a component can hold `index.pig.html`, `index.pig.mjs`, and `index.pig.css`
- `resolvePath` in component scripts turns `@/` paths into server URLs
- NavLink can be reached with Tab, followed with Enter or Space, and marks the current page with aria-current
- Context API: Litter (`$L`, `$$L`) is state shared with the descendants of the component that created it
- Custom page transition animations, also for browsers without the View Transition API (`page-transition-out` and `page-transition-in` parts)
- The docs site shares the gradient accents of the example app and the browser extension: an animated cover, gradient buttons and progress bar, and entrance animations
- Example app: a new theme shared by all pages, with a glowing gradient background, glass cards, gradient buttons, page entrance animations and an animated logo on the home page
- Example app: a floating navigation pill with the PigletJS logo, icon links that open their label on the active page and on hover, and no overflow menu
- The browser extension panel has a new look: cards per state kind, a switch for booleans, value colors by type, a name filter, Expand and Collapse, a connection badge, and a flash on changed values
- The browser extension shows Litter (`$L`) in the State tab, grouped by the owning component, and edits it
- Example app: a `Shared state` page that shows Litter (`$L`) and Herd (`$H`)
- Production mode (`node pig.mjs --prod` or `NODE_ENV=production`) runs the server in one process, without the watcher, hot reload, its live reload WebSocket, debug tools and server status view, and prints one line when it is ready
- `node pig.mjs` is the one entry for both modes and starts development mode, `node PigletJS/setup.mjs --source` keeps the framework source in `PigletJS/` instead of the minified copy, and `start.mjs` is gone
- `node pig.mjs build` compiles the app into `build` ahead of time and fails with exit code 1 on errors, the production server then compiles nothing on start
- The build minifies the compiled scripts, the style blocks of components and layouts, and paths.json
- In production the server compresses text files with Brotli or gzip and answers 304 when a file did not change
- In production the framework files are loaded with a version in the URL and cached for a year
- In production PORT and HOST come from the environment, the server shuts down on SIGTERM and SIGINT, and responses carry security headers
- The package is published on npm as `pigletjs` (`npx pigletjs`, `npx pigletjs --source`)
- New apps get their own `package.json` and a `.gitignore` that does not hide `src`
- The browser extension has a build script (`node ide/store/build.mjs`) for a Chrome zip and a Firefox zip, and the Firefox build is signed and attached to the GitHub release
- VS Code extension in `ide/vscode`: `.pig.html` highlighting, snippets and component completion, `$P`, `$B`, `$element` and the other script helpers get Piglet scopes in `.pig.mjs` too, state names after `$P.`, `$H.` and `$L.` are suggested and colored by kind, install from a `.vsix`
- The generated `web-types.json` gives every component the `source` file it comes from, so IDEs that read web-types can open it
- VS Code extension: Ctrl+click on a component tag in a `.pig.html` file opens the component file of the workspace
- JetBrains plugin in `ide/jetbrains`: `.pig.*` file types with a pig icon, live templates, component completion, Ctrl+click on a component tag opens its file, install from a zip
- The setup takes options (--yes, --template, --extension, --hosts, --files, --cwd, --help, --version) so it runs without a terminal, and it exits with a code that tells what happened
- The repository has automated tests (`npm test`), a CI workflow for Linux and Windows on Node 20.11 and 22, and `.editorconfig` and prettier settings (`npm run format:check`)
- `.pass({ fragment: true })` turns an already rendered component into a fragment, `fragment: false` injects it
- The build minifies the scripts and styles of `src/modules` and `src/public` too, and the production server sends the minified copies
- In production the compiled components are cached for a year under a version in the URL, so a visit does not request the files that did not change
- In production the server sends a `Content-Security-Policy` header (own origin only, inline styles allowed), set the `CSP` environment variable to change it or `off` to disable it

### Changed

- Production docs list the one regex case the minifier misses and say that q=0 encodings are skipped
- Plans lists only what is left of the production build, and Getting started no longer says there is no production build
- The example app images are reduced to 256 colors and unused Font Awesome files are removed, the npm package shrinks from 7.3 MB to 1.1 MB

### Fixed

- Components with an `@import` in their styles get the imported styles in Firefox, so the example app and its icons render there as in Chrome
- The example app performance page no longer logs an error on `/easyPerformance`
- Cloning a component copies nested PigletJS components as new instances, including hidden RenderIf content and KinderGarten slot contents
- Cloning a fragment component keeps host children that still sit in the fragment's KinderGarten
- Attribute reads are case-insensitive, so an HTML-parsed `username` is visible as `userName`
- `RenderIf` follows the last value when a state changes several times in one tick (`true` then `false` hides the content)
- A component that observes a Herd value stops being notified after it unmounts, so a page that comes back with the same key subscribes again
- An asynchronous component script finishes before its children mount, so attributes passed during that script are already set
- Pig SVG icon is no longer clipped at its edges and has no orange hairline along its black outline
- The index-file check uses the shared path helper
- Elements that got listeners from a component script are no longer kept alive by a global set
- `$element`/`$elements` only turn PascalCase tag names into component tags, so `button.navItemActive` works
- NavLink ignores keys typed inside its content
- When two navigations start close together, the last one is shown even when the response of the first one arrives later
- Components of earlier routes are removed from constructedComponents on route change, so they no longer stay in memory
- A failed fetch during navigation no longer replaces the shown page with the not found text
- A page of another layout opened right after a stale navigation is rendered with its own layout
- Back and Forward keep the query string of the route (`location.params`)
- A failed fetch of a page during navigation keeps the current page instead of throwing in the route chain
- Browser back and forward render a missing route instead of leaving the previous page on screen
- Building two pages at once no longer loses entries in `paths.json`
- A `Layout.pig.html` without a `<content>` block is skipped instead of building a page with the text `undefined`
- Pig.html tags that only start with `App` (for example `<AppNavbar />`) are no longer turned into a second `app-root`
- Files in public/ such as fonts, WebP images, video and source maps are served with their real content type
- A missing or failing API controller answers with a short JSON error (404 or 500) instead of the HTML of the not found page, and a component file without a <content> tag is reported and skipped instead of building a file with 'undefined' in it
- The component route could read files outside the build directories on Windows (for example server/index.mjs) with a name that contains backslashes
- API routes work when the project path contains `#` or `%`
- A request line with an invalid URL answers 500 instead of stopping the server
- `/modules` and `/Piglet` requests with `..` segments cannot read files outside `src/modules` and `browser` (for example server API controllers)
- A route controller or middleware that throws or rejects answers with 500 instead of crashing the server
- Static file requests cannot leave `src/public` with `..` segments
- Quick file changes never start two servers at once
- The development socket opens one new connection after a restart, uses wss:// on https pages, ignores a message that is not JSON, and a failed component request is treated as missing
- A value with a dollar sign survives the @Parser replacement
- The app and the setup host script are started without a shell, so special characters in the project path are no longer expanded
- The live reload WebSocket refuses connections that come from a page of another origin
- The server process keeps the environment variables of the shell that started it (they were replaced by `NODE_ENV` only)
- A live reload connection that is reset by the browser no longer stops the dev server
- Saving two components or pages within 500 ms rebuilds both instead of only the last one
- Pressing `r` or `s` after the server process crashed no longer kills the dev watcher
- Example crypto API rejects bodies over 1 MB (413), tolerates `null` bodies, and logs the text escaped and cut
- Setup works when the project path contains spaces
- The extension injects its page script as a MAIN world content script, so websites can no longer detect the extension by fetching its files
- Editing state from the extension cannot reach `__proto__`, `constructor` or `prototype`
- The extension debug bridge only accepts messages posted by its own window, not by framed pages of other origins
- Extension panel uses the orange theme
- Extension state updates re-read getters and send the current value
- The script formatter no longer changes the indentation, blank lines or trailing spaces inside template literals and block comments
- The HTML formatter no longer adds spaces between inline tags or changes the content of pre and textarea
- Map and Set changes in deep state re-render the component
- Changing a $$P array or object with push, splice or delete re-runs the component script, as assignments already did
- `$H.unobserve` and `$$H.unobserve` stop a component from observing a Herd value (they were documented but missing)
- The docs load their CDN scripts and theme at exact versions with SRI hashes
- `engines` field and docs name Node.js 20.11 as the minimum
- Browser type declarations (`@types` and `@jsdocs`) were brought in line with the code: `@types` compiles with TypeScript, and `Litter`, `Socket`, `State`, `Herd`, the helpers, `window.location.route/params/candidate` and `ScriptArgs` are declared
- The minifier no longer reads a slash after a string, a template literal or a postfix ++ or -- as the start of a regex
- The minifier keeps the space in `a < !--b`, which would turn into an HTML comment start
- The minifier used for the production copy no longer changes spaces, comment-like text or regexes inside strings and template literals
- On Node 22.15 and newer the import aliases are registered with `module.registerHooks()`, so Node 26 no longer prints the `DEP0205` deprecation warning for `module.register()`
- The dev launcher (`node pig.mjs`) ends with the exit code of the watcher and passes Ctrl+C and SIGTERM on; a server restart waits for the old server to stop, and a project without components or pages directories no longer crashes the watcher
- The production server no longer sends an encoding the client refused with q=0, and the compressed body cache is capped
- The build id does not depend on the locale of the machine
- The version id of the cached framework files also changes when the code that rewrites them changes
- Shutdown keeps closing idle keep-alive connections and a second signal exits at once, and HOST is also applied when the port is a numeric string
- The production server exits with code 1 when the build manifest cannot be loaded, and HOST is only added to a numeric port
- The package and the editor plugins describe the framework elements only, the root web-types.json that listed the example app components is gone
- A failed hosts step ends the setup with an error, and the setup with `--source` tells when PigletJS/ is older than the package
- Component styles keep the case of declaration values such as url(Img/Logo.png) and font-family names
- Files in public/ and modules with spaces or non-ASCII characters in their names are served, and an alias like @/publicity is no longer read as @/public
- With two tabs open the panel shows the state of the tab it inspects, and edits go to that tab, not to the active one

## 0.0.1 (2025-06-09)

### Added

- Initial release of PigletJS
