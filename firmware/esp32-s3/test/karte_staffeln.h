#pragma once

// Eine kleine Karte mit mehreren Staffeln (Format 11 und 12), im Test Byte für Byte von Hand gebaut (ohne abenteuer/karte.mjs).
// Für test_abenteuer.c. Den Vergleich mit folge.mjs macht abenteuer/karte.test.mjs mit gepackten Karten.
//
// Jeder Tag ist gleich gebaut: ein Satz, eine Wahl, ein Schlusssatz. Schwert und Schild merken je ein Wort oder keins
// (MS_TAGE), Laterne und Abwarten merken nichts. Die drei Staffeln in MS_STAFFELN:
//   Staffel 1, Tag 1 bis 3   Den Sieg gibt es an Tag 2 und Tag 3. Ein Ding: das Seil. Kommt Tag 3 wieder, behält er "mut".
//   Staffel 2, Tag 4 und 5   Kunibert kann "pferd" und "mut" mitbringen. Den Sieg gibt es an Tag 5. Zwei Dinge. Kommt Tag 5
//                            wieder, verfällt das "seil" von dort: Die Karte nennt es nicht.
//   Staffel 3, Tag 6         Er kann "pferd" mitbringen. Sie ist noch nicht ganz da: kein letzter Versuch, keine Dinge.

#include <stdint.h>
#include <stdio.h>
#include <string.h>

#include "kb_abenteuer.h"
#include "karte_format5.h"

enum { MS_PFERD = 0, MS_MUT, MS_SIEG, MS_SEIL, MS_WOERTER };

enum {
    MS_MORGEN = 0,
    MS_FRAGE,
    MS_ANSAGE,
    MS_ABEND,
    MS_DING_SEIL_1,  /**< das Seil in Staffel 1 */
    MS_DING_SEIL_2,  /**< das Seil in Staffel 2: dasselbe Wort, ein anderer Satz */
    MS_DING_PFERD_2,
    MS_FEST,         /**< ab hier die 14 festen Sätze */
    MS_DABEI = MS_FEST + 4,
    MS_ZWEITER = MS_FEST + 11,
    MS_STUECKE = MS_FEST + 14
};

/** Welches Wort Schwert und Schild an einem Tag merken (KB_ABT_KEIN: keins). */
typedef struct {
    uint16_t schwert;
    uint16_t schild;
} ms_tag_t;

static const ms_tag_t MS_TAGE[] = {
    { MS_PFERD, MS_MUT }, { MS_SIEG, MS_SEIL }, { MS_SIEG, MS_MUT }, // Staffel 1
    { MS_SEIL, MS_MUT },  { MS_SIEG, MS_SEIL },                      // Staffel 2
    { MS_MUT, MS_SEIL },                                             // Staffel 3
};
#define MS_N_TAGE (sizeof(MS_TAGE) / sizeof(MS_TAGE[0]))

typedef struct {
    uint16_t tage;
    uint16_t sieg;    /**< Wort des Siegs oder KB_ABT_KEIN */
    uint16_t n_mit;   /**< so viele Wörter aus der Staffel davor */
    uint16_t mit[2];
    uint16_t n_behalten; /**< so viele Wörter behält er, wenn der letzte Tag wiederkommt (Format 12) */
    uint16_t behalten[2];
    uint16_t n_dinge; /**< Dinge: Wort und Tonstück */
    uint16_t dinge[KB_ABT_MAX_DABEI + 1][2];
} ms_staffel_t;

static const ms_staffel_t MS_STAFFELN[] = {
    { 3, MS_SIEG, 0, { 0, 0 }, 1, { MS_MUT, 0 }, 1, { { MS_SEIL, MS_DING_SEIL_1 } } },
    { 2, MS_SIEG, 2, { MS_PFERD, MS_MUT }, 0, { 0, 0 }, 2, { { MS_SEIL, MS_DING_SEIL_2 }, { MS_PFERD, MS_DING_PFERD_2 } } },
    { 1, KB_ABT_KEIN, 1, { MS_PFERD, 0 }, 0, { 0, 0 }, 0, { { 0, 0 } } },
};

typedef struct {
    f5_karte_t k;
    size_t anzahl;                     /**< Ort der Zahl der Staffeln (2 Byte) */
    size_t staffel[KB_ABT_MAX_FOLGEN]; /**< Ort des Eintrags jeder Staffel: Tage, Sieg, Zahl der Wörter (je 2 Byte), … */
} ms_karte_t;

/** Ein Weg der Wahl: Ansage, Ziel und das Wort, das er merkt (KB_ABT_KEIN: keins). */
static void ms_weg(f5_karte_t *k, uint16_t sagt, uint16_t ziel, uint16_t wort)
{
    f5_16(k, sagt);
    f5_16(k, ziel);
    f5_8(k, wort == KB_ABT_KEIN ? 0 : 1);
    if (wort != KB_ABT_KEIN) {
        f5_16(k, wort);
    }
}

/** Schreibt v (4 Byte) an einen Ort, der vorher frei blieb. */
static void ms_ort(f5_karte_t *k, size_t feld, size_t v)
{
    size_t len = k->len;
    k->len = feld;
    f5_32(k, (uint32_t)v);
    k->len = len;
}

/** Baut die Karte mit diesen Staffeln. Tag i merkt, was in MS_TAGE steht (nach dem letzten Eintrag von vorn). */
static void ms_baue(ms_karte_t *m, const ms_staffel_t *staffeln, unsigned n_staffeln)
{
    static const char *const woerter[MS_WOERTER] = { "pferd", "mut", "sieg", "seil" };
    f5_karte_t *k = &m->k;
    memset(m, 0, sizeof(*m));
    unsigned n_tage = 0;
    for (unsigned i = 0; i < n_staffeln; i++) {
        n_tage += staffeln[i].tage;
    }
    memcpy(k->d, "KBA1", 4);
    k->len = 4;
    f5_16(k, KB_ABT_FORMAT);
    f5_16(k, n_tage);
    f5_16(k, MS_WOERTER);
    f5_16(k, MS_STUECKE);
    f5_16(k, 0); // Klänge
    f5_16(k, 14);
    for (unsigned i = 0; i < 14; i++) {
        f5_16(k, MS_FEST + i);
    }
    size_t orte = k->len;
    k->len += 4u * n_tage;
    for (unsigned w = 0; w < MS_WOERTER; w++) {
        memcpy(k->d + k->len, woerter[w], strlen(woerter[w]));
        k->len += KB_ABT_WORT_LAENGE;
    }
    m->anzahl = k->len;
    f5_16(k, n_staffeln);
    for (unsigned i = 0; i < n_staffeln; i++) {
        const ms_staffel_t *st = &staffeln[i];
        m->staffel[i] = k->len;
        f5_16(k, st->tage);
        f5_16(k, st->sieg);
        f5_16(k, st->n_mit);
        for (unsigned w = 0; w < st->n_mit; w++) {
            f5_16(k, st->mit[w]);
        }
        f5_16(k, st->n_behalten);
        for (unsigned w = 0; w < st->n_behalten; w++) {
            f5_16(k, st->behalten[w]);
        }
        f5_16(k, st->n_dinge);
        for (unsigned d = 0; d < st->n_dinge; d++) {
            f5_8(k, 3);
            f5_8(k, F5_BED_WORT);
            f5_16(k, st->dinge[d][0]);
            f5_16(k, st->dinge[d][1]);
        }
    }
    for (unsigned t = 0; t < n_tage; t++) {
        const ms_tag_t *tag = &MS_TAGE[t % MS_N_TAGE];
        ms_ort(k, orte + 4u * t, k->len);
        snprintf((char *)k->d + k->len, KB_ABT_ID_LAENGE, "%03u-tag", t + 1u);
        k->len += KB_ABT_ID_LAENGE;
        f5_16(k, 2);           // Knoten
        f5_16(k, 0);           // Start
        f5_8(k, 1);            // freigegeben
        f5_8(k, 0);            // kein Rückblick
        f5_16(k, KB_ABT_KEIN); // kein Titel
        size_t knoten = k->len;
        k->len += 2u * 4u;
        // Knoten 0, Wahl: ein Absatz, die Frage, drei Tasten, Abwarten; alle Wege führen zu Knoten 1.
        ms_ort(k, knoten, k->len);
        f5_8(k, 1);
        f5_8(k, 1);
        f5_8(k, 0);
        f5_8(k, KB_ABT_TASTEN);
        f5_absatz(k, NULL, 0, KB_ABT_KEIN, MS_MORGEN);
        f5_16(k, MS_FRAGE);
        f5_8(k, KB_ABT_LATERNE); // ohne_wahl
        f5_8(k, 0x07);
        ms_weg(k, MS_ANSAGE, 1, tag->schwert);
        ms_weg(k, MS_ANSAGE, 1, tag->schild);
        ms_weg(k, MS_ANSAGE, 1, KB_ABT_KEIN);
        ms_weg(k, KB_ABT_KEIN, 1, KB_ABT_KEIN);
        // Knoten 1, Ende: der Schlusssatz.
        ms_ort(k, knoten + 4u, k->len);
        f5_8(k, 3);
        f5_8(k, 1);
        f5_8(k, 0);
        f5_8(k, 0);
        f5_absatz(k, NULL, 0, KB_ABT_KEIN, MS_ABEND);
    }
}
