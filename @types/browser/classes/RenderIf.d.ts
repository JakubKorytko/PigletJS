import type ReactiveDummyComponent from "./ReactiveDummyComponent.d.js";

/** Interface for the RenderIf component */
declare class RenderIf extends ReactiveDummyComponent {
  /** The attributes the component reacts to */
  static get observedAttributes(): string[];

  /** The condition of the component */
  _condition: boolean | undefined;

  /** Is the condition negated */
  _negated: boolean;

  /** The condition property split into parts */
  _parts: string[];

  /** The document fragment containing the rendered content */
  _contentFragment: DocumentFragment | null;

  /** Is the fragment in the DOM */
  _contentMounted: boolean;

  /** Moves the children to the fragment */
  _moveChildrenToFragment(): void;

  /** Updates the condition from the attribute */
  _updateFromAttribute(): void;

  /** Updates the condition */
  _updateCondition(value: unknown): void;

  /** Updates the visibility */
  updateVisibility(): void;

  attributeChangedCallback(
    name?: string,
    oldValue?: string | null,
    newValue?: string,
  ): void;

  _mount(reason?: unknown): Promise<boolean[]>;
  _update(value: unknown): void;
  _refUpdate(value: unknown): void;
}

export default RenderIf;
