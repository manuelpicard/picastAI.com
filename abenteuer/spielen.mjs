#!/usr/bin/env node
// Die Staffel am Rechner durchspielen (Text, noch ohne Ton).
// Aufruf: node abenteuer/spielen.mjs [--tag 2] [--spieler 1..3] [--gute-nacht] [--neu] [--stand <Datei>]
// Tasten: 1 = Schwert, 2 = Schild, 3 = Laterne. Der erste Druck sagt an, was die Taste hier bedeutet,
// der zweite Druck auf dieselbe Taste entscheidet. Leere Eingabe = niemand drückt:
// Der Erzähler fragt einmal nach, dann entscheidet Kunibert selbst. Mit --gute-nacht entscheidet er sofort.
// Der Stand (was Kunibert aus früheren Tagen weiß) liegt in abenteuer/stand.json. --neu fängt von vorn an.
import { createInterface } from "node:readline";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { alleFolgen, ladeFolge, ladeStaffel, pruefeStaffel, absaetze, beginne, schritt, druecke, wissen, wissenVor, tagBeenden, naechsteFolge, leererStand, werIstDran, TASTEN } from "./folge.mjs";

const args = process.argv.slice(2);
const wert = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const spieler = Math.min(3, Math.max(1, Number(wert("--spieler")) || 1));
const guteNacht = args.includes("--gute-nacht");
const standDatei = wert("--stand") ?? join(dirname(fileURLToPath(import.meta.url)), "stand.json");

const staffel = ladeStaffel();
const folgen = alleFolgen().map(ladeFolge);
const fehler = pruefeStaffel(staffel, folgen);
if (fehler.length) { console.error(fehler.join("\n")); process.exit(1); }

let stand = !args.includes("--neu") && existsSync(standDatei) ? JSON.parse(readFileSync(standDatei, "utf8")) : leererStand();
const tag = Number(wert("--tag"));
const id = tag ? staffel.folgen[tag - 1] : naechsteFolge(staffel, stand);
if (!id) { console.log("Alle Folgen sind gespielt. Mit --tag <Nummer> einen Tag noch einmal erleben, mit --neu von vorn."); process.exit(0); }
const folge = folgen.find((f) => f.id === id);

const NAMEN = { schwert: "das Schwert", schild: "den Schild", laterne: "die Laterne" };
const GROSS = (t) => `${t[0].toUpperCase()}${t.slice(1)}`;
const rl = createInterface({ input: process.stdin });
const zeilen = rl[Symbol.asyncIterator](); // puffert auch Zeilen, die schon da sind (Eingabe aus einer Datei)
const frage = async () => {
  process.stdout.write("> ");
  const { value, done } = await zeilen.next();
  if (done) { console.log("\n(Eingabe zu Ende, der Tag ist nicht gespeichert.)"); process.exit(0); }
  return value.trim();
};

const lauf = beginne(folge, wissenVor(stand, folge.id));
console.log(`\nTag ${staffel.folgen.indexOf(id) + 1}: ${folge.titel}${folge.freigabe === "entwurf" ? " (Entwurf, nicht freigegeben)" : ""}\n`);
for (;;) {
  const k = folge.knoten[lauf.name];
  for (const a of absaetze(k, wissen(lauf))) console.log(`${a}\n`);
  if (k.ende) break;
  if (!k.wahl) { schritt(lauf); continue; }
  if (spieler > 1) console.log(`Jetzt entscheidet, wer ${NAMEN[werIstDran(lauf.tasten.length)]} trägt.`);
  console.log(k.frage);
  console.log(`  Tasten: ${TASTEN.filter((t) => k.wahl[t]).map((t) => `${TASTEN.indexOf(t) + 1} ${GROSS(t)}`).join(", ")}. Einmal drücken: hören, was die Taste hier bedeutet. Noch einmal: entscheiden.`);
  let ziel;
  let still = guteNacht ? 1 : 0;
  while (ziel === undefined) {
    const eingabe = guteNacht ? "" : await frage();
    if (eingabe === "") {
      if (still === 0) { still = 1; console.log(`${k.frage} (Niemand hat gedrückt. Noch einmal leer: Kunibert entscheidet selbst.)`); continue; }
      console.log("Kunibert überlegte einen Moment. Dann entschied er selbst.");
      ziel = schritt(lauf, undefined, { ohneWahl: true });
    } else {
      const druck = druecke(lauf, TASTEN[Number(eingabe) - 1]);
      if (druck.art === "ansage") console.log(`  ${GROSS(druck.taste)}: ${druck.sagt}`);
      if (druck.art === "entschieden") ziel = druck.ziel;
    }
  }
  console.log("");
}
rl.close();
stand = tagBeenden(stand, lauf);
writeFileSync(standDatei, `${JSON.stringify(stand, null, 2)}\n`);
const alles = [...wissenVor(stand, "999"), ...lauf.heute];
console.log("Was Kunibert jetzt weiß:");
for (const w of new Set(alles)) console.log(`  - ${staffel.wissen[w]}`);
