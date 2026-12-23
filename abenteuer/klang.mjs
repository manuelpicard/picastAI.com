#!/usr/bin/env node
// Geladene Klänge fürs Gerät aufbereiten: Eine Tondatei, die der Betreiber geladen hat (zum Beispiel ein CC0-Klang
// von Freesound oder ein eigenes Musikstück aus einem anderen Programm), wird geschnitten, ein- und ausgeblendet und
// ins Format des Geräts gebracht (WAV, mono, 16 Bit, 24 000 Hz). Ohne Netz und ohne fremde Programme.
// Das Ergebnis ist abenteuer/klang/<name>.wav (nie im Repo: abenteuer/klang/ steht in .gitignore).
//
// Aufruf im Repo-Ordner (PowerShell):
//   node abenteuer/klang.mjs                                   zeigt, welche Klänge da sind und welche fehlen
//   node abenteuer/klang.mjs bach "$HOME\Downloads\bach.wav" --von 12 --bis 17
// Schalter: --von <s> --bis <s> (Ausschnitt in Sekunden), --ein <s> --aus <s> (Blenden in Sekunden),
// --ordner <Ordner> (ein anderer Ordner als abenteuer/klang/).
// Die Quelle muss eine WAV-Datei sein (jede Abtastrate, 8 bis 32 Bit, mono oder mehrere Kanäle). FLAC, MP3 und andere
// vorher in WAV umwandeln, zum Beispiel mit Audacity.
//
// Regeln (docs/Abenteuer-Messlatte.md: Klänge schwellen an und erschrecken nie):
//   - Ein Geräusch wird mindestens 0,3 s eingeblendet. Ausnahme: hammer, amboss und steinchen, dort ist der Anschlag der
//     Klang.
//   - Die Spitze bleibt unter der lautesten Stimme, der Pegel unter dem der Sprache (KLANG_PEGEL in aufnehmen.mjs), und
//     kein 30-ms-Stück ist lauter als die laute Sprache (KLANG_MAX_STUECK_DB): Auch ein kurzer Schlag bleibt so leise.
//     Die Firmware macht Ton nur leiser, nie lauter: Wie laut ein Klang neben der Stimme ist, legt allein die Datei fest.
//   - Wird ein Klang mittendrin plötzlich laut, sagt der Befehl die Sekunde. Ob das stört, entscheidet das Ohr.
//   - Derselbe Aufruf ergibt dieselbe Datei („Jeder Klang klingt jedes Mal gleich“).
// Eigene Aufnahmen mit dem Mikrofon gehen über das Tonstudio (npm run abenteuer:aufnehmen), der Wind über wind.mjs.
// Die Konsole zeigt nur Zahlen und den Namen des Klangs, nie den Namen der geladenen Datei: Dateinamen von Freesound
// enthalten den Namen der Person, die den Klang hochgeladen hat.
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { KLANG_ORDNER, klangVarianten, TON_ORDNER, ZIEL_RATE } from "./ton.mjs";
import { istMusik } from "./folge.mjs";
import { EIGEN_ORDNER, KLANG_AUFGABEN, KLANG_ANDERE, ohneBeschreibung, ohneBeschreibungText, KLANG_PEGEL, KLANG_MAX_SPITZE, KLANG_MAX_STUECK_DB, abschnitte, lautestesStueck, sprachPegel } from "./aufnehmen.mjs";
import { passtZumGeraet } from "./karte.mjs";
import { wavKopf } from "./wind.mjs";
import { ladeKlangKi } from "./klang-ki.mjs";

/** Ein Fehler, den der Mensch am Rechner beheben kann (falsche Datei, falscher Ausschnitt). Die Meldung sagt, wie. */
export class KlangFehler extends Error {}

/** Kürzer wird kein Geräusch eingeblendet: Klänge schwellen an und erschrecken nie (docs/Abenteuer-Messlatte.md). */
export const EIN_MIN = 0.3;
/** Die Ausnahme: Bei diesen Klängen ist der Anschlag der Klang (helle Schläge auf den Amboss; klick, klick, klick). */
export const OHNE_ANSCHWELLEN = new Set(["hammer", "amboss", "steinchen"]);
/** Kürzer ist keine Blende: Sonst knackt es am Anfang oder am Ende. */
export const BLENDE_MIN = 0.005;
/** Musik nach dem Musik-Plan (Punkt N1201-1130-a): so lang blendet der Befehl ein und aus, wenn niemand etwas anderes sagt. */
export const MUSIK_EIN = 1.5;
export const MUSIK_AUS = 2;
export const ABENDLIED_AUS = 4;
/** Kürzer wird auch ein Musikstück nicht geblendet, das seine Blenden schon mitbringt. */
export const MUSIK_BLENDE_MIN = 0.03;
/** Länger wird kein Klang: Er spielt vor seinem Absatz, und die Geschichte wartet so lange. */
export const KLANG_MAX_SEKUNDEN = 30;
/** Ist die Quelle länger, verlangt der Befehl einen Ausschnitt (--von, --bis), statt alles zu nehmen. */
export const QUELLE_MAX_SEKUNDEN = 60;
/** Größer wird keine Quelle gelesen (1 GiB). */
export const QUELLE_MAX_BYTES = 1024 ** 3;
/**
 * Wie lang ein fertiger Klang sein soll, in Sekunden, wo es nicht im Tonstudio steht (KLANG_AUFGABEN) oder davon
 * abweicht (Einschätzung von Claude, 01.12.2026, vorläufig). Das Brüllen wird nach der Aufnahme noch gedehnt.
 */
export const KLANG_LAENGE = { hammer: [2, 4], knistern: [3, 5], bach: [4, 6], hahn: [2, 3], bruellen: [6, 14] };
/** Geräusche und Musik, die ElevenLabs als Versuche erzeugt (abenteuer/klang-ki.json). */
const KLANG_KI = (() => { const ki = ladeKlangKi(); return new Set([...Object.keys(ki.klaenge ?? {}), ...Object.keys(ki.musik?.stuecke ?? {})]); })();
/** Klänge, die niemand lädt, und der Befehl, der sie erzeugt. */
export const SELBST_ERZEUGT = { wind: "npm run abenteuer:wind", denkpause: "npm run abenteuer:denkpause" };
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
 * Musik nach dem Musik-Plan: einblenden 1,5 s, ausblenden 2 s (abendlied 4 s), danach 0,4 s Stille. Bringt ein
 * Musikstück seine Blenden schon mit, kann man kürzere verlangen (mit Hinweis); bei Geräuschen gilt die Untergrenze immer.
 */
export function klangRegeln(name) {
  if (!KLANG_NAMEN.includes(name)) {
    // Sieht die Angabe nicht wie der Name eines Klangs aus, ist es wohl der Pfad der geladenen Datei: Er wird nie gezeigt.
    const wieEinName = /^[a-z0-9_]{1,24}$/.test(String(name));
    throw new KlangFehler(`${wieEinName ? `Den Klang „${name}“ gibt es nicht.` : "Zuerst kommt der Name des Klangs, dann die geladene Datei."} Es gibt: ${KLANG_NAMEN.join(", ")}.`);
  }
  const aufgabe = KLANG_AUFGABEN.find((k) => k.name === name);
  const laenge = KLANG_LAENGE[name] ?? aufgabe?.laenge ?? null;
  if (aufgabe?.art === "musik") {
    const abend = name === "abendlied";
    return { art: "musik", pegelDb: abend ? KLANG_PEGEL.abendlied : KLANG_PEGEL.musik, ein: MUSIK_EIN, einMin: MUSIK_BLENDE_MIN, aus: abend ? ABENDLIED_AUS : MUSIK_AUS, ausMin: MUSIK_BLENDE_MIN, stille: 0.4, laenge };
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
 * Wie laut der Klang wird, entscheidet die strengste von drei Grenzen: der Pegel seiner Art (die lautesten 10 %),
 * das lauteste 30-ms-Stück (KLANG_MAX_STUECK_DB) und die Spitze.
 * Rückgabe: { wav, sekunden, pegelDb, stueckDb, spitze, ein, aus, hinweise }. Wirft KlangFehler mit einer Meldung, die sagt, was zu tun ist.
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
  // So geschrieben schaltet auch eine unsinnige Angabe (keine Zahl) die Blende nie ab.
  if (!(einS >= r.einMin)) { einS = r.einMin; hinweise.push(`Einblenden auf ${sek(einS)} s gesetzt: Kürzer geht es bei „${name}“ nicht (Klänge schwellen an).`); }
  if (!(ausS >= r.ausMin)) { ausS = r.ausMin; hinweise.push(`Ausblenden auf ${sek(ausS)} s gesetzt: Kürzer geht es bei „${name}“ nicht.`); }
  if (r.art === "musik" && (einS < r.ein || ausS < r.aus)) {
    hinweise.push(`Der Musik-Plan verlangt mindestens ${sek(r.ein)} s Einblenden und ${sek(r.aus)} s Ausblenden. Kürzer passt nur, wenn das Stück selbst leise beginnt und ausklingt.`);
  }

  // Nur den Ausschnitt lesen (mit etwas Rand für das Filter), auf einen Kanal bringen und auf die Rate des Geräts.
  const f0 = Math.round(a * k.rate), f1 = Math.min(k.frames, Math.round(b * k.rate));
  const g0 = Math.max(0, f0 - RAND_FRAMES), g1 = Math.min(k.frames, f1 + RAND_FRAMES), q = ZIEL_RATE / k.rate;
  const alles = aufRate(leseMono(roh, k, g0, g1), k.rate);
  const start = Math.round((f0 - g0) * q);
  let x = alles.subarray(start, start + Math.round((f1 - f0) * q));

  let spitze = 0;
  for (const v of x) spitze = Math.max(spitze, Math.abs(v));
  if (spitze < 0.001) throw new KlangFehler("In diesem Ausschnitt ist nichts zu hören.");
  if (spitze < 0.02) hinweise.push(`Die Quelle ist sehr leise (Spitze ${zahl(spitze, 3)}). Stark verstärkt kann sie rauschen: anhören.`);
  // Ohne --von und --bis fällt die Stille vorn und hinten weg. Bei einem harten Anschlag bleibt vorn so viel stehen,
  // wie die Blende lang ist: Sie nimmt dann nichts vom Schlag weg. Hinten bleiben 0,2 s für den Nachklang.
  const schwelle = spitze * 0.04;
  let s0 = 0, s1 = x.length;
  if (von === undefined) { while (s0 < s1 && Math.abs(x[s0]) < schwelle) s0++; s0 = Math.max(0, s0 - (OHNE_ANSCHWELLEN.has(name) ? Math.round(ZIEL_RATE * einS) : 0)); }
  if (bis === undefined) { while (s1 > s0 && Math.abs(x[s1 - 1]) < schwelle) s1--; s1 = Math.min(x.length, s1 + Math.round(ZIEL_RATE * 0.2)); }
  x = x.subarray(s0, s1);

  const n = x.length, sekunden = n / ZIEL_RATE;
  if (sekunden < einS + ausS) throw new KlangFehler(`Der Ausschnitt ist ${zahl(sekunden)} s lang. Zum Ein- und Ausblenden braucht „${name}“ mindestens ${sek(einS + ausS)} s.`);
  if (sekunden > Math.min(KLANG_MAX_SEKUNDEN, r.laenge ? 2 * r.laenge[1] : KLANG_MAX_SEKUNDEN)) {
    throw new KlangFehler(`${zahl(sekunden)} s sind zu lang für „${name}“${sollText(r.laenge)}. Die Geschichte wartet, solange ein Klang spielt. Nimm einen Ausschnitt mit --von und --bis.`);
  }

  // Lautstärke am Ausschnitt ohne Blenden messen, wie im Tonstudio: die lautesten 10 % der 30-ms-Abschnitte (sprachPegel)
  // und das lauteste Stück. Es gilt die strengste Grenze; die Blenden machen danach nur noch leiser.
  const alsWav = (laenge, wert) => {
    const w = Buffer.concat([wavKopf(laenge), Buffer.alloc(2 * laenge)]);
    for (let i = 0; i < n; i++) w.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(wert(i) * 32767))), 44 + 2 * i);
    return w;
  };
  const mass = alsWav(n, (i) => x[i] / spitze);
  const faktor = Math.min(10 ** ((r.pegelDb - sprachPegel(mass).db) / 20), 10 ** ((KLANG_MAX_STUECK_DB - lautestesStueck(mass).db) / 20), maxSpitze) / spitze;
  // Blenden: weich anschwellen und abklingen (halber Kosinus). Erster und letzter Wert sind 0, dahinter steht Stille.
  const einN = Math.max(1, Math.round(ZIEL_RATE * einS)), ausN = Math.max(1, Math.round(ZIEL_RATE * ausS));
  const blende = (i, laenge) => (i < laenge ? 0.5 - 0.5 * Math.cos((Math.PI * i) / laenge) : 1);
  const wav = alsWav(n + Math.round(ZIEL_RATE * r.stille), (i) => x[i] * faktor * Math.min(blende(i, einN), blende(n - 1 - i, ausN)));
  // Dieselbe Prüfung wie in der Liste: Länge, und ob der Klang irgendwo plötzlich laut wird.
  const fertig = pruefeKlang(name, wav, { maxSpitze });
  return { wav, sekunden, pegelDb: fertig.db, stueckDb: fertig.stueckDb, spitze: fertig.spitze, ein: einS, aus: ausS, hinweise: [...hinweise, ...fertig.hinweise] };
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

/** Liest die geladene Datei. Jeder Fehler wird zu einer Meldung ohne Pfad: Im Pfad steht der Name der geladenen Datei. */
function liesQuelle(quelle, ziel) {
  let stand = null;
  try { stand = quelle ? statSync(quelle) : null; } catch { stand = null; }
  if (!stand) throw new KlangFehler("Die geladene Datei gibt es unter diesem Pfad nicht. Hat der Pfad Leerzeichen, gehört er in Anführungszeichen.");
  if (!stand.isFile()) throw new KlangFehler("Das ist ein Ordner und keine Datei. Gib die geladene Datei an.");
  if (resolve(quelle) === resolve(ziel)) throw new KlangFehler("Quelle und Ziel sind dieselbe Datei. Leg die geladene Datei woanders ab, zum Beispiel im Ordner Downloads.");
  if (stand.size > QUELLE_MAX_BYTES) throw new KlangFehler("Die Datei ist größer als 1 GB. Schneide sie vorher grob zu, zum Beispiel mit Audacity.");
  try { return readFileSync(quelle); } catch (err) { throw new KlangFehler(`Die geladene Datei lässt sich nicht lesen (${err?.code ?? "Fehler"}). Ist sie noch in einem anderen Programm offen?`); }
}

/**
 * Schneidet die Datei "quelle" zum Klang "name" und legt ihn als <ordner>/<name>.wav ab (erst ganz schreiben, dann
 * umbenennen; nach einem Fehler bleibt keine halbe Datei liegen). Der Name der Datei folgt immer aus dem Namen des
 * Klangs: So bekommt kein Klang die Regeln eines anderen. Rückgabe wie klangSchneiden, dazu { ziel, lauteste }.
 */
export function schneideDatei({ name, quelle, ordner = KLANG_ORDNER, stimmOrdner = [TON_ORDNER, EIGEN_ORDNER], ...schnitt }) {
  klangRegeln(name); // ein Tippfehler im Namen fällt auf, bevor etwas gelesen wird
  const ziel = join(ordner, `${name}.wav`), teil = `${ziel}.teil`;
  const roh = liesQuelle(quelle, ziel);
  const lauteste = lautesteStimme(stimmOrdner);
  const fertig = klangSchneiden(roh, { name, ...schnitt, maxSpitze: spitzenGrenze(lauteste) });
  try {
    mkdirSync(ordner, { recursive: true });
    writeFileSync(teil, fertig.wav);
    renameSync(teil, ziel);
  } catch (err) {
    try { rmSync(teil, { force: true }); } catch { /* dann bleibt sie liegen; die Meldung unten zählt */ }
    throw new KlangFehler(`Der Klang lässt sich nicht speichern (${err?.code ?? "Fehler"}). Ist die alte Datei noch in einem anderen Programm offen, zum Beispiel im Abspieler? Schließ es und versuch es noch einmal.`);
  }
  return { ...fertig, ziel, lauteste };
}

// ---------- Was da ist ----------

/**
 * Prüft eine fertige Klang-Datei, gleich auf welchem Weg sie entstanden ist (Tonstudio, dieser Befehl, von Hand).
 * Rückgabe: { passt, sekunden, db, stueckDb, spitze, hinweise }. hinweise leer heißt: in Ordnung.
 */
export function pruefeKlang(name, wav, { maxSpitze = KLANG_MAX_SPITZE } = {}) {
  if (!passtZumGeraet(wav)) return { passt: false, hinweise: ["falsches Format: Das Gerät spielt nur WAV, mono, 16 Bit, 24 000 Hz"] };
  // Nur der Datenblock ist Ton. Ein Block dahinter (C2PA-Nachweis von ElevenLabs) galt bis 07.12.2026 als Ton und
  // meldete jeden Klang als „zu laut, Spitze 1,00, am Ende plötzlich laut“.
  wav = wav.subarray(0, 44 + Math.min(wav.readUInt32LE(40), wav.length - 44));
  const r = klangRegeln(name), { db, spitze } = sprachPegel(wav), n = (wav.length - 44) >> 1, hinweise = [];
  // Die Stille am Ende der Datei zählt nicht zur Länge des Klangs.
  let ende = n;
  while (ende > 0 && wav.readInt16LE(44 + 2 * (ende - 1)) === 0) ende--;
  const sekunden = ende / ZIEL_RATE;
  const stuecke = abschnitte(wav);
  let laut = 0;
  for (const v of stuecke) laut = Math.max(laut, v);
  const stueckDb = 20 * Math.log10(Math.max(laut, 1e-6));
  if (spitze > maxSpitze + 0.001) hinweise.push(`zu laut: Spitze ${zahl(spitze, 2)}, höchstens ${zahl(maxSpitze, 2)}`);
  if (db > r.pegelDb + 1) hinweise.push(`zu laut: Pegel ${zahl(db)} dB, geplant ${zahl(r.pegelDb, 0)} dB`);
  if (stueckDb > KLANG_MAX_STUECK_DB + 0.5) hinweise.push(`zu laut: Das lauteste Stück hat ${zahl(stueckDb)} dB, höchstens ${zahl(KLANG_MAX_STUECK_DB, 0)} dB (so laut ist die laute Sprache)`);
  if (r.laenge && (sekunden < r.laenge[0] * 0.8 || sekunden > r.laenge[1] * 1.2)) hinweise.push(`Länge ${zahl(sekunden)} s, geplant ${r.laenge[0]} bis ${r.laenge[1]} s`);
  if (!OHNE_ANSCHWELLEN.has(name) && laut > 0) {
    // Plötzlich laut: Ein Stück gehört zu den lauten des Klangs (höchstens 12 dB unter dem lautesten) und ist
    // mindestens viermal so laut (12 dB) wie das Stück 30 ms davor. Dieselbe Stelle zählt nur einmal (0,2 s weiter).
    const stellen = [];
    for (let i = 0; i < stuecke.length; i++) {
      if (stuecke[i] >= laut / 4 && stuecke[i] >= 4 * (i >= 3 ? stuecke[i - 3] : 0)) { stellen.push(i * 0.01); i += 20; }
    }
    if (stellen.length && stellen[0] < 0.03) { hinweise.push("beginnt plötzlich laut: Klänge schwellen an"); stellen.shift(); }
    if (stellen.length) hinweise.push(`wird bei Sekunde ${zahl(stellen[0])} plötzlich laut${stellen.length > 1 ? ` (und an ${stellen.length - 1} weiteren Stellen)` : ""}: anhören`);
  }
  return { passt: true, sekunden, db, stueckDb, spitze, hinweise };
}

/** Alle Klänge mit ihrem Stand im Ordner: [{ name, staffel (die erste, die ihn braucht), da, weg, laenge, sekunden?, db?, stueckDb?, spitze?, hinweise }]. */
export function klangListe({ ordner = KLANG_ORDNER, stimmOrdner = [TON_ORDNER, EIGEN_ORDNER] } = {}) {
  const maxSpitze = spitzenGrenze(lautesteStimme(stimmOrdner));
  return KLANG_NAMEN.map((name) => {
    const datei = join(ordner, `${name}.wav`), r = klangRegeln(name);
    const weg = SELBST_ERZEUGT[name] ?? (KLANG_KI.has(name) ? "npm run abenteuer:klang-ki, dann im Tonstudio wählen (oder eine Datei laden)" : KLANG_AUFGABEN.some((k) => k.name === name) ? "im Tonstudio aufnehmen oder eine Datei laden" : "Datei laden");
    const staffel = KLANG_AUFGABEN.find((k) => k.name === name)?.staffel ?? 1;
    if (!existsSync(datei)) return { name, staffel, da: false, weg, laenge: r.laenge, hinweise: [] };
    return { name, staffel, da: true, weg, laenge: r.laenge, ...pruefeKlang(name, readFileSync(datei), { maxSpitze }) };
  });
}

// ---------- Der Befehl ----------

const HILFE = `Aufruf:   node abenteuer/klang.mjs <klang> <geladene Datei> [--von <s>] [--bis <s>] [--ein <s>] [--aus <s>] [--ordner <Ordner>]
Beispiel: node abenteuer/klang.mjs bach "$HOME\\Downloads\\bach.wav" --von 12 --bis 17
Ohne Klang und Datei zeigt der Befehl, welche Klänge da sind. --ordner: ein anderer Ordner als abenteuer/klang/.`;

/** Liest die Angaben der Befehlszeile: { frei: [klang, datei], schalter: { von, bis, ein, aus, ordner } }. Zahlen auch mit Komma. */
export function leseAngaben(args) {
  const frei = [], schalter = {};
  for (let i = 0; i < args.length; i++) {
    const m = /^--(von|bis|ein|aus|ordner)$/.exec(args[i]);
    if (!m) {
      // Ein unbekannter Schalter wird nicht wiederholt: Auch dort könnte ein Stück des Pfads stehen.
      if (args[i].startsWith("--")) throw new KlangFehler(`Diesen Schalter gibt es nicht.\n${HILFE}`);
      frei.push(args[i]);
      continue;
    }
    const wert = args[++i];
    if (wert === undefined) throw new KlangFehler(`Hinter --${m[1]} fehlt der Wert.\n${HILFE}`);
    if (m[1] === "ordner") { schalter.ordner = wert; continue; }
    const x = Number(wert.replace(",", "."));
    if (!Number.isFinite(x) || x < 0) throw new KlangFehler(`--${m[1]} braucht eine Zahl in Sekunden, zum Beispiel 3,5.`);
    schalter[m[1]] = x;
  }
  return { frei, schalter };
}

/**
 * Was die Konsole bei einem Fehler zeigt. Von einem unerwarteten Fehler nie die Meldung und nie den Stapel: Darin kann
 * der Pfad der geladenen Datei stehen, und der enthält bei Freesound den Namen der Person, die hochgeladen hat.
 */
export const fehlerText = (err) => (err instanceof KlangFehler ? err.message : `Unerwarteter Fehler (${err?.code ?? err?.name ?? "unbekannt"}). Das liegt nicht an deiner Eingabe.`);

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    const { frei, schalter } = leseAngaben(process.argv.slice(2));
    const kurz = (pfad) => relative(process.cwd(), pfad) || pfad;
    if (frei.length === 0) {
      const liste = klangListe({ ordner: schalter.ordner });
      const da = (l) => `${l.filter((k) => k.da).length} von ${l.length}`;
      console.log(`Klänge: ${da(liste)} sind da.`);
      // Je Staffel die Klänge, die sie als erste braucht: So sieht man, was für Staffel 1 noch fehlt.
      for (const s of [...new Set(liste.map((k) => k.staffel))].sort((a, b) => a - b)) {
        const hier = liste.filter((k) => k.staffel === s);
        console.log(`${s === 1 ? "Staffel 1" : `Neu in Staffel ${s}`} (${da(hier)}):`);
        for (const k of hier) {
          const soll = k.laenge ? `soll ${k.laenge[0]} bis ${k.laenge[1]} s` : "";
          if (!k.da) console.log(`  ${k.name.padEnd(11)} fehlt   ${soll.padEnd(18)} ${k.weg}`);
          else if (!k.passt) console.log(`  ${k.name.padEnd(11)} ${k.hinweise[0]}`);
          else console.log(`  ${k.name.padEnd(11)} ${zahl(k.sekunden)} s, Pegel ${zahl(k.db)} dB, lautestes Stück ${zahl(k.stueckDb)} dB, Spitze ${zahl(k.spitze, 2)}: ${k.hinweise.length ? k.hinweise.join("; ") : "in Ordnung"}`);
        }
      }
      const offen = ohneBeschreibungText(ohneBeschreibung());
      if (offen) console.log(offen);
      console.log(`\n${HILFE}`);
    } else {
      if (frei.length !== 2) throw new KlangFehler(HILFE);
      const { von, bis, ein, aus, ordner } = schalter;
      const e = schneideDatei({ name: frei[0], quelle: frei[1], von, bis, ein, aus, ordner });
      const stimme = e.lauteste ? `lauteste Stimme ${zahl(e.lauteste, 2)}` : "noch keine Stimme zum Vergleich da";
      console.log(`${frei[0]}: ${zahl(e.sekunden)} s, Pegel ${zahl(e.pegelDb)} dB, lautestes Stück ${zahl(e.stueckDb)} dB, Spitze ${zahl(e.spitze, 2)} (${stimme}) → ${kurz(e.ziel)}`);
      console.log(`  eingeblendet ${sek(e.ein)} s, ausgeblendet ${sek(e.aus)} s`);
      for (const h of e.hinweise) console.log(`  Hinweis: ${h}`);
      const alt = klangVarianten(frei[0], { ordner: ordner ?? KLANG_ORDNER }) - 1;
      if (alt > 0) console.log(`  Hinweis: Daneben liegen noch ${alt} ältere Varianten (${frei[0]}.2.wav …). ${istMusik(frei[0]) ? "Musik spielt nur die neue." : "Sie spielen abwechselnd mit. Soll nur die neue gelten, die Dateien löschen."}`);
      console.log(`Anhören in PowerShell: start "${kurz(e.ziel)}"`);
    }
  } catch (err) {
    console.error(fehlerText(err));
    process.exit(1);
  }
}
