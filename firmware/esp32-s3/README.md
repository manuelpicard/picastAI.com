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

> **Stand (29.11.2026): Teil 1 von 3. Auf keinem Gerät gelaufen.** Fertig und auf dem Rechner getestet ist die Logik: `main/kb_abenteuer.c`. Die Teile für Speicherkarte, Ton und Tasten fehlen noch.

| Teil | Inhalt | Stand |
| --- | --- | --- |
| 1 | `main/kb_abenteuer.c`: Karte prüfen, einen Tag durchlaufen (Absätze, Klänge, Wahl mit zweimal Drücken, „niemand drückt“, Gute Nacht, mehrere Kinder), Stand über Tage. Dazu `abenteuer/karte.mjs`, das die Karte baut | fertig, auf dem Rechner getestet |
| 2 | Speicherkarte einbinden (SPI), Tondateien mit 24 000 Hz über I2S spielen, Lautstärke, Stand als `STAND.TXT` schreiben | offen |
| 3 | Vier Leuchttasten und Drehknopf über I2C, Wartezeit an einer Wahl, Ablauf im Ganzen, Abnahme am Gerät | offen; braucht die Teile aus [`docs/recherche/stueckliste-stufe-1.md`](../../docs/recherche/stueckliste-stufe-1.md) |

So benutzt die Firmware die Logik (alles in `main/kb_abenteuer.h`):

1. `STAFFEL.KB` ganz in den Speicher lesen (wenige Kilobyte) und `kb_abt_oeffne` aufrufen. Die Funktion prüft jede Länge, jede Nummer und jede Bedingung einmal. Nur nach `KB_ABT_OK` wird gespielt.
2. `STAND.TXT` mit `kb_abt_stand_lies` lesen, die Folge mit `kb_abt_naechste_folge` wählen, mit `kb_abt_wissen_vor` und `kb_abt_beginne` den Tag beginnen.
3. In einer Schleife `kb_abt_naechstes` fragen: `KB_ABT_TON` (Datei `T/<Nummer>.WAV` spielen), `KB_ABT_KLANG` (`K/<Nummer>.WAV`), `KB_ABT_WARTE` (Tasten leuchten lassen und warten) oder `KB_ABT_ENDE`.
4. Beim Warten: `kb_abt_taste` bei einem Druck, `kb_abt_niemand`, wenn die Wartezeit um ist. Der erste Druck sagt an, was die Taste hier bedeutet, der zweite auf dieselbe Taste entscheidet (Idee des Betreibers, 29.11.2026).
5. Am Ende `kb_abt_tag_beenden` und den Stand mit `kb_abt_stand_schreibe` zurück auf die Karte.

Format von `STAFFEL.KB` (Format 1; alle Zahlen mit dem niedrigen Byte zuerst; „Ort“ heißt Abstand vom Dateianfang):

| Stück | Aufbau |
| --- | --- |
| Kopf | `"KBA1"`, dann je 2 Byte: Format, Zahl der Folgen, der Wörter, der Tonstücke, der Klänge, der festen Sätze (4). Dann die Nummern der festen Sätze („Jetzt entscheidet, wer … trägt“ für Schwert, Schild, Laterne; „Kunibert … entschied selbst“), je Folge 4 Byte Ort, je Wort 24 Byte Name |
| Folge | 48 Byte Kennung, 2 Byte Zahl der Knoten, 2 Byte Startknoten, 1 Byte freigegeben (1) oder Entwurf (0), 3 Byte frei, je Knoten 4 Byte Ort |
| Knoten | je 1 Byte: Art (0 weiter, 1 Wahl, 2 Weiche, 3 Ende), Zahl der Absätze, Zahl der gemerkten Wörter, Zahl der Wege. Dann die Wörter (je 2 Byte), die Absätze, der Schluss |
| Absatz | Bedingung mit 1 Byte Länge davor (0 = immer), 2 Byte Klang (`0xFFFF` = keiner), 1 Byte Zahl der Tonstücke, je Stück 2 Byte Nummer |
| Schluss „weiter“ | 2 Byte Ziel |
| Schluss „Wahl“ | 2 Byte Frage, 1 Byte Taste für „niemand drückt“, 1 Byte Maske der Tasten; je Taste: 2 Byte Ansage, 2 Byte Ziel, 1 Byte Zahl der Wörter, die Wörter |
| Schluss „Weiche“ | je Weg: Bedingung mit Länge davor, 2 Byte Ziel. Der letzte Weg hat keine Bedingung |
| Bedingung | 1 = Wort (2 Byte Nummer) · 2 = nicht (eine Bedingung) · 3 = alle, 4 = eins (1 Byte Zahl, dann die Bedingungen) · 5 = Anzahl (1 Byte „mindestens“, 1 Byte Zahl, dann die Bedingungen) |

Am Rechner ausprobieren, was das Gerät täte (im Repo-Ordner; `112233` heißt: Schwert, Schwert, Schild, Schild, Laterne, Laterne):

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
cc -std=c11 -Wall -Wextra -Werror -pedantic -fsanitize=address,undefined -I main -o /tmp/kb_logic \
  test/test_logic.c main/kb_state.c main/kb_wav.c main/kb_url.c && /tmp/kb_logic
```


```bash
cc -Wall -Wextra -Werror -I main -o /tmp/kb_test test/test_base_url.c main/kb_url.c && /tmp/kb_test
```
