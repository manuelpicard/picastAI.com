// Spielt einen Tag von der Karte durch und schreibt auf, was das Gerät täte. Für den Vergleich mit
// abenteuer/folge.mjs (abenteuer/karte.test.mjs) und zum Ausprobieren am Rechner.
//   cc -std=c11 -I main -o /tmp/kb_spur test/abenteuer_spur.c main/kb_abenteuer.c
//   /tmp/kb_spur <STAFFEL.KB> <Folge ab 0> <Spieler 1-3> <Gute Nacht 0|1> <Stand-Datei oder -> <Eingaben>
// Eingaben: je Zeichen eine Eingabe, sobald das Gerät wartet. 1 = Schwert, 2 = Schild, 3 = Laterne,
// 0 = niemand drückt, 4 = Erzähltaste kurz („Noch einmal“), 5 = Erzähltaste lang („Was Kunibert dabeihat“).
// Sind die Eingaben aus, drückt niemand mehr. Bei einem Takt (Im Takt drücken) wird an jedem Stück, das zählt,
// ein Zeichen gelesen: t = jetzt drücken, alles andere = nicht drücken. Solche Stücke tragen hinten "~1" (zu früh)
// oder "~2" (im Takt).
// Erste Zeile (seit Format 6): "A <Titel-Stück dieser Folge> R <Rückblick-Stücke des zuletzt gespielten Tages>"
// (ohne Rückblick: "R -"). Danach je Zeile: "T <Stück>", "K <Klang>", "W <Tasten> <vorgemerkt>", am Schluss "E", "H <Wörter von heute>"
// und der neue Stand als Text.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "kb_abenteuer.h"

static uint8_t *lies_datei(const char *name, size_t *len)
{
    FILE *f = fopen(name, "rb");
    if (f == NULL) {
        return NULL;
    }
    size_t platz = 1u << 20;
    uint8_t *d = malloc(platz);
    *len = d == NULL ? 0 : fread(d, 1, platz, f);
    fclose(f);
    return d;
}

int main(int argc, char **argv)
{
    if (argc != 7) {
        fprintf(stderr, "Aufruf: %s <STAFFEL.KB> <Folge> <Spieler> <Gute Nacht 0|1> <Stand-Datei oder -> <Eingaben>\n", argv[0]);
        return 2;
    }
    size_t len = 0;
    uint8_t *d = lies_datei(argv[1], &len);
    static kb_abt_karte_t karte;
    kb_abt_fehler_t fehler = kb_abt_oeffne(&karte, d, len);
    if (fehler != KB_ABT_OK) {
        fprintf(stderr, "Karte nicht lesbar (Fehler %d)\n", (int)fehler);
        free(d);
        return 1;
    }
    static kb_abt_stand_t stand;
    kb_abt_stand_leer(&stand);
    if (strcmp(argv[5], "-") != 0) {
        size_t stand_len = 0;
        uint8_t *text = lies_datei(argv[5], &stand_len);
        if (text != NULL) {
            kb_abt_stand_lies(&stand, &karte, (const char *)text, stand_len);
        }
        free(text);
    }
    uint16_t folge = (uint16_t)atoi(argv[2]);
    printf("A %u R", (unsigned)kb_abt_titel(&karte, folge));
    int zuletzt = kb_abt_zuletzt_gespielt(&stand, &karte);
    uint16_t rueck[KB_ABT_MAX_RUECKBLICK];
    uint8_t n_rueck = zuletzt < 0 ? 0 : kb_abt_rueckblick(&karte, (uint16_t)zuletzt, rueck);
    if (n_rueck == 0) {
        printf(" -");
    }
    for (uint8_t i = 0; i < n_rueck; i++) {
        printf(" %u", (unsigned)rueck[i]);
    }
    printf("\n");
    kb_abt_wissen_t vorher;
    kb_abt_wissen_vor(&stand, folge, &vorher);
    static kb_abt_lauf_t lauf;
    if (!kb_abt_beginne(&lauf, &karte, folge, &vorher, (uint8_t)atoi(argv[3]), atoi(argv[4]) != 0)) {
        fprintf(stderr, "Diese Folge gibt es auf der Karte nicht\n");
        free(d);
        return 1;
    }
    const char *eingabe = argv[6];
    for (;;) {
        kb_abt_schritt_t s = kb_abt_naechstes(&lauf);
        if (s.art == KB_ABT_TON || s.art == KB_ABT_KLANG) {
            if (s.takt == 0) {
                printf("%c %u\n", s.art == KB_ABT_TON ? 'T' : 'K', (unsigned)s.nummer);
            } else {
                printf("%c %u ~%u\n", s.art == KB_ABT_TON ? 'T' : 'K', (unsigned)s.nummer, (unsigned)s.takt);
                char c = *eingabe != '\0' ? *eingabe++ : '0';
                if (c == 't') {
                    kb_abt_taste(&lauf, 0);
                }
            }
        } else if (s.art == KB_ABT_WARTE) {
            printf("W %u %d\n", (unsigned)s.tasten, (int)s.vorgemerkt);
            char c = *eingabe != '\0' ? *eingabe++ : '0';
            if (c >= '1' && c <= '3') {
                kb_abt_taste(&lauf, (uint8_t)(c - '1'));
            } else if (c == '4') {
                kb_abt_nochmal(&lauf);
            } else if (c == '5') {
                kb_abt_dabei(&lauf);
            } else {
                kb_abt_niemand(&lauf);
            }
        } else {
            break;
        }
    }
    printf("E%s\nH", lauf.fehler ? " Kreis" : "");
    for (uint16_t w = 0; w < karte.n_woerter; w++) {
        if (kb_abt_weiss(&lauf.heute, w)) {
            printf(" %s", kb_abt_wort(&karte, w));
        }
    }
    printf("\n");
    kb_abt_tag_beenden(&stand, &lauf);
    static char text[8192];
    kb_abt_stand_schreibe(&stand, &karte, text, sizeof(text));
    fputs(text, stdout);
    free(d);
    return lauf.fehler ? 1 : 0;
}
