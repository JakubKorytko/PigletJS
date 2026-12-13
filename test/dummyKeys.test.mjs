import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

// The class is a browser module, so it is evaluated here with stand-ins for its imports and the DOM.
function loadDummyComponent() {
  const file = new URL(
    "../browser/classes/ReactiveDummyComponent.mjs",
    import.meta.url,
  );
  const source = fs
    .readFileSync(file, "utf8")
    .replace(/^import[\s\S]*?;$/gm, "")
    .replace("export default", "return");

  class Element {
    classList = { add() {} };
    append() {}
  }

  return new Function(
    "HTMLElement",
    "setNativeAttributes",
    "withCaseInsensitiveKeys",
    "useObserver",
    "document",
    source,
  )(
    Element,
    () => {},
    (attrs) => attrs,
    () => {},
    { createElement: () => ({ setAttribute() {} }) },
  );
}

test("elements created at the same moment get different keys", () => {
  const Dummy = loadDummyComponent();
  const keys = Array.from({ length: 5000 }, () => new Dummy().__componentKey);

  assert.equal(new Set(keys).size, keys.length);
});
