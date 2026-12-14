// Hält fest, was das Gerüst jeder Staffel verspricht (docs/Abenteuer-Staffel-1-Geruest.md; Staffel n:
// docs/Abenteuer-Staffel-<n>-Geruest.md). Rechnet alle Wege durch alle Tage: echte Folgen, wo es sie gibt, sonst das
// Gerüst (Staffel 1: abenteuer/geruest/, Staffel n: abenteuer/geruest-<n>/). Für jede Staffel gelten dieselben Grenzen
// (Auftrag des Autopiloten, Station 4); ändern darf sie nur Claude im Chat auf das Wort des Betreibers.
import testeStaffel from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { ladeTage, pruefeTage, rechne, tagWege, planFuer, planNachKnoten, ersteFragen, teilmengen, SIEG, SPEICHER_MB } from "./geruest.mjs";
import { ladeStaffel, merkbar, staffeln, staffelOrte, mitnehmenVor, woerterIn } from "./folge.mjs";

/** Die letzte Staffel des großen Bogens (docs/Kunibert-Bogen.md): Danach geht nichts mehr in eine nächste mit. */
const LETZTE_STAFFEL = 4;
// Das Durchrechnen einer Staffel braucht viel Speicher. Darum rechnet jede in einem eigenen Prozess (dieselbe Datei mit
// GERUEST_STAFFEL=<n>), mit der Speichergrenze, die auch geruest.mjs setzt (SPEICHER_MB).
// GERUEST_LAST=1: nur der Lasttest (Staffel 1 mit drei mitgebrachten Wörtern, rund vier Minuten; CI-Job geruest-last).
const NUR = process.env.GERUEST_STAFFEL;
const LAST = process.env.GERUEST_LAST === "1";
const ALLE = staffeln();

// Lasttest (N1205-1300-a, Teil 4): Die Tage von Staffel 1, als brächte Kunibert drei Wörter aus einer Staffel davor
// mit, nach denen die Tage fragen (das mitnehmen von Staffel 1). Jeder der acht Anfänge rechnet bis zum Versuchstag für
// sich; so muss es mit der Speichergrenze fertig werden. Vorher (PR #294): nach 19 Minuten über 8,7 GB, nicht fertig.
if (LAST) testeStaffel("Last: Staffel 1 mit drei mitgebrachten Wörtern, unter der Speichergrenze und in wenigen Minuten", () => {
  const skript = `
    import { ladeTage, rechne, planFuer } from ${JSON.stringify(new URL("./geruest.mjs", import.meta.url).href)};
    import { ladeStaffel } from ${JSON.stringify(new URL("./folge.mjs", import.meta.url).href)};
    const start = Date.now();
    const z = rechne(ladeTage(), { plan: planFuer(1), mitgenommen: ladeStaffel().mitnehmen });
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
    // Welcher Knoten das ist, sagt ersteFragen (Staffel 1: c1); an Tag 7 führt eine Weiche am Morgen auch zu „nachher“.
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
