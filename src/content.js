"use strict";

(() => {
  const UPDATE_MS = 250;
  const NEGATIVE_TIME = /^\s*[-\u2212\u2013]\s*(\d+(?::\d{2}){1,3})\s*$/;
  const TOOLTIP_TIMES = ".ytp-tooltip-progress-bar-pill-time-stamp, .ytp-tooltip-text";
  const observed = new WeakSet();

  // "start" = Zeit seit Stream-Start, "live" = Abstand zum Live-Zeitpunkt
  let timeMode = "start";

  // Firefox trennt Add-on und Seite; die Player-API ist nur über wrappedJSObject erreichbar.
  const pageApi = (player) => player.wrappedJSObject || player;

  function format(totalSeconds) {
    const s = Math.max(0, Math.floor(totalSeconds));
    const pad = (n) => String(n).padStart(2, "0");
    const days = Math.floor(s / 86400);
    const hours = Math.floor(s / 3600) % 24;
    const minutes = Math.floor(s / 60) % 60;
    const tail = `${pad(minutes)}:${pad(s % 60)}`;
    if (days) return `${days}:${pad(hours)}:${tail}`;
    if (hours) return `${hours}:${tail}`;
    return `${minutes}:${pad(s % 60)}`;
  }

  const parse = (text) => {
    const units = [1, 60, 3600, 86400];
    return text.split(":").reverse().reduce((sum, part, i) => sum + Number(part) * units[i], 0);
  };

  // Sekunden seit Stream-Start: an der aktuellen Position und am Live-Zeitpunkt.
  function liveTimes(player) {
    const display = player.querySelector(".ytp-time-display");
    if (!display?.classList.contains("ytp-live") || player.classList.contains("ad-showing")) return null;
    try {
      const api = pageApi(player);
      const position = api.getCurrentTime();
      const liveEdge = api.getProgressState().seekableEnd;

      // Die Playerzeit zählt auch die Vorschau vor dem Start mit; der echte Start korrigiert das.
      let correction = 0;
      const start = Date.parse(
        api.getPlayerResponse()?.microformat?.playerMicroformatRenderer?.liveBroadcastDetails?.startTimestamp
      ) / 1000;
      const wallClock = api.getMediaReferenceTime?.();
      if (start > 0 && wallClock > start) correction = wallClock - start - position;

      if (!Number.isFinite(position)) return null;
      return { current: position + correction, live: liveEdge + correction };
    } catch {
      return null;
    }
  }

  function toggleMode() {
    timeMode = timeMode === "start" ? "live" : "start";
    tick();
    browser.storage.local.set({ timeMode });
  }

  function createLabel() {
    const label = document.createElement("span");
    label.className = "ytlz-time";
    label.tabIndex = 0;
    label.setAttribute("role", "button");
    // Der Player soll Klicks und Tasten auf der Zeit nicht selbst auswerten (Pause, Vollbild).
    for (const type of ["mousedown", "mouseup", "dblclick"]) {
      label.addEventListener(type, (event) => event.stopPropagation());
    }
    label.addEventListener("click", (event) => {
      event.stopPropagation();
      toggleMode();
    });
    label.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      event.stopPropagation();
      toggleMode();
    });
    return label;
  }

  function updateDisplay(player) {
    const wrapper = player.querySelector(".ytp-time-display .ytp-time-wrapper")
      || player.querySelector(".ytp-time-display");
    if (!wrapper) return;
    let label = wrapper.querySelector(".ytlz-time");
    if (!label) {
      label = createLabel();
      const badge = wrapper.querySelector(".ytp-live-badge");
      if (badge) badge.before(label);
      else wrapper.append(label);
    }
    const times = liveTimes(player);
    let text = "";
    if (times) text = timeMode === "start" ? format(times.current) : `-${format(times.live - times.current)}`;
    if (label.textContent !== text) label.textContent = text;
    const title = timeMode === "start"
      ? "Zeit seit Stream-Start (Klick: Zeit bis live)"
      : "Zeit bis live (Klick: Zeit seit Stream-Start)";
    if (label.title !== title) label.title = title;
  }

  function updateTooltip(player, tooltip) {
    if (timeMode === "live") return; // YouTube zeigt hier von sich aus den Abstand
    for (const element of tooltip.querySelectorAll(TOOLTIP_TIMES)) {
      const match = NEGATIVE_TIME.exec(element.textContent);
      if (!match) continue;
      const times = liveTimes(player);
      if (times && Number.isFinite(times.live)) {
        element.textContent = format(times.live - parse(match[1]));
      }
    }
  }

  function tick() {
    for (const player of document.querySelectorAll(".html5-video-player")) {
      updateDisplay(player);
      for (const tooltip of player.querySelectorAll(".ytp-tooltip")) {
        if (observed.has(tooltip)) continue;
        observed.add(tooltip);
        new MutationObserver(() => updateTooltip(player, tooltip))
          .observe(tooltip, { childList: true, characterData: true, subtree: true });
        updateTooltip(player, tooltip);
      }
    }
  }

  browser.storage.local.get({ timeMode }).then((stored) => {
    timeMode = stored.timeMode;
    tick();
  });
  browser.storage.onChanged.addListener((changes) => {
    if (changes.timeMode?.newValue) {
      timeMode = changes.timeMode.newValue;
      tick();
    }
  });

  setInterval(tick, UPDATE_MS);
  tick();
})();
