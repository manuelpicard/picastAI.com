// Rechner-Test für kb_abenteuer.c mit einer echten Karte (gebaut von abenteuer/karte.mjs):
//   node abenteuer/karte.mjs --mit-entwuerfen --nur-daten --ziel /tmp/karte
//   cc -std=c11 -Wall -Wextra -Werror -pedantic -fsanitize=address,undefined -I main -o /tmp/kb_abt test/test_abenteuer.c main/kb_abenteuer.c
//   /tmp/kb_abt /tmp/karte/KUNIBERT/STAFFEL.KB
// Prüft vor allem, dass eine beschädigte Karte nie zu einem Lesen außerhalb der Datei führt: Jede Kürzung und
// jedes verfälschte Byte wird entweder abgelehnt, oder die Karte lässt sich danach gefahrlos durchspielen.
// Dazu eine kleine Karte, im Test von Hand gebaut (karte_format5.h): die Nachfrage je Wahl und Gute Nacht als
// Bedingung eines Absatzes (Format 5), auch beschädigt. Und eine zweite mit mehreren Staffeln (karte_staffeln.h): was
// Kunibert mitbringt, was er dabeihat, und dass der letzte Tag wiederkommt, bis er gewinnt (Format 11), mit
// dem, was er dort gelernt hat (Format 12).
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "kb_abenteuer.h"
#include "karte_format5.h"
#include "karte_staffeln.h"

static int fails;
#define CHECK(cond)                                                    \
    do {                                                               \
        if (!(cond)) {                                                 \
            printf("FAIL %s:%d: %s\n", __FILE__, __LINE__, #cond);     \
            fails++;                                                   \
        }                                                              \
    } while (0)

/**
 * Der Stand, den das Gerät schreibt, kommt beim Lesen genauso wieder an. Das gilt für jede Karte, die
 * kb_abt_oeffne annimmt, auch für eine beschädigte: Sonst wüsste Kunibert nach dem Ausschalten etwas anderes.
 */
static bool stand_haelt(const kb_abt_stand_t *stand, const kb_abt_karte_t *k)
{
    // Platz für den größten Stand, den eine Karte haben kann: jede Folge mit jedem Wort.
    static char text[KB_ABT_MAX_FOLGEN * (KB_ABT_ID_LAENGE + 2 + KB_ABT_MAX_WOERTER * KB_ABT_WORT_LAENGE) + 1];
    static kb_abt_stand_t gelesen;
    size_t n = kb_abt_stand_schreibe(stand, k, text, sizeof(text));
    if (n == 0) {
        return false; // gespielt ist hier nie leer, und der Platz reicht immer
    }
    kb_abt_stand_lies(&gelesen, k, text, n);
    return memcmp(stand, &gelesen, sizeof(*stand)) == 0;
}

/** Spielt jede Folge einmal ganz durch; "muster" bestimmt, was an den Wahlen gedrückt wird. Rückgabe: Schritte. */
static unsigned spiele_alles(const kb_abt_karte_t *k, unsigned muster)
{
    static kb_abt_lauf_t lauf;
    static kb_abt_stand_t stand;
    unsigned schritte = 0;
    kb_abt_stand_leer(&stand);
    for (uint16_t f = 0; f < k->n_folgen; f++) {
        kb_abt_wissen_t vorher;
        kb_abt_wissen_vor(&stand, k, f, &vorher);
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
                // Zweimal dasselbe: zweimal dieselbe Taste entscheidet, zweimal niemand lässt Kunibert abwarten.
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
        CHECK(stand_haelt(&stand, k));
    }
    return schritte;
}

/**
 * Beschädigt die Karte auf jede einfache Art: jede Kürzung, jedes Byte einmal verfälscht (bei großen Karten in
 * Schritten). Jede beschädigte Karte wird abgelehnt oder lässt sich gefahrlos spielen.
 */
static void beschaedige(const uint8_t *gut, size_t len, unsigned *abgelehnt_aus, unsigned *angenommen_aus)
{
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
    *abgelehnt_aus = abgelehnt;
    *angenommen_aus = angenommen;
}

// --- Format 5: Nachfrage je Wahl und Gute Nacht als Bedingung, mit einer von Hand gebauten Karte ---

#define T(stueck) ((int)(stueck) + 1)  /**< in einer Spur: Tonstück */
#define K(klang)  (-((int)(klang) + 1)) /**< in einer Spur: Klang */
#define W         0                     /**< in einer Spur: Das Gerät wartet auf eine Taste */
#define SPUR_MAX  64

/**
 * Spielt den Tag und schreibt auf, was das Gerät täte. Eingaben wie bei abenteuer_spur.c: je Warten ein Zeichen,
 * 1 bis 3 = Taste, 4 = „Noch einmal“, 5 = „Was Kunibert dabeihat“, sonst (und wenn die Eingaben aus sind) drückt niemand.
 */
static unsigned spur(const kb_abt_karte_t *k, const kb_abt_wissen_t *vorher, bool gute_nacht, const char *eingaben,
                     int *aus, kb_abt_lauf_t *l)
{
    unsigned n = 0;
    kb_abt_beginne(l, k, 0, vorher, 1, gute_nacht);
    for (unsigned schritt = 0; schritt < 1000; schritt++) {
        kb_abt_schritt_t s = kb_abt_naechstes(l);
        if (s.art == KB_ABT_ENDE) {
            break;
        }
        if (n < SPUR_MAX) {
            aus[n++] = s.art == KB_ABT_TON ? T(s.nummer) : s.art == KB_ABT_KLANG ? K(s.nummer) : W;
        }
        if (s.art != KB_ABT_WARTE) {
            continue;
        }
        char c = *eingaben != '\0' ? *eingaben++ : '0';
        if (c >= '1' && c <= '3') {
            kb_abt_taste(l, (uint8_t)(c - '1'));
        } else if (c == '4') {
            kb_abt_nochmal(l);
        } else if (c == '5') {
            kb_abt_dabei(l);
        } else {
            kb_abt_niemand(l);
        }
    }
    return n;
}

static bool spur_gleich(const int *ist, unsigned n, const int *soll, unsigned soll_n, int zeile)
{
    bool gleich = n == soll_n && memcmp(ist, soll, n * sizeof(ist[0])) == 0;
    if (!gleich) {
        printf("Spur in Zeile %d:", zeile);
        for (unsigned i = 0; i < n; i++) {
            printf(" %d", ist[i]);
        }
        printf(" / erwartet:");
        for (unsigned i = 0; i < soll_n; i++) {
            printf(" %d", soll[i]);
        }
        printf("\n");
    }
    return gleich;
}

/** Prüft die Spur eines Tages auf der Karte k gegen die erwarteten Stücke (Liste in Klammern). */
#define SPUR(k, vorher, nacht, eingaben, ...)                                                           \
    do {                                                                                                \
        static const int soll_[] = { __VA_ARGS__ };                                                     \
        int ist_[SPUR_MAX];                                                                             \
        unsigned n_ = spur((k), (vorher), (nacht), (eingaben), ist_, &f5_lauf);                         \
        CHECK(spur_gleich(ist_, n_, soll_, (unsigned)(sizeof(soll_) / sizeof(soll_[0])), __LINE__));    \
    } while (0)

static kb_abt_lauf_t f5_lauf;

static kb_abt_fehler_t oeffne_mit(const f5_karte_t *gut, size_t ort, const uint8_t *neu, size_t n, kb_abt_karte_t *k,
                                  uint8_t *kopie)
{
    memcpy(kopie, gut->d, gut->len);
    memcpy(kopie + ort, neu, n);
    return kb_abt_oeffne(k, kopie, gut->len);
}

static void teste_format5(void)
{
    static f5_karte_t f5;
    static kb_abt_karte_t k;
    static uint8_t kopie[sizeof(f5.d)];
    f5_baue(&f5);
    CHECK(kb_abt_oeffne(&k, f5.d, f5.len) == KB_ABT_OK);
    CHECK(k.n_folgen == 1 && k.n_woerter == 1 && k.n_stuecke == F5_STUECKE && k.n_klaenge == 1 && k.n_staffeln == 1);
    // Seit Format 7: die Sätze der drei Bücher als feste Sätze 7 bis 9. Ein Buch, das es nicht gibt: KEIN.
    CHECK(kb_abt_buch_satz(&k, 1) == F5_BUCH_ROT && kb_abt_buch_satz(&k, 2) == F5_BUCH_BLAU &&
          kb_abt_buch_satz(&k, 3) == F5_BUCH_GELB);
    CHECK(kb_abt_buch_satz(&k, 0) == KB_ABT_KEIN && kb_abt_buch_satz(&k, 4) == KB_ABT_KEIN);
    // Dazu der Satz des kleinen Menüs als fester Satz 10, seit Format 8 die Sätze 11 und 12 (Bedienhilfen), seit Format 9
    // der Satz 13 („kein neuer Tag“).
    CHECK(kb_abt_menue_satz(&k) == F5_MENUE);
    CHECK(kb_abt_zweiter_druck_satz(&k) == F5_ZWEITER && kb_abt_menue_hinweis_satz(&k) == F5_MENUE_HINWEIS);
    CHECK(kb_abt_kein_neuer_tag_satz(&k) == F5_KEIN_NEUER_TAG);
    kb_abt_wissen_t geduckt;
    memset(&geduckt, 0, sizeof(geduckt));
    kb_abt_merke(&geduckt, 0);

    // --- Nachfrage ---
    // Niemand drückt: erst die Nachfrage (nicht die Frage), dann wartet Kunibert ab.
    SPUR(&k, NULL, false, "", T(F5_ANFANG), T(F5_NICHT_NACHT), T(F5_FRAGE), W, T(F5_NACHFRAGE), W, T(F5_GEWARTET),
         T(F5_SPAET), T(F5_ABEND));
    CHECK(f5_lauf.n_entscheidungen == 1 && f5_lauf.weg[0] == KB_ABT_WEG_WARTEN && !kb_abt_weiss(&f5_lauf.heute, 0));
    // „Noch einmal“ nach der Nachfrage: der letzte erzählte Absatz und die Frage, nie die Nachfrage. Danach gilt
    // weiter: Die Nachfrage kam schon, beim nächsten Mal wartet Kunibert ab.
    SPUR(&k, NULL, false, "04", T(F5_ANFANG), T(F5_NICHT_NACHT), T(F5_FRAGE), W, T(F5_NACHFRAGE), W, T(F5_NICHT_NACHT),
         T(F5_FRAGE), W, T(F5_GEWARTET), T(F5_SPAET), T(F5_ABEND));
    // „Noch einmal“ vor der Nachfrage: Sie kommt danach trotzdem, genau einmal.
    SPUR(&k, NULL, false, "40", T(F5_ANFANG), T(F5_NICHT_NACHT), T(F5_FRAGE), W, T(F5_NICHT_NACHT), T(F5_FRAGE), W,
         T(F5_NACHFRAGE), W, T(F5_GEWARTET), T(F5_SPAET), T(F5_ABEND));
    // „Was Kunibert dabeihat“ nach der Nachfrage: Anfang, dann wieder die Frage.
    SPUR(&k, NULL, false, "05", T(F5_ANFANG), T(F5_NICHT_NACHT), T(F5_FRAGE), W, T(F5_NACHFRAGE), W, T(F5_DABEI),
         T(F5_FRAGE), W, T(F5_GEWARTET), T(F5_SPAET), T(F5_ABEND));
    // Nach der Nachfrage drückt doch jemand: Ansage, dann entschieden. Kein Abwarten. Seit Format 8 folgt der ersten
    // Ansage des Tages „Drück noch einmal, dann tut er es.“
    SPUR(&k, NULL, false, "022", T(F5_ANFANG), T(F5_NICHT_NACHT), T(F5_FRAGE), W, T(F5_NACHFRAGE), W, T(F5_ANSAGE),
         T(F5_ZWEITER), W, T(F5_SPAET), T(F5_ABEND));
    CHECK(f5_lauf.weg[0] == KB_ABT_SCHILD && kb_abt_weiss(&f5_lauf.heute, 0) && f5_lauf.bestaetigt);
    // Wer gleich drückt, hört keine Nachfrage.
    SPUR(&k, NULL, false, "11", T(F5_ANFANG), T(F5_NICHT_NACHT), T(F5_FRAGE), W, T(F5_ANSAGE), T(F5_ZWEITER), W,
         T(F5_SPAET), T(F5_ABEND));
    // Eine andere Taste nach der ersten Ansage: wieder mit dem Satz, denn bestätigt ist noch nichts.
    SPUR(&k, NULL, false, "122", T(F5_ANFANG), T(F5_NICHT_NACHT), T(F5_FRAGE), W, T(F5_ANSAGE), T(F5_ZWEITER), W,
         T(F5_ANSAGE), T(F5_ZWEITER), W, T(F5_SPAET), T(F5_ABEND));
    CHECK(f5_lauf.weg[0] == KB_ABT_SCHILD);
    // Ist heute schon eine Wahl bestätigt, kommt nach der Ansage nur noch die Ansage.
    kb_abt_beginne(&f5_lauf, &k, 0, NULL, 1, false);
    f5_lauf.bestaetigt = true;
    while (kb_abt_naechstes(&f5_lauf).art != KB_ABT_WARTE) {
    }
    CHECK(kb_abt_taste(&f5_lauf, KB_ABT_SCHWERT) == KB_ABT_ANSAGE);
    CHECK(kb_abt_naechstes(&f5_lauf).nummer == F5_ANSAGE && kb_abt_naechstes(&f5_lauf).art == KB_ABT_WARTE);
    CHECK(kb_abt_zweiter_druck_satz(&k) == F5_ZWEITER && kb_abt_menue_hinweis_satz(&k) == F5_MENUE_HINWEIS);

    // --- Grübelnde Kinder nicht übergehen (seit 14.12.2026) ---
    // Einmal gedrückt, dann nichts mehr: erst die Nachfrage, dann nimmt Kunibert die vorgemerkte Taste (kein Abwarten).
    SPUR(&k, NULL, false, "200", T(F5_ANFANG), T(F5_NICHT_NACHT), T(F5_FRAGE), W, T(F5_ANSAGE), T(F5_ZWEITER), W,
         T(F5_NACHFRAGE), W, T(F5_SPAET), T(F5_ABEND));
    CHECK(f5_lauf.n_entscheidungen == 1 && f5_lauf.weg[0] == KB_ABT_SCHILD && kb_abt_weiss(&f5_lauf.heute, 0));
    CHECK(!f5_lauf.bestaetigt); // Kunibert hat genommen, das Kind hat nicht bestätigt: Der Satz bleibt eine Hilfe
    // Erst die Nachfrage, dann ein Druck, dann nichts mehr: Kunibert nimmt die Taste gleich beim nächsten Ablauf.
    SPUR(&k, NULL, false, "010", T(F5_ANFANG), T(F5_NICHT_NACHT), T(F5_FRAGE), W, T(F5_NACHFRAGE), W, T(F5_ANSAGE),
         T(F5_ZWEITER), W, T(F5_SPAET), T(F5_ABEND));
    CHECK(f5_lauf.weg[0] == KB_ABT_SCHWERT && !kb_abt_weiss(&f5_lauf.heute, 0));
    // „Noch einmal“ löscht die vorgemerkte Taste: dann wie bisher Nachfrage und Abwarten.
    SPUR(&k, NULL, false, "2400", T(F5_ANFANG), T(F5_NICHT_NACHT), T(F5_FRAGE), W, T(F5_ANSAGE), T(F5_ZWEITER), W,
         T(F5_NICHT_NACHT), T(F5_FRAGE), W, T(F5_NACHFRAGE), W, T(F5_GEWARTET), T(F5_SPAET), T(F5_ABEND));
    CHECK(f5_lauf.weg[0] == KB_ABT_WEG_WARTEN);

    // --- Gute Nacht ---
    // Kunibert entscheidet selbst (Schild), ohne Warten und ohne Nachfrage; die Absätze richten sich nach dem Modus,
    // auch ihr Klang. Der Absatz „Gute Nacht und geduckt“ kommt am Anfang noch nicht: Das Wort merkt erst die Wahl.
    SPUR(&k, NULL, true, "", T(F5_ANFANG), K(0), T(F5_NUR_NACHT), T(F5_FRAGE), T(F5_KUNIBERT), T(F5_SPAET),
         T(F5_NUR_NACHT), T(F5_ABEND));
    CHECK(f5_lauf.n_entscheidungen == 1 && f5_lauf.weg[0] == KB_ABT_SCHILD && kb_abt_weiss(&f5_lauf.heute, 0));
    // Der Modus ist kein Wissen: Im Stand steht nur das Wort, das Kunibert gemerkt hat.
    static kb_abt_stand_t stand;
    kb_abt_stand_leer(&stand);
    kb_abt_tag_beenden(&stand, &f5_lauf);
    char text[128];
    CHECK(kb_abt_stand_schreibe(&stand, &k, text, sizeof(text)) > 0 && strcmp(text, "001-format-fuenf: geduckt\n") == 0);
    // Mit Wissen aus einem früheren Tag: Wissen und Modus zusammen (alle), und das Wissen allein.
    SPUR(&k, &geduckt, true, "", T(F5_ANFANG), K(0), T(F5_NUR_NACHT), T(F5_NACHT_UND_WORT), T(F5_MIT_WORT),
         T(F5_FRAGE), T(F5_KUNIBERT), T(F5_SPAET), T(F5_NUR_NACHT), T(F5_ABEND));
    SPUR(&k, &geduckt, false, "5", T(F5_ANFANG), T(F5_NICHT_NACHT), T(F5_MIT_WORT), T(F5_FRAGE), W, T(F5_DABEI),
         T(F5_DING), T(F5_FRAGE), W, T(F5_NACHFRAGE), W, T(F5_GEWARTET), T(F5_SPAET), T(F5_ABEND));
    // Im Gute-Nacht-Modus bewirken Tasten und Erzähltaste an der Wahl nichts.
    kb_abt_beginne(&f5_lauf, &k, 0, NULL, 1, true);
    for (int i = 0; i < 4; i++) {
        kb_abt_naechstes(&f5_lauf); // Anfang, Klang, nur bei Gute Nacht, Frage
    }
    CHECK(kb_abt_taste(&f5_lauf, KB_ABT_SCHWERT) == KB_ABT_NICHTS && !kb_abt_nochmal(&f5_lauf) && !kb_abt_dabei(&f5_lauf));
    CHECK(kb_abt_wahl_tasten(&f5_lauf) == 0);
    kb_abt_niemand(&f5_lauf); // gilt nur beim Warten: ändert hier nichts
    CHECK(kb_abt_naechstes(&f5_lauf).nummer == F5_KUNIBERT);

    // --- Dieselbe Karte, verändert ---
    static kb_abt_karte_t v;
    const uint8_t kein[] = { 0xFF, 0xFF };
    const uint8_t zu_gross[] = { F5_STUECKE, 0 };
    const uint8_t fast_kein[] = { 0xFE, 0xFF };
    // Ohne eigene Nachfrage (KB_ABT_KEIN) kommt die Frage noch einmal, wie vor Format 5.
    CHECK(oeffne_mit(&f5, f5.nachfrage, kein, 2, &v, kopie) == KB_ABT_OK);
    SPUR(&v, NULL, false, "", T(F5_ANFANG), T(F5_NICHT_NACHT), T(F5_FRAGE), W, T(F5_FRAGE), W, T(F5_GEWARTET),
         T(F5_SPAET), T(F5_ABEND));
    // Eine Nachfrage, die auf kein Tonstück zeigt: Die Karte ist kaputt.
    CHECK(oeffne_mit(&f5, f5.nachfrage, zu_gross, 2, &v, kopie) == KB_ABT_KAPUTT);
    CHECK(oeffne_mit(&f5, f5.nachfrage, fast_kein, 2, &v, kopie) == KB_ABT_KAPUTT);
    // Auch an einer Wahl ohne Weg des Abwartens gilt die Nachfrage; beim zweiten Mal entscheidet Kunibert dann selbst.
    const uint8_t ohne_warten[] = { F5_NACHFRAGE, 0, 0xFF, 0xFF };
    CHECK(oeffne_mit(&f5, f5.nachfrage, ohne_warten, 4, &v, kopie) == KB_ABT_OK);
    SPUR(&v, NULL, false, "", T(F5_ANFANG), T(F5_NICHT_NACHT), T(F5_FRAGE), W, T(F5_NACHFRAGE), W, T(F5_KUNIBERT),
         T(F5_SPAET), T(F5_ABEND));
    // Dort nimmt Kunibert eine vorgemerkte Taste ebenso, ohne den festen Satz.
    SPUR(&v, NULL, false, "20", T(F5_ANFANG), T(F5_NICHT_NACHT), T(F5_FRAGE), W, T(F5_ANSAGE), T(F5_ZWEITER), W,
         T(F5_NACHFRAGE), W, T(F5_SPAET), T(F5_ABEND));
    CHECK(f5_lauf.weg[0] == KB_ABT_SCHILD);

    // Gute Nacht, verschachtelt, in einem Absatz: erlaubt. Drei Byte an der Stelle von „nur mit geduckt“.
    const uint8_t doppelt_nicht[] = { F5_BED_NICHT, F5_BED_NICHT, F5_BED_GUTE_NACHT };
    const uint8_t alle_eins[] = { F5_BED_ALLE, 1, F5_BED_GUTE_NACHT };
    const uint8_t *const verschachtelt[] = { doppelt_nicht, alle_eins };
    for (unsigned i = 0; i < 2; i++) {
        CHECK(oeffne_mit(&f5, f5.wort_bed, verschachtelt[i], 3, &v, kopie) == KB_ABT_OK);
        SPUR(&v, &geduckt, false, "11", T(F5_ANFANG), T(F5_NICHT_NACHT), T(F5_FRAGE), W, T(F5_ANSAGE), T(F5_ZWEITER), W,
             T(F5_SPAET), T(F5_ABEND));
        SPUR(&v, NULL, true, "", T(F5_ANFANG), K(0), T(F5_NUR_NACHT), T(F5_MIT_WORT), T(F5_FRAGE), T(F5_KUNIBERT),
             T(F5_SPAET), T(F5_NUR_NACHT), T(F5_ABEND));
    }
    // In einer Weiche und bei „Was Kunibert dabeihat“ ist dieselbe Bedingung ein Fehler der Karte: Die Wege und die
    // Dinge hängen nie am Modus.
    for (unsigned i = 0; i < 2; i++) {
        CHECK(oeffne_mit(&f5, f5.weiche_bed, verschachtelt[i], 3, &v, kopie) == KB_ABT_KAPUTT);
        CHECK(oeffne_mit(&f5, f5.dabei_bed, verschachtelt[i], 3, &v, kopie) == KB_ABT_KAPUTT);
    }
    // Ein Code, den es nicht gibt, ist auch in einem Absatz ein Fehler.
    const uint8_t fremd[] = { 7 };
    CHECK(oeffne_mit(&f5, f5.nacht_bed, fremd, 1, &v, kopie) == KB_ABT_KAPUTT);
    // Eine Karte im alten Format 10 oder in einem neueren lehnt diese Firmware ab.
    const uint8_t format_alt[] = { KB_ABT_FORMAT - 1, 0 };
    const uint8_t format_neu[] = { KB_ABT_FORMAT + 1, 0 };
    CHECK(oeffne_mit(&f5, 4, format_alt, 2, &v, kopie) == KB_ABT_FORMAT_NEU);
    CHECK(oeffne_mit(&f5, 4, format_neu, 2, &v, kopie) == KB_ABT_FORMAT_NEU);

    // Jede Kürzung und jedes verfälschte Byte auch bei dieser Karte.
    unsigned abgelehnt = 0;
    unsigned angenommen = 0;
    beschaedige(f5.d, f5.len, &abgelehnt, &angenommen);
    CHECK(abgelehnt > f5.len);
    CHECK(kb_abt_oeffne(&k, f5.d, f5.len) == KB_ABT_OK);
    for (unsigned muster = 0; muster < 28; muster++) {
        CHECK(spiele_alles(&k, muster) > 0);
    }
}

// --- Format 11: mehrere Staffeln auf einer Karte, mit einer von Hand gebauten Karte ---

#define B(wort) (1u << (wort)) /**< ein Wort in einer Maske */

/** Was Kunibert am Morgen von folge weiß, als Maske seiner Wörter. */
static unsigned ms_morgen(const kb_abt_karte_t *k, const kb_abt_stand_t *stand, uint16_t folge)
{
    kb_abt_wissen_t w;
    memset(&w, 0xFF, sizeof(w)); // kb_abt_wissen_vor räumt selbst auf
    kb_abt_wissen_vor(stand, k, folge, &w);
    unsigned maske = 0;
    for (uint16_t i = 0; i < KB_ABT_MAX_WOERTER; i++) {
        if (kb_abt_weiss(&w, i)) {
            CHECK(i < k->n_woerter);
            maske |= B(i % 32u);
        }
    }
    return maske;
}

/**
 * Spielt einen Tag wie das Gerät, mit zweimal derselben Taste (ab KB_ABT_TASTEN: niemand drückt), und beendet ihn.
 * dinge: was Kunibert an der Wahl laut „Was Kunibert dabeihat“ dabeihat, als Maske der Tonstücke. Rückgabe: der nächste Tag.
 */
static int ms_spiele(const kb_abt_karte_t *k, kb_abt_stand_t *stand, uint16_t folge, uint8_t taste, unsigned *dinge)
{
    static kb_abt_lauf_t l;
    kb_abt_wissen_t vorher;
    kb_abt_wissen_vor(stand, k, folge, &vorher);
    CHECK(kb_abt_beginne(&l, k, folge, &vorher, 1, false));
    bool gefragt = false;
    *dinge = 0;
    for (unsigned i = 0; i < 100; i++) {
        kb_abt_schritt_t s = kb_abt_naechstes(&l);
        if (s.art == KB_ABT_ENDE) {
            break;
        }
        if (s.art != KB_ABT_WARTE) {
            *dinge |= B(s.nummer);
            continue;
        }
        if (!gefragt) {
            gefragt = true;
            *dinge = 0;
            CHECK(kb_abt_dabei(&l));
            CHECK(kb_abt_naechstes(&l).nummer == MS_DABEI);
            kb_abt_schritt_t d = kb_abt_naechstes(&l);
            while (d.nummer != MS_FRAGE && d.art == KB_ABT_TON) {
                *dinge |= B(d.nummer);
                d = kb_abt_naechstes(&l);
            }
            CHECK(kb_abt_naechstes(&l).art == KB_ABT_WARTE);
            unsigned hier = *dinge;
            if (taste < KB_ABT_TASTEN) {
                CHECK(kb_abt_taste(&l, taste) == KB_ABT_ANSAGE && kb_abt_taste(&l, taste) == KB_ABT_ENTSCHIEDEN);
            } else {
                kb_abt_niemand(&l); // erst die Nachfrage, dann wartet er ab
                CHECK(kb_abt_naechstes(&l).nummer == MS_FRAGE && kb_abt_naechstes(&l).art == KB_ABT_WARTE);
                kb_abt_niemand(&l);
            }
            CHECK(kb_abt_naechstes(&l).nummer == MS_ABEND && kb_abt_naechstes(&l).art == KB_ABT_ENDE);
            *dinge = hier;
            break;
        }
    }
    CHECK(gefragt);
    kb_abt_tag_beenden(stand, &l);
    CHECK(stand_haelt(stand, k));
    return kb_abt_naechste_folge(stand, k);
}

static void teste_staffeln(void)
{
    static ms_karte_t m;
    static kb_abt_karte_t k;
    static kb_abt_stand_t stand;
    unsigned dinge = 0;
    ms_baue(&m, MS_STAFFELN, 3);
    CHECK(kb_abt_oeffne(&k, m.k.d, m.k.len) == KB_ABT_OK);
    CHECK(k.n_staffeln == 3 && k.n_folgen == MS_N_TAGE && k.n_woerter == MS_WOERTER && k.n_stuecke == MS_STUECKE);

    // Staffel 1, ohne Sieg: Der letzte Tag kommt wieder. "mut" lernt er dort mit dem Schild und behält es, auch wenn er bei
    // den Versuchen danach nichts Neues lernt (Format 12).
    kb_abt_stand_leer(&stand);
    CHECK(kb_abt_naechste_folge(&stand, &k) == 0 && ms_morgen(&k, &stand, 0) == 0);
    CHECK(ms_spiele(&k, &stand, 0, KB_ABT_SCHWERT, &dinge) == 1 && dinge == 0);             // pferd
    CHECK(ms_spiele(&k, &stand, 1, KB_ABT_SCHILD, &dinge) == 2 && dinge == 0);              // seil
    CHECK(ms_morgen(&k, &stand, 2) == (B(MS_PFERD) | B(MS_SEIL)));
    for (uint8_t taste = KB_ABT_SCHILD; taste <= KB_ABT_TASTEN; taste++) {
        CHECK(ms_spiele(&k, &stand, 2, taste, &dinge) == 2 && dinge == B(MS_DING_SEIL_1)); // kein Sieg: noch einmal
        CHECK(ms_morgen(&k, &stand, 2) == (B(MS_PFERD) | B(MS_SEIL) | B(MS_MUT)));
        CHECK(kb_abt_zuletzt_gespielt(&stand, &k) == 2);
    }
    CHECK(ms_spiele(&k, &stand, 2, KB_ABT_SCHWERT, &dinge) == 3);                           // sieg
    // Gewonnen: Tag 3 noch einmal gehört ist jetzt ein alter Tag. Er beginnt mit demselben Wissen wie am Morgen des Siegs.
    CHECK(ms_morgen(&k, &stand, 2) == (B(MS_PFERD) | B(MS_SEIL) | B(MS_MUT)));
    CHECK(kb_abt_weiss(&stand.tage[1], MS_MUT) && !kb_abt_weiss(&stand.tage[2], MS_MUT));

    // Staffel 2: "pferd" kommt mit, und "mut" aus dem ersten Versuch an Tag 3. Das Seil und der Sieg bleiben zurück.
    CHECK(ms_morgen(&k, &stand, 3) == (B(MS_PFERD) | B(MS_MUT)));
    CHECK(ms_spiele(&k, &stand, 3, KB_ABT_LATERNE, &dinge) == 4 && dinge == B(MS_DING_PFERD_2));
    // Tag 5 kommt wieder, aber das Seil von dort verfällt: Die Karte sagt nicht, dass er es behält.
    CHECK(ms_spiele(&k, &stand, 4, KB_ABT_SCHILD, &dinge) == 4 && kb_abt_weiss(&stand.tage[4], MS_SEIL));
    CHECK(ms_morgen(&k, &stand, 4) == (B(MS_PFERD) | B(MS_MUT)));
    CHECK(ms_spiele(&k, &stand, 4, KB_ABT_LATERNE, &dinge) == 4 && !kb_abt_weiss(&stand.tage[4], MS_SEIL));
    // Diesen Tag noch einmal, mit dem Seil dieser Staffel: Es hat hier seinen eigenen Satz.
    CHECK(ms_spiele(&k, &stand, 3, KB_ABT_SCHWERT, &dinge) == 4);
    CHECK(ms_spiele(&k, &stand, 4, KB_ABT_LATERNE, &dinge) == 4);                           // kein Sieg: noch einmal
    CHECK(dinge == (B(MS_DING_SEIL_2) | B(MS_DING_PFERD_2)));
    CHECK(ms_spiele(&k, &stand, 4, KB_ABT_SCHWERT, &dinge) == 5);                           // sieg

    // Staffel 3 ist nicht ganz da: nach ihrem letzten Tag kommt nichts mehr, auch ohne Sieg. Dinge hat sie keine.
    CHECK(ms_morgen(&k, &stand, 5) == B(MS_PFERD));
    CHECK(ms_spiele(&k, &stand, 5, KB_ABT_SCHWERT, &dinge) == -1 && dinge == 0);

    // Der Sieg am vorletzten Tag zählt auch: Der letzte Tag kommt einmal, dann beginnt die nächste Staffel. "mut" geht
    // aus Staffel 1 in Staffel 2 mit, aber nicht in Staffel 3; "pferd" fehlt dann überall.
    kb_abt_stand_leer(&stand);
    CHECK(ms_spiele(&k, &stand, 0, KB_ABT_SCHILD, &dinge) == 1);   // mut
    CHECK(ms_spiele(&k, &stand, 1, KB_ABT_SCHWERT, &dinge) == 2);  // sieg
    CHECK(ms_spiele(&k, &stand, 2, KB_ABT_LATERNE, &dinge) == 3);
    CHECK(ms_morgen(&k, &stand, 3) == B(MS_MUT));
    CHECK(ms_spiele(&k, &stand, 3, KB_ABT_LATERNE, &dinge) == 4 && dinge == 0);
    CHECK(ms_spiele(&k, &stand, 4, KB_ABT_SCHWERT, &dinge) == 5);
    CHECK(ms_morgen(&k, &stand, 5) == 0);
    // Alle Tage gespielt, dann Tag 3 noch einmal ohne Sieg und ohne den Sieg von Tag 2: Spätere Tage verfallen, die
    // Geschichte wartet wieder an Tag 3.
    CHECK(ms_spiele(&k, &stand, 5, KB_ABT_LATERNE, &dinge) == -1);
    CHECK(ms_spiele(&k, &stand, 1, KB_ABT_SCHILD, &dinge) == 2);
    CHECK(ms_spiele(&k, &stand, 2, KB_ABT_LATERNE, &dinge) == 2 && stand.gespielt == 7u);

    // Ein Stand mit Lücken (von Hand geändert): der erste Tag, der fehlt. Und was ein nicht gespielter Tag brächte,
    // weiß Kunibert nicht.
    kb_abt_stand_leer(&stand);
    stand.gespielt = B(0) | B(2) | B(3) | B(4) | B(5);
    kb_abt_merke(&stand.tage[1], MS_SEIL);
    kb_abt_merke(&stand.tage[2], MS_SIEG);
    kb_abt_merke(&stand.tage[2], MS_MUT);
    CHECK(kb_abt_naechste_folge(&stand, &k) == 1);
    CHECK(ms_morgen(&k, &stand, 2) == 0 && ms_morgen(&k, &stand, 3) == B(MS_MUT));
    // Ohne Karte weiß er nichts, und es gibt keinen Tag.
    kb_abt_wissen_t w;
    memset(&w, 0xFF, sizeof(w));
    kb_abt_wissen_vor(&stand, NULL, 3, &w);
    CHECK(!kb_abt_weiss(&w, MS_MUT) && kb_abt_naechste_folge(&stand, NULL) == -1);

    // --- Dieselbe Karte, beschädigt: Die Tabelle der Staffeln passt nicht ---
    static uint8_t kopie[sizeof(m.k.d)];
    static kb_abt_karte_t v;
    const uint8_t null[] = { 0, 0 };
    const uint8_t vier[] = { 4, 0 };
    const uint8_t zwei[] = { 2, 0 };
    const uint8_t fremdes_wort[] = { MS_WOERTER, 0 };
    const uint8_t fast_kein[] = { 0xFE, 0xFF };
    const uint8_t fremdes_stueck[] = { MS_STUECKE, 0 };
    CHECK(oeffne_mit(&m.k, m.anzahl, null, 2, &v, kopie) == KB_ABT_KAPUTT);          // keine Staffel
    CHECK(oeffne_mit(&m.k, m.anzahl, zwei, 2, &v, kopie) == KB_ABT_KAPUTT);          // Tag 6 gehört zu keiner
    CHECK(oeffne_mit(&m.k, m.anzahl, vier, 2, &v, kopie) == KB_ABT_KAPUTT);          // eine mehr, als dasteht
    CHECK(oeffne_mit(&m.k, m.staffel[0], vier, 2, &v, kopie) == KB_ABT_KAPUTT);      // ein Tag zu viel
    CHECK(oeffne_mit(&m.k, m.staffel[0], zwei, 2, &v, kopie) == KB_ABT_KAPUTT);      // ein Tag zu wenig
    CHECK(oeffne_mit(&m.k, m.staffel[0] + 2, fremdes_wort, 2, &v, kopie) == KB_ABT_KAPUTT);
    CHECK(oeffne_mit(&m.k, m.staffel[0] + 2, fast_kein, 2, &v, kopie) == KB_ABT_KAPUTT);
    CHECK(oeffne_mit(&m.k, m.staffel[1] + 6, fremdes_wort, 2, &v, kopie) == KB_ABT_KAPUTT);
    CHECK(oeffne_mit(&m.k, m.staffel[1] + 8, fremdes_wort, 2, &v, kopie) == KB_ABT_KAPUTT);
    CHECK(oeffne_mit(&m.k, m.staffel[0] + 6, fast_kein, 2, &v, kopie) == KB_ABT_KAPUTT);    // behält mehr, als dasteht
    CHECK(oeffne_mit(&m.k, m.staffel[0] + 8, fremdes_wort, 2, &v, kopie) == KB_ABT_KAPUTT); // behält ein Wort, das es nicht gibt
    CHECK(oeffne_mit(&m.k, m.staffel[0] + 16, fremdes_stueck, 2, &v, kopie) == KB_ABT_KAPUTT);
    // Ohne das Wort des Siegs kommt der letzte Tag nie wieder: Nach Tag 3 geht es ohne Sieg weiter.
    const uint8_t kein[] = { 0xFF, 0xFF };
    CHECK(oeffne_mit(&m.k, m.staffel[0] + 2, kein, 2, &v, kopie) == KB_ABT_OK);
    kb_abt_stand_leer(&stand);
    stand.gespielt = 7u;
    CHECK(kb_abt_naechste_folge(&stand, &v) == 3 && kb_abt_naechste_folge(&stand, &k) == 2);

    unsigned abgelehnt = 0;
    unsigned angenommen = 0;
    beschaedige(m.k.d, m.k.len, &abgelehnt, &angenommen);
    CHECK(abgelehnt > m.k.len);
    for (unsigned muster = 0; muster < 28; muster++) {
        CHECK(spiele_alles(&k, muster) > 0);
    }

    // Eine Staffel ohne Tag: Nach ihr hinge das Gerät am letzten Tag der Staffel davor.
    static ms_staffel_t eigene[KB_ABT_MAX_FOLGEN];
    eigene[0] = eigene[1] = eigene[2] = MS_STAFFELN[0];
    ms_baue(&m, eigene, 3);
    CHECK(kb_abt_oeffne(&k, m.k.d, m.k.len) == KB_ABT_OK);
    eigene[1].tage = 0;
    ms_baue(&m, eigene, 3);
    CHECK(kb_abt_oeffne(&k, m.k.d, m.k.len) == KB_ABT_KAPUTT);

    // So viele Dinge, wie erlaubt sind, nennt der Erzähler alle. Eins mehr passte nicht in seine Schlange.
    eigene[0].n_dinge = KB_ABT_MAX_DABEI + 1;
    unsigned alle_dinge = 0;
    for (uint16_t i = 0; i <= KB_ABT_MAX_DABEI; i++) {
        eigene[0].dinge[i][0] = MS_PFERD;
        eigene[0].dinge[i][1] = MS_FRAGE + 1 + i;
        alle_dinge |= i < KB_ABT_MAX_DABEI ? B(MS_FRAGE + 1 + i) : 0;
    }
    ms_baue(&m, eigene, 1);
    CHECK(kb_abt_oeffne(&k, m.k.d, m.k.len) == KB_ABT_KAPUTT);
    eigene[0].n_dinge = KB_ABT_MAX_DABEI;
    ms_baue(&m, eigene, 1);
    CHECK(kb_abt_oeffne(&k, m.k.d, m.k.len) == KB_ABT_OK);
    kb_abt_stand_leer(&stand);
    CHECK(ms_spiele(&k, &stand, 0, KB_ABT_SCHWERT, &dinge) == 1 && dinge == 0);
    CHECK(ms_spiele(&k, &stand, 1, KB_ABT_LATERNE, &dinge) == 2 && dinge == alle_dinge);

    // Die größte Karte: 32 Tage, in acht Staffeln zu vier Tagen (jede bringt "pferd" mit) und in 32 Staffeln.
    for (unsigned i = 0; i < KB_ABT_MAX_FOLGEN; i++) {
        eigene[i] = MS_STAFFELN[1];
        eigene[i].tage = 1;
    }
    ms_baue(&m, eigene, KB_ABT_MAX_FOLGEN);
    CHECK(kb_abt_oeffne(&k, m.k.d, m.k.len) == KB_ABT_OK && k.n_folgen == KB_ABT_MAX_FOLGEN && k.n_staffeln == KB_ABT_MAX_FOLGEN);
    for (unsigned i = 0; i < 8; i++) {
        eigene[i].tage = 4;
    }
    ms_baue(&m, eigene, 8);
    CHECK(kb_abt_oeffne(&k, m.k.d, m.k.len) == KB_ABT_OK && k.n_folgen == KB_ABT_MAX_FOLGEN && k.n_staffeln == 8);
    kb_abt_stand_leer(&stand);
    for (uint16_t f = 0; f < k.n_folgen; f++) {
        CHECK(kb_abt_naechste_folge(&stand, &k) == f);
        stand.gespielt |= B(f);
        kb_abt_merke(&stand.tage[f], f % 4 == 1 ? MS_SIEG : MS_PFERD);
        kb_abt_merke(&stand.tage[f], MS_SEIL);
        CHECK(ms_morgen(&k, &stand, f) == ((f > 0 ? B(MS_PFERD) : 0) | (f % 4 > 0 ? B(MS_SEIL) : 0) | (f % 4 > 1 ? B(MS_SIEG) : 0)));
    }
    CHECK(kb_abt_naechste_folge(&stand, &k) == -1);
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

    // Namen, die die Stand-Datei nicht tragen kann: zwei gleiche Wörter, zwei gleiche Folgen, Leerzeichen,
    // Doppelpunkt, Zeilenende, Zeichen außerhalb von ASCII. Solche Karten lehnt das Gerät ab (seit 22.12.2026).
    CHECK(kb_abt_oeffne(&karte, gut, len) == KB_ABT_OK);
    CHECK(karte.n_woerter >= 2 && karte.n_folgen >= 2); // die echte Staffel hat beides
    if (karte.n_woerter >= 2 && karte.n_folgen >= 2) {
        const size_t wort0 = (size_t)((const uint8_t *)kb_abt_wort(&karte, 0) - gut);
        const size_t wort1 = (size_t)((const uint8_t *)kb_abt_wort(&karte, 1) - gut);
        const size_t folge0 = (size_t)((const uint8_t *)kb_abt_folge_id(&karte, 0) - gut);
        const size_t folge1 = (size_t)((const uint8_t *)kb_abt_folge_id(&karte, 1) - gut);
        uint8_t *kopie = malloc(len);
        static kb_abt_karte_t k2;
        memcpy(kopie, gut, len);
        memcpy(kopie + wort1, kopie + wort0, KB_ABT_WORT_LAENGE);
        CHECK(kb_abt_oeffne(&k2, kopie, len) == KB_ABT_KAPUTT); // zwei Wörter heißen gleich
        memcpy(kopie, gut, len);
        memcpy(kopie + folge1, kopie + folge0, KB_ABT_ID_LAENGE);
        CHECK(kb_abt_oeffne(&k2, kopie, len) == KB_ABT_KAPUTT); // zwei Folgen heißen gleich
        static const uint8_t verboten[] = { ' ', ':', '\n', '\r', '\t', 0x7f, 0x80, 0xff };
        for (size_t i = 0; i < sizeof(verboten); i++) {
            memcpy(kopie, gut, len);
            kopie[wort0] = verboten[i];
            CHECK(kb_abt_oeffne(&k2, kopie, len) == KB_ABT_KAPUTT);
            memcpy(kopie, gut, len);
            kopie[folge1 + 1] = verboten[i];
            CHECK(kb_abt_oeffne(&k2, kopie, len) == KB_ABT_KAPUTT);
        }
        // Ein anderer erlaubter Buchstabe an derselben Stelle ist in Ordnung: Die Prüfung trifft nur die Zeichen.
        memcpy(kopie, gut, len);
        kopie[folge1 + 1] = (uint8_t)(kopie[folge1 + 1] == '9' ? '8' : '9');
        CHECK(kb_abt_oeffne(&k2, kopie, len) == KB_ABT_OK);
        free(kopie);
    }

    unsigned abgelehnt = 0;
    unsigned angenommen = 0;
    beschaedige(gut, len, &abgelehnt, &angenommen);

    // Format 5 mit einer Karte, die es in den echten Folgen noch nicht gibt: Nachfrage und Gute Nacht.
    teste_format5();
    teste_staffeln();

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
