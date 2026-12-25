#!/usr/bin/env node
// Die Staffel am Rechner durchspielen: als Text, mit --ton auch zum Anhören.
// Aufruf: node abenteuer/spielen.mjs [--tag 2] [--spieler 1..3] [--gute-nacht] [--neu] [--stand <Datei>] [--ton]
// --ton spielt zu jedem Absatz die Tondatei aus abenteuer/ton/, wenn es sie gibt (erzeugen: npm run abenteuer:vertonen).
// Mit --ton klingt auch jede Wahltaste: beim ersten Druck ihr Klang, beim zweiten die Bestätigung (erzeugen: npm run
// abenteuer:tastenklang). Fehlen die Dateien, bleibt es still. --klang <Ordner>: Geräusche aus einem anderen Ordner (für die Tests).
// --eigene-stimme (mit --ton): erst die eigene Aufnahme aus abenteuer/ton-eigen/ (npm run abenteuer:aufnehmen), sonst die künstliche Stimme.
// Fehlt eine Datei, bleibt es bei diesem Absatz beim Text.
// Tasten: 1 = Schwert, 2 = Schild, 3 = Laterne. Der erste Druck sagt an, was die Taste hier bedeutet,
// der zweite Druck auf dieselbe Taste entscheidet. Leere Eingabe = niemand drückt:
// Der Erzähler fragt einmal nach (mit der "nachfrage" der Wahl, sonst mit der Frage), dann wartet Kunibert ab
// (Abwarten ist die vierte Wahl). Mit --gute-nacht entscheidet er an jeder Wahl sofort selbst (ohne_wahl, der ruhigste
// Weg), ohne Nachfrage, und Absätze mit der Bedingung "gute_nacht" richten sich danach.
// Erzähltaste an einer Wahl: n = kurz („Noch einmal“: letzter Absatz und Frage), d = lang („Was Kunibert dabeihat“).
// Der Stand (was Kunibert aus früheren Tagen weiß) liegt in abenteuer/stand.json, für Staffel n in abenteuer/stand-<n>.json.
// Bis an einem Tag eine Wahl bestätigt ist, sagt der Erzähler nach jeder Ansage: „Drück noch einmal, dann tut er es.“
// Ist eine Taste einmal gedrückt und danach niemand mehr (auch nach der Nachfrage), nimmt Kunibert diese Taste.
// Am Ende von Tag 1 und 2 (nicht, wenn der Tag schon gespielt war, und nur, wenn gedrückt wurde) kommt der Hinweis auf
// das Menü: „Wenn du die Erzähltaste lange drückst, hörst du, was du noch tun kannst.“ (wie am Gerät, Karte Format 8).
// Gibt es im Stand keinen neuen Tag mehr, sagt der Erzähler wie am Gerät nach der Erzähltaste (Karte Format 9): „In diesem
// Buch ist kein neuer Tag da.“ und danach den Hinweis auf das Menü.
// Gewinnt Kunibert am letzten Tag einer Staffel nicht, ist dieser Tag wieder der nächste, bis er gewinnt (wie am Gerät,
// Karte Format 11; letzterVersuch in folge.mjs), und Kunibert behält, was er dort gelernt hat (Format 12).
// --neu fängt von vorn an.
// --buch <1|2|3>: eigene Spielstände wie am Gerät (das rote, blaue, gelbe Buch; zum Beispiel für Geschwister). Buch 1
// ist der bisherige Stand (ohne Schalter), Buch 2 und 3 haben eigene Dateien: stand-buch2.json, stand-<n>-buch2.json.
// Mit --buch sagt der Erzähler zuerst das Buch („Das blaue Buch.“).
// --staffel <n>: eine bestimmte Staffel spielen (ohne: die höchste Staffel, in der schon eine Folge steht; staffelAus in folge.mjs).
// --staffel-datei <Datei> und --folgen <Ordner>: eine Test-Staffel aus Dateien (für abenteuer/spielen.test.mjs).
// Staffel n ≥ 2: Am Morgen weiß Kunibert aus den Staffeln davor die Wörter aus mitnehmen der Staffel n−1, die er dort
// gewonnen hat. spielen.mjs liest sie aus dem Stand der Staffel davor (stand.json, stand-<n>.json; startwissenAusDateien
// in folge.mjs). --wurzel <Ordner>: Staffeln und Stände aus einem anderen Ordner (für die Tests).
import { createInterface } from "node:readline";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { eigeneDatei } from "./aufnehmen.mjs";
import { sprecher, abspieler, klangWahl, tonName, werEntscheidet, KUNIBERT_ENTSCHEIDET, DABEI_ANFANG, BUCH_SAETZE, ZWEITER_DRUCK_SATZ, MENUE_HINWEIS_SATZ, MENUE_HINWEIS_TAGE, KEIN_NEUER_TAG_SATZ, TON_ORDNER } from "./ton.mjs";
import { mische, mischungVon } from "./mischen.mjs";
import { tastenklangName } from "./tastenklang.mjs";
import { ganzeZahl, leseSchalter } from "./schalter.mjs";
import { alleFolgen, ladeFolge, ladeStaffel, liesJson, staffelAus, staffelOrte, standName, tageGeplant, letzterVersuch, behaltenWoerter, mitnehmenVor, startwissenAusDateien, pruefeStaffel, absaetzeMitTonImLauf, titelSatz, ERZAEHLER, beginne, schritt, druecke, nochmal, nachfrage, dabei, mitTon as absatzMitTon, TAKT, wissenVor, tagBeenden, naechsteFolge, leererStand, werIstDran, TASTEN, WARTEN, ohneDruck } from "./folge.mjs";

const ende = (meldung) => { console.error(meldung); process.exit(1); };
let sch, spieler;
try {
  sch = leseSchalter(process.argv.slice(2), { mitWert: ["staffel", "tag", "spieler", "stand", "buch", "klang", "staffel-datei", "folgen", "wurzel"], ohneWert: ["gute-nacht", "neu", "ton", "eigene-stimme"], skript: "abenteuer/spielen.mjs" });
  spieler = ganzeZahl(sch.werte.spieler, "spieler", { max: 3 }) ?? 1;
} catch (e) { ende(e.message); }
const args = sch.argv;
const wert = (name) => sch.werte[name.slice(2)];
const guteNacht = args.includes("--gute-nacht");
const wurzel = wert("--wurzel") ?? dirname(fileURLToPath(import.meta.url));
// --buch: 1 bis 3, ohne Schalter 1. Alles andere: sagen und enden, statt still im falschen Buch zu spielen.
const mitBuch = args.includes("--buch");
const buch = mitBuch ? Number(wert("--buch")) : 1;
if (!Number.isInteger(buch) || buch < 1 || buch > BUCH_SAETZE.length) ende(`--buch braucht eine Nummer von 1 bis ${BUCH_SAETZE.length} (1 rot, 2 blau, 3 gelb).`);
let orte;
try { orte = staffelAus(args, wurzel, { mitFolgen: true }); } catch (e) { ende(e.message); }
// Jede Staffel hat ihren eigenen Stand: Die Kennungen der Tage beginnen in jeder Staffel wieder mit 001.
const standDatei = wert("--stand") ?? join(wurzel, standName(orte.nummer, buch));
// Was Kunibert aus der Staffel davor wissen kann, und was er davon wirklich mitbringt (Staffel 1: nichts).
let mitgenommen, mitgebracht, davor, staffel, folgen, stand;
try {
  mitgenommen = mitnehmenVor(orte.nummer, wurzel);
  mitgebracht = startwissenAusDateien(orte.nummer, wurzel, buch);
  davor = orte.nummer > 1 ? ladeStaffel(staffelOrte(orte.nummer - 1, wurzel).staffel) : {};
  staffel = ladeStaffel(wert("--staffel-datei") ?? orte.staffel);
  folgen = alleFolgen(wert("--folgen") ?? orte.folgen).map(ladeFolge);
  stand = !args.includes("--neu") && existsSync(standDatei) ? liesJson(standDatei) : leererStand();
} catch (e) { ende(e.message); } // eine Datei mit einem Tippfehler: die Meldung nennt sie
if (!staffel.folgen?.length) ende(`Staffel ${orte.nummer} hat noch keine Folgen.`);
const fehler = pruefeStaffel(staffel, folgen, { mitgenommen });
if (fehler.length) ende(fehler.join("\n"));

// --tag mit einem Tag, den es nicht gibt: sagen und enden, statt still einen anderen Tag zu spielen.
const wunsch = wert("--tag");
const tag = wunsch === undefined ? 0 : Number(wunsch);
if (wunsch !== undefined && !staffel.folgen[tag - 1]) ende(`Tag ${wunsch} gibt es nicht (Tage 1 bis ${staffel.folgen.length}).`);
// Der letzte Tag der Staffel kommt wieder, bis Kunibert gewinnt. Eine Test-Staffel aus Dateien gilt immer als ganz.
const ausDateien = wert("--staffel-datei") !== undefined || wert("--folgen") !== undefined;
const versuch = letzterVersuch(staffel, folgen, ausDateien ? 0 : tageGeplant(orte.nummer, wurzel));
// Kommt dieser Tag wieder, behält Kunibert, was er dort gelernt hat (wie am Gerät, Karte Format 12).
const nochEinmal = { versuch, behalten: behaltenWoerter(folgen, versuch) };
const id = tag ? staffel.folgen[tag - 1] : naechsteFolge(staffel, stand, { versuch });
const folge = folgen.find((f) => f.id === id); // ohne neuen Tag undefined: Der Erzähler sagt es unten (sag)

// Mit --ton: Welche Stimme zu welcher Figur gehört, hat vertonen.mjs neben die Tondateien geschrieben.
const stimmenDatei = join(TON_ORDNER, "stimmen.json");
const mitTon = args.includes("--ton");
const kennungen = mitTon && existsSync(stimmenDatei) ? JSON.parse(readFileSync(stimmenDatei, "utf8")) : null;
const kuenstlich = kennungen ? sprecher(kennungen) : () => false;
const mitEigener = mitTon && args.includes("--eigene-stimme");
const spieleEigen = mitEigener ? abspieler() : () => false;
const sprich = (stimme, text) => spieleEigen(eigeneDatei(text)) || kuenstlich(stimme, text);
const waehleKlang = mitTon ? klangWahl({ ordner: wert("--klang") }) : () => null;
const spiele = mitTon ? abspieler() : () => false;
const kling = (klang) => { const datei = waehleKlang(klang); return datei ? spiele(datei) : false; };
// Die Datei, die sprich() spielen würde (für das Mischen mit einem Klang), oder null.
const stimmDatei = (stimme, text) => {
  if (mitEigener && existsSync(eigeneDatei(text))) return eigeneDatei(text);
  const kennung = kennungen?.[stimme] ?? kennungen?.[ERZAEHLER];
  const datei = kennung ? join(TON_ORDNER, tonName(text, kennung)) : null;
  return datei && existsSync(datei) ? datei : null;
};
const MISCH_ORDNER = join(tmpdir(), "kunibert-mischen");
// Klang und Stimme zusammen (mischen.mjs), wie auf der Karte. Geht das nicht (Datei fehlt, falsches Format): erst Klang, dann Stimme.
const sprichMitKlang = (t, klang, mischung) => {
  const klangDatei = waehleKlang(klang), stimme = stimmDatei(t.stimme, t.text);
  if (klangDatei && stimme) {
    try {
      mkdirSync(MISCH_ORDNER, { recursive: true });
      const datei = join(MISCH_ORDNER, "gemischt.wav");
      writeFileSync(datei, mische(readFileSync(stimme), readFileSync(klangDatei), mischung).wav);
      if (spiele(datei)) return;
    } catch { /* falsches Format: unten getrennt spielen */ }
  }
  if (klangDatei) spiele(klangDatei);
  sprich(t.stimme, t.text);
};
if (mitTon && !existsSync(stimmenDatei) && !args.includes("--eigene-stimme")) console.log("(Noch keine Tondateien. Erst: npm run abenteuer:vertonen. Es bleibt beim Text.)");
const sag = (text, zeile = text) => { console.log(zeile); sprich(ERZAEHLER, text); };
// Kein neuer Tag (Karte Format 9): wie am Gerät, wenn die Erzähltaste keinen neuen Tag findet, mit dem Hinweis auf das
// Menü danach. Dann ein Hinweis für Erwachsene.
if (!id) {
  sag(KEIN_NEUER_TAG_SATZ, `\n${KEIN_NEUER_TAG_SATZ}`);
  sag(MENUE_HINWEIS_SATZ, `${MENUE_HINWEIS_SATZ}\n`);
  console.log("(Alle Folgen sind gespielt. Mit --tag <Nummer> einen Tag noch einmal erleben, mit --neu von vorn.)");
  process.exit(0);
}
// Ein Absatz: der Text, dann Stück für Stück mit der Stimme der Figur. Ein Klang kommt wie auf der Karte
// (mischen.mjs): "allein" und im Takt vor dem Absatz, "unter" mit dem ersten Stück, "ausklang" mit dem letzten.
const erzaehle = (absatz, klaenge, { takt = false } = {}) => {
  const mischung = absatz.klang && !takt ? mischungVon(absatz.klang) : "allein";
  if (absatz.klang) console.log(`  (Klang: ${klaenge[absatz.klang] ?? absatz.klang})`);
  if (absatz.klang && mischung === "allein") kling(absatz.klang);
  console.log(`${absatz.text}\n`);
  const wo = mischung === "unter" ? 0 : absatz.teile.length - 1;
  absatz.teile.forEach((t, i) => (mischung !== "allein" && i === wo ? sprichMitKlang(t, absatz.klang, mischung) : sprich(t.stimme, t.text)));
};
const GROSS = (t) => `${t[0].toUpperCase()}${t.slice(1)}`;
const rl = createInterface({ input: process.stdin });
const zeilen = rl[Symbol.asyncIterator](); // puffert auch Zeilen, die schon da sind (Eingabe aus einer Datei)
const frage = async () => {
  process.stdout.write("> ");
  const { value, done } = await zeilen.next();
  if (done) { console.log("\n(Eingabe zu Ende, der Tag ist nicht gespeichert.)"); process.exit(0); }
  return value.trim().toLowerCase();
};

// Mit --buch: zuerst das Buch, wie am Gerät nach einem Buchwechsel (dort folgt die Tagesansage gleich darauf).
if (mitBuch) sag(BUCH_SAETZE[buch - 1], `\n${BUCH_SAETZE[buch - 1]}`);
const lauf = beginne(folge, [...mitgebracht, ...wissenVor(stand, folge.id)], { guteNacht });
// Ein Tag, der schon gespielt ist, ist wie „alte Tage noch einmal“ am Gerät: dann kein Hinweis auf das Menü.
const schonGespielt = id in (stand.tage ?? {});
let gedrueckt = false;
if (mitgebracht.length) console.log(`\n(Aus der Staffel davor weiß Kunibert: ${mitgebracht.join(", ")})`);
console.log(`\nTag ${staffel.folgen.indexOf(id) + 1}: ${folge.titel}${folge.freigabe === "entwurf" ? " (Entwurf, nicht freigegeben)" : ""}\n`);
// Die Tagesansage zur Orientierung (Jahreszeit, Tag, Titel), wie am Gerät vor dem ersten Absatz eines neuen Tages.
// Am Gerät kommt sie bei einem alten Tag schon beim Wählen mit der Laterne; hier steht sie immer am Anfang.
const ansageDesTages = titelSatz(staffel, folge);
if (ansageDesTages) sag(ansageDesTages, `${ansageDesTages}\n`);
for (;;) {
  const k = folge.knoten[lauf.name];
  for (const a of absaetzeMitTonImLauf(lauf)) erzaehle(a, staffel.klaenge ?? {});
  if (k.ende) break;
  if (k.takt) {
    // Im Takt drücken: Am Gerät zählt, wann gedrückt wird. Hier: nach jedem Teil Enter = weiterhören, t oder eine Taste = jetzt drücken.
    let ausgang = TAKT.weiter;
    sag(k.takt.frage);
    for (const [a, stufe] of [[absatzMitTon(k.takt.vorher), TAKT.frueh], [absatzMitTon(k.takt.fenster), TAKT.ziel]]) {
      erzaehle(a, staffel.klaenge ?? {}, { takt: true });
      if (guteNacht) continue;
      console.log("  (t oder 1 bis 3 = jetzt drücken, Enter = weiterhören)");
      // Am Gerät zählt jede der drei Tasten.
      if (/^[t123]$/.test(await frage())) { ausgang = stufe; gedrueckt = true; break; }
    }
    console.log(`  → ${ausgang === TAKT.frueh ? "zu früh" : ausgang === TAKT.ziel ? "im Takt" : "abgewartet"}\n`);
    schritt(lauf, ausgang);
    continue;
  }
  if (!k.wahl) { schritt(lauf); continue; }
  const stelleFrage = () => {
    if (spieler > 1) sag(werEntscheidet(werIstDran(lauf.tasten.length)));
    sag(k.frage);
  };
  stelleFrage();
  console.log(`  Tasten: ${TASTEN.filter((t) => k.wahl[t]).map((t) => `${TASTEN.indexOf(t) + 1} ${GROSS(t)}`).join(", ")}. Einmal drücken: hören, was die Taste hier bedeutet. Noch einmal: entscheiden. n: noch einmal hören, d: was Kunibert dabeihat.`);
  let ziel;
  let still = guteNacht ? 1 : 0;
  while (ziel === undefined) {
    const eingabe = guteNacht ? "" : await frage();
    if (eingabe === "n" || eingabe === "d") gedrueckt = true;
    if (!guteNacht && eingabe === "n") {
      const a = nochmal(lauf);
      if (a) erzaehle(a, staffel.klaenge ?? {});
      stelleFrage();
      continue;
    }
    if (!guteNacht && eingabe === "d") {
      sag(DABEI_ANFANG);
      for (const t of dabei(lauf, staffel, { mitgenommen })) sag(t, `  ${t}`);
      stelleFrage();
      continue;
    }
    if (eingabe === "") {
      // Beim ersten Mal fragt der Erzähler nach: mit der Nachfrage dieser Wahl, sonst mit der Frage.
      if (still === 0) { still = 1; sag(nachfrage(k), `${nachfrage(k)} (Niemand hat gedrückt. Noch einmal leer: Kunibert wartet ab.)`); continue; }
      // Abwarten: Der Knoten des Abwartens erzählt es. Im Gute-Nacht-Modus entscheidet Kunibert selbst. Ist eine Taste
      // vorgemerkt (einmal gedrückt), nimmt Kunibert sie: Das Kind hat gezeigt, was es will.
      const ohne = ohneDruck(k, { guteNacht, vorgemerkt: lauf.vorgemerkt });
      if (ohne === lauf.vorgemerkt) console.log(`  (Niemand drückt mehr: Kunibert nimmt ${GROSS(ohne)}, die Taste, die schon gedrückt war.)`);
      else if (ohne !== WARTEN) sag(KUNIBERT_ENTSCHEIDET);
      else console.log("  (Niemand drückt: Kunibert wartet ab.)");
      ziel = schritt(lauf, undefined, { ohneWahl: true, guteNacht });
    } else {
      const druck = druecke(lauf, TASTEN[Number(eingabe) - 1]);
      if (druck.art !== "nichts") gedrueckt = true;
      // Tastenklang (tastenklang.mjs): erster Druck = der Klang der Taste vor der Ansage, zweiter Druck = die Bestätigung.
      if (druck.art !== "nichts") kling(tastenklangName(druck.taste, druck.art === "entschieden" ? "wahl" : "druck"));
      if (druck.art === "ansage") sag(druck.sagt, `  ${GROSS(druck.taste)}: ${druck.sagt}`);
      if (druck.art === "ansage" && druck.zweimal) sag(ZWEITER_DRUCK_SATZ, `  ${ZWEITER_DRUCK_SATZ}`);
      if (druck.art === "entschieden") ziel = druck.ziel;
    }
  }
  console.log("");
}
rl.close();
// Der Hinweis auf das Menü nach Tag 1 und 2 (Karte Format 8), wie am Gerät nur an einem neuen Tag, an dem gedrückt wurde,
// und nur ganz am Anfang: Wer in Staffel 2 ist, hat ihn schon zweimal gehört.
if (gedrueckt && !schonGespielt && (ausDateien || orte.nummer === 1) && staffel.folgen.indexOf(id) < MENUE_HINWEIS_TAGE) sag(MENUE_HINWEIS_SATZ, `${MENUE_HINWEIS_SATZ}\n`);
stand = tagBeenden(stand, lauf, nochEinmal);
writeFileSync(standDatei, `${JSON.stringify(stand, null, 2)}\n`);
const alles = [...mitgebracht, ...wissenVor(stand, "999"), ...lauf.heute];
console.log("Was Kunibert jetzt weiß:");
for (const w of new Set(alles)) console.log(`  - ${staffel.wissen?.[w] ?? davor.wissen?.[w] ?? w}`);
if (id === versuch && naechsteFolge(staffel, stand, { versuch }) === id) console.log("(Kunibert hat noch nicht gewonnen. Dieser Tag kommt beim nächsten Mal wieder, bis er gewinnt. Was er gelernt hat, behält er.)");
