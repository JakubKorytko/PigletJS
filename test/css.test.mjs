import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

// libs/helpers.mjs needs the import aliases, so the function is cut out of the source
const source = fs.readFileSync(
  new URL("../libs/helpers.mjs", import.meta.url),
  "utf8",
);
const text = source.match(
  /function convertSelectorsPascalToSnake[\s\S]*?\n}\n/,
)[0];
const convert = new Function(
  `${text}; return convertSelectorsPascalToSnake;`,
)();

test("component selectors become tag names", () => {
  assert.equal(
    convert("MyButton > FancyThing { margin: 0; }"),
    "my-button > fancy-thing { margin: 0; }",
  );
});

test("declaration values keep their case", () => {
  const css = `.a { background: url(Img/Logo.png); font-family: Helvetica; content: "Hi"; }\nCard { color: Red; }`;
  assert.equal(
    convert(css),
    `.a { background: url(Img/Logo.png); font-family: Helvetica; content: "Hi"; }\ncard { color: Red; }`,
  );
});
