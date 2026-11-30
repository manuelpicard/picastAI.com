# Zwei Betriebsarten, die sich ausschließen (Schalter KB_STUFE_1 in Kconfig.projbuild):
# das Grundgerät (Stufe 1) ohne WLAN und ohne Mikrofon, oder der Live-Modus (Stufe 2, ruht).
# Im Grundgerät wird kein Quelltext für WLAN, Server oder Mikrofon übersetzt.
if(CONFIG_KB_STUFE_1)
    set(srcs "kb_stufe1.c" "kb_karte.c" "kb_abenteuer.c")
else()
    set(srcs "main.c" "kb_wifi.c" "kb_api.c" "kb_url.c" "kb_state.c" "kb_wav.c" "kb_audio.c" "kb_board.c"
             "kb_settings.c" "kb_settings_rules.c" "kb_console.c" "kb_abenteuer.c" "kb_karte.c")
endif()

# Die Liste der Bausteine muss für beide Betriebsarten dieselbe sein: ESP-IDF liest sie, bevor es die
# Einstellungen kennt. Was das Grundgerät davon nicht aufruft, kommt nicht in seine Firmware
# (die CI prüft das: .github/workflows/firmware.yml, Job build-stufe1).
idf_component_register(
    SRCS ${srcs}
    INCLUDE_DIRS "."
    PRIV_REQUIRES esp_wifi esp_netif esp_event nvs_flash esp_http_client esp-tls mbedtls json
                  esp_driver_i2s esp_driver_gpio esp_timer console app_update
                  fatfs sdmmc esp_driver_sdspi esp_driver_spi
)
