// Spielt einen Tag von der Karte durch und schreibt auf, was das Gerät täte. Für den Vergleich mit
// abenteuer/folge.mjs (abenteuer/karte.test.mjs) und zum Ausprobieren am Rechner.
//   cc -std=c11 -I main -o /tmp/kb_spur test/abenteuer_spur.c main/kb_abenteuer.c
//   /tmp/kb_spur <STAFFEL.KB> <Folge ab 0> <Spieler 1-3> <Gute Nacht 0|1> <Stand-Datei oder -> <Eingaben>
// Eingaben: je Zeichen eine Eingabe, sobald das Gerät wartet. 1 = Schwert, 2 = Schild, 3 = Laterne,
// 0 = niemand drückt, 4 = Erzähltaste kurz („Noch einmal“), 5 = Erzähltaste lang („Was Kunibert dabeihat“).
// Sind die Eingaben aus, drückt niemand mehr. Bei einem Takt (Im Takt drücken) wird an jedem Stück, das zählt,
// ein Zeichen gelesen: t = jetzt drücken, alles andere = nicht drücken. Solche Stücke tragen hinten "~1" (zu früh)
// oder "~2" (im Takt).
// Viele Läufe in einem Programmstart (seit 16.12.2026; sonst braucht der Vergleich in karte.test.mjs bei vielen Wegen
// zu lange):
//   /tmp/kb_spur <STAFFEL.KB> --viele
// liest Aufträge von der Standardeingabe. Je Auftrag eine Kopfzeile "<Folge> <Spieler> <Gute Nacht> <Länge Eingaben>
// <Länge Stand>", danach genau so viele Bytes Eingaben und Stand-Text (ohne Trennzeichen). Nach jeder Spur folgt die
// Zeile "##ENDE <0|1>" (1 = Fehler wie beim Rückgabewert eines einzelnen Laufs).
// Erste Zeile (seit Format 6): "A <Titel-Stück dieser Folge> R <Rückblick-Stücke des zuletzt gespielten Tages>"
// (ohne Rückblick: "R -"). Zweite Zeile (seit Format 11): "M <Wörter, die Kunibert am Morgen weiß>". Danach je Zeile:
// "T <Stück>", "K <Klang>", "W <Tasten> <vorgemerkt>", am Schluss "E", "N <nächste Folge ab 0 oder -1>" (seit Format 11),
// "H <Wörter von heute>" und der neue Stand als Text.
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

/* Eine Zeile: der Buchstabe und die Wörter. */
static void zeile_woerter(char art, const kb_abt_karte_t *karte, const kb_abt_wissen_t *w)
{
    printf("%c", art);
    for (uint16_t i = 0; i < karte->n_woerter; i++) {
        if (kb_abt_weiss(w, i)) {
            printf(" %s", kb_abt_wort(karte, i));
        }
    }
    printf("\n");
}

/* Spielt einen Tag und schreibt die Spur nach stdout. Rückgabe: 0 gut, 1 Fehler (Kreis oder Folge fehlt). */
static int spiele(const kb_abt_karte_t *karte, uint16_t folge, uint8_t spieler, bool gute_nacht,
                  const char *stand_text, size_t stand_len, const char *eingabe)
{
    static kb_abt_stand_t stand;
    kb_abt_stand_leer(&stand);
    if (stand_text != NULL) {
        kb_abt_stand_lies(&stand, karte, stand_text, stand_len);
    }
    printf("A %u R", (unsigned)kb_abt_titel(karte, folge));
    int zuletzt = kb_abt_zuletzt_gespielt(&stand, karte);
    uint16_t rueck[KB_ABT_MAX_RUECKBLICK];
    uint8_t n_rueck = zuletzt < 0 ? 0 : kb_abt_rueckblick(karte, (uint16_t)zuletzt, rueck);
    if (n_rueck == 0) {
        printf(" -");
    }
    for (uint8_t i = 0; i < n_rueck; i++) {
        printf(" %u", (unsigned)rueck[i]);
    }
    printf("\n");
    kb_abt_wissen_t vorher;
    kb_abt_wissen_vor(&stand, karte, folge, &vorher);
    zeile_woerter('M', karte, &vorher);
    static kb_abt_lauf_t lauf;
    if (!kb_abt_beginne(&lauf, karte, folge, &vorher, spieler, gute_nacht)) {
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
    kb_abt_tag_beenden(&stand, &lauf);
    printf("E%s\nN %d\n", lauf.fehler ? " Kreis" : "", kb_abt_naechste_folge(&stand, karte));
    zeile_woerter('H', karte, &lauf.heute);
    static char text[8192];
    kb_abt_stand_schreibe(&stand, karte, text, sizeof(text));
    fputs(text, stdout);
    return lauf.fehler ? 1 : 0;
}

/* Liest genau n Bytes von stdin in einen neuen, mit '\0' beendeten Puffer. NULL bei zu wenig Daten. */
static char *lies_bytes(size_t n)
{
    char *p = malloc(n + 1);
    if (p == NULL) {
        return NULL;
    }
    if (n > 0 && fread(p, 1, n, stdin) != n) {
        free(p);
        return NULL;
    }
    p[n] = '\0';
    return p;
}

static int viele(const kb_abt_karte_t *karte)
{
    unsigned folge = 0, spieler = 0, nacht = 0;
    size_t n_eingaben = 0, n_stand = 0;
    while (scanf("%u %u %u %zu %zu", &folge, &spieler, &nacht, &n_eingaben, &n_stand) == 5) {
        if (getchar() != '\n') {
            fprintf(stderr, "Kopfzeile ohne Zeilenende\n");
            return 2;
        }
        char *eingaben = lies_bytes(n_eingaben);
        char *stand = lies_bytes(n_stand);
        if (eingaben == NULL || stand == NULL) {
            fprintf(stderr, "Auftrag unvollständig\n");
            free(eingaben);
            free(stand);
            return 2;
        }
        int rc = spiele(karte, (uint16_t)folge, (uint8_t)spieler, nacht != 0, n_stand > 0 ? stand : NULL, n_stand, eingaben);
        printf("##ENDE %d\n", rc);
        free(eingaben);
        free(stand);
    }
    return feof(stdin) ? 0 : 2;
}

int main(int argc, char **argv)
{
    bool sammel = argc == 3 && strcmp(argv[2], "--viele") == 0;
    if (argc != 7 && !sammel) {
        fprintf(stderr, "Aufruf: %s <STAFFEL.KB> <Folge> <Spieler> <Gute Nacht 0|1> <Stand-Datei oder -> <Eingaben>\n"
                        "    oder %s <STAFFEL.KB> --viele (Aufträge von der Standardeingabe)\n", argv[0], argv[0]);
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
    int rc;
    if (sammel) {
        rc = viele(&karte);
    } else {
        uint8_t *text = NULL;
        size_t stand_len = 0;
        if (strcmp(argv[5], "-") != 0) {
            text = lies_datei(argv[5], &stand_len);
        }
        rc = spiele(&karte, (uint16_t)atoi(argv[2]), (uint8_t)atoi(argv[3]), atoi(argv[4]) != 0,
                    (const char *)text, stand_len, argv[6]);
        free(text);
    }
    free(d);
    return rc;
}
