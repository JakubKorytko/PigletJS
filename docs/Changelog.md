# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Extension styling
- Custom transition view animations
- Context API
- Better server status view
- Customizable NotFound page
- NPM & Chrome web store
- A directory named after a component can hold `index.pig.html`, `index.pig.mjs`, and `index.pig.css`
- `resolvePath` in component scripts turns `@/` paths into server URLs
- NavLink can be reached with Tab, followed with Enter or Space, and marks the current page with aria-current

### Fixed

- Cloning a component copies nested PigletJS components as new instances, including hidden RenderIf content and KinderGarten slot contents
- Cloning a fragment component keeps host children that still sit in the fragment's KinderGarten
- Attribute reads are case-insensitive, so an HTML-parsed `username` is visible as `userName`
- `RenderIf` follows the last value when a state changes several times in one tick (`true` then `false` hides the content)
- A component that observes a Herd value stops being notified after it unmounts, so a page that comes back with the same key subscribes again
- An asynchronous component script finishes before its children mount, so attributes passed during that script are already set
- Pig SVG icon is no longer clipped at its edges and has no orange hairline along its black outline
- The index-file check uses the shared path helper
- Elements that got listeners from a component script are no longer kept alive by a global set
- `$element`/`$elements` only turn PascalCase tag names into component tags, so `button.navItemActive` works
- NavLink ignores keys typed inside its content
- When two navigations start close together, the last one is shown even when the response of the first one arrives later
- Components of earlier routes are removed from constructedComponents on route change, so they no longer stay in memory
- A failed fetch during navigation no longer replaces the shown page with the not found text
- A page of another layout opened right after a stale navigation is rendered with its own layout
- Back and Forward keep the query string of the route (`location.params`)
- A failed fetch of a page during navigation keeps the current page instead of throwing in the route chain
- Browser back and forward render a missing route instead of leaving the previous page on screen
- Building two pages at once no longer loses entries in `paths.json`
- A `Layout.pig.html` without a `<content>` block is skipped instead of building a page with the text `undefined`
- Pig.html tags that only start with `App` (for example `<AppNavbar />`) are no longer turned into a second `app-root`

## 0.0.1 (2025-06-09)

### Added

- Initial release of PigletJS
