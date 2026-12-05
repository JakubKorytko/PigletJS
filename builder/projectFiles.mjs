/**
 * Returns the text of a package.json with the scripts of the template that are missing added.
 * Existing scripts stay as they are. Returns null when there is nothing to add.
 *
 * @param {string} currentText - The package.json text of the project.
 * @param {Record<string, string>} templateScripts - The scripts of the template.
 * @returns {string | null}
 */
export function withMissingScripts(currentText, templateScripts) {
  const current = JSON.parse(currentText);
  const scripts = { ...current.scripts };
  let changed = false;

  for (const [name, command] of Object.entries(templateScripts ?? {})) {
    if (!(name in scripts)) {
      scripts[name] = command;
      changed = true;
    }
  }

  if (!changed) return null;

  const indent = /^([ \t]+)"/m.exec(currentText)?.[1] ?? "  ";
  const ending = currentText.endsWith("\n") ? "\n" : "";
  return JSON.stringify({ ...current, scripts }, null, indent) + ending;
}

const sameIgnoreRule = (a, b) => {
  const plain = (rule) => rule.trim().replace(/^\//, "").replace(/\/$/, "");
  return plain(a) === plain(b);
};

/**
 * Returns the text of a .gitignore with the rule added. Returns null when the rule is already there.
 *
 * @param {string} text - The .gitignore text, empty when there is no file.
 * @param {string} rule - The rule to add, for example `/piglet/`.
 * @returns {string | null}
 */
export function withIgnoreRule(text, rule) {
  if (text.split(/\r?\n/).some((line) => sameIgnoreRule(line, rule))) {
    return null;
  }

  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const base = text === "" || text.endsWith("\n") ? text : text + eol;
  return base + rule + eol;
}
