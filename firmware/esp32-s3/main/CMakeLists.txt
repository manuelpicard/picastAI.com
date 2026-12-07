# Zwei Betriebsarten, die sich ausschließen (Schalter KB_STUFE_1 in Kconfig.projbuild):
# das Grundgerät (Stufe 1) ohne WLAN und ohne Mikrofon, oder der Live-Modus (Stufe 2, ruht).
# Im Grundgerät wird kein Quelltext für WLAN, Server oder Mikrofon übersetzt.
if(CONFIG_KB_STUFE_1)
    set(srcs "kb_stufe1.c" "kb_sd_crc.c" "kb_karte.c" "kb_abenteuer.c" "kb_bedienung.c" "kb_seesaw.c")
else()
    set(srcs "main.c" "kb_wifi.c" "kb_api.c" "kb_url.c" "kb_state.c" "kb_wav.c" "kb_audio.c" "kb_board.c"
             "kb_settings.c" "kb_settings_rules.c" "kb_console.c" "kb_abenteuer.c" "kb_karte.c" "kb_sd_crc.c")
endif()

# Sperre gegen Entwürfe auf einem Gerät für Kinder. Eine vorhandene sdkconfig behält ihre Werte, auch wenn
# sdkconfig.probehoeren im Aufruf fehlt. Wer im selben Ordner erst zum Probehören und dann für ein Kind baut,
# bekäme sonst eine Firmware, die Entwürfe spielt. Darum bricht das Bauen dann ab.
# In dem frühen Durchlauf, in dem ESP-IDF nur die Liste der Bausteine liest, sind die CONFIG_-Werte leer.
# Dort greift die Sperre nicht, und das ist richtig so.
if(CONFIG_KB_STUFE_1 AND CONFIG_KB_S1_ENTWUERFE)
    idf_build_get_property(kb_vorgaben SDKCONFIG_DEFAULTS)
    set(kb_probehoeren_genannt FALSE)
    foreach(kb_datei IN LISTS kb_vorgaben)
        if(kb_datei MATCHES "sdkconfig\\.probehoeren")
            set(kb_probehoeren_genannt TRUE)
        endif()
    endforeach()
    if(NOT kb_probehoeren_genannt)
        message(FATAL_ERROR
            "[KB-SPERRE-ENTWURF] Die Einstellungen (sdkconfig) erlauben Entwürfe, "
            "aber sdkconfig.probehoeren steht nicht im Aufruf. So entsteht keine Firmware. "
            "Für ein Gerät für Kinder: den Build-Ordner mit seiner sdkconfig löschen und neu bauen. "
            "Zum Probehören durch Erwachsene: den eigenen Ordner nehmen, siehe README.md, Abschnitt Stufe 1.")
    endif()
    message(WARNING
        "Diese Firmware spielt auch Entwürfe. Sie ist nur für Tests durch Erwachsene, nie für ein Gerät für Kinder.")
endif()

# Die Liste der Bausteine muss für beide Betriebsarten dieselbe sein: ESP-IDF liest sie, bevor es die
# Einstellungen kennt. Was das Grundgerät davon nicht aufruft, kommt nicht in seine Firmware
# (die CI prüft das: .github/workflows/firmware.yml, Job build-stufe1).
idf_component_register(
    SRCS ${srcs}
    INCLUDE_DIRS "."
    PRIV_REQUIRES esp_wifi esp_netif esp_event nvs_flash esp_http_client esp-tls mbedtls json
                  esp_driver_i2s esp_driver_gpio esp_timer console app_update
                  fatfs sdmmc esp_driver_sdspi esp_driver_spi esp_driver_i2c
)

# Manche microSD-Karten lehnen im SPI-Betrieb CMD59 (Prüfsumme an) ab. ESP-IDF bricht dann das Einbinden ab
# (sdmmc_init_spi_crc meldet 0x106). Am AtomS3 Lite mit Atomic SPK Base am 07.12.2026 mit einer 16-GB-Karte
# von Intenso so passiert. kb_sd_crc.c ersetzt diesen einen Schritt: noch einmal versuchen, sonst ohne Prüfsumme.
# "-u" holt kb_sd_crc.c aus libmain.a, auch wenn sonst nichts darauf verweist (sonst fehlt __wrap_… beim Linken).
target_link_libraries(${COMPONENT_LIB} INTERFACE "-Wl,--wrap=sdmmc_init_spi_crc" "-u __wrap_sdmmc_init_spi_crc")
