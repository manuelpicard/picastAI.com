# Firmware für das Grundgerät auf dem RP2040 (Prototyp 2)

**Stand:** 14.12.2026, Claude. Wort des Betreibers (14.12.2026, 19:59): neues Setup mit RP2040 (ohne Funk), Lautsprecher 4 Ω / 3 W und kleinen Leuchttasten. Die Platine: [`../../hardware/platine/README.md`](../../hardware/platine/README.md).

**Baut in der CI (Job `build-rp2040`). Auf keinem Gerät gelaufen.**

## Was sie tut

Dasselbe wie das Grundgerät auf dem ESP32-S3 (`../esp32-s3/README.md`, Abschnitt „Stufe 1“): Folgen von der Speicherkarte spielen, mitentscheiden mit drei Tasten, Bücher, kleines Menü, alte Tage, Rückblick, Lautstärke über die Tasten. Die Logik ist **dieselbe Datei**: `kb_abenteuer.c`, `kb_karte.c`, `kb_bedienung.c` und `kb_seesaw.c` (nur die Helligkeitskurve) kommen aus `../esp32-s3/main/` und sind dort auf dem Rechner getestet. Neu sind nur die Treiber:

| Datei | Was |
| --- | --- |
| `main/kb_rp_main.c` | Ablauf wie `kb_stufe1.c`; Tasten und LEDs direkt an Pins (keine Tasten-Platine) |
| `main/kb_rp_i2s.pio` | Ton über I2S aus einer PIO-Zustandsmaschine; DMA mit 8 Blöcken Vorrat (rund 170 ms), sonst Stille |
| `main/kb_rp_datei.c` | `fopen`, `remove`, `rename` für `kb_karte.c` über FatFs |
| `main/hw_config.c` | Speicherkarte an SPI0 |
| `main/kb_rp_config.h` | Pins und Einstellungen; jeder Wert lässt sich mit `-D…` beim Bauen ändern |

Unterschiede zum ESP32-S3: keine Tasten-Platine (die Tasten gibt es also immer); Protokoll über USB und UART0 (GP0, GP1); keine Kopfhörerbuchse (`KB_PIN_KOPFHOERER=-1`).

## Bauen

```bash
sudo apt-get install gcc-arm-none-eabi libnewlib-arm-none-eabi libstdc++-arm-none-eabi-newlib
git clone -b 2.3.0 https://github.com/raspberrypi/pico-sdk /tmp/pico-sdk
git -C /tmp/pico-sdk submodule update --init lib/tinyusb
git clone -b v3.6.2 https://github.com/carlk3/no-OS-FatFS-SD-SDIO-SPI-RPi-Pico /tmp/fatfs
PICO_SDK_PATH=/tmp/pico-sdk cmake -S . -B build -DKB_FATFS_PATH=/tmp/fatfs
cmake --build build -j4 --target kunibert
```

Ergebnis: `build/kunibert.uf2`. Die CI legt die Datei als Artefakt `kunibert-rp2040-uf2` ab. Entwürfe spielt nur `-DKB_ENTWUERFE=ON`, und die ist nie für ein Gerät in Kinderhand.

## Aufspielen (Pico am Tisch)

BOOTSEL-Taste halten, Pico per USB an den PC stecken, loslassen. Es erscheint ein Laufwerk `RPI-RP2`. `kunibert.uf2` darauf ziehen. Der Pico startet neu.

## Prüfstand: das Gerät auf dem Rechner, bedient wie von einem Kind (seit 17.12.2026)

Solange keine Platine da ist, läuft die **echte Firmware** auf dem Rechner: `main/kb_rp_main.c`, `main/kb_rp_datei.c` und die Logik aus `../esp32-s3/main/`, unverändert übersetzt. Ersetzt sind nur das Pico-SDK und FatFs (`test/sim/`). Tasten, LEDs, Verstärker und Speicherkarte sind nachgebaut, die Uhr ist simuliert: Ein ganzer Abend dauert ein paar Sekunden. Jedes Einschalten ist ein eigener Prozess, so lässt sich der Strom an jeder Stelle abschalten, auch mitten im Speichern.

Ein simuliertes Kind sieht nur, was ein Kind sieht (welche Taste wie leuchtet, ob etwas zu hören ist), und drückt, wie Kinder drücken: Tasten prellen, es drückt schon während der Frage, doppelt, zu lange, mit der flachen Hand, es schaltet mitten im Satz aus, Geschwister wechseln das Buch, manche drücken nie. Nach jedem Einschalten prüft der Prüfstand den Stand auf der Karte.

```bash
bash firmware/rp2040/test/pruefstand.sh               # alle Szenarien, rund 1 Minute
bash firmware/rp2040/test/pruefstand.sh hand strom    # nur diese
# Was das Kind hört und sieht (Zeit, Licht, Sätze), und je Tag Länge, Zeit bis zur ersten Frage, längste Strecke ohne Frage:
node firmware/rp2040/test/protokoll.mjs /tmp/kb_pruefstand/brav.log /tmp/kb_pruefstand/karte/inhalt.json
node firmware/rp2040/test/protokoll.mjs /tmp/kb_pruefstand/brav.log /tmp/kb_pruefstand/karte/inhalt.json --zahlen
```

Die CI führt alle Szenarien aus (Job `pruefstand-rp2040` in `.github/workflows/firmware.yml`).

| Szenario | Das Kind | Geprüft wird |
| --- | --- | --- |
| `brav`, `mutig`, `vorsichtig`, `neugierig`, `ungeduldig`, `gruebler` | spielt sieben Abende je einen Tag, jedes auf seine Art: wählt, was es mag, immer Schwert, immer Schild, immer Laterne, drückt zu früh und doppelt, denkt so lange nach, bis die Nachfrage kommt | jeder Tag läuft zu Ende und ist danach gespeichert; der Hinweis auf das Menü kommt nach Tag 1 und 2, danach nicht mehr |
| `still` | drückt nie | der Tag läuft zu Ende und zählt nicht (so gewollt seit 04.12.2026) |
| `klein` | haut auf die Tasten und wird 25 Mal irgendwann ausgeschaltet | kein Stand geht kaputt oder verliert Tage |
| `strom` | Strom weg an jeder Stelle, an der Tag 2 gespeichert wird | der Stand ist danach Tag 1 oder Tag 2, nie kaputt |
| `abendlied` | schaltet aus, sobald das letzte Stück beginnt (Gute-Nacht-Satz mit Abendlied) | der Tag ist trotzdem gespeichert |
| `geschwister` | zwei Brüder, zwei Bücher | jedes Buch behält seinen Stand |
| `hand`, `hand-oft` | flache Hand auf alle Tasten, einmal und 100 Mal | es geschieht nichts |
| `entdecker` | probiert alles: Noch einmal, dabei, Lautstärke bis an die Grenzen, alte Tage, Menü, Rückblick, Pause | Grenzen halten, ein alter Tag ändert den Stand nicht |
| `festhalten` | eine Taste bleibt lange unten (bis 120 s), auch an einer Wahl, dazu 60 s der Ellbogen auf allen Tasten | nichts hängt: der Tag läuft danach zu Ende und ist gespeichert |
| `ende` | lässt das Gerät nach Tag 7 sechs Minuten liegen, drückt dann die Erzähltaste zweimal, öffnet das Menü und wählt „weiter“ | das Licht geht nach 5 Minuten aus, der erste Druck macht es wieder an; jeder dieser drei Drücke bringt „In diesem Buch ist kein neuer Tag da.“, die beiden Drücke auf die Erzähltaste danach den Hinweis auf das Menü, „weiter“ nicht (seit 17.12.2026); alte Tage gehen noch |
| `vergessen` | lässt das Gerät 8 Stunden an, auch in der Pause | kein Absturz; 5 Minuten nach dem Tag und in der Pause geht das Licht aus und bleibt aus, bis der Druck am Morgen es wieder anmacht und weitermacht (seit 17.12.2026) |
| `zufall` | 60 Kinder mit zufälliger Art, ausgeschaltet zu zufälligen Zeiten | kein Absturz, kein kaputter Stand |

In jedem Szenario gilt außerdem (seit 17.12.2026): Leuchtet noch eine Taste, obwohl seit mehr als `KB_DUNKEL_S` (5 Minuten) und 2 s keine Taste neu gedrückt wurde, nichts zu hören war und keine Karte gelesen wurde, ist das ein Fehler. Im Protokoll steht, wann das Licht von selbst ausging („Licht aus“, gezählt, wenn es 2 s aus bleibt) und wann es wieder anging („Licht an“).

**Grenzen.** Die Tondateien sind Töne mit der Länge des echten Satzes. Die Längen sind geschätzt (`test/dauern.mjs`, aus Zeichen, Sätzen und Kommas, abgeglichen mit der Karte vom 11.12.2026, im Mittel rund 6 % daneben). Echte Hardware fehlt: Verstärker, Lautsprecher, Tasten, Karte und Strom verhalten sich am Gerät anders. Der Prüfstand ersetzt die Abnahme unten nicht.

**Was er am 17.12.2026 gefunden hat (behoben):** Erstens fehlte in `main/kb_rp_main.c` der Hinweis auf das Menü nach Tag 1 und 2 (`kb_bed_menue_hinweis`). Zweitens ging ein Tag verloren, wenn ein Kind beim Abendlied ausschaltete (rund 15 s am Ende jedes Tages): Gespeichert wurde erst danach. Jetzt speichern beide Firmwares kurz bevor das letzte Stück beginnt (`kb_bed_vor_letztem`). Drittens wechselte ein Schlag mit der flachen Hand auf alle Tasten in 78 von 100 Fällen das Buch und in 59 die Lautstärke. Jetzt zählt nichts, solange drei oder mehr Tasten zugleich unten sind (`KB_BED_HAND_TASTEN`). Beides gilt auch für den ESP32-S3 (`../esp32-s3/README.md`, „Die Tasten“).

**Danach verbessert (17.12.2026, Auftrag des Betreibers „Verbessere es basierend von deinem test“):** Nach dem letzten Tag blieb das Gerät auf die Erzähltaste still; jetzt sagt der Erzähler „In diesem Buch ist kein neuer Tag da.“ und danach den Hinweis auf das Menü (nach „weiter“ im Menü nur den ersten Satz; Karte Format 9, `kb_bed_kein_neuer_tag`). Ein vergessenes Gerät leuchtete die ganze Nacht; jetzt gehen nach `KB_DUNKEL_S` (300 s) ohne neuen Druck und ohne Ton alle Lichter aus (nie an einer Wahl, im Takt oder im Menü), und jeder neue Druck macht sie wieder an (`kb_bed_dunkel_ms`). Beides auch im ESP32-S3. Eine unabhängige Prüfung (Claude Fable, nur der Diff) fand keinen Fehler; ihre Hinweise sind umgesetzt (kein Kreis im Menü, an einer Wahl nie dunkel, eine liegende Taste hält nicht wach, der Prüfstand zählt das Dunkelwerden genauer und prüft das Wecken).

## Abnahme am Gerät (offen)

1. Spricht das Protokoll (USB-Konsole, 115200 Baud) beim Start „ohne Funk, ohne Mikrofon“?
2. Liest es eine Karte von `abenteuer/karte.mjs` (Format 9)?
3. Klingt der Ton sauber, ohne Knacken zwischen den Stücken und beim Lesen der Karte?
4. Leuchten die vier LEDs wie mit der Tasten-Platine (`../esp32-s3/README.md`, „Die Tasten“)?
5. Wird `STAND.TXT` nach einem Tag geschrieben, und bleibt der Stand nach dem Ausschalten?
6. Beim Abendlied ausschalten: Beginnt nach dem Einschalten der nächste Tag? Ist vor dem letzten Satz eine Lücke zu hören (dort wird jetzt gespeichert)? Mit der flachen Hand auf alle Tasten: Geschieht nichts? Nur Erwachsene.
7. Nach dem letzten Tag die Erzähltaste drücken: Kommt „In diesem Buch ist kein neuer Tag da.“ und danach der Hinweis auf das Menü (vorher den Satz vertonen und die Karte neu bauen)? Das Gerät 5 Minuten liegen lassen: Gehen alle LEDs aus, und macht ein Druck sie wieder an? Nur Erwachsene.
