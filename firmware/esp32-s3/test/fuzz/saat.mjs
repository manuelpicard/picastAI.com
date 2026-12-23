#!/usr/bin/env node
// Saat für fuzz.sh: ein paar gültige Eingaben, von denen der Fuzzer ausgeht.
// Aufruf: node saat.mjs <Arbeitsordner>   (erwartet dort karte/ und karte-2/ von abenteuer/karte.mjs, wie fuzz.sh sie baut)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..");
const { packe, packeStaffeln } = await import(join(REPO, "abenteuer", "karte.mjs"));
const klein = await import(join(REPO, "abenteuer", "test-folge-format-5.mjs"));
const zwei = await import(join(REPO, "abenteuer", "test-staffeln.mjs"));

const ordner = process.argv[2];
if (!ordner) {
  console.error("Aufruf: node saat.mjs <Arbeitsordner>");
  process.exit(2);
}
const abenteuer = join(ordner, "korpus-abenteuer");
const stand = join(ordner, "korpus-stand");
mkdirSync(abenteuer, { recursive: true });
mkdirSync(stand, { recursive: true });

// Karten: die kleine Test-Folge (wenige hundert Byte, gut zum Verändern), zwei kleine Test-Staffeln auf einer Karte
// (Wissen geht mit, der letzte Tag kommt wieder, bis Kunibert gewinnt), die echte Staffel 1 und zwei kleine Karten
// mit einem Takt („im richtigen Moment drücken“; den gibt es in den echten Folgen noch nicht). Die Takt-Karten
// schreibt test/takt-karte.mjs nach <Arbeitsordner>/takt (fuzz.sh ruft es vorher auf).
// Dazu zwei Karten mit einem Kreis, wie ihn nur eine beschädigte Karte hat (pruefen.mjs lässt ihn nicht zu, packe
// schon): einmal ohne Ton (das Gerät merkt es sofort, lauf.fehler), einmal mit Ton (die Grenze der Schritte je Tag).
const kreis = (name, b) => packe(
  { folgen: [`001-${name}`], figuren: { kunibert: "x" }, klaenge: {}, wissen: {}, dabei: [] },
  [{ id: `001-${name}`, titel: "Kreis", freigabe: "entwurf", start: "a",
    knoten: { a: { text: ["Los."], weiter: "b" }, b, c: { text: [], weiter: "b" }, ende: { text: ["Abend."], ende: true } } }],
).daten;
const karten = {
  klein: packe(klein.staffel, [klein.folge]).daten,
  staffeln: packeStaffeln([
    { staffel: zwei.staffel1, folgen: zwei.folgen1 },
    { staffel: zwei.staffel2, folgen: zwei.folgen2, mitgenommen: zwei.staffel1.mitnehmen, versuch: zwei.staffel2.folgen.at(-1) },
  ]).daten,
  staffel: readFileSync(join(ordner, "karte", "KUNIBERT", "STAFFEL.KB")),
  takt: readFileSync(join(ordner, "takt", "KUNIBERT", "STAFFEL.KB")),
  "takt-ende": readFileSync(join(ordner, "takt", "takt-ende", "KUNIBERT", "STAFFEL.KB")),
  "kreis-still": kreis("kreis-still", { text: [], weiter: "c" }),
  "kreis-laut": kreis("kreis-laut", { text: ["Immer wieder."], weiter: "c" }),
};
// Züge: nichts drücken; reihum jede Taste zweimal; „Noch einmal“ und „dabei“ dazwischen; drücken, während erzählt wird.
const zuege = {
  niemand: [],
  tasten: [0, 0, 1, 1, 2, 2, 0, 0, 1, 1, 2, 2, 0, 0, 1, 1],
  alles: [4, 5, 0, 3, 0, 4, 1, 1, 5, 2, 3, 3, 2, 2, 0x10, 0x11, 0x12, 0x24, 0x25, 0, 0],
};
let n = 0;
const saat = (name, art, z, karte) => {
  writeFileSync(join(abenteuer, name), Buffer.concat([Buffer.from([art, z.length, ...z]), karte]));
  n++;
};
for (const [name, karte] of Object.entries(karten)) {
  for (const [wie, z] of Object.entries(zuege)) {
    for (const art of [0, 2, 0x80]) saat(`${name}-${wie}-${art}`, art, z, karte);
  }
}
// Im Takt: ein Druck, während das i-te Stück läuft (zu früh, im Fenster, zu spät).
for (const name of ["takt", "takt-ende"]) {
  for (let i = 0; i < 8; i++) saat(`${name}-druck-${i}`, 0, [...Array(i).fill(0x30), 0x10 + (i % 3)], karten[name]);
}

// Stand: so, wie das Gerät ihn schreibt (je Tag eine Zeile mit den Wörtern), dazu der Kopf einer Tondatei. Zur Karte mit
// zwei Staffeln: Dort rechnet das Gerät auch aus, was Kunibert mitbringt.
const inhalt = JSON.parse(readFileSync(join(ordner, "karte-2", "inhalt.json"), "utf8"));
const zeilen = inhalt.folgen.map((f, i) => `${f.id}: ${inhalt.woerter.slice(i * 3, i * 3 + 4).join(" ")}\n`);
writeFileSync(join(stand, "leer"), "#ENDE\n");
writeFileSync(join(stand, "ein-tag"), `${zeilen[0]}#ENDE\n`);
writeFileSync(join(stand, "alle-tage"), `${zeilen.join("")}#ENDE\n`);
writeFileSync(join(stand, "halb"), zeilen.join("").slice(0, 70));
const wav = Buffer.alloc(48);
wav.write("RIFF", 0, "latin1"); wav.writeUInt32LE(40, 4); wav.write("WAVEfmt ", 8, "latin1"); wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(24000, 24); wav.writeUInt32LE(48000, 28);
wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36, "latin1"); wav.writeUInt32LE(4, 40);
writeFileSync(join(stand, "tondatei"), wav);
console.log(`Saat: ${n} Karten mit Zügen, 5 Texte.`);
