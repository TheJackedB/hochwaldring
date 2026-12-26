# Hochwaldring

3D-Rennsimulation im Browser (Three.js, kein Build-Schritt).

- `npm start` startet einen lokalen Server auf http://localhost:5173
- `npm test` prüft Fahrphysik, Strecke und KI ohne Browser
- `node test/keyboard.cjs` und `node test/browser.cjs <ordner>` testen im Browser (Playwright, Server muss laufen)

| Datei | Inhalt |
|---|---|
| `js/physics.js` | Fahrzeugdaten (`SPEC`), Reifen, Antrieb, Kollisionen |
| `js/track.js` | Streckenverlauf (`PTS`), Höhen, Ideallinie, Tempoprofil |
| `js/ai.js` | Gegner |
| `js/world.js`, `js/carmodel.js` | Landschaft und Automodell |
| `js/main.js` | Eingabe, Rennablauf, Kamera, HUD; Gegnertempo in `PACE` |
