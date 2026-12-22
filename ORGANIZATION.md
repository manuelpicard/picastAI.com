# Repository-Organisation: picastAI.com

Dieses Repository `picastAI.com` ist der zentrale Produktbereich von **picastAI.com**. **Ritter Kunibert** ist das erste Produkt.

## Bereiche

- `abenteuer/` — die Folgen, Prüfer, Abspieler und der Bau der Speicherkarte
- `firmware/` — Firmware für Prototyp 2 (`rp2040/`) und Prototyp 1 (`esp32-s3/`, dort liegt auch die gemeinsame Logik)
- `hardware/` — Platine, Sockel und Figur
- `docs/` — Produkt-, Hardware-, Software- und Kanon-Dokumentation, dazu der Wochen-Autopilot

Geparkt seit 12.12.2026 (früherer Live-Modus, wird nicht weiterentwickelt):

- `src/` — Web-Simulator und Dashboard
- `server-api/` und `server.ts` — Server
- `pi-client/` und `deploy/` — Client für den Raspberry Pi und Einrichtung des Servers
- `firebase-*` und `firestore.rules` — Firebase-Konfiguration und Sicherheitsregeln

## Zugehörige Repositories

- [`server`](https://github.com/manuelpicard/server) — separates picastAI-/picast-Hosting- und Infrastruktur-Repository für Deployment, DNS und Lightsail-Notizen.
- [`manualai.org`](https://github.com/manuelpicard/manualai.org) — App-Plattform und allgemeine Apps.
- [`Satya`](https://github.com/manuelpicard/Satya) — Crypto-/Celo-/MiniPay-Projekte.

## Produktregel

Geräte-, Audio-, Kinder-, Elternbereich- und picastAI-Plattformthemen gehören in diesen Produktbereich. Ritter Kunibert bleibt als erstes Produkt und bestehende Deployments bleiben in ihrer bisherigen Struktur erhalten.
