/** @import {StateInterface, StateMembers} from "@jsdocs/browser/classes/State.d" */

import CONST from "@Piglet/browser/CONST";

const { nestedDeepProxyMarker, setViaGetterMarker } = CONST.symbols;

/**
 * Values that `structuredClone` copies as a whole, without looking into their properties.
 * @param {object} value
 */
const isStructuredLeaf = (value) =>
  value instanceof Date ||
  value instanceof RegExp ||
  value instanceof Map ||
  value instanceof Set ||
  value instanceof ArrayBuffer ||
  ArrayBuffer.isView(value);

/**
 * Plain objects and arrays only. Class instances stay on `structuredClone`:
 * a copied prototype getter reads private fields of a different object and throws.
 * @param {object} value
 */
const isPlainData = (value) => {
  if (Array.isArray(value)) return true;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
};

/**
 * Own accessor somewhere in a plain object. `structuredClone` would call the getter once and store the return value.
 * @param {unknown} value
 * @param {WeakSet<object>} [seen]
 */
const hasAccessor = (value, seen = new WeakSet()) => {
  if (!value || typeof value !== "object") return false;
  if (typeof Node !== "undefined" && value instanceof Node) return false;
  if (isStructuredLeaf(value) || !isPlainData(value)) return false;
  if (seen.has(value)) return false;
  seen.add(value);

  for (const key of Reflect.ownKeys(value)) {
    if (typeof key === "symbol") continue;
    const desc = Object.getOwnPropertyDescriptor(value, key);
    if (!desc) continue;
    if (desc.get || desc.set) return true;
    if ("value" in desc && hasAccessor(desc.value, seen)) return true;
  }
  return false;
};

/**
 * Defines one own property on the clone: an accessor stays as it is, a data value is copied.
 * @param {object} clone
 * @param {string} key
 * @param {PropertyDescriptor} desc
 * @param {WeakMap<object, unknown>} seen
 */
const copyProperty = (clone, key, desc, seen) => {
  const shared = { configurable: true, enumerable: desc.enumerable };
  if (desc.get || desc.set) {
    Object.defineProperty(clone, key, {
      ...shared,
      get: desc.get,
      set: desc.set,
    });
    return;
  }
  Object.defineProperty(clone, key, {
    ...shared,
    writable: true,
    value: cloneWithAccessors(desc.value, seen),
  });
};

/**
 * Copy data, keep own accessor functions. Later reads still run the getter against the copy.
 * @param {unknown} value
 * @param {WeakMap<object, unknown>} [seen]
 */
const cloneWithAccessors = (value, seen = new WeakMap()) => {
  if (value === null || typeof value !== "object") return value;
  if (typeof Node !== "undefined" && value instanceof Node) return value;
  if (isStructuredLeaf(value) || !isPlainData(value)) {
    return structuredClone(value);
  }
  if (seen.has(value)) return seen.get(value);

  const clone = Array.isArray(value)
    ? []
    : Object.create(Object.getPrototypeOf(value));
  seen.set(value, clone);

  for (const key of Reflect.ownKeys(value)) {
    if (typeof key === "symbol") continue;
    if (key === "length" && Array.isArray(value)) continue;
    const desc = Object.getOwnPropertyDescriptor(value, key);
    if (desc) copyProperty(clone, key, desc, seen);
  }

  if (Array.isArray(value)) clone.length = value.length;
  return clone;
};

/**
 * @template T
 * @implements {StateInterface<T>}
 */
class State {
  /** @type {StateMembers["_state"]["Type"]} */
  _state;

  /** @type {StateMembers["__observers"]["Type"]} */
  __observers = [];

  /** @type {StateMembers["_isRef"]["Type"]} */
  _isRef;

  constructor(initialValue, asRef = false, avoidClone = false) {
    this._avoidClone = avoidClone;
    this._state =
      initialValue?.[1] === nestedDeepProxyMarker
        ? initialValue[0]
        : this.cloneState(initialValue);
    this._isRef = asRef;
  }

  /**
   * @type {StateMembers["addObserver"]["Type"]}
   * @returns {StateMembers["addObserver"]["ReturnType"]}
   */
  addObserver(observer) {
    this.__observers.push(observer);
  }

  /**
   * @type {StateMembers["removeObserver"]["Type"]}
   * @returns {StateMembers["removeObserver"]["ReturnType"]}
   */
  removeObserver(observer) {
    this.__observers = this.__observers.filter((obs) => obs !== observer);
  }

  /** @returns {StateMembers["_state"]["Type"]} */
  get state() {
    return this._state;
  }

  /**
   * @type {StateMembers["setState"]["Type"]}
   * @returns {StateMembers["setState"]["ReturnType"]}
   */
  setState(newState) {
    const oldState = this._state;

    this._state =
      newState?.[1] === nestedDeepProxyMarker
        ? newState[0]
        : this.cloneState(newState);
    if (!this._isRef) {
      this._notify(oldState);
    } else {
      this._notifyRef(oldState);
    }
  }

  /**
   * @type {StateMembers["cloneState"]["Type"]}
   * @returns {StateMembers["cloneState"]["ReturnType"]}
   */
  cloneState(state) {
    if (this._avoidClone || state === setViaGetterMarker) {
      return state;
    }

    try {
      if (hasAccessor(state)) return cloneWithAccessors(state);
      return structuredClone(state);
    } catch (error) {
      console.pig(CONST.pigletLogs.cloneWarning, CONST.coreLogsLevels.warn, {
        error,
        state,
      });
      return state;
    }
  }

  /**
   * @type {StateMembers["_notify"]["Type"]}
   * @returns {StateMembers["_notify"]["ReturnType"]}
   */
  _notify(oldState) {
    this.__observers.forEach((observer) =>
      observer.stateChange(this._state, oldState),
    );
  }

  /**
   * @type {StateMembers["_notifyRef"]["Type"]}
   * @returns {StateMembers["_notifyRef"]["ReturnType"]}
   */
  _notifyRef(oldState) {
    this.__observers.forEach((observer) => {
      if (typeof observer.refChange === "function") {
        observer.refChange(this._state, oldState);
      }
    });
  }
}

export default State;
