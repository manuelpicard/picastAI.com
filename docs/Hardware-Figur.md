# Hardware für die Ritterfigur: was wohin kommt, ohne Löten

**Stand:** 30.11.2026, 14:50, Nachträge 15:30 (Lautsprecher) und 16:45 (vereinfacht: ohne Drehknopf, ohne Einbaubuchse), Entwurf von Claude, vorläufig. Auf das Wort des Betreibers (30.11.2026, 14:31): „sollten wir nicht erstmal die hardware komplett klären bevor ich meinen kumpel mit dem 3d druck bescheid gebe … so wenig wie möglich machen. kein löten oder so“.

> **Dieses Dokument beschreibt Prototyp 1** (M5Stack AtomS3 Lite, alles gesteckt). Er ist bestellt und läuft seit 07.12.2026. Für **Prototyp 2** (RP2040 ohne Funk, eigene Platine, seit 14.12.2026) gelten [`../hardware/platine/README.md`](../hardware/platine/README.md) und [`../hardware/sockel-treppe/README.md`](../hardware/sockel-treppe/README.md).

## Ergebnis

- **Die Teile stehen fest, und alles wird nur gesteckt.** Kein Löten, kein Werkzeug außer einem kleinen Schraubendreher für den Deckel. Gekauft wird die Liste aus [`recherche/stueckliste-stufe-1.md`](recherche/stueckliste-stufe-1.md), Abschnitt „Einkaufsliste für die Ritterfigur“ (zwei Sätze bei DigiKey, 75,18 € ohne Mehrwertsteuer, Stand 30.11.2026, 16:40).
- **Bauweise: Burgsockel.** Die ganze Technik steckt in einem Sockel von 200 x 140 x 80 mm; die Ritterfigur steht oben drauf und ist reine Deko. So kann dein Freund die Figur frei gestalten, und die Technik passt sicher. Plan, Maße und Vorlagen: [`../hardware/sockel/`](../hardware/sockel/README.md).
- **Seit 15.12.2026 für Prototyp 2 (Platine RP2040, Wunsch des Betreibers):** Steintreppe 130 × 177 mm, Podest 69 mm hoch, Kunibert oben; hinten eine Schräge mit der eingeklickten Platine, vier Tasten oben an der Schräge, USB-C und Ein/Aus unten, Loch für die Lade-LED; Akku und Lautsprecher innen; mit Skript: [`../hardware/sockel-treppe/`](../hardware/sockel-treppe/README.md).
- **Seit 07.12.2026 Variante 1 (vorläufig): ganze Figur auf rundem Sockel**, alle vier Tasten im Sockel, rund 21 cm Durchmesser und 7,5 cm hoch. Druckteile und Anleitung: [`../hardware/figur/`](../hardware/figur/README.md) und [`../hardware/sockel-rund/`](../hardware/sockel-rund/README.md). Der Burgsockel bleibt als Rückfall.
- **Reihenfolge (erledigt für Prototyp 1):** erst bestellen (nur mit deinem Okay), dann die echten Teile nachmessen (zehn Minuten mit einem Messschieber, Liste unten), dann passe ich den Plan an, **dann** bekommt dein Freund alles. Vorher drucken lohnt nicht: Drei Maße stehen in keiner Quelle.

## Die Teile und ihre Maße

| Teil | Maße | Quelle | Kein Löten, weil |
| --- | --- | --- | --- |
| M5Stack AtomS3 Lite (Rechner) | 24 x 24 x 9,5 mm, USB-C mit 5 V | [M5Stack](https://docs.m5stack.com/en/core/AtomS3%20Lite) | steckt auf der SPK Base |
| M5Stack Atomic SPK Base (Verstärker, Speicherkarte, Lautsprecher) | 24 x 48 x 18 mm, Lautsprecher 1 W, 8 Ω, Stecker 1,25 mm zweipolig | [M5Stack](https://docs.m5stack.com/en/atom/Atomic_SPK_Base) | Lautsprecher mit Stecker liegt bei |
| Adafruit 5296 (Platine für vier Leuchttasten) | 76,3 x 21,5 x 13 mm | [Adafruit](https://www.adafruit.com/product/5296) | Tasten über Steckkabel (JST XH), Verbindung über STEMMA QT |
| vier Leuchttasten 30 mm (Adafruit 3487 bis 3491) | Bohrung rund 30 mm, rund 38 mm Tiefe unter der Platte (32 mm mit umgebogenen Kontakten) | [Adafruit](https://www.adafruit.com/product/3489), [Händler](https://littlebirdelectronics.com.au/products/arcade-button-30mm-translucent-red) | Kontakte für Steckkabel (Adafruit 1152) |
| Kabel 4528, 1152 | | Einkaufsliste | Stecker an beiden Enden |
| microSD-Karte, höchstens 32 GB | | | oft vorhanden |
| USB-C-Kabel (rund 1,5 m) und Netzteil 5 V | | | oft vorhanden; das Kabel geht durch einen Schlitz in der Rückwand direkt in den AtomS3 |
| ein Kabelbinder | | | hält das Kabel innen an einer gedruckten Öse, damit Ziehen nicht am AtomS3 ankommt |

Steckplan: AtomS3 Lite (seitlicher Anschluss) → Kabel 4528 → Tasten-Platine 5296. Jede Taste hängt mit zwei Kabelpaaren (Schalter und Licht) an der Tasten-Platine.

## Entscheidungen (Claude, 30.11.2026, 14:50, vorläufig)

- **Strom über USB-C-Kabel, kein Akku im ersten Gerät.** Ein Akku in Kinderhand bringt eigene Regeln mit (Sicherheit, Recht; keine Rechtsberatung). Im Sockel ist Platz, später einen nachzurüsten.
- **Der Lautsprecher der SPK Base bleibt drin** (Nachtrag 15:30 auf die Frage des Betreibers, ob er bedacht ist):
  - Er sitzt vorn in der Mitte hinter einem Gitter und spricht zum Kind hin, nicht zur Wand.
  - Er wird luftdicht an die Vorderwand geklemmt (Ring mit Moosgummi, kein Kleber). Der geschlossene Sockel wirkt dann wie eine kleine Box und gibt mehr Bass als das Teil allein. Andere Öffnungen (Tasten, Buchse) sitzen dicht.
  - Das Gitter ist rund ein Drittel der Membranfläche offen (37 Löcher, 3,5 mm). Weniger klingt dumpf.
  - **Das Kabel des Lautsprechers ist kurz, und seine Länge steht in keiner Quelle.** Darum sitzen AtomS3 und SPK Base jetzt vorn gleich neben dem Lautsprecher, nicht mehr hinten. Strom kommt über ein gewöhnliches USB-C-Kabel durch einen Schlitz in der Rückwand; ein Kabelbinder an einer Öse innen fängt das Ziehen ab (seit 16:45; vorher Einbaubuchse Adafruit 4218).
  - Ist er zu dünn oder zu leise, kommt ein größerer mit demselben Stecker hinein (1,25 mm, zweipolig), wieder ohne Löten. Platz ist für bis zu 40 mm Durchmesser. Welcher, entscheide ich nach dem ersten Hören.
- **Die Speicherkarte erreicht man nur über den Deckel unten.** Sie ist ein Kleinteil und gehört nicht in Kinderhand; neue Folgen spielen Erwachsene auf.
- **Keine Schrauben an den Platinen.** Dein Freund druckt Halter zum Einklipsen. Nur der Deckel unten wird geschraubt, damit Kinder nicht an die Technik kommen.
- **Fühlringe** sind auf den Sockel abgestimmt und etwas kleiner als am Vormittag ([`../hardware/fuehlringe/`](../hardware/fuehlringe/README.md)).

## Bestellt (30.11.2026, Wort des Betreibers: „ok habs bestellt“)

- Zwei Sätze laut Einkaufsliste ([`recherche/stueckliste-stufe-1.md`](recherche/stueckliste-stufe-1.md)).
- Dazu zwei microSD-Karten mit 16 GB, Class 10, aus einem anderen Laden. Der Laden der Einkaufsliste führt nur Industrie-Karten, die ein Vielfaches kosten.

## Nachmessen, sobald die Teile da sind (offen)

Kein Messschieber nötig. Am einfachsten: jedes Teil neben ein Lineal legen, von oben und von der Seite fotografieren, die Fotos in den Chat schicken. Ich lese die Maße ab und frage nur nach, wenn etwas nicht zu sehen ist.

1. **Eine Leuchttaste**, zusammengebaut: von der Seite (Höhe des Rands über dem Gewinde, Länge unter dem Rand) und von oben (Durchmesser des Rands). Üblich sind 33 mm Rand bei 30-mm-Tasten ([Händler](https://www.arcade-game-sales.com/products/sanwa-pushbutton/10503-1.html)); der Plan rechnet mit bis zu 36 mm.
2. **Lautsprecher** mit Kabel: Durchmesser, Tiefe und wie lang das Kabel ist.
3. **SPK Base mit AtomS3** von allen vier Seiten: wo Lautsprecher-Stecker, Kartenschlitz, USB-C und der seitliche Anschluss sitzen.

Nicht mehr nötig: die Länge der Tastenkabel. Adafruit nennt 20 cm ([Adafruit, Arcade Buttons](https://learn.adafruit.com/arcade-buttons.md?view=all)), das reicht im Sockel überall hin.

## Nachtrag 30.11.2026, 16:45: vereinfacht (Claude im Chat, vorläufig)

Auf die Fragen des Betreibers (16:33 bis 16:38): „113 euro hört sich krass viel an“, „so viel verschiedene teile“, „könnte ich das alles wirklich selbst zusammenstecken?“, „ist das wirklich die beste option … nicht nur im sinne vom prototyp“.

- **Weg: Drehknopf (Adafruit 5880 und Kabel 4210).** Die Lautstärke geht über die Tasten: Erzähltaste gedrückt halten und dabei Schwert drücken = leiser, Laterne = lauter, je Druck eine Stufe, nie über die Obergrenze. Lässt man die Erzähltaste danach los, gilt das nicht als „Was hat Kunibert dabei?“. Fehlt der Knopf später doch, steckt er sich ohne Umbau an die Tasten-Platine; nur ein Loch kommt dazu.
- **Weg: USB-C-Einbaubuchse (Adafruit 4218, 11,04 € je Stück).** Ich hatte sie um 15:30 für die Haltbarkeit dazugenommen, ohne nach einem Weg ohne Teil zu suchen. Ein Schlitz und ein Kabelbinder leisten dasselbe.
- **Bleibt: zwei Sätze.** Ein Satz kostet 37,59 € und liegt unter 75 €; dann kommen 25 € Versand dazu (62,59 €). Zwei Sätze kosten 75,18 € ohne Versand, also 12,59 € mehr für ein ganzes zweites Gerät als Ersatz.
- **Bleibt: Tasten-Platine 5296 mit den Kabelpaaren.** Am AtomS3 auf der SPK Base sind nur zwei Anschlüsse frei; vier Tasten mit Licht gehen ohne Löten nur über diese Platine.

**Die Regel ab jetzt:** Jedes Teil auf der Liste hat einen Satz „Fällt es weg, geht … nicht“. Steht dort nur „schöner“ oder „robuster“, kommt es nicht auf die Liste, bevor ein Weg ohne Teil geprüft ist.

| Teil | Fällt es weg, geht … nicht |
| --- | --- |
| AtomS3 Lite | gar nichts: Er ist der Rechner |
| Atomic SPK Base mit Lautsprecher | Ton und Speicherkarte |
| Tasten-Platine 5296 und Kabel 4528 | die vier Leuchttasten (nur zwei Anschlüsse frei) |
| vier Leuchttasten und Kabelpaare 1152 | das Mitentscheiden und das Licht, das zeigt, wann man drücken darf |

### So steckst du es zusammen (Kurzfassung; mit Bildern, sobald die Teile da sind)

Kein Werkzeug, kein Löten. Rund 30 bis 45 Minuten je Gerät, das meiste davon sind die Kabel an den Tasten.

1. AtomS3 Lite oben auf die SPK Base drücken, bis er sitzt.
2. Lautsprecher in die SPK Base stecken, microSD-Karte einschieben.
3. Die vier Tasten von oben in die Löcher drücken, unten den Ring von Hand festdrehen.
4. An jede Taste zwei Kabelpaare: eins auf die zwei Schalter-Kontakte, eins auf die zwei Licht-Kontakte (Flachstecker aufschieben). Das ist das Fummeligste.
5. Die anderen Enden der Kabelpaare in die Tasten-Platine stecken (SWITCH1 bis 4 für die Schalter, LED1 bis 4 für das Licht); die Stecker passen nur in einer Richtung. Leuchtet eine Taste nicht, den Licht-Stecker an der Taste andersherum aufstecken. Das ist normal: Adafruit schreibt, dass die Richtung des Lichts nicht markiert ist und von Taste zu Taste anders sein kann; ein Vorwiderstand ist in der Taste schon eingebaut ([Adafruit, Arcade Buttons](https://learn.adafruit.com/arcade-buttons?view=all), am 30.11.2026 gelesen).
6. Kabel 4528 vom seitlichen Anschluss des AtomS3 zur Tasten-Platine.
7. USB-Kabel durch den Schlitz hinten, mit dem Kabelbinder an der Öse festmachen, in den AtomS3 stecken.

### Prototyp und späteres Gerät

Diese Teile sind die beste Wahl für **jetzt**, nicht für ein Gerät im Laden. Fertige Module kosten mehr und brauchen mehr Platz als eine eigene Platine.

- **Jetzt (Prototyp):** fertige Module zum Stecken. Ziel: Geschichten, Tasten und Klang am echten Gerät prüfen, ohne Löten und ohne eigene Platine.
- **Später (Seriengerät):** eine eigene Platine mit einem Chip ohne Funk (seit 14.12.2026 RP2040, vorher war hier derselbe Chip ESP32-S3 geplant), Verstärker und Kartenschlitz, dazu Tasten und Lautsprecher, gespritztes Gehäuse. Teilekosten je Gerät deutlich unter denen des Prototyps (Einschätzung, ohne Angebot). Dafür braucht es einen Elektronik-Entwickler oder einen Fertiger, Prüfungen für Spielzeug (Sicherheit von Spielzeug, elektrische Sicherheit; keine Rechtsberatung) und eine Stückzahl.
- **Warum der Prototyp trotzdem richtig ist:** Die Abenteuer-Logik ist auf beiden Chips dieselbe Datei. Was jetzt gebaut und getestet wird (Abenteuer-Logik, Karte, Ton), geht auf die eigene Platine mit. Neu sind nur die Treiber und die Anschlussbelegung.
- **Geprüft und verworfen (29.11. und 30.11.2026):** kleine Tasten von M5Stack an einem Verteiler (klein, laut, Licht unklar); fertige Geräte mit Lautsprecher und Tasten von M5Stack (haben ein Mikrofon oder einen Bildschirm, die Tasten sind klein); Spieler für Kinder mit fertigen Tasten (spielen nur Listen ab, keine Entscheidungen).

## Nachtrag 07.12.2026, 12:45: Teile da (Claude im Chat, vorläufig)

- **Geliefert laut Foto des Betreibers (07.12.2026, 12:34):** neun Beutel von DigiKey, Positionen 1 bis 9, je 2 Stück: Tasten-Platine 5296, Kabelpaare 1152, Kabel 4528 (Grove auf STEMMA QT), Leuchttasten rot (3489), weiß (3491), gelb (3488) und grün (3487), AtomS3 Lite (C124), Atomic SPK Base (A098). Das sind alle neun Zeilen der Bestellung vom 30.11.2026. Die zwei microSD-Karten kamen aus einem anderen Laden; ob sie da sind: offen.
- **Firmware aufspielen ohne ESP-IDF:** Die CI legt jetzt eine fertige Datei ab; Anleitung in [`../firmware/esp32-s3/README.md`](../firmware/esp32-s3/README.md), Abschnitt „Aufspielen ohne ESP-IDF“.
- **Belegung der Tasten an der Platine** (wie in der Firmware): SWITCH1/LED1 weiß (Erzähltaste), SWITCH2/LED2 rot (Schwert), SWITCH3/LED3 grün (Schild), SWITCH4/LED4 gelb (Laterne).
- **Zum ersten Ausprobieren ohne Sockel:** alles lose auf dem Tisch stecken (Schritte 1, 2, 4, 5, 6 oben), die Tasten liegen lassen statt einschrauben. Das Nachmessen (Abschnitt oben) geht davor oder danach.

## Nachtrag 07.12.2026, 15:15: erster Aufbau läuft (Claude im Chat, vorläufig)

- **Am Tisch aufgebaut und gespielt (Betreiber):** AtomS3 Lite auf Atomic SPK Base, Lautsprecher, Karte mit Tag 1 und 2, vier Tasten an der Platine 5296, Kabel 4528 in die weiße Buchse unter dem USB-C des AtomS3. Tag 1 läuft, alle vier Tasten leuchten, Drücken wirkt, Stimme normal, Lautstärke Stufe 8 „ok“.
- **Für die Bauanleitung:**
  - Der AtomS3 sitzt so auf der Base, dass sein USB-C nach außen zeigt, weg vom Lautsprecher-Teil; andersherum passt er nicht.
  - Die Flachstecker an den Tasten **bis zum Anschlag** aufschieben. Halb aufgesteckt bleibt die Taste dunkel oder reagiert nicht (so am 07.12. passiert).
  - Je Taste zwei Fahnen für den Schalter und zwei für das Licht; welches Paar welches ist, steht bei Adafruit nicht im Text. Bleibt eine Taste dunkel: an der Taste die zwei Licht-Stecker tauschen, sonst die beiden Paare. Am Schalter ist die Richtung egal.
  - Die weißen Stecker an der Platine sitzen sehr stramm: am Plastik greifen, Platine festhalten, wackelnd ziehen. Umstecken lieber an den Tasten.
  - Die lose Stiftleiste der Platine 5296 wird nicht gebraucht.
- **Firmware:** Karten, die CMD59 ablehnen, gehen seit PR #255; lauter seit PR #256; Suche der Platine und Protokoll beim Start seit PR #259. Aufgespielt im Browser, siehe [`../firmware/esp32-s3/README.md`](../firmware/esp32-s3/README.md), „Aufspielen ohne ESP-IDF“.
- **Offen:** Maße der echten Teile (Fotos neben Lineal), Loch der gelben Taste (laut Etikett 33 mm).

## Nicht geprüft

- Lieferbarkeit und Preise: am 30.11.2026 um 16:40 im Warenkorb bei DigiKey gelesen (alle „Sofort“).
- Ob die 75 € für den kostenlosen Versand mit oder ohne Mehrwertsteuer zählen; 75,18 € liegen in beiden Fällen darüber, aber knapp.
- Ob alle Kabel lang genug sind und ob der Sockel innen genug Luft lässt. Das zeigt erst der Aufbau.
- Ob der Stecker des Lautsprechers zu anderen 1,25-mm-Lautsprechern passt (es gibt mehrere Bauformen mit diesem Maß).
- Die 5 Volt an den Datenleitungen der Tasten-Platine (bekanntes Risiko, siehe Stückliste).

## Nächste Schritte

- ~~**Du, im Chat:** „DigiKey-Warenkorb“ schreiben.~~ Erledigt: Die Teile sind da, Prototyp 1 läuft seit 07.12.2026.
- **Du oder dein Freund, wenn die Teile da sind:** die fünf Maße oben messen und mir schicken (Foto mit Messschieber reicht).
- **Claude:** Plan und Fühlringe an die Maße anpassen, dann bekommt dein Freund den fertigen Plan, die Vorlagen und die Fühlringe.
