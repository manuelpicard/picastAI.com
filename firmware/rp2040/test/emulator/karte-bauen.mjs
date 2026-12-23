// Baut für den Emulator eine Speicherkarte als Abbild: die Karte der Staffel (abenteuer/karte.mjs), dazu für jedes
// Tonstück und jeden Klang eine Prüf-Tondatei, alles in einem FAT32-Dateisystem mit Partitionstabelle, so wie eine
// gekaufte Karte aussieht. Braucht mkfs.vfat (dosfstools) und mtools.
//
// Die Prüf-Tondateien enthalten keine Sprache, sondern ein Muster (geraet.mjs, KOPF_WERTE): vier negative Werte, zweimal
// 16 Vorzeichen für die Nummer der Datei, danach nur positive Werte. So lässt sich am Tonausgang ablesen, was spielt.
// Ihre Länge ist die geschätzte Sprechzeit (../dauern.mjs), geteilt durch das Tempo.
import { execFileSync } from "node:child_process";
import { closeSync, ftruncateSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync, writeSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { klangSekunden, stueckSekunden } from "../dauern.mjs";
import { KOPF_WERTE } from "./geraet.mjs";

const HIER = dirname(fileURLToPath(import.meta.url));
const REPO = join(HIER, "..", "..", "..", "..");
const RATE = 24000;
export const ERSTER_SEKTOR = 8192; // die Partition beginnt bei 4 MB, wie auf gekauften Karten

/** Eine Prüf-Tondatei: WAV, mono, 16 Bit, 24 kHz. kennung: Nummer der Datei, bei Klängen mit 0x8000. */
export function pruefTon(kennung, werte) {
  const b = Buffer.alloc(44 + werte * 2);
  b.write("RIFF", 0, "latin1");
  b.writeUInt32LE(36 + werte * 2, 4);
  b.write("WAVEfmt ", 8, "latin1");
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(RATE, 24);
  b.writeUInt32LE(RATE * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36, "latin1");
  b.writeUInt32LE(werte * 2, 40);
  for (let i = 0; i < werte; i++) {
    let w;
    if (i < 4) w = -24000;
    else if (i < KOPF_WERTE) w = (kennung >> ((i - 4) % 16)) & 1 ? 24000 : -24000;
    else w = 8000 + ((i * 7) % 16000);
    b.writeInt16LE(w, 44 + i * 2);
  }
  return b;
}

/**
 * Baut Karte und Abbild in den Ordner ziel. tempo: Die Tondateien sind um diesen Faktor kürzer als die geschätzte
 * Sprechzeit (1 = echte Länge, rund 1 GB). rueckwaerts: Die Tondateien kommen in umgekehrter Reihenfolge auf die Karte;
 * dann stehen die Dateien von Tag 1 in ihren Ordnern ganz hinten, wo das Suchen am längsten dauert.
 * ohneStandOrdner: Der Ordner KUNIBERT/STAND fehlt (eine von Hand zusammenkopierte Karte); das Gerät legt ihn dann an.
 * bisStaffel: alle Staffeln bis zu dieser (sonst nur Staffel 1). stand: Inhalt von STAND.TXT, dem Spielstand im roten Buch.
 * fat (16 oder 32), ohnePartition, groesseMb, clusterKb: eine andere Art von Karte, zum Beispiel eine alte kleine.
 * Liefert { abbild, laengen, inhalt, partitionBytes, karte }.
 */
export function baueKarte({ ziel, tempo = 12, groesseMb = 4096, clusterKb = 32, bisStaffel = null, mitEntwuerfen = false, rueckwaerts = false, ohneStandOrdner = false, stand = null, fat = 32, ohnePartition = false }) {
  rmSync(ziel, { recursive: true, force: true });
  mkdirSync(ziel, { recursive: true });
  const karte = join(ziel, "karte");
  const args = [join(REPO, "abenteuer", "karte.mjs"), "--nur-daten", "--ziel", karte];
  if (bisStaffel) args.push("--bis-staffel", String(bisStaffel));
  if (mitEntwuerfen) args.push("--mit-entwuerfen");
  execFileSync(process.execPath, args, { cwd: REPO, stdio: ["ignore", "ignore", "inherit"] });
  const inhalt = JSON.parse(readFileSync(join(karte, "inhalt.json"), "utf8"));

  // inhalt.json nennt den Ort jeder Tondatei auf der Karte, zum Beispiel "T/042/04217.WAV" (Karte Format 10).
  const laengen = new Map();
  const dateien = [];
  const schreibe = (datei, sekunden, kennung) => {
    const werte = Math.max(KOPF_WERTE + 200, Math.round((sekunden * RATE) / tempo));
    const pfad = join(karte, "KUNIBERT", datei);
    writeFileSync(pfad, pruefTon(kennung, werte));
    laengen.set(kennung, werte);
    dateien.push({ pfad, ordner: dirname(datei) });
  };
  for (const s of inhalt.stuecke) schreibe(s.datei, stueckSekunden(s), s.nummer);
  for (const k of inhalt.klaenge ?? []) schreibe(k.datei, klangSekunden(k.name), 0x8000 | k.nummer);

  // Abbild: Partitionstabelle mit einer Partition, darin das Dateisystem (FAT32, für kleine Karten FAT16). Mit
  // ohnePartition beginnt das Dateisystem gleich im ersten Sektor, wie auf manchen alten Karten. Die Datei ist auf
  // der Platte nur so groß wie ihr Inhalt (Lücken belegen keinen Platz).
  const abbild = join(ziel, "karte.img");
  const sektoren = groesseMb * 2048;
  const erster = ohnePartition ? 0 : ERSTER_SEKTOR;
  const fd = openSync(abbild, "w");
  ftruncateSync(fd, sektoren * 512);
  if (!ohnePartition) {
    const mbr = Buffer.alloc(512);
    mbr.writeUInt8(fat === 32 ? 0x0c : 0x06, 446 + 4); // FAT32 mit LBA oder FAT16
    mbr.fill(0xff, 446 + 1, 446 + 4);
    mbr.fill(0xff, 446 + 5, 446 + 8);
    mbr.writeUInt32LE(erster, 446 + 8);
    mbr.writeUInt32LE(sektoren - erster, 446 + 12);
    mbr.writeUInt16LE(0xaa55, 510);
    writeSync(fd, mbr, 0, 512, 0);
  }
  closeSync(fd);
  const still = { stdio: ["ignore", "ignore", "inherit"] };
  execFileSync("mkfs.vfat", ["-F", String(fat), "-s", String(clusterKb * 2), "-n", "KUNIBERT", `--offset=${erster}`, abbild,
    String((sektoren - erster) / 2)], still);
  const bild = `${abbild}@@${erster * 512}`;
  const umgebung = { ...still, env: { ...process.env, MTOOLS_SKIP_CHECK: "1" } };
  execFileSync("mmd", ["-i", bild, "::KUNIBERT", "::KUNIBERT/T", "::KUNIBERT/K", ...(ohneStandOrdner ? [] : ["::KUNIBERT/STAND"])], umgebung);
  execFileSync("mcopy", ["-i", bild, join(karte, "KUNIBERT", "STAFFEL.KB"), join(karte, "KUNIBERT", "KI-HINWEIS.TXT"), "::KUNIBERT/"], umgebung);
  if (stand !== null) {
    const datei = join(ziel, "STAND.TXT");
    writeFileSync(datei, stand);
    execFileSync("mcopy", ["-i", bild, datei, "::KUNIBERT/STAND/"], umgebung);
  }
  // In der Reihenfolge der Nummern (oder genau umgekehrt), damit jedes Abbild gleich aussieht: Ordner für Ordner.
  if (rueckwaerts) dateien.reverse();
  const jeOrdner = new Map();
  for (const d of dateien) jeOrdner.set(d.ordner, [...(jeOrdner.get(d.ordner) ?? []), d.pfad]);
  for (const [ordner, pfade] of jeOrdner) {
    execFileSync("mmd", ["-i", bild, `::KUNIBERT/${ordner}`], umgebung);
    execFileSync("mcopy", ["-i", bild, ...pfade, `::KUNIBERT/${ordner}/`], umgebung);
  }
  return { abbild, laengen, inhalt, partitionBytes: erster * 512, karte };
}

/** Liest eine Datei aus einem Abbild (für Prüfungen: der Stand, den das Gerät geschrieben hat). null: gibt es nicht. */
export function liesAusAbbild(abbild, pfad, partitionBytes = ERSTER_SEKTOR * 512) {
  try {
    return execFileSync("mtype", ["-i", `${abbild}@@${partitionBytes}`, `::${pfad}`], {
      env: { ...process.env, MTOOLS_SKIP_CHECK: "1" }, stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return null;
  }
}

/**
 * Datum und Uhrzeit, die im Ordner an jeder Datei stehen: Liste von { name, datum, zeit }, zum Beispiel
 * { name: "STAND.TXT", datum: "1980-00-00", zeit: "0:00" }. So schreibt FAT „keine Zeit“: Das Gerät hat keine Uhr.
 */
export function zeitstempel(abbild, ordner, partitionBytes = ERSTER_SEKTOR * 512) {
  const text = execFileSync("mdir", ["-i", `${abbild}@@${partitionBytes}`, `::${ordner}`], {
    env: { ...process.env, MTOOLS_SKIP_CHECK: "1" }, stdio: ["ignore", "pipe", "ignore"] }).toString();
  const liste = [];
  for (const zeile of text.split("\n")) {
    const m = zeile.match(/^(\S+)\s+(\S+)?\s+(?:\d+|<DIR>)\s+(\d{4}-\d{2}-\d{2})\s+(\d{1,2}:\d{2})/);
    if (m && m[1] !== "." && m[1] !== "..") liste.push({ name: m[2] ? `${m[1]}.${m[2]}` : m[1], datum: m[3], zeit: m[4] });
  }
  return liste;
}

/** Prüft das Dateisystem eines Abbilds mit fsck.fat, ohne es zu ändern. Liefert { sauber, text }. */
export function pruefeDateisystem(abbild, partitionBytes = ERSTER_SEKTOR * 512) {
  // fsck.fat kennt keinen Versatz: Die Partition wird über ein Loch-Abbild ohne Partitionstabelle gelesen.
  const teil = `${abbild}.teil`;
  execFileSync("dd", [`if=${abbild}`, `of=${teil}`, "bs=1M", `skip=${partitionBytes / 1048576}`, "conv=sparse", "status=none"]);
  try {
    const text = execFileSync("fsck.fat", ["-n", teil], { stdio: ["ignore", "pipe", "pipe"] }).toString();
    return { sauber: true, text };
  } catch (e) {
    return { sauber: false, text: `${e.stdout ?? ""}${e.stderr ?? ""}` };
  } finally {
    rmSync(teil, { force: true });
  }
}
