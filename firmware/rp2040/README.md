# Firmware für das Grundgerät auf dem RP2040 (Prototyp 2)

**Stand:** 22.12.2026, Claude. Wort des Betreibers (14.12.2026, 19:59): neues Setup mit RP2040 (ohne Funk), Lautsprecher 4 Ω / 3 W und kleinen Leuchttasten. Die Platine: [`../../hardware/platine/README.md`](../../hardware/platine/README.md).

**Baut in der CI (Job `build-rp2040`). Auf keinem Gerät gelaufen.** Seit 22.12.2026 läuft die fertig gebaute Firmware im selben Job auf einem nachgebildeten Chip mit nachgebildeter Speicherkarte (Abschnitt „Emulator“).

## Was sie tut

Dasselbe wie das Grundgerät auf dem ESP32-S3 (`../esp32-s3/README.md`, Abschnitt „Stufe 1“): Folgen von der Speicherkarte spielen, mitentscheiden mit drei Tasten, Bücher, kleines Menü, alte Tage, Rückblick, Lautstärke über die Tasten. Die Logik ist **dieselbe Datei**: `kb_abenteuer.c`, `kb_karte.c`, `kb_bedienung.c` und `kb_seesaw.c` (nur die Helligkeitskurve) kommen aus `../esp32-s3/main/` und sind dort auf dem Rechner getestet. Neu sind nur die Treiber:

| Datei | Was |
| --- | --- |
| `main/kb_rp_main.c` | Ablauf wie `kb_stufe1.c`; Tasten und LEDs direkt an Pins (keine Tasten-Platine); Ton: Vorrat für 171 ms, zwei DMA-Kanäle im Wechsel, ohne Ton Stille |
| `main/kb_rp_i2s.pio` | gibt den Ton über I2S aus (PIO-Zustandsmaschine) |
| `main/kb_rp_hoch.c` | rechnet den Ton von 24 auf 48 kHz hoch, weil der Verstärker MAX98357A keine 24 kHz kann (seit 22.12.2026) |
| `main/kb_rp_datei.c` | `fopen`, `remove`, `rename` für `kb_karte.c` über FatFs |
| `main/kb_rp_platz.c` | sucht auf der Karte eine Stelle für den Stand, weitab von den Tondateien (seit 22.12.2026) |
| `main/kb_rp_absturz.c` | nach einem Absturz: sofort still, dann Neustart; die Stelle steht danach im Protokoll (seit 22.12.2026) |
| `main/hw_config.c` | Speicherkarte an SPI0: Pins und Takt |
| `main/kb_rp_sd.c` | der Kartentreiber der Bibliothek mit drei Ergänzungen: Karte neu anmelden, Karten ohne Prüfsummen, Geschriebenes zur Probe zurücklesen (seit 22.12.2026) |
| `main/kb_rp_config.h` | Pins und Einstellungen; jeder Wert lässt sich mit `-D…` beim Bauen ändern |

Unterschiede zum ESP32-S3: keine Tasten-Platine (die Tasten gibt es also immer); Protokoll über USB und UART0 (GP0, GP1); keine Kopfhörerbuchse (`KB_PIN_KOPFHOERER=-1`).

**Die Speicherkarte:** microSD mit 4 bis 32 GB (SDHC), FAT32, gebaut von `abenteuer/karte.mjs` (Karte Format 11). Ältere kleine Karten bis 2 GB (SDSC) kann der Treiber der Karte nicht (gefunden am 22.12.2026 im Emulator; am ESP32-S3 gehen sie). Das Gerät meldet dann im Protokoll „Keine Speicherkarte … microSD mit 4 bis 32 GB, FAT32“. Die Karte lässt sich im Betrieb ziehen und wieder einstecken. Karten, die keine Prüfsummen können (den Befehl CMD59 lehnen sie ab, wie die Intenso mit 16 GB in Prototyp 1), gehen auch.

**Speicher:** Der Stapel hat 4 KB (`PICO_STACK_SIZE=0x1000` in `CMakeLists.txt`; gemessen werden rund 2,7 KB, die Vorgabe des SDK von 2 KB reichte nicht). Der Quarz der Platine bekommt beim Einschalten 64 ms zum Anschwingen (`PICO_XOSC_STARTUP_DELAY_MULTIPLIER=64`; die Vorgabe des SDK sind rund 6 ms; für den Quarz ABLS in der Bauform HC-49 ist das knapp, andere Platinen mit eigenem Quarz nehmen ebenfalls 64).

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

Solange keine Platine da ist, läuft die **echte Firmware** auf dem Rechner: `main/kb_rp_main.c`, `main/kb_rp_datei.c`, `main/kb_rp_platz.c`, `main/kb_rp_hoch.c` und die Logik aus `../esp32-s3/main/`, unverändert übersetzt. Ersetzt sind nur das Pico-SDK und FatFs (`test/sim/`). Tasten, LEDs, Verstärker und Speicherkarte sind nachgebaut, die Uhr ist simuliert: Ein ganzer Abend dauert ein paar Sekunden. Jedes Einschalten ist ein eigener Prozess, so lässt sich der Strom an jeder Stelle abschalten, auch mitten im Speichern.

Ein simuliertes Kind sieht nur, was ein Kind sieht (welche Taste wie leuchtet, ob etwas zu hören ist), und drückt, wie Kinder drücken: Tasten prellen, es drückt schon während der Frage, doppelt, zu lange, mit der flachen Hand, es schaltet mitten im Satz aus, Geschwister wechseln das Buch, manche drücken nie. Nach jedem Einschalten prüft der Prüfstand den Stand auf der Karte.

```bash
bash firmware/rp2040/test/pruefstand.sh               # alle Szenarien, fünf Gruppen nebeneinander, 1 bis 3 Minuten
bash firmware/rp2040/test/pruefstand.sh hand strom    # nur diese
# Was das Kind hört und sieht (Zeit, Licht, Sätze), und je Tag Länge, Zeit bis zur ersten Frage, längste Strecke ohne Frage:
node firmware/rp2040/test/protokoll.mjs /tmp/kb_pruefstand/brav.log /tmp/kb_pruefstand/karte/inhalt.json
node firmware/rp2040/test/protokoll.mjs /tmp/kb_pruefstand/brav.log /tmp/kb_pruefstand/karte/inhalt.json --zahlen
# winter.log gehört zur Karte mit zwei Staffeln: karte-2/inhalt.json
```

Die CI führt alle Szenarien aus (Job `pruefstand-rp2040` in `.github/workflows/firmware.yml`).

| Szenario | Das Kind | Geprüft wird |
| --- | --- | --- |
| `brav`, `mutig`, `vorsichtig`, `neugierig`, `ungeduldig`, `gruebler` | spielt sieben Abende je einen Tag, jedes auf seine Art: wählt, was es mag, immer Schwert, immer Schild, immer Laterne, drückt zu früh und doppelt, denkt so lange nach, bis die Nachfrage kommt | jeder Tag läuft zu Ende und ist danach gespeichert; der Hinweis auf das Menü kommt nach Tag 1 und 2, danach nicht mehr |
| `still` | drückt nie | der Tag läuft zu Ende und zählt nicht (so gewollt seit 04.12.2026) |
| `klein` | haut auf die Tasten und wird 25 Mal irgendwann ausgeschaltet | kein Stand geht kaputt oder verliert Tage |
| `strom` | Strom weg an jeder Stelle, an der Tag 2 gespeichert wird | der Stand ist danach Tag 1 oder Tag 2, nie kaputt |
| `abendlied` | schaltet aus, sobald das letzte Stück beginnt (Gute-Nacht-Satz mit Abendlied) | der Tag ist trotzdem gespeichert |
| `geschwister` | zwei Brüder, zwei Bücher | jedes Buch behält seinen Stand; nach dem Einschalten nennt der Erzähler das Buch, wenn beide benutzt werden, sonst nicht (seit 23.12.2026) |
| `hand`, `hand-oft` | flache Hand auf alle Tasten, einmal und 100 Mal | es geschieht nichts |
| `entdecker` | probiert alles: Noch einmal, dabei, Lautstärke bis an die Grenzen, alte Tage, Menü, Rückblick, Pause | Grenzen halten, ein alter Tag ändert den Stand nicht |
| `festhalten` | eine Taste bleibt lange unten (bis 120 s), auch an einer Wahl, dazu 60 s der Ellbogen auf allen Tasten | nichts hängt: der Tag läuft danach zu Ende und ist gespeichert |
| `ende` | hat Tag 7 gespielt und verloren und startet ihn noch einmal: mit der Erzähltaste, über die Laterne und über „gestern noch einmal“ im Menü; später, nach einem Sieg, lässt es das Gerät sechs Minuten liegen, drückt dann die Erzähltaste zweimal, öffnet das Menü und wählt „weiter“ | verloren: Tag 7 wird noch einmal angesagt, gespielt und gespeichert, auf jedem der drei Wege (seit 23.12.2026); gewonnen: das Licht geht nach 5 Minuten aus, der erste Druck macht es wieder an; jeder dieser drei Drücke bringt „In diesem Buch ist kein neuer Tag da.“, die beiden Drücke auf die Erzähltaste danach den Hinweis auf das Menü, „weiter“ nicht (seit 17.12.2026); alte Tage gehen noch |
| `vergessen` | lässt das Gerät 8 Stunden an, auch in der Pause | kein Absturz; 2 Minuten nach dem Tag (seit 22.12.2026, vorher 5) und 5 Minuten nach Beginn der Pause geht das Licht aus und bleibt aus, bis der Druck am Morgen es wieder anmacht und weitermacht (seit 17.12.2026) |
| `uhr` | spielt einen Abend, während die Uhr des Geräts überläuft (die Millisekunden-Uhr hat 32 Bit und beginnt nach 49,7 Tagen am Strom wieder bei null); der Überlauf fällt an 33 Stellen: ins Erzählen, an eine Wahl, ins Speichern, in die Minuten danach, ins Dunkle | jeder Abend gelingt wie sonst: Tag zu Ende, gespeichert, Licht nach 2 Minuten aus, ein Druck weckt (seit 22.12.2026; mit einem absichtlich falschen Zeitvergleich schlägt das Szenario an) |
| `zufall`, `zufall-2` | je 30 Kinder mit zufälliger Art, ausgeschaltet zu zufälligen Zeiten, manchmal mitten im Speichern | kein Absturz, kein kaputter Stand, kein verlorener Tag |
| `winter` | dasselbe mit 20 Kindern auf einer Karte mit zwei Staffeln, vom letzten Tag der ersten an (seit 23.12.2026; kommt dabei niemand in Staffel 2, sind noch einmal 20 dran) | wie `zufall`; dazu die Regel unten über Staffeln hinweg: Ohne Sieg kommt der letzte Tag wieder, danach beginnt Staffel 2 |

In jedem Szenario gilt außerdem: Immer wenn das Gerät bereit ist, rechnet der Prüfstand allein aus der Datei auf der Karte nach, welcher Tag dran ist; bietet das Gerät einen anderen an, ist das ein Fehler (seit 23.12.2026). Und (seit 17.12.2026): Leuchtet noch eine Taste, obwohl seit mehr als `KB_DUNKEL_S` (5 Minuten) und 2 s keine Taste neu gedrückt wurde, nichts zu hören war und keine Karte gelesen wurde, ist das ein Fehler. Nach dem Ende eines Tages gilt statt der 5 Minuten die kürzere Zeit `KB_BED_HERUNTER_MS` (2 Minuten, seit 22.12.2026). Und jede Kinder-Art hört an jedem Abend Tastenklänge, nie mehr zweite als erste (der Prüfstand hat dafür eigene, stumme Dateien in derselben Länge). Im Protokoll steht, wann das Licht von selbst ausging („Licht aus“, gezählt, wenn es 2 s aus bleibt) und wann es wieder anging („Licht an“). Außerdem (seit 22.12.2026): kein Ton bei ausgeschaltetem Verstärker, und nach dem Einschalten des Verstärkers kommen zuerst mindestens 7,5 ms Stille (so lange braucht der MAX98357A höchstens).

**Grenzen.** Die Tondateien sind Töne mit der Länge des echten Satzes. Die Längen sind geschätzt (`test/dauern.mjs`, aus Zeichen, Sätzen und Kommas, abgeglichen mit der Karte vom 11.12.2026, im Mittel rund 6 % daneben). Echte Hardware fehlt: Verstärker, Lautsprecher, Tasten, Karte und Strom verhalten sich am Gerät anders. Der Prüfstand ersetzt die Abnahme unten nicht.

**Was er am 17.12.2026 gefunden hat (behoben):** Erstens fehlte in `main/kb_rp_main.c` der Hinweis auf das Menü nach Tag 1 und 2 (`kb_bed_menue_hinweis`). Zweitens ging ein Tag verloren, wenn ein Kind beim Abendlied ausschaltete (rund 15 s am Ende jedes Tages): Gespeichert wurde erst danach. Jetzt speichern beide Firmwares kurz bevor das letzte Stück beginnt (`kb_bed_vor_letztem`). Drittens wechselte ein Schlag mit der flachen Hand auf alle Tasten in 78 von 100 Fällen das Buch und in 59 die Lautstärke. Jetzt zählt nichts, solange drei oder mehr Tasten zugleich unten sind (`KB_BED_HAND_TASTEN`). Beides gilt auch für den ESP32-S3 (`../esp32-s3/README.md`, „Die Tasten“).

**Danach verbessert (17.12.2026, Auftrag des Betreibers „Verbessere es basierend von deinem test“):** Nach dem letzten Tag blieb das Gerät auf die Erzähltaste still; jetzt sagt der Erzähler „In diesem Buch ist kein neuer Tag da.“ und danach den Hinweis auf das Menü (nach „weiter“ im Menü nur den ersten Satz; Karte Format 9, `kb_bed_kein_neuer_tag`). Ein vergessenes Gerät leuchtete die ganze Nacht; jetzt gehen nach `KB_DUNKEL_S` (300 s) ohne neuen Druck und ohne Ton alle Lichter aus (nie an einer Wahl, im Takt oder im Menü), und jeder neue Druck macht sie wieder an (`kb_bed_dunkel_ms`). Beides auch im ESP32-S3. Eine unabhängige Prüfung (Claude Fable, nur der Diff) fand keinen Fehler; ihre Hinweise sind umgesetzt (kein Kreis im Menü, an einer Wahl nie dunkel, eine liegende Taste hält nicht wach, der Prüfstand zählt das Dunkelwerden genauer und prüft das Wecken).

## Emulator: die fertige Firmware auf einem nachgebildeten Chip (seit 22.12.2026)

Der Prüfstand ersetzt das Pico-SDK und FatFs. Fehler in den Treibern sieht er darum nicht. Der Emulator schließt diese Lücke: Dieselbe Datei `kunibert.uf2`, die später auf das Gerät kommt, läuft auf einem nachgebildeten RP2040 ([rp2040js](https://github.com/wokwi/rp2040js) 1.4.4, MIT-Lizenz, nur zum Testen, kommt nicht in die Firmware). Echt sind damit auch das Pico-SDK, FatFs, der Treiber der Speicherkarte, die Tonausgabe über PIO und DMA, die Uhr und alle Unterbrechungen.

Nachgebaut ist die Welt um den Chip (`test/emulator/`):

| Datei | Was |
| --- | --- |
| `sd-karte.mjs` | eine Speicherkarte am SPI-Bus: Anmeldung, Prüfsummen, Lesen und Schreiben einzelner und mehrerer Blöcke; einstellbar träge, mit Hängern, ohne Prüfsummen, mit gestörter Leitung, mit unlesbaren Stellen, mit Stellen, an denen sie nichts annimmt, als alte kleine Karte (SDSC); schreibt mit, was die Firmware schreibt |
| `karte-bauen.mjs` | baut aus `abenteuer/karte.mjs` ein echtes FAT32-Abbild (`mkfs.vfat`, `mcopy`); die Tondateien sind Töne, deren Werte die Nummer des Stücks tragen: So erkennt der Test an den Pins, welches Stück läuft |
| `geraet.mjs` | der Chip mit Karte, vier Tasten, vier LEDs (Helligkeit aus dem PWM), Verstärker-Pin, ein Mithörer an den I2S-Pins, die Protokollzeilen; misst Stapel, Arbeitsspeicher und wie lange der Prozessor schläft; kann abstürzen und startet dann neu wie der echte Chip (Watchdog) |
| `emulator.mjs` | die Szenarien |
| `emulator.sh` | baut die Firmware, holt das Start-Programm des Chips (Boot-ROM B1, aus rp2040js, mit Prüfsumme; liegt nicht im Repo) und startet alles |

```bash
bash firmware/rp2040/test/emulator/emulator.sh                    # baut die Firmware und spielt alle Szenarien, rund 5 Minuten
bash firmware/rp2040/test/emulator/emulator.sh tag karte-ziehen   # nur diese
bash firmware/rp2040/test/emulator/emulator.sh --kann             # sagt nur, ob hier alles Nötige da ist
```

Braucht: alles aus „Bauen“ (Pico-SDK in `/tmp/pico-sdk` oder `PICO_SDK_PATH`, FatFs in `/tmp/fatfs` oder `KB_FATFS_PATH`), dazu `node`, `curl` und die Pakete `dosfstools` und `mtools`. Mit `KB_FIRMWARE_UF2=<Datei>` und `KB_FIRMWARE_ELF=<Datei>` läuft eine schon gebaute Firmware. So macht es die CI (Job `build-rp2040`): Sie prüft genau die Datei, die sie danach als Artefakt `kunibert-rp2040-uf2` anbietet. Besteht sie nicht, gibt es keine Datei zum Herunterladen. Ohne Angabe laufen vier Gruppen nebeneinander (`gruppe` am Szenario). Ergebnisse und Zahlen liegen danach in `/tmp/kb_emulator/ergebnis.json` (`KB_EMULATOR`).

| Szenario | Was geschieht | Geprüft wird |
| --- | --- | --- |
| `ohne-karte` | Einschalten ohne Karte, dann Karte einstecken | Meldung im Protokoll, die Erzähltaste blinkt, kein Ton; nach dem Einstecken und einem Druck ist das Gerät bereit |
| `tag` | Tag 1 und Tag 2 mit Tastendrücken an jeder Wahl, Buch wechseln, aus und wieder an | jedes Tonstück kommt vollständig und ohne Stille mittendrin an den Pins an; kein Stück fehlt; Suchen auf der Karte höchstens 40 Lesebefehle je Stück und Pause zwischen zwei Stücken im Mittel höchstens 30 ms; der Tag wird vor dem letzten Stück gespeichert; Dateisystem danach sauber (`fsck.fat`); `STAND/STAND.TXT` und `STAND/BUCH.TXT` stimmen; kein `STAND.NEU` bleibt liegen; keine Datei trägt eine Uhrzeit; ein PC legt neue Dateien danach weiter hinter die Geschichte, nicht zum Stand; Stapel höchstens drei Viertel von 4 KB; mindestens 64 KB Arbeitsspeicher frei |
| `strom-weg` | Der Test zeichnet auf, was die Firmware beim Speichern eines Tages auf die Karte schreibt, und schaltet nach jedem Schreibschritt den Strom ab; dazu je Schritt ein Block mit Datenmüll (Strom weg mitten im Schreiben) | Das Gerät wird jedes Mal wieder bereit; der Stand ist der alte oder der neue, nie ein halber. Mit Datenmüll darf der Stand verloren gehen, die Geschichte nie: In keinem Block, den das Gerät schreibt, stand vorher etwas von ihr, auch nicht in der Belegungstabelle |
| `karte-ziehen` | Karte mitten im Tag ziehen und wieder einstecken; Karte tauschen, während das Gerät wartet | der Tag bricht ab und zählt nicht; das Gerät liest die Karte wieder, ohne Aus- und Einschalten; der Tag lässt sich neu starten |
| `bedienung` | Menü, Bücher wechseln auf beiden Wegen, „gestern noch einmal“, Rückblick mit gehaltenem Schild | die richtigen Sätze, die richtigen Lichter, `BUCH.TXT`, Stand nach Aus und An, Stapel |
| `takt` | Ton läuft | an den Pins kommt jeder Wert so an, wie ihn die Firmware schickt (links und rechts gleich), 48.000 Werte je Sekunde, jeder Zwischenwert ist richtig berechnet, Verstärker an |
| `langsame-karte` | eine träge Karte (2 ms je Lesebefehl) mit Hängern von 250 ms | der Tag läuft zu Ende und wird gespeichert; Stille mitten in einem Stück höchstens 300 ms |
| `ruhe` | Das Gerät wartet 10 s, dann 5 Minuten niemand | wartend: Die Erzähltaste atmet, die Wahltasten sind aus, der Verstärker ist aus, der Prozessor schläft über 98 % der Zeit, die Karte bleibt in Ruhe; nach 5 Minuten alle Lichter aus; ein Druck startet den Tag |
| `andere-karten` | eine alte kleine Karte (512 MB, SDSC), dann eine Karte mit 4 GB ohne Partitionstabelle und mit 4-KB-Clustern | kleine Karte: klare Meldung, kein Ton, und die nächste Karte wird ohne Aus- und Einschalten gelesen; andere Formatierung: Tag 1 spielt, wird gespeichert (auch hier nur in leere Blöcke), Dateisystem sauber |
| `pruefsummen` | eine Karte, die „Prüfsummen an“ (CMD59) ablehnt und statt der Prüfsumme 0xFFFF schickt; danach eine gewöhnliche; dazu eine, die ablehnt und trotzdem richtige schickt | alle drei werden gelesen; auf der ersten läuft Tag 1 und wird gespeichert; bei der gewöhnlichen sind Prüfsummen wieder an |
| `stoerung` | auf der Leitung zur Karte kippen Bits: beim Lesen in jedem 40. Block; beim Schreiben wird jeder der 6 Blöcke eines Buchwechsels einmal verfälscht, mit und ohne Prüfsummen | kein Tonstück kommt falsch an; das Buch ist jedes Mal richtig gespeichert, das Dateisystem sauber |
| `unlesbar` | eine beschädigte Karte: Die Belegungstabelle hinter der Geschichte lässt sich nicht lesen; dann eine mit einer kaputten Stelle mitten in einer Tondatei; dann eine, die nach dem Einbinden gar nichts mehr liefert | nach höchstens 12 s bereit (gemessen 7,6 s: Der Treiber wartet an einer kaputten Stelle 6 s), das Gerät erzählt und speichert; an der kaputten Stelle rund 6 s Stille, dann geht der Tag weiter und zählt; bei der dritten Karte eine klare Meldung, und die nächste heile wird ohne Aus- und Einschalten gelesen |
| `schreibfehler` | die Karte nimmt nichts an: erst nur an den ersten drei Stellen, die das Gerät für den Stand aussucht; dann ab dem Speichern gar nichts mehr, mit Fehlermeldung und ohne; dann schon beim Einschalten, wenn der Ordner `STAND` fehlt oder ein `STAND.NEU` liegen geblieben ist | der Stand kommt an die vierte Stelle, Tag 2 ist dran, Dateisystem sauber; sonst ist der ganze Tag zu hören, auch der letzte Satz mit dem Abendlied und ohne lange Pause davor, der Fehler steht im Protokoll, und das Gerät wird wieder bereit und erzählt |
| `absturz` | fünfmal ein schwerer Fehler mitten im Satz, zu verschiedenen Zeiten, einmal über `panic()` des Pico-SDK; dann eine `STAFFEL.KB`, die nicht in den Arbeitsspeicher passt | sofort still, Neustart, die Karte wird wieder gelesen, das Gerät ist bereit; im Protokoll steht die richtige Stelle; zu große Datei: klare Meldung, die Erzähltaste blinkt, kein Absturz |
| `staffelwechsel` | eine Karte mit zwei Staffeln, die ersten sechs Tage sind gespielt: Tag 7 verlieren, noch einmal spielen und gewinnen, dann Tag 1 von Staffel 2 (seit 23.12.2026) | nach dem Verlieren ist wieder Tag 7 dran, mit Ansage; nach dem Sieg sagt der Erzähler „Es ist Winter im Tal. Tag eins …“; der Stand auf der Karte ist Wort für Wort der, den `abenteuer/folge.mjs` für dieselben Tasten ausrechnet; Dateisystem sauber; mindestens 64 KB Arbeitsspeicher frei |
| `ohne-stand-ordner` | eine Karte, auf der der Ordner `KUNIBERT/STAND` fehlt; dieselbe noch einmal, und die ersten drei Stellen nehmen nichts an | das Gerät legt ihn beide Male an und speichert hinein, auch hier nur in leere Blöcke; nur der Eintrag `STAND` steht im Ordner `KUNIBERT` neben der Geschichte |

**Was er am 22.12.2026 gefunden hat (behoben, beide Firmwares, wo es beide betrifft):**

1. **Karte gezogen und wieder eingesteckt: Das Gerät fand sie nie wieder** („Keine Speicherkarte (FatFs-Fehler 1)“ bis zum Aus- und Einschalten). Der Treiber merkte sich „Karte angemeldet“. Jetzt meldet die Firmware die Karte nach jedem Fehler ab (`kb_rp_sd_neu_anmelden` in `main/kb_rp_sd.c`). Ohne diese Korrektur schlägt `karte-ziehen` mit 5 Fehlern an.
2. **Die Pausen zwischen den Sätzen wuchsen mit der Staffel.** Alle rund 4.200 Tondateien lagen in einem Ordner; FatFs sucht dort der Reihe nach. Am Ende der Staffel waren das bis zu 253 zusätzliche Lesebefehle je Satz (28.899 statt 4.605 Lesebefehle an einem Tag): rund 0,1 s Pause mit einer schnellen Karte, rund 0,5 s mit einer trägen (2 ms je Lesebefehl), der Tag wurde damit 70 % länger. Seit Karte Format 10 liegen die Tondateien zu je 100 in Unterordnern (`T/042/04217.WAV`): rund 10 Lesebefehle je Satz, die Pause ist nicht mehr messbar.
3. **Der Stapel war zu klein.** Das SDK gibt 2 KB vor, gebraucht werden bis zu 2.552 Byte (tiefste Stelle: die Tonausgabe unterbricht das Lesen der Karte). Darunter liegt der Arbeitsspeicher von `malloc`; getroffen hätte es die Karte im Speicher. Jetzt 4 KB, und der Test misst den Verbrauch bei jedem Lauf.
4. **Die Staffel-Datei brauchte doppelt so viel Arbeitsspeicher wie nötig** (der Puffer wuchs durch Verdoppeln auf 64 KB für 41 KB). Jetzt fragt `kb_karte.c` zuerst die Größe: 49 KB statt 74 KB belegt.
5. **Der Stand lag im selben Ordner wie die Geschichte.** Strom weg mitten im Schreiben eines Ordner-Eintrags kann den ganzen Block treffen. Seit Format 10 liegt der Stand in `KUNIBERT/STAND/`: Im schlimmsten Fall geht der Stand verloren, die Geschichte nicht. Dazu gehört Punkt 10.
6. **Alte kleine Karten (bis 2 GB) gehen nicht.** Der Treiber kann sie nicht. Die Meldung nennt jetzt die passende Karte.
7. **Eine Karte, die keine Prüfsummen kann, fand das Gerät nicht** („Keine Speicherkarte“). Solche Karten gibt es: Die Intenso mit 16 GB lehnte am 07.12.2026 in Prototyp 1 den Befehl CMD59 ab. Ihre Prüfsummen zählen dann nach der SD-Vorschrift nicht, der Treiber prüfte sie trotzdem. Jetzt geht es bei so einer Karte ohne weiter (`melde_an` in `main/kb_rp_sd.c`), wie am ESP32-S3 seit dem 07.12.2026. Ob die Intenso falsche oder richtige Prüfsummen schickt, ist nicht gemessen; beides geht.
8. **Ein gekipptes Bit beim Schreiben blieb unbemerkt.** Die Karte lehnt so einen Block ab, die Bibliothek überhört das aber bei einem einzelnen Block (`write_block` in `sd_card_spi.c`). Im Test ging so jeder der 6 Blöcke eines Buchwechsels verloren: Der Stand fehlte oder das Dateisystem war beschädigt. Jetzt liest das Gerät jeden geschriebenen Block zurück und schreibt ihn bei einem Fehler noch einmal (`schreibe` in `main/kb_rp_sd.c`). ESP-IDF am ESP32-S3 meldet den Fehler selbst.
9. **Der Verstärker auf der bestellten Platine kann 24 kHz nicht.** So viele Werte je Sekunde haben die Tondateien, und so gab die Firmware sie aus. Das [Datenblatt des MAX98357A](https://www.analog.com/media/en/knowledge-bundles/max98357a-max98357b.md) nennt 24 kHz ausdrücklich „NOT supported“ (es gehen 8, 16, 32, 44,1, 48, 88,2 und 96 kHz). Was dann zu hören wäre, zeigt kein Test auf dem Rechner. Jetzt rechnet die Firmware den Ton auf 48 kHz hoch (`main/kb_rp_hoch.c`, eigener Test `test/test_hoch.c`); die Tondateien bleiben, wie sie sind. Außerdem kommt nach dem Einschalten des Verstärkers erst etwas Stille: Er braucht dafür bis zu 7,5 ms; vorher kam der Ton nach höchstens 2,7 ms, und die ersten Millisekunden eines Satzes wären untergegangen. Der NS4168 (Prototyp 1) kann 8 bis 96 kHz, darum bleibt es am ESP32-S3 bei 24 kHz.
10. **Der Stand lag in der Belegungstabelle der Karte neben der Geschichte** (Hinweis der unabhängigen Prüfung). Ein Block dieser Tabelle beschreibt 128 Stücke der Karte, also 4 MB. FatFs legte den Stand gleich hinter die letzte Tondatei. Fiel beim Speichern der Strom aus und verdarb die Karte dabei diesen Block, waren bis zu 4 MB Ton nicht mehr zu finden, im Versuch 17 Sätze, auch das Menü. Jetzt sucht das Gerät nach dem Einbinden der Karte eine Stelle, an der die Tabelle leer ist, und schreibt nur dort (`main/kb_rp_platz.c`, eigener Test `test/test_platz.c`). Mit der alten Firmware schlägt `strom-weg` an. Einmal nachgerechnet mit dem echten FatFs auf zehn Karten (4 bis 64 GB, Stücke von 0,5 bis 32 KB, je 2.000 Mal gespeichert): kein einziges Mal in einem Block mit Geschichte. Ist die Karte fast voll oder dort nicht lesbar, sucht FatFs wie immer. Am ESP32-S3 ist das nicht umgesetzt.
11. **Ein Absturz ließ das Gerät tot stehen.** Das Pico-SDK und die Bibliothek der Speicherkarte warten dann auf einen Debugger, für immer. Mit den zwei DMA-Kanälen (unten) hätte es dazu endlos gebrummt: Sie spielen das letzte Stück Ton weiter, auch wenn der Prozessor steht. Jetzt schaltet die Firmware den Verstärker ab und startet neu (`main/kb_rp_absturz.c`); im Emulator vergehen bis zur Ruhe weniger als 0,1 ms. Einen echten Absturz hat der Emulator nie gezeigt; der Test löst ihn selbst aus.
12. **Zu wenig Arbeitsspeicher brach das Programm ab, statt es zu melden** (`PICO_MALLOC_PANIC`, Vorgabe des SDK). Betroffen wäre eine `STAFFEL.KB` ab rund 240.000 Byte; heute hat sie 41.647. Jetzt steht die Meldung im Protokoll, und die Erzähltaste blinkt.

**Danach gefunden (23.12.2026, behoben):**

13. **Eine einzige kaputte Stelle in einer Tondatei beendete den Tag.** Er zählte dann nicht und kam beim nächsten Mal wieder nur bis zu diesem Satz: Die Geschichte ging nie weiter. Jetzt ist es dort rund 6 s still, und sie geht mit dem nächsten Satz weiter; erst nach fünf unlesbaren Stücken hintereinander, oder wenn die Karte weg ist, endet der Tag (`kb_karte_nur_eine_stelle`, beide Firmwares).
14. **Eine Karte, die keine Daten mehr annimmt, legte auch das Lesen lahm.** Flash-Speicher geht oft so kaputt: Er lässt sich noch lesen, aber nicht mehr beschreiben (nach meinem Wissen). FatFs hält den abgelehnten Block fest und will ihn vor jedem weiteren Zugriff noch einmal schreiben. Im Versuch fehlte am Ende des Tages der letzte Satz mit dem Abendlied, und fehlte der Ordner `STAND`, wurde das Gerät nie bereit. Jetzt bindet es die Karte danach neu ein und versucht es an einer anderen Stelle, höchstens viermal (`kb_rp_platz_bereit` in `main/kb_rp_platz.c`, `KB_KARTE_SCHREIB_VERSUCHE`). Nimmt die Karte nirgends etwas an, ist der Tag trotzdem ganz zu hören; danach kommt aber wieder derselbe. Mit der Fassung vom 22.12.2026 schlägt `schreibfehler` an.
15. **Auf einer fast kaputten Karte konnten alle gespielten Tage verloren gehen** (Hinweis der unabhängigen Prüfung). Nahm die Karte beim Einlegen das Umbenennen von `STAND.NEU` nicht an, gab es den Stand nur noch dort, und das nächste Speichern leerte diese Datei zuerst. Fiel dabei der Strom aus, war alles weg. Jetzt versucht das Gerät das Umbenennen viermal, sieht jedes Mal nach, was wirklich auf der Karte liegt, und leert nie die einzige Kopie (`loese_ab` in `../esp32-s3/main/kb_karte.c`, beide Firmwares). Geprüft mit dem Test unten.
16. **Wer den Drachen an Tag 7 nicht besiegte, konnte ihn nie mehr besiegen**, und eine zweite Staffel kannte das Gerät nicht. Beides stand anders im Plan der Geschichte. Jetzt kommt der letzte Tag wieder, bis Kunibert gewinnt, und alle Staffeln stehen auf einer Karte mit einem Spielstand (Karte Format 11, beide Firmwares, [`abenteuer/README.md`](../../abenteuer/README.md)). Der Sieg zählt auch, wenn das Kind den verlorenen Tag über die Laterne oder über „gestern noch einmal“ startet; in der ersten Fassung zählte er dort nicht (Fund einer unabhängigen Prüfung). Mit einer Firmware ohne diese Regel schlagen `ende`, `winter` und `staffelwechsel` an.

Beim selben Umbau vorsorglich geändert (22.12.2026): Der Takt zum Verstärker hing daran, dass der Prozessor nach jedem Stück Ton in 0,3 ms das nächste anstieß; mit 48 kHz wären es nur noch 0,17 ms gewesen. Jetzt stoßen sich zwei DMA-Kanäle gegenseitig an, und der Prozessor hat 2,7 ms Zeit zum Nachfüllen. Gemessen setzt der Takt nie aus.

Gemessen mit der verbesserten Firmware (Emulator, 22.12.2026): Stapel höchstens rund 2.700 Byte von 4.096; 51 KB mit `malloc` belegt, 190 KB frei; beim Erzählen arbeitet der Prozessor rund 10 % der Zeit, wartend und im Dunkeln schläft er über 99,5 %; das Gerät schreibt beim Speichern eines Tages 24 Blöcke und nie eine Uhrzeit.

**Grenzen.** Der Emulator rechnet, er misst keinen Strom und keine Spannung: Verstärker, Lautsprecher, LEDs, Akku, Laden und der Quarz sind nicht dabei. Die Karte ist ein Modell: Echte Karten sind verschieden schnell und haben eigene Fehler. USB ist nicht nachgebildet (das Protokoll kommt über UART0). Die Tondateien sind um den Faktor 30 gekürzt (`--tempo`), sonst dauerte ein Lauf zu lange. Der Emulator ersetzt die Abnahme unten nicht.

### Speichern auf fast kaputten Karten (Zufallsprüfung, seit 23.12.2026)

Der Spielstand ist das Einzige auf der Karte, was sich nicht neu bauen lässt. `test/test_speichern.c` schreibt ihn am Rechner mit dem echten FatFs und den echten Dateien `main/kb_rp_platz.c`, `main/kb_rp_datei.c` und `../esp32-s3/main/kb_karte.c` auf Tausende Karten im Arbeitsspeicher. Der Zufall macht sie schlecht: Stellen, die nie etwas annehmen, einzelne abgelehnte oder falsch gemeldete Schreibversuche, eine unlesbare Stelle, Strom weg, Karte gezogen, Ordner `STAND` weg. Nach jedem Einlegen muss jeder Tag noch da sein, den das Gerät schon als gespeichert gemeldet oder gelesen hat, nach jedem Speichern muss sich wieder ein Satz lesen lassen, und an einer unlesbaren Stelle wartet das Gerät höchstens einmal.

```bash
bash firmware/rp2040/test/speichern.sh              # 4.000 Karten, rund 30 s (Job build-rp2040)
bash firmware/rp2040/test/speichern.sh 60000 5000   # 60.000 Karten ab Nummer 5000
```

Braucht `cc`, `node` und FatFs in `/tmp/fatfs` (oder `KB_FATFS_PATH`). Jede Karte hat eine Nummer: Ein Fehler lässt sich damit wiederholen, und das Skript nennt den Befehl. Am 23.12.2026 liefen 240.000 Karten ohne Verlust. Mit der Fassung davor fehlten auf 111 von 4.000 Karten Tage, und auf 223 wartete das Gerät mehr als einmal. Die Karten sind mit Absicht viel schlechter als echte: Wie oft so etwas vorkommt, sagt der Test nicht.

## Abnahme am Gerät (offen)

1. Spricht das Protokoll (USB-Konsole, 115200 Baud) beim Start „ohne Funk, ohne Mikrofon“? Steht dort irgendwann „Das Gerät ist abgestürzt und hat neu gestartet“, diese Zeile aufheben: Mit ihr findet Claude die Stelle im Programm (`arm-none-eabi-addr2line -e kunibert.elf <Stelle>`; `kunibert.elf` aus demselben CI-Lauf, Artefakt `kunibert-rp2040-elf`).
2. Liest es eine Karte von `abenteuer/karte.mjs` (Format 11, microSD mit 4 bis 32 GB)?
3. Klingt der Ton sauber, ohne Knacken zwischen den Stücken und beim Lesen der Karte, auch mit offener USB-Konsole? Ist das erste Wort nach einer Stille ganz da? (Der Verstärker bekommt 48 kHz, seit 22.12.2026.)
4. Leuchten die vier LEDs wie mit der Tasten-Platine (`../esp32-s3/README.md`, „Die Tasten“)?
5. Wird `KUNIBERT/STAND/STAND.TXT` nach einem Tag geschrieben, und bleibt der Stand nach dem Ausschalten?
6. Beim Abendlied ausschalten: Beginnt nach dem Einschalten der nächste Tag? Ist vor dem letzten Satz eine Lücke zu hören (dort wird jetzt gespeichert)? Mit der flachen Hand auf alle Tasten: Geschieht nichts? Nur Erwachsene.
7. Den letzten Tag ohne Sieg zu Ende hören und die Erzähltaste drücken: Kommt derselbe Tag noch einmal (seit 23.12.2026)? Nach einem Sieg die Erzähltaste drücken: Kommt „In diesem Buch ist kein neuer Tag da.“ und danach der Hinweis auf das Menü (vorher den Satz vertonen und die Karte neu bauen)? Das Gerät 5 Minuten liegen lassen: Gehen alle LEDs aus, und macht ein Druck sie wieder an? Nur Erwachsene.
8. Karte mitten im Tag ziehen und wieder einstecken (seit 22.12.2026): Bricht der Tag ab, und spielt das Gerät nach einem Druck auf die Erzähltaste wieder, ohne Aus- und Einschalten? Nur Erwachsene.
9. Zwanzigmal aus- und einschalten, auch mit fast leerem Akku: Startet das Gerät jedes Mal (Quarz)? Wie lange hält ein voller Akku, wenn das Gerät eingeschaltet liegen bleibt (das Licht geht aus, der Chip schläft noch nicht tief; Schätzung: ein bis zwei Tage)?
10. Buch nach dem Einschalten (seit 23.12.2026): wie Punkt 19 in `../esp32-s3/README.md`. Nur Erwachsene.
