import type AppRoot from "./AppRoot.d.js";
import type Herd from "./Herd.d.js";
import type ReactiveComponent from "./ReactiveComponent.d.js";

/** State owned by one component and visible to that component and its descendants */
declare class Litter extends Herd {
  /** The component that created the state */
  owner: ReactiveComponent;

  constructor(root: AppRoot, owner: ReactiveComponent);
}

/**
 * The `$L` (shallow) and `$$L` (deep) objects of a component script. A read walks up to the nearest ancestor
 * that holds the name and re-renders the reader on change. A write goes to the same owner, or creates the name in `reader`.
 */
export function createLitterProxy(
  deep: boolean,
  reader: ReactiveComponent,
): Record<string, any>;

export default Litter;
