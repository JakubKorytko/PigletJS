import type ReactiveComponent from "./ReactiveComponent.d.js";
import type AppRoot from "./AppRoot.d.js";

/** Base of the built-in components that render no script of their own (RenderIf, NavLink, KinderGarten, AppContent) */
declare class ReactiveDummyComponent extends HTMLElement {
  __observers: Map<string, (component: ReactiveDummyComponent) => void>;
  __componentId: string;
  __componentKey: string;
  shouldBatchRefUpdates: boolean;
  root: AppRoot;
  attrs: Record<string, any>;
  _parent: ReactiveComponent | undefined;

  constructor(attrs?: Record<string, any>, root?: AppRoot);

  connectedCallback(): void;
  observeState(property: string): void;
  stateChange<T>(value: T, property: string, prevValue: T): void;
  refChange(value: unknown, property: string, prevValue: unknown): void;
  createStyleTag(textContent: string): void;
  passRefUpdate<T>(value: T, property: string, prevValue: T): void;
  dispatchEvent(event: Event): boolean;

  /** Does nothing here, a subclass can replace it */
  _mount(reason?: unknown): unknown;
}

export default ReactiveDummyComponent;
