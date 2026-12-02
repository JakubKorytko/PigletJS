import CONST from "../misc/CONST.mjs";

const WATCHER = 0;
const GENERATED = 1;
const ERRORS = 2;
const UPDATES = 3;

let active = null;
let forward = null;
let logCapture = null;
let parentMessages = false;

/**
 * @param {unknown} value
 * @returns {string}
 */
function stringify(value) {
  if (Array.isArray(value)) {
    return value
      .map((item) => stringify(item))
      .filter((item) => item !== "")
      .join(" ");
  }
  if (value instanceof Error) {
    const name = value.name || "Error";
    return value.message ? `${name}: ${value.message}` : name;
  }
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (typeof value === "object" && value && "message" in value) {
    const message = /** @type {{ message?: unknown }} */ (value).message;
    if (typeof message === "string" && message) return message;
  }
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

/**
 * @param {string} text
 * @returns {string}
 */
function oneLine(text) {
  return text.replace(/\s+/g, " ").trim();
}

/**
 * Drops a leading status mark so a narrow cell keeps the sentence.
 *
 * @param {string} text
 * @returns {string}
 */
function stripMark(text) {
  return oneLine(text).replace(/^(?:\p{Extended_Pictographic}\uFE0F?\s*)+/u, "").trim();
}

/**
 * @param {string} path
 * @returns {number}
 */
function columnFor(path) {
  if (path === "components.watchingForChanges" || path === "components.changed") {
    return WATCHER;
  }
  if (path === "components.generated") return GENERATED;
  if (
    /error|fail|missing|notfound|unsupported|couldnt|directorydonotexist|invalidpath|invalidmessage|evaluating/i.test(
      path,
    )
  ) {
    return ERRORS;
  }
  return UPDATES;
}

/**
 * @param {string} path
 * @param {unknown} rendered
 * @param {unknown[]} args
 * @returns {string}
 */
function cellText(path, rendered, args) {
  if (
    path === "components.generated" ||
    path === "components.watchingForChanges" ||
    path === "components.changed"
  ) {
    const picked = args.find(
      (arg) => typeof arg === "string" || typeof arg === "number",
    );
    if (picked != null && String(picked).trim() !== "") return oneLine(String(picked));
  }

  let text = stripMark(stringify(rendered));
  if (typeof rendered === "string" && args.length > 0) {
    const extra = args
      .map((arg) => stringify(arg))
      .filter((item) => item !== "")
      .join(" ");
    if (extra && !text.includes(extra)) text = `${text} ${extra}`.trim();
  }
  return text;
}

class ServerInfo {
  /**
   * @param {NodeJS.WriteStream} stream
   */
  constructor(stream) {
    this.stream = stream;
    this.columns = [[], [], [], []];
    this.columnNames = ["Watcher", "Generated", "Errors", "Updates"];
    this.bottom = ["Connected clients: 0", `PORT: ${CONST.PORT}`, ""];
    this.rendering = false;
    this.columns[UPDATES].unshift("Server start");

    if (typeof stream.on === "function") {
      stream.on("resize", () => this.render());
    }
    this.render();
  }

  size() {
    const fullTitle = "╔══════════════ PigletJS Server ══════════════╗";
    const width = Math.max(4, this.stream.columns || 80);
    const height = Math.max(10, (this.stream.rows || 24) - 2);
    const title =
      fullTitle.length > width ? fullTitle.slice(0, width) : fullTitle;
    return { width, height, rows: Math.max(1, height - 6), title };
  }

  /**
   * @param {string} text
   * @param {number} width
   * @returns {string}
   */
  centerText(text, width) {
    const padding = Math.max(0, Math.floor((width - text.length) / 2));
    return " ".repeat(padding) + text;
  }

  /**
   * @param {number} width
   * @param {string} left
   * @param {string} mid
   * @param {string} right
   * @returns {string}
   */
  drawBoxLine(width, left, mid, right) {
    return left + mid.repeat(Math.max(0, width - 2)) + right;
  }

  /**
   * @param {string} text
   * @param {number} width
   * @returns {string}
   */
  padCell(text, width) {
    const inner = Math.max(0, width - 2);
    return " " + oneLine(text).slice(0, inner).padEnd(inner) + " ";
  }

  render() {
    if (this.rendering) return;
    this.rendering = true;
    try {
      const { width, rows, title } = this.size();
      const orange = CONST.consoleCodes.colors.orange;
      const yellow = CONST.consoleCodes.colors.yellow;
      const reset = CONST.consoleCodes.colorReset;
      const inner = Math.max(0, width - 2);
      const colWidth = Math.max(1, Math.floor((width - 5) / 4));
      const lines = [];

      lines.push(
        orange +
          this.centerText(title, width) +
          reset,
      );
      lines.push("");

      let nameLine = " ";
      for (let i = 0; i < 4; i++) {
        nameLine += this.padCell(this.columnNames[i], colWidth);
        if (i !== 3) nameLine += " ";
      }
      lines.push(yellow + nameLine + reset);
      lines.push(orange + this.drawBoxLine(width, "╭", "─", "╮") + reset);

      for (let row = 0; row < rows; row++) {
        let body = "";
        for (let col = 0; col < 4; col++) {
          body += this.padCell(this.columns[col][row] ?? "", colWidth);
          if (col !== 3) body += " ";
        }
        if (body.length > inner) body = body.slice(0, inner);
        else body = body.padEnd(inner);
        lines.push(orange + "│" + reset + body + orange + "│" + reset);
      }

      lines.push(orange + this.drawBoxLine(width, "╰", "─", "╯") + reset);
      lines.push("");

      lines.push(yellow + this.bottomLine(width) + reset);

      this.stream.write("\x1Bc" + lines.join("\n") + "\n");
    } catch {
      // A closed terminal should not take the server down.
    } finally {
      this.rendering = false;
    }
  }

  /**
   * @param {number} index
   * @param {string} value
   */
  pushToColumn(index, value) {
    if (index < WATCHER || index > UPDATES) return;
    const text = oneLine(value);
    if (!text) return;
    this.columns[index].unshift(text);
    const limit = this.size().rows;
    if (this.columns[index].length > limit) this.columns[index].length = limit;
    this.render();
  }

  /**
   * Keeps the client count and the port whole by shortening labels before cutting digits.
   *
   * @param {number} width
   * @returns {string}
   */
  bottomLine(width) {
    const clients = this.bottom[0] ?? "";
    const port = this.bottom[1] ?? "";
    const extra = this.bottom[2] ?? "";
    const count = clients.match(/(\d+)\s*$/)?.[1] ?? "";
    const portNum = port.match(/(\d+)\s*$/)?.[1] ?? "";
    const full = [clients, port, extra].filter((part) => part !== "").join("   ");
    if (full.length <= width) {
      const midAt = Math.max(clients.length + 3, Math.floor(width / 3));
      if (!port || clients.length >= midAt) return full.slice(0, width);
      return (clients.padEnd(midAt) + port).slice(0, width);
    }
    const compact = [`Clients: ${count}`, portNum ? `PORT: ${portNum}` : ""]
      .filter((part) => part !== "" && part !== "Clients: ")
      .join("  ");
    if (compact.length <= width) return compact;
    const tiny = [count, portNum].filter((part) => part !== "").join(" @ ");
    return tiny.slice(0, width);
  }

  /**
   * @param {number} index
   * @param {string} value
   */
  setBottom(index, value) {
    if (index < 0 || index > 2) return;
    this.bottom[index] = oneLine(value);
    this.render();
  }

  /**
   * @param {string} path
   * @param {unknown} rendered
   * @param {unknown[]} args
   */
  pushMessage(path, rendered, args) {
    const text = cellText(path, rendered, args);
    if (!text) return;
    this.pushToColumn(columnFor(path), text);
  }
}

/**
 * Keeps plain `console.log` / `console.error` inside the view.
 * The watcher process still owns stdin (`r`, `s`, Ctrl+C).
 *
 * @param {ServerInfo} view
 */
function installCapture(view) {
  if (logCapture) return;
  const originalLog = console.log.bind(console);
  const originalError = console.error.bind(console);
  logCapture = { originalLog, originalError };

  console.log = (...args) => {
    if (view.rendering) {
      originalLog(...args);
      return;
    }
    const text = args
      .map((arg) => stringify(arg))
      .join(" ")
      .trim();
    if (!text) return;
    view.pushMessage("console.log", text, []);
  };

  console.error = (...args) => {
    if (view.rendering) {
      originalError(...args);
      return;
    }
    const text = args
      .map((arg) => stringify(arg))
      .join(" ")
      .trim();
    if (!text) return;
    view.pushMessage("console.error", text, []);
  };
}

/**
 * Opens the status view when stdout is a terminal.
 * Does not read stdin and does not change the raw mode.
 *
 * @param {NodeJS.WriteStream} [stream]
 * @returns {ServerInfo | null}
 */
function startServerInfo(stream = process.stdout) {
  if (active) return active;
  if (!stream || !stream.isTTY) {
    notifyServerInfoDisabled();
    return null;
  }
  active = new ServerInfo(stream);
  installCapture(active);
  if (!parentMessages) {
    parentMessages = true;
    process.on("message", (msg) => {
      if (msg && msg.type === "serverInfo") applyForwardedServerInfo(msg);
    });
  }
  if (typeof process.send === "function") {
    try {
      process.send({ type: "serverInfoReady", enabled: true });
    } catch {
      // Parent already exited.
    }
  }
  return active;
}

/**
 * Tells the parent there is no screen to draw on, so it keeps plain logs.
 */
function notifyServerInfoDisabled() {
  if (typeof process.send !== "function") return;
  try {
    process.send({ type: "serverInfoReady", enabled: false });
  } catch {
    // Parent already exited.
  }
}

/**
 * Parent watcher forwards its own status lines to the child view.
 * Pass null to print straight to the console again.
 *
 * @param {((payload: { type: string, path: string, text: string, args: string[] }) => void) | null} send
 */
function setServerInfoForward(send) {
  forward = send || null;
}

/**
 * @param {string} path
 * @param {unknown} rendered
 * @param {unknown[]} [args]
 * @returns {boolean} True when the status view consumed the line.
 */
function publishConsoleMessage(path, rendered, args = []) {
  if (active) {
    active.pushMessage(path, rendered, args);
    return true;
  }
  if (!forward) return false;
  try {
    forward({
      type: "serverInfo",
      path,
      text: stringify(rendered),
      args: args.map((arg) => stringify(arg)),
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {number} count
 */
function setConnectedClients(count) {
  if (!active) return;
  const total = Number(count);
  if (!Number.isFinite(total) || total < 0) return;
  active.setBottom(0, `Connected clients: ${total}`);
}

/**
 * @param {{ type?: string, path?: string, text?: unknown, args?: unknown[] }} msg
 */
function applyForwardedServerInfo(msg) {
  if (!active || !msg || msg.type !== "serverInfo" || typeof msg.path !== "string") {
    return;
  }
  active.pushMessage(msg.path, msg.text, Array.isArray(msg.args) ? msg.args : []);
}

export {
  startServerInfo,
  notifyServerInfoDisabled,
  setServerInfoForward,
  publishConsoleMessage,
  setConnectedClients,
  applyForwardedServerInfo,
};
