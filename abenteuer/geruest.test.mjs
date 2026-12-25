// Hält fest, was das Gerüst jeder Staffel verspricht (docs/Abenteuer-Staffel-1-Geruest.md; Staffel n:
// docs/Abenteuer-Staffel-<n>-Geruest.md). Rechnet alle Wege durch alle Tage: echte Folgen, wo es sie gibt, sonst das
// Gerüst (Staffel 1: abenteuer/geruest/, Staffel n: abenteuer/geruest-<n>/). Für jede Staffel gelten dieselben Grenzen
// (Auftrag des Autopiloten, Station 4); ändern darf sie nur Claude im Chat auf das Wort des Betreibers.
import testeStaffel from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { ladeTage, pruefeTage, rechne, tagWege, gewinntMitTasten, planFuer, planNachKnoten, ersteFragen, teilmengen, kleineWahl, SIEG, SPEICHER_MB } from "./geruest.mjs";
import { ladeStaffel, merkbar, behaltenWoerter, staffeln, staffelOrte, mitnehmenVor, woerterIn, TAKT, WARTEN } from "./folge.mjs";

/** Die letzte Staffel des großen Bogens (docs/Kunibert-Bogen.md, seit 11.12.2026 der Epilog): Danach geht nichts mehr in eine nächste mit. */
const LETZTE_STAFFEL = 5;
// Das Durchrechnen einer Staffel braucht viel Speicher. Darum rechnet jede in einem eigenen Prozess (dieselbe Datei mit
// GERUEST_STAFFEL=<n>), mit der Speichergrenze, die auch geruest.mjs setzt (SPEICHER_MB).
// GERUEST_LAST=1: nur der Lasttest (Staffel 1 mit drei mitgebrachten Wörtern, rund vier bis sechs Minuten; CI-Job geruest-last).
const NUR = process.env.GERUEST_STAFFEL;
const LAST = process.env.GERUEST_LAST === "1";
const ALLE = staffeln();

// Lasttest (N1205-1300-a, Teil 4): Die Tage von Staffel 1, als brächte Kunibert drei Wörter aus einer Staffel davor
// mit, nach denen die Tage fragen (das mitnehmen von Staffel 1). Jeder der acht Anfänge rechnet bis zum Versuchstag für
// sich; so muss es mit der Speichergrenze fertig werden. Vorher (PR #294): nach 19 Minuten über 8,7 GB, nicht fertig.
// Ohne „Kommt der letzte Tag wieder“ (mitWieder: false): Bei diesen erdachten Anfängen sind das über 600.000 Stände am
// Morgen, zu viele für die Zeitgrenze. Für jede echte Staffel rechnet es der Test weiter unten.
if (LAST) testeStaffel("Last: Staffel 1 mit drei mitgebrachten Wörtern, unter der Speichergrenze und in wenigen Minuten", () => {
  const skript = `
    import { ladeTage, rechne, planFuer } from ${JSON.stringify(new URL("./geruest.mjs", import.meta.url).href)};
    import { ladeStaffel } from ${JSON.stringify(new URL("./folge.mjs", import.meta.url).href)};
    const start = Date.now();
    const z = rechne(ladeTage(), { plan: planFuer(1), mitgenommen: ladeStaffel().mitnehmen, mitWieder: false });
    console.log(JSON.stringify({ mitgenommen: z.mitgenommen, siegWege: z.siegWege, alleWege: z.alleWege, tote: z.sackgassen.map((s) => s.staendeTot),
      sekunden: (Date.now() - start) / 1000, mb: process.resourceUsage().maxRSS / 1024 }));`;
  const r = spawnSync(process.execPath, [`--max-old-space-size=${SPEICHER_MB}`, "--input-type=module", "-e", skript], { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
  assert.equal(r.status, 0, `${r.stdout}${r.stderr}`.slice(-4000));
  const z = JSON.parse(r.stdout.trim().split("\n").at(-1));
  console.log(`Lasttest: ${z.sekunden.toFixed(0)} s, ${z.mb.toFixed(0)} MB`);
  assert.deepEqual(z.mitgenommen, [...ladeStaffel().mitnehmen].sort());
  const gefragt = new Set(ladeTage().flatMap((t) => Object.values(t.folge.knoten).flatMap((k) => (k.weiche ?? []).flatMap((w) => woerterIn(w.wenn) ?? []))));
  for (const w of z.mitgenommen) assert.ok(gefragt.has(w), `nach „${w}“ fragt kein Tag`);
  assert.ok(z.siegWege > 0 && z.siegWege < z.alleWege);
  assert.ok(z.mb <= 2048, `${z.mb.toFixed(0)} MB`);
  assert.ok(z.sekunden <= 600, `${z.sekunden.toFixed(0)} s`);
});

if (NUR === undefined && !LAST) testeStaffel("Es gibt Staffel 1, und die Staffeln sind lückenlos nummeriert", () => {
  assert.equal(ALLE[0], 1);
  assert.deepEqual(ALLE, ALLE.map((_, i) => i + 1));
});

// Kommt der letzte Tag wieder (Karte Format 12), mit drei kleinen Tagen von Hand nachgerechnet: Tag 1 gibt den Freund, das
// Eis oder nichts. An Tag 3 lernt, wer ohne Freund kommt, den Freund, und wer mit ihm verliert, das Eis. Beides zusammen
// gibt es nur nach einem verlorenen Tag 3: ein neuer Stand.
if (NUR === undefined && !LAST) testeStaffel("Kommt der letzte Tag wieder: neue Stände aus dem Gelernten, von Hand nachgerechnet", () => {
  const ende = (merkt) => ({ text: ["Aus."], ende: true, ...(merkt ? { merkt } : {}) });
  const wahl = (schwert, schild, warten) => ({ text: ["x"], frage: "Was tut Kunibert?", ohne_wahl: "schild", wahl: { schwert: { sagt: "a", ziel: schwert }, schild: { sagt: "b", ziel: schild } }, ...(warten ? { warten: { ziel: warten } } : {}) });
  const weiche = (...wege) => ({ text: ["x"], weiche: wege });
  const drei = (beides) => [
    { nr: 1, folge: { id: "001-a", start: "s", knoten: { s: { ...wahl("f", "e"), warten: { ziel: "n" } }, f: ende("freund"), e: ende("eis"), n: ende() } } },
    { nr: 2, folge: { id: "002-b", start: "s", knoten: { s: weiche({ wenn: { alle: ["freund", { nicht: "eis" }] }, ziel: "w" }, { ziel: "n" }), w: wahl("sieg", "n"), sieg: ende(SIEG), n: ende() } } },
    { nr: 3, folge: { id: "003-c", start: "s", knoten: {
      s: weiche({ wenn: { alle: ["freund", "eis"] }, ziel: "beides" }, { wenn: "freund", ziel: "w" }, { ziel: "f" }),
      beides, w: wahl("sieg", "e"), f: ende("freund"), e: ende("eis"), sieg: ende(SIEG), n: ende(), spaet: ende("spaet2"),
    } } },
  ];
  const wieder = (beides) => { const { staende, ohneSieg, nurAbwarten, beispiel } = rechne(drei(beides), { plan: planNachKnoten }).wieder; return [staende, ohneSieg, nurAbwarten, beispiel]; };
  assert.deepEqual(wieder(wahl("sieg", "n")), [1, 0, 0, null]);
  assert.deepEqual(wieder(wahl("n", "spaet")), [1, 1, 0, ["eis", "freund"]], "mit beidem gibt es keinen Sieg mehr");
  assert.deepEqual(wieder(wahl("n", "spaet", "sieg")), [1, 0, 1, ["eis", "freund"]], "mit beidem gewinnt nur, wer nicht drückt");
  assert.equal(rechne(drei(wahl("sieg", "n")), { plan: planNachKnoten, mitWieder: false }).wieder, null);
});

// Wissen über Staffeln (N1205-1300-a, Teil 3): Tag 1 einer Staffel n ≥ 2 beginnt mit jeder Auswahl aus mitnehmen der
// Staffel davor. Mit der kleinen Test-Staffel 2 (abenteuer/test-staffeln.mjs) von Hand nachgerechnet.
if (NUR === undefined && !LAST) testeStaffel("Über Staffeln: Tag 1 beginnt mit jeder Auswahl der mitgebrachten Wörter", async () => {
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const zwei = await import("./test-staffeln.mjs");
  const wurzel = zwei.legeAn(mkdtempSync(join(tmpdir(), "geruest-staffeln-")));
  try {
    assert.deepEqual(teilmengen(["pferd", "mut", "pferd"]), [[], ["mut"], ["pferd"], ["mut", "pferd"]]);
    assert.deepEqual(teilmengen([]), [[]]);
    const o = staffelOrte(2, wurzel);
    const tage = ladeTage({ staffel: zwei.staffel2, geruestOrdner: o.geruest, folgenOrdner: o.folgen });
    const mitgenommen = mitnehmenVor(2, wurzel);
    assert.deepEqual(mitgenommen, ["mut", "pferd"]);
    assert.match(pruefeTage(tage, zwei.staffel2).join("\n"), /"pferd" wird nirgends gemerkt/);
    assert.deepEqual(pruefeTage(tage, zwei.staffel2, { mitgenommen }), []);
    // Ohne Wissen (wie Staffel 1): Tag 1 hat drei Wege (Freund oder nicht), Tag 2 ohne Pferd und Freund nur einen.
    const ohne = rechne(tage, { plan: planNachKnoten });
    assert.equal(ohne.mitgenommen, undefined);
    assert.equal(ohne.alleWege, 5);
    assert.equal(ohne.siegWege, 1);
    assert.equal(ohne.siegRaten, 1 / 4);
    assert.equal(ohne.sackgassen[0].staendeTot, 1);
    // Mit den vier Anfängen (nichts, mut, pferd, beides): Mit dem Pferd ist Tag 2 immer offen.
    const mit = rechne(tage, { plan: planNachKnoten, mitgenommen });
    assert.deepEqual(mit.mitgenommen, ["mut", "pferd"]);
    assert.equal(mit.alleWege, 28);
    assert.equal(mit.siegWege, 8);
    assert.equal(mit.siegRaten, 3 / 8, "jeder Anfang gleich wahrscheinlich");
    assert.equal(mit.sackgassen[0].staende, 8);
    assert.equal(mit.sackgassen[0].staendeTot, 2);
    // Wiederholen: Wer ohne Pferd und ohne Freund an Tag 2 kommt, muss Tag 1 noch einmal spielen. Wer das Pferd
    // mitbrachte, nie: Das Mitgebrachte bleibt beim Wiederholen (es kommt von keinem Tag dieser Staffel).
    assert.deepEqual(ohne.wiederholen, { 1: 2, 2: 1 });
    assert.deepEqual(mit.wiederholen, { 1: 4, 2: 8 });
  } finally {
    rmSync(wurzel, { recursive: true, force: true });
  }
});

// Kleine Wahlen (seit 17.12.2026): tagWege rechnet sie mit kompakt nur einmal durch und spielt die anderen Tasten ab.
// Das muss genau dasselbe geben wie jede Taste einzeln (klein: false): dieselben Wege in derselben Reihenfolge, dieselben
// Zahlen aufs Bit, dasselbe Abwarten. Geprüft an einer kleinen Folge mit allem, was vorkommen kann (verschachtelt, mit
// und ohne Abwarten, Sieg hinter einer kleinen Wahl, Takt, Weiche), und an jedem Tag von Staffel 1.
if (NUR === undefined && !LAST) testeStaffel("Kleine Wahlen: einmal gerechnet gibt dasselbe wie jede Taste einzeln", () => {
  const ende = (merkt) => ({ text: "x", ende: true, ...(merkt ? { merkt } : {}) });
  const absatz = (weiter) => ({ text: "x", weiter });
  const folge = { id: "klein-test", start: "a", knoten: {
    a: { text: "x", wahl: { schwert: { ziel: "a1" }, schild: { ziel: "a2" }, laterne: { ziel: "a3" } }, warten: { ziel: "a4" }, ohne_wahl: "schild" },
    a1: absatz("b"), a2: absatz("b"), a3: absatz("b"), a4: absatz("b"),
    b: { text: "x", wahl: { schwert: { ziel: "c", merkt: "x" }, schild: { ziel: "d" }, laterne: { ziel: "e", merkt: SIEG } }, warten: { ziel: "e", merkt: SIEG }, ohne_wahl: "schild" },
    c: { text: "x", wahl: { schwert: { ziel: "c1" }, schild: { ziel: "c2" }, laterne: { ziel: "c3" } }, ohne_wahl: "laterne" },
    c1: absatz("g"), c2: absatz("g"), c3: absatz("g"),
    g: { text: "x", weiche: [{ wenn: "x", ziel: "h" }, { ziel: "ende1" }] },
    h: { text: "x", wahl: { schwert: { ziel: "h1" }, schild: { ziel: "h2" } }, warten: { ziel: "h3" }, ohne_wahl: "schwert" },
    h1: absatz("hh"), h2: absatz("hh"), h3: absatz("hh"),
    hh: { text: "x", wahl: { schwert: { ziel: "sieg_ende" }, schild: { ziel: "ende1" }, laterne: { ziel: "y" } }, warten: { ziel: "ende1" }, ohne_wahl: "schild" },
    y: { text: "x", wahl: { schwert: { ziel: "y1" }, schild: { ziel: "y2" }, laterne: { ziel: "y3" } }, warten: { ziel: "y4" }, ohne_wahl: "schild" },
    y1: absatz("sieg_ende"), y2: absatz("sieg_ende"), y3: absatz("sieg_ende"), y4: absatz("sieg_ende"),
    d: { text: "x", takt: { frueh: "ende1", ziel: "ende2" }, weiter: "ende1" },
    e: { text: "x", wahl: { schwert: { ziel: "e1" }, schild: { ziel: "e2" }, laterne: { ziel: "e3" } }, warten: { ziel: "e4" }, ohne_wahl: "schild" },
    e1: absatz("ende2"), e2: absatz("ende2"), e3: absatz("ende2"), e4: absatz("ende2"),
    ende1: ende(), ende2: ende("z"), sieg_ende: ende(SIEG),
  } };
  assert.deepEqual(Object.keys(folge.knoten).filter((n) => kleineWahl(folge, n)), ["a", "c", "h", "y", "e"]);
  // Eine kleine Wahl am Anfang zählt mit, und die Frage danach bleibt trotzdem eine erste Frage; dahinter ist Schluss.
  assert.deepEqual(ersteFragen(folge), ["a", "b"]);
  const gleich = (f, vorher, plan) => {
    for (const mitPlan of [false, true]) {
      const o = { kompakt: true, ...(mitPlan ? { plan: (weg) => plan(weg, new Set(vorher), f) } : {}) };
      const a = tagWege(f, vorher, o), b = tagWege(f, vorher, { ...o, klein: false });
      assert.deepEqual([...a], [...b], `${f.id}, vorher ${vorher.join(" ")}, mit Plan: ${mitPlan}`);
      // Abwarten: Einzeln gerechnet steht jede Wahl hinter einer kleinen Wahl so oft da, wie die kleine Wahl Tasten hat,
      // jedes Mal gleich; gezählt wird je Ort einmal (wartenKurz). Also: dieselben Einträge in derselben Reihenfolge.
      const einmal = (x) => [...new Set(x.warten.map((e) => JSON.stringify(e)))];
      assert.deepEqual(einmal(a), einmal(b));
      assert.ok(a.warten.length <= b.warten.length);
      // Aufs Bit: Summen von p in anderer Reihenfolge wichen in den letzten Stellen ab.
      assert.deepEqual(a.map((w) => w.p), b.map((w) => w.p));
    }
  };
  for (const vorher of [[], ["x"], [SIEG]]) gleich(folge, vorher, planNachKnoten);
  // Wer nie drückt, gewinnt hier (Abwarten an a, b und e): still muss an den Wegen mit Sieg stimmen.
  assert.ok(tagWege(folge, [], { kompakt: true }).some((w) => w.still && w.heute.has(SIEG)));
  // Staffel 1: jeder Tag, mit leerem Wissen, mit allem von den Tagen davor und mit einigen festen Auswahlen davon.
  const tage = ladeTage();
  assert.ok(tage.some((t) => Object.keys(t.folge.knoten).some((n) => kleineWahl(t.folge, n))), "Staffel 1 hat keine kleine Wahl mehr: Dieser Test prüft dann nur die kleine Folge");
  let zufall = 17;
  const naechste = () => (zufall = (zufall * 1103515245 + 12345) % 2147483648) / 2147483648;
  const davor = [];
  for (const t of tage) {
    const proben = [[], [...davor], ...Array.from({ length: 4 }, () => davor.filter(() => naechste() < 0.5))];
    for (const vorher of proben) gleich(t.folge, vorher, planFuer(1));
    for (const w of merkbar(t.folge)) if (!davor.includes(w)) davor.push(w);
  }
});

// Dasselbe für die ganze Rechnung (rechne), mit kleinen Wahlen vor dem ersten Versuch (auch an einem Tag mit Takt), am Versuchstag und danach, mit und ohne mitgebrachte Wörter: alle Zahlen gleich.
if (NUR === undefined && !LAST) testeStaffel("Kleine Wahlen: rechne gibt mit und ohne Zusammenlegen dasselbe", () => {
  const ende = (merkt) => ({ text: "x", ende: true, ...(merkt ? { merkt } : {}) });
  // Eine kleine Wahl "n" vor "weiter" (mit Abwarten, wenn warten): n und ihre Absätze n_schwert …
  const klein = (knoten, n, weiter, warten = true) => {
    const tasten = ["schwert", "schild", "laterne"];
    for (const t of [...tasten, ...(warten ? ["w"] : [])]) knoten[`${n}_${t}`] = { text: "x", weiter };
    knoten[n] = { text: "x", wahl: Object.fromEntries(tasten.map((t) => [t, { ziel: `${n}_${t}` }])), ...(warten ? { warten: { ziel: `${n}_w` } } : {}), ohne_wahl: "schild" };
  };
  const tag = (nr, knoten, start) => ({ nr, quelle: "Gerüst", folge: { id: `00${nr}-klein`, start, knoten } });
  const k1 = { b: { text: "x", wahl: { schwert: { ziel: "c", merkt: "x" }, schild: { ziel: "e1" }, laterne: { ziel: "d" } }, warten: { ziel: "e1" }, ohne_wahl: "schild" }, e1: ende(), e2: ende("y") };
  klein(k1, "a", "b"); klein(k1, "c", "e1", false); klein(k1, "d", "e2"); klein(k1, "c2", "c");
  k1.b.wahl.schwert.ziel = "c2";
  const k2 = { t: { text: "x", takt: { frueh: "e1", ziel: "e2" }, weiter: "f" }, f: { text: "x", wahl: { schwert: { ziel: "e2" }, schild: { ziel: "e1" } }, warten: { ziel: "e1", merkt: "z" }, ohne_wahl: "schild" }, e1: ende(), e2: ende("y") };
  klein(k2, "a", "t");
  const k3 = { g: { text: "x", weiche: [{ wenn: "x", ziel: "h" }, { ziel: "m" }] }, m: { text: "x", wahl: { schwert: { ziel: "s" }, schild: { ziel: "e1" }, laterne: { ziel: "q" } }, warten: { ziel: "e1" }, ohne_wahl: "schild" }, e1: ende(), s: ende(SIEG), e3: ende("y") };
  klein(k3, "a", "g"); klein(k3, "h", "m"); klein(k3, "q", "s");
  const k4 = { m: { text: "x", wahl: { schwert: { ziel: "s" }, schild: { ziel: "e1" }, laterne: { ziel: "q" } }, warten: { ziel: "e1" }, ohne_wahl: "schild" }, e1: ende(), s: ende(SIEG) };
  klein(k4, "a", "m"); klein(k4, "q", "s");
  const tage = [tag(1, k1, "a"), tag(2, k2, "a"), tag(3, k3, "a"), tag(4, k4, "a")];
  for (const mitgenommen of [[], ["y"]]) {
    const a = rechne(tage, { plan: planNachKnoten, mitgenommen }), b = rechne(tage, { plan: planNachKnoten, mitgenommen, klein: false });
    assert.equal(JSON.stringify(a), JSON.stringify(b));
    assert.ok(a.scheinwahl.length && a.verschenkt.length && a.siegWege && a.plaene.length > 1);
  }
});

// Vor dem ersten Versuch fasst rechne die Wege eines Tags zusammen (vorVersuch, seit 15.12.2026) und rechnet jeden Tag je
// Wissen nur einmal. Hier rechnet eine zweite, einfache Fassung ohne jede Abkürzung nach: jeder Stand, jeder Weg, jede
// Taste einzeln (Prüfung von PR #324, Befund 1). Zufällige kleine Staffeln mit fester Startzahl: Weichen, Takte, kleine
// und große Wahlen, mit und ohne Abwarten, mitgebrachte Wörter, Wörter, die an zwei Tagen vorkommen.
if (NUR === undefined && !LAST) testeStaffel("Vor dem ersten Versuch zusammengefasst (vorVersuch): dasselbe wie jeder Weg einzeln", () => {
  const TASTEN = ["schwert", "schild", "laterne"];
  let zahl = 22122026;
  const zufall = (n) => { zahl = (Math.imul(zahl, 1103515245) + 12345) >>> 0; return (zahl >>> 8) % n; };
  const eins = (liste) => liste[zufall(liste.length)];
  const oft = (prozent) => zufall(100) < prozent;
  /** Eine zufällige Folge, von hinten nach vorn gebaut: Jeder Knoten führt nur zu schon gebauten (kein Kreis). */
  const folge = (nr, { sieg, davor, worte }) => {
    const knoten = {}, ziele = [];
    const merkt = (prozent) => (oft(prozent) ? { merkt: eins(worte) } : {});
    const ziel = () => ziele[ziele.length - 1 - zufall(Math.min(ziele.length, 5))];
    const dazu = (name, k) => { knoten[name] = { text: "x", ...k }; ziele.push(name); };
    for (let i = 0; i < 3; i++) dazu(`ende${i}`, { ende: true, ...merkt(50) });
    if (sieg) dazu("ende_sieg", { ende: true, merkt: SIEG });
    const anzahl = 4 + zufall(3);
    for (let i = 0; i < anzahl; i++) {
      const name = `k${i}`, art = zufall(100), tasten = TASTEN.slice(0, 2 + zufall(2)), abwarten = oft(60);
      if (art < 40) {
        const weiter = ziel(); // eine kleine Wahl
        for (const t of [...tasten, ...(abwarten ? ["warten"] : [])]) knoten[`${name}_${t}`] = { text: "x", weiter };
        dazu(name, { wahl: Object.fromEntries(tasten.map((t) => [t, { ziel: `${name}_${t}` }])), ...(abwarten ? { warten: { ziel: `${name}_warten` } } : {}), ohne_wahl: eins(tasten) });
      } else if (art < 70) dazu(name, { ...merkt(20), wahl: Object.fromEntries(tasten.map((t) => [t, { ziel: ziel(), ...merkt(35) }])), ...(abwarten ? { warten: { ziel: ziel(), ...merkt(35) } } : {}), ohne_wahl: eins(tasten) });
      else if (art < 80) dazu(name, { takt: { frueh: ziel(), ziel: ziel() }, weiter: ziel() });
      else if (art < 93) { const wort = eins([...davor, ...worte]); dazu(name, { weiche: [{ wenn: oft(30) ? { nicht: wort } : wort, ziel: ziel() }, { ziel: ziel() }] }); }
      else dazu(name, { weiter: ziel(), ...merkt(35) });
    }
    return { nr, quelle: "Gerüst", folge: { id: `00${nr}-zufall`, start: `k${anzahl - 1}`, knoten } };
  };

  /** Es gibt einen Sieg, aber auf jedem Weg dahin drückt an einer Stelle niemand: an einer Frage oder im Takt. */
  const nurOhneDruck = (wege) => {
    const siege = wege.filter((w) => w.heute.has(SIEG));
    return siege.length > 0 && siege.every((w) => w.tasten.includes(WARTEN) || w.tasten.includes(TAKT.weiter));
  };

  /**
   * Die Zahlen von rechne ohne Abkürzung. Ein Stand: was jeder Tag bisher Neues gebracht hat (verlauf). Die Wege eines
   * Tags kommen auch hier aus tagWege, aber ohne Zusammenfassen; tagWege selbst prüft der Test „einmal gerechnet“ oben.
   */
  const einzeln = (tage, mitgenommen) => {
    const versuch = tage.findIndex((t) => merkbar(t.folge).has(SIEG));
    const z = { wegeJeTag: [], wahlenHoechstens: {}, alleWege: 0, siegWege: 0, alleWegeTasten: 0, siegWegeTasten: 0, siegRaten: 0, siegOhneDruecken: false, siegGuteNacht: false, wegeVorVersuch: 0, sofort: 0, wegeVorVersuchTasten: 0, sofortTasten: 0 };
    const gezaehlt = { siegAmTag: {}, plaene: {}, scheinwahl: {}, verschenkt: {}, bringt: {}, wartenSieg: {}, wiederholen: {} };
    const sackgassen = [], raten = [], letzterTag = { ohneSieg: 0, nurAbwarten: 0, ohneSiegTasten: 0, nurAbwartenTasten: 0 };
    const eineTaste = { schwert: 0, schild: 0, laterne: 0 };
    let umkehr = 0, umkehrDannSieg = 0;
    // Führt aus diesem Wissen am Morgen von Tag i (ab 0) noch ein Weg zum Sieg?
    const gemerkt = new Map();
    const gewinnbar = (i, wissen) => {
      if (wissen.has(SIEG)) return true;
      if (i >= tage.length) return false;
      const k = JSON.stringify([i, [...wissen].sort()]);
      if (!gemerkt.has(k)) gemerkt.set(k, tagWege(tage[i].folge, [...wissen]).some((w) => gewinnbar(i + 1, new Set([...wissen, ...w.heute]))));
      return gemerkt.get(k);
    };
    const dazu = (was, k, n) => { gezaehlt[was][k] = (gezaehlt[was][k] ?? 0) + n; };
    const anfaenge = teilmengen(mitgenommen);
    let staende = anfaenge.map((mit) => ({ verlauf: [mit], wissen: new Set(mit), wege: 1, wegeTasten: 1, p: 1 / anfaenge.length, still: true, ruhig: true }));
    for (const [i, t] of tage.entries()) {
      const danach = new Map();
      let wegeHeute = 0, laengster = 0;
      for (const s of staende) {
        const wege = tagWege(t.folge, [...s.wissen]); // ohne Optionen: jeder Weg einzeln, mit Tasten und Knoten
        const jeWahl = new Map(); // je Wahl und Tasten davor: Taste → was an den Enden dahinter neu ist
        for (const w of wege) {
          wegeHeute += s.wege;
          laengster = Math.max(laengster, w.tasten.length);
          const gedrueckt = !w.tasten.includes("warten");
          const siegHeute = w.heute.has(SIEG) && !s.wissen.has(SIEG);
          if (siegHeute) { dazu("siegAmTag", t.nr, s.wege); dazu("plaene", planNachKnoten(w, s.wissen, t.folge), s.wege); }
          const neu = [...w.heute].filter((x) => !s.wissen.has(x)).sort().join(" ");
          let n = 0;
          for (const name of w.knoten) {
            const k = t.folge.knoten[name];
            if (!k.wahl && !k.takt) continue;
            const ort = JSON.stringify([name, w.tasten.slice(0, n)]), taste = w.tasten[n++];
            if (k.takt || taste === "warten") continue;
            const e = jeWahl.get(ort) ?? jeWahl.set(ort, { name, tasten: {} }).get(ort);
            (e.tasten[taste] ??= new Set()).add(neu);
          }
          const verlauf = [...s.verlauf, [...w.heute].sort()], k = JSON.stringify(verlauf);
          const d = danach.get(k) ?? danach.set(k, { verlauf, wissen: new Set(verlauf.flat()), wege: 0, wegeTasten: 0, p: 0, still: false, ruhig: false }).get(k);
          d.wege += s.wege;
          if (gedrueckt) d.wegeTasten += s.wegeTasten;
          d.p += s.p * w.p;
          d.still ||= s.still && w.still;
          d.ruhig ||= s.ruhig && w.ruhig;
        }
        if (i === versuch) {
          z.wegeVorVersuch += s.wege;
          z.wegeVorVersuchTasten += s.wegeTasten;
          const siege = wege.filter((w) => w.heute.has(SIEG));
          if (siege.length) {
            z.sofort += s.wege;
            z.sofortTasten += s.wegeTasten;
            raten.push({ p: siege.reduce((a, w) => a + w.p, 0), gewicht: s.wegeTasten });
            for (const taste of TASTEN) if (siege.some((w) => w.tasten.every((x) => x === taste || x === "zu_frueh"))) eineTaste[taste] += s.wegeTasten;
          }
          // Wiederholen: der späteste Tag, ab dem man noch gewinnen kann, mit dem Wissen vom Morgen dieses Tags.
          let ab = versuch;
          while (ab >= 0 && !gewinnbar(ab, new Set(s.verlauf.slice(0, ab + 1).flat()))) ab--;
          dazu("wiederholen", ab < 0 ? "nie" : String(ab + 1), s.wege);
        }
        if (i === versuch + 1 && !s.wissen.has(SIEG)) {
          umkehr += s.wege;
          if (wege.some((w) => w.heute.has(SIEG))) umkehrDannSieg += s.wege;
        }
        if (i === tage.length - 1 && !s.wissen.has(SIEG)) {
          letzterTag.ohneSieg += s.wege;
          letzterTag.ohneSiegTasten += s.wegeTasten;
          if (nurOhneDruck(wege)) { letzterTag.nurAbwarten += s.wege; letzterTag.nurAbwartenTasten += s.wegeTasten; }
        }
        if (i < versuch) for (const { name, tasten } of jeWahl.values()) {
          const ort = `Tag ${t.nr}, ${name}`, enden = Object.values(tasten).map((x) => JSON.stringify([...x].sort()));
          if (new Set(enden).size < enden.length) dazu("scheinwahl", ort, 1);
          for (const [taste, x] of Object.entries(tasten)) if (x.size === 1 && x.has("")) dazu("verschenkt", `${ort}, ${taste}`, 1);
        }
        // Abwarten: rechne kennt dabei nur Wörter, nach denen heute oder später noch eine Weiche fragt. Ein Wort, das
        // Kunibert schon hat und nach dem niemand mehr fragt, gilt dort als neu; darum hier dasselbe gekürzte Wissen.
        const gefragt = new Set(tage.slice(i).flatMap((x) => Object.values(x.folge.knoten)).flatMap((k) => k.weiche ?? []).filter((x) => x.wenn !== undefined).flatMap((x) => [...woerterIn(x.wenn)]));
        const { warten } = tagWege(t.folge, [...s.wissen].filter((x) => gefragt.has(x)));
        for (const [was, liste] of [["bringt", i < versuch ? warten.filter((e) => e.bringt) : []], ["wartenSieg", warten.filter((e) => e.sieg)]]) {
          for (const name of new Set(liste.map((e) => e.name))) dazu(was, `Tag ${t.nr}, ${name}`, s.wege);
        }
      }
      z.wegeJeTag.push(wegeHeute);
      z.wahlenHoechstens[t.nr] = laengster;
      staende = [...danach.values()];
      if (i === tage.length - 1) continue;
      const tot = staende.filter((s) => !gewinnbar(i + 1, s.wissen));
      const wege = (liste) => liste.reduce((a, s) => a + s.wege, 0);
      // Die Zahl der Stände nur bis zum Versuchstag: Danach legt rechne Stände mit gleichem Wissen zusammen.
      sackgassen.push({ nachTag: t.nr, ...(i < versuch ? { staende: staende.length, staendeTot: tot.length } : {}), wegeTot: wege(tot), wegeAlle: wege(staende) });
    }
    for (const s of staende) {
      const sieg = s.wissen.has(SIEG);
      z.alleWege += s.wege;
      z.alleWegeTasten += s.wegeTasten;
      if (!sieg) continue;
      z.siegWege += s.wege;
      z.siegWegeTasten += s.wegeTasten;
      z.siegRaten += s.p;
      z.siegOhneDruecken ||= s.still;
      z.siegGuteNacht ||= s.ruhig;
    }
    const gewicht = raten.reduce((a, x) => a + x.gewicht, 0);
    const teil = (x) => (gewicht ? x / gewicht : 0);
    const fast = { // Kommazahlen: Die Reihenfolge beim Addieren ist hier eine andere
      siegRaten: z.siegRaten,
      mittel: teil(raten.reduce((a, x) => a + x.p * x.gewicht, 0)),
      bester: Math.max(0, ...raten.map((x) => x.p)),
      schlechtester: gewicht ? Math.min(1, ...raten.map((x) => x.p)) : 0,
      ...Object.fromEntries(TASTEN.map((x) => [x, teil(eineTaste[x])])),
    };
    delete z.siegRaten;
    return { fast, genau: { ...z, ...gezaehlt, sackgassen, umkehr, umkehrDannSieg, letzterTag } };
  };

  const kam = { klein: 0, taktDavor: 0, scheinwahl: 0, verschenkt: 0, bringt: 0, wartenSieg: 0, sieg: 0, sackgasse: 0, wiederholen: 0, umkehr: 0, nurAbwarten: 0, nurVerpassterTakt: 0, tagDazwischen: 0, mitTasten: 0, ohneTasten: 0 };
  for (let n = 0; n < 150; n++) {
    const mitgenommen = eins([[], ["m1"], ["m1", "m2"]]);
    const tage = [], siegAb = oft(80) ? 3 : 2; // meist ist der letzte Tag der Tag nach dem ersten Versuch, manchmal nicht
    let davor = [...mitgenommen];
    for (let nr = 1; nr <= 4; nr++) {
      const worte = [`w${nr}a`, `w${nr}b`, ...(davor.length && oft(40) ? [eins(davor)] : [])];
      tage.push(folge(nr, { sieg: nr >= siegAb, davor, worte }));
      davor = [...new Set([...davor, ...worte])];
    }
    // Damit oft genug nur gewinnt, wer nicht drückt (letzterTag): Manchmal steht vorn am letzten Tag eine Frage oder ein
    // Takt, wo jeder Druck den Tag ohne Sieg beendet und nur das Warten weiterführt.
    const vorn = zufall(100);
    if (vorn < 45) {
      const { folge: f } = tage[tage.length - 1];
      f.knoten.vorn = vorn < 25
        ? { text: "x", wahl: { schwert: { ziel: "ende0" }, schild: { ziel: "ende1" } }, warten: { ziel: f.start }, ohne_wahl: "schwert" }
        : { text: "x", takt: { frueh: "ende0", ziel: "ende1" }, weiter: f.start };
      f.start = "vorn";
    }
    const versuch = tage.findIndex((t) => merkbar(t.folge).has(SIEG));
    const { fast, genau: soll } = einzeln(tage, mitgenommen);
    for (const klein of [true, false]) {
      const ist = rechne(tage, { plan: planNachKnoten, mitgenommen, klein });
      const was = `Staffel ${n}, kleine Wahlen zusammengelegt: ${klein}`;
      const istFast = { siegRaten: ist.siegRaten, ...ist.ratenVersuchstag, ...ist.eineTaste };
      for (const [k, x] of Object.entries(fast)) assert.ok(Math.abs(istFast[k] - x) < 1e-9, `${was}: ${k} ${istFast[k]} statt ${x}`);
      const istGenau = {
        ...ist,
        ...Object.fromEntries(["plaene", "scheinwahl", "verschenkt"].map((k) => [k, Object.fromEntries(ist[k])])),
        bringt: Object.fromEntries(ist.warten.bringt),
        wartenSieg: Object.fromEntries(ist.warten.sieg),
        letzterTag: Object.fromEntries(Object.keys(soll.letzterTag).map((k) => [k, ist.letzterTag[k]])),
        sackgassen: ist.sackgassen.map((x, i) => Object.fromEntries(Object.keys(soll.sackgassen[i]).map((k) => [k, x[k]]))),
      };
      for (const k of Object.keys(soll)) assert.deepEqual(istGenau[k], soll[k], `${was}: ${k}`);
      // Das Beispiel dazu ist wirklich eines: Mit diesem Wissen gewinnt am letzten Tag nur, wer nicht drückt.
      const { beispiel } = ist.letzterTag, letzte = tage[tage.length - 1].folge;
      assert.equal(beispiel !== null, soll.letzterTag.nurAbwarten > 0, `${was}: Beispiel`);
      if (beispiel) assert.ok(nurOhneDruck(tagWege(letzte, beispiel)), `${was}: Das Beispiel ${beispiel.join(" ")} stimmt nicht`);
    }
    // gewinntMitTasten für sich: ab dem Versuchstag, je Tag mit zwölf zufälligen Ständen am Morgen, gegen alle Wege.
    for (const { folge: f } of tage.slice(versuch)) for (let i = 0; i < 12; i++) {
      const vorher = davor.filter(() => oft(50));
      const mitTasten = tagWege(f, vorher).some((w) => w.heute.has(SIEG) && !w.tasten.includes(WARTEN) && !w.tasten.includes(TAKT.weiter));
      assert.equal(gewinntMitTasten(f, new Set(vorher)), mitTasten, `Staffel ${n}, ${f.id} mit ${vorher.join(" ") || "keinem Wissen"}`);
      kam.mitTasten += mitTasten;
      kam.ohneTasten += !mitTasten;
    }
    kam.klein += tage.slice(0, versuch).some((t) => Object.keys(t.folge.knoten).some((x) => kleineWahl(t.folge, x)));
    kam.taktDavor += tage.slice(0, versuch).some((t) => Object.values(t.folge.knoten).some((k) => k.takt));
    for (const k of ["scheinwahl", "verschenkt", "bringt", "wartenSieg"]) kam[k] += Object.keys(soll[k]).length > 0;
    kam.sieg += soll.siegWege > 0;
    kam.sackgasse += soll.sackgassen.some((x) => x.staendeTot > 0);
    kam.wiederholen += Object.keys(soll.wiederholen).some((ab) => ab !== String(versuch + 1)); // ein früherer Tag oder „nie“
    kam.umkehr += soll.umkehrDannSieg > 0;
    kam.nurAbwarten += soll.letzterTag.nurAbwarten > 0 && vorn < 25;
    kam.nurVerpassterTakt += soll.letzterTag.nurAbwarten > 0 && vorn >= 25 && vorn < 45;
    kam.tagDazwischen += versuch + 1 < tage.length - 1 && soll.letzterTag.ohneSieg > 0;
  }
  // Der Zufall trifft alles, was vorkommen kann, oft genug.
  for (const [k, n] of Object.entries(kam)) assert.ok(n >= 10, `${k} kam nur ${n} Mal vor (150 Staffeln)`);
});

if (LAST) {
  // nur der Lasttest oben
} else if (NUR === undefined) {
  for (const n of ALLE) testeStaffel(`Staffel ${n}: alle Prüfungen des Gerüsts (eigener Prozess)`, () => {
    // Ohne NODE_TEST_CONTEXT: Sonst hält sich der Prozess für einen Teil dieses Laufs und rechnet nichts.
    const { NODE_TEST_CONTEXT: _, ...umgebung } = process.env;
    const r = spawnSync(process.execPath, [`--max-old-space-size=${SPEICHER_MB}`, "--test-reporter=tap", fileURLToPath(import.meta.url)],
      { env: { ...umgebung, GERUEST_STAFFEL: String(n) }, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    const ausgabe = `${r.stdout ?? ""}${r.stderr ?? ""}`;
    // Bei einem Fehler: die Blöcke der fehlgeschlagenen Tests (Name und Grund), sonst das Ende der Ausgabe.
    const zeilen = ausgabe.split("\n");
    const fehler = zeilen.flatMap((z, i) => (/^not ok /.test(z) ? [zeilen.slice(i, i + 20).join("\n")] : []));
    assert.equal(r.status, 0, fehler.join("\n") || ausgabe.slice(-4000));
    assert.match(ausgabe, /^# fail 0$/m);
  });
} else for (const nummer of [Number(NUR)]) {
const orte = staffelOrte(nummer);
const staffel = ladeStaffel(orte.staffel);
const tage = ladeTage({ staffel, geruestOrdner: orte.geruest, folgenOrdner: orte.folgen });
// Staffel n ≥ 2: Tag 1 beginnt mit jeder Auswahl aus dem, was die Staffel davor mitgibt.
const mitgenommen = mitnehmenVor(nummer);
const z = rechne(tage, { plan: planFuer(nummer), mitgenommen });
const test = (name, f) => testeStaffel(`Staffel ${nummer}: ${name}`, f);

test("Gerüst und Folgen sind gültige Folgen (kein Kreis, alles erreichbar, jede Wahl mit ohne_wahl)", () => {
  assert.deepEqual(pruefeTage(tage, staffel, { mitgenommen }), []);
  assert.equal(tage.length, 7);
  assert.deepEqual(tage.map((t) => t.nr), [1, 2, 3, 4, 5, 6, 7]);
});

test("Der Sieg ist erreichbar, auf vielen verschiedenen Wegen", () => {
  assert.ok(z.siegWege > 0);
  assert.ok(z.plaene.length >= 20, `nur ${z.plaene.length} Pläne gewinnen`);
});

test("Keine Sackgasse nach Tag 1 bis 6: Jeder Stand kann noch gewinnen", () => {
  for (const s of z.sackgassen) assert.equal(s.staendeTot, 0, `nach Tag ${s.nachTag}: ${s.staendeTot} Sackgassen, z. B. ${JSON.stringify(s.beispiel)}`);
});

test("Vor dem ersten Versuch muss niemand einen früheren Tag wiederholen", () => {
  assert.deepEqual(Object.keys(z.wiederholen), [String(z.versuchTag)]);
});

test("Nach einer Umkehr am ersten Versuch ist der Sieg am Tag danach immer möglich", () => {
  assert.equal(z.umkehrDannSieg, z.umkehr);
});

// Am Gerät kommt der letzte Tag wieder, bis Kunibert gewinnt (Karte Format 11, seit 23.12.2026). Gewinnt dort nur, wer an
// einer Stelle nicht drückt, kommt ein Kind, das immer drückt, nie in die nächste Staffel. So war es in Staffel 2 (Frage 4, die Wölfe) und in Staffel 3 (Frage 4, der Dieb); beides ist seit dem
// 23.12.2026 behoben.
test("Am letzten Tag gewinnt in jedem Stand auch ein Weg, auf dem immer eine Taste gedrückt wird", () => {
  const { ohneSieg, nurAbwarten, beispiel } = z.letzterTag;
  assert.ok(ohneSieg > 0);
  assert.equal(nurAbwarten, 0, `In ${(100 * nurAbwarten / ohneSieg).toFixed(1)} % der Wege gewinnt am letzten Tag nur, wer nicht drückt. Wissen am Morgen zum Beispiel: ${beispiel?.join(" ")}`);
});

// Seit Karte Format 12 (24.12.2026) behält Kunibert dabei, was er am letzten Tag gelernt hat: So entstehen am Morgen
// Stände, die es beim ersten Versuch nicht gab. Auch aus ihnen muss der Sieg mit Tasten möglich sein.
test("Kommt der letzte Tag wieder, ist der Sieg auch mit dem neu Gelernten immer möglich", () => {
  const { ohneSieg, nurAbwarten, beispiel } = z.wieder;
  assert.deepEqual([ohneSieg, nurAbwarten], [0, 0], `Wissen am Morgen zum Beispiel: ${beispiel?.join(" ")}`);
});

// Was nur am letzten Tag gilt (es ist spät, die Laterne ist beschlagen), verfällt, wenn er wiederkommt. Damit man es beim
// Schreiben sieht, endet es auf „2“, und nichts anderes. Gilt auch, solange es den Tag nur als Gerüst gibt.
test("Wörter, die nur der letzte Tag kennt, enden auf 2; alles andere behält Kunibert", () => {
  const folgen = tage.map((t) => t.folge);
  const bleibt = behaltenWoerter(folgen, folgen.at(-1).id);
  for (const w of merkbar(folgen.at(-1))) if (w !== SIEG) assert.equal(/2$/.test(w), !bleibt.includes(w), w);
});

test("Der erste Versuch ist eine echte Probe: nicht immer gewinnbar, aber oft", () => {
  // Gemessen an den Wegen, auf denen an den Tagen davor immer eine Taste gedrückt wurde.
  const tasten = z.sofortTasten / z.wegeVorVersuchTasten;
  assert.ok(tasten >= 0.4 && tasten <= 0.85, `${(100 * tasten).toFixed(1)} %`);
  // Wer an den Tagen davor oft abwartet, weiß weniger: Dann ist der erste Versuch seltener gewinnbar, aber nicht aussichtslos.
  const alle = z.sofort / z.wegeVorVersuch;
  assert.ok(alle >= 0.3 && alle <= tasten, `${(100 * alle).toFixed(1)} %`);
});

test("Keine Taste ist einfach die beste: Immer dieselbe Taste gewinnt am ersten Versuch selten", () => {
  for (const [t, p] of Object.entries(z.eineTaste)) assert.ok(p <= 0.25, `${t}: ${(100 * p).toFixed(1)} %`);
});

test("Raten hilft wenig, und ohne Drücken gibt es keinen Sieg (immer abwarten, und auch im Gute-Nacht-Modus)", () => {
  assert.equal(z.siegOhneDruecken, false);
  assert.equal(z.siegGuteNacht, false);
  assert.ok(z.siegRaten <= 0.2, `Raten gewinnt (über beide Versuche) in ${(100 * z.siegRaten).toFixed(1)} %`);
  assert.ok(z.ratenVersuchstag.mittel <= 0.12, `Raten am ersten Versuch gewinnt in ${(100 * z.ratenVersuchstag.mittel).toFixed(1)} %`);
});

// Abwarten als vierte Wahl (Idee des Betreibers, 30.11.2026; Regeln: docs/Abenteuer-Staffel-1-Geruest.md, „Abwarten“).
test("Abwarten: Jede Wahl hat den Weg, und klug ist er nur an wenigen, festen Stellen", () => {
  let wahlen = 0;
  for (const t of tage) for (const k of Object.values(t.folge.knoten)) if (k.wahl) { wahlen++; assert.ok(k.warten && t.folge.knoten[k.warten.ziel]); }
  assert.equal(z.warten.orte, wahlen);
  const vor = z.warten.gut.filter((o) => Number(o.match(/^Tag (\d+)/)[1]) < z.versuchTag);
  assert.ok(vor.length >= 1 && vor.length <= 3, `vor dem ersten Versuch: ${vor.join("; ")}`);
  // An jedem Versuchstag genau eine Stelle (dieselbe Frage an Tag 6 und Tag 7).
  for (const t of tage.filter((x) => x.nr >= z.versuchTag)) assert.equal(z.warten.gut.filter((o) => o.startsWith(`Tag ${t.nr},`)).length, 1, `Tag ${t.nr}`);
});

test("Abwarten vor dem ersten Versuch: Nur an den klugen Stellen bringt es etwas, das dort keine Taste bringt", () => {
  const vor = z.warten.gut.filter((o) => Number(o.match(/^Tag (\d+)/)[1]) < z.versuchTag);
  assert.deepEqual(z.warten.bringt.map(([o]) => o).sort(), vor.sort());
});

test("Abwarten an den Versuchstagen: Zögern kostet, nur an der klugen Stelle und ganz am Anfang geht es noch gut aus", () => {
  for (const t of tage.filter((x) => x.nr >= z.versuchTag)) {
    const noch = z.warten.sieg.map(([o]) => o).filter((o) => o.startsWith(`Tag ${t.nr},`));
    const gut = z.warten.gut.find((o) => o.startsWith(`Tag ${t.nr},`));
    assert.ok(noch.includes(gut), `Tag ${t.nr}: An der klugen Stelle (${gut}) führt Abwarten nie zum Sieg`);
    // Außer der klugen Stelle nur die erste Frage des Tags (dort verliert Kunibert Zeit, kann aber noch gewinnen).
    // Welcher Knoten das ist, sagt ersteFragen (Staffel 1: c1; Staffel 2, Tag 6: mittag, eine kleine Wahl, und c1); an Tag 7 führt eine Weiche am Morgen auch zu „nachher“.
    const anders = noch.filter((o) => o !== gut);
    const erste = ersteFragen(t.folge).map((n) => `Tag ${t.nr}, ${n}`);
    assert.ok(anders.length >= 1, `Tag ${t.nr}: An der ersten Frage (${erste.join(", ")}) führt Abwarten nie zum Sieg`);
    for (const o of anders) assert.ok(erste.includes(o), `Tag ${t.nr}: ${o} ist keine erste Frage (${erste.join(", ")})`);
  }
});

test("Kein Versuchstag hat mehr als fünf Wahlen auf einem Weg", () => {
  for (const [t, n] of Object.entries(z.wahlenHoechstens)) if (Number(t) >= z.versuchTag) assert.ok(n <= 5, `Tag ${t}: ${n} Wahlen`);
});

test("Jedes Wort wirkt an einem späteren Tag (Weiche oder Text)", () => {
  const ohne = z.woerter.filter((w) => !w.weiche.length && !w.text.length).map((w) => w.wort);
  assert.deepEqual(ohne, []);
});

test("Keine Wahl hat zwei Tasten mit demselben Ziel", () => {
  assert.deepEqual(z.gleicheZiele, []);
});

test("Jeder Tag endet auf jedem Weg, auch ohne Vorwissen", () => {
  for (const t of tage) assert.ok(tagWege(t.folge, []).length > 0, `Tag ${t.nr}`);
});

test("Beziehungen für die nächste Staffel (staffel.mitnehmen) kann man in dieser Staffel gewinnen", () => {
  const mit = staffel.mitnehmen ?? [];
  // Zwei bis drei Wörter je Staffel (docs/Kunibert-Bogen.md, Vorschlag 4); nach der letzten Staffel keine Pflicht.
  if (nummer < LETZTE_STAFFEL) assert.ok(mit.length >= 2 && mit.length <= 3, `${mit.length} Wörter`);
  const alle = new Set(tage.flatMap((t) => [...merkbar(t.folge)]));
  for (const w of mit) assert.ok(alle.has(w), `„${w}“ merkt kein Tag`);
});

test("Pläne und erste Frage hängen nicht an Namen: mit umbenannten Knoten zählt der Versuchstag gleich", () => {
  // Die Knoten des ersten Versuchstags bekommen andere Namen (wie in einer neuen Staffel). Mit dem Wissen aller Tage
  // davor muss der Plan nach Knoten gleich viele Pläne zählen, und die erste Frage ist der umbenannte Knoten.
  const tag = tage.find((t) => t.nr === z.versuchTag);
  const neu = (n) => `x_${n}`;
  const um = JSON.parse(JSON.stringify(tag.folge), function (schl, wert) {
    if (this && (schl === "ziel" || schl === "weiter" || schl === "frueh" || schl === "start") && typeof wert === "string") return neu(wert);
    return wert;
  });
  um.knoten = Object.fromEntries(Object.entries(um.knoten).map(([n, k]) => [neu(n), k]));
  const vorher = [...new Set([...mitgenommen, ...tage.filter((t) => t.nr < z.versuchTag).flatMap((t) => [...merkbar(t.folge)])])];
  // kompakt wie in rechne: Wege ohne Sieg zusammengelegt, Wege mit Sieg einzeln (mit Knoten und Tasten).
  const zaehle = (folge) => new Set(tagWege(folge, vorher, { kompakt: true }).filter((w) => w.heute.has(SIEG)).map((w) => planNachKnoten(w, new Set(vorher), folge))).size;
  const echt = zaehle(tag.folge);
  assert.ok(echt > 0);
  assert.equal(zaehle(um), echt);
  assert.deepEqual(ersteFragen(um), ersteFragen(tag.folge).map(neu));
});
}
