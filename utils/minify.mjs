const KEYWORDS_BEFORE_REGEX = new Set([
  "return",
  "typeof",
  "case",
  "default",
  "do",
  "else",
  "in",
  "instanceof",
  "new",
  "delete",
  "void",
  "throw",
  "yield",
  "await",
]);

// A space next to one of these is never needed to keep two tokens apart
const NO_SPACE_AROUND = new Set("{}()[];,:=?<>!&|*%^~".split(""));

// Surrogates count as word characters so that identifiers outside of the BMP stay in one piece
const isWordChar = (c) =>
  /[\p{ID_Continue}$\u200c\u200d\ud800-\udfff]/u.test(c);

const LINE_TERMINATOR = /[\n\u2028\u2029]/;
const isLineTerminator = (c) => LINE_TERMINATOR.test(c);

// A parenthesis that follows one of these closes a statement header, so a slash after it starts a regex
const KEYWORDS_BEFORE_HEADER = new Set(["if", "while", "for", "with"]);

// A brace that follows one of these opens a block even though the keyword can precede a regex
const KEYWORDS_BEFORE_BLOCK = new Set(["else", "do"]);

// A brace after one of these opens a block, after any other punctuation it opens an object literal
const PUNCTUATION_BEFORE_BLOCK = new Set([")", ";", "{", "}", ">"]);

// A function or a class after one of these is a statement, after any other punctuation it is a value
const PUNCTUATION_BEFORE_STATEMENT = new Set([")", ";", "{", "}"]);

// A statement that ends at a line break, so a slash on the next line starts a regex
const KEYWORDS_ENDING_STATEMENT = new Set(["break", "continue", "debugger"]);

// The name that follows one of these has no initializer when a line break comes next
const KEYWORDS_BEFORE_NAME = new Set(["var", "let", "const"]);

// What a slash can be after the code that was read so far
const REGEX = "regex";
const DIVISION = "division";
const UNSURE = "unsure";

/**
 * Copies a quoted string as it is. An unterminated string ends at the line end.
 *
 * @param {string} src
 * @param {number} i - Index of the opening quote.
 * @returns {number} Index after the string.
 */
function skipString(src, i) {
  const quote = src[i];
  let j = i + 1;
  while (j < src.length) {
    if (src[j] === "\\") j += 2;
    else if (src[j] === quote) return j + 1;
    else if (src[j] === "\n") return j;
    else j++;
  }
  return src.length;
}

/**
 * Copies an identifier, a keyword or a number, including `a` and `\u{61}` escapes.
 *
 * @param {string} src
 * @param {number} i - Index of the first character.
 * @returns {number} Index after the word.
 */
function skipWord(src, i) {
  let j = i;
  while (j < src.length) {
    if (isWordChar(src[j])) j++;
    else if (src[j] === "\\" && src[j + 1] === "u" && src[j + 2] === "{") {
      const close = src.indexOf("}", j);
      j = close === -1 ? j + 2 : close + 1;
    } else if (src[j] === "\\" && src[j + 1] === "u") j += 6;
    else break;
  }
  return Math.min(j, src.length);
}

/**
 * Copies a template literal as it is, including the code inside `${}`.
 *
 * @param {string} src
 * @param {number} i - Index of the opening backtick.
 * @returns {number} Index after the template literal.
 */
function skipTemplate(src, i) {
  let j = i + 1;
  while (j < src.length) {
    if (src[j] === "\\") j += 2;
    else if (src[j] === "`") return j + 1;
    else if (src[j] === "$" && src[j + 1] === "{")
      j = scanCode(src, j + 2, true, () => {});
    else j++;
  }
  return src.length;
}

/**
 * Copies a regex literal as it is. Returns -1 when there is no closing slash on the line.
 *
 * @param {string} src
 * @param {number} i - Index of the opening slash.
 * @returns {number} Index after the closing slash.
 */
function skipRegex(src, i) {
  let j = i + 1;
  let inClass = false;
  while (j < src.length && src[j] !== "\n") {
    if (src[j] === "\\") j += 2;
    else if (src[j] === "[") {
      inClass = true;
      j++;
    } else if (src[j] === "]") {
      inClass = false;
      j++;
    } else if (src[j] === "/" && !inClass) return j + 1;
    else j++;
  }
  return -1;
}

/**
 * Follows the tokens of a script to tell what a slash can be: a regex literal, a division, or
 * unsure. A guessed regex is copied as it is, so a wrong guess does little harm.
 *
 * @returns {{
 *   state: (lineBreak: boolean) => string,
 *   accept: (type: string, text: string, adjacent: boolean, lineBreak: boolean) => void,
 * }}
 */
function createSlashTracker() {
  // "for" or "header" for a parenthesis that opens a statement header, an empty string for any other
  const parens = [];
  // "object" for an object literal, "value" for the body of a function or a class used as a value
  const braces = [];
  // For every open parenthesis, bracket and brace: the `?` of ternaries that still wait for a `:`
  const ternaries = [0];
  let before = { type: "start", text: "" };
  let prev = before;
  let state = REGEX;
  // Tells if a slash on the next line is a regex whatever `state` is, because a statement ended
  let endsAtLineBreak = false;
  // Length of the run of adjacent + or - characters that ends with the current token
  let run = 0;
  // What a slash was before the first character of that run
  let runStart = REGEX;
  // Tells if the brace after the last `:` opens an object literal and not a block
  let colonStartsObject = false;
  // Set at `function` and `class`: the nesting level of their body and if the body is a value
  let pendingBody = null;

  const prevIsKeyword = (keywords) =>
    prev.type === "word" && keywords.has(prev.text) && before.text !== ".";

  const opensObject = () => {
    if (prev.type === "word") {
      return (
        prevIsKeyword(KEYWORDS_BEFORE_REGEX) &&
        !KEYWORDS_BEFORE_BLOCK.has(prev.text)
      );
    }
    if (prev.type !== "punct") return false;
    return prev.text === ":"
      ? colonStartsObject
      : !PUNCTUATION_BEFORE_BLOCK.has(prev.text);
  };

  const braceKind = () => {
    if (pendingBody?.level === ternaries.length) {
      const kind = pendingBody.isValue ? "value" : "block";
      pendingBody = null;
      return kind;
    }
    return opensObject() ? "object" : "block";
  };

  const isValuePosition = (token) => {
    if (token.type === "punct")
      return !PUNCTUATION_BEFORE_STATEMENT.has(token.text);
    if (token.type !== "word") return false;
    return (
      KEYWORDS_BEFORE_REGEX.has(token.text) &&
      !KEYWORDS_BEFORE_BLOCK.has(token.text) &&
      token.text !== "default"
    );
  };

  const parenKind = () => {
    if (prev.text === "await" && before.text === "for") return "for";
    if (!prevIsKeyword(KEYWORDS_BEFORE_HEADER)) return "";
    return prev.text === "for" ? "for" : "header";
  };

  const isProperty = () => prev.text === "." || prev.text === "#";

  const stateAfterWord = (text) => {
    // A name after a dot or a hash is a property, whatever it is called
    if (isProperty()) return DIVISION;
    // Only `of` of a for loop can be followed by a regex, elsewhere it is a name
    if (text === "of")
      return parens[parens.length - 1] === "for" ? REGEX : DIVISION;
    // Both can be used as names outside of async functions and generators
    if (text === "yield" || text === "await") return UNSURE;
    return KEYWORDS_BEFORE_REGEX.has(text) ? REGEX : DIVISION;
  };

  const stateAfterPunctuation = (text) => {
    switch (text) {
      case ")":
        return parens.pop() ? REGEX : DIVISION;
      case "}":
        // A block that is not the body of a function or a class can be followed by a statement
        return ["object", "value"].includes(braces.pop()) ? DIVISION : UNSURE;
      case "]":
        return DIVISION;
      case "+":
      case "-":
        // A postfix ++ or -- ends an even run that starts after a value
        return run % 2 === 0 && runStart === DIVISION ? DIVISION : REGEX;
      default:
        return REGEX;
    }
  };

  // Keeps count of the `?` and `:` of ternaries, `?.` and `??` are not ternaries
  const trackTernary = (text, adjacent) => {
    const level = ternaries.length - 1;
    if (text === "?")
      ternaries[level] += prev.text === "?" && adjacent ? -1 : 1;
    else if (text === "." && prev.text === "?" && adjacent) ternaries[level]--;
    else if (text === ":") {
      colonStartsObject =
        ternaries[level] > 0 || braces[braces.length - 1] === "object";
      if (ternaries[level] > 0) ternaries[level]--;
    }
  };

  // Keeps the nesting of the parentheses, brackets and braces, and what the braces open
  const trackNesting = (text) => {
    if (text === "(") parens.push(parenKind());
    if (text === "{") braces.push(braceKind());
    if ("([{".includes(text)) ternaries.push(0);
    else if (")]}".includes(text) && ternaries.length > 1) ternaries.pop();
    if (pendingBody && ternaries.length < pendingBody.level) pendingBody = null;
  };

  const trackBody = (text) => {
    if (isProperty() || (text !== "function" && text !== "class")) return;
    // An `async` before `function` leaves the decision to what came before it
    const context = prev.text === "async" ? before : prev;
    pendingBody = {
      level: ternaries.length,
      isValue: isValuePosition(context),
    };
  };

  return {
    state: (lineBreak) => (lineBreak && endsAtLineBreak ? REGEX : state),
    accept(type, text, adjacent, lineBreak) {
      if (type === "punct") {
        trackNesting(text);
        trackTernary(text, adjacent);
      }
      if (type === "word") trackBody(text);

      if (
        type === "punct" &&
        adjacent &&
        text === prev.text &&
        "+-".includes(text)
      )
        run++;
      else {
        run = 1;
        runStart = lineBreak ? REGEX : state;
      }

      endsAtLineBreak =
        type === "word" &&
        !isProperty() &&
        (KEYWORDS_ENDING_STATEMENT.has(text) ||
          prevIsKeyword(KEYWORDS_BEFORE_NAME));

      if (type === "word") state = stateAfterWord(text);
      else if (type === "punct") state = stateAfterPunctuation(text);
      else state = DIVISION;

      before = prev;
      prev = { type, text };
    },
  };
}

/**
 * Reads JavaScript token by token and reports what it finds. Strings, template literals and regex
 * literals are single tokens, so a consumer never sees their content as code.
 *
 * The items are "newline", "space" (also for comments), "comment" (a `/*!` comment with its text)
 * and the tokens "word", "number", "literal" and "punct" with their text.
 *
 * @param {string} src
 * @param {number} start - Index to start at.
 * @param {boolean} stopAtBrace - Stop after the first `}` that closes nothing, as the end of a `${}`.
 * @param {(type: string, text?: string) => void} onItem
 * @returns {number} Index where the reading stopped.
 */
function scanCode(src, start, stopAtBrace, onItem) {
  const slash = createSlashTracker();
  let depth = 0;
  // Tells if whitespace or a comment came after the last token
  let gap = false;
  // Tells if a line break came after the last token
  let lineBreak = false;
  let i = start;

  const token = (type, text) => {
    slash.accept(type, text, !gap, lineBreak);
    gap = false;
    lineBreak = false;
    onItem(type, text);
  };

  while (i < src.length) {
    const c = src[i];
    const next = src[i + 1];

    if (isLineTerminator(c)) {
      gap = true;
      lineBreak = true;
      onItem("newline");
      i++;
    } else if (/\s/.test(c)) {
      gap = true;
      onItem("space");
      i++;
    } else if (c === "/" && next === "/") {
      gap = true;
      while (i < src.length && !isLineTerminator(src[i])) i++;
    } else if (c === "/" && next === "*") {
      const end = src.indexOf("*/", i + 2);
      const stop = end === -1 ? src.length : end + 2;
      const comment = src.slice(i, stop);
      gap = true;
      lineBreak ||= LINE_TERMINATOR.test(comment);
      if (src[i + 2] === "!") onItem("comment", comment);
      else onItem(LINE_TERMINATOR.test(comment) ? "newline" : "space");
      i = stop;
    } else if (c === "'" || c === '"') {
      const end = skipString(src, i);
      token("literal", src.slice(i, end));
      i = end;
    } else if (c === "`") {
      const end = skipTemplate(src, i);
      token("literal", src.slice(i, end));
      i = end;
    } else if (c === "/" && slash.state(lineBreak) !== DIVISION) {
      let end = skipRegex(src, i);
      // When unsure, a slash right behind the literal means that a division was taken for a regex
      if (
        slash.state(lineBreak) === UNSURE &&
        (src[end] === "/" || src[end] === "*")
      )
        end = -1;
      if (end === -1) {
        token("punct", "/");
        i++;
      } else {
        token("literal", src.slice(i, end));
        i = end;
      }
    } else if (isWordChar(c) || (c === "\\" && next === "u")) {
      let end = skipWord(src, i);
      const isNumber = /\d/.test(c);
      // The dot of a number such as `5.` belongs to it, except in a hex, binary or octal number
      if (isNumber && src[end] === "." && !/^0[xob]/i.test(src.slice(i, end))) {
        end = skipWord(src, end + 1);
      }
      token(isNumber ? "number" : "word", src.slice(i, end));
      i = end;
    } else if (c === "." && next === "." && src[i + 2] === ".") {
      token("punct", "...");
      i += 3;
    } else if (stopAtBrace && c === "}" && depth === 0) {
      return i + 1;
    } else {
      if (c === "{") depth++;
      else if (c === "}") depth--;
      token("punct", c);
      i++;
    }
  }
  return i;
}

/**
 * Minifies JavaScript without changing what it does: removes comments and extra whitespace outside
 * of strings, template literals and regex literals, and keeps line breaks so that ASI still works.
 *
 * @param {string} code - The JavaScript source.
 * @returns {string} The minified source.
 */
function minifyJS(code) {
  const src = code.replace(/\r\n?/g, "\n");
  let out = "";
  // The last two characters of `out`, read instead of `out` so that it is not flattened on every token
  let tail = "";
  let pendingSpace = false;
  let pendingNewline = false;

  // Keeps `<` `!` `--` apart, because written together they start an HTML-like comment
  const needsSpaceBetween = (next) => {
    const prev = tail[tail.length - 1];
    if ((prev === "<" && next === "!") || (next === "-" && tail === "<!"))
      return true;
    return !(NO_SPACE_AROUND.has(prev) || NO_SPACE_AROUND.has(next));
  };

  const emit = (text) => {
    let separator = "";
    if (tail !== "") {
      if (pendingNewline) separator = "\n";
      else if (pendingSpace && needsSpaceBetween(text[0])) separator = " ";
    }
    pendingSpace = false;
    pendingNewline = false;
    out += separator + text;
    tail = (text.length > 1 ? text : tail + separator + text).slice(-2);
  };

  scanCode(src, 0, false, (type, text) => {
    if (type === "newline") pendingNewline = true;
    else if (type === "space") pendingSpace = true;
    else emit(text);
  });

  return out;
}

/**
 * Minifies CSS: removes comments and extra whitespace outside of strings and `url()`.
 *
 * @param {string} css - The CSS source.
 * @returns {string} The minified CSS.
 */
function minifyCSS(css) {
  const src = css.replace(/\r\n?/g, "\n");
  let out = "";
  let pendingSpace = false;
  let i = 0;

  const emit = (text) => {
    if (pendingSpace && out !== "") {
      const prev = out[out.length - 1];
      if (!"{};,".includes(prev) && !"{};,".includes(text[0])) out += " ";
    }
    pendingSpace = false;
    out += text;
  };

  while (i < src.length) {
    const c = src[i];

    if (/\s/.test(c)) {
      pendingSpace = true;
      i++;
    } else if (c === "/" && src[i + 1] === "*") {
      const end = src.indexOf("*/", i + 2);
      i = end === -1 ? src.length : end + 2;
      pendingSpace = true;
    } else if (c === "'" || c === '"') {
      const end = skipString(src, i);
      emit(src.slice(i, end));
      i = end;
    } else if (/^url\(/i.test(src.slice(i, i + 4))) {
      const end = src.indexOf(")", i);
      const stop = end === -1 ? src.length : end + 1;
      emit(src.slice(i, stop));
      i = stop;
    } else {
      emit(c);
      i++;
    }
  }

  return out;
}

export { minifyJS, minifyCSS };
