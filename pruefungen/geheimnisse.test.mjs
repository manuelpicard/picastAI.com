// Tests für die Geheimnis-Prüfung (pruefungen/geheimnisse.mjs, Punkt N1121-1808-a): keine Schlüssel in den
// verfolgten Dateien, und eine Gegenprobe für jedes Muster. Die Beispielwerte entstehen erst hier zur Laufzeit;
// stünden sie fertig in dieser Datei, schlüge die Prüfung des Repos bei ihr selbst an.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { AUSNAHMEN, MUSTER, ROOT, imGitOrdner, pruefeRepo, pruefeText, pruefsumme, siehtZufaelligAus } from "./geheimnisse.mjs";

const skip = imGitOrdner() || process.env.CI ? false : "kein Git-Ordner";

const B62 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const B64URL = B62 + "-_";
const HEX = "0123456789abcdef";

/** Immer dieselben Zeichen (kleiner Zufallsgenerator mit festem Samen). Bei B62 und B64URL vorn "aB3", damit Groß, klein und Ziffer sicher drin sind. */
function zeichen(n, alphabet = B62, samen = 7) {
  let x = samen;
  let s = alphabet === HEX ? "" : "aB3";
  while (s.length < n) {
    x = (x * 1103515245 + 12345) % 2147483648;
    s += alphabet[(x >>> 8) % alphabet.length];
  }
  return s;
}

const strich5 = "-".repeat(5);

// Je Beispiel: Zeile, Wert (der nie in einer Meldung stehen darf) und das Muster, das anschlagen muss.
function beispiele() {
  const b = [];
  const dazu = (zeile, wert, muster) => b.push({ zeile, wert, muster });
  const google = "AI" + "za" + zeichen(35, B64URL, 11);
  dazu(`  "apiKey": "${google}",`, google, "Google-Schlüssel");
  const anthropic = "sk-" + "ant-api03-" + zeichen(93, B64URL, 12);
  dazu(`ANTHROPIC_API_KEY=${anthropic}`, anthropic, "Anthropic-Schlüssel");
  const ghp = "gh" + "p_" + zeichen(36, B62, 13);
  dazu(`git clone https://${ghp}@github.com/beispiel/repo.git`, ghp, "GitHub-Token");
  const ghs = "gh" + "s_" + zeichen(36, B62, 14);
  dazu(`Kopie: ${ghs}`, ghs, "GitHub-Token");
  const pat = "github" + "_pat_" + zeichen(22, B62, 15) + "_" + zeichen(59, B62, 16);
  dazu(`gh auth login --with-token <<< ${pat}`, pat, "GitHub-Token (fein)");
  for (const art of ["", "RSA ", "EC ", "DSA ", "OPENSSH ", "ENCRYPTED "]) {
    const kopf = `${strich5}BEGIN ${art}PRIVATE KEY${strich5}`;
    dazu(kopf, kopf, "privater Schlüssel");
  }
  const pgp = `${strich5}BEGIN PGP PRIVATE KEY BLOCK${strich5}`;
  dazu(pgp, pgp, "privater Schlüssel");
  // Dienstkonto von Google als JSON: der Schlüssel steht mit \n in einer Zeile.
  const json = `  "private_key": "${strich5}BEGIN PRIVATE KEY${strich5}\\nMIIEv` + zeichen(40, B62, 17) + `\\n",`;
  dazu(json, `${strich5}BEGIN PRIVATE KEY${strich5}`, "privater Schlüssel");
  const geraet = "to" + "k_" + zeichen(32, B64URL, 18);
  dazu(`Gerät gekoppelt: ${geraet}`, geraet, "Geräte-Token");

  const LANG = "langer Wert hinter einem Namen wie token, secret, password, api_key";
  const hex1 = zeichen(64, HEX, 19);
  dazu(`PICASTAI_ADMIN_TOKEN=${hex1}`, hex1, LANG);
  const hex2 = zeichen(64, HEX, 20).toUpperCase();
  dazu(`KUNIBERT_ELTERN_SCHLUESSEL="${hex2}"`, hex2, LANG);
  const b62 = zeichen(40, B62, 21);
  dazu(`export GITHUB_TOKEN='${b62}'`, b62, LANG);
  const pw = zeichen(24, B62, 22);
  dazu(`  password: ${pw}`, pw, LANG);
  const pw2 = zeichen(20, B62, 23);
  dazu(`Passwort = "${pw2}"`, pw2, LANG);
  const b64 = zeichen(42, B62 + "+/", 24) + "==";
  dazu(`client_secret = ${b64}`, b64, LANG);
  const url = zeichen(32, B64URL, 25);
  dazu(`curl "https://beispiel.invalid/hook?token=${url}&x=1"`, url, LANG);
  const camel = zeichen(28, B62, 26);
  dazu(`const elternSchlüssel = \`${camel}\`;`, camel, LANG);
  const jwt = zeichen(20, B64URL, 27) + "." + zeichen(30, B64URL, 28) + "." + zeichen(25, B64URL, 29);
  dazu(`-H "Authorization: Bearer ${jwt}"`, jwt, "Token hinter Bearer");
  return b;
}

test("keine Schlüssel in den verfolgten Dateien des Repos", { skip }, () => {
  const { dateien, geprueft, befunde } = pruefeRepo();
  assert.ok(dateien > 100 && geprueft > 100, `zu wenige Dateien gelesen (${geprueft} von ${dateien})`);
  assert.deepEqual(
    befunde.map((b) => b.meldung),
    [],
    "Schlüssel, Token oder Passwort gefunden. Den Wert nie in Meldungen, Kommentare oder Commits kopieren; " +
      "einen echten Schlüssel sperrt der Betreiber beim Anbieter. Ist es eine Attrappe, schreib sie so, dass sie " +
      "nicht zufällig aussieht (zum Beispiel test-admin-token-1234), oder trag sie mit Grund in AUSNAHMEN ein " +
      "(Prüfsumme: node pruefungen/geheimnisse.mjs --pruefsummen).",
  );
});

test("Gegenprobe: jedes Muster schlägt an", () => {
  const alle = beispiele();
  for (const { zeile, muster } of alle) {
    const gefunden = pruefeText("beispiel.txt", zeile).map((b) => b.muster);
    assert.ok(gefunden.includes(muster), `${muster} schlägt nicht an (Beispiel ${alle.findIndex((b) => b.zeile === zeile) + 1})`);
  }
  // Jedes Muster aus MUSTER hat mindestens ein Beispiel.
  const geprueft = new Set(alle.map((b) => b.muster));
  for (const { name } of MUSTER) assert.ok(geprueft.has(name), `kein Beispiel für ${name}`);
});

test("ein Wert wird nur einmal gemeldet, mit dem genaueren Muster", () => {
  const anthropic = "sk-" + "ant-api03-" + zeichen(93, B64URL, 71);
  assert.deepEqual(pruefeText("a.env", `ANTHROPIC_API_KEY=${anthropic}`).map((b) => b.muster), ["Anthropic-Schlüssel"]);
  const google = "AI" + "za" + zeichen(35, B64URL, 72);
  assert.deepEqual(pruefeText("a.md", `Schlüssel: ${google}`).map((b) => b.muster), ["Google-Schlüssel"]);
  const geraet = "to" + "k_" + zeichen(32, B64URL, 73);
  assert.deepEqual(pruefeText("a.md", `Authorization: Bearer ${geraet}`).map((b) => b.muster), ["Geräte-Token"]);
  // Zwei verschiedene Werte in einer Zeile: zwei Befunde.
  const zwei = `TOKEN=${zeichen(30, B62, 74)} SECRET=${zeichen(30, B62, 75)}`;
  assert.equal(pruefeText("a.env", zwei).length, 2);
});

test("die Meldung nennt Datei, Zeile und Muster, nie den Wert", () => {
  for (const { zeile, wert } of beispiele()) {
    const text = `erste Zeile\n\n${zeile}\nletzte Zeile`;
    const befunde = pruefeText("ordner/datei.env", text);
    assert.ok(befunde.length > 0);
    for (const b of befunde) {
      assert.equal(b.zeile, 3);
      assert.match(b.meldung, /^ordner\/datei\.env:3: /);
      assert.ok(!JSON.stringify(b).includes(wert), "ein Befund enthält den Wert");
      // Auch kein längeres Stück davon (zum Beispiel ohne Präfix).
      assert.ok(!JSON.stringify(b).includes(wert.slice(-16)), "ein Befund enthält einen Teil des Werts");
    }
  }
});

test("kurze Nennungen, Platzhalter, Attrappen und Code schlagen nicht an", () => {
  const harmlos = [
    // Doku und Arbeitsliste nennen Präfixe mit „…“.
    "Google-Schlüssel (`AIza…`), Anthropic-Schlüssel (`sk-ant-…`), GitHub-Tokens (`ghp_…`, `github_pat_…`)",
    "private Schlüssel (Kopfzeile `-----BEGIN … PRIVATE KEY-----`), Geräte-Tokens (`tok_…`)",
    "ANTHROPIC_API_KEY=sk-ant-...",
    // Zu kurz: eine Stelle weniger als die echte Form.
    "AI" + "za" + zeichen(34, B62, 31) + " ist zu kurz",
    "gh" + "p_" + zeichen(35, B62, 32) + " ist zu kurz",
    // Beispieldateien wie .env.example.
    "ANTHROPIC_API_KEY=",
    "PICASTAI_ADMIN_TOKEN=<openssl rand -hex 32>",
    'PICASTAI_DEVICE_TOKEN="$(openssl rand -hex 32)"',
    "KUNIBERT_ELTERN_SCHLUESSEL=${KUNIBERT_ELTERN_SCHLUESSEL:-}",
    // Attrappen in Tests, wie sie im Repo stehen.
    "const ADMIN_TOKEN = 'test-admin-token-1234567890abcdef';",
    "  PICASTAI_DEVICE_TOKEN: 'geraete-token-fuer-tests-0001',",
    "device_token = 'secret-token-123'",
    // Code: Umgebung, Aufrufe, Felder, Zahlen.
    "  apiKey: process.env.ANTHROPIC_API_KEY,",
    "const token = crypto.randomBytes(32).toString('base64url');",
    "    max_tokens: 1024,",
    // Folgt "(", "." oder "[", ist es Code; die Namen sind lang genug, um sonst anzuschlagen.
    "const apiKey = holeDenApiKeyAusDatei2(pfad);",
    "  token: holeSchluesselAusDatei2024.wert,",
    "const secret = geheimeWerteVomServer2[0];",
    "headers['x-api-key'] = config.anthropicApiKey;",
    "ANTHROPIC_API_KEY: ANTHROPIC_API_KEY_AUS_DER_UMGEBUNG",
    "for (const token of zerlegeInTokens2024Fassung) {",
    // Platzhalter, die wie Werte aussehen.
    'api_key = "YourApiKeyGoesHere12345"',
    "password: ChangeMe1234567890Abcdef",
    '"apiKey": "BeispielSchluessel1234567"',
    "GITHUB_TOKEN=xxxxXXXXxxxxXXXX1234xxxx",
    // Prüfsummen hinter Namen, die kein Geheimnis meinen.
    '"integrity": "sha512-' + zeichen(86, B62 + "+/", 33) + '=="',
    "commit " + zeichen(40, HEX, 34),
    // Bearer mit Variable.
    'curl -H "Authorization: Bearer $PICASTAI_DEVICE_TOKEN" https://beispiel.invalid/',
    "headers: { Authorization: `Bearer ${token}` }",
  ];
  for (const zeile of harmlos) {
    assert.deepEqual(pruefeText("doku.md", zeile).map((b) => b.muster), [], `schlägt an: ${zeile.slice(0, 40)}`);
  }
});

test("lange Zeilen bleiben schnell (zum Beispiel ein eingebettetes Bild)", () => {
  // Vorher (Vorspann vor dem Namen, Rest des Namens unbegrenzt) brauchte eine Zeile mit 160 000 Zeichen 16 Sekunden.
  const anfang = Date.now();
  for (const zeile of ["x".repeat(200000), "token".repeat(40000), "apikey".repeat(30000), "secret=".repeat(30000), "bearer ".repeat(30000), "-----BEGIN A ".repeat(15000)]) {
    assert.deepEqual(pruefeText("lang.txt", zeile), []);
  }
  const lang = "token=" + zeichen(200000, B62, 81);
  assert.equal(pruefeText("lang.txt", lang).length, 1);
  assert.ok(Date.now() - anfang < 3000, `zu langsam: ${Date.now() - anfang} ms`);
});

test("siehtZufaelligAus: Hex ab 32 Zeichen oder gemischt ab 20, ohne Platzhalter-Wörter", () => {
  assert.equal(siehtZufaelligAus(zeichen(32, HEX, 41)), true);
  assert.equal(siehtZufaelligAus(zeichen(31, HEX, 42)), false);
  assert.equal(siehtZufaelligAus(zeichen(20, B62, 43)), true);
  assert.equal(siehtZufaelligAus(zeichen(19, B62, 44)), false);
  assert.equal(siehtZufaelligAus("nur-kleinbuchstaben-und-1234"), false);
  assert.equal(siehtZufaelligAus("NUR_GROSS_UND_ZIFFERN_1234"), false);
  assert.equal(siehtZufaelligAus("aB3" + "Test" + zeichen(20, B62, 45)), false);
  assert.equal(siehtZufaelligAus(zeichen(24, B62, 46) + "=="), true);
});

test("Ausnahmen gelten nur für dieselbe Datei und denselben Wert", () => {
  const wert = zeichen(32, B62, 51);
  const zeile = `const ADMIN_TOKEN = '${wert}';`;
  const ausnahmen = [{ datei: "server-api/x.test.ts", pruefsumme: pruefsumme(wert), grund: "Attrappe im Test" }];
  assert.deepEqual(pruefeText("server-api/x.test.ts", zeile, ausnahmen), []);
  assert.equal(pruefeText("server-api/y.test.ts", zeile, ausnahmen).length, 1, "andere Datei");
  const anders = zeile.replace(wert, zeichen(32, B62, 52));
  assert.equal(pruefeText("server-api/x.test.ts", anders, ausnahmen).length, 1, "anderer Wert");
  assert.match(pruefsumme(wert), /^[0-9a-f]{16}$/);
});

test("AUSNAHMEN: jede Ausnahme hat Datei, Prüfsumme und Grund, und die Datei ist verfolgt", { skip }, () => {
  const verfolgt = new Set(spawnSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8" }).stdout.split("\0"));
  for (const a of AUSNAHMEN) {
    assert.ok(verfolgt.has(a.datei), `Ausnahme für eine Datei, die es nicht gibt: ${a.datei}`);
    assert.match(a.pruefsumme, /^[0-9a-f]{16}$/);
    assert.ok(typeof a.grund === "string" && a.grund.length >= 10, `Ausnahme ohne Grund: ${a.datei}`);
  }
});

test("pruefeRepo liest nur verfolgte Textdateien", { skip: spawnSync("git", ["--version"]).status === 0 ? false : "kein Git" }, (t) => {
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "kb-geheimnisse-"));
  t.after(() => fs.rmSync(ordner, { recursive: true, force: true }));
  const g = (...args) => assert.equal(spawnSync("git", args, { cwd: ordner }).status, 0, `git ${args[0]}`);
  g("init", "-q");
  const schluessel = "AI" + "za" + zeichen(35, B64URL, 61);
  fs.writeFileSync(path.join(ordner, "verfolgt.md"), `Zeile 1\nSchlüssel: ${schluessel}\n`);
  fs.writeFileSync(path.join(ordner, "unverfolgt.md"), `Schlüssel: ${schluessel}\n`);
  fs.writeFileSync(path.join(ordner, "bild.bin"), Buffer.concat([Buffer.from([0x89, 0x50, 0x00]), Buffer.from(schluessel)]));
  fs.mkdirSync(path.join(ordner, "unter ordner"));
  fs.writeFileSync(path.join(ordner, "unter ordner", "ä ö.env"), `GITHUB_TOKEN=${zeichen(40, B62, 62)}\n`);
  g("add", "verfolgt.md", "bild.bin", "unter ordner");
  const { dateien, geprueft, befunde } = pruefeRepo(ordner);
  assert.equal(dateien, 3);
  assert.equal(geprueft, 2, "die Binärdatei wird übersprungen");
  assert.deepEqual(befunde.map((b) => b.meldung).sort(), [
    "unter ordner/ä ö.env:1: langer Wert hinter einem Namen wie token, secret, password, api_key",
    "verfolgt.md:2: Google-Schlüssel",
  ]);
});

test("Befehlszeile: Rückgabe 0 und keine Werte in der Ausgabe", { skip }, () => {
  const r = spawnSync(process.execPath, [path.join(ROOT, "pruefungen", "geheimnisse.mjs")], { cwd: ROOT, encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /^Keine Befunde in \d+ Dateien\.$/m);
});
