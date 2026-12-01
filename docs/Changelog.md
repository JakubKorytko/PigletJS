# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Asynchronous render callbacks
- Extension styling
- Custom transition view animations
- Support for `index.pig.{ext}` files
- Context API
- Better server status view
- Customizable NotFound page
- NPM & Chrome web store

### Fixed

- Cloning a component copies nested PigletJS components as new instances, including hidden RenderIf content and KinderGarten slot contents
- Cloning a fragment component keeps host children that still sit in the fragment's KinderGarten
- Attribute reads are case-insensitive, so an HTML-parsed `username` is visible as `userName`

## 0.0.1 (2025-06-09)

### Added

- Initial release of PigletJS
