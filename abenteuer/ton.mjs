// Ton für die Abenteuer-Folgen am Rechner: welche Sätze gesprochen werden, wie ihre Tondatei heißt
// und wie man eine Tondatei abspielt. Ohne Netz und ohne Sprachdienst; das Erzeugen der Dateien
// steht in vertonen.mjs. Nur zum Probehören für Erwachsene: Die Stimme ist künstlich (Pocket TTS).
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { TASTEN } from "./folge.mjs";

const HIER = dirname(fileURLToPath(import.meta.url));
export const TON_ORDNER = join(HIER, "ton");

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

/** Alles, was in diesen Folgen je gesprochen wird, jeder Text einmal: Absätze, Fragen, Ansagen, feste Sätze. */
export function alleTexte(folgen) {
  const texte = new Set();
  for (const folge of folgen) {
    for (const k of Object.values(folge.knoten)) {
      for (const a of k.text) texte.add(typeof a === "string" ? a : a.text);
      if (k.wahl) {
        texte.add(k.frage);
        for (const w of Object.values(k.wahl)) texte.add(w.sagt);
      }
    }
  }
  for (const s of FESTE_SAETZE) texte.add(s);
  return [...texte];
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
 * Gibt eine Funktion zurück, die einen Text abspielt, wenn es seine Tondatei gibt.
 * Rückgabe der Funktion: true, wenn gespielt wurde. Fehlt die Datei oder das Abspielprogramm, bleibt es beim Text.
 */
export function sprecher(stimme, { ordner = TON_ORDNER, gibt = existsSync, starte = spawnSync, plattform = process.platform } = {}) {
  let kaputt = false;
  return (text) => {
    if (kaputt) return false;
    const datei = join(ordner, tonName(text, stimme));
    if (!gibt(datei)) return false;
    const [programm, args] = spielBefehl(datei, plattform);
    const lauf = starte(programm, args, { stdio: "ignore" });
    if (lauf.error) { kaputt = true; return false; } // Abspielprogramm fehlt: nicht bei jedem Absatz neu versuchen
    return lauf.status === 0;
  };
}

/** Kennung der Stimme für die Dateinamen: Stimme, Tempo und Pause. */
export const stimmeKennung = ({ voice, tempo, pauseMs }) => `${voice}-${tempo}-${pauseMs}`;
