#!/usr/bin/env node
// Die Folgen selbst einsprechen: eine Seite im Browser zeigt Satz für Satz, wer spricht und in welchem Absatz,
// nimmt auf, schneidet Stille ab und legt die Datei so ab, dass Karte und Abspieler sie finden (docs/Stimme.md).
// Aufruf im Repo-Ordner:  npm run abenteuer:aufnehmen [-- --tag 1] [--port 8765] [--staffel <n>]
// --staffel <n>: diese Staffel (ohne: die höchste Staffel, in der schon eine Folge steht; ladeStaffelAus in folge.mjs).
// Dann die angezeigte Adresse im Browser öffnen (nur auf diesem Rechner erreichbar) und das Mikrofon erlauben.
// Die Aufnahmen liegen in abenteuer/ton-eigen/ (nie im Repo). Anhören: node abenteuer/spielen.mjs --ton --eigene-stimme
// Auf die Karte: npm run abenteuer:karte -- --eigene-stimme (eigene Aufnahme vor künstlicher Stimme; ohne Angabe
// Staffel 1, mit --bis-staffel <n> alle bis dahin).
// Jede Aufnahme wird beim Speichern auf denselben Sprachpegel gebracht. Ältere: npm run abenteuer:aufnehmen -- --angleichen
// Über jedem Satz steht, wo er in der Geschichte liegt: Hauptweg oder Zweig, über welche Taste, Weiche oder welchen
// Takt man hinkommt, und ob er nur erzählt wird, wenn Kunibert etwas weiß. Die Wegkarte zeigt den ganzen Tag.
// Die Nachfrage einer Wahl ist ein eigener Satz („Nachfrage, wenn niemand drückt“). Ein Absatz, der am Gute-Nacht-Modus
// hängt, zeigt „nur bei Gute Nacht“ oder „nicht bei Gute Nacht“.
// Die Konsole zeigt nur Zahlen, keine Texte.
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ladeStaffel, ladeStaffelAus, staffeln, staffelOrte, teile, ERZAEHLER, GUTE_NACHT, fragtNachModus, titelSatz, rueckblick } from "./folge.mjs";
import { tonName, FESTE_SAETZE, ladeStimmen, KLANG_ORDNER, MAX_VARIANTEN, varianteDatei } from "./ton.mjs";
import { passtZumGeraet } from "./karte.mjs";
import { ganzeZahl, leseSchalter } from "./schalter.mjs";

const HIER = dirname(fileURLToPath(import.meta.url));
export const EIGEN_ORDNER = join(HIER, "ton-eigen");
/** Aufnahmen von Geräuschen und Musik: klang-eigen/<name>/versuch-<n>.wav (nie im Repo). Der gewählte Versuch geht aufbereitet nach klang/<name>.wav. */
export const KLANG_EIGEN_ORDNER = join(HIER, "klang-eigen");
/** Kennung der eigenen Stimme im Dateinamen (wie die Kennung einer künstlichen Stimme, tonName in ton.mjs). */
export const EIGENE_KENNUNG = "eigene-stimme";
/** Größer wird keine Aufnahme angenommen (ein Satz hat wenige Sekunden; 10 MB sind über drei Minuten). */
export const MAX_BYTES = 10 * 1024 * 1024;

export const eigeneDatei = (text, ordner = EIGEN_ORDNER) => join(ordner, tonName(text, EIGENE_KENNUNG));

/** Zielpegel der Sprache (dB unter Vollaussteuerung) und höchste Spitze nach dem Angleichen. */
export const ZIEL_SPRACHE_DB = -18;
export const MAX_SPITZE = 0.89; // rund -1 dB

/**
 * Wie laut die Sprache in einer Tondatei der Karte ist: der Pegel, den die lautesten 10 % der 30-ms-Abschnitte
 * erreichen (Pausen zählen so nicht mit), in dB. Dazu die Spitze (0 bis 1).
 */
export function sprachPegel(wav) {
  const rate = wav.readUInt32LE(24);
  const n = Math.floor((wav.length - 44) / 2);
  const fenster = Math.max(1, Math.round(rate * 0.03));
  const werte = [];
  let spitze = 0;
  for (let i = 0; i + fenster <= n; i += fenster) {
    let s = 0;
    for (let j = i; j < i + fenster; j++) { const x = wav.readInt16LE(44 + 2 * j) / 32768; s += x * x; spitze = Math.max(spitze, Math.abs(x)); }
    werte.push(Math.sqrt(s / fenster));
  }
  werte.sort((a, b) => a - b);
  const laut = werte.length ? werte[Math.floor(werte.length * 0.9)] : 0;
  return { db: 20 * Math.log10(Math.max(laut, 1e-6)), spitze };
}

/**
 * Gleicht eine Aufnahme an: Die Sprache bekommt denselben Pegel wie alle anderen Sätze (ZIEL_SPRACHE_DB), damit kurze
 * Rufe und lange Erzählsätze gleich laut klingen. Die Spitze bleibt unter MAX_SPITZE; dann bleibt sie lieber etwas leiser.
 * Gibt eine neue WAV-Datei zurück (gleicher Kopf). Zweimal angeglichen ist wie einmal, außer eine einzelne Spitze ragte
 * so weit heraus, dass der Begrenzer ans Ende kam (MAX_BEGRENZEN_DB): Dann wird die Aufnahme beim zweiten Mal noch lauter.
 */
export function angleichen(wav) {
  const { db, spitze } = sprachPegel(wav);
  if (spitze === 0) return Buffer.from(wav);
  // Einzelne Spitzen (Ploppen bei P und B von nahem) sollen die ganze Aufnahme nicht leise halten: Ein Begrenzer
  // drückt nur sie, um höchstens MAX_BEGRENZEN_DB (Rückmeldung des Betreibers, 04.12.2026: Sprache lag 7 bis 11 dB
  // unter dem Ziel). Was darüber hinaus fehlt, bleibt leiser, statt verzerrt zu klingen.
  const faktor = Math.min(10 ** ((ZIEL_SPRACHE_DB - db) / 20), (MAX_SPITZE / spitze) * 10 ** (MAX_BEGRENZEN_DB / 20));
  const rate = wav.readUInt32LE(24);
  const n = Math.floor((wav.length - 44) / 2);
  const x = new Float64Array(n);
  for (let i = 0; i < n; i++) x[i] = (wav.readInt16LE(44 + 2 * i) / 32768) * faktor;
  const huelle = begrenzerHuelle(x, rate, MAX_SPITZE);
  const aus = Buffer.from(wav);
  for (let i = 0; i < n; i++) aus.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(x[i] * huelle[i] * 32768))), 44 + 2 * i);
  return aus;
}

/** So weit darf der Begrenzer Spitzen drücken, in dB. */
export const MAX_BEGRENZEN_DB = 12;

/**
 * Hülle eines Begrenzers ohne Verzerrung: je Abtastwert ein Faktor zwischen 0 und 1, sodass |x · Hülle| nie über
 * `grenze` liegt. Setzt 5 ms vor einer Spitze ein und lässt sie über 80 ms wieder los (beides weich), sonst 1.
 */
export function begrenzerHuelle(x, rate, grenze) {
  const n = x.length;
  const h = new Float64Array(n);
  for (let i = 0; i < n; i++) { const a = Math.abs(x[i]); h[i] = a > grenze ? grenze / a : 1; }
  const los = 1 - Math.exp(-1 / Math.max(1, rate * 0.08));
  const an = 1 - Math.exp(-1 / Math.max(1, rate * 0.005));
  for (let i = 1; i < n; i++) h[i] = Math.min(h[i], h[i - 1] + (1 - h[i - 1]) * los);
  for (let i = n - 2; i >= 0; i--) h[i] = Math.min(h[i], h[i + 1] + (1 - h[i + 1]) * an);
  return h;
}

// ---------- Wege: Wo steht ein Satz in der Geschichte? ----------
// Damit man beim Einsprechen sieht, ob ein Satz auf dem Hauptweg liegt (alle hören ihn) oder in einem Zweig,
// und über welche Tasten, Weichen oder Takt-Momente man dorthin kommt.

/** Lesbarer Name eines Knotens: "bruecke_schwert" → "Bruecke Schwert". */
export const knotenName = (id) => String(id).split("_").filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");

/** Alle Wörter, die eine Bedingung nennt, in der Reihenfolge der Bedingung. Der Gute-Nacht-Modus ist kein Wort. */
export function bedingungsWoerter(bed) {
  if (bed === GUTE_NACHT) return [];
  if (typeof bed === "string") return [bed];
  if (bed?.nicht !== undefined) return bedingungsWoerter(bed.nicht);
  const teil = bed?.alle ?? bed?.eins ?? bed?.von;
  return Array.isArray(teil) ? [...new Set(teil.flatMap(bedingungsWoerter))] : [];
}

/**
 * Eine Bedingung in Worten: „kreide“ · „a“ und „b“ · „a“ oder „b“ · mindestens 2 von „a“, „b“, „c“ · nicht „a“.
 * Der Gute-Nacht-Modus heißt darin „Gute Nacht ist an“ oder „Gute Nacht ist aus“.
 */
export function bedingungInWorten(bed) {
  const und = (xs, w) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${w} ${xs[xs.length - 1]}`);
  if (bed === GUTE_NACHT) return "Gute Nacht ist an";
  if (bed?.nicht === GUTE_NACHT) return "Gute Nacht ist aus";
  if (typeof bed === "string") return `„${bed}“`;
  if (bed?.nicht !== undefined) return `nicht ${bedingungInWorten(bed.nicht)}`;
  if (Array.isArray(bed?.alle)) return und(bed.alle.map(bedingungInWorten), "und");
  if (Array.isArray(bed?.eins)) return und(bed.eins.map(bedingungInWorten), "oder");
  if (Array.isArray(bed?.von) && Number.isInteger(bed.anzahl)) return `mindestens ${bed.anzahl} von ${bed.von.map(bedingungInWorten).join(", ")}`;
  return "(unbekannte Bedingung)";
}

const NUR_NACHT = "nur bei Gute Nacht";
const NICHT_NACHT = "nicht bei Gute Nacht";
const istNacht = (b) => b === GUTE_NACHT;
const istNichtNacht = (b) => b?.nicht === GUTE_NACHT;

/**
 * Hängt ein Absatz am Gute-Nacht-Modus? Rückgabe: { nacht?, rest? }.
 * nacht: „nur bei Gute Nacht“, „nicht bei Gute Nacht“ oder „je nach Gute Nacht“ (wenn der Modus tiefer in der Bedingung
 * steckt). rest: was von der Bedingung übrig bleibt und nach Wissen fragt (undefined: nichts).
 * "gute_nacht" → nur · { nicht: "gute_nacht" } → nicht · { alle: ["gute_nacht", "kreide"] } → nur, rest "kreide".
 */
export function nachtUndRest(bed) {
  if (bed === undefined || !fragtNachModus(bed)) return { rest: bed };
  if (istNacht(bed)) return { nacht: NUR_NACHT };
  if (istNichtNacht(bed)) return { nacht: NICHT_NACHT };
  if (Array.isArray(bed.alle)) {
    const modus = bed.alle.filter((b) => istNacht(b) || istNichtNacht(b));
    const rest = bed.alle.filter((b) => !istNacht(b) && !istNichtNacht(b));
    const einig = modus.length > 0 && (modus.every(istNacht) || modus.every(istNichtNacht));
    if (einig && !rest.some(fragtNachModus)) {
      return { nacht: istNacht(modus[0]) ? NUR_NACHT : NICHT_NACHT, ...(rest.length ? { rest: rest.length === 1 ? rest[0] : { alle: rest } } : {}) };
    }
  }
  return { nacht: "je nach Gute Nacht", rest: bed };
}

/** Die Ausgänge eines Knotens: [{ ziel, art: "weiter"|"wahl"|"weiche"|"takt", … }]. */
export function kanten(k) {
  if (k.takt !== undefined) {
    return [
      { ziel: k.takt.frueh, art: "takt", ausgang: "frueh" },
      { ziel: k.takt.ziel, art: "takt", ausgang: "ziel" },
      { ziel: k.weiter, art: "takt", ausgang: "weiter" },
    ];
  }
  if (k.weiter !== undefined) return [{ ziel: k.weiter, art: "weiter" }];
  if (k.wahl !== undefined) {
    return Object.entries(k.wahl).map(([taste, w]) => ({ ziel: w.ziel, art: "wahl", taste, sagt: w.sagt, ...(k.ohne_wahl === taste ? { ohne: true } : {}) }));
  }
  if (k.weiche !== undefined) {
    const vorher = [];
    return k.weiche.map((w) => {
      if (w.wenn === undefined) return { ziel: w.ziel, art: "weiche", sonst: vorher.join(" oder ") || "(nichts)" };
      const text = bedingungInWorten(w.wenn);
      vorher.push(text);
      return { ziel: w.ziel, art: "weiche", wenn: text, woerter: bedingungsWoerter(w.wenn) };
    });
  }
  return [];
}

const knotenArt = (k) => (k.takt ? "takt" : k.wahl ? "wahl" : k.weiche ? "weiche" : k.ende === true ? "ende" : "weiter");

/**
 * Die Wege einer Folge: { start, knoten: { id: { name, art, alle, eingaenge, pfad } } }.
 * alle: Jeder Durchlauf kommt hier vorbei (Hauptweg). eingaenge: woher man kommt ({ von, art, taste, … }).
 * pfad: der kürzeste Weg vom Start hierher, Schritt für Schritt ({ knoten, art, taste, … }); null, wenn unerreichbar.
 */
export function wegeDerFolge(folge) {
  const ids = Object.keys(folge.knoten);
  const eingaenge = Object.fromEntries(ids.map((id) => [id, []]));
  for (const id of ids) for (const { ziel, ...rest } of kanten(folge.knoten[id])) eingaenge[ziel]?.push({ von: id, ...rest });
  const pfad = { [folge.start]: [] };
  const schlange = [folge.start];
  while (schlange.length) {
    const id = schlange.shift();
    for (const { ziel, ...rest } of kanten(folge.knoten[id])) {
      if (folge.knoten[ziel] && !(ziel in pfad)) { pfad[ziel] = [...pfad[id], { knoten: id, ...rest }]; schlange.push(ziel); }
    }
  }
  // Ein Knoten liegt auf dem Hauptweg, wenn ohne ihn kein Ende mehr erreichbar ist.
  const endeOhne = (weg) => {
    if (weg === folge.start) return false;
    const gesehen = new Set([folge.start]);
    const offen = [folge.start];
    while (offen.length) {
      const id = offen.pop();
      if (folge.knoten[id].ende === true) return true;
      for (const { ziel } of kanten(folge.knoten[id])) if (ziel !== weg && folge.knoten[ziel] && !gesehen.has(ziel)) { gesehen.add(ziel); offen.push(ziel); }
    }
    return false;
  };
  return {
    start: folge.start,
    knoten: Object.fromEntries(ids.map((id) => [id, {
      name: knotenName(id),
      art: knotenArt(folge.knoten[id]),
      alle: id in pfad && !endeOhne(id),
      eingaenge: eingaenge[id],
      pfad: pfad[id] ?? null,
    }])),
  };
}

/** Was Kunibert wissen kann, mit dem Satz aus staffel.wissen und woher es kommt: { wort: { satz, her: [{ tag, knoten, taste }] } }. */
export function wissenMitHerkunft(staffel, folgen) {
  const aus = {};
  const her = (wort, eintrag) => { (aus[wort] ??= { satz: staffel.wissen?.[wort] ?? "", her: [] }).her.push(eintrag); };
  const nachId = new Map(folgen.map((f) => [f.id, f]));
  const liste = (x) => (x === undefined ? [] : Array.isArray(x) ? x : [x]);
  staffel.folgen.forEach((id, i) => {
    const f = nachId.get(id);
    if (!f) return;
    for (const [kid, k] of Object.entries(f.knoten)) {
      for (const w of liste(k.merkt)) her(w, { tag: i + 1, knoten: knotenName(kid) });
      for (const [taste, o] of Object.entries(k.wahl ?? {})) for (const w of liste(o.merkt)) her(w, { tag: i + 1, knoten: knotenName(kid), taste });
    }
  });
  return aus;
}

/** So heißt die Nachfrage einer Wahl in der Liste: Der Name sagt, wann man sie hört. */
export const NACHFRAGE_ART = "Nachfrage, wenn niemand drückt";

/** Was in einem Knoten gesprochen wird, in dieser Reihenfolge (wie es das Gerät abspielt). */
function stueckeImKnoten(k) {
  const aus = [];
  const absatz = (a, art) => {
    if (a === undefined) return;
    const ganz = typeof a === "string" ? a : a.text;
    // Der Gute-Nacht-Modus steht für sich ("nacht"); was nach Wissen fragt, steht in "wenn" und "woerter".
    const { nacht, rest: bed } = nachtUndRest(typeof a === "string" ? undefined : a.wenn);
    const wenn = { ...(nacht ? { nacht } : {}), ...(bed === undefined ? {} : { wenn: bedingungInWorten(bed), woerter: bedingungsWoerter(bed) }) };
    for (const t of teile(a)) aus.push({ stimme: t.stimme, text: t.text, absatz: ganz, art, ...wenn });
  };
  for (const a of k.text) absatz(a, "Text");
  if (k.wahl) {
    aus.push({ stimme: ERZAEHLER, text: k.frage, absatz: k.frage, art: "Frage" });
    for (const [taste, w] of Object.entries(k.wahl)) aus.push({ stimme: ERZAEHLER, text: w.sagt, absatz: `${k.frage} … ${w.sagt}`, art: "Ansage einer Taste", taste, ziel: w.ziel });
    // Die Nachfrage steht hinter den Ansagen: Man hört sie erst, wenn die Wartezeit um ist und niemand gedrückt hat.
    if (k.nachfrage !== undefined) aus.push({ stimme: ERZAEHLER, text: k.nachfrage, absatz: `${k.frage} … ${k.nachfrage}`, art: NACHFRAGE_ART });
  }
  if (k.takt) {
    aus.push({ stimme: ERZAEHLER, text: k.takt.frage, absatz: k.takt.frage, art: "Takt" });
    absatz(k.takt.vorher, "Takt");
    absatz(k.takt.fenster, "Takt");
  }
  return aus;
}

/**
 * Alles, was gesprochen wird, in der Reihenfolge der Geschichte, jedes Stück einmal:
 * [{ nr, tag, stimme, text, absatz, art, knoten, orte, davor, danach, wenn?, woerter?, nacht?, taste?, ziel? }].
 * "nacht": Der Absatz hängt am Gute-Nacht-Modus („nur bei Gute Nacht“, „nicht bei Gute Nacht“). art „Nachfrage, wenn
 * niemand drückt“: die Nachfrage einer Wahl; davor steht die Frage, danach wählt das Kind (oder Kunibert wartet ab).
 * "absatz" ist der ganze Absatz, damit man weiß, wie der Satz klingen soll. "knoten" ist die Stelle in der Geschichte,
 * "orte" alle Stellen mit diesem Wortlaut. "davor" und "danach" sind die Sätze, die das Kind dort davor und danach hört
 * ("" am Anfang eines Abschnitts, der über eine Wahl oder Weiche erreicht wird; dann zeigt der Weg, wie man hinkommt).
 * Ein Text, den mehrere Figuren sagen, ist eine Datei (wie bei der künstlichen Stimme).
 */
export function aufnahmeListe(staffel, folgen, { tag } = {}) {
  const aus = [];
  const nachText = new Map();
  const nimm = (eintrag) => {
    const schon = nachText.get(eintrag.text);
    if (schon) { if (eintrag.knoten && !schon.orte.includes(eintrag.knoten)) schon.orte.push(eintrag.knoten); return; }
    const neu = { nr: aus.length, ...eintrag, orte: eintrag.knoten ? [eintrag.knoten] : [] };
    nachText.set(eintrag.text, neu);
    aus.push(neu);
  };
  const nachId = new Map(folgen.map((f) => [f.id, f]));
  staffel.folgen.forEach((id, i) => {
    const f = nachId.get(id);
    if (!f || (tag && tag !== i + 1)) return;
    const wege = wegeDerFolge(f);
    const stuecke = Object.fromEntries(Object.entries(f.knoten).map(([kid, k]) => [kid, stueckeImKnoten(k)]));
    for (const [kid, k] of Object.entries(f.knoten)) {
      const s = stuecke[kid];
      const rein = wege.knoten[kid].eingaenge;
      const ersterDavor = rein.length === 1 && rein[0].art === "weiter" ? (stuecke[rein[0].von].at(-1)?.text ?? "") : "";
      const letzterDanach = k.ende === true ? "(Ende des Tages)"
        : k.weiche ? "(Weiche: weiter je nachdem, was Kunibert weiß)"
        : k.wahl ? "(Das Kind wählt.)"
        : k.takt ? "(Takt: weiter je nachdem, wann gedrückt wird)"
        : (stuecke[k.weiter]?.[0]?.text ?? "");
      s.forEach((st, j) => nimm({
        tag: i + 1, ...st, knoten: kid,
        // Vor der Nachfrage hört das Kind die Frage (und dann lange nichts), nicht die Ansage einer Taste.
        davor: st.art === NACHFRAGE_ART ? k.frage : j > 0 ? s[j - 1].text : ersterDavor,
        // Nach der letzten Ansage wählt das Kind: Die Nachfrage dahinter hört nur, wer gar nicht drückt.
        danach: st.art === NACHFRAGE_ART ? "(Das Kind wählt. Drückt wieder niemand, wartet Kunibert ab.)"
          : j < s.length - 1 && s[j + 1].art !== NACHFRAGE_ART ? s[j + 1].text : letzterDanach,
      }));
    }
  });
  if (!tag) {
    for (const s of FESTE_SAETZE) nimm({ tag: 0, stimme: ERZAEHLER, text: s, absatz: s, art: "fester Satz", davor: "", danach: "" });
    for (const d of staffel.dabei ?? []) nimm({ tag: 0, stimme: ERZAEHLER, text: d.text, absatz: d.text, art: "Was Kunibert dabeihat", davor: "", danach: "" });
    // Karte Format 6: Titel zum Noch-einmal-Hören und Rückblick je Folge.
    staffel.folgen.forEach((id, i) => {
      const f = nachId.get(id);
      if (!f) return;
      const titel = titelSatz(staffel, f);
      if (titel) nimm({ tag: i + 1, stimme: ERZAEHLER, text: titel, absatz: titel, art: "Titel (alte Tage)", davor: "", danach: "" });
      const rb = rueckblick(staffel, id);
      rb.forEach((t, j) => nimm({ tag: i + 1, stimme: ERZAEHLER, text: t, absatz: rb.join(" "), art: "Rückblick", davor: rb[j - 1] ?? "", danach: rb[j + 1] ?? "(Der nächste Tag beginnt.)" }));
    });
  }
  return aus;
}

/** Wege je Tag ({ [tag]: wegeDerFolge }) für die Aufnahme-Seite. */
export function wegeJeTag(staffel, folgen, { tag } = {}) {
  const nachId = new Map(folgen.map((f) => [f.id, f]));
  const aus = {};
  staffel.folgen.forEach((id, i) => { const f = nachId.get(id); if (f && (!tag || tag === i + 1)) aus[i + 1] = wegeDerFolge(f); });
  return aus;
}


// ---------- Geräusche und Musik ----------
// Was du im Tonstudio selbst aufnimmst, und wie lang es sein soll. Längen: Einschätzung von Claude (01.12.2026, vorläufig);
// ob sie passen, zeigt das Anhören am Gerät. Nimm immer eine Sekunde Stille davor und danach auf, Schneiden und Angleichen
// macht das Studio beim Wählen (klangAufbereiten) oder Claude (Brüllen, tiefer und langsamer).
/** Pegel der lautesten 10 % in dB unter Vollaussteuerung; die Sprache steht bei −18 (ZIEL_SPRACHE_DB). Musik 6 bis 8 LU leiser, Abendlied 10 LU (Musik-Plan). */
export const KLANG_PEGEL = { geraeusch: -20, musik: -25, abendlied: -28 };
export const KLANG_MAX_SPITZE = 0.7; // rund −3 dBTP (Musik-Plan)
/** Blenden in Sekunden [ein, aus] für Musik im Tonstudio, wie im Musik-Plan (und wie klang.mjs): 1,5 s ein, 2 s aus, Abendlied 4 s aus. */
export const KLANG_BLENDE = { musik: [1.5, 2], abendlied: [1.5, 4] };
/**
 * Kein 30-ms-Stück eines Klangs ist lauter als die laute Sprache (dB). Der Pegel oben misst die lautesten 10 %: Ein
 * kurzer Schlag über leisem Grund fiele dabei nicht auf und würde bis zur Spitze hochgezogen. Das erschreckt.
 * Vorläufig (Claude, 01.12.2026): Ob der Wert passt, entscheidet das Ohr.
 */
export const KLANG_MAX_STUECK_DB = ZIEL_SPRACHE_DB;

/** Wie laut jeder 30-ms-Abschnitt einer Tondatei der Karte ist (0 bis 1), alle 10 ms einer: So fällt auch ein kurzer Schlag auf. */
export function abschnitte(wav) {
  const rate = wav.readUInt32LE(24), n = Math.floor((wav.length - 44) / 2);
  const fenster = Math.max(1, Math.round(rate * 0.03)), schritt = Math.max(1, Math.round(rate * 0.01));
  const aus = [];
  for (let i = 0; i + fenster <= n; i += schritt) {
    let s = 0;
    for (let j = i; j < i + fenster; j++) { const x = wav.readInt16LE(44 + 2 * j) / 32768; s += x * x; }
    aus.push(Math.sqrt(s / fenster));
  }
  return aus;
}

/** Das lauteste 30-ms-Stück einer Tondatei der Karte: { db, sekunde }. */
export function lautestesStueck(wav) {
  const a = abschnitte(wav);
  let i = 0;
  for (let k = 1; k < a.length; k++) if (a[k] > a[i]) i = k;
  return { db: 20 * Math.log10(Math.max(a[i] ?? 0, 1e-6)), sekunde: i * 0.01 };
}
/** Höchste Nummer eines Versuchs, damit niemand Dateien in beliebiger Zahl anlegt. */
export const MAX_VERSUCH = 9;
/**
 * Ein Name, ein Klang, in allen Staffeln: Jeder Klang hat eine Datei (klang/<name>.wav, dazu Varianten). Braucht eine
 * Staffel etwas anderes, bekommt es einen eigenen Namen (amboss: zwölf Schläge für das Fenster im Takt; hammer: drei).
 * staffel: die erste Staffel, die den Klang braucht (ohne Angabe Staffel 1).
 */
export const KLANG_AUFGABEN = [
  { name: "bruellen", art: "geraeusch", titel: "Das Brüllen des Drachen", wichtig: "sehr", versuche: 5, laenge: [6, 9], ende: "rund 12 s (so lang wie das Fenster im Takt)",
    wie: "Tief anknurren, langsam lauter werden, ein langes Brüllen, ausklingen lassen. Nah ans Mikrofon, die Brust benutzen. Nie plötzlich laut: Es schwillt an. Fünf verschiedene Versuche. Claude macht es danach tiefer und langsamer, legt es doppelt und gibt Hall; es muss so lang werden wie das Fenster im Takt (an Tag 6 und 7 Frage 4, im Text „so lange Kunibert bis zwölf zählen konnte“)." },
  { name: "topf", art: "geraeusch", titel: "Topf auf dem Feuer", wichtig: "mittel", versuche: 3, laenge: [4, 8],
    wie: "Topf mit Wasser oder Suppe, ein Löffel rührt, es blubbert leise. Gleichmäßig, nichts Lautes." },
  { name: "zischen", art: "geraeusch", titel: "Wasser auf Heißem", wichtig: "mittel", versuche: 3, laenge: [2, 3],
    wie: "Ein paar Tropfen Wasser in eine heiße Pfanne. Ein kurzes Zischen, dann Ruhe. Vorsicht, heißes Fett spritzt." },
  { name: "steinchen", art: "geraeusch", titel: "Steinchen hüpft eine Felswand hinunter", wichtig: "mittel", versuche: 3, laenge: [3, 4],
    wie: "Kiesel oder Murmel über Fliesen oder Treppenstufen hüpfen lassen: klick, klick, klick, immer leiser." },
  { name: "fluegel", art: "geraeusch", titel: "Flügelschläge", wichtig: "mittel", versuche: 3, laenge: [3, 4],
    wie: "Großen Regenschirm, Lederjacke oder Bettlaken dreimal kräftig schlagen, dann Stille. Claude macht es tiefer." },
  { name: "kutsche", art: "geraeusch", titel: "Kutsche auf Pflaster", wichtig: "gering", versuche: 3, laenge: [5, 8],
    wie: "Kokosnusshälften auf Holz oder Pflaster für die Hufe, dazu eine Holzkiste über den Boden ruckeln für die Räder. Gleichmäßiger Trab." },
  { name: "pferd", art: "geraeusch", titel: "Pferd schnaubt und scharrt", wichtig: "gering", versuche: 3, laenge: [3, 5],
    wie: "Im Reitstall mit dem Handy, mit Erlaubnis des Stalls. Schnauben, dann Scharren mit dem Huf." },
  // Seit 06.12.2026 (Vorschlag von Claude, vorläufig): diese vier kommen von ElevenLabs (npm run abenteuer:klang-ki) statt
  // von Freesound. Selbst aufnehmen oder eine geladene Datei schneiden (klang.mjs) geht weiter.
  { name: "hammer", art: "geraeusch", titel: "Hammer auf dem Amboss", wichtig: "mittel", versuche: 3, laenge: [2, 4],
    wie: "Kommt von ElevenLabs: npm run abenteuer:klang-ki. Drei helle Schläge auf einen Amboss, gleichmäßig, jeder klingt aus. Selbst: Hammer auf ein Stück Eisen, nicht zu nah am Mikrofon." },
  { name: "knistern", art: "geraeusch", titel: "Glut knistert und knackt", wichtig: "mittel", versuche: 3, laenge: [3, 5],
    wie: "Kommt von ElevenLabs: npm run abenteuer:klang-ki. Ein kleines Holzfeuer knistert leise, dazu ein deutliches Knacken. Selbst: Kaminfeuer oder Zellophan langsam knüllen." },
  { name: "bach", art: "geraeusch", titel: "Bach über Steine", wichtig: "mittel", versuche: 3, laenge: [4, 6],
    wie: "Kommt von ElevenLabs: npm run abenteuer:klang-ki. Ein kleiner, klarer Bach rauscht über Steine, hell und gleichmäßig, ohne Vögel." },
  { name: "hahn", art: "geraeusch", titel: "Hahn kräht in der Ferne", wichtig: "gering", versuche: 3, laenge: [2, 3],
    wie: "Kommt von ElevenLabs: npm run abenteuer:klang-ki. Ein Hahn kräht einmal, weit weg im Dorf, früh am Morgen. Leise und fern, nie plötzlich laut." },
  // Staffel 2 und 3 (seit 23.12.2026, Vorschlag von Claude, vorläufig), nach den Beschreibungen in staffel-2.json und
  // staffel-3.json. Klänge für das Fenster im Takt (amboss, schluerfen) sind so lang, wie das Kind drücken kann.
  { name: "dohle", staffel: 2, art: "geraeusch", titel: "Dohle ruft", wichtig: "mittel", versuche: 3, laenge: [1, 3],
    wie: "Kommt von ElevenLabs: npm run abenteuer:klang-ki. Eine einzelne Dohle ruft zweimal, hell und frech: tschack, tschack. Nah, aber nicht laut. Kein Schwarm." },
  { name: "wolfsheulen", staffel: 2, art: "geraeusch", titel: "Wölfe heulen, weit weg", wichtig: "sehr", versuche: 3, laenge: [6, 10],
    wie: "Kommt von ElevenLabs: npm run abenteuer:klang-ki. Zwei oder drei Wölfe heulen weit weg am Waldrand, lang und hoch. Es schwillt langsam an und wird nie plötzlich laut. Kein Knurren: Es soll nach Abend klingen, nicht nach Gefahr." },
  { name: "pfoten", staffel: 2, art: "geraeusch", titel: "Viele Pfoten tappen vorbei", wichtig: "mittel", versuche: 3, laenge: [4, 6],
    wie: "Kommt von ElevenLabs: npm run abenteuer:klang-ki. Viele Pfoten tappen über Stein und Schnee, leise und gleichmäßig, kommen näher und gehen wieder. Kein Knurren, kein Hecheln." },
  { name: "eis", staffel: 2, art: "geraeusch", titel: "Eis singt und knackt", wichtig: "mittel", versuche: 3, laenge: [4, 6],
    wie: "Kommt von ElevenLabs: npm run abenteuer:klang-ki. Ein zugefrorener See: ein langer, heller Ton wie aus Glas, dann ein Knacken. Das Knacken darf nicht erschrecken." },
  { name: "tropfen", staffel: 2, art: "geraeusch", titel: "Wasser tropft in der Höhle", wichtig: "mittel", versuche: 3, laenge: [4, 6],
    wie: "Kommt von ElevenLabs: npm run abenteuer:klang-ki. Einzelne Tropfen in einer Höhle, mit Hall: tropf, tropf, tropf. Dazwischen ist es still." },
  { name: "schellen", staffel: 2, art: "geraeusch", titel: "Schlittenschellen", wichtig: "mittel", versuche: 3, laenge: [4, 7],
    wie: "Kommt von ElevenLabs: npm run abenteuer:klang-ki. Glöckchen am Geschirr eines Pferdes klingeln im Trab, erst nah, dann fern. Selbst: ein Schlüsselbund mit kleinen Glocken, gleichmäßig geschüttelt." },
  { name: "schwung", staffel: 2, art: "geraeusch", titel: "Der Sandsack saust vorbei (Tag 3, vor dem Fenster im Takt)", wichtig: "mittel", versuche: 3, laenge: [3, 5],
    wie: "Kommt von ElevenLabs: npm run abenteuer:klang-ki. Ein schwerer Sandsack an einem Strick saust zweimal vorbei: wusch, Pause, wusch. Kein Aufprall, kein Metall, damit niemand ihn mit dem Amboss verwechselt." },
  { name: "amboss", staffel: 2, art: "geraeusch", titel: "Der Takt am Amboss (Tag 3, das Fenster im Takt)", wichtig: "sehr", versuche: 3, laenge: [11, 14],
    wie: "Kommt von ElevenLabs: npm run abenteuer:klang-ki. Zwölf helle Schläge auf einen Amboss, ruhig und gleichmäßig, ungefähr einer je Sekunde, alle gleich laut. Solange er klingt, darf das Kind drücken, und noch im Satz danach: darum nicht kürzer." },
  { name: "regen", staffel: 3, art: "geraeusch", titel: "Regen auf dem Dach", wichtig: "mittel", versuche: 3, laenge: [4, 6],
    wie: "Kommt von ElevenLabs: npm run abenteuer:klang-ki. Regen trommelt leise und gleichmäßig auf ein Dach aus Schindeln, von innen gehört. Kein Donner, kein Wind. Selbst: am Dachfenster aufnehmen." },
  { name: "schnuppern", staffel: 3, art: "geraeusch", titel: "Etwas Großes schnuppert (Tag 4, vor dem Fenster im Takt)", wichtig: "mittel", versuche: 3, laenge: [3, 6],
    wie: "Kommt von ElevenLabs: npm run abenteuer:klang-ki. Luft zieht langsam ein und aus, hin und her, tief und neugierig. Leise, nie plötzlich laut. Kein Knurren." },
  { name: "schluerfen", staffel: 3, art: "geraeusch", titel: "Etwas Großes schlürft (Tag 4, das Fenster im Takt)", wichtig: "sehr", versuche: 3, laenge: [7, 10],
    wie: "Kommt von ElevenLabs: npm run abenteuer:klang-ki. Zweimal ein tiefes, langes Schlürfen, wie einer, der heiße Suppe trinkt, mit einer kleinen Pause. Eher zum Lachen als zum Fürchten. Solange er klingt, darf das Kind drücken, und noch im Satz danach: darum nicht kürzer. Muss sich deutlich vom Schnuppern unterscheiden." },
  { name: "fauchen", staffel: 3, art: "geraeusch", titel: "Heiseres Fauchen ohne Feuer", wichtig: "mittel", versuche: 3, laenge: [2, 4],
    wie: "Kommt von ElevenLabs: npm run abenteuer:klang-ki. Ein heiseres Fauchen, dem das Feuer fehlt. Es läuft weich an und ist nicht laut. Eher kläglich als gefährlich." },
  { name: "morgenlied", art: "musik", titel: "Morgenlied (jeder Tag, ganz am Anfang)", wichtig: "sehr", versuche: 3, laenge: [7, 9],
    wie: "Kommt von ElevenLabs (Eleven Music): npm run abenteuer:klang-ki. Ein eigenes Motiv aus sechs Tönen, Laute oder Gitarre, dazu Blockflöte. Wach und warm, rund 84 Schläge pro Minute, ein kleiner Schritt nach oben, endet offen. Kein Schlagzeug. Keine bekannte Melodie, keine Spieluhr. Zuerst dieses wählen: Die anderen Stücke sollen dazu passen." },
  { name: "abendlied", art: "musik", titel: "Abendlied (jeder Tag, letzter Absatz)", wichtig: "sehr", versuche: 3, laenge: [18, 22],
    wie: "Kommt von ElevenLabs (Eleven Music): npm run abenteuer:klang-ki. Dasselbe Motiv, halb so schnell (rund 56), Harfe oder gezupft, fallend, verklingt. Das letzte Stück vom Tag, es darf langsam verschwinden." },
  { name: "aufbruch", art: "musik", titel: "Aufbruch (Tag 6 und 7, wenn Kunibert das Dorf verlässt)", wichtig: "mittel", versuche: 3, laenge: [11, 13],
    wie: "Kommt von ElevenLabs (Eleven Music): npm run abenteuer:klang-ki. Dasselbe Motiv, ruhig schreitend, rund 92, höchstens eine sehr leise Rahmentrommel. Entschlossen, aber kein Marsch." },
  { name: "berg_kalt", art: "musik", titel: "Der Berg ist kalt (Tag 6 und 7, nach dem Sieg)", wichtig: "mittel", versuche: 3, laenge: [23, 27],
    wie: "Kommt von ElevenLabs (Eleven Music): npm run abenteuer:klang-ki. Dasselbe Motiv, weit und erleichtert, rund 76, Flöte über gezupften Saiten. Hell, ohne Fanfare, kein großes Ende." },
];
/** Klänge, die du nicht aufnimmst, und woher sie kommen. */
export const KLANG_ANDERE = [
  { name: "wind", quelle: "Claude erzeugt: node abenteuer/wind.mjs (kein Aufnehmen nötig)" },
  { name: "denkpause", quelle: "Claude erzeugt: node abenteuer/denkpause.mjs (kein Aufnehmen nötig)" },
];

/**
 * Klänge, die eine Staffel nennt (klaenge in staffel-<n>.json) und die weder hier beschrieben sind noch eine andere
 * Quelle haben: [{ staffel, namen }]. Ein Hinweis, kein Fehler: Neue Klänge nennt zuerst die Geschichte, beschrieben
 * werden sie vor dem Vertonen.
 */
export function ohneBeschreibung(klaengeJeStaffel = staffeln().map((n) => ({ staffel: n, klaenge: ladeStaffel(staffelOrte(n).staffel).klaenge }))) {
  const bekannt = new Set([...KLANG_AUFGABEN, ...KLANG_ANDERE].map((k) => k.name));
  return klaengeJeStaffel
    .map(({ staffel, klaenge }) => ({ staffel, namen: Object.keys(klaenge ?? {}).filter((n) => !bekannt.has(n)) }))
    .filter(({ namen }) => namen.length);
}
/** Der Hinweis dazu für die Konsole, oder "" (nichts zu sagen). */
export const ohneBeschreibungText = (liste) => liste.map(({ staffel, namen }) => `Staffel ${staffel}, noch ohne Beschreibung (KLANG_AUFGABEN in aufnehmen.mjs und klang-ki.json): ${namen.join(", ")}`).join("\n");

export const versuchDatei = (name, n, ordner = KLANG_EIGEN_ORDNER) => join(ordner, name, `versuch-${n}.wav`);
export const gewaehlteDatei = (name, ordner = KLANG_EIGEN_ORDNER) => join(ordner, name, "gewaehlt.txt");

/**
 * Macht aus einem Versuch die Datei fürs Gerät: Stille vorn und hinten weg (0,1 s Luft), ein- und ausblenden (ein, aus
 * in Sekunden; Geräusche 30 ms, Musik nach KLANG_BLENDE),
 * auf den Pegel der Art (KLANG_PEGEL) bringen, Spitze höchstens KLANG_MAX_SPITZE, kein 30-ms-Stück lauter als
 * KLANG_MAX_STUECK_DB. Gibt { wav, sekunden } zurück, oder null, wenn nichts zu hören ist.
 */
export function klangAufbereiten(wav, { pegelDb, maxSpitze = KLANG_MAX_SPITZE, maxStueckDb = KLANG_MAX_STUECK_DB, ein = 0.03, aus: ausSek = 0.03 }) {
  const rate = wav.readUInt32LE(24);
  // Nur der data-Block zählt: Hinter ihm können weitere Blöcke stehen (zum Beispiel ein C2PA-Herkunftsnachweis, den
  // eine Ablage anhängt; gefunden am 07.12.2026). Als Ton gelesen wären sie lautes Rauschen am Ende.
  const n = Math.floor(Math.min(wav.length - 44, wav.readUInt32LE(40)) / 2);
  let spitze = 0;
  for (let i = 0; i < n; i++) spitze = Math.max(spitze, Math.abs(wav.readInt16LE(44 + 2 * i)));
  if (spitze < 0.02 * 32768) return null;
  const schwelle = Math.max(0.01 * 32768, spitze * 0.04);
  let a = 0; while (a < n && Math.abs(wav.readInt16LE(44 + 2 * a)) < schwelle) a++;
  let b = n - 1; while (b > a && Math.abs(wav.readInt16LE(44 + 2 * b)) < schwelle) b--;
  const luft = Math.round(rate * 0.1);
  const von = Math.max(0, a - luft), bis = Math.min(n, b + 1 + luft), len = bis - von;
  const aus = Buffer.from(wav.subarray(0, 44 + 2 * len));
  aus.writeUInt32LE(36 + 2 * len, 4); aus.writeUInt32LE(2 * len, 40);
  for (let i = 0; i < len; i++) aus.writeInt16LE(wav.readInt16LE(44 + 2 * (von + i)), 44 + 2 * i);
  const { db, spitze: sp } = sprachPegel(aus);
  const faktor = Math.min(10 ** ((pegelDb - db) / 20), 10 ** ((maxStueckDb - lautestesStueck(aus).db) / 20), maxSpitze / Math.max(sp, 1e-6));
  const blendeEin = Math.max(1, Math.min(Math.round(rate * ein), Math.floor(len / 4)));
  const blendeAus = Math.max(1, Math.min(Math.round(rate * ausSek), Math.floor(len / 3)));
  for (let i = 0; i < len; i++) {
    const h = Math.min(1, i / blendeEin, (len - 1 - i) / blendeAus);
    aus.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(wav.readInt16LE(44 + 2 * (von + i)) * faktor * h))), 44 + 2 * i);
  }
  return { wav: aus, sekunden: len / rate };
}

/**
 * Alle Versuche eines Klangs nehmen (Wort des Betreibers, 07.12.2026, 11:22): Jeder Versuch mit hörbarem Inhalt wird
 * aufbereitet wie bei „Diesen nehmen“ und wird eine Variante: der erste klang/<name>.wav, die weiteren klang/<name>.2.wav,
 * .3.wav usw. Ältere Varianten darüber hinaus fallen weg. Rückgabe: [{ versuch, variante, sekunden }].
 * Musik spielt immer nur Variante 1 (gespielteVarianten in ton.mjs): Dort bleibt der gewählte Versuch Variante 1. Vorher
 * nahm der Befehl still Versuch 1, und jeder Morgen hätte anders geklungen als ausgesucht (22.12.2026).
 */
export function alleNehmen(name, { aufgaben = KLANG_AUFGABEN, klangEigen = KLANG_EIGEN_ORDNER, klangOrdner = KLANG_ORDNER } = {}) {
  const a = aufgaben.find((k) => k.name === name);
  if (!a) throw new Error(`„${name}“ gibt es im Tonstudio nicht`);
  const stand = klangStand([a], klangEigen)[name];
  const gewaehlt = a.art === "musik" ? stand.gewaehlt : null;
  const versuche = gewaehlt ? [gewaehlt, ...stand.versuche.filter((v) => v !== gewaehlt)] : stand.versuche;
  const [ein, aus] = KLANG_BLENDE[name] ?? KLANG_BLENDE[a.art] ?? [0.03, 0.03];
  const pegelDb = name === "abendlied" ? KLANG_PEGEL.abendlied : KLANG_PEGEL[a.art];
  const fertig = [];
  for (const versuch of versuche) {
    const f = klangAufbereiten(readFileSync(versuchDatei(name, versuch, klangEigen)), { pegelDb, ein, aus });
    if (f && fertig.length < MAX_VARIANTEN) fertig.push({ versuch, wav: f.wav, sekunden: Math.round(f.sekunden * 10) / 10 });
  }
  if (fertig.length === 0) return [];
  mkdirSync(klangOrdner, { recursive: true });
  fertig.forEach((f, i) => { const ziel = varianteDatei(name, i + 1, klangOrdner); writeFileSync(`${ziel}.teil`, f.wav); renameSync(`${ziel}.teil`, ziel); });
  for (let v = fertig.length + 1; v <= MAX_VARIANTEN; v++) rmSync(varianteDatei(name, v, klangOrdner), { force: true });
  writeFileSync(gewaehlteDatei(name, klangEigen), String(fertig[0].versuch));
  return fertig.map((f, i) => ({ versuch: f.versuch, variante: i + 1, sekunden: f.sekunden }));
}

/** Was in klang-eigen/ liegt: { name: { versuche: [1, 2, …], gewaehlt: n | null } }. */
export function klangStand(aufgaben = KLANG_AUFGABEN, ordner = KLANG_EIGEN_ORDNER) {
  const aus = {};
  for (const { name } of aufgaben) {
    const dir = join(ordner, name);
    const versuche = existsSync(dir) ? readdirSync(dir).map((f) => /^versuch-([1-9])\.wav$/.exec(f)?.[1]).filter(Boolean).map(Number).sort((x, y) => x - y) : [];
    const w = existsSync(gewaehlteDatei(name, ordner)) ? Number(readFileSync(gewaehlteDatei(name, ordner), "utf8")) : null;
    aus[name] = { versuche, gewaehlt: Number.isInteger(w) && versuche.includes(w) ? w : null };
  }
  return aus;
}

const EIGENE_NAMEN = new Set(["127.0.0.1", "localhost"]);

/**
 * Kommt die Anfrage von der Aufnahme-Seite selbst? kopf: die Kopfzeilen der Anfrage.
 * Sonst könnte eine fremde Webseite im selben Browser Aufnahmen überschreiben (ihr POST trägt ihren Origin) oder über
 * einen eigenen Namen, der auf 127.0.0.1 zeigt, die Liste und die Aufnahmen lesen (dann stimmt der Host nicht).
 * Ohne Origin (Adresszeile des Browsers, Werkzeuge auf diesem Rechner) zählt nur der Host.
 */
export function vonHier(kopf) {
  const host = String(kopf.host ?? "").toLowerCase();
  if (!EIGENE_NAMEN.has(host.replace(/:\d+$/, ""))) return false;
  if (kopf.origin === undefined) return true;
  return String(kopf.origin).toLowerCase() === `http://${host}`;
}

/**
 * Der Server der Aufnahme-Seite. Nur 127.0.0.1, und nur für Anfragen der Seite selbst (vonHier): Alles andere
 * bekommt 403. Rückgabe: der http-Server (noch nicht gestartet).
 */
export function aufnahmeServer({ liste, figuren = {}, stimmen = {}, wege = {}, wissen = {}, ordner = EIGEN_ORDNER, klaenge = KLANG_AUFGABEN, klangEigen = KLANG_EIGEN_ORDNER, klangOrdner = KLANG_ORDNER, seite = readFileSync(join(HIER, "aufnehmen.html"), "utf8") }) {
  mkdirSync(ordner, { recursive: true });
  const aufgabe = (name) => klaenge.find((k) => k.name === name);
  const antwort = (res, status, typ, inhalt) => { res.writeHead(status, { "content-type": typ, "cache-control": "no-store" }); res.end(inhalt); };
  // Nach einem Fehler (Platte voll, Datei gerade offen) läuft der Server weiter: Die Aufnahme bleibt im Browser, und
  // „Noch einmal speichern“ schickt sie noch einmal.
  const sicher = (res, tu) => { try { return tu(); } catch (e) { return res.headersSent ? res.destroy() : antwort(res, 500, "text/plain", `nicht gespeichert (${e?.code ?? "Fehler"})`); } };
  return createServer((req, res) => sicher(res, () => {
    if (!vonHier(req.headers)) return antwort(res, 403, "text/plain", "nur von der Aufnahme-Seite auf diesem Rechner");
    let url;
    try { url = new URL(req.url, "http://127.0.0.1"); } catch { return antwort(res, 400, "text/plain", "keine gültige Adresse"); }
    const m = /^\/ton\/(\d+)$/.exec(url.pathname);
    const eintrag = m ? liste[Number(m[1])] : undefined;
    if (req.method === "GET" && url.pathname === "/") return antwort(res, 200, "text/html; charset=utf-8", seite);
    if (req.method === "GET" && url.pathname === "/liste") {
      return antwort(res, 200, "application/json", JSON.stringify({ figuren, stimmen, wege, wissen, klaenge: klaenge.map((k) => { const st = klangStand([k], klangEigen)[k.name]; return { ...k, versuche_da: st.versuche, gewaehlt: st.gewaehlt }; }), klaengeAndere: KLANG_ANDERE, liste: liste.map((e) => ({ ...e, datei: basename(eigeneDatei(e.text, ordner)), da: existsSync(eigeneDatei(e.text, ordner)) })) }));
    }
    const k = /^\/klang\/([a-z0-9_]+)\/(?:(waehle)\/)?([1-9])$/.exec(url.pathname);
    if (k) {
      const [, name, waehle, nr] = k;
      if (!aufgabe(name)) return antwort(res, 404, "text/plain", "gibt es nicht");
      const datei = versuchDatei(name, nr, klangEigen);
      if (req.method === "GET" && !waehle) return existsSync(datei) ? antwort(res, 200, "audio/wav", readFileSync(datei)) : antwort(res, 404, "text/plain", "noch nicht aufgenommen");
      if (req.method === "POST" && waehle) {
        if (!existsSync(datei)) return antwort(res, 404, "text/plain", "noch nicht aufgenommen");
        const a = aufgabe(name);
        const [ein, aus] = KLANG_BLENDE[name] ?? KLANG_BLENDE[a.art] ?? [0.03, 0.03];
        const fertig = klangAufbereiten(readFileSync(datei), { pegelDb: name === "abendlied" ? KLANG_PEGEL.abendlied : KLANG_PEGEL[a.art], ein, aus });
        if (!fertig) return antwort(res, 422, "text/plain", "in diesem Versuch ist nichts zu hören");
        mkdirSync(klangOrdner, { recursive: true });
        const ziel = join(klangOrdner, `${name}.wav`);
        writeFileSync(`${ziel}.teil`, fertig.wav); renameSync(`${ziel}.teil`, ziel);
        // Ein gewählter Versuch heißt: nur diese eine Fassung, keine Varianten mehr.
        for (let v = 2; v <= MAX_VARIANTEN; v++) rmSync(varianteDatei(name, v, klangOrdner), { force: true });
        writeFileSync(gewaehlteDatei(name, klangEigen), String(nr));
        return antwort(res, 200, "application/json", JSON.stringify({ ok: true, sekunden: Math.round(fertig.sekunden * 10) / 10 }));
      }
      if (req.method === "POST") {
        const stuecke = [];
        let groesse = 0;
        req.on("data", (s) => { groesse += s.length; if (groesse <= MAX_BYTES) stuecke.push(s); });
        req.on("end", () => sicher(res, () => {
          if (groesse > MAX_BYTES) return antwort(res, 413, "text/plain", "zu groß");
          const roh = Buffer.concat(stuecke);
          if (!passtZumGeraet(roh)) return antwort(res, 400, "text/plain", "keine WAV-Datei, wie das Gerät sie spielt (mono, 16 Bit, 24 000 Hz)");
          mkdirSync(join(klangEigen, name), { recursive: true });
          writeFileSync(`${datei}.teil`, roh); renameSync(`${datei}.teil`, datei);
          return antwort(res, 200, "application/json", JSON.stringify({ ok: true }));
        }));
        return undefined;
      }
      return antwort(res, 405, "text/plain", "nicht erlaubt");
    }
    if (m && !eintrag) return antwort(res, 404, "text/plain", "gibt es nicht");
    if (req.method === "GET" && eintrag) {
      const datei = eigeneDatei(eintrag.text, ordner);
      return existsSync(datei) ? antwort(res, 200, "audio/wav", readFileSync(datei)) : antwort(res, 404, "text/plain", "noch nicht aufgenommen");
    }
    if (req.method === "POST" && eintrag) {
      // Ein alter Browser-Tab kennt noch die Nummern von vorher (anderer Tag, geänderter Text): Dann nie überschreiben.
      const soll = url.searchParams.get("datei");
      if (soll !== null && soll !== basename(eigeneDatei(eintrag.text, ordner))) return antwort(res, 409, "text/plain", "Die Seite ist von einem früheren Start. Bitte neu laden.");
      const stuecke = [];
      let groesse = 0;
      req.on("data", (s) => { groesse += s.length; if (groesse <= MAX_BYTES) stuecke.push(s); });
      req.on("end", () => sicher(res, () => {
        if (groesse > MAX_BYTES) return antwort(res, 413, "text/plain", "zu groß");
        const roh = Buffer.concat(stuecke);
        if (!passtZumGeraet(roh)) return antwort(res, 400, "text/plain", "keine WAV-Datei, wie das Gerät sie spielt (mono, 16 Bit, 24 000 Hz)");
        const wav = angleichen(roh);
        const datei = eigeneDatei(eintrag.text, ordner);
        writeFileSync(`${datei}.teil`, wav); // erst ganz schreiben, dann umbenennen: keine halbe Datei
        renameSync(`${datei}.teil`, datei);
        return antwort(res, 200, "application/json", JSON.stringify({ ok: true }));
      }));
      return undefined;
    }
    return antwort(res, 405, "text/plain", "nicht erlaubt");
  }));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let geladen, sch, tag, port;
  try {
    sch = leseSchalter(process.argv.slice(2), { mitWert: ["staffel", "tag", "port"], ohneWert: ["alle-nehmen", "angleichen"], frei: Infinity, skript: "abenteuer/aufnehmen.mjs" });
    if (sch.frei.length && !sch.an.has("alle-nehmen")) throw new Error(`Mit „${sch.frei[0]}“ kann das Werkzeug nichts anfangen (Namen von Klängen gehören zu --alle-nehmen).`);
    tag = ganzeZahl(sch.werte.tag, "tag");
    port = ganzeZahl(sch.werte.port, "port", { max: 65535 }) ?? 8765;
    geladen = ladeStaffelAus(sch.argv);
    const fremd = sch.frei.filter((n) => !KLANG_AUFGABEN.some((k) => k.name === n));
    if (fremd.length) throw new Error(`Diese Klänge gibt es im Tonstudio nicht: ${fremd.join(", ")}`);
  } catch (e) { console.error(e.message); process.exit(1); }
  const { staffel, folgen, fehler } = geladen;
  if (fehler.length) { console.error(fehler.join("\n")); process.exit(1); }
  if (sch.an.has("alle-nehmen")) {
    // Alle Versuche jedes Klangs (oder nur der genannten) als Varianten nehmen: npm run abenteuer:klang-alle [-- topf hammer]
    const namen = sch.frei;
    const stand = klangStand(KLANG_AUFGABEN);
    for (const { name } of KLANG_AUFGABEN.filter((k) => (namen.length ? namen.includes(k.name) : stand[k.name].versuche.length > 0))) {
      const v = alleNehmen(name);
      console.log(`${name}: ${v.length ? v.map((x) => `${x.variante} (Versuch ${x.versuch}, ${String(x.sekunden).replace(".", ",")} s)`).join(", ") : "keine Versuche"}`);
    }
    process.exit(0);
  }
  if (sch.an.has("angleichen")) {
    // Ältere Aufnahmen (vor dem 30.11.2026, 16:40) auf denselben Sprachpegel bringen.
    const dateien = existsSync(EIGEN_ORDNER) ? readdirSync(EIGEN_ORDNER).filter((n) => n.endsWith(".wav")) : [];
    for (const n of dateien) {
      const datei = join(EIGEN_ORDNER, n);
      writeFileSync(`${datei}.teil`, angleichen(readFileSync(datei)));
      renameSync(`${datei}.teil`, datei);
    }
    console.log(`Angeglichen: ${dateien.length} Aufnahmen.`);
    process.exit(0);
  }
  const liste = aufnahmeListe(staffel, folgen, { tag });
  const server = aufnahmeServer({
    liste, figuren: staffel.figuren ?? {}, stimmen: ladeStimmen(),
    wege: wegeJeTag(staffel, folgen, { tag }), wissen: wissenMitHerkunft(staffel, folgen),
  });
  server.listen(port, "127.0.0.1", () => {
    const da = liste.filter((e) => existsSync(eigeneDatei(e.text))).length;
    console.log(`Aufnahme: ${liste.length} Sätze${tag ? ` (Tag ${tag})` : ""}, davon ${da} schon aufgenommen.`);
    console.log(`Im Browser öffnen: http://127.0.0.1:${port}/  (Beenden: Strg+C)`);
  });
}
