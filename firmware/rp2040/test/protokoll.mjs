#!/usr/bin/env node
// Prüfstand (firmware/rp2040/test/pruefstand.c): macht aus dem Protokoll eines Szenarios, was das Kind erlebt hat:
// was es hört (Wortlaut von der Karte), welche Tasten leuchten, was es drückt. Dazu je Tag ein paar Zahlen.
//
// Aufruf:  node firmware/rp2040/test/protokoll.mjs <Szenario.log> <inhalt.json der Karte> [--voll] [--zahlen]
//           (inhalt.json liegt neben der Karte des Prüfstands: karte/, für winter.log karte-2/)
//   --voll    jeden Satz ganz (sonst gekürzt)
//   --zahlen  nur die Zahlen je Tag
import { readFileSync } from "node:fs";
import { alleFolgen, ladeFolge, staffeln, staffelOrte } from "../../../abenteuer/folge.mjs";
import { KUNIBERT_ENTSCHEIDET, werEntscheidet } from "../../../abenteuer/ton.mjs";

const TASTE = ["Erzähltaste", "Schwert", "Schild", "Laterne"];

/** Rolle eines Satzes aus den Folgen aller Staffeln: Frage, Nachfrage, Ansage einer Taste. Sonst ist es Erzählung. */
function rollen() {
  const r = new Map();
  for (const f of staffeln().flatMap((n) => alleFolgen(staffelOrte(n).folgen)).map(ladeFolge)) {
    for (const k of Object.values(f.knoten ?? {})) {
      if (typeof k.frage === "string") r.set(k.frage, "Frage");
      if (typeof k.nachfrage === "string") r.set(k.nachfrage, "Nachfrage");
      for (const [taste, w] of Object.entries(k.wahl ?? {})) {
        if (typeof w?.sagt === "string") r.set(w.sagt, `Ansage ${taste}`);
      }
    }
  }
  return r;
}

function zeit(ms) {
  const s = Math.round(Math.max(0, ms) / 100) / 10; // erst runden, dann teilen: nie „12:60.0“
  const m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(1).padStart(4, "0")}`;
}

function licht(teile) {
  const an = [];
  teile.forEach((k, i) => {
    if (k !== "aus") an.push(`${TASTE[i]} ${k}`);
  });
  return an.length ? an.join(", ") : "alles dunkel";
}

const args = process.argv.slice(2);
const voll = args.includes("--voll");
const nurZahlen = args.includes("--zahlen");
const [logDatei, inhaltDatei] = args.filter((a) => !a.startsWith("--"));
if (!logDatei || !inhaltDatei) {
  console.error("Aufruf: node firmware/rp2040/test/protokoll.mjs <Szenario.log> <inhalt.json> [--voll] [--zahlen]");
  process.exit(2);
}
const inhalt = JSON.parse(readFileSync(inhaltDatei, "utf8"));
const stueck = new Map(inhalt.stuecke.map((s) => [s.nummer, s]));
const klang = new Map((inhalt.klaenge ?? []).map((k) => [k.nummer, k.name]));
const rolle = rollen();
// Die festen Sätze des Geräts, die Titel und die Rückblicke haben ihre Nummern nach allen Sätzen der Folgen (karte.mjs).
const abGeraet = inhalt.stuecke.find((s) => s.text === werEntscheidet("schwert"))?.nummer ?? Infinity;

const aus = [];
const tage = [];
let start = 0;
let tag = null;
let einschalten = 0;

function neuerTag(t, text) {
  tag = { name: text, beginn: t, fragen: [], nachfragen: 0, ueberlegt: 0, drueck: 0, ende: null, lichtWahl: [] };
}

for (const zeile of readFileSync(logDatei, "utf8").split("\n")) {
  const m = zeile.match(/^(\d+) (\S+) ?(.*)$/);
  if (!m) continue;
  const t = Number(m[1]);
  const art = m[2];
  const rest = m[3];
  const rel = () => zeit(t - start);
  if (art === "START") {
    start = t;
    einschalten++;
    aus.push("", `== Einschalten ${rest.replace(/^\d+ /, "")} ==`);
    continue;
  }
  if (art === "TON+") {
    const [ak, nrText] = rest.split(" ");
    const nr = Number(nrText);
    if (ak === "K") {
      aus.push(`${rel()}  ♪ Klang: ${klang.get(nr) ?? nr}`);
      continue;
    }
    if (ak === "G") {
      aus.push(`${rel()}  ♪ Taste: ${["Schwert", "Schild", "Laterne"][Math.floor(nr / 2)]}, ${nr % 2 ? "entschieden" : "erster Druck"}`);
      continue;
    }
    const s = stueck.get(nr);
    const text = s?.text ?? `(Stück ${nr})`;
    const r = rolle.get(text) ?? (nr >= abGeraet ? "Satz des Geräts" : "");
    if (tag) {
      if (r === "Frage") tag.fragen.push(t);
      if (r === "Nachfrage") tag.nachfragen++;
      if (text === KUNIBERT_ENTSCHEIDET) tag.ueberlegt++;
    }
    const wer = s?.stimme && s.stimme !== "erzaehler" ? s.stimme : "Erzähler";
    const kurz = voll || text.length <= 110 ? text : `${text.slice(0, 107)}…`;
    const misch = s?.klang ? ` (+ ${s.klang})` : "";
    const zitat = /^[„"]/.test(kurz) ? kurz : `„${kurz}“`; // Reden der Figuren stehen schon in Anführungszeichen
    aus.push(`${rel()}  ${r ? `[${r}] ` : ""}${wer}: ${zitat}${misch}`);
    continue;
  }
  if (art === "LICHT") {
    const teile = rest.split(" ");
    aus.push(`${rel()}  Licht: ${licht(teile)}`);
    if (tag && teile[0] === "schwach" && teile.slice(1).some((k) => k !== "aus")) tag.lichtWahl.push(t);
    continue;
  }
  if (art === "DRUECK") {
    const [namen, ms] = [rest.slice(0, rest.lastIndexOf(" ")), rest.slice(rest.lastIndexOf(" ") + 1)];
    aus.push(`${rel()}  >>> Kind drückt ${namen.replaceAll("+", " + ")} (${(Number(ms) / 1000).toFixed(1)} s)`);
    if (tag && !tag.ende) tag.drueck++;
    continue;
  }
  if (art === "LOG") {
    if (/^Tag \d+ beginnt/.test(rest)) neuerTag(t, rest);
    if (/ zu Ende:/.test(rest) && tag) {
      tag.ende = t;
      tage.push({ ...tag, einschalten });
    }
    aus.push(`${rel()}  (Gerät: ${rest})`);
    continue;
  }
  if (art === "AUS") {
    aus.push(`${rel()}  AUS: ${rest}`);
    tag = null;
    continue;
  }
  if (art === "KIND" || art === "SCHRITT") {
    aus.push(`${rel()}  -- ${rest}`);
    continue;
  }
  if (art === "DUNKEL" || art === "WACH" || art === "FEHLER") {
    aus.push(`${rel()}  ${art === "DUNKEL" ? "Licht aus" : art === "WACH" ? "Licht an" : "FEHLER"}: ${rest}`);
    continue;
  }
  if (art === "LAUT") {
    aus.push(`${rel()}  (Lautstärke ${rest})`);
    continue;
  }
  if (art === "PIEPS") {
    aus.push(`${rel()}  ♪ Pieps`);
    continue;
  }
  if (art === "DATEI") {
    aus.push(`${rel()}  (Karte: ${rest})`);
  }
}

const zahlen = ["", "== Zahlen je Tag ==", "Tag | Länge | bis zur ersten Frage | Fragen | längste Strecke ohne Frage | Nachfragen | Kunibert entschied selbst | Drücke"];
for (const d of tage) {
  const marken = [d.beginn, ...d.fragen, d.ende];
  let laengste = 0;
  for (let i = 1; i < marken.length; i++) laengste = Math.max(laengste, marken[i] - marken[i - 1]);
  const ersteFrage = d.fragen.length ? zeit(d.fragen[0] - d.beginn) : "-";
  zahlen.push(
    `${d.name.replace(/:.*/, "")} | ${zeit(d.ende - d.beginn)} | ${ersteFrage} | ${d.fragen.length} | ${zeit(laengste)} | ${d.nachfragen} | ${d.ueberlegt} | ${d.drueck}`,
  );
}
process.stdout.write((nurZahlen ? zahlen : [...aus, ...zahlen]).join("\n") + "\n");
