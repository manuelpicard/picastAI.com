// Ritter Kunibert – Grundgerät (Richtung C, Stufe 1): spielt fertige Abenteuer-Folgen von der Speicherkarte.
// Ohne WLAN und ohne Mikrofon: Diese Betriebsart übersetzt keinen Quelltext dafür (main/CMakeLists.txt),
// und der Verstärker bekommt keinen Eingang. Das Gerät merkt sich nur, wo die Geschichte steht (STAND.TXT).
//
// Teil 3 von 4 (N1129-1150-e): Speicherkarte über SPI, Ton über I2S, Lautstärke, Stand. Die vier Leuchttasten
// und die Lautstärke über die Tasten kommen mit Teil 4. Bis dahin startet die eingebaute Taste einen Tag, und an jeder Wahl
// entscheidet Kunibert selbst ("Gute Nacht"). Mit Teil 4 kommt auch die Erzähltaste an einer Wahl: kurz kb_abt_nochmal,
// lang kb_abt_dabei, und Tastendrücke während Stücken mit takt != 0 (Im Takt drücken; README, Abschnitt „Stufe 1“).
// Auf keinem Gerät gelaufen.
//
// Die Logik steckt in kb_abenteuer.c (Ablauf einer Folge) und kb_karte.c (Dateien, Ton, Stand); beide sind
// auf dem Rechner getestet. Hier steht nur, was das Gerät selbst braucht.
#include <stdlib.h>

#include "driver/gpio.h"
#include "driver/i2s_std.h"
#include "driver/sdspi_host.h"
#include "driver/spi_common.h"
#include "esp_err.h"
#include "esp_log.h"
#include "esp_vfs_fat.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "sdkconfig.h"
#include "sdmmc_cmd.h"

#include "kb_abenteuer.h"
#include "kb_karte.h"

#define KB_WURZEL        "/sd"
#define KB_POLL_MS       20
#define KB_KARTE_NEU_MS  5000 /**< so lange wartet das Gerät, bevor es die Karte noch einmal versucht */
#define KB_SD_KHZ        10000 /**< Takt der Karte: 10 MHz reichen für Ton (48 Kilobyte je Sekunde) und sind gutmütig */
#define KB_TON_VORRAT    8 /**< so viele Blöcke von je 480 Abtastwerten hält der Treiber vor */

_Static_assert(CONFIG_KB_S1_LAUT_START <= CONFIG_KB_S1_LAUT_MAX, "KB_S1_LAUT_START darf nicht über KB_S1_LAUT_MAX liegen");
_Static_assert(CONFIG_KB_S1_LAUT_MAX < KB_TON_LAUT_STUFEN, "KB_S1_LAUT_MAX: höchstens Stufe 10");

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
static kb_abt_stand_t s_stand;
static kb_abt_lauf_t s_lauf;
/** Lautstärke. Sie steht nur im Arbeitsspeicher: Nach dem Einschalten gilt wieder der Anfangswert. */
static uint8_t s_laut = CONFIG_KB_S1_LAUT_START;

/** Gespielt wird nie lauter als die Obergrenze, gleich, was später die Tasten in s_laut schreiben. */
static uint8_t laut_begrenzt(void)
{
    return s_laut > CONFIG_KB_S1_LAUT_MAX ? (uint8_t)CONFIG_KB_S1_LAUT_MAX : s_laut;
}

// --- Taste ---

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

/** Wartet auf einen neuen Druck: erst losgelassen, dann zwei Abfragen lang gedrückt, dann wieder losgelassen. */
static void warte_auf_taste(void)
{
    while (taste_gedrueckt()) {
        vTaskDelay(pdMS_TO_TICKS(KB_POLL_MS));
    }
    for (;;) {
        vTaskDelay(pdMS_TO_TICKS(KB_POLL_MS));
        if (taste_gedrueckt()) {
            vTaskDelay(pdMS_TO_TICKS(2 * KB_POLL_MS));
            if (taste_gedrueckt()) {
                break;
            }
        }
    }
    while (taste_gedrueckt()) {
        vTaskDelay(pdMS_TO_TICKS(KB_POLL_MS));
    }
}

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
        ESP_LOGW(TAG, "STAFFEL.KB passt nicht (Fehler %d: 1 keine Karte, 2 neueres Format, 3 beschädigt).", (int)geprueft);
        karte_auswerfen();
        return false;
    }
    fehler = kb_karte_lies_stand(KB_WURZEL, &s_karte, &s_stand);
    if (fehler != KB_KARTE_OK) {
        // Lieber nicht spielen, als einen Stand zu überschreiben, der vielleicht noch zu retten ist.
        ESP_LOGW(TAG, "KUNIBERT/STAND.TXT lässt sich nicht lesen (Fehler %d).", (int)fehler);
        karte_auswerfen();
        return false;
    }
    ESP_LOGI(TAG, "Karte gelesen: %u Folgen, %u Tonstücke, %u Klänge.", (unsigned)s_karte.n_folgen,
             (unsigned)s_karte.n_stuecke, (unsigned)s_karte.n_klaenge);
    return true;
}

// --- Ein Tag ---

/** Spielt die Folge bis zum Ende und merkt sich den Stand. false: Die Karte ließ sich nicht lesen. */
static bool spiele_tag(uint16_t folge)
{
    kb_abt_wissen_t vorher;
    kb_karte_tag_t tag;
    kb_abt_wissen_vor(&s_stand, folge, &vorher);
    // Ohne Wahltasten (Teil 4) drückt niemand: Kunibert entscheidet an jeder Wahl selbst.
    if (!kb_abt_beginne(&s_lauf, &s_karte, folge, &vorher, 1, true)) {
        // Das liefert kb_abt_beginne nur, wenn es die Folge auf der Karte nicht gibt (oder keine Karte offen ist).
        ESP_LOGW(TAG, "Tag %u lässt sich nicht beginnen: Folge %u fehlt, die Karte hat %u Folgen.",
                 (unsigned)folge + 1u, (unsigned)folge, (unsigned)s_karte.n_folgen);
        return true;
    }
    ESP_LOGI(TAG, "Tag %u beginnt: %s%s", (unsigned)folge + 1u, kb_abt_folge_id(&s_karte, folge),
             kb_abt_folge_freigegeben(&s_karte, folge) ? "" : " (ENTWURF: nur für Erwachsene)");
    if (i2s_channel_enable(s_ton) != ESP_OK) {
        ESP_LOGE(TAG, "Der Verstärker lässt sich nicht einschalten.");
        return true;
    }
    kb_karte_spiele_tag(KB_WURZEL, &s_lauf, laut_begrenzt(), ton_senke, NULL, &tag);
    // So viel Stille nachschieben, wie der Treiber vorhält: Erst dann ist der letzte Satz ganz ausgespielt.
    // Danach schweigt der Verstärker.
    static const int16_t stille[KB_TON_BLOCK] = { 0 };
    for (int i = 0; i < KB_TON_VORRAT; i++) {
        ton_senke(NULL, stille, KB_TON_BLOCK);
    }
    i2s_channel_disable(s_ton);

    ESP_LOGI(TAG, "Tag %u zu Ende: %u Stücke gespielt, %u fehlten.", (unsigned)folge + 1u, (unsigned)tag.gespielt,
             (unsigned)tag.fehlten);
    if (!kb_karte_tag_zaehlt(&tag, &s_lauf)) {
        ESP_LOGW(TAG, "Der Tag zählt nicht (nichts zu hören, abgebrochen oder Karte nicht lesbar). Er beginnt beim nächsten Mal von vorn.");
        return !tag.lesefehler;
    }
    kb_abt_tag_beenden(&s_stand, &s_lauf);
    kb_karte_fehler_t fehler = kb_karte_schreibe_stand(KB_WURZEL, &s_karte, &s_stand);
    if (fehler != KB_KARTE_OK) {
        ESP_LOGW(TAG, "Der Stand ließ sich nicht sauber schreiben (Fehler %d).", (int)fehler);
        return false; // Karte neu einbinden; dabei wird der Stand neu gelesen
    }
    return true;
}

void app_main(void)
{
    ESP_LOGI(TAG, "Ritter Kunibert, Grundgerät (Stufe 1, Teil 3 von 4): ohne WLAN, ohne Mikrofon");
    if (KB_ENTWUERFE) {
        ESP_LOGW(TAG, "Diese Firmware spielt auch Entwürfe. Sie ist nur für Tests durch Erwachsene, nie für Kinder.");
    }
    ESP_ERROR_CHECK(taste_init());
    ESP_ERROR_CHECK(ton_init());
    ESP_ERROR_CHECK(sd_bus_init());

    bool karte_da = false;
    for (;;) {
        if (!karte_da) {
            karte_da = karte_einlegen();
            if (!karte_da) {
                vTaskDelay(pdMS_TO_TICKS(KB_KARTE_NEU_MS));
                continue;
            }
        }
        // Nichts spielt von allein: Jeder Tag beginnt mit einem Druck auf die Taste.
        ESP_LOGI(TAG, "Bereit. Die Taste startet den nächsten Tag.");
        warte_auf_taste();
        int folge = kb_karte_naechste_folge(&s_stand, &s_karte, KB_ENTWUERFE);
        if (folge == KB_KARTE_ALLE_GESPIELT) {
            ESP_LOGI(TAG, "Alle Folgen dieser Karte sind gespielt. Von vorn: KUNIBERT/STAND.TXT am Rechner löschen.");
        } else if (folge == KB_KARTE_NUR_ENTWURF) {
            ESP_LOGW(TAG, "Die nächste Folge ist ein Entwurf. Dieses Gerät spielt nur freigegebene Folgen.");
        } else if (!spiele_tag((uint16_t)folge)) {
            karte_auswerfen();
            karte_da = false;
        }
    }
}
