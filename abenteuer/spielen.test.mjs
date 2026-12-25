// Tests für spielen.mjs, den Abspieler am Rechner. Mit ihm liest der Betreiber eine Folge, bevor er sie freigibt.
// Darum startet jeder Test das Programm so wie er: als eigenen Prozess, mit Eingaben über die Tastatur
// (1 bis 3 = Taste, leer = niemand drückt, n = „Noch einmal“, d = „Was Kunibert dabeihat“, t = im Takt drücken).
// Was der Abspieler erzählt, muss dasselbe sein, was vorlesen.mjs --nur-gehoert für denselben Weg zeigt: Das eine liest
// der Betreiber, das andere hören Lektorat und Hörprobe. vorlesen.mjs ist seinerseits gegen wege() geprüft
// (vorlesen.test.mjs), und die Firmware gegen folge.mjs (karte.test.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { chmodSync, cpSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, delimiter, join } from "node:path";
import { fileURLToPath } from "node:url";
import { alleFolgen, ladeFolge, ladeStaffel, staffeln, staffelOrte, mitnehmenVor, letzterVersuch, behaltenWoerter, tageGeplant, STAFFEL_DATEI, FOLGEN_ORDNER, pruefeStaffel, wege, merkbar, beginne, schritt, wissenVor, tagBeenden, titelSatz, leererStand, werIstDran, SIEG, TASTEN, TAKT, WARTEN } from "./folge.mjs";
import { vorlese } from "./vorlesen.mjs";
import { spielBefehl, DABEI_ANFANG, werEntscheidet, ZWEITER_DRUCK_SATZ, MENUE_HINWEIS_SATZ, KEIN_NEUER_TAG_SATZ } from "./ton.mjs";
import { alleTastenklaenge } from "./tastenklang.mjs";
import { staffel as staffel5, folge as folge5, NACHFRAGE } from "./test-folge-format-5.mjs";

const SPIELEN = fileURLToPath(new URL("./spielen.mjs", import.meta.url));
const kopie = (o) => JSON.parse(JSON.stringify(o));
const GROSS = (t) => `${t[0].toUpperCase()}${t.slice(1)}`;
const ordner = mkdtempSync(join(tmpdir(), "kunibert-spielen-"));
test.after(() => rmSync(ordner, { recursive: true, force: true }));

// --- Die Staffeln, die gespielt werden ---

/** Die echte Staffel 1, so wie der Betreiber sie spielt (mit --staffel 1: Gibt es später Staffel 2, bleibt der Test bei 1). Jede neue Folge läuft hier von selbst mit. */
const echt = (() => {
  const staffel = ladeStaffel();
  const alle = alleFolgen().map(ladeFolge);
  return { nummer: 1, staffel, folgen: staffel.folgen.map((id) => alle.find((f) => f.id === id)), schalter: ["--staffel", "1"] };
})();

/**
 * Jede spätere Staffel, zu der es Folgen gibt, in einem eigenen Ordner (--wurzel): So zählt kein Stand mit, den der
 * Betreiber beim Spielen neben die echten Dateien gelegt hat. Bis 22.12.2026 lief hier nur Staffel 1.
 */
const spaetere = staffeln().filter((n) => n > 1 && ladeStaffel(staffelOrte(n).staffel).folgen?.length).map((n) => {
  const wurzel = mkdtempSync(join(ordner, "wurzel-"));
  for (const k of staffeln()) for (const teil of ["staffel", "folgen"]) if (existsSync(staffelOrte(k)[teil])) cpSync(staffelOrte(k)[teil], staffelOrte(k, wurzel)[teil], { recursive: true });
  const staffel = ladeStaffel(staffelOrte(n).staffel);
  const alle = alleFolgen(staffelOrte(n).folgen).map(ladeFolge);
  return { nummer: n, staffel, folgen: staffel.folgen.map((id) => alle.find((f) => f.id === id)), mitgenommen: mitnehmenVor(n), schalter: ["--wurzel", wurzel, "--staffel", String(n)] };
});

/** Eine Test-Staffel als Dateien, für die Schalter --staffel-datei und --folgen. */
function alsDateien(staffel, folgen) {
  const basis = mkdtempSync(join(ordner, "staffel-"));
  mkdirSync(join(basis, "folgen"));
  writeFileSync(join(basis, "staffel.json"), JSON.stringify(staffel));
  for (const f of folgen) writeFileSync(join(basis, "folgen", `${f.id}.json`), JSON.stringify(f));
  return { staffel, folgen, schalter: ["--staffel-datei", join(basis, "staffel.json"), "--folgen", join(basis, "folgen")] };
}

/** Karte Format 5: Wahl mit und ohne eigene Nachfrage, Absätze nur bei Gute Nacht, Weiche, ein Ding zum Dabeihaben. */
const format5 = alsDateien(staffel5, [folge5]);

// Im Takt drücken gibt es in den echten Folgen erst an Tag 6. Diese kleine Folge hat einen Takt, danach eine Wahl mit
// zwei Tasten, deren letzter Absatz einen Klang hat. Nur für diesen Test; die Sätze sind Platzhalter.
const STAFFEL_TAKT = {
  id: "test-takt",
  titel: "Test für den Takt im Abspieler",
  folgen: ["001-takt"],
  figuren: { kunibert: "Kunibert" },
  klaenge: { wind: "Wind", bruellen: "Brüllen" },
  wissen: { frueh: "Kunibert ist zu früh gerannt.", genau: "Kunibert ist im richtigen Moment gerannt.", spaet: "Kunibert hat zu lange gewartet.", stein: "Kunibert hat einen Stein eingesteckt." },
  dabei: [{ wenn: "stein", text: "Ein Stein." }],
};
const FOLGE_TAKT = {
  id: "001-takt", titel: "Der richtige Moment", freigabe: "entwurf", start: "fels",
  knoten: {
    fels: {
      text: ["Kunibert hockte hinter dem Felsen."],
      weiter: "spaet",
      takt: {
        frage: "Wann rennt Kunibert los? Drück, wenn es so weit ist.",
        vorher: { text: "Der Wind pfiff. „Noch nicht“, dachte Kunibert.", stimmen: ["kunibert"], klang: "wind" },
        fenster: { text: "Jetzt brüllte der Drache.", klang: "bruellen" },
        frueh: "frueh",
        ziel: "genau",
      },
    },
    frueh: { text: ["Er rannte zu früh los."], merkt: "frueh", weiter: "hang" },
    genau: { text: ["Er rannte mitten im Brüllen los."], merkt: "genau", weiter: "hang" },
    spaet: { text: ["Er wartete zu lange."], merkt: "spaet", weiter: "hang" },
    hang: {
      text: ["Am Hang lag ein Stein.", { text: "Der Wind pfiff wieder.", klang: "wind" }],
      frage: "Was soll Kunibert tun?",
      ohne_wahl: "schild",
      wahl: { schwert: { sagt: "Den Stein einstecken.", ziel: "abend", merkt: "stein" }, schild: { sagt: "Den Stein liegen lassen.", ziel: "abend" } },
      warten: { ziel: "gewartet" },
    },
    gewartet: { text: ["Kunibert wartete ab. Der Stein blieb liegen."], weiter: "abend" },
    abend: { text: ["Am Abend schlief Kunibert ein."], ende: true },
  },
};
const takt = alsDateien(STAFFEL_TAKT, [FOLGE_TAKT]);

// --- Starten, eingeben, lesen ---

let nummer = 0;
/** Eine neue Stand-Datei; mit "stand" schon geschrieben, sonst gibt es sie noch nicht. */
function standDatei(stand) {
  const datei = join(ordner, `stand-${nummer++}.json`);
  if (stand) writeFileSync(datei, JSON.stringify(stand));
  return datei;
}

/** Startet spielen.mjs, tippt die Eingabe und wartet auf das Ende: { status, stdout, stderr }. */
function starte(args, eingabe = "", env = {}) {
  return new Promise((fertig, fehler) => {
    const kind = spawn(process.execPath, [SPIELEN, ...args], { env: { ...process.env, ...env } });
    let stdout = "";
    let stderr = "";
    kind.stdout.setEncoding("utf8").on("data", (d) => { stdout += d; });
    kind.stderr.setEncoding("utf8").on("data", (d) => { stderr += d; });
    kind.on("error", fehler);
    kind.on("close", (status) => fertig({ status, stdout, stderr }));
    kind.stdin.on("error", () => {}); // das Programm darf enden, bevor alles getippt ist (zum Beispiel bei einem Fehler)
    kind.stdin.end(eingabe);
  });
}

/** Viele Läufe, aber nie mehr als acht Prozesse zugleich. */
async function nacheinander(aufgaben, tu) {
  for (let i = 0; i < aufgaben.length; i += 8) await Promise.all(aufgaben.slice(i, i + 8).map(tu));
}

// So tippt man einen Weg: Eine Taste zweimal (ansagen, entscheiden), zweimal leer fürs Abwarten (Nachfrage, abwarten).
// Beim Takt: t nach dem ersten Stück ist zu früh, t nach dem zweiten ist im Takt, zweimal leer ist abgewartet.
const DRUCK = { [WARTEN]: "\n\n", [TAKT.frueh]: "t\n", [TAKT.ziel]: "\nt\n", [TAKT.weiter]: "\n\n" };
TASTEN.forEach((t, i) => { DRUCK[t] = `${i + 1}\n${i + 1}\n`; });
const tippe = (tasten) => tasten.map((t) => DRUCK[t]).join("");

const ANSAGE = new RegExp(`^  (${TASTEN.map(GROSS).join("|")}): `);
const NIEMAND = " (Niemand hat gedrückt. Noch einmal leer: Kunibert wartet ab.)";

/**
 * Was spielen.mjs ausgegeben hat, als Spur: ["T", Text] (Absatz, Frage oder fester Satz des Erzählers),
 * ["A", Ansage], ["N", Nachfrage], ["W"] (Kunibert wartet ab), ["V", Taste] (Kunibert nimmt die vorgemerkte Taste),
 * ["X", Ausgang im Takt], ["K", Klang], ["D", ein Ding].
 * Bedienhinweise (welche Tasten es gibt) gehören nicht dazu. Die beiden Bedienhilfen des Erzählers (seit Karte Format 8:
 * „Drück noch einmal …“, Hinweis auf das Menü) stehen nicht in der Spur, sondern in "hilfen": Sie gehören nicht zur
 * Geschichte, und vorlesen.mjs zeigt sie nicht.
 */
function lies(stdout) {
  const zeilen = stdout.split("\n").map((z) => z.replace(/^(> )+/, "")); // "> " ist die Eingabezeile
  const kopf = zeilen.findIndex((z) => /^Tag [0-9]+: /.test(z));
  const schluss = zeilen.indexOf("Was Kunibert jetzt weiß:");
  const spur = [];
  const hilfen = [];
  // Die Tagesansage („Es ist Herbst im Tal. Tag eins: …“) steht gleich unter dem Kopf. vorlesen.mjs hat sie nicht; sie kommt extra.
  let erste = kopf + 1;
  while (erste < zeilen.length && !zeilen[erste].trim()) erste++;
  const tagesansage = /^(?:.*[.,] )?Tag [a-zäöüß]+: /.test(zeilen[erste] ?? "") ? zeilen[erste] : null;
  for (const z of zeilen.slice(tagesansage ? erste + 1 : kopf + 1, schluss < 0 ? undefined : schluss)) {
    if (!z.trim() || z.startsWith("  Tasten: ") || z.startsWith("  (t oder 1 bis 3 = jetzt drücken")) continue;
    if (z.trim() === ZWEITER_DRUCK_SATZ || z.trim() === MENUE_HINWEIS_SATZ) { hilfen.push(z.trim()); continue; }
    let v;
    if ((v = /^ {2}\(Niemand drückt mehr: Kunibert nimmt (\S+), /.exec(z))) { spur.push(["V", v[1]]); continue; }
    if (z.startsWith("  (Klang: ")) spur.push(["K", z.slice("  (Klang: ".length, -1)]);
    else if (z.startsWith("  → ")) spur.push(["X", z.slice(4)]);
    else if (z === "  (Niemand drückt: Kunibert wartet ab.)") spur.push(["W"]);
    else if (ANSAGE.test(z)) spur.push(["A", z.trim()]);
    else if (z.startsWith("  ")) spur.push(["D", z.trim()]);
    else if (z.endsWith(NIEMAND)) spur.push(["N", z.slice(0, -NIEMAND.length)]);
    else spur.push(["T", z]);
  }
  return { kopf: zeilen[kopf], tagesansage, spur, hilfen, weiss: schluss < 0 ? null : zeilen.slice(schluss + 1).filter((z) => z.startsWith("  - ")).map((z) => z.slice(4)) };
}

/** Dieselbe Spur aus den Zeilen von vorlese(…, { nurGehoert: true }). Klänge und Dinge zeigt vorlesen.mjs nicht. */
function spurVon(zeilen) {
  const spur = [];
  for (const z of zeilen) {
    let m;
    if ((m = /^(?:FRAGE|TAKT): (.*)$/.exec(z)) || (m = /^ {2}\((?:vorher|Fenster)\) (.*)$/.exec(z))) spur.push(["T", m[1]]);
    else if (ANSAGE.test(z)) spur.push(["A", z.trim()]);
    else if ((m = /^→ Niemand drückt\. Der Erzähler fragt (?:nach|noch einmal): (.*)$/.exec(z))) spur.push(["N", m[1]]);
    else if (z === "→ Wieder drückt niemand.") spur.push(["W"]);
    else if ((m = /^→ (?:Wieder drückt niemand|Gute Nacht: Niemand muss drücken)\. Der Erzähler sagt: (.*)$/.exec(z))) spur.push(["T", m[1]]);
    else if ((m = /^→ (zu früh|im Takt) gedrückt$/.exec(z))) spur.push(["X", m[1]]);
    else if (z === "→ niemand drückt, abgewartet") spur.push(["X", "abgewartet"]);
    else if (z.startsWith("→ gedrückt: ")) continue;
    else if (z.startsWith("→ ")) assert.fail(`Diese Zeile von vorlesen.mjs kennt der Test nicht: ${z}`);
    else for (const teil of z.split("\n")) if (teil.trim()) spur.push(["T", teil]); // lies() liest zeilenweise
  }
  return spur;
}

const ohne = (spur, ...arten) => spur.filter(([art]) => !arten.includes(art));
const kopfzeile = (tag, folge) => `Tag ${tag}: ${folge.titel}${folge.freigabe === "entwurf" ? " (Entwurf, nicht freigegeben)" : ""}`;

/**
 * Spielt einen Weg in spielen.mjs und vergleicht ihn mit vorlesen.mjs: was erzählt wird, was im Stand steht und was
 * Kunibert am Ende weiß. "davor" ist der Stand der Tage davor.
 */
async function vergleiche(quelle, tag, tasten, davor, { guteNacht = false, mehr = [] } = {}) {
  const folge = quelle.folgen[tag - 1];
  const vorher = [...wissenVor(davor, folge.id)];
  const wo = `${folge.id} [${tasten.join(",")}] nach [${vorher.join(",")}]${guteNacht ? ", Gute Nacht" : ""}`;
  const datei = standDatei(davor);
  const lauf = await starte([...quelle.schalter, "--tag", String(tag), "--stand", datei, ...(guteNacht ? ["--gute-nacht"] : []), ...mehr], guteNacht ? "" : tippe(tasten));
  assert.equal(lauf.status, 0, `${wo}: ${lauf.stderr}`);
  const gelesen = lies(lauf.stdout);
  const weg = vorlese(folge, guteNacht ? [] : tasten, vorher, { nurGehoert: true, guteNacht });
  assert.equal(gelesen.kopf, kopfzeile(tag, folge), wo);
  assert.equal(gelesen.tagesansage, titelSatz(quelle.staffel, folge), `${wo}: Tagesansage`);
  assert.deepEqual(ohne(gelesen.spur, "K"), spurVon(weg.zeilen), wo);
  // Der Stand: die Tage davor wie vorher, dieser Tag mit dem, was Kunibert heute gemerkt hat. Nichts sonst. Nur wenn der
  // letzte Tag der Staffel ohne Sieg endet, steht das Gelernte auch beim Tag davor (Karte Format 12).
  const versuch = letzterVersuch(quelle.staffel, quelle.folgen, quelle.nummer ? tageGeplant(quelle.nummer) : 0);
  const soll = { tage: { ...davor.tage, [folge.id]: weg.heute } };
  const gestern = quelle.folgen[tag - 2]?.id;
  if (folge.id === versuch && gestern && !Object.values(soll.tage).flat().includes(SIEG)) {
    const behalten = behaltenWoerter(quelle.folgen, versuch);
    soll.tage[gestern] = [...new Set([...davor.tage[gestern], ...weg.heute.filter((w) => behalten.includes(w))])].sort();
  }
  const stand = JSON.parse(readFileSync(datei, "utf8"));
  assert.deepEqual(stand, soll, wo);
  assert.deepEqual([...gelesen.weiss].sort(), [...new Set([...vorher, ...weg.heute])].map((w) => quelle.staffel.wissen[w]).sort(), wo);
  return { gelesen, weg };
}

/** Die Tage davor: einmal hat Kunibert nichts gemerkt, einmal alles, was diese Tage hergeben. */
function staendeDavor(quelle, tag) {
  const davor = quelle.folgen.slice(0, tag - 1);
  const nichts = { tage: Object.fromEntries(davor.map((f) => [f.id, []])) };
  const alles = { tage: Object.fromEntries(davor.map((f) => [f.id, [...merkbar(f)].sort()])) };
  return davor.some((f) => merkbar(f).size) ? [nichts, alles] : [nichts];
}

/**
 * Was ein Weg berührt: je Knoten "<Knoten>:<Taste oder Ausgang>" (mit folge.mjs nachgegangen) und jede Zeile, die man
 * auf ihm hört. So zählt auch ein Absatz mit, den nur hört, wer am selben Tag vorher etwas Bestimmtes gemerkt hat.
 */
function schritte(folge, tasten, vorher) {
  const lauf = beginne(folge, vorher);
  const rest = [...tasten];
  const aus = [];
  while (!folge.knoten[lauf.name].ende) {
    const k = folge.knoten[lauf.name];
    const taste = k.wahl || k.takt ? rest.shift() : undefined;
    aus.push(`${lauf.name}:${taste ?? ""}`);
    schritt(lauf, taste);
  }
  return [...aus, ...vorlese(folge, tasten, vorher, { nurGehoert: true }).zeilen];
}

/**
 * Welche Wege gespielt werden. Bis 24 alle. Bei mehr (jeder Start von spielen.mjs kostet Zeit): zuerst so viele, dass
 * jeder Knoten mit jeder Taste, mit dem Abwarten und mit jedem Ausgang im Takt mindestens einmal dran ist und jede
 * Zeile, die man an diesem Tag hören kann, mindestens einmal erzählt wird; dann aufgefüllt bis 24, verteilt über alle
 * Wege. Immer dieselben, damit ein roter Test rot bleibt.
 */
function auswahl(folge, alle, vorher, hoechstens = 24) {
  if (alle.length <= hoechstens) return alle;
  const gesehen = new Set();
  const dabei = new Set();
  alle.forEach((w, i) => {
    const neu = schritte(folge, w.tasten, vorher).filter((s) => !gesehen.has(s));
    if (neu.length) dabei.add(i);
    for (const s of neu) gesehen.add(s);
  });
  for (let i = 0; i < alle.length && dabei.size < hoechstens; i++) dabei.add((i * 7919) % alle.length);
  return [...dabei].sort((a, b) => a - b).map((i) => alle[i]);
}

async function alleWege(quelle, { hoechstens = 24 } = {}) {
  assert.deepEqual(pruefeStaffel(quelle.staffel, quelle.folgen, { mitgenommen: quelle.mitgenommen }), []);
  const aufgaben = [];
  quelle.folgen.forEach((folge, i) => {
    for (const davor of staendeDavor(quelle, i + 1)) {
      const vorher = [...wissenVor(davor, folge.id)];
      const wegeHier = wege(folge, vorher);
      assert.ok(wegeHier.length > 0, folge.id);
      const gewaehlt = auswahl(folge, wegeHier, vorher, hoechstens);
      const ueberall = (liste) => new Set(liste.flatMap((w) => schritte(folge, w.tasten, vorher)));
      assert.deepEqual(ueberall(gewaehlt), ueberall(wegeHier), `${folge.id}: Die Auswahl lässt keinen Knoten, keine Taste, kein Abwarten und keine hörbare Zeile aus`);
      for (const w of gewaehlt) aufgaben.push({ tag: i + 1, tasten: w.tasten, davor });
    }
  });
  await nacheinander(aufgaben, (a) => vergleiche(quelle, a.tag, a.tasten, a.davor));
  return aufgaben.length;
}

// --- Die Tests ---

test("spielen.mjs erzählt jeden Weg der echten Folgen wie vorlesen.mjs --nur-gehoert: mit Tasten, mit Abwarten, mit und ohne Vorwissen", async () => {
  const zahl = await alleWege(echt);
  assert.ok(zahl >= echt.folgen.length);
});

test("spielen.mjs erzählt auch die Folgen der späteren Staffeln wie vorlesen.mjs: jede Taste, jedes Abwarten und jede hörbare Zeile einmal", async () => {
  for (const s of spaetere) assert.ok(await alleWege(s, { hoechstens: 1 }) >= s.folgen.length, `Staffel ${s.nummer}`);
});

test("spielen.mjs mit einer anderen Staffel: Nachfrage je Wahl, Weiche, und im Takt zu früh, im Takt, abgewartet", async () => {
  await alleWege(format5);
  assert.equal(await alleWege(takt), 9, "drei Ausgänge im Takt mal Schwert, Schild und Abwarten");
  // Was man im Takt liest: die Frage, das erste Stück, nur ohne frühen Druck das Fenster, dann der Ausgang.
  const k = FOLGE_TAKT.knoten.fels.takt;
  const frueh = await vergleiche(takt, 1, [TAKT.frueh, "schild"], leererStand());
  assert.deepEqual(frueh.gelesen.spur.slice(1, 5), [["T", k.frage], ["K", "Wind"], ["T", k.vorher.text], ["X", "zu früh"]], "wer zu früh drückt, hört das Fenster nicht mehr");
  const genau = await vergleiche(takt, 1, [TAKT.ziel, "schild"], leererStand());
  assert.deepEqual(genau.gelesen.spur.slice(1, 7), [["T", k.frage], ["K", "Wind"], ["T", k.vorher.text], ["K", "Brüllen"], ["T", k.fenster.text], ["X", "im Takt"]]);
  assert.deepEqual(genau.weg.heute, ["genau"]);
  // Am Gerät zählt im Takt jede der drei Tasten, nicht nur ein bestimmter Buchstabe.
  for (const taste of ["T", "1", "2", "3"]) {
    const e = await starte([...takt.schalter, "--neu", "--stand", standDatei()], `\n${taste}\n`);
    assert.ok(lies(e.stdout).spur.some(([art, text]) => art === "X" && text === "im Takt"), taste);
  }
});

test("spielen.mjs --gute-nacht: niemand tippt, Kunibert entscheidet selbst, und der Tag klingt wie bei vorlesen.mjs --gute-nacht", async () => {
  const aufgaben = [];
  for (const quelle of [echt, format5, takt]) quelle.folgen.forEach((_, i) => { for (const davor of staendeDavor(quelle, i + 1)) aufgaben.push({ quelle, tag: i + 1, davor }); });
  await nacheinander(aufgaben, async ({ quelle, tag, davor }) => {
    const { gelesen } = await vergleiche(quelle, tag, [], davor, { guteNacht: true });
    assert.ok(!gelesen.spur.some(([art]) => art === "N" || art === "W" || art === "A"), "bei Gute Nacht fragt niemand nach, und niemand wartet ab");
  });
});

test("spielen.mjs: n wiederholt den letzten Absatz mit seinem Klang und die Frage, d nennt, was Kunibert dabeihat; danach sagt die Taste wieder nur an", async () => {
  // Am Hang: n, d (nichts dabei), 1 (Ansage), n, 1 (wieder nur Ansage), 1 (entschieden: Stein), und der Tag geht zu Ende.
  const hang = FOLGE_TAKT.knoten.hang;
  const lauf = await starte([...takt.schalter, "--neu", "--stand", standDatei()], `${tippe([TAKT.ziel])}n\nd\n1\nn\n1\n1\n`);
  assert.equal(lauf.status, 0, lauf.stderr);
  const nochEinmal = [["K", "Wind"], ["T", hang.text[1].text], ["T", hang.frage]];
  const ansage = ["A", `Schwert: ${hang.wahl.schwert.sagt}`];
  const spur = lies(lauf.stdout).spur;
  const abHang = spur.slice(spur.findIndex(([, text]) => text === hang.text[0]));
  assert.deepEqual(abHang, [
    ["T", hang.text[0]], ...nochEinmal, // der Knoten selbst
    ...nochEinmal, // n
    ["T", DABEI_ANFANG], ["T", hang.frage], // d: Kunibert hat noch nichts gefunden
    ansage,
    ...nochEinmal, // n
    ansage, // nach n zählt der erste Druck wieder als Ansage
    ["T", FOLGE_TAKT.knoten.abend.text[0]],
  ]);
  // Mit der Kreide vom Tor (Laterne) nennt d am Brunnen ein Ding, und n wiederholt dort den letzten erzählten Absatz.
  const brunnen = folge5.knoten.brunnen;
  const f5 = await starte([...format5.schalter, "--neu", "--stand", standDatei()], `${tippe(["laterne"])}d\nn\n${tippe(["laterne"])}`);
  assert.equal(f5.status, 0, f5.stderr);
  const spur5 = lies(f5.stdout).spur;
  const abFrage = spur5.slice(spur5.findIndex(([, text]) => text === brunnen.frage) + 1);
  assert.deepEqual(abFrage.slice(0, 5), [["T", DABEI_ANFANG], ["D", staffel5.dabei[0].text], ["T", brunnen.frage], ["T", brunnen.text[2].text], ["T", brunnen.frage]]);
});

test("spielen.mjs: der Stand geht von Tag zu Tag mit; ein abgebrochener Tag wird nicht gespeichert; ein alter Tag lässt die späteren verfallen", async () => {
  const datei = standDatei();
  let stand = leererStand();
  for (const [i, folge] of echt.folgen.entries()) {
    // Ohne --tag kommt die nächste Folge, mit dem Wissen aus der Datei. Gespielt wird der Weg, der am meisten bringt, am
    // liebsten den Sieg (ohne ihn käme der letzte Tag wieder).
    const vorher = [...wissenVor(stand, folge.id)];
    const bringt = (w) => w.heute.length + (w.heute.includes("sieg") ? 100 : 0);
    const weg = wege(folge, vorher).reduce((a, b) => (bringt(b) > bringt(a) ? b : a));
    const lauf = await starte([...echt.schalter, "--stand", datei, ...(i === 0 ? ["--neu"] : [])], tippe(weg.tasten));
    assert.equal(lauf.status, 0, lauf.stderr);
    const gelesen = lies(lauf.stdout);
    assert.equal(gelesen.kopf, kopfzeile(i + 1, folge));
    assert.deepEqual(ohne(gelesen.spur, "K"), spurVon(vorlese(folge, weg.tasten, vorher, { nurGehoert: true }).zeilen), `Tag ${i + 1} mit dem Wissen der Tage davor`);
    stand = JSON.parse(readFileSync(datei, "utf8"));
    assert.deepEqual(Object.keys(stand.tage), echt.staffel.folgen.slice(0, i + 1));
    assert.deepEqual(stand.tage[folge.id], weg.heute);
  }
  const gespeichert = readFileSync(datei, "utf8");
  const fertig = await starte([...echt.schalter, "--stand", datei]);
  assert.equal(fertig.status, 0, fertig.stderr);
  assert.match(fertig.stdout, /Alle Folgen sind gespielt/);
  // Wie am Gerät (Karte Format 9): Der Erzähler sagt, dass im Buch kein neuer Tag da ist, und danach, wie man zum Menü
  // kommt.
  assert.ok(fertig.stdout.includes(`${KEIN_NEUER_TAG_SATZ}\n${MENUE_HINWEIS_SATZ}\n`), "der Satz für „kein neuer Tag“, dann der Hinweis");
  // Mitten im Tag ist die Eingabe zu Ende: Der Tag zählt nicht, die Datei bleibt, wie sie war.
  const abgebrochen = await starte([...echt.schalter, "--stand", datei, "--tag", "1"], "1\n");
  assert.equal(abgebrochen.status, 0, abgebrochen.stderr);
  assert.match(abgebrochen.stdout, /Eingabe zu Ende, der Tag ist nicht gespeichert/);
  assert.equal(readFileSync(datei, "utf8"), gespeichert);
  // Tag 1 noch einmal, diesmal drückt niemand: Sein Wissen ersetzt das alte, und die späteren Tage verfallen.
  const still = wege(echt.folgen[0], []).find((w) => w.tasten.every((t) => t === WARTEN || t === TAKT.weiter));
  const wieder = await starte([...echt.schalter, "--stand", datei, "--tag", "1"], tippe(still.tasten));
  assert.equal(wieder.status, 0, wieder.stderr);
  assert.deepEqual(JSON.parse(readFileSync(datei, "utf8")), { tage: { [echt.folgen[0].id]: still.heute } });
});

test("spielen.mjs: vertippte Eingaben und Windows-Zeilenenden ändern nichts; mit --spieler sagt der Erzähler vor jeder Frage, wer entscheidet", async () => {
  // Die Test-Folge hat keinen Takt: Dort bedeutet auch ein t an keiner Stelle etwas.
  const tasten = ["schild", WARTEN];
  const soll = spurVon(vorlese(folge5, tasten, [], { nurGehoert: true }).zeilen);
  // Vor jeder Zeile etwas, das an einer Wahl nichts bedeutet. Zwischen zwei Drücken derselben Taste bleibt die Ansage gemerkt.
  const vertippt = tippe(tasten).split("\n").slice(0, -1).map((z) => `x\n4\n0\nt\n${z}\n`).join("");
  for (const [name, eingabe] of [["vertippt", vertippt], ["Windows", tippe(tasten).replaceAll("\n", "\r\n")]]) {
    const lauf = await starte([...format5.schalter, "--neu", "--stand", standDatei()], eingabe);
    assert.equal(lauf.status, 0, `${name}: ${lauf.stderr}`);
    assert.deepEqual(ohne(lies(lauf.stdout).spur, "K"), soll, name);
  }
  // Drei Spieler am ersten echten Tag: dieselbe Spur, dazu vor jeder Frage der Satz, wer entscheidet, reihum.
  const tag1 = echt.folgen[0];
  const weg = wege(tag1, []).find((w) => w.tasten.includes(WARTEN) && w.tasten.some((t) => TASTEN.includes(t)));
  const zuDritt = await starte([...echt.schalter, "--tag", "1", "--neu", "--spieler", "3", "--stand", standDatei()], tippe(weg.tasten));
  assert.equal(zuDritt.status, 0, zuDritt.stderr);
  const gelesen = ohne(lies(zuDritt.stdout).spur, "K");
  const wer = TASTEN.map(werEntscheidet);
  assert.deepEqual(gelesen.filter(([, text]) => !wer.includes(text)), spurVon(vorlese(tag1, weg.tasten, [], { nurGehoert: true }).zeilen));
  // Ein Ausgang im Takt zählt beim Reihum mit, hat aber keine Frage an einen Träger.
  const soll3 = weg.tasten.flatMap((t, i) => (Object.values(TAKT).includes(t) ? [] : [werEntscheidet(werIstDran(i))]));
  assert.deepEqual(gelesen.filter(([, text]) => wer.includes(text)).map(([, text]) => text), soll3);
  assert.ok(new Set(soll3).size > 1, "der Weg hat mehr als eine Wahl, sonst zeigt er kein Reihum");
});

test("spielen.mjs: Bedienhilfen wie am Gerät (Karte Format 8): „Drück noch einmal“, die vorgemerkte Taste, der Hinweis auf das Menü", async () => {
  const [tag1, tag2, tag3] = echt.folgen;
  // Einmal Schild, dann zweimal leer: Nachfrage, dann nimmt Kunibert den Schild (statt abzuwarten). Danach drückt niemand mehr.
  const datei = standDatei();
  const einmal = await starte([...echt.schalter, "--stand", datei, "--neu"], `2\n${"\n".repeat(60)}`);
  assert.equal(einmal.status, 0, einmal.stderr);
  const gelesen = lies(einmal.stdout);
  const v = gelesen.spur.findIndex(([art]) => art === "V");
  assert.deepEqual(gelesen.spur[v], ["V", "Schild"]);
  assert.equal(gelesen.spur[v - 1][0], "N", "erst die Nachfrage");
  assert.ok(gelesen.spur.slice(0, v).every(([art]) => art !== "W"), "an dieser Wahl wartet Kunibert nicht ab");
  // Der Stand ist der Weg mit dem Schild an der ersten Wahl, danach überall abgewartet.
  const lauf = beginne(tag1);
  while (!tag1.knoten[lauf.name].wahl) schritt(lauf);
  schritt(lauf, "schild");
  while (!tag1.knoten[lauf.name].ende) schritt(lauf, undefined, { ohneWahl: true });
  assert.deepEqual(JSON.parse(readFileSync(datei, "utf8")), tagBeenden(leererStand(), lauf));
  // Nach der einen Ansage „Drück noch einmal …“, am Ende von Tag 1 der Hinweis auf das Menü.
  assert.deepEqual(gelesen.hilfen, [ZWEITER_DRUCK_SATZ, MENUE_HINWEIS_SATZ]);
  // Wer bestätigt, hört den Satz danach nicht mehr: am ganzen Tag 2 nur nach der ersten Ansage. Auch nach Tag 2 der Hinweis.
  const weg2 = wege(tag2, wissenVor(JSON.parse(readFileSync(datei, "utf8")), tag2.id)).find((w) => w.tasten.filter((t) => TASTEN.includes(t)).length >= 2);
  const zwei = await starte([...echt.schalter, "--stand", datei], tippe(weg2.tasten));
  assert.equal(zwei.status, 0, zwei.stderr);
  assert.deepEqual(lies(zwei.stdout).hilfen, [ZWEITER_DRUCK_SATZ, MENUE_HINWEIS_SATZ]);
  // Tag 3: kein Hinweis mehr.
  const weg3 = wege(tag3, wissenVor(JSON.parse(readFileSync(datei, "utf8")), tag3.id)).find((w) => w.tasten.some((t) => TASTEN.includes(t)));
  const drei = await starte([...echt.schalter, "--stand", datei], tippe(weg3.tasten));
  assert.equal(drei.status, 0, drei.stderr);
  assert.deepEqual(lies(drei.stdout).hilfen, [ZWEITER_DRUCK_SATZ]);
  // Tag 1 noch einmal (schon gespielt, wie „alte Tage“ am Gerät): kein Hinweis. Niemand drückt: auch keiner.
  const weg1 = wege(tag1, []).find((w) => w.tasten.some((t) => TASTEN.includes(t)));
  assert.deepEqual(lies((await starte([...echt.schalter, "--stand", datei, "--tag", "1"], tippe(weg1.tasten))).stdout).hilfen, [ZWEITER_DRUCK_SATZ]);
  const still = wege(tag1, []).find((w) => w.tasten.every((t) => t === WARTEN || t === TAKT.weiter));
  assert.deepEqual(lies((await starte([...echt.schalter, "--stand", standDatei(), "--neu"], tippe(still.tasten))).stdout).hilfen, []);
  assert.deepEqual(lies((await starte([...echt.schalter, "--stand", standDatei(), "--neu", "--gute-nacht"])).stdout).hilfen, []);
});

// Statt aplay (Linux) oder afplay (macOS) ein kleines Skript, das nur aufschreibt, welche Datei es spielen soll.
test("spielen.mjs --ton: jede Wahltaste klingt, erst beim Ansagen, dann beim Entscheiden; drückt niemand oder zählt der Takt, bleibt es still", { skip: process.platform === "win32" && "Unter Windows spielt PowerShell; das Skript hier ist für sh." }, async () => {
  const werkzeug = mkdtempSync(join(ordner, "abspieler-")), klang = mkdtempSync(join(ordner, "klang-"));
  const programm = join(werkzeug, spielBefehl("x")[0]);
  writeFileSync(programm, '#!/bin/sh\nfor datei; do :; done\necho "$datei" >> "$KB_TEST_GESPIELT"\n');
  chmodSync(programm, 0o755);
  for (const k of alleTastenklaenge()) writeFileSync(join(klang, `${k.name}.wav`), k.wav);
  const spiele = async (schalter, eingabe) => {
    const liste = join(werkzeug, `gespielt-${nummer++}.txt`);
    writeFileSync(liste, "");
    const e = await starte([...schalter, "--stand", standDatei(), "--ton", "--klang", klang], eingabe, { PATH: `${werkzeug}${delimiter}${process.env.PATH}`, KB_TEST_GESPIELT: liste });
    assert.equal(e.status, 0, e.stderr);
    return readFileSync(liste, "utf8").split("\n").filter(Boolean).map((d) => basename(d, ".wav"));
  };
  // Der Takt: t ist kein Druck auf eine Wahltaste. Danach Schwert antippen, zum Schild wechseln, den Schild bestätigen.
  assert.deepEqual(await spiele(takt.schalter, "t\n1\n2\n2\n"), ["taste_schwert", "taste_schild", "taste_schild_wahl"]);
  assert.deepEqual(await spiele(takt.schalter, "t\n1\n1\n"), ["taste_schwert", "taste_schwert_wahl"]);
  // Niemand drückt: Es klingt nichts. Einmal Schwert, dann niemand mehr: Kunibert nimmt das Schwert, ohne zweiten Klang.
  assert.deepEqual(await spiele(takt.schalter, "t\n\n\n"), []);
  assert.deepEqual(await spiele(takt.schalter, "t\n1\n\n\n"), ["taste_schwert"]);
  // Eine Taste, die es an dieser Wahl nicht gibt (die Laterne), klingt nicht.
  assert.deepEqual(await spiele(takt.schalter, "t\n3\n2\n2\n"), ["taste_schild", "taste_schild_wahl"]);
});

test("spielen.mjs spielt nichts, was die Prüfung nicht besteht, und sagt klar, wenn es einen Tag nicht gibt", async () => {
  const kaputt = kopie(FOLGE_TAKT);
  kaputt.knoten.abend.text = ["Und was passiert wohl morgen?"];
  const datei = standDatei();
  const lauf = await starte([...alsDateien(STAFFEL_TAKT, [kaputt]).schalter, "--neu", "--stand", datei], tippe([TAKT.ziel, "schild"]));
  assert.equal(lauf.status, 1);
  assert.match(lauf.stderr, /das Ende fragt nicht nach/);
  assert.equal(lauf.stdout, "", "kein Satz der Folge wird erzählt");
  assert.ok(!existsSync(datei), "und kein Stand geschrieben");
  for (const tag of [String(echt.folgen.length + 1), "0", "morgen"]) {
    const fremd = await starte([...echt.schalter, "--tag", tag, "--neu", "--stand", datei]);
    assert.equal(fremd.status, 1, tag);
    assert.match(fremd.stderr, new RegExp(`Tag ${tag} gibt es nicht \\(Tage 1 bis ${echt.folgen.length}\\)`));
    assert.equal(fremd.stdout, "");
  }
  for (const [args, muster] of [
    [["--tag", "--neu", "--stand", datei], /Hinter --tag fehlt der Wert/],
    [["--neu", "--stand", datei, "--tag"], /Hinter --tag fehlt der Wert/],
    [["--neu", "--stand"], /Hinter --stand fehlt der Wert/], // schrieb den Stand früher in eine Datei namens „undefined“ oder in den echten
    [["--neuu", "--stand", datei], /Den Schalter --neuu gibt es nicht/],
    [["2", "--stand", datei], /Mit „2“ kann das Werkzeug nichts anfangen/],
    [["--spieler", "4", "--stand", datei], /--spieler braucht eine ganze Zahl von 1 bis 3/],
  ]) {
    const falsch = await starte(args);
    assert.equal(falsch.status, 1, args.join(" "));
    assert.match(falsch.stderr, muster);
    assert.equal(falsch.stdout, "");
  }
  // „--tag=1“ gilt wie „--tag 1“. Früher spielte der Abspieler dann still den nächsten Tag.
  const gleich = await starte([...echt.schalter, "--tag=2", "--gute-nacht", "--neu", `--stand=${standDatei()}`]);
  assert.match(gleich.stdout, /^\nTag 2: /);
  // Ein Tippfehler in einer Datei: die Datei beim Namen, kein Stapel von Programmzeilen.
  const krumm = alsDateien(STAFFEL_TAKT, [FOLGE_TAKT]);
  writeFileSync(krumm.schalter[1], '{ "folgen": ["001-takt" ');
  const kaputteDatei = await starte([...krumm.schalter, "--neu", "--stand", datei]);
  assert.equal(kaputteDatei.status, 1);
  assert.match(kaputteDatei.stderr, /staffel\.json: kein gültiges JSON/);
  assert.doesNotMatch(kaputteDatei.stderr, /at .*\.mjs/);
  assert.ok(!existsSync(datei));
  // Die Nachfrage der Test-Folge ist eine eigene; so sieht der Betreiber sie, wenn er einmal nichts tippt.
  const f5 = await starte([...format5.schalter, "--neu", "--stand", standDatei()], "\n");
  assert.ok(lies(f5.stdout).spur.some(([art, text]) => art === "N" && text === NACHFRAGE));
});

test("spielen.mjs --staffel <n>: eine Nummer wie bei den anderen Werkzeugen; eine Staffel, die es nicht gibt, ist ein Fehler", async () => {
  const falsch = await starte(["--staffel", "99", "--neu", "--stand", standDatei()]);
  assert.notEqual(falsch.status, 0);
  assert.match(falsch.stderr, /Staffel 99 gibt es nicht/);
  assert.doesNotMatch(falsch.stderr, /ENOENT|at .*\.mjs/);
  const ohneNummer = await starte(["--staffel", "--neu", "--stand", standDatei()]);
  assert.match(ohneNummer.stderr, /Hinter --staffel fehlt der Wert/);
  // --staffel 1 spielt dasselbe wie die Dateien von Staffel 1.
  const mit = await starte(["--staffel", "1", "--tag", "1", "--neu", "--stand", standDatei()], "\n".repeat(40));
  const ohne = await starte(["--staffel-datei", STAFFEL_DATEI, "--folgen", FOLGEN_ORDNER, "--tag", "1", "--neu", "--stand", standDatei()], "\n".repeat(40));
  assert.equal(mit.status, 0, mit.stderr);
  assert.equal(mit.stdout, ohne.stdout);
});

// Wissen über Staffeln (N1205-1300-a, Teil 3): Staffel 2 nimmt aus dem Stand der Staffel davor nur die Wörter aus
// mitnehmen, die Kunibert dort gewonnen hat. Die kleine Test-Staffel 2 liegt mit Staffel 1 in einem eigenen Ordner.
test("spielen.mjs Staffel 2: Wissen aus dem Stand der Staffel davor, nur die Wörter aus mitnehmen", async () => {
  const zwei = await import("./test-staffeln.mjs");
  const wurzel = zwei.legeAn(mkdtempSync(join(ordner, "wurzel-")));
  const spiele = (eingabe = DRUCK.schwert) => starte(["--wurzel", wurzel, "--staffel", "2", "--tag", "1"], eingabe);
  // Staffel 1 noch nicht gespielt: Kunibert bringt nichts mit.
  const leer = await spiele();
  assert.equal(leer.status, 0, leer.stderr);
  assert.ok(!leer.stdout.includes(zwei.PFERD_SATZ) && !leer.stdout.includes(zwei.MUT_SATZ));
  assert.doesNotMatch(leer.stdout, /Aus der Staffel davor/);
  // Staffel 1 gespielt (Pferd und Stroh gewonnen): das Pferd geht mit, das Stroh nicht (steht nicht in mitnehmen).
  writeFileSync(join(wurzel, "stand.json"), JSON.stringify({ tage: { "001-test-eins-stall": ["pferd", "stroh"] } }));
  const r = await spiele();
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /\(Aus der Staffel davor weiß Kunibert: pferd\)/);
  assert.ok(r.stdout.includes(zwei.PFERD_SATZ));
  assert.ok(!r.stdout.includes(zwei.MUT_SATZ));
  // Der Tag ist wie bei vorlesen.mjs --nur-gehoert mit demselben Vorwissen.
  for (const zeile of vorlese(zwei.folgen2[0], ["schwert"], ["pferd"], { nurGehoert: true }).zeilen.filter((z) => !/^(FRAGE|→|  )/.test(z))) assert.ok(r.stdout.includes(zeile), zeile);
  // Am Ende: was er weiß, mit den Sätzen der Staffel; der Stand von Staffel 2 liegt daneben, ohne das Mitgebrachte.
  assert.ok(r.stdout.includes(`  - ${zwei.staffel2.wissen.pferd}`));
  assert.ok(r.stdout.includes(`  - ${zwei.staffel2.wissen.freund}`));
  assert.ok(!r.stdout.includes(zwei.staffel1.wissen.stroh));
  assert.deepEqual(JSON.parse(readFileSync(join(wurzel, "stand-2.json"), "utf8")), { tage: { "001-test-zwei-weg": ["freund"] } });
  // Tag 2 rechnet mit dem Mitgebrachten und dem Stand von Tag 1. Mut aus Staffel 1 (Satz der Staffel davor am Ende).
  writeFileSync(join(wurzel, "stand.json"), JSON.stringify({ tage: { "001-test-eins-stall": ["mut", "stroh"] } }));
  const mut = await starte(["--wurzel", wurzel, "--staffel", "2", "--tag", "1"], DRUCK.schild);
  assert.ok(mut.stdout.includes(zwei.MUT_SATZ) && !mut.stdout.includes(zwei.PFERD_SATZ));
  assert.ok(mut.stdout.includes(`  - ${zwei.staffel1.wissen.mut}`), "ohne Satz in Staffel 2: der Satz der Staffel davor");
  // Staffel 1 im selben Ordner bleibt ohne Mitgebrachtes.
  const eins = await starte(["--wurzel", wurzel, "--staffel", "1", "--tag", "1", "--stand", standDatei()], DRUCK.schwert);
  assert.equal(eins.status, 0, eins.stderr);
  assert.doesNotMatch(eins.stdout, /Aus der Staffel davor/);
});

// Der letzte Tag kommt wieder, bis Kunibert gewinnt (wie am Gerät, Karte Format 11): In der kleinen Test-Staffel 2 bringt
// nur Tag 2 den Sieg, und nur mit dem Schwert.
test("spielen.mjs: Der letzte Tag der Staffel ist wieder der nächste, bis Kunibert gewinnt", async () => {
  const zwei = await import("./test-staffeln.mjs");
  const wurzel = zwei.legeAn(mkdtempSync(join(ordner, "versuch-")));
  const wieder = /\(Kunibert hat noch nicht gewonnen\. Dieser Tag kommt beim nächsten Mal wieder, bis er gewinnt\. Was er gelernt hat, behält er\.\)/;
  const spiele = (eingabe) => starte(["--wurzel", wurzel, "--staffel", "2"], eingabe);
  const tag1 = await spiele(DRUCK.schwert);
  assert.match(tag1.stdout, /^Tag 1: /m);
  assert.doesNotMatch(tag1.stdout, wieder);
  assert.ok(!tag1.stdout.includes(MENUE_HINWEIS_SATZ), "der Hinweis auf das Menü kommt nur an den ersten Tagen von Staffel 1");
  for (const druck of [DRUCK.schild, "\n\n"]) { // unten geblieben, dann abgewartet: beide Male kein Sieg
    const verloren = await spiele(druck);
    assert.equal(verloren.status, 0, verloren.stderr);
    assert.match(verloren.stdout, /^Tag 2: /m);
    assert.match(verloren.stdout, wieder);
    assert.deepEqual(JSON.parse(readFileSync(join(wurzel, "stand-2.json"), "utf8")), { tage: { "001-test-zwei-weg": ["freund"], "002-test-zwei-berg": [] } });
  }
  const gewonnen = await spiele(DRUCK.schwert);
  assert.match(gewonnen.stdout, /^Tag 2: /m);
  assert.doesNotMatch(gewonnen.stdout, wieder);
  assert.match((await spiele("")).stdout, /Alle Folgen sind gespielt/);
  // Was er am letzten Tag lernt und auch ein Tag davor bringen kann, behält er (Karte Format 12): Ohne Freund ist der Berg
  // versperrt. Findet er ihn dort, ist der Weg beim nächsten Mal frei. "stroh" kennt nur dieser Tag, und es verfällt.
  const berg = structuredClone(zwei.folgen2[1]);
  berg.knoten.unten.merkt = ["freund", "stroh"];
  writeFileSync(join(wurzel, "folgen-2", `${berg.id}.json`), JSON.stringify(berg));
  writeFileSync(join(wurzel, "staffel-2.json"), JSON.stringify({ ...zwei.staffel2, wissen: { ...zwei.staffel2.wissen, stroh: "Kunibert hat Stroh in den Haaren." } }));
  writeFileSync(join(wurzel, "stand-2.json"), JSON.stringify({ tage: { "001-test-zwei-weg": [] } }));
  const versperrt = await spiele("");
  assert.match(versperrt.stdout, wieder);
  assert.ok(!versperrt.stdout.includes("Der Weg hinauf war frei."));
  assert.deepEqual(JSON.parse(readFileSync(join(wurzel, "stand-2.json"), "utf8")), { tage: { "001-test-zwei-weg": ["freund"], "002-test-zwei-berg": ["freund", "stroh"] } });
  const frei = await spiele(DRUCK.schwert);
  assert.ok(frei.stdout.includes("Der Weg hinauf war frei."));
  assert.doesNotMatch(frei.stdout, wieder);
  assert.deepEqual(JSON.parse(readFileSync(join(wurzel, "stand-2.json"), "utf8")), { tage: { "001-test-zwei-weg": ["freund"], "002-test-zwei-berg": ["sieg"] } });
  // Ist die Staffel noch nicht ganz da (das Gerüst plant einen dritten Tag), kommt Tag 2 nicht wieder: Dann wartet Tag 3.
  writeFileSync(join(wurzel, "stand-2.json"), JSON.stringify({ tage: { "001-test-zwei-weg": ["freund"], "002-test-zwei-berg": [] } }));
  mkdirSync(join(wurzel, "geruest-2"));
  writeFileSync(join(wurzel, "geruest-2", "003-spaeter.json"), "{}");
  assert.match((await spiele("")).stdout, /Alle Folgen sind gespielt/);
});

// Bücher (eigene Spielstände für Geschwister, seit 14.12.2026; am Gerät STAND.TXT, STAND2.TXT, STAND3.TXT): --buch 1 ist
// der bisherige Stand, Buch 2 und 3 haben eigene Dateien. Keins berührt das andere, auch nicht über Staffeln hinweg.
test("spielen.mjs --buch: jedes Buch hat seinen eigenen Stand; ohne Schalter Buch 1; falsche Nummer ist ein Fehler", async () => {
  const zwei = await import("./test-staffeln.mjs");
  const { BUCH_SAETZE } = await import("./ton.mjs");
  const wurzel = zwei.legeAn(mkdtempSync(join(ordner, "buecher-")));
  const datei = (name) => join(wurzel, name);
  const json = (name) => JSON.parse(readFileSync(datei(name), "utf8"));
  const spiele = (mehr, eingabe = DRUCK.schwert) => starte(["--wurzel", wurzel, "--staffel", "1", ...mehr], eingabe);
  // Buch 2 (blau): Der Erzähler sagt das Buch, dann kommt der Tag. Gespeichert wird nur in stand-buch2.json.
  const blau = await spiele(["--buch", "2"]);
  assert.equal(blau.status, 0, blau.stderr);
  const zeilen = blau.stdout.split("\n").filter((z) => z.trim());
  assert.equal(zeilen[0], BUCH_SAETZE[1]);
  assert.match(zeilen[1], /^Tag 1: /);
  assert.ok(existsSync(datei("stand-buch2.json")) && !existsSync(datei("stand.json")) && !existsSync(datei("stand-buch3.json")));
  const nachBlau = json("stand-buch2.json");
  assert.deepEqual(Object.keys(nachBlau.tage), ["001-test-eins-stall"]);
  // Ohne Schalter: Buch 1, wie bisher stand.json, und ohne Satz zum Buch. Buch 2 bleibt, wie es war.
  const rot = await spiele([], DRUCK.schild);
  assert.equal(rot.status, 0, rot.stderr);
  for (const satz of BUCH_SAETZE) assert.ok(!rot.stdout.includes(satz));
  assert.ok(existsSync(datei("stand.json")));
  assert.deepEqual(json("stand-buch2.json"), nachBlau);
  // --buch 1 ist derselbe Stand wie ohne Schalter: Staffel 1 hat nur einen Tag, und der ist in Buch 1 gespielt.
  const eins = await spiele(["--buch", "1"]);
  assert.equal(eins.status, 0, eins.stderr);
  assert.match(eins.stdout, /Alle Folgen sind gespielt/);
  assert.ok(eins.stdout.includes(`${KEIN_NEUER_TAG_SATZ}\n${MENUE_HINWEIS_SATZ}\n`));
  // Buch 3 ist noch leer: Tag 1 kommt.
  const gelb = await spiele(["--buch", "3"]);
  assert.equal(gelb.status, 0, gelb.stderr);
  assert.equal(gelb.stdout.split("\n").filter((z) => z.trim())[0], BUCH_SAETZE[2]);
  assert.ok(existsSync(datei("stand-buch3.json")));
  // Staffel 2 im Buch 2: Das Wissen aus Staffel 1 kommt aus dem Stand desselben Buchs (stand-buch2.json), gespeichert
  // wird in stand-2-buch2.json.
  writeFileSync(datei("stand.json"), JSON.stringify({ tage: { "001-test-eins-stall": ["mut"] } }));
  writeFileSync(datei("stand-buch2.json"), JSON.stringify({ tage: { "001-test-eins-stall": ["pferd"] } }));
  const zweite = await starte(["--wurzel", wurzel, "--staffel", "2", "--tag", "1", "--buch", "2"], DRUCK.schwert);
  assert.equal(zweite.status, 0, zweite.stderr);
  assert.match(zweite.stdout, /\(Aus der Staffel davor weiß Kunibert: pferd\)/);
  assert.ok(existsSync(datei("stand-2-buch2.json")) && !existsSync(datei("stand-2.json")));
  // Falsche Nummern: ein klarer Fehler, nichts gespielt.
  for (const falsch of [["--buch", "4"], ["--buch", "0"], ["--buch", "rot"], ["--buch"]]) {
    const r = await spiele(falsch);
    assert.notEqual(r.status, 0, falsch.join(" "));
    assert.match(r.stderr, falsch.length > 1 ? /--buch braucht eine Nummer von 1 bis 3/ : /Hinter --buch fehlt der Wert/);
    assert.equal(r.stdout, "");
  }
});
