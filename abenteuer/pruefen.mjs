#!/usr/bin/env node
// Prüft jede Staffel und alle ihre Folgen und zeigt je Folge eine Zeile.
// Aufruf: node abenteuer/pruefen.mjs               alle Staffeln (Rückgabe 1 bei Fehlern)
//         node abenteuer/pruefen.mjs --staffel 2   nur Staffel 2
// Wo die Dateien einer Staffel liegen: staffelOrte in abenteuer/folge.mjs.
import { alleFolgen, erspielt, ladeFolge, ladeStaffel, pruefeStaffel, wege, merkbar, MAX_KLAENGE_JE_WEG, ohneWirkung, staffeln, staffelOrte, staffelAus, mitnehmenVor } from "./folge.mjs";
import { leseSchalter } from "./schalter.mjs";

let nummern;
let fehlerDa = false;
const melde = (text) => { console.log(`FEHLER ${text}`); fehlerDa = true; };
/** Alle Folgen einer Staffel und die Meldungen zu Dateien mit einem Tippfehler im JSON. */
function folgenVon(n) {
  const folgen = [], kaputt = [];
  for (const d of alleFolgen(staffelOrte(n).folgen)) try { folgen.push(ladeFolge(d)); } catch (e) { kaputt.push(e.message); }
  return { folgen, kaputt };
}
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
for (const n of staffeln()) for (const f of folgenVon(n).folgen) {
  if (ids.has(f.id) && ids.get(f.id) !== n) melde(`${f.id} steht in Staffel ${ids.get(f.id)} und in Staffel ${n}`);
  ids.set(f.id, n);
}
for (const n of nummern) {
  const orte = staffelOrte(n);
  // Staffel n ≥ 2: Was die Staffel davor mitgibt (mitnehmen), gilt vom ersten Tag an als bekannt.
  let staffel, mitgenommen;
  try { staffel = ladeStaffel(orte.staffel); mitgenommen = mitnehmenVor(n); } catch (e) { melde(e.message); continue; }
  const { folgen, kaputt } = folgenVon(n);
  // Fehlt eine Folge, meldet die Prüfung der Staffel lauter Folgefehler. Darin ginge die Ursache unter.
  if (kaputt.length) { for (const k of kaputt) melde(k); console.log(`  Staffel ${n} ist erst geprüft, wenn das behoben ist.`); continue; }
  if (nummern.length > 1) console.log(`Staffel ${n} (${staffel.id}): ${folgen.length} Folgen`);
  const fehler = pruefeStaffel(staffel, folgen, { mitgenommen });
  if (fehler.length) {
    melde(staffel.id);
    for (const f of fehler) console.log(`  - ${f}`);
    continue;
  }
  const bekannt = new Set(mitgenommen);
  const gespielt = erspielt(staffel, folgen, { mitgenommen });
  for (const folge of folgen) {
    // Ohne Wissen und mit allem Wissen der Tage davor, und dazu, was beim Durchspielen der Staffel wirklich vorkommt.
    const ohne = wege(folge, []);
    const alle = [...ohne, ...wege(folge, [...bekannt])];
    const zahlen = alle.map((w) => w.woerter);
    const e = gespielt.get(folge.id);
    console.log(`OK ${folge.id} · ${folge.freigabe} · ${ohne.length} Wege ohne Vorwissen · ${Math.min(...zahlen)} bis ${Math.max(...zahlen)} Wörter je Weg ohne und mit allem Vorwissen, beim Durchspielen etwa ${e.min} bis ${e.max} · merkt bis zu ${merkbar(folge).size} Dinge`);
    if (e.klaenge > MAX_KLAENGE_JE_WEG) melde(`${folge.id}: ${e.klaenge} Klänge auf dem Weg --tasten ${e.tasten.join(",")}${e.vorher.length ? ` --weiss ${e.vorher.join(",")}` : ""} (beim Durchspielen der Staffel), höchstens ${MAX_KLAENGE_JE_WEG}`);
    for (const w of merkbar(folge)) bekannt.add(w);
  }
  // Kein Fehler, aber gut zu wissen beim Schreiben: Was gemerkt wird und noch nirgends etwas ändert.
  const offen = ohneWirkung(staffel, folgen);
  if (offen.length) console.log(`Noch ohne Wirkung (ein späterer Tag soll danach fragen): ${offen.join(", ")}`);
}
if (fehlerDa) process.exit(1);
