// noinspection JSUnresolvedReference

/** @type {import("./chrome.d.js").Chrome} */
const chromeExtension = globalThis.chrome;

/** Identifies a node among its siblings across two renders. */
const keyOf = (node) => {
  if (node.nodeType !== Node.ELEMENT_NODE) return "#text";
  const { k, label, path } = node.dataset;
  const id = k ?? label ?? path ?? node.firstElementChild?.dataset.k ?? "";
  return `${node.tagName}.${node.classList[0] ?? ""}#${id}`;
};

const syncElement = (current, next) => {
  for (const { name } of [...current.attributes]) {
    if (!next.hasAttribute(name)) current.removeAttribute(name);
  }

  // A highlight that is still on has to be taken off to play again
  if (next.classList.contains("flash")) {
    current.classList.remove("flash");
    void current.offsetWidth;
  }

  for (const { name, value } of [...next.attributes]) {
    if (current.getAttribute(name) !== value) current.setAttribute(name, value);
  }

  if (current instanceof HTMLInputElement) {
    const isEdited =
      current === document.activeElement &&
      current.value !== current.initialValue;
    if (!isEdited) current.value = current.initialValue = next.value;
    return;
  }

  morphChildren(current, next);
};

/** Makes the children of `current` look like those of `next`, keeping the nodes that stay. */
function morphChildren(current, next) {
  const pool = new Map();
  for (const child of current.childNodes) {
    const key = keyOf(child);
    if (!pool.has(key)) pool.set(key, []);
    pool.get(key).push(child);
  }

  const pairs = [...next.childNodes].map((wanted) => [
    pool.get(keyOf(wanted))?.shift(),
    wanted,
  ]);

  // Leftovers go first, so the nodes that stay are not moved and keep the focus
  for (const leftover of [...pool.values()].flat()) leftover.remove();

  let position = current.firstChild;
  for (const [kept, wanted] of pairs) {
    if (kept?.nodeType === Node.ELEMENT_NODE) {
      syncElement(kept, wanted);
    } else if (kept && kept.nodeValue !== wanted.nodeValue) {
      kept.nodeValue = wanted.nodeValue;
    }

    const node = kept ?? wanted;
    if (node === position) position = position.nextSibling;
    else current.insertBefore(node, position);
  }
}

const patch = (container, content) => {
  const holder = document.createElement("div");
  holder.append(content);
  morphChildren(container, holder);
};

const openState = new Map();

const trackToggles = (container, prefix) => {
  container.addEventListener(
    "toggle",
    (event) => {
      const target = event.target;
      if (target instanceof HTMLDetailsElement && target.dataset.k) {
        openState.set(`${prefix}${target.dataset.k}`, target.open);
      }
    },
    true,
  );
};

const isOpen = (prefix, key, fallback) =>
  openState.get(`${prefix}${key}`) ?? fallback;

function renderTree(tree, prefix = "") {
  if (!tree || typeof tree !== "object") return document.createTextNode("");

  const fragment = document.createDocumentFragment();

  for (const [rawKey, children] of Object.entries(tree)) {
    const isHTML = rawKey.startsWith("[HTML]");
    const key = isHTML ? rawKey.replace("[HTML]", "").toLowerCase() : rawKey;
    const path = `${prefix}/${rawKey}`;
    const count = children ? Object.keys(children).length : 0;

    const label = document.createElement("span");
    label.textContent = isHTML ? `<${key}` : key;
    label.className = `chip ${isHTML ? "html-component" : "user-component"}`;

    if (count > 0) {
      const details = document.createElement("details");
      details.className = "node";
      details.dataset.k = path;
      details.dataset.label = key;
      details.open = isOpen("t:", path, true);

      const summary = document.createElement("summary");
      const chevron = document.createElement("i");
      chevron.className = "chevron";
      const kids = document.createElement("span");
      kids.className = "kids";
      kids.textContent = String(count);
      summary.append(chevron, label, kids);

      const wrapper = document.createElement("div");
      wrapper.className = "children";
      wrapper.appendChild(renderTree(children, path));

      details.append(summary, wrapper);
      fragment.appendChild(details);
    } else {
      const node = document.createElement("div");
      node.className = "node";
      node.dataset.label = key;
      const row = document.createElement("div");
      row.className = "row";
      row.appendChild(label);
      node.appendChild(row);
      fragment.appendChild(node);
    }
  }

  return fragment;
}

function parseValue(value) {
  if (value === "true") {
    return true;
  } else if (value === "false") {
    return false;
  }

  const numValue = Number(value);
  if (!isNaN(numValue)) {
    return numValue;
  }

  try {
    const parsedValue = JSON.parse(value);
    if (typeof parsedValue === "object") {
      return parsedValue;
    }
  } catch (e) {
    return value;
  }

  return value;
}

/**
 * Parses a dataset path from a DOM input element to extract state information
 * for setting a nested property within a state object.
 *
 * Expected `data-path` format: `"stateName.key.subkey1.subkey2..."`.
 *
 * @param {HTMLInputElement} input - The input element containing a `data-path` attribute and a value.
 * @returns {{
 *   key: string,
 *   stateName: string,
 *   path: string[],
 *   value: any
 * } | undefined} An object with:
 *   - `stateName`: the top-level state identifier,
 *   - `key`: the direct key in the state object (second segment),
 *   - `path`: the remaining nested path (from the third segment onward),
 *   - `value`: the parsed value from the input.
 */
const setStateProperty = (input) => {
  const parts = input.dataset.path.split(".");

  if (parts.length < 2) {
    console.error(
      `Invalid data-path format: "${input.dataset.path}". Expected at least two segments.`,
    );
    return;
  }

  if (parts.length === 2) {
    return {
      key: parts.at(1),
      stateName: parts.at(0),
      value: parseValue(input.value),
      path: [],
    };
  }

  return {
    key: parts.at(1),
    stateName: parts.at(0),
    path: parts.slice(2),
    value: parseValue(input.value),
  };
};

const boundInputs = new WeakSet();

const addStateListeners = (port) => {
  document.querySelectorAll(".state-input").forEach(
    (
      /** @type {HTMLInputElement} */
      input,
    ) => {
      if (boundInputs.has(input)) return;
      boundInputs.add(input);
      input.initialValue ??= input.value;

      input.addEventListener("blur", () => {
        // A field that the app removed also loses the focus
        if (!input.isConnected) return;

        // The switch follows a typed value at once, like the text does
        if (input.value === "true" || input.value === "false") {
          input.parentElement
            .querySelector(":scope > .switch")
            ?.setAttribute("aria-checked", input.value);
        }
        if (input.value === input.initialValue) return;

        const data = setStateProperty(input);

        if (!data) return;

        port.postMessage({
          type: "MODIFY_STATE",
          payload: data,
          source: "PIGLET_PANEL",
          tabId: chromeExtension.devtools?.inspectedWindow?.tabId,
        });
      });

      input.addEventListener("focus", () => {
        input.initialValue = input.value;
      });

      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") input.blur();
      });
    },
  );
};

let lastValues = new Map();
let nextValues = new Map();

const valueType = (value) => {
  if (value === null) return "null";
  return typeof value;
};

const countOf = (value) => Object.keys(value).length;

const cardKind = (key) => {
  if (key === "Herd") return "herd";
  if (key === "Litter") return "litter";
  return "component";
};

const cardBadge = { herd: "$H", litter: "$L", component: "$P" };

const chevronEl = () => {
  const chevron = document.createElement("i");
  chevron.className = "chevron";
  return chevron;
};

const snapshotTag = () => {
  const tag = document.createElement("span");
  tag.className = "snapshot-tag";
  tag.textContent = "snapshot";
  return tag;
};

const trackValue = (el, inputPath, value) => {
  const text = String(value);
  nextValues.set(inputPath, text);
  if (lastValues.size && lastValues.has(inputPath)) {
    if (lastValues.get(inputPath) !== text) el.classList.add("flash");
  }
};

const switchFor = (value) => {
  const toggle = document.createElement("button");
  toggle.className = "switch";
  toggle.type = "button";
  toggle.setAttribute("role", "switch");
  toggle.setAttribute("aria-checked", String(value));
  toggle.addEventListener("click", () => {
    // Looked up on click: the field next to a kept or a new switch may come from another render
    const input = toggle.parentElement.querySelector(":scope > .state-input");
    input.focus();
    input.value = String(input.value !== "true");
    input.blur();
  });
  return toggle;
};

function renderStateTree(
  obj,
  parentKey = null,
  path = null,
  accessors = null,
  locked = false,
) {
  if (typeof obj !== "object" || obj === null) {
    return document.createTextNode(String(obj));
  }

  const ul = document.createElement("ul");
  const isRoot = path === null;
  let index = 0;

  Object.entries(obj).forEach(([key, value]) => {
    const inputPath = `${path ? `${path}.` : ""}${key}`;
    const isSnapshot = locked || Boolean(accessors?.has(inputPath));
    const isObject = typeof value === "object" && value !== null;

    if (isObject) {
      const details = document.createElement("details");
      const summary = document.createElement("summary");
      details.dataset.k = inputPath;
      details.dataset.label = key;

      const name = document.createElement("span");
      name.textContent = key;
      name.className = isSnapshot ? "key is-snapshot" : "key";

      const size = document.createElement("span");
      size.className = "size";
      size.textContent = `${countOf(value)}`;

      if (isRoot) {
        const kind = cardKind(key);
        details.className = "card";
        details.dataset.kind = kind;
        details.style.setProperty("--i", String(index));
        details.open = isOpen("s:", inputPath, true);
        const badge = document.createElement("span");
        badge.className = "badge";
        badge.textContent = cardBadge[kind];
        summary.append(chevronEl(), name, badge, size);
        details.append(
          summary,
          renderStateTree(value, key, inputPath, accessors, isSnapshot),
        );
        ul.appendChild(details);
      } else {
        const li = document.createElement("li");
        details.open = isOpen("s:", inputPath, path.split(".").length < 3);
        summary.append(chevronEl(), name);
        if (isSnapshot) summary.appendChild(snapshotTag());
        summary.appendChild(size);
        details.append(
          summary,
          renderStateTree(value, key, inputPath, accessors, isSnapshot),
        );
        li.appendChild(details);
        ul.appendChild(li);
      }
      index++;
      return;
    }

    const li = document.createElement("li");
    li.className = "field";
    li.dataset.label = key;

    const keySpan = document.createElement("span");
    keySpan.className = "key";
    keySpan.textContent = `${key}:`;
    li.appendChild(keySpan);

    if (isSnapshot) {
      const valueEl = document.createElement("span");
      valueEl.className = "snapshot";
      valueEl.dataset.path = inputPath;
      valueEl.textContent = String(value);
      trackValue(valueEl, inputPath, value);
      li.append(valueEl, snapshotTag());
    } else {
      const input = document.createElement("input");
      input.className = "state-input";
      input.dataset.path = inputPath;
      input.dataset.t = valueType(value);
      input.value = String(value);
      input.spellcheck = false;
      trackValue(input, inputPath, value);
      if (typeof value === "boolean") li.appendChild(switchFor(value));
      li.appendChild(input);
    }

    ul.appendChild(li);
    index++;
  });

  return ul;
}

function refreshCounts() {
  const trees = document.querySelectorAll("#tree .user-component").length;
  const cards = document.querySelectorAll("#state > ul > .card").length;
  document.getElementById("tree-count").textContent = trees
    ? String(trees)
    : "";
  document.getElementById("state-count").textContent = cards
    ? String(cards)
    : "";
}

/** Shows rows whose label matches the filter, their ancestors and their descendants. */
function applyFilter() {
  const query = document.getElementById("filter").value.trim().toLowerCase();
  const panel = document.querySelector(".panel.active");
  if (!panel) return;

  const rows = [...panel.querySelectorAll("[data-label]")];
  for (const row of rows) {
    row.dataset.m =
      query && row.dataset.label.toLowerCase().includes(query) ? "1" : "";
  }

  for (const row of rows) {
    let visible = !query || row.dataset.m === "1";
    if (!visible) {
      visible = rows.some(
        (other) => other.dataset.m === "1" && row.contains(other),
      );
    }
    if (!visible) {
      for (
        let el = row.parentElement;
        el && el !== panel;
        el = el.parentElement
      ) {
        if (el.dataset?.m === "1") visible = true;
      }
    }
    row.hidden = !visible;
    if (query && visible && row instanceof HTMLDetailsElement) {
      const hasMatch = rows.some(
        (o) => o !== row && o.dataset.m === "1" && row.contains(o),
      );
      if (hasMatch) row.open = true;
    }
  }

  panel.querySelector(".empty")?.remove();
  if (query && rows.every((row) => row.hidden)) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = `Nothing matches "${query}"`;
    panel.appendChild(empty);
  }
}

function setAllOpen(open) {
  document
    .querySelectorAll(".panel.active details")
    .forEach((details) => (details.open = open));
}

function setupToolbar() {
  trackToggles(document.getElementById("tree"), "t:");
  trackToggles(document.getElementById("state"), "s:");
  document.getElementById("filter").addEventListener("input", applyFilter);
  document
    .getElementById("expand")
    .addEventListener("click", () => setAllOpen(true));
  document
    .getElementById("collapse")
    .addEventListener("click", () => setAllOpen(false));
  document.querySelectorAll(".tab").forEach((tab) =>
    tab.addEventListener("click", () => {
      document.querySelector(".tabs").dataset.active = tab.dataset.panel;
      setTimeout(applyFilter);
    }),
  );
}

const liveLabels = {
  waiting: "waiting",
  live: "live",
  offline: "offline",
  noapp: "no app",
};

/** Connection badge: waiting for data, live (data arrived), no app (nothing answered) or offline (port closed). */
function setLive(state) {
  const live = document.getElementById("live");
  live.dataset.state = state === "noapp" ? "offline" : state;
  document.getElementById("live-label").textContent = liveLabels[state];
}

function pulseLive() {
  const live = document.getElementById("live");
  setLive("live");
  live.classList.remove("pulse");
  void live.offsetWidth;
  live.classList.add("pulse");
}

function emptyState(container) {
  const empty = document.createElement("div");
  empty.className = "empty";
  empty.textContent = "No state yet";
  container.appendChild(empty);
}

function renderDOM(id, payload, accessors = null) {
  const container = document.getElementById(id);
  let html;
  if (id === "state") {
    nextValues = new Map();
    html = renderStateTree(payload, null, null, accessors);
    lastValues = nextValues;
  } else {
    html = renderTree(payload);
  }
  document.getElementById("warning").style.display = "none";
  patch(container, html);
  if (id === "state" && !Object.keys(payload ?? {}).length) {
    emptyState(container);
  }
}

const accessorSet = (paths) => new Set(Array.isArray(paths) ? paths : []);

function updateDOM(type, payload, port) {
  if (type === "INITIAL_DATA") {
    renderDOM("state", payload.state, accessorSet(payload.accessors));
    renderDOM("tree", payload.tree);
  } else if (type === "STATE_UPDATE") {
    const state = payload && "state" in payload ? payload.state : payload;
    const accessors = accessorSet(payload?.accessors);
    renderDOM("state", state, accessors);
  } else if (type === "TREE_UPDATE") {
    renderDOM("tree", payload);
  }
  addStateListeners(port);
  refreshCounts();
  applyFilter();
  pulseLive();
}

export { updateDOM, setupToolbar, setLive };
