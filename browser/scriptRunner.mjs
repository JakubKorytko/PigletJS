/** @import {AttributeChange} from "@jsdocs/browser/CONST.d" */
/** @import {PassInfo} from "@jsdocs/browser/classes/ReactiveComponent.d" */
/** @import {ClearAllListenersForHost, QueryElement, GetComponentData, ComponentData, ComponentMountCleanup, ScriptRunner, ElementProxy, QueryElements} from "@jsdocs/browser/scriptRunner.d" */

import {
  $create,
  createNestedStateProxy,
  createStateProxy,
  resolvePath,
  toKebabCase,
  useMarkerGenerator,
  withCaseInsensitiveKeys,
} from "@Piglet/browser/helpers";
import ReactiveComponent from "@Piglet/browser/classes/ReactiveComponent";
import ReactiveDummyComponent from "@Piglet/browser/classes/ReactiveDummyComponent";
import { createLitterProxy } from "@Piglet/browser/classes/Litter";
import CONST from "@Piglet/browser/CONST";

/**
 * @typedef {Map<ReactiveComponent | ReactiveDummyComponent, ReactiveComponent | ReactiveDummyComponent>} CloneMap
 */

/** @type {WeakMap<ReactiveComponent, Map<string, Set<EventListener>>>} */
const elementListeners = new WeakMap(); // el -> Map<event, Set<callback>>
/** @type {WeakSet<ReactiveComponent>} */
const allTrackedElements = new WeakSet(); // All els with listeners
/** @type {WeakMap<ReactiveComponent, Set<ReactiveComponent>>} */
const hostToElements = new WeakMap(); // host -> Set<shadowEl>

/** @type {ClearAllListenersForHost} */
export const clearAllListenersForHost = function (hostElement) {
  const elements = hostToElements.get(hostElement);
  if (!elements) return;

  for (const el of elements) {
    const storage = elementListeners.get(el);
    if (storage) {
      for (const [event, callbacks] of storage.entries()) {
        for (const cb of callbacks) {
          el.removeEventListener(event, cb);
        }
      }
      storage.clear();
    }
    allTrackedElements.delete(el);
  }

  hostToElements.delete(hostElement);
};

/**
 * @param {Node} node
 * @returns {node is ReactiveComponent | ReactiveDummyComponent}
 */
const isPigletComponent = (node) =>
  node instanceof ReactiveComponent || node instanceof ReactiveDummyComponent;

/**
 * @param {Node} child
 * @returns {boolean}
 */
const isPersistentNode = (child) =>
  child.nodeType === Node.ELEMENT_NODE &&
  /** @type {Element} */ (child).hasAttribute("data-piglet-persistent");

/**
 * Marks slot contents that Piglet moved out of the light DOM.
 * @param {Node} child
 * @returns {boolean}
 */
const isHostSlotChild = (child) =>
  /** @type {{ __pigletHostChild?: boolean }} */ (child).__pigletHostChild ===
  true;

/**
 * Children that Piglet has moved out of light DOM: a hidden RenderIf body,
 * slot contents inside kinder-garten, or slot contents parked after disconnect.
 * @param {Node} node
 * @returns {{ hidden: Node[], slotted: Node[] }}
 */
const parkedChildren = (node) => {
  const hidden = [];
  const slotted = [];
  // These fields are private to RenderIf and ReactiveComponent, so they are read through a cast
  const { _contentFragment: fragment, _storedChildren: stored } =
    /** @type {{ _contentFragment?: DocumentFragment, _storedChildren?: DocumentFragment }} */ (
      /** @type {object} */ (node)
    );
  if (fragment?.childNodes?.length) hidden.push(...fragment.childNodes);
  const component = /** @type {ReactiveComponent} */ (node);
  const slotRoot = component.internal?.fragment?.enabled
    ? component.internal.fragment.content
    : component.shadowRoot;
  const kinder = slotRoot?.querySelector?.("kinder-garten");
  if (kinder) slotted.push(...[...kinder.childNodes].filter(isHostSlotChild));
  if (stored?.childNodes?.length) {
    slotted.push(...[...stored.childNodes].filter(isHostSlotChild));
  }
  return { hidden, slotted };
};

/**
 * @param {Element} source
 * @param {Element} copy
 */
const copyLiveAttributes = (source, copy) => {
  for (const attr of [...source.attributes]) {
    if (attr.name === "class") continue;
    copy.setAttribute(attr.name, attr.value);
  }
  const freshKey = /** @type {{ __componentKey?: string }} */ (copy)
    .__componentKey;
  const oldKey = /** @type {{ __componentKey?: string }} */ (source)
    .__componentKey;
  copy.className = source.className;
  if (oldKey) copy.classList.remove(oldKey);
  if (freshKey && copy instanceof ReactiveDummyComponent) {
    copy.classList.add(freshKey);
  }
};

/**
 * Copies a Piglet component with its children, including the parked ones.
 * @param {ReactiveComponent | ReactiveDummyComponent} node
 * @param {ReactiveComponent["root"]} root
 * @param {CloneMap} clones
 * @returns {Node}
 */
const cloneComponent = (node, root, clones) => {
  const parent = clones.get(node.attrs?.parent) ?? node.attrs?.parent;
  const copy = new /** @type {any} */ (node.constructor)(
    { ...node.attrs, parent },
    root,
  );
  clones.set(node, copy);
  copyLiveAttributes(node, copy);
  const parked = parkedChildren(node);
  for (const child of [...node.childNodes, ...parked.slotted]) {
    if (isPersistentNode(child)) continue;
    copy.appendChild(cloneTree(child, root, clones));
  }
  if (parked.hidden.length === 0) return copy;

  const hiddenRoot =
    /** @type {{ _contentFragment?: DocumentFragment, _contentMounted?: boolean }} */ (
      copy
    );
  for (const child of parked.hidden) {
    if (isPersistentNode(child)) continue;
    hiddenRoot._contentFragment?.appendChild(cloneTree(child, root, clones));
  }
  hiddenRoot._contentMounted = false;
  return copy;
};

/**
 * Copies a node. Piglet components become new instances. Nested Piglet
 * components whose parent was also copied point at that copy.
 * @param {Node} node
 * @param {ReactiveComponent["root"]} root
 * @param {CloneMap} clones
 * @returns {Node}
 */
const cloneTree = (node, root, clones) => {
  if (isPigletComponent(node)) return cloneComponent(node, root, clones);

  const copy = node.cloneNode(false);
  // A template keeps its children in the content fragment, not in childNodes
  const source = node instanceof HTMLTemplateElement ? node.content : node;
  const target =
    node instanceof HTMLTemplateElement
      ? /** @type {HTMLTemplateElement} */ (copy).content
      : copy;
  for (const child of [...source.childNodes]) {
    target.appendChild(cloneTree(child, root, clones));
  }
  return copy;
};

/** Turns the PascalCase tag names of a selector into component tags; class, id and attribute names stay as they are. */
const kebabComponentTags = (selector) =>
  selector.replace(
    /(^|[\s>+~,(])([A-Z][A-Za-z0-9]*)(?![\w-])/g,
    (match, before, tag) =>
      CONST.pascalCaseRegex.test(tag) ? before + toKebabCase(tag) : match,
  );

/** @type {QueryElements} */
const queryElements = function (hostElement, selector) {
  const root = hostElement.internal.fragment.enabled
    ? hostElement.internal.fragment.content
    : hostElement.shadowRoot;

  const els = root.querySelectorAll(kebabComponentTags(selector));

  if (!els.length) return [];

  const elements = Array.from(els);
  return elements.map((el) => queryElement(hostElement, el));
};

/** @type {QueryElement} */
const queryElement = function (hostElement, selectorOrNode) {
  const root = hostElement.internal.fragment.enabled
    ? hostElement.internal.fragment.content
    : hostElement.shadowRoot;

  let el;
  if (selectorOrNode instanceof Node) {
    el = selectorOrNode;
  } else {
    el = root.querySelector(kebabComponentTags(selectorOrNode));
  }

  if (!el) return undefined;

  if (!hostToElements.has(hostElement)) {
    hostToElements.set(hostElement, new Set());
  }
  hostToElements.get(hostElement).add(el);

  allTrackedElements.add(el);

  const ensureStorage = () => {
    if (!elementListeners.has(el)) {
      elementListeners.set(el, new Map());
    }
    return elementListeners.get(el);
  };

  /** @type {ElementProxy} */
  const api = {
    on(event, callback, options) {
      const listener = /** @type {EventListener} */ (callback);
      el.addEventListener(event, listener, options);
      const storage = ensureStorage();
      if (!storage.has(event)) storage.set(event, new Set());
      storage.get(event).add(listener);
      return proxy;
    },

    off(event, callback) {
      const listener = /** @type {EventListener} */ (callback);
      el.removeEventListener(event, listener);
      elementListeners.get(el)?.get(event)?.delete(listener);
      return proxy;
    },

    clearListeners() {
      const storage = elementListeners.get(el);
      if (storage) {
        for (const [event, callbacks] of storage.entries()) {
          for (const cb of callbacks) {
            el.removeEventListener(event, cb);
          }
        }
        storage.clear();
      }
      allTrackedElements.delete(el);
      hostToElements.get(hostElement)?.delete(el);
      return proxy;
    },
    pass(updates) {
      if (!isPigletComponent(el)) return proxy;

      /** @type {PassInfo} */
      const passInfo = {
        ref: el,
        updates: {},
        changes: [],
        delayed: updates.delayed,
      };
      for (const [key, value] of Object.entries(updates)) {
        const previousValue = el.attrs[key];
        if (previousValue === value) continue;
        passInfo.updates[key] = value;
        passInfo.changes.push({
          property: key,
          value,
          prevValue: previousValue,
        });
      }
      if (Object.keys(passInfo.updates).length > 0) {
        hostElement.forwardedQueue.push(passInfo);
      }
      return proxy;
    },
    clone() {
      return cloneTree(el, hostElement.root, new Map());
    },
  };

  const proxy = new Proxy(api, {
    get(target, prop, receiver) {
      if (prop in target) {
        return Reflect.get(target, prop, receiver);
      }
      if (el) {
        const value = el[prop];
        return typeof value === "function" ? value.bind(el) : value;
      }
    },
    set(target, prop, value) {
      if (el) {
        el[prop] = value;
        return true;
      }
      return false;
    },
  });

  return proxy;
};

/** @type {GetComponentData} */
const generateComponentData = function (hostElement) {
  /** @type {ComponentData["callbacks"]["onBeforeUpdateRef"]} */
  const onBeforeUpdateRef = {
    value: () => {},
  };

  /** @type {ComponentData["callbacks"]["onAfterUpdateRef"]} */
  const onAfterUpdateRef = {
    value: () => {},
  };

  return {
    component: {
      $attrs: hostElement.attrs,
      $P: createStateProxy(false, hostElement),
      $B: createStateProxy(true, hostElement),
      $$: useMarkerGenerator,
      $$P: createNestedStateProxy(false, hostElement),
      $: $create.bind(hostElement),
      $this: hostElement,
      $document: hostElement.shadowRoot,
      out: CONST.stopComponentScriptExecution,
      $navigate: hostElement.root.navigate,
      $api: hostElement.root.api,
      resolvePath,
      $types: hostElement.root.types,
      $H: hostElement.root.herd.shallow(hostElement),
      $$H: hostElement.root.herd.deep(hostElement),
      $L: createLitterProxy(false, hostElement),
      $$L: createLitterProxy(true, hostElement),
    },
    callbacks: {
      $onBeforeUpdate: (callback) => {
        onBeforeUpdateRef.value = callback;
      },
      $onAfterUpdate: (callback) => {
        onAfterUpdateRef.value = callback;
      },
      onAfterUpdateRef,
      onBeforeUpdateRef,
      $element: queryElement.bind(this, hostElement),
      $elements: queryElements.bind(this, hostElement),
    },
  };
};

/** @type {ComponentMountCleanup} */
const componentMountCleanup = function (
  hostElement,
  { onBeforeUpdateRef, onAfterUpdateRef },
) {
  hostElement.onBeforeUpdate = onBeforeUpdateRef.value;
  hostElement.onAfterUpdate = onAfterUpdateRef.value;
};

/**
 * Re-evaluates the RenderIf conditions that read the attributes of the component.
 * @param {ReactiveComponent | ReactiveDummyComponent} component
 */
const notifyAttrsWatchers = (component) => {
  // Dummy components such as NavLink have no watchers
  const watchers =
    /** @type {ReactiveComponent} */ (component).attrsWatchers ?? new Set();
  for (const watcher of watchers) {
    if (watcher.isConnected) watcher._updateFromAttribute();
    else watchers.delete(watcher);
  }
};

/**
 * Applies the attributes that a component passed to its children and remounts the mounted ones.
 * @param {ReactiveComponent} host
 */
const flushForwardedQueue = async (host) => {
  while (host.forwardedQueue.length) {
    const { ref, delayed, updates, changes } = host.forwardedQueue.shift();
    ref.attrs = withCaseInsensitiveKeys({ ...ref.attrs, ...updates });
    notifyAttrsWatchers(ref);
    /** @type {{ attrsPassed?: (changes: AttributeChange[]) => void }} */ (
      ref
    ).attrsPassed?.(changes);
    if ("fragment" in updates && ref instanceof ReactiveComponent) {
      await ref.setFragment(Boolean(updates.fragment));
      continue;
    }
    const target = /** @type {ReactiveComponent} */ (ref);
    if (
      !target?.internal?.mounted ||
      typeof target?.__mountCallback !== "function"
    ) {
      continue;
    }

    const reason = CONST.reason.attributesChange(changes);
    if (delayed) {
      setTimeout(() => target.__mountCallback(reason), 0);
      continue;
    }
    try {
      await target.__mountCallback(reason);
    } catch (e) {
      console.error(CONST.pigletLogs.errorInComponentScript, e);
    }
  }
};

/** @type {ScriptRunner} */
const scriptRunner = function (hostElement, module, scriptReason) {
  async function mountCallback(mountReason) {
    const generation = hostElement.__mountGeneration;
    const { component, callbacks } = generateComponentData(this);

    let shouldRender = true;

    if (typeof hostElement.onBeforeUpdate === "function") {
      shouldRender = hostElement.onBeforeUpdate() !== false;
    }

    if (!shouldRender) {
      return;
    }

    const moduleFunction = module.bind(this);

    try {
      const result = moduleFunction({
        ...component,
        ...callbacks,
        $reason: mountReason ?? scriptReason,
      });
      if (result && typeof result.then === "function") {
        await result;
      }
    } catch (e) {
      if (e !== CONST.stopComponentScriptExecution) {
        console.error(CONST.pigletLogs.errorInComponentScript, e);
      }
    }

    if (hostElement.__mountGeneration !== generation) return;

    try {
      componentMountCleanup(this, callbacks);

      if (typeof this.onAfterUpdate === "function") {
        this.onAfterUpdate();
      }
    } catch (e) {
      console.error(CONST.pigletLogs.errorInComponentScript, e);
    } finally {
      await flushForwardedQueue(this);
    }
  }

  function runMount(mountReason) {
    const generation = hostElement.__mountGeneration;
    const previous = hostElement.__mountTail ?? Promise.resolve();
    const run = previous.then(async () => {
      if (hostElement.__mountGeneration !== generation) return;
      await mountCallback.call(hostElement, mountReason);
    });
    hostElement.__mountTail = run.then(
      () => {},
      () => {},
    );
    return run;
  }

  hostElement.__mountCallback = runMount;
};

export default scriptRunner;
