// Tests für den selbst erzeugten Klang „wind“ (abenteuer/wind.mjs): Format fürs Gerät, immer gleich,
// Form eines Stoßes (anschwellen, abklingen), laut genug neben der Stimme und eindeutig anders als ein Brüllen.
import { test } from "node:test";
import assert from "node:assert/strict";
import { erzeugeWind, huelle, zufall, schwerpunktHz, WIND_SAMEN, WIND_PEGEL_DB, WIND_MAX_SPITZE, WIND_ANSCHWELLEN, WIND_OBEN, WIND_ABKLINGEN } from "./wind.mjs";
import { passtZumGeraet } from "./karte.mjs";
import { sprachPegel } from "./aufnehmen.mjs";
import { ZIEL_RATE } from "./ton.mjs";

const werte = (wav) => Float64Array.from({ length: (wav.length - 44) / 2 }, (_, i) => wav.readInt16LE(44 + 2 * i) / 32768);

/** Energie je Frequenzband über eine schnelle Fourier-Transformation (Länge: nächste Zweierpotenz, mit Nullen aufgefüllt). */
function bandAnteile(x, grenzen) {
  let n = 1; while (n < x.length) n *= 2;
  const re = new Float64Array(n), im = new Float64Array(n);
  re.set(x);
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const w = -2 * Math.PI / len;
    for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
      const c = Math.cos(w * k), s = Math.sin(w * k), a = i + k, b = a + len / 2;
      const tr = re[b] * c - im[b] * s, ti = re[b] * s + im[b] * c;
      re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
    }
  }
  const e = grenzen.slice(0, -1).map(() => 0);
  let gesamt = 0, schwer = 0;
  for (let k = 1; k < n / 2; k++) {
    const f = (k * ZIEL_RATE) / n, p = re[k] ** 2 + im[k] ** 2;
    gesamt += p; schwer += f * p;
    for (let b = 0; b < e.length; b++) if (f >= grenzen[b] && f < grenzen[b + 1]) e[b] += p;
  }
  return { anteile: e.map((v) => v / gesamt), schwerpunkt: schwer / gesamt };
}

/** Ein Brüllen zum Vergleich: tiefes Rauschen (unter 250 Hz) mit Knurr-Zittern. Nur Messlatte, kein Ersatz für die echte Aufnahme. */
function bruellenAttrappe() {
  const n = ZIEL_RATE * 3, rnd = zufall(7), x = new Float64Array(n);
  let a = 0, b = 0;
  const k = 1 - Math.exp(-2 * Math.PI * 200 / ZIEL_RATE);
  for (let i = 0; i < n; i++) { a += k * (rnd() * 2 - 1 - a); b += k * (a - b); x[i] = b * (0.6 + 0.4 * Math.sin(2 * Math.PI * 25 * (i / ZIEL_RATE))); }
  return x;
}

const wind = erzeugeWind();

test("Wind: genau das Format, das das Gerät spielt (mono, 16 Bit, 24 000 Hz)", () => {
  assert.ok(passtZumGeraet(wind));
  assert.equal(wind.readUInt32LE(40), wind.length - 44);
});

test("Wind: klingt jedes Mal gleich, mit anderem Samen anders", () => {
  assert.ok(erzeugeWind().equals(wind));
  assert.ok(erzeugeWind({ samen: WIND_SAMEN + 1 }).equals(wind) === false);
});

test("Wind: ein Stoß von dreieinhalb Sekunden, leise Anfang und Ende, lauteste Stelle in der Mitte", () => {
  const dauer = (wind.length - 44) / 2 / ZIEL_RATE;
  assert.ok(Math.abs(dauer - (WIND_ANSCHWELLEN + WIND_OBEN + WIND_ABKLINGEN + 0.1)) < 0.01, `Dauer ${dauer}`);
  const x = werte(wind), f = Math.round(ZIEL_RATE * 0.25);
  const rms = (von) => Math.sqrt(x.slice(von, von + f).reduce((s, v) => s + v * v, 0) / f);
  const reihe = Array.from({ length: Math.floor(x.length / f) }, (_, i) => rms(i * f));
  const gipfel = Math.max(...reihe);
  assert.ok(reihe[0] < gipfel * 0.1, "beginnt leise: schwillt an, erschreckt nie");
  assert.ok(reihe.at(-1) < gipfel * 0.02, "endet in Stille");
  const ort = reihe.indexOf(gipfel) * 0.25;
  assert.ok(ort > 0.8 && ort < 2.6, `Gipfel bei ${ort} s`);
  // Anschwellen mindestens 1 s ohne Sprung (Regel: schwillt langsam an)
  for (let i = 1; i < 4; i++) assert.ok(reihe[i] > reihe[i - 1], "wird in der ersten Sekunde stetig lauter");
});

test("Wind: Hüllkurve steigt von 0 auf 1 und fällt wieder auf 0", () => {
  assert.equal(huelle(-1), 0);
  assert.equal(huelle(0), 0);
  assert.ok(Math.abs(huelle(WIND_ANSCHWELLEN) - 1) < 1e-9);
  assert.equal(huelle(WIND_ANSCHWELLEN + WIND_OBEN), 1);
  assert.equal(huelle(WIND_ANSCHWELLEN + WIND_OBEN + WIND_ABKLINGEN), 0);
});

test("Wind: Pegel wie geplant, nie übersteuert, kein Gleichstrom", () => {
  const { db, spitze } = sprachPegel(wind);
  assert.ok(Math.abs(db - WIND_PEGEL_DB) < 0.5 || spitze >= WIND_MAX_SPITZE - 0.01, `Pegel ${db}`);
  assert.ok(spitze <= WIND_MAX_SPITZE + 0.01, `Spitze ${spitze}`);
  const x = werte(wind);
  assert.ok(Math.abs(x.reduce((s, v) => s + v, 0) / x.length) < 0.001);
});

test("Wind ist eindeutig etwas anderes als Brüllen: nichts Tiefes, Schwerpunkt hoch", () => {
  const w = bandAnteile(werte(wind), [0, 300, 600, 1200, 2400, 4800, 12001]);
  const b = bandAnteile(bruellenAttrappe(), [0, 300, 600, 1200, 2400, 4800, 12001]);
  assert.ok(w.anteile[0] < 0.01, `unter 300 Hz: ${w.anteile[0]}`);
  assert.ok(b.anteile[0] > 0.8, "Attrappe ist tief");
  assert.ok(w.schwerpunkt > 1000 && w.schwerpunkt < 3500, `Schwerpunkt ${w.schwerpunkt}`);
  assert.ok(w.schwerpunkt > b.schwerpunkt * 5);
  assert.ok(schwerpunktHz(wind) > schwerpunktHz(Buffer.concat([wind.subarray(0, 44), Buffer.alloc(wind.length - 44)])) , "grobes Maß ist größer als bei Stille (0)");
});
