// Geheimnis-Prüfung (Punkt N1121-1808-a, 05.12.2026): Das Repo ist öffentlich. Diese Prüfung liest alle
// verfolgten Dateien (git ls-files) und sucht Schlüssel, Tokens und Passwörter, bevor sie auf GitHub landen.
// Die Meldung nennt nur Datei, Zeile und die Art des Musters, nie den Wert.
//
// Aufruf:  node pruefungen/geheimnisse.mjs                 (Rückgabe 0: nichts gefunden, 1: Befunde)
//          node pruefungen/geheimnisse.mjs --pruefsummen   (zusätzlich die Prüfsumme je Befund, für AUSNAHMEN)
// Test:    pruefungen/geheimnisse.test.mjs (läuft in npm test und in der CI)
//
// Findet die Prüfung einen echten Schlüssel: Datei und Zeile melden, nie den Wert. Den Schlüssel sperrt der
// Betreiber beim Anbieter; aus der Datei entfernen allein reicht nicht, denn der Verlauf bleibt öffentlich.
// Der Verlauf und fremde Branches gehören nicht zu dieser Prüfung.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Schlüssel mit fester Form. Jedes Muster verlangt nach dem Präfix eine Mindestlänge: Kurze Nennungen in Doku
// und Beispielen (ein Präfix mit „…“) schlagen nicht an. Die Muster sind so geschrieben, dass sie sich in
// dieser Datei nicht selbst finden.
export const MUSTER = [
  { name: "Google-Schlüssel", re: /AIza[0-9A-Za-z_-]{35}/g },
  { name: "Anthropic-Schlüssel", re: /sk-ant-[A-Za-z0-9_-]{20,}/g },
  { name: "GitHub-Token", re: /\bgh[pousr]_[A-Za-z0-9]{36}/g },
  { name: "GitHub-Token (fein)", re: /\bgithub_pat_[A-Za-z0-9_]{50,}/g },
  { name: "privater Schlüssel", re: /-{5}BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY(?: BLOCK)?-{5}/g },
  // So erzeugt der Server Geräte-Tokens (server-api/devices.ts): "tok_" und 32 Zeichen base64url.
  { name: "Geräte-Token", re: /\btok_[A-Za-z0-9_-]{30,}/g },
];

// Lange Werte hinter Namen wie token, secret, password, api_key, schluessel (Groß- und Kleinschreibung egal),
// mit = oder : dazwischen, mit oder ohne Anführungszeichen. Der Wert endet am ersten Zeichen, das in einem
// Schlüssel nicht vorkommt; ein Punkt gehört nicht dazu (sonst schlüge Code wie process.env.X an).
// Der Ausdruck beginnt mit dem Namen selbst, nicht mit dem Anfang des Bezeichners (ADMIN_ in ADMIN_TOKEN):
// Ein Vorspann wie [A-Za-z0-9_]* machte lange Zeilen quadratisch langsam (160 000 Zeichen: 16 Sekunden); darum
// ist auch der Rest des Namens nach dem Wort auf 64 Zeichen begrenzt.
const NAMEN = String.raw`(?:token|secret|passwor[dt]|passwd|api[_-]?key|access[_-]?key|private[_-]?key|credential|schl(?:ue|ü)ssel)`;
const ZUWEISUNG = new RegExp(
  String.raw`${NAMEN}[A-Za-z0-9_.-]{0,64}["'\x60]?\s*(?::=|=|:)\s*["'\x60]?([A-Za-z0-9+/_~-]{20,}={0,2})`,
  "gi",
);
// "Authorization: Bearer <Wert>": hier darf der Wert Punkte haben (JWT).
const BEARER = /\bbearer\s+([A-Za-z0-9+/_~.-]{20,}={0,2})/gi;

// Platzhalter und Attrappen, die wie Werte aussehen. Echte Zufallswerte enthalten diese Wörter praktisch nie.
const PLATZHALTER = /example|beispiel|change.?me|placeholder|platzhalter|dummy|attrappe|fake|xxxx|your|dein|test|sample/i;

/**
 * Sieht der Wert hinter einem Namen wie ein echter Zufallswert aus? Ja, wenn er mindestens 32 Hex-Zeichen hat
 * (so erzeugt `openssl rand -hex 32` die Tokens des Servers) oder mindestens 20 Zeichen mit Groß- und
 * Kleinbuchstaben und Ziffern (base64, base64url). Attrappen in Tests wie „test-admin-token-1234“ und Namen
 * wie ANTHROPIC_API_KEY sehen nicht so aus.
 */
export function siehtZufaelligAus(wert) {
  const w = wert.replace(/=+$/, "");
  if (w.length < 20 || PLATZHALTER.test(w)) return false;
  if (/^(?:[0-9a-f]{32,}|[0-9A-F]{32,})$/.test(w)) return true;
  return /[A-Z]/.test(w) && /[a-z]/.test(w) && /[0-9]/.test(w);
}

/** Prüfsumme eines Werts für die Ausnahmeliste: die ersten 16 Zeichen von SHA-256 in Hex. Verrät den Wert nicht. */
export function pruefsumme(wert) {
  return createHash("sha256").update(wert, "utf8").digest("hex").slice(0, 16);
}

// Eindeutige Attrappen, die wie Zufallswerte aussehen: Datei, Prüfsumme des Werts (siehe --pruefsummen), Grund.
// Ändert sich der Wert, passt die Prüfsumme nicht mehr, und die Prüfung meldet ihn wieder.
// Lieber die Attrappe so schreiben, dass sie nicht zufällig aussieht (zum Beispiel „test-admin-token-1234“).
export const AUSNAHMEN = [];

/**
 * Prüft einen Text. Gibt die Befunde zurück: { datei, zeile, muster, pruefsumme, meldung }.
 * Die Meldung enthält nur Datei, Zeile und Muster. Der Wert selbst wird nicht zurückgegeben.
 */
export function pruefeText(datei, text, ausnahmen = AUSNAHMEN) {
  const befunde = [];
  const zeilen = text.split("\n");
  const ausgenommen = (wert) => ausnahmen.some((a) => a.datei === datei && a.pruefsumme === pruefsumme(wert));
  const melde = (nr, muster, wert) => {
    if (ausgenommen(wert)) return;
    befunde.push({ datei, zeile: nr, muster, pruefsumme: pruefsumme(wert), meldung: `${datei}:${nr}: ${muster}` });
  };
  zeilen.forEach((zeile, i) => {
    const nr = i + 1;
    // Stellen, die ein Muster mit fester Form schon meldet: Derselbe Wert wird nur einmal gemeldet.
    const stellen = [];
    for (const { name, re } of MUSTER) {
      for (const m of zeile.matchAll(re)) {
        stellen.push([m.index, m.index + m[0].length]);
        melde(nr, name, m[0]);
      }
    }
    const schonGemeldet = (anfang, ende) => stellen.some(([a, e]) => anfang < e && a < ende);
    for (const m of zeile.matchAll(ZUWEISUNG)) {
      const wert = m[1];
      const ende = m.index + m[0].length;
      // Folgt direkt "(", "." oder "[", ist es Code (Aufruf, Feld, Index), kein Wert.
      const danach = zeile[ende] ?? "";
      if (danach !== "" && "(.[".includes(danach)) continue;
      if (schonGemeldet(ende - wert.length, ende)) continue;
      if (siehtZufaelligAus(wert)) melde(nr, "langer Wert hinter einem Namen wie token, secret, password, api_key", wert);
    }
    for (const m of zeile.matchAll(BEARER)) {
      const ende = m.index + m[0].length;
      if (schonGemeldet(ende - m[1].length, ende)) continue;
      if (siehtZufaelligAus(m[1])) melde(nr, "Token hinter Bearer", m[1]);
    }
  });
  return befunde;
}

function git(args, cwd) {
  const r = spawnSync("git", args, { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`git ${args[0]} endete mit ${r.status}: ${(r.stderr ?? "").trim()}`);
  return r.stdout;
}

/** Ist der Ordner ein Git-Arbeitsordner mit eigenem .git? Eine Kopie ohne .git (zum Beispiel ein ZIP) hat nichts zu prüfen. */
export function imGitOrdner(cwd = ROOT) {
  if (!fs.existsSync(path.join(cwd, ".git"))) return false;
  try {
    return git(["rev-parse", "--is-inside-work-tree"], cwd).trim() === "true";
  } catch {
    return false;
  }
}

/**
 * Prüft alle verfolgten Dateien im Arbeitsordner. Übersprungen werden Binärdateien (ein Null-Byte in den ersten
 * 8000 Bytes, wie Git es erkennt), Verknüpfungen, Unterordner-Repos und Dateien, die im Arbeitsordner fehlen.
 */
export function pruefeRepo(cwd = ROOT, ausnahmen = AUSNAHMEN) {
  const pfade = git(["ls-files", "-z"], cwd).split("\0").filter(Boolean);
  let geprueft = 0;
  const befunde = [];
  for (const datei of pfade) {
    const voll = path.join(cwd, datei);
    let st;
    try {
      st = fs.lstatSync(voll);
    } catch {
      continue;
    }
    if (!st.isFile()) continue;
    const inhalt = fs.readFileSync(voll);
    if (inhalt.subarray(0, 8000).includes(0)) continue;
    geprueft++;
    befunde.push(...pruefeText(datei, inhalt.toString("utf8"), ausnahmen));
  }
  return { dateien: pfade.length, geprueft, befunde };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mitSummen = process.argv.includes("--pruefsummen");
  const { geprueft, befunde } = pruefeRepo();
  for (const b of befunde) console.log(mitSummen ? `${b.meldung} (Prüfsumme ${b.pruefsumme})` : b.meldung);
  console.log(befunde.length ? `${befunde.length} Befunde in ${geprueft} Dateien.` : `Keine Befunde in ${geprueft} Dateien.`);
  process.exitCode = befunde.length ? 1 : 0;
}
