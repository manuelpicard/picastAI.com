// Erzeugt die Tondateien für die Abenteuer-Folgen mit Pocket TTS (läuft auf dem eigenen Rechner).
// Aufruf im Repo-Ordner:  npm run abenteuer:vertonen [-- --tag 1] [--liste]
//   --tag <n>   nur die Sätze dieses Tages (und die festen Sätze)
//   --liste     nichts erzeugen, nur zeigen, wie viele Dateien fehlen
// Braucht PICASTAI_POCKET_TTS_URL (zum Beispiel http://127.0.0.1:8001). Stimme, Tempo und Pause wie beim
// Server (PICASTAI_POCKET_TTS_VOICE, …_TEMPO, …_PAUSE_MS). Die Dateien liegen in abenteuer/ton/ und nie im Repo.
// Was schon da ist, wird nicht neu erzeugt. Die Konsole zeigt nur Zahlen, keine Texte.
// Nur zum Probehören für Erwachsene. Die Stimme ist künstlich; so klingt Kunibert später nicht unbedingt.
import { existsSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { alleFolgen, ladeFolge, ladeStaffel, pruefeStaffel } from "./folge.mjs";
import { alleTeile, ladeStimmen, stimmeKennung, tonName, TON_ORDNER } from "./ton.mjs";
import { ERZAEHLER } from "./folge.mjs";

/**
 * Erzeugt fehlende Tondateien. "stuecke" sind { stimme, text } aus alleTeile; "kennungen" nennt je Figur die
 * Kennung ihrer Stimme (eine Figur ohne Eintrag spricht wie der Erzähler). synthesize(text, stimme) liefert eine
 * WAV-Datei als Buffer. Rückgabe: { gesamt, vorhanden, erzeugt, fehler }. Ein Fehler hält die anderen nicht auf.
 */
export async function vertone({ stuecke, kennungen, synthesize, ordner = TON_ORDNER, nurZaehlen = false, melde = () => undefined }) {
  mkdirSync(ordner, { recursive: true });
  // Sprechen zwei Figuren mit derselben Stimme denselben Text, ist es dieselbe Datei.
  const dateien = new Map();
  for (const { stimme, text } of stuecke) {
    const figur = kennungen[stimme] ? stimme : ERZAEHLER;
    dateien.set(join(ordner, tonName(text, kennungen[figur])), { figur, text });
  }
  const ergebnis = { gesamt: dateien.size, vorhanden: 0, erzeugt: 0, fehler: 0 };
  let i = 0;
  for (const [datei, { figur, text }] of dateien) {
    i++;
    if (existsSync(datei)) { ergebnis.vorhanden++; continue; }
    if (nurZaehlen) continue;
    try {
      const wav = await synthesize(text, figur);
      // Erst unter anderem Namen schreiben: Ein abgebrochener Lauf hinterlässt keine halbe Datei, die als fertig gilt.
      writeFileSync(`${datei}.teil`, wav);
      renameSync(`${datei}.teil`, datei);
      ergebnis.erzeugt++;
    } catch {
      ergebnis.fehler++; // kein Text und keine Meldung des Dienstes in die Konsole
    }
    melde(`${i} von ${dateien.size}`);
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
  const tag = Number(wert("--tag"));
  const folgen = tag ? alle.filter((f) => f.id === staffel.folgen[tag - 1]) : alle;
  if (!folgen.length) { console.error(`Tag ${tag} gibt es nicht.`); process.exit(1); }

  // Die Sprachausgabe des Servers: Sätze einzeln an Pocket, dann Pausen und Tempo (server-api/voice.ts).
  const { loadConfig } = await import("../server-api/config.ts");
  const { usablePocketSettings } = await import("../server-api/pocket-speech.ts");
  const { PocketTextToSpeech } = await import("../server-api/voice.ts");
  const config = loadConfig();
  const pocket = usablePocketSettings(config);
  if (!pocket) {
    console.error("PICASTAI_POCKET_TTS_URL fehlt oder ist ungültig (zum Beispiel http://127.0.0.1:8001). Nichts erzeugt.");
    process.exit(1);
  }
  // Je Figur eine Stimme aus abenteuer/stimmen.json; leer heißt die Standardstimme. 24 000 Hz ist die Abtastrate
  // von Pocket: Am Rechner muss nichts für ein Gerät umgerechnet werden.
  const { isValidPocketVoice } = await import("../server-api/pocket-speech.ts");
  const wunsch = ladeStimmen();
  const figuren = [ERZAEHLER, ...Object.keys(staffel.figuren ?? {})];
  const dienste = {};
  const kennungen = {};
  for (const figur of figuren) {
    const voice = wunsch[figur] || pocket.voice;
    if (!isValidPocketVoice(voice)) { console.error(`abenteuer/stimmen.json: Die Stimme für „${figur}“ ist ungültig. Nichts erzeugt.`); process.exit(1); }
    kennungen[figur] = stimmeKennung({ ...pocket, voice });
    dienste[figur] = new PocketTextToSpeech({ ...pocket, voice }, 120_000, 24_000);
  }
  const stuecke = alleTeile(folgen);
  const nurZaehlen = args.includes("--liste");
  const start = Date.now();
  const e = await vertone({ stuecke, kennungen, synthesize: (t, figur) => dienste[figur].synthesize(t), nurZaehlen, melde: (z) => process.stdout.write(`\r${z}   `) });
  // spielen.mjs --ton liest hier, zu welcher Stimme die Dateinamen jeder Figur gehören.
  if (!nurZaehlen) writeFileSync(join(TON_ORDNER, "stimmen.json"), `${JSON.stringify(kennungen, null, 2)}\n`);
  const fehlt = e.gesamt - e.vorhanden - e.erzeugt;
  console.log(`\rStücke: ${e.gesamt} · schon da: ${e.vorhanden} · neu erzeugt: ${e.erzeugt} · fehlen: ${fehlt}${e.fehler ? ` (${e.fehler} mit Fehler; läuft Pocket TTS?)` : ""} · ${Math.round((Date.now() - start) / 1000)} s`);
  console.log(`Stimmen: ${[...new Set(Object.values(kennungen))].join(", ")}. Anhören: node abenteuer/spielen.mjs --ton${tag ? ` --tag ${tag}` : ""}`);
  process.exit(e.fehler ? 1 : 0);
}
