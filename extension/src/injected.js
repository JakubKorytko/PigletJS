let previousState;
let previousAccessors = [];

/**
 * @typedef {{
 * globalState: Object<string, any>,
 * herd: {
 *   globalState: Object<string, any>,
 * },
 * __componentName: string,
 * }} PigletMinimalComponentProperties
 */

/**
 * Transforms the component state into a simplified structure for easier handling.
 * It extracts the state from the provided input object, which represents the state
 * of multiple components, and returns it in a simplified format.
 *
 * @param {Object} input - The input object containing component data.
 * @returns {Object} - The transformed component state.
 */
function transformComponentState(input) {
  const result = {};

  for (const component in input) {
    const componentData = input[component];
    let state = {};

    for (const stateKey in componentData) {
      const stateData = componentData[stateKey];

      if (stateData._state !== undefined) {
        state[stateKey] = stateData._state;
      } else if (stateKey === "_state") {
        state = extractSimpleData(stateData);
      }
    }

    result[component] = state;
  }

  return result;
}

/**
 * A State record is the shell around `_state`. Paths skip that shell so they match the panel.
 * @param {unknown} value
 */
const isArrayIndex = (key) => {
  if (typeof key !== "string" || key === "") return false;
  const index = Number(key);
  return (
    Number.isInteger(index) &&
    index >= 0 &&
    index < 2 ** 32 - 1 &&
    String(index) === key
  );
};

const isStateShell = (value) =>
  Boolean(
    value &&
    typeof value === "object" &&
    typeof value.setState === "function" &&
    typeof value._notify === "function",
  );

/**
 * Enumerable keys, plus accessor names. Prototype getters are not enumerable, so `Object.keys` misses them.
 * @param {object} value
 */
const listKeys = (value) => {
  const keys = new Set(Object.keys(value));
  const addAccessors = (obj) => {
    for (const key of Reflect.ownKeys(obj)) {
      if (typeof key !== "string" || keys.has(key)) continue;
      const desc = Object.getOwnPropertyDescriptor(obj, key);
      if (desc?.get || desc?.set) keys.add(key);
    }
  };

  addAccessors(value);
  let proto = Object.getPrototypeOf(value);
  let depth = 0;
  while (
    proto &&
    proto !== Object.prototype &&
    proto !== Array.prototype &&
    depth < 8
  ) {
    addAccessors(proto);
    proto = Object.getPrototypeOf(proto);
    depth++;
  }
  return [...keys];
};

/**
 * Reads the live object, including getters, into a clone that `postMessage` can carry.
 * Getter-only fields are listed in `accessors` so the panel does not present them as editable state.
 *
 * @param {unknown} data
 * @param {string} [path]
 * @param {string[] | null} [accessors]
 * @param {WeakSet<object>} [seen]
 */
function extractSimpleData(
  data,
  path = "",
  accessors = null,
  seen = new WeakSet(),
) {
  if (typeof data === "function") return null;
  if (typeof data === "symbol") return null;
  if (data instanceof HTMLElement) {
    return data.id || data.className || data.tagName;
  }
  if (data instanceof Date) return data.toISOString();
  if (!data || typeof data !== "object") return data;
  if (seen.has(data)) return "[Circular]";
  seen.add(data);

  try {
    if (Array.isArray(data)) {
      const items = data.map((item, index) =>
        extractSimpleData(
          item,
          path ? `${path}.${index}` : String(index),
          accessors,
          seen,
        ),
      );
      for (const key of listKeys(data)) {
        if (isArrayIndex(key)) {
          const desc = descriptorFor(data, key);
          const indexPath = path ? `${path}.${key}` : key;
          if (desc?.get && !desc.set && accessors && indexPath) {
            accessors.push(indexPath);
          }
          continue;
        }
        const desc = descriptorFor(data, key);
        const nextPath = path ? `${path}.${key}` : key;
        if (desc?.get && !desc.set && accessors && nextPath)
          accessors.push(nextPath);
        let raw;
        try {
          raw = data[key];
        } catch {
          items[key] = null;
          continue;
        }
        if (
          typeof raw === "function" ||
          typeof raw === "symbol" ||
          raw === undefined
        ) {
          continue;
        }
        items[key] = extractSimpleData(raw, nextPath, accessors, seen);
      }
      return items;
    }

    const shell = isStateShell(data);
    const result = {};

    for (const key of listKeys(data)) {
      if (shell && key === "state") continue;
      const desc = descriptorFor(data, key);
      let nextPath = path ? `${path}.${key}` : key;
      if (shell && key === "_state") nextPath = path;
      if (desc?.get && !desc.set && accessors && nextPath)
        accessors.push(nextPath);

      let raw;
      try {
        raw = data[key];
      } catch {
        result[key] = null;
        continue;
      }

      if (typeof raw === "function" || typeof raw === "symbol") continue;
      if (raw === undefined) continue;

      result[key] = extractSimpleData(raw, nextPath, accessors, seen);
    }

    return result;
  } finally {
    seen.delete(data);
  }
}

/**
 * Accessor may live on the instance or on its prototype.
 * @param {object} value
 * @param {string} key
 */
const descriptorFor = (value, key) => {
  let current = value;
  while (current && current !== Object.prototype) {
    const desc = Object.getOwnPropertyDescriptor(current, key);
    if (desc) return desc;
    current = Object.getPrototypeOf(current);
  }
  return undefined;
};

/**
 * Attempts to set a deeply nested property in an object, but only if the full key path already exists.
 *
 * @param {Object} obj - The object to modify.
 * @param {Array<string|number>} keys - An array representing the path of keys to traverse.
 * @param {*} value - The value to set at the target location.
 * @returns {boolean} Returns `true` if the property was successfully set, or `false` if any key in the path does not exist.
 */
const setDeep = (obj, keys, value) => {
  const unsafeKeys = ["__proto__", "constructor", "prototype"];
  if (keys.some((key) => unsafeKeys.includes(key))) return false;

  let current = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    if (current == null || !(keys[i] in current)) return false;
    current = current[keys[i]];
  }
  const lastKey = keys[keys.length - 1];
  if (current == null || !(lastKey in current)) return false;
  current[lastKey] = value;
  return true;
};

/**
 * Updates the state of a specific component by setting the new state value.
 *
 * @param {PigletMinimalComponentProperties} root - The root object containing the global state and Herd state.
 * @param {string} key - The key identifying the component.
 * @param {string} stateName - The name of the state to update.
 * @param {any} value - The new value to set for the state.
 * @param {Array<string|number>} path - The path to the specific state property to update.
 */
function updateState(root, key, stateName, value, path) {
  let state;

  if (stateName === "Litter") {
    const owner = litterOwners(root)[key];
    state = owner?.__litter.globalState[path[0]];
    path = path.slice(1);
  } else if (stateName === "Herd") {
    if (root.__componentName === "Herd") {
      state = root.globalState[key];
    } else {
      state = root.herd.globalState[key];
    }
  } else {
    state = root.globalState[stateName][key];
  }

  if (!state) {
    console.error(
      `State "${stateName}" with key "${key}" not found in global state.`,
    );
    return;
  }

  if (path.length > 0) {
    setDeep(state._state, path, value);
    state._notify();
  } else {
    state.setState(value);
  }

  previousState = mergeHerdWithGlobalState(root).state;

  // A direct state write does not report itself, and the panel shows what it was last sent
  sendStateUpdate(root);
}

/**
 * Merges the global state and the Herd state into a single object.
 * This function simplifies and transforms the global state and Herd state,
 * then combines them into a unified structure.
 *
 * @param {PigletMinimalComponentProperties} root - The root object containing the global state and Herd state.
 * @returns {{ state: Object, accessors: string[] }} Merged state plus getter-only paths.
 */
/**
 * @param {Object} globalState
 * @returns {{ state: Object, accessors: string[] }}
 */
const readGlobal = (globalState) => {
  const accessors = [];
  const simplified = extractSimpleData(globalState, "", accessors);
  const transformed = transformComponentState(simplified);
  const state =
    typeof transformed === "object" && transformed
      ? { ...transformed }
      : transformed;
  return { state, accessors };
};

/**
 * Components that own a Litter, by component key. A Herd root reaches the app root through `originalRoot`.
 * @param {any} root
 * @returns {Object<string, any>}
 */
const litterOwners = (root) => {
  const constructed = (root.originalRoot ?? root).constructedComponents ?? {};
  return Object.fromEntries(
    Object.entries(constructed).filter(([, component]) => component?.__litter),
  );
};

/**
 * Litter state per owning component, keyed by component key.
 * @param {any} root
 * @returns {{ state: Object, accessors: string[] } | null}
 */
const readLitters = (root) => {
  const state = {};
  const accessors = [];
  for (const [key, owner] of Object.entries(litterOwners(root))) {
    const litter = readGlobal(owner.__litter.globalState);
    if (!litter.state || !Object.keys(litter.state).length) continue;
    state[key] = litter.state;
    accessors.push(...litter.accessors.map((item) => `Litter.${key}.${item}`));
  }
  return Object.keys(state).length ? { state, accessors } : null;
};

const mergeHerdWithGlobalState = (root) => {
  const snap = mergeOwnAndHerd(root);
  const litters = readLitters(root);
  if (!litters) return snap;

  const accessors = [
    ...snap.accessors.filter((item) => !item.startsWith("Litter.")),
    ...litters.accessors,
  ];
  previousAccessors = accessors;
  return { state: { ...snap.state, Litter: litters.state }, accessors };
};

const mergeOwnAndHerd = (root) => {
  const own = readGlobal(root.globalState);

  if (root.__componentName === "Herd") {
    const base =
      previousState && typeof previousState === "object" ? previousState : {};
    const state = { ...base, Herd: own.state };
    const accessors = [
      ...previousAccessors.filter((item) => !item.startsWith("Herd.")),
      ...own.accessors.map((item) => `Herd.${item}`),
    ];
    previousAccessors = accessors;
    return { state, accessors };
  }

  previousState = own.state;

  const herd = readGlobal(root.herd.globalState);
  const herdState =
    typeof herd.state === "object" && herd.state
      ? { ...herd.state }
      : herd.state;
  const state =
    typeof own.state === "object" && own.state
      ? { ...own.state, Herd: herdState }
      : { Herd: herdState };
  const accessors = [
    ...own.accessors,
    ...herd.accessors.map((item) => `Herd.${item}`),
  ];
  previousAccessors = accessors;
  return { state, accessors };
};

/**
 * Sends a state update to the parent window. This sends the current state of
 * all components after transforming and simplifying it.
 */
function sendStateUpdate(root) {
  const snap = mergeHerdWithGlobalState(root);
  window.postMessage(
    {
      type: "STATE_UPDATE",
      payload: snap,
      source: "PIGLET_INJECTED",
    },
    window.location.origin,
  );
}

/**
 * Sends a tree update to the parent window. This sends the current state of
 * the component tree after simplifying it.
 */
function sendTreeUpdate(root) {
  if (!root?.tree) return;
  const simplifiedTree = extractSimpleData(root.tree);

  window.postMessage(
    {
      type: "TREE_UPDATE",
      payload: simplifiedTree,
      source: "PIGLET_INJECTED",
    },
    window.location.origin,
  );
}

/**
 * Sends the initial data (both the state and tree) to the parent window.
 * This is typically used when the extension is first loaded or when a new request is made.
 */
function sendInitialData(root) {
  const simplifiedTree = extractSimpleData(root.tree);
  const snap = mergeHerdWithGlobalState(root);

  window.postMessage(
    {
      type: "INITIAL_DATA",
      payload: {
        state: snap.state,
        tree: simplifiedTree,
        accessors: snap.accessors,
      },
      source: "PIGLET_INJECTED",
    },
    window.location.origin,
  );
}

/**
 * Listens for messages from other parts of the extension (e.g., content script) and
 * handles the requests to modify the state or request initial data.
 *
 * @param {MessageEvent} event - The message event containing the data to process.
 */
window.addEventListener("message", (event) => {
  const root = window.pigletExtensionDebugRoot;
  if (!root) return;

  // Frames of other origins can post to this window too
  if (event.source !== window) return;
  if (!(event.data?.source === "PIGLET_CONTENT")) return;
  if (event.data.type === "INITIAL_REQUEST") {
    sendInitialData(root);
  }
  if (event.data.type === "MODIFY_STATE" && event.data.payload) {
    const { key, stateName, value, path } = event.data.payload;
    updateState(root, key, stateName, value, path);
  }
});

// noinspection JSUnusedGlobalSymbols
window.pigletExtensionCallbacks = {
  sendInitialData,
  sendTreeUpdate,
  sendStateUpdate,
};
