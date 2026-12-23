import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { erzeugeKlaenge, fehlerHilfe, freieNummern, haupt, ladeKlangKi, musikstueck, pruefeKlangKi, soundeffekt, zuMono } from "./klang-ki.mjs";
import { KLANG_AUFGABEN, klangAufbereiten, KLANG_BLENDE, KLANG_PEGEL, klangStand, ohneBeschreibung, versuchDatei } from "./aufnehmen.mjs";
import { ladeStaffel, staffelOrte } from "./folge.mjs";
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

test("klang-ki.json: alle Geräusche des Tonstudios, auch die vier früheren von Freesound und die von Staffel 2 und 3", () => {
  const ki = ladeKlangKi(), geraeusche = KLANG_AUFGABEN.filter((k) => k.art === "geraeusch");
  assert.deepEqual(Object.keys(ki.klaenge).sort(), geraeusche.map((k) => k.name).sort());
  // Bestellt wird, was das Tonstudio verlangt (das Brüllen ist länger: Es füllt das Fenster im Takt).
  for (const a of geraeusche.filter((k) => k.staffel)) {
    const k = ki.klaenge[a.name];
    assert.ok(k.sekunden >= a.laenge[0] && k.sekunden <= a.laenge[1], `${a.name}: ${k.sekunden} s bestellt, ${a.laenge[0]} bis ${a.laenge[1]} s geplant`);
    assert.match(k.text, /No music, no voices\.$|no music, no voices\.$/, a.name);
  }
});

test("Musik: jedes Stück des Tonstudios steht unter „musik“, Geräusche dürfen dort nicht stehen", () => {
  const ki = ladeKlangKi();
  assert.deepEqual(Object.keys(ki.musik.stuecke).sort(), KLANG_AUFGABEN.filter((k) => k.art === "musik").map((k) => k.name).sort());
  for (const [name, k] of Object.entries(ki.musik.stuecke)) {
    const a = KLANG_AUFGABEN.find((x) => x.name === name);
    assert.ok(k.sekunden >= a.laenge[0] && k.sekunden <= a.laenge[1], `${name}: Länge wie im Musik-Plan`);
    assert.match(k.text, /no vocals/, name);
  }
  const f = pruefeKlangKi({ modell: "m", einfluss: 0.5, klaenge: {}, musik: { modell: "x", stuecke: { topf: { sekunden: 8, anzahl: 3, text: "a pot of soup" }, morgenlied: { sekunden: 2, anzahl: 3, text: "a morning tune" } } } });
  assert.match(f.join("\n"), /topf“ ist ein Geräusch/);
  assert.match(f.join("\n"), /morgenlied“ \(Musik\): sekunden zwischen 3 und 30/);
});

test("musikstueck fragt nur Instrumente in der Rate des Geräts an; Fehler nur mit Status", async () => {
  let gesendet;
  const holen = async (url, opt) => { gesendet = { url: String(url), opt }; return { ok: true, headers: new Headers(), arrayBuffer: async () => new Uint8Array([1, 0]).buffer }; };
  const r = await musikstueck({ schluessel: "test-schluessel-1234", modell: "music_v2_5", holen })({ text: "tune", sekunden: 8 });
  assert.match(gesendet.url, /\/v1\/music\?output_format=pcm_24000$/);
  assert.deepEqual(JSON.parse(gesendet.opt.body), { prompt: "tune", music_length_ms: 8000, model_id: "music_v2_5", force_instrumental: true });
  assert.deepEqual([r.pcm.length, r.kosten], [2, 0]);
  await assert.rejects(musikstueck({ schluessel: "x", modell: "m", holen: async () => ({ ok: false, status: 402 }) })({ text: "a", sekunden: 3 }), (e) => e instanceof DienstFehler && e.status === 402);
});

test("Tonstudio: Musik wird nach dem Musik-Plan geblendet (1,5 s ein, 2 s aus, Abendlied 4 s)", () => {
  assert.deepEqual(KLANG_BLENDE, { musik: [1.5, 2], abendlied: [1.5, 4] });
  const n = 24000 * 10, wav = Buffer.alloc(44 + 2 * n);
  wav.write("RIFF", 0, "latin1"); wav.writeUInt32LE(36 + 2 * n, 4); wav.write("WAVEfmt ", 8, "latin1"); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(24000, 24); wav.writeUInt32LE(48000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36, "latin1"); wav.writeUInt32LE(2 * n, 40);
  for (let i = 0; i < n; i++) wav.writeInt16LE(Math.round(Math.sin(i / 5) * 8000), 44 + 2 * i);
  const pegel = (w, von, bis) => { let s = 0; for (let i = von; i < bis; i++) s += w.readInt16LE(44 + 2 * i) ** 2; return Math.sqrt(s / (bis - von)); };
  const m = klangAufbereiten(wav, { pegelDb: KLANG_PEGEL.musik, ein: 1.5, aus: 4 }).wav, len = (m.length - 44) / 2;
  assert.ok(pegel(m, 0, 2400) < 0.1 * pegel(m, 48000, 72000), "leise am Anfang");
  assert.ok(pegel(m, len - 24000 - 2400, len - 24000) < 0.4 * pegel(m, 48000, 72000), "eine Sekunde vor Schluss schon deutlich leiser");
  const g = klangAufbereiten(wav, { pegelDb: KLANG_PEGEL.geraeusch }).wav;
  assert.ok(pegel(g, 2400, 4800) > 0.8 * pegel(g, 48000, 72000), "Geräusche weiter nur 30 ms");
});

test("zuMono: Stereo von ElevenLabs (doppelt so lang wie bestellt) wird gemittelt, Mono bleibt", () => {
  const rate = 24000, sek = 2;
  const stereo = Buffer.alloc(sek * rate * 4);
  for (let i = 0; i < sek * rate; i++) { stereo.writeInt16LE(1000, 4 * i); stereo.writeInt16LE(3000, 4 * i + 2); }
  const m = zuMono(stereo, sek);
  assert.equal(m.length, sek * rate * 2);
  assert.deepEqual([m.readInt16LE(0), m.readInt16LE(m.length - 2)], [2000, 2000]);
  const mono = Buffer.alloc(sek * rate * 2 + 1, 7);
  assert.equal(zuMono(mono, sek).length, sek * rate * 2);
  assert.equal(zuMono(Buffer.alloc(Math.round(1.4 * sek * rate) * 2), sek).length, Math.round(1.4 * sek * rate) * 2, "näher an Mono: bleibt");
});

test("erzeugeKlaenge speichert Stereo-Antworten als Mono mit der bestellten Länge", async () => {
  const ordner = mkdtempSync(join(tmpdir(), "kunibert-klang-ki-"));
  const stereo = async ({ sekunden }) => ({ pcm: Buffer.alloc(sekunden * 24000 * 4, 1), kosten: 0 });
  await erzeugeKlaenge({ klaenge: { pferd: { sekunden: 1.5, anzahl: 1, text: "horse" } }, erzeuge: stereo, ordner });
  const wav = readFileSync(join(ordner, "pferd", "versuch-1.wav"));
  assert.equal((wav.length - 44) / 2 / 24000, 1.5);
});

test("erzeugeKlaenge: Lässt sich nicht speichern, wird nichts gekauft; Bezahltes ohne Ton zählt zu den Kosten", async () => {
  const klaenge = { a: { text: "x", sekunden: 1, anzahl: 3 }, b: { text: "y", sekunden: 1, anzahl: 3 } };
  const datei = join(mkdtempSync(join(tmpdir(), "kunibert-klang-ki-")), "kein-ordner");
  writeFileSync(datei, "x");
  let n = 0;
  const voll = await erzeugeKlaenge({ klaenge, ordner: datei, erzeuge: async () => { n++; return { pcm: Buffer.alloc(100), kosten: 40 }; } });
  assert.deepEqual([n, voll.erzeugt, voll.fehler, voll.abgebrochen], [0, 0, 1, true]);
  assert.match(Object.keys(voll.gruende)[0], /^Datei nicht gespeichert/);
  const leer = await erzeugeKlaenge({ klaenge, ordner: mkdtempSync(join(tmpdir(), "kunibert-klang-ki-")), erzeuge: async () => ({ pcm: Buffer.alloc(0), kosten: 40 }) });
  assert.deepEqual([leer.erzeugt, leer.kosten, leer.gruende], [0, 200, { "Antwort nicht brauchbar": 5 }]);
});

test("Befehl: erzeugt nur, was genannt ist; ohne Schalter, mit --liste oder mit Tippfehler wird nichts gesendet", async () => {
  const lauf = async (argv, umgebung = {}) => {
    const zeilen = [], anfragen = [], sag = (z) => zeilen.push(z);
    const holen = async (url, opt) => { anfragen.push(JSON.parse(opt.body)); return { ok: true, headers: new Headers({ "character-cost": "40" }), arrayBuffer: async () => new Uint8Array(4800).buffer }; };
    const ordner = mkdtempSync(join(tmpdir(), "kunibert-klang-ki-"));
    const code = await haupt(argv, { umgebung: { ELEVENLABS_API_KEY: "test-schluessel-1234", ...umgebung }, holen, ordner, sag, warne: sag, melde: () => undefined });
    assert.equal(zeilen.join("").includes("test-schluessel"), false);
    return { code, text: zeilen.join("\n"), anzahl: anfragen.length };
  };
  // Nur die Klänge der Staffel: „--alle“ kaufte sonst schon die von Staffel 3 mit.
  const anzahl = (n) => Object.entries({ ...ladeKlangKi().klaenge, ...ladeKlangKi().musik.stuecke }).filter(([name]) => Object.hasOwn(ladeStaffel(staffelOrte(n).staffel).klaenge, name)).reduce((s, [, k]) => s + k.anzahl, 0);
  const alle = anzahl(1);
  assert.equal(alle, 47, "Staffel 1 wie vor den Klängen von Staffel 2 und 3");
  for (const [argv, n] of [[[], 1], [["--liste"], 1], [["--liste", "--alle"], 1], [["--staffel", "2"], 2], [["--liste", "--staffel=3"], 3]]) {
    const r = await lauf(argv);
    assert.deepEqual([r.code, r.anzahl], [0, 0], argv.join(" "));
    assert.match(r.text, new RegExp(`^Staffel ${n}: Fehlen: ${anzahl(n)} Versuche, zusammen \\d+(,\\d+)? s Geräusch und \\d+(,\\d+)? s Musik\\.`));
  }
  assert.match((await lauf(["--nur", "amboss", "--liste"])).text, /^„amboss“: Fehlen: 3 Versuche, zusammen 36 s Geräusch und 0 s Musik\.$/);
  for (const [argv, umgebung] of [[["--nurr", "hahn"], {}], [["--nur"], {}], [["--nur", "gibtsnicht"], {}], [["hahn"], { npm_config_nur: "true" }], [["--alle", "--staffel", "99"], {}], [["--alle", "--staffel", "zwei"], {}], [["--nur", "hahn", "--staffel", "2"], {}]]) {
    const r = await lauf(argv, umgebung);
    assert.deepEqual([r.code, r.anzahl], [1, 0], argv.join(" "));
  }
  for (const argv of [["--nur", "hahn"], ["--nur=hahn"]]) assert.deepEqual([(await lauf(argv)).anzahl], [ladeKlangKi().klaenge.hahn.anzahl]);
  assert.equal((await lauf(["--alle"])).anzahl, alle);
  assert.equal((await lauf(["--alle", "--staffel", "2"])).anzahl, anzahl(2));
  // Klänge ohne Beschreibung kann niemand erzeugen: Beim Zählen und nach dem Erzeugen steht, welche es sind.
  for (const { staffel, namen } of ohneBeschreibung()) for (const art of ["--liste", "--alle"]) {
    const { text } = await lauf([art, "--staffel", String(staffel)]);
    assert.ok(text.includes(`Staffel ${staffel}, noch ohne Beschreibung`) && namen.every((x) => text.includes(x)), `${art}: ${text}`);
  }
});
