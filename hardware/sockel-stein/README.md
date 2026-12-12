# Steinsockel mit schrägen Tasten

**Stand:** 12.12.2026, 18:00, Entwurf von Claude, vorläufig. Vierte Fassung auf das Wort des Betreibers (16:57, 16:58): noch kleiner, nichts vor dem Gewinde, Halter nach dem Aufbau des SPK. Dritte Fassung auf das Wort des Betreibers (16:37, 16:38): Druck in PLA+, oben eingelassene Symbole. Zweite Fassung auf das Wort des Betreibers (16:04): Stromkabel neben den Lautsprecher, Boden mit mehr Schrauben, so klein wie möglich bei gleichem Gewinde. Erste Fassung 15:55. Auf das Wort des Betreibers (12.12.2026, 15:32): die Vorlage „Stone Display Base" als Basis nehmen, je Seite eine Taste schräg in den Stein, mit Gewinde, abnehmbarer Boden, Platine und Rechner mit Klick-Haltern und Widerhaken. Löst den runden Sockel in [`../sockel-rund/`](../sockel-rund/README.md) ab, sobald die Gewinde-Probe passt.

## Lizenz der Vorlage (wichtig)

Die Vorlage ist „Stone Display Base" von Erick Santiago Rueda Cruz (MakerWorld), Lizenz **CC BY-NC** (Namensnennung, nicht kommerziell; gelesen in den Metadaten der 3MF-Datei, 12.12.2026). Darum:

- Die Vorlage und die daraus erzeugten Teile (Oberteil, Bodenplatte) liegen **nicht** in diesem Repo, sondern nur im Claude-Projekt („sockel-stein/"). Im Repo liegt nur das Skript, das sie erzeugt, und die Gewinde-Probe (eigener Entwurf).
- Für den Prototyp ist das in Ordnung (Einschätzung, keine Rechtsberatung). Für ein Gerät, das verkauft wird, braucht es einen eigenen Sockel oder eine kommerzielle Erlaubnis des Urhebers.

## Was das Skript macht

`python3 stein.py VORLAGE.3mf AUSGABE/ [--steigung 2.0] [--gewinde-d 29.6]`

- Vorlage gleichmäßig auf **1,75-fach** vergrößert: **175 × 175 × 90 mm** (vorher 180 × 180 × 93). Das ist die kleinste Größe, bei der alles passt. Bei 1,7-fach fehlen dem Rechner mit Steckerraum rund 2 mm Höhe (frei 21,4 mm, nötig 23,5 mm). Gesucht hat `platz` (nicht im Repo) über ein Höhenfeld des Inneren, mit Rechner in vier und Platine in zwölf Drehungen.
- Damit die Tasten sich in der Mitte ausweichen, sitzt jede **18 mm seitlich versetzt** (wie ein Windrad), immer noch mitten in ihrer schrägen Seite.
- Ausgehöhlt: Wand 3 mm, Decke 4 mm. In der Decke zwei Löcher Ø 3,4 mm, 30 mm auseinander, für die Figur (Schrauben M3 von innen).
- **Tasten:** vorn grün (Schild), links rot (Schwert), rechts gelb (Laterne), hinten weiß (Erzähltaste). Jede ist um rund 20° geneigt und sitzt auf einer flachen runden Auflage (Ø 42 mm), die in den Stein eingesenkt ist. Vor der Auflage ist der Stein auf Ø 38 mm und 25 mm Tiefe frei, damit nichts vor dem Gewinde steht (Wort des Betreibers, 16:57); die Deckplatte bleibt dabei ganz. Dahinter liegt ein Block (Ø 50 mm, 9 mm) mit **Innengewinde**. Die Taste wird ohne Mutter von außen eingeschraubt. Gewinde und Auflage sind gleich geblieben.
- **Boden:** eine Platte (3 mm) in einer Aussparung unten, mit **vier Schrauben M3 × 10** (Senkkopf), je eine in jeder Ecke in einem Dom.
- **Klick-Halter mit Widerhaken** auf der Bodenplatte. Der Rechner (AtomS3 Lite auf Atomic SPK Base, 24 × 48 mm, am Atom-Ende 18 mm hoch) liegt vorn rechts der Länge nach. Das Atom-Ende mit USB-C und der Grove-Buchse für das Kabel 4528 (beide an derselben Stirnseite, laut Aufbau-Notizen vom 07.12.2026) zeigt nach hinten und hat 26 mm freien Raum für die Stecker. Nur dort greifen zwei Federarme über die Kante; am anderen Ende halten zwei niedrige Führungen und ein Anschlag. Alle anderen Seiten bleiben offen, damit Speicherkarte, Klinke und Lautsprecher-Stecker frei sind, wo immer sie genau sitzen. Die Tasten-Platine 5296 liegt vorn links auf vier Säulen (4 mm), mit je Längsseite zwei Federarmen über der Platinenkante.
- **Symbole oben:** 1,2 mm tief in der Deckplatte, mittig auf der Seite seiner Taste (Wort des Betreibers, 16:45) und zur Mitte hin lesbar: vorn Schild, links Schwert, rechts Laterne, hinten ein Buch für die Erzähltaste. Sie liegen 41 mm von der Mitte, außerhalb der Standfläche der Figur (Ø 56 mm).
- **Lautsprecher** vorn rechts hinter einem Gitter (7 × 3 Löcher) im Fuß, in zwei Schienen; er wird von unten eingeschoben. **Kerbe für das USB-Kabel** vorn, links neben dem Gitter.

## Gewinde

Die Herstellerseite nennt nur „Loch rund 30 mm, Wand bis rund 20 mm" ([Adafruit 3490](https://www.adafruit.com/product/3490), gelesen 12.12.2026). Steigung und genauer Durchmesser stehen nur in einer Zeichnung, die hier nicht erreichbar war (offen). Ein Forum nennt für ähnliche 30-mm-Tasten M30 × 1,5, nur geschätzt ([arcadecontrols.com](https://forum.arcadecontrols.com/index.php/topic,151267.0.html)). Darum zuerst die **Gewinde-Probe** [`0-gewinde-probe.3mf`](0-gewinde-probe.3mf):

![Gewinde-Probe](gewinde-probe.png)

- Vier Spalten: Steigung 1,5 / 2,0 / 2,5 / 3,0 mm (1 bis 4 Punkte neben dem Ring).
- Zwei Reihen: oben Gewinde für Ø 29,0 mm, unten für Ø 29,8 mm. Die abgeschrägte Ecke ist oben links.
- Eine Taste in jeden Ring schrauben. Der Ring, in dem sie leicht und fest läuft, gibt `--steigung` und `--gewinde-d` vor. Dann erzeugt Claude das Oberteil neu.

## Prüfungen (im Skript, 12.12.2026)

- Bodenplatte und Oberteil überschneiden sich nicht (0,0 mm³). Die tiefste Stelle einer Taste (mit Steckern) liegt bei 5,7 mm, also über dem Boden (3 mm).
- Die Tastenkörper hinter dem Gewinde berühren weder Oberteil noch Boden. Die vier Tasten berühren sich nicht, auch nicht die Zonen für Stecker und Kabelbogen.
- Rechner, sein Steckerraum (26 mm) und Platine (mit 13 mm Bauteilhöhe) berühren weder Oberteil noch Tasten (samt Steckern) noch einander.
- Vor jeder Taste ist nichts im Weg: Ein Zylinder Ø 36 × 12 mm vor der Auflage und Ø 28 × 40 mm in der Bohrung treffen das Oberteil nicht (0,0 mm³).
- Alle Teile sind geschlossene Körper aus einem Stück.

## Nicht geprüft

- Nichts gedruckt. Gewinde (Steigung, Durchmesser) unbekannt, darum die Probe. Die Probe druckt die Gewinde stehend, im Oberteil liegen sie fast waagrecht: Dort kann die Oberseite der Bohrung etwas rauer werden.
- Maße von Rechner, Lautsprecher und Tasten vom Foto und aus den Herstellerangaben (±3 mm). Wo am SPK Base Speicherkarte, Klinke und Lautsprecher-Stecker sitzen und wie hoch das flache Ende ist, ist offen (Bilder der Herstellerseite waren nicht lesbar). Darum bleiben diese Seiten offen. Ist das flache Ende nur rund 8,5 mm hoch, ginge vielleicht 1,7-fach.
- Die Federarme stehen senkrecht. In PLA biegen sie quer zu den Schichten. Die Arme der Platine sind kurz (rund 8 mm), weil oben wenig Platz ist. Gedruckt wird PLA+ (Wort des Betreibers, 16:37). Darum sind diese Arme 1 mm dünn und haben nur 0,6 mm Nase. Die Dehnung liegt bei rund 1 % (Einschätzung, nicht gedruckt).

## Nächste Schritte

- **Freund (am Drucker):** zuerst die Gewinde-Probe drucken, eine Taste in alle acht Ringe schrauben und sagen, welcher passt.
- **Claude, danach:** Oberteil mit dem passenden Gewinde neu erzeugen; dann Oberteil (kopfüber) und Boden drucken lassen.
