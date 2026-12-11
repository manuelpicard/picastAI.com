#!/usr/bin/env node
// Prüft das Gerüst einer Staffel: alle Wege durch alle Tage, mit dem Stand, wie ihn das Gerät führt.
// Für jeden Tag gilt die echte Folge (Staffel 1: abenteuer/folgen/), wenn sie in der Staffel steht (staffel-1.json),
// sonst das Gerüst (Staffel 1: abenteuer/geruest/; gleiches Format, nur kurze Sätze statt erzähltem Text).
// Spätere Staffeln: staffel-<n>.json, folgen-<n>/, geruest-<n>/ (staffelOrte in folge.mjs).
// Gewonnen ist, wer an einem Tag das Wort "sieg" merkt (im Gerüst an Tag 6, nach einer Umkehr an Tag 7).
// Beschreibung und Begründung: docs/Abenteuer-Staffel-1-Geruest.md (Staffel n: docs/Abenteuer-Staffel-<n>-Geruest.md).
//
// Staffel n ≥ 2: Tag 1 beginnt mit jeder Teilmenge der Wörter aus mitnehmen der Staffel davor (mitnehmenVor in folge.mjs).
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
//  - Abwarten (niemand drückt, seit 30.11.2026): wo es etwas bringt, das keine Taste dort bringt, und wo es zum Sieg führt.

import { existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gilt, pruefeFolge, merkbar, gefragt, ladeFolge, ladeStaffel, FOLGEN_ORDNER, TAKT, WARTEN, ohneDruck, staffelAus, mitnehmenVor } from "./folge.mjs";

const HIER = dirname(fileURLToPath(import.meta.url));
export const GERUEST_ORDNER = join(HIER, "geruest");
export const SIEG = "sieg";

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
    for (const e of pruefeFolge(t.folge, bekannt, namen)) fehler.push(`Tag ${t.nr}: ${e}`);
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
 */
export function tagWege(folge, vorher, { kompakt = false } = {}) {
  // Dieselben Regeln wie beginne und schritt in folge.mjs, aber auf Tempo gebaut (der Versuchstag hat sehr viele Wege):
  // die Folge einmal vorbereitet (vorbereitet()), ein Stapel für Knoten und Tasten, je Wort ein Zähler. Was heute
  // gemerkt ist, steht dazu als eine Zahl (Summe aus zwei hoch Wortnummer): So ist „dasselbe Neue“ ein Zahlenvergleich.
  const { woerter, nr, knoten: plan, siegNr } = vorbereitet(folge);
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
  const heuteJetzt = () => new Set(woerter.filter((_, i) => zahl[i] > 0));
  const woerterVon = (summen) => { const w = new Set(); for (const x of summen) woerter.forEach((wort, i) => { if (Math.floor(x / 2 ** i) % 2) w.add(wort); }); return w; };
  const geh = (name, p, still, ruhig) => {
    const k = plan[name];
    knoten.push(name);
    merke(k.merkt);
    if (k.art === ENDE) {
      const r = rahmen.length ? rahmen[rahmen.length - 1] : null; // nur die innerste offene Wahl; beim Schließen geht es an die äußere weiter
      if (r) (r.imWarten ? r.gewartet : r.mitTaste).add(summe);
      if (!kompakt || (siegNr >= 0 && zahl[siegNr] > 0)) aus.push({ tasten: [...tasten], heute: heuteJetzt(), knoten: [...knoten], p, still, ruhig, anzahl: 1, anzahlTasten: p > 0 ? 1 : 0 });
      else {
        const g = gruppen.get(summe);
        if (g) { g.anzahl++; if (p > 0) g.anzahlTasten++; g.p += p; g.still ||= still; g.ruhig ||= ruhig; if (tasten.length > g.laenge) g.laenge = tasten.length; }
        else {
          const gruppe = { tasten: null, heute: heuteJetzt(), knoten: null, p, still, ruhig, anzahl: 1, anzahlTasten: p > 0 ? 1 : 0, laenge: tasten.length };
          gruppen.set(summe, gruppe);
          aus.push(gruppe);
        }
      }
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
      for (const w of k.wege) {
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
        const mit = woerterVon(r.mitTaste), gewartet = woerterVon(r.gewartet);
        const bringt = [...gewartet].some((x) => x !== SIEG && !vor.has(x) && !mit.has(x));
        warten.push({ name, bringt, sieg: gewartet.has(SIEG) });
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
  return aus;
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
  v = { woerter, nr, knoten, siegNr: nr.get(SIEG) ?? -1 };
  vorbereitetCache.set(folge, v);
  return v;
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
 */
export function rechne(tage, { plan, mitgenommen = [] } = {}) {
  if (typeof plan !== "function") throw new Error("rechne: plan fehlt (planFuer(<Nummer der Staffel>))");
  const anfaenge = teilmengen(mitgenommen);
  const letzter = tage.length - 1;
  // Welche Wege es gibt, hängt nur von den Wörtern ab, nach denen die Weichen dieses oder eines späteren Tags fragen.
  // Darauf wird gekürzt (schneller).
  const zaehlt = tage.map((_, i) => new Set([SIEG, ...tage.slice(i).flatMap((t) => [...bedingungsWoerter(t.folge)])]));
  const kurz = (i, wissen) => (i > letzter ? new Set([...wissen].filter((x) => x === SIEG)) : new Set([...wissen].filter((x) => zaehlt[i].has(x))));
  // Ein Stand: je Tag, was er gebracht hat (stand), und was Kunibert aus der Staffel davor mitgebracht hat (mit).
  const vereint = (s) => new Set([...s.mit, ...s.stand.flat()]);
  const versuch = tage.findIndex((t) => merkbar(t.folge).has(SIEG));
  // Alle Wege eines Tags je Wissen. Vor dem ersten Versuch im Speicher (wenige Stände, viele Wiederholungen); ab dem
  // Versuchstag nicht: Dort gibt es je Wissen nur einen Stand, aber sehr viele Wege (mit Abwarten zu viele für den Speicher).
  const cache = new Map();
  const wegeVon = (i, wissen) => {
    const w = kurz(i, wissen);
    if (versuch >= 0 && i >= versuch) return tagWege(tage[i].folge, [...w], { kompakt: true });
    const k = `${i}|${schluessel(w)}`;
    if (!cache.has(k)) cache.set(k, tagWege(tage[i].folge, [...w]));
    return cache.get(k);
  };
  // Nur, was ein Tag Neues bringen kann (ohne doppelte): für die Fragen „noch gewinnbar?“.
  const heuteCache = new Map();
  const merkeHeute = (i, wissen, wege) => {
    const k = `${i}|${schluessel(kurz(i, wissen))}`;
    if (heuteCache.has(k)) return heuteCache.get(k);
    const verschieden = new Map();
    for (const weg of wege) verschieden.set(schluessel(weg.heute), weg.heute);
    heuteCache.set(k, [...verschieden.values()]);
    return heuteCache.get(k);
  };
  const heuteVon = (i, wissen) => heuteCache.get(`${i}|${schluessel(kurz(i, wissen))}`) ?? merkeHeute(i, wissen, wegeVon(i, wissen));

  // Kann man aus diesem Wissen (vor Tag i) noch gewinnen, ohne einen Tag zu wiederholen?
  const gewinnbarCache = new Map();
  const gewinnbar = (i, wissen) => {
    if (wissen.has(SIEG)) return true;
    if (i > letzter) return false;
    wissen = kurz(i, wissen);
    const k = `${i}|${schluessel(wissen)}`;
    if (gewinnbarCache.has(k)) return gewinnbarCache.get(k);
    let ja = false;
    for (const heute of heuteVon(i, wissen)) if (gewinnbar(i + 1, new Set([...wissen, ...heute]))) { ja = true; break; }
    gewinnbarCache.set(k, ja);
    return ja;
  };
  // Gewinnt man an genau diesem Tag (ohne die Tage danach)?
  const heuteGewinnbar = (i, wissen) => heuteVon(i, wissen).some((heute) => heute.has(SIEG));

  const wahlenHoechstens = new Map();
  // wege: alle Wege bis hierher; wegeTasten: nur die, auf denen immer eine Taste gedrückt wurde (nie abgewartet).
  let staende = new Map(anfaenge.map((mit) => [`${mit.join(",")}#`, { mit, stand: [], wege: 1, wegeTasten: 1, p: 1 / anfaenge.length, still: true, ruhig: true }]));
  const nachTag = [];
  const wegeJeTag = [];
  let siegWege = 0, alleWege = 0, siegWegeTasten = 0, alleWegeTasten = 0, siegP = 0, stillSieg = false, ruhigSieg = false;
  const siegAmTag = new Map();
  const plaene = new Map();
  const scheinwahl = new Map();
  const verschenkt = new Map();
  const warten = { orte: new Set(), bringt: new Map(), sieg: new Map() };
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
  for (let i = 0; i <= letzter; i++) {
    // Ab dem ersten Versuch zählt nur noch, was Kunibert weiß (nicht, an welchem Tag): gleiche Stände zusammenlegen.
    if (versuch >= 0 && i >= versuch) staende = zusammen(staende, (s) => kurz(i, vereint(s)));
    const neu = new Map();
    let wegeHeute = 0;
    for (const s of staende.values()) {
      const wissen = vereint(s);
      const wege = wegeVon(i, wissen);
      for (const w of wege) wegeHeute += w.anzahl * s.wege;
      zaehleScheinwahlen(tage[i], wissen, wege, scheinwahl, verschenkt, versuch >= 0 && i >= versuch);
      zaehleWarten(tage[i], wege, warten, s.wege, versuch >= 0 && i >= versuch);
      if (i === versuch) amVersuchstag(wege, s.wege, s.wegeTasten);
      // Ab dem Versuchstag gibt es je Wissen genau einen Stand: gleich festhalten, was dieser Tag Neues bringen kann.
      // So rechnen die Fragen weiter unten („noch gewinnbar?“) denselben Tag nicht ein zweites Mal durch.
      if (versuch >= 0 && i >= versuch) merkeHeute(i, wissen, wege);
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
        let stand, k;
        if (versuch >= 0 && i >= versuch) {
          stand = [[...kurz(i + 1, new Set([...wissen, ...w.heute]))].sort()];
          k = stand[0].join(",");
        } else {
          stand = [...s.stand, (w.sortiert ??= [...w.heute].sort())];
          k = `${s.mit.join(",")}#${stand.map((x) => x.join(",")).join("|")}`;
        }
        const mit = versuch >= 0 && i >= versuch ? [] : s.mit; // ab dem Versuch steht alles Wissen in stand[0]
        const alt = neu.get(k);
        if (alt) { alt.wege += n; alt.wegeTasten += nTasten; alt.p += s.p * w.p; alt.still ||= s.still && w.still; alt.ruhig ||= s.ruhig && w.ruhig; }
        else neu.set(k, { mit, stand, wege: n, wegeTasten: nTasten, p: s.p * w.p, still: s.still && w.still, ruhig: s.ruhig && w.ruhig });
      }
    }
    wegeJeTag.push(wegeHeute);
    if (i < letzter) { staende = neu; nachTag.push(staende); }
  }

  // Sackgassen: Stand nach Tag d, aus dem kein Weg der restlichen Tage zum Sieg führt.
  const sackgassen = nachTag.map((m, d) => {
    let staendeTot = 0, wegeTot = 0, beispiel = null, beispielMit = null;
    for (const s of m.values()) {
      if (!gewinnbar(d + 1, vereint(s))) { staendeTot++; wegeTot += s.wege; beispiel ??= s.stand; beispielMit ??= s.mit; }
    }
    // Mit Wissen aus der Staffel davor nennt das Beispiel auch, womit Kunibert in die Staffel kam.
    return { nachTag: d + 1, staende: m.size, staendeTot, wegeTot, wegeAlle: [...m.values()].reduce((a, s) => a + s.wege, 0), beispiel, ...(beispielMit?.length ? { beispielMitgenommen: beispielMit } : {}) };
  });

  // Nach einer Umkehr am ersten Versuchstag: Kann der Tag danach gewinnen (mit dem, was die Umkehr gebracht hat)?
  // Die Stände nach dem Versuchstag ohne Sieg sind genau die Umkehren (gewichtet mit ihren Wegen).
  if (versuch >= 0 && versuch < letzter) {
    for (const s of nachTag[versuch].values()) {
      const wissen = vereint(s);
      if (wissen.has(SIEG)) continue;
      umkehr += s.wege;
      if (heuteGewinnbar(versuch + 1, wissen)) umkehrDannSieg += s.wege;
    }
  }

  // Vor dem ersten Versuch: Ab welchem Tag muss man spielen, um noch zu gewinnen? (Wiederholen ersetzt das Wissen
  // dieses Tages, die Tage danach sind wieder offen; so führt es das Gerät.)
  const vorVersuch = nachTag[versuch - 1];
  const wiederholen = new Map();
  for (const s of vorVersuch.values()) {
    let ab = null;
    // Das Wissen aus der Staffel davor bleibt beim Wiederholen: Es kommt von keinem Tag dieser Staffel.
    for (let r = versuch; r >= 0; r--) if (gewinnbar(r, new Set([...s.mit, ...s.stand.slice(0, r).flat()]))) { ab = r + 1; break; }
    const k = ab === null ? "nie" : String(ab);
    wiederholen.set(k, (wiederholen.get(k) ?? 0) + s.wege);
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

/** Legt Stände mit demselben Wissen zusammen (Wege und Wahrscheinlichkeit addiert). "wissenVon" gibt das Wissen eines Stands. */
function zusammen(staende, wissenVon) {
  const aus = new Map();
  for (const s of staende.values()) {
    const w = [...wissenVon(s)].sort();
    const k = w.join(",");
    const alt = aus.get(k);
    if (alt) { alt.wege += s.wege; alt.wegeTasten += s.wegeTasten; alt.p += s.p; alt.still ||= s.still; alt.ruhig ||= s.ruhig; }
    else aus.set(k, { mit: [], stand: [w], wege: s.wege, wegeTasten: s.wegeTasten, p: s.p, still: s.still, ruhig: s.ruhig });
  }
  return aus;
}

/**
 * Der Plan eines gewonnenen Wegs (am Tag des Siegs) in Worten, für Staffel 1: Er hängt an ihren Knoten und Wörtern
 * (c1_jetzt, drin, abstieg …). Für jede andere Staffel gilt planNachKnoten (planFuer).
 */
export function planStaffel1(weg, wissen) {
  const k = new Set(weg.knoten);
  const w = new Set([...wissen, ...weg.heute]);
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
 * Morgen (Tag 7: Sieg schon da oder nicht) hat mehrere.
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
    if (k.wahl) { erste.push(name); continue; }
    if (k.takt) offen.push(k.takt.frueh, k.takt.ziel);
    if (k.weiter !== undefined) offen.push(k.weiter);
    for (const w of k.weiche ?? []) offen.push(w.ziel);
  }
  return erste;
}

/**
 * Je Wahl in diesem Stand: Bringen zwei Tasten am Ende des Tages genau dasselbe Neue (Scheinwahl im Stand)?
 * Bringt eine Taste in diesem Stand gar nichts Neues (verschenkt)? An den Versuchstagen zählt das nicht: Dort dürfen
 * zwei Tasten zum Sieg führen, und eine Umkehr bringt oft nur eine Lehre für das Kind.
 */
function zaehleScheinwahlen(tag, wissen, wege, scheinwahl, verschenkt, letzter) {
  if (letzter) return;
  const jeWahl = new Map();
  for (const w of wege) {
    let wahlNr = 0;
    for (let j = 0; j < w.knoten.length - 1; j++) {
      const name = w.knoten[j];
      if (!tag.folge.knoten[name].wahl) continue;
      const taste = w.tasten[wahlNr];
      const praefix = `${name}|${w.tasten.slice(0, wahlNr).join(",")}`;
      wahlNr++;
      if (taste === WARTEN) continue; // Abwarten zählt eigens (zaehleWarten)
      if (!jeWahl.has(praefix)) jeWahl.set(praefix, { name, tasten: new Map() });
      const e = jeWahl.get(praefix).tasten;
      if (!e.has(taste)) e.set(taste, new Set());
      e.get(taste).add(schluessel([...w.heute].filter((x) => !wissen.has(x))));
    }
  }
  for (const { name, tasten } of jeWahl.values()) {
    const ergebnisse = [...tasten.values()].map((s) => [...s].sort().join(" / "));
    const ort = `Tag ${tag.nr}, ${name}`;
    if (new Set(ergebnisse).size < ergebnisse.length) scheinwahl.set(ort, (scheinwahl.get(ort) ?? 0) + 1);
    for (const [t, s] of tasten) if ([...s].every((x) => x === "")) verschenkt.set(`${ort}, ${t}`, (verschenkt.get(`${ort}, ${t}`) ?? 0) + 1);
  }
}

/**
 * Abwarten je Wahl in diesem Stand (tagWege hat es schon ausgewertet), gezählt in Wegen bis hierher, je Stand und Ort einmal.
 * Vor dem ersten Versuch: Bringt der Weg des Abwartens ein Wort, das keine Taste dieser Wahl bringt ("bringt")? An den
 * Versuchstagen zählt das nicht (dort lehrt jede Umkehr etwas); dort zählt: Ist nach dem Abwarten heute noch ein Sieg
 * möglich ("sieg")? So zeigt das Skript, wo Abwarten klug ist und wo es nur etwas kostet.
 */
function zaehleWarten(tag, wege, warten, gewicht, versuchstag) {
  const bringt = new Set(), sieg = new Set();
  for (const e of wege.warten ?? []) {
    const ort = `Tag ${tag.nr}, ${e.name}`;
    warten.orte.add(ort);
    if (e.bringt && !versuchstag) bringt.add(ort);
    if (e.sieg) sieg.add(ort);
  }
  for (const ort of bringt) warten.bringt.set(ort, (warten.bringt.get(ort) ?? 0) + gewicht);
  for (const ort of sieg) warten.sieg.set(ort, (warten.sieg.get(ort) ?? 0) + gewicht);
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

if (process.argv[1] === fileURLToPath(import.meta.url)) {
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
