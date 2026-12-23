// Ton von 24 auf 48 kHz hochrechnen. Warum und wie: kb_rp_hoch.h. Getestet auf dem Rechner (test/test_hoch.c) und mit
// der fertigen Firmware im Emulator (test/emulator, Szenario takt).
#include "kb_rp_hoch.h"

#include <string.h>

/**
 * Das Filter: ein Kaiser-Fenster (Beta 5) über sinc(k + 1/2), in 1/16384. Alle zwölf Gewichte zusammen (jedes gilt für
 * den Wert davor und den danach) ergeben genau 1: Ein gleichbleibender Wert bleibt gleich, und Stille bleibt Stille.
 */
static const int32_t GEWICHT[KB_HOCH_HALB] = { 10283, -3022, 1395, -653, 268, -79 };
#define GEWICHT_BITS 14

void kb_rp_hoch_start(kb_rp_hoch_t *h)
{
    memset(h, 0, sizeof(*h));
}

/** Derselbe Wert auf beide Kanäle: gleich, auf welchen der Verstärker hört. */
static uint32_t wort(int32_t wert)
{
    uint16_t w = (uint16_t)wert;
    return ((uint32_t)w << 16) | w;
}

void kb_rp_hoch(kb_rp_hoch_t *h, const int16_t *ein, size_t n, uint32_t *aus)
{
    memcpy(h->z + 2 * KB_HOCH_HALB, ein, n * sizeof(ein[0]));
    for (size_t i = 0; i < n; i++) {
        // davor[0] ist der letzte Wert vor der Lücke, danach[0] der erste dahinter.
        const int16_t *davor = h->z + i + KB_HOCH_HALB;
        const int16_t *danach = davor + 1;
        int32_t summe = 1 << (GEWICHT_BITS - 1); // zum Runden
        for (int k = 0; k < KB_HOCH_HALB; k++) {
            // Passt immer in 32 Bit: Die Gewichte ergeben ohne Vorzeichen zusammen 0,96, je zwei Werte höchstens 65.536.
            summe += GEWICHT[k] * ((int32_t)davor[-k] + danach[k]);
        }
        int32_t mitte = summe >> GEWICHT_BITS;
        if (mitte > INT16_MAX) {
            mitte = INT16_MAX;
        } else if (mitte < INT16_MIN) {
            mitte = INT16_MIN;
        }
        aus[2 * i] = wort(davor[0]);
        aus[2 * i + 1] = wort(mitte);
    }
    memmove(h->z, h->z + n, 2 * KB_HOCH_HALB * sizeof(h->z[0]));
}
