/** @import {AttributeChange} from "@jsdocs/browser/CONST.d" */
/** @import {BaseReactiveComponentInterface, VirtualReactiveComponentInterface, ReactiveMembers, ReactiveVirtualMembers} from "@jsdocs/browser/classes/ReactiveComponent.d" */

import { useState, useObserver } from "@Piglet/browser/hooks";
import {
  parseHTML,
  sendToExtension,
  fetchComponentData,
  extractComponentTagsFromString,
  fetchWithCache,
  versionQuery,
  setNativeAttributes,
  withCaseInsensitiveKeys,
} from "@Piglet/browser/helpers";
import CONST from "@Piglet/browser/CONST";
import scriptRunner, {
  clearAllListenersForHost,
} from "@Piglet/browser/scriptRunner";

/**
 * @implements {BaseReactiveComponentInterface}
 */
class ReactiveComponent extends HTMLElement {
  #pendingStateUpdate = false;

  /** @type {{value: any, property: string, prevValue: any}[]} */
  #batchedChanges = [];

  /**
   * @type {ReactiveVirtualMembers["onBeforeUpdate"]["Type"]}
   * @returns {ReactiveVirtualMembers["onBeforeUpdate"]["ReturnType"]}
   */
  onBeforeUpdate() {}

  /**
   * @type {ReactiveVirtualMembers["onAfterUpdate"]["Type"]}
   * @returns {ReactiveVirtualMembers["onAfterUpdate"]["ReturnType"]}
   */
  onAfterUpdate() {}

  /**
   * @type {ReactiveVirtualMembers["__mountCallback"]["Type"]}
   * @returns {ReactiveVirtualMembers["__mountCallback"]["ReturnType"]}
   * @virtual
   */
  __mountCallback(reason) {}

  /** @type {ReactiveVirtualMembers["__componentName"]["Type"]} */
  __componentName = "";

  /** @type {ReactiveVirtualMembers["__componentId"]["Type"]} */
  __componentId;

  /** @type {ReactiveVirtualMembers["__componentKey"]["Type"]} */
  __componentKey = "";

  /** @type {ReactiveMembers["__mountData"]["Type"]} */
  __mountData;

  /** @type {ReactiveMembers["__observers"]["Type"]} */
  __observers;

  /** @type {ReactiveMembers["attrs"]["Type"]} */
  attrs = {};

  /** @type {ReactiveMembers["forwardedQueue"]["Type"]} */
  forwardedQueue = [];

  /** @type {ReactiveMembers["attrsWatchers"]["Type"]} */
  attrsWatchers = new Set();

  /** @type {ReactiveMembers["__litter"]["Type"]} */
  __litter;

  /** @type {ReactiveMembers["__mountTail"]["Type"]} */
  __mountTail;

  /** @type {ReactiveMembers["_storedChildren"]["Type"]} */
  _storedChildren = document.createDocumentFragment();

  /** @type {ReactiveMembers["childrenInjected"]["Type"]} */
  childrenInjected = false;

  /** @type {ReactiveMembers["states"]["Type"]} */
  states = {};

  /** @type {ReactiveMembers["internal"]["Type"]} */
  internal = {
    owner: undefined,
    HMR: true,
    mounted: false,
    children: [],
    waiters: [],
    fragment: {
      content: undefined,
      enabled: false,
      fragmentRoot: undefined,
    },
    get parent() {
      return this.owner._parent;
    },
  };

  /**
   * @type {ReactiveMembers["initialSetup"]["Type"]}
   * @returns {ReactiveMembers["initialSetup"]["ReturnType"]}
   */
  initialSetup(attrs) {
    this.attrs = withCaseInsensitiveKeys({ ...(attrs ?? {}) });
    this.internal.owner = this;
    this._parent = this.attrs.parent ?? undefined;
    this.internal.fragment.enabled = this.attrs.fragment ?? false;
    this.internal.fragment.fragmentRoot = this.attrs.fragmentRoot ?? undefined;
    this.__observers = new Map();
    this.__componentId = this.root.componentCounter++;
    this.__componentName = this.constructor.name;
    this.__componentKey = `${this.__componentName}${this.__componentId}`;
    this.__mountData = {
      key: this.__componentKey,
      tag: this.tagName,
      ref: this,
    };
    this._parent?.internal.children.push(this);
    this.root.constructedComponents[this.__componentKey] = this;
  }

  constructor(attrs, root) {
    super();

    setNativeAttributes.call(this, attrs);

    if (this.constructor.name === CONST.appRootName) {
      // Unfortunately, due to super constructor being called first, we need to set these properties here
      this.constructedComponents = {};
      this.componentCounter = 0;
      this.root = this;
    } else {
      this.root = root ?? this.root;
    }

    this.initialSetup(attrs);

    const { fragmentRoot } = this.internal.fragment;
    const fragmentEnabled = fragmentRoot?.internal.fragment.enabled;

    if (fragmentRoot && !fragmentEnabled) {
      return undefined;
    }

    this.attachShadow({ mode: "open" });
  }

  /**
   * @type {ReactiveMembers["connectedCallback"]["Type"]}
   * @returns {ReactiveMembers["connectedCallback"]["ReturnType"]}
   */
  connectedCallback() {
    const parent = this.internal.parent.internal;

    if (parent.mounted) {
      this._mount(CONST.reason.onMount);
    } else {
      parent.waiters.push(this);
    }
  }

  /**
   * @type {ReactiveMembers["disconnectedCallback"]["Type"]}
   * @returns {ReactiveMembers["disconnectedCallback"]["ReturnType"]}
   */
  disconnectedCallback() {
    this.unmount();
  }

  /**
   * @type {ReactiveMembers["_mount"]["Type"]}
   * @returns {ReactiveMembers["_mount"]["ReturnType"]}
   */
  async _mount(reason) {
    const generation = (this.__mountGeneration ?? 0) + 1;
    this.__mountGeneration = generation;
    await this.runScript(reason);
    if (this.__mountGeneration !== generation) return false;
    const shouldContinue = await this.loadContent(CONST.reasonCache(reason));
    if (this.__mountGeneration !== generation) return false;
    if (!shouldContinue) return Promise.resolve(false);
    sendToExtension(CONST.extension.tree, this.root);
    await this.__mountCallback(reason);
    if (this.__mountGeneration !== generation) return false;
    this.internal.mounted = true;
    this.root.mountedComponents.add(this.__mountData);
    console.pig(CONST.pigletLogs.appRoot.componentConnected(this));
    /** @type {unknown[]} */
    const promises = [];
    while (this.internal.waiters.length > 0) {
      promises.push(
        this.internal.waiters.shift()._mount(CONST.reason.parentUpdate),
      );
    }
    return Promise.all(promises);
  }

  /**
   * @type {ReactiveMembers["unmount"]["Type"]}
   * @returns {ReactiveMembers["unmount"]["ReturnType"]}
   */
  unmount() {
    this.__mountGeneration = (this.__mountGeneration ?? 0) + 1;
    this.root.mountedComponents.delete(this.__mountData);
    this.__mountCallback = () => {};
    this.internal.mounted = false;
    for (const remove of this.__observers.values()) {
      remove?.(this);
    }
    this.__observers.clear();
    this.internal.waiters.length = 0;
    this.shadowRoot?.replaceChildren();
    sendToExtension(CONST.extension.tree, this.root);
  }

  /**
   * @type {ReactiveMembers["disableHMR"]["Type"]}
   * @returns {ReactiveMembers["disableHMR"]["ReturnType"]}
   */
  disableHMR() {
    this.internal.HMR = false;
  }

  /**
   * @type {ReactiveMembers["injectFragment"]["Type"]}
   * @returns {ReactiveMembers["injectFragment"]["ReturnType"]}
   */
  async injectFragment() {
    if (!this.internal.fragment.content || !this.internal.fragment.enabled)
      return;

    this.internal.fragment.enabled = false;
    this.shadowRoot.appendChild(this.internal.fragment.content);
    await this.__mountCallback(CONST.reason.fragmentInjected);
  }

  /**
   * @type {ReactiveMembers["setFragment"]["Type"]}
   * @returns {ReactiveMembers["setFragment"]["ReturnType"]}
   */
  async setFragment(enabled) {
    const fragment = this.internal.fragment;
    if (!this.internal.mounted) {
      fragment.enabled = enabled;
      return;
    }
    if (!enabled) return this.injectFragment();
    if (fragment.enabled) return;

    // The rendered nodes wait in the fragment, injectFragment puts them back and mounts them again
    const content = document.createDocumentFragment();
    content.append(...this.shadowRoot.childNodes);
    fragment.content = content;
    fragment.enabled = true;
  }

  /**
   * @type {ReactiveMembers["appendChildren"]["Type"]}
   * @returns {ReactiveMembers["appendChildren"]["ReturnType"]}
   */
  appendChildren(fragment) {
    const kinderGarten = fragment.querySelector("kinder-garten");

    if (!kinderGarten) {
      return;
    }

    if (!this.childrenInjected) {
      for (const child of this.childNodes) {
        /** @type {any} */ (child).__pigletHostChild = true;
      }
      kinderGarten.append(...this.childNodes);
      this.childrenInjected = true;
      return;
    }

    kinderGarten.append(this._storedChildren);
  }

  /**
   * @type {ReactiveMembers["loadContent"]["Type"]}
   * @returns {ReactiveMembers["loadContent"]["ReturnType"]}
   */
  async loadContent(canUseMemoized) {
    const generation = this.__mountGeneration;
    const { fragmentRoot } = this.internal.fragment;

    const isFragmentRoot = this.internal.fragment.enabled;
    const isFragmentElement = !!fragmentRoot;
    const isFragmentRootEnabled = fragmentRoot?.internal.fragment.enabled;

    if (!isFragmentRoot && isFragmentElement && !isFragmentRootEnabled) {
      return false;
    }

    const componentName = this.__componentName;
    const url = `${CONST.componentRoute.html}/${componentName}${versionQuery(this.root, "html", componentName)}`;

    let html;

    if (canUseMemoized) {
      html = await fetchWithCache(url, this.root);
    } else {
      const response = await fetch(url);
      if (!response.ok) {
        throw CONST.error.failedToFetchHTML(componentName);
      }
      html = await response.text();
      this.root.__fetchCache.set(url, html);
      // A hot reload can bring in tags that the route load did not define
      await this.root.loadCustomComponents(this.root.extractCustomTags(html));
    }

    if (this.__mountGeneration !== generation) return false;

    const fragment = parseHTML(html, this);

    if (!this.internal.fragment.enabled) {
      this.shadowRoot.replaceChildren();
    }

    this.appendChildren(fragment);

    if (this.internal.fragment.enabled) {
      this.internal.fragment.content = fragment;
    } else {
      this.shadowRoot.appendChild(fragment);
    }

    if (isFragmentElement || isFragmentRoot) {
      for (const child of this.internal.children) {
        child.connectedCallback();
      }
    }

    return true;
  }

  /**
   * @type {ReactiveMembers["observeState"]["Type"]}
   * @returns {ReactiveMembers["observeState"]["ReturnType"]}
   */
  observeState(property) {
    const callback = {
      stateChange: (value, prevValue) =>
        this.stateChange(value, property, prevValue),
    };

    const [addObserver, removeObserver] = useObserver(
      this.__componentKey,
      property,
      this.root,
    );

    if (this.__observers.has(property)) {
      const oldRemove = this.__observers.get(property);
      oldRemove?.(this);
    }

    addObserver(callback);
    this.__observers.set(property, () => removeObserver(callback));
  }

  /**
   * @type {ReactiveMembers["state"]["Type"]}
   * @returns {ReactiveMembers["state"]["ReturnType"]}
   */
  state(property, initialValue, asRef = false, avoidClone = false) {
    const state = useState(
      this.__componentKey,
      property,
      initialValue,
      asRef,
      avoidClone,
      this.root,
    );
    this.observeState(property);
    return state;
  }

  clearListeners() {
    clearAllListenersForHost(this);
  }

  /**
   * @type {ReactiveMembers["stateChange"]["Type"]}
   * @returns {ReactiveMembers["stateChange"]["ReturnType"]}
   */
  stateChange(value, property, prevValue, isCalledByHerd = false) {
    this.#batchedChanges.push({ value, property, prevValue });

    if (!this.#pendingStateUpdate) {
      this.#pendingStateUpdate = true;
      Promise.resolve().then(() => this.#flushStateChanges(isCalledByHerd));
    }
  }

  /**
   * Picks the mount reason for the origin of a batch of state changes.
   * @param {boolean | "litter" | undefined} isCalledByHerd
   * @param {AttributeChange[]} changes
   */
  #reasonFor(isCalledByHerd, changes) {
    if (isCalledByHerd === "litter") return CONST.reason.litterUpdate(changes);
    if (isCalledByHerd) return CONST.reason.herdUpdate(changes);
    return CONST.reason.stateChange(changes);
  }

  async #flushStateChanges(isCalledByHerd) {
    const changes = this.#batchedChanges;
    this.#batchedChanges = [];
    try {
      await this.__mountCallback(this.#reasonFor(isCalledByHerd, changes));
    } finally {
      this.#pendingStateUpdate = false;
      if (this.#batchedChanges.length) {
        this.#pendingStateUpdate = true;
        Promise.resolve().then(() => this.#flushStateChanges(isCalledByHerd));
      }
    }
  }

  dispatchEvent(event) {
    return window.dispatchEvent(event);
  }

  /**
   * @type {ReactiveMembers["runScript"]["Type"]}
   * @returns {ReactiveMembers["runScript"]["ReturnType"]}
   */
  async runScript(reason) {
    const generation = this.__mountGeneration;
    try {
      const { script } = await fetchComponentData(
        this.__componentName,
        [CONST.componentRoute.script],
        this.root,
        CONST.reasonCache(reason),
      );
      if (!script) {
        return;
      }
      const tags = extractComponentTagsFromString(script.toString());
      await this.root?.loadCustomComponents(tags);
      if (this.__mountGeneration !== generation) return;
      scriptRunner(this, script, reason);
    } catch (error) {
      console.pig(
        CONST.pigletLogs.errorLoadingScript,
        CONST.coreLogsLevels.warn,
        error,
      );
    }
  }
}

export default ReactiveComponent;
