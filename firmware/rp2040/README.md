# Firmware für das Grundgerät auf dem RP2040 (Prototyp 2)

**Stand:** 14.12.2026, Claude. Wort des Betreibers (14.12.2026, 19:59): neues Setup mit RP2040 (ohne Funk), Lautsprecher 4 Ω / 3 W und kleinen Leuchttasten. Die Platine: [`../../hardware/platine/README.md`](../../hardware/platine/README.md).

**Baut in der CI (Job `build-rp2040`). Auf keinem Gerät gelaufen.**

## Was sie tut

Dasselbe wie das Grundgerät auf dem ESP32-S3 (`../esp32-s3/README.md`, Abschnitt „Stufe 1“): Folgen von der Speicherkarte spielen, mitentscheiden mit drei Tasten, Bücher, kleines Menü, alte Tage, Rückblick, Lautstärke über die Tasten. Die Logik ist **dieselbe Datei**: `kb_abenteuer.c`, `kb_karte.c`, `kb_bedienung.c` und `kb_seesaw.c` (nur die Helligkeitskurve) kommen aus `../esp32-s3/main/` und sind dort auf dem Rechner getestet. Neu sind nur die Treiber:

| Datei | Was |
| --- | --- |
| `main/kb_rp_main.c` | Ablauf wie `kb_stufe1.c`; Tasten und LEDs direkt an Pins (keine Tasten-Platine) |
| `main/kb_rp_i2s.pio` | Ton über I2S aus einer PIO-Zustandsmaschine; DMA mit 8 Blöcken Vorrat (rund 170 ms), sonst Stille |
| `main/kb_rp_datei.c` | `fopen`, `remove`, `rename` für `kb_karte.c` über FatFs |
| `main/hw_config.c` | Speicherkarte an SPI0 |
| `main/kb_rp_config.h` | Pins und Einstellungen; jeder Wert lässt sich mit `-D…` beim Bauen ändern |

Unterschiede zum ESP32-S3: keine Tasten-Platine (die Tasten gibt es also immer); Protokoll über USB und UART0 (GP0, GP1); keine Kopfhörerbuchse (`KB_PIN_KOPFHOERER=-1`).

## Bauen

```bash
sudo apt-get install gcc-arm-none-eabi libnewlib-arm-none-eabi libstdc++-arm-none-eabi-newlib
git clone -b 2.3.0 https://github.com/raspberrypi/pico-sdk /tmp/pico-sdk
git -C /tmp/pico-sdk submodule update --init lib/tinyusb
git clone -b v3.6.2 https://github.com/carlk3/no-OS-FatFS-SD-SDIO-SPI-RPi-Pico /tmp/fatfs
PICO_SDK_PATH=/tmp/pico-sdk cmake -S . -B build -DKB_FATFS_PATH=/tmp/fatfs
cmake --build build -j4 --target kunibert
```

Ergebnis: `build/kunibert.uf2`. Die CI legt die Datei als Artefakt `kunibert-rp2040-uf2` ab. Entwürfe spielt nur `-DKB_ENTWUERFE=ON`, und die ist nie für ein Gerät in Kinderhand.

## Aufspielen (Pico am Tisch)

BOOTSEL-Taste halten, Pico per USB an den PC stecken, loslassen. Es erscheint ein Laufwerk `RPI-RP2`. `kunibert.uf2` darauf ziehen. Der Pico startet neu.

## Abnahme am Gerät (offen)

1. Spricht das Protokoll (USB-Konsole, 115200 Baud) beim Start „ohne Funk, ohne Mikrofon“?
2. Liest es eine Karte von `abenteuer/karte.mjs` (Format 7)?
3. Klingt der Ton sauber, ohne Knacken zwischen den Stücken und beim Lesen der Karte?
4. Leuchten die vier LEDs wie mit der Tasten-Platine (`../esp32-s3/README.md`, „Die Tasten“)?
5. Wird `STAND.TXT` nach einem Tag geschrieben, und bleibt der Stand nach dem Ausschalten?
