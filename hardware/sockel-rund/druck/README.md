# Sockel druckfertig für Bambu Lab (eine Farbe, ohne AMS)

**Stand:** 12.12.2026, 15:25, Claude, vorläufig. Auf das Wort des Betreibers (12.12.2026, 15:19): „erstmal den sockel druckfertig vorbereiten. gib die druckbare datei“, dazu „die basis soll so steinig/ erdig sein … so halt dass man die tasten reinbekommt“.

![Sockel mit Steinwand](../sockel-stein.png)

Die Wand hat jetzt Mauersteine als Relief, unten gröbere Brocken, und die Deckplatte hat Pflasterfugen (0,8 mm tief). Die vier Tastenlöcher (30,6 mm), die Flächen unter den Fühlringen, die Standfläche der Figur, das Lautsprecher-Gitter und die Kabelkerbe sind unverändert. Erzeugt mit [`../steinwand.py`](../steinwand.py) aus `sockel-oberteil.stl`.

## Reihenfolge (je Datei eine Druckplatte in Bambu Studio)

| Nr. | Datei | Was | Lage auf dem Bett | Stützen |
|---|---|---|---|---|
| 1 | `1-probeplatte.3mf` | Platte mit sechs Löchern: oben 29 / 30 / 30,6 mm, unten 31 / 32 / 33 mm (abgeschrägte Ecke = oben links) | flach | keine |
| 2 | `2-sockel-oberteil-stein.3mf` | Deckplatte, Steinwand, Gitter, Lautsprecher-Halter, Ø 217 mm | so wie geladen: Deckplatte unten | keine |
| 3 | `3-sockel-deckel.3mf` | Boden mit Haltern für Rechner und Tasten-Platine | so wie geladen | keine |
| 4 | `4-fuehlringe.3mf` | die vier Fühlringe (Schwert, Schild, Laterne, Erzähltaste) | flach | keine, 100 % Füllung |

Dieselben Teile liegen auch als STL bei. Die Fühlringe hier sind repariert (die alten STL waren nicht geschlossen).

**Zuerst die Probeplatte (Nr. 1).** Alle vier Tasten hineinstecken, auch die gelbe (laut Etikett 33 mm). Passt 30,6 mm nicht, sag Claude das passende Maß; dann wird das Oberteil neu erzeugt. Erst danach Nr. 2 drucken (der große Druck).

**Einstellungen (Einschätzung):** PLA, Düse 0,4 mm, Schicht 0,2 mm, 3 Wände, 15 % Füllung (Gyroid), Bett glatt oder strukturiert. Farbe frei, für „steinig/erdig“ passt Braun oder Steingrau. Die Steine stehen schräg ab und brauchen keine Stützen.

**Drucker:** X1, P1 und A1 haben 256 × 256 mm, das reicht (Oberteil 217 mm). Ein A1 mini (180 mm) ist zu klein.

## Was man dazu braucht

Vier Schrauben M3 × 10 mit Senkkopf für den Deckel. Für die Figur später zwei M3 × 12. Ein Kabelbinder.

## Nicht geprüft

- Nichts gedruckt. Druckzeit und Filament zeigt Bambu Studio nach dem Slicen (Einschätzung für das Oberteil: rund 8 bis 12 Stunden, rund 250 bis 300 g).
- Tastenloch 30,6 mm: erst die Probeplatte zeigt, ob es passt.
- Ob die Pflasterfugen auf der Bettseite sauber werden (sie sind 1,2 mm breit).

## Nächste Schritte

- **Freund, in Bambu Studio:** Nr. 1 drucken, Tasten probieren, Maß melden. Dann Nr. 2, 3, 4.
- **Claude:** Lochmaß einsetzen, falls nötig, und das Oberteil neu erzeugen.
