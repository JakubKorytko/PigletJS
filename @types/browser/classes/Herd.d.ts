import type ReactiveComponent from "./ReactiveComponent.d.js";
import type AppRoot from "./AppRoot.d.js";
import type State from "./State.d.js";

export interface HerdInterface {
  /** Map of all managed states */
  states: Record<string, { value: unknown }>;

  /** Proxy for global state access */
  globalState: Record<string, State<unknown>>;

  /** Map for tracking observer waiters */
  observerWaiters: Map<string, ReactiveComponent[]>;

  /** Map of registered observers */
  observers: Map<string, () => void>;

  /** Pseudo component key for global state */
  __componentKey: string;

  /** Component name */
  __componentName: string;

  /** Cache for proxies */
  __proxyCache: WeakMap<object, object>;

  /** Value passed to `stateChange`: `true` for a Herd, "litter" for a Litter */
  updateOrigin: boolean | "litter";

  /** Function that creates shallow state proxy for a component */
  shallow: (target: ReactiveComponent) => ObserverProxyTarget;

  /** Function that creates deep state proxy for a component */
  deep: (target: ReactiveComponent) => ObserverProxyTarget;

  /** Reference to the root Herd instance */
  root: HerdInterface;

  /** The application root that created it */
  originalRoot: AppRoot;

  /**
   * Creates or retrieves a state at the specified path
   */
  state(
    path: string | string[],
    initialValue?: unknown,
    asRef?: boolean,
    avoidClone?: boolean,
  ): { value: unknown };

  /**
   * Registers a component to observe changes in a state path
   */
  observe(componentInstance: ReactiveComponent, path: string): void;

  /**
   * Removes a component's observer for a specific state property
   */
  unobserve(componentInstance: ReactiveComponent, property: string): void;
}

export type ObserverProxyTarget = Record<string, any> & {
  observe: (property: string) => void;
};

/** State shared by all the components of the application */
declare class Herd implements HerdInterface {
  states: Record<string, { value: unknown }>;
  globalState: Record<string, State<unknown>>;
  observerWaiters: Map<string, ReactiveComponent[]>;
  observers: Map<string, () => void>;
  __componentKey: string;
  __componentName: string;
  __proxyCache: WeakMap<object, object>;
  updateOrigin: boolean | "litter";
  shallow: (target: ReactiveComponent) => ObserverProxyTarget;
  deep: (target: ReactiveComponent) => ObserverProxyTarget;
  root: HerdInterface;
  originalRoot: AppRoot;

  /** Proxies behind the shallow and deep views, used by classes that extend Herd */
  _shallow: Record<string, any>;
  _deep: Record<string, any>;

  constructor(root: AppRoot);

  state(
    path: string | string[],
    initialValue?: unknown,
    asRef?: boolean,
    avoidClone?: boolean,
  ): { value: unknown };
  observe(componentInstance: ReactiveComponent, path: string): void;
  unobserve(componentInstance: ReactiveComponent, property: string): void;
}

export default Herd;
