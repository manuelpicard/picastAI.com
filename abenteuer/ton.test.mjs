// Tests für den Ton am Rechner: Dateinamen, welche Stücke vertont werden, Stimmen je Figur, Klänge, Abspielen.
// Pocket TTS läuft hier nie: synthesize ist eine Attrappe.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { alleFolgen, ladeFolge, ladeStaffel, pruefeFolge, absaetze, absaetzeMitTon, teile, reden, beginne, schritt, wissen, wege, ERZAEHLER } from "./folge.mjs";
import { alleTeile, tonName, abspieler, sprecher, geraeusch, spielBefehl, stimmeKennung, ladeStimmen, werEntscheidet, FESTE_SAETZE, KUNIBERT_ENTSCHEIDET } from "./ton.mjs";
import { vertone } from "./vertonen.mjs";

const staffel = ladeStaffel();
const folgen = alleFolgen().map(ladeFolge);
const STIMME = "probe-0.92-450";
const neuerOrdner = () => mkdtempSync(join(tmpdir(), "kunibert-ton-"));
const kopie = (o) => JSON.parse(JSON.stringify(o));

test("tonName: gleicher Text und gleiche Stimme ergeben denselben Namen, alles andere einen neuen", () => {
  const a = tonName("Kunibert schluckte.", STIMME);
  assert.match(a, /^[0-9a-f]{20}\.wav$/);
  assert.equal(tonName("Kunibert schluckte.", STIMME), a);
  assert.notEqual(tonName("Kunibert schluckte!", STIMME), a);
  assert.notEqual(tonName("Kunibert schluckte.", "andere-1-450"), a);
  assert.equal(stimmeKennung({ voice: "stuart_bell", tempo: 0.92, pauseMs: 450 }), "stuart_bell-0.92-450");
});

test("teile: jede wörtliche Rede gehört ihrer Figur, alles andere dem Erzähler, und nichts geht verloren", () => {
  const absatz = { text: "„Na also“, sagte der Kutscher und pfiff. „Mutig.“ „Fast nicht“, sagte Kunibert.", stimmen: ["kutscher", "kutscher", "kunibert"] };
  assert.deepEqual(teile(absatz), [
    { stimme: "kutscher", text: "„Na also“" }, { stimme: ERZAEHLER, text: "sagte der Kutscher und pfiff." },
    { stimme: "kutscher", text: "„Mutig.“" }, { stimme: "kunibert", text: "„Fast nicht“" }, { stimme: ERZAEHLER, text: "sagte Kunibert." },
  ]);
  assert.deepEqual(teile("Kein Hahn krähte."), [{ stimme: ERZAEHLER, text: "Kein Hahn krähte." }]);
  // In den echten Folgen: Die Teile ergeben zusammen wieder den Absatz (bis auf Leerzeichen und das Komma nach einer Rede).
  const glatt = (t) => t.replace(/[\s,;]+/g, "");
  for (const folge of folgen) for (const k of Object.values(folge.knoten)) for (const a of k.text) {
    const text = typeof a === "string" ? a : a.text;
    assert.equal(glatt(teile(a).map((t) => t.text).join(" ")), glatt(text), folge.id);
  }
});

test("jede Rede in den Folgen hat eine Figur aus der Staffel, und der Erzähler spricht keine Rede", () => {
  const figuren = Object.keys(staffel.figuren);
  let zahl = 0;
  for (const folge of folgen) for (const k of Object.values(folge.knoten)) for (const a of k.text) for (const t of teile(a)) {
    if (!t.text.startsWith("„")) { assert.equal(t.stimme, ERZAEHLER); continue; }
    assert.ok(figuren.includes(t.stimme), `${folge.id}: ${t.stimme}`);
    zahl++;
  }
  assert.ok(zahl >= 60);
  // Stichproben: Wer sagt was.
  const tag1 = folgen[0].knoten;
  assert.deepEqual(tag1.morgen.text.at(-1).stimmen, ["kunibert"]);
  assert.deepEqual(tag1.wald_schwert.text[0].stimmen, ["kunibert", "kunibert"]);
  assert.deepEqual(tag1.wald_schwert.text[1].stimmen, ["alte_frau", "alte_frau"]);
  assert.deepEqual(folgen[1].knoten.schmiede_trank.text[2].stimmen, ["schmied", "kunibert"]);
});

test("die Prüfung verlangt je Rede eine Figur und kennt nur Figuren und Klänge der Staffel", () => {
  const namen = { figuren: Object.keys(staffel.figuren), klaenge: Object.keys(staffel.klaenge) };
  const pruefe = (aendern) => { const f = kopie(folgen[0]); aendern(f); return pruefeFolge(f, new Set(), namen).join("\n"); };
  assert.equal(pruefe(() => {}), "");
  assert.match(pruefe((f) => { f.knoten.berg.text.push("„Hallo“, sagte jemand."); }), /1 wörtliche Reden, aber 0 Stimmen/);
  assert.match(pruefe((f) => { f.knoten.berg.text.push({ text: "„Hallo“, sagte jemand.", stimmen: ["riese"] }); }), /Figur "riese"/);
  assert.match(pruefe((f) => { f.knoten.berg.text.push({ text: "„Hallo.“", stimmen: ["erzaehler"] }); }), /Figur "erzaehler"/);
  assert.match(pruefe((f) => { f.knoten.berg.text.push({ text: "Es donnerte.", klang: "donner" }); }), /Klang "donner"/);
  assert.equal(pruefe((f) => { f.knoten.berg.text.push({ text: "Es zischte.", klang: "zischen" }); }), "");
});

test("Klänge: jeder Klang der Staffel kommt vor, sparsam, und ein Absatz ohne Bedingung wird immer erzählt", () => {
  const benutzt = new Set();
  for (const folge of folgen) for (const k of Object.values(folge.knoten)) for (const a of k.text) if (typeof a !== "string" && a.klang) benutzt.add(a.klang);
  assert.deepEqual([...benutzt].sort(), Object.keys(staffel.klaenge).sort());
  for (const folge of folgen) for (const w of wege(folge, [])) {
    const lauf = beginne(folge);
    const rest = [...w.tasten];
    let klaenge = 0;
    for (;;) {
      const k = folge.knoten[lauf.name];
      const mitTon = absaetzeMitTon(k, wissen(lauf));
      assert.deepEqual(mitTon.map((a) => a.text), absaetze(k, wissen(lauf)));
      klaenge += mitTon.filter((a) => a.klang).length;
      if (k.ende) { assert.equal(mitTon.at(-1).klang, "abendlied", "jeder Tag hört mit denselben Tönen auf"); break; }
      schritt(lauf, k.wahl ? rest.shift() : undefined);
    }
    assert.ok(klaenge >= 2 && klaenge <= 7, `${folge.id} ${w.tasten.join()}: ${klaenge} Klänge`);
  }
});

test("alleTeile: jedes Stück jedes Weges ist dabei, mit seiner Stimme, und keins doppelt", () => {
  const stuecke = alleTeile(folgen);
  const schluessel = (s) => `${s.stimme}\n${s.text}`;
  const dabei = new Set(stuecke.map(schluessel));
  assert.equal(dabei.size, stuecke.length);
  for (const folge of folgen) for (const k of Object.values(folge.knoten)) {
    for (const a of k.text) for (const t of teile(a)) assert.ok(dabei.has(schluessel(t)), folge.id);
    if (k.wahl) { assert.ok(dabei.has(schluessel({ stimme: ERZAEHLER, text: k.frage }))); for (const o of Object.values(k.wahl)) assert.ok(dabei.has(schluessel({ stimme: ERZAEHLER, text: o.sagt }))); }
  }
  for (const s of FESTE_SAETZE) assert.ok(dabei.has(schluessel({ stimme: ERZAEHLER, text: s })));
  assert.equal(werEntscheidet("schild"), "Jetzt entscheidet, wer den Schild trägt.");
  assert.ok(FESTE_SAETZE.includes(KUNIBERT_ENTSCHEIDET));
  assert.ok(stuecke.some((s) => s.stimme === "alte_frau") && stuecke.some((s) => s.stimme === "schmied"));
});

test("vertone: eigene Stimme je Figur, nur Fehlendes wird erzeugt, ein Fehler hält die anderen nicht auf", async () => {
  const ordner = neuerOrdner();
  const stuecke = [{ stimme: ERZAEHLER, text: "Eins." }, { stimme: "schmied", text: "„Zwei.“" }, { stimme: "wirtin", text: "„Drei.“" }, { stimme: "kutscher", text: "Eins." }];
  const kennungen = { [ERZAEHLER]: STIMME, schmied: "tief-0.92-450" }; // Wirtin und Kutscher sprechen wie der Erzähler
  const gerufen = [];
  const synthesize = async (t, figur) => { gerufen.push(`${figur}:${t}`); if (t === "„Zwei.“") throw new Error("Dienst weg"); return Buffer.from(`RIFF${t}`); };
  const erster = await vertone({ stuecke, kennungen, synthesize, ordner });
  assert.deepEqual(erster, { gesamt: 3, vorhanden: 0, erzeugt: 2, fehler: 1 }, "derselbe Text mit derselben Stimme ist eine Datei");
  assert.deepEqual(gerufen, [`${ERZAEHLER}:Eins.`, "schmied:„Zwei.“", `${ERZAEHLER}:„Drei.“`]);
  assert.deepEqual(readdirSync(ordner).sort(), [tonName("Eins.", STIMME), tonName("„Drei.“", STIMME)].sort(), "keine halbe Datei bleibt liegen");
  gerufen.length = 0;
  const zweiter = await vertone({ stuecke, kennungen, synthesize: async (t, figur) => { gerufen.push(`${figur}:${t}`); return Buffer.from("RIFF"); }, ordner });
  assert.deepEqual(zweiter, { gesamt: 3, vorhanden: 2, erzeugt: 1, fehler: 0 });
  assert.deepEqual(gerufen, ["schmied:„Zwei.“"]);
  assert.ok(readdirSync(ordner).includes(tonName("„Zwei.“", "tief-0.92-450")));
  const zaehlen = await vertone({ stuecke: [...stuecke, { stimme: ERZAEHLER, text: "Vier." }], kennungen, synthesize: async () => { throw new Error("darf nicht laufen"); }, ordner, nurZaehlen: true });
  assert.deepEqual(zaehlen, { gesamt: 4, vorhanden: 3, erzeugt: 0, fehler: 0 });
});

test("sprecher und geraeusch: spielen nur, was es als Datei gibt, mit der Stimme der Figur", () => {
  const ordner = neuerOrdner();
  writeFileSync(join(ordner, tonName("Da.", STIMME)), "RIFF");
  writeFileSync(join(ordner, tonName("Da.", "tief-1-450")), "RIFF");
  writeFileSync(join(ordner, "hammer.wav"), "RIFF");
  const aufrufe = [];
  const spiele = abspieler({ plattform: "linux", starte: (programm, args) => { aufrufe.push([programm, args.at(-1)]); return { status: 0 }; } });
  const sprich = sprecher({ [ERZAEHLER]: STIMME, schmied: "tief-1-450" }, { ordner, spiele });
  assert.equal(sprich(ERZAEHLER, "Nicht da."), false);
  assert.equal(sprich(ERZAEHLER, "Da."), true);
  assert.equal(sprich("schmied", "Da."), true);
  assert.equal(sprich("wirtin", "Da."), true, "ohne eigene Stimme spricht die Figur wie der Erzähler");
  const kling = geraeusch({ ordner, spiele });
  assert.equal(kling("hammer"), true);
  assert.equal(kling("fehlt"), false);
  assert.equal(kling("../hammer"), false);
  assert.deepEqual(aufrufe.map((a) => a[1]), [tonName("Da.", STIMME), tonName("Da.", "tief-1-450"), tonName("Da.", STIMME), "hammer.wav"].map((n) => join(ordner, n)));
  let versuche = 0;
  const ohneProgramm = abspieler({ plattform: "linux", starte: () => { versuche++; return { error: new Error("ENOENT") }; } });
  assert.equal(ohneProgramm(join(ordner, "hammer.wav")), false);
  assert.equal(ohneProgramm(join(ordner, "hammer.wav")), false);
  assert.equal(versuche, 1, "fehlt das Abspielprogramm, wird es nicht bei jedem Absatz neu versucht");
});

test("spielBefehl: unter Windows steht der Pfad nie im Befehlstext", () => {
  const boese = "C:\\ton\\a'); Remove-Item x; ('.wav";
  const [programm, args] = spielBefehl(boese, "win32");
  assert.equal(programm, "powershell");
  assert.equal(args.at(-1), boese);
  assert.ok(!args[args.indexOf("-Command") + 1].includes("Remove-Item"));
  assert.deepEqual(spielBefehl("/tmp/a.wav", "darwin"), ["afplay", ["/tmp/a.wav"]]);
});

test("stimmen.json nennt jede Figur der Staffel und den Erzähler", () => {
  assert.deepEqual(Object.keys(ladeStimmen()).sort(), [ERZAEHLER, ...Object.keys(staffel.figuren)].sort());
  assert.equal(reden("„A“ und „B“").length, 2);
});

test("spielen.mjs --ton ohne Tondateien bleibt beim Text, zeigt die Klänge und geht bis zum Abend", () => {
  const stand = join(neuerOrdner(), "stand.json");
  const lauf = spawnSync(process.execPath, [fileURLToPath(new URL("./spielen.mjs", import.meta.url)), "--ton", "--gute-nacht", "--neu", "--stand", stand], { encoding: "utf8" });
  assert.equal(lauf.status, 0, lauf.stderr);
  assert.match(lauf.stdout, /schlief Ritter Kunibert ein\./);
  assert.match(lauf.stdout, /\(Klang: Der Drache brüllt/);
  assert.match(lauf.stdout, /Kunibert überlegte einen Moment/);
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(stand, "utf8")).tage), [folgen[0].id]);
});

test("vertonen.mjs ohne Adresse von Pocket TTS erzeugt nichts und nennt keinen Text", () => {
  const umgebung = { ...process.env };
  delete umgebung.PICASTAI_POCKET_TTS_URL;
  const lauf = spawnSync(process.execPath, ["--import", "tsx", fileURLToPath(new URL("./vertonen.mjs", import.meta.url)), "--tag", "1"], { encoding: "utf8", env: umgebung });
  assert.equal(lauf.status, 1);
  assert.match(lauf.stderr, /PICASTAI_POCKET_TTS_URL fehlt/);
  assert.doesNotMatch(lauf.stdout + lauf.stderr, /Kunibert wachte auf/);
});
