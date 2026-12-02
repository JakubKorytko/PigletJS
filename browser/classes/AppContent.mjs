/** @import { AppContentInterface, AppContentMembers } from "@jsdocs/browser/classes/KinderGartenInterface.d"; */
import ReactiveDummyComponent from "@Piglet/browser/classes/ReactiveDummyComponent";

const transitionParts = {
  in: "page-transition-in",
  out: "page-transition-out",
};

/** @implements {AppContentInterface} */
class AppContent extends ReactiveDummyComponent {
  #transitionStep = 0;

  /** @type {Animation | undefined} */
  #builtinFade;

  constructor() {
    super();
  }

  /**
   * Adds a `page-transition-in` or `page-transition-out` part to this element. A CSS animation the app starts
   * through `::part()` is awaited. Without one, the built-in fade runs.
   * @type {AppContentMembers["runPageTransition"]["Type"]}
   * @returns {AppContentMembers["runPageTransition"]["ReturnType"]}
   */
  async runPageTransition(inOrOut = "in", duration = 100) {
    const isIn = inOrOut === "in";
    const step = ++this.#transitionStep;

    // A held built-in fade would override the CSS animations of the app.
    this.#builtinFade?.cancel();
    this.part.remove(transitionParts.in, transitionParts.out);
    const running = new Set(this.getAnimations());
    this.part.add(isIn ? transitionParts.in : transitionParts.out);

    const appAnimations = this.getAnimations().filter(
      (animation) =>
        animation instanceof CSSAnimation && !running.has(animation),
    );

    try {
      if (appAnimations.length) {
        await Promise.all(
          appAnimations.map((animation) => animation.finished.catch(() => {})),
        );
        return;
      }

      const animationFrames = [
        { opacity: "0", filter: "blur(5rem)" },
        { opacity: "1", filter: "blur(0)" },
      ];

      const animationOptions = {
        easing: "ease-in-out",
        duration,
        fill: "forwards",
      };

      const fade = this.animate(
        isIn ? animationFrames : animationFrames.reverse(),
        animationOptions,
      );
      this.#builtinFade = fade;

      // A newer step cancels this fade, which rejects `finished`.
      await fade.finished.catch(() => {});
    } finally {
      if (isIn && step === this.#transitionStep) {
        this.part.remove(transitionParts.in);
      }
    }
  }

  connectedCallback() {
    super.connectedCallback();
  }
}

export default AppContent;
