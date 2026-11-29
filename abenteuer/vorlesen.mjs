#!/usr/bin/env node
// Einen Weg durch eine Folge so ausgeben, wie man ihn hört. Für Lektorat und Hörprobe (docs/Abenteuer-Messlatte.md).
// Ohne Eingabe und ohne Stand-Datei: Was Kunibert schon weiß, kommt mit --weiss.
// Aufruf: node abenteuer/vorlesen.mjs --tag 2 --wege [--weiss gang,gezaehlt]              Übersicht aller Wege
//         node abenteuer/vorlesen.mjs --tag 2 --tasten schwert,laterne [--weiss …]        ein Weg im Wortlaut
//         node abenteuer/vorlesen.mjs --tag 2 --tasten schild,- --nur-gehoert             ohne die Ansagen der anderen Tasten
// Je Wahl eine Taste. "-" oder eine fehlende Taste heißt: Niemand drückt, es gilt ohne_wahl.
import { fileURLToPath } from "node:url";
import { alleFolgen, ladeFolge, ladeStaffel, absaetze, beginne, schritt, wissen, wege, TASTEN } from "./folge.mjs";

const GROSS = (t) => `${t[0].toUpperCase()}${t.slice(1)}`;

/**
 * Der Weg mit diesen Tasten als Zeilen. nurGehoert: nur, was ein Hörer auf diesem Weg hört
 * (die Frage, die Ansage der gedrückten Taste), ohne die Ansagen der anderen Tasten.
 * Rückgabe: { zeilen, tasten, woerter, heute }.
 */
export function vorlese(folge, tasten = [], vorher = [], { nurGehoert = false } = {}) {
  const lauf = beginne(folge, vorher);
  const zeilen = [];
  let woerter = 0;
  let wahl = 0;
  for (;;) {
    const k = folge.knoten[lauf.name];
    for (const a of absaetze(k, wissen(lauf))) { zeilen.push(a); woerter += a.split(/\s+/).length; }
    if (k.ende) break;
    if (!k.wahl) { schritt(lauf); continue; }
    const wunsch = tasten[wahl++];
    const still = wunsch === undefined || wunsch === "-";
    if (!still && !k.wahl[wunsch]) throw new Error(`Wahl ${wahl} (Knoten ${lauf.name}): Die Taste „${wunsch}“ gilt hier nicht.`);
    const taste = still ? k.ohne_wahl : wunsch;
    zeilen.push(`FRAGE: ${k.frage}`);
    for (const t of TASTEN.filter((x) => k.wahl[x] && (!nurGehoert || (x === taste && !still)))) zeilen.push(`  ${GROSS(t)}: ${k.wahl[t].sagt}`);
    zeilen.push(still ? `→ Niemand drückt. Kunibert entscheidet selbst (${GROSS(taste)}).` : `→ gedrückt: ${GROSS(taste)}`);
    schritt(lauf, still ? undefined : taste, { ohneWahl: still });
  }
  return { zeilen, tasten: lauf.tasten, woerter, heute: [...lauf.heute].sort() };
}

function haupt(args) {
  const wert = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
  const teile = (name) => (wert(name) ?? "").split(",").map((t) => t.trim()).filter(Boolean);
  const staffel = ladeStaffel();
  const tag = Number(wert("--tag")) || 1;
  const id = staffel.folgen[tag - 1];
  if (!id) { console.error(`Tag ${tag} gibt es nicht (Tage 1 bis ${staffel.folgen.length}).`); return 1; }
  const folge = alleFolgen().map(ladeFolge).find((f) => f.id === id);
  const vorher = teile("--weiss");
  const fremd = vorher.filter((w) => !(w in staffel.wissen));
  if (fremd.length) { console.error(`Unbekanntes Wissen: ${fremd.join(", ")} (Wörter stehen in abenteuer/staffel-1.json).`); return 1; }
  console.log(`Tag ${tag}: ${folge.titel} (${folge.freigabe})${vorher.length ? ` · Kunibert weiß schon: ${vorher.join(", ")}` : " · ohne Vorwissen"}\n`);
  if (args.includes("--wege")) {
    for (const w of wege(folge, vorher)) console.log(`${w.tasten.join(",") || "(keine Wahl)"} · ${w.woerter} Wörter · merkt: ${w.heute.join(", ") || "nichts"}`);
    return 0;
  }
  try {
    const weg = vorlese(folge, teile("--tasten"), vorher, { nurGehoert: args.includes("--nur-gehoert") });
    console.log(weg.zeilen.join("\n\n"));
    console.log(`\n(${weg.woerter} Wörter erzählt · Tasten: ${weg.tasten.join(", ") || "keine"} · am Abend neu gemerkt: ${weg.heute.join(", ") || "nichts"})`);
    return 0;
  } catch (fehler) {
    console.error(fehler.message);
    return 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(haupt(process.argv.slice(2)));
