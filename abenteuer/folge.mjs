// Abenteuer-Folgen (Richtung C, Stufe 1): laden, prüfen, durchlaufen.
// Eine Folge ist ein Baum ohne Kreise aus Knoten. Jeder Knoten erzählt ein Stück und endet mit
// genau einem von: "weiter" (nächster Knoten), "wahl" (Tasten), "weiche" (je nach Wissen) oder "ende".
// Eine Wahl hat dazu "warten": den Weg, wenn niemand drückt (Abwarten ist die vierte Wahl, seit 30.11.2026).
// Ein Knoten mit "weiter" kann zusätzlich "takt" haben: Dann zählt, wann gedrückt wird (TAKT unten).
// Eine Wahl kann eine eigene "nachfrage" haben: Das sagt der Erzähler, wenn beim ersten Mal niemand drückt.
// Ein Absatz kann am Gute-Nacht-Modus hängen: Bedingung "gute_nacht" (GUTE_NACHT unten).
// Was Kunibert an einem Tag merkt, weiß er an den nächsten Tagen noch (Stand).
// Läuft ohne Netz und ohne Sprachmodell. Format und Regeln: abenteuer/README.md.

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { KI_HINWEIS_TAG_1, KI_HINWEIS_JEDER_TAG } from "./ki-hinweis.mjs";

export const TASTEN = ["schwert", "schild", "laterne"];
/**
 * Abwarten (Idee des Betreibers, 30.11.2026): Drückt niemand, auch nicht nach der Nachfrage, wartet Kunibert ab.
 * Jede Wahl hat dafür "warten": { ziel, merkt?, gut? } mit einem eigenen Knoten. Meist kostet Abwarten etwas Kleines;
 * an wenigen Stellen ("gut": true) ist es die kluge Wahl. Im Lauf steht dann "warten" in lauf.tasten.
 * "ohne_wahl" (eine der Tasten, der ruhigste Weg) gilt nur noch im Gute-Nacht-Modus: Dort entscheidet Kunibert selbst.
 */
export const WARTEN = "warten";
/**
 * Das Wort des Siegs: Wer es an einem Tag merkt, hat die Staffel gewonnen (im Gerüst an Tag 6, nach einer Umkehr an
 * Tag 7). In jeder Staffel dasselbe Wort; in die nächste geht es nie mit.
 */
export const SIEG = "sieg";
/**
 * Wohin es geht, wenn niemand drückt: im Gute-Nacht-Modus ohne_wahl, sonst Abwarten (eine Folge ohne "warten": ohne_wahl).
 * Grübelnde Kinder nicht übergehen (seit 14.12.2026): Ist eine Taste vorgemerkt (erster Druck, nicht bestätigt), nimmt
 * Kunibert diese Taste. Das Kind hat gezeigt, was es will. Wie kb_abt_niemand.
 */
export const ohneDruck = (k, { guteNacht = false, vorgemerkt = null } = {}) =>
  (!guteNacht && vorgemerkt != null && k.wahl?.[vorgemerkt] ? vorgemerkt : !guteNacht && k.warten !== undefined ? WARTEN : k.ohne_wahl);
/**
 * Gute Nacht als Bedingung (Karte Format 5): Das Wort "gute_nacht" in der Bedingung "wenn" eines Absatzes gilt genau
 * dann, wenn der Tag im Gute-Nacht-Modus läuft, auch verschachtelt ({ "nicht": "gute_nacht" }). So kann ein Absatz
 * sagen: nur bei Gute Nacht, oder nur ohne. Erlaubt ist es nur in Absätzen. In Weichen, in staffel.dabei, in "merkt"
 * und als Wort in staffel.wissen lehnt die Prüfung es ab: Die Wege einer Folge hängen nie vom Modus ab, und es ist
 * kein Wissen (es steht nie im Stand und nie in dem, was Kunibert weiß).
 */
export const GUTE_NACHT = "gute_nacht";
/**
 * Nachfrage (Karte Format 5): was der Erzähler sagt, wenn an einer Wahl die Wartezeit um ist und niemand gedrückt hat.
 * Eine Wahl kann dafür "nachfrage" haben; fehlt sie, kommt wie bisher die Frage noch einmal. Nur beim ersten Mal: Drückt
 * wieder niemand, wartet Kunibert ab. „Noch einmal“ wiederholt weiter die Frage, und im Gute-Nacht-Modus fragt niemand nach.
 */
export const nachfrage = (k) => k.nachfrage ?? k.frage;
const HIER = dirname(fileURLToPath(import.meta.url));
export const FOLGEN_ORDNER = join(HIER, "folgen");
export const STAFFEL_DATEI = join(HIER, "staffel-1.json");

/**
 * Mehrere Staffeln (seit 07.12.2026, Punkt N1205-1300-a). Staffel 1 liegt wie bisher in staffel-1.json, folgen/ und
 * geruest/. Jede spätere Staffel n liegt in staffel-<n>.json, folgen-<n>/ und geruest-<n>/; ihr Plan steht in
 * docs/Abenteuer-Staffel-<n>.md. Die Nummer eines Tages steht vorn in der ID seiner Folge (001 bis 007), in jeder
 * Staffel neu; die IDs selbst sind über alle Staffeln verschieden (die Kopien in freigaben/ heißen nach der ID).
 * Ohne --staffel nehmen die Werkzeuge die Staffel, an der die Werkstatt gerade arbeitet: die höchste Nummer, zu der
 * es staffel-<n>.json gibt. Die Bibliothek selbst (ladeStaffel, alleFolgen) bleibt ohne Angabe bei Staffel 1.
 */
export function staffelOrte(nummer, wurzel = HIER) {
  if (!Number.isInteger(nummer) || nummer < 1) throw new Error(`Staffel: eine ganze Zahl ab 1, nicht ${nummer}`);
  return {
    nummer,
    staffel: join(wurzel, `staffel-${nummer}.json`),
    folgen: join(wurzel, nummer === 1 ? "folgen" : `folgen-${nummer}`),
    geruest: join(wurzel, nummer === 1 ? "geruest" : `geruest-${nummer}`),
  };
}

/** Die Nummern aller Staffeln, zu denen es staffel-<n>.json gibt, aufsteigend. */
export function staffeln(wurzel = HIER) {
  return readdirSync(wurzel)
    .map((n) => /^staffel-([1-9]\d*)\.json$/.exec(n)?.[1])
    .filter(Boolean)
    .map(Number)
    .sort((a, b) => a - b);
}

/**
 * Wie viele Tage eine Staffel haben soll: die höchste Nummer vorn in den Dateinamen ihres Gerüsts und ihrer Folgen
 * (007-….json: sieben). So weiß die Karte, ob eine Staffel ganz da ist, auch solange erst einige Tage geschrieben sind.
 */
export function tageGeplant(nummer, wurzel = HIER) {
  const { geruest, folgen } = staffelOrte(nummer, wurzel);
  const dateien = [geruest, folgen].flatMap((ordner) => (existsSync(ordner) ? readdirSync(ordner) : []));
  return Math.max(0, ...dateien.map((n) => Number(/^(\d{3})-.*\.json$/.exec(n)?.[1] ?? 0)));
}

/** Die Staffel, an der die Werkstatt gerade arbeitet: die höchste, die es gibt (gibt es keine Datei: 1). */
export const aktuelleStaffel = (wurzel = HIER) => Math.max(1, ...staffeln(wurzel));

/**
 * Die höchste Staffel, in der schon eine Folge steht (gibt es keine: 1). Für Werkzeuge, die Folgen abspielen
 * (vorlesen.mjs, spielen.mjs): Nach Station 4 gibt es staffel-<n>.json schon, aber noch ohne Folgen; bis dahin
 * spielen sie ohne --staffel weiter die Staffel davor.
 */
export function aktuelleStaffelMitFolgen(wurzel = HIER) {
  return Math.max(1, ...staffeln(wurzel).filter((n) => (ladeStaffel(staffelOrte(n, wurzel).staffel).folgen ?? []).length > 0));
}

/**
 * Die Staffel aus den Argumenten eines Werkzeugs: --staffel <n> (oder --staffel=<n>), sonst die aktuelle (aktuelleStaffel;
 * mit mitFolgen: aktuelleStaffelMitFolgen).
 * Fehler, wenn die Nummer fehlt oder es staffel-<n>.json nicht gibt; die Meldung nennt die Staffeln, die es gibt.
 */
export function staffelAus(argv, wurzel = HIER, { mitFolgen = false } = {}) {
  const i = argv.findIndex((a) => a === "--staffel" || a.startsWith("--staffel="));
  if (i === -1) return staffelOrte(mitFolgen ? aktuelleStaffelMitFolgen(wurzel) : aktuelleStaffel(wurzel), wurzel);
  const da = staffeln(wurzel);
  const wert = (argv[i].includes("=") ? argv[i].slice("--staffel=".length) : argv[i + 1]) ?? "";
  if (!/^[1-9]\d*$/.test(wert)) throw new Error(`--staffel braucht eine Nummer (es gibt: ${da.join(", ")})`);
  if (!da.includes(Number(wert))) throw new Error(`Staffel ${wert} gibt es nicht (es gibt: ${da.join(", ")})`);
  return staffelOrte(Number(wert), wurzel);
}

/**
 * Für Werkzeuge, die die Folgen einer Staffel brauchen (Probe-Seite, Karte, Vertonen, Aufnehmen): Staffel, Folgen und
 * die Prüfung zu --staffel <n> (ohne: die höchste Staffel, in der schon eine Folge steht; karte.mjs gibt ohne Angabe
 * selbst --staffel 1 mit, seit 18.12.2026). Die Wörter, die Kunibert aus
 * der Staffel davor mitbringen kann (mitnehmenVor), kennt die Prüfung vom ersten Tag an. Falsche Angabe: Fehler.
 */
export function ladeStaffelAus(argv, wurzel = HIER) {
  const orte = staffelAus(argv, wurzel, { mitFolgen: true });
  const staffel = ladeStaffel(orte.staffel);
  const folgen = alleFolgen(orte.folgen).map(ladeFolge);
  const mitgenommen = mitnehmenVor(orte.nummer, wurzel);
  return { orte, staffel, folgen, mitgenommen, fehler: pruefeStaffel(staffel, folgen, { mitgenommen }) };
}

// Wörter, die laut docs/Kunibert-Kanon.md (Spannung und Sicherheit) in keiner Folge stehen.
// „blut“ zählt auch mitten im Wort (Drachenblut, Nasenbluten). Harmlos und darum ausgenommen: Mordshunger, Mordsspaß,
// Totem, kein Sterbenswörtchen. Wer eine Lücke findet, trägt das Wort hier und im Test dazu nach.
const VERBOTEN = new RegExp(`(?<!\\p{L})(${[
  "\\p{L}*blut(?!buche)\\p{L}*", "(?:mause|halb|schein)?tot", "tote(?!m)\\p{L}*", "totge\\p{L}*", "totsch\\p{L}*", "tode?", "todes\\p{L}*", "todkrank\\p{L}*",
  "tödlich\\p{L}*", "töte\\p{L}*", "getötet\\p{L}*", "sterb(?!enswörtchen)\\p{L}*", "starb\\p{L}*", "stirbt", "gestorben\\p{L}*", "verstorben\\p{L}*",
  "mord(?!s(?:hunger|spaß|kerl|mäßig))\\p{L}*", "mörder\\p{L}*", "ermord\\p{L}*", "leiche", "leichen\\p{L}*", "leichnam\\p{L}*",
  "umgebracht", "umzubringen", "umbring\\p{L}*", "erschlagen\\p{L}*", "erschlug\\p{L}*", "ertrunken\\p{L}*", "ertrank\\p{L}*", "ertrink\\p{L}*", "erstochen\\p{L}*",
].join("|")})(?!\\p{L})`, "iu");
const MAX_ABSATZ = 600;
/**
 * Musik (Plan vom 30.11.2026, Teil 3 seit 07.12.2026): Sie ist der Rahmen eines Tages und erzählt nicht mit.
 * Sie steht nie im Absatz direkt vor einer Wahl (sonst verrät sie Stimmung oder Gefahr, und „Noch einmal“ spielte sie
 * mitten in der Wahl noch einmal) und nie im Takt. Musik zählt als Klang.
 */
export const MUSIK = Object.freeze(["morgenlied", "abendlied", "aufbruch", "berg_kalt"]);
export const istMusik = (klang) => MUSIK.includes(String(klang ?? "").split(".")[0]);
/** Höchstens so viele Klänge (Geräusche und Musik) auf einem Weg durch einen Tag (docs/Abenteuer-Messlatte.md). */
export const MAX_KLAENGE_JE_WEG = 7;
// Eine Ansage (was eine Taste hier bedeutet) ist ein kurzer Satz: Ein Kind hört bis zu drei davon, bevor es wählt.
const MAX_ANSAGE = 110;
/** Eine Nachfrage ist kurz: Sie soll nur wecken, nicht noch einmal erzählen. */
export const MAX_NACHFRAGE = 160;
/** So viele Dinge darf staffel.dabei höchstens nennen: Die Liste soll kurz bleiben (und die Firmware hat Platz für so viele). */
export const MAX_DABEI = 12;
/** So viele Beziehungen gehen höchstens in die nächste Staffel mit: wenige, damit jede zählt. */
export const MAX_MITNEHMEN = 3;
/** So viele Sätze hat ein Rückblick höchstens (Karte Format 6; die Firmware hat Platz für so viele). */
export const MAX_RUECKBLICK = 8;
/** Ein Satz des Rückblicks ist kurz wie eine Nachfrage. */
export const MAX_RUECKBLICK_SATZ = 160;

/** Eine JSON-Datei. Ein Tippfehler darin (Komma, Anführungszeichen) nennt die Datei und die Stelle. */
export function liesJson(datei) {
  const text = readFileSync(datei, "utf8");
  try { return JSON.parse(text); } catch (e) { throw new Error(`${basename(dirname(datei))}/${basename(datei)}: kein gültiges JSON (${e.message})`); }
}

export function ladeFolge(datei) {
  return liesJson(datei);
}

/** Alle Folgen eines Ordners, nach Namen sortiert. Eine neue Staffel hat noch keinen Ordner: dann keine. */
export function alleFolgen(ordner = FOLGEN_ORDNER) {
  if (!existsSync(ordner)) return [];
  return readdirSync(ordner).filter((n) => n.endsWith(".json")).sort().map((n) => join(ordner, n));
}

export function ladeStaffel(datei = STAFFEL_DATEI) {
  return liesJson(datei);
}

const liste = (x) => (x === undefined ? [] : Array.isArray(x) ? x : [x]);
const absatzText = (a) => (typeof a === "string" ? a : a?.text);

/**
 * Gilt eine Bedingung für das, was Kunibert weiß?
 * "wort" · { alle: [...] } · { eins: [...] } · { anzahl: 2, von: [...] } · { nicht: Bedingung }
 * Das Wort "gute_nacht" (GUTE_NACHT) fragt nicht nach Wissen, sondern nach dem Modus: Es gilt genau dann, wenn
 * modus.guteNacht gesetzt ist. Ohne Angabe läuft der Tag ohne Gute Nacht.
 */
export function gilt(bed, wissen, modus = {}) {
  if (typeof bed === "string") return bed === GUTE_NACHT ? modus.guteNacht === true : wissen.has(bed);
  if (bed?.nicht !== undefined) return !gilt(bed.nicht, wissen, modus);
  if (Array.isArray(bed?.alle)) return bed.alle.every((b) => gilt(b, wissen, modus));
  if (Array.isArray(bed?.eins)) return bed.eins.some((b) => gilt(b, wissen, modus));
  if (Array.isArray(bed?.von) && Number.isInteger(bed.anzahl)) return bed.von.filter((b) => gilt(b, wissen, modus)).length >= bed.anzahl;
  return false;
}

/** Alle Wörter, die eine Bedingung nennt (für die Prüfung), auch "gute_nacht". Unbekannte Form: null. */
export function woerterIn(bed) {
  if (typeof bed === "string") return [bed];
  if (bed && typeof bed === "object") {
    if (bed.nicht !== undefined) return woerterIn(bed.nicht);
    const teile = bed.alle ?? bed.eins ?? (Number.isInteger(bed.anzahl) ? bed.von : undefined);
    if (Array.isArray(teile)) {
      const alle = teile.map(woerterIn);
      return alle.includes(null) ? null : alle.flat();
    }
  }
  return null;
}

/** Nennt die Bedingung irgendwo den Gute-Nacht-Modus? */
export const fragtNachModus = (bed) => (woerterIn(bed) ?? []).includes(GUTE_NACHT);

/**
 * Die Absätze eines Knotens für das, was Kunibert weiß. modus: { guteNacht } (ein Lauf passt auch: lauf.guteNacht);
 * ohne Angabe ohne Gute Nacht.
 */
export function absaetze(knoten, wissen = new Set(), modus = {}) {
  return knoten.text.filter((a) => erzaehlt(a, wissen, modus)).map(absatzText);
}

/** Wird dieser Absatz erzählt? Ein Absatz ohne "wenn" immer, sonst nur, wenn die Bedingung gilt (auch für den Modus). */
const erzaehlt = (a, wissen, modus) => typeof a === "string" || a.wenn === undefined || gilt(a.wenn, wissen, modus);

export const ERZAEHLER = "erzaehler";
const REDE = /„[^“]*“/g;
/** Die wörtlichen Reden („…“) eines Textes, in der Reihenfolge des Textes. */
export const reden = (text) => text.match(REDE) ?? [];

/**
 * Ein Absatz in Teilen, für Sprecher und Tondateien: was der Erzähler sagt und was eine Figur sagt.
 * Jede wörtliche Rede gehört der Figur, die "stimmen" an dieser Stelle nennt; alles andere dem Erzähler.
 */
export function teile(absatz) {
  const text = absatzText(absatz);
  const stimmen = typeof absatz === "string" ? [] : liste(absatz.stimmen);
  const aus = [];
  const erzaehler = (stueck) => { const t = stueck.replace(/^[\s,;]+/, "").trim(); if (t) aus.push({ stimme: ERZAEHLER, text: t }); };
  let pos = 0;
  let i = 0;
  for (const m of text.matchAll(REDE)) {
    erzaehler(text.slice(pos, m.index));
    aus.push({ stimme: stimmen[i++] ?? ERZAEHLER, text: m[0] });
    pos = m.index + m[0].length;
  }
  erzaehler(text.slice(pos));
  return aus;
}

/** Ein Absatz mit Klang und Teilen: { text, klang, teile } (auch für takt.vorher und takt.fenster). */
export const mitTon = (a) => ({ text: absatzText(a), klang: typeof a === "string" ? undefined : a.klang, teile: teile(a) });

/** Wie absaetze, aber mit Klang und Teilen: [{ text, klang, teile }]. */
export function absaetzeMitTon(knoten, wissen = new Set(), modus = {}) {
  return knoten.text.filter((a) => erzaehlt(a, wissen, modus)).map((a) => ({ text: absatzText(a), klang: typeof a === "string" ? undefined : a.klang, teile: teile(a) }));
}

/**
 * Im Takt drücken (Vorschlag 3 aus docs/Kunibert-Bogen.md): Ein Knoten mit "weiter" und
 * "takt": { frage, vorher, fenster, frueh, ziel }. Nach dem Text fragt der Erzähler (frage), dann kommt "vorher"
 * (ein Absatz, oft mit Klang), dann "fenster" (ein Absatz, meist mit Klang, zum Beispiel das Brüllen).
 * Wer während frage oder vorher eine Taste drückt, war zu früh (Ziel "frueh"); wer während "fenster" drückt, war
 * im Takt (Ziel "ziel"); wer nicht drückt, geht nach "weiter". Welche Taste, ist gleich: Es geht ums Hinhören.
 * Im Lauf heißen die drei Ausgänge so, wie sie in lauf.tasten stehen:
 */
export const TAKT = { frueh: "zu_frueh", ziel: "im_takt", weiter: "abgewartet" };
const taktZiel = (k, ausgang) => (ausgang === TAKT.frueh ? k.takt.frueh : ausgang === TAKT.ziel ? k.takt.ziel : k.weiter);

/** Alles, was eine Folge merken kann. */
export function merkbar(folge) {
  const w = new Set();
  for (const k of Object.values(folge?.knoten ?? {})) {
    for (const m of liste(k.merkt)) w.add(m);
    for (const o of Object.values(k.wahl ?? {})) for (const m of liste(o.merkt)) w.add(m);
    for (const m of liste(k.warten?.merkt)) w.add(m);
  }
  return w;
}

function nachfolger(k) {
  if (k.takt !== undefined) return [k.takt.frueh, k.takt.ziel, k.weiter];
  if (k.weiter !== undefined) return [k.weiter];
  if (k.wahl !== undefined) return [...Object.values(k.wahl).map((w) => w.ziel), ...(k.warten ? [k.warten.ziel] : [])];
  if (k.weiche !== undefined) return k.weiche.map((w) => w.ziel);
  return [];
}

/** Frage und Ansagen werden vorgelesen wie der Text: keine Ziffern, kein Wort gegen den Kanon. */
function pruefeGesprochenes(t, wo, fehler) {
  if (/[0-9]/.test(t)) fehler.push(`${wo}: Ziffern im Text (Zahlen ausschreiben, es wird vorgelesen)`);
  const treffer = VERBOTEN.exec(t);
  if (treffer) fehler.push(`${wo}: Wort "${treffer[0]}" passt nicht zum Kanon`);
}

/** Alle Wörter, nach denen eine Folge irgendwo fragt (bedingte Absätze und Weichen). Der Modus "gute_nacht" ist kein Wort. */
export function gefragt(folge) {
  const w = new Set();
  for (const k of Object.values(folge?.knoten ?? {})) {
    for (const a of k.text ?? []) if (typeof a !== "string") for (const x of woerterIn(a.wenn) ?? []) w.add(x);
    for (const z of k.weiche ?? []) if (z.wenn !== undefined) for (const x of woerterIn(z.wenn) ?? []) w.add(x);
  }
  w.delete(GUTE_NACHT);
  return w;
}

/**
 * Stellen, an denen eine Folge nach etwas fragt, das Kunibert dort immer schon weiß: Der Knoten merkt es selbst (merkt gilt
 * schon beim Betreten), oder jeder Weg hierher hat es heute gemerkt. Die eine Fassung hört dann jedes Kind, die andere keins.
 * So wusste Kunibert in Staffel 3 an Tag 2 fünfmal „schon“, was er gerade erst erfuhr (gefunden am 23.12.2026).
 * Nur für Folgen ohne Kreis (pruefeFolge prüft das vorher). Rückgabe: [{ knoten, wort }].
 */
export function schonGewusst(folge) {
  const knoten = folge.knoten;
  const herein = new Map(Object.keys(knoten).map((n) => [n, []])); // Knoten → [woher, was dieser Schritt dazu merkt]
  for (const [name, k] of Object.entries(knoten)) {
    const schritte = k.wahl === undefined
      ? nachfolger(k).map((ziel) => ({ ziel }))
      : [...Object.values(k.wahl), ...(k.warten ? [k.warten] : [])];
    for (const x of schritte) herein.get(x.ziel).push([name, liste(x.merkt)]);
  }
  const fertig = new Map();
  /** Was Kunibert in diesem Knoten auf jedem Weg heute schon gemerkt hat. */
  const sicher = (name) => {
    if (fertig.has(name)) return fertig.get(name);
    const wege = herein.get(name).map(([woher, dazu]) => new Set([...sicher(woher), ...dazu]));
    const alle = new Set([...(wege[0] ?? [])].filter((w) => wege.every((s) => s.has(w))));
    for (const m of liste(knoten[name].merkt)) alle.add(m);
    fertig.set(name, alle);
    return alle;
  };
  const stellen = [];
  for (const [name, k] of Object.entries(knoten)) {
    const bedingungen = [...k.text, ...(k.weiche ?? [])].filter((x) => typeof x !== "string" && x.wenn !== undefined);
    const woerter = new Set(bedingungen.flatMap((x) => woerterIn(x.wenn) ?? []));
    for (const wort of woerter) if (sicher(name).has(wort)) stellen.push({ knoten: name, wort });
  }
  return stellen;
}

/**
 * Wörter, die eine Folge der Staffel merkt, nach denen aber noch keine Folge fragt.
 * Kein Fehler: Spätere Tage dürfen sie aufgreifen. Die Liste zeigt, welche Wahl noch nichts bewirkt.
 */
export function ohneWirkung(staffel, folgen) {
  const nachId = new Map(folgen.map((f) => [f.id, f]));
  const reihe = (staffel?.folgen ?? []).map((id) => nachId.get(id)).filter(Boolean);
  const fragt = new Set(reihe.flatMap((f) => [...gefragt(f)]));
  return [...new Set(reihe.flatMap((f) => [...merkbar(f)]))].filter((w) => !fragt.has(w));
}

/**
 * Prüft eine Folge. "bekannt" sind Wörter aus früheren Tagen.
 * Gibt eine Liste von Fehlern zurück (leer = in Ordnung).
 */
export function pruefeFolge(folge, bekannt = new Set(), { figuren, klaenge } = {}) {
  const fehler = [];
  const knoten = folge?.knoten ?? {};
  const namen = Object.keys(knoten);
  if (typeof folge?.id !== "string" || !/^[0-9]{3}-[a-z0-9-]+$/.test(folge.id)) fehler.push("id fehlt oder hat die falsche Form (zum Beispiel 001-name)");
  if (typeof folge?.titel !== "string" || !folge.titel.trim()) fehler.push("titel fehlt");
  else pruefeGesprochenes(folge.titel, "titel", fehler); // die Tagesansage liest ihn vor
  if (!["entwurf", "freigegeben"].includes(folge?.freigabe)) fehler.push('freigabe muss "entwurf" oder "freigegeben" sein');
  if (!knoten[folge?.start]) fehler.push("start zeigt auf keinen Knoten");

  const kennt = new Set([...bekannt, ...merkbar(folge)]);
  // mitModus: Nur die Bedingung eines Absatzes darf nach dem Gute-Nacht-Modus fragen. Eine Weiche nie: Die Wege
  // einer Folge hängen nicht vom Modus ab.
  const pruefeBedingung = (bed, wo, { mitModus = false } = {}) => {
    const w = woerterIn(bed);
    if (w === null || w.length === 0) { fehler.push(`${wo}: Bedingung hat eine unbekannte Form`); return; }
    for (const wort of w) {
      if (wort === GUTE_NACHT) { if (!mitModus) fehler.push(`${wo}: "${GUTE_NACHT}" gilt nur in der Bedingung eines Absatzes (die Wege hängen nie vom Gute-Nacht-Modus ab)`); }
      else if (!kennt.has(wort)) fehler.push(`${wo}: "${wort}" wird nirgends gemerkt`);
    }
  };
  if (merkbar(folge).has(GUTE_NACHT)) fehler.push(`merkt: "${GUTE_NACHT}" ist kein Wissen, sondern der Gute-Nacht-Modus (nur als Bedingung eines Absatzes)`);

  for (const name of namen) {
    const k = knoten[name];
    const wo = `Knoten ${name}`;
    if (!Array.isArray(k.text) || k.text.length === 0) { fehler.push(`${wo}: text fehlt`); continue; }
    for (const a of k.text) {
      const t = absatzText(a);
      if (typeof t !== "string" || !t.trim()) { fehler.push(`${wo}: leerer Absatz`); continue; }
      if (typeof a !== "string" && a.wenn !== undefined) pruefeBedingung(a.wenn, wo, { mitModus: true });
      // Jede wörtliche Rede braucht eine Figur, damit ein Sprecher oder eine Stimme sie sprechen kann.
      const stimmen = typeof a === "string" ? [] : liste(a.stimmen);
      if (reden(t).length !== stimmen.length) fehler.push(`${wo}: ${reden(t).length} wörtliche Reden, aber ${stimmen.length} Stimmen (je Rede eine Figur in "stimmen")`);
      for (const f of stimmen) if (f === ERZAEHLER || (figuren && !figuren.includes(f))) fehler.push(`${wo}: Figur "${f}" steht nicht in staffel.figuren`);
      if (typeof a !== "string" && a.klang !== undefined && (typeof a.klang !== "string" || (klaenge && !klaenge.includes(a.klang)))) fehler.push(`${wo}: Klang "${a.klang}" steht nicht in staffel.klaenge`);
      if (t.length > MAX_ABSATZ) fehler.push(`${wo}: Absatz länger als ${MAX_ABSATZ} Zeichen`);
      if (/[0-9]/.test(t)) fehler.push(`${wo}: Ziffern im Text (Zahlen ausschreiben, es wird vorgelesen)`);
      const treffer = VERBOTEN.exec(t);
      if (treffer) fehler.push(`${wo}: Wort "${treffer[0]}" passt nicht zum Kanon`);
    }
    if (k.wahl !== undefined || k.takt !== undefined) {
      // Der Absatz direkt vor einer Wahl oder vor der Frage im Takt: der letzte, und davor jeder, der wegen seiner
      // Bedingung der letzte sein kann.
      const vor = k.takt !== undefined ? "dem Takt" : "einer Wahl";
      for (let i = k.text.length - 1; i >= 0; i--) {
        const a = k.text[i];
        if (typeof a !== "string" && istMusik(a.klang)) fehler.push(`${wo}: Musik "${a.klang}" im Absatz direkt vor ${vor}`);
        if (typeof a === "string" || a.wenn === undefined) break;
      }
    }
    if (k.takt !== undefined) for (const teil of ["vorher", "fenster"]) {
      const a = k.takt[teil];
      if (a && typeof a !== "string" && istMusik(a.klang)) fehler.push(`${wo}, takt.${teil}: Musik "${a.klang}" im Takt`);
    }
    if (k.takt !== undefined) pruefeTakt(k, wo, { knoten, figuren, klaenge }, fehler);
    const arten = [k.weiter !== undefined, k.wahl !== undefined, k.weiche !== undefined, k.ende === true].filter(Boolean).length;
    if (arten !== 1) fehler.push(`${wo}: braucht genau eins von weiter, wahl, weiche, ende`);
    if (k.weiter !== undefined && !knoten[k.weiter]) fehler.push(`${wo}: weiter zeigt auf keinen Knoten`);
    if (k.wahl !== undefined) {
      const tasten = Object.keys(k.wahl);
      if (typeof k.frage !== "string" || !k.frage.trim()) fehler.push(`${wo}: frage fehlt`);
      else pruefeGesprochenes(k.frage, `${wo}, frage`, fehler);
      // Die Nachfrage ist freiwillig. Sie wird gesprochen wie die Frage und bleibt kurz.
      if (k.nachfrage !== undefined) {
        if (typeof k.nachfrage !== "string" || !k.nachfrage.trim()) fehler.push(`${wo}: nachfrage ist leer (weglassen, dann kommt die Frage noch einmal)`);
        else {
          pruefeGesprochenes(k.nachfrage, `${wo}, nachfrage`, fehler);
          if (k.nachfrage.length > MAX_NACHFRAGE) fehler.push(`${wo}: Nachfrage länger als ${MAX_NACHFRAGE} Zeichen`);
        }
      }
      if (tasten.length < 2) fehler.push(`${wo}: eine Wahl braucht mindestens zwei Tasten`);
      if (!tasten.includes(k.ohne_wahl)) fehler.push(`${wo}: ohne_wahl fehlt oder nennt keine Taste dieser Wahl (was geschieht, wenn niemand drückt)`);
      for (const t of tasten) {
        if (!TASTEN.includes(t)) fehler.push(`${wo}: unbekannte Taste ${t}`);
        const w = k.wahl[t];
        if (typeof w?.sagt !== "string" || !w.sagt.trim()) fehler.push(`${wo}, Taste ${t}: sagt fehlt`);
        else {
          pruefeGesprochenes(w.sagt, `${wo}, Taste ${t}`, fehler);
          if (w.sagt.length > MAX_ANSAGE) fehler.push(`${wo}, Taste ${t}: Ansage länger als ${MAX_ANSAGE} Zeichen`);
        }
        if (!knoten[w?.ziel]) fehler.push(`${wo}, Taste ${t}: ziel zeigt auf keinen Knoten`);
      }
      // Abwarten: ein eigener Weg mit eigenem Knoten (der danach auch in einen Weg einer Taste münden darf).
      const wa = k.warten;
      if (wa === undefined || typeof wa !== "object") fehler.push(`${wo}: warten fehlt (was geschieht, wenn niemand drückt und Kunibert abwartet)`);
      else {
        if (!knoten[wa.ziel]) fehler.push(`${wo}, warten: ziel zeigt auf keinen Knoten`);
        else if (tasten.some((t) => k.wahl[t]?.ziel === wa.ziel)) fehler.push(`${wo}, warten: braucht einen eigenen Knoten, nicht das Ziel einer Taste`);
        if (wa.gut !== undefined && wa.gut !== true) fehler.push(`${wo}, warten: gut ist true oder fehlt`);
        for (const x of Object.keys(wa)) if (!["ziel", "merkt", "gut"].includes(x)) fehler.push(`${wo}, warten: unbekanntes Feld ${x}`);
      }
    } else {
      if (k.warten !== undefined) fehler.push(`${wo}: warten gibt es nur an einer Wahl`);
      if (k.nachfrage !== undefined) fehler.push(`${wo}: nachfrage gibt es nur an einer Wahl`);
    }
    if (k.weiche !== undefined) {
      if (!Array.isArray(k.weiche) || k.weiche.length < 2) { fehler.push(`${wo}: eine Weiche braucht mindestens zwei Wege`); continue; }
      k.weiche.forEach((w, i) => {
        if (!knoten[w?.ziel]) fehler.push(`${wo}, Weiche ${i + 1}: ziel zeigt auf keinen Knoten`);
        const letzter = i === k.weiche.length - 1;
        if (letzter && w?.wenn !== undefined) fehler.push(`${wo}: der letzte Weg der Weiche hat keine Bedingung (er gilt sonst)`);
        if (!letzter && w?.wenn === undefined) fehler.push(`${wo}, Weiche ${i + 1}: Bedingung fehlt`);
        if (w?.wenn !== undefined) pruefeBedingung(w.wenn, `${wo}, Weiche ${i + 1}`);
      });
    }
    if (k.ende === true) {
      const letzter = k.text[k.text.length - 1];
      if (typeof letzter !== "string" && letzter.wenn !== undefined) fehler.push(`${wo}: der letzte Absatz darf keine Bedingung haben`);
      if (/\?\s*[“"”]?\s*$/.test(absatzText(letzter) ?? "")) fehler.push(`${wo}: das Ende fragt nicht nach (Regel vom 14.11.2026)`);
    }
  }
  if (fehler.length) return fehler;

  // Kein Kreis, alles erreichbar: Dann endet jeder Weg in einem Ende, egal was Kunibert weiß.
  const zustand = new Map(); // 1 = in Arbeit, 2 = fertig
  const besuche = (name, weg) => {
    if (zustand.get(name) === 2) return;
    if (zustand.get(name) === 1) { fehler.push(`Kreis: ${[...weg, name].join(" → ")}`); return; }
    zustand.set(name, 1);
    for (const z of nachfolger(knoten[name])) besuche(z, [...weg, name]);
    zustand.set(name, 2);
  };
  besuche(folge.start, []);
  for (const name of namen) if (!zustand.has(name)) fehler.push(`Knoten ${name} ist nie erreichbar`);
  if (fehler.length) return fehler;
  for (const { knoten: name, wort } of schonGewusst(folge)) fehler.push(`Knoten ${name}: fragt nach "${wort}", das Kunibert hier immer schon weiß (merkt gilt beim Betreten). Erst fragen, dann merken: das Merken in den nächsten Knoten legen`);
  return fehler;
}

/** Ein Absatz von "takt" (vorher, fenster): ohne Bedingung, sonst wie ein Absatz im Text. */
function pruefeTaktAbsatz(a, wo, { figuren, klaenge }, fehler) {
  const t = absatzText(a);
  if (typeof t !== "string" || !t.trim()) { fehler.push(`${wo}: leerer Absatz`); return; }
  if (typeof a !== "string" && a.wenn !== undefined) fehler.push(`${wo}: hier gibt es keine Bedingung (wenn)`);
  const stimmen = typeof a === "string" ? [] : liste(a.stimmen);
  if (reden(t).length !== stimmen.length) fehler.push(`${wo}: ${reden(t).length} wörtliche Reden, aber ${stimmen.length} Stimmen`);
  for (const f of stimmen) if (f === ERZAEHLER || (figuren && !figuren.includes(f))) fehler.push(`${wo}: Figur "${f}" steht nicht in staffel.figuren`);
  if (typeof a !== "string" && a.klang !== undefined && (typeof a.klang !== "string" || (klaenge && !klaenge.includes(a.klang)))) fehler.push(`${wo}: Klang "${a.klang}" steht nicht in staffel.klaenge`);
  if (t.length > MAX_ABSATZ) fehler.push(`${wo}: Absatz länger als ${MAX_ABSATZ} Zeichen`);
  pruefeGesprochenes(t, wo, fehler);
}

function pruefeTakt(k, wo, namen, fehler) {
  const t = k.takt;
  if (k.weiter === undefined || k.wahl !== undefined || k.weiche !== undefined || k.ende === true) fehler.push(`${wo}: takt geht nur mit weiter (wohin es geht, wenn niemand drückt)`);
  if (typeof t?.frage !== "string" || !t.frage.trim()) fehler.push(`${wo}: takt.frage fehlt (der Erzähler sagt, dass jetzt der Moment zählt)`);
  else pruefeGesprochenes(t.frage, `${wo}, takt.frage`, fehler);
  pruefeTaktAbsatz(t?.vorher, `${wo}, takt.vorher`, namen, fehler);
  pruefeTaktAbsatz(t?.fenster, `${wo}, takt.fenster`, namen, fehler);
  for (const z of ["frueh", "ziel"]) if (!namen.knoten[t?.[z]]) fehler.push(`${wo}: takt.${z} zeigt auf keinen Knoten`);
  if (new Set([t?.frueh, t?.ziel, k.weiter]).size !== 3) fehler.push(`${wo}: zu früh, im Takt und abgewartet brauchen drei verschiedene Ziele`);
}

/**
 * Prüft die Staffel: Reihenfolge, jede Folge mit dem Wissen der Tage davor, ein Satz je gemerktem Wort.
 * mitgenommen: die Wörter, die Kunibert aus der Staffel davor wissen kann (mitnehmenVor); sie gelten vom ersten Tag an
 * als bekannt (Staffel 1: keine).
 */
export function pruefeStaffel(staffel, folgen, { mitgenommen = [] } = {}) {
  const fehler = [];
  const nachId = new Map(folgen.map((f) => [f.id, f]));
  for (const f of folgen) if (nachId.get(f.id) !== f) fehler.push(`${f.id}: zwei Dateien mit derselben ID`);
  if (new Set(staffel?.folgen ?? []).size !== (staffel?.folgen ?? []).length) fehler.push("staffel.folgen nennt eine Folge zweimal");
  const bekannt = new Set(mitgenommen);
  for (const id of staffel?.folgen ?? []) {
    const f = nachId.get(id);
    if (!f) { fehler.push(`Staffel nennt ${id}, die Datei fehlt`); continue; }
    const namen = { figuren: Object.keys(staffel.figuren ?? {}), klaenge: Object.keys(staffel.klaenge ?? {}) };
    const eigene = pruefeFolge(f, bekannt, namen);
    for (const e of eigene) fehler.push(`${id}: ${e}`);
    // Höchstens sieben Klänge je Weg, ohne Vorwissen und mit allem Wissen der Tage davor.
    if (!eigene.length) {
      const zuViel = [...wege(f, []), ...wege(f, [...bekannt])].find((w) => w.klaenge.length > MAX_KLAENGE_JE_WEG);
      if (zuViel) fehler.push(`${id}: ${zuViel.klaenge.length} Klänge auf dem Weg ${zuViel.tasten.join(",") || "(ohne Wahl)"}, höchstens ${MAX_KLAENGE_JE_WEG}`);
    }
    for (const w of merkbar(f)) {
      bekannt.add(w);
      if (typeof staffel.wissen?.[w] !== "string" || !staffel.wissen[w].trim()) fehler.push(`${id}: für "${w}" fehlt der Satz in staffel.wissen`);
    }
  }
  for (const f of folgen) if (!(staffel?.folgen ?? []).includes(f.id)) fehler.push(`${f.id} steht nicht in der Staffel`);
  // Beziehungen, die in die nächste Staffel mitgehen (Vorschlag 4 aus docs/Kunibert-Bogen.md): höchstens drei
  // Wörter. Ob eine Folge oder das Gerüst sie merkt, prüft abenteuer/geruest.test.mjs.
  const mit = staffel?.mitnehmen ?? [];
  if (!Array.isArray(mit) || mit.length > MAX_MITNEHMEN || mit.some((w) => typeof w !== "string" || !/^[a-z0-9_]+$/.test(w))) fehler.push(`staffel.mitnehmen: höchstens ${MAX_MITNEHMEN} Wörter`);
  const dabei = staffel?.dabei ?? [];
  if (!Array.isArray(dabei) || dabei.length > MAX_DABEI) fehler.push(`staffel.dabei: eine Liste mit höchstens ${MAX_DABEI} Dingen`);
  else dabei.forEach((d, i) => {
    const wo = `staffel.dabei ${i + 1}`;
    if (typeof d?.text !== "string" || !d.text.trim()) fehler.push(`${wo}: text fehlt`);
    else {
      pruefeGesprochenes(d.text, wo, fehler);
      if (d.text.length > MAX_ANSAGE) fehler.push(`${wo}: länger als ${MAX_ANSAGE} Zeichen`);
      if (reden(d.text).length) fehler.push(`${wo}: keine wörtliche Rede (das sagt der Erzähler)`);
    }
    const w = woerterIn(d?.wenn);
    if (w === null || w.length === 0) fehler.push(`${wo}: wenn fehlt oder hat eine unbekannte Form`);
    else if (w.includes(GUTE_NACHT)) fehler.push(`${wo}: "${GUTE_NACHT}" gilt nur in der Bedingung eines Absatzes`);
  });
  // Rückblick beim Start (Karte Format 6): je Folge wenige Sätze des Erzählers, ohne Ziffern und ohne wörtliche Rede.
  const rb = staffel?.rueckblick ?? {};
  if (typeof rb !== "object" || Array.isArray(rb)) fehler.push("staffel.rueckblick: je Folge eine Liste von Sätzen");
  else for (const [id, saetze] of Object.entries(rb)) {
    const wo = `staffel.rueckblick ${id}`;
    if (!(staffel?.folgen ?? []).includes(id)) fehler.push(`${wo}: keine Folge der Staffel`);
    if (!Array.isArray(saetze) || saetze.length < 1 || saetze.length > MAX_RUECKBLICK) { fehler.push(`${wo}: eine Liste mit 1 bis ${MAX_RUECKBLICK} Sätzen`); continue; }
    saetze.forEach((t, i) => {
      if (typeof t !== "string" || !t.trim()) { fehler.push(`${wo}, Satz ${i + 1}: leer`); return; }
      pruefeGesprochenes(t, `${wo}, Satz ${i + 1}`, fehler);
      if (t.length > MAX_RUECKBLICK_SATZ) fehler.push(`${wo}, Satz ${i + 1}: länger als ${MAX_RUECKBLICK_SATZ} Zeichen`);
      if (reden(t).length) fehler.push(`${wo}, Satz ${i + 1}: keine wörtliche Rede (das sagt der Erzähler)`);
    });
  }
  // Tagesansage (vor „Tag …“ an jedem Tag): ein kurzer Satz des Erzählers, ohne Ziffern und ohne wörtliche Rede.
  if (staffel?.tagesansage !== undefined) {
    const t = typeof staffel.tagesansage === "string" ? staffel.tagesansage.trim() : "";
    if (!t) fehler.push("staffel.tagesansage: ein kurzer Satz oder weglassen");
    else {
      pruefeGesprochenes(t, "staffel.tagesansage", fehler);
      if (t.length > MAX_TAGESANSAGE) fehler.push(`staffel.tagesansage: länger als ${MAX_TAGESANSAGE} Zeichen`);
      if (!/[.,]$/.test(t)) fehler.push("staffel.tagesansage: endet mit Punkt oder Komma");
      if (reden(t).length) fehler.push("staffel.tagesansage: keine wörtliche Rede (das sagt der Erzähler)");
    }
  }
  if (staffel?.wissen && GUTE_NACHT in staffel.wissen) fehler.push(`staffel.wissen: "${GUTE_NACHT}" ist kein Wissen, sondern der Gute-Nacht-Modus`);
  if ([...(staffel?.folgen ?? [])].sort().join() !== (staffel?.folgen ?? []).join()) fehler.push("Die Folgen der Staffel stehen nicht in der Reihenfolge der Tage");
  return fehler;
}

/**
 * Ein Tag im Lauf. "vorher" ist, was Kunibert aus früheren Tagen weiß.
 * lauf.name ist der Knoten, lauf.heute, was er heute gemerkt hat, lauf.tasten der Weg.
 * lauf.guteNacht: Der Tag läuft im Gute-Nacht-Modus (Kunibert entscheidet an jeder Wahl selbst, und Absätze mit der
 * Bedingung "gute_nacht" richten sich danach). Der Modus ist kein Wissen: Er steht nie in lauf.heute und nie im Stand.
 */
export function beginne(folge, vorher = [], { guteNacht = false } = {}) {
  const lauf = { folge, name: folge.start, vorher: new Set(vorher), heute: new Set(), tasten: [], vorgemerkt: null, bestaetigt: false, guteNacht: guteNacht === true };
  for (const m of liste(folge.knoten[folge.start].merkt)) lauf.heute.add(m);
  return lauf;
}

export function wissen(lauf) {
  return new Set([...lauf.vorher, ...lauf.heute]);
}

/** Die Absätze des Knotens, an dem der Lauf steht: für das, was Kunibert weiß, und für den Modus des Laufs. */
export const absaetzeImLauf = (lauf) => absaetze(lauf.folge.knoten[lauf.name], wissen(lauf), lauf);
/** Wie absaetzeImLauf, mit Klang und Teilen. */
export const absaetzeMitTonImLauf = (lauf) => absaetzeMitTon(lauf.folge.knoten[lauf.name], wissen(lauf), lauf);

/**
 * Ein Schritt. Rückgabe: der neue Knoten, null am Ende, undefined, wenn die Taste hier nicht gilt.
 * Bei einer Wahl ohne Taste (niemand drückt, ohneWahl gesetzt) wartet Kunibert ab (WARTEN), außer eine Taste ist
 * vorgemerkt (dann nimmt er diese, ohneDruck); im Gute-Nacht-Modus
 * (guteNacht, sonst der Modus des Laufs) entscheidet er selbst ("ohne_wahl"). Die Taste WARTEN nimmt den Weg des
 * Abwartens direkt. Eine Weiche fragt nie nach dem Modus: Der Weg hängt nur am Wissen.
 */
export function schritt(lauf, taste, { ohneWahl = false, guteNacht = lauf.guteNacht === true } = {}) {
  const k = lauf.folge.knoten[lauf.name];
  let ziel;
  if (k.ende) return null;
  if (k.takt !== undefined) {
    // Bei einem Takt: TAKT.frueh oder TAKT.ziel, sonst (auch ohne Taste) abgewartet.
    const ausgang = taste === TAKT.frueh || taste === TAKT.ziel ? taste : TAKT.weiter;
    lauf.tasten.push(ausgang);
    ziel = taktZiel(k, ausgang);
  } else if (k.weiter !== undefined) ziel = k.weiter;
  else if (k.weiche !== undefined) ziel = k.weiche.find((w) => w.wenn === undefined || gilt(w.wenn, wissen(lauf))).ziel;
  else {
    const gedrueckt = taste === undefined && ohneWahl ? ohneDruck(k, { guteNacht, vorgemerkt: lauf.vorgemerkt }) : taste;
    const w = gedrueckt === WARTEN ? k.warten : k.wahl[gedrueckt];
    if (!w) return undefined;
    for (const m of liste(w.merkt)) lauf.heute.add(m);
    lauf.tasten.push(gedrueckt);
    ziel = w.ziel;
  }
  lauf.name = ziel;
  lauf.vorgemerkt = null;
  for (const m of liste(lauf.folge.knoten[ziel].merkt)) lauf.heute.add(m);
  return ziel;
}

/**
 * Ein Tastendruck am Gerät (Idee des Betreibers, 29.11.2026, 12:44): Der erste Druck sagt nur an,
 * was die Taste hier bedeutet. Erst der zweite Druck auf dieselbe Taste entscheidet.
 * Eine andere Taste sagt stattdessen ihre Bedeutung an. Rückgabe:
 * { art: "ansage", taste, sagt, zweimal } · { art: "entschieden", taste, ziel } · { art: "nichts" }
 * zweimal (seit 14.12.2026, Karte Format 8): Nach der Ansage kommt ZWEITER_DRUCK_SATZ (ton.mjs), solange an diesem Tag
 * noch keine Wahl mit dem zweiten Druck bestätigt wurde (lauf.bestaetigt). Wie kb_abt_taste.
 */
export function druecke(lauf, taste) {
  const wahl = lauf.folge.knoten[lauf.name].wahl;
  if (!wahl || !wahl[taste]) return { art: "nichts" };
  if (lauf.vorgemerkt !== taste) {
    lauf.vorgemerkt = taste;
    return { art: "ansage", taste, sagt: wahl[taste].sagt, zweimal: !lauf.bestaetigt };
  }
  lauf.bestaetigt = true;
  return { art: "entschieden", taste, ziel: schritt(lauf, taste) };
}

/**
 * „Noch einmal“ (kurzer Druck auf die Erzähltaste, während eine Wahl ansteht): Der letzte Absatz, den dieser
 * Knoten erzählt hat, kommt noch einmal, danach die Frage (nie die Nachfrage). Rückgabe: dieser Absatz wie in absaetzeMitTon, oder null,
 * wenn der Knoten keinen erzählt hat (dann nur die Frage); undefined, wenn gerade keine Wahl ansteht.
 * Der erste Druck auf eine Wahltaste sagt danach wieder nur an (lauf.vorgemerkt ist leer).
 */
export function nochmal(lauf) {
  const k = lauf.folge.knoten[lauf.name];
  if (!k.wahl) return undefined;
  lauf.vorgemerkt = null;
  return absaetzeMitTon(k, wissen(lauf), lauf).at(-1) ?? null;
}

/**
 * „Was Kunibert dabeihat“ (langer Druck auf die Erzähltaste, während eine Wahl ansteht): die Dinge aus
 * staffel.dabei, deren Bedingung gilt, in der Reihenfolge der Staffel. Nur Dinge, nie Wissen: Eine Liste dessen,
 * was Kunibert weiß, wäre ein Knopf für Lösungen. Vorher kommt DABEI_ANFANG (ton.mjs), danach die Frage.
 * Wörter, die keine Folge der Staffel merkt, gibt es auf der Karte nicht: Solche Dinge fallen weg.
 * undefined, wenn gerade keine Wahl ansteht.
 */
export function dabei(lauf, staffel, { mitgenommen = [] } = {}) {
  const k = lauf.folge.knoten[lauf.name];
  if (!k.wahl) return undefined;
  lauf.vorgemerkt = null;
  const w = wissen(lauf);
  return dabeiAufKarte(staffel, mitgenommen).filter((d) => gilt(d.wenn, w)).map((d) => d.text);
}

/**
 * Die Dinge aus staffel.dabei, die auf die Karte kommen: nur solche, deren Wörter alle in staffel.wissen stehen oder
 * aus der Staffel davor mitkommen können (mitgenommen, mitnehmenVor).
 */
export function dabeiAufKarte(staffel, mitgenommen = []) {
  const bekannt = new Set([...Object.keys(staffel?.wissen ?? {}), ...mitgenommen]);
  return (staffel?.dabei ?? []).filter((d) => (woerterIn(d.wenn) ?? []).every((x) => bekannt.has(x)));
}

/**
 * Alle Wege durch eine geprüfte Folge: je Weg die Tasten, die Wörter, was Kunibert am Abend neu weiß, und die
 * Klänge in der Reihenfolge des Weges (klaenge).
 * Gerechnet ohne Gute Nacht: Absätze, die nur bei Gute Nacht kommen, zählen hier nicht mit.
 */
export function wege(folge, vorher = []) {
  const ergebnis = [];
  // Derselbe Knoten liegt auf vielen Wegen. Wörter und Klänge zählt er darum nur einmal je Auswahl seiner Absätze
  // (welche Absätze erzählt werden, hängt am Wissen). Vorher kostete jeder Start von spielen.mjs über eine Sekunde.
  const gezaehlt = new Map();
  const zaehle = (name, alt) => {
    const text = folge.knoten[name].text;
    const weiss = text.some((a) => a?.wenn !== undefined) ? wissen(alt) : undefined;
    const dran = text.flatMap((a, i) => (erzaehlt(a, weiss, {}) ? [i] : []));
    const schluessel = `${name}:${dran.join()}`;
    if (!gezaehlt.has(schluessel)) {
      const gewaehlt = dran.map((i) => text[i]);
      gezaehlt.set(schluessel, {
        woerter: gewaehlt.map(absatzText).join(" ").split(/\s+/).length,
        klaenge: gewaehlt.map((a) => (typeof a === "string" ? undefined : a.klang)).filter(Boolean),
      });
    }
    return gezaehlt.get(schluessel);
  };
  const lauf = (alt, woerter, klaenge) => {
    const k = folge.knoten[alt.name];
    const knoten = zaehle(alt.name, alt);
    const hier = woerter + knoten.woerter;
    const klaengeHier = [...klaenge, ...knoten.klaenge];
    if (k.ende) { ergebnis.push({ tasten: alt.tasten, woerter: hier, heute: [...alt.heute].sort(), klaenge: klaengeHier }); return; }
    for (const t of k.wahl ? [...Object.keys(k.wahl), ...(k.warten ? [WARTEN] : [])] : k.takt ? Object.values(TAKT) : [undefined]) {
      const neu = { ...alt, heute: new Set(alt.heute), tasten: [...alt.tasten] };
      // Im Takt kommt "vorher" immer, "fenster" nur, wenn niemand zu früh gedrückt hat.
      const taktKlaenge = k.takt ? [k.takt.vorher, ...(t === TAKT.frueh ? [] : [k.takt.fenster])].map((a) => (a && typeof a !== "string" ? a.klang : undefined)).filter(Boolean) : [];
      schritt(neu, t);
      lauf(neu, hier, [...klaengeHier, ...taktKlaenge]);
    }
  };
  lauf(beginne(folge, vorher), 0, []);
  return ergebnis;
}

/**
 * Spielt die ganze Staffel "laeufe" Mal mit zufälligen Tasten durch (immer dieselben: feste Saat) und merkt sich je Tag
 * den kürzesten und den längsten Weg und die meisten Klänge. wege() rechnet je Tag nur ganz ohne und mit allem Vorwissen;
 * beides kommt im Spiel oft gar nicht vor, und manches dazwischen ist kürzer oder länger (Staffel 1, Tag 7: der
 * kürzeste gespielte Weg hat unter 950 Wörter, gerechnet waren es 1113). Alle Stände durchzurechnen dauert zu lange (allein bis Tag 5 über 67.000).
 * Rückgabe: Map(Folge → { min, max, klaenge, tasten und vorher: der Weg mit den meisten Klängen und was Kunibert an dem Morgen schon wusste }).
 */
export function erspielt(staffel, folgen, { mitgenommen = [], laeufe = 2000, saat = 1 } = {}) {
  let z = saat >>> 0;
  const wuerfel = (n) => { z = (Math.imul(z, 1664525) + 1013904223) >>> 0; return Math.floor((z / 2 ** 32) * n); };
  const nachId = new Map(folgen.map((f) => [f.id, f]));
  const tage = (staffel?.folgen ?? []).map((id) => nachId.get(id)).filter(Boolean);
  const aus = new Map(tage.map((f) => [f.id, { min: Infinity, max: 0, klaenge: 0, tasten: [], vorher: [] }]));
  for (let i = 0; i < laeufe; i++) {
    const weiss = new Set(mitgenommen.filter(() => wuerfel(2) === 1));
    for (const f of tage) {
      const vorher = [...weiss]; // was Kunibert an diesem Morgen schon weiß
      const lauf = beginne(f, weiss);
      let woerter = 0, klaenge = 0;
      for (;;) {
        const k = f.knoten[lauf.name];
        for (const a of absaetzeMitTonImLauf(lauf)) { woerter += a.text.split(/\s+/).length; if (a.klang) klaenge++; }
        if (k.ende) break;
        const wahl = k.wahl ? [...Object.keys(k.wahl), ...(k.warten ? [WARTEN] : [])] : k.takt ? Object.values(TAKT) : [undefined];
        const t = wahl[wuerfel(wahl.length)];
        if (k.takt) for (const a of [k.takt.vorher, ...(t === TAKT.frueh ? [] : [k.takt.fenster])]) if (typeof a !== "string" && a?.klang) klaenge++;
        schritt(lauf, t);
      }
      const e = aus.get(f.id);
      e.min = Math.min(e.min, woerter);
      e.max = Math.max(e.max, woerter);
      if (klaenge > e.klaenge) { e.klaenge = klaenge; e.tasten = [...lauf.tasten]; e.vorher = vorher; }
      for (const w of lauf.heute) weiss.add(w);
    }
  }
  return aus;
}

// --- Am Anfang eines Tages (Karte Format 6, seit 07.12.2026) ---

/**
 * KI-Hinweis (Art. 50 KI-Verordnung, Versprechen Satz 8; abenteuer/ki-hinweis.mjs): welcher der beiden Sätze zu einem
 * Tag gehört (der erste Tag der Staffel den langen, jeder andere den kurzen). Beide stehen als feste Sätze auf der Karte
 * (Format 6), das Gerät spricht sie aber nicht (Wort des Betreibers, 07.12.2026, 17:44: „der KI hinweis soll weg. es
 * lähmt die erzähler athmosphäre“). Hinweis für Erwachsene: KUNIBERT/KI-HINWEIS.TXT, Packung, Anleitung.
 */
export const kiHinweis = (staffel, folgeId) => ((staffel?.folgen ?? [])[0] === folgeId ? KI_HINWEIS_TAG_1 : KI_HINWEIS_JEDER_TAG);

const ZAHLWORTE = ["eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf", "dreizehn", "vierzehn", "fünfzehn", "sechzehn", "siebzehn", "achtzehn", "neunzehn", "zwanzig", "einundzwanzig", "zweiundzwanzig", "dreiundzwanzig", "vierundzwanzig", "fünfundzwanzig", "sechsundzwanzig", "siebenundzwanzig", "achtundzwanzig", "neunundzwanzig", "dreißig", "einunddreißig", "zweiunddreißig"];

/** So lang darf staffel.tagesansage höchstens sein (ein kurzer Satz vor „Tag …“). */
export const MAX_TAGESANSAGE = 60;

/**
 * Die Tagesansage: Was der Erzähler am Anfang jedes neuen Tages sagt, zur Orientierung (Wort des Betreibers,
 * 12.12.2026, 16:55), und ebenso, wenn ein alter Tag zum Noch-einmal-Hören gewählt ist (Laterne im Bereitschaftszustand):
 * „Es ist Herbst im Tal. Tag zwei: Was im Berg glüht.“ Vorne staffel.tagesansage (die Jahreszeit, je Staffel fest;
 * fehlt sie, beginnt der Satz mit „Tag“), dann die Nummer in Worten (es wird vorgelesen) und der Titel der Folge.
 * null, wenn die Folge keinen Titel hat oder nicht in der Staffel steht.
 */
export function titelSatz(staffel, folge) {
  const i = (staffel?.folgen ?? []).indexOf(folge.id);
  const titel = String(folge.titel ?? "").trim();
  if (i < 0 || i >= ZAHLWORTE.length || !titel) return null; // dann hat die Folge auf der Karte keinen Titel (KEIN)
  const zahl = ZAHLWORTE[i];
  const vorne = typeof staffel?.tagesansage === "string" && staffel.tagesansage.trim() ? `${staffel.tagesansage.trim()} ` : "";
  return `${vorne}Tag ${zahl}: ${titel}${/[.?!]$/.test(titel) ? "" : "."}`;
}

/** Der Rückblick einer Folge (staffel.rueckblick): wenige Sätze, was an diesem Tag geschah. Leer, wenn es keinen gibt. */
export const rueckblick = (staffel, folgeId) => [...(staffel?.rueckblick?.[folgeId] ?? [])];

/**
 * Der zuletzt gespielte Tag (Kennung) oder null. Der Rückblick beim Start (Schild halten) erzählt von diesem Tag.
 * Dieselbe Regel wie kb_abt_zuletzt_gespielt: der späteste gespielte Tag der Staffel.
 */
export function zuletztGespielt(staffel, stand) {
  const tage = stand?.tage ?? {};
  return [...(staffel?.folgen ?? [])].reverse().find((id) => id in tage) ?? null;
}

// --- Stand: was das Gerät sich über Tage merkt. Nur die Geschichte, nie etwas über das Kind. ---

export function leererStand() {
  return { tage: {} };
}

/** Was Kunibert am Morgen einer Folge weiß: alles aus den Tagen davor. */
export function wissenVor(stand, folgeId) {
  const w = new Set();
  for (const [id, woerter] of Object.entries(stand?.tage ?? {})) if (id < folgeId) for (const x of woerter) w.add(x);
  return w;
}

/**
 * Ein Tag ist zu Ende: Sein Wissen ersetzt, was dieser Tag früher gebracht hat. Spätere Tage verfallen. Hat Kunibert am
 * letzten Tag einer Staffel nicht gewonnen, kommt dieser Tag wieder, und er weiß noch, was er dort gelernt hat (seit
 * 24.12.2026, Karte Format 12): mit { versuch, behalten } (letzterVersuch, behaltenWoerter) kommen diese Wörter zum Tag
 * davor. So weiß er sie am Morgen jedes Versuchs, und wer den Tag nach dem Sieg noch einmal hört, beginnt mit demselben
 * Wissen wie am Morgen des Siegs. Wie kb_abt_tag_beenden.
 */
export function tagBeenden(stand, lauf, { versuch = null, behalten = [] } = {}) {
  const tage = {};
  for (const [id, woerter] of Object.entries(stand?.tage ?? {})) if (id < lauf.folge.id) tage[id] = woerter;
  const davor = Object.keys(tage).sort().at(-1);
  const gewonnen = [...Object.values(tage), [...lauf.heute]].some((woerter) => woerter.includes(SIEG));
  if (lauf.folge.id === versuch && davor !== undefined && !gewonnen) {
    tage[davor] = [...new Set([...tage[davor], ...[...lauf.heute].filter((x) => behalten.includes(x))])].sort();
  }
  tage[lauf.folge.id] = [...lauf.heute].sort();
  return { tage };
}

/**
 * Der letzte Versuch einer Staffel (Kennung) oder null: ihr letzter Tag, wenn alle ihre Tage da sind ("geplant":
 * tageGeplant) und er den Sieg bringen kann. Gewinnt Kunibert dort nicht, kommt dieser Tag wieder, bis er gewinnt.
 * Erst dann beginnt die nächste Staffel (docs/Kunibert-Bogen.md, „Reihenfolge“). Fehlt der letzte Tag noch, gibt es
 * keinen letzten Versuch: Nach einer Umkehr wartet dann der Tag, der noch kommt.
 */
export function letzterVersuch(staffel, folgen, geplant = 0) {
  const ids = staffel?.folgen ?? [];
  const letzte = folgen.find((f) => f.id === ids.at(-1));
  return letzte && ids.length >= geplant && merkbar(letzte).has(SIEG) ? letzte.id : null;
}

/**
 * Was Kunibert behält, wenn der letzte Tag einer Staffel wiederkommt: die Wörter, die dieser Tag bringt und die auch ein
 * Tag davor bringen kann (gelernt oder bekommen: wie das Eis trägt, die Nägel an den Stiefeln). Wörter, die nur dieser
 * Tag kennt (in Staffel 2 zum Beispiel "spaet2"), gelten nur heute und verfallen. Der Sieg gehört nicht dazu.
 */
export function behaltenWoerter(folgen, versuch) {
  const letzte = folgen.find((f) => f.id === versuch);
  if (!letzte) return [];
  const davor = new Set(folgen.filter((f) => f.id < versuch).flatMap((f) => [...merkbar(f)]));
  return [...merkbar(letzte)].filter((w) => w !== SIEG && davor.has(w)).sort();
}

/**
 * Die nächste Folge, die noch nicht gespielt ist, oder null, wenn alle gespielt sind. Mit versuch (letzterVersuch):
 * Hat kein Tag dieser Staffel den Sieg gebracht, ist dieser Tag wieder der nächste (kb_abt_naechste_folge).
 */
export function naechsteFolge(staffel, stand, { versuch = null } = {}) {
  const tage = stand?.tage ?? {};
  const offen = staffel.folgen.find((id) => !(id in tage));
  if (offen !== undefined) return offen;
  return versuch !== null && !staffel.folgen.some((id) => tage[id].includes(SIEG)) ? versuch : null;
}

// --- Über Staffeln (seit 11.12.2026, Punkt N1205-1300-a, Teil 3) ---
// Am Morgen von Tag 1 der Staffel n (n ≥ 2) weiß Kunibert aus den Staffeln davor nur die Wörter aus mitnehmen der
// Staffel n−1, die er bis zu ihrem Ende gewonnen hat. Eine Regel für alle Staffeln: Wissen am Start von Staffel n =
// Wissen am Ende von Staffel n−1 geschnitten mit mitnehmen von Staffel n−1. So wandert ein Wort (zum Beispiel "pferd")
// über mehrere Staffeln weiter, wenn jede es wieder in mitnehmen nennt. Staffel 1 beginnt ohne Wissen.

/**
 * Wie die Datei mit dem Stand einer Staffel heißt (spielen.mjs): stand.json für Staffel 1, stand-<n>.json sonst.
 * Bücher (eigene Spielstände, seit 14.12.2026; am Gerät STAND.TXT, STAND2.TXT, STAND3.TXT): Buch 1 hat diese Namen,
 * Buch 2 und 3 hängen "-buch<b>" an (stand-buch2.json, stand-3-buch2.json).
 */
export const standName = (nummer, buch = 1) => `${nummer === 1 ? "stand" : `stand-${nummer}`}${buch === 1 ? "" : `-buch${buch}`}.json`;

/** Was Kunibert am Ende einer Staffel weiß: was er in sie mitgebracht hat und alles, was ihre Tage gemerkt haben. */
export function wissenNach(stand, mitgebracht = []) {
  const w = new Set(mitgebracht);
  for (const woerter of Object.values(stand?.tage ?? {})) for (const x of woerter) w.add(x);
  return w;
}

/** Was davon in die nächste Staffel mitgeht: nur die Wörter aus staffel.mitnehmen, die er gewonnen hat (sortiert). */
export function mitnehmenAus(staffel, wissenAmEnde) {
  const w = new Set(wissenAmEnde);
  return [...new Set(staffel?.mitnehmen ?? [])].filter((x) => w.has(x)).sort();
}

/** Die Wörter, die Kunibert am Morgen der Staffel "nummer" aus der davor wissen kann: mitnehmen der Staffel n−1. */
export function mitnehmenVor(nummer, wurzel = HIER) {
  if (nummer <= 1) return [];
  const datei = staffelOrte(nummer - 1, wurzel).staffel;
  return existsSync(datei) ? [...new Set(ladeStaffel(datei).mitnehmen ?? [])].sort() : [];
}

/**
 * Was Kunibert am Morgen von Tag 1 der Staffel "nummer" weiß, aus den Ständen der Staffeln davor (Staffel für
 * Staffel: was er mitbrachte, dazu ihre Tage, geschnitten mit ihrem mitnehmen). staffelVon(k) und standVon(k) geben
 * Staffel k und ihren Stand (fehlt er: nichts gespielt). Sortiert.
 */
export function startwissen(nummer, { staffelVon, standVon }) {
  let w = [];
  for (let k = 1; k < nummer; k++) w = mitnehmenAus(staffelVon(k), wissenNach(standVon(k), w));
  return w;
}

/** startwissen aus den Dateien in "wurzel": staffel-<k>.json und die Stände (standName) daneben, alle aus demselben Buch. */
export function startwissenAusDateien(nummer, wurzel = HIER, buch = 1) {
  const json = (datei, sonst) => (existsSync(datei) ? liesJson(datei) : sonst);
  return startwissen(nummer, {
    staffelVon: (k) => json(staffelOrte(k, wurzel).staffel, {}),
    standVon: (k) => json(join(wurzel, standName(k, buch)), leererStand()),
  });
}

/** Bei mehreren Kindern entscheidet reihum, wer das Schwert, den Schild oder die Laterne trägt. */
export function werIstDran(nummerDerWahl) {
  return TASTEN[nummerDerWahl % TASTEN.length];
}
