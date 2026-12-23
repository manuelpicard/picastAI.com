// Das Gerät im Emulator: die fertig gebaute Firmware von Prototyp 2 (kunibert.bin) läuft auf einem nachgebildeten
// RP2040 (rp2040js). Daran hängen eine Speicherkarte (sd-karte.mjs), vier Tasten, vier Lichter und der Tonausgang.
// Anders als der Prüfstand (../pruefstand.c) ist hier nichts ersetzt: Es laufen das Pico-SDK, FatFs, der Treiber der
// Karte, die Unterbrechungen und das PIO-Programm für den Ton, so wie sie später im Gerät stecken.
import { ConsoleLogger, GPIOPinState, LogLevel, Simulator } from "rp2040js";
import { SdKarte } from "./sd-karte.mjs";

export const TASTE = { erzaehl: 2, schwert: 3, schild: 4, laterne: 5 };
export const LICHT = { erzaehl: 6, schwert: 7, schild: 8, laterne: 9 };
const PIN_I2S_DATEN = 10;
const PIN_I2S_BCLK = 11;
const PIN_I2S_LRCLK = 12;
const PIN_VERSTAERKER = 13;
const PIN_SD_CS = 17;
const PWM = 0x40050000;
const WACHHUND = 0x40058; // der Watchdog: Er startet den Chip neu (Nummer des Bausteins in rp2040js)
const HARDFAULT = 3; // die Ausnahme, die der Prozessor bei einem schweren Fehler auslöst
const TAKT_NS = 8; // 125 MHz
const STAPEL_OBEN = 0x20042000; // __StackTop: Hier beginnt der Stapel und wächst nach unten.
const RAM_ENDE = 0x20040000; // __StackLimit: Darunter liegt der Speicher für malloc.
const RAM = 0x20000000;
const MUSTER = 0xa5;

// Ton der Prüfkarte (karte-bauen.mjs): Jede Datei beginnt mit vier negativen Werten, dann stehen zweimal 16 Vorzeichen
// für ihre Nummer, danach nur positive Werte. So erkennt der Emulator am Tonausgang, welche Datei spielt, ob sie ganz
// spielt und ob mittendrin Stille war: gleich, wie laut das Gerät gestellt ist.
export const KOPF_WERTE = 36;
/** So viele Wörter gehen für jeden Wert der Datei an den Verstärker (main/kb_rp_hoch.h). */
export const HOCH_FAKTOR = 2;

/** Liest am Tonausgang mit und schreibt auf, was zu hören war. */
class Mithoerer {
  constructor(laengen) {
    this.laengen = laengen; // Kennung der Datei → Zahl der Werte
    this.gehoert = [];
    this.art = "ruhe";
    this.stille = 0;
    this.jetzt = null;
    this.ungleich = 0;
  }

  wert(wort, ms) {
    const hoch = wort >>> 16;
    const w = hoch & 0x8000 ? hoch - 0x10000 : hoch;
    if (this.art === "ruhe") {
      if (w === 0) {
        this.stille++;
        return;
      }
      this.#beginne(w, ms);
      return;
    }
    const j = this.jetzt;
    if (this.art === "kopf") {
      if (w === 0) {
        j.luecken++;
        j.stille++;
        return;
      }
      j.vorzeichen.push(w > 0 ? 1 : 0);
      if (j.vorzeichen.length === KOPF_WERTE) {
        let a = 0;
        let b = 0;
        for (let i = 0; i < 16; i++) {
          a |= j.vorzeichen[4 + i] << i;
          b |= j.vorzeichen[20 + i] << i;
        }
        if (a !== b || this.laengen.get(a) === undefined) {
          j.art = "unbekannt";
          this.art = "fremd";
          return;
        }
        j.art = a & 0x8000 ? "K" : "T";
        j.nummer = a & 0x7fff;
        j.laenge = this.laengen.get(a);
        j.gespielt = KOPF_WERTE;
        this.art = "rumpf";
      }
      return;
    }
    if (this.art === "rumpf") {
      if (w > 0) {
        if (j.stilleJetzt > 0) {
          j.luecken++;
          j.stille += j.stilleJetzt;
          j.laengsteLuecke = Math.max(j.laengsteLuecke, j.stilleJetzt);
          j.stilleJetzt = 0;
        }
        j.gespielt++;
        if (j.gespielt === j.laenge) this.#ende(ms, true);
        return;
      }
      if (w === 0) {
        j.stilleJetzt++;
        return;
      }
      this.#ende(ms, false); // ein negativer Wert: Die nächste Datei beginnt, diese wurde abgebrochen.
      this.#beginne(w, ms);
      return;
    }
    // fremd: ein Ton, der nicht von der Karte kommt (der Pieps des Geräts) oder nicht zu lesen war
    if (w === 0) {
      j.stilleJetzt++;
      if (j.stilleJetzt >= 480) this.#ende(ms, true);
    } else {
      j.stilleJetzt = 0;
      j.gespielt++;
    }
  }

  #beginne(w, ms) {
    this.jetzt = { ms, pauseMs: this.stille / 24, art: "?", nummer: -1, laenge: 0, gespielt: 0, luecken: 0, stille: 0,
      stilleJetzt: 0, laengsteLuecke: 0, ganz: false, vorzeichen: [] };
    this.stille = 0;
    if (w < 0) {
      this.art = "kopf";
      this.jetzt.vorzeichen.push(0);
    } else {
      this.art = "fremd";
      this.jetzt.art = "pieps";
      this.jetzt.gespielt = 1;
    }
  }

  #ende(ms, ganz) {
    const j = this.jetzt;
    j.ganz = ganz;
    j.endeMs = ms;
    this.stille = j.stilleJetzt;
    delete j.vorzeichen;
    delete j.stilleJetzt;
    this.gehoert.push(j);
    this.jetzt = null;
    this.art = "ruhe";
  }

  /** Was gerade spielt, abschließen (am Ende eines Laufs). */
  schluss(ms) {
    if (this.jetzt) this.#ende(ms, this.art === "fremd");
  }
}

export class Geraet {
  /**
   * @param firmware kunibert.bin
   * @param bootrom  das Start-Programm des RP2040 (Uint32Array)
   * @param optionen abbild: Inhalt der Karte (ohne: keine Karte im Gerät); sd: Optionen für SdKarte;
   *                 laengen: Kennung → Zahl der Werte der Tondateien; symbole: { heap_end } aus der ELF-Datei;
   *                 pins: true schreibt die Pins des Tonausgangs mit (langsam, nur für die Prüfung des Taktes)
   */
  constructor(firmware, bootrom, optionen = {}) {
    this.firmware = firmware;
    this.bootrom = bootrom;
    this.optionen = optionen;
    this.abbild = optionen.abbild ?? null;
    this.zeilen = [];
    this.starts = 0;
    this.sim = null;
    this.sd = null;
  }

  get ms() {
    return this.sim.clock.nanos / 1e6;
  }

  /** Strom an. */
  an() {
    this.#starte();
  }

  /**
   * Der Watchdog hat den Chip neu gestartet (neustart ist gesetzt). Der Chip beginnt von vorn und vergisst alles außer
   * acht Speicherstellen des Watchdogs. Die Karte hatte die ganze Zeit Strom: Sie steht noch so da wie eben.
   */
  starteNeu() {
    const merker = this.mcu.peripherals[WACHHUND].scratchData.slice();
    const { sd } = this;
    if (this.hoerer) this.hoerer.schluss(this.ms);
    this.#starte(sd);
    this.mcu.peripherals[WACHHUND].scratchData.set(merker);
  }

  /** Ein schwerer Fehler im Programm, genau jetzt: Der Prozessor springt dorthin, wo die Firmware Abstürze behandelt. */
  stuerzeAb() {
    this.mcu.core.waiting = false;
    this.mcu.core.exceptionEntry(HARDFAULT);
  }

  #starte(sd = null) {
    const sim = new Simulator();
    const mcu = sim.rp2040;
    this.sim = sim;
    this.mcu = mcu;
    this.starts++;
    this.halt = false;
    /** Wahr, sobald der Watchdog auslöst: Dann hält laufe() an, und starteNeu() geht weiter. */
    this.neustart = false;
    mcu.peripherals[WACHHUND].onWatchdogTrigger = () => {
      this.neustart = true;
      this.halt = true;
    };
    // Ein Haltepunkt (BKPT) ohne Debugger ist auf dem echten Chip ein schwerer Fehler; rp2040js liefe einfach weiter.
    mcu.onBreak = () => this.stuerzeAb();
    mcu.logger = new ConsoleLogger(LogLevel.Error);
    mcu.loadBootrom(this.bootrom);
    mcu.flash.set(this.firmware, 0);
    mcu.sram.fill(MUSTER, this.optionen.symbole?.end ? this.optionen.symbole.end - RAM : RAM_ENDE - RAM - 0x8000, STAPEL_OBEN - RAM);
    this.spTief = STAPEL_OBEN;
    // Wie lange der Prozessor seit dem Einschalten gearbeitet und wie lange er geschlafen hat (Nanosekunden).
    this.wachNs = 0;
    this.schlafNs = 0;

    // Serielle Ausgabe der Firmware (printf), zeilenweise
    let bytes = [];
    mcu.uart[0].onByte = (b) => {
      if (b === 10) {
        const text = Buffer.from(bytes).toString("utf8");
        bytes = [];
        this.zeilen.push({ ms: this.ms, start: this.starts, text });
        if (this.optionen.zeigen) console.log(`      [${(this.ms / 1000).toFixed(3)} s] ${text}`);
      } else if (b !== 13) {
        bytes.push(b);
      }
    };

    // Tasten: losgelassen (der Widerstand im Chip zieht den Pin hoch, die Taste zieht ihn auf Masse)
    for (const pin of Object.values(TASTE)) mcu.gpio[pin].setInputValue(true);

    // Speicherkarte am SPI-Bus: Jedes Byte braucht acht Takte der Leitung.
    this.sd = sd ?? (this.abbild ? new SdKarte(this.abbild, () => sim.clock.nanos, this.optionen.sd) : null);
    if (sd) sd.neueUhr(() => sim.clock.nanos);
    const spi = mcu.spi[0];
    let rx = 0xff;
    const fertig = sim.clock.createAlarm(() => spi.completeTransmit(rx));
    spi.onTransmit = (tx) => {
      rx = this.sd ? this.sd.tausche(tx) : 0xff;
      fertig.schedule(8e9 / (spi.clockFrequency || 400000));
    };
    mcu.gpio[PIN_SD_CS].addListener((zustand) => {
      if (this.sd) this.sd.waehle(zustand === GPIOPinState.Low);
    });

    // Tonausgang: Das PIO-Programm läuft im Takt des Emulators (rp2040js ließe es sonst frei laufen).
    this.hoerer = new Mithoerer(this.optionen.laengen ?? new Map());
    this.ton = { werte: 0, stockt: 0, letzterNs: 0, abstandMax: 0, pins: [], woerter: [] };
    const pio = mcu.pio[0];
    for (const m of pio.machines) {
      const hole = m.txFIFO.pull.bind(m.txFIFO);
      m.txFIFO.pull = () => {
        const wort = hole();
        const ns = sim.clock.nanos;
        const t = this.ton;
        if (t.werte > 0) {
          const abstand = ns - t.letzterNs;
          if (abstand > t.abstandMax) t.abstandMax = abstand;
          if (abstand > 2.5 * t.rahmenNs) t.stockt++;
        }
        t.letzterNs = ns;
        if ((wort >>> 16) !== (wort & 0xffff)) this.hoerer.ungleich++;
        // Am Verstärker kommen 48 kHz an. Jedes zweite Wort ist ein Wert der Datei (24 kHz), dazwischen liegen
        // berechnete (main/kb_rp_hoch.h): Der Mithörer bekommt nur die aus der Datei. Alle Blöcke der Firmware sind
        // gerade lang, darum bleibt es dabei, welches Wort welches ist.
        if (t.werte % HOCH_FAKTOR === 0) this.hoerer.wert(wort >>> 0, ns / 1e6);
        if (this.optionen.pins) t.woerter.push(wort >>> 0);
        t.werte++;
        return wort;
      };
    }
    let laeuft = false;
    let rest = 0;
    const takt = sim.clock.createAlarm(() => {
      if (pio.stopped) {
        laeuft = false;
        return;
      }
      const m = pio.machines.find((x) => x.enabled) ?? pio.machines[0];
      const rahmen = (m.clockDivInt + m.clockDivFrac / 256) * 64 * TAKT_NS;
      this.ton.rahmenNs = rahmen;
      for (let i = 0; i < 64; i++) {
        pio.step();
        if (this.optionen.pins) this.ton.pins.push(pio.pinValues);
      }
      const ganz = Math.floor(rahmen + rest);
      rest = rahmen + rest - ganz;
      takt.schedule(ganz);
    });
    pio.run = () => {
      if (!laeuft) {
        laeuft = true;
        takt.schedule(1);
      }
    };

    mcu.core.PC = 0x10000000;
  }

  /** Strom weg: Was nicht auf der Karte steht, ist verloren. */
  aus() {
    if (this.hoerer) this.hoerer.schluss(this.ms);
    this.sim = null;
    this.mcu = null;
  }

  /** Mitten im Lauf anhalten (zum Beispiel aus einer Rückfrage der Karte heraus: Strom weg genau jetzt). */
  stoppe() {
    this.halt = true;
  }

  /** Karte einstecken oder herausziehen (null). sd: Optionen für SdKarte, wenn es eine andere Art von Karte ist. */
  karte(abbild, sd = this.optionen.sd) {
    this.abbild = abbild;
    this.optionen.sd = sd;
    this.sd = abbild ? new SdKarte(abbild, () => this.sim.clock.nanos, sd) : null;
    if (this.sd && this.mcu.gpio[PIN_SD_CS].value === GPIOPinState.Low) this.sd.waehle(true);
  }

  /** Lässt das Gerät so viele Millisekunden laufen. Mit bis: hört früher auf, sobald bis() wahr ist. */
  laufe(ms, bis = null) {
    const { sim, mcu } = this;
    const { clock } = sim;
    const core = mcu.core;
    const reg = core.registers;
    const ziel = clock.nanos + ms * 1e6;
    let pruefe = 0;
    while (clock.nanos < ziel && !this.halt) {
      if (core.waiting) {
        // Der Prozessor schläft (WFI/WFE), bis sich etwas meldet: gleich zur nächsten Weckzeit springen.
        const n = clock.nanosToNextAlarm;
        const sprung = clock.nextAlarm ? Math.min(Math.max(n, 1), ziel - clock.nanos) : ziel - clock.nanos;
        this.schlafNs += sprung;
        clock.tick(sprung);
      } else {
        const takte = core.executeInstruction();
        this.wachNs += takte * TAKT_NS;
        const sp = reg[13];
        if (sp < this.spTief && sp >= RAM) {
          this.spTief = sp;
          this.spTiefPc = core.PC; // an dieser Stelle im Programm war der Stapel am tiefsten
        }
        clock.tick(takte * TAKT_NS);
      }
      if (bis && ++pruefe >= 2000) {
        pruefe = 0;
        if (bis()) return true;
      }
    }
    return bis ? bis() : true;
  }

  /** Läuft, bis die Firmware eine Zeile ausgibt, auf die das Muster passt (oder höchstens so viele Millisekunden). */
  warteAufZeile(muster, ms) {
    const ab = this.zeilen.length;
    let gefunden = null;
    this.laufe(ms, () => {
      for (let i = ab; i < this.zeilen.length; i++) {
        if (muster.test(this.zeilen[i].text)) {
          gefunden = this.zeilen[i];
          return true;
        }
      }
      return false;
    });
    return gefunden;
  }

  druecke(name) {
    this.mcu.gpio[TASTE[name]].setInputValue(false);
  }

  lasse(name) {
    this.mcu.gpio[TASTE[name]].setInputValue(true);
  }

  /** Taste kurz drücken (oder so lange wie angegeben) und loslassen. */
  tippe(name, ms = 150) {
    this.druecke(name);
    this.laufe(ms);
    this.lasse(name);
  }

  /** Helligkeit der vier Lichter, 0 bis 1. */
  licht() {
    const hell = {};
    for (const [name, pin] of Object.entries(LICHT)) {
      const scheibe = (pin >> 1) & 7;
      const cc = this.mcu.readUint32(PWM + scheibe * 0x14 + 0x0c);
      const top = this.mcu.readUint32(PWM + scheibe * 0x14 + 0x10) & 0xffff;
      const wert = pin & 1 ? cc >>> 16 : cc & 0xffff;
      hell[name] = top ? Math.min(1, wert / top) : 0;
    }
    return hell;
  }

  verstaerkerAn() {
    return this.mcu.gpio[PIN_VERSTAERKER].value === GPIOPinState.High;
  }

  /** Was bisher zu hören war (Liste der Tondateien und Piepse). */
  get gehoert() {
    return this.hoerer.gehoert;
  }

  /**
   * Wie tief der Stapel seit dem Einschalten reichte: nach dem Stapelzeiger (jede Anweisung) und nach dem, was im
   * Speicher wirklich überschrieben wurde. Dazu, wie weit malloc gewachsen ist.
   */
  speicher() {
    const { sram } = this.mcu;
    const haufen = this.optionen.symbole?.heap_end ? this.mcu.readUint32(this.optionen.symbole.heap_end) : 0;
    let unten = (haufen || RAM_ENDE - 0x8000) - RAM;
    while (unten < STAPEL_OBEN - RAM && sram[unten] === MUSTER) unten++;
    return {
      stapelZeiger: STAPEL_OBEN - this.spTief,
      stapelBeschrieben: STAPEL_OBEN - (RAM + unten),
      haufenEnde: haufen,
      haufenBytes: haufen && this.optionen.symbole?.end ? haufen - this.optionen.symbole.end : 0,
      freiZwischen: haufen ? this.spTief - haufen : 0,
    };
  }

  /**
   * Liest aus den mitgeschriebenen Pins des Tonausgangs (optionen.pins) die Worte, wie sie ein I2S-Verstärker liest:
   * Daten bei steigendem Takt, das höchste Bit einen Takt nach dem Wechsel der Wortwahl. Liefert { links, rechts }.
   */
  i2sWorte() {
    const links = [];
    const rechts = [];
    let taktVorher = 0;
    let lrVorher = -1;
    let wort = 0;
    let bits = 0;
    for (const p of this.ton.pins) {
      const takt = (p >> PIN_I2S_BCLK) & 1;
      if (takt && !taktVorher) {
        const bit = (p >> PIN_I2S_DATEN) & 1;
        const lr = (p >> PIN_I2S_LRCLK) & 1;
        if (lrVorher >= 0 && lr !== lrVorher) {
          wort = ((wort << 1) | bit) & 0xffff;
          if (bits + 1 === 16) (lrVorher ? rechts : links).push(wort);
          wort = 0;
          bits = 0;
        } else {
          wort = (wort << 1) | bit;
          bits++;
        }
        lrVorher = lr;
      }
      taktVorher = takt;
    }
    return { links, rechts };
  }
}
