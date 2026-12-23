# Firmware für das Endgerät (ESP32-S3)

Das Seriengerät soll ein ESP32-S3 werden; der erste Aufbau läuft auf dem Raspberry Pi 5 (`pi-client/`). Diese Firmware entsteht in Stufen (M1 bis M6). Sie spricht dieselbe Schnittstelle wie der Pi-Client: [`docs/picastAI-Pi-API.md`](../../docs/picastAI-Pi-API.md).

> **Stand (11.11.2026): Entwurf der Stufen M1 bis M5. Auf keinem Gerät gelaufen.** Die CI baut die Firmware mit ESP-IDF v5.5 (`.github/workflows/firmware.yml`); das zeigt nur, dass der Code übersetzt. Ob Ton, Tasten und Zeiten am Gerät stimmen, ist offen. Die Logik ohne Hardware (Zustände, WAV-Kopf, Ursprung, Wiederholung) ist auf dem Rechner getestet. Ein Entwicklungsboard ist noch nicht gewählt.

## Stufen

| Stufe | Inhalt | Stand |
| --- | --- | --- |
| M1 | WLAN verbinden, Server über HTTPS erreichen (`GET /health`), Zertifikat prüfen | Entwurf, baut in der CI |
| M2 | Aufnahme vom Mikrofon, `POST /v1/device/question` | Entwurf, baut in der CI |
| M3 | Antwort abrufen und beim Laden abspielen; ein neuer Tastendruck stoppt die Wiedergabe (wie im Pi-Client, seit 12.11.2026) | Entwurf, baut in der CI |
| M4 | Tasten, LED, Zustandsautomat wie im Pi-Client | Entwurf, baut in der CI |
| M5 | Fehler, Wiederholung, Zeitgrenzen | Entwurf, baut in der CI |
| M6 | WLAN-Einrichtung ohne Rechner, Updates mit Rückfall, Schutz des Tokens | begonnen: Einstellungen im Gerät, serielle Konsole, Flash-Aufteilung für Updates mit Rückfall (Entwurf); offen: Einrichtung ohne Kabel, das Update selbst, Verschlüsselung |

**Aufbau, für den der Entwurf geschrieben ist (allgemein, Variante B):** ESP32-S3-Modul mit PSRAM, I2S-Mikrofon (z. B. INMP441), I2S-Verstärker (z. B. MAX98357A) mit Lautsprecher, zwei Taster gegen Masse, eine LED, optional ein Schalter für „Mikrofon aus“. Alle Pins stehen in `idf.py menuconfig` (Menü „Ritter Kunibert“ → „Anschlüsse“); die Vorgaben sind Platzhalter. Für das ESP32-S3-BOX-3 (Codec-Chips ES7210/ES8311) braucht `main/kb_audio.c` und `main/kb_board.c` eine eigene Fassung.

## Bauen und aufspielen

Voraussetzung: [ESP-IDF](https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/get-started/index.html) 5.x ist installiert und die Umgebung geladen.

```bash
cd firmware/esp32-s3
idf.py set-target esp32s3
idf.py menuconfig        # Menü "Ritter Kunibert": WLAN, Adresse des Servers, Geräte-ID, Token, Pins
idf.py build
idf.py -p <Port> flash monitor
```

### Einrichten ohne neuen Build (serielle Konsole, Teil von M6)

WLAN, Adresse des Servers, Geräte-ID und Token lassen sich über das USB-Kabel setzen. Sie liegen dann im Speicher des Geräts (NVS) und haben Vorrang vor `sdkconfig`. In `idf.py monitor`:

```text
kunibert> zeige
kunibert> setze wlan "Mein WLAN"
kunibert> setze wlan-passwort "..."
kunibert> setze server https://kunibert.example
kunibert> setze geraet esp-001
kunibert> setze token <Gerätetoken vom Server>
kunibert> neustart
```

- Neue Werte gelten nach `neustart`. `setze <name>` ohne Wert löscht einen Eintrag, `loesche` löscht alle.
- `zeige` gibt Passwort und Token nie aus, nur „gesetzt“. Die Konsole merkt sich keine Befehle.
- **Grenzen:** Der Speicher ist noch **nicht verschlüsselt**. Wer das Gerät öffnet und den Flash ausliest, bekommt WLAN-Passwort und Token. Das behebt erst die Flash-Verschlüsselung (späterer Teil von M6). Das Token steht beim Eintippen im Fenster deines Rechners: Fenster danach schließen, nichts davon in Chats kopieren.
- Auf keinem Gerät gelaufen. Die Regeln für die Werte sind auf dem Rechner getestet (`test/test_logic.c`).

- WLAN-Daten, Adresse, Geräte-ID und Token können für die Entwicklung auch in der Datei `sdkconfig` stehen (Menü „Ritter Kunibert“). Sie landen dann in der Datei `sdkconfig`. Sie steht in `.gitignore` und gehört **nicht** ins Repo.
- **Token:** Für die Entwicklung steht das Gerätetoken in `sdkconfig` und damit unverschlüsselt im Flash. Nur ein Test-Token verwenden. Stufe M6 legt es verschlüsselt ab.
- Die Adresse muss mit `https://` beginnen und ohne Schrägstrich enden, gleiche Schreibweise wie `PICASTAI_PUBLIC_BASE_URL` auf dem Server. `http://` lehnt die Firmware ab.

**Flash-Aufteilung:** `partitions.csv` legt zwei App-Plätze von je 3 MB an (braucht 8 MB Flash, also Module N8 oder N16). Damit sind später Updates über Funk möglich, ohne das Gerät neu aufzuteilen. Der Rückfall ist eingeschaltet: Eine neue Firmware gilt erst als gut, wenn sie WLAN und Server erreicht hat; sonst startet beim nächsten Start wieder die alte. **Das Update selbst gibt es noch nicht** (es braucht signierte Firmware und eine Stelle auf dem Server; nicht entworfen). Wer von einer älteren Fassung kommt: einmal `idf.py erase-flash`, dann neu aufspielen und einrichten.

**Was die Firmware tut (wie der Pi-Client):**
- Start: WLAN, dann `/health`. Erst danach leuchtet die LED dauerhaft (bereit). Fehlt WLAN oder Server, blinkt die LED schnell, und das Gerät versucht es alle 30 Sekunden wieder, auch das WLAN (kein Neustart nötig, wenn der Router später startet).
- Sprechtaste halten: Aufnahme (LED blinkt schnell), höchstens 15 s. Kürzer als 0,35 s: nichts senden.
- Schalter „Mikrofon aus“: Das Mikrofon wird nicht gelesen. Wird er während der Aufnahme umgelegt, wird die Aufnahme verworfen und nichts gesendet.
- Erzähltaste: nächster Teil der Geschichte.
- Antwort: Die `audio_url` muss zum eigenen Server gehören, sonst wird sie abgelehnt. Der Ton wird beim Laden abgespielt und nicht gespeichert. Erst wird der WAV-Kopf geprüft.
- Fehler: LED blinkt sehr schnell, nach 1 s zurück in den Ruhezustand. Höchstens ein Wiederholungsversuch, keiner nach 140 s, keiner bei 4xx.
- Im Log stehen nur Zustände und Statuscodes, keine Texte und keine Tokens.

**Abnahme am Gerät (offen):** die Punkte aus `deploy/CHECKLISTE.md`, die das Gerät betreffen, dazu: Lautstärke und Rauschen der Aufnahme (`KB_MIC_SHIFT`), Aussetzer beim Abspielen, Verhalten bei WLAN-Abbruch.

## Schon vorbereitet für M2 bis M5 (ohne Gerät testbar)

Diese Teile brauchen kein ESP-IDF und sind auf dem Rechner getestet. Die Firmware benutzt sie ab M2:

| Datei | Inhalt | Vorbild im Pi-Client |
| --- | --- | --- |
| `main/kb_state.c` | Zustände, erlaubte Wechsel, LED-Muster, Regel „Aufnahme senden?“ (mindestens 0,35 s, nie nach Mikrofon-Aus) | `ClientState`, `KunibertClient.transition`, `GpioStatusLed._PATTERNS` |
| `main/kb_wav.c` | WAV-Kopf schreiben (Aufnahme) und prüfen (Antwort: mono, 16 Bit, 16 kHz, nicht leer) | `encode_wav`, Prüfung der Antwort |
| `main/kb_url.c` | Server-Adresse prüfen; `audio_url` muss denselben Ursprung haben; Wiederholungsregeln | `same_origin`, `PicastApi._with_retries` |

Abweichung vom Pi-Client (vorläufig): höchstens **ein** Wiederholungsversuch statt zwei, und keiner nach 140 s.

## Stufe 1 (Richtung C): Abenteuer von der Speicherkarte

Seit dem 29.11.2026 ist das erste Gerät ein Grundgerät ohne Netz und ohne Mikrofon ([`docs/Produkt-Richtung-C.md`](../../docs/Produkt-Richtung-C.md)). Es spielt fertige Folgen von einer microSD-Karte und hat drei Wahltasten und eine Erzähltaste. Die Stufen M1 bis M6 oben gehören zum Live-Modus (Stufe 2) und ruhen.

> **Stand (30.11.2026): alle vier Teile gebaut. Auf keinem Gerät gelaufen.** Fertig und auf dem Rechner getestet sind die Logik (`main/kb_abenteuer.c`), Speicherkarte, Ton und Stand in reinem C (`main/kb_karte.c`) und die Bedienung mit vier Leuchttasten (`main/kb_bedienung.c`, `main/kb_seesaw.c`). Was nur am Gerät läuft (`main/kb_stufe1.c`: Karte über SPI, Verstärker über I2S, Tasten-Platine über I2C, eingebaute Taste), baut in der CI; mehr ist daran nicht geprüft. Es fehlt die Abnahme am Gerät (unten).

| Teil | Inhalt | Stand |
| --- | --- | --- |
| 1 | `main/kb_abenteuer.c`: Karte prüfen, einen Tag durchlaufen (Absätze, Klänge, Wahl mit zweimal Drücken, „niemand drückt“, Gute Nacht, mehrere Kinder), Stand über Tage. Dazu `abenteuer/karte.mjs`, das die Karte baut | fertig, auf dem Rechner getestet (PR #176) |
| 2 | `main/kb_karte.c`, nur C und die Dateifunktionen der C-Bibliothek: `STAFFEL.KB` lesen, Stand sicher schreiben und nach einem Stromausfall richtig lesen (`STAND.NEU`, dann `STAND.TXT`), nächste Folge mit Entwurfs-Sperre, WAV-Kopf prüfen, Lautstärke in 11 Stufen, ein Tonstück Block für Block an eine Senke geben, einen Tag ohne Tasten durchspielen, „zählt der Tag“ | fertig, auf dem Rechner getestet |
| 3 | `main/kb_stufe1.c`, am Gerät: Speicherkarte über SPI einbinden (FAT), Ton über I2S an den Verstärker, eingebaute Taste. Eigene Betriebsart ohne WLAN und ohne Mikrofon (Schalter `KB_STUFE_1` in `Kconfig.projbuild`), zweiter Build in der CI | baut in der CI; auf keinem Gerät gelaufen |
| 4 | `main/kb_seesaw.c` (Bytes für die Tasten-Platine Adafruit 5296 über I2C) und `main/kb_bedienung.c` (Tasten entprellen, kurz und lang, Lautstärke über die Tasten, Licht, Pieps, Wartezeit an einer Wahl, ein Tag mit Tasten, Warten auf den Start), angeschlossen in `main/kb_stufe1.c` | gebaut, auf dem Rechner getestet (`test/test_bedienung.c`); Abnahme am Gerät offen |

### Bauen und aufspielen (Grundgerät)

Das Grundgerät ist dieselbe Firmware mit dem Schalter `KB_STUFE_1` (Menü „Ritter Kunibert“). Die Datei `sdkconfig.stufe1` setzt ihn und die Vorgaben für den M5Stack AtomS3 Lite mit Atomic SPK Base. Ein eigener Ordner hält diesen Build vom Live-Modus getrennt:

```bash
cd firmware/esp32-s3
idf.py -B build-stufe1 -D SDKCONFIG=build-stufe1/sdkconfig -D SDKCONFIG_DEFAULTS="sdkconfig.defaults;sdkconfig.stufe1" build
idf.py -B build-stufe1 -p <Port> flash monitor
```

- **Ohne WLAN, ohne Bluetooth, ohne Mikrofon.** Mit dem Schalter wird der Quelltext für WLAN, Server und Aufnahme gar nicht übersetzt (`main/CMakeLists.txt`), und der Verstärker bekommt keinen Eingang. Die CI sieht in der fertigen Firmware nach, dass keine Funktion dafür darin steckt (`.github/workflows/firmware.yml`, Job `build-stufe1`). Die Firmware ist damit rund 350 KB groß; der Job gibt die Größe bei jedem Lauf aus.
- **Entwürfe spielt das Gerät nicht.** Liegt als Nächstes ein Entwurf auf der Karte, bleibt es still. Zum Probehören durch Erwachsene gibt es eine dritte Datei, `sdkconfig.probehoeren`, mit einem eigenen Ordner und einer eigenen `sdkconfig`:

  ```bash
  idf.py -B build-probehoeren -D SDKCONFIG=build-probehoeren/sdkconfig -D SDKCONFIG_DEFAULTS="sdkconfig.defaults;sdkconfig.stufe1;sdkconfig.probehoeren" build
  idf.py -B build-probehoeren -p <Port> flash monitor
  ```

  Ein Gerät mit dieser Firmware gehört nie in Kinderhand. Die Firmware sagt das beim Start im Log. Nie im selben Ordner zwischen beiden Arten wechseln: Eine vorhandene `sdkconfig` behält ihre Werte, auch wenn `sdkconfig.probehoeren` im Aufruf fehlt. Dafür gibt es eine Sperre: Erlauben die Einstellungen Entwürfe, ohne dass die Datei im Aufruf steht, bricht das Bauen ab (`main/CMakeLists.txt`; die CI stellt den Fall nach). Am Gerät selbst sieht und hört man den Unterschied noch nicht; das kommt mit den Leuchttasten (Teil 4).
- Die Anschlüsse stehen im Menü „Ritter Kunibert“ → „Grundgerät (Stufe 1)“. Die Vorgaben sind die der Atomic SPK Base am AtomS3 Lite ([`docs/recherche/stueckliste-stufe-1.md`](../../docs/recherche/stueckliste-stufe-1.md)): Speicherkarte G7 (Takt), G8 (MISO), G6 (MOSI), keine Auswahlleitung; Verstärker G5 (Takt), G39 (Wortwahl), G38 (Daten); eingebaute Taste G41.
- **Verstärker:** Der Ton kommt mit 24 kHz, so wie er auf der Karte steht. Der NS4168 der Atomic SPK Base kann das (8 bis 96 kHz). Der MAX98357A kann es laut Datenblatt nicht: Wer ihn hier anschließt, muss den Ton erst auf 48 kHz hochrechnen, wie es die Firmware von Prototyp 2 tut (`../rp2040/main/kb_rp_hoch.c`, gefunden am 22.12.2026).

### Aufspielen ohne ESP-IDF (Windows, Chrome)

Seit 07.12.2026 legt die CI bei jedem Lauf des Jobs `build-stufe1` eine fertige Datei ab: das Artefakt `kunibert-grundgeraet` mit `kunibert-grundgeraet.bin` (Bootloader, Partitionen und Firmware in einer Datei, ab Adresse 0x0), der Prüfsumme und einem `LIESMICH.txt`. Es ist die Firmware des Grundgeräts: ohne WLAN, ohne Mikrofon, spielt keine Entwürfe. Das Artefakt bleibt 30 Tage.

1. Auf GitHub unter „Actions“ → Workflow „Firmware“ den neuesten grünen Lauf auf `main` öffnen, unten bei „Artifacts“ `kunibert-grundgeraet` herunterladen und entpacken.
2. AtomS3 Lite (auf der SPK Base) mit einem USB-C-Kabel, das Daten überträgt, an den PC.
3. In Chrome die Seite https://adafruit.github.io/Adafruit_WebSerial_ESPTool/ öffnen, „Connect“ klicken, den Anschluss wählen (Name mit „USB JTAG/serial debug unit“ oder „USB-Gerät“, Einschätzung).
4. In der ersten Zeile „Offset“ `0` lassen, bei „Choose a file…“ `kunibert-grundgeraet.bin` wählen, „Program“ klicken. Dauert rund eine Minute.
5. Danach einmal die Taste an der Seite (Reset) kurz drücken.

**Findet Chrome keinen Anschluss oder bricht das Aufspielen ab:** Den Download-Modus erzwingen. M5Stack beschreibt das so: die Reset-Taste an der Seite rund 2 Sekunden halten, bis innen ein grünes Licht angeht, dann loslassen; das grüne Licht geht aus, und das Gerät wartet aufs Aufspielen ([M5Stack, AtomS3 Lite](https://docs.m5stack.com/en/core/AtomS3-Lite), gelesen 07.12.2026). Danach Schritt 3 neu.

**So sieht es aus, wenn es geklappt hat:** Die Seite meldet das Ende ohne Fehler. Nach dem Reset atmet das Licht der Erzähltaste langsam, wenn eine Karte mit freigegebenen Folgen steckt; ohne Karte blinkt sie (Tabelle unten). Das Werkzeug im Browser ist am Gerät noch nicht ausprobiert.

### Was das Grundgerät tut

- **Start:** Speicherkarte einbinden (FAT32), `KUNIBERT/STAFFEL.KB` lesen und prüfen, das gewählte Buch (`STAND/BUCH.TXT`) und seinen Stand lesen. Fehlt die Karte oder passt sie nicht, versucht das Gerät es alle 5 Sekunden neu; der Grund steht im Log. Die Karte wird nie formatiert.
- **Ein Druck auf die Erzähltaste startet den nächsten Tag.** Einen gesprochenen KI-Hinweis gibt es nicht (Wort des Betreibers, 07.12.2026, 17:44: „der KI hinweis soll weg. es lähmt die erzähler athmosphäre“); die beiden Sätze stehen als feste Sätze auf der Karte, die Firmware spielt sie nicht. Hinweis für Erwachsene: `KUNIBERT/KI-HINWEIS.TXT`. Solange das Gerät bereit ist, atmet ihr Licht langsam. Nichts spielt von allein, und nach dem Ende des Tages ist Schluss. Ein neuer Druck startet gleich den nächsten Tag. Die eingebaute Taste des AtomS3 zählt wie die Erzähltaste. Fehlt die Tasten-Platine (Log beim Start), entscheidet Kunibert an jeder Wahl selbst, wie bei „Gute Nacht“. „Eine neue Folge pro Tag“ ist vorgemerkt ([`docs/Produkt-Richtung-C.md`](../../docs/Produkt-Richtung-C.md)) und noch nicht gebaut. Das Gerät hat keine Uhr; wie es einen neuen Tag erkennt, ist offen.
- **Lautstärke:** Nach dem Einschalten gilt Stufe 5 (−6 dB; seit 07.12.2026, vorher war das Stufe 8), lauter als Stufe 10 und leiser als Stufe 1 wird das Gerät über die Tasten nicht (`KB_S1_LAUT_START`, `KB_S1_LAUT_MAX`, `KB_S1_LAUT_MIN`). Alle drei Werte sind vorläufig: Sie werden am Gerät gemessen. Das Gerät merkt sich die Lautstärke nicht. Gespielt wird nie lauter als die Obergrenze (`kb_bed_stufe` in `main/kb_bedienung.c`). Stumm geht nicht: Ein stummes Gerät wirkt kaputt, und ein Tag ohne Ton zählt nicht. **Kopfhörer (seit 14.12.2026):** Mit einer Buchse mit Schaltkontakt gegen Masse (`KB_S1_PIN_KOPFHOERER`, Vorgabe −1 = keine) spielt das Gerät, solange ein Kopfhörer steckt, höchstens Stufe `KB_S1_KOPFHOERER_MAX` (Vorgabe 4). Beim Einstecken sinkt die Stufe sofort dorthin, „lauter“ geht nicht darüber, und beim Herausziehen wird es nicht plötzlich lauter (`kb_bed_kopfhoerer_max`, Test `teste_kopfhoerer`). Die Buchse der SPK Base meldet nicht, ob etwas steckt; am Prototyp wirkt die Grenze darum noch nicht.
- **Stand:** Am Ende eines Tages schreibt das Gerät, was Kunibert jetzt weiß, aber nur, wenn der Tag zählt (siehe unten, Schritt 5). Seit 17.12.2026 schreibt es den Stand schon kurz bevor das letzte Stück beginnt (der Gute-Nacht-Satz mit dem Abendlied, rund 15 s): Wer beim Abendlied ausschaltet, verliert den Tag nicht mehr (`kb_bed_vor_letztem`; gefunden mit dem Prüfstand von Prototyp 2, [`../rp2040/README.md`](../rp2040/README.md)). Von vorn beginnen: `KUNIBERT/STAND/STAND.TXT` am Rechner löschen (im grünen Buch `STAND2.TXT`, im gelben `STAND3.TXT`; liegt daneben die gleiche Datei mit der Endung `.NEU`, auch die).
- **Bücher (seit 14.12.2026, Karte Format 7):** Drei eigene Spielstände, zum Beispiel für Geschwister („Mein Bruder spielt meinen Stand kaputt“). Die Bücher haben die Farben der Wahltasten: das rote (Schwert, `STAND.TXT`), das grüne (Schild, `STAND2.TXT`) und das gelbe Buch (Laterne, `STAND3.TXT`), alle im Ordner `KUNIBERT/STAND/` (seit Karte Format 10). Welches gilt, steht dort in `BUCH.TXT` (eine Ziffer; fehlt die Datei oder ist sie kaputt: das rote Buch). Ein Buch ist nur ein Stand der Geschichte: kein Name, nichts über das Kind. Umschalten: siehe Tabelle „Die Tasten“.
- **Bedienhilfen (seit 14.12.2026, Karte Format 8):** Drei kleine Hilfen, damit ein Kind die Tasten allein versteht. Erstens: Nach der Ansage eines ersten Drucks sagt der Erzähler „Drück noch einmal, dann tut er es.“, aber nur, solange an diesem Tag noch keine Wahl mit dem zweiten Druck bestätigt ist (nicht beim Abwarten, nicht im Takt). Zweitens: Grübelt ein Kind und drückt nach dem ersten Druck nichts mehr, wartet Kunibert nach der Nachfrage nicht ab, sondern nimmt diese Taste. Die Zeiten bleiben (10 s, Nachfrage, 6 s). Drittens: Am Ende von Tag 1 und Tag 2 der Staffel sagt der Erzähler nach dem letzten Stück „Wenn du die Erzähltaste lange drückst, hörst du, was du noch tun kannst.“, nur wenn der Tag zählt und gedrückt wurde, nie bei „alte Tage noch einmal“ und nie ohne Tasten-Platine (`kb_bed_menue_hinweis`, `KB_BED_MENUE_HINWEIS_TAGE`).
- **Kein neuer Tag (seit 17.12.2026, Karte Format 9):** Findet die Erzähltaste (oder „weiter“ im kleinen Menü) im gewählten Buch keinen neuen Tag, liest das Gerät die Karte neu (vielleicht wurde sie getauscht). Bleibt es dabei, sagt der Erzähler „In diesem Buch ist kein neuer Tag da.“ (`kb_bed_kein_neuer_tag`, fester Satz 13) und nach der Erzähltaste danach den Hinweis auf das Menü (Satz 12, „Wenn du die Erzähltaste lange drückst, hörst du, was du noch tun kannst.“). Nach „weiter“ im Menü kommt nur der erste Satz, sonst schickte der Hinweis das Kind im Kreis ins Menü zurück. Vorher blieb das Gerät nach dem letzten Tag der Staffel still, und ein Kind wusste nicht, ob es kaputt ist (gefunden mit dem Prüfstand von Prototyp 2). Jeder Druck (auch Schwert oder die Lautstärke) bricht die Sätze ab und zählt dann wie sonst; ein langer öffnet das Menü. Nur mit Tasten-Platine. Fehlt die Tondatei des neuen Satzes (Karte vor dem Vertonen), kommt nur der Hinweis. Text: Claude Fable, vorläufig.
- **Licht aus, wenn niemand spielt (seit 17.12.2026):** Nach `KB_S1_DUNKEL_S` (300 s) ohne neuen Druck auf eine Taste und ohne Ton gehen alle Lichter aus: bereit, in der Pause, ohne neuen Tag, ohne Karte, mit gewähltem altem Tag (`kb_bed_dunkel_ms`). Vorher leuchtete ein vergessenes Gerät die ganze Nacht. Jeder neue Druck macht das Licht gleich wieder an und zählt wie sonst: Die Erzähltaste startet also auch auf einem dunklen Gerät den nächsten Tag (vorläufig so; ein dunkles Gerät sieht aus wie aus, das prüft die Abnahme). Eine Taste, die unten liegen bleibt (das Gerät liegt in der Kiste auf ihr), hält nicht wach. Wird eine Karte gelesen, geht das Licht auch an (`kb_bed_wecken`). An einer Wahl, im Takt und im kleinen Menü bleibt das Licht immer an, auch wenn `KB_S1_DUNKEL_S` kleiner ist als das Warten dort. Das Gerät schläft dabei nicht; Schlafen hängt am Akku und ist ein eigener Punkt in `docs/Ideen.md`. 5 Minuten sind vorläufig.
- Im Log stehen nur Zustände, Zahlen und die Kennung der Folge, keine Texte. Über das Kind weiß das Gerät nichts.

### Die Tasten (Teil 4)

Vier Leuchttasten hängen an der Tasten-Platine Adafruit 5296 (seesaw-Firmware auf einem ATtiny817, I2C-Adresse 0x3A). Die Platine steckt mit dem Kabel 4528 am seitlichen Anschluss des AtomS3 Lite (G2 und G1). Belegung: SWITCH1/LED1 Erzähltaste (weiß), SWITCH2/LED2 Schwert (rot), SWITCH3/LED3 Schild (grün), SWITCH4/LED4 Laterne (gelb). Die Firmware richtet sich nach der Nummer, nicht nach der Farbe. Welche Leitung SDA ist, ist am Gerät nicht geprüft: Findet die Firmware die Platine nicht, versucht sie es mit vertauschten Leitungen und schreibt ins Log, was geklappt hat.

| Was | Wie | Licht |
| --- | --- | --- |
| Tag starten | Erzähltaste drücken | Erzähltaste atmet langsam. Firmware zum Probehören: dazu blinkt die Laterne |
| Erzählt wird | nichts zu drücken | alles aus |
| Wahl | Erster Druck sagt an, was die Taste hier bedeutet, der zweite auf dieselbe Taste entscheidet. Gilt schon während der Frage; dann bricht sie ab. Bis an einem Tag eine Wahl bestätigt ist, folgt der Ansage „Drück noch einmal, dann tut er es.“ (seit Format 8) | die möglichen Wahltasten leuchten, die vorgemerkte pulst; Erzähltaste schwach |
| Niemand drückt | nach `KB_S1_WARTE_S` (10 s) fragt der Erzähler nach (mit der Nachfrage dieser Wahl; hat sie keine, mit der Frage noch einmal), nach `KB_S1_NACHFRAGE_S` (6 s) wartet Kunibert ab (bis zum Abwarten rund 18 s statt 32 s; Rückmeldung des Betreibers, 30.11.2026; drückt nach der Nachfrage jemand, gelten wieder 10 s): Die Geschichte geht den Weg „warten“ dieser Wahl (Abwarten ist die vierte Wahl, seit 30.11.2026). Ist dann eine Taste vorgemerkt (einmal gedrückt, nicht bestätigt), nimmt Kunibert diese Taste statt abzuwarten (seit 14.12.2026). Ohne Tasten-Platine entscheidet Kunibert selbst („Gute Nacht“) | wie Wahl |
| Noch einmal | Erzähltaste kurz (an einer Wahl) | |
| Ende von Tag 1 und 2 (seit Format 8) | nichts zu drücken: Der Erzähler sagt „Wenn du die Erzähltaste lange drückst, hörst du, was du noch tun kannst.“ (nur wenn der Tag zählt und gedrückt wurde; nicht bei alten Tagen). Die Erzähltaste beendet den Satz | alles aus |
| Pause | Erzähltaste kurz, während erzählt wird (keine Frage offen, kein Takt). Noch ein Druck auf die Erzähltaste geht weiter, und das angehaltene Stück beginnt von vorn. Lautstärke geht auch in der Pause. Die Pause endet nicht von selbst (seit 07.12.2026, Frage des Betreibers) | Erzähltaste atmet wie beim Start |
| Was Kunibert dabeihat | Während eines Tages: Erzähltaste lang, ab `KB_S1_LANG_MS` (1 s), zählt beim Loslassen. Im Bereitschaftszustand öffnet „lang“ das kleine Menü (unten) | Erzähltaste wird hell: jetzt loslassen |
| Im Takt drücken | irgendeine Wahltaste; der Druck bricht das Stück ab | alle drei Wahltasten leuchten gleich, auch wenn es zu früh ist: Den richtigen Moment hört man, das Licht verrät ihn nicht |
| Leiser, lauter | Erzähltaste halten, dazu Schwert (leiser) oder Laterne (lauter), je Druck eine Stufe. Geht immer. Das Loslassen der Erzähltaste zählt danach nicht | die gedrückte Taste blitzt kurz. Wenn gerade nichts erzählt wird, kommt ein kurzer Pieps in der neuen Lautstärke |
| Hand auf den Tasten (seit 17.12.2026) | Sind drei oder vier Tasten zugleich unten (flache Hand, Ellbogen, ein kleines Kind haut drauf), zählt nichts, bis alle wieder oben sind: kein Buch, keine Lautstärke, kein Tag, keine Wahl, kein Rückblick, auch das Loslassen der Erzähltaste nicht (`KB_BED_HAND_TASTEN`). Gezählt werden nur Tasten, die gerade unten sind: Erzähltaste halten, Schwert los und gleich Laterne ist keine Hand. Zwei Tasten zugleich gelten wie bisher. Vorher wechselte im Prüfstand von Prototyp 2 ein Schlag mit der flachen Hand in 78 von 100 Fällen das Buch und in 59 die Lautstärke | wie vorher |
| Rückblick (seit 07.12.2026, Karte Format 6) | Bereit: Schild halten, ab `KB_S1_LANG_MS` (1 s). Der Erzähler sagt in drei Sätzen, was am zuletzt gespielten Tag geschah, dann beginnt der neue Tag. Die Erzähltaste beendet den Rückblick früher. Geht nur, wenn ein neuer Tag kommt und schon einer gespielt ist | Erzähltaste atmet; während des Rückblicks alles aus |
| Alte Tage noch einmal (seit 07.12.2026, Karte Format 6) | Bereit: Laterne drücken. Der Erzähler nennt den zuletzt gespielten Tag („Tag zwei: Was im Berg glüht.“), jeder weitere Druck den Tag davor, nach dem ersten wieder den letzten. Die Erzähltaste spielt den gewählten Tag ganz. **Der Stand bleibt, wie er ist:** Kunibert weiß am Morgen, was er an diesem Morgen wusste, spätere Tage verfallen nicht, und danach kommt wieder der neue Tag. Schwert: zurück zum neuen Tag (der Erzähler nennt ihn). Nach 60 s ohne Druck (`KB_BED_ALT_MS`) gilt wieder der neue Tag. Geht auch, wenn alle Tage gespielt sind | Erzähltaste atmet, die Laterne pulst langsam, solange ein alter Tag gewählt ist |
| Keine Karte | | Erzähltaste blinkt |
| Nichts zu spielen (alles gespielt, oder als Nächstes kommt ein Entwurf) | Ein Druck liest die Karte neu. Gibt es dann noch keinen neuen Tag, sagt der Erzähler „In diesem Buch ist kein neuer Tag da.“ und danach den Hinweis auf das Menü, nach „weiter“ im Menü nur den ersten Satz (seit Format 9). Laterne: alte Tage (siehe oben). Erzähltaste halten und Schild: anderes Buch (siehe unten) | Erzähltaste leuchtet schwach |
| Niemand spielt (seit 17.12.2026) | Nach `KB_S1_DUNKEL_S` (5 min) ohne neuen Druck und ohne Ton; nie an einer Wahl, im Takt oder im Menü. Jeder neue Druck macht das Licht wieder an und zählt wie sonst | alles aus |
| Anderes Buch (seit 14.12.2026, Karte Format 7) | Bereit: Erzähltaste halten und dabei Schild drücken. Dann gilt das nächste Buch: rot → grün → gelb → rot. Der Erzähler sagt „Das grüne Buch.“ und den Titel des nächsten Tages in diesem Buch (gibt es dort keinen neuen Tag, nur das Buch). Das Loslassen der Erzähltaste zählt danach nicht; der nächste Druck startet den Tag. Rückblick, alte Tage, „ein Tag ohne Druck zählt nicht“ und das Speichern gelten für das gewählte Buch. Ein gewählter alter Tag gilt nach dem Wechsel nicht mehr. Lässt sich der Stand des nächsten Buchs nicht lesen, bleibt das alte Buch, und der Erzähler nennt es. Nur im Bereitschaftszustand; während erzählt wird, bewirkt Erzähltaste und Schild nichts | die Taste in der Farbe des Buchs leuchtet 2 s (`KB_BED_BUCH_LICHT_MS`) |
| Kleines Menü (seit 14.12.2026, Karte Format 7) | Bereit: Erzähltaste lang (1 s), zählt beim Loslassen. Der Erzähler sagt „Schwert: weiter. Schild: ein anderes Buch. Laterne: gestern noch einmal.“ Ein Druck wählt: Schwert = der nächste neue Tag (wie Erzähltaste kurz); Schild = das nächste Buch (wie Erzähltaste halten und Schild, mit Ansage; danach wieder bereit); Laterne = der zuletzt gespielte Tag dieses Buchs noch einmal, der Stand bleibt (wie alte Tage). Erzähltaste, die dunkle Laterne oder 10 s ohne Druck (`KB_BED_MENUE_MS`, ab dem Ende des Satzes oder dem letzten Druck): Menü zu, nichts geändert (auch ein gewählter alter Tag bleibt). Lautstärke geht auch im Menü. Keine Einstellungen für Eltern. Die Wege oben bleiben als Abkürzungen | Schwert und Schild leuchten ruhig, die Laterne nur, wenn im Buch schon ein Tag gespielt ist; Erzähltaste schwach |

Entprellt wird über zwei Abfragen im Abstand von 20 ms. Abgefragt wird während des Erzählens nach jedem Block Ton (rund 21 ms). Die Obergrenze der Schritte eines Tages (`KB_KARTE_TAG_SCHRITTE_MAX`) zählt ab dem letzten Druck, der etwas bewirkt hat: Eine Karte mit einem Kreis hört von selbst auf, ein Kind, das oft „Noch einmal“ drückt, wird nicht abgeschnitten. Ein Stück, das ein Druck abbricht, zählt als gespielt. Das Gerät merkt sich keine Tastendrücke.

Der Test `test/test_bedienung.c` prüft auf dem Rechner mit einer Attrappe der Platine und einer simulierten Uhr: die Bytes an die Platine; Tasten (Prellen, kurz, lang, Lautstärke, Tasten zugleich, Überlauf der Uhr); Licht; Pieps; ganze Tage mit beiden Folgen, bei denen ein Spieler drückt, wenn das Licht es zeigt (60 zufällige Läufe, auch mit „Noch einmal“ und „dabei“, gleich während der Frage, ohne Tasten-Platine, mit fehlenden Tondateien, mit einem Fehler am Verstärker). Jeder Lauf muss genau den Weg gehen, den die Logik mit denselben Eingaben geht. Dazu eine kleine Karte mit einem Takt (`test/takt-karte.mjs`): Druck bei jedem der sieben Stücke und gar nicht. Bücher (`teste_buecher`): Umschalten mit Ansage und Licht, zweimal umschalten, Speichern im gewählten Buch (ein Tag wie in `kb_stufe1.c`), `BUCH.TXT` fehlt oder ist kaputt, alter Tag und dann Wechsel, ein Buch, dessen Stand sich nicht lesen lässt, ein Buch ohne neuen Tag. Kleines Menü (`teste_menue`): Licht, öffnen und jede der drei Wahlen, Laterne ohne gespielten Tag, zu mit der Erzähltaste (auch mit gewähltem alten Tag), Zeitablauf (kurz davor und danach), Lautstärke im Menü, „lang“ außerhalb der Bereitschaft. Bedienhilfen (`teste_hilfen`, Format 8): einmal gedrückt, dann nichts mehr (Kunibert nimmt die Taste, der Tag zählt), „Drück noch einmal“ nur bis zur ersten Bestätigung, Hinweis auf das Menü nach Tag 1 und 2, nicht nach Tag 3, nicht bei alten Tagen, nicht ohne Druck, nicht ohne Tasten-Platine. Hand auf den Tasten (in `teste_tasten`, seit 17.12.2026): alle vier zugleich, erst eine Taste und dann alle, die Erzähltaste gehalten und dann zwei dazu: Nichts zählt, bis alle oben sind; danach zählt ein Druck wieder, und zwei Tasten zugleich bleiben zwei Drücke. Erzähltaste gehalten, Schwert los und in der nächsten Abfrage Laterne: leiser und lauter zählen beide. In `teste_bereit`: Schild zuerst, dann Schwert und Laterne dazu, 3 s lang: kein Rückblick. Kein neuer Tag und Licht aus (`teste_ende_und_dunkel`, seit 17.12.2026): Nach der Erzähltaste sind der Satz und der Hinweis auf das Menü ganz zu hören, nach „weiter“ nur der Satz; die Erzähltaste leuchtet dabei schwach; ein Druck bricht den Satz ab (dann kein Hinweis) oder den Hinweis und wird danach in der Bereitschaft sofort genommen; ohne Tondatei des Satzes nur der Hinweis; ohne Karte und ohne Tasten-Platine still. In `teste_menue` merkt sich die Bereitschaft „weiter“ (`kb_bed_weiter_aus_menue`). Nach `dunkel_ms` ohne Druck alle Lichter aus (auf 40 ms genau), ein Druck macht sie wieder an und zählt (die Laterne wählt den alten Tag); drei Tasten, die über drei Minuten unten liegen, halten nicht wach, und das Loslassen weckt nicht; an einer Wahl, im Takt und im Menü nie dunkel; 8 s Ton ohne Druck halten wach, die Zeit beginnt nach dem letzten Ton; ohne Karte wird es auch dunkel und das Blinken hört auf, `kb_bed_wecken` macht hell; mit 0 nie dunkel. Speichern vor dem letzten Stück (`teste_vor_letztem`, seit 17.12.2026): `kb_bed_vor_letztem` ruft die Firmware genau einmal, kurz vor dem letzten Stück, mit demselben Ergebnis wie am Ende des Tages (zählt, Weg, Wissen), auch wenn niemand drückt (dann zählt der Tag nicht) und ohne Tasten-Platine. Nie während eines Takts (`teste_vor_letztem_takt`, mit der dritten Karte von `test/takt-karte.mjs`: Die Ziele des Takts enden ohne eigenen Absatz, was `pruefen.mjs` in echten Folgen nicht zulässt): Dort ändert ein Druck im Fenster den Weg noch.

**Abnahme am Gerät (offen, mit Claude im Chat):**

1. Erkennt ESP-IDF die Karte ohne Auswahlleitung (`SDSPI_SLOT_NO_CS`)? Das ist der unsicherste Punkt. **07.12.2026:** Die Karte antwortet, aber eine 16-GB-Karte von Intenso lehnt CMD59 ab (`sdmmc_init_spi_crc … returned 0x106`, dazwischen auch `0x107`). Seither ersetzt `main/kb_sd_crc.c` diesen Schritt: einmal nach 10 ms neu versuchen, sonst ohne Prüfsumme weiter. Am Gerät geprüft: offen.
2. Stimmen Tonhöhe und Tempo, gibt es Aussetzer oder Knacken zwischen den Stücken, ist der letzte Satz ganz zu hören? **07.12.2026:** Stimme normal (Betreiber, Tag 1); Knacken und Aussetzer nicht eigens geprüft.
3. Wie laut sind Stufe 5 und Stufe 8 mit dem kleinen Lautsprecher? Danach die beiden Werte festlegen. **07.12.2026:** Stufe 5 „recht leise“ (Betreiber); seither Start 8, Obergrenze 10 (unverändert). Grenzwert für Spielzeug mit Schallpegelmesser: offen. Stufe 8 „ok“ (Betreiber, 13:33), um 15:14 aber „schon sehr leise“: offen, ob über die Tasten leiser gestellt (nicht im Protokoll) oder ob der kleine Lautsprecher zu schwach ist. Nächster Schritt: Stufe 10 über die Tasten probieren; reicht das nicht, die Tondateien beim Bau der Karte lauter machen oder ein größerer Lautsprecher. Seit 15:30: Karte lauter gebaut (PR #261), und die Stufen neu verteilt: Start Stufe 5 = −6 dB (vorher Stufe 8), darüber je 1,2 dB bis Stufe 10.
4. Liegt nach Tag 1 `KUNIBERT/STAND/STAND.TXT` auf der Karte (bis Format 9: `KUNIBERT/STAND.TXT`), und beginnt danach Tag 2? Stecker mitten im Tag ziehen: Der Tag beginnt von vorn.
5. Kommt das Log über das USB-Kabel an (`idf.py monitor`)? **07.12.2026:** Ja, über die USB-Buchse des AtomS3, gelesen in Chrome mit https://googlechromelabs.github.io/serial-terminal/ (115200, „Automatically connect“ an). Die ersten Zeilen nach einem Neustart fängt das Fenster erst seit der Pause von 2,5 s beim Start (PR #259).
6. Findet die Firmware die Tasten-Platine, und mit welcher Belegung von G1 und G2 (Log beim Start)? Danach die Vorgabe in `Kconfig.projbuild` festlegen. **07.12.2026:** Ja, „Tasten-Platine gefunden (SDA G2, SCL G1)“: die Vorgabe stimmt.
7. Leuchten alle vier Tasten (sonst Licht-Stecker an der Taste umdrehen, `docs/Hardware-Figur.md`)? Ist das Atmen ruhig, ist „schwach“ zu sehen? **07.12.2026:** Alle vier leuchten, Drücken wirkt, die Geschichte folgt der Wahl („klappt alles“, Betreiber, 15:13). Vorher blieb alles dunkel: Die Flachstecker an den Tasten saßen nicht ganz. Sie müssen bis zum Anschlag aufgeschoben sein.
8. Zählt jeder Druck genau einmal, auch fest und schnell gedrückt? Reicht die Pause von 1 ms zwischen Frage und Antwort an die Platine (`KB_SEESAW_PAUSE_US`)?
9. Wie fühlen sich 10 s Wartezeit, 6 s nach der Nachfrage und 1 s für „lang“ an? Ist 10 s Bedenkzeit genug, sind 18 s bis zum Abwarten zu lang? Ist der Pieps angenehm? Nur Erwachsene.
10. Format 6 (Karte und Firmware vom 07.12.2026): Gehen Rückblick (Schild 1 s halten) und alte Tage (Laterne)? **07.12.2026, 17:54:** Ja („ja funktioniert mit schild und laterne“, Betreiber; mit einem vorbereiteten `STAND.TXT` „Tag 1 gespielt“). Ohne gespielten Tag bewirken beide nichts, so gewollt. Die Firmware ohne gesprochenen KI-Hinweis (PR #271) ist seit 18:07 auf dem Gerät.
11. Musik (Morgenlied am Anfang, Abendlied am Ende jedes Tages, PR #277): **erledigt.** Freigegeben vom Betreiber am 09.12.2026, 13:06 („passt schon approved“). Gemessen auf der Karte: Morgenlied 5,6 s, Abendlied 15,3 s, beide im Mittel rund 8 dB leiser als die Stimme. Die Firmware bleibt; für die Musik braucht es nur die neue Karte (gebaut am 09.12.2026). Ob die Karte mit Musik schon im Gerät steckt: offen.
12. Bücher (Format 7, seit 14.12.2026): Wechselt Erzähltaste halten und Schild das Buch, ist die Ansage zu hören, leuchtet die richtige Taste? Spielt ein Tag im grünen Buch, liegt danach `STAND2.TXT` im Ordner `KUNIBERT/STAND/`, und `STAND.TXT` ist unverändert? Steht nach dem Ausschalten noch dasselbe Buch (`BUCH.TXT`)? Offen.
13. Kleines Menü (Format 7, seit 14.12.2026): Öffnet die Erzähltaste lang (1 s) im Bereitschaftszustand das Menü, ist der Satz zu hören, leuchten Schwert und Schild (die Laterne nur nach einem gespielten Tag)? Wählt je ein Druck „weiter“, „anderes Buch“ und „gestern noch einmal“? Schließen die Erzähltaste und 10 s ohne Druck das Menü? Sind 10 s genug für ein Kind? Offen.
14. Bedienhilfen (Format 8, seit 14.12.2026; Karte und Firmware zusammen neu, eine Karte im Format 7 lehnt die neue Firmware ab): Kommt nach der ersten Ansage eines Tages „Drück noch einmal, dann tut er es.“, und nach einer bestätigten Wahl nicht mehr? Einmal drücken und dann nichts mehr: Kommt nach 10 s die Nachfrage und nach weiteren 6 s die Geschichte mit dieser Taste (nicht das Abwarten)? Kommt am Ende von Tag 1 und Tag 2 der Hinweis auf die lange Erzähltaste, nach Tag 3 und bei „gestern noch einmal“ nicht? Klingt der Hinweis nach dem Abendlied ruhig, oder stört er? Nur Erwachsene. Offen.
15. Hand auf den Tasten und Abendlied (seit 17.12.2026): Mit der flachen Hand auf alle Tasten schlagen: Geschieht nichts (kein anderes Buch, keine andere Lautstärke)? Beim Abendlied am Ende eines Tages ausschalten: Beginnt nach dem Einschalten der nächste Tag? Ist vor dem letzten Satz eine Lücke zu hören (dort wird jetzt gespeichert)? Nur Erwachsene. Offen.
16. Ende der Staffel und Licht aus (seit 17.12.2026, Karte Format 9; Karte und Firmware zusammen neu, eine Karte im Format 8 lehnt die neue Firmware ab; vorher den neuen Satz vertonen): Nach dem letzten Tag die Erzähltaste drücken: Kommt „In diesem Buch ist kein neuer Tag da.“ und danach der Hinweis auf das Menü? Nach Menü und „weiter“ nur der erste Satz? Versteht man „Buch“ (die drei Bücher kennt ein Kind vielleicht noch nicht)? Das Gerät 5 Minuten liegen lassen (bereit, in der Pause, ohne neuen Tag): Gehen alle Lichter aus? Startet ein Druck auf die Erzähltaste dann den Tag wie sonst, und ist das in Ordnung, obwohl das Gerät aussah wie aus (zum Beispiel ein Druck in der Nacht)? Ist 5 Minuten die richtige Zeit? Nur Erwachsene. Offen.
17. Karte Format 10 (seit 22.12.2026; Karte und Firmware zusammen neu, eine Karte im Format 9 lehnt die neue Firmware ab): Spielt das Gerät die Tondateien aus den Unterordnern, liegt der Stand danach in `KUNIBERT/STAND/`? Sind die Pausen zwischen den Sätzen am letzten Tag so kurz wie am ersten? Karte mitten im Tag ziehen und wieder einstecken: Liest das Gerät sie nach ein paar Sekunden wieder? Nur Erwachsene. Offen.

### Die Logik

So benutzt die Firmware die Logik (`main/kb_abenteuer.h` und `main/kb_karte.h`; so macht es `main/kb_stufe1.c`):

1. `STAFFEL.KB` mit `kb_karte_lies_staffel` ganz in den Speicher lesen (wenige Kilobyte) und `kb_abt_oeffne` aufrufen. Die Funktion prüft jede Länge, jede Nummer und jede Bedingung einmal. Nur nach `KB_ABT_OK` wird gespielt.
2. Das Buch mit `kb_karte_lies_buch` und seinen Stand mit `kb_karte_lies_stand_buch` lesen (Buch 1: `kb_karte_lies_stand`). Bei jedem Ergebnis außer `KB_KARTE_OK` (auch `KB_KARTE_SPEICHER` und `KB_KARTE_PFAD`) ist der Stand unbekannt, und es wird nicht gespielt. Die Folge mit `kb_karte_naechste_folge` wählen: Ist der nächste Tag ein Entwurf, spielt ein Gerät für Kinder nichts (`KB_KARTE_NUR_ENTWURF`); Tage werden nie übersprungen. Mit `kb_abt_wissen_vor` und `kb_abt_beginne` den Tag beginnen.
3. In einer Schleife `kb_abt_naechstes` fragen: `KB_ABT_TON` (Datei `T/<nnn>/<Nummer>.WAV` mit `kb_karte_spiele` spielen; `<nnn>` ist die Nummer geteilt durch 100), `KB_ABT_KLANG` (`K/<nnn>/<Nummer>.WAV`), `KB_ABT_WARTE` (Tasten leuchten lassen und warten) oder `KB_ABT_ENDE`. Ohne Tasten macht das `kb_karte_spiele_tag`, mit einer festen Obergrenze an Schritten (`KB_KARTE_TAG_SCHRITTE_MAX`), damit auch eine beschädigte Karte von selbst aufhört.
4. Beim Warten: `kb_abt_taste` bei einem Druck, `kb_abt_niemand`, wenn die Wartezeit um ist. Der erste Druck sagt an, was die Taste hier bedeutet, der zweite auf dieselbe Taste entscheidet (Idee des Betreibers, 29.11.2026). **Abwarten (Idee des Betreibers, 30.11.2026):** Das erste `kb_abt_niemand` an einer Wahl sagt die Nachfrage dieser Wahl (seit Format 5; hat die Wahl keine, kommt die Frage noch einmal), das zweite lässt Kunibert abwarten: Die Geschichte geht den Weg „warten“ dieser Wahl, ohne festen Satz. Seit 14.12.2026 nimmt das zweite stattdessen die vorgemerkte Taste, wenn eine Taste einmal gedrückt und nicht bestätigt ist (wie ein zweiter Druck; `ohneDruck` in `abenteuer/folge.mjs` mit `vorgemerkt`). `kb_abt_taste` stellt hinter die Ansage eines ersten Drucks den festen Satz 11 („Drück noch einmal …“), solange heute noch keine Wahl bestätigt ist (`bestaetigt` im Lauf; `druecke` in `folge.mjs` gibt dafür `zweimal` zurück). Die Wartezeit ist `KB_S1_WARTE_S` (10 Sekunden bis zur Nachfrage), danach `KB_S1_NACHFRAGE_S` (6 Sekunden bis zum Abwarten; vorher zweimal 15, gekürzt auf die Rückmeldung des Betreibers vom 30.11.2026; am Gerät zu erproben; hat nach der Nachfrage jemand gedrückt, gilt wieder die volle Zeit); gemerkt wird davon nichts. Nur im Gute-Nacht-Modus (und an einer Wahl ohne diesen Weg) entscheidet Kunibert selbst, mit dem festen Satz.
5. Am Ende fragen, ob der Tag zählt (`kb_karte_tag_zaehlt`: zu Ende gelaufen, etwas war zu hören, also nicht mit Lautstärke 0, die Karte blieb lesbar, und mit Tasten nicht `niemand_da`: Kunibert hat abgewartet und den ganzen Tag kam kein Druck, seit 04.12.2026). Nur dann `kb_abt_tag_beenden` und `kb_karte_schreibe_stand_buch` für das gewählte Buch. Im Bereitschaftszustand ruft `kb_stufe1.c` `kb_bed_bereit_buecher`: Sie wechselt auch das Buch (Stand des nächsten Buchs lesen, `kb_karte_schreibe_buch`, Ansage mit `kb_abt_buch_satz`). Eine Karte ohne Tondateien verbraucht so keine Tage. Nach dem Speichern ruft `kb_stufe1.c` `kb_bed_menue_hinweis` (Hinweis auf das Menü nach Tag 1 und 2, fester Satz 12, `kb_abt_menue_hinweis_satz`). Seit 17.12.2026 fragt `kb_stufe1.c` schon kurz vor dem letzten Stück des Tages, ob er zählt, und speichert dann (`kb_bed_vor_letztem`, gerufen aus `kb_bed_spiele_tag`, nie während eines Takts); am Ende speichert es nur, wenn das noch nicht geschehen ist. Bricht danach das letzte Stück ab (zum Beispiel, weil der Ton steht), bleibt der Tag gespeichert; nach einem Lesefehler wird die Karte neu eingebunden. So geht der Tag nicht verloren, wenn jemand beim Abendlied ausschaltet.

Dateien auf der Karte (Großschreibung genau so, seit 22.12.2026 Format 10): `KUNIBERT/STAFFEL.KB`, `KUNIBERT/T/000/00000.WAV` … und `KUNIBERT/K/000/00000.WAV` … (je 100 Dateien ein Unterordner: Tonstück 4217 ist `T/042/04217.WAV`), `KUNIBERT/STAND/STAND.TXT` und, nur kurz beim Schreiben, `KUNIBERT/STAND/STAND.NEU`; für das grüne und das gelbe Buch ebenso `STAND2.TXT`/`STAND2.NEU` und `STAND3.TXT`/`STAND3.NEU`, dazu `KUNIBERT/STAND/BUCH.TXT` mit dem gewählten Buch (eine Ziffer 1 bis 3 und ein Zeilenende; `BUCH.TXT` wird direkt geschrieben: Fällt dabei der Strom aus, gilt Buch 1, und kein Stand geht verloren). Der Stand enthält je gespieltem Tag eine Zeile `<Folge>: wort wort` und als letzte Zeile `#ENDE`. Er sagt nur, wo die Geschichte steht: keine Uhrzeit, kein Zähler, nichts über das Kind. Tondateien: PCM, mono, 16 Bit, 24 000 Hz, Kopf mit 44 Byte, mindestens ein Abtastwert (dieselbe Regel wie `passtZumGeraet` in `abenteuer/karte.mjs`). Lautstärke: Stufe 10 lässt den Ton unverändert, bis Stufe 5 ist jede Stufe darunter 1,2 dB leiser (Stufe 5 = −6 dB), darunter je 3 dB (Stufe 1 = −18 dB), Stufe 0 ist stumm; gerechnet wird mit ganzen Zahlen, nie lauter als das Original.

Format von `STAFFEL.KB` (Format 10 seit 22.12.2026: der Inhalt der Datei wie in Format 9, neu sind die Orte der Tondateien und des Stands, siehe oben; Format 9 seit 17.12.2026: ein fester Satz mehr, „kein neuer Tag“; Format 8 seit 14.12.2026: zwei feste Sätze mehr für die Bedienhilfen; Format 7 seit 14.12.2026: vier feste Sätze mehr für die Bücher und das Menü; Format 6 seit 07.12.2026: dazu KI-Hinweis, Titel je Folge und Rückblick; Format 5 seit 01.12.2026 mit „Was Kunibert dabeihat“, „Im Takt drücken“, dem Abwarten, der Nachfrage je Wahl und Gute Nacht als Bedingung; alle Zahlen mit dem niedrigen Byte zuerst; „Ort“ heißt Abstand vom Dateianfang). Eine Karte in einem anderen Format lehnt die Firmware ab (`KB_ABT_FORMAT_NEU`): Karte und Firmware gehören zusammen neu gebaut (`npm run abenteuer:karte`, Firmware aus der CI).

| Stück | Aufbau |
| --- | --- |
| Kopf | `"KBA1"`, dann je 2 Byte: Format, Zahl der Folgen, der Wörter, der Tonstücke, der Klänge, der festen Sätze (14). Dann die Nummern der festen Sätze („Jetzt entscheidet, wer … trägt“ für Schwert, Schild, Laterne; „Kunibert … entschied selbst“; „Kunibert schaut nach, was er dabeihat …“; seit Format 6 der KI-Hinweis für den ersten Tag und der für jeden anderen Tag; seit Format 7 „Das rote Buch.“, „Das grüne Buch.“, „Das gelbe Buch.“, `kb_abt_buch_satz`, und der Satz des kleinen Menüs, `kb_abt_menue_satz`; seit Format 8 „Drück noch einmal, dann tut er es.“, `kb_abt_zweiter_druck_satz`, und der Hinweis auf das Menü, `kb_abt_menue_hinweis_satz`; seit Format 9 „In diesem Buch ist kein neuer Tag da. …“, `kb_abt_kein_neuer_tag_satz`), je Folge 4 Byte Ort, je Wort 24 Byte Name. Namen (Wörter und Kennungen der Folgen) haben nur sichtbare ASCII-Zeichen ohne Leerzeichen und Doppelpunkt, und keiner kommt zweimal vor: Sie stehen im Stand. Sonst ist die Karte kaputt (`KB_ABT_KAPUTT`, seit 22.12.2026) |
| Dabei | 2 Byte Zahl der Dinge (höchstens 12); je Ding: Bedingung mit 1 Byte Länge davor (nie leer, nie mit dem Code 6), 2 Byte Tonstück |
| Folge | 48 Byte Kennung, 2 Byte Zahl der Knoten, 2 Byte Startknoten, 1 Byte freigegeben (1) oder Entwurf (0), 1 Byte Zahl der Rückblick-Sätze (höchstens 8, seit Format 6), 2 Byte Tonstück mit dem Titel („Tag zwei: …“; `0xFFFF` = keiner, seit Format 6), je Knoten 4 Byte Ort, dahinter je Rückblick-Satz 2 Byte Tonstück (seit Format 6) |
| Knoten | je 1 Byte: Art (0 weiter, 1 Wahl, 2 Weiche, 3 Ende, 4 Takt), Zahl der Absätze, Zahl der gemerkten Wörter, Zahl der Wege. Dann die Wörter (je 2 Byte), die Absätze, der Schluss |
| Absatz | Bedingung mit 1 Byte Länge davor (0 = immer), 2 Byte Klang (`0xFFFF` = keiner), 1 Byte Zahl der Tonstücke, je Stück 2 Byte Nummer. Nur hier darf die Bedingung nach dem Gute-Nacht-Modus fragen (Code 6) |
| Schluss „weiter“ | 2 Byte Ziel |
| Schluss „Wahl“ | 2 Byte Frage, 1 Byte Taste für den Gute-Nacht-Modus (`ohne_wahl`), 1 Byte Maske der Tasten; je Taste: 2 Byte Ansage, 2 Byte Ziel, 1 Byte Zahl der Wörter, die Wörter. Danach, seit Format 4, derselbe Aufbau ein viertes Mal für „niemand drückt“: 2 Byte Nachfrage (seit Format 5: das Tonstück, das der Erzähler beim ersten Mal sagt; `0xFFFF` = keine eigene, dann kommt die Frage noch einmal; in Format 4 stand hier immer `0xFFFF`), 2 Byte Ziel des Abwartens beim zweiten Mal (`0xFFFF` = diese Wahl hat den Weg nicht), Zahl der Wörter, die Wörter |
| Schluss „Takt“ | 2 Byte Frage, Absatz „vorher“, Absatz „Fenster“ (beide wie ein Absatz, Bedingung immer leer), je 2 Byte Ziel für zu früh, im Takt, abgewartet (drei verschiedene) |
| Schluss „Weiche“ | je Weg: Bedingung mit Länge davor (nie mit dem Code 6), 2 Byte Ziel. Der letzte Weg hat keine Bedingung |
| Bedingung | 1 = Wort (2 Byte Nummer) · 2 = nicht (eine Bedingung) · 3 = alle, 4 = eins (1 Byte Zahl, dann die Bedingungen) · 5 = Anzahl (1 Byte „mindestens“, 1 Byte Zahl, dann die Bedingungen) · 6 = Gute Nacht (seit Format 5, ohne weitere Bytes; nur in der Bedingung eines Absatzes, auch verschachtelt) |

**KI-Hinweis, alte Tage und Rückblick (Format 6, seit 07.12.2026).** Drei Dinge brauchen ein gemeinsames neues Format. Erstens stehen die beiden KI-Hinweise als feste Sätze 5 und 6 auf der Karte; gesprochen werden sie seit 07.12.2026, 17:44 nicht mehr (Wort des Betreibers; `kiHinweis` in `abenteuer/folge.mjs` sagt nur, welcher zu welchem Tag gehört). Zweitens hat jede Folge einen Titel-Satz (`kb_abt_titel`, `titelSatz`), den der Erzähler beim Wählen eines alten Tages sagt; seit 12.12.2026 sagt er ihn auch am Anfang jedes neuen Tages als Tagesansage, mit der Jahreszeit davor (`staffel.tagesansage`, „Es ist Herbst im Tal. Tag zwei: …“; `kb_stufe1.c`, die Erzähltaste überspringt sie). Das Format der Karte bleibt gleich; eine Karte von vor dem 12.12.2026 hat die alten Titel und gehört neu gebaut. Die Ansage am Tagesanfang hat keinen eigenen C-Test (sie nutzt `kb_bed_spiele_stuecke`, getestet in `test/test_bedienung.c`). Drittens hat jede Folge einen Rückblick (`kb_abt_rueckblick`, `staffel.rueckblick` in `abenteuer/staffel-1.json`): je Tag drei Sätze, was an diesem Tag auf jedem Weg geschah. Welcher Tag zuletzt gespielt ist, sagt `kb_abt_zuletzt_gespielt`, den Tag davor `kb_abt_frueherer_tag`. Bedient wird das in `kb_bed_bereit` und `kb_bed_spiele_stuecke` (`main/kb_bedienung.c`, Tabelle „Die Tasten“). Ein alter Tag wird mit dem Wissen von damals gespielt, und `kb_stufe1.c` schreibt danach keinen Stand. Tests: `abenteuer/karte.test.mjs` (Titel und Rückblick im Vergleich mit `abenteuer_spur.c`, erste Zeile „A … R …“), `test/test_bedienung.c` (`teste_bereit`), `abenteuer/folge.test.mjs`. Am Gerät nicht geprüft.

**Nachfrage und Gute Nacht (Format 5, seit 01.12.2026, Punkt N1130-2323-a).** Zwei Dinge löst kein Text allein. Erstens: Drückt niemand, wiederholte der Erzähler bisher nur die Frage, und man hörte die zweite Frage nicht als zweite. Jetzt kann jede Wahl eine eigene Nachfrage haben (in der Folge `"nachfrage"`). `kb_abt_niemand` sagt sie beim ersten Mal; beim zweiten Mal wartet Kunibert ab wie bisher. „Noch einmal“ wiederholt weiter den letzten Absatz und die Frage, nie die Nachfrage. Zweitens: Im Gute-Nacht-Modus entscheidet Kunibert an jeder Wahl selbst, ohne Warten und ohne Nachfrage. Ein Absatz kann darum am Modus hängen (Bedingung mit dem Code 6, in der Folge das Wort `"gute_nacht"`): nur bei Gute Nacht, oder nur ohne. `kb_abt_naechstes` wertet das mit `gute_nacht` aus `kb_abt_beginne` aus. Weichen und „Was Kunibert dabeihat“ fragen nie nach dem Modus; `kb_abt_oeffne` lehnt eine solche Karte ab (`KB_ABT_KAPUTT`), ebenso eine Nachfrage, die auf kein Tonstück zeigt. Der Modus ist kein Wissen: Er steht nie im Stand. Tests: `test/test_abenteuer.c` (kleine Karte von Hand, `test/karte_format5.h`, auch beschädigt), `test/test_karte.c`, `test/test_bedienung.c` (Karte aus `test/takt-karte.mjs`) und der Vergleich mit `folge.mjs` in `abenteuer/karte.test.mjs`. Auf keinem Gerät gelaufen. Die echten Folgen nutzen beides noch nicht: Für sie klingt alles wie vorher.

**Erzähltaste an einer Wahl (seit 30.11.2026, für Teil 4):** Ein kurzer Druck ruft `kb_abt_nochmal` („Noch einmal“: der letzte Absatz des Knotens mit seinem Klang, danach die Frage), ein langer Druck `kb_abt_dabei` („Was Kunibert dabeihat“: Anfangssatz, die Dinge aus `staffel.dabei`, deren Bedingung gilt, danach die Frage). Beide gelten nur, solange eine Wahl ansteht, auch während Frage oder Ansage noch laufen, und führen nirgends hin, nur zurück zur Wahl. Danach sagt der erste Druck auf eine Wahltaste wieder nur an. Wie lang „lang“ ist, wird am Gerät festgelegt (Vorgabe: ab einer Sekunde, `KB_S1_LANG_MS`). Bedient wird das in `main/kb_bedienung.c` (Abschnitt „Die Tasten“ oben).

**Im Takt drücken (seit 30.11.2026, für Teil 4):** Bei einem Takt liefert `kb_abt_naechstes` Ton und Klang mit `takt` = `KB_ABT_TAKT_FRUEH` (Frage und „vorher“) oder `KB_ABT_TAKT_FENSTER` (das Fenster, zum Beispiel das Brüllen). Solange ein solches Stück spielt, leuchten die drei Wahltasten; ein Druck auf irgendeine bricht das Stück ab und ruft `kb_abt_taste` (Ergebnis: entschieden, zu früh oder im Takt). Drückt niemand, geht es nach dem Fenster zum Ziel „abgewartet“. Die Erzähltaste gilt dort nicht.

Am Rechner ausprobieren, was das Gerät täte (im Repo-Ordner; `112233` heißt: Schwert, Schwert, Schild, Schild, Laterne, Laterne; `4` ist die Erzähltaste kurz, `5` lang):

```bash
node abenteuer/karte.mjs --mit-entwuerfen --nur-daten --ziel /tmp/karte
cc -std=c11 -I firmware/esp32-s3/main -o /tmp/kb_spur firmware/esp32-s3/test/abenteuer_spur.c firmware/esp32-s3/main/kb_abenteuer.c
/tmp/kb_spur /tmp/karte/KUNIBERT/STAFFEL.KB 0 1 0 - 112233
```

## Test auf dem Rechner

```bash
node ../../abenteuer/karte.mjs --mit-entwuerfen --nur-daten --ziel /tmp/kb_karte
cc -std=c11 -Wall -Wextra -Werror -pedantic -fsanitize=address,undefined -I main -o /tmp/kb_abt \
  test/test_abenteuer.c main/kb_abenteuer.c && /tmp/kb_abt /tmp/kb_karte/KUNIBERT/STAFFEL.KB
```

Dieser Test spielt die echten Folgen durch und beschädigt die Karte dann absichtlich (jede Kürzung, verfälschte Bytes): Sie wird abgelehnt oder lässt sich gefahrlos spielen. Der Vergleich mit `abenteuer/folge.mjs` läuft mit `npm test` (`abenteuer/karte.test.mjs`).

```bash
node ../../abenteuer/karte.mjs --mit-entwuerfen --nur-daten --ziel /tmp/kb_karte2
cc -std=c11 -Wall -Wextra -Werror -pedantic -fsanitize=address,undefined -DKB_KARTE_UMBENENNEN=kb_test_umbenennen \
  -I main -o /tmp/kb_kartentest test/test_karte.c main/kb_karte.c main/kb_abenteuer.c && /tmp/kb_kartentest /tmp/kb_karte2
```

Dieser Test (Teil 2) bekommt den Ordner der Karte und schreibt kleine, selbst erzeugte Tondateien und Stand-Dateien hinein; darum ein eigener Ordner. Der Schalter `-DKB_KARTE_UMBENENNEN=kb_test_umbenennen` lässt das Umbenennen wie auf FAT scheitern, wenn das Ziel schon da ist (Linux würde es überschreiben); ohne den Schalter bricht der Test mit einem Hinweis ab. Er prüft: Staffel lesen; Stand schreiben und lesen, auch jede Lage nach einem Stromausfall (nur `STAND.TXT`; dazu ein vollständiges oder halbes `STAND.NEU`; nur `STAND.NEU`), die Bücher (`STAND2.TXT`, `STAND3.TXT` je für sich, ein halbes `STAND2.NEU`, `BUCH.TXT` fehlt, kaputt oder zu groß), zu große Dateien, Lese- und Schreibfehler (auch eine volle Karte über `/dev/full`, wo es das gibt); die Entwurfs-Sperre; jede Ablehnung des WAV-Kopfs; die Lautstärke; das Abspielen Block für Block (genau die erwarteten Werte); einen ganzen Tag mit, ohne und mit einzelnen fehlenden Tondateien; Abbruch, Lesefehler und eine Karte mit Kreis (Obergrenze der Schritte). Er misst über alle Tastenfolgen, wie viele Schritte die echten Folgen höchstens brauchen, und nennt die Zahl.

```bash
cc -std=c11 -Wall -Wextra -Werror -pedantic -fsanitize=address,undefined -I main -o /tmp/kb_logic \
  test/test_logic.c main/kb_state.c main/kb_wav.c main/kb_url.c main/kb_settings_rules.c && /tmp/kb_logic
```


```bash
cc -Wall -Wextra -Werror -I main -o /tmp/kb_test test/test_base_url.c main/kb_url.c && /tmp/kb_test
```

### Fuzzing (seit 22.12.2026)

`test_abenteuer.c` verfälscht je ein Byte der Karte. Ein Fuzzer geht weiter: Er verändert die Karte, die Tastendrücke und den Stand immer wieder, sieht dabei zu, welche Wege das Programm nimmt, und behält jede Eingabe, die einen neuen Weg öffnet. Der Speicherwächter prüft jeden Zugriff. Benutzt wird libFuzzer aus clang.

```bash
bash firmware/esp32-s3/test/fuzz/fuzz.sh 600      # im Hauptordner des Repos; 600 Sekunden je Ziel, ohne Zahl 60
bash firmware/esp32-s3/test/fuzz/fuzz.sh --kann   # sagt nur, ob clang mit libFuzzer da ist
```

| Ziel | Eingabe | Was immer gelten muss |
| --- | --- | --- |
| `test/fuzz/fuzz_abenteuer.c` | eine beliebige `STAFFEL.KB` und beliebige Tastendrücke (an der Wahl, während der Erzähler spricht, „Noch einmal“, „dabei“) | Die Karte wird abgelehnt oder lässt sich gefahrlos spielen: kein Zugriff neben den Speicher, keine Nummer außerhalb der Karte, kein Tag ohne Ende (Kreise erkennt die Obergrenze der Schritte). Ein geschriebener Stand kommt beim Lesen genauso wieder an |
| `test/fuzz/fuzz_stand.c` | ein beliebiger Stand-Text und ein beliebiger Kopf einer Tondatei, dazu die echte Karte | kein Zugriff neben den Speicher; was gelesen wurde, lässt sich schreiben und kommt gleich wieder an |

Die Saat (`test/fuzz/saat.mjs`) sind die echte Staffel, kleine Test-Karten (Format 5, Takt) und zwei Karten mit einem Kreis. Danach erreicht der erste Fuzzer 98 % der Zeilen von `kb_abenteuer.c`. Die CI lässt jedes Ziel zwei Minuten laufen, wenn sich Logik, Kartenformat oder Fuzzer ändern (Workflow „Fuzzing“), und hebt einen Fund als Datei auf.

**Fund am 22.12.2026 (behoben):** Eine beschädigte Karte, auf der zwei Wörter gleich heißen, wurde angenommen. Kunibert merkte sich das eine Wort, und nach dem Ausschalten wusste er beide. Seitdem lehnt `kb_abt_oeffne` doppelte Namen ab, ebenso Namen mit Zeichen, die im Stand etwas anderes bedeuten (Leerzeichen, Doppelpunkt, Zeilenende). Danach 6,6 Millionen Eingaben (10 Minuten) für `fuzz_abenteuer` ohne Fund.
