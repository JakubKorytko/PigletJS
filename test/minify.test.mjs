import { test } from "node:test";
import assert from "node:assert/strict";
import { minifyCSS, minifyJS } from "../utils/minify.mjs";

// The minified expression has to give the same result as the source
const same = (source) => {
  const run = (code) => JSON.stringify(new Function(`return ${code}`)());
  assert.equal(run(minifyJS(source)), run(source), minifyJS(source));
};

test("strings keep their spaces and comment-like text", () => {
  same(`("a  b" + 'c // d' + "/* e */")`);
});

test("template literals keep their text and expressions", () => {
  same("(function(){ const n = 2; return `a  ${n  +  1}  b // c`; })()");
});

test("regex literals keep their spaces", () => {
  same(
    "(function(){ const r = /a  b/; return [r.test('a  b'), r.test('a b')]; })()",
  );
});

test("a slash after a string, a template or ++ is a division", () => {
  same(`(function(){ let n = 4; const x = n++ / 2; return [x, "a/  b"]; })()`);
  same('(function(){ return `4` / 2 + "p/  q"; })()');
  same(`(function(){ return "8" / 2 + "p/  q"; })()`);
});

test("a < !--b keeps its space", () => {
  same("(function(){ let a = 1, b = 5; return [a < !--b, b]; })()");
});

test("line breaks survive, so automatic semicolons still work", () => {
  same("(function(){ let a = 1\nlet b = 2\nreturn a + b })()");
});

test("code gets smaller", () => {
  const source =
    "function  add ( a ,  b ) {\n  // adds\n  return a  +  b ;\n}\n";
  assert.ok(minifyJS(source).length < source.length);
});

test("css loses comments and spaces but keeps strings and urls", () => {
  const css = minifyCSS(
    `/* c */ .a  {  content: "x  y";  background: url( "i m.png" ) ; }`,
  );
  assert.ok(!css.includes("/* c */"));
  assert.ok(css.includes(`"x  y"`));
  assert.ok(css.includes("i m.png"));
});
