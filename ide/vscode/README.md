# PigletJS for VS Code

Editor support for [PigletJS](https://github.com/JakubKorytko/PigletJS) components.

## Features

- `pig-html` language for `*.pig.html` files with highlighting for `<content>`, `<routes>`, `<route>`,
  PascalCase component tags, `<script>` (JavaScript), `<style>` (CSS) and `<script type="application/json">` metadata.
- Piglet specific tokens in scripts: `$P`, `$B`, `$H`, `$L`, `$$()`, `$attrs`, `$element`, `$navigate`, `$api`, ...
- Piglet expressions inside attributes: `$state`, `$attrs.name`, `H$herd.value`, `${...}`.
- `*.pig.mjs` is associated with JavaScript and `*.pig.css` with CSS. The Piglet tokens are also highlighted in `*.pig.mjs`.
- Snippets for component skeleton, state, refs, herd/litter, props, events, lifecycle hooks, routes and more.
  Type `pig-` in a `.pig.html` file to list them.
- Completion and hover for component tags and attributes, driven by a bundled copy of `builder/native-web-types.json`
  and by the components found in the open workspace (including their `application/json` metadata).
- Go to Definition (Ctrl+click) on a component tag opens the component file from the workspace.
- Completion and hover for the helpers available in a component script (`$` triggers the list).
- State names after `$P.`, `$$P.`, `$B.`, `$H.` and `$L.` are suggested (from the component's `.pig.html` and `.pig.mjs`, and from the workspace for `$H` and `$L`) and colored by kind: orange for own state, blue for Litter, green for Herd.

## Install from a .vsix

```
code --install-extension pigletjs-0.1.1.vsix
```

## Notes

The bundled `data/web-types.json` is a copy of `builder/native-web-types.json` from the PigletJS repository. `npm run sync` in this directory updates it, and packaging the extension runs the same script. Components from your
workspace are picked up automatically, so the snapshot only has to describe the built-in ones.

### Colors in `*.pig.mjs`

VS Code's TypeScript server colors JavaScript identifiers on its own (semantic highlighting) and that can replace the Piglet colors in `*.pig.mjs` a moment after the file opens.
To keep the Piglet colors, turn semantic highlighting off for JavaScript in your settings:

```json
"[javascript]": { "editor.semanticHighlighting.enabled": false }
```
