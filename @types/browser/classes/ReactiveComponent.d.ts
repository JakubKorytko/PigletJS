import type { Reason, AttributeChange } from "../CONST.d.js";
import type AppRoot from "./AppRoot.d.js";
import type Litter from "./Litter.d.js";
import type RenderIf from "./RenderIf.d.js";
import type { MountData } from "../tree.d.js";
import type { StateValue } from "../hooks.d.js";

type Internal = {
  owner: ReactiveComponent | undefined;
  HMR: boolean;
  mounted: boolean;
  children: Array<ReactiveComponent>;
  waiters: Array<ReactiveComponent>;
  fragment: {
    content: DocumentFragment | undefined;
    enabled: boolean;
    fragmentRoot: ReactiveComponent | undefined;
  };
  readonly parent: ReactiveComponent | null;
};

type PassInfo = {
  ref: ReactiveComponent | null;
  updates: Record<string, any>;
  changes: AttributeChange[];
  delayed: boolean;
};

/**
 * A base class for reactive web components in the Piglet framework.
 * Handles state management, lifecycle hooks, and component tree tracking.
 */
declare class ReactiveComponent extends HTMLElement {
  /** Called when the component is before updating, can return `false` to prevent the update */
  onBeforeUpdate(): boolean | void;

  /** Called when the component is after updating */
  onAfterUpdate(): void;

  /** Runs the component script and renders; replaced by the script runner after the first mount */
  __mountCallback(reason: Reason): void | Promise<void>;

  /** The name of the component */
  protected __componentName: string;

  /** Internal unique ID of the component */
  protected __componentId: number;

  /** Internal key used to identify the component instance */
  protected __componentKey: string;

  /** The mount data of the component */
  protected __mountData: MountData;

  /** Observers of the states that the component reads, by property; they are removed on unmount */
  protected __observers: Map<string, (component: ReactiveComponent) => void>;

  /** Increases on every mount and unmount, so an older asynchronous mount can notice it was replaced */
  __mountGeneration?: number;

  /** The component that has this one in its template */
  _parent: ReactiveComponent | undefined;

  /** Litter (`$L`) created by this component, if any */
  __litter?: Litter;

  /** Attributes tracked by the component */
  attrs: Record<string, any>;

  /** The pending attributes update of the component */
  forwardedQueue: Array<PassInfo>;

  /** `RenderIf` elements whose condition reads the attributes of the component */
  attrsWatchers: Set<RenderIf>;

  /** KinderGarten childNodes of the component */
  _storedChildren: DocumentFragment;

  /** Whether the component children are injected */
  childrenInjected: boolean;

  /** Record of states that was created in the component */
  states: Record<string, StateValue<unknown>>;

  /** Reference to the AppRoot component */
  root: AppRoot;

  /** All the data for manipulating the tree and reactivity */
  internal: Internal;

  constructor(attrs?: Record<string, any>, root?: AppRoot);

  /** Set properties of the component */
  initialSetup(attrs?: Record<string, any>): void;

  /** Web Components lifecycle: called when the element is inserted into the DOM */
  connectedCallback(): void;

  /** Web Components lifecycle: called when the element is removed from the DOM */
  disconnectedCallback(): void;

  /** Mount the component: run the script, render the content, then mount the waiting children */
  _mount(reason: Reason): Promise<boolean | Awaited<boolean>[]>;

  /** Called internally when the component is unmounted */
  unmount(): void;

  /** Disable HMR for the component */
  disableHMR(): void;

  /** Inject the fragment of the component */
  injectFragment(): Promise<void>;

  /** Turn the fragment mode of the component on or off */
  setFragment(enabled: boolean): Promise<void>;

  /** Append _storedChildren or childNodes of the component to the fragment KinderGarten */
  appendChildren(fragment: DocumentFragment): void;

  /** Load the content of the component (HTML) */
  loadContent(canUseMemoized?: boolean): Promise<boolean>;

  /** Observe changes to a specific state property */
  observeState(property: string): void;

  /** Define or access a reactive state property */
  state<T>(
    property: string,
    initialValue: T,
    asRef?: boolean,
    avoidClone?: boolean,
  ): { value: T };

  /** Removes all the event listeners that the script added through `$element` */
  clearListeners(): void;

  /** Internal hook called when a state value changes */
  stateChange<T>(
    value: T,
    property: string,
    prevValue: T,
    isCalledByHerd?: boolean | "litter",
  ): void;

  /** Events of the component are dispatched on the window */
  dispatchEvent(event: Event): boolean;

  /** Dynamically load the component script (can be overridden) */
  runScript(reason: Reason): Promise<void>;
}

export default ReactiveComponent;
