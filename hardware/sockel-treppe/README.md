# Steintreppe als Sockel für Prototyp 2 (Platine RP2040, Akku, Lautsprecher 27 mm)

**Stand:** 15.12.2026, 17:30, Entwurf von Claude, vorläufig. Auftrag des Betreibers (15.12.2026, 16:51, mit einem Bild einer Steintreppe): „mach daraus eine stl datei und füge auf der rückseite eine Schräge ein, wo die platine darunter gesetzt werden kann. Die Knöpfe gucken dementsprechend raus und sind oben. die Anschlüsse sind unten und sollen so sitzen, dass man sie von außen erreichen kann, auch der an- und ausschalter. Für das Lade-LED soll eine mini-loch gemacht werden. Mach zudem eine stabile Klick-befestigungsverbindung, sodass man die knöpfe auch drücken kann, ohne dass die platine rausfällt“. Löst für Prototyp 2 den runden Sockel ab; der bleibt für Prototyp 1 ([`../sockel-rund/`](../sockel-rund/README.md)). Eine erste Fassung als abgerundetes Kissen (ohne Treppe) liegt im Verlauf des PR #329 (Commit `c333af8`, Ordner `hardware/sockel-p2/`).

![Treppe mit Figur](gesamt.png)

## Kurz

- **Form wie im Bild:** Steintreppe auf einer Sockelplatte mit Fase, Podest oben, vier dicke Stufen, eine niedrige Mauer aus Blöcken am Rand der Stufen, Fugen in Podest, Stufen und Seitenwänden. Auf dem Podest steht Kunibert (Figur unverändert, [`../ritter/`](../ritter/README.md)).
- **Maße:** Treppe 124 × 171 mm, mit Sockelplatte 130 × 177 mm, Podest 69 mm hoch (mit Figur rund 19 cm). Jedes Teil passt auf jeden Bambu-Lab-Drucker, auch den A1 mini (180 mm).
- **Die Schräge ist die Rückseite der Treppe.** Lesart (Claude): Das Kind sitzt vor der Schräge, Kunibert schaut zu ihm, die Stufen führen hinter ihm hinunter. Die beiden Löcher für die Figur liegen symmetrisch: Um 180° gedreht angeschraubt, schaut Kunibert zur Treppe.
- **Schräge 35°**, darunter die Platine, Bauteile nach oben. **Tasten oben** an der Schräge, unter dem Rand des Podests. **USB-C und Ein/Aus unten** an der Vorderwand, von außen erreichbar (Ein/Aus über einen gedruckten Schieber). **Lade-LED:** Loch Ø 1,6 mm mit kleiner Senkung in der Schräge.
- **Tasten von links (vom Kind aus): Laterne, Schild, Schwert, Buch (Erzähltaste).** Die Platine liegt gedreht (Anschlüsse unten), darum ist die Reihe gespiegelt gegenüber `hardware/platine/README.md`. Die LED unter jeder Kappe passt weiter zu ihrer Taste.
- **Klick-Befestigung:** Die obere Kante der Platine (Tastenseite) steckt in einer Nut unter dem Podest. Die untere Backe der Nut reicht bis hinter die Taster: Wer drückt, drückt die Platine auf festen Kunststoff, nicht gegen die Halter. Unten halten zwei federnde Klick-Halter links und rechts die Platine (Haken darunter, Nase darüber), zwei Anschläge an der Vorderwand verhindern, dass sie nach unten rutscht.
- **Lautsprecher** unter dem Podest (links hinten neben der Figur), Gitter im Podest. Ein Rohr auf der Sockelplatte drückt ihn von unten ans Gitter. **Akku** liegt auf der Sockelplatte unter der Schräge, in einem Fach mit sechs Nasen.

![Anschlüsse unten an der Schräge](anschluesse.png)

## Teile und Druck

| Datei | Teil | Lage auf dem Bett | Hinweis (Einschätzung) |
|---|---|---|---|
| [`treppe.stl`](treppe.stl) | Treppe, Podest, Schräge, Nut, Klick-Halter | so wie geladen (Stufen oben, offen nach unten) | **Stützen nur innen unter der Schräge** (Bambu Studio: Baumstützen, automatisch, „nur auf dem Druckbett“); außen keine. 0,2 mm, 3 Wände, 10 bis 15 % Füllung (Gyroid). Klick-Halter mit 3 Wänden drucken (sind ohnehin dünn). |
| [`boden.stl`](boden.stl) | Sockelplatte mit Fase, Akku-Fach, Rohr für den Lautsprecher | so wie geladen | keine Stützen |
| `kappe-buch.stl`, `kappe-schwert.stl`, `kappe-schild.stl`, `kappe-laterne.stl` | Tastenkappen Ø 21 mm | Symbol unten | Weiß oder Natur (lässt Licht der LED durch); 0,12 mm Schicht für die Symbole |
| [`schieber.stl`](schieber.stl) | Griff für den Ein/Aus-Schalter | so wie geladen | 100 % Füllung, 0,12 mm |
| `zusammengebaut-nur-ansehen.stl` | alles zusammen | | **nicht drucken** |

PLA+ ohne AMS reicht; alles in einer Farbe außer den Kappen. Druckzeit und Gewicht: offen (im Slicer ablesen).

## Zusammenbauen

Schrauben: 2 × M3 × 12 für die Figur, 4 × M3 × 10 Senkkopf (selbstschneidend in Kunststoff) für die Sockelplatte. Ein Ring Moosgummi (1 mm) für den Lautsprecher.

1. **Figur:** auf das Podest stellen, von unten durch die zwei Schächte mit M3 × 12 anschrauben.
2. **Lautsprecher:** von unten in den Schacht unter dem Gitter, Membran nach oben, Moosgummi dazwischen. Kabel durch den Kanal am Boden nach vorn in den Raum unter der Schräge.
3. **Kappen:** von innen in die vier Bohrungen der Schräge stecken. Die kleine Rippe zeigt nach oben (zum Podest) in ihre Nut, der Lappen nach unten. Von links (vom Kind aus): Laterne, Schild, Schwert, Buch.
4. **Schieber:** von innen in den Schlitz an der Vorderwand links stecken, die Gabel zeigt nach innen.
5. **Platine:** Bauteile nach oben (zur Schräge), Tasten voran. Die obere Kante in die Nut unter dem Podest schieben, die untere Kante (USB-C, Schalter) ein wenig hängen lassen und dann nach oben drücken, bis beide Klick-Halter hörbar einrasten. Dabei greift die Gabel des Schiebers um den Hebel des Schalters, und USB-C liegt im Kanal. **Lösen:** beide Klick-Halter mit dem Finger nach außen drücken, untere Kante nach unten schwenken.
6. **Stecker:** Lautsprecher (J4) und Akku (J2) einstecken. Akku ins Fach der Sockelplatte drücken.
7. **Sockelplatte:** aufsetzen (der Rand innen führt sie), mit vier Schrauben M3 × 10 anschrauben.

![Schnitte von der Seite](schnitt.png)

![Von unten ohne Sockelplatte](unten.png)

## Was das Skript prüft

`python3 hardware/sockel-treppe/treppe.py` erzeugt alle Teile und prüft (Ergebnis 15.12.2026: alle 77 Prüfungen ohne Fehler):

- Jedes Teil ist ein Stück und ein geschlossener Körper.
- Platine und alle Bauteile (Umrisse aus der KiCad-Datei, Höhen nach meinem Wissen) stoßen nirgends an die Treppe, auch nicht der Akku-Stecker mit Stecker und der Lautsprecher-Stecker.
- Die Kappen stoßen nirgends an, auch gedrückt nicht; der Taster löst nach 0,25 mm aus, die Kappe setzt erst nach 0,6 mm auf.
- Einsetzen: Die Platine lässt sich mit der oberen Kante in der Nut um 2°, 4° und 5° schwenken, ohne anzustoßen; ihre Kante trifft ab 4,4° auf die Schräge der Haken.
- Die Klick-Halter stoßen weggebogen (1 mm) nicht an die Wand.
- Akku, Lautsprecher, Schieber (in beiden Stellungen), ein USB-C-Stecker mit Griff 12,5 × 7 mm und 26 mm Länge, Sockelplatte und der Fuß der Figur stoßen nirgends an; der Fuß der Figur liegt ganz auf dem Podest; die Schrauben der Sockelplatte sitzen in vollem Material.

Bilder: `python3 hardware/sockel-treppe/vorschau.py`. Beide brauchen `pip install manifold3d trimesh shapely numpy matplotlib`.

## Entscheidungen (Claude, 15.12.2026, vorläufig)

- **Treppe aus dem Bild nachgezeichnet**, nicht das Bild selbst umgewandelt: Aus einem Foto entsteht kein druckbares Modell mit Hohlraum für die Platine. Die Treppe ist darum frei gezeichnet (Stufen, Mauer, Fugen), so ähnlich wie im Bild.
- **Neigung 35°:** steil genug, dass die Treppe nicht zu lang wird (passt auf den A1 mini), flach genug, dass ein Kind die Tasten von vorn gut drückt.
- **Klick-Halter statt Schrauben:** Die Platine braucht keine Schrauben. Die Löcher H1 bis H4 bleiben frei. Arme 1,5 mm dick, Haken 0,8 mm, beim Einrasten rund 0,6 % Dehnung (PLA+ hält das nach meinem Wissen auch quer zu den Schichten aus).
- **Treppe innen nur dort hohl, wo es nötig ist** (unter der Schräge und unter den Stufen); den Rest macht die Füllung des Slicers leicht.

## Nicht geprüft

- Nicht gedruckt und nicht mit echten Teilen zusammengesteckt. Höhen der Bauteile, Lage des Schalterhebels und Maße des Lautsprechers sind nach meinem Wissen, nicht nachgemessen (offen).
- Ob die Klick-Halter auf dem Drucker des Kumpels federn, ohne zu brechen (offen; zur Not `KLICK_ARM` auf 1,3 mm stellen).
- Ob ein USB-C-Kabel mit dickerem Stecker als 12,5 × 7 mm passt (offen).
- Klang des Lautsprechers unter dem Podest (offen).
- Druckzeit, Gewicht und wie sauber die Stützen unter der Schräge abgehen (offen).

## Nächste Schritte

- Kumpel: `treppe.stl`, `boden.stl`, die vier Kappen und den Schieber drucken, sobald die Platinen da sind (Anfang Januar).
- Betreiber: beim Zusammenbauen Fotos machen und sagen, was klemmt oder wackelt.
- Claude: nach der Rückmeldung Maße im Skript anpassen (alle Maße stehen oben in `treppe.py`).
