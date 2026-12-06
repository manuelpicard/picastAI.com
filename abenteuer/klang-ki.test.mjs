import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { erzeugeKlaenge, fehlerHilfe, freieNummern, ladeKlangKi, pruefeKlangKi, soundeffekt } from "./klang-ki.mjs";
import { klangAufbereiten, KLANG_PEGEL, klangStand, versuchDatei } from "./aufnehmen.mjs";
import { passtZumGeraet } from "./karte.mjs";
import { DienstFehler } from "./vertonen-ki.mjs";

test("klang-ki.json im Repo: nur Geräusche aus dem Tonstudio, keine Musik", () => {
  assert.deepEqual(pruefeKlangKi(ladeKlangKi()), []);
  const f = pruefeKlangKi({ modell: "m", einfluss: 0.5, klaenge: { morgenlied: { sekunden: 8, anzahl: 3, text: "a nice morning tune" }, gibtsnicht: { sekunden: 40, anzahl: 0, text: "x" } } });
  assert.match(f.join("\n"), /Musik/);
  assert.match(f.join("\n"), /gibtsnicht/);
  assert.match(f.join("\n"), /sekunden/);
});

/** Ein Geräusch: leises Rauschen, das anschwillt (wie das Brüllen). */
const falsch = (aufrufe) => async ({ text, sekunden }) => {
  aufrufe.push({ text, sekunden });
  const n = Math.round(sekunden * 24000);
  const pcm = Buffer.alloc(n * 2);
  for (let j = 0; j < n; j++) pcm.writeInt16LE(Math.round(Math.sin(j / 7) * 12000 * (j / n)), 2 * j);
  return { pcm, kosten: 10 };
};

test("erzeugeKlaenge füllt freie Nummern auf und lässt eigene Aufnahmen stehen", async () => {
  const ordner = mkdtempSync(join(tmpdir(), "kunibert-klang-ki-"));
  mkdirSync(join(ordner, "topf"), { recursive: true });
  writeFileSync(versuchDatei("topf", 1, ordner), "eigene Aufnahme");
  const aufrufe = [];
  const klaenge = { topf: { sekunden: 2, anzahl: 3, text: "pot" }, zischen: { sekunden: 1, anzahl: 2, text: "hiss" } };
  const z = await erzeugeKlaenge({ klaenge, erzeuge: falsch(aufrufe), ordner, nurZaehlen: true });
  assert.deepEqual([z.fehlen, z.sekunden, aufrufe.length], [4, 6, 0]);
  const e = await erzeugeKlaenge({ klaenge, erzeuge: falsch(aufrufe), ordner });
  assert.deepEqual([e.erzeugt, e.fehler, e.kosten], [4, 0, 40]);
  assert.equal(readFileSync(versuchDatei("topf", 1, ordner), "utf8"), "eigene Aufnahme");
  assert.deepEqual(klangStand([{ name: "topf" }, { name: "zischen" }], ordner), { topf: { versuche: [1, 2, 3], gewaehlt: null }, zischen: { versuche: [1, 2], gewaehlt: null } });
  // Ein Versuch lässt sich im Tonstudio fürs Gerät aufbereiten.
  const fertig = klangAufbereiten(readFileSync(versuchDatei("zischen", 1, ordner)), { pegelDb: KLANG_PEGEL.geraeusch });
  assert.equal(passtZumGeraet(fertig.wav), true);
  // Ein zweiter Lauf erzeugt nichts mehr.
  const noch = await erzeugeKlaenge({ klaenge, erzeuge: falsch(aufrufe), ordner });
  assert.equal(noch.erzeugt, 0);
  assert.deepEqual(freieNummern("topf", 9, ordner), [4, 5, 6, 7, 8, 9]);
});

test("erzeugeKlaenge: ein Fehler hält die anderen nicht auf", async () => {
  const ordner = mkdtempSync(join(tmpdir(), "kunibert-klang-ki-"));
  let n = 0;
  const halb = async (k) => { if (n++ === 0) throw new DienstFehler(500); return falsch([])(k); };
  const e = await erzeugeKlaenge({ klaenge: { pferd: { sekunden: 1, anzahl: 2, text: "horse" } }, erzeuge: halb, ordner });
  assert.deepEqual([e.erzeugt, e.fehler], [1, 1]);
  assert.equal(existsSync(versuchDatei("pferd", 2, ordner)), true);
});

test("soundeffekt fragt rohen Ton in der Rate des Geräts an; Fehler nur mit Status", async () => {
  let gesendet;
  const holen = async (url, opt) => {
    gesendet = { url: String(url), opt };
    return { ok: true, headers: new Headers({ "character-cost": "120" }), arrayBuffer: async () => new Uint8Array([1, 0, 2, 0]).buffer };
  };
  const r = await soundeffekt({ schluessel: "test-schluessel-1234", modell: "eleven_text_to_sound_v3", einfluss: 0.5, holen })({ text: "roar", sekunden: 12 });
  assert.match(gesendet.url, /\/v1\/sound-generation\?output_format=pcm_24000$/);
  assert.deepEqual(JSON.parse(gesendet.opt.body), { text: "roar", duration_seconds: 12, prompt_influence: 0.5, model_id: "eleven_text_to_sound_v3" });
  assert.equal(gesendet.opt.headers["xi-api-key"], "test-schluessel-1234");
  assert.deepEqual([r.pcm.length, r.kosten], [4, 120]);
  const kaputt = async () => ({ ok: false, status: 401 });
  await assert.rejects(soundeffekt({ schluessel: "x", modell: "m", einfluss: 0.3, holen: kaputt })({ text: "a", sekunden: 1 }), (e) => e instanceof DienstFehler && e.status === 401);
});

test("erzeugeKlaenge: Fehler mit Grund; bei falschem Schlüssel hört der Lauf gleich auf", async () => {
  const ordner = mkdtempSync(join(tmpdir(), "kunibert-klang-ki-"));
  let aufrufe = 0;
  const gesperrt = async () => { aufrufe++; throw new DienstFehler(401); };
  const klaenge = { pferd: { sekunden: 1, anzahl: 3, text: "horse" }, topf: { sekunden: 1, anzahl: 3, text: "pot" } };
  const e = await erzeugeKlaenge({ klaenge, erzeuge: gesperrt, ordner });
  assert.deepEqual([e.erzeugt, e.fehler, e.abgebrochen, aufrufe, e.gruende], [0, 1, true, 1, { "Status 401": 1 }]);
  let n = 0;
  const wackelig = async (k) => { if (n++ < 2) throw n === 1 ? new DienstFehler(500) : new TypeError("fetch failed"); return falsch([])(k); };
  const w = await erzeugeKlaenge({ klaenge: { pferd: klaenge.pferd }, erzeuge: wackelig, ordner: mkdtempSync(join(tmpdir(), "kunibert-klang-ki-")) });
  assert.deepEqual([w.erzeugt, w.fehler, w.abgebrochen, w.gruende], [1, 2, false, { "Status 500": 1, "keine Verbindung": 1 }]);
  assert.match(fehlerHilfe(401), /Sound Effects/);
  assert.equal(fehlerHilfe(500), "");
});

test("klang-ki.json: alle Geräusche des Tonstudios, auch die vier früheren von Freesound", () => {
  const ki = ladeKlangKi();
  for (const name of ["bruellen", "topf", "zischen", "steinchen", "fluegel", "kutsche", "pferd", "hammer", "knistern", "bach", "hahn"]) assert.ok(ki.klaenge[name], name);
});
