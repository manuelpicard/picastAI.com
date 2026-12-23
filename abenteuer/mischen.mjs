// Geräusch und Stimme zusammen (seit 07.12.2026, Frage des Betreibers 11:58: „macht es sinn die geräusche zusammen
// mit dem passenden text zu spielen?“). Entscheidung von Claude, vorläufig:
//   - "unter" (die meisten Geräusche): Der Klang fängt allein an, damit man ihn erkennt. Nach kurzer Zeit setzt die
//     Stimme ein, der Klang läuft leiser unter ihr weiter und klingt aus. So entsteht keine Pause zwischen Klang und Satz.
//   - "allein" (bruellen, wind): wie bisher, erst der ganze Klang, dann der Text. Beide sind Spielmechanik (Takt,
//     Frage 3 an Tag 6 und 7): Das Kind muss sie lernen und klar hören. Im Takt bleibt jeder Klang allein, weil das
//     Fenster so lang ist wie der Klang.
//   - "ausklang" (abendlied): Die Musik fängt leise an, der letzte Satz liegt darüber, danach spielt die Musik zu Ende.
// Die Firmware spielt immer nur eine Datei. Darum mischt der Rechner beim Bauen der Karte (karte.mjs) Klang und
// Stimme zu einem Tonstück; der Absatz hat dann keinen eigenen Klang mehr. Am Rechner mischt spielen.mjs genauso.
// Gelesen werden nur Dateien im Format des Geräts (WAV, mono, 16 Bit, 24 000 Hz, Kopf mit 44 Byte).
import { ZIEL_RATE } from "./ton.mjs";

//   - "allein" auch für die Denkpause (seit 14.12.2026, abenteuer/denkpause.mjs): drei leise Töne vor der Auflösung.
//   - Musik am Anfang und zwischendurch (morgenlied, aufbruch, berg_kalt; seit 07.12.2026, Teil 3): "allein", erst die
//     Musik, dann die Stimme. Kein Bett unter der Stimme (Musik-Plan vom 30.11.2026).
//   - Das Lied für die Reise (Staffel 4, Tag 1; seit 23.12.2026): "allein". Das Kind wählt unter drei Melodien und soll
//     jede ganz hören, und an späteren Tagen soll es sein Lied wiedererkennen.
export const MISCHUNG = {
  bruellen: "allein", wind: "allein", abendlied: "ausklang", morgenlied: "allein", aufbruch: "allein", berg_kalt: "allein", denkpause: "allein",
  lieder_drei: "allein", lied_trab: "allein", lied_treppe: "allein", lied_frage: "allein",
};
/** Wie ein Klang zum Absatz kommt: "allein", "unter" oder "ausklang". Variantennamen ("topf.2") zählen wie der Klang. */
export const mischungVon = (klang) => MISCHUNG[String(klang ?? "").split(".")[0]] ?? "unter";

/** So lange spielt ein Geräusch allein, bevor die Stimme einsetzt (Sekunden, höchstens 70 % des Klangs). */
export const VORLAUF = 1.2;
/** Vorlauf der Musik beim Ausklang (Sekunden). */
export const VORLAUF_MUSIK = 1.5;
/** So viel leiser läuft der Klang unter der Stimme (dB). Einschätzung, vorläufig; das Ohr entscheidet. */
export const UNTER_DB = -12;
/** So lange dauert das Leiserwerden, bevor die Stimme einsetzt, und das Lauterwerden der Musik danach (Sekunden). */
export const UEBERGANG = 0.3;
/** Läuft ein Geräusch länger als die Stimme, wird es danach in dieser Zeit ausgeblendet (Sekunden). */
export const AUSBLENDEN = 0.8;
/** Höchste Spitze der Mischung: Wird es lauter, wird das ganze Stück leiser, nie abgeschnitten. */
export const MAX_SPITZE = 0.95;

const KOPF = 44;
function lies(wav, was) {
  if (!Buffer.isBuffer(wav) || wav.length < KOPF + 2 || wav.toString("latin1", 0, 4) !== "RIFF" || wav.readUInt16LE(22) !== 1
    || wav.readUInt32LE(24) !== ZIEL_RATE || wav.readUInt16LE(34) !== 16 || wav.toString("latin1", 36, 40) !== "data") {
    throw new Error(`${was}: erwartet WAV, mono, 16 Bit, ${ZIEL_RATE} Hz`);
  }
  const n = Math.floor(Math.min(wav.readUInt32LE(40), wav.length - KOPF) / 2);
  const x = new Float64Array(n);
  for (let i = 0; i < n; i++) x[i] = wav.readInt16LE(KOPF + 2 * i) / 32768;
  return x;
}

function schreibe(x) {
  const b = Buffer.alloc(KOPF + 2 * x.length);
  b.write("RIFF", 0, "latin1"); b.writeUInt32LE(36 + 2 * x.length, 4); b.write("WAVEfmt ", 8, "latin1"); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(ZIEL_RATE, 24); b.writeUInt32LE(2 * ZIEL_RATE, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36, "latin1"); b.writeUInt32LE(2 * x.length, 40);
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(x[i] * 32767))), KOPF + 2 * i);
  return b;
}

/** Weicher Übergang von a nach b zwischen den Zeitpunkten t0 und t1 (Sekunden), als Kosinus. */
const rampe = (t, t0, t1, a, b) => (t <= t0 ? a : t >= t1 ? b : a + (b - a) * (0.5 - 0.5 * Math.cos(Math.PI * (t - t0) / (t1 - t0))));

/**
 * Mischt Klang und Stimme zu einem Tonstück. art: "unter" oder "ausklang" (bei "allein" wird nichts gemischt).
 * Rückgabe: { wav, stimmeAb } (stimmeAb: Sekunde, ab der die Stimme spricht).
 */
export function mische(stimmeWav, klangWav, art = "unter") {
  if (art !== "unter" && art !== "ausklang") throw new Error(`Mischung „${art}“ gibt es nicht`);
  const s = lies(stimmeWav, "Stimme"), k = lies(klangWav, "Klang");
  const R = ZIEL_RATE, klangSek = k.length / R, stimmeSek = s.length / R;
  const vorlauf = art === "ausklang" ? Math.min(VORLAUF_MUSIK, klangSek) : Math.min(VORLAUF, 0.7 * klangSek);
  const ab = Math.round(vorlauf * R);
  const stimmeEnde = vorlauf + stimmeSek;
  const unter = 10 ** (UNTER_DB / 20);
  // Geräusch: endet spätestens, wenn die Stimme fertig ist (plus Ausblenden). Musik beim Ausklang: spielt zu Ende.
  const klangEnde = art === "ausklang" ? klangSek : Math.min(klangSek, stimmeEnde + AUSBLENDEN);
  const laenge = Math.max(ab + s.length, Math.round(klangEnde * R));
  const x = new Float64Array(laenge);
  for (let i = 0; i < s.length; i++) x[ab + i] = s[i];
  const kn = Math.min(k.length, Math.round(klangEnde * R));
  for (let i = 0; i < kn; i++) {
    const t = i / R;
    // Musik beim Ausklang liegt von Anfang an leise unter der Stimme und wird danach in 1 s lauter.
    // Ein Geräusch fängt voll an und wird leiser, kurz bevor die Stimme einsetzt.
    let g = art === "ausklang"
      ? rampe(t, stimmeEnde, stimmeEnde + 1, unter, 1)
      : rampe(t, Math.max(0, vorlauf - UEBERGANG), vorlauf, 1, unter);
    // Geräusch länger als die Stimme: am Ende ausblenden statt abschneiden.
    if (art === "unter" && klangSek > stimmeEnde + AUSBLENDEN) g *= rampe(t, stimmeEnde, stimmeEnde + AUSBLENDEN, 1, 0);
    x[i] += g * k[i];
  }
  let spitze = 0;
  for (const v of x) spitze = Math.max(spitze, Math.abs(v));
  if (spitze > MAX_SPITZE) for (let i = 0; i < x.length; i++) x[i] *= MAX_SPITZE / spitze;
  return { wav: schreibe(x), stimmeAb: vorlauf };
}
