// Vertont die Abenteuer-Folgen mit der KI-Stimme von ElevenLabs (docs/Stimme.md, Nachtrag 06.12.2026).
// Aufruf im Repo-Ordner:  npm run abenteuer:vertonen-ki [-- --tag 1] [--liste] [--mit-entwuerfen]
//   --tag <n>          nur die Sätze dieses Tages (ohne die festen Sätze)
//   --liste            nichts erzeugen, nur zeigen, wie viele Dateien fehlen und wie viele Zeichen das kostet
//   --mit-entwuerfen   auch Folgen, die noch nicht freigegeben sind (zum Probehören für Erwachsene)
//   --staffel <n>      diese Staffel (ohne: die höchste Staffel, in der schon eine Folge steht; ladeStaffelAus in folge.mjs)
//   --einzeln          nur Sätze, deren Datei unsauber geschnitten ist (unsauber unten: Anfang oder Ende abgeschnitten,
//                      oder am Ende hängt schon der nächste Satz), je einzeln neu sprechen. Dann muss nichts geschnitten
//                      werden. Kostet nur die Zeichen dieser Sätze. Mit --liste: nur zählen.
//   --neu              auch Vorhandenes neu schneiden und überschreiben. Achtung (07.12.2026): Mit --tag werden die
//                      Abschnitte anders zusammengestellt als ohne; dann passen gespeicherte Antworten nicht, und fast
//                      alles wird neu gesprochen (Tag 3: 17.345 Zeichen statt geschätzt 3.600). Aufgehobene Antworten (abenteuer/ton-ki-roh/)
//                      kosten dabei nichts; was vor dem 07.12.2026 vertont wurde, wird noch einmal gesprochen.
// Beginnt oder endet die Antwort eines Abschnitts mitten in der Sprache (gemessen an Tag 1, 06.12.2026: ElevenLabs
// hört manchmal mitten im letzten Wort auf), wird der Abschnitt einmal neu gesprochen, auch wenn die Antwort aus dem
// Speicher kommt. Das kostet nur die Zeichen dieses Abschnitts. Die letzte Zeile nennt, wie oft das nötig war.
// Braucht den Schlüssel von ElevenLabs in der Umgebungsvariablen ELEVENLABS_API_KEY. Der Schlüssel steht nie im Repo,
// nie in einer Datei dieses Werkzeugs und nie in der Konsole.
// Welche Figur welche Stimme hat, steht in abenteuer/stimmen-ki.json (Namen der Stimmen im Konto, keine Geheimnisse).
// Vertont wird Abschnitt für Abschnitt mit der Dialog-Schnittstelle (wie der Editor mit mehreren Sprechern), damit die
// Sätze im Zusammenhang klingen. Danach wird jeder Abschnitt an den Zeitmarken in einzelne Sätze geschnitten.
// Die Dateien liegen in abenteuer/ton/ (nie im Repo), mit denselben Namen, die spielen.mjs und karte.mjs erwarten.
// Was schon da ist, wird nicht neu erzeugt und nicht überschrieben. Die Konsole zeigt nur Zahlen, keine Texte.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ERZAEHLER, ladeStaffelAus } from "./folge.mjs";
import { alleTeile, tonName, TON_ORDNER, ZIEL_RATE } from "./ton.mjs";
import { aufnahmeListe, angleichen } from "./aufnehmen.mjs";
import { fuerKarte } from "./karte.mjs";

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

export const ladeKiStimmen = (datei = KI_DATEI) => JSON.parse(readFileSync(datei, "utf8"));

/** Prüft die Zuordnung: jede Figur eine Stimme, Modell und Sprache gesetzt. Rückgabe: Liste von Fehlern. */
export function pruefeKiStimmen(ki, figuren) {
  const fehler = [];
  if (typeof ki?.modell !== "string" || !ki.modell) fehler.push("stimmen-ki.json: „modell“ fehlt");
  if (typeof ki?.sprache !== "string" || !/^[a-z]{2}$/.test(ki.sprache)) fehler.push("stimmen-ki.json: „sprache“ fehlt (zum Beispiel de)");
  for (const f of figuren) if (typeof ki?.stimmen?.[f] !== "string" || !ki.stimmen[f].trim()) fehler.push(`stimmen-ki.json: keine Stimme für „${f}“`);
  for (const f of Object.keys(ki?.stimmen ?? {})) if (!figuren.includes(f)) fehler.push(`stimmen-ki.json: „${f}“ ist keine Figur der Staffel`);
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

/**
 * Sucht die IDs der Stimmen nach ihrem Namen im eigenen Konto (GET /v2/voices, seitenweise).
 * voice_type „non-default“: alle Stimmen des Kontos außer den Standardstimmen von ElevenLabs, also eigene
 * (Klon, Stimmendesign) und aus der Stimmenbibliothek hinzugefügte. Bis 07.12.2026 stand hier „personal“; damit
 * fehlte der Erzähler „Jones“ aus der Bibliothek („Diese Stimmen gibt es im Konto nicht“).
 */
export async function stimmenIds(namen, { schluessel, holen = fetch }) {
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
    for (const v of daten.voices ?? []) if (!gefunden.has(v.name)) gefunden.set(v.name, v.voice_id);
    if (!daten.has_more || !daten.next_page_token) break;
    token = daten.next_page_token;
  }
  const ids = {};
  const fehlen = [];
  for (const name of new Set(namen)) {
    if (gefunden.has(name)) ids[name] = gefunden.get(name); else fehlen.push(name);
  }
  return { ids, fehlen };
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
    return ausAntwort(await antwort.json());
  };
}

/** Liest eine Antwort des Dialogs: { pcm, segmente, alignment, roh }. */
export function ausAntwort(daten) {
  if (typeof daten?.audio_base64 !== "string" || !Array.isArray(daten.voice_segments)) throw new Error("Antwort hat nicht die erwartete Form");
  return { pcm: Buffer.from(daten.audio_base64, "base64"), segmente: daten.voice_segments, alignment: daten.alignment, roh: daten };
}

/**
 * Hebt jede Antwort von ElevenLabs auf (abenteuer/ton-ki-roh/, nie im Repo). Wird neu geschnitten (--neu), kostet das
 * dann nichts: Dieselbe Anfrage (Modell, Sprache, Sätze, Stimmen) kommt aus dem Speicher.
 */
export const ROH_ORDNER = join(HIER, "ton-ki-roh");
export function mitSpeicher(sprich, { ordner = ROH_ORDNER, modell, sprache }) {
  const name = (inputs) => join(ordner, `${createHash("sha256").update(JSON.stringify({ modell, sprache, inputs })).digest("hex").slice(0, 24)}.json`);
  const merke = (inputs, roh) => {
    const datei = name(inputs);
    mkdirSync(ordner, { recursive: true });
    writeFileSync(`${datei}.teil`, JSON.stringify(roh));
    renameSync(`${datei}.teil`, datei);
  };
  // neu: am Speicher vorbei neu sprechen (für eine Antwort, die am Rand abgeschnitten ist).
  const gespeichert = async (inputs, { neu = false } = {}) => {
    const datei = name(inputs);
    if (!neu && existsSync(datei)) return { ...ausAntwort(JSON.parse(readFileSync(datei, "utf8"))), ausSpeicher: true };
    const r = await sprich(inputs);
    merke(inputs, r.roh);
    return r;
  };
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
 * Gefunden am 07.12.2026 an Tag 3 (Rückmeldung des Betreibers: „der Satz der Glühkasten ist zwischendurch abgehackt“).
 * Rückgabe: Liste der Befunde, leer = sauber. Eine gewollte Pause mitten im Satz („Na? …“) am Anfang zählt nicht.
 */
export function unsauber(wav, rate = ZIEL_RATE) {
  const n = Math.floor(Math.min(wav.readUInt32LE(40), wav.length - 44) / 2);
  const blk = Math.round(0.05 * rate);
  const env = [];
  for (let i = 0; i + blk <= n; i += blk) {
    let q = 0;
    for (let j = i; j < i + blk; j++) { const x = wav.readInt16LE(44 + 2 * j) / 32768; q += x * x; }
    env.push(db(q / blk));
  }
  if (env.length < 4) return [];
  const mx = Math.max(...env);
  const befunde = [];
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
  for (let i = 0; i < anzahl; i++) if (!(von[i] < bis[i])) throw new Error(`keine Zeitmarke für Satz ${i + 1}`);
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
  const zeiten = zeitenDerSaetze(segmente, anzahl, alignment);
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
 * Erzeugt fehlende Tondateien.
 * - liste: Sätze in der Reihenfolge der Geschichte [{ stimme, text, tag?, knoten? }] (aufnahmeListe), für den Zusammenhang
 * - stuecke: alles, was gebraucht wird [{ stimme, text }] (alleTeile); was nicht in "liste" steht, kommt am Ende dazu
 * - kennungen: Figur → Kennung im Dateinamen; ids: Figur → voice_id. Eine Figur ohne Eintrag spricht wie der Erzähler.
 * - sprich(inputs) → { pcm, segmente } (dialog oben)
 * - ersetzen: auch vorhandene Dateien neu schneiden und überschreiben (mit mitSpeicher ohne neue Kosten, wenn die Antwort
 *   aufgehoben ist)
 * - nochmal: Beginnt oder endet eine Antwort mitten in der Sprache (amRand), wird der Abschnitt einmal neu gesprochen
 *   (sprich(inputs, { neu: true })); genommen wird die Antwort mit weniger abgeschnittenen Rändern.
 * Rückgabe: { gesamt, vorhanden, erzeugt, fehler, zeichen, nochmal, rand }. "nochmal": so viele Abschnitte wurden neu
 * gesprochen; "rand": so viele sind danach noch am Rand abgeschnitten. "zeichen" sind die Zeichen, die an ElevenLabs gehen
 * (oder gingen); Antworten aus dem Speicher zählen nicht. Ein Fehler in einem Abschnitt hält die anderen nicht auf;
 * ohne "ersetzen" bleiben vorhandene Dateien unberührt.
 */
export async function vertoneKi({ liste, stuecke, kennungen, ids, sprich, ordner = TON_ORDNER, nurZaehlen = false, ersetzen = false, nochmal = true, melde = () => undefined }) {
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
  const ergebnis = { gesamt: gebraucht.size, vorhanden: 0, erzeugt: 0, fehler: 0, zeichen: 0, nochmal: 0, rand: 0 };
  const teile = abschnitte(reihe);
  let i = 0;
  for (const abschnitt of teile) {
    i++;
    const fehlt = abschnitt.filter((s) => ersetzen || !existsSync(s.datei));
    ergebnis.vorhanden += abschnitt.length - fehlt.length;
    if (!fehlt.length) continue;
    // Fehlt nur ein Teil, wird der ganze Abschnitt gesprochen (Zusammenhang), aber nur das Fehlende geschrieben.
    const zeichen = abschnitt.reduce((z, s) => z + s.text.length, 0);
    if (nurZaehlen) { ergebnis.zeichen += zeichen; continue; }
    try {
      const inputs = abschnitt.map((s) => ({ text: s.text, voice_id: ids[s.stimme] }));
      let antwort = await sprich(inputs);
      if (!antwort.ausSpeicher) ergebnis.zeichen += zeichen;
      let rand = randZahl(amRand(antwort.pcm));
      if (rand && nochmal) {
        ergebnis.nochmal++;
        const zweite = await sprich(inputs, { neu: true });
        ergebnis.zeichen += zeichen;
        const rand2 = randZahl(amRand(zweite.pcm));
        if (rand2 <= rand) { antwort = zweite; rand = rand2; } else if (antwort.roh) sprich.merke?.(inputs, antwort.roh);
      }
      if (rand) ergebnis.rand++;
      const { pcm, segmente, alignment } = antwort;
      const roh = schneide(pcm, segmente, abschnitt.length, ZIEL_RATE, { alignment });
      abschnitt.forEach((s, j) => {
        if (!ersetzen && existsSync(s.datei)) return;
        // Erst unter anderem Namen schreiben: Ein abgebrochener Lauf hinterlässt keine halbe Datei, die als fertig gilt.
        writeFileSync(`${s.datei}.teil`, angleichen(alsWav(roh[j])));
        renameSync(`${s.datei}.teil`, s.datei);
        ergebnis.erzeugt++;
      });
    } catch {
      ergebnis.fehler += fehlt.length; // kein Text und keine Meldung des Dienstes in die Konsole
    }
    melde(`Abschnitt ${i} von ${teile.length}`);
  }
  return ergebnis;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const wert = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
  let geladen;
  try { geladen = ladeStaffelAus(args); } catch (e) { console.error(e.message); process.exit(1); }
  const { staffel, folgen: alle, fehler } = geladen;
  // Die Karte nimmt ohne --staffel Staffel 1 (karte.mjs, seit 18.12.2026); für spätere Staffeln den Schalter nennen.
  const aufDieKarte = `npm run abenteuer:karte${geladen.orte.nummer > 1 ? ` -- --staffel ${geladen.orte.nummer}` : ""}`;
  if (fehler.length) { console.error(fehler.join("\n")); process.exit(1); }
  const folgenFuer = fuerKarte(staffel, alle, { mitEntwuerfen: args.includes("--mit-entwuerfen") });
  const tag = Number(wert("--tag"));
  const folgen = tag ? folgenFuer.filter((f) => f.id === staffel.folgen[tag - 1]) : folgenFuer;
  if (!folgen.length) {
    console.error(tag ? `Tag ${tag} ist nicht freigegeben oder fehlt. Für Tests durch Erwachsene: --mit-entwuerfen` : "Keine Folge ist freigegeben. Für Tests durch Erwachsene: --mit-entwuerfen");
    process.exit(1);
  }
  const ki = ladeKiStimmen();
  const figuren = [ERZAEHLER, ...Object.keys(staffel.figuren ?? {})];
  const falsch = pruefeKiStimmen(ki, figuren);
  if (falsch.length) { console.error(`${falsch.join("\n")}\nNichts erzeugt.`); process.exit(1); }
  const schluessel = process.env.ELEVENLABS_API_KEY?.trim();
  if (!schluessel) {
    console.error("ELEVENLABS_API_KEY fehlt. In PowerShell einmalig: setx ELEVENLABS_API_KEY \"<Schlüssel>\" und ein neues Fenster öffnen. Den Schlüssel nie in den Chat oder ins Repo schreiben. Nichts erzeugt.");
    process.exit(1);
  }
  let ids;
  try {
    const r = await stimmenIds(Object.values(ki.stimmen), { schluessel });
    if (r.fehlen.length) { console.error(`Diese Stimmen gibt es im Konto nicht: ${r.fehlen.join(", ")}. Nichts erzeugt.`); process.exit(1); }
    ids = Object.fromEntries(figuren.map((f) => [f, r.ids[ki.stimmen[f]]]));
  } catch (e) {
    console.error(`Stimmen nicht abrufbar (${e instanceof DienstFehler ? `Status ${e.status}` : "keine Verbindung"}). Nichts erzeugt.`);
    process.exit(1);
  }
  const kennungen = Object.fromEntries(figuren.map((f) => [f, kiKennung(ids[f], ki.modell)]));
  const liste = aufnahmeListe(staffel, folgen, { tag: tag || undefined });
  const stuecke = alleTeile(folgen, tag ? {} : staffel);
  const nurZaehlen = args.includes("--liste");
  const ersetzen = args.includes("--neu");
  const start = Date.now();
  if (args.includes("--einzeln")) {
    // Je unsauber geschnittenen Satz eine eigene Anfrage: Ein Abschnitt aus einem Satz muss nicht geschnitten werden.
    const sprich = mitSpeicher(dialog({ schluessel, modell: ki.modell, sprache: ki.sprache }), { modell: ki.modell, sprache: ki.sprache });
    const figur = (st) => (kennungen[st] ? st : ERZAEHLER);
    const unsaubere = stuecke.filter((s) => {
      const d = join(TON_ORDNER, tonName(s.text, kennungen[figur(s.stimme)]));
      return existsSync(d) && unsauber(readFileSync(d)).length > 0;
    });
    const summe = { erzeugt: 0, zeichen: 0, fehler: 0, rand: 0 };
    for (const s of unsaubere) {
      const r = await vertoneKi({ liste: [s], stuecke: [s], kennungen, ids, nurZaehlen, ersetzen: true, sprich });
      for (const k of Object.keys(summe)) summe[k] += r[k];
    }
    const nochUnsauber = nurZaehlen ? unsaubere.length : unsaubere.filter((s) => unsauber(readFileSync(join(TON_ORDNER, tonName(s.text, kennungen[figur(s.stimme)])))).length > 0).length;
    console.log(`Unsauber geschnitten: ${unsaubere.length} Sätze · ${nurZaehlen ? "würde einzeln sprechen" : `einzeln neu gesprochen: ${summe.erzeugt}`} · ${nurZaehlen ? "würde senden" : "gesendet"}: ${summe.zeichen} Zeichen${nurZaehlen ? "" : ` · danach noch unsauber: ${nochUnsauber}`}${summe.fehler ? ` · ${summe.fehler} mit Fehler` : ""}`);
    console.log(`Auf die Karte: ${aufDieKarte}`);
    process.exit(summe.fehler ? 1 : 0);
  }
  const e = await vertoneKi({
    liste, stuecke, kennungen, ids, nurZaehlen, ersetzen,
    sprich: mitSpeicher(dialog({ schluessel, modell: ki.modell, sprache: ki.sprache }), { modell: ki.modell, sprache: ki.sprache }),
    melde: (z) => process.stdout.write(`\r${z}   `),
  });
  // spielen.mjs --ton und karte.mjs lesen hier, zu welcher Stimme die Dateinamen jeder Figur gehören.
  if (!nurZaehlen) writeFileSync(join(TON_ORDNER, "stimmen.json"), `${JSON.stringify(kennungen, null, 2)}\n`);
  const fehlt = e.gesamt - e.vorhanden - e.erzeugt;
  console.log(`\rSätze: ${e.gesamt} · schon da: ${e.vorhanden} · neu erzeugt: ${e.erzeugt} · fehlen: ${fehlt}${e.fehler ? ` (${e.fehler} mit Fehler)` : ""} · ${nurZaehlen ? "würde senden" : "gesendet"}: ${e.zeichen} Zeichen (rund so viele Credits) · ${Math.round((Date.now() - start) / 1000)} s`);
  if (e.nochmal || e.rand) console.log(`Am Rand abgeschnitten: ${e.nochmal} Abschnitt(e) neu gesprochen${e.rand ? ` · noch abgeschnitten: ${e.rand} (später noch einmal mit --neu)` : ""}`);
  if (!nurZaehlen) console.log(`Anhören: node abenteuer/spielen.mjs --ton${tag ? ` --tag ${tag}` : ""}. Auf die Karte: ${aufDieKarte}`);
  process.exit(e.fehler ? 1 : 0);
}
