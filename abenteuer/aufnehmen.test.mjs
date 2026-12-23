// Tests für das Aufnahme-Werkzeug (abenteuer/aufnehmen.mjs): Liste der Sätze und der kleine Server.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { request } from "node:http";
import { basename, join } from "node:path";
import { alleFolgen, ladeFolge, ladeStaffel, staffelOrte, staffeln } from "./folge.mjs";
import { alleTeile, ZIEL_RATE } from "./ton.mjs";
import { vonHier, aufnahmeListe, aufnahmeServer, eigeneDatei, MAX_BYTES, angleichen, sprachPegel, ZIEL_SPRACHE_DB, MAX_SPITZE, begrenzerHuelle, MAX_BEGRENZEN_DB, wegeDerFolge, wegeJeTag, wissenMitHerkunft, bedingungInWorten, bedingungsWoerter, kanten, knotenName, nachtUndRest, NACHFRAGE_ART, alleNehmen } from "./aufnehmen.mjs";
import { passtZumGeraet } from "./karte.mjs";
import { staffel as staffel5, folge as folge5, NACHFRAGE, NUR_NACHT, NICHT_NACHT } from "./test-folge-format-5.mjs";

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
    // Eine alte Seite (anderer Tag) kennt denselben Platz mit einem anderen Satz: nie überschreiben.
    assert.equal(vorher.liste[1].datei, basename(datei));
    assert.equal((await fetch(`${basis}/ton/1?datei=${vorher.liste[1].datei}`, { method: "POST", body: wav() })).status, 200);
    assert.equal((await fetch(`${basis}/ton/0?datei=${vorher.liste[1].datei}`, { method: "POST", body: wav() })).status, 409);
    assert.equal(existsSync(eigeneDatei(liste[0].text, ordner)), false);
    // Eine unlesbare Adresse und ein Fehler beim Speichern beenden den Server nicht.
    assert.equal(await anfrage(server.address().port, "//"), 400);
    mkdirSync(`${eigeneDatei(liste[2].text, ordner)}.teil`);
    const kaputt = await fetch(`${basis}/ton/2`, { method: "POST", body: wav() });
    assert.equal(kaputt.status, 500);
    assert.equal((await kaputt.text()).includes(ordner), false, "kein Pfad in der Meldung");
    assert.equal((await fetch(`${basis}/`)).status, 200, "der Server läuft weiter");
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

test("Angleichen: einzelne laute Spitzen (Ploppen) halten die Sprache nicht leise", () => {
  // 3 s Sprache auf -26 dB (Sinus 0,07) und ein Plopp von 5 ms auf 0,95. Ohne Begrenzer bliebe die Sprache
  // rund 8 dB unter dem Ziel (Rückmeldung des Betreibers, 04.12.2026).
  const n = 72000;
  const b = wav(n);
  for (let i = 0; i < n; i++) {
    const plopp = i >= 30000 && i < 30120 ? 0.95 * Math.sign(Math.sin(i / 3) || 1) : 0;
    b.writeInt16LE(Math.round((plopp || Math.sin(i / 9) * 0.07) * 32767), 44 + 2 * i);
  }
  const aus = angleichen(b);
  const { db, spitze } = sprachPegel(aus);
  assert.ok(Math.abs(db - ZIEL_SPRACHE_DB) < 1, `Pegel ${db}`);
  assert.ok(spitze <= MAX_SPITZE + 1e-3, `Spitze ${spitze}`);
  assert.ok(Math.abs(sprachPegel(angleichen(aus)).db - db) < 0.2, "zweimal wie einmal");
  // Sehr leise mit riesiger Spitze: höchstens MAX_BEGRENZEN_DB gedrückt, der Rest bleibt leiser statt verzerrt.
  const leise = wav(n);
  for (let i = 0; i < n; i++) leise.writeInt16LE(Math.round((i === 100 ? 0.99 : Math.sin(i / 9) * 0.003) * 32767), 44 + 2 * i);
  const ohne = 20 * Math.log10(MAX_SPITZE / 0.99);
  assert.ok(sprachPegel(angleichen(leise)).db < sprachPegel(leise).db + ohne + MAX_BEGRENZEN_DB + 0.5);
});

test("Begrenzer: nie über der Grenze, weich, und ohne Spitze ganz offen", () => {
  let s = 7;
  const zufall = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648 * 2 - 1; };
  const x = Float64Array.from({ length: 48000 }, (_, i) => zufall() * (i % 5000 < 50 ? 3 : 0.3));
  const h = begrenzerHuelle(x, 24000, 0.89);
  for (let i = 0; i < x.length; i++) assert.ok(Math.abs(x[i] * h[i]) <= 0.89 + 1e-12 && h[i] > 0 && h[i] <= 1);
  for (let i = 1; i < x.length; i++) assert.ok(h[i] - h[i - 1] < 0.01, "lässt langsam los");
  assert.ok(begrenzerHuelle(Float64Array.from({ length: 1000 }, () => 0.5), 24000, 0.89).every((v) => v === 1));
});

test("Tonstudio: Schneiden lässt leise Satzenden dran", () => {
  // Die Funktionen stehen in der Seite (Abschnitt „Zahlen rund um den Ton“) und laufen dort im Browser.
  const seite = readFileSync(new URL("./aufnehmen.html", import.meta.url), "utf8");
  const code = seite.slice(seite.indexOf("function spitzeVon"), seite.indexOf("/** WAV wie das Gerät"));
  const { schneide, normiere } = new Function("const ZIEL_RATE = 24000;\n" + code + "\nreturn { schneide, normiere };")();
  const rate = 48000;
  let s = 3;
  const rauschen = () => { s = (s * 1103515245 + 12345) % 2147483648; return (s / 2147483648 - 0.5) * 0.002; };
  // 0,5 s Stille, 1 s laut (0,5), 0,5 s leises Ende (0,01, rund -34 dB unter der Spitze), 1,3 s Stille.
  const x = Float32Array.from({ length: Math.round(rate * 3.3) }, (_, i) => {
    const t = i / rate;
    return rauschen() + (t >= 0.5 && t < 1.5 ? Math.sin(i / 11) * 0.5 : t >= 1.5 && t < 2 ? Math.sin(i / 11) * 0.01 : 0);
  });
  const y = schneide(x, rate, 0.0006);
  assert.ok(y, "etwas zu hören");
  const dauer = y.length / rate;
  assert.ok(dauer >= 1.5 + 0.3 && dauer <= 1.5 + 0.2 + 0.4 + 0.02, `leises Ende behalten, Stille ab: ${dauer} s`);
  assert.equal(schneide(Float32Array.from({ length: rate }, () => rauschen()), rate, 0.0006), null, "nur Rauschen: nichts");
  const z = normiere(Float32Array.from({ length: 24000 }, (_, i) => Math.sin(i / 7) * 0.4));
  assert.ok(Math.abs(z[z.length - 1]) < 1e-6 && Math.abs(z[0]) < 1e-6, "blendet ein und aus");
  assert.ok(Math.abs(z[z.length - 720]) < 0.45, "blendet hinten weich aus");
});

test("Tonstudio: leise Satzenden zählen als Sprache, abgeschnittene Enden fallen auf", () => {
  const seite = readFileSync(new URL("./aufnehmen.html", import.meta.url), "utf8");
  const code = seite.slice(seite.indexOf("function spitzeVon"), seite.indexOf("/** WAV wie das Gerät"));
  const { istStill, endeAbgeschnitten, STILLE_BIS_STOPP } = new Function("const ZIEL_RATE = 24000;\n" + code + "\nreturn { istStill, endeAbgeschnitten, STILLE_BIS_STOPP };")();
  // Tag 2, Satz 2: Sprache bei RMS 0,05, das letzte Wort leise bei 0,014. Die alte feste Schwelle (0,02) nannte das still.
  assert.equal(istStill(0.014, 0.0008, 0.05), false, "leises letztes Wort ist Sprache");
  assert.equal(istStill(0.001, 0.0008, 0.05), true, "Raumrauschen ist still");
  assert.equal(istStill(0.0012, 0.0008, 0.3), true, "weit unter dem Lautesten ist still");
  assert.ok(STILLE_BIS_STOPP >= 1.3);
  const rate = 48000;
  const satz = (endeLaut) => Float32Array.from({ length: rate * 3 }, (_, i) => {
    const t = i / rate;
    return Math.sin(i / 9) * (t < 2.5 ? 0.2 : endeLaut ? 0.05 : 0.0005);
  });
  assert.equal(endeAbgeschnitten(satz(true), rate, 0.0008), true, "endet mitten im Wort");
  assert.equal(endeAbgeschnitten(satz(false), rate, 0.0008), false, "endet in der Stille");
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
import { KLANG_AUFGABEN, KLANG_ANDERE, KLANG_PEGEL, KLANG_MAX_SPITZE, klangAufbereiten, klangStand, ohneBeschreibung, ohneBeschreibungText, versuchDatei } from "./aufnehmen.mjs";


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

test("Tonstudio Klänge: Staffel 2 und 3 sind beschrieben, jeder Klang nennt die erste Staffel, die ihn braucht", () => {
  const klaenge = staffeln().map((n) => ({ staffel: n, klaenge: ladeStaffel(staffelOrte(n).staffel).klaenge }));
  assert.deepEqual(ohneBeschreibung(klaenge.filter((s) => s.staffel <= 3)), [], "vor dem Vertonen beschreiben");
  for (const k of KLANG_AUFGABEN) assert.equal(klaenge.find((s) => Object.hasOwn(s.klaenge, k.name))?.staffel, k.staffel ?? 1, k.name);
  // Ein neuer Klang in einer Staffel ist ein Hinweis, kein Fehler.
  const neu = ohneBeschreibung([{ staffel: 1, klaenge: { topf: "", wind: "" } }, { staffel: 5, klaenge: { topf: "", moewe: "", nebelhorn: "" } }]);
  assert.deepEqual(neu, [{ staffel: 5, namen: ["moewe", "nebelhorn"] }]);
  assert.match(ohneBeschreibungText(neu), /^Staffel 5, noch ohne Beschreibung .*: moewe, nebelhorn$/);
  assert.equal(ohneBeschreibungText([]), "");
});

test("Takt: Der Klang im Fenster ist lang genug zum Drücken und ein anderer als der davor", () => {
  // Jeder Klang hat eine Datei für alle Staffeln. Drei Hammerschläge reichen für eine Schmiede, nicht für ein Fenster.
  const aufgabe = new Map(KLANG_AUFGABEN.map((k) => [k.name, k]));
  let fenster = 0;
  for (const n of staffeln()) {
    const orte = staffelOrte(n);
    for (const ordner of [orte.folgen, orte.geruest].filter((o) => existsSync(o))) {
      for (const datei of alleFolgen(ordner)) {
        for (const [name, k] of Object.entries(ladeFolge(datei).knoten)) {
          if (!k.takt) continue;
          fenster++;
          const wo = `Staffel ${n}, ${basename(datei)}, ${name}`, klang = k.takt.fenster.klang;
          assert.ok(klang && klang !== k.takt.vorher.klang, `${wo}: Das Kind muss hören, wann es so weit ist`);
          const a = aufgabe.get(klang); // noch nicht beschrieben: dann entscheidet die Beschreibung
          if (a) assert.ok(a.laenge[0] >= 6, `${wo}: „${klang}“ ist mit ${a.laenge[0]} bis ${a.laenge[1]} s zu kurz für ein Fenster. Gib ihm dort einen eigenen Namen (wie „amboss“ statt „hammer“) und beschreibe ihn in KLANG_AUFGABEN.`);
        }
      }
    }
  }
  assert.ok(fenster >= 6, `nur ${fenster} Stellen gefunden`);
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

// --- Karte Format 5: Nachfrage je Wahl und Gute Nacht als Bedingung ---

test("Tonstudio: Die Nachfrage ist ein eigener Satz zum Aufnehmen, mit dem Hinweis, wann man sie hört", () => {
  const liste = aufnahmeListe(staffel5, [folge5]);
  // Jeder Satz der Karte genau einmal, auch die Nachfrage.
  assert.deepEqual(liste.map((e) => e.text).sort(), [...new Set(alleTeile([folge5], staffel5).map((t) => t.text))].sort());
  const nach = liste.filter((e) => e.art === NACHFRAGE_ART);
  assert.equal(NACHFRAGE_ART, "Nachfrage, wenn niemand drückt");
  assert.equal(nach.length, 1, "nur die Wahl am Tor hat eine eigene Nachfrage");
  const [e] = nach;
  assert.equal(e.text, NACHFRAGE);
  assert.equal(e.stimme, "erzaehler");
  assert.equal(e.knoten, "tor");
  assert.equal(e.tag, 1);
  assert.equal(e.davor, folge5.knoten.tor.frage, "vor der Nachfrage hört das Kind die Frage");
  assert.equal(e.danach, "(Das Kind wählt. Drückt wieder niemand, wartet Kunibert ab.)");
  assert.ok(e.absatz.includes(folge5.knoten.tor.frage) && e.absatz.includes(NACHFRAGE));
  assert.equal(e.nacht, undefined);
  // Die Nachfrage steht hinter den Ansagen ihrer Wahl; nach der letzten Ansage wählt das Kind (nicht: die Nachfrage).
  const laterne = liste.find((x) => x.text === folge5.knoten.tor.wahl.laterne.sagt);
  assert.equal(e.nr, laterne.nr + 1);
  assert.equal(laterne.danach, "(Das Kind wählt.)");
  // Eine Wahl ohne Nachfrage bekommt keinen Satz dazu: Dort kommt die Frage noch einmal.
  assert.ok(!liste.some((x) => x.art === NACHFRAGE_ART && x.knoten === "brunnen"));
  // Die echten Folgen: je verschiedener Nachfrage genau ein Satz. Haben zwei Wahlen denselben Wortlaut, nimmt man
  // ihn einmal auf (wie jeden Satz der Karte); eine Wahl ohne Nachfrage bringt keinen Satz dazu.
  const echt = aufnahmeListe(staffel, folgen);
  const echteNachfragen = new Set(folgen.flatMap((f) => Object.values(f.knoten)).map((k) => k.nachfrage).filter((n) => n !== undefined));
  assert.deepEqual(new Set(echt.filter((x) => x.art === NACHFRAGE_ART).map((x) => x.text)), echteNachfragen);
  assert.equal(echt.filter((x) => x.art === NACHFRAGE_ART).length, echteNachfragen.size);
});

test("Tonstudio: Absätze mit gute_nacht zeigen „nur bei Gute Nacht“ oder „nicht bei Gute Nacht“", () => {
  assert.deepEqual(nachtUndRest(undefined), { rest: undefined });
  assert.deepEqual(nachtUndRest("kreide"), { rest: "kreide" });
  assert.deepEqual(nachtUndRest({ alle: ["a", { nicht: "b" }] }), { rest: { alle: ["a", { nicht: "b" }] } });
  assert.deepEqual(nachtUndRest("gute_nacht"), { nacht: "nur bei Gute Nacht" });
  assert.deepEqual(nachtUndRest({ nicht: "gute_nacht" }), { nacht: "nicht bei Gute Nacht" });
  assert.deepEqual(nachtUndRest({ alle: ["gute_nacht", "kreide"] }), { nacht: "nur bei Gute Nacht", rest: "kreide" });
  assert.deepEqual(nachtUndRest({ alle: ["a", { nicht: "gute_nacht" }, "b"] }), { nacht: "nicht bei Gute Nacht", rest: { alle: ["a", "b"] } });
  assert.deepEqual(nachtUndRest({ alle: ["gute_nacht"] }), { nacht: "nur bei Gute Nacht" });
  // Steckt der Modus tiefer in der Bedingung, bleibt sie ganz, und die Marke sagt nur: Es hängt am Modus.
  assert.deepEqual(nachtUndRest({ eins: ["gute_nacht", "a"] }), { nacht: "je nach Gute Nacht", rest: { eins: ["gute_nacht", "a"] } });
  assert.deepEqual(nachtUndRest({ alle: ["gute_nacht", { nicht: "gute_nacht" }] }).nacht, "je nach Gute Nacht");
  assert.equal(bedingungInWorten({ eins: ["gute_nacht", "a"] }), "Gute Nacht ist an oder „a“");
  assert.equal(bedingungInWorten({ alle: [{ nicht: "gute_nacht" }, "a"] }), "Gute Nacht ist aus und „a“");
  // Der Modus ist kein Wort: Er hat keine Herkunft und keinen Satz in staffel.wissen.
  assert.deepEqual(bedingungsWoerter({ alle: ["a", { nicht: "gute_nacht" }, { eins: ["gute_nacht", "b"] }] }), ["a", "b"]);

  const liste = aufnahmeListe(staffel5, [folge5], { tag: 1 });
  const satz = (t) => liste.find((e) => e.text === t);
  assert.equal(satz(NUR_NACHT).nacht, "nur bei Gute Nacht");
  assert.equal(satz(NUR_NACHT).wenn, undefined, "kein „nur wenn Kunibert … weiß“: Der Modus ist kein Wissen");
  assert.equal(satz(NUR_NACHT).woerter, undefined);
  assert.equal(satz(NICHT_NACHT).nacht, "nicht bei Gute Nacht");
  assert.equal(satz(NICHT_NACHT).wenn, undefined);
  assert.equal(satz("Der Mond stand schon über dem Hof.").nacht, "nur bei Gute Nacht");
  assert.equal(satz("Die Sonne stand hoch über dem Hof.").nacht, "nicht bei Gute Nacht");
  // Modus und Wissen zusammen: beides steht da, jedes für sich.
  const kreide = satz("Die Kreide blieb heute in der Tasche.");
  assert.equal(kreide.nacht, "nur bei Gute Nacht");
  assert.equal(kreide.wenn, "„kreide“");
  assert.deepEqual(kreide.woerter, ["kreide"]);
  assert.equal(satz("Das Tor knarrte leise.").nacht, "je nach Gute Nacht");
  assert.equal(satz("Das Tor knarrte leise.").wenn, "Gute Nacht ist aus oder „kreide“");
  assert.deepEqual(satz("Das Tor knarrte leise.").woerter, ["kreide"]);
  // Ohne Bedingung: keine Marke.
  assert.equal(satz("Kunibert stand vor dem alten Tor.").nacht, undefined);
  // Jedes Wort, das die Liste nennt, hat eine Herkunft; "gute_nacht" ist nie darunter.
  const wissen = wissenMitHerkunft(staffel5, [folge5]);
  for (const e of liste) for (const wort of e.woerter ?? []) { assert.notEqual(wort, "gute_nacht"); assert.ok(wissen[wort]?.her.length, wort); }
  assert.equal("gute_nacht" in wissen, false);
});

test("Tonstudio: Die Seite zeigt beide Hinweise", () => {
  const seite = readFileSync(new URL("./aufnehmen.html", import.meta.url), "utf8");
  assert.ok(seite.includes(`e.art === "${NACHFRAGE_ART}"`), "die Seite erkennt die Nachfrage an ihrer Art");
  assert.match(seite, /if \(e\.nacht\) kopf\.push\(teil\("span", "marke bedingt", e\.nacht\)\)/);
  assert.match(seite, /e\.nacht === "nur bei Gute Nacht"/);
  assert.match(seite, /e\.nacht === "nicht bei Gute Nacht"/);
});

test("alleNehmen: jeder hörbare Versuch wird eine Variante (klang/<name>.wav, .2.wav, …), alte Varianten darüber fallen weg", () => {
  const ordner = mkdtempSync(join(tmpdir(), "kunibert-alle-"));
  const klangEigen = join(ordner, "klang-eigen"), klangOrdner = join(ordner, "klang");
  mkdirSync(join(klangEigen, "topf"), { recursive: true });
  mkdirSync(klangOrdner);
  const wav = (laut) => { const n = ZIEL_RATE, b = Buffer.alloc(44 + 2 * n); b.write("RIFF", 0, "latin1"); b.writeUInt32LE(36 + 2 * n, 4); b.write("WAVEfmt ", 8, "latin1"); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(ZIEL_RATE, 24); b.writeUInt32LE(2 * ZIEL_RATE, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36, "latin1"); b.writeUInt32LE(2 * n, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / 7) * laut), 44 + 2 * i); return b; };
  writeFileSync(versuchDatei("topf", 1, klangEigen), wav(6000));
  writeFileSync(versuchDatei("topf", 2, klangEigen), wav(0));
  writeFileSync(versuchDatei("topf", 3, klangEigen), wav(9000));
  writeFileSync(join(klangOrdner, "topf.4.wav"), wav(1));
  const v = alleNehmen("topf", { klangEigen, klangOrdner });
  assert.deepEqual(v.map((x) => [x.versuch, x.variante]), [[1, 1], [3, 2]], "der stille Versuch 2 fällt weg");
  assert.ok(existsSync(join(klangOrdner, "topf.wav")) && existsSync(join(klangOrdner, "topf.2.wav")));
  assert.equal(existsSync(join(klangOrdner, "topf.3.wav")) || existsSync(join(klangOrdner, "topf.4.wav")), false);
  assert.throws(() => alleNehmen("gibtsnicht", { klangEigen, klangOrdner }), /Tonstudio/);
  // Musik spielt nur Variante 1: Der gewählte Versuch bleibt es, bei Geräuschen ist die Reihenfolge gleich.
  mkdirSync(join(klangEigen, "morgenlied"), { recursive: true });
  for (const nr of [1, 2, 3]) writeFileSync(versuchDatei("morgenlied", nr, klangEigen), wav(5000 + nr));
  assert.deepEqual(alleNehmen("morgenlied", { klangEigen, klangOrdner }).map((x) => x.versuch), [1, 2, 3], "ohne Wahl der Reihe nach");
  writeFileSync(join(klangEigen, "morgenlied", "gewaehlt.txt"), "3");
  assert.deepEqual(alleNehmen("morgenlied", { klangEigen, klangOrdner }).map((x) => x.versuch), [3, 1, 2]);
  assert.equal(readFileSync(join(klangEigen, "morgenlied", "gewaehlt.txt"), "utf8"), "3");
});

test("klangAufbereiten liest nur den data-Block, nicht angehängte Blöcke (C2PA)", () => {
  const n = ZIEL_RATE, b = Buffer.alloc(44 + 2 * n);
  b.write("RIFF", 0, "latin1"); b.write("WAVEfmt ", 8, "latin1"); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(ZIEL_RATE, 24); b.writeUInt32LE(2 * ZIEL_RATE, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36, "latin1"); b.writeUInt32LE(2 * n, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / 7) * 8000), 44 + 2 * i);
  const anhang = Buffer.alloc(6000, 0x7f); anhang.write("C2PA", 0, "latin1");
  const mit = Buffer.concat([b, anhang]); mit.writeUInt32LE(mit.length - 8, 4);
  const ohne = klangAufbereiten(b, { pegelDb: KLANG_PEGEL.geraeusch });
  const r = klangAufbereiten(mit, { pegelDb: KLANG_PEGEL.geraeusch });
  assert.equal(r.sekunden, ohne.sekunden);
  assert.deepEqual(r.wav, ohne.wav);
});
