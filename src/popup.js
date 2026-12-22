"use strict";

const DEFAULTS = { black: true, idle: true, shift: true, idleSeconds: 30, focusOnly: false, fade: false, fadeIn: false };

browser.storage.local.get(DEFAULTS).then((settings) => {
  for (const key of Object.keys(DEFAULTS)) {
    const input = document.getElementById(key);
    const isCheckbox = input.type === "checkbox";
    if (isCheckbox) input.checked = settings[key];
    else input.value = String(settings[key]);
    input.addEventListener("change", () =>
      browser.storage.local.set({ [key]: isCheckbox ? input.checked : Number(input.value) }));
  }
});
