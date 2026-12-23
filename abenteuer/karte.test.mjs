// Tests für die Speicherkarte des Grundgeräts: das Packen (karte.mjs) und der Vergleich der Firmware-Logik
// (firmware/esp32-s3/main/kb_abenteuer.c) mit folge.mjs. Beide müssen bei denselben Tasten dasselbe erzählen.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { alleFolgen, ladeFolge, ladeStaffel, pruefeFolge, pruefeStaffel, absaetzeMitTon, mitTon, beginne, schritt, druecke, nochmal, nachfrage, dabei, TAKT, wissen, wissenVor, tagBeenden, leererStand, werIstDran, wege, TASTEN, ERZAEHLER, WARTEN, ohneDruck, kiHinweis, titelSatz, rueckblick, zuletztGespielt } from "./folge.mjs";
import { werEntscheidet, KUNIBERT_ENTSCHEIDET, DABEI_ANFANG, BUCH_SAETZE, MENUE_SATZ, ZWEITER_DRUCK_SATZ, MENUE_HINWEIS_SATZ, MENUE_HINWEIS_TAGE, KEIN_NEUER_TAG_SATZ, FESTE_SAETZE, tonName, alleTeile, ZIEL_RATE } from "./ton.mjs";
import { packe, fuerKarte, schreibeKarte, passtZumGeraet, dateiName, FORMAT, KEIN, BED, TON_JE_ORDNER, STAND_ORDNER, TASTEN_ORDNER } from "./karte.mjs";
import { machLauter } from "./lauter.mjs";
import { alleTastenklaenge } from "./tastenklang.mjs";
import { mischungVon } from "./mischen.mjs";
import { KI_HINWEIS_TAG_1, KI_HINWEIS_JEDER_TAG, KI_HINWEIS_DATEI } from "./ki-hinweis.mjs";
import { staffel as staffel5, folge as folge5, NACHFRAGE, NUR_NACHT, NICHT_NACHT } from "./test-folge-format-5.mjs";

const HIER = dirname(fileURLToPath(import.meta.url));
const FIRMWARE = join(HIER, "..", "firmware", "esp32-s3");
const staffel = ladeStaffel();
const folgen = fuerKarte(staffel, alleFolgen().map(ladeFolge), { mitEntwuerfen: true });
const karte = packe(staffel, folgen);
// Die Nummern der Stücke je Karte nur einmal aufbauen: spurNachFolge braucht sie bei jedem der vielen Läufe (16.12.2026).
const tonCache = new WeakMap();
const tonVon = (k) => {
  if (tonCache.has(k)) return tonCache.get(k);
  const nr = new Map(k.stuecke.map((s, i) => [s.klang ? `${s.stimme}\n${s.text}\n${s.klang}\n${s.mischung}` : `${s.stimme}\n${s.text}`, i]));
  const ton = (stimme, text, gemischt) => `T ${nr.get(gemischt ? `${stimme}\n${text}\n${gemischt.klang}\n${gemischt.mischung}` : `${stimme}\n${text}`)}`;
  tonCache.set(k, ton);
  return ton;
};
/** Was ein Absatz außerhalb des Takts auf der Karte spielt (mischen.mjs): ein eigener Klang nur bei "allein". */
const absatzSpur = (a, ton, kt) => {
  if (!a) return [];
  const m = a.klang ? mischungVon(a.klang) : "allein";
  const wo = m === "unter" ? 0 : a.teile.length - 1;
  return [...(a.klang && m === "allein" ? [`K ${kt.klaenge.indexOf(a.klang)}`] : []), ...a.teile.map((t, i) => (m !== "allein" && i === wo ? ton(t.stimme, t.text, { klang: a.klang, mischung: m }) : ton(t.stimme, t.text)))];
};
const ton = tonVon(karte);

const wav = (rate = ZIEL_RATE, kanaele = 1) => {
  const b = Buffer.alloc(44 + 480);
  b.write("RIFF", 0, "latin1"); b.writeUInt32LE(36 + 480, 4); b.write("WAVEfmt ", 8, "latin1"); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(kanaele, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2 * kanaele, 28);
  b.writeUInt16LE(2 * kanaele, 32); b.writeUInt16LE(16, 34); b.write("data", 36, "latin1"); b.writeUInt32LE(480, 40);
  return b;
};

test("Karte: Kopf, Nummern und feste Sätze", () => {
  const d = karte.daten;
  assert.equal(d.toString("latin1", 0, 4), "KBA1");
  assert.equal(d.readUInt16LE(4), FORMAT);
  assert.equal(d.readUInt16LE(6), folgen.length);
  assert.equal(d.readUInt16LE(8), Object.keys(staffel.wissen).length);
  assert.equal(d.readUInt16LE(10), karte.stuecke.length);
  assert.equal(d.readUInt16LE(12), Object.keys(staffel.klaenge).length);
  for (const [i, t] of TASTEN.entries()) assert.deepEqual(karte.stuecke[d.readUInt16LE(16 + 2 * i)], { stimme: ERZAEHLER, text: werEntscheidet(t) });
  assert.deepEqual(karte.stuecke[d.readUInt16LE(22)], { stimme: ERZAEHLER, text: KUNIBERT_ENTSCHEIDET });
  assert.deepEqual(karte.stuecke[d.readUInt16LE(24)], { stimme: ERZAEHLER, text: DABEI_ANFANG });
  assert.equal(d.readUInt16LE(14), 14);
  // Seit Format 6: die beiden KI-Hinweise als feste Sätze 5 und 6.
  assert.deepEqual(karte.stuecke[d.readUInt16LE(26)], { stimme: ERZAEHLER, text: KI_HINWEIS_TAG_1 });
  assert.deepEqual(karte.stuecke[d.readUInt16LE(28)], { stimme: ERZAEHLER, text: KI_HINWEIS_JEDER_TAG });
  // Seit Format 7: die Sätze der drei Bücher (rot, blau, gelb) als feste Sätze 7 bis 9.
  for (const [i, satz] of BUCH_SAETZE.entries()) assert.deepEqual(karte.stuecke[d.readUInt16LE(30 + 2 * i)], { stimme: ERZAEHLER, text: satz });
  // Dazu der Satz des kleinen Menüs als fester Satz 10.
  assert.deepEqual(karte.stuecke[d.readUInt16LE(36)], { stimme: ERZAEHLER, text: MENUE_SATZ });
  // Seit Format 8: „Drück noch einmal, dann tut er es.“ und der Hinweis auf das Menü als feste Sätze 11 und 12.
  assert.deepEqual(karte.stuecke[d.readUInt16LE(38)], { stimme: ERZAEHLER, text: ZWEITER_DRUCK_SATZ });
  assert.deepEqual(karte.stuecke[d.readUInt16LE(40)], { stimme: ERZAEHLER, text: MENUE_HINWEIS_SATZ });
  // Seit Format 9: der Satz, wenn es im Buch keinen neuen Tag gibt, als fester Satz 13.
  assert.deepEqual(karte.stuecke[d.readUInt16LE(42)], { stimme: ERZAEHLER, text: KEIN_NEUER_TAG_SATZ });
  // Hinter den Wörtern: die Dinge für „Was Kunibert dabeihat“, nur solche, deren Wörter es auf der Karte gibt.
  const dabeiOrt = 44 + 4 * folgen.length + 24 * karte.woerter.length;
  const dinge = staffel.dabei.filter((x) => karte.woerter.includes(x.wenn));
  assert.ok(dinge.length >= 4, "mindestens vier Dinge auf der Karte");
  assert.equal(d.readUInt16LE(dabeiOrt), dinge.length);
  // Seit Tag 4 stehen die Wörter aller Dinge in staffel.wissen. Dass ein Ding ohne sein Wort fehlt, zeigt eine Staffel
  // ohne „seil“ mit den Tagen 1 bis 3 (dort kommt „seil“ nicht vor).
  const ohneSeil = { ...staffel, wissen: Object.fromEntries(Object.entries(staffel.wissen).filter(([w]) => w !== "seil")) };
  const bisTag3 = folgen.slice(0, 3);
  const k3 = packe(ohneSeil, bisTag3);
  assert.ok(!k3.woerter.includes("seil") && staffel.dabei.some((x) => x.wenn === "seil"));
  assert.equal(k3.daten.readUInt16LE(44 + 4 * bisTag3.length + 24 * k3.woerter.length), staffel.dabei.length - 1, "ohne das Wort „seil“ fehlt das Seil auf der Karte");
  assert.ok(karte.stuecke.length < KEIN);
  // Jede Folge steht mit ihrer Kennung an ihrem Ort.
  for (const [i, f] of folgen.entries()) {
    const ort = d.readUInt32LE(44 + 4 * i);
    assert.equal(d.toString("latin1", ort, ort + f.id.length), f.id);
    assert.equal(d.readUInt16LE(ort + 48), Object.keys(f.knoten).length);
    // Format 6: Titel-Satz und Rückblick der Folge.
    assert.deepEqual(karte.stuecke[d.readUInt16LE(ort + 54)], { stimme: ERZAEHLER, text: titelSatz(staffel, f) });
    const n = d[ort + 53];
    assert.equal(n, rueckblick(staffel, f.id).length);
    const tabelle = ort + 56 + 4 * Object.keys(f.knoten).length;
    for (let r = 0; r < n; r++) assert.deepEqual(karte.stuecke[d.readUInt16LE(tabelle + 2 * r)], { stimme: ERZAEHLER, text: rueckblick(staffel, f.id)[r] });
  }
  // Dieselben Folgen ergeben dieselbe Datei: Die Nummern der Tonstücke hängen nur vom Inhalt ab.
  assert.ok(packe(staffel, folgen).daten.equals(d));
});

test("Format 7: Die Sätze der Bücher sind feste Sätze, kommen nach allen anderen Stücken und werden vertont", () => {
  assert.equal(FORMAT, 10);
  const kopf = readFileSync(join(FIRMWARE, "main", "kb_abenteuer.h"), "utf8");
  assert.match(kopf, new RegExp(`#define KB_ABT_FORMAT\\s+${FORMAT}\\b`), "karte.mjs und kb_abenteuer.h haben dieselbe Formatnummer");
  assert.match(kopf, new RegExp(`#define KB_ABT_BUECHER\\s+${BUCH_SAETZE.length}\\b`));
  assert.deepEqual(BUCH_SAETZE, ["Das rote Buch.", "Das blaue Buch.", "Das gelbe Buch."]);
  for (const satz of BUCH_SAETZE) assert.ok(FESTE_SAETZE.includes(satz), "vertonen, KI-Vertonen und das Tonstudio kennen den Satz");
  // Ihre Nummern sind die letzten (danach der Satz des Menüs, seit Format 8 die beiden Bedienhilfen und seit Format 9
  // der Satz „kein neuer Tag“): Alle Stücke von Format 6 behalten ihre Nummern.
  const n = karte.stuecke.length;
  assert.deepEqual(karte.stuecke.slice(n - 7), [...BUCH_SAETZE, MENUE_SATZ, ZWEITER_DRUCK_SATZ, MENUE_HINWEIS_SATZ, KEIN_NEUER_TAG_SATZ].map((text) => ({ stimme: ERZAEHLER, text })));
  for (const [i] of BUCH_SAETZE.entries()) assert.equal(karte.daten.readUInt16LE(30 + 2 * i), n - 7 + i);
  assert.equal(karte.daten.readUInt16LE(36), n - 4);
  assert.equal(karte.daten.readUInt16LE(38), n - 3);
  assert.equal(karte.daten.readUInt16LE(40), n - 2);
  assert.equal(karte.daten.readUInt16LE(42), n - 1);
  // Mit allen Tondateien (vertonen) gibt es keine Lücke für die Bücher: alleTeile nennt jedes Stück der Karte.
  const teile = new Set(alleTeile(folgen, staffel).map((t) => `${t.stimme}\n${t.text}`));
  for (const satz of BUCH_SAETZE) assert.ok(teile.has(`${ERZAEHLER}\n${satz}`));
  assert.ok(teile.has(`${ERZAEHLER}\n${MENUE_SATZ}`));
  for (const satz of [ZWEITER_DRUCK_SATZ, MENUE_HINWEIS_SATZ, KEIN_NEUER_TAG_SATZ]) assert.ok(teile.has(`${ERZAEHLER}\n${satz}`));
});

test("Format 7: Das kleine Menü ist ein fester Satz, kurz, ohne Lob und ohne Anrede", () => {
  assert.equal(MENUE_SATZ, "Schwert: weiter. Schild: ein anderes Buch. Laterne: gestern noch einmal.");
  assert.ok(FESTE_SAETZE.includes(MENUE_SATZ), "vertonen, KI-Vertonen und das Tonstudio kennen den Satz");
  assert.ok(MENUE_SATZ.split(/\s+/).length <= 14, "kurz");
  assert.doesNotMatch(MENUE_SATZ, /\b(du|dich|dir|dein|Freund|toll|super|prima)\b/i);
  const c = readFileSync(join(FIRMWARE, "main", "kb_abenteuer.c"), "utf8");
  assert.match(c, /FEST_MENUE = 10,/, "kb_abenteuer.c liest den Satz an derselben Stelle");
});

test("Format 8: zwei Bedienhilfen als feste Sätze, kurz, ohne Lob; vertont und an derselben Stelle wie in der Firmware", () => {
  assert.equal(ZWEITER_DRUCK_SATZ, "Drück noch einmal, dann tut er es.");
  assert.equal(MENUE_HINWEIS_SATZ, "Wenn du die Erzähltaste lange drückst, hörst du, was du noch tun kannst.");
  for (const satz of [ZWEITER_DRUCK_SATZ, MENUE_HINWEIS_SATZ]) {
    assert.ok(FESTE_SAETZE.includes(satz), "vertonen, KI-Vertonen und das Tonstudio kennen den Satz");
    assert.ok(satz.split(/\s+/).length <= 14, "kurz");
    assert.doesNotMatch(satz, /\b(Freund|toll|super|prima|kaufen)\b/i);
  }
  const c = readFileSync(join(FIRMWARE, "main", "kb_abenteuer.c"), "utf8");
  assert.match(c, /FEST_ZWEITER_DRUCK = 11, FEST_MENUE_HINWEIS = 12,/, "kb_abenteuer.c liest die Sätze an derselben Stelle");
  const bed = readFileSync(join(FIRMWARE, "main", "kb_bedienung.h"), "utf8");
  assert.match(bed, new RegExp(`#define KB_BED_MENUE_HINWEIS_TAGE\\s+${MENUE_HINWEIS_TAGE}\\b`), "Gerät und spielen.mjs: nach denselben Tagen");
  assert.equal(MENUE_HINWEIS_TAGE, 2);
});

test("Format 9: ein Satz, wenn es im Buch keinen neuen Tag gibt; kurz, ohne Lob; an derselben Stelle wie in der Firmware", () => {
  assert.equal(KEIN_NEUER_TAG_SATZ, "In diesem Buch ist kein neuer Tag da.");
  assert.ok(FESTE_SAETZE.includes(KEIN_NEUER_TAG_SATZ), "vertonen, KI-Vertonen und das Tonstudio kennen den Satz");
  assert.ok(KEIN_NEUER_TAG_SATZ.split(/\s+/).length <= 10, "kurz");
  assert.doesNotMatch(KEIN_NEUER_TAG_SATZ, /\b(ich|Freund|toll|super|prima|kaufen|morgen|bald|warte)\b/i, "kein Ich des Geräts, kein Lob, kein Kaufdruck, kein Versprechen auf mehr");
  // Nach der Erzähltaste folgt der Hinweis auf das Menü (eigener fester Satz 12), nach „weiter“ im Menü nicht.
  assert.match(MENUE_HINWEIS_SATZ, /Erzähltaste lange/, "der Hinweis danach sagt, wie das Kind zum kleinen Menü kommt");
  assert.notEqual(KEIN_NEUER_TAG_SATZ, MENUE_HINWEIS_SATZ);
  const c = readFileSync(join(FIRMWARE, "main", "kb_abenteuer.c"), "utf8");
  assert.match(c, /FEST_MENUE_HINWEIS = 12, FEST_KEIN_NEUER_TAG = 13, N_FEST = 14/, "kb_abenteuer.c liest den Satz an derselben Stelle");
  assert.equal(karte.daten.readUInt16LE(14), 14, "vierzehn feste Sätze im Kopf");
});

test("Karte: ohne --mit-entwuerfen nur freigegebene Folgen, vom ersten Tag an ohne Lücke", () => {
  const f = (id, freigabe) => ({ id, freigabe });
  const s = { folgen: ["001-a", "002-b", "003-c"] };
  assert.deepEqual(fuerKarte(s, [f("001-a", "entwurf"), f("002-b", "freigegeben"), f("003-c", "freigegeben")]).map((x) => x.id), []);
  assert.deepEqual(fuerKarte(s, [f("002-b", "entwurf"), f("001-a", "freigegeben"), f("003-c", "freigegeben")]).map((x) => x.id), ["001-a"]);
  assert.deepEqual(fuerKarte(s, [f("001-a", "freigegeben"), f("002-b", "freigegeben"), f("003-c", "freigegeben")]).length, 3);
  // --bis-tag: nur die ersten n Tage, auch mit Entwürfen; ohne gültige Zahl alle.
  const drei = [f("001-a", "freigegeben"), f("002-b", "freigegeben"), f("003-c", "entwurf")];
  assert.deepEqual(fuerKarte(s, drei, { bisTag: 1 }).map((x) => x.id), ["001-a"]);
  assert.deepEqual(fuerKarte(s, drei, { bisTag: 3 }).map((x) => x.id), ["001-a", "002-b"]);
  assert.deepEqual(fuerKarte(s, drei, { bisTag: 2, mitEntwuerfen: true }).map((x) => x.id), ["001-a", "002-b"]);
  assert.deepEqual(fuerKarte(s, drei, { bisTag: 0, mitEntwuerfen: true }).length, 3);
  assert.equal(fuerKarte(s, [f("001-a", "entwurf"), f("002-b", "entwurf"), f("003-c", "entwurf")], { mitEntwuerfen: true }).length, 3);
});

test("Karte: Namen und Bedingungen, die nicht passen, werden abgelehnt", () => {
  const mini = (knoten, wissenDerStaffel = { a: "x" }) => packe({ wissen: wissenDerStaffel, klaenge: {} }, [{ id: "001-x", freigabe: "entwurf", start: "s", knoten }]);
  assert.ok(mini({ s: { text: ["Hallo."], ende: true } }).daten.length > 0);
  assert.throws(() => mini({ s: { text: [{ text: "Hallo.", wenn: "fehlt" }], ende: true } }), /fehlt in staffel.wissen/);
  assert.throws(() => mini({ s: { text: [{ text: "Hallo.", wenn: { seltsam: 1 } }], ende: true } }), /unbekannte Form/);
  assert.throws(() => mini({ s: { text: [{ text: "Hallo.", klang: "donner" }], ende: true } }), /Klang/);
  assert.throws(() => mini({ s: { text: ["Hallo."], weiter: "nirgends" } }), /Knoten/);
  assert.throws(() => mini({ s: { text: ["Hallo."], ende: true } }, { "wört": "x" }), /ASCII/);
  assert.throws(() => packe(staffel, []), /1 bis/);
});

test("Karte: Tondateien kommen unter ihrer Nummer auf die Karte, falsche Formate nicht", () => {
  const ordner = mkdtempSync(join(tmpdir(), "kunibert-karte-"));
  const tonOrdner = join(ordner, "ton");
  const klangOrdner = join(ordner, "klang");
  mkdirSync(tonOrdner); mkdirSync(klangOrdner);
  const kennungen = { [ERZAEHLER]: "stimme-a", schmied: "stimme-tief" };
  const erstes = karte.stuecke[0];
  const schmied = karte.stuecke.findIndex((s) => s.stimme === "schmied");
  assert.ok(schmied > 0);
  writeFileSync(join(tonOrdner, tonName(erstes.text, "stimme-a")), wav());
  writeFileSync(join(tonOrdner, tonName(karte.stuecke[schmied].text, "stimme-tief")), wav());
  writeFileSync(join(tonOrdner, tonName(karte.stuecke[1].text, "stimme-a")), wav(16000)); // falsche Rate
  writeFileSync(join(klangOrdner, `${karte.klaenge[2]}.wav`), wav());
  writeFileSync(join(klangOrdner, `${karte.klaenge[3]}.wav`), wav(ZIEL_RATE, 2)); // Stereo
  const ziel = join(ordner, "karte");
  const e = schreibeKarte({ staffel, folgen, ziel, kennungen, tonOrdner, klangOrdner });
  assert.deepEqual(e, { stuecke: karte.stuecke.length, mitTon: 2, fehlen: karte.stuecke.length - 2, klaenge: karte.klaenge.length, mitKlang: 1, falschesFormat: 2, gemischt: 0 });
  assert.ok(readFileSync(join(ziel, "KUNIBERT", "STAFFEL.KB")).equals(karte.daten));
  assert.ok(existsSync(join(ziel, "KUNIBERT", "T", dateiName(0))));
  assert.ok(existsSync(join(ziel, "KUNIBERT", "T", dateiName(schmied))));
  assert.ok(!existsSync(join(ziel, "KUNIBERT", "T", dateiName(1))));
  assert.ok(existsSync(join(ziel, "KUNIBERT", "K", dateiName(2))));
  const inhalt = JSON.parse(readFileSync(join(ziel, "inhalt.json"), "utf8"));
  assert.equal(inhalt.stuecke[schmied].text, karte.stuecke[schmied].text);
  assert.equal(inhalt.stuecke[0].ton, true);
  assert.equal(inhalt.stuecke[1].ton, false);
  // Ein zweiter Lauf räumt vorher auf: Was es nicht mehr gibt, bleibt nicht unter einer alten Nummer liegen.
  assert.equal(schreibeKarte({ staffel, folgen, ziel, kennungen: {}, tonOrdner, klangOrdner, nurDaten: true }).mitTon, 0);
  assert.ok(!existsSync(join(ziel, "KUNIBERT", "T", dateiName(0))));
  assert.equal(passtZumGeraet(wav()), true);
  assert.equal(passtZumGeraet(Buffer.from("kein Ton")), false);
  // Eigene Aufnahmen gehen vor: Stück 1 hat eine eigene Aufnahme (die künstliche hat die falsche Rate), Stück 0 nicht.
  const eigenOrdner = join(ordner, "eigen");
  mkdirSync(eigenOrdner);
  writeFileSync(join(eigenOrdner, tonName(karte.stuecke[1].text, "eigene-stimme")), wav());
  const mitEigen = schreibeKarte({ staffel, folgen, ziel, kennungen, tonOrdner, klangOrdner, eigen: { ordner: eigenOrdner, kennung: "eigene-stimme" } });
  assert.equal(mitEigen.eigen, 1);
  assert.equal(mitEigen.mitTon, 3);
  assert.ok(existsSync(join(ziel, "KUNIBERT", "T", dateiName(1))));
});

test("Karte: jede Wahltaste hat ihre zwei Klänge auf der Karte, auch ohne Dateien im Klang-Ordner", () => {
  const ordner = mkdtempSync(join(tmpdir(), "kunibert-tasten-"));
  const tonOrdner = join(ordner, "ton"), klangOrdner = join(ordner, "klang"), ziel = join(ordner, "karte");
  mkdirSync(tonOrdner); mkdirSync(klangOrdner);
  const auf = (datei) => join(ziel, "KUNIBERT", datei);
  const bau = (mehr = {}) => schreibeKarte({ staffel, folgen, ziel, kennungen: { [ERZAEHLER]: "stimme-a" }, tonOrdner, klangOrdner, ...mehr });
  // Ohne Dateien: frisch gerechnet, dieselben wie im Klang-Ordner. Sie zählen nicht als Tonstück und nicht als Klang.
  assert.equal(bau().mitKlang, 0);
  const klaenge = alleTastenklaenge();
  const dateien = ["SCHWERT1.WAV", "SCHWERT2.WAV", "SCHILD1.WAV", "SCHILD2.WAV", "LATERNE1.WAV", "LATERNE2.WAV"];
  assert.deepEqual(readdirSync(auf(TASTEN_ORDNER)).sort(), [...dateien].sort());
  dateien.forEach((d, i) => assert.ok(readFileSync(auf(`${TASTEN_ORDNER}/${d}`)).equals(klaenge[i].wav), d));
  assert.ok(klaenge.every((k) => passtZumGeraet(k.wav)));
  const inhalt = () => JSON.parse(readFileSync(join(ziel, "inhalt.json"), "utf8")).tasten;
  assert.deepEqual(inhalt()[1], { datei: "TASTEN/SCHWERT2.WAV", taste: "schwert", art: "wahl" });
  // Eine eigene Datei im Klang-Ordner geht vor; im falschen Format zählt sie nicht.
  writeFileSync(join(klangOrdner, "taste_schild.wav"), wav());
  writeFileSync(join(klangOrdner, "taste_laterne.wav"), wav(16000));
  assert.equal(bau().falschesFormat, 1);
  assert.ok(readFileSync(auf("TASTEN/SCHILD1.WAV")).equals(wav()));
  assert.ok(readFileSync(auf("TASTEN/LATERNE1.WAV")).equals(klaenge[4].wav));
  // Lauter für den kleinen Lautsprecher: derselbe Gewinn wie für die Stimme, sonst gingen die Klänge unter.
  const leise = wav();
  for (let i = 44; i + 1 < leise.length; i += 2) leise.writeInt16LE(i % 4 ? 2000 : -2000, i);
  writeFileSync(join(tonOrdner, tonName(karte.stuecke[0].text, "stimme-a")), leise);
  const { gewinnDb } = bau({ lauter: true });
  assert.ok(gewinnDb > 5);
  assert.ok(readFileSync(auf("TASTEN/SCHWERT1.WAV")).equals(machLauter(klaenge[0].wav, gewinnDb)));
  // Nur die Daten: keine Tondateien, auch diese nicht (und alte sind weg).
  bau({ nurDaten: true });
  assert.ok(!existsSync(auf(TASTEN_ORDNER)));
  assert.deepEqual(inhalt(), []);
});

test("Karte: passtZumGeraet lehnt ab, was das Gerät stumm überspringen würde", () => {
  const mitLaenge = (laenge, gesamt = 44 + 480) => { const b = wav().subarray(0, gesamt); const c = Buffer.from(b); c.writeUInt32LE(laenge, 40); return c; };
  assert.equal(passtZumGeraet(mitLaenge(0)), false); // Kopf sagt: keine Daten
  assert.equal(passtZumGeraet(mitLaenge(1)), false); // kein ganzer Abtastwert
  assert.equal(passtZumGeraet(mitLaenge(480, 45)), false); // nach dem Kopf nur ein Byte
  assert.equal(passtZumGeraet(mitLaenge(480, 46)), true); // ein Abtastwert ist da; das Gerät spielt, was da ist
  assert.equal(passtZumGeraet(mitLaenge(0xffffffff)), true); // Kopf aus einem Datenstrom: Länge unbekannt
  assert.equal(passtZumGeraet(mitLaenge(2000)), true); // Kopf sagt mehr an, als da ist: das Gerät spielt, was da ist
});

test("Karte: ein neuer Bau lässt den Stand des Geräts liegen", () => {
  const ziel = join(mkdtempSync(join(tmpdir(), "kunibert-stand-")), "karte");
  schreibeKarte({ staffel, folgen, ziel, nurDaten: true });
  const kunibert = join(ziel, "KUNIBERT");
  // Seit Format 10 liegt der Stand im eigenen Ordner STAND. Den legt schon der erste Bau an.
  const stand = join(kunibert, STAND_ORDNER);
  assert.ok(existsSync(stand), "der Ordner für den Stand ist auf der Karte");
  writeFileSync(join(stand, "STAND.TXT"), "001-x: wort\n#ENDE\n");
  writeFileSync(join(stand, "STAND.NEU"), "001-x:\n#ENDE\n");
  writeFileSync(join(stand, "STAND2.TXT"), "001-x:\n#ENDE\n");
  writeFileSync(join(stand, "BUCH.TXT"), "2\n");
  writeFileSync(join(kunibert, "T", "000", "00000.WAV"), wav());
  mkdirSync(join(kunibert, "T", "999"));
  writeFileSync(join(kunibert, "T", "999", "99900.WAV"), wav());
  writeFileSync(join(kunibert, "STAFFEL.KB"), "alt");
  schreibeKarte({ staffel, folgen, ziel, nurDaten: true });
  assert.equal(readFileSync(join(stand, "STAND.TXT"), "utf8"), "001-x: wort\n#ENDE\n");
  assert.equal(readFileSync(join(stand, "STAND.NEU"), "utf8"), "001-x:\n#ENDE\n");
  assert.equal(readFileSync(join(stand, "STAND2.TXT"), "utf8"), "001-x:\n#ENDE\n");
  assert.equal(readFileSync(join(stand, "BUCH.TXT"), "utf8"), "2\n");
  assert.ok(!existsSync(join(kunibert, "T", "000", "00000.WAV"))); // alte Tondateien sind weg
  assert.ok(!existsSync(join(kunibert, "T", "999"))); // und alte Unterordner auch
  assert.ok(readFileSync(join(kunibert, "STAFFEL.KB")).equals(karte.daten));
  assert.ok(existsSync(join(kunibert, "K")));
});

// --- Vergleich mit der Firmware-Logik ---

/**
 * Was nach folge.mjs zu hören ist, im Ablauf von spielen.mjs. Eingaben: "1" bis "3" = Taste, "0" = niemand drückt,
 * "4" = Erzähltaste kurz („Noch einmal“), "5" = Erzähltaste lang („Was Kunibert dabeihat“).
 */
function spurNachFolge(folge, stand, eingaben, { spieler = 1, guteNacht = false, k: kt = karte, s: st = staffel } = {}) {
  const ton = tonVon(kt);
  const karte = kt;
  const staffel = st;
  const standText = standTextVon(karte, staffel);
  const aus = [];
  // Format 6: zuerst Titel dieser Folge und Rückblick des zuletzt gespielten Tages (wie abenteuer_spur.c). Der KI-Hinweis
  // steht auf der Karte, wird aber nicht gesprochen (Wort des Betreibers, 07.12.2026, 17:44).
  const nr = (t) => ton(ERZAEHLER, t).slice(2);
  const zuletzt = zuletztGespielt(staffel, stand);
  const rueck = zuletzt === null ? [] : rueckblick(staffel, zuletzt);
  const titel = titelSatz(staffel, folge);
  aus.push(`A ${titel ? nr(titel) : KEIN} R ${rueck.length ? rueck.map(nr).join(" ") : "-"}`);
  const lauf = beginne(folge, wissenVor(stand, folge.id), { guteNacht });
  let i = 0;
  for (;;) {
    const k = folge.knoten[lauf.name];
    for (const a of absaetzeMitTon(k, wissen(lauf), lauf)) aus.push(...absatzSpur(a, ton, karte));
    if (k.ende) break;
    if (k.takt) {
      // Im Takt drücken: An jedem Stück, das zählt, wird ein Zeichen gelesen; "t" drückt.
      const stuecke = [[ton(ERZAEHLER, k.takt.frage), 1]];
      for (const [a, stufe] of [[mitTon(k.takt.vorher), 1], [mitTon(k.takt.fenster), 2]]) {
        if (a.klang) stuecke.push([`K ${karte.klaenge.indexOf(a.klang)}`, stufe]);
        for (const t of a.teile) stuecke.push([ton(t.stimme, t.text), stufe]);
      }
      let ausgang = TAKT.weiter;
      for (const [zeile, stufe] of stuecke) {
        aus.push(`${zeile} ~${stufe}`);
        const c = i < eingaben.length ? eingaben[i++] : "0";
        if (c === "t") { ausgang = stufe === 2 ? TAKT.ziel : TAKT.frueh; break; }
      }
      schritt(lauf, ausgang);
      continue;
    }
    if (!k.wahl) { schritt(lauf); continue; }
    const frage = () => {
      if (spieler > 1) aus.push(ton(ERZAEHLER, werEntscheidet(werIstDran(lauf.tasten.length))));
      aus.push(ton(ERZAEHLER, k.frage));
    };
    frage();
    const maske = TASTEN.reduce((m, t, n) => (k.wahl[t] ? m | (1 << n) : m), 0);
    let ziel;
    let still = guteNacht ? 1 : 0;
    while (ziel === undefined) {
      let eingabe = "0";
      if (!guteNacht) {
        aus.push(`W ${maske} ${TASTEN.indexOf(lauf.vorgemerkt)}`);
        eingabe = i < eingaben.length ? eingaben[i++] : "0";
      }
      if (eingabe === "4") {
        aus.push(...absatzSpur(nochmal(lauf), ton, karte));
        frage();
      } else if (eingabe === "5") {
        aus.push(ton(ERZAEHLER, DABEI_ANFANG));
        for (const t of dabei(lauf, staffel)) aus.push(ton(ERZAEHLER, t));
        frage();
      } else if (eingabe === "0") {
        // Beim ersten Mal die Nachfrage der Wahl; hat sie keine, die Frage noch einmal.
        if (still === 0) { still = 1; aus.push(ton(ERZAEHLER, nachfrage(k))); continue; }
        // Abwarten: ohne festen Satz, der Knoten des Abwartens erzählt es. Gute Nacht: Kunibert entscheidet selbst.
        // Ist eine Taste vorgemerkt, nimmt Kunibert sie ohne festen Satz (wie ein zweiter Druck).
        const ohne = ohneDruck(k, { guteNacht, vorgemerkt: lauf.vorgemerkt });
        if (ohne !== WARTEN && ohne !== lauf.vorgemerkt) aus.push(ton(ERZAEHLER, KUNIBERT_ENTSCHEIDET));
        ziel = schritt(lauf, undefined, { ohneWahl: true, guteNacht });
      } else {
        const druck = druecke(lauf, TASTEN[Number(eingabe) - 1]);
        if (druck.art === "ansage") aus.push(ton(ERZAEHLER, druck.sagt));
        if (druck.art === "ansage" && druck.zweimal) aus.push(ton(ERZAEHLER, ZWEITER_DRUCK_SATZ));
        if (druck.art === "entschieden") ziel = druck.ziel;
      }
    }
  }
  aus.push("E", ["H", ...karte.woerter.filter((w) => lauf.heute.has(w))].join(" "));
  return { text: `${aus.join("\n")}\n${standText(tagBeenden(stand, lauf))}`, lauf };
}

/** Der Stand, wie das Gerät ihn auf die Karte schreibt: je gespieltem Tag "<Folge>: wort wort". */
const standTextVon = (karte, staffel) => (stand) => staffel.folgen.filter((id) => id in stand.tage)
  .map((id) => `${[`${id}:`, ...karte.woerter.filter((w) => stand.tage[id].includes(w))].join(" ")}\n`).join("");
const standText = standTextVon(karte, staffel);

const cc = spawnSync("cc", ["--version"], { stdio: "ignore" });
const ohneCompiler = cc.error || cc.status !== 0 ? "kein C-Compiler auf diesem Rechner; die CI prüft es" : false;

/**
 * Vergleicht viele Läufe der Firmware-Logik in wenigen Programmstarts (abenteuer_spur.c --viele): Jeder Start kostet mit den
 * Sanitizern Zeit, und seit Tag 4 mehr Wahlen hat, sind es über 100 000 Läufe (16.12.2026). Je Block ein Start.
 */
function sammelVergleich(programm, datei, { block = 2000 } = {}) {
  let offen = [];
  let anzahl = 0;
  const leeren = () => {
    if (offen.length === 0) return;
    const ist = spawnSync(programm, [datei, "--viele"], { input: Buffer.concat(offen.map((a) => a.auftrag)), encoding: "utf8", maxBuffer: 1 << 30 });
    assert.equal(ist.status, 0, ist.stderr);
    // "spur ##ENDE rc spur ##ENDE rc … (leer)"
    const teile = ist.stdout.split(/^##ENDE (\d+)\n/m);
    assert.equal(teile.length, 2 * offen.length + 1, "so viele Spuren wie Aufträge");
    assert.equal(teile.at(-1), "");
    offen.forEach((a, n) => {
      assert.equal(teile[2 * n + 1], "0", `Fehler bei ${a.was}`);
      assert.equal(teile[2 * n], a.soll, a.was);
    });
    anzahl += offen.length;
    offen = [];
  };
  return {
    /** Merkt einen Lauf vor; verglichen wird spätestens bei fertig(). */
    lauf(tag, spieler, guteNacht, standTextJetzt, eingaben, soll, was) {
      const e = Buffer.from(eingaben, "utf8");
      const st = Buffer.from(standTextJetzt, "utf8");
      offen.push({ auftrag: Buffer.concat([Buffer.from(`${tag} ${spieler} ${guteNacht ? 1 : 0} ${e.length} ${st.length}\n`), e, st]), soll, was });
      if (offen.length >= block) leeren();
    },
    fertig() { leeren(); return anzahl; },
  };
}

test("Firmware-Logik erzählt dasselbe wie folge.mjs: alle Wege, zufällige Tasten, Stand über Tage", { skip: ohneCompiler }, () => {
  const ordner = mkdtempSync(join(tmpdir(), "kunibert-spur-"));
  const datei = join(ordner, "STAFFEL.KB");
  writeFileSync(datei, karte.daten);
  const programm = join(ordner, "kb_spur");
  const bau = spawnSync("cc", ["-std=c11", "-Wall", "-Wextra", "-Werror", "-pedantic", "-fsanitize=address,undefined", "-I", join(FIRMWARE, "main"), "-o", programm, join(FIRMWARE, "test", "abenteuer_spur.c"), join(FIRMWARE, "main", "kb_abenteuer.c")], { encoding: "utf8" });
  assert.equal(bau.status, 0, bau.stderr);
  // Ein einzelner Lauf wie früher (Stand aus einer Datei), damit auch dieser Aufruf geprüft bleibt.
  const standDatei = join(ordner, "stand.txt");
  writeFileSync(standDatei, "");
  const einzeln = spawnSync(programm, [datei, "0", "1", "0", standDatei, ""], { encoding: "utf8" });
  assert.equal(einzeln.status, 0, einzeln.stderr);
  assert.equal(einzeln.stdout, spurNachFolge(folgen[0], leererStand(), "").text);
  const sammel = sammelVergleich(programm, datei);
  let laeufe = 0;
  const vergleiche = (tag, stand, eingaben, { spieler = 1, guteNacht = false } = {}) => {
    const soll = spurNachFolge(folgen[tag], stand, eingaben, { spieler, guteNacht });
    sammel.lauf(tag, spieler, guteNacht, standText(stand), eingaben, soll.text, `Tag ${tag + 1}, Eingaben „${eingaben}“, Spieler ${spieler}, Gute Nacht ${guteNacht}`);
    laeufe++;
    return tagBeenden(stand, soll.lauf);
  };
  // Zweimal dieselbe Taste entscheidet.
  const alsEingaben = (tasten) => tasten.map((t) => String(TASTEN.indexOf(t) + 1).repeat(2)).join("");

  // Jeder Weg durch Tag 1; danach jeder Weg durch jeden späteren Tag, von jedem Stand aus, den es nach den Tagen davor geben kann.
  let staende = new Map([["", leererStand()]]);
  for (let tag = 0; tag < folgen.length; tag++) {
    const danach = new Map();
    for (const stand of staende.values()) {
      for (const weg of wege(folgen[tag], wissenVor(stand, folgen[tag].id))) {
        const neu = vergleiche(tag, stand, alsEingaben(weg.tasten));
        danach.set(standText(neu), neu);
      }
    }
    // Damit die Zahl der Läufe nicht mit jedem Tag explodiert: höchstens 30 verschiedene Stände weitertragen.
    staende = new Map([...danach].slice(0, 30));
  }
  const alleWege = laeufe;

  // Zufällige Eingaben mit festem Anfangswert: herumprobieren, niemand drückt, mehrere Kinder, Gute Nacht, Tag noch einmal.
  let zufall = 20261129;
  const wuerfel = (n) => { zufall = (Math.imul(zufall, 1103515245) + 12345) >>> 0; return (zufall >>> 16) % n; };
  const bekannt = [...staende.values()];
  for (let n = 0; n < 240; n++) {
    const tag = wuerfel(folgen.length);
    const stand = n % 3 === 0 ? leererStand() : bekannt[wuerfel(bekannt.length)];
    const eingaben = Array.from({ length: wuerfel(40) }, () => "011223312345"[wuerfel(12)]).join("");
    vergleiche(tag, stand, eingaben, { spieler: 1 + wuerfel(3), guteNacht: n % 8 === 7 });
  }
  assert.equal(sammel.fertig(), laeufe);
  assert.ok(alleWege >= 36 && laeufe >= alleWege + 240);
});

test("Im Takt drücken: Firmware-Logik und folge.mjs gehen bei jedem Druckzeitpunkt denselben Weg", { skip: ohneCompiler }, () => {
  const st = { folgen: ["001-takt"], figuren: { kunibert: "x" }, klaenge: { bruellen: "x", wind: "x" }, wissen: { zu_frueh_gemerkt: "x" }, dabei: [] };
  const folge = {
    id: "001-takt", titel: "Takt", freigabe: "entwurf", start: "a",
    knoten: {
      a: { text: ["Draußen hinter dem Felsen."], weiter: "spaeter", takt: { frage: "Wann rennt Kunibert los? Drück, wenn es so weit ist.", vorher: { text: "Der Drache schnuppert. „Still“, denkt Kunibert.", stimmen: ["kunibert"], klang: "wind" }, fenster: { text: "Der Drache brüllt.", klang: "bruellen" }, frueh: "frueh", ziel: "im_takt" } },
      frueh: { text: ["Zu früh."], merkt: "zu_frueh_gemerkt", weiter: "ende" },
      im_takt: { text: ["Genau richtig."], weiter: "ende" },
      spaeter: { text: ["Zu lange gewartet."], weiter: "ende" },
      ende: { text: ["Abend."], ende: true },
    },
  };
  const fehler = pruefeFolge(folge, new Set(), { figuren: Object.keys(st.figuren), klaenge: Object.keys(st.klaenge) });
  assert.deepEqual(fehler, []);
  const kt = packe(st, [folge]);
  const ordner = mkdtempSync(join(tmpdir(), "kunibert-takt-"));
  const datei = join(ordner, "STAFFEL.KB");
  writeFileSync(datei, kt.daten);
  const programm = join(ordner, "kb_spur");
  const bau = spawnSync("cc", ["-std=c11", "-Wall", "-Wextra", "-Werror", "-pedantic", "-fsanitize=address,undefined", "-I", join(FIRMWARE, "main"), "-o", programm, join(FIRMWARE, "test", "abenteuer_spur.c"), join(FIRMWARE, "main", "kb_abenteuer.c")], { encoding: "utf8" });
  assert.equal(bau.status, 0, bau.stderr);
  const gesehen = new Set();
  // Frage, Klang vorher, zwei Stücke vorher (Erzähler und Kunibert), Klang Fenster, ein Stück Fenster: sechs Zeitpunkte.
  for (const eingaben of ["t", ".t", "..t", "...t", "....t", ".....t", "......", "", "0123t", "11"]) {
    for (const spieler of [1, 2]) {
      const soll = spurNachFolge(folge, leererStand(), eingaben, { spieler, k: kt, s: st });
      const ist = spawnSync(programm, [datei, "0", String(spieler), "0", "-", eingaben], { encoding: "utf8" });
      assert.equal(ist.status, 0, ist.stderr);
      assert.equal(ist.stdout, soll.text, `Eingaben „${eingaben}“`);
      gesehen.add(soll.lauf.tasten.join());
    }
  }
  assert.deepEqual([...gesehen].sort(), [TAKT.weiter, TAKT.frueh, TAKT.ziel].sort());
  // Gute Nacht: Niemand drückt, Kunibert wartet ab.
  const gn = spawnSync(programm, [datei, "0", "1", "1", "-", ""], { encoding: "utf8" });
  assert.equal(gn.stdout, spurNachFolge(folge, leererStand(), "", { guteNacht: true, k: kt, s: st }).text);
});

test("Abwarten: Firmware-Logik und folge.mjs gehen denselben Weg, auch im Gute-Nacht-Modus und an einer Wahl ohne diesen Weg", { skip: ohneCompiler }, () => {
  const st = { folgen: ["001-warten"], figuren: {}, klaenge: {}, wissen: { gewartet: "x", geduckt: "x", nochmal_gewartet: "x" }, dabei: [] };
  const folge = {
    id: "001-warten", titel: "Warten", freigabe: "entwurf", start: "a",
    knoten: {
      a: { text: ["Am Fels."], frage: "Was tut er?", ohne_wahl: "schild", wahl: { schwert: { sagt: "Losgehen.", ziel: "los" }, schild: { sagt: "Sich ducken.", ziel: "geduckt", merkt: "geduckt" } }, warten: { ziel: "gewartet", merkt: "gewartet", gut: true } },
      los: { text: ["Er ging los."], weiter: "b" },
      geduckt: { text: ["Er duckte sich."], weiter: "b" },
      gewartet: { text: ["Er wartete ab."], weiter: "b" },
      b: { text: ["Am Bach."], frage: "Und jetzt?", ohne_wahl: "laterne", wahl: { schwert: { sagt: "Hinüber.", ziel: "ende" }, laterne: { sagt: "Hinsehen.", ziel: "ende" } }, warten: { ziel: "wieder", merkt: "nochmal_gewartet" } },
      wieder: { text: ["Er wartete wieder."], weiter: "ende" },
      ende: { text: ["Abend."], ende: true },
    },
  };
  assert.deepEqual(pruefeFolge(folge, new Set(), { figuren: [], klaenge: [] }), []);
  // Eine Karte, deren erste Wahl den Weg nicht hat (so kann nur eine von Hand gebaute Karte aussehen): Dann entscheidet
  // Kunibert selbst, wie im Gute-Nacht-Modus.
  const ohne = JSON.parse(JSON.stringify(folge));
  delete ohne.knoten.a.warten;
  delete ohne.knoten.gewartet;
  const ordner = mkdtempSync(join(tmpdir(), "kunibert-warten-"));
  const programm = join(ordner, "kb_spur");
  const bau = spawnSync("cc", ["-std=c11", "-Wall", "-Wextra", "-Werror", "-pedantic", "-fsanitize=address,undefined", "-I", join(FIRMWARE, "main"), "-o", programm, join(FIRMWARE, "test", "abenteuer_spur.c"), join(FIRMWARE, "main", "kb_abenteuer.c")], { encoding: "utf8" });
  assert.equal(bau.status, 0, bau.stderr);
  const wege = new Set();
  for (const [name, f] of [["mit", folge], ["ohne", ohne]]) {
    const kt = packe(st, [f]);
    const datei = join(ordner, `${name}.KB`);
    writeFileSync(datei, kt.daten);
    for (const eingaben of ["", "0", "00", "000", "0000", "0110", "2200", "1001100", "0401", "0500", "00110", "330033"]) {
      for (const spieler of [1, 3]) for (const guteNacht of [false, true]) {
        const soll = spurNachFolge(f, leererStand(), eingaben, { spieler, guteNacht, k: kt, s: st });
        const ist = spawnSync(programm, [datei, "0", String(spieler), guteNacht ? "1" : "0", "-", eingaben], { encoding: "utf8" });
        assert.equal(ist.status, 0, ist.stderr);
        assert.equal(ist.stdout, soll.text, `${name}, Eingaben „${eingaben}“, Spieler ${spieler}, Gute Nacht ${guteNacht}`);
        wege.add(`${name} ${guteNacht ? "nacht" : "tag"} ${soll.lauf.tasten.join()} ${[...soll.lauf.heute].sort().join()}`);
      }
    }
  }
  // Niemand drückt: abwarten mit dem Wissen des Abwartens; Gute Nacht: ohne_wahl; ohne den Weg: ohne_wahl.
  assert.ok(wege.has(`mit tag ${WARTEN},${WARTEN} gewartet,nochmal_gewartet`));
  assert.ok(wege.has("mit nacht schild,laterne geduckt"));
  assert.ok(wege.has(`ohne tag schild,${WARTEN} geduckt,nochmal_gewartet`));
  assert.ok(wege.has(`mit tag schwert,${WARTEN} nochmal_gewartet`));
});

// --- Karte Format 5: Nachfrage je Wahl und Gute Nacht als Bedingung ---

const kopie = (o) => JSON.parse(JSON.stringify(o));

test("Format 10: Tondateien liegen zu je 100 in Unterordnern, der Stand hat einen eigenen Ordner, wie in kb_karte.h", () => {
  assert.equal(dateiName(0), "000/00000.WAV");
  assert.equal(dateiName(99), "000/00099.WAV");
  assert.equal(dateiName(100), "001/00100.WAV");
  assert.equal(dateiName(4217), "042/04217.WAV");
  assert.equal(dateiName(65535), "655/65535.WAV");
  const kopf = readFileSync(join(FIRMWARE, "main", "kb_karte.h"), "utf8");
  assert.match(kopf, new RegExp(`#define KB_KARTE_TON_JE_ORDNER\\s+${TON_JE_ORDNER}u\\b`), "karte.mjs und kb_karte.h legen gleich viele Tondateien in einen Unterordner");
  assert.match(kopf, new RegExp(`#define KB_KARTE_STAND_ORDNER\\s+"${STAND_ORDNER}"`), "karte.mjs und kb_karte.h nennen den Ordner für den Stand gleich");
  const quelle = readFileSync(join(FIRMWARE, "main", "kb_karte.c"), "utf8");
  assert.match(quelle, /"%s\/%03u\/%05u\.WAV"/, "kb_karte.c baut den Namen einer Tondatei wie dateiName");
  // Die Karte selbst: Jeder Unterordner ist da, auch ohne Tondateien (das Gerät legt keine Ordner für Ton an), und
  // inhalt.json nennt jede Tondatei mit ihrem Unterordner.
  const ziel = mkdtempSync(join(tmpdir(), "kunibert-format10-"));
  try {
    const gebaut = schreibeKarte({ staffel: staffel5, folgen: [folge5], ziel, nurDaten: true });
    const inhalt = JSON.parse(readFileSync(join(ziel, "inhalt.json"), "utf8"));
    assert.equal(inhalt.format, FORMAT);
    assert.ok(inhalt.stuecke.length > 0);
    for (const [n, st] of inhalt.stuecke.entries()) {
      assert.equal(st.datei, `T/${dateiName(n)}`);
      assert.ok(existsSync(join(ziel, "KUNIBERT", "T", dateiName(n).split("/")[0])), `Unterordner für Tonstück ${n}`);
    }
    for (const kl of inhalt.klaenge ?? []) assert.match(kl.datei, /^K\/\d{3}\/\d{5}\.WAV$/);
    assert.ok(existsSync(join(ziel, "KUNIBERT", "K", "000")));
    assert.ok(gebaut);
  } finally {
    rmSync(ziel, { recursive: true, force: true });
  }
});

test("Format 5: Die Nachfrage ist ein Tonstück der Karte und steht in inhalt.json; Folgen ohne Nachfrage behalten ihre Stücke", () => {
  assert.equal(FORMAT, 10);
  assert.deepEqual(pruefeStaffel(staffel5, [folge5]), []);
  const kt = packe(staffel5, [folge5]);
  assert.equal(kt.daten.readUInt16LE(4), FORMAT);
  const nr = kt.stuecke.findIndex((s) => s.text === NACHFRAGE);
  assert.ok(nr >= 0, "die Nachfrage hat eine Nummer");
  assert.deepEqual(kt.stuecke[nr], { stimme: ERZAEHLER, text: NACHFRAGE });
  // Die Nachfrage bekommt ihre Nummer nach den Ansagen ihrer Wahl.
  const tor = folge5.knoten.tor;
  assert.equal(nr, kt.stuecke.findIndex((s) => s.text === tor.wahl.laterne.sagt) + 1);
  // Alles, was vertont und aufgenommen wird, steht auch auf der Karte, und umgekehrt (alleTeile in ton.mjs).
  assert.deepEqual(alleTeile([folge5], staffel5).map((t) => `${t.stimme}\n${t.text}`).sort(), kt.stuecke.map((t) => `${t.stimme}\n${t.text}`).sort());

  // Der Schluss der Wahl "tor": Frage, ohne_wahl, Maske, drei Tasten, dann der Eintrag für „niemand drückt“ mit der
  // Nachfrage als Ansage. Der Knoten "brunnen" hat keine Nachfrage: Dort steht KEIN.
  const d = kt.daten;
  const folgeOrt = d.readUInt32LE(44); // hinter Kopf (16) und vierzehn festen Sätzen (seit Format 9)
  const namen = kt.knoten[folge5.id];
  const eintragNiemand = (name) => {
    let p = d.readUInt32LE(folgeOrt + 56 + 4 * namen.indexOf(name));
    assert.equal(d[p], 1, "Knotenart Wahl");
    const absaetze = d[p + 1];
    p += 4 + 2 * d[p + 2];
    for (let a = 0; a < absaetze; a++) { p += 1 + d[p]; p += 3 + 2 * d[p + 2]; }
    p += 4; // Frage, ohne_wahl, Maske
    for (let t = 0; t < 3; t++) p += 5 + 2 * d[p + 4];
    return { sagt: d.readUInt16LE(p), ziel: d.readUInt16LE(p + 2) };
  };
  assert.deepEqual(eintragNiemand("tor"), { sagt: nr, ziel: namen.indexOf("gewartet") });
  assert.deepEqual(eintragNiemand("brunnen"), { sagt: KEIN, ziel: namen.indexOf("wieder") });

  // Ohne die Nachfrage: dieselben Stücke in derselben Reihenfolge, nur das eine fehlt. Eine Folge, die das Feld nicht
  // nutzt, bekommt also dieselben Nummern wie vor Format 5.
  const ohne = kopie(folge5);
  delete ohne.knoten.tor.nachfrage;
  const ktOhne = packe(staffel5, [ohne]);
  assert.deepEqual(ktOhne.stuecke, kt.stuecke.filter((s) => s.text !== NACHFRAGE));
  assert.equal(ktOhne.daten.length, kt.daten.length, "die Nachfrage braucht kein Byte mehr: Ihr Platz war schon da");

  // inhalt.json nennt die Nachfrage mit ihrer Nummer und ihrer Datei; mit Tondatei kommt sie auf die Karte.
  const ordner = mkdtempSync(join(tmpdir(), "kunibert-format5-"));
  const tonOrdner = join(ordner, "ton");
  mkdirSync(tonOrdner);
  writeFileSync(join(tonOrdner, tonName(NACHFRAGE, "stimme-a")), wav());
  const ziel = join(ordner, "karte");
  const e = schreibeKarte({ staffel: staffel5, folgen: [folge5], ziel, kennungen: { [ERZAEHLER]: "stimme-a" }, tonOrdner, klangOrdner: join(ordner, "klang") });
  assert.equal(e.mitTon, 1);
  assert.ok(existsSync(join(ziel, "KUNIBERT", "T", dateiName(nr))));
  const inhalt = JSON.parse(readFileSync(join(ziel, "inhalt.json"), "utf8"));
  assert.deepEqual(inhalt.stuecke[nr], { nummer: nr, datei: `T/${dateiName(nr)}`, stimme: ERZAEHLER, text: NACHFRAGE, ton: true });
});

test("Format 5: Gute Nacht hat einen eigenen Code in der Bedingung eines Absatzes und ist nirgends sonst erlaubt", () => {
  assert.equal(BED.gute_nacht, 6);
  const st = { wissen: { a: "x" }, klaenge: {}, dabei: [] };
  const mini = (knoten, staffelDazu = {}) => packe({ ...st, ...staffelDazu }, [{ id: "001-x", freigabe: "entwurf", start: "s", knoten }]);
  // Der erste Knoten beginnt hinter Kopf (16), festen Sätzen (28, seit Format 9), einem Folgen-Ort (4), einem Wort (24),
  // "dabei" (2), Kopf der Folge (56) und einem Knoten-Ort (4); die Folge hier hat keinen Rückblick. Dann: Art, Absätze,
  // Wörter, Wege; je Absatz zuerst Länge und Bedingung.
  const bedingung = (wenn) => { const d = mini({ s: { text: [{ text: "Hallo.", wenn }], ende: true } }).daten; return [...d.subarray(139, 139 + d[138])]; };
  assert.deepEqual(bedingung("gute_nacht"), [6]);
  assert.deepEqual(bedingung({ nicht: "gute_nacht" }), [2, 6]);
  assert.deepEqual(bedingung({ alle: ["a", "gute_nacht"] }), [3, 2, 1, 0, 0, 6]);
  assert.deepEqual(bedingung({ eins: [{ nicht: "gute_nacht" }, "a"] }), [4, 2, 2, 6, 1, 0, 0]);
  assert.deepEqual(bedingung({ anzahl: 2, von: ["gute_nacht", "a", { nicht: "a" }] }), [5, 2, 3, 6, 1, 0, 0, 2, 1, 0, 0]);
  assert.deepEqual(bedingung("a"), [1, 0, 0], "ein Wort bleibt ein Wort");
  // "gute_nacht" ist kein Wort der Karte, auch wenn staffel.wissen es (gegen die Prüfung) nennt.
  assert.equal(packe(staffel5, [folge5]).woerter.includes("gute_nacht"), false);
  // In einer Weiche und in staffel.dabei packt karte.mjs es nicht (die Prüfung lehnt es vorher schon ab).
  const weiche = (wenn) => ({ s: { text: ["Hallo."], weiche: [{ wenn, ziel: "e" }, { ziel: "e" }] }, e: { text: ["Ende."], ende: true } });
  assert.ok(mini(weiche("a")).daten.length > 0);
  assert.throws(() => mini(weiche("gute_nacht")), /nur in der Bedingung eines Absatzes/);
  assert.throws(() => mini(weiche({ alle: ["a", { nicht: "gute_nacht" }] })), /nur in der Bedingung eines Absatzes/);
  assert.throws(() => mini({ s: { text: ["Hallo."], ende: true } }, { wissen: { a: "x", gute_nacht: "y" }, dabei: [{ wenn: "gute_nacht", text: "Ding." }] }), /nur in der Bedingung eines Absatzes/);
});

test("Format 5: Firmware-Logik und folge.mjs sagen dieselbe Nachfrage und wählen dieselben Absätze, mit und ohne Gute Nacht", { skip: ohneCompiler }, () => {
  const kt = packe(staffel5, [folge5]);
  const tonNr = (text) => `T ${kt.stuecke.findIndex((s) => s.text === text)}`;
  const ordner = mkdtempSync(join(tmpdir(), "kunibert-format5-"));
  const datei = join(ordner, "STAFFEL.KB");
  writeFileSync(datei, kt.daten);
  const programm = join(ordner, "kb_spur");
  const bau = spawnSync("cc", ["-std=c11", "-Wall", "-Wextra", "-Werror", "-pedantic", "-fsanitize=address,undefined", "-I", join(FIRMWARE, "main"), "-o", programm, join(FIRMWARE, "test", "abenteuer_spur.c"), join(FIRMWARE, "main", "kb_abenteuer.c")], { encoding: "utf8" });
  assert.equal(bau.status, 0, bau.stderr);
  const gesehen = new Set();
  let laeufe = 0;
  const vergleiche = (eingaben, spieler, guteNacht) => {
    const soll = spurNachFolge(folge5, leererStand(), eingaben, { spieler, guteNacht, k: kt, s: staffel5 });
    const ist = spawnSync(programm, [datei, "0", String(spieler), guteNacht ? "1" : "0", "-", eingaben], { encoding: "utf8" });
    assert.equal(ist.status, 0, ist.stderr);
    assert.equal(ist.stdout, soll.text, `Eingaben „${eingaben}“, Spieler ${spieler}, Gute Nacht ${guteNacht}`);
    laeufe++;
    gesehen.add(`${guteNacht ? "nacht" : "tag"} ${soll.lauf.tasten.join()}`);
    return ist.stdout.split("\n");
  };

  // Niemand drückt, ohne Gute Nacht: am Tor die Nachfrage, am Brunnen (ohne eigene Nachfrage) die Frage noch einmal.
  const still = vergleiche("", 1, false);
  assert.equal(still.filter((z) => z === tonNr(NACHFRAGE)).length, 1, "die Nachfrage kommt genau einmal");
  assert.equal(still.filter((z) => z === tonNr(folge5.knoten.tor.frage)).length, 1, "am Tor kommt die Frage nur einmal");
  assert.equal(still.filter((z) => z === tonNr(folge5.knoten.brunnen.frage)).length, 2, "am Brunnen kommt die Frage zweimal");
  assert.ok(still.includes(tonNr(NICHT_NACHT)) && !still.includes(tonNr(NUR_NACHT)));
  assert.ok(still.includes(tonNr("Die Sonne stand hoch über dem Hof.")) && !still.includes(tonNr("Der Mond stand schon über dem Hof.")));
  assert.ok(!still.includes(tonNr(KUNIBERT_ENTSCHEIDET)), "Kunibert wartet ab: kein fester Satz");

  // Gute Nacht: keine Nachfrage, Kunibert entscheidet selbst, und die Absätze richten sich nach dem Modus.
  const nacht = vergleiche("", 1, true);
  assert.ok(!nacht.includes(tonNr(NACHFRAGE)), "bei Gute Nacht fragt niemand nach");
  assert.ok(nacht.includes(tonNr(NUR_NACHT)) && !nacht.includes(tonNr(NICHT_NACHT)));
  assert.ok(nacht.includes("K 0"), "der Klang des Absatzes, der nur bei Gute Nacht kommt");
  assert.ok(!still.includes("K 0"));
  assert.ok(nacht.includes(tonNr("Der Mond stand schon über dem Hof.")) && !nacht.includes(tonNr("Die Sonne stand hoch über dem Hof.")));
  assert.ok(nacht.includes(tonNr("Im Dorf brannte kein Licht mehr.")) && !still.includes(tonNr("Im Dorf brannte kein Licht mehr.")));
  assert.equal(nacht.filter((z) => z === tonNr(KUNIBERT_ENTSCHEIDET)).length, 2);
  assert.ok(!nacht.some((z) => z.startsWith("W ")), "bei Gute Nacht wartet das Gerät nie auf eine Taste");
  // Der Modus ist kein Wissen: Im Stand steht nur, was Kunibert gemerkt hat.
  assert.equal(nacht.at(-2), `${folge5.id}: geduckt`);
  assert.equal(nacht.at(-3), "H geduckt");

  // „Noch einmal“ (4) nach der Nachfrage: letzter Absatz und die Frage, nicht die Nachfrage. Danach gilt wieder:
  // Niemand drückt heißt abwarten (die Nachfrage kam schon).
  const nochmalZeilen = vergleiche("04", 1, false);
  const nachNachfrage = nochmalZeilen.slice(nochmalZeilen.indexOf(tonNr(NACHFRAGE)) + 1);
  assert.deepEqual(nachNachfrage.slice(0, 4), ["W 7 -1", tonNr("Das Tor knarrte leise."), tonNr(folge5.knoten.tor.frage), "W 7 -1"]);
  assert.equal(nochmalZeilen.filter((z) => z === tonNr(NACHFRAGE)).length, 1);
  // „Noch einmal“ am Brunnen wiederholt den Absatz, der ohne Gute Nacht erzählt wurde.
  const amBrunnen = vergleiche("114", 1, false);
  assert.equal(amBrunnen.filter((z) => z === tonNr("Die Sonne stand hoch über dem Hof.")).length, 2);

  // Viele Eingaben, mehrere Kinder, beide Modi: herumprobieren, niemand drückt, Erzähltaste kurz und lang.
  for (const eingaben of ["0", "00", "000", "0000", "011", "0110", "1001", "0220", "0330033", "0401", "0500", "40", "50", "0455011", "3305", "33050", "10203", "2211", "1133", "02", "0303", "00011", "004", "0054"]) {
    for (const spieler of [1, 2, 3]) for (const guteNacht of [false, true]) vergleiche(eingaben, spieler, guteNacht);
  }
  let zufall = 20261201;
  const wuerfel = (n) => { zufall = (Math.imul(zufall, 1103515245) + 12345) >>> 0; return (zufall >>> 16) % n; };
  for (let n = 0; n < 120; n++) {
    const eingaben = Array.from({ length: wuerfel(24) }, () => "0011223345"[wuerfel(10)]).join("");
    vergleiche(eingaben, 1 + wuerfel(3), n % 4 === 3);
  }
  assert.ok(laeufe > 250);
  // Bei Gute Nacht gibt es genau einen Weg (ohne_wahl), ohne Gute Nacht viele, auch das Abwarten.
  assert.deepEqual([...gesehen].filter((x) => x.startsWith("nacht")), ["nacht schild,laterne"]);
  assert.ok(gesehen.has(`tag ${WARTEN},${WARTEN}`) && gesehen.has("tag schwert,schwert") && gesehen.has(`tag laterne,${WARTEN}`));
});

test("Format 5: verschachtelte Bedingungen mit Gute Nacht und Wissen gelten in Firmware-Logik und folge.mjs gleich", { skip: ohneCompiler }, () => {
  // Zwei Tage: Am ersten merkt Kunibert (oder nicht), am zweiten fragen Absätze nach Wissen und Modus zugleich.
  const st = { folgen: ["001-a", "002-b"], figuren: {}, klaenge: {}, wissen: { a: "x", b: "y" }, dabei: [{ wenn: "a", text: "Ding A." }] };
  const wahl = (ziel) => ({ frage: "Was nun?", nachfrage: "Na? Was nun?", ohne_wahl: "schild", wahl: { schwert: { sagt: "Los.", ziel, merkt: "a" }, schild: { sagt: "Sacht.", ziel, merkt: "b" } }, warten: { ziel: "w" } });
  const tag1 = { id: "001-a", titel: "A", freigabe: "entwurf", start: "s", knoten: { s: { text: ["Morgen."], ...wahl("e") }, w: { text: ["Er wartete ab."], weiter: "e" }, e: { text: ["Abend."], ende: true } } };
  const faelle = ["gute_nacht", { nicht: "gute_nacht" }, { alle: ["a", "gute_nacht"] }, { alle: ["a", { nicht: "gute_nacht" }] }, { eins: ["b", "gute_nacht"] }, { anzahl: 2, von: ["a", "b", "gute_nacht"] }, { nicht: { eins: [{ alle: ["gute_nacht", "a"] }, "b"] } }, { anzahl: 3, von: ["a", { nicht: "b" }, "gute_nacht", { nicht: "gute_nacht" }] }];
  const tag2 = { id: "002-b", titel: "B", freigabe: "entwurf", start: "s", knoten: {
    s: { text: ["Zweiter Morgen.", ...faelle.map((wenn, i) => ({ wenn, text: `Fall ${"abcdefgh"[i]}.` }))], ...wahl("e") },
    w: { text: ["Er wartete wieder ab."], weiter: "e" },
    e: { text: ["Zweiter Abend.", { wenn: { alle: ["gute_nacht", { nicht: "a" }] }, text: "Schlaf gut." }], weiter: "z" },
    z: { text: ["Schluss."], ende: true } } };
  assert.deepEqual(pruefeStaffel(st, [tag1, tag2]), []);
  const kt = packe(st, [tag1, tag2]);
  const ordner = mkdtempSync(join(tmpdir(), "kunibert-format5b-"));
  const datei = join(ordner, "STAFFEL.KB");
  writeFileSync(datei, kt.daten);
  const programm = join(ordner, "kb_spur");
  const bau = spawnSync("cc", ["-std=c11", "-Wall", "-Wextra", "-Werror", "-pedantic", "-fsanitize=address,undefined", "-I", join(FIRMWARE, "main"), "-o", programm, join(FIRMWARE, "test", "abenteuer_spur.c"), join(FIRMWARE, "main", "kb_abenteuer.c")], { encoding: "utf8" });
  assert.equal(bau.status, 0, bau.stderr);
  const standText2 = standTextVon(kt, st);
  const erzaehlt = new Map();
  for (const ersterTag of ["11", "22", "00", ""]) {
    for (const nachtAmErstenTag of [false, true]) {
      const tagEins = spurNachFolge(tag1, leererStand(), ersterTag, { guteNacht: nachtAmErstenTag, k: kt, s: st });
      const stand = tagBeenden(leererStand(), tagEins.lauf);
      const standDatei = join(ordner, "stand.txt");
      writeFileSync(standDatei, standText2(stand));
      for (const eingaben of ["", "0", "11", "0422", "0500"]) for (const guteNacht of [false, true]) {
        const soll = spurNachFolge(tag2, stand, eingaben, { guteNacht, k: kt, s: st });
        const ist = spawnSync(programm, [datei, "1", "1", guteNacht ? "1" : "0", standDatei, eingaben], { encoding: "utf8" });
        assert.equal(ist.status, 0, ist.stderr);
        assert.equal(ist.stdout, soll.text, `Stand „${standText2(stand).trim()}“, Eingaben „${eingaben}“, Gute Nacht ${guteNacht}`);
        const faelleHier = faelle.map((_, i) => ist.stdout.split("\n").includes(`T ${kt.stuecke.findIndex((x) => x.text === `Fall ${"abcdefgh"[i]}.`)}`) ? "abcdefgh"[i] : "").join("");
        erzaehlt.set(`${[...wissenVor(stand, tag2.id)].sort().join("+") || "nichts"} ${guteNacht ? "nacht" : "tag"}`, faelleHier);
      }
    }
  }
  // Von Hand nachgerechnet: welche der acht Absätze je Wissen und Modus zu hören sind.
  assert.deepEqual(Object.fromEntries([...erzaehlt].sort()), {
    "a nacht": "acefh", "a tag": "bdgh",
    "b nacht": "aef", "b tag": "be",
    "nichts nacht": "aeg", "nichts tag": "bg",
  });
});

test("Varianten: jedes Vorkommen eines Klangs bekommt die nächste Variante; Variante 1 behält die Nummer", () => {
  const staffel = ladeStaffel();
  const folgen = alleFolgen().map(ladeFolge);
  const ohne = packe(staffel, folgen);
  const mit = packe(staffel, folgen, { varianten: { topf: 3, kutsche: 2, pferd: 1 } });
  const basis = Object.keys(staffel.klaenge);
  assert.deepEqual(ohne.klaenge, basis);
  assert.deepEqual(mit.klaenge.slice(0, basis.length), basis, "die Nummern der Klänge bleiben");
  assert.deepEqual(mit.klaenge.slice(basis.length).sort(), ["kutsche.2", "topf.2", "topf.3"]);
  const nr = (n) => mit.klaenge.indexOf(n);
  const topf = mit.klangFolge.filter((k) => k.name === "topf").map((k) => k.nummer);
  assert.ok(topf.length >= 1, "topf kommt in den Folgen vor");
  assert.deepEqual(topf, topf.map((_, i) => [nr("topf"), nr("topf.2"), nr("topf.3")][i % 3]));
  const pferd = mit.klangFolge.filter((k) => k.name === "pferd").map((k) => k.nummer);
  assert.ok(pferd.every((n) => n === nr("pferd")), "eine Variante: immer dieselbe Nummer");
  // Ohne Varianten bleibt die Datei Byte für Byte gleich; mit nur einer Variante je Klang auch.
  assert.deepEqual(packe(staffel, folgen, { varianten: { topf: 1 } }).daten, ohne.daten);
});

test("schreibeKarte: Varianten aus klang/<name>.<v>.wav landen als eigene Klang-Dateien auf der Karte", () => {
  const staffel = ladeStaffel();
  const folgen = fuerKarte(staffel, alleFolgen().map(ladeFolge), { mitEntwuerfen: true });
  const ordner = mkdtempSync(join(tmpdir(), "kunibert-varianten-"));
  const klangOrdner = join(ordner, "klang");
  mkdirSync(klangOrdner);
  const wav = (wert) => { const n = 240, b = Buffer.alloc(44 + 2 * n); b.write("RIFF", 0, "latin1"); b.writeUInt32LE(36 + 2 * n, 4); b.write("WAVEfmt ", 8, "latin1"); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(ZIEL_RATE, 24); b.writeUInt32LE(2 * ZIEL_RATE, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36, "latin1"); b.writeUInt32LE(2 * n, 40); b.fill(wert, 44); return b; };
  writeFileSync(join(klangOrdner, "topf.wav"), wav(1));
  writeFileSync(join(klangOrdner, "topf.2.wav"), wav(2));
  const ziel = join(ordner, "karte");
  const e = schreibeKarte({ staffel, folgen, ziel, klangOrdner });
  const inhalt = JSON.parse(readFileSync(join(ziel, "inhalt.json"), "utf8"));
  const k2 = inhalt.klaenge.find((k) => k.name === "topf.2");
  assert.ok(k2?.ton, "Variante 2 ist auf der Karte");
  assert.equal(readFileSync(join(ziel, "KUNIBERT", k2.datei)).at(-1), 2);
  assert.equal(e.klaenge, Object.keys(staffel.klaenge).length + 1);
});

test("Mischen: Geräusche kommen ins erste Tonstück, das Abendlied ins letzte; Brüllen, Wind und der Takt bleiben eigene Klänge", () => {
  const st = ladeStaffel();
  const fs = fuerKarte(st, alleFolgen().map(ladeFolge), { mitEntwuerfen: true });
  const k = packe(st, fs);
  const gemischt = k.stuecke.filter((s) => s.klang);
  assert.ok(gemischt.some((s) => s.mischung === "unter"), "es gibt Geräusche unter der Stimme");
  assert.ok(gemischt.every((s) => !["bruellen", "wind"].includes(s.klang.split(".")[0])), "Brüllen und Wind werden nie gemischt");
  assert.ok(gemischt.filter((s) => s.klang === "abendlied").every((s) => s.mischung === "ausklang"));
  // Die Karte spielt Brüllen weiter als eigenen Klang.
  const nrBruellen = k.klaenge.indexOf("bruellen");
  assert.ok(k.klangFolge.some((x) => x.nummer === nrBruellen));
});

test("schreibeKarte: Klang und Stimme werden zu einem Tonstück gemischt, die Stimme setzt nach dem Vorlauf ein", () => {
  const st = ladeStaffel();
  const fs = fuerKarte(st, alleFolgen().map(ladeFolge), { mitEntwuerfen: true });
  const k = packe(st, fs);
  const nr = k.stuecke.findIndex((s) => s.klang === "topf");
  assert.ok(nr >= 0);
  const ordner = mkdtempSync(join(tmpdir(), "kunibert-mischen-"));
  const tonOrdner = join(ordner, "ton"), klangOrdner = join(ordner, "klang");
  mkdirSync(tonOrdner); mkdirSync(klangOrdner);
  const ton = (sek, wert) => { const n = Math.round(sek * ZIEL_RATE), b = Buffer.alloc(44 + 2 * n); b.write("RIFF", 0, "latin1"); b.writeUInt32LE(36 + 2 * n, 4); b.write("WAVEfmt ", 8, "latin1"); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(ZIEL_RATE, 24); b.writeUInt32LE(2 * ZIEL_RATE, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36, "latin1"); b.writeUInt32LE(2 * n, 40); for (let i = 0; i < n; i++) b.writeInt16LE(wert, 44 + 2 * i); return b; };
  writeFileSync(join(tonOrdner, tonName(k.stuecke[nr].text, "stimme-a")), ton(2, 8000));
  writeFileSync(join(klangOrdner, "topf.wav"), ton(6, 4000));
  const ziel = join(ordner, "karte");
  const e = schreibeKarte({ staffel: st, folgen: fs, ziel, kennungen: { [ERZAEHLER]: "stimme-a" }, tonOrdner, klangOrdner });
  assert.equal(e.gemischt, 1);
  const w = readFileSync(join(ziel, "KUNIBERT", "T", dateiName(nr)));
  assert.ok(passtZumGeraet(w));
  const wert = (sek) => w.readInt16LE(44 + 2 * Math.round(sek * ZIEL_RATE));
  assert.equal(wert(0.2), 4000, "am Anfang nur der Klang, voll");
  assert.ok(Math.abs(wert(2) - (8000 + 4000 * 10 ** (-12 / 20))) < 3, "unter der Stimme 12 dB leiser");
  // Der Klang (6 s) ist länger als Vorlauf und Stimme (1,2 + 2 s): Er wird ausgeblendet, das Stück endet bald danach.
  const sek = (w.length - 44) / 2 / ZIEL_RATE;
  assert.ok(Math.abs(sek - (1.2 + 2 + 0.8)) < 0.01, `Länge ${sek}`);
  assert.ok(Math.abs(w.readInt16LE(w.length - 2)) < 50, "leise am Ende");
  const inhalt = JSON.parse(readFileSync(join(ziel, "inhalt.json"), "utf8"));
  assert.equal(inhalt.stuecke[nr].gemischt, true);
});

test("KI-Hinweis: Textdatei auf der Karte, Wortlaut kurz und ohne Ich-Form (Versprechen Satz 4 und 8)", () => {
  const ziel = mkdtempSync(join(tmpdir(), "kb-ki-hinweis-"));
  schreibeKarte({ staffel, folgen, ziel, nurDaten: true });
  const datei = join(ziel, "KUNIBERT", "KI-HINWEIS.TXT");
  assert.ok(existsSync(datei));
  assert.equal(readFileSync(datei, "utf8"), KI_HINWEIS_DATEI);
  const woerter = (t) => t.split(/\s+/).filter(Boolean).length;
  assert.ok(woerter(KI_HINWEIS_TAG_1) <= 35, "Tag 1: höchstens 35 Wörter");
  assert.ok(woerter(KI_HINWEIS_JEDER_TAG) <= 16, "jeder Tag: höchstens 16 Wörter");
  for (const t of [KI_HINWEIS_TAG_1, KI_HINWEIS_JEDER_TAG]) {
    assert.doesNotMatch(t, /\b(ich|mich|mir|mein\w*)\b|!/i, "keine Ich-Form, kein Ausrufezeichen");
    assert.doesNotMatch(t, /\d/, "keine Ziffern");
    assert.match(t, /Computer/);
  }
  // Nur Wahres: kein Klon des Betreibers, keine Behauptung, ein Mensch habe jede Folge gehört.
  for (const t of [KI_HINWEIS_TAG_1, KI_HINWEIS_JEDER_TAG, KI_HINWEIS_DATEI]) assert.doesNotMatch(t, /Manuel|Klon|freigegeben|Mensch hat/i);
});

// Mehrere Staffeln (N1205-1300-a, Teil 3): --staffel <n> wählt nur, welche Staffel auf die Karte kommt. Das Format
// bleibt; Wissen aus der Staffel davor kann die Karte nicht tragen. Fragt eine Folge danach, baut karte.mjs nichts.
test("Karte --staffel: wählt die Staffel; Entwürfe nur mit --mit-entwuerfen; ohne Startwissen im Format keine Karte", async (t) => {
  const { startwissenFehlt } = await import("./karte.mjs");
  const zwei = await import("./test-staffeln.mjs");
  assert.deepEqual(startwissenFehlt(zwei.staffel2, zwei.folgen2, ["mut", "pferd"]), ["mut", "pferd"]);
  assert.deepEqual(startwissenFehlt(zwei.staffel2, zwei.folgen2.slice(1), ["mut", "pferd"]), ["pferd"]);
  assert.deepEqual(startwissenFehlt(zwei.staffel2, zwei.folgen2, []), []);
  assert.deepEqual(startwissenFehlt({ dabei: [{ wenn: { alle: ["pferd"] }, text: "Ein Sattel." }] }, [], ["pferd"]), ["pferd"], "auch ein Ding in staffel.dabei");
  // Nur die Wörter der Bedingung zählen, nicht ihre Form (alle, eins, nicht …).
  assert.deepEqual(startwissenFehlt({ dabei: [{ wenn: { nicht: { alle: ["sattel"] } }, text: "Kein Sattel." }] }, [], ["alle", "nicht"]), []);
  assert.deepEqual(startwissenFehlt(staffel, folgen, []), [], "Staffel 1: nichts aus einer Staffel davor");
  const wurzel = zwei.legeAn(mkdtempSync(join(tmpdir(), "karte-staffeln-")));
  t.after(() => rmSync(wurzel, { recursive: true, force: true }));
  const baue = (...args) => spawnSync(process.execPath, [join(HIER, "karte.mjs"), "--wurzel", wurzel, "--nur-daten", ...args], { encoding: "utf8" });
  const eins = baue("--staffel", "1", "--ziel", join(wurzel, "k1"));
  assert.equal(eins.status, 0, eins.stderr);
  assert.match(eins.stdout, /Staffel 1, 1 Folgen/);
  assert.deepEqual(JSON.parse(readFileSync(join(wurzel, "k1", "inhalt.json"), "utf8")).folgen.map((f) => f.id), zwei.staffel1.folgen);
  // Staffel 2 hat nur Entwürfe: ohne --mit-entwuerfen keine Karte.
  const entwurf = baue("--staffel", "2", "--ziel", join(wurzel, "k2"));
  assert.equal(entwurf.status, 1);
  assert.match(entwurf.stderr, /Keine Folge ist freigegeben/);
  assert.ok(!existsSync(join(wurzel, "k2", "KUNIBERT", "STAFFEL.KB")));
  // Mit Entwürfen: Die Folgen fragen nach pferd und mut aus Staffel 1, das kann das Format nicht.
  const davor = baue("--staffel", "2", "--mit-entwuerfen", "--ziel", join(wurzel, "k3"));
  assert.equal(davor.status, 1);
  assert.match(davor.stderr, /Staffel 2 fragt nach Wissen aus der Staffel davor \(mut, pferd\)\. Das kann die Karte noch nicht \(Format 10\)/);
  assert.ok(!existsSync(join(wurzel, "k3", "KUNIBERT", "STAFFEL.KB")));
  // --staffel=2 (mit Gleichheitszeichen) wählt Staffel 2 wie --staffel 2.
  assert.match(baue("--staffel=2", "--ziel", join(wurzel, "k6")).stderr, /Keine Folge ist freigegeben/);
  // Ohne --staffel: Staffel 1, auch wenn Staffel 2 schon Folgen hat (seit 18.12.2026). Sonst bräche die Karte ab,
  // sobald Tag 1 der nächsten Staffel als Entwurf dasteht, und mit ihr der Prüfstand und die Firmware-Tests der CI.
  for (const [n, extra] of [["k4", []], ["k5", ["--mit-entwuerfen"]]]) {
    const ohne = baue(...extra, "--ziel", join(wurzel, n));
    assert.equal(ohne.status, 0, ohne.stderr);
    assert.match(ohne.stdout, /Staffel 1, 1 Folgen/);
    assert.deepEqual(JSON.parse(readFileSync(join(wurzel, n, "inhalt.json"), "utf8")).folgen.map((f) => f.id), zwei.staffel1.folgen);
  }
});
