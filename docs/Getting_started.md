## Why PigletJS? :id=why-pigletjs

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
- **Small size**: PigletJS is designed to be lightweight, with a small footprint that makes it easy to include in your projects. In production mode the browser downloads about **28 KB** of framework code (Brotli, about 78 KB unpacked), measured on the first load of the example app. See [Production](Production#top).
</details>

### Okay then, it is simple, small, and easy to use, but why should I use it instead of other frameworks? :id=why-pigletjs-2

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

## Getting started with PigletJS :id=getting-started

**If you are new to PigletJS, it is recommended to select all optional features when running the setup script.**
**This will let you create your first PigletJS application with all the features available, and you can then remove the ones you do not need.**

### There are two ways to get started with PigletJS:

#### Starting with full template :id=full-template

You can start with an example application template that is provided in the repository.
It is a good way to see how PigletJS works and if the framework is a good fit for your project or if you just want to try it out.
You can do this by running the setup script and selecting the `Showcase example app` template when prompted.
Then you can simply browse the code and see how it works in practice.

#### Starting with a blank project :id=blank-project

After the installation, there is a [Your first PigletJS app](#your-first-pigletjs-app) tutorial that will guide you through the process of creating your first PigletJS application from scratch.
You can follow the steps in the tutorial to create a simple application that demonstrates the basic features of PigletJS.

You can select `Directories structure only` or `No template at all` when running the setup script - depending on whether you want to have a basic directory structure or not.
The tutorial below assumes that you have selected `No template at all`, so you will have a blank project to start with.

## Installation :id=installation

PigletJS has no dependencies to install, so you only need Node.js 20.11 or newer (npm is optional) or [Bun](#bun), and then you can simply:

1. Clone the repository into your project directory:

   ```bash
   git clone https://github.com/JakubKorytko/PigletJS.git
   ```

1. Run the setup script to build the project (**run this command in your project directory**):

   ```bash
   node PigletJS/setup.mjs
   ```

1. Finish the setup by following the instructions in the terminal.

The example app that the setup creates looks like this:

![The example app](app-shared.png)

For a larger app, see [EcoCity](https://ecocity.korytko.dev/), an example app built with PigletJS.

The package is also on npm under the name `pigletjs`, so the same setup runs without cloning, in an empty project directory:

```bash
npx pigletjs
```

Add `--source` (`npx pigletjs --source`) to keep the framework source: it is copied into a `PigletJS` directory of your project and is not minified. By default the project gets a minified copy in `piglet/`. Both layouts start with `node pig.mjs`.

### Bun :id=bun

PigletJS also runs on Bun 1.4 or newer:

```bash
bunx --bun pigletjs
bun run dev
```

Without `--bun`, `bunx` runs the setup with Node.js and the scripts it writes use `node`.

Bun resolves `@Piglet/` only through the project config, so keep the `jsconfig.json` that the setup creates. When the project has a `tsconfig.json`, Bun reads that file instead, so add the path there:

```json
{
  "compilerOptions": {
    "paths": {
      "@Piglet/*": ["./piglet/*"]
    }
  }
}
```

Server code that imports through `@/` needs `"@/*": ["./*"]` in the same place.

### Setup options :id=setup-options

The setup asks its questions in the terminal. For scripts and CI, give the answers as options and no question is asked:

| Option | Effect |
| --- | --- |
| `--yes`, `-y` | no questions, use the defaults |
| `--template=<name>` | `example` (default), `structure` or `none` |
| `--extension` | copy the browser extension into the project |
| `--hosts` | add `piglet.js` to the hosts file (needs admin rights) |
| `--files=<list>` | config files to copy: `all` (default), `none` or a comma separated list of `jsconfig.json`, `package.json`, `.gitignore` |
| `--no-scripts` | do not add the `dev`, `start` and `build` scripts to `package.json` (added by default) |
| `--ignore-framework` | add `/piglet/` to `.gitignore` (see [Not committing piglet/](#ignore-framework)) |
| `--cwd=<dir>` | set up the project in `<dir>` |
| `--source` | keep the framework source in `PigletJS/`, no questions. `--template` and `--no-scripts` also apply |
| `--help`, `--version` | print the usage or the version |

```bash
npx pigletjs --yes --template=none --files=package.json,.gitignore
```

The scripts are added to your `package.json` too, when it exists: only the ones you do not have yet, the others stay as they are. After the setup, `npm run dev` starts the app, `npm run build` makes the [production build](Production) and `npm start` runs it.

#### Not committing piglet/ :id=ignore-framework

By default `piglet/` (the minified framework copy) is meant to be committed, so a fresh clone runs with `npm run dev`. If you prefer to keep it out of git, set `--ignore-framework` (or tick the question in the setup) and install it again after a clone and on deploy:

```bash
npx pigletjs@<version> --template=none --files=none
```

Use the version of the framework you built the project with, the setup prints it. Pinning it keeps every machine on the same framework copy.

#### Checking piglet/ :id=install-check

The setup records the version and a hash of every file in `piglet/.install.json`. When you start development mode (`node pig.mjs`) it:

- prints one line when a file of `piglet/` differs from the install (edited, added or missing). Files you edited on purpose go into `piglet/.install-ignore`, one path per line like `libs/respond.mjs`, then they are not reported
- asks the npm registry for a newer version at most once a day, in the background, and prints one line when there is one. `PIGLET_NO_UPDATE_CHECK=1` or `CI` in the environment turns the request off

`node pig.mjs --reinstall` installs the recorded version again, which drops your edits of `piglet/`. `node pig.mjs --reinstall=latest` installs the newest version. Your own files are not touched. The check does not run in production mode or with `--source`.

Without a terminal and without any of these options the setup prints the usage and exits with code `2`. Cancelling the questions (`Esc`) exits with code `130`, a failure with code `1`.

### Editor support :id=editors

The repository has a VS Code extension (`ide/vscode`) and a JetBrains plugin (`ide/jetbrains`). Neither is published, both install from a file:

- VS Code: `code --install-extension ide/vscode/pigletjs-0.1.2.vsix` (build it with `npx @vscode/vsce package --no-dependencies` in `ide/vscode`).
- WebStorm and IntelliJ IDEA: build with `./gradlew buildPlugin` in `ide/jetbrains` (needs a local IDE and its bundled JDK as the toolchain, see its README), then Settings, Plugins, Install Plugin from Disk, and pick `build/distributions/pigletjs-jetbrains-0.1.2.zip`.

## Configuration :id=configuration

PigletJS has a simple configuration for enabling or disabling debugging features.
You can configure the framework by creating a special script tag in `Pig.html` file, which is the main entry point of your application.

```html
<script type="application/json" id="piglet-config">
  {
    "allowDebugging": boolean, // Allow extension to read tree + write & read state (default: true)
    "enableCoreLogs": {
      "info": boolean, // Enable info logs (default: false)
      "warn": boolean, // Enable warning logs (default: true)
      "error": boolean // Enable error logs (default: true)
    }
  }
</script>
```

**Note:** If you edit only part of `enableCoreLogs` object, the other properties will be set to `false`.

## Your first PigletJS app :id=your-first-pigletjs-app

In this section, we will create a simple PigletJS application that demonstrates the basic features of the framework.
I assume that you have selected no template when running the setup script, so you will have a blank project to start with.

### Step 1: Create the server script

We need to create a server script that will start the PigletJS server and serve our application.
Create a directory named `server` in the root of your project directory, and then create a file named `index.mjs` inside it.

```javascript
/** server/index.mjs */
/** We need to import the PigletJS server module */
import server from "@Piglet/libs/server";

server.listen(2137, () => {
  console.log("Server is ready!");
});
```

We will not create any API endpoints for this simple application, but you can do so by creating a directory named `api` inside the `server` directory and adding your API controllers there.
Read more about the server structure in the [API Endpoints](Structure#api-directory) documentation.

### Step 2: Create the main component

Then, we need to create the main component of our application.
Create a new file named `Pig.html` in the root of your project directory.
Let's make it as simple as possible:

```html
<!-- Pig.html -->
<!DOCTYPE html>
<html>
  <head>
    <title>My PigletJS App</title>
  </head>
  <body>
    <!-- This is the root component of your application -->
    <App />
  </body>
</html>
```

### Step 3: Create the routing entry point

Next, we need to create the routing entry point for our application.

But before that, we need to create a directory named `src` in the root of your project directory.
We will place all our components and pages inside this directory.
Let's make a subdirectory named `pages` and another one named `components` inside the `src` directory.

Create a new file named `App.pig.html` in the `src` directory.

```html
<!-- src/App.pig.html -->
<routes>
  <route value="/">
    <HomePage />
  </route>
</routes>
```

Here we define a route named `/`, which will be the main page of our application.
We need to create a `HomePage` component that will be rendered when the user navigates to this route.

**Note:** Do not put any comments or other elements inside the `<routes>` tag and `<route>` tag, as it will break the routing system.

### Step 4: Create the Home page

We have defined a route, but we need to create the actual page that will be rendered when the user navigates to the `/` route.
Create a new file named `HomePage.pig.html` in the `src/pages` directory.

**Every pig component and page must have a `.pig.html` extension, so PigletJS can recognize it.**

```html
<!-- src/pages/HomePage.pig.html -->
<content>
  <h1>Welcome to my PigletJS app!</h1>
  <p>This is a simple application built with PigletJS.</p>
  <ButtonClicker />
</content>
```

As you can see, we have created a simple page that displays a welcome message and a button.
Now we need to create the `ButtonClicker` component that will handle the button click event.

### Step 5: Create the ButtonClicker component

Create a new file named `ButtonClicker.pig.html` in the `src/components` directory.

```html
<!-- src/components/ButtonClicker.pig.html -->
<content>
  <button>Click me!</button>
  <output></output>
</content>

<script>
  // We create a new state value to store the number of clicks, $$ is used to set the initial value
  $P.clickCount = $$(0);

  // We create a ref to detect a first render
  $B.firstRender = $$(true);

  // We update the output element with the new click count on every render
  // $element is a special function that returns the DOM element with the given selector
  // We have only one button and output element in this component, so we can use simple selectors
  $element("output").textContent =
    `You clicked the button ${$P.clickCount} times!`;

  // We add an event listener to the button that will increment the click count
  // But we want to add it only on first render to not stack them
  if ($B.firstRender) {
    $element("button").on("click", () => {
      $P.clickCount++; // Increment the click count
    });
    // Not a first render anymore
    $B.firstRender = false;
  }
</script>
```

### Step 6: Run the application

Now we have everything set up, and we can run our application.
To do this, run the following command in your project directory:

```bash
node pig.mjs
```

This will start the PigletJS server in development mode, with hot reload, and serve your application on `http://localhost:2137` (or http://piglet.js:2137 if you have added the host entry during the setup script). To run it without the watcher and dev tools use `node pig.mjs --prod`, see [Production](Production).

### Reaching the dev server from other devices :id=dev-network

The dev server listens on `127.0.0.1` only, so another device on your network cannot reach it. To open it from a phone, start it with `HOST=0.0.0.0 node pig.mjs` and use the IP address of your computer, for example `http://192.168.1.20:2137`.

The dev server answers only requests that use `localhost`, `*.localhost`, `piglet.js` or an IP address in the `Host` header, so a web page cannot read it by pointing its own name at your machine. For any other name (a name from your local network or a tunnel) list it in `ALLOWED_HOSTS`, comma separated, for example `ALLOWED_HOSTS=my-mac.local,*.example.test node pig.mjs`. At most 100 browsers can keep the live reload connection open at once.

### Server status :id=server-status

In an interactive terminal the dev server keeps one status screen instead of scrolling a new line for every file.

![Server status](new_server_status.png)

| Column | What shows up |
| --- | --- |
| Watcher | Directories and files the server is watching |
| Generated | Component name after a build |
| Errors | Failed builds, missing files, and other server errors |
| Updates | Address, reload hint, restart hint, and other status lines |

The bottom line shows how many browsers are connected and the port the server is bound to. The picture above is only the layout. Those two values come from the running server (port `2137` by default).

Press `r` to rebuild components and `s` to restart the server. Ctrl+C stops it. Those keys stay on the watcher process that `node pig.mjs` starts.

`console.log` and `console.error` from the server process are drawn into Updates and Errors, so a later log does not paint over the screen. If stdout is not a terminal, or you pipe it, PigletJS prints the same messages as normal lines and does not draw the screen.

### Step 7: Celebrate!

**Congratulations! You have created your first PigletJS application.**

You can now read the docs to learn more about PigletJS and its features, or you can start building your own applications using the framework.
