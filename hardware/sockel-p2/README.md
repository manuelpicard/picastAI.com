# Sockel für Prototyp 2 (Platine RP2040, Akku, Lautsprecher 27 mm)

**Stand:** 15.12.2026, 17:00, Entwurf von Claude, vorläufig. Auftrag: den runden Sockel ([`../sockel-rund/`](../sockel-rund/README.md)) neu um die Platine aus [`../platine/`](../platine/README.md) zeichnen: vier Tasten vorn in einer Reihe, Akku-Fach, Lautsprecher hinter einem Gitter, USB-C und Ein/Aus von außen, Figur unverändert, erzeugendes Skript im Repo. Löst für Prototyp 2 den runden Sockel ab; der bleibt für Prototyp 1 (AtomS3 mit Arcade-Tasten).

![Sockel mit Figur](gesamt.png)

## Kurz

- **Kleiner als bisher:** oben 110 × 87 mm, unten 116 × 93 mm, 50 mm hoch (alter Sockel: Ø 212 mm, 72 mm hoch). Passt auf jedes Bambu-Lab-Bett, auch den A1 mini.
- **Nicht mehr kreisrund, sondern ein abgerundetes Kissen, das nach unten breiter wird.** Grund: Die Tasten liegen vorn an der Platine, USB-C und Schalter hinten an derselben Platine, 55 mm dahinter. Die Figur (Ø 56 mm) muss zwischen Tasten und Rückwand. In einem Kreis lägen USB-C und Schalter dann bis zu 5 cm tief im Sockel. In dieser Form liegen sie 8 mm hinter der Außenwand.
- **Figur:** unverändert ([`../ritter/`](../ritter/README.md)), steht direkt hinter der Tastenreihe, zwei Schrauben M3 × 12 von innen (Löcher 30 mm auseinander, wie bisher).
- **Tasten vorn, von links (vom Kind aus):** Buch (Erzähltaste), Schwert, Schild, Laterne, 24 mm Abstand, wie auf der Platine. Kappen Ø 21 mm, das Symbol ist 1 mm tief eingelassen und fühlbar. Die LED der Platine leuchtet in die hohle Kappe. Werden die Kappen in Weiß oder Natur gedruckt, leuchtet jede in der Farbe ihrer LED; dann reicht eine Filamentfarbe.
- **Lautsprecher:** vorn in der Mitte hinter einem „Burgtor“ (senkrechte Schlitze in einem Bogen), in einer geschlossenen Kammer mit rund 43 cm³ Luft.
- **Akku:** liegt hinten im Boden in einem Fach mit sechs Nasen, die ihn festhalten.

![Von unten nach oben](explosion.png)

## Aufbau (von unten nach oben)

| Höhe | Was |
|---|---|
| 0 bis 2,5 mm | Boden: Akku-Fach, Anschlag für die Kammer, Rand zum Einrasten, vier Senkkopf-Löcher |
| 2,5 bis 38,5 mm | vorn die Lautsprecher-Kammer (66 × 25 × 36 mm), dahinter der Akku |
| 38,5 bis 40,1 mm | Platine, Bauteile nach oben, an drei Säulen unter dem Deckel geschraubt |
| 40,1 bis 47,1 mm | Luft für Bauteile und Stecker (höchstes: Akku-Stecker rund 6 mm) und die Köpfe der Figur-Schrauben |
| 47,1 bis 50,1 mm | Deckel; darunter die Führung der Kappen (3 mm) |

![Innen von oben und im Schnitt](innen.png)

## Teile und Druck

| Datei | Teil | Lage auf dem Bett | Hinweis (Einschätzung) |
|---|---|---|---|
| [`oberteil.stl`](oberteil.stl) | Deckel, Wand, Burgtor, Säulen, Führungen | so wie geladen: Deckel unten | keine Stützen nötig; 0,2 mm, 3 Wände, 15 % Füllung |
| [`boden.stl`](boden.stl) | Boden mit Akku-Fach | so wie geladen | keine Stützen |
| [`kammer.stl`](kammer.stl) | Lautsprecher-Kammer | offene Seite oben | 3 Wände, damit sie dicht ist |
| `kappe-buch.stl`, `kappe-schwert.stl`, `kappe-schild.stl`, `kappe-laterne.stl` | Tastenkappen | Symbol unten | Weiß oder Natur (lässt Licht durch); 0,12 mm Schicht für die Symbole |
| [`schieber.stl`](schieber.stl) | Griff für den Ein/Aus-Schalter | so wie geladen | 100 % Füllung, 0,12 mm |
| `*-nur-ansehen.stl` | alles zusammen, Platine, Akku und Lautsprecher als Platzhalter | | **nicht drucken** |

Gedruckt wird PLA+ auf dem Bambu Lab des Freundes, eine Farbe je Druck, ohne AMS. Steinfarbe oder Grau passt zur Figur.

## Zusammenbauen

Man braucht: 2 Schrauben M3 × 12 (Figur), 3 Schrauben M2,5 × 6 für Kunststoff (Platine), 4 Schrauben M3 × 10 mit Senkkopf (Boden), Moosgummi 1 mm (ein Ring für den Lautsprecher, ein Streifen für den Rand der Kammer), etwas Knete oder Heißkleber, nach Wunsch 4 Gummifüße Ø 10 mm (Mulden im Boden).

1. **Figur:** Oberteil aufrecht hinstellen, Figur auf die Löcher setzen, zwei Schrauben M3 × 12 von innen durch den Deckel.
2. **Kappen:** Oberteil kopfüber legen. Jede Kappe von innen in ihre Bohrung stecken, die kleine Rippe nach vorn in die Nut. Von links (vom Kind aus): Buch, Schwert, Schild, Laterne. Die Lappen unten halten die Kappe, sie fällt nicht heraus.
3. **Schieber:** von innen in den Schlitz rechts hinten, Griff nach außen, Gabel zur Platine.
4. **microSD-Karte** in die Platine stecken (später geht das nur, wenn die Platine wieder abgeschraubt ist).
5. **Kabel an die Platine:** Akku an den Stecker „+ AKKU“ (vorher die Polung prüfen, siehe Platine), Lautsprecher an den kleinen Stecker rechts.
6. **Platine** mit den Bauteilen nach unten auf die drei Säulen legen. Die Taster liegen unter den Kappen, der Hebel des Schalters zwischen den Zinken des Schiebers. Drei Schrauben M2,5 × 6.
7. **Lautsprecher** mit dem Moosgummi-Ring in den Ring hinter dem Burgtor drücken, Öffnung zum Tor.
8. **Kammer** mit Moosgummi auf dem Rand über den Lautsprecher setzen, zwischen die zwei Schienen, bis der Rand an der Wand liegt. Kabel durch die Kerbe oben rechts, Kerbe mit Knete dicht machen.
9. **Akku** in das Fach im Boden drücken, bis er unter den Nasen liegt. Kabel nach rechts hinten durch die Lücke.
10. **Boden** aufsetzen, vier Schrauben M3 × 10. Der Boden drückt die Kammer an die Platine, so stützt sie die Tastenreihe von unten.

## Was das Skript prüft

`python3 hardware/sockel-p2/sockel.py` erzeugt alle Teile und prüft (Ergebnis 15.12.2026: alle 82 Prüfungen ohne Fehler):

- Jedes Teil ist ein geschlossener Körper aus einem Stück.
- Platine und Bauteile (aus dem Hof der Bauteile im KiCad-Layout, Höhen aus Datenblättern) stoßen nirgends an Oberteil, Kammer, Kappen oder Schieber; um die Löcher hat die Platine keine Bauteile.
- Kappen: in Ruhe liegt der Stößel auf dem Taster, die Kappe nicht auf den Lappen. Gedrückt löst der Taster nach 0,25 mm aus, nach 0,6 mm setzen drei Füße auf der Platine auf (schützt den Taster vor festem Drücken). Kappen stoßen auch gedrückt nirgends an.
- Akku, Lautsprecher, Kammer, Boden und Oberteil stoßen nicht aneinander; die Schrauben der Platine treffen weder Kammer noch Akku.
- Der Schieber stößt in beiden Stellungen nirgends an.
- Ein USB-C-Stecker mit Griff bis 13 × 7 mm passt ganz hinein.
- Der Fuß der Figur und die Kappen liegen auf der flachen Deckfläche, die Köpfe der Figur-Schrauben treffen keine Bauteile.

Bilder: `python3 hardware/sockel-p2/vorschau.py`. Beide brauchen `pip install manifold3d trimesh shapely numpy matplotlib`.

**Reserve-Lautsprecher 40 mm:** `python3 hardware/sockel-p2/sockel.py --lautsprecher 40 --lautsprecher-tiefe 6` erzeugt denselben Sockel 12 mm höher (62 mm). Alle Prüfungen laufen dann genauso.

## Entscheidungen (Claude, 15.12.2026, vorläufig)

- **Platine oben unter dem Deckel, nicht unten:** kurze Kappen, die Kappen sitzen genau über den Tastern, und darunter ist Platz für Kammer und Akku.
- **Lautsprecher nach vorn durch die Wand,** nicht nach oben oder unten: Er spricht zum Kind, und auf einem Bett oder Teppich wird er nicht gedämpft.
- **Drei statt vier Schrauben an der Platine:** Das vierte Loch (Mitte, hinter der Schild-Taste) liegt dort, wo eine Schraube der Figur hingehört. Die Kammer stützt die Platine dafür unter der Tastenreihe.
- **Symbol in der Kappe statt Fühlring:** Die Kappen sind klein genug, dass das Symbol oben drauf Platz hat; Fühlringe entfallen.

## Nicht geprüft (offen)

- Nichts gedruckt, nichts zusammengebaut. Die Platinen kommen frühestens Anfang Januar.
- **Lautsprecher:** Durchmesser 28 mm (27-mm-Typ von Eckstein) und Tiefe 5 mm geschätzt. Ob er einen Stecker PicoBlade 1,25 mm hat; sonst braucht er ein fertig gecrimptes Kabel mit diesem Stecker. Kabellänge (rund 6 cm nötig).
- **Akku LP503562:** Maße 62 × 35 × 5 mm vom Händler, Kabellänge (rund 5 cm nötig) und Polung am Stecker.
- **Taster TS-1187A:** Höhe 1,5 mm und Hub 0,25 mm nach meinem Wissen, nicht aus dem Datenblatt. Sitzt die Kappe zu tief oder zu hoch, ändert sich nur `TASTER_H` im Skript.
- **Schalter PCM12:** Lage und Größe des Hebels (rund 1 mm breit, 1,5 mm Weg) nach meinem Wissen. Die Gabel ist das empfindlichste Teil: am ersten Druck prüfen.
- **USB-C:** Die Buchse liegt 8 mm hinter der Außenwand. Sehr dicke Stecker (Griff über 13 × 8 mm) passen nicht.
- **microSD:** Zum Tauschen der Karte muss die Platine abgeschraubt werden (Boden ab, Kammer heraus, drei Schrauben).
- Klang durch das Burgtor, Dichtheit der Kammer.
- Ob die Kappen in weißem PLA+ hell genug leuchten.
- Passungen (Spiel 0,3 mm je Seite) und ob das Oberteil kopfüber sauber druckt (Ring des Lautsprechers, Schrägen an den Domen).

## Nächste Schritte

- **Betreiber:** Bilder ansehen und sagen, ob Form und Größe passen. Noch nichts an den Freund schicken, bis Lautsprecher und Akku da und nachgemessen sind.
- **Betreiber, wenn Lautsprecher und Akku da sind:** je ein Foto neben einem Lineal (von vorn und von der Seite) in den Chat.
- **Claude, danach:** Maße einsetzen, Teile neu erzeugen, Druckpaket für den Freund fertig machen.
- **Freund (Bambu Studio), danach:** zuerst eine Kappe und den Schieber drucken (klein, schnell), dann Oberteil, Boden, Kammer.
