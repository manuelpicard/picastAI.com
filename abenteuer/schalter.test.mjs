import test from "node:test";
import assert from "node:assert/strict";
import { ganzeZahl, leseSchalter, SchalterFehler, verschluckt } from "./schalter.mjs";

const wie = { mitWert: ["tag", "staffel"], ohneWert: ["liste", "mit-entwuerfen"], umgebung: {}, skript: "abenteuer/x.mjs" };

test("leseSchalter: „--tag 1“ und „--tag=1“ sind dasselbe, argv kommt in einheitlicher Form zurück", () => {
  for (const argv of [["--tag", "1", "--liste"], ["--tag=1", "--liste"]]) {
    const s = leseSchalter(argv, wie);
    assert.deepEqual([s.werte, [...s.an], s.frei, s.argv], [{ tag: "1" }, ["tag", "liste"], [], ["--tag", "1", "--liste"]]);
  }
  assert.deepEqual(leseSchalter([], wie), { werte: {}, an: new Set(), frei: [], argv: [] });
});

test("leseSchalter: Unbekanntes, Doppeltes, fehlende Werte und freie Wörter sind ein Fehler, nie still „alles“", () => {
  for (const [argv, muster] of [
    [["--list"], /--list gibt es nicht/], [["--Tag", "1"], /--Tag gibt es nicht/], [["--"], /gibt es nicht/],
    [["--tag"], /--tag fehlt der Wert/], [["--tag="], /--tag fehlt der Wert/], [["--tag", "--liste"], /--tag fehlt der Wert/],
    [["--liste=ja"], /--liste hat keinen Wert/], [["--tag", "1", "--tag=2"], /zweimal/], [["1"], /nichts anfangen/],
  ]) assert.throws(() => leseSchalter(argv, wie), (e) => e instanceof SchalterFehler && muster.test(e.message), argv.join(" "));
  assert.deepEqual(leseSchalter(["a", "b"], { ...wie, frei: 2 }).frei, ["a", "b"]);
  assert.throws(() => leseSchalter(["a", "b"], { ...wie, frei: 1 }), /„b“/);
});

test("Von npm verschluckte Schalter fallen auf (npm run … --tag 1 ohne „--“ davor)", () => {
  // So kommt es mit npm 10.9.9 an, ausprobiert am 22.12.2026: „--tag 1 --mit-entwuerfen“ ohne „--“ davor.
  const umgebung = { npm_config_tag: "1", npm_config_mit_entwuerfen: "true", npm_config_loglevel: "silent" };
  assert.deepEqual(verschluckt(["tag", "liste", "mit-entwuerfen"], umgebung), ["tag", "mit-entwuerfen"]);
  assert.throws(() => leseSchalter([], { ...wie, umgebung }), (e) => e instanceof SchalterFehler && /--tag und --mit-entwuerfen/.test(e.message) && /node abenteuer\/x\.mjs --tag <…> --mit-entwuerfen/.test(e.message));
  assert.deepEqual(verschluckt(["tag"], { npm_config_loglevel: "silent" }), []);
});

test("ganzeZahl nimmt nur ganze Zahlen in den Grenzen", () => {
  assert.equal(ganzeZahl(undefined, "tag"), undefined);
  assert.equal(ganzeZahl("7", "tag"), 7);
  for (const x of ["0", "-1", "1.5", "1e3", "eins", " 1", "8"]) assert.throws(() => ganzeZahl(x, "tag", { max: 7 }), /von 1 bis 7/, x);
});
