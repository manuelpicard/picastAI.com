#!/usr/bin/env node
// Einen Weg durch eine Folge so ausgeben, wie man ihn hört. Für Lektorat und Hörprobe (docs/Abenteuer-Messlatte.md).
// Ohne Eingabe und ohne Stand-Datei: Was Kunibert schon weiß, kommt mit --weiss.
// Aufruf: node abenteuer/vorlesen.mjs --tag 2 --wege [--weiss gang,gezaehlt]              Übersicht aller Wege
//         node abenteuer/vorlesen.mjs --tag 2 --tasten schwert,laterne [--weiss …]        ein Weg im Wortlaut
//         node abenteuer/vorlesen.mjs --tag 2 --tasten schild,- --nur-gehoert             nur, was ein Hörer hört (für die Hörprobe)
// --nur-gehoert lässt alles weg, was ein Hörer nicht hört: die Ansagen der anderen Tasten, „(entwurf)“, das Vorwissen
// als Kennwörter, die Taste, die ohne Druck gilt, und die Schlusszeile mit dem, was Kunibert gemerkt hat. Sonst stünde
// in der Ausgabe schon die Antwort auf die Frage der Hörprobe: „Was weiß Kunibert jetzt?“
// Je Wahl eine Taste. "-", "warten" oder eine fehlende Taste heißt: Niemand drückt, Kunibert wartet ab (Weg "warten").
import { fileURLToPath } from "node:url";
import { alleFolgen, ladeFolge, ladeStaffel, absaetze, beginne, schritt, wissen, wege, TASTEN, TAKT, WARTEN, ohneDruck } from "./folge.mjs";
import { KUNIBERT_ENTSCHEIDET } from "./ton.mjs";

const GROSS = (t) => `${t[0].toUpperCase()}${t.slice(1)}`;

/**
 * Der Weg mit diesen Tasten als Zeilen. nurGehoert: nur, was ein Hörer auf diesem Weg hört
 * (die Frage, die Ansage der gedrückten Taste), ohne die Ansagen der anderen Tasten. Drückt niemand, hört er die Frage
 * noch einmal, dann wartet Kunibert ab (der Weg "warten"; eine Folge ohne ihn: der feste Satz des Erzählers, aber nicht,
 * welche Taste gilt). So macht es spielen.mjs.
 * Es ist der Weg für einen Hörer allein: Bei mehreren Spielern sagt spielen.mjs vor jeder Frage noch, wer entscheidet.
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
    if (k.takt) {
      // Im Takt drücken: als „Taste“ steht zu_frueh, im_takt oder abgewartet ("-" oder nichts: abgewartet).
      const wunsch = tasten[wahl++];
      const ausgang = Object.values(TAKT).includes(wunsch) ? wunsch : TAKT.weiter;
      if (wunsch !== undefined && wunsch !== "-" && wunsch !== ausgang) throw new Error(`Takt ${wahl} (Knoten ${lauf.name}): „${wunsch}“ gilt hier nicht (zu_frueh, im_takt, abgewartet).`);
      const text = (a) => (typeof a === "string" ? a : a.text);
      zeilen.push(`TAKT: ${k.takt.frage}`, `  (vorher) ${text(k.takt.vorher)}`, `  (Fenster) ${text(k.takt.fenster)}`, `→ ${ausgang === TAKT.frueh ? "zu früh gedrückt" : ausgang === TAKT.ziel ? "im Takt gedrückt" : "niemand drückt, abgewartet"}`);
      schritt(lauf, ausgang);
      continue;
    }
    if (!k.wahl) { schritt(lauf); continue; }
    const wunsch = tasten[wahl++];
    const still = wunsch === undefined || wunsch === "-" || wunsch === WARTEN;
    if (!still && !k.wahl[wunsch]) throw new Error(`Wahl ${wahl} (Knoten ${lauf.name}): Die Taste „${wunsch}“ gilt hier nicht.`);
    const taste = still ? ohneDruck(k) : wunsch;
    zeilen.push(`FRAGE: ${k.frage}`);
    for (const t of TASTEN.filter((x) => k.wahl[x] && (!nurGehoert || (x === taste && !still)))) zeilen.push(`  ${GROSS(t)}: ${k.wahl[t].sagt}`);
    if (!still) zeilen.push(`→ gedrückt: ${GROSS(taste)}`);
    else if (taste === WARTEN) zeilen.push(`→ Niemand drückt. Der Erzähler fragt noch einmal: ${k.frage}`, nurGehoert ? "→ Wieder drückt niemand." : "→ Wieder drückt niemand. Kunibert wartet ab.");
    else if (nurGehoert) zeilen.push(`→ Niemand drückt. Der Erzähler fragt noch einmal: ${k.frage}`, `→ Wieder drückt niemand. Der Erzähler sagt: ${KUNIBERT_ENTSCHEIDET}`);
    else zeilen.push(`→ Niemand drückt. Kunibert entscheidet selbst (${GROSS(taste)}).`);
    schritt(lauf, still ? undefined : taste, { ohneWahl: still });
  }
  return { zeilen, tasten: lauf.tasten, woerter, heute: [...lauf.heute].sort() };
}

/**
 * Der ganze Text, den der Aufruf für einen Weg ausgibt: Kopfzeile, Weg, Schlusszeile. Mit nurGehoert steht in der
 * Kopfzeile nur der Titel, und die Schlusszeile fehlt: Was Kunibert gemerkt hat, soll der Hörer selbst sagen.
 */
export function ausgabe(tag, folge, tasten = [], vorher = [], { nurGehoert = false } = {}) {
  const weg = vorlese(folge, tasten, vorher, { nurGehoert });
  const kopf = nurGehoert ? `Tag ${tag}: ${folge.titel}` : kopfzeile(tag, folge, vorher);
  const schluss = `(${weg.woerter} Wörter erzählt · Tasten: ${weg.tasten.join(", ") || "keine"} · am Abend neu gemerkt: ${weg.heute.join(", ") || "nichts"})`;
  return [kopf, "", weg.zeilen.join("\n\n"), ...(nurGehoert ? [] : ["", schluss])].join("\n");
}

const kopfzeile = (tag, folge, vorher) => `Tag ${tag}: ${folge.titel} (${folge.freigabe})${vorher.length ? ` · Kunibert weiß schon: ${vorher.join(", ")}` : " · ohne Vorwissen"}`;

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
  if (args.includes("--wege")) {
    console.log(`${kopfzeile(tag, folge, vorher)}\n`);
    for (const w of wege(folge, vorher)) console.log(`${w.tasten.join(",") || "(keine Wahl)"} · ${w.woerter} Wörter · merkt: ${w.heute.join(", ") || "nichts"}`);
    return 0;
  }
  try {
    console.log(ausgabe(tag, folge, teile("--tasten"), vorher, { nurGehoert: args.includes("--nur-gehoert") }));
    return 0;
  } catch (fehler) {
    console.error(fehler.message);
    return 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(haupt(process.argv.slice(2)));
