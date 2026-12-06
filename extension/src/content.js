// noinspection JSUnresolvedReference

/** @type {import("./chrome.d.js").Chrome} */
const chromeExtension = globalThis.chrome;

// The page can post anything, only what the injected script sends is relayed
const RELAYED_TYPES = new Set(["INITIAL_DATA", "STATE_UPDATE", "TREE_UPDATE"]);
const MAX_PAYLOAD_CHARS = 8_000_000;

const isRelayable = (data) => {
  if (data?.source !== "PIGLET_INJECTED" || !RELAYED_TYPES.has(data.type)) {
    return false;
  }
  try {
    return JSON.stringify(data.payload ?? null).length <= MAX_PAYLOAD_CHARS;
  } catch {
    return false;
  }
};

window.addEventListener(
  "message",
  function (event) {
    if (event.source !== window || !isRelayable(event.data)) return;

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
      window.location.origin,
    );
  }

  if (msg.type === "MODIFY_STATE") {
    window.postMessage(
      {
        source: "PIGLET_CONTENT",
        type: "MODIFY_STATE",
        payload: msg.payload,
      },
      window.location.origin,
    );
  }
});
