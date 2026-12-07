import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { abschnitte, alsWav, amRand, unsauber, dialog, DienstFehler, kiKennung, ladeKiStimmen, mitSpeicher, pruefeKiStimmen, schneide, stimmenIds, vertoneKi, zeitenDerSaetze } from "./vertonen-ki.mjs";
import { alleFolgen, ERZAEHLER, ladeFolge, ladeStaffel } from "./folge.mjs";
import { alleTeile, tonName, ZIEL_RATE } from "./ton.mjs";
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
  assert.deepEqual(e, { gesamt: 3, vorhanden: 0, erzeugt: 3, fehler: 0, zeichen: liste.reduce((z, s) => z + s.text.length, 0), nochmal: 0, rand: 0 });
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

test("vertoneKi spricht einen am Rand abgeschnittenen Abschnitt einmal neu, auch aus dem Speicher, und nimmt den besseren", async () => {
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
  // --neu: Der abgeschnittene Abschnitt kommt aus dem Speicher und wird noch einmal gesprochen (kostet seine Zeichen).
  const neu = await vertoneKi({ liste, stuecke: liste, kennungen, ids, sprich: gespeichert, ordner, ersetzen: true });
  assert.deepEqual([neu.erzeugt, neu.nochmal, neu.rand, neu.zeichen, aufrufe], [2, 1, 0, 12, 2]);
  assert.equal(leiseAmRand(readFileSync(join(ordner, tonName("„Zwei.“", kennungen.kunibert))).subarray(44)), true);
  // Die saubere Antwort liegt jetzt im Speicher: Noch einmal --neu kostet nichts.
  const wieder = await vertoneKi({ liste, stuecke: liste, kennungen, ids, sprich: gespeichert, ordner, ersetzen: true });
  assert.deepEqual([wieder.nochmal, wieder.zeichen, aufrufe], [0, 0, 2]);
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
