/** @import ReactiveComponent from "@Piglet/browser/classes/ReactiveComponent" */
/** @import AppRoot from "@Piglet/browser/classes/AppRoot" */

/**
 * State owned by one component and visible to that component and its descendants
 * @interface LitterInterface
 */
class LitterInterface {
  /**
   * The component that created the state
   * @type {ReactiveComponent}
   */
  owner;

  /**
   * @param {AppRoot} root - The application root
   * @param {ReactiveComponent} owner - The component that owns the state
   */
  constructor(root, owner) {}
}

/**
 * @typedef {(deep: boolean, reader: ReactiveComponent) => Record<string, any>} CreateLitterProxy
 * The `$L` (shallow) and `$$L` (deep) objects of a component script. A read walks up to the nearest ancestor
 * that holds the name and re-renders the reader on change. A write goes to the same owner, or creates the name in `reader`.
 */

export {
  /** @exports LitterInterface */
  /** @exports CreateLitterProxy */
  LitterInterface,
};
