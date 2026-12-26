const { updatePigsCounter, pigs } = $attrs;

$onBeforeUpdate(() => {
  this.clearListeners();
});

for (const pig of pigs) {
  const pigElement = $element(`#${pig}`);
  pigElement.on("click", () => {
    pigElement.animate({ translate: ["0", "0 -14px", "0"] }, 250);
    updatePigsCounter(pig);
  });
}
