/** @import ReactiveComponent from "@Piglet/browser/classes/ReactiveComponent" */
/** @import {LitterInterface, CreateLitterProxy} from "@jsdocs/browser/classes/Litter.d" */

import Herd from "@Piglet/browser/classes/Herd";

/** @type {(reader: ReactiveComponent, key: string) => Litter | undefined} */
const findLitter = (reader, key) => {
  for (let node = reader; node; node = node._parent) {
    const litter = node.__litter;
    if (litter && Object.hasOwn(litter.states, key)) return litter;
  }
  return undefined;
};

/** @type {(component: ReactiveComponent) => Litter} */
const litterOf = (component) => {
  component.__litter ??= new Litter(component.root, component);
  return component.__litter;
};

/**
 * Proxy for the script of `reader`: reads walk up to the nearest ancestor litter that holds the key.
 * @type {CreateLitterProxy}
 */
const createLitterProxy = (deep, reader) =>
  new Proxy(
    {},
    {
      get(_, key) {
        if (typeof key === "symbol") return undefined;
        const litter = findLitter(reader, key);
        if (!litter) return undefined;
        litter.observe(reader, key);
        return (deep ? litter._deep : litter._shallow)[key];
      },
      set(_, key, value) {
        if (typeof key === "symbol" || key in Object.prototype) return false;
        const litter = findLitter(reader, key) ?? litterOf(reader);
        (deep ? litter._deep : litter._shallow)[key] = value;
        return true;
      },
    },
  );

/**
 * State owned by one component and visible to that component and its descendants.
 * @implements {LitterInterface}
 */
class Litter extends Herd {
  /** @param {import("@Piglet/browser/classes/AppRoot").default} root @param {ReactiveComponent} owner */
  constructor(root, owner) {
    super(root);
    this.owner = owner;
    this.__componentKey = `Litter${owner.__componentKey}`;
    this.__componentName = "Litter";
    this.updateOrigin = "litter";
  }
}

export { createLitterProxy };
export default Litter;
