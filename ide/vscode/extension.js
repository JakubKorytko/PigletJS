"use strict";

const fs = require("fs");
const path = require("path");

const LANGUAGE = "pig-html";

// Common HTML tags, since the pig-html language has no built-in HTML tag completion.
const HTML_TAGS = [
  "a", "article", "aside", "button", "canvas", "code", "details", "div", "footer", "form",
  "h1", "h2", "h3", "h4", "h5", "h6", "header", "i", "img", "input", "label", "li", "main",
  "nav", "ol", "option", "p", "pre", "section", "select", "span", "style", "summary", "table",
  "tbody", "td", "textarea", "th", "thead", "tr", "ul", "video", "script",
];

const HELPERS = {
  $P: "Regular component state. Assigning a new value re-runs the component script. Example: `$P.count = $$(0)`.",
  $$P: "Regular state accessor that returns the raw state value (see `$$P.name`) instead of the unwrapped one.",
  $B: "By-reference variable of the component (does not trigger an update on its own). Example: `$B.firstRender = $$(true)`.",
  $H: "Herd: state shared across components that survives leaving a page. Use `$H.name`, and `H$name` inside attributes.",
  $L: "Litter: state shared with the descendants of the component that created it.",
  $$H: "Herd that is reactive at all depths. `$H` and `$$H` use the same data, only the way a herd is created differs.",
  $$L: "Litter that is reactive at all depths. `$L` and `$$L` use the same data, only the way a value is created differs.",
  $$: "Sets the initial value of a state: `$P.name = $$(value)`. The initializer only applies on first read.",
  $: "Tagged template that creates a component element with non-string attributes: $`<Tag ${{ attr: value }} />`.",
  out: "`throw out;` stops the component script early. It works like a top-level `return`, which IDEs may flag.",
  $attrs: "Attributes passed to this component, for example `const { title } = $attrs;`.",
  $reason: "Why the script is running, for example `Component rendered`, `stateChange`, `herdUpdate`, `litterUpdate`, `Attributes changed`, `WS Reload`.",
  $this: "The current component instance (preferred over `this` at the top level of a component script).",
  $document: "The shadowRoot of the current component.",
  $types: "Type helpers for `$element`, such as `RC` (custom component) and `RDC` (built-in component).",
  $element: "`$element(selector, expect?)` selects one element in the component and wraps it with `.on`, `.off`, `.clearListeners`, `.pass` and `.clone`.",
  $elements: "`$elements(selector)` selects multiple elements; each one is wrapped like `$element`.",
  $navigate: "`$navigate(path, { condition, fallback })` navigates inside the app without a page reload.",
  $api: "`$api(path, fetchOptions?, expect?)` calls an endpoint from `server/api`. `expect`: json, text, blob, arrayBuffer, formData, raw.",
  $onBeforeUpdate: "Registers a callback checked before the next script run. Return `false` to skip that run. Register it on every run.",
  $onAfterUpdate: "Registers a callback that runs right after the current script run. Register it on every run.",
  resolvePath: "`resolvePath('@/public/logo.png')` turns an `@/` path into the URL the server serves it under.",
};

function loadWebTypes() {
  const file = path.join(__dirname, "data", "web-types.json");
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

// Builds a lowercase-keyed lookup so PascalCase and kebab-case tags resolve to the same entry.
function buildIndex(webTypes) {
  const elements = (((webTypes || {}).contributions || {}).html || {}).elements || [];
  const map = new Map();
  for (const el of elements) {
    if (el && el.name) map.set(normalize(el.name), el);
  }
  return map;
}

function normalize(name) {
  return String(name).replace(/-/g, "").toLowerCase();
}

// Returns "script", "json", "style" or "html" for the section the end of `text` is in.
function sectionAt(text) {
  const re = /<(\/?)(script|style)\b([^>]*)>?/gi;
  let state = "html";
  let m;
  while ((m = re.exec(text)) !== null) {
    if (m[1]) {
      state = "html";
    } else if (m[0].endsWith(">")) {
      if (m[2].toLowerCase() === "style") state = "style";
      else state = /application\/(?:ld\+)?json/i.test(m[3]) ? "json" : "script";
    } else {
      // Unterminated opening tag at the cursor: still inside the tag itself.
      return "html";
    }
  }
  return state;
}

// Describes an unterminated tag at the end of `text`, or null when the cursor is not inside a tag.
function tagContext(text) {
  const lt = text.lastIndexOf("<");
  if (lt < 0) return null;
  const tail = text.slice(lt);
  if (tail.startsWith("<!--")) return null;
  const m = /^<(\/?)([A-Za-z][\w.-]*)?([\s\S]*)$/.exec(tail);
  if (!m) return null;
  const [, closing, name, rest] = m;
  let quote = null;
  for (const ch of rest) {
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === ">") {
      return null;
    }
  }
  if (closing) return { kind: "closing", name: name || "" };
  if (rest === "" || !/^\s/.test(rest)) {
    return { kind: "name", name: name || "" };
  }
  return { kind: quote ? "value" : "attribute", name, rest };
}

function presentAttributes(rest) {
  const found = new Set();
  const re = /(?:^|\s)([^\s"'<>\/=]+)(?==|\s|$)/g;
  let m;
  while ((m = re.exec(rest || "")) !== null) found.add(m[1]);
  return found;
}

function markdown(vscode, text) {
  const md = new vscode.MarkdownString(text || "");
  return md;
}

// Component names from file paths: Foo.pig.html is Foo, index.pig.html takes its directory name.
function componentNameFromPath(file) {
  const base = path.basename(file);
  if (!/\.pig\.html$/i.test(base)) return null;
  let name = base.replace(/\.pig\.html$/i, "");
  if (name === "index") name = path.basename(path.dirname(file));
  if (name === "App" || name === "Layout") return null;
  return /^[A-Z][A-Za-z0-9]*$/.test(name) ? name : null;
}

// Collects the property names read or written on $P/$$P, $B, $H and $L in `text`.
function collectStateNames(text) {
  const names = { P: new Set(), B: new Set(), H: new Set(), L: new Set() };
  const re = /(?<![\w$.])\$\$?([PBHL])\.([A-Za-z_$][\w$]*)/g;
  let m;
  while ((m = re.exec(text)) !== null) names[m[1]].add(m[2]);
  return names;
}

// The file that holds the other half of a component: Foo.pig.html <-> Foo.pig.mjs.
function companionPath(file) {
  if (/\.pig\.html$/i.test(file)) return file.replace(/\.pig\.html$/i, ".pig.mjs");
  if (/\.pig\.mjs$/i.test(file)) return file.replace(/\.pig\.mjs$/i, ".pig.html");
  return null;
}

function readMetadata(text) {
  const re = /<script\b[^>]*type\s*=\s*["']application\/json["'][^>]*>([\s\S]*?)<\/script>/i;
  const m = re.exec(text);
  if (!m) return null;
  try {
    const data = JSON.parse(m[1]);
    return data && typeof data === "object" ? data : null;
  } catch (e) {
    return null;
  }
}

function activate(context) {
  const vscode = require("vscode");
  const webTypes = buildIndex(loadWebTypes());
  const workspaceComponents = new Map();
  const workspaceState = { H: new Set(), L: new Set() };
  let scanTimer = null;

  async function scanWorkspace() {
    if (!vscode.workspace.findFiles) return;
    workspaceComponents.clear();
    const files = await vscode.workspace.findFiles("**/*.pig.html", "**/{node_modules,build}/**", 500);
    for (const uri of files) {
      const name = componentNameFromPath(uri.fsPath);
      if (!name) continue;
      let meta = null;
      try {
        meta = readMetadata(fs.readFileSync(uri.fsPath, "utf8"));
      } catch (e) {
        meta = null;
      }
      workspaceComponents.set(normalize(name), {
        name,
        file: uri.fsPath,
        description: (meta && meta.description) || "PigletJS component from this workspace.",
        attributes: (meta && Array.isArray(meta.attributes) && meta.attributes) || [],
      });
    }
  }

  async function scanSharedState() {
    if (!vscode.workspace.findFiles) return;
    workspaceState.H.clear();
    workspaceState.L.clear();
    const files = await vscode.workspace.findFiles(
      "**/*.{pig.html,pig.mjs}",
      "**/{node_modules,build,piglet,PigletJS}/**",
      500,
    );
    for (const uri of files) {
      let text = "";
      try {
        text = fs.readFileSync(uri.fsPath, "utf8");
      } catch (e) {
        continue;
      }
      const names = collectStateNames(text);
      names.H.forEach((n) => workspaceState.H.add(n));
      names.L.forEach((n) => workspaceState.L.add(n));
    }
  }

  function scheduleScan() {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(() => {
      scanWorkspace().catch(() => {});
      scanSharedState().catch(() => {});
    }, 300);
  }

  scheduleScan();
  if (vscode.workspace.createFileSystemWatcher) {
    const watcher = vscode.workspace.createFileSystemWatcher("**/*.{pig.html,pig.mjs}");
    watcher.onDidCreate(scheduleScan);
    watcher.onDidDelete(scheduleScan);
    watcher.onDidChange(scheduleScan);
    context.subscriptions.push(watcher);
  }

  function lookup(name) {
    const key = normalize(name);
    return webTypes.get(key) || workspaceComponents.get(key) || null;
  }

  function tagItems(range) {
    const items = [];
    const seen = new Set();
    const add = (el, detail) => {
      if (!el.name || seen.has(el.name)) return;
      seen.add(el.name);
      const item = new vscode.CompletionItem(el.name, vscode.CompletionItemKind.Class);
      item.detail = detail;
      item.documentation = markdown(vscode, el.description);
      item.range = range;
      item.sortText = "0" + el.name;
      items.push(item);
    };
    for (const el of webTypes.values()) add(el, "PigletJS component");
    for (const el of workspaceComponents.values()) add(el, "Workspace component");
    for (const tag of HTML_TAGS) {
      if (seen.has(tag)) continue;
      const item = new vscode.CompletionItem(tag, vscode.CompletionItemKind.Keyword);
      item.detail = "HTML element";
      item.range = range;
      item.sortText = "1" + tag;
      items.push(item);
    }
    return items;
  }

  function attributeItems(el, rest) {
    const existing = presentAttributes(rest);
    const items = [];
    for (const attr of el.attributes || []) {
      if (!attr || !attr.name || existing.has(attr.name)) continue;
      const type = (attr.value && attr.value.type) || attr.type || "";
      const item = new vscode.CompletionItem(attr.name, vscode.CompletionItemKind.Property);
      item.detail = type + (attr.required ? " (required)" : "");
      const doc = [attr.description];
      if (attr.default !== undefined) doc.push("Default: `" + attr.default + "`");
      item.documentation = markdown(vscode, doc.filter(Boolean).join("\n\n"));
      item.insertText =
        type === "boolean" ? attr.name : new vscode.SnippetString(attr.name + '="$1"');
      item.sortText = (attr.required ? "0" : "1") + attr.name;
      items.push(item);
    }
    return items;
  }

  function helperItems() {
    return Object.keys(HELPERS).map((name) => {
      const item = new vscode.CompletionItem(name, vscode.CompletionItemKind.Variable);
      item.detail = "PigletJS helper";
      item.documentation = markdown(vscode, HELPERS[name]);
      return item;
    });
  }

  const KIND_LABEL = {
    P: "own state ($P)",
    B: "by-reference value ($B)",
    H: "herd ($H)",
    L: "litter ($L)",
  };

  // Names after `$P.`, `$$P.`, `$B.`, `$H.` or `$L.`: from the component's files, and from the workspace for H and L.
  function stateItems(document, position, line) {
    const m = /(?<![\w$])\$\$?([PBHL])\.([\w$]*)$/.exec(line);
    if (!m) return null;
    const kind = m[1];
    const partial = m[2];

    const lines = document.getText().split(/\r?\n/);
    lines[position.line] = line.slice(0, line.length - partial.length) + lines[position.line].slice(position.character);
    const found = new Set(collectStateNames(lines.join("\n"))[kind]);

    const other = companionPath(document.uri && document.uri.fsPath ? document.uri.fsPath : "");
    if (other) {
      try {
        collectStateNames(fs.readFileSync(other, "utf8"))[kind].forEach((n) => found.add(n));
      } catch (e) {
        // no companion file
      }
    }
    if (kind === "H" || kind === "L") workspaceState[kind].forEach((n) => found.add(n));
    found.delete(partial);

    const range = new vscode.Range(position.translate(0, -partial.length), position);
    return [...found].sort().map((name) => {
      const item = new vscode.CompletionItem(name, vscode.CompletionItemKind.Field);
      item.detail = KIND_LABEL[kind];
      item.range = range;
      return item;
    });
  }

  const completion = {
    provideCompletionItems(document, position) {
      const before = document.getText(new vscode.Range(new vscode.Position(0, 0), position));
      const section = sectionAt(before);
      if (section === "script") {
        const line = document.lineAt(position.line).text.slice(0, position.character);
        const state = stateItems(document, position, line);
        if (state) return state;
        return /\$[\w$]*$/.test(line) ? helperItems() : [];
      }
      if (section !== "html") return [];
      const ctx = tagContext(before);
      if (!ctx) return [];
      if (ctx.kind === "name" || ctx.kind === "closing") {
        const start = position.translate(0, -ctx.name.length);
        return tagItems(new vscode.Range(start, position));
      }
      if (ctx.kind === "attribute") {
        const el = lookup(ctx.name);
        return el ? attributeItems(el, ctx.rest) : [];
      }
      return [];
    },
  };

  const hover = {
    provideHover(document, position) {
      const range = document.getWordRangeAtPosition(position, /\$\$?[A-Za-z_][\w]*|\$\$|[A-Za-z_][\w.-]*/);
      if (!range) return null;
      const word = document.getText(range);
      const before = document.getText(new vscode.Range(new vscode.Position(0, 0), range.start));
      const section = sectionAt(before);
      if (section === "script" || section === "html") {
        const helper = HELPERS[word];
        if (helper && (section === "script" || /[="'{]\s*$/.test(before) || word.startsWith("$"))) {
          return new vscode.Hover(markdown(vscode, "**" + word + "**\n\n" + helper), range);
        }
      }
      if (section !== "html") return null;
      const ctx = tagContext(before);
      if (ctx && (ctx.kind === "name" || ctx.kind === "closing") && ctx.name === "") {
        const el = lookup(word);
        if (el) return new vscode.Hover(markdown(vscode, "**<" + el.name + ">**\n\n" + (el.description || "")), range);
      }
      if (ctx && ctx.kind === "attribute") {
        const el = lookup(ctx.name);
        const attr = el && (el.attributes || []).find((a) => a.name === word);
        if (attr) {
          const type = (attr.value && attr.value.type) || attr.type || "";
          const text = "**" + attr.name + "**" + (type ? ": `" + type + "`" : "") + "\n\n" + (attr.description || "");
          return new vscode.Hover(markdown(vscode, text), range);
        }
      }
      return null;
    },
  };

  const scriptState = {
    provideCompletionItems(document, position) {
      const line = document.lineAt(position.line).text.slice(0, position.character);
      return stateItems(document, position, line) || [];
    },
  };

  // Ctrl+click on a component tag opens the component file from this workspace.
  const definition = {
    provideDefinition(document, position) {
      const range = document.getWordRangeAtPosition(position, /[A-Za-z][A-Za-z0-9.-]*/);
      if (!range) return null;
      const before = document.getText(new vscode.Range(new vscode.Position(0, 0), range.start));
      if (sectionAt(before) !== "html") return null;
      const ctx = tagContext(before);
      if (!ctx || (ctx.kind !== "name" && ctx.kind !== "closing") || ctx.name !== "") return null;
      const el = workspaceComponents.get(normalize(document.getText(range)));
      if (!el || !el.file) return null;
      return new vscode.Location(vscode.Uri.file(el.file), new vscode.Position(0, 0));
    },
  };

  context.subscriptions.push(
    vscode.languages.registerDefinitionProvider(LANGUAGE, definition),
    vscode.languages.registerCompletionItemProvider(LANGUAGE, completion, "<", " ", "$", "."),
    vscode.languages.registerCompletionItemProvider(
      { language: "javascript", pattern: "**/*.pig.mjs" },
      scriptState,
      ".",
    ),
    vscode.languages.registerHoverProvider(LANGUAGE, hover),
  );
}

function deactivate() {}

module.exports = {
  activate,
  deactivate,
  // Exposed for the headless test.
  _internal: { collectStateNames, companionPath, buildIndex, sectionAt, tagContext, componentNameFromPath, loadWebTypes, HELPERS },
};
