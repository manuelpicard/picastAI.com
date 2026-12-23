// Eine Speicherkarte am SPI-Bus, für den Emulator (README.md in diesem Ordner).
//
// Die Firmware von Prototyp 2 spricht über den Treiber von carlk3 (no-OS-FatFS-SD-SDIO-SPI-RPi-Pico, SPI) mit der
// Karte. Dieses Modell antwortet so, wie es eine SDHC-Karte im SPI-Modus tut: Anmelden (CMD0, CMD8, CMD59, CMD58,
// ACMD41), Kartendaten (CMD9, CMD10), Lesen (CMD17, CMD18 mit CMD12), Schreiben (CMD24, CMD25 mit den Marken 0xFC und
// 0xFD), Status (CMD13). Prüfsummen rechnet es nach (CRC7 der Befehle, CRC16 der Daten), sobald die Firmware sie
// einschaltet: Ein verfälschtes Byte auf dem Weg fällt so auf.
//
// Der Inhalt der Karte ist ein Abbild (eine Datei mit einem FAT32-Dateisystem). Geschrieben wird nie in die Datei,
// sondern in eine Liste darüber: So lässt sich ein Stand festhalten und der Strom an jeder Stelle wegnehmen.
import { execFileSync } from "node:child_process";
import { closeSync, openSync, readSync, statSync, writeSync } from "node:fs";

export const SEKTOR = 512;

const CRC16_TAFEL = new Uint16Array(256);
for (let i = 0; i < 256; i++) {
  let c = i << 8;
  for (let b = 0; b < 8; b++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff;
  CRC16_TAFEL[i] = c;
}

/** CRC16 (CCITT, Start 0) über die Bytes: die Prüfsumme der Datenblöcke einer SD-Karte. */
export function crc16(bytes, von = 0, bis = bytes.length) {
  let c = 0;
  for (let i = von; i < bis; i++) c = ((c << 8) & 0xffff) ^ CRC16_TAFEL[((c >> 8) ^ bytes[i]) & 0xff];
  return c;
}

/** CRC7 über die Bytes: die Prüfsumme der Befehle einer SD-Karte. */
export function crc7(bytes, von = 0, bis = bytes.length) {
  let c = 0;
  for (let i = von; i < bis; i++) {
    let d = bytes[i];
    for (let b = 0; b < 8; b++) {
      c <<= 1;
      if ((d ^ c) & 0x80) c ^= 0x09;
      d <<= 1;
    }
  }
  return c & 0x7f;
}

/** Der Inhalt der Karte: ein Abbild auf der Platte (nur gelesen) und darüber alles, was das Gerät geschrieben hat. */
export class Abbild {
  constructor(pfad) {
    this.pfad = pfad;
    this.fd = openSync(pfad, "r");
    this.sektoren = Math.floor(statSync(pfad).size / SEKTOR);
    this.neu = new Map();
  }

  lies(nummer) {
    const neu = this.neu.get(nummer);
    if (neu) return neu;
    const b = Buffer.alloc(SEKTOR);
    readSync(this.fd, b, 0, SEKTOR, nummer * SEKTOR);
    return b;
  }

  schreibe(nummer, daten) {
    this.neu.set(nummer, Buffer.from(daten));
  }

  /** Derselbe Inhalt noch einmal: Was die Kopie schreibt, sieht dieses Abbild nicht (und umgekehrt). */
  kopie() {
    const k = Object.create(Abbild.prototype);
    k.pfad = this.pfad;
    k.fd = this.fd;
    k.sektoren = this.sektoren;
    k.neu = new Map(this.neu);
    return k;
  }

  /** Schreibt den Stand als eigene Datei auf die Platte (zum Prüfen mit fsck.fat oder mtools). */
  speichere(ziel) {
    execFileSync("cp", ["--sparse=always", this.pfad, ziel]); // Lücken bleiben Lücken (das Abbild ist viel größer als sein Inhalt)
    const fd = openSync(ziel, "r+");
    for (const [nummer, daten] of this.neu) writeSync(fd, daten, 0, SEKTOR, nummer * SEKTOR);
    closeSync(fd);
  }
}

const KARTE_ZU_GROSS = 0x20; // R1: Adresse außerhalb der Karte
const UNBEKANNT = 0x04; // R1: Befehl gibt es nicht
const CRC_FALSCH = 0x08; // R1: Prüfsumme des Befehls stimmt nicht

export class SdKarte {
  /**
   * @param abbild   Inhalt der Karte
   * @param uhr      liefert die Zeit des Emulators in Nanosekunden
   * @param optionen leseMs: Zeit vom Lesebefehl bis zum ersten Block; schreibMs: so lange ist die Karte nach einem
   *                 geschriebenen Block beschäftigt; initRunden: so oft sagt die Karte beim Anmelden „noch nicht fertig“;
   *                 haenger: { jeder, ms }: jeder n-te Lesebefehl dauert so lange (eine Karte, die innen aufräumt);
   *                 klein: eine alte Karte bis 2 GB (SDSC): Sie nennt Adressen in Byte statt in Sektoren und
   *                 beschreibt ihre Größe anders (CSD, Fassung 1);
   *                 pruefsummen: "ja" (Vorgabe); "abgelehnt": Die Karte kennt den Befehl „Prüfsummen an“ (CMD59) nicht,
   *                 schickt aber richtige mit; "leer": Sie kennt ihn nicht und schickt statt der Prüfsumme 0xFFFF.
   *                 Die SD-Vorschrift erlaubt beides: Solange Prüfsummen aus sind, zählen sie nicht. Eine Karte, die
   *                 CMD59 ablehnt, gibt es im Projekt (Intenso 16 GB, 07.12.2026, firmware/esp32-s3/main/kb_sd_crc.c);
   *                 stoerung: { lesen, schreiben, schreibenNur }: In jedem n-ten gelesenen oder geschriebenen Block
   *                 (oder nur im n-ten geschriebenen) kippt unterwegs ein Bit: ein Wackler auf der Leitung. Die
   *                 Prüfsumme passt dann nicht mehr;
   *                 unlesbar: (sektor) => true, wo die Karte beschädigt ist: Statt der Daten schickt sie die Fehlermarke
   *                 „Fehlerkorrektur gescheitert“ (SD-Vorschrift, 7.3.3.3)
   */
  constructor(abbild, uhr, optionen = {}) {
    this.abbild = abbild;
    this.uhr = uhr;
    this.klein = optionen.klein === true;
    /** Zum Nachsehen: eine Liste, in die jeder Befehl der Firmware geschrieben wird (sonst null). */
    this.protokoll = optionen.protokoll ?? null;
    if (this.klein && abbild.sektoren > 4096 * 1024) throw new Error("Eine kleine Karte (SDSC) fasst höchstens 2 GB");
    this.leseNs = (optionen.leseMs ?? 0.5) * 1e6;
    this.schreibNs = (optionen.schreibMs ?? 3) * 1e6;
    this.initRunden = optionen.initRunden ?? 2;
    this.haenger = optionen.haenger ?? null;
    this.pruefsummen = optionen.pruefsummen ?? "ja";
    this.stoerung = optionen.stoerung ?? null;
    this.unlesbar = optionen.unlesbar ?? null;
    /**
     * Vor jedem geschriebenen Sektor gefragt: "ok" schreibt; "weg" sagt „angenommen“ und schreibt nicht; "halb" schreibt
     * nur die erste Hälfte; "abgelehnt" schreibt nicht und sagt es (Marke „Fehler beim Schreiben“, SD-Vorschrift,
     * 7.3.3.1; danach steht der Fehler auch im Status, CMD13).
     */
    this.beiSchreiben = null;
    /** Nach jedem gelesenen Sektor gerufen (zum Zählen). */
    this.beiLesen = null;
    this.zaehler = { befehle: 0, lesebefehle: 0, gelesen: 0, geschrieben: 0, crcFehler: 0, gestoertLesen: 0, gestoertSchreiben: 0, empfangen: 0, unlesbar: 0, amStueck: 0, abgelehnt: 0 };
    this.verstoesse = [];
    this.strom();
  }

  /** Strom an: Die Karte weiß nichts mehr von vorher, nur ihr Inhalt bleibt. */
  strom() {
    this.gewaehlt = false;
    this.aus = [];
    this.pos = 0;
    this.stillAb = -1;
    this.stillBis = 0;
    this.belegtBis = 0;
    this.kmd = null;
    this.daten = null;
    this.lesen = null;
    this.schreiben = null;
    this.app = false;
    this.spi = false; // Nach dem Einschalten hört die Karte erst auf CMD0: Vorher antwortet sie auf dieser Leitung nicht.
    this.leerlauf = true;
    this.angemeldet = false;
    this.init = 0;
    this.crcAn = false;
    this.gutGeschrieben = 0;
    this.status = 0;
  }

  /** Der Chip ist neu gestartet, die Karte nicht: Sie steht da wie eben, nur zählt die Zeit des Emulators wieder ab null. */
  neueUhr(uhr) {
    this.uhr = uhr;
    this.stillBis = 0;
    this.belegtBis = 0;
    this.gewaehlt = false; // Die Leitung CS lässt der Chip beim Neustart los, der Widerstand auf der Platine zieht sie hoch.
  }

  /** Die Leitung CS: true, wenn die Firmware die Karte anspricht. */
  waehle(an) {
    this.gewaehlt = an;
  }

  /** Ein Byte auf dem Bus: Die Firmware schickt tx, die Karte antwortet im selben Takt. */
  tausche(tx) {
    if (!this.gewaehlt) return 0xff;
    const jetzt = this.uhr();
    let rx = 0xff;
    if (this.pos < this.aus.length) {
      if (this.pos !== this.stillAb || jetzt >= this.stillBis) rx = this.aus[this.pos++];
    } else if (this.lesen) {
      this.#block(this.lesen.sektor++);
    } else if (jetzt < this.belegtBis) {
      rx = 0x00;
    }
    this.#empfange(tx, jetzt);
    return rx;
  }

  #antwort(r1, mehr = []) {
    this.aus = [0xff, r1, ...mehr];
    this.pos = 0;
    this.stillAb = -1;
  }

  /** Hängt einen Datenblock an die Antwort: eine Lücke, die Marke 0xFE, die Daten, die Prüfsumme. */
  #daten(bytes, warteNs = 0) {
    const c = this.pruefsummen === "leer" ? 0xffff : crc16(bytes);
    if (warteNs > 0) {
      this.stillAb = this.aus.length;
      this.stillBis = this.uhr() + warteNs;
    }
    this.aus.push(0xff, 0xfe);
    for (let i = 0; i < bytes.length; i++) this.aus.push(bytes[i]);
    this.aus.push(c >> 8, c & 0xff);
  }

  #block(sektor) {
    if (sektor >= this.abbild.sektoren) {
      this.verstoesse.push(`Lesen hinter dem Ende der Karte (Sektor ${sektor})`);
      this.lesen = null;
      return;
    }
    if (this.pos >= this.aus.length) {
      this.aus = [];
      this.pos = 0;
      this.stillAb = -1;
    }
    this.#sektorDaten(sektor);
  }

  /** Einen Sektor des Inhalts an die Antwort hängen. Eine Störung auf der Leitung kippt darin ein Bit. */
  #sektorDaten(sektor, warteNs = 0) {
    if (this.unlesbar?.(sektor)) {
      this.aus.push(0xff, 0x04);
      this.lesen = null;
      this.zaehler.unlesbar++;
      return;
    }
    this.#daten(this.abbild.lies(sektor), warteNs);
    this.zaehler.gelesen++;
    if (this.stoerung?.lesen && this.zaehler.gelesen % this.stoerung.lesen === 0) {
      // Das oberste Bit eines ungeraden Bytes: In einer Prüf-Tondatei wird daraus ein negativer Wert, also hörbar falsch.
      this.aus[this.aus.length - 2 - SEKTOR + 301] ^= 0x80;
      this.zaehler.gestoertLesen++;
    }
    if (this.beiLesen) this.beiLesen(sektor);
  }

  #empfange(tx, jetzt) {
    if (this.kmd) {
      this.kmd.push(tx);
      if (this.kmd.length === 6) {
        const k = this.kmd;
        this.kmd = null;
        this.#befehl(k, jetzt);
      }
      return;
    }
    if (this.daten) {
      this.daten.push(tx);
      if (this.daten.length === SEKTOR + 2) this.#geschrieben(jetzt);
      return;
    }
    if (this.schreiben) {
      if (tx === (this.schreiben.mehr ? 0xfc : 0xfe)) {
        this.daten = [];
        return;
      }
      if (tx === 0xfd && this.schreiben.mehr) {
        this.schreiben = null;
        this.aus = [0xff];
        this.pos = 0;
        this.stillAb = -1;
        this.belegtBis = jetzt + this.schreibNs;
        return;
      }
    }
    if ((tx & 0xc0) === 0x40) {
      if (jetzt < this.belegtBis) this.verstoesse.push(`Befehl ${tx & 0x3f}, während die Karte beschäftigt ist`);
      this.kmd = [tx];
      this.lesen = null;
      this.aus = [];
      this.pos = 0;
      this.stillAb = -1;
    }
  }

  #geschrieben(jetzt) {
    const d = Uint8Array.from(this.daten.slice(0, SEKTOR));
    const crc = (this.daten[SEKTOR] << 8) | this.daten[SEKTOR + 1];
    const { sektor, mehr } = this.schreiben;
    this.daten = null;
    this.pos = 0;
    this.stillAb = -1;
    if (!mehr) this.schreiben = null;
    this.zaehler.empfangen++;
    const gestoert = this.stoerung?.schreibenNur ? this.zaehler.empfangen === this.stoerung.schreibenNur
      : this.stoerung?.schreiben ? this.zaehler.empfangen % this.stoerung.schreiben === 0 : false;
    if (gestoert) {
      d[301] ^= 0x80;
      this.zaehler.gestoertSchreiben++;
    }
    if (this.crcAn && crc16(d) !== crc) {
      this.zaehler.crcFehler++;
      this.aus = [0xeb];
      return;
    }
    if (sektor >= this.abbild.sektoren) {
      this.verstoesse.push(`Schreiben hinter dem Ende der Karte (Sektor ${sektor})`);
      this.aus = [0xed];
      return;
    }
    const was = this.beiSchreiben ? this.beiSchreiben(sektor, d) : "ok";
    if (was === "abgelehnt") {
      this.zaehler.abgelehnt++;
      this.status = 0x04;
      this.aus = [0xed];
      return;
    }
    if (was === "ok") {
      this.abbild.schreibe(sektor, d);
    } else if (was === "halb") {
      const alt = Buffer.from(this.abbild.lies(sektor));
      alt.set(d.subarray(0, SEKTOR / 2), 0);
      this.abbild.schreibe(sektor, alt);
    }
    this.zaehler.geschrieben++;
    this.gutGeschrieben++;
    if (mehr) this.schreiben.sektor++;
    this.aus = [0xe5];
    this.belegtBis = jetzt + this.schreibNs;
  }

  #befehl(k, jetzt) {
    const nummer = k[0] & 0x3f;
    const arg = ((k[1] << 24) | (k[2] << 16) | (k[3] << 8) | k[4]) >>> 0;
    const app = this.app;
    const leer = this.leerlauf ? 1 : 0;
    this.app = false;
    this.zaehler.befehle++;
    if (this.protokoll) this.protokoll.push(`${app ? "A" : ""}CMD${nummer} ${arg.toString(16)}`);
    if (!this.spi && nummer !== 0) return; // keine Antwort: Die Leitung bleibt oben (0xFF).
    if (this.schreiben) {
      this.verstoesse.push(`Befehl ${nummer} mitten in einem Schreibvorgang`);
      this.schreiben = null;
    }
    if ((this.crcAn || nummer === 0 || nummer === 8) && ((crc7(k, 0, 5) << 1) | 1) !== k[5]) {
      this.zaehler.crcFehler++;
      this.#antwort(CRC_FALSCH | leer);
      return;
    }
    if (!this.angemeldet && ![0, 8, 55, 58, 59].includes(nummer) && !(app && nummer === 41)) {
      this.verstoesse.push(`Befehl ${app ? "A" : ""}CMD${nummer} vor dem Anmelden`);
      this.#antwort(UNBEKANNT | leer);
      return;
    }
    switch (app ? 100 + nummer : nummer) {
      case 0:
        this.strom();
        this.gewaehlt = true;
        this.spi = true;
        this.#antwort(0x01);
        return;
      case 8:
        this.#antwort(leer, [0x00, 0x00, k[3] & 0x0f, k[4]]);
        return;
      case 59:
        if (this.pruefsummen !== "ja") {
          this.#antwort(UNBEKANNT | leer);
          return;
        }
        this.crcAn = (arg & 1) === 1;
        this.#antwort(leer);
        return;
      case 58: // Spannung 2,7 bis 3,6 V; fertig angemeldet. Das Bit „hohe Kapazität“ (SDHC) hat nur die große Karte.
        this.#antwort(leer, [this.angemeldet ? (this.klein ? 0x80 : 0xc0) : 0x00, 0xff, 0x80, 0x00]);
        return;
      case 55:
        this.app = true;
        this.#antwort(leer);
        return;
      case 141:
        if (this.init++ >= this.initRunden) {
          this.leerlauf = false;
          this.angemeldet = true;
        }
        this.#antwort(this.leerlauf ? 1 : 0);
        return;
      case 142:
      case 123:
      case 32:
      case 33:
        this.#antwort(0);
        return;
      case 38:
        this.#antwort(0);
        this.belegtBis = jetzt + this.schreibNs;
        return;
      case 9:
        this.#antwort(0);
        this.#daten(this.#csd());
        return;
      case 10:
        this.#antwort(0);
        this.#daten(this.#cid());
        return;
      case 16:
        this.#antwort(arg === SEKTOR ? 0 : 0x40);
        return;
      case 13:
        this.#antwort(0, [this.status]);
        this.status = 0; // gelesen heißt gelöscht
        return;
      case 122: {
        const n = this.gutGeschrieben;
        this.#antwort(0);
        this.#daten([(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff]);
        return;
      }
      case 17:
      case 18: {
        const sektor = this.#sektor(arg);
        if (sektor === null) return;
        this.zaehler.lesebefehle++;
        let warte = this.leseNs;
        if (this.haenger && this.zaehler.lesebefehle % this.haenger.jeder === 0) warte = this.haenger.ms * 1e6;
        this.#antwort(0);
        if (nummer === 18) this.lesen = { sektor: sektor + 1 };
        this.#sektorDaten(sektor, warte);
        return;
      }
      case 12:
        this.lesen = null;
        this.#antwort(0);
        return;
      case 24:
      case 25: {
        const sektor = this.#sektor(arg);
        if (sektor === null) return;
        this.gutGeschrieben = 0;
        if (nummer === 25) this.zaehler.amStueck++;
        this.schreiben = { sektor, mehr: nummer === 25 };
        this.#antwort(0);
        return;
      }
      default:
        this.verstoesse.push(`Unbekannter Befehl ${app ? "A" : ""}CMD${nummer}`);
        this.#antwort(UNBEKANNT | leer);
    }
  }

  /**
   * Die Adresse eines Lese- oder Schreibbefehls als Sektor. Die große Karte (SDHC) zählt in Sektoren, die kleine in
   * Byte; dort muss die Adresse auf einer Sektorgrenze liegen. Antwortet selbst und liefert null, wenn sie nicht passt.
   */
  #sektor(arg) {
    if (this.klein && arg % SEKTOR !== 0) {
      this.verstoesse.push(`Adresse ${arg} liegt auf keiner Sektorgrenze`);
      this.#antwort(KARTE_ZU_GROSS);
      return null;
    }
    const sektor = this.klein ? arg / SEKTOR : arg;
    if (sektor >= this.abbild.sektoren) {
      this.#antwort(KARTE_ZU_GROSS);
      return null;
    }
    return sektor;
  }

  /** Kartendaten (CSD): Daraus liest der Treiber die Größe der Karte. Fassung 2 für die große, Fassung 1 für die kleine Karte. */
  #csd() {
    let b;
    if (this.klein) {
      // Fassung 1: Größe = (C_SIZE + 1) * 2^(C_SIZE_MULT + 2) * 2^READ_BL_LEN Byte. Hier Blöcke von 512 Byte
      // (READ_BL_LEN 9) und der größte Faktor (C_SIZE_MULT 7): je 512 Sektoren ein Schritt von C_SIZE.
      const c = Math.ceil(this.abbild.sektoren / 512) - 1;
      b = [0x00, 0x0e, 0x00, 0x32, 0x5b, 0x59, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x0a, 0x40, 0x00];
      const setze = (hoch, tief, wert) => {
        for (let bit = tief; bit <= hoch; bit++) {
          if ((wert >> (bit - tief)) & 1) b[15 - (bit >> 3)] |= 1 << (bit & 7);
        }
      };
      setze(73, 62, c); // C_SIZE
      setze(49, 47, 7); // C_SIZE_MULT
    } else {
      const c = Math.floor(this.abbild.sektoren / 1024) - 1;
      b = [0x40, 0x0e, 0x00, 0x32, 0x5b, 0x59, 0x00, (c >> 16) & 0x3f, (c >> 8) & 0xff, c & 0xff, 0x7f, 0x80, 0x0a, 0x40, 0x00];
    }
    b.push((crc7(b) << 1) | 1);
    return b;
  }

  /** Herkunft der Karte (CID): ausgedacht, der Treiber zeigt sie nur an. */
  #cid() {
    const b = [0x00, 0x4b, 0x42, 0x45, 0x4d, 0x55, 0x4c, 0x00, 0x10, 0x00, 0x00, 0x00, 0x01, 0x01, 0x6c];
    b.push((crc7(b) << 1) | 1);
    return b;
  }
}
