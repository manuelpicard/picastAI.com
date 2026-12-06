// Vertont die Abenteuer-Folgen mit der KI-Stimme von ElevenLabs (docs/Stimme.md, Nachtrag 06.12.2026).
// Aufruf im Repo-Ordner:  npm run abenteuer:vertonen-ki [-- --tag 1] [--liste] [--mit-entwuerfen]
//   --tag <n>          nur die Sätze dieses Tages (ohne die festen Sätze)
//   --liste            nichts erzeugen, nur zeigen, wie viele Dateien fehlen und wie viele Zeichen das kostet
//   --mit-entwuerfen   auch Folgen, die noch nicht freigegeben sind (zum Probehören für Erwachsene)
// Braucht den Schlüssel von ElevenLabs in der Umgebungsvariablen ELEVENLABS_API_KEY. Der Schlüssel steht nie im Repo,
// nie in einer Datei dieses Werkzeugs und nie in der Konsole.
// Welche Figur welche Stimme hat, steht in abenteuer/stimmen-ki.json (Namen der Stimmen im Konto, keine Geheimnisse).
// Vertont wird Abschnitt für Abschnitt mit der Dialog-Schnittstelle (wie der Editor mit mehreren Sprechern), damit die
// Sätze im Zusammenhang klingen. Danach wird jeder Abschnitt an den Zeitmarken in einzelne Sätze geschnitten.
// Die Dateien liegen in abenteuer/ton/ (nie im Repo), mit denselben Namen, die spielen.mjs und karte.mjs erwarten.
// Was schon da ist, wird nicht neu erzeugt und nicht überschrieben. Die Konsole zeigt nur Zahlen, keine Texte.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { alleFolgen, ERZAEHLER, ladeFolge, ladeStaffel, pruefeStaffel } from "./folge.mjs";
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

/** Kennung im Dateinamen (tonName): ändert sich Stimme oder Modell, entstehen neue Dateien. */
export const kiKennung = (voiceId, modell) => `elevenlabs-${modell}-${voiceId}`;

/** Ein Fehler von ElevenLabs: nur Status und Code, nie der Text der Antwort (CLAUDE.md, „Feste Regeln“). */
export class DienstFehler extends Error {
  constructor(status) { super(`ElevenLabs antwortet mit Status ${status}`); this.status = status; }
}

/** Sucht die IDs der Stimmen nach ihrem Namen im eigenen Konto (GET /v2/voices, seitenweise). */
export async function stimmenIds(namen, { schluessel, holen = fetch }) {
  const gefunden = new Map();
  let token = null;
  for (let seite = 0; seite < 50; seite++) {
    const url = new URL("/v2/voices", API);
    url.searchParams.set("page_size", "100");
    url.searchParams.set("voice_type", "personal");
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
    const daten = await antwort.json();
    if (typeof daten.audio_base64 !== "string" || !Array.isArray(daten.voice_segments)) throw new Error("Antwort hat nicht die erwartete Form");
    return { pcm: Buffer.from(daten.audio_base64, "base64"), segmente: daten.voice_segments };
  };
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

/**
 * Schneidet die Antwort eines Dialogs in die einzelnen Sätze: [Buffer mit rohen Abtastwerten] in der Reihenfolge der
 * inputs. Jeder Satz reicht von seinem Anfang bis zu seinem Ende laut Zeitmarken, mit etwas Luft, aber nie über die
 * Mitte der Pause zum Nachbarn hinaus. Fehlt eine Zeitmarke, ist der ganze Abschnitt unbrauchbar (Fehler).
 */
export function schneide(pcm, segmente, anzahl, rate = ZIEL_RATE) {
  const n = Math.floor(pcm.length / 2);
  const dauer = n / rate;
  const von = new Array(anzahl).fill(Infinity);
  const bis = new Array(anzahl).fill(-Infinity);
  for (const s of segmente) {
    const i = s.dialogue_input_index;
    if (!Number.isInteger(i) || i < 0 || i >= anzahl) continue;
    von[i] = Math.min(von[i], s.start_time_seconds);
    bis[i] = Math.max(bis[i], s.end_time_seconds);
  }
  for (let i = 0; i < anzahl; i++) if (!(von[i] < bis[i])) throw new Error(`keine Zeitmarke für Satz ${i + 1}`);
  const stuecke = [];
  for (let i = 0; i < anzahl; i++) {
    const links = i === 0 ? 0 : Math.max((bis[i - 1] + von[i]) / 2, Math.min(von[i], bis[i - 1]));
    const rechts = i === anzahl - 1 ? dauer : Math.min((bis[i] + von[i + 1]) / 2, Math.max(bis[i], von[i + 1]));
    const a = Math.max(links, von[i] - LUFT_VORN, 0);
    const e = Math.min(rechts, bis[i] + LUFT_HINTEN, dauer);
    const s0 = Math.round(a * rate);
    const s1 = Math.max(s0 + 1, Math.round(e * rate));
    const teil = Buffer.from(pcm.subarray(s0 * 2, Math.min(n, s1) * 2));
    blende(teil, rate);
    stuecke.push(teil);
  }
  return stuecke;
}

/** Blendet die ersten und letzten BLENDE Sekunden weich ein und aus (gegen Knacken am Schnitt). */
function blende(teil, rate) {
  const n = Math.floor(teil.length / 2);
  const b = Math.min(Math.round(BLENDE * rate), Math.floor(n / 2));
  for (let j = 0; j < b; j++) {
    const f = j / b;
    teil.writeInt16LE(Math.round(teil.readInt16LE(2 * j) * f), 2 * j);
    const k = n - 1 - j;
    teil.writeInt16LE(Math.round(teil.readInt16LE(2 * k) * f), 2 * k);
  }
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
 * Rückgabe: { gesamt, vorhanden, erzeugt, fehler, zeichen }. "zeichen" sind die Zeichen, die an ElevenLabs gehen
 * (oder gingen). Ein Fehler in einem Abschnitt hält die anderen nicht auf; vorhandene Dateien bleiben unberührt.
 */
export async function vertoneKi({ liste, stuecke, kennungen, ids, sprich, ordner = TON_ORDNER, nurZaehlen = false, melde = () => undefined }) {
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
  const ergebnis = { gesamt: gebraucht.size, vorhanden: 0, erzeugt: 0, fehler: 0, zeichen: 0 };
  const teile = abschnitte(reihe);
  let i = 0;
  for (const abschnitt of teile) {
    i++;
    const fehlt = abschnitt.filter((s) => !existsSync(s.datei));
    ergebnis.vorhanden += abschnitt.length - fehlt.length;
    if (!fehlt.length) continue;
    // Fehlt nur ein Teil, wird der ganze Abschnitt gesprochen (Zusammenhang), aber nur das Fehlende geschrieben.
    ergebnis.zeichen += abschnitt.reduce((z, s) => z + s.text.length, 0);
    if (nurZaehlen) continue;
    try {
      const { pcm, segmente } = await sprich(abschnitt.map((s) => ({ text: s.text, voice_id: ids[s.stimme] })));
      const roh = schneide(pcm, segmente, abschnitt.length);
      abschnitt.forEach((s, j) => {
        if (existsSync(s.datei)) return;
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
  const staffel = ladeStaffel();
  const alle = alleFolgen().map(ladeFolge);
  const fehler = pruefeStaffel(staffel, alle);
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
  const start = Date.now();
  const e = await vertoneKi({
    liste, stuecke, kennungen, ids, nurZaehlen,
    sprich: dialog({ schluessel, modell: ki.modell, sprache: ki.sprache }),
    melde: (z) => process.stdout.write(`\r${z}   `),
  });
  // spielen.mjs --ton und karte.mjs lesen hier, zu welcher Stimme die Dateinamen jeder Figur gehören.
  if (!nurZaehlen) writeFileSync(join(TON_ORDNER, "stimmen.json"), `${JSON.stringify(kennungen, null, 2)}\n`);
  const fehlt = e.gesamt - e.vorhanden - e.erzeugt;
  console.log(`\rSätze: ${e.gesamt} · schon da: ${e.vorhanden} · neu erzeugt: ${e.erzeugt} · fehlen: ${fehlt}${e.fehler ? ` (${e.fehler} mit Fehler)` : ""} · ${nurZaehlen ? "würde senden" : "gesendet"}: ${e.zeichen} Zeichen (rund so viele Credits) · ${Math.round((Date.now() - start) / 1000)} s`);
  if (!nurZaehlen) console.log(`Anhören: node abenteuer/spielen.mjs --ton${tag ? ` --tag ${tag}` : ""}. Auf die Karte: npm run abenteuer:karte`);
  process.exit(e.fehler ? 1 : 0);
}
