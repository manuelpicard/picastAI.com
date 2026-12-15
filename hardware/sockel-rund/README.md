# Variante B: runder Sockel mit ganzer Ritterfigur

**Stand:** 07.12.2026, 16:10 (Lautsprecher vom zweiten Foto), erste Fassung 15:40, Entwurf von Claude, vorläufig. Auf die Idee des Betreibers (07.12.2026, 15:24): ganze Ritterfigur mit Schwert in der einen Hand, Laterne in der anderen, Schild auf dem Rücken, auf einem runden Sockel; die Tasten im Sockel. Gehört zu [`docs/Hardware-Figur.md`](../../docs/Hardware-Figur.md). Variante A ist der Burgsockel in [`../sockel/`](../sockel/README.md). Nicht drucken, bevor die echten Teile nachgemessen sind.

![Einbauplan von oben und von vorn](plan.png)

**Nachtrag 11.12.2026:** Den Schild hat der Entwurf vom 07.12.2026, 16:20 vorn an die Beine gelehnt (Vorschlag unten). Ins Repo gestellt am 11.12.2026.

**Nachtrag 15.12.2026:** Für Prototyp 2 (Platine RP2040 mit Akku und kleinen Tasten) gilt die Steintreppe in [`../sockel-treppe/`](../sockel-treppe/README.md), mit Skript. Dieser runde Sockel bleibt für Prototyp 1 (AtomS3 mit Arcade-Tasten).

## Kurz

- Kunibert steht als ganze Figur in der Mitte. Alle vier Tasten sitzen im Sockel, die Figur hat keine Kabel.
- Jede Wahltaste liegt vor dem Ding, das sie meint: Schwert-Taste (rot) unter der Schwerthand, Laternen-Taste (gelb) unter der Laternenhand, Schild-Taste (grün) vorn in der Mitte. Die Erzähltaste (weiß) sitzt hinten rechts, deutlich abseits.
- Der Sockel ist **rund 21 cm im Durchmesser und 7,5 cm hoch**. Kleiner geht mit diesen Tasten nicht: Sie reichen 5 cm tief nach unten, und die vier Fühlringe brauchen Platz um die Füße der Figur.
- Die Spitzen der Fühlringe (Schwert, Henkel der Laterne) zeigen zur Figur.

## Vorgaben für die Figur (Claude, vorläufig)

- **Höhe rund 15 bis 18 cm**, nicht höher, als der Sockel breit ist. Sonst kippt das Gerät, wenn ein Kind an der Figur zieht (Einschätzung).
- **Standfläche:** die Füße in einem Kreis von 56 mm in der Mitte. Die Figur wird von innen mit zwei Schrauben M3 festgeschraubt (Löcher in der Deckplatte, 30 mm auseinander). Kein Kleber.
- **Schild vorn an die Beine gelehnt** statt auf dem Rücken: Dann sieht das Kind den Schild über der grünen Taste, und der Schild stützt die Beine. Auf dem Rücken geht auch; dann zeigt nur der Fühlring, wofür Grün steht.
- **In Teilen drucken:** Körper mit Beinen, zwei Arme, Schwert, Laterne, Schild. Das Schwert flach liegend drucken (hält so am besten), mindestens 6 mm dick, Spitze rund, in die Faust gesteckt; so lässt es sich tauschen.
- **Keine dünnen Stellen:** Handgelenke und Knöchel kräftig (rund 10 mm, Einschätzung). Nichts Kleines, das abbrechen kann (Federbusch, Sporen).
- **Die Laterne leuchtet nicht selbst.** Das bräuchte ein weiteres Teil mit Kabel durch den Arm. Es leuchtet die gelbe Taste darunter.
- **Sockel frei gestalten:** runder Turmstumpf, Fels oder Turnierplatz. Vorn unter der grünen Taste das Gitter des Lautsprechers, gern als Burgtor.

## Gemessen (Foto neben dem Lineal, 07.12.2026, 15:46)

- **Taste** (liegend, von der Seite): mit Kragen rund 47 mm lang, mit Flachsteckern rund 59 mm; Kragen rund 33 mm. Im Modell jetzt 56 mm unter der Platte (vorher 50 mm). Der Sockel bleibt bei 21 cm und 7,5 cm Höhe.
- **Rechner mit SPK Base:** rund 24 × 48 mm, an der Seite steht der Stecker des Kabels zur Tasten-Platine rund 1 cm ab. Im Modell 24 × 60 mm.
- **Kabel der Tasten** reichen gut: Alle vier Tasten liegen auf dem Foto rund 20 cm von der Platine entfernt.
- **Lautsprecher** (Foto 15:53): eine kleine geschlossene Box, rund 25 × 11 mm, Dicke nicht zu sehen (rund 8 mm, Einschätzung), Öffnung auf der flachen Seite. Kabel rund 5 cm (nicht gestreckt, Einschätzung). Er hat sein eigenes Gehäuse, braucht also keine Kammer, nur ein Gitter vor der Öffnung. Im Modell: Halter 30 × 12 × 18 mm, Gitter 7 × 3 Löcher von 3,2 mm.
- **Rechner, längs:** Am einen Ende kommt das Lautsprecherkabel heraus, am anderen der Stecker zur Tasten-Platine. Im Modell 24 × 68 mm, das Lautsprecher-Ende zeigt zum Gitter.
- Abgelesen bei schräger Aufnahme, Fehler rund ±3 mm (Einschätzung).
- **Herstellerangaben** (geprüft 07.12.2026): Taste Adafruit 3489: Loch rund 30 mm, Wand bis rund 20 mm; Länge und Kragen stehen nicht auf der Seite. SPK Base: 24 × 48 × 18 mm; zum Lautsprecher nur „1 W, 8 Ω“ und der Stecker „1,25 mm, zweipolig“, keine Größe und keine Kabellänge.

## Innen

- Lautsprecher vorn an der Wand hinter dem Gitter, in einem **eigenen Halter zum Einklipsen** (Moosgummi, kein Kleber), Öffnung dicht an der Wand; der Rechner (AtomS3 Lite auf SPK Base) gleich rechts daneben, weil das Lautsprecherkabel kurz ist.
- Tasten-Platine 5296 unter der Figur.
- Hinten unten ein Schlitz für das USB-C-Kabel, innen eine Öse für den Kabelbinder. Unten ein geschraubter Deckel; die Speicherkarte erreichen nur Erwachsene.

## Druckteile

Seit 07.12.2026, 16:20 gibt es druckfertige Teile; sie liegen hier: [`sockel-oberteil.stl`](sockel-oberteil.stl) (Deckplatte mit vier Tastenlöchern von 30,6 mm, Wand, Gitter, Lautsprecher-Halter), [`sockel-deckel.stl`](sockel-deckel.stl) (Boden mit Haltern für Rechner und Tasten-Platine, Öse für den Kabelbinder) und die vier Fühlringe `fuehlring-*.stl`. Wie man sie druckt und zusammenbaut: [`../figur/README.md`](../figur/README.md). Die Figur selbst liegt in [`../figur/`](../figur/). Der Sockel erst drucken, wenn die Probeplatte das Tastenloch bestätigt hat.

Die Skripte, die diese Teile erzeugt haben, sind nicht erhalten (offen; siehe [`../figur/README.md`](../figur/README.md), „Erzeugen“). Die STL-Dateien sind die Quelle.

## Nicht geprüft

- Nichts gedruckt. Tasten und Rechner vom Foto abgelesen (schräg, ±3 mm). Dicke des Lautsprechers und genaue Kabellänge geschätzt.
- Lochmaß: am besten mit der Probeplatte (28 bis 31 mm) prüfen.
- Loch der gelben Taste: laut Etikett 33 mm statt 30 mm; im Modell noch 30,6 mm.
- Ob das Gitter in der runden Wand gut klingt.
- Ob die Figur in 15 bis 18 cm mit diesen Vorgaben stabil genug ist.
- Mit einem kürzeren Schwert-Fühlring wäre der Sockel rund 1 cm kleiner (Einschätzung, nicht gerechnet).

## Nächste Schritte

- **Freund:** Probeplatte drucken und sagen, welches Loch passt (28 bis 31 mm), auch für die gelbe Taste, und wie groß sein Druckbett ist (der Sockel braucht rund 215 × 215 mm).
- **Freund:** Figur drucken (hängt an keinem Maß der Technik).
- **Claude, danach:** Lochmaß einsetzen (Skript neu schreiben, siehe oben) und die Passungen nach dem ersten Druck nachstellen.
