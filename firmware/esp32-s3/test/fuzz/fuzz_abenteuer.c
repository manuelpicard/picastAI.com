// Fuzzing der Abenteuer-Logik (kb_abenteuer.c): eine beliebig beschädigte Datei STAFFEL.KB und beliebige Tastendrücke.
// Jede Datei wird entweder abgelehnt, oder sie lässt sich gefahrlos spielen: kein Lesen neben dem Speicher (der
// Speicherwächter prüft es), keine Nummer außerhalb der Karte, kein Tag ohne Ende.
// Anders als test_abenteuer.c (je ein verfälschtes Byte) sucht der Fuzzer selbst nach Eingaben, die neue Wege im
// Programm erreichen. Bauen und Laufen: fuzz.sh in diesem Ordner.
//
// Eingabe: 1 Byte Art des Tages, 1 Byte Zahl der Züge (n), n Byte Züge, der Rest ist die Datei.
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

#include "kb_abenteuer.h"

#define VERLANGE(bedingung) \
    do {                    \
        if (!(bedingung)) { \
            __builtin_trap(); \
        }                   \
    } while (0)

/** So viele Schritte ohne einen Zug, der etwas bewirkt: wie KB_KARTE_TAG_SCHRITTE_MAX in kb_karte.h. */
#define SCHRITTE_MAX 600u

static void pruefe_nummer(const kb_abt_karte_t *k, uint16_t nummer)
{
    VERLANGE(nummer == KB_ABT_KEIN || nummer < k->n_stuecke);
}

int LLVMFuzzerTestOneInput(const uint8_t *eingabe, size_t groesse)
{
    if (groesse < 2) {
        return 0;
    }
    uint8_t art = eingabe[0];
    size_t n_zuege = eingabe[1];
    if (n_zuege > groesse - 2) {
        n_zuege = groesse - 2;
    }
    const uint8_t *zuege = eingabe + 2;
    size_t len = groesse - 2 - n_zuege;
    // Eine eigene Kopie in genau passendem Speicher: Der Speicherwächter sieht so jedes Byte, das daneben gelesen wird.
    uint8_t *d = malloc(len ? len : 1);
    memcpy(d, zuege + n_zuege, len);

    kb_abt_karte_t k;
    if (kb_abt_oeffne(&k, d, len) != KB_ABT_OK) {
        free(d);
        return 0;
    }
    VERLANGE(k.n_folgen >= 1 && k.n_folgen <= KB_ABT_MAX_FOLGEN && k.n_woerter <= KB_ABT_MAX_WOERTER);

    // Alles, was die Firmware von einer Karte abfragt.
    for (uint8_t buch = 0; buch <= KB_ABT_BUECHER + 1; buch++) {
        pruefe_nummer(&k, kb_abt_buch_satz(&k, buch));
    }
    pruefe_nummer(&k, kb_abt_menue_satz(&k));
    pruefe_nummer(&k, kb_abt_zweiter_druck_satz(&k));
    pruefe_nummer(&k, kb_abt_menue_hinweis_satz(&k));
    pruefe_nummer(&k, kb_abt_kein_neuer_tag_satz(&k));
    for (uint16_t w = 0; w < k.n_woerter; w++) {
        VERLANGE(strlen(kb_abt_wort(&k, w)) < KB_ABT_WORT_LAENGE);
    }

    static kb_abt_lauf_t lauf;
    static kb_abt_stand_t stand;
    kb_abt_stand_leer(&stand);
    size_t zug = 0;
    for (uint16_t f = 0; f < k.n_folgen; f++) {
        VERLANGE(strlen(kb_abt_folge_id(&k, f)) < KB_ABT_ID_LAENGE);
        (void)kb_abt_folge_freigegeben(&k, f);
        pruefe_nummer(&k, kb_abt_titel(&k, f));
        uint16_t rueck[KB_ABT_MAX_RUECKBLICK];
        uint8_t n_rueck = kb_abt_rueckblick(&k, f, rueck);
        VERLANGE(n_rueck <= KB_ABT_MAX_RUECKBLICK);
        for (uint8_t i = 0; i < n_rueck; i++) {
            VERLANGE(rueck[i] < k.n_stuecke);
        }

        kb_abt_wissen_t vorher;
        kb_abt_wissen_vor(&stand, &k, f, &vorher);
        // Kunibert weiß am Morgen nur, was ein Tag davor gebracht hat. Am ersten Tag der Karte weiß er nichts.
        for (uint16_t w = 0; w < KB_ABT_MAX_WOERTER; w++) {
            bool gebracht = false;
            for (uint16_t d2 = 0; d2 < f; d2++) {
                gebracht = gebracht || (((stand.gespielt >> d2) & 1u) && kb_abt_weiss(&stand.tage[d2], w));
            }
            VERLANGE(!kb_abt_weiss(&vorher, w) || gebracht);
        }
        VERLANGE(kb_abt_beginne(&lauf, &k, f, &vorher, (uint8_t)(1 + art % 3), (art & 0x80) != 0));
        unsigned schritte = 0;
        bool zu_ende = false;
        while (schritte++ < SCHRITTE_MAX) {
            kb_abt_schritt_t s = kb_abt_naechstes(&lauf);
            if (lauf.fehler) {
                break; // die Karte hat einen Kreis: Das Gerät bricht den Tag ab
            }
            if (s.art == KB_ABT_ENDE) {
                zu_ende = true;
                break;
            }
            VERLANGE(kb_abt_wahl_tasten(&lauf) < 8);
            // Ein Zug aus der Eingabe; sind sie verbraucht, drückt niemand mehr (dann entscheidet Kunibert).
            uint8_t z = zug < n_zuege ? zuege[zug++] : 0xFF;
            if (s.art == KB_ABT_TON || s.art == KB_ABT_KLANG) {
                VERLANGE(s.nummer < (s.art == KB_ABT_TON ? k.n_stuecke : k.n_klaenge));
                VERLANGE(s.takt <= KB_ABT_TAKT_FENSTER);
                // Während ein Stück läuft, kann ein Kind schon drücken (nur ein Teil der Züge, sonst endet kein Tag).
                if ((z & 0xF0) == 0x10 && (z & 3) < KB_ABT_TASTEN) {
                    if (kb_abt_taste(&lauf, (uint8_t)(z & 3)) != KB_ABT_NICHTS) {
                        schritte = 0;
                    }
                } else if (z == 0x24 && kb_abt_nochmal(&lauf)) {
                    schritte = 0;
                } else if (z == 0x25 && kb_abt_dabei(&lauf)) {
                    schritte = 0;
                }
                continue;
            }
            VERLANGE(s.art == KB_ABT_WARTE);
            VERLANGE(s.tasten < 8 && s.vorgemerkt >= -1 && s.vorgemerkt < KB_ABT_TASTEN);
            uint8_t wahl = (uint8_t)(z % 6);
            if (z == 0xFF || wahl == 3) {
                kb_abt_niemand(&lauf);
            } else if (wahl < KB_ABT_TASTEN) {
                if (kb_abt_taste(&lauf, wahl) != KB_ABT_NICHTS) {
                    schritte = 0;
                }
            } else if (wahl == 4) {
                // An einer Wahl geht „Noch einmal“ immer (im Gute-Nacht-Modus steht nie eine Wahl an).
                VERLANGE(kb_abt_nochmal(&lauf));
                schritte = 0;
            } else {
                VERLANGE(kb_abt_dabei(&lauf));
                schritte = 0;
            }
        }
        // Ein Tag endet, oder die Karte hat einen Kreis (dann bricht das Gerät nach SCHRITTE_MAX ab).
        VERLANGE(lauf.n_entscheidungen <= SCHRITTE_MAX * 97u);
        kb_abt_wissen_t jetzt;
        kb_abt_wissen(&lauf, &jetzt);
        if (zu_ende) {
            kb_abt_tag_beenden(&stand, &lauf);
        }
    }

    // Der Stand als Text und zurück: Was geschrieben wird, kommt genau so wieder.
    static char text[64 * 1024];
    size_t n = kb_abt_stand_schreibe(&stand, &k, text, sizeof(text));
    if (n > 0) {
        static kb_abt_stand_t wieder;
        kb_abt_stand_lies(&wieder, &k, text, n);
        VERLANGE(wieder.gespielt == stand.gespielt);
        for (uint16_t f = 0; f < k.n_folgen; f++) {
            if ((stand.gespielt >> f) & 1u) {
                VERLANGE(memcmp(&wieder.tage[f], &stand.tage[f], sizeof(kb_abt_wissen_t)) == 0);
            }
        }
    }
    // Der nächste Tag: der erste, der fehlt, oder der letzte Tag einer Staffel, die noch nicht gewonnen ist.
    int naechste = kb_abt_naechste_folge(&stand, &k);
    VERLANGE(naechste >= -1 && naechste < (int)k.n_folgen);
    for (int f = 0; f < (naechste < 0 ? (int)k.n_folgen : naechste); f++) {
        VERLANGE((stand.gespielt >> f) & 1u);
    }
    int zuletzt = kb_abt_zuletzt_gespielt(&stand, &k);
    VERLANGE(zuletzt >= -1 && zuletzt < (int)k.n_folgen);
    int frueher = kb_abt_frueherer_tag(&stand, &k, zuletzt);
    VERLANGE(frueher >= -1 && frueher < (int)k.n_folgen);
    free(d);
    return 0;
}
