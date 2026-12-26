# Hochwaldring

3D-Rennsimulation im Browser (Three.js, kein Build-Schritt).

- `npm start` startet einen lokalen Server auf http://localhost:5173
- `npm test` prüft Fahrphysik, Fahrstabilität, Strecke und KI ohne Browser
- `node test/keyboard.cjs` und `node test/browser.cjs <ordner>` testen im Browser (Playwright, Server muss laufen)
- `node test/features.cjs <ordner>` prüft Startplätze, Umsehen und Rückspiegel im Browser
- `node test/hud.cjs <ordner>` prüft den Regler für die Anzeigengröße
- `node test/audio.cjs [ordner]` misst Pegel und Übersteuerung je Wetter und legt auf Wunsch WAV-Dateien ab
- `node test/ultra.cjs` prüft die Grafikstufe „Ultra“: Texturen, Shader, Wechsel der Stufen
- `node test/fps.cjs` prüft FPS-Anzeige und automatische Anpassung an die Bildrate
- `node test/update.cjs` prüft, dass Besucher mit altem Browser-Cache die neue Version bekommen
- Nach jeder Änderung an `js/` oder `index.html`: `npm run version-stamp`, sonst mischen Browser alte und neue Dateien (`npm test` prüft das)

## Online-Rennen

Bis zu 6 Fahrer über WebRTC. Der Gastgeber teilt Code oder Link, jeder rechnet sein eigenes Auto, der Gastgeber die KI.
Den Verbindungsaufbau vermittelt der öffentliche PeerJS-Server; die Spieler sehen technisch gegenseitig ihre IP-Adresse.
Das Spiel muss dafür auf einer normalen Webseite liegen (z. B. GitHub Pages: Settings → Pages → Branch `main`, Ordner `/`).
Test: `node test/online.cjs` (Anleitung im Dateikopf).

| Datei | Inhalt |
|---|---|
| `js/physics.js` | Fahrzeugdaten (`SPEC`), Reifen, Antrieb, Kollisionen |
| `js/track.js` | Streckenverlauf (`PTS`), Höhen, Ideallinie, Tempoprofil |
| `js/ai.js` | Gegner |
| `js/net.js` | Online-Verbindung, Lobby, Weiterleitung |
| `js/world.js` | Landschaft, Strecke, Bauten, Licht je Wetter |
| `js/ultra.js` | Nachbearbeitung der Stufe „Ultra“ (Umgebungsverdeckung, Leuchten, Sonnenstrahlen, Farben) |
| `js/ultrafx.js` | Lichter, Funken, Fehlzündungen, glühende Bremsen, Laub |
| `js/photo.js`, `textures/` | Fototexturen (CC0, Quellen in `textures/LICENSE.md`) |
| `js/plants.js` | Bäume und Gras, nah als Modell, fern als Bild |
| `js/carshape.js` | Form des BMW M2 |
| `js/m2.js`, `js/carmodel.js` | Detailmodell für nahe Autos, einfaches Modell für ferne Autos und Spiegelungen |
| `js/weather.js` | Wetter, Grip (`WEATHER`), Pfützenkarte |
| `js/gfx.js` | Texturen, Nässe- und Schnee-Shader, Spiegelungen, Niederschlag |
| `js/audio.js` | Motor, Reifen, Regen, Schneewind; alles berechnet, keine Tondateien |
| `js/rearview.js` | Rückspiegel |
| `js/speedfx.js` | Radiale Bewegungsunschärfe |
| `js/main.js` | Eingabe, Rennablauf, Kamera, HUD; Gegnertempo in `PACE` |
