interface LogLevels {
  info: "info";
  warn: "warn";
  error: "error";
}

interface LogLevelsAliases {
  info: "log";
}

interface AttributeChange {
  value: string | null;
  property: string;
  prevValue: string | null;
}

interface Reason {
  name: string;
  data?: AttributeChange[];
  originalReason?: Reason;
}

interface PigletLogs {
  appRoot: {
    routeLoaded: (route: string) => string;
    errorLoading: (route: string) => string;
    unableToLoadComponent: (tag: string) => string;
    componentConnected: (component: { __componentName: string }) => string;
  };
  socket: {
    connected: string;
    closed: string;
    error: string;
    reconnecting: (when: number, attempt: number) => string;
    maxReconnectAttempts: string;
    serverRestarted: string;
  };
  conditionNotFoundInState: (condition: string) => string;
  sendToExtension: string;
  trackingTree: (component: { constructor: { name: string } }) => string;
  errorLoadingScript: string;
  errorInComponentScript: string;
  cloneWarning: string;
  errorDuringViewTransition: string;
  skippingViewTransition: string;
  staleNavigation: string;
  canceledByMiddleware: (routeName: string) => string;
}

interface Constants {
  coreLogsLevels: LogLevels;
  coreLogLevelsAliases: LogLevelsAliases;
  componentNotFound: string;
  fragmentRootTagName: string;
  fragmentParentTagName: string;
  reasonCache: (reason: Reason) => boolean;
  cacheKey: () => string;
  routeAttribute: string;
  pigletLogs: PigletLogs;
  socket: {
    messageTypes: {
      fullReload: string;
      serverRestart: string;
      reload: string;
    };
  };
  error: {
    failedToFetchAPI: (url: string, error: { message: string }) => Error;
    unsupportedExpect: (expect: string) => Error;
    failedToParseFromURL: (expected: string, url: string) => Error;
    failedToFetchHTML: (componentName: string) => Error;
    invalidMarkup: (html: string) => Error;
    failedToFetch: (url: string) => Error;
    unservedPath: (inputPath: string) => Error;
  };
  /** `@/` path prefixes and the URL prefixes the server serves them under */
  servedPathAliases: Array<[alias: string, url: string]>;
  warning: {
    expectedButGot: (expected: string, got: string) => string;
    failedToParseAs: (expected: string) => string;
  };
  componentRoute: {
    html: string;
    script: string;
    layout: string;
    base: string;
  };
  apiRoute: string;
  tagRegex: RegExp;
  pascalCaseRegex: RegExp;
  pageNotFound: string;
  extension: {
    initialMessage: string;
    state: string;
    tree: string;
  };
  attributePrefix: string;
  reason: {
    attributesChange: (changes: AttributeChange[]) => Reason;
    parentUpdate: Reason;
    onMount: Reason;
    herdUpdate: (changes: AttributeChange[]) => Reason;
    litterUpdate: (changes: AttributeChange[]) => Reason;
    stateChange: (changes: AttributeChange[]) => Reason;
    fragmentInjected: Reason;
    WSReload: Reason;
  };
  attributesObjectName: string;
  conditionAttribute: string;
  conditionalName: string;
  appRootName: string;
  appRootTag: string;
  stopComponentScriptExecution: string;
  symbols: {
    nestedDeepProxyMarker: symbol;
    setViaGetterMarker: symbol;
    popStateMarker: symbol;
  };
  pigletEvents: {
    routeChanged: "piglet:routeChanged";
    beforeRouteChange: "piglet:beforeRouteChange";
    canceledByMiddleware: "piglet:canceledByMiddleware";
  };
}

declare const CONST: Constants;
export type {
  LogLevelsAliases,
  AttributeChange,
  Reason,
  PigletLogs,
  Constants,
};
export default CONST;
