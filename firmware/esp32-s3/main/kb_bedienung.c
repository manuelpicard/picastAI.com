// Bedienung des Grundgeräts: Tasten, Lautstärke, Licht, ein Tag mit Tasten. Erklärung in kb_bedienung.h.
#include "kb_bedienung.h"

#include <stdlib.h>
#include <string.h>

#define BLITZ_MS        150u
#define KEIN_BLITZ      0xFFu
#define KEIN_KLANG      0xFFu
#define PIEPS_RUHE_MS   500u /**< so lange nach einem Pieps bleibt der Verstärker an (für den nächsten Druck) */
#define ATEM_MS         3000u
#define LAUT_HOECHSTE   (KB_TON_LAUT_STUFEN - 1)

// --- Tasten ---

void kb_bed_tasten_init(kb_bed_tasten_t *t, uint32_t lang_ms)
{
    memset(t, 0, sizeof(*t));
    t->lang_ms = lang_ms;
}

static void stelle_an(kb_bed_tasten_t *t, kb_bed_art_t art, uint8_t taste)
{
    if (t->hand) {
        return; // eine Hand auf den Tasten: nichts zählt
    }
    if (t->n >= KB_BED_SCHLANGE) {
        return; // voll: Mehr als acht Ereignisse zwischen zwei Abfragen gibt es mit vier Tasten nicht
    }
    t->schlange[(t->i + t->n) % KB_BED_SCHLANGE] = (kb_bed_ereignis_t){ art, taste };
    t->n++;
}

static void kante(kb_bed_tasten_t *t, unsigned taste, bool unten, uint32_t jetzt)
{
    if (taste == KB_BED_ERZAEHL) {
        if (unten) {
            t->erzaehl_unten = true;
            t->erzaehl_benutzt = t->hand; // unter einer Hand gedrückt: Das Loslassen zählt nicht
            t->erzaehl_seit = jetzt;
        } else if (t->erzaehl_unten) {
            t->erzaehl_unten = false;
            if (!t->erzaehl_benutzt) {
                stelle_an(t, jetzt - t->erzaehl_seit >= t->lang_ms ? KB_BED_LANG : KB_BED_KURZ, 0);
            }
        }
        return;
    }
    if (!unten) {
        return; // Wahltasten zählen beim Drücken, nicht beim Loslassen
    }
    if (t->erzaehl_unten) {
        // Erzähltaste gehalten: Schwert leiser, Laterne lauter, Schild das nächste Buch (zählt nur im
        // Bereitschaftszustand). Das Loslassen zählt danach nicht.
        t->erzaehl_benutzt = true;
        if (taste == KB_BED_SCHWERT) {
            stelle_an(t, KB_BED_LEISER, 0);
        } else if (taste == KB_BED_LATERNE) {
            stelle_an(t, KB_BED_LAUTER, 0);
        } else {
            stelle_an(t, KB_BED_BUCH, 0);
        }
        return;
    }
    stelle_an(t, KB_BED_WAHL, (uint8_t)(taste - 1u));
}

static unsigned anzahl(uint8_t bits)
{
    unsigned n = 0;
    for (; bits != 0; bits &= (uint8_t)(bits - 1u)) {
        n++;
    }
    return n;
}

void kb_bed_tasten_abfrage(kb_bed_tasten_t *t, uint8_t roh, uint32_t jetzt)
{
    // Hand auf den Tasten (seit 17.12.2026): Sind KB_BED_HAND_TASTEN Tasten zugleich unten, zählt nichts, bis alle
    // wieder oben sind, auch nicht das Loslassen der Erzähltaste. Gezählt wird roh, noch vor dem Entprellen: So greift die
    // Regel schon in der Abfrage, in der die erste Taste der Hand zählen würde. Nur roh: Eine Taste, die gerade
    // losgelassen wurde und noch als unten gilt, zählt nicht mit (sonst wäre Erzähltaste halten, Schwert los und gleich
    // Laterne eine Hand).
    uint8_t alle = (uint8_t)(roh & ((1u << KB_BED_TASTEN) - 1u));
    if (!t->hand && anzahl(alle) >= KB_BED_HAND_TASTEN) {
        t->hand = true;
        t->erzaehl_benutzt = true;
    }
    // Die Erzähltaste zuerst: Kommen sie und eine Wahltaste in derselben Abfrage, ist es Lautstärke.
    for (unsigned i = 0; i < KB_BED_TASTEN; i++) {
        bool r = ((roh >> i) & 1u) != 0;
        bool s = ((t->stabil >> i) & 1u) != 0;
        if (r == s) {
            t->anders[i] = 0;
            continue;
        }
        if (++t->anders[i] >= KB_BED_ENTPRELL) {
            t->anders[i] = 0;
            t->stabil ^= (uint8_t)(1u << i);
            kante(t, i, r, jetzt);
        }
    }
    if (t->hand && alle == 0 && t->stabil == 0) {
        t->hand = false; // alle Tasten wieder oben: Ab jetzt zählt wieder jeder Druck
    }
}

kb_bed_ereignis_t kb_bed_tasten_ereignis(kb_bed_tasten_t *t)
{
    kb_bed_ereignis_t e = { KB_BED_NICHTS, 0 };
    if (t->n > 0) {
        e = t->schlange[t->i];
        t->i = (uint8_t)((t->i + 1u) % KB_BED_SCHLANGE);
        t->n--;
    }
    return e;
}

bool kb_bed_tasten_lang_erreicht(const kb_bed_tasten_t *t, uint32_t jetzt)
{
    return t->erzaehl_unten && !t->erzaehl_benutzt && jetzt - t->erzaehl_seit >= t->lang_ms;
}

// --- Lautstärke ---

bool kb_bed_laut_aendern(kb_bed_laut_t *l, bool lauter)
{
    uint8_t vorher = l->stufe;
    uint8_t max = l->max > LAUT_HOECHSTE ? (uint8_t)LAUT_HOECHSTE : l->max;
    uint8_t min = l->min > max ? max : l->min;
    if (lauter && l->stufe < max) {
        l->stufe++;
    } else if (!lauter && l->stufe > min) {
        l->stufe--;
    }
    if (l->stufe > max) {
        l->stufe = max;
    }
    if (l->stufe < min) {
        l->stufe = min;
    }
    return l->stufe != vorher;
}

// --- Licht ---

/** Steigt in der ersten Hälfte von 0 auf hoch und fällt in der zweiten wieder. */
static uint32_t dreieck(uint32_t t, uint32_t dauer, uint32_t hoch)
{
    uint32_t p = t % dauer;
    return (p < dauer / 2 ? p : dauer - p) * hoch / (dauer / 2);
}

/**
 * Kerzenlicht: KB_LICHT_KERZE_MIN bis KB_LICHT_KERZE_MAX. Zwei langsame Wellen (2,6 s und 4,2 s) übereinander treffen
 * sich erst nach fast einer Minute wieder gleich, das wirkt wie eine Flamme und nicht wie ein Blinken. In Schritten von 100 ms: So geht höchstens
 * zehnmal je Sekunde eine neue Helligkeit an die Tasten-Platine.
 */
static uint8_t kerze(uint32_t t)
{
    uint32_t s = t - t % 100u;
    return (uint8_t)(KB_LICHT_KERZE_MIN + dreieck(s, 2600u, 7u) + dreieck(s, 4200u, KB_LICHT_KERZE_MAX - KB_LICHT_KERZE_MIN - 7u));
}

uint8_t kb_licht_brennt_herunter(uint32_t jetzt, uint32_t seit_ms)
{
    if (seit_ms >= KB_BED_HERUNTER_MS) {
        return 0;
    }
    uint32_t rest = (KB_BED_HERUNTER_MS - seit_ms) / 100u; // in Zehntelsekunden: 1200 bis 1
    return (uint8_t)((16u + kerze(jetzt)) * rest / (KB_BED_HERUNTER_MS / 100u));
}

void kb_licht_berechne(const kb_licht_t *z, uint32_t jetzt, uint8_t hell[KB_BED_TASTEN])
{
    memset(hell, 0, KB_BED_TASTEN);
    switch (z->art) {
    case KB_LICHT_BEREIT:
    case KB_LICHT_PAUSE:
    case KB_LICHT_PROBE:
        hell[KB_BED_ERZAEHL] = (uint8_t)(20u + dreieck(jetzt, ATEM_MS, 235u));
        if (z->art == KB_LICHT_PROBE) {
            hell[KB_BED_LATERNE] = (jetzt / 500u) % 2u == 0 ? 255 : 0;
        }
        break;
    case KB_LICHT_ALT:
        hell[KB_BED_ERZAEHL] = (uint8_t)(20u + dreieck(jetzt, ATEM_MS, 235u));
        hell[KB_BED_LATERNE] = (jetzt / 600u) % 2u == 0 ? 200 : 40; // gewählt ist ein alter Tag
        break;
    case KB_LICHT_KEINE_KARTE:
        hell[KB_BED_ERZAEHL] = (jetzt / 400u) % 2u == 0 ? 255 : 0;
        break;
    case KB_LICHT_NICHTS:
        hell[KB_BED_ERZAEHL] = 40;
        break;
    case KB_LICHT_WAHL:
        hell[KB_BED_ERZAEHL] = 60; // „Noch einmal“ und „Was Kunibert dabeihat“ gehen
        for (unsigned i = 0; i < KB_ABT_TASTEN; i++) {
            if (((z->maske >> i) & 1u) != 0) {
                bool pulst = z->vorgemerkt == (int8_t)i && (jetzt / 300u) % 2u == 1;
                hell[i + 1] = pulst ? 50 : 255; // die vorgemerkte pulst: noch einmal drücken
            }
        }
        break;
    case KB_LICHT_MENUE:
        hell[KB_BED_ERZAEHL] = 60; // Erzähltaste kurz: zu
        for (unsigned i = 0; i < KB_ABT_TASTEN; i++) {
            if (((z->maske >> i) & 1u) != 0) {
                hell[i + 1] = 255;
            }
        }
        break;
    case KB_LICHT_TAKT:
        hell[KB_BED_SCHWERT] = hell[KB_BED_SCHILD] = hell[KB_BED_LATERNE] = 255;
        break;
    case KB_LICHT_ERZAEHLT:
        hell[KB_BED_ERZAEHL] = kerze(jetzt); // sie wirkt jetzt: kurz drücken heißt Pause
        break;
    case KB_LICHT_AUS:
    default:
        break;
    }
    if (z->lang) {
        hell[KB_BED_ERZAEHL] = 255;
    }
    if (z->blitz < KB_BED_TASTEN && (int32_t)(z->blitz_bis - jetzt) > 0) {
        hell[z->blitz] = 255;
    }
}

// --- Pieps: ein gezupfter Ton ---

/** Eine Sinus-Schwingung in 64 Schritten, Höhe 8192; dazwischen wird gerade verbunden. */
static const int16_t SINUS[64] = {
    0,     803,   1598,  2378,  3135,  3862,  4551,  5197,  5793,  6333,  6811,  7225,  7568,  7839,  8035,  8153,
    8192,  8153,  8035,  7839,  7568,  7225,  6811,  6333,  5793,  5197,  4551,  3862,  3135,  2378,  1598,  803,
    0,     -803,  -1598, -2378, -3135, -3862, -4551, -5197, -5793, -6333, -6811, -7225, -7568, -7839, -8035, -8153,
    -8192, -8153, -8035, -7839, -7568, -7225, -6811, -6333, -5793, -5197, -4551, -3862, -3135, -2378, -1598, -803,
};

/**
 * Tonhöhe je Lautstärke: g, a, c, d, e, g, a, c, d, e, g (392 bis 1568 Hz, fünf Töne je Oktave: Jede Folge klingt gut).
 * Je Abtastwert so viel von einer Schwingung; 2^32 ist eine ganze (Hz · 2^32 / 24 000).
 */
static const uint32_t PIEPS_SCHRITT[KB_TON_LAUT_STUFEN] = { 70151133u,  78741067u,  93639235u,  105106798u,
                                                            117979172u, 140300475u, 157482134u, 187278470u,
                                                            210213595u, 235956555u, 280600951u };
#define PIEPS_ANSTIEG 96u /**< 4 ms einblenden, sonst knackt es */

static int32_t sinus(uint32_t phase)
{
    int32_t a = SINUS[phase >> 26];
    int32_t c = SINUS[((phase >> 26) + 1u) & 63u];
    return a + (c - a) * (int32_t)((phase >> 11) & 0x7FFFu) / 32768;
}

size_t kb_bed_pieps(int16_t *werte, size_t n, size_t start, uint8_t stufe)
{
    uint32_t schritt = PIEPS_SCHRITT[stufe < KB_TON_LAUT_STUFEN ? stufe : LAUT_HOECHSTE];
    size_t k = 0;
    for (; k < n && start + k < KB_BED_PIEPS_WERTE; k++) {
        uint32_t i = (uint32_t)(start + k);
        // Wie eine Saite: Der Grundton klingt langsam ab, die Obertöne schneller. Alles aus i gerechnet, ohne Zustand.
        int32_t rest = (int32_t)((KB_BED_PIEPS_WERTE - 1u - i) * 1024u / (KB_BED_PIEPS_WERTE - 1u)); // 1024 bis 0
        int32_t h2 = rest * rest / 1024;
        int32_t h4 = h2 * h2 / 1024;
        int32_t h8 = h4 * h4 / 1024;
        uint32_t phase = i * schritt; // läuft mit Absicht über: ganze Schwingungen fallen weg
        int32_t v = sinus(phase) * h2 / 1024 + sinus(2u * phase) * h4 / 1024 * 3 / 8 + sinus(3u * phase) * h8 / 1024 / 6;
        v = v * 3 / 4;
        if (i < PIEPS_ANSTIEG) {
            v = v * (int32_t)i / (int32_t)PIEPS_ANSTIEG;
        }
        werte[k] = (int16_t)v;
    }
    return k;
}

// --- Gerät ---

void kb_bed_init(kb_bed_t *b, const kb_bed_geraet_t *g, kb_bed_laut_t laut, uint32_t warte_ms, uint32_t lang_ms,
                 bool mit_tasten)
{
    memset(b, 0, sizeof(*b));
    b->g = g;
    b->laut = laut;
    if (b->laut.max > LAUT_HOECHSTE) {
        b->laut.max = LAUT_HOECHSTE;
    }
    if (b->laut.min > b->laut.max) {
        b->laut.min = b->laut.max;
    }
    if (b->laut.stufe > b->laut.max) {
        b->laut.stufe = b->laut.max;
    }
    if (b->laut.stufe < b->laut.min) {
        b->laut.stufe = b->laut.min;
    }
    b->warte_ms = warte_ms;
    b->nachfrage_ms = warte_ms;
    b->mit_tasten = mit_tasten;
    kb_bed_tasten_init(&b->tasten, lang_ms);
    b->licht.art = KB_LICHT_AUS;
    b->licht.vorgemerkt = -1;
    b->licht.blitz = KEIN_BLITZ;
    b->tastenklang = KEIN_KLANG;
    b->kopf_max = b->laut.max;
    b->ruhig_seit = g->jetzt_ms(g->arg);
}

void kb_bed_dunkel_ms(kb_bed_t *b, uint32_t ms)
{
    b->dunkel_ms = ms;
}

void kb_bed_kopfhoerer_max(kb_bed_t *b, uint8_t max)
{
    b->kopf_max = max > b->laut.max ? b->laut.max : max;
}

void kb_bed_nachfrage_ms(kb_bed_t *b, uint32_t ms)
{
    b->nachfrage_ms = ms;
}

uint8_t kb_bed_stufe(const kb_bed_t *b)
{
    uint8_t max = b->kopf && b->kopf_max < b->laut.max ? b->kopf_max : b->laut.max;
    return b->laut.stufe > max ? max : b->laut.stufe;
}

static uint32_t jetzt(const kb_bed_t *b)
{
    return b->g->jetzt_ms(b->g->arg);
}

/** Jemand drückt oder es spielt etwas: Die Zeit bis „Licht aus“ beginnt neu (kb_bed_dunkel_ms). */
static void wach(kb_bed_t *b, uint32_t t)
{
    b->ruhig_seit = t;
    b->dunkel = false;
}

void kb_bed_wecken(kb_bed_t *b)
{
    b->abend = false;
    wach(b, jetzt(b));
}

/** An einer Wahl, im Takt und im Menü wartet das Gerät nur kurz: Dort geht das Licht nie aus (kb_bed_dunkel_ms). */
static bool darf_dunkel(kb_licht_art_t art)
{
    return art == KB_LICHT_BEREIT || art == KB_LICHT_PROBE || art == KB_LICHT_KEINE_KARTE || art == KB_LICHT_NICHTS ||
           art == KB_LICHT_PAUSE || art == KB_LICHT_ALT;
}

static void licht_zeigen(kb_bed_t *b)
{
    uint32_t t = jetzt(b);
    b->licht.lang = kb_bed_tasten_lang_erreicht(&b->tasten, t);
    uint8_t h[KB_BED_TASTEN];
    kb_licht_berechne(&b->licht, t, h);
    if (!b->dunkel && b->dunkel_ms != 0 && t - b->ruhig_seit >= b->dunkel_ms) {
        b->dunkel = true; // bleibt, bis jemand drückt oder etwas spielt (auch nach einem Überlauf der Uhr)
    }
    if (b->dunkel && darf_dunkel(b->licht.art)) {
        memset(h, 0, sizeof(h)); // niemand spielt: alle Lichter aus (seit 17.12.2026)
    } else if (b->abend && !b->licht.lang && (b->licht.art == KB_LICHT_BEREIT || b->licht.art == KB_LICHT_NICHTS)) {
        h[KB_BED_ERZAEHL] = kb_licht_brennt_herunter(t, t - b->ruhig_seit); // nach dem Abendlied (seit 22.12.2026)
        b->dunkel = t - b->ruhig_seit >= KB_BED_HERUNTER_MS;
    }
    if (!b->hell_gesendet || memcmp(h, b->hell, sizeof(h)) != 0) {
        memcpy(b->hell, h, sizeof(h));
        b->hell_gesendet = true;
        b->g->licht(b->g->arg, h);
    }
}

static void setze_licht(kb_bed_t *b, kb_licht_art_t art, uint8_t maske, int8_t vorgemerkt)
{
    b->licht.art = art;
    b->licht.maske = maske;
    b->licht.vorgemerkt = vorgemerkt;
    licht_zeigen(b);
}

/** Fragt die Tasten ab, aber höchstens alle KB_BED_ABFRAGE_MS (zu Beginn füllt der Verstärker seinen Vorrat schnell). */
static bool abfragen(kb_bed_t *b, bool immer)
{
    uint32_t t = jetzt(b);
    if (!immer && b->letzte_abfrage != 0 && t - b->letzte_abfrage < KB_BED_ABFRAGE_MS) {
        return false;
    }
    b->letzte_abfrage = t == 0 ? 1 : t;
    uint8_t roh = b->g->tasten(b->g->arg);
    if ((roh & (uint8_t)~b->roh_vorher) != 0) {
        wach(b, t); // ein neuer Druck macht das Licht wieder an, auch auf eine Taste, die hier nichts bewirkt
        b->abend = false; // jemand ist noch da: Die Erzähltaste atmet wieder
    }
    b->roh_vorher = roh; // eine Taste, die unten liegen bleibt, hält nicht wach
    kb_bed_tasten_abfrage(&b->tasten, roh, t);
    if (b->g->kopfhoerer != NULL) {
        bool kopf = b->g->kopfhoerer(b->g->arg);
        if (kopf && !b->kopf && b->laut.stufe > b->kopf_max) {
            // Kopfhörer eingesteckt: Die Stufe sinkt auf die Grenze und bleibt dort, auch wenn er wieder herauskommt.
            // So wird es beim Herausziehen nie plötzlich lauter, als es zuletzt zu hören war.
            b->laut.stufe = b->kopf_max;
        }
        b->kopf = kopf;
    }
    return true;
}

static void laut_ereignis(kb_bed_t *b, kb_bed_art_t art)
{
    if (b->kopf && art == KB_BED_LAUTER && b->laut.stufe >= b->kopf_max) {
        b->laut.stufe = b->kopf_max; // mit Kopfhörer nie über die Grenze
    } else {
        kb_bed_laut_aendern(&b->laut, art == KB_BED_LAUTER);
    }
    b->licht.blitz = art == KB_BED_LAUTER ? KB_BED_LATERNE : KB_BED_SCHWERT;
    b->licht.blitz_bis = jetzt(b) + BLITZ_MS;
}

/** Ein Block Ton in der aktuellen Lautstärke. */
static bool spiele_block(kb_bed_t *b, const int16_t *werte, size_t n)
{
    if (n > KB_TON_BLOCK) {
        n = KB_TON_BLOCK;
    }
    memcpy(b->puffer, werte, n * sizeof(werte[0]));
    kb_ton_stelle_leiser(b->puffer, n, kb_bed_stufe(b));
    wach(b, jetzt(b)); // es spielt etwas: Das Licht bleibt an
    return b->g->ton(b->g->arg, b->puffer, n);
}

/** Der Ton zur neuen Lautstärke. Tasten und Licht laufen dabei weiter: Ein schneller zweiter Druck geht nicht verloren. */
static void pieps(kb_bed_t *b)
{
    int16_t block[KB_TON_BLOCK];
    uint8_t stufe = kb_bed_stufe(b);
    for (size_t start = 0; start < KB_BED_PIEPS_WERTE;) {
        size_t n = kb_bed_pieps(block, KB_TON_BLOCK, start, stufe);
        if (n == 0 || !spiele_block(b, block, n)) {
            return;
        }
        start += n;
        abfragen(b, false);
        licht_zeigen(b);
    }
}

kb_bed_start_t kb_bed_warte_auf_start(kb_bed_t *b, kb_licht_art_t art, uint32_t max_ms)
{
    uint32_t start = jetzt(b);
    bool ton_offen = false;
    uint32_t letzter_pieps = 0;
    setze_licht(b, art, 0, -1);
    kb_bed_start_t ergebnis = KB_BED_ZEIT;
    for (;;) {
        abfragen(b, true);
        bool los = false;
        for (kb_bed_ereignis_t e = kb_bed_tasten_ereignis(&b->tasten); e.art != KB_BED_NICHTS;
             e = kb_bed_tasten_ereignis(&b->tasten)) {
            if (e.art == KB_BED_KURZ || e.art == KB_BED_LANG) {
                los = true;
            } else if (e.art == KB_BED_LEISER || e.art == KB_BED_LAUTER) {
                laut_ereignis(b, e.art);
                pieps(b);
                ton_offen = true;
                letzter_pieps = jetzt(b);
            }
            // Wahltasten leuchten hier nicht und bewirken nichts.
        }
        if (los) { // auch ohne Tasten-Platine: Die eingebaute Taste zählt als Erzähltaste
            ergebnis = KB_BED_START;
            break;
        }
        if (ton_offen && jetzt(b) - letzter_pieps >= PIEPS_RUHE_MS) {
            b->g->ton_ende(b->g->arg);
            ton_offen = false;
        }
        licht_zeigen(b);
        if (max_ms != 0 && jetzt(b) - start >= max_ms) {
            break;
        }
        b->g->schlafe_ms(b->g->arg, KB_BED_ABFRAGE_MS);
    }
    if (ton_offen) {
        b->g->ton_ende(b->g->arg);
    }
    setze_licht(b, KB_LICHT_AUS, 0, -1);
    return ergebnis;
}

// --- Bereitschaft mit alten Tagen und Rückblick (Karte Format 6) und Büchern (Format 7) ---

/** Senke für Ansagen außerhalb eines Tages: bricht ab, sobald ein Ereignis wartet (es bleibt in der Schlange). */
static bool senke_ansage(void *arg, const int16_t *werte, size_t n)
{
    kb_bed_t *b = arg;
    if (!spiele_block(b, werte, n)) {
        return false;
    }
    abfragen(b, false);
    licht_zeigen(b);
    return b->tasten.n == 0;
}

static void ansage(kb_bed_t *b, const char *wurzel, uint16_t nummer)
{
    if (nummer == KB_ABT_KEIN) {
        return;
    }
    kb_karte_spiele(wurzel, false, nummer, LAUT_HOECHSTE, senke_ansage, b);
    b->g->ton_ende(b->g->arg);
}

typedef enum { MENUE_ZU = 0, MENUE_WEITER, MENUE_BUCH, MENUE_GESTERN } menue_t;

/**
 * Das kleine Menü (Erzähltaste lang im Bereitschaftszustand): Der Erzähler sagt den Satz des Menüs, Schwert und Schild
 * leuchten, die Laterne nur mit gestern (es gibt einen zuletzt gespielten Tag). Ein Druck wählt. Erzähltaste (kurz
 * oder lang), die dunkle Laterne oder KB_BED_MENUE_MS ohne Druck: zu, nichts geändert. Lautstärke geht, mit Pieps.
 * Erzähltaste halten und Schild drücken zählt wie Schild.
 */
static menue_t menue(kb_bed_t *b, const char *wurzel, const kb_abt_karte_t *k, bool gestern)
{
    uint8_t maske = (uint8_t)((1u << KB_ABT_SCHWERT) | (1u << KB_ABT_SCHILD) | (gestern ? 1u << KB_ABT_LATERNE : 0u));
    setze_licht(b, KB_LICHT_MENUE, maske, -1);
    ansage(b, wurzel, kb_abt_menue_satz(k)); // ein Druck bricht den Satz ab und zählt dann unten
    uint32_t letzter_druck = jetzt(b);
    bool ton_offen = false;
    uint32_t letzter_pieps = 0;
    menue_t ergebnis = MENUE_ZU;
    for (;;) {
        abfragen(b, true);
        bool fertig = false;
        while (!fertig) {
            kb_bed_ereignis_t e = kb_bed_tasten_ereignis(&b->tasten);
            if (e.art == KB_BED_NICHTS) {
                break;
            }
            letzter_druck = jetzt(b);
            if (e.art == KB_BED_LEISER || e.art == KB_BED_LAUTER) {
                laut_ereignis(b, e.art);
                pieps(b);
                ton_offen = true;
                letzter_pieps = jetzt(b);
                continue;
            }
            fertig = true;
            if (e.art == KB_BED_WAHL && e.taste == KB_ABT_SCHWERT) {
                ergebnis = MENUE_WEITER;
            } else if ((e.art == KB_BED_WAHL && e.taste == KB_ABT_SCHILD) || e.art == KB_BED_BUCH) {
                ergebnis = MENUE_BUCH;
            } else if (e.art == KB_BED_WAHL && e.taste == KB_ABT_LATERNE && gestern) {
                ergebnis = MENUE_GESTERN;
            } // sonst (Erzähltaste, dunkle Laterne): zu
        }
        if (fertig) {
            break;
        }
        if (ton_offen && jetzt(b) - letzter_pieps >= PIEPS_RUHE_MS) {
            b->g->ton_ende(b->g->arg);
            ton_offen = false;
        }
        licht_zeigen(b);
        if (jetzt(b) - letzter_druck >= KB_BED_MENUE_MS) {
            break;
        }
        b->g->schlafe_ms(b->g->arg, KB_BED_ABFRAGE_MS);
    }
    if (ton_offen) {
        b->g->ton_ende(b->g->arg);
    }
    return ergebnis;
}

/**
 * Das Kind startet einen Tag, den es schon gehört hat (Laterne, oder „gestern noch einmal“ im Menü). Der zählt nicht noch
 * einmal. Eine Ausnahme: Hat Kunibert am letzten Tag einer Staffel verloren, ist dieser Tag zugleich der nächste neue
 * (kb_abt_naechste_folge). Dann zählt er, egal mit welcher Taste er beginnt. Sonst hörte das Kind den Sieg, und am
 * nächsten Abend stünde Kunibert wieder vor dem Drachen.
 */
static kb_bed_bereit_t gehoerter_tag(int folge, int naechste)
{
    return folge == naechste ? KB_BED_NEU : KB_BED_ALT;
}

/**
 * Bereitschaft; buch_ansage 1 bis 3: zuerst das Buch ansagen (fester Satz, mit_tag: dann der Titel des nächsten neuen
 * Tages) und die Taste in seiner Farbe leuchten lassen. Ein Druck bricht die Ansage ab und zählt danach wie sonst.
 */
static kb_bed_bereit_t bereit(kb_bed_t *b, kb_licht_art_t art, const char *wurzel, const kb_abt_karte_t *k,
                              const kb_abt_stand_t *s, int naechste, uint32_t max_ms, uint8_t buch_ansage, bool mit_tag,
                              int *folge)
{
    uint32_t start = jetzt(b);
    uint32_t letzter_druck = start;
    bool ton_offen = false;
    uint32_t letzter_pieps = 0;
    int gewaehlt = -1;
    bool schild_unten = false;
    uint32_t schild_seit = 0;
    int zuletzt = kb_abt_zuletzt_gespielt(s, k);
    uint16_t rueck[KB_ABT_MAX_RUECKBLICK];
    bool rueckblick = naechste >= 0 && zuletzt >= 0 && kb_abt_rueckblick(k, (uint16_t)zuletzt, rueck) > 0;
    kb_bed_bereit_t ergebnis = KB_BED_BEREIT_ZEIT;
    *folge = naechste;
    b->weiter_aus_menue = false;
    setze_licht(b, art, 0, -1);
    if (buch_ansage >= 1 && buch_ansage <= KB_ABT_BUECHER) {
        // Die Taste in der Farbe des Buchs leuchtet (Schwert rot, Schild blau, Laterne gelb: Taste = Buch).
        b->licht.blitz = buch_ansage;
        b->licht.blitz_bis = jetzt(b) + KB_BED_BUCH_LICHT_MS;
        ansage(b, wurzel, kb_abt_buch_satz(k, buch_ansage));
        if (mit_tag && b->tasten.n == 0 && naechste >= 0) {
            ansage(b, wurzel, kb_abt_titel(k, (uint16_t)naechste));
        }
        letzter_druck = jetzt(b);
    }
    for (;;) {
        abfragen(b, true);
        bool fertig = false;
        while (!fertig) {
            kb_bed_ereignis_t e = kb_bed_tasten_ereignis(&b->tasten);
            if (e.art == KB_BED_NICHTS) {
                break;
            }
            letzter_druck = jetzt(b);
            if (e.art == KB_BED_KURZ) {
                ergebnis = gewaehlt >= 0 ? gehoerter_tag(gewaehlt, naechste) : KB_BED_NEU;
                *folge = gewaehlt >= 0 ? gewaehlt : naechste;
                fertig = true;
            } else if (e.art == KB_BED_LANG) {
                // Das kleine Menü (seit 14.12.2026). Zu ohne Wahl: alles wie vorher, auch ein gewählter alter Tag.
                if (ton_offen) {
                    b->g->ton_ende(b->g->arg);
                    ton_offen = false;
                }
                menue_t m = menue(b, wurzel, k, zuletzt >= 0);
                letzter_druck = jetzt(b);
                schild_unten = false;
                if (m == MENUE_WEITER) {
                    ergebnis = KB_BED_NEU;
                    *folge = naechste;
                    b->weiter_aus_menue = true;
                    fertig = true;
                } else if (m == MENUE_BUCH) {
                    ergebnis = KB_BED_NAECHSTES_BUCH;
                    *folge = -1;
                    fertig = true;
                } else if (m == MENUE_GESTERN) {
                    ergebnis = gehoerter_tag(zuletzt, naechste);
                    *folge = zuletzt;
                    fertig = true;
                } else {
                    setze_licht(b, gewaehlt >= 0 ? KB_LICHT_ALT : art, 0, -1);
                }
            } else if (e.art == KB_BED_LEISER || e.art == KB_BED_LAUTER) {
                laut_ereignis(b, e.art);
                pieps(b);
                ton_offen = true;
                letzter_pieps = jetzt(b);
            } else if (e.art == KB_BED_WAHL && e.taste == KB_ABT_LATERNE && zuletzt >= 0) {
                gewaehlt = kb_abt_frueherer_tag(s, k, gewaehlt);
                setze_licht(b, KB_LICHT_ALT, 0, -1);
                ansage(b, wurzel, kb_abt_titel(k, (uint16_t)gewaehlt));
                ton_offen = false;
            } else if (e.art == KB_BED_WAHL && e.taste == KB_ABT_SCHWERT && gewaehlt >= 0) {
                gewaehlt = -1;
                setze_licht(b, art, 0, -1);
                if (naechste >= 0) {
                    ansage(b, wurzel, kb_abt_titel(k, (uint16_t)naechste));
                }
                ton_offen = false;
            } else if (e.art == KB_BED_WAHL && e.taste == KB_ABT_SCHILD) {
                schild_unten = true;
                schild_seit = jetzt(b);
            } else if (e.art == KB_BED_BUCH) {
                ergebnis = KB_BED_NAECHSTES_BUCH; // ein gewählter alter Tag gilt dann nicht mehr
                *folge = -1;
                fertig = true;
            }
        }
        if (fertig) {
            break;
        }
        // Schild halten: Rückblick. Zählt, sobald die Zeit erreicht ist (nicht erst beim Loslassen). Kommt eine Hand dazu
        // (Schild zuerst, dann die anderen Tasten), zählt das Halten nicht mehr.
        if (((b->tasten.stabil >> KB_BED_SCHILD) & 1u) == 0 || (b->tasten.stabil & (1u << KB_BED_ERZAEHL)) != 0 ||
            b->tasten.hand) {
            schild_unten = false;
        }
        if (schild_unten && rueckblick && gewaehlt < 0 && jetzt(b) - schild_seit >= b->tasten.lang_ms) {
            ergebnis = KB_BED_RUECKBLICK;
            *folge = naechste;
            break;
        }
        if (gewaehlt >= 0 && jetzt(b) - letzter_druck >= KB_BED_ALT_MS) {
            gewaehlt = -1; // niemand drückt mehr: wieder der neue Tag, ohne Ansage
            setze_licht(b, art, 0, -1);
        }
        if (ton_offen && jetzt(b) - letzter_pieps >= PIEPS_RUHE_MS) {
            b->g->ton_ende(b->g->arg);
            ton_offen = false;
        }
        licht_zeigen(b);
        if (max_ms != 0 && jetzt(b) - start >= max_ms) {
            break;
        }
        b->g->schlafe_ms(b->g->arg, KB_BED_ABFRAGE_MS);
    }
    if (ton_offen) {
        b->g->ton_ende(b->g->arg);
    }
    b->licht.blitz = KEIN_BLITZ; // auch das Licht eines Buchs geht aus
    setze_licht(b, KB_LICHT_AUS, 0, -1);
    return ergebnis;
}

kb_bed_bereit_t kb_bed_bereit(kb_bed_t *b, kb_licht_art_t art, const char *wurzel, const kb_abt_karte_t *k,
                              const kb_abt_stand_t *s, int naechste, uint32_t max_ms, int *folge)
{
    return bereit(b, art, wurzel, k, s, naechste, max_ms, 0, false, folge);
}

/** Ist in einem anderen Buch schon ein Tag gespielt? Dann benutzen wohl mehrere das Gerät. */
static bool mehrere_buecher(const char *wurzel, const kb_abt_karte_t *k, uint8_t buch)
{
    bool ja = false;
    kb_abt_stand_t *anderer = malloc(sizeof(*anderer));
    for (uint8_t i = 1; anderer != NULL && !ja && i <= KB_ABT_BUECHER; i++) {
        ja = i != buch && kb_karte_lies_stand_buch(wurzel, k, i, anderer) == KB_KARTE_OK &&
             kb_abt_zuletzt_gespielt(anderer, k) >= 0;
    }
    free(anderer);
    return ja;
}

kb_bed_bereit_t kb_bed_bereit_buecher(kb_bed_t *b, const char *wurzel, const kb_abt_karte_t *k, uint8_t *buch,
                                      kb_abt_stand_t *s, bool entwuerfe, uint32_t max_ms, int *folge)
{
    uint8_t ansagen = 0;
    bool mit_tag = false;
    if (*buch < 1 || *buch > KB_ABT_BUECHER) {
        *buch = 1;
    }
    if (!b->buch_genannt) {
        // Nach dem Einschalten: Der Erzähler nennt das Buch, wenn mehrere in Gebrauch sind. Den Tag nennt er erst beim
        // Start, sonst käme der Titel zweimal hintereinander.
        b->buch_genannt = true;
        ansagen = mehrere_buecher(wurzel, k, *buch) ? *buch : 0;
    }
    for (;;) {
        int naechste = kb_karte_naechste_folge(s, k, entwuerfe);
        if (naechste < 0) {
            naechste = -1;
        }
        kb_licht_art_t art = naechste < 0 ? KB_LICHT_NICHTS : entwuerfe ? KB_LICHT_PROBE : KB_LICHT_BEREIT;
        kb_bed_bereit_t r = bereit(b, art, wurzel, k, s, naechste, max_ms, ansagen, mit_tag, folge);
        if (r != KB_BED_NAECHSTES_BUCH) {
            return r;
        }
        // Das nächste Buch: erst seinen Stand lesen, dann umschalten. Lässt er sich nicht lesen, bleibt das alte Buch
        // (lieber nicht spielen, als einen Stand zu überschreiben, der vielleicht noch zu retten ist).
        uint8_t neu = kb_karte_naechstes_buch(*buch);
        kb_abt_stand_t *anderer = malloc(sizeof(*anderer));
        if (anderer != NULL && kb_karte_lies_stand_buch(wurzel, k, neu, anderer) == KB_KARTE_OK) {
            *s = *anderer;
            *buch = neu;
            (void)kb_karte_schreibe_buch(wurzel, neu); // scheitert es, gilt nach dem Einschalten wieder Buch 1
        }
        free(anderer);
        ansagen = *buch;
        mit_tag = true;
    }
}

/** Senke für kb_bed_spiele_stuecke: Lautstärke geht, die Erzähltaste beendet. */
static bool senke_stuecke(void *arg, const int16_t *werte, size_t n)
{
    kb_bed_t *b = arg;
    if (!spiele_block(b, werte, n)) {
        return false;
    }
    if (!abfragen(b, false)) {
        return true;
    }
    for (kb_bed_ereignis_t e = kb_bed_tasten_ereignis(&b->tasten); e.art != KB_BED_NICHTS; e = kb_bed_tasten_ereignis(&b->tasten)) {
        if (e.art == KB_BED_LEISER || e.art == KB_BED_LAUTER) {
            laut_ereignis(b, e.art);
        } else if (e.art == KB_BED_KURZ || e.art == KB_BED_LANG) {
            b->unterbrochen = true;
        }
    }
    licht_zeigen(b);
    return !b->unterbrochen;
}

unsigned kb_bed_spiele_stuecke(kb_bed_t *b, const char *wurzel, const uint16_t *nummern, unsigned n)
{
    unsigned gehoert = 0;
    b->unterbrochen = false;
    setze_licht(b, KB_LICHT_ERZAEHLT, 0, -1);
    for (unsigned i = 0; i < n && !b->unterbrochen; i++) {
        kb_spiel_t r = kb_karte_spiele(wurzel, false, nummern[i], LAUT_HOECHSTE, senke_stuecke, b);
        if (r == KB_SPIEL_FERTIG || b->unterbrochen) {
            gehoert++;
        } else if (r == KB_SPIEL_LESEN) {
            break;
        }
    }
    b->unterbrochen = false;
    b->g->ton_ende(b->g->arg);
    return gehoert;
}

// --- Ein Tag ---

/** Licht passend zum Stand des Tages: Takt, Wahl (auch während Frage und Ansage) oder aus. */
static void licht_zum_lauf(kb_bed_t *b)
{
    if (b->takt != 0) {
        setze_licht(b, KB_LICHT_TAKT, 0, -1);
        return;
    }
    uint8_t maske = kb_abt_wahl_tasten(b->lauf);
    setze_licht(b, maske != 0 ? KB_LICHT_WAHL : KB_LICHT_ERZAEHLT, maske, maske != 0 ? b->lauf->vorgemerkt : -1);
}

/**
 * Wertet ein Ereignis aus, während ein Stück spielt oder das Gerät an einer Wahl wartet. true: Die Geschichte hat
 * sich bewegt (Ansage, Entscheidung, Noch einmal, Dabei, Takt); dann muss das laufende Stück enden.
 */
static bool ereignis_im_tag(kb_bed_t *b, kb_bed_ereignis_t e, bool wartet)
{
    kb_abt_lauf_t *l = b->lauf;
    switch (e.art) {
    case KB_BED_LEISER:
    case KB_BED_LAUTER:
        laut_ereignis(b, e.art);
        if (wartet) {
            pieps(b); // beim Warten ist sonst nichts zu hören
        }
        return false;
    case KB_BED_WAHL:
        if (b->takt != 0) {
            return kb_abt_taste(l, e.taste) != KB_ABT_NICHTS;
        }
        if (((kb_abt_wahl_tasten(l) >> e.taste) & 1u) == 0) {
            return false; // diese Taste leuchtet nicht
        }
        switch (kb_abt_taste(l, e.taste)) {
        case KB_ABT_ANSAGE:
            b->tastenklang = (uint8_t)(2u * e.taste); // sie klingt, bevor die Ansage kommt
            return true;
        case KB_ABT_ENTSCHIEDEN:
            b->tastenklang = (uint8_t)(2u * e.taste + 1u);
            // Die anderen Tasten gehen aus, diese leuchtet noch kurz: Das ist jetzt entschieden.
            b->licht.blitz = (uint8_t)(e.taste + 1u);
            b->licht.blitz_bis = jetzt(b) + KB_BED_NACHLEUCHTEN_MS;
            return true;
        case KB_ABT_NICHTS:
        default:
            return false;
        }
    case KB_BED_KURZ:
        if (b->takt != 0) {
            return false; // im Takt zählt die Erzähltaste nicht
        }
        if (kb_abt_nochmal(l)) {
            return true; // an einer Frage: der letzte Absatz noch einmal
        }
        if (!wartet) {
            // Während erzählt wird (keine Frage offen): Pause (Betreiber, 07.12.2026: „kann man das erzählen eigentlich
            // pausieren?“; Erzähltaste „Start und Pause“ in docs/Produkt-Richtung-C.md). Das laufende Stück endet.
            b->pause_gewuenscht = true;
            return true;
        }
        return false;
    case KB_BED_LANG:
        return b->takt == 0 && kb_abt_dabei(l);
    case KB_BED_NICHTS:
    default:
        return false;
    }
}

/** Fragt ab und wertet alle Ereignisse aus. Nach dem ersten, das die Geschichte bewegt, zählen nur noch Lautstärken. */
static bool abfragen_im_tag(kb_bed_t *b, bool immer, bool wartet)
{
    if (!abfragen(b, immer)) {
        return false;
    }
    bool bewegt = false;
    for (kb_bed_ereignis_t e = kb_bed_tasten_ereignis(&b->tasten); e.art != KB_BED_NICHTS; e = kb_bed_tasten_ereignis(&b->tasten)) {
        b->gedrueckt = true; // jeder Druck zählt als Zeichen, dass jemand da ist
        if (bewegt && e.art != KB_BED_LEISER && e.art != KB_BED_LAUTER) {
            continue;
        }
        if (ereignis_im_tag(b, e, wartet)) {
            bewegt = true;
        }
    }
    if (!bewegt) {
        licht_zum_lauf(b);
    }
    return bewegt;
}

static bool senke_mit_tasten(void *arg, const int16_t *werte, size_t n)
{
    kb_bed_t *b = arg;
    if (!spiele_block(b, werte, n)) {
        return false;
    }
    if (b->mit_tasten && abfragen_im_tag(b, false, false)) {
        b->unterbrochen = true;
        return false;
    }
    return true;
}

/**
 * Pause: Der Verstärker schweigt, die Erzähltaste atmet. Ein Druck auf die Erzähltaste (kurz oder lang) geht weiter;
 * Lautstärke geht auch hier, mit Pieps. Wahltasten bewirken nichts. Die Pause hat kein Ende von selbst: Das Gerät
 * spielt nichts, bis jemand drückt.
 */
static void pausiere(kb_bed_t *b)
{
    b->g->ton_ende(b->g->arg);
    b->pausen++;
    setze_licht(b, KB_LICHT_PAUSE, 0, -1);
    bool ton_offen = false;
    uint32_t letzter_pieps = 0;
    for (;;) {
        b->g->schlafe_ms(b->g->arg, KB_BED_ABFRAGE_MS);
        abfragen(b, true);
        bool weiter = false;
        for (kb_bed_ereignis_t e = kb_bed_tasten_ereignis(&b->tasten); e.art != KB_BED_NICHTS;
             e = kb_bed_tasten_ereignis(&b->tasten)) {
            b->gedrueckt = true;
            if (e.art == KB_BED_KURZ || e.art == KB_BED_LANG) {
                weiter = true;
            } else if (e.art == KB_BED_LEISER || e.art == KB_BED_LAUTER) {
                laut_ereignis(b, e.art);
                pieps(b);
                ton_offen = true;
                letzter_pieps = jetzt(b);
            }
        }
        if (weiter) {
            break;
        }
        if (ton_offen && jetzt(b) - letzter_pieps >= PIEPS_RUHE_MS) {
            b->g->ton_ende(b->g->arg);
            ton_offen = false;
        }
        licht_zeigen(b);
    }
    if (ton_offen) {
        b->g->ton_ende(b->g->arg);
    }
}

/**
 * Wartet an einer Wahl auf eine Taste, höchstens warte_ms (direkt nach der Nachfrage nur nachfrage_ms); dann „niemand
 * drückt“ (erst die Nachfrage, beim zweiten Mal wartet Kunibert ab oder nimmt die schon einmal gedrückte Taste; siehe
 * kb_abt_niemand). true: Jemand hat etwas bewirkt.
 */
static bool warte_an_wahl(kb_bed_t *b)
{
    if (!b->mit_tasten) {
        kb_abt_niemand(b->lauf);
        return false;
    }
    uint32_t start = jetzt(b);
    uint32_t dauer = b->nachgefragt ? b->nachfrage_ms : b->warte_ms;
    for (;;) {
        b->g->schlafe_ms(b->g->arg, KB_BED_ABFRAGE_MS);
        if (abfragen_im_tag(b, true, true)) {
            b->nachgefragt = false;
            return true;
        }
        if (jetzt(b) - start >= dauer) {
            bool erstes_mal = b->lauf->still == 0;
            if (!erstes_mal && b->lauf->vorgemerkt < 0) {
                b->abgewartet++; // mit einer vorgemerkten Taste wartet Kunibert nicht ab: Er nimmt sie (kb_abt_niemand)
            }
            kb_abt_niemand(b->lauf);
            b->nachgefragt = erstes_mal; // beim ersten Mal kommt die Nachfrage, beim zweiten wartet Kunibert ab
            return false;
        }
    }
}

/**
 * Spielt den Klang der gerade gedrückten Taste (kb_karte_spiele_taste), wenn einer wartet. Ein neuer Druck bricht ihn
 * ab und zählt wie sonst; hat der wieder einen Klang, kommt der als Nächstes. Fehlt die Datei, bleibt es still.
 * true: Währenddessen hat jemand etwas bewirkt.
 */
static bool spiele_tastenklang(kb_bed_t *b, const char *wurzel)
{
    bool bewegt = false;
    while (b->tastenklang != KEIN_KLANG) {
        uint8_t klang = b->tastenklang;
        b->tastenklang = KEIN_KLANG;
        b->unterbrochen = false;
        b->pause_gewuenscht = false;
        licht_zum_lauf(b);
        kb_karte_spiele_taste(wurzel, klang / 2u, klang % 2u == 1u, LAUT_HOECHSTE, senke_mit_tasten, b);
        if (b->pause_gewuenscht) {
            pausiere(b);
        }
        bewegt = bewegt || b->unterbrochen;
    }
    return bewegt;
}

void kb_bed_vor_letztem(kb_bed_t *b, kb_bed_vor_letztem_t fn, void *arg)
{
    b->vor_letztem = fn;
    b->vor_letztem_arg = arg;
}

/**
 * Kommt nach dem Stück, das gleich beginnt, das Ende des Tages? Dann ruft sie b->vor_letztem (einmal je Tag) und liefert
 * true. Geschaut wird auf einer Kopie des Laufs: Der Tag selbst geht danach genau so weiter.
 */
static bool vor_letztem(kb_bed_t *b, const kb_abt_lauf_t *l, const kb_karte_tag_t *aus)
{
    kb_abt_lauf_t danach = *l;
    if (kb_abt_naechstes(&danach).art != KB_ABT_ENDE || danach.fehler) {
        return false;
    }
    kb_karte_tag_t bisher = *aus;
    bisher.zu_ende = true;
    bisher.niemand_da = b->mit_tasten && b->abgewartet > 0 && !b->gedrueckt; // wie am Ende von kb_bed_spiele_tag
    b->vor_letztem(b->vor_letztem_arg, &danach, &bisher);
    return true;
}

void kb_bed_spiele_tag(kb_bed_t *b, const char *wurzel, kb_abt_lauf_t *l, kb_karte_tag_t *aus)
{
    memset(aus, 0, sizeof(*aus));
    b->lauf = l;
    b->takt = 0;
    b->nachgefragt = false;
    b->gedrueckt = false;
    b->abgewartet = 0;
    b->pausen = 0;
    b->pause_gewuenscht = false;
    b->tastenklang = KEIN_KLANG;
    b->abend = false;
    // Die Obergrenze gilt für die Schritte seit dem letzten Druck, der etwas bewirkt hat: Eine Karte mit einem Kreis
    // hört so von selbst auf, ein Kind, das oft „Noch einmal“ drückt, aber nicht.
    unsigned schritte = 0;
    bool vor_letztem_gerufen = false;
    for (;;) {
        if (++schritte > KB_KARTE_TAG_SCHRITTE_MAX) {
            aus->abgebrochen = true;
            break;
        }
        if (spiele_tastenklang(b, wurzel)) {
            schritte = 0;
            b->nachgefragt = false;
        }
        kb_abt_schritt_t s = kb_abt_naechstes(l);
        if (l->fehler) {
            aus->abgebrochen = true;
            break;
        }
        if (s.art == KB_ABT_ENDE) {
            aus->zu_ende = true;
            break;
        }
        if (s.art == KB_ABT_WARTE) {
            b->takt = 0;
            setze_licht(b, KB_LICHT_WAHL, s.tasten, s.vorgemerkt);
            if (warte_an_wahl(b)) {
                schritte = 0;
            }
            continue;
        }
        b->takt = s.takt;
        // Nicht während eines Takts: Dort kann ein Druck den Weg noch ändern (pruefen.mjs lässt einen Takt nie direkt ins
        // Ende laufen, kb_abt_oeffne prüft das aber nicht).
        if (!vor_letztem_gerufen && b->vor_letztem != NULL && s.takt == 0) {
            vor_letztem_gerufen = vor_letztem(b, l, aus);
        }
        kb_spiel_t r;
        for (;;) {
            b->unterbrochen = false;
            b->pause_gewuenscht = false;
            licht_zum_lauf(b);
            r = kb_karte_spiele(wurzel, s.art == KB_ABT_KLANG, s.nummer, LAUT_HOECHSTE, senke_mit_tasten, b);
            if (!b->pause_gewuenscht) {
                break;
            }
            // Nach der Pause beginnt dasselbe Stück von vorn: Kein halber Satz geht verloren.
            pausiere(b);
            schritte = 0;
        }
        if (b->unterbrochen) {
            schritte = 0;
            b->nachgefragt = false;
            aus->unlesbar = 0;
            if (kb_bed_stufe(b) > 0) {
                aus->gespielt++; // ein Stück war zu hören, bis jemand gedrückt hat
            }
            continue;
        }
        if (r == KB_SPIEL_FERTIG) {
            aus->unlesbar = 0;
            if (kb_bed_stufe(b) > 0) {
                aus->gespielt++;
            }
        } else if (r == KB_SPIEL_FEHLT || r == KB_SPIEL_FORMAT) {
            aus->fehlten++;
        } else if (r == KB_SPIEL_LESEN) {
            if (!kb_karte_nur_eine_stelle(wurzel, aus)) {
                break;
            }
        } else {
            aus->abgebrochen = true;
            break;
        }
    }
    // Hat Kunibert abgewartet und den ganzen Tag niemand gedrückt, ist vermutlich niemand da (eingeschlafen, weggegangen):
    // Der Tag zählt dann nicht und beginnt beim nächsten Mal von vorn (kb_karte_tag_zaehlt). Ohne Tasten-Platine nie.
    aus->niemand_da = b->mit_tasten && b->abgewartet > 0 && !b->gedrueckt;
    b->takt = 0;
    b->lauf = NULL;
    b->licht.blitz = KEIN_BLITZ;
    b->g->ton_ende(b->g->arg); // erst ausspielen, dann das Licht: Beim letzten Ton glimmt die Erzähltaste noch
    setze_licht(b, KB_LICHT_AUS, 0, -1);
    b->abend = aus->zu_ende; // das Abendlied ist aus: Das Licht brennt herunter, statt zum nächsten Tag zu rufen
}

bool kb_bed_menue_hinweis(kb_bed_t *b, const char *wurzel, const kb_abt_lauf_t *l, const kb_karte_tag_t *tag, bool alt)
{
    if (alt || l->k == NULL || l->folge >= KB_BED_MENUE_HINWEIS_TAGE || !b->mit_tasten || !b->gedrueckt ||
        !kb_karte_tag_zaehlt(tag, l)) {
        return false;
    }
    uint16_t satz = kb_abt_menue_hinweis_satz(l->k);
    return satz != KB_ABT_KEIN && kb_bed_spiele_stuecke(b, wurzel, &satz, 1) > 0;
}

bool kb_bed_weiter_aus_menue(const kb_bed_t *b)
{
    return b->weiter_aus_menue;
}

bool kb_bed_kein_neuer_tag(kb_bed_t *b, const char *wurzel, const kb_abt_karte_t *k, bool mit_hinweis)
{
    uint16_t satz = kb_abt_kein_neuer_tag_satz(k);
    if (!b->mit_tasten || satz == KB_ABT_KEIN) {
        return false;
    }
    setze_licht(b, KB_LICHT_NICHTS, 0, -1);
    // Wie eine Ansage in der Bereitschaft: Ein Druck bricht ab und bleibt in der Schlange (lang: danach das Menü).
    kb_spiel_t r = kb_karte_spiele(wurzel, false, satz, LAUT_HOECHSTE, senke_ansage, b);
    bool gehoert = r == KB_SPIEL_FERTIG || r == KB_SPIEL_ABBRUCH;
    uint16_t hinweis = kb_abt_menue_hinweis_satz(k);
    // Danach, wenn niemand abgebrochen hat, wie man zum Menü kommt. Fehlt die Datei des ersten Satzes, kommt nur das.
    if (mit_hinweis && r != KB_SPIEL_ABBRUCH && r != KB_SPIEL_LESEN && b->tasten.n == 0 && hinweis != KB_ABT_KEIN) {
        kb_spiel_t h = kb_karte_spiele(wurzel, false, hinweis, LAUT_HOECHSTE, senke_ansage, b);
        gehoert = gehoert || h == KB_SPIEL_FERTIG || h == KB_SPIEL_ABBRUCH;
    }
    b->g->ton_ende(b->g->arg);
    return gehoert;
}
