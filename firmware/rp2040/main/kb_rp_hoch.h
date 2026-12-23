#pragma once
// Rechnet den Ton von 24.000 auf 48.000 Werte je Sekunde hoch.
//
// Warum: Die Tondateien haben 24 kHz. Der Verstärker der Platine (MAX98357A) kann das nicht: Laut Datenblatt gehen nur
// 8, 16, 32, 44,1, 48, 88,2 und 96 kHz, und 24 kHz steht ausdrücklich unter „NOT supported“ (Analog Devices,
// https://www.analog.com/media/en/knowledge-bundles/max98357a-max98357b.md, gelesen am 22.12.2026). 48 kHz sind genau
// das Doppelte, und der NS4168 kann sie auch. Darum schiebt die Firmware zwischen je zwei Werte einen neuen.
//
// Wie: Jeder Wert der Datei kommt unverändert heraus, dazwischen je ein Zwischenwert aus den sechs Werten davor und den
// sechs danach (ein Halbband-Filter). Bis 9 kHz ändert das nichts (unter 0,1 dB); was beim Verdoppeln oberhalb von
// 15 kHz entsteht, ist mehr als 40 dB leiser. Kostet rund ein Hundertstel der Rechenzeit.
#include <stddef.h>
#include <stdint.h>

#define KB_HOCH_FAKTOR 2   /**< so viele Werte kommen für jeden heraus */
#define KB_HOCH_HALB   6   /**< so viele Werte davor und danach gehen in einen Zwischenwert ein */
#define KB_HOCH_BLOCK  64  /**< so viele Werte höchstens auf einmal */

typedef struct {
    int16_t z[2 * KB_HOCH_HALB + KB_HOCH_BLOCK]; /**< vorn die letzten zwölf Werte von vorher, dahinter die neuen */
} kb_rp_hoch_t;

/** Fängt neu an: Davor war Stille. Ein Zustand voller Nullen (statischer Speicher) ist schon so weit. */
void kb_rp_hoch_start(kb_rp_hoch_t *h);

/**
 * Aus n Werten (höchstens KB_HOCH_BLOCK) werden 2 · n Wörter für den I2S-Ausgang, links und rechts gleich.
 *
 * Ein Zwischenwert braucht sechs Werte aus der Zukunft. Darum kommt alles um KB_HOCH_HALB Werte (0,25 ms) später
 * heraus. Am Ende eines Tons holt ein Aufruf mit KB_HOCH_HALB Nullen den Rest.
 */
void kb_rp_hoch(kb_rp_hoch_t *h, const int16_t *ein, size_t n, uint32_t *aus);
