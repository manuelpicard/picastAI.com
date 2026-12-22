#!/usr/bin/env node
// Tastenklänge (Idee „jede Taste mit eigenem Klang“, vom Betreiber gutgeheißen am 29.11.2026, docs/Produkt-Richtung-C.md;
// gebaut 22.12.2026 auf das Wort des Betreibers „mach auch kreative Verbesserungen“): Jede Wahltaste klingt nach dem Ding,
// für das sie steht. Der erste Druck fasst es an, der zweite benutzt es.
//
//   Schwert   erster Druck: ein kurzes helles „Sching“.          zweiter Druck: gezogen, ein Schaben, das in einem Ring ausklingt.
//   Schild    erster Druck: ein hölzernes „Tock“.                zweiter Druck: „Tock-tock“, der zweite Schlag tiefer und fester.
//   Laterne   erster Druck: ein kleines gläsernes „Kling“.       zweiter Druck: ein weiches Aufflammen, dann zwei steigende Glastöne.
//
// Wozu: Das Kind hört bei jedem Druck sofort, dass das Gerät es gehört hat, und welche Taste es war, auch im Dunkeln
// und auch, wenn es die Farben nicht unterscheiden kann. Der zweite Klang sagt ohne Worte: Jetzt ist entschieden.
// Keine Belohnung: Jede Taste klingt immer gleich, egal, was die Wahl bringt.
//
// Regeln (docs/Abenteuer-Messlatte.md; abenteuer/README.md, „Geladene Klänge schneiden“):
//   - Nichts erschreckt: leiser als die Sprache, kein 30-ms-Stück lauter als die laute Sprache, weich eingeblendet.
//   - Kurz: Die Geschichte wartet, solange ein Klang spielt (erster Druck höchstens 0,45 s, zweiter höchstens 0,8 s).
//   - Nichts Schrilles: über 6 kHz kaum Energie. Nichts auf tiefen Bass gebaut: Der kleine Lautsprecher (4 Ω, 3 W, in
//     einer Kammer) gibt unter rund 300 Hz kaum etwas wieder.
//   - Immer dieselbe Datei, selbst gerechnet, keine Fremddatei, kein Netz („Jeder Klang klingt jedes Mal gleich“).
//
// Aufruf im Repo-Ordner:  node abenteuer/tastenklang.mjs [--ziel <Ordner>] [--probe <Datei>]
// Schreibt taste_schwert.wav, taste_schwert_wahl.wav, … nach abenteuer/klang/ (steht in .gitignore). --probe schreibt
// dazu eine Hörprobe: alle sechs nacheinander, auf Sprachpegel angehoben, damit man am Laptop etwas hört.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { KLANG_ORDNER, ZIEL_RATE } from "./ton.mjs";
import { lautestesStueck, sprachPegel, ZIEL_SPRACHE_DB } from "./aufnehmen.mjs";
import { wavKopf, zufall } from "./wind.mjs";

/** Die drei Wahltasten in der Reihenfolge des Geräts. */
export const TASTENKLANG_TASTEN = ["schwert", "schild", "laterne"];
/** "druck": der erste Druck (das Ding anfassen). "wahl": der zweite Druck (es benutzen; die Wahl ist entschieden). */
export const TASTENKLANG_ARTEN = ["druck", "wahl"];
/** Höchste Länge je Art in Sekunden. */
export const TASTENKLANG_MAX_SEKUNDEN = { druck: 0.45, wahl: 0.8 };
/** Das lauteste 30-ms-Stück in dB: 3 dB unter der lauten Sprache (−18). Ein kurzer Schlag wirkt leiser als ein Satz. */
export const TASTENKLANG_PEGEL_DB = -21;
export const TASTENKLANG_MAX_SPITZE = 0.5;
/** Fester Zufall für alles Rauschen (Schaben, Klick, Flamme): dieselbe Datei bei jedem Lauf. */
export const TASTENKLANG_SAMEN = 20261222;
/** Was man hört, je Klang ein Satz (der Befehl unten zeigt ihn neben den Maßen). */
export const TASTENKLANG_TEXT = {
  schwert: { druck: "Ein kurzes helles Sching: die Hand am Schwert.", wahl: "Das Schwert fährt aus der Scheide und klingt nach." },
  schild: { druck: "Ein hölzernes Tock: die Hand am Schild.", wahl: "Tock-tock: Der Schild sitzt fest am Arm." },
  laterne: { druck: "Ein kleines gläsernes Kling: die Hand an der Laterne.", wahl: "Die Flamme springt an, zwei helle Glastöne steigen auf." },
};
/** Name des Klangs, wie ihn klangWahl in ton.mjs kennt (nur a bis z, Ziffern, Unterstrich): taste_schwert, taste_schwert_wahl. */
export const tastenklangName = (taste, art = "druck") => `taste_${taste}${art === "wahl" ? "_wahl" : ""}`;

const R = ZIEL_RATE;
const TAU = 2 * Math.PI;

/** Weiche Blende von 0 auf 1 in "dauer" Sekunden ab "ab" (halber Kosinus). */
const ein = (t, ab, dauer) => (t <= ab ? 0 : t >= ab + dauer ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * (t - ab) / dauer));

/**
 * Teiltöne, die einzeln abklingen: [{ hz, laut, tau, schweb?, zwilling? }]. "schweb" (Hz) gibt einem Teilton einen leicht
 * verstimmten Zwilling (so laut wie "zwilling", Vorgabe 0,6): Das schwebt wie Metall oder Glas und klingt nicht nach Telefon.
 */
function klingen(x, von, teile, anstieg = 0.006) {
  const a = Math.round(von * R);
  for (let i = Math.max(0, a); i < x.length; i++) {
    const t = (i - a) / R;
    let v = 0;
    for (const p of teile) {
      const h = Math.exp(-t / p.tau);
      v += p.laut * h * (Math.sin(TAU * p.hz * t) + (p.schweb ? (p.zwilling ?? 0.6) * Math.sin(TAU * (p.hz + p.schweb) * t + 1.3) : 0));
    }
    x[i] += v * ein(t, 0, anstieg);
  }
}

/**
 * Rauschen durch ein Bandfilter, dessen Mitte von hz0 nach hz1 wandert (Zustandsvariablen-Filter wie in wind.mjs).
 * huelle(t) gibt die Lautstärke über die Zeit (t ab dem Einsatz, 0 bis dauer).
 */
function rauschen(x, rnd, { von, dauer, hz0, hz1 = hz0, guete = 0.5, laut = 1, huelle }) {
  const a = Math.round(von * R), n = Math.round(dauer * R);
  let tief = 0, band = 0;
  for (let k = 0; k < n && a + k < x.length; k++) {
    const t = k / R, mitte = hz0 + (hz1 - hz0) * (k / n);
    const f = 2 * Math.sin(Math.PI * Math.min(mitte, R / 6.5) / R);
    const w = rnd() * 2 - 1;
    tief += f * band;
    const hoch = w - tief - guete * band;
    band += f * hoch;
    if (a + k >= 0) x[a + k] += laut * band * huelle(t);
  }
}

/** Ein Schlag auf Holz: ein kurzer Körper, dessen Tonhöhe am Anfang fällt, zwei Obertöne und ein Klick aus Rauschen. */
function holz(x, rnd, von, { hz, tau, laut = 1 }) {
  const a = Math.round(von * R);
  let phase = 0;
  for (let i = a; i < x.length; i++) {
    const t = (i - a) / R;
    if (t > 8 * tau) break;
    const f = hz * (1 + 0.35 * Math.exp(-t / 0.012)); // die Tonhöhe fällt in den ersten Millisekunden: Das macht aus einem Ton einen Schlag
    phase += TAU * f / R;
    const v = Math.sin(phase) * Math.exp(-t / tau) + 0.42 * Math.sin(2.31 * phase + 0.4) * Math.exp(-t / (0.55 * tau)) + 0.2 * Math.sin(3.87 * phase + 1.1) * Math.exp(-t / (0.3 * tau));
    x[i] += laut * v * ein(t, 0, 0.005);
  }
  rauschen(x, rnd, { von, dauer: 0.03, hz0: 2200, hz1: 1500, guete: 0.9, laut: 0.5 * laut, huelle: (t) => ein(t, 0, 0.005) * Math.exp(-t / 0.006) });
}

/**
 * Die Grundtöne (Hz). Sie liegen weit auseinander, damit man die Tasten blind unterscheidet: der Schild tief (Holz),
 * das Schwert in der Mitte mit vielen rauen Teiltönen (Stahl), die Laterne hoch und rein (Glas: C und E, vier Striche).
 * Kein Teilton des Schwerts liegt nah am Ton der Laterne.
 */
export const SCHILD_HZ = [430, 345];
export const SCHWERT_HZ = 1040;
export const LATERNE_HZ = [2093, 2637];

// Stahl: Teiltöne, die nicht zueinander passen (kein Dreiklang), jeder mit einem Zwilling, die hohen klingen schneller ab.
const stahl = (grund, lang) => [
  { hz: grund, laut: 0.55, tau: 0.2 * lang, schweb: 3.1 },
  { hz: grund * 1.72, laut: 0.5, tau: 0.16 * lang, schweb: 4.3 },
  { hz: grund * 2.756, laut: 0.42, tau: 0.11 * lang, schweb: 6.2 },
  { hz: grund * 3.78, laut: 0.24, tau: 0.075 * lang, schweb: 7.9 },
  { hz: grund * 4.83, laut: 0.1, tau: 0.05 * lang },
];
// Glas: wenige reine Teiltöne, die leise ausklingen; der Zwilling ist schwach und nah, das gibt nur einen Schimmer.
// Teiltöne über 5,6 kHz fallen weg (nichts Schrilles).
const glas = (grund, laut = 1) => [
  { hz: grund, laut, tau: 0.13, schweb: 7, zwilling: 0.22 },
  { hz: grund * 2.0, laut: 0.14 * laut, tau: 0.07 },
  { hz: grund * 2.71, laut: 0.24 * laut, tau: 0.05 },
].filter((p) => p.hz <= 5600);

const BAU = {
  schwert: {
    druck: { sekunden: 0.4, baue(x, rnd) {
      // kurzes Schaben, dann der Ring
      rauschen(x, rnd, { von: 0, dauer: 0.12, hz0: 2600, hz1: 4600, guete: 0.35, laut: 0.75, huelle: (t) => ein(t, 0, 0.012) * (1 - ein(t, 0.05, 0.07)) });
      klingen(x, 0.035, stahl(SCHWERT_HZ, 0.8));
    } },
    wahl: { sekunden: 0.78, baue(x, rnd) {
      // die Klinge fährt aus der Scheide: Das Schaben steigt und wird lauter, dann klingt der Stahl lange nach
      rauschen(x, rnd, { von: 0, dauer: 0.26, hz0: 1900, hz1: 5000, guete: 0.3, laut: 0.8, huelle: (t) => ein(t, 0, 0.03) * (0.35 + 0.65 * (t / 0.26)) * (1 - ein(t, 0.2, 0.06)) });
      klingen(x, 0.2, stahl(SCHWERT_HZ, 1.7));
    } },
  },
  schild: {
    druck: { sekunden: 0.26, baue(x, rnd) { holz(x, rnd, 0, { hz: SCHILD_HZ[0], tau: 0.04 }); } },
    wahl: { sekunden: 0.56, baue(x, rnd) {
      holz(x, rnd, 0, { hz: SCHILD_HZ[0], tau: 0.04, laut: 0.8 });
      holz(x, rnd, 0.17, { hz: SCHILD_HZ[1], tau: 0.065 });
      // aufgesetzt: ein kurzes dumpfes Rascheln von Leder und Holz
      rauschen(x, rnd, { von: 0.17, dauer: 0.09, hz0: 620, hz1: 420, guete: 0.8, laut: 0.35, huelle: (t) => ein(t, 0, 0.008) * Math.exp(-t / 0.03) });
    } },
  },
  laterne: {
    druck: { sekunden: 0.44, baue(x) { klingen(x, 0, glas(LATERNE_HZ[0]), 0.006); } },
    wahl: { sekunden: 0.78, baue(x, rnd) {
      // die Flamme springt an: ein weiches Fauchen, das anschwillt und gleich wieder sinkt
      rauschen(x, rnd, { von: 0, dauer: 0.34, hz0: 650, hz1: 1250, guete: 0.9, laut: 0.4, huelle: (t) => ein(t, 0, 0.16) * (1 - ein(t, 0.18, 0.16)) });
      klingen(x, 0.2, glas(LATERNE_HZ[0], 0.85), 0.006);
      klingen(x, 0.38, glas(LATERNE_HZ[1]), 0.006);
    } },
  },
};

/** Tiefpass mit zwei Polen bei "hz": nimmt das Schrille weg. */
function tiefpass(x, hz) {
  const a = Math.exp(-TAU * hz / R);
  let y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { y1 = a * y1 + (1 - a) * x[i]; y2 = a * y2 + (1 - a) * y1; x[i] = y2; }
}

function alsWav(x, faktor) {
  const wav = Buffer.concat([wavKopf(x.length), Buffer.alloc(2 * x.length)]);
  for (let i = 0; i < x.length; i++) wav.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(x[i] * faktor * 32767))), 44 + 2 * i);
  return wav;
}

/** Die Abtastwerte eines Klangs vor dem Einstellen des Pegels (Spitze 1). */
function roh(taste, art) {
  const bau = BAU[taste]?.[art];
  if (!bau) throw new Error(`Tastenklang „${taste}“/„${art}“ gibt es nicht (Tasten: ${TASTENKLANG_TASTEN.join(", ")}; Arten: ${TASTENKLANG_ARTEN.join(", ")}).`);
  const n = Math.round(bau.sekunden * R);
  const x = new Float64Array(n);
  // Jeder Klang hat seinen eigenen festen Zufall: Ändert sich einer, bleiben die anderen Byte für Byte gleich.
  bau.baue(x, zufall(TASTENKLANG_SAMEN + 10 * TASTENKLANG_TASTEN.indexOf(taste) + TASTENKLANG_ARTEN.indexOf(art)));
  tiefpass(x, 5200);
  // Anfang und Ende sicher still: 5 ms weich ein, die letzten 40 ms weich auf null.
  for (let i = 0; i < n; i++) { const t = i / R, rest = (n - 1 - i) / R; x[i] *= ein(t, 0, 0.005) * (rest < 0.04 ? 0.5 - 0.5 * Math.cos(Math.PI * rest / 0.04) : 1); }
  let spitze = 0;
  for (const v of x) spitze = Math.max(spitze, Math.abs(v));
  for (let i = 0; i < n; i++) x[i] /= spitze;
  return x;
}

/**
 * Erzeugt einen Tastenklang als WAV-Datei (Buffer) im Format des Geräts: mono, 16 Bit, 24 000 Hz.
 * pegelDb: das lauteste 30-ms-Stück (Vorgabe TASTENKLANG_PEGEL_DB); die Spitze bleibt unter TASTENKLANG_MAX_SPITZE.
 */
export function erzeugeTastenklang(taste, art = "druck", { pegelDb = TASTENKLANG_PEGEL_DB, maxSpitze = TASTENKLANG_MAX_SPITZE } = {}) {
  const x = roh(taste, art);
  const { db } = lautestesStueck(alsWav(x, 1));
  return alsWav(x, Math.min(10 ** ((pegelDb - db) / 20), maxSpitze));
}

/** Alle sechs Klänge: [{ taste, art, name, text, wav }]. */
export function alleTastenklaenge(opts) {
  return TASTENKLANG_TASTEN.flatMap((taste) => TASTENKLANG_ARTEN.map((art) => ({ taste, art, name: tastenklangName(taste, art), text: TASTENKLANG_TEXT[taste][art], wav: erzeugeTastenklang(taste, art, opts) })));
}

/** Die Abtastwerte einer Tondatei des Geräts als Zahlen von −1 bis 1. */
export const werteVon = (wav) => Float64Array.from({ length: Math.floor((wav.length - 44) / 2) }, (_, i) => wav.readInt16LE(44 + 2 * i) / 32768);

/**
 * Das Spektrum eines Klangs: Energie je Frequenz (schnelle Fourier-Transformation über das ganze Stück, mit Nullen
 * auf eine Zweierpotenz aufgefüllt). Rückgabe: { energie: Float64Array, hzJeFach }.
 */
export function spektrum(wav) {
  const x = werteVon(wav);
  let n = 1;
  while (n < x.length) n *= 2;
  const re = new Float64Array(n), im = new Float64Array(n);
  re.set(x);
  for (let i = 1, j = 0; i < n; i++) { // Bit-Umkehr
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; }
  }
  for (let len = 2; len <= n; len *= 2) {
    const w = -TAU / len, wr = Math.cos(w), wi = Math.sin(w);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
  const energie = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) energie[i] = re[i] * re[i] + im[i] * im[i];
  return { energie, hzJeFach: wav.readUInt32LE(24) / n };
}

/**
 * Was einen Klang ausmacht, als Zahlen: Länge, Pegel, Spitze, Schwerpunkt des Spektrums (Hz), Anteil der Energie über
 * 6 kHz und unter 300 Hz, und wie „rein“ er ist (Anteil der Energie in den fünf stärksten schmalen Bändern von je
 * 60 Hz: Glas hoch, Schaben niedrig).
 */
export function messe(wav) {
  const { energie, hzJeFach } = spektrum(wav);
  let summe = 0, gewicht = 0, hoch = 0, tief = 0;
  for (let i = 1; i < energie.length; i++) {
    const hz = i * hzJeFach;
    summe += energie[i]; gewicht += energie[i] * hz;
    if (hz > 6000) hoch += energie[i];
    if (hz < 300) tief += energie[i];
  }
  const breite = Math.max(1, Math.round(60 / hzJeFach));
  const baender = [];
  for (let i = 1; i + breite <= energie.length; i += breite) { let s = 0; for (let k = i; k < i + breite; k++) s += energie[k]; baender.push(s); }
  baender.sort((a, b) => b - a);
  const rein = baender.slice(0, 5).reduce((a, b) => a + b, 0) / (summe || 1);
  const { db, spitze } = sprachPegel(wav);
  return { sekunden: (wav.length - 44) / 2 / wav.readUInt32LE(24), db, stueckDb: lautestesStueck(wav).db, spitze, schwerpunktHz: summe ? gewicht / summe : 0, ueber6k: hoch / (summe || 1), unter300: tief / (summe || 1), rein };
}

/**
 * Hörprobe für Erwachsene: alle sechs Klänge nacheinander (Schwert, Schild, Laterne; je erst der erste, dann der zweite
 * Druck), mit Pausen, auf Sprachpegel angehoben. Nur zum Anhören am Rechner; die Dateien fürs Gerät bleiben leise.
 */
export function hoerprobe({ pauseSekunden = 0.8 } = {}) {
  const teile = alleTastenklaenge({ pegelDb: ZIEL_SPRACHE_DB, maxSpitze: 0.89 }).map((k) => werteVon(k.wav));
  const pause = Math.round(pauseSekunden * R);
  const x = new Float64Array(teile.reduce((n, t) => n + t.length + pause, pause));
  let ort = pause;
  for (const t of teile) { x.set(t, ort); ort += t.length + pause; }
  return alsWav(x, 1);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const wert = (name, was) => {
    const i = process.argv.indexOf(name), v = i >= 0 ? process.argv[i + 1] : undefined;
    if (i >= 0 && (!v || v.startsWith("--"))) { console.error(`Nach ${name} fehlt ${was}.`); process.exit(1); }
    return v;
  };
  const ziel = wert("--ziel", "der Ordner") ?? KLANG_ORDNER, probe = wert("--probe", "die Datei");
  mkdirSync(ziel, { recursive: true });
  for (const k of alleTastenklaenge()) {
    writeFileSync(join(ziel, `${k.name}.wav`), k.wav);
    const m = messe(k.wav);
    console.log(`${k.name}.wav: ${m.sekunden.toFixed(2)} s, lautestes Stück ${m.stueckDb.toFixed(1)} dB, Spitze ${m.spitze.toFixed(2)}, Schwerpunkt ${Math.round(m.schwerpunktHz)} Hz. ${k.text}`);
  }
  console.log(`Sechs Tastenklänge → ${ziel}`);
  if (probe) {
    mkdirSync(dirname(probe), { recursive: true });
    writeFileSync(probe, hoerprobe());
    console.log(`Hörprobe (alle sechs nacheinander, lauter als am Gerät) → ${probe}`);
  }
}
