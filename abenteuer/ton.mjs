// Ton für die Abenteuer-Folgen am Rechner: welche Sätze gesprochen werden, wie ihre Tondatei heißt
// und wie man eine Tondatei abspielt. Ohne Netz und ohne Sprachdienst; das Erzeugen der Dateien
// steht in vertonen.mjs. Nur zum Probehören für Erwachsene: Die Stimme ist künstlich (Pocket TTS).
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { TASTEN, ERZAEHLER, teile } from "./folge.mjs";

const HIER = dirname(fileURLToPath(import.meta.url));
export const TON_ORDNER = join(HIER, "ton");
/** Geräusche als WAV-Dateien, eine je Klang aus staffel.klaenge (zum Beispiel klang/bruellen.wav). Noch leer. */
export const KLANG_ORDNER = join(HIER, "klang");
/** Welche Pocket-Stimme welche Figur spricht. Leer heißt: die Standardstimme. */
export const STIMMEN_DATEI = join(HIER, "stimmen.json");
export const ladeStimmen = (datei = STIMMEN_DATEI) => (existsSync(datei) ? JSON.parse(readFileSync(datei, "utf8")) : {});

export const NAMEN = { schwert: "das Schwert", schild: "den Schild", laterne: "die Laterne" };
export const werEntscheidet = (taste) => `Jetzt entscheidet, wer ${NAMEN[taste]} trägt.`;
export const KUNIBERT_ENTSCHEIDET = "Kunibert überlegte einen Moment. Dann entschied er selbst.";
/** Sätze, die der Abspieler selbst sagt und die in keiner Folge stehen. */
export const FESTE_SAETZE = [...TASTEN.map(werEntscheidet), KUNIBERT_ENTSCHEIDET];

/**
 * Der Dateiname hängt nur vom Text und von der Stimme ab. Ändert sich ein Absatz, bekommt er eine
 * neue Datei; alle anderen bleiben. "stimme" ist eine Kennung wie "stuart_bell-0.92-450".
 */
export function tonName(text, stimme) {
  return `${createHash("sha256").update(`${stimme}\n${text}`).digest("hex").slice(0, 20)}.wav`;
}

/**
 * Alles, was in diesen Folgen je gesprochen wird, jedes Stück einmal: [{ stimme, text }].
 * Absätze sind in Teile zerlegt: Was eine Figur wörtlich sagt, gehört ihrer Stimme, alles andere dem Erzähler.
 * Fragen, Ansagen der Tasten und die festen Sätze spricht der Erzähler.
 */
export function alleTeile(folgen) {
  const gesehen = new Map();
  const nimm = (stimme, text) => gesehen.set(`${stimme}\n${text}`, { stimme, text });
  for (const folge of folgen) {
    for (const k of Object.values(folge.knoten)) {
      for (const a of k.text) for (const t of teile(a)) nimm(t.stimme, t.text);
      if (k.wahl) {
        nimm(ERZAEHLER, k.frage);
        for (const w of Object.values(k.wahl)) nimm(ERZAEHLER, w.sagt);
      }
    }
  }
  for (const s of FESTE_SAETZE) nimm(ERZAEHLER, s);
  return [...gesehen.values()];
}

/** Das Programm, das auf diesem Rechner eine WAV-Datei abspielt und wartet, bis sie zu Ende ist. */
export function spielBefehl(datei, plattform = process.platform) {
  if (plattform === "win32") {
    // Der Pfad kommt als eigenes Argument an, nicht als Teil des Befehlstexts.
    return ["powershell", ["-NoProfile", "-Command", "(New-Object Media.SoundPlayer $args[0]).PlaySync()", datei]];
  }
  if (plattform === "darwin") return ["afplay", [datei]];
  return ["aplay", ["-q", datei]];
}

/**
 * Gibt eine Funktion zurück, die eine Datei abspielt, wenn es sie gibt, und wartet, bis sie zu Ende ist.
 * Rückgabe der Funktion: true, wenn gespielt wurde. Fehlt die Datei oder das Abspielprogramm, bleibt es beim Text.
 */
export function abspieler({ gibt = existsSync, starte = spawnSync, plattform = process.platform } = {}) {
  let kaputt = false;
  return (datei) => {
    if (kaputt || !gibt(datei)) return false;
    const [programm, args] = spielBefehl(datei, plattform);
    const lauf = starte(programm, args, { stdio: "ignore" });
    if (lauf.error) { kaputt = true; return false; } // Abspielprogramm fehlt: nicht bei jedem Absatz neu versuchen
    return lauf.status === 0;
  };
}

/**
 * Spricht ein Stück mit der Stimme seiner Figur. "kennungen" ordnet jeder Figur die Kennung ihrer Stimme zu
 * (geschrieben von vertonen.mjs); eine Figur ohne Eintrag spricht mit der Stimme des Erzählers.
 */
export function sprecher(kennungen, { ordner = TON_ORDNER, spiele = abspieler() } = {}) {
  return (stimme, text) => {
    const kennung = kennungen[stimme] ?? kennungen[ERZAEHLER];
    return kennung ? spiele(join(ordner, tonName(text, kennung))) : false;
  };
}

/** Spielt das Geräusch zu einem Klang, wenn es seine Datei gibt (klang/<name>.wav). */
export function geraeusch({ ordner = KLANG_ORDNER, spiele = abspieler() } = {}) {
  return (klang) => (/^[a-z0-9_]+$/.test(klang ?? "") ? spiele(join(ordner, `${klang}.wav`)) : false);
}

/** Kennung der Stimme für die Dateinamen: Stimme, Tempo und Pause. */
export const stimmeKennung = ({ voice, tempo, pauseMs }) => `${voice}-${tempo}-${pauseMs}`;
