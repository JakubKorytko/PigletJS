## Structure of a PigletJS Application :id=structure

<p id="top" style="position: absolute; top: -50px"></p>

Structure of a PigletJS application is designed to be simple and intuitive, allowing you to easily manage your web application files:

```
# PigletJS Application Structure

(Your application directory)
├── src/               # Source code for your PigletJS application
│  ├── components/     # Custom components for reuse across pages
│  ├── modules/        # JavaScript modules for reusable code
│  ├── pages/          # Pages of your web application
│  ├── public/         # Public assets like images, fonts, etc.
│  └── App.pig.html    # Routing entry point for your application
├── server/            # Server-side code for your PigletJS application
│   ├── index.mjs
│   └── api/           # API controllers for handling requests
└── Pig.html           # Main entry point for your PigletJS application

```

Of course, you can add more directories and files as needed, but this structure provides a solid foundation for your PigletJS application.

## Routing & Entry Point :id=routing-entry-point

PigletJS uses a simple routing mechanism to handle different paths in your application inside `App.pig.html`. in the `src` directory.
It also uses a file that serves as the main entry point for your application, which is `Pig.html` in the root of your project.

Both files are essential for defining the structure and behavior of your PigletJS application.

### Pig.html :id=pig-html

The `Pig.html` file is the main entry point of your PigletJS application. It is where you define the root component of your application, which is `<App />`.
In this file you can define the overall structure of your application, including the `<head>` and `<body>` sections with styles and scripts that should be applied globally.

**Note:**

- Components inside this file are not processed by PigletJS, so you can use standard HTML elements and attributes.
- Components are not aware of styles nor scripts defined here, so you need to use tags inside components to apply styles or scripts to them.

```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>My PigletJS App</title>
    <link rel="icon" href="/public/favicon.ico" />
    <link rel="stylesheet" href="/public/styles.css" />
  </head>
  <body>
    <App />
    <script type="module" src="/public/ads.js"></script>
  </body>
</html>
```

### App.pig.html :id=app-pig-html

The `App.pig.html` file is the file where you define the routing for your PigletJS application.
Everything is wrapped by `<routes>` component, which is responsible for handling the routing logic and rendering the appropriate components based on the current URL path.

To define a route, you can use the `<route>` component, which takes a `value` attribute that specifies the URL path for the route.
Inside the `<route>` component, you can define component that should be rendered when the route is matched.

```html
<routes>
  <route value="/">
    <HomePage />
  </route>
  <route value="/about">
    <AboutPage />
  </route>
  <route value="/contact">
    <ContactPage />
  </route>
</routes>
```

A route value ending in `*` is a catch-all, for example `*` or `/docs/*`. See the [NotFound page](#notfound-page) for how it is picked.

A file in `src/pages` that has no route in `App.pig.html` is never shown, so the build and the dev server print a warning with its path. `Layout.pig.html` and `NotFound.pig.html` files are not routes and are left out of that check.

## Web

Everything for web purposes is located in the `src` directory, which is the main source directory for your PigletJS application.

<p id="components" style="position: absolute;"></p>

### Pages & components :id=pages-components

PigletJS applications are structured around pages and components, which are defined in the `src/pages` and `src/components` directories, respectively.
This structure allows you to organize your application into reusable and modular parts.
In practice, both pages and components share the same structure and can be used interchangeably.

#### Naming convention

In PigletJS, pages and components are named using the `.pig.html` extension, which indicates that they are PigletJS components.
This extension is used for both pages and components, allowing you to create a consistent naming convention across your application.

If you want to extract styles or scripts from a page or component, you can use the `.pig.css` and `.pig.mjs` extensions, respectively with the same name as the page or component.
PigletJS will automatically merge files with the same name but different extensions into a single component.

The same component can also be a directory. The files inside it are named `index.pig.{ext}`:

```
src/
  components/
    CustomComponent/
      index.pig.html
      index.pig.mjs
      index.pig.css
```

This is the component `CustomComponent`, the same as with `CustomComponent.pig.html`, `CustomComponent.pig.mjs` and `CustomComponent.pig.css` side by side. The same works under `src/pages`.

A named file such as `CustomComponent.pig.html` still works. If both forms exist for one name inside `src/pages`, or inside `src/components`, the named file is the one that is used. `src/App.pig.html` is not a component file and does not take that name. An `index.pig.html` placed directly in `src/pages` or `src/components` is still the component `Index`.

This allows you to keep your styles and scripts organized and separate from the HTML structure of your pages and components.

Every page or component needs to have PascalCase name, which is the standard naming convention for custom elements in HTML.
It is also required for names to have at least two parts (e.g. `MyComponent` or `MyPage`), which is another requirement for custom elements in HTML. A name of one word (`Card`) is not loaded by the browser, so the build prints a warning for it and the page fails with `"card" is not a valid custom element name` in the browser console. `Layout` and `App` are the exceptions, they are not custom elements.

Two files that give the same component name, also when they differ in letter case only (`TwinBox` and `twinbox`), write the same build files, and on Windows and macOS they would overwrite each other. The build prints a warning, so rename one of them.

The structure of both pages and components directories is flexible, and you can organize them as you see fit.
PigletJS will automatically discover and register all pages and components in the `src/pages` and `src/components` directories, respectively.
That, however, provides one limitation: you cannot use the same name for more than one page or component, as PigletJS will not be able to distinguish between them.

The only exception to this rule are [Layouts](Structure#layouts), which are special pages that define the layout for other pages in the same directory.

#### Structure of a page or component

A typical page or component in PigletJS has the following structure:

```html
<content>
  <!-- This is where the main content of the page or component goes -->
  <h1>My Page or Component</h1>
  <p>This is a simple example of a PigletJS page or component.</p>
</content>

<script>
  // This is where you can add JavaScript code for the page or component
  console.log("This is a PigletJS page or component.");
</script>

<style>
  /* This is where you can add styles for the page or component */
  h1 {
    color: blue;
  }
  p {
    font-size: 16px;
  }
</style>
```

#### Asynchronous scripts

A script runs synchronously by default: when it returns, the component is ready and its children mount right away.
Put `"use async";` at the top of the script to use `await` at its top level:

```html
<script>
  "use async";

  const response = await fetch("/api/pigs");
  const pigs = await response.json();
  console.log(pigs.length);
</script>
```

PigletJS waits for such a script to finish before it mounts the child components, so a child does not render before its parent has the data.
Attributes passed to a child during that wait, including after an `await`, are already set when the child mounts.
`$onBeforeUpdate` and `$onAfterUpdate` stay synchronous.

There is also a special `<script>` tag with `type="application/json"` that can be used to define metadata for the page or component.
This allows for IDE and editor integrations to provide better support for PigletJS components, such as autocompletion and syntax highlighting.
Metadata is a type of `element` object in `contributions.html.elements` object from web-components web-types specification.

[You can read more about it in the web-types specification](https://plugins.jetbrains.com/docs/intellij/websymbols-web-types.html#web-components)

```html
<script type="application/json">
  {
    "name": "MyPageOrComponent",
    "description": "This is a simple example of a PigletJS page or component.",
    "attributes": [
      {
        "name": "exampleAttribute",
        "type": "string",
        "description": "An example attribute for the page or component."
      }
    ]
  }
</script>
```

### Modules

Modules in PigletJS are JavaScript files that contain reusable code, such as functions, classes, or constants.
You can import these modules into your PigletJS components or scripts to use their functionality.
It can be any JavaScript module with `.pig.mjs` extension, which is a PigletJS-specific extension for JavaScript modules.

```javascript
// Example of a module in PigletJS, saved as src/modules/greet.pig.mjs
export function greet(name) {
  return `Hello, ${name}!`;
}
```

```html
<!-- Example of using a module in a PigletJS component -->
<content>
  <h1>Custom component</h1>
</content>

<script>
  import { greet } from "/modules/greet.pig";

  const greeting = greet("World");
  console.log(greeting); // Outputs: Hello, World!
</script>
```

As in the example above, modules are imported from the `/modules/` route and the extension (aside from `.pig`) is not required.

### Public

PigletJS provides a `public` folder for static assets that are served directly by the server. This is useful for files that do not require any processing or transformation, such as images, fonts, and other static files.

The structure of the `public` folder is flexible, and you can organize it as you see fit. However, it is recommended to follow a common structure for better organization and maintainability.

To access public assets in your PigletJS application, you can use the `/public` prefix in the URL. For example, if you have an image named `logo.png` in the `public/images` directory, you can access it via the URL `/public/images/logo.png`.

Hidden files and directories (names that start with a dot) are not served, except `.well-known` at the top of `public`, which is where files such as `security.txt` belong. A symbolic link or junction that leads outside of `public` is not followed, so a link to a shared folder elsewhere on disk does not work. The same rules apply to `src/modules`.
It is supported by PigletJS's built-in methods and components.

### `{...}.pig.css`

The `.pig.css` extension is used to mark CSS special file that is processed by PigletJS and allows you to use component names in your CSS selectors.

```css
CustomComponent {
  color: red;
  &:hover {
    color: blue;
  }
}

main .some-class {
  NestedComponent {
    background-color: yellow;
  }
}
```

### Layouts

Each directory in the `src/pages` directory can have a `Layout.pig.html` file that defines the layout for every page in that directory.
If a directory do not have a `Layout.pig.html` file, it will recursively look for a `Layout.pig.html` file in the parent directories until it finds one or reaches the root of the `src/pages` directory.
This allows you to create a consistent layout for all pages in a specific section of your application, while still allowing for custom layouts on individual pages.

For now, it is not possible to use JS scripts in the `Layout.pig.html` file, and it is not certain if it will be supported in the future.
There is also no support for separate `Layout.pig.css` file, so you should include styles directly in the `Layout.pig.html` file.

#### Structure of layout file

The `Layout.pig.html` file should have the following structure:

```html
<content>
  <!-- This is where the page content will be rendered -->
  <AppContent />
  <!-- You can add any other components or elements that should be part of the layout -->
</content>

<style>
  /* Add any styles that should be applied to the layout */
</style>
```

You can reference `AppContent` in your styles to apply styles to the page content.
Layout files are excluded from view transitions, so you can use them to define the structure of your pages without affecting the transitions between them.

### NotFound page :id=notfound-page

PigletJS shows a NotFound page when a user opens a path that no route matches. You can customize it in two ways.
PigletJS picks the page in this order:

1. A `*` route in `App.pig.html`. `<route value="*">` catches every unknown path, and `<route value="/docs/*">` catches `/docs` and everything below it. When more than one `*` route matches, the longest prefix wins.
2. The nearest `NotFound.pig.html` file, the same way layouts are found. PigletJS takes the URL path of the request and looks in the matching directory of `src/pages`, then in every parent directory up to `src/pages`. So `src/pages/docs/NotFound.pig.html` serves `/docs/missing`, and `src/pages/NotFound.pig.html` serves everything else.
3. The built-in `NotFound` page, a plain "Page Not Found" heading, if no `*` route and no `NotFound.pig.html` file applies.

```html
<routes>
  <route value="/">
    <HomePage />
  </route>
  <route value="/docs/*">
    <DocsNotFound />
  </route>
</routes>
```

The file must be named `NotFound.pig.html`. You can keep one in every directory of `src/pages`, each one is registered under its own name, so they never clash.
A nested file is registered as `NotFound` plus its directories, for example `src/pages/docs/NotFound.pig.html` becomes `NotFoundDocs`.
Its `NotFound.pig.css` and `NotFound.pig.mjs` are read from the same directory.
A new `NotFound.pig.html` file is picked up after the server restarts (press `s` in the console).

Every other rule that applies to pages also applies to the NotFound page, such as the structure of the page and the nearest `Layout.pig.html`.

```html
<content>
  <h1>404 Not Found</h1>
  <p>The page you are looking for does not exist.</p>
  <NavLink to="/">Go to Home</NavLink>
</content>

<script>
  // You can add any JavaScript code to handle the NotFound page logic
  console.log("This is the NotFound page.");
</script>

<style>
  /* Add any styles for the NotFound page */
  h1 {
    color: red;
  }
  p {
    font-size: 18px;
  }
</style>
```

## Server

PigletJS's server-side structure is designed to handle API requests and server-side logic.
It is located in the `server` directory of your PigletJS application.

### index.mjs

The only file that is required in the `server` directory is the `index.mjs` file,
which is the entry point for your server-side code.

It should import the `server` module from `@Piglet/libs/server` and start the server on a specified port.

```javascript
import server from "@Piglet/libs/server";
import CONST from "@Piglet/misc/CONST";

server.listen(CONST.PORT, () => {
  console.log("Server is ready!");
});
```

Except for the `index.mjs` file, you can create any number of files in the `server` directory to handle your server-side logic.

### Middleware :id=middleware

`server.middleware` registers one callback that runs before the matched route handler.
`req.pigDescription` describes the request:

- `type` — `"Page"`, `"Api"`, `"File"`, `"Module"`, or `"Component:HTML"` / `"Component:Script"` / `"Component:Layout"`. Internal `/Piglet` requests omit `pigDescription`.
- `value` — for a page, the page component name (for example `"Home"`). For a component, the name with the `/component` prefix removed. For `Api`, `File` and `Module` requests, the path the controller works on: without the query string, percent escapes decoded, `..` and repeated slashes resolved, no trailing slash, and for `Api` in the letter case of the controller directory. Every spelling of a route (`/api/admin/`, `/api//admin`, `/api/ADMIN`) therefore gives the same `value`.
- `params` — query parameters. PigletJS cache-busting `noCache` is already removed.

If the callback ends the response or sends headers, PigletJS skips the route handler.
A `4xx` or `5xx` status cancels `$navigate` and fires `piglet:canceledByMiddleware`. The exception is a `404` that carries the app shell, which is what an unknown path gets: it renders the NotFound page, like a typed address. A middleware that answers `404` with plain text still cancels. History stays on the current path. A redirect is followed, and the client navigates to the final path. Browser back and forward still render the history path, because the URL has already changed.

```javascript
import server from "@Piglet/libs/server";

server.middleware((req, res) => {
  const description = req.pigDescription;
  if (description?.type === "Page" && description.value === "Admin") {
    res.statusCode = 401;
    res.end("Unauthorized");
  }
});
```

### API directory :id=api-directory

For API endpoints, you should create a directory named `api` inside the `server` directory.
This directory will contain your API controllers, which are responsible for handling API requests and returning responses.

API is based on the concept of controllers, which are JavaScript modules that export a function to handle the request and response.
The API directory has a directory-based routing system, which means that the directory structure of the `api` directory determines the API endpoints.

That means, if you have a directory structure like this:

```
server/
  api/
    users/
      controller.mjs
    products/
      controller.mjs
```

You can access the API endpoints as follows:

```
(HTTP method) /api/users
(HTTP method) /api/products
```

Or even better with PigletJS's `$api` function:

```javascript
const users = await $api("/users");
const products = await $api("/products");
```

#### Cross-site requests :id=api-cross-site

A request that changes state (`POST`, `PUT`, `PATCH`, `DELETE`) to `/api` is refused with `403` when a browser sends it from another site, because a page on that site could otherwise act with the cookies of your visitor. PigletJS compares the `Origin` header with the `Host` header of the request, and refuses a request that has no `Origin` but a `Sec-Fetch-Site` other than `same-origin` or `none`. Requests without these headers, like `curl` or a call from another server, pass.

If your API is meant to be called from another site, list its origin in the `ALLOWED_ORIGINS` environment variable, for example `ALLOWED_ORIGINS=https://app.example.com`. Behind a reverse proxy that changes the `Host` header, list your public origin in the same way.

### controller.mjs :id=controller-mjs

Each API endpoint should have a `controller.mjs` file that exports a function to handle the request and response.
For now, `get`, `post` and other HTTP methods should be handled in the same `controller.mjs` file
(of course, you can create separate files for each method if you prefer, but you will need to create a conditional check by yourself in the `controller.mjs` file).

```javascript
export default async (req, res) => {
  if (req.method === "GET") {
    // Handle GET request
    res.json({ message: "Hello from GET!" });
  } else if (req.method === "POST") {
    // Handle POST request
    const data = await req.json();
    res.json({ message: "Hello from POST!", data });
  } else {
    // Handle other methods
    res.status(405).json({ error: "Method not allowed" });
  }
};
```

**Note:** A variable declared at the top of a controller (or any other module in `server/`) lives as long as the server process, so it is kept between requests.
In development, saving a `.mjs` file in `server/` restarts the server and resets that data, other files (a database, for example) do not restart it.
