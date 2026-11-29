import test from "node:test";
import assert from "node:assert/strict";
import { alleFolgen, ladeFolge, pruefeFolge, wege, schritt, absaetze, werIstDran, TASTEN } from "./folge.mjs";

const kopie = (o) => JSON.parse(JSON.stringify(o));
const erste = () => ladeFolge(alleFolgen()[0]);

test("jede Folge im Ordner besteht die Prüfung", () => {
  const dateien = alleFolgen();
  assert.ok(dateien.length >= 1);
  for (const d of dateien) assert.deepEqual(pruefeFolge(ladeFolge(d)), [], d);
});

test("jeder Weg endet, und jede Wahl bietet alle drei Tasten", () => {
  const folge = erste();
  const alle = wege(folge);
  assert.equal(alle.length, 27);
  for (const w of alle) assert.equal(w.tasten.length, 3);
  for (const k of Object.values(folge.knoten)) if (k.wahl) assert.deepEqual(Object.keys(k.wahl).sort(), [...TASTEN].sort());
});

test("gemerkte Dinge ändern den Abend, sonst nichts", () => {
  const folge = erste();
  const gemerkt = new Set();
  let name = folge.start;
  for (const taste of [undefined, "schild", undefined, "schwert", undefined, "laterne", undefined]) name = schritt(folge, name, taste, gemerkt);
  assert.equal(name, "abend");
  assert.deepEqual([...gemerkt].sort(), ["flasche", "pferd", "rauch"]);
  const abend = absaetze(folge.knoten.abend, gemerkt).join(" ");
  assert.match(abend, /wieherte/);
  assert.match(abend, /Fläschchen/);
  assert.doesNotMatch(abend, /Kreidekreuz/);
  assert.match(abend, /schlief Ritter Kunibert ein\.$/);
  assert.equal(schritt(folge, "abend", "schwert", gemerkt), null);
});

test("eine Taste, die hier nicht gilt, führt nirgends hin", () => {
  assert.equal(schritt(erste(), "bruecke", "hupe"), undefined);
});

test("die Prüfung findet kaputte Folgen", () => {
  const faelle = [
    ["Kreis", (f) => { f.knoten.berg_laterne.weiter = "morgen"; }, /Kreis/],
    ["totes Ziel", (f) => { f.knoten.bruecke.wahl.schild.ziel = "nirgends"; }, /ziel zeigt auf keinen Knoten/],
    ["nie erreichbar", (f) => { f.knoten.insel = { text: ["Eine Insel."], ende: true }; }, /nie erreichbar/],
    ["Ende mit Frage", (f) => { f.knoten.abend.text.push("Und was passiert wohl morgen?"); }, /fragt nicht nach/],
    ["Wort gegen den Kanon", (f) => { f.knoten.berg.text.push("Überall war Blut."); }, /passt nicht zum Kanon/],
    ["Ziffern", (f) => { f.knoten.berg.text.push("Er zählte bis 12."); }, /Ziffern/],
    ["Bedingung ohne Quelle", (f) => { f.knoten.abend.text.unshift({ wenn: "krone", text: "Die Krone glänzte." }); }, /wird nirgends gemerkt/],
    ["nur eine Taste", (f) => { delete f.knoten.wald.wahl.schild; delete f.knoten.wald.wahl.laterne; }, /mindestens zwei Tasten/],
    ["weiter und ende", (f) => { f.knoten.abend.weiter = "morgen"; }, /genau eins von/],
    ["Freigabe", (f) => { f.freigabe = "fertig"; }, /freigabe/],
  ];
  for (const [name, kaputt, muster] of faelle) {
    const f = kopie(erste());
    kaputt(f);
    assert.match(pruefeFolge(f).join("\n"), muster, name);
  }
});

test("harmlose Wörter mit 'tot' in der Mitte schlagen nicht an", () => {
  const f = kopie(erste());
  f.knoten.berg.text.push("Der Kutscher aß ein Brot mit Butter und sprach von seinem Motto.");
  assert.deepEqual(pruefeFolge(f), []);
});

test("bei mehreren Kindern geht die Wahl reihum", () => {
  assert.deepEqual([0, 1, 2, 3].map(werIstDran), ["schwert", "schild", "laterne", "schwert"]);
});
