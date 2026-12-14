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

# Die Logik ist dieselbe wie auf dem ESP32-S3 und liegt dort.
set(KB_GEMEINSAM ${CMAKE_CURRENT_LIST_DIR}/../esp32-s3/main)

add_executable(kunibert
    main/kb_rp_main.c
    main/kb_rp_datei.c
    main/hw_config.c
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
target_compile_options(kunibert PRIVATE $<$<COMPILE_LANGUAGE:C>:-Wall -Wextra>)
# kb_karte.c liest und schreibt mit fopen, remove und rename: auf dem RP2040 über FatFs (kb_rp_datei.h).
set_source_files_properties(${KB_GEMEINSAM}/kb_karte.c PROPERTIES
    COMPILE_OPTIONS "-include;${CMAKE_CURRENT_LIST_DIR}/main/kb_rp_datei.h")

target_link_libraries(kunibert
    pico_stdlib
    hardware_dma
    hardware_pio
    hardware_pwm
    no-OS-FatFS-SD-SDIO-SPI-RPi-Pico
)
# Protokoll über USB und über UART0 (GP0, GP1). USB ist nur Kabel, kein Funk.
pico_enable_stdio_usb(kunibert 1)
pico_enable_stdio_uart(kunibert 1)
pico_set_program_name(kunibert "Ritter Kunibert")
pico_add_extra_outputs(kunibert)
