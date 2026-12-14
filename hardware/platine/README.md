# Platine für Prototyp 2 (RP2040, ohne Funk)

**Stand:** 14.12.2026, Entwurf von Claude. **Wort des Betreibers (14.12.2026, 19:59):** „Ok dann das neue Setup so wie du es Vorschlägst, auch mit leuchte“. Gemeint ist der Vorschlag in [`../../docs/recherche/stueckliste-stufe-1.md`](../../docs/recherche/stueckliste-stufe-1.md), Nachtrag 14.12.2026: Gehirn ohne Funk (RP2040), lauterer Lautsprecher (4 Ω, 3 W, in einer Kammer), kleinere Tasten mit Licht. Nichts gekauft, nichts bestellt. Keine Rechtsberatung.

Die Firmware dazu liegt in [`../../firmware/rp2040/`](../../firmware/rp2040/README.md). Sie läuft mit denselben Pins auch auf einem Raspberry Pi Pico (ohne W) am Tisch.

## Was auf die Platine kommt

| Block | Teil | Wofür |
| --- | --- | --- |
| Rechner | RP2040, Flash W25Q16JV (2 MB), Quarz 12 MHz | spielt die Folgen; **kein WLAN, kein Bluetooth** im Chip |
| Strom | USB-C (Strom, Laden, Aufspielen), Lade-Chip, Lithium-Akku rund 2.000 mAh, Regler 3,3 V | seit 14.12., 22:10 mit Akku (Nachtrag unten) |
| Ton | Verstärker NS4168 (I2S, Klasse D, Brücke) an 5 V; seit 14.12., 22:10 statt MAX98357A | treibt den Lautsprecher |
| Lautsprecher | 4 Ω, 3 W, rund 40 mm, mit Stecker 1,25 mm zweipolig, in einer dichten Kammer im Sockel | lauter als der 1-W-Würfel von heute |
| Speicherkarte | microSD-Halter, innen hinter dem verschraubten Boden | die Folgen; nicht von außen erreichbar |
| Tasten | 4 Taster 12 × 12 mm, darüber gedruckte Kappen 20 bis 25 mm | Erzähltaste, Schwert, Schild, Laterne |
| Licht | 4 LEDs (weiß, rot, blau, gelb; seit 14.12., 22:15 Schild blau statt grün), je unter einer Kappe | zeigt, welche Tasten gerade gehen |

Kein Mikrofon, keine Antenne, kein Funkchip. Die Firmware enthält keinen Code dafür (CI-Job `build-rp2040`).

## Pins (RP2040)

| Pin | Wofür | Hinweis |
| --- | --- | --- |
| GP0, GP1 | Protokoll (UART0) | Lötpunkte für den Test, im Gerät frei |
| GP2 | Erzähltaste | gegen Masse, innerer Pull-up |
| GP3 | Schwert | gegen Masse |
| GP4 | Schild | gegen Masse |
| GP5 | Laterne | gegen Masse |
| GP6 | Licht Erzähltaste (weiß) | LED mit Vorwiderstand gegen Masse, PWM |
| GP7 | Licht Schwert (rot) | PWM |
| GP8 | Licht Schild (blau) | PWM |
| GP9 | Licht Laterne (gelb) | PWM |
| GP10 | I2S Daten (DIN) | zum Verstärker |
| GP11 | I2S Takt (BCLK) | |
| GP12 | I2S Wortwahl (LRCLK) | immer der Pin nach BCLK (PIO) |
| GP13 | Verstärker an (CTRL beim NS4168) | 1 = an, 0 = aus; Pull-down, damit er beim Start still ist |
| GP14 | frei (Kopfhörer, später) | siehe unten |
| GP16 | Karte MISO | SPI0 |
| GP17 | Karte CS | Pull-up 10 kΩ |
| GP18 | Karte SCK | |
| GP19 | Karte MOSI | |

## Teile und Preise (LCSC, Stückpreis ab, ohne Staffel)

| Teil | LCSC | Preis | Bestand | Abruf |
| --- | --- | --- | --- | --- |
| RP2040 | [C2040](https://www.lcsc.com/product-detail/C2040.html) | 0,73 US-$ | 37 797 | 14.12.2026 |
| Flash W25Q16JVUXIQ | [C2843335](https://www.lcsc.com/product-detail/C2843335.html) | 0,91 US-$ | 6 844 | Kopie der Seite vom 06.12.2026 |
| Verstärker MAX98357AETE+T | [C910544](https://www.lcsc.com/product-image/C910544.html) | 1,26 US-$ (ab 1 000 Stück 0,75 US-$) | 26 180 | Kopie der Seite vom 09.12.2026 |
| microSD-Halter Foxconn WQ21823-DES1-7F | [C426216](https://www.lcsc.com/product-detail/C426216.html) | 0,54 US-$ | 1 012 | Kopie der Seite vom 25.11.2026 |
| Taster 12 × 12 × 10 mm, XKB TS-FS1212T-C-M | [C406175](https://www.lcsc.com/product-detail/C406175.html) | 0,11 US-$ | **5** (zu wenig; andere 12-mm-Taster gibt es viele, offen) | 14.12.2026 |
| Lautsprecher 4 Ω, 3 W, INGHAi GSPK4020057TN-4R3W | [C3012621](https://lcsc.com/product-detail/Speakers_INGHAi-GSPK4020057TN-4R3W_C3012621.html) | 1,13 US-$ | 313 | 14.12.2026 |
| Quarz 12 MHz, Regler 3,3 V, USB-C, LEDs, Widerstände, Kondensatoren | offen | Einschätzung: zusammen unter 1 US-$ | | |

Elektronik je Gerät: rund 5 bis 6 US-$ bei Einzelpreisen, in Stückzahl weniger (Schätzung, ohne Angebot, ohne Platine, Bestückung, Gehäuse und Strom).

## Regeln für den Entwurf

- **Kopfhörer:** Der Verstärker (NS4168, ebenso MAX98357A) treibt den Lautsprecher in Brücke. Kein Ausgang ist gegen Masse, darum darf er **nie** an eine Kopfhörerbuchse. Prototyp 2 hat keine Buchse. Für den Wunsch „Kopfhörer im Bett“ braucht es später einen eigenen Kopfhörer-Ausgang mit fester Grenze in der Schaltung (offen). Die Firmware kann das schon (Pin `KB_PIN_KOPFHOERER`).
- **Verstärker leise beim Start:** CTRL (NS4168) mit Pull-down. Die Firmware schaltet ihn erst ein, wenn etwas zu hören ist.
- **Lautsprecher:** dichte Kammer, so groß wie der Sockel es erlaubt; das Gitter davor. Die flachen Taster (rund 1 cm statt 5 cm) machen dafür Platz.
- **Speicherkarte:** innen, nur mit Werkzeug erreichbar (Kleinteile; offen, keine Rechtsberatung).
- **USB:** nur Strom und Aufspielen. Auf dem Gerät läuft kein Netz.
- Vorlage für den Rechner-Teil: die Schaltung des Raspberry Pi Pico (Flash, Quarz, Regler). Raspberry Pi veröffentlicht dafür das „Hardware design with RP2040“ (offen: in dieser Runde nicht geöffnet).

## Nachtrag 14.12.2026, 22:10: Akku und Kosten sparen (Claude, vorläufig)

Anlass: Fragen des Betreibers (22:02 „was hälst du von einem Akku“, 22:06 „Prüfe Wege kosten zu sparen“). Keine Rechtsberatung.

- **Akku:** fest eingebauter Lithium-Akku (rund 2.000 mAh, mit Schutzschaltung, Zellen mit UN38.3 und IEC 62133), innen hinter dem verschraubten Boden, Laden über USB-C mit Lade-Chip und Temperaturfühler. Nach dem Ende eines Tages schläft das Gerät, die Erzähltaste weckt es (Firmware offen). Prüfung als elektrisches Spielzeug (EN 62115) und Versand: offen.
- **Verstärker NS4168 statt MAX98357A:** 0,37 US-$ statt 1,26 US-$ ([LCSC C910588](https://lcsc.com/product-detail/Audio-Amplifiers_Shenzhen-Nsiway-Tech-NS4168_C910588.html), Kopie der Seite vom 05.11.2026), 2,5 W an 4 Ω bei 5 V laut Seite. Derselbe Chip wie in der Atomic SPK Base, die Firmware braucht nichts Neues. Rund 1 dB leiser als der MAX98357A (Einschätzung), dafür in der Serie rund 0,90 US-$ je Gerät weniger.
- **Nur 2 von 5 Platinen bestücken:** Bei JLCPCB sind 5 leere Platinen das Minimum, bestückt werden ab 2 ([LCSC, Mindestmengen](https://www.lcsc.com/faqs/pcba/pcb-pcba-moq)). Die Gebühren fürs Bestücken sind fast fest, die Teile zahlen wir nur für 2.
- **Wenig Sonderteile:** Jedes „Extended“-Teil kostet bei JLCPCB 3,07 US-$ Rüstgebühr ([Preisliste](https://jlcpcb.com/help/article/pcb-assembly-price)). RP2040, Flash, Verstärker und Kartenhalter sind Extended (laut Teileseiten). Alles andere (Widerstände, Kondensatoren, LEDs, Regler, Quarz) nur aus den Basic-Teilen.
- **Nur SMD-Teile, keine Teile zum Durchstecken:** spart die Gebühr fürs Handlöten (3,58 US-$).
- **Platine höchstens 100 × 100 mm:** nach meinem Wissen die billigste Größe bei JLCPCB.
- **Eine Sendung:** Lautsprecher in dieselbe Bestellung. Seit 01.07.2026 kostet jede Warenart bis 150 € pauschal 3 € Zoll ([JLCPCB, EU-Steuerreform](https://jlcpcb.com/de/news/eu-customs-reform-2026)).
- **Akkus erst kaufen, wenn die Platinen laufen:** Prototyp 2 läuft zuerst an USB-C wie heute.

Neue Schätzung für Prototyp 2: rund 60 bis 80 € statt 100 bis 150 € (2 bestückte und 3 leere Platinen, 2 Lautsprecher, Versand, Zoll, Mehrwertsteuer; ohne Akkus).

## Nachtrag 14.12.2026, 22:15: Farben und Symbole der Tasten (Claude, vorläufig)

Anlass: Frage des Betreibers (22:07): „Wie macht die Farbe-symbol Verteilung bei dir am meisten Sinn“.

| Taste | Symbol auf der Kappe | Farbe | Warum |
| --- | --- | --- | --- |
| Erzähltaste | Buch | weiß | neutral: Start, Pause, Menü; keine Wahl |
| Schwert | Schwert | rot | Mut, voran |
| Schild | Schild | **blau** (bisher grün) | Schutz, Ruhe |
| Laterne | Laterne | gelb | Licht, genau hinsehen |

- **Warum blau statt grün:** Das Gerät ist für Jungen, und nach meinem Wissen hat rund jeder zwölfte Junge eine Rot-Grün-Schwäche. Rot und Grün sehen für ihn fast gleich aus. Rot, Blau und Gelb kann er auseinanderhalten (Einschätzung). Grün war am 29.11. nur eine Notlösung, weil die blaue Adafruit-Taste fehlte; mit eigenen LEDs gibt es das Problem nicht mehr.
- **Das Symbol trägt, die Farbe hilft:** Jede Kappe hat ihr Symbol erhaben oder vertieft (fühlbar), dazu dasselbe Symbol oben im Sockel. Kein Kind muss eine Farbe erkennen, um zu wählen. Die Lage hilft auch: Schwert links, Laterne rechts (wie die Hände der Figur).
- **Bücher:** rot, blau, gelb statt rot, grün, gelb. Es bleiben die Farben der drei Wahltasten, darum leuchtet beim Buchwechsel weiter die Taste in der Farbe des Buchs.
- **Was noch zu ändern ist (mit Prototyp 2, offen):** Satz „Das grüne Buch.“ wird „Das blaue Buch.“ (`abenteuer/ton.mjs`, `BUCH_SAETZE`, neu vertonen), dazu Test, Anleitung und Packungstext. Prototyp 1 behält seine grüne Taste und den grünen Satz, bis Prototyp 2 da ist.

## Nicht geprüft

- Nichts davon ist gebaut, gelötet oder gemessen. Die Firmware baut, ist aber auf keinem Gerät gelaufen.
- Preise aus LCSC-Seiten, teils als gespeicherte Kopie (Datum in der Tabelle). Staffelpreise, Lieferzeit, Zoll und Versand offen.
- Ob 3 W an 4 Ω aus 5 V über USB laut genug und sicher genug sind (Schallpegel für Spielzeug: offen).
- Der Schaltplan und das Layout der Platine sind noch nicht gezeichnet.

## Nächste Schritte

- **Claude:** Schaltplan und Layout (KiCad) mit diesen Pins und Teilen, danach ein Angebot für 5 bestückte Platinen beim Platinenfertiger holen. Bestellt wird nur mit Okay des Betreibers.
- **Betreiber, wenn er schon vorher hören will:** einen Raspberry Pi Pico (ohne W), ein Verstärker-Board MAX98357A, ein microSD-Board und einen Lautsprecher 4 Ω / 3 W besorgen (Kauf nur nach seinem Okay im Chat). Dann läuft dieselbe Firmware am Tisch.
