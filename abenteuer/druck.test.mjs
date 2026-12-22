// Prüft die Druckvorlagen in abenteuer/druck/: Papiergröße, nichts von außen, die Texte und die Regeln (nichts verraten,
// keine Belohnung, nichts versprechen, was das Gerät nicht tut) und dass die Dateien aus dem Skript stammen.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { AUSGABEN, seite } from "./druck/pdf.mjs";
import { ABC, Stift, wortBreite } from "./druck/stift.mjs";
import { BLAETTER } from "./druck/zeichne.mjs";

const ORDNER = join(dirname(fileURLToPath(import.meta.url)), "druck");
const PAPIER = { "karte.svg": [420, 297], "rollenkarten.svg": [210, 297], "merkzettel.svg": [210, 297] };
const lies = (name) => readFileSync(join(ORDNER, name), "utf8");
/** Alles, was jemand auf dem Blatt lesen kann, dazu Titel und Beschreibung. */
const texte = (svg) => [...svg.matchAll(/<(text|title|desc)\b[^>]*>([^<]*)</g)].map((m) => m[2]);
const ZAHL = /-?\d+(?:\.\d+)?/g;

test("Jedes Blatt hat die Größe seines Papiers und kommt ohne etwas von außen aus", () => {
  assert.deepEqual(Object.keys(BLAETTER).sort(), Object.keys(PAPIER).sort());
  for (const [name, [b, h]] of Object.entries(PAPIER)) {
    const svg = lies(name), kopf = svg.match(/<svg[^>]*>/)[0];
    assert.match(kopf, new RegExp(`width="${b}mm" height="${h}mm" viewBox="0 0 ${b} ${h}"`), name);
    assert.doesNotMatch(svg.replace('xmlns="http://www.w3.org/2000/svg"', ""), /https?:|href|<script|<image|<style|@import|url\(|<foreignObject|\son\w+=/i, `${name}: nichts von außen, nichts Ausführbares`);
    assert.doesNotMatch(svg, /NaN|undefined|Infinity|\r/, name);
    // Schwarz auf Weiß: Farbe bringt das Kind mit.
    assert.deepEqual([...new Set([...svg.matchAll(/(?:fill|stroke)="([^"]*)"/g)].map((m) => m[1]))].sort(), ["#000", "#fff", "none"], name);
  }
});

test("Nichts ragt über das Papier hinaus, und außen bleibt ein Rand für den Drucker", () => {
  for (const [name, [b, h]] of Object.entries(PAPIER)) {
    for (const [, d] of lies(name).matchAll(/ d="([^"]*)"/g)) {
      const z = d.match(ZAHL).map(Number);
      for (let i = 0; i + 1 < z.length; i += 2) assert.ok(z[i] >= 5 && z[i] <= b - 5 && z[i + 1] >= 5 && z[i + 1] <= h - 5, `${name}: Punkt ${z[i]}, ${z[i + 1]} liegt im Druckerrand`);
    }
  }
});

test("Die Dateien stammen aus dem Skript: neu gezeichnet kommt dasselbe heraus", () => {
  for (const [name, zeichne] of Object.entries(BLAETTER)) {
    const alt = lies(name), neu = zeichne();
    assert.equal(neu.replace(ZAHL, "#"), alt.replace(ZAHL, "#"), `${name}: node abenteuer/druck/zeichne.mjs laufen lassen`);
    // Die letzte Stelle darf abweichen, falls ein anderer Rechner anders rundet.
    const a = alt.match(ZAHL), n = neu.match(ZAHL);
    a.forEach((v, i) => assert.ok(Math.abs(v - n[i]) <= 0.021, `${name}: Zahl ${i} ist ${v}, neu ${n[i]}`));
  }
});

test("Die Karte: Platz für den eigenen Namen, drei leere Bänder und sieben Tage", () => {
  const t = texte(lies("karte.svg"));
  assert.ok(t.includes("Diese Karte gehört:"));
  assert.ok(t.some((z) => /leeren Bänder sind für Namen/.test(z)));
  for (let k = 1; k <= 7; k++) assert.ok(t.includes(`Tag ${k}`), `Tag ${k}`);
  const skript = readFileSync(join(ORDNER, "zeichne.mjs"), "utf8").match(/^function karte\(\)[\s\S]*?^}/m)[0];
  assert.equal([...skript.matchAll(/^ {2}band\(s, /gm)].length, 4, "Titel und drei leere Bänder");
});

test("Die Rollenkarten: je Taste eine Karte mit der Farbe ihres Lichts, und der Satz, dass das Gerät die Kinder nicht zählt", () => {
  const t = texte(lies("rollenkarten.svg"));
  for (const farbe of ["rot", "blau", "gelb"]) assert.equal(t.filter((z) => z === `Die Taste leuchtet ${farbe}. Male die Karte so an.`).length, 1, farbe);
  assert.ok(t.some((z) => /Das Gerät weiß nicht, wie viele ihr seid\./.test(z)));
  assert.ok(t.some((z) => /darf jede Taste drücken/.test(z)), "Eine Rolle sperrt keine Taste");
  assert.ok(t.some((z) => /zu zweit\?.*mehr als drei\?/.test(z)), "Die Regel geht nicht nur mit drei Kindern auf");
});

test("Kein Blatt verrät etwas aus der Geschichte, legt Offenes fest oder lockt mit Belohnungen", () => {
  // Was erst im Lauf der Staffel vorkommt oder ein Hinweis zur Lösung ist (docs/Abenteuer-Staffel-1-Geruest.md).
  const verraten = /Kiefer|Kreide|Köhler|Meiler|Schmied|Dohle|Spalt|Riss|Glut|Schuppe|Fläschchen|Seil|Höhle|Hexe|Drache/i;
  const belohnung = /Punkte|\bSterne?\b|Sieg|gewonnen|gewinn|geschafft|Urkunde|Sammel|sammle|Belohnung|Bonus|Level|abhaken/i;
  const freund = /dein (bester )?Freund|vermisst|wartet auf dich/i, gewalt = /kämpf|zuschlag|schlag|töte|besieg/i;
  const festgelegt = /Norden|Süden|Osten|Westen|Kilometer|Maßstab|Königreich/i;
  for (const name of Object.keys(BLAETTER)) for (const z of texte(lies(name))) for (const [was, regel] of Object.entries({ verraten, belohnung, freund, gewalt, festgelegt })) assert.doesNotMatch(z, regel, `${name} (${was}): ${z}`);
});

test("Das gezeichnete Alphabet: Jedes Zeichen hat eine Breite, ein fehlender Buchstabe fällt auf", () => {
  for (const [z, g] of Object.entries(ABC)) assert.ok(g.breite > 0 && Array.isArray(g.striche), z);
  assert.equal(wortBreite("Karte"), [..."Karte"].reduce((s, z) => s + ABC[z].breite, 0));
  assert.throws(() => new Stift(1).buchstaben(0, 0, "Xaver"), /Buchstabe „X“ fehlt/);
});

test("Das PDF: Jede Ausgabe passt zu ihrer Vorlage, und die Zeichnung füllt das Blatt im gleichen Seitenverhältnis", () => {
  for (const a of AUSGABEN) {
    const [b, h] = PAPIER[a.quelle];
    assert.ok(Math.abs(a.breite / a.hoehe - b / h) < 0.002, `${a.name}: Seitenverhältnis`);
    const html = seite(lies(a.quelle), a);
    assert.match(html, new RegExp(`@page\\{size:${a.breite}mm ${a.hoehe}mm`));
    assert.match(html, new RegExp(`<svg [^>]*width="100%" height="100%" viewBox="0 0 ${b} ${h}"`));
    assert.doesNotMatch(html, /<\?xml/);
  }
});
