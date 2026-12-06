import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { abschnitte, alsWav, dialog, DienstFehler, kiKennung, ladeKiStimmen, pruefeKiStimmen, schneide, stimmenIds, vertoneKi } from "./vertonen-ki.mjs";
import { alleFolgen, ERZAEHLER, ladeFolge, ladeStaffel } from "./folge.mjs";
import { alleTeile, tonName, ZIEL_RATE } from "./ton.mjs";
import { aufnahmeListe } from "./aufnehmen.mjs";
import { passtZumGeraet } from "./karte.mjs";

const RATE = ZIEL_RATE;

/** Ein Ton je Satz (verschiedene Höhen), dazwischen 0,4 s Stille, und die passenden Zeitmarken. */
function falscherDialog({ dauer = 0.8, pause = 0.4 } = {}) {
  const aufrufe = [];
  const sprich = async (inputs) => {
    aufrufe.push(inputs);
    const teile = [];
    const segmente = [];
    let t = 0;
    inputs.forEach((_, i) => {
      const n = Math.round(dauer * RATE);
      const ton = Buffer.alloc(n * 2);
      for (let j = 0; j < n; j++) ton.writeInt16LE(Math.round(Math.sin((2 * Math.PI * (200 + 50 * i) * j) / RATE) * 8000), 2 * j);
      segmente.push({ dialogue_input_index: i, start_time_seconds: t, end_time_seconds: t + dauer, voice_id: inputs[i].voice_id });
      teile.push(ton, Buffer.alloc(Math.round(pause * RATE) * 2));
      t += dauer + pause;
    });
    return { pcm: Buffer.concat(teile), segmente };
  };
  return { sprich, aufrufe };
}

const kennungen = { erzaehler: kiKennung("idErz", "eleven_v4"), kunibert: kiKennung("idKun", "eleven_v4") };
const ids = { erzaehler: "idErz", kunibert: "idKun" };

test("die Zuordnung im Repo hat für jede Figur der Staffel eine Stimme", () => {
  const staffel = ladeStaffel();
  assert.deepEqual(pruefeKiStimmen(ladeKiStimmen(), [ERZAEHLER, ...Object.keys(staffel.figuren)]), []);
});

test("pruefeKiStimmen meldet fehlende und unbekannte Figuren", () => {
  const f = pruefeKiStimmen({ modell: "eleven_v4", sprache: "de", stimmen: { erzaehler: "A", drache: "B" } }, ["erzaehler", "kunibert"]);
  assert.equal(f.length, 2);
  assert.match(f.join("\n"), /kunibert/);
  assert.match(f.join("\n"), /drache/);
});

test("alsWav ergibt eine Datei, die das Gerät spielen kann", () => {
  assert.equal(passtZumGeraet(alsWav(Buffer.alloc(4800))), true);
});

test("schneide trennt Sätze in der Mitte der Pause und lässt etwas Luft", () => {
  const pcm = Buffer.alloc(Math.round(3 * RATE) * 2);
  const segmente = [
    { dialogue_input_index: 0, start_time_seconds: 0.1, end_time_seconds: 1.0 },
    { dialogue_input_index: 1, start_time_seconds: 1.2, end_time_seconds: 2.5 },
  ];
  const [a, b] = schneide(pcm, segmente, 2);
  // Satz 1: von 0 (0,1 − 0,12 < 0) bis zur Mitte der Pause (1,1), nicht bis 1,3.
  assert.equal(a.length / 2, Math.round(1.1 * RATE));
  // Satz 2: von der Mitte der Pause (1,1) bis 2,5 + 0,3 = 2,8.
  assert.equal(b.length / 2, Math.round(2.8 * RATE) - Math.round(1.1 * RATE));
});

test("schneide: mehrere Stücke je Satz zählen zusammen, eine fehlende Zeitmarke ist ein Fehler", () => {
  const pcm = Buffer.alloc(RATE * 2 * 2);
  const [a] = schneide(pcm, [
    { dialogue_input_index: 0, start_time_seconds: 0.5, end_time_seconds: 0.7 },
    { dialogue_input_index: 0, start_time_seconds: 0.8, end_time_seconds: 1.2 },
  ], 1);
  assert.equal(a.length / 2, Math.round(1.5 * RATE) - Math.round(0.38 * RATE));
  assert.throws(() => schneide(pcm, [{ dialogue_input_index: 0, start_time_seconds: 0, end_time_seconds: 1 }], 2), /Satz 2/);
});

test("abschnitte bleiben in einer Stelle und unter der Grenze der Zeichen", () => {
  const e = [
    { tag: 1, knoten: "a", stimme: "erzaehler", text: "x".repeat(1000) },
    { tag: 1, knoten: "a", stimme: "kunibert", text: "y".repeat(700) },
    { tag: 1, knoten: "a", stimme: "erzaehler", text: "z".repeat(200) },
    { tag: 1, knoten: "b", stimme: "erzaehler", text: "w" },
  ];
  assert.deepEqual(abschnitte(e).map((a) => a.length), [2, 1, 1]);
  assert.deepEqual(abschnitte(e, { maxStimmen: 1 }).map((a) => a.length), [1, 1, 1, 1]);
});

test("vertoneKi schreibt je Satz eine Datei für das Gerät, mit dem Namen, den Karte und Abspieler erwarten", async () => {
  const ordner = mkdtempSync(join(tmpdir(), "kunibert-ki-"));
  const liste = [
    { tag: 1, knoten: "a", stimme: "erzaehler", text: "Kunibert wachte auf." },
    { tag: 1, knoten: "a", stimme: "kunibert", text: "„Ich sehe mal nach.“" },
    { tag: 1, knoten: "a", stimme: "wirtin", text: "„Guten Morgen.“" },
  ];
  const { sprich, aufrufe } = falscherDialog();
  const meldungen = [];
  const e = await vertoneKi({ liste, stuecke: liste, kennungen, ids, sprich, ordner, melde: (m) => meldungen.push(m) });
  assert.deepEqual(e, { gesamt: 3, vorhanden: 0, erzeugt: 3, fehler: 0, zeichen: liste.reduce((z, s) => z + s.text.length, 0) });
  assert.equal(aufrufe.length, 1);
  // Die Wirtin hat keine eigene Stimme in diesem Test: Sie spricht wie der Erzähler.
  assert.deepEqual(aufrufe[0].map((i) => i.voice_id), ["idErz", "idKun", "idErz"]);
  const datei = (s, k) => join(ordner, tonName(s.text, kennungen[k]));
  for (const [s, k] of [[liste[0], "erzaehler"], [liste[1], "kunibert"], [liste[2], "erzaehler"]]) {
    assert.equal(existsSync(datei(s, k)), true);
    assert.equal(passtZumGeraet(readFileSync(datei(s, k))), true);
  }
  // In der Konsole stehen nur Zahlen, kein Satz.
  for (const m of meldungen) for (const s of liste) assert.equal(m.includes(s.text), false);
});

test("vertoneKi: Vorhandenes bleibt unberührt; fehlt ein Satz, wird der Abschnitt gesprochen, aber nur er geschrieben", async () => {
  const ordner = mkdtempSync(join(tmpdir(), "kunibert-ki-"));
  const liste = [
    { tag: 1, knoten: "a", stimme: "erzaehler", text: "Eins." },
    { tag: 1, knoten: "a", stimme: "kunibert", text: "„Zwei.“" },
  ];
  const alt = join(ordner, tonName("Eins.", kennungen.erzaehler));
  writeFileSync(alt, "alt");
  const { sprich, aufrufe } = falscherDialog();
  const e = await vertoneKi({ liste, stuecke: liste, kennungen, ids, sprich, ordner });
  assert.equal(readFileSync(alt, "utf8"), "alt");
  assert.equal(aufrufe[0].length, 2);
  assert.deepEqual([e.vorhanden, e.erzeugt], [1, 1]);
  const zweiter = await vertoneKi({ liste, stuecke: liste, kennungen, ids, sprich, ordner });
  assert.deepEqual([zweiter.vorhanden, zweiter.erzeugt, zweiter.zeichen, aufrufe.length], [2, 0, 0, 1]);
});

test("vertoneKi: --liste sendet nichts und zählt die Zeichen; ein Fehler des Dienstes hält die anderen nicht auf", async () => {
  const ordner = mkdtempSync(join(tmpdir(), "kunibert-ki-"));
  const liste = [
    { tag: 1, knoten: "a", stimme: "erzaehler", text: "Eins." },
    { tag: 1, knoten: "b", stimme: "erzaehler", text: "Zwei." },
  ];
  const { sprich, aufrufe } = falscherDialog();
  const z = await vertoneKi({ liste, stuecke: liste, kennungen, ids, sprich, ordner, nurZaehlen: true });
  assert.deepEqual([z.zeichen, z.erzeugt, aufrufe.length], [10, 0, 0]);
  let n = 0;
  const halb = async (inputs) => { if (n++ === 0) throw new DienstFehler(500); return sprich(inputs); };
  const e = await vertoneKi({ liste, stuecke: liste, kennungen, ids, sprich: halb, ordner });
  assert.deepEqual([e.fehler, e.erzeugt], [1, 1]);
});

test("vertoneKi: Was nicht in der Reihenfolge steht (anderer Sprecher, feste Sätze), kommt am Ende dazu", async () => {
  const ordner = mkdtempSync(join(tmpdir(), "kunibert-ki-"));
  const liste = [{ tag: 1, knoten: "a", stimme: "erzaehler", text: "„Na also.“" }];
  const stuecke = [...liste, { stimme: "kunibert", text: "„Na also.“" }, { stimme: "erzaehler", text: "Fester Satz." }];
  const { sprich } = falscherDialog();
  const e = await vertoneKi({ liste, stuecke, kennungen, ids, sprich, ordner });
  assert.deepEqual([e.gesamt, e.erzeugt], [3, 3]);
  assert.equal(existsSync(join(ordner, tonName("„Na also.“", kennungen.kunibert))), true);
});

test("die echte Staffel: Reihenfolge und Bedarf passen zusammen, jeder Abschnitt hält die Grenzen ein", async () => {
  const staffel = ladeStaffel();
  const folgen = alleFolgen().map(ladeFolge);
  const liste = aufnahmeListe(staffel, folgen);
  const stuecke = alleTeile(folgen, staffel);
  const ordner = mkdtempSync(join(tmpdir(), "kunibert-ki-"));
  const alleKennungen = Object.fromEntries([ERZAEHLER, ...Object.keys(staffel.figuren)].map((f) => [f, kiKennung(`id-${f}`, "eleven_v4")]));
  const e = await vertoneKi({ liste, stuecke, kennungen: alleKennungen, ids: {}, sprich: async () => { throw new Error("nicht senden"); }, ordner, nurZaehlen: true });
  assert.equal(e.gesamt, new Set(stuecke.map((s) => `${s.stimme}\n${s.text}`)).size);
  assert.ok(e.zeichen > 0);
  for (const a of abschnitte(liste)) assert.ok(a.reduce((z, s) => z + s.text.length, 0) <= 1800 || a.length === 1);
});

test("stimmenIds liest seitenweise und meldet fehlende Namen; Fehler nur mit Status", async () => {
  const seiten = [
    { voices: [{ name: "Kunibert", voice_id: "k1" }], has_more: true, next_page_token: "t2" },
    { voices: [{ name: "Schmied", voice_id: "s1" }], has_more: false, next_page_token: null },
  ];
  const urls = [];
  const holen = async (url, opt) => {
    urls.push(String(url));
    assert.equal(opt.headers["xi-api-key"], "test-schluessel-1234");
    return { ok: true, json: async () => seiten.shift() };
  };
  const r = await stimmenIds(["Kunibert", "Schmied", "Köhler"], { schluessel: "test-schluessel-1234", holen });
  assert.deepEqual(r, { ids: { Kunibert: "k1", Schmied: "s1" }, fehlen: ["Köhler"] });
  assert.match(urls[1], /next_page_token=t2/);
  for (const u of urls) assert.equal(u.includes("test-schluessel"), false);
  const kaputt = async () => ({ ok: false, status: 401, text: async () => "geheimer Text des Dienstes" });
  await assert.rejects(stimmenIds(["A"], { schluessel: "x", holen: kaputt }), (e) => e instanceof DienstFehler && e.status === 401 && !e.message.includes("geheim"));
});

test("dialog fragt rohen Ton in der Rate des Geräts an und gibt ihn mit den Zeitmarken zurück", async () => {
  let gesendet;
  const holen = async (url, opt) => {
    gesendet = { url: String(url), opt };
    return { ok: true, json: async () => ({ audio_base64: Buffer.from([1, 0, 2, 0]).toString("base64"), voice_segments: [{ dialogue_input_index: 0, start_time_seconds: 0, end_time_seconds: 0.1 }] }) };
  };
  const r = await dialog({ schluessel: "test-schluessel-1234", modell: "eleven_v4", sprache: "de", holen })([{ text: "Hallo.", voice_id: "v" }]);
  assert.match(gesendet.url, /\/v1\/text-to-dialogue\/with-timestamps\?output_format=pcm_24000$/);
  assert.deepEqual(JSON.parse(gesendet.opt.body), { inputs: [{ text: "Hallo.", voice_id: "v" }], model_id: "eleven_v4", language_code: "de" });
  assert.equal(r.pcm.length, 4);
  const kaputt = async () => ({ ok: false, status: 422, json: async () => ({ detail: "Text" }) });
  await assert.rejects(dialog({ schluessel: "x", modell: "m", sprache: "de", holen: kaputt })([]), (e) => e instanceof DienstFehler && e.status === 422);
});
