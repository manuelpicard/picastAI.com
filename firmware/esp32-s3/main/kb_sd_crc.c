// Ersetzt den Schritt sdmmc_init_spi_crc von ESP-IDF (über -Wl,--wrap in CMakeLists.txt).
//
// Im SPI-Betrieb schaltet ESP-IDF mit CMD59 die Prüfsumme der Karte ein. Manche Karten antworten darauf mit
// „Befehl unbekannt“. ESP-IDF meldet dann ESP_ERR_NOT_SUPPORTED (0x106) und bindet die Karte gar nicht ein.
// Gesehen am 07.12.2026 am AtomS3 Lite mit Atomic SPK Base und einer 16-GB-Karte von Intenso:
//   sdmmc_init_spi_crc: sdmmc_send_cmd_crc_on_off returned 0x106
// Andere Projekte lösen das genauso (FujiNet, Meatloaf): einmal nach 10 ms neu versuchen, und lehnt die Karte
// dann noch ab, ohne Prüfsumme weiter. Die Dateien auf der Karte prüft FAT selbst nicht; das Gerät prüft
// STAFFEL.KB beim Öffnen ganz (kb_abt_oeffne) und jede Tondatei am Kopf (kb_karte.c).
#include "esp_err.h"
#include "esp_log.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "sdmmc_cmd.h"

static const char *TAG = "kunibert";

// Aus ESP-IDF (components/sdmmc/sdmmc_cmd.c), nicht in einer öffentlichen Kopfdatei.
esp_err_t sdmmc_send_cmd_crc_on_off(sdmmc_card_t *card, bool crc_enable);

esp_err_t __wrap_sdmmc_init_spi_crc(sdmmc_card_t *card);

esp_err_t __wrap_sdmmc_init_spi_crc(sdmmc_card_t *card)
{
    esp_err_t err = sdmmc_send_cmd_crc_on_off(card, true);
    if (err == ESP_ERR_NOT_SUPPORTED) {
        vTaskDelay(pdMS_TO_TICKS(10));
        err = sdmmc_send_cmd_crc_on_off(card, true);
    }
    if (err == ESP_ERR_NOT_SUPPORTED) {
        ESP_LOGW(TAG, "Die Karte kann im SPI-Betrieb keine Prüfsumme (CMD59). Es geht ohne weiter.");
        return ESP_OK;
    }
    return err;
}
