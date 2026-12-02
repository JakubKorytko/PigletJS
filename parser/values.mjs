/**
 * @type {{
 *   map: (name: string) => { _routes: string, _notFoundPages: string, _production: string },
 *   routes: Record<string, string>,
 *   routeAliases: Record<string, string>,
 *   notFoundPages: Record<string, string>,
 *   exportValues: string
 * }}
 */
const parserValuesRef = {
  map(name) {
    return {
      _routes: JSON.stringify(this.routeAliases),
      _notFoundPages: JSON.stringify(this.notFoundPages),
      _production: JSON.stringify(process.env.NODE_ENV === "production"),
    }[name];
  },
  routes: {},
  routeAliases: {},
  notFoundPages: {},
  exportValues: [
    "$attrs",
    "$onBeforeUpdate",
    "$onAfterUpdate",
    "$element",
    "$elements",
    "$reason",
    "$",
    "$P",
    "$B",
    "$$",
    "$$P",
    "$H",
    "$$H",
    "$L",
    "$$L",
    "$this",
    "$document",
    "out",
    "$navigate",
    "$api",
    "$types",
    "resolvePath",
  ].join(", "),
};

export default parserValuesRef;
