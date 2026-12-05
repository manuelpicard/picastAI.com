// Geheimnis-Prüfung (Punkt N1121-1808-a, 05.12.2026): Das Repo ist öffentlich. Diese Prüfung liest alle
// verfolgten Dateien (git ls-files) und sucht Schlüssel, Tokens und Passwörter. Sie läuft in npm test und in der
// CI; dort ist ein Schlüssel aber schon gepusht. Darum vor dem Commit von Hand: node pruefungen/geheimnisse.mjs
// (prüft auch neue Dateien, die noch nicht mit git add aufgenommen sind).
// Die Meldung nennt nur Datei, Zeile und die Art des Musters, nie den Wert.
//
// Aufruf:  node pruefungen/geheimnisse.mjs                 (Rückgabe 0: nichts gefunden, 1: Befunde)
//          node pruefungen/geheimnisse.mjs --pruefsummen   (zusätzlich die Prüfsumme je Befund, nur für Attrappen)
// Test:    pruefungen/geheimnisse.test.mjs (läuft in npm test und in der CI)
//
// Findet die Prüfung einen echten Schlüssel: Datei und Zeile melden, nie den Wert und nie seine Prüfsumme. Den
// Schlüssel sperrt der Betreiber beim Anbieter; aus der Datei entfernen allein reicht nicht, denn der Verlauf
// bleibt öffentlich. Der Verlauf und fremde Branches gehören nicht zu dieser Prüfung.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/**
 * JSON Web Tokens in einer Zeile: drei Teile mit Punkten dazwischen; Kopf und Inhalt sind JSON in base64url und
 * beginnen darum mit "eyJ". Gibt [Anfang, Länge] je Fund zurück. Ohne regulären Ausdruck gesucht: Der Ausdruck
 * /eyJ[A-Za-z0-9_-]{10,}\.eyJ…/ war bei langen Läufen voller "eyJ" ohne Punkt quadratisch langsam
 * (180 000 Zeichen: 15 Sekunden). So bleibt es linear.
 */
function jwtStellen(zeile) {
  const stellen = [];
  for (const lauf of zeile.matchAll(/[A-Za-z0-9_.-]{38,}/g)) {
    const teile = lauf[0].split(".");
    let pos = lauf.index;
    for (let i = 0; i < teile.length; i++) {
      const [kopf, inhalt, signatur] = [teile[i], teile[i + 1], teile[i + 2]];
      const k = kopf.indexOf("eyJ");
      if (signatur !== undefined && k >= 0 && kopf.length - k >= 13 && inhalt.startsWith("eyJ") && inhalt.length >= 13 && signatur.length >= 10) {
        stellen.push([pos + k, kopf.length - k + 1 + inhalt.length + 1 + signatur.length]);
        pos += kopf.length + inhalt.length + signatur.length + 3;
        i += 2;
      } else {
        pos += kopf.length + 1;
      }
    }
  }
  return stellen;
}

// Schlüssel mit fester Form. Jedes Muster verlangt nach dem Präfix eine Mindestlänge: Kurze Nennungen in Doku
// und Beispielen (ein Präfix mit „…“) schlagen nicht an. Die Muster sind so geschrieben, dass sie sich in
// dieser Datei nicht selbst finden. Attrappen in dieser Form setzt ein Test erst zur Laufzeit zusammen.
// Ein Muster hat einen regulären Ausdruck (re) oder eine Suchfunktion (finde), die [Anfang, Länge] liefert.
export const MUSTER = [
  { name: "Google-Schlüssel", re: /AIza[0-9A-Za-z_-]{35}/g },
  { name: "Anthropic-Schlüssel", re: /sk-ant-[A-Za-z0-9_-]{20,}/g },
  // Ohne Wortgrenze davor: auch direkt nach %3A in einer Adresse.
  { name: "GitHub-Token", re: /gh[pousr]_[A-Za-z0-9]{36}/g },
  { name: "GitHub-Token (fein)", re: /github_pat_[A-Za-z0-9_]{50,}/g },
  { name: "privater Schlüssel", re: /-{5}BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY(?: BLOCK)?-{5}/g },
  // Schlüsseldatei von PuTTY (.ppk): Kopfzeile mit Versionsnummer und Doppelpunkt.
  { name: "privater Schlüssel", re: /PuTTY-User-Key-File-\d+:/g },
  // Wortgrenze davor: In Bezeichnern wie max_tok_count_… steht "tok_" mitten im Wort.
  // So erzeugt der Server Geräte-Tokens (server-api/devices.ts): "tok_" und 32 Zeichen base64url.
  { name: "Geräte-Token", re: /\btok_[A-Za-z0-9_-]{30,}/g },
  { name: "JSON Web Token", finde: jwtStellen },
  // Zugangstoken und Client-Secret von Google (OAuth).
  { name: "Google-Zugangstoken", re: /ya29\.[0-9A-Za-z_-]{20,}/g },
  { name: "Google-Client-Secret", re: /GOCSPX-[0-9A-Za-z_-]{20,}/g },
];

// Zwischen Name und Wert: = : := , | oder Leerzeichen. So stehen Werte in .env-Dateien, JSON, YAML, Code,
// Tabellen und Befehlen (setx NAME wert, --token wert, setze token wert, f("NAME", "wert")).
const TRENNER = String.raw`(?:\s*(?::=|=|:|,|\|)\s*|\s+)`;

// Lange Werte hinter Namen wie token, secret, password, api_key, schluessel (Groß- und Kleinschreibung egal),
// mit oder ohne Anführungszeichen. Der Wert endet am ersten Zeichen, das in einem Schlüssel nicht vorkommt.
// Der Ausdruck beginnt mit dem Namen selbst, nicht mit dem Anfang des Bezeichners (ADMIN_ in ADMIN_TOKEN):
// Ein Vorspann wie [A-Za-z0-9_]* machte lange Zeilen quadratisch langsam (160 000 Zeichen: 16 Sekunden); darum
// ist auch der Rest des Namens nach dem Wort auf 64 Zeichen begrenzt.
// Dazu Namen, die auf _KEY oder -key enden (PICASTAI_GOOGLE_TTS_KEY, DEPLOY_KEY).
const NAMEN = String.raw`(?:token|secret|passwor[dt]|passwd|kennwort|api[_-]?key|access[_-]?key|private[_-]?key|credential|schl(?:ue|ü)ssel|[_-]key)`;
const ZUWEISUNG = new RegExp(
  String.raw`${NAMEN}[A-Za-z0-9_.-]{0,64}["'\x60]?${TRENNER}["'\x60]?([A-Za-z0-9+/_~-]{20,}={0,2})`,
  "gi",
);
// Prüfsummen sind kein Geheimnis: token_sha256, tokenHash, schluessel_pruefsumme. Der ganze Bezeichner zählt,
// auch der Teil vor dem Namen (sha256_token).
const PRUEFSUMMEN_NAME = /sha\d+|hash|digest|checksum|pr(?:ue|ü)fsumme|fingerprint|fingerabdruck/i;
function bezeichnerUm(zeile, anfang, ende) {
  let a = anfang;
  while (a > 0 && a > anfang - 64 && /[A-Za-z0-9_.-]/.test(zeile[a - 1])) a--;
  return zeile.slice(a, ende);
}

// Passwörter haben oft Sonderzeichen oder sind nur Ziffern (WLAN-Schlüssel). Darum eine eigene Regel nur
// hinter Passwort-Namen: Wert ab 12 Zeichen, in Anführungszeichen oder bis zum nächsten Leerzeichen.
const PASSWORT_NAMEN = String.raw`(?:passwor[dt]|passwd|passphrase|kennwort|psk)`;
const PASSWORT = new RegExp(
  String.raw`${PASSWORT_NAMEN}[A-Za-z0-9_.-]{0,64}["'\x60]?${TRENNER}(?:"([^"\s]{12,200})"|'([^'\s]{12,200})'|\x60([^\x60\s]{12,200})\x60|([^\s"'\x60,;]{12,200}))`,
  "gi",
);

// "Authorization: Bearer <Wert>" und "Basic <Wert>": hier darf der Wert Punkte haben.
const BEARER = /\b(?:bearer|basic)\s+([A-Za-z0-9+/_~.-]{20,}={0,2})/gi;

// Zugangsdaten in einer Adresse: https://name:passwort@host
const URL_ZUGANG = /[a-z][a-z0-9+.-]{1,20}:\/\/[^\s:@/]{1,100}:([^\s@/]{8,200})@/gi;
// Zugangsdaten bei curl: curl -u name:passwort, curl --user name:passwort
const CURL_ZUGANG = /(?:^|\s)(?:-u|--user)[\s=]+["']?[^\s:@"']{1,100}:([^\s@"']{8,200})/g;

// Platzhalter und Attrappen, die wie Werte aussehen. Echte Zufallswerte enthalten diese Wörter praktisch nie.
const PLATZHALTER =
  /example|beispiel|change.?me|placeholder|platzhalter|dummy|attrappe|fake|xxxx|your|dein|test|sample|0123456789abcdef|\.\.\.|…/i;

/**
 * Sieht der Wert hinter einem Namen wie ein echter Zufallswert aus? Ja, wenn er mindestens 32 Hex-Zeichen hat
 * (so erzeugt `openssl rand -hex 32` die Tokens des Servers; ein kurzes Präfix wie „sk_“ davor zählt nicht)
 * oder mindestens 20 Zeichen mit Groß- und Kleinbuchstaben und Ziffern (base64, base64url), die nicht aus
 * Wörtern bestehen. Attrappen in Tests wie „test-admin-token-1234“, Namen wie ANTHROPIC_API_KEY und Bezeichner
 * wie imdsV2SessionTokenHeaders sehen nicht so aus.
 */
export function siehtZufaelligAus(wert) {
  const w = wert.replace(/=+$/, "");
  if (w.length < 20 || PLATZHALTER.test(w)) return false;
  if (/^(?:[a-z0-9]{1,8}[_-])?(?:[0-9a-f]{32,}|[0-9A-F]{32,})$/.test(w)) return true;
  if (!(/[A-Z]/.test(w) && /[a-z]/.test(w) && /[0-9]/.test(w))) return false;
  return silbenAnteil(w) < 0.7;
}

/**
 * Anteil der Zeichen in Silben wie „Token“, „Api“, „hole“: ein Großbuchstabe oder keiner, dann mindestens zwei
 * Kleinbuchstaben, darunter ein Vokal. Bezeichner aus Wörtern liegen darüber (holeDenApiKeyAusDatei2: 0,95;
 * parseJwtTokenV2Header: 0,76). Gemessen am 05.12.2026 mit je 40 000 Zufallswerten aus base64url: unter 0,7
 * lagen 99,6 % der Werte mit 20 Zeichen und 99,99 % der Werte mit 32 Zeichen.
 */
export function silbenAnteil(w) {
  let n = 0;
  for (const m of w.matchAll(/[A-Z]?[a-z]{2,}/g)) if (/[aeiouy]/i.test(m[0])) n += m[0].length;
  return w.length ? n / w.length : 0;
}

/**
 * Sieht der Wert hinter einem Passwort-Namen wie ein echtes Passwort aus? Ja bei mindestens 16 Ziffern
 * (WLAN-Schlüssel) oder bei Groß- und Kleinbuchstaben, Ziffern und einem Sonderzeichen außer - und _
 * (wie aus einem Passwortmanager). Nein bei Platzhaltern, Variablen ($…, <…>, {…}), Adressen, Pfaden und Code.
 */
export function siehtWiePasswortAus(wert) {
  const w = wert;
  if (PLATZHALTER.test(w) || /^[$<%{([]/.test(w) || w.includes("://")) return false;
  if (/^(?:\.{0,2}\/|~\/|[A-Za-z]:[\\/])/.test(w)) return false;
  if (/^\d{16,}$/.test(w)) return true;
  // Code: ein Feld wie req.body.password oder ein Aufruf wie hashPassword(…). Ein echtes Passwort mit „(“ bleibt
  // dadurch unbemerkt; das ist selten, Code hinter „password =“ dagegen häufig.
  if (/^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)+$/.test(w) || w.includes("(")) return false;
  return /[A-Z]/.test(w) && /[a-z]/.test(w) && /[0-9]/.test(w) && /[^A-Za-z0-9_-]/.test(w);
}

/** Prüfsumme eines Werts für die Ausnahmeliste: die ersten 16 Zeichen von SHA-256 in Hex. Nur für Attrappen. */
export function pruefsumme(wert) {
  return createHash("sha256").update(wert, "utf8").digest("hex").slice(0, 16);
}

// Eindeutige Attrappen, die wie Zufallswerte aussehen: Datei, Prüfsumme des Werts (siehe --pruefsummen), Grund.
// Ändert sich der Wert, passt die Prüfsumme nicht mehr, und die Prüfung meldet ihn wieder. Nie für einen echten
// Wert: Bei einem kurzen Passwort ließe sich der Wert aus der Prüfsumme erraten.
// Lieber die Attrappe so schreiben, dass sie nicht zufällig aussieht (zum Beispiel „test-admin-token-1234“).
export const AUSNAHMEN = [];

const LANGER_WERT = "langer Wert hinter einem Namen wie token, secret, password, api_key";

/**
 * Prüft einen Text. Gibt die Befunde zurück: { datei, zeile, muster, pruefsumme, meldung }.
 * Die Meldung enthält nur Datei, Zeile und Muster. Der Wert selbst wird nicht zurückgegeben.
 * nurFesteFormen: nur MUSTER (für Binärdateien, in denen Namen und Werte zufällig zusammenkommen können).
 */
export function pruefeText(datei, text, ausnahmen = AUSNAHMEN, { nurFesteFormen = false } = {}) {
  const befunde = [];
  const ausgenommen = (wert) => ausnahmen.some((a) => a.datei === datei && a.pruefsumme === pruefsumme(wert));
  text.split("\n").forEach((zeile, i) => {
    const nr = i + 1;
    // Stellen, die schon gemeldet sind: Derselbe Wert wird nur einmal gemeldet, mit dem genauesten Muster.
    const stellen = [];
    const schonGemeldet = (anfang, ende) => stellen.some(([a, e]) => anfang < e && a < ende);
    const melde = (muster, wert, anfang) => {
      const ende = anfang + wert.length;
      if (schonGemeldet(anfang, ende)) return;
      stellen.push([anfang, ende]);
      if (ausgenommen(wert)) return;
      befunde.push({ datei, zeile: nr, muster, pruefsumme: pruefsumme(wert), meldung: `${datei}:${nr}: ${muster}` });
    };
    for (const { name, re, finde } of MUSTER) {
      if (re) for (const m of zeile.matchAll(re)) melde(name, m[0], m.index);
      else for (const [anfang, laenge] of finde(zeile)) melde(name, zeile.slice(anfang, anfang + laenge), anfang);
    }
    if (nurFesteFormen) return;
    for (const m of zeile.matchAll(ZUWEISUNG)) {
      const wert = m[1];
      const ende = m.index + m[0].length;
      // Code, kein Wert: direkt danach "(" oder "[" (Aufruf, Index) oder "." mit einem Namen dahinter (Feld).
      // Ein Punkt am Satzende gehört nicht zum Code.
      const danach = zeile[ende] ?? "";
      if (danach === "(" || danach === "[" || (danach === "." && /[A-Za-z_$]/.test(zeile[ende + 1] ?? ""))) continue;
      const nameLaenge = /^[A-Za-zÄÖÜäöüß0-9_.-]*/.exec(m[0])[0].length;
      if (PRUEFSUMMEN_NAME.test(bezeichnerUm(zeile, m.index, m.index + nameLaenge))) continue;
      if (siehtZufaelligAus(wert)) melde(LANGER_WERT, wert, ende - wert.length);
    }
    for (const m of zeile.matchAll(PASSWORT)) {
      const wert = m[1] ?? m[2] ?? m[3] ?? m[4];
      const anfang = m.index + m[0].lastIndexOf(wert);
      // Zufallswerte ohne Sonderzeichen hinter Passwort-Namen meldet schon die Regel ZUWEISUNG.
      if (siehtWiePasswortAus(wert)) melde("Passwort hinter einem Namen wie password, passwort, psk", wert, anfang);
    }
    for (const m of zeile.matchAll(BEARER)) {
      const ende = m.index + m[0].length;
      if (siehtZufaelligAus(m[1])) melde("Token hinter Bearer oder Basic", m[1], ende - m[1].length);
    }
    for (const m of zeile.matchAll(URL_ZUGANG)) {
      const ende = m.index + m[0].length - 1;
      if (siehtWiePasswortAus(m[1]) || siehtZufaelligAus(m[1])) melde("Passwort in einer Adresse", m[1], ende - m[1].length);
    }
    for (const m of zeile.matchAll(CURL_ZUGANG)) {
      const anfang = m.index + m[0].lastIndexOf(m[1]);
      if (siehtWiePasswortAus(m[1]) || siehtZufaelligAus(m[1])) melde("Passwort bei curl -u", m[1], anfang);
    }
  });
  return befunde;
}

function git(args, cwd) {
  const r = spawnSync("git", args, { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`git ${args[0]} endete mit ${r.status}: ${(r.stderr ?? "").trim()}`);
  return r.stdout;
}

/** Ist der Ordner ein Git-Arbeitsordner mit eigenem .git? Eine Kopie ohne .git (zum Beispiel ein ZIP) hat nichts zu prüfen. */
export function imGitOrdner(cwd = ROOT) {
  if (!fs.existsSync(path.join(cwd, ".git"))) return false;
  try {
    return git(["rev-parse", "--is-inside-work-tree"], cwd).trim() === "true";
  } catch {
    return false;
  }
}

/**
 * Text einer Datei. UTF-8; UTF-16 mit Byte-Kennung am Anfang (so schreibt Windows PowerShell 5.1 mit > und
 * Out-File). Andere Dateien mit einem Null-Byte in den ersten 8000 Bytes (wie Git sie erkennt) gelten als binär:
 * Byte für Byte gelesen und nur auf feste Formen geprüft.
 */
export function dateiText(inhalt) {
  if (inhalt[0] === 0xff && inhalt[1] === 0xfe) return { text: inhalt.subarray(2).toString("utf16le"), binaer: false };
  if (inhalt[0] === 0xfe && inhalt[1] === 0xff) {
    const gerade = Buffer.from(inhalt.subarray(2, 2 + ((inhalt.length - 2) & ~1)));
    return { text: gerade.swap16().toString("utf16le"), binaer: false };
  }
  if (inhalt.subarray(0, 8000).includes(0)) return { text: inhalt.toString("latin1"), binaer: true };
  return { text: inhalt.toString("utf8"), binaer: false };
}

/**
 * Prüft alle verfolgten Dateien im Arbeitsordner; mit mitNeuen auch neue Dateien, die Git nicht ignoriert.
 * Übersprungen werden nur Verknüpfungen, Unterordner-Repos und Dateien, die im Arbeitsordner fehlen.
 */
export function pruefeRepo(cwd = ROOT, { ausnahmen = AUSNAHMEN, mitNeuen = false } = {}) {
  const args = ["ls-files", "-z", ...(mitNeuen ? ["--cached", "--others", "--exclude-standard"] : [])];
  const pfade = [...new Set(git(args, cwd).split("\0").filter(Boolean))];
  let geprueft = 0;
  let binaer = 0;
  const befunde = [];
  for (const datei of pfade) {
    const voll = path.join(cwd, datei);
    let st;
    try {
      st = fs.lstatSync(voll);
    } catch {
      continue;
    }
    if (!st.isFile()) continue;
    const { text, binaer: istBinaer } = dateiText(fs.readFileSync(voll));
    geprueft++;
    if (istBinaer) binaer++;
    befunde.push(...pruefeText(datei, text, ausnahmen, { nurFesteFormen: istBinaer }));
  }
  return { dateien: pfade.length, geprueft, binaer, befunde };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mitSummen = process.argv.includes("--pruefsummen");
  const { geprueft, binaer, befunde } = pruefeRepo(ROOT, { mitNeuen: true });
  for (const b of befunde) console.log(mitSummen ? `${b.meldung} (Prüfsumme ${b.pruefsumme})` : b.meldung);
  if (mitSummen && befunde.length) console.log("Prüfsummen nur für Attrappen in AUSNAHMEN eintragen, nie für einen echten Wert.");
  const zusatz = binaer ? ` (davon ${binaer} binär, nur auf feste Formen geprüft)` : "";
  console.log(`${befunde.length ? `${befunde.length} Befunde` : "Keine Befunde"} in ${geprueft} Dateien${zusatz}.`);
  process.exitCode = befunde.length ? 1 : 0;
}
