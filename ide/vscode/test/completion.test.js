"use strict";

// Headless check: runs extension.js against a stub vscode module and exercises both providers.
const Module = require("module");
const assert = require("assert");
const path = require("path");

class Position {
  constructor(line, character) { this.line = line; this.character = character; }
  translate(dl, dc) { return new Position(this.line + dl, this.character + dc); }
}
class Range { constructor(start, end) { this.start = start; this.end = end; } }
class CompletionItem { constructor(label, kind) { this.label = label; this.kind = kind; } }
class SnippetString { constructor(value) { this.value = value; } }
class MarkdownString { constructor(value) { this.value = value; } }
class Hover { constructor(contents, range) { this.contents = contents; this.range = range; } }

const providers = {};
const stub = {
  Position, Range, CompletionItem, SnippetString, MarkdownString, Hover,
  CompletionItemKind: { Class: 1, Property: 2, Keyword: 3, Variable: 4, Field: 5 },
  workspace: {
    findFiles: async (glob) => (glob === "**/*.pig.html" ? [{ fsPath: require("path").join(__dirname, "..", "..", "..", "templates", "exampleApp", "src", "components", "Navbar", "NavBar.pig.html") }] : []),
  },
  Uri: { file: (f) => ({ fsPath: f }) },
  Location: class Location { constructor(uri, pos) { this.uri = uri; this.pos = pos; } },
  languages: {
    registerCompletionItemProvider: (lang, p) => {
      if (typeof lang === "string") { providers.completion = p; providers.lang = lang; } else { providers.scriptState = p; providers.scriptSelector = lang; }
      return { dispose() {} };
    },
    registerHoverProvider: (lang, p) => { providers.hover = p; return { dispose() {} }; },
    registerDefinitionProvider: (lang, p) => { providers.definition = p; return { dispose() {} }; },
  },
};

const origLoad = Module._load;
Module._load = function (request, ...rest) {
  return request === "vscode" ? stub : origLoad.call(this, request, ...rest);
};

function makeDoc(text) {
  const lines = text.split("\n");
  const offsetAt = (p) => lines.slice(0, p.line).reduce((n, l) => n + l.length + 1, 0) + p.character;
  return {
    getText: (r) => (r ? text.slice(offsetAt(r.start), offsetAt(r.end)) : text),
    lineAt: (n) => ({ text: lines[typeof n === "number" ? n : n.line] }),
    getWordRangeAtPosition(p, re) {
      const line = lines[p.line];
      const g = new RegExp(re.source, "g");
      let m;
      while ((m = g.exec(line)) !== null) {
        if (p.character >= m.index && p.character <= m.index + m[0].length) {
          return new Range(new Position(p.line, m.index), new Position(p.line, m.index + m[0].length));
        }
        if (m[0].length === 0) g.lastIndex++;
      }
      return undefined;
    },
  };
}

// "|" marks the cursor.
function at(text) {
  const idx = text.indexOf("|");
  const clean = text.replace("|", "");
  const before = clean.slice(0, idx).split("\n");
  return [makeDoc(clean), new Position(before.length - 1, before[before.length - 1].length)];
}

const ext = require(path.join(__dirname, ".."));
ext.activate({ subscriptions: [] });
assert.strictEqual(providers.lang, "pig-html");

const labels = (items) => items.map((i) => i.label);

// Tag names after "<"
let items = providers.completion.provideCompletionItems(...at("<content>\n  <|\n</content>"));
assert(labels(items).includes("RenderIf") && labels(items).includes("NavLink") && labels(items).includes("div"));
assert.strictEqual(items.find((i) => i.label === "NavLink").range.start.character, 3);

// Partial tag name
items = providers.completion.provideCompletionItems(...at("<content><Nav|"));
assert(labels(items).includes("NavLink"));

// Attributes of a known component
items = providers.completion.provideCompletionItems(...at("<content>\n<NavLink |"));
assert.deepStrictEqual(labels(items), ["to"]);
assert.strictEqual(items[0].insertText.value, 'to="$1"');
assert(items[0].detail.includes("required"));

// Already present attribute is not offered again
items = providers.completion.provideCompletionItems(...at('<RenderIf condition="x" |'));
assert(!labels(items).includes("condition"));

// Inside an attribute value: nothing
items = providers.completion.provideCompletionItems(...at('<NavLink to="/a|'));
assert.deepStrictEqual(items, []);

// Inside script: no tag completion, helpers after "$"
items = providers.completion.provideCompletionItems(...at("<script>\n  if (a <| b) {}\n</script>"));
assert.deepStrictEqual(items, []);
items = providers.completion.provideCompletionItems(...at("<script>\n  $|\n</script>"));
assert(labels(items).includes("$P") && labels(items).includes("$element"));

// After </script>, tags work again
items = providers.completion.provideCompletionItems(...at("<script>let a;</script>\n<|"));
assert(labels(items).includes("RenderIf"));

// Hover on tag, attribute and helper
let hover = providers.hover.provideHover(...at("<content><RenderI|f condition=\"x\" />"));
assert(hover && hover.contents.value.includes("Conditional rendering"));
hover = providers.hover.provideHover(...at("<NavLink t|o=\"/\" />"));
assert(hover && hover.contents.value.includes("URL to navigate"));
hover = providers.hover.provideHover(...at("<script>\n  $P.x = $$(0); $elem|ent('a');\n</script>"));
assert(hover && hover.contents.value.includes("selects one element"));

// Workspace component name resolution
const { componentNameFromPath } = ext._internal;
assert.strictEqual(componentNameFromPath("/x/ClickCounter/ClickCounter.pig.html"), "ClickCounter");
assert.strictEqual(componentNameFromPath("/x/Navbar/index.pig.html"), "Navbar");
assert.strictEqual(componentNameFromPath("/x/App.pig.html"), null);
assert.strictEqual(componentNameFromPath("/x/Layout.pig.html"), null);

// State names after $P., $$P., $B., $H. and $L.
const { collectStateNames, companionPath } = ext._internal;
const names = collectStateNames("$P.count = $$(0); $$P.pigsCounter[x].a++; $B.first = 1; $H.user; $L.theme; a.$P.no; x$P.no");
assert.deepStrictEqual([...names.P].sort(), ["count", "pigsCounter"]);
assert.deepStrictEqual([...names.B], ["first"]);
assert.deepStrictEqual([...names.H], ["user"]);
assert.deepStrictEqual([...names.L], ["theme"]);
assert.strictEqual(companionPath("/x/A/A.pig.mjs"), "/x/A/A.pig.html");
assert.strictEqual(companionPath("/x/A/A.pig.html"), "/x/A/A.pig.mjs");
assert.strictEqual(companionPath("/x/a.js"), null);

items = providers.completion.provideCompletionItems(...at("<script>\n  $$P.pigsCounter = $$(0);\n  $$P.co|\n</script>"));
assert.deepStrictEqual(labels(items), ["pigsCounter"]);
assert.strictEqual(items[0].range.start.character, 6);
items = providers.completion.provideCompletionItems(...at("<script>\n  $P.a = 1; $B.b = 2;\n  $B.|\n</script>"));
assert.deepStrictEqual(labels(items), ["b"]);
assert.deepStrictEqual(providers.scriptSelector, { language: "javascript", pattern: "**/*.pig.mjs" });
items = providers.scriptState.provideCompletionItems(...at("$P.count = $$(0);\n$P.|"));
assert.deepStrictEqual(labels(items), ["count"]);
items = providers.scriptState.provideCompletionItems(...at("const a = 1; a.|"));
assert.deepStrictEqual(items, []);

// Go to definition of a workspace component tag (the workspace scan runs after a short delay)
setTimeout(() => {
  const loc = providers.definition.provideDefinition(...at("<content>\n  <Nav|Bar />\n</content>"));
  assert(loc && loc.uri.fsPath.endsWith("NavBar.pig.html"), "definition of NavBar");
  assert.strictEqual(loc.pos.line, 0);
  assert.strictEqual(providers.definition.provideDefinition(...at("<content>\n  <div cla|ss=\"a\" />\n</content>")), null);
  assert.strictEqual(providers.definition.provideDefinition(...at("<script>\n  Nav|Bar;\n</script>")), null);
  console.log("completion/hover tests passed");
  process.exit(0);
}, 600);
