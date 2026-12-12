# Steinsockel mit schrägen Tasten

**Stand:** 12.12.2026, Entwurf von Claude, vorläufig. Auf das Wort des Betreibers (12.12.2026, 15:32): die Vorlage „Stone Display Base" als Basis nehmen, je Seite eine Taste schräg in den Stein, mit Gewinde, abnehmbarer Boden, Platine und Rechner mit Klick-Haltern und Widerhaken. Löst den runden Sockel in [`../sockel-rund/`](../sockel-rund/README.md) ab, sobald die Gewinde-Probe passt.

## Lizenz der Vorlage (wichtig)

Die Vorlage ist „Stone Display Base" von Erick Santiago Rueda Cruz (MakerWorld), Lizenz **CC BY-NC** (Namensnennung, nicht kommerziell; gelesen in den Metadaten der 3MF-Datei, 12.12.2026). Darum:

- Die Vorlage und die daraus erzeugten Teile (Oberteil, Bodenplatte) liegen **nicht** in diesem Repo, sondern nur im Claude-Projekt („sockel-stein/"). Im Repo liegt nur das Skript, das sie erzeugt, und die Gewinde-Probe (eigener Entwurf).
- Für den Prototyp ist das in Ordnung (Einschätzung, keine Rechtsberatung). Für ein Gerät, das verkauft wird, braucht es einen eigenen Sockel oder eine kommerzielle Erlaubnis des Urhebers.

## Was das Skript macht

`python3 stein.py VORLAGE.3mf AUSGABE/ [--steigung 2.0] [--gewinde-d 29.6]`

- Vorlage zweifach vergrößert: **200 × 200 × 103 mm** (passt auf Bambu Lab X1, P1 und A1, nicht auf A1 mini). Kleiner geht nicht: Die Tasten reichen mit Steckern rund 6 cm in den Sockel, und in der Mitte müssen sich die vier Tasten aus dem Weg gehen.
- Ausgehöhlt: Wand 3 mm, Decke 4 mm. In der Decke zwei Löcher Ø 3,4 mm, 30 mm auseinander, für die Figur (Schrauben M3 von innen).
- **Tasten:** vorn grün (Schild), links rot (Schwert), rechts gelb (Laterne), hinten weiß (Erzähltaste). Jede sitzt in der Mitte ihrer schrägen Seite, um rund 20° geneigt, auf einer flachen runden Auflage (Ø 42 mm). Dahinter ein Block (Ø 50 mm, 9 mm) mit **Innengewinde**; die Taste wird ohne Mutter von außen eingeschraubt. Unter jedem Block eine 45-Grad-Stütze, damit das Oberteil kopfüber ohne Stützen innen druckbar ist.
- **Boden:** eine Platte (3 mm) in einer Aussparung unten. Vorn zwei Haken, die in Taschen an der Vorderwand greifen; hinten links **eine** Schraube M3 × 10 (Senkkopf) in einen Dom.
- **Klick-Halter mit Widerhaken** auf der Bodenplatte: Rechner (AtomS3 Lite auf SPK Base) vorn links, je Seite zwei Federarme, die Nase greift über die Oberkante. Tasten-Platine 5296 vorn rechts, schräg in der Ecke, auf vier Säulen (12 mm), je Längsseite zwei Federarme über die Platinenkante, Anschläge an den Stirnseiten.
- Lautsprecher vorn hinter einem Gitter (7 × 3 Löcher) im Fuß, zwei Schienen, er wird von unten eingeschoben. Kerbe für das USB-Kabel hinten rechts.

## Gewinde

Die Herstellerseite nennt nur „Loch rund 30 mm, Wand bis rund 20 mm" ([Adafruit 3490](https://www.adafruit.com/product/3490), gelesen 12.12.2026). Steigung und genauer Durchmesser stehen nur in einer Zeichnung, die hier nicht erreichbar war (offen). Ein Forum nennt für ähnliche 30-mm-Tasten M30 × 1,5, nur geschätzt ([arcadecontrols.com](https://forum.arcadecontrols.com/index.php/topic,151267.0.html)). Darum zuerst die **Gewinde-Probe** [`0-gewinde-probe.3mf`](0-gewinde-probe.3mf):

![Gewinde-Probe](gewinde-probe.png)

- Vier Spalten: Steigung 1,5 / 2,0 / 2,5 / 3,0 mm (1 bis 4 Punkte neben dem Ring).
- Zwei Reihen: oben Gewinde für Ø 29,0 mm, unten für Ø 29,8 mm. Die abgeschrägte Ecke ist oben links.
- Eine Taste in jeden Ring schrauben. Der Ring, in dem sie leicht und fest läuft, gibt `--steigung` und `--gewinde-d` vor. Dann erzeugt Claude das Oberteil neu.

## Prüfungen (im Skript, 12.12.2026)

- Bodenplatte und Oberteil überschneiden sich nicht (0,0 mm³).
- Die Tastenkörper hinter dem Gewinde berühren weder Oberteil noch Boden; die Körper der vier Tasten berühren sich nicht. Nur die Zonen, die für Stecker und Kabelbogen reserviert sind, überschneiden sich leicht (10 bis 22 mm³, Kabel sind biegsam).
- Rechner und Platine (mit 13 mm Bauteilhöhe) berühren weder Oberteil noch Tasten (Rest 1,7 und 0,2 mm³ in den großzügig gerechneten Zonen).
- Alle Teile sind geschlossene Körper aus einem Stück.

## Nicht geprüft

- Nichts gedruckt. Gewinde (Steigung, Durchmesser) unbekannt, darum die Probe. Die Probe druckt die Gewinde stehend, im Oberteil liegen sie fast waagrecht: Dort kann die Oberseite der Bohrung etwas rauer werden.
- Maße von Rechner, Lautsprecher und Tasten vom Foto (±3 mm). Ob die Federarme die USB-Buchse des Rechners verdecken, ist offen.
- Federarme stehen senkrecht. In PLA biegen sie quer zu den Schichten; PETG ist sicherer (Einschätzung).

## Nächste Schritte

- **Freund (am Drucker):** zuerst die Gewinde-Probe drucken, eine Taste in alle acht Ringe schrauben und sagen, welcher passt.
- **Claude, danach:** Oberteil mit dem passenden Gewinde neu erzeugen; dann Oberteil (kopfüber) und Boden drucken lassen.
