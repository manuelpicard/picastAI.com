import { test } from "node:test";
import assert from "node:assert/strict";
import { gewinnFuerKarte, lautheitDb, machLauter, LAUTER_DECKEL } from "./lauter.mjs";

function wav(werte) {
  const b = Buffer.alloc(44 + 2 * werte.length);
  b.write("RIFF", 0, "latin1"); b.writeUInt32LE(36 + 2 * werte.length, 4); b.write("WAVEfmt ", 8, "latin1");
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(24000, 24);
  b.writeUInt32LE(48000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36, "latin1");
  b.writeUInt32LE(2 * werte.length, 40);
  werte.forEach((v, i) => b.writeInt16LE(v, 44 + 2 * i));
  return b;
}
const sinus = (n, hoehe, hz = 220) => Array.from({ length: n }, (_, i) => Math.round(hoehe * Math.sin((2 * Math.PI * hz * i) / 24000)));
const spitze = (b) => { let m = 0; for (let i = 44; i < b.length; i += 2) m = Math.max(m, Math.abs(b.readInt16LE(i))); return m; };

test("lauter: Lautheit zählt nur hörbare Teile, Stille ist null", () => {
  const leise = lautheitDb(wav([...sinus(2400, 2300), ...new Array(24000).fill(0)]));
  const ohne = lautheitDb(wav(sinus(2400, 2300)));
  assert.ok(Math.abs(leise - ohne) < 0.2);
  assert.equal(lautheitDb(wav(new Array(100).fill(0))), null);
});

test("lauter: ein Gewinn für die Karte aus dem Median, nie leiser, nie über 12 dB", () => {
  assert.equal(gewinnFuerKarte([-23, -25, -21]), 10);
  assert.equal(gewinnFuerKarte([-10]), 0);
  assert.equal(gewinnFuerKarte([-60]), 12);
  assert.equal(gewinnFuerKarte([null, undefined]), 0);
});

test("lauter: hebt an, bleibt unter dem Deckel, Kopf und Länge bleiben", () => {
  const vorher = wav([...sinus(4800, 2300), ...sinus(240, 20000), ...sinus(4800, 2300)]);
  const nachher = machLauter(vorher, 8);
  assert.equal(nachher.length, vorher.length);
  assert.ok(vorher.subarray(0, 44).equals(nachher.subarray(0, 44)));
  assert.ok(spitze(nachher) <= Math.floor(LAUTER_DECKEL * 32767));
  // Der leise Teil weit weg von der Spitze ist um rund 8 dB lauter.
  const a = vorher.readInt16LE(44 + 2 * 1000 + 0) || 1;
  let r1 = 0, r2 = 0;
  for (let i = 0; i < 2400; i++) { r1 += vorher.readInt16LE(44 + 2 * i) ** 2; r2 += nachher.readInt16LE(44 + 2 * i) ** 2; }
  const db = 10 * Math.log10(r2 / r1);
  assert.ok(db > 7.5 && db < 8.5, `Gewinn im leisen Teil: ${db.toFixed(2)} dB (a=${a})`);
  assert.ok(machLauter(vorher, 0).equals(vorher));
});

test("lauter: ein Block hinter den Tönen (C2PA-Nachweis) bleibt unverändert und zählt nicht als Ton", () => {
  const ton = wav(sinus(2400, 3000));
  const nachweis = Buffer.alloc(8 + 64, 0x7f); // laute Bytes, die als Ton gelesen „Spitze 1,0“ wären
  nachweis.write("C2PA", 0, "latin1"); nachweis.writeUInt32LE(64, 4);
  const mit = Buffer.concat([ton, nachweis]);
  assert.equal(lautheitDb(mit), lautheitDb(ton));
  const lauter = machLauter(mit, 6);
  assert.equal(lauter.length, mit.length);
  assert.ok(lauter.subarray(ton.length).equals(nachweis), "der Nachweis bleibt Byte für Byte");
  assert.ok(lauter.subarray(0, ton.length).equals(machLauter(ton, 6)));
});
