// Tests für das Schneiden geladener Klänge (abenteuer/klang.mjs): jede übliche WAV-Datei wird zur Datei fürs Gerät,
// Geräusche schwellen an (mindestens 0,3 s, außer hammer, amboss und steinchen), die Spitze bleibt unter der lautesten Stimme,
// und kein Stück eines Klangs ist lauter als die laute Sprache. Alle Töne hier sind gerechnet; im Repo liegt keine Tondatei.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  KlangFehler, EIN_MIN, MUSIK_BLENDE_MIN, OHNE_ANSCHWELLEN, KLANG_NAMEN, SELBST_ERZEUGT, KLANG_LAENGE, QUELLE_MAX_SEKUNDEN,
  klangRegeln, leseWavKopf, leseMono, aufRate, klangSchneiden, lautesteStimme, spitzenGrenze, schneideDatei, pruefeKlang, klangListe, leseAngaben, fehlerText,
} from "./klang.mjs";
import { KLANG_PEGEL, KLANG_MAX_SPITZE, KLANG_MAX_STUECK_DB, ZIEL_SPRACHE_DB, MAX_SPITZE, klangAufbereiten, lautestesStueck, sprachPegel } from "./aufnehmen.mjs";
import { passtZumGeraet } from "./karte.mjs";
import { ladeStaffel } from "./folge.mjs";
import { ZIEL_RATE } from "./ton.mjs";
import { wavKopf } from "./wind.mjs";

const HIER = dirname(fileURLToPath(import.meta.url));

/** Ein gleichmäßiger Ton als Zahlenreihe (−1 bis 1). */
const ton = (sek, hz, laut = 0.4, rate = ZIEL_RATE) => Float64Array.from({ length: Math.round(sek * rate) }, (_, i) => laut * Math.sin((2 * Math.PI * hz * i) / rate));
const stille = (sek, rate = ZIEL_RATE) => new Float64Array(Math.round(sek * rate));
const reihe = (...teile) => { const aus = new Float64Array(teile.reduce((s, t) => s + t.length, 0)); let o = 0; for (const t of teile) { aus.set(t, o); o += t.length; } return aus; };
/** Derselbe Ton, der von selbst anschwillt und ausklingt (je "sek" Sekunden). */
const weich = (x, sek) => x.map((v, i) => v * Math.min(1, i / (sek * ZIEL_RATE), (x.length - 1 - i) / (sek * ZIEL_RATE)));

/**
 * Eine WAV-Datei, wie sie aus dem Netz kommt: beliebige Rate, 8 bis 32 Bit oder Gleitkomma, ein oder mehrere Kanäle
 * (alle mit demselben Ton), wahlweise mit erweitertem Kopf und einem Abschnitt ungerader Länge vor den Tönen.
 */
function wavDatei(werte, { rate = 44100, kanaele = 2, bits = 16, gleitkomma = false, erweitert = false, davor = false, art } = {}) {
  const bytes = bits / 8, block = kanaele * bytes, daten = Buffer.alloc(werte.length * block);
  for (let i = 0; i < werte.length; i++) for (let c = 0; c < kanaele; c++) {
    const o = i * block + c * bytes, v = Math.max(-1, Math.min(1, werte[i]));
    if (gleitkomma) { if (bits === 32) daten.writeFloatLE(v, o); else daten.writeDoubleLE(v, o); }
    else if (bits === 8) daten[o] = Math.round(v * 127) + 128;
    else if (bits === 16) daten.writeInt16LE(Math.round(v * 32767), o);
    else if (bits === 24) daten.writeIntLE(Math.round(v * 8388607), o, 3);
    else daten.writeInt32LE(Math.round(v * 2147483647), o);
  }
  const zahlArt = art ?? (gleitkomma ? 3 : 1), fmt = Buffer.alloc(erweitert ? 40 : 16);
  fmt.writeUInt16LE(erweitert ? 0xfffe : zahlArt, 0); fmt.writeUInt16LE(kanaele, 2); fmt.writeUInt32LE(rate, 4);
  fmt.writeUInt32LE(rate * block, 8); fmt.writeUInt16LE(block, 12); fmt.writeUInt16LE(bits, 14);
  if (erweitert) { fmt.writeUInt16LE(22, 16); fmt.writeUInt16LE(bits, 18); fmt.writeUInt32LE(3, 20); fmt.writeUInt16LE(zahlArt, 24); Buffer.from("000000001000800000aa00389b71", "hex").copy(fmt, 26); }
  const stueck = (id, inhalt) => { const k = Buffer.alloc(8); k.write(id, 0, "latin1"); k.writeUInt32LE(inhalt.length, 4); return Buffer.concat([k, inhalt, Buffer.alloc(inhalt.length & 1)]); };
  const rumpf = Buffer.concat([Buffer.from("WAVE", "latin1"), stueck("fmt ", fmt), ...(davor ? [stueck("LIST", Buffer.from("INFOISFT\x05\x00\x00\x00Lavf\x00", "latin1"))] : []), stueck("data", daten)]);
  const kopf = Buffer.alloc(8); kopf.write("RIFF", 0, "latin1"); kopf.writeUInt32LE(rumpf.length, 4);
  return Buffer.concat([kopf, rumpf]);
}
/** Eine Datei im Format des Geräts (mono, 16 Bit, 24 000 Hz), zum Beispiel ein Satz der Stimme. */
const geraeteWav = (werte) => { const b = Buffer.concat([wavKopf(werte.length), Buffer.alloc(2 * werte.length)]); werte.forEach((v, i) => b.writeInt16LE(Math.round(v * 32767), 44 + 2 * i)); return b; };

const werte = (wav) => Float64Array.from({ length: (wav.length - 44) / 2 }, (_, i) => wav.readInt16LE(44 + 2 * i) / 32768);
const rms = (x, von, bis) => { let s = 0; for (let i = von; i < bis; i++) s += x[i] * x[i]; return Math.sqrt(s / (bis - von)); };
/** Tonhöhe eines Stücks über seine Nulldurchgänge. */
const hertz = (x, vonSek, bisSek) => { const a = Math.round(vonSek * ZIEL_RATE), b = Math.round(bisSek * ZIEL_RATE); let z = 0; for (let i = a + 1; i < b; i++) if ((x[i - 1] < 0) !== (x[i] < 0)) z++; return z / 2 / (bisSek - vonSek); };
/** Wie laut die Datei in Stücken von 10 ms ist. */
const stuecke = (wav) => { const x = werte(wav), f = ZIEL_RATE / 100; return Array.from({ length: Math.floor(x.length / f) }, (_, i) => rms(x, i * f, (i + 1) * f)); };
/** Nach wie vielen Sekunden ein gleichmäßiger Ton zum ersten Mal 90 % seiner vollen Lautstärke hat. */
const zeitBisVoll = (wav) => { const s = stuecke(wav), voll = Math.max(...s); return s.findIndex((v) => v >= 0.9 * voll) / 100; };
const fehler = (tu, ...muster) => assert.throws(tu, (e) => { assert.ok(e instanceof KlangFehler, `KlangFehler erwartet, bekam: ${e}`); for (const m of muster) assert.match(e.message, m); return true; });

// ---------- Format ----------

const FORMATE = [
  ["44,1 kHz, 16 Bit, Stereo", { rate: 44100, bits: 16 }],
  ["48 kHz, 24 Bit, Stereo", { rate: 48000, bits: 24 }],
  ["96 kHz, 24 Bit, Stereo", { rate: 96000, bits: 24 }],
  ["48 kHz, 32 Bit Gleitkomma, Stereo", { rate: 48000, bits: 32, gleitkomma: true }],
  ["48 kHz, 32 Bit ganze Zahlen, Stereo", { rate: 48000, bits: 32 }],
  ["64 kHz, 16 Bit, Stereo", { rate: 64000, bits: 16 }],
  ["22,05 kHz, 8 Bit, Mono", { rate: 22050, bits: 8, kanaele: 1 }],
  ["24 kHz, 16 Bit, Mono (passt schon)", { rate: 24000, bits: 16, kanaele: 1 }],
  ["44,1 kHz, 64 Bit Gleitkomma, Mono", { rate: 44100, bits: 64, gleitkomma: true, kanaele: 1 }],
  ["48 kHz, 24 Bit, erweiterter Kopf, Abschnitt vor den Tönen", { rate: 48000, bits: 24, erweitert: true, davor: true }],
];
for (const [titel, format] of FORMATE) {
  test(`Format: ${titel} wird zur Datei fürs Gerät, Länge und Tonhöhe bleiben`, () => {
    const e = klangSchneiden(wavDatei(ton(3, 440, 0.4, format.rate), format), { name: "bach", von: 0.5, bis: 2.5 });
    assert.ok(passtZumGeraet(e.wav), "mono, 16 Bit, 24 000 Hz, Kopf mit 44 Byte");
    assert.equal(e.wav.readUInt32LE(40), e.wav.length - 44);
    assert.ok(Math.abs(e.sekunden - 2) < 0.002, `Länge ${e.sekunden}`);
    assert.ok(Math.abs(hertz(werte(e.wav), 0.5, 1.5) - 440) < 3, `Tonhöhe ${hertz(werte(e.wav), 0.5, 1.5)}`);
    assert.ok(Math.abs(e.pegelDb - KLANG_PEGEL.geraeusch) < 0.7, `Pegel ${e.pegelDb}`);
  });
}

test("WAV-Kopf: Kanäle, Rate und Zahl der Töne stimmen; eine abgebrochene Datei zählt, soweit sie reicht", () => {
  const roh = wavDatei(ton(1, 440, 0.4, 48000), { rate: 48000, bits: 24, erweitert: true, davor: true });
  const k = leseWavKopf(roh);
  assert.deepEqual([k.art, k.kanaele, k.rate, k.bits, k.block, k.frames], [1, 2, 48000, 24, 6, 48000]);
  assert.ok(Math.abs(Math.max(...leseMono(roh, k, 0, 1000)) - 0.4) < 0.01, "Mittel beider Kanäle");
  const halb = leseWavKopf(roh.subarray(0, roh.length - 24000 * 6));
  assert.equal(halb.frames, 24000, "Der Kopf nennt mehr Töne, als da sind");
  assert.equal(leseMono(roh, k, 10, 5).length, 0);
});

test("Abtastrate: Hohe Töne spiegeln nicht ins Hörbare, tiefe bleiben gleich laut", () => {
  const mitte = (x) => rms(x, Math.floor(x.length * 0.25), Math.floor(x.length * 0.75));
  const voll = 0.5 / Math.SQRT2;
  for (const rate of [44100, 48000, 64000, 96000]) {
    for (const hz of [13000, 15000]) assert.ok(mitte(aufRate(ton(0.4, hz, 0.5, rate), rate)) < voll * 0.01, `${hz} Hz bei ${rate} Hz muss mindestens 40 dB leiser werden`);
    for (const hz of [200, 1000, 8000]) assert.ok(Math.abs(mitte(aufRate(ton(0.4, hz, 0.5, rate), rate)) / voll - 1) < 0.02, `${hz} Hz bei ${rate} Hz bleibt gleich laut`);
    assert.ok(Math.abs(aufRate(ton(0.4, 1000, 0.5, rate), rate).length - 0.4 * ZIEL_RATE) <= 1);
  }
  const hoch = aufRate(ton(0.4, 1000, 0.5, 22050), 22050);
  assert.ok(Math.abs(mitte(hoch) / voll - 1) < 0.02 && Math.abs(hoch.length - 0.4 * ZIEL_RATE) <= 1, "auch von einer kleineren Rate hinauf");
  const gleich = ton(0.1, 1000);
  assert.deepEqual(aufRate(gleich, ZIEL_RATE), gleich);
});

// ---------- Schneiden ----------

test("Ausschnitt: --von und --bis nehmen genau dieses Stück", () => {
  const roh = wavDatei(reihe(ton(1, 300, 0.4, 44100), ton(1, 1200, 0.4, 44100), ton(1, 300, 0.4, 44100)));
  const e = klangSchneiden(roh, { name: "knistern", von: 1.1, bis: 1.9, aus: 0.2 });
  assert.ok(Math.abs(e.sekunden - 0.8) < 0.002);
  assert.ok(Math.abs(hertz(werte(e.wav), 0.35, 0.55) - 1200) < 10, "das mittlere Stück, nicht der Anfang");
  assert.ok(e.hinweise.some((h) => /Länge 0,8 s, geplant 3 bis 5 s/.test(h)), "sagt, wie lang der Klang sein soll");
});

test("Ohne Ausschnitt fällt die Stille vorn und hinten weg; hinten bleibt der Nachklang", () => {
  const roh = wavDatei(reihe(stille(1, 44100), ton(3, 500, 0.4, 44100), stille(1, 44100)));
  const e = klangSchneiden(roh, { name: "knistern" });
  assert.ok(Math.abs(e.sekunden - 3.2) < 0.01, `Länge ${e.sekunden}`);
  const schlag = klangSchneiden(roh, { name: "hammer" });
  assert.ok(Math.abs(schlag.sekunden - 3.205) < 0.01, "vor einem Schlag bleibt so viel stehen, wie die Blende lang ist");
});

test("Eine sehr leise Quelle geht mit Hinweis; erst fast nichts heißt „nichts zu hören“", () => {
  const leise = klangSchneiden(wavDatei(ton(5, 440, 0.005, 48000), { rate: 48000, bits: 24 }), { name: "bach" });
  assert.ok(Math.abs(leise.pegelDb - KLANG_PEGEL.geraeusch) < 0.7, `Pegel ${leise.pegelDb}`);
  assert.ok(Math.abs(leise.sekunden - 5) < 0.02, `auch bei leiser Quelle fällt nur die Stille weg: ${leise.sekunden} s`);
  assert.ok(leise.hinweise.some((h) => /sehr leise \(Spitze 0,005\)/.test(h)));
  fehler(() => klangSchneiden(wavDatei(ton(3, 440, 0.0005, 48000), { rate: 48000, bits: 24 }), { name: "bach" }), /nichts zu hören/);
});

test("Derselbe Aufruf ergibt dieselbe Datei", () => {
  const roh = wavDatei(ton(3, 700, 0.3, 48000), { rate: 48000, bits: 24 });
  assert.ok(klangSchneiden(roh, { name: "zischen" }).wav.equals(klangSchneiden(roh, { name: "zischen" }).wav));
});

// ---------- Anschwellen ----------

const staffel = ladeStaffel();
const ZUM_LADEN = [...new Set([...Object.keys(staffel.klaenge), ...KLANG_NAMEN])].filter((n) => !SELBST_ERZEUGT[n]);

test("Jeder Klang der Staffel hat Regeln; nur hammer, amboss und steinchen dürfen hart beginnen", () => {
  assert.ok(ZUM_LADEN.length >= 14);
  for (const name of [...ZUM_LADEN, ...Object.keys(SELBST_ERZEUGT)]) {
    const r = klangRegeln(name);
    assert.ok(r.pegelDb < ZIEL_SPRACHE_DB, `${name}: leiser als die Sprache`);
    assert.ok(r.ein >= r.einMin && r.aus >= r.ausMin && r.stille >= 0.1);
    if (r.art === "geraeusch") assert.equal(r.einMin, OHNE_ANSCHWELLEN.has(name) ? 0.005 : EIN_MIN, name);
    else assert.ok(r.ein >= 1.5 && r.aus >= 2 && r.stille >= 0.4 && r.pegelDb <= KLANG_PEGEL.musik && r.einMin === MUSIK_BLENDE_MIN, `${name}: Musik nach dem Musik-Plan`);
  }
  assert.equal(EIN_MIN, 0.3);
  assert.deepEqual([...OHNE_ANSCHWELLEN].sort(), ["amboss", "hammer", "steinchen"]);
  assert.equal(klangRegeln("abendlied").aus, 4);
  assert.equal(klangRegeln("abendlied").pegelDb, KLANG_PEGEL.abendlied);
  for (const name of Object.keys(KLANG_LAENGE)) assert.ok(KLANG_NAMEN.includes(name) && klangRegeln(name).laenge[0] < klangRegeln(name).laenge[1]);
  assert.ok(KLANG_MAX_STUECK_DB <= ZIEL_SPRACHE_DB, "kein Stück eines Klangs ist lauter als die laute Sprache");
});

for (const name of ZUM_LADEN) {
  test(`Einblenden: „${name}“ ${OHNE_ANSCHWELLEN.has(name) ? "behält seinen Anschlag" : "schwillt an"}, beginnt und endet bei null`, () => {
    const r = klangRegeln(name);
    const e = klangSchneiden(geraeteWav(ton(r.art === "musik" ? 12 : 3, 1000)), { name });
    const s = stuecke(e.wav), n = Math.round(e.sekunden * ZIEL_RATE), voll = Math.max(...s);
    assert.equal(e.wav.readInt16LE(44), 0, "erster Wert ist null");
    assert.equal(e.wav.readInt16LE(44 + 2 * (n - 1)), 0, "letzter Wert vor der Stille ist null");
    assert.equal(e.wav.length, 44 + 2 * (n + Math.round(r.stille * ZIEL_RATE)), "dahinter steht Stille");
    assert.ok(werte(e.wav).subarray(n).every((v) => v === 0));
    assert.ok(s[Math.round(e.sekunden * 100) - 1] < 0.2 * voll, "klingt aus");
    assert.ok(!e.hinweise.some((h) => /plötzlich/.test(h)), e.hinweise.join("; "));
    const t = zeitBisVoll(e.wav);
    if (OHNE_ANSCHWELLEN.has(name)) {
      assert.ok(t <= 0.01, `Anschlag nach ${t} s`);
    } else {
      assert.ok(t >= (r.art === "musik" ? 1.1 : 0.2), `volle Lautstärke schon nach ${t} s`);
      for (let i = 1; i < 20; i++) assert.ok(s[i] > s[i - 1], `wird in den ersten 0,2 s stetig lauter (Stück ${i})`);
      assert.ok(s[0] < 0.02 * voll, "die ersten 10 ms sind fast still");
    }
  });
}

test("Einblenden: Wer bei einem Geräusch weniger als 0,3 s verlangt, bekommt 0,3 s und einen Hinweis", () => {
  const roh = geraeteWav(ton(3, 1000));
  for (const name of ZUM_LADEN.filter((n) => klangRegeln(n).art === "geraeusch" && !OHNE_ANSCHWELLEN.has(n))) {
    const e = klangSchneiden(roh, { name, ein: 0.01, aus: 0.001 });
    assert.equal(e.ein, EIN_MIN, name);
    assert.ok(zeitBisVoll(e.wav) >= 0.2, name);
    assert.ok(e.hinweise.some((h) => /Einblenden auf 0,3 s gesetzt/.test(h)) && e.hinweise.some((h) => /Ausblenden auf 0,05 s gesetzt/.test(h)), name);
  }
  assert.ok(zeitBisVoll(klangSchneiden(roh, { name: "bach", ein: 1.2 }).wav) >= 0.9, "länger geht immer");
  const unsinn = klangSchneiden(roh, { name: "bach", ein: NaN, aus: NaN });
  assert.deepEqual([unsinn.ein, unsinn.aus], [EIN_MIN, 0.05], "auch eine Angabe, die keine Zahl ist, schaltet die Blende nicht ab");
  assert.ok(zeitBisVoll(unsinn.wav) >= 0.2 && unsinn.wav.readInt16LE(44) === 0);
});

test("Musik: Blenden nach dem Musik-Plan; kürzer nur mit Hinweis, und ein harter Anfang fällt auf", () => {
  const hart = klangSchneiden(geraeteWav(ton(8, 1000)), { name: "morgenlied", ein: 0.001, aus: 0.03 });
  assert.equal(hart.ein, MUSIK_BLENDE_MIN);
  assert.ok(hart.hinweise.some((h) => /Musik-Plan verlangt mindestens 1,5 s Einblenden und 2 s Ausblenden/.test(h)), hart.hinweise.join("; "));
  assert.ok(hart.hinweise.some((h) => /beginnt plötzlich laut/.test(h)), hart.hinweise.join("; "));
  // Ein Stück, das selbst leise beginnt und ausklingt, darf kürzer geblendet werden: nur der Hinweis auf den Plan bleibt.
  const eigen = klangSchneiden(geraeteWav(weich(ton(8, 1000), 2)), { name: "morgenlied", ein: 0.03, aus: 0.03 });
  assert.equal(eigen.hinweise.length, 1, eigen.hinweise.join("; "));
  assert.match(eigen.hinweise[0], /^Der Musik-Plan verlangt/);
  assert.match(klangSchneiden(geraeteWav(ton(22, 1000)), { name: "abendlied", aus: 1 }).hinweise[0], /1,5 s Einblenden und 4 s Ausblenden/);
  assert.deepEqual(klangSchneiden(geraeteWav(ton(8, 1000)), { name: "morgenlied" }).hinweise, [], "nach dem Plan geblendet: kein Hinweis");
});

// ---------- Neben der Stimme ----------

/** Wenige sehr kurze Klicks über einem leisen Grund: Der Pegel hängt am Grund, die Spitze an den Klicks. */
const klicks = () => { const x = ton(3, 1000, 0.02); for (const t of [0.5, 1.5, 2.5]) for (let i = 0; i < 6; i++) x[Math.round(t * ZIEL_RATE) + i] = i % 2 ? -0.9 : 0.9; return x; };
/** Leiser Grund, bei Sekunde 2 ein Stoß von 0,3 s. */
const stoss = (laut = 0.9) => { const x = ton(5, 1000, 0.02); for (let i = 0; i < 0.3 * ZIEL_RATE; i++) x[2 * ZIEL_RATE + i] = laut * Math.sin((2 * Math.PI * 1000 * i) / ZIEL_RATE); return x; };

test("Die Spitze bleibt unter der lautesten Stimme, der Pegel unter dem der Sprache", () => {
  const kuenstlich = mkdtempSync(join(tmpdir(), "kunibert-ton-")), eigen = mkdtempSync(join(tmpdir(), "kunibert-ton-eigen-")), leer = mkdtempSync(join(tmpdir(), "kunibert-leer-")), arbeit = mkdtempSync(join(tmpdir(), "kunibert-klang-arbeit-"));
  writeFileSync(join(kuenstlich, "a.wav"), geraeteWav(ton(1, 200, 0.3)));
  writeFileSync(join(kuenstlich, "b.wav"), geraeteWav(ton(1, 200, 0.6)));
  writeFileSync(join(eigen, "c.wav"), geraeteWav(ton(1, 200, 0.45)));
  writeFileSync(join(eigen, "d.wav"), geraeteWav(ton(1, 200, 0.2)));
  writeFileSync(join(eigen, "kein-ton.wav"), Buffer.from("das ist keine Tondatei"));
  writeFileSync(join(eigen, "notiz.txt"), "zählt nicht");
  assert.ok(Math.abs(lautesteStimme([kuenstlich]) - 0.6) < 0.001);
  assert.ok(Math.abs(lautesteStimme([kuenstlich, eigen, join(leer, "gibt-es-nicht")]) - 0.45) < 0.001, "bei zwei Stimmen zählt die leisere");
  assert.equal(lautesteStimme([leer]), null);
  assert.equal(spitzenGrenze(null), KLANG_MAX_SPITZE);
  assert.ok(spitzenGrenze(0.45) < 0.45 && spitzenGrenze(0.95) === KLANG_MAX_SPITZE);
  assert.ok(KLANG_MAX_SPITZE < MAX_SPITZE, "auch ohne Vergleich liegt die Grenze unter der höchsten Spitze der Sprache");

  const quelle = join(arbeit, "klicks.wav"), ordner = join(arbeit, "klang"), ziel = join(ordner, "hammer.wav");
  writeFileSync(quelle, wavDatei(klicks(), { rate: ZIEL_RATE, kanaele: 1 }));
  const neben = schneideDatei({ name: "hammer", quelle, ordner, stimmOrdner: [kuenstlich, eigen] });
  assert.equal(neben.ziel, ziel);
  assert.ok(Math.abs(neben.lauteste - 0.45) < 0.001);
  assert.ok(neben.spitze < 0.45 && neben.spitze > 0.43, `Spitze ${neben.spitze} liegt knapp unter der lautesten Stimme`);
  assert.ok(sprachPegel(readFileSync(ziel)).spitze < 0.45 && passtZumGeraet(readFileSync(ziel)));
  assert.deepEqual(readdirSync(ordner), ["hammer.wav"], "keine halbe Datei bleibt liegen");
  const allein = schneideDatei({ name: "hammer", quelle, ordner, stimmOrdner: [leer] });
  assert.equal(allein.lauteste, null);
  assert.ok(allein.spitze <= KLANG_MAX_SPITZE + 1e-4 && allein.spitze > KLANG_MAX_SPITZE - 0.02, `Spitze ${allein.spitze}`);

  // Auch aus einer übersteuerten, sehr lauten Quelle wird kein lauter Klang.
  for (const name of ["bach", "topf", "morgenlied", "abendlied"]) {
    const r = klangRegeln(name), laut = klangSchneiden(geraeteWav(ton(r.art === "musik" ? 10 : 4, 300, 1).map((v) => Math.max(-0.99, Math.min(0.99, v * 3)))), { name });
    assert.ok(laut.pegelDb <= r.pegelDb + 0.5 && laut.pegelDb < ZIEL_SPRACHE_DB - 1.5, `${name}: Pegel ${laut.pegelDb}`);
    assert.ok(laut.spitze <= KLANG_MAX_SPITZE + 1e-4, `${name}: Spitze ${laut.spitze}`);
  }
});

test("Ein lauter Stoß mitten im Klang wird nicht hochgezogen: Kein Stück ist lauter als die laute Sprache", () => {
  for (const name of ["bach", "topf", "fluegel", "pferd", "hammer", "morgenlied"]) {
    for (const laut of [0.9, 0.1]) {
      const musik = klangRegeln(name).art === "musik";
      const e = klangSchneiden(geraeteWav(musik ? reihe(stoss(laut), ton(3, 1000, 0.02)) : stoss(laut)), { name, von: 0, bis: musik ? 8 : 5 });
      assert.ok(lautestesStueck(e.wav).db <= KLANG_MAX_STUECK_DB + 0.1, `${name}: lautestes Stück ${lautestesStueck(e.wav).db} dB`);
      assert.ok(Math.abs(e.stueckDb - lautestesStueck(e.wav).db) < 1e-9);
      assert.ok(e.spitze < 0.2, `${name}: Spitze ${e.spitze}; eine leise Quelle wird nicht bis zur Grenze verstärkt`);
      assert.equal(OHNE_ANSCHWELLEN.has(name), !e.hinweise.some((h) => /wird bei Sekunde 2,0 plötzlich laut: anhören/.test(h)), `${name}: ${e.hinweise.join("; ")}`);
    }
  }
  // Wenige harte Schläge: Der Pegel der lautesten 10 % sähe nur den leisen Grund.
  const schlaege = ton(3, 1000, 0.02);
  for (const t of [0.5, 1.5, 2.5]) for (let i = 0; i < 120; i++) schlaege[Math.round(t * ZIEL_RATE) + i] = 0.9 * Math.sin((2 * Math.PI * i) / 12);
  assert.ok(lautestesStueck(klangSchneiden(geraeteWav(schlaege), { name: "hammer" }).wav).db <= KLANG_MAX_STUECK_DB + 0.1);
  // Dieselbe Grenze gilt im Tonstudio, wenn eine Aufnahme gewählt wird.
  const studio = klangAufbereiten(geraeteWav(reihe(stille(0.5), stoss(), stille(0.5))), { pegelDb: KLANG_PEGEL.geraeusch });
  assert.ok(lautestesStueck(studio.wav).db <= KLANG_MAX_STUECK_DB + 0.1, `Tonstudio: ${lautestesStueck(studio.wav).db} dB`);
  assert.ok(sprachPegel(studio.wav).spitze < 0.2);
  // Eine Datei, die von Hand in den Ordner kam, fällt in der Liste auf.
  const vonHand = pruefeKlang("bach", geraeteWav(stoss()));
  assert.ok(vonHand.hinweise.some((h) => /zu laut: Das lauteste Stück hat −3,\d dB, höchstens −18 dB/.test(h)) && vonHand.hinweise.some((h) => /wird bei Sekunde 2,0 plötzlich laut/.test(h)), vonHand.hinweise.join("; "));
  const mehrmals = pruefeKlang("bach", geraeteWav(reihe(stoss(0.1), stoss(0.1))));
  assert.ok(mehrmals.hinweise.some((h) => /wird bei Sekunde 2,0 plötzlich laut \(und an 1 weiteren Stellen\)/.test(h)), mehrmals.hinweise.join("; "));

  // Ein Block hinter den Tönen (C2PA-Nachweis von ElevenLabs) ist kein Ton: Er macht einen ruhigen Klang nicht „zu laut“.
  const ruhig = klangAufbereiten(geraeteWav(reihe(stille(0.5), ton(2, 300, 0.05), stille(0.5))), { pegelDb: KLANG_PEGEL.geraeusch }).wav;
  const nachweis = Buffer.alloc(8 + 200, 0x7f);
  nachweis.write("C2PA", 0, "latin1"); nachweis.writeUInt32LE(200, 4);
  assert.deepEqual(pruefeKlang("bach", Buffer.concat([ruhig, nachweis])).hinweise, pruefeKlang("bach", ruhig).hinweise);
});

// ---------- Fehler, die der Mensch beheben kann ----------

test("Keine WAV-Datei: Die Meldung nennt das Format und sagt, was zu tun ist", () => {
  const kopf = (text, ab = 0) => { const b = Buffer.alloc(64); b.write(text, ab, "latin1"); return b; };
  fehler(() => klangSchneiden(kopf("fLaC"), { name: "bach" }), /keine WAV-Datei \(sondern FLAC\)/, /als WAV exportieren/);
  fehler(() => klangSchneiden(kopf("OggS"), { name: "bach" }), /sondern Ogg/);
  fehler(() => klangSchneiden(kopf("FORM"), { name: "bach" }), /sondern AIFF/);
  fehler(() => klangSchneiden(kopf("ID3"), { name: "bach" }), /sondern MP3/);
  fehler(() => klangSchneiden(Buffer.concat([Buffer.from([0xff, 0xfb, 0x90, 0x00]), Buffer.alloc(60)]), { name: "bach" }), /sondern MP3/);
  fehler(() => klangSchneiden(kopf("ftypM4A ", 4), { name: "bach" }), /sondern M4A oder MP4/);
  fehler(() => klangSchneiden(Buffer.from("irgendetwas anderes, das kein Ton ist"), { name: "bach" }), /^Das ist keine WAV-Datei\. /);
  fehler(() => klangSchneiden(Buffer.alloc(3), { name: "bach" }), /keine WAV-Datei/);
  fehler(() => klangSchneiden(wavDatei(ton(1, 440), { art: 2 }), { name: "bach" }), /gepackt \(Format 2\)/);
  fehler(() => klangSchneiden(wavDatei(ton(1, 440), { rate: 1000 }), { name: "bach" }), /Format, das der Befehl nicht kennt/);
  fehler(() => klangSchneiden(wavDatei(new Float64Array(0)), { name: "bach" }), /enthält keine Töne/);
  fehler(() => klangSchneiden(Buffer.concat([Buffer.from("RIFF\x04\x00\x00\x00WAVE", "latin1")]), { name: "bach" }), /fehlen die Angaben/);
});

test("Falscher Name, falscher Ausschnitt, zu lang, zu kurz: jedes Mal eine Meldung, nie eine Datei", () => {
  const roh = wavDatei(ton(3, 440), { rate: ZIEL_RATE, kanaele: 1 });
  fehler(() => klangSchneiden(roh, { name: "donner" }), /Den Klang „donner“ gibt es nicht/, /bach/, /hammer/);
  fehler(() => klangSchneiden(roh, { name: "wind" }), /npm run abenteuer:wind/);
  fehler(() => klangSchneiden(roh, { name: "bach", von: 2, bis: 1 }), /--von muss vor --bis liegen/);
  fehler(() => klangSchneiden(roh, { name: "bach", von: 1, bis: 9 }), /nur 3,0 s lang/);
  fehler(() => klangSchneiden(roh, { name: "bach", von: 5 }), /nur 3,0 s lang/);
  fehler(() => klangSchneiden(roh, { name: "bach", von: 1, bis: 1.5 }), /braucht „bach“ mindestens 0,8 s/);
  fehler(() => klangSchneiden(wavDatei(ton(13, 440), { rate: ZIEL_RATE, kanaele: 1 }), { name: "bach" }), /13,0 s sind zu lang für „bach“ \(geplant sind 4 bis 6 s\)/, /--von und --bis/);
  fehler(() => klangSchneiden(geraeteWav(ton(29.5, 440)), { name: "bruellen" }), /zu lang für „bruellen“ \(geplant sind 6 bis 14 s\)/);
  const lang = wavDatei(ton(QUELLE_MAX_SEKUNDEN + 10, 440, 0.4, 8000), { rate: 8000, kanaele: 1, bits: 8 });
  fehler(() => klangSchneiden(lang, { name: "knistern" }), /Das sind 70 s\. Nimm einen Ausschnitt mit --von und --bis \(geplant sind 3 bis 5 s\)/);
  assert.ok(Math.abs(klangSchneiden(lang, { name: "knistern", von: 30, bis: 34 }).sekunden - 4) < 0.002, "mit Ausschnitt geht auch eine lange Datei");

  const arbeit = mkdtempSync(join(tmpdir(), "kunibert-klang-fehler-")), quelle = join(arbeit, "777__berta__ein bach.wav"), ordner = join(arbeit, "klang");
  writeFileSync(quelle, roh);
  fehler(() => schneideDatei({ name: "bach", quelle: join(arbeit, "fehlt.wav"), ordner, stimmOrdner: [] }), /gibt es unter diesem Pfad nicht/);
  fehler(() => schneideDatei({ name: "bach", quelle: arbeit, ordner, stimmOrdner: [] }), /Ordner und keine Datei/);
  fehler(() => schneideDatei({ name: "bahc", quelle, ordner, stimmOrdner: [] }), /Den Klang „bahc“ gibt es nicht/);
  fehler(() => schneideDatei({ name: "bach", quelle, ordner, von: 1, bis: 1.2, stimmOrdner: [] }), /mindestens/);
  // Vertauscht (erst die Datei, dann der Name): Der Pfad der geladenen Datei steht nicht in der Meldung.
  assert.throws(() => schneideDatei({ name: quelle, quelle: "bach", ordner, stimmOrdner: [] }), (e) => e instanceof KlangFehler && /^Zuerst kommt der Name des Klangs, dann die geladene Datei\./.test(e.message) && !/berta|777/.test(e.message));
  assert.ok(!existsSync(ordner), "nach einem Fehler ist nichts angelegt");

  mkdirSync(join(ordner, "hahn.wav"), { recursive: true }); // an der Stelle des Ziels liegt etwas, das sich nicht ersetzen lässt
  fehler(() => schneideDatei({ name: "hahn", quelle, ordner, stimmOrdner: [] }), /lässt sich nicht speichern/, /noch in einem anderen Programm offen/);
  assert.deepEqual(readdirSync(ordner), ["hahn.wav"], "keine halbe Datei bleibt liegen");
  writeFileSync(join(ordner, "bach.wav"), roh);
  fehler(() => schneideDatei({ name: "bach", quelle: join(ordner, "bach.wav"), ordner, stimmOrdner: [] }), /Quelle und Ziel sind dieselbe Datei/);
  assert.ok(readFileSync(join(ordner, "bach.wav")).equals(roh) && readFileSync(quelle).equals(roh), "die geladene Datei bleibt, wie sie ist");
});

test("Unerwarteter Fehler: Die Konsole zeigt nie seine Meldung, denn darin kann der Pfad stehen", () => {
  const err = Object.assign(new Error("ENXIO: no such device or address, open '/x/777__berta__hahn.wav'"), { code: "ENXIO" });
  assert.equal(fehlerText(err), "Unerwarteter Fehler (ENXIO). Das liegt nicht an deiner Eingabe.");
  assert.equal(fehlerText(new TypeError("kaputt bei /x/777__berta__hahn.wav")), "Unerwarteter Fehler (TypeError). Das liegt nicht an deiner Eingabe.");
  assert.equal(fehlerText(undefined), "Unerwarteter Fehler (unbekannt). Das liegt nicht an deiner Eingabe.");
  assert.equal(fehlerText(new KlangFehler("Nimm einen Ausschnitt.")), "Nimm einen Ausschnitt.");
});

// ---------- Was da ist ----------

test("Fertige Klänge prüfen: in Ordnung, zu laut, plötzlich laut, falsches Format", () => {
  const gut = klangSchneiden(geraeteWav(ton(5, 800)), { name: "bach" });
  assert.deepEqual(gut.hinweise, []);
  assert.deepEqual(pruefeKlang("bach", gut.wav).hinweise, []);
  const laut = pruefeKlang("bach", geraeteWav(ton(5, 800, 0.95)));
  for (const muster of [/zu laut: Spitze 0,9\d, höchstens 0,70/, /zu laut: Pegel/, /zu laut: Das lauteste Stück/, /beginnt plötzlich laut/]) assert.ok(laut.hinweise.some((h) => muster.test(h)), laut.hinweise.join("; "));
  assert.ok(!pruefeKlang("hammer", geraeteWav(ton(3, 800, 0.1))).hinweise.some((h) => /plötzlich/.test(h)), "ein Schlag darf hart beginnen");
  assert.ok(pruefeKlang("bach", gut.wav, { maxSpitze: 0.05 }).hinweise.some((h) => /höchstens 0,05/.test(h)), "auch hier zählt die lauteste Stimme");
  assert.ok(pruefeKlang("bach", geraeteWav(ton(5, 800, 0.1)), { maxSpitze: 0.097 }).hinweise.some((h) => /zu laut: Spitze/.test(h)), "schon knapp über der lautesten Stimme");
  assert.ok(pruefeKlang("bach", geraeteWav(ton(15, 800, 0.1))).hinweise.some((h) => /Länge 15,0 s, geplant 4 bis 6 s/.test(h)));
  assert.deepEqual(pruefeKlang("bach", wavDatei(ton(1, 800))), { passt: false, hinweise: ["falsches Format: Das Gerät spielt nur WAV, mono, 16 Bit, 24 000 Hz"] });
  // Was das Tonstudio aus einer Aufnahme macht, die von selbst anschwillt, besteht dieselbe Prüfung.
  const studio = klangAufbereiten(geraeteWav(reihe(stille(0.5), weich(ton(5, 300, 0.8), 0.5), stille(0.5))), { pegelDb: KLANG_PEGEL.geraeusch });
  assert.deepEqual(pruefeKlang("topf", studio.wav).hinweise, []);
  // Springt die Aufnahme nach der Stille auf volle Lautstärke, sagt es die Prüfung.
  const abrupt = klangAufbereiten(geraeteWav(reihe(stille(0.5), ton(5, 300, 0.8), stille(0.5))), { pegelDb: KLANG_PEGEL.geraeusch });
  assert.ok(pruefeKlang("topf", abrupt.wav).hinweise.some((h) => /wird bei Sekunde 0,1 plötzlich laut/.test(h)), pruefeKlang("topf", abrupt.wav).hinweise.join("; "));
});

test("Liste: zeigt für jeden Klang, ob er da ist und wie er entsteht", () => {
  const ordner = mkdtempSync(join(tmpdir(), "kunibert-klang-liste-"));
  writeFileSync(join(ordner, "bach.wav"), klangSchneiden(geraeteWav(ton(5, 800)), { name: "bach" }).wav);
  writeFileSync(join(ordner, "hahn.wav"), geraeteWav(ton(2.5, 800, 0.95)));
  const liste = klangListe({ ordner, stimmOrdner: [] });
  assert.deepEqual(liste.map((k) => k.name), KLANG_NAMEN);
  const von = (name) => liste.find((k) => k.name === name);
  assert.deepEqual([von("bach").da, von("bach").hinweise, Math.round(von("bach").sekunden * 10)], [true, [], 50]);
  assert.ok(von("hahn").da && von("hahn").hinweise.length >= 2);
  assert.deepEqual([von("bruellen").da, von("bruellen").weg, von("bruellen").laenge], [false, "npm run abenteuer:klang-ki, dann im Tonstudio wählen (oder eine Datei laden)", [6, 14]]);
  assert.deepEqual([von("hammer").weg, von("hammer").laenge, von("wind").weg, von("wind").laenge], ["npm run abenteuer:klang-ki, dann im Tonstudio wählen (oder eine Datei laden)", [2, 4], "npm run abenteuer:wind", null]);
});

// ---------- Der Befehl ----------

test("Angaben der Befehlszeile: Zahlen mit Punkt oder Komma, unbekannte Schalter fallen auf", () => {
  assert.deepEqual(leseAngaben(["bach", "datei.wav", "--von", "0,5", "--bis", "5.5", "--ordner", "aus"]), { frei: ["bach", "datei.wav"], schalter: { von: 0.5, bis: 5.5, ordner: "aus" } });
  assert.deepEqual(leseAngaben([]), { frei: [], schalter: {} });
  fehler(() => leseAngaben(["bach", "datei.wav", "--lauter", "3"]), /^Diesen Schalter gibt es nicht\./, /Aufruf:/);
  fehler(() => leseAngaben(["bach", "datei.wav", "--ziel", "x.wav"]), /^Diesen Schalter gibt es nicht\./);
  fehler(() => leseAngaben(["bach", "datei.wav", "--von"]), /Hinter --von fehlt der Wert/);
  fehler(() => leseAngaben(["bach", "datei.wav", "--von", "bald"]), /--von braucht eine Zahl in Sekunden/);
  fehler(() => leseAngaben(["bach", "datei.wav", "--bis", "-2"]), /--bis braucht eine Zahl/);
});

test("Befehl: schneidet eine Datei, nennt nur Zahlen und nie den Namen der geladenen Datei", () => {
  const arbeit = mkdtempSync(join(tmpdir(), "kunibert-klang-befehl-")), quelle = join(arbeit, "123456__jemand__ein bach.wav"), ordner = join(arbeit, "klang");
  writeFileSync(quelle, wavDatei(ton(8, 600, 0.5, 48000), { rate: 48000, bits: 24 }));
  const lauf = (...args) => spawnSync(process.execPath, [join(HIER, "klang.mjs"), ...args], { encoding: "utf8" });
  const ohneNamen = (l) => assert.ok(!/jemand|123456/.test(l.stdout + l.stderr), "der Name der geladenen Datei steht nirgends");
  const gut = lauf("bach", quelle, "--von", "0,5", "--bis", "5.5", "--ein", "0,01", "--ordner", ordner);
  assert.equal(gut.status, 0, gut.stderr);
  assert.match(gut.stdout, /^bach: 5,0 s, Pegel −\d+,\d dB, lautestes Stück −\d+,\d dB, Spitze 0,\d\d \(.*\) → .*bach\.wav\r?\n/);
  assert.match(gut.stdout, /eingeblendet 0,3 s, ausgeblendet 0,5 s/);
  assert.match(gut.stdout, /Hinweis: Einblenden auf 0,3 s gesetzt/);
  assert.match(gut.stdout, /Anhören in PowerShell: start ".*bach\.wav"/);
  ohneNamen(gut);
  assert.ok(passtZumGeraet(readFileSync(join(ordner, "bach.wav"))));
  assert.deepEqual(pruefeKlang("bach", readFileSync(join(ordner, "bach.wav"))).hinweise, []);

  const vertauscht = lauf(quelle, "bach", "--ordner", ordner);
  assert.equal(vertauscht.status, 1);
  assert.match(vertauscht.stderr, /^Zuerst kommt der Name des Klangs, dann die geladene Datei\./);
  ohneNamen(vertauscht);
  const schalter = lauf("bach", quelle, `--${"jemand"}`, "2");
  assert.equal(schalter.status, 1);
  ohneNamen(schalter);
  assert.equal(lauf("bach").status, 1, "ein Name ohne Datei ist ein Fehler");

  writeFileSync(quelle, Buffer.concat([Buffer.from("ID3"), Buffer.alloc(100)]));
  const kaputt = lauf("knistern", quelle, "--ordner", ordner);
  assert.equal(kaputt.status, 1);
  assert.match(kaputt.stderr, /keine WAV-Datei \(sondern MP3\)/);
  assert.equal(kaputt.stdout, "");
  ohneNamen(kaputt);
  assert.deepEqual(readdirSync(ordner), ["bach.wav"]);

  const liste = lauf("--ordner", ordner);
  assert.equal(liste.status, 0, liste.stderr);
  assert.match(liste.stdout, /^Klänge: 1 von \d+ sind da\.\r?\nStaffel 1 \(1 von 17\):/);
  assert.match(liste.stdout, /\nNeu in Staffel 2 \(0 von \d+\):\r?\n(?: {2}\w+ +fehlt .*\r?\n)* {2}amboss +fehlt +soll 11 bis 14 s/);
  assert.match(liste.stdout, /\n {2}bach +5,0 s, Pegel −\d+,\d dB, lautestes Stück −\d+,\d dB, Spitze 0,\d\d: in Ordnung/);
  assert.match(liste.stdout, /\n {2}bruellen +fehlt +soll 6 bis 14 s/);
  assert.match(liste.stdout, /\n {2}wind +fehlt +npm run abenteuer:wind/);
  assert.match(liste.stdout, /\n {2}denkpause +fehlt +npm run abenteuer:denkpause/);
});

test("npm test führt jede Testdatei in abenteuer/ aus", () => {
  const laeuft = JSON.parse(readFileSync(join(HIER, "..", "package.json"), "utf8")).scripts.test.split(/\s+/);
  for (const datei of readdirSync(HIER).filter((n) => n.endsWith(".test.mjs"))) assert.ok(laeuft.includes(`abenteuer/${datei}`), `abenteuer/${datei} fehlt im Skript „test“ in package.json`);
});
