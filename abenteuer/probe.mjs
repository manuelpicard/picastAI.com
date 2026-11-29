#!/usr/bin/env node
// Baut die Probe-Seite: eine einzelne HTML-Datei mit der Staffel und allen Folgen zum Durchklicken.
// Aufruf: node abenteuer/probe.mjs [Zieldatei] [--fassung "29.11.2026, 14:15"]
// Standardziel: abenteuer/probe.html (steht in .gitignore). Die Seite ist für Erwachsene zum Ausprobieren,
// nicht für Kinder: Sie zeigt auch Entwürfe. Vorlage: abenteuer/probe-vorlage.html.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { alleFolgen, ladeFolge, ladeStaffel, pruefeStaffel } from "./folge.mjs";

const HIER = dirname(fileURLToPath(import.meta.url));

/** JSON so, dass es in einem <script> stehen kann: kein "</script>" und kein "<!--" im Text. */
export const fuerScript = (x) => JSON.stringify(x).replace(/</g, "\\u003c");

export function baueProbe({ vorlage, staffel, folgen, fassung }) {
  const fehler = pruefeStaffel(staffel, folgen);
  if (fehler.length) throw new Error(`Die Staffel besteht die Prüfung nicht:\n${fehler.join("\n")}`);
  const nachId = new Map(folgen.map((f) => [f.id, f]));
  const reihe = staffel.folgen.map((id) => nachId.get(id));
  const teile = { __FASSUNG__: fuerScript(String(fassung)).slice(1, -1), __STAFFEL__: fuerScript(staffel), __FOLGEN__: fuerScript(reihe) };
  let seite = vorlage;
  for (const [marke, wert] of Object.entries(teile)) {
    if (seite.split(marke).length !== 2) throw new Error(`Die Vorlage braucht ${marke} genau einmal`);
    seite = seite.replace(marke, () => wert);
  }
  return seite;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const i = args.indexOf("--fassung");
  const fassung = i >= 0 ? args.splice(i, 2)[1] : new Date().toISOString().slice(0, 16).replace("T", " ");
  const ziel = args[0] ?? join(HIER, "probe.html");
  const seite = baueProbe({
    vorlage: readFileSync(join(HIER, "probe-vorlage.html"), "utf8"),
    staffel: ladeStaffel(),
    folgen: alleFolgen().map(ladeFolge),
    fassung,
  });
  writeFileSync(ziel, seite);
  console.log(`Probe-Seite geschrieben: ${ziel} (${seite.length} Zeichen, Fassung ${fassung})`);
}
