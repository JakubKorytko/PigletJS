# PigletJS for JetBrains IDEs

Minimal plugin for WebStorm and IntelliJ IDEA Ultimate (needs the bundled JavaScript plugin).

- `*.pig.html` is treated as HTML (embedded JS and CSS work), `*.pig.mjs` as JavaScript, `*.pig.css` as CSS.
- Pig icons: orange for `.pig.html`, blue for `.pig.css`, yellow for `.pig.mjs`.
- Ctrl+click (or Ctrl+B) on a component tag in a `.pig.html` file opens the component file of the project.
- A self-closing component tag such as `<NavLink />` in a `.pig.html` file does not get the "Empty tag" warning. Plain `.html` files keep it.
- Live templates (group PigletJS): `pigc` component skeleton, `pigp` `$P` state, `pigb` `$B` state, `pigel` click handler.
- Web-Types for the built-in Piglet components are bundled (`polySymbols.webTypes` extension, 2026.x builds). The build copies them from `builder/native-web-types.json`, so build the plugin from inside the repository.

## Build

```
set JAVA_HOME=C:\Program Files\Java\jdk-21
gradlew buildPlugin --no-daemon -PideDir="C:\path\to\WebStorm" -Dorg.gradle.java.installations.paths="C:\path\to\WebStorm\jbr"
```

Output: `build/distributions/pigletjs-jetbrains-0.1.2.zip`. `-PideDir` (or the `IDE_DIR` environment variable) points
at an installed WebStorm or IntelliJ IDEA to compile against, which avoids a platform download. Without it the build
downloads WebStorm 2025.2 (this path was not tested). Recent IDE jars are Java 25 class files, so the build needs a JDK 25 toolchain; the JBR folder inside the IDE works, as in the command above. The plugin itself targets Java 21.

## Test

```
gradlew test --no-daemon -PideDir="C:\path\to\WebStorm" -Dorg.gradle.java.installations.paths="C:\path\to\WebStorm\jbr"
```

The tests run in the platform test fixture (headless, no running IDE) and check that the empty tag warning is off for `.pig.html` and on for `.html`.

## Install

Settings > Plugins > gear icon > Install Plugin from Disk, pick the zip, restart.

## Web-Types fallback

If component autocomplete does not show up (for example on 2025.x, where the extension point has another name),
add this to your project `package.json`, with the `web-types.json` that the PigletJS development server writes into your project:

```json
{ "web-types": "./web-types.json" }
```

## Status

Built and structure-checked. The empty tag suppression is covered by the platform tests above, the other features were not loaded into a running IDE by the tests.
