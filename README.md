<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./templates/exampleApp/src/public/images/favicon.svg">
  <source media="(prefers-color-scheme: light)" srcset="./templates/exampleApp/src/public/images/favicon_white.svg">
  <img alt="Piglet icon" src="./templates/exampleApp/src/public/images/favicon.svg" width="96">
</picture>

# PigletJS

**Tiny reactive framework. No dependencies. No build step to develop.**

[![CI](https://github.com/JakubKorytko/PigletJS/actions/workflows/ci.yml/badge.svg)](https://github.com/JakubKorytko/PigletJS/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/pigletjs?color=ff6a1a)](https://www.npmjs.com/package/pigletjs)
[![License: MIT](https://img.shields.io/badge/license-MIT-ff6a1a)](LICENSE)
[![Node.js](https://img.shields.io/badge/node-%E2%89%A520.11-ff6a1a)](https://nodejs.org)

[Documentation](https://jakubkorytko.github.io/PigletJS) | [Getting started](https://jakubkorytko.github.io/PigletJS/#/Getting_started) | [Changelog](docs/Changelog.md) | [Releases](https://github.com/JakubKorytko/PigletJS/releases)

<img src="docs/app-home.png" alt="The example app that comes with PigletJS" width="720">

</div>

- **No node_modules**: nothing to install, `node pig.mjs` starts the app.
- **Real components**: custom elements with shadow DOM, written as `.pig.html`, `.pig.mjs` and `.pig.css`.
- **About 28 KB** of framework in the browser in production (Brotli).
- **Runs in any modern browser** that supports custom elements and shadow DOM, with no polyfills.

## Built with PigletJS

<table>
<tr>
<td width="60%">
<a href="https://ecocity.korytko.dev/"><img src="docs/ecocity.png" alt="EcoCity, a real app built with PigletJS"></a>
<p align="center"><a href="https://ecocity.korytko.dev/"><b>EcoCity</b></a>: a real app built with PigletJS</p>
</td>
<td>
<p>
<img src="docs/icons/googlechrome.svg" alt="Chrome" width="28">&nbsp;<img src="docs/icons/firefoxbrowser.svg" alt="Firefox" width="28"><br>
<a href="#tooling"><b>DevTools extension</b></a> for Chrome and Firefox
</p>
<p>
<img src="docs/icons/visualstudiocode.svg" alt="VS Code" width="28">&nbsp;<img src="docs/icons/jetbrains.svg" alt="JetBrains" width="28"><br>
<a href="#tooling"><b>IDE plugins</b></a> for VS Code and JetBrains
</p>
<p>
<img src="docs/icons/nodedotjs.svg" alt="Node.js" width="28">&nbsp;<img src="docs/icons/bun.svg" alt="Bun" width="28"><br>
<b>Runs on</b> Node.js and <a href="https://jakubkorytko.github.io/PigletJS/#/Getting_started?id=bun">Bun</a>
</p>
</td>
</tr>
</table>

## Quick start

You need Node.js 20.11 or newer, or [Bun 1.4 or newer](https://jakubkorytko.github.io/PigletJS/#/Getting_started?id=bun). In an empty project directory:

```bash
npx pigletjs
node pig.mjs
```

`node pig.mjs` runs the app in development mode, `node pig.mjs --prod` in production mode. `npx pigletjs --yes` skips the questions and sets up the example app, add `--template=none` to install only the framework. `npx pigletjs --source` keeps the framework source in `PigletJS/` instead of a minified copy, see [Getting started](https://jakubkorytko.github.io/PigletJS/#/Getting_started) for all the options.

The setup also adds `dev`, `start` and `build` scripts to `package.json`, so `npm run dev` does the same as `node pig.mjs`.

## Production

```bash
node pig.mjs build    # compile the app ahead of time (npm run build)
node pig.mjs --prod   # run it in production mode (npm start)
```

Production mode runs one process, with compression, caching and security headers. `PORT` and `HOST` come from the environment. See [Production](https://jakubkorytko.github.io/PigletJS/#/Production) for the details.

## Tooling

**Editors.** The VS Code extension (`ide/vscode`) and the WebStorm and IntelliJ IDEA plugin (`ide/jetbrains`) give `.pig.html` highlighting, snippets, component and state completion, hover docs and Go to Definition on component tags. Both install from a file, see [Editor support](https://jakubkorytko.github.io/PigletJS/#/Getting_started?id=editors).

![PigletJS in WebStorm and VS Code](docs/ides.png)

**Browser extension.** A DevTools panel shows the component tree and the state of a running app (own state, Litter and Herd) and lets you edit it. Chrome loads it unpacked from `extension/`, Firefox installs the signed file from the [releases](https://github.com/JakubKorytko/PigletJS/releases). See the [docs](https://jakubkorytko.github.io/PigletJS/#/Browser_extension).

![Browser extension in action](docs/extension.gif)

## Why PigletJS?

It is important to understand why PigletJS was created and what problems it solves but also when it is not the best choice for your project.

PigletJS is a JavaScript framework that allows you to create web applications **with no runtime dependencies**: no `npm install`, no bundler and no `node_modules` folder in your project.

It is designed to be **simple, lightweight, and easy to use**, while still providing powerful features that allow you to create complex applications.

<details>
<summary>Current features</summary>

- **No dependencies**: PigletJS has no runtime dependencies, so there is no `npm install` step and no `node_modules` folder. npm is only one of the ways to run the setup (`npx pigletjs`).
- **No build step to develop**: `node pig.mjs` starts the app right away. An ahead-of-time build (`node pig.mjs build`) is optional and is meant for production.
- **Component-Based Architecture**: Build your application using reusable and maintainable components.
- **Custom Web Components**: Easily create custom elements and manage them with the framework's internal tooling.
- **Real-Time Hot Reloading**: Automatically reloads components during development for faster feedback.
- **State Management**: Integrated state tracking and management to keep your components in sync.
- **Custom Route Handlers**: Seamless integration for custom routes such as API endpoints, components, and pages.
- **Built-In Development Server**: Includes a server that watches for file changes and reloads the application automatically.
- **Modern web standards**: Built on modern web standards including custom elements, view transitions, but ensuring compatibility with older browsers (not all though, bye bye IE11).
- **Small size**: PigletJS is designed to be lightweight, with a small footprint that makes it easy to include in your projects. In production mode the browser downloads about **28 KB** of framework code (Brotli, about 78 KB unpacked), measured on the first load of the example app. See [Production](https://jakubkorytko.github.io/PigletJS/#/Production).

</details>

### Okay then, it is simple, small, and easy to use, but why should I use it instead of other frameworks?

You shouldn't. PigletJS is not meant to replace other frameworks like React, Vue, or Angular.
It is designed to be a lightweight alternative for projects that do not require the full power of these frameworks.
There is no way that a framework that is so small and simple can compete with the big players in the field.
It is meant to be used in projects where you want to have a simple and easy-to-use framework that needs no bundler, no `node_modules` and no build step to develop.

**It is a good choice for small to medium-sized projects, prototypes, or when you want to quickly create a web application without the overhead of a full-fledged framework.**

**It is also a good choice for projects where you want to have full control over the code and do not want to rely on third-party libraries or frameworks.**

**It is not meant to be used in large-scale applications or projects (please, do not use it in such projects, it is not ready for that yet, I personally would not use it in such projects either).**

Also, be aware that PigletJS is still in development, and I wouldn't recommend using it in production yet.
It lacks security features, such as CSRF protection, and it is not fully tested in all browsers.

Right now, it should be used:

- For learning purposes, to understand how web components and custom elements work or how frameworks work in general.
- For portfolio projects, small projects, or projects with no user authentication, sensitive data, or other security concerns.
- For any static websites with no user input, such as blogs, documentation sites, or landing pages.

## License

PigletJS is open-source software licensed under the MIT License. See the [LICENSE](LICENSE) file for more details.
