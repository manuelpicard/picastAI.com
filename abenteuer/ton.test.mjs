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
import { alleTeile, tonName, abspieler, sprecher, geraeusch, klangVarianten, gespielteVarianten, varianteDatei, spielBefehl, stimmeKennung, ladeStimmen, pruefeStimmen, verstellung, alsZielRate, ZIEL_RATE, werEntscheidet, FESTE_SAETZE, KUNIBERT_ENTSCHEIDET } from "./ton.mjs";
import { KI_HINWEIS_TAG_1, KI_HINWEIS_JEDER_TAG } from "./ki-hinweis.mjs";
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
  assert.deepEqual(folgen[1].knoten.schmiede_trank.text.find((a) => a.text?.startsWith("Der Schmied trat einen Schritt zurück")).stimmen, ["schmied", "kunibert"]);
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
  // Aufbruch, Berg kalt und Hahn gehören zu Tag 6 und 7 (Musik-Plan vom 30.11.2026), der Wind zum Takt an Tag 6 und 7
  // (an Tag 1 gestrichen, docs/Musik-Geraeusche-Stellen.md). Bis es die Tage gibt, fehlen sie.
  const spaeter = folgen.length >= 7 ? [] : ["aufbruch", "berg_kalt", "hahn", "wind"];
  assert.deepEqual([...benutzt, ...spaeter.filter((k) => !benutzt.has(k))].sort(), Object.keys(staffel.klaenge).sort());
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
  // Die KI-Hinweise werden mitvertont (seit 07.12.2026).
  assert.ok(FESTE_SAETZE.includes(KI_HINWEIS_TAG_1) && FESTE_SAETZE.includes(KI_HINWEIS_JEDER_TAG));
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

test("spielBefehl: unter Windows steht der Pfad weder im Befehlstext noch dahinter", () => {
  const boese = "C:\\ton\\a'); Remove-Item x; ('.wav";
  const [programm, args, umgebung] = spielBefehl(boese, "win32");
  assert.equal(programm, "powershell");
  // PowerShell hängt alles nach -Command an den Befehlstext an und füllt $args nicht (Prüfung von PR #172).
  assert.equal(args.indexOf("-Command"), args.length - 2, "nach dem Befehlstext kommt kein weiteres Argument");
  assert.ok(args.includes("-NonInteractive"), "PowerShell wartet nie auf eine Eingabe");
  assert.ok(!args.some((a) => a.includes(boese) || a.includes("Remove-Item") || a.includes("$args")), "der Pfad steht in keinem Argument");
  const namen = Object.keys(umgebung);
  assert.equal(namen.length, 1);
  assert.equal(umgebung[namen[0]], boese);
  assert.ok(args.at(-1).includes(`$env:${namen[0]})`), "der Befehlstext liest den Pfad aus der Umgebung");
  assert.deepEqual(spielBefehl("/tmp/a.wav", "darwin"), ["afplay", ["/tmp/a.wav"], {}]);
  assert.deepEqual(spielBefehl("/tmp/a.wav", "linux"), ["aplay", ["-q", "/tmp/a.wav"], {}]);
});

test("abspieler: unter Windows bekommt das Abspielprogramm den Pfad über die Umgebung", () => {
  const aufrufe = [];
  const spiele = abspieler({ plattform: "win32", gibt: () => true, starte: (programm, args, optionen) => { aufrufe.push({ programm, args, optionen }); return { status: 0 }; } });
  assert.equal(spiele("C:\\ton\\ein weg.wav"), true);
  const [{ programm, args, optionen }] = aufrufe;
  assert.equal(programm, "powershell");
  assert.ok(!args.some((a) => a.includes("ein weg.wav")));
  assert.ok(Object.values(optionen.env).includes("C:\\ton\\ein weg.wav"));
  // Die übrige Umgebung bleibt, sonst findet Windows das Programm nicht. Schlüssel so vergleichen, wie sie heißen:
  // Unter Windows heißt PATH in einer kopierten Umgebung meist „Path“.
  for (const [name, wert] of Object.entries(process.env)) assert.equal(optionen.env[name], wert, name);
  // Meldet PowerShell einen Fehler (Status ungleich 0), gilt die Datei als nicht gespielt: Es bleibt beim Text.
  const kaputt = abspieler({ plattform: "win32", gibt: () => true, starte: () => ({ status: 1 }) });
  assert.equal(kaputt("C:\\ton\\a.wav"), false);
});

test("eine Stimme, die sich verstellt: stimmen.json nennt je Figur Höhe und Tempo in engen Grenzen", () => {
  const figuren = [ERZAEHLER, ...Object.keys(staffel.figuren)];
  const stimmen = ladeStimmen();
  assert.deepEqual(pruefeStimmen(stimmen, figuren), []);
  assert.deepEqual(stimmen[ERZAEHLER], { hoehe: 1, tempo: 1 }, "der Erzähler spricht unverstellt");
  assert.equal(new Set(figuren.map((f) => `${stimmen[f].hoehe}/${stimmen[f].tempo}`)).size, figuren.length, "jede Figur klingt anders");
  assert.match(pruefeStimmen({ ...stimmen, schmied: { hoehe: 0.5, tempo: 1 } }, figuren).join(), /„schmied“ braucht hoehe/);
  assert.match(pruefeStimmen({ ...stimmen, riese: { hoehe: 1, tempo: 1 } }, figuren).join(), /„riese“ ist keine Figur/);
  assert.match(pruefeStimmen({}, [ERZAEHLER]).join(), /„erzaehler“ braucht/);
  assert.equal(reden("„A“ und „B“").length, 2);
});

test("verstellung: tiefer heißt langsamer erzeugen und in höherer Rate, am Ende stimmt das Tempo wieder", () => {
  const pocket = { voice: "stuart_bell", tempo: 0.92, pauseMs: 450 };
  assert.deepEqual(verstellung(pocket, { hoehe: 1, tempo: 1 }), { tempo: 0.92, rate: 24000 });
  const tief = verstellung(pocket, { hoehe: 0.8, tempo: 1 });
  assert.equal(tief.rate, 30000);
  // Abgespielt mit 24 000 Hz läuft die Datei um 24000/30000 langsamer: Erzeugt wird darum entsprechend schneller.
  assert.ok(Math.abs(tief.tempo * (ZIEL_RATE / tief.rate) - 0.92) < 1e-9);
  const hoch = verstellung(pocket, { hoehe: 1.25, tempo: 0.9 });
  assert.ok(Math.abs(hoch.tempo * (ZIEL_RATE / hoch.rate) - 0.92 * 0.9) < 1e-3);
  assert.equal(stimmeKennung(pocket), "stuart_bell-0.92-450");
  assert.equal(stimmeKennung(pocket, { hoehe: 1, tempo: 1 }), "stuart_bell-0.92-450");
  assert.equal(stimmeKennung(pocket, { hoehe: 0.84, tempo: 0.98 }), "stuart_bell-0.92-450-h0.84-t0.98");
});

test("alsZielRate trägt 24 000 Hz in den Kopf ein und lässt die Töne unverändert", () => {
  const wav = Buffer.alloc(44 + 8);
  wav.write("RIFF", 0); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(30000, 24); wav.writeUInt32LE(60000, 28); wav.write("data", 36); wav.writeUInt32LE(8, 40);
  wav.writeInt16LE(1234, 44);
  const aus = alsZielRate(wav);
  assert.equal(aus.readUInt32LE(24), 24000);
  assert.equal(aus.readUInt32LE(28), 48000);
  assert.equal(aus.readInt16LE(44), 1234);
  assert.equal(wav.readUInt32LE(24), 30000, "die Eingabe bleibt, wie sie war");
  assert.throws(() => alsZielRate(Buffer.from("kein wav")), /WAV-Kopf/);
});

test("spielen.mjs --ton ohne Tondateien bleibt beim Text, zeigt die Klänge und geht bis zum Abend", () => {
  const stand = join(neuerOrdner(), "stand.json");
  const lauf = spawnSync(process.execPath, [fileURLToPath(new URL("./spielen.mjs", import.meta.url)), "--staffel", "1", "--ton", "--gute-nacht", "--neu", "--stand", stand], { encoding: "utf8" });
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

test("geraeusch: bei jedem Vorkommen die nächste Variante (klang/<name>.wav, .2.wav, …), Lücken zählen nicht", () => {
  const ordner = neuerOrdner();
  for (const n of ["topf.wav", "topf.2.wav", "topf.3.wav", "pferd.wav", "hahn.2.wav", "bach.wav", "bach.3.wav"]) writeFileSync(join(ordner, n), "RIFF");
  assert.deepEqual(["topf", "pferd", "hahn", "bach", "fehlt", "../topf"].map((n) => klangVarianten(n, { ordner })), [3, 1, 0, 1, 0, 0]);
  assert.equal(varianteDatei("topf", 1, ordner), join(ordner, "topf.wav"));
  const gespielt = [];
  const kling = geraeusch({ ordner, spiele: (datei) => { gespielt.push(datei.slice(ordner.length + 1)); return true; } });
  for (const k of ["topf", "pferd", "topf", "topf", "topf", "pferd", "hahn"]) kling(k);
  assert.deepEqual(gespielt, ["topf.wav", "pferd.wav", "topf.2.wav", "topf.3.wav", "topf.wav", "pferd.wav"]);
});

test("Musik wechselt nie die Variante: jeder Tag fängt mit denselben Tönen an und hört mit denselben auf", () => {
  const ordner = neuerOrdner();
  for (const n of ["morgenlied.wav", "morgenlied.2.wav", "abendlied.wav", "abendlied.3.wav", "abendlied.2.wav", "topf.wav", "topf.2.wav"]) writeFileSync(join(ordner, n), "RIFF");
  assert.deepEqual(["morgenlied", "abendlied", "topf", "aufbruch"].map((n) => klangVarianten(n, { ordner })), [2, 3, 2, 0]);
  assert.deepEqual(["morgenlied", "abendlied", "topf", "aufbruch"].map((n) => gespielteVarianten(n, { ordner })), [1, 1, 2, 0]);
  const gespielt = [];
  const kling = geraeusch({ ordner, spiele: (datei) => { gespielt.push(datei.slice(ordner.length + 1)); return true; } });
  for (const k of ["morgenlied", "topf", "abendlied", "morgenlied", "topf", "abendlied"]) kling(k);
  assert.deepEqual(gespielt, ["morgenlied.wav", "topf.wav", "abendlied.wav", "morgenlied.wav", "topf.2.wav", "abendlied.wav"]);
});
