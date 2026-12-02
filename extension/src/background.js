// noinspection JSUnresolvedReference

/** @type {import("./chrome.d.js").Chrome} */
const chromeExtension = globalThis.chrome;

const ports = new Set();

// The tab has no content script (a page opened before the extension, or a browser page), there is nothing to ask
const ignoreMissingContentScript = () => {};

/** The panel names its port after the tab it inspects, a port with another name gets every tab. */
const portTabId = (port) => {
  const id = Number(port.name);
  return Number.isInteger(id) ? id : null;
};

const sendToPorts = (type, payload, tabId) => {
  ports.forEach((port) => {
    const portTab = portTabId(port);
    if (portTab !== null && tabId !== undefined && portTab !== tabId) return;
    port.postMessage({ type, payload, source: "PIGLET_BACKGROUND" });
  });
};

/** The inspected tab of the panel wins, the active tab is only a fallback. */
const withTarget = (port, fallbackId, send) => {
  const tabId = portTabId(port) ?? fallbackId;
  if (tabId !== null && tabId !== undefined) return send(tabId);
  chromeExtension.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0]?.id !== undefined) send(tabs[0].id);
  });
};

chromeExtension.runtime.onConnect.addListener((port) => {
  ports.add(port);
  port.onMessage.addListener((msg) => {
    if (msg.type === "INITIAL_REQUEST") {
      withTarget(port, msg.payload, (tabId) => {
        chromeExtension.tabs
          .sendMessage(tabId, {
            type: "INITIAL_REQUEST",
            source: "PIGLET_BACKGROUND",
          })
          .catch(ignoreMissingContentScript);
      });
    }

    if (msg.type === "MODIFY_STATE" && msg.payload) {
      withTarget(port, msg.tabId, (tabId) => {
        chromeExtension.tabs
          .sendMessage(tabId, {
            type: "MODIFY_STATE",
            source: "PIGLET_BACKGROUND",
            payload: msg.payload,
          })
          .catch(ignoreMissingContentScript);
      });
    }
  });

  port.onDisconnect.addListener(() => ports.delete(port));
});

chromeExtension.runtime.onMessage.addListener(
  (message, sender, sendResponse) => {
    try {
      const { type, payload, source } = message;

      if (source === "PIGLET_CONTENT") {
        sendToPorts(type, payload, sender.tab?.id);
        sendResponse({ status: "OK", source: "PIGLET_BACKGROUND" });
      } else {
        console.warn("Unknown message type received:", message.type);
        sendResponse({
          status: "BAD_REQUEST",
          error: "Unknown message type",
          source: "PIGLET_BACKGROUND",
        });
      }
    } catch (error) {
      console.error("Error handling message:", error);
      sendResponse({ status: "BAD_REQUEST", error: error.message });
    }

    return true;
  },
);
