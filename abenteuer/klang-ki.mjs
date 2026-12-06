// Erzeugt Geräusche mit ElevenLabs (Soundeffekte) als Versuche für das Tonstudio (Wort des Betreibers, 06.12.2026).
// Aufruf im Repo-Ordner:  npm run abenteuer:klang-ki [-- --nur bruellen] [--liste]
//   --nur <name>   nur dieses Geräusch (zum Beispiel bruellen)
//   --liste        nichts erzeugen, nur zeigen, was fehlt
// Braucht den Schlüssel von ElevenLabs in ELEVENLABS_API_KEY (wie npm run abenteuer:vertonen-ki). Er steht nie im
// Repo und nie in der Konsole.
// Was erzeugt wird, steht in abenteuer/klang-ki.json (Beschreibung auf Englisch, Länge, Zahl der Versuche).
// Die Versuche landen als klang-eigen/<name>/versuch-<n>.wav auf freien Nummern (nie im Repo); eigene Aufnahmen
// bleiben unberührt. Auswählen und fürs Gerät aufbereiten wie bisher im Tonstudio („Geräusche und Musik“):
// npm run abenteuer:aufnehmen. Musik macht der Betreiber selbst; dieses Werkzeug macht nur Geräusche.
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

/** Prüft klang-ki.json: nur Geräusche aus dem Tonstudio, keine Musik, Länge 0,5 bis 30 s, 1 bis 9 Versuche. */
export function pruefeKlangKi(ki, aufgaben = KLANG_AUFGABEN) {
  const fehler = [];
  const art = new Map(aufgaben.map((a) => [a.name, a.art]));
  if (typeof ki?.modell !== "string" || !ki.modell) fehler.push("klang-ki.json: „modell“ fehlt");
  if (!(ki?.einfluss >= 0 && ki.einfluss <= 1)) fehler.push("klang-ki.json: „einfluss“ muss zwischen 0 und 1 liegen");
  for (const [name, k] of Object.entries(ki?.klaenge ?? {})) {
    if (!art.has(name)) fehler.push(`klang-ki.json: „${name}“ gibt es im Tonstudio nicht`);
    else if (art.get(name) !== "geraeusch") fehler.push(`klang-ki.json: „${name}“ ist Musik; die macht der Betreiber selbst`);
    if (!(k.sekunden >= 0.5 && k.sekunden <= 30)) fehler.push(`klang-ki.json: „${name}“: sekunden zwischen 0,5 und 30`);
    if (!(Number.isInteger(k.anzahl) && k.anzahl >= 1 && k.anzahl <= MAX_VERSUCHE)) fehler.push(`klang-ki.json: „${name}“: anzahl 1 bis ${MAX_VERSUCHE}`);
    if (typeof k.text !== "string" || k.text.length < 10) fehler.push(`klang-ki.json: „${name}“: Beschreibung fehlt`);
  }
  return fehler;
}

/** Die Schnittstelle für Soundeffekte: liefert rohe Abtastwerte (16 Bit, mono, ZIEL_RATE) und die Kosten laut Antwort. */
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
        const { pcm, kosten } = await erzeuge({ text: k.text, sekunden: k.sekunden });
        if (pcm.length < 2) throw new Error("leer");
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
  if (nur && !ki.klaenge[nur]) { console.error(`„${nur}“ steht nicht in abenteuer/klang-ki.json. Da stehen: ${Object.keys(ki.klaenge).join(", ")}`); process.exit(1); }
  const klaenge = nur ? { [nur]: ki.klaenge[nur] } : ki.klaenge;
  const nurZaehlen = args.includes("--liste");
  const schluessel = process.env.ELEVENLABS_API_KEY?.trim();
  if (!schluessel && !nurZaehlen) {
    console.error("ELEVENLABS_API_KEY fehlt. In PowerShell einmalig: setx ELEVENLABS_API_KEY \"<Schlüssel>\" und ein neues Fenster öffnen. Nichts erzeugt.");
    process.exit(1);
  }
  const e = await erzeugeKlaenge({
    klaenge, nurZaehlen,
    erzeuge: soundeffekt({ schluessel, modell: ki.modell, einfluss: ki.einfluss }),
    melde: (z) => process.stdout.write(`\r${z}   `),
  });
  if (nurZaehlen) console.log(`Fehlen: ${e.fehlen} Versuche, zusammen ${e.sekunden} s Geräusch.`);
  else {
    const gruende = Object.entries(e.gruende).map(([g, z]) => `${g} (${z}×)`).join(", ");
    console.log(`\rNeue Versuche: ${e.erzeugt}${e.fehler ? ` · ${e.fehler} mit Fehler: ${gruende}` : ""}${e.abgebrochen ? " · abgebrochen" : ""} · Kosten laut ElevenLabs: ${e.kosten} Credits. Anhören und auswählen: npm run abenteuer:aufnehmen (Geräusche und Musik)`);
    const status = e.abbruchStatus ?? Number(Object.keys(e.gruende).find((g) => g.startsWith("Status "))?.slice(7));
    const hilfe = fehlerHilfe(status);
    if (hilfe) console.log(hilfe);
  }
  process.exit(e.fehler ? 1 : 0);
}
