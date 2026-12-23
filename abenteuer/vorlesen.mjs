#!/usr/bin/env node
// Einen Weg durch eine Folge so ausgeben, wie man ihn hört. Für Lektorat und Hörprobe (docs/Abenteuer-Messlatte.md).
// Ohne Eingabe und ohne Stand-Datei: Was Kunibert schon weiß, kommt mit --weiss.
// Aufruf: node abenteuer/vorlesen.mjs --tag 2 --wege [--weiss gang,gezaehlt]              Übersicht aller Wege
//         node abenteuer/vorlesen.mjs --tag 2 --tasten schwert,laterne [--weiss …]        ein Weg im Wortlaut
//         node abenteuer/vorlesen.mjs --tag 2 --tasten schild,- --nur-gehoert             nur, was ein Hörer hört (für die Hörprobe)
//         node abenteuer/vorlesen.mjs --tag 1 --gute-nacht [--nur-gehoert]                der Tag im Gute-Nacht-Modus
// --nur-gehoert lässt alles weg, was ein Hörer nicht hört: die Ansagen der anderen Tasten, „(entwurf)“, das Vorwissen
// als Kennwörter, die Taste, die ohne Druck gilt, und die Schlusszeile mit dem, was Kunibert gemerkt hat. Sonst stünde
// in der Ausgabe schon die Antwort auf die Frage der Hörprobe: „Was weiß Kunibert jetzt?“ Beim Takt fehlt nach einem
// zu frühen Druck das Fenster: Wer zu früh drückt, hört es nicht mehr.
// Je Wahl eine Taste. "-", "warten" oder eine fehlende Taste heißt: Niemand drückt, Kunibert wartet ab (Weg "warten").
// Vorher fragt der Erzähler einmal nach: mit der "nachfrage" der Wahl, sonst mit der Frage.
// --gute-nacht: der Tag, wie er im Gute-Nacht-Modus klingt. Niemand drückt, Kunibert entscheidet an jeder Wahl selbst
// (ohne_wahl, mit dem festen Satz), es gibt keine Nachfrage, und Absätze mit der Bedingung "gute_nacht" richten sich
// danach. --tasten gilt dann nicht.
// --staffel <n>: ein Tag dieser Staffel (ohne: die höchste Staffel, in der schon eine Folge steht; staffelAus in folge.mjs).
// --tag ohne Nummer oder mit einem Tag, den es nicht gibt, ist ein Fehler (ohne --tag: Tag 1).
// Staffel n ≥ 2: --weiss nimmt auch die Wörter aus mitnehmen der Staffel davor (was Kunibert aus ihr mitbringen kann,
// mitnehmenVor in folge.mjs), zum Beispiel --staffel 2 --tag 1 --weiss pferd. --wurzel <Ordner>: Staffeln aus einem
// anderen Ordner (für die Tests).
import { fileURLToPath } from "node:url";
import { basename } from "node:path";
import { alleFolgen, ladeFolge, ladeStaffel, absaetzeImLauf, beginne, schritt, nachfrage, wege, TASTEN, TAKT, WARTEN, ohneDruck, staffelAus, mitnehmenVor, titelSatz } from "./folge.mjs";
import { leseSchalter, SchalterFehler } from "./schalter.mjs";
import { KUNIBERT_ENTSCHEIDET } from "./ton.mjs";

const GROSS = (t) => `${t[0].toUpperCase()}${t.slice(1)}`;

/**
 * Der Weg mit diesen Tasten als Zeilen. nurGehoert: nur, was ein Hörer auf diesem Weg hört
 * (die Frage, die Ansage der gedrückten Taste), ohne die Ansagen der anderen Tasten. Drückt niemand, hört er die
 * Nachfrage der Wahl (ohne eigene Nachfrage: die Frage noch einmal), dann wartet Kunibert ab (der Weg "warten"; eine
 * Folge ohne ihn: der feste Satz des Erzählers, aber nicht, welche Taste gilt). Beim Takt fehlt nach einem zu frühen
 * Druck das Fenster. So macht es spielen.mjs (abenteuer/spielen.test.mjs vergleicht beide).
 * guteNacht: der Tag im Gute-Nacht-Modus. Niemand drückt (Tasten gelten nicht), nach jeder Frage sagt der Erzähler den
 * festen Satz, und Kunibert geht den Weg "ohne_wahl". Keine Nachfrage. Beim Takt drückt niemand: abgewartet.
 * Es ist der Weg für einen Hörer allein: Bei mehreren Spielern sagt spielen.mjs vor jeder Frage noch, wer entscheidet.
 * Rückgabe: { zeilen, tasten, woerter, heute }.
 */
export function vorlese(folge, tasten = [], vorher = [], { nurGehoert = false, guteNacht = false } = {}) {
  if (guteNacht && tasten.length) throw new Error("Im Gute-Nacht-Modus drückt niemand: --tasten gilt dort nicht.");
  const lauf = beginne(folge, vorher, { guteNacht });
  const zeilen = [];
  let woerter = 0;
  let wahl = 0;
  for (;;) {
    const k = folge.knoten[lauf.name];
    for (const a of absaetzeImLauf(lauf)) { zeilen.push(a); woerter += a.split(/\s+/).length; }
    if (k.ende) break;
    if (k.takt) {
      // Im Takt drücken: als „Taste“ steht zu_frueh, im_takt oder abgewartet ("-" oder nichts: abgewartet).
      const wunsch = tasten[wahl++];
      const ausgang = Object.values(TAKT).includes(wunsch) ? wunsch : TAKT.weiter;
      if (wunsch !== undefined && wunsch !== "-" && wunsch !== ausgang) throw new Error(`Takt ${wahl} (Knoten ${lauf.name}): „${wunsch}“ gilt hier nicht (zu_frueh, im_takt, abgewartet).`);
      const text = (a) => (typeof a === "string" ? a : a.text);
      // Wer zu früh drückt, hört das Fenster nicht mehr: Mit nurGehoert fehlt es dann (so macht es spielen.mjs).
      const fenster = nurGehoert && ausgang === TAKT.frueh ? [] : [`  (Fenster) ${text(k.takt.fenster)}`];
      zeilen.push(`TAKT: ${k.takt.frage}`, `  (vorher) ${text(k.takt.vorher)}`, ...fenster, `→ ${ausgang === TAKT.frueh ? "zu früh gedrückt" : ausgang === TAKT.ziel ? "im Takt gedrückt" : "niemand drückt, abgewartet"}`);
      schritt(lauf, ausgang);
      continue;
    }
    if (!k.wahl) { schritt(lauf); continue; }
    if (guteNacht) {
      // Gute Nacht: die Frage, dann gleich der feste Satz. Welche Taste gilt, hört niemand.
      const taste = ohneDruck(k, { guteNacht });
      zeilen.push(`FRAGE: ${k.frage}`);
      if (!nurGehoert) zeilen.push(`  ${GROSS(taste)}: ${k.wahl[taste].sagt}`);
      zeilen.push(nurGehoert ? `→ Gute Nacht: Niemand muss drücken. Der Erzähler sagt: ${KUNIBERT_ENTSCHEIDET}` : `→ Gute Nacht: Niemand muss drücken. Der Erzähler sagt: ${KUNIBERT_ENTSCHEIDET} (${GROSS(taste)})`);
      schritt(lauf, undefined, { ohneWahl: true });
      continue;
    }
    const wunsch = tasten[wahl++];
    const still = wunsch === undefined || wunsch === "-" || wunsch === WARTEN;
    if (!still && !k.wahl[wunsch]) throw new Error(`Wahl ${wahl} (Knoten ${lauf.name}): Die Taste „${wunsch}“ gilt hier nicht.`);
    const taste = still ? ohneDruck(k) : wunsch;
    zeilen.push(`FRAGE: ${k.frage}`);
    for (const t of TASTEN.filter((x) => k.wahl[x] && (!nurGehoert || (x === taste && !still)))) zeilen.push(`  ${GROSS(t)}: ${k.wahl[t].sagt}`);
    if (!still) zeilen.push(`→ gedrückt: ${GROSS(taste)}`);
    else if (taste === WARTEN) zeilen.push(nachfrageZeile(k), nurGehoert ? "→ Wieder drückt niemand." : "→ Wieder drückt niemand. Kunibert wartet ab.");
    else if (nurGehoert) zeilen.push(nachfrageZeile(k), `→ Wieder drückt niemand. Der Erzähler sagt: ${KUNIBERT_ENTSCHEIDET}`);
    else zeilen.push(`→ Niemand drückt. Kunibert entscheidet selbst (${GROSS(taste)}).`);
    schritt(lauf, still ? undefined : taste, { ohneWahl: still });
  }
  if (wahl < tasten.length) throw new Error(`Zu viele Tasten: Dieser Weg hat ${wahl} ${wahl === 1 ? "Wahl" : "Wahlen"}, angegeben sind ${tasten.length}.`);
  return { zeilen, tasten: lauf.tasten, woerter, heute: [...lauf.heute].sort() };
}

/** Was man hört, wenn beim ersten Mal niemand drückt: die Nachfrage dieser Wahl, sonst die Frage noch einmal. */
const nachfrageZeile = (k) => (k.nachfrage !== undefined ? `→ Niemand drückt. Der Erzähler fragt nach: ${nachfrage(k)}` : `→ Niemand drückt. Der Erzähler fragt noch einmal: ${nachfrage(k)}`);

/**
 * Der ganze Text, den der Aufruf für einen Weg ausgibt: Kopfzeile, Weg, Schlusszeile. Mit nurGehoert steht in der
 * Kopfzeile nur der Titel, und die Schlusszeile fehlt: Was Kunibert gemerkt hat, soll der Hörer selbst sagen.
 * ansage: die Tagesansage (titelSatz in folge.mjs), die der Erzähler vor dem ersten Absatz sagt; mit nurGehoert steht
 * sie statt der Kopfzeile, denn genau das hört man.
 */
export function ausgabe(tag, folge, tasten = [], vorher = [], { nurGehoert = false, guteNacht = false, ansage = null } = {}) {
  const weg = vorlese(folge, tasten, vorher, { nurGehoert, guteNacht });
  const kopf = nurGehoert ? ansage ?? `Tag ${tag}: ${folge.titel}` : `${kopfzeile(tag, folge, vorher)}${guteNacht ? " · Gute Nacht" : ""}`;
  const schluss = `(${weg.woerter} Wörter erzählt · Tasten: ${weg.tasten.join(", ") || "keine"} · am Abend neu gemerkt: ${weg.heute.join(", ") || "nichts"})`;
  return [kopf, "", weg.zeilen.join("\n\n"), ...(nurGehoert ? [] : ["", schluss])].join("\n");
}

const kopfzeile = (tag, folge, vorher) => `Tag ${tag}: ${folge.titel} (${folge.freigabe})${vorher.length ? ` · Kunibert weiß schon: ${vorher.join(", ")}` : " · ohne Vorwissen"}`;

function haupt(args) {
  let sch, orte, staffel, folgen, mitgenommen;
  try {
    sch = leseSchalter(args, { mitWert: ["staffel", "tag", "tasten", "weiss", "wurzel"], ohneWert: ["wege", "nur-gehoert", "gute-nacht"], skript: "abenteuer/vorlesen.mjs" });
    if (sch.an.has("wege") && ["tasten", "nur-gehoert", "gute-nacht"].some((n) => sch.an.has(n))) throw new SchalterFehler("--wege zeigt alle Wege in der Übersicht. --tasten, --nur-gehoert und --gute-nacht gelten dort nicht.");
    orte = staffelAus(sch.argv, sch.werte.wurzel, { mitFolgen: true });
    staffel = ladeStaffel(orte.staffel);
    folgen = alleFolgen(orte.folgen).map(ladeFolge);
    mitgenommen = mitnehmenVor(orte.nummer, sch.werte.wurzel);
  } catch (fehler) { console.error(fehler.message); return 1; }
  const wert = (name) => sch.werte[name];
  const teile = (name) => (wert(name) === undefined ? [] : wert(name).split(",").map((t) => t.trim()));
  const tage = staffel.folgen ?? [];
  if (!tage.length) { console.error(`Staffel ${orte.nummer} hat noch keine Folgen.`); return 1; }
  // Wie spielen.mjs: Einen Tag, den es nicht gibt, sagen und enden (nicht still Tag 1 zeigen).
  const wunsch = wert("tag");
  const tag = wunsch === undefined ? 1 : Number(wunsch);
  if (!Number.isInteger(tag) || !tage[tag - 1]) {
    console.error(`Tag ${wunsch} gibt es nicht (Tage 1 bis ${tage.length}).`);
    return 1;
  }
  const id = tage[tag - 1];
  const folge = folgen.find((f) => f.id === id);
  if (!folge) { console.error(`Zu ${id} fehlt die Datei in abenteuer/${basename(orte.folgen)}/.`); return 1; }
  // Eine leere Stelle („schwert,,laterne“) rückte früher still alle Tasten danach um eine Wahl nach vorn.
  for (const name of ["tasten", "weiss"]) if (teile(name).includes("")) { console.error(`--${name}: Zwischen zwei Kommas steht nichts.${name === "tasten" ? " Niemand drückt heißt „-“." : ""}`); return 1; }
  const vorher = teile("weiss");
  const fremd = vorher.filter((w) => !(w in (staffel.wissen ?? {})) && !mitgenommen.includes(w));
  if (fremd.length) { console.error(`Unbekanntes Wissen: ${fremd.join(", ")} (Wörter stehen in abenteuer/${basename(orte.staffel)}${mitgenommen.length ? `; aus der Staffel davor: ${mitgenommen.join(", ")}` : ""}).`); return 1; }
  if (sch.an.has("wege")) {
    console.log(`${kopfzeile(tag, folge, vorher)}\n`);
    for (const w of wege(folge, vorher)) console.log(`${w.tasten.join(",") || "(keine Wahl)"} · ${w.woerter} Wörter · merkt: ${w.heute.join(", ") || "nichts"}`);
    return 0;
  }
  try {
    console.log(ausgabe(tag, folge, teile("tasten"), vorher, { nurGehoert: sch.an.has("nur-gehoert"), guteNacht: sch.an.has("gute-nacht"), ansage: titelSatz(staffel, folge) }));
    return 0;
  } catch (fehler) {
    console.error(fehler.message);
    return 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(haupt(process.argv.slice(2)));
