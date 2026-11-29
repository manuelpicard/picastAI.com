# Stückliste für Stufe 1 (Grundgerät ohne Mikrofon): erste Sichtung

**Stand:** 29.11.2026, gegen 12:40, Claude im Chat. Gehört zu Punkt N1129-1150-d der Arbeitsliste. Das ist Teil 1: Händlerseiten von BerryBase, heute gelesen. Datenblätter der Hersteller sind **nicht** gelesen. Kein Kauf: Bestellen nur nach Bestätigung des Betreibers im Chat, und vorher wird die Lieferbarkeit neu geprüft.

## Ergebnis

- **Der Raspberry Pi 5 wird für Stufe 1 nicht gebraucht.** Er war der Prototyp für das Gerät mit Mikrofon (Live-Modus, ruht).
- **Jetzt ist gar keine Hardware nötig.** Der nächste Schritt ist der Ton am Rechner (Punkt N1129-1150-a): Die Folgen laufen dort mit den Tasten 1, 2 und 3.
- **Das erste Gerät** wäre ein kleiner Aufbau zum Zusammenstecken für rund 35 bis 50 Euro (Schätzung, siehe unten). Gekauft wird, wenn drei Dinge erfüllt sind: Der Ton läuft am Rechner, die Datenblätter sind gelesen (vor allem: wie drei Tasten angeschlossen werden), und die Lieferbarkeit ist am Tag des Kaufs neu geprüft.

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
| vier Arcade-Tasten 30 mm mit LED (Adafruit 3491, 3489, 3490, 3488) | Erzähltaste weiß, Schwert rot, Schild blau, Laterne gelb |
| Adafruit 5880 (Drehgeber, STEMMA QT) | Lautstärke |
| Kabel Adafruit 4528, 4210 und 1152 | Grove auf STEMMA QT, STEMMA QT, Tastenkabel |
| microSD-Karte, höchstens 32 GB | die Folgen als Tondateien |

Summe rund 80 € aus zwei Läden (Schätzung aus dem Projektdokument). Kein Akku in der ersten Figur: Strom über USB-C.

Am 29.11.2026 gegen 15:20 in dieser Runde selbst geöffnet:

- **Pins:** Die Atomic SPK Base belegt mit dem AtomS3 alle sechs unteren Anschlüsse: Ton über G5 (Takt), G38 (Daten) und G39 (Wortwahl), Speicherkarte über G7 (Takt), G8 (MISO) und G6 (MOSI), ohne eigene Auswahlleitung ([M5Stack, Atomic SPK Base](https://docs.m5stack.com/en/atom/Atomic_SPK_Base); die [Anleitung](https://docs.m5stack.com/en/arduino/projects/atomic/atomic_spk_base) zeigt es mit dem AtomS3R). Frei bleibt nur der seitliche Anschluss (G1, G2). Tasten mit Licht gehen darum nur über I2C.
- **Lieferbarkeit bei BerryBase:** AtomS3 Lite 11,90 €, „Sofort verfügbar · 100+ Stück“ ([Seite](https://www.berrybase.de/m5stack-atoms3-lite-esp32s3-dev-kit)); Atomic SPK Base 9,90 €, „Sofort verfügbar · 57 Stück“, Lautsprecher 1 W liegt bei ([Seite](https://www.berrybase.de/m5stack-atomic-spk-base-ns4168-i2s-audio-microsd-3-5mm-anschluss-kompatibel-mit-atom-lite-s3)). Das Abrufwerkzeug liefert Shop-Seiten als Zusammenfassung; Bestände sind Hinweise.
- **Verworfen:** drei M5Stack Unit Key (4,90 €) an einem M5Stack PbHUB (9,50 €), beides bei BerryBase lieferbar. Es wäre ein Laden weniger, aber die Tasten sind klein und klicken laut, und ob der PbHUB das Licht der Unit Key schaltet, steht in keiner Quelle. Für eine Figur sind die großen Leuchttasten besser.

Die Firmware für diesen Aufbau: [`firmware/esp32-s3/README.md`](../../firmware/esp32-s3/README.md), Abschnitt „Stufe 1“ (Teil 1 von 3 fertig).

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

- Datenblätter und Anschlussbelegung von AtomS3 Lite und Atomic SPK Base; ob und wie drei Tasten ohne Löten gehen.
- Andere Händler, Versandkosten, Lieferung an die Adresse des Betreibers.
- Lautstärke und Klang des kleinen Lautsprechers (1 W); ob er für eine Gruppe reicht.
- Akku: Für den ersten Aufbau reicht Strom über USB. Für ein Gerät in Kinderhand gelten eigene Regeln (Punkt N1123-1153-c).
- Die Preise stammen aus Suchergebnissen und Antworten des Abrufwerkzeugs, nicht aus wörtlich gelesenen Seiten.

## Nächste Schritte

- **Claude:** Teil 2 (Datenblätter, Tasten, zweiter Händler), danach die Firmware-Anpassung für Variante A.
- **Betreiber:** nichts kaufen, bis Claude im Chat „jetzt“ sagt und die Liste mit frischer Lieferbarkeit nennt.
