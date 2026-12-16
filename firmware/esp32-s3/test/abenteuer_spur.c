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
// Stapel (seit 16.12.2026, für karte.test.mjs: ein Prozess statt Tausender):
//   /tmp/kb_spur <STAFFEL.KB> --stapel
// liest von der Standardeingabe je Zeile "<Folge> <Spieler> <Gute Nacht 0|1> <Stand-Datei oder -> <Eingaben oder ->"
// und schreibt je Zeile dieselbe Ausgabe wie oben, danach eine Zeile "%%ENDE <0 oder 1>".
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

static kb_abt_karte_t karte;

// Spielt einen Tag und schreibt die Spur. Rückgabe 0, bei einem Kreis 1, wenn es die Folge nicht gibt 1.
static int spiele(uint16_t folge, uint8_t spieler, int gute_nacht, const char *stand_datei, const char *eingabe)
{
    static kb_abt_stand_t stand;
    kb_abt_stand_leer(&stand);
    if (strcmp(stand_datei, "-") != 0) {
        size_t stand_len = 0;
        uint8_t *text = lies_datei(stand_datei, &stand_len);
        if (text != NULL) {
            kb_abt_stand_lies(&stand, &karte, (const char *)text, stand_len);
        }
        free(text);
    }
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
    if (!kb_abt_beginne(&lauf, &karte, folge, &vorher, spieler, gute_nacht != 0)) {
        fprintf(stderr, "Diese Folge gibt es auf der Karte nicht\n");
        return 1;
    }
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
    return lauf.fehler ? 1 : 0;
}

// Stapel: je Zeile der Standardeingabe ein Tag, danach "%%ENDE <Rückgabe>".
static int stapel(void)
{
    static char zeile[4096];
    static char stand_datei[2048];
    static char eingabe[2048];
    while (fgets(zeile, sizeof(zeile), stdin) != NULL) {
        unsigned folge = 0;
        unsigned spieler = 0;
        int gute_nacht = 0;
        if (strchr(zeile, '\n') == NULL ||
            sscanf(zeile, "%u %u %d %2047s %2047s", &folge, &spieler, &gute_nacht, stand_datei, eingabe) != 5 ||
            strlen(eingabe) >= sizeof(eingabe) - 1 || strlen(stand_datei) >= sizeof(stand_datei) - 1) {
            fprintf(stderr, "Zeile nicht lesbar: %s", zeile);
            return 2;
        }
        int rc = spiele((uint16_t)folge, (uint8_t)spieler, gute_nacht,
                        stand_datei, strcmp(eingabe, "-") == 0 ? "" : eingabe);
        printf("%%%%ENDE %d\n", rc);
    }
    return 0;
}

int main(int argc, char **argv)
{
    int als_stapel = argc == 3 && strcmp(argv[2], "--stapel") == 0;
    if (argc != 7 && !als_stapel) {
        fprintf(stderr, "Aufruf: %s <STAFFEL.KB> <Folge> <Spieler> <Gute Nacht 0|1> <Stand-Datei oder -> <Eingaben>\n"
                        "   oder: %s <STAFFEL.KB> --stapel (Zeilen von der Standardeingabe)\n", argv[0], argv[0]);
        return 2;
    }
    size_t len = 0;
    uint8_t *d = lies_datei(argv[1], &len);
    kb_abt_fehler_t fehler = kb_abt_oeffne(&karte, d, len);
    if (fehler != KB_ABT_OK) {
        fprintf(stderr, "Karte nicht lesbar (Fehler %d)\n", (int)fehler);
        free(d);
        return 1;
    }
    int rc = als_stapel ? stapel()
                        : spiele((uint16_t)atoi(argv[2]), (uint8_t)atoi(argv[3]), atoi(argv[4]), argv[5], argv[6]);
    free(d);
    return rc;
}
