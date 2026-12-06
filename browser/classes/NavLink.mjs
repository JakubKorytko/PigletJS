/** @import { NavLinkInterface, NavLinkMembers, NavLinkVirtualMembers } from "@jsdocs/browser/classes/NavLink.d"; */
import ReactiveDummyComponent from "@Piglet/browser/classes/ReactiveDummyComponent";
import CONST from "@Piglet/browser/CONST";

/** @implements {NavLinkInterface} */
class NavLink extends ReactiveDummyComponent {
  static get observedAttributes() {
    return ["to"];
  }

  constructor(attrs, root) {
    super(attrs, root);
    this.handleClick = this.handleClick.bind(this);
    this.handleKeydown = this.handleKeydown.bind(this);
    this.updateActiveState = this.updateActiveState.bind(this);

    // An element with no box of its own cannot show the focus ring
    this.createStyleTag(`@layer {.${this.__componentKey} {display: inline;}}`);
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("role", "link");
    if (!this.hasAttribute("tabindex")) this.setAttribute("tabindex", "0");
    this.style.cursor = "pointer";
    this.addEventListener("click", this.handleClick);
    this.addEventListener("keydown", this.handleKeydown);
    window.addEventListener(
      CONST.pigletEvents.beforeRouteChange,
      this.updateActiveState,
    );
    window.addEventListener(
      CONST.pigletEvents.routeChanged,
      this.updateActiveState,
    );
    this.updateActiveState();
  }

  disconnectedCallback() {
    this.removeEventListener("click", this.handleClick);
    this.removeEventListener("keydown", this.handleKeydown);
    window.removeEventListener(
      CONST.pigletEvents.beforeRouteChange,
      this.updateActiveState,
    );
    window.removeEventListener(
      CONST.pigletEvents.routeChanged,
      this.updateActiveState,
    );
  }

  /**
   * @type {NavLinkVirtualMembers["attributeChangedCallback"]["Type"]}
   * @returns {NavLinkVirtualMembers["attributeChangedCallback"]["ReturnType"]}
   */
  attributeChangedCallback(name, oldValue, newValue) {
    if (name === "to" && oldValue !== newValue) {
      this.attrs[name] = newValue;
      this.updateActiveState();
    }
  }

  /** Refreshes the active state when `.pass()` changes `to`. */
  attrsPassed(changes) {
    if (changes.some((c) => /^to$/i.test(c.property))) this.updateActiveState();
  }

  /**
   * @type {NavLinkMembers["handleClick"]["Type"]}
   * @returns {NavLinkMembers["handleClick"]["ReturnType"]}
   */
  handleClick(event) {
    this.root.navigate(this.attrs.to);
  }

  /** Enter follows the link like in a native one, Space does the same. */
  handleKeydown(event) {
    // Keys pressed in something inside the link, such as an input, are not for the link
    if (event.target !== this) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    this.root.navigate(this.attrs.to);
  }

  /**
   * @type {NavLinkMembers["updateActiveState"]["Type"]}
   * @returns {NavLinkMembers["updateActiveState"]["ReturnType"]}
   */
  updateActiveState(event) {
    const route = event?.detail.route ?? this.root.__routeCandidate;
    if (route === this.attrs.to) {
      this.classList.add("active");
      this.setAttribute("aria-current", "page");
    } else {
      this.classList.remove("active");
      this.removeAttribute("aria-current");
    }
  }
}

export default NavLink;
