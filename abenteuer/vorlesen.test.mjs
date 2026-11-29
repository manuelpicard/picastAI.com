// Tests für vorlesen.mjs: Der ausgegebene Weg ist derselbe, den folge.mjs geht.
import { test } from "node:test";
import assert from "node:assert/strict";
import { alleFolgen, ladeFolge, ladeStaffel, wege } from "./folge.mjs";
import { vorlese, ausgabe } from "./vorlesen.mjs";
import { KUNIBERT_ENTSCHEIDET } from "./ton.mjs";

const staffel = ladeStaffel();
const folgen = alleFolgen().map(ladeFolge);

test("vorlesen: jeder Weg jeder Folge hat dieselben Wörter und dasselbe Wissen wie in wege()", () => {
  const bekannt = [];
  for (const folge of folgen) {
    for (const vorher of [[], bekannt]) {
      for (const w of wege(folge, vorher)) {
        const weg = vorlese(folge, w.tasten, vorher);
        assert.deepEqual(weg.tasten, w.tasten, folge.id);
        assert.equal(weg.woerter, w.woerter, `${folge.id} ${w.tasten.join(",")}`);
        assert.deepEqual(weg.heute, w.heute, `${folge.id} ${w.tasten.join(",")}`);
      }
    }
    for (const id of Object.keys(staffel.wissen)) if (!bekannt.includes(id)) bekannt.push(id);
  }
});

test("vorlesen: niemand drückt nimmt ohne_wahl, und eine fremde Taste ist ein Fehler", () => {
  const folge = folgen[0];
  const still = vorlese(folge, []);
  assert.ok(still.zeilen.some((z) => z.startsWith("→ Niemand drückt.")));
  assert.ok(still.tasten.length > 0);
  assert.deepEqual(vorlese(folge, ["-", "-", "-", "-", "-"]).tasten, still.tasten);
  assert.throws(() => vorlese(folge, ["hammer"]), /gilt hier nicht/);
});

test("vorlesen: --nur-gehoert zeigt nur die Ansage der gedrückten Taste", () => {
  const folge = folgen[0];
  const tasten = wege(folge, [])[0].tasten;
  const alle = vorlese(folge, tasten).zeilen.filter((z) => /^ {2}(Schwert|Schild|Laterne): /.test(z)).length;
  const gehoert = vorlese(folge, tasten, [], { nurGehoert: true }).zeilen.filter((z) => /^ {2}(Schwert|Schild|Laterne): /.test(z)).length;
  assert.equal(gehoert, tasten.length);
  assert.ok(alle > gehoert);
});

test("vorlesen: --nur-gehoert verrät nichts, was ein Hörer nicht hört", () => {
  // Die Hörprobe fragt: Was weiß Kunibert jetzt? Stünde das in der Ausgabe, wäre die Probe wertlos.
  const kennwoerter = Object.keys(staffel.wissen);
  folgen.forEach((folge, i) => {
    for (const vorher of [[], kennwoerter.slice(0, 3)]) {
      for (const tasten of [[], wege(folge, vorher)[0].tasten]) {
        const text = ausgabe(i + 1, folge, tasten, vorher, { nurGehoert: true });
        const zeilen = text.split("\n");
        assert.equal(zeilen[0], `Tag ${i + 1}: ${folge.titel}`, "Kopfzeile: nur der Titel");
        // Nur nach den Angaben des Werkzeugs suchen, nicht nach Wörtern, die auch in einer Geschichte stehen können.
        assert.ok(!text.includes("am Abend neu gemerkt") && !text.includes("Wörter erzählt"), "keine Schlusszeile");
        assert.ok(!zeilen.at(-1).startsWith("("), "der Text endet mit dem letzten Absatz der Geschichte");
        assert.ok(!zeilen.some((z) => z.startsWith("→") && /\((Schwert|Schild|Laterne)\)/.test(z)), "welche Taste ohne Druck gilt, hört niemand");
        if (!tasten.length) assert.ok(text.includes(KUNIBERT_ENTSCHEIDET), "drückt niemand, sagt der Erzähler seinen festen Satz");
        // Ohne den Schalter bleibt alles wie bisher: Lektorat und Übersicht brauchen diese Angaben.
        const voll = ausgabe(i + 1, folge, tasten, vorher);
        assert.match(voll, /am Abend neu gemerkt: /);
        assert.match(voll.split("\n")[0], new RegExp(`\\(${folge.freigabe}\\)`));
      }
    }
  });
});
