import type ReactiveDummyComponent from "./ReactiveDummyComponent.d.js";

/** Holds the children that a component receives, until it places them */
declare class KinderGarten extends ReactiveDummyComponent {
  disconnectedCallback(): void;
}

export default KinderGarten;
