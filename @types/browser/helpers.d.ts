import type AppRoot from "./classes/AppRoot.d.js";
import type ReactiveComponent from "./classes/ReactiveComponent.d.js";
import type { HerdInterface } from "./classes/Herd.d.js";

export {
  toPascalCase,
  toKebabCase,
  extractComponentTagsFromString,
} from "./sharedHelpers.d.js";

type NavigateOptions = {
  condition?: boolean;
  fallback?: string;
};

type Navigate = (route: string, options?: NavigateOptions) => boolean;
type FetchWithCache = (url: string) => Promise<string>;

/** The response types that `api` can parse */
type ApiExpect = "json" | "text" | "blob" | "arrayBuffer" | "formData" | "raw";

/** Makes an API request and returns a promise resolving to the response data */
type Api = (
  path: string,
  fetchOptions?: RequestInit,
  expect?: ApiExpect,
) => Promise<any>;

/** Turns an `@/` path into the URL the server serves it under. Throws for paths the server does not serve. */
type ResolvePath = (inputPath: string) => string;

/** A component, or the Herd/Litter that stores state like a component */
type StateHost = ReactiveComponent | HerdInterface;

/** Marker made by `$$()` that tells a state proxy to create a state with an initial value */
type UseMarker = {
  __piglet_use_marker: true;
  initialValue: unknown;
  avoidClone: boolean;
};

/** Makes an API request and returns a promise resolving to the response data */
export const api: Api;

/** Navigates to a given route */
export function navigate(
  this: AppRoot,
  route: string,
  options?: NavigateOptions,
): boolean;

/** Turns an `@/` path into the URL the server serves it under. Throws for paths the server does not serve. */
export const resolvePath: ResolvePath;

/** Retrieves a deep value from an object using a path (array of keys) */
export function getDeepValue(obj: object, pathParts: string[]): any;

/** Returns the mounted components with the given tag name */
export function getMountedComponentsByTag(
  tagName: string,
  root: AppRoot,
): Array<ReactiveComponent>;

/** Sends a request (`tree`, `state` or `initial`) to the browser extension, debounced */
export function sendToExtension(
  requestType: string,
  root: AppRoot | HerdInterface,
): void;

/** Fetch a resource with a cache */
export function fetchWithCache(url: string, root: AppRoot): Promise<string>;

/** Defines the custom element of a component class and waits for it */
export function loadComponent(
  component: typeof ReactiveComponent,
): Promise<CustomElementConstructor>;

/** Parses an HTML string into a fragment and wires its PigletJS components to the owner */
export function parseHTML(
  html: string,
  owner: ReactiveComponent,
): DocumentFragment;

/** Makes the attribute object read and write keys case-insensitively */
export function withCaseInsensitiveKeys<T extends Record<string, unknown>>(
  source: T,
): T;

/** Template tag for `$` in component scripts: creates a component or an element from `<Tag ${attrs} />` */
export function $create(
  this: ReactiveComponent,
  strings: TemplateStringsArray,
  ...values: any[]
): HTMLElement;

/** Fetches the HTML, script, layout or base class of a component from the server */
export function fetchComponentData(
  componentName: string,
  types: string[],
  root: AppRoot,
  shouldCache?: boolean,
): Promise<{
  html?: string;
  script?: Function;
  layout?: string;
  base?: typeof ReactiveComponent;
}>;

/** Proxy behind `$P`/`$B` (and `$H`/`$L`): reads and writes the states of the host */
export function createStateProxy(
  asRef: boolean,
  host: StateHost,
): Record<string, any>;

/** Proxy behind `$$P` (and `$$H`/`$$L`): like `createStateProxy`, but nested changes notify the observers */
export function createNestedStateProxy(
  asRef: boolean,
  host: StateHost,
): Record<string, any>;

/** Wraps an object so that a change at any depth calls `onChange` */
export function createDeepOnChangeProxy<T extends object>(
  target: T,
  root: AppRoot | HerdInterface,
  onChange: () => void,
): T;

/** The `$$` function of component scripts */
export function useMarkerGenerator(
  initialValue: unknown,
  avoidClone?: boolean,
): UseMarker;

/** Applies `class`, `style` and `id` from an attribute object to the element it is called on */
export function setNativeAttributes(
  this: HTMLElement,
  attrs?: Record<string, unknown>,
): void;

/** Creates the global state entry of a component property when it is missing */
export function createStateIfMissing(
  componentName: string,
  key: string,
  initialValue: unknown,
  asRef: boolean,
  avoidClone: boolean,
  root: AppRoot,
): void;

export type {
  Api,
  ApiExpect,
  FetchWithCache,
  Navigate,
  NavigateOptions,
  ResolvePath,
  StateHost,
  UseMarker,
};
