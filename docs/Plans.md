## Plans

<p id="top" style="position: absolute; top: -50px"></p>

Things that PigletJS does not have yet and that are planned. None of them is implemented.

### Fragment mode from `.pass()` :id=fragment-pass

The `fragment` attribute is read when a component is created, so `$element("CustomComponent").pass({ fragment: true })` does not turn a component that is already rendered into a fragment. For now, add the `fragment` attribute in the template.
The plan is to make `.pass({ fragment: true })` work by moving the rendered content back into a fragment that `injectFragment` can inject later.

### Production build, what is left :id=production-build

The production mode, the build command, minification, compression, caching and the server settings are done, see [Production](Production#top). What is still planned:

1. **Bundling.** Framework modules are still served one by one through `/Piglet` and `/modules`. Bundling them would cut the number of requests, and it needs a bundler or a module graph walker.
2. **Hashed file names for components.** Only the framework files have a version in the URL. Compiled components and `public` files are revalidated with `ETag`, so they cost a request on every visit.
3. **Minifying `Pig.html`, `public` and `src/modules`.** The build leaves them as they are.
4. **Content Security Policy.** The server sets no CSP header.

### Litter in the browser extension :id=extension-litter

The [browser extension](Browser_extension) shows component state and Herd, but not Litter (`$L`). The plan is to read the `__litter` of the components in the tree and show it in the State tab, with editing.

### IDE support :id=ide

PigletJS ships `web-types.json`, which gives component autocompletion in IDEs that read web-types. There is no dedicated IDE plugin yet, so linting, error checking, and
autocompletion inside component scripts may not work as expected in your development environment.
The goal is an IDE plugin that understands PigletJS components, their scripts, and the data available in them.

### NPM package :id=npm

The only way to install PigletJS right now is to clone the repository and build it yourself.
In the future, PigletJS will be available on NPM, making it easier to install and update.

### Chrome Web Store :id=chrome-web-store

The [browser extension](Browser_extension) is loaded as an unpacked extension from the `extension` directory of the repository.
In the future, it will be available on the Chrome Web Store.
