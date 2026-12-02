// noinspection JSUnresolvedReference

import { updateDOM, attachMutationObserver } from "./src/helpers.mjs";

/** @type {import("./src/chrome.d.js").Chrome} */
const chromeExtension = globalThis.chrome;

let port;

document.addEventListener("DOMContentLoaded", () => {
  if (!port) port = chromeExtension.runtime.connect();

  attachMutationObserver(document.getElementById("state"));

  document.querySelectorAll(".tab").forEach((tab) =>
    tab.addEventListener("click", () => {
      document
        .querySelectorAll(".tab")
        .forEach((t) => t.classList.remove("active"));
      document
        .querySelectorAll(".panel")
        .forEach((p) => p.classList.remove("active"));

      tab.classList.add("active");
      if (tab instanceof HTMLButtonElement) {
        document.getElementById(tab.dataset.panel).classList.add("active");
      }
    }),
  );

  port.postMessage({
    type: "INITIAL_REQUEST",
    source: "PIGLET_PANEL",
    payload: chromeExtension.devtools?.inspectedWindow?.tabId,
  });

  port.onMessage.addListener((msg) => {
    if (msg.source === "PIGLET_BACKGROUND") {
      updateDOM(msg.type, msg.payload, port);
    }
  });

  // The first data renders both panels and removes their loaders, so a loader left after 6s means no data came
  setTimeout(() => {
    const loaders = document.querySelectorAll(".loader");
    const warning = document.querySelector("#warning");
    if (loaders.length === 0) return;

    loaders.forEach((el) => {
      if (el instanceof HTMLElement) el.style.display = "none";
    });

    if (warning && warning instanceof HTMLElement) {
      warning.style.display = "block";
    }
  }, 6000);
});
