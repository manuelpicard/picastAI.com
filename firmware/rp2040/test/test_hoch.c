// Prüft main/kb_rp_hoch.c auf dem Rechner: Ton von 24 auf 48 kHz. pruefstand.sh übersetzt und startet dies vor den
// Szenarien.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "kb_rp_hoch.h"

#define LANG 24000 /**< eine Sekunde */

static int s_fehler;
static int s_geprueft;

static void pruefe(int gut, const char *was)
{
    s_geprueft++;
    if (!gut) {
        s_fehler++;
        printf("FEHLER: %s\n", was);
    }
}

static int16_t s_ein[LANG + KB_HOCH_HALB];
static uint32_t s_aus[2 * (LANG + KB_HOCH_HALB)];
static kb_rp_hoch_t s_hoch;

static int16_t links(uint32_t w)
{
    return (int16_t)(uint16_t)(w >> 16);
}

/** Rechnet n Werte in Blöcken der Länge block hoch, danach den Rest mit Nullen. */
static void rechne(const int16_t *ein, size_t n, size_t block, uint32_t *aus)
{
    static const int16_t NULLEN[KB_HOCH_HALB];
    kb_rp_hoch_start(&s_hoch);
    for (size_t i = 0; i < n; i += block) {
        size_t m = n - i < block ? n - i : block;
        kb_rp_hoch(&s_hoch, ein + i, m, aus + 2 * i);
    }
    kb_rp_hoch(&s_hoch, NULLEN, KB_HOCH_HALB, aus + 2 * n);
}

/** Jeder Wert der Datei kommt unverändert heraus, um KB_HOCH_HALB Werte später, auf beiden Kanälen gleich. */
static int werte_bleiben(const int16_t *ein, size_t n, const uint32_t *aus)
{
    for (size_t i = 0; i < n + KB_HOCH_HALB; i++) {
        int16_t soll = i < KB_HOCH_HALB ? 0 : ein[i - KB_HOCH_HALB];
        if (links(aus[2 * i]) != soll) {
            return 0;
        }
    }
    for (size_t i = 0; i < 2 * (n + KB_HOCH_HALB); i++) {
        if ((aus[i] >> 16) != (aus[i] & 0xffffu)) {
            return 0;
        }
    }
    return 1;
}

/** Wie weit die Zwischenwerte eines Sinustons vom richtigen Wert weg sind, in dB unter dem Ton (Anfang und Ende ohne). */
static double abstand_db(double hz, double hoehe)
{
    for (size_t i = 0; i < LANG; i++) {
        s_ein[i] = (int16_t)lround(hoehe * sin(2.0 * M_PI * hz * (double)i / 24000.0));
    }
    rechne(s_ein, LANG, KB_HOCH_BLOCK, s_aus);
    pruefe(werte_bleiben(s_ein, LANG, s_aus), "Sinus: die Werte der Datei bleiben, wie sie sind");
    double fehler = 0.0;
    size_t n = 0;
    for (size_t i = 100; i < LANG - 100; i++) {
        double soll = hoehe * sin(2.0 * M_PI * hz * ((double)i - KB_HOCH_HALB + 0.5) / 24000.0);
        double d = links(s_aus[2 * i + 1]) - soll;
        fehler += d * d;
        n++;
    }
    return 10.0 * log10(fehler / (double)n / (hoehe * hoehe / 2.0));
}

int main(void)
{
    // Stille bleibt Stille, und ein gleichbleibender Wert bleibt gleich, auch ganz am Rand.
    static const int16_t FEST[] = { 0, 1, -1, 1000, -1000, INT16_MAX, INT16_MIN };
    for (size_t f = 0; f < sizeof(FEST) / sizeof(FEST[0]); f++) {
        for (size_t i = 0; i < 1000; i++) {
            s_ein[i] = FEST[f];
        }
        rechne(s_ein, 1000, KB_HOCH_BLOCK, s_aus);
        int gut = werte_bleiben(s_ein, 1000, s_aus);
        for (size_t i = 2 * KB_HOCH_HALB; i < 1000; i++) {
            gut = gut && links(s_aus[2 * i + 1]) == FEST[f];
        }
        pruefe(gut, "ein gleichbleibender Wert bleibt gleich");
    }

    // Töne: Die Zwischenwerte liegen da, wo der Ton wirklich ist. 1 bis 8 kHz sind Sprache und Musik.
    static const struct { double hz, db; } TON[] = { { 200, -60 }, { 1000, -50 }, { 3000, -50 }, { 6000, -50 }, { 8000, -45 }, { 9000, -38 } };
    for (size_t t = 0; t < sizeof(TON) / sizeof(TON[0]); t++) {
        double db = abstand_db(TON[t].hz, 20000.0);
        char text[120];
        snprintf(text, sizeof(text), "Ton mit %.0f Hz: Fehler %.1f dB, erlaubt %.0f dB", TON[t].hz, db, TON[t].db);
        pruefe(db < TON[t].db, text);
        printf("  %5.0f Hz: Fehler der Zwischenwerte %.1f dB\n", TON[t].hz, db);
    }

    // Der härteste Fall: Werte springen zwischen den Rändern. Nichts läuft über (der Speicherwächter und die Prüfung auf
    // Überlauf schlagen sonst an), und was darüber hinausgeht, wird am Rand gekappt.
    srand(20261222);
    for (int lauf = 0; lauf < 50; lauf++) {
        for (size_t i = 0; i < 4000; i++) {
            s_ein[i] = lauf % 2 ? (rand() & 1 ? INT16_MAX : INT16_MIN) : (int16_t)(rand() & 0xffff);
        }
        rechne(s_ein, 4000, KB_HOCH_BLOCK, s_aus);
        pruefe(werte_bleiben(s_ein, 4000, s_aus), "Zufall: die Werte der Datei bleiben, wie sie sind");
    }

    // Gleich, in welchen Stücken der Ton kommt: Heraus kommt immer dasselbe.
    static uint32_t ganz[2 * (5000 + KB_HOCH_HALB)];
    static uint32_t stueck[2 * (5000 + KB_HOCH_HALB)];
    for (size_t i = 0; i < 5000; i++) {
        s_ein[i] = (int16_t)((rand() & 0x7fff) - 0x4000);
    }
    rechne(s_ein, 5000, KB_HOCH_BLOCK, ganz);
    static const size_t BLOCK[] = { 1, 2, 3, 5, 7, 11, 12, 13, 31, 63 };
    for (size_t b = 0; b < sizeof(BLOCK) / sizeof(BLOCK[0]); b++) {
        rechne(s_ein, 5000, BLOCK[b], stueck);
        pruefe(memcmp(ganz, stueck, sizeof(ganz)) == 0, "in Stücken kommt dasselbe heraus wie am Stück");
    }

    // Neu anfangen vergisst, was davor lief.
    kb_rp_hoch(&s_hoch, s_ein, KB_HOCH_BLOCK, s_aus);
    rechne(s_ein, 5000, KB_HOCH_BLOCK, stueck);
    pruefe(memcmp(ganz, stueck, sizeof(ganz)) == 0, "nach kb_rp_hoch_start ist nichts von vorher zu hören");

    printf("Ton von 24 auf 48 kHz: %d Prüfungen, %d Fehler\n", s_geprueft, s_fehler);
    return s_fehler ? 1 : 0;
}
