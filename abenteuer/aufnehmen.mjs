#!/usr/bin/env node
// Die Folgen selbst einsprechen: eine Seite im Browser zeigt Satz für Satz, wer spricht und in welchem Absatz,
// nimmt auf, schneidet Stille ab und legt die Datei so ab, dass Karte und Abspieler sie finden (docs/Stimme.md).
// Aufruf im Repo-Ordner:  npm run abenteuer:aufnehmen [-- --tag 1] [--port 8765]
// Dann die angezeigte Adresse im Browser öffnen (nur auf diesem Rechner erreichbar) und das Mikrofon erlauben.
// Die Aufnahmen liegen in abenteuer/ton-eigen/ (nie im Repo). Anhören: node abenteuer/spielen.mjs --ton --eigene-stimme
// Auf die Karte: npm run abenteuer:karte -- --eigene-stimme (eigene Aufnahme vor künstlicher Stimme).
// Jede Aufnahme wird beim Speichern auf denselben Sprachpegel gebracht. Ältere: npm run abenteuer:aufnehmen -- --angleichen
// Die Konsole zeigt nur Zahlen, keine Texte.
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { alleFolgen, ladeFolge, ladeStaffel, pruefeStaffel, teile, ERZAEHLER } from "./folge.mjs";
import { tonName, FESTE_SAETZE, ladeStimmen } from "./ton.mjs";
import { passtZumGeraet } from "./karte.mjs";

const HIER = dirname(fileURLToPath(import.meta.url));
export const EIGEN_ORDNER = join(HIER, "ton-eigen");
/** Kennung der eigenen Stimme im Dateinamen (wie die Kennung einer künstlichen Stimme, tonName in ton.mjs). */
export const EIGENE_KENNUNG = "eigene-stimme";
/** Größer wird keine Aufnahme angenommen (ein Satz hat wenige Sekunden; 10 MB sind über drei Minuten). */
export const MAX_BYTES = 10 * 1024 * 1024;

export const eigeneDatei = (text, ordner = EIGEN_ORDNER) => join(ordner, tonName(text, EIGENE_KENNUNG));

/** Zielpegel der Sprache (dB unter Vollaussteuerung) und höchste Spitze nach dem Angleichen. */
export const ZIEL_SPRACHE_DB = -18;
export const MAX_SPITZE = 0.89; // rund -1 dB

/**
 * Wie laut die Sprache in einer Tondatei der Karte ist: der Pegel, den die lautesten 10 % der 30-ms-Abschnitte
 * erreichen (Pausen zählen so nicht mit), in dB. Dazu die Spitze (0 bis 1).
 */
export function sprachPegel(wav) {
  const rate = wav.readUInt32LE(24);
  const n = Math.floor((wav.length - 44) / 2);
  const fenster = Math.max(1, Math.round(rate * 0.03));
  const werte = [];
  let spitze = 0;
  for (let i = 0; i + fenster <= n; i += fenster) {
    let s = 0;
    for (let j = i; j < i + fenster; j++) { const x = wav.readInt16LE(44 + 2 * j) / 32768; s += x * x; spitze = Math.max(spitze, Math.abs(x)); }
    werte.push(Math.sqrt(s / fenster));
  }
  werte.sort((a, b) => a - b);
  const laut = werte.length ? werte[Math.floor(werte.length * 0.9)] : 0;
  return { db: 20 * Math.log10(Math.max(laut, 1e-6)), spitze };
}

/**
 * Gleicht eine Aufnahme an: Die Sprache bekommt denselben Pegel wie alle anderen Sätze (ZIEL_SPRACHE_DB), damit kurze
 * Rufe und lange Erzählsätze gleich laut klingen. Die Spitze bleibt unter MAX_SPITZE; dann bleibt sie lieber etwas leiser.
 * Gibt eine neue WAV-Datei zurück (gleicher Kopf). Zweimal angeglichen ist wie einmal.
 */
export function angleichen(wav) {
  const { db, spitze } = sprachPegel(wav);
  if (spitze === 0) return Buffer.from(wav);
  const faktor = Math.min(10 ** ((ZIEL_SPRACHE_DB - db) / 20), MAX_SPITZE / spitze);
  const aus = Buffer.from(wav);
  for (let o = 44; o + 1 < aus.length; o += 2) aus.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(aus.readInt16LE(o) * faktor))), o);
  return aus;
}

/**
 * Alles, was gesprochen wird, in der Reihenfolge der Geschichte, jedes Stück einmal:
 * [{ nr, tag, stimme, text, absatz, art }]. "absatz" ist der ganze Absatz, damit man weiß, wie der Satz klingen soll.
 * Ein Text, den mehrere Figuren sagen, ist eine Datei (wie bei der künstlichen Stimme).
 */
export function aufnahmeListe(staffel, folgen, { tag } = {}) {
  const aus = [];
  const gesehen = new Set();
  const nimm = (eintrag) => {
    if (gesehen.has(eintrag.text)) return;
    gesehen.add(eintrag.text);
    aus.push({ nr: aus.length, ...eintrag });
  };
  const nachId = new Map(folgen.map((f) => [f.id, f]));
  staffel.folgen.forEach((id, i) => {
    const f = nachId.get(id);
    if (!f || (tag && tag !== i + 1)) return;
    for (const k of Object.values(f.knoten)) {
      const absatz = (a, art) => { const ganz = typeof a === "string" ? a : a.text; for (const t of teile(a)) nimm({ tag: i + 1, stimme: t.stimme, text: t.text, absatz: ganz, art }); };
      for (const a of k.text) absatz(a, "Text");
      if (k.wahl) {
        nimm({ tag: i + 1, stimme: ERZAEHLER, text: k.frage, absatz: k.frage, art: "Frage" });
        for (const w of Object.values(k.wahl)) nimm({ tag: i + 1, stimme: ERZAEHLER, text: w.sagt, absatz: `${k.frage} … ${w.sagt}`, art: "Ansage einer Taste" });
      }
      if (k.takt) {
        nimm({ tag: i + 1, stimme: ERZAEHLER, text: k.takt.frage, absatz: k.takt.frage, art: "Takt" });
        absatz(k.takt.vorher, "Takt");
        absatz(k.takt.fenster, "Takt");
      }
    }
  });
  if (!tag) {
    for (const s of FESTE_SAETZE) nimm({ tag: 0, stimme: ERZAEHLER, text: s, absatz: s, art: "fester Satz" });
    for (const d of staffel.dabei ?? []) nimm({ tag: 0, stimme: ERZAEHLER, text: d.text, absatz: d.text, art: "Was Kunibert dabeihat" });
  }
  return aus;
}

/** Der Server der Aufnahme-Seite. Nur 127.0.0.1. Rückgabe: der http-Server (noch nicht gestartet). */
export function aufnahmeServer({ liste, figuren = {}, stimmen = {}, ordner = EIGEN_ORDNER, seite = readFileSync(join(HIER, "aufnehmen.html"), "utf8") }) {
  mkdirSync(ordner, { recursive: true });
  const antwort = (res, status, typ, inhalt) => { res.writeHead(status, { "content-type": typ, "cache-control": "no-store" }); res.end(inhalt); };
  return createServer((req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    const m = /^\/ton\/(\d+)$/.exec(url.pathname);
    const eintrag = m ? liste[Number(m[1])] : undefined;
    if (req.method === "GET" && url.pathname === "/") return antwort(res, 200, "text/html; charset=utf-8", seite);
    if (req.method === "GET" && url.pathname === "/liste") {
      return antwort(res, 200, "application/json", JSON.stringify({ figuren, stimmen, liste: liste.map((e) => ({ ...e, da: existsSync(eigeneDatei(e.text, ordner)) })) }));
    }
    if (m && !eintrag) return antwort(res, 404, "text/plain", "gibt es nicht");
    if (req.method === "GET" && eintrag) {
      const datei = eigeneDatei(eintrag.text, ordner);
      return existsSync(datei) ? antwort(res, 200, "audio/wav", readFileSync(datei)) : antwort(res, 404, "text/plain", "noch nicht aufgenommen");
    }
    if (req.method === "POST" && eintrag) {
      const stuecke = [];
      let groesse = 0;
      req.on("data", (s) => { groesse += s.length; if (groesse <= MAX_BYTES) stuecke.push(s); });
      req.on("end", () => {
        if (groesse > MAX_BYTES) return antwort(res, 413, "text/plain", "zu groß");
        const roh = Buffer.concat(stuecke);
        if (!passtZumGeraet(roh)) return antwort(res, 400, "text/plain", "keine WAV-Datei, wie das Gerät sie spielt (mono, 16 Bit, 24 000 Hz)");
        const wav = angleichen(roh);
        const datei = eigeneDatei(eintrag.text, ordner);
        writeFileSync(`${datei}.teil`, wav); // erst ganz schreiben, dann umbenennen: keine halbe Datei
        renameSync(`${datei}.teil`, datei);
        return antwort(res, 200, "application/json", JSON.stringify({ ok: true }));
      });
      return undefined;
    }
    return antwort(res, 405, "text/plain", "nicht erlaubt");
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const wert = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
  const staffel = ladeStaffel();
  const folgen = alleFolgen().map(ladeFolge);
  const fehler = pruefeStaffel(staffel, folgen);
  if (fehler.length) { console.error(fehler.join("\n")); process.exit(1); }
  if (args.includes("--angleichen")) {
    // Ältere Aufnahmen (vor dem 30.11.2026, 16:40) auf denselben Sprachpegel bringen.
    const dateien = existsSync(EIGEN_ORDNER) ? readdirSync(EIGEN_ORDNER).filter((n) => n.endsWith(".wav")) : [];
    for (const n of dateien) {
      const datei = join(EIGEN_ORDNER, n);
      writeFileSync(`${datei}.teil`, angleichen(readFileSync(datei)));
      renameSync(`${datei}.teil`, datei);
    }
    console.log(`Angeglichen: ${dateien.length} Aufnahmen.`);
    process.exit(0);
  }
  const tag = Number(wert("--tag")) || undefined;
  const liste = aufnahmeListe(staffel, folgen, { tag });
  const port = Number(wert("--port")) || 8765;
  const server = aufnahmeServer({ liste, figuren: staffel.figuren ?? {}, stimmen: ladeStimmen() });
  server.listen(port, "127.0.0.1", () => {
    const da = liste.filter((e) => existsSync(eigeneDatei(e.text))).length;
    console.log(`Aufnahme: ${liste.length} Sätze${tag ? ` (Tag ${tag})` : ""}, davon ${da} schon aufgenommen.`);
    console.log(`Im Browser öffnen: http://127.0.0.1:${port}/  (Beenden: Strg+C)`);
  });
}
