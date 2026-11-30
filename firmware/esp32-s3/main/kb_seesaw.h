#pragma once

// Tasten-Platine Adafruit 5296 (LED Arcade Button 1x4, STEMMA QT) am Grundgerät (Richtung C, Stufe 1).
// Auf der Platine sitzt ein ATtiny817 mit der Firmware „seesaw“ von Adafruit. Er spricht über I2C (Adresse 0x3A)
// und liest die vier Tasten und dimmt ihre vier Lichter.
//
// Hier steht nur, welche Bytes über die Leitung gehen. Das Senden selbst macht die Firmware (kb_stufe1.c) über den
// I2C-Treiber von ESP-IDF; auf dem Rechner macht es eine Attrappe (test/test_bedienung.c). Kein malloc, kein ESP-IDF.
//
// Quellen (gelesen am 30.11.2026): Belegung der Platine https://learn.adafruit.com/adafruit-led-arcade-button-qt
// (SWITCH1 bis 4 auf den Anschlüssen 18, 19, 20, 2; LED1 bis 4 auf 12, 13, 0, 1; Adresse 0x3A); Register der
// seesaw-Firmware https://adafruit.github.io/Adafruit_Seesaw/html/_adafruit__seesaw_8h.html und
// https://learn.adafruit.com/adafruit-attiny817-seesaw/gpio. Am Gerät nicht geprüft.

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#define KB_SEESAW_ADRESSE 0x3Au
/** Kennung, die ein ATtiny817 mit seesaw meldet. Andere ATtiny dieser Reihe (0x84 bis 0x89) gelten auch. */
#define KB_SEESAW_ID_TINY817 0x87u

/** Anschlüsse auf der Platine 5296, in der Reihenfolge SWITCH1 bis SWITCH4 und LED1 bis LED4. */
#define KB_SEESAW_PIN_TASTE { 18u, 19u, 20u, 2u }
#define KB_SEESAW_PIN_LICHT { 12u, 13u, 0u, 1u }
#define KB_SEESAW_TASTEN 4

/**
 * Die Verbindung zur Platine. schreibe: Bytes senden (true = angekommen). lies: erst die zwei Bytes „Bereich,
 * Register“ senden, dann kurz warten (die seesaw-Firmware braucht die Pause), dann n Bytes lesen. warte_ms: Pause.
 */
typedef struct {
    void *arg;
    bool (*schreibe)(void *arg, const uint8_t *daten, size_t n);
    bool (*lies)(void *arg, const uint8_t befehl[2], uint8_t *aus, size_t n);
    void (*warte_ms)(void *arg, uint32_t ms);
} kb_seesaw_t;

typedef enum {
    KB_SEESAW_OK = 0,
    KB_SEESAW_STUMM,   /**< niemand antwortet: Platine fehlt, Kabel lose oder SDA und SCL vertauscht */
    KB_SEESAW_FREMD    /**< es antwortet etwas, aber kein seesaw-ATtiny */
} kb_seesaw_fehler_t;

/**
 * Setzt die Platine zurück, prüft, dass ein seesaw-ATtiny antwortet, und stellt die vier Tasten auf „Eingang mit
 * Pull-up“ (gedrückt = 0). Alle Lichter sind danach aus.
 */
kb_seesaw_fehler_t kb_seesaw_beginne(const kb_seesaw_t *s);

/**
 * Liest die vier Tasten. Ergebnis: Bit 0 bis 3 für SWITCH1 bis SWITCH4, 1 = gedrückt. false: Die Platine hat nicht
 * geantwortet (dann ist *gedrueckt 0).
 */
bool kb_seesaw_lies_tasten(const kb_seesaw_t *s, uint8_t *gedrueckt);

/** Stellt die Helligkeit eines Lichts (0 bis 3 für LED1 bis LED4): 0 = aus, 255 = ganz hell. */
bool kb_seesaw_licht(const kb_seesaw_t *s, uint8_t licht, uint8_t hell);

/** Wert für das PWM-Register (16 Bit) zu einer Helligkeit 0 bis 255. Mit einer einfachen Kurve, damit Dimmen gleichmäßig wirkt. */
uint16_t kb_seesaw_pwm(uint8_t hell);
