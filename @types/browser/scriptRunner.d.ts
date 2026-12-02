import type ReactiveComponent from "./classes/ReactiveComponent.d.js";
import type AppRoot from "./classes/AppRoot.d.js";
import type { Reason } from "./CONST.d.js";
import type { Navigate, Api, ResolvePath } from "./helpers.d.js";

// Proxy for an element with event listener methods and updates
export interface ElementProxy {
  on(
    event: string,
    callback: Function,
    options?: boolean | AddEventListenerOptions,
  ): ElementProxy; // Add an event listener
  off(event: string, callback: Function): ElementProxy; // Remove an event listener
  clearListeners(): ElementProxy; // Clear all event listeners
  pass(updates: Record<string, any>): ElementProxy; // Pass updates to the element
  clone(): Node; // Clone the element
}

// Query for an element within a host component
export type QueryElement = (
  hostElement: ReactiveComponent,
  selectorOrNode: string | HTMLElement,
) => ElementProxy | undefined;

// Query for multiple elements within a host component
export type QueryElements = (
  hostElement: ReactiveComponent,
  selector: string,
) => ElementProxy[];

// Clears all event listeners from a host element
export declare function clearAllListenersForHost(
  hostElement: ReactiveComponent,
): void;

// Runs the script of a component on every mount and update, passing the reason for the run
declare function scriptRunner(
  hostElement: ReactiveComponent,
  module: Function,
  scriptReason: Reason,
): void;

export default scriptRunner;

// What the component script receives: the component data and callbacks in one flat object, plus the run reason
export type ScriptArgs = ComponentData["component"] &
  ComponentData["callbacks"] & { $reason: Reason };

// Contains the data related to a component's state, attributes, and lifecycle callbacks
export interface ComponentData {
  component: {
    $attrs: Record<string, unknown> | {}; // Component attributes
    $P: Record<string, any>; // Component state
    $B: Record<string, any>; // Component refs
    $$: (initialValue: any) => { __piglet_use_marker: true; initialValue: any }; // State initialization
    $$P: Record<string, any>; // Component deep state
    $L: Record<string, any>; // Subtree state, visible to this component and its descendants
    $$L: Record<string, any>; // Subtree state with deep reactivity
    $H: Record<string, any>; // Herd, state shared by the whole application
    $$H: Record<string, any>; // Herd with deep reactivity
    $this: ReactiveComponent; // The component itself
    $document: ShadowRoot; // The shadow root of the component
    out: string; // Throw it to stop the script, for example `throw out`
    $: (strings: TemplateStringsArray, ...values: any[]) => HTMLElement; // Template literal for creating elements
    $navigate: Navigate; // Navigate to a route
    $api: Api; // API for making requests
    resolvePath: ResolvePath; // Turns an @/ path into a server URL
    $types: AppRoot["types"]; // Component base classes
  };
  callbacks: {
    $element: QueryElement; // Element query method
    $elements: QueryElements; // Query elements within the component
    $onBeforeUpdate: (callback: () => boolean | void) => void; // Before update callback
    $onAfterUpdate: (callback: () => void) => void; // After update callback
    onAfterUpdateRef: { value: () => void }; // After update reference callback
    onBeforeUpdateRef: { value: () => boolean | void }; // Before update reference callback
  };
}

