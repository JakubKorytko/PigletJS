// noinspection JSUnresolvedReference

/** @type {import("./chrome.d.js").Chrome} */
const chromeExtension = globalThis.chrome;

const wasStateClearedRef = {
  value: null,
};

/**
 * Attaches a `MutationObserver` to a DOM node to monitor for changes in its child elements.
 * Specifically, it observes for the removal of `<ul>` elements and updates a reference
 * (`wasStateClearedRef.value`) to the currently focused element when such a removal occurs.
 *
 * @param {Node} node - The DOM node to observe for mutations.
 */
function attachMutationObserver(node) {
  const observer = new MutationObserver((mutationsList) => {
    for (const mutation of mutationsList) {
      for (const removedNode of mutation.removedNodes) {
        if (removedNode.tagName === "UL") {
          wasStateClearedRef.value = document.activeElement;
        }
      }
    }
  });

  observer.observe(node, {
    childList: true,
    subtree: true,
  });
}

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

const addStateListeners = (port) => {
  document.querySelectorAll(".state-input").forEach(
    (
      /** @type {HTMLInputElement} */
      input,
    ) => {
      input.initialValue ??= input.value;

      input.addEventListener("blur", () => {
        if (wasStateClearedRef.value === input) return;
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
        if (wasStateClearedRef.value === input) return;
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

const switchFor = (input, value) => {
  const toggle = document.createElement("button");
  toggle.className = "switch";
  toggle.type = "button";
  toggle.setAttribute("role", "switch");
  toggle.setAttribute("aria-checked", String(value));
  toggle.addEventListener("click", () => {
    input.focus();
    input.value = String(input.value !== "true");
    toggle.setAttribute("aria-checked", input.value);
    input.blur();
  });

  // The switch follows a typed value at once, like the text does
  input.addEventListener("blur", () => {
    if (input.value === "true" || input.value === "false") {
      toggle.setAttribute("aria-checked", input.value);
    }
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
      if (typeof value === "boolean") li.appendChild(switchFor(input, value));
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

function updateTreePreservingUI(container, newTreeData) {
  container.replaceChildren(renderTree(newTreeData));
}

function updateStateTreePreservingUI(container, newState, accessors = null) {
  const active = document.activeElement;
  let focusKey = null;
  let focusInitialValue = null;
  let focusValue = null;
  let selectionStart = null;

  if (
    active?.classList.contains("state-input") &&
    active instanceof HTMLInputElement
  ) {
    focusKey = active.dataset.path;
    focusInitialValue = active.initialValue;
    focusValue = active.value;
    selectionStart = active.selectionStart;
  }

  nextValues = new Map();
  const newTree = renderStateTree(newState, null, null, accessors);
  lastValues = nextValues;

  container.innerHTML = "";
  container.appendChild(newTree);
  if (!Object.keys(newState ?? {}).length) emptyState(container);

  if (focusKey !== null) {
    const newInput = [...container.querySelectorAll(".state-input")].find(
      (input) => input.dataset.path === focusKey,
    );
    if (newInput instanceof HTMLInputElement) {
      if (focusInitialValue !== focusValue) {
        newInput.value = focusValue;
        newInput.initialValue = focusInitialValue;
        newInput.classList.remove("flash");
      }
      newInput.focus();
      if (selectionStart !== null) {
        newInput.setSelectionRange(selectionStart, selectionStart);
      }
    }
  }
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
  container.innerHTML = "";
  container.appendChild(html);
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
    updateStateTreePreservingUI(
      document.getElementById("state"),
      state,
      accessors,
    );
  } else if (type === "TREE_UPDATE") {
    updateTreePreservingUI(document.getElementById("tree"), payload);
  }
  addStateListeners(port);
  if (type === "STATE_UPDATE" || type === "INITIAL_DATA") {
    wasStateClearedRef.value = null;
  }
  refreshCounts();
  applyFilter();
  pulseLive();
}

export { updateDOM, attachMutationObserver, setupToolbar, setLive };
