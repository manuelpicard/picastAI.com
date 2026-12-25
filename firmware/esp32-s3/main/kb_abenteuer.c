// Abenteuer-Folgen auf dem Grundgerät (Richtung C, Stufe 1). Erklärung und Format: kb_abenteuer.h und README.md.
// Ohne ESP-IDF und ohne malloc; auf dem Rechner getestet (test/test_abenteuer.c, abenteuer/karte.test.mjs).
#include "kb_abenteuer.h"

#include <string.h>

enum { ART_WEITER = 0, ART_WAHL = 1, ART_WEICHE = 2, ART_ENDE = 3, ART_TAKT = 4 };
// BED_GUTE_NACHT (seit Format 5): gilt genau dann, wenn der Tag im Gute-Nacht-Modus läuft. Ohne weitere Bytes.
enum { BED_WORT = 1, BED_NICHT = 2, BED_ALLE = 3, BED_EINS = 4, BED_ANZAHL = 5, BED_GUTE_NACHT = 6 };
enum { PH_TEXT = 0, PH_NACH_TEXT, PH_SCHLANGE, PH_WARTE, PH_FERTIG, PH_NOCHMAL, PH_TAKT };
enum { DANACH_WARTE = 0, DANACH_OHNE_WAHL, DANACH_NACH_TEXT };
// Seit Format 6: 5 = KI-Hinweis am ersten Tag, 6 = KI-Hinweis an jedem anderen Tag (auf der Karte, seit 07.12.2026 nicht gesprochen).
// Seit Format 7: 7, 8, 9 = „Das rote Buch.“, „Das blaue Buch.“, „Das gelbe Buch.“ (eigene Spielstände, kb_abt_buch_satz),
// 10 = der Satz des kleinen Menüs (kb_abt_menue_satz).
// Seit Format 8: 11 = „Drück noch einmal, dann tut er es.“ (nach der Ansage eines ersten Drucks), 12 = der Hinweis auf
// das Menü am Ende von Tag 1 und 2 (kb_abt_menue_hinweis_satz).
// Seit Format 9: 13 = „In diesem Buch ist kein neuer Tag da.“ (kb_abt_kein_neuer_tag_satz), wenn das Kind die
// Erzähltaste drückt und es im Buch keinen neuen Tag gibt.
// Format 10: STAFFEL.KB wie in Format 9; neu ist, wo Tondateien und Stand auf der Karte liegen (kb_karte.h).
// Format 11: mehrere Staffeln auf einer Karte. Wo bisher die Liste „Was Kunibert dabeihat“ stand, steht jetzt eine
// Tabelle der Staffeln (staffel_t unten); jede hat ihre eigene Liste.
// Format 12: In dieser Tabelle steht je Staffel dazu, welche Wörter Kunibert behält, wenn ihr letzter Tag wiederkommt.
enum { FEST_KUNIBERT = 3, FEST_DABEI = 4, FEST_BUCH = 7, FEST_MENUE = 10, FEST_ZWEITER_DRUCK = 11, FEST_MENUE_HINWEIS = 12, FEST_KEIN_NEUER_TAG = 13, N_FEST = 14 };

#define KOPF        16u
#define FOLGE_KOPF  (KB_ABT_ID_LAENGE + 8u)
#define MAX_TIEFE   8

static uint16_t rd16(const uint8_t *d, size_t o)
{
    return (uint16_t)(d[o] | (d[o + 1] << 8));
}

static uint32_t rd32(const uint8_t *d, size_t o)
{
    return (uint32_t)d[o] | ((uint32_t)d[o + 1] << 8) | ((uint32_t)d[o + 2] << 16) | ((uint32_t)d[o + 3] << 24);
}

bool kb_abt_weiss(const kb_abt_wissen_t *w, uint16_t wort)
{
    return wort < KB_ABT_MAX_WOERTER && ((w->bits[wort / 32] >> (wort % 32)) & 1u) != 0;
}

void kb_abt_merke(kb_abt_wissen_t *w, uint16_t wort)
{
    if (wort < KB_ABT_MAX_WOERTER) {
        w->bits[wort / 32] |= (uint32_t)1 << (wort % 32);
    }
}

static void vereinige(kb_abt_wissen_t *ziel, const kb_abt_wissen_t *dazu)
{
    for (size_t i = 0; i < KB_ABT_MAX_WOERTER / 32; i++) {
        ziel->bits[i] |= dazu->bits[i];
    }
}

// --- Prüfen: Ein Leser, der nie über das Ende hinausliest und sich merkt, ob etwas nicht stimmte. ---

typedef struct {
    const uint8_t *d;
    size_t len;
    size_t pos;
    bool ok;
} leser_t;

static uint32_t lies(leser_t *r, size_t n)
{
    if (!r->ok || n > r->len - r->pos) {
        r->ok = false;
        return 0;
    }
    uint32_t v = n == 1 ? r->d[r->pos] : n == 2 ? rd16(r->d, r->pos) : rd32(r->d, r->pos);
    r->pos += n;
    return v;
}

static void verlange(leser_t *r, bool bedingung)
{
    if (!bedingung) {
        r->ok = false;
    }
}

/**
 * mit_modus: Darf diese Bedingung nach dem Gute-Nacht-Modus fragen (BED_GUTE_NACHT)? Nur die Bedingung eines Absatzes
 * darf es. In einer Weiche und bei „Was Kunibert dabeihat“ ist es ein Fehler der Karte: Die Wege hängen nie vom Modus ab.
 */
static void pruefe_bedingung(leser_t *r, uint16_t n_woerter, int tiefe, bool mit_modus)
{
    if (tiefe > MAX_TIEFE) {
        r->ok = false;
        return;
    }
    uint32_t code = lies(r, 1);
    if (code == BED_WORT) {
        verlange(r, lies(r, 2) < n_woerter);
    } else if (code == BED_GUTE_NACHT) {
        verlange(r, mit_modus);
    } else if (code == BED_NICHT) {
        pruefe_bedingung(r, n_woerter, tiefe + 1, mit_modus);
    } else if (code == BED_ALLE || code == BED_EINS || code == BED_ANZAHL) {
        if (code == BED_ANZAHL) {
            lies(r, 1);
        }
        uint32_t n = lies(r, 1);
        verlange(r, n > 0);
        for (uint32_t i = 0; i < n && r->ok; i++) {
            pruefe_bedingung(r, n_woerter, tiefe + 1, mit_modus);
        }
    } else {
        r->ok = false;
    }
}

/** Eine Bedingung mit Längenangabe davor. Rückgabe: ihre Länge (0 = keine Bedingung). */
static uint32_t pruefe_mit_laenge(leser_t *r, uint16_t n_woerter, bool mit_modus)
{
    uint32_t laenge = lies(r, 1);
    size_t anfang = r->pos;
    if (laenge > 0) {
        pruefe_bedingung(r, n_woerter, 0, mit_modus);
        verlange(r, r->pos - anfang == laenge);
    }
    return laenge;
}

static void pruefe_woerter(leser_t *r, uint32_t n, uint16_t n_woerter)
{
    for (uint32_t i = 0; i < n && r->ok; i++) {
        verlange(r, lies(r, 2) < n_woerter);
    }
}

static void pruefe_knoten(leser_t *r, const kb_abt_karte_t *k, uint16_t n_knoten)
{
    uint32_t art = lies(r, 1);
    uint32_t n_absaetze = lies(r, 1);
    uint32_t n_merkt = lies(r, 1);
    uint32_t n_wege = lies(r, 1);
    pruefe_woerter(r, n_merkt, k->n_woerter);
    for (uint32_t a = 0; a < n_absaetze && r->ok; a++) {
        pruefe_mit_laenge(r, k->n_woerter, true); // nur hier darf eine Bedingung nach dem Gute-Nacht-Modus fragen
        uint32_t klang = lies(r, 2);
        verlange(r, klang == KB_ABT_KEIN || klang < k->n_klaenge);
        uint32_t n = lies(r, 1);
        for (uint32_t i = 0; i < n && r->ok; i++) {
            verlange(r, lies(r, 2) < k->n_stuecke);
        }
    }
    if (art == ART_WEITER) {
        verlange(r, n_wege == 1 && lies(r, 2) < n_knoten);
    } else if (art == ART_WAHL) {
        verlange(r, n_wege == KB_ABT_TASTEN && lies(r, 2) < k->n_stuecke);
        uint32_t ohne_wahl = lies(r, 1);
        uint32_t maske = lies(r, 1);
        // Mindestens zwei Tasten, und die Taste für "niemand drückt" ist eine davon.
        verlange(r, ohne_wahl < KB_ABT_TASTEN && maske < 8 && (maske & (maske - 1)) != 0 && ((maske >> ohne_wahl) & 1u) != 0);
        for (uint32_t t = 0; t < KB_ABT_TASTEN && r->ok; t++) {
            uint32_t sagt = lies(r, 2);
            uint32_t ziel = lies(r, 2);
            uint32_t n = lies(r, 1);
            if ((maske >> t) & 1u) {
                verlange(r, sagt < k->n_stuecke && ziel < n_knoten);
            } else {
                verlange(r, n == 0);
            }
            pruefe_woerter(r, n, k->n_woerter);
        }
        // Niemand drückt: wie eine vierte Taste. Ihre „Ansage“ ist seit Format 5 die Nachfrage (KB_ABT_KEIN: Die Frage
        // kommt noch einmal). Ziel KB_ABT_KEIN heißt: Diese Wahl hat keinen Weg des Abwartens.
        uint32_t sagt = lies(r, 2);
        uint32_t ziel = lies(r, 2);
        uint32_t n = lies(r, 1);
        verlange(r, (sagt == KB_ABT_KEIN || sagt < k->n_stuecke) && (ziel == KB_ABT_KEIN ? n == 0 : ziel < n_knoten));
        pruefe_woerter(r, n, k->n_woerter);
    } else if (art == ART_TAKT) {
        // Frage, zwei Absätze ohne Bedingung (vorher, Fenster), drei verschiedene Ziele.
        verlange(r, n_wege == 3 && lies(r, 2) < k->n_stuecke);
        for (int a = 0; a < 2 && r->ok; a++) {
            verlange(r, pruefe_mit_laenge(r, k->n_woerter, false) == 0);
            uint32_t klang = lies(r, 2);
            verlange(r, klang == KB_ABT_KEIN || klang < k->n_klaenge);
            uint32_t n = lies(r, 1);
            for (uint32_t i = 0; i < n && r->ok; i++) {
                verlange(r, lies(r, 2) < k->n_stuecke);
            }
        }
        uint32_t frueh = lies(r, 2), ziel = lies(r, 2), weiter = lies(r, 2);
        verlange(r, frueh < n_knoten && ziel < n_knoten && weiter < n_knoten && frueh != ziel && ziel != weiter && frueh != weiter);
    } else if (art == ART_WEICHE) {
        verlange(r, n_wege >= 2);
        for (uint32_t w = 0; w < n_wege && r->ok; w++) {
            uint32_t laenge = pruefe_mit_laenge(r, k->n_woerter, false);
            // Der letzte Weg gilt immer, alle davor haben eine Bedingung.
            verlange(r, (laenge == 0) == (w == n_wege - 1) && lies(r, 2) < n_knoten);
        }
    } else {
        verlange(r, art == ART_ENDE && n_wege == 0);
    }
}

static size_t folge_ort(const kb_abt_karte_t *k, uint16_t folge)
{
    return rd32(k->d, KOPF + 2u * N_FEST + 4u * folge);
}

static size_t woerter_ort(const kb_abt_karte_t *k)
{
    return KOPF + 2u * N_FEST + 4u * k->n_folgen;
}

/** Hinter den Namen der Wörter (seit Format 11): 2 Byte Zahl der Staffeln, dann je Staffel ein Eintrag (staffel_lesen). */
static size_t staffeln_ort(const kb_abt_karte_t *k)
{
    return woerter_ort(k) + (size_t)KB_ABT_WORT_LAENGE * k->n_woerter;
}

/** Eine Staffel auf der Karte. */
typedef struct {
    uint16_t von;     /**< ihr erster Tag */
    uint16_t bis;     /**< der Tag nach ihrem letzten */
    uint16_t sieg;    /**< Das Wort des Siegs: Ohne es kommt der letzte Tag wieder. KB_ABT_KEIN: Er kommt nie wieder. */
    uint16_t n_mit;   /**< so viele Wörter kann Kunibert aus der Staffel davor mitbringen */
    size_t mit;       /**< Ort dieser Wörter, je 2 Byte */
    uint16_t n_behalten; /**< so viele Wörter behält Kunibert, wenn der letzte Tag wiederkommt (Format 12) */
    size_t behalten;  /**< Ort dieser Wörter, je 2 Byte */
    uint16_t n_dabei; /**< Dinge für „Was Kunibert dabeihat“ */
    size_t dabei;     /**< Ort der Dinge: je Ding eine Bedingung mit Länge und 2 Byte Tonstück */
} staffel_t;

/**
 * Liest den Eintrag einer Staffel am Ort o: Zahl ihrer Tage, Wort des Siegs, Zahl der mitgebrachten Wörter und diese
 * Wörter, Zahl der Dinge (je 2 Byte) und die Dinge. von ist ihr erster Tag. Rückgabe: der Ort hinter dem Eintrag.
 */
static size_t staffel_lesen(const kb_abt_karte_t *k, size_t o, uint16_t von, staffel_t *st)
{
    const uint8_t *d = k->d;
    st->von = von;
    st->bis = (uint16_t)(von + rd16(d, o));
    st->sieg = rd16(d, o + 2);
    st->n_mit = rd16(d, o + 4);
    st->mit = o + 6;
    o = st->mit + 2u * st->n_mit;
    st->n_behalten = rd16(d, o);
    st->behalten = o + 2;
    o = st->behalten + 2u * st->n_behalten;
    st->n_dabei = rd16(d, o);
    st->dabei = o + 2;
    o = st->dabei;
    for (uint16_t i = 0; i < st->n_dabei; i++) {
        o += 1u + d[o] + 2u;
    }
    return o;
}

static uint16_t n_knoten_von(const kb_abt_karte_t *k, uint16_t folge)
{
    return rd16(k->d, folge_ort(k, folge) + KB_ABT_ID_LAENGE);
}

static size_t knoten_ort(const kb_abt_karte_t *k, uint16_t folge, uint16_t knoten)
{
    return rd32(k->d, folge_ort(k, folge) + FOLGE_KOPF + 4u * knoten);
}

/** Zahl der Rückblick-Sätze (Format 6: das Byte hinter "freigegeben"). */
static uint8_t n_rueckblick_von(const kb_abt_karte_t *k, uint16_t folge)
{
    return k->d[folge_ort(k, folge) + KB_ABT_ID_LAENGE + 5];
}

/** Die Rückblick-Sätze stehen hinter der Tabelle der Knoten, je 2 Byte. */
static size_t rueckblick_ort(const kb_abt_karte_t *k, uint16_t folge)
{
    return folge_ort(k, folge) + FOLGE_KOPF + 4u * n_knoten_von(k, folge);
}

/**
 * Ein Name auf der Karte (Wort oder Kennung einer Folge) in einem Feld fester Länge: nicht leer, mit Null am Ende,
 * nur sichtbare ASCII-Zeichen und kein Doppelpunkt. In der Stand-Datei trennen Doppelpunkt, Leerzeichen und
 * Zeilenende die Namen; ein Name mit einem dieser Zeichen käme beim Lesen nicht mehr heil an.
 */
static bool name_gueltig(const uint8_t *name, size_t laenge)
{
    if (name[0] == 0 || name[laenge - 1] != 0) {
        return false;
    }
    for (size_t i = 0; name[i] != 0; i++) {
        if (name[i] < 0x21 || name[i] > 0x7e || name[i] == ':') {
            return false;
        }
    }
    return true;
}

kb_abt_fehler_t kb_abt_oeffne(kb_abt_karte_t *k, const uint8_t *d, size_t len)
{
    memset(k, 0, sizeof(*k));
    if (d == NULL || len < KOPF || memcmp(d, "KBA1", 4) != 0) {
        return KB_ABT_KEINE_KARTE;
    }
    if (rd16(d, 4) != KB_ABT_FORMAT) {
        return KB_ABT_FORMAT_NEU;
    }
    k->d = d;
    k->len = len;
    k->n_folgen = rd16(d, 6);
    k->n_woerter = rd16(d, 8);
    k->n_stuecke = rd16(d, 10);
    k->n_klaenge = rd16(d, 12);
    leser_t r = { d, len, KOPF, true };
    verlange(&r, k->n_folgen >= 1 && k->n_folgen <= KB_ABT_MAX_FOLGEN && k->n_woerter <= KB_ABT_MAX_WOERTER && rd16(d, 14) == N_FEST);
    for (int i = 0; i < N_FEST; i++) {
        verlange(&r, lies(&r, 2) < k->n_stuecke);
    }
    size_t nach_woertern = staffeln_ort(k);
    verlange(&r, nach_woertern <= len);
    // Wörter und Kennungen der Folgen stehen als Text in der Stand-Datei (kb_abt_stand_schreibe). Darum gilt für
    // beide: nur sichtbare ASCII-Zeichen ohne Doppelpunkt, und kein Name zweimal. Sonst läse das Gerät nach dem
    // Ausschalten einen anderen Stand, als es geschrieben hat (gefunden am 22.12.2026 mit test/fuzz: eine beschädigte
    // Karte mit zwei gleichen Wörtern). abenteuer/karte.mjs baut nur Karten, die das einhalten.
    for (uint16_t w = 0; w < k->n_woerter && r.ok; w++) {
        const uint8_t *name = d + woerter_ort(k) + (size_t)KB_ABT_WORT_LAENGE * w;
        verlange(&r, name_gueltig(name, KB_ABT_WORT_LAENGE));
        for (uint16_t v = 0; v < w && r.ok; v++) {
            verlange(&r, strcmp((const char *)name, (const char *)(d + woerter_ort(k) + (size_t)KB_ABT_WORT_LAENGE * v)) != 0);
        }
    }
    if (r.ok) {
        // Format 11: Jede Staffel hat mindestens einen Tag, und jeder Tag gehört zu genau einer Staffel.
        r.pos = nach_woertern;
        k->n_staffeln = (uint16_t)lies(&r, 2);
        uint32_t tage = 0;
        for (uint16_t i = 0; i < k->n_staffeln && r.ok; i++) {
            uint32_t n_tage = lies(&r, 2);
            uint32_t sieg = lies(&r, 2);
            uint32_t n_mit = lies(&r, 2);
            verlange(&r, n_tage >= 1 && (sieg == KB_ABT_KEIN || sieg < k->n_woerter));
            tage += n_tage;
            pruefe_woerter(&r, n_mit, k->n_woerter);
            pruefe_woerter(&r, lies(&r, 2), k->n_woerter); // seit Format 12: was er behält
            uint32_t n_dabei = lies(&r, 2);
            verlange(&r, n_dabei <= KB_ABT_MAX_DABEI);
            for (uint32_t j = 0; j < n_dabei && r.ok; j++) {
                verlange(&r, pruefe_mit_laenge(&r, k->n_woerter, false) > 0 && lies(&r, 2) < k->n_stuecke);
            }
        }
        verlange(&r, tage == k->n_folgen);
    }
    size_t nach_tabellen = r.pos;
    for (uint16_t f = 0; f < k->n_folgen && r.ok; f++) {
        size_t ort = folge_ort(k, f);
        if (ort < nach_tabellen || ort > len || len - ort < FOLGE_KOPF) {
            r.ok = false;
            break;
        }
        uint16_t n_knoten = rd16(d, ort + KB_ABT_ID_LAENGE);
        uint8_t n_rueck = d[ort + KB_ABT_ID_LAENGE + 5];
        uint16_t titel = rd16(d, ort + KB_ABT_ID_LAENGE + 6);
        verlange(&r, name_gueltig(d + ort, KB_ABT_ID_LAENGE) && n_knoten >= 1 && rd16(d, ort + KB_ABT_ID_LAENGE + 2) < n_knoten);
        for (uint16_t g = 0; g < f && r.ok; g++) { // keine Kennung zweimal (die Folgen davor sind schon geprüft)
            verlange(&r, strcmp((const char *)(d + ort), (const char *)(d + folge_ort(k, g))) != 0);
        }
        // Format 6: Titel (oder KEIN) und höchstens KB_ABT_MAX_RUECKBLICK Rückblick-Sätze hinter der Tabelle.
        verlange(&r, (titel == KB_ABT_KEIN || titel < k->n_stuecke) && n_rueck <= KB_ABT_MAX_RUECKBLICK);
        verlange(&r, (len - ort - FOLGE_KOPF) / 4 >= n_knoten && len - ort - FOLGE_KOPF - 4u * n_knoten >= 2u * n_rueck);
        size_t nach_kopf = ort + FOLGE_KOPF + 4u * n_knoten + 2u * n_rueck;
        if (r.ok) {
            r.pos = ort + FOLGE_KOPF + 4u * n_knoten;
            for (uint8_t i = 0; i < n_rueck; i++) {
                verlange(&r, lies(&r, 2) < k->n_stuecke);
            }
        }
        for (uint16_t n = 0; n < n_knoten && r.ok; n++) {
            r.pos = knoten_ort(k, f, n);
            verlange(&r, r.pos >= nach_kopf && r.pos <= len);
            pruefe_knoten(&r, k, n_knoten);
        }
    }
    if (!r.ok) {
        memset(k, 0, sizeof(*k));
        return KB_ABT_KAPUTT;
    }
    return KB_ABT_OK;
}

const char *kb_abt_folge_id(const kb_abt_karte_t *k, uint16_t folge)
{
    return folge < k->n_folgen ? (const char *)(k->d + folge_ort(k, folge)) : "";
}

bool kb_abt_folge_freigegeben(const kb_abt_karte_t *k, uint16_t folge)
{
    return folge < k->n_folgen && k->d[folge_ort(k, folge) + KB_ABT_ID_LAENGE + 4] == 1;
}

const char *kb_abt_wort(const kb_abt_karte_t *k, uint16_t wort)
{
    return wort < k->n_woerter ? (const char *)(k->d + woerter_ort(k) + (size_t)KB_ABT_WORT_LAENGE * wort) : "";
}

// --- Laufen: Die Karte ist geprüft, darum wird hier ohne Grenzprüfung gelesen. ---

/**
 * Wertet eine Bedingung aus und rückt *pos hinter sie. Liest immer alle Teile, damit *pos stimmt.
 * gute_nacht: Läuft der Tag im Gute-Nacht-Modus? Danach fragt BED_GUTE_NACHT (wie "gute_nacht" in folge.mjs).
 */
static bool gilt(const uint8_t *d, size_t *pos, const kb_abt_wissen_t *w, bool gute_nacht)
{
    uint8_t code = d[(*pos)++];
    if (code == BED_WORT) {
        uint16_t wort = rd16(d, *pos);
        *pos += 2;
        return kb_abt_weiss(w, wort);
    }
    if (code == BED_GUTE_NACHT) {
        return gute_nacht;
    }
    if (code == BED_NICHT) {
        return !gilt(d, pos, w, gute_nacht);
    }
    unsigned noetig = code == BED_ANZAHL ? d[(*pos)++] : 0;
    unsigned n = d[(*pos)++];
    unsigned wahr = 0;
    for (unsigned i = 0; i < n; i++) {
        wahr += gilt(d, pos, w, gute_nacht) ? 1u : 0u;
    }
    return code == BED_ALLE ? wahr == n : code == BED_EINS ? wahr > 0 : wahr >= noetig;
}

/** Eine Bedingung mit Längenangabe davor; ohne Bedingung gilt sie. Rückt *pos hinter sie. */
static bool gilt_mit_laenge(const uint8_t *d, size_t *pos, const kb_abt_wissen_t *w, bool gute_nacht)
{
    uint8_t laenge = d[(*pos)++];
    size_t p = *pos;
    *pos += laenge;
    return laenge == 0 || gilt(d, &p, w, gute_nacht);
}

void kb_abt_wissen(const kb_abt_lauf_t *l, kb_abt_wissen_t *aus)
{
    *aus = l->vorher;
    vereinige(aus, &l->heute);
}

static void betrete(kb_abt_lauf_t *l, uint16_t knoten)
{
    const uint8_t *d = l->k->d;
    size_t o = knoten_ort(l->k, l->folge, knoten);
    l->knoten = knoten;
    l->vorgemerkt = -1;
    l->still = 0;
    for (unsigned i = 0; i < d[o + 2]; i++) {
        kb_abt_merke(&l->heute, rd16(d, o + 4 + 2u * i));
    }
    l->absatz_rest = d[o + 1];
    l->stueck_rest = 0;
    l->letzter = 0;
    l->an_wahl = false;
    l->takt_teil = 0;
    l->takt_stand = 0;
    l->pos = (uint32_t)(o + 4 + 2u * d[o + 2]);
    l->phase = PH_TEXT;
}

bool kb_abt_beginne(kb_abt_lauf_t *l, const kb_abt_karte_t *k, uint16_t folge, const kb_abt_wissen_t *vorher,
                    uint8_t spieler, bool gute_nacht)
{
    memset(l, 0, sizeof(*l));
    if (k == NULL || k->d == NULL || folge >= k->n_folgen) {
        l->phase = PH_FERTIG;
        return false;
    }
    l->k = k;
    l->folge = folge;
    if (vorher != NULL) {
        l->vorher = *vorher;
    }
    l->spieler = spieler < 1 ? 1 : spieler > KB_ABT_TASTEN ? KB_ABT_TASTEN : spieler;
    l->gute_nacht = gute_nacht;
    betrete(l, rd16(k->d, folge_ort(k, folge) + KB_ABT_ID_LAENGE + 2));
    // Der KI-Hinweis steht als fester Satz auf der Karte (Format 6), wird aber nicht gesprochen (Wort des Betreibers,
    // 07.12.2026, 17:44: „der KI hinweis soll weg. es lähmt die erzähler athmosphäre“). Hinweis für Erwachsene:
    // KUNIBERT/KI-HINWEIS.TXT, Packung, Anleitung.
    return true;
}

/** Eine Taste der Wahl im Knoten, dessen Schluss bei "schluss" beginnt. *merkt zeigt auf ihre Wörter. */
static void wahl_taste(const uint8_t *d, size_t schluss, uint8_t taste, uint16_t *sagt, uint16_t *ziel, size_t *merkt, uint8_t *n_merkt)
{
    size_t p = schluss + 4;
    for (uint8_t t = 0; t < taste; t++) {
        p += 5u + 2u * d[p + 4];
    }
    *sagt = rd16(d, p);
    *ziel = rd16(d, p + 2);
    *n_merkt = d[p + 4];
    *merkt = p + 5;
}

static void sage(kb_abt_lauf_t *l, uint16_t stueck, uint8_t danach)
{
    l->schlange[0] = stueck;
    l->schlange_n = 1;
    l->schlange_i = 0;
    l->danach = danach;
    l->phase = PH_SCHLANGE;
}

static void entscheide(kb_abt_lauf_t *l, uint8_t taste)
{
    const uint8_t *d = l->k->d;
    uint16_t sagt, ziel;
    size_t merkt;
    uint8_t n_merkt;
    wahl_taste(d, l->pos, taste, &sagt, &ziel, &merkt, &n_merkt);
    for (unsigned i = 0; i < n_merkt; i++) {
        kb_abt_merke(&l->heute, rd16(d, merkt + 2u * i));
    }
    if (l->n_entscheidungen < KB_ABT_MAX_WEG) {
        l->weg[l->n_entscheidungen] = taste == KB_ABT_WARTEN ? KB_ABT_WEG_WARTEN : taste;
    }
    l->n_entscheidungen++;
    betrete(l, ziel);
}

/** Orte im Schluss eines Takts: Absatz „vorher“, Absatz „Fenster“, die drei Ziele. */
static size_t takt_vorher(const kb_abt_lauf_t *l)
{
    return l->pos + 2u;
}

static size_t takt_fenster(const kb_abt_lauf_t *l)
{
    size_t v = takt_vorher(l);
    return v + 4u + 2u * l->k->d[v + 3];
}

static size_t takt_ziele(const kb_abt_lauf_t *l)
{
    size_t f = takt_fenster(l);
    return f + 4u + 2u * l->k->d[f + 3];
}

/** Ein Takt ist entschieden: 0 zu früh, 1 im Takt, 2 abgewartet. Zählt als Entscheidung (wie in folge.mjs). */
static void takt_entscheide(kb_abt_lauf_t *l, uint8_t ausgang)
{
    if (l->n_entscheidungen < KB_ABT_MAX_WEG) {
        l->weg[l->n_entscheidungen] = (uint8_t)(KB_ABT_TASTEN + ausgang);
    }
    l->n_entscheidungen++;
    betrete(l, rd16(l->k->d, takt_ziele(l) + 2u * ausgang));
}

kb_abt_schritt_t kb_abt_naechstes(kb_abt_lauf_t *l)
{
    kb_abt_schritt_t s = { KB_ABT_ENDE, 0, 0, -1, 0 };
    if (l->k == NULL) {
        return s;
    }
    const uint8_t *d = l->k->d;
    unsigned wechsel = 0;
    for (;;) {
        if (l->phase == PH_TEXT) {
            if (l->stueck_rest > 0) {
                s.art = KB_ABT_TON;
                s.nummer = rd16(d, l->stueck_pos);
                l->stueck_pos += 2;
                l->stueck_rest--;
                return s;
            }
            if (l->absatz_rest == 0) {
                l->phase = PH_NACH_TEXT;
                continue;
            }
            kb_abt_wissen_t w;
            kb_abt_wissen(l, &w);
            size_t p = l->pos;
            bool erzaehlt = gilt_mit_laenge(d, &p, &w, l->gute_nacht); // ein Absatz kann am Gute-Nacht-Modus hängen
            uint16_t klang = rd16(d, p);
            uint8_t n = d[p + 2];
            l->pos = (uint32_t)(p + 3 + 2u * n);
            l->absatz_rest--;
            if (!erzaehlt) {
                continue;
            }
            l->letzter = (uint32_t)p;
            l->stueck_pos = (uint32_t)(p + 3);
            l->stueck_rest = n;
            if (klang != KB_ABT_KEIN) {
                s.art = KB_ABT_KLANG;
                s.nummer = klang;
                return s;
            }
        } else if (l->phase == PH_NACH_TEXT) {
            size_t o = knoten_ort(l->k, l->folge, l->knoten);
            uint8_t art = d[o];
            if (art == ART_ENDE) {
                l->phase = PH_FERTIG;
                continue;
            }
            if (art == ART_TAKT) {
                l->phase = PH_TAKT;
                l->takt_teil = 0;
                continue;
            }
            if (art == ART_WAHL) {
                // Bei mehreren Kindern sagt der Erzähler zuerst, wer entscheidet: reihum Schwert, Schild, Laterne.
                l->schlange_n = 0;
                if (l->spieler > 1) {
                    l->schlange[l->schlange_n++] = rd16(d, KOPF + 2u * (l->n_entscheidungen % KB_ABT_TASTEN));
                }
                l->schlange[l->schlange_n++] = rd16(d, l->pos);
                l->schlange_i = 0;
                l->danach = DANACH_WARTE;
                l->phase = PH_SCHLANGE;
                l->an_wahl = !l->gute_nacht;
                continue;
            }
            // Weiter oder Weiche. Mehr Wechsel ohne Ton, als es Knoten gibt, hieße: Die Karte hat einen Kreis.
            if (++wechsel > n_knoten_von(l->k, l->folge)) {
                l->fehler = true;
                l->phase = PH_FERTIG;
                continue;
            }
            size_t p = l->pos;
            if (art == ART_WEICHE) {
                kb_abt_wissen_t w;
                kb_abt_wissen(l, &w);
                // Der erste Weg, dessen Bedingung gilt; der letzte hat keine und gilt sonst. Der Weg hängt nie am
                // Gute-Nacht-Modus (kb_abt_oeffne lehnt eine solche Karte ab), darum hier immer "false".
                while (!gilt_mit_laenge(d, &p, &w, false)) {
                    p += 2;
                }
            }
            betrete(l, rd16(d, p));
        } else if (l->phase == PH_SCHLANGE) {
            if (l->schlange_i < l->schlange_n) {
                s.art = KB_ABT_TON;
                s.nummer = l->schlange[l->schlange_i++];
                return s;
            }
            if (l->danach == DANACH_NACH_TEXT) {
                l->phase = PH_NACH_TEXT;
            } else if (l->danach == DANACH_OHNE_WAHL) {
                entscheide(l, d[l->pos + 2]);
            } else if (l->gute_nacht) {
                sage(l, rd16(d, KOPF + 2u * FEST_KUNIBERT), DANACH_OHNE_WAHL);
            } else {
                l->phase = PH_WARTE;
            }
        } else if (l->phase == PH_NOCHMAL) {
            // Der letzte Absatz noch einmal: erst sein Klang, dann seine Stücke; danach geht es wie nach dem Text weiter.
            uint16_t klang = rd16(d, l->letzter);
            l->stueck_pos = l->letzter + 3;
            l->stueck_rest = d[l->letzter + 2];
            l->absatz_rest = 0;
            l->phase = PH_TEXT;
            if (klang != KB_ABT_KEIN) {
                s.art = KB_ABT_KLANG;
                s.nummer = klang;
                return s;
            }
        } else if (l->phase == PH_TAKT) {
            // 0 Frage, 1 Klang vorher, 2 Stücke vorher, 3 Klang Fenster, 4 Stücke Fenster, 5 niemand hat gedrückt.
            uint8_t teil = l->takt_teil;
            if (teil == 0) {
                l->takt_teil = 1;
                l->takt_stand = KB_ABT_TAKT_FRUEH;
                s.art = KB_ABT_TON;
                s.nummer = rd16(d, l->pos);
                s.takt = l->takt_stand;
                return s;
            }
            if (teil == 1 || teil == 3) {
                size_t a = teil == 1 ? takt_vorher(l) : takt_fenster(l);
                uint16_t klang = rd16(d, a + 1);
                l->stueck_pos = (uint32_t)(a + 4);
                l->stueck_rest = d[a + 3];
                l->takt_teil = (uint8_t)(teil + 1);
                l->takt_stand = teil == 1 ? KB_ABT_TAKT_FRUEH : KB_ABT_TAKT_FENSTER;
                if (klang != KB_ABT_KEIN) {
                    s.art = KB_ABT_KLANG;
                    s.nummer = klang;
                    s.takt = l->takt_stand;
                    return s;
                }
                continue;
            }
            if (teil == 2 || teil == 4) {
                if (l->stueck_rest > 0) {
                    s.art = KB_ABT_TON;
                    s.nummer = rd16(d, l->stueck_pos);
                    s.takt = l->takt_stand;
                    l->stueck_pos += 2;
                    l->stueck_rest--;
                    return s;
                }
                l->takt_teil = (uint8_t)(teil + 1);
                continue;
            }
            takt_entscheide(l, 2);
        } else if (l->phase == PH_WARTE) {
            s.art = KB_ABT_WARTE;
            s.tasten = d[l->pos + 3];
            s.vorgemerkt = l->vorgemerkt;
            return s;
        } else {
            return s;
        }
    }
}

/**
 * Steht gerade eine Wahl an, bei der eine Taste etwas bewirkt? Auch während Frage, Ansage, „Noch einmal“ oder
 * „Was Kunibert dabeihat“ noch laufen, nicht mehr, sobald Kunibert selbst entscheidet.
 */
static bool wahl_offen(const kb_abt_lauf_t *l)
{
    return l->k != NULL && l->an_wahl && l->phase != PH_FERTIG && !(l->phase == PH_SCHLANGE && l->danach == DANACH_OHNE_WAHL);
}

kb_abt_druck_t kb_abt_taste(kb_abt_lauf_t *l, uint8_t taste)
{
    if (l->k != NULL && l->phase == PH_TAKT && l->takt_stand != 0 && taste < KB_ABT_TASTEN) {
        takt_entscheide(l, l->takt_stand == KB_ABT_TAKT_FENSTER ? 1 : 0);
        return KB_ABT_ENTSCHIEDEN;
    }
    if (!wahl_offen(l) || taste >= KB_ABT_TASTEN || ((l->k->d[l->pos + 3] >> taste) & 1u) == 0) {
        return KB_ABT_NICHTS;
    }
    if (l->vorgemerkt == (int8_t)taste) {
        l->bestaetigt = true;
        entscheide(l, taste);
        return KB_ABT_ENTSCHIEDEN;
    }
    uint16_t sagt, ziel;
    size_t merkt;
    uint8_t n_merkt;
    wahl_taste(l->k->d, l->pos, taste, &sagt, &ziel, &merkt, &n_merkt);
    l->vorgemerkt = (int8_t)taste;
    sage(l, sagt, DANACH_WARTE);
    if (!l->bestaetigt) {
        // Seit Format 8: Bis heute eine Wahl bestätigt ist, erklärt der Erzähler den zweiten Druck.
        l->schlange[l->schlange_n++] = rd16(l->k->d, KOPF + 2u * FEST_ZWEITER_DRUCK);
    }
    return KB_ABT_ANSAGE;
}

void kb_abt_niemand(kb_abt_lauf_t *l)
{
    if (l->k == NULL || l->phase != PH_WARTE) {
        return;
    }
    uint16_t sagt, ziel;
    size_t merkt;
    uint8_t n_merkt;
    wahl_taste(l->k->d, l->pos, KB_ABT_WARTEN, &sagt, &ziel, &merkt, &n_merkt);
    if (l->still == 0) {
        // Beim ersten Mal: die Nachfrage dieser Wahl; hat sie keine, die Frage noch einmal (wie nachfrage() in folge.mjs).
        l->still = 1;
        sage(l, sagt != KB_ABT_KEIN ? sagt : rd16(l->k->d, l->pos), DANACH_WARTE);
        return;
    }
    if (l->vorgemerkt >= 0) {
        // Eine Taste ist einmal gedrückt, aber nicht bestätigt: Das Kind hat gezeigt, was es will. Kunibert nimmt sie
        // wie nach einem zweiten Druck (ohneDruck in folge.mjs mit vorgemerkt).
        entscheide(l, (uint8_t)l->vorgemerkt);
    } else if (ziel != KB_ABT_KEIN) {
        entscheide(l, KB_ABT_WARTEN); // Kunibert wartet ab: Der Knoten des Abwartens erzählt es
    } else {
        sage(l, rd16(l->k->d, KOPF + 2u * FEST_KUNIBERT), DANACH_OHNE_WAHL);
    }
}

bool kb_abt_nochmal(kb_abt_lauf_t *l)
{
    if (!wahl_offen(l)) {
        return false;
    }
    l->vorgemerkt = -1;
    l->phase = l->letzter != 0 ? PH_NOCHMAL : PH_NACH_TEXT;
    return true;
}

uint8_t kb_abt_wahl_tasten(const kb_abt_lauf_t *l)
{
    if (l->k != NULL && l->phase == PH_TAKT && l->takt_stand != 0) {
        return 0;
    }
    return wahl_offen(l) ? (uint8_t)(l->k->d[l->pos + 3] & 0x07u) : 0;
}

bool kb_abt_dabei(kb_abt_lauf_t *l)
{
    if (!wahl_offen(l)) {
        return false;
    }
    const uint8_t *d = l->k->d;
    kb_abt_wissen_t w;
    kb_abt_wissen(l, &w);
    l->vorgemerkt = -1;
    l->schlange_n = 0;
    l->schlange[l->schlange_n++] = rd16(d, KOPF + 2u * FEST_DABEI);
    // Die Dinge der Staffel, in der dieser Tag liegt.
    staffel_t st;
    size_t o = staffel_lesen(l->k, staffeln_ort(l->k) + 2, 0, &st);
    while (l->folge >= st.bis) {
        o = staffel_lesen(l->k, o, st.bis, &st);
    }
    size_t p = st.dabei;
    for (uint16_t i = 0; i < st.n_dabei; i++) {
        bool gilt_hier = gilt_mit_laenge(d, &p, &w, false); // Dinge hängen nie am Gute-Nacht-Modus
        if (gilt_hier) {
            l->schlange[l->schlange_n++] = rd16(d, p);
        }
        p += 2;
    }
    // Danach wie nach dem Text: wer entscheidet (bei mehreren Kindern) und die Frage, dann warten.
    l->danach = DANACH_NACH_TEXT;
    l->schlange_i = 0;
    l->phase = PH_SCHLANGE;
    return true;
}

// --- Stand ---

void kb_abt_stand_leer(kb_abt_stand_t *s)
{
    memset(s, 0, sizeof(*s));
}

static bool gespielt(const kb_abt_stand_t *s, uint16_t folge)
{
    return folge < KB_ABT_MAX_FOLGEN && ((s->gespielt >> folge) & 1u) != 0;
}

void kb_abt_wissen_vor(const kb_abt_stand_t *s, const kb_abt_karte_t *k, uint16_t folge, kb_abt_wissen_t *aus)
{
    memset(aus, 0, sizeof(*aus));
    if (k == NULL || k->d == NULL) {
        return;
    }
    size_t o = staffeln_ort(k) + 2;
    uint16_t f = 0;
    for (uint16_t i = 0; i < k->n_staffeln && f <= folge; i++) {
        staffel_t st;
        o = staffel_lesen(k, o, f, &st);
        // Am Anfang einer Staffel bleibt vom Wissen der Staffel davor nur, was in diese mitgeht.
        kb_abt_wissen_t mit;
        memset(&mit, 0, sizeof(mit));
        for (uint16_t w = 0; w < st.n_mit; w++) {
            uint16_t wort = rd16(k->d, st.mit + 2u * w);
            if (kb_abt_weiss(aus, wort)) {
                kb_abt_merke(&mit, wort);
            }
        }
        *aus = mit;
        for (; f < st.bis && f < folge; f++) {
            if (gespielt(s, f)) {
                vereinige(aus, &s->tage[f]);
            }
        }
        if (folge < st.bis) {
            return;
        }
    }
}

/**
 * Der letzte Tag einer Staffel ist ohne Sieg zu Ende und kommt darum wieder: Was Kunibert dort gelernt hat (Format 12;
 * behaltenWoerter in folge.mjs), kommt zum Tag davor. So weiß er es am Morgen jedes Versuchs, und nach dem Sieg beginnt
 * derselbe Tag noch einmal mit demselben Wissen wie am Morgen des Siegs.
 */
static void gelerntes_behalten(kb_abt_stand_t *s, const kb_abt_lauf_t *l)
{
    staffel_t st;
    size_t o = staffel_lesen(l->k, staffeln_ort(l->k) + 2, 0, &st);
    while (l->folge >= st.bis) {
        o = staffel_lesen(l->k, o, st.bis, &st);
    }
    if (st.sieg == KB_ABT_KEIN || l->folge != st.bis - 1 || kb_abt_weiss(&l->heute, st.sieg)) {
        return;
    }
    int davor = -1;
    for (uint16_t f = st.von; f < l->folge; f++) {
        if (gespielt(s, f)) {
            if (kb_abt_weiss(&s->tage[f], st.sieg)) {
                return; // Schon an einem Tag davor gewonnen: Der letzte Tag kommt nicht wieder.
            }
            davor = f;
        }
    }
    for (uint16_t w = 0; w < st.n_behalten && davor >= 0; w++) {
        uint16_t wort = rd16(l->k->d, st.behalten + 2u * w);
        if (kb_abt_weiss(&l->heute, wort)) {
            kb_abt_merke(&s->tage[davor], wort);
        }
    }
}

void kb_abt_tag_beenden(kb_abt_stand_t *s, const kb_abt_lauf_t *l)
{
    if (l->folge >= KB_ABT_MAX_FOLGEN) {
        return;
    }
    gelerntes_behalten(s, l);
    for (uint16_t f = (uint16_t)(l->folge + 1); f < KB_ABT_MAX_FOLGEN; f++) {
        memset(&s->tage[f], 0, sizeof(s->tage[f]));
    }
    s->gespielt &= ((uint32_t)2 << l->folge) - 1u;
    s->gespielt |= (uint32_t)1 << l->folge;
    s->tage[l->folge] = l->heute;
}

int kb_abt_naechste_folge(const kb_abt_stand_t *s, const kb_abt_karte_t *k)
{
    if (k == NULL || k->d == NULL) {
        return -1;
    }
    size_t o = staffeln_ort(k) + 2;
    uint16_t f = 0;
    for (uint16_t i = 0; i < k->n_staffeln; i++) {
        staffel_t st;
        o = staffel_lesen(k, o, f, &st);
        bool gewonnen = st.sieg == KB_ABT_KEIN;
        for (; f < st.bis; f++) {
            if (!gespielt(s, f)) {
                return f;
            }
            gewonnen = gewonnen || kb_abt_weiss(&s->tage[f], st.sieg);
        }
        if (!gewonnen) {
            return st.bis - 1; // Noch ein Versuch: Der letzte Tag kommt wieder, bis Kunibert gewinnt.
        }
    }
    return -1;
}

int kb_abt_zuletzt_gespielt(const kb_abt_stand_t *s, const kb_abt_karte_t *k)
{
    for (int f = (int)k->n_folgen - 1; f >= 0; f--) {
        if ((s->gespielt >> f) & 1u) {
            return f;
        }
    }
    return -1;
}

int kb_abt_frueherer_tag(const kb_abt_stand_t *s, const kb_abt_karte_t *k, int von)
{
    int start = von < 0 || von > (int)k->n_folgen ? (int)k->n_folgen : von;
    for (int f = start - 1; f >= 0; f--) {
        if ((s->gespielt >> f) & 1u) {
            return f;
        }
    }
    return kb_abt_zuletzt_gespielt(s, k);
}

uint16_t kb_abt_titel(const kb_abt_karte_t *k, uint16_t folge)
{
    return k->d != NULL && folge < k->n_folgen ? rd16(k->d, folge_ort(k, folge) + KB_ABT_ID_LAENGE + 6) : KB_ABT_KEIN;
}

uint16_t kb_abt_buch_satz(const kb_abt_karte_t *k, uint8_t buch)
{
    if (k->d == NULL || buch < 1 || buch > KB_ABT_BUECHER) {
        return KB_ABT_KEIN;
    }
    return rd16(k->d, KOPF + 2u * (FEST_BUCH + buch - 1u));
}

uint16_t kb_abt_menue_satz(const kb_abt_karte_t *k)
{
    return k->d != NULL ? rd16(k->d, KOPF + 2u * FEST_MENUE) : KB_ABT_KEIN;
}

uint16_t kb_abt_zweiter_druck_satz(const kb_abt_karte_t *k)
{
    return k->d != NULL ? rd16(k->d, KOPF + 2u * FEST_ZWEITER_DRUCK) : KB_ABT_KEIN;
}

uint16_t kb_abt_menue_hinweis_satz(const kb_abt_karte_t *k)
{
    return k->d != NULL ? rd16(k->d, KOPF + 2u * FEST_MENUE_HINWEIS) : KB_ABT_KEIN;
}

uint16_t kb_abt_kein_neuer_tag_satz(const kb_abt_karte_t *k)
{
    return k->d != NULL ? rd16(k->d, KOPF + 2u * FEST_KEIN_NEUER_TAG) : KB_ABT_KEIN;
}

uint8_t kb_abt_rueckblick(const kb_abt_karte_t *k, uint16_t folge, uint16_t aus[KB_ABT_MAX_RUECKBLICK])
{
    if (k->d == NULL || folge >= k->n_folgen) {
        return 0;
    }
    uint8_t n = n_rueckblick_von(k, folge);
    size_t o = rueckblick_ort(k, folge);
    for (uint8_t i = 0; i < n; i++) {
        aus[i] = rd16(k->d, o + 2u * i);
    }
    return n;
}

size_t kb_abt_stand_schreibe(const kb_abt_stand_t *s, const kb_abt_karte_t *k, char *puffer, size_t groesse)
{
    size_t n = 0;
    bool passt = groesse > 0;
#define DAZU(text, laenge)                              \
    do {                                                \
        size_t dazu_n = (laenge);                       \
        if (passt && dazu_n < groesse - n) {            \
            memcpy(puffer + n, (text), dazu_n);         \
            n += dazu_n;                                \
        } else {                                        \
            passt = false;                              \
        }                                               \
    } while (0)
    for (uint16_t f = 0; f < k->n_folgen && f < KB_ABT_MAX_FOLGEN; f++) {
        if (((s->gespielt >> f) & 1u) == 0) {
            continue;
        }
        const char *id = kb_abt_folge_id(k, f);
        DAZU(id, strlen(id));
        DAZU(":", 1);
        for (uint16_t w = 0; w < k->n_woerter; w++) {
            if (kb_abt_weiss(&s->tage[f], w)) {
                const char *wort = kb_abt_wort(k, w);
                DAZU(" ", 1);
                DAZU(wort, strlen(wort));
            }
        }
        DAZU("\n", 1);
    }
#undef DAZU
    if (groesse > 0) {
        puffer[passt ? n : 0] = '\0';
    }
    return passt ? n : 0;
}

static bool gleich(const char *a, size_t len, const char *b)
{
    return strlen(b) == len && memcmp(a, b, len) == 0;
}

void kb_abt_stand_lies(kb_abt_stand_t *s, const kb_abt_karte_t *k, const char *text, size_t len)
{
    kb_abt_stand_leer(s);
    size_t p = 0;
    while (p < len) {
        size_t ende = p;
        while (ende < len && text[ende] != '\n') {
            ende++;
        }
        size_t doppelpunkt = p;
        while (doppelpunkt < ende && text[doppelpunkt] != ':') {
            doppelpunkt++;
        }
        int folge = -1;
        for (uint16_t f = 0; doppelpunkt < ende && f < k->n_folgen && f < KB_ABT_MAX_FOLGEN; f++) {
            if (gleich(text + p, doppelpunkt - p, kb_abt_folge_id(k, f))) {
                folge = f;
            }
        }
        if (folge >= 0) {
            s->gespielt |= (uint32_t)1 << folge;
            size_t q = doppelpunkt + 1;
            while (q < ende) {
                size_t anfang = q;
                while (q < ende && text[q] != ' ' && text[q] != '\r') {
                    q++;
                }
                for (uint16_t w = 0; q > anfang && w < k->n_woerter; w++) {
                    if (gleich(text + anfang, q - anfang, kb_abt_wort(k, w))) {
                        kb_abt_merke(&s->tage[folge], w);
                    }
                }
                q++;
            }
        }
        p = ende + 1;
    }
}
