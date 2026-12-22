#pragma once

// Ritter Kunibert, Grundgerät auf dem RP2040 (Prototyp 2, seit 14.12.2026): Pins und Einstellungen.
// Dieselben Pins gelten für den Tischaufbau mit einem Raspberry Pi Pico (ohne W, also ohne Funk) und für die eigene
// Platine (`hardware/platine/README.md`). Jeder Wert lässt sich beim Bauen überschreiben, zum Beispiel
// cmake -DKB_PIN_KOPFHOERER=-1 (keine Buchse mit Schaltkontakt).
// Die Werte für Lautstärke und Warten sind dieselben Vorgaben wie in firmware/esp32-s3/main/Kconfig.projbuild.

// --- Tasten: gegen Masse, innerer Pull-up, gedrückt = 0 ---
#ifndef KB_PIN_TASTE_ERZAEHL
#define KB_PIN_TASTE_ERZAEHL 2
#endif
#ifndef KB_PIN_TASTE_SCHWERT
#define KB_PIN_TASTE_SCHWERT 3
#endif
#ifndef KB_PIN_TASTE_SCHILD
#define KB_PIN_TASTE_SCHILD 4
#endif
#ifndef KB_PIN_TASTE_LATERNE
#define KB_PIN_TASTE_LATERNE 5
#endif

// --- Licht: eine LED je Taste über PWM, an = 1 (LED mit Vorwiderstand gegen Masse) ---
#ifndef KB_PIN_LICHT_ERZAEHL
#define KB_PIN_LICHT_ERZAEHL 6 /**< weiß */
#endif
#ifndef KB_PIN_LICHT_SCHWERT
#define KB_PIN_LICHT_SCHWERT 7 /**< rot */
#endif
#ifndef KB_PIN_LICHT_SCHILD
#define KB_PIN_LICHT_SCHILD 8 /**< blau (seit 14.12.2026, statt grün: Rot-Grün-Schwäche) */
#endif
#ifndef KB_PIN_LICHT_LATERNE
#define KB_PIN_LICHT_LATERNE 9 /**< gelb */
#endif

// --- Ton: I2S an den Verstärker (NS4168, MAX98357A oder baugleich), nur Ausgang ---
#ifndef KB_PIN_I2S_DATEN
#define KB_PIN_I2S_DATEN 10
#endif
#ifndef KB_PIN_I2S_BCLK
#define KB_PIN_I2S_BCLK 11 /**< Takt; die Wortwahl (LRCLK) liegt immer auf dem Pin danach (12) */
#endif
#ifndef KB_PIN_VERSTAERKER_AN
#define KB_PIN_VERSTAERKER_AN 13 /**< CTRL (NS4168) oder SD_MODE (MAX98357A) des Verstärkers: 1 = an, 0 = aus und still. -1: keiner */
#endif

// --- Kopfhörer (wahlweise): Buchse mit Schaltkontakt gegen Masse, steckt = 0. -1: keine solche Buchse ---
// Prototyp 2 hat keine Kopfhörerbuchse: Der Verstärker treibt den Lautsprecher in Brücke und darf nicht an
// einen Kopfhörer (hardware/platine/README.md). GP14 ist dafür frei gehalten.
#ifndef KB_PIN_KOPFHOERER
#define KB_PIN_KOPFHOERER -1
#endif

// --- Speicherkarte über SPI0 ---
#ifndef KB_PIN_SD_MISO
#define KB_PIN_SD_MISO 16
#endif
#ifndef KB_PIN_SD_CS
#define KB_PIN_SD_CS 17
#endif
#ifndef KB_PIN_SD_SCK
#define KB_PIN_SD_SCK 18
#endif
#ifndef KB_PIN_SD_MOSI
#define KB_PIN_SD_MOSI 19
#endif
#ifndef KB_SD_HZ
#define KB_SD_HZ 12500000 /**< 12,5 MHz reichen für Ton (48 Kilobyte je Sekunde) und sind gutmütig */
#endif

// --- Lautstärke und Warten (wie Kconfig.projbuild des ESP32-S3) ---
#ifndef KB_LAUT_START
#define KB_LAUT_START 5
#endif
#ifndef KB_LAUT_MIN
#define KB_LAUT_MIN 1
#endif
#ifndef KB_LAUT_MAX
#define KB_LAUT_MAX 10
#endif
#ifndef KB_KOPFHOERER_MAX
#define KB_KOPFHOERER_MAX 4
#endif
#ifndef KB_WARTE_S
#define KB_WARTE_S 10
#endif
#ifndef KB_NACHFRAGE_S
#define KB_NACHFRAGE_S 6
#endif
#ifndef KB_LANG_MS
#define KB_LANG_MS 1000
#endif
#ifndef KB_DUNKEL_S
#define KB_DUNKEL_S 300 /**< so lange ohne Druck und ohne Ton, dann sind alle Lichter aus (0 = nie; seit 17.12.2026). Nach einem Tag brennt die Erzähltaste ohnehin in 2 min herunter */
#endif

// --- Entwürfe: nur für Erwachsene (cmake -DKB_ENTWUERFE=ON). Das Grundgerät spielt nur freigegebene Folgen ---
#ifndef KB_ENTWUERFE
#define KB_ENTWUERFE 0
#endif

/**
 * hw_config.c: Die Karte beim nächsten Einbinden neu anmelden. Nötig nach jedem Auswerfen, weil der Kartenschlitz
 * nicht meldet, ob die Karte gezogen und wieder eingesteckt wurde.
 */
void kb_rp_sd_neu_anmelden(void);
