# Hochwaldring

3D-Rennsimulation im Browser (Three.js, kein Build-Schritt).

- `npm start` startet einen lokalen Server auf http://localhost:5173
- `npm test` prüft Fahrphysik, Fahrstabilität, alle Strecken, Karriere und KI ohne Browser
- `node test/keyboard.cjs` und `node test/browser.cjs <ordner>` testen im Browser (Playwright, Server muss laufen)
- `node test/features.cjs <ordner>` prüft Startplätze, Umsehen und Rückspiegel im Browser
- `node test/hud.cjs <ordner>` prüft den Regler für die Anzeigengröße
- `node test/mixer.cjs <ordner>` prüft die Tonregler, das Speichern und die Wirkung je Geräuschgruppe
- `node test/audio.cjs [ordner]` misst Pegel und Übersteuerung je Wetter und legt auf Wunsch WAV-Dateien ab
- `node test/ultra.cjs` prüft die Grafikstufe „Ultra“: Texturen, Shader, Wechsel der Stufen
- `node test/cars.cjs` prüft Autoauswahl, Wertetabelle, Flammen und Knalle
- `node test/career.cjs [ordner]` prüft Streckenwechsel, Verdienst, Kauf, Upgrades, Lachgas und Meisterschaft im Browser
- `node test/navi.cjs` prüft Navi, Ideallinie, Ansagen und die Scheinwerfer in der Cockpit-Sicht
- `node test/world.cjs [fahrt|rennen|wechsel|stadt|werkstatt]` prüft die offene Welt: Navi-Fahrt, Nachladen, Sprünge, Hindernisse, Verkehr, Rennen, Rückkehr, Stadtleben, Werkstätten, Blinker, Sichtweite
- `node test/fps.cjs` prüft FPS-Anzeige und automatische Anpassung an die Bildrate
- `?bench=1` in der Adresse startet den Messmodus (js/bench.js): feste Kamerafahrt auf dem Hochwaldring und in der Stadt, ohne automatische Anpassung; `&gfx=0..3` wählt die Stufe, `&ort=hochwald|stadt` nur einen Ort. Zählt nur auf echter Grafikkarte
- `node test/bench.cjs` prüft, dass der Messmodus durchläuft und bei jedem Lauf dasselbe zeichnet
- `node test/update.cjs` prüft, dass Besucher mit altem Browser-Cache die neue Version bekommen
- `node test/load.cjs [andere Fassung]` misst die Ladezeit und prüft, dass Losfahren nicht stockt
- Nach einem Update von three.js: `node tools/vendor.mjs` (der Browser lädt `vendor/three.min.js`)
- Nach jeder Änderung an `js/` oder `index.html`: `npm run version-stamp`, sonst mischen Browser alte und neue Dateien (`npm test` prüft das)

## Online-Rennen

Bis zu 6 Fahrer über WebRTC. Der Gastgeber teilt Code oder Link, jeder rechnet sein eigenes Auto, der Gastgeber die KI.
In der offenen Welt fahren alle gemeinsam frei (Ampeln laufen gleich, Verkehr und Fußgänger rechnet jeder für sich); Rennen starten dort für alle zusammen.
Den Verbindungsaufbau vermittelt der öffentliche PeerJS-Server; die Spieler sehen technisch gegenseitig ihre IP-Adresse.
Das Spiel muss dafür auf einer normalen Webseite liegen (z. B. GitHub Pages: Settings → Pages → Branch `main`, Ordner `/`).
Test: `node test/online.cjs [ordner] [abbruch|strecke|welt]` (Anleitung im Dateikopf).

| Datei | Inhalt |
|---|---|
| `js/physics.js` | Fahrzeugdaten (`SPEC`), Reifen, Antrieb, Kollisionen |
| `js/tracks.js` | Die vier Strecken: Verlauf, Höhen, Landschaft, Sonnenstand. Ein Wechsel lädt die Seite neu |
| `js/map.js` | Offene Welt „Hochland“: Straßennetz, Gelände, Häuser, Wald, Wegsuche (läuft auch ohne Browser) |
| `js/open.js` | Zeichnet die offene Welt stückweise rund ums Auto (`stream`) |
| `js/shops.js` | Racing-Center, Tuner und Lackierwerkstatt in Neustadt (Orte in `SITES`, `js/map.js`; Menüs in `js/main.js`) |
| `js/city.js`, `js/facade.js` | Häuser der Stadt und Dörfer: Bauarten, Gesimse, Balkone, Dächer, Straßenmöbel; Fassaden und Schaufenster im Shader |
| `js/street.js` | Straßenraum der Stadt: Quergefälle, Bordsteine, Gehwegpflaster, Gullis, Schachtdeckel; `deck()` ist die Höhe, auf der Autos und Menschen stehen |
| `js/signals.js`, `js/people.js` | Ampeln mit Zebrastreifen; Fußgänger und Cafégäste, die bei Grün queren und Autos ausweichen |
| `js/roam.js`, `js/traffic.js` | Freie Fahrt: Fahren im Gelände, Blitzer, Sprünge, Tafeln, Orte, Rennen, Karte; Verkehr |
| `js/themes.js` | Gelände und Bauten je Landschaft: Tafelberge, Küste, Stadt bei Nacht |
| `js/career.js`, `js/garage.js` | Karriere: Geld, Level, Preise, Upgrades, Aufgaben, Meisterschaft; Anzeige im Menü |
| `js/measure.js` | Misst Fahrwerte, für Wertetabelle und Upgrades |
| `js/track.js` | Bau der Strecke, Höhen, Ideallinie, Tempoprofil |
| `js/ai.js` | Gegner |
| `js/net.js` | Online-Verbindung, Lobby, Weiterleitung |
| `js/world.js` | Gelände, Berge, See, Strecke, Aufstellung der Bauten |
| `js/ultra.js` | Nachbearbeitung der Stufe „Ultra“ (Umgebungsverdeckung, Leuchten, Sonnenstrahlen, Farben, Kamera-Bewegungsunschärfe, Hitzeflimmern) |
| `js/smoke.js`, `js/waves.js` | Nur „Ultra“: weicher Reifenrauch in halber Auflösung; Wellen der Reifen in Pfützen |
| `js/ultrafx.js` | Lichter, Funken, Fehlzündungen, glühende Bremsen, Laub |
| `js/pbr.js` | Zehn Oberflächen aus je einer Höhenkarte: Farbe, Relief, Rauheit, Verdeckung; Helligkeiten in `ALBEDO` |
| `js/air.js` | Himmel und Dunst nach Rayleigh, Mie und Ozon (`HAZE` = Dunstdichte) |
| `js/light.js` | Sonnenstand `SUN`, Belichtung `EXPOSURE`, drei Schattenstufen, Bergschatten, Licht je Wetter |
| `js/props.js` | Tribüne, Boxen, Brücken, Masten, Felsen |
| `js/models.js`, `models/`, `textures/` | Fertige Felsen, Stadtmöbel, Menschen und Fototexturen; Quellen und Lizenzen in [textures/README.md](textures/README.md) |
| `js/plants.js` | Bäume und Gras, nah als Modell, fern als Bild |
| `js/cars.js`, `js/carstats.js` | Fahrwerte der fünf Autos, gemessene Statistik (nach Änderungen `node tools/carstats.mjs`) |
| `js/bodies.js`, `js/carshape.js` | Maße der Straßenautos und die Rechenregel, die daraus Flächen macht |
| `js/aventador.js`, `models/aventador.bin` | Geheimes Auto, lädt nur bei Bedarf. Modell „Lamborghini Aventador (For games)“ von shadewar (Shadman Tajwar), [blendswap.com/blend/16710](https://blendswap.com/blend/16710), [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/), umgewandelt und mit eigenen Materialien versehen |
| `js/detail.js`, `js/parts.js`, `js/burger.js`, `js/carmodel.js` | Detailmodelle für nahe Autos, gemeinsame Bauteile, Burgermobil, einfaches Modell für ferne Autos und Spiegelungen |
| `js/weather.js` | Wetter, Grip (`WEATHER`), Pfützenkarte |
| `js/gfx.js` | Boden- und Bauteilshader, Nässe- und Schnee-Shader, Spiegelungen, Niederschlag |
| `js/engine.js`, `js/flames.js` | Motorklang je Auto, Auspuffflammen und wann es knallt |
| `js/fast.js` | Schnellere, bitgleiche Fassungen von three.js-Funktionen für den Weltbau |
| `js/audio.js` | Motor, Reifen, Regen, Schneewind; alles berechnet, keine Tondateien |
| `js/mixer.js` | Tonregler in Menü und Pause, Geräuschgruppen (`GROUPS`) |
| `js/navi.js` | Navi: Kurvenerkennung, Karte in Fahrtrichtung, Ideallinie, Sprachansage |
| `js/rearview.js` | Rückspiegel |
| `js/speedfx.js` | Radiale Bewegungsunschärfe |
| `js/bench.js` | Messmodus `?bench=1` |
| `js/main.js` | Eingabe, Rennablauf, Kamera, HUD; Gegnertempo in `PACE` |
