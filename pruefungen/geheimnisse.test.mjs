// Tests für die Geheimnis-Prüfung (pruefungen/geheimnisse.mjs, Punkt N1121-1808-a): keine Schlüssel in den
// verfolgten Dateien, und eine Gegenprobe für jede Regel. Die Beispielwerte entstehen erst hier zur Laufzeit;
// stünden sie fertig in dieser Datei, schlüge die Prüfung des Repos bei ihr selbst an.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  AUSNAHMEN,
  MUSTER,
  ROOT,
  imGitOrdner,
  pruefeRepo,
  pruefeText,
  pruefsumme,
  siehtWiePasswortAus,
  siehtZufaelligAus,
  silbenAnteil,
} from "./geheimnisse.mjs";

const skip = imGitOrdner() || process.env.CI ? false : "kein Git-Ordner";
const gitDa = spawnSync("git", ["--version"]).status === 0;

const B62 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const B64URL = B62 + "-_";
const B64 = B62 + "+/";
const HEX = "0123456789abcdef";
const ZIFFERN = "0123456789";

const LANG = "langer Wert hinter einem Namen wie token, secret, password, api_key";
const PW = "Passwort hinter einem Namen wie password, passwort, psk";
const BEARER = "Token hinter Bearer oder Basic";

/**
 * Immer dieselben Zeichen (kleiner Zufallsgenerator mit festem Samen). Hat das Alphabet Groß- und
 * Kleinbuchstaben, steht vorn "aB3", damit Groß, klein und Ziffer sicher drin sind.
 */
function zeichen(n, alphabet = B62, samen = 7) {
  let x = samen >>> 0;
  let s = /[A-Z]/.test(alphabet) && /[a-z]/.test(alphabet) ? "aB3" : "";
  while (s.length < n) {
    x = (Math.imul(x, 1103515245) + 12345) >>> 0;
    s += alphabet[(x >>> 8) % alphabet.length];
  }
  return s;
}

const strich5 = "-".repeat(5);

// Je Beispiel: Zeile, Wert (der nie in einer Meldung stehen darf) und das Muster, das anschlagen muss.
function beispiele() {
  const b = [];
  const dazu = (zeile, wert, muster) => b.push({ zeile, wert, muster });

  // Feste Formen
  const google = "AI" + "za" + zeichen(35, B64URL, 11);
  dazu(`  "apiKey": "${google}",`, google, "Google-Schlüssel");
  const anthropic = "sk-" + "ant-api03-" + zeichen(93, B64URL, 12);
  dazu(`ANTHROPIC_API_KEY=${anthropic}`, anthropic, "Anthropic-Schlüssel");
  const ghp = "gh" + "p_" + zeichen(36, B62, 13);
  dazu(`git clone https://${ghp}@github.com/beispiel/repo.git`, ghp, "GitHub-Token");
  const ghs = "gh" + "s_" + zeichen(36, B62, 14);
  dazu(`Kopie: ${ghs}`, ghs, "GitHub-Token");
  const ghpNachA = "gh" + "p_" + zeichen(36, B62, 15);
  dazu(`https://beispiel.invalid/weiter?ziel=x%3A${ghpNachA}`, ghpNachA, "GitHub-Token");
  const pat = "github" + "_pat_" + zeichen(22, B62, 16) + "_" + zeichen(59, B62, 17);
  dazu(`gh auth login --with-token <<< ${pat}`, pat, "GitHub-Token (fein)");
  for (const art of ["", "RSA ", "EC ", "DSA ", "OPENSSH ", "ENCRYPTED "]) {
    const kopf = `${strich5}BEGIN ${art}PRIVATE KEY${strich5}`;
    dazu(kopf, kopf, "privater Schlüssel");
  }
  const pgp = `${strich5}BEGIN PGP PRIVATE KEY BLOCK${strich5}`;
  dazu(pgp, pgp, "privater Schlüssel");
  // Dienstkonto von Google als JSON: der Schlüssel steht mit \n in einer Zeile.
  const json = `  "private_key": "${strich5}BEGIN PRIVATE KEY${strich5}\\nMIIEv` + zeichen(40, B62, 18) + `\\n",`;
  dazu(json, `${strich5}BEGIN PRIVATE KEY${strich5}`, "privater Schlüssel");
  const geraet = "to" + "k_" + zeichen(32, B64URL, 19);
  dazu(`Gerät gekoppelt: ${geraet}`, geraet, "Geräte-Token");
  const jwt = "ey" + "J" + zeichen(20, B64URL, 20) + ".ey" + "J" + zeichen(40, B64URL, 21) + "." + zeichen(43, B64URL, 22);
  dazu(`ACCESS_TOKEN=${jwt}`, jwt, "JSON Web Token");
  dazu(`  "id_token": "${jwt}",`, jwt, "JSON Web Token");

  // Lange Werte hinter Namen
  const hex = (samen) => zeichen(64, HEX, samen);
  const h = Array.from({ length: 12 }, (_, i) => hex(30 + i));
  dazu(`PICASTAI_ADMIN_TOKEN=${h[0]}`, h[0], LANG);
  dazu(`KUNIBERT_ELTERN_SCHLUESSEL="${h[1].toUpperCase()}"`, h[1].toUpperCase(), LANG);
  const b62 = zeichen(40, B62, 42);
  dazu(`export GITHUB_TOKEN='${b62}'`, b62, LANG);
  const pw24 = zeichen(24, B62, 43);
  dazu(`  password: ${pw24}`, pw24, LANG);
  const pw20 = zeichen(20, B62, 44);
  dazu(`Passwort = "${pw20}"`, pw20, LANG);
  const b64 = zeichen(42, B64, 45) + "==";
  dazu(`client_secret = ${b64}`, b64, LANG);
  const url = zeichen(32, B64URL, 46);
  dazu(`curl "https://beispiel.invalid/hook?token=${url}&x=1"`, url, LANG);
  const camel = zeichen(28, B62, 47);
  dazu(`const elternSchlüssel = \`${camel}\`;`, camel, LANG);
  // Trenner aus Befehlen und Tabellen (Prüfung von PR #234, Befund 1)
  dazu(`kunibert> setze token ${h[2]}`, h[2], LANG);
  dazu(`setx PICASTAI_ADMIN_TOKEN ${h[3]}`, h[3], LANG);
  dazu(`node werkzeug.mjs --token ${h[4]}`, h[4], LANG);
  dazu(`[Environment]::SetEnvironmentVariable("PICASTAI_DEVICE_TOKEN", "${h[5]}", "User")`, h[5], LANG);
  dazu(`| PICASTAI_ADMIN_TOKEN | ${h[6]} |`, h[6], LANG);
  // Ein Punkt am Satzende ist kein Code (Befund 2).
  dazu(`Auf dem Server steht PICASTAI_ADMIN_TOKEN=${h[7]}.`, h[7], LANG);
  dazu(`Das Admin-Token: ${h[8]}. Danach neu starten.`, h[8], LANG);
  // Kurzes Präfix vor Hex (Befund 7)
  const skHex = "sk" + "_" + zeichen(48, HEX, 48);
  dazu(`PAYMENT_API_KEY=${skHex}`, skHex, LANG);

  // Passwörter mit Sonderzeichen oder nur aus Ziffern (Befund 4)
  const wlan = zeichen(20, ZIFFERN, 50);
  dazu(`CONFIG_KB_WIFI_PASSWORD="${wlan}"`, wlan, PW);
  const pwSonder = "Kq7!" + zeichen(10, B62, 51) + "%z9#";
  dazu(`kunibert> setze wlan-passwort "${pwSonder}"`, pwSonder, PW);
  const pwJson = "Rt5$" + zeichen(14, B62, 52) + "&";
  dazu(`  "password": "${pwJson}",`, pwJson, PW);
  const psk = "Wz8@" + zeichen(12, B62, 53) + "*";
  dazu(`psk=${psk}`, psk, PW);
  const kennwort = "Hm2+" + zeichen(11, B62, 54) + "!";
  dazu(`Kennwort: ${kennwort}`, kennwort, PW);

  // Passwort in einer Adresse, Bearer und Basic
  const urlPw = "Mv4!" + zeichen(10, B62, 55) + "%21";
  dazu(`git remote add sicherung https://nutzer:${urlPw}@git.beispiel.invalid/kunibert.git`, urlPw, "Passwort in einer Adresse");
  const bearer = zeichen(40, B64URL, 56);
  dazu(`-H "Authorization: Bearer ${bearer}"`, bearer, BEARER);
  const basic = zeichen(30, B64, 57) + "==";
  dazu(`Authorization: Basic ${basic}`, basic, BEARER);

  // Nachträge aus den Probefällen der Prüfung von PR #234
  const curlPw = zeichen(24, B62, 58);
  dazu(`curl -u admin:${curlPw} https://beispiel.invalid/`, curlPw, "Passwort bei curl -u");
  dazu(`PICASTAI_GOOGLE_TTS_KEY=${h[9].slice(0, 32)}`, h[9].slice(0, 32), LANG);
  const geteilt = zeichen(32, B62, 59);
  dazu(`SHARED_SECRET=${geteilt}`, geteilt, LANG);
  const ya29 = "ya" + "29." + zeichen(80, B64URL, 60);
  dazu(`access_token=${ya29}`, ya29, "Google-Zugangstoken");
  const gocspx = "GOC" + "SPX-" + zeichen(28, B64URL, 61);
  dazu(`"client_secret": "${gocspx}"`, gocspx, "Google-Client-Secret");
  const putty = "PuTTY-" + "User-Key-File-3:";
  dazu(`${putty} ssh-ed25519`, putty, "privater Schlüssel");
  return b;
}

test("keine Schlüssel in den verfolgten Dateien des Repos", { skip }, () => {
  const { dateien, geprueft, befunde } = pruefeRepo();
  assert.ok(dateien > 100 && geprueft > 100, `zu wenige Dateien gelesen (${geprueft} von ${dateien})`);
  assert.deepEqual(
    befunde.map((b) => b.meldung),
    [],
    "Schlüssel, Token oder Passwort gefunden. Den Wert nie in Meldungen, Kommentare oder Commits kopieren; " +
      "einen echten Schlüssel sperrt der Betreiber beim Anbieter. Ist es eine Attrappe: in fester Form (zum " +
      "Beispiel ein Google-Schlüssel) erst zur Laufzeit zusammensetzen, sonst so schreiben, dass sie nicht " +
      "zufällig aussieht (zum Beispiel test-admin-token-1234), oder mit Grund in AUSNAHMEN eintragen " +
      "(node pruefungen/geheimnisse.mjs --pruefsummen; nur für Attrappen, nie für einen echten Wert).",
  );
});

test("Gegenprobe: jede Regel schlägt an", () => {
  const alle = beispiele();
  alle.forEach(({ zeile, muster }, i) => {
    const gefunden = pruefeText("beispiel.txt", zeile).map((b) => b.muster);
    assert.ok(gefunden.includes(muster), `${muster} schlägt bei Beispiel ${i + 1} nicht an (gefunden: ${gefunden.join(", ") || "nichts"})`);
  });
  // Jedes Muster aus MUSTER und jede Regel hat mindestens ein Beispiel.
  const geprueft = new Set(alle.map((b) => b.muster));
  for (const name of [...MUSTER.map((m) => m.name), LANG, PW, BEARER, "Passwort in einer Adresse", "Passwort bei curl -u"]) {
    assert.ok(geprueft.has(name), `kein Beispiel für ${name}`);
  }
});

test("ein Wert wird nur einmal gemeldet, mit dem genaueren Muster", () => {
  const anthropic = "sk-" + "ant-api03-" + zeichen(93, B64URL, 71);
  assert.deepEqual(pruefeText("a.env", `ANTHROPIC_API_KEY=${anthropic}`).map((b) => b.muster), ["Anthropic-Schlüssel"]);
  const google = "AI" + "za" + zeichen(35, B64URL, 72);
  assert.deepEqual(pruefeText("a.md", `Schlüssel: ${google}`).map((b) => b.muster), ["Google-Schlüssel"]);
  const geraet = "to" + "k_" + zeichen(32, B64URL, 73);
  assert.deepEqual(pruefeText("a.md", `Authorization: Bearer ${geraet}`).map((b) => b.muster), ["Geräte-Token"]);
  const jwt = "ey" + "J" + zeichen(20, B64URL, 74) + ".ey" + "J" + zeichen(30, B64URL, 75) + "." + zeichen(43, B64URL, 76);
  assert.deepEqual(pruefeText("a.md", `Authorization: Bearer ${jwt}`).map((b) => b.muster), ["JSON Web Token"]);
  assert.deepEqual(pruefeText("a.env", `PASSWORD="${zeichen(20, ZIFFERN, 77)}"`).map((b) => b.muster), [PW]);
  assert.deepEqual(pruefeText("a.env", `PASSWORD=${zeichen(24, B62, 78)}`).map((b) => b.muster), [LANG]);
  // Zwei verschiedene Werte in einer Zeile: zwei Befunde.
  const zwei = `TOKEN=${zeichen(30, B62, 79)} SECRET=${zeichen(30, B62, 80)}`;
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
      assert.ok(!JSON.stringify(b).includes(wert.slice(-12)), "ein Befund enthält einen Teil des Werts");
    }
  }
});

test("kurze Nennungen, Platzhalter, Attrappen und Code schlagen nicht an", () => {
  const harmlos = [
    // Doku und Arbeitsliste nennen Präfixe mit „…“.
    "Google-Schlüssel (`AIza…`), Anthropic-Schlüssel (`sk-ant-…`), GitHub-Tokens (`ghp_…`, `github_pat_…`)",
    "private Schlüssel (Kopfzeile `-----BEGIN … PRIVATE KEY-----`), Geräte-Tokens (`tok_…`), JWT (`eyJ…`)",
    "ANTHROPIC_API_KEY=sk-ant-...",
    // Zu kurz: eine Stelle weniger als die echte Form.
    "AI" + "za" + zeichen(34, B62, 81) + " ist zu kurz",
    "gh" + "p_" + zeichen(35, B62, 82) + " ist zu kurz",
    // Beispieldateien wie .env.example.
    "ANTHROPIC_API_KEY=",
    "PICASTAI_ADMIN_TOKEN=<openssl rand -hex 32>",
    'PICASTAI_DEVICE_TOKEN="$(openssl rand -hex 32)"',
    "KUNIBERT_ELTERN_SCHLUESSEL=${KUNIBERT_ELTERN_SCHLUESSEL:-}",
    // Attrappen in Tests, wie sie im Repo stehen.
    "const ADMIN_TOKEN = 'test-admin-token-1234567890abcdef';",
    "  PICASTAI_DEVICE_TOKEN: 'geraete-token-fuer-tests-0001',",
    "device_token = 'secret-token-123'",
    'CHECK(kb_settings_value_ok(token, "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"));',
    // Code: Umgebung, Aufrufe, Felder, Zahlen, Bezeichner aus Wörtern.
    "  apiKey: process.env.ANTHROPIC_API_KEY,",
    "const token = crypto.randomBytes(32).toString('base64url');",
    "    max_tokens: 1024,",
    "const apiKey = holeDenApiKeyAusDatei2(pfad);",
    "  token: holeSchluesselAusDatei2024.wert,",
    "const secret = geheimeWerteVomServer2[0];",
    "headers['x-api-key'] = config.anthropicApiKey;",
    "ANTHROPIC_API_KEY: ANTHROPIC_API_KEY_AUS_DER_UMGEBUNG",
    "for (const token of zerlegeInTokens2024Fassung) {",
    // Aus der Prüfung von PR #234: fremder Code, der nicht anschlagen darf.
    "request.passwordPolicyConfig = auth_config_1.PasswordPolicyAuthConfig.buildServerRequest(config.passwordPolicyConfig);",
    "result.passwordHash = utils.toWebSafeBase64(user.passwordHash);",
    "    imdsV2SessionTokenHeaders: imdsV2SessionTokenHeaders,",
    "  apiKey: holeDenApiKeyAusDatei2,",
    "  token: DeviceTokenRecordWithMetaV2;",
    "  password: req.body.password,",
    // Passwort-Namen mit Adressen, Pfaden, Zeiten, Variablen und Text.
    'passwordResetUrl: "https://kunibert.invalid/Neu?Nr=12&x=!"',
    "password_file: /etc/kunibert/geheim/Passwort-2024!.txt",
    "kennwort_geaendert: 2024-11-05T10:00:00Z",
    'password = "${KUNIBERT_PASSWORT_AUS_DER_UMGEBUNG}"',
    'password: "<Passwort aus dem Passwortmanager>"',
    "Das Passwort steht im Passwortmanager, nie im Repo.",
    "WLAN-Passwort: 12345678 (nur ein Beispiel)",
    // Platzhalter, die wie Werte aussehen.
    'api_key = "YourApiKeyGoesHere12345"',
    "password: ChangeMe1234567890Abcdef",
    '"apiKey": "BeispielSchluessel1234567"',
    "GITHUB_TOKEN=xxxxXXXXxxxxXXXX1234xxxx",
    'password: "Test!Passwort2024"',
    // Prüfsummen hinter Namen, die kein Geheimnis meinen.
    '"integrity": "sha512-' + zeichen(86, B64, 83) + '=="',
    "commit " + zeichen(40, HEX, 84),
    // Bearer und Basic mit Variable, Adressen ohne Passwort.
    'curl -H "Authorization: Bearer $PICASTAI_DEVICE_TOKEN" https://beispiel.invalid/',
    "headers: { Authorization: `Bearer ${token}` }",
    "Authorization: Basic ${btoa(nutzer + ':' + kennwort)}",
    "Das ist die basic usage der Schnittstelle.",
    "git clone https://github.com/manuelpicard/picastAI.com.git",
    "https://x-access-token:${GITHUB_TOKEN}@github.com/beispiel/repo.git",
    "curl -u admin:$PICASTAI_ADMIN_TOKEN https://beispiel.invalid/",
    "git push -u origin claude/autopilot-n1121-1808-a-geheimnis-test",
    // Prüfsummen hinter Namen mit Geheimnis-Wort: kein Geheimnis.
    `token_sha256=${zeichen(64, HEX, 104)}`,
    `  tokenSha256: '${zeichen(64, HEX, 105)}',`,
    `sha256_token: ${zeichen(64, HEX, 106)}`,
    `PASSWORD_HASH=${zeichen(64, HEX, 107)}`,
    `schluessel_pruefsumme = "${zeichen(64, HEX, 108)}"`,
    // Firmware: NVS-Schlüssel sind Namen, keine Geheimnisse.
    '    err = nvs_get_str(handle, nvs_key, "kunibert_geraete_token", &laenge);',
  ];
  for (const zeile of harmlos) {
    assert.deepEqual(pruefeText("doku.md", zeile).map((b) => b.muster), [], `schlägt an: ${zeile.slice(0, 50)}`);
  }
});

test("lange Zeilen bleiben schnell (zum Beispiel ein eingebettetes Bild)", () => {
  // Vorher (Vorspann vor dem Namen, Rest des Namens unbegrenzt) brauchte eine Zeile mit 160 000 Zeichen 16 Sekunden.
  const anfang = Date.now();
  const zeilen = [
    "x".repeat(200000),
    "token".repeat(40000),
    "apikey".repeat(30000),
    "secret=".repeat(30000),
    "bearer ".repeat(30000),
    "password ".repeat(25000),
    'passwort="'.repeat(20000),
    "psk=".repeat(50000),
    "https://nutzer:".repeat(15000),
    "eyJ".repeat(60000),
    "eyJ".repeat(30000) + "." + "eyJ".repeat(30000),
    "-----BEGIN A ".repeat(15000),
    "ya29.".repeat(40000),
    "curl -u a:b ".repeat(15000),
    "_key=".repeat(40000),
    "sha256_".repeat(30000) + "token=" + "ab12".repeat(10),
  ];
  for (const zeile of zeilen) assert.deepEqual(pruefeText("lang.txt", zeile), [], zeile.slice(0, 12));
  // Hex: Ein so langer Wert aus B62 enthielte zufällig ein Platzhalter-Wort wie „test“ und gälte als Attrappe.
  assert.equal(pruefeText("lang.txt", "token=" + zeichen(200000, HEX, 85)).length, 1);
  assert.ok(Date.now() - anfang < 4000, `zu langsam: ${Date.now() - anfang} ms`);
});

test("siehtZufaelligAus: Hex ab 32 Zeichen oder gemischt ab 20, ohne Platzhalter und Wörter", () => {
  assert.equal(siehtZufaelligAus(zeichen(32, HEX, 86)), true);
  assert.equal(siehtZufaelligAus(zeichen(31, HEX, 87)), false);
  assert.equal(siehtZufaelligAus("sk_" + zeichen(32, HEX, 88)), true);
  assert.equal(siehtZufaelligAus(zeichen(20, B62, 89)), true);
  assert.equal(siehtZufaelligAus(zeichen(19, B62, 90)), false);
  assert.equal(siehtZufaelligAus("nur-kleinbuchstaben-und-1234"), false);
  assert.equal(siehtZufaelligAus("NUR_GROSS_UND_ZIFFERN_1234"), false);
  assert.equal(siehtZufaelligAus("aB3" + "Test" + zeichen(20, B62, 91)), false);
  assert.equal(siehtZufaelligAus(zeichen(24, B62, 92) + "=="), true);
  assert.equal(siehtZufaelligAus("holeDenApiKeyAusDatei2"), false);
});

test("silbenAnteil trennt Bezeichner aus Wörtern von Zufallswerten", () => {
  for (const w of ["holeDenApiKeyAusDatei2", "imdsV2SessionTokenHeaders", "parseJwtTokenV2Header", "getApiKeyV3ForTenantId"]) {
    assert.ok(silbenAnteil(w) >= 0.7, w);
  }
  for (let samen = 100; samen < 140; samen++) assert.ok(silbenAnteil(zeichen(32, B64URL, samen)) < 0.7, `Samen ${samen}`);
});

test("siehtWiePasswortAus: 16 Ziffern oder vier Zeichenarten, nicht bei Platzhaltern, Pfaden, Adressen und Code", () => {
  assert.equal(siehtWiePasswortAus(zeichen(16, ZIFFERN, 93)), true);
  assert.equal(siehtWiePasswortAus(zeichen(15, ZIFFERN, 94)), false);
  assert.equal(siehtWiePasswortAus("Kq7!" + zeichen(8, B62, 95)), true);
  assert.equal(siehtWiePasswortAus("Kq7_" + zeichen(8, B62, 96)), false, "- und _ zählen nicht als Sonderzeichen");
  assert.equal(siehtWiePasswortAus("kq7!" + zeichen(8, ZIFFERN, 97)), false, "ohne Großbuchstaben");
  assert.equal(siehtWiePasswortAus("Kq7!Test" + zeichen(8, B62, 98)), false, "Platzhalter");
  assert.equal(siehtWiePasswortAus("/etc/Kq7!" + zeichen(8, B62, 99)), false, "Pfad");
  assert.equal(siehtWiePasswortAus("C:\\Nutzer\\Kq7!" + zeichen(4, B62, 100)), false, "Pfad unter Windows");
  assert.equal(siehtWiePasswortAus("https://Kq7!" + zeichen(8, B62, 101)), false, "Adresse");
  assert.equal(siehtWiePasswortAus("${KUNIBERT_PASSWORT_2024!}"), false, "Variable");
  assert.equal(siehtWiePasswortAus("hashPassword(Kq7!x2)"), false, "Aufruf");
  assert.equal(siehtWiePasswortAus("req.body.Password2"), false, "Feld");
});

test("Ausnahmen gelten nur für dieselbe Datei und denselben Wert", () => {
  const wert = zeichen(32, B62, 102);
  const zeile = `const ADMIN_TOKEN = '${wert}';`;
  const ausnahmen = [{ datei: "server-api/x.test.ts", pruefsumme: pruefsumme(wert), grund: "Attrappe im Test" }];
  assert.deepEqual(pruefeText("server-api/x.test.ts", zeile, ausnahmen), []);
  assert.equal(pruefeText("server-api/y.test.ts", zeile, ausnahmen).length, 1, "andere Datei");
  const anders = zeile.replace(wert, zeichen(32, B62, 103));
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

test("pruefeRepo: verfolgte Dateien, UTF-16, Binärdateien und neue Dateien", { skip: gitDa ? false : "kein Git" }, (t) => {
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "kb-geheimnisse-"));
  t.after(() => fs.rmSync(ordner, { recursive: true, force: true }));
  const g = (...args) => assert.equal(spawnSync("git", args, { cwd: ordner }).status, 0, `git ${args[0]}`);
  const schreib = (name, inhalt) => {
    fs.mkdirSync(path.dirname(path.join(ordner, name)), { recursive: true });
    fs.writeFileSync(path.join(ordner, name), inhalt);
  };
  const google = (samen) => "AI" + "za" + zeichen(35, B64URL, samen);
  g("init", "-q");
  schreib("verfolgt.md", `Zeile 1\nSchlüssel: ${google(61)}\n`);
  schreib("unter ordner/ä ö.env", `GITHUB_TOKEN=${zeichen(40, B62, 62)}\n`);
  // Windows PowerShell 5.1 schreibt mit > und Out-File UTF-16 mit Byte-Kennung (Befund 3).
  schreib("ps-le.txt", Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(`a\r\nGITHUB_TOKEN=${zeichen(40, B62, 63)}\r\n`, "utf16le")]));
  schreib("ps-be.txt", Buffer.concat([Buffer.from([0xfe, 0xff]), Buffer.from(`${google(64)}\n`, "utf16le").swap16()]));
  // Binärdatei: feste Formen ja, Namensregeln nein.
  schreib("bild.bin", Buffer.concat([Buffer.from([0x89, 0x50, 0x00, 0x0a]), Buffer.from(`${google(65)}\ntoken=${zeichen(40, B62, 66)}\n`)]));
  schreib(".gitignore", "ignoriert.env\n");
  g("add", "verfolgt.md", "unter ordner", "ps-le.txt", "ps-be.txt", "bild.bin", ".gitignore");
  schreib("neu.md", `Schlüssel: ${google(67)}\n`);
  schreib("ignoriert.env", `GITHUB_TOKEN=${zeichen(40, B62, 68)}\n`);

  const verfolgt = pruefeRepo(ordner);
  assert.equal(verfolgt.dateien, 6);
  assert.equal(verfolgt.geprueft, 6);
  assert.equal(verfolgt.binaer, 1);
  assert.deepEqual(verfolgt.befunde.map((b) => b.meldung).sort(), [
    "bild.bin:2: Google-Schlüssel",
    "ps-be.txt:1: Google-Schlüssel",
    `ps-le.txt:2: ${LANG}`,
    `unter ordner/ä ö.env:1: ${LANG}`,
    "verfolgt.md:2: Google-Schlüssel",
  ]);
  // Mit neuen Dateien (so prüft die Befehlszeile): auch neu.md, nie eine ignorierte Datei.
  const mitNeuen = pruefeRepo(ordner, { mitNeuen: true });
  assert.equal(mitNeuen.dateien, 7);
  assert.deepEqual(mitNeuen.befunde.map((b) => b.meldung).filter((m) => !verfolgt.befunde.some((v) => v.meldung === m)), [
    "neu.md:1: Google-Schlüssel",
  ]);
});

test("Befehlszeile: Rückgabe 0 und keine Werte in der Ausgabe", { skip }, () => {
  const r = spawnSync(process.execPath, [path.join(ROOT, "pruefungen", "geheimnisse.mjs")], { cwd: ROOT, encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /^Keine Befunde in \d+ Dateien(?: \(davon \d+ binär, nur auf feste Formen geprüft\))?\.$/m);
});
