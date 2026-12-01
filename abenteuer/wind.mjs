#!/usr/bin/env node
// Der Klang „wind“ (Der Drache schnuppert, Tag 6 und 7, Frage 4): ein heißer Windstoß, selbst erzeugt aus Rauschen.
// Keine KI-Musik, keine Fremddatei, kein Netz. Immer dieselbe Datei: Der Zufall ist fest (Samen), damit das Kind
// den Klang lernt (docs/Abenteuer-Messlatte.md: „Jeder Klang klingt jedes Mal gleich“).
//
// Der Wind muss sich vom Brüllen (`bruellen`) eindeutig unterscheiden, denn an Tag 6 und 7 entscheidet das Hinhören:
// erst Wind (jetzt noch nicht), dann Brüllen (jetzt drücken). Darum sind die Unterschiede groß:
//   Brüllen: tief (Knurren, unter 300 Hz), Klang bricht in Stößen, hallt, ist lang (zwölf laut).
//   Wind:    hoch und zischend (Schwerpunkt über 1 kHz), gleichmäßiges Rauschen ohne Tonhöhe, kurz, ein Stoß:
//            leise anschwellen, oben kurz halten, langsam abklingen. Kein Dröhnen, keine tiefen Töne.
// Aufruf im Repo-Ordner:  node abenteuer/wind.mjs [--ziel abenteuer/klang/wind.wav]
// Die Datei kommt nie ins Repo (abenteuer/klang/ steht in .gitignore). Anhören unter Windows: start abenteuer\klang\wind.wav (Tag 6 gibt es noch nicht als Folge)
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { KLANG_ORDNER, ZIEL_RATE } from "./ton.mjs";
import { sprachPegel } from "./aufnehmen.mjs";

export const WIND_SAMEN = 20261201;
/** Länge des Stoßes in Sekunden: 1,4 s anschwellen, 0,5 s oben, 1,6 s abklingen. */
export const WIND_ANSCHWELLEN = 1.4;
export const WIND_OBEN = 0.5;
export const WIND_ABKLINGEN = 1.6;
/** Pegel der lautesten 10 % in dB unter Vollaussteuerung; die Sprache steht bei −18 (ZIEL_SPRACHE_DB). Wie laut ein Klang neben der Stimme ist, legt die Datei fest. */
export const WIND_PEGEL_DB = -20;
export const WIND_MAX_SPITZE = 0.5;

/** Ein kleiner, fester Zufallsgenerator (mulberry32): dieselbe Zahlenfolge bei jedem Aufruf. */
export function zufall(samen) {
  let a = samen >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Kopf einer WAV-Datei: mono, 16 Bit, ZIEL_RATE (so spielt sie das Gerät). */
export function wavKopf(anzahl) {
  const b = Buffer.alloc(44);
  b.write("RIFF", 0, "latin1"); b.writeUInt32LE(36 + 2 * anzahl, 4); b.write("WAVEfmt ", 8, "latin1"); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(ZIEL_RATE, 24); b.writeUInt32LE(ZIEL_RATE * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36, "latin1"); b.writeUInt32LE(2 * anzahl, 40);
  return b;
}

/** Hüllkurve eines Stoßes (0 bis 1) zur Zeit t: sanft ansteigen (Kosinus), oben halten, lang abklingen. */
export function huelle(t) {
  if (t < 0) return 0;
  if (t < WIND_ANSCHWELLEN) return 0.5 - 0.5 * Math.cos(Math.PI * (t / WIND_ANSCHWELLEN));
  if (t < WIND_ANSCHWELLEN + WIND_OBEN) return 1;
  const r = (t - WIND_ANSCHWELLEN - WIND_OBEN) / WIND_ABKLINGEN;
  return r >= 1 ? 0 : (0.5 + 0.5 * Math.cos(Math.PI * r)) ** 1.5;
}

/**
 * Erzeugt den Wind als WAV-Datei (Buffer): weißes Rauschen durch ein Bandpass-Filter (Zustandsvariablen-Filter),
 * dessen Mitte beim Anschwellen von 800 auf 1 700 Hz steigt und beim Abklingen auf 1 100 Hz sinkt. Dazu ein leises,
 * langsames Böen-Wabern. Ein Hochpass bei 350 Hz nimmt alles Tiefe weg (nichts, was nach Brüllen klingt), ein Tiefpass bei 2,8 kHz das Zischen.
 */
export function erzeugeWind({ samen = WIND_SAMEN } = {}) {
  const rate = ZIEL_RATE;
  const dauer = WIND_ANSCHWELLEN + WIND_OBEN + WIND_ABKLINGEN;
  const n = Math.round(rate * dauer) + Math.round(rate * 0.1); // 0,1 s Stille am Ende
  const rnd = zufall(samen);
  // langsames Wabern: zwei Sinus mit festen Phasen aus dem Samen
  const p1 = rnd() * 2 * Math.PI, p2 = rnd() * 2 * Math.PI;
  const roh = new Float64Array(n);
  let tief = 0, band = 0; // Zustand des Filters
  let hp = 0, letztes = 0; // Zustand des Hochpasses (ein Pol)
  const hpA = Math.exp(-2 * Math.PI * 350 / rate);
  // Tiefpass bei 2,8 kHz (zwei Pole hintereinander): macht aus Zischen ein Wehen
  const tpA = Math.exp(-2 * Math.PI * 2800 / rate);
  let tp1 = 0, tp2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const mitte = t < WIND_ANSCHWELLEN ? 800 + 900 * (t / WIND_ANSCHWELLEN) : 1700 - 600 * Math.min(1, (t - WIND_ANSCHWELLEN) / (WIND_OBEN + WIND_ABKLINGEN));
    const f = 2 * Math.sin(Math.PI * Math.min(mitte, rate / 6) / rate);
    const q = 0.9; // Dämpfung 1/Q: breites Band, klingt nach Luft, nicht nach Ton
    const x = rnd() * 2 - 1;
    tief += f * band;
    const hoch = x - tief - q * band;
    band += f * hoch;
    // Hochpass: nimmt alles unter etwa 350 Hz weg
    hp = hpA * (hp + band - letztes);
    letztes = band;
    tp1 = tpA * tp1 + (1 - tpA) * hp;
    tp2 = tpA * tp2 + (1 - tpA) * tp1;
    const wabern = 1 + 0.12 * Math.sin(2 * Math.PI * 2.3 * t + p1) + 0.08 * Math.sin(2 * Math.PI * 5.1 * t + p2);
    roh[i] = tp2 * huelle(t) * wabern;
  }
  // Pegel: die lautesten 10 % der 30-ms-Abschnitte auf WIND_PEGEL_DB, Spitze höchstens WIND_MAX_SPITZE
  let spitze = 0;
  for (const v of roh) spitze = Math.max(spitze, Math.abs(v));
  const wav = Buffer.concat([wavKopf(n), Buffer.alloc(2 * n)]);
  const schreibe = (faktor) => { for (let i = 0; i < n; i++) wav.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(roh[i] * faktor * 32767))), 44 + 2 * i); };
  schreibe(1 / spitze);
  const { db } = sprachPegel(wav);
  schreibe(Math.min(10 ** ((WIND_PEGEL_DB - db) / 20) / spitze, WIND_MAX_SPITZE / spitze));
  return wav;
}

/** Schwerpunkt des Klangs in Hz (Mittel der Frequenzen, gewichtet nach Energie), grob über Nulldurchgänge der Hochpass-Ableitung. */
export function schwerpunktHz(wav) {
  const rate = wav.readUInt32LE(24);
  const n = Math.floor((wav.length - 44) / 2);
  // Energie im ersten Differenzsignal gegenüber dem Signal: bei hohen Frequenzen größer. Verhältnis ≈ (2π f / rate)² im Mittel.
  let e0 = 0, e1 = 0, vor = 0;
  for (let i = 0; i < n; i++) {
    const x = wav.readInt16LE(44 + 2 * i) / 32768;
    e0 += x * x; if (i) e1 += (x - vor) ** 2; vor = x;
  }
  if (e0 === 0) return 0;
  // Für Rauschen mit Schwerpunkt f ist e1/e0 ≈ 2 − 2·cos(2π f / rate); daraus f
  const c = Math.min(1, Math.max(-1, 1 - e1 / (2 * e0)));
  return (Math.acos(c) / (2 * Math.PI)) * rate;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const i = process.argv.indexOf("--ziel");
  const ziel = i >= 0 ? process.argv[i + 1] : join(KLANG_ORDNER, "wind.wav");
  const wav = erzeugeWind();
  mkdirSync(dirname(ziel), { recursive: true });
  writeFileSync(ziel, wav);
  const dauer = (wav.length - 44) / 2 / ZIEL_RATE;
  console.log(`Wind: ${dauer.toFixed(2)} s, Schwerpunkt ${Math.round(schwerpunktHz(wav))} Hz, Pegel ${sprachPegel(wav).db.toFixed(1)} dB → ${ziel}`);
}
