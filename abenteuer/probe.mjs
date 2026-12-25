#!/usr/bin/env node
// Baut die Probe-Seite: eine einzelne HTML-Datei mit der Staffel und allen Folgen zum Durchklicken.
// Aufruf: node abenteuer/probe.mjs [Zieldatei] [--fassung "29.11.2026, 14:15"] [--staffel <n>]
// --staffel <n>: diese Staffel (ohne: die höchste Staffel, in der schon eine Folge steht; staffelAus in folge.mjs).
// Staffel n ≥ 2: Die Seite bietet die Wörter aus mitnehmen der Staffel davor zum Ankreuzen an (was Kunibert mitbringt).
// Standardziel: abenteuer/probe.html (steht in .gitignore). Die Seite ist für Erwachsene zum Ausprobieren,
// nicht für Kinder: Sie zeigt auch Entwürfe. Vorlage: abenteuer/probe-vorlage.html.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { alleFolgen, ladeFolge, ladeStaffel, pruefeStaffel, staffelAus, staffelOrte, mitnehmenVor, titelSatz, tageGeplant, letzterVersuch, behaltenWoerter } from "./folge.mjs";
import { leseSchalter, SchalterFehler } from "./schalter.mjs";

const HIER = dirname(fileURLToPath(import.meta.url));

/** JSON so, dass es in einem <script> stehen kann: kein "</script>" und kein "<!--" im Text. */
export const fuerScript = (x) => JSON.stringify(x).replace(/</g, "\\u003c");

/**
 * Baut die Seite. davor: die Staffel davor (Staffel n ≥ 2). Dann stehen in den Daten der Seite die Wörter aus ihrem
 * mitnehmen mit ihrem Satz (aus_staffel_davor), und die Prüfung kennt sie vom ersten Tag an. Ohne: wie bisher.
 * nummer: die Nummer der Staffel für die Kopfzeile. Dazu kommt je Folge ihre Tagesansage (ansagen, titelSatz).
 * geplant: so viele Tage bekommt die Staffel (tageGeplant). Ist sie ganz da, steht dazu in den Daten, welcher Tag
 * wiederkommt, bis Kunibert gewinnt, und was er dabei behält (versuch und behalten, wie auf der Karte, Format 12).
 */
export function baueProbe({ vorlage, staffel, folgen, fassung, davor, nummer = 1, geplant = 0 }) {
  const mitgenommen = [...new Set(davor?.mitnehmen ?? [])].sort();
  const fehler = pruefeStaffel(staffel, folgen, { mitgenommen });
  if (fehler.length) throw new Error(`Die Staffel besteht die Prüfung nicht:\n${fehler.join("\n")}`);
  const nachId = new Map(folgen.map((f) => [f.id, f]));
  const reihe = staffel.folgen.map((id) => nachId.get(id));
  const versuch = letzterVersuch(staffel, reihe, geplant);
  const teile = { __FASSUNG__: fuerScript(String(fassung)).slice(1, -1), __STAFFEL__: fuerScript({ ...staffel, nummer, versuch, behalten: behaltenWoerter(reihe, versuch), ansagen: Object.fromEntries(reihe.map((f) => [f.id, titelSatz(staffel, f)])), ...(mitgenommen.length ? { aus_staffel_davor: Object.fromEntries(mitgenommen.map((w) => [w, staffel.wissen?.[w] ?? davor.wissen?.[w] ?? w])) } : {}) }), __FOLGEN__: fuerScript(reihe) };
  let seite = vorlage;
  for (const [marke, wert] of Object.entries(teile)) {
    if (seite.split(marke).length !== 2) throw new Error(`Die Vorlage braucht ${marke} genau einmal`);
    seite = seite.replace(marke, () => wert);
  }
  return seite;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    const sch = leseSchalter(process.argv.slice(2), { mitWert: ["fassung", "staffel"], frei: 1, skript: "abenteuer/probe.mjs" });
    const fassung = sch.werte.fassung ?? new Date().toISOString().slice(0, 16).replace("T", " ");
    const orte = staffelAus(sch.argv, undefined, { mitFolgen: true });
    const ziel = sch.frei[0] ?? join(HIER, "probe.html");
    if (!/\.html?$/i.test(ziel)) throw new SchalterFehler(`Die Zieldatei endet auf .html, nicht „${ziel}“.`);
    const seite = baueProbe({
      vorlage: readFileSync(join(HIER, "probe-vorlage.html"), "utf8"),
      staffel: ladeStaffel(orte.staffel),
      folgen: alleFolgen(orte.folgen).map(ladeFolge),
      fassung,
      nummer: orte.nummer,
      geplant: tageGeplant(orte.nummer),
      davor: orte.nummer > 1 && mitnehmenVor(orte.nummer).length ? ladeStaffel(staffelOrte(orte.nummer - 1).staffel) : undefined,
    });
    writeFileSync(ziel, seite);
    console.log(`Probe-Seite geschrieben: ${ziel} (Staffel ${orte.nummer}, ${seite.length} Zeichen, Fassung ${fassung})`);
  } catch (e) { console.error(e.message); process.exit(1); }
}
