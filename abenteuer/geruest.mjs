#!/usr/bin/env node
// Prüft das Gerüst der Staffel: alle Wege durch alle Tage, mit dem Stand, wie ihn das Gerät führt.
// Für jeden Tag gilt die echte Folge aus abenteuer/folgen/, wenn sie in staffel-1.json steht,
// sonst das Gerüst aus abenteuer/geruest/ (gleiches Format, nur kurze Sätze statt erzähltem Text).
// Gewonnen ist, wer an einem Tag das Wort "sieg" merkt (im Gerüst an Tag 6, nach einer Umkehr an Tag 7).
// Beschreibung und Begründung: docs/Abenteuer-Staffel-1-Geruest.md.
//
// Aufruf: node abenteuer/geruest.mjs           Bericht als Text
//         node abenteuer/geruest.mjs --json    Zahlen als JSON (für Tests)
//
// Was gezählt wird:
//  - alle Wege durch die Staffel (je Tag alle Tasten, mit dem Wissen der Tage davor) und wie viele zum Sieg führen;
//  - wie viele verschiedene Pläne gewinnen (Wahlen am Versuchstag, Weg hinunter, wie der Stein kalt wird);
//  - Sackgassen: Stände nach Tag 1 bis 5, aus denen kein späterer Tag mehr zum Sieg führt;
//  - nach einer Umkehr am ersten Versuchstag: ob der Tag danach gewinnen kann; ab welchem Tag man sonst wiederholen muss;
//  - ob jedes Wort später etwas ändert (an einer Weiche oder nur im Text);
//  - Wahlen, bei denen zwei Tasten im selben Stand dasselbe Wissen bringen;
//  - wie oft man durch bloßes Raten gewinnt (jede Taste gleich wahrscheinlich) und ohne je zu drücken.

import { existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beginne, schritt, pruefeFolge, merkbar, gefragt, ladeFolge, ladeStaffel, FOLGEN_ORDNER, TAKT } from "./folge.mjs";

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

/** Prüft jede Folge und jedes Gerüst mit den Regeln von folge.mjs (Kreise, Erreichbarkeit, Wahlen). */
export function pruefeTage(tage, staffel = ladeStaffel()) {
  const fehler = [];
  const bekannt = new Set();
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
 * still (true, wenn der Weg der ist, den Kunibert nimmt, wenn niemand drückt).
 */
export function tagWege(folge, vorher) {
  const aus = [];
  const geh = (lauf, knoten, p, still) => {
    const k = folge.knoten[lauf.name];
    if (k.ende) { aus.push({ tasten: lauf.tasten, heute: new Set(lauf.heute), knoten, p, still }); return; }
    if (k.takt) {
      // Im Takt drücken: zu früh, im Takt, abgewartet. Wer zufällig drückt, trifft jeden Zeitpunkt gleich oft
      // (Annahme: wie eine Wahl mit drei Tasten). Wer nie drückt, wartet ab.
      for (const t of [TAKT.frueh, TAKT.ziel, TAKT.weiter]) {
        const neu = kopie(lauf);
        schritt(neu, t);
        geh(neu, [...knoten, neu.name], p / 3, still && t === TAKT.weiter);
      }
      return;
    }
    if (!k.wahl) { const neu = kopie(lauf); schritt(neu); geh(neu, [...knoten, neu.name], p, still); return; }
    const tasten = Object.keys(k.wahl);
    for (const t of tasten) {
      const neu = kopie(lauf);
      schritt(neu, t);
      geh(neu, [...knoten, neu.name], p / tasten.length, still && t === k.ohne_wahl);
    }
  };
  const start = beginne(folge, vorher);
  geh(start, [start.name], 1, true);
  return aus;
}
const kopie = (l) => ({ ...l, heute: new Set(l.heute), tasten: [...l.tasten] });

/**
 * Rechnet die ganze Staffel durch. Gewonnen ist, wer an irgendeinem Tag das Wort "sieg" merkt (im Gerüst: Tag 6 oder,
 * nach einer Umkehr, Tag 7). "versuch" ist der erste Tag, an dem ein Sieg möglich ist.
 */
export function rechne(tage) {
  const letzter = tage.length - 1;
  // Welche Wege es gibt, hängt nur von den Wörtern ab, nach denen die Weichen dieses oder eines späteren Tags fragen.
  // Darauf wird gekürzt (schneller).
  const zaehlt = tage.map((_, i) => new Set([SIEG, ...tage.slice(i).flatMap((t) => [...bedingungsWoerter(t.folge)])]));
  const kurz = (i, wissen) => (i > letzter ? new Set([...wissen].filter((x) => x === SIEG)) : new Set([...wissen].filter((x) => zaehlt[i].has(x))));
  const cache = new Map();
  const wegeVon = (i, wissen) => {
    const w = kurz(i, wissen);
    const k = `${i}|${schluessel(w)}`;
    if (!cache.has(k)) cache.set(k, tagWege(tage[i].folge, [...w]));
    return cache.get(k);
  };
  const vereint = (stand) => new Set(stand.flat());
  const versuch = tage.findIndex((t) => merkbar(t.folge).has(SIEG));

  // Kann man aus diesem Wissen (vor Tag i) noch gewinnen, ohne einen Tag zu wiederholen?
  const gewinnbarCache = new Map();
  const gewinnbar = (i, wissen) => {
    if (wissen.has(SIEG)) return true;
    if (i > letzter) return false;
    wissen = kurz(i, wissen);
    const k = `${i}|${schluessel(wissen)}`;
    if (gewinnbarCache.has(k)) return gewinnbarCache.get(k);
    let ja = false;
    for (const w of wegeVon(i, wissen)) if (gewinnbar(i + 1, new Set([...wissen, ...w.heute]))) { ja = true; break; }
    gewinnbarCache.set(k, ja);
    return ja;
  };
  // Gewinnt man an genau diesem Tag (ohne die Tage danach)?
  const heuteGewinnbar = (i, wissen) => wegeVon(i, wissen).some((w) => w.heute.has(SIEG));

  const wahlenHoechstens = new Map();
  let staende = new Map([["", { stand: [], wege: 1, p: 1, still: true }]]);
  const nachTag = [];
  const wegeJeTag = [];
  let siegWege = 0, alleWege = 0, siegP = 0, stillSieg = false;
  const siegAmTag = new Map();
  const plaene = new Map();
  const scheinwahl = new Map();
  const verschenkt = new Map();
  for (let i = 0; i <= letzter; i++) {
    const neu = new Map();
    let wegeHeute = 0;
    for (const s of staende.values()) {
      const wissen = vereint(s.stand);
      const wege = wegeVon(i, wissen);
      wegeHeute += wege.length * s.wege;
      zaehleScheinwahlen(tage[i], wissen, wege, scheinwahl, verschenkt, versuch >= 0 && i >= versuch);
      for (const w of wege) {
        wahlenHoechstens.set(tage[i].nr, Math.max(wahlenHoechstens.get(tage[i].nr) ?? 0, w.tasten.length));
        if (w.heute.has(SIEG) && !wissen.has(SIEG)) {
          siegAmTag.set(tage[i].nr, (siegAmTag.get(tage[i].nr) ?? 0) + s.wege);
          const plan = (w.plan ??= planVon(w, wissen));
          plaene.set(plan, (plaene.get(plan) ?? 0) + s.wege);
        }
        if (i === letzter) {
          alleWege += s.wege;
          if (wissen.has(SIEG) || w.heute.has(SIEG)) { siegWege += s.wege; siegP += s.p * w.p; if (s.still && w.still) stillSieg = true; }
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
          k = stand.map((x) => x.join(",")).join("|");
        }
        const alt = neu.get(k);
        if (alt) { alt.wege += s.wege; alt.p += s.p * w.p; alt.still ||= s.still && w.still; }
        else neu.set(k, { stand, wege: s.wege, p: s.p * w.p, still: s.still && w.still });
      }
    }
    wegeJeTag.push(wegeHeute);
    if (i < letzter) { staende = neu; nachTag.push(staende); }
  }

  // Sackgassen: Stand nach Tag d, aus dem kein Weg der restlichen Tage zum Sieg führt.
  const sackgassen = nachTag.map((m, d) => {
    let staendeTot = 0, wegeTot = 0, beispiel = null;
    for (const s of m.values()) {
      if (!gewinnbar(d + 1, vereint(s.stand))) { staendeTot++; wegeTot += s.wege; beispiel ??= s.stand; }
    }
    return { nachTag: d + 1, staende: m.size, staendeTot, wegeTot, wegeAlle: [...m.values()].reduce((a, s) => a + s.wege, 0), beispiel };
  });

  // Vor dem ersten Versuch: Sieg gleich am ersten Versuchstag? Spätestens am letzten Tag? Sonst: ab welchem Tag wiederholen
  // (Wiederholen ersetzt das Wissen dieses Tages, die Tage danach sind wieder offen; so führt es das Gerät).
  const vorVersuch = nachTag[versuch - 1];
  const wiederholen = new Map();
  let wegeVorVersuch = 0, sofort = 0;
  for (const s of vorVersuch.values()) {
    wegeVorVersuch += s.wege;
    const wissen = vereint(s.stand);
    if (heuteGewinnbar(versuch, wissen)) sofort += s.wege;
    let ab = null;
    for (let r = versuch; r >= 0; r--) if (gewinnbar(r, new Set(s.stand.slice(0, r).flat()))) { ab = r + 1; break; }
    const k = ab === null ? "nie" : String(ab);
    wiederholen.set(k, (wiederholen.get(k) ?? 0) + s.wege);
  }

  // Nach einer Umkehr am ersten Versuchstag: Kann der nächste Tag gewinnen (mit dem, was die Umkehr gebracht hat)?
  let umkehr = 0, umkehrDannSieg = 0;
  if (versuch < letzter) {
    for (const s of vorVersuch.values()) {
      const wissen = vereint(s.stand);
      for (const w of wegeVon(versuch, wissen)) {
        if (w.heute.has(SIEG)) continue;
        umkehr += s.wege;
        if (heuteGewinnbar(versuch + 1, new Set([...wissen, ...w.heute]))) umkehrDannSieg += s.wege;
      }
    }
  }

  // Raten am ersten Versuchstag, wenn der Sieg dort möglich ist.
  let ratenSumme = 0, ratenGewicht = 0, besteRaten = 0, schlechtesteRaten = 1;
  for (const s of vorVersuch.values()) {
    const wissen = vereint(s.stand);
    if (!heuteGewinnbar(versuch, wissen)) continue;
    const p = wegeVon(versuch, wissen).filter((w) => w.heute.has(SIEG)).reduce((a, w) => a + w.p, 0);
    ratenSumme += p * s.wege; ratenGewicht += s.wege;
    besteRaten = Math.max(besteRaten, p); schlechtesteRaten = Math.min(schlechtesteRaten, p);
  }

  // Immer dieselbe Taste am ersten Versuchstag: Wie oft gewinnt das, wenn der Sieg dort möglich ist? Keine Taste soll
  // einfach die beste sein.
  const eineTaste = { schwert: 0, schild: 0, laterne: 0 };
  let eineTasteGewicht = 0;
  for (const s of vorVersuch.values()) {
    const wege = wegeVon(versuch, vereint(s.stand));
    if (!wege.some((w) => w.heute.has(SIEG))) continue;
    eineTasteGewicht += s.wege;
    for (const t of Object.keys(eineTaste)) if (wege.some((w) => w.heute.has(SIEG) && w.tasten.every((x) => x === t || x === TAKT.frueh))) eineTaste[t] += s.wege;
  }
  for (const t of Object.keys(eineTaste)) eineTaste[t] = eineTasteGewicht ? eineTaste[t] / eineTasteGewicht : 0;

  return {
    eineTaste,
    tage: tage.map((t) => ({ nr: t.nr, quelle: t.quelle, id: t.folge.id })),
    versuchTag: tage[versuch]?.nr,
    wegeJeTag,
    wahlenHoechstens: Object.fromEntries(wahlenHoechstens),
    alleWege, siegWege,
    siegAnteil: siegWege / alleWege,
    siegAmTag: Object.fromEntries(siegAmTag),
    siegRaten: siegP,
    siegOhneDruecken: stillSieg,
    plaene: [...plaene.entries()].sort((a, b) => b[1] - a[1]),
    sackgassen,
    wegeVorVersuch, sofort,
    wiederholen: Object.fromEntries([...wiederholen.entries()].sort()),
    umkehr, umkehrDannSieg,
    ratenVersuchstag: { mittel: ratenGewicht ? ratenSumme / ratenGewicht : 0, bester: besteRaten, schlechtester: ratenGewicht ? schlechtesteRaten : 0 },
    woerter: wirkung(tage),
    gleicheZiele: gleicheZiele(tage),
    scheinwahl: [...scheinwahl.entries()].sort((a, b) => b[1] - a[1]),
    verschenkt: [...verschenkt.entries()].sort((a, b) => b[1] - a[1]),
  };
}

/** Der Plan eines gewonnenen Wegs (am Tag des Siegs), in Worten. */
function planVon(weg, wissen) {
  const k = new Set(weg.knoten);
  const w = new Set([...wissen, ...weg.heute]);
  const hinein = k.has("c1_jetzt") ? "in der Stille hinein" : k.has("c1_anders") ? "durchs Loch bei den Kiefern" : "warten, bis er fort ist";
  const fenster = k.has("drin") ? "drinnen warten" : w.has("lockfeuer") || w.has("wiedergut") ? "Feuer des Köhlers" : "Dämmerung";
  const hinunter = k.has("suchen") ? "Rampe suchen" : w.has("abstieg") ? "Rampe" : "Seil";
  const stein = k.has("kalt") ? "Fläschchen" : k.has("dunkel") ? "Kasten dicht" : k.has("tropfen") ? "Tropfen, dann tragen" : w.has("handschuhe") && k.has("c2_packen") ? "Handschuhe" : "Kasten offen";
  const hinaus = k.has("kiefern_raus") ? "durchs Loch bei den Kiefern" : k.has("c3_vorbei") ? "Schild im Gang" : k.has("dm_steckt") ? "los, solange er im Spalt steckt" : k.has("dm_schild") ? "Schild gegen das Feuer" : k.has("c3_versteckt") ? "verstecken, dann beim Brüllen" : "beim Brüllen los";
  const kalt = k.has("sieg_bach") ? "Bach am Berg" : k.has("sieg_kutsche") ? "Kutscher, Bach an der Brücke" : k.has("sieg_erde") ? "Erde drauf" : k.has("kalt") ? "Fläschchen" : "Kasten ohne Luft";
  return [`Wann: ${fenster}, ${hinein}`, `Hinunter: ${hinunter}`, `Stein: ${stein}`, `Hinaus: ${hinaus}`, `Kalt: ${kalt}`].join(" · ");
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
  z1.push(`Tage: ${z.tage.map((t) => `${t.nr} (${t.quelle})`).join(", ")} · erster Versuch an Tag ${z.versuchTag}`);
  z1.push(`Wege je Tag (mit allen Ständen davor): ${z.wegeJeTag.map(zahl).join(" · ")}`);
  z1.push(`Wahlen je Weg, höchstens: ${Object.entries(z.wahlenHoechstens).map(([t, n]) => `Tag ${t}: ${n}`).join(" · ")}`);
  z1.push(`Wege durch die ganze Staffel: ${zahl(z.alleWege)}, davon mit Sieg ${zahl(z.siegWege)} (${pz(z.siegAnteil)})`);
  z1.push(`Sieg an Tag: ${Object.entries(z.siegAmTag).map(([t, n]) => `${t}: ${zahl(n)} Wege bis dahin`).join(" · ")}`);
  z1.push(`Sieg durch bloßes Raten (jede Taste gleich wahrscheinlich, alle Tage): ${pz(z.siegRaten)}`);
  z1.push(`Sieg, wenn nie jemand drückt: ${z.siegOhneDruecken ? "ja" : "nein"}`);
  z1.push(`Raten am Tag ${z.versuchTag}, wenn der Sieg dort möglich ist: im Mittel ${pz(z.ratenVersuchstag.mittel)} (zwischen ${pz(z.ratenVersuchstag.schlechtester)} und ${pz(z.ratenVersuchstag.bester)})`);
  z1.push(`Immer dieselbe Taste am Tag ${z.versuchTag}, wenn der Sieg dort möglich ist: ${Object.entries(z.eineTaste).map(([t, p]) => `${t} ${pz(p)}`).join(" · ")}`);
  z1.push("", `Verschiedene Pläne, die gewinnen: ${z.plaene.length}`);
  for (const [p, n] of z.plaene) z1.push(`  ${zahl(n).padStart(9)}  ${p}`);
  z1.push("", "Sackgassen (Stand nach einem Tag, aus dem kein späterer Tag zum Sieg führt):");
  for (const s of z.sackgassen) z1.push(`  nach Tag ${s.nachTag}: ${s.staendeTot} von ${s.staende} Ständen (${zahl(s.wegeTot)} von ${zahl(s.wegeAlle)} Wegen)${s.beispiel ? ` · Beispiel: ${s.beispiel.map((x) => x.join(" ") || "–").join(" | ")}` : ""}`);
  z1.push("", `Vor Tag ${z.versuchTag}: Sieg gleich beim ersten Versuch möglich in ${pz(z.sofort / z.wegeVorVersuch)} der Wege.`);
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
  return z1.join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const tage = ladeTage();
  const fehler = pruefeTage(tage);
  if (fehler.length) { console.log("FEHLER"); for (const f of fehler) console.log(`  - ${f}`); process.exit(1); }
  const z = rechne(tage);
  if (process.argv.includes("--json")) console.log(JSON.stringify(z, null, 1));
  else console.log(bericht(z));
}
