#!/usr/bin/env node
// Prüft jede Staffel und alle ihre Folgen und zeigt je Folge eine Zeile.
// Aufruf: node abenteuer/pruefen.mjs               alle Staffeln (Rückgabe 1 bei Fehlern)
//         node abenteuer/pruefen.mjs --staffel 2   nur Staffel 2
// Wo die Dateien einer Staffel liegen: staffelOrte in abenteuer/folge.mjs.
import { alleFolgen, ladeFolge, ladeStaffel, pruefeStaffel, wege, merkbar, ohneWirkung, staffeln, staffelOrte, staffelAus, mitnehmenVor } from "./folge.mjs";

let nummern;
try {
  nummern = process.argv.some((a) => a === "--staffel" || a.startsWith("--staffel=")) ? [staffelAus(process.argv).nummer] : staffeln();
  if (!nummern.length) throw new Error("keine Staffel gefunden (abenteuer/staffel-1.json fehlt)");
} catch (e) {
  console.log(`FEHLER ${e.message}`);
  process.exit(1);
}
let fehlerDa = false;
// Die IDs der Folgen sind über alle Staffeln verschieden: Die Kopien in abenteuer/freigaben/ heißen nach der ID.
const ids = new Map();
for (const n of staffeln()) for (const f of alleFolgen(staffelOrte(n).folgen).map(ladeFolge)) {
  if (ids.has(f.id) && ids.get(f.id) !== n) { console.log(`FEHLER ${f.id} steht in Staffel ${ids.get(f.id)} und in Staffel ${n}`); fehlerDa = true; }
  ids.set(f.id, n);
}
for (const n of nummern) {
  const orte = staffelOrte(n);
  const staffel = ladeStaffel(orte.staffel);
  const folgen = alleFolgen(orte.folgen).map(ladeFolge);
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
  for (const folge of folgen) {
    // Ohne Wissen und mit allem Wissen der Tage davor: die kürzesten und längsten Wege.
    const alle = [...wege(folge, []), ...wege(folge, [...bekannt])];
    const zahlen = alle.map((w) => w.woerter);
    console.log(`OK ${folge.id} · ${folge.freigabe} · ${wege(folge, []).length} Wege ohne Vorwissen · ${Math.min(...zahlen)} bis ${Math.max(...zahlen)} Wörter je Weg · merkt bis zu ${merkbar(folge).size} Dinge`);
    for (const w of merkbar(folge)) bekannt.add(w);
  }
  // Kein Fehler, aber gut zu wissen beim Schreiben: Was gemerkt wird und noch nirgends etwas ändert.
  const offen = ohneWirkung(staffel, folgen);
  if (offen.length) console.log(`Noch ohne Wirkung (ein späterer Tag soll danach fragen): ${offen.join(", ")}`);
}
if (fehlerDa) process.exit(1);
