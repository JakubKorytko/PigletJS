/** @import {Reason} from "@jsdocs/browser/CONST.d" */
/** @import {MountData, TreeNode} from "@jsdocs/browser/tree.d" */
/** @import ReactiveComponent from "@Piglet/browser/classes/ReactiveComponent" */
/** @import ReactiveDummyComponent from "@Piglet/browser/classes/ReactiveDummyComponent" */
/** @import {InterfaceMethodTypes} from "@jsdocs/_utils" */
/** @import AppRoot from "@Piglet/browser/classes/AppRoot" */
/** @import {AttributeChange} from "@jsdocs/browser/CONST.d" */
/** @import {StateValue} from "@jsdocs/browser/hooks.d" */

/**
 * @typedef {{
 *  owner: ReactiveComponent|undefined,
 *  HMR: boolean,
 *  mounted: boolean,
 *  children: Array<ReactiveComponent>,
 *  waiters: Array<ReactiveComponent|ReactiveDummyComponent>,
 *  fragment: {
 *    content: DocumentFragment|undefined,
 *    enabled: boolean,
 *    fragmentRoot: ReactiveComponent|undefined,
 *  },
 *  readonly parent: ReactiveComponent|null,
 * }} Internal
 */

/**
 * @typedef {{
 *  ref: ReactiveComponent|ReactiveDummyComponent|null,
 *  updates: Record<string, any>,
 *  changes: AttributeChange[],
 *  delayed: boolean,
 * }} PassInfo
 */

/**
 * A base class for reactive web components in the Piglet framework.
 * Handles state management, lifecycle hooks, and component tree tracking.
 * @interface BaseReactiveComponentInterface
 */
class BaseReactiveComponentInterface {
  /**
   * The name of the component
   * @type {string}
   */
  __componentName;

  /**
   * The ID of the component
   * @type {number}
   */
  __componentId;

  /**
   * The key of the component (format: `ComponentName-id`)
   * @type {string}
   */
  __componentKey;

  /**
   * The mount data of the component
   * @type {MountData}
   */
  __mountData;

  /**
   * The observers of the component state
   * @type {Map<string, (component: ReactiveComponent) => void>}
   */
  __observers;

  /**
   * The attributes of the component
   * @type {Record<string, any>}
   */
  attrs;

  /**
   * The component that has this one in its template
   * @type {ReactiveComponent|undefined}
   */
  _parent;

  /**
   * Queue that runs the mounts of the component one after another
   * @type {Promise<void>|undefined}
   */
  __mountTail;

  /**
   * Increases on every mount and unmount, so an older asynchronous mount can notice it was replaced
   * @type {number|undefined}
   */
  __mountGeneration;

  /**
   * Litter (`$L`) created by this component, if any
   * @type {import("@Piglet/browser/classes/Litter").default|undefined}
   */
  __litter;

  /**
   * The pending attributes update of the component
   * @type {Array<PassInfo>}
   */
  forwardedQueue = [];

  /**
   * `RenderIf` elements whose condition reads the attributes of the component
   * @type {Set<import("@Piglet/browser/classes/RenderIf").default>}
   */
  attrsWatchers = new Set();

  /**
   * KinderGarten childNodes of the component
   * @type {DocumentFragment}
   */
  _storedChildren = document.createDocumentFragment();

  /**
   * Whether the component children are injected
   * @type {boolean}
   */
  childrenInjected = false;

  /**
   * Record of states that was created in the component
   * @type {Record<string, StateValue<any>>}
   */
  states = {};

  /**
   * Reference to the AppRoot component
   * @type {AppRoot}
   */
  root;

  /**
   * All the data for manipulating the tree and reactivity
   * @type {Internal}
   */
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
   * Set properties of the component
   * @param {Record<string, any>} attrs - The attributes to set
   * @returns {void}
   */
  initialSetup(attrs) {};

  /**
   * Called when the component is connected to the DOM
   * @returns {void}
   */
  connectedCallback() {}

  /**
   * Called when the component is disconnected from the DOM
   * @returns {void}
   */
  disconnectedCallback() {}

  /**
   * Called when the component is mounted
   * @param {Reason} reason - The reason for the mount
   * @returns {Promise<boolean|unknown[]>} `false` when the mount was replaced or stopped, otherwise the mounts of the waiting children
   */
  async _mount(reason) {
    return false;
  }

  /**
   * Called when the component is unmounted
   * @returns {void}
   */
  unmount() {}

  /**
   * Disable HMR for the component
   * @returns {void}
   */
  disableHMR() {}

  /**
   * Inject the fragment of the component
   * @returns {Promise<void>}
   */
  async injectFragment() {}

  /**
   * Turn the fragment mode of the component on or off
   * @param {boolean} enabled - Whether the rendered content should wait in a fragment
   * @returns {Promise<void>}
   */
  async setFragment(enabled) {}

  /**
   * Append _storedChildren or childNodes of the component to the fragment KinderGarten
   * @param {DocumentFragment} fragment - The fragment to append
   * @returns {void}
   */
  appendChildren(fragment) {}

  /**
   * Load the content of the component (HTML)
   * @async
   * @param {boolean} [canUseMemoized] - Whether to use memoized content
   * @returns {Promise<boolean>} A promise that resolves when the HTML content is loaded, or `null` in case of an error.
   */
  async loadContent(canUseMemoized) {
    return true;
  }

  /**
   * Observe a state property
   * @param {string} property - The property to observe
   * @returns {void}
   */
  observeState(property) {}

  /**
   * Get a result of useState hook & add it to the component observers
   * @template T - The type of the state value.
   * @param {string} property - The property to observe
   * @param {*} initialValue - The initial value of the state
   * @param {boolean} [asRef] - Whether it was called from a ref
   * @param {boolean} [avoidClone=false] - Whether to avoid cloning the initial value
   * @returns {{ value: T }}
   */
  state(property, initialValue, asRef, avoidClone = false) {
    return { value: initialValue };
  }

  /**
   * Removes all the event listeners that the script added through `$element`
   * @returns {void}
   */
  clearListeners() {}

  /**
   * Events of the component are dispatched on the window
   * @param {Event} event - The event to dispatch
   * @returns {boolean}
   */
  dispatchEvent(event) {
    return true;
  }

  /**
   * Called when the state of the component changes
   * @template T - The type of the state value.
   * @param {T} value - The new value of the state
   * @param {string} property - The property that changed
   * @param {T} prevValue - The previous value of the state
   * @param {boolean|"litter"} [isCalledByHerd=false] - Whether the change was called by Herd (`true`) or by a Litter (`"litter"`)
   * @returns {void}
   */
  stateChange(value, property, prevValue, isCalledByHerd) {}

  /**
   * Run the script of the component by dynamic import
   * @param {Reason} reason - The reason for the script execution
   * @returns {Promise<void>}
   */
  runScript(reason) {
    return Promise.resolve();
  }
}

/**
 * @interface VirtualReactiveComponentInterface
 * @extends {BaseReactiveComponentInterface}
 */
class VirtualReactiveComponentInterface extends BaseReactiveComponentInterface {
  /**
   * Called when the component is before updating, can return a boolean to prevent the update
   * @returns {boolean|void} - Whether to prevent the update
   */
  onBeforeUpdate() {}

  /**
   * Called when the component is after updating
   * @returns {void}
   */
  onAfterUpdate() {}

  /**
   * The mount callback of the component
   * @param {Reason} reason - The reason for the mount
   * @returns {void}
   */
  __mountCallback(reason) {}

  /**
   * Called when the attribute of the component changes
   * @param {string=} name - The name of the attribute
   * @param {string|null=} oldValue - The previous value of the attribute
   * @param {string=} newValue - The new value of the attribute
   * @returns {void}
   */
  attributeChangedCallback(name, oldValue, newValue) {}
}

/** @typedef {InterfaceMethodTypes<BaseReactiveComponentInterface>} ReactiveMembers */
/** @typedef {InterfaceMethodTypes<VirtualReactiveComponentInterface>} ReactiveVirtualMembers */

export {
  /** @exports ReactiveMembers */
  /** @exports ReactiveVirtualMembers */
  BaseReactiveComponentInterface,
  VirtualReactiveComponentInterface,
};
