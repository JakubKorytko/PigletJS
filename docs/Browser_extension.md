## Browser extension

![Browser extension in action](extension.gif)

PigletJS provides a browser extension that enhances the development experience by allowing you to inspect and interact with your PigletJS applications directly from the browser.
The panel uses the same orange theme as the rest of PigletJS.

The State tab lists the component state, Herd (`$H`) and Litter (`$L`). Litter is grouped by the component that owns it, and its values can be edited like any other state.

A getter stays on the page. On each state update the page reads it again and sends that value. The panel holds the value, not the getter function. A field that is only a getter is marked `snapshot` and is not edited from the panel.
Currently, the extension is available in [extension directory](https://github.com/JakubKorytko/PigletJS/tree/master/extension) or can be selected when building the project with setup script.
In Chrome, load the `extension` directory as an unpacked extension (`chrome://extensions`, Developer mode, Load unpacked). In Firefox, install the signed `.xpi` attached to the [GitHub release](https://github.com/JakubKorytko/PigletJS/releases).

The extension runs only on `localhost`, `*.localhost`, `127.0.0.1` and `piglet.js`, the hosts the dev server answers on by default. For another host, add its match pattern to both `content_scripts` entries in `extension/manifest.json`.

The extension works with the app in development mode. Production mode turns debugging off (see [Production](Production)), and the panel then shows that the page does not support debugging.
To try an unsigned build in Firefox, build the zips with `node ide/store/build.mjs` and load the Firefox one from `about:debugging#/runtime/this-firefox` (Load Temporary Add-on). It has the manifest keys Firefox needs.
