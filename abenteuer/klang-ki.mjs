// Erzeugt Geräusche (Soundeffekte) und Musik (Eleven Music) mit ElevenLabs als Versuche für das Tonstudio
// (Wort des Betreibers, 06.12.2026: Geräusche 20:57, Musik 21:32 „musik mach ich nicht selbst“).
// Aufruf im Repo-Ordner:  npm run abenteuer:klang-ki [-- --nur bruellen] [--liste]
//   --nur <name>   nur dieses Geräusch oder Stück (zum Beispiel bruellen oder morgenlied)
//   --liste        nichts erzeugen, nur zeigen, was fehlt
// Braucht den Schlüssel von ElevenLabs in ELEVENLABS_API_KEY (wie npm run abenteuer:vertonen-ki). Er steht nie im
// Repo und nie in der Konsole.
// Was erzeugt wird, steht in abenteuer/klang-ki.json (Beschreibung auf Englisch, Länge, Zahl der Versuche):
// „klaenge“ für Geräusche, „musik.stuecke“ für Musik (nur Instrumente, ohne Gesang).
// Die Versuche landen als klang-eigen/<name>/versuch-<n>.wav auf freien Nummern (nie im Repo); eigene Aufnahmen
// bleiben unberührt. Auswählen und fürs Gerät aufbereiten wie bisher im Tonstudio („Geräusche und Musik“):
// npm run abenteuer:aufnehmen.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { KLANG_AUFGABEN, KLANG_EIGEN_ORDNER, versuchDatei } from "./aufnehmen.mjs";
import { ZIEL_RATE } from "./ton.mjs";
import { alsWav, API, DienstFehler } from "./vertonen-ki.mjs";

/** Bei diesen Antworten hilft kein weiterer Versuch: Schlüssel falsch oder ohne Recht für Soundeffekte, Guthaben leer. */
export const ABBRECHEN_BEI = new Set([401, 402, 403]);

/** Kurzer Grund eines Fehlers für die Konsole: nur Status oder Art, nie Fließtext des Dienstes. */
export const fehlerGrund = (e) => (e instanceof DienstFehler ? `Status ${e.status}` : e?.message === "leer" ? "leere Antwort" : "keine Verbindung");

/** Was der Betreiber bei einem Status tun kann. */
export function fehlerHilfe(status) {
  if (status === 401 || status === 403) return "Der Schlüssel darf wohl keine Soundeffekte. Auf elevenlabs.io unter Developers, API Keys beim Schlüssel „Sound Effects“ erlauben (oder einen neuen Schlüssel mit diesem Recht anlegen und mit setx setzen), dann denselben Befehl noch einmal.";
  if (status === 402) return "Das Guthaben reicht nicht.";
  if (status === 400 || status === 422) return "ElevenLabs lehnt die Anfrage ab (Modell, Länge oder Format). Claude im Chat Bescheid geben.";
  if (status === 429) return "Zu viele Anfragen auf einmal. Später denselben Befehl noch einmal.";
  return "";
}

const HIER = dirname(fileURLToPath(import.meta.url));
export const KLANG_KI_DATEI = join(HIER, "klang-ki.json");
/** So viele Versuche hat ein Geräusch höchstens (versuch-1 bis versuch-9, wie im Tonstudio). */
export const MAX_VERSUCHE = 9;

export const ladeKlangKi = (datei = KLANG_KI_DATEI) => JSON.parse(readFileSync(datei, "utf8"));

/** Prüft eine Liste aus klang-ki.json: Namen aus dem Tonstudio mit der richtigen Art, Länge, 1 bis 9 Versuche. */
function pruefeListe(liste, { art, soll, minSek, maxSek, ort }, fehler) {
  for (const [name, k] of Object.entries(liste ?? {})) {
    if (!art.has(name)) fehler.push(`klang-ki.json: „${name}“ gibt es im Tonstudio nicht`);
    else if (art.get(name) !== soll) fehler.push(`klang-ki.json: „${name}“ ist ${art.get(name) === "musik" ? "Musik und gehört unter „musik“" : "ein Geräusch und gehört unter „klaenge“"}`);
    if (!(k.sekunden >= minSek && k.sekunden <= maxSek)) fehler.push(`klang-ki.json: „${name}“ (${ort}): sekunden zwischen ${String(minSek).replace(".", ",")} und ${maxSek}`);
    if (!(Number.isInteger(k.anzahl) && k.anzahl >= 1 && k.anzahl <= MAX_VERSUCHE)) fehler.push(`klang-ki.json: „${name}“: anzahl 1 bis ${MAX_VERSUCHE}`);
    if (typeof k.text !== "string" || k.text.length < 10) fehler.push(`klang-ki.json: „${name}“: Beschreibung fehlt`);
  }
}

/** Prüft klang-ki.json: Geräusche unter „klaenge“ (0,5 bis 30 s), Musik unter „musik.stuecke“ (3 bis 30 s). */
export function pruefeKlangKi(ki, aufgaben = KLANG_AUFGABEN) {
  const fehler = [];
  const art = new Map(aufgaben.map((a) => [a.name, a.art]));
  if (typeof ki?.modell !== "string" || !ki.modell) fehler.push("klang-ki.json: „modell“ fehlt");
  if (!(ki?.einfluss >= 0 && ki.einfluss <= 1)) fehler.push("klang-ki.json: „einfluss“ muss zwischen 0 und 1 liegen");
  pruefeListe(ki?.klaenge, { art, soll: "geraeusch", minSek: 0.5, maxSek: 30, ort: "Geräusch" }, fehler);
  if (ki?.musik) {
    if (typeof ki.musik.modell !== "string" || !ki.musik.modell) fehler.push("klang-ki.json: „musik.modell“ fehlt");
    pruefeListe(ki.musik.stuecke, { art, soll: "musik", minSek: 3, maxSek: 30, ort: "Musik" }, fehler);
  }
  return fehler;
}

/**
 * Die Schnittstelle für Musik (Eleven Music): nur Instrumente, Länge in Millisekunden. Liefert rohe Abtastwerte
 * (16 Bit, ZIEL_RATE; Stereo macht zuMono zu Mono) und die Kosten laut Antwort (falls der Dienst sie nennt).
 */
export function musikstueck({ schluessel, modell, holen = fetch }) {
  return async ({ text, sekunden }) => {
    const url = new URL("/v1/music", API);
    url.searchParams.set("output_format", `pcm_${ZIEL_RATE}`);
    const antwort = await holen(url, {
      method: "POST",
      headers: { "xi-api-key": schluessel, "content-type": "application/json" },
      body: JSON.stringify({ prompt: text, music_length_ms: Math.round(sekunden * 1000), model_id: modell, force_instrumental: true }),
    });
    if (!antwort.ok) throw new DienstFehler(antwort.status);
    const kosten = Number(antwort.headers?.get?.("character-cost"));
    return { pcm: Buffer.from(await antwort.arrayBuffer()), kosten: Number.isFinite(kosten) ? kosten : 0 };
  };
}

/**
 * ElevenLabs liefert Soundeffekte und Musik mit pcm_24000 in Stereo (links, rechts im Wechsel), anders als die Sprache
 * (gemessen am 07.12.2026: alle 47 Versuche genau doppelt so lang wie bestellt). Mono hieße: doppelt so lang, eine Oktave
 * zu tief. Liegt die Länge näher am Doppelten der bestellten Sekunden, wird hier auf Mono gemittelt; sonst bleibt alles.
 */
export function zuMono(pcm, sekunden) {
  const werte = Math.floor(pcm.length / 2);
  const soll = sekunden * ZIEL_RATE;
  if (Math.abs(werte - 2 * soll) >= Math.abs(werte - soll)) return pcm.subarray(0, werte * 2);
  const paare = Math.floor(werte / 2), mono = Buffer.alloc(paare * 2);
  for (let i = 0; i < paare; i++) mono.writeInt16LE(Math.trunc((pcm.readInt16LE(4 * i) + pcm.readInt16LE(4 * i + 2)) / 2), 2 * i);
  return mono;
}

/** Die Schnittstelle für Soundeffekte: liefert rohe Abtastwerte (16 Bit, ZIEL_RATE; Stereo macht zuMono zu Mono) und die Kosten laut Antwort. */
export function soundeffekt({ schluessel, modell, einfluss, holen = fetch }) {
  return async ({ text, sekunden }) => {
    const url = new URL("/v1/sound-generation", API);
    url.searchParams.set("output_format", `pcm_${ZIEL_RATE}`);
    const antwort = await holen(url, {
      method: "POST",
      headers: { "xi-api-key": schluessel, "content-type": "application/json" },
      body: JSON.stringify({ text, duration_seconds: sekunden, prompt_influence: einfluss, model_id: modell }),
    });
    if (!antwort.ok) throw new DienstFehler(antwort.status);
    const kosten = Number(antwort.headers?.get?.("character-cost"));
    return { pcm: Buffer.from(await antwort.arrayBuffer()), kosten: Number.isFinite(kosten) ? kosten : 0 };
  };
}

/** Freie Nummern für Versuche eines Geräuschs (vorhandene Dateien bleiben). */
export function freieNummern(name, anzahl, ordner = KLANG_EIGEN_ORDNER) {
  const frei = [];
  for (let n = 1; n <= MAX_VERSUCHE && frei.length < anzahl; n++) if (!existsSync(versuchDatei(name, n, ordner))) frei.push(n);
  return frei;
}

/**
 * Erzeugt für jedes Geräusch in "klaenge" so viele Versuche, wie noch fehlen ("anzahl" minus vorhandene Versuche).
 * Rückgabe: { erzeugt, fehler, kosten, sekunden, fehlen, gruende, abgebrochen }. Ein Fehler hält die anderen nicht auf,
 * außer der Schlüssel taugt nicht oder das Guthaben ist leer (ABBRECHEN_BEI): Dann hört der Lauf gleich auf.
 */
export async function erzeugeKlaenge({ klaenge, erzeuge, ordner = KLANG_EIGEN_ORDNER, nurZaehlen = false, melde = () => undefined }) {
  const ergebnis = { erzeugt: 0, fehler: 0, kosten: 0, sekunden: 0, fehlen: 0, gruende: {}, abgebrochen: false };
  for (const [name, k] of Object.entries(klaenge)) {
    if (ergebnis.abgebrochen) break;
    const da = MAX_VERSUCHE - freieNummern(name, MAX_VERSUCHE, ordner).length;
    const nummern = freieNummern(name, Math.max(0, k.anzahl - da), ordner);
    ergebnis.fehlen += nummern.length;
    ergebnis.sekunden += nummern.length * k.sekunden;
    if (nurZaehlen) continue;
    for (const n of nummern) {
      try {
        const antwort = await erzeuge({ text: k.text, sekunden: k.sekunden });
        const kosten = antwort.kosten;
        if (antwort.pcm.length < 2) throw new Error("leer");
        const pcm = zuMono(antwort.pcm, k.sekunden);
        const datei = versuchDatei(name, n, ordner);
        mkdirSync(dirname(datei), { recursive: true });
        writeFileSync(`${datei}.teil`, alsWav(pcm.subarray(0, pcm.length - (pcm.length % 2))));
        renameSync(`${datei}.teil`, datei);
        ergebnis.erzeugt++;
        ergebnis.kosten += kosten;
      } catch (e) {
        ergebnis.fehler++;
        const grund = fehlerGrund(e);
        ergebnis.gruende[grund] = (ergebnis.gruende[grund] ?? 0) + 1;
        if (e instanceof DienstFehler && ABBRECHEN_BEI.has(e.status)) { ergebnis.abgebrochen = true; ergebnis.abbruchStatus = e.status; break; }
      }
      melde(`${name} ${n}`);
    }
  }
  return ergebnis;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const wert = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
  const ki = ladeKlangKi();
  const falsch = pruefeKlangKi(ki);
  if (falsch.length) { console.error(`${falsch.join("\n")}\nNichts erzeugt.`); process.exit(1); }
  const nur = wert("--nur");
  const stuecke = ki.musik?.stuecke ?? {};
  const alle = { ...ki.klaenge, ...stuecke };
  if (nur && !alle[nur]) { console.error(`„${nur}“ steht nicht in abenteuer/klang-ki.json. Da stehen: ${Object.keys(alle).join(", ")}`); process.exit(1); }
  const nurDas = (liste) => (nur ? (liste[nur] ? { [nur]: liste[nur] } : {}) : liste);
  const nurZaehlen = args.includes("--liste");
  const schluessel = process.env.ELEVENLABS_API_KEY?.trim();
  if (!schluessel && !nurZaehlen) {
    console.error("ELEVENLABS_API_KEY fehlt. In PowerShell einmalig: setx ELEVENLABS_API_KEY \"<Schlüssel>\" und ein neues Fenster öffnen. Nichts erzeugt.");
    process.exit(1);
  }
  const melde = (z) => process.stdout.write(`\r${z}   `);
  const g = await erzeugeKlaenge({ klaenge: nurDas(ki.klaenge), nurZaehlen, melde, erzeuge: soundeffekt({ schluessel, modell: ki.modell, einfluss: ki.einfluss }) });
  const m = g.abgebrochen
    ? { erzeugt: 0, fehler: 0, kosten: 0, sekunden: 0, fehlen: 0, gruende: {}, abgebrochen: false }
    : await erzeugeKlaenge({ klaenge: nurDas(stuecke), nurZaehlen, melde, erzeuge: musikstueck({ schluessel, modell: ki.musik?.modell }) });
  const e = { erzeugt: g.erzeugt + m.erzeugt, fehler: g.fehler + m.fehler, kosten: g.kosten + m.kosten, sekunden: g.sekunden + m.sekunden, fehlen: g.fehlen + m.fehlen, abgebrochen: g.abgebrochen || m.abgebrochen, abbruchStatus: g.abbruchStatus ?? m.abbruchStatus, gruende: { ...g.gruende } };
  for (const [k, z] of Object.entries(m.gruende)) e.gruende[k] = (e.gruende[k] ?? 0) + z;
  if (nurZaehlen) console.log(`Fehlen: ${e.fehlen} Versuche, zusammen ${g.sekunden} s Geräusch und ${m.sekunden} s Musik.`);
  else {
    const gruende = Object.entries(e.gruende).map(([g, z]) => `${g} (${z}×)`).join(", ");
    console.log(`\rNeue Versuche: ${e.erzeugt}${e.fehler ? ` · ${e.fehler} mit Fehler: ${gruende}` : ""}${e.abgebrochen ? " · abgebrochen" : ""} · Kosten laut ElevenLabs: ${e.kosten ? `${e.kosten} Credits` : "nicht genannt"}. Anhören und auswählen: npm run abenteuer:aufnehmen (Geräusche und Musik)`);
    const status = e.abbruchStatus ?? Number(Object.keys(e.gruende).find((g) => g.startsWith("Status "))?.slice(7));
    const hilfe = fehlerHilfe(status);
    if (hilfe) console.log(hilfe);
  }
  process.exit(e.fehler ? 1 : 0);
}
