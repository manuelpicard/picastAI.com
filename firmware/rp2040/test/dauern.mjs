#!/usr/bin/env node
// Prüfstand (firmware/rp2040/test/pruefstand.c): wie lang jedes Tonstück und jeder Klang der Karte ungefähr ist.
// Der Prüfstand braucht keine echten Tondateien, nur ihre Länge: Er erzeugt sie selbst, damit Bedenkzeit, Nachfrage
// und Ausschalten so liegen wie am Gerät.
//
// Aufruf:  node firmware/rp2040/test/dauern.mjs <inhalt.json der Karte> > <Tonlängen>
// Ausgabe: je Zeile "T <Nummer> <Sekunden>" oder "K <Nummer> <Sekunden>"; für das Stück mit dem Abendlied zusätzlich
// "A <Nummer> <Sekunden>": so lange, bis die Stimme fertig ist und nur noch Musik spielt. Dazu Marken für feste Sätze
// des Geräts, damit der Prüfstand mitzählt, was das Kind hört: "M <Nummer> buch|titel|menue|zweiter|hinweis|keinneu".
// Für den Spielstand: je Tag der Karte "F <Nummer ab 0> <Kennung>", je Staffel "S <Zahl der Tage> <0 oder 1>" (1: Der
// letzte Tag kommt wieder, bis Kunibert gewinnt).
//
// Die Länge der Stimme ist geschätzt, nach den echten Aufnahmen der Karte vom 11.12.2026 (Tag 1 bis 4, 1466 Stücke,
// künstliche Stimme): Sekunden = a + b · Zeichen + c · Satzenden + d · Kommas und Striche. Mittlerer Fehler je
// Stück rund 6 %. Klänge: Längen derselben Karte; die Denkpause aus abenteuer/denkpause.mjs.
// Gemischte Klänge (abenteuer/mischen.mjs) stecken im Tonstück: "unter" fängt 1,2 s vor der Stimme an, "ausklang"
// (Abendlied) 1,5 s vorher und spielt danach zu Ende.
import { readFileSync } from "node:fs";
import { alleFolgen, ladeFolge, ladeStaffel, staffelOrte, titelSatz } from "../../../abenteuer/folge.mjs";
import { BUCH_SAETZE, KEIN_NEUER_TAG_SATZ, MENUE_HINWEIS_SATZ, MENUE_SATZ, ZWEITER_DRUCK_SATZ } from "../../../abenteuer/ton.mjs";

const ERZAEHLER = [-0.28, 0.0562, 0.7025, 0.3049];
const FIGUREN = [-0.089, 0.0581, 0.565, 0.268];
export const KLANG_SEKUNDEN = {
  pferd: 3.59, kutsche: 7.12, topf: 6.12, bruellen: 7.8, wind: 3.6, steinchen: 2.28, fluegel: 2.24, knistern: 3.73,
  zischen: 2.6, hammer: 2.63, abendlied: 15.43, bach: 5.12, morgenlied: 5.74, aufbruch: 10.47, berg_kalt: 23.98,
  hahn: 2.24, denkpause: 4.5,
  // Staffel 2 und 3: noch nicht erzeugt, darum die geplanten Längen (abenteuer/klang-ki.json, seit 23.12.2026).
  dohle: 2, wolfsheulen: 8, pfoten: 5, eis: 5, tropfen: 5, schellen: 6, schwung: 4, amboss: 12,
  regen: 5, schnuppern: 4, schluerfen: 8, fauchen: 3,
};

export function stimmeSekunden(stimme, text) {
  const [a, b, c, d] = stimme === "erzaehler" ? ERZAEHLER : FIGUREN;
  const zeichen = [...text].length;
  const saetze = (text.match(/[.!?]/g) ?? []).length;
  const kommas = (text.match(/[,;:–-]/g) ?? []).length;
  return Math.max(0.6, a + b * zeichen + c * saetze + d * kommas);
}

export function klangSekunden(name) {
  return KLANG_SEKUNDEN[String(name ?? "").split(".")[0]] ?? 3;
}

export function stueckSekunden(s) {
  const stimme = stimmeSekunden(s.stimme, s.text);
  if (!s.klang || !s.mischung) return stimme;
  const k = klangSekunden(s.klang);
  if (s.mischung === "ausklang") return Math.max(1.5 + stimme, k);
  return Math.max(Math.min(1.2, 0.7 * k) + stimme, k);
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) {
  const datei = process.argv[2];
  if (!datei) {
    console.error("Aufruf: node firmware/rp2040/test/dauern.mjs <inhalt.json> > <Tonlängen>");
    process.exit(2);
  }
  const inhalt = JSON.parse(readFileSync(datei, "utf8"));
  const zeilen = [];
  for (const s of inhalt.stuecke) {
    zeilen.push(`T ${s.nummer} ${stueckSekunden(s).toFixed(3)}`);
    if (s.mischung === "ausklang") zeilen.push(`A ${s.nummer} ${(1.5 + stimmeSekunden(s.stimme, s.text)).toFixed(3)}`);
  }
  for (const k of inhalt.klaenge ?? []) zeilen.push(`K ${k.nummer} ${klangSekunden(k.name).toFixed(3)}`);
  inhalt.folgen.forEach((f, i) => zeilen.push(`F ${i} ${f.id}`));
  for (const s of inhalt.staffeln) zeilen.push(`S ${s.tage} ${s.versuch === null ? 0 : 1}`);
  const marken = new Map([[MENUE_SATZ, "menue"], [ZWEITER_DRUCK_SATZ, "zweiter"], [MENUE_HINWEIS_SATZ, "hinweis"], [KEIN_NEUER_TAG_SATZ, "keinneu"]]);
  for (const b of BUCH_SAETZE) marken.set(b, "buch");
  for (const { nummer } of inhalt.staffeln) {
    const orte = staffelOrte(nummer);
    const staffel = ladeStaffel(orte.staffel);
    for (const datei of alleFolgen(orte.folgen)) {
      const t = titelSatz(staffel, ladeFolge(datei));
      if (t) marken.set(t, "titel");
    }
  }
  for (const s of inhalt.stuecke) {
    if (marken.has(s.text)) zeilen.push(`M ${s.nummer} ${marken.get(s.text)}`);
  }
  process.stdout.write(zeilen.join("\n") + "\n");
}
