import test from "node:test";
import assert from "node:assert/strict";
import {
  alleFolgen, ladeFolge, ladeStaffel, pruefeFolge, pruefeStaffel, wege, beginne, schritt, druecke, wissen, absaetze, gilt,
  merkbar, gefragt, ohneWirkung, schonGewusst, leererStand, wissenVor, tagBeenden, naechsteFolge, letzterVersuch, behaltenWoerter, tageGeplant, SIEG, werIstDran, TASTEN, nochmal, dabei, ERZAEHLER, TAKT, WARTEN, ohneDruck,
  nachfrage, GUTE_NACHT, MAX_NACHFRAGE, MAX_DABEI, absaetzeMitTon, absaetzeImLauf, absaetzeMitTonImLauf, fragtNachModus,
  MUSIK, istMusik, MAX_KLAENGE_JE_WEG,
} from "./folge.mjs";
import { staffel as staffel5, folge as folge5, NACHFRAGE, NUR_NACHT, NICHT_NACHT } from "./test-folge-format-5.mjs";
import { STAFFEL_DATEI as STAFFEL_DATEI_ECHT, FOLGEN_ORDNER as FOLGEN_ORDNER_ECHT, staffeln, ladeStaffelAus } from "./folge.mjs";

const kopie = (o) => JSON.parse(JSON.stringify(o));
const folgen = () => alleFolgen().map(ladeFolge);
const tag1 = () => folgen()[0];
const tag2 = () => folgen()[1];
const TAG1_ALLES = ["mut", "pferd", "kratzer", "flasche", "zuheiss", "loch", "kreide", "gezaehlt", "rauch"];

function spiele(folge, tasten, vorher = []) {
  const lauf = beginne(folge, vorher);
  const rest = [...tasten];
  while (!folge.knoten[lauf.name].ende) schritt(lauf, folge.knoten[lauf.name].wahl ? rest.shift() : undefined);
  return lauf;
}

/**
 * Kleine Wahl (Messlatte, Abschnitt 2 „Oft wählen“; Tag 2 seit 17.12.2026): Keine Taste merkt etwas, und alle Tasten
 * und das Abwarten laufen danach gleich weiter. Die Tests von Tag 2 gelten den großen Wahlen.
 */
function istKlein(folge, k) {
  if (!k.wahl) return false;
  const optionen = [...Object.values(k.wahl), ...(k.warten ? [k.warten] : [])];
  if (optionen.some((o) => o.merkt !== undefined || folge.knoten[o.ziel].merkt !== undefined)) return false;
  // Jedes Ziel muss selbst weiterführen (weiter oder weiche); ein Ziel mit Wahl oder Ende macht die Wahl groß.
  if (optionen.some((o) => (folge.knoten[o.ziel].weiter ?? folge.knoten[o.ziel].weiche) === undefined)) return false;
  return new Set(optionen.map((o) => JSON.stringify(folge.knoten[o.ziel].weiter ?? folge.knoten[o.ziel].weiche))).size === 1;
}

/** Wie spiele, aber die Tasten gelten nur den großen Wahlen; an jeder kleinen Wahl drückt das Kind `klein`. */
function spieleGross(folge, tasten, vorher = [], klein = "schild") {
  const lauf = beginne(folge, vorher);
  const rest = [...tasten];
  while (!folge.knoten[lauf.name].ende) {
    const k = folge.knoten[lauf.name];
    schritt(lauf, !k.wahl ? undefined : istKlein(folge, k) ? klein : rest.shift());
  }
  assert.equal(rest.length, 0, `Tasten übrig: ${rest.join()}`);
  return lauf;
}
const spiele2 = (tasten, vorher) => spieleGross(tag2(), tasten, vorher);

/** Alle Wege über die großen Wahlen (Tasten und Abwarten), an kleinen Wahlen `klein`; Form wie wege(). */
function grosseWege(folge, vorher = [], klein = "schild") {
  const ergebnis = [];
  const weiter = (gross) => {
    const lauf = beginne(folge, vorher);
    const rest = [...gross];
    for (;;) {
      const k = folge.knoten[lauf.name];
      if (k.ende) return ergebnis.push({ tasten: gross, heute: [...lauf.heute].sort() });
      if (k.wahl && !istKlein(folge, k) && rest.length === 0) {
        for (const t of [...Object.keys(k.wahl), ...(k.warten ? [WARTEN] : [])]) weiter([...gross, t]);
        return;
      }
      schritt(lauf, !k.wahl ? undefined : istKlein(folge, k) ? klein : rest.shift());
    }
  };
  weiter([]);
  return ergebnis;
}

/** Wie bisZurWahl, aber die Tasten gelten nur den großen Wahlen; an kleinen Wahlen drückt das Kind `klein`. */
function bisZurGrossenWahl(folge, tasten, klein = "schild") {
  const lauf = beginne(folge);
  const rest = [...tasten];
  for (;;) {
    const k = folge.knoten[lauf.name];
    if (k.ende || (k.wahl && !istKlein(folge, k) && rest.length === 0)) return lauf;
    schritt(lauf, !k.wahl ? undefined : istKlein(folge, k) ? klein : rest.shift());
  }
}

/** Wie spiele, bleibt aber an der ersten Wahl stehen, für die keine Taste mehr da ist. */
function bisZurWahl(folge, tasten, vorher = []) {
  const lauf = beginne(folge, vorher);
  const rest = [...tasten];
  while (!folge.knoten[lauf.name].ende && !(folge.knoten[lauf.name].wahl && rest.length === 0)) schritt(lauf, folge.knoten[lauf.name].wahl ? rest.shift() : undefined);
  return lauf;
}

test("die Staffel und jede Folge bestehen die Prüfung", () => {
  assert.deepEqual(pruefeStaffel(ladeStaffel(), folgen()), []);
  assert.ok(folgen().length >= 2);
});

test("Tag 1: 27 Wege mit Tasten, 64 mit Abwarten; jede Wahl bietet alle drei Tasten und das Abwarten", () => {
  // Die großen Wahlen (Brücke, Wald, Berg); an den kleinen Wahlen drückt das Kind hier den Schild.
  const gross = grosseWege(tag1());
  assert.equal(gross.length, 64);
  assert.equal(gross.filter((w) => !w.tasten.includes(WARTEN)).length, 27);
  for (const w of gross) assert.equal(w.tasten.length, 3);
  for (const k of Object.values(tag1().knoten)) if (k.wahl) {
    assert.deepEqual(Object.keys(k.wahl).sort(), [...TASTEN].sort());
    assert.ok(tag1().knoten[k.warten.ziel]);
  }
  // Dazu auf jedem Weg zwei kleine Wahlen (Messlatte, Abschnitt 2; seit 18.12.2026): Jeder Weg hat gleich viele,
  // damit das Gerüst gleich rechnet. Sie merken nichts, also bringt jeder Weg dasselbe wie sein großer Weg.
  for (const vorher of [[], TAG1_ALLES]) {
    const alle = wege(tag1(), vorher);
    assert.equal(alle.length, 64 * 4 ** 2);
    for (const w of alle) assert.equal(w.tasten.length, 5);
    const heute = new Set(grosseWege(tag1(), vorher).map((w) => w.heute.join()));
    for (const w of alle) assert.ok(heute.has(w.heute.join()), w.tasten.join());
  }
  const klein = Object.entries(tag1().knoten).filter(([, k]) => istKlein(tag1(), k));
  assert.equal(klein.length, 2);
  for (const [name, k] of klein) {
    const ziele = [...Object.values(k.wahl), k.warten].map((o) => o.ziel);
    assert.equal(new Set(ziele).size, 4, `${name}: jede Taste und das Abwarten bringen ihr eigenes Stück`);
  }
  // Vor der Erklärung der Tasten (Brücke) fragt nichts.
  assert.equal(bisZurWahl(tag1(), []).name, "bruecke");
});

test("Tag 1: was Kunibert merkt, ändert den Abend", () => {
  const lauf = spieleGross(tag1(), ["schild", "schwert", "laterne"]);
  assert.equal(lauf.name, "abend");
  assert.deepEqual([...lauf.heute].sort(), ["flasche", "pferd", "rauch"]);
  const abend = absaetze(tag1().knoten.abend, wissen(lauf)).join(" ");
  assert.match(abend, /wieherte/);
  assert.match(abend, /Fläschchen/);
  assert.doesNotMatch(abend, /Kreuz am Fels/);
  assert.match(abend, /schlief Ritter Kunibert ein\.$/);
  assert.equal(schritt(lauf, "schwert"), null);
});

test("Tag 1: vor der ersten Wahl erklärt der Erzähler die Tasten und das doppelte Drücken", () => {
  const text = absaetze(tag1().knoten.bruecke).join(" ");
  assert.match(text, /Schwert heißt: mutig voran/);
  assert.match(text, /Der Schild heißt: behutsam sein/);
  assert.match(text, /Laterne heißt: genau hinsehen/);
  assert.match(text, /Drück dieselbe Taste noch einmal/);
  for (const [name, k] of Object.entries(tag1().knoten)) {
    if (name !== "bruecke") assert.doesNotMatch(absaetze(k, new Set(TAG1_ALLES)).join(" "), /Drück/, name);
  }
});

test("Tag 1: jede Taste bringt etwas Eigenes, auch der Schild im Wald", () => {
  for (const name of ["bruecke", "wald", "berg"]) {
    const gemerkt = Object.values(tag1().knoten[name].wahl).map((w) => w.merkt);
    assert.equal(new Set(gemerkt).size, 3, name);
    assert.ok(gemerkt.every((m) => typeof m === "string"), name);
  }
});

test("Tag 1: der Spalt löst das Rätsel der alten Frau, je nachdem was Kunibert schon weiß", () => {
  const berg = (vorher) => absaetze(tag1().knoten.berg, new Set(vorher)).join(" ");
  assert.match(berg([]), /Hier also verlor der Drache seine Schuppen/);
  assert.match(berg(["kratzer"]), /woher die Kratzer kamen/);
  assert.doesNotMatch(berg(["kratzer"]), /Hier also verlor/);
  assert.match(berg(["loch"]), /Er ahnte schon/);
  assert.doesNotMatch(berg(["loch"]), /Hier also verlor/);
  assert.match(berg([]), /Für einen Drachen war er eng/);
});

test("eine Taste, die hier nicht gilt, führt nirgends hin und merkt nichts", () => {
  const lauf = beginne(tag1());
  schritt(lauf);
  assert.equal(schritt(lauf, "hupe"), undefined);
  assert.equal(schritt(lauf, undefined), undefined);
  assert.equal(lauf.name, "bruecke");
  assert.equal(lauf.heute.size, 0);
});

test("niemand drückt: Kunibert wartet ab (Gute Nacht: er entscheidet selbst), und jeder Tag geht ohne eine Taste zu Ende", () => {
  for (const folge of folgen()) for (const guteNacht of [false, true]) {
    const lauf = beginne(folge);
    while (!folge.knoten[lauf.name].ende) assert.ok(schritt(lauf, undefined, { ohneWahl: true, guteNacht }));
    assert.ok(folge.knoten[lauf.name].ende, folge.id);
    assert.ok(lauf.tasten.length > 0);
    // Abwarten ist ein eigener Weg; im Gute-Nacht-Modus gilt an jeder Wahl ohne_wahl, der ruhigste Weg.
    assert.equal(lauf.tasten.every((t) => t === WARTEN), !guteNacht, `${folge.id}, Gute Nacht ${guteNacht}: ${lauf.tasten.join()}`);
  }
});

test("Abwarten ist die vierte Wahl: eigener Weg, eigenes Wissen, und der Tag sagt es einmal an", () => {
  // Tag 1 erklärt es dort, wo die Tasten erklärt werden.
  assert.match(absaetze(tag1().knoten.bruecke).join(" "), /Drückst du gar nichts, wartet Kunibert ab\. Auch das ist eine Wahl\./);
  // Am Berg ist Abwarten klug: Kunibert sieht den Drachen ausfliegen. Das bringt dort keine Taste.
  const lauf = bisZurGrossenWahl(tag1(), ["schwert", "schild"]);
  assert.equal(lauf.name, "berg");
  assert.equal(schritt(lauf, undefined, { ohneWahl: true }), "berg_warten");
  assert.deepEqual(lauf.tasten, ["schwert", "schild", "schild", WARTEN]);
  assert.ok(lauf.heute.has("ausflug"));
  assert.equal(tag1().knoten.berg.warten.gut, true);
  for (const t of TASTEN) assert.ok(![].concat(tag1().knoten.berg.wahl[t].merkt ?? []).includes("ausflug"));
  assert.equal(ohneDruck(tag1().knoten.berg), WARTEN);
  assert.equal(ohneDruck(tag1().knoten.berg, { guteNacht: true }), "schild");
  assert.match(absaetze(tag1().knoten.abend, wissen(lauf)).join(" "), /Eine Runde über das Tal/);
  // Die Taste WARTEN nimmt denselben Weg (für Werkzeuge wie vorlesen.mjs); druecke kennt sie nicht.
  const direkt = bisZurGrossenWahl(tag1(), ["schwert", "schild"]);
  assert.equal(schritt(direkt, WARTEN), "berg_warten");
  assert.deepEqual(druecke(bisZurWahl(tag1(), []), WARTEN), { art: "nichts" });
  // Was nur das Abwarten merkt, braucht wie jedes Wort seinen Satz in der Staffel.
  const fremd = kopie(tag1());
  fremd.knoten.berg.warten.merkt = "nie_gehoert";
  assert.match(pruefeStaffel(ladeStaffel(), [fremd, tag2()]).join("\n"), /für "nie_gehoert" fehlt der Satz/);
  // Ohne den Schalter ohneWahl bleibt eine Wahl ohne Taste stehen.
  assert.equal(schritt(bisZurWahl(tag1(), []), undefined), undefined);
});

test("Abwarten wird hörbar: Der Knoten des Abwartens sagt gleich im ersten Absatz, dass Kunibert wartet", () => {
  // Es gibt keinen festen Satz des Erzählers dafür. Also muss die Geschichte es selbst sagen.
  for (const folge of folgen()) for (const [name, k] of Object.entries(folge.knoten)) {
    if (!k.wahl) continue;
    const erster = absaetze(folge.knoten[k.warten.ziel])[0];
    assert.match(erster, /wart/i, `${folge.id}, ${name}: „${erster}“`);
  }
});

test("Abwarten kostet meist etwas: Kein Weg mit Abwarten bringt an einem Tag mehr als der beste Weg mit Tasten", () => {
  const liste = folgen();
  // Der erste Versuchstag ist der erste Tag, an dem "sieg" gemerkt werden kann (wie in geruest.mjs).
  const versuch = liste.findIndex((f) => merkbar(f).has("sieg"));
  assert.ok(versuch >= 0, "kein Versuchstag");
  for (const [i, folge] of liste.entries()) {
    const alle = wege(folge, []);
    const mitTasten = Math.max(...alle.filter((w) => !w.tasten.includes(WARTEN)).map((w) => w.heute.length));
    for (const w of alle.filter((x) => x.tasten.includes(WARTEN))) assert.ok(w.heute.length <= mitTasten, `${folge.id} ${w.tasten.join()}`);
    // Wer an einem Tag nie drückt, erfährt am wenigsten. Nicht an den Tagen nach dem ersten Versuchstag: Sie kommen nie
    // ohne Vorwissen vor, und nach einer Umkehr bringt die Hilfe am Morgen jeden bis in den Berg; wer dort zögert, merkt
    // sich auch die verlorene Zeit ("spaet2"). Das ist kein Gewinn (Gerüst Tag 7, N1212-0025-a, 12.12.2026).
    const nie = alle.find((w) => w.tasten.every((t) => t === WARTEN));
    if (i > versuch) {
      // Dort gilt stattdessen: Wer nie drückt, gewinnt nicht.
      assert.ok(!nie.heute.includes("sieg"), `${folge.id}: Abwarten allein bringt den Sieg`);
      continue;
    }
    assert.equal(nie.heute.length, Math.min(...alle.map((w) => w.heute.length)), folge.id);
  }
});

test("Tag 2: die erste Wahl führt an drei verschiedene Orte", () => {
  const orte = Object.values(tag2().knoten.morgen.wahl).map((w) => w.ziel).sort();
  assert.deepEqual(orte, ["koehler", "schmiede", "spalt"]);
});

test("Tag 2: wer am Vortag gezählt hat, kommt in den Berg", () => {
  const still = spiele2(["schwert", "schild"], ["gezaehlt", "rauch"]);
  assert.deepEqual([...still.heute].sort(), ["gang", "glutstein", "seitengang"]);
  assert.match(absaetze(tag2().knoten.spalt_zurueck, wissen(still)).join(" "), /dasselbe Loch/);
  const klug = spiele2(["schwert", "laterne"], ["gezaehlt"]);
  assert.deepEqual([...klug.heute].sort(), ["gang", "glutstein", "taub", "waerme"]);
  const forsch = spiele2(["schwert", "schwert"], ["gezaehlt"]);
  assert.deepEqual([...forsch.heute].sort(), ["abstieg", "gang", "gesehen", "glutstein"]);
  assert.match(absaetze(tag2().knoten.abend, wissen(forsch)).join(" "), /Helmbusch/);
  // Der Hinweis auf die Gefahr steht vor der Wahl in der Geschichte.
  assert.match(absaetze(tag2().knoten.spalt_takt, wissen(forsch)).join(" "), /bröckelig und voller loser Steinchen/);
});

test("Tag 2: wer nicht gezählt hat, scheitert, lernt das Zählen und hat danach drei Wege", () => {
  assert.match(absaetze(tag2().knoten.spalt, wissen(beginne(tag2(), ["kreide"]))).join(" "), /Kreidekreuz/);
  const dunkel = spiele2(["schwert", "schwert"], ["kreide"]);
  assert.deepEqual([...dunkel.heute].sort(), ["gang", "gezaehlt"]);
  assert.match(absaetze(tag2().knoten.abend, wissen(dunkel)).join(" "), /dahinter glüht etwas/);
  const abwarten = spiele2(["schwert", "laterne"], []);
  assert.deepEqual([...abwarten.heute].sort(), ["ausflug", "gezaehlt"]);
  const schmied = spiele2(["schwert", "schild"], []);
  assert.deepEqual([...schmied.heute].sort(), ["gezaehlt", "sproede"]);
  for (const lauf of [dunkel, abwarten, schmied]) assert.ok(!lauf.heute.has("glutstein"), "ohne Zählen sieht Kunibert den Stein heute nicht");
});

test("Tag 2: Kreide und Kratzer von Tag 1 ändern die Flucht vor dem Drachen", () => {
  const flucht = (vorher) => absaetze(tag2().knoten.spalt_rand, new Set(vorher)).join(" ");
  assert.match(flucht(["kreide"]), /weißes Kreuz leuchtete/);
  assert.match(flucht([]), /gegen die Wand/);
  assert.match(flucht(["kratzer"]), /Hinterher kam der Drache nicht/);
  assert.match(flucht(["loch"]), /Hinterher kam der Drache nicht/);
  assert.doesNotMatch(flucht([]), /Hinterher kam der Drache nicht/);
});

test("Tag 2: das Fläschchen von Tag 1 zeigt beim Schmied, was es kann", () => {
  assert.ok(spiele2(["laterne", "laterne"], ["flasche"]).heute.has("trank"));
  const ohne = spiele2(["laterne", "laterne"], []);
  assert.ok(!ohne.heute.has("trank"));
  assert.ok(ohne.heute.has("wasser"));
  const wasser = (vorher) => absaetze(tag2().knoten.schmiede_wasser, new Set(vorher)).join(" ");
  assert.match(wasser(["zuheiss"]), /Für etwas, das zu heiß ist/);
  assert.match(wasser([]), /Wer kennt so etwas/);
});

test("Tag 2: beim Köhler kostet der schnelle Blick den Meiler", () => {
  const helfen = spiele2(["schild", "schild"], []);
  assert.deepEqual([...helfen.heute].sort(), ["feuer", "handschuhe"]);
  const luft = spiele2(["schild", "laterne"], []);
  assert.deepEqual([...luft.heute].sort(), ["feuer", "luft"]);
  assert.deepEqual(Object.keys(tag2().knoten.koehler_meiler.wahl).sort(), [...TASTEN].sort(), "beim Köhler gelten alle drei Tasten");
  const riss = spiele2(["schild", "schwert"], []);
  assert.deepEqual([...riss.heute].sort(), ["feuer", "glutstein", "schuld"]);
  assert.match(absaetze(tag2().knoten.abend, wissen(riss)).join(" "), /eingefallenen Meiler/);
});

test("Tag 2: kein Weg bringt alles, jeder Weg bringt etwas", () => {
  for (const vorher of [[], TAG1_ALLES]) {
    const alle = grosseWege(tag2(), vorher);
    for (const w of alle) {
      // Mit Tasten bringt jeder Weg etwas. Abwarten kostet: Dort bleibt nur, was der Ort von selbst zeigt.
      if (w.tasten.includes(WARTEN)) assert.ok(w.heute.length <= 2, w.tasten.join());
      else assert.ok(w.heute.length >= 2, w.tasten.join());
      assert.ok(w.heute.length <= 4, w.tasten.join());
    }
    const schutz = alle.filter((w) => ["handschuhe", "schuppenschild", "kasten"].some((x) => w.heute.includes(x)));
    assert.ok(schutz.length >= 3);
    for (const w of schutz) assert.ok(!w.heute.includes("glutstein"), "Schutz und Stein am selben Tag wäre zu leicht");
    // Kein Weg mit Tasten ist ein anderer Weg mit Zugabe: Sonst wäre eine Taste einfach die bessere.
    // (Wege mit Abwarten dürfen in anderen stecken: Abwarten kostet an diesem Tag.)
    const mitTasten = alle.filter((w) => !w.tasten.includes(WARTEN));
    for (const a of mitTasten) for (const b of mitTasten) {
      if (a !== b) assert.ok(!a.heute.every((x) => b.heute.includes(x)), `${a.tasten.join()} steckt ganz in ${b.tasten.join()}`);
    }
    assert.equal(mitTasten.length, 9);
  }
  // Je große Wahl ein Weg mehr: an der ersten Wahl einer, an jeder der drei zweiten Wahlen einer.
  assert.equal(grosseWege(tag2(), []).length, 13);
  assert.equal(grosseWege(tag2(), TAG1_ALLES).length, 13);
  // Dazu auf jedem Weg vier kleine Wahlen (Messlatte, Abschnitt 2): Jeder Weg hat gleich viele, damit das Gerüst
  // gleich rechnet. Sie merken nichts, also bringt jeder Weg dasselbe wie sein großer Weg.
  for (const vorher of [[], TAG1_ALLES]) {
    const alle = wege(tag2(), vorher);
    assert.equal(alle.length, 13 * 4 ** 4);
    const heute = new Set(grosseWege(tag2(), vorher).map((w) => w.heute.join()));
    for (const w of alle) assert.ok(heute.has(w.heute.join()), w.tasten.join());
  }
  const klein = Object.entries(tag2().knoten).filter(([, k]) => istKlein(tag2(), k));
  assert.ok(klein.length >= 20);
  for (const [name, k] of klein) {
    assert.deepEqual(Object.keys(k.wahl).sort(), [...TASTEN].sort(), name);
    const ziele = [...Object.values(k.wahl), k.warten].map((o) => o.ziel);
    assert.equal(new Set(ziele).size, 4, `${name}: jede Taste und das Abwarten bringen ihr eigenes Stück`);
  }
});

test("der Abend von Tag 2 hat genau einen Platz für die Schuppe: Fensterbrett, Schild oder Glutkasten", () => {
  for (const vorher of [[], TAG1_ALLES]) for (const w of wege(tag2(), vorher)) {
    const abend = absaetze(tag2().knoten.abend, new Set([...vorher, ...w.heute])).join(" ");
    const plaetze = [/Da lag die Schuppe, grau und kalt/, /legte er die Schuppe zurück aufs Fensterbrett/, /lehnte er den Schild/, /stellte er den Glutkasten/].filter((m) => m.test(abend));
    assert.equal(plaetze.length, 1, w.tasten.join());
  }
});

test("Ansagen nennen die Tat, nicht die Eigenschaft der Taste, und sind kurz", () => {
  for (const folge of folgen()) for (const [name, k] of Object.entries(folge.knoten)) for (const [taste, w] of Object.entries(k.wahl ?? {})) {
    assert.doesNotMatch(w.sagt, /mutig|behutsam|vorsichtig/i, `${folge.id} ${name} ${taste}`);
    assert.ok(w.sagt.length <= 110, `${folge.id} ${name} ${taste}`);
  }
  const lang = kopie(tag1());
  lang.knoten.bruecke.wahl.schwert.sagt = "Hingehen und ".repeat(10);
  assert.match(pruefeFolge(lang).join("\n"), /Ansage länger als/);
  const ziffer = kopie(tag1());
  ziffer.knoten.bruecke.wahl.schwert.sagt = "Bis 3 zählen.";
  assert.match(pruefeFolge(ziffer).join("\n"), /Taste schwert: Ziffern/);
});

test("ohneWirkung nennt, was gemerkt wird und noch nirgends etwas ändert", () => {
  const offen = ohneWirkung(ladeStaffel(), folgen());
  for (const w of ["mut", "pferd", "kratzer", "loch", "kreide", "rauch", "zuheiss", "flasche", "gezaehlt"]) assert.ok(!offen.includes(w), `${w} von Tag 1 wirkt an Tag 1 oder 2`);
  assert.ok(gefragt(tag2()).has("gezaehlt"));
  assert.deepEqual(ohneWirkung({ folgen: [tag1().id] }, [tag1()]).sort(), ["gezaehlt", "pferd"].sort().filter((w) => !gefragt(tag1()).has(w)));
});

test("Bedingungen: Wort, alle, eins, anzahl von, nicht", () => {
  const w = new Set(["a", "b"]);
  assert.equal(gilt("a", w), true);
  assert.equal(gilt("c", w), false);
  assert.equal(gilt({ alle: ["a", "b"] }, w), true);
  assert.equal(gilt({ alle: ["a", "c"] }, w), false);
  assert.equal(gilt({ eins: ["c", "b"] }, w), true);
  assert.equal(gilt({ anzahl: 2, von: ["a", "b", "c"] }, w), true);
  assert.equal(gilt({ anzahl: 3, von: ["a", "b", "c"] }, w), false);
  assert.equal(gilt({ nicht: "c" }, w), true);
  assert.equal(gilt({ nicht: { eins: ["a"] } }, w), false);
  assert.equal(gilt({ quatsch: 1 }, w), false);
});

test("Stand: ein Tag ersetzt sein altes Wissen, spätere Tage verfallen", () => {
  let stand = leererStand();
  const staffel = ladeStaffel();
  assert.equal(naechsteFolge(staffel, stand), tag1().id);
  stand = tagBeenden(stand, spieleGross(tag1(), ["laterne", "schwert", "schild"]));
  assert.equal(naechsteFolge(staffel, stand), tag2().id);
  assert.deepEqual([...wissenVor(stand, tag2().id)].sort(), ["flasche", "gezaehlt", "kratzer"]);
  assert.equal(wissenVor(stand, tag1().id).size, 0);
  stand = tagBeenden(stand, spiele2(["schwert", "schild"], wissenVor(stand, tag2().id)));
  // Nach Tag 2 ist der nächste Tag der Staffel dran (seit 04.12.2026 Tag 3). Sind alle Tage gespielt, gibt es keinen mehr.
  assert.equal(naechsteFolge(staffel, stand), staffel.folgen[2] ?? null);
  assert.equal(naechsteFolge({ folgen: [tag1().id, tag2().id] }, stand), null);
  assert.deepEqual(stand.tage[tag2().id], ["gang", "glutstein", "seitengang"]);
  // Tag 1 noch einmal erleben, anders: Sein Wissen wird ersetzt, Tag 2 ist danach wieder offen.
  stand = tagBeenden(stand, spieleGross(tag1(), ["schwert", "schild", "laterne"]));
  assert.deepEqual(stand.tage[tag1().id], ["mut", "rauch", "zuheiss"]);
  assert.equal(tag2().id in stand.tage, false);
  assert.equal(naechsteFolge(staffel, stand), tag2().id);
  assert.deepEqual(Object.keys(stand), ["tage"]);
});

test("schonGewusst: gefragt wird nur, was Kunibert hier noch nicht sicher weiß", () => {
  const folge = (knoten) => ({ id: "x", start: "a", knoten });
  const wahl = (schwert, schild) => ({ text: ["Los."], frage: "Was?", wahl: { schwert, schild }, warten: { ziel: "w" } });
  const ende = { text: [{ wenn: "wort", text: "Das kannte er." }, "Aus."], ende: true };
  // Nur ein Weg merkt es: Die Frage ist echt.
  assert.deepEqual(schonGewusst(folge({ a: wahl({ ziel: "b", merkt: "wort" }, { ziel: "b" }), w: { text: ["Hm."], weiter: "b" }, b: ende })), []);
  // Beide Tasten merken es, das Abwarten nicht: Auch dann ist die Frage echt.
  assert.deepEqual(schonGewusst(folge({ a: wahl({ ziel: "b", merkt: "wort" }, { ziel: "b", merkt: "wort" }), w: { text: ["Hm."], weiter: "b" }, b: ende })), []);
  // Alle Wege merken es, auch das Abwarten: Danach zu fragen, ist sinnlos.
  assert.deepEqual(schonGewusst(folge({ a: wahl({ ziel: "b", merkt: "wort" }, { ziel: "b", merkt: ["wort", "mehr"] }), w: { text: ["Hm."], merkt: "wort", weiter: "b" }, b: ende })), [{ knoten: "b", wort: "wort" }]);
  // Der Knoten merkt es selbst: auch in einer Weiche und unter „nicht“.
  assert.deepEqual(schonGewusst(folge({ a: { text: ["Los."], merkt: "wort", weiche: [{ wenn: { nicht: "wort" }, ziel: "b" }, { ziel: "c" }] }, b: { text: ["Nein."], ende: true }, c: { text: ["Ja."], ende: true } })), [{ knoten: "a", wort: "wort" }]);
  // Erst fragen, dann merken: richtig.
  assert.deepEqual(schonGewusst(folge({ a: { text: [{ wenn: "wort", text: "Das kannte er." }, "Los."], weiter: "b" }, b: { text: ["Aus."], merkt: "wort", ende: true } })), []);
});

test("Letzter Versuch: Der letzte Tag der Staffel kommt wieder, bis Kunibert gewinnt (wie kb_abt_naechste_folge)", () => {
  const st = { folgen: ["001-a", "002-b", "003-c"] };
  const stand = (...tage) => ({ tage: Object.fromEntries(tage.map((w, i) => [st.folgen[i], w])) });
  const versuch = "003-c";
  assert.equal(naechsteFolge(st, stand([], []), { versuch }), "003-c");
  assert.equal(naechsteFolge(st, stand([], [], ["seil"]), { versuch }), "003-c", "alle gespielt, kein Sieg");
  assert.equal(naechsteFolge(st, stand([], [], [SIEG]), { versuch }), null, "gewonnen am letzten Tag");
  assert.equal(naechsteFolge(st, stand([], [SIEG], []), { versuch }), null, "gewonnen am Tag davor");
  assert.equal(naechsteFolge(st, stand([], [SIEG]), { versuch }), "003-c", "auch nach dem Sieg fehlt der letzte Tag noch");
  assert.equal(naechsteFolge(st, stand([], [], [])), null, "ohne letzten Versuch wie bisher");
  // Welcher Tag das ist: der letzte, wenn alle geplanten Tage da sind und er den Sieg bringen kann.
  const tag = (id, merkt) => ({ id, start: "a", knoten: { a: { text: ["Hier."], ende: true, ...(merkt ? { merkt } : {}) } } });
  const mit = [tag("001-a"), tag("002-b", SIEG), tag("003-c", SIEG)];
  assert.equal(letzterVersuch(st, mit, 3), "003-c");
  assert.equal(letzterVersuch(st, mit), "003-c", "ohne Zahl der geplanten Tage gilt die Staffel als ganz");
  assert.equal(letzterVersuch(st, mit, 4), null, "ein Tag fehlt noch: Der bringt den nächsten Versuch");
  assert.equal(letzterVersuch(st, [mit[0], mit[1], tag("003-c")], 3), null, "ein Tag ohne Sieg kommt nie wieder");
  assert.equal(letzterVersuch({ folgen: [] }, [], 0), null);
  // In den echten Staffeln plant das Gerüst sieben Tage, und in jeder ganzen bringt der letzte Tag den Sieg.
  assert.equal(tageGeplant(1), 7);
  const eins = ladeStaffel();
  assert.equal(letzterVersuch(eins, folgen(), tageGeplant(1)), eins.folgen.at(-1));
});

// Kommt der letzte Tag wieder, weiß Kunibert noch, was er dort gelernt hat (seit 24.12.2026, Karte Format 12). Ein Spieler
// der Spielprobe von Staffel 2 verlor dreimal: Abends erklärte ihm der Kutscher das Eis, am Morgen war es vergessen.
test("Der letzte Tag kommt wieder, und Kunibert behält, was er dort gelernt hat", () => {
  const tag = (id, ...merkt) => ({ id, start: "a", knoten: { a: { text: ["Hier."], ende: true, merkt } } });
  const tage = [tag("001-a", "eis", "seil"), tag("002-b", "wind", SIEG), tag("003-c", "eis", "wind", "spaet2", SIEG)];
  const nochEinmal = { versuch: "003-c", behalten: behaltenWoerter(tage, "003-c") };
  assert.deepEqual(nochEinmal.behalten, ["eis", "wind"], "nur, was auch ein Tag davor bringen kann, und nie der Sieg");
  assert.deepEqual(behaltenWoerter(tage, null), []);
  const nach = (stand, i, ...heute) => tagBeenden(stand, { folge: tage[i], heute: new Set(heute) }, nochEinmal);
  const morgen = (stand, i) => [...wissenVor(stand, tage[i].id)].sort();
  let stand = nach(nach(leererStand(), 0, "seil"), 1);
  assert.deepEqual(morgen(stand, 2), ["seil"], "beim ersten Versuch: die Tage davor");
  stand = nach(stand, 2, "eis", "spaet2");
  assert.deepEqual(stand.tage, { "001-a": ["seil"], "002-b": ["eis"], "003-c": ["eis", "spaet2"] }, "das Gelernte kommt zum Tag davor");
  assert.deepEqual(morgen(stand, 2), ["eis", "seil"], "das Eis kennt er jetzt, spät ist es an einem neuen Tag nicht");
  stand = nach(stand, 2, "wind");
  assert.deepEqual(morgen(stand, 2), ["eis", "seil", "wind"], "auch das Gelernte des vorletzten Versuchs bleibt");
  assert.deepEqual(morgen(stand, 1), ["seil"], "ein anderer Tag noch einmal: nur die Tage davor");
  assert.deepEqual(tagBeenden(nach(leererStand(), 0), { folge: tage[2], heute: new Set(["eis"]) }).tage["001-a"], [], "ohne letzten Versuch wie bisher");
  // Nach dem Sieg ist es ein alter Tag. Wer ihn noch einmal hört, beginnt mit demselben Wissen wie am Morgen des Siegs.
  stand = nach(stand, 2, SIEG);
  assert.deepEqual(stand.tage["003-c"], [SIEG]);
  assert.deepEqual(morgen(stand, 2), ["eis", "seil", "wind"]);
  const schon = nach({ tage: { "001-a": [], "002-b": [SIEG] } }, 2, "eis");
  assert.deepEqual(morgen(schon, 2), [SIEG], "nach einem Sieg am Tag davor kommt der letzte Tag nicht wieder: Es bleibt, wie es war");
  // Wer einen früheren Tag noch einmal spielt, fängt von dort neu an.
  assert.deepEqual(nach(stand, 0, "eis"), { tage: { "001-a": ["eis"] } });
  // In den echten Staffeln verfällt nur, was am Ende auf 2 heißt: Diese Wörter gelten nur an diesem Tag.
  for (const nummer of staffeln()) {
    const { staffel, folgen: alle } = ladeStaffelAus(["--staffel", String(nummer)]);
    const versuch = letzterVersuch(staffel, alle, tageGeplant(nummer));
    if (versuch === null) continue;
    const bleibt = behaltenWoerter(alle, versuch);
    for (const w of merkbar(alle.at(-1))) if (w !== SIEG) assert.equal(bleibt.includes(w), !/2$/.test(w), `Staffel ${nummer}: ${w}`);
    assert.ok(bleibt.length > 0, `Staffel ${nummer}`);
  }
});

test("die Prüfung findet kaputte Folgen", () => {
  const faelle = [
    ["Kreis", (f) => { f.knoten.berg_laterne.weiter = "morgen"; }, /Kreis/],
    ["totes Ziel", (f) => { f.knoten.bruecke.wahl.schild.ziel = "nirgends"; }, /ziel zeigt auf keinen Knoten/],
    ["nie erreichbar", (f) => { f.knoten.insel = { text: ["Eine Insel."], ende: true }; }, /nie erreichbar/],
    ["gefragt und im selben Knoten gemerkt", (f) => { f.knoten.berg.merkt = "mut"; f.knoten.berg.text.unshift({ wenn: "mut", text: "Das wusste er schon." }); }, /Knoten berg: fragt nach "mut", das Kunibert hier immer schon weiß/],
    ["Ende mit Frage", (f) => { f.knoten.abend.text.push("Und was passiert wohl morgen?"); }, /fragt nicht nach/],
    ["Wort gegen den Kanon", (f) => { f.knoten.berg.text.push("Überall war Blut."); }, /passt nicht zum Kanon/],
    ["Ziffern", (f) => { f.knoten.berg.text.push("Er zählte bis 12."); }, /Ziffern/],
    ["Bedingung ohne Quelle", (f) => { f.knoten.abend.text.unshift({ wenn: "krone", text: "Die Krone glänzte." }); }, /"krone" wird nirgends gemerkt/],
    ["Bedingung mit unbekannter Form", (f) => { f.knoten.abend.text.unshift({ wenn: { vielleicht: "mut" }, text: "Hm." }); }, /unbekannte Form/],
    ["nur eine Taste", (f) => { delete f.knoten.wald.wahl.schwert; delete f.knoten.wald.wahl.laterne; }, /mindestens zwei Tasten/],
    ["weiter und ende", (f) => { f.knoten.abend.weiter = "morgen"; }, /genau eins von/],
    ["Freigabe", (f) => { f.freigabe = "fertig"; }, /freigabe/],
    ["ohne_wahl fehlt", (f) => { delete f.knoten.berg.ohne_wahl; }, /ohne_wahl/],
    ["ohne_wahl nennt fremde Taste", (f) => { delete f.knoten.berg.wahl.schild; }, /ohne_wahl/],
    ["warten fehlt", (f) => { delete f.knoten.berg.warten; }, /warten fehlt/],
    ["warten zeigt ins Leere", (f) => { f.knoten.berg.warten.ziel = "nirgends"; }, /warten: ziel zeigt auf keinen Knoten/],
    ["warten nimmt den Knoten einer Taste", (f) => { f.knoten.berg.warten.ziel = "berg_schild"; }, /warten: braucht einen eigenen Knoten/],
    ["warten mit fremdem Feld", (f) => { f.knoten.berg.warten.sagt = "Abwarten."; }, /warten: unbekanntes Feld sagt/],
    ["warten.gut ist kein Text", (f) => { f.knoten.berg.warten.gut = "ja"; }, /warten: gut ist true oder fehlt/],
    ["warten ohne Wahl", (f) => { f.knoten.berg_schild.warten = { ziel: "abend" }; }, /warten gibt es nur an einer Wahl/],
  ];
  for (const [name, kaputt, muster] of faelle) {
    const f = kopie(tag1());
    kaputt(f);
    assert.match(pruefeFolge(f).join("\n"), muster, name);
  }
  const weiche = kopie(tag2());
  weiche.knoten.eidechse_schwert.weiche[1].wenn = "kreide";
  assert.match(pruefeFolge(weiche, merkbar(tag1())).join("\n"), /letzte Weg der Weiche/);
});

test("die Staffel-Prüfung findet Wissen aus der Zukunft und fehlende Sätze", () => {
  const staffel = ladeStaffel();
  assert.match(pruefeStaffel({ ...staffel, folgen: [...staffel.folgen].reverse() }, folgen()).join("\n"), /wird nirgends gemerkt|Reihenfolge/);
  const ohneSatz = kopie(staffel);
  delete ohneSatz.wissen.glutstein;
  assert.match(pruefeStaffel(ohneSatz, folgen()).join("\n"), /"glutstein" fehlt der Satz/);
  assert.match(pruefeStaffel({ ...staffel, folgen: [staffel.folgen[0]] }, folgen()).join("\n"), /steht nicht in der Staffel/);
  assert.match(pruefeFolge(tag2()).join("\n"), /"kreide" wird nirgends gemerkt/, "Tag 2 allein kennt das Wissen von Tag 1 nicht");
});

test("harmlose Wörter mit 'tot' in der Mitte schlagen nicht an", () => {
  const f = kopie(tag1());
  f.knoten.berg.text.push("Der Kutscher aß ein Brot mit Butter und sprach von seinem Motto.");
  assert.deepEqual(pruefeFolge(f), []);
});

test("bei mehreren Kindern geht die Wahl reihum", () => {
  assert.deepEqual([0, 1, 2, 3].map(werIstDran), ["schwert", "schild", "laterne", "schwert"]);
});

test("erster Druck sagt an, zweiter Druck auf dieselbe Taste entscheidet", () => {
  const lauf = beginne(tag1());
  assert.deepEqual(druecke(lauf, "schwert"), { art: "nichts" }, "ohne Wahl bewirkt eine Taste nichts");
  schritt(lauf);
  const erste = druecke(lauf, "schwert");
  assert.equal(erste.art, "ansage");
  assert.equal(erste.sagt, tag1().knoten.bruecke.wahl.schwert.sagt);
  assert.equal(lauf.name, "bruecke");
  assert.equal(lauf.heute.size, 0, "die Ansage merkt noch nichts");
  // Eine andere Taste: wieder nur eine Ansage, und sie ist jetzt vorgemerkt.
  assert.equal(druecke(lauf, "laterne").art, "ansage");
  assert.equal(druecke(lauf, "schwert").art, "ansage", "nach dem Wechsel zählt der alte erste Druck nicht mehr");
  assert.deepEqual(druecke(lauf, "schwert"), { art: "entschieden", taste: "schwert", ziel: "bruecke_schwert" });
  assert.deepEqual([...lauf.heute], ["mut"]);
  assert.equal(lauf.vorgemerkt, null);
  assert.deepEqual(druecke(lauf, "hupe"), { art: "nichts" });
});

test("vorgemerkt gilt nicht für die nächste Wahl, und niemand drückt heißt abwarten (Gute Nacht: der ruhigste Weg)", () => {
  const nacht = beginne(tag1());
  schritt(nacht);
  assert.equal(schritt(nacht, undefined, { ohneWahl: true, guteNacht: true }), "bruecke_schild");
  const still = beginne(tag1());
  schritt(still);
  assert.equal(schritt(still, undefined, { ohneWahl: true }), "bruecke_warten");
  // Grübelnde Kinder nicht übergehen (14.12.2026): Ist eine Taste vorgemerkt, nimmt Kunibert sie, statt abzuwarten.
  const lauf = beginne(tag1());
  schritt(lauf);
  druecke(lauf, "laterne");
  assert.equal(ohneDruck(lauf.folge.knoten[lauf.name], { vorgemerkt: lauf.vorgemerkt }), "laterne");
  assert.equal(ohneDruck(lauf.folge.knoten[lauf.name], { vorgemerkt: lauf.vorgemerkt, guteNacht: true }), "schild", "Gute Nacht: wie bisher");
  assert.equal(schritt(lauf, undefined, { ohneWahl: true }), lauf.folge.knoten.bruecke.wahl.laterne.ziel);
  assert.equal(lauf.vorgemerkt, null);
  assert.deepEqual(lauf.tasten, ["laterne"]);
  assert.equal(lauf.bestaetigt, false, "Kunibert hat genommen, das Kind hat nicht bestätigt");
  const weiter = beginne(tag1());
  schritt(weiter);
  druecke(weiter, "schild");
  schritt(weiter, undefined, { ohneWahl: true });
  schritt(weiter);
  assert.equal(weiter.name, "wald");
  assert.equal(druecke(weiter, "schild").art, "ansage", "an der neuen Wahl ist der erste Druck wieder nur eine Ansage");
});

test("Zweimal drücken verständlich machen: „Drück noch einmal“ nach jeder Ansage, bis heute eine Wahl bestätigt ist", () => {
  const lauf = beginne(tag1());
  schritt(lauf);
  assert.deepEqual(druecke(lauf, "schild"), { art: "ansage", taste: "schild", sagt: lauf.folge.knoten.bruecke.wahl.schild.sagt, zweimal: true });
  assert.equal(druecke(lauf, "schwert").zweimal, true, "eine andere Taste: noch nichts bestätigt");
  assert.equal(nochmal(lauf) !== undefined && druecke(lauf, "schwert").zweimal, true);
  assert.equal(druecke(lauf, "schwert").art, "entschieden");
  assert.equal(lauf.bestaetigt, true);
  while (!lauf.folge.knoten[lauf.name].wahl) schritt(lauf);
  const taste = TASTEN.find((t) => lauf.folge.knoten[lauf.name].wahl[t]);
  assert.equal(druecke(lauf, taste).zweimal, false, "danach weiß das Kind es");
  assert.equal(beginne(tag1()).bestaetigt, false, "jeder Tag beginnt neu");
});

test("die Probe-Seite enthält Staffel und Folgen und keine offene Marke", async () => {
  const { baueProbe, fuerScript } = await import("./probe.mjs");
  const { readFileSync } = await import("node:fs");
  const vorlage = readFileSync(new URL("./probe-vorlage.html", import.meta.url), "utf8");
  const seite = baueProbe({ vorlage, staffel: ladeStaffel(), folgen: folgen(), fassung: "Test" });
  assert.doesNotMatch(seite, /__(FASSUNG|STAFFEL|FOLGEN)__/);
  assert.match(seite, /const FASSUNG = "Test";/);
  assert.ok(seite.includes(fuerScript(tag2().knoten.abend.text[0])));
  assert.equal(fuerScript("</script>"), '"\\u003c/script>"');
  assert.throws(() => baueProbe({ vorlage: "ohne Marken", staffel: ladeStaffel(), folgen: folgen(), fassung: "x" }), /genau einmal/);
  assert.throws(() => baueProbe({ vorlage, staffel: { ...ladeStaffel(), folgen: ["999-fehlt"] }, folgen: folgen(), fassung: "x" }), /Prüfung/);
});

test("Probe-Seite: Kopf, Tagesansage und Freigabe kommen aus den Daten, nicht fest aus Staffel 1", async () => {
  const { baueProbe } = await import("./probe.mjs");
  const { readFileSync } = await import("node:fs");
  const { staffeln: nummern, staffelOrte: orte, titelSatz } = await import("./folge.mjs");
  const vorlage = readFileSync(new URL("./probe-vorlage.html", import.meta.url), "utf8");
  assert.doesNotMatch(vorlage, /Der Drache am Berg|Staffel 1 ·|gibt es noch nicht/);
  for (const n of nummern()) {
    const s = ladeStaffel(orte(n).staffel), alle = alleFolgen(orte(n).folgen).map(ladeFolge);
    if (!alle.length) continue;
    const seite = baueProbe({ vorlage, staffel: s, folgen: alle, fassung: "x", nummer: n, davor: n > 1 ? ladeStaffel(orte(n - 1).staffel) : undefined });
    const daten = JSON.parse(/^const STAFFEL = (.*);$/m.exec(seite)[1]);
    assert.deepEqual([daten.nummer, daten.titel], [n, s.titel]);
    for (const f of alle) assert.equal(daten.ansagen[f.id], titelSatz(s, f));
  }
});

test("erspielt: die gespielten Wege liegen im Rahmen, immer dieselben, und jeder Tag jeder Staffel hält die Grenze der Klänge", async () => {
  const { erspielt, staffeln: nummern, staffelOrte: orte, mitnehmenVor: vor } = await import("./folge.mjs");
  for (const n of nummern()) {
    const s = ladeStaffel(orte(n).staffel), alle = alleFolgen(orte(n).folgen).map(ladeFolge);
    const eins = erspielt(s, alle, { mitgenommen: vor(n), laeufe: 300 });
    assert.deepEqual(eins, erspielt(s, alle, { mitgenommen: vor(n), laeufe: 300 }));
    assert.equal(eins.size, s.folgen.length);
    for (const [id, e] of eins) assert.ok(e.min > 0 && e.min <= e.max && e.klaenge <= MAX_KLAENGE_JE_WEG, id);
  }
  // Am ersten Tag von Staffel 1 gibt es kein Vorwissen: Jeder gespielte Weg ist einer aus wege().
  const zahlen = wege(tag1(), []).map((w) => w.woerter);
  const e = erspielt(ladeStaffel(), folgen(), { laeufe: 300 }).get(tag1().id);
  assert.ok(zahlen.includes(e.min) && zahlen.includes(e.max));
});

test("Wörter gegen den Kanon: schlägt an, auch mitten im Wort, und lässt harmlose Wörter durch", () => {
  // Jedes Wort steht in einem eigenen Absatz; die Prüfung meldet je Absatz.
  const gemeldet = (woerter) => {
    const alle = folgen().map((f) => structuredClone(f));
    Object.values(alle[0].knoten).find((x) => x.ende).text.push(...woerter.map((w) => `Da stand das Wort ${w} im Buch.`));
    return pruefeStaffel(ladeStaffel(), alle).flatMap((f) => /Wort "([^"]+)" passt nicht zum Kanon/.exec(f)?.[1] ?? []);
  };
  const schlimm = ["Blut", "blutig", "geblutet", "Drachenblut", "Nasenbluten", "tot", "mausetot", "tote", "totgeschlagen", "Totschlag", "Tod", "Todesangst", "todkrank", "tödlich", "töten", "sterben", "gestorben", "Mord", "Mörder", "ermordet", "Leiche", "umgebracht", "erschlagen", "ertrunken"];
  assert.deepEqual(gemeldet(schlimm), schlimm);
  assert.deepEqual(gemeldet(["Mordshunger", "Mordsspaß", "mordsmäßig", "Totem", "Sterbenswörtchen", "Blutbuche", "Blüte", "total", "Boot", "tosen", "Törtchen", "erschrocken", "Hammerschlag"]), []);
});

test("eine Datei mit einem Tippfehler im JSON wird beim Namen genannt", async () => {
  const { mkdtempSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join: verbinde, basename: letzter } = await import("node:path");
  const ort = mkdtempSync(verbinde(tmpdir(), "kunibert-json-"));
  writeFileSync(verbinde(ort, "001-x.json"), '{ "id": "001-x", }');
  assert.throws(() => ladeFolge(verbinde(ort, "001-x.json")), new RegExp(`^Error: ${letzter(ort)}/001-x\\.json: kein gültiges JSON`));
});

test("Lektorat vom 29.11.2026: die Schuppe ist nie zugleich in der Tasche und auf dem Fensterbrett", () => {
  for (const vorher of [[], TAG1_ALLES]) for (const w of wege(tag2(), vorher)) {
    const abend = absaetze(tag2().knoten.abend, new Set([...vorher, ...w.heute])).join(" ");
    const beimSchmied = w.heute.includes("sproede") && !w.heute.includes("schuppenschild") && !w.heute.includes("kasten");
    assert.equal(/legte er die Schuppe zurück/.test(abend), beimSchmied, w.tasten.join());
  }
  assert.ok(Object.values(tag2().knoten.schmiede_amboss.wahl).every((o) => typeof o.sagt === "string"));
  assert.equal(tag2().knoten.schmiede_amboss.wahl.schild.ziel, "schmiede_schild", "der Schild baut den Schild");
});

test("Noch einmal: der letzte erzählte Absatz der Wahl, danach wieder ansagen statt entscheiden", () => {
  const folge = {
    id: "001-x", titel: "x", freigabe: "entwurf", start: "a",
    knoten: {
      a: { text: ["Erster Absatz.", { text: "Hinweis mit Klang.", klang: "wind" }, { text: "Nie erzählt.", wenn: "fehlt" }], frage: "Was tut er?", ohne_wahl: "schwert", wahl: { schwert: { sagt: "Hauen.", ziel: "b" }, schild: { sagt: "Warten.", ziel: "b" } } },
      b: { text: ["Ende."], ende: true },
    },
  };
  const lauf = beginne(folge);
  assert.equal(druecke(lauf, "schwert").art, "ansage");
  assert.deepEqual(nochmal(lauf), { text: "Hinweis mit Klang.", klang: "wind", teile: [{ stimme: ERZAEHLER, text: "Hinweis mit Klang." }] });
  assert.equal(druecke(lauf, "schwert").art, "ansage"); // nach „Noch einmal“ sagt der erste Druck wieder an
  assert.equal(druecke(lauf, "schwert").art, "entschieden");
  assert.equal(nochmal(lauf), undefined); // am Ende steht keine Wahl an
  const stumm = beginne({ ...folge, knoten: { ...folge.knoten, a: { ...folge.knoten.a, text: [{ text: "Nie erzählt.", wenn: "fehlt" }] } } });
  assert.equal(nochmal(stumm), null); // nur die Frage
});

test("Was Kunibert dabeihat: nur Dinge, deren Wort er hat, und nur solche, die es auf der Karte gibt", () => {
  const staffel = { wissen: { kasten: "x", kreide: "y" }, dabei: [{ wenn: "kreide", text: "Kreide." }, { wenn: "seil", text: "Ein Seil." }, { wenn: "kasten", text: "Der Kasten." }] };
  const folge = { id: "001-x", start: "a", knoten: { a: { text: ["A."], merkt: ["kasten"], frage: "Was?", ohne_wahl: "schwert", wahl: { schwert: { sagt: "S.", ziel: "b" }, schild: { sagt: "T.", ziel: "b" } } }, b: { text: ["B."], ende: true } } };
  assert.deepEqual(dabei(beginne(folge, ["kreide", "seil"]), staffel), ["Kreide.", "Der Kasten."]);
  assert.deepEqual(dabei(beginne(folge), staffel), ["Der Kasten."]);
  // Ein Ding mit einem Wort aus der Staffel davor (N1205-1300-a, Teil 4): Es zählt, wenn das Wort mitkommen kann.
  const mitSattel = { ...staffel, dabei: [...staffel.dabei, { wenn: "pferd", text: "Ein Sattel." }] };
  assert.deepEqual(dabei(beginne(folge, ["pferd"]), mitSattel), ["Der Kasten."]);
  assert.deepEqual(dabei(beginne(folge, ["pferd"]), mitSattel, { mitgenommen: ["pferd"] }), ["Der Kasten.", "Ein Sattel."]);
  assert.deepEqual(dabei(beginne(folge), mitSattel, { mitgenommen: ["pferd"] }), ["Der Kasten."]);
  const echt = ladeStaffel();
  assert.deepEqual(pruefeStaffel(echt, alleFolgen().map(ladeFolge)), []);
  const kaputt = { ...echt, dabei: [{ wenn: "kreide", text: "Drei Stück Kreide, 3 Stück." }, { text: "Ohne Bedingung." }, { wenn: "kreide", text: "„Hallo“, sagt er." }] };
  const fehler = pruefeStaffel(kaputt, alleFolgen().map(ladeFolge)).join("\n");
  assert.match(fehler, /dabei 1: Ziffern/);
  assert.match(fehler, /dabei 2: wenn fehlt/);
  assert.match(fehler, /dabei 3: keine wörtliche Rede/);
});

test("staffel.mitnehmen: höchstens drei Wörter", () => {
  const echt = ladeStaffel();
  const zuViele = { ...echt, mitnehmen: ["pferd", "mut", "wiedergut", "bezahlt"] };
  assert.match(pruefeStaffel(zuViele, alleFolgen().map(ladeFolge)).join("\n"), /mitnehmen: höchstens 3/);
});

test("Im Takt drücken: drei Ausgänge, und die Prüfung verlangt Frage, zwei Absätze und drei verschiedene Ziele", () => {
  const takt = { frage: "Wann? Drück, wenn es so weit ist.", vorher: "Er schnuppert.", fenster: { text: "Er brüllt.", klang: "bruellen" }, frueh: "f", ziel: "z" };
  const folge = { id: "001-x", titel: "x", freigabe: "entwurf", start: "a", knoten: {
    a: { text: ["A."], weiter: "w", takt }, f: { text: ["F."], ende: true }, z: { text: ["Z."], ende: true }, w: { text: ["W."], ende: true } } };
  assert.deepEqual(pruefeFolge(folge, new Set(), { figuren: [], klaenge: ["bruellen"] }), []);
  for (const [ausgang, ziel] of [[TAKT.frueh, "f"], [TAKT.ziel, "z"], [TAKT.weiter, "w"], [undefined, "w"]]) {
    const lauf = beginne(folge);
    assert.equal(schritt(lauf, ausgang), ziel);
    assert.deepEqual(lauf.tasten, [ausgang ?? TAKT.weiter]);
  }
  assert.deepEqual(wege(folge).map((w) => w.tasten[0]).sort(), Object.values(TAKT).sort());
  const fehler = (k) => pruefeFolge({ ...folge, knoten: { ...folge.knoten, a: k } }, new Set(), { figuren: [], klaenge: ["bruellen"] }).join("\n");
  assert.match(fehler({ text: ["A."], takt, ende: true }), /takt geht nur mit weiter/);
  assert.match(fehler({ text: ["A."], weiter: "z", takt }), /drei verschiedene Ziele/);
  assert.match(fehler({ text: ["A."], weiter: "w", takt: { ...takt, frage: "" } }), /takt.frage fehlt/);
  assert.match(fehler({ text: ["A."], weiter: "w", takt: { ...takt, fenster: { text: "Brüllt.", wenn: "x" } } }), /keine Bedingung/);
  assert.match(fehler({ text: ["A."], weiter: "w", takt: { ...takt, vorher: { text: "Es dröhnt.", klang: "donner" } } }), /Klang "donner"/);
});

// --- Karte Format 5: Nachfrage je Wahl und Gute Nacht als Bedingung (Punkt N1130-2323-a) ---

test("Nachfrage: eigener Text je Wahl, sonst die Frage; die Prüfung behandelt sie wie die Frage", () => {
  assert.deepEqual(pruefeStaffel(staffel5, [folge5]), []);
  assert.equal(nachfrage(folge5.knoten.tor), NACHFRAGE);
  assert.equal(nachfrage(folge5.knoten.brunnen), folge5.knoten.brunnen.frage, "ohne eigene Nachfrage kommt die Frage noch einmal");
  // „Noch einmal“ bleibt beim letzten Absatz (danach sagt der Abspieler die Frage, nie die Nachfrage).
  const lauf = beginne(folge5);
  assert.equal(nochmal(lauf).text, "Das Tor knarrte leise.");
  // Die Nachfrage ändert keinen Weg: Mit und ohne sie gibt es dieselben Wege mit denselben Wörtern.
  const ohne = kopie(folge5);
  delete ohne.knoten.tor.nachfrage;
  assert.deepEqual(wege(ohne), wege(folge5));
  const fehler = (aendere) => { const f = kopie(folge5); aendere(f.knoten); return pruefeFolge(f, new Set(["kreide"]), { figuren: ["kunibert"], klaenge: ["wind"] }).join("\n"); };
  assert.equal(fehler(() => {}), "");
  assert.match(fehler((k) => { k.hof.nachfrage = "Na?"; }), /Knoten hof: nachfrage gibt es nur an einer Wahl/);
  assert.match(fehler((k) => { k.abend.nachfrage = "Na?"; }), /Knoten abend: nachfrage gibt es nur an einer Wahl/);
  assert.match(fehler((k) => { k.tor.nachfrage = "Na? Zum 2. Mal: Was tut er?"; }), /Knoten tor, nachfrage: Ziffern/);
  assert.match(fehler((k) => { k.tor.nachfrage = "Na? Oder ist er tot?"; }), /Knoten tor, nachfrage: Wort "tot" passt nicht zum Kanon/);
  assert.match(fehler((k) => { k.tor.nachfrage = "Na? ".repeat(41); }), new RegExp(`Nachfrage länger als ${MAX_NACHFRAGE} Zeichen`));
  assert.equal(fehler((k) => { k.tor.nachfrage = "x".repeat(MAX_NACHFRAGE); }), "");
  assert.match(fehler((k) => { k.tor.nachfrage = "  "; }), /nachfrage ist leer/);
  assert.match(fehler((k) => { k.tor.nachfrage = 7; }), /nachfrage ist leer/);
});

test("Gute Nacht als Bedingung: gilt genau im Gute-Nacht-Modus, auch verschachtelt", () => {
  const w = new Set(["a"]);
  const tag = {}, nacht = { guteNacht: true };
  assert.equal(GUTE_NACHT, "gute_nacht");
  assert.equal(gilt("gute_nacht", w), false, "ohne Angabe läuft der Tag ohne Gute Nacht");
  assert.equal(gilt("gute_nacht", w, tag), false);
  assert.equal(gilt("gute_nacht", w, nacht), true);
  assert.equal(gilt("gute_nacht", new Set(["gute_nacht"])), false, "es ist kein Wissen: Ein Wort dieses Namens zählt nicht");
  assert.equal(gilt({ nicht: "gute_nacht" }, w), true);
  assert.equal(gilt({ nicht: "gute_nacht" }, w, nacht), false);
  assert.equal(gilt({ alle: ["a", "gute_nacht"] }, w, nacht), true);
  assert.equal(gilt({ alle: ["a", "gute_nacht"] }, w, tag), false);
  assert.equal(gilt({ alle: ["b", "gute_nacht"] }, w, nacht), false);
  assert.equal(gilt({ eins: ["b", "gute_nacht"] }, w, nacht), true);
  assert.equal(gilt({ eins: ["b", "gute_nacht"] }, w, tag), false);
  assert.equal(gilt({ anzahl: 2, von: ["a", "b", "gute_nacht"] }, w, nacht), true);
  assert.equal(gilt({ anzahl: 2, von: ["a", "b", "gute_nacht"] }, w, tag), false);
  assert.equal(gilt({ nicht: { eins: ["b", { nicht: "gute_nacht" }] } }, w, nacht), true);
  assert.equal(gilt({ alle: ["a", "gute_nacht"] }, w, { guteNacht: "ja" }), false, "nur true schaltet den Modus ein");
  assert.equal(fragtNachModus({ alle: ["a", { nicht: "gute_nacht" }] }), true);
  assert.equal(fragtNachModus({ alle: ["a", { nicht: "b" }] }), false);
});

test("Gute Nacht im Lauf: Absätze richten sich nach dem Modus, die Wege und das Wissen nie", () => {
  const tor = folge5.knoten.tor;
  // Ohne Modus (bestehende Aufrufe): wie ohne Gute Nacht.
  assert.deepEqual(absaetze(tor), ["Kunibert stand vor dem alten Tor.", NICHT_NACHT, "Das Tor knarrte leise."]);
  assert.deepEqual(absaetze(tor, new Set(), { guteNacht: true }), ["Kunibert stand vor dem alten Tor.", NUR_NACHT, "Über dem Tor hing ein Wappen."]);
  assert.deepEqual(absaetze(tor, new Set(["kreide"])), ["Kunibert stand vor dem alten Tor.", NICHT_NACHT, "Das Tor knarrte leise."]);
  assert.deepEqual(absaetze(tor, new Set(["kreide"]), { guteNacht: true }),
    ["Kunibert stand vor dem alten Tor.", NUR_NACHT, "Die Kreide blieb heute in der Tasche.", "Das Tor knarrte leise.", "Über dem Tor hing ein Wappen."]);
  assert.deepEqual(absaetzeMitTon(tor, new Set(), { guteNacht: true }).map((a) => a.klang), [undefined, "wind", undefined]);
  assert.deepEqual(absaetzeMitTon(tor).map((a) => a.text), absaetze(tor));

  // Der Lauf kennt den Modus. Bestehende Aufrufe ohne Modus bleiben gültig.
  const tags = beginne(folge5, ["kreide"]);
  const nachts = beginne(folge5, ["kreide"], { guteNacht: true });
  assert.equal(tags.guteNacht, false);
  assert.equal(nachts.guteNacht, true);
  assert.equal(beginne(folge5, [], {}).guteNacht, false);
  assert.ok(absaetzeImLauf(tags).includes(NICHT_NACHT) && !absaetzeImLauf(tags).includes(NUR_NACHT));
  assert.ok(absaetzeImLauf(nachts).includes(NUR_NACHT) && !absaetzeImLauf(nachts).includes(NICHT_NACHT));
  assert.deepEqual(absaetzeMitTonImLauf(nachts).map((a) => a.text), absaetzeImLauf(nachts));

  // Niemand drückt: tags wartet Kunibert ab, nachts entscheidet er selbst (ohne_wahl), ohne dass jemand den Modus mitgibt.
  assert.equal(schritt(tags, undefined, { ohneWahl: true }), "gewartet");
  assert.equal(schritt(nachts, undefined, { ohneWahl: true }), "geduckt");
  schritt(tags); schritt(nachts);
  assert.equal(tags.name, "brunnen");
  assert.equal(nachts.name, "brunnen");
  // „Noch einmal“ wiederholt den Absatz, der in diesem Modus erzählt wurde.
  assert.equal(nochmal(tags).text, "Die Sonne stand hoch über dem Hof.");
  assert.equal(nochmal(nachts).text, "Der Mond stand schon über dem Hof.");
  schritt(tags, undefined, { ohneWahl: true }); schritt(nachts, undefined, { ohneWahl: true });
  while (!folge5.knoten[tags.name].ende) schritt(tags);
  while (!folge5.knoten[nachts.name].ende) schritt(nachts);
  assert.deepEqual(tags.tasten, [WARTEN, WARTEN]);
  assert.deepEqual(nachts.tasten, ["schild", "laterne"]);
  assert.deepEqual(absaetzeImLauf(nachts), ["Kunibert ging nach Hause.", "Im Dorf brannte kein Licht mehr.", "Der Tag war aus."]);
  assert.deepEqual(absaetzeImLauf(tags), ["Kunibert ging nach Hause.", "Der Tag war aus."]);

  // Kein Wissen: nicht in dem, was Kunibert weiß, nicht im Stand, nicht in "gefragt" und nicht in „noch ohne Wirkung“.
  assert.ok(!wissen(nachts).has(GUTE_NACHT) && !nachts.heute.has(GUTE_NACHT));
  assert.deepEqual([...nachts.heute].sort(), ["geduckt"]);
  assert.deepEqual(tagBeenden(leererStand(), nachts), { tage: { [folge5.id]: ["geduckt"] } });
  assert.ok(!gefragt(folge5).has(GUTE_NACHT));
  assert.deepEqual([...gefragt(folge5)].sort(), ["geduckt", "hinueber", "kreide"]);
  assert.ok(!merkbar(folge5).has(GUTE_NACHT));
  assert.deepEqual(ohneWirkung(staffel5, [folge5]), ["gewartet"]);
  assert.deepEqual(dabei(beginne(folge5, ["kreide"], { guteNacht: true }), staffel5), ["Ein Stück Kreide."]);

  // wege() und die Wortzahlen rechnen ohne Gute Nacht: Kein Weg zählt einen Absatz mit, der nur bei Gute Nacht kommt.
  const alle = wege(folge5);
  assert.equal(alle.length, 12); // 4 am Tor (drei Tasten, Abwarten) mal 3 am Brunnen
  const still = alle.find((x) => x.tasten.join() === `${WARTEN},${WARTEN}`);
  const zaehle = (lauf) => { let n = 0; const l = beginne(folge5, [], { guteNacht: lauf }); for (;;) { n += absaetzeImLauf(l).join(" ").split(/\s+/).length; if (folge5.knoten[l.name].ende) return n; schritt(l, folge5.knoten[l.name].wahl ? WARTEN : undefined); } };
  assert.equal(still.woerter, zaehle(false));
  assert.notEqual(zaehle(true), zaehle(false), "bei Gute Nacht klingt derselbe Weg anders");
});

test("Gute Nacht als Bedingung: nur in Absätzen; Weiche, dabei, wissen und merkt lehnt die Prüfung ab", () => {
  const namen = { figuren: ["kunibert"], klaenge: ["wind"] };
  const fehler = (aendere) => { const f = kopie(folge5); aendere(f.knoten); return pruefeFolge(f, new Set(["kreide"]), namen).join("\n"); };
  // Im Absatz erlaubt, auch allein und ohne dass jemand das Wort merkt.
  assert.equal(fehler((k) => { k.hof.text.push({ wenn: "gute_nacht", text: "Still war es." }); }), "");
  assert.equal(fehler((k) => { k.hof.text.push({ wenn: { nicht: { eins: ["gute_nacht", "geduckt"] } }, text: "Still war es." }); }), "");
  // In einer Weiche nie, auch nicht verschachtelt: Die Wege hängen nicht vom Modus ab.
  assert.match(fehler((k) => { k.weiche.weiche[0].wenn = "gute_nacht"; }), /Knoten weiche, Weiche 1: "gute_nacht" gilt nur in der Bedingung eines Absatzes/);
  assert.match(fehler((k) => { k.weiche.weiche[0].wenn = { alle: ["geduckt", { nicht: "gute_nacht" }] }; }), /Weiche 1: "gute_nacht" gilt nur/);
  // In den Absätzen eines Takts gibt es gar keine Bedingung.
  // Kein Wissen: merken kann man es nicht (Knoten, Taste, Abwarten).
  assert.match(fehler((k) => { k.hof.merkt = "gute_nacht"; }), /merkt: "gute_nacht" ist kein Wissen/);
  assert.match(fehler((k) => { k.tor.wahl.schwert.merkt = ["gute_nacht"]; }), /merkt: "gute_nacht" ist kein Wissen/);
  assert.match(fehler((k) => { k.tor.warten.merkt = ["gewartet", "gute_nacht"]; }), /merkt: "gute_nacht" ist kein Wissen/);
  // Staffel: nicht in dabei, nicht als Wort in wissen.
  const staffelFehler = (aendere) => { const s = kopie(staffel5); aendere(s); return pruefeStaffel(s, [folge5]).join("\n"); };
  assert.equal(staffelFehler(() => {}), "");
  assert.match(staffelFehler((s) => { s.dabei[0].wenn = "gute_nacht"; }), /staffel.dabei 1: "gute_nacht" gilt nur in der Bedingung eines Absatzes/);
  assert.match(staffelFehler((s) => { s.dabei[1].wenn = { alle: ["geduckt", { nicht: "gute_nacht" }] }; }), /staffel.dabei 2: "gute_nacht" gilt nur/);
  assert.match(staffelFehler((s) => { s.wissen.gute_nacht = "Es ist Nacht."; }), /staffel.wissen: "gute_nacht" ist kein Wissen/);
});

test("Probe-Seite: Nachfrage beim ersten „Niemand drückt“ und ein Knopf für Gute Nacht, ohne neue fremde Quellen", async () => {
  const { baueProbe } = await import("./probe.mjs");
  const { readFileSync } = await import("node:fs");
  const vorlage = readFileSync(new URL("./probe-vorlage.html", import.meta.url), "utf8");
  const seite = baueProbe({ vorlage, staffel: staffel5, folgen: [folge5], fassung: "Test" });
  assert.ok(seite.includes(JSON.stringify(NACHFRAGE)), "die Nachfrage steht in den Daten der Seite");
  assert.match(vorlage, /id="gute-nacht" aria-pressed="false"[^>]*>Gute Nacht: aus</);
  assert.match(vorlage, /k\.nachfrage !== undefined \? k\.nachfrage : k\.frage/);
  assert.match(vorlage, /bed === "gute_nacht" \? guteNacht : w\.has\(bed\)/);
  // Der feste Satz ist derselbe wie am Gerät; die Seite erfindet keinen neuen.
  const { KUNIBERT_ENTSCHEIDET } = await import("./ton.mjs");
  assert.ok(vorlage.includes(`const KUNIBERT_ENTSCHEIDET = ${JSON.stringify(KUNIBERT_ENTSCHEIDET)};`));
  const { ZWEITER_DRUCK_SATZ } = await import("./ton.mjs");
  assert.ok(vorlage.includes(`const ZWEITER_DRUCK_SATZ = ${JSON.stringify(ZWEITER_DRUCK_SATZ)};`));
  assert.match(vorlage, /if \(vorgemerkt\) waehle\(vorgemerkt, false\);/, "eine vorgemerkte Taste nimmt Kunibert, wie am Gerät");
  // Keine fremden Quellen (seit 22.12.2026 auch keine Schrift mehr von Google): Die Seite läuft ohne Netz.
  assert.deepEqual([...vorlage.matchAll(/(?:https?:)?\/\/[a-z0-9-]+\.[a-z]{2,}/gi)].map((m) => m[0]), []);
});

// --- Regeln der Prüfung, die am Gerät vor Stille, Sackgassen und einem unruhigen Ende schützen ---
// Bis 01.12.2026 hatte keiner dieser Fälle einen Test. Sie laufen an der Test-Folge, nicht an den echten Folgen.

test("die Prüfung findet Stille, Sackgassen und ein unruhiges Ende", () => {
  const namen = { figuren: Object.keys(staffel5.figuren), klaenge: Object.keys(staffel5.klaenge) };
  assert.deepEqual(pruefeFolge(folge5, new Set(), namen), []);
  const lang = "Kunibert ging und ging. ".repeat(30);
  const faelle = [
    // Stille: Es gäbe nichts zu erzählen, zu fragen oder anzusagen.
    ["kein Text", (f) => { f.knoten.hof.text = []; }, /Knoten hof: text fehlt/],
    ["leerer Absatz", (f) => { f.knoten.hof.text.push("  "); }, /Knoten hof: leerer Absatz/],
    ["Absatz ohne Text", (f) => { f.knoten.hof.text.push({ wenn: "kreide" }); }, /Knoten hof: leerer Absatz/],
    ["Frage fehlt", (f) => { delete f.knoten.tor.frage; }, /Knoten tor: frage fehlt/],
    ["Ansage fehlt", (f) => { delete f.knoten.tor.wahl.schild.sagt; }, /Knoten tor, Taste schild: sagt fehlt/],
    // Sackgassen: Der Tag käme nie am Abend an.
    ["Start ins Leere", (f) => { f.start = "nirgends"; }, /start zeigt auf keinen Knoten/],
    ["weiter ins Leere", (f) => { f.knoten.hof.weiter = "nirgends"; }, /Knoten hof: weiter zeigt auf keinen Knoten/],
    ["Weiche ins Leere", (f) => { f.knoten.weiche.weiche[0].ziel = "nirgends"; }, /Knoten weiche, Weiche 1: ziel zeigt auf keinen Knoten/],
    ["Weiche ohne Bedingung", (f) => { delete f.knoten.weiche.weiche[0].wenn; }, /Knoten weiche, Weiche 1: Bedingung fehlt/],
    ["Weiche mit einem Weg", (f) => { f.knoten.weiche.weiche = [{ ziel: "abend" }]; }, /eine Weiche braucht mindestens zwei Wege/],
    ["Taste, die es nicht gibt", (f) => { f.knoten.tor.wahl.helm = { sagt: "Den Helm aufsetzen.", ziel: "hof" }; }, /Knoten tor: unbekannte Taste helm/],
    // Das Ende ist ruhig: Der Schluss kommt immer, und er fragt nicht, auch nicht in einer Rede.
    ["Schluss mit Bedingung", (f) => { f.knoten.abend.text.push({ wenn: "kreide", text: "Die Kreide lag auf dem Tisch." }); }, /Knoten abend: der letzte Absatz darf keine Bedingung haben/],
    ["Frage in einer Rede am Schluss", (f) => { f.knoten.abend.text.push({ text: "„Und morgen?“", stimmen: ["kunibert"] }); }, /Knoten abend: das Ende fragt nicht nach/],
    // Vorgelesen: nichts zu Langes, keine Ziffern und kein Wort gegen den Kanon, auch nicht in Frage und Ansage.
    ["Absatz zu lang", (f) => { f.knoten.hof.text.push(lang); }, /Knoten hof: Absatz länger als/],
    ["Ansage zu lang", (f) => { f.knoten.tor.wahl.schild.sagt = lang.slice(0, 130); }, /Taste schild: Ansage länger als/],
    ["Ziffern in der Frage", (f) => { f.knoten.tor.frage = "Welcher der 3 Wege?"; }, /Knoten tor, frage: Ziffern/],
    ["Wort gegen den Kanon in der Ansage", (f) => { f.knoten.tor.wahl.schild.sagt = "Den Drachen töten."; }, /Knoten tor, Taste schild: Wort "töten"/],
    // Ohne Figur oder Klang aus der Staffel gäbe es für die Stelle keinen Ton.
    ["Rede ohne Figur", (f) => { f.knoten.hof.text.push("„Hallo“, sagte er."); }, /Knoten hof: 1 wörtliche Reden, aber 0 Stimmen/],
    ["fremde Figur", (f) => { f.knoten.hof.text.push({ text: "„Hallo“, sagte er.", stimmen: ["zauberer"] }); }, /Figur "zauberer" steht nicht in staffel.figuren/],
    ["fremder Klang", (f) => { f.knoten.hof.text.push({ text: "Es donnerte.", klang: "donner" }); }, /Klang "donner" steht nicht in staffel.klaenge/],
    ["Wort gegen den Kanon im Titel", (f) => { f.titel = "Der Tod des Drachen"; }, /titel: Wort "Tod"/],
    ...["Er ist gestorben.", "Die Wunde hat geblutet.", "Es war tödlich kalt.", "Der Mörder kam.", "Er lief um sein Leben, zu Tode erschrocken."].map((t, i) => [`Wort gegen den Kanon ${i + 1}`, (f) => { f.knoten.hof.text.push(t); }, /Knoten hof: Wort ".+" passt nicht zum Kanon/]),
    ["Kopf der Datei", (f) => { f.id = "tag-eins"; f.titel = " "; }, /id fehlt[\s\S]*titel fehlt/],
  ];
  for (const [name, kaputt, muster] of faelle) {
    const f = kopie(folge5);
    kaputt(f);
    assert.match(pruefeFolge(f, new Set(), namen).join("\n"), muster, name);
  }
  // Die Staffel: Jede Folge hat ihre Datei, und „Was Kunibert dabeihat“ bleibt eine kurze Liste gesprochener Dinge.
  const staffelFaelle = [
    ["Folge zweimal genannt", (s) => { s.folgen.push(s.folgen[0]); }, /staffel\.folgen nennt eine Folge zweimal/],
    ["Datei fehlt", (s) => { s.folgen.push("002-fehlt"); }, /Staffel nennt 002-fehlt, die Datei fehlt/],
    ["Satz zum Wissen leer", (s) => { s.wissen.kreide = " "; }, /für "kreide" fehlt der Satz in staffel.wissen/],
    ["dabei ist keine Liste", (s) => { s.dabei = { text: "Ein Ding." }; }, /staffel.dabei: eine Liste/],
    ["zu viele Dinge", (s) => { s.dabei = Array.from({ length: MAX_DABEI + 1 }, () => ({ wenn: "kreide", text: "Ein Ding." })); }, /staffel.dabei: eine Liste mit höchstens/],
    ["Ding ohne Text", (s) => { s.dabei = [{ wenn: "kreide" }]; }, /staffel.dabei 1: text fehlt/],
    ["Ding zu lang", (s) => { s.dabei = [{ wenn: "kreide", text: lang.slice(0, 130) }]; }, /staffel.dabei 1: länger als/],
    ["Ding mit Rede", (s) => { s.dabei = [{ wenn: "kreide", text: "„Ein Ding.“" }]; }, /staffel.dabei 1: keine wörtliche Rede/],
    ["Ding mit Ziffer", (s) => { s.dabei = [{ wenn: "kreide", text: "3 Dinge." }]; }, /staffel.dabei 1: Ziffern/],
    ["Ding ohne Bedingung", (s) => { s.dabei = [{ text: "Ein Ding." }]; }, /staffel.dabei 1: wenn fehlt/],
  ];
  for (const [name, kaputt, muster] of staffelFaelle) {
    const s = kopie(staffel5);
    kaputt(s);
    assert.match(pruefeStaffel(s, [folge5]).join("\n"), muster, name);
  }
  assert.match(pruefeStaffel(staffel5, [folge5, kopie(folge5)]).join("\n"), /zwei Dateien mit derselben ID/);
});

test("Format 6: KI-Hinweis, Titel zum Noch-einmal-Hören, Rückblick und zuletzt gespielter Tag", async () => {
  const { kiHinweis, titelSatz, rueckblick, zuletztGespielt, pruefeStaffel: pruefe, ladeStaffel: lade, alleFolgen: alle, ladeFolge: lf } = await import("./folge.mjs");
  const { KI_HINWEIS_TAG_1, KI_HINWEIS_JEDER_TAG } = await import("./ki-hinweis.mjs");
  const st = lade();
  const fo = alle().map(lf);
  assert.equal(kiHinweis(st, st.folgen[0]), KI_HINWEIS_TAG_1);
  assert.equal(kiHinweis(st, st.folgen[1]), KI_HINWEIS_JEDER_TAG);
  assert.equal(titelSatz(st, fo[1]), "Es ist Herbst im Tal. Tag zwei: Was im Berg glüht.");
  assert.equal(titelSatz(st, { id: "999-fremd", titel: "X" }), null);
  assert.equal(titelSatz({ folgen: ["004-x"] }, { id: "004-x", titel: "Wer hilft?" }), "Tag eins: Wer hilft?");
  // Jeder freigegebene Tag hat einen Rückblick aus drei Sätzen.
  for (const f of fo.filter((x) => x.freigabe === "freigegeben")) assert.equal(rueckblick(st, f.id).length, 3, f.id);
  assert.deepEqual(rueckblick(st, "999-fremd"), []);
  assert.equal(zuletztGespielt(st, { tage: {} }), null);
  assert.equal(zuletztGespielt(st, { tage: { [st.folgen[0]]: [], [st.folgen[1]]: [] } }), st.folgen[1]);
  // Die Prüfung lehnt Ziffern, wörtliche Rede, fremde Folgen und zu viele Sätze ab.
  const mit = (rb) => pruefe({ ...st, rueckblick: rb }, fo).filter((e) => e.startsWith("staffel.rueckblick"));
  assert.deepEqual(mit(st.rueckblick), []);
  assert.ok(mit({ [st.folgen[0]]: ["Er fand 3 Schuppen."] }).some((e) => /Ziffern/.test(e)));
  assert.ok(mit({ [st.folgen[0]]: ["„Halt“, rief er."] }).length > 0);
  assert.ok(mit({ "999-fremd": ["Ein Satz."] }).some((e) => /keine Folge/.test(e)));
  assert.ok(mit({ [st.folgen[0]]: Array(9).fill("Ein Satz.") }).length > 0);
  assert.ok(mit({ [st.folgen[0]]: [] }).length > 0);
});

// Mehrere Staffeln (N1205-1300-a): wo die Dateien liegen und welche Staffel die Werkzeuge ohne --staffel nehmen.
test("Staffeln: Orte, Nummern, aktuelle Staffel und --staffel", async () => {
  const { mkdtempSync, writeFileSync, mkdirSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join: verbinde } = await import("node:path");
  const { staffelOrte, staffeln, aktuelleStaffel, aktuelleStaffelMitFolgen, staffelAus, alleFolgen: alle } = await import("./folge.mjs");
  const echt = staffelOrte(1);
  assert.equal(echt.staffel, STAFFEL_DATEI_ECHT);
  assert.equal(echt.folgen, FOLGEN_ORDNER_ECHT);
  assert.ok(staffeln().includes(1));
  assert.throws(() => staffelOrte(0), /ganze Zahl/);
  const wurzel = mkdtempSync(verbinde(tmpdir(), "staffeln-"));
  try {
    assert.deepEqual(staffeln(wurzel), []);
    assert.equal(aktuelleStaffel(wurzel), 1);
    writeFileSync(verbinde(wurzel, "staffel-1.json"), "{}");
    writeFileSync(verbinde(wurzel, "staffel-1-alt.json"), "{}");   // keine Staffel
    writeFileSync(verbinde(wurzel, "staffel-2.json"), "{}");
    assert.deepEqual(staffeln(wurzel), [1, 2]);
    assert.equal(aktuelleStaffel(wurzel), 2);
    const zwei = staffelAus([], wurzel);
    assert.equal(zwei.nummer, 2);
    assert.equal(zwei.folgen, verbinde(wurzel, "folgen-2"));
    assert.equal(zwei.geruest, verbinde(wurzel, "geruest-2"));
    assert.equal(staffelAus(["--staffel", "1"], wurzel).folgen, verbinde(wurzel, "folgen"));
    assert.equal(staffelAus(["--tag", "3", "--staffel=1"], wurzel).nummer, 1);
    assert.throws(() => staffelAus(["--staffel=9"], wurzel), /Staffel 9 gibt es nicht/);
    assert.throws(() => staffelAus(["--staffel", "3"], wurzel), /Staffel 3 gibt es nicht \(es gibt: 1, 2\)/);
    assert.throws(() => staffelAus(["--staffel"], wurzel), /braucht eine Nummer/);
    assert.throws(() => staffelAus(["--staffel", "x"], wurzel), /braucht eine Nummer/);
    // Werkzeuge, die Folgen abspielen, nehmen ohne --staffel die höchste Staffel, in der schon eine Folge steht.
    assert.equal(aktuelleStaffelMitFolgen(wurzel), 1);
    assert.equal(staffelAus([], wurzel, { mitFolgen: true }).nummer, 1);
    writeFileSync(verbinde(wurzel, "staffel-1.json"), JSON.stringify({ folgen: ["001-a"] }));
    writeFileSync(verbinde(wurzel, "staffel-2.json"), JSON.stringify({ folgen: [] }));
    assert.equal(staffelAus([], wurzel, { mitFolgen: true }).nummer, 1);
    assert.equal(staffelAus([], wurzel).nummer, 2);
    assert.equal(staffelAus(["--staffel", "2"], wurzel, { mitFolgen: true }).nummer, 2);
    writeFileSync(verbinde(wurzel, "staffel-2.json"), JSON.stringify({ folgen: ["001-b"] }));
    assert.equal(staffelAus([], wurzel, { mitFolgen: true }).nummer, 2);
    // Eine neue Staffel hat noch keinen Ordner für Folgen: keine Folgen, kein Fehler.
    assert.deepEqual(alle(zwei.folgen), []);
    mkdirSync(zwei.folgen);
    writeFileSync(verbinde(zwei.folgen, "001-a.json"), "{}");
    assert.deepEqual(alle(zwei.folgen), [verbinde(zwei.folgen, "001-a.json")]);
  } finally {
    rmSync(wurzel, { recursive: true, force: true });
  }
});

// Jede Staffel im Repo: Prüfung ohne Fehler, IDs über alle Staffeln verschieden, und zu jeder Staffel ein Plan in docs/
// (ap.py lage liest die Staffel der Werkstatt aus den Plänen, die Werkzeuge aus staffel-<n>.json: beide müssen passen).
test("Staffeln im Repo: jede gültig, IDs verschieden, Plan und Datei passen zusammen", async () => {
  const { readdirSync: liste } = await import("node:fs");
  const { staffeln: alleNummern, staffelOrte: orte, mitnehmenVor: vor } = await import("./folge.mjs");
  const nummern = alleNummern();
  assert.equal(nummern[0], 1);
  const ids = new Map();
  for (const n of nummern) {
    const o = orte(n);
    const fs = alleFolgen(o.folgen).map(ladeFolge);
    assert.deepEqual(pruefeStaffel(ladeStaffel(o.staffel), fs, { mitgenommen: vor(n) }), [], `Staffel ${n}`);
    for (const f of fs) {
      assert.ok(!ids.has(f.id), `${f.id} steht in Staffel ${ids.get(f.id)} und in Staffel ${n}`);
      ids.set(f.id, n);
    }
  }
  const plaene = liste(new URL("../docs/", import.meta.url))
    .map((d) => /^Abenteuer-Staffel-([1-9]\d*)\.md$/.exec(d)?.[1]).filter(Boolean).map(Number).sort((a, b) => a - b);
  assert.deepEqual(plaene, nummern, "docs/Abenteuer-Staffel-<n>.md und abenteuer/staffel-<n>.json");
});

// Die Wirtin stellt die Suppe hin und fragt nichts (docs/Kunibert-Bogen.md, Faden 1). Ihre erste Frage kommt erst am
// letzten Abend von Staffel 4; bis dahin hat keine Rede von ihr ein Fragezeichen, auch nicht in den Gerüsten.
test("Die Wirtin fragt nie: vor Staffel 4, Tag 7 hat keine Rede von ihr ein Fragezeichen", async () => {
  const { existsSync } = await import("node:fs");
  const { staffeln: alleNummern, staffelOrte: orte, teile: inTeilen } = await import("./folge.mjs");
  const fragen = (f, wo) => Object.entries(f.knoten).flatMap(([name, k]) =>
    [...[k.text ?? []].flat(), ...[k.takt?.vorher, k.takt?.fenster].filter(Boolean)].flatMap(inTeilen)
      .filter((t) => t.stimme === "wirtin" && t.text.includes("?"))
      .map((t) => `${wo}, Tag ${Number(f.id.slice(0, 3))}, Knoten ${name}: ${t.text}`));
  const gefunden = [];
  let reden = 0;
  for (const n of alleNummern().filter((x) => x <= 4)) {
    const o = orte(n);
    for (const [art, ordner] of [["", o.folgen], [" (Gerüst)", o.geruest]]) {
      if (!existsSync(ordner)) continue;
      for (const f of alleFolgen(ordner).map(ladeFolge)) {
        if (n === 4 && Number(f.id.slice(0, 3)) >= 7) continue;
        gefunden.push(...fragen(f, `Staffel ${n}${art}`));
        reden += JSON.stringify(f).split('"wirtin"').length - 1;
      }
    }
  }
  assert.ok(reden > 50, `nur ${reden} Reden der Wirtin gefunden: Heißt ihre Stimme noch „wirtin“?`);
  assert.deepEqual(gefunden, [], "Die Wirtin fragt nie (docs/Kunibert-Bogen.md, Faden 1): Mach daraus einen Aussagesatz");
  // Der Test schlägt an: bei ihr, aber nicht bei anderen.
  const probe = { id: "002-probe", knoten: { abend: { text: [{ text: "„Noch Suppe?“, fragte die Wirtin. „Gibt es Brot?“, fragte Kunibert.", stimmen: ["wirtin", "kunibert"] }] } } };
  assert.deepEqual(fragen(probe, "Staffel 1"), ["Staffel 1, Tag 2, Knoten abend: „Noch Suppe?“"]);
});

// --- Musik und Klänge je Weg (Teil 3, 07.12.2026) ---

// Verlangt für freigegebene Tage: Ein Entwurf, der vor Teil 3 begonnen hat, bekommt das Morgenlied spätestens mit der
// Freigabe (Station 2 der Werkstatt). So bricht ein offener Entwurf nicht `main`.
test("Musik: jeder freigegebene Tag fängt mit dem Morgenlied an und hört mit dem Abendlied auf", () => {
  assert.deepEqual([...MUSIK], ["morgenlied", "abendlied", "aufbruch", "berg_kalt"]);
  assert.ok(istMusik("morgenlied.2") && !istMusik("hahn") && !istMusik(undefined));
  const klaenge = Object.keys(ladeStaffel().klaenge);
  for (const m of MUSIK) assert.ok(klaenge.includes(m), m);
  for (const f of folgen().filter((x) => x.freigabe === "freigegeben")) {
    for (const w of wege(f, [])) {
      assert.equal(w.klaenge[0], "morgenlied", `${f.id} ${w.tasten}`);
      assert.equal(w.klaenge.at(-1), "abendlied", `${f.id} ${w.tasten}`);
      assert.equal(w.klaenge.filter((k) => k === "morgenlied").length, 1);
    }
  }
});

test("Klänge je Weg: höchstens sieben; Tag 1 ohne Wind am Spalt, Tag 2 mit dem Pferd beim Köhler", () => {
  assert.equal(MAX_KLAENGE_JE_WEG, 7);
  for (const f of folgen()) for (const w of [...wege(f, []), ...wege(f, TAG1_ALLES)]) assert.ok(w.klaenge.length <= 7, `${f.id} ${w.tasten}: ${w.klaenge}`);
  assert.ok(!tag1().knoten.berg_schwert.text.some((a) => a.klang === "wind"));
  assert.ok(tag2().knoten.koehler.text.some((a) => a.wenn === "pferd" && a.klang === "pferd"));
  // Zu viele Klänge auf einem Weg meldet die Prüfung der Staffel.
  const staffel = ladeStaffel();
  const alle = folgen();
  const zuViel = kopie(alle[0]);
  for (let i = 0; i < 4; i++) zuViel.knoten.morgen.text.push({ text: "Etwas blubberte.", klang: "topf" });
  const fehler = pruefeStaffel(staffel, [zuViel, ...alle.slice(1)]);
  assert.ok(fehler.some((f) => /Klänge auf dem Weg .*höchstens 7/.test(f)), fehler.join("\n"));
});

test("Musik nie im Absatz direkt vor einer Wahl und nie im Takt", () => {
  const namen = { klaenge: Object.keys(ladeStaffel().klaenge) };
  const f = kopie(tag2());
  const k = f.knoten[f.start];
  assert.ok(k.wahl);
  const mitKlang = (a, klang) => (typeof a === "string" ? { text: a, klang } : { ...a, klang });
  const letzter = k.text.at(-1);
  k.text[k.text.length - 1] = mitKlang(letzter, "aufbruch");
  assert.ok(pruefeFolge(f, new Set(TAG1_ALLES), namen).some((e) => /Musik "aufbruch" im Absatz direkt vor einer Wahl/.test(e)));
  // Ein Geräusch an derselben Stelle ist erlaubt.
  k.text[k.text.length - 1] = mitKlang(letzter, "topf");
  assert.deepEqual(pruefeFolge(f, new Set(TAG1_ALLES), namen), []);
  // Ein Absatz mit Bedingung am Ende: Auch der Absatz davor kann der letzte sein.
  const g = kopie(tag2());
  const kg = g.knoten[g.start];
  kg.text.splice(kg.text.length - 1, 1, mitKlang(kg.text.at(-1), "morgenlied"), { wenn: "pferd", text: "Der Braune schnaubte." });
  assert.ok(pruefeFolge(g, new Set(TAG1_ALLES), namen).some((e) => /Musik "morgenlied" im Absatz direkt vor einer Wahl/.test(e)));
  // Vor der Frage im Takt und im Takt selbst: keine Musik (sie kündigte den gefährlichsten Moment an).
  const takt = { frage: "Wann? Drück, wenn es so weit ist.", vorher: { text: "Er schnuppert.", klang: "wind" }, fenster: { text: "Er brüllt.", klang: "bruellen" }, frueh: "f", ziel: "z" };
  const taktFolge = (a) => ({ id: "001-x", titel: "x", freigabe: "entwurf", start: "a", knoten: {
    a, f: { text: ["F."], ende: true }, z: { text: ["Z."], ende: true }, w: { text: ["W."], ende: true } } });
  const namenT = { figuren: [], klaenge: ["wind", "bruellen", ...MUSIK] };
  assert.deepEqual(pruefeFolge(taktFolge({ text: [{ text: "A.", klang: "morgenlied" }, "B."], weiter: "w", takt }), new Set(), namenT), []);
  assert.match(pruefeFolge(taktFolge({ text: ["A.", { text: "B.", klang: "aufbruch" }], weiter: "w", takt }), new Set(), namenT).join("\n"),
    /Knoten a: Musik "aufbruch" im Absatz direkt vor dem Takt/);
  assert.match(pruefeFolge(taktFolge({ text: ["A."], weiter: "w", takt: { ...takt, fenster: { text: "Er brüllt.", klang: "berg_kalt" } } }), new Set(), namenT).join("\n"),
    /takt\.fenster: Musik "berg_kalt" im Takt/);
  // Klänge im Takt zählen: "vorher" immer, "fenster" nur, wenn niemand zu früh drückt.
  const zahl = Object.fromEntries(wege(taktFolge({ text: ["A."], weiter: "w", takt })).map((w) => [w.tasten[0], w.klaenge.join()]));
  assert.deepEqual(zahl, { [TAKT.frueh]: "wind", [TAKT.ziel]: "wind,bruellen", [TAKT.weiter]: "wind,bruellen" });
});

// --- Wissen über Staffeln (N1205-1300-a, Teil 3, 11.12.2026) ---
// Am Morgen von Staffel n weiß Kunibert nur, was er am Ende von Staffel n−1 wusste und was dort in mitnehmen steht.

test("Über Staffeln: nur gewonnene Wörter aus mitnehmen gehen mit, auch über mehrere Staffeln", async () => {
  const { wissenNach, mitnehmenAus, startwissen, standName } = await import("./folge.mjs");
  assert.equal(standName(1), "stand.json");
  assert.equal(standName(3), "stand-3.json");
  // Bücher (seit 14.12.2026): Buch 1 behält die Namen, Buch 2 und 3 haben eigene Dateien (in .gitignore: stand-*.json).
  assert.equal(standName(1, 1), "stand.json");
  assert.equal(standName(1, 2), "stand-buch2.json");
  assert.equal(standName(3, 3), "stand-3-buch3.json");
  assert.deepEqual([...wissenNach({ tage: { "001-a": ["pferd"], "002-b": ["stroh", "mut"] } }, ["alt"])].sort(), ["alt", "mut", "pferd", "stroh"]);
  assert.deepEqual(mitnehmenAus({ mitnehmen: ["pferd", "mut"] }, new Set(["stroh", "pferd"])), ["pferd"]);
  assert.deepEqual(mitnehmenAus({}, new Set(["pferd"])), []);
  const staffelnJe = {
    1: { mitnehmen: ["pferd", "wiedergut"] },
    2: { mitnehmen: ["pferd", "bezahlt"] },   // "wiedergut" geht nach Staffel 2 nicht weiter
    3: { mitnehmen: ["pferd"] },
  };
  const staendeJe = {
    1: { tage: { "001-a": ["pferd", "stroh"], "002-b": ["wiedergut"] } },
    2: { tage: { "001-c": ["bezahlt"] } },     // "pferd" kommt aus Staffel 1, kein Tag in Staffel 2 merkt es
  };
  const von = { staffelVon: (k) => staffelnJe[k], standVon: (k) => staendeJe[k] ?? { tage: {} } };
  assert.deepEqual(startwissen(1, von), [], "Staffel 1 beginnt ohne Wissen");
  assert.deepEqual(startwissen(2, von), ["pferd", "wiedergut"]);
  assert.deepEqual(startwissen(3, von), ["bezahlt", "pferd"], "pferd wandert weiter, wiedergut nicht");
  assert.deepEqual(startwissen(4, von), ["pferd"], "Staffel 3 nicht gespielt: was sie mitbrachte, bleibt");
  // Ohne Stand der Staffel 1: nichts gewonnen, nichts mitgenommen.
  assert.deepEqual(startwissen(3, { ...von, standVon: (k) => (k === 1 ? { tage: {} } : staendeJe[k]) }), ["bezahlt"]);
});

test("Über Staffeln: aus Dateien, Prüfung mit den Wörtern der Staffel davor, --staffel aus den Argumenten nehmen", async () => {
  const { mkdtempSync, writeFileSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join: verbinde } = await import("node:path");
  const { startwissenAusDateien, mitnehmenVor, ladeStaffelAus } = await import("./folge.mjs");
  const zwei = await import("./test-staffeln.mjs");
  const wurzel = zwei.legeAn(mkdtempSync(verbinde(tmpdir(), "staffeln-wissen-")));
  try {
    assert.deepEqual(mitnehmenVor(1, wurzel), []);
    assert.deepEqual(mitnehmenVor(2, wurzel), ["mut", "pferd"]);
    assert.deepEqual(mitnehmenVor(3, wurzel), ["pferd"]);
    assert.deepEqual(startwissenAusDateien(2, wurzel), [], "ohne stand.json: nichts gespielt");
    writeFileSync(verbinde(wurzel, "stand.json"), JSON.stringify({ tage: { "001-test-eins-stall": ["pferd", "stroh"] } }));
    assert.deepEqual(startwissenAusDateien(2, wurzel), ["pferd"], "stroh steht nicht in mitnehmen");
    assert.deepEqual(startwissenAusDateien(1, wurzel), []);
    // Die Prüfung: Ohne die Wörter der Staffel davor fragt Staffel 2 nach Unbekanntem, mit ihnen ist alles gut.
    assert.match(pruefeStaffel(zwei.staffel2, zwei.folgen2).join("\n"), /"pferd" wird nirgends gemerkt/);
    assert.match(pruefeStaffel(zwei.staffel2, zwei.folgen2, { mitgenommen: ["pferd"] }).join("\n"), /"mut" wird nirgends gemerkt/);
    assert.deepEqual(pruefeStaffel(zwei.staffel2, zwei.folgen2, { mitgenommen: ["mut", "pferd"] }), []);
    assert.deepEqual(pruefeStaffel(zwei.staffel1, zwei.folgen1), []);
    const geladen = ladeStaffelAus(["--staffel", "2"], wurzel);
    assert.equal(geladen.orte.nummer, 2);
    assert.deepEqual(geladen.mitgenommen, ["mut", "pferd"]);
    assert.deepEqual(geladen.fehler, []);
    assert.deepEqual(geladen.folgen.map((f) => f.id), zwei.staffel2.folgen);
    assert.equal(ladeStaffelAus([], wurzel).orte.nummer, 2, "ohne --staffel: die höchste Staffel mit Folgen");
    assert.equal(ladeStaffelAus(["--staffel=1"], wurzel).staffel.id, zwei.staffel1.id);
    assert.throws(() => ladeStaffelAus(["--staffel", "3"], wurzel), /Staffel 3 gibt es nicht/);
    // Im Lauf: Mitgebrachtes Wissen wirkt wie Wissen aus früheren Tagen (Absatz und Weiche).
    const lauf = beginne(zwei.folgen2[0], ["pferd"]);
    assert.ok(absaetzeImLauf(lauf).includes(zwei.PFERD_SATZ));
    assert.equal(schritt(lauf), "weg", "ohne mut keine Weiche zu mutig");
    assert.equal(schritt(beginne(zwei.folgen2[0], ["mut"])), "mutig");
  } finally {
    rmSync(wurzel, { recursive: true, force: true });
  }
});

test("Probe-Seite für Staffel n ≥ 2: die Wörter der Staffel davor zum Ankreuzen; Staffel 1 bleibt ohne", async () => {
  const { baueProbe } = await import("./probe.mjs");
  const { readFileSync } = await import("node:fs");
  const zwei = await import("./test-staffeln.mjs");
  const vorlage = readFileSync(new URL("./probe-vorlage.html", import.meta.url), "utf8");
  assert.throws(() => baueProbe({ vorlage, staffel: zwei.staffel2, folgen: zwei.folgen2, fassung: "x" }), /"pferd" wird nirgends gemerkt/);
  const seite = baueProbe({ vorlage, staffel: zwei.staffel2, folgen: zwei.folgen2, fassung: "x", davor: zwei.staffel1 });
  // Der Satz kommt aus der Staffel selbst, sonst aus der Staffel davor.
  assert.ok(seite.includes(`"aus_staffel_davor":{"mut":"${zwei.staffel1.wissen.mut}","pferd":"${zwei.staffel2.wissen.pferd}"}`));
  const eins = baueProbe({ vorlage, staffel: ladeStaffel(), folgen: folgen(), fassung: "x" });
  assert.ok(!eins.includes('"aus_staffel_davor":'), "Staffel 1: keine Wörter aus einer Staffel davor in den Daten");
  assert.match(vorlage, /const w = new Set\(mitgebracht\);/, "die Seite rechnet Mitgebrachtes zum Wissen jedes Tages");
});

test("Tagesansage: Jahreszeit vor dem Tag, geprüft wie Gesprochenes", async () => {
  const { titelSatz, pruefeStaffel: pruefe, ladeStaffel: lade, alleFolgen: alle, ladeFolge: lf, MAX_TAGESANSAGE } = await import("./folge.mjs");
  const st = lade();
  const fo = alle().map(lf);
  // Jeder Tag der Staffel hat eine Tagesansage, und alle beginnen gleich.
  for (const f of fo) assert.match(titelSatz(st, f), /^Es ist Herbst im Tal\. Tag [a-zäöüß]+: /, f.id);
  // Titel, die laut am Morgen nichts verraten (Fable, 12.12.2026).
  assert.equal(titelSatz(st, fo[5]), "Es ist Herbst im Tal. Tag sechs: Hinauf zum Berg.");
  assert.equal(titelSatz(st, fo[6]), "Es ist Herbst im Tal. Tag sieben: Der Morgen danach.");
  // Ohne tagesansage beginnt der Satz mit „Tag“.
  assert.equal(titelSatz({ folgen: ["001-x"] }, { id: "001-x", titel: "Die Probe" }), "Tag eins: Die Probe.");
  const mit = (t) => pruefe({ ...st, tagesansage: t }, fo).filter((e) => e.startsWith("staffel.tagesansage"));
  assert.deepEqual(mit(st.tagesansage), []);
  assert.deepEqual(mit("Es ist Winter im Tal."), []);
  assert.ok(mit("Es ist der 3. Winter.").some((e) => /Ziffern/.test(e)));
  assert.ok(mit("Es ist Winter im Tal").some((e) => /Punkt oder Komma/.test(e)));
  assert.ok(mit(`${"Herbst ".repeat(10)}.`).some((e) => new RegExp(`länger als ${MAX_TAGESANSAGE}`).test(e)));
  assert.ok(mit("").some((e) => /kurzer Satz/.test(e)));
  assert.ok(mit("„Hallo“, sagt er.").some((e) => /wörtliche Rede/.test(e)));
});
