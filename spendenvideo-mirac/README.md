# Spendenvideo „Miraç Kandili, Gönül Sofraları“ (Tschad)

Hochformat 1080×1920, 30 Bilder pro Sekunde, türkisch. Zwei Fassungen: `lang` (46 s) und `kurz` (24 s).
Miraç Kandili: Montag, 4. Januar 2027.

## Idee

Am Anfang ist an der Sofra ein Platz freigehalten („Bu sofrada bir yer ayırdık“). Salz, Brot und Licht decken ihn
Schritt für Schritt. Am Ende heißt es „O yer sizin“, dann folgt der Spendenaufruf.
Bewusst nicht „bir yer boş“: Ein leerer Platz am Tisch klingt im Türkischen nach einem Verstorbenen.

Die Sofra ist eine 3D-Animation und als „Temsilî 3D görüntü“ gekennzeichnet. Es werden keine Menschen erfunden.
Echte Menschen kommen nur aus echten Aufnahmen.

## Stand

- Kontakt läuft direkt über Cihat Göçer: Telefon, WhatsApp-Nachricht, SMS. Kein Link, kein Projektcode, kein Betrag.
- Keine künstliche Sprecherstimme. Als Stimme kommt nur Originalton aus vorhandenen Clips in Frage.
- Noch einzubauen: echte Aufnahmen aus dem Ordner `Video2`, darunter der Clip mit dem Dank für die Spenden an die Waisenkinder.

## Dateien

| Datei | Inhalt |
|---|---|
| `cut.json` | Schnittliste mit allen Texten (TR, dazu deutsche Übersetzung) |
| `details.json` | Kontaktkarte am Schluss |
| `scene/` | 3D-Szene (three.js) |
| `tools/render3d.mjs` | rendert eine Einstellung |
| `tools/compose.py` | Schnitt, Text, Ton, Export |
| `fonts/` | Fraunces und Figtree (SIL Open Font License) |

## Neu bauen

```
npm install
mkdir -p shots
for s in "top 4.6" "rows 5.1" "glide 5.1" "place 4.2" "lamps 4.2" "salt 3.5" "bite 3.5" "dua 4.1" "yours 5.3" "night 12.2"; do
  set -- $s; node tools/render3d.mjs $1 $2 shots/$1.mp4
done
python3 tools/compose.py film lang
python3 tools/compose.py film kurz
```

Texte oder Spendendaten geändert: nur `compose.py` neu starten, die 3D-Einstellungen bleiben.

Echte Aufnahme einsetzen: Datei nach `src/` legen und im gewünschten Eintrag von `cut.json`
`"shot": "glide"` durch `"clip": "dateiname.mp4", "ss": 2.0` ersetzen. Mit `"ton": true` läuft der Originalton mit.
Stimme über eine 3D-Szene legen: `"stimme": {"datei": "dateiname.mp4", "ss": 3.0, "len": 4.0}` ergänzen.
