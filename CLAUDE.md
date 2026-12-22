# YouTube Live-Zeit und Burn-in-Schutz

Firefox-Add-on (Manifest V2, ab Firefox 140), reines JavaScript/CSS ohne Build-Schritt. Antworten und UI-Texte auf Deutsch.

## Befehle
- `npm install` einmalig
- `npm start`: Firefox mit geladenem Add-on starten (lädt bei Änderungen neu)
- `npm run lint`: Mozillas Prüfung. Eine Warnung zu Firefox for Android ist bekannt und harmlos.
- `npm run build`: unsigniertes Paket in `dist/<version>/` (nur für den Upload von Hand nötig)
- `npm run sign`: bei Mozilla signieren lassen und Probelauf
- `npm run release`: signierte Fassung veröffentlichen

## Veröffentlichen
Aufbau wie in `F:\Dev\ArcadiaArmory`: `package.py`, `release.py`, `updates.json`. Braucht Python, Node.js und `gh`.

1. `version` in `src/manifest.json` erhöhen. Jede Version lässt sich nur einmal einreichen.
2. `npm run sign`: Lint, dann Signatur als „unlisted“ über die AMO-API. Zugangsdaten stehen in den Benutzer-Variablen `WEB_EXT_API_KEY` und `WEB_EXT_API_SECRET`.
3. Committen und pushen. `release.py` bricht sonst ab, weil der Release-Tag auf den Stand bei GitHub zeigt.
4. `npm run release`: GitHub-Release anlegen, `updates.json` committen und pushen.

Firefox findet Updates über `update_url` im Manifest → `updates.json` auf GitHub → Release-Datei. Das Repo `Moonmancer/youtube-live-zeit` muss dafür öffentlich sein und den Branch `main` haben. Die Add-on-Id darf sich nach der ersten Signatur nicht mehr ändern.

## Dateien in `src/`
- `content.js` / `content.css`: Zeitanzeige im Player und Tooltip der Zeitleiste
- `burnin.js` / `burnin.css`: echtes Schwarz, Ruhemodus, Pixel-Shift; Start bei `document_start`
- `popup.html` / `popup.js`: Einstellungen in `browser.storage.local`

`DEFAULTS` steht in `burnin.js` und `popup.js` und muss in beiden gleich sein. `timeMode` wird nur in `content.js` verwendet.

## Zeitanzeige
- YouTube zeigt bei Livestreams im Player nur „Live“; die Minuszeit steht im Tooltip (`.ytp-tooltip-progress-bar-pill-time-stamp`).
- Eigenes Element `.ytlz-time` vor `.ytp-live-badge`. Klick schaltet zwischen Zeit seit Start und Zeit bis live um (`timeMode`: `start` / `live`).
- Die Player-API von `#movie_player` ist im Add-on nur über `wrappedJSObject` erreichbar.
- `getCurrentTime()` zählt die Vorschau vor dem Start mit (bei Sky News 14 Minuten). Deshalb: `getMediaReferenceTime()` minus `liveBroadcastDetails.startTimestamp`; ohne diese Werte wird `getCurrentTime()` genutzt.
- `.ytp-live` an `.ytp-time-display` fehlt während Werbung.

## Burn-in-Schutz
- Klassen am `<html>`: `ytlz-black`, `ytlz-shift`, `ytlz-idle`, `ytlz-fading` (Ausblenden läuft), `ytlz-waking` (Wiedereinblenden läuft), `ytlz-still` (kein Video läuft).
- Pixel-Shift nur nach links: nach rechts entsteht ein waagerechter Scrollbalken. Nicht auf `ytd-app` anwenden, sonst brechen fixierte Elemente.
- Ambient-Leuchten: `#cinematics-container` und `#cinematics-full-bleed-container`.
- Der Live-Chat ist ein eigener Frame und meldet Aktivität per `ytlz-activity` an die Hauptseite. Er wird im Ruhemodus nur gedimmt.
- `focusOnly`: Eingaben ohne Fokus beenden den Ruhemodus nicht.
- `fade`: Abdunkeln beginnt 300 ms nach der letzten Eingabe und endet mit Ablauf von `idleSeconds`.
- `fadeIn` (Standard aus): Nach einer Eingabe wird so lange wieder eingeblendet, wie das Ausblenden dauert (1,5 s, mit `fade` fast `idleSeconds`). Solange beginnt kein neuer Ruhemodus.

## Stand (1.4.2)
Geprüft in einem Chromium-Browser: Zeitanzeige, Tooltip, Schwarz und Ambient-Leuchten auf echten YouTube-Seiten; Umschalten, Ruhemodus, Fokus-Option, Aus- und Wiedereinblenden und Popup auf Testseiten.

Noch offen:
- Test in Firefox durch Claude steht aus, vor allem `wrappedJSObject`
- gedimmter Live-Chat und Kinomodus
- echter Fensterwechsel mit `focusOnly`
- Idee: Player-Leiste im Ruhemodus ausblenden, wenn die Maus ohne Fokus über dem Video liegt
