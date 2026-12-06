/** @import ReactiveComponent from "@Piglet/browser/classes/ReactiveComponent" */
/** @import {TreeNode} from "@jsdocs/browser/tree.d" */
/** @import {Navigate, Api, ResolvePath} from "@jsdocs/browser/helpers.d" */

/**
 * @typedef {{
 *   on: (event: string, callback: Function, options?: boolean | AddEventListenerOptions) => ElementProxy,  // Add an event listener
 *   off: (event: string, callback: Function) => ElementProxy,  // Remove an event listener
 *   clearListeners: () => ElementProxy,  // Clear all event listeners
 *   pass: (updates: Record<string, *>) => ElementProxy  // Pass updates to the element
 *   clone: () => Node,  // Clone the element
 * }} ElementProxy
 * Represents a proxy for an element with event listener methods and updates.
 */

/**
 * @typedef {(hostElement: ReactiveComponent, selectorOrNode: string|HTMLElement) => ElementProxy|undefined} QueryElement
 * Query for an element within a host component.
 */

/**
 * @typedef {(hostElement: ReactiveComponent, selector: string) => ElementProxy[]} QueryElements
 * Query for multiple elements within a host component.
 */

/**
 * @typedef {(hostElement: ReactiveComponent) => void} ClearAllListenersForHost
 * Clears all event listeners from a host element.
 */

/**
 * @typedef {(hostElement: ReactiveComponent, callbacks: ComponentData["callbacks"]) => void} ComponentMountCleanup
 * Cleans up after a component is mounted, including removing event listeners.
 */

/**
 * @typedef {(hostElement: ReactiveComponent, module: any, scriptReason: import("@jsdocs/browser/CONST.d").Reason) => void} ScriptRunner
 * Runs a script on a component, passing the reason for the script execution.
 */

/**
 * @typedef {{
 *   component: {
 *     $attrs: Record<string, *> | {},  // Component attributes
 *     $P: Record<string, any>, // Component state
 *     $B: Record<string, any>, // Component refs
 *     $$: (initialValue: any, avoidClone?: boolean) => {__piglet_use_marker: true, initialValue, avoidClone},  // State initialization
 *     $$P: Record<string, any>, // Component deep state
 *     $L: Record<string, any>, // Subtree state, visible to this component and its descendants
 *     $$L: Record<string, any>, // Subtree state with deep reactivity
 *     $H: Record<string, any>, // Herd, state shared by the whole application
 *     $$H: Record<string, any>, // Herd with deep reactivity
 *     $this: ReactiveComponent, // The component itself
 *     $document: ShadowRoot, // The shadow root of the component
 *     out: string, // Throw it to stop the script, for example `throw out`
 *     $: (strings: TemplateStringsArray, ...values: any[]) => HTMLElement, // Template literal for creating elements
 *     $navigate: Navigate // Navigate to a route
 *     $api: Api,  // API for making requests
 *     resolvePath: ResolvePath,  // Turns an @/ path into a server URL
 *     $types: import("@Piglet/browser/classes/AppRoot").default["types"],  // Component base classes
 *   },
 *   callbacks: {
 *     $element: QueryElement,  // Element query method
 *     $elements: QueryElements,  // Elements query method
 *     $onBeforeUpdate: (callback: () => boolean|void) => void,  // Before update callback
 *     $onAfterUpdate: (callback: () => void) => void,  // After update callback
 *     onAfterUpdateRef: { value: () => void },  // After update reference callback
 *     onBeforeUpdateRef: { value: () => boolean|void },  // Before update reference callback
 *   }
 * }} ComponentData
 * Contains the data related to a component's state, attributes, and lifecycle callbacks.
 */

/**
 * @typedef {ComponentData["component"] & ComponentData["callbacks"] & { $reason: import("@jsdocs/browser/CONST.d").Reason }} ScriptArgs
 * What the component script receives: the component data and callbacks in one flat object, plus the run reason.
 */

/**
 * @typedef {(hostElement: ReactiveComponent) => ComponentData} GetComponentData
 */

export /** @exports ComponentData */
/** @exports ElementProxy */
/** @exports QueryElement */
/** @exports QueryElements */
/** @exports ClearAllListenersForHost */
/** @exports ScriptArgs */
/** @exports GetComponentData */
/** @exports ComponentMountCleanup */
/** @exports ScriptRunner */ {};
