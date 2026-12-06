/** @import ReactiveComponent from "@Piglet/browser/classes/ReactiveComponent" */
/** @import {InterfaceMethodTypes} from "@jsdocs/_utils" */
/** @import {Navigate, Api} from "@jsdocs/browser/helpers.d" */
/** @import {HerdInterface} from "@jsdocs/browser/classes/Herd.d" */
/** @import {RouteChangeEventDetail} from "@jsdocs/browser/classes/NavLink.d" */
/** @import {StateInterface} from "@jsdocs/browser/classes/State.d" */
/** @import {TreeNode} from "@jsdocs/browser/tree.d" */
/** @import ReactiveDummyComponent from "@Piglet/browser/classes/ReactiveDummyComponent" */

import { VirtualReactiveComponentInterface } from "@jsdocs/browser/classes/ReactiveComponent.d";
import {buildComponentTree} from "@Piglet/browser/tree";

/**
 * @typedef {{
 *    id: number,
 *    route: string,
 *    done: boolean,
 *    isStale: boolean,
 *    success: () => void,
 * }} Navigator
 */

/**
 * Root component of the application, handles routing and component loading
 * @interface AppRootInterface
 * @extends {VirtualReactiveComponentInterface}
 */
class AppRootInterface extends VirtualReactiveComponentInterface {
  /**
   * Current route path
   * @type {string}
   */
  _route;

  /**
   * Component layout paths
   * @type {{ layouts?: Record<string, string>, [key: string]: any }}
   */
  _layoutPaths = {};

  /**
   * Previous layout path
   * @type {string}
   */
  __previousLayout = "";

  /**
   * Deep state proxy cache
   * @type {WeakMap<object, object>}
   */
  __proxyCache = new WeakMap();

  /**
   * Query string of the current route, by parameter
   * @type {Record<string, string>}
   */
  __search = {};

  /**
   * Container of the current page
   * @type {import("@Piglet/browser/classes/AppContent").default}
   */
  appContent;

  /**
   * True while the route attribute is set by the setter, so the attribute callback ignores it
   * @type {boolean|undefined}
   */
  wasAttributeSetViaSetter;

  /**
   * The fetch cache
   * @type {Map<string, string>}
   */
  __fetchCache = new Map();

  /**
   * The fetch queue
   * @type {Map<string, Promise<string>>}
   */
  __fetchQueue = new Map();

  /**
   * Counter for setting component IDs
   * @type {number}
   */
  componentCounter = 0;

  /**
   * Whole application state
   * @type {Record<string, StateInterface<unknown>>|{}}
   */
  globalState = {};

  /**
   * Tree of components in the application
   * @type {Record<string, TreeNode>|Record<string, never>}
   */
  get tree() {
    return buildComponentTree(/** @type {any} */ (this));
  }

  /**
   * Extension communication methods
   * @type {{
   *     sendInitialData?: () => void, // Send initial data to the extension
   *     sendTreeUpdate?: () => void, // Send tree update to the extension
   *     sendStateUpdate?: () => void // Send state update to the extension
   *   }}
   */
  extension = {};

  /**
   * Configuration of the application, set when the browser script starts
   * @type {import("@jsdocs/browser/config.d").Config}
   */
  config;

  /**
   * Set of mounted components
   * The tag of each component, with a reference to it
   * @type {Set<{ tag: string, ref: HTMLElement|ReactiveComponent }>}
   */
  mountedComponents = new Set();

  /**
   * Record of components whose constructors have been called
   * @type {Record<string, ReactiveComponent>}
   */
  constructedComponents = {};

  /**
   * Record of components registered in custom elements registry
   * @type {Record<string, typeof ReactiveComponent>}
   */
  registeredComponents = {};

  /**
   * Record of previously fetched component cache keys
   * @type {Record<string, Record<'html' | 'script' | 'layout', string>>}
   */
  previousFetchComponentCacheKeys = {};

  /**
   * The ReactiveComponent (RC) and ReactiveDummyComponent (RDC) classes
   * @type {{ RC: typeof ReactiveComponent, RDC: typeof ReactiveDummyComponent }}
   */
  types;

  /**
   * Navigate function for changing routes
   * @type {Navigate}
   */
  navigate;

  /**
   * API instance for making requests
   * @type {Api}
   */
  api;

  /**
   * Current route path
   * @type {string}
   */
  route;

  /**
   * Reference to the herd instance
   * @type {HerdInterface}
   */
  herd;

  /**
   * Routes object containing route paths and their corresponding components
   * @type {Record<string, string> | Record<string, never>}
   */
  _routes;

  /**
   * NotFound pages by URL directory under src/pages ("" is the root), as component names
   * @type {Record<string, string> | Record<string, never>}
   */
  _notFoundPages;

  /**
   * Hashes of the compiled components by kind (html, script, layout) and name, empty in development mode
   * @type {Record<string, Record<string, string>>}
   */
  _componentVersions;

  /**
   * Queue for handling navigation requests
   * @type {Array<{ route: string, id: number }>}
   */
  __navigationQueue;

  /**
   * Unique identifier for the navigator instance
   * @type {number};
   */
  __navigatorId;

  /**
   * Candidate route for navigation
   * @type {string}
   */
  __routeCandidate;

  /**
   * Fetches layout paths from the server
   * @returns {Promise<void>}
   */
  async getLayoutPaths() {}

  /**
   * Adds popstate event listener for handling browser navigation
   * @returns {void}
   */
  addPopStateListener() {}


  /**
   * Picks the page component for a route: exact route, `*` route, nearest NotFound page, then NotFound
   * @param {string} route - Route path to resolve
   * @returns {string}
   */
  resolveRoutePath(route) {
    return "";
  }

  /**
   * Preloads layout and base for a given route
   * @param {string} route - Route path to preload
   * @param {boolean} isReloaded - Indicates if the route is reloaded
   * @returns {Promise<{ base: typeof ReactiveComponent | undefined, layout: string, layoutKey?: string, html?: string }>}
   */
  async preLoadRoute(route, isReloaded = false) {
    return { base: undefined, layout: "" };
  }

  /**
   * Extracts custom component tags from HTML source
   * @param {string} pageSource - HTML source code to parse
   * @returns {string[]} Array of custom component tag names
   */
  extractCustomTags(pageSource) {
    return [];
  }

  /**
   * Loads custom component modules
   * @param {string[]} tags - Array of component tag names to load
   * @param {Set<string>=} seen - Set of seen component tag names
   * @returns {Promise<void>}
   */
  async loadCustomComponents(tags, seen) {}

  /**
   * Lets the child components know that the app root is connected
   * @returns {Promise<void>}
   */
  async appRootConnected() {}

  /**
   * Renders a component into the view
   * @param {typeof ReactiveComponent | undefined} component - Component class or function to render
   * @param {string} layout - Layout string to use
   * @returns {void}
   */
  renderComponent(component, layout) {}

  /**
   * Gets the layout components for the current route
   * @returns {ReactiveComponent[]}
   */
  getLayoutComponents() {
    return [];
  }

  /**
   * Resets the application state and component counter
   * @param {ReactiveComponent[]} [layoutComponents] - Components whose state should survive the reset
   * @returns {void}
   */
  reset(layoutComponents = []) {}

  /**
   * Resets the application state before a route transition
   * @returns {void}
   */
  resetBeforeTransition() {};

  /**
   * Handles the transition callback after a route change
   * @param {{ base: typeof ReactiveComponent | undefined, layout: string, layoutKey?: string }} route - Base component and layout of the route, the layout key is remembered to skip re-rendering the same layout
   * @param {boolean} isInitial - Indicates if this is the initial route load
   * @returns {Promise<void>}
   */
  transitionCallback({base, layout, layoutKey}, isInitial = false) {
    return Promise.resolve();
  };

  /**
   * Starts a route chain for the navigator
   * @param navigator {Navigator} - The navigator instance to start the route chain
   * @param routeData {RouteChangeEventDetail} - Data for the route change event
   * @returns {Promise<boolean>}
   */
  startRouteChain(navigator, routeData) {
    return Promise.resolve(true);
  }

  /**
   * Creates a new navigator instance for handling route changes
   * @param {string} route - The route path for the navigator
   * @returns {Navigator}
   */
  createNavigator(route) {
    return {
      id: this.__navigatorId++,
      route: this.route,
      done: false,
      isStale: false,
      success: () => {},
    };
  }

  /**
   * Reloads the route and its components
   * @returns {void}
   */
  reload() {}

  /**
   * Force a full reload of the application
   * @returns {void}
   */
  __forceFullReload() {}
}

/** @typedef {InterfaceMethodTypes<AppRootInterface>} AppRootMembers */
/** @typedef {InterfaceMethodTypes<VirtualReactiveComponentInterface>} AppRootVirtualMembers */

export {
  /** @exports Virtual */
  /** @exports Member */
  AppRootInterface,
};
