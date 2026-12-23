// Ritter Kunibert – Grundgerät (Richtung C, Stufe 1): spielt fertige Abenteuer-Folgen von der Speicherkarte.
// Ohne WLAN und ohne Mikrofon: Diese Betriebsart übersetzt keinen Quelltext dafür (main/CMakeLists.txt),
// und der Verstärker bekommt keinen Eingang. Das Gerät merkt sich nur, wo die Geschichte steht (je Buch
// STAND.TXT, STAND2.TXT, STAND3.TXT, und welches Buch gilt, in BUCH.TXT; seit Karte Format 10 im Ordner KUNIBERT/STAND).
//
// Teil 3 und 4 von 4 (N1129-1150-e): Speicherkarte über SPI, Ton über I2S, Stand (Teil 3); vier Leuchttasten über
// die Tasten-Platine Adafruit 5296 (I2C, seesaw), Lautstärke über die Tasten, Licht, Wartezeit an einer Wahl (Teil 4).
// Fehlt die Tasten-Platine, startet die eingebaute Taste einen Tag, und an jeder Wahl entscheidet Kunibert selbst.
// Auf keinem Gerät gelaufen.
//
// Die Logik steckt in kb_abenteuer.c (Ablauf einer Folge), kb_karte.c (Dateien, Ton, Stand), kb_bedienung.c (Tasten,
// Licht, Lautstärke, ein Tag mit Tasten) und kb_seesaw.c (Bytes für die Tasten-Platine); alle vier sind auf dem
// Rechner getestet. Hier steht nur, was das Gerät selbst braucht.
#include <stdio.h>
#include <stdlib.h>
#include <sys/stat.h>

#include "driver/gpio.h"
#include "driver/i2c_master.h"
#include "driver/i2s_std.h"
#include "driver/sdspi_host.h"
#include "driver/spi_common.h"
#include "esp_err.h"
#include "esp_log.h"
#include "esp_rom_sys.h"
#include "esp_timer.h"
#include "esp_vfs_fat.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "sdkconfig.h"
#include "sdmmc_cmd.h"

#include "kb_abenteuer.h"
#include "kb_bedienung.h"
#include "kb_karte.h"
#include "kb_seesaw.h"

#define KB_WURZEL        "/sd"
#define KB_KARTE_NEU_MS  5000 /**< so lange wartet das Gerät, bevor es die Karte noch einmal versucht */
#define KB_SD_KHZ        10000 /**< Takt der Karte: 10 MHz reichen für Ton (48 Kilobyte je Sekunde) und sind gutmütig */
#define KB_TON_VORRAT    8 /**< so viele Blöcke von je 480 Abtastwerten hält der Treiber vor */
#define KB_I2C_HZ        100000 /**< gemächlich: Das Kabel zur Tasten-Platine ist lang, und seesaw verträgt das gut */
#define KB_I2C_MS        20 /**< so lange wartet ein Zugriff auf die Tasten-Platine höchstens */
#define KB_PLATINE_VERSUCHE 3   /**< so oft sucht das Gerät beim Start die Tasten-Platine */
#define KB_PLATINE_PAUSE_MS 300 /**< Pause zwischen zwei Versuchen */
/** Pause gleich nach dem Start, bevor etwas ins Log geht. Nach einem Neustart meldet sich der AtomS3 am PC neu an;
 *  so bleibt einem Protokoll-Fenster am PC Zeit, sich wieder zu verbinden (seit 07.12.2026: sonst fehlten die ersten
 *  Zeilen, und mit ihnen die Meldung zur Tasten-Platine). */
#define KB_START_PAUSE_MS   2500
#define KB_SEESAW_PAUSE_US 1000 /**< Pause zwischen Frage und Antwort (Adafruit nimmt 250 µs; am Gerät prüfen) */

_Static_assert(CONFIG_KB_S1_LAUT_START <= CONFIG_KB_S1_LAUT_MAX, "KB_S1_LAUT_START darf nicht über KB_S1_LAUT_MAX liegen");
_Static_assert(CONFIG_KB_S1_LAUT_MAX < KB_TON_LAUT_STUFEN, "KB_S1_LAUT_MAX: höchstens Stufe 10");
_Static_assert(CONFIG_KB_S1_KOPFHOERER_MAX >= CONFIG_KB_S1_LAUT_MIN, "KB_S1_KOPFHOERER_MAX darf nicht unter KB_S1_LAUT_MIN liegen");
_Static_assert(CONFIG_KB_S1_LAUT_MIN <= CONFIG_KB_S1_LAUT_START, "KB_S1_LAUT_MIN darf nicht über KB_S1_LAUT_START liegen");

#ifdef CONFIG_KB_S1_ENTWUERFE
#define KB_ENTWUERFE true
#else
#define KB_ENTWUERFE false
#endif

static const char *TAG = "kunibert";
static i2s_chan_handle_t s_ton;
static sdmmc_card_t *s_sd;
static uint8_t *s_staffel;
static kb_abt_karte_t s_karte;
static kb_abt_stand_t s_stand;   /**< Stand des gewählten Buchs */
static uint8_t s_buch = 1;        /**< das gewählte Buch: 1 rot, 2 blau, 3 gelb (KUNIBERT/STAND/BUCH.TXT) */
static kb_abt_lauf_t s_lauf;
static bool s_ton_an;
static i2c_master_bus_handle_t s_i2c_bus;
static i2c_master_dev_handle_t s_i2c_platine;
static bool s_tasten_da;          /**< die Tasten-Platine hat sich beim Start gemeldet */
static uint8_t s_licht_gesendet[KB_BED_TASTEN];
static bool s_licht_bekannt;
static unsigned s_lesefehler;     /**< Fehler beim Lesen der Tasten in Folge (nur fürs Log) */
/** Bedienung und Lautstärke. Die Lautstärke steht nur im Arbeitsspeicher: Nach dem Einschalten gilt wieder der Anfangswert. */
static kb_bed_t s_bed;

// --- Eingebaute Taste (zählt wie die Erzähltaste) ---

static esp_err_t taste_init(void)
{
    gpio_config_t config = {
        .pin_bit_mask = 1ULL << CONFIG_KB_S1_PIN_TASTE,
        .mode = GPIO_MODE_INPUT,
        .pull_up_en = GPIO_PULLUP_ENABLE,
        .pull_down_en = GPIO_PULLDOWN_DISABLE,
        .intr_type = GPIO_INTR_DISABLE,
    };
    return gpio_config(&config);
}

static bool taste_gedrueckt(void)
{
    return gpio_get_level(CONFIG_KB_S1_PIN_TASTE) == 0;
}

// --- Kopfhörer (wahlweise): Buchse mit Schaltkontakt gegen Masse, steckt = 0 ---

#if CONFIG_KB_S1_PIN_KOPFHOERER >= 0
static esp_err_t kopfhoerer_init(void)
{
    gpio_config_t config = {
        .pin_bit_mask = 1ULL << CONFIG_KB_S1_PIN_KOPFHOERER,
        .mode = GPIO_MODE_INPUT,
        .pull_up_en = GPIO_PULLUP_ENABLE,
        .pull_down_en = GPIO_PULLDOWN_DISABLE,
        .intr_type = GPIO_INTR_DISABLE,
    };
    return gpio_config(&config);
}

static bool geraet_kopfhoerer(void *arg)
{
    (void)arg;
    return gpio_get_level(CONFIG_KB_S1_PIN_KOPFHOERER) == 0;
}
#define KOPFHOERER_FN geraet_kopfhoerer
#else
#define KOPFHOERER_FN NULL
#endif

// --- Ton: nur Ausgang (Verstärker), 24 000 Hz, mono, 16 Bit ---

static esp_err_t ton_init(void)
{
    i2s_chan_config_t kanal = I2S_CHANNEL_DEFAULT_CONFIG(I2S_NUM_0, I2S_ROLE_MASTER);
    kanal.auto_clear = true; // Stille statt Wiederholung, wenn die Karte einmal stockt
    kanal.dma_desc_num = KB_TON_VORRAT;
    kanal.dma_frame_num = 480; // zusammen 160 ms Vorrat
    esp_err_t err = i2s_new_channel(&kanal, &s_ton, NULL);
    if (err != ESP_OK) {
        return err;
    }
    i2s_std_config_t std = {
        .clk_cfg = I2S_STD_CLK_DEFAULT_CONFIG(KB_ABT_TON_RATE),
        .slot_cfg = I2S_STD_PHILIPS_SLOT_DEFAULT_CONFIG(I2S_DATA_BIT_WIDTH_16BIT, I2S_SLOT_MODE_MONO),
        .gpio_cfg = {
            .mclk = I2S_GPIO_UNUSED,
            .bclk = CONFIG_KB_S1_PIN_I2S_BCLK,
            .ws = CONFIG_KB_S1_PIN_I2S_WS,
            .dout = CONFIG_KB_S1_PIN_I2S_DOUT,
            .din = I2S_GPIO_UNUSED, // kein Eingang: Das Grundgerät hat kein Mikrofon
        },
    };
    // Mono geht auf beide Kanäle, gleich, auf welchen der Verstärker hört
    // (beim ESP32-S3 ist das auch die Vorgabe von ESP-IDF v5.5).
    std.slot_cfg.slot_mask = I2S_STD_SLOT_BOTH;
    return i2s_channel_init_std_mode(s_ton, &std);
}

/** Gibt einen Block an den Verstärker. Wartet, bis Platz ist; so bestimmt der Verstärker das Tempo. */
static bool ton_senke(void *arg, const int16_t *werte, size_t n)
{
    (void)arg;
    size_t geschrieben = 0;
    return i2s_channel_write(s_ton, werte, n * sizeof(werte[0]), &geschrieben, pdMS_TO_TICKS(2000)) == ESP_OK;
}

/** Den Rest ausspielen (so viel Stille, wie der Treiber vorhält) und den Verstärker schweigen lassen. */
static void ton_ende(void *arg)
{
    (void)arg;
    if (!s_ton_an) {
        return;
    }
    static const int16_t stille[KB_TON_BLOCK] = { 0 };
    for (int i = 0; i < KB_TON_VORRAT; i++) {
        ton_senke(NULL, stille, KB_TON_BLOCK);
    }
    i2s_channel_disable(s_ton);
    s_ton_an = false;
}

/** Ein Block Ton; schaltet den Verstärker beim ersten Block ein. */
static bool ton_block(void *arg, const int16_t *werte, size_t n)
{
    if (!s_ton_an) {
        if (i2s_channel_enable(s_ton) != ESP_OK) {
            ESP_LOGE(TAG, "Der Verstärker lässt sich nicht einschalten.");
            return false;
        }
        s_ton_an = true;
    }
    return ton_senke(arg, werte, n);
}

// --- Tasten-Platine (Adafruit 5296 über I2C) ---

static bool platine_schreibe(void *arg, const uint8_t *daten, size_t n)
{
    (void)arg;
    return i2c_master_transmit(s_i2c_platine, daten, n, KB_I2C_MS) == ESP_OK;
}

static bool platine_lies(void *arg, const uint8_t befehl[2], uint8_t *aus, size_t n)
{
    (void)arg;
    if (i2c_master_transmit(s_i2c_platine, befehl, 2, KB_I2C_MS) != ESP_OK) {
        return false;
    }
    esp_rom_delay_us(KB_SEESAW_PAUSE_US);
    return i2c_master_receive(s_i2c_platine, aus, n, KB_I2C_MS) == ESP_OK;
}

static void platine_warte(void *arg, uint32_t ms)
{
    (void)arg;
    vTaskDelay(pdMS_TO_TICKS(ms) > 0 ? pdMS_TO_TICKS(ms) : 1);
}

static const kb_seesaw_t PLATINE = { NULL, platine_schreibe, platine_lies, platine_warte };

/** Versucht die Platine an diesen beiden Leitungen. */
static bool platine_an(int sda, int scl)
{
    i2c_master_bus_config_t bus = {
        .i2c_port = -1,
        .sda_io_num = sda,
        .scl_io_num = scl,
        .clk_source = I2C_CLK_SRC_DEFAULT,
        .glitch_ignore_cnt = 7,
        .flags.enable_internal_pullup = true, // nur, damit die Leitungen ohne Platine nicht schweben
    };
    if (i2c_new_master_bus(&bus, &s_i2c_bus) != ESP_OK) {
        s_i2c_bus = NULL;
        return false;
    }
    if (i2c_master_probe(s_i2c_bus, KB_SEESAW_ADRESSE, KB_I2C_MS) == ESP_OK) {
        i2c_device_config_t geraet = {
            .dev_addr_length = I2C_ADDR_BIT_LEN_7,
            .device_address = KB_SEESAW_ADRESSE,
            .scl_speed_hz = KB_I2C_HZ,
        };
        if (i2c_master_bus_add_device(s_i2c_bus, &geraet, &s_i2c_platine) == ESP_OK) {
            kb_seesaw_fehler_t f = kb_seesaw_beginne(&PLATINE);
            if (f == KB_SEESAW_OK) {
                return true;
            }
            ESP_LOGW(TAG, "An Adresse 0x%02X antwortet etwas, aber nicht die Tasten-Platine (Fehler %d).",
                     (unsigned)KB_SEESAW_ADRESSE, (int)f);
            i2c_master_bus_rm_device(s_i2c_platine);
            s_i2c_platine = NULL;
        }
    }
    i2c_del_master_bus(s_i2c_bus);
    s_i2c_bus = NULL;
    return false;
}

/**
 * Sucht die Tasten-Platine am seitlichen Anschluss. Welche der beiden Leitungen beim Kabel Grove auf STEMMA QT
 * die Daten trägt, ist am Gerät nicht geprüft; darum wird auch die vertauschte Belegung versucht.
 */
/** Schreibt ins Log, welche Adressen an diesen beiden Leitungen antworten (nur zur Fehlersuche, einmal beim Start). */
static void platine_umschauen(int sda, int scl)
{
    i2c_master_bus_config_t bus = {
        .i2c_port = -1,
        .sda_io_num = sda,
        .scl_io_num = scl,
        .clk_source = I2C_CLK_SRC_DEFAULT,
        .glitch_ignore_cnt = 7,
        .flags.enable_internal_pullup = true,
    };
    i2c_master_bus_handle_t b = NULL;
    if (i2c_new_master_bus(&bus, &b) != ESP_OK) {
        ESP_LOGW(TAG, "I2C an SDA G%d, SCL G%d lässt sich nicht einrichten.", sda, scl);
        return;
    }
    char liste[96] = "";
    size_t laenge = 0;
    unsigned treffer = 0;
    for (uint16_t a = 0x08; a <= 0x77; a++) {
        if (i2c_master_probe(b, a, KB_I2C_MS) == ESP_OK) {
            treffer++;
            if (laenge + 6 < sizeof(liste)) {
                laenge += (size_t)snprintf(liste + laenge, sizeof(liste) - laenge, " 0x%02X", (unsigned)a);
            }
        }
    }
    i2c_del_master_bus(b);
    ESP_LOGW(TAG, "I2C an SDA G%d, SCL G%d: %u Adresse(n) antworten:%s", sda, scl, treffer, treffer ? liste : " keine");
}

static bool platine_suchen(void)
{
    // Mehrere Versuche: Die Platine bekommt ihren Strom über dasselbe Kabel und startet vielleicht später.
    for (unsigned versuch = 0; versuch < KB_PLATINE_VERSUCHE; versuch++) {
        if (versuch > 0) {
            vTaskDelay(pdMS_TO_TICKS(KB_PLATINE_PAUSE_MS));
        }
        if (platine_an(CONFIG_KB_S1_PIN_I2C_SDA, CONFIG_KB_S1_PIN_I2C_SCL)) {
            ESP_LOGI(TAG, "Tasten-Platine gefunden (SDA G%d, SCL G%d).", CONFIG_KB_S1_PIN_I2C_SDA, CONFIG_KB_S1_PIN_I2C_SCL);
            return true;
        }
        if (platine_an(CONFIG_KB_S1_PIN_I2C_SCL, CONFIG_KB_S1_PIN_I2C_SDA)) {
            ESP_LOGW(TAG, "Tasten-Platine gefunden, aber mit vertauschten Leitungen (SDA G%d, SCL G%d). Das geht; in den "
                          "Einstellungen (KB_S1_PIN_I2C_SDA, KB_S1_PIN_I2C_SCL) tauschen, dann startet das Gerät schneller.",
                     CONFIG_KB_S1_PIN_I2C_SCL, CONFIG_KB_S1_PIN_I2C_SDA);
            return true;
        }
    }
    ESP_LOGW(TAG, "Keine Tasten-Platine gefunden. Ohne sie startet die eingebaute Taste den Tag, und Kunibert entscheidet selbst.");
    platine_umschauen(CONFIG_KB_S1_PIN_I2C_SDA, CONFIG_KB_S1_PIN_I2C_SCL);
    platine_umschauen(CONFIG_KB_S1_PIN_I2C_SCL, CONFIG_KB_S1_PIN_I2C_SDA);
    return false;
}

// --- Das Gerät für kb_bedienung.c ---

static uint32_t geraet_jetzt(void *arg)
{
    (void)arg;
    return (uint32_t)(esp_timer_get_time() / 1000);
}

static uint8_t geraet_tasten(void *arg)
{
    (void)arg;
    uint8_t roh = 0;
    if (s_tasten_da) {
        if (kb_seesaw_lies_tasten(&PLATINE, &roh)) {
            s_lesefehler = 0;
        } else if (++s_lesefehler == 50) {
            ESP_LOGW(TAG, "Die Tasten-Platine antwortet seit einer Sekunde nicht (Kabel lose?).");
        }
    }
    if (taste_gedrueckt()) {
        roh |= 1u << KB_BED_ERZAEHL; // die eingebaute Taste zählt wie die Erzähltaste
    }
    return roh;
}

static void geraet_licht(void *arg, const uint8_t hell[KB_BED_TASTEN])
{
    (void)arg;
    if (!s_tasten_da) {
        return;
    }
    for (uint8_t i = 0; i < KB_BED_TASTEN; i++) {
        if (!s_licht_bekannt || s_licht_gesendet[i] != hell[i]) {
            if (kb_seesaw_licht(&PLATINE, i, hell[i])) {
                s_licht_gesendet[i] = hell[i];
            } else {
                s_licht_bekannt = false; // beim nächsten Mal alle neu
                return;
            }
        }
    }
    s_licht_bekannt = true;
}

static void geraet_schlafe(void *arg, uint32_t ms)
{
    platine_warte(arg, ms);
}

static const kb_bed_geraet_t GERAET = { NULL, ton_block, ton_ende, geraet_jetzt, geraet_tasten, geraet_licht, geraet_schlafe,
                                        KOPFHOERER_FN };

// --- Speicherkarte ---

static esp_err_t sd_bus_init(void)
{
    spi_bus_config_t bus = {
        .mosi_io_num = CONFIG_KB_S1_PIN_SD_MOSI,
        .miso_io_num = CONFIG_KB_S1_PIN_SD_MISO,
        .sclk_io_num = CONFIG_KB_S1_PIN_SD_SCK,
        .quadwp_io_num = -1,
        .quadhd_io_num = -1,
        .max_transfer_sz = 4000,
    };
    esp_err_t err = spi_bus_initialize(SDSPI_DEFAULT_HOST, &bus, SDSPI_DEFAULT_DMA);
    if (err == ESP_OK) {
        // Die Karte antwortet über MISO; ohne Karte soll die Leitung nicht schweben.
        gpio_set_pull_mode(CONFIG_KB_S1_PIN_SD_MISO, GPIO_PULLUP_ONLY);
    }
    return err;
}

static void karte_auswerfen(void)
{
    free(s_staffel);
    s_staffel = NULL;
    s_karte = (kb_abt_karte_t){ 0 };
    if (s_sd != NULL) {
        esp_vfs_fat_sdcard_unmount(KB_WURZEL, s_sd);
        s_sd = NULL;
    }
}

/** Bindet die Karte ein, liest STAFFEL.KB und den Stand. Im Log steht bei einem Fehler, woran es lag. */
static bool karte_einlegen(void)
{
    esp_vfs_fat_sdmmc_mount_config_t einbinden = {
        .format_if_mount_failed = false, // nie eine Karte löschen
        .max_files = 4,
        .allocation_unit_size = 16 * 1024,
    };
    sdmmc_host_t host = SDSPI_HOST_DEFAULT();
    host.max_freq_khz = KB_SD_KHZ;
    sdspi_device_config_t platz = SDSPI_DEVICE_CONFIG_DEFAULT();
    platz.host_id = SDSPI_DEFAULT_HOST;
    platz.gpio_cs = CONFIG_KB_S1_PIN_SD_CS < 0 ? SDSPI_SLOT_NO_CS : CONFIG_KB_S1_PIN_SD_CS;
    esp_err_t err = esp_vfs_fat_sdspi_mount(KB_WURZEL, &host, &platz, &einbinden, &s_sd);
    if (err != ESP_OK) {
        s_sd = NULL;
        ESP_LOGW(TAG, "Keine Speicherkarte (%s). Karte einstecken: FAT32, höchstens 32 GB.", esp_err_to_name(err));
        return false;
    }

    size_t len = 0;
    kb_karte_fehler_t fehler = kb_karte_lies_staffel(KB_WURZEL, &s_staffel, &len);
    if (fehler != KB_KARTE_OK) {
        ESP_LOGW(TAG, "KUNIBERT/STAFFEL.KB lässt sich nicht lesen (Fehler %d). Ist das eine Karte von abenteuer/karte.mjs?", (int)fehler);
        karte_auswerfen();
        return false;
    }
    kb_abt_fehler_t geprueft = kb_abt_oeffne(&s_karte, s_staffel, len);
    if (geprueft != KB_ABT_OK) {
        ESP_LOGW(TAG, "STAFFEL.KB passt nicht (Fehler %d: 1 keine Karte, 2 anderes Format, 3 beschädigt). Karte neu bauen.",
                 (int)geprueft);
        karte_auswerfen();
        return false;
    }
    // Der Ordner für den Stand (Karte Format 10). abenteuer/karte.mjs legt ihn an; fehlt er trotzdem, legt ihn das
    // Gerät einmal an. Klappt das nicht (Karte gesperrt), läuft der Tag, nur das Speichern meldet später den Fehler.
    char ordner[KB_KARTE_WURZEL_MAX + 32];
    if (kb_karte_stand_ordner(KB_WURZEL, ordner, sizeof(ordner))) {
        (void)mkdir(ordner, 0775); // gibt es ihn schon, ändert das nichts
    }
    s_buch = kb_karte_lies_buch(KB_WURZEL);
    fehler = kb_karte_lies_stand_buch(KB_WURZEL, &s_karte, s_buch, &s_stand);
    if (fehler != KB_KARTE_OK) {
        // Lieber nicht spielen, als einen Stand zu überschreiben, der vielleicht noch zu retten ist.
        ESP_LOGW(TAG, "Der Stand von Buch %u lässt sich nicht lesen (Fehler %d).", (unsigned)s_buch, (int)fehler);
        karte_auswerfen();
        return false;
    }
    ESP_LOGI(TAG, "Karte gelesen: %u Folgen, %u Tonstücke, %u Klänge. Buch %u.", (unsigned)s_karte.n_folgen,
             (unsigned)s_karte.n_stuecke, (unsigned)s_karte.n_klaenge, (unsigned)s_buch);
    return true;
}

// --- Ein Tag ---

static bool s_tag_alt;          /**< der laufende Tag ist ein alter Tag noch einmal: Der Stand bleibt */
static bool s_tag_gespeichert;  /**< der laufende Tag ist schon gespeichert (vor dem letzten Stück) */
static bool s_tag_speicher_ok;

/** Merkt sich den Tag im Stand und schreibt ihn auf die Karte. */
static bool speichere_tag(const kb_abt_lauf_t *l)
{
    s_tag_gespeichert = true;
    kb_abt_tag_beenden(&s_stand, l);
    kb_karte_fehler_t fehler = kb_karte_schreibe_stand_buch(KB_WURZEL, &s_karte, s_buch, &s_stand);
    if (fehler != KB_KARTE_OK) {
        ESP_LOGW(TAG, "Der Stand ließ sich nicht sauber schreiben (Fehler %d).", (int)fehler);
        return false;
    }
    return true;
}

/**
 * Vor dem letzten Stück des Tages (kb_bed_vor_letztem, seit 17.12.2026): Die Geschichte ist entschieden, es kommt nur
 * noch der letzte Satz mit dem Abendlied. Zählt der Tag, wird er jetzt gespeichert: Wer beim Abendlied ausschaltet,
 * verliert ihn nicht (Prüfstand von Prototyp 2: vorher begann der ganze Tag beim nächsten Mal von vorn).
 */
static void vor_letztem(void *arg, const kb_abt_lauf_t *danach, const kb_karte_tag_t *bisher)
{
    (void)arg;
    if (s_tag_alt || s_tag_gespeichert || !kb_karte_tag_zaehlt(bisher, danach)) {
        return;
    }
    s_tag_speicher_ok = speichere_tag(danach);
    ESP_LOGI(TAG, "Tag vor dem letzten Stück gespeichert%s.", s_tag_speicher_ok ? "" : " (mit Fehler)");
}

/**
 * Spielt die Folge bis zum Ende und merkt sich den Stand. false: Die Karte ließ sich nicht lesen.
 * alt: ein schon gespielter Tag noch einmal (Karte Format 6, Laterne im Bereitschaftszustand). Dann bleibt der Stand,
 * wie er ist: Kunibert weiß am Morgen, was er an diesem Morgen wusste, und spätere Tage verfallen nicht.
 * Gespeichert wird vor dem letzten Stück (vor_letztem), sonst am Ende.
 */
static bool spiele_tag(uint16_t folge, bool alt)
{
    kb_abt_wissen_t vorher;
    kb_karte_tag_t tag;
    kb_abt_wissen_vor(&s_stand, &s_karte, folge, &vorher);
    // Ohne Tasten-Platine drückt niemand: Kunibert entscheidet an jeder Wahl selbst ("Gute Nacht").
    if (!kb_abt_beginne(&s_lauf, &s_karte, folge, &vorher, 1, !s_tasten_da)) {
        // Das liefert kb_abt_beginne nur, wenn es die Folge auf der Karte nicht gibt (oder keine Karte offen ist).
        ESP_LOGW(TAG, "Tag %u lässt sich nicht beginnen: Folge %u fehlt, die Karte hat %u Folgen.",
                 (unsigned)folge + 1u, (unsigned)folge, (unsigned)s_karte.n_folgen);
        return true;
    }
    ESP_LOGI(TAG, "Tag %u beginnt%s: %s%s", (unsigned)folge + 1u, alt ? " noch einmal (Stand bleibt)" : "",
             kb_abt_folge_id(&s_karte, folge),
             kb_abt_folge_freigegeben(&s_karte, folge) ? "" : " (ENTWURF: nur für Erwachsene)");
    // Tagesansage zur Orientierung (seit 12.12.2026): „Es ist Herbst im Tal. Tag zwei: Was im Berg glüht.“ Ein alter Tag
    // hat sie beim Wählen mit der Laterne schon gesagt. Die Erzähltaste überspringt sie.
    uint16_t ansage = kb_abt_titel(&s_karte, folge);
    if (!alt && ansage != KB_ABT_KEIN) {
        kb_bed_spiele_stuecke(&s_bed, KB_WURZEL, &ansage, 1);
    }
    s_tag_alt = alt;
    s_tag_gespeichert = false;
    s_tag_speicher_ok = true;
    kb_bed_spiele_tag(&s_bed, KB_WURZEL, &s_lauf, &tag);

    ESP_LOGI(TAG, "Tag %u zu Ende: %u Stücke gespielt, %u fehlten, Lautstärke %u.", (unsigned)folge + 1u,
             (unsigned)tag.gespielt, (unsigned)tag.fehlten, (unsigned)kb_bed_stufe(&s_bed));
    if (alt) {
        return !tag.lesefehler; // ein alter Tag ändert den Stand nie
    }
    if (!s_tag_gespeichert) {
        if (!kb_karte_tag_zaehlt(&tag, &s_lauf)) {
            ESP_LOGW(TAG, "Der Tag zählt nicht (nichts zu hören, abgebrochen oder Karte nicht lesbar). Er beginnt beim nächsten Mal von vorn.");
            return !tag.lesefehler;
        }
        s_tag_speicher_ok = speichere_tag(&s_lauf);
    }
    if (!s_tag_speicher_ok || tag.lesefehler) {
        // Karte neu einbinden; dabei wird der Stand neu gelesen. Auch nach einem Lesefehler im letzten Stück, als der Tag
        // schon gespeichert war. (Bricht das letzte Stück anders ab, etwa weil der Ton steht, bleibt der Tag gespeichert:
        // Die Geschichte war entschieden.)
        return false;
    }
    // Nach Tag 1 und 2, wenn der Tag zählt und gedrückt wurde: „Wenn du die Erzähltaste lange drückst, hörst du, was du
    // noch tun kannst.“ (Karte Format 8). Ein alter Tag kommt hier nie an. Erst gespeichert, dann der Satz: Wird das
    // Gerät währenddessen ausgeschaltet, ist der Tag trotzdem gemerkt.
    kb_bed_menue_hinweis(&s_bed, KB_WURZEL, &s_lauf, &tag, alt);
    return true;
}

void app_main(void)
{
    vTaskDelay(pdMS_TO_TICKS(KB_START_PAUSE_MS));
    ESP_LOGI(TAG, "Ritter Kunibert, Grundgerät (Stufe 1, Teil 4 von 4): ohne WLAN, ohne Mikrofon");
    if (KB_ENTWUERFE) {
        ESP_LOGW(TAG, "Diese Firmware spielt auch Entwürfe. Sie ist nur für Tests durch Erwachsene, nie für Kinder. "
                      "Am Gerät blinkt dafür die Laterne, solange es bereit ist.");
    }
    ESP_ERROR_CHECK(taste_init());
#if CONFIG_KB_S1_PIN_KOPFHOERER >= 0
    ESP_ERROR_CHECK(kopfhoerer_init());
#endif
    ESP_ERROR_CHECK(ton_init());
    ESP_ERROR_CHECK(sd_bus_init());
    s_tasten_da = platine_suchen();
    kb_bed_init(&s_bed, &GERAET,
                (kb_bed_laut_t){ CONFIG_KB_S1_LAUT_START, CONFIG_KB_S1_LAUT_MIN, CONFIG_KB_S1_LAUT_MAX },
                (uint32_t)CONFIG_KB_S1_WARTE_S * 1000u, CONFIG_KB_S1_LANG_MS, s_tasten_da);
    kb_bed_nachfrage_ms(&s_bed, (uint32_t)CONFIG_KB_S1_NACHFRAGE_S * 1000u);
    kb_bed_kopfhoerer_max(&s_bed, CONFIG_KB_S1_KOPFHOERER_MAX);
    kb_bed_vor_letztem(&s_bed, vor_letztem, NULL);
    kb_bed_dunkel_ms(&s_bed, (uint32_t)CONFIG_KB_S1_DUNKEL_S * 1000u);

    bool karte_da = false;
    bool kein_neuer = false; // die Erzähltaste fand keinen neuen Tag: nach dem neuen Lesen der Karte sagen, wenn es so bleibt
    bool kein_neuer_hinweis = false; // danach den Hinweis auf das Menü (nicht nach „weiter“ im Menü, sonst ein Kreis)
    for (;;) {
        if (!karte_da) {
            karte_da = karte_einlegen();
            if (!karte_da) {
                // Erzähltaste blinkt; nach KB_KARTE_NEU_MS (oder auf einen Druck) wird die Karte neu versucht.
                kein_neuer = false;
                kb_bed_warte_auf_start(&s_bed, KB_LICHT_KEINE_KARTE, KB_KARTE_NEU_MS);
                continue;
            }
            kb_bed_wecken(&s_bed); // eine Karte ist da: Licht an, auch wenn es aus war (kb_bed_dunkel_ms)
        }
        int folge = kb_karte_naechste_folge(&s_stand, &s_karte, KB_ENTWUERFE);
        if (folge == KB_KARTE_ALLE_GESPIELT) {
            ESP_LOGI(TAG, "Buch %u: Alle Folgen dieser Karte sind gespielt. Alte Tage: Laterne. Anderes Buch: Erzähltaste "
                          "halten, Schild drücken.", (unsigned)s_buch);
        } else if (folge == KB_KARTE_NUR_ENTWURF) {
            ESP_LOGW(TAG, "Buch %u: Die nächste Folge ist ein Entwurf. Dieses Gerät spielt nur freigegebene Folgen.",
                     (unsigned)s_buch);
        } else {
            ESP_LOGI(TAG, "Bereit. Buch %u, die Erzähltaste startet Tag %d, lang: Menü. Tasten-Platine: %s.", (unsigned)s_buch,
                     folge + 1, s_tasten_da ? "da" : "nicht gefunden");
        }
        // Nichts spielt von allein: Jeder Tag beginnt mit einem Druck. Laterne wählt einen alten Tag, Schild halten
        // erzählt erst, was zuletzt geschah (Karte Format 6). Erzähltaste halten und Schild drücken wechselt das Buch
        // (Format 7; kb_bed_bereit_buecher liest dann den Stand des Buchs und schreibt BUCH.TXT). Erzähltaste lang öffnet
        // das kleine Menü (Schwert weiter, Schild anderes Buch, Laterne gestern noch einmal). Ohne neuen Tag
        // leuchtet die Erzähltaste schwach; dann liest ein Druck die Karte neu (vielleicht wurde sie getauscht). Bleibt es
        // ohne neuen Tag, sagt der Erzähler das und nennt danach das Menü (Karte Format 9, seit 17.12.2026); nach „weiter“
        // im Menü sagt er nur den ersten Satz, sonst schickte ihn der Hinweis im Kreis zurück ins Menü.
        if (kein_neuer) {
            kein_neuer = false;
            if (folge < 0) {
                ESP_LOGI(TAG, "Buch %u: kein neuer Tag. Der Erzähler sagt es%s.", (unsigned)s_buch,
                         kein_neuer_hinweis ? " und nennt das Menü" : "");
                kb_bed_kein_neuer_tag(&s_bed, KB_WURZEL, &s_karte, kein_neuer_hinweis);
            }
        }
        int gewaehlt = -1;
        kb_bed_bereit_t was = kb_bed_bereit_buecher(&s_bed, KB_WURZEL, &s_karte, &s_buch, &s_stand, KB_ENTWUERFE, 0,
                                                    &gewaehlt);
        if (was == KB_BED_RUECKBLICK) {
            uint16_t rueck[KB_ABT_MAX_RUECKBLICK];
            int zuletzt = kb_abt_zuletzt_gespielt(&s_stand, &s_karte);
            uint8_t n = zuletzt < 0 ? 0 : kb_abt_rueckblick(&s_karte, (uint16_t)zuletzt, rueck);
            ESP_LOGI(TAG, "Buch %u: Rückblick auf Tag %d (%u Sätze), dann Tag %d.", (unsigned)s_buch, zuletzt + 1,
                     (unsigned)n, gewaehlt + 1);
            kb_bed_spiele_stuecke(&s_bed, KB_WURZEL, rueck, n);
        }
        if (gewaehlt < 0) {
            kein_neuer = was == KB_BED_NEU; // Erzähltaste oder „weiter“ im Menü, aber kein neuer Tag da
            kein_neuer_hinweis = !kb_bed_weiter_aus_menue(&s_bed);
            karte_auswerfen(); // kein neuer Tag: Karte neu lesen
            karte_da = false;
            continue;
        }
        if (!spiele_tag((uint16_t)gewaehlt, was == KB_BED_ALT)) {
            karte_auswerfen();
            karte_da = false;
        }
    }
}
