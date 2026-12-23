// Speicherkarte: der Kartentreiber der Bibliothek no-OS-FatFS-SD-SDIO-SPI-RPi-Pico (carlk3, Fassung 3.6.2) mit drei
// Ergänzungen. Dass sie nötig sind, zeigte der Emulator am 22.12.2026 (../README.md, Abschnitt „Emulator“):
//   1. kb_rp_sd_neu_anmelden: Eine gezogene und wieder eingesteckte Karte wird neu angemeldet.
//   2. melde_an: Karten, die keine Prüfsummen können, werden trotzdem gelesen.
//   3. schreibe: Jeder geschriebene Block wird zur Probe zurückgelesen.
//
// Die Bibliothek bleibt, wie sie ist. Ihre Quelle sd_card_spi.c wird hier eingefügt, damit diese Datei an ihre inneren
// Funktionen kommt; CMakeLists.txt nimmt sie dafür aus der Liste der Bibliothek. Zum Einklinken dient die Stelle, an
// der die Bibliothek ihre Funktionen in sd_card_t einträgt (sd_spi_ctor): Sie bekommt hier einen anderen Namen, und
// unten steht unsere, die sie ruft und danach zwei Einträge ersetzt.
#include <string.h>

#include "SPI/sd_card_spi.h"

#include "kb_rp_config.h"

#define sd_spi_ctor bibliothek_sd_spi_ctor
#include "SPI/sd_card_spi.c"
#undef sd_spi_ctor

/** So oft wird ein Block höchstens geschrieben, bis er richtig auf der Karte steht. */
#define SCHREIB_VERSUCHE 3

/**
 * Die Karte beim nächsten Einbinden (f_mount) neu anmelden.
 *
 * Der Kartenschlitz meldet nicht, ob eine Karte steckt (use_card_detect = false). Der Treiber merkt sich darum nach
 * dem ersten Anmelden für immer „angemeldet“ und meldet eine Karte nie wieder an. Wurde die Karte bei laufendem
 * Gerät gezogen und wieder eingesteckt, hat sie aber alles vergessen: Sie antwortete dann auf keinen Lesebefehl
 * mehr, und das Gerät fand sie erst nach Aus- und Einschalten wieder. kb_rp_main.c ruft dies nach jedem Auswerfen und
 * nach jedem misslungenen Einbinden. Test: Szenario karte-ziehen.
 */
void kb_rp_sd_neu_anmelden(void)
{
    sd_get_by_num(0)->state.m_Status |= STA_NOINIT;
}

/** Lehnt die Karte den Befehl „Prüfsummen an“ (CMD59) ab? */
static bool lehnt_pruefsummen_ab(sd_card_t *karte)
{
    sd_acquire(karte);
    block_dev_err_t antwort = sd_cmd(karte, CMD59_CRC_ON_OFF, 1, false, NULL);
    sd_release(karte);
    return antwort == SD_BLOCK_DEVICE_ERROR_UNSUPPORTED;
}

/**
 * Meldet die Karte an, wenn es geht mit Prüfsummen.
 *
 * Manche Karten lehnen „Prüfsummen an“ (CMD59) ab, zum Beispiel die Intenso mit 16 GB in Prototyp 1 (07.12.2026,
 * ../../esp32-s3/main/kb_sd_crc.c). Was sie als Prüfsumme schicken, zählt nach der SD-Vorschrift dann nicht und darf
 * beliebig sein. Die Bibliothek prüft es trotzdem: Mit so einer Karte meldete das Gerät „Keine Speicherkarte“.
 * Darum: Antwortet die Karte, sind ihre Angaben aber nicht zu lesen und lehnt sie CMD59 wirklich ab, geht es ohne
 * Prüfsummen weiter. Test: Szenario pruefsummen.
 */
static DSTATUS melde_an(sd_card_t *karte)
{
    crc_on = true; // je Karte neu: Nach einer Karte ohne Prüfsummen kann eine mit kommen
    DSTATUS stand = sd_card_spi_init(karte);
    // SDCARD_V2HC bei STA_NOINIT heißt: Die Karte hat sich gemeldet, erst danach ging etwas schief.
    if (!(stand & STA_NOINIT) || karte->state.card_type != SDCARD_V2HC) {
        return stand;
    }
    crc_on = !lehnt_pruefsummen_ab(karte);
    return sd_card_spi_init(karte);
}

/** Schreibt einen Block und liest ihn zur Probe zurück, notfalls noch einmal. */
static block_dev_err_t schreibe_einen(sd_card_t *karte, const uint8_t *daten, uint32_t block)
{
    static uint8_t probe[512]; // nicht auf dem Stapel (4 KB)
    block_dev_err_t fehler = SD_BLOCK_DEVICE_ERROR_WRITE;
    for (int versuch = 0; versuch < SCHREIB_VERSUCHE; versuch++) {
        fehler = sd_write_blocks(karte, daten, block, 1);
        if (fehler != SD_BLOCK_DEVICE_ERROR_NONE) {
            continue;
        }
        if (sd_read_blocks(karte, probe, block, 1) == SD_BLOCK_DEVICE_ERROR_NONE && memcmp(probe, daten, sizeof(probe)) == 0) {
            return SD_BLOCK_DEVICE_ERROR_NONE;
        }
        fehler = SD_BLOCK_DEVICE_ERROR_WRITE; // angenommen, aber es steht etwas anderes da
    }
    return fehler;
}

/**
 * Schreibt Blöcke, jeden für sich, und liest jeden zur Probe zurück.
 *
 * Kippt unterwegs ein Bit, nimmt die Karte den Block nicht an und sagt es. Die Bibliothek überhört das bei einem
 * einzelnen Block (write_block wirft die Antwort von send_block weg): Der Stand oder ein Eintrag im Ordner fehlte
 * dann, und niemand merkte es. Eine Karte ohne Prüfsummen merkt es nicht einmal selbst. Mehrere Blöcke in einem Zug
 * (CMD25) schickt das Gerät nie: Lehnt die Karte dabei einen ab, richtet sich die Bibliothek nach der Zählung der Karte,
 * passt aber Adresse und Daten nicht an (send_all_blocks). Das Gerät schreibt am Tag rund zwei Dutzend Blöcke; Probe und
 * einzelne Befehle kosten also fast nichts. Test: Szenario stoerung.
 */
static block_dev_err_t schreibe(sd_card_t *karte, const uint8_t *daten, uint32_t block, uint32_t zahl)
{
    for (uint32_t i = 0; i < zahl; i++) {
        block_dev_err_t fehler = schreibe_einen(karte, daten + i * 512u, block + i);
        if (fehler != SD_BLOCK_DEVICE_ERROR_NONE) {
            return fehler;
        }
    }
    return SD_BLOCK_DEVICE_ERROR_NONE;
}

/** Ruft die Bibliothek beim ersten Einbinden (sd_init_driver). */
void sd_spi_ctor(sd_card_t *karte)
{
    bibliothek_sd_spi_ctor(karte);
    karte->init = melde_an;
    karte->write_blocks = schreibe;
}
