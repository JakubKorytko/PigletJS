## Custom transition view animations

<p id="top" style="position: absolute; top: -50px"></p>

PigletJS supports custom transition animations for views using [View Transition API](https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API) with a fallback for browsers that do not support it.
This (aside from looking cool) allows you to create smooth transitions between different views in your application, enhancing the user experience.

However, currently the fallback is hardcoded to a simple fade-in and fade-out effect, which is not very customizable.

When it comes to browsers that support the View Transition API, you can define your own animations using CSS keyframes and apply them to the old and new views during the transition
passing `appContent` as a parameter to the `::view-transition-old` and `::view-transition-new` pseudo-elements:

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

**Note:** This CSS should be added to the root element of your application ([`Pig.html`](Structure#pig-html)), not to individual components.

While this works it is not very flexible, as you have to define the animations in a pretty ugly way, and you cannot change the fallback animation for browsers that do not support the View Transition API.

## NPM & Chrome Web Store

The only way to install PigletJS right now is to clone the repository and build it yourself.
Same goes for the browser extension - you have to build it yourself and load it as an unpacked extension in your browser.
In the future, PigletJS will be available on NPM and Chrome Web Store, making it easier to install and use.
