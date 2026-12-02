import type ReactiveDummyComponent from "./ReactiveDummyComponent.d.js";

/** Container of the current page */
declare class AppContent extends ReactiveDummyComponent {
  /**
   * Runs the fallback page transition for browsers without the View Transition API.
   * Adds the `page-transition-in` or `page-transition-out` part and waits for the CSS animation of the app,
   * or runs the built-in fade (`duration` in milliseconds) when the app starts none.
   */
  runPageTransition(inOrOut?: "in" | "out", duration?: number): Promise<void>;
}

export default AppContent;
