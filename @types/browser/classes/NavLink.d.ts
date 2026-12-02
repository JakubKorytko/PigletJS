import type ReactiveDummyComponent from "./ReactiveDummyComponent.d.js";

export type RouteChangeEventDetail = {
  route: string;
  previousRoute: string;
  isInitial: boolean;
  isReloaded: boolean;
  native: boolean;
  redirected: boolean;
};

/** Link that navigates without a full page load and marks itself active */
declare class NavLink extends ReactiveDummyComponent {
  static get observedAttributes(): string[];

  /** Click event handler */
  handleClick: (event: MouseEvent) => void;

  /** Method for adding/removing the active class */
  updateActiveState: (
    event: CustomEvent<RouteChangeEventDetail> | undefined,
  ) => void;

  disconnectedCallback(): void;
  attributeChangedCallback(
    name?: string,
    oldValue?: string | null,
    newValue?: string,
  ): void;
}

export default NavLink;
