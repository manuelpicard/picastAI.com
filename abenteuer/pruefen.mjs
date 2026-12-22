#!/usr/bin/env node
// Prüft jede Staffel und alle ihre Folgen und zeigt je Folge eine Zeile.
// Aufruf: node abenteuer/pruefen.mjs               alle Staffeln (Rückgabe 1 bei Fehlern)
//         node abenteuer/pruefen.mjs --staffel 2   nur Staffel 2
// Wo die Dateien einer Staffel liegen: staffelOrte in abenteuer/folge.mjs.
import { alleFolgen, erspielt, ladeFolge, ladeStaffel, pruefeStaffel, wege, merkbar, MAX_KLAENGE_JE_WEG, ohneWirkung, staffeln, staffelOrte, staffelAus, mitnehmenVor } from "./folge.mjs";
import { leseSchalter } from "./schalter.mjs";

let nummern;
const kaputt = new Set();
/** Alle Folgen einer Staffel. Eine Datei mit einem Tippfehler im JSON ist ein Fehler dieser Staffel, kein Absturz. */
const folgenVon = (n) => alleFolgen(staffelOrte(n).folgen).flatMap((d) => {
  try { return [ladeFolge(d)]; } catch (e) { if (!kaputt.has(d)) console.log(`FEHLER ${e.message}`); kaputt.add(d); fehlerDa = true; return []; }
});
let fehlerDa = false;
try {
  const sch = leseSchalter(process.argv.slice(2), { mitWert: ["staffel"], skript: "abenteuer/pruefen.mjs" });
  nummern = sch.an.has("staffel") ? [staffelAus(sch.argv).nummer] : staffeln();
  if (!nummern.length) throw new Error("keine Staffel gefunden (abenteuer/staffel-1.json fehlt)");
} catch (e) {
  console.log(`FEHLER ${e.message}`);
  process.exit(1);
}
// Die IDs der Folgen sind über alle Staffeln verschieden: Die Kopien in abenteuer/freigaben/ heißen nach der ID.
const ids = new Map();
for (const n of staffeln()) for (const f of folgenVon(n)) {
  if (ids.has(f.id) && ids.get(f.id) !== n) { console.log(`FEHLER ${f.id} steht in Staffel ${ids.get(f.id)} und in Staffel ${n}`); fehlerDa = true; }
  ids.set(f.id, n);
}
for (const n of nummern) {
  const orte = staffelOrte(n);
  let staffel;
  try { staffel = ladeStaffel(orte.staffel); } catch (e) { console.log(`FEHLER ${e.message}`); fehlerDa = true; continue; }
  const folgen = folgenVon(n);
  if (nummern.length > 1) console.log(`Staffel ${n} (${staffel.id}): ${folgen.length} Folgen`);
  // Staffel n ≥ 2: Was die Staffel davor mitgibt (mitnehmen), gilt vom ersten Tag an als bekannt.
  const mitgenommen = mitnehmenVor(n);
  const fehler = pruefeStaffel(staffel, folgen, { mitgenommen });
  if (fehler.length) {
    console.log(`FEHLER ${staffel.id}`);
    for (const f of fehler) console.log(`  - ${f}`);
    fehlerDa = true;
    continue;
  }
  const bekannt = new Set(mitgenommen);
  const gespielt = erspielt(staffel, folgen, { mitgenommen });
  for (const folge of folgen) {
    // Ohne Wissen und mit allem Wissen der Tage davor, und dazu, was beim Durchspielen der Staffel wirklich vorkommt.
    const ohne = wege(folge, []);
    const alle = [...ohne, ...wege(folge, [...bekannt])];
    const zahlen = alle.map((w) => w.woerter);
    console.log(`OK ${folge.id} · ${folge.freigabe} · ${ohne.length} Wege ohne Vorwissen · ${Math.min(...zahlen)} bis ${Math.max(...zahlen)} Wörter je Weg ohne und mit allem Vorwissen, beim Durchspielen ${gespielt.get(folge.id).min} bis ${gespielt.get(folge.id).max} · merkt bis zu ${merkbar(folge).size} Dinge`);
    const e = gespielt.get(folge.id);
    if (e.klaenge > MAX_KLAENGE_JE_WEG) { console.log(`FEHLER ${folge.id}: ${e.klaenge} Klänge auf dem Weg ${e.tasten.join(",")} (beim Durchspielen der Staffel), höchstens ${MAX_KLAENGE_JE_WEG}`); fehlerDa = true; }
    for (const w of merkbar(folge)) bekannt.add(w);
  }
  // Kein Fehler, aber gut zu wissen beim Schreiben: Was gemerkt wird und noch nirgends etwas ändert.
  const offen = ohneWirkung(staffel, folgen);
  if (offen.length) console.log(`Noch ohne Wirkung (ein späterer Tag soll danach fragen): ${offen.join(", ")}`);
}
if (fehlerDa) process.exit(1);
