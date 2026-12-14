#!/usr/bin/env node
// Der Klang „denkpause“ (Idee „Denkpause“, docs/Ideen.md; Wunsch des Betreibers 14.12.2026: „Ja mach das alles“):
// An einer Rätselstelle stellt der Erzähler die Frage, dann kommen drei leise Töne, so lang wie drei ruhige
// Atemzüge. Wer mag, rät laut; mehrere Kinder reden miteinander. Danach löst der Erzähler auf. Ohne Mikrofon,
// ohne Taste.
//
// Warum ein Klang und kein neues Feld im Format (Entscheidung von Claude, 14.12.2026, vorläufig): Ein Klang mit der
// Mischung „allein“ spielt ganz, bevor der Absatz beginnt. Das ist genau eine Pause vor der Auflösung, und Format,
// Karte und Firmware bleiben gleich. Töne statt Stille, damit niemand denkt, das Gerät sei stehen geblieben.
// Der Absatz mit der Auflösung trägt den Klang: { "text": "…Auflösung…", "klang": "denkpause" }.
//
// Immer dieselbe Datei, selbst erzeugt, keine Fremddatei, kein Netz (docs/Abenteuer-Messlatte.md: „Jeder Klang
// klingt jedes Mal gleich“). Drei gezupfte Töne, tief und weich, fallend (wie ein langsames Ausatmen), kein Ticken
// (eine Uhr würde drängen).
// Aufruf im Repo-Ordner:  node abenteuer/denkpause.mjs [--ziel abenteuer/klang/denkpause.wav]
// Die Datei kommt nie ins Repo (abenteuer/klang/ steht in .gitignore).
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { KLANG_ORDNER, ZIEL_RATE } from "./ton.mjs";
import { sprachPegel } from "./aufnehmen.mjs";
import { wavKopf } from "./wind.mjs";

/** Die drei Töne: Einsatz in Sekunden und Grundton in Hz (A, F, D: fallend, ruhig). */
export const DENKPAUSE_TOENE = [
  { ab: 0.15, hz: 220.0 },
  { ab: 1.55, hz: 174.61 },
  { ab: 2.95, hz: 146.83 },
];
/** Gesamtlänge in Sekunden: der letzte Ton klingt aus, dann kommt die Auflösung. */
export const DENKPAUSE_DAUER = 4.5;
/** So schnell klingt ein Ton ab (Sekunden, bis er auf ein Drittel gefallen ist). */
export const DENKPAUSE_ABKLINGEN = 0.55;
/** Leise: unter der Sprache (−18 dB) und unter den Geräuschen (−20 dB). */
export const DENKPAUSE_PEGEL_DB = -26;
export const DENKPAUSE_MAX_SPITZE = 0.35;

/** Ein gezupfter Ton zur Zeit t nach seinem Einsatz: kurz einschwingen (10 ms), dann abklingen; Grundton und zwei weiche Obertöne. */
export function zupfen(t, hz) {
  if (t < 0) return 0;
  const an = Math.min(1, t / 0.01);
  const ab = Math.exp(-t / DENKPAUSE_ABKLINGEN);
  const w = 2 * Math.PI * hz * t;
  return an * ab * (Math.sin(w) + 0.35 * Math.sin(2 * w) * Math.exp(-t / 0.25) + 0.12 * Math.sin(3 * w) * Math.exp(-t / 0.15));
}

/** Erzeugt die Denkpause als WAV-Datei (Buffer) im Format des Geräts. */
export function erzeugeDenkpause() {
  const n = Math.round(ZIEL_RATE * DENKPAUSE_DAUER);
  const roh = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / ZIEL_RATE;
    let v = 0;
    for (const ton of DENKPAUSE_TOENE) v += zupfen(t - ton.ab, ton.hz);
    // die letzten 0,2 s sanft auf null
    const rest = DENKPAUSE_DAUER - t;
    roh[i] = v * (rest < 0.2 ? rest / 0.2 : 1);
  }
  let spitze = 0;
  for (const v of roh) spitze = Math.max(spitze, Math.abs(v));
  const wav = Buffer.concat([wavKopf(n), Buffer.alloc(2 * n)]);
  const schreibe = (faktor) => { for (let i = 0; i < n; i++) wav.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(roh[i] * faktor * 32767))), 44 + 2 * i); };
  schreibe(1 / spitze);
  const { db } = sprachPegel(wav);
  schreibe(Math.min(10 ** ((DENKPAUSE_PEGEL_DB - db) / 20) / spitze, DENKPAUSE_MAX_SPITZE / spitze));
  return wav;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const i = process.argv.indexOf("--ziel");
  const ziel = i >= 0 ? process.argv[i + 1] : join(KLANG_ORDNER, "denkpause.wav");
  const wav = erzeugeDenkpause();
  mkdirSync(dirname(ziel), { recursive: true });
  writeFileSync(ziel, wav);
  const dauer = (wav.length - 44) / 2 / ZIEL_RATE;
  console.log(`Denkpause: ${dauer.toFixed(2)} s, Pegel ${sprachPegel(wav).db.toFixed(1)} dB → ${ziel}`);
}
