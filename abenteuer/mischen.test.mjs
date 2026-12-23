import { test } from "node:test";
import assert from "node:assert/strict";
import { mische, mischungVon, VORLAUF, VORLAUF_MUSIK, MAX_SPITZE } from "./mischen.mjs";
import { ZIEL_RATE } from "./ton.mjs";

const ton = (sek, wert) => {
  const n = Math.round(sek * ZIEL_RATE), b = Buffer.alloc(44 + 2 * n);
  b.write("RIFF", 0, "latin1"); b.writeUInt32LE(36 + 2 * n, 4); b.write("WAVEfmt ", 8, "latin1"); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(ZIEL_RATE, 24); b.writeUInt32LE(2 * ZIEL_RATE, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36, "latin1"); b.writeUInt32LE(2 * n, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(wert, 44 + 2 * i);
  return b;
};
const sekunden = (w) => (w.length - 44) / 2 / ZIEL_RATE;
const bei = (w, s) => w.readInt16LE(44 + 2 * Math.round(s * ZIEL_RATE));

test("mischungVon: Brüllen und Wind allein, Abendlied als Ausklang, sonst unter der Stimme; Varianten zählen wie der Klang", () => {
  assert.equal(mischungVon("bruellen"), "allein");
  assert.equal(mischungVon("bruellen.3"), "allein");
  assert.equal(mischungVon("wind"), "allein");
  assert.equal(mischungVon("abendlied.2"), "ausklang");
  assert.equal(mischungVon("topf"), "unter");
  assert.equal(mischungVon("bach.2"), "unter");
  // Musik am Anfang und zwischendurch kommt allein, vor der Stimme (Teil 3, 07.12.2026); der Hahn ist ein Geräusch.
  for (const m of ["morgenlied", "aufbruch", "berg_kalt", "morgenlied.2"]) assert.equal(mischungVon(m), "allein");
  assert.equal(mischungVon("hahn"), "unter");
  // Das Lied für die Reise (Staffel 4): Das Kind wählt unter drei Melodien und hört jede ganz, bevor die Stimme einsetzt.
  for (const m of ["lieder_drei", "lied_trab", "lied_treppe", "lied_frage", "lied_trab.2"]) assert.equal(mischungVon(m), "allein");
});

test("unter: kurzer Klang endet unter der Stimme, die Stimme setzt nach 70 % des Klangs ein", () => {
  const { wav, stimmeAb } = mische(ton(3, 1000), ton(1, 2000), "unter");
  assert.ok(Math.abs(stimmeAb - 0.7) < 1e-9);
  assert.ok(Math.abs(sekunden(wav) - 3.7) < 0.001);
  assert.equal(bei(wav, 0.1), 2000);
  assert.equal(bei(wav, 2), 1000, "nach dem Klang nur die Stimme");
});

test("unter: langer Klang wird nach der Stimme ausgeblendet, nicht abgeschnitten", () => {
  const { wav } = mische(ton(1, 1000), ton(10, 2000));
  assert.ok(Math.abs(sekunden(wav) - (VORLAUF + 1 + 0.8)) < 0.001);
  assert.ok(Math.abs(bei(wav, VORLAUF + 1 + 0.79)) < 20);
});

test("ausklang: Musik leise unter der Stimme, danach wieder auf vollem Pegel und bis zum Ende", () => {
  const { wav, stimmeAb } = mische(ton(2, 1000), ton(10, 3000), "ausklang");
  assert.equal(stimmeAb, VORLAUF_MUSIK);
  assert.equal(sekunden(wav), 10);
  assert.ok(Math.abs(bei(wav, 0.5) - 3000 * 10 ** (-12 / 20)) < 3, "leise vor und unter der Stimme");
  assert.equal(bei(wav, 8), 3000, "nach der Stimme wieder voll");
});

test("zu laut: das ganze Stück wird leiser, nichts wird abgeschnitten", () => {
  const { wav } = mische(ton(1, 32000), ton(2, 32000));
  let spitze = 0;
  for (let i = 44; i < wav.length; i += 2) spitze = Math.max(spitze, Math.abs(wav.readInt16LE(i)));
  assert.ok(spitze <= Math.round(MAX_SPITZE * 32767) + 1);
});

test("falsches Format wird abgelehnt", () => {
  assert.throws(() => mische(Buffer.from("kein Ton"), ton(1, 1)), /Stimme/);
  assert.throws(() => mische(ton(1, 1), ton(1, 1), "allein"), /Mischung/);
});
