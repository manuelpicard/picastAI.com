// Tests für das Aufnahme-Werkzeug (abenteuer/aufnehmen.mjs): Liste der Sätze und der kleine Server.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { request } from "node:http";
import { join } from "node:path";
import { alleFolgen, ladeFolge, ladeStaffel } from "./folge.mjs";
import { alleTeile, ZIEL_RATE } from "./ton.mjs";
import { vonHier, aufnahmeListe, aufnahmeServer, eigeneDatei, MAX_BYTES, angleichen, sprachPegel, ZIEL_SPRACHE_DB, MAX_SPITZE, wegeDerFolge, wegeJeTag, wissenMitHerkunft, bedingungInWorten, bedingungsWoerter, kanten, knotenName } from "./aufnehmen.mjs";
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

/** Eine Anfrage mit frei gewählten Kopfzeilen (fetch setzt Host und Origin selbst). Rückgabe: der Status. */
const anfrage = (port, pfad, { method = "GET", headers = {}, body } = {}) => new Promise((fertig, fehler) => {
  const r = request({ host: "127.0.0.1", port, path: pfad, method, headers }, (res) => { res.resume(); res.on("end", () => fertig(res.statusCode)); });
  r.on("error", fehler);
  r.end(body);
});

test("Aufnahme-Server weist fremde Webseiten ab: Ein fremder Origin schreibt nichts, ein fremder Host liest nichts", async () => {
  const ordner = mkdtempSync(join(tmpdir(), "kunibert-fremd-"));
  const liste = aufnahmeListe(staffel, folgen, { tag: 1 }).slice(0, 3);
  const server = aufnahmeServer({ liste, ordner, seite: "<p>Seite</p>" });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const port = server.address().port;
  const datei = eigeneDatei(liste[1].text, ordner);
  try {
    // Eine fremde Seite im selben Browser: Ihr POST kommt ohne Vorabfrage an, trägt aber ihren Origin.
    for (const origin of ["https://boese.example", "http://boese.example", "null", `http://localhost:${port + 1}`, `https://127.0.0.1:${port}`]) {
      assert.equal(await anfrage(port, "/ton/1", { method: "POST", headers: { origin, "content-type": "text/plain" }, body: wav() }), 403, origin);
      assert.ok(!existsSync(datei), `${origin} hat geschrieben`);
    }
    assert.equal(await anfrage(port, "/liste", { headers: { origin: "https://boese.example" } }), 403);
    // Ein fremder Name, der auf 127.0.0.1 zeigt (DNS-Rebinding): Der Host stimmt nicht.
    for (const host of [`boese.example:${port}`, "boese.example", `127.0.0.1.boese.example:${port}`]) {
      for (const pfad of ["/", "/liste", "/ton/1"]) assert.equal(await anfrage(port, pfad, { headers: { host } }), 403, `${host} ${pfad}`);
      assert.equal(await anfrage(port, "/ton/1", { method: "POST", headers: { host }, body: wav() }), 403, host);
    }
    assert.ok(!existsSync(datei));
    // Die Seite selbst, unter beiden Namen dieses Rechners, mit und ohne Origin.
    assert.equal(await anfrage(port, "/", { headers: { host: `localhost:${port}` } }), 200);
    assert.equal(await anfrage(port, "/liste", { headers: { host: `LOCALHOST:${port}`, origin: `http://localhost:${port}` } }), 200);
    assert.equal(await anfrage(port, "/ton/1", { method: "POST", headers: { origin: `http://127.0.0.1:${port}` }, body: wav() }), 200);
    assert.ok(existsSync(datei) && passtZumGeraet(readFileSync(datei)));
  } finally {
    server.close();
  }
  assert.equal(vonHier({ host: "127.0.0.1:8765" }), true);
  assert.equal(vonHier({ host: "127.0.0.1" , origin: "http://127.0.0.1" }), true);
  assert.equal(vonHier({ host: "127.0.0.1:8765", origin: "http://127.0.0.1:8766" }), false);
  assert.equal(vonHier({ host: "[::1]:8765" }), false);
  assert.equal(vonHier({}), false);
  assert.equal(vonHier({ host: "" }), false);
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

// ---------- Wege: Hauptweg oder Zweig, und wie man hinkommt ----------

const mini = {
  id: "mini", start: "a",
  knoten: {
    a: { text: ["Anfang."], frage: "Was nun?", ohne_wahl: "schild", wahl: { schwert: { sagt: "Los.", ziel: "b" }, schild: { sagt: "Warten.", ziel: "c" } } },
    b: { text: ["Mutig.", { wenn: "x", text: "Mit x." }], weiter: "w" },
    c: { text: ["Vorsichtig."], weiter: "w" },
    w: { text: ["Weiche davor."], weiche: [{ wenn: { alle: ["x", { nicht: "y" }] }, ziel: "t" }, { ziel: "e" }] },
    t: { text: ["Gleich."], takt: { frage: "Jetzt?", vorher: "Ruhig.", fenster: "Brüllen.", frueh: "f", ziel: "e" }, weiter: "e2" },
    f: { text: ["Zu früh."], weiter: "e" },
    e2: { text: ["Abgewartet."], weiter: "e" },
    e: { text: ["Ende."], ende: true },
  },
};

test("Bedingungen in Worten und ihre Wörter", () => {
  assert.equal(bedingungInWorten("kreide"), "„kreide“");
  assert.equal(bedingungInWorten({ alle: ["a", { nicht: "b" }] }), "„a“ und nicht „b“");
  assert.equal(bedingungInWorten({ eins: ["a", "b", "c"] }), "„a“, „b“ oder „c“");
  assert.equal(bedingungInWorten({ anzahl: 2, von: ["a", "b", "c"] }), "mindestens 2 von „a“, „b“, „c“");
  assert.deepEqual(bedingungsWoerter({ alle: ["a", { eins: ["b", "a"] }, { nicht: "c" }] }), ["a", "b", "c"]);
  assert.equal(knotenName("bruecke_schwert"), "Bruecke Schwert");
});

test("Wege einer Folge: Hauptweg, Zweige, Weiche mit sonst, Takt mit drei Ausgängen", () => {
  const w = wegeDerFolge(mini);
  const k = w.knoten;
  assert.equal(k.a.alle, true);
  assert.equal(k.e.alle, true, "das einzige Ende hören alle");
  assert.equal(k.w.alle, true, "nach der Wahl laufen beide Wege bei w zusammen");
  assert.equal(k.b.alle, false); assert.equal(k.c.alle, false); assert.equal(k.t.alle, false);
  assert.deepEqual(k.b.pfad, [{ knoten: "a", art: "wahl", taste: "schwert", sagt: "Los." }]);
  assert.deepEqual(k.c.pfad[0], { knoten: "a", art: "wahl", taste: "schild", sagt: "Warten.", ohne: true });
  assert.equal(k.w.eingaenge.length, 2);
  const weiche = kanten(mini.knoten.w);
  assert.equal(weiche[0].wenn, "„x“ und nicht „y“");
  assert.deepEqual(weiche[0].woerter, ["x", "y"]);
  assert.equal(weiche[1].sonst, "„x“ und nicht „y“");
  assert.deepEqual(kanten(mini.knoten.t).map((x) => [x.ziel, x.ausgang]), [["f", "frueh"], ["e", "ziel"], ["e2", "weiter"]]);
  assert.equal(k.t.art, "takt"); assert.equal(k.w.art, "weiche"); assert.equal(k.e.art, "ende");
  assert.deepEqual(k.f.pfad.at(-1), { knoten: "t", art: "takt", ausgang: "frueh" });
  assert.equal(k.e.eingaenge.length, 4);
});

test("Aufnahme-Liste kennt die Stelle: Abschnitt, alle Orte, davor und danach wie in der Geschichte", () => {
  const staffelMini = { folgen: ["mini"] };
  const liste = aufnahmeListe(staffelMini, [mini], { tag: 1 });
  const satz = (t) => liste.find((e) => e.text === t);
  assert.equal(satz("Mutig.").knoten, "b");
  assert.equal(satz("Mutig.").davor, "", "Anfang eines Zweigs: davor steht der Weg, nicht der Nachbar in der Liste");
  assert.equal(satz("Mit x.").wenn, "„x“");
  assert.deepEqual(satz("Mit x.").woerter, ["x"]);
  assert.equal(satz("Mit x.").danach, "Weiche davor.");
  assert.equal(satz("Weiche davor.").danach, "(Weiche: weiter je nachdem, was Kunibert weiß)");
  assert.equal(satz("Warten.").taste, "schild");
  assert.equal(satz("Warten.").ziel, "c");
  assert.equal(satz("Warten.").danach, "(Das Kind wählt.)");
  assert.equal(satz("Abgewartet.").davor, "", "e2 wird über den Takt erreicht");
  assert.equal(satz("Zu früh.").danach, "Ende.");
  assert.equal(satz("Ende.").danach, "(Ende des Tages)");
  assert.equal(satz("Brüllen.").danach, "(Takt: weiter je nachdem, wann gedrückt wird)");

  // Echte Staffel: die Frage steht an mehreren Stellen, wird aber nur einmal aufgenommen.
  const tag1 = aufnahmeListe(staffel, folgen, { tag: 1 });
  const frage = tag1.find((e) => e.art === "Frage");
  assert.ok(frage.orte.length >= 2, "dieselbe Frage an mehreren Wahlstellen");
  assert.ok(tag1.every((e) => e.knoten && e.orte.includes(e.knoten) && typeof e.davor === "string" && typeof e.danach === "string"));
  const wege = wegeJeTag(staffel, folgen, { tag: 1 })[1];
  assert.ok(tag1.every((e) => wege.knoten[e.knoten]), "jeder Satz hat einen Abschnitt in der Wegkarte");
  assert.ok(Object.values(wege.knoten).some((k) => k.alle) && Object.values(wege.knoten).some((k) => !k.alle), "Tag 1 hat Hauptweg und Zweige");
});

test("Wissen mit Herkunft: jedes Wort, das eine Bedingung nennt, kommt von einer Stelle mit Tag", () => {
  const wissen = wissenMitHerkunft(staffel, folgen);
  for (const e of aufnahmeListe(staffel, folgen)) {
    for (const wort of e.woerter ?? []) {
      assert.ok(wissen[wort]?.her.length > 0, `woher kommt „${wort}“?`);
      assert.ok(wissen[wort].her.every((h) => Number.isInteger(h.tag) && h.knoten));
    }
  }
});

test("Aufnahme-Server liefert Wege und Wissen mit der Liste", async () => {
  const ordner = mkdtempSync(join(tmpdir(), "kunibert-eigen-"));
  const liste = aufnahmeListe(staffel, folgen, { tag: 1 });
  const server = aufnahmeServer({ liste, ordner, seite: "x", wege: wegeJeTag(staffel, folgen, { tag: 1 }), wissen: wissenMitHerkunft(staffel, folgen) });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  try {
    const daten = await (await fetch(`http://127.0.0.1:${server.address().port}/liste`)).json();
    assert.ok(daten.wege["1"].knoten[daten.liste[0].knoten]);
    assert.ok(Object.keys(daten.wissen).length > 0);
  } finally {
    server.close();
  }
});

// ---------- Geräusche und Musik im Tonstudio ----------
import { KLANG_AUFGABEN, KLANG_ANDERE, KLANG_PEGEL, KLANG_MAX_SPITZE, klangAufbereiten, klangStand, versuchDatei } from "./aufnehmen.mjs";


const sinus = (sek, laut, stilleVorn = 0.5, stilleHinten = 0.5) => {
  const vorn = Math.round(ZIEL_RATE * stilleVorn), n = Math.round(ZIEL_RATE * sek), hinten = Math.round(ZIEL_RATE * stilleHinten);
  const b = wav(vorn + n + hinten);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / 9) * laut * 32767), 44 + 2 * (vorn + i));
  return b;
};

test("Tonstudio Klänge: jeder Klang der Staffel ist entweder aufzunehmen oder hat eine andere Quelle", () => {
  const namen = new Set([...KLANG_AUFGABEN.map((k) => k.name), ...KLANG_ANDERE.map((k) => k.name)]);
  for (const k of Object.keys(staffel.klaenge)) assert.ok(namen.has(k), `Klang „${k}“ fehlt im Tonstudio`);
  assert.equal(new Set(KLANG_AUFGABEN.map((k) => k.name)).size, KLANG_AUFGABEN.length);
  assert.equal(KLANG_AUFGABEN[0].name, "bruellen", "zuerst das Brüllen");
  assert.equal(KLANG_AUFGABEN[0].versuche, 5, "fünf Versuche für das Brüllen");
  assert.deepEqual(KLANG_AUFGABEN.filter((k) => k.art === "musik").map((k) => k.name).sort(), ["aufbruch", "abendlied", "berg_kalt", "morgenlied"].sort());
  for (const k of KLANG_AUFGABEN) {
    assert.match(k.name, /^[a-z0-9_]+$/);
    assert.ok(k.laenge[0] > 0 && k.laenge[0] < k.laenge[1] && k.versuche >= 3 && k.versuche <= 9 && k.wie.length > 20 && k.titel, k.name);
  }
  const musik = Object.fromEntries(KLANG_AUFGABEN.filter((k) => k.art === "musik").map((k) => [k.name, k.laenge]));
  assert.deepEqual([musik.morgenlied, musik.abendlied, musik.aufbruch, musik.berg_kalt].map(([a, b]) => Math.round((a + b) / 2)), [8, 20, 12, 25], "Längen wie im Musik-Plan");
});

test("Klang aufbereiten: Stille ab, Pegel nach Art, Spitze begrenzt, Format fürs Gerät", () => {
  const roh = sinus(2, 0.9);
  for (const art of ["geraeusch", "musik"]) {
    const f = klangAufbereiten(roh, { pegelDb: KLANG_PEGEL[art] });
    assert.ok(passtZumGeraet(f.wav));
    assert.ok(Math.abs(f.sekunden - 2.2) < 0.05, `Länge ${f.sekunden}`);
    const { db, spitze } = sprachPegel(f.wav);
    assert.ok(spitze <= KLANG_MAX_SPITZE + 1e-3);
    assert.ok(Math.abs(db - KLANG_PEGEL[art]) < 1 || spitze >= KLANG_MAX_SPITZE - 0.01, `Pegel ${db}`);
    assert.equal(f.wav.readInt16LE(44), 0, "beginnt mit Einblenden");
  }
  const leise = klangAufbereiten(sinus(1, 0.3), { pegelDb: KLANG_PEGEL.musik });
  assert.ok(sprachPegel(leise.wav).db < ZIEL_SPRACHE_DB - 5, "Musik liegt deutlich unter der Sprache");
  assert.ok(KLANG_PEGEL.abendlied < KLANG_PEGEL.musik && KLANG_PEGEL.musik < KLANG_PEGEL.geraeusch && KLANG_PEGEL.geraeusch <= ZIEL_SPRACHE_DB);
  assert.equal(klangAufbereiten(wav(24000), { pegelDb: -20 }), null, "Stille hat nichts zu übernehmen");
});

test("Klang-Server: Versuche speichern, anhören, wählen; nur bekannte Klänge und Nummern", async () => {
  const eigen = mkdtempSync(join(tmpdir(), "kunibert-klang-eigen-"));
  const fertig = mkdtempSync(join(tmpdir(), "kunibert-klang-"));
  const server = aufnahmeServer({ liste: [], klangEigen: eigen, klangOrdner: fertig, seite: "x" });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const basis = `http://127.0.0.1:${server.address().port}`;
  try {
    const vor = await (await fetch(`${basis}/liste`)).json();
    assert.equal(vor.klaenge.length, KLANG_AUFGABEN.length);
    assert.ok(vor.klaenge.every((k) => k.versuche_da.length === 0 && k.gewaehlt === null));
    assert.equal(vor.klaengeAndere.length, KLANG_ANDERE.length);
    assert.equal((await fetch(`${basis}/klang/bruellen/2`)).status, 404);
    assert.equal((await fetch(`${basis}/klang/unbekannt/1`, { method: "POST", body: sinus(1, 0.5) })).status, 404);
    assert.equal((await fetch(`${basis}/klang/bruellen/0`, { method: "POST", body: sinus(1, 0.5) })).status, 405);
    assert.equal((await fetch(`${basis}/klang/bruellen/2`, { method: "POST", body: Buffer.from("kein Ton") })).status, 400);
    assert.equal((await fetch(`${basis}/klang/bruellen/2`, { method: "POST", body: Buffer.alloc(MAX_BYTES + 1) })).status, 413);
    assert.equal((await fetch(`${basis}/klang/bruellen/2`, { method: "POST", body: sinus(2, 0.9) })).status, 200);
    assert.ok(existsSync(versuchDatei("bruellen", 2, eigen)) && !existsSync(`${versuchDatei("bruellen", 2, eigen)}.teil`));
    assert.equal((await fetch(`${basis}/klang/bruellen/2`)).headers.get("content-type"), "audio/wav");
    assert.equal((await fetch(`${basis}/klang/bruellen/waehle/3`, { method: "POST" })).status, 404, "Versuch 3 gibt es nicht");
    const w = await fetch(`${basis}/klang/bruellen/waehle/2`, { method: "POST" });
    assert.equal(w.status, 200);
    assert.ok(Math.abs((await w.json()).sekunden - 2.2) < 0.05);
    assert.ok(passtZumGeraet(readFileSync(join(fertig, "bruellen.wav"))));
    const nach = await (await fetch(`${basis}/liste`)).json();
    const b = nach.klaenge.find((k) => k.name === "bruellen");
    assert.deepEqual([b.versuche_da, b.gewaehlt, b.versuche], [[2], 2, 5]);
    // Stille wird nicht übernommen
    assert.equal((await fetch(`${basis}/klang/topf/1`, { method: "POST", body: wav(24000) })).status, 200);
    assert.equal((await fetch(`${basis}/klang/topf/waehle/1`, { method: "POST" })).status, 422);
    assert.ok(!existsSync(join(fertig, "topf.wav")));
    assert.deepEqual(klangStand(KLANG_AUFGABEN, eigen).topf, { versuche: [1], gewaehlt: null });
  } finally {
    server.close();
  }
});
