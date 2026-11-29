#!/usr/bin/env node
// Prüft alle Folgen in abenteuer/folgen und zeigt je Folge eine Zeile.
// Aufruf: node abenteuer/pruefen.mjs   (Rückgabe 1 bei Fehlern)
import { alleFolgen, ladeFolge, pruefeFolge, wege } from "./folge.mjs";

let rot = false;
for (const datei of alleFolgen()) {
  const folge = ladeFolge(datei);
  const fehler = pruefeFolge(folge);
  if (fehler.length) {
    rot = true;
    console.log(`FEHLER ${folge.id ?? datei}`);
    for (const f of fehler) console.log(`  - ${f}`);
    continue;
  }
  const alle = wege(folge);
  const zahlen = alle.map((w) => w.woerter);
  console.log(`OK ${folge.id} · ${folge.freigabe} · ${alle.length} Wege · ${Math.min(...zahlen)} bis ${Math.max(...zahlen)} Wörter je Weg`);
}
process.exit(rot ? 1 : 0);
