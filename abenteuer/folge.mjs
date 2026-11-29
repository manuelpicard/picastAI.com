// Abenteuer-Folgen (Richtung C, Stufe 1): laden, prüfen, durchlaufen.
// Eine Folge ist ein Baum ohne Kreise aus Knoten. Jeder Knoten erzählt ein Stück und endet
// mit genau einem von: "weiter" (nächster Knoten), "wahl" (Tasten) oder "ende".
// Läuft ohne Netz und ohne Sprachmodell. Format und Regeln: abenteuer/README.md.

import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const TASTEN = ["schwert", "schild", "laterne"];
export const FOLGEN_ORDNER = join(dirname(fileURLToPath(import.meta.url)), "folgen");

// Wörter, die laut docs/Kunibert-Kanon.md (Spannung und Sicherheit) in keiner Folge stehen.
const VERBOTEN = /(?<![\p{L}])(blut\p{L}*|tot|tote\p{L}*|töte\p{L}*|getötet|sterb\p{L}*|starb\p{L}*|stirbt|leiche\p{L}*)(?![\p{L}])/iu;
const MAX_ABSATZ = 600;

export function ladeFolge(datei) {
  return JSON.parse(readFileSync(datei, "utf8"));
}

export function alleFolgen(ordner = FOLGEN_ORDNER) {
  return readdirSync(ordner).filter((n) => n.endsWith(".json")).sort().map((n) => join(ordner, n));
}

function absatzText(absatz) {
  return typeof absatz === "string" ? absatz : absatz?.text;
}

/** Die Absätze eines Knotens für einen Stand (Menge gemerkter Dinge). */
export function absaetze(knoten, gemerkt = new Set()) {
  return knoten.text
    .filter((a) => typeof a === "string" || gemerkt.has(a.wenn))
    .map(absatzText);
}

/** Prüft eine Folge. Gibt eine Liste von Fehlern zurück (leer = in Ordnung). */
export function pruefeFolge(folge) {
  const fehler = [];
  const knoten = folge?.knoten ?? {};
  const namen = Object.keys(knoten);
  if (typeof folge?.id !== "string" || !/^[0-9]{3}-[a-z0-9-]+$/.test(folge.id)) fehler.push("id fehlt oder hat die falsche Form (zum Beispiel 001-name)");
  if (typeof folge?.titel !== "string" || !folge.titel.trim()) fehler.push("titel fehlt");
  if (!["entwurf", "freigegeben"].includes(folge?.freigabe)) fehler.push('freigabe muss "entwurf" oder "freigegeben" sein');
  if (!knoten[folge?.start]) fehler.push("start zeigt auf keinen Knoten");

  const gesetzt = new Set();
  for (const k of Object.values(knoten)) for (const w of Object.values(k.wahl ?? {})) if (w.merkt) gesetzt.add(w.merkt);

  for (const name of namen) {
    const k = knoten[name];
    const wo = `Knoten ${name}`;
    if (!Array.isArray(k.text) || k.text.length === 0) { fehler.push(`${wo}: text fehlt`); continue; }
    for (const a of k.text) {
      const t = absatzText(a);
      if (typeof t !== "string" || !t.trim()) { fehler.push(`${wo}: leerer Absatz`); continue; }
      if (typeof a !== "string" && !gesetzt.has(a.wenn)) fehler.push(`${wo}: "wenn": "${a.wenn}" wird nirgends gemerkt`);
      if (t.length > MAX_ABSATZ) fehler.push(`${wo}: Absatz länger als ${MAX_ABSATZ} Zeichen`);
      if (/[0-9]/.test(t)) fehler.push(`${wo}: Ziffern im Text (Zahlen ausschreiben, es wird vorgelesen)`);
      const treffer = VERBOTEN.exec(t);
      if (treffer) fehler.push(`${wo}: Wort "${treffer[0]}" passt nicht zum Kanon`);
    }
    const arten = [k.weiter !== undefined, k.wahl !== undefined, k.ende === true].filter(Boolean).length;
    if (arten !== 1) fehler.push(`${wo}: braucht genau eins von weiter, wahl, ende`);
    if (k.weiter !== undefined && !knoten[k.weiter]) fehler.push(`${wo}: weiter zeigt auf keinen Knoten`);
    if (k.wahl !== undefined) {
      const tasten = Object.keys(k.wahl);
      if (typeof k.frage !== "string" || !k.frage.trim()) fehler.push(`${wo}: frage fehlt`);
      if (tasten.length < 2) fehler.push(`${wo}: eine Wahl braucht mindestens zwei Tasten`);
      for (const t of tasten) {
        if (!TASTEN.includes(t)) fehler.push(`${wo}: unbekannte Taste ${t}`);
        const w = k.wahl[t];
        if (typeof w?.sagt !== "string" || !w.sagt.trim()) fehler.push(`${wo}, Taste ${t}: sagt fehlt`);
        if (!knoten[w?.ziel]) fehler.push(`${wo}, Taste ${t}: ziel zeigt auf keinen Knoten`);
      }
    }
    if (k.ende === true) {
      const letzter = absatzText(k.text[k.text.length - 1]) ?? "";
      if (typeof k.text[k.text.length - 1] !== "string") fehler.push(`${wo}: der letzte Absatz darf keine Bedingung haben`);
      if (/\?\s*[“"”]?\s*$/.test(letzter)) fehler.push(`${wo}: das Ende fragt nicht nach (Regel vom 14.11.2026)`);
    }
  }
  if (fehler.length) return fehler;

  // Kein Kreis, alles erreichbar: Dann endet jeder Weg in einem Ende.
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
  return fehler;
}

function nachfolger(k) {
  if (k.weiter !== undefined) return [k.weiter];
  if (k.wahl !== undefined) return Object.values(k.wahl).map((w) => w.ziel);
  return [];
}

/** Ein Schritt: vom Knoten mit einer Taste (oder ohne, bei "weiter") zum nächsten Knoten. */
export function schritt(folge, name, taste, gemerkt = new Set()) {
  const k = folge.knoten[name];
  if (k.ende) return null;
  if (k.weiter !== undefined) return k.weiter;
  const w = k.wahl[taste];
  if (!w) return undefined; // Taste gilt hier nicht: noch einmal fragen
  if (w.merkt) gemerkt.add(w.merkt);
  return w.ziel;
}

/** Alle Wege durch eine geprüfte Folge: je Weg die Tasten und die Zahl der Wörter. */
export function wege(folge) {
  const ergebnis = [];
  const lauf = (name, tasten, gemerkt, woerter) => {
    const k = folge.knoten[name];
    const hier = woerter + absaetze(k, gemerkt).join(" ").split(/\s+/).length;
    if (k.ende) { ergebnis.push({ tasten, woerter: hier }); return; }
    if (k.weiter !== undefined) { lauf(k.weiter, tasten, gemerkt, hier); return; }
    for (const [t, w] of Object.entries(k.wahl)) {
      const neu = new Set(gemerkt);
      if (w.merkt) neu.add(w.merkt);
      lauf(w.ziel, [...tasten, t], neu, hier);
    }
  };
  lauf(folge.start, [], new Set(), 0);
  return ergebnis;
}

/** Bei mehreren Kindern entscheidet reihum, wer das Schwert, das Schild oder die Laterne trägt. */
export function werIstDran(nummerDerWahl) {
  return TASTEN[nummerDerWahl % TASTEN.length];
}
