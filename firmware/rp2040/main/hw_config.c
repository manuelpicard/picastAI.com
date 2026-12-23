// Speicherkarte für die Bibliothek no-OS-FatFS-SD-SDIO-SPI-RPi-Pico (carlk3): eine Karte an SPI0.
// Pins und Takt aus kb_rp_config.h. Was der Treiber anders macht als in der Bibliothek, steht in kb_rp_sd.c.
#include "hw_config.h"

#include "kb_rp_config.h"

static spi_t s_spi = {
    .hw_inst = spi0,
    .miso_gpio = KB_PIN_SD_MISO,
    .mosi_gpio = KB_PIN_SD_MOSI,
    .sck_gpio = KB_PIN_SD_SCK,
    .baud_rate = KB_SD_HZ,
};

static sd_spi_if_t s_spi_if = {
    .spi = &s_spi,
    .ss_gpio = KB_PIN_SD_CS,
};

static sd_card_t s_karte = {
    .type = SD_IF_SPI,
    .spi_if_p = &s_spi_if,
    .use_card_detect = false, // der Kartenschlitz meldet nicht, ob eine Karte steckt
};

size_t sd_get_num(void)
{
    return 1;
}

sd_card_t *sd_get_by_num(size_t num)
{
    return num == 0 ? &s_karte : NULL;
}
