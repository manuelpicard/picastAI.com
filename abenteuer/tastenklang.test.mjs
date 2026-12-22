// Tests für die Tastenklänge (abenteuer/tastenklang.mjs): Format fürs Gerät, immer gleich, kurz, leiser als die Sprache,
// nichts Schrilles, und die drei Tasten lassen sich blind unterscheiden (Schild tief, Laterne hoch und rein, Schwert rau).
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { alleTastenklaenge, erzeugeTastenklang, hoerprobe, messe, tastenklangName, werteVon, LATERNE_HZ, SCHILD_HZ, SCHWERT_HZ, TASTENKLANG_ARTEN, TASTENKLANG_MAX_SEKUNDEN, TASTENKLANG_MAX_SPITZE, TASTENKLANG_PEGEL_DB, TASTENKLANG_TASTEN, TASTENKLANG_TEXT } from "./tastenklang.mjs";
import { passtZumGeraet } from "./karte.mjs";
import { KLANG_MAX_STUECK_DB, ZIEL_SPRACHE_DB, lautestesStueck, sprachPegel } from "./aufnehmen.mjs";
import { klangWahl, ZIEL_RATE } from "./ton.mjs";
import { TASTEN } from "./folge.mjs";

const alle = alleTastenklaenge();
const von = (taste, art) => alle.find((k) => k.taste === taste && k.art === art);
const mass = new Map(alle.map((k) => [k.name, messe(k.wav)]));

test("Tastenklang: sechs Klänge, je Wahltaste einer für den ersten und einer für den zweiten Druck", () => {
  assert.deepEqual(TASTENKLANG_TASTEN, TASTEN, "dieselben Tasten in derselben Reihenfolge wie in folge.mjs");
  assert.equal(alle.length, 6);
  assert.deepEqual(alle.map((k) => k.name), ["taste_schwert", "taste_schwert_wahl", "taste_schild", "taste_schild_wahl", "taste_laterne", "taste_laterne_wahl"]);
  for (const k of alle) {
    assert.match(k.name, /^[a-z0-9_]+$/, "so findet klangWahl die Datei");
    assert.ok(TASTENKLANG_TEXT[k.taste][k.art].length > 10, "jeder Klang ist in einem Satz beschrieben");
  }
  assert.throws(() => erzeugeTastenklang("erzaehl"), /gibt es nicht/);
  assert.throws(() => erzeugeTastenklang("schwert", "dreimal"), /gibt es nicht/);
});

test("Tastenklang: genau das Format, das das Gerät spielt, und jedes Mal gleich", () => {
  for (const k of alle) {
    assert.ok(passtZumGeraet(k.wav), k.name);
    assert.ok(erzeugeTastenklang(k.taste, k.art).equals(k.wav), `${k.name}: zwei Läufe ergeben dieselbe Datei`);
  }
});

test("Tastenklang: kurz. Die Geschichte wartet, solange ein Klang spielt", () => {
  for (const k of alle) {
    const s = mass.get(k.name).sekunden;
    assert.ok(s <= TASTENKLANG_MAX_SEKUNDEN[k.art] + 1e-9, `${k.name}: ${s} s`);
    assert.ok(s >= 0.2, `${k.name}: lang genug, um ihn zu erkennen`);
  }
  for (const taste of TASTENKLANG_TASTEN) {
    assert.ok(mass.get(tastenklangName(taste, "wahl")).sekunden > mass.get(tastenklangName(taste, "druck")).sekunden, `${taste}: Der zweite Druck klingt länger als der erste`);
  }
});

test("Tastenklang: nichts erschreckt. Leiser als die Sprache, kein lautes Stück, weicher Anfang, stilles Ende", () => {
  assert.ok(TASTENKLANG_PEGEL_DB < ZIEL_SPRACHE_DB);
  for (const k of alle) {
    const m = mass.get(k.name), x = werteVon(k.wav);
    assert.ok(m.spitze <= TASTENKLANG_MAX_SPITZE + 1e-3, `${k.name}: Spitze ${m.spitze}`);
    assert.ok(sprachPegel(k.wav).db < ZIEL_SPRACHE_DB, `${k.name}: leiser als die Sprache`);
    assert.ok(lautestesStueck(k.wav).db <= KLANG_MAX_STUECK_DB, `${k.name}: kein 30-ms-Stück lauter als die laute Sprache`);
    assert.ok(Math.abs(lautestesStueck(k.wav).db - TASTENKLANG_PEGEL_DB) < 0.5, `${k.name}: alle sechs gleich laut eingestellt`);
    // Kein Knacken: Die ersten 2 ms bleiben weit unter der Spitze, das Ende ist still.
    let anfang = 0;
    for (let i = 0; i < ZIEL_RATE * 0.002; i++) anfang = Math.max(anfang, Math.abs(x[i]));
    assert.ok(anfang < 0.4 * m.spitze, `${k.name}: beginnt weich (${anfang} von ${m.spitze})`);
    assert.ok(Math.abs(x[0]) < 0.002 && Math.abs(x.at(-1)) < 0.002, `${k.name}: beginnt und endet still`);
  }
});

test("Tastenklang: nichts Schrilles und nichts, das der kleine Lautsprecher nicht kann", () => {
  for (const k of alle) {
    const m = mass.get(k.name);
    assert.ok(m.ueber6k < 0.05, `${k.name}: über 6 kHz ${(100 * m.ueber6k).toFixed(1)} % der Energie`);
    assert.ok(m.unter300 < 0.2, `${k.name}: unter 300 Hz ${(100 * m.unter300).toFixed(1)} % der Energie`);
  }
});

test("Tastenklang: Die drei Tasten lassen sich blind unterscheiden", () => {
  const m = (taste, art) => mass.get(tastenklangName(taste, art));
  for (const art of TASTENKLANG_ARTEN) {
    // Schild: tief und hölzern, weit unter den beiden anderen.
    assert.ok(m("schild", art).schwerpunktHz < 800, `Schild (${art}) tief: ${m("schild", art).schwerpunktHz}`);
    assert.ok(m("schwert", art).schwerpunktHz > 2 * m("schild", art).schwerpunktHz);
    assert.ok(m("laterne", art).schwerpunktHz > 2 * m("schild", art).schwerpunktHz);
    // Laterne: rein wie Glas. Schwert: rau, mit Schaben und vielen Teiltönen, die nicht zueinander passen.
    assert.ok(m("laterne", art).rein > 0.9, `Laterne (${art}) rein: ${m("laterne", art).rein}`);
    assert.ok(m("schwert", art).rein < 0.8, `Schwert (${art}) rau: ${m("schwert", art).rein}`);
    assert.ok(m("laterne", art).rein - m("schwert", art).rein > 0.15);
  }
  // Die Grundtöne liegen weit auseinander, und kein Teilton des Schwerts sitzt auf dem Ton der Laterne.
  assert.ok(Math.max(...SCHILD_HZ) < SCHWERT_HZ / 2 && SCHWERT_HZ < Math.min(...LATERNE_HZ) / 1.8);
  for (const faktor of [1, 1.72, 2.756, 3.78, 4.83]) for (const hz of LATERNE_HZ) assert.ok(Math.abs(SCHWERT_HZ * faktor - hz) > 150, `Teilton ${SCHWERT_HZ * faktor} Hz zu nah an ${hz} Hz`);
});

test("Tastenklang: Der zweite Druck gehört hörbar zur selben Taste", () => {
  for (const taste of TASTENKLANG_TASTEN) {
    const a = mass.get(tastenklangName(taste, "druck")).schwerpunktHz, b = mass.get(tastenklangName(taste, "wahl")).schwerpunktHz;
    assert.ok(Math.abs(a - b) / a < 0.3, `${taste}: Schwerpunkt ${Math.round(a)} Hz und ${Math.round(b)} Hz`);
  }
  // Schild: zwei Schläge, dazwischen wird es fast still.
  const x = werteVon(von("schild", "wahl").wav);
  const laut = (t0, t1) => { let s = 0; for (let i = Math.round(t0 * ZIEL_RATE); i < Math.round(t1 * ZIEL_RATE); i++) s = Math.max(s, Math.abs(x[i])); return s; };
  assert.ok(laut(0.13, 0.165) < 0.25 * laut(0, 0.03), "nach dem ersten Schlag wird es leise");
  assert.ok(laut(0.17, 0.21) > 3 * laut(0.13, 0.165), "dann kommt der zweite Schlag");
  // Laterne: Der zweite Ton liegt höher als der erste.
  assert.ok(LATERNE_HZ[1] > LATERNE_HZ[0]);
});

test("Tastenklang: Der Befehl schreibt die sechs Dateien, und klangWahl findet sie", () => {
  const ordner = mkdtempSync(join(tmpdir(), "kb-tastenklang-"));
  const lauf = spawnSync(process.execPath, [fileURLToPath(new URL("./tastenklang.mjs", import.meta.url)), "--ziel", ordner, "--probe", join(ordner, "probe", "tastenklang-probe.wav")], { encoding: "utf8" });
  assert.equal(lauf.status, 0, lauf.stderr);
  assert.deepEqual(readdirSync(ordner).filter((d) => d.endsWith(".wav")).sort(), alle.map((k) => `${k.name}.wav`).sort());
  const waehle = klangWahl({ ordner });
  for (const k of alle) {
    assert.equal(waehle(k.name), join(ordner, `${k.name}.wav`));
    assert.ok(readFileSync(join(ordner, `${k.name}.wav`)).equals(k.wav), `${k.name}: Der Befehl schreibt dieselbe Datei`);
  }
  assert.match(lauf.stdout, /Sechs Tastenklänge/);
  assert.ok(passtZumGeraet(readFileSync(join(ordner, "probe", "tastenklang-probe.wav"))));
});

test("Tastenklang: Die Hörprobe enthält alle sechs und ist nur zum Anhören lauter", () => {
  const probe = hoerprobe();
  assert.ok(passtZumGeraet(probe));
  const laenge = alle.reduce((s, k) => s + mass.get(k.name).sekunden + 0.8, 0.8);
  assert.ok(Math.abs((probe.length - 44) / 2 / ZIEL_RATE - laenge) < 0.01);
  assert.ok(sprachPegel(probe).spitze <= 0.9);
  assert.ok(lautestesStueck(probe).db > TASTENKLANG_PEGEL_DB, "lauter als die Dateien fürs Gerät");
});

test("Tastenklang: Die Probe-Seite kennt alle sechs Klänge und spielt sie nur bei einem Druck", () => {
  const seite = readFileSync(new URL("./probe-vorlage.html", import.meta.url), "utf8");
  for (const k of alle) assert.match(seite, new RegExp(`^ {2}${k.name}: \\(c\\) => \\{`, "m"), k.name);
  assert.match(seite, /\{ klang: "taste_" \+ taste \}/, "erster Druck: Klang vor der Ansage");
  assert.match(seite, /gedrueckt \? "taste_" \+ taste \+ "_wahl" : null/, "zweiter Druck: nur, wenn wirklich gedrückt wurde");
});

test("Tastenklang: Fehlt nach einem Schalter die Angabe, sagt der Befehl es und schreibt nichts", () => {
  const befehl = fileURLToPath(new URL("./tastenklang.mjs", import.meta.url));
  for (const [args, was] of [[["--ziel"], /Nach --ziel fehlt der Ordner/], [["--ziel", "--probe", "x.wav"], /Nach --ziel fehlt der Ordner/], [["--probe"], /Nach --probe fehlt die Datei/]]) {
    const lauf = spawnSync(process.execPath, [befehl, ...args], { encoding: "utf8" });
    assert.equal(lauf.status, 1, args.join(" "));
    assert.match(lauf.stderr, was);
    assert.equal(lauf.stdout, "");
  }
});
