#!/usr/bin/env node
// Baut den Inhalt der Speicherkarte für das Grundgerät (Richtung C, Stufe 1): die Folgen als eine kleine
// Datei, die die Firmware ohne JSON liest (firmware/esp32-s3/main/kb_abenteuer.c), und die Tondateien dazu.
// Aufruf im Repo-Ordner:  npm run abenteuer:karte -- --mit-entwuerfen [--ziel <Ordner>] [--bis-staffel <n>] [--bis-tag <n>] [--nur-daten] [--luecken-erlaubt] [--ohne-lauter]
//   --ohne-lauter      Tondateien unverändert (sonst: lauter für den kleinen Lautsprecher, abenteuer/lauter.mjs)
//   --mit-entwuerfen   auch Folgen mit "freigabe": "entwurf" (nur für Tests durch Erwachsene)
//   --nur-daten        nur STAFFEL.KB und inhalt.json, keine Tondateien
//   --luecken-erlaubt  kein Fehler, wenn Tondateien fehlen (das Gerät überspringt, was fehlt)
//   --eigene-stimme    eigene Aufnahmen (abenteuer/ton-eigen/, npm run abenteuer:aufnehmen) vor der künstlichen Stimme
//   --bis-tag <n>      nur Tag 1 bis n (zum Beispiel, solange ein freigegebener Tag noch nicht vertont ist)
//   --bis-staffel <n>  Staffel 1 bis n auf eine Karte (seit 23.12.2026, Format 11): Der Spielstand geht durch, und
//                      Kunibert bringt mit, was er in der Staffel davor gewonnen hat. Die nächste Staffel kommt erst
//                      dazu, wenn die davor ganz da ist. --bis-tag gilt dann für die letzte Staffel.
//   --staffel <n>      nur diese Staffel (zum Probehören). Ab Staffel 2 bringt Kunibert dann nichts mit.
//                      Ohne --staffel und --bis-staffel: Staffel 1 (seit 18.12.2026), damit Karte, Prüfstand und CI
//                      nicht still wechseln, sobald die nächste Staffel einen Entwurf hat.
//   --wurzel <Ordner>  Staffeln aus einem anderen Ordner (für die Tests)
// Ohne --mit-entwuerfen kommen nur freigegebene Folgen auf die Karte, vom ersten Tag an ohne Lücke.
// Ergebnis (nie im Repo): <Ziel>/KUNIBERT/STAFFEL.KB, <Ziel>/KUNIBERT/T/000/00000.WAV …, <Ziel>/KUNIBERT/K/000/00000.WAV …
// (je 100 Tondateien ein Unterordner, seit Format 10) und <Ziel>/inhalt.json (welche Nummer welcher Satz ist; bleibt am
// Rechner). Dazu <Ziel>/KUNIBERT/KI-HINWEIS.TXT (Hinweis zu KI für Erwachsene, abenteuer/ki-hinweis.mjs; die Firmware
// liest sie nicht) und der leere Ordner <Ziel>/KUNIBERT/STAND für den Stand des Geräts.
// Dazu <Ziel>/KUNIBERT/TASTEN mit den sechs Klängen der Wahltasten (seit 22.12.2026, abenteuer/tastenklang.mjs): aus
// abenteuer/klang/taste_….wav, sonst frisch gerechnet; darum fehlen sie nie. Mit --nur-daten kommen auch sie nicht mit.
// Neu entstehen nur STAFFEL.KB und die Ordner T, K und TASTEN. Der Stand des Geräts (KUNIBERT/STAND/STAND.TXT und andere)
// bleibt liegen, auch wenn --ziel direkt auf die Speicherkarte zeigt. inhalt.json liegt dann auch dort; das Gerät
// liest sie nicht, und sie enthält nur Sätze und Nummern.
// Das Format der Datei steht in firmware/esp32-s3/README.md, Abschnitt „Stufe 1“.
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { TASTEN, teile, ERZAEHLER, GUTE_NACHT, SIEG, staffeln, ladeStaffelAus, tageGeplant, letzterVersuch, behaltenWoerter, dabeiAufKarte, MAX_DABEI, titelSatz, rueckblick, MAX_RUECKBLICK } from "./folge.mjs";
import { werEntscheidet, KUNIBERT_ENTSCHEIDET, DABEI_ANFANG, BUCH_SAETZE, MENUE_SATZ, ZWEITER_DRUCK_SATZ, MENUE_HINWEIS_SATZ, KEIN_NEUER_TAG_SATZ, tonName, TON_ORDNER, KLANG_ORDNER, ZIEL_RATE, gespielteVarianten } from "./ton.mjs";
import { mische, mischungVon } from "./mischen.mjs";
import { KI_HINWEIS_DATEI, KI_HINWEIS_DATEINAME, KI_HINWEIS_TAG_1, KI_HINWEIS_JEDER_TAG } from "./ki-hinweis.mjs";
import { gewinnFuerKarte, lautheitDb, machLauter } from "./lauter.mjs";
import { alleTastenklaenge } from "./tastenklang.mjs";
import { ganzeZahl, leseSchalter } from "./schalter.mjs";

// Format 5 (01.12.2026): Eine Wahl kann eine eigene Nachfrage haben (im Eintrag des Abwartens, wo bisher immer KEIN
// stand), und die Bedingung eines Absatzes kann nach dem Gute-Nacht-Modus fragen (BED.gute_nacht, ohne weitere Bytes).
// Format 6 (07.12.2026): zwei neue feste Sätze im Kopf (KI-Hinweis für Tag 1 und für jeden anderen Tag; die Firmware
// sagt ihn am Anfang jedes Tages), und je Folge ein Titel-Satz (für „Alte Tage noch einmal“) und ein Rückblick (Schild
// beim Start halten). Titel und Zahl der Rückblick-Sätze stehen in den bisher freien Bytes des Folgen-Kopfs, die Sätze
// des Rückblicks hinter der Tabelle der Knoten. Die Tabelle bleibt an ihrem Ort.
// Format 7 (14.12.2026): drei neue feste Sätze im Kopf (Nummer 7 bis 9: „Das rote Buch.“, „Das blaue Buch.“, „Das gelbe
// Buch.“, BUCH_SAETZE in ton.mjs) für eigene Spielstände (Bücher) und als Nummer 10 der Satz des kleinen Menüs
// (MENUE_SATZ: Erzähltaste lang im Bereitschaftszustand). Ihre Tonstücke bekommen Nummern hinter allen anderen.
// Format 8 (14.12.2026): zwei neue feste Sätze im Kopf, Nummer 11 „Drück noch einmal, dann tut er es.“
// (ZWEITER_DRUCK_SATZ: nach der Ansage eines ersten Drucks, bis an diesem Tag eine Wahl bestätigt ist) und Nummer 12
// der Hinweis auf das Menü (MENUE_HINWEIS_SATZ: am Ende von Tag 1 und 2). Ihre Tonstücke kommen wieder ganz hinten.
// Format 9 (17.12.2026): ein neuer fester Satz im Kopf, Nummer 13 „In diesem Buch ist kein neuer Tag da.“
// (KEIN_NEUER_TAG_SATZ: Erzähltaste, wenn es im Buch keinen neuen Tag gibt, danach der Hinweis auf das Menü; vorher
// blieb das Gerät still). Sein Tonstück kommt ganz hinten.
// Format 10 (22.12.2026): Die Datei STAFFEL.KB bleibt, wie sie ist; geändert hat sich, wo die Dateien auf der Karte
// liegen. Tonstücke und Klänge liegen zu je 100 in Unterordnern (T/042/04217.WAV): Das Gerät findet eine Datei dann
// nach rund 10 gelesenen Sektoren statt nach bis zu 270, und zwischen den Sätzen entsteht auch am Ende der Staffel
// keine Pause. Der Stand des Geräts liegt im eigenen Ordner STAND (STAND/STAND.TXT, STAND/BUCH.TXT): Das Gerät
// schreibt nie mehr in den Ordner, in dem die Geschichte eingetragen ist (firmware/esp32-s3/main/kb_karte.h).
// Format 11 (23.12.2026): mehrere Staffeln auf einer Karte. Hinter den Wörtern steht statt der einen Liste „Was
// Kunibert dabeihat“ eine Tabelle der Staffeln: je Staffel die Zahl ihrer Tage, das Wort des Siegs (ohne ihn kommt der
// letzte Tag wieder, bis Kunibert gewinnt), die Wörter, die er aus der Staffel davor mitbringen kann, und ihre Dinge.
// Wörter und Klänge der Staffeln stehen zusammen in einer Liste (gleicher Name: dasselbe Wort, derselbe Klang).
// Format 12 (24.12.2026): Kommt der letzte Tag wieder, behält Kunibert, was er dort gelernt hat. In der Tabelle der
// Staffeln steht dafür hinter dem Mitgebrachten je Staffel, welche Wörter er behält (behaltenWoerter in folge.mjs).
export const FORMAT = 12;
/** So viele Tondateien liegen in einem Unterordner (wie KB_KARTE_TON_JE_ORDNER in kb_karte.h). */
export const TON_JE_ORDNER = 100;
/** Der Ordner für den Stand des Geräts (wie KB_KARTE_STAND_ORDNER in kb_karte.h). */
export const STAND_ORDNER = "STAND";
/** Klänge der Wahltasten (kb_karte.h, KB_KARTE_TASTEN_ORDNER). Kein neues Format: Eine alte Firmware liest den Ordner nicht. */
export const TASTEN_ORDNER = "TASTEN";
/** Datei eines Tastenklangs auf der Karte: SCHWERT1.WAV beim ersten Druck, SCHWERT2.WAV nach dem zweiten. */
export const tastenDatei = (taste, art) => `${taste.toUpperCase()}${art === "wahl" ? 2 : 1}.WAV`;
export const KEIN = 0xffff;
export const WORT_LAENGE = 24;
export const ID_LAENGE = 48;
export const MAX_WOERTER = 256;
export const MAX_FOLGEN = 32;
/**
 * So groß darf STAFFEL.KB werden (Byte). Das Gerät hält die ganze Datei im Arbeitsspeicher; auf dem RP2040 (Prototyp 2)
 * sind dafür rund 240 000 Byte frei (firmware/rp2040/README.md). Der Rest ist Reserve.
 */
export const MAX_DATEN = 220000;
export const ART = { weiter: 0, wahl: 1, weiche: 2, ende: 3, takt: 4 };
export const BED = { wort: 1, nicht: 2, alle: 3, eins: 4, anzahl: 5, gute_nacht: 6 };
const HIER = dirname(fileURLToPath(import.meta.url));
export const KARTE_ORDNER = join(HIER, "karte");

const liste = (x) => (x === undefined ? [] : Array.isArray(x) ? x : [x]);
const u8 = (v) => Buffer.from([v]);
const u16 = (v) => { const b = Buffer.alloc(2); b.writeUInt16LE(v); return b; };
const u32 = (v) => { const b = Buffer.alloc(4); b.writeUInt32LE(v); return b; };
const fest = (text, laenge, was) => {
  const b = Buffer.alloc(laenge);
  if (!/^[\x21-\x7e]+$/.test(text) || text.includes(":") || text.length >= laenge) throw new Error(`${was} „${text}“: nur ASCII ohne Leerzeichen und ohne Doppelpunkt, höchstens ${laenge - 1} Zeichen`);
  b.write(text, "latin1");
  return b;
};
const klein = (n, was) => { if (n > 255) throw new Error(`${was}: mehr als 255`); return n; };

/** Welche Folgen auf die Karte kommen: mit Entwürfen alle, sonst die freigegebenen vom ersten Tag an ohne Lücke. */
export function fuerKarte(staffel, folgen, { mitEntwuerfen = false, bisTag } = {}) {
  const nachId = new Map(folgen.map((f) => [f.id, f]));
  let reihe = staffel.folgen.map((id) => nachId.get(id));
  // --bis-tag <n> (seit 08.12.2026): nur die ersten n Tage, zum Beispiel solange ein freigegebener Tag noch nicht vertont ist.
  if (Number.isInteger(bisTag) && bisTag >= 1) reihe = reihe.slice(0, bisTag);
  if (mitEntwuerfen) return reihe;
  const ende = reihe.findIndex((f) => f.freigabe !== "freigegeben");
  return ende < 0 ? reihe : reihe.slice(0, ende);
}

/**
 * Die Staffeln "von" bis "bis" für eine Karte, je Staffel { nummer, staffel, folgen, mitgenommen, versuch }: ihre Folgen
 * (fuerKarte; bisTag gilt für die letzte), die Wörter, die Kunibert aus der Staffel davor mitbringen kann, und ihr
 * letzter Versuch (letzterVersuch in folge.mjs). Die Geschichte springt nie: Ist eine Staffel nicht ganz da, endet die
 * Karte mit ihr. Kommt weniger auf die Karte als gewünscht, sagt "fehlt" es in einem Satz (sonst null). Fehler, wenn es
 * eine Staffel nicht gibt oder sie die Prüfung nicht besteht.
 */
export function staffelnFuerKarte({ von = 1, bis = von, wurzel, mitEntwuerfen = false, bisTag } = {}) {
  const alleNummern = staffeln(wurzel);
  if (!alleNummern.includes(bis)) throw new Error(`Staffel ${bis} gibt es nicht (es gibt: ${alleNummern.join(", ")})`);
  const auswahl = [];
  let fehlt = null;
  for (let nummer = von; nummer <= bis && !fehlt; nummer++) {
    const { staffel, folgen: alle, mitgenommen, fehler } = ladeStaffelAus(["--staffel", String(nummer)], wurzel);
    if (fehler.length) throw new Error(fehler.join("\n"));
    const folgen = fuerKarte(staffel, alle, { mitEntwuerfen, bisTag: nummer === bis ? bisTag : undefined });
    const geplant = tageGeplant(nummer, wurzel);
    const versuch = letzterVersuch({ folgen: folgen.map((f) => f.id) }, folgen, geplant);
    if (folgen.length) auswahl.push({ nummer, staffel, folgen, mitgenommen, versuch });
    const gewuenscht = nummer === bis ? Math.min(bisTag ?? geplant, geplant) : geplant;
    if (folgen.length < gewuenscht) {
      const n = folgen.length;
      const erst = `${n === 0 ? "ist noch kein Tag" : `${n === 1 ? "ist" : "sind"} erst ${n} von ${gewuenscht} Tagen`} ${mitEntwuerfen ? "da" : "freigegeben"}.`;
      fehlt = auswahl.length ? `Die Karte endet mit Staffel ${auswahl.at(-1).nummer}: Von ${n ? "ihr" : `Staffel ${nummer}`} ${erst}` : `Von Staffel ${nummer} ${erst}`;
    }
  }
  return { auswahl, fehlt };
}

/**
 * Packt eine Staffel in die Datei für die Firmware: packeStaffeln mit einer einzigen Staffel. mitgenommen und versuch wie dort.
 */
export const packe = (staffel, folgen, { varianten, mitgenommen, versuch } = {}) => packeStaffeln([{ staffel, folgen, mitgenommen, versuch }], { varianten });

/**
 * Packt Staffeln in die Datei für die Firmware. auswahl: je Staffel { staffel, folgen, mitgenommen, versuch }, in ihrer
 * Reihenfolge (staffelnFuerKarte). mitgenommen: die Wörter, die Kunibert aus der Staffel davor mitbringen kann; steht
 * die Staffel davor nicht auf der Karte, bringt er nichts mit. versuch: die Kennung des letzten Tages, wenn er
 * wiederkommt, bis Kunibert gewinnt (letzterVersuch), sonst null.
 * Rückgabe: { daten, stuecke, klaenge, woerter, knoten, klangFolge, titel, rueckblick, staffeln }.
 * klangFolge: jedes Vorkommen eines Klangs in der gepackten Reihenfolge mit der Nummer, die es bekam (für Tests und Bericht).
 * titel[i] und rueckblick[i] sind die Nummern des Titel-Satzes und der Rückblick-Sätze der Folge i (Format 6).
 * stuecke[n] = { stimme, text } ist das Tonstück Nummer n (mit gemischtem Klang dazu { klang, mischung }, siehe unten), klaenge[n] der Name des Klangs Nummer n,
 * woerter[n] das Wort Nummer n, knoten[folgeId] die Namen der Knoten in der Reihenfolge ihrer Nummern.
 */
export function packeStaffeln(auswahl, { varianten = {} } = {}) {
  const folgen = auswahl.flatMap((s) => s.folgen);
  if (folgen.length === 0 || folgen.length > MAX_FOLGEN) throw new Error(`Eine Karte braucht 1 bis ${MAX_FOLGEN} Folgen`);
  const staffelVon = new Map(auswahl.flatMap((s) => s.folgen.map((f) => [f.id, s.staffel])));
  if (staffelVon.size !== folgen.length) throw new Error("Eine Kennung kommt auf der Karte zweimal vor");
  // Ein Wort heißt in jeder Staffel gleich und steht einmal auf der Karte. Am Anfang einer Staffel vergisst Kunibert alles
  // außer dem Mitgebrachten (kb_abt_wissen_vor); darum darf jede Staffel zum Beispiel ihr eigenes "seil" haben.
  const woerter = [...new Set(auswahl.flatMap((s) => [...Object.keys(s.staffel.wissen ?? {}), ...(s.mitgenommen ?? [])]))];
  if (woerter.length > MAX_WOERTER) throw new Error(`Mehr als ${MAX_WOERTER} Wörter in staffel.wissen`);
  const wortNr = (w) => { const i = woerter.indexOf(w); if (i < 0) throw new Error(`Wort „${w}“ fehlt in staffel.wissen`); return i; };
  const klaenge = [...new Set(auswahl.flatMap((s) => Object.keys(s.staffel.klaenge ?? {})))];
  // Varianten (seit 07.12.2026; Musik hat nur Variante 1, gespielteVarianten in ton.mjs): Variante 1 behält die Nummer des Klangs, Variante 2 bis n kommen ans Ende der Liste
  // als "<name>.<v>". Jedes Vorkommen eines Klangs (in der Reihenfolge Folge, Knoten, Absatz) bekommt die nächste
  // Variante. Die Firmware merkt davon nichts: Sie spielt nur die Nummer, die im Absatz steht.
  const varianteNr = new Map();
  for (const name of [...klaenge]) {
    const anzahl = Math.min(Math.max(Number(varianten[name]) || 1, 1), 9);
    const nummern = [klaenge.indexOf(name)];
    for (let v = 2; v <= anzahl; v++) { nummern.push(klaenge.length); klaenge.push(`${name}.${v}`); }
    varianteNr.set(name, nummern);
  }
  const vorkommen = new Map();
  const klangFolge = [];
  const klangNr = (k) => {
    if (k === undefined) return KEIN;
    const nummern = varianteNr.get(k);
    if (!nummern) throw new Error(`Klang „${k}“ fehlt in staffel.klaenge`);
    const i = vorkommen.get(k) ?? 0;
    vorkommen.set(k, i + 1);
    klangFolge.push({ name: k, nummer: nummern[i % nummern.length] });
    return nummern[i % nummern.length];
  };
  const stuecke = [];
  const stueckIndex = new Map();
  const stueckNr = (stimme, text, gemischt) => {
    const schluessel = gemischt ? `${stimme}\n${text}\n${gemischt.klang}\n${gemischt.mischung}` : `${stimme}\n${text}`;
    if (!stueckIndex.has(schluessel)) { stueckIndex.set(schluessel, stuecke.length); stuecke.push(gemischt ? { stimme, text, ...gemischt } : { stimme, text }); }
    return stueckIndex.get(schluessel);
  };

  // mitModus: Nur die Bedingung eines Absatzes darf nach dem Gute-Nacht-Modus fragen (ein Byte, kein Wort).
  // In einer Weiche und in staffel.dabei lehnt auch die Firmware es ab.
  const bedingung = (bed, mitModus) => {
    if (bed === GUTE_NACHT) {
      if (!mitModus) throw new Error(`„${GUTE_NACHT}“ gilt nur in der Bedingung eines Absatzes`);
      return u8(BED.gute_nacht);
    }
    if (typeof bed === "string") return Buffer.concat([u8(BED.wort), u16(wortNr(bed))]);
    if (bed?.nicht !== undefined) return Buffer.concat([u8(BED.nicht), bedingung(bed.nicht, mitModus)]);
    const viele = (code, teileDerBedingung, davor = []) => Buffer.concat([u8(code), ...davor, u8(klein(teileDerBedingung.length, "Teile einer Bedingung")), ...teileDerBedingung.map((b) => bedingung(b, mitModus))]);
    if (Array.isArray(bed?.alle)) return viele(BED.alle, bed.alle);
    if (Array.isArray(bed?.eins)) return viele(BED.eins, bed.eins);
    if (Array.isArray(bed?.von) && Number.isInteger(bed.anzahl)) return viele(BED.anzahl, bed.von, [u8(klein(bed.anzahl, "anzahl"))]);
    throw new Error("Bedingung hat eine unbekannte Form");
  };
  const mitLaenge = (bed, { mitModus = false } = {}) => { const b = bed === undefined ? Buffer.alloc(0) : bedingung(bed, mitModus); return Buffer.concat([u8(klein(b.length, "Länge einer Bedingung")), b]); };
  const merkt = (m) => liste(m).map((w) => u16(wortNr(w)));

  const knotenNamen = {};
  const folgenTeile = folgen.map((folge) => {
    const namen = Object.keys(folge.knoten);
    knotenNamen[folge.id] = namen;
    const nr = (name) => { const i = namen.indexOf(name); if (i < 0) throw new Error(`${folge.id}: Knoten „${name}“ fehlt`); return i; };
    const knoten = namen.map((name) => {
      const k = folge.knoten[name];
      const art = k.ende === true ? ART.ende : k.takt !== undefined ? ART.takt : k.weiter !== undefined ? ART.weiter : k.wahl !== undefined ? ART.wahl : ART.weiche;
      // Klang und Stimme zusammen (seit 07.12.2026, mischen.mjs): Bei "unter" kommt der Klang ins erste Tonstück des
      // Absatzes, bei "ausklang" ins letzte; der Absatz hat dann keinen eigenen Klang (KEIN). "allein" und jeder Klang
      // im Takt bleiben wie bisher ein eigener Klang vor dem Absatz. Format und Firmware bleiben gleich.
      const absatz = (a, { takt = false } = {}) => {
        const klang = typeof a === "string" ? undefined : a.klang;
        const ts = teile(a);
        const mischung = klang === undefined || takt ? "allein" : mischungVon(klang);
        let kNr = klangNr(klang);
        const wo = mischung === "unter" ? 0 : ts.length - 1;
        const nummern = ts.map((t, i) => {
          if (mischung === "allein" || i !== wo) return u16(stueckNr(t.stimme, t.text));
          return u16(stueckNr(t.stimme, t.text, { klang: klaenge[kNr], mischung }));
        });
        if (mischung !== "allein") kNr = KEIN;
        return Buffer.concat([mitLaenge(typeof a === "string" ? undefined : a.wenn, { mitModus: true }), u16(kNr), u8(klein(nummern.length, "Stücke eines Absatzes")), ...nummern]);
      };
      const absaetze = k.text.map((a) => absatz(a));
      let schluss = [];
      let wege = 0;
      if (art === ART.weiter) { schluss = [u16(nr(k.weiter))]; wege = 1; }
      // Takt: Frage, Absatz „vorher“, Absatz „fenster“ (beide ohne Bedingung), dann zu früh, im Takt, abgewartet.
      if (art === ART.takt) { schluss = [u16(stueckNr(ERZAEHLER, k.takt.frage)), absatz(k.takt.vorher, { takt: true }), absatz(k.takt.fenster, { takt: true }), u16(nr(k.takt.frueh)), u16(nr(k.takt.ziel)), u16(nr(k.weiter))]; wege = 3; }
      if (art === ART.weiche) { schluss = k.weiche.flatMap((w) => [mitLaenge(w.wenn), u16(nr(w.ziel))]); wege = klein(k.weiche.length, "Wege einer Weiche"); }
      if (art === ART.wahl) {
        const maske = TASTEN.reduce((m, t, i) => (k.wahl[t] ? m | (1 << i) : m), 0);
        // Erst die Frage, dann die Ansagen in der Reihenfolge der Tasten: So bleiben die Nummern der Stücke stabil.
        schluss = [u16(stueckNr(ERZAEHLER, k.frage)), u8(TASTEN.indexOf(k.ohne_wahl)), u8(maske)];
        for (const t of TASTEN) {
          const w = k.wahl[t];
          const gemerkt = w ? merkt(w.merkt) : [];
          schluss.push(u16(w ? stueckNr(ERZAEHLER, w.sagt) : KEIN), u16(w ? nr(w.ziel) : KEIN), u8(klein(gemerkt.length, "Wörter einer Taste")), ...gemerkt);
        }
        // Niemand drückt (Format 4 und 5): wie eine vierte Taste. Ihre „Ansage“ ist die Nachfrage, die der Erzähler
        // beim ersten Mal sagt (KEIN: die Frage noch einmal); ihr Ziel ist der Weg des Abwartens beim zweiten Mal
        // (ohne "warten": Ziel KEIN, dann gilt ohne_wahl). Die Nachfrage bekommt ihre Nummer nach den Ansagen:
        // Folgen ohne Nachfrage behalten so alle Nummern.
        const wa = k.warten;
        const gewartet = wa ? merkt(wa.merkt) : [];
        schluss.push(u16(k.nachfrage !== undefined ? stueckNr(ERZAEHLER, k.nachfrage) : KEIN), u16(wa ? nr(wa.ziel) : KEIN), u8(klein(gewartet.length, "Wörter beim Abwarten")), ...gewartet);
        wege = TASTEN.length;
      }
      const gemerkt = merkt(k.merkt);
      return Buffer.concat([u8(art), u8(klein(absaetze.length, "Absätze eines Knotens")), u8(klein(gemerkt.length, "Wörter eines Knotens")), u8(wege), ...gemerkt, ...absaetze, ...schluss]);
    });
    return { folge, namen, knoten };
  });

  // Die festen Sätze des Abspielers kommen nach allen Folgen: Ihre Nummern stehen im Kopf der Datei.
  // Seit Format 6 dazu die beiden KI-Hinweise (Nummer 5: Tag 1, Nummer 6: jeder andere Tag), seit Format 7 die Bücher (unten).
  const feste = [...TASTEN.map((t) => stueckNr(ERZAEHLER, werEntscheidet(t))), stueckNr(ERZAEHLER, KUNIBERT_ENTSCHEIDET), stueckNr(ERZAEHLER, DABEI_ANFANG),
    stueckNr(ERZAEHLER, KI_HINWEIS_TAG_1), stueckNr(ERZAEHLER, KI_HINWEIS_JEDER_TAG)];
  // Die Tabelle der Staffeln steht hinter den Wörtern (Format 11). Je Staffel: Zahl ihrer Tage, Wort des Siegs, was
  // Kunibert aus der Staffel davor mitbringen kann, was er behält, wenn der letzte Tag wiederkommt (Format 12), und was
  // er dabeihat (je Ding die Bedingung und das Tonstück).
  const staffelnInfo = [];
  const tabelle = Buffer.concat([u16(auswahl.length), ...auswahl.map(({ nummer, staffel, folgen: tage, mitgenommen = [], versuch = null }, i) => {
    if (!tage.length) throw new Error("Eine Staffel ohne Folgen gehört nicht auf die Karte");
    if (versuch !== null && versuch !== tage.at(-1).id) throw new Error(`Der letzte Versuch ist immer der letzte Tag einer Staffel, nicht ${versuch}`);
    const mitgebracht = i === 0 ? [] : mitgenommen;
    const dinge = dabeiAufKarte(staffel, mitgenommen);
    if (dinge.length > MAX_DABEI) throw new Error(`Höchstens ${MAX_DABEI} Dinge in staffel.dabei`);
    const behalten = behaltenWoerter(tage, versuch);
    staffelnInfo.push({ ...(nummer === undefined ? {} : { nummer }), tage: tage.length, mitgebracht, versuch, behalten });
    return Buffer.concat([
      u16(tage.length), u16(versuch === null ? KEIN : wortNr(SIEG)), u16(mitgebracht.length), ...mitgebracht.map((w) => u16(wortNr(w))),
      u16(behalten.length), ...behalten.map((w) => u16(wortNr(w))),
      u16(dinge.length), ...dinge.map((d) => Buffer.concat([mitLaenge(d.wenn), u16(stueckNr(ERZAEHLER, d.text))])),
    ]);
  })]);
  // Format 6: je Folge der Titel-Satz und der Rückblick. Ihre Nummern kommen nach allem anderen: So behalten alle
  // bisherigen Stücke ihre Nummern.
  const titelNr = folgen.map((f) => { const t = titelSatz(staffelVon.get(f.id), f); return t ? stueckNr(ERZAEHLER, t) : KEIN; });
  const rueckNr = folgen.map((f) => {
    const saetze = rueckblick(staffelVon.get(f.id), f.id);
    if (saetze.length > MAX_RUECKBLICK) throw new Error(`${f.id}: höchstens ${MAX_RUECKBLICK} Sätze im Rückblick`);
    return saetze.map((t) => stueckNr(ERZAEHLER, t));
  });
  // Format 7: die Sätze der drei Bücher als feste Sätze 7 bis 9. Ihre Nummern kommen nach allem anderen.
  for (const satz of BUCH_SAETZE) feste.push(stueckNr(ERZAEHLER, satz));
  // Dazu der Satz des kleinen Menüs als fester Satz 10.
  feste.push(stueckNr(ERZAEHLER, MENUE_SATZ));
  // Format 8: „Drück noch einmal, dann tut er es.“ als fester Satz 11, der Hinweis auf das Menü als fester Satz 12.
  feste.push(stueckNr(ERZAEHLER, ZWEITER_DRUCK_SATZ), stueckNr(ERZAEHLER, MENUE_HINWEIS_SATZ));
  // Format 9: „In diesem Buch ist kein neuer Tag da.“ als fester Satz 13.
  feste.push(stueckNr(ERZAEHLER, KEIN_NEUER_TAG_SATZ));
  if (stuecke.length >= KEIN) throw new Error("Zu viele Tonstücke für eine Karte");

  const kopfLaenge = 16 + 2 * feste.length + 4 * folgen.length + WORT_LAENGE * woerter.length + tabelle.length;
  let ort = kopfLaenge;
  const folgenOrte = [];
  const koerper = [];
  for (const [i, { folge, namen, knoten }] of folgenTeile.entries()) {
    folgenOrte.push(ort);
    const rueck = rueckNr[i];
    let knotenOrt = ort + ID_LAENGE + 8 + 4 * knoten.length + 2 * rueck.length;
    const orte = knoten.map((b) => { const o = knotenOrt; knotenOrt += b.length; return o; });
    // Kopf der Folge: Kennung, Zahl der Knoten, Start, freigegeben, Zahl der Rückblick-Sätze, Titel-Satz (Format 6).
    koerper.push(fest(folge.id, ID_LAENGE, "Folge"), u16(knoten.length), u16(namen.indexOf(folge.start)), u8(folge.freigabe === "freigegeben" ? 1 : 0), u8(rueck.length), u16(titelNr[i]), ...orte.map(u32), ...rueck.map(u16), ...knoten);
    ort = knotenOrt;
  }
  const daten = Buffer.concat([
    Buffer.from("KBA1", "latin1"), u16(FORMAT), u16(folgen.length), u16(woerter.length), u16(stuecke.length), u16(klaenge.length), u16(feste.length),
    ...feste.map(u16), ...folgenOrte.map(u32), ...woerter.map((w) => fest(w, WORT_LAENGE, "Wort")), tabelle, ...koerper,
  ]);
  if (daten.length > MAX_DATEN) throw new Error(`STAFFEL.KB wird ${daten.length} Byte groß. Mehr als ${MAX_DATEN} passen nicht in den Arbeitsspeicher von Prototyp 2.`);
  return { daten, stuecke, klaenge, woerter, knoten: knotenNamen, klangFolge, titel: titelNr, rueckblick: rueckNr, staffeln: staffelnInfo };
}

/** Der Ort einer Tondatei im Ordner T oder K: Unterordner und Name, zum Beispiel "042/04217.WAV". */
export const dateiName = (nummer) => `${String(Math.floor(nummer / TON_JE_ORDNER)).padStart(3, "0")}/${String(nummer).padStart(5, "0")}.WAV`;

/**
 * Ist das eine WAV-Datei, wie die Firmware sie spielt: PCM, mono, 16 Bit, 24 000 Hz, einfacher Kopf mit 44 Byte,
 * und mindestens ein Abtastwert? Dieselbe Regel wie kb_ton_pruefe_kopf und kb_karte_spiele (kb_karte.c): Was das
 * Gerät stumm überspringen würde, fällt hier schon als falsches Format auf.
 */
export function passtZumGeraet(wav) {
  return wav.length >= 46 && wav.readUInt32LE(40) >= 2 && wav.toString("latin1", 0, 4) === "RIFF" && wav.toString("latin1", 8, 16) === "WAVEfmt " && wav.readUInt32LE(16) === 16
    && wav.readUInt16LE(20) === 1 && wav.readUInt16LE(22) === 1 && wav.readUInt32LE(24) === ZIEL_RATE && wav.readUInt16LE(34) === 16 && wav.toString("latin1", 36, 40) === "data";
}

/**
 * Schreibt die Karte nach "ziel": eine Staffel (staffel, folgen) oder mehrere (auswahl wie in packeStaffeln).
 * "kennungen" ordnet jeder Figur die Kennung ihrer Stimme zu (abenteuer/ton/stimmen.json,
 * geschrieben von vertonen.mjs). Rückgabe: { stuecke, mitTon, fehlen, klaenge, mitKlang, falschesFormat, gemischt }.
 */
export function schreibeKarte({ staffel, folgen, auswahl = [{ staffel, folgen }], ziel = KARTE_ORDNER, kennungen = {}, tonOrdner = TON_ORDNER, klangOrdner = KLANG_ORDNER, nurDaten = false, eigen = null, lauter = false }) {
  // Varianten nur, wenn es die Dateien gibt (klang/<name>.2.wav …); ohne Ton (nurDaten) bleibt die Karte wie bisher.
  const klangNamen = nurDaten ? [] : [...new Set(auswahl.flatMap((s) => Object.keys(s.staffel.klaenge ?? {})))];
  const varianten = Object.fromEntries(klangNamen.map((n) => [n, gespielteVarianten(n, { ordner: klangOrdner })]));
  const karte = packeStaffeln(auswahl, { varianten });
  const wurzel = join(ziel, "KUNIBERT");
  // Keine Stücke einer älteren Fassung unter einer neuen Nummer. Der Stand (Ordner STAND) bleibt.
  for (const alt of ["T", "K", TASTEN_ORDNER, "STAFFEL.KB"]) rmSync(join(wurzel, alt), { recursive: true, force: true });
  for (const [ordner, anzahl] of [["T", karte.stuecke.length], ["K", karte.klaenge.length]]) {
    mkdirSync(join(wurzel, ordner), { recursive: true });
    for (let n = 0; n < anzahl; n += TON_JE_ORDNER) mkdirSync(join(wurzel, ordner, dateiName(n).split("/")[0]), { recursive: true });
  }
  mkdirSync(join(wurzel, STAND_ORDNER), { recursive: true });
  writeFileSync(join(wurzel, "STAFFEL.KB"), karte.daten);
  writeFileSync(join(wurzel, KI_HINWEIS_DATEINAME), KI_HINWEIS_DATEI, "utf8");
  const ergebnis = { stuecke: karte.stuecke.length, mitTon: 0, fehlen: 0, klaenge: karte.klaenge.length, mitKlang: 0, falschesFormat: 0 };
  if (eigen) ergebnis.eigen = 0;
  const kopiere = (quelle, nach) => {
    if (!existsSync(quelle)) return false;
    if (!passtZumGeraet(readFileSync(quelle))) { ergebnis.falschesFormat++; return false; }
    copyFileSync(quelle, nach);
    return true;
  };
  ergebnis.gemischt = 0;
  const inhalt = karte.stuecke.map(({ stimme, text, klang, mischung }, nummer) => {
    const kennung = kennungen[stimme] ?? kennungen[ERZAEHLER];
    const nach = join(wurzel, "T", dateiName(nummer));
    // Mit eigen = { ordner, kennung }: erst die eigene Aufnahme, sonst die künstliche Stimme.
    const selbst = !nurDaten && eigen !== null && kopiere(join(eigen.ordner, tonName(text, eigen.kennung)), nach);
    if (selbst) ergebnis.eigen++;
    const da = selbst || (!nurDaten && kennung !== undefined && kopiere(join(tonOrdner, tonName(text, kennung)), nach));
    if (da) ergebnis.mitTon++; else ergebnis.fehlen++;
    // Gemischtes Stück: Klang dazu, wenn es ihn gibt. Fehlt er, bleibt die Stimme allein.
    let mitKlang = false;
    if (da && klang) {
      const quelle = join(klangOrdner, `${klang}.wav`);
      const klangWav = /^[a-z0-9_]+(\.[2-9])?$/.test(klang) && existsSync(quelle) ? readFileSync(quelle) : null;
      if (klangWav && passtZumGeraet(klangWav)) {
        writeFileSync(nach, mische(readFileSync(nach), klangWav, mischung).wav);
        mitKlang = true;
        ergebnis.gemischt++;
      }
    }
    return { nummer, datei: `T/${dateiName(nummer)}`, stimme, text, ton: da, ...(klang ? { klang, mischung, gemischt: mitKlang } : {}) };
  });
  const klangInhalt = karte.klaenge.map((name, nummer) => {
    const da = !nurDaten && /^[a-z0-9_]+(\.[2-9])?$/.test(name) && kopiere(join(klangOrdner, `${name}.wav`), join(wurzel, "K", dateiName(nummer)));
    if (da) ergebnis.mitKlang++;
    return { nummer, datei: `K/${dateiName(nummer)}`, name, ton: da };
  });
  // Jede Wahltaste klingt (tastenklang.mjs): die Datei aus dem Klang-Ordner, sonst frisch gerechnet. Fehlen kann keine.
  const tasten = nurDaten ? [] : alleTastenklaenge().map(({ taste, art, name, wav }) => {
    const datei = `${TASTEN_ORDNER}/${tastenDatei(taste, art)}`;
    mkdirSync(join(wurzel, TASTEN_ORDNER), { recursive: true });
    if (!kopiere(join(klangOrdner, `${name}.wav`), join(wurzel, datei))) writeFileSync(join(wurzel, datei), wav);
    return { datei, taste, art };
  });
  // Lauter für den kleinen Lautsprecher (seit 07.12.2026): ein Gewinn für die ganze Karte, Spitzen weich begrenzt.
  if (lauter && !nurDaten) {
    const sprache = inhalt.filter((s) => s.ton).map((s) => join(wurzel, s.datei));
    ergebnis.gewinnDb = gewinnFuerKarte(sprache.map((d) => lautheitDb(readFileSync(d))));
    if (ergebnis.gewinnDb > 0) {
      const alle = [...sprache, ...[...klangInhalt.filter((k) => k.ton), ...tasten].map((k) => join(wurzel, k.datei))];
      for (const d of alle) writeFileSync(d, machLauter(readFileSync(d), ergebnis.gewinnDb));
    }
  }
  writeFileSync(join(ziel, "inhalt.json"), `${JSON.stringify({ format: FORMAT, staffeln: karte.staffeln, folgen: auswahl.flatMap((s) => s.folgen).map((f) => ({ id: f.id, freigabe: f.freigabe })), woerter: karte.woerter, stuecke: inhalt, klaenge: klangInhalt, tasten }, null, 1)}\n`);
  return ergebnis;
}

/**
 * Tage, die im Spielstand auf der Karte "ziel" stehen (KUNIBERT/STAND/STAND.TXT, STAND2.TXT, STAND3.TXT; ging beim
 * Speichern der Strom weg, stehen sie noch in STAND.NEU und so weiter) und die es auf der neuen Karte nicht gibt.
 * Spielt ein Kind mit ihr weiter, vergisst das Gerät diese Tage beim nächsten Speichern.
 */
export function vergesseneTage(ziel, kennungen) {
  const da = new Set(kennungen);
  const ordner = join(ziel, "KUNIBERT", STAND_ORDNER);
  const namen = ["STAND", "STAND2", "STAND3"].flatMap((n) => [`${n}.TXT`, `${n}.NEU`]);
  const texte = namen.map((n) => join(ordner, n)).filter((d) => existsSync(d)).map((d) => readFileSync(d, "utf8"));
  const tage = texte.flatMap((text) => [...text.matchAll(/^(\d{3}-[^\s:]+):/gm)].map((m) => m[1]));
  return [...new Set(tage)].filter((id) => !da.has(id)).sort();
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const ende = (meldung, danach = "Keine Karte gebaut.") => { console.error(`${meldung}\n${danach}`); process.exit(1); };
  // Streng (schalter.mjs): Ein vertippter Schalter wie --bistag 3 brächte sonst still die falsche Karte.
  let sch, nur, bis, bisTag;
  try {
    sch = leseSchalter(process.argv.slice(2), { mitWert: ["ziel", "staffel", "bis-staffel", "bis-tag", "wurzel"], ohneWert: ["mit-entwuerfen", "nur-daten", "luecken-erlaubt", "eigene-stimme", "ohne-lauter"], skript: "abenteuer/karte.mjs" });
    [nur, bis, bisTag] = ["staffel", "bis-staffel", "bis-tag"].map((n) => ganzeZahl(sch.werte[n], n));
  } catch (e) { ende(e.message); }
  if (nur !== undefined && bis !== undefined) ende("--staffel (nur diese) und --bis-staffel (alle bis dahin) gehen nicht zusammen.");
  const wurzel = sch.werte.wurzel;
  const mitEntwuerfen = sch.an.has("mit-entwuerfen");
  // Ohne Angabe: Staffel 1, nicht die höchste mit Folgen. Sonst bräche die Karte (und mit ihr der Prüfstand und die
  // Firmware-Tests der CI) ab, sobald Tag 1 der nächsten Staffel als Entwurf dasteht (Prüfung von PR #294, 18.12.2026).
  let geladen;
  try { geladen = staffelnFuerKarte({ von: nur ?? 1, bis: nur ?? bis ?? 1, wurzel, mitEntwuerfen, bisTag }); } catch (e) { ende(e.message); }
  const { auswahl, fehlt } = geladen;
  if (!auswahl.length) ende("Keine Folge ist freigegeben. Freigegeben wird mit Station 2 der Werkstatt. Für Tests durch Erwachsene: --mit-entwuerfen");
  const folgen = auswahl.flatMap((s) => s.folgen);
  const nurDaten = sch.an.has("nur-daten");
  const stimmenDatei = join(TON_ORDNER, "stimmen.json");
  const kennungen = existsSync(stimmenDatei) ? JSON.parse(readFileSync(stimmenDatei, "utf8")) : {};
  const ziel = sch.werte.ziel ?? KARTE_ORDNER;
  const eigen = sch.an.has("eigene-stimme") ? { ordner: join(HIER, "ton-eigen"), kennung: "eigene-stimme" } : null;
  const vergessen = vergesseneTage(ziel, folgen.map((f) => f.id));
  let e;
  try { e = schreibeKarte({ auswahl, ziel, kennungen, nurDaten, eigen, lauter: !sch.an.has("ohne-lauter") }); } catch (fehler) { ende(fehler.message, "Die Karte ist nicht fertig."); }
  if (eigen) console.log(`Eigene Aufnahmen auf der Karte: ${e.eigen} von ${e.stuecke}`);
  const entwuerfe = folgen.filter((f) => f.freigabe !== "freigegeben").length;
  const nummern = auswahl.map((s) => s.nummer);
  console.log(`Karte in ${ziel}: Staffel ${nummern.length > 1 ? `${nummern[0]} bis ${nummern.at(-1)}` : nummern[0]}, ${folgen.length} Folgen${entwuerfe ? ` (${entwuerfe} Entwürfe: nur für Erwachsene, nicht für Kinder)` : ""} · Tonstücke: ${e.stuecke}, mit Ton: ${e.mitTon}, fehlen: ${e.fehlen} · Klänge: ${e.klaenge}, mit Ton: ${e.mitKlang}, in die Stimme gemischt: ${e.gemischt}${e.falschesFormat ? ` · ${e.falschesFormat} Dateien im falschen Format (erwartet: WAV, mono, 16 Bit, ${ZIEL_RATE} Hz)` : ""}`);
  if (fehlt) console.log(fehlt);
  if (nur > 1) console.log(`Nur Staffel ${nur}: Kunibert bringt nichts aus der Staffel davor mit. Alle Staffeln auf einer Karte: --bis-staffel ${nur}`);
  // Ohne Angabe nie still weniger auf die Karte nehmen, als fertig ist. Nur ein Hinweis: Hat ein Entwurf von Staffel 2
  // gerade einen Fehler, hält das die Karte mit Staffel 1 nicht auf (den Fehler zeigt abenteuer/pruefen.mjs).
  if (nur === undefined && bis === undefined && bisTag === undefined && staffeln(wurzel).includes(2)) {
    let mehr = 0;
    try { mehr = staffelnFuerKarte({ bis: 2, wurzel, mitEntwuerfen }).auswahl[1]?.folgen.length ?? 0; } catch { /* siehe oben */ }
    if (mehr) console.log(`Von Staffel 2 ${mehr === 1 ? "ist 1 Tag" : `sind ${mehr} Tage`} da, auf dieser Karte nicht. Mit Staffel 2: --bis-staffel 2`);
  }
  if (vergessen.length) console.log(`Achtung: Im Spielstand auf dieser Karte stehen Tage, die es auf ihr nicht mehr gibt (${vergessen.join(", ")}). Spielt jemand weiter, vergisst das Gerät sie.`);
  if (e.gewinnDb > 0) console.log(`Lauter für den kleinen Lautsprecher: +${e.gewinnDb.toFixed(1)} dB, Spitzen weich begrenzt (ohne: --ohne-lauter)`);
  if (nurDaten) process.exit(0);
  if (e.fehlen && !existsSync(stimmenDatei)) console.log("Noch keine Tondateien. Erst: npm run abenteuer:vertonen");
  console.log("Den Ordner KUNIBERT auf eine microSD-Karte kopieren (FAT32), oberste Ebene.");
  process.exit(e.fehlen && !sch.an.has("luecken-erlaubt") ? 1 : 0);
}
