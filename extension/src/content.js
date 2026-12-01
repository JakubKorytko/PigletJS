// noinspection JSUnresolvedReference

/** @type {import("./chrome.d.js").Chrome} */
const chromeExtension = globalThis.chrome;

window.addEventListener(
  "message",
  function (event) {
    if (event.source !== window || event.data?.source !== "PIGLET_INJECTED")
      return;

    const { type, payload } = event.data;

    chromeExtension.runtime.sendMessage({
      type,
      payload,
      source: "PIGLET_CONTENT",
    });
  },
  false,
);

chromeExtension.runtime.onMessage.addListener((msg) => {
  if (msg.source !== "PIGLET_BACKGROUND") return;

  if (msg.type === "INITIAL_REQUEST") {
    window.postMessage(
      {
        source: "PIGLET_CONTENT",
        type: "INITIAL_REQUEST",
      },
      "*",
    );
  }

  if (msg.type === "MODIFY_STATE") {
    window.postMessage(
      {
        source: "PIGLET_CONTENT",
        type: "MODIFY_STATE",
        payload: msg.payload,
      },
      "*",
    );
  }
});
