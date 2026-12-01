# Fühlringe für die Tasten der Ritterfigur

**Stand:** 30.11.2026, Entwurf von Claude, vorläufig. Vorschlag 2 aus [`docs/Kunibert-Bogen.md`](../../docs/Kunibert-Bogen.md) („Tasten zum Fühlen“), gebaut auf das Wort des Betreibers („Mach deine Vorschläge“, 30.11.2026, 13:47). Nicht gedruckt, an keiner Taste ausprobiert.

![Die vier Fühlringe von oben](vorschau.png)

Jede Taste bekommt einen flachen Ring, den man mit dem Finger erkennt, auch im Dunkeln und ohne auf die Farbe zu schauen:

| Ring | Taste | Was der Finger fühlt |
| --- | --- | --- |
| Schwert | rot | ein Schwert mit Parierstange, die Spitze zeigt nach oben (Spitze gerundet) |
| Schild | grün | die ganze Platte hat die Form eines Wappenschilds, mit erhabenem Rand |
| Laterne | gelb | acht kleine Kuppen rundum wie Lichtstrahlen, oben ein Henkel |
| Erzähltaste | weiß | glatt und rund, nur ein erhabener Rand: die Taste, die anders ist |

## So kommt der Ring an die Taste

Die Taste (Adafruit 3487 bis 3491, rund 30 mm Bohrung) wird von vorn durch Ring und Gehäuse gesteckt und hinten verschraubt. Der Ring liegt zwischen Gehäuse und Kragen der Taste und wird von ihr festgeklemmt. Das Licht der Taste bleibt frei, nichts liegt auf dem Druckknopf. Kein Kleber, keine losen Teile.

## Drucken

- Dateien erzeugen: `pip install manifold3d numpy matplotlib`, dann `python3 hardware/fuehlringe/fuehlringe.py`. Die STL-Dateien (Millimeter) landen in `hardware/fuehlringe/stl/` und kommen nicht ins Repo. Der Betreiber bekommt sie auch im Chat.
- Flach liegend drucken, Unterseite auf dem Druckbett, ohne Stützen. PLA oder PETG, 0,2 mm Schicht, 100 % Füllung (die Platte ist nur 2 mm dick).
- Erhabenes steht 1,6 mm über der Platte, alle Ecken sind gerundet, die obere Kante hat eine kleine Stufe statt einer scharfen Kante.
- Das Skript prüft vor dem Schreiben: geschlossener Körper, Loch frei, nichts Erhabenes im Bereich des Kragens.

## Maße, die am Teil nachgemessen werden müssen (offen)

- **Kragen der Taste:** angenommen 36 mm Durchmesser (`KRAGEN` im Skript). Ist er größer, liegt der Kragen auf dem Relief. Dann den Wert ändern und neu erzeugen.
- **Loch:** 30,6 mm (`LOCH`). Adafruit nennt rund 30 mm.
- **Abstand der Tasten:** Seit 30.11.2026, 14:45 sind die Ringe auf den Burgsockel abgestimmt ([`hardware/sockel/`](../sockel/README.md)): Schwert 46 x 70 mm, Schild 54 x 59 mm, Laterne 50 x 62 mm, Erzähltaste 48 x 48 mm, Wahltasten 60 mm auseinander. `sockel.py` prüft, dass sie sich nicht berühren und nicht unter der Figur liegen.
- **Dicke der Wand der Figur:** Die Tasten klemmen bis rund 20 mm Material; der Ring nimmt davon 2 mm.

## Nicht geprüft

- Gedruckt und an einer Taste angebracht ist noch nichts.
- Ob Kinder die Formen sicher unterscheiden. Das zeigt erst ein Test; bis zur Rechtsprüfung nur mit Erwachsenen.
- Ob die Ringe in die Figur passen, die der Freund des Betreibers druckt.

## Nächste Schritte

- **Betreiber:** erst wenn die Teile da und nachgemessen sind (siehe [`docs/Hardware-Figur.md`](../../docs/Hardware-Figur.md)): die STL-Dateien an den Freund mit dem 3D-Drucker geben, zusammen mit diesem Text.
- **Claude (im Chat):** Maße anpassen, wenn die Werte vom Teil da sind.
