# picastAI.com — Ritter Kunibert als erstes Produkt

Ein Spielzeug zum Zuhören und Mitentscheiden, für Jungen, ohne Altersgrenze. Es spielt fertige Abenteuer von Ritter Kunibert von einer Speicherkarte. Mit drei Tasten (Schwert, Schild, Laterne) entscheidet das Kind, was Kunibert tut. Den Drachen zu besiegen ist eine echte Herausforderung. Kein Mikrofon, kein WLAN, kein Bluetooth, kein Bildschirm.

Die Geschichten sind im Geist derer, die ein Vater sich einmal ausgedacht hat. Was das Produkt ist und sein soll: [`docs/Produkt-Richtung-C.md`](docs/Produkt-Richtung-C.md) und [`docs/Kunibert-Versprechen.md`](docs/Kunibert-Versprechen.md).

**Ausprobieren** (Node 22, kein Netz, kein Schlüssel):

```bash
npm ci
node abenteuer/spielen.mjs --staffel 1 --neu   # die erste Staffel als Text spielen: 1 Schwert, 2 Schild, 3 Laterne
node abenteuer/probe.mjs --staffel 1           # schreibt abenteuer/probe.html zum Durchklicken im Browser, auch am Handy
```

Beides ist für Erwachsene. Bis zur Rechtsprüfung testen nur Erwachsene.

## Was wo liegt

| Ordner | Inhalt |
| --- | --- |
| `abenteuer/` | die Folgen (JSON), Prüfer, Abspieler am Rechner, Probe-Seite, Werkzeuge für Stimmen und Klänge, Bau der Speicherkarte, Druckvorlagen: [`abenteuer/README.md`](abenteuer/README.md) |
| `firmware/rp2040/` | Firmware für Prototyp 2 (RP2040 ohne Funk), mit Prüfstand am Rechner: [`firmware/rp2040/README.md`](firmware/rp2040/README.md) |
| `firmware/esp32-s3/` | Firmware für Prototyp 1 (M5Stack AtomS3 Lite) und die gemeinsame Abenteuer-Logik; die Live-Teile darin sind geparkt: [`firmware/esp32-s3/README.md`](firmware/esp32-s3/README.md) |
| `hardware/` | Platine, Sockel und Figur zum Drucken: [`hardware/platine/README.md`](hardware/platine/README.md), [`hardware/sockel-treppe/README.md`](hardware/sockel-treppe/README.md) |
| `docs/` | Produkt, Plan der Staffeln, Kanon, Messlatte, Stimme, Packung und Anleitung |
| `docs/autopilot/` | der Wochen-Autopilot, der die Folgen schreibt und prüft |
| `docs/ai-context/` | Archiv aus dem Oktober 2026; nicht der aktuelle Stand |
| `pruefungen/` | Prüfungen für das ganze Repo (keine Schlüssel in Dateien, keine toten Links) |

Der Stand der Folgen steht nur in den Tabellen „Die Tage“: [Staffel 1](docs/Abenteuer-Staffel-1.md), [Staffel 2](docs/Abenteuer-Staffel-2.md).

## Geparkt seit 12.12.2026: der frühere Live-Modus

Bis zum 12.12.2026 war eine zweite Stufe geplant, in der das Kind mit dem Gerät spricht und Claude live erzählt. Die gibt es nicht mehr. Der Code bleibt im Repo, wird nicht weiterentwickelt und läuft nirgends im Betrieb. Seine Tests laufen weiter.

| Ordner | Inhalt |
| --- | --- |
| `server.ts`, `server-api/` | Server mit Spracherkennung, Sicherheitsweiche, Erzähler (Claude) und Sprachausgabe |
| `pi-client/` | Client für den Raspberry Pi 5 |
| `deploy/` | Einrichtung des Servers; nie auf einem echten Server ausgeführt |
| `src/`, `index.html` | Web-Simulator und Dashboard |
| `demo/` | Attrappe für `aplay` im Live-Durchlauf |
| `firebase-*`, `firestore.rules` | Einstellungen für die Geräteliste in Firestore |

## Webseite

Unter picastai.com gibt es noch keine Webseite (Stand 22.12.2026: Platzhalterseite des Domain-Anbieters). Ein Text für eine Produktseite steht in [`docs/Packung-und-Anleitung.md`](docs/Packung-und-Anleitung.md).

Hinweise für KI-Sitzungen, alle Prüfungen vor einem Commit und die festen Regeln stehen in [`CLAUDE.md`](CLAUDE.md).
