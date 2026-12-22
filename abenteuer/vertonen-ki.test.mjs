import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { abgeschnittene, abschnitte, alsWav, amRand, unsauber, dialog, DienstFehler, FEHLER_HINTEREINANDER, haupt, kiKennung, ladeKiStimmen, MIN_SEK_JE_ZEICHEN, mitSpeicher, nurFehlende, OHNE_GRENZE, pruefeKiStimmen, schneide, stimmenIds, vertoneKi, zeitenDerSaetze } from "./vertonen-ki.mjs";
import { alleFolgen, ERZAEHLER, ladeFolge, ladeStaffel } from "./folge.mjs";
import { alleTeile, FESTE_SAETZE, tonName, ZIEL_RATE } from "./ton.mjs";
import { aufnahmeListe } from "./aufnehmen.mjs";
import { passtZumGeraet } from "./karte.mjs";

const RATE = ZIEL_RATE;

/** Ein Ton je Satz (verschiedene Höhen), vorn 0,1 s und zwischen den Sätzen 0,4 s Stille, und die passenden Zeitmarken. */
function falscherDialog({ dauer = 0.8, pause = 0.4, vorn = 0.1 } = {}) {
  const aufrufe = [];
  const sprich = async (inputs) => {
    aufrufe.push(inputs);
    const teile = [Buffer.alloc(Math.round(vorn * RATE) * 2)];
    const segmente = [];
    let t = vorn;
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
  // Beim Vertonen darf eine Stimme übrig sein: Die Figur kann zu einer anderen Staffel gehören.
  assert.deepEqual(pruefeKiStimmen({ modell: "m", sprache: "de", stimmen: { erzaehler: "A", drache: "B" } }, ["erzaehler"], { streng: false }), []);
});

test("alsWav ergibt eine Datei, die das Gerät spielen kann", () => {
  assert.equal(passtZumGeraet(alsWav(Buffer.alloc(4800))), true);
});

/** Töne mit Pausen dazwischen: [{ von, bis, hz }] in Sekunden. */
function toene(liste, dauer) {
  const pcm = Buffer.alloc(Math.round(dauer * RATE) * 2);
  for (const { von, bis, hz } of liste) for (let j = Math.round(von * RATE); j < Math.round(bis * RATE); j++) pcm.writeInt16LE(Math.round(Math.sin((2 * Math.PI * hz * j) / RATE) * 8000), 2 * j);
  return pcm;
}
const leiseAmRand = (teil) => {
  const n = teil.length / 2, f = Math.round(0.03 * RATE);
  const rms = (a, b) => { let s = 0; for (let j = a; j < b; j++) s += (teil.readInt16LE(2 * j) / 32768) ** 2; return Math.sqrt(s / (b - a)); };
  return rms(0, f) < 0.01 && rms(n - f, n) < 0.01;
};
/** Wie viele Abtastwerte eines Stücks zum Ton des Nachbarn gehören (Nulldurchgänge zählen die Höhe). */
const hoehe = (teil) => { let z = 0; for (let j = 1; j < teil.length / 2; j++) if ((teil.readInt16LE(2 * j - 2) < 0) !== (teil.readInt16LE(2 * j) < 0)) z++; return z; };

test("schneide findet die Pause, auch wenn die Zeitmarken eine halbe Sekunde danebenliegen", () => {
  const saetze = [{ von: 0.2, bis: 1.4, hz: 200 }, { von: 1.8, bis: 3.0, hz: 400 }, { von: 3.25, bis: 4.2, hz: 300 }];
  const pcm = toene(saetze, 4.6);
  // So lagen die Marken an Tag 1: mal zu früh, mal zu spät.
  const segmente = [
    { dialogue_input_index: 0, start_time_seconds: 0.2, end_time_seconds: 1.0 },
    { dialogue_input_index: 1, start_time_seconds: 1.4, end_time_seconds: 3.3 },
    { dialogue_input_index: 2, start_time_seconds: 3.6, end_time_seconds: 4.2 },
  ];
  const teile = schneide(pcm, segmente, 3);
  teile.forEach((t, i) => {
    assert.equal(leiseAmRand(t), true, `Satz ${i + 1} beginnt und endet in der Stille`);
    const sek = t.length / 2 / RATE;
    const ton = saetze[i].bis - saetze[i].von;
    assert.ok(sek >= ton && sek <= ton + 0.45, `Satz ${i + 1}: ${sek.toFixed(2)} s, Ton ${ton.toFixed(2)} s`);
    // Ganzer Ton drin, nichts vom Nachbarn: so viele Nulldurchgänge wie der eigene Ton hat.
    assert.ok(Math.abs(hoehe(t) - 2 * saetze[i].hz * ton) < 6, `Satz ${i + 1} hat nur seinen eigenen Ton`);
  });
});

test("schneide nimmt die Zeiten der Buchstaben, wenn es sie gibt; eine fehlende Zeitmarke ist ein Fehler", () => {
  const z = zeitenDerSaetze(
    [{ dialogue_input_index: 0, start_time_seconds: 0, end_time_seconds: 9, character_start_index: 0, character_end_index: 4 },
      { dialogue_input_index: 1, start_time_seconds: 0, end_time_seconds: 9, character_start_index: 4, character_end_index: 7 }],
    2,
    { characters: ["A", "b", ".", " ", "C", "d", "."], character_start_times_seconds: [0.1, 0.2, 0.3, 0.4, 1.0, 1.1, 1.2], character_end_times_seconds: [0.2, 0.3, 0.35, 0.9, 1.1, 1.2, 1.3] },
  );
  assert.deepEqual(z, [{ von: 0.1, bis: 0.35 }, { von: 1.0, bis: 1.3 }]);
  const pcm = Buffer.alloc(RATE * 2 * 2);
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
  assert.deepEqual(e, { gesamt: 3, vorhanden: 0, erzeugt: 3, fehler: 0, zeichen: liste.reduce((z, s) => z + s.text.length, 0), zeichenFehlend: liste.reduce((z, s) => z + s.text.length, 0), nochmal: 0, rand: 0, gruende: {}, abgebrochen: null, naechster: 0 });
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
  assert.deepEqual(r, { ids: { Kunibert: "k1", Schmied: "s1" }, fehlen: ["Köhler"], doppelt: [] });
  assert.match(urls[1], /next_page_token=t2/);
  // Auch Stimmen aus der Bibliothek (Erzähler Jones, 07.12.2026): alles außer den Standardstimmen von ElevenLabs.
  for (const u of urls) assert.match(u, /voice_type=non-default/);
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

test("mitSpeicher hebt Antworten auf; --neu schneidet aus dem Speicher ohne neue Kosten", async () => {
  const ordner = mkdtempSync(join(tmpdir(), "kunibert-ki-"));
  const roh = mkdtempSync(join(tmpdir(), "kunibert-ki-roh-"));
  const liste = [{ tag: 1, knoten: "a", stimme: "erzaehler", text: "Eins." }, { tag: 1, knoten: "a", stimme: "kunibert", text: "„Zwei.“" }];
  const { sprich, aufrufe } = falscherDialog();
  const mitRoh = async (inputs) => { const r = await sprich(inputs); return { ...r, roh: { audio_base64: r.pcm.toString("base64"), voice_segments: r.segmente } }; };
  const gespeichert = mitSpeicher(mitRoh, { ordner: roh, modell: "eleven_v4", sprache: "de" });
  const erst = await vertoneKi({ liste, stuecke: liste, kennungen, ids, sprich: gespeichert, ordner });
  assert.deepEqual([erst.erzeugt, erst.zeichen, aufrufe.length], [2, 12, 1]);
  const datei = join(ordner, tonName("Eins.", kennungen.erzaehler));
  writeFileSync(datei, "alt");
  const neu = await vertoneKi({ liste, stuecke: liste, kennungen, ids, sprich: gespeichert, ordner, ersetzen: true });
  assert.deepEqual([neu.erzeugt, neu.zeichen, aufrufe.length], [2, 0, 1]);
  assert.equal(passtZumGeraet(readFileSync(datei)), true);
});

test("amRand erkennt eine Antwort, die mitten in der Sprache anfängt oder aufhört (Tag 1, 06.12.2026)", () => {
  assert.deepEqual(amRand(toene([{ von: 0.2, bis: 1.0, hz: 200 }], 1.4)), { vorn: false, hinten: false });
  assert.deepEqual(amRand(toene([{ von: 0.2, bis: 1.4, hz: 200 }], 1.4)), { vorn: false, hinten: true });
  assert.deepEqual(amRand(toene([{ von: 0, bis: 1.0, hz: 200 }], 1.4)), { vorn: true, hinten: false });
  assert.deepEqual(amRand(Buffer.alloc(0)), { vorn: false, hinten: false });
});

test("schneide gibt dem ersten und letzten Satz Luft, wenn die Antwort keine hat, und blendet dort länger", () => {
  const pcm = toene([{ von: 0, bis: 1.0, hz: 200 }, { von: 1.4, bis: 2.4, hz: 300 }], 2.4);
  const segmente = [
    { dialogue_input_index: 0, start_time_seconds: 0, end_time_seconds: 1.0 },
    { dialogue_input_index: 1, start_time_seconds: 1.4, end_time_seconds: 2.4 },
  ];
  const [a, b] = schneide(pcm, segmente, 2);
  const stille = (t, von, bis) => { for (let j = Math.round(von * RATE); j < Math.round(bis * RATE); j++) if (t.readInt16LE(2 * j) !== 0) return false; return true; };
  assert.equal(stille(a, 0, 0.1), true, "vor dem ersten Satz Stille");
  const nb = b.length / 2 / RATE;
  assert.equal(stille(b, nb - 0.2, nb), true, "nach dem letzten Satz Stille");
  // Kein harter Sprung, wo die Antwort mitten im Ton aufhört: die letzten Werte vor der Stille sind leise.
  const ende = Math.round((nb - 0.3) * RATE);
  let lautste = 0; for (let j = ende - Math.round(0.003 * RATE); j < ende; j++) lautste = Math.max(lautste, Math.abs(b.readInt16LE(2 * j)));
  assert.ok(lautste < 2000, `am Ende ausgeblendet (${lautste})`);
  assert.equal(leiseAmRand(a) && leiseAmRand(b), true);
});

test("vertoneKi spricht einen am Rand abgeschnittenen Abschnitt einmal neu und nimmt den besseren; aus dem Speicher kauft es nie nach", async () => {
  const ordner = mkdtempSync(join(tmpdir(), "kunibert-ki-"));
  const roh = mkdtempSync(join(tmpdir(), "kunibert-ki-roh-"));
  const liste = [{ tag: 1, knoten: "a", stimme: "erzaehler", text: "Eins." }, { tag: 1, knoten: "a", stimme: "kunibert", text: "„Zwei.“" }];
  const { sprich } = falscherDialog();
  let aufrufe = 0;
  // Die erste Antwort hört mitten im letzten Ton auf (wie Abschnitt 2 von Tag 1), jede weitere ist sauber.
  const dienst = async (inputs) => {
    const r = await sprich(inputs);
    const pcm = aufrufe++ === 0 ? r.pcm.subarray(0, r.pcm.length - Math.round(0.6 * RATE) * 2) : r.pcm;
    return { pcm, segmente: r.segmente, roh: { audio_base64: pcm.toString("base64"), voice_segments: r.segmente } };
  };
  const gespeichert = mitSpeicher(dienst, { ordner: roh, modell: "eleven_v4", sprache: "de" });
  const erst = await vertoneKi({ liste, stuecke: liste, kennungen, ids, sprich: gespeichert, ordner, nochmal: false });
  assert.deepEqual([erst.erzeugt, erst.nochmal, erst.rand, aufrufe], [2, 0, 1, 1]);
  // --neu: Der abgeschnittene Abschnitt kommt aus dem Speicher. Wie angekündigt kostet das nichts; der Satz steht für --einzeln bereit.
  const auftrag = { liste, stuecke: liste, kennungen, ids, sprich: gespeichert, ordner, ersetzen: true };
  assert.equal((await vertoneKi({ ...auftrag, nurZaehlen: true })).zeichen, 0);
  const neu = await vertoneKi(auftrag);
  assert.deepEqual([neu.erzeugt, neu.nochmal, neu.rand, neu.zeichen, aufrufe], [2, 0, 1, 0, 1]);
  assert.deepEqual([...abgeschnittene(ordner)], [tonName("„Zwei.“", kennungen.kunibert)]);
  // Frisch gekauft (leerer Speicher, neuer Ordner): Die erste Antwort ist abgeschnitten, die zweite gilt.
  aufrufe = 0;
  const frisch = neuerOrdner();
  const kauf = { ...auftrag, sprich: mitSpeicher(dienst, { ordner: neuerOrdner(), modell: "eleven_v4", sprache: "de" }), ordner: frisch };
  const erste = await vertoneKi(kauf);
  assert.deepEqual([erste.erzeugt, erste.nochmal, erste.rand, erste.zeichen, aufrufe], [2, 1, 0, 24, 2]);
  assert.equal(leiseAmRand(readFileSync(join(frisch, tonName("„Zwei.“", kennungen.kunibert))).subarray(44)), true);
  // Die saubere Antwort liegt jetzt im Speicher: Noch einmal --neu kostet nichts.
  const wieder = await vertoneKi(kauf);
  assert.deepEqual([wieder.nochmal, wieder.rand, wieder.zeichen, aufrufe], [0, 0, 0, 2]);
});

test("unsauber erkennt abgeschnittene Satzenden und einen fremden Satzanfang am Ende, nicht aber eine gewollte Pause", () => {
  // Bausteine in Sekunden: Sprache (Sinus 220 Hz, laut) und Stille.
  const ton = (teile) => {
    const werte = [];
    for (const [art, sek] of teile) for (let i = 0; i < Math.round(sek * ZIEL_RATE); i++) werte.push(art === "s" ? Math.round(8000 * Math.sin((2 * Math.PI * 220 * i) / ZIEL_RATE)) : 0);
    const pcm = Buffer.alloc(2 * werte.length);
    werte.forEach((v, i) => pcm.writeInt16LE(v, 2 * i));
    return alsWav(pcm);
  };
  assert.deepEqual(unsauber(ton([["-", 0.12], ["s", 2], ["-", 0.3]])), []);
  assert.deepEqual(unsauber(ton([["-", 0.12], ["s", 2]])), ["ende"]);
  assert.deepEqual(unsauber(ton([["s", 2], ["-", 0.3]])), ["anfang"]);
  assert.deepEqual(unsauber(ton([["-", 0.12], ["s", 2], ["-", 0.3], ["s", 0.3], ["-", 0.1]])), ["fremd"]);
  // „Na? Was soll Kunibert tun?“: kurze Pause am Anfang ist gewollt.
  assert.deepEqual(unsauber(ton([["-", 0.12], ["s", 0.3], ["-", 0.4], ["s", 2], ["-", 0.3]])), []);
});

test("unsauber mit zeichen: Eine Datei, die viel zu kurz für ihren Text ist, fällt auf", () => {
  const datei = (sek) => alsWav(toene([{ von: 0.1, bis: sek - 0.2, hz: 200 }], sek));
  assert.deepEqual(unsauber(datei(1), RATE, { zeichen: 60 }), ["kurz"]);
  assert.deepEqual(unsauber(datei(4), RATE, { zeichen: 60 }), []);
  assert.deepEqual(unsauber(datei(0.45), RATE, { zeichen: 3 }), [], "„Na?“ darf kurz sein");
  assert.deepEqual(unsauber(alsWav(Buffer.alloc(2)), RATE, { zeichen: 20 }), ["kurz"]);
});

test("nurFehlende: jeder fehlende Satz mit einem Nachbarn davor und danach, nahe Stücke zusammen", () => {
  const s = [..."abcdefghi"];
  const stuecke = (fehlt) => nurFehlende(s, (x) => fehlt.includes(x)).map((t) => t.join(""));
  assert.deepEqual(stuecke("e"), ["def"]);
  assert.deepEqual(stuecke("a"), ["ab"]);
  assert.deepEqual(stuecke("ai"), ["ab", "hi"]);
  assert.deepEqual(stuecke("ce"), ["bcdef"], "der gemeinsame Nachbar geht nur einmal mit");
  assert.deepEqual(stuecke("abcdefghi"), ["abcdefghi"]);
  assert.deepEqual(stuecke(""), []);
});

const zehn = "abcdefghij".split("").map((b, i) => ({ tag: 1, knoten: "a", stimme: "erzaehler", text: `Satz ${b} ${i}.` }));
const neuerOrdner = () => mkdtempSync(join(tmpdir(), "kunibert-ki-"));
const legeAn = (ordner, saetze) => saetze.forEach((s) => writeFileSync(join(ordner, tonName(s.text, kennungen.erzaehler)), "alt"));

test("vertoneKi sendet nur das Fehlende mit Nachbarn; liegt der ganze Abschnitt im Speicher, kostet es nichts", async () => {
  const ordner = neuerOrdner(), roh = neuerOrdner();
  legeAn(ordner, zehn.filter((_, i) => i !== 5));
  const { sprich, aufrufe } = falscherDialog();
  const mitRoh = async (inputs) => { const r = await sprich(inputs); return { ...r, roh: { audio_base64: r.pcm.toString("base64"), voice_segments: r.segmente } }; };
  const e = await vertoneKi({ liste: zehn, stuecke: zehn, kennungen, ids, sprich: mitRoh, ordner });
  assert.deepEqual(aufrufe.map((a) => a.map((s) => s.text)), [zehn.slice(4, 7).map((s) => s.text)]);
  assert.deepEqual([e.erzeugt, e.zeichen, e.zeichenFehlend], [1, 27, 9]);
  assert.equal(readFileSync(join(ordner, tonName(zehn[4].text, kennungen.erzaehler)), "utf8"), "alt", "der Nachbar bleibt, wie er ist");
  const gespeichert = mitSpeicher(mitRoh, { ordner: roh, modell: "m", sprache: "de" });
  await gespeichert(zehn.map((s) => ({ text: s.text, voice_id: ids.erzaehler })));
  const zweiter = neuerOrdner();
  legeAn(zweiter, zehn.filter((_, i) => i !== 5));
  const n = aufrufe.length;
  const g = await vertoneKi({ liste: zehn, stuecke: zehn, kennungen, ids, sprich: gespeichert, ordner: zweiter });
  assert.deepEqual([g.erzeugt, g.zeichen, aufrufe.length - n], [1, 0, 0]);
});

test("vertoneKi hört bei leerem Guthaben gleich auf, ebenso nach zu vielen Fehlern und vor der Grenze", async () => {
  const viele = Array.from({ length: 20 }, (_, i) => ({ tag: 1, knoten: `k${i}`, stimme: "erzaehler", text: `Satz ${String(i).padStart(2, "0")}.` }));
  const lauf = async (sprich, mehr = {}) => vertoneKi({ liste: viele, stuecke: viele, kennungen, ids, sprich, ordner: neuerOrdner(), ...mehr });
  const { sprich } = falscherDialog();
  let n = 0;
  const leer = await lauf(async (x) => { if (++n > 3) throw new DienstFehler(402); return sprich(x); });
  assert.deepEqual([leer.erzeugt, leer.zeichen, leer.abgebrochen, leer.gruende, n], [3, 24, "Status 402", { "Status 402": 1 }, 4]);
  n = 0;
  const netz = await lauf(async () => { n++; throw new TypeError("fetch failed"); });
  assert.deepEqual([netz.erzeugt, netz.abgebrochen, n], [0, "zu viele Fehler", FEHLER_HINTEREINANDER]);
  n = 0;
  const wackelig = await lauf(async (x) => { if (++n % 3 === 0) throw new DienstFehler(500); return sprich(x); });
  assert.deepEqual([wackelig.erzeugt, wackelig.fehler, wackelig.abgebrochen], [14, 6, null], "einzelne Fehler halten nicht auf");
  const grenze = await lauf(sprich, { hoechstens: 20 });
  assert.deepEqual([grenze.erzeugt, grenze.zeichen, grenze.abgebrochen], [2, 16, "Grenze"]);
});

test("Scheitert der zweite Versuch, gilt die bezahlte erste Antwort; ihr abgeschnittener Satz steht für --einzeln bereit", async () => {
  const ordner = neuerOrdner();
  const liste = zehn.slice(0, 2);
  const { sprich } = falscherDialog();
  let n = 0;
  const dienst = async (inputs) => {
    if (++n === 2) throw new DienstFehler(402);
    const r = await sprich(inputs);
    return { pcm: r.pcm.subarray(0, r.pcm.length - Math.round(0.6 * RATE) * 2), segmente: r.segmente };
  };
  const e = await vertoneKi({ liste, stuecke: liste, kennungen, ids, sprich: dienst, ordner });
  assert.deepEqual([e.erzeugt, e.fehler, e.rand, e.abgebrochen], [2, 0, 1, "Status 402"]);
  assert.deepEqual([...abgeschnittene(ordner)], [tonName(liste[1].text, kennungen.erzaehler)]);
  // Neu gesprochen und sauber: Der Satz ist nicht mehr gemerkt.
  await vertoneKi({ liste: [liste[1]], stuecke: [liste[1]], kennungen, ids, sprich, ordner, ersetzen: true, frisch: true });
  assert.deepEqual([...abgeschnittene(ordner)], []);
});

test("Ein unbrauchbarer zweiter Versuch verdrängt nie den ersten; Antworten ohne Ton gelten nie als fertig; bezahlt zählt immer", async () => {
  const liste = zehn.slice(0, 2), zeichen = liste[0].text.length + liste[1].text.length;
  const { sprich } = falscherDialog();
  const abgeschnitten = (r) => r.pcm.subarray(0, r.pcm.length - Math.round(0.6 * RATE) * 2);
  for (const kaputt of [(r) => ({ pcm: r.pcm, segmente: r.segmente.slice(0, 1) }), (r) => ({ pcm: Buffer.alloc(0), segmente: r.segmente })]) {
    let n = 0;
    const e = await vertoneKi({ liste, stuecke: liste, kennungen, ids, ordner: neuerOrdner(), sprich: async (x) => { const r = await sprich(x); return ++n === 1 ? { pcm: abgeschnitten(r), segmente: r.segmente } : kaputt(r); } });
    assert.deepEqual([e.erzeugt, e.fehler, e.rand, e.zeichen, e.gruende], [2, 0, 1, 2 * zeichen, { "Antwort nicht brauchbar": 1 }]);
  }
  const ordner = neuerOrdner();
  const still = await vertoneKi({ liste, stuecke: liste, kennungen, ids, ordner, sprich: async (x) => ({ pcm: Buffer.alloc(0), segmente: (await sprich(x)).segmente }) });
  assert.deepEqual([still.erzeugt, still.fehler, still.zeichen, readdirSync(ordner)], [0, 2, zeichen, []]);
  // Status 200 mit falscher Form oder ohne JSON ist auch bezahlt.
  for (const json of [async () => ({}), async () => { throw new SyntaxError("kein JSON"); }]) {
    const e = await vertoneKi({ liste, stuecke: liste, kennungen, ids, ordner: neuerOrdner(), sprich: dialog({ schluessel: "x", modell: "m", sprache: "de", holen: async () => ({ ok: true, json }) }) });
    assert.deepEqual([e.erzeugt, e.zeichen, e.gruende], [0, zeichen, { "Antwort nicht brauchbar": 1 }]);
  }
});

test("Lässt sich der Speicher nicht schreiben, werden die Sätze trotzdem fertig; lässt sich der Ton nicht schreiben, wird nichts mehr gekauft", async () => {
  const { sprich } = falscherDialog();
  const datei = join(neuerOrdner(), "kein-ordner"); // eine Datei, wo ein Ordner sein soll
  writeFileSync(datei, "x");
  const dienst = async (x) => { const r = await sprich(x); return { ...r, roh: { audio_base64: r.pcm.toString("base64"), voice_segments: r.segmente } }; };
  const gespeichert = mitSpeicher(dienst, { ordner: datei, modell: "m", sprache: "de" });
  const e = await vertoneKi({ liste: zehn, stuecke: zehn, kennungen, ids, ordner: neuerOrdner(), sprich: gespeichert });
  assert.deepEqual([e.erzeugt, e.fehler], [10, 0]);
  assert.ok(gespeichert.nichtGemerkt > 0);
  const b = await befehl(["--feste"], { ordner: datei });
  assert.deepEqual([b.code, b.stand.anfragen], [1, 0]);
  assert.match(b.text, /Datei nicht gespeichert \(\w+\)\. Nichts erzeugt/);
  assert.equal(b.text.includes(datei), false, "kein Pfad in der Ausgabe");
  // Erst mitten im Lauf nicht mehr schreibbar: nach dem ersten Fehler Schluss.
  const viele = Array.from({ length: 20 }, (_, i) => ({ tag: 1, knoten: `k${i}`, stimme: "erzaehler", text: `Satz ${String(i).padStart(2, "0")}.` }));
  const ordner = neuerOrdner();
  let n = 0;
  const voll = await vertoneKi({ liste: viele, stuecke: viele, kennungen, ids, ordner, sprich: async (x) => { if (++n === 3) mkdirSync(join(ordner, `${tonName(x[0].text, kennungen.erzaehler)}.teil`)); return sprich(x); } });
  assert.deepEqual([voll.erzeugt, n], [2, 3]);
  assert.match(voll.abgebrochen, /^Datei nicht gespeichert/);
});

test("Ein abgeschnittener Rand am Nachbarsatz kostet keinen zweiten Versuch", async () => {
  const ordner = neuerOrdner();
  legeAn(ordner, zehn.filter((_, i) => i !== 0));
  const { sprich } = falscherDialog();
  let n = 0;
  const e = await vertoneKi({ liste: zehn, stuecke: zehn, kennungen, ids, ordner, sprich: async (inputs) => { n++; const r = await sprich(inputs); return { pcm: r.pcm.subarray(0, r.pcm.length - Math.round(0.6 * RATE) * 2), segmente: r.segmente }; } });
  assert.deepEqual([e.erzeugt, e.nochmal, e.rand, n], [1, 0, 0, 1]);
});

test("Eine Antwort ohne Zeitmarke kommt nicht in den Speicher und gilt nicht als da", async () => {
  const roh = neuerOrdner();
  const { sprich } = falscherDialog();
  let n = 0;
  const dienst = async (inputs) => {
    const r = await sprich(inputs);
    const segmente = ++n === 1 ? r.segmente.slice(0, 1) : r.segmente;
    return { pcm: r.pcm, segmente, roh: { audio_base64: r.pcm.toString("base64"), voice_segments: segmente } };
  };
  const gespeichert = mitSpeicher(dienst, { ordner: roh, modell: "m", sprache: "de" });
  const liste = zehn.slice(0, 2);
  const auftrag = { liste, stuecke: liste, kennungen, ids, sprich: gespeichert, ordner: neuerOrdner() };
  const erst = await vertoneKi(auftrag);
  assert.deepEqual([erst.erzeugt, erst.fehler, erst.gruende], [0, 2, { "Antwort nicht brauchbar": 1 }]);
  assert.equal(readdirSync(roh).length, 0);
  assert.equal((await vertoneKi(auftrag)).erzeugt, 2);
});

test("stimmenIds: Gibt es einen Namen doppelt, gilt die schon benutzte Stimme, sonst wird gefragt", async () => {
  const holen = async () => ({ ok: true, json: async () => ({ voices: [{ name: "Kunibert", voice_id: "neu" }, { name: "Kunibert", voice_id: "alt" }], has_more: false }) });
  assert.deepEqual(await stimmenIds(["Kunibert"], { schluessel: "x", holen }), { ids: {}, fehlen: [], doppelt: ["Kunibert"] });
  assert.deepEqual(await stimmenIds(["Kunibert"], { schluessel: "x", holen, bekannt: new Set(["alt"]) }), { ids: { Kunibert: "alt" }, fehlen: [], doppelt: [] });
});

// ---------- Der Befehl selbst, mit einer Attrappe für ElevenLabs ----------

/** Ein ElevenLabs, das nur Stille und Töne liefert und zählt, was gesendet wurde. guthaben: danach Status 402. */
function attrappe({ guthaben = Infinity, dauer = 0.2, stimme = (name) => `id-${name.length}-${[...name].reduce((s, c) => s + c.charCodeAt(0), 0)}` } = {}) {
  const { sprich } = falscherDialog({ dauer, pause: 0.3 });
  const stand = { gesendet: 0, anfragen: 0, texte: [] };
  const holen = async (url, opt = {}) => {
    if (new URL(url).pathname === "/v2/voices") return { ok: true, json: async () => ({ voices: Object.values(ladeKiStimmen().stimmen).map((name) => ({ name, voice_id: stimme(name) })), has_more: false }) };
    const { inputs } = JSON.parse(opt.body);
    const zeichen = inputs.reduce((z, i) => z + i.text.length, 0);
    stand.anfragen++;
    if (stand.gesendet + zeichen > guthaben) return { ok: false, status: 402 };
    stand.gesendet += zeichen;
    stand.texte.push(...inputs.map((i) => i.text));
    const r = await sprich(inputs);
    return { ok: true, json: async () => ({ audio_base64: r.pcm.toString("base64"), voice_segments: r.segmente }) };
  };
  return { holen, stand };
}
async function befehl(argv, { dienst = attrappe(), ordner = neuerOrdner(), rohOrdner = neuerOrdner(), umgebung = {} } = {}) {
  const zeilen = [];
  const sag = (z) => zeilen.push(z);
  const code = await haupt(argv, { umgebung: { ELEVENLABS_API_KEY: "test-schluessel-1234", ...umgebung }, holen: dienst.holen, ordner, rohOrdner, sag, warne: sag, melde: () => undefined });
  const text = zeilen.join("\n");
  assert.equal(text.includes("test-schluessel"), false, "der Schlüssel steht nie in der Ausgabe");
  return { code, text, stand: dienst.stand, ordner, rohOrdner };
}

test("Befehl: --liste sendet nichts; falsche, fehlende und verschluckte Schalter senden nichts", async () => {
  const l = await befehl(["--staffel", "1", "--tag", "1", "--liste"]);
  assert.deepEqual([l.code, l.stand.anfragen], [0, 0]);
  assert.match(l.text, /Staffel 1, Tag 1: \d+ Sätze · schon da: 0 · fehlen: \d+/);
  assert.match(l.text, /Würde senden: [\d.]+ Zeichen/);
  for (const [argv, umgebung, muster] of [
    [["--staffel", "1", "--list"], {}, /--list gibt es nicht/],
    [["--staffel", "1", "--tag"], {}, /--tag fehlt der Wert/],
    [["--staffel", "1", "--tag", "0"], {}, /ganze Zahl/],
    [["--staffel", "1", "--tag", "99"], {}, /keinen Tag 99/],
    [["--tag", "1"], {}, /Welche Staffel\?/],
    [["1"], { npm_config_staffel: "true" }, /npm hat --staffel verschluckt/],
    [[], { npm_config_liste: "true" }, /npm hat --liste verschluckt/],
    [["--feste", "--tag", "1"], {}, /--feste geht nicht zusammen/],
    [["--staffel", "1"], {}, /--hoechstens \d+ für alles/],
  ]) {
    const b = await befehl(argv, { umgebung });
    assert.deepEqual([b.code, b.stand.anfragen], [1, 0], argv.join(" "));
    assert.match(b.text, muster, argv.join(" "));
    assert.match(b.text, /Nichts erzeugt/, argv.join(" "));
  }
});

test("Befehl: --feste spricht die festen Sätze, ein zweiter Lauf sendet nichts; --tag mit --neu lässt sie in Ruhe", async () => {
  const eins = await befehl(["--feste"]);
  const soll = FESTE_SAETZE.reduce((z, s) => z + s.length, 0);
  assert.deepEqual([eins.code, eins.stand.gesendet], [0, soll]);
  assert.ok(soll < OHNE_GRENZE);
  const zwei = await befehl(["--feste"], { ordner: eins.ordner, rohOrdner: eins.rohOrdner });
  assert.deepEqual([zwei.code, zwei.stand.gesendet], [0, 0]);
  const neu = await befehl(["--staffel=1", "--tag=1", "--neu", "--hoechstens=3000"], { ordner: eins.ordner, rohOrdner: eins.rohOrdner });
  assert.ok(neu.stand.gesendet > 0 && neu.stand.gesendet <= 3000);
  assert.equal(neu.stand.texte.some((t) => FESTE_SAETZE.includes(t)), false);
  assert.match(neu.text, /Grenze aus --hoechstens ist erreicht/);
  // Der ganze Tag: Auch am Ende, wo Sätze ohne Platz in der Geschichte stehen, kommt kein fester Satz.
  const ganz = await befehl(["--staffel=1", "--tag=1", "--neu"], { ordner: eins.ordner, rohOrdner: eins.rohOrdner });
  assert.deepEqual([ganz.code, ganz.stand.texte.some((t) => FESTE_SAETZE.includes(t))], [0, false]);
  assert.ok(ganz.stand.gesendet > 3000);
  // Eine Grenze, in die nicht einmal der nächste Abschnitt passt: sagen, wie viel es braucht, statt „weiter mit demselben Befehl“.
  const klein = await befehl(["--staffel=2", "--tag=1", "--hoechstens=5"], { ordner: eins.ordner, rohOrdner: eins.rohOrdner });
  assert.equal(klein.stand.anfragen, 0);
  assert.match(klein.text, /zu klein: Der nächste Abschnitt braucht \d+ Zeichen/);
});

test("Befehl: leeres Guthaben bricht ab und sagt es; der nächste Lauf macht dort weiter", async () => {
  const eins = await befehl(["--staffel", "1", "--tag", "1"], { dienst: attrappe({ guthaben: 4000 }) });
  assert.equal(eins.code, 1);
  assert.match(eins.text, /Status 402 \(1×\)/);
  assert.match(eins.text, /Guthaben ist wohl leer/);
  assert.ok(eins.stand.gesendet > 0 && eins.stand.gesendet <= 4000);
  const zwei = await befehl(["--staffel", "1", "--tag", "1"], { ordner: eins.ordner, rohOrdner: eins.rohOrdner });
  assert.equal(zwei.code, 0);
  assert.equal(zwei.stand.texte.some((t) => eins.stand.texte.includes(t) && t.length > 40), false, "nichts Langes zweimal");
  assert.match(zwei.text, /fehlen: 0 /);
});

test("Befehl: Hat eine Figur plötzlich eine andere Stimme, hält er an und lässt stimmen.json stehen", async () => {
  const eins = await befehl(["--feste"]);
  const datei = join(eins.ordner, "stimmen.json");
  const vorher = readFileSync(datei, "utf8");
  const anders = () => attrappe({ stimme: (name) => `anders-${name.length}` });
  const zwei = await befehl(["--feste"], { ordner: eins.ordner, dienst: anders() });
  assert.deepEqual([zwei.code, zwei.stand.anfragen], [1, 0]);
  assert.match(zwei.text, /--neue-stimmen/);
  assert.equal(readFileSync(datei, "utf8"), vorher);
  // Gewollt, aber das Guthaben ist leer: Nichts erzeugt, also zeigt stimmen.json weiter auf die vorhandenen Dateien.
  const leer = await befehl(["--feste", "--neue-stimmen"], { ordner: eins.ordner, dienst: { ...attrappe({ guthaben: 0, stimme: (n) => `anders-${n.length}` }) } });
  assert.equal(leer.code, 1);
  assert.equal(readFileSync(datei, "utf8"), vorher);
  assert.equal((await befehl(["--feste", "--neue-stimmen"], { ordner: eins.ordner, dienst: anders() })).code, 0);
  assert.notEqual(readFileSync(datei, "utf8"), vorher);
});

test("Befehl: --einzeln spricht gemerkte abgeschnittene Sätze neu, auch am Speicher vorbei", async () => {
  // Lange Töne: Keine Datei fällt schon auf, weil sie zu kurz für ihren Text ist.
  const lang = () => attrappe({ dauer: Math.ceil(Math.max(...FESTE_SAETZE.map((s) => s.length)) * MIN_SEK_JE_ZEICHEN) + 1 });
  const eins = await befehl(["--feste"], { dienst: lang() });
  const orte = { ordner: eins.ordner, rohOrdner: eins.rohOrdner };
  const kennung = JSON.parse(readFileSync(join(eins.ordner, "stimmen.json"), "utf8")).erzaehler;
  const satz = FESTE_SAETZE[0];
  const nurSatz = ["--staffel", "1", "--tag", "1", "--einzeln"];
  assert.equal((await befehl(nurSatz, { ...orte, dienst: lang() })).stand.anfragen, 0, "alles sauber: nichts zu tun");
  // Beim zweiten Mal liegt die Antwort auf genau diesen Satz schon im Speicher. Sie ist ja die unsaubere: trotzdem neu.
  for (const mal of [1, 2]) {
    writeFileSync(join(eins.ordner, "abgeschnitten.json"), JSON.stringify([tonName(satz, kennung)]));
    const liste = await befehl([...nurSatz, "--liste"], { ...orte, dienst: lang() });
    assert.equal(liste.stand.anfragen, 0);
    assert.match(liste.text, new RegExp(`würde senden: ${satz.length} Zeichen`));
    const lauf = await befehl(nurSatz, { ...orte, dienst: lang() });
    assert.deepEqual(lauf.stand.texte, [satz], `Mal ${mal}`);
    assert.equal(abgeschnittene(eins.ordner).has(tonName(satz, kennung)), false);
  }
});
