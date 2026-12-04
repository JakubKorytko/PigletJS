## Plans

<p id="top" style="position: absolute; top: -50px"></p>

Things that PigletJS does not have yet and that are planned. None of them is implemented.

### Litter in the browser extension :id=extension-litter

The [browser extension](Browser_extension) shows component state and Herd, but not Litter (`$L`). The plan is to read the `__litter` of the components in the tree and show it in the State tab, with editing.

### IDE support :id=ide

PigletJS ships `builder/native-web-types.json` (the `web-types` field of its `package.json`), which describes the framework elements for IDEs that read web-types. Your own components are added to the `web-types.json` of your project when the development server starts.
The repository also holds a VS Code extension (`ide/vscode`) and a JetBrains plugin (`ide/jetbrains`) that you can install from a file, see [Editor support](Getting_started#editors). Neither is published to a marketplace yet.
They give syntax highlighting, snippets and component completion. Linting, error checking and completion inside component scripts for the data available there are still planned.

### NPM package :id=npm

The package is prepared as `pigletjs` (`npx pigletjs`, see [Installation](Getting_started#installation)) but it is not published yet. Until then, clone the repository.
Publishing is `npm publish` from the repository root, the `files` list in `package.json` decides what goes into the package.

### Chrome Web Store :id=chrome-web-store

The [browser extension](Browser_extension) is loaded as an unpacked extension from the `extension` directory of the repository.
It is prepared for the Chrome Web Store and Firefox Add-ons (`node ide/store/build.mjs` builds a zip for each, `ide/store/LISTING.md` has the listing text and the permission reasons), but it is not submitted yet.
Submitting needs a developer account in each store, a public privacy policy URL and final screenshots.
