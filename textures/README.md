# Fertige Modelle und Texturen: Quellen und Lizenzen

Alles hier und in `models/` ist CC0 (gemeinfrei, keine Namensnennung nötig), außer `models/aventador.bin` (CC-BY 4.0, siehe README im Hauptordner).

| Dateien | Quelle | Umgewandelt mit |
| --- | --- | --- |
| `rock`, `grass`, `forest`, `shore`, `concrete`, `wood`, `bark` (`_c`, `_n`, `_h`) | [Poly Haven](https://polyhaven.com/license), CC0: rock_face_03, leafy_grass, forest_leaves_02, ganges_river_pebbles, concrete_layers_02, weathered_brown_planks, bark_brown_02 | `tools/surfaces.py` |
| `spruce`, `beech`, `birch` | Poly Haven, CC0: Zweige und Blätter aus fir_tree_01, island_tree_01, searsia_lucida | `tools/foliage.py` |
| `models/rocks.bin` | Poly Haven, CC0: boulder_01, namaqualand_boulder_02, namaqualand_boulder_05, rock_face_02, rock_07 | `tools/models.py` |
| `models/street.bin`, `street_c`, `street_m` | Poly Haven, CC0: fire_hydrant, metal_trash_can, utility_box_02, painted_wooden_bench, trashbag, outdoor_table_chair_set_01 | `tools/models.py` |
| `models/people.bin`, `person0` bis `person7` | [MakeHuman](http://www.makehumancommunity.org), CC0: Data Collection AB, Joel Palmius, Jonas Hauquier. Kleidung und Haare auch aus den Community-Paketen suits01, dress01, hair01 (CC0) von Margaret Toigo, Elvaerwyn, culturalibre, RehmanPolanski, aethelraed, mindfront, wdg. Daten aus dem npm-Paket `ara3d-data` 1.4.0; die Bewegungsdaten darin werden nicht benutzt | `tools/people.py` |

Schnee, Asphalt und blankes Metall rechnet weiterhin `js/pbr.js`. Fehlt eine Datei, bleibt die gerechnete Fassung stehen.

## Automodelle (models/m2.bin, m4.bin, c63.bin, gt3.bin, supra.bin, gtr.bin)
Alle CC BY 4.0, von Sketchfab, verkleinert, neu eingefärbt und umgewandelt mit `tools/cars.py`:
- „BMW M2“ von Manuel Contento: https://sketchfab.com/3d-models/bmw-m2-394feedd0a0742c595917c7b0f6edcad
- „BMW M4 G82 Coupe ( Free + High-Detail )“ von Sloftm_Carz: https://sketchfab.com/3d-models/bmw-m4-g82-coupe-free-high-detail-8704e302e4214c849bc607edb294be8a
- „Mercedes C63 S AMG Coupe 2019“ von Nieve5677: https://sketchfab.com/3d-models/mercedes-c63-s-amg-coupe-2019-524d8a551bcd4352b390fd287d861b8b
- „Porsche 911 Gt3 Rs“ von musiss: https://sketchfab.com/3d-models/porsche-911-gt3-rs-73a595bff7d5498fa1891c4a78787d26
- „Toyota Supra“ von Ai 3D Designs: https://sketchfab.com/3d-models/toyota-supra-061b36cc2d8c42d6b8e55c2b4ebf1978
- „nissan_gt-r35_rocket_bunny“ von Harlan9962: https://sketchfab.com/3d-models/nissan-gt-r35-rocket-bunny-3e27164c455646ec8c2ed8039963661c
