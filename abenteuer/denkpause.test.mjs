// Tests für den selbst erzeugten Klang „denkpause“ (abenteuer/denkpause.mjs): Format fürs Gerät, immer gleich,
// drei Töne mit Pausen dazwischen, leiser als Sprache und Geräusche, spielt allein vor der Auflösung.
import { test } from "node:test";
import assert from "node:assert/strict";
import { erzeugeDenkpause, DENKPAUSE_DAUER, DENKPAUSE_TOENE, DENKPAUSE_MAX_SPITZE } from "./denkpause.mjs";
import { passtZumGeraet } from "./karte.mjs";
import { sprachPegel } from "./aufnehmen.mjs";
import { ZIEL_RATE } from "./ton.mjs";
import { mischungVon } from "./mischen.mjs";

const pause = erzeugeDenkpause();
const werte = Float64Array.from({ length: (pause.length - 44) / 2 }, (_, i) => pause.readInt16LE(44 + 2 * i) / 32768);

test("Denkpause: genau das Format, das das Gerät spielt, und jedes Mal gleich", () => {
  assert.ok(passtZumGeraet(pause));
  assert.ok(erzeugeDenkpause().equals(pause));
  assert.ok(Math.abs(werte.length / ZIEL_RATE - DENKPAUSE_DAUER) < 0.01);
});

test("Denkpause: drei Töne, dazwischen wird es leise (wie drei Atemzüge)", () => {
  const lautAb = (t) => { const a = Math.round(t * ZIEL_RATE); let m = 0; for (let i = a; i < a + ZIEL_RATE * 0.1; i++) m = Math.max(m, Math.abs(werte[i])); return m; };
  for (const ton of DENKPAUSE_TOENE) assert.ok(lautAb(ton.ab) > 0.05, `Ton bei ${ton.ab} s hörbar`);
  for (let k = 0; k < DENKPAUSE_TOENE.length - 1; k++) {
    const kurzVor = DENKPAUSE_TOENE[k + 1].ab - 0.12;
    assert.ok(lautAb(kurzVor) < lautAb(DENKPAUSE_TOENE[k].ab) / 4, "vor dem nächsten Ton ist der vorige fast verklungen");
  }
  assert.ok(Math.abs(werte.at(-1)) < 0.001, "endet still");
});

test("Denkpause: leiser als die Sprache, Spitze begrenzt", () => {
  let spitze = 0; for (const v of werte) spitze = Math.max(spitze, Math.abs(v));
  assert.ok(spitze <= DENKPAUSE_MAX_SPITZE + 1e-3);
  assert.ok(sprachPegel(pause).db < -18, `Pegel ${sprachPegel(pause).db}`);
});

test("Denkpause: spielt allein vor dem Absatz, nie unter der Stimme", () => {
  assert.equal(mischungVon("denkpause"), "allein");
});
