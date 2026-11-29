#!/usr/bin/env node
// Prüft die Staffel und alle Folgen in abenteuer/folgen und zeigt je Folge eine Zeile.
// Aufruf: node abenteuer/pruefen.mjs   (Rückgabe 1 bei Fehlern)
import { alleFolgen, ladeFolge, ladeStaffel, pruefeStaffel, wege, merkbar, ohneWirkung } from "./folge.mjs";

const staffel = ladeStaffel();
const folgen = alleFolgen().map(ladeFolge);
const fehler = pruefeStaffel(staffel, folgen);
if (fehler.length) {
  console.log(`FEHLER ${staffel.id}`);
  for (const f of fehler) console.log(`  - ${f}`);
  process.exit(1);
}
const bekannt = new Set();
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
