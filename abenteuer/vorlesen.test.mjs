// Tests für vorlesen.mjs: Der ausgegebene Weg ist derselbe, den folge.mjs geht.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { alleFolgen, ladeFolge, ladeStaffel, wege, beginne, schritt, WARTEN, staffeln, staffelOrte, mitnehmenVor, titelSatz } from "./folge.mjs";
import { vorlese, ausgabe } from "./vorlesen.mjs";
import { KUNIBERT_ENTSCHEIDET } from "./ton.mjs";
import { folge as folge5, NACHFRAGE, NUR_NACHT, NICHT_NACHT } from "./test-folge-format-5.mjs";

const staffel = ladeStaffel();
const folgen = alleFolgen().map(ladeFolge);

test("vorlesen: jeder Weg jeder Folge jeder Staffel hat dieselben Wörter und dasselbe Wissen wie in wege()", () => {
  for (const n of staffeln()) {
    const staffel = ladeStaffel(staffelOrte(n).staffel);
    const bekannt = mitnehmenVor(n);
    for (const folge of alleFolgen(staffelOrte(n).folgen).map(ladeFolge)) {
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
  }
});

test("vorlesen: niemand drückt heißt abwarten, und eine fremde Taste ist ein Fehler", () => {
  const folge = folgen[0];
  const still = vorlese(folge, []);
  assert.ok(still.zeilen.some((z) => z.startsWith("→ Niemand drückt.")));
  assert.ok(still.zeilen.includes("→ Wieder drückt niemand. Kunibert wartet ab."));
  assert.ok(still.tasten.length > 0 && still.tasten.every((t) => t === WARTEN));
  assert.deepEqual(vorlese(folge, ["-", "-", "-", "-", "-"]).tasten, still.tasten);
  assert.deepEqual(vorlese(folge, [WARTEN, WARTEN, WARTEN]).tasten, still.tasten);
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
        // Drückt niemand, wartet Kunibert ab: ohne festen Satz, die Geschichte erzählt es. Der Hörer liest nur, dass wieder
        // niemand gedrückt hat.
        if (!tasten.length) {
          assert.ok(zeilen.includes("→ Wieder drückt niemand."), "drückt niemand, steht da nur, dass niemand gedrückt hat");
          assert.ok(!text.includes(KUNIBERT_ENTSCHEIDET) && !text.includes("wartet ab."), "kein fester Satz und kein Hinweis des Werkzeugs");
        }
        // Ohne den Schalter bleibt alles wie bisher: Lektorat und Übersicht brauchen diese Angaben.
        const voll = ausgabe(i + 1, folge, tasten, vorher);
        assert.match(voll, /am Abend neu gemerkt: /);
        assert.match(voll.split("\n")[0], new RegExp(`\\(${folge.freigabe}\\)`));
      }
    }
  });
});

// --- Karte Format 5: Nachfrage je Wahl und Gute Nacht als Bedingung ---

test("vorlesen: niemand drückt zeigt die Nachfrage der Wahl, ohne eigene Nachfrage die Frage", () => {
  for (const nurGehoert of [false, true]) {
    const z = vorlese(folge5, [], [], { nurGehoert }).zeilen;
    assert.ok(z.includes(`→ Niemand drückt. Der Erzähler fragt nach: ${NACHFRAGE}`), "am Tor die eigene Nachfrage");
    assert.ok(z.includes(`→ Niemand drückt. Der Erzähler fragt noch einmal: ${folge5.knoten.brunnen.frage}`), "am Brunnen die Frage noch einmal");
    assert.ok(!z.some((x) => x.includes(`fragt noch einmal: ${folge5.knoten.tor.frage}`)));
    // Ohne Gute Nacht: der Absatz für den Tag, nicht der für die Nacht.
    assert.ok(z.includes(NICHT_NACHT) && !z.includes(NUR_NACHT));
  }
  // Wer drückt, hört keine Nachfrage.
  assert.ok(!vorlese(folge5, ["schwert", "laterne"]).zeilen.some((x) => x.includes(NACHFRAGE)));
});

test("vorlesen: --gute-nacht zeigt den Tag, wie er im Gute-Nacht-Modus klingt", () => {
  const nacht = vorlese(folge5, [], [], { guteNacht: true });
  assert.deepEqual(nacht.tasten, ["schild", "laterne"], "Kunibert entscheidet an jeder Wahl selbst (ohne_wahl)");
  assert.deepEqual(nacht.heute, ["geduckt"], "der Modus ist kein Wissen");
  assert.ok(nacht.zeilen.includes(NUR_NACHT) && !nacht.zeilen.includes(NICHT_NACHT));
  assert.ok(nacht.zeilen.includes("Der Mond stand schon über dem Hof.") && !nacht.zeilen.includes("Die Sonne stand hoch über dem Hof."));
  assert.ok(nacht.zeilen.includes("Im Dorf brannte kein Licht mehr."));
  assert.equal(nacht.zeilen.filter((z) => z.includes(KUNIBERT_ENTSCHEIDET)).length, 2, "nach jeder Frage der feste Satz");
  assert.ok(!nacht.zeilen.some((z) => z.includes(NACHFRAGE) || z.includes("fragt noch einmal") || z.includes("wartet ab.")), "keine Nachfrage, kein Abwarten");
  assert.ok(nacht.zeilen.includes(`FRAGE: ${folge5.knoten.tor.frage}`));
  assert.ok(nacht.zeilen.some((z) => z.endsWith("(Schild)")) && nacht.zeilen.includes("  Schild: Sich hinter dem Tor ducken."));
  // Der ganze Tag bei Gute Nacht, Absatz für Absatz: was erzählt wird, und nur das zählt als Wörter.
  const erzaehlt = [
    "Kunibert stand vor dem alten Tor.", NUR_NACHT, "Über dem Tor hing ein Wappen.",
    "Er duckte sich. „Leise“, dachte Kunibert.",
    "Im Hof stand ein Brunnen.", "Der Mond stand schon über dem Hof.",
    "Es wurde spät.", "Er klopfte sich den Staub ab.",
    "Kunibert ging nach Hause.", "Im Dorf brannte kein Licht mehr.", "Der Tag war aus.",
  ];
  assert.deepEqual(nacht.zeilen.filter((z) => !/^(FRAGE: |→ | {2})/.test(z)), erzaehlt);
  assert.equal(nacht.woerter, erzaehlt.join(" ").split(/\s+/).length);
  // Bei Gute Nacht drückt niemand: Tasten sind ein Fehler.
  assert.throws(() => vorlese(folge5, ["schwert"], [], { guteNacht: true }), /Gute-Nacht-Modus/);

  // --nur-gehoert bei Gute Nacht: der feste Satz ja, aber nicht, welche Taste gilt, und keine Ansage.
  const gehoert = vorlese(folge5, [], [], { guteNacht: true, nurGehoert: true }).zeilen;
  assert.equal(gehoert.filter((z) => z.includes(KUNIBERT_ENTSCHEIDET)).length, 2);
  assert.ok(!gehoert.some((z) => /\((Schwert|Schild|Laterne)\)/.test(z) || /^ {2}(Schwert|Schild|Laterne): /.test(z)));

  // Kopfzeile nennt den Modus (nicht bei --nur-gehoert: Dort steht nur der Titel).
  assert.match(ausgabe(1, folge5, [], [], { guteNacht: true }).split("\n")[0], / · Gute Nacht$/);
  assert.equal(ausgabe(1, folge5, [], [], { guteNacht: true, nurGehoert: true }).split("\n")[0], `Tag 1: ${folge5.titel}`);
  assert.doesNotMatch(ausgabe(1, folge5, [], []).split("\n")[0], /Gute Nacht/);
});

test("vorlesen: die echten Folgen im Gute-Nacht-Modus gehen an jeder Wahl den Weg ohne_wahl; der Schalter wirkt im Aufruf", () => {
  for (const folge of folgen) {
    const nacht = vorlese(folge, [], [], { guteNacht: true });
    const lauf = beginne(folge, [], { guteNacht: true });
    while (!folge.knoten[lauf.name].ende) schritt(lauf, undefined, { ohneWahl: true });
    assert.deepEqual(nacht.tasten, lauf.tasten, folge.id);
    assert.ok(!nacht.tasten.includes(WARTEN), "bei Gute Nacht gibt es kein Abwarten");
    assert.deepEqual(nacht.heute, [...lauf.heute].sort());
  }
  const skript = fileURLToPath(new URL("./vorlesen.mjs", import.meta.url));
  const lauf = spawnSync(process.execPath, [skript, "--staffel", "1", "--tag", "1", "--gute-nacht"], { encoding: "utf8" });
  assert.equal(lauf.status, 0, lauf.stderr);
  assert.match(lauf.stdout.split("\n")[0], / · Gute Nacht$/);
  assert.ok(lauf.stdout.includes(KUNIBERT_ENTSCHEIDET));
  assert.ok(!lauf.stdout.includes("→ Niemand drückt.") && !lauf.stdout.includes("→ Wieder drückt niemand"), "keine Nachfrage und kein Abwarten im Gute-Nacht-Modus");
  const mitTasten = spawnSync(process.execPath, [skript, "--staffel", "1", "--tag", "1", "--gute-nacht", "--tasten", "schwert"], { encoding: "utf8" });
  assert.equal(mitTasten.status, 1);
  assert.match(mitTasten.stderr, /Gute-Nacht-Modus/);
});

test("vorlesen: --tag und --staffel im Aufruf (falsche Angaben sind Fehler, nicht still Tag 1)", () => {
  const skript = fileURLToPath(new URL("./vorlesen.mjs", import.meta.url));
  const rufe = (...args) => spawnSync(process.execPath, [skript, ...args], { encoding: "utf8" });
  for (const [args, meldung] of [
    [["--tag", "0"], /Tag 0 gibt es nicht/],
    [["--tag", "99"], /Tag 99 gibt es nicht/],
    [["--tag"], /Hinter --tag fehlt der Wert/],
    [["--tag", "--tasten", "schwert"], /Hinter --tag fehlt der Wert/],
    [["--staffel=1", "--tag=1", "--taste", "schwert"], /Den Schalter --taste gibt es nicht/],
    [["--staffel=1", "--tag=1", "--tasten", "schwert,,laterne"], /--tasten: Zwischen zwei Kommas steht nichts/],
    [["--staffel=1", "--tag=1", "--tasten", Array(30).fill("-").join()], /Zu viele Tasten: Dieser Weg hat \d+ Wahlen, angegeben sind 30/],
    [["--staffel=1", "--tag=1", "--wege", "--tasten", "schwert"], /--wege zeigt alle Wege/],
    [["--tag", "1", "--staffel", "99"], /Staffel 99 gibt es nicht/],
    [["--tag", "1", "--staffel"], /Hinter --staffel fehlt der Wert/],
    [["--staffel", "1", "--tag", "1", "--weiss", "gibtsnicht"], /Unbekanntes Wissen: gibtsnicht \(Wörter stehen in abenteuer\/staffel-1\.json\)/],
  ]) {
    const r = rufe(...args);
    assert.equal(r.status, 1, args.join(" "));
    assert.match(r.stderr, meldung, args.join(" "));
  }
  // „--tag=2“ ist Tag 2 (früher still Tag 1), und wer nur hört, hört zuerst die Tagesansage.
  const gleich = rufe("--staffel=1", "--tag=2", "--tasten=schwert", "--nur-gehoert");
  assert.equal(gleich.stdout.split("\n")[0], titelSatz(staffel, folgen[1]));
  // Ohne --tag Tag 1 (hier ausdrücklich in Staffel 1).
  const ohneTag = rufe("--staffel", "1", "--wege");
  assert.equal(ohneTag.status, 0, ohneTag.stderr);
  assert.match(ohneTag.stdout, new RegExp(`^Tag 1: ${folgen.find((f) => f.id === staffel.folgen[0]).titel}`));
});

test("vorlesen: in Staffel 2 nimmt --weiss auch die Wörter, die Kunibert aus der Staffel davor mitbringen kann", async () => {
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const zwei = await import("./test-staffeln.mjs");
  const wurzel = zwei.legeAn(mkdtempSync(join(tmpdir(), "vorlesen-staffeln-")));
  try {
    const skript = fileURLToPath(new URL("./vorlesen.mjs", import.meta.url));
    const rufe = (...args) => spawnSync(process.execPath, [skript, "--wurzel", wurzel, "--staffel", "2", ...args], { encoding: "utf8" });
    const mit = rufe("--tag", "1", "--tasten", "schwert", "--weiss", "pferd,mut");
    assert.equal(mit.status, 0, mit.stderr);
    assert.ok(mit.stdout.includes(zwei.PFERD_SATZ) && mit.stdout.includes(zwei.MUT_SATZ));
    assert.match(mit.stdout, /Kunibert weiß schon: pferd, mut/);
    const ohne = rufe("--tag", "1", "--tasten", "schwert");
    assert.ok(!ohne.stdout.includes(zwei.PFERD_SATZ) && !ohne.stdout.includes(zwei.MUT_SATZ));
    // "stroh" steht in Staffel 1, aber nicht in mitnehmen: Das bringt Kunibert nicht mit.
    const stroh = rufe("--tag", "1", "--weiss", "stroh");
    assert.equal(stroh.status, 1);
    assert.match(stroh.stderr, /Unbekanntes Wissen: stroh \(Wörter stehen in abenteuer\/staffel-2\.json; aus der Staffel davor: mut, pferd\)/);
    const wege = rufe("--tag", "2", "--wege", "--weiss", "pferd");
    assert.equal(wege.status, 0, wege.stderr);
    assert.match(wege.stdout, /merkt: sieg/);
  } finally {
    rmSync(wurzel, { recursive: true, force: true });
  }
});
