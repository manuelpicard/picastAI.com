// Prüfstand für das Grundgerät auf dem RP2040 (Prototyp 2): Die echte Firmware läuft auf dem Rechner, und ein
// simuliertes Kind drückt die Tasten. Übersetzt werden dieselben Dateien wie für das Gerät (main/kb_rp_main.c,
// main/kb_rp_datei.c, kb_abenteuer.c, kb_karte.c, kb_bedienung.c, kb_seesaw.c); nur das Pico-SDK und FatFs sind
// ersetzt (test/sim/). Die Uhr ist simuliert und läuft nur, wenn die Firmware schläft oder auf den Verstärker wartet.
// Die DMA spielt den Ton im selben Tempo wie am Gerät (24 000 Werte der Datei je Sekunde) und meldet sich nach jedem Stück.
//
// Jedes Einschalten ist ein eigener Prozess (fork): Der Speicher ist danach weg, die Karte bleibt. So lässt sich der
// Strom an jeder Stelle abschalten, auch mitten im Schreiben des Stands (FatFs-Ersatz: eine neu angelegte Datei ist
// leer, bis f_close sie schreibt).
//
// Das Kind sieht nur, was ein Kind sieht: welche Tasten wie leuchten und ob etwas zu hören ist. Daraus entscheidet es,
// je nach Art (brav, mutig, ungeduldig, klein, still, ...), wann es was drückt. Dazu gibt es Abläufe mit festen
// Schritten (Bücher, Menü, Festhalten, Ausschalten). Nach jedem Einschalten prüft der Prüfstand den Stand auf der Karte.
//
// Aufruf: pruefstand <Karte> <Tonlängen> <Ordner für Protokolle> [Szenario ...]   (Szenarien: siehe SZENARIEN unten)
// Bauen und Aufruf: firmware/rp2040/README.md, Abschnitt „Prüfstand“. Auf keinem Gerät gelaufen; ersetzt die Abnahme
// am Gerät nicht.
#define _GNU_SOURCE
#include <dirent.h>
#include <errno.h>
#include <signal.h>
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <sys/wait.h>
#include <unistd.h>

#include "diskio.h"
#include "ff.h"
#include "kb_abenteuer.h"
#include "kb_bedienung.h"
#include "kb_karte.h"
#include "kb_rp_absturz.h"
#include "kb_rp_config.h"
#include "kb_rp_hoch.h"
#include "kb_seesaw.h"
#include "sim_pico.h"

int kb_geraet_main(void); // main() aus main/kb_rp_main.c, beim Übersetzen umbenannt

enum { E = 1u << KB_BED_ERZAEHL, SW = 1u << KB_BED_SCHWERT, SCH = 1u << KB_BED_SCHILD, LA = 1u << KB_BED_LATERNE };
static const uint TASTE_PIN[4] = { KB_PIN_TASTE_ERZAEHL, KB_PIN_TASTE_SCHWERT, KB_PIN_TASTE_SCHILD, KB_PIN_TASTE_LATERNE };
static const uint LICHT_PIN[4] = { KB_PIN_LICHT_ERZAEHL, KB_PIN_LICHT_SCHWERT, KB_PIN_LICHT_SCHILD, KB_PIN_LICHT_LATERNE };
static const char *const TASTE_NAME[4] = { "Erzähltaste", "Schwert", "Schild", "Laterne" };

#define VERSTAERKER_AN_US 7500 /**< so lange braucht der MAX98357A nach dem Einschalten höchstens (Datenblatt); davor hört man nichts */
#define TON_AMPL   20000 /**< so laut sind die Tondateien des Prüfstands (Stufe 10 lässt sie unverändert) */
#define PROBE_US   50000u /**< so oft schaut das Kind auf das Licht */
#define RING       32u
#define STILL_PROBEN 15u /**< 0,75 s still: Das Licht ist angekommen (die Firmware blinkt höchstens 0,6 s je Hälfte) */

// ---------------------------------------------------------------------------------------------------------------
// Was das Kind tut: Arten und feste Abläufe
// ---------------------------------------------------------------------------------------------------------------

typedef struct {
    const char *name;
    int denk_min_ms, denk_max_ms; /**< Bedenkzeit an einer Wahl, ab dem Licht */
    int vorliebe;                 /**< -1 zufällig, sonst KB_ABT_SCHWERT, _SCHILD, _LATERNE */
    int p_bestaetigen;            /**< % nach der Ansage dieselbe Taste noch einmal */
    int p_andere;                 /**< % nach der Ansage eine andere leuchtende Taste */
    int nie_waehlen;              /**< drückt an keiner Wahl */
    int p_sofort;                 /**< % schon während der Frage drücken */
    int p_doppelt;                /**< % zweimal schnell hintereinander */
    int start_extra;              /**< so oft hämmert es beim Start zusätzlich auf die Erzähltaste (höchstens) */
    int pro10_erzaehl;            /**< Erzähltaste mitten im Erzählen, je 10 Minuten */
    int pro10_dunkel;             /**< eine dunkle Wahltaste mitten im Erzählen, je 10 Minuten */
    int pro10_hau;                /**< alle vier Tasten mit der Hand, je 10 Minuten (überall) */
    int pro10_zufall;             /**< irgendeine Taste, irgendwann, je 10 Minuten (überall) */
    int p_lang;                   /**< % der Zufallsdrücke lang gehalten (1,2 bis 6 s) */
    int pause_weiter_ms;          /**< Stille mitten im Tag: so lange, bis es die Erzähltaste drückt (0 = nie) */
    int takt_min_ms, takt_max_ms; /**< im Takt: wann es drückt, ab dem Licht */
} profil_t;

enum { P_BRAV, P_MUTIG, P_VORSICHTIG, P_NEUGIERIG, P_UNGEDULDIG, P_KLEIN, P_STILL, P_GRUEBLER, P_ANZAHL };

static const profil_t PROFILE[P_ANZAHL] = {
    [P_BRAV] = { .name = "brav (7 Jahre, hört zu, drückt zweimal)", .denk_min_ms = 3000, .denk_max_ms = 8000,
                 .vorliebe = -1, .p_bestaetigen = 85, .p_andere = 10, .pause_weiter_ms = 2500, .takt_min_ms = 3000,
                 .takt_max_ms = 9000 },
    [P_MUTIG] = { .name = "mutig (nimmt am liebsten das Schwert)", .denk_min_ms = 2000, .denk_max_ms = 5000,
                  .vorliebe = KB_ABT_SCHWERT, .p_bestaetigen = 95, .p_sofort = 10, .pause_weiter_ms = 2000,
                  .takt_min_ms = 1500, .takt_max_ms = 6000 },
    [P_VORSICHTIG] = { .name = "vorsichtig (nimmt am liebsten den Schild)", .denk_min_ms = 5000, .denk_max_ms = 9000,
                       .vorliebe = KB_ABT_SCHILD, .p_bestaetigen = 90, .p_andere = 5, .pause_weiter_ms = 3000,
                       .takt_min_ms = 4000, .takt_max_ms = 10000 },
    [P_NEUGIERIG] = { .name = "neugierig (Laterne, probiert alle Tasten)", .denk_min_ms = 3000, .denk_max_ms = 7000,
                      .vorliebe = KB_ABT_LATERNE, .p_bestaetigen = 55, .p_andere = 40, .pause_weiter_ms = 2500,
                      .takt_min_ms = 2000, .takt_max_ms = 8000 },
    [P_UNGEDULDIG] = { .name = "ungeduldig (6 Jahre, drückt sofort, hämmert)", .denk_min_ms = 300, .denk_max_ms = 2000,
                       .vorliebe = -1, .p_bestaetigen = 90, .p_andere = 10, .p_sofort = 60, .p_doppelt = 35,
                       .start_extra = 3, .pro10_erzaehl = 4, .pro10_dunkel = 10, .pause_weiter_ms = 1500,
                       .takt_min_ms = 300, .takt_max_ms = 3000 },
    [P_KLEIN] = { .name = "klein (4 Jahre, haut drauf)", .denk_min_ms = 500, .denk_max_ms = 15000, .vorliebe = -1,
                  .p_bestaetigen = 30, .p_andere = 40, .p_sofort = 30, .p_doppelt = 30, .start_extra = 4,
                  .pro10_erzaehl = 10, .pro10_dunkel = 30, .pro10_hau = 6, .pro10_zufall = 30, .p_lang = 25,
                  .pause_weiter_ms = 4000, .takt_min_ms = 200, .takt_max_ms = 8000 },
    [P_STILL] = { .name = "still (hört nur zu, drückt nie)", .vorliebe = -1, .nie_waehlen = 1, .pause_weiter_ms = 3000 },
    [P_GRUEBLER] = { .name = "Grübler (drückt einmal, dann nicht mehr)", .denk_min_ms = 6000, .denk_max_ms = 12000,
                     .vorliebe = -1, .pause_weiter_ms = 3000, .takt_min_ms = 4000, .takt_max_ms = 9000 },
};

/** Schritte eines festen Ablaufs. Ein Schritt ist fertig, wenn seine Bedingung erfüllt ist. */
typedef enum {
    S_ENDE = 0,
    S_BEREIT,      /**< warten, bis das Gerät bereit ist (Erzähltaste atmet, still) */
    S_WAHL,        /**< warten, bis eine Wahl leuchtet und die Frage zu Ende ist */
    S_TON,         /**< warten, bis etwas zu hören ist */
    S_STILL,       /**< warten, bis a ms lang nichts zu hören war */
    S_ZEIT,        /**< a ms warten */
    S_DRUECK,      /**< Tasten a für b ms drücken */
    S_AKKORD,      /**< Taste a halten (b ms), dazu nach 300 ms Taste c kurz */
    S_TAG,         /**< einen Tag mit Art a spielen, bis er zu Ende ist */
    S_TAG_BIS_WAHL,/**< mit Art a spielen bis zur Wahl Nummer b dieses Tages (dann stehen bleiben) */
    S_HAND,        /**< mit der ganzen Hand auf alle vier Tasten (fast zugleich, jede ein wenig anders) */
    S_AUS,         /**< ausschalten */
    S_MARKE        /**< Text ins Protokoll */
} schritt_art_t;

typedef struct {
    schritt_art_t art;
    int a, b, c;
    const char *text;
} schritt_t;

typedef struct {
    int profil;            /**< Art des Kindes, wenn kein fester Ablauf */
    int tage;              /**< nach so vielen Tagen hört es auf zu drücken */
    int aus_nach_ende_ms;  /**< nach dem letzten Tag: so lange, dann schaltet es aus; -1 = lässt es an */
    uint64_t aus_bei_us;   /**< ausschalten zu dieser Zeit seit dem Einschalten (UINT64_MAX: nie) */
    long schnitt_bei;      /**< Strom aus beim n-ten Schreibschritt auf der Karte (-1: nie) */
    uint64_t grenze_us;    /**< längste Zeit eines Einschaltens */
    const schritt_t *ablauf; /**< fester Ablauf oder NULL */
    uint64_t saat;
    int ton_aus_letztes;   /**< schaltet aus, sobald das letzte Stück des Tages (mit dem Abendlied) beginnt */
    uint32_t uhr_start_ms; /**< so steht die Uhr der Firmware (Millisekunden, 32 Bit) beim Einschalten; sonst 0 */
} auftrag_t;

// ---------------------------------------------------------------------------------------------------------------
// Zustand eines Einschaltens (im Kindprozess)
// ---------------------------------------------------------------------------------------------------------------

typedef struct {
    uint64_t zeit_us;
    int grund;             /**< 0 ausgeschaltet, 1 Zeitgrenze, 2 Strom aus beim Schreiben, 3 hängt */
    int tage_ende, gespeichert, zaehlt_nicht, bereit, buch_geschrieben;
    int max_ampl, ton_ohne_verstaerker, stufe_min, stufe_max, pieps;
    int fehler_zeilen, einhaengen;
    int verstaerker_vorlauf_min_us; /**< kürzeste Zeit vom Einschalten des Verstärkers bis zum ersten Ton */
    int tastenklang[2];   /**< so oft begann ein Tastenklang: [0] beim ersten Druck, [1] nach der Entscheidung */
    int dunkel_erzaehlt;  /**< Proben, in denen erzählt wurde und gar keine Taste leuchtete (seit 22.12.2026: nie) */
    int satz[7];          /**< so oft gehört: feste Sätze des Geräts (M_BUCH ... M_KEIN_NEU) */
    int tag_beginn;       /**< so viele Tage begonnen */
    int pieps_stufe;      /**< Lautstärke des letzten Pieps (-1: keiner) */
    int letztes_stueck;   /**< so oft begann ein Stück mit Abendlied (das letzte des Tages) */
    int licht_an_s;       /**< so lange leuchtete mindestens eine Taste (Sekunden) */
    int dunkel_von_selbst;/**< so oft gingen alle Lichter aus (und blieben 2 s aus), weil KB_DUNKEL_S lang niemand
                               drückte und nichts spielte */
    int geweckt;          /**< so oft ging danach wieder ein Licht an */
    int licht_zu_lang;    /**< Proben mit Licht, obwohl schon über KB_DUNKEL_S + 2 s niemand drückt und nichts spielt */
    int falscher_tag;     /**< so oft bot das Gerät einen anderen Tag an, als nach dem Stand auf der Karte dran ist */
    char letzte[200];
} ergebnis_t;

static char g_karte[1100];
static float *g_dauer[2];
static unsigned g_n_dauer[2];
static float *g_ausklang; /**< je Tonstück: nach so vielen Sekunden spielt nur noch das Abendlied (sonst -1) */
static unsigned g_n_ausklang; /**< so viele Tonstücke mit Abendlied hat die Karte */
enum { M_KEINE = 0, M_BUCH, M_TITEL, M_MENUE, M_ZWEITER, M_HINWEIS, M_KEIN_NEU };
static const char *const M_NAME[] = { "", "buch", "titel", "menue", "zweiter", "hinweis", "keinneu" };
/** So viele Tonstücke kann die Karte haben (Nummern sind uint16_t, Dateinamen fünfstellig). Bis 18.12.2026 waren es
 * 4096; Nummern darüber fielen still heraus, und der Prüfstand hörte die festen Sätze nicht mehr. */
#define PS_MAX_STUECKE 65536u
static uint8_t g_marke[PS_MAX_STUECKE]; /**< je Tonstück: fester Satz des Geräts (M_...) */
// Die Tage und Staffeln der Karte (dauern.mjs, Zeilen F und S), damit der Prüfstand den Stand ohne die Firmware versteht.
static char g_folge_id[KB_ABT_MAX_FOLGEN][80];
static int g_n_folgen;
static struct {
    int tage;
    bool bis_zum_sieg; /**< der letzte Tag kommt wieder, bis Kunibert gewinnt */
} g_staffel[KB_ABT_MAX_FOLGEN];
static int g_n_staffeln;
static int g_ampl_stufe[KB_TON_LAUT_STUFEN];
static int g_ampl_pieps[KB_TON_LAUT_STUFEN];
static uint16_t g_pwm[256];
static FILE *g_log;
static uint64_t g_welt_us;
static int g_pipe = -1;
static auftrag_t g_a;
static ergebnis_t g_erg;

static uint64_t g_us;
static unsigned long g_ohne_zeit;
static uint64_t g_zufall = 88172645463325252ull;

static uint32_t zufall(void)
{
    g_zufall ^= g_zufall >> 12;
    g_zufall ^= g_zufall << 25;
    g_zufall ^= g_zufall >> 27;
    return (uint32_t)((g_zufall * 2685821657736338717ull) >> 32);
}
static int zwischen(int a, int b)
{
    return b <= a ? a : a + (int)(zufall() % (uint32_t)(b - a + 1));
}
static bool prozent(int p)
{
    return (int)(zufall() % 100u) < p;
}

static void logz(const char *fmt, ...)
{
    fprintf(g_log, "%llu ", (unsigned long long)((g_welt_us + g_us) / 1000u));
    va_list a;
    va_start(a, fmt);
    vfprintf(g_log, fmt, a);
    va_end(a);
    fputc('\n', g_log);
}

static _Noreturn void strom_aus(int grund, const char *warum)
{
    logz("AUS %s", warum);
    fflush(g_log);
    g_erg.zeit_us = g_us;
    g_erg.grund = grund;
    if (g_pipe >= 0) {
        ssize_t n = write(g_pipe, &g_erg, sizeof(g_erg));
        (void)n;
    }
    _exit(0);
}

// Für „Licht aus, wenn niemand spielt“ (seit 17.12.2026): Was das Gerät wach hält, so wie der Prüfstand es sieht.
static uint64_t g_zuletzt_gedrueckt_us; /**< zuletzt ging bei einer Abfrage eine Taste neu herunter */
static uint64_t g_karte_gelesen_us;     /**< zuletzt hat die Firmware die Karte gelesen (danach ist das Licht wach) */
static uint64_t g_abend_us;             /**< zuletzt war ein Tag zu Ende (0: noch keiner); beim Start eines Tages wieder 0 */
static bool g_licht_war_an;
static uint64_t g_licht_an_us;
static uint64_t g_dunkel_seit_us;       /**< seit dann ist alles aus, nach langer Ruhe (0: nicht); zählt nach 2 s */
static bool g_dunkel_gezaehlt;          /**< „dunkel von selbst“ gezählt: Das nächste Licht zählt als „geweckt“ */

// --- Protokoll der Firmware (printf in kb_rp_main.c) ---

static bool g_im_tag;
static int g_tage_heute;
static bool g_fertig; /**< das Kind hat genug gespielt */
static int g_wahlen_heute;
static void kind_tag_beginnt(void);
static void kind_tag_endet(void);
static int naechster_tag(int buch);

/** Das Gerät ist bereit und sagt, welcher Tag dran ist (-1: keiner). Stimmt das mit dem Stand auf der Karte? */
static void tag_angeboten(int buch, int tag)
{
    int soll = naechster_tag(buch);
    g_erg.bereit++;
    if (tag != soll) {
        g_erg.falscher_tag++;
        logz("PRUEFUNG-FEHLER Buch %d: Das Gerät bietet Tag %d an, nach dem Stand ist Tag %d dran", buch, tag, soll);
    }
}

int sim_printf(const char *fmt, ...)
{
    char b[600];
    va_list a;
    va_start(a, fmt);
    int n = vsnprintf(b, sizeof(b), fmt, a);
    va_end(a);
    size_t l = strlen(b);
    while (l > 0 && (b[l - 1] == '\n' || b[l - 1] == '\r')) {
        b[--l] = 0;
    }
    logz("LOG %s", b);
    snprintf(g_erg.letzte, sizeof(g_erg.letzte), "%.199s", b);
    int buch = 0, tag = 0;
    if (strncmp(b, "Karte gelesen", 13) == 0) {
        g_karte_gelesen_us = g_us; // gleich danach weckt die Firmware das Licht (kb_bed_wecken)
    }
    if (strstr(b, " beginnt") != NULL && strncmp(b, "Tag ", 4) == 0) {
        g_abend_us = 0;
        kind_tag_beginnt();
    } else if (strstr(b, " zu Ende:") != NULL) {
        g_erg.tage_ende++;
        g_abend_us = g_us;
        kind_tag_endet();
    } else if (sscanf(b, "Bereit. Buch %d, die Erzähltaste startet Tag %d", &buch, &tag) == 2) {
        tag_angeboten(buch, tag);
    } else if (strstr(b, "sind gespielt") != NULL && sscanf(b, "Buch %d:", &buch) == 1) {
        tag_angeboten(buch, -1);
    } else if (strstr(b, "zählt nicht") != NULL) {
        g_erg.zaehlt_nicht++;
    } else if (strstr(b, "nicht sauber") != NULL || strstr(b, "lässt sich nicht") != NULL || strstr(b, "passt nicht") != NULL
               || strstr(b, "Ton steht") != NULL) {
        g_erg.fehler_zeilen++;
    }
    return n;
}

// ---------------------------------------------------------------------------------------------------------------
// Uhr, DMA und Interrupt
// ---------------------------------------------------------------------------------------------------------------

pio_hw_t sim_pio0;
uint32_t sim_ton_rate = 1;
/** Ein DMA-Kanal: spielt n Wörter ab quelle und stößt danach den Kanal kette an, wie am Gerät. */
typedef struct {
    const uint32_t *quelle;
    uint32_t n;
    uint kette;
    bool irq1_an, irq1_status;
} dma_kanal_t;
static dma_kanal_t g_dma[2];
static int g_dma_vergeben;
static int g_dma_jetzt = -1; /**< dieser Kanal spielt gerade (-1: noch keiner) */
static uint64_t g_dma_ende;
static uint64_t g_dma_rest;  /**< was beim Umrechnen von Wörtern in Mikrosekunden übrig bleibt: So geht die Uhr nicht falsch */
static irq_handler_t g_irq;
static bool g_verstaerker;
static uint64_t g_verstaerker_an_us;
static bool g_seit_an_gehoert;
static uint64_t g_zuletzt_hoerbar_us;
static int g_stufe_zuletzt = -1;
static bool g_pieps_laeuft;
static bool g_pieps_stufe_gehoert; /**< bei diesem Pieps ist die Lautstärke schon erkannt */

static uint8_t g_hell[4];
static uint8_t g_ring[RING][4];
static unsigned g_ring_n;
static void licht_probe(void);
static void kind_zeit(void);

/** Was zu hören ist, je 21 ms (KB_TON_BLOCK Werte): An der Spitze erkennt der Prüfstand die Lautstärke und den Pieps. */
static void ton_erkennen(int spitze)
{
    for (int s = 0; s < KB_TON_LAUT_STUFEN; s++) {
        if (spitze == g_ampl_stufe[s]) {
            g_pieps_laeuft = false;
            if (s != g_stufe_zuletzt) {
                logz("LAUT %d", s);
                g_stufe_zuletzt = s;
            }
            if (g_erg.stufe_min < 0 || s < g_erg.stufe_min) {
                g_erg.stufe_min = s;
            }
            if (s > g_erg.stufe_max) {
                g_erg.stufe_max = s;
            }
            return;
        }
    }
    if (!g_pieps_laeuft) {
        g_pieps_laeuft = true;
        g_pieps_stufe_gehoert = false;
        g_erg.pieps++;
    }
    for (int s = 0; s < KB_TON_LAUT_STUFEN && !g_pieps_stufe_gehoert; s++) {
        if (spitze == g_ampl_pieps[s]) { // beim Ein- und Ausblenden ist er leiser: dann sagt es das nächste Mal
            g_pieps_stufe_gehoert = true;
            g_erg.pieps_stufe = s;
            logz("PIEPS %d", s);
        }
    }
}

/** Ein Stück Ton ist gespielt (2,7 ms). dauer_us: so lange spielte es. */
static void ton_auswerten(int spitze, uint64_t dauer_us)
{
    static int hoechste;
    static unsigned stuecke;
    if (spitze > 0) {
        if (!g_verstaerker) {
            g_erg.ton_ohne_verstaerker++;
        } else if (!g_seit_an_gehoert) {
            g_seit_an_gehoert = true;
            int seit_an = (int)(g_dma_ende - g_verstaerker_an_us) - (int)dauer_us;
            if (g_erg.verstaerker_vorlauf_min_us < 0 || seit_an < g_erg.verstaerker_vorlauf_min_us) {
                g_erg.verstaerker_vorlauf_min_us = seit_an;
            }
        }
        g_zuletzt_hoerbar_us = g_dma_ende;
        if (spitze > g_erg.max_ampl) {
            g_erg.max_ampl = spitze;
        }
        hoechste = spitze > hoechste ? spitze : hoechste;
        stuecke++;
    }
    if (stuecke > 0 && (spitze == 0 || stuecke * dauer_us >= 21000u)) {
        ton_erkennen(hoechste);
        hoechste = 0;
        stuecke = 0;
    }
    if (spitze == 0) {
        g_pieps_laeuft = false;
    }
}

static uint64_t dma_dauer_us(uint32_t n)
{
    uint64_t zaehler = (uint64_t)n * 1000000u + g_dma_rest;
    g_dma_rest = zaehler % sim_ton_rate;
    return zaehler / sim_ton_rate;
}

static void dma_fertig(void)
{
    dma_kanal_t *k = &g_dma[g_dma_jetzt];
    // Nur jedes zweite Wort: Das sind die Werte der Datei. Dazwischen liegen berechnete (kb_rp_hoch.h), und die gehen an
    // den Kanten eines Rechtecktons etwas über die Spitze hinaus.
    int spitze = 0;
    for (uint32_t i = 0; i < k->n; i += KB_HOCH_FAKTOR) {
        int w = (int16_t)(uint16_t)(k->quelle[i] >> 16);
        int b = w < 0 ? -w : w;
        if (b > spitze) {
            spitze = b;
        }
    }
    ton_auswerten(spitze, (uint64_t)k->n * 1000000u / sim_ton_rate);
    // Erst spielt der andere Kanal weiter, dann meldet sich die Unterbrechung, wie am Gerät.
    k->irq1_status = true;
    g_dma_jetzt = (int)k->kette;
    g_dma_ende += dma_dauer_us(g_dma[g_dma_jetzt].n);
    if (g_irq != NULL && k->irq1_an) {
        g_irq();
    }
}

static void vorlauf(uint64_t bis)
{
    while (g_us < bis || (g_dma_jetzt >= 0 && g_dma_ende <= bis)) {
        uint64_t naechst = bis;
        if (g_dma_jetzt >= 0 && g_dma_ende < naechst) {
            naechst = g_dma_ende;
        }
        uint64_t probe = (g_us / PROBE_US + 1u) * PROBE_US;
        if (probe < naechst) {
            naechst = probe;
        }
        if (naechst < g_us) {
            naechst = g_us;
        }
        g_us = naechst;
        if (g_us % PROBE_US == 0) {
            licht_probe();
        }
        if (g_dma_jetzt >= 0 && g_dma_ende <= g_us) {
            dma_fertig();
        }
        if (g_us >= g_a.aus_bei_us) {
            strom_aus(0, "ausgeschaltet (Schalter)");
        }
        if (g_us >= g_a.grenze_us) {
            strom_aus(1, "Zeitgrenze des Prüfstands");
        }
    }
    g_ohne_zeit = 0;
    kind_zeit();
}

static void ohne_zeit(void)
{
    if (++g_ohne_zeit > 50000000ul) {
        logz("HAENGT: Die Firmware fragt seit 50 Millionen Mal ab, ohne dass Zeit vergeht.");
        strom_aus(3, "hängt");
    }
}

absolute_time_t get_absolute_time(void)
{
    ohne_zeit();
    return g_us;
}
uint32_t to_ms_since_boot(absolute_time_t t)
{
    // Wie am Gerät: 32 Bit, läuft nach 49,7 Tagen über. Mit uhr_start_ms beginnt die Uhr kurz vor dem Überlauf
    // (Szenario „uhr“): So, als wäre das Gerät schon wochenlang an.
    return (uint32_t)(t / 1000u) + g_a.uhr_start_ms;
}
absolute_time_t make_timeout_time_ms(uint32_t ms)
{
    return g_us + (uint64_t)ms * 1000u;
}
bool time_reached(absolute_time_t t)
{
    ohne_zeit();
    return g_us >= t;
}
void sleep_ms(uint32_t ms)
{
    vorlauf(g_us + (uint64_t)ms * 1000u);
}
bool stdio_init_all(void)
{
    return true;
}
void __wfi(void)
{
    vorlauf(g_dma_jetzt >= 0 ? g_dma_ende : g_us + 1000u);
}

int pio_add_program(PIO pio, const pio_program_t *program)
{
    (void)pio, (void)program;
    return 0;
}
int pio_claim_unused_sm(PIO pio, bool required)
{
    (void)pio, (void)required;
    return 0;
}
uint pio_get_dreq(PIO pio, uint sm, bool is_tx)
{
    (void)pio, (void)sm, (void)is_tx;
    return 0;
}
void pio_sm_set_enabled(PIO pio, uint sm, bool enabled)
{
    (void)pio, (void)sm, (void)enabled;
}
int dma_claim_unused_channel(bool required)
{
    (void)required;
    if (g_dma_vergeben >= 2) {
        fprintf(stderr, "Prüfstand: Er kennt nur zwei DMA-Kanäle.\n");
        exit(2);
    }
    return g_dma_vergeben++;
}
dma_channel_config dma_channel_get_default_config(uint channel)
{
    return (dma_channel_config){ .kette = channel };
}
void channel_config_set_transfer_data_size(dma_channel_config *c, enum dma_channel_transfer_size size)
{
    (void)c, (void)size;
}
void channel_config_set_read_increment(dma_channel_config *c, bool incr)
{
    (void)c, (void)incr;
}
void channel_config_set_write_increment(dma_channel_config *c, bool incr)
{
    (void)c, (void)incr;
}
void channel_config_set_dreq(dma_channel_config *c, uint dreq)
{
    (void)c, (void)dreq;
}
void channel_config_set_ring(dma_channel_config *c, bool write, uint size_bits)
{
    c->ring_bits = write ? 0 : size_bits;
}
void channel_config_set_chain_to(dma_channel_config *c, uint chain_to)
{
    c->kette = chain_to;
}
void dma_channel_configure(uint channel, const dma_channel_config *config, volatile void *write_addr,
                           const volatile void *read_addr, uint transfer_count, bool trigger)
{
    (void)write_addr;
    // Der Prüfstand spielt jedes Stück von vorn. Am Gerät stimmt das nur, wenn die Adresse genau im Stück im Kreis läuft.
    uintptr_t ab = (uintptr_t)read_addr;
    if (config->ring_bits == 0 || (1u << config->ring_bits) != transfer_count * 4u || ab % (1u << config->ring_bits) != 0) {
        fprintf(stderr, "Prüfstand: Kanal %u läuft nicht genau in seinem Stück im Kreis.\n", channel);
        exit(2);
    }
    g_dma[channel].quelle = (const uint32_t *)ab;
    g_dma[channel].n = transfer_count;
    g_dma[channel].kette = config->kette;
    if (trigger) {
        dma_channel_start(channel);
    }
}
void dma_channel_start(uint channel)
{
    g_dma_jetzt = (int)channel;
    g_dma_ende = g_us + dma_dauer_us(g_dma[channel].n);
}
void dma_channel_set_irq1_enabled(uint channel, bool enabled)
{
    g_dma[channel].irq1_an = enabled;
}
bool dma_channel_get_irq1_status(uint channel)
{
    return g_dma[channel].irq1_status;
}
void dma_channel_acknowledge_irq1(uint channel)
{
    g_dma[channel].irq1_status = false;
}
void irq_add_shared_handler(uint num, irq_handler_t handler, uint8_t order_priority)
{
    (void)num, (void)order_priority;
    g_irq = handler;
}
void irq_set_enabled(uint num, bool enabled)
{
    (void)num, (void)enabled;
}

// --- GPIO und PWM ---

static uint8_t kind_tasten(uint64_t t);

void gpio_init(uint gpio)
{
    (void)gpio;
}
void gpio_set_dir(uint gpio, bool out)
{
    (void)gpio, (void)out;
}
void gpio_pull_up(uint gpio)
{
    (void)gpio;
}
void gpio_set_function(uint gpio, gpio_function_t fn)
{
    (void)gpio, (void)fn;
}
bool gpio_get(uint gpio)
{
    ohne_zeit();
    for (unsigned i = 0; i < 4; i++) {
        if (gpio == TASTE_PIN[i]) {
            return ((kind_tasten(g_us) >> i) & 1u) == 0; // gedrückt = 0
        }
    }
    return true;
}
void gpio_put(uint gpio, bool value)
{
    if ((int)gpio == KB_PIN_VERSTAERKER_AN) {
        if (value && !g_verstaerker) {
            g_verstaerker_an_us = g_us;
            g_seit_an_gehoert = false;
        }
        g_verstaerker = value;
    }
}
uint pwm_gpio_to_slice_num(uint gpio)
{
    return (gpio >> 1u) & 7u;
}
pwm_config pwm_get_default_config(void)
{
    return (pwm_config){ 0, 0, 0xFFFF };
}
void pwm_init(uint slice_num, pwm_config *c, bool start)
{
    (void)slice_num, (void)c, (void)start;
}
void pwm_set_gpio_level(uint gpio, uint16_t level)
{
    for (unsigned i = 0; i < 4; i++) {
        if (gpio == LICHT_PIN[i]) {
            unsigned lo = 0, hi = 255;
            while (lo < hi) { // kleinste Helligkeit, deren Wert nicht unter level liegt
                unsigned m = (lo + hi) / 2;
                if (g_pwm[m] < level) {
                    lo = m + 1;
                } else {
                    hi = m;
                }
            }
            g_hell[i] = (uint8_t)lo;
        }
    }
}

// ---------------------------------------------------------------------------------------------------------------
// Licht, wie das Kind es sieht
// ---------------------------------------------------------------------------------------------------------------

typedef enum { LK_AUS, LK_SCHWACH, LK_AN, LK_ATMET, LK_BLINKT } lk_t;
static const char *const LK_NAME[] = { "aus", "schwach", "an", "atmet", "blinkt" };

static void fenster(unsigned led, unsigned proben, int *mn, int *mx)
{
    *mn = 255;
    *mx = 0;
    if (proben > g_ring_n) {
        proben = g_ring_n;
    }
    for (unsigned k = 0; k < proben; k++) {
        int v = g_ring[(g_ring_n - 1u - k) % RING][led];
        *mn = v < *mn ? v : *mn;
        *mx = v > *mx ? v : *mx;
    }
    if (proben == 0) {
        *mn = *mx = g_hell[led];
    }
}

static lk_t wert_klasse(int v)
{
    return v < 8 ? LK_AUS : v < 130 ? LK_SCHWACH : LK_AN;
}

/**
 * So sieht ein Kind eine Taste über die letzten Proben: aus, schwach, an, atmet oder blinkt. Ein Wechsel des Lichts
 * (dunkel, dann beginnt die Wahl; die vorgemerkte Taste pulst, dann wird es dunkel) ist kein Blinken und kein Atmen:
 * Steht das Licht seit STILL_PROBEN still, ist es angekommen (jedes Blinken der Firmware wechselt schneller, und Atmen
 * ändert sich stetig). Nur ein Sprung im Fenster zählt als der Wert danach. Atmen braucht viele verschiedene
 * Zwischenwerte, nicht eine Stufe (Pulsen zwischen 50 und 255, dann aus, sind drei Stufen).
 */
static lk_t klasse(unsigned led, unsigned proben)
{
    int mn, mx;
    fenster(led, proben, &mn, &mx);
    if (mx < 8) {
        return LK_AUS;
    }
    if (mx - mn < 25) {
        return mx < 130 ? LK_SCHWACH : LK_AN;
    }
    unsigned n = proben > g_ring_n ? g_ring_n : proben, nahe = 0, wechsel = 0, still = 0;
    int zuletzt = g_ring[(g_ring_n - 1u) % RING][led];
    while (still < n && abs(g_ring[(g_ring_n - 1u - still) % RING][led] - zuletzt) <= 12) {
        still++;
    }
    if (still >= STILL_PROBEN) {
        return wert_klasse(zuletzt);
    }
    int seite = -1, zw_mn = 255, zw_mx = 0;
    for (unsigned k = 0; k < n; k++) {
        int v = g_ring[(g_ring_n - 1u - k) % RING][led];
        int s = abs(v - mn) <= 12 ? 0 : abs(v - mx) <= 12 ? 1 : -1;
        if (s >= 0) {
            nahe++;
            wechsel += seite >= 0 && s != seite;
            seite = s;
        } else {
            zw_mn = v < zw_mn ? v : zw_mn;
            zw_mx = v > zw_mx ? v : zw_mx;
        }
    }
    if (nahe * 10u < n * 8u && zw_mx - zw_mn >= 25) {
        return LK_ATMET;
    }
    if (wechsel >= 2) {
        return LK_BLINKT;
    }
    return wert_klasse(zuletzt);
}

static lk_t g_lk_geloggt[4] = { 99, 99, 99, 99 }, g_lk_neu[4];
static int g_lk_gleich;

/**
 * Licht aus, wenn niemand spielt (seit 17.12.2026): Leuchtet noch etwas, obwohl schon länger als KB_DUNKEL_S (und 2 s
 * Spielraum) keine Taste neu gedrückt wurde, nichts zu hören war und keine Karte gelesen wurde, ist das ein Fehler.
 * Nach dem Ende eines Tages gilt statt KB_DUNKEL_S die kürzere Zeit KB_BED_HERUNTER_MS (seit 22.12.2026).
 * Gehen alle Lichter nach so langer Ruhe aus und bleiben 2 s aus, zählt das einmal als „dunkel von selbst“ (das Blinken
 * ohne Karte geht dazwischen kurz aus und zählt nicht). Geht danach wieder ein Licht an, zählt das als „geweckt“.
 */
static void ruhe_pruefen(void)
{
    bool an = (g_hell[0] | g_hell[1] | g_hell[2] | g_hell[3]) != 0;
    uint64_t wach = g_zuletzt_gedrueckt_us;
    wach = g_zuletzt_hoerbar_us > wach ? g_zuletzt_hoerbar_us : wach;
    wach = g_karte_gelesen_us > wach ? g_karte_gelesen_us : wach;
    uint64_t ruhe = g_us > wach ? g_us - wach : 0;
    if (an) {
        g_licht_an_us += PROBE_US;
        g_erg.licht_an_s = (int)(g_licht_an_us / 1000000u);
    }
    if (KB_DUNKEL_S > 0) {
        // Nach dem Abendlied brennt das Licht schneller herunter (KB_BED_HERUNTER_MS), solange niemand drückt. Die
        // letzten Sekunden davor ist es schon so schwach, dass es als aus gilt.
        bool abend = g_abend_us != 0 && g_zuletzt_gedrueckt_us <= g_abend_us && g_karte_gelesen_us <= g_abend_us;
        uint64_t grenze = abend ? KB_BED_HERUNTER_MS * 1000ull : (uint64_t)KB_DUNKEL_S * 1000000u;
        uint64_t frueher = abend ? 5000000u : 1000000u;
        if (an && ruhe > grenze + 2000000u) {
            if (g_erg.licht_zu_lang++ == 0) {
                logz("FEHLER Licht an, obwohl seit %llu s niemand drückt und nichts spielt",
                     (unsigned long long)(ruhe / 1000000u));
            }
        }
        if (an) {
            g_dunkel_seit_us = 0;
            if (g_dunkel_gezaehlt) {
                g_dunkel_gezaehlt = false;
                g_erg.geweckt++;
                logz("WACH ein Licht ist wieder an");
            }
        } else if (g_licht_war_an && ruhe + frueher >= grenze) {
            g_dunkel_seit_us = g_us == 0 ? 1 : g_us;
        } else if (g_dunkel_seit_us != 0 && g_us - g_dunkel_seit_us >= 2000000u) {
            uint64_t ruhe_da = g_dunkel_seit_us > wach ? g_dunkel_seit_us - wach : 0;
            g_dunkel_seit_us = 0;
            g_dunkel_gezaehlt = true;
            g_erg.dunkel_von_selbst++;
            logz("DUNKEL seit %llu s drückt niemand und spielt nichts: alle Lichter aus (seit 2 s)",
                 (unsigned long long)(ruhe_da / 1000000u));
        }
    }
    g_licht_war_an = an;
}

static bool hoerbar(uint64_t t, unsigned ms)
{
    return g_zuletzt_hoerbar_us != 0 && t - g_zuletzt_hoerbar_us < (uint64_t)ms * 1000u;
}

static void licht_probe(void)
{
    ruhe_pruefen();
    if (g_im_tag && hoerbar(g_us, 50) && (g_hell[0] | g_hell[1] | g_hell[2] | g_hell[3]) == 0) {
        g_erg.dunkel_erzaehlt++;
    }
    memcpy(g_ring[g_ring_n % RING], g_hell, 4);
    g_ring_n++;
    if (g_ring_n % 10u != 0) {
        return;
    }
    lk_t k[4];
    for (unsigned i = 0; i < 4; i++) {
        k[i] = klasse(i, 30);
    }
    if (memcmp(k, g_lk_neu, sizeof(k)) != 0) {
        memcpy(g_lk_neu, k, sizeof(k));
        g_lk_gleich = 0;
        return;
    }
    if (++g_lk_gleich == 1 && memcmp(k, g_lk_geloggt, sizeof(k)) != 0) { // eine Sekunde lang gleich
        memcpy(g_lk_geloggt, k, sizeof(k));
        logz("LICHT %s %s %s %s", LK_NAME[k[0]], LK_NAME[k[1]], LK_NAME[k[2]], LK_NAME[k[3]]);
    }
}

typedef enum { L_DUNKEL, L_BEREIT, L_NICHTS, L_KEINE_KARTE, L_WAHL, L_TAKT, L_ERZAEHLT, L_HELL } lage_t;

static lage_t lage(uint64_t t)
{
    int mn[4], mx[4];
    for (unsigned i = 0; i < 4; i++) {
        fenster(i, 14, &mn[i], &mx[i]);
    }
    int an = 0;
    for (unsigned i = 1; i < 4; i++) {
        an += mx[i] >= 40;
    }
    if (an == 3 && mx[0] < 5) {
        return L_TAKT;
    }
    if (an > 0 && mn[0] >= 30 && mx[0] <= 100) {
        return L_WAHL; // auch das kleine Menü: Wahltasten an, Erzähltaste schwach
    }
    if (hoerbar(t, 400)) {
        return L_ERZAEHLT;
    }
    switch (klasse(0, 30)) {
    case LK_ATMET:
        return L_BEREIT;
    case LK_BLINKT:
        return L_KEINE_KARTE;
    case LK_SCHWACH:
        return L_NICHTS;
    case LK_AN:
        return L_HELL;
    default:
        return L_DUNKEL;
    }
}

/** Leuchtet die Wahltaste (1 bis 3) gerade, und pulst sie (vorgemerkt)? */
static bool leuchtet(unsigned taste, bool *pulst)
{
    int mn, mx;
    fenster(taste, 14, &mn, &mx);
    if (pulst != NULL) {
        *pulst = mx >= 200 && mn < 120;
    }
    return mx >= 40;
}

// ---------------------------------------------------------------------------------------------------------------
// Das Kind
// ---------------------------------------------------------------------------------------------------------------

typedef struct {
    uint8_t maske;
    uint64_t ab, bis;
    bool geloggt;
} druck_t;

#define MAX_DRUECKE 24
static druck_t g_druck[MAX_DRUECKE];
static int g_n_druck;
static uint8_t g_roh_vorher;
static uint64_t g_letzte_handlung;

static void plane(uint8_t maske, int nach_ms, int dauer_ms)
{
    if (g_n_druck >= MAX_DRUECKE || maske == 0) {
        return;
    }
    uint64_t ab = g_us + (uint64_t)nach_ms * 1000u;
    uint64_t bis = ab + (uint64_t)(dauer_ms < 1 ? 1 : dauer_ms) * 1000u;
    g_druck[g_n_druck++] = (druck_t){ maske, ab, bis, false };
    if (bis > g_letzte_handlung) {
        g_letzte_handlung = bis;
    }
}

/** Mit der ganzen Hand: alle vier Tasten fast zugleich, jede ein wenig anders. */
static void plane_hand(int nach_ms)
{
    for (unsigned i = 0; i < 4; i++) {
        plane((uint8_t)(1u << i), nach_ms + zwischen(0, 30), zwischen(120, 450));
    }
}

static bool beschaeftigt(uint64_t t)
{
    return g_letzte_handlung > t;
}

static void namen_von(uint8_t m, char *aus, size_t n)
{
    aus[0] = 0;
    for (unsigned i = 0; i < 4; i++) {
        if ((m >> i) & 1u) {
            size_t l = strlen(aus);
            snprintf(aus + l, n - l, "%s%s", l ? "+" : "", TASTE_NAME[i]);
        }
    }
}

static void kind_handeln(uint64_t t);

static uint8_t kind_tasten(uint64_t t)
{
    // Einmal je Abfrage entscheiden (die Firmware liest die vier Tasten nacheinander, zur selben Zeit).
    static uint64_t zuletzt = UINT64_MAX;
    if (t != zuletzt) {
        zuletzt = t;
        kind_handeln(t);
    }
    uint8_t roh = 0;
    int behalten = 0;
    for (int k = 0; k < g_n_druck; k++) {
        druck_t *d = &g_druck[k];
        bool drin = t >= d->ab && t < d->bis;
        if (drin) {
            roh |= d->maske;
            if (!d->geloggt) {
                char n[80];
                namen_von(d->maske, n, sizeof(n));
                logz("DRUECK %s %llu", n, (unsigned long long)((d->bis - d->ab) / 1000u));
                d->geloggt = true;
            }
        }
        // Prellen: in den ersten und letzten 4 ms springt der Kontakt
        if ((t >= d->ab && t - d->ab < 4000u) || (t >= d->bis && t - d->bis < 4000u)) {
            if (zufall() & 1u) {
                roh ^= d->maske;
            }
        }
        if (t < d->bis + 5000u) {
            g_druck[behalten++] = *d;
        }
    }
    g_n_druck = behalten;
    if ((roh & (uint8_t)~g_roh_vorher) != 0) {
        g_zuletzt_gedrueckt_us = t; // nur ein neuer Druck hält wach, keine Taste, die unten liegen bleibt
    }
    g_roh_vorher = roh;
    return roh;
}

// Was das Kind sich merkt (nur, was es selbst sieht und hört)
static lage_t g_lage = L_DUNKEL;
static uint64_t g_lage_seit;
static uint64_t g_plan_us = UINT64_MAX; /**< nächster eigener Schritt an dieser Stelle */
static int g_druecke_hier;
static int g_gewaehlt = -1;
static int g_start_extra;
static uint64_t g_zufall_zuletzt;
static const schritt_t *g_schritt;
static uint64_t g_schritt_seit;
static int g_schritt_tage;
static int g_schritt_profil = -1;
static int g_wahl_stopp = -1; /**< bei dieser Wahl des Tages bleibt das Kind stehen (S_TAG_BIS_WAHL) */
static lage_t g_ab_lage = L_DUNKEL; /**< Lage, wie der feste Ablauf sie sieht (getrennt von der Art des Kindes) */
static uint64_t g_ab_lage_seit;

static void kind_tag_beginnt(void)
{
    g_erg.tag_beginn++;
    g_im_tag = true;
    g_wahlen_heute = 0;
}

static void kind_tag_endet(void)
{
    g_im_tag = false;
    g_tage_heute++;
    g_schritt_tage++;
    if (g_a.ablauf == NULL && g_tage_heute >= g_a.tage) {
        g_fertig = true;
        if (g_a.aus_nach_ende_ms >= 0) {
            uint64_t aus = g_us + (uint64_t)g_a.aus_nach_ende_ms * 1000u;
            if (aus < g_a.aus_bei_us) {
                g_a.aus_bei_us = aus;
            }
        }
    }
}

static int waehle_taste(const profil_t *p)
{
    int lit[3], n = 0;
    for (int k = 0; k < 3; k++) {
        if (leuchtet((unsigned)k + 1u, NULL)) {
            lit[n++] = k;
        }
    }
    if (n == 0) {
        return -1;
    }
    if (p->vorliebe >= 0 && leuchtet((unsigned)p->vorliebe + 1u, NULL) && prozent(80)) {
        return p->vorliebe;
    }
    return lit[zufall() % (uint32_t)n];
}

/** Zufällige Dinge eines Kindes, die mit der Geschichte nichts zu tun haben (Hand, irgendeine Taste). */
static void zufaelliges(const profil_t *p, uint64_t t, lage_t l)
{
    uint64_t dt = t - g_zufall_zuletzt;
    g_zufall_zuletzt = t;
    if (dt > 1000000u) {
        dt = 1000000u;
    }
    // Wahrscheinlichkeit je Abfrage aus der Rate je 10 Minuten
    uint64_t teil = 600000000u; // 10 Minuten in µs
#define TRIFFT(rate) ((rate) > 0 && (uint64_t)(zufall() % 1000000u) < (uint64_t)(rate) * dt * 1000000u / teil)
    if (TRIFFT(p->pro10_hau)) {
        logz("KIND haut mit der Hand auf alle Tasten");
        plane_hand(0);
        return;
    }
    if (TRIFFT(p->pro10_zufall)) {
        uint8_t m = (uint8_t)(1u << (zufall() % 4u));
        plane(m, 0, prozent(p->p_lang) ? zwischen(1200, 6000) : zwischen(60, 300));
        return;
    }
    if (l == L_ERZAEHLT && TRIFFT(p->pro10_erzaehl)) {
        plane(E, 0, zwischen(80, 250));
        return;
    }
    if (l == L_ERZAEHLT && TRIFFT(p->pro10_dunkel)) {
        plane((uint8_t)(SW << (zufall() % 3u)), 0, zwischen(80, 250));
    }
#undef TRIFFT
}

static void art_handeln(const profil_t *p, uint64_t t, lage_t l)
{
    if (l != g_lage) {
        g_lage = l;
        g_lage_seit = t;
        g_druecke_hier = 0;
        g_gewaehlt = -1;
        g_plan_us = UINT64_MAX;
        if (l == L_WAHL) {
            g_wahlen_heute++;
            int denk = prozent(p->p_sofort) ? zwischen(150, 900) : zwischen(p->denk_min_ms, p->denk_max_ms);
            g_plan_us = t + (uint64_t)denk * 1000u;
        } else if (l == L_TAKT) {
            g_plan_us = t + (uint64_t)zwischen(p->takt_min_ms, p->takt_max_ms) * 1000u;
        } else if (l == L_BEREIT || l == L_NICHTS || l == L_KEINE_KARTE) {
            int ms = g_im_tag ? p->pause_weiter_ms : zwischen(400, 3000);
            g_plan_us = ms > 0 ? t + (uint64_t)ms * 1000u : UINT64_MAX;
            g_start_extra = g_im_tag ? 0 : zwischen(0, p->start_extra);
        }
    }
    if (beschaeftigt(t)) {
        return;
    }
    zufaelliges(p, t, l);
    if (beschaeftigt(t) || t < g_plan_us) {
        return;
    }
    switch (l) {
    case L_WAHL:
        if (p->nie_waehlen || (g_wahl_stopp >= 0 && g_wahlen_heute >= g_wahl_stopp)) {
            g_plan_us = UINT64_MAX;
            return;
        }
        if (g_druecke_hier == 0) {
            g_gewaehlt = waehle_taste(p);
            if (g_gewaehlt < 0) {
                return;
            }
            plane((uint8_t)(SW << g_gewaehlt), 0, zwischen(80, 220));
            if (prozent(p->p_doppelt)) {
                plane((uint8_t)(SW << g_gewaehlt), zwischen(250, 420), zwischen(80, 200));
            }
            g_druecke_hier++;
            g_plan_us = t + 700000u; // erst die Ansage hören
            return;
        }
        if (hoerbar(t, 500)) {
            g_plan_us = t + 200000u;
            return;
        }
        {
            int r = zwischen(0, 99);
            if (r < p->p_bestaetigen) {
                int k = g_gewaehlt;
                for (int i = 0; i < 3; i++) {
                    bool pulst = false;
                    if (leuchtet((unsigned)i + 1u, &pulst) && pulst) {
                        k = i; // die vorgemerkte pulst: die noch einmal
                    }
                }
                if (k >= 0) {
                    plane((uint8_t)(SW << k), zwischen(300, 2500), zwischen(80, 220));
                    g_gewaehlt = k;
                }
            } else if (r < p->p_bestaetigen + p->p_andere) {
                int k = waehle_taste(&(profil_t){ .vorliebe = -1 });
                if (k >= 0) {
                    plane((uint8_t)(SW << k), zwischen(500, 3000), zwischen(80, 220));
                    g_gewaehlt = k;
                }
            } else {
                g_plan_us = UINT64_MAX; // es wartet, was Kunibert tut
                return;
            }
            g_druecke_hier++;
            g_plan_us = t + 2500000u;
        }
        return;
    case L_TAKT:
        if (p->nie_waehlen) {
            g_plan_us = UINT64_MAX;
            return;
        }
        plane((uint8_t)(SW << (zufall() % 3u)), 0, zwischen(80, 200));
        g_plan_us = t + 3000000u;
        return;
    case L_BEREIT:
    case L_NICHTS:
    case L_KEINE_KARTE:
        if (g_fertig && !g_im_tag) {
            g_plan_us = UINT64_MAX;
            return;
        }
        plane(E, 0, zwischen(90, 260));
        for (int i = 0; i < g_start_extra; i++) {
            plane(E, 300 + i * zwischen(250, 450), zwischen(70, 160));
        }
        g_start_extra = 0;
        g_plan_us = t + 4000000u; // passiert nichts, noch einmal
        return;
    default:
        return;
    }
}

static bool schritt_fertig(const schritt_t *s, uint64_t t, lage_t l)
{
    switch (s->art) {
    case S_BEREIT:
        return (l == L_BEREIT || l == L_NICHTS) && t - g_ab_lage_seit > 800000u;
    case S_WAHL:
        return l == L_WAHL && !hoerbar(t, 500);
    case S_TON:
        return hoerbar(t, 100);
    case S_STILL:
        return !hoerbar(t, (unsigned)s->a);
    case S_ZEIT:
        return t - g_schritt_seit >= (uint64_t)s->a * 1000u;
    default:
        return true;
    }
}

static void ablauf_handeln(uint64_t t, lage_t l)
{
    if (l != g_ab_lage) {
        g_ab_lage = l;
        g_ab_lage_seit = t;
    }
    for (;;) {
        const schritt_t *s = g_schritt;
        if (s->art == S_ENDE) {
            return;
        }
        if (g_schritt_profil >= 0) {
            // ein Tag mit einer Art: bis er zu Ende ist (oder bis zur gewünschten Wahl)
            art_handeln(&PROFILE[g_schritt_profil], t, l);
            if (s->art == S_TAG && g_schritt_tage == 0) {
                return;
            }
            if (s->art == S_TAG_BIS_WAHL && !(l == L_WAHL && g_wahlen_heute >= s->b) && g_schritt_tage == 0) {
                return;
            }
            g_schritt_profil = -1;
            g_wahl_stopp = -1;
            g_schritt++;
            g_schritt_seit = t;
            continue;
        }
        if (beschaeftigt(t)) {
            return;
        }
        switch (s->art) {
        case S_DRUECK:
            plane((uint8_t)s->a, 0, s->b);
            break;
        case S_AKKORD:
            plane((uint8_t)s->a, 0, s->b);
            plane((uint8_t)s->c, 300, 150);
            break;
        case S_HAND:
            plane_hand(0);
            break;
        case S_TAG:
        case S_TAG_BIS_WAHL:
            g_schritt_profil = s->a;
            g_schritt_tage = 0;
            g_lage = L_DUNKEL; // neu ansehen
            g_wahl_stopp = s->art == S_TAG_BIS_WAHL ? s->b : -1;
            continue;
        case S_AUS:
            strom_aus(0, "ausgeschaltet (Ablauf)");
        case S_MARKE:
            logz("SCHRITT %s", s->text);
            break;
        default:
            if (!schritt_fertig(s, t, l)) {
                return;
            }
            break;
        }
        g_schritt++;
        g_schritt_seit = t;
    }
}

static void kind_handeln(uint64_t t)
{
    lage_t l = lage(t);
    if (g_a.ablauf != NULL) {
        ablauf_handeln(t, l);
        return;
    }
    art_handeln(&PROFILE[g_a.profil], t, l);
}

static void kind_zeit(void)
{
}

// ---------------------------------------------------------------------------------------------------------------
// FatFs-Ersatz: die Karte ist ein Ordner, die Tondateien macht der Prüfstand selbst
// ---------------------------------------------------------------------------------------------------------------

static bool g_karte_drin = true;
static bool g_eingehaengt;
static long g_schnitt_n;

static void schnittpunkt(const char *was, const char *name)
{
    g_schnitt_n++;
    if (g_a.schnitt_bei >= 0 && g_schnitt_n == g_a.schnitt_bei) {
        char b[160];
        snprintf(b, sizeof(b), "Strom aus beim Schreiben (%ld): vor „%s %s“", g_schnitt_n, was, name);
        strom_aus(2, b);
    }
}

static bool ist_ton(const char *pfad, int *art, unsigned *nr)
{
    char a = 0;
    unsigned o = 0;
    unsigned v = 0;
    int len = 0;
    // Karte Format 10: je KB_KARTE_TON_JE_ORDNER Dateien ein Unterordner (T/042/04217.WAV)
    if (sscanf(pfad, "/KUNIBERT/%c/%3u/%5u.WAV%n", &a, &o, &v, &len) == 3 && (size_t)len == strlen(pfad) && (a == 'T' || a == 'K')
        && o == v / KB_KARTE_TON_JE_ORDNER) {
        *art = a == 'T' ? 0 : 1;
        *nr = v;
        return true;
    }
    return false;
}

static int g_ton_offen_art = -1; /**< 0 Tonstück, 1 Klang, 2 Tastenklang */
static unsigned g_ton_offen_nr;

/** Tastenklänge (KB_KARTE_TASTEN_ORDNER): Nummer 2 · Taste, +1 für den zweiten Druck. So lang wie in tastenklang.mjs. */
static const struct { const char *pfad; uint32_t ms; } TASTENKLANG[] = {
    { "/KUNIBERT/" KB_KARTE_TASTEN_ORDNER "/SCHWERT1.WAV", 400 }, { "/KUNIBERT/" KB_KARTE_TASTEN_ORDNER "/SCHWERT2.WAV", 780 },
    { "/KUNIBERT/" KB_KARTE_TASTEN_ORDNER "/SCHILD1.WAV", 260 },  { "/KUNIBERT/" KB_KARTE_TASTEN_ORDNER "/SCHILD2.WAV", 560 },
    { "/KUNIBERT/" KB_KARTE_TASTEN_ORDNER "/LATERNE1.WAV", 440 }, { "/KUNIBERT/" KB_KARTE_TASTEN_ORDNER "/LATERNE2.WAV", 780 },
};

FRESULT f_mount(FATFS *fs, const TCHAR *path, BYTE opt)
{
    (void)path, (void)opt;
    if (fs == NULL) {
        g_eingehaengt = false;
        return FR_OK;
    }
    if (!g_karte_drin) {
        return FR_NOT_READY;
    }
    g_eingehaengt = true;
    g_erg.einhaengen++;
    return FR_OK;
}

FRESULT f_unmount(const TCHAR *path)
{
    (void)path;
    g_eingehaengt = false;
    return FR_OK;
}

FRESULT f_open(FIL *fp, const TCHAR *path, BYTE mode)
{
    memset(fp, 0, sizeof(*fp));
    if (!g_eingehaengt || !g_karte_drin) {
        return FR_NOT_READY;
    }
    snprintf(fp->name, sizeof(fp->name), "%s", path[0] == '/' ? path + 1 : path);
    int art;
    unsigned nr;
    if (mode == FA_READ && ist_ton(path, &art, &nr) && g_dauer[art] != NULL) {
        if (nr >= g_n_dauer[art] || g_dauer[art][nr] < 0) {
            return FR_NO_FILE;
        }
        fp->art = 2;
        fp->werte = (uint32_t)(g_dauer[art][nr] * KB_ABT_TON_RATE + 0.5f);
        if (fp->werte == 0) {
            fp->werte = 1;
        }
        fp->groesse = KB_TON_KOPF + 2ull * fp->werte;
        fp->auf_us = g_us;
        logz("TON+ %c %u", art ? 'K' : 'T', nr);
        if (art == 0 && nr < PS_MAX_STUECKE && g_marke[nr] != M_KEINE) {
            g_erg.satz[g_marke[nr]]++;
        }
        g_ton_offen_art = art;
        g_ton_offen_nr = nr;
        if (art == 0 && nr < PS_MAX_STUECKE && g_ausklang[nr] > 0) {
            g_erg.letztes_stueck++;
        }
        if (g_a.ton_aus_letztes && art == 0 && nr < PS_MAX_STUECKE && g_ausklang[nr] > 0) {
            uint64_t aus = g_us + (uint64_t)((g_ausklang[nr] + 0.5f) * 1e6f);
            if (aus < g_a.aus_bei_us) {
                g_a.aus_bei_us = aus;
            }
            logz("KIND Der letzte Satz des Tages. Wenn nur noch Musik spielt, schaltet es aus.");
        }
        return FR_OK;
    }
    for (unsigned i = 0; mode == FA_READ && i < sizeof(TASTENKLANG) / sizeof(TASTENKLANG[0]); i++) {
        if (strcmp(path, TASTENKLANG[i].pfad) == 0) {
            fp->art = 2;
            fp->werte = TASTENKLANG[i].ms * (KB_ABT_TON_RATE / 1000u);
            fp->groesse = KB_TON_KOPF + 2ull * fp->werte;
            fp->auf_us = g_us;
            logz("TON+ G %u", i);
            g_erg.tastenklang[i % 2]++;
            g_ton_offen_art = 2;
            g_ton_offen_nr = i;
            return FR_OK;
        }
    }
    snprintf(fp->pfad, sizeof(fp->pfad), "%s%s", g_karte, path);
    if (mode & FA_WRITE) {
        schnittpunkt("anlegen", fp->name);
        FILE *f = fopen(fp->pfad, "wb");
        if (f == NULL) {
            return FR_NO_PATH;
        }
        fclose(f); // FatFs legt die Datei sofort leer an; der Inhalt kommt erst mit f_close
        fp->art = 3;
        return FR_OK;
    }
    FILE *f = fopen(fp->pfad, "rb");
    if (f == NULL) {
        return errno == ENOENT ? FR_NO_FILE : FR_DISK_ERR;
    }
    fseek(f, 0, SEEK_END);
    fp->groesse = (FSIZE_t)ftell(f);
    rewind(f);
    fp->f = f;
    fp->art = 1;
    return FR_OK;
}

static void ton_bytes(const FIL *fp, uint8_t *aus, FSIZE_t ab, UINT n)
{
    uint8_t kopf[KB_TON_KOPF];
    uint32_t daten = fp->werte * 2u;
    memcpy(kopf, "RIFF", 4);
    uint32_t v = 36u + daten;
    memcpy(kopf + 4, &v, 4);
    memcpy(kopf + 8, "WAVEfmt ", 8);
    v = 16;
    memcpy(kopf + 16, &v, 4);
    uint16_t h = 1;
    memcpy(kopf + 20, &h, 2); // PCM
    memcpy(kopf + 22, &h, 2); // mono
    v = KB_ABT_TON_RATE;
    memcpy(kopf + 24, &v, 4);
    v = KB_ABT_TON_RATE * 2u;
    memcpy(kopf + 28, &v, 4);
    h = 2;
    memcpy(kopf + 32, &h, 2);
    h = 16;
    memcpy(kopf + 34, &h, 2);
    memcpy(kopf + 36, "data", 4);
    memcpy(kopf + 40, &daten, 4);
    for (UINT i = 0; i < n; i++) {
        FSIZE_t p = ab + i;
        if (p < KB_TON_KOPF) {
            aus[i] = kopf[p];
        } else {
            FSIZE_t w = (p - KB_TON_KOPF) / 2u;
            int16_t s = (int16_t)(((w / 12u) & 1u) ? -TON_AMPL : TON_AMPL); // 1000 Hz, Rechteck
            uint16_t u = (uint16_t)s;
            aus[i] = ((p - KB_TON_KOPF) & 1u) ? (uint8_t)(u >> 8) : (uint8_t)u;
        }
    }
}

FRESULT f_read(FIL *fp, void *buff, UINT btr, UINT *br)
{
    *br = 0;
    if (!g_karte_drin) {
        return FR_DISK_ERR;
    }
    if (fp->art == 1) {
        *br = (UINT)fread(buff, 1, btr, fp->f);
        return ferror(fp->f) ? FR_DISK_ERR : FR_OK;
    }
    if (fp->art == 2) {
        FSIZE_t rest = fp->groesse > fp->pos ? fp->groesse - fp->pos : 0;
        UINT n = rest < btr ? (UINT)rest : btr;
        ton_bytes(fp, buff, fp->pos, n);
        fp->pos += n;
        *br = n;
        return FR_OK;
    }
    return FR_DENIED;
}

FRESULT f_write(FIL *fp, const void *buff, UINT btw, UINT *bw)
{
    *bw = 0;
    if (fp->art != 3) {
        return FR_DENIED;
    }
    if (fp->n + btw > fp->platz) {
        size_t neu = (fp->n + btw) * 2u + 64u;
        uint8_t *p = realloc(fp->puffer, neu);
        if (p == NULL) {
            return FR_NOT_ENOUGH_CORE;
        }
        fp->puffer = p;
        fp->platz = neu;
    }
    memcpy(fp->puffer + fp->n, buff, btw);
    fp->n += btw;
    *bw = btw;
    return FR_OK;
}

FRESULT f_lseek(FIL *fp, FSIZE_t ofs)
{
    if (fp->art == 1) {
        return fseek(fp->f, (long)ofs, SEEK_SET) == 0 ? FR_OK : FR_DISK_ERR;
    }
    fp->pos = ofs;
    return FR_OK;
}

FSIZE_t f_tell(FIL *fp)
{
    if (fp->art == 1) {
        return (FSIZE_t)ftell(fp->f);
    }
    return fp->art == 3 ? fp->n : fp->pos;
}

FSIZE_t f_size(FIL *fp)
{
    return fp->art == 3 ? fp->n : fp->groesse;
}

FRESULT f_close(FIL *fp)
{
    FRESULT r = FR_OK;
    if (fp->art == 1) {
        fclose(fp->f);
    } else if (fp->art == 2) {
        unsigned gelesen = fp->pos > KB_TON_KOPF ? (unsigned)((fp->pos - KB_TON_KOPF) / 2u) : 0;
        logz("TON- %c %u %u %d", "TKG"[g_ton_offen_art < 0 ? 0 : g_ton_offen_art], g_ton_offen_nr, gelesen * 1000u / KB_ABT_TON_RATE,
             fp->pos >= fp->groesse);
        g_ton_offen_art = -1;
    } else if (fp->art == 3) {
        schnittpunkt("schreiben", fp->name);
        FILE *f = fopen(fp->pfad, "wb");
        if (f == NULL || fwrite(fp->puffer, 1, fp->n, f) != fp->n) {
            r = FR_DISK_ERR;
        }
        if (f != NULL) {
            fclose(f);
        }
        logz("DATEI geschrieben %s %zu", fp->name, fp->n);
        if (strcmp(fp->name, "KUNIBERT/" KB_KARTE_STAND_ORDNER "/BUCH.TXT") == 0) {
            g_erg.buch_geschrieben++;
        }
        free(fp->puffer);
    }
    fp->art = 0;
    return r;
}

FRESULT f_unlink(const TCHAR *path)
{
    if (!g_eingehaengt) {
        return FR_NOT_READY;
    }
    char p[1200];
    snprintf(p, sizeof(p), "%s%s", g_karte, path);
    struct stat st;
    if (stat(p, &st) != 0) {
        return FR_NO_FILE;
    }
    schnittpunkt("löschen", path);
    logz("DATEI gelöscht %s", path + 1);
    return remove(p) == 0 ? FR_OK : FR_DENIED;
}

FRESULT f_rename(const TCHAR *path_old, const TCHAR *path_new)
{
    if (!g_eingehaengt) {
        return FR_NOT_READY;
    }
    char a[1200], b[1200];
    snprintf(a, sizeof(a), "%s%s", g_karte, path_old);
    snprintf(b, sizeof(b), "%s%s", g_karte, path_new);
    struct stat st;
    if (stat(a, &st) != 0) {
        return FR_NO_FILE;
    }
    if (stat(b, &st) == 0) {
        return FR_EXIST;
    }
    schnittpunkt("umbenennen", path_old);
    if (rename(a, b) != 0) {
        return FR_DENIED;
    }
    logz("DATEI umbenannt %s %s", path_old + 1, path_new + 1);
    if (strstr(path_new, "/STAND") != NULL && strstr(path_new, ".TXT") != NULL) {
        g_erg.gespeichert++;
    }
    return FR_OK;
}

/** Ordner anlegen (die Firmware tut das nach dem Einbinden für KUNIBERT/STAND, falls er fehlt). */
FRESULT f_mkdir(const TCHAR *path)
{
    if (!g_eingehaengt || !g_karte_drin) {
        return FR_NOT_READY;
    }
    char p[1200];
    snprintf(p, sizeof(p), "%s%s%s", g_karte, path[0] == '/' ? "" : "/", path);
    struct stat st;
    if (stat(p, &st) == 0) {
        return FR_EXIST;
    }
    schnittpunkt("Ordner anlegen", path);
    logz("ORDNER angelegt %s", path[0] == '/' ? path + 1 : path);
    return mkdir(p, 0755) == 0 ? FR_OK : FR_DENIED;
}

/** kb_rp_sd.c des Geräts: Die Karte beim nächsten Einbinden neu anmelden. Der Prüfstand hat keinen Kartentreiber. */
void kb_rp_sd_neu_anmelden(void)
{
}

/** Ein Block der Karte, an FatFs vorbei (kb_rp_platz.c). Hier ist die Karte ein Ordner auf dem Rechner: Es gibt keine. */
DRESULT disk_read(BYTE pdrv, BYTE *buff, LBA_t sector, UINT count)
{
    (void)pdrv, (void)buff, (void)sector, (void)count;
    return RES_ERROR;
}

/** kb_rp_absturz.c des Geräts: Neustart nach einem Absturz. Hier meldet einen Absturz der Speicherwächter. */
void kb_rp_absturz_start(void)
{
}

void kb_rp_absturz_melden(void)
{
}

// ---------------------------------------------------------------------------------------------------------------
// Einschalten (Kindprozess)
// ---------------------------------------------------------------------------------------------------------------

static void kind_zuruecksetzen(void)
{
    memset(&g_erg, 0, sizeof(g_erg));
    g_erg.stufe_min = -1;
    g_erg.verstaerker_vorlauf_min_us = -1;
    g_erg.pieps_stufe = -1;
    g_us = 0;
    g_zufall = g_a.saat * 2654435761ull + 1442695040888963407ull;
    g_schritt = g_a.ablauf;
}

/** Schaltet das Gerät ein und lässt es laufen, bis das Kind (oder der Auftrag) es ausschaltet. */
static ergebnis_t einschalten(const auftrag_t *a, int nr)
{
    int p[2];
    ergebnis_t e;
    memset(&e, 0, sizeof(e));
    if (pipe(p) != 0) {
        perror("pipe");
        exit(2);
    }
    fflush(g_log);
    fflush(stdout);
    pid_t pid = fork();
    if (pid == 0) {
        close(p[0]);
        g_pipe = p[1];
        g_a = *a;
        kind_zuruecksetzen();
        alarm(600); // länger als 10 Minuten echte Zeit: hängt
        logz("START %d %s", nr, a->ablauf != NULL ? "Ablauf" : PROFILE[a->profil].name);
        kb_geraet_main();
        strom_aus(0, "main() kam zurück");
    }
    close(p[1]);
    ssize_t n = read(p[0], &e, sizeof(e));
    close(p[0]);
    int status = 0;
    waitpid(pid, &status, 0);
    if (n != (ssize_t)sizeof(e)) {
        e.grund = WIFSIGNALED(status) ? 100 + WTERMSIG(status) : 99;
        fprintf(g_log, "ABSTURZ Status %d\n", status);
        fflush(g_log);
    } else if (!WIFEXITED(status) || WEXITSTATUS(status) != 0) {
        e.grund = 98;
    }
    return e;
}

// ---------------------------------------------------------------------------------------------------------------
// Stand auf der Karte (im Prüfstand selbst gelesen, ohne die Firmware)
// ---------------------------------------------------------------------------------------------------------------

static void stand_pfad(char *p, size_t n, int buch, const char *endung)
{
    snprintf(p, n, "%s/KUNIBERT/" KB_KARTE_STAND_ORDNER "/STAND%s.%s", g_karte, buch == 2 ? "2" : buch == 3 ? "3" : "",
             endung);
}

/** Welcher Tag der Karte (ab 0) steht in dieser Zeile ("<Folge>: wort wort")? -1: keiner. */
static int tag_der_zeile(const char *z)
{
    const char *doppelpunkt = strchr(z, ':');
    for (int i = 0; doppelpunkt != NULL && i < g_n_folgen; i++) {
        size_t l = strlen(g_folge_id[i]);
        if (l == (size_t)(doppelpunkt - z) && memcmp(z, g_folge_id[i], l) == 0) {
            return i;
        }
    }
    return -1;
}

/**
 * Wie viele Tage stehen im Stand eines Buchs? -1: Datei kaputt (keine Ende-Zeile). maske: welche; sieg: an welchen
 * Tagen Kunibert gewonnen hat (beides ein Bit je Tag der Karte).
 */
static int stand_lesen(int buch, unsigned *maske, unsigned *sieg)
{
    char p[1200], z[4096];
    int tage = 0;
    bool ende = false;
    *maske = *sieg = 0;
    stand_pfad(p, sizeof(p), buch, "TXT");
    FILE *f = fopen(p, "rb");
    if (f == NULL) {
        return 0;
    }
    while (fgets(z, sizeof(z), f) != NULL) {
        z[strcspn(z, "\n")] = 0;
        ende = ende || strcmp(z, "#ENDE") == 0;
        int tag = tag_der_zeile(z);
        if (tag < 0) {
            continue;
        }
        tage++;
        *maske |= 1u << tag;
        for (char *w = strtok(z, " "); w != NULL; w = strtok(NULL, " ")) {
            *sieg |= strcmp(w, "sieg") == 0 ? 1u << tag : 0u;
        }
    }
    fclose(f);
    return ende ? tage : -1;
}

/** stand_lesen ohne die Siege. neu_da: Es liegt auch ein STAND.NEU da (der Strom ging beim Umbenennen weg). */
static int stand_tage(int buch, unsigned *maske, bool *neu_da)
{
    char p[1200];
    struct stat st;
    unsigned sieg;
    stand_pfad(p, sizeof(p), buch, "NEU");
    *neu_da = stat(p, &st) == 0;
    return stand_lesen(buch, maske, &sieg);
}

/**
 * Welcher Tag ist in diesem Buch dran (ab 1), -1: keiner. Hier noch einmal für sich gerechnet, nur aus der Datei auf
 * der Karte: der erste Tag, der fehlt. Fehlt in einer Staffel keiner und hat Kunibert in ihr nicht gewonnen, noch
 * einmal ihr letzter; erst nach dem Sieg geht es in die nächste.
 */
static int naechster_tag(int buch)
{
    unsigned maske, sieg;
    stand_lesen(buch, &maske, &sieg);
    for (int s = 0, erster = 0; s < g_n_staffeln; erster += g_staffel[s].tage, s++) {
        unsigned alle = ((1u << g_staffel[s].tage) - 1u) << erster;
        for (int i = 0; i < g_staffel[s].tage; i++) {
            if ((maske >> (erster + i) & 1u) == 0) {
                return erster + i + 1;
            }
        }
        if (g_staffel[s].bis_zum_sieg && (sieg & alle) == 0) {
            return erster + g_staffel[s].tage;
        }
    }
    return -1;
}

/**
 * Schreibt einen Stand für das rote Buch, wie von Hand am PC: Die ersten "tage" Tage sind gespielt. Gewonnen hat Kunibert
 * am letzten davon oder gar nicht; sonst hat er nichts gemerkt.
 */
static void stand_schreiben(int tage, bool gewonnen)
{
    char p[1200];
    stand_pfad(p, sizeof(p), 1, "TXT");
    FILE *f = fopen(p, "wb");
    if (f == NULL) {
        perror(p);
        exit(2);
    }
    for (int i = 0; i < tage; i++) {
        fprintf(f, "%s:%s\n", g_folge_id[i], gewonnen && i == tage - 1 ? " sieg" : "");
    }
    fprintf(f, "#ENDE\n");
    fclose(f);
}

static int buch_auf_karte(void)
{
    char p[1200];
    snprintf(p, sizeof(p), "%s/KUNIBERT/" KB_KARTE_STAND_ORDNER "/BUCH.TXT", g_karte);
    FILE *f = fopen(p, "rb");
    if (f == NULL) {
        return 1;
    }
    int c = fgetc(f);
    fclose(f);
    return c >= '1' && c <= '3' ? c - '0' : 1;
}

// ---------------------------------------------------------------------------------------------------------------
// Szenarien
// ---------------------------------------------------------------------------------------------------------------

static int g_fehler;
static char g_ordner[512];
static char g_staffel_kb[600];
static const char *g_szenario;
static int g_tage; /**< so viele Tage hat die Karte (freigegeben, vom ersten an ohne Lücke; abenteuer/karte.mjs) */

#define PRUEFE(bed, ...)                                                                                              \
    do {                                                                                                               \
        if (!(bed)) {                                                                                                  \
            g_fehler++;                                                                                                \
            printf("  FEHLER (%s): ", g_szenario);                                                                     \
            printf(__VA_ARGS__);                                                                                       \
            printf("\n");                                                                                              \
            fprintf(g_log, "PRUEFUNG-FEHLER ");                                                                        \
            fprintf(g_log, __VA_ARGS__);                                                                               \
            fprintf(g_log, "\n");                                                                                      \
        }                                                                                                              \
    } while (0)

static void neue_karte(const char *name)
{
    char p[4400];
    snprintf(g_karte, sizeof(g_karte), "%s/karte-%s", g_ordner, name);
    // Der Ordner für den Stand ist da, wie auf jeder Karte von abenteuer/karte.mjs.
    snprintf(p, sizeof(p), "rm -rf '%s' && mkdir -p '%s/KUNIBERT/" KB_KARTE_STAND_ORDNER "' && cp '%s' '%s/KUNIBERT/STAFFEL.KB'", g_karte, g_karte,
             g_staffel_kb, g_karte);
    if (system(p) != 0) {
        fprintf(stderr, "Karte für %s ließ sich nicht anlegen\n", name);
        exit(2);
    }
    snprintf(p, sizeof(p), "%s/%s.log", g_ordner, name);
    if (g_log != NULL && g_log != stdout) {
        fclose(g_log);
    }
    g_log = fopen(p, "w");
    if (g_log == NULL) {
        perror(p);
        exit(2);
    }
    setvbuf(g_log, NULL, _IOLBF, 0);
    g_welt_us = 0;
    g_szenario = name;
}

/**
 * Ein Szenario braucht mindestens n Tage auf der Karte. Hat sie weniger (zum Beispiel, weil ein Tag gerade überarbeitet
 * wird und wieder Entwurf ist), wird es übersprungen statt rot: Folgen-PRs sollen am Prüfstand nicht scheitern, nur
 * weil die Karte kürzer ist.
 */
static bool braucht(const char *name, int n)
{
    if (g_tage >= n) {
        return true;
    }
    printf("%s: übersprungen, braucht %d Tage auf der Karte, sie hat %d\n", name, n, g_tage);
    return false;
}

/** Zahl der Folgen im Kopf von STAFFEL.KB ("KBA1", Format, Zahl der Folgen; je 2 Byte, das niedrige zuerst). */
static int folgen_auf_karte(void)
{
    FILE *f = fopen(g_staffel_kb, "rb");
    unsigned char kopf[8];
    size_t n = f != NULL ? fread(kopf, 1, sizeof(kopf), f) : 0;
    if (f != NULL) {
        fclose(f);
    }
    if (n != sizeof(kopf) || memcmp(kopf, "KBA1", 4) != 0) {
        return -1;
    }
    return kopf[6] | (kopf[7] << 8);
}

static auftrag_t auftrag(int profil, int tage, uint64_t saat)
{
    return (auftrag_t){ .profil = profil, .tage = tage, .aus_nach_ende_ms = 3000, .aus_bei_us = UINT64_MAX,
                        .schnitt_bei = -1, .grenze_us = 6ull * 3600u * 1000000u, .ablauf = NULL, .saat = saat };
}

/** Schaltet ein, lässt laufen, und rückt die Uhr der Welt weiter (bis zum nächsten Einschalten vergeht eine Pause). */
static ergebnis_t start(const auftrag_t *a, int nr, uint64_t pause_s)
{
    ergebnis_t e = einschalten(a, nr);
    PRUEFE(e.grund < 3, "Einschalten %d: Absturz oder hängt (Grund %d, zuletzt „%s“)", nr, e.grund, e.letzte);
    PRUEFE(e.max_ampl <= TON_AMPL, "Einschalten %d: lauter als die Tondatei (%d > %d)", nr, e.max_ampl, TON_AMPL);
    PRUEFE(e.ton_ohne_verstaerker == 0, "Einschalten %d: %d Stücke Ton bei ausgeschaltetem Verstärker", nr,
           e.ton_ohne_verstaerker);
    PRUEFE(e.verstaerker_vorlauf_min_us < 0 || e.verstaerker_vorlauf_min_us >= VERSTAERKER_AN_US,
           "Einschalten %d: Der Ton kam %d Mikrosekunden nach dem Einschalten des Verstärkers, der braucht bis zu %d", nr,
           e.verstaerker_vorlauf_min_us, VERSTAERKER_AN_US);
    PRUEFE(e.stufe_min < 0 || e.stufe_min >= KB_LAUT_MIN, "Einschalten %d: Lautstärke %d unter der Untergrenze", nr,
           e.stufe_min);
    PRUEFE(e.stufe_max <= KB_LAUT_MAX, "Einschalten %d: Lautstärke %d über der Obergrenze", nr, e.stufe_max);
    PRUEFE(e.fehler_zeilen == 0, "Einschalten %d: Fehler im Protokoll der Firmware (zuletzt „%s“)", nr, e.letzte);
    PRUEFE(e.licht_zu_lang == 0, "Einschalten %d: Licht noch an, obwohl über %d s niemand drückt und nichts spielt "
           "(%d Proben)", nr, KB_DUNKEL_S, e.licht_zu_lang);
    PRUEFE(e.falscher_tag == 0, "Einschalten %d: Das Gerät bot %d Mal einen anderen Tag an, als nach dem Stand dran ist", nr,
           e.falscher_tag);
    g_welt_us += e.zeit_us + pause_s * 1000000u;
    return e;
}

static void stand_pruefen(int buch, int erwartet, const char *wann)
{
    unsigned m;
    bool neu;
    int t = stand_tage(buch, &m, &neu);
    PRUEFE(t == erwartet, "%s: Buch %d hat %d Tage, erwartet %d", wann, buch, t, erwartet);
    PRUEFE(erwartet < 0 || m == (erwartet > 0 ? (1u << erwartet) - 1u : 0u), "%s: Buch %d hat Lücken (Maske %x)", wann,
           buch, m);
}

// --- 1. Brav durch die ganze Staffel: jeden Abend ein Tag ---
static void sz_staffel(const char *name, int profil, uint64_t saat)
{
    neue_karte(name);
    printf("%s: %s, %d Abende, je ein Tag\n", name, PROFILE[profil].name, g_tage);
    for (int tag = 1; tag <= g_tage; tag++) {
        auftrag_t a = auftrag(profil, 1, saat + (uint64_t)tag);
        ergebnis_t e = start(&a, tag, 20 * 3600);
        PRUEFE(e.tage_ende == 1 && e.gespeichert == 1, "Abend %d: %d Tage zu Ende, %d gespeichert", tag, e.tage_ende,
               e.gespeichert);
        char w[40];
        snprintf(w, sizeof(w), "nach Abend %d", tag);
        stand_pruefen(1, tag, w);
        // Nach Tag 1 und 2 sagt der Erzähler, dass die lange Erzähltaste ein Menü hat (Karte Format 8), danach nicht mehr.
        PRUEFE(e.satz[M_HINWEIS] == (tag <= 2 ? 1 : 0), "Abend %d: Hinweis auf das Menü %d Mal gehört, erwartet %d", tag,
               e.satz[M_HINWEIS], tag <= 2 ? 1 : 0);
        PRUEFE(e.dunkel_erzaehlt == 0, "Abend %d: Beim Erzählen waren %d Proben lang alle Lichter aus", tag, e.dunkel_erzaehlt);
        // Jede Entscheidung beginnt mit einem ersten Druck, und beide klingen (seit 22.12.2026). Der Grübler drückt nie
        // zweimal: Kunibert nimmt dann seine Taste, ohne Klang.
        PRUEFE(e.tastenklang[0] >= e.tastenklang[1] && (e.tastenklang[1] > 0) == (profil != P_GRUEBLER), "Abend %d: Tastenklänge %d beim ersten Druck, "
               "%d nach der Entscheidung", tag, e.tastenklang[0], e.tastenklang[1]);
        printf("  Abend %d: %d Tag(e) zu Ende, gespeichert %d, %.1f min an, Lautstärke %d bis %d, Pieps %d, Tastenklänge "
               "%d und %d\n", tag, e.tage_ende, e.gespeichert, (double)e.zeit_us / 60e6, e.stufe_min, e.stufe_max, e.pieps,
               e.tastenklang[0], e.tastenklang[1]);
    }
}

// --- 2. Still: hört nur zu, drückt an keiner Wahl ---
static void sz_still(void)
{
    neue_karte("still");
    printf("still: %s, drei Abende\n", PROFILE[P_STILL].name);
    for (int abend = 1; abend <= 3; abend++) {
        auftrag_t a = auftrag(P_STILL, 1, 500u + (uint64_t)abend);
        ergebnis_t e = start(&a, abend, 20 * 3600);
        printf("  Abend %d: Tag zu Ende %d, gespeichert %d, zählt nicht %d, %.1f min\n", abend, e.tage_ende, e.gespeichert,
               e.zaehlt_nicht, (double)e.zeit_us / 60e6);
        PRUEFE(e.tage_ende == 1, "still, Abend %d: Der Tag lief nicht zu Ende", abend);
    }
    stand_pruefen(1, 0, "still nach drei Abenden");
}

// --- 3. Klein: haut drauf, schaltet irgendwann aus ---
static void sz_klein(int laeufe)
{
    neue_karte("klein");
    printf("klein: %s, %d Mal ein- und ausgeschaltet\n", PROFILE[P_KLEIN].name, laeufe);
    int vorher[4] = { 0, 0, 0, 0 };
    int buchwechsel = 0, tage = 0, gespeichert = 0;
    for (int i = 1; i <= laeufe; i++) {
        auftrag_t a = auftrag(P_KLEIN, 99, 9000u + (uint64_t)i);
        a.aus_bei_us = (uint64_t)zwischen(20, 40 * 60) * 1000000u; // irgendwann schaltet es aus (oder die Mama)
        int buch_vorher = buch_auf_karte();
        ergebnis_t e = start(&a, i, 3600);
        tage += e.tage_ende;
        gespeichert += e.gespeichert;
        int buch = buch_auf_karte();
        buchwechsel += e.buch_geschrieben;
        for (int b = 1; b <= 3; b++) {
            unsigned m;
            bool neu;
            int t = stand_tage(b, &m, &neu);
            PRUEFE(t >= 0, "klein %d: Stand von Buch %d kaputt", i, b);
            PRUEFE(t >= vorher[b], "klein %d: Buch %d hat Tage verloren (%d nach %d)", i, b, t, vorher[b]);
            PRUEFE(t <= 0 || m == (1u << t) - 1u, "klein %d: Buch %d hat Lücken (%x)", i, b, m);
            vorher[b] = t > vorher[b] ? t : vorher[b];
        }
        (void)buch_vorher;
        (void)buch;
    }
    printf("  zusammen: %d Tage zu Ende, %d gespeichert, BUCH.TXT %d Mal geschrieben, Stand rot %d, blau %d, gelb %d, "
           "Buch jetzt %d\n", tage, gespeichert, buchwechsel, vorher[1], vorher[2], vorher[3], buch_auf_karte());
}

// --- 4. Ausschalten mitten im Speichern, an jeder Stelle ---
static void sz_strom(void)
{
    if (!braucht("strom", 2)) {
        return;
    }
    neue_karte("strom");
    printf("strom: Strom aus an jeder Stelle des Speicherns (Tag 2 nach Tag 1)\n");
    // Tag 1 normal
    auftrag_t a = auftrag(P_BRAV, 1, 77);
    start(&a, 1, 60);
    stand_pruefen(1, 1, "strom, nach Tag 1");
    char sicher[2400];
    snprintf(sicher, sizeof(sicher), "cp '%s/KUNIBERT/" KB_KARTE_STAND_ORDNER "/STAND.TXT' '%s/stand-tag1.txt'", g_karte, g_ordner);
    if (system(sicher) != 0) {
        printf("  (Sicherung des Stands ging nicht)\n");
    }
    int punkte = 0;
    for (long k = 1; k <= 12; k++) {
        // zurück auf den Stand nach Tag 1
        char p[4400];
        snprintf(p, sizeof(p), "rm -f '%s'/KUNIBERT/" KB_KARTE_STAND_ORDNER "/STAND* && cp '%s/stand-tag1.txt' '%s/KUNIBERT/" KB_KARTE_STAND_ORDNER "/STAND.TXT'", g_karte,
                 g_ordner, g_karte);
        if (system(p) != 0) {
            printf("  (Zurücksetzen ging nicht)\n");
        }
        auftrag_t b = auftrag(P_BRAV, 1, 78);
        b.schnitt_bei = k;
        b.aus_nach_ende_ms = 4000;
        ergebnis_t e = start(&b, (int)(10 + k), 60);
        unsigned m;
        bool neu;
        int t = stand_tage(1, &m, &neu);
        // danach einschalten: Der Stand muss 1 oder 2 Tage haben, nie weniger
        auftrag_t c = auftrag(P_BRAV, 0, 79);
        c.aus_bei_us = 20u * 1000000u;
        start(&c, (int)(30 + k), 60);
        int t2 = stand_tage(1, &m, &neu);
        PRUEFE(t2 == 1 || t2 == 2, "Schnitt %ld: nach dem Wiedereinschalten %d Tage", k, t2);
        PRUEFE(!neu, "Schnitt %ld: STAND.NEU liegt nach dem Wiedereinschalten noch da", k);
        printf("  Schnitt %2ld (%s): Stand danach %d Tag(e), nach dem Einschalten %d Tag(e)%s\n", k,
               e.grund == 2 ? "Strom aus" : "kein Schreibschritt mehr", t, t2, e.grund == 2 ? "" : " (Ende)");
        punkte++;
        if (e.grund != 2) {
            break;
        }
    }
    // Zufällig ausschalten mitten im Tag
    int verloren = 0;
    for (int i = 0; i < 12; i++) {
        char p[4400];
        snprintf(p, sizeof(p), "rm -f '%s'/KUNIBERT/" KB_KARTE_STAND_ORDNER "/STAND* && cp '%s/stand-tag1.txt' '%s/KUNIBERT/" KB_KARTE_STAND_ORDNER "/STAND.TXT'", g_karte,
                 g_ordner, g_karte);
        if (system(p) != 0) {
            printf("  (Zurücksetzen ging nicht)\n");
        }
        auftrag_t b = auftrag(P_BRAV, 1, 300u + (uint64_t)i);
        b.aus_bei_us = (uint64_t)zwischen(5, 14 * 60) * 1000000u;
        start(&b, 50 + i, 60);
        unsigned m;
        bool neu;
        int t = stand_tage(1, &m, &neu);
        PRUEFE(t == 1 || t == 2, "zufällig aus %d: Stand %d Tage", i, t);
        verloren += t == 1;
    }
    printf("  %d Schreibschritte geprüft; 12 Mal mitten im Tag ausgeschaltet: %d Mal begann Tag 2 danach von vorn\n", punkte,
           verloren);
}

// --- 5. Ausschalten beim Abendlied ---
static void sz_abendlied(void)
{
    if (!braucht("abendlied", 2)) {
        return;
    }
    if (g_n_ausklang == 0) {
        printf("abendlied: übersprungen, kein Stück der Karte hat ein Abendlied (Tonlängen ohne „A“-Zeile)\n");
        return;
    }
    neue_karte("abendlied");
    printf("abendlied: Das Kind schaltet aus, sobald das letzte Stück des Tages beginnt\n");
    auftrag_t a = auftrag(P_BRAV, 1, 401);
    start(&a, 1, 60);
    stand_pruefen(1, 1, "abendlied, nach Tag 1");
    auftrag_t b = auftrag(P_BRAV, 1, 402);
    b.ton_aus_letztes = 1;
    ergebnis_t e = start(&b, 2, 60);
    unsigned m;
    bool neu;
    int t = stand_tage(1, &m, &neu);
    printf("  ausgeschaltet nach %.1f min, als nur noch das Abendlied spielte; Stand danach: %d Tag(e)\n",
           (double)e.zeit_us / 60e6, t);
    // Wirklich beim letzten Stück ausgeschaltet: Es hatte begonnen, und der Tag lief nicht zu Ende.
    PRUEFE(e.letztes_stueck == 1 && e.tage_ende == 0, "abendlied: nicht beim letzten Stück ausgeschaltet (%d Mal "
           "begonnen, %d Tage zu Ende)", e.letztes_stueck, e.tage_ende);
    // Die Geschichte ist zu Ende, nur die Musik spielt noch: Der Tag muss gemerkt sein.
    PRUEFE(t == 2, "abendlied: Beim Abendlied ausgeschaltet, und Tag 2 ist verloren (Stand %d Tage)", t);
}

static const schritt_t ABLAUF_GESCHWISTER_1[] = {
    { S_MARKE, 0, 0, 0, "Der große Bruder spielt Tag 1 im roten Buch" },
    { S_TAG, P_BRAV, 0, 0, NULL },
    { S_STILL, 3000, 0, 0, NULL },
    { S_AUS, 0, 0, 0, NULL },
};
static const schritt_t ABLAUF_GESCHWISTER_2[] = {
    { S_MARKE, 0, 0, 0, "Der kleine Bruder nimmt sein eigenes Buch: Erzähltaste halten, Schild drücken" },
    { S_BEREIT, 0, 0, 0, NULL },
    { S_AKKORD, E, 900, SCH, NULL },
    { S_TON, 0, 0, 0, NULL },
    { S_STILL, 1500, 0, 0, NULL },
    { S_TAG, P_UNGEDULDIG, 0, 0, NULL },
    { S_STILL, 3000, 0, 0, NULL },
    { S_AUS, 0, 0, 0, NULL },
};
static const schritt_t ABLAUF_GESCHWISTER_3[] = {
    { S_MARKE, 0, 0, 0, "Der große Bruder will sein rotes Buch zurück: zweimal Erzähltaste halten und Schild" },
    { S_BEREIT, 0, 0, 0, NULL },
    { S_AKKORD, E, 900, SCH, NULL },
    { S_TON, 0, 0, 0, NULL },
    { S_STILL, 1500, 0, 0, NULL },
    { S_AKKORD, E, 900, SCH, NULL },
    { S_TON, 0, 0, 0, NULL },
    { S_STILL, 1500, 0, 0, NULL },
    { S_TAG, P_BRAV, 0, 0, NULL },
    { S_STILL, 3000, 0, 0, NULL },
    { S_AUS, 0, 0, 0, NULL },
};

static ergebnis_t ablauf(const schritt_t *s, int nr, uint64_t saat)
{
    auftrag_t a = auftrag(P_BRAV, 99, saat);
    a.ablauf = s;
    a.aus_nach_ende_ms = -1;
    a.grenze_us = 3ull * 3600u * 1000000u;
    return start(&a, nr, 3600);
}

static void sz_geschwister(void)
{
    if (!braucht("geschwister", 2)) {
        return;
    }
    neue_karte("geschwister");
    printf("geschwister: zwei Brüder, zwei Bücher\n");
    // Der Satz „Das … Buch.“ kommt beim Wechseln und (seit 23.12.2026) einmal nach dem Einschalten, aber nur, wenn mehrere
    // Bücher benutzt werden: Wer allein spielt, hört ihn nie.
    ergebnis_t e = ablauf(ABLAUF_GESCHWISTER_1, 1, 601);
    PRUEFE(e.satz[M_BUCH] == 0, "ein einziges Buch, und das Gerät nannte es %d Mal", e.satz[M_BUCH]);
    stand_pruefen(1, 1, "nach dem großen Bruder");
    e = ablauf(ABLAUF_GESCHWISTER_2, 2, 602);
    PRUEFE(e.satz[M_BUCH] == 1, "einmal gewechselt, und das Gerät nannte %d Mal ein Buch", e.satz[M_BUCH]);
    stand_pruefen(1, 1, "rotes Buch nach dem kleinen Bruder");
    stand_pruefen(2, 1, "blaues Buch nach dem kleinen Bruder");
    PRUEFE(buch_auf_karte() == 2, "BUCH.TXT nach dem kleinen Bruder: %d", buch_auf_karte());
    e = ablauf(ABLAUF_GESCHWISTER_3, 3, 603);
    PRUEFE(e.satz[M_BUCH] == 3, "eingeschaltet mit zwei Büchern und zweimal gewechselt, und das Gerät nannte %d Mal ein "
           "Buch", e.satz[M_BUCH]);
    stand_pruefen(1, 2, "rotes Buch zum Schluss");
    stand_pruefen(2, 1, "blaues Buch zum Schluss");
    PRUEFE(buch_auf_karte() == 1, "BUCH.TXT zum Schluss: %d", buch_auf_karte());
    printf("  rot %d Tage, blau %d Tag, Buch %d\n", 2, 1, buch_auf_karte());
}

// --- 6. Mit der ganzen Hand auf alle Tasten, wenn das Gerät bereit ist ---
static const schritt_t ABLAUF_HAND_BEREIT[] = {
    { S_MARKE, 0, 0, 0, "Tag 1 und 2 im roten Buch" },
    { S_TAG, P_BRAV, 0, 0, NULL },
    { S_BEREIT, 0, 0, 0, NULL },
    { S_TAG, P_BRAV, 0, 0, NULL },
    { S_BEREIT, 0, 0, 0, NULL },
    { S_MARKE, 0, 0, 0, "Das kleine Geschwister haut mit der ganzen Hand auf alle vier Tasten" },
    { S_DRUECK, E | SW | SCH | LA, 250, 0, NULL },
    { S_ZEIT, 4000, 0, 0, NULL },
    { S_STILL, 1500, 0, 0, NULL },
    { S_MARKE, 0, 0, 0, "Der große Bruder drückt die Erzähltaste, weil er Tag 3 hören will" },
    { S_DRUECK, E, 150, 0, NULL },
    { S_ZEIT, 30000, 0, 0, NULL },
    { S_AUS, 0, 0, 0, NULL },
};

static void sz_hand(void)
{
    if (!braucht("hand", 2)) {
        return;
    }
    neue_karte("hand");
    printf("hand: Handfläche auf alle Tasten im Bereitschaftszustand\n");
    ablauf(ABLAUF_HAND_BEREIT, 1, 701);
    unsigned m;
    bool neu;
    int rot = stand_tage(1, &m, &neu);
    printf("  danach: Buch %d; rot %d Tage\n", buch_auf_karte(), rot);
    PRUEFE(buch_auf_karte() == 1 && rot == 2, "hand: Buch %d, rot %d Tage (erwartet Buch 1, 2 Tage)", buch_auf_karte(),
           rot);
}

// --- 6b. Hand auf alle Tasten, viele Male: Was passiert dann? ---
static const schritt_t ABLAUF_HAND_OFT[] = {
    { S_BEREIT, 0, 0, 0, NULL },
    { S_HAND, 0, 0, 0, NULL },
    { S_ZEIT, 6000, 0, 0, NULL },
    { S_AUS, 0, 0, 0, NULL },
};

static void sz_hand_oft(int n)
{
    if (!braucht("hand-oft", 2)) {
        return;
    }
    neue_karte("hand-oft");
    printf("hand-oft: %d Mal mit der ganzen Hand auf alle Tasten, wenn das Gerät nach Tag 2 bereit ist\n", n);
    for (int tag = 1; tag <= 2; tag++) {
        auftrag_t a = auftrag(P_BRAV, 1, 1200u + (uint64_t)tag);
        start(&a, tag, 600);
    }
    stand_pruefen(1, 2, "hand-oft, nach zwei Tagen");
    char sicher[2400];
    snprintf(sicher, sizeof(sicher), "cp '%s/KUNIBERT/" KB_KARTE_STAND_ORDNER "/STAND.TXT' '%s/stand-hand.txt'", g_karte, g_ordner);
    if (system(sicher) != 0) {
        printf("  (Sicherung des Stands ging nicht)\n");
    }
    int buch = 0, alt = 0, menue = 0, laut = 0, tag = 0, nichts = 0;
    for (int i = 1; i <= n; i++) {
        char p[4400];
        snprintf(p, sizeof(p), "rm -f '%s'/KUNIBERT/" KB_KARTE_STAND_ORDNER "/STAND* '%s'/KUNIBERT/" KB_KARTE_STAND_ORDNER "/BUCH.TXT && cp '%s/stand-hand.txt' '%s/KUNIBERT/" KB_KARTE_STAND_ORDNER "/STAND.TXT'",
                 g_karte, g_karte, g_ordner, g_karte);
        if (system(p) != 0) {
            printf("  (Zurücksetzen ging nicht)\n");
        }
        auftrag_t a = auftrag(P_BRAV, 99, 1300u + (uint64_t)i);
        a.ablauf = ABLAUF_HAND_OFT;
        a.aus_nach_ende_ms = -1;
        a.grenze_us = 120ull * 1000000u;
        ergebnis_t e = start(&a, 100 + i, 60);
        bool etwas = false;
        if (e.satz[M_BUCH] > 0) {
            buch++;
            etwas = true;
        } else if (e.satz[M_TITEL] > 0) {
            alt++; // ein Titel ohne Buch: ein alter Tag ist gewählt (Laterne)
            etwas = true;
        }
        if (e.satz[M_MENUE] > 0) {
            menue++;
            etwas = true;
        }
        if (e.pieps_stufe >= 0 && e.pieps_stufe != KB_LAUT_START) {
            laut++;
            etwas = true;
        }
        if (e.tag_beginn > 0) {
            tag++;
            etwas = true;
        }
        nichts += !etwas;
    }
    printf("  anderes Buch %d, alter Tag gewählt %d, Menü %d, Lautstärke anders %d, ein Tag begann %d, nichts %d\n", buch,
           alt, menue, laut, tag, nichts);
    // Eine Hand auf allen Tasten ist kein Wunsch (KB_BED_HAND_TASTEN): Sie wechselt nie das Buch und stellt nicht leiser
    // oder lauter. Liegen zwischen der ersten und der dritten Taste mehr als rund 20 ms, zählt die erste Taste noch
    // allein (dann nennt der Erzähler einen alten Tag, der Stand bleibt): höchstens 3 von 100.
    PRUEFE(buch == 0 && laut == 0 && alt * 100 <= 3 * n,
           "hand-oft: %d Mal anderes Buch, %d Mal Lautstärke, %d Mal alter Tag nach einer Hand auf allen Tasten", buch, laut,
           alt);
}

// --- 7. Entdecker: alles ausprobieren, was das Gerät kann ---
static const schritt_t ABLAUF_ENTDECKER_1[] = {
    { S_MARKE, 0, 0, 0, "Tag 1 hören, an der ersten Wahl Noch einmal und Was Kunibert dabeihat" },
    { S_BEREIT, 0, 0, 0, NULL },
    { S_DRUECK, E, 150, 0, NULL },
    { S_WAHL, 0, 0, 0, NULL },
    { S_MARKE, 0, 0, 0, "Erzähltaste kurz an der Wahl: Noch einmal" },
    { S_DRUECK, E, 150, 0, NULL },
    { S_WAHL, 0, 0, 0, NULL },
    { S_MARKE, 0, 0, 0, "Erzähltaste lang an der Wahl: Was Kunibert dabeihat" },
    { S_DRUECK, E, 1500, 0, NULL },
    { S_WAHL, 0, 0, 0, NULL },
    { S_MARKE, 0, 0, 0, "Lauter, bis es nicht mehr lauter geht (Erzähltaste halten, Laterne)" },
    { S_AKKORD, E, 700, LA, NULL },
    { S_ZEIT, 400, 0, 0, NULL },
    { S_AKKORD, E, 700, LA, NULL },
    { S_ZEIT, 400, 0, 0, NULL },
    { S_AKKORD, E, 700, LA, NULL },
    { S_ZEIT, 400, 0, 0, NULL },
    { S_AKKORD, E, 700, LA, NULL },
    { S_ZEIT, 400, 0, 0, NULL },
    { S_AKKORD, E, 700, LA, NULL },
    { S_ZEIT, 400, 0, 0, NULL },
    { S_AKKORD, E, 700, LA, NULL },
    { S_ZEIT, 400, 0, 0, NULL },
    { S_AKKORD, E, 700, LA, NULL },
    { S_ZEIT, 400, 0, 0, NULL },
    { S_MARKE, 0, 0, 0, "Leiser, bis es nicht mehr leiser geht (Erzähltaste halten, Schwert)" },
    { S_AKKORD, E, 700, SW, NULL },
    { S_ZEIT, 400, 0, 0, NULL },
    { S_AKKORD, E, 700, SW, NULL },
    { S_ZEIT, 400, 0, 0, NULL },
    { S_AKKORD, E, 700, SW, NULL },
    { S_ZEIT, 400, 0, 0, NULL },
    { S_AKKORD, E, 700, SW, NULL },
    { S_ZEIT, 400, 0, 0, NULL },
    { S_AKKORD, E, 700, SW, NULL },
    { S_ZEIT, 400, 0, 0, NULL },
    { S_AKKORD, E, 700, SW, NULL },
    { S_ZEIT, 400, 0, 0, NULL },
    { S_AKKORD, E, 700, SW, NULL },
    { S_ZEIT, 400, 0, 0, NULL },
    { S_AKKORD, E, 700, SW, NULL },
    { S_ZEIT, 400, 0, 0, NULL },
    { S_AKKORD, E, 700, SW, NULL },
    { S_ZEIT, 400, 0, 0, NULL },
    { S_AKKORD, E, 700, SW, NULL },
    { S_ZEIT, 400, 0, 0, NULL },
    { S_MARKE, 0, 0, 0, "Wieder auf mittel (viermal lauter), dann weiter spielen" },
    { S_AKKORD, E, 700, LA, NULL },
    { S_ZEIT, 400, 0, 0, NULL },
    { S_AKKORD, E, 700, LA, NULL },
    { S_ZEIT, 400, 0, 0, NULL },
    { S_AKKORD, E, 700, LA, NULL },
    { S_ZEIT, 400, 0, 0, NULL },
    { S_AKKORD, E, 700, LA, NULL },
    { S_ZEIT, 400, 0, 0, NULL },
    { S_TAG, P_NEUGIERIG, 0, 0, NULL },
    { S_BEREIT, 0, 0, 0, NULL },
    { S_MARKE, 0, 0, 0, "Bereit: Laterne (alte Tage), dann Schwert (zurück zum neuen Tag)" },
    { S_DRUECK, LA, 150, 0, NULL },
    { S_TON, 0, 0, 0, NULL },
    { S_STILL, 1200, 0, 0, NULL },
    { S_DRUECK, SW, 150, 0, NULL },
    { S_TON, 0, 0, 0, NULL },
    { S_STILL, 1200, 0, 0, NULL },
    { S_MARKE, 0, 0, 0, "Bereit: Erzähltaste lang (Menü), dann Laterne (gestern noch einmal)" },
    { S_DRUECK, E, 1400, 0, NULL },
    { S_TON, 0, 0, 0, NULL },
    { S_STILL, 800, 0, 0, NULL },
    { S_DRUECK, LA, 150, 0, NULL },
    { S_TAG, P_MUTIG, 0, 0, NULL },
    { S_BEREIT, 0, 0, 0, NULL },
    { S_MARKE, 0, 0, 0, "Bereit: Schild halten (Rückblick), dann Tag 2" },
    { S_DRUECK, SCH, 1600, 0, NULL },
    { S_TAG, P_BRAV, 0, 0, NULL },
    { S_BEREIT, 0, 0, 0, NULL },
    { S_MARKE, 0, 0, 0, "Bereit: Menü auf und nichts drücken (geht nach 10 s zu)" },
    { S_DRUECK, E, 1400, 0, NULL },
    { S_ZEIT, 20000, 0, 0, NULL },
    { S_MARKE, 0, 0, 0, "Menü: Schwert (weiter), dann Pause mitten im Tag und weiter" },
    { S_DRUECK, E, 1400, 0, NULL },
    { S_TON, 0, 0, 0, NULL },
    { S_STILL, 800, 0, 0, NULL },
    { S_DRUECK, SW, 150, 0, NULL },
    { S_TON, 0, 0, 0, NULL },
    { S_ZEIT, 20000, 0, 0, NULL },
    { S_DRUECK, E, 150, 0, NULL },
    { S_ZEIT, 8000, 0, 0, NULL },
    { S_DRUECK, E, 150, 0, NULL },
    { S_TAG, P_BRAV, 0, 0, NULL },
    { S_STILL, 3000, 0, 0, NULL },
    { S_AUS, 0, 0, 0, NULL },
};

static void sz_entdecker(void)
{
    if (!braucht("entdecker", 3)) {
        return;
    }
    neue_karte("entdecker");
    printf("entdecker: Noch einmal, dabei, Lautstärke, alte Tage, Menü, Rückblick, Pause\n");
    ergebnis_t e = ablauf(ABLAUF_ENTDECKER_1, 1, 801);
    printf("  Tage zu Ende %d, gespeichert %d, Lautstärke %d bis %d, Pieps %d\n", e.tage_ende, e.gespeichert, e.stufe_min,
           e.stufe_max, e.pieps);
    stand_pruefen(1, 3, "entdecker zum Schluss");
}

// --- 8. Festhalten: eine Taste bleibt lange unten ---
static const schritt_t ABLAUF_FESTHALTEN[] = {
    { S_MARKE, 0, 0, 0, "Bereit: Erzähltaste 30 s festhalten, dann nichts mehr drücken" },
    { S_BEREIT, 0, 0, 0, NULL },
    { S_DRUECK, E, 30000, 0, NULL },
    { S_ZEIT, 15000, 0, 0, NULL },
    { S_MARKE, 0, 0, 0, "Bereit: Schwert festhalten (30 s) und dabei die Erzähltaste kurz" },
    { S_BEREIT, 0, 0, 0, NULL },
    { S_AKKORD, SW, 30000, E, NULL },
    { S_MARKE, 0, 0, 0, "Mitten im Erzählen: Schwert 120 s festhalten (draufgelegt)" },
    { S_DRUECK, SW, 120000, 0, NULL },
    { S_MARKE, 0, 0, 0, "An der Wahl: Erzähltaste 20 s festhalten und dabei Schild drücken" },
    { S_WAHL, 0, 0, 0, NULL },
    { S_AKKORD, E, 20000, SCH, NULL },
    { S_MARKE, 0, 0, 0, "Mit dem Ellbogen auf allen Tasten, 60 s" },
    { S_DRUECK, E | SW | SCH | LA, 60000, 0, NULL },
    { S_MARKE, 0, 0, 0, "Wieder losgelassen: weiter wie ein braves Kind" },
    { S_TAG, P_BRAV, 0, 0, NULL },
    { S_STILL, 3000, 0, 0, NULL },
    { S_AUS, 0, 0, 0, NULL },
};

static void sz_festhalten(void)
{
    neue_karte("festhalten");
    printf("festhalten: Tasten bleiben lange unten\n");
    ergebnis_t e = ablauf(ABLAUF_FESTHALTEN, 1, 901);
    printf("  Tage zu Ende %d, gespeichert %d, Buch %d, Lautstärke %d bis %d\n", e.tage_ende, e.gespeichert,
           buch_auf_karte(), e.stufe_min, e.stufe_max);
    PRUEFE(e.tage_ende == 1 && e.gespeichert == 1, "festhalten: %d Tage zu Ende, %d gespeichert", e.tage_ende,
           e.gespeichert);
    stand_pruefen(1, 1, "festhalten zum Schluss");
}

// --- 9. Nach dem letzten Tag ---
static const schritt_t ABLAUF_ENDE[] = {
    { S_MARKE, 0, 0, 0, "Alle Tage sind gespielt. Sechs Minuten drückt niemand (das Licht soll ausgehen)" },
    { S_BEREIT, 0, 0, 0, NULL },
    { S_ZEIT, 6 * 60 * 1000, 0, 0, NULL },
    { S_MARKE, 0, 0, 0, "Das Kind drückt die Erzähltaste, obwohl das Gerät dunkel ist" },
    { S_DRUECK, E, 150, 0, NULL },
    { S_TON, 0, 0, 0, NULL },
    { S_STILL, 1500, 0, 0, NULL },
    { S_MARKE, 0, 0, 0, "Noch einmal, fester" },
    { S_DRUECK, E, 300, 0, NULL },
    { S_TON, 0, 0, 0, NULL },
    { S_STILL, 1500, 0, 0, NULL },
    { S_MARKE, 0, 0, 0, "Erzähltaste lang: Menü" },
    { S_DRUECK, E, 1400, 0, NULL },
    { S_TON, 0, 0, 0, NULL },
    { S_STILL, 800, 0, 0, NULL },
    { S_MARKE, 0, 0, 0, "Menü: Schwert (weiter)" },
    { S_DRUECK, SW, 150, 0, NULL },
    { S_TON, 0, 0, 0, NULL },
    { S_STILL, 1500, 0, 0, NULL },
    { S_MARKE, 0, 0, 0, "Laterne" },
    { S_DRUECK, LA, 150, 0, NULL },
    { S_TON, 0, 0, 0, NULL },
    { S_STILL, 1500, 0, 0, NULL },
    { S_MARKE, 0, 0, 0, "Erzähltaste: den genannten Tag noch einmal (nur bis zur ersten Wahl)" },
    { S_DRUECK, E, 150, 0, NULL },
    { S_TAG_BIS_WAHL, P_BRAV, 1, 0, NULL },
    { S_AUS, 0, 0, 0, NULL },
};

/** Zwei andere Wege zum letzten Tag, den das Kind schon gehört hat: über die Laterne und über das Menü. */
static const schritt_t ABLAUF_LATERNE[] = {
    { S_MARKE, 0, 0, 0, "Verloren: Die Laterne nennt den letzten Tag, die Erzähltaste startet ihn" },
    { S_BEREIT, 0, 0, 0, NULL },
    { S_DRUECK, LA, 150, 0, NULL },
    { S_TON, 0, 0, 0, NULL },
    { S_STILL, 1500, 0, 0, NULL },
    { S_DRUECK, E, 150, 0, NULL },
    { S_TAG, P_BRAV, 0, 0, NULL },
    { S_STILL, 3000, 0, 0, NULL },
    { S_AUS, 0, 0, 0, NULL },
};
static const schritt_t ABLAUF_GESTERN[] = {
    { S_MARKE, 0, 0, 0, "Verloren: Erzähltaste lang, dann im Menü die Laterne (gestern noch einmal)" },
    { S_BEREIT, 0, 0, 0, NULL },
    { S_DRUECK, E, 1400, 0, NULL },
    { S_TON, 0, 0, 0, NULL },
    { S_STILL, 800, 0, 0, NULL },
    { S_DRUECK, LA, 150, 0, NULL },
    { S_TAG, P_BRAV, 0, 0, NULL },
    { S_STILL, 3000, 0, 0, NULL },
    { S_AUS, 0, 0, 0, NULL },
};

static void sz_ende(void)
{
    neue_karte("ende");
    printf("ende: Was ein Kind nach dem letzten Tag (Tag %d) hört\n", g_tage);
    for (int tag = 1; tag <= g_tage; tag++) {
        auftrag_t a = auftrag(P_MUTIG, 1, 1000u + (uint64_t)tag);
        start(&a, tag, 600);
    }
    stand_pruefen(1, g_tage, "ende, nach allen Tagen");

    // Verloren: Hat Kunibert auch am letzten Tag nicht gewonnen, kommt dieser Tag wieder, als neuer Tag und nicht nur zum
    // Nachhören (Karte Format 11, seit 23.12.2026). Davor hieß es hier „kein neuer Tag“, und der Drache blieb für immer.
    if (g_staffel[0].bis_zum_sieg) {
        stand_schreiben(g_tage, false);
        auftrag_t a = auftrag(P_BRAV, 1, 1100u);
        ergebnis_t v = start(&a, g_tage + 1, 600);
        printf("  verloren: Die Erzähltaste sagt Tag %d noch einmal an (%d) und spielt ihn als neuen Tag (gespeichert %d)\n",
               g_tage, v.satz[M_TITEL], v.gespeichert);
        PRUEFE(v.satz[M_TITEL] == 1 && v.tag_beginn == 1 && v.tage_ende == 1 && v.gespeichert == 1 && v.satz[M_KEIN_NEU] == 0,
               "ende, verloren: Titel %d Mal, %d Tage begonnen, %d zu Ende, %d gespeichert, „kein neuer Tag“ %d Mal",
               v.satz[M_TITEL], v.tag_beginn, v.tage_ende, v.gespeichert, v.satz[M_KEIN_NEU]);
        stand_pruefen(1, g_tage, "ende, letzter Tag noch einmal");
        // Egal, womit das Kind diesen Tag startet: Er zählt. (Über die Laterne kommt der Titel zweimal: Erst nennt der
        // Erzähler den Tag, dann beginnt er damit.)
        const struct {
            const schritt_t *weg;
            const char *name;
            int titel;
        } WEGE[] = { { ABLAUF_LATERNE, "Laterne", 2 }, { ABLAUF_GESTERN, "Menü, gestern noch einmal", 1 } };
        for (int i = 0; i < 2; i++) {
            stand_schreiben(g_tage, false);
            v = ablauf(WEGE[i].weg, g_tage + 2 + i, 1101u + (uint64_t)i);
            PRUEFE(v.tag_beginn == 1 && v.tage_ende == 1 && v.gespeichert == 1 && v.satz[M_TITEL] == WEGE[i].titel,
                   "ende, verloren, %s: %d Tage begonnen, %d zu Ende, %d gespeichert, Titel %d Mal", WEGE[i].name,
                   v.tag_beginn, v.tage_ende, v.gespeichert, v.satz[M_TITEL]);
            stand_pruefen(1, g_tage, "ende, letzter Tag auf einem anderen Weg");
        }
        printf("  verloren, dann über die Laterne oder das Menü gestartet: Der Tag zählt auch\n");
    } else {
        printf("  Der letzte Tag dieser Karte bringt keinen Sieg oder es fehlen noch Tage: „verloren“ ausgelassen\n");
    }

    // Gewonnen: Erst jetzt gibt es keinen neuen Tag mehr.
    stand_schreiben(g_tage, true);
    ergebnis_t e = ablauf(ABLAUF_ENDE, g_tage + 4, 1008);
    printf("  gewonnen: sechs Minuten nichts: Licht %s, ein Druck macht es %s; Erzähltaste zweimal und Menü „weiter“: „kein "
           "neuer Tag“ %d Mal gehört, Hinweis auf das Menü %d Mal; Laterne nennt Tag %d (%d), Erzähltaste spielt ihn "
           "noch einmal (%d)\n",
           e.dunkel_von_selbst > 0 ? "ging aus" : "blieb an", e.geweckt > 0 ? "wieder an" : "nicht an",
           e.satz[M_KEIN_NEU], e.satz[M_HINWEIS], g_tage, e.satz[M_TITEL], e.tag_beginn);
    // Seit 17.12.2026: Nach fünf Minuten ohne Druck geht das Licht aus, ein Druck macht es wieder an. Jeder Druck auf die
    // Erzähltaste ohne neuen Tag bringt „In diesem Buch ist kein neuer Tag da.“ und den Hinweis auf das Menü (Karte
    // Format 9); „weiter“ im Menü nur den ersten Satz, sonst schickte der Hinweis das Kind im Kreis ins Menü zurück.
    PRUEFE(e.dunkel_von_selbst == 1, "ende: Nach sechs Minuten ohne Druck ging das Licht %d Mal aus, erwartet 1",
           e.dunkel_von_selbst);
    PRUEFE(e.geweckt == 1, "ende: Der Druck danach machte das Licht %d Mal wieder an, erwartet 1", e.geweckt);
    PRUEFE(e.satz[M_KEIN_NEU] == 3, "ende: „kein neuer Tag“ %d Mal gehört, erwartet 3", e.satz[M_KEIN_NEU]);
    PRUEFE(e.satz[M_HINWEIS] == 2, "ende: Hinweis auf das Menü %d Mal gehört, erwartet 2 (nicht nach „weiter“)",
           e.satz[M_HINWEIS]);
    PRUEFE(e.satz[M_TITEL] == 1 && e.tag_beginn == 1, "ende: Titel %d Mal, %d Tage begonnen", e.satz[M_TITEL],
           e.tag_beginn);
    stand_pruefen(1, g_tage, "ende, nach dem alten Tag");
}

// --- 10. Vergessen: an gelassen ---
static const schritt_t ABLAUF_VERGESSEN_PAUSE[] = {
    { S_MARKE, 0, 0, 0, "Tag 2 beginnt; nach dem Titel Pause mit der Erzähltaste, dann 8 Stunden nichts" },
    { S_BEREIT, 0, 0, 0, NULL },
    { S_DRUECK, E, 150, 0, NULL },
    { S_TON, 0, 0, 0, NULL },
    { S_ZEIT, 12000, 0, 0, NULL },
    { S_DRUECK, E, 150, 0, NULL },
    { S_ZEIT, 8 * 3600 * 1000, 0, 0, NULL },
    { S_MARKE, 0, 0, 0, "Am Morgen: Erzähltaste, dann weiter wie ein braves Kind" },
    { S_DRUECK, E, 150, 0, NULL },
    { S_TAG, P_BRAV, 0, 0, NULL },
    { S_STILL, 3000, 0, 0, NULL },
    { S_AUS, 0, 0, 0, NULL },
};

static void sz_vergessen(void)
{
    if (!braucht("vergessen", 2)) {
        return;
    }
    neue_karte("vergessen");
    printf("vergessen: Nach Tag 1 bleibt das Gerät 8 Stunden an; dann Pause mitten in Tag 2, 8 Stunden\n");
    auftrag_t a = auftrag(P_BRAV, 1, 1101);
    a.aus_nach_ende_ms = -1;
    a.aus_bei_us = UINT64_MAX;
    a.grenze_us = 9ull * 3600u * 1000000u;
    ergebnis_t e = start(&a, 1, 60);
    printf("  an gelassen: %.1f h an, Licht davon %.1f min an, Tage zu Ende %d, Lautstärke zuletzt %d\n",
           (double)e.zeit_us / 3600e6, e.licht_an_s / 60.0, e.tage_ende, e.stufe_max);
    PRUEFE(e.tage_ende == 1 && e.gespeichert == 1, "vergessen: %d Tage zu Ende, %d gespeichert", e.tage_ende,
           e.gespeichert);
    // Seit 17.12.2026: Fünf Minuten nach dem Tag geht das Licht aus und bleibt aus (vorher leuchtete es die ganze Nacht).
    PRUEFE(e.dunkel_von_selbst == 1 && e.geweckt == 0 && e.licht_an_s < 30 * 60,
           "vergessen: Licht %d Mal von selbst aus, %d Mal wieder an, %d min an", e.dunkel_von_selbst, e.geweckt,
           e.licht_an_s / 60);
    auftrag_t b = auftrag(P_BRAV, 99, 1102);
    b.ablauf = ABLAUF_VERGESSEN_PAUSE;
    b.aus_nach_ende_ms = -1;
    b.grenze_us = 10ull * 3600u * 1000000u;
    ergebnis_t e2 = start(&b, 2, 60);
    printf("  Pause in Tag 2: %.1f h an, Licht davon %.1f min an, Tage zu Ende %d, gespeichert %d\n",
           (double)e2.zeit_us / 3600e6, e2.licht_an_s / 60.0, e2.tage_ende, e2.gespeichert);
    // Auch in der Pause geht das Licht nach fünf Minuten aus; der Druck am Morgen macht weiter wie sonst.
    PRUEFE(e2.dunkel_von_selbst == 1 && e2.geweckt == 1 && e2.licht_an_s < 60 * 60,
           "vergessen, Pause: Licht %d Mal von selbst aus, %d Mal wieder an, %d min an", e2.dunkel_von_selbst,
           e2.geweckt, e2.licht_an_s / 60);
    // Die Pause endet nicht von selbst (seit 07.12.2026). Nach dem Weiter beginnt das Stück von vorn, der Tag zählt.
    PRUEFE(e2.tage_ende == 1 && e2.gespeichert == 1, "vergessen, Pause: %d Tage zu Ende, %d gespeichert", e2.tage_ende,
           e2.gespeichert);
    stand_pruefen(1, 2, "vergessen zum Schluss");
}

// --- 11. Uhr: Die Uhr der Firmware (Millisekunden, 32 Bit) läuft nach 49,7 Tagen über ---
// Ein Gerät am Ladekabel kann so lange an sein. Der Überlauf fällt hier in jede Lage: mitten ins Erzählen, an eine
// Wahl, ins Speichern, in die Minuten nach dem Tag, in die Zeit, in der das Licht schon aus ist. Jedes Mal muss der
// Abend genauso gelingen wie sonst: ein Tag zu Ende, gespeichert, Licht nach KB_DUNKEL_S aus und nie wieder an.
static const schritt_t ABLAUF_UHR_WECKEN[] = {
    { S_MARKE, 0, 0, 0, "Eingeschaltet und liegen gelassen: Nach fünf Minuten geht das Licht aus" },
    { S_BEREIT, 0, 0, 0, NULL },
    { S_ZEIT, 7 * 60 * 1000, 0, 0, NULL },
    { S_MARKE, 0, 0, 0, "Dann die Erzähltaste: Der Tag beginnt wie sonst" },
    { S_DRUECK, E, 150, 0, NULL },
    { S_TAG, P_BRAV, 0, 0, NULL },
    { S_STILL, 3000, 0, 0, NULL },
    { S_AUS, 0, 0, 0, NULL },
};

static void sz_uhr(void)
{
    printf("uhr: Die Uhr des Geräts läuft über (nach 49,7 Tagen am Strom), zu 33 verschiedenen Zeitpunkten\n");
    int gut = 0;
    // Der Überlauf kommt 1 bis 30 Minuten nach dem Einschalten; das Gerät bleibt 40 Minuten an.
    for (int minute = 1; minute <= 30; minute++) {
        char name[32];
        snprintf(name, sizeof(name), "uhr-%02d", minute);
        neue_karte(name);
        auftrag_t a = auftrag(P_BRAV, 1, 1300);
        a.aus_nach_ende_ms = -1;
        a.grenze_us = 40ull * 60u * 1000000u;
        a.uhr_start_ms = 0u - (uint32_t)minute * 60000u - 137u; // 137: nicht genau auf einer Abfrage der Tasten
        ergebnis_t e = start(&a, minute, 60);
        bool ok = e.tage_ende == 1 && e.gespeichert == 1 && e.dunkel_von_selbst == 1 && e.geweckt == 0;
        PRUEFE(ok, "uhr, Überlauf nach %d min: %d Tage zu Ende, %d gespeichert, Licht %d Mal von selbst aus, %d Mal wieder an",
               minute, e.tage_ende, e.gespeichert, e.dunkel_von_selbst, e.geweckt);
        stand_pruefen(1, 1, name);
        gut += ok ? 1 : 0;
    }
    printf("  Überlauf nach 1 bis 30 Minuten: %d von 30 Abenden wie sonst (Tag zu Ende, gespeichert, Licht aus)\n", gut);
    // Der Überlauf, während das Gerät wartet (Licht atmet), im Dunkeln, und im Tag nach dem Wecken.
    static const int NACH_S[3] = { 120, 360, 480 };
    for (int i = 0; i < 3; i++) {
        char name[32];
        snprintf(name, sizeof(name), "uhr-wecken-%d", i + 1);
        neue_karte(name);
        auftrag_t a = auftrag(P_BRAV, 99, 1310);
        a.ablauf = ABLAUF_UHR_WECKEN;
        a.aus_nach_ende_ms = -1;
        a.grenze_us = 60ull * 60u * 1000000u;
        a.uhr_start_ms = 0u - (uint32_t)NACH_S[i] * 1000u - 137u;
        ergebnis_t e = start(&a, i + 1, 60);
        PRUEFE(e.dunkel_von_selbst == 1 && e.geweckt == 1 && e.tage_ende == 1 && e.gespeichert == 1,
               "uhr, wecken, Überlauf nach %d s: Licht %d Mal von selbst aus, %d Mal geweckt, %d Tage zu Ende, %d gespeichert",
               NACH_S[i], e.dunkel_von_selbst, e.geweckt, e.tage_ende, e.gespeichert);
        stand_pruefen(1, 1, name);
        printf("  Überlauf nach %d s, Druck nach 7 min: Licht von selbst aus %d, geweckt %d, Tag zu Ende %d, gespeichert %d\n",
               NACH_S[i], e.dunkel_von_selbst, e.geweckt, e.tage_ende, e.gespeichert);
    }
}

// --- 12. Zufall: viele Kinder, viele Abende. In zwei Hälften mit eigener Saat, damit beide nebeneinander laufen können ---
/**
 * schon: Im roten Buch sind am Anfang so viele Tage gespielt, ohne Sieg. Rückgabe: So oft hat ein Kind im roten Buch den
 * ersten Tag der zweiten Staffel zu Ende gehört.
 */
static int sz_zufall(const char *name, int laeufe, uint64_t saat, int schon)
{
    neue_karte(name);
    stand_schreiben(schon, false);
    g_zufall = saat * 2654435761ull + 88172645463325252ull; // gleich, welche Szenarien davor liefen
    printf("%s: %d Mal ein Kind mit zufälliger Art, Ausschalten zu zufälligen Zeiten\n", name, laeufe);
    int vorher[4] = { 0, schon, 0, 0 }, abstuerze = 0, tage = 0, umbenennen_offen = 0, verloren = 0, gewonnen = 0, neue_staffel = 0;
    for (int i = 1; i <= laeufe; i++) {
        // Steht im roten Buch die ganze erste Staffel, aber kein Sieg, ist ihr letzter Tag wieder dran (das prüft start()
        // bei jedem „Bereit“). Zufällig drückende Kinder gewinnen fast nie: Jedes zweite Mal trägt der Prüfstand den Sieg ein.
        unsigned gespielt, sieg;
        if (stand_lesen(1, &gespielt, &sieg) == g_staffel[0].tage && sieg == 0) {
            verloren++;
            if (prozent(50)) {
                stand_schreiben(g_staffel[0].tage, true);
                gewonnen++;
            }
        }
        auftrag_t a = auftrag((int)(zufall() % P_ANZAHL), zwischen(1, 3), saat + (uint64_t)i);
        if (prozent(50)) {
            a.aus_bei_us = (uint64_t)zwischen(1, 50 * 60) * 1000000u;
        }
        if (prozent(15) && i < laeufe) { // nicht beim letzten Mal: Danach schaltet niemand mehr ein
            a.schnitt_bei = zwischen(1, 6);
        }
        ergebnis_t e = start(&a, i, 3600);
        abstuerze += e.grund >= 3;
        tage += e.gespeichert;
        for (int b = 1; b <= 3; b++) {
            unsigned m;
            bool neu;
            int t = stand_tage(b, &m, &neu);
            PRUEFE(t >= 0, "%s %d: Stand von Buch %d kaputt", name, i, b);
            if (t == 0 && neu && a.schnitt_bei > 0 && i < laeufe) {
                // Strom weg zwischen dem Löschen von STAND.TXT und dem Umbenennen von STAND.NEU: Der neue Stand ist da,
                // nur noch unter dem anderen Namen. Das nächste Einschalten holt ihn, und dann zählt er hier.
                umbenennen_offen++;
                continue;
            }
            PRUEFE(t >= vorher[b], "%s %d: Buch %d hat Tage verloren (%d nach %d)", name, i, b, t, vorher[b]);
            neue_staffel += b == 1 && t > g_staffel[0].tage && vorher[b] <= g_staffel[0].tage;
            vorher[b] = t > vorher[b] ? t : vorher[b];
        }
        if (naechster_tag(buch_auf_karte()) < 0) {
            neue_karte(name); // das Buch ist durch: neue Karte, weiter
            stand_schreiben(schon, false);
            memset(vorher, 0, sizeof(vorher));
            vorher[1] = schon;
        }
    }
    printf("  %d Läufe, %d Tage gespeichert, %d Abstürze; %d Mal ging der Strom mitten im Umbenennen des Stands weg; %d Mal "
           "war Staffel 1 gespielt und verloren, %d Mal davon mit Sieg nachgeholt, danach %d Mal ein Tag der nächsten Staffel\n",
           laeufe, tage, abstuerze, umbenennen_offen, verloren, gewonnen, neue_staffel);
    return neue_staffel;
}

// --- 13. Zwei Staffeln auf einer Karte: vom letzten Tag der ersten in die zweite (Karte Format 11) ---
static void sz_winter(void)
{
    if (g_n_staffeln < 2) {
        printf("winter: übersprungen, die Karte hat nur eine Staffel\n");
        return;
    }
    // Der Wechsel soll wirklich vorkommen, auch wenn sich die Folgen ändern und der Zufall damit anders fällt: notfalls
    // kommen noch einmal 20 Kinder dran.
    int gewechselt = 0;
    for (int i = 0; i < 4 && gewechselt == 0; i++) {
        gewechselt = sz_zufall("winter", 20, 40000 + 1000 * (uint64_t)i, g_staffel[0].tage - 1);
    }
    PRUEFE(gewechselt > 0, "winter: Kein Kind kam in die zweite Staffel, das Szenario prüft den Wechsel nicht");
}

// ---------------------------------------------------------------------------------------------------------------

static int g_argc;
static char **g_argv;

/** Soll das Szenario laufen? Ohne Namen im Aufruf laufen alle. */
static bool WENN(const char *name)
{
    if (g_argc <= 4) {
        return true;
    }
    for (int i = 4; i < g_argc; i++) {
        if (strcmp(g_argv[i], name) == 0) {
            return true;
        }
    }
    return false;
}

static void lies_dauern(const char *datei)
{
    FILE *f = fopen(datei, "r");
    if (f == NULL) {
        perror(datei);
        exit(2);
    }
    unsigned groesse[2] = { PS_MAX_STUECKE, 256 };
    for (int a = 0; a < 2; a++) {
        g_dauer[a] = malloc(sizeof(float) * groesse[a]);
        for (unsigned i = 0; i < groesse[a]; i++) {
            g_dauer[a][i] = -1;
        }
    }
    g_ausklang = malloc(sizeof(float) * PS_MAX_STUECKE);
    for (unsigned i = 0; i < PS_MAX_STUECKE; i++) {
        g_ausklang[i] = -1;
    }
    char z[200];
    while (fgets(z, sizeof(z), f) != NULL) {
        char art = 0;
        unsigned nr = 0;
        float s = 0;
        char name[32] = "", name_f[80] = "";
        if (sscanf(z, " M %u %31s", &nr, name) == 2) {
            if (nr >= PS_MAX_STUECKE) {
                fprintf(stderr, "%s: Tonstück %u liegt über %u\n", datei, nr, PS_MAX_STUECKE);
                exit(2);
            }
            for (unsigned m = 1; m < sizeof(M_NAME) / sizeof(M_NAME[0]); m++) {
                if (strcmp(name, M_NAME[m]) == 0) {
                    g_marke[nr] = (uint8_t)m;
                }
            }
            continue;
        }
        int tage = 0, bis_zum_sieg = 0;
        if (sscanf(z, " F %u %79s", &nr, name_f) == 2) {
            if (nr >= KB_ABT_MAX_FOLGEN) {
                fprintf(stderr, "%s: Tag %u liegt über der Grenze des Prüfstands\n", datei, nr);
                exit(2);
            }
            strcpy(g_folge_id[nr], name_f);
            g_n_folgen = (int)nr + 1;
            continue;
        }
        if (sscanf(z, " S %d %d", &tage, &bis_zum_sieg) == 2 && g_n_staffeln < (int)KB_ABT_MAX_FOLGEN) {
            g_staffel[g_n_staffeln].tage = tage;
            g_staffel[g_n_staffeln].bis_zum_sieg = bis_zum_sieg != 0;
            g_n_staffeln++;
            continue;
        }
        if (sscanf(z, " %c %u %f", &art, &nr, &s) != 3) {
            continue;
        }
        int a = art == 'K';
        if (nr >= (art == 'A' ? PS_MAX_STUECKE : groesse[a])) {
            fprintf(stderr, "%s: Nummer %u (%c) liegt über der Grenze des Prüfstands\n", datei, nr, art);
            exit(2);
        }
        if (art == 'A') {
            g_ausklang[nr] = s;
            g_n_ausklang++;
            continue;
        }
        g_dauer[a][nr] = s;
        if (nr + 1u > g_n_dauer[a]) {
            g_n_dauer[a] = nr + 1u;
        }
    }
    fclose(f);
}

int main(int argc, char **argv)
{
    if (argc < 4) {
        fprintf(stderr, "Aufruf: %s <Karte mit KUNIBERT/STAFFEL.KB> <Tonlängen> <Ordner für Protokolle> [Szenario ...]\n",
                argv[0]);
        return 2;
    }
    snprintf(g_staffel_kb, sizeof(g_staffel_kb), "%s/KUNIBERT/STAFFEL.KB", argv[1]);
    g_tage = folgen_auf_karte();
    if (g_tage < 1) {
        fprintf(stderr, "%s: keine Karte im Format KBA1 mit mindestens einem Tag\n", g_staffel_kb);
        return 2;
    }
    lies_dauern(argv[2]);
    if (g_n_folgen != g_tage || g_n_staffeln < 1) {
        fprintf(stderr, "%s: %d Tage in %d Staffeln, die Karte hat %d Tage\n", argv[2], g_n_folgen, g_n_staffeln, g_tage);
        return 2;
    }
    snprintf(g_ordner, sizeof(g_ordner), "%s", argv[3]);
    mkdir(g_ordner, 0755);
    for (int s = 0; s < KB_TON_LAUT_STUFEN; s++) {
        int16_t w = TON_AMPL;
        kb_ton_stelle_leiser(&w, 1, (uint8_t)s);
        g_ampl_stufe[s] = w;
        // Der Pieps ist ein gezupfter Ton, je Stufe ein anderer (kb_bed_pieps): so hoch wie im ersten Block.
        static int16_t pieps[KB_TON_BLOCK];
        kb_bed_pieps(pieps, KB_TON_BLOCK, 0, (uint8_t)s);
        kb_ton_stelle_leiser(pieps, KB_TON_BLOCK, (uint8_t)s);
        g_ampl_pieps[s] = 0;
        for (unsigned i = 0; i < KB_TON_BLOCK; i++) {
            g_ampl_pieps[s] = abs(pieps[i]) > g_ampl_pieps[s] ? abs(pieps[i]) : g_ampl_pieps[s];
        }
    }
    for (unsigned h = 0; h < 256; h++) {
        g_pwm[h] = kb_seesaw_pwm((uint8_t)h);
    }
    g_log = stdout;
    g_argc = argc;
    g_argv = argv;
    if (WENN("brav")) sz_staffel("brav", P_BRAV, 100);
    if (WENN("mutig")) sz_staffel("mutig", P_MUTIG, 200);
    if (WENN("vorsichtig")) sz_staffel("vorsichtig", P_VORSICHTIG, 300);
    if (WENN("neugierig")) sz_staffel("neugierig", P_NEUGIERIG, 350);
    if (WENN("ungeduldig")) sz_staffel("ungeduldig", P_UNGEDULDIG, 400);
    if (WENN("gruebler")) sz_staffel("gruebler", P_GRUEBLER, 450);
    if (WENN("still")) sz_still();
    if (WENN("klein")) sz_klein(25);
    if (WENN("strom")) sz_strom();
    if (WENN("abendlied")) sz_abendlied();
    if (WENN("geschwister")) sz_geschwister();
    if (WENN("hand")) sz_hand();
    if (WENN("hand-oft")) sz_hand_oft(100);
    if (WENN("entdecker")) sz_entdecker();
    if (WENN("festhalten")) sz_festhalten();
    if (WENN("ende")) sz_ende();
    if (WENN("vergessen")) sz_vergessen();
    if (WENN("uhr")) sz_uhr();
    if (WENN("zufall")) sz_zufall("zufall", 30, 20000, 0);
    if (WENN("zufall-2")) sz_zufall("zufall-2", 30, 30000, 0);
    if (WENN("winter")) sz_winter();
    printf("%s: %d Fehler\n", g_fehler ? "NICHT BESTANDEN" : "BESTANDEN", g_fehler);
    return g_fehler ? 1 : 0;
}
