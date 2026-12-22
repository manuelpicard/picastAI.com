#!/usr/bin/env node
// Macht aus den Druckvorlagen (SVG) fertige PDF-Dateien und Bilder: die Karte in A3 und in A4, die beiden Blätter in A4.
// Braucht das npm-Paket playwright mit Chromium. Es ist absichtlich keine Abhängigkeit des Repos: Die SVG-Dateien lassen
// sich auch ohne dieses Skript in jedem Browser öffnen und drucken.
// Aufruf im Repo-Ordner:  node abenteuer/druck/pdf.mjs [--ziel <Ordner>]      (Vorgabe: abenteuer/druck/aus/)
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HIER = dirname(fileURLToPath(import.meta.url));

/** Was entsteht: Quelle, Name ohne Endung, Papier in mm. */
export const AUSGABEN = [
  { quelle: "karte.svg", name: "kuniberts-karte-A3", breite: 420, hoehe: 297, bild: true },
  { quelle: "karte.svg", name: "kuniberts-karte-A4", breite: 297, hoehe: 210 },
  { quelle: "rollenkarten.svg", name: "rollenkarten-A4", breite: 210, hoehe: 297, bild: true },
  { quelle: "merkzettel.svg", name: "merkzettel-A4", breite: 210, hoehe: 297, bild: true },
];

/** Eine Seite, die genau ein Blatt Papier groß ist und die Zeichnung ganz zeigt (Seitenverhältnis bleibt). */
export function seite(svg, { breite, hoehe }) {
  const bild = svg.replace(/^<\?xml[^>]*\?>\s*/, "").replace(/<svg ([^>]*?)width="[^"]*" height="[^"]*"/, '<svg $1width="100%" height="100%"');
  return `<!DOCTYPE html><html lang="de"><meta charset="utf-8"><title>Druckvorlage</title><style>@page{size:${breite}mm ${hoehe}mm;margin:0}html,body{margin:0;background:#fff}div{width:${breite}mm;height:${hoehe}mm;overflow:hidden}svg{display:block}</style><div>${bild}</div></html>`;
}

async function haupt() {
  const i = process.argv.indexOf("--ziel"), ziel = i >= 0 ? process.argv[i + 1] : join(HIER, "aus");
  if (!ziel) { console.error("Nach --ziel fehlt der Ordner."); process.exit(1); }
  let playwright;
  try { playwright = createRequire(import.meta.url)("playwright"); } catch {
    console.error("Playwright fehlt, darum entstehen keine PDF-Dateien. Die Vorlagen lassen sich trotzdem drucken: die SVG-Datei im Browser öffnen und drucken (abenteuer/druck/README.md).");
    process.exit(1);
  }
  mkdirSync(ziel, { recursive: true });
  const browser = await playwright.chromium.launch();
  try {
    for (const a of AUSGABEN) {
      const px = (mm) => Math.round(mm / 25.4 * 96);
      const s = await browser.newPage({ viewport: { width: px(a.breite), height: px(a.hoehe) }, deviceScaleFactor: 2 });
      await s.setContent(seite(readFileSync(join(HIER, a.quelle), "utf8"), a));
      await s.pdf({ path: join(ziel, `${a.name}.pdf`), width: `${a.breite}mm`, height: `${a.hoehe}mm`, printBackground: true, pageRanges: "1" });
      if (a.bild) await s.screenshot({ path: join(ziel, `${a.name}.png`) });
      await s.close();
      console.log(`${a.name}: PDF${a.bild ? " und PNG" : ""} → ${ziel}`);
    }
  } finally { await browser.close(); }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await haupt();
