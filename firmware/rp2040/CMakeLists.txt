# Ritter Kunibert, Grundgerät auf dem RP2040 (Prototyp 2). Ohne Funk, ohne Mikrofon.
# Bauen: siehe README.md. Braucht das Pico-SDK (PICO_SDK_PATH) und die Bibliothek
# no-OS-FatFS-SD-SDIO-SPI-RPi-Pico (KB_FATFS_PATH); die CI holt beide in festen Fassungen.
cmake_minimum_required(VERSION 3.13)

set(PICO_BOARD pico CACHE STRING "Board")
include(pico_sdk_import.cmake)

project(kunibert_rp2040 C CXX ASM)
set(CMAKE_C_STANDARD 11)
pico_sdk_init()

option(KB_ENTWUERFE "Auch Entwürfe spielen (nur für Erwachsene, nie für ein Gerät in Kinderhand)" OFF)
set(KB_FATFS_PATH "" CACHE PATH "Ordner von no-OS-FatFS-SD-SDIO-SPI-RPi-Pico")
if(NOT KB_FATFS_PATH)
    message(FATAL_ERROR "KB_FATFS_PATH fehlt: -DKB_FATFS_PATH=<Ordner von no-OS-FatFS-SD-SDIO-SPI-RPi-Pico>")
endif()
add_subdirectory(${KB_FATFS_PATH}/src fatfs)
# Den Kartentreiber der Bibliothek (sd_card_spi.c) übersetzt main/kb_rp_sd.c mit, dort bekommt er drei Ergänzungen.
get_target_property(KB_FATFS_QUELLEN no-OS-FatFS-SD-SDIO-SPI-RPi-Pico INTERFACE_SOURCES)
list(FILTER KB_FATFS_QUELLEN EXCLUDE REGEX "/SPI/sd_card_spi[.]c$")
set_target_properties(no-OS-FatFS-SD-SDIO-SPI-RPi-Pico PROPERTIES INTERFACE_SOURCES "${KB_FATFS_QUELLEN}")

# Die Logik ist dieselbe wie auf dem ESP32-S3 und liegt dort.
set(KB_GEMEINSAM ${CMAKE_CURRENT_LIST_DIR}/../esp32-s3/main)

add_executable(kunibert
    main/kb_rp_main.c
    main/kb_rp_datei.c
    main/kb_rp_platz.c
    main/kb_rp_absturz.c
    main/hw_config.c
    main/kb_rp_sd.c
    main/kb_rp_hoch.c
    ${KB_GEMEINSAM}/kb_abenteuer.c
    ${KB_GEMEINSAM}/kb_karte.c
    ${KB_GEMEINSAM}/kb_bedienung.c
    ${KB_GEMEINSAM}/kb_seesaw.c
)
target_include_directories(kunibert PRIVATE main ${KB_GEMEINSAM})
pico_generate_pio_header(kunibert ${CMAKE_CURRENT_LIST_DIR}/main/kb_rp_i2s.pio)
if(KB_ENTWUERFE)
    target_compile_definitions(kunibert PRIVATE KB_ENTWUERFE=1)
endif()
# Stapel: Das SDK rechnet sonst mit 2 KB. Gemessen sind bis zu 2,6 KB (test/emulator, 22.12.2026: ein Tag mit
# Speichern, Menü, Bücher). Der Stapel liegt in SCRATCH_Y (4 KB), darunter bleibt SCRATCH_X frei (kein zweiter Kern).
# Der Emulator-Test schlägt an, wenn mehr als drei Viertel der 4 KB gebraucht werden.
target_compile_definitions(kunibert PRIVATE PICO_STACK_SIZE=0x1000)
# Quarz: Die Platine hat einen ABLS-12.000MHZ (Bauform HC49), nicht den Quarz der Raspberry-Pi-Vorlage. Solche Quarze
# schwingen langsamer an. Das SDK wartet sonst 6 ms; mit 64 wartet es rund 64 ms, wie andere Platinen mit eigenem
# Quarz (zum Beispiel boards/adafruit_feather_rp2040.h). Kostet beim Einschalten eine Zwanzigstelsekunde.
target_compile_definitions(kunibert PRIVATE PICO_XOSC_STARTUP_DELAY_MULTIPLIER=64)
# Reicht der Arbeitsspeicher nicht (zum Beispiel für eine viel zu große STAFFEL.KB), liefert malloc NULL, und die Firmware
# meldet den Fehler und blinkt. Sonst bräche das SDK mit panic() ab, und das Gerät startete immer wieder neu.
target_compile_definitions(kunibert PRIVATE PICO_MALLOC_PANIC=0)
target_compile_options(kunibert PRIVATE $<$<COMPILE_LANGUAGE:C>:-Wall -Wextra>)
# kb_karte.c liest und schreibt mit fopen, remove und rename: auf dem RP2040 über FatFs (kb_rp_datei.h).
set_source_files_properties(${KB_GEMEINSAM}/kb_karte.c PROPERTIES
    COMPILE_OPTIONS "-include;${CMAKE_CURRENT_LIST_DIR}/main/kb_rp_datei.h")

target_link_libraries(kunibert
    pico_stdlib
    hardware_dma
    hardware_pio
    hardware_pwm
    hardware_watchdog
    no-OS-FatFS-SD-SDIO-SPI-RPi-Pico
)
# Protokoll über USB und über UART0 (GP0, GP1). USB ist nur Kabel, kein Funk.
pico_enable_stdio_usb(kunibert 1)
pico_enable_stdio_uart(kunibert 1)
pico_set_program_name(kunibert "Ritter Kunibert")
pico_add_extra_outputs(kunibert)
