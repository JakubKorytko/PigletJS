# Contributing

PigletJS has no dependencies, and the repository keeps it that way: the tools below run through `npx`.

## Setup

You need Node.js 20.11 or newer.

```bash
git clone https://github.com/JakubKorytko/PigletJS.git
cd PigletJS
npm test
```

## Before a pull request

- `npm test` runs the unit tests and an end to end run of the example app (setup, build, start).
- `npm run lint` and `npm run format:check` have to pass, `npm run format` fixes the formatting.
- `npm run typecheck` runs `tsc` on a temporary copy of the sources, where the `@Parser` marker lines are plain code, and has to report no errors. It installs `typescript` and `@types/node` once into the system temp directory. Globals that exist only at runtime (`console.pig`, `console.msg` and others) are declared in `scripts/typecheck-globals.d.ts`. The same check runs inside `npm test`.
- One problem per commit, with a short conventional message (`fix: ...`, `feat: ...`, `docs: ...`).
- A change in behaviour comes with its entry in `docs/Changelog.md` and the docs it touches.
- A comment says why in one line. Code that needs more explanation is better off with a name.

## Where things are

| Directory                         | Contents                                                    |
| --------------------------------- | ----------------------------------------------------------- |
| `browser/`                        | the code that runs in the page (components, state, routing) |
| `controllers/`, `libs/`, `utils/` | the development and production server                       |
| `parser/`                         | the `.pig.html` compiler                                    |
| `builder/`, `bin/`                | the setup (`npx pigletjs`)                                  |
| `watcher/`                        | the development launcher with hot reload                    |
| `extension/`, `ide/`              | the browser extension and the editor plugins                |
