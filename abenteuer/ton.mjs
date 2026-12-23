// Ton für die Abenteuer-Folgen am Rechner: welche Sätze gesprochen werden, wie ihre Tondatei heißt
// und wie man eine Tondatei abspielt. Ohne Netz und ohne Sprachdienst; das Erzeugen der Dateien
// steht in vertonen.mjs. Nur zum Probehören für Erwachsene: Die Stimme ist künstlich (Pocket TTS).
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { TASTEN, ERZAEHLER, teile, titelSatz, rueckblick, istMusik } from "./folge.mjs";
import { KI_HINWEIS_TAG_1, KI_HINWEIS_JEDER_TAG } from "./ki-hinweis.mjs";

const HIER = dirname(fileURLToPath(import.meta.url));
export const TON_ORDNER = join(HIER, "ton");
/** Geräusche als WAV-Dateien, eine je Klang aus staffel.klaenge (zum Beispiel klang/bruellen.wav). Noch leer. */
export const KLANG_ORDNER = join(HIER, "klang");
/**
 * Eine Stimme, die sich verstellt (Wort des Betreibers, 29.11.2026, 14:44): Alle Figuren spricht dieselbe Stimme.
 * Je Figur stehen hier "hoehe" (1 = unverändert, darunter tiefer, darüber höher) und "tempo" (1 = wie der Erzähler).
 */
export const STIMMEN_DATEI = join(HIER, "stimmen.json");
export const ladeStimmen = (datei = STIMMEN_DATEI) => (existsSync(datei) ? JSON.parse(readFileSync(datei, "utf8")) : {});

export const NAMEN = { schwert: "das Schwert", schild: "den Schild", laterne: "die Laterne" };
export const werEntscheidet = (taste) => `Jetzt entscheidet, wer ${NAMEN[taste]} trägt.`;
export const KUNIBERT_ENTSCHEIDET = "Kunibert überlegte einen Moment. Dann entschied er selbst.";
/** Anfang von „Was Kunibert dabeihat“ (langer Druck auf die Erzähltaste an einer Wahl). Danach folgen die Dinge aus staffel.dabei. */
export const DABEI_ANFANG = "Kunibert schaut nach, was er dabeihat. Sein Schwert, sein Schild und seine Laterne.";
/**
 * Eigene Spielstände für Geschwister (seit 14.12.2026, Karte Format 7): drei „Bücher“ in den Farben der Wahltasten.
 * Buch 1 rot (Schwert), Buch 2 blau (Schild; bis 23.12.2026 grün wie die Taste von Prototyp 1), Buch 3 gelb (Laterne).
 * Wechselt am Gerät das Buch (Erzähltaste halten, Schild drücken), sagt der Erzähler diesen Satz und dann den Titel des
 * nächsten Tages in diesem Buch. Nach dem Einschalten sagt er ihn auch, wenn mehrere Bücher benutzt werden.
 */
export const BUCH_SAETZE = ["Das rote Buch.", "Das blaue Buch.", "Das gelbe Buch."];
/**
 * Das kleine Menü (seit 14.12.2026, Karte Format 7; Wort des Betreibers „Top“, 13:18): Im Bereitschaftszustand die
 * Erzähltaste lang drücken. Der Erzähler sagt diesen Satz, die Wahltasten leuchten, ein Druck wählt.
 */
export const MENUE_SATZ = "Schwert: weiter. Schild: ein anderes Buch. Laterne: gestern noch einmal.";
/**
 * Zweimal drücken verständlich machen (seit 14.12.2026, Karte Format 8): Nach der Ansage eines ersten Drucks sagt der
 * Erzähler diesen Satz, solange an diesem Tag noch keine Wahl mit dem zweiten Druck bestätigt wurde. Danach weiß das
 * Kind es. Nicht beim Abwarten, nicht im Takt (druecke in folge.mjs, kb_abt_taste).
 */
export const ZWEITER_DRUCK_SATZ = "Drück noch einmal, dann tut er es.";
/**
 * Das Menü auffindbar machen (seit 14.12.2026, Karte Format 8): Am Ende der ersten beiden Tage der Karte (Staffel 1,
 * Tag 1 und 2) sagt der Erzähler nach dem letzten Stück diesen Satz, nur wenn der Tag zählt und nie bei „alte Tage noch einmal“
 * (MENUE_HINWEIS_TAGE, kb_bed_menue_hinweis).
 */
export const MENUE_HINWEIS_SATZ = "Wenn du die Erzähltaste lange drückst, hörst du, was du noch tun kannst.";
/** Nach so vielen Tagen am Anfang der Karte kommt MENUE_HINWEIS_SATZ (Staffel 1, Tag 1 und Tag 2). */
export const MENUE_HINWEIS_TAGE = 2;
/**
 * Kein neuer Tag im Buch (seit 17.12.2026, Karte Format 9): Drückt das Kind die Erzähltaste (oder im Menü „Schwert:
 * weiter“) und es gibt in diesem Buch keinen neuen Tag (alle gespielt, oder der nächste ist noch nicht freigegeben),
 * sagt der Erzähler diesen Satz. Nach der Erzähltaste folgt MENUE_HINWEIS_SATZ (wie lange drücken), nach „weiter“ im
 * Menü nicht: Wer aus dem Menü kommt, kennt es schon (sonst ein Kreis: Menü, weiter, „drück lange“, Menü). Vorher
 * blieb das Gerät still, und ein Kind hält es dann für kaputt (Prüfstand von Prototyp 2). Text von Claude Fable
 * (17.12.2026, nach der unabhängigen Prüfung auf den ersten Satz gekürzt): wahr in beiden Fällen, kein Versprechen auf
 * mehr, kein Ich des Geräts (kb_bed_kein_neuer_tag).
 */
export const KEIN_NEUER_TAG_SATZ = "In diesem Buch ist kein neuer Tag da.";
/**
 * Sätze, die der Abspieler selbst sagt und die in keiner Folge stehen. Seit 07.12.2026 gehören die beiden KI-Hinweise
 * dazu (abenteuer/ki-hinweis.mjs), damit `npm run abenteuer:vertonen-ki` sie mitspricht; seit 14.12.2026 die Sätze
 * der Bücher (BUCH_SAETZE) und der Satz des Menüs (MENUE_SATZ), dazu ZWEITER_DRUCK_SATZ und MENUE_HINWEIS_SATZ; seit
 * 17.12.2026 KEIN_NEUER_TAG_SATZ.
 */
export const FESTE_SAETZE = [...TASTEN.map(werEntscheidet), KUNIBERT_ENTSCHEIDET, DABEI_ANFANG, KI_HINWEIS_TAG_1, KI_HINWEIS_JEDER_TAG, ...BUCH_SAETZE, MENUE_SATZ, ZWEITER_DRUCK_SATZ, MENUE_HINWEIS_SATZ, KEIN_NEUER_TAG_SATZ];

/**
 * Der Dateiname hängt nur vom Text und von der Stimme ab. Ändert sich ein Absatz, bekommt er eine
 * neue Datei; alle anderen bleiben. "stimme" ist eine Kennung wie "stuart_bell-0.92-450".
 */
export function tonName(text, stimme) {
  return `${createHash("sha256").update(`${stimme}\n${text}`).digest("hex").slice(0, 20)}.wav`;
}

/**
 * Alles, was in diesen Folgen je gesprochen wird, jedes Stück einmal: [{ stimme, text }].
 * Absätze sind in Teile zerlegt: Was eine Figur wörtlich sagt, gehört ihrer Stimme, alles andere dem Erzähler.
 * Fragen, Nachfragen, Ansagen der Tasten, die festen Sätze und die Dinge aus staffel.dabei spricht der Erzähler.
 */
export function alleTeile(folgen, staffel = {}) {
  const gesehen = new Map();
  const nimm = (stimme, text) => gesehen.set(`${stimme}\n${text}`, { stimme, text });
  for (const folge of folgen) {
    for (const k of Object.values(folge.knoten)) {
      for (const a of k.text) for (const t of teile(a)) nimm(t.stimme, t.text);
      if (k.wahl) {
        nimm(ERZAEHLER, k.frage);
        for (const w of Object.values(k.wahl)) nimm(ERZAEHLER, w.sagt);
        if (k.nachfrage !== undefined) nimm(ERZAEHLER, k.nachfrage);
      }
      if (k.takt) {
        nimm(ERZAEHLER, k.takt.frage);
        for (const t of [...teile(k.takt.vorher), ...teile(k.takt.fenster)]) nimm(t.stimme, t.text);
      }
    }
  }
  for (const s of FESTE_SAETZE) nimm(ERZAEHLER, s);
  for (const d of staffel.dabei ?? []) nimm(ERZAEHLER, d.text);
  // Karte Format 6: je Folge der Titel zum Noch-einmal-Hören und der Rückblick (nur mit der Staffel).
  if (staffel.folgen) for (const folge of folgen) {
    const titel = titelSatz(staffel, folge);
    if (titel) nimm(ERZAEHLER, titel);
    for (const t of rueckblick(staffel, folge.id)) nimm(ERZAEHLER, t);
  }
  return [...gesehen.values()];
}

/** Unter diesem Namen bekommt PowerShell den Pfad der Tondatei, über die Umgebung des Abspielprogramms. */
const TON_VARIABLE = "KUNIBERT_TON_DATEI";

/**
 * Das Programm, das auf diesem Rechner eine WAV-Datei abspielt und wartet, bis sie zu Ende ist:
 * [Programm, Argumente, zusätzliche Umgebung].
 */
export function spielBefehl(datei, plattform = process.platform) {
  if (plattform === "win32") {
    // PowerShell hängt alles, was nach -Command steht, an den Befehlstext an und füllt $args nicht: Ein Pfad dahinter
    // wäre ein Syntaxfehler, und es käme nie Ton. Darum steht der Pfad weder im Befehlstext noch dahinter. Er kommt über
    // die Umgebung; so kann ein Pfad auch nie als Befehl gelesen werden. -NonInteractive: PowerShell wartet nie auf eine Eingabe.
    return ["powershell", ["-NoProfile", "-NonInteractive", "-Command", `(New-Object Media.SoundPlayer $env:${TON_VARIABLE}).PlaySync()`], { [TON_VARIABLE]: datei }];
  }
  if (plattform === "darwin") return ["afplay", [datei], {}];
  return ["aplay", ["-q", datei], {}];
}

/**
 * Gibt eine Funktion zurück, die eine Datei abspielt, wenn es sie gibt, und wartet, bis sie zu Ende ist.
 * Rückgabe der Funktion: true, wenn gespielt wurde. Fehlt die Datei oder das Abspielprogramm, bleibt es beim Text.
 */
export function abspieler({ gibt = existsSync, starte = spawnSync, plattform = process.platform } = {}) {
  let kaputt = false;
  return (datei) => {
    if (kaputt || !gibt(datei)) return false;
    const [programm, args, umgebung] = spielBefehl(datei, plattform);
    const lauf = starte(programm, args, { stdio: "ignore", env: { ...process.env, ...umgebung } });
    if (lauf.error) { kaputt = true; return false; } // Abspielprogramm fehlt: nicht bei jedem Absatz neu versuchen
    return lauf.status === 0;
  };
}

/**
 * Spricht ein Stück mit der Stimme seiner Figur. "kennungen" ordnet jeder Figur die Kennung ihrer Stimme zu
 * (geschrieben von vertonen.mjs); eine Figur ohne Eintrag spricht mit der Stimme des Erzählers.
 */
export function sprecher(kennungen, { ordner = TON_ORDNER, spiele = abspieler() } = {}) {
  return (stimme, text) => {
    const kennung = kennungen[stimme] ?? kennungen[ERZAEHLER];
    return kennung ? spiele(join(ordner, tonName(text, kennung))) : false;
  };
}

/**
 * Varianten eines Klangs (Wort des Betreibers, 07.12.2026, 11:22: „nimm für jedes mal, wenn das geräusch wieder vorkommt,
 * eine andere variante“): klang/<name>.wav ist Variante 1, klang/<name>.2.wav bis klang/<name>.9.wav die weiteren,
 * ohne Lücke. Rückgabe: wie viele es gibt (0, wenn nicht einmal klang/<name>.wav da ist).
 */
export const MAX_VARIANTEN = 9;
export const varianteDatei = (name, v, ordner = KLANG_ORDNER) => join(ordner, v <= 1 ? `${name}.wav` : `${name}.${v}.wav`);
export function klangVarianten(name, { ordner = KLANG_ORDNER, gibt = existsSync } = {}) {
  if (!/^[a-z0-9_]+$/.test(name ?? "") || !gibt(varianteDatei(name, 1, ordner))) return 0;
  let n = 1;
  while (n < MAX_VARIANTEN && gibt(varianteDatei(name, n + 1, ordner))) n++;
  return n;
}

/**
 * Wie viele Varianten beim Abspielen und auf der Karte wechseln. Musik nie (Entscheidung von Claude, 07.12.2026,
 * vorläufig): Morgen- und Abendlied sind ein Ritual, jeder Tag fängt mit denselben Tönen an und hört mit denselben auf.
 * Darum spielt Musik immer Variante 1 (klang/<name>.wav); die anderen Varianten bleiben liegen. Geräusche wechseln
 * weiter (Wort des Betreibers, 07.12.2026, 11:22).
 */
export function gespielteVarianten(name, opts = {}) {
  const n = klangVarianten(name, opts);
  return istMusik(name) ? Math.min(n, 1) : n;
}

/** Gibt zu einem Klang die Datei der nächsten Variante (1, 2, …, 1, …), oder null, wenn es keine gibt. Musik: immer Variante 1. */
export function klangWahl({ ordner = KLANG_ORDNER, gibt = existsSync } = {}) {
  const schon = new Map();
  return (klang) => {
    const anzahl = gespielteVarianten(klang, { ordner, gibt });
    if (anzahl === 0) return null;
    const i = schon.get(klang) ?? 0;
    schon.set(klang, i + 1);
    return varianteDatei(klang, (i % anzahl) + 1, ordner);
  };
}

/** Spielt das Geräusch zu einem Klang, wenn es seine Datei gibt; bei jedem Vorkommen die nächste Variante (1, 2, …, 1, …). */
export function geraeusch({ ordner = KLANG_ORDNER, spiele = abspieler(), gibt = existsSync, waehle = klangWahl({ ordner, gibt }) } = {}) {
  return (klang) => {
    const datei = waehle(klang);
    return datei ? spiele(datei) : false;
  };
}

/** Kennung der Stimme für die Dateinamen: Stimme, Tempo und Pause; für eine verstellte Stimme dazu Höhe und Tempo der Figur. */
export const stimmeKennung = ({ voice, tempo, pauseMs }, figur = {}) => {
  const { hoehe = 1, tempo: eigenes = 1 } = figur;
  return `${voice}-${tempo}-${pauseMs}${hoehe === 1 && eigenes === 1 ? "" : `-h${hoehe}-t${eigenes}`}`;
};

export const HOEHE = [0.8, 1.25];
export const TEMPO = [0.8, 1.2];
const zahlIn = (x, [von, bis]) => typeof x === "number" && x >= von && x <= bis;
/** Fehler in stimmen.json (leer = in Ordnung): jede Figur mit hoehe und tempo in engen Grenzen, damit es nach derselben Stimme klingt. */
export function pruefeStimmen(stimmen, figuren) {
  const fehler = [];
  for (const f of figuren) {
    const s = stimmen[f];
    if (!s || !zahlIn(s.hoehe, HOEHE) || !zahlIn(s.tempo, TEMPO)) fehler.push(`stimmen.json: „${f}“ braucht hoehe (${HOEHE.join(" bis ")}) und tempo (${TEMPO.join(" bis ")})`);
  }
  for (const f of Object.keys(stimmen)) if (!figuren.includes(f)) fehler.push(`stimmen.json: „${f}“ ist keine Figur der Staffel`);
  return fehler;
}

/**
 * Wie eine Figur aus der einen Stimme entsteht. Pocket TTS kennt keine Tonhöhe. Darum wird langsamer oder
 * schneller erzeugt (das Tempo ändert die Höhe nicht) und in einer anderen Abtastrate; danach bekommt die Datei
 * die Rate 24 000 Hz eingetragen. Abgespielt klingt sie dann höher oder tiefer, im gewünschten Tempo.
 * Rückgabe: { tempo, rate } für die Sprachausgabe.
 */
export function verstellung({ tempo }, { hoehe = 1, tempo: eigenes = 1 } = {}) {
  return { tempo: Math.min(1.6, Math.max(0.55, (tempo * eigenes) / hoehe)), rate: Math.round(ZIEL_RATE / hoehe) };
}
export const ZIEL_RATE = 24000;
/** Trägt in den Kopf einer WAV-Datei (44 Byte, Mono, 16 Bit) die Zielrate ein. Die Töne selbst bleiben. */
export function alsZielRate(wav) {
  if (wav.length < 44 || wav.toString("latin1", 0, 4) !== "RIFF" || wav.toString("latin1", 36, 40) !== "data") throw new Error("WAV-Kopf hat nicht die erwartete Form");
  const aus = Buffer.from(wav);
  aus.writeUInt32LE(ZIEL_RATE, 24);
  aus.writeUInt32LE(ZIEL_RATE * 2, 28);
  return aus;
}
