import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { minifyJS } from "../utils/minify.mjs";

const U2028 = "\u2028";

// Each source has to print the same output and exit the same way before and after minifying
const cases = [
  'if (1) /a  b/.test("a b") ? console.log("m") : console.log("n")',
  'let i=0; while(i++<1) /x  y/.test("x  y") && console.log("hit")',
  'for (let k=0;k<1;k++) /a  b/.test("a  b") && console.log("hit")',
  'if (1) /[ ]/.test(" ") ? console.log("A") : console.log("B")',
  'if (1) /[//]/.test("/") && console.log("hit")',
  'if (1) /a[/*]b/.test("a*b") && console.log("hit")',
  'const d\u{142}ugo\u{15b}\u{107}=8;console.log(d\u{142}ugo\u{15b}\u{107} / 2 + "a/b  c")',
  "const \u{e9}=8;console.log(\u{e9} / 2 + `a/b  c`)",
  'const \u{142}=8;console.log(\u{142} / 2, "see  http://x.y  z")',
  'console.log({valueOf(){return 8}} / 2 + "a/b  c")',
  'const s={of:8};console.log(s.of / 2 + "a/b  c")',
  'const s={return:8};console.log(s.return / 2 + "a/b  c")',
  'const s={new:8};console.log(s.new / 2 + "a/b  c")',
  'const o={do:8};console.log(o.do / 2 + "a/b  c")',
  'class A{static of=8};console.log(A.of / 2 + "a/b  c")',
  'console.log(5. / 2 + "a/b  c")',
  "let a=5,b=2;console.log(a<! --b, b)",
  "let a=5,b=2;console.log(a< !--b, b)",
  "// c" + U2028 + 'console.log("hit")',
  "let a=1; /* x */ console.log(a / 2 / 1)",
  'let x=3;console.log(x++ / 2 + "a/b  c")',
  'let x=3;console.log((x) / 3 + "a/b  c")',
  'let x=[6];console.log(x[0] / 3 + "a/b  c")',
  'function f(){return /a  b/.test("a  b")}console.log(f())',
  'const r=true?/a  b/:0;console.log(r.test("a  b"))',
  'const f=()=>/a  b/;console.log(f().test("a  b"))',
  'if (1) {}\n/a  b/.test("a  b") && console.log("blk")',
  'function g(){}\n/a  b/.test("a  b") && console.log("fn")',
  'const o={a:1}\n/2/ .test("2")',
  'const q={a:{b:8}};console.log(q.a.b / 2 + "a/b  c")',
  'const v=8;console.log(v /* c */ / 2 + "a/b  c")',
  'let t=2;console.log(t\n/ 2 + "a/b  c")',
  "console.log(typeof /a  b/, void /a  b/)",
  'let k=2;console.log(k in {2:1} ? /a  b/.test("a  b") : 0)',
  'for (const z of [1]) /a  b/.test("a  b") && console.log("of")',
  'async function h(){ for await (const z of [1]) /a  b/.test("a  b") && console.log("fa") } h()',
  'do /a  b/.test("a  b") && console.log("do"); while(0)',
  'if (0) ; else /a  b/.test("a  b") && console.log("else")',
  'switch (1) { case 1: /a  b/.test("a  b") && console.log("case") }',
  "const m=1;console.log(m\n++\nm)",
  'const w=(function(){return 8})() / 2; console.log(w + "a/b  c")',
  "console.log(`${ {a:8}.a / 2 }a/b  c`)",
  'console.log(`${ "}" }  ${ 1 / 2 }`)',
  'const e=8;console.log(e**2 / 2 + "a/b  c")',
  'const \u{1d4b3}=8;console.log(\u{1d4b3} / 2 + "a/b  c")',
  'let u=8;console.log(u?.toString() / 2 + "a/b  c")',
  'const y=1;console.log(y ? .5 / 1 + "a/b  c" : 0)',
  'const rx=/a  b/g;console.log(rx.source / 2 + "a/b  c")',
  'console.log(/a  b/.source / 2 + "a/b  c")',
  "let p=2,q=1;console.log(p+ +q, p- -q, p+ ++q, p- --q)",
  "let a=3;console.log(a-- >2, a)",
  'console.log(1 .toString() + "a/b  c", 1..toString())',
  'const lab=8;outer: for(;;){ console.log(lab / 2 + "a/b  c"); break outer }',
  'let g1=4;{ g1 }\n/2/ .test("2") && console.log("blockstmt")',
  'const aw=async()=>await /a  b/.test("a  b");aw().then(console.log)',
  'const arr=[1,2];console.log(arr.length / 2 + "a/b  c")',
  'console.log(((1)) / 2 + "a/b  c")',
  'function* gen(){ yield /a  b/ } console.log(gen().next().value.test("a  b"))',
  'let ob={f(){return 8}};console.log(ob.f() / 2 + "a/b  c")',
  'console.log("x" in {x:1} / 2)',
  "var a\u{301}=8;console.log(a\u{301} / 2) // glob /*\nconsole.log('kept');\n/* e */\nconsole.log('end')",
  "var a\u{200d}=8;console.log(a\u{200d} / 2) // glob /*\nconsole.log('kept');\n/* e */\nconsole.log('end')",
  "var \\u{61}=8;console.log(\\u{61} / 2) // glob /*\nconsole.log('kept');\n/* e */\nconsole.log('end')",
  "var \\u0061=8;console.log(\\u0061 / 2) // glob /*\nconsole.log('kept');\n/* e */\nconsole.log('end')",
  "var of=8;console.log(of / 2) // glob /*\nconsole.log('kept');\n/* e */\nconsole.log('end')",
  "var x=8;var a=x\u{a0}/ 2;console.log(a) // /*\nconsole.log('kept');\n/* e */\nconsole.log('end')",
  "var x=8;var a=x\u{2028}/ 2;console.log(a) // /*\nconsole.log('kept');\n/* e */\nconsole.log('end')",
  "var f=class{}\n/2;console.log(f) // x/*\nconsole.log('kept');\n/* e */\nconsole.log('end')",
  "var f=function(){}\n/2;console.log(f) // x/*\nconsole.log('kept');\n/* e */\nconsole.log('end')",
  "console.log(1 + +/a  b/.test('a  b'))",
  "console.log(1 - -/a  b/.test('a  b'))",
  "var a=1;console.log(a++ + /a  b/.test('a  b'))",
  "var a=1;console.log(a+++/a  b/.test('a  b'))",
  "var a=1;console.log(a++ / 2 + 'a/b  c')",
  "function f(){return /*\u{2028}*/ 5}console.log(f())",
  "var a=1,b=2;var c=a/*\u{2028}*/++b;console.log(c)",
  "for (const x of [8]) console.log(x / 2 + 'a/b  c')",
  "const of=[8]; for (const x of of) console.log(x / 2 + 'a/b  c')",
  "for (const x of /a  b/.exec('a  b')) console.log(x.length)",
  "var \u{e1}=8;console.log(\u{e1} / 2 + 'a/b  c')",
  "var o=8;\u{a0}console.log(o / 2 + 'a/b  c');\u{feff}",
  "function f(x){\n  return `${x.replace(/\"/g, '')}`\n}\nvar s = `a   b`;\nconsole.log(f('q\"'), s)",
  "function f(x){\n return `${/'/.test(x)}`\n}\nvar s = `a   b`;\nconsole.log(f(\"it's\"), s)",
  "function f(x){ return `${x /* don't */}` }\nvar s = `a   b`;\nconsole.log(f('z'), s)",
  "function f(x){ return `${/`/.test(x)}x` }\nvar s = `a   b`;\nconsole.log(f('`'), s)",
  "function f(x){ return `${x // it's\n}` }\nvar s = `a   b`;\nconsole.log(f('z'), s)",
  "class A{ #delete=8; m(){ return this.#delete / 2 + /a  b/.test('a  b') } }\nconsole.log(new A().m())",
  "class A{ #new=8; m(){ return this.#new / 2 + /a  b/.test('a  b') } }\nconsole.log(new A().m())",
  "class A{ #in=8; m(){ return this.#in / 2 + /a  b/.test('a  b') } }\nconsole.log(new A().m())",
  "var r = /a  b//* c */;console.log(r.source)",
  "var r = /a  b///c\n;console.log(r.source)",
  "var r = /x[/*]  y//* c */, s = 'a  b';console.log(r.source, s)",
  'var c=0;var v = c ? 1 : {valueOf(){return 8}} / 2; var w = "a  b".replace(/a  b/, "X"); console.log(v,w)',
  "var q=1; var z = q ? q ? 1 : 2 : {valueOf(){return 8}} / 2; console.log(z, /a  b/.test('a  b'))",
  "var q=0; var z = q ? 1 : q ? 2 : {valueOf(){return 8}} / 2; console.log(z, /a  b/.test('a  b'))",
  "var o={k:{valueOf(){return 8}} / 2, z:'a  b'};console.log(o.k, o.z, /a  b/.test('a  b'))",
  "switch(1){case 1:{}\n/a  b/.test('a  b') && console.log('case')}",
  "lbl: {}\n/a  b/.test('a  b') && console.log('lbl')",
  "var a=null;var b=a?.x ?? {valueOf(){return 8}};console.log(b / 2 + 'a/b  c')",
  "var a=null;var b=a?.x ? 1 : {valueOf(){return 8}} / 2;console.log(b, /a  b/.test('a  b'))",
  "var a=1;var r = a+ /*! c */+ /x  y/.test('x  y');console.log(r)",
  "console.log(`${[1,2].map(x => { return x * 2 }).join(',')}  ${ {a:1}.a }`)",
  "const t=`${/}/.test('}')}  z`;console.log(t)",
  "const t=`${`${/`/.test('`')}`}  z`;console.log(t)",
  'export default /a, b/.test("a, b") ? console.log("match") : console.log("no match");',
  "console.log(JSON.stringify([...await /a, b/.source]));",
  "console.log([...typeof /a  b/]);",
  "const q=[1., typeof /a  b/, 1.5 in {}]; console.log(q);",
  "console.log(5. in {}, void /a  b/.test('a  b'));",
  'Object.defineProperty(RegExp.prototype,"zz",{get(){return 0},set(){console.log(this.source)}});\n++/a, b/.zz;',
  'Object.defineProperty(RegExp.prototype,"zz",{get(){return 0},set(){console.log(this.source)}});\nvar t=1\n++/a, b/.zz;',
  'let a\n/a, b/.test("a, b") ? console.log("match") : console.log("no match")',
  'const a\n/a  b/.test("a  b") && console.log("const")',
  'debugger\n/a  b/.test("a  b") && console.log("dbg")',
  "var f = function () {} / 2; console.log('a / b  c');",
  "var k = class {} / 2; console.log('a / b  c');",
  "var k = class A extends Object {} / 2; console.log('a / b  c');",
  "var f = async function () {} / 2; console.log('a / b  c');",
  "var o = {m: function () {} / 2, n: 'a  b'}; console.log(o.n, /a  b/.test('a  b'));",
  "function g(){}\n/a  b/.test('a  b') && console.log('decl')",
  "class Z{}\n/a  b/.test('a  b') && console.log('cdecl')",
  "async function g2(){}\n/a  b/.test('a  b') && console.log('adecl')",
  "if (1) { var h = function(){ return 8 } } console.log(h() / 2 + 'a/b  c')",
  "var n=1, m=[2]; console.log(n++ / 2, --m[0] / 2, 'a/b  c')",
  "var a=1; var b=a\n++a\n/a  b/.test('a  b') && console.log('pre')",
];

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "piglet-minify-"));

const run = (name, code) => {
  const file = path.join(tmp, `${name}.mjs`);
  fs.writeFileSync(file, code);
  const result = spawnSync(process.execPath, [file], { encoding: "utf8" });
  return `${result.status}|${result.stdout}`;
};

test("minified code behaves like the source", { timeout: 120000 }, () => {
  const diverging = [];
  cases.forEach((source, index) => {
    const before = run(`case${index}`, source);
    const after = run(`min${index}`, minifyJS(source));
    if (before !== after) diverging.push(source);
  });
  fs.rmSync(tmp, { recursive: true, force: true });
  assert.deepEqual(diverging, []);
});
