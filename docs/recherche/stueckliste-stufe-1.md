# Stückliste für Stufe 1 (Grundgerät ohne Mikrofon): erste Sichtung

**Stand:** 29.11.2026, 19:25, Claude im Chat. Gehört zu Punkt N1129-1150-d der Arbeitsliste. **Für den Kauf gilt der Abschnitt „Einkaufsliste für die Ritterfigur“ (Nachtrag 19:25).** Die Abschnitte davor zeigen den Weg dorthin: Teil 1 von 12:40 (Händlerseiten von BerryBase), der Aufbau in der Ritterfigur von 15:15 und 18:30. Kein Kauf: Bestellen nur nach Bestätigung des Betreibers im Chat, und vorher wird die Lieferbarkeit neu geprüft.

> **Für Prototyp 2 gilt diese Liste nicht:** Seine Teile stehen in [`../../hardware/platine/README.md`](../../hardware/platine/README.md) (bestellt am 15.12.2026). Die Einkaufsliste hier gehört zu Prototyp 1; gekauft und aufgebaut ist er seit 07.12.2026.

## Nachtrag 14.12.2026, 19:59: Entschieden

Wort des Betreibers: „Ok dann das neue Setup so wie du es Vorschlägst, auch mit leuchte“. Damit gilt der Vorschlag unten, mit Licht in den Tasten. Platine: [`../../hardware/platine/README.md`](../../hardware/platine/README.md), Firmware: [`../../firmware/rp2040/`](../../firmware/rp2040/README.md). Nichts gekauft.

## Nachtrag 14.12.2026: Hardware mit Blick auf die Serie (kleinere Tasten, Chip ohne Funk, lauterer Lautsprecher)

Anlass: Frage des Betreibers im Chat (14.12.2026, 17:23 und 17:24): Was schlägt Claude als Produktentwickler vor, und zwar so, dass es auch für eine Massenbestellung Sinn ergibt? Empfehlung von Claude, **vorläufig**. Nichts gekauft. Keine Rechtsberatung.

**Kern:** Für die Serie zählt nicht, was es als Bastelteil gibt, sondern was auf eine eigene Platine passt. Dann werden alle drei Wünsche billig.

| Wunsch | Serie (eigene Platine) | Stückpreis ab, LCSC (Abruf 14.12.2026, ohne Staffel) |
| --- | --- | --- |
| Gehirn ohne Funk | RP2040 (wie am 12.12. empfohlen); RP2350A nur, wenn mehr Speicher nötig wird | RP2040 0,73 US-$ (Abruf 11.12.); RP2350A 1,15 US-$, 7 437 auf Lager ([Seite](https://www.lcsc.com/product-detail/C42411118.html)) |
| Lauterer Lautsprecher | 4-Ω-Lautsprecher mit 3 W statt des kleinen 8-Ω-Würfels mit 1 W, in einer geschlossenen Kammer im Sockel | rund 40 mm, 3 W, 4 Ω: 1,13 US-$ ([INGHAi GSPK4020057TN-4R3W](https://lcsc.com/product-detail/Speakers_INGHAi-GSPK4020057TN-4R3W_C3012621.html)); fertige Box 50 × 45 × 22 mm, 3 W, 4 Ω: 1,32 US-$ ([INGHAi GSPK504522BOX](https://www.lcsc.com/product-detail/C22447098.html)) |
| Kleinere Tasten | Taster 12 × 12 mm auf der Platine, darüber gedruckte oder später gespritzte Kappen (rund 20 bis 25 mm), je eine kleine Farb-LED darunter | Preis der Taster offen (Einschätzung: Cent-Bereich) |

- **Der Lautsprecher ist in der Serie nicht teuer.** Teuer sind nur die fertigen Bastel-Lautsprecher im Laden. Mehr Lautstärke bringt vor allem: 4 Ω statt 8 Ω am Verstärker (nach meinem Wissen fast doppelte Leistung bei 5 V), größere Membran und eine dichte Kammer im Sockel. Den Platz dafür schaffen die flachen Tasten.
- **Flache Tasten machen den Sockel kleiner.** Die Arcade-Tasten bauen rund 5 cm tief. Taster auf der Platine bauen rund 1 cm. Die Taste bleibt für Kinderhände groß genug, wenn die Kappe 20 bis 25 mm hat (Einschätzung).
- **Speicherkarte bleibt**, aber innen hinter dem verschraubten Boden, nicht von außen erreichbar (Kleinteile, Spielzeugnorm; offen).
- **Teilekosten Elektronik je Gerät:** rund 4 bis 6 US-$ ohne Akku und Gehäuse (Schätzung, nicht mit Angebot geprüft).
- **Offen, später zu entscheiden:** Strom aus 3 × AA oder Akku. Batterien sind einfacher bei Prüfung und Versand (Einschätzung); ein Akku braucht eine Ladeschaltung und Prüfungen für den Transport.

**Weg zum nächsten Prototyp (vorläufig):**

1. **Sofort, fast ohne Geld:** Am jetzigen Aufbau nur den Lautsprecher tauschen (4 Ω, 3 W, rund 40 mm, Stecker 1,25 mm zweipolig) und im Sockel eine geschlossene Kammer vorsehen. Damit hört der Betreiber, wie viel das bringt. Der Verstärker NS4168 der SPK Base kann nach meinem Wissen 4 Ω treiben (offen, Datenblatt prüfen).
2. **Prototyp 2 = Vorläufer der Serie:** eine eigene Platine mit RP2040, Verstärker, Kartenslot, vier Tastern mit LED und Lautsprecher-Anschluss, bestückt vom Platinenfertiger (zum Beispiel JLCPCB), damit niemand lötet. Claude entwirft die Platine und zieht die Firmware auf den RP2040 um (Pico-SDK; `kb_abenteuer.c` und `kb_karte.c` bleiben). Kosten für 5 bestückte Platinen: offen, vor der Bestellung mit Angebot prüfen. Bestellt wird nur mit Okay des Betreibers.
3. **Zwischenschritt für die Firmware:** ein Raspberry Pi Pico (RP2040, ohne Funk, 4,10 € bei BerryBase am 11.12.) am Tisch, damit die Firmware schon läuft, bevor die Platine kommt.

**Nicht geprüft:** Preise der Taster, LEDs und des Verstärkers MAX98357A bei LCSC (Seiten nannten keinen Preis); Leistung des NS4168 an 4 Ω; Platz für eine Kammer im Steinsockel; Staffelpreise; Lieferzeiten; Prüfkosten.

## Nachtrag 12.12.2026: Chip ohne Funk fürs Seriengerät?

Anlass: Seit 12.12.2026, 17:05 gibt es keinen Live-Modus mehr; das Gerät bleibt dauerhaft ohne WLAN und Bluetooth (Wort des Betreibers, [`../Produkt-Richtung-C.md`](../Produkt-Richtung-C.md), Nachtrag). Recherche von Claude, Empfehlung vorläufig. Nichts gekauft. Keine Rechtsberatung.

**Empfehlung (vorläufig):** Der Prototyp bleibt der AtomS3 Lite; die Teile sind da, und die Firmware des Grundgeräts enthält keinen Code für Funk (CI-Job `build-stufe1`). Fürs Seriengerät ist ein Chip ohne Funk die bessere Wahl, am ehesten der **RP2040** (Raspberry Pi) auf einer eigenen Platine. Er reicht leicht: Der Ton auf der Karte ist WAV, mono, 16 Bit, 24 000 Hz (`abenteuer/karte.mjs`), also rund 48 KB je Sekunde von der Speicherkarte. Das schaffen Speicherkarte über SPI und Ton über I2S auf dem RP2040 ohne Mühe (Einschätzung). Ein MP3-Dekoder ist nicht nötig.

| Chip | Funk | Preis ab, LCSC (Abruf 11.12.2026, Stückpreis, ohne Staffel) | Was noch dazukommt |
| --- | --- | --- | --- |
| RP2040 | keiner | 0,73 US-$ (42 014 Stück auf Lager), [Seite](https://www.lcsc.com/product-detail/C2040.html); Raspberry Pi nannte ab 0,70 US-$ bei Großabnahme ([Tom's Hardware](https://tomshardware.com/news/raspberry-pi-offers-rp2040-direct)) | externer Flash-Speicher und Quarz (je einige Cent, Preis offen) |
| ESP32-S3FN8 (der Chip im AtomS3 Lite, mit 8 MB Flash im Gehäuse) | WLAN und Bluetooth | 2,37 US-$ (5 467 Stück), [Seite](https://www.lcsc.com/product-detail/C2913196.html) | Antennenteil auf der Platine oder Modul |
| ESP32-S3-MINI-1-N8 (fertiges Funkmodul) | WLAN und Bluetooth | 3,17 US-$ (7 960 Stück), [Seite](https://www.lcsc.com/product-detail/C2913206.html) | nichts, aber Funkprüfung des Moduls gilt nur fürs Modul |

Zum Ausprobieren am Tisch: Raspberry Pi Pico (RP2040, ohne Funk) bei BerryBase 4,10 € inkl. MwSt., sofort verfügbar, über 100 Stück ([Seite](https://www.berrybase.de/raspberry-pi-pico-rp2040-mikrocontroller-board), Abruf 11.12.2026). Achtung: Der „Pico W“ hat WLAN, der nicht.

**Was ein Chip ohne Funk bringt:**

- **Geld:** rund 1,50 bis 2,50 US-$ je Gerät beim Chip (Schätzung aus den Preisen oben, ohne Staffelpreise).
- **Versprechen:** „kein Funk“ stimmt dann auch an der Hardware, nicht nur in der Software. Das ist für Eltern und Packung leichter zu erklären.
- **Prüfung (Einschätzung, keine Rechtsberatung, offen):** Ein Gerät mit Funkchip fällt in der EU nach meinem Wissen unter die Funkanlagen-Richtlinie (RED, 2014/53/EU), auch wenn die Firmware den Funk nie einschaltet; der Leitfaden der Kommission zählt Bauteile schon dann als Funkanlage, wenn sie nach dem Einbau senden oder empfangen können (Guide to the RED, 19.12.2018, Abschnitt 1.6.3.9, [PDF](https://ec.europa.eu/docsroom/documents/33162/attachments/1/translations/en/renditions/pdf)). Ob ein dauerhaft abgeschalteter Funk daran etwas ändert, steht im gelesenen Teil nicht. Ohne Funkchip blieben nach meinem Wissen EMV- und Spielzeug-Richtlinie, keine Funkprüfung. Das kann bei der Zulassung spürbar Geld und Zeit sparen.

**Was es kostet:** Die Firmware muss auf den RP2040 umziehen (Pico-SDK statt ESP-IDF). Die Abenteuer-Logik (`kb_abenteuer.c`) und Speicherkarte, Ton und Stand (`kb_karte.c`) sind reines C und ziehen fast unverändert mit. Neu zu schreiben sind die Treiber: Speicherkarte (SPI und FAT), Ton (I2S über PIO), Tasten-Platine (I2C), Schlafen und Wecken. Dazu eine eigene Platine; die gibt es für das Seriengerät ohnehin. Einschätzung: einige Tage Arbeit für Claude, dann ein Test am echten Board.

**Verworfen:** fertige MP3-Module (zum Beispiel DFPlayer Mini) allein, ohne Rechner. Sie spielen Titel auf Tastendruck, können aber keine Geschichte verzweigen und nichts über den Stand merken. Billige Audio-Chips aus Spielzeug (zum Beispiel von JieLi) sind nach meinem Wissen noch billiger, haben aber geschlossene Werkzeuge und wenig Doku; Preise nicht geprüft.

**Wann:** erst, wenn das Seriengerät geplant wird. Bis dahin bleibt der AtomS3 Lite, und die CI wacht darüber, dass kein Funk-Code in die Firmware kommt.

## Ergebnis

- **Der Raspberry Pi 5 wird für Stufe 1 nicht gebraucht.** Er war der Prototyp für das Gerät mit Mikrofon (Live-Modus, ruht).
- **Das erste Gerät** ist ein Aufbau zum Zusammenstecken in einer gedruckten Ritterfigur: AtomS3 Lite auf Atomic SPK Base, vier Leuchttasten über eine Tasten-Platine (seit 30.11.2026, 16:45 ohne Drehknopf). Niemand muss löten.
- **Die Teile dürfen bestellt werden** (Claude im Chat, 29.11.2026, 15:15, vorläufig): Der Freund des Betreibers braucht sie in der Hand, bevor er die Figur zeichnet. Das weicht von der Regel von 12:40 ab (erst kaufen, wenn der Ton am Rechner läuft). Wann bestellt wird, entscheidet der Betreiber.
- **Ein Laden, zwei vollständige Sätze** (Claude im Chat, 29.11.2026, 19:00, vorläufig): alles bei DigiKey, seit 30.11.2026, 16:45 ohne Drehknopf: 75,18 € ohne Mehrwertsteuer. Einzelheiten im Abschnitt „Einkaufsliste für die Ritterfigur“.

## Variante A: zusammenstecken, ohne Löten (Empfehlung für das erste Gerät)

| Teil | Wofür | Preis bei BerryBase | Status am 29.11.2026 | Quelle |
| --- | --- | --- | --- | --- |
| M5Stack AtomS3 Lite (ESP32-S3, 8 MB Flash, eine Taste, USB-C) | Rechner des Geräts; die eingebaute Taste als Erzähltaste | 11,90 € | sofort verfügbar, 100 oder mehr Stück, 1 bis 3 Tage | Q1 |
| M5Stack Atomic SPK Base (Verstärker NS4168, Steckplatz für microSD, Kopfhörerbuchse) mit Lautsprecher 1 W / 8 Ω | Ton und Speicherkarte; wird unter den AtomS3 Lite gesteckt | 9,90 € | sofort verfügbar, 1 bis 3 Tage (Stückzahl je nach Abruf 22 bis 58) | Q2 |
| microSD-Karte | Folgen als Tondateien | offen | offen | – |
| USB-C-Kabel | Strom und Aufspielen | offen (oft vorhanden) | – | – |
| Drei Wahltasten zum Stecken | Schwert, Schild, Laterne | offen | offen | – |

- Laut Händlerseite passt die Atomic SPK Base zum Atom Lite und zum AtomS3 Lite, nicht zum Atom Matrix (Q2, Q3). Ein Mikrofon nennt die Seite nicht.
- **Offen: die drei Wahltasten.** Der AtomS3 Lite hat nach meinem Wissen neben den Stiften für die Base nur einen Steckanschluss mit zwei freien Leitungen. Drei Tasten bräuchten dann einen kleinen Verteiler zum Stecken (zum Beispiel einen I2C-Baustein von M5Stack mit Tasten-Einheiten, die auch leuchten können). Welche Teile das genau sind und ob sie lieferbar sind, ist nicht geprüft. Das klärt Teil 2 mit den Datenblättern.
- Summe der zwei geprüften Teile: 21,80 € ohne Versand. Mit Karte und Tasten geschätzt 35 bis 50 €.

## Variante B: Einzelteile, näher am späteren Seriengerät (mit Löten)

| Teil | Wofür | Preis bei BerryBase | Status am 29.11.2026 | Quelle |
| --- | --- | --- | --- | --- |
| Espressif ESP32-S3-DevKitC-1-N16R8 | Rechner des Geräts; für diesen Aufbau ist die Firmware im Repo geschrieben | 22,90 € | sofort verfügbar, 79 Stück, 1 bis 3 Tage; ob die Stiftleisten angelötet sind, sagt die Seite nicht | Q4 |
| Alternative: Waveshare ESP32-S3-DEV-KIT 1U-N16R8, gleiche Belegung | wie oben | 13,90 € | „ohne Header“ auf Lager (24 Stück), „mit Header“ nicht verfügbar (Suchergebnis, Seite nicht ganz gelesen) | Q5 |
| Adafruit I2S-Verstärker MAX98357A | Ton | 5,90 € | Status nicht gelesen | Q6 |
| Adafruit microSD-Breakout (3 V) | Speicherkarte | 4,30 € | Status nicht gelesen | Q6 |
| Lautsprecher 3 W / 4 Ω | Ton | offen | offen | – |
| Arcade-Taster 60 mm mit Licht (LED für 12 V) | große Tasten für Kinderhände | 3,60 € je Stück | grün und weiß sofort verfügbar, rot nicht | Q7 |
| Steckbrett, Kabel, Akku mit Ladeschaltung | Aufbau und Strom | offen | offen | – |

- Variante B braucht Löten (Stiftleisten, Lautsprecher, Taster) und einen Schaltplan. Sie lohnt sich erst, wenn Variante A zeigt, dass das Gerät so gewollt ist.
- Die Taster-LEDs sind für 12 V gedacht; ob sie am Gerät mit 5 V hell genug leuchten, ist offen.

## Variante A in der Ritterfigur (Nachtrag 29.11.2026, 15:15 und 18:30)

Wort des Betreibers (29.11.2026, 14:56): Ein Freund druckt die Ritterfigur mit dem 3D-Drucker, die Hardware kommt hinein. Darum hat Variante A jetzt richtige Tasten (Claude, vorläufig). Die ganze Liste mit Mengen, Läden, Steckplan und Maßen für die Figur steht im Projektdokument `claude/stand-2026-11-29-hardware-prototyp-figur.md` (claude.ai, Projekt „Ritter Kunibert“); hier das Wichtigste.

| Teil | Wofür |
| --- | --- |
| M5Stack AtomS3 Lite (C124), zwei Stück | der Rechner; der zweite ist Ersatz |
| M5Stack Atomic SPK Base (A098) | Verstärker, Steckplatz für die Speicherkarte, kleiner Lautsprecher liegt bei |
| Adafruit 5296 (LED Arcade Button 1x4, STEMMA QT) | Platine für vier Leuchttasten, spricht über zwei Leitungen (I2C) |
| vier Arcade-Tasten 30 mm mit LED (Adafruit 3491, 3489, 3487, 3488) | Erzähltaste weiß, Schwert rot, Schild grün, Laterne gelb (bis 19:00: Schild blau mit Adafruit 3490; die blaue Taste war bei DigiKey nicht lieferbar) |
| Kabel Adafruit 4528 und 1152 | Grove auf STEMMA QT, Tastenkabel |
| microSD-Karte, höchstens 32 GB | die Folgen als Tondateien |

Summe am 29.11.2026, 15:15: rund 80 € aus zwei Läden (Schätzung aus dem Projektdokument). Das ist überholt, siehe „Einkaufsliste für die Ritterfigur“. Kein Akku in der ersten Figur: Strom über USB-C.

Am 29.11.2026 gegen 15:20 in dieser Runde selbst geöffnet:

- **Pins:** Die Atomic SPK Base belegt mit dem AtomS3 alle sechs unteren Anschlüsse: Ton über G5 (Takt), G38 (Daten) und G39 (Wortwahl), Speicherkarte über G7 (Takt), G8 (MISO) und G6 (MOSI), ohne eigene Auswahlleitung ([M5Stack, Atomic SPK Base](https://docs.m5stack.com/en/atom/Atomic_SPK_Base); die [Anleitung](https://docs.m5stack.com/en/arduino/projects/atomic/atomic_spk_base) zeigt es mit dem AtomS3R). Frei bleibt nur der seitliche Anschluss (G1, G2). Tasten mit Licht gehen darum nur über I2C.
- **Lieferbarkeit bei BerryBase:** AtomS3 Lite 11,90 €, „Sofort verfügbar · 100+ Stück“ ([Seite](https://www.berrybase.de/m5stack-atoms3-lite-esp32s3-dev-kit)); Atomic SPK Base 9,90 €, „Sofort verfügbar · 57 Stück“, Lautsprecher 1 W liegt bei ([Seite](https://www.berrybase.de/m5stack-atomic-spk-base-ns4168-i2s-audio-microsd-3-5mm-anschluss-kompatibel-mit-atom-lite-s3)). Das Abrufwerkzeug liefert Shop-Seiten als Zusammenfassung; Bestände sind Hinweise.
- **Verworfen:** drei M5Stack Unit Key (4,90 €) an einem M5Stack PbHUB (9,50 €), beides bei BerryBase lieferbar. Es wäre ein Laden weniger, aber die Tasten sind klein und klicken laut, und ob der PbHUB das Licht der Unit Key schaltet, steht in keiner Quelle. Für eine Figur sind die großen Leuchttasten besser.

Die Firmware für diesen Aufbau: [`firmware/esp32-s3/README.md`](../../firmware/esp32-s3/README.md), Abschnitt „Stufe 1“ (Teil 1 von 3 fertig).

## Einbau in die Figur (Nachtrag 30.11.2026, 14:50)

Wohin jedes Teil kommt, welche Maße es hat und was vor dem Druck gemessen wird: [`../Hardware-Figur.md`](../Hardware-Figur.md) und [`../../hardware/sockel/`](../../hardware/sockel/README.md). Alles wird gesteckt, nichts gelötet. Neu dazu: Den Knopf für den Drehgeber druckt der Freund mit (beim Adafruit 5880 ist keiner dabei, laut Adafruit-Seite).

## Einkaufsliste für die Ritterfigur (Nachtrag 29.11.2026, 19:25)

**Woher die Zahlen kommen:** Claude hat sie am 29.11.2026 zwischen 18:55 und 19:06 im Browser des Betreibers auf digikey.de gelesen (Warenkorb und Artikelseiten) und im Projektdokument `claude/stand-2026-11-29-hardware-prototyp-figur.md`, Nachtrag 19:05, festgehalten. In der Sitzung, die diesen Abschnitt schreibt, sind die Seiten **nicht** neu geöffnet worden. Vor einem Kauf wird alles neu geprüft.

Entscheidungen von Claude im Chat (29.11.2026, 19:00, vorläufig):

- **Alles in einer Bestellung bei DigiKey.** DigiKey hat auch den AtomS3 Lite und die Atomic SPK Base. Ein zweiter Laden ist nicht nötig.
- **Zwei vollständige Sätze.** DigiKey liefert nach Deutschland ab 75 € kostenlos, darunter kostet der Versand 25 € ([Lieferzeit und Kosten](https://www.digikey.de/de/help-support/delivery-information/delivery-time-and-cost)). Ein Satz kostet 45,49 € und läge darunter. Zwei Sätze kosten 90,98 €, also rund 20 € mehr als ein Satz mit Versand. Dafür gibt es einen Satz zum Messen für die Figur, einen zum Aufspielen der Firmware und für jedes Teil Ersatz.
- **Der Schild ist grün statt blau.** Die blaue Taste (Adafruit 3490) zeigte „Auf Lager: 0“. Belegung: 1 Erzähltaste weiß, 2 Schwert rot, 3 Schild grün, 4 Laterne gelb. Die Firmware richtet sich nach der Nummer, nicht nach der Farbe.

| DigiKey-Nummer | Teil | Wofür | Menge | Preis je Stück ohne MwSt. | Bestand laut Seite |
| --- | --- | --- | --- | --- | --- |
| 1528-5296-ND | Adafruit 5296, LED Arcade Button 1x4 (STEMMA QT) | Platine für vier Leuchttasten, spricht über I2C | 2 | 8,83 € | 33 Stück (knapp) |
| 1528-4528-ND | Adafruit 4528, Kabel Grove auf STEMMA QT | verbindet Tasten-Platine und AtomS3 Lite | 2 | 1,73 € | 391 Stück (britische Seite) |
| 1528-2208-ND | Adafruit 1152, Kabelpaare, 10er-Pack | von den Tasten zur Platine; 8 von 10 werden gebraucht | 2 | 4,39 € | 823 Stück |
| 1528-2318-ND | Adafruit 3491, Leuchttaste 30 mm, klar (weiß) | Erzähltaste | 2 | 2,22 € | offen (im Warenkorb als lieferbar gezeigt) |
| 1528-2316-ND | Adafruit 3489, Leuchttaste 30 mm, rot | Schwert | 2 | 2,22 € | 292 Stück |
| 1528-2321-ND | Adafruit 3487, Leuchttaste 30 mm, grün | Schild | 2 | 2,22 € | 65 Stück |
| 1528-2420-ND | Adafruit 3488, Leuchttaste 30 mm, gelb | Laterne | 2 | 2,22 € | 9 Stück (knapp) |
| 2221-C124-ND | M5Stack AtomS3 Lite | der Rechner | 2 | 7,10 € | 1.315 Stück |
| 2221-A098-ND | M5Stack Atomic SPK Base, mit Lautsprecher 1 W | Verstärker und Steckplatz für die Speicherkarte | 2 | 6,66 € | 27 Stück |
| | **Summe für zwei Sätze** (seit 30.11.2026, 16:45) | | | **75,18 €** | |

Mit 19 % Mehrwertsteuer sind das rund 108 € (gerechnet, nicht von der Seite).

Nicht in der Bestellung: je Satz eine microSD-Karte mit höchstens 32 GB und ein USB-C-Kabel mit Datenleitung. Beides ist oft vorhanden. Bei BerryBase kostete eine SanDisk Ultra microSDHC 32 GB am 29.11.2026 gegen 19:07 17,90 € und der Versand 4,95 € (im Browser des Betreibers gelesen, hier nicht neu geöffnet).

Verworfen (29.11.2026, 19:25, Claude im Chat, vorläufig): ein Satz mit Ersatz nur für die wichtigsten Teile (77,26 €) und dazu die blaue Taste von BerryBase. Das spart rund 14 € ohne Mehrwertsteuer, braucht für die blaue Taste aber einen zweiten Laden, und BerryBase nennt für sie ein anderes Einbaumaß (28 mm, Adafruit rund 30 mm). Zwei gleiche Sätze sind einfacher.

Bekanntes Risiko: Die Tasten-Platine zieht die zwei Datenleitungen am 5-Volt-Anschluss auf 5 Volt, der ESP32-S3 arbeitet mit 3,3 Volt. Adafruit nennt den Betrieb von STEMMA-QT-Teilen an Grove-Anschlüssen mit 5 Volt selbst als Zweck des Kabels 4528 ([Adafruit 4528](https://www.adafruit.com/product/4528)). Einschätzung: geringes Risiko für den Prototyp; für ein Seriengerät wird es anders gelöst. Auch darum gibt es zwei AtomS3 Lite.

**Nachtrag 30.11.2026, 16:45 (Claude im Chat, vorläufig):** Drehknopf (5880) und sein Kabel (4210) sind gestrichen; die Lautstärke geht über die Tasten. Die USB-C-Einbaubuchse (4218), die um 15:30 kurz dazukam, ist auch wieder weg. Gründe und die Regel „Fällt es weg, geht … nicht“: [`../Hardware-Figur.md`](../Hardware-Figur.md), Nachtrag 16:45. Im Warenkorb des Betreibers bei DigiKey um 16:40 gelesen: neun Zeilen, alle „Sofort“, 75,18 € ohne Mehrwertsteuer (rund 89,46 € mit 19 %, gerechnet). Ein Satz allein (37,59 €) läge unter 75 € und kostete 25 € Versand.

## Einschätzung

- Erst Variante A. Sie ist billig, kommt in wenigen Tagen und braucht kein Werkzeug. Die Firmware bekommt dafür eine eigene kleine Anpassung (Punkt N1129-1150-e); der Entwurf im Repo ist für Variante B geschrieben.
- Die BerryBase-Benachrichtigung für den Pi 5 braucht es nicht mehr.

## Quellen (abgerufen am 29.11.2026)

- Q1: https://www.berrybase.de/m5stack-atoms3-lite-esp32s3-dev-kit (Suchergebnis mit Preis und Bestand; eine Übersichtsseite von BerryBase zeigte für denselben Artikel einmal 9,90 € und einmal 11,90 €)
- Q2: https://www.berrybase.de/m5stack-atomic-spk-base-ns4168-i2s-audio-microsd-3-5mm-anschluss-kompatibel-mit-atom-lite-s3 (Seite abgerufen; Antwort des Abrufwerkzeugs, nicht wörtlich gelesen: Lieferumfang Base und Lautsprecher 1 W / 8 Ω, kein Controller)
- Q3: https://eckstein-shop.de/M5Stack-ATOMIC-Speaker-Base-NS4168-for-ATOM-Series (Suchergebnis: nur für Atom Lite und AtomS3 Lite)
- Q4: https://www.berrybase.de/espressif-esp32-s3-devkitc-1-development-kit-esp32-s3-wroom-wifi-bluetooth-le-240mhz-5v-3-3v-01a0a08fef6771fab6d4b97a830c7c92 (Seite abgerufen, Antwort des Abrufwerkzeugs)
- Q5: https://www.berrybase.de/waveshare-esp32-s3-dev-kit-1u-n16r8-16-mb-flash-8-mb-psram-wifi-bt-le-5-240-mhz (Suchergebnis)
- Q6: https://www.berrybase.de/adafruit-i2s-3w-class-d-verstaerker-breakout-max98357a (Suchergebnis; dort auch der Preis des microSD-Breakouts)
- Q7: https://www.berrybase.de/large-arcade-button-60mm-beleuchtet-led-12v-dc-/farbe-gruen (Suchergebnis)

## Nicht geprüft

- Ob der Aufbau läuft: Kein Teil lag vor. Gelesen sind die Herstellerseiten zur Anschlussbelegung (siehe oben), nicht die ganzen Datenblätter.
- Die Einkaufsliste von 19:25 in dieser Sitzung: Preise und Bestände stammen aus dem Projektdokument. Versand und Mehrwertsteuer an der Kasse von DigiKey. Ob die 75 € mit oder ohne Mehrwertsteuer zählen (90,98 € liegen in beiden Fällen darüber).
- Lochmaß und Einbautiefe der Tasten, Maße des kleinen Lautsprechers. Das Protokoll der Tasten-Platine (5296) am Gerät.
- Andere Händler, Versandkosten, Lieferung an die Adresse des Betreibers.
- Lautstärke und Klang des kleinen Lautsprechers (1 W); ob er für eine Gruppe reicht.
- Akku: Für den ersten Aufbau reicht Strom über USB. Für ein Gerät in Kinderhand gelten eigene Regeln (Punkt N1123-1153-c).
- Die Preise stammen aus Suchergebnissen und Antworten des Abrufwerkzeugs, nicht aus wörtlich gelesenen Seiten.

## Nachtrag 14.12.2026: Kopfhörer im Bett (Wort des Betreibers, 12:52: „Ja mach das alles“)

Wunsch aus `docs/Ideen.md`: im Bett mit Kopfhörer hören, nie zu laut. Stand (Claude, vorläufig, keine Rechtsberatung):

- **Prototyp:** Die Atomic SPK Base hat eine 3,5-mm-Buchse. Die Doku von M5Stack sagt nicht, woran sie hängt (Ausgang des Verstärkers NS4168 oder eigener Weg), ob der Lautsprecher dann schweigt und ob die Firmware merkt, dass etwas steckt. Es gibt keinen Pin dafür in der Pin-Liste ([Doku SPK Base](https://docs.m5stack.com/en/atom/Atomic_SPK_Base), abgerufen 14.12.2026). Ein Verstärker der Klasse D für Lautsprecher kann an einem Kopfhörer viel zu laut sein. **Darum am Prototyp keinen Kopfhörer am Kinderohr, bevor der Pegel gemessen ist** (offen; Betreiber oder Claude am Gerät, mit Schaltplan der SPK Base).
- **Firmware (gebaut):** Steckt ein Kopfhörer, spielt das Gerät höchstens Stufe `KB_S1_KOPFHOERER_MAX` (Vorgabe 4 = −9 dB), sinkt beim Einstecken sofort dorthin, „lauter“ geht nicht darüber, und beim Herausziehen wird es nicht plötzlich lauter. Erkannt wird das über einen Schaltkontakt der Buchse gegen Masse (`KB_S1_PIN_KOPFHOERER`, Vorgabe −1 = keine solche Buchse, alles wie bisher).
- **Seriengerät (Vorschlag):** eine Buchse mit Schaltkontakt, ein eigener Kopfhörer-Ausgang (Kopfhörerverstärker oder Teiler hinter dem Lautsprecher-Verstärker) mit einer festen Grenze in der Schaltung, nicht nur in der Software.
- **Grenzwert:** Ein Entwurf zur Änderung A2 der Spielzeugnorm EN 71-1 nannte für Spielzeug mit Kopfhörer 85 dB(A) (LpA) und 135 dB(C) Spitze, für Spielzeug nah am Ohr 60 dB(A) in 50 cm ([Intertek](https://www.intertek.com.cn/Readingen_itemid_10478.html), Entwurf, Seite ohne Datum). Die gültige Fassung und das Messverfahren sind **offen**; zu prüfen mit der Rechtsfrage N1129-1150-f.

## Nächste Schritte

- **Betreiber, wann er will:** im Chat „DigiKey-Warenkorb“ schreiben. Claude prüft dann die Lieferbarkeit neu und legt den Warenkorb an. Adresse und Zahlung gibt der Betreiber selbst ein. Bestellt wird nur nach seiner Bestätigung im Chat.
- **Claude (Lauf „Recherche“):** Rest von N1129-1150-d: Einbaumaße der Tasten, microSD-Karte, die 5 Volt an den Datenleitungen.
- **Claude:** Firmware Teil 2 und 3 für genau diese Teile (N1129-1150-e).
