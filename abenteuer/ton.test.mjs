// Tests für den Ton am Rechner: Dateinamen, welche Sätze vertont werden, Abspielen, Erzeugen mit einer Attrappe.
// Pocket TTS läuft hier nie: synthesize ist eine Attrappe, und der Aufruf am Ende nutzt einen falschen fetch.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { alleFolgen, ladeFolge, ladeStaffel, absaetze, beginne, schritt, wissen, wege } from "./folge.mjs";
import { alleTexte, tonName, sprecher, spielBefehl, stimmeKennung, werEntscheidet, FESTE_SAETZE, KUNIBERT_ENTSCHEIDET } from "./ton.mjs";
import { vertone } from "./vertonen.mjs";

const folgen = alleFolgen().map(ladeFolge);
const STIMME = "probe-0.92-450";
const neuerOrdner = () => mkdtempSync(join(tmpdir(), "kunibert-ton-"));

test("tonName: gleicher Text und gleiche Stimme ergeben denselben Namen, alles andere einen neuen", () => {
  const a = tonName("Kunibert schluckte.", STIMME);
  assert.match(a, /^[0-9a-f]{20}\.wav$/);
  assert.equal(tonName("Kunibert schluckte.", STIMME), a);
  assert.notEqual(tonName("Kunibert schluckte!", STIMME), a);
  assert.notEqual(tonName("Kunibert schluckte.", "andere-1-450"), a);
  assert.equal(stimmeKennung({ voice: "stuart_bell", tempo: 0.92, pauseMs: 450 }), "stuart_bell-0.92-450");
});

test("alleTexte: jeder Satz, den ein Weg je hören lässt, ist dabei, und keiner doppelt", () => {
  const texte = alleTexte(folgen);
  assert.equal(new Set(texte).size, texte.length);
  const dabei = new Set(texte);
  const bekannt = Object.keys(ladeStaffel().wissen);
  for (const folge of folgen) for (const vorher of [[], bekannt]) for (const w of wege(folge, vorher)) {
    const lauf = beginne(folge, vorher);
    const rest = [...w.tasten];
    for (;;) {
      const k = folge.knoten[lauf.name];
      for (const a of absaetze(k, wissen(lauf))) assert.ok(dabei.has(a), `${folge.id} ${lauf.name}`);
      if (k.ende) break;
      if (k.wahl) {
        assert.ok(dabei.has(k.frage));
        for (const o of Object.values(k.wahl)) assert.ok(dabei.has(o.sagt));
        schritt(lauf, rest.shift());
      } else schritt(lauf);
    }
  }
  for (const s of FESTE_SAETZE) assert.ok(dabei.has(s));
  assert.ok(dabei.has(werEntscheidet("schild")));
  assert.equal(werEntscheidet("schild"), "Jetzt entscheidet, wer den Schild trägt.");
  assert.ok(dabei.has(KUNIBERT_ENTSCHEIDET));
});

test("vertone: erzeugt nur, was fehlt, und ein Fehler hält die anderen Sätze nicht auf", async () => {
  const ordner = neuerOrdner();
  const texte = ["Eins.", "Zwei.", "Drei."];
  const gerufen = [];
  const synthesize = async (t) => { gerufen.push(t); if (t === "Zwei.") throw new Error("Dienst weg"); return Buffer.from(`RIFF${t}`); };
  const erster = await vertone({ texte, stimme: STIMME, synthesize, ordner });
  assert.deepEqual(erster, { gesamt: 3, vorhanden: 0, erzeugt: 2, fehler: 1 });
  assert.deepEqual(readdirSync(ordner).sort(), [tonName("Eins.", STIMME), tonName("Drei.", STIMME)].sort(), "keine halbe Datei bleibt liegen");
  assert.equal(readFileSync(join(ordner, tonName("Drei.", STIMME)), "utf8"), "RIFFDrei.");
  gerufen.length = 0;
  const zweiter = await vertone({ texte, stimme: STIMME, synthesize: async (t) => { gerufen.push(t); return Buffer.from("RIFF"); }, ordner });
  assert.deepEqual(zweiter, { gesamt: 3, vorhanden: 2, erzeugt: 1, fehler: 0 });
  assert.deepEqual(gerufen, ["Zwei."]);
  const zaehlen = await vertone({ texte: [...texte, "Vier."], stimme: STIMME, synthesize: async () => { throw new Error("darf nicht laufen"); }, ordner, nurZaehlen: true });
  assert.deepEqual(zaehlen, { gesamt: 4, vorhanden: 3, erzeugt: 0, fehler: 0 });
});

test("sprecher: spielt nur, was es als Datei gibt, und gibt nach einem fehlenden Abspielprogramm auf", () => {
  const ordner = neuerOrdner();
  writeFileSync(join(ordner, tonName("Da.", STIMME)), "RIFF");
  const aufrufe = [];
  const sprich = sprecher(STIMME, { ordner, plattform: "linux", starte: (programm, args) => { aufrufe.push([programm, args]); return { status: 0 }; } });
  assert.equal(sprich("Nicht da."), false);
  assert.equal(sprich("Da."), true);
  assert.deepEqual(aufrufe, [["aplay", ["-q", join(ordner, tonName("Da.", STIMME))]]]);
  let versuche = 0;
  const ohneProgramm = sprecher(STIMME, { ordner, plattform: "linux", starte: () => { versuche++; return { error: new Error("ENOENT") }; } });
  assert.equal(ohneProgramm("Da."), false);
  assert.equal(ohneProgramm("Da."), false);
  assert.equal(versuche, 1);
});

test("spielBefehl: unter Windows steht der Pfad nie im Befehlstext", () => {
  const boese = "C:\\ton\\a'); Remove-Item x; ('.wav";
  const [programm, args] = spielBefehl(boese, "win32");
  assert.equal(programm, "powershell");
  assert.equal(args.at(-1), boese);
  assert.ok(!args[args.indexOf("-Command") + 1].includes("Remove-Item"));
  assert.deepEqual(spielBefehl("/tmp/a.wav", "darwin"), ["afplay", ["/tmp/a.wav"]]);
});

test("spielen.mjs --ton ohne Tondateien bleibt beim Text und geht bis zum Abend", () => {
  const stand = join(neuerOrdner(), "stand.json");
  const lauf = spawnSync(process.execPath, [fileURLToPath(new URL("./spielen.mjs", import.meta.url)), "--ton", "--gute-nacht", "--neu", "--stand", stand], { encoding: "utf8" });
  assert.equal(lauf.status, 0, lauf.stderr);
  assert.match(lauf.stdout, /schlief Ritter Kunibert ein\./);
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
