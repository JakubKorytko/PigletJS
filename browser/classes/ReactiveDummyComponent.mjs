/** @import ReactiveComponent from "@Piglet/browser/classes/ReactiveComponent" */
/** @import {BaseReactiveDummyComponentInterface, ReactiveDummyVirtualMembers, ReactiveDummyMembers} from "@jsdocs/browser/classes/ReactiveDummyComponent.d" */

import { useObserver } from "@Piglet/browser/hooks";
import {
  setNativeAttributes,
  withCaseInsensitiveKeys,
} from "@Piglet/browser/helpers";

// Keys name style rules and state, so two elements must never share one.
let nextId = 0;

/** @implements {BaseReactiveDummyComponentInterface} */
class ReactiveDummyComponent extends HTMLElement {
  /** @type {ReactiveDummyMembers["__observers"]["Type"]} */
  __observers = new Map();

  /** @type {ReactiveDummyMembers["shouldBatchRefUpdates"]["Type"]} */
  shouldBatchRefUpdates = true;

  /** @type {{ value: unknown, property: string, prevValue: unknown } | undefined} */
  #pendingChange = undefined;
  #pendingStateUpdate = false;

  #pendingRefUpdate = false;

  /**
   * @type {ReactiveDummyVirtualMembers["_mount"]["Type"]}
   * @returns {ReactiveDummyVirtualMembers["_mount"]["ReturnType"]}
   */
  _mount() {}

  /**
   * @type {ReactiveDummyVirtualMembers["_update"]["Type"]}
   * @returns {ReactiveDummyVirtualMembers["_update"]["ReturnType"]}
   */
  _update() {}

  /**
   * @type {ReactiveDummyVirtualMembers["_refUpdate"]["Type"]}
   * @returns {ReactiveDummyVirtualMembers["_refUpdate"]["ReturnType"]}
   */
  _refUpdate() {}

  constructor(attrs, root) {
    super();

    setNativeAttributes.call(this, attrs);

    this.root = root ?? this.root;
    this.__componentId = String(nextId++);
    this.__componentKey = `dummy-${this.__componentId}`;
    /** @type {Record<string, any>} */
    this.attrs = withCaseInsensitiveKeys({ ...(attrs ?? {}) });
    /** @type {ReactiveComponent | undefined} */
    this._parent = this.attrs.parent ?? undefined;
    this.classList.add(this.__componentKey);
    this.createStyleTag(
      `@layer {.${this.__componentKey} {display: contents;}}`,
    );
  }

  /**
   * @type {ReactiveDummyMembers["attrsPassed"]["Type"]}
   * @returns {ReactiveDummyMembers["attrsPassed"]["ReturnType"]}
   */
  attrsPassed() {}

  /**
   * @type {ReactiveDummyMembers["createStyleTag"]["Type"]}
   * @returns {ReactiveDummyMembers["createStyleTag"]["ReturnType"]}
   */
  createStyleTag(textContent) {
    const style = document.createElement("style");
    style.setAttribute("data-piglet-persistent", "");
    style.textContent = textContent;
    this.append(style);
  }

  /**
   * @type {ReactiveDummyMembers["connectedCallback"]["Type"]}
   * @returns {ReactiveDummyMembers["connectedCallback"]["ReturnType"]}
   */
  connectedCallback() {
    const parent = this._parent?.internal;

    if (parent?.mounted) {
      this._mount();
    } else {
      parent?.waiters.push(this);
    }
  }

  /**
   * @type {ReactiveDummyMembers['observeState']['Type']}
   * @returns {ReactiveDummyMembers['observeState']['ReturnType']}
   */
  observeState(property) {
    const callback = {
      stateChange: (value, prevValue) =>
        this.stateChange(value, property, prevValue),
      refChange: (value, prevValue) =>
        this.refChange(value, property, prevValue),
    };

    const [addObserver, removeObserver] = useObserver(
      this._parent.__componentKey,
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
   * @type {ReactiveDummyMembers["stateChange"]["Type"]}
   * @returns {ReactiveDummyMembers["stateChange"]["ReturnType"]}
   */
  stateChange(value, property, prevValue) {
    // Changes in the same tick are batched: the first previous value and the last value are used
    const first = this.#pendingChange ?? { prevValue };
    this.#pendingChange = { value, property, prevValue: first.prevValue };

    if (!this.#pendingStateUpdate) {
      this.#pendingStateUpdate = true;
      Promise.resolve().then(() => {
        this.#pendingStateUpdate = false;
        const change = this.#pendingChange;
        this.#pendingChange = undefined;

        if (
          change.prevValue !== change.value ||
          (typeof change.value === "object" && change.value !== null)
        ) {
          this._update(change.value, change.property, change.prevValue);
        }
      });
    }
  }

  /**
   * @type {ReactiveDummyMembers["passRefUpdate"]["Type"]}
   * @returns {ReactiveDummyMembers["passRefUpdate"]["ReturnType"]}
   */
  passRefUpdate(value, property, prevValue) {
    if (prevValue !== value || (typeof value === "object" && value !== null)) {
      this._refUpdate(value, property, prevValue);
    }
  }

  /**
   * @type {ReactiveDummyMembers["refChange"]["Type"]}
   * @returns {ReactiveDummyMembers["refChange"]["ReturnType"]}
   */
  refChange(value, property, prevValue) {
    if (!this.#pendingRefUpdate && this.shouldBatchRefUpdates) {
      this.#pendingRefUpdate = true;
      Promise.resolve().then(() => {
        this.#pendingRefUpdate = false;
        this.passRefUpdate(value, property, prevValue);
      });
    }
    if (!this.shouldBatchRefUpdates) {
      this.passRefUpdate(value, property, prevValue);
    }
  }

  dispatchEvent(event) {
    return window.dispatchEvent(event);
  }
}

export default ReactiveDummyComponent;
