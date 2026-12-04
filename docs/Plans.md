## Plans

<p id="top" style="position: absolute; top: -50px"></p>

Things that PigletJS does not have yet and that are planned. None of them is implemented.

### IDE support :id=ide

PigletJS ships `builder/native-web-types.json` (the `web-types` field of its `package.json`), which describes the framework elements for IDEs that read web-types. Your own components are added to the `web-types.json` of your project when the development server starts.
The repository also holds a VS Code extension (`ide/vscode`) and a JetBrains plugin (`ide/jetbrains`) that you can install from a file, see [Editor support](Getting_started#editors). Neither is published to a marketplace yet.
They give syntax highlighting, snippets and component completion. Linting, error checking and completion inside component scripts for the data available there are still planned.

### NPM package :id=npm

The package is prepared as `pigletjs` (`npx pigletjs`, see [Installation](Getting_started#installation)) but it is not published yet. Until then, clone the repository.
Publishing is `npm publish` from the repository root, the `files` list in `package.json` decides what goes into the package.
