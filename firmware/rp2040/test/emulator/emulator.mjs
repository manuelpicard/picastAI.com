#!/usr/bin/env node
// Prototyp 2 im Emulator: Die fertig gebaute Firmware (kunibert.uf2 oder kunibert.bin) läuft auf einem nachgebildeten
// RP2040, mit einer nachgebildeten Speicherkarte (FAT32), und ein Skript drückt die Tasten. Erklärung:
// firmware/rp2040/README.md, Abschnitt „Emulator“.
//
// Aufruf (emulator.sh baut alles und ruft dies):
//   node emulator.mjs --firmware <kunibert.uf2|.bin> --bootrom <bootrom.ts oder .bin> [--elf <kunibert.elf>]
//                     [--ordner <Arbeitsordner>] [--tempo <n>] [--zeigen] [--gruppe <1 bis 4>] [Szenario …]
// Ohne Szenario laufen alle, mit --gruppe die dieser Gruppe (emulator.sh startet alle vier nebeneinander). Ende mit 0,
// wenn alles bestanden ist.
import { execFileSync } from "node:child_process";
import { closeSync, ftruncateSync, mkdirSync, openSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { SIEG, TAKT, WARTEN, behaltenWoerter, leererStand, mitnehmenAus, tagBeenden, titelSatz, wege, wissenNach, wissenVor } from "../../../../abenteuer/folge.mjs";
import { staffelnFuerKarte } from "../../../../abenteuer/karte.mjs";
import { Geraet, HOCH_FAKTOR } from "./geraet.mjs";
import { ERSTER_SEKTOR, baueKarte, liesAusAbbild, pruefeDateisystem, zeitstempel } from "./karte-bauen.mjs";
import { Abbild } from "./sd-karte.mjs";

// --- Aufruf lesen ---
const wahl = { firmware: null, bootrom: null, elf: null, ordner: "/tmp/kb_emulator", tempo: 30, gruppe: null, zeigen: false, szenarien: [] };
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a === "--zeigen") wahl.zeigen = true;
  else if (a.startsWith("--") && a.slice(2) in wahl) wahl[a.slice(2)] = process.argv[++i];
  else if (a.startsWith("--")) throw new Error(`Unbekannter Schalter ${a}`);
  else wahl.szenarien.push(a);
}
if (!wahl.firmware || !wahl.bootrom) {
  console.error("Aufruf: node emulator.mjs --firmware <kunibert.uf2|.bin> --bootrom <bootrom.ts|.bin> [--elf <kunibert.elf>] [--ordner <Ordner>] [Szenario …]");
  process.exit(2);
}
mkdirSync(wahl.ordner, { recursive: true });

/**
 * Liest die Firmware: als Speicherbild (kunibert.bin) oder als UF2-Datei (kunibert.uf2). Die UF2-Datei ist die, die
 * später auf das Gerät gezogen wird: 512-Byte-Blöcke, jeder mit Zieladresse und bis zu 476 Byte Inhalt. So prüft die
 * CI genau die Datei, die sie zum Herunterladen anbietet.
 */
function liesFirmware(pfad) {
  const datei = readFileSync(pfad);
  if (datei.length < 512 || datei.readUInt32LE(0) !== 0x0a324655) return datei;
  const FLASH = 0x10000000;
  const teile = [];
  let ende = 0;
  if (datei.length % 512 !== 0) throw new Error(`${pfad}: keine ganze Zahl von UF2-Blöcken`);
  for (let ort = 0; ort < datei.length; ort += 512) {
    const kopfGut = datei.readUInt32LE(ort) === 0x0a324655 && datei.readUInt32LE(ort + 4) === 0x9e5d5157 && datei.readUInt32LE(ort + 508) === 0x0ab16f30;
    if (!kopfGut) throw new Error(`${pfad}: Block ${ort / 512} ist kein UF2-Block`);
    const merker = datei.readUInt32LE(ort + 8);
    const ziel = datei.readUInt32LE(ort + 12);
    const laenge = datei.readUInt32LE(ort + 16);
    if (merker & 0x1) continue; // „nicht für den Hauptspeicher“
    if ((merker & 0x2000) && datei.readUInt32LE(ort + 28) !== 0xe48bff56) throw new Error(`${pfad}: Block ${ort / 512} ist nicht für den RP2040`);
    if (laenge > 476 || ziel < FLASH || ziel + laenge > FLASH + 16 * 1024 * 1024) throw new Error(`${pfad}: Block ${ort / 512} liegt außerhalb des Programmspeichers`);
    teile.push({ ab: ziel - FLASH, daten: datei.subarray(ort + 32, ort + 32 + laenge) });
    ende = Math.max(ende, ziel - FLASH + laenge);
  }
  if (teile.length === 0 || !teile.some((t) => t.ab === 0)) throw new Error(`${pfad}: Die UF2-Datei beginnt nicht am Anfang des Programmspeichers`);
  const bild = Buffer.alloc(ende, 0xff);
  for (const t of teile) t.daten.copy(bild, t.ab);
  return bild;
}
const firmware = liesFirmware(wahl.firmware);
// Das Start-Programm des RP2040: als Binärdatei oder so, wie es rp2040js mitbringt (demo/bootrom.ts, eine Liste von Zahlen).
const bootrom = wahl.bootrom.endsWith(".ts")
  ? new Uint32Array(readFileSync(wahl.bootrom, "utf8").replace(/^[^[]*\[/s, "").match(/0x[0-9a-fA-F]+/g).map((x) => parseInt(x, 16)))
  : new Uint32Array(readFileSync(wahl.bootrom).buffer.slice(0));

// Adressen aus der ELF-Datei (wenn da): wie weit malloc gewachsen ist, wo der Stapel enden darf, welche Funktion wo liegt.
let symbole = null;
let funktionen = [];
if (wahl.elf) {
  const nm = execFileSync("arm-none-eabi-nm", ["-n", wahl.elf]).toString().split("\n").map((z) => z.match(/^([0-9a-f]{8}) (\w) (\S+)$/)).filter(Boolean);
  const adresse = (name) => parseInt(nm.find((m) => m[3] === name)?.[1] ?? "0", 16);
  symbole = { heap_end: adresse("heap_end.0"), end: adresse("end"), stapelUnten: adresse("__StackBottom"), panic: adresse("panic") };
  funktionen = nm.filter((m) => /[tT]/.test(m[2])).map((m) => ({ adresse: parseInt(m[1], 16), name: m[3] }));
}
const funktionBei = (pc) => {
  let name = "?";
  for (const f of funktionen) {
    if (f.adresse > pc) break;
    name = f.name;
  }
  return name;
};

// --- Hilfen ---
let fehler = 0;
let szenarioFehler = 0;
const zahlen = {};
function pruefe(gut, text) {
  if (!gut) {
    fehler++;
    szenarioFehler++;
    console.log(`  FEHLER: ${text}`);
  }
  return gut;
}
const sag = (text) => console.log(`  ${text}`);

console.log("Karte bauen …");
const karte = baueKarte({ ziel: join(wahl.ordner, "karte"), tempo: Number(wahl.tempo), rueckwaerts: true });
const stueck = (text) => karte.inhalt.stuecke.find((s) => s.text === text)?.nummer ?? -1;
const SATZ = {
  menue: stueck("Schwert: weiter. Schild: ein anderes Buch. Laterne: gestern noch einmal."),
  buch: ["Das rote Buch.", "Das blaue Buch.", "Das gelbe Buch."].map(stueck),
};

function neuesGeraet(abbild, mehr = {}) {
  return new Geraet(firmware, bootrom, { abbild, laengen: karte.laengen, symbole, zeigen: wahl.zeigen, ...mehr });
}

const ERSTE_ZEILE = /^(Bereit\.|Keine Speicherkarte|KUNIBERT\/STAFFEL|STAFFEL\.KB passt|Der Stand von|Buch \d+: )/;
/** Einschalten und warten, bis das Gerät sagt, woran es ist. Liefert die Zeile (oder null nach 12 s). */
function schalteEin(g) {
  g.an();
  return g.warteAufZeile(ERSTE_ZEILE, 12000);
}
/** Liest aus „Bereit. Buch 2, die Erzähltaste startet Tag 3, lang: Menü.“ Buch und Tag. */
function bereit(zeile) {
  const m = zeile?.text.match(/^Bereit\. Buch (\d+), die Erzähltaste startet Tag (\d+)/);
  return m ? { buch: Number(m[1]), tag: Number(m[2]) } : null;
}

const WAHL = ["schwert", "schild", "laterne"];
/**
 * Spielt einen Tag wie ein Kind, das mitmacht: Erzähltaste, dann bei jeder Wahl reihum eine der leuchtenden Tasten,
 * zweimal (der zweite Druck bestätigt). Mit plan nimmt es an der n-ten Wahl die Taste plan[n]. Im Takt drückt es nie.
 * Liefert { ende, wahlen, tasten }.
 */
function spieleTag(g, { maxMs = 900000, erste = 0, taste = "erzaehl", plan = null } = {}) {
  const ab = g.zeilen.length;
  const tasten = [];
  if (taste) g.tippe(taste);
  let wahlen = 0;
  let seit = 0;
  const schluss = g.ms + maxMs;
  while (g.ms < schluss) {
    g.laufe(100);
    const ende = g.zeilen.slice(ab).find((z) => /^Tag \d+ zu Ende/.test(z.text));
    if (ende) return { ende, wahlen, tasten };
    const hell = g.licht();
    const an = WAHL.filter((w) => hell[w] > 0.15);
    seit = an.length >= 2 ? seit + 100 : 0;
    if (seit >= 600) {
      const w = plan ? plan[wahlen] : an[(erste + wahlen) % an.length];
      if (!an.includes(w)) break; // der Plan passt nicht zu dem, was leuchtet
      tasten.push(w);
      g.tippe(w);
      g.laufe(1500);
      const danach = g.licht();
      if (WAHL.some((x) => danach[x] > 0.15)) g.tippe(w);
      wahlen++;
      seit = 0;
    }
  }
  return { ende: null, wahlen, tasten };
}

/** Wege durch einen Tag, auf denen das Kind nie wartet und im Takt nie drückt: So spielt spieleTag. */
const gedrueckt = (folge, wissen) => wege(folge, [...wissen]).filter((w) => !w.tasten.some((t) => [WARTEN, TAKT.frueh, TAKT.ziel].includes(t)));
/** Die Tasten eines solchen Weges, ohne die Takt-Stellen. */
const nurTasten = (weg) => weg.tasten.filter((t) => WAHL.includes(t));

/**
 * Sucht einen Spielstand vor dem letzten Tag einer Staffel, von dem aus dieser Tag erst verloren und beim zweiten Mal
 * gewonnen sein kann. Beim ersten Mal lernt Kunibert dort etwas, das er behält (Karte Format 12). Die Tage davor sind
 * gewürfelt, immer gleich (feste Saat). Liefert { stand, verliert, gewinnt, danach } oder null; danach: der Spielstand
 * nach dem Sieg, gerechnet mit folge.mjs.
 */
function vorDemLetztenTag({ folgen, versuch: letzterVersuch }) {
  const nochEinmal = { versuch: letzterVersuch, behalten: behaltenWoerter(folgen, letzterVersuch) };
  let saat = 1;
  const wuerfel = (n) => {
    saat = (saat * 1103515245 + 12345) % 2147483648;
    return Math.floor((saat / 2147483648) * n);
  };
  const letzter = folgen.at(-1);
  for (let versuch = 0; versuch < 200; versuch++) {
    const stand = leererStand();
    for (const f of folgen.slice(0, -1)) {
      const moeglich = gedrueckt(f, wissenVor(stand, f.id));
      stand.tage[f.id] = moeglich[wuerfel(moeglich.length)].heute;
    }
    if (Object.values(stand.tage).some((woerter) => woerter.includes(SIEG))) continue;
    const morgen = wissenVor(stand, letzter.id);
    const verliert = gedrueckt(letzter, morgen).find((w) => !w.heute.includes(SIEG) && w.heute.some((x) => nochEinmal.behalten.includes(x) && !morgen.has(x)));
    if (!verliert) continue;
    const verloren = tagBeenden(stand, { folge: letzter, heute: new Set(verliert.heute) }, nochEinmal);
    const gewinnt = gedrueckt(letzter, wissenVor(verloren, letzter.id)).find((w) => w.heute.includes(SIEG));
    if (gewinnt) return { stand, verliert, gewinnt, danach: tagBeenden(verloren, { folge: letzter, heute: new Set(gewinnt.heute) }, nochEinmal) };
  }
  return null;
}

/** Ein Spielstand als Text, wie das Gerät ihn schreibt: je Tag eine Zeile, am Ende #ENDE. Die Wörter sind hier sortiert. */
const standAlsText = (tage) => `${Object.entries(tage).map(([id, woerter]) => `${[`${id}:`, ...[...woerter].sort()].join(" ")}\n`).join("")}#ENDE\n`;
/** STAND.TXT aus einem Abbild, die Wörter jeder Zeile sortiert. */
const standAusAbbild = (bild) => liesAusAbbild(bild, "KUNIBERT/STAND/STAND.TXT")?.toString()
  .split("\n").map((zeile) => { const [id, ...woerter] = zeile.split(" "); return [id, ...woerter.sort()].join(" "); }).join("\n");

function pausen(gehoert) {
  const p = gehoert.slice(1).map((x) => x.pauseMs).sort((a, b) => a - b);
  const q = (f) => (p.length ? p[Math.min(p.length - 1, Math.floor(p.length * f))] : 0);
  return { median: q(0.5), p90: q(0.9), max: q(1) };
}

/** Was nach einem Lauf immer stimmen muss: kein Verstoß gegen das Protokoll der Karte, keine falsche Prüfsumme, Ton im Takt. */
function pruefeImmer(g, was) {
  if (g.sd) {
    pruefe(g.sd.verstoesse.length === 0, `${was}: Die Firmware spricht falsch mit der Karte: ${g.sd.verstoesse.slice(0, 3).join("; ")}`);
    pruefe(g.sd.zaehler.crcFehler === 0, `${was}: ${g.sd.zaehler.crcFehler} Prüfsummen zwischen Firmware und Karte stimmten nicht`);
    pruefe(g.sd.zaehler.amStueck === 0, `${was}: Das Gerät schreibt ${g.sd.zaehler.amStueck} Mal mehrere Blöcke in einem Zug (warum nicht: main/kb_rp_sd.c)`);
  }
  pruefe(g.ton.stockt === 0, `${was}: Der Tonausgang stockte ${g.ton.stockt} Mal (der Takt zum Verstärker setzte aus)`);
  pruefe(g.hoerer.ungleich === 0, `${was}: links und rechts waren ${g.hoerer.ungleich} Mal verschieden`);
  pruefe(!g.zeilen.some((z) => /Der Ton steht/.test(z.text)), `${was}: „Der Ton steht“ im Protokoll`);
}

/**
 * Das Gerät hat keine Uhr und schreibt keine Zeit auf die Karte: An allem, was es im Ordner STAND anlegt, steht
 * „keine Zeit“ (FAT: 1980-00-00, 0:00). So verrät die Karte nicht, wann gespielt wurde.
 */
function pruefeOhneZeit(abbild, was, partitionBytes) {
  const liste = zeitstempel(abbild, "KUNIBERT/STAND", partitionBytes);
  pruefe(liste.length >= 1, `${was}: im Ordner KUNIBERT/STAND liegt nichts`);
  const mitZeit = liste.filter((d) => d.datum !== "1980-00-00" || d.zeit !== "0:00");
  pruefe(mitZeit.length === 0, `${was}: Das Gerät hat eine Zeit auf die Karte geschrieben (${mitZeit.map((d) => `${d.name} ${d.datum} ${d.zeit}`).join(", ")})`);
}

/**
 * Das Gerät schreibt nur dorthin, wo auf der frischen Karte nichts von der Geschichte steht: in leere Stücke der Karte,
 * in leere Blöcke der Belegungstabelle (FAT), in den leeren Ordner STAND und in den Block, der die freien Stücke zählt
 * (FSINFO). Dann trifft ein Stromausfall nie einen Satz, auch wenn die Karte den Block verdirbt, den sie gerade schreibt.
 * neuerOrdner: Das Gerät legt auch den Ordner STAND an; sein Eintrag gehört in den Ordner KUNIBERT, neben die Geschichte.
 */
function pruefeNurInsFreie(sektoren, pfad, was, { neuerOrdner = false } = {}) {
  const frisch = new Abbild(pfad);
  const fremd = [...new Set(sektoren)].filter((nummer) => {
    const b = frisch.lies(nummer);
    if (b.readUInt32LE(0) === 0x41615252) return false; // FSINFO
    if (neuerOrdner && b.includes("STAFFEL KB ")) return false; // der Ordner KUNIBERT
    const ordner = b.toString("latin1", 0, 11) === ".          " && b.toString("latin1", 32, 43) === "..         ";
    return !b.subarray(ordner ? 64 : 0).every((x) => x === 0);
  });
  return pruefe(fremd.length === 0, `${was}: Das Gerät schreibt in ${fremd.length} Sektoren, in denen etwas von der Geschichte steht (${fremd.slice(0, 4).join(", ")})`);
}

/** Hier fängt ein PC an, freien Platz zu suchen, wenn er neue Dateien auf die Karte kopiert (Feld in FSINFO). */
const platzHinweis = (pfad) => new Abbild(pfad).lies(ERSTER_SEKTOR + 1).readUInt32LE(492);

/** Wo auf der Karte die Belegungstabelle (FAT) liegt: { von, bis } in Sektoren; ab dem Sektor leer steht nichts mehr darin. */
function belegungstabelle(abbild) {
  const b = abbild.lies(ERSTER_SEKTOR);
  const von = ERSTER_SEKTOR + b.readUInt16LE(14);
  const bis = von + b.readUInt32LE(36);
  let leer = bis;
  while (leer > von && abbild.lies(leer - 1).every((x) => x === 0)) leer--;
  return { von, bis, leer };
}

/**
 * Für sd.beiSchreiben: Die ersten n Stellen der Belegungstabelle, an die das Gerät schreiben will, nehmen nichts an. Alles
 * andere geht und steht danach in "geschrieben".
 */
function schlechteStellen(abbild, n, geschrieben) {
  const { von, bis } = belegungstabelle(abbild);
  const schlecht = new Set();
  const beiSchreiben = (sektor) => {
    if (sektor >= von && sektor < bis && schlecht.size < n) schlecht.add(sektor);
    if (schlecht.has(sektor)) return "abgelehnt";
    geschrieben.push(sektor);
    return "ok";
  };
  return { schlecht, beiSchreiben };
}

function stapelBericht(g) {
  const s = g.speicher();
  return { ...s, tiefsteStelle: funktionBei(g.spTiefPc ?? 0) };
}

// Was die Szenarien einander weitergeben
const geteilt = { schreiben: [], endeAbbild: null };

// --- Szenarien ---
// gruppe: 1 bis 4, so dass alle vier etwa gleich lange brauchen (strom-weg allein rund zwei Minuten).
const szenarien = {
  "ohne-karte": {
    gruppe: 3,
    titel: "Einschalten ohne Karte, dann Karte einstecken",
    lauf() {
      const g = neuesGeraet(null);
      const z = schalteEin(g);
      pruefe(z && /^Keine Speicherkarte/.test(z.text), `ohne Karte meldet das Gerät: ${z?.text ?? "nichts"}`);
      let min = 1;
      let max = 0;
      for (let i = 0; i < 40; i++) {
        g.laufe(100);
        const h = g.licht().erzaehl;
        min = Math.min(min, h);
        max = Math.max(max, h);
      }
      pruefe(max - min > 0.2, `ohne Karte soll die Erzähltaste blinken (Helligkeit ${min.toFixed(2)} bis ${max.toFixed(2)})`);
      pruefe(g.gehoert.length === 0 && !g.verstaerkerAn(), "ohne Karte bleibt das Gerät still");
      g.karte(new Abbild(karte.abbild));
      const gelesen = g.warteAufZeile(/^Karte gelesen/, 12000);
      const b = bereit(g.warteAufZeile(ERSTE_ZEILE, 3000));
      pruefe(gelesen && b?.buch === 1 && b?.tag === 1, `nach dem Einstecken: ${gelesen?.text ?? "Karte nicht gelesen"}`);
      pruefeImmer(g, "ohne-karte");
      sag(`ohne Karte blinkt die Erzähltaste; ${gelesen ? ((gelesen.ms - 4000) / 1000).toFixed(1) : "?"} s nach dem Einstecken ist die Karte gelesen`);
    },
  },

  tag: {
    gruppe: 1,
    titel: "Zwei Tage spielen, Buch wechseln, aus und wieder an",
    lauf() {
      const abbild = new Abbild(karte.abbild);
      const g = neuesGeraet(abbild);
      let b = bereit(schalteEin(g));
      pruefe(b?.buch === 1 && b?.tag === 1, "frische Karte: Buch 1, Tag 1");
      g.sd.beiSchreiben = (sektor, daten) => {
        geteilt.schreiben.push({ sektor, daten: Buffer.from(daten) });
        return "ok";
      };
      g.laufe(300);
      const vorher = { ...g.sd.zaehler };
      const t1 = spieleTag(g);
      pruefe(t1.ende && / 0 fehlten/.test(t1.ende.text), `Tag 1: ${t1.ende?.text ?? "ging nicht zu Ende"}`);
      pruefe(g.zeilen.some((z) => /^Tag vor dem letzten Stück gespeichert\.$/.test(z.text)), "Tag 1 wurde vor dem letzten Stück gespeichert");
      const tag1 = g.gehoert.slice();
      const stuecke = tag1.filter((x) => x.art === "T" || x.art === "K");
      pruefe(stuecke.length >= 30, `Tag 1: nur ${stuecke.length} Tonstücke gehört`);
      pruefe(tag1.every((x) => x.art === "T" || x.art === "K"), `Tag 1: ${tag1.filter((x) => x.art !== "T" && x.art !== "K").length} Mal Ton, der zu keiner Datei passt`);
      pruefe(stuecke.every((x) => x.luecken === 0), `Tag 1: ${stuecke.filter((x) => x.luecken).length} Tonstücke mit Stille mittendrin`);
      const halb = stuecke.filter((x) => !x.ganz).length;
      pruefe(halb <= t1.wahlen, `Tag 1: ${halb} Tonstücke brachen ab (mehr als die ${t1.wahlen} Tastendrücke erklären)`);
      // Suchen auf der Karte: Lesebefehle, die keine Tondaten holen, je Tonstück. Die Firmware liest Ton in Stücken von
      // zwei Sektoren; alles darüber ist Suchen in Ordnern. Vor Karte Format 10 waren es hier rund 250 je Tonstück.
      const befehle = g.sd.zaehler.lesebefehle - vorher.lesebefehle;
      const tonSektoren = stuecke.reduce((a, x) => a + Math.ceil((44 + 2 * x.gespielt) / 512), 0);
      const suchen = (befehle - tonSektoren / 2) / stuecke.length;
      const p = pausen(tag1);
      zahlen.suchenJeStueck = Math.round(suchen * 10) / 10;
      zahlen.pauseMedianMs = Math.round(p.median);
      pruefe(suchen <= 40, `Suchen: ${suchen.toFixed(1)} Lesebefehle je Tonstück (erlaubt 40): Die Pausen zwischen den Sätzen werden hörbar`);
      pruefe(p.median <= 30, `Pause zwischen zwei Tonstücken im Mittel ${p.median.toFixed(0)} ms (erlaubt 30)`);
      b = bereit(g.warteAufZeile(/^Bereit\./, 8000));
      pruefe(b?.buch === 1 && b?.tag === 2, "nach Tag 1 ist Tag 2 dran");

      const t2 = spieleTag(g, { erste: 1 });
      pruefe(t2.ende && / 0 fehlten/.test(t2.ende.text), `Tag 2: ${t2.ende?.text ?? "ging nicht zu Ende"}`);
      b = bereit(g.warteAufZeile(/^Bereit\./, 8000));
      pruefe(b?.buch === 1 && b?.tag === 3, "nach Tag 2 ist Tag 3 dran");

      // Das nächste Buch: Erzähltaste halten, Schild drücken. Der Erzähler nennt das blaue Buch.
      g.laufe(1500);
      const ab = g.gehoert.length;
      g.druecke("erzaehl");
      g.laufe(300);
      g.tippe("schild");
      g.laufe(200);
      g.lasse("erzaehl");
      g.laufe(4000);
      pruefe(g.gehoert.slice(ab).some((x) => x.art === "T" && x.nummer === SATZ.buch[1]), "nach Erzähltaste + Schild sagt der Erzähler „Das blaue Buch.“");
      const speicher = stapelBericht(g);
      pruefeImmer(g, "tag");
      g.aus();

      abbild.speichere(join(wahl.ordner, "nach-tag.img"));
      const fs = pruefeDateisystem(join(wahl.ordner, "nach-tag.img"));
      pruefe(fs.sauber, `Dateisystem nach zwei Tagen nicht sauber: ${fs.text.split("\n").filter((x) => x.trim()).slice(1, 4).join(" | ")}`);
      const buch = liesAusAbbild(join(wahl.ordner, "nach-tag.img"), "KUNIBERT/STAND/BUCH.TXT")?.toString();
      pruefe(buch === "2\n", `KUNIBERT/STAND/BUCH.TXT nach dem Wechsel: ${JSON.stringify(buch)}`);
      pruefe(liesAusAbbild(join(wahl.ordner, "nach-tag.img"), "KUNIBERT/STAND/STAND.TXT") !== null, "KUNIBERT/STAND/STAND.TXT liegt auf der Karte");
      pruefe(liesAusAbbild(join(wahl.ordner, "nach-tag.img"), "KUNIBERT/STAND/STAND.NEU") === null, "kein STAND.NEU bleibt liegen");
      pruefeOhneZeit(join(wahl.ordner, "nach-tag.img"), "nach zwei Tagen");
      const hinweis = platzHinweis(join(wahl.ordner, "nach-tag.img"));
      pruefe(hinweis === platzHinweis(karte.abbild), `Ein PC soll neue Dateien weiter hinter die Geschichte legen, nicht zum Stand (Stück ${hinweis}, vorher ${platzHinweis(karte.abbild)})`);

      const wieder = neuesGeraet(abbild);
      b = bereit(schalteEin(wieder));
      pruefe(b?.buch === 2 && b?.tag === 1, `nach Aus und An: ${b ? `Buch ${b.buch}, Tag ${b.tag}` : "nicht bereit"} (erwartet Buch 2, Tag 1)`);
      wieder.aus();
      geteilt.endeAbbild = abbild;

      zahlen.stapelBytes = speicher.stapelZeiger;
      zahlen.haufenBytes = speicher.haufenBytes;
      zahlen.freiBytes = speicher.freiZwischen;
      if (pruefe(symbole !== null, "ohne --elf sind Stapel und Arbeitsspeicher nicht gemessen")) {
        const erlaubt = Math.floor(((0x20042000 - symbole.stapelUnten) * 3) / 4);
        pruefe(speicher.stapelZeiger <= erlaubt, `Stapel: ${speicher.stapelZeiger} Byte gebraucht, erlaubt sind ${erlaubt} (drei Viertel von PICO_STACK_SIZE); tiefste Stelle in ${speicher.tiefsteStelle}`);
        pruefe(speicher.freiZwischen >= 64 * 1024, `Arbeitsspeicher: nur ${speicher.freiZwischen} Byte frei zwischen malloc und Stapel`);
      }
      sag(`Tag 1: ${stuecke.length} Tonstücke, ${t1.wahlen} Wahlen, keine Stille mittendrin; Tag 2: ${t2.wahlen} Wahlen; ${geteilt.schreiben.length} Sektoren geschrieben`);
      sag(`Suchen ${suchen.toFixed(1)} Lesebefehle je Tonstück; Pause zwischen Tonstücken: Mitte ${p.median.toFixed(0)} ms, 90 % unter ${p.p90.toFixed(0)} ms`);
      sag(`Stapel ${speicher.stapelZeiger} Byte (tiefste Stelle: ${speicher.tiefsteStelle}), malloc ${speicher.haufenBytes} Byte, frei ${speicher.freiZwischen} Byte`);
    },
  },

  "strom-weg": {
    gruppe: 1,
    titel: "Strom weg bei jedem Sektor, den das Gerät schreibt",
    braucht: "tag",
    lauf() {
      const log = geteilt.schreiben;
      pruefe(log.length >= 10, `nur ${log.length} Schreibvorgänge aufgezeichnet`);
      const nurInsFreie = pruefeNurInsFreie(log.map((x) => x.sektor), karte.abbild, "zwei Tage und ein Buchwechsel");
      // Was das Gerät der Reihe nach erreicht hat: Buch 1 Tag 1 → Tag 2 → Tag 3 → Buch 2 Tag 1.
      const stufen = ["1/1", "1/2", "1/3", "2/1"];
      const zustand = (k, art) => {
        const a = new Abbild(karte.abbild);
        for (let i = 0; i < k; i++) a.schreibe(log[i].sektor, log[i].daten);
        if (art === "halb") {
          const alt = Buffer.from(a.lies(log[k].sektor));
          alt.set(log[k].daten.subarray(0, 256), 0);
          a.schreibe(log[k].sektor, alt);
        } else if (art === "muell") {
          a.schreibe(log[k].sektor, Buffer.alloc(512, 0xa5));
        }
        return a;
      };
      let rangVorher = 0;
      let unsauber = 0;
      let verloren = 0;
      let faelle = 0;
      for (let k = 0; k <= log.length; k++) {
        for (const art of ["ganz", "halb", "muell"]) {
          if (art !== "ganz" && k === log.length) continue;
          faelle++;
          const a = zustand(k, art);
          const was = art === "ganz" ? `nach ${k} Sektoren` : art === "halb" ? `Sektor ${k + 1} nur halb geschrieben` : `Sektor ${k + 1} verdorben`;
          if (art === "ganz") {
            a.speichere(join(wahl.ordner, "schnitt.img"));
            if (!pruefeDateisystem(join(wahl.ordner, "schnitt.img")).sauber) unsauber++;
          }
          const g = neuesGeraet(a);
          const z = schalteEin(g);
          const b = bereit(z);
          g.laufe(300);
          pruefeImmer(g, was);
          g.aus();
          if (!pruefe(b !== null, `${was}: Das Gerät wird nicht bereit (${z?.text ?? "keine Meldung"})`)) continue;
          const rang = stufen.indexOf(`${b.buch}/${b.tag}`);
          if (art === "muell") {
            if (rang < rangVorher) verloren++;
            continue;
          }
          pruefe(rang >= rangVorher && rang <= rangVorher + 1, `${was}: Buch ${b.buch}, Tag ${b.tag} passt nicht (vorher Stufe ${stufen[rangVorher]})`);
          if (art === "ganz" && rang > rangVorher) rangVorher = rang;
        }
      }
      pruefe(rangVorher === stufen.length - 1, `am Ende der Aufzeichnung steht Stufe ${stufen[rangVorher]} statt ${stufen.at(-1)}`);
      zahlen.schnitte = faelle;
      zahlen.verdorbenStandWeg = verloren;
      sag(`${faelle} Fälle (${log.length} Sektoren: ganz, halb, verdorben): Das Gerät wurde jedes Mal bereit, der Stand war nie halb`);
      sag(`${unsauber} Zwischenstände sind für fsck.fat nicht sauber (verlorene Cluster, zweite FAT noch alt): Das Gerät stört es nicht`);
      sag(`verdorbener Sektor: ${verloren} Mal ging dabei ein Stand verloren${nurInsFreie ? "; von der Geschichte steht in keinem dieser Sektoren etwas" : ""}`);
    },
  },

  "karte-ziehen": {
    gruppe: 3,
    titel: "Karte ziehen und wieder einstecken, bei laufendem Gerät",
    lauf() {
      const abbild = new Abbild(karte.abbild);
      const g = neuesGeraet(abbild);
      pruefe(bereit(schalteEin(g))?.tag === 1, "frische Karte: Tag 1");
      g.laufe(300);
      g.tippe("erzaehl");
      g.laufe(4000);
      const vorher = g.gehoert.length;
      pruefe(vorher >= 1, "der Tag hat begonnen");
      g.karte(null);
      const zaehltNicht = g.warteAufZeile(/^Der Tag zählt nicht/, 5000);
      pruefe(zaehltNicht !== null, "nach dem Ziehen bricht der Tag ab und zählt nicht");
      g.laufe(8000);
      g.karte(abbild);
      const gelesen = g.warteAufZeile(/^Karte gelesen/, 12000);
      pruefe(gelesen !== null, "nach dem Wiedereinstecken liest das Gerät die Karte wieder (ohne Aus- und Einschalten)");
      pruefe(bereit(g.warteAufZeile(/^Bereit\./, 3000))?.tag === 1, "danach ist wieder Tag 1 dran");
      g.laufe(500);
      const ab = g.gehoert.length;
      g.tippe("erzaehl");
      g.laufe(5000);
      pruefe(g.gehoert.length > ab, "und der Tag lässt sich wieder starten");

      // Gezogen und wieder eingesteckt, während das Gerät nur wartet: Es merkt nichts. Der erste Druck scheitert,
      // das Gerät liest die Karte neu, der zweite Druck spielt.
      const g2 = neuesGeraet(abbild);
      schalteEin(g2);
      g2.laufe(500);
      g2.karte(null);
      g2.laufe(2000);
      g2.karte(abbild);
      g2.laufe(1000);
      g2.tippe("erzaehl");
      const neu = g2.warteAufZeile(/^Bereit\./, 15000);
      pruefe(neu !== null, "im Warten getauscht: Nach dem ersten Druck liest das Gerät die Karte neu");
      g2.laufe(500);
      const ab2 = g2.gehoert.length;
      g2.tippe("erzaehl");
      g2.laufe(5000);
      pruefe(g2.gehoert.length > ab2, "im Warten getauscht: Der zweite Druck spielt den Tag");
      sag(`gezogen: Tag bricht nach ${zaehltNicht ? ((zaehltNicht.ms - g.zeilen.find((z) => /^Tag 1 beginnt/.test(z.text)).ms - 4000) / 1000).toFixed(1) : "?"} s ab; wieder eingesteckt: Karte gelesen, Tag startet`);
    },
  },

  bedienung: {
    gruppe: 1,
    titel: "Menü, Bücher, gestern noch einmal, Rückblick",
    braucht: "tag",
    lauf() {
      const abbild = geteilt.endeAbbild.kopie();
      const g = neuesGeraet(abbild);
      const b = bereit(schalteEin(g));
      pruefe(b?.buch === 2, "Start im blauen Buch");
      g.laufe(800);
      // Was vom Druck an zu hören ist (die Sätze sind auf der Prüfkarte sehr kurz: Sie können schon während des Drucks enden).
      const hoere = (druck, ms) => {
        const ab = g.gehoert.length;
        druck();
        g.laufe(ms);
        return g.gehoert.slice(ab);
      };
      const beide = () => {
        g.druecke("erzaehl");
        g.laufe(300);
        g.tippe("schild");
        g.laufe(200);
        g.lasse("erzaehl");
      };
      // Menü: Erzähltaste lang. Schild im Menü: das nächste Buch (gelb).
      pruefe(hoere(() => g.tippe("erzaehl", 1300), 3000).some((x) => x.art === "T" && x.nummer === SATZ.menue), "Erzähltaste lang: Der Erzähler sagt das Menü an");
      const hell = g.licht();
      pruefe(hell.schwert > 0.5 && hell.schild > 0.5, "im Menü leuchten Schwert und Schild");
      pruefe(hoere(() => g.tippe("schild"), 3500).some((x) => x.art === "T" && x.nummer === SATZ.buch[2]), "Schild im Menü: „Das gelbe Buch.“");
      // Erzähltaste halten und Schild drücken: weiter zum roten Buch. Dort sind zwei Tage gespielt.
      pruefe(hoere(beide, 4000).some((x) => x.art === "T" && x.nummer === SATZ.buch[0]), "Erzähltaste + Schild: „Das rote Buch.“");
      // Menü, Laterne: gestern noch einmal. Der Stand bleibt.
      hoere(() => g.tippe("erzaehl", 1300), 3000);
      pruefe(g.licht().laterne > 0.5, "im roten Buch leuchtet im Menü auch die Laterne (es gibt ein Gestern)");
      const abZeile = g.zeilen.length;
      g.tippe("laterne");
      g.laufe(4000);
      pruefe(g.zeilen.slice(abZeile).some((z) => /^Tag 2 beginnt noch einmal/.test(z.text)), "Menü, Laterne: Tag 2 beginnt noch einmal (der Stand bleibt)");
      const speicher = stapelBericht(g);
      pruefeImmer(g, "bedienung");
      g.aus();
      abbild.speichere(join(wahl.ordner, "nach-bedienung.img"));
      const buch = liesAusAbbild(join(wahl.ordner, "nach-bedienung.img"), "KUNIBERT/STAND/BUCH.TXT")?.toString();
      pruefe(buch === "1\n", `BUCH.TXT nach zwei Wechseln: ${JSON.stringify(buch)}`);

      // Rückblick: Schild halten, wenn ein neuer Tag dran ist. Erst der Rückblick, dann der neue Tag.
      const g2 = neuesGeraet(abbild);
      const b2 = bereit(schalteEin(g2));
      pruefe(b2?.buch === 1 && b2?.tag === 3, "nach Aus und An: rotes Buch, Tag 3");
      g2.laufe(800);
      g2.tippe("schild", 1300);
      const tag3 = g2.warteAufZeile(/^Tag 3 beginnt/, 30000);
      pruefe(tag3 !== null && g2.gehoert.length >= 1, "Schild halten: Rückblick, dann beginnt Tag 3");
      const speicher2 = stapelBericht(g2);
      pruefeImmer(g2, "rückblick");
      zahlen.stapelBedienungBytes = Math.max(speicher.stapelZeiger, speicher2.stapelZeiger);
      if (symbole) {
        const erlaubt = Math.floor(((0x20042000 - symbole.stapelUnten) * 3) / 4);
        pruefe(zahlen.stapelBedienungBytes <= erlaubt, `Stapel bei Menü und Büchern: ${zahlen.stapelBedienungBytes} Byte, erlaubt ${erlaubt}`);
      }
      sag(`Menü, drei Bücher, gestern noch einmal, Rückblick: wie beschrieben; Stapel dabei höchstens ${zahlen.stapelBedienungBytes} Byte`);
    },
  },

  takt: {
    gruppe: 3,
    titel: "Der Tonausgang an den Pins (I2S)",
    lauf() {
      const g = neuesGeraet(new Abbild(karte.abbild));
      schalteEin(g);
      g.laufe(300);
      g.tippe("erzaehl");
      g.laufe(1200); // der erste Satz läuft
      g.optionen.pins = true;
      const abWort = g.ton.woerter.length;
      const ausDatei0 = g.ton.werte % HOCH_FAKTOR; // 0: Das erste gemessene Wort ist ein Wert der Datei
      const t0 = g.ms;
      g.laufe(250);
      g.optionen.pins = false;
      const dauer = g.ms - t0;
      const { links, rechts } = g.i2sWorte();
      const woerter = g.ton.woerter.slice(abWort);
      const erwartet = woerter.map((w) => w >>> 16);
      // Die Pins hinken dem Lesen aus der Schlange ein Wort hinterher: die Stelle suchen, ab der beide gleich laufen.
      let versatz = -1;
      for (let v = 0; v < 4 && versatz < 0; v++) {
        let gleich = links.length > 200;
        for (let i = 2; i < 200 && gleich; i++) gleich = links[i + v] === erwartet[i];
        if (gleich) versatz = v;
      }
      pruefe(versatz >= 0, "an den Pins kommen die Werte so an, wie die Firmware sie schickt (linker Kanal)");
      let falsch = 0;
      const n = Math.min(links.length - 4, rechts.length - 4, erwartet.length - 4);
      for (let i = 2; i < n && versatz >= 0; i++) {
        if (links[i + versatz] !== erwartet[i] || rechts[i + versatz] !== (woerter[i] & 0xffff)) falsch++;
      }
      pruefe(falsch === 0, `${falsch} von ${n} Werten kamen an den Pins anders an`);
      pruefe(erwartet.some((w) => w !== 0), "in der Messzeit spielte Ton");
      const rate = (links.length / dauer) * 1000;
      pruefe(Math.abs(rate - 48000) < 480, `Abtastrate an den Pins ${rate.toFixed(0)} Hz statt 48000 (der Verstärker MAX98357A kann 24000 nicht)`);
      // Die Datei hat 24.000 Werte je Sekunde. Jedes zweite Wort ist ein Wert der Datei, dazwischen liegt je einer, den
      // die Firmware aus den sechs davor und den sechs danach berechnet (main/kb_rp_hoch.c). Hier dieselbe Rechnung noch
      // einmal, ohne Rücksicht darauf, wo in der Firmware ein Block endet: Eine Naht zwischen zwei Blöcken fiele auf.
      const GEWICHT = [10283, -3022, 1395, -653, 268, -79];
      const wert = (i) => (woerter[i] << 16) >> 16;
      let berechnet = 0;
      let andersBerechnet = 0;
      for (let i = 11 + ((11 + ausDatei0) % 2 === 0 ? 1 : 0); i + 11 < woerter.length; i += 2) {
        let summe = 8192;
        GEWICHT.forEach((gewicht, k) => (summe += gewicht * (wert(i - 1 - 2 * k) + wert(i + 1 + 2 * k))));
        const soll = Math.max(-32768, Math.min(32767, summe >> 14));
        berechnet++;
        if (soll !== wert(i)) andersBerechnet++;
      }
      pruefe(berechnet > 1000 && andersBerechnet === 0, `${andersBerechnet} von ${berechnet} Zwischenwerten sind anders als berechnet`);
      pruefe(g.verstaerkerAn(), "der Verstärker ist an, solange Ton spielt");
      zahlen.abtastrateHz = Math.round(rate);
      sag(`${n} Werte an den Pins gelesen: alle richtig, links und rechts gleich, ${rate.toFixed(0)} Hz; ${berechnet} Zwischenwerte nachgerechnet`);
    },
  },

  "langsame-karte": {
    gruppe: 4,
    titel: "Eine träge Karte, die immer wieder hängt",
    lauf() {
      const g = neuesGeraet(new Abbild(karte.abbild), { sd: { leseMs: 2, schreibMs: 150, haenger: { jeder: 250, ms: 250 } } });
      pruefe(bereit(schalteEin(g))?.tag === 1, "die träge Karte wird gelesen");
      g.laufe(300);
      const t = spieleTag(g);
      pruefe(t.ende && / 0 fehlten/.test(t.ende.text), `Tag 1 auf der trägen Karte: ${t.ende?.text ?? "ging nicht zu Ende"}`);
      const stuecke = g.gehoert.filter((x) => x.art === "T" || x.art === "K");
      const mitStille = stuecke.filter((x) => x.luecken > 0);
      const laengste = Math.max(0, ...stuecke.map((x) => x.laengsteLuecke)) / 24;
      pruefe(laengste <= 300, `längste Stille mitten in einem Tonstück ${laengste.toFixed(0)} ms (die Karte hing 250 ms)`);
      pruefe(bereit(g.warteAufZeile(/^Bereit\./, 8000))?.tag === 2, "auch die träge Karte speichert den Tag");
      pruefeImmer(g, "langsame-karte");
      zahlen.traegeKarteStille = mitStille.length;
      sag(`Tag 1 lief durch und ist gespeichert; ${mitStille.length} von ${stuecke.length} Tonstücken hatten kurz Stille (längste ${laengste.toFixed(0)} ms): Das Gerät spielt danach weiter`);
    },
  },

  ruhe: {
    gruppe: 3,
    titel: "Warten und liegen lassen: Licht aus, Verstärker aus, der Prozessor schläft",
    lauf() {
      const g = neuesGeraet(new Abbild(karte.abbild));
      pruefe(bereit(schalteEin(g))?.tag === 1, "frische Karte: Tag 1");
      g.laufe(2000);
      // Bereit: Die Erzähltaste atmet, die Wahltasten sind aus, der Verstärker ist aus.
      let min = 1;
      let max = 0;
      const wach0 = g.wachNs;
      const schlaf0 = g.schlafNs;
      const lesen0 = g.sd.zaehler.befehle;
      let andereAn = 0;
      for (let i = 0; i < 100; i++) {
        g.laufe(100);
        const h = g.licht();
        min = Math.min(min, h.erzaehl);
        max = Math.max(max, h.erzaehl);
        andereAn = Math.max(andereAn, h.schwert, h.schild, h.laterne);
      }
      const wachBereit = (g.wachNs - wach0) / (g.wachNs - wach0 + g.schlafNs - schlaf0);
      pruefe(max > 0.05 && max - min > 0.03, `bereit: Die Erzähltaste atmet (Helligkeit ${min.toFixed(2)} bis ${max.toFixed(2)})`);
      pruefe(andereAn === 0, "bereit: Die drei Wahltasten sind aus");
      pruefe(!g.verstaerkerAn(), "bereit: Der Verstärker ist aus");
      pruefe(wachBereit < 0.02, `bereit: Der Prozessor arbeitet ${(wachBereit * 100).toFixed(1)} % der Zeit (erlaubt 2 %; der Rest ist Schlaf)`);
      pruefe(g.sd.zaehler.befehle === lesen0, `bereit: Die Firmware lässt die Karte in Ruhe (${g.sd.zaehler.befehle - lesen0} Befehle in 10 s)`);

      // Liegen lassen: Nach KB_DUNKEL_S (300 s) ohne Druck und ohne Ton sind alle Lichter aus.
      g.laufe(300000);
      const wach1 = g.wachNs;
      const schlaf1 = g.schlafNs;
      let hellste = 0;
      for (let i = 0; i < 100; i++) {
        g.laufe(100);
        hellste = Math.max(hellste, ...Object.values(g.licht()));
      }
      const wachDunkel = (g.wachNs - wach1) / (g.wachNs - wach1 + g.schlafNs - schlaf1);
      pruefe(hellste === 0, `nach 5 Minuten ohne Druck sind alle Lichter aus (hellstes: ${hellste.toFixed(3)})`);
      pruefe(!g.verstaerkerAn(), "im Dunkeln ist der Verstärker aus");
      pruefe(wachDunkel < 0.02, `im Dunkeln arbeitet der Prozessor ${(wachDunkel * 100).toFixed(1)} % der Zeit (erlaubt 2 %)`);

      // Ein Druck weckt: Das Licht ist wieder da, und der Druck zählt wie immer (der Tag beginnt).
      g.tippe("erzaehl");
      const beginnt = g.warteAufZeile(/^Tag 1 beginnt/, 5000);
      pruefe(beginnt !== null, "ein Druck auf das dunkle Gerät startet den Tag");
      g.laufe(1500);
      pruefe(g.gehoert.length >= 1 && g.verstaerkerAn(), "danach ist etwas zu hören, der Verstärker ist an");
      pruefeImmer(g, "ruhe");
      zahlen.wachBereitProzent = Math.round(wachBereit * 1000) / 10;
      zahlen.wachDunkelProzent = Math.round(wachDunkel * 1000) / 10;
      sag(`bereit: Erzähltaste atmet, Verstärker aus, der Prozessor arbeitet ${(wachBereit * 100).toFixed(1)} % der Zeit; nach 5 Minuten alles dunkel (${(wachDunkel * 100).toFixed(1)} %); ein Druck weckt`);
    },
  },

  "andere-karten": {
    gruppe: 4,
    titel: "Andere Karten: eine alte kleine (bis 2 GB) und eine anders formatierte",
    lauf() {
      // 1. Eine alte kleine Karte (SDSC, bis 2 GB): Der Treiber der Karte kann sie nicht. Das Gerät muss das sagen,
      //    darf nicht hängen, und eine passende Karte danach muss ohne Aus- und Einschalten gehen.
      const leer = join(wahl.ordner, "klein-leer.img");
      const fd = openSync(leer, "w");
      ftruncateSync(fd, 512 * 1024 * 1024);
      closeSync(fd);
      const g = neuesGeraet(new Abbild(leer), { sd: { klein: true } });
      const z = schalteEin(g);
      pruefe(z && /^Keine Speicherkarte/.test(z.text) && /4 bis 32 GB/.test(z.text), `kleine Karte: Das Gerät sagt, welche Karte es braucht (${z?.text ?? "keine Meldung"})`);
      g.laufe(3000);
      pruefe(g.gehoert.length === 0 && !g.verstaerkerAn(), "kleine Karte: Das Gerät bleibt still");
      pruefeImmer(g, "kleine Karte");
      g.karte(new Abbild(karte.abbild), {});
      const gelesen = g.warteAufZeile(/^Karte gelesen/, 12000);
      pruefe(gelesen !== null, "nach der kleinen Karte liest das Gerät eine passende Karte, ohne Aus- und Einschalten");
      pruefe(bereit(g.warteAufZeile(/^Bereit\./, 3000))?.tag === 1, "und ist bereit für Tag 1");
      pruefeImmer(g, "passende Karte nach der kleinen");
      g.aus();

      // 2. Anders formatiert: FAT32 mit kleinen Clustern (4 KB, wie frisch am Rechner formatiert) und ohne
      //    Partitionstabelle (das Dateisystem beginnt im ersten Sektor).
      const k = baueKarte({ ziel: join(wahl.ordner, "karte-anders"), tempo: Number(wahl.tempo), groesseMb: 4096, clusterKb: 4, ohnePartition: true });
      const abbild = new Abbild(k.abbild);
      const g2 = neuesGeraet(abbild, { laengen: k.laengen });
      pruefe(bereit(schalteEin(g2))?.tag === 1, "die anders formatierte Karte wird gelesen");
      const sektoren = [];
      g2.sd.beiSchreiben = (sektor) => {
        sektoren.push(sektor);
        return "ok";
      };
      g2.laufe(300);
      const t = spieleTag(g2);
      pruefe(t.ende && / 0 fehlten/.test(t.ende.text), `Tag 1 auf der anders formatierten Karte: ${t.ende?.text ?? "ging nicht zu Ende"}`);
      const stuecke = g2.gehoert.filter((x) => x.art === "T" || x.art === "K");
      pruefe(stuecke.length >= 30 && stuecke.every((x) => x.luecken === 0), `Tag 1: ${stuecke.length} Tonstücke, ${stuecke.filter((x) => x.luecken).length} mit Stille mittendrin`);
      pruefe(bereit(g2.warteAufZeile(/^Bereit\./, 8000))?.tag === 2, "auch diese Karte speichert den Tag");
      pruefeImmer(g2, "andere-karten");
      g2.aus();
      pruefeNurInsFreie(sektoren, k.abbild, "anders formatierte Karte");
      abbild.speichere(join(wahl.ordner, "anders.img"));
      pruefe(liesAusAbbild(join(wahl.ordner, "anders.img"), "KUNIBERT/STAND/STAND.TXT", 0) !== null, "KUNIBERT/STAND/STAND.TXT liegt auf der Karte");
      pruefe(pruefeDateisystem(join(wahl.ordner, "anders.img"), 0).sauber, "das Dateisystem ist danach sauber");
      pruefeOhneZeit(join(wahl.ordner, "anders.img"), "anders formatierte Karte", 0);
      const wieder = neuesGeraet(abbild, { laengen: k.laengen });
      pruefe(bereit(schalteEin(wieder))?.tag === 2, "nach Aus und An ist Tag 2 dran");
      wieder.aus();
      sag("kleine Karte bis 2 GB: Das Gerät sagt, dass es 4 bis 32 GB braucht, und liest danach eine passende Karte");
      sag(`FAT32 mit 4-KB-Clustern, ohne Partitionstabelle: Tag 1 lief durch (${stuecke.length} Tonstücke) und ist gespeichert`);
    },
  },

  pruefsummen: {
    gruppe: 1,
    titel: "Eine Karte, die keine Prüfsummen kann",
    lauf() {
      // 1. Die Karte lehnt „Prüfsummen an“ (CMD59) ab und schickt statt der Prüfsumme 0xFFFF. Die SD-Vorschrift erlaubt
      //    das. Das Gerät muss sie trotzdem lesen, spielen und beschreiben.
      const abbild = new Abbild(karte.abbild);
      const g = neuesGeraet(abbild, { sd: { pruefsummen: "leer" } });
      const z = schalteEin(g);
      if (pruefe(bereit(z)?.tag === 1, `eine Karte ohne Prüfsummen wird gelesen (${z?.text ?? "keine Meldung"})`)) {
        g.laufe(300);
        const t = spieleTag(g);
        pruefe(t.ende && / 0 fehlten/.test(t.ende.text), `Tag 1 auf der Karte ohne Prüfsummen: ${t.ende?.text ?? "ging nicht zu Ende"}`);
        pruefe(bereit(g.warteAufZeile(/^Bereit\./, 8000))?.tag === 2, "auch diese Karte speichert den Tag");
        pruefeImmer(g, "Karte ohne Prüfsummen");
      }
      g.aus();
      abbild.speichere(join(wahl.ordner, "ohne-pruefsummen.img"));
      pruefe(pruefeDateisystem(join(wahl.ordner, "ohne-pruefsummen.img")).sauber, "das Dateisystem der Karte ohne Prüfsummen ist danach sauber");
      const wieder = neuesGeraet(abbild, { sd: { pruefsummen: "leer" } });
      pruefe(bereit(schalteEin(wieder))?.tag === 2, "nach Aus und An ist Tag 2 dran");

      // 2. Danach eine gewöhnliche Karte, ohne Aus- und Einschalten: Jetzt gelten Prüfsummen wieder.
      wieder.karte(null);
      wieder.laufe(200);
      wieder.tippe("erzaehl");
      wieder.warteAufZeile(/^(Keine Speicherkarte|KUNIBERT\/STAFFEL)/, 12000);
      wieder.karte(new Abbild(karte.abbild), {});
      pruefe(bereit(wieder.warteAufZeile(/^Bereit\./, 20000))?.tag === 1, "danach liest das Gerät eine gewöhnliche Karte");
      pruefe(wieder.sd.crcAn, "und schaltet bei ihr die Prüfsummen wieder ein");
      pruefeImmer(wieder, "gewöhnliche Karte danach");
      wieder.aus();

      // 3. Eine Karte, die CMD59 ablehnt, aber richtige Prüfsummen schickt.
      const g3 = neuesGeraet(new Abbild(karte.abbild), { sd: { pruefsummen: "abgelehnt" } });
      pruefe(bereit(schalteEin(g3))?.tag === 1, "eine Karte, die CMD59 ablehnt und trotzdem Prüfsummen schickt, wird gelesen");
      pruefeImmer(g3, "Karte lehnt CMD59 ab");
      g3.aus();
      sag("Karte ohne Prüfsummen: gelesen, Tag 1 gespielt und gespeichert; danach bei einer gewöhnlichen Karte wieder mit Prüfsummen");
    },
  },

  stoerung: {
    gruppe: 2,
    titel: "Eine gestörte Leitung zur Karte: Unterwegs kippen Bits",
    lauf() {
      // 1. Lesen: In jedem 40. Block kippt ein Bit. Dank Prüfsumme merkt es der Treiber und liest noch einmal.
      const g = neuesGeraet(new Abbild(karte.abbild), { sd: { stoerung: { lesen: 40 } } });
      if (pruefe(bereit(schalteEin(g))?.tag === 1, "mit gestörter Leitung wird die Karte gelesen")) {
        g.laufe(300);
        const t = spieleTag(g, { maxMs: 20000 }); // ein Stück des Tages reicht
        const stuecke = g.gehoert.filter((x) => x.art === "T" || x.art === "K");
        const falsch = g.gehoert.filter((x) => x.art === "unbekannt" || ((x.art === "T" || x.art === "K") && !x.ganz));
        pruefe(stuecke.length >= 15 && falsch.length === 0, `mit gestörter Leitung kamen ${falsch.length} von ${stuecke.length} Tonstücken falsch an${t.ende ? " (der Tag ging zu Ende)" : ""}`);
        pruefe(g.sd.zaehler.gestoertLesen >= 10, `nur ${g.sd.zaehler.gestoertLesen} Störungen beim Lesen`);
        sag(`Lesen: ${g.sd.zaehler.gestoertLesen} Blöcke verfälscht, alle bemerkt und noch einmal gelesen; ${stuecke.length} Tonstücke, keines falsch`);
      }
      g.aus();

      // 2. Schreiben: Das Buch wechseln schreibt BUCH.TXT. Erst zählen, wie viele Blöcke das sind, dann jeden einmal
      //    verfälschen. Danach muss das Buch trotzdem gespeichert und das Dateisystem heil sein. Das gilt auch für eine
      //    Karte ohne Prüfsummen: Sie nimmt den falschen Block an und merkt nichts.
      const wechsle = (sd) => {
        const abbild = new Abbild(karte.abbild);
        const h = neuesGeraet(abbild, { sd });
        if (bereit(schalteEin(h))?.buch !== 1) return { gut: false, was: "die Karte wird nicht gelesen" };
        h.laufe(300);
        h.druecke("erzaehl");
        h.laufe(150);
        h.tippe("schild");
        h.laufe(100);
        h.lasse("erzaehl");
        h.laufe(1200);
        const { empfangen, gestoertSchreiben } = h.sd.zaehler;
        h.aus();
        const bild = join(wahl.ordner, "gestoert.img");
        abbild.speichere(bild);
        const buch = liesAusAbbild(bild, "KUNIBERT/STAND/BUCH.TXT")?.toString() ?? null;
        const sauber = pruefeDateisystem(bild).sauber;
        return { gut: buch === "2\n" && sauber, was: `BUCH.TXT ${JSON.stringify(buch)}, Dateisystem ${sauber ? "sauber" : "beschädigt"}`, empfangen, gestoert: gestoertSchreiben };
      };
      const heil = wechsle({});
      pruefe(heil.gut && heil.empfangen >= 3, `ohne Störung: ${heil.was}, ${heil.empfangen} Blöcke geschrieben`);
      for (const [art, sd] of [["Karte mit Prüfsummen", {}], ["Karte ohne Prüfsummen", { pruefsummen: "leer" }]]) {
        let verloren = 0;
        for (let n = 1; n <= heil.empfangen; n++) {
          const r = wechsle({ ...sd, stoerung: { schreibenNur: n } });
          if (!r.gut || r.gestoert !== 1) {
            verloren++;
            if (verloren <= 3) pruefe(false, `${art}, Block ${n} von ${heil.empfangen} beim Schreiben verfälscht: ${r.was}${r.gestoert === 1 ? "" : " (nicht gestört)"}`);
          }
        }
        pruefe(verloren === 0, `${art}: ${verloren} von ${heil.empfangen} verfälschten Blöcken blieben unbemerkt`);
        if (verloren === 0) sag(`Schreiben, ${art}: jeden der ${heil.empfangen} Blöcke einmal verfälscht, jedes Mal bemerkt und noch einmal geschrieben`);
      }
    },
  },

  unlesbar: {
    gruppe: 2,
    titel: "Eine beschädigte Karte: Stellen, die sich nicht mehr lesen lassen",
    lauf() {
      // 1. Hinter der Geschichte lässt sich die Belegungstabelle nicht lesen. Dort sucht das Gerät eine Stelle für den
      //    Stand (main/kb_rp_platz.c). An jeder kaputten Stelle wartet der Kartentreiber dreimal zwei Sekunden: Mehr als
      //    eine darf es nicht versuchen, sonst bleibt es minutenlang dunkel.
      const abbild = new Abbild(karte.abbild);
      const fat = belegungstabelle(abbild);
      const g = neuesGeraet(abbild, { sd: { unlesbar: (s) => s > fat.leer && s < fat.bis } });
      const z = schalteEin(g);
      pruefe(bereit(z)?.tag === 1, `Belegungstabelle hinter der Geschichte unlesbar: ${z?.text ?? "nach 12 s keine Meldung"}`);
      pruefe(g.sd.zaehler.unlesbar > 0, "das Gerät hat eine kaputte Stelle getroffen (sonst prüft dies nichts)");
      g.laufe(300);
      g.druecke("erzaehl");
      g.laufe(150);
      g.tippe("schild");
      g.laufe(100);
      g.lasse("erzaehl");
      g.laufe(3000);
      g.tippe("erzaehl");
      g.laufe(3000);
      pruefe(g.gehoert.length >= 2, `das Gerät erzählt trotzdem (${g.gehoert.length} Tonstücke)`);
      pruefeImmer(g, "unlesbar");
      g.aus();
      abbild.speichere(join(wahl.ordner, "unlesbar.img"));
      const buch = liesAusAbbild(join(wahl.ordner, "unlesbar.img"), "KUNIBERT/STAND/BUCH.TXT")?.toString();
      pruefe(buch === "2\n", `und es speichert (BUCH.TXT: ${JSON.stringify(buch)})`);
      if (z) sag(`Belegungstabelle hinter der Geschichte unlesbar: nach ${(z.ms / 1000).toFixed(1)} s bereit`);

      // 2. Mitten in einer Tondatei ist eine Stelle kaputt. Der Satz bricht ab, die Geschichte geht weiter, und der Tag
      //    zählt. Sonst käme das Kind nie über diesen Satz hinaus: Der Tag begönne jedes Mal von vorn.
      const kaputteStelle = new Set();
      const heil = new Abbild(karte.abbild);
      const m = neuesGeraet(heil, { sd: { unlesbar: (s) => kaputteStelle.has(s) } });
      pruefe(bereit(schalteEin(m))?.tag === 1, "die Karte mit einer kaputten Tondatei wird gelesen");
      let dateien = 0;
      m.sd.beiLesen = (s) => {
        if (heil.lies(s).toString("latin1", 0, 4) === "RIFF" && ++dateien === 8) kaputteStelle.add(s + 1);
      };
      m.laufe(300);
      const tag = spieleTag(m);
      pruefe(kaputteStelle.size === 1 && m.sd.zaehler.unlesbar > 0, "das Gerät hat die kaputte Stelle getroffen (sonst prüft dies nichts)");
      pruefe(/ 1 fehlten/.test(tag.ende?.text ?? ""), `Tag mit einer kaputten Stelle: ${tag.ende?.text ?? "ging nicht zu Ende"}`);
      pruefe(m.gehoert.filter((x) => x.art === "T").length > 50, `danach geht die Geschichte weiter (${m.gehoert.length} Tonstücke)`);
      pruefe(bereit(m.warteAufZeile(/^Bereit\./, 15000))?.tag === 2, "der Tag zählt: Danach ist Tag 2 dran");
      const stille = Math.max(...m.gehoert.map((x) => x.pauseMs));
      pruefe(stille < 8000, `an der kaputten Stelle ist es ${(stille / 1000).toFixed(1)} s still (erlaubt 8)`);
      pruefeImmer(m, "unlesbar, Tondatei");
      m.aus();
      sag(`eine kaputte Stelle in einer Tondatei: ${(stille / 1000).toFixed(1)} s Stille, dann geht der Tag weiter und zählt`);

      // 3. Nach dem Einbinden lässt sich gar nichts mehr lesen: Das Gerät sagt es, blinkt und nimmt die nächste Karte.
      let kaputt = false;
      const h = neuesGeraet(new Abbild(karte.abbild), { sd: { unlesbar: (s) => {
        const jetzt = kaputt;
        if (s === ERSTER_SEKTOR + 1) kaputt = true; // FSINFO ist das Letzte, was FatFs beim Einbinden liest.
        return jetzt;
      } } });
      h.an();
      const meldung = h.warteAufZeile(ERSTE_ZEILE, 60000);
      pruefe(/^KUNIBERT\/STAFFEL\.KB lässt sich nicht lesen/.test(meldung?.text ?? ""), `Karte ganz kaputt: ${meldung?.text ?? "nach 60 s keine Meldung"}`);
      h.karte(new Abbild(karte.abbild), {});
      const wieder = bereit(h.warteAufZeile(/^Bereit\./, 60000));
      pruefe(wieder?.tag === 1, "danach liest das Gerät eine heile Karte");
      if (meldung && wieder) sag(`gar nichts mehr lesbar: Meldung nach ${(meldung.ms / 1000).toFixed(1)} s, danach geht eine heile Karte`);
      h.aus();
    },
  },

  schreibfehler: {
    gruppe: 4,
    titel: "Eine Karte, die nichts annimmt: an einigen Stellen nicht oder gar nichts mehr",
    lauf() {
      // FatFs hält einen Block fest, den die Karte nicht annahm, und liest nichts mehr, bis er geschrieben ist
      // (main/kb_rp_platz.h). Das Gerät muss trotzdem weiter erzählen. Vorher fehlte der letzte Satz mit dem Abendlied.
      const tagMit = (abbild, beiSchreiben) => {
        const g = neuesGeraet(abbild);
        pruefe(bereit(schalteEin(g))?.tag === 1, "die Karte wird gelesen");
        g.sd.beiSchreiben = beiSchreiben;
        g.laufe(300);
        const { ende } = spieleTag(g);
        g.laufe(3000);
        const nachher = bereit(g.zeilen.slice(g.zeilen.indexOf(ende)).find((z) => /^Bereit\./.test(z.text)));
        const gespeichert = g.zeilen.find((z) => /^Tag vor dem letzten Stück gespeichert/.test(z.text))?.text ?? "nicht gespeichert";
        return { g, ende: ende?.text ?? "Der Tag ging nicht zu Ende", nachher, gespeichert, stuecke: g.gehoert.map((x) => x.nummer) };
      };
      const hinweis = stueck("Wenn du die Erzähltaste lange drückst, hörst du, was du noch tun kannst.");

      // 1. Drei Stellen der Belegungstabelle nehmen nichts an, und zwar die ersten drei, die das Gerät für den Stand
      //    aussucht: Es weicht jedes Mal weiter aus, und der Tag ist gespeichert.
      const abbild = new Abbild(karte.abbild);
      const fat = belegungstabelle(abbild);
      const geschrieben = [];
      const { schlecht, beiSchreiben } = schlechteStellen(abbild, 3, geschrieben);
      const drei = tagMit(abbild, beiSchreiben);
      pruefe(schlecht.size === 3, `das Gerät hat drei schlechte Stellen getroffen (${schlecht.size}; sonst prüft dies nichts)`);
      pruefe(/ 0 fehlten/.test(drei.ende) && /gespeichert\.$/.test(drei.gespeichert), `drei Stellen nehmen nichts an: ${drei.gespeichert} ${drei.ende}`);
      pruefe(drei.nachher?.tag === 2 && drei.stuecke.at(-1) === hinweis, "danach ist Tag 2 dran, und der Hinweis auf das Menü war zu hören");
      pruefe(geschrieben.some((s) => s >= fat.von && s < fat.bis), "der Stand liegt an einer anderen Stelle");
      pruefeImmer(drei.g, "drei Stellen nehmen nichts an");
      drei.g.aus();
      pruefeNurInsFreie(geschrieben, karte.abbild, "drei Stellen nehmen nichts an");
      const bild = join(wahl.ordner, "ausgewichen.img");
      abbild.speichere(bild);
      pruefe(pruefeDateisystem(bild).sauber, "das Dateisystem ist danach sauber");
      const wieder = neuesGeraet(abbild);
      pruefe(bereit(schalteEin(wieder))?.tag === 2, "nach Aus und An ist Tag 2 dran");
      wieder.aus();
      const stand = liesAusAbbild(bild, "KUNIBERT/STAND/STAND.TXT");
      const ganzerTag = drei.stuecke.slice(0, -1); // ohne den Hinweis: Er kommt nur nach einem gespeicherten Tag.

      // 2. Die Karte nimmt gar nichts an. So enden viele Karten: Sie lassen sich nur noch lesen. Einmal sagt sie es, einmal
      //    nicht (dann merkt es nur, wer zurückliest: main/kb_rp_sd.c). Der Tag ist ganz zu hören, gespeichert ist er nicht.
      let laengstePause = 0;
      for (const [art, antwort] of [["Karte lehnt alles ab", "abgelehnt"], ["Karte tut nur so, als ob sie schreibt", "weg"]]) {
        const t = tagMit(new Abbild(karte.abbild), () => antwort);
        pruefe(/mit Fehler/.test(t.gespeichert), `${art}: Das Gerät merkt es (${t.gespeichert})`);
        pruefe(t.stuecke.join() === ganzerTag.join(), `${art}: Der Tag ist ganz zu hören (${t.stuecke.length} von ${ganzerTag.length} Tonstücken; ${t.ende})`);
        pruefe(t.nachher?.tag === 1, `${art}: Danach ist das Gerät wieder bereit, mit Tag 1`);
        // Gespeichert wird vor dem letzten Stück. Alle Versuche zusammen dürfen dort keine lange Pause machen.
        laengstePause = Math.max(laengstePause, t.g.gehoert.at(-1).pauseMs);
        pruefe(t.g.gehoert.at(-1).pauseMs < 1000, `${art}: ${Math.round(t.g.gehoert.at(-1).pauseMs)} ms Stille vor dem letzten Satz (höchstens 1000)`);
        pruefeImmer(t.g, art);
        t.g.aus();
      }

      // 3. Schon beim Einschalten will das Gerät etwas schreiben, und die Karte nimmt nichts an: Der Ordner STAND fehlt,
      //    oder ein Stromausfall ließ STAND.NEU liegen (dann gilt dieser Stand), nach Tag 1 allein, später neben dem alten
      //    STAND.TXT. Jedes Mal wird es bereit und erzählt.
      const umgebung = { env: { ...process.env, MTOOLS_SKIP_CHECK: "1" } };
      const neu = join(wahl.ordner, "STAND.NEU");
      const alt = join(wahl.ordner, "STAND.TXT");
      writeFileSync(neu, stand ?? "");
      writeFileSync(alt, "#ENDE\n");
      const legeHin = (ort, ...dateien) => {
        for (const datei of dateien) execFileSync("mcopy", ["-i", ort, datei, "::KUNIBERT/STAND/"], umgebung);
      };
      for (const [art, tag, befehl] of [
        ["Ordner STAND fehlt", 1, (ort) => execFileSync("mrd", ["-i", ort, "::KUNIBERT/STAND"], umgebung)],
        ["STAND.NEU liegt noch da", 2, (ort) => legeHin(ort, neu)],
        ["STAND.NEU liegt neben einem alten STAND.TXT", 2, (ort) => legeHin(ort, alt, neu)],
      ]) {
        const nurLesen = join(wahl.ordner, "nur-lesen.img");
        new Abbild(karte.abbild).speichere(nurLesen);
        befehl(`${nurLesen}@@${karte.partitionBytes}`);
        const h = neuesGeraet(new Abbild(nurLesen));
        h.an();
        h.sd.beiSchreiben = () => "abgelehnt";
        const z = h.warteAufZeile(ERSTE_ZEILE, 12000);
        pruefe(bereit(z)?.tag === tag, `${art}, und die Karte nimmt nichts an: ${z?.text ?? "nach 12 s keine Meldung"} (erwartet Tag ${tag})`);
        pruefe(h.sd.zaehler.abgelehnt > 0, `${art}: Das Gerät wollte etwas schreiben (sonst prüft dies nichts)`);
        h.laufe(300);
        h.tippe("erzaehl");
        h.laufe(3000);
        pruefe(h.gehoert.length >= 2, `${art}: Das Gerät erzählt trotzdem (${h.gehoert.length} Tonstücke)`);
        pruefeImmer(h, art);
        h.aus();
      }
      sag(`drei Stellen nehmen nichts an: Der Stand kommt an die vierte, Tag 2 ist dran, das Dateisystem ist sauber`);
      sag(`nimmt gar nichts an: Alle ${ganzerTag.length} Tonstücke des Tages sind zu hören (${Math.round(laengstePause)} ms Stille vor dem letzten), das Gerät merkt den Fehler und ist wieder bereit`);
    },
  },

  absturz: {
    gruppe: 3,
    titel: "Absturz mitten im Satz; eine STAFFEL.KB, die nicht in den Speicher passt",
    lauf() {
      const g = neuesGeraet(new Abbild(karte.abbild));
      pruefe(bereit(schalteEin(g))?.tag === 1, "frische Karte: Tag 1");
      // Fünf Abstürze zu verschiedenen Zeiten, der letzte über panic() des Pico-SDK. Jedes Mal: sofort still, Neustart,
      // die Karte (sie behielt ihren Strom, vielleicht mitten im Lesen) wird wieder gelesen, das Gerät ist bereit.
      let laengste = 0;
      for (const [i, warte] of [900, 1337, 1811, 2222, 1500].entries()) {
        g.laufe(400);
        g.tippe("erzaehl");
        g.laufe(warte);
        const art = i === 4 ? "panic()" : `Absturz ${i + 1}`;
        pruefe(g.verstaerkerAn() && g.gehoert.length + (g.hoerer.jetzt ? 1 : 0) > 0, `${art}: Vorher war etwas zu hören`);
        const stelle = g.mcu.core.PC;
        const ab = g.zeilen.length;
        const t0 = g.ms;
        if (i === 4) {
          if (!pruefe(symbole?.panic > 0, "ohne --elf ist die Adresse von panic() nicht bekannt")) break;
          g.mcu.core.registers[0] = 0;
          g.mcu.core.waiting = false;
          g.mcu.core.PC = symbole.panic;
        } else {
          g.stuerzeAb();
        }
        g.laufe(50);
        laengste = i === 4 ? laengste : Math.max(laengste, g.ms - t0);
        if (!pruefe(g.neustart, `${art}: Das Gerät startet neu`)) break;
        pruefe(!g.verstaerkerAn(), `${art}: Der Verstärker ist aus`);
        pruefe(g.mcu.pio[0].machines.every((m) => !m.enabled), `${art}: Der Takt zum Verstärker steht`);
        g.starteNeu();
        const zeile = g.warteAufZeile(/^Das Gerät ist abgestürzt/, 5000);
        if (i < 4) pruefe(zeile?.text.includes(`(Stelle 0x${stelle.toString(16).padStart(8, "0")},`), `${art} an 0x${stelle.toString(16)} steht im Protokoll: ${zeile?.text ?? "nichts"}`);
        else pruefe(zeile !== null && g.zeilen.slice(ab).some((z) => /PANIC/.test(z.text)), "panic() steht im Protokoll, danach der Neustart");
        pruefe(bereit(g.warteAufZeile(ERSTE_ZEILE, 12000))?.tag === 1, `${art}: Danach ist das Gerät wieder bereit`);
        pruefe(g.sd.verstoesse.length === 0, `${art}: Nach dem Neustart spricht die Firmware falsch mit der Karte: ${g.sd.verstoesse.slice(0, 2).join("; ")}`);
      }
      pruefe(laengste < 0.1, `vom Absturz bis zur Ruhe vergingen ${laengste.toFixed(3)} ms (erlaubt 0,1)`);
      g.laufe(400);
      g.tippe("erzaehl");
      g.laufe(3000);
      pruefe(g.gehoert.length >= 1, "und der Tag lässt sich wieder starten");
      g.aus();
      // Ein gewöhnlicher Start meldet keinen Absturz.
      const heil = neuesGeraet(new Abbild(karte.abbild));
      schalteEin(heil);
      pruefe(!heil.zeilen.some((z) => /abgestürzt/.test(z.text)), "nach dem Einschalten steht nichts von einem Absturz im Protokoll");
      heil.aus();

      // Eine Staffel-Datei, für die der Arbeitsspeicher nicht reicht: Das Gerät sagt es und blinkt. Es stürzt nicht ab.
      const gross = join(wahl.ordner, "gross.img");
      const datei = join(wahl.ordner, "STAFFEL.KB");
      new Abbild(karte.abbild).speichere(gross);
      writeFileSync(datei, Buffer.concat([readFileSync(join(karte.karte, "KUNIBERT", "STAFFEL.KB")), Buffer.alloc(250000)]).subarray(0, 250000));
      execFileSync("mcopy", ["-o", "-i", `${gross}@@${karte.partitionBytes}`, datei, "::KUNIBERT/STAFFEL.KB"], { env: { ...process.env, MTOOLS_SKIP_CHECK: "1" } });
      const g2 = neuesGeraet(new Abbild(gross));
      const z = schalteEin(g2);
      pruefe(z !== null && /^KUNIBERT\/STAFFEL\.KB lässt sich nicht lesen \(Fehler 3\)/.test(z.text), `zu große STAFFEL.KB: ${z?.text ?? "keine Meldung"}`);
      let min = 1;
      let max = 0;
      for (let i = 0; i < 40; i++) {
        g2.laufe(100);
        const h = g2.licht().erzaehl;
        min = Math.min(min, h);
        max = Math.max(max, h);
      }
      pruefe(!g2.neustart && max - min > 0.2, "zu große STAFFEL.KB: Das Gerät läuft weiter, die Erzähltaste blinkt");
      g2.aus();
      zahlen.absturzRuheMs = Math.round(laengste * 10000) / 10000;
      sag(`fünf Abstürze: nach höchstens ${(laengste * 1000).toFixed(0)} µs still, dann Neustart und wieder bereit; die Stelle steht im Protokoll`);
      sag("STAFFEL.KB mit 250.000 Byte: klare Meldung, kein Absturz");
    },
  },

  staffelwechsel: {
    gruppe: 3,
    titel: "Zwei Staffeln auf einer Karte: den letzten Tag verlieren, noch einmal spielen, gewinnen, dann beginnt der Winter",
    lauf() {
      const { auswahl } = staffelnFuerKarte({ bis: 2 });
      if (auswahl.length < 2) {
        sag("übersprungen: Tag 1 von Staffel 2 ist gerade nicht freigegeben");
        return;
      }
      const [eins, zwei] = auswahl;
      const n = eins.folgen.length;
      const plan = vorDemLetztenTag(eins);
      if (!pruefe(eins.versuch !== null && plan !== null, "kein Spielstand gefunden, von dem aus der letzte Tag verloren und gewonnen sein kann")) return;
      // Dreimal so schnell wie sonst: Hier geht es um die Reihenfolge der Tage, nicht um den Ton.
      const k = baueKarte({ ziel: join(wahl.ordner, "karte-staffeln"), tempo: 3 * Number(wahl.tempo), bisStaffel: 2, stand: standAlsText(plan.stand.tage) });
      const abbild = new Abbild(k.abbild);
      const g = neuesGeraet(abbild, { laengen: k.laengen });
      /** Spielt den Tag, der dran ist. Liefert auch, was dabei zu hören war und welcher Tag danach dran ist. */
      const spiele = (was, plan) => {
        const ab = g.gehoert.length;
        const tag = spieleTag(g, { plan });
        pruefe(tag.ende && / 0 fehlten/.test(tag.ende.text), `${was}: ${tag.ende?.text ?? "ging nicht zu Ende"}`);
        const danach = () => g.zeilen.slice(g.zeilen.indexOf(tag.ende)).find((z) => ERSTE_ZEILE.test(z.text));
        for (let i = 0; i < 80 && tag.ende && !danach(); i++) g.laufe(100);
        return { ...tag, gehoert: g.gehoert.slice(ab), naechster: bereit(danach())?.tag };
      };
      const sagtTitel = (tag, { staffel }, folge) => tag.gehoert.some((x) => x.art === "T" && x.nummer === k.inhalt.stuecke.find((s) => s.text === titelSatz(staffel, folge))?.nummer);

      pruefe(bereit(schalteEin(g))?.tag === n, `nach ${n - 1} Tagen ist Tag ${n} dran`);
      g.laufe(300);
      const verloren = spiele(`Tag ${n}, verloren`, nurTasten(plan.verliert));
      pruefe(verloren.naechster === n, `verloren: Tag ${n} soll wieder dran sein, dran ist Tag ${verloren.naechster}`);
      const gewonnen = spiele(`Tag ${n}, gewonnen`, nurTasten(plan.gewinnt));
      pruefe(sagtTitel(gewonnen, eins, eins.folgen.at(-1)), `der Erzähler sagt Tag ${n} noch einmal an`);
      pruefe(gewonnen.naechster === n + 1, `gewonnen: Der erste Tag der nächsten Staffel soll dran sein (Tag ${n + 1}), dran ist Tag ${gewonnen.naechster}`);
      const winter = spiele("Staffel 2, Tag 1", null);
      pruefe(sagtTitel(winter, zwei, zwei.folgen[0]), `der Erzähler sagt „${titelSatz(zwei.staffel, zwei.folgen[0])}“`);
      if (zwei.folgen.length > 1) pruefe(winter.naechster === n + 2, `danach soll Tag 2 der Staffel 2 dran sein (Tag ${n + 2}), dran ist Tag ${winter.naechster}`);
      const speicher = stapelBericht(g);
      pruefeImmer(g, "staffelwechsel");
      g.aus();

      // Der Spielstand auf der Karte, nachgerechnet mit folge.mjs: Was Kunibert beim verlorenen Versuch gelernt hat, steht
      // beim Tag davor (Format 12). In den Winter geht nur mit, was Staffel 1 mitgibt.
      const bild = join(wahl.ordner, "nach-staffelwechsel.img");
      abbild.speichere(bild);
      const { tage } = plan.danach;
      const mitgebracht = mitnehmenAus(eins.staffel, wissenNach({ tage }));
      const gespielt = gedrueckt(zwei.folgen[0], mitgebracht).find((w) => nurTasten(w).join() === winter.tasten.join());
      const soll = standAlsText({ ...tage, [zwei.folgen[0].id]: gespielt?.heute ?? ["(kein solcher Weg)"] });
      const ist = standAusAbbild(bild);
      pruefe(ist === soll, `Spielstand nach dem Staffelwechsel:\n${ist}\nerwartet:\n${soll}`);
      pruefe(pruefeDateisystem(bild).sauber, "das Dateisystem ist danach sauber");
      zahlen.staffelnDatenBytes = readFileSync(join(k.karte, "KUNIBERT", "STAFFEL.KB")).length;
      zahlen.staffelnFreiBytes = speicher.freiZwischen;
      if (symbole) pruefe(speicher.freiZwischen >= 64 * 1024, `Arbeitsspeicher mit zwei Staffeln: nur ${speicher.freiZwischen} Byte frei`);
      sag(`Tag ${n} verloren, noch einmal gespielt und gewonnen, dann „${titelSatz(zwei.staffel, zwei.folgen[0])}“; mitgebracht: ${mitgebracht.join(", ") || "nichts"}`);
      sag(`STAFFEL.KB mit ${auswahl.map((s) => s.folgen.length).join(" + ")} Tagen: ${zahlen.staffelnDatenBytes} Byte; frei bleiben ${speicher.freiZwischen} Byte`);
    },
  },

  "ohne-stand-ordner": {
    gruppe: 3,
    titel: "Eine Karte ohne den Ordner STAND",
    lauf() {
      const k = baueKarte({ ziel: join(wahl.ordner, "karte-ohne"), tempo: Number(wahl.tempo), ohneStandOrdner: true });
      for (const [art, n] of [["ohne Ordner STAND", 0], ["ohne Ordner STAND, drei Stellen nehmen nichts an", 3]]) {
        const abbild = new Abbild(k.abbild);
        const g = neuesGeraet(abbild);
        g.an();
        const geschrieben = []; // von Anfang an: Den Ordner legt das Gerät schon beim Einschalten an.
        const { schlecht, beiSchreiben } = schlechteStellen(abbild, n, geschrieben);
        g.sd.beiSchreiben = beiSchreiben;
        pruefe(bereit(g.warteAufZeile(ERSTE_ZEILE, 12000))?.tag === 1, `${art}: Die Karte wird gelesen`);
        g.laufe(800);
        g.druecke("erzaehl");
        g.laufe(300);
        g.tippe("schild");
        g.laufe(200);
        g.lasse("erzaehl");
        g.laufe(3000);
        pruefeImmer(g, art);
        g.aus();
        pruefe(schlecht.size === n, `${art}: Das Gerät hat sie getroffen (${schlecht.size} von ${n}; sonst prüft dies nichts)`);
        const bild = join(wahl.ordner, `ohne-${n}.img`);
        abbild.speichere(bild);
        const buch = liesAusAbbild(bild, "KUNIBERT/STAND/BUCH.TXT")?.toString();
        if (!pruefe(buch === "2\n", `${art}: Das Gerät legt den Ordner an und schreibt hinein (BUCH.TXT: ${JSON.stringify(buch)})`)) continue;
        pruefe(pruefeDateisystem(bild).sauber, `${art}: Das Dateisystem ist danach sauber`);
        pruefeNurInsFreie(geschrieben, k.abbild, art, { neuerOrdner: true });
        pruefeOhneZeit(bild, `${art}: Ordner vom Gerät angelegt`);
        const ordner = zeitstempel(bild, "KUNIBERT").find((d) => d.name === "STAND");
        pruefe(ordner?.datum === "1980-00-00" && ordner?.zeit === "0:00", `${art}: Der Ordner STAND selbst trägt keine Zeit (${ordner ? `${ordner.datum} ${ordner.zeit}` : "fehlt"})`);
      }
      sag("das Gerät legt KUNIBERT/STAND selbst an und merkt sich das Buch, auch wenn drei Stellen der Karte nichts annehmen");
    },
  },
};

// --- Lauf ---
const ohneGruppe = Object.keys(szenarien).filter((n) => ![1, 2, 3, 4].includes(szenarien[n].gruppe));
if (ohneGruppe.length) throw new Error(`Ohne Gruppe liefe es nie mit: ${ohneGruppe.join(", ")}`);
const namen = wahl.szenarien.length ? wahl.szenarien
  : Object.keys(szenarien).filter((n) => wahl.gruppe === null || szenarien[n].gruppe === Number(wahl.gruppe));
const gelaufen = new Set();
const laufe = (name) => {
  const s = szenarien[name];
  if (!s) throw new Error(`Szenario ${name} gibt es nicht (${Object.keys(szenarien).join(", ")})`);
  if (gelaufen.has(name)) return;
  if (s.braucht) laufe(s.braucht);
  gelaufen.add(name);
  szenarioFehler = 0;
  const t0 = Date.now();
  console.log(`${name}: ${s.titel}`);
  s.lauf();
  console.log(`  ${szenarioFehler ? "NICHT BESTANDEN" : "bestanden"} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
};
for (const name of namen) laufe(name);
writeFileSync(join(wahl.ordner, "ergebnis.json"), `${JSON.stringify({ fehler, zahlen }, null, 2)}\n`);
console.log(`${fehler ? "NICHT BESTANDEN" : "BESTANDEN"}: ${fehler} Fehler`);
process.exit(fehler ? 1 : 0);
