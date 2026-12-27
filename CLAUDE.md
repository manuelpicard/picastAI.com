# Ritter Kunibert (picastAI.com) – Hinweise für KI-Sitzungen

Erzähl-Spielzeug für Jungen, ohne Altersgrenze (Wort des Betreibers, 29.11.2026, 12:49 und 13:00: nur für Jungen gedacht, eine Alternative für Mädchen kommt später, kein Alterslimit; die Folgen setzen niemanden herab und bleiben so, dass ein Sechsjähriger sie allein hören kann). **Seit 29.11.2026 gilt Richtung C (Wort des Betreibers):** Das Gerät läuft ohne Netz und ohne Mikrofon; es spielt fertige Abenteuer-Folgen, und das Kind entscheidet mit drei Tasten mit (`abenteuer/`). **Seit 12.12.2026, 17:05 gibt es keinen Live-Modus mehr (Wort des Betreibers):** keine Stufe 2 mit Claude, das Gerät bleibt dauerhaft ohne WLAN und Bluetooth. Claude arbeitet nur noch in der Werkstatt an den Folgen. Der Code für den früheren Live-Modus (Server, Pi-Client, `deploy/`, `src/`, Live-Teile der Firmware) ist geparkt: bleibt im Repo, wird nicht weiterentwickelt. Die Namen „Stufe 1“ und `KB_STUFE_1` bleiben. Beschreibung: `docs/Produkt-Richtung-C.md`. Den Drachen zu besiegen soll eine echte Herausforderung sein (Wort des Betreibers, 29.11.2026, 12:04): `docs/Abenteuer-Staffel-1.md`.

## Wo der aktuelle Stand steht

- Stand und Aufgaben: im Claude-Projekt „Ritter Kunibert“, nur in `claude/aufgaben.md` (wird überschrieben, bleibt kurz); Entscheidungen in `claude/entscheidungen.md` (wird ergänzt). Diese Dateien liegen **nicht** im Repo. Seit 07.12.2026 gibt es keine eigenen Stand-, Nachtrags- oder Prompt-Dokumente mehr; ältere Dokumente in `claude/` sind Archiv, Berichte des Autopiloten heißen `claude/autopilot-*.md`. Den Stand der Folgen schreibt niemand ab: Er steht nur in den Tabellen „Die Tage“ (`docs/Abenteuer-Staffel-1.md`, `docs/Abenteuer-Staffel-2.md` und so weiter).
- Seit 17.11.2026 arbeitet der Wochen-Autopilot (geplante Aufgaben) die Arbeitsliste `docs/autopilot/backlog.md` ab; Ablauf und Grenzen in `docs/autopilot/README.md`. Seit 29.11.2026 (Fassung 6) beruht er auf Richtung C; seit 30.11.2026 (Fassung 7, Wort des Betreibers) arbeitet er nur an den Folgen nach dem Gerüst und am Ton, alles andere ruht. Seit 04.12.2026 (Fassung 9, Wort des Betreibers) geht das Wochenlimit zuerst an die Geschichte: Läufe mit Fable schreiben keinen Code, das Wochenbudget zählt Fable doppelt, es gibt eine Notbremse, gemergte PRs werden nach Risiko geprüft, und erledigte und ruhende Punkte stehen in `docs/autopilot/backlog-archiv.md`. Seit 05.12.2026 (Fassung 10, Wort des Betreibers „Autopilot nur Geschichte“) ruht „Recherche“, „Planen & Bericht“ läuft nur Mo, Mi und Fr, und nach Staffel 1 baut die Werkstatt ohne Pause die Gerüste und Folgen der Staffeln 2 bis 4. Seit 11.12.2026 (Fassung 14, Wort des Betreibers „umsetzen“ nach dem Blindtest Fable gegen Opus) sind die Hörer der Hörprobe Opus. **Seit 25.12.2026 (Fassung 22, Wort des Betreibers, 10:50, nach einem neuen Blindtest) schreibt und überarbeitet Opus die Geschichte (Unteragenten mit `model: opus`, `effort: xhigh`). Seit 27.12.2026 (Fassung 23, Wort des Betreibers, 19:44) macht Opus auch Lektorat, blinden Vergleich und Spielprobe, immer mit frischen Unteragenten; Fable macht nur noch die Schlusslesung jedes Tages (das letzte Lektorat des ganzen Tages vor der Freigabe, Station 2); lehnt das System Fable ab, macht Opus auch die.** Das gilt auch in jedem Chat; ältere Texte, die an anderer Stelle „wenn möglich Fable“ sagen, sind überholt. Sein Auftrag steht in `docs/autopilot/auftrag.md`, die festen Regeln der Läufe in `docs/autopilot/kopf.md`. Beide Dateien ändert nur Claude im Chat auf das Wort des Betreibers (`ap.py mergen <PR> --chat`), nie ein Lauf.
- Folgen entstehen eine nach der anderen in der Folgen-Werkstatt (seit 23.12.2026, Fassung 21, wieder; `docs/autopilot/auftrag.md`, Abschnitt 6): Entwurf mit Lektorat, dann Hörprobe und Überarbeitung durch einen anderen Lauf. Maß ist `docs/Abenteuer-Messlatte.md`, der Stand steht in `docs/Abenteuer-Staffel-1.md` (Tabelle „Die Tage“). Was an jedem Tag geschieht und welche Wahl was bringt, legt das Gerüst fest: `docs/Abenteuer-Staffel-1-Geruest.md` und `abenteuer/geruest/`; `node abenteuer/geruest.mjs` rechnet die ganze Staffel durch (seit 30.11.2026). Sagt der Betreiber im Chat etwas zu einer Folge: als Punkt „Rückmeldung des Betreibers: …“ mit Prio 1 in die Arbeitsliste. PRs des Autopiloten haben `[Autopilot <ID>]` im Titel. Doppelarbeit vermeiden: Ein offener PR mit `[Autopilot <ID>]` im Titel belegt seinen Punkt; vor neuer Arbeit die offenen PRs ansehen.
- Sagt der Betreiber im Chat „Autopilot aus“ oder „Autopilot an“: Ablauf in `docs/autopilot/README.md`, Abschnitt „An und Aus“ (`python3 docs/autopilot/ap.py schalter aus`; vor dem Anschalten erst `… schalter abgleich`, Arbeitsliste anpassen, dann `… schalter an`). Der Schalter ist das Issue „Wochen-Autopilot: Schalter“ und wirkt sofort. Nur auf das Wort des Betreibers; kein Lauf schaltet um.
- Es zählen nur eigene PRs aus diesem Repo (kein Fork) mit Branch `claude/autopilot-…`, die das Konto des Eigentümers angelegt hat. Fremde PRs mit „[Autopilot …]“ im Titel nie mergen und nie übernehmen.
- Mergt ein Chat einen PR, den er vorher unabhängig prüfen ließ (Unteragent mit Opus, der nur den Diff kennt; seit 27.12.2026 auch bei Text für Kinder), schreibt er danach am PR den Kommentar „Autopilot-Prüfung: im Chat geprüft (wie, Ergebnis)“. Dann prüft der Autopilot ihn nicht noch einmal (`docs/autopilot/README.md`, „Prüfen nach Risiko“). Gibt der Betreiber selbst frei, was Kinder hören: „Autopilot-Prüfung: entfällt, vom Betreiber freigegeben (Datum, Uhrzeit)“.
- `docs/ai-context/` ist ein Archiv (Oktober bis 1.11.2026) und nicht der aktuelle Stand.
- Geräte: **Prototyp 1** ist ein ESP32-S3 ohne Mikrofon (M5Stack AtomS3 Lite), der Folgen von der Speicherkarte spielt; er läuft seit 07.12.2026 beim Betreiber (Firmware Stand PR #271, Karte Format 6; alles danach ist nur am Rechner geprüft). (Bauteile: `docs/recherche/stueckliste-stufe-1.md`; von der Firmware dafür sind alle vier Teile gebaut, die Abenteuer-Logik `main/kb_abenteuer.c`, Speicherkarte, Ton und Stand in reinem C `main/kb_karte.c`, die Betriebsart ohne WLAN und ohne Mikrofon `main/kb_stufe1.c` mit dem Schalter `KB_STUFE_1` und die Bedienung mit vier Leuchttasten über die Tasten-Platine 5296 `main/kb_bedienung.c` und `main/kb_seesaw.c`: `firmware/esp32-s3/README.md`, Abschnitt „Stufe 1“). **Seit 14.12.2026, 19:59 (Wort des Betreibers) ist Prototyp 2 ein RP2040 ohne Funk** mit Lautsprecher 4 Ω / 3 W in einer Kammer und vier kleinen Leuchttasten direkt an den Pins: Platine `hardware/platine/README.md`, Sockel als Steintreppe `hardware/sockel-treppe/` (mit Skript), Firmware `firmware/rp2040/` (nutzt `kb_abenteuer.c`, `kb_karte.c`, `kb_bedienung.c` aus `firmware/esp32-s3/main/` mit; CI-Job `build-rp2040`). Die Platine ist seit 15.12.2026 bestellt, aufgebaut ist noch nichts. Gekauft wird nur nach Bestätigung des einzelnen Kaufs durch den Betreiber. Für den früheren Live-Modus (geparkt seit 12.12.2026): Prototyp auf Raspberry Pi 5 (`pi-client/`) und Firmware-Entwurf (`firmware/esp32-s3/`); beide sprechen dieselbe Schnittstelle: `docs/picastAI-Pi-API.md`.

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `abenteuer/` | Das Produkt: Folgen zum Mitentscheiden (JSON, mit Figur je Rede und Klängen), Prüfer, Abspieler am Rechner (auch mit Ton), Probe-Seite, Speicherkarte für das Gerät (`karte.mjs`), Tests. Läuft ohne Netz und ohne Sprachmodell |
| `firmware/rp2040/` | Firmware für Prototyp 2 (RP2040 ohne Funk), Prüfstand am Rechner (`test/`) |
| `firmware/esp32-s3/` | Firmware für Prototyp 1 (ESP-IDF, `KB_STUFE_1`). In `main/` liegt die Logik, die beide Firmwares nutzen (`kb_abenteuer.c`, `kb_karte.c`, `kb_bedienung.c`). Die Live-Teile sind geparkt |
| `hardware/` | Platine (`platine/`), Sockel für Prototyp 2 (`sockel-treppe/`), ältere Sockel, Figur und Fühlringe zum Drucken |
| `server.ts`, `server-api/` | **Geparkt.** Node-Server (Express, TypeScript über tsx): Routen, Sicherheitsweiche (`safety.ts`), Erzähler (`brain.ts`, `prompts.ts`), Claude-Anbindung (`llm.ts`), Sprachdienste (`voice.ts`), Geräteliste (`devices.ts`), Eltern-Steuerung (`eltern.ts`) und Seite für Eltern (`eltern-seite.html`), Zeitbudget (`timing.ts`) |
| `pi-client/` | **Geparkt.** Python-Client für den Pi 5 und Installationsskript |
| `deploy/` | **Geparkt.** Einrichtung des Servers (Caddy, systemd, Skripte), Checkliste, Trockenlauf und Ende-zu-Ende-Test |
| `src/` | **Geparkt.** Web-Simulator und Dashboard (Entwicklungshilfe, im Betrieb von außen gesperrt) |
| `docs/` | Produkt, Staffeln, Kanon, Messlatte, Stimme, Packung und Anleitung. Dokumente zum früheren Live-Modus tragen oben den Hinweis „Geparkt seit 12.12.2026“ |
| `pruefungen/` | Prüfungen für das ganze Repo, beide in `npm test`: Geheimnis-Prüfung (`geheimnisse.mjs`) und Link-Prüfung der Doku (`links.mjs`, seit 22.12.2026; dazu: jede Testdatei steht in `package.json`) |

## Prüfen vor jedem Commit

Kurz: `bash docs/autopilot/pruefen.sh` führt alle Prüfungen unten aus und zeigt je Prüfung eine Zeile (bei Fehlern die letzten 40 Zeilen). Ändert ein PR nur Folgen (`abenteuer/folgen/`, `abenteuer/staffel-1.json`) und Doku, reicht `bash docs/autopilot/pruefen.sh --folgen`; den Rest prüft die CI. Einen Weg einer Folge im Wortlaut zeigt `node abenteuer/vorlesen.mjs --staffel <s> --tag <n> --tasten schwert,laterne` (alle Wege: `--wege`).

```bash
npm ci
npm test                 # Server-Tests und Abenteuer-Folgen (node:test)
node abenteuer/pruefen.mjs   # jede Folge: kein Kreis, jeder Weg endet, Regeln des Kanons
npm run lint             # tsc --noEmit
npm run build
npm run test:e2e         # echter Pi-Client gegen echten Server, Dienste als Attrappen; Eltern-Seite im Browser (nur mit Playwright, sonst übersprungen)
python3 -m unittest discover -s pi-client -p "test_*.py"   # mit sounddevice und libportaudio2 auch gegen die echte Audio-Bibliothek (CI: ALSA-Nullgerät)
bash deploy/setup-server.test.sh
bash deploy/caddy.test.sh         # Fehlerzeilen von Caddy ohne Geräte-ID und Adresse; nur mit Caddy (Paket caddy), sonst übersprungen; CI: Job caddy
shellcheck -S warning deploy/*.sh pi-client/*.sh docs/autopilot/*.sh firmware/rp2040/test/*.sh firmware/rp2040/test/emulator/*.sh firmware/esp32-s3/test/fuzz/*.sh
python3 -m unittest discover -s docs/autopilot -p "test_*.py"   # Werkzeuge des Wochen-Autopiloten
# Pi-Installer als root in einem Wegwerf-Container (ändert sonst das System; CI: Job pi-installer). pruefen.sh macht es nur
# mit laufendem Docker. Hinter einem Proxy mit eigener Zertifizierungsstelle (Cloud-Sitzung) PIP_CERT=<CA-Datei> setzen:
# pruefen.sh gibt die Datei dann in den Container weiter. Von Hand dafür vor debian:trixie -e PIP_CERT=/ca.crt
# -v "$PIP_CERT":/ca.crt:ro einfügen (PIP_CERT als absoluter Pfad; hinten angehängt gingen die Schalter ans Testskript).
docker run --rm -e KUNIBERT_INSTALLER_TEST=1 -v "$PWD":/src:ro debian:trixie bash /src/pi-client/install_raspberry_pi.test.sh
# Prüfstand von Prototyp 2 (seit 17.12.2026): die echte RP2040-Firmware auf dem Rechner, ein simuliertes Kind drückt die
# Tasten (1 bis 3 Minuten, je nach Rechner; Szenarien und Protokolle: firmware/rp2040/README.md, Abschnitt „Prüfstand“; CI: Job pruefstand-rp2040):
bash firmware/rp2040/test/pruefstand.sh
# Emulator von Prototyp 2 (seit 22.12.2026): dieselbe UF2-Datei, die aufs Gerät kommt, auf einem nachgebildeten RP2040 mit
# nachgebildeter Speicherkarte (rund 5 Minuten; braucht arm-none-eabi-gcc, cmake, mtools, dosfstools und das Pico-SDK,
# sonst mit --kann vorher fragen; firmware/rp2040/README.md, Abschnitt „Emulator“; CI: Job build-rp2040):
bash firmware/rp2040/test/emulator/emulator.sh
# Speichern des Spielstands auf 4.000 fast kaputten Karten, mit dem echten FatFs (seit 23.12.2026, rund 30 s; braucht FatFs in
# /tmp/fatfs, sonst mit --kann vorher fragen; firmware/rp2040/README.md; CI: Job build-rp2040):
bash firmware/rp2040/test/speichern.sh
# Fuzzing der Abenteuer-Logik mit beliebigen Karten und Ständen (seit 22.12.2026; braucht clang mit libFuzzer, Sekunden je Ziel;
# firmware/esp32-s3/README.md, Abschnitt „Fuzzing“; CI: Workflow „Fuzzing“, nur wenn sich Logik oder Kartenformat ändern):
bash firmware/esp32-s3/test/fuzz/fuzz.sh 60
# Firmware-Logik auf dem Rechner (der ESP-IDF-Build läuft nur in der CI):
cd firmware/esp32-s3 && cc -std=c11 -Wall -Wextra -Werror -pedantic -fsanitize=address,undefined -I main \
  -o /tmp/kb_logic test/test_logic.c main/kb_state.c main/kb_wav.c main/kb_url.c main/kb_settings_rules.c && /tmp/kb_logic
# Abenteuer-Logik der Firmware mit einer echten und einer absichtlich beschädigten Karte (der Vergleich mit abenteuer/folge.mjs läuft in npm test):
node ../../abenteuer/karte.mjs --mit-entwuerfen --nur-daten --ziel /tmp/kb_karte && cc -std=c11 -Wall -Wextra -Werror -pedantic -fsanitize=address,undefined -I main \
  -o /tmp/kb_abt test/test_abenteuer.c main/kb_abenteuer.c && /tmp/kb_abt /tmp/kb_karte/KUNIBERT/STAFFEL.KB
# Speicherkarte, Ton und Stand der Firmware (Teil 2): Der Test schreibt kleine Tondateien und Stand-Dateien in einen eigenen Karten-Ordner:
node ../../abenteuer/karte.mjs --mit-entwuerfen --nur-daten --ziel /tmp/kb_karte2 && cc -std=c11 -Wall -Wextra -Werror -pedantic -fsanitize=address,undefined \
  -DKB_KARTE_UMBENENNEN=kb_test_umbenennen -I main -o /tmp/kb_kartentest test/test_karte.c main/kb_karte.c main/kb_abenteuer.c && /tmp/kb_kartentest /tmp/kb_karte2
# Tasten-Platine, Tasten, Licht, Lautstärke und ganze Tage mit Tasten (Teil 4); schreibt kurze Tondateien in beide Ordner:
node ../../abenteuer/karte.mjs --mit-entwuerfen --nur-daten --ziel /tmp/kb_karte3 && node test/takt-karte.mjs /tmp/kb_takt && \
  cc -std=c11 -Wall -Wextra -Werror -pedantic -fsanitize=address,undefined -I main -o /tmp/kb_bed test/test_bedienung.c \
  main/kb_bedienung.c main/kb_seesaw.c main/kb_karte.c main/kb_abenteuer.c && /tmp/kb_bed /tmp/kb_karte3 /tmp/kb_takt
```

## Feste Regeln

- Eigene Ideen sind erwünscht (Wort des Betreibers, 29.11.2026, 14:25): Was das Produkt mehr Freude machen lässt, schlägt Claude selbst vor und setzt Kleines gleich um. Liste und Grenzen: `docs/Ideen.md`.
- Neue Folgen an `docs/Abenteuer-Messlatte.md` messen. Neue Bausteine und Folgen gegen `docs/Kunibert-Versprechen.md` prüfen (kein Mikrofon im Grundgerät, hört von selbst auf, spielt nie den Freund, kein Kaufdruck, läuft ohne Server). Das Gerät misst nichts über das Kind.
- Folgen in `abenteuer/folgen/` werden mit Station 2 der Werkstatt freigegeben (Wort des Betreibers, 07.12.2026, 12:54: „ja ich gebe die tage immer automatisch frei“); bis dahin haben sie `"freigabe": "entwurf"`. Vorher liegt je Freigabe eine Kopie in `abenteuer/freigaben/`. Das Grundgerät spielt Entwürfe nicht; nur eine Firmware mit `sdkconfig.probehoeren` tut es, und die ist für Erwachsene, nie für ein Gerät in Kinderhand. Der Erzähler erzählt von Kunibert; das Gerät ist nicht Kunibert, kein Freund und kein Elternteil.
- Die Firmware des Grundgeräts (`KB_STUFE_1`) enthält keinen Code für WLAN, Bluetooth, Netz, Server oder Aufnahme. Die CI prüft das an der fertigen Firmware (Job `build-stufe1`); wer dort etwas dazunimmt, bricht das Versprechen.
- Sprachmodell ist Claude. Kein OpenAI, kein Gemini, auch nicht als Abhängigkeit oder Beispiel.
- Kinderstimmen gehen nur an den eigenen Sprachserver. Protokolle enthalten nie Äußerungen, Antworttexte, Geräte-IDs oder Tokens (dafür gibt es Tests; bei neuen Logzeilen mitprüfen). Fehlerantworten fremder Dienste nur als Status und Fehlercode weitergeben (`server-api/provider-errors.ts`), nie mit Fließtext.
- Attrappen für Bibliotheken (zum Beispiel `sounddevice`) mit `spec` bauen und, wo es geht, zusätzlich gegen die echte Bibliothek testen: Die Wiedergabe am Pi war bis zum 12.11.2026 kaputt, und nur die Attrappe merkte es nicht.
- Kunibert spricht nie nach, was das Kind gesagt hat, ohne Ausgabe-Check (`screenOutput`).
- Änderungen an `safety.ts` immer mit Sätzen in beiden Listen von `safety.test.ts` (muss anschlagen, darf nicht anschlagen). Lieber ein Fehlalarm als eine Lücke.
- `abenteuer/folge.mjs` und `firmware/esp32-s3/main/kb_abenteuer.c` sind dieselbe Logik: Wer das eine ändert, ändert das andere (`abenteuer/karte.test.mjs` vergleicht beide). Ändert sich das Format der Karte oder der Ort der Dateien darauf, steigt die Formatnummer in `abenteuer/karte.mjs` und `kb_abenteuer.h` (seit 23.12.2026: Format 11, alle Staffeln auf einer Karte mit einem Spielstand; der letzte Tag einer Staffel kommt wieder, bis Kunibert gewinnt; seit 24.12.2026: Format 12, er behält dabei, was er dort gelernt hat; Wörter, die nur am letzten Tag gelten, enden auf „2“ und verfallen); dann `bash firmware/rp2040/test/emulator/emulator.sh` laufen lassen.
- Server, Pi-Client und Firmware müssen zur Schnittstellen-Doku passen; Zeitkette Server 120 s, Caddy 130 s, Gerät 140 s.
- Was auf Pi oder Server läuft oder dort gelesen wird (Skripte, Python, systemd, Umgebungsvorlagen, HTML), hat LF. Neue Dateiarten in `.gitattributes` eintragen; `server-api/zeilenenden.test.ts` prüft es.
- Keine Schlüssel, Tokens oder Passwörter in Code, Tests, Doku oder Commits. Nie danach fragen. `pruefungen/geheimnisse.test.mjs` (in `npm test`, seit 05.12.2026) sucht in allen verfolgten Dateien nach Schlüsseln, Tokens und Passwörtern und meldet nur Datei und Zeile, nie den Wert. Die CI findet einen Schlüssel erst nach dem Push; darum vor dem Commit von Hand `node pruefungen/geheimnisse.mjs` (prüft auch neue, noch nicht aufgenommene Dateien). Attrappen in fester Form (Google-Schlüssel, PEM-Kopfzeile, JWT) erst zur Laufzeit zusammensetzen, in Doku mit „…“ abkürzen; andere Attrappen so schreiben, dass sie nicht zufällig aussehen (zum Beispiel `test-admin-token-1234`). Schlägt der Test bei einem echten Schlüssel an: Wert nirgends hinkopieren, der Betreiber sperrt ihn beim Anbieter.
- Arbeit nur auf einem eigenen Branch mit Pull Request. Nie direkt auf `main` pushen, kein Force-Push. Seit 14.11.2026, 10:51 (Wort des Betreibers) mergt Claude PRs selbst, sobald die CI grün ist; Schließen und Löschen ebenso. Bestellen und Bezahlen nur nach Bestätigung des einzelnen Kaufs.
- Seit 14.11.2026, 10:51 ist nichts mehr geparkt (Wort des Betreibers); auch Stimme, Recht und die PRs dazu dürfen bearbeitet werden. Offene Punkte stehen in `claude/aufgaben.md`.
- Bis zur Rechtsprüfung testen nur Erwachsene. Vor dem ersten Kind: „Freigabe-Checkliste vor dem ersten Kind“ im Doc „Datenschutz-Folgenabschätzung“.
- Texte für den Betreiber: Deutsch, einfache Sprache, kurze Sätze. „Getestet“ oder „grün“ nur, wenn es in dieser Sitzung geprüft wurde.
