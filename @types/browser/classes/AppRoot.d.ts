import ReactiveComponent from "./ReactiveComponent.d.js";
import ReactiveDummyComponent from "./ReactiveDummyComponent.d.js";
import type AppContent from "./AppContent.d.js";
import type { Api, Navigate } from "../helpers.d.js";
import type { HerdInterface } from "./Herd.d.js";
import type { RouteChangeEventDetail } from "./NavLink.d.js";
import type { StateInterface } from "./State.d.js";
import type { StateValue } from "../hooks.d.js";
import type { TreeNode } from "../tree.d.js";

type Navigator = {
  id: number; // Unique identifier for the navigation
  route: string; // The route being navigated to
  done: boolean; // Indicates if the navigation is complete
  isStale: boolean; // Indicates if the navigation is stale
  success: () => void; // Callback function to call on successful navigation
};

/** Root component of the application, handles routing and component loading. */
declare class AppRoot extends ReactiveComponent {
  /** Current route path */
  _route: string;

  /** Component layout paths */
  _layoutPaths: {
    layouts?: Record<string, string>;
    [key: string]: unknown;
  };

  /** Previous layout path */
  __previousLayout: string;

  /** Deep state proxy cache */
  __proxyCache: WeakMap<object, object>;

  /** The fetch cache */
  __fetchCache: Map<string, string>;

  /** The fetch queue */
  __fetchQueue: Map<string, Promise<string>>;

  /** Counter for setting component IDs */
  componentCounter: number;

  /** Whole application state */
  globalState: Record<string, StateInterface<unknown>> | {};

  /** Tree of components in the application */
  readonly tree: Record<string, TreeNode> | {};

  /** Extension communication methods */
  extension: {
    sendInitialData?: () => void;
    sendTreeUpdate?: () => void;
    sendStateUpdate?: () => void;
  };

  /** Set of mounted components */
  mountedComponents: Set<{
    tag: string;
    ref: HTMLElement | ReactiveComponent;
  }>;

  /** Record of components whose constructors have been called */
  constructedComponents: Record<string, ReactiveComponent>;

  /** Record of components registered in custom elements registry */
  registeredComponents: Record<string, ReactiveComponent>;

  /** Record of previously fetched component cache keys */
  previousFetchComponentCacheKeys: Record<
    string,
    Record<"html" | "script" | "layout", string>
  >;

  types: {
    RC: typeof ReactiveComponent; // ReactiveComponent class
    RDC: typeof ReactiveDummyComponent; // ReactiveDummyComponent class
  };

  /** Function to navigate to a new route */
  navigate: Navigate;

  /** API instance for making requests */
  api: Api;

  /** Herd instance for state management */
  herd: HerdInterface;

  /** Routes object containing route paths and their corresponding components */
  _routes: Record<string, string> | Record<string, never>;

  /** NotFound pages by URL directory under src/pages ("" is the root), as component names */
  _notFoundPages: Record<string, string> | Record<string, never>;

  /** Hashes of the compiled components by kind (html, script, layout) and name, empty in development mode */
  _componentVersions: Record<string, Record<string, string>>;

  /** Queue for handling navigation request */
  __navigationQueue: Array<AppRoot["route"]>;

  /** Unique identifier for the navigator instance */
  __navigatorId: number;

  /** Candidate route for navigation */
  __routeCandidate: string;

  /** Query string of the current route, by parameter */
  __search: Record<string, string>;

  /** Container of the current page */
  appContent: AppContent;

  /** True while the route attribute is set by the setter, so the attribute callback ignores it */
  wasAttributeSetViaSetter?: boolean;

  /** Resets the application state and component counter */
  reset: (layoutComponents?: ReactiveComponent[]) => void;

  /** Fetches layout paths from the server */
  getLayoutPaths(): Promise<void>;

  /** Adds popstate event listener for handling browser navigation */
  addPopStateListener(): void;

  /** Picks the page component for a route: exact route, `*` route, nearest NotFound page, then NotFound */
  resolveRoutePath(route: string): string;

  /** Preloads layout and base for a given route */
  preLoadRoute(
    route: string,
    isReloaded?: boolean,
  ): Promise<{
    base: typeof ReactiveComponent | undefined;
    layout: string;
    layoutKey?: string;
    html?: string;
  }>;

  /** Extracts custom component tags from HTML source */
  extractCustomTags(pageSource: string): string[];

  /** Loads custom component modules */
  loadCustomComponents(tags: string[], seen?: Set<string>): Promise<void>;

  /** Lets the child components know that the app root is connected */
  appRootConnected(): Promise<void>;

  /** Renders a component into the view */
  renderComponent(
    component: typeof ReactiveComponent | undefined,
    layout: string,
  ): void;

  /** Gets the layout components for the current route */
  getLayoutComponents(): ReactiveComponent[];

  /** Gets the current route path */
  get route(): string;

  /** Sets a new route path */
  set route(newRoute: string);

  /** Resets the application state before a route transition */
  resetBeforeTransition(): void;

  /** Handles the transition callback after a route change */
  transitionCallback: (
    {
      base,
      layout,
      layoutKey,
    }: {
      base: typeof ReactiveComponent | undefined;
      layout: string;
      layoutKey?: string;
    },
    isInitial?: boolean,
  ) => Promise<void>;

  /** Starts a route chain for the navigator */
  startRouteChain: (
    navigator: Navigator,
    routeData: RouteChangeEventDetail,
  ) => Promise<boolean>;

  /** Creates a new navigator instance for handling route changes */
  createNavigator(route: string): Navigator;

  /** Called when the `route` attribute changes */
  attributeChangedCallback(
    name?: string,
    oldValue?: string | null,
    newValue?: string,
  ): void;

  /** Reloads the route and its components */
  reload(): void;

  /** Force a full reload of the application */
  __forceFullReload: () => void;
}

declare global {
  interface Location {
    /** Route of the application */
    readonly route: string;
    /** Route being loaded */
    readonly candidate: string;
    /** Query string of the current route, by parameter */
    readonly params: Record<string, string>;
  }
}

export default AppRoot;
