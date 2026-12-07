// Macht die Tondateien der Speicherkarte lauter, ohne dass etwas übersteuert.
//
// Anlass (07.12.2026, Betreiber am Gerät): Mit dem kleinen Lautsprecher der Atomic SPK Base ist die Stimme selbst auf
// Stufe 10 (Tondatei unverändert) „zu leise“. Die Sätze von ElevenLabs liegen im Mittel bei rund −23 dBFS RMS, Spitzen
// um −4 dBFS: Es ist Luft, aber nur, wenn die Spitzen gebremst werden.
//
// So geht es:
// 1. Ein Gewinn für die ganze Karte, aus dem Median der Lautheit aller Sprachstücke (T/). So bleiben die Abstände
//    zwischen den Stücken, wie mischen.mjs und vertonen sie gesetzt haben (ein geflüsterter Satz bleibt leiser).
// 2. Je Datei ein Begrenzer mit Vorausschau: Wo ein Abtastwert über den Deckel ginge, wird der Gewinn kurz vorher
//    weich abgesenkt und danach langsam wieder angehoben. Nichts wird abgeschnitten.
// Reine Rechnung in JavaScript, ohne ffmpeg. Erwartet das Format des Geräts (mono, 16 Bit, Kopf mit 44 Byte).

export const LAUTER_ZIEL_DB = -13; // mittlere Lautheit der Sprachstücke danach (RMS der hörbaren Teile, dBFS)
export const LAUTER_MAX_DB = 12; // nie mehr als so viel lauter
export const LAUTER_DECKEL = 0.89; // höchster Abtastwert danach, rund −1 dBFS
const KOPF = 44;
const VORAUS = 120; // 5 ms bei 24 000 Hz: so früh beginnt der Begrenzer
const ANSTIEG = 48; // 2 ms: so weich senkt er ab
const ABKLINGEN = 1200; // 50 ms: so langsam lässt er wieder los
const SCHWELLE = 32768 * 10 ** (-50 / 20); // leiser als −50 dBFS zählt als Pause

/**
 * Nur der Datenblock zählt: Hinter ihm kann ein weiterer Block stehen (ElevenLabs hängt einen C2PA-Herkunftsnachweis an).
 * Er wird weder gemessen noch verändert (Entscheidung 07.12.2026: der Nachweis bleibt in den Dateien). Bis 07.12.2026,
 * 17:00 wurde er wie Ton behandelt und beim Lauter-Machen verfälscht; zu hören war das nie (das Gerät spielt nur den
 * Datenblock, kb_ton_pruefe_kopf).
 */
function werte(wav) {
  const n = Math.floor(Math.min(wav.readUInt32LE(40), wav.length - KOPF) / 2);
  const w = new Float64Array(n);
  for (let i = 0; i < n; i++) w[i] = wav.readInt16LE(KOPF + 2 * i);
  return w;
}

/** Lautheit einer Tondatei in dBFS: RMS über die hörbaren Abtastwerte (Pausen zählen nicht). null bei Stille. */
export function lautheitDb(wav) {
  const w = werte(wav);
  let summe = 0;
  let anzahl = 0;
  for (const x of w) {
    if (Math.abs(x) >= SCHWELLE) {
      summe += x * x;
      anzahl++;
    }
  }
  if (anzahl === 0) return null;
  return 20 * Math.log10(Math.sqrt(summe / anzahl) / 32768);
}

/** Ein Gewinn in dB für die ganze Karte: Median der Sprachstücke auf das Ziel, höchstens LAUTER_MAX_DB, nie leiser. */
export function gewinnFuerKarte(lautheiten, { zielDb = LAUTER_ZIEL_DB, maxDb = LAUTER_MAX_DB } = {}) {
  const l = lautheiten.filter((x) => typeof x === "number" && Number.isFinite(x)).sort((a, b) => a - b);
  if (l.length === 0) return 0;
  const median = l.length % 2 ? l[(l.length - 1) / 2] : (l[l.length / 2 - 1] + l[l.length / 2]) / 2;
  return Math.max(0, Math.min(maxDb, zielDb - median));
}

/**
 * Hebt eine Tondatei um "gewinnDb" an und begrenzt die Spitzen weich auf "deckel" (Anteil von voll).
 * Gibt eine neue Datei zurück (gleicher Kopf, gleiche Länge).
 */
export function machLauter(wav, gewinnDb, { deckel = LAUTER_DECKEL } = {}) {
  if (gewinnDb <= 0) return Buffer.from(wav);
  const g = 10 ** (gewinnDb / 20);
  const w = werte(wav);
  const n = w.length;
  const grenze = deckel * 32767;
  // Was jeder Abtastwert höchstens bekommen darf, damit er unter dem Deckel bleibt.
  const darf = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const y = Math.abs(w[i] * g);
    darf[i] = y > grenze ? grenze / y : 1;
  }
  // Vorausschau: das Kleinste der nächsten VORAUS Werte (gleitendes Minimum, von hinten).
  const voraus = new Float64Array(n);
  const schlange = []; // Indizes mit steigendem darf
  for (let i = n - 1; i >= 0; i--) {
    while (schlange.length && darf[schlange[schlange.length - 1]] >= darf[i]) schlange.pop();
    schlange.push(i);
    while (schlange[0] > i + VORAUS) schlange.shift();
    voraus[i] = darf[schlange[0]];
  }
  // Weich absenken (von hinten, ANSTIEG) und langsam loslassen (von vorn, ABKLINGEN).
  const anstieg = 1 - Math.exp(-1 / ANSTIEG);
  const abklingen = 1 - Math.exp(-1 / ABKLINGEN);
  const huelle = new Float64Array(n);
  let h = 1;
  for (let i = n - 1; i >= 0; i--) {
    h = voraus[i] < h ? voraus[i] : h + (voraus[i] - h) * anstieg;
    huelle[i] = Math.min(h, voraus[i]);
  }
  h = 1;
  for (let i = 0; i < n; i++) {
    h = huelle[i] < h ? huelle[i] : h + (huelle[i] - h) * abklingen;
    huelle[i] = h;
  }
  const aus = Buffer.from(wav);
  for (let i = 0; i < n; i++) {
    let y = Math.round(w[i] * g * huelle[i]);
    if (y > grenze) y = Math.floor(grenze);
    if (y < -grenze) y = -Math.floor(grenze);
    aus.writeInt16LE(y, KOPF + 2 * i);
  }
  return aus;
}
