# PigletJS Devtools - store listing

Build: `node ide/store/build.mjs` -> `ide/store/dist/pigletjs-devtools-{chrome,firefox}-<version>.zip`

## Name / category
- Name: PigletJS Devtools
- Chrome category: Developer Tools
- AMO category: Developer Tools (tags: devtools, debugging, framework)
- Homepage / support: https://github.com/JakubKorytko/PigletJS

## Short description (<=132 chars, also manifest "description")
Inspect the component tree and live state of PigletJS apps in a DevTools panel.

## Long description
PigletJS Devtools adds a "PigletJS" panel to your browser DevTools for pages built with the PigletJS framework.

- Tree: browse the live component tree of the page, with nested components and elements.
- State: view each component's reactive state and edit primitive values in place to see the page react.
- Works only on pages that expose Piglet's debug hook; on any other page the panel shows a notice that the page is not a Piglet app.

The extension does not collect, store or transmit any data. Everything it reads from the page stays inside your browser.

## Single purpose statement
Show the component tree and reactive state of PigletJS web applications in a DevTools panel, and let the developer edit that state for debugging.

## Permissions and justification
The manifest requests no `permissions` and no `host_permissions`. The only access is two content scripts.

| Item | Why |
|---|---|
| content script `src/injected.js` (world MAIN, matches the local hosts below) | Must run in the page's JS world to read `window.pigletExtensionDebugRoot`, which a Piglet app exposes in development. It does nothing on pages without that object. |
| content script `src/content.js` (isolated world, matches the local hosts below) | Relays messages between the page script and the extension. Accepts only messages from its own window, of three known types, up to a size limit. |
| match patterns `*://localhost/*`, `*://*.localhost/*`, `*://127.0.0.1/*`, `*://piglet.js/*` | The dev server answers on these hosts by default, and the debug object exists only in development. A deployed page is never touched. Nothing is read until the panel is opened and requests data. |
| `devtools_page` | Creates the DevTools panel. |
| `action.default_popup` | Shows the same panel from the toolbar icon. |

Not used: `tabs`, `activeTab`, `debugger`, `storage`, `webRequest`, cookies, history, remote code, `eval`. No network requests are made by the extension.

Reviewer note: broad match patterns trigger an in-depth review on both stores. This is the minimum needed because the host is unknown in advance.

## Privacy policy (host this text at a public URL, e.g. a GitHub Pages or repo docs page)
PigletJS Devtools does not collect, store, sell, share or transmit any personal or browsing data.

What it reads: when you open the panel on a page, it reads from that page's own JavaScript, via the object `window.pigletExtensionDebugRoot` that Piglet apps expose, the list of Piglet component names, the DOM element tag names of the component tree, and the components' state values. If you edit a value in the State tab, the extension writes that value back into the same page.

Where it goes: this data is passed between the page, the extension's background script and the DevTools panel inside your browser using the browser's extension messaging. It is shown on screen and is not written to storage, not sent to any server, and not shared with the developer or any third party. The extension makes no network requests and uses no analytics or remote code.

Permissions: the extension requests no browser API permissions. Its content scripts run on web pages only so they can detect whether the page is a Piglet app.

Contact: https://github.com/JakubKorytko/PigletJS/issues

Chrome "Privacy practices" tab: tick no data categories; certify all three limited-use statements (no sale, no unrelated use, no creditworthiness use).
Firefox: manifest declares `data_collection_permissions.required = ["none"]`.

## Screenshots (Chrome: 1280x800 or 640x400, 1-5; AMO: any size, 1280x800 fine)
Produced from the real `panel.html`, `content.js` and `injected.js`, inspecting the real `templates/exampleApp` (temp copy served on localhost:2137). Chrome 137 and newer ignore `--load-extension` in branded builds, so a script stands in for the background worker and puts the example app and the panel side by side. The DevTools chrome around the panel is not shown.

| File | Source | Content |
|---|---|---|
| screenshots/01-component-tree.png | real panel + exampleApp | Tree tab next to the Shared state page |
| screenshots/02-state-editor.png | real panel + exampleApp | State tab with component, Herd and Litter cards |

Better final shots (human): capture the panel docked inside real DevTools next to a richer app page.

## Icons
`extension/assets/icon_{16,48,128}.png` (pig head, from `templates/exampleApp/src/public/images/favicon.svg`). Chrome store icon is 128x128 (the file above). A 440x280 small promo tile is optional, not generated.

## Firefox notes
- id: `pigletjs-devtools@jakubkorytko.github.io`; `strict_min_version` 140.0 (needed for `data_collection_permissions`; `world: "MAIN"` needs 128+); Firefox for Android 142.0.
- The source manifest has `background.service_worker` and loads unpacked in Chrome without warnings. The build script gives the Firefox zip `background.scripts` and the Firefox settings instead, so each zip is warning-free.
- AMO needs a source-code statement only if code is minified or generated; this extension is plain source, so none is needed.

## Human checklist for submission
- AMO developer account.
- Replace/approve screenshots (and optionally add a 440x280 promo tile).
- Decide the final version number (manifest `version`, currently 0.1.1) and rebuild.
- AMO: upload `dist/pigletjs-devtools-firefox-<v>.zip` as self-distributed, download the signed `.xpi` and attach it to the GitHub release. Chrome loads `extension/` unpacked.
