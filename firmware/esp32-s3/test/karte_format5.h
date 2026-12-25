#pragma once

// Eine kleine Karte im Format 5 (seit 07.12.2026 auf Format 6 gehoben: zwei feste Sätze mehr, Folgen-Kopf mit Titel und Rückblick), im Test Byte für Byte von Hand gebaut (ohne abenteuer/karte.mjs): eine Wahl mit
// eigener Nachfrage und Absätze, die am Gute-Nacht-Modus hängen. Für test_abenteuer.c und test_karte.c.
// So prüfen die C-Tests das Format selbst, nicht nur, was karte.mjs daraus macht. Den Vergleich mit folge.mjs
// macht abenteuer/karte.test.mjs mit einer gepackten Karte.
//
// Die Folge (ein Tag, ein Wort "geduckt", ein Klang, 17 Tonstücke):
//   Knoten 0, Wahl:   Anfang · nur bei Gute Nacht (mit Klang 0) · nicht bei Gute Nacht · Gute Nacht und "geduckt" ·
//                     nur mit "geduckt". Frage, Tasten Schwert und Schild (Schild merkt "geduckt"; ohne_wahl: Schild),
//                     Nachfrage, Abwarten führt zu Knoten 2. Beide Tasten führen zu Knoten 1.
//   Knoten 1, Weiche: „spät“; mit "geduckt" und ohne zu Knoten 3 (zwei Wege, damit es eine Weiche ist).
//   Knoten 2, weiter: „gewartet“, dann Knoten 1.
//   Knoten 3, Ende:   nur bei Gute Nacht · Abend.
//   „Was Kunibert dabeihat“: ein Ding, wenn er "geduckt" weiß.

#include <stdint.h>
#include <string.h>

#include "kb_abenteuer.h"

enum {
    F5_ANFANG = 0,
    F5_NUR_NACHT,
    F5_NICHT_NACHT,
    F5_NACHT_UND_WORT,
    F5_MIT_WORT,
    F5_FRAGE,
    F5_ANSAGE,
    F5_NACHFRAGE,
    F5_GEWARTET,
    F5_SPAET,
    F5_ABEND,
    F5_DING,
    F5_WER_SCHWERT,
    F5_WER_SCHILD,
    F5_WER_LATERNE,
    F5_KUNIBERT, /**< der feste Satz, wenn Kunibert selbst entscheidet */
    F5_DABEI,
    F5_KI_TAG_1,     /**< seit Format 6: KI-Hinweis am Anfang des ersten Tages (diese Folge ist Folge 0) */
    F5_KI_JEDER_TAG, /**< seit Format 6: KI-Hinweis an jedem anderen Tag */
    F5_BUCH_ROT,     /**< seit Format 7: „Das rote Buch.“ */
    F5_BUCH_BLAU,    /**< seit Format 7: „Das blaue Buch.“ */
    F5_BUCH_GELB,    /**< seit Format 7: „Das gelbe Buch.“ */
    F5_MENUE,        /**< seit Format 7: der Satz des kleinen Menüs */
    F5_ZWEITER,      /**< seit Format 8: „Drück noch einmal, dann tut er es.“ */
    F5_MENUE_HINWEIS, /**< seit Format 8: der Hinweis auf das Menü am Ende von Tag 1 und 2 */
    F5_KEIN_NEUER_TAG, /**< seit Format 9: „In diesem Buch ist kein neuer Tag da. …“ */
    F5_STUECKE
};

/** Codes einer Bedingung auf der Karte (wie BED in abenteuer/karte.mjs). */
enum { F5_BED_WORT = 1, F5_BED_NICHT = 2, F5_BED_ALLE = 3, F5_BED_GUTE_NACHT = 6 };

typedef struct {
    uint8_t d[8192]; /**< reicht auch für 32 Tage in karte_staffeln.h */
    size_t len;
    size_t nachfrage;  /**< Ort der Nachfrage (2 Byte): die „Ansage“ im Eintrag für „niemand drückt“ */
    size_t nacht_bed;  /**< Ort der Bedingung „nur bei Gute Nacht“ (1 Byte) im ersten Knoten */
    size_t wort_bed;   /**< Ort der Bedingung „nur mit geduckt“ (3 Byte) eines Absatzes */
    size_t weiche_bed; /**< Ort der Bedingung (3 Byte) der Weiche */
    size_t staffel;    /**< Ort des Eintrags der Staffel (Tage, Wort des Siegs, Zahl der mitgebrachten Wörter: je 2 Byte) */
    size_t dabei_bed;  /**< Ort der Bedingung (3 Byte) des Dings für „Was Kunibert dabeihat“ */
} f5_karte_t;

static void f5_8(f5_karte_t *k, unsigned v)
{
    k->d[k->len++] = (uint8_t)v;
}

static void f5_16(f5_karte_t *k, unsigned v)
{
    f5_8(k, v & 0xFFu);
    f5_8(k, (v >> 8) & 0xFFu);
}

static void f5_32(f5_karte_t *k, uint32_t v)
{
    f5_16(k, v & 0xFFFFu);
    f5_16(k, v >> 16);
}

/** Ein Absatz: Bedingung mit Länge davor, Klang, ein Tonstück. Rückgabe: Ort der Bedingung. */
static size_t f5_absatz(f5_karte_t *k, const uint8_t *bed, unsigned bed_len, unsigned klang, unsigned stueck)
{
    f5_8(k, bed_len);
    size_t ort = k->len;
    for (unsigned i = 0; i < bed_len; i++) {
        f5_8(k, bed[i]);
    }
    f5_16(k, klang);
    f5_8(k, 1);
    f5_16(k, stueck);
    return ort;
}

static void f5_baue(f5_karte_t *k)
{
    static const uint8_t wort[] = { F5_BED_WORT, 0, 0 };
    static const uint8_t nacht[] = { F5_BED_GUTE_NACHT };
    static const uint8_t nicht_nacht[] = { F5_BED_NICHT, F5_BED_GUTE_NACHT };
    static const uint8_t nacht_und_wort[] = { F5_BED_ALLE, 2, F5_BED_GUTE_NACHT, F5_BED_WORT, 0, 0 };
    memset(k, 0, sizeof(*k));
    // Kopf
    memcpy(k->d, "KBA1", 4);
    k->len = 4;
    f5_16(k, KB_ABT_FORMAT);
    f5_16(k, 1);          // Folgen
    f5_16(k, 1);          // Wörter
    f5_16(k, F5_STUECKE); // Tonstücke
    f5_16(k, 1);          // Klänge
    f5_16(k, 14);         // feste Sätze (seit Format 6 mit den KI-Hinweisen, seit 7 mit Büchern und Menü, seit 8 mit zwei
                          // Hilfen, seit 9 mit „kein neuer Tag“)
    f5_16(k, F5_WER_SCHWERT);
    f5_16(k, F5_WER_SCHILD);
    f5_16(k, F5_WER_LATERNE);
    f5_16(k, F5_KUNIBERT);
    f5_16(k, F5_DABEI);
    f5_16(k, F5_KI_TAG_1);
    f5_16(k, F5_KI_JEDER_TAG);
    f5_16(k, F5_BUCH_ROT);
    f5_16(k, F5_BUCH_BLAU);
    f5_16(k, F5_BUCH_GELB);
    f5_16(k, F5_MENUE);
    f5_16(k, F5_ZWEITER);
    f5_16(k, F5_MENUE_HINWEIS);
    f5_16(k, F5_KEIN_NEUER_TAG);
    size_t folge_ort_feld = k->len;
    f5_32(k, 0);
    memcpy(k->d + k->len, "geduckt", 7);
    k->len += KB_ABT_WORT_LAENGE;
    // Seit Format 11 die Tabelle der Staffeln: eine Staffel mit einem Tag, ohne letzten Versuch und ohne Mitgebrachtes
    f5_16(k, 1);
    k->staffel = k->len;
    f5_16(k, 1);
    f5_16(k, KB_ABT_KEIN);
    f5_16(k, 0);
    f5_16(k, 0); // seit Format 12: Er behält nichts
    // Was Kunibert in dieser Staffel dabeihat: ein Ding
    f5_16(k, 1);
    f5_8(k, sizeof(wort));
    k->dabei_bed = k->len;
    for (unsigned i = 0; i < sizeof(wort); i++) {
        f5_8(k, wort[i]);
    }
    f5_16(k, F5_DING);
    // Die Folge: Kennung, vier Knoten, Start 0, Entwurf
    size_t folge = k->len;
    k->d[folge_ort_feld] = (uint8_t)folge;
    memcpy(k->d + k->len, "001-format-fuenf", 16);
    k->len += KB_ABT_ID_LAENGE;
    f5_16(k, 4);
    f5_16(k, 0);
    f5_8(k, 0);           // Entwurf
    f5_8(k, 0);           // kein Rückblick (Format 6)
    f5_16(k, KB_ABT_KEIN); // kein Titel (Format 6)
    size_t tabelle = k->len;
    k->len += 4u * 4u;
#define F5_KNOTEN(nr)                                             \
    do {                                                          \
        k->d[tabelle + 4u * (nr)] = (uint8_t)(k->len & 0xFFu);    \
        k->d[tabelle + 4u * (nr) + 1u] = (uint8_t)(k->len >> 8);  \
    } while (0)

    // Knoten 0: Wahl
    F5_KNOTEN(0);
    f5_8(k, 1); // Art: Wahl
    f5_8(k, 5); // Absätze
    f5_8(k, 0); // merkt nichts
    f5_8(k, 3); // Wege
    f5_absatz(k, NULL, 0, KB_ABT_KEIN, F5_ANFANG);
    k->nacht_bed = f5_absatz(k, nacht, sizeof(nacht), 0, F5_NUR_NACHT);
    f5_absatz(k, nicht_nacht, sizeof(nicht_nacht), KB_ABT_KEIN, F5_NICHT_NACHT);
    f5_absatz(k, nacht_und_wort, sizeof(nacht_und_wort), KB_ABT_KEIN, F5_NACHT_UND_WORT);
    k->wort_bed = f5_absatz(k, wort, sizeof(wort), KB_ABT_KEIN, F5_MIT_WORT);
    f5_16(k, F5_FRAGE);
    f5_8(k, KB_ABT_SCHILD); // ohne_wahl
    f5_8(k, 0x03);          // Maske: Schwert und Schild
    f5_16(k, F5_ANSAGE);    // Schwert
    f5_16(k, 1);
    f5_8(k, 0);
    f5_16(k, F5_ANSAGE); // Schild, merkt "geduckt"
    f5_16(k, 1);
    f5_8(k, 1);
    f5_16(k, 0);
    f5_16(k, KB_ABT_KEIN); // Laterne gibt es hier nicht
    f5_16(k, KB_ABT_KEIN);
    f5_8(k, 0);
    k->nachfrage = k->len; // niemand drückt: erst die Nachfrage, dann Abwarten zu Knoten 2
    f5_16(k, F5_NACHFRAGE);
    f5_16(k, 2);
    f5_8(k, 0);

    // Knoten 1: Weiche
    F5_KNOTEN(1);
    f5_8(k, 2);
    f5_8(k, 1);
    f5_8(k, 0);
    f5_8(k, 2);
    f5_absatz(k, NULL, 0, KB_ABT_KEIN, F5_SPAET);
    f5_8(k, sizeof(wort));
    k->weiche_bed = k->len;
    for (unsigned i = 0; i < sizeof(wort); i++) {
        f5_8(k, wort[i]);
    }
    f5_16(k, 3);
    f5_8(k, 0); // der letzte Weg hat keine Bedingung
    f5_16(k, 3);

    // Knoten 2: weiter
    F5_KNOTEN(2);
    f5_8(k, 0);
    f5_8(k, 1);
    f5_8(k, 0);
    f5_8(k, 1);
    f5_absatz(k, NULL, 0, KB_ABT_KEIN, F5_GEWARTET);
    f5_16(k, 1);

    // Knoten 3: Ende
    F5_KNOTEN(3);
    f5_8(k, 3);
    f5_8(k, 2);
    f5_8(k, 0);
    f5_8(k, 0);
    f5_absatz(k, nacht, sizeof(nacht), KB_ABT_KEIN, F5_NUR_NACHT);
    f5_absatz(k, NULL, 0, KB_ABT_KEIN, F5_ABEND);
#undef F5_KNOTEN
}
