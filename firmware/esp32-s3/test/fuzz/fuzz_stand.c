// Fuzzing dessen, was das Gerät von der Karte liest und selbst geschrieben haben könnte: der Stand als Text
// (STAND.TXT, auch halb geschrieben oder von Hand geändert) und der Kopf einer Tondatei.
// Die Karte dazu ist eine echte: KB_FUZZ_KARTE=<Pfad zu STAFFEL.KB> (fuzz.sh baut sie mit abenteuer/karte.mjs).
// Bauen und Laufen: fuzz.sh in diesem Ordner.
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "kb_abenteuer.h"
#include "kb_karte.h"

#define VERLANGE(bedingung) \
    do {                    \
        if (!(bedingung)) { \
            __builtin_trap(); \
        }                   \
    } while (0)

static kb_abt_karte_t s_karte;
static uint8_t *s_daten;

int LLVMFuzzerInitialize(int *argc, char ***argv)
{
    (void)argc;
    (void)argv;
    const char *pfad = getenv("KB_FUZZ_KARTE");
    FILE *f = pfad ? fopen(pfad, "rb") : NULL;
    if (f == NULL) {
        fprintf(stderr, "KB_FUZZ_KARTE=<Pfad zu STAFFEL.KB> fehlt oder lässt sich nicht lesen.\n");
        exit(2);
    }
    s_daten = malloc(KB_KARTE_STAFFEL_MAX);
    size_t len = fread(s_daten, 1, KB_KARTE_STAFFEL_MAX, f);
    fclose(f);
    if (kb_abt_oeffne(&s_karte, s_daten, len) != KB_ABT_OK) {
        fprintf(stderr, "%s ist keine Karte dieser Firmware.\n", pfad);
        exit(2);
    }
    return 0;
}

int LLVMFuzzerTestOneInput(const uint8_t *eingabe, size_t groesse)
{
    // Der Kopf einer Tondatei: nie mehr Daten ansagen, als ein Kopf ansagen kann; nur das eine Format annehmen.
    uint32_t bytes = 0xA5A5A5A5u;
    kb_ton_kopf_t kopf = kb_ton_pruefe_kopf(eingabe, groesse, &bytes);
    if (kopf == KB_TON_OK) {
        VERLANGE(groesse >= KB_TON_KOPF && bytes >= 2 && memcmp(eingabe, "RIFF", 4) == 0);
    }

    // Der Stand: eine eigene Kopie in genau passendem Speicher, ohne Null am Ende.
    char *text = malloc(groesse ? groesse : 1);
    memcpy(text, eingabe, groesse);
    static kb_abt_stand_t stand;
    kb_abt_stand_lies(&stand, &s_karte, text, groesse);
    free(text);
    // Nur Folgen, die es auf der Karte gibt, und nur Wörter, die es gibt.
    VERLANGE(s_karte.n_folgen >= 32 || (stand.gespielt >> s_karte.n_folgen) == 0);
    for (uint16_t f = 0; f < s_karte.n_folgen; f++) {
        for (uint16_t w = s_karte.n_woerter; w < KB_ABT_MAX_WOERTER; w++) {
            VERLANGE(!kb_abt_weiss(&stand.tage[f], w));
        }
    }
    // Schreiben und wieder lesen ergibt denselben Stand.
    static char aus[KB_KARTE_STAND_MAX];
    size_t n = kb_abt_stand_schreibe(&stand, &s_karte, aus, sizeof(aus));
    VERLANGE(n < sizeof(aus));
    VERLANGE(n > 0 || stand.gespielt == 0);
    static kb_abt_stand_t wieder;
    kb_abt_stand_lies(&wieder, &s_karte, aus, n);
    VERLANGE(wieder.gespielt == stand.gespielt);
    for (uint16_t f = 0; f < s_karte.n_folgen; f++) {
        if ((stand.gespielt >> f) & 1u) {
            VERLANGE(memcmp(&wieder.tage[f], &stand.tage[f], sizeof(kb_abt_wissen_t)) == 0);
        }
    }
    // Was daraus folgt, bleibt auf der Karte.
    int naechste = kb_abt_naechste_folge(&stand, &s_karte);
    VERLANGE(naechste >= -1 && naechste < (int)s_karte.n_folgen);
    int zuletzt = kb_abt_zuletzt_gespielt(&stand, &s_karte);
    VERLANGE(zuletzt >= -1 && zuletzt < (int)s_karte.n_folgen);
    for (int von = -1; von < (int)s_karte.n_folgen; von++) {
        int frueher = kb_abt_frueherer_tag(&stand, &s_karte, von);
        VERLANGE(frueher >= -1 && frueher < (int)s_karte.n_folgen);
        VERLANGE(frueher < 0 || ((stand.gespielt >> frueher) & 1u));
    }
    for (int erlaubt = 0; erlaubt < 2; erlaubt++) {
        int folge = kb_karte_naechste_folge(&stand, &s_karte, erlaubt != 0);
        VERLANGE(folge >= KB_KARTE_NUR_ENTWURF && folge < (int)s_karte.n_folgen);
    }
    for (int f = 0; f < (naechste < 0 ? (int)s_karte.n_folgen : naechste); f++) {
        VERLANGE((stand.gespielt >> f) & 1u); // kein Tag wird übersprungen
    }
    for (uint16_t f = 0; f < s_karte.n_folgen; f++) {
        kb_abt_wissen_t vorher;
        kb_abt_wissen_vor(&stand, &s_karte, f, &vorher);
        for (uint16_t w = s_karte.n_woerter; w < KB_ABT_MAX_WOERTER; w++) {
            VERLANGE(!kb_abt_weiss(&vorher, w));
        }
    }
    return 0;
}
