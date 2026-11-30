# Hardware für die Ritterfigur: was wohin kommt, ohne Löten

**Stand:** 30.11.2026, 14:50, Nachtrag 15:30 (Lautsprecher), Entwurf von Claude, vorläufig. Auf das Wort des Betreibers (30.11.2026, 14:31): „sollten wir nicht erstmal die hardware komplett klären bevor ich meinen kumpel mit dem 3d druck bescheid gebe … so wenig wie möglich machen. kein löten oder so“.

## Ergebnis

- **Die Teile stehen fest, und alles wird nur gesteckt.** Kein Löten, kein Werkzeug außer einem kleinen Schraubendreher für den Deckel. Gekauft wird die Liste aus [`recherche/stueckliste-stufe-1.md`](recherche/stueckliste-stufe-1.md), Abschnitt „Einkaufsliste für die Ritterfigur“ (zwei Sätze bei DigiKey, 90,98 € ohne Mehrwertsteuer, Stand 29.11.2026).
- **Bauweise: Burgsockel.** Die ganze Technik steckt in einem Sockel von 200 x 140 x 80 mm; die Ritterfigur steht oben drauf und ist reine Deko. So kann dein Freund die Figur frei gestalten, und die Technik passt sicher. Plan, Maße und Vorlagen: [`../hardware/sockel/`](../hardware/sockel/README.md).
- **Reihenfolge:** erst bestellen (nur mit deinem Okay), dann die echten Teile nachmessen (zehn Minuten mit einem Messschieber, Liste unten), dann passe ich den Plan an, **dann** bekommt dein Freund alles. Vorher drucken lohnt nicht: Drei Maße stehen in keiner Quelle.

## Die Teile und ihre Maße

| Teil | Maße | Quelle | Kein Löten, weil |
| --- | --- | --- | --- |
| M5Stack AtomS3 Lite (Rechner) | 24 x 24 x 9,5 mm, USB-C mit 5 V | [M5Stack](https://docs.m5stack.com/en/core/AtomS3%20Lite) | steckt auf der SPK Base |
| M5Stack Atomic SPK Base (Verstärker, Speicherkarte, Lautsprecher) | 24 x 48 x 18 mm, Lautsprecher 1 W, 8 Ω, Stecker 1,25 mm zweipolig | [M5Stack](https://docs.m5stack.com/en/atom/Atomic_SPK_Base) | Lautsprecher mit Stecker liegt bei |
| Adafruit 5296 (Platine für vier Leuchttasten) | 76,3 x 21,5 x 13 mm | [Adafruit](https://www.adafruit.com/product/5296) | Tasten über Steckkabel (JST XH), Verbindung über STEMMA QT |
| vier Leuchttasten 30 mm (Adafruit 3487 bis 3491) | Bohrung rund 30 mm, rund 38 mm Tiefe unter der Platte (32 mm mit umgebogenen Kontakten) | [Adafruit](https://www.adafruit.com/product/3489), [Händler](https://littlebirdelectronics.com.au/products/arcade-button-30mm-translucent-red) | Kontakte für Steckkabel (Adafruit 1152) |
| Adafruit 5880 (Drehgeber für die Lautstärke) | Platine 25,4 x 25,4 mm | [Adafruit](https://www.adafruit.com/product/5880) | Drehgeber ist schon aufgelötet; Kabel über STEMMA QT |
| Kabel 4528, 4210, 1152 | | Einkaufsliste | Stecker an beiden Enden |
| Adafruit 4218 (USB-C-Einbaubuchse mit 30 cm Kabel, neu seit 15:30) | Bohrung 21,5 bis 27 mm, Wand bis 16 mm | [Adafruit](https://www.adafruit.com/products/4218) | Buchse wird in die Rückwand geschraubt, Stecker innen in den AtomS3 |
| microSD-Karte, höchstens 32 GB | | | oft vorhanden |
| USB-C-Kabel und Netzteil 5 V | | | oft vorhanden |

Steckplan: AtomS3 Lite (seitlicher Anschluss) → Kabel 4528 → Tasten-Platine 5296 → Kabel 4210 → Drehgeber 5880. Jede Taste hängt mit zwei Kabelpaaren (Schalter und Licht) an der Tasten-Platine.

Beim Drehgeber ist kein Knopf dabei. Den druckt dein Freund mit (Achse nachmessen).

## Entscheidungen (Claude, 30.11.2026, 14:50, vorläufig)

- **Strom über USB-C-Kabel, kein Akku im ersten Gerät.** Ein Akku in Kinderhand bringt eigene Regeln mit (Sicherheit, Recht; keine Rechtsberatung). Im Sockel ist Platz, später einen nachzurüsten.
- **Der Lautsprecher der SPK Base bleibt drin** (Nachtrag 15:30 auf die Frage des Betreibers, ob er bedacht ist):
  - Er sitzt vorn in der Mitte hinter einem Gitter und spricht zum Kind hin, nicht zur Wand.
  - Er wird luftdicht an die Vorderwand geklemmt (Ring mit Moosgummi, kein Kleber). Der geschlossene Sockel wirkt dann wie eine kleine Box und gibt mehr Bass als das Teil allein. Andere Öffnungen (Tasten, Buchse) sitzen dicht.
  - Das Gitter ist rund ein Drittel der Membranfläche offen (37 Löcher, 3,5 mm). Weniger klingt dumpf.
  - **Das Kabel des Lautsprechers ist kurz, und seine Länge steht in keiner Quelle.** Darum sitzen AtomS3 und SPK Base jetzt vorn gleich neben dem Lautsprecher, nicht mehr hinten. Strom kommt über eine USB-C-Einbaubuchse in der Rückwand mit 30 cm Kabel innen (Adafruit 4218, neu auf der Liste). Das schont auch den AtomS3, wenn ein Kind am Kabel zieht.
  - Ist er zu dünn oder zu leise, kommt ein größerer mit demselben Stecker hinein (1,25 mm, zweipolig), wieder ohne Löten. Platz ist für bis zu 40 mm Durchmesser. Welcher, entscheide ich nach dem ersten Hören.
- **Die Speicherkarte erreicht man nur über den Deckel unten.** Sie ist ein Kleinteil und gehört nicht in Kinderhand; neue Folgen spielen Erwachsene auf.
- **Keine Schrauben an den Platinen.** Dein Freund druckt Halter zum Einklipsen. Nur der Deckel unten wird geschraubt, damit Kinder nicht an die Technik kommen.
- **Fühlringe** sind auf den Sockel abgestimmt und etwas kleiner als am Vormittag ([`../hardware/fuehlringe/`](../hardware/fuehlringe/README.md)).

## Nachmessen, sobald die Teile da sind (offen)

1. Kragen einer Leuchttaste: Außendurchmesser und Höhe über der Platte. Üblich sind 33 mm bei 30-mm-Tasten ([Händler](https://www.arcade-game-sales.com/products/sanwa-pushbutton/10503-1.html)); der Plan rechnet mit bis zu 36 mm.
2. Lautsprecher der SPK Base: Durchmesser und Tiefe.
3. Länge des Lautsprecherkabels und wo an der SPK Base Stecker und Kartenschlitz sitzen.
4. Achse des Drehgebers: Durchmesser, Form, Länge.
5. Länge der Tastenkabel bis zur Platine.

Ich schreibe dafür ein Messblatt mit Bildern, sobald die Teile unterwegs sind.

## Nicht geprüft

- Lieferbarkeit und Preise: zuletzt am 29.11.2026 gelesen. Vor dem Kauf prüfe ich sie neu.
- Ob alle Kabel lang genug sind und ob der Sockel innen genug Luft lässt. Das zeigt erst der Aufbau.
- Ob der Stecker des Lautsprechers zu anderen 1,25-mm-Lautsprechern passt (es gibt mehrere Bauformen mit diesem Maß).
- Die 5 Volt an den Datenleitungen der Tasten-Platine (bekanntes Risiko, siehe Stückliste).

## Nächste Schritte

- **Du, im Chat:** „DigiKey-Warenkorb“ schreiben. Ich prüfe die Lieferbarkeit neu und lege den Warenkorb an; bestellt wird erst nach deinem Okay. Adresse und Zahlung gibst du selbst ein.
- **Du oder dein Freund, wenn die Teile da sind:** die fünf Maße oben messen und mir schicken (Foto mit Messschieber reicht).
- **Claude:** Plan und Fühlringe an die Maße anpassen, dann bekommt dein Freund den fertigen Plan, die Vorlagen und die Fühlringe.
