// Link-Prüfung (22.12.2026): Jeder Link in den Markdown-Dateien, der auf eine Datei im Repo zeigt, muss sie auch
// treffen. Links ins Netz und Sprungmarken prüft sie nicht (kein Netz im Test). Das Archiv docs/ai-context/ bleibt
// draußen: Seine Gespräche nennen Pfade von früher, und ein Archiv ändert man nicht.
//
// Aufruf: node pruefungen/links.mjs   (Rückgabe 0: alle Links treffen, 1: Befunde)
// Test:   pruefungen/links.test.mjs (läuft in npm test und in der CI)
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT } from "./geheimnisse.mjs";

export const ARCHIV = "docs/ai-context/";

/** Alle Ziele von Links und Bildern in einem Markdown-Text, mit Zeile. Was in Code steht, ist kein Link. */
export function linkZiele(text) {
  const ziele = [];
  let zaun = "";
  text.split("\n").forEach((roh, i) => {
    const anfang = roh.match(/^\s*(?:>\s*)*(`{3,}|~{3,})/)?.[1];
    if (anfang && (!zaun || (anfang[0] === zaun[0] && anfang.length >= zaun.length))) {
      zaun = zaun ? "" : anfang;
      return;
    }
    if (zaun) return;
    // Code in der Zeile leeren, aber den Text eines Links wie [`datei.md`](datei.md) stehen lassen.
    const zeile = roh.replace(/(`+)(?:(?!\1).)+\1/g, "``");
    for (const m of zeile.matchAll(/\]\((?:<([^>]*)>|((?:[^()\s]|\([^()\s]*\))+))(?:\s+"[^"]*")?\)/g)) {
      ziele.push({ zeile: i + 1, ziel: m[1] ?? m[2] });
    }
  });
  return ziele;
}

/** Zeigt der Link auf eine Datei im Repo? Dann ihr Pfad vom Wurzelordner aus, sonst null. */
export function pfadImRepo(datei, ziel) {
  if (/^[a-z][a-z0-9+.-]*:/i.test(ziel) || ziel.startsWith("//") || ziel.startsWith("#")) return null;
  const ohneMarke = ziel.split(/[?#]/)[0];
  if (!ohneMarke) return null;
  let pfad = ohneMarke;
  try {
    pfad = decodeURIComponent(ohneMarke);
  } catch {
    // Ein einzelnes Prozentzeichen im Namen: so nehmen, wie es dasteht.
  }
  return path.posix.normalize(path.posix.join(path.posix.dirname(datei), pfad));
}

/** Alle Links einer Datei, die ins Leere gehen. `gibtEs(pfad)` sagt, ob es Datei oder Ordner im Repo gibt. */
export function pruefeText(datei, text, gibtEs) {
  return linkZiele(text).flatMap(({ zeile, ziel }) => {
    const pfad = pfadImRepo(datei, ziel);
    return pfad === null || gibtEs(pfad) ? [] : [`${datei}:${zeile}: ${ziel}`];
  });
}

/** Prüft alle verfolgten und neuen Markdown-Dateien des Repos. */
export function pruefeLinks(root = ROOT) {
  const git = spawnSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (git.status !== 0) throw new Error("git ls-files ging nicht: kein Git-Ordner?");
  const dateien = git.stdout.split("\0").filter((d) => d && fs.existsSync(path.join(root, d)));
  // Gegen die Liste von git, nicht gegen die Platte: Dort liegen auch Dateien, die nie ins Repo kommen (Ton, Karte),
  // und Windows nimmt es mit Groß und Klein nicht genau, GitHub schon.
  const vorhanden = new Set(["."]);
  for (const d of dateien) {
    for (let p = d; p !== "."; p = path.posix.dirname(p)) vorhanden.add(p);
  }
  const gibtEs = (pfad) => vorhanden.has(pfad.replace(/\/$/, ""));
  const texte = dateien.filter((d) => d.endsWith(".md") && !d.startsWith(ARCHIV));
  return { anzahl: texte.length, befunde: texte.flatMap((d) => pruefeText(d, fs.readFileSync(path.join(root, d), "utf8"), gibtEs)) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { anzahl, befunde } = pruefeLinks();
  for (const b of befunde) console.log(b);
  console.log(befunde.length ? `${befunde.length} Links gehen ins Leere.` : `Alle Links in ${anzahl} Markdown-Dateien treffen.`);
  process.exitCode = befunde.length ? 1 : 0;
}
