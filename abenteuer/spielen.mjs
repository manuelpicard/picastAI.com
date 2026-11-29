#!/usr/bin/env node
// Eine Folge am Rechner durchspielen (Text, noch ohne Ton).
// Aufruf: node abenteuer/spielen.mjs [Datei] [--spieler 1..3]
// Tasten: 1 = Schwert, 2 = Schild, 3 = Laterne, Eingabe = weiter.
import { createInterface } from "node:readline";
import { alleFolgen, ladeFolge, pruefeFolge, absaetze, schritt, werIstDran, TASTEN } from "./folge.mjs";

const args = process.argv.slice(2);
const iSpieler = args.indexOf("--spieler");
const spieler = iSpieler >= 0 ? Math.min(3, Math.max(1, Number(args[iSpieler + 1]) || 1)) : 1;
const datei = args.find((a, i) => !a.startsWith("--") && i !== iSpieler + 1) ?? alleFolgen()[0];
const folge = ladeFolge(datei);
const fehler = pruefeFolge(folge);
if (fehler.length) { console.error(fehler.join("\n")); process.exit(1); }

const NAMEN = { schwert: "das Schwert", schild: "das Schild", laterne: "die Laterne" };
const rl = createInterface({ input: process.stdin });
const zeilen = rl[Symbol.asyncIterator](); // puffert auch Zeilen, die schon da sind (Eingabe aus einer Datei)
const frage = async () => {
  process.stdout.write("> ");
  const { value, done } = await zeilen.next();
  if (done) { console.log("\n(Eingabe zu Ende.)"); process.exit(0); }
  return value;
};
const gemerkt = new Set();
let name = folge.start;
let wahlen = 0;
console.log(`\n${folge.titel}${folge.freigabe === "entwurf" ? " (Entwurf, nicht freigegeben)" : ""}\n`);
while (name) {
  const k = folge.knoten[name];
  for (const a of absaetze(k, gemerkt)) console.log(`${a}\n`);
  if (k.ende) break;
  if (k.wahl) {
    if (spieler > 1) console.log(`Jetzt entscheidet, wer ${NAMEN[werIstDran(wahlen)]} trägt.`);
    console.log(k.frage);
    for (const t of TASTEN) if (k.wahl[t]) console.log(`  ${TASTEN.indexOf(t) + 1} ${t[0].toUpperCase()}${t.slice(1)}: ${k.wahl[t].sagt}`);
    let ziel;
    while (ziel === undefined) ziel = schritt(folge, name, TASTEN[Number(await frage()) - 1], gemerkt);
    wahlen += 1;
    name = ziel;
    console.log("");
  } else {
    name = schritt(folge, name, undefined, gemerkt);
  }
}
rl.close();
