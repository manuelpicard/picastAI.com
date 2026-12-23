// Erzeugt Geräusche (Soundeffekte) und Musik (Eleven Music) mit ElevenLabs als Versuche für das Tonstudio
// (Wort des Betreibers, 06.12.2026: Geräusche 20:57, Musik 21:32 „musik mach ich nicht selbst“).
// Aufruf im Repo-Ordner, am sichersten ohne npm (npm verschluckt Schalter, wenn das „--“ davor fehlt):
//   node abenteuer/klang-ki.mjs --nur bruellen
//   --nur <name>   nur dieses Geräusch oder Stück (zum Beispiel bruellen oder morgenlied), aus jeder Staffel
//   --alle         alles, was der Staffel fehlt (kostet rund 40 Credits je Sekunde)
//   --staffel <n>  welche Staffel; ohne Angabe Staffel 1 (seit 23.12.2026: sonst kaufte --alle auch schon Staffel 3)
//   --liste        nichts erzeugen, nur zeigen, was fehlt (auch ohne jeden Schalter)
// Braucht den Schlüssel von ElevenLabs in ELEVENLABS_API_KEY (wie npm run abenteuer:vertonen-ki). Er steht nie im
// Repo und nie in der Konsole.
// Was erzeugt wird, steht in abenteuer/klang-ki.json (Beschreibung auf Englisch, Länge, Zahl der Versuche):
// „klaenge“ für Geräusche, „musik.stuecke“ für Musik (nur Instrumente, ohne Gesang).
// Die Versuche landen als klang-eigen/<name>/versuch-<n>.wav auf freien Nummern (nie im Repo); eigene Aufnahmen
// bleiben unberührt. Auswählen und fürs Gerät aufbereiten wie bisher im Tonstudio („Geräusche und Musik“):
// npm run abenteuer:aufnehmen.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { KLANG_AUFGABEN, KLANG_EIGEN_ORDNER, ohneBeschreibung, ohneBeschreibungText, versuchDatei } from "./aufnehmen.mjs";
import { ladeStaffel, staffeln, staffelOrte } from "./folge.mjs";
import { ZIEL_RATE } from "./ton.mjs";
import { ganzeZahl, leseSchalter, SchalterFehler } from "./schalter.mjs";
import { ABBRECHEN_BEI, alsWav, AntwortFehler, API, DateiFehler, DienstFehler, fehlerGrund, FEHLER_HINTEREINANDER, pruefeSchreibbar, schreibeGanz } from "./vertonen-ki.mjs";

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
 * außer der Schlüssel taugt nicht, das Guthaben ist leer (ABBRECHEN_BEI) oder die Datei lässt sich nicht speichern: Dann hört der Lauf gleich auf, ebenso nach
 * FEHLER_HINTEREINANDER Fehlern hintereinander.
 */
export async function erzeugeKlaenge({ klaenge, erzeuge, ordner = KLANG_EIGEN_ORDNER, nurZaehlen = false, melde = () => undefined }) {
  const ergebnis = { erzeugt: 0, fehler: 0, kosten: 0, sekunden: 0, fehlen: 0, gruende: {}, abgebrochen: false };
  let hintereinander = 0;
  for (const [name, k] of Object.entries(klaenge)) {
    if (ergebnis.abgebrochen) break;
    const da = MAX_VERSUCHE - freieNummern(name, MAX_VERSUCHE, ordner).length;
    const nummern = freieNummern(name, Math.max(0, k.anzahl - da), ordner);
    ergebnis.fehlen += nummern.length;
    ergebnis.sekunden += nummern.length * k.sekunden;
    if (nurZaehlen) continue;
    for (const n of nummern) {
      try {
        pruefeSchreibbar(dirname(versuchDatei(name, n, ordner))); // erst prüfen, dann kaufen
        const antwort = await erzeuge({ text: k.text, sekunden: k.sekunden });
        ergebnis.kosten += antwort.kosten; // bezahlt ist bezahlt, auch wenn danach etwas schiefgeht
        if (antwort.pcm.length < 2) throw new AntwortFehler("leer");
        const pcm = zuMono(antwort.pcm, k.sekunden);
        const datei = versuchDatei(name, n, ordner);
        schreibeGanz(datei, alsWav(pcm.subarray(0, pcm.length - (pcm.length % 2))));
        ergebnis.erzeugt++;
        hintereinander = 0;
      } catch (e) {
        ergebnis.fehler++;
        const grund = fehlerGrund(e);
        ergebnis.gruende[grund] = (ergebnis.gruende[grund] ?? 0) + 1;
        if (e instanceof DienstFehler && ABBRECHEN_BEI.has(e.status)) { ergebnis.abgebrochen = true; ergebnis.abbruchStatus = e.status; break; }
        if (e instanceof DateiFehler || ++hintereinander >= FEHLER_HINTEREINANDER) { ergebnis.abgebrochen = true; break; }
      }
      melde(`${name} ${n}`);
    }
  }
  return ergebnis;
}

/** Der Befehl. Rückgabe: 0 in Ordnung, 1 nicht. Für Tests lassen sich Umgebung, Netz (holen), Ordner und Ausgabe ersetzen. */
export async function haupt(argv, { umgebung = process.env, holen = fetch, ordner = KLANG_EIGEN_ORDNER, sag = (z) => console.log(z), warne = (z) => console.error(z), melde = (z) => process.stdout.write(`\r${z}   `) } = {}) {
  let sch, nummer, klaengeHier;
  try {
    sch = leseSchalter(argv, { mitWert: ["nur", "staffel"], ohneWert: ["alle", "liste"], umgebung, skript: "abenteuer/klang-ki.mjs" });
    if (sch.werte.nur !== undefined && sch.werte.staffel !== undefined) throw new SchalterFehler("--nur nimmt den Klang aus jeder Staffel: --staffel weglassen.");
    nummer = ganzeZahl(sch.werte.staffel, "staffel") ?? 1;
    if (!staffeln().includes(nummer)) throw new SchalterFehler(`Staffel ${nummer} gibt es nicht. Es gibt: ${staffeln().join(", ")}.`);
    klaengeHier = ladeStaffel(staffelOrte(nummer).staffel).klaenge ?? {};
  } catch (e) { warne(`${e.message}\nNichts erzeugt.`); return 1; }
  const ki = ladeKlangKi();
  const falsch = pruefeKlangKi(ki);
  if (falsch.length) { warne(`${falsch.join("\n")}\nNichts erzeugt.`); return 1; }
  const nur = sch.werte.nur;
  const stuecke = ki.musik?.stuecke ?? {};
  const alle = { ...ki.klaenge, ...stuecke };
  if (nur && !alle[nur]) { warne(`„${nur}“ steht nicht in abenteuer/klang-ki.json. Da stehen: ${Object.keys(alle).join(", ")}`); return 1; }
  const nurDas = (liste) => Object.fromEntries(Object.entries(liste).filter(([name]) => (nur ? name === nur : Object.hasOwn(klaengeHier, name))));
  const nurZaehlen = sch.an.has("liste") || !(nur || sch.an.has("alle"));
  const schluessel = umgebung.ELEVENLABS_API_KEY?.trim();
  if (!schluessel && !nurZaehlen) {
    warne("ELEVENLABS_API_KEY fehlt. In PowerShell einmalig: setx ELEVENLABS_API_KEY \"<Schlüssel>\" und ein neues Fenster öffnen. Nichts erzeugt.");
    return 1;
  }
  // Klänge der Staffel, die noch niemand beschrieben hat: Auch --alle erzeugt sie nicht, darum steht es dabei.
  const offen = nur ? "" : ohneBeschreibungText(ohneBeschreibung([{ staffel: nummer, klaenge: klaengeHier }]));
  const g = await erzeugeKlaenge({ klaenge: nurDas(ki.klaenge), ordner, nurZaehlen, melde, erzeuge: soundeffekt({ schluessel, modell: ki.modell, einfluss: ki.einfluss, holen }) });
  const m = g.abgebrochen
    ? { erzeugt: 0, fehler: 0, kosten: 0, sekunden: 0, fehlen: 0, gruende: {}, abgebrochen: false }
    : await erzeugeKlaenge({ klaenge: nurDas(stuecke), ordner, nurZaehlen, melde, erzeuge: musikstueck({ schluessel, modell: ki.musik?.modell, holen }) });
  const e = { erzeugt: g.erzeugt + m.erzeugt, fehler: g.fehler + m.fehler, kosten: g.kosten + m.kosten, sekunden: g.sekunden + m.sekunden, fehlen: g.fehlen + m.fehlen, abgebrochen: g.abgebrochen || m.abgebrochen, abbruchStatus: g.abbruchStatus ?? m.abbruchStatus, gruende: { ...g.gruende } };
  for (const [k, z] of Object.entries(m.gruende)) e.gruende[k] = (e.gruende[k] ?? 0) + z;
  if (nurZaehlen) {
    const sek = (x) => String(x).replace(".", ",");
    sag(`${nur ? `„${nur}“` : `Staffel ${nummer}`}: Fehlen: ${e.fehlen} Versuche, zusammen ${sek(g.sekunden)} s Geräusch und ${sek(m.sekunden)} s Musik.`);
    if (offen) sag(offen);
    if (!sch.an.has("liste")) sag("Nichts erzeugt. Zum Erzeugen: --nur <name> für eines oder --alle für alles, was dieser Staffel fehlt (andere Staffel: --staffel <n>).");
    return 0;
  }
  const gruende = Object.entries(e.gruende).map(([k, z]) => `${k} (${z}×)`).join(", ");
  sag(`\rNeue Versuche: ${e.erzeugt}${e.fehler ? ` · ${e.fehler} mit Fehler: ${gruende}` : ""}${e.abgebrochen ? " · abgebrochen" : ""} · Kosten laut ElevenLabs: ${e.kosten ? `${e.kosten} Credits` : "nicht genannt"}. Anhören und auswählen: npm run abenteuer:aufnehmen (Geräusche und Musik)`);
  if (offen) sag(offen);
  const status = e.abbruchStatus ?? Number(Object.keys(e.gruende).find((k) => k.startsWith("Status "))?.slice(7));
  const hilfe = fehlerHilfe(status);
  if (hilfe) sag(hilfe);
  return e.fehler ? 1 : 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exitCode = await haupt(process.argv.slice(2));
