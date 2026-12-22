"use strict";

(() => {
  const DEFAULTS = { black: true, idle: true, shift: true, idleSeconds: 30, focusOnly: false, fade: false, fadeIn: false };
  const ACTIVITY = ["mousemove", "mousedown", "keydown", "wheel", "touchstart"];
  const root = document.documentElement;

  // Im Live-Chat (eigener Frame) zählt Aktivität für die ganze Seite.
  if (window !== window.top) {
    const report = () => {
      try { window.top.document.dispatchEvent(new Event("ytlz-activity")); } catch { /* fremde Seite */ }
    };
    for (const type of ACTIVITY) window.addEventListener(type, report, { capture: true, passive: true });
  }

  const settings = { ...DEFAULTS };
  const SHIFT_MS = 60_000;
  const FADE_DELAY_MS = 300;
  // Nur nach links: nach rechts entstünde ein waagerechter Scrollbalken.
  const SHIFT_PATH = [[-4, 0], [-2, 1], [0, 2], [-1, 4], [-4, 3], [-6, 4], [-8, 2], [-7, 0], [-8, -2], [-5, -3], [-2, -4], [0, -1]];
  let lastActivity = Date.now();
  let idleSince = 0;
  let wakeUntil = 0; // Ende des Wiedereinblendens

  // Dauer des Ausblendens; das Wiedereinblenden dauert genauso lang.
  const fadeMs = () => (settings.fade ? settings.idleSeconds * 1000 - FADE_DELAY_MS : 1500);

  function apply() {
    root.classList.toggle("ytlz-black", settings.black);
    root.classList.toggle("ytlz-shift", settings.shift && window === window.top);
    updateIdle();
  }

  function updateIdle() {
    const waitMs = settings.idleSeconds * 1000;
    const now = Date.now();
    if (!settings.fadeIn) wakeUntil = 0;
    // Die Wartezeit beginnt erst, wenn alles wieder eingeblendet ist.
    const quietMs = now - Math.max(lastActivity, wakeUntil);
    // Beim langsamen Ausblenden startet der Ruhemodus fast sofort und wird bis zum Ende der Wartezeit dunkler.
    const idle = settings.idle && window === window.top
      && quietMs >= (settings.fade ? FADE_DELAY_MS : waitMs);
    root.style.setProperty("--ytlz-fade", `${fadeMs()}ms`);
    if (idle && !root.classList.contains("ytlz-idle")) idleSince = now;
    root.classList.toggle("ytlz-waking", now < wakeUntil);
    root.classList.toggle("ytlz-fading", idle && quietMs < waitMs);
    root.classList.toggle("ytlz-idle", idle);
    // Läuft kein Video, ist das ganze Bild statisch und wird stark abgedunkelt.
    const playing = idle && [...document.querySelectorAll("video")].some((v) => !v.paused && !v.ended);
    root.classList.toggle("ytlz-still", idle && !playing);
  }

  function onActivity() {
    // hasFocus() ist auch wahr, wenn der Fokus im Live-Chat-Frame liegt.
    if (settings.focusOnly && !document.hasFocus()) return;
    lastActivity = Date.now();
    if (!root.classList.contains("ytlz-idle")) return;
    // War erst teilweise ausgeblendet, geht es entsprechend schneller zurück (das macht CSS von selbst).
    if (settings.fadeIn) wakeUntil = lastActivity + Math.min(fadeMs(), lastActivity - idleSince);
    updateIdle();
  }

  function shift() {
    const [x, y] = SHIFT_PATH[Math.floor(Date.now() / SHIFT_MS) % SHIFT_PATH.length];
    root.style.setProperty("--ytlz-x", `${x}px`);
    root.style.setProperty("--ytlz-y", `${y}px`);
  }

  for (const type of ACTIVITY) window.addEventListener(type, onActivity, { capture: true, passive: true });
  document.addEventListener("ytlz-activity", onActivity);
  window.addEventListener("focus", onActivity); // Tab oder Fenster wird aktiv

  apply();
  shift();
  setInterval(updateIdle, 200);
  setInterval(shift, 5000);

  browser.storage.local.get(DEFAULTS).then((stored) => {
    Object.assign(settings, stored);
    apply();
  });
  browser.storage.onChanged.addListener((changes) => {
    for (const [key, { newValue }] of Object.entries(changes)) {
      if (key in DEFAULTS) settings[key] = newValue ?? DEFAULTS[key];
    }
    apply();
  });
})();
