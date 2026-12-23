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
- **Was noch zu ändern ist (mit Prototyp 2):** Satz „Das grüne Buch.“ wird „Das blaue Buch.“ (`abenteuer/ton.mjs`, `BUCH_SAETZE`, neu vertonen), dazu Test, Anleitung und Packungstext. Prototyp 1 behält seine grüne Taste und den grünen Satz, bis Prototyp 2 da ist. **Erledigt am 23.12.2026** bis auf das Vertonen (ab 06.01.2027). Prototyp 1 stört das nicht: Auf ihm läuft noch die Firmware für Karte Format 6, und die kennt keine Bücher.

## Nachtrag 15.12.2026: Platine gezeichnet (Claude, vorläufig)

Anlass: Wort des Betreibers (15.12., 11:44): „…dann öffne im browser den einkaufswagen“; Frage 11:53, ob JLCPCB wirklich am besten ist (Antwort im Chat: ja für Prototyp 2, Serie offen). Keine Rechtsberatung. Nichts bestellt.

- **Dateien:** Layout [`kicad/kunibert-p2.kicad_pcb`](kicad/kunibert-p2.kicad_pcb) (KiCad 7), Bilder [`kicad/oben.png`](kicad/oben.png) und [`kicad/unten.png`](kicad/unten.png), für JLCPCB [`fertigung/`](fertigung/) (Gerber-Zip, Stückliste, Bestückungsplan). Erzeugt mit den Skripten in `kicad/` (pcbnew-Python, Leiterbahnen mit Freerouting 1.9); die Pfade darin zeigen auf die Cloud-Sitzung.
- **Grundlage:** Rechner-Teil (RP2040, Flash, Quarz, Kondensatoren, Leiterbahnen) aus dem „RP2040 Minimal Design for JLCPCB“ von Tommy Gilligan, nach dem Minimal-Entwurf von Raspberry Pi, BSD-3 ([Lizenz](kicad/LICENSE-RP2040-minimal-design.txt)). Es gibt keinen eigenen Schaltplan; die Verbindungen stehen im Skript `kicad/build.py` (offen: Schaltplan nachziehen).
- **Größe:** 100 × 64 mm, 2 Lagen, nur oben bestückt, Masse-Fläche auf beiden Seiten. Regelprüfung (DRC): keine Kupfer- und Abstandsfehler, alle Verbindungen gezogen; übrig sind Hinweise zur Beschriftung und drei winzige Reststücke aus der Vorlage.
- **Strom:** USB-C (5,1 kΩ an CC) → Schottky-Diode → VSYS. Akku über JST-PH-2,0 an P-MOSFET AO3401A (sperrt, solange USB steckt). Laden mit MCP73831, rund 450 mA, rote LED leuchtet beim Laden. Schiebeschalter PCM12 schaltet nur den Freigabe-Eingang des Reglers AP2112K-3.3 (kleiner Strom); aus heißt: Rechner ohne Strom, Verstärker aus.
- **Akku-Stecker:** Pin 1 = Plus (Aufdruck „+ AKKU“). Die Polung von Akkus mit JST-PH ist nicht genormt: vor dem Einstecken prüfen.
- **Verstärker doch MAX98357A** (nicht NS4168, anders als im Nachtrag 22:10): Für ihn gibt es in KiCad geprüfte Anschlussbelegung und Bauform; die Datenblätter von LCSC waren aus der Sitzung nicht erreichbar. Mehrkosten rund 0,90 US-$ je Gerät. Verstärkung 9 dB (GAIN offen), versorgt aus VSYS. Für die Serie NS4168 wieder prüfen.
- **Tasten kleiner:** SMD-Taster XKB TS-1187A (5,1 × 5,1 mm, Basic-Teil bei JLCPCB, keine Rüstgebühr) statt 12 × 12 mm; darüber gedruckte Kappen 20 bis 25 mm mit Führung im Deckel. Reihe vorn: Erzähltaste, Schwert, Schild, Laterne, 24 mm Abstand; je eine LED 7 mm dahinter unter der Kappe.
- **LEDs:** über 2N7002 aus VSYS (weiß, blau 100 Ω; rot, gelb 220 Ω), PWM wie bisher an GP6 bis GP9. Pins unverändert, die Firmware passt.
- **Dazu:** Taste BOOTSEL (für neue Firmware: gedrückt halten und einschalten), Lötpunkte TX, RX, GND, SWD, SWCLK, RUN, 3V3, VSYS, vier Löcher M2,5, Lautsprecher-Stecker PicoBlade 1,25 mm (passt zum Lautsprecher C3012621, offen: am Teil prüfen).
- **Sonderteile (Extended) bei JLCPCB:** RP2040, Flash, Quarz, MAX98357A, MCP73831, USB-C, microSD, PCM12, JST, PicoBlade und einige mehr; genaue Zahl zeigt das Angebot.

### Nicht geprüft (Nachtrag 15.12.)

- Kein Mensch hat Layout und Verbindungen geprüft. Die Drehung der Teile im Bestückungsplan ist die von KiCad; JLCPCB zeigt sie in der Vorschau, dort muss sie stimmen.
- LCSC-Nummern für LEDs, Widerstände, AO3401A, 2N7002, B5819W, AP2112K aus dem Gedächtnis; der Abgleich beim Hochladen zeigt, ob sie stimmen.
- Lage von Tasten, USB-C, Schalter und Karte passt zu keinem Sockel; der flachere Sockel wird um die Platine gebaut (offen). **Nachtrag 15.12.2026:** Sockel als Steintreppe gezeichnet, [`../sockel-treppe/`](../sockel-treppe/README.md). Die Platine liegt schräg darunter, Anschlüsse unten, und wird ohne Schrauben eingeklickt; die Löcher H1 bis H4 bleiben frei. Von links (vom Kind aus) liegen die Tasten darum gespiegelt: Laterne, Schild, Schwert, Buch.
- Kein Spannungsteiler zum Messen des Akkus (die CI verbietet ADC-Code in der Firmware); Schlafen und Wecken in der Firmware offen.

### Nachtrag 15.12.2026, 12:35: Abgleich bei JLCPCB (Claude, vorläufig)

Wort des Betreibers (12:28): „mach keine fehler und stell sicher, dass das der kosten-effizienteste weg ist“; 12:30: „lass am besten den prototyp so nahe am serienmodell machen wie möglich“. Bestellt wird mit der Desktop-App JLCONE (Wort 11:18). Nichts bezahlt.

- **Fehler der Vorlage behoben:** In der Stückliste der RP2040-Vorlage waren drei Kondensatoren vertauscht (C126504 ist 27 pF, nicht 100 nF; C307331 ist 100 nF, nicht 1 µF; C52923 ist 1 µF, nicht 27 pF). Jetzt: 100 nF = C307331, 1 µF = C52923, 27 pF = C1557.
- **Ersetzt, weil bei JLCPCB nicht auf Lager:** Regler AP2112K → ME6211C33M5G-N (C82942, gleiche Belegung SOT-23-5, 500 mA); LED blau → KT-0603B (C2288); LED gelb → KT-0603Y (C2287); Akku-Stecker JST → Nachbau XY-S2B-PH-SM4-TB (C54582899, gleiche Bauform laut Name, offen: prüfen); USB-Widerstände 27 Ω (nur 5 auf Lager) → 22 Ω Basic (C25092; Einschätzung: für USB Full Speed unkritisch).
- **Angebot (JLCONE, 15.12., 12:33):** Platine 5 Stück 3,20 $, Bestückung 2 Stück 67,25 $ (darin Teile 17,88 $, Rüstgebühr für 12 Sonderteile 37,08 $, Einrichtung 8,24 $), Versand Global Standard Direct Line 11,12 $ (9–11 Werktage), Gutschein −10 $: Zwischensumme 71,57 $; Mehrwertsteuer und Zoll zeigt erst die Kasse (offen).
- **Lage der Teile:** „Teileplatzierung bestätigen“ ist an und „nicht automatisch bestätigen“ angehakt: JLCPCB zeigt die geprüfte Lage vor der Fertigung, und es geht erst nach unserer Bestätigung weiter.

### Nachtrag 22.12.2026: Verbindungen nachgeprüft (Claude, vorläufig)

Anlass: zweite Prüfung von PR #325. Aus `kicad/kunibert-p2.kicad_pcb` sind alle Verbindungen ausgelesen und mit der Tabelle „Pins“, mit `firmware/rp2040/main/kb_rp_config.h` und mit den Anschlüssen der Chips verglichen (Anschlüsse nach Claudes Wissen, die Datenblätter waren nicht offen).

- **Kein Fehler gefunden:** Tasten, LEDs, Verstärker, Speicherkarte, Flash, Regler, Lade-Chip und Akku-Umschaltung sind so verbunden, wie Firmware und Tabelle es erwarten. Stückliste und Bestückungsplan nennen dieselben 74 Teile.
- **Beim ersten Einschalten messen:** Nur mit Akku, ohne USB, soll an C20 (VBUS) weniger als 1 V liegen. Grund: R14 (100 kΩ) zieht VBUS auf Masse. Lässt die Diode D1 rückwärts zu viel Strom durch, steigt VBUS, und Q1 schaltet den Akku nur halb durch; bei fast leerem Akku ginge das Gerät dann zu früh aus (Einschätzung). Abhilfe wäre R14 = 10 kΩ, auch für die Serie.
- **Nicht geprüft:** ob die Gerber-Dateien genau dieser Platine entsprechen, die Drehung der Teile (zeigt die Vorschau von JLCPCB) und alles, was man nur messen kann.

### Nachtrag 22.12.2026, abends: was die Firmware von den Teilen braucht (Claude, vorläufig)

Anlass: Auftrag des Betreibers „teste das gesamte gerät komplett durch“. Die Firmware lief dafür auf einem nachgebildeten Chip ([`../../firmware/rp2040/README.md`](../../firmware/rp2040/README.md), Abschnitt „Emulator“). An der Platine ist nichts zu ändern.

- **Flash:** Bestellt ist ein W25Q128JVS mit 16 MB (`fertigung/kunibert-p2-bom.csv`), nicht der W25Q16JV mit 2 MB aus den Tabellen oben. Das passt: Die Firmware rechnet mit 2 MB und nutzt davon nur einen kleinen Teil. Für die Serie reichen 2 MB.
- **Quarz:** Der Quarz `ABLS-12.000MHZ-B4-T` in der großen Bauform braucht nach dem Einschalten länger, bis er ruhig schwingt. Die Firmware wartet darum rund 64 ms statt der üblichen 6 ms (`firmware/rp2040/CMakeLists.txt`, `PICO_XOSC_STARTUP_DELAY_MULTIPLIER`). Wer auf diese Platine eine andere Firmware spielt, setzt dieselbe Zahl; sonst startet sie unter Umständen nicht.
- **Verstärker:** Der bestellte MAX98357A kann laut [Datenblatt](https://www.analog.com/media/en/knowledge-bundles/max98357a-max98357b.md) keine 24 kHz („NOT supported“), und so viele Werte je Sekunde haben unsere Tondateien. Die Firmware rechnet den Ton darum auf 48 kHz hoch. Der NS4168 aus dem Nachtrag 22:10 kann 8 bis 96 kHz; mit 48 kHz gehen beide. Wer den Verstärker mit einer anderen Firmware probiert, nimmt 48 kHz.
- **Speicherkarte:** Karten mit 4 bis 32 GB (FAT32). Karten bis 2 GB kann der Kartentreiber nicht lesen. Größere sind ab Werk anders formatiert (exFAT) und nicht geprüft; eine mit 64 GB, als FAT32 formatiert, ging im Emulator.
- **Strom im Leerlauf:** Ist das Gerät an und dunkel, schläft der Prozessor 99,9 % der Zeit. Der Takt läuft aber weiter. Geschätzt sind das 25 bis 30 mA mit Karte und Regler; ein Akku mit 1.200 mAh wäre nach ein bis zwei Tagen leer. Darum steht in der Anleitung „Bitte ausschalten“. Am Gerät messen (offen).

## Nicht geprüft

- Nichts davon ist gebaut, gelötet oder gemessen. Die Firmware baut, ist aber auf keinem Gerät gelaufen.
- Preise aus LCSC-Seiten, teils als gespeicherte Kopie (Datum in der Tabelle). Staffelpreise, Lieferzeit, Zoll und Versand offen.
- Ob 3 W an 4 Ω aus 5 V über USB laut genug und sicher genug sind (Schallpegel für Spielzeug: offen).

## Nächste Schritte

- **Claude:** Schaltplan und Layout (KiCad) mit diesen Pins und Teilen, danach ein Angebot für 5 bestückte Platinen beim Platinenfertiger holen. Bestellt wird nur mit Okay des Betreibers.
- **Betreiber, wenn er schon vorher hören will:** einen Raspberry Pi Pico (ohne W), ein Verstärker-Board MAX98357A, ein microSD-Board und einen Lautsprecher 4 Ω / 3 W besorgen (Kauf nur nach seinem Okay im Chat). Dann läuft dieselbe Firmware am Tisch.
