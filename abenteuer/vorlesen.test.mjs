// Tests für vorlesen.mjs: Der ausgegebene Weg ist derselbe, den folge.mjs geht.
import { test } from "node:test";
import assert from "node:assert/strict";
import { alleFolgen, ladeFolge, ladeStaffel, wege } from "./folge.mjs";
import { vorlese } from "./vorlesen.mjs";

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
