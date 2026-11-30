// Tests für das Aufnahme-Werkzeug (abenteuer/aufnehmen.mjs): Liste der Sätze und der kleine Server.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { alleFolgen, ladeFolge, ladeStaffel } from "./folge.mjs";
import { alleTeile, ZIEL_RATE } from "./ton.mjs";
import { aufnahmeListe, aufnahmeServer, eigeneDatei, MAX_BYTES, angleichen, sprachPegel, ZIEL_SPRACHE_DB, MAX_SPITZE } from "./aufnehmen.mjs";
import { passtZumGeraet } from "./karte.mjs";

const staffel = ladeStaffel();
const folgen = alleFolgen().map(ladeFolge);

const wav = (n = 240) => {
  const b = Buffer.alloc(44 + 2 * n);
  b.write("RIFF", 0, "latin1"); b.writeUInt32LE(36 + 2 * n, 4); b.write("WAVEfmt ", 8, "latin1"); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(ZIEL_RATE, 24); b.writeUInt32LE(ZIEL_RATE * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36, "latin1"); b.writeUInt32LE(2 * n, 40);
  return b;
};

test("Aufnahme-Liste: jeder Satz, den die künstliche Stimme spricht, genau einmal, mit seinem Absatz", () => {
  const liste = aufnahmeListe(staffel, folgen);
  const texte = new Set(liste.map((e) => e.text));
  assert.equal(texte.size, liste.length);
  assert.deepEqual([...texte].sort(), [...new Set(alleTeile(folgen, staffel).map((t) => t.text))].sort());
  liste.forEach((e, i) => { assert.equal(e.nr, i); assert.ok(e.absatz.includes(e.text) || e.art === "Ansage einer Taste"); });
  const tag1 = aufnahmeListe(staffel, folgen, { tag: 1 });
  assert.ok(tag1.length > 20 && tag1.every((e) => e.tag === 1));
  assert.ok(tag1.some((e) => e.stimme !== "erzaehler"), "Tag 1 hat Figuren mit eigener Stimme");
});

test("Aufnahme-Server: Seite, Liste, Speichern nur als WAV fürs Gerät, nie außerhalb des Ordners", async () => {
  const ordner = mkdtempSync(join(tmpdir(), "kunibert-eigen-"));
  const liste = aufnahmeListe(staffel, folgen, { tag: 1 }).slice(0, 3);
  const server = aufnahmeServer({ liste, figuren: staffel.figuren, ordner, seite: "<p>Seite</p>" });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const basis = `http://127.0.0.1:${server.address().port}`;
  try {
    assert.equal(await (await fetch(`${basis}/`)).text(), "<p>Seite</p>");
    const vorher = await (await fetch(`${basis}/liste`)).json();
    assert.equal(vorher.liste.length, 3);
    assert.ok(vorher.liste.every((e) => e.da === false));
    assert.equal((await fetch(`${basis}/ton/0`)).status, 404);
    assert.equal((await fetch(`${basis}/ton/1`, { method: "POST", body: Buffer.from("kein Ton") })).status, 400);
    const stereo = wav(); stereo.writeUInt16LE(2, 22);
    assert.equal((await fetch(`${basis}/ton/1`, { method: "POST", body: stereo })).status, 400);
    assert.equal((await fetch(`${basis}/ton/1`, { method: "POST", body: Buffer.alloc(MAX_BYTES + 1) })).status, 413);
    assert.equal((await fetch(`${basis}/ton/1`, { method: "POST", body: wav() })).status, 200);
    const datei = eigeneDatei(liste[1].text, ordner);
    assert.ok(existsSync(datei) && passtZumGeraet(readFileSync(datei)));
    assert.ok(!existsSync(`${datei}.teil`));
    assert.deepEqual((await (await fetch(`${basis}/liste`)).json()).liste.map((e) => e.da), [false, true, false]);
    assert.equal((await fetch(`${basis}/ton/1`)).headers.get("content-type"), "audio/wav");
    assert.equal((await fetch(`${basis}/ton/7`, { method: "POST", body: wav() })).status, 404);
    assert.equal((await fetch(`${basis}/ton/..%2F..%2Fx`)).status, 405);
    assert.equal((await fetch(`${basis}/liste`, { method: "DELETE" })).status, 405);
  } finally {
    server.close();
  }
});

test("Angleichen: kurzer lauter Ruf und langer leiser Satz haben danach denselben Sprachpegel", () => {
  const ton = (n, laut, pause = 0) => {
    const b = wav(n);
    for (let i = 0; i < n; i++) b.writeInt16LE(i < pause ? 0 : Math.round(Math.sin(i / 7) * laut * 32767), 44 + 2 * i);
    return b;
  };
  const ruf = angleichen(ton(24000, 0.8));
  const satz = angleichen(ton(240000, 0.1, 24000));
  for (const t of [ruf, satz]) assert.ok(Math.abs(sprachPegel(t).db - ZIEL_SPRACHE_DB) < 1, `Pegel ${sprachPegel(t).db}`);
  assert.ok(sprachPegel(ruf).spitze <= MAX_SPITZE + 1e-3 && passtZumGeraet(ruf));
  assert.ok(angleichen(ruf).equals(ruf) || Math.abs(sprachPegel(angleichen(ruf)).db - sprachPegel(ruf).db) < 0.1, "zweimal wie einmal");
  const spitz = angleichen(ton(24000, 0.02)); // leise mit einer lauten Spitze: Spitze begrenzt
  assert.ok(sprachPegel(spitz).spitze <= MAX_SPITZE + 1e-3);
  assert.ok(angleichen(wav(240)).equals(wav(240)), "Stille bleibt Stille");
});
