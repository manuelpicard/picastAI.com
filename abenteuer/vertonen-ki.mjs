// Vertont die Abenteuer-Folgen mit der KI-Stimme von ElevenLabs (docs/Stimme.md, Nachtrag 06.12.2026).
// Das kostet Guthaben (rund ein Credit je Zeichen). Darum nimmt das Werkzeug nichts an, was nicht dasteht (22.12.2026).
// Aufruf im Repo-Ordner, am sichersten ohne npm (npm verschluckt Schalter, wenn das „--“ davor fehlt):
//   node abenteuer/vertonen-ki.mjs --staffel 1 --liste
//   --staffel <n>      welche Staffel. Pflicht, sobald es in mehr als einer Staffel Folgen gibt.
//   --tag <n>          nur dieser Tag (dazu die festen Sätze, wenn sie noch fehlen)
//   --feste            nur die festen Sätze (Menü, Bücher, Hilfen), die in jeder Staffel gleich sind
//   --liste            nichts erzeugen, nur zeigen, wie viele Dateien fehlen und wie viele Zeichen das kostet
//   --hoechstens <n>   hört auf, bevor mehr als n Zeichen gesendet sind. Ohne --tag, --feste und --einzeln sendet das
//                      Werkzeug mehr als OHNE_GRENZE Zeichen nur mit dieser Grenze.
//   --mit-entwuerfen   auch Folgen, die noch nicht freigegeben sind (zum Probehören für Erwachsene)
//   --einzeln          nur Sätze, deren Datei unsauber geschnitten ist (unsauber unten: Anfang oder Ende abgeschnitten,
//                      viel zu kurz, oder am Ende hängt schon der nächste Satz) oder die ElevenLabs mitten im Wort
//                      beendet hat (abgeschnitten.json), je einzeln neu sprechen. Dann muss nichts geschnitten
//                      werden. Kostet nur die Zeichen dieser Sätze. Mit --liste: nur zählen.
//   --neu              auch Vorhandenes neu schneiden und überschreiben (mit --tag: nicht die festen Sätze). Achtung
//                      (07.12.2026): Mit --tag werden die Abschnitte anders zusammengestellt als ohne; dann passen
//                      gespeicherte Antworten nicht, und fast alles wird neu gesprochen (Tag 3: 17.345 Zeichen statt
//                      geschätzt 3.600). Aufgehobene Antworten (abenteuer/ton-ki-roh/) kosten dabei nichts; was vor dem
//                      07.12.2026 vertont wurde, wird noch einmal gesprochen. Vorher mit --liste zählen.
//   --neue-stimmen     die Stimme einer Figur ist im Konto wirklich eine andere geworden: Alle ihre Sätze werden neu
//                      gesprochen. Ohne diesen Schalter hält das Werkzeug dann an.
// Fehlt in einem Abschnitt nur ein Teil, werden nur die fehlenden Sätze und je ein Nachbar davor und danach gesendet
// (seit 22.12.2026, vorher der ganze Abschnitt): Der Nachbar gibt den Zusammenhang, geschrieben wird nur das Fehlende.
// Beginnt oder endet die Antwort mitten in der Sprache (gemessen an Tag 1, 06.12.2026: ElevenLabs hört manchmal mitten
// im letzten Wort auf) und gehört dieser Rand zu einem Satz, der geschrieben wird, wird sie einmal neu gesprochen, auch
// wenn sie aus dem Speicher kommt. Das kostet nur diese Zeichen. Die letzte Zeile nennt, wie oft das nötig war.
// Ist das Guthaben leer oder der Schlüssel falsch, hört der Lauf gleich auf. Was fertig ist, bleibt; der nächste Lauf
// macht dort weiter.
// Braucht den Schlüssel von ElevenLabs in der Umgebungsvariablen ELEVENLABS_API_KEY. Der Schlüssel steht nie im Repo,
// nie in einer Datei dieses Werkzeugs und nie in der Konsole.
// Welche Figur welche Stimme hat, steht in abenteuer/stimmen-ki.json (Namen der Stimmen im Konto, keine Geheimnisse).
// Vertont wird Abschnitt für Abschnitt mit der Dialog-Schnittstelle (wie der Editor mit mehreren Sprechern), damit die
// Sätze im Zusammenhang klingen. Danach wird jeder Abschnitt an den Zeitmarken in einzelne Sätze geschnitten.
// Die Dateien liegen in abenteuer/ton/ (nie im Repo), mit denselben Namen, die spielen.mjs und karte.mjs erwarten.
// Was schon da ist, wird nicht neu erzeugt und nicht überschrieben. Die Konsole zeigt nur Zahlen, keine Texte.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ERZAEHLER, ladeStaffel, ladeStaffelAus, staffeln, staffelOrte } from "./folge.mjs";
import { alleTeile, FESTE_SAETZE, tonName, TON_ORDNER, ZIEL_RATE } from "./ton.mjs";
import { aufnahmeListe, angleichen } from "./aufnehmen.mjs";
import { fuerKarte } from "./karte.mjs";
import { ganzeZahl, leseSchalter, SchalterFehler } from "./schalter.mjs";

const HIER = dirname(fileURLToPath(import.meta.url));
export const KI_DATEI = join(HIER, "stimmen-ki.json");
export const API = "https://api.elevenlabs.io";
/** So viele Zeichen gehen höchstens in eine Anfrage. ElevenLabs empfiehlt höchstens 2.000 für den Dialog. */
export const MAX_ZEICHEN = 1800;
/** So viele verschiedene Stimmen erlaubt der Dialog in einer Anfrage. */
export const MAX_STIMMEN = 10;
/** Luft vor und nach jedem Satz beim Schneiden, in Sekunden (höchstens bis zur Mitte der Pause zum Nachbarn). */
export const LUFT_VORN = 0.12;
export const LUFT_HINTEN = 0.3;
/** Ein- und Ausblenden an den Schnitten, in Sekunden (gegen Knacken). */
export const BLENDE = 0.01;
/** Länger ausblenden, wo die Antwort mitten in der Sprache anfängt oder aufhört (sonst knackt es hart). */
export const BLENDE_RAND = 0.03;
/**
 * Sprache am Rand einer Antwort: Die ersten oder letzten 30 ms sind weniger als RAND_DB unter dem Lautesten. Gemessen an
 * Tag 1 (06.12.2026, 18 Antworten): sauber enden sie 59 bis 85 dB darunter, die abgeschnittene lag 31 dB darunter.
 */
export const RAND_DB = 40;
export const RAND_SEK = 0.03;
/** Mehr Zeichen sendet das Werkzeug nur, wenn der Aufruf den Umfang nennt (--tag, --feste, --einzeln) oder eine Grenze (--hoechstens). */
export const OHNE_GRENZE = 5000;
/** Bei diesen Antworten hilft kein weiterer Versuch: Schlüssel falsch oder ohne Recht, Guthaben leer. */
export const ABBRECHEN_BEI = new Set([401, 402, 403]);
/** Nach so vielen Fehlern hintereinander hört der Lauf auf: Dann liegt es nicht an einem einzelnen Abschnitt. */
export const FEHLER_HINTEREINANDER = 5;
/** Sätze, die ElevenLabs zuletzt mitten im Wort beendet hat (Namen ihrer Dateien), im Ton-Ordner. Für --einzeln. */
export const ABGESCHNITTEN_DATEI = "abgeschnitten.json";

export const ladeKiStimmen = (datei = KI_DATEI) => JSON.parse(readFileSync(datei, "utf8"));

/**
 * Prüft die Zuordnung: jede Figur eine Stimme, Modell und Sprache gesetzt. Rückgabe: Liste von Fehlern.
 * streng: auch eine Stimme ohne Figur ist ein Fehler. Beim Vertonen nicht: Die Figur kann zu einer anderen Staffel gehören.
 */
export function pruefeKiStimmen(ki, figuren, { streng = true } = {}) {
  const fehler = [];
  if (typeof ki?.modell !== "string" || !ki.modell) fehler.push("stimmen-ki.json: „modell“ fehlt");
  if (typeof ki?.sprache !== "string" || !/^[a-z]{2}$/.test(ki.sprache)) fehler.push("stimmen-ki.json: „sprache“ fehlt (zum Beispiel de)");
  for (const f of figuren) if (typeof ki?.stimmen?.[f] !== "string" || !ki.stimmen[f].trim()) fehler.push(`stimmen-ki.json: keine Stimme für „${f}“`);
  if (streng) for (const f of Object.keys(ki?.stimmen ?? {})) if (!figuren.includes(f)) fehler.push(`stimmen-ki.json: „${f}“ ist keine Figur der Staffel`);
  return fehler;
}

/** Welche Stimmen des Kontos `stimmenIds` durchsucht (GET /v2/voices, Parameter voice_type). */
export const STIMMEN_ART = "non-default";

/** Kennung im Dateinamen (tonName): ändert sich Stimme oder Modell, entstehen neue Dateien. */
export const kiKennung = (voiceId, modell) => `elevenlabs-${modell}-${voiceId}`;

/** Ein Fehler von ElevenLabs: nur Status und Code, nie der Text der Antwort (CLAUDE.md, „Feste Regeln“). */
export class DienstFehler extends Error {
  constructor(status) { super(`ElevenLabs antwortet mit Status ${status}`); this.status = status; }
}

/** Die Antwort von ElevenLabs ist angekommen, lässt sich aber nicht verwenden (Form, Zeitmarken). */
export class AntwortFehler extends Error {}

/** Eine Datei ließ sich nicht schreiben (Platte voll, Ordner gesperrt). Dann hilft kein weiterer Kauf. */
export class DateiFehler extends Error {
  constructor(e) { super(`Datei nicht gespeichert (${e?.code ?? "Fehler"})`); this.code = e?.code; }
}

/** Kurzer Grund eines Fehlers für die Konsole: nur Status oder Art, nie Fließtext des Dienstes und nie ein Pfad. */
export const fehlerGrund = (e) => (e instanceof DienstFehler ? `Status ${e.status}` : e instanceof AntwortFehler ? "Antwort nicht brauchbar" : e instanceof DateiFehler ? e.message : "keine Verbindung");

/** Lässt sich in diesem Ordner schreiben? Vor der ersten bezahlten Anfrage, sonst wäre die Antwort weg. Sonst DateiFehler. */
export function pruefeSchreibbar(ordner) {
  const probe = join(ordner, ".schreibprobe");
  try { mkdirSync(ordner, { recursive: true }); writeFileSync(probe, "x"); rmSync(probe); } catch (e) { throw new DateiFehler(e); }
}

/** Erst unter anderem Namen schreiben: Ein abgebrochener Lauf hinterlässt keine halbe Datei, die als fertig gilt. */
export function schreibeGanz(datei, inhalt) {
  try { writeFileSync(`${datei}.teil`, inhalt); renameSync(`${datei}.teil`, datei); } catch (e) { throw new DateiFehler(e); }
}

/**
 * Sucht die IDs der Stimmen nach ihrem Namen im eigenen Konto (GET /v2/voices, seitenweise).
 * voice_type „non-default“: alle Stimmen des Kontos außer den Standardstimmen von ElevenLabs, also eigene
 * (Klon, Stimmendesign) und aus der Stimmenbibliothek hinzugefügte. Bis 07.12.2026 stand hier „personal“; damit
 * fehlte der Erzähler „Jones“ aus der Bibliothek („Diese Stimmen gibt es im Konto nicht“).
 * Gibt es einen Namen im Konto mehrfach, gilt die Stimme, mit der schon vertont ist (bekannt: IDs); sonst steht der Name
 * in „doppelt“. Früher galt still der erste Treffer: Ändert ElevenLabs die Reihenfolge, wäre alles neu gesprochen worden.
 */
export async function stimmenIds(namen, { schluessel, holen = fetch, bekannt = new Set() }) {
  const gefunden = new Map();
  let token = null;
  for (let seite = 0; seite < 50; seite++) {
    const url = new URL("/v2/voices", API);
    url.searchParams.set("page_size", "100");
    url.searchParams.set("voice_type", STIMMEN_ART);
    if (token) url.searchParams.set("next_page_token", token);
    const antwort = await holen(url, { headers: { "xi-api-key": schluessel } });
    if (!antwort.ok) throw new DienstFehler(antwort.status);
    const daten = await antwort.json();
    for (const v of daten.voices ?? []) gefunden.set(v.name, [...(gefunden.get(v.name) ?? []), v.voice_id]);
    if (!daten.has_more || !daten.next_page_token) break;
    token = daten.next_page_token;
  }
  const ids = {};
  const fehlen = [], doppelt = [];
  for (const name of new Set(namen)) {
    const treffer = gefunden.get(name) ?? [];
    const schon = treffer.filter((id) => bekannt.has(id));
    if (!treffer.length) fehlen.push(name);
    else if (treffer.length === 1) ids[name] = treffer[0];
    else if (schon.length === 1) ids[name] = schon[0];
    else doppelt.push(name);
  }
  return { ids, fehlen, doppelt };
}

/**
 * Die Dialog-Schnittstelle: inputs = [{ text, voice_id }]. Rückgabe: { pcm (16 Bit, mono, ZIEL_RATE), segmente }.
 * segmente = voice_segments der Antwort ({ dialogue_input_index, start_time_seconds, end_time_seconds }).
 */
export function dialog({ schluessel, modell, sprache, holen = fetch }) {
  return async (inputs) => {
    const url = new URL("/v1/text-to-dialogue/with-timestamps", API);
    url.searchParams.set("output_format", `pcm_${ZIEL_RATE}`);
    const antwort = await holen(url, {
      method: "POST",
      headers: { "xi-api-key": schluessel, "content-type": "application/json" },
      body: JSON.stringify({ inputs, model_id: modell, language_code: sprache }),
    });
    if (!antwort.ok) throw new DienstFehler(antwort.status);
    let daten;
    try { daten = await antwort.json(); } catch { throw new AntwortFehler("Antwort ist kein JSON"); } // Status 200: bezahlt
    return ausAntwort(daten);
  };
}

/** Liest eine Antwort des Dialogs: { pcm, segmente, alignment, roh }. */
export function ausAntwort(daten) {
  if (typeof daten?.audio_base64 !== "string" || !Array.isArray(daten.voice_segments)) throw new AntwortFehler("Antwort hat nicht die erwartete Form");
  return { pcm: Buffer.from(daten.audio_base64, "base64"), segmente: daten.voice_segments, alignment: daten.alignment, roh: daten };
}

/**
 * Hebt jede Antwort von ElevenLabs auf (abenteuer/ton-ki-roh/, nie im Repo). Wird neu geschnitten (--neu), kostet das
 * dann nichts: Dieselbe Anfrage (Modell, Sprache, Sätze, Stimmen) kommt aus dem Speicher. Eine Antwort, die sich nicht
 * schneiden lässt (Zeitmarke fehlt), kommt nicht hinein und gilt nicht als da: Sonst bliebe der Abschnitt für immer ein Fehler.
 */
export const ROH_ORDNER = join(HIER, "ton-ki-roh");
const brauchbar = (inputs, r) => {
  if (r.pcm.length < 2) return false;
  if (inputs.length < 2) return true; // ein einzelner Satz wird nicht geschnitten
  try { zeitenDerSaetze(r.segmente, inputs.length, r.alignment); return true; } catch { return false; }
};
export function mitSpeicher(sprich, { ordner = ROH_ORDNER, modell, sprache }) {
  const name = (inputs) => join(ordner, `${createHash("sha256").update(JSON.stringify({ modell, sprache, inputs })).digest("hex").slice(0, 24)}.json`);
  const merke = (inputs, roh) => {
    const datei = name(inputs);
    // Der Speicher ist nur ein Helfer: Geht er nicht, wird die bezahlte Antwort trotzdem geschnitten.
    try { mkdirSync(ordner, { recursive: true }); schreibeGanz(datei, JSON.stringify(roh)); } catch { gespeichert.nichtGemerkt++; }
  };
  // neu: am Speicher vorbei neu sprechen (für eine Antwort, die am Rand abgeschnitten ist).
  const lies = (inputs) => {
    const datei = name(inputs);
    if (!existsSync(datei)) return null;
    try { const r = ausAntwort(JSON.parse(readFileSync(datei, "utf8"))); return brauchbar(inputs, r) ? r : null; } catch { return null; }
  };
  const gespeichert = async (inputs, { neu = false } = {}) => {
    const da = neu ? null : lies(inputs);
    if (da) return { ...da, ausSpeicher: true };
    const r = await sprich(inputs);
    if (brauchbar(inputs, r)) merke(inputs, r.roh);
    return r;
  };
  gespeichert.nichtGemerkt = 0;
  /** Liegt die Antwort auf diese Anfrage schon da (kostet nichts)? */
  gespeichert.hat = (inputs) => lies(inputs) !== null;
  // Ist die neue Antwort nicht besser, kommt die alte wieder in den Speicher.
  gespeichert.merke = merke;
  return gespeichert;
}

/** WAV-Kopf (44 Byte, PCM, mono, 16 Bit) um rohe Abtastwerte. */
export function alsWav(pcm, rate = ZIEL_RATE) {
  const kopf = Buffer.alloc(44);
  kopf.write("RIFF", 0, "latin1");
  kopf.writeUInt32LE(36 + pcm.length, 4);
  kopf.write("WAVEfmt ", 8, "latin1");
  kopf.writeUInt32LE(16, 16);
  kopf.writeUInt16LE(1, 20);
  kopf.writeUInt16LE(1, 22);
  kopf.writeUInt32LE(rate, 24);
  kopf.writeUInt32LE(rate * 2, 28);
  kopf.writeUInt16LE(2, 32);
  kopf.writeUInt16LE(16, 34);
  kopf.write("data", 36, "latin1");
  kopf.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([kopf, pcm]);
}

/** Energie in Fenstern von 10 ms, in dB (für die Suche nach Pausen). */
export const FENSTER = 0.01;
function energie(pcm, rate) {
  const n = Math.floor(pcm.length / 2);
  const f = Math.max(1, Math.round(FENSTER * rate));
  const aus = [];
  for (let i = 0; i + f <= n; i += f) {
    let s = 0;
    for (let j = i; j < i + f; j++) { const x = pcm.readInt16LE(2 * j) / 32768; s += x * x; }
    aus.push(s / f);
  }
  return aus;
}
const db = (p) => 10 * Math.log10(Math.max(p, 1e-12));

/** So kurz kann kein Satz sein, in Sekunden je Zeichen: Ruhig erzählt sind es rund 0,07. */
export const MIN_SEK_JE_ZEICHEN = 0.035;

/** Beginnt oder endet die Antwort mitten in der Sprache? { vorn, hinten } (siehe RAND_DB). */
export function amRand(pcm, rate = ZIEL_RATE) {
  const n = Math.floor(pcm.length / 2);
  const r = Math.min(n, Math.max(1, Math.round(RAND_SEK * rate)));
  if (!n) return { vorn: false, hinten: false };
  const e = energie(pcm, rate);
  const laut = e.length ? Math.max(...e.map(db)) : -120;
  const stueck = (a, b) => { let s = 0; for (let j = a; j < b; j++) { const x = pcm.readInt16LE(2 * j) / 32768; s += x * x; } return db(s / Math.max(1, b - a)); };
  return { vorn: stueck(0, r) > laut - RAND_DB, hinten: stueck(n - r, n) > laut - RAND_DB };
}
const randZahl = (r) => Number(r.vorn) + Number(r.hinten);

/**
 * Ist diese fertige Satz-Datei unsauber geschnitten? Gemessen in Stücken von 50 ms, bezogen auf das lauteste Stück:
 * - "ende": das letzte Stück ist weniger als 35 dB leiser (der Satz hört mitten im Wort auf),
 * - "anfang": dasselbe am Anfang,
 * - "fremd": in den letzten 0,8 s kommt nach mindestens 150 ms Stille (45 dB unter dem Lautesten) wieder Sprache
 *   (höchstens 25 dB darunter): Am Ende hängt der Anfang des nächsten Satzes.
 * - "kurz" (nur mit zeichen, der Länge des Satzes): Die Datei ist viel zu kurz für ihren Text.
 * Gefunden am 07.12.2026 an Tag 3 (Rückmeldung des Betreibers: „der Satz der Glühkasten ist zwischendurch abgehackt“).
 * Rückgabe: Liste der Befunde, leer = sauber. Eine gewollte Pause mitten im Satz („Na? …“) am Anfang zählt nicht.
 */
export function unsauber(wav, rate = ZIEL_RATE, { zeichen = 0 } = {}) {
  const n = Math.floor(Math.min(wav.readUInt32LE(40), wav.length - 44) / 2);
  const kurz = n / rate < zeichen * MIN_SEK_JE_ZEICHEN ? ["kurz"] : [];
  const blk = Math.round(0.05 * rate);
  const env = [];
  for (let i = 0; i + blk <= n; i += blk) {
    let q = 0;
    for (let j = i; j < i + blk; j++) { const x = wav.readInt16LE(44 + 2 * j) / 32768; q += x * x; }
    env.push(db(q / blk));
  }
  if (env.length < 4) return kurz;
  const mx = Math.max(...env);
  const befunde = kurz;
  if (env[0] > mx - 35) befunde.push("anfang");
  if (env[env.length - 1] > mx - 35) befunde.push("ende");
  const s = env.slice(-16);
  for (let i = 0; i + 3 < s.length; i++) {
    if (s.slice(i, i + 3).every((e) => e < mx - 45) && s.slice(i + 3).some((e) => e > mx - 25)) { befunde.push("fremd"); break; }
  }
  return befunde;
}

/**
 * Wo jeder Satz laut ElevenLabs anfängt und aufhört, in Sekunden: [{ von, bis }]. Am genauesten sind die Zeitmarken der
 * einzelnen Buchstaben (alignment); die Stücke der Stimmen (voice_segments) sagen, welche Buchstaben zu welchem Satz
 * gehören. Ohne Buchstaben gelten die Zeiten der Stücke. Fehlt für einen Satz beides, ist das ein Fehler.
 */
export function zeitenDerSaetze(segmente, anzahl, alignment) {
  const von = new Array(anzahl).fill(Infinity);
  const bis = new Array(anzahl).fill(-Infinity);
  const start = alignment?.character_start_times_seconds;
  const ende = alignment?.character_end_times_seconds;
  for (const s of segmente) {
    const i = s.dialogue_input_index;
    if (!Number.isInteger(i) || i < 0 || i >= anzahl) continue;
    const a = s.character_start_index, e = s.character_end_index;
    if (Array.isArray(start) && Array.isArray(ende) && Number.isInteger(a) && Number.isInteger(e) && a >= 0 && e > a && e <= start.length) {
      // Leerzeichen am Rand tragen keine Sprache.
      let x = a, y = e - 1;
      const z = alignment.characters;
      while (Array.isArray(z) && x < y && /\s/.test(z[x] ?? "")) x++;
      while (Array.isArray(z) && y > x && /\s/.test(z[y] ?? "")) y--;
      von[i] = Math.min(von[i], start[x]);
      bis[i] = Math.max(bis[i], ende[y]);
    } else {
      von[i] = Math.min(von[i], s.start_time_seconds);
      bis[i] = Math.max(bis[i], s.end_time_seconds);
    }
  }
  for (let i = 0; i < anzahl; i++) if (!(von[i] < bis[i])) throw new AntwortFehler(`keine Zeitmarke für Satz ${i + 1}`);
  return von.map((v, i) => ({ von: v, bis: bis[i] }));
}

/** So weit um die Zeitmarken herum wird die Pause zwischen zwei Sätzen gesucht, in Sekunden. */
export const SUCHE = 0.5;

/**
 * Schneidet die Antwort eines Dialogs in die einzelnen Sätze: [Buffer mit rohen Abtastwerten] in der Reihenfolge der
 * inputs. Die Zeitmarken von ElevenLabs liegen oft ein paar Zehntelsekunden daneben (gemessen an Tag 1, 06.12.2026).
 * Darum wird zwischen zwei Sätzen in der Nähe der Zeitmarken die leiseste Stelle gesucht (geglättet über 50 ms) und
 * dort geschnitten. Danach bekommt jeder Satz vorn und hinten nur etwas Luft, Stille darüber hinaus fällt weg.
 */
export function schneide(pcm, segmente, anzahl, rate = ZIEL_RATE, { alignment } = {}) {
  // Ein einzelner Satz wird nicht geschnitten und braucht keine Zeitmarken.
  const zeiten = anzahl === 1 ? [] : zeitenDerSaetze(segmente, anzahl, alignment);
  const rand = amRand(pcm, rate);
  const e = energie(pcm, rate);
  const glatt = e.map((_, k) => { let s = 0, m = 0; for (let j = k - 2; j <= k + 2; j++) if (j >= 0 && j < e.length) { s += e[j]; m++; } return s / m; });
  const frames = e.length;
  const zuFrame = (t) => Math.max(0, Math.min(frames, Math.round(t / FENSTER)));
  // Schnitte zwischen Satz i und i+1, in Frames.
  const schnitte = [];
  for (let i = 0; i < anzahl - 1; i++) {
    const a = Math.min(zeiten[i].bis, zeiten[i + 1].von), b = Math.max(zeiten[i].bis, zeiten[i + 1].von);
    const links = Math.max(zuFrame(a - SUCHE), schnitte.at(-1) ?? 0, zuFrame(zeiten[i].von));
    const rechts = Math.max(links, Math.min(zuFrame(b + SUCHE), zuFrame(zeiten[i + 1].bis) - 1, frames - 1));
    const mitte = (a + b) / 2 / FENSTER;
    let leise = Infinity;
    for (let k = links; k <= rechts; k++) leise = Math.min(leise, db(glatt[k] ?? 0));
    // Unter den fast gleich leisen Stellen (3 dB) die, die der Mitte der Zeitmarken am nächsten liegt.
    let best = -1;
    for (let k = links; k <= rechts; k++) if (db(glatt[k] ?? 0) <= leise + 3 && (best < 0 || Math.abs(k - mitte) < Math.abs(best - mitte))) best = k;
    // In der Mitte der leisen Stelle schneiden, nicht an ihrem Rand: Dort klingt der Satz gerade aus.
    best = Math.max(best, links);
    let l = best, r = best;
    while (l > links && db(glatt[l - 1] ?? 0) <= leise + 6) l--;
    while (r < rechts && db(glatt[r + 1] ?? 0) <= leise + 6) r++;
    schnitte.push(Math.round((l + r) / 2));
  }
  const n = Math.floor(pcm.length / 2);
  const f = Math.max(1, Math.round(FENSTER * rate));
  const stuecke = [];
  for (let i = 0; i < anzahl; i++) {
    const a = i === 0 ? 0 : schnitte[i - 1];
    const b = i === anzahl - 1 ? frames : schnitte[i];
    // Sprache im Stück: was weniger als 35 dB unter seinem Lautesten liegt.
    let laut = -Infinity;
    for (let k = a; k < b; k++) laut = Math.max(laut, db(glatt[k] ?? 0));
    let x = a, y = b - 1;
    while (x < y && db(glatt[x]) < laut - 35) x++;
    while (y > x && db(glatt[y]) < laut - 35) y--;
    const wunsch0 = Math.round((x * FENSTER - LUFT_VORN) * rate);
    const wunsch1 = Math.round(((y + 1) * FENSTER + LUFT_HINTEN) * rate);
    const s0 = Math.max(a * f, wunsch0);
    const s1 = Math.min(i === anzahl - 1 ? n : b * f, wunsch1, n);
    // Am Anfang und am Ende der Antwort fehlt die Luft, wenn die Sprache gleich beginnt oder bis zum Schluss geht:
    // Dort kommt Stille dazu, damit der Satz nicht ohne Atem an den nächsten Abschnitt stößt. Zwischen zwei Sätzen
    // bleibt die Pause, wie ElevenLabs sie gesprochen hat.
    const vorStille = i === 0 ? Math.max(0, -wunsch0) : 0;
    const nachStille = i === anzahl - 1 ? Math.max(0, wunsch1 - n) : 0;
    const teil = Buffer.from(pcm.subarray(s0 * 2, Math.max(s0 + 1, s1) * 2));
    blende(teil, rate, { vorn: i === 0 && rand.vorn ? BLENDE_RAND : BLENDE, hinten: i === anzahl - 1 && rand.hinten ? BLENDE_RAND : BLENDE });
    stuecke.push(vorStille || nachStille ? Buffer.concat([Buffer.alloc(vorStille * 2), teil, Buffer.alloc(nachStille * 2)]) : teil);
  }
  return stuecke;
}

/** Blendet am Anfang und am Ende weich ein und aus (gegen Knacken am Schnitt); Längen in Sekunden. */
function blende(teil, rate, { vorn = BLENDE, hinten = BLENDE } = {}) {
  const n = Math.floor(teil.length / 2);
  const bv = Math.min(Math.round(vorn * rate), Math.floor(n / 2));
  const bh = Math.min(Math.round(hinten * rate), Math.floor(n / 2));
  for (let j = 0; j < bv; j++) teil.writeInt16LE(Math.round(teil.readInt16LE(2 * j) * (j / bv)), 2 * j);
  for (let j = 0; j < bh; j++) { const k = n - 1 - j; teil.writeInt16LE(Math.round(teil.readInt16LE(2 * k) * (j / bh)), 2 * k); }
}

/**
 * Teilt die Sätze in Abschnitte für je eine Anfrage: in der Reihenfolge der Geschichte, ein Abschnitt bleibt in einer
 * Stelle (Knoten), höchstens MAX_ZEICHEN Zeichen und MAX_STIMMEN Stimmen. eintraege = [{ text, stimme, knoten? }].
 */
export function abschnitte(eintraege, { maxZeichen = MAX_ZEICHEN, maxStimmen = MAX_STIMMEN } = {}) {
  const aus = [];
  let jetzt = null;
  for (const e of eintraege) {
    const ort = `${e.tag ?? ""}/${e.knoten ?? ""}`;
    const passt = jetzt && jetzt.ort === ort && jetzt.zeichen + e.text.length <= maxZeichen
      && (jetzt.stimmen.has(e.stimme) || jetzt.stimmen.size < maxStimmen);
    if (!passt) { jetzt = { ort, zeichen: 0, stimmen: new Set(), saetze: [] }; aus.push(jetzt); }
    jetzt.saetze.push(e);
    jetzt.zeichen += e.text.length;
    jetzt.stimmen.add(e.stimme);
  }
  return aus.map((a) => a.saetze);
}

/**
 * Welche Sätze eines Abschnitts gesendet werden, wenn nur ein Teil fehlt: jeder fehlende Satz mit einem Nachbarn davor
 * und danach (Zusammenhang), in zusammenhängenden Stücken. fehlt(satz) sagt, ob ein Satz fehlt. Rückgabe: [[Satz, …], …].
 */
export function nurFehlende(abschnitt, fehlt) {
  const nimm = abschnitt.map((_, i) => [i - 1, i, i + 1].some((j) => abschnitt[j] !== undefined && fehlt(abschnitt[j])));
  const aus = [];
  abschnitt.forEach((s, i) => {
    if (!nimm[i]) return;
    if (i > 0 && nimm[i - 1]) aus.at(-1).push(s); else aus.push([s]);
  });
  return aus;
}

/** Die Dateinamen der Sätze, die ElevenLabs zuletzt mitten im Wort beendet hat (ABGESCHNITTEN_DATEI). */
export function abgeschnittene(ordner = TON_ORDNER) {
  try { const l = JSON.parse(readFileSync(join(ordner, ABGESCHNITTEN_DATEI), "utf8")); return new Set(Array.isArray(l) ? l : []); } catch { return new Set(); }
}
function merkeAbgeschnittene(ordner, { dazu, weg }) {
  const alt = abgeschnittene(ordner);
  const neu = new Set([...alt].filter((n) => !weg.includes(n)));
  for (const n of dazu) neu.add(n);
  if (neu.size === alt.size && [...neu].every((n) => alt.has(n))) return;
  schreibeGanz(join(ordner, ABGESCHNITTEN_DATEI), `${JSON.stringify([...neu].sort(), null, 2)}\n`);
}

/**
 * Erzeugt fehlende Tondateien.
 * - liste: Sätze in der Reihenfolge der Geschichte [{ stimme, text, tag?, knoten? }] (aufnahmeListe), für den Zusammenhang
 * - stuecke: alles, was gebraucht wird [{ stimme, text }] (alleTeile); was nicht in "liste" steht, kommt am Ende dazu
 * - kennungen: Figur → Kennung im Dateinamen; ids: Figur → voice_id. Eine Figur ohne Eintrag spricht wie der Erzähler.
 * - sprich(inputs) → { pcm, segmente } (dialog oben)
 * - ersetzen: auch vorhandene Dateien neu schneiden und überschreiben (mit mitSpeicher ohne neue Kosten, wenn die Antwort
 *   aufgehoben ist)
 * - frisch: am Speicher vorbei neu sprechen (für --einzeln: Die aufgehobene Antwort ist ja die unsaubere)
 * - nochmal: Beginnt oder endet eine Antwort mitten in der Sprache (amRand) und gehört der Rand zu einem Satz, der
 *   geschrieben wird, wird sie einmal neu gesprochen (sprich(inputs, { neu: true })); genommen wird die Antwort mit
 *   weniger abgeschnittenen Rändern. Scheitert der zweite Versuch oder ist er unbrauchbar, gilt der erste: Er ist
 *   bezahlt. Eine Antwort aus dem Speicher wird nie noch einmal gekauft (sie hatte ihren zweiten Versuch schon):
 *   Ihr abgeschnittener Satz steht danach für --einzeln bereit, das kostet nur diesen Satz.
 * - hoechstens: so viele Zeichen gehen höchstens an ElevenLabs; davor hört der Lauf auf ("naechster": so viele
 *   Zeichen braucht der Abschnitt, vor dem er aufgehört hat).
 * Rückgabe: { gesamt, vorhanden, erzeugt, fehler, zeichen, zeichenFehlend, nochmal, rand, gruende, abgebrochen, naechster }.
 * "nochmal": so viele Anfragen wurden neu gesprochen; "rand": so viele sind danach noch am Rand abgeschnitten (ihre Sätze
 * stehen in ABGESCHNITTEN_DATEI). "zeichen" sind die Zeichen, die an ElevenLabs gehen (oder gingen); Antworten aus dem
 * Speicher zählen nicht. "zeichenFehlend": so lang sind die fehlenden Sätze allein. "abgebrochen": null oder der Grund
 * („Status 402“, „Grenze“, „zu viele Fehler“, „Datei nicht gespeichert (…)“). Sonst hält ein Fehler in einem Abschnitt die anderen nicht auf; ohne
 * "ersetzen" bleiben vorhandene Dateien unberührt.
 */
export async function vertoneKi({ liste, stuecke, kennungen, ids, sprich, ordner = TON_ORDNER, nurZaehlen = false, ersetzen = false, frisch = false, nochmal = true, hoechstens = Infinity, melde = () => undefined }) {
  mkdirSync(ordner, { recursive: true });
  const figur = (stimme) => (kennungen[stimme] ? stimme : ERZAEHLER);
  const datei = (s) => join(ordner, tonName(s.text, kennungen[figur(s.stimme)]));
  const gebraucht = new Map();
  for (const s of stuecke) gebraucht.set(datei(s), { ...s, stimme: figur(s.stimme) });
  // Reihenfolge der Geschichte, dann der Rest. Jede Datei kommt einmal vor.
  const reihe = [];
  const drin = new Set();
  for (const s of [...liste, ...stuecke]) {
    const d = datei(s);
    if (!gebraucht.has(d) || drin.has(d)) continue;
    drin.add(d);
    reihe.push({ ...s, stimme: figur(s.stimme), datei: d });
  }
  const ergebnis = { gesamt: gebraucht.size, vorhanden: 0, erzeugt: 0, fehler: 0, zeichen: 0, zeichenFehlend: 0, nochmal: 0, rand: 0, gruende: {}, abgebrochen: null, naechster: 0 };
  const alsInputs = (saetze) => saetze.map((s) => ({ text: s.text, voice_id: ids[s.stimme] }));
  const laenge = (saetze) => saetze.reduce((z, s) => z + s.text.length, 0);
  const umsonst = (saetze) => !frisch && (sprich?.hat?.(alsInputs(saetze)) ?? false);
  // Jede Antwort mit Status 200 ist bezahlt und zählt, auch wenn sie sich nicht verwenden lässt.
  const sende = async (saetze, inputs, optionen) => {
    try {
      const a = await sprich(inputs, optionen);
      if (!a.ausSpeicher) ergebnis.zeichen += laenge(saetze);
      return a;
    } catch (e) {
      if (e instanceof AntwortFehler) ergebnis.zeichen += laenge(saetze);
      throw e;
    }
  };
  const teile = abschnitte(reihe);
  let hintereinander = 0;
  let i = 0;
  for (const abschnitt of teile) {
    i++;
    const fehlen = new Set(abschnitt.filter((s) => ersetzen || !existsSync(s.datei)));
    ergebnis.vorhanden += abschnitt.length - fehlen.size;
    if (!fehlen.size || ergebnis.abgebrochen) continue;
    ergebnis.zeichenFehlend += laenge([...fehlen]);
    // Liegt die Antwort auf den ganzen Abschnitt noch im Speicher, wird daraus geschnitten: Das kostet nichts.
    const anfragen = umsonst(abschnitt) ? [abschnitt] : nurFehlende(abschnitt, (s) => fehlen.has(s));
    for (const saetze of anfragen) {
      const zeichen = laenge(saetze);
      const kostet = umsonst(saetze) ? 0 : zeichen;
      if (nurZaehlen) { ergebnis.zeichen += kostet; continue; }
      if (ergebnis.zeichen + kostet > hoechstens) { ergebnis.abgebrochen = "Grenze"; ergebnis.naechster = kostet; break; }
      const schreibe = saetze.filter((s) => fehlen.has(s));
      const scheitert = (e) => {
        const grund = fehlerGrund(e); // kein Text und keine Meldung des Dienstes in die Konsole
        ergebnis.gruende[grund] = (ergebnis.gruende[grund] ?? 0) + 1;
        if ((e instanceof DienstFehler && ABBRECHEN_BEI.has(e.status)) || e instanceof DateiFehler) ergebnis.abgebrochen = grund;
        else if (++hintereinander >= FEHLER_HINTEREINANDER) ergebnis.abgebrochen = "zu viele Fehler";
      };
      try {
        const inputs = alsInputs(saetze);
        // Ein abgeschnittener Rand zählt nur, wenn sein Satz geschrieben wird; ein Nachbar ist nur für den Zusammenhang da.
        const randVon = (a) => { const r = amRand(a.pcm); return { vorn: r.vorn && fehlen.has(saetze[0]), hinten: r.hinten && fehlen.has(saetze.at(-1)) }; };
        let antwort = await (frisch ? sende(saetze, inputs, { neu: true }) : sende(saetze, inputs));
        if (antwort.pcm.length < 2) throw new AntwortFehler("Antwort ohne Ton");
        let rand = randVon(antwort);
        if (randZahl(rand) && nochmal && !antwort.ausSpeicher && ergebnis.zeichen + zeichen <= hoechstens) {
          ergebnis.nochmal++;
          try {
            const zweite = await sende(saetze, inputs, { neu: true });
            if (!brauchbar(inputs, zweite)) throw new AntwortFehler("zweite Antwort nicht brauchbar");
            const rand2 = randVon(zweite);
            if (randZahl(rand2) <= randZahl(rand)) { antwort = zweite; rand = rand2; } else if (antwort.roh) sprich.merke?.(inputs, antwort.roh);
          } catch (e) { scheitert(e); }
        }
        const { pcm, segmente, alignment } = antwort;
        const roh = schneide(pcm, segmente, saetze.length, ZIEL_RATE, { alignment });
        saetze.forEach((s, j) => {
          if (!fehlen.has(s)) return;
          schreibeGanz(s.datei, angleichen(alsWav(roh[j])));
          ergebnis.erzeugt++;
        });
        const dazu = [...(rand.vorn ? [saetze[0]] : []), ...(rand.hinten ? [saetze.at(-1)] : [])].map((s) => basename(s.datei));
        if (dazu.length) ergebnis.rand++;
        merkeAbgeschnittene(ordner, { dazu, weg: schreibe.map((s) => basename(s.datei)) });
        if (!ergebnis.abgebrochen) hintereinander = 0;
      } catch (e) {
        ergebnis.fehler += schreibe.length;
        scheitert(e);
      }
      if (ergebnis.abgebrochen) break;
    }
    melde(`Abschnitt ${i} von ${teile.length}`);
  }
  return ergebnis;
}

/** Was der Betreiber tun kann, wenn der Lauf abgebrochen ist. */
export function abbruchHilfe(grund, { zeichen = 0, naechster = 0 } = {}) {
  if (grund === "Grenze") return zeichen > 0 ? "Die Grenze aus --hoechstens ist erreicht. Derselbe Befehl macht dort weiter." : `Die Grenze aus --hoechstens ist zu klein: Der nächste Abschnitt braucht ${naechster} Zeichen (Sätze werden zusammen gesprochen, damit sie zusammen klingen).`;
  if (grund?.startsWith("Datei nicht gespeichert")) return "Der Ton lässt sich nicht speichern. Ist die Platte voll oder eine Tondatei gerade offen? Danach macht derselbe Befehl dort weiter.";
  if (grund === "Status 401" || grund === "Status 402") return "Das Guthaben ist wohl leer (oder der Schlüssel falsch). Was fertig ist, bleibt; derselbe Befehl macht später dort weiter.";
  if (grund === "Status 403") return "Der Schlüssel darf das nicht. Auf elevenlabs.io unter Developers, API Keys „Text to Speech“ und „Voices“ (lesen) erlauben.";
  if (grund === "zu viele Fehler") return `${FEHLER_HINTEREINANDER} Fehler hintereinander. Ist das Netz da? Derselbe Befehl macht dort weiter.`;
  return "";
}

const zahl = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const NOCH_EIN_VERSUCH = "Schneidet ElevenLabs einen Rand ab, spricht das Werkzeug diesen Abschnitt einmal neu. Das kommt dazu (höchstens noch einmal so viel; --hoechstens begrenzt beides).";
const HILFE = "Aufruf: node abenteuer/vertonen-ki.mjs --staffel <n> [--tag <n> | --feste | --einzeln] [--liste] [--hoechstens <Zeichen>] [--neu] [--mit-entwuerfen] [--neue-stimmen]";

/**
 * Der Befehl. Rückgabe: 0 in Ordnung, 1 nicht. Für Tests lassen sich Umgebung, Netz (holen), Ordner und Ausgabe ersetzen.
 */
export async function haupt(argv, { umgebung = process.env, holen = fetch, ordner = TON_ORDNER, rohOrdner = ROH_ORDNER, sag = (z) => console.log(z), warne = (z) => console.error(z), melde = (z) => process.stdout.write(`\r${z}   `) } = {}) {
  let sch, tag, hoechstens, geladen;
  try {
    sch = leseSchalter(argv, { mitWert: ["staffel", "tag", "hoechstens"], ohneWert: ["feste", "liste", "einzeln", "neu", "mit-entwuerfen", "neue-stimmen"], umgebung, skript: "abenteuer/vertonen-ki.mjs" });
    tag = ganzeZahl(sch.werte.tag, "tag");
    hoechstens = ganzeZahl(sch.werte.hoechstens, "hoechstens");
    if (["tag", "feste", "einzeln"].filter((n) => sch.an.has(n)).length > 1 && !(sch.an.has("tag") && sch.an.has("einzeln") && !sch.an.has("feste"))) throw new SchalterFehler("--feste geht nicht zusammen mit --tag oder --einzeln.");
    if (sch.an.has("einzeln") && sch.an.has("neu")) throw new SchalterFehler("--einzeln und --neu gehen nicht zusammen: --einzeln spricht schon neu.");
    const mitFolgen = staffeln().filter((n) => (ladeStaffel(staffelOrte(n).staffel).folgen ?? []).length > 0);
    if (!sch.an.has("staffel") && !sch.an.has("feste") && mitFolgen.length > 1) throw new SchalterFehler(`Welche Staffel? Folgen gibt es in Staffel ${mitFolgen.join(", ")}. Zum Beispiel: --staffel ${mitFolgen[0]}`);
    geladen = ladeStaffelAus(sch.argv);
    if (tag > (geladen.staffel.folgen ?? []).length) throw new SchalterFehler(`Staffel ${geladen.orte.nummer} hat noch keinen Tag ${tag}.`);
  } catch (e) {
    warne(e instanceof SchalterFehler ? `${e.message}\n${HILFE}\nNichts erzeugt.` : e.message);
    return 1;
  }
  const { staffel, folgen: alle, fehler, orte } = geladen;
  if (fehler.length) { warne(fehler.join("\n")); return 1; }
  // Die Karte nimmt ohne Angabe Staffel 1 (karte.mjs); eine spätere Staffel kommt mit allen davor auf die Karte.
  const aufDieKarte = `npm run abenteuer:karte${orte.nummer > 1 ? ` -- --bis-staffel ${orte.nummer}` : ""}`;
  const folgenFuer = fuerKarte(staffel, alle, { mitEntwuerfen: sch.an.has("mit-entwuerfen") });
  const nurFeste = sch.an.has("feste");
  const folgen = nurFeste ? [] : tag ? folgenFuer.filter((f) => f.id === staffel.folgen[tag - 1]) : folgenFuer;
  if (!folgen.length && !nurFeste) {
    warne(tag ? `Tag ${tag} ist nicht freigegeben oder fehlt. Für Tests durch Erwachsene: --mit-entwuerfen` : "Keine Folge ist freigegeben. Für Tests durch Erwachsene: --mit-entwuerfen");
    return 1;
  }
  const ki = ladeKiStimmen();
  const figuren = [ERZAEHLER, ...Object.keys(staffel.figuren ?? {})];
  const falsch = pruefeKiStimmen(ki, figuren, { streng: false });
  if (falsch.length) { warne(`${falsch.join("\n")}\nNichts erzeugt.`); return 1; }
  const schluessel = umgebung.ELEVENLABS_API_KEY?.trim();
  if (!schluessel) {
    warne("ELEVENLABS_API_KEY fehlt. In PowerShell einmalig: setx ELEVENLABS_API_KEY \"<Schlüssel>\" und ein neues Fenster öffnen. Den Schlüssel nie in den Chat oder ins Repo schreiben. Nichts erzeugt.");
    return 1;
  }
  // Mit welcher Stimme bisher vertont wurde (spielen.mjs --ton und karte.mjs lesen dieselbe Datei).
  const stimmenDatei = join(ordner, "stimmen.json");
  let bisher = {};
  try { bisher = JSON.parse(readFileSync(stimmenDatei, "utf8")); } catch { /* noch nie vertont */ }
  const bekannt = new Set(Object.values(bisher).map((k) => String(k).split(`elevenlabs-${ki.modell}-`)[1]).filter(Boolean));
  let ids;
  try {
    const r = await stimmenIds(figuren.map((f) => ki.stimmen[f]), { schluessel, holen, bekannt });
    if (r.fehlen.length) { warne(`Diese Stimmen gibt es im Konto nicht: ${r.fehlen.join(", ")}. Nichts erzeugt.`); return 1; }
    if (r.doppelt.length) { warne(`Diese Namen gibt es im Konto mehrfach, die richtige Stimme ist nicht klar: ${r.doppelt.join(", ")}. Bei ElevenLabs die überzählige umbenennen. Nichts erzeugt.`); return 1; }
    ids = Object.fromEntries(figuren.map((f) => [f, r.ids[ki.stimmen[f]]]));
  } catch (e) {
    warne(`Stimmen nicht abrufbar (${fehlerGrund(e)}). Nichts erzeugt.`);
    return 1;
  }
  const kennungen = Object.fromEntries(figuren.map((f) => [f, kiKennung(ids[f], ki.modell)]));
  const andere = figuren.filter((f) => String(bisher[f] ?? "").startsWith("elevenlabs-") && bisher[f] !== kennungen[f]);
  if (andere.length && !sch.an.has("neue-stimmen")) {
    warne(`Stimme oder Modell ist anders als beim letzten Vertonen: ${andere.join(", ")}. Dann gilt jeder ihrer Sätze als neu und kostet noch einmal. Ist das gewollt, denselben Befehl mit --neue-stimmen. Nichts erzeugt.`);
    return 1;
  }
  const nurZaehlen = sch.an.has("liste");
  const ersetzen = sch.an.has("neu");
  const liste = nurFeste ? [] : aufnahmeListe(staffel, folgen, { tag });
  let stuecke = alleTeile(folgen, tag || nurFeste ? {} : staffel);
  // --tag mit --neu: Die festen Sätze gehören zu keinem Tag und bleiben, wie sie sind.
  if (tag && ersetzen) { const fest = new Set(FESTE_SAETZE); stuecke = stuecke.filter((s) => !fest.has(s.text)); }
  const sprich = mitSpeicher(dialog({ schluessel, modell: ki.modell, sprache: ki.sprache, holen }), { ordner: rohOrdner, modell: ki.modell, sprache: ki.sprache });
  const umfang = nurFeste ? "Feste Sätze" : `Staffel ${orte.nummer}, ${tag ? `Tag ${tag}` : `${folgen.length} ${folgen.length === 1 ? "Tag" : "Tage"}`}`;
  const start = Date.now();
  const dauer = () => `${Math.round((Date.now() - start) / 1000)} s`;
  const gruende = (g) => Object.entries(g).map(([k, z]) => `${k} (${z}×)`).join(", ");

  // Lässt sich der Ton gar nicht speichern, wird auch nichts gekauft.
  if (!nurZaehlen) try { pruefeSchreibbar(ordner); } catch (e) { warne(`${e.message}. Nichts erzeugt.`); return 1; }

  if (sch.an.has("einzeln")) {
    // Je unsauber geschnittenen Satz eine eigene Anfrage: Ein Abschnitt aus einem Satz muss nicht geschnitten werden.
    const figur = (st) => (kennungen[st] ? st : ERZAEHLER);
    const tonDatei = (s) => tonName(s.text, kennungen[figur(s.stimme)]);
    const istUnsauber = (s) => {
      const d = join(ordner, tonDatei(s));
      return existsSync(d) && (abgeschnittene(ordner).has(tonDatei(s)) || unsauber(readFileSync(d), ZIEL_RATE, { zeichen: s.text.length }).length > 0);
    };
    const unsaubere = stuecke.filter(istUnsauber);
    const summe = { erzeugt: 0, zeichen: 0, fehler: 0 };
    const alleGruende = {};
    let abgebrochen = null, naechster = 0;
    for (const s of unsaubere) {
      const r = await vertoneKi({ liste: [s], stuecke: [s], kennungen, ids, nurZaehlen, ersetzen: true, frisch: true, sprich, ordner, hoechstens: (hoechstens ?? Infinity) - summe.zeichen });
      for (const k of Object.keys(summe)) summe[k] += r[k];
      for (const [k, z] of Object.entries(r.gruende)) alleGruende[k] = (alleGruende[k] ?? 0) + z;
      abgebrochen = r.abgebrochen;
      naechster = r.naechster;
      if (abgebrochen) break;
    }
    const nochUnsauber = unsaubere.filter(istUnsauber).length;
    sag(`${umfang}: unsauber geschnitten ${unsaubere.length} Sätze · ${nurZaehlen ? "würde einzeln sprechen" : `einzeln neu gesprochen: ${summe.erzeugt}`} · ${nurZaehlen ? "würde senden" : "gesendet"}: ${zahl(summe.zeichen)} Zeichen${nurZaehlen ? "" : ` · danach noch unsauber: ${nochUnsauber}`}${summe.fehler ? ` · ${summe.fehler} mit Fehler: ${gruende(alleGruende)}` : ""}`);
    if (nurZaehlen && summe.zeichen) sag(NOCH_EIN_VERSUCH);
    if (abgebrochen) warne(`Abgebrochen. ${abbruchHilfe(abgebrochen, { zeichen: summe.zeichen, naechster })}`);
    else if (!nurZaehlen) sag(`Auf die Karte: ${aufDieKarte}`);
    return summe.fehler || abgebrochen ? 1 : 0;
  }

  const auftrag = { liste, stuecke, kennungen, ids, ersetzen, sprich, ordner };
  const vorher = await vertoneKi({ ...auftrag, nurZaehlen: true });
  if (nurZaehlen) {
    sag(`${umfang}: ${zahl(vorher.gesamt)} Sätze · ${ersetzen ? "würde alle neu schneiden" : `schon da: ${zahl(vorher.vorhanden)} · fehlen: ${zahl(vorher.gesamt - vorher.vorhanden)}`}`);
    sag(`Würde senden: ${zahl(vorher.zeichen)} Zeichen (rund so viele Credits; die Sätze selbst: ${zahl(vorher.zeichenFehlend)}, der Rest sind Nachbarsätze für den Zusammenhang)`);
    if (vorher.zeichen) sag(NOCH_EIN_VERSUCH);
    return 0;
  }
  if (!tag && !nurFeste && hoechstens === undefined && vorher.zeichen > OHNE_GRENZE) {
    warne(`${umfang}: Das sind ${zahl(vorher.zeichen)} Zeichen (rund so viele Credits). So viel sendet das Werkzeug nur, wenn der Umfang dasteht: --tag <n> für einen Tag oder --hoechstens ${vorher.zeichen} für alles. Nichts erzeugt.`);
    return 1;
  }
  sag(`${umfang}: sendet rund ${zahl(Math.min(vorher.zeichen, hoechstens ?? Infinity))} Zeichen.`);
  const e = await vertoneKi({ ...auftrag, hoechstens, melde });
  // Erst eintragen, wenn es zu diesen Stimmen auch Dateien gibt. Figuren anderer Staffeln bleiben stehen.
  if (e.erzeugt + e.vorhanden > 0) schreibeGanz(stimmenDatei, `${JSON.stringify({ ...bisher, ...kennungen }, null, 2)}\n`);
  const fehlt = e.gesamt - e.vorhanden - e.erzeugt;
  sag(`\rSätze: ${zahl(e.gesamt)} · schon da: ${zahl(e.vorhanden)} · neu erzeugt: ${zahl(e.erzeugt)} · fehlen: ${zahl(fehlt)}${e.fehler ? ` (${e.fehler} mit Fehler: ${gruende(e.gruende)})` : ""} · gesendet: ${zahl(e.zeichen)} Zeichen (rund so viele Credits) · ${dauer()}`);
  if (e.nochmal || e.rand) sag(`Am Rand abgeschnitten: ${e.nochmal} Anfrage(n) neu gesprochen${e.rand ? ` · noch abgeschnitten: ${e.rand} (später noch einmal mit --einzeln)` : ""}`);
  if (sprich.nichtGemerkt) warne(`${sprich.nichtGemerkt} Antwort(en) ließen sich nicht aufheben (${basename(rohOrdner)}/): Die Sätze sind da, neu schneiden mit --neu würde sie noch einmal kosten.`);
  if (e.abgebrochen) warne(`Abgebrochen. ${abbruchHilfe(e.abgebrochen, e)}`);
  else if (!nurFeste) sag(`Anhören: node abenteuer/spielen.mjs --staffel ${orte.nummer} --ton${tag ? ` --tag ${tag}` : ""}. Auf die Karte: ${aufDieKarte}`);
  return e.fehler || e.abgebrochen ? 1 : 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exitCode = await haupt(process.argv.slice(2));
