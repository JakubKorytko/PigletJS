/**
 * @import {
 *  GetDeepValue,
 *  Api,
 *  Navigate,
 *  GetMountedComponentsByTag,
 *  SendToExtension,
 *  LoadComponent,
 *  FetchWithCache,
 * } from '@jsdocs/browser/helpers.d'
 */
/** @import AppRoot from "@Piglet/browser/classes/AppRoot" */
/** @import {HerdInterface} from "@jsdocs/browser/classes/Herd.d" */

import ReactiveComponent from "@Piglet/browser/classes/ReactiveComponent";
import CONST from "@Piglet/browser/CONST";
import {
  toPascalCase,
  toKebabCase,
  extractComponentTagsFromString,
} from "@Piglet/browser/sharedHelpers";
import State from "@Piglet/browser/classes/State";

/** @type {GetDeepValue} */
const getDeepValue = function (obj, pathParts) {
  if (!pathParts) return obj;

  let result = obj;

  for (let i = 0; i < pathParts.length; i++) {
    if (result && result.hasOwnProperty(pathParts[i])) {
      result = result[pathParts[i]];
    } else {
      return undefined;
    }
  }

  return result;
};

/** @type {Api} */
const api = async function (path, fetchOptions = {}, expect = "raw") {
  const url = `${CONST.apiRoute}/${path.replace(/^\/+/, "")}`;

  let res;
  try {
    res = await fetch(url, fetchOptions);
  } catch (err) {
    throw CONST.error.failedToFetchAPI(url, err);
  }

  const contentType = res.headers.get("Content-Type") || "";
  const expected = expect.toLowerCase();

  if (expected === "raw") {
    return res;
  }

  const parsers = {
    json: () => res.json(),
    text: () => res.text(),
    blob: () => res.blob(),
    arrayBuffer: () => res.arrayBuffer(),
    formData: () => res.formData(),
  };

  const parse = parsers[expected];

  if (!parse) {
    throw CONST.error.unsupportedExpect(expect);
  }

  try {
    const data = await parse();
    if (!contentType.includes(expected)) {
      console.pig(
        CONST.warning.expectedButGot(expected, contentType),
        CONST.coreLogsLevels.warn,
      );
    }
    return data;
  } catch (err) {
    try {
      const fallback = await res.text();
      console.pig(
        CONST.warning.failedToParseAs(expected),
        CONST.coreLogsLevels.warn,
      );
      return fallback;
    } catch {
      throw CONST.error.failedToParseFromURL(expected, url);
    }
  }
};

/** @type {Navigate} */
const navigate = function (route, options = {}) {
  const { condition = true, fallback = "/" } = options;
  this.root.route = condition ? route : fallback;
  return true;
};

/**
 * Tells if a path could leave the served directories or be changed by the URL parser.
 * @param {string} inputPath
 * @param {string} pathPart The path without its query string and hash.
 * @returns {boolean}
 */
const hasUnsafeSegment = (inputPath, pathPart) =>
  /[\u0000-\u001f\u007f]/.test(inputPath) ||
  pathPart.endsWith(" ") ||
  pathPart.includes("\\") ||
  /(^|\/|%2f|%5c)(\.|%2e){2,}(\/|%2f|%5c|$)/i.test(pathPart);

/**
 * Turns a path that starts with `@/` into the URL that the server serves the file under.
 * @param {string} inputPath
 * @returns {string} The URL, or the input itself when it does not start with `@/`.
 * @throws {Error} When the server does not serve the path or the path is unsafe.
 */
const resolvePath = function (inputPath) {
  if (typeof inputPath !== "string" || !inputPath.startsWith("@/")) {
    return inputPath;
  }

  const suffixStart = inputPath.search(/[?#]/);
  const pathPart =
    suffixStart === -1 ? inputPath : inputPath.slice(0, suffixStart);
  const suffix = suffixStart === -1 ? "" : inputPath.slice(suffixStart);
  if (hasUnsafeSegment(inputPath, pathPart)) {
    throw CONST.error.unservedPath(inputPath);
  }

  const served = CONST.servedPathAliases.find(
    ([alias]) => pathPart === alias || pathPart.startsWith(`${alias}/`),
  );
  if (!served) throw CONST.error.unservedPath(inputPath);

  const [alias, url] = served;
  const rest = pathPart.slice(alias.length);
  if (url === "/modules") return url + rest.replace(/\.mjs$/, "") + suffix;
  if (url === "/api") {
    return url + rest.replace(/\/controller\.mjs$/, "") + suffix;
  }
  return url + rest + suffix;
};

const { setViaGetterMarker, nestedDeepProxyMarker } = CONST.symbols;

/** @type {GetMountedComponentsByTag} */
const getMountedComponentsByTag = function (tagName, root) {
  const componentRefs = [];

  if (!root.mountedComponents.size) return componentRefs;

  for (const mountedComponent of root.mountedComponents) {
    if (mountedComponent.tag.toLowerCase() === tagName.toLowerCase()) {
      componentRefs.push(
        /** @type {ReactiveComponent} */ (mountedComponent.ref),
      );
    }
  }

  return componentRefs;
};

/**
 * Sets native attributes on a Node element.
 * This function should be called with 'this' bound to a Node element via bind/call/apply.
 * @this {HTMLElement}
 * @param {Record<string, unknown>} attrs - An object containing attribute names and values to set on the element.
 * @returns {void}
 */
function setNativeAttributes(attrs) {
  for (const attr of Object.entries(attrs ?? {})) {
    const [name, attrValue] = attr;
    const value = String(attrValue);

    switch (name) {
      case "class":
        this.classList.add(...value.split(" "));
        break;
      case "style":
        this.style.cssText = value;
        break;
      case "id":
        this.id = value;
        break;
      default:
        break;
    }
  }
}

/** @type {Record<string, NodeJS.Timeout | number>} */
const debounceTimers = {};

/** @type {SendToExtension} */
const sendToExtension = (requestType, root) => {
  if (root.__componentName === "Litter") root = root.originalRoot;

  if (root.__componentName === "Herd") {
    root.config = root.originalRoot.config;
    root.extension = root.originalRoot.extension;
  }

  if (!root.config.allowDebugging) return;

  if (window.pigletExtensionCallbacks && !Object.keys(root.extension).length) {
    root.extension = window.pigletExtensionCallbacks;
    window.pigletExtensionCallbacks = undefined;

    window.pigletExtensionDebugRoot = root;
  }

  const { sendTreeUpdate, sendInitialData, sendStateUpdate } = root.extension;

  const actions = {};

  if (typeof sendTreeUpdate === "function") {
    actions.tree = sendTreeUpdate.bind(root, root);
  }

  if (typeof sendInitialData === "function") {
    actions.initial = sendInitialData.bind(root, root);
  }

  if (typeof sendStateUpdate === "function") {
    actions.state = sendStateUpdate.bind(root, root);
  }

  const action = actions[requestType];
  if (typeof action !== "function") return;

  clearTimeout(debounceTimers[requestType]);

  debounceTimers[requestType] = setTimeout(() => {
    console.pig(
      CONST.pigletLogs.sendToExtension,
      CONST.coreLogsLevels.info,
      requestType,
    );
    action();
  }, 300);
};

/** @type {LoadComponent} */
const loadComponent = function (_class) {
  const className = _class.name;
  const tagName = toKebabCase(className);

  const existingClass = customElements.get(tagName);
  if (!existingClass) {
    customElements.define(tagName, _class);
  }

  return customElements.whenDefined(tagName);
};

/**
 * The query that names the compiled version of a component, empty when the server sends no versions.
 *
 * @param {{ _componentVersions?: Record<string, Record<string, string>> }} root
 * @param {"html"|"script"|"layout"} kind
 * @param {string} name
 * @returns {string}
 */
const versionQuery = (root, kind, name) => {
  const version = root._componentVersions?.[kind]?.[name];
  return version ? `?v=${version}` : "";
};

/** @type {FetchWithCache} */
const fetchWithCache = async (url, root) => {
  if (!root.__fetchCache) {
    root.__fetchCache = new Map();
  }

  if (!root.__fetchQueue) {
    root.__fetchQueue = new Map(); // URL -> Promise
  }

  if (url && root.__fetchCache.has(url)) {
    return root.__fetchCache.get(url);
  }

  if (root.__fetchQueue.has(url)) {
    return root.__fetchQueue.get(url);
  }

  const fetchPromise = (async () => {
    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw CONST.error.failedToFetch(url);
      }

      const data = await response.text();
      root.__fetchCache.set(url, data);
      return data;
    } finally {
      root.__fetchQueue.delete(url);
    }
  })();

  root.__fetchQueue.set(url, fetchPromise);
  return fetchPromise;
};

/**
 * Converts an HTML string into a DocumentFragment.
 *
 * @param {string} html - The HTML string to parse.
 * @returns {DocumentFragment} - A DocumentFragment containing the parsed HTML content.
 */
function parseHTMLToFragment(html) {
  // A template parses without loading anything, a DOMParser document makes Firefox lose style @imports
  const template = document.createElement("template");
  template.innerHTML = html;

  return template.content;
}

/**
 * Keeps one key for names that differ only by case, the last written one wins.
 * @param {Record<string, unknown> | undefined} source
 * @returns {Record<string, unknown>}
 */
const foldAttributeKeys = (source) => {
  /** @type {Record<string, unknown>} */
  const folded = {};
  for (const [key, value] of Object.entries(source ?? {})) {
    const previous = Object.keys(folded).find(
      (existing) => existing.toLowerCase() === key.toLowerCase(),
    );
    if (previous && previous !== key) delete folded[previous];
    folded[key] = value;
  }
  return folded;
};

/**
 * Finds the stored key for a name: the exact one first, then one that differs only by case.
 * @param {Record<string, unknown>} target
 * @param {string} prop
 * @returns {string | undefined}
 */
const matchingAttributeKey = (target, prop) => {
  if (Object.prototype.hasOwnProperty.call(target, prop)) return prop;
  return Object.keys(target).find(
    (key) => key.toLowerCase() === prop.toLowerCase(),
  );
};

/**
 * HTML parsing stores attribute names in lowercase. Reads through the returned object
 * still find `userName` when the stored key is `username`. A later write of a
 * different casing replaces the old key.
 * @param {Record<string, unknown> | undefined} source
 * @returns {Record<string, unknown>}
 */
const withCaseInsensitiveKeys = (source) => {
  const target = foldAttributeKeys(source);
  return new Proxy(target, {
    get(obj, prop, receiver) {
      if (typeof prop !== "string") return Reflect.get(obj, prop, receiver);
      const match = matchingAttributeKey(obj, prop);
      if (match !== undefined) return obj[match];
      return Reflect.get(obj, prop, receiver);
    },
    set(obj, prop, value) {
      if (typeof prop !== "string") {
        /** @type {any} */ (obj)[prop] = value;
        return true;
      }
      const match = matchingAttributeKey(obj, prop);
      if (match && match !== prop) delete obj[match];
      obj[prop] = value;
      return true;
    },
    has(obj, prop) {
      if (typeof prop !== "string") return prop in obj;
      if (matchingAttributeKey(obj, prop) !== undefined) return true;
      return prop in obj;
    },
  });
};

/**
 * Parses an HTML string, processes custom elements, and applies additional transformations.
 *
 * @param {string} html - The HTML string to parse.
 * @param {ReactiveComponent} owner - The owner object containing metadata for processing.
 * @returns {DocumentFragment} - A DocumentFragment containing the processed HTML content.
 */

const parseHTML = (html, owner) => {
  const fragment = parseHTMLToFragment(html);

  const elementsWithHyphen = [...fragment.querySelectorAll("*")].filter((el) =>
    el.tagName.includes("-"),
  );

  elementsWithHyphen.forEach((el) => {
    const tagName = el.tagName.toLowerCase();
    const customTag = customElements.get(tagName);
    if (!customTag) {
      return;
    }
    /** @type {Record<string, any>} */
    const attrs = Object.fromEntries(
      Array.from(el.attributes).map((attr) => [
        attr.name,
        attr.value === "" ? true : attr.value,
      ]),
    );
    attrs.fragmentRoot = owner.internal.fragment.enabled
      ? owner
      : owner.internal.fragment.fragmentRoot;
    attrs.parent = owner;
    const newEl = new customTag(attrs, owner.root);
    el.replaceWith(newEl);
    if (!el.childNodes.length) {
      return;
    }
    newEl.append(...el.childNodes);
  });

  return fragment;
};

/** @type {(strings: TemplateStringsArray, ...values: any[]) => HTMLElement} */
const $create = function (strings, ...values) {
  const rawHtml = strings.join("$$SLOT$$").trim();

  const tagMatch = rawHtml.match(/^<([a-zA-Z0-9_-]+)\s*\$\$SLOT\$\$\s*\/?>$/);
  if (!tagMatch) {
    throw CONST.error.invalidMarkup(rawHtml);
  }

  const originalTag = tagMatch[1];
  const kebabTag = toKebabCase(originalTag);

  const attrs = values.find((v) => typeof v === "object" && v !== null);
  attrs.parent = this;
  const customTag = customElements.get(kebabTag);
  if (customTag) {
    return new customTag(attrs, this.root);
  }

  return document.createElement(kebabTag);
};

/** @type {(
 * componentName: string,
 * types: string[],
 * root: AppRoot,
 * shouldCache?: boolean) => Promise<{ html?: string, script?: Function, layout?: string, base?: typeof ReactiveComponent }>} */
const fetchComponentData = async (
  componentName,
  types,
  root,
  shouldCache = true,
) => {
  const data = {
    html: undefined,
    script: undefined,
    base: undefined,
    layout: undefined,
  };

  root.previousFetchComponentCacheKeys[componentName] ??= {
    html: "",
    script: "",
    layout: "",
  };

  const previousCache = root.previousFetchComponentCacheKeys[componentName];

  if (!types.length) {
    return data;
  }

  if (types.includes(CONST.componentRoute.html)) {
    const cacheKey = CONST.cacheKey();
    if (!shouldCache) {
      previousCache.html = cacheKey;
    }
    const res = await fetch(
      `${CONST.componentRoute.html}/${componentName}${versionQuery(root, "html", componentName) || (!shouldCache ? cacheKey : previousCache.html)}`,
    );
    const html = res.ok ? await res.text() : "";

    if (html !== CONST.componentNotFound && html !== "") {
      data.html = html;
    } else if (
      html === CONST.componentNotFound &&
      // Built-in elements are defined without having HTML on the server
      !customElements.get(toKebabCase(componentName))
    ) {
      console.pig(
        CONST.warning.unknownComponent(componentName),
        CONST.coreLogsLevels.warn,
      );
    }
  }

  if (types.includes(CONST.componentRoute.layout)) {
    const cacheKey = CONST.cacheKey();
    if (!shouldCache) {
      previousCache.layout = cacheKey;
    }
    const res = await fetch(
      `${CONST.componentRoute.layout}/${componentName}${versionQuery(root, "layout", componentName) || (!shouldCache ? cacheKey : previousCache.layout)}`,
    );
    const layout = res.ok ? await res.text() : "";

    if (layout !== CONST.componentNotFound && layout !== "") {
      data.layout = layout;
    }
  }

  if (types.includes(CONST.componentRoute.script)) {
    const cacheKey = CONST.cacheKey();
    if (!shouldCache) {
      previousCache.script = cacheKey;
    }
    const module = await import(
      `${CONST.componentRoute.script}/${componentName}${versionQuery(root, "script", componentName) || (!shouldCache ? cacheKey : previousCache.script)}`
    );
    if (module.default !== false) {
      data.script = module.default;
    }
  }

  let cls;

  if (types.includes(CONST.componentRoute.base)) {
    if (!root.registeredComponents[componentName]) {
      // noinspection JSClosureCompilerSyntax
      cls = class extends ReactiveComponent {
        static name = componentName;
        constructor(attrs, root) {
          super(attrs, root);
        }
      };
      await loadComponent(cls);
      root.registeredComponents[componentName] = cls;
    } else {
      cls = root.registeredComponents[componentName];
    }

    data.base = cls;
  }

  return data;
};

/**
 * Creates a proxy for the state object that allows for dynamic state creation
 * @type {(asRef: boolean, host: ReactiveComponent | HerdInterface) => Object} */
const createStateProxy = function (asRef, host) {
  return new Proxy(
    {},
    {
      get(target, prop) {
        if (typeof prop === "symbol") return undefined;

        if (!(prop in host.states)) {
          host.states[prop] = host.state(prop, setViaGetterMarker, asRef);
        }

        const value = host.states[prop].value;

        return value === setViaGetterMarker ? undefined : value;
      },

      set(target, prop, value) {
        if (typeof prop === "symbol") return false;

        const key = String(prop);

        const isUsingUse = value && value.__piglet_use_marker === true;
        const isSetViaGetter = host.states?.[key]?.value === setViaGetterMarker;
        const initialValue = isUsingUse ? value.initialValue : value;
        const { avoidClone } = isUsingUse ? value : { avoidClone: false };

        if (!(key in host.states)) {
          host.states[key] = host.state(key, initialValue, asRef, avoidClone);
        } else if (!isUsingUse || isSetViaGetter) {
          const state = host.states[key];
          state.value = isSetViaGetter ? initialValue : value;
        }

        return true;
      },
    },
  );
};

const isPlainOrArray = (value) =>
  Array.isArray(value) || Object.getPrototypeOf(value) === Object.prototype;

/**
 * Wrapper for creating a deep proxy that triggers onChange when a property is set
 * @type {(target: Object, root: AppRoot, onChange: () => void) => Object} */
const createDeepOnChangeProxy = function (target, root, onChange) {
  return new Proxy(target, {
    get(target, property) {
      const item = target[property];
      if (item && typeof item === "object") {
        if (root.__proxyCache.has(item)) return root.__proxyCache.get(item);
        const proxy = createDeepOnChangeProxy(item, root, onChange);
        root.__proxyCache.set(item, proxy);
        return proxy;
      }
      // Arrays and plain objects keep the proxy as `this`, so push or splice go through the set trap
      if (typeof item === "function" && !isPlainOrArray(target)) {
        const bound = item.bind(target);
        // Map and Set keep their data in internal slots, so their mutating methods report the change themselves
        const mutates =
          (target instanceof Map || target instanceof Set) &&
          ["set", "add", "delete", "clear"].includes(String(property));
        if (!mutates) return bound;
        return (...args) => {
          const result = bound(...args);
          onChange();
          return result;
        };
      }
      return item;
    },
    set(target, property, newValue) {
      target[property] = newValue;
      onChange();
      return true;
    },
    deleteProperty(target, property) {
      const deleted = delete target[property];
      onChange();
      return deleted;
    },
  });
};

/**
 * Returns a marker object for useState
 * @type {(initialValue: unknown, avoidClone?: boolean) => { __piglet_use_marker: true, initialValue: unknown, avoidClone: boolean }} */
const useMarkerGenerator = function (initialValue, avoidClone = false) {
  return { __piglet_use_marker: true, initialValue, avoidClone };
};

/**
 * Creates an object that can be used to nested states while keeping reactivity
 * @type {(asRef: boolean, host: ReactiveComponent | HerdInterface) => Object} */
const createNestedStateProxy = function (asRef, host) {
  const isObjectValue = (value) => typeof value === "object" && value !== null;
  const notify = (key) => () =>
    host.root.globalState[host.__componentKey][key]._notify?.();
  const notifyAndSend = (key) => () => {
    notify(key)();
    sendToExtension(CONST.extension.state, host.root);
  };
  const wrapDeep = (value, key) => [
    createDeepOnChangeProxy(value, host.root, notifyAndSend(key)),
    nestedDeepProxyMarker,
  ];

  return new Proxy(
    {},
    {
      get(target, prop) {
        if (typeof prop === "symbol") return undefined;

        if (!(prop in host.states)) {
          host.states[prop] = host.state(prop, setViaGetterMarker, asRef);
          const state = host.states[prop];
          if (isObjectValue(state.value)) {
            state.value = wrapDeep(state.value, prop);
          }
        }

        return host.states[prop].value;
      },

      set(target, prop, value) {
        if (typeof prop === "symbol") return false;

        const key = String(prop);

        const isUsingUse = value && value.__piglet_use_marker === true;
        const isSetViaGetter = host.states?.[key]?.value === setViaGetterMarker;
        const { avoidClone } = isUsingUse ? value : { avoidClone: false };
        const initialValue = isUsingUse ? value.initialValue : value;

        if (!(key in host.states)) {
          host.states[key] = host.state(key, initialValue, asRef, avoidClone);
          const state = host.states[key];
          if (isObjectValue(state.value)) {
            host.root.globalState[host.__componentKey][key]._state =
              createDeepOnChangeProxy(state.value, host.root, notify(key));
          }
          return true;
        }

        if (isUsingUse && !isSetViaGetter) return true;

        const next = isSetViaGetter ? initialValue : value;
        host.states[key].value = isObjectValue(value)
          ? wrapDeep(next, key)
          : next;
        return true;
      },
    },
  );
};

/**
 * Ensures that a state object exists for a given component and key in the global state.
 * If the state does not exist, it creates a new `State` instance and optionally updates
 * dependent `render-if` elements in the component's shadow DOM.
 *
 * @param {string} componentName - The name of the component to which the state belongs.
 * @param {string} key - The key identifying the state within the component.
 * @param {*} initialValue - The initial value to set for the state if it is created.
 * @param {boolean} asRef - Whether the state should be stored by reference.
 * @param {boolean} avoidClone - Whether to avoid cloning the initial value.
 * @param {AppRoot} root - The root object containing the global state and constructed components.
 */
function createStateIfMissing(
  componentName,
  key,
  initialValue,
  asRef,
  avoidClone,
  root,
) {
  if (!root.globalState[componentName]) {
    root.globalState[componentName] = {};
  }

  if (!root.globalState[componentName][key]) {
    root.globalState[componentName][key] = new State(
      initialValue,
      asRef,
      avoidClone,
    );

    const component = root.constructedComponents[componentName];

    /** @type {NodeListOf<import("@Piglet/browser/classes/RenderIf").default>} */
    const renderIfs = component?.shadowRoot.querySelectorAll("render-if");
    for (const renderIf of renderIfs) {
      let parsedCondition = renderIf.attrs.condition;

      if (typeof parsedCondition !== "string") continue;

      const negated = parsedCondition.startsWith("!");

      if (negated) parsedCondition = parsedCondition.substring(1);

      const herd = parsedCondition.startsWith("H$");
      const state = parsedCondition.startsWith("$");

      if (!state && !herd) continue;

      parsedCondition = parsedCondition.substring(state ? 1 : 2);

      const parts = parsedCondition.split(".");
      parsedCondition = parts.at(0);

      const isDependent = parsedCondition === key;

      if (isDependent) {
        renderIf._updateFromAttribute();
      }
    }
  }
}

export {
  getDeepValue,
  api,
  navigate,
  resolvePath,
  getMountedComponentsByTag,
  loadComponent,
  sendToExtension,
  fetchWithCache,
  versionQuery,
  parseHTML,
  withCaseInsensitiveKeys,
  $create,
  toPascalCase,
  toKebabCase,
  extractComponentTagsFromString,
  fetchComponentData,
  createNestedStateProxy,
  createStateProxy,
  createDeepOnChangeProxy,
  useMarkerGenerator,
  setNativeAttributes,
  createStateIfMissing,
};
