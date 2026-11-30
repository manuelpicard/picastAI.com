// Rechner-Test für kb_abenteuer.c mit einer echten Karte (gebaut von abenteuer/karte.mjs):
//   node abenteuer/karte.mjs --mit-entwuerfen --nur-daten --ziel /tmp/karte
//   cc -std=c11 -Wall -Wextra -Werror -pedantic -fsanitize=address,undefined -I main -o /tmp/kb_abt test/test_abenteuer.c main/kb_abenteuer.c
//   /tmp/kb_abt /tmp/karte/KUNIBERT/STAFFEL.KB
// Prüft vor allem, dass eine beschädigte Karte nie zu einem Lesen außerhalb der Datei führt: Jede Kürzung und
// jedes verfälschte Byte wird entweder abgelehnt, oder die Karte lässt sich danach gefahrlos durchspielen.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "kb_abenteuer.h"

static int fails;
#define CHECK(cond)                                                    \
    do {                                                               \
        if (!(cond)) {                                                 \
            printf("FAIL %s:%d: %s\n", __FILE__, __LINE__, #cond);     \
            fails++;                                                   \
        }                                                              \
    } while (0)

/** Spielt jede Folge einmal ganz durch; "muster" bestimmt, was an den Wahlen gedrückt wird. Rückgabe: Schritte. */
static unsigned spiele_alles(const kb_abt_karte_t *k, unsigned muster)
{
    static kb_abt_lauf_t lauf;
    static kb_abt_stand_t stand;
    unsigned schritte = 0;
    kb_abt_stand_leer(&stand);
    for (uint16_t f = 0; f < k->n_folgen; f++) {
        kb_abt_wissen_t vorher;
        kb_abt_wissen_vor(&stand, f, &vorher);
        if (!kb_abt_beginne(&lauf, k, f, &vorher, (uint8_t)(1 + muster % 3), muster % 7 == 6)) {
            return 0;
        }
        unsigned gewartet = 0;
        for (unsigned i = 0; i < 20000; i++) {
            kb_abt_schritt_t s = kb_abt_naechstes(&lauf);
            schritte++;
            if (s.art == KB_ABT_ENDE) {
                break;
            }
            if (s.art == KB_ABT_TON && s.nummer >= k->n_stuecke) {
                return 0;
            }
            if (s.art == KB_ABT_KLANG && s.nummer >= k->n_klaenge) {
                return 0;
            }
            if (s.art == KB_ABT_WARTE) {
                // Zweimal dasselbe: zweimal dieselbe Taste entscheidet, zweimal niemand lässt Kunibert entscheiden.
                // Dazwischen auch „Noch einmal“ und „Was Kunibert dabeihat“: Sie führen nirgends hin, nur zurück zur Wahl.
                unsigned wahl = (muster + gewartet++ / 2) % 6;
                if (wahl < KB_ABT_TASTEN) {
                    kb_abt_taste(&lauf, (uint8_t)wahl);
                } else if (wahl == 4) {
                    CHECK(kb_abt_nochmal(&lauf));
                } else if (wahl == 5) {
                    CHECK(kb_abt_dabei(&lauf));
                } else {
                    kb_abt_niemand(&lauf);
                }
            }
        }
        if (kb_abt_naechstes(&lauf).art != KB_ABT_ENDE) {
            return 0; // ein Tag, der nicht endet
        }
        kb_abt_tag_beenden(&stand, &lauf);
    }
    return schritte;
}

int main(int argc, char **argv)
{
    if (argc != 2) {
        fprintf(stderr, "Aufruf: %s <STAFFEL.KB>\n", argv[0]);
        return 2;
    }
    FILE *f = fopen(argv[1], "rb");
    if (f == NULL) {
        fprintf(stderr, "Karte fehlt: %s\n", argv[1]);
        return 2;
    }
    static uint8_t gut[1u << 20];
    size_t len = fread(gut, 1, sizeof(gut), f);
    fclose(f);

    static kb_abt_karte_t karte;
    CHECK(kb_abt_oeffne(&karte, gut, len) == KB_ABT_OK);
    CHECK(karte.n_folgen >= 1 && karte.n_stuecke > 0);
    CHECK(strlen(kb_abt_folge_id(&karte, 0)) > 4);
    CHECK(kb_abt_folge_id(&karte, karte.n_folgen)[0] == '\0');
    CHECK(kb_abt_wort(&karte, karte.n_woerter)[0] == '\0');
    for (unsigned muster = 0; muster < 28; muster++) {
        CHECK(spiele_alles(&karte, muster) > 0);
    }

    // Keine Karte, falsches Format
    CHECK(kb_abt_oeffne(&karte, NULL, 0) == KB_ABT_KEINE_KARTE);
    CHECK(kb_abt_oeffne(&karte, (const uint8_t *)"KBA", 3) == KB_ABT_KEINE_KARTE);
    static kb_abt_lauf_t leer;
    CHECK(!kb_abt_beginne(&leer, &karte, 0, NULL, 1, false)); // abgelehnte Karte: kein Lauf
    CHECK(kb_abt_naechstes(&leer).art == KB_ABT_ENDE);
    CHECK(kb_abt_taste(&leer, 0) == KB_ABT_NICHTS);
    kb_abt_niemand(&leer);

    // Jede Kürzung: eine eigene Kopie in genau passendem Speicher, damit der Speicherwächter jedes Überlesen sieht.
    unsigned abgelehnt = 0;
    unsigned angenommen = 0;
    for (size_t kurz = 0; kurz < len; kurz += kurz < 600 ? 1 : 37) {
        uint8_t *kopie = malloc(kurz + 1);
        memcpy(kopie, gut, kurz);
        kb_abt_karte_t k;
        if (kb_abt_oeffne(&k, kopie, kurz) == KB_ABT_OK) {
            angenommen++;
            CHECK(spiele_alles(&k, (unsigned)kurz) > 0);
        } else {
            abgelehnt++;
        }
        free(kopie);
    }
    CHECK(angenommen == 0); // eine gekürzte Karte ist nie in Ordnung

    // Jedes Byte einmal verfälscht (bei großen Karten in Schritten): ablehnen oder gefahrlos spielen.
    uint8_t *kopie = malloc(len);
    size_t schritt = len > 6000 ? len / 6000 : 1;
    for (size_t i = 0; i < len; i += schritt) {
        for (unsigned art = 0; art < 3; art++) {
            memcpy(kopie, gut, len);
            kopie[i] = art == 0 ? (uint8_t)(kopie[i] ^ 0xFF) : art == 1 ? (uint8_t)(kopie[i] + 1) : 0;
            kb_abt_karte_t k;
            if (kb_abt_oeffne(&k, kopie, len) == KB_ABT_OK) {
                angenommen++;
                // Verfälschte Ziele können einen Kreis ergeben: Dann endet der Lauf mit "fehler" statt nie.
                spiele_alles(&k, (unsigned)i);
            } else {
                abgelehnt++;
            }
        }
    }
    free(kopie);
    CHECK(abgelehnt > 0);

    // Stand: schreiben, lesen, zu kleiner Puffer, Unsinn
    CHECK(kb_abt_oeffne(&karte, gut, len) == KB_ABT_OK);
    static kb_abt_stand_t stand, gelesen;
    static kb_abt_lauf_t lauf;
    kb_abt_stand_leer(&stand);
    CHECK(kb_abt_naechste_folge(&stand, &karte) == 0);
    CHECK(kb_abt_beginne(&lauf, &karte, 0, NULL, 1, true));
    while (kb_abt_naechstes(&lauf).art != KB_ABT_ENDE) {
    }
    kb_abt_tag_beenden(&stand, &lauf);
    CHECK(kb_abt_naechste_folge(&stand, &karte) == (karte.n_folgen > 1 ? 1 : -1));
    static char text[4096];
    size_t n = kb_abt_stand_schreibe(&stand, &karte, text, sizeof(text));
    CHECK(n > 0 && text[n] == '\0' && text[n - 1] == '\n');
    kb_abt_stand_lies(&gelesen, &karte, text, n);
    CHECK(memcmp(&stand, &gelesen, sizeof(stand)) == 0);
    char klein[8] = "xxxxxxx";
    CHECK(kb_abt_stand_schreibe(&stand, &karte, klein, sizeof(klein)) == 0 && klein[0] == '\0');
    CHECK(kb_abt_stand_schreibe(&stand, &karte, klein, 0) == 0);
    const char *unsinn = "\n::\nkeine-folge: mut\n001\n: \n\xff\xfe: x y\n";
    kb_abt_stand_lies(&gelesen, &karte, unsinn, strlen(unsinn));
    CHECK(gelesen.gespielt == 0);
    // Tag 1 noch einmal erleben: Spätere Tage verfallen.
    stand.gespielt |= 2u;
    kb_abt_tag_beenden(&stand, &lauf);
    CHECK(stand.gespielt == 1u);

    if (fails == 0) {
        printf("kb_abenteuer: in Ordnung (%u beschädigte Karten abgelehnt, %u angenommen und gefahrlos gespielt)\n", abgelehnt, angenommen);
    }
    return fails == 0 ? 0 : 1;
}
