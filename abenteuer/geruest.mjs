#!/usr/bin/env node
// Prüft das Gerüst einer Staffel: alle Wege durch alle Tage, mit dem Stand, wie ihn das Gerät führt.
// Für jeden Tag gilt die echte Folge (Staffel 1: abenteuer/folgen/), wenn sie in der Staffel steht (staffel-1.json),
// sonst das Gerüst (Staffel 1: abenteuer/geruest/; gleiches Format, nur kurze Sätze statt erzähltem Text).
// Spätere Staffeln: staffel-<n>.json, folgen-<n>/, geruest-<n>/ (staffelOrte in folge.mjs).
// Gewonnen ist, wer an einem Tag das Wort "sieg" merkt (im Gerüst an Tag 6, nach einer Umkehr an Tag 7).
// Beschreibung und Begründung: docs/Abenteuer-Staffel-1-Geruest.md (Staffel n: docs/Abenteuer-Staffel-<n>-Geruest.md).
//
// Staffel n ≥ 2: Tag 1 beginnt mit jeder Teilmenge der Wörter aus mitnehmen der Staffel davor (mitnehmenVor in folge.mjs).
// Bis zum ersten Versuch rechnet jeder dieser Anfänge für sich, danach alle zusammen (N1205-1300-a, Teil 4). Das Skript
// startet sich selbst mit höchstens SPEICHER_MB Speicher für JavaScript neu (ohne Grenze hält Node viel mehr fest, als
// es braucht). Vor dem ersten Versuch rechnet jeder Tag die Wege für gleiches Wissen nur einmal und hält sie
// zusammengefasst (vorVersuch, seit 15.12.2026). Kleine Wahlen (kleineWahl: kein Wort, alle Tasten gehen danach gleich
// weiter) rechnet tagWege seit 17.12.2026 nur einmal durch und zählt die anderen Tasten dazu, mit denselben Zahlen aufs
// Bit. Staffel 1 (mit Tag 2 mit 23 kleinen Wahlen) braucht so rund 45 Sekunden statt 100, mit drei mitgebrachten
// Wörtern rund sechs Minuten statt elf und 1,5 GB (gemessen in einer Cloud-Sitzung, 17.12.2026).
//
// Aufruf: node abenteuer/geruest.mjs                Bericht als Text (die Staffel, an der die Werkstatt arbeitet)
//         node abenteuer/geruest.mjs --staffel 1    eine bestimmte Staffel
//         node abenteuer/geruest.mjs --json         Zahlen als JSON (für Tests)
//
// Was gezählt wird:
//  - alle Wege durch die Staffel (je Tag alle Tasten, mit dem Wissen der Tage davor) und wie viele zum Sieg führen;
//  - wie viele verschiedene Pläne gewinnen (Staffel 1: Wahlen am Versuchstag, Weg hinunter, wie der Stein kalt wird;
//    jede andere Staffel: die Knoten am Tag des Siegs mit den Tasten, planFuer);
//  - Sackgassen: Stände nach Tag 1 bis 5, aus denen kein späterer Tag mehr zum Sieg führt;
//  - nach einer Umkehr am ersten Versuchstag: ob der Tag danach gewinnen kann; ab welchem Tag man sonst wiederholen muss;
//  - ob jedes Wort später etwas ändert (an einer Weiche oder nur im Text);
//  - Wahlen, bei denen zwei Tasten im selben Stand dasselbe Wissen bringen;
//  - wie oft man durch bloßes Raten gewinnt (jede Taste gleich wahrscheinlich) und ohne je zu drücken;
//  - Abwarten (niemand drückt, seit 30.11.2026): wo es etwas bringt, das keine Taste dort bringt, und wo es zum Sieg führt;
//  - der letzte Tag (seit 23.12.2026): in wie vielen Wegen dort nur gewinnt, wer an einer Stelle nicht drückt.

import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gilt, pruefeFolge, merkbar, behaltenWoerter, gefragt, ladeFolge, ladeStaffel, FOLGEN_ORDNER, SIEG, TAKT, WARTEN, ohneDruck, staffelAus, mitnehmenVor } from "./folge.mjs";

const HIER = dirname(fileURLToPath(import.meta.url));
export const GERUEST_ORDNER = join(HIER, "geruest");
export { SIEG };
/** Speichergrenze für JavaScript beim Durchrechnen (node --max-old-space-size), in MB; geruest.test.mjs prüft sie. */
export const SPEICHER_MB = 1536;

const liste = (x) => (x === undefined ? [] : Array.isArray(x) ? x : [x]);
const schluessel = (woerter) => [...woerter].sort().join(",");

/** Die Tage der Staffel: echte Folge, wenn vorhanden, sonst Gerüst. Reihenfolge nach Nummer. */
export function ladeTage({ staffel = ladeStaffel(), geruestOrdner = GERUEST_ORDNER, folgenOrdner = FOLGEN_ORDNER } = {}) {
  const echt = new Map();
  for (const id of staffel.folgen) {
    const datei = join(folgenOrdner, `${id}.json`);
    if (existsSync(datei)) echt.set(id.slice(0, 3), ladeFolge(datei));
  }
  const geruest = new Map();
  if (existsSync(geruestOrdner)) {
    for (const n of readdirSync(geruestOrdner).filter((x) => x.endsWith(".json")).sort()) geruest.set(n.slice(0, 3), ladeFolge(join(geruestOrdner, n)));
  }
  const nummern = [...new Set([...echt.keys(), ...geruest.keys()])].sort();
  return nummern.map((nr) => ({ nr: Number(nr), quelle: echt.has(nr) ? "Folge" : "Gerüst", folge: echt.get(nr) ?? geruest.get(nr) }));
}

/**
 * Prüft jede Folge und jedes Gerüst mit den Regeln von folge.mjs (Kreise, Erreichbarkeit, Wahlen). mitgenommen: die
 * Wörter, die Kunibert aus der Staffel davor wissen kann (mitnehmenVor); sie gelten vom ersten Tag an als bekannt.
 */
export function pruefeTage(tage, staffel = ladeStaffel(), { mitgenommen = [] } = {}) {
  const fehler = [];
  const bekannt = new Set(mitgenommen);
  const namen = { figuren: Object.keys(staffel.figuren ?? {}), klaenge: Object.keys(staffel.klaenge ?? {}) };
  for (const t of tage) {
    // Der Arbeitstitel eines Gerüsts („Gerüst Tag 4: Der leere Berg“) wird nie vorgelesen; geprüft wird der Titel dahinter.
    const folge = t.quelle === "Gerüst" ? { ...t.folge, titel: String(t.folge.titel ?? "").replace(/^Gerüst Tag \d+: /, "") } : t.folge;
    for (const e of pruefeFolge(folge, bekannt, namen)) fehler.push(`Tag ${t.nr}: ${e}`);
    for (const w of merkbar(t.folge)) bekannt.add(w);
  }
  return fehler;
}

/**
 * Alle Wege durch einen Tag bei diesem Vorwissen.
 * Je Weg: tasten, heute (neu gemerkt), knoten (besucht), p (Wahrscheinlichkeit bei zufälligem Drücken),
 * still (true, wenn der Weg der ist, den Kunibert nimmt, wenn niemand drückt: immer abwarten),
 * ruhig (true, wenn es der Weg des Gute-Nacht-Modus ist: an jeder Wahl ohne_wahl),
 * anzahl (wie viele Wege so enden; 1, außer mit "kompakt") und anzahlTasten (wie viele davon ganz ohne Abwarten:
 * Abwarten hat p = 0, also sind das die Wege mit p > 0).
 * Abwarten (WARTEN) ist ein eigener Weg, aber wer zufällig drückt, drückt immer eine Taste: Sein p ist 0.
 * Mit kompakt und plan (eine Funktion wie planNachKnoten, ohne Wissen und Folge): Wege mit Sieg haben statt Tasten und
 * Knoten nur "plan" und "laenge". "heute" ist für gleiches Neues dasselbe Objekt; es darf sich nicht ändern.
 * Kleine Wahlen (kleineWahl, seit 17.12.2026) rechnet tagWege mit kompakt nur einmal durch: Was danach geschieht, ist
 * für jede ihrer Tasten gleich. Die Ergebnisse der anderen Tasten entstehen aus dieser einen Rechnung, in derselben
 * Reihenfolge wie beim Durchgehen jeder Taste (so bleiben alle Zahlen aufs Bit gleich). klein: false schaltet das ab
 * (für den Test, der beides vergleicht).
 * Mit vorVersuch (für rechne vor dem ersten Versuch, ohne kompakt): auch dort kleine Wahlen nur einmal (seit 22.12.2026
 * auch an einem Tag mit Takt). Die Wege kommen dann ohne die anderen Tasten kleiner Wahlen,
 * je mit "klein" (die kleinen Wahlen auf dem Weg: Stelle in knoten und die Wahl; p, still, ruhig und anzahl dieser Wege
 * gelten dann nicht); dazu "gruppen": die Wege je Neuem, wie vorVersuch sie zusammenfasst, mit allen Tasten.
 */
export function tagWege(folge, vorher, { kompakt = false, plan: planVon, klein = true, vorVersuch: vv = false } = {}) {
  // Dieselben Regeln wie beginne und schritt in folge.mjs, aber auf Tempo gebaut (der Versuchstag hat sehr viele Wege):
  // die Folge einmal vorbereitet (vorbereitet()), ein Stapel für Knoten und Tasten, je Wort ein Zähler. Was heute
  // gemerkt ist, steht dazu als eine Zahl (Summe aus zwei hoch Wortnummer): So ist „dasselbe Neue“ ein Zahlenvergleich.
  const { woerter, nr, knoten: plan, siegNr, bits, heuteJe } = vorbereitet(folge);
  if (kompakt && vv) throw new Error("tagWege: kompakt und vorVersuch schließen sich aus");
  const zusammenlegen = klein && (kompakt || vv);
  const aus = [];
  const warten = [];
  const vor = new Set(vorher);
  // kompakt (ab dem Versuchstag): Wege ohne Sieg mit demselben Neuen zusammengelegt ("anzahl", p addiert,
  // "laenge" = die meisten Wahlen), ohne Tasten und Knoten. Wege mit Sieg bleiben einzeln (für Pläne und Raten).
  const gruppen = new Map();
  // Offene Wahlen mit Abwarten auf dem Stapel: was an den Enden über die Tasten steht und was nach dem Abwarten.
  const rahmen = [];
  const zahl = new Int32Array(woerter.length);
  let summe = 0;
  const weiss = { has: (x) => vor.has(x) || zahl[nr.get(x)] > 0 };
  const knoten = [];
  const tasten = [];
  const merke = (m) => { for (const i of m) if (zahl[i]++ === 0) summe += 2 ** i; };
  const vergiss = (m) => { for (const i of m) if (--zahl[i] === 0) summe -= 2 ** i; };
  // Die Wörter einer Summe (als Nummern), je Summe nur einmal ausgerechnet.
  const bitsVon = (x) => {
    let b = bits.get(x);
    if (!b) { b = []; for (let i = 0; i < woerter.length; i++) if (Math.floor(x / 2 ** i) % 2) b.push(i); bits.set(x, b); }
    return b;
  };
  // Was heute gemerkt ist, als Menge: je Summe dasselbe Objekt (für alle Wege und Aufrufe; niemand ändert es).
  const heuteJetzt = () => {
    let h = heuteJe.get(summe);
    if (!h) { h = new Set(bitsVon(summe).map((i) => woerter[i])); heuteJe.set(summe, h); }
    return h;
  };
  const markiert = new Uint8Array(woerter.length);
  // Kleine Wahlen (nur mit kompakt): Solange eine kleine Wahl ihre erste Taste durchrechnet, gehen die Enden nicht
  // gleich in "aus", sondern als Ereignis in ihr Protokoll (logs, innerste zuletzt). Danach spielt die Wahl das
  // Protokoll für jede ihrer Tasten ab (spieleAb), in der Reihenfolge der Tasten, wie es das Durchgehen täte.
  const logs = [];
  const kleinStapel = []; // mit vorVersuch: die offenen kleinen Wahlen auf dem Weg, [Stelle in knoten, Wahl]
  const vvGruppen = new Map(); // mit vorVersuch: je Neuem die Wege (wie vorVersuch, p einzeln in "ps")
  const vvGruppe = (summeHier, heute, p, still, ruhig, laenge) => {
    const g = vvGruppen.get(summeHier);
    if (g) { g.anzahl++; if (p > 0) g.anzahlTasten++; g.ps.push(p); g.still ||= still; g.ruhig ||= ruhig; if (laenge > g.laenge) g.laenge = laenge; }
    else vvGruppen.set(summeHier, { heute, anzahl: 1, anzahlTasten: p > 0 ? 1 : 0, ps: [p], still, ruhig, laenge });
  };
  const gruppe = vv ? vvGruppe : (summeHier, heute, p, still, ruhig, laenge) => {
    const g = gruppen.get(summeHier);
    if (g) { g.anzahl++; if (p > 0) g.anzahlTasten++; g.p += p; g.still ||= still; g.ruhig ||= ruhig; if (laenge > g.laenge) g.laenge = laenge; }
    else {
      const neu = { tasten: null, heute, knoten: null, p, still, ruhig, anzahl: 1, anzahlTasten: p > 0 ? 1 : 0, laenge };
      gruppen.set(summeHier, neu);
      aus.push(neu);
    }
  };
  // Ein Weg mit Sieg (kompakt): einzeln, mit seinem Plan oder mit Tasten und Knoten (die Listen gehören dem Weg).
  const siegWeg = (t, kn, heute, p, still, ruhig) => {
    if (planVon) aus.push({ tasten: null, heute, knoten: null, plan: planVon({ tasten: t, knoten: kn, heute }), p, still, ruhig, anzahl: 1, anzahlTasten: p > 0 ? 1 : 0, laenge: t.length });
    else aus.push({ tasten: t, heute, knoten: kn, p, still, ruhig, anzahl: 1, anzahlTasten: p > 0 ? 1 : 0 });
  };
  const ereignis = (e) => {
    if (logs.length) logs[logs.length - 1].push(e);
    else if (e.sieg) siegWeg(e.tasten, e.knoten, e.heute, e.p, e.still, e.ruhig);
    else gruppe(e.summe, e.heute, e.p, e.still, e.ruhig, e.laenge);
  };
  // Das Protokoll einer kleinen Wahl für jede ihrer Tasten: Die Tasten führen zu verschiedenen Absätzen, danach geht
  // alles gleich weiter. Anders sind nur die Taste und der Absatz auf dem Weg (an Stelle iT und iK), p (0 beim
  // Abwarten, sonst gleich: jede Taste teilt p durch dieselbe Zahl), still und ruhig.
  const spieleAb = (log, k, iT, iK, still, ruhig) => {
    const aussen = logs.length === 0; // dann gleich in "aus", ohne neue Ereignisse
    for (const w of k.wege) {
      for (const e of log) {
        const p = w.warten ? 0 : e.p;
        const st = still && w.still && e.still, ru = ruhig && w.ruhig && e.ruhig;
        if (e.sieg) {
          const t = e.tasten.slice(), kn = e.knoten.slice();
          t[iT] = w.taste;
          kn[iK] = w.ziel;
          if (aussen) siegWeg(t, kn, e.heute, p, st, ru);
          else ereignis({ sieg: true, tasten: t, knoten: kn, heute: e.heute, p, still: st, ruhig: ru });
        } else if (aussen) gruppe(e.summe, e.heute, p, st, ru, e.laenge);
        else ereignis({ sieg: false, summe: e.summe, heute: e.heute, p, still: st, ruhig: ru, laenge: e.laenge });
      }
    }
  };
  const geh = (name, p, still, ruhig) => {
    const k = plan[name];
    knoten.push(name);
    merke(k.merkt);
    if (k.art === ENDE) {
      const r = rahmen.length ? rahmen[rahmen.length - 1] : null; // nur die innerste offene Wahl; beim Schließen geht es an die äußere weiter
      if (r) (r.imWarten ? r.gewartet : r.mitTaste).add(summe);
      const sieg = siegNr >= 0 && zahl[siegNr] > 0;
      // Mit "plan": Wege mit Sieg ohne Tasten und Knoten, nur mit ihrem Plan (spart Speicher, wo es sehr viele gibt).
      if (vv) {
        // Der Weg einmal (ohne die anderen Tasten kleiner Wahlen), seine Gruppe mit allen Tasten.
        aus.push({ tasten: [...tasten], heute: heuteJetzt(), knoten: [...knoten], p, still, ruhig, anzahl: 1, anzahlTasten: p > 0 ? 1 : 0, klein: kleinStapel.length ? kleinStapel.slice() : null });
        if (logs.length) ereignis({ sieg: false, summe, heute: heuteJetzt(), p, still, ruhig, laenge: tasten.length });
        else gruppe(summe, heuteJetzt(), p, still, ruhig, tasten.length);
      } else if (!kompakt) aus.push({ tasten: [...tasten], heute: heuteJetzt(), knoten: [...knoten], p, still, ruhig, anzahl: 1, anzahlTasten: p > 0 ? 1 : 0 });
      else if (logs.length) ereignis(sieg ? { sieg: true, tasten: [...tasten], knoten: [...knoten], heute: heuteJetzt(), p, still, ruhig } : { sieg: false, summe, heute: heuteJetzt(), p, still, ruhig, laenge: tasten.length });
      else if (sieg) siegWeg(planVon ? tasten : [...tasten], planVon ? knoten : [...knoten], heuteJetzt(), p, still, ruhig);
      else gruppe(summe, heuteJetzt(), p, still, ruhig, tasten.length);
    } else if (k.art === WEITER) geh(k.ziel, p, still, ruhig);
    else if (k.art === WEICHE) {
      let ziel;
      for (const w of k.weiche) if (w.wenn === undefined || gilt(w.wenn, weiss)) { ziel = w.ziel; break; }
      geh(ziel, p, still, ruhig);
    } else {
      // Wahl oder Takt. Beim Takt (zu früh, im Takt, abgewartet) trifft, wer zufällig drückt, jeden Zeitpunkt gleich oft
      // (Annahme: wie eine Wahl mit drei Tasten). Abwarten an einer Wahl ist ein eigener Weg, aber wer zufällig drückt,
      // drückt immer eine Taste: p ist dort 0.
      const r = k.hatWarten ? { mitTaste: new Set(), gewartet: new Set(), imWarten: false } : null;
      if (r) rahmen.push(r);
      if (zusammenlegen && k.klein) {
        // Kleine Wahl: nur die erste Taste durchrechnen (mit still und ruhig wahr, p wie bei jeder Taste), dann für jede
        // Taste abspielen. Beim Abwarten kommt Kunibert an dieselben Enden wie mit einer Taste.
        const log = [];
        logs.push(log);
        const w = k.wege[0];
        tasten.push(w.taste);
        const iT = tasten.length - 1, iK = knoten.length;
        if (vv) kleinStapel.push([iK - 1, k]);
        geh(w.ziel, p / k.teiler, true, true);
        if (vv) kleinStapel.pop();
        tasten.pop();
        logs.pop();
        spieleAb(log, k, iT, iK, still, ruhig);
        if (r) r.gewartet = new Set(r.mitTaste);
      } else for (const w of k.wege) {
        if (r) r.imWarten = w.warten;
        merke(w.merkt);
        tasten.push(w.taste);
        geh(w.ziel, w.warten ? 0 : p / k.teiler, still && w.still, ruhig && w.ruhig);
        tasten.pop();
        vergiss(w.merkt);
      }
      // Abwarten an dieser Stelle: Bringt es ein Wort, das keine Taste hier bringt? Ist danach noch ein Sieg möglich?
      if (r) {
        rahmen.pop();
        markiert.fill(0);
        for (const x of r.mitTaste) for (const i of bitsVon(x)) markiert[i] = 1;
        let bringt = false, sieg = false;
        for (const x of r.gewartet) for (const i of bitsVon(x)) {
          if (i === siegNr) sieg = true;
          else if (!markiert[i] && !vor.has(woerter[i])) bringt = true;
        }
        warten.push({ name, bringt, sieg });
        // Was hier geschah, gehört auch zur Wahl darüber.
        const o = rahmen.length ? rahmen[rahmen.length - 1] : null;
        if (o) { const z = o.imWarten ? o.gewartet : o.mitTaste; for (const x of r.mitTaste) z.add(x); for (const x of r.gewartet) z.add(x); }
      }
    }
    vergiss(k.merkt);
    knoten.pop();
  };
  geh(folge.start, 1, true, true);
  aus.warten = warten; // je Wahl mit Abwarten, in der Reihenfolge des Wegs: { name, bringt, sieg }
  if (vv) aus.gruppen = [...vvGruppen.values()];
  return aus;
}

/**
 * Gewinnt an diesem Tag auch ein Weg, auf dem an jeder Stelle gedrückt wird? Kein Abwarten an einer Frage; an einer
 * Takt-Stelle zählt zu früh und im Takt, aber nicht der verpasste Takt. wissen: das Vorwissen am Morgen, ohne Sieg.
 */
export function gewinntMitTasten(folge, wissen) {
  const gesehen = new Set(); // Knoten mit dem Neuen von heute, von denen kein Weg zum Sieg führt
  const geh = (name, davor) => {
    const k = folge.knoten[name];
    const heute = new Set([...davor, ...liste(k.merkt)]);
    if (k.ende) return heute.has(SIEG);
    const hier = JSON.stringify([name, ...[...heute].sort()]);
    if (gesehen.has(hier)) return false;
    gesehen.add(hier);
    if (k.takt) return geh(k.takt.frueh, heute) || geh(k.takt.ziel, heute);
    if (k.wahl) return Object.values(k.wahl).some((w) => geh(w.ziel, new Set([...heute, ...liste(w.merkt)])));
    if (k.weiche) return geh(k.weiche.find((w) => w.wenn === undefined || gilt(w.wenn, { has: (x) => wissen.has(x) || heute.has(x) })).ziel, heute);
    return geh(k.weiter, heute);
  };
  return geh(folge.start, new Set());
}

/**
 * Was von den Wegen ohne Sieg an diesem Tag bleibt: je verschiedenem Ausgang die Wörter von heute aus "behalten", als
 * Liste (ohne doppelte). Jeder Weg zählt: jede Taste, Abwarten und jeder Ausgang im Takt.
 */
export function verlorenMit(folge, wissen, behalten) {
  const gesehen = new Set();
  const aus = new Map();
  const geh = (name, davor) => {
    const k = folge.knoten[name];
    const heute = new Set([...davor, ...liste(k.merkt)]);
    const hier = JSON.stringify([name, ...[...heute].sort()]);
    if (gesehen.has(hier)) return;
    gesehen.add(hier);
    if (k.ende) {
      if (heute.has(SIEG)) return;
      const bleibt = [...heute].filter((x) => behalten.has(x) && !wissen.has(x)).sort();
      aus.set(bleibt.join(" "), bleibt);
    } else if (k.takt) for (const z of [k.takt.frueh, k.takt.ziel, k.weiter]) geh(z, heute);
    else if (k.wahl) for (const w of [...Object.values(k.wahl), ...(k.warten ? [k.warten] : [])]) geh(w.ziel, new Set([...heute, ...liste(w.merkt)]));
    else if (k.weiche) geh(k.weiche.find((w) => w.wenn === undefined || gilt(w.wenn, { has: (x) => wissen.has(x) || heute.has(x) })).ziel, heute);
    else geh(k.weiter, heute);
  };
  geh(folge.start, new Set());
  return [...aus.values()];
}

const ENDE = 0, WEITER = 1, WEICHE = 2, WAHL = 3;
const vorbereitetCache = new WeakMap();
/** Eine Folge für tagWege vorbereitet: Wörter als Nummern, je Knoten Art und Wege. */
function vorbereitet(folge) {
  let v = vorbereitetCache.get(folge);
  if (v) return v;
  const woerter = [...merkbar(folge)];
  if (woerter.length > 52) throw new Error(`${folge.id}: mehr als 52 Wörter an einem Tag; tagWege in abenteuer/geruest.mjs rechnet mit höchstens 52`);
  const nr = new Map(woerter.map((w, i) => [w, i]));
  const nummern = (m) => liste(m).map((w) => nr.get(w));
  const knoten = {};
  for (const [name, k] of Object.entries(folge.knoten)) {
    const e = { merkt: nummern(k.merkt), art: WAHL, hatWarten: false };
    if (k.ende) e.art = ENDE;
    else if (k.takt) {
      e.teiler = 3;
      e.wege = [[TAKT.frueh, k.takt.frueh], [TAKT.ziel, k.takt.ziel], [TAKT.weiter, k.weiter]].map(([taste, ziel]) => ({ taste, ziel, merkt: [], warten: false, still: taste === TAKT.weiter, ruhig: taste === TAKT.weiter }));
    } else if (k.weiter !== undefined) { e.art = WEITER; e.ziel = k.weiter; }
    else if (k.weiche !== undefined) { e.art = WEICHE; e.weiche = k.weiche; }
    else {
      const tasten = Object.keys(k.wahl);
      const ohne = ohneDruck(k);
      e.teiler = tasten.length;
      e.hatWarten = k.warten !== undefined;
      e.wege = tasten.map((taste) => ({ taste, ziel: k.wahl[taste].ziel, merkt: nummern(k.wahl[taste].merkt), warten: false, still: taste === ohne, ruhig: taste === k.ohne_wahl }));
      if (e.hatWarten) e.wege.push({ taste: WARTEN, ziel: k.warten.ziel, merkt: nummern(k.warten.merkt), warten: true, still: WARTEN === ohne, ruhig: false });
    }
    knoten[name] = e;
  }
  for (const [name, e] of Object.entries(knoten)) e.klein = kleineWahl(folge, name);
  v = { woerter, nr, knoten, siegNr: nr.get(SIEG) ?? -1, bits: new Map(), heuteJe: new Map() };
  vorbereitetCache.set(folge, v);
  return v;
}

/**
 * Eine kleine Wahl (seit 17.12.2026, Tag 2 mit mehr Wahlen): eine Wahl (kein Takt), deren Tasten und Abwarten nichts
 * merken und je zu einem Absatz führen, der nichts merkt und mit "weiter" an denselben Knoten geht. Danach ist alles
 * gleich, welche Taste es war; nur Tasten, Absatz, p, still und ruhig des Wegs unterscheiden sich.
 */
export function kleineWahl(folge, name) {
  const k = folge.knoten[name];
  if (!k?.wahl || k.takt) return false;
  const ziele = [...Object.values(k.wahl), ...(k.warten !== undefined ? [k.warten] : [])];
  let weiter;
  for (const o of ziele) {
    if (liste(o.merkt).length) return false;
    const z = folge.knoten[o.ziel];
    if (!z || z.ende || z.takt || z.wahl || z.weiche !== undefined || z.weiter === undefined || liste(z.merkt).length) return false;
    if (weiter === undefined) weiter = z.weiter;
    else if (z.weiter !== weiter) return false;
  }
  return ziele.length > 1;
}

/**
 * Alle Teilmengen der Wörter (sortiert, je Teilmenge sortiert), mit der leeren zuerst: So viele Arten, mit Wissen aus
 * der Staffel davor zu beginnen (jedes Wort hat Kunibert dort gewonnen oder nicht).
 */
export function teilmengen(woerter) {
  const w = [...new Set(woerter)].sort();
  const aus = [];
  for (let m = 0; m < 2 ** w.length; m++) aus.push(w.filter((_, i) => Math.floor(m / 2 ** i) % 2));
  return aus;
}

/**
 * Rechnet die ganze Staffel durch. Gewonnen ist, wer an irgendeinem Tag das Wort "sieg" merkt (im Gerüst: Tag 6 oder,
 * nach einer Umkehr, Tag 7). "versuch" ist der erste Tag, an dem ein Sieg möglich ist.
 * mitgenommen (Staffel n ≥ 2: mitnehmenVor(n)): Tag 1 beginnt mit jeder Teilmenge dieser Wörter, je als eigener
 * Anfang mit einem Weg (Raten: jeder Anfang gleich wahrscheinlich). Ohne (Staffel 1): nur ohne Wissen, wie bisher.
 * klein: false rechnet jede Taste kleiner Wahlen einzeln (tagWege; nur für den Test, der beides vergleicht).
 * mitWieder: false lässt „Kommt der letzte Tag wieder“ weg (nur für den Lasttest).
 */
export function rechne(tage, { plan, mitgenommen = [], klein = true, mitWieder = true } = {}) {
  if (typeof plan !== "function") throw new Error("rechne: plan fehlt (planFuer(<Nummer der Staffel>))");
  const anfaenge = teilmengen(mitgenommen);
  const letzter = tage.length - 1;
  // Welche Wege es gibt, hängt nur von den Wörtern ab, nach denen die Weichen dieses oder eines späteren Tags fragen.
  // Darauf wird gekürzt (schneller).
  const zaehlt = tage.map((_, i) => new Set([SIEG, ...tage.slice(i).flatMap((t) => [...bedingungsWoerter(t.folge)])]));
  const kurz = (i, wissen) => (i > letzter ? new Set([...wissen].filter((x) => x === SIEG)) : new Set([...wissen].filter((x) => zaehlt[i].has(x))));
  const versuch = tage.findIndex((t) => merkbar(t.folge).has(SIEG));
  // Kurze Schlüssel für Mengen von Wörtern (je Wort ein Zeichen, sortiert): Es gibt sehr viele davon im Speicher.
  const zeichen = new Map();
  const wortVon = new Map();
  const kennung = (woerter) => {
    const z = [];
    for (const x of woerter) {
      let c = zeichen.get(x);
      if (c === undefined) { c = String.fromCharCode(0x100 + zeichen.size); zeichen.set(x, c); wortVon.set(c, x); }
      z.push(c);
    }
    return z.sort().join("");
  };
  // Ein Stand bis zum Versuchstag: je Tag, was er gebracht hat (stand), und was Kunibert aus der Staffel davor
  // mitgebracht hat (mit). Ab dem Versuchstag zählt nur das Wissen: Es steht dann nur im Schlüssel (k, stand ist null).
  const vereint = (s) => (s.stand === null ? new Set(Array.from(s.k, (c) => wortVon.get(c))) : new Set([...s.mit, ...s.stand.flat()]));
  // Gleiches Wissen vor einem Tag ist dasselbe Objekt mit einer Nummer (für die Fragen, die erst am Ende gestellt werden).
  const einheitWissen = new Map();
  const wissenNr = [];
  const nrVor = (i, wissen) => {
    const w = kurz(i, wissen);
    const k = `${i}|${kennung(w)}`;
    let n = einheitWissen.get(k);
    if (n === undefined) { n = wissenNr.length; wissenNr.push(w); einheitWissen.set(k, n); }
    return n;
  };
  // Welche Wege ein Tag hat, hängt nur an dem Wissen, nach dem seine Weichen fragen und das er selbst merken kann
  // (tagWege fragt nur danach: Weichen, und ob Abwarten etwas Neues bringt). Viele Stände teilen sich das (tagSchluessel).
  const heuteWoerter = tage.map((t) => new Set([...bedingungsWoerter(t.folge), ...merkbar(t.folge)]));
  const tagSchluessel = (i, wissen) => `${i}|${kennung([...kurz(i, wissen)].filter((x) => heuteWoerter[i].has(x)))}`;
  // Alle Wege eines Tags. Vor dem ersten Versuch zusammengefasst (vorVersuch: je Neuem eine Gruppe, ohne Tasten und
  // Knoten) und je tagSchluessel einmal im Speicher, für alle Anfänge; was der Tag Neues bringen kann, steht dann
  // gleich in heuteCache. Die Scheinwahlen hängen zudem am Wissen, das heute auch gemerkt werden kann (sie fragen: Was
  // ist neu?): Sie stehen je wahlenSchluessel bei den Gruppen. Ab dem Versuchstag nicht im Speicher: Dort gibt es je
  // Wissen nur einen Stand, aber sehr viele Wege (mit Abwarten zu viele für den Speicher).
  const cache = new Map();
  const merkbarJe = tage.map((t) => merkbar(t.folge));
  const wahlenSchluessel = (i, wissen) => kennung([...wissen].filter((x) => merkbarJe[i].has(x)));
  const wegeVon = (i, wissen, { wahlen = false } = {}) => {
    const w = kurz(i, wissen);
    // Nach dem Versuchstag (dort zählt auch, welche Tasten gewannen) kommen die Wege mit Sieg nur mit ihrem Plan.
    if (versuch >= 0 && i > versuch) return tagWege(tage[i].folge, [...w], { kompakt: true, klein, plan: (weg) => plan(weg, w, tage[i].folge) });
    if (versuch >= 0 && i >= versuch) return tagWege(tage[i].folge, [...w], { kompakt: true, klein });
    const k = tagSchluessel(i, wissen);
    let gruppen = cache.get(k);
    const ws = wahlen ? wahlenSchluessel(i, wissen) : null;
    if (gruppen && (!wahlen || gruppen.wahlen.has(ws))) return gruppen;
    const wege = tagWege(tage[i].folge, [...w], klein ? { vorVersuch: true } : {}); // ohne klein: jeder Weg einzeln, wie vor dem 17.12.2026
    if (!gruppen) { gruppen = vorVersuch(wege, tage[i].nr); cache.set(k, gruppen); merkeHeute(i, k, gruppen); }
    // Die Scheinwahlen für dieses Wissen, solange alle Wege da sind (sonst wird der Tag dafür noch einmal gerechnet).
    if (wahlen) gruppen.wahlen.set(ws, scheinwahlen(tage[i], wissen, wege));
    return gruppen;
  };
  // Nur, was ein Tag Neues bringen kann, für die Fragen „noch gewinnbar?“: je Weg nur die Wörter, nach denen ein
  // späterer Tag noch fragt (nach dem letzten Tag nur der Sieg), ohne doppelte. Gleiche Listen von Wörtern sind
  // dasselbe Objekt (einheit): So bleibt der Speicher klein, auch wenn sehr viele Stände dieselben Wörter bringen.
  const heuteCache = new Map();
  const einheit = new Map();
  const zaehltDanach = (i, x) => x === SIEG || (i < letzter && zaehlt[i + 1].has(x));
  const merkeHeute = (i, k, wege) => {
    if (heuteCache.has(k)) return heuteCache.get(k);
    const verschieden = new Map();
    for (const weg of wege) {
      const h = [...weg.heute].filter((x) => zaehltDanach(i, x)).sort();
      const sk = `${i}|${kennung(h)}`;
      if (verschieden.has(sk)) continue;
      if (!einheit.has(sk)) einheit.set(sk, new Set(h));
      verschieden.set(sk, einheit.get(sk));
    }
    heuteCache.set(k, [...verschieden.values()]);
    return heuteCache.get(k);
  };
  const heuteVon = (i, wissen) => {
    const k = tagSchluessel(i, wissen);
    return heuteCache.get(k) ?? merkeHeute(i, k, wegeVon(i, wissen));
  };

  // Kann man aus diesem Wissen (vor Tag i) noch gewinnen, ohne einen Tag zu wiederholen?
  const gewinnbarCache = new Map();
  const gewinnbar = (i, wissen) => {
    if (wissen.has(SIEG)) return true;
    if (i > letzter) return false;
    wissen = kurz(i, wissen);
    const k = `${i}|${kennung(wissen)}`;
    if (gewinnbarCache.has(k)) return gewinnbarCache.get(k);
    let ja = false;
    for (const heute of heuteVon(i, wissen)) if (gewinnbar(i + 1, new Set([...wissen, ...heute]))) { ja = true; break; }
    gewinnbarCache.set(k, ja);
    return ja;
  };
  // Gewinnt man an genau diesem Tag (ohne die Tage danach)?
  const heuteGewinnbar = (i, wissen) => heuteVon(i, wissen).some((heute) => heute.has(SIEG));

  const wahlenHoechstens = new Map();
  const wegeJeTag = tage.map(() => 0);
  let siegWege = 0, alleWege = 0, siegWegeTasten = 0, alleWegeTasten = 0, siegP = 0, stillSieg = false, ruhigSieg = false;
  const siegAmTag = new Map();
  const plaene = new Map();
  const scheinwahl = new Map();
  const verschenkt = new Map();
  const warten = { orte: new Set(), bringt: new Map(), sieg: new Map() };
  // Der letzte Tag kommt am Gerät wieder, bis Kunibert gewinnt (Karte Format 11, seit 23.12.2026; was er dort lernt,
  // behält er: "wieder" weiter unten). Gewinnt dort nur das Abwarten, kommt ein Kind, das immer eine Taste drückt, nie weiter.
  // ohneSieg: Wege, auf denen am Morgen des letzten Tags der Sieg noch fehlt; nurAbwarten: die davon, auf denen heute nur
  // gewinnt, wer an einer Stelle nicht drückt. …Tasten: nur Wege, auf denen auch davor immer eine Taste gedrückt wurde.
  const letzterTag = { ohneSieg: 0, nurAbwarten: 0, ohneSiegTasten: 0, nurAbwartenTasten: 0, beispiel: null };
  // Am ersten Versuchstag (je Stand, gewichtet mit den Wegen bis dahin): Sieg gleich möglich? Raten? Immer dieselbe Taste?
  // Nach einer Umkehr: Kann der Tag danach gewinnen?
  let wegeVorVersuch = 0, sofort = 0, wegeVorVersuchTasten = 0, sofortTasten = 0, umkehr = 0, umkehrDannSieg = 0;
  let ratenSumme = 0, ratenGewicht = 0, besteRaten = 0, schlechtesteRaten = 1;
  const eineTaste = { schwert: 0, schild: 0, laterne: 0 };
  let eineTasteGewicht = 0;
  const amVersuchstag = (wege, gewicht, gewichtTasten) => {
    wegeVorVersuch += gewicht;
    wegeVorVersuchTasten += gewichtTasten;
    const siegWegeHier = wege.filter((w) => w.heute.has(SIEG));
    if (siegWegeHier.length) {
      sofort += gewicht;
      sofortTasten += gewichtTasten;
      const p = siegWegeHier.reduce((a, w) => a + w.p, 0);
      // Raten und „immer dieselbe Taste“ beschreiben ein Kind, das drückt: gewichtet mit den Wegen, auf denen an den Tagen
      // davor immer eine Taste gedrückt wurde (so bleiben die Zahlen mit denen vor dem Abwarten vergleichbar).
      ratenSumme += p * gewichtTasten; ratenGewicht += gewichtTasten;
      besteRaten = Math.max(besteRaten, p); schlechtesteRaten = Math.min(schlechtesteRaten, p);
      eineTasteGewicht += gewichtTasten;
      for (const t of Object.keys(eineTaste)) if (siegWegeHier.some((w) => w.tasten.every((x) => x === t || x === TAKT.frueh))) eineTaste[t] += gewichtTasten;
    }
  };
  const abVersuch = (i) => versuch >= 0 && i >= versuch;

  // Ein Tag für alle Stände: zählt, was er bringt, und gibt die Stände danach zurück. Ein Stand: je Tag, was er
  // gebracht hat (stand), und was Kunibert aus der Staffel davor mitgebracht hat (mit); wege: alle Wege bis hierher;
  // wegeTasten: nur die, auf denen immer eine Taste gedrückt wurde (nie abgewartet).
  const rechneTag = (i, staende) => {
    const neu = new Map();
    let wegeHeute = 0;
    for (const [sk, s] of staende) {
      const wissen = vereint(s);
      const wege = wegeVon(i, wissen, { wahlen: !abVersuch(i) });
      const nach = new Map(); // ab dem Versuchstag: je Neuem (dasselbe Objekt) der Stand danach
      for (const w of wege) wegeHeute += w.anzahl * s.wege;
      if (!abVersuch(i)) zaehleScheinwahlen(wege.wahlen.get(wahlenSchluessel(i, wissen)), scheinwahl, verschenkt);
      zaehleWarten(wege.wartenKurz ?? wartenKurz(wege.warten, tage[i].nr), warten, s.wege, abVersuch(i));
      if (i === versuch) amVersuchstag(wege, s.wege, s.wegeTasten);
      if (i === letzter && !wissen.has(SIEG)) {
        letzterTag.ohneSieg += s.wege;
        letzterTag.ohneSiegTasten += s.wegeTasten;
        if (wege.some((w) => w.heute.has(SIEG)) && !gewinntMitTasten(tage[i].folge, wissen)) {
          letzterTag.nurAbwarten += s.wege;
          letzterTag.nurAbwartenTasten += s.wegeTasten;
          letzterTag.beispiel ??= [...wissen].sort();
        }
      }
      // Ab dem Versuchstag gibt es je Wissen genau einen Stand: gleich festhalten, was dieser Tag Neues bringen kann.
      // So rechnen die Fragen weiter unten („noch gewinnbar?“) denselben Tag nicht ein zweites Mal durch.
      if (abVersuch(i)) merkeHeute(i, tagSchluessel(i, wissen), wege);
      for (const w of wege) {
        wahlenHoechstens.set(tage[i].nr, Math.max(wahlenHoechstens.get(tage[i].nr) ?? 0, w.laenge ?? w.tasten.length));
        const n = w.anzahl * s.wege; // Wege bis hierher mal Wege heute, die gleich enden
        const nTasten = w.anzahlTasten * s.wegeTasten;
        if (w.heute.has(SIEG) && !wissen.has(SIEG)) {
          siegAmTag.set(tage[i].nr, (siegAmTag.get(tage[i].nr) ?? 0) + n);
          const p = (w.plan ??= plan(w, wissen, tage[i].folge));
          plaene.set(p, (plaene.get(p) ?? 0) + n);
        }
        if (i === letzter) {
          alleWege += n;
          alleWegeTasten += nTasten;
          if (wissen.has(SIEG) || w.heute.has(SIEG)) { siegWege += n; siegWegeTasten += nTasten; siegP += s.p * w.p; if (s.still && w.still) stillSieg = true; if (s.ruhig && w.ruhig) ruhigSieg = true; }
          continue;
        }
        // Bis zum ersten Versuch zählt jeder Tag für sich (für das Wiederholen). Danach reicht das Wissen, nach dem
        // ein späterer Tag noch fragt.
        let k;
        if (abVersuch(i)) {
          k = nach.get(w.heute);
          if (k === undefined) { k = kennung(kurz(i + 1, new Set([...wissen, ...w.heute]))); nach.set(w.heute, k); }
        } else k = `${sk}|${kennung(w.heute)}`; // der Schlüssel des Stands davor und das Neue: verschieden je Verlauf
        const alt = neu.get(k);
        if (alt) { alt.wege += n; alt.wegeTasten += nTasten; alt.p = pDazu(alt.p, s.p, w); alt.still ||= s.still && w.still; alt.ruhig ||= s.ruhig && w.ruhig; }
        else if (abVersuch(i)) neu.set(k, { mit: KEINE, stand: null, k, wege: n, wegeTasten: nTasten, p: pDazu(undefined, s.p, w), still: s.still && w.still, ruhig: s.ruhig && w.ruhig });
        else neu.set(k, { mit: s.mit, stand: [...s.stand, (w.sortiert ??= [...w.heute].sort())], vor: s.vor, wege: n, wegeTasten: nTasten, p: pDazu(undefined, s.p, w), still: s.still && w.still, ruhig: s.ruhig && w.ruhig });
      }
    }
    wegeJeTag[i] += wegeHeute;
    return neu;
  };

  // Bis zum ersten Versuch rechnet jeder Anfang für sich, einer nach dem anderen (N1205-1300-a, Teil 4): Die Stände
  // merken jeden Tag einzeln und wären für alle Anfänge zusammen zu viele für den Speicher. Von den Ständen bleibt nur,
  // was die Fragen danach brauchen: je Tag die Stände nach dem Wissen, nach dem ein späterer Tag noch fragt (für die
  // Sackgassen, mit dem ersten Stand als Beispiel), das Wissen vor jedem Tag (fürs Wiederholen) und die Stände am
  // Morgen des Versuchstags, nach Wissen zusammengelegt. Die Reihenfolge ist dieselbe wie mit allen Anfängen auf
  // einmal (erst alle Stände des ersten Anfangs, dann die des zweiten …), die Zahlen auch.
  if (versuch < 1) throw new Error("rechne: Der erste Sieg muss an einem späteren Tag als Tag 1 möglich sein");
  const vorGruppen = Array.from({ length: versuch }, () => ({ gruppen: new Map(), staende: 0, wegeAlle: 0 }));
  const wiederholenGruppen = new Map();
  const eingang = new Map();
  for (const mit of anfaenge) {
    let staende = new Map([[`${kennung(mit)}#`, { mit, stand: [], vor: String(nrVor(0, new Set(mit))), wege: 1, wegeTasten: 1, p: 1 / anfaenge.length, still: true, ruhig: true }]]);
    for (let i = 0; i < versuch; i++) {
      staende = rechneTag(i, staende);
      const v = vorGruppen[i];
      // Je Stand das Wissen am Morgen des nächsten Tags als Nummer; "vor" sammelt sie für jeden Tag bis hierher.
      for (const s of staende.values()) {
        const n = nrVor(i + 1, vereint(s));
        s.vor += `,${n}`;
        v.staende++;
        v.wegeAlle += s.wege;
        const g = v.gruppen.get(n);
        if (g) { g.staende++; g.wege += s.wege; } else v.gruppen.set(n, { staende: 1, wege: s.wege, beispiel: s.stand, beispielMit: s.mit });
      }
    }
    // Fürs Wiederholen: je Stand das Wissen am Morgen jedes Tags bis zum Versuchstag (das Mitgebrachte bleibt dabei).
    for (const s of staende.values()) wiederholenGruppen.set(s.vor, (wiederholenGruppen.get(s.vor) ?? 0) + s.wege);
    // Ab dem ersten Versuch zählt nur noch, was Kunibert weiß (nicht, an welchem Tag): gleiche Stände zusammenlegen.
    zusammen(staende, (s) => kennung(kurz(versuch, vereint(s))), eingang);
  }
  // Ab dem Versuchstag alle Anfänge zusammen (je Wissen ein Stand).
  const nachTag = [];
  let staende = eingang;
  for (let i = versuch; i <= letzter; i++) {
    const neu = rechneTag(i, staende);
    if (i < letzter) { staende = neu; nachTag.push(neu); }
  }

  // Sackgassen: Stand nach Tag d, aus dem kein Weg der restlichen Tage zum Sieg führt.
  const sackgassen = [];
  for (let d = 0; d < letzter; d++) {
    let staendeTot = 0, wegeTot = 0, beispiel = null, beispielMit = null, staendeAlle, wegeAlle;
    if (d < versuch) {
      const v = vorGruppen[d];
      for (const [n, g] of v.gruppen) {
        if (!gewinnbar(d + 1, wissenNr[n])) { staendeTot += g.staende; wegeTot += g.wege; beispiel ??= g.beispiel; beispielMit ??= g.beispielMit; }
      }
      staendeAlle = v.staende;
      wegeAlle = v.wegeAlle;
    } else {
      const m = nachTag[d - versuch];
      for (const s of m.values()) {
        if (!gewinnbar(d + 1, vereint(s))) { staendeTot++; wegeTot += s.wege; beispiel ??= [[...vereint(s)].sort()]; beispielMit ??= s.mit; }
      }
      staendeAlle = m.size;
      wegeAlle = [...m.values()].reduce((a, s) => a + s.wege, 0);
    }
    // Mit Wissen aus der Staffel davor nennt das Beispiel auch, womit Kunibert in die Staffel kam.
    sackgassen.push({ nachTag: d + 1, staende: staendeAlle, staendeTot, wegeTot, wegeAlle, beispiel, ...(beispielMit?.length ? { beispielMitgenommen: beispielMit } : {}) });
  }

  // Nach einer Umkehr am ersten Versuchstag: Kann der Tag danach gewinnen (mit dem, was die Umkehr gebracht hat)?
  // Die Stände nach dem Versuchstag ohne Sieg sind genau die Umkehren (gewichtet mit ihren Wegen).
  if (versuch < letzter) {
    for (const s of nachTag[0].values()) {
      const wissen = vereint(s);
      if (wissen.has(SIEG)) continue;
      umkehr += s.wege;
      if (heuteGewinnbar(versuch + 1, wissen)) umkehrDannSieg += s.wege;
    }
  }

  // Der letzte Tag kommt wieder, und Kunibert behält, was er dort gelernt hat (Karte Format 12, behaltenWoerter): Von
  // jedem Stand am Morgen des letzten Tags aus jede Umkehr weiter, bis nichts Neues mehr kommt. Aus jedem dieser Stände
  // muss der Sieg möglich sein, auch für ein Kind, das immer eine Taste drückt. null heißt: nicht gerechnet (mitWieder: false, oder erst der
  // letzte Tag kann gewinnen; das gibt es in keiner Staffel, dann fehlten hier die Stände vor ihm).
  const wieder = mitWieder && versuch < letzter ? { staende: 0, ohneSieg: 0, nurAbwarten: 0, beispiel: null } : null;
  if (wieder) {
    const behalten = new Set(behaltenWoerter(tage.map((t) => t.folge), tage[letzter].folge.id));
    // Je Stand nur sein Schlüssel (tagSchluessel): Er enthält jedes Wort, nach dem eine Weiche des letzten Tags fragt (nur
    // die ändern seine Wege), und braucht wenig Speicher. Die Liste wächst, während sie durchgegangen wird.
    const staende = new Set();
    for (const s of nachTag.at(-1).values()) {
      const wissen = vereint(s);
      if (!wissen.has(SIEG)) staende.add(tagSchluessel(letzter, wissen));
    }
    const anfang = staende.size;
    let n = 0;
    for (const k of staende) {
      const wissen = new Set(Array.from(k.slice(k.indexOf("|") + 1), (c) => wortVon.get(c)));
      if (n++ >= anfang) { // Der Morgen des ersten Versuchs steht schon oben in letzterTag und in umkehrDannSieg.
        wieder.staende++;
        if (!gewinntMitTasten(tage[letzter].folge, wissen)) {
          if (heuteGewinnbar(letzter, wissen)) wieder.nurAbwarten++; else wieder.ohneSieg++;
          wieder.beispiel ??= [...wissen].sort();
        }
      }
      for (const heute of verlorenMit(tage[letzter].folge, wissen, behalten)) staende.add(tagSchluessel(letzter, new Set([...wissen, ...heute])));
    }
  }

  // Vor dem ersten Versuch: Ab welchem Tag muss man spielen, um noch zu gewinnen? (Wiederholen ersetzt das Wissen
  // dieses Tages, die Tage danach sind wieder offen; so führt es das Gerät.) Das Wissen aus der Staffel davor bleibt
  // beim Wiederholen: Es kommt von keinem Tag dieser Staffel.
  const wiederholen = new Map();
  for (const [vor, wege] of wiederholenGruppen) {
    const vorTag = vor.split(",").map((n) => wissenNr[Number(n)]);
    let ab = null;
    for (let r = versuch; r >= 0; r--) if (gewinnbar(r, vorTag[r])) { ab = r + 1; break; }
    const k = ab === null ? "nie" : String(ab);
    wiederholen.set(k, (wiederholen.get(k) ?? 0) + wege);
  }
  for (const t of Object.keys(eineTaste)) eineTaste[t] = eineTasteGewicht ? eineTaste[t] / eineTasteGewicht : 0;

  return {
    ...(anfaenge.length > 1 ? { mitgenommen: [...new Set(mitgenommen)].sort() } : {}),
    eineTaste,
    tage: tage.map((t) => ({ nr: t.nr, quelle: t.quelle, id: t.folge.id })),
    versuchTag: tage[versuch]?.nr,
    wegeJeTag,
    wahlenHoechstens: Object.fromEntries(wahlenHoechstens),
    alleWege, siegWege,
    siegAnteil: siegWege / alleWege,
    // Dasselbe nur für Wege, auf denen immer eine Taste gedrückt wurde (nie abgewartet).
    alleWegeTasten, siegWegeTasten,
    siegAnteilTasten: siegWegeTasten / alleWegeTasten,
    wegeVorVersuchTasten, sofortTasten,
    siegAmTag: Object.fromEntries(siegAmTag),
    siegRaten: siegP,
    siegOhneDruecken: stillSieg,
    siegGuteNacht: ruhigSieg,
    plaene: [...plaene.entries()].sort((a, b) => b[1] - a[1]),
    sackgassen,
    wegeVorVersuch, sofort,
    wiederholen: Object.fromEntries([...wiederholen.entries()].sort()),
    umkehr, umkehrDannSieg,
    letzterTag,
    wieder,
    ratenVersuchstag: { mittel: ratenGewicht ? ratenSumme / ratenGewicht : 0, bester: besteRaten, schlechtester: ratenGewicht ? schlechtesteRaten : 0 },
    woerter: wirkung(tage),
    gleicheZiele: gleicheZiele(tage),
    scheinwahl: [...scheinwahl.entries()].sort((a, b) => b[1] - a[1]),
    warten: {
      orte: warten.orte.size,
      bringt: [...warten.bringt.entries()].sort((a, b) => b[1] - a[1]),
      sieg: [...warten.sieg.entries()].sort((a, b) => b[1] - a[1]),
      gut: gutWarten(tage),
    },
    verschenkt: [...verschenkt.entries()].sort((a, b) => b[1] - a[1]),
  };
}

const KEINE = Object.freeze([]);
/**
 * Legt Stände mit demselben Wissen zusammen (Wege und Wahrscheinlichkeit addiert), in "aus" zu denen, die dort schon
 * stehen (ein Anfang nach dem anderen). "kennungVon" gibt den Schlüssel des Wissens eines Stands; der neue Stand hat
 * nur ihn (stand ist null).
 */
function zusammen(staende, kennungVon, aus) {
  for (const s of staende.values()) {
    const k = kennungVon(s);
    const alt = aus.get(k);
    if (alt) { alt.wege += s.wege; alt.wegeTasten += s.wegeTasten; alt.p += s.p; alt.still ||= s.still; alt.ruhig ||= s.ruhig; }
    else aus.set(k, { mit: KEINE, stand: null, k, wege: s.wege, wegeTasten: s.wegeTasten, p: s.p, still: s.still, ruhig: s.ruhig });
  }
  return aus;
}

/**
 * Der Plan eines gewonnenen Wegs (am Tag des Siegs) in Worten, für Staffel 1: Er hängt an ihren Knoten und Wörtern
 * (c1_jetzt, drin, abstieg …). Für jede andere Staffel gilt planNachKnoten (planFuer).
 */
export function planStaffel1(weg, wissen) {
  const k = { has: (x) => weg.knoten.includes(x) };
  const w = { has: (x) => wissen.has(x) || weg.heute.has(x) };
  const hinein = k.has("c1_jetzt") ? "in der Stille hinein" : k.has("c1_anders") ? "durchs Loch bei den Kiefern" : k.has("c1_zoegert") ? "gezögert, spät hinein" : "warten, bis er fort ist";
  const fenster = k.has("drin") ? "drinnen warten" : w.has("lockfeuer") || w.has("wiedergut") ? "Feuer des Köhlers" : "Dämmerung";
  const hinunter = k.has("suchen") ? "Rampe suchen" : w.has("abstieg") ? "Rampe" : "Seil";
  const stein = k.has("kalt") ? "Fläschchen" : k.has("dunkel") ? "Kasten dicht" : k.has("tropfen") ? "Tropfen, dann tragen" : w.has("handschuhe") && k.has("c2_packen") ? "Handschuhe" : "Kasten offen";
  const hinaus = k.has("c3_gebruell") ? "abwarten, beim Brüllen aus dem Berg" : k.has("kiefern_raus") ? "durchs Loch bei den Kiefern" : k.has("c3_vorbei") ? "Schild im Gang" : k.has("dm_steckt") ? "los, solange er im Spalt steckt" : k.has("dm_schild") ? "Schild gegen das Feuer" : k.has("c3_versteckt") ? "verstecken, dann beim Brüllen" : "beim Brüllen los";
  const kalt = k.has("sieg_bach") ? "Bach am Berg" : k.has("sieg_kutsche") ? "Kutscher, Bach an der Brücke" : k.has("sieg_erde") ? "Erde drauf" : k.has("kalt") ? "Fläschchen" : "Kasten ohne Luft";
  return [`Wann: ${fenster}, ${hinein}`, `Hinunter: ${hinunter}`, `Stein: ${stein}`, `Hinaus: ${hinaus}`, `Kalt: ${kalt}`].join(" · ");
}

/**
 * Der Plan eines gewonnenen Wegs in jeder Staffel ohne eigene Beschreibung: die Wahlen und Takte am Tag des Siegs in
 * der Reihenfolge des Wegs, je mit der Taste (oder dem Ausgang des Takts), und das Ende, an dem der Sieg steht. Führt
 * eine Weiche zu einer anderen Wahl, ist es ein anderer Plan; die Namen der Knoten bedeuten dabei nichts.
 */
export function planNachKnoten(weg, _wissen, folge) {
  const teile = [];
  let t = 0;
  for (const name of weg.knoten) {
    const k = folge.knoten[name];
    if (k?.wahl || k?.takt) teile.push(`${name} (${weg.tasten[t++]})`);
    else if (k?.ende) teile.push(`Ende ${name}`);
  }
  return teile.join(" → ");
}

/** Wie die Pläne einer Staffel in Worten heißen: Staffel 1 mit ihrer eigenen Beschreibung, jede andere nach Knoten. */
export const planFuer = (nummer) => (nummer === 1 ? planStaffel1 : planNachKnoten);

/**
 * Die erste Frage eines Tags: die Knoten mit Wahl, die man vom Start aus über Weiter, Weichen und Takte (alle Zweige)
 * zuerst erreicht. Ein Takt ist keine Frage (dort gibt es kein Abwarten). Meist ein Knoten; ein Tag mit einer Weiche am
 * Morgen (Tag 7: Sieg schon da oder nicht) hat mehrere. Kleine Wahlen davor (kleineWahl) zählen dazu, verschieben die
 * erste Frage aber nicht: Danach ist alles gleich, und die nächste Frage ist immer noch die erste des Gerüsts (seit
 * 23.12.2026, Staffel 2, Tag 6: Was tut Kunibert, bis es Mittag ist?).
 */
export function ersteFragen(folge) {
  const erste = [];
  const gesehen = new Set();
  const offen = [folge.start];
  while (offen.length) {
    const name = offen.shift();
    if (gesehen.has(name)) continue;
    gesehen.add(name);
    const k = folge.knoten[name];
    if (!k || k.ende) continue;
    if (k.wahl) {
      erste.push(name);
      if (kleineWahl(folge, name)) for (const o of Object.values(k.wahl)) offen.push(o.ziel);
      continue;
    }
    if (k.takt) offen.push(k.takt.frueh, k.takt.ziel);
    if (k.weiter !== undefined) offen.push(k.weiter);
    for (const w of k.weiche ?? []) offen.push(w.ziel);
  }
  return erste;
}

/**
 * Die Wege eines Tags vor dem ersten Versuch, zusammengefasst für rechne: je Neuem (in der Reihenfolge, in der es zuerst
 * vorkommt) eine Gruppe mit der Zahl der Wege (anzahl, anzahlTasten), den p der Wege in ihrer Reihenfolge (ps; rechne
 * addiert sie einzeln, so bleiben die Summen aufs Bit gleich), still, ruhig und den meisten Wahlen (laenge). Dazu, wo
 * Abwarten etwas bringt (wartenKurz), und Platz für die Scheinwahlen je Wissen (wahlen). Tasten und Knoten bleiben nicht:
 * Sie brauchten bei vielen Ständen und Wegen den meisten Speicher.
 */
function vorVersuch(wege, nr) {
  let aus = wege.gruppen ? wege.gruppen.map((g) => ({ ...g })) : null; // mit tagWege(…, { vorVersuch: true }) schon gezählt
  if (!aus) {
    const je = new Map();
    aus = [];
    for (const w of wege) {
      let g = je.get(w.heute);
      if (!g) { g = { heute: w.heute, anzahl: 0, anzahlTasten: 0, ps: [], still: false, ruhig: false, laenge: 0 }; je.set(w.heute, g); aus.push(g); }
      g.anzahl += w.anzahl;
      g.anzahlTasten += w.anzahlTasten;
      g.ps.push(w.p);
      g.still ||= w.still;
      g.ruhig ||= w.ruhig;
      if (w.tasten.length > g.laenge) g.laenge = w.tasten.length;
    }
  }
  // p = 0 (Abwarten) ändert keine Summe: Es bleibt nur vermerkt (psNull), für den Fall, dass alle p 0 sind (pDazu).
  for (const g of aus) { g.psNull = g.ps.some((q) => q === 0); g.ps = Float64Array.from(g.ps.filter((q) => q !== 0)); }
  aus.wartenKurz = wartenKurz(wege.warten, nr);
  aus.wahlen = new Map();
  return aus;
}

/** p eines Stands danach: zu "bis" (oder neu) für jeden Weg der Gruppe sp mal sein p, einzeln und in Reihenfolge. */
function pDazu(bis, sp, w) {
  if (!w.ps) return bis === undefined ? sp * w.p : bis + sp * w.p;
  // Ohne die p = 0 (vorVersuch): x + sp·0 ist x, und 0 + y ist y. Nur wenn alle p 0 waren und noch nichts da ist, gibt
  // es sp·0.
  let x = bis;
  if (x === undefined && w.ps.length === 0 && w.psNull) return sp * 0;
  for (const q of w.ps) x = x === undefined ? sp * q : x + sp * q;
  return x;
}

/**
 * Je Wahl in diesem Stand: Bringen zwei Tasten am Ende des Tages genau dasselbe Neue (Scheinwahl im Stand)?
 * Bringt eine Taste in diesem Stand gar nichts Neues (verschenkt)? Gibt die Orte zurück, in der Reihenfolge, in der
 * sie gezählt werden (zaehleScheinwahlen). An den Versuchstagen zählt das nicht: Dort dürfen zwei Tasten zum Sieg
 * führen, und eine Umkehr bringt oft nur eine Lehre für das Kind.
 */
function scheinwahlen(tag, wissen, wege) {
  const jeWahl = new Map();
  const neuJe = new Map(); // je Neuem (dasselbe Objekt für gleiches Neues) der Schlüssel dessen, was noch nicht bekannt war
  for (const w of wege) {
    let neu = neuJe.get(w.heute);
    if (neu === undefined) { neu = schluessel([...w.heute].filter((x) => !wissen.has(x))); neuJe.set(w.heute, neu); }
    let wahlNr = 0;
    let bisher = ""; // die Tasten vor dieser Wahl, mit Komma (wie w.tasten.slice(0, wahlNr).join(","))
    // Kleine Wahlen (w.klein, tagWege mit vorVersuch): Der Weg steht für alle Tasten jeder kleinen Wahl darauf. Jede
    // Wahl danach steht darum so oft da, wie die kleinen Wahlen davor Tasten haben (mal), und die kleine Wahl selbst
    // bekommt dasselbe Neue für jede ihrer Tasten.
    let mal = 1, ki = 0;
    for (let j = 0; j < w.knoten.length - 1; j++) {
      const name = w.knoten[j];
      const k = tag.folge.knoten[name];
      // Auch ein Takt steht in w.tasten (sein Ausgang). Er ist keine Wahl, zählt hier aber mit, sonst bekäme die Wahl
      // danach den Ausgang des Takts als Taste (bis 22.12.2026 so: „Tag 3, wohin“ in Staffel 2 galt zu Unrecht als Scheinwahl).
      if (!k.wahl && !k.takt) continue;
      const taste = w.tasten[wahlNr];
      const praefix = `${name}|${bisher}`;
      bisher = wahlNr === 0 ? `${w.tasten[0] ?? ""}` : `${bisher},${w.tasten[wahlNr] ?? ""}`;
      wahlNr++;
      if (k.takt) continue;
      const klein = w.klein && ki < w.klein.length && w.klein[ki][0] === j ? w.klein[ki++][1] : null;
      if (!klein && taste === WARTEN) continue; // Abwarten zählt eigens (zaehleWarten)
      let e = jeWahl.get(praefix);
      if (!e) { e = { name, tasten: new Map(), mal }; jeWahl.set(praefix, e); }
      for (const t of klein ? klein.wege.filter((x) => !x.warten).map((x) => x.taste) : [taste]) {
        let menge = e.tasten.get(t);
        if (!menge) { menge = new Set(); e.tasten.set(t, menge); }
        menge.add(neu);
      }
      if (klein) mal *= klein.wege.length;
    }
  }
  // Je Fund der Ort und wie oft er zählt (mal: so viele Wege mit verschiedenen Tasten an kleinen Wahlen davor).
  const schein = [], weg = [];
  for (const { name, tasten, mal } of jeWahl.values()) {
    const ergebnisse = [...tasten.values()].map((s) => [...s].sort().join(" / "));
    const ort = `Tag ${tag.nr}, ${name}`;
    if (new Set(ergebnisse).size < ergebnisse.length) schein.push([ort, mal]);
    for (const [t, s] of tasten) if ([...s].every((x) => x === "")) weg.push([`${ort}, ${t}`, mal]);
  }
  return { schein, verschenkt: weg };
}

/** Zählt die Scheinwahlen und verschenkten Tasten eines Stands (scheinwahlen), je Stand jeden Fund so oft, wie er gilt. */
function zaehleScheinwahlen(r, scheinwahl, verschenkt) {
  for (const [o, mal] of r.schein) scheinwahl.set(o, (scheinwahl.get(o) ?? 0) + mal);
  for (const [o, mal] of r.verschenkt) verschenkt.set(o, (verschenkt.get(o) ?? 0) + mal);
}

/** Abwarten eines Tags (wege.warten aus tagWege) kurz: die Orte, wo es etwas bringt und wo danach ein Sieg möglich ist. */
function wartenKurz(liste, nr) {
  const orte = new Set(), bringt = new Set(), sieg = new Set();
  for (const e of liste ?? []) {
    const ort = `Tag ${nr}, ${e.name}`;
    orte.add(ort);
    if (e.bringt) bringt.add(ort);
    if (e.sieg) sieg.add(ort);
  }
  return { orte: [...orte], bringt: [...bringt], sieg: [...sieg] };
}

/**
 * Abwarten je Wahl in diesem Stand (tagWege hat es schon ausgewertet, wartenKurz zusammengefasst), gezählt in Wegen bis
 * hierher, je Stand und Ort einmal.
 * Vor dem ersten Versuch: Bringt der Weg des Abwartens ein Wort, das keine Taste dieser Wahl bringt ("bringt")? An den
 * Versuchstagen zählt das nicht (dort lehrt jede Umkehr etwas); dort zählt: Ist nach dem Abwarten heute noch ein Sieg
 * möglich ("sieg")? So zeigt das Skript, wo Abwarten klug ist und wo es nur etwas kostet.
 */
function zaehleWarten(kurz, warten, gewicht, versuchstag) {
  for (const ort of kurz.orte) warten.orte.add(ort);
  if (!versuchstag) for (const ort of kurz.bringt) warten.bringt.set(ort, (warten.bringt.get(ort) ?? 0) + gewicht);
  for (const ort of kurz.sieg) warten.sieg.set(ort, (warten.sieg.get(ort) ?? 0) + gewicht);
}

/** Die Stellen, an denen Abwarten mit Absicht die kluge Wahl ist ("warten": { "gut": true }). */
export function gutWarten(tage) {
  const aus = [];
  for (const t of tage) for (const [name, k] of Object.entries(t.folge.knoten)) if (k.warten?.gut) aus.push(`Tag ${t.nr}, ${name}`);
  return aus;
}

/** Zwei Tasten einer Wahl mit demselben Ziel: Das ist immer eine Scheinwahl. */
export function gleicheZiele(tage) {
  const aus = [];
  for (const t of tage) for (const [name, k] of Object.entries(t.folge.knoten)) {
    if (!k.wahl) continue;
    const ziele = Object.values(k.wahl).map((w) => w.ziel);
    if (new Set(ziele).size < ziele.length) aus.push(`Tag ${t.nr}, ${name}`);
  }
  return aus;
}

/** Je Wort: an welchem Tag es frühestens gemerkt wird und an welchen späteren Tagen eine Weiche oder ein Satz danach fragt. */
function wirkung(tage) {
  const weichenWoerter = (folge) => {
    const w = new Set();
    for (const k of Object.values(folge.knoten)) for (const z of k.weiche ?? []) if (z.wenn !== undefined) for (const x of woerter(z.wenn)) w.add(x);
    return w;
  };
  const aus = [];
  const erst = new Map();
  tage.forEach((t, i) => { for (const w of merkbar(t.folge)) if (!erst.has(w)) erst.set(w, i); });
  for (const [wort, i] of erst) {
    if (wort === SIEG) continue;
    const weiche = [], text = [];
    tage.forEach((t, j) => {
      if (j <= i) return;
      if (weichenWoerter(t.folge).has(wort)) weiche.push(t.nr);
      else if (gefragt(t.folge).has(wort)) text.push(t.nr);
    });
    // Am selben Tag zählt es auch (zum Beispiel Wörter, die erst am letzten Tag entstehen).
    if (weichenWoerter(tage[i].folge).has(wort)) weiche.unshift(`${tage[i].nr} (selber Tag)`);
    aus.push({ wort, ab: tage[i].nr, weiche, text });
  }
  return aus.sort((a, b) => a.ab - b.ab || a.wort.localeCompare(b.wort));
}
/** Alle Wörter, nach denen die Weichen einer Folge fragen. Nur sie ändern, welche Wege es gibt (Absätze ändern nur den Text). */
function bedingungsWoerter(folge) {
  const w = new Set();
  for (const k of Object.values(folge.knoten)) for (const z of k.weiche ?? []) if (z.wenn !== undefined) for (const x of woerter(z.wenn)) w.add(x);
  return w;
}
function woerter(bed) {
  if (typeof bed === "string") return [bed];
  if (bed?.nicht !== undefined) return woerter(bed.nicht);
  return (bed?.alle ?? bed?.eins ?? bed?.von ?? []).flatMap(woerter);
}

function bericht(z) {
  const pz = (x) => `${(100 * x).toFixed(1).replace(".", ",")} %`;
  const zahl = (x) => x.toLocaleString("de-DE");
  const z1 = [];
  if (z.mitgenommen) z1.push(`Aus der Staffel davor: Tag 1 beginnt mit jeder Auswahl aus ${z.mitgenommen.join(", ")} (${2 ** z.mitgenommen.length} Anfänge, je ein Weg)`);
  z1.push(`Tage: ${z.tage.map((t) => `${t.nr} (${t.quelle})`).join(", ")} · erster Versuch an Tag ${z.versuchTag}`);
  z1.push(`Wege je Tag (mit allen Ständen davor): ${z.wegeJeTag.map(zahl).join(" · ")}`);
  z1.push(`Wahlen je Weg, höchstens: ${Object.entries(z.wahlenHoechstens).map(([t, n]) => `Tag ${t}: ${n}`).join(" · ")}`);
  z1.push(`Wege durch die ganze Staffel: ${zahl(z.alleWege)}, davon mit Sieg ${zahl(z.siegWege)} (${pz(z.siegAnteil)})`);
  z1.push(`Nur Wege, auf denen immer eine Taste gedrückt wird (nie abgewartet): ${zahl(z.alleWegeTasten)}, davon mit Sieg ${zahl(z.siegWegeTasten)} (${pz(z.siegAnteilTasten)})`);
  z1.push(`Sieg an Tag: ${Object.entries(z.siegAmTag).map(([t, n]) => `${t}: ${zahl(n)} Wege bis dahin`).join(" · ")}`);
  z1.push(`Sieg durch bloßes Raten (jede Taste gleich wahrscheinlich, alle Tage): ${pz(z.siegRaten)}`);
  z1.push(`Sieg, wenn nie jemand drückt (immer abwarten): ${z.siegOhneDruecken ? "ja" : "nein"} · im Gute-Nacht-Modus (Kunibert entscheidet immer selbst): ${z.siegGuteNacht ? "ja" : "nein"}`);
  z1.push(`Raten am Tag ${z.versuchTag}, wenn der Sieg dort möglich ist: im Mittel ${pz(z.ratenVersuchstag.mittel)} (zwischen ${pz(z.ratenVersuchstag.schlechtester)} und ${pz(z.ratenVersuchstag.bester)})`);
  z1.push(`Immer dieselbe Taste am Tag ${z.versuchTag}, wenn der Sieg dort möglich ist: ${Object.entries(z.eineTaste).map(([t, p]) => `${t} ${pz(p)}`).join(" · ")}`);
  z1.push("", `Verschiedene Pläne, die gewinnen: ${z.plaene.length}`);
  for (const [p, n] of z.plaene) z1.push(`  ${zahl(n).padStart(9)}  ${p}`);
  z1.push("", "Sackgassen (Stand nach einem Tag, aus dem kein späterer Tag zum Sieg führt):");
  for (const s of z.sackgassen) z1.push(`  nach Tag ${s.nachTag}: ${s.staendeTot} von ${s.staende} Ständen (${zahl(s.wegeTot)} von ${zahl(s.wegeAlle)} Wegen)${s.beispiel ? ` · Beispiel: ${s.beispielMitgenommen ? `(mitgebracht: ${s.beispielMitgenommen.join(" ")}) ` : ""}${s.beispiel.map((x) => x.join(" ") || "–").join(" | ")}` : ""}`);
  z1.push("", `Vor Tag ${z.versuchTag}: Sieg gleich beim ersten Versuch möglich in ${pz(z.sofortTasten / z.wegeVorVersuchTasten)} der Wege, auf denen immer eine Taste gedrückt wurde (mit Abwarten an den Tagen davor: ${pz(z.sofort / z.wegeVorVersuch)} aller Wege).`);
  z1.push(`Nach einer Umkehr an Tag ${z.versuchTag}: Sieg am Tag danach möglich in ${zahl(z.umkehrDannSieg)} von ${zahl(z.umkehr)} Fällen (${pz(z.umkehrDannSieg / (z.umkehr || 1))}).`);
  const lt = z.letzterTag;
  z1.push(`Am letzten Tag (am Gerät kommt er wieder, bis Kunibert gewinnt) gewinnt nur, wer an einer Stelle nicht drückt: ${lt.nurAbwarten ? `in ${pz(lt.nurAbwarten / lt.ohneSieg)} der Wege, auf denen der Sieg noch fehlt (wer auch davor immer gedrückt hat: ${pz(lt.nurAbwartenTasten / (lt.ohneSiegTasten || 1))}) · Beispiel (Wissen am Morgen): ${lt.beispiel.join(" ") || "–"}` : "nie"}.`);
  const wd = z.wieder;
  z1.push(!wd ? "Kommt der letzte Tag wieder: nicht gerechnet." : `Kommt der letzte Tag wieder, behält Kunibert, was er dort gelernt hat: ${wd.staende} neue Stände am Morgen, ohne möglichen Sieg ${wd.ohneSieg}, nur mit Abwarten ${wd.nurAbwarten}${wd.beispiel ? ` · Beispiel (Wissen am Morgen): ${wd.beispiel.join(" ") || "–"}` : ""}.`);
  z1.push("Ab welchem Tag man spielen muss, um noch zu gewinnen (Stand vor dem ersten Versuch, Wege):");
  for (const [k, n] of Object.entries(z.wiederholen)) z1.push(`  ab Tag ${k}: ${zahl(n)} (${pz(n / z.wegeVorVersuch)})`);
  z1.push("", "Wirkung jedes Worts (an welchen späteren Tagen eine Weiche oder nur ein Satz danach fragt):");
  for (const w of z.woerter) z1.push(`  ${w.wort.padEnd(14)} ab Tag ${w.ab} · Weiche: ${w.weiche.join(", ") || "–"} · nur Text: ${w.text.join(", ") || "–"}${!w.weiche.length && !w.text.length ? "   ← OHNE WIRKUNG" : ""}`);
  z1.push("", `Wahlen, bei denen zwei Tasten in denselben Knoten führen: ${z.gleicheZiele.join(", ") || "keine"}`);
  z1.push(`Wahlen vor dem ersten Versuch, bei denen zwei Tasten im selben Stand dasselbe Neue bringen (Zahl der Stände): ${z.scheinwahl.length ? "" : "keine"}`);
  for (const [o, n] of z.scheinwahl) z1.push(`  ${o}: ${n}`);
  z1.push("", `Tasten vor dem ersten Versuch, die in manchen Ständen nichts Neues bringen (Zahl der Stände): ${z.verschenkt.length ? "" : "keine"}`);
  for (const [o, n] of z.verschenkt) z1.push(`  ${o}: ${n}`);
  z1.push("", `Abwarten (niemand drückt): ${z.warten.orte} Wahlen. Mit Absicht klug („gut“): ${z.warten.gut.join("; ") || "keine"}`);
  z1.push(`Vor dem ersten Versuch bringt Abwarten ein Wort, das keine Taste dort bringt (Wege bis hierher): ${z.warten.bringt.length ? "" : "nirgends"}`);
  for (const [o, n] of z.warten.bringt) z1.push(`  ${o}: ${zahl(n)}`);
  z1.push(`An den Versuchstagen ist nach dem Abwarten der Sieg noch möglich (Wege bis hierher): ${z.warten.sieg.length ? "" : "nirgends"}`);
  for (const [o, n] of z.warten.sieg) z1.push(`  ${o}: ${zahl(n)}`);
  return z1.join("\n");
}

const mitGrenze = () => [...process.execArgv, ...(process.env.NODE_OPTIONS ?? "").split(/\s+/)].some((a) => a.startsWith("--max-old-space-size"));
if (process.argv[1] === fileURLToPath(import.meta.url) && !mitGrenze()) {
  const r = spawnSync(process.execPath, [`--max-old-space-size=${SPEICHER_MB}`, ...process.execArgv, ...process.argv.slice(1)], { stdio: "inherit" });
  process.exit(r.status ?? 1);
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let orte;
  try { orte = staffelAus(process.argv); } catch (e) { console.log(`FEHLER ${e.message}`); process.exit(1); }
  const staffel = ladeStaffel(orte.staffel);
  const tage = ladeTage({ staffel, geruestOrdner: orte.geruest, folgenOrdner: orte.folgen });
  const mitgenommen = mitnehmenVor(orte.nummer);
  const fehler = pruefeTage(tage, staffel, { mitgenommen });
  if (fehler.length) { console.log(`FEHLER (Staffel ${orte.nummer})`); for (const f of fehler) console.log(`  - ${f}`); process.exit(1); }
  const z = rechne(tage, { plan: planFuer(orte.nummer), mitgenommen });
  if (process.argv.includes("--json")) console.log(JSON.stringify({ staffel: orte.nummer, ...z }, null, 1));
  else console.log(`Staffel ${orte.nummer}\n${bericht(z)}`);
}
