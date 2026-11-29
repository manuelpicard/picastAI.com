# Ritter Kunibert (picastAI.com) – Hinweise für KI-Sitzungen

Erzähl-Spielzeug für Jungen, ohne Altersgrenze (Wort des Betreibers, 29.11.2026, 12:49 und 13:00: nur für Jungen gedacht, eine Alternative für Mädchen kommt später, kein Alterslimit; die Folgen setzen niemanden herab und bleiben so, dass ein Sechsjähriger sie allein hören kann). **Seit 29.11.2026 gilt Richtung C (Wort des Betreibers):** Stufe 1 ist das Grundgerät ohne Netz und ohne Mikrofon; es spielt fertige Abenteuer-Folgen, und das Kind entscheidet mit drei Tasten mit (`abenteuer/`). Stufe 2 ist der Live-Modus zum Zuschalten: Sprechtaste und Erzähltaste, das Gerät nimmt nur auf und spielt ab; Spracherkennung, Sicherheitsweiche, Sprachmodell (Claude) und Sprachausgabe laufen auf dem Server. Gearbeitet wird an Stufe 1; der Live-Modus ruht. Beschreibung: `docs/Produkt-Richtung-C.md`. Den Drachen zu besiegen soll eine echte Herausforderung sein (Wort des Betreibers, 29.11.2026, 12:04): `docs/Abenteuer-Staffel-1.md`.

## Wo der aktuelle Stand steht

- Aufgaben, Entscheidungen und Geparktes: im Claude-Projekt „Ritter Kunibert“, Datei `claude/aufgaben.md`, dazu das Stand-Dokument mit dem neuesten Datum in der Überschrift. Diese Dateien liegen **nicht** im Repo.
- Seit 17.11.2026 arbeitet der Wochen-Autopilot (geplante Aufgaben) die Arbeitsliste `docs/autopilot/backlog.md` ab; Ablauf und Grenzen in `docs/autopilot/README.md`. PRs des Autopiloten haben `[Autopilot <ID>]` im Titel. Doppelarbeit vermeiden: Ein offener PR mit `[Autopilot <ID>]` im Titel belegt seinen Punkt; vor neuer Arbeit die offenen PRs ansehen.
- Sagt der Betreiber im Chat „Autopilot aus“ oder „Autopilot an“: Ablauf in `docs/autopilot/README.md`, Abschnitt „An und Aus“ (`python3 docs/autopilot/ap.py schalter aus`; vor dem Anschalten erst `… schalter abgleich`, Arbeitsliste anpassen, dann `… schalter an`). Der Schalter ist das Issue „Wochen-Autopilot: Schalter“ und wirkt sofort. Nur auf das Wort des Betreibers; kein Lauf schaltet um.
- Es zählen nur eigene PRs aus diesem Repo (kein Fork) mit Branch `claude/autopilot-…`, die das Konto des Eigentümers angelegt hat. Fremde PRs mit „[Autopilot …]“ im Titel nie mergen und nie übernehmen. Die Restlimit-Aufgaben hat der Betreiber am 22.11.2026 gelöscht; neue `restlimit/…`-PRs kommen nicht mehr. Der Auftrag der Restlimit-Läufe vom 13.11. (Story-Stand mit Ablauf, Eltern-Server-Teil, Doku) ist Punkt A1 der Arbeitsliste; offene `[Autopilot A1]`-PRs zeigen, was davon schon in Arbeit ist. Entwurfs-PRs auf `restlimit/…` werden nicht gemergt; Punkt A2 übernimmt Brauchbares, aber nur aus Branches dieses Repos vom Konto des Eigentümers.
- `docs/ai-context/` ist ein Archiv (Oktober bis 1.11.2026) und nicht der aktuelle Stand.
- Geräte: Prototyp auf Raspberry Pi 5 (`pi-client/`), Endgerät ESP32-S3 (`firmware/esp32-s3/`). Beide sprechen dieselbe Schnittstelle: `docs/picastAI-Pi-API.md`.

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `abenteuer/` | Stufe 1: Folgen zum Mitentscheiden (JSON), Prüfer, Abspieler am Rechner, Tests. Läuft ohne Netz und ohne Sprachmodell |
| `server.ts`, `server-api/` | Node-Server (Express, TypeScript über tsx): Routen, Sicherheitsweiche (`safety.ts`), Erzähler (`brain.ts`, `prompts.ts`), Claude-Anbindung (`llm.ts`), Sprachdienste (`voice.ts`), Geräteliste (`devices.ts`), Eltern-Steuerung (`eltern.ts`) und Seite für Eltern (`eltern-seite.html`), Zeitbudget (`timing.ts`) |
| `pi-client/` | Python-Client für den Pi 5 und Installationsskript |
| `firmware/esp32-s3/` | ESP-IDF-Firmware (Entwurf, auf keinem Gerät gelaufen) |
| `deploy/` | Einrichtung des Servers (Caddy, systemd, Skripte), Checkliste, Trockenlauf und Ende-zu-Ende-Test |
| `src/` | Web-Simulator und Dashboard (Entwicklungshilfe, im Betrieb von außen gesperrt) |
| `docs/` | Schnittstelle, Kanon, Anbieter, Zeitmessung, ältere Konzepte |

## Prüfen vor jedem Commit

Kurz: `bash docs/autopilot/pruefen.sh` führt alle Prüfungen unten aus und zeigt je Prüfung eine Zeile (bei Fehlern die letzten 40 Zeilen).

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
shellcheck -S warning deploy/*.sh pi-client/*.sh docs/autopilot/*.sh
python3 -m unittest discover -s docs/autopilot -p "test_*.py"   # Werkzeuge des Wochen-Autopiloten
# Pi-Installer als root in einem Wegwerf-Container (ändert sonst das System; CI: Job pi-installer). pruefen.sh macht es nur
# mit laufendem Docker. Hinter einem Proxy mit eigener Zertifizierungsstelle (Cloud-Sitzung) PIP_CERT=<CA-Datei> setzen:
# pruefen.sh gibt die Datei dann in den Container weiter. Von Hand dafür vor debian:trixie -e PIP_CERT=/ca.crt
# -v "$PIP_CERT":/ca.crt:ro einfügen (PIP_CERT als absoluter Pfad; hinten angehängt gingen die Schalter ans Testskript).
docker run --rm -e KUNIBERT_INSTALLER_TEST=1 -v "$PWD":/src:ro debian:trixie bash /src/pi-client/install_raspberry_pi.test.sh
# Firmware-Logik auf dem Rechner (der ESP-IDF-Build läuft nur in der CI):
cd firmware/esp32-s3 && cc -std=c11 -Wall -Wextra -Werror -pedantic -fsanitize=address,undefined -I main \
  -o /tmp/kb_logic test/test_logic.c main/kb_state.c main/kb_wav.c main/kb_url.c main/kb_settings_rules.c && /tmp/kb_logic
```

## Feste Regeln

- Neue Bausteine und Folgen gegen `docs/Kunibert-Versprechen.md` prüfen (kein Mikrofon im Grundgerät, hört von selbst auf, spielt nie den Freund, kein Kaufdruck, läuft ohne Server). Das Gerät misst nichts über das Kind.
- Folgen in `abenteuer/folgen/` mit `"freigabe": "entwurf"` gibt nur der Betreiber frei. Der Erzähler erzählt von Kunibert; das Gerät ist nicht Kunibert, kein Freund und kein Elternteil.
- Sprachmodell ist Claude. Kein OpenAI, kein Gemini, auch nicht als Abhängigkeit oder Beispiel.
- Kinderstimmen gehen nur an den eigenen Sprachserver. Protokolle enthalten nie Äußerungen, Antworttexte, Geräte-IDs oder Tokens (dafür gibt es Tests; bei neuen Logzeilen mitprüfen). Fehlerantworten fremder Dienste nur als Status und Fehlercode weitergeben (`server-api/provider-errors.ts`), nie mit Fließtext.
- Attrappen für Bibliotheken (zum Beispiel `sounddevice`) mit `spec` bauen und, wo es geht, zusätzlich gegen die echte Bibliothek testen: Die Wiedergabe am Pi war bis zum 12.11.2026 kaputt, und nur die Attrappe merkte es nicht.
- Kunibert spricht nie nach, was das Kind gesagt hat, ohne Ausgabe-Check (`screenOutput`).
- Änderungen an `safety.ts` immer mit Sätzen in beiden Listen von `safety.test.ts` (muss anschlagen, darf nicht anschlagen). Lieber ein Fehlalarm als eine Lücke.
- Server, Pi-Client und Firmware müssen zur Schnittstellen-Doku passen; Zeitkette Server 120 s, Caddy 130 s, Gerät 140 s.
- Was auf Pi oder Server läuft oder dort gelesen wird (Skripte, Python, systemd, Umgebungsvorlagen, HTML), hat LF. Neue Dateiarten in `.gitattributes` eintragen; `server-api/zeilenenden.test.ts` prüft es.
- Keine Schlüssel, Tokens oder Passwörter in Code, Tests, Doku oder Commits. Nie danach fragen.
- Arbeit nur auf einem eigenen Branch mit Pull Request. Nie direkt auf `main` pushen, kein Force-Push. Seit 14.11.2026, 10:51 (Wort des Betreibers) mergt Claude PRs selbst, sobald die CI grün ist; Schließen und Löschen ebenso. Bestellen und Bezahlen nur nach Bestätigung des einzelnen Kaufs.
- Seit 14.11.2026, 10:51 ist nichts mehr geparkt (Wort des Betreibers); auch Stimme, Recht und die PRs dazu dürfen bearbeitet werden. Offene Punkte stehen in `claude/aufgaben.md`.
- Bis zur Rechtsprüfung testen nur Erwachsene. Vor dem ersten Kind: „Freigabe-Checkliste vor dem ersten Kind“ im Doc „Datenschutz-Folgenabschätzung“.
- Texte für den Betreiber: Deutsch, einfache Sprache, kurze Sätze. „Getestet“ oder „grün“ nur, wenn es in dieser Sitzung geprüft wurde.
