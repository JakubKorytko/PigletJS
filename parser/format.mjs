import CONST from "@Piglet/misc/CONST";

/**
 * Formats raw HTML by adding indentation and formatting inline <style> tags with the CSS formatter.
 * Whitespace is only moved where the source already had it, so the rendered result stays the same.
 * The content of <pre>, <textarea> and <script> is kept as it is.
 *
 * @param {string} html - The raw HTML string to format.
 * @returns {string} - The formatted HTML string with proper indentation.
 */
function formatHTML(html) {
  const tokenRegex =
    /<style\b[^>]*>[\s\S]*?<\/style>|<(pre|textarea|script)\b[^>]*>[\s\S]*?<\/\1>|<!--[\s\S]*?-->|<\/?[a-zA-Z][^\s>/]*(?:"[^"]*"|'[^']*'|[^>"'])*>|<[^>]*>/gi;

  let out = "";
  let indent = 0;
  let separate = false;

  const emit = (text) => {
    if (separate && out !== "") out += "\n" + "  ".repeat(indent);
    separate = false;
    out += text;
  };

  const emitText = (text) => {
    if (text === "") return;
    if (/^\s/.test(text)) separate = true;
    const core = text.trim();
    if (core !== "") emit(core);
    if (/\s$/.test(text)) separate = true;
  };

  let last = 0;
  for (const match of html.matchAll(tokenRegex)) {
    emitText(html.slice(last, match.index));
    last = match.index + match[0].length;

    const token = match[0];
    if (/^<style\b/i.test(token)) {
      const open = token.match(/^<style\b[^>]*>/i)[0].replace(/\s+>$/, ">");
      const css = token.slice(open.length, token.length - "</style>".length);
      separate = true;
      emit(open);
      for (const l of formatCSS(css.trim()).split("\n")) {
        out += "\n" + (l === "" ? "" : "  ".repeat(indent + 1) + l);
      }
      out += "\n" + "  ".repeat(indent) + "</style>\n";
      separate = true;
      continue;
    }

    if (match[1] || token.startsWith("<!") || !/^<\/?\w/.test(token)) {
      emit(token);
      continue;
    }

    const isClosingTag = token.startsWith("</");
    const tagName = token.match(/^<\/?(\w+)/)[1].toLowerCase();
    const isSelfClosing = /\/>$/.test(token);

    if (isClosingTag) indent = Math.max(indent - 1, 0);
    emit(token.replace(/\s+>$/, ">"));
    if (!isClosingTag && !isSelfClosing && !CONST.voidTags.includes(tagName)) {
      indent++;
    }
  }
  emitText(html.slice(last));

  return out;
}

/**
 * Formats raw CSS by adding indentation,
 * handling block structures `{}` and keeping `@import` at the top cleanly separated.
 *
 * @param {string} css - The raw CSS string to format.
 * @returns {string} - The formatted CSS string with proper indentation and spacing.
 */
function formatCSS(css) {
  let lines = css
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
  const formatted = [];
  let indent = 0;
  let afterImport = false;

  for (let line of lines) {
    if (line.startsWith("@import")) {
      formatted.push(line);
      afterImport = true;
      continue;
    }

    if (afterImport) {
      formatted.push("");
      afterImport = false;
    }

    if (line.endsWith("{")) {
      line = line.replace(/\s+{/g, " {");
      formatted.push("  ".repeat(indent) + line);
      indent = Math.max(indent + 1, 1);
    } else if (line.endsWith("}")) {
      indent = Math.max(indent - 1, 1);
      formatted.push("  ".repeat(indent) + line);
      formatted.push("");
    } else {
      formatted.push("  ".repeat(indent) + line);
    }
  }

  while (formatted.length > 0 && formatted[formatted.length - 1] === "") {
    formatted.pop();
  }

  return formatted.join("\n");
}

/**
 * @typedef {object} ScanState
 * @property {"code" | "line" | "block" | "single" | "double" | "tpl"} state
 * @property {number[]} exprDepths Open `${` expressions, each holds its count of unclosed `{`.
 */

/**
 * Handles `}` inside a `${}` expression: it closes either an inner block or the expression.
 *
 * @param {ScanState} scan
 */
function closeBrace(scan) {
  const top = scan.exprDepths.length - 1;
  if (scan.exprDepths[top] > 0) {
    scan.exprDepths[top]--;
    return;
  }
  scan.exprDepths.pop();
  scan.state = "tpl";
}

/**
 * Reads one character of code. Every scanner returns the index of the last character it used.
 *
 * @param {string} line
 * @param {number} i
 * @param {ScanState} scan
 * @returns {number}
 */
function scanCode(line, i, scan) {
  const c = line[i];
  const next = line[i + 1];
  const insideExpr = scan.exprDepths.length > 0;

  if (c === "/" && next === "/") scan.state = "line";
  else if (c === "/" && next === "*") {
    scan.state = "block";
    return i + 1;
  } else if (c === "'") scan.state = "single";
  else if (c === '"') scan.state = "double";
  else if (c === "`") scan.state = "tpl";
  else if (insideExpr && c === "{")
    scan.exprDepths[scan.exprDepths.length - 1]++;
  else if (insideExpr && c === "}") closeBrace(scan);
  return i;
}

/** @type {(line: string, i: number, scan: ScanState) => number} */
function scanBlockComment(line, i, scan) {
  if (line[i] === "*" && line[i + 1] === "/") {
    scan.state = "code";
    return i + 1;
  }
  return i;
}

/** @type {(line: string, i: number, scan: ScanState) => number} */
function scanString(line, i, scan) {
  const c = line[i];
  if (c === "\\") return i + 1;
  const quote = scan.state === "single" ? "'" : '"';
  if (c === quote) scan.state = "code";
  return i;
}

/** @type {(line: string, i: number, scan: ScanState) => number} */
function scanTemplate(line, i, scan) {
  const c = line[i];
  if (c === "\\") return i + 1;
  if (c === "`") scan.state = "code";
  else if (c === "$" && line[i + 1] === "{") {
    scan.exprDepths.push(0);
    scan.state = "code";
    return i + 1;
  }
  return i;
}

const SCANNERS = {
  code: scanCode,
  block: scanBlockComment,
  single: scanString,
  double: scanString,
  tpl: scanTemplate,
};

/**
 * Finds which lines begin and end inside a template literal or a block comment.
 * Regex literals are not parsed, a quote inside one can only protect more lines than needed.
 *
 * @param {string[]} lines - The lines of the script.
 * @returns {{ startsInside: boolean, endsInside: boolean }[]} A flag pair for every line.
 */
function findProtectedLines(lines) {
  /** @type {ScanState} */
  const scan = { state: "code", exprDepths: [] };
  const isInside = () =>
    scan.state === "tpl" ||
    scan.state === "block" ||
    scan.exprDepths.length > 0;
  const result = [];

  for (const line of lines) {
    const startsInside = isInside();
    // A line comment or a string that is not a template ends with its line
    if (["line", "single", "double"].includes(scan.state)) scan.state = "code";

    for (let i = 0; i < line.length && scan.state !== "line"; i++) {
      i = SCANNERS[scan.state](line, i, scan);
    }

    result.push({ startsInside, endsInside: isInside() });
  }

  return result;
}

/**
 * Formats raw JavaScript by cleaning indentation,
 * adding blank lines between variable declarations,
 * and handling block structures `{}` properly.
 * Lines that are inside a template literal or a block comment are kept as written.
 *
 * @param {string} js - The raw JavaScript string to format.
 * @returns {string} - The formatted JavaScript string.
 */
function formatJS(js) {
  const sourceLines = js.split("\n");
  const flags = findProtectedLines(sourceLines);

  const formatted = [];
  let indent = 0;

  for (let i = 0; i < sourceLines.length; i++) {
    const { startsInside, endsInside } = flags[i];

    if (startsInside) {
      formatted.push(sourceLines[i]);
      continue;
    }

    const line = endsInside
      ? sourceLines[i].trimStart()
      : sourceLines[i].trim();
    if (line === "") continue;

    if (endsInside) {
      formatted.push("  ".repeat(indent) + line);
      continue;
    }

    if (line.endsWith("{")) {
      formatted.push("  ".repeat(indent) + line.replace(/\s+{/g, " {"));
      indent++;
      continue;
    }

    if (line === "}") {
      indent = Math.max(indent - 1, 0);
      formatted.push("  ".repeat(indent) + line);
      continue;
    }

    if (line === "});" || line === "};") {
      indent = Math.max(indent - 1, 0);
      formatted.push("  ".repeat(indent) + line);
      formatted.push("");
      continue;
    }

    formatted.push("  ".repeat(indent) + line);

    if (/^(const|let|var)\s.+;$/.test(line)) {
      formatted.push("");
    }
  }

  while (formatted.length > 0 && formatted[formatted.length - 1] === "") {
    formatted.pop();
  }

  return formatted.join("\n");
}

export { formatHTML, formatJS };
