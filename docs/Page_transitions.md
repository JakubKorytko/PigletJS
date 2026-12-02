## Page transitions

<p id="top" style="position: absolute; top: -50px"></p>

PigletJS animates the swap between two pages. In a browser that supports the [View Transition API](https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API)
the swap runs inside a view transition. Other browsers get a fallback. Both can be styled with CSS, and you do not need any JavaScript for it.

**Note:** This CSS belongs to the root element of your application ([`Pig.html`](Structure#pig-html)), not to individual components.

### View Transition API :id=view-transition

Define the animations with CSS keyframes and apply them to the old and new page, passing `appContent` to the `::view-transition-old` and `::view-transition-new` pseudo-elements:

```css
@keyframes custom-transition-in {
  /* ... */
}

@keyframes custom-transition-out {
  /* ... */
}

::view-transition-old(appContent) {
  animation: custom-transition-out /* ... */;
}

::view-transition-new(appContent) {
  animation: custom-transition-in /* ... */;
}
```

The example app does the same with `move-out` and `move-in` in `src/public/styles/main.pig.css`, and reuses them for the [fallback](#fallback).

### Fallback :id=fallback

A browser without the View Transition API runs two steps: the old page animates out, the page is swapped, and the new page animates in.
By default each step is a short opacity and blur fade (100 ms).

To use your own animation, style the `page-transition-out` and `page-transition-in` parts of the application. PigletJS adds the part to the element that holds the page (the `app-content` part)
at the start of the step and waits until the CSS animation that your rules start has finished:

```css
@keyframes slide-out {
  to {
    transform: translateX(-2rem);
    opacity: 0;
  }
}

@keyframes slide-in {
  from {
    transform: translateX(2rem);
    opacity: 0;
  }
}

app-root::part(page-transition-out) {
  animation: slide-out 200ms ease-in both;
}

app-root::part(page-transition-in) {
  animation: slide-in 200ms ease-out both;
}
```

- If the rules start no animation, the built-in fade runs.
- Use `animation-fill-mode: both` (or `forwards`) for the out animation. Without it the old page shows again for a moment, until the swap.
- The wait ends when the animation ends, so an animation that never ends (`infinite`) blocks the navigation.
- The `page-transition-out` part stays until the in step starts. The `page-transition-in` part is removed when the in step ends.
- Browsers with the View Transition API do not use the fallback, so style both if you support both kinds of browsers.
