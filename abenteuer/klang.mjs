#!/usr/bin/env node
// Geladene Klänge fürs Gerät aufbereiten: Eine Tondatei, die der Betreiber geladen hat (zum Beispiel ein CC0-Klang
// von Freesound oder ein eigenes Musikstück aus einem anderen Programm), wird geschnitten, ein- und ausgeblendet und
// ins Format des Geräts gebracht (WAV, mono, 16 Bit, 24 000 Hz). Ohne Netz und ohne fremde Programme.
// Das Ergebnis ist abenteuer/klang/<name>.wav (nie im Repo: abenteuer/klang/ steht in .gitignore).
//
// Aufruf im Repo-Ordner (PowerShell):
//   node abenteuer/klang.mjs                                   zeigt, welche Klänge da sind und welche fehlen
//   node abenteuer/klang.mjs bach Downloads\bach.wav --von 12 --bis 17
// Schalter: --von <s> --bis <s> (Ausschnitt in Sekunden), --ein <s> --aus <s> (Blenden in Sekunden), --ziel <Datei>.
// Die Quelle muss eine WAV-Datei sein (jede Abtastrate, 8 bis 32 Bit, mono oder mehrere Kanäle). FLAC, MP3 und andere
// vorher in WAV umwandeln, zum Beispiel mit Audacity.
//
// Regeln (docs/Abenteuer-Messlatte.md: Klänge schwellen an und erschrecken nie):
//   - Ein Geräusch wird mindestens 0,3 s eingeblendet. Ausnahme: hammer und steinchen, dort ist der Anschlag der Klang.
//   - Die Spitze bleibt unter der lautesten Stimme, der Pegel unter dem der Sprache (KLANG_PEGEL in aufnehmen.mjs).
//     Die Firmware macht Ton nur leiser, nie lauter: Wie laut ein Klang neben der Stimme ist, legt allein die Datei fest.
//   - Derselbe Aufruf ergibt dieselbe Datei („Jeder Klang klingt jedes Mal gleich“).
// Eigene Aufnahmen mit dem Mikrofon gehen über das Tonstudio (npm run abenteuer:aufnehmen), der Wind über wind.mjs.
// Die Konsole zeigt nur Zahlen und den Namen des Klangs, nie den Namen der geladenen Datei.
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { KLANG_ORDNER, TON_ORDNER, ZIEL_RATE } from "./ton.mjs";
import { EIGEN_ORDNER, KLANG_AUFGABEN, KLANG_ANDERE, KLANG_PEGEL, KLANG_MAX_SPITZE, sprachPegel } from "./aufnehmen.mjs";
import { passtZumGeraet } from "./karte.mjs";
import { wavKopf } from "./wind.mjs";

/** Ein Fehler, den der Mensch am Rechner beheben kann (falsche Datei, falscher Ausschnitt). Die Meldung sagt, wie. */
export class KlangFehler extends Error {}

/** Kürzer wird kein Geräusch eingeblendet: Klänge schwellen an und erschrecken nie (docs/Abenteuer-Messlatte.md). */
export const EIN_MIN = 0.3;
/** Die Ausnahme: Bei diesen Klängen ist der Anschlag der Klang (drei helle Schläge; klick, klick, klick). */
export const OHNE_ANSCHWELLEN = new Set(["hammer", "steinchen"]);
/** Kürzer ist keine Blende: Sonst knackt es am Anfang oder am Ende. */
export const BLENDE_MIN = 0.005;
/** Länger wird kein Klang: Er spielt vor seinem Absatz, und die Geschichte wartet so lange. */
export const KLANG_MAX_SEKUNDEN = 30;
/** Ist die Quelle länger, verlangt der Befehl einen Ausschnitt (--von, --bis), statt alles zu nehmen. */
export const QUELLE_MAX_SEKUNDEN = 60;
/** Wie lang ein geladenes Geräusch sein soll, in Sekunden (Einschätzung von Claude, 01.12.2026, vorläufig). Für Aufnahmen steht es in KLANG_AUFGABEN. */
export const LAENGE_GELADEN = { hammer: [2, 4], knistern: [3, 5], bach: [4, 6], hahn: [2, 3] };
/** Klänge, die niemand lädt, und der Befehl, der sie erzeugt. */
export const SELBST_ERZEUGT = { wind: "npm run abenteuer:wind" };
/** Alle Klänge, die es gibt: die aus dem Tonstudio und die mit anderer Quelle. */
export const KLANG_NAMEN = [...KLANG_AUFGABEN.map((k) => k.name), ...KLANG_ANDERE.map((k) => k.name)];

const zahl = (x, stellen = 1) => x.toFixed(stellen).replace(".", ",").replace("-", "−");
/** Sekunden ohne überflüssige Nullen: 0,3 · 0,05 · 0,005 · 2. */
const sek = (x) => String(Math.round(x * 1000) / 1000).replace(".", ",");
const sollText = (laenge) => (laenge ? ` (geplant sind ${laenge[0]} bis ${laenge[1]} s)` : "");

/**
 * Die Regeln eines Klangs: { art, pegelDb, ein, einMin, aus, ausMin, stille, laenge }.
 * ein und aus sind die Blenden, wenn niemand etwas anderes sagt; einMin und ausMin die Untergrenzen. stille: so viel
 * Stille steht am Ende der Datei. laenge: [von, bis] in Sekunden oder null.
 * Musik nach dem Musik-Plan (Punkt N1201-1130-a): einblenden 1,5 s, ausblenden 2 s (abendlied 4 s), danach 0,4 s Stille.
 * Bringt ein Musikstück seine Blenden schon mit, kann man kürzere verlangen; bei Geräuschen gilt die Untergrenze immer.
 */
export function klangRegeln(name) {
  if (!KLANG_NAMEN.includes(name)) throw new KlangFehler(`Den Klang „${name}“ gibt es nicht. Es gibt: ${KLANG_NAMEN.join(", ")}.`);
  const aufgabe = KLANG_AUFGABEN.find((k) => k.name === name);
  // Das Brüllen wird nach der Aufnahme noch bearbeitet und so lang wie das Fenster im Takt; seine Länge am Ende ist offen.
  const laenge = name === "bruellen" ? null : aufgabe?.laenge ?? LAENGE_GELADEN[name] ?? null;
  if (aufgabe?.art === "musik") {
    const abend = name === "abendlied";
    return { art: "musik", pegelDb: abend ? KLANG_PEGEL.abendlied : KLANG_PEGEL.musik, ein: 1.5, einMin: BLENDE_MIN, aus: abend ? 4 : 2, ausMin: BLENDE_MIN, stille: 0.4, laenge };
  }
  const hart = OHNE_ANSCHWELLEN.has(name);
  return { art: "geraeusch", pegelDb: KLANG_PEGEL.geraeusch, ein: hart ? BLENDE_MIN : EIN_MIN, einMin: hart ? BLENDE_MIN : EIN_MIN, aus: hart ? 0.3 : 0.5, ausMin: 0.05, stille: 0.1, laenge };
}

// ---------- WAV lesen ----------

const UMWANDELN = "Wandle sie in WAV um: zum Beispiel in Audacity öffnen und als WAV exportieren.";
const anfangIst = (b, ab, text) => b.toString("latin1", ab, ab + text.length) === text;
/** Woran man erkennt, was eine Datei ist, wenn sie kein WAV ist. */
const FREMDE_FORMATE = [
  [(b) => anfangIst(b, 0, "fLaC"), "FLAC"],
  [(b) => anfangIst(b, 0, "OggS"), "Ogg"],
  [(b) => anfangIst(b, 0, "FORM"), "AIFF"],
  [(b) => anfangIst(b, 4, "ftyp"), "M4A oder MP4"],
  [(b) => anfangIst(b, 0, "ID3") || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0), "MP3"],
];

/**
 * Liest den Kopf einer WAV-Datei, wie sie aus dem Netz oder aus einem Tonprogramm kommt: beliebige Abtastrate,
 * 8, 16, 24 oder 32 Bit oder Gleitkomma, ein oder mehrere Kanäle, auch mit weiteren Abschnitten vor den Tönen.
 * Rückgabe: { art (1 = ganze Zahlen, 3 = Gleitkomma), kanaele, rate, block, bits, anfang, frames }.
 */
export function leseWavKopf(b) {
  if (b.length < 12 || !anfangIst(b, 0, "RIFF") || !anfangIst(b, 8, "WAVE")) {
    const art = b.length >= 8 ? FREMDE_FORMATE.find(([passt]) => passt(b))?.[1] : undefined;
    throw new KlangFehler(`Das ist keine WAV-Datei${art ? ` (sondern ${art})` : ""}. ${UMWANDELN}`);
  }
  let fmt = null;
  for (let o = 12; o + 8 <= b.length;) {
    const id = b.toString("latin1", o, o + 4), len = b.readUInt32LE(o + 4), anfang = o + 8;
    if (id === "fmt " && len >= 16 && anfang + 16 <= b.length) {
      let art = b.readUInt16LE(anfang);
      // Erweiterter Kopf (WAVE_FORMAT_EXTENSIBLE): Die eigentliche Art steht am Anfang des Unterformats.
      if (art === 0xfffe && len >= 40 && anfang + 26 <= b.length) art = b.readUInt16LE(anfang + 24);
      fmt = { art, kanaele: b.readUInt16LE(anfang + 2), rate: b.readUInt32LE(anfang + 4), block: b.readUInt16LE(anfang + 12), bits: b.readUInt16LE(anfang + 14) };
    } else if (id === "data" && fmt) {
      if (fmt.art !== 1 && fmt.art !== 3) throw new KlangFehler(`Diese WAV-Datei ist gepackt (Format ${fmt.art}). Der Befehl liest nur ungepackte Töne (PCM). ${UMWANDELN}`);
      const bekannt = fmt.art === 1 ? [8, 16, 24, 32].includes(fmt.bits) : [32, 64].includes(fmt.bits);
      if (!bekannt || fmt.kanaele < 1 || fmt.kanaele > 8 || fmt.rate < 4000 || fmt.rate > 384000 || fmt.block !== fmt.kanaele * (fmt.bits / 8)) {
        throw new KlangFehler(`Diese WAV-Datei hat ein Format, das der Befehl nicht kennt (${fmt.bits} Bit, ${fmt.kanaele} Kanäle, ${fmt.rate} Hz). ${UMWANDELN}`);
      }
      // Steht im Kopf mehr, als die Datei hat (abgebrochen geladen), zählt, was da ist.
      const frames = Math.floor((Math.min(b.length, anfang + len) - anfang) / fmt.block);
      if (frames < 1) throw new KlangFehler("Diese WAV-Datei enthält keine Töne.");
      return { ...fmt, anfang, frames };
    }
    o = anfang + len + (len & 1);
  }
  throw new KlangFehler(`In dieser WAV-Datei fehlen die Angaben zum Format oder die Töne. ${UMWANDELN}`);
}

/** Die Abtastwerte von..bis (gezählt in Frames) als ein Kanal: das Mittel aller Kanäle, Werte von −1 bis 1. */
export function leseMono(b, k, von = 0, bis = k.frames) {
  const n = Math.max(0, bis - von), aus = new Float64Array(n), bytes = k.bits / 8;
  const lies = k.art === 3 ? (k.bits === 32 ? (o) => b.readFloatLE(o) : (o) => b.readDoubleLE(o))
    : k.bits === 8 ? (o) => (b[o] - 128) / 128
    : k.bits === 16 ? (o) => b.readInt16LE(o) / 32768
    : k.bits === 24 ? (o) => b.readIntLE(o, 3) / 8388608
    : (o) => b.readInt32LE(o) / 2147483648;
  for (let i = 0; i < n; i++) {
    const o = k.anfang + (von + i) * k.block;
    let s = 0;
    for (let c = 0; c < k.kanaele; c++) { const v = lies(o + c * bytes); if (Number.isFinite(v)) s += v; }
    aus[i] = s / k.kanaele;
  }
  return aus;
}

// ---------- Abtastrate ----------

/** So viele Nulldurchgänge des Filters liegen auf jeder Seite: Mehr macht den Übergang schärfer und das Rechnen langsamer. */
const NULLSTELLEN = 24;

/**
 * Bringt Töne von der Abtastrate "von" auf die Rate "nach". Davor liegt ein Tiefpass (gefensterter Sinc mit
 * Blackman-Fenster): Was über der halben neuen Rate liegt, käme beim Herunterrechnen sonst als falscher, tieferer Ton
 * zurück (Spiegelung). Die Grenze liegt bei 90 % der halben kleineren Rate. Kein Zufall: gleiche Töne, gleiches Ergebnis.
 */
export function aufRate(x, von, nach = ZIEL_RATE) {
  if (von === nach) return Float64Array.from(x);
  const schritt = von / nach, grenze = Math.min(1, nach / von) * 0.9, halb = Math.ceil(NULLSTELLEN / grenze);
  const n = Math.floor(x.length / schritt), aus = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const mitte = i * schritt, ende = Math.min(x.length - 1, Math.floor(mitte + halb));
    let s = 0;
    for (let k = Math.max(0, Math.ceil(mitte - halb)); k <= ende; k++) {
      const d = k - mitte, a = Math.PI * grenze * d;
      const fenster = 0.42 + 0.5 * Math.cos((Math.PI * d) / halb) + 0.08 * Math.cos((2 * Math.PI * d) / halb);
      s += x[k] * fenster * (a === 0 ? 1 : Math.sin(a) / a);
    }
    aus[i] = s * grenze;
  }
  return aus;
}

// ---------- Schneiden, blenden, angleichen ----------

/** So viele Frames liest der Befehl vor und hinter dem Ausschnitt mit, damit das Filter an den Rändern etwas zu rechnen hat. */
const RAND_FRAMES = 4000;

/**
 * Macht aus einer geladenen WAV-Datei den Klang fürs Gerät. roh: die Datei als Buffer.
 * von, bis: der Ausschnitt in Sekunden (ohne Angabe: die ganze Datei, Stille vorn und hinten weg).
 * ein, aus: die Blenden in Sekunden (ohne Angabe und nach unten begrenzt: klangRegeln).
 * maxSpitze: höher wird kein Abtastwert (0 bis 1); der Befehl setzt hier die lauteste Stimme ein (spitzenGrenze).
 * Rückgabe: { wav, sekunden, pegelDb, spitze, ein, aus, hinweise }. Wirft KlangFehler mit einer Meldung, die sagt, was zu tun ist.
 */
export function klangSchneiden(roh, { name, von, bis, ein, aus, maxSpitze = KLANG_MAX_SPITZE } = {}) {
  const r = klangRegeln(name);
  if (SELBST_ERZEUGT[name]) throw new KlangFehler(`„${name}“ lädt niemand: ${SELBST_ERZEUGT[name]} erzeugt ihn, immer gleich.`);
  const k = leseWavKopf(roh);
  const dauer = k.frames / k.rate, a = von ?? 0, b = bis ?? dauer;
  if (!(a >= 0) || (bis !== undefined && !(b > a))) throw new KlangFehler("Der Ausschnitt stimmt nicht: --von muss vor --bis liegen, beide in Sekunden ab dem Anfang der Datei.");
  if (a >= dauer || b > dauer + 0.05) throw new KlangFehler(`Die Datei ist nur ${zahl(dauer)} s lang. Der Ausschnitt reicht darüber hinaus.`);
  if (b - a > QUELLE_MAX_SEKUNDEN) throw new KlangFehler(`Das sind ${zahl(b - a, 0)} s. Nimm einen Ausschnitt mit --von und --bis${sollText(r.laenge)}.`);

  const hinweise = [];
  let einS = ein ?? r.ein, ausS = aus ?? r.aus;
  if (einS < r.einMin) { einS = r.einMin; hinweise.push(`Einblenden auf ${sek(einS)} s gesetzt: Kürzer geht es bei „${name}“ nicht (Klänge schwellen an).`); }
  if (ausS < r.ausMin) { ausS = r.ausMin; hinweise.push(`Ausblenden auf ${sek(ausS)} s gesetzt: Kürzer geht es bei „${name}“ nicht.`); }

  // Nur den Ausschnitt lesen (mit etwas Rand für das Filter), auf einen Kanal bringen und auf die Rate des Geräts.
  const f0 = Math.round(a * k.rate), f1 = Math.min(k.frames, Math.round(b * k.rate));
  const g0 = Math.max(0, f0 - RAND_FRAMES), g1 = Math.min(k.frames, f1 + RAND_FRAMES), q = ZIEL_RATE / k.rate;
  const alles = aufRate(leseMono(roh, k, g0, g1), k.rate);
  const start = Math.round((f0 - g0) * q);
  let x = alles.subarray(start, start + Math.round((f1 - f0) * q));

  let spitze = 0;
  for (const v of x) spitze = Math.max(spitze, Math.abs(v));
  if (spitze < 0.02) throw new KlangFehler("In diesem Ausschnitt ist nichts zu hören.");
  // Ohne --von und --bis fällt die Stille vorn und hinten weg. Bei einem harten Anschlag bleibt vorn so viel stehen,
  // wie die Blende lang ist: Sie nimmt dann nichts vom Schlag weg. Hinten bleiben 0,2 s für den Nachklang.
  const schwelle = Math.max(0.01, spitze * 0.04);
  let s0 = 0, s1 = x.length;
  if (von === undefined) { while (s0 < s1 && Math.abs(x[s0]) < schwelle) s0++; s0 = Math.max(0, s0 - (OHNE_ANSCHWELLEN.has(name) ? Math.round(ZIEL_RATE * einS) : 0)); }
  if (bis === undefined) { while (s1 > s0 && Math.abs(x[s1 - 1]) < schwelle) s1--; s1 = Math.min(x.length, s1 + Math.round(ZIEL_RATE * 0.2)); }
  x = x.subarray(s0, s1);

  const n = x.length, sekunden = n / ZIEL_RATE;
  if (sekunden < einS + ausS) throw new KlangFehler(`Der Ausschnitt ist ${zahl(sekunden)} s lang. Zum Ein- und Ausblenden braucht „${name}“ mindestens ${sek(einS + ausS)} s.`);
  if (sekunden > Math.min(KLANG_MAX_SEKUNDEN, r.laenge ? 2 * r.laenge[1] : KLANG_MAX_SEKUNDEN)) {
    throw new KlangFehler(`${zahl(sekunden)} s sind zu lang für „${name}“${sollText(r.laenge)}. Die Geschichte wartet, solange ein Klang spielt. Nimm einen Ausschnitt mit --von und --bis.`);
  }
  if (r.laenge && (sekunden < r.laenge[0] || sekunden > r.laenge[1])) hinweise.push(`Länge ${zahl(sekunden)} s; geplant sind ${r.laenge[0]} bis ${r.laenge[1]} s.`);

  // Pegel wie im Tonstudio messen (sprachPegel: die lautesten 10 % der 30-ms-Abschnitte), am Ausschnitt ohne Blenden.
  const alsWav = (laenge, wert) => {
    const w = Buffer.concat([wavKopf(laenge), Buffer.alloc(2 * laenge)]);
    for (let i = 0; i < n; i++) w.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(wert(i) * 32767))), 44 + 2 * i);
    return w;
  };
  const { db } = sprachPegel(alsWav(n, (i) => x[i] / spitze));
  const faktor = Math.min(10 ** ((r.pegelDb - db) / 20), maxSpitze) / spitze;
  // Blenden: weich anschwellen und abklingen (halber Kosinus). Erster und letzter Wert sind 0, dahinter steht Stille.
  const einN = Math.max(1, Math.round(ZIEL_RATE * einS)), ausN = Math.max(1, Math.round(ZIEL_RATE * ausS));
  const blende = (i, laenge) => (i < laenge ? 0.5 - 0.5 * Math.cos((Math.PI * i) / laenge) : 1);
  const wav = alsWav(n + Math.round(ZIEL_RATE * r.stille), (i) => x[i] * faktor * Math.min(blende(i, einN), blende(n - 1 - i, ausN)));
  const fertig = sprachPegel(wav);
  return { wav, sekunden, pegelDb: fertig.db, spitze: fertig.spitze, ein: einS, aus: ausS, hinweise };
}

// ---------- Neben der Stimme ----------

/**
 * Die Spitze (0 bis 1) der lautesten Sprachdatei. Gibt es künstliche und eigene Stimme, zählt die leisere der beiden:
 * Dann bleibt ein Klang unter beiden. null, wenn noch keine Sprachdatei da ist.
 */
export function lautesteStimme(ordner = [TON_ORDNER, EIGEN_ORDNER]) {
  let leisere = null;
  for (const o of ordner) {
    if (!existsSync(o)) continue;
    let spitze = null;
    for (const f of readdirSync(o)) {
      if (!f.endsWith(".wav")) continue;
      const b = readFileSync(join(o, f));
      if (!passtZumGeraet(b)) continue;
      let s = 0;
      for (let p = 44; p + 1 < b.length; p += 2) s = Math.max(s, Math.abs(b.readInt16LE(p)));
      spitze = Math.max(spitze ?? 0, s / 32768);
    }
    if (spitze !== null) leisere = Math.min(leisere ?? 1, spitze);
  }
  return leisere;
}

/** Höher darf die Spitze eines Klangs nicht sein: unter der lautesten Stimme und nie über KLANG_MAX_SPITZE. */
export const spitzenGrenze = (lauteste) => (lauteste ? Math.min(KLANG_MAX_SPITZE, lauteste * 0.99) : KLANG_MAX_SPITZE);

/**
 * Schneidet die Datei "quelle" zum Klang "name" und legt ihn nach "ziel" (erst ganz schreiben, dann umbenennen).
 * Rückgabe wie klangSchneiden, dazu { ziel, lauteste }.
 */
export function schneideDatei({ name, quelle, ziel, stimmOrdner = [TON_ORDNER, EIGEN_ORDNER], ...schnitt }) {
  klangRegeln(name); // ein Tippfehler im Namen fällt auf, bevor etwas gelesen wird
  const zielDatei = ziel ?? join(KLANG_ORDNER, `${name}.wav`);
  if (!quelle || !existsSync(quelle)) throw new KlangFehler("Die geladene Datei gibt es unter diesem Pfad nicht. Hat der Pfad Leerzeichen, gehört er in Anführungszeichen.");
  if (resolve(quelle) === resolve(zielDatei)) throw new KlangFehler("Quelle und Ziel sind dieselbe Datei. Leg die geladene Datei woanders ab, zum Beispiel im Ordner Downloads.");
  const lauteste = lautesteStimme(stimmOrdner);
  const fertig = klangSchneiden(readFileSync(quelle), { name, ...schnitt, maxSpitze: spitzenGrenze(lauteste) });
  mkdirSync(dirname(zielDatei), { recursive: true });
  writeFileSync(`${zielDatei}.teil`, fertig.wav);
  renameSync(`${zielDatei}.teil`, zielDatei);
  return { ...fertig, ziel: zielDatei, lauteste };
}

// ---------- Was da ist ----------

/**
 * Prüft eine fertige Klang-Datei, gleich auf welchem Weg sie entstanden ist (Tonstudio, dieser Befehl, von Hand).
 * Rückgabe: { passt, sekunden, db, spitze, hinweise }. hinweise leer heißt: in Ordnung.
 */
export function pruefeKlang(name, wav, { maxSpitze = KLANG_MAX_SPITZE } = {}) {
  if (!passtZumGeraet(wav)) return { passt: false, hinweise: ["falsches Format: Das Gerät spielt nur WAV, mono, 16 Bit, 24 000 Hz"] };
  const r = klangRegeln(name), { db, spitze } = sprachPegel(wav), n = (wav.length - 44) >> 1, hinweise = [];
  // Die Stille am Ende der Datei zählt nicht zur Länge des Klangs.
  let ende = n;
  while (ende > 0 && wav.readInt16LE(44 + 2 * (ende - 1)) === 0) ende--;
  const sekunden = ende / ZIEL_RATE;
  if (spitze > maxSpitze + 0.01) hinweise.push(`zu laut: Spitze ${zahl(spitze, 2)}, höchstens ${zahl(maxSpitze, 2)}`);
  if (db > r.pegelDb + 1) hinweise.push(`zu laut: Pegel ${zahl(db)} dB, geplant ${zahl(r.pegelDb, 0)} dB`);
  if (r.laenge && (sekunden < r.laenge[0] * 0.8 || sekunden > r.laenge[1] * 1.2)) hinweise.push(`Länge ${zahl(sekunden)} s, geplant ${r.laenge[0]} bis ${r.laenge[1]} s`);
  if (!OHNE_ANSCHWELLEN.has(name)) {
    // Die ersten 30 ms: Sind sie schon halb so laut wie die lauten Stellen, beginnt der Klang plötzlich.
    const f = Math.min(n, Math.round(ZIEL_RATE * 0.03));
    let s = 0;
    for (let i = 0; i < f; i++) s += (wav.readInt16LE(44 + 2 * i) / 32768) ** 2;
    if (f > 0 && Math.sqrt(s / f) > 0.5 * 10 ** (db / 20)) hinweise.push("beginnt plötzlich laut: Klänge schwellen an");
  }
  return { passt: true, sekunden, db, spitze, hinweise };
}

/** Alle Klänge mit ihrem Stand im Ordner: [{ name, da, weg, laenge, sekunden?, db?, spitze?, hinweise }]. */
export function klangListe({ ordner = KLANG_ORDNER, stimmOrdner = [TON_ORDNER, EIGEN_ORDNER] } = {}) {
  const maxSpitze = spitzenGrenze(lautesteStimme(stimmOrdner));
  return KLANG_NAMEN.map((name) => {
    const datei = join(ordner, `${name}.wav`), r = klangRegeln(name);
    const weg = SELBST_ERZEUGT[name] ?? (KLANG_AUFGABEN.some((k) => k.name === name) ? "im Tonstudio aufnehmen oder eine Datei laden" : "Datei laden");
    if (!existsSync(datei)) return { name, da: false, weg, laenge: r.laenge, hinweise: [] };
    return { name, da: true, weg, laenge: r.laenge, ...pruefeKlang(name, readFileSync(datei), { maxSpitze }) };
  });
}

const HILFE = `Aufruf:  node abenteuer/klang.mjs <klang> <geladene Datei> [--von <s>] [--bis <s>] [--ein <s>] [--aus <s>] [--ziel <Datei>]
Beispiel: node abenteuer/klang.mjs bach Downloads\\bach.wav --von 12 --bis 17
Ohne Angaben zeigt der Befehl, welche Klänge da sind.`;

/** Liest die Angaben der Befehlszeile: { frei: [klang, datei], schalter: { von, bis, ein, aus, ziel, ordner } }. Zahlen auch mit Komma. */
export function leseAngaben(args) {
  const frei = [], schalter = {};
  for (let i = 0; i < args.length; i++) {
    const m = /^--(von|bis|ein|aus|ziel|ordner)$/.exec(args[i]);
    if (!m) {
      if (args[i].startsWith("--")) throw new KlangFehler(`Den Schalter ${args[i]} gibt es nicht.\n${HILFE}`);
      frei.push(args[i]);
      continue;
    }
    const wert = args[++i];
    if (wert === undefined) throw new KlangFehler(`Hinter ${args[i - 1]} fehlt der Wert.\n${HILFE}`);
    if (m[1] === "ziel" || m[1] === "ordner") { schalter[m[1]] = wert; continue; }
    const x = Number(wert.replace(",", "."));
    if (!Number.isFinite(x) || x < 0) throw new KlangFehler(`${args[i - 1]} braucht eine Zahl in Sekunden, zum Beispiel 3,5.`);
    schalter[m[1]] = x;
  }
  return { frei, schalter };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    const { frei, schalter } = leseAngaben(process.argv.slice(2));
    if (frei.length === 0) {
      const liste = klangListe({ ordner: schalter.ordner });
      console.log(`Klänge: ${liste.filter((k) => k.da).length} von ${liste.length} sind da.`);
      for (const k of liste) {
        const soll = k.laenge ? `soll ${k.laenge[0]} bis ${k.laenge[1]} s` : "";
        if (!k.da) console.log(`  ${k.name.padEnd(11)} fehlt   ${soll.padEnd(18)} ${k.weg}`);
        else if (!k.passt) console.log(`  ${k.name.padEnd(11)} ${k.hinweise[0]}`);
        else console.log(`  ${k.name.padEnd(11)} ${zahl(k.sekunden)} s, Pegel ${zahl(k.db)} dB, Spitze ${zahl(k.spitze, 2)}: ${k.hinweise.length ? k.hinweise.join("; ") : "in Ordnung"}`);
      }
      console.log(`\n${HILFE}`);
    } else {
      if (frei.length !== 2) throw new KlangFehler(HILFE);
      const { von, bis, ein, aus, ziel } = schalter;
      const e = schneideDatei({ name: frei[0], quelle: frei[1], von, bis, ein, aus, ziel });
      console.log(`${frei[0]}: ${zahl(e.sekunden)} s, Pegel ${zahl(e.pegelDb)} dB, Spitze ${zahl(e.spitze, 2)}${e.lauteste ? ` (lauteste Stimme ${zahl(e.lauteste, 2)})` : " (noch keine Stimme zum Vergleich da)"} → ${e.ziel}`);
      console.log(`  eingeblendet ${sek(e.ein)} s, ausgeblendet ${sek(e.aus)} s`);
      for (const h of e.hinweise) console.log(`  Hinweis: ${h}`);
      console.log(`Anhören unter Windows: start "" "${e.ziel}"`);
    }
  } catch (err) {
    if (!(err instanceof KlangFehler)) throw err;
    console.error(err.message);
    process.exit(1);
  }
}
