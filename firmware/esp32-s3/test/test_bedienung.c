// Firmware Teil 4 auf dem Rechner: Tasten-Platine (seesaw), Tasten, Licht, Lautstärke, Pieps und ganze Tage mit Tasten.
//   node ../../abenteuer/karte.mjs --mit-entwuerfen --nur-daten --ziel /tmp/kb_karte3
//   node test/takt-karte.mjs /tmp/kb_takt
//   cc -std=c11 -Wall -Wextra -Werror -pedantic -fsanitize=address,undefined -I main -o /tmp/kb_bed
//     test/test_bedienung.c main/kb_bedienung.c main/kb_seesaw.c main/kb_karte.c main/kb_abenteuer.c
//   /tmp/kb_bed /tmp/kb_karte3 /tmp/kb_takt
// takt-karte.mjs legt neben die Takt-Karte eine zweite: /tmp/kb_takt/format5 (Nachfrage je Wahl und Gute Nacht als
// Bedingung, Karte Format 5). Der Test findet sie selbst.
// Der Test schreibt kurze Tondateien in die Karten-Ordner (je Stück 0,2 s mit einer Kennung darin). Ein Gerät-Ersatz
// mit simulierter Uhr spielt sie ab, und ein „Spieler“ drückt Tasten, wenn das Licht es zeigt. Was dabei herauskommt,
// muss genau dem entsprechen, was die Logik (kb_abenteuer.c) mit denselben Eingaben tut, wie abenteuer_spur.c sie gibt.
#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>

#include "kb_abenteuer.h"
#include "kb_bedienung.h"
#include "kb_karte.h"
#include "kb_seesaw.h"

static int fehler;
#define PRUEFE(bed)                                                                                                    \
    do {                                                                                                               \
        if (!(bed)) {                                                                                                  \
            fprintf(stderr, "%s:%d: nicht erfüllt: %s\n", __FILE__, __LINE__, #bed);                                   \
            fehler++;                                                                                                  \
        }                                                                                                              \
    } while (0)

// ---------------------------------------------------------------------------------------------------------------
// Tasten-Platine: eine Attrappe des seesaw-ATtiny
// ---------------------------------------------------------------------------------------------------------------

static struct {
    bool da;
    uint8_t id;
    uint32_t pegel;   /**< Eingänge; 1 = offen (Pull-up), 0 = gedrückt */
    uint8_t log[64][8];
    size_t log_n[64];
    unsigned n;
    unsigned warte;
    unsigned lies_n;
} ss;

static bool ss_schreibe(void *arg, const uint8_t *d, size_t n)
{
    (void)arg;
    if (!ss.da) {
        return false;
    }
    if (ss.n < 64 && n <= 8) {
        memcpy(ss.log[ss.n], d, n);
        ss.log_n[ss.n] = n;
        ss.n++;
    }
    return true;
}

static bool ss_lies(void *arg, const uint8_t befehl[2], uint8_t *aus, size_t n)
{
    (void)arg;
    if (!ss.da) {
        return false;
    }
    ss.lies_n++;
    if (befehl[0] == 0x00 && befehl[1] == 0x01 && n == 1) {
        aus[0] = ss.id;
        return true;
    }
    if (befehl[0] == 0x01 && befehl[1] == 0x04 && n == 4) {
        aus[0] = (uint8_t)(ss.pegel >> 24);
        aus[1] = (uint8_t)(ss.pegel >> 16);
        aus[2] = (uint8_t)(ss.pegel >> 8);
        aus[3] = (uint8_t)ss.pegel;
        return true;
    }
    return false;
}

static void ss_warte(void *arg, uint32_t ms)
{
    (void)arg;
    ss.warte += ms;
}

static bool ss_gesendet(unsigned i, const uint8_t *soll, size_t n)
{
    return i < ss.n && ss.log_n[i] == n && memcmp(ss.log[i], soll, n) == 0;
}

static void teste_seesaw(void)
{
    kb_seesaw_t s = { NULL, ss_schreibe, ss_lies, ss_warte };
    memset(&ss, 0, sizeof(ss));
    PRUEFE(kb_seesaw_beginne(&s) == KB_SEESAW_STUMM); // keine Platine

    memset(&ss, 0, sizeof(ss));
    ss.da = true;
    ss.id = 0x55; // ein SAMD09, kein ATtiny
    PRUEFE(kb_seesaw_beginne(&s) == KB_SEESAW_FREMD);

    memset(&ss, 0, sizeof(ss));
    ss.da = true;
    ss.id = KB_SEESAW_ID_TINY817;
    ss.pegel = 0xFFFFFFFFu;
    PRUEFE(kb_seesaw_beginne(&s) == KB_SEESAW_OK);
    PRUEFE(ss.warte >= 10);
    // Zurücksetzen, dann Tasten 18, 19, 20, 2 als Eingang mit Pull-up, dann alle vier Lichter aus.
    const uint32_t m = (1ul << 18) | (1ul << 19) | (1ul << 20) | (1ul << 2);
    const uint8_t reset[] = { 0x00, 0x7F, 0xFF };
    const uint8_t dirclr[] = { 0x01, 0x03, (uint8_t)(m >> 24), (uint8_t)(m >> 16), (uint8_t)(m >> 8), (uint8_t)m };
    const uint8_t pull[] = { 0x01, 0x0B, (uint8_t)(m >> 24), (uint8_t)(m >> 16), (uint8_t)(m >> 8), (uint8_t)m };
    const uint8_t hoch[] = { 0x01, 0x05, (uint8_t)(m >> 24), (uint8_t)(m >> 16), (uint8_t)(m >> 8), (uint8_t)m };
    PRUEFE(ss_gesendet(0, reset, sizeof(reset)));
    PRUEFE(ss_gesendet(1, dirclr, sizeof(dirclr)));
    PRUEFE(ss_gesendet(2, pull, sizeof(pull)));
    PRUEFE(ss_gesendet(3, hoch, sizeof(hoch)));
    const uint8_t pins[4] = { 12, 13, 0, 1 };
    for (unsigned i = 0; i < 4; i++) {
        const uint8_t aus[] = { 0x08, 0x01, pins[i], 0, 0 };
        PRUEFE(ss_gesendet(4 + i, aus, sizeof(aus)));
    }
    PRUEFE(ss.n == 8);

    // Tasten lesen: gedrückt heißt Pegel 0.
    uint8_t t = 0xEE;
    PRUEFE(kb_seesaw_lies_tasten(&s, &t) && t == 0);
    ss.pegel = 0xFFFFFFFFu & ~(1ul << 18) & ~(1ul << 2);
    PRUEFE(kb_seesaw_lies_tasten(&s, &t) && t == 0x09); // SWITCH1 und SWITCH4
    ss.pegel = 0xFFFFFFFFu & ~(1ul << 19) & ~(1ul << 20) & ~(1ul << 5); // Pin 5 gehört zu keiner Taste
    PRUEFE(kb_seesaw_lies_tasten(&s, &t) && t == 0x06);
    ss.pegel = 0;
    PRUEFE(kb_seesaw_lies_tasten(&s, &t) && t == 0x0F);
    ss.da = false;
    PRUEFE(!kb_seesaw_lies_tasten(&s, &t) && t == 0);
    ss.da = true;

    // Licht: PWM-Register mit 16 Bit, höchstes Byte zuerst.
    ss.n = 0;
    PRUEFE(kb_seesaw_licht(&s, 2, 255));
    const uint8_t hell[] = { 0x08, 0x01, 0, 0xFF, 0xFF };
    PRUEFE(ss_gesendet(0, hell, sizeof(hell)));
    PRUEFE(!kb_seesaw_licht(&s, 4, 255)); // gibt es nicht
    // Die Platine nutzt nur das obere Byte: Jede Helligkeit über 0 kommt dort mit mindestens 1 an, 0 ist aus.
    for (unsigned h = 0; h < 40; h++) {
        ss.n = 0;
        PRUEFE(kb_seesaw_licht(&s, 0, (uint8_t)h) && ss.n == 1 && ss.log_n[0] == 5 && (ss.log[0][3] != 0) == (h != 0));
    }
    PRUEFE(kb_seesaw_pwm(0) == 0 && kb_seesaw_pwm(255) == 65535);
    for (unsigned h = 1; h < 256; h++) {
        PRUEFE(kb_seesaw_pwm((uint8_t)h) > kb_seesaw_pwm((uint8_t)(h - 1))); // nie dunkler bei mehr
    }
}

// ---------------------------------------------------------------------------------------------------------------
// Tasten, Lautstärke, Licht, Pieps
// ---------------------------------------------------------------------------------------------------------------

/** Hält „roh“ für ms Millisekunden, abgefragt alle 20 ms ab Zeit *t. */
static void halte(kb_bed_tasten_t *t, uint32_t *zeit, uint8_t roh, uint32_t ms)
{
    for (uint32_t i = 0; i < ms; i += KB_BED_ABFRAGE_MS) {
        kb_bed_tasten_abfrage(t, roh, *zeit);
        *zeit += KB_BED_ABFRAGE_MS;
    }
}

static unsigned zaehle(kb_bed_tasten_t *t, kb_bed_art_t art, uint8_t taste, unsigned *andere)
{
    unsigned n = 0;
    *andere = 0;
    for (kb_bed_ereignis_t e = kb_bed_tasten_ereignis(t); e.art != KB_BED_NICHTS; e = kb_bed_tasten_ereignis(t)) {
        if (e.art == art && (art != KB_BED_WAHL || e.taste == taste)) {
            n++;
        } else {
            (*andere)++;
        }
    }
    return n;
}

static void teste_tasten(void)
{
    kb_bed_tasten_t t;
    uint32_t z = 0xFFFFFF00u; // die Uhr läuft mitten im Test über
    unsigned andere;
    const uint8_t E = 1u << KB_BED_ERZAEHL, SW = 1u << KB_BED_SCHWERT, SCH = 1u << KB_BED_SCHILD, L = 1u << KB_BED_LATERNE;

    kb_bed_tasten_init(&t, 1000);
    halte(&t, &z, 0, 100);
    halte(&t, &z, SW, 20); // eine einzelne Abfrage: Prellen, zählt nicht
    halte(&t, &z, 0, 100);
    PRUEFE(zaehle(&t, KB_BED_WAHL, 0, &andere) == 0 && andere == 0);

    halte(&t, &z, SW, 200); // gedrückt und gehalten: genau ein Ereignis, beim Drücken
    PRUEFE(zaehle(&t, KB_BED_WAHL, KB_ABT_SCHWERT, &andere) == 1 && andere == 0);
    halte(&t, &z, 0, 100);
    PRUEFE(zaehle(&t, KB_BED_WAHL, 0, &andere) == 0 && andere == 0);
    halte(&t, &z, SCH, 60);
    halte(&t, &z, SCH | L, 60); // Laterne dazu, Schild bleibt
    PRUEFE(zaehle(&t, KB_BED_WAHL, KB_ABT_SCHILD, &andere) == 1 && andere == 1);
    halte(&t, &z, 0, 100);

    // Erzähltaste kurz und lang; „lang“ zeigt sich schon, bevor man loslässt.
    halte(&t, &z, E, 300);
    PRUEFE(!kb_bed_tasten_lang_erreicht(&t, z));
    halte(&t, &z, 0, 60);
    PRUEFE(zaehle(&t, KB_BED_KURZ, 0, &andere) == 1 && andere == 0);
    halte(&t, &z, E, 1100);
    PRUEFE(kb_bed_tasten_lang_erreicht(&t, z));
    PRUEFE(zaehle(&t, KB_BED_LANG, 0, &andere) == 0 && andere == 0); // erst beim Loslassen
    halte(&t, &z, 0, 60);
    PRUEFE(zaehle(&t, KB_BED_LANG, 0, &andere) == 1 && andere == 0);
    PRUEFE(!kb_bed_tasten_lang_erreicht(&t, z));

    // Lautstärke: Erzähltaste halten, Laterne zweimal, Schwert einmal, Schild einmal (das nächste Buch, seit Format 7).
    // Danach zählt das Loslassen nicht, auch nach langer Zeit nicht.
    halte(&t, &z, E, 100);
    halte(&t, &z, E | L, 100);
    halte(&t, &z, E, 100);
    halte(&t, &z, E | L, 100);
    halte(&t, &z, E, 100);
    halte(&t, &z, E | SW, 100);
    halte(&t, &z, E, 100);
    halte(&t, &z, E | SCH, 100);
    halte(&t, &z, E, 1500);
    PRUEFE(!kb_bed_tasten_lang_erreicht(&t, z));
    halte(&t, &z, 0, 100);
    kb_bed_ereignis_t e1 = kb_bed_tasten_ereignis(&t), e2 = kb_bed_tasten_ereignis(&t), e3 = kb_bed_tasten_ereignis(&t),
                      e4 = kb_bed_tasten_ereignis(&t), e5 = kb_bed_tasten_ereignis(&t);
    PRUEFE(e1.art == KB_BED_LAUTER && e2.art == KB_BED_LAUTER && e3.art == KB_BED_LEISER && e4.art == KB_BED_BUCH &&
           e5.art == KB_BED_NICHTS);

    // Erzähltaste und Laterne in derselben Abfrage: Lautstärke, keine Wahl.
    halte(&t, &z, E | L, 100);
    halte(&t, &z, 0, 100);
    e1 = kb_bed_tasten_ereignis(&t);
    e2 = kb_bed_tasten_ereignis(&t);
    PRUEFE(e1.art == KB_BED_LAUTER && e2.art == KB_BED_NICHTS);

    // Wahltaste gehalten, dann Erzähltaste kurz: Die Wahl zählte schon, das Kurze zählt auch.
    halte(&t, &z, L, 100);
    halte(&t, &z, L | E, 100);
    halte(&t, &z, L, 100);
    halte(&t, &z, 0, 100);
    e1 = kb_bed_tasten_ereignis(&t);
    e2 = kb_bed_tasten_ereignis(&t);
    PRUEFE(e1.art == KB_BED_WAHL && e1.taste == KB_ABT_LATERNE && e2.art == KB_BED_KURZ);

    // Hand auf den Tasten (seit 17.12.2026): drei oder mehr zugleich zählen nicht, auch nicht das Loslassen der
    // Erzähltaste, bis alle oben sind. Danach zählt wieder jeder Druck.
    halte(&t, &z, E | SW | SCH | L, 200);
    halte(&t, &z, 0, 100);
    PRUEFE(zaehle(&t, KB_BED_WAHL, 0, &andere) == 0 && andere == 0);
    halte(&t, &z, SW, 20); // die erste Taste der Hand ist noch nicht entprellt, da kommen die anderen
    halte(&t, &z, SW | SCH | L | E, 300);
    halte(&t, &z, E, 200); // Hand weg, die Erzähltaste bleibt: Die Sperre hält, bis alle oben sind
    halte(&t, &z, 0, 100);
    PRUEFE(zaehle(&t, KB_BED_WAHL, 0, &andere) == 0 && andere == 0);
    halte(&t, &z, SW, 100);
    halte(&t, &z, 0, 100);
    PRUEFE(zaehle(&t, KB_BED_WAHL, KB_ABT_SCHWERT, &andere) == 1 && andere == 0);
    // Erzähltaste gehalten, dann zwei Wahltasten zugleich: eine Hand. Kein Buch, keine Lautstärke, kein Kurz.
    halte(&t, &z, E, 300);
    halte(&t, &z, E | SW | SCH, 200);
    halte(&t, &z, E, 300);
    halte(&t, &z, 0, 100);
    PRUEFE(zaehle(&t, KB_BED_WAHL, 0, &andere) == 0 && andere == 0);
    halte(&t, &z, E, 100);
    halte(&t, &z, 0, 100);
    PRUEFE(zaehle(&t, KB_BED_KURZ, 0, &andere) == 1 && andere == 0);
    // Zwei Tasten zugleich sind keine Hand: Beide zählen wie bisher.
    halte(&t, &z, SW | L, 100);
    halte(&t, &z, 0, 100);
    kb_bed_ereignis_t h1 = kb_bed_tasten_ereignis(&t), h2 = kb_bed_tasten_ereignis(&t), h3 = kb_bed_tasten_ereignis(&t);
    PRUEFE(h1.art == KB_BED_WAHL && h1.taste == KB_ABT_SCHWERT && h2.art == KB_BED_WAHL && h2.taste == KB_ABT_LATERNE &&
           h3.art == KB_BED_NICHTS);
    // Erzähltaste gehalten, Schwert los und in der nächsten Abfrage Laterne: keine Hand, leiser und lauter zählen beide.
    // Die gerade losgelassene Taste gilt noch als unten (Entprellen), sie zählt für die Hand nicht mit.
    halte(&t, &z, E, 100);
    halte(&t, &z, E | SW, 100);
    halte(&t, &z, E | L, 100);
    halte(&t, &z, E, 100);
    halte(&t, &z, 0, 100);
    h1 = kb_bed_tasten_ereignis(&t);
    h2 = kb_bed_tasten_ereignis(&t);
    h3 = kb_bed_tasten_ereignis(&t);
    PRUEFE(h1.art == KB_BED_LEISER && h2.art == KB_BED_LAUTER && h3.art == KB_BED_NICHTS);
    // Und danach eine Wahltaste gleich nach dem Loslassen der Lautstärke: zählt.
    halte(&t, &z, E | SW, 100);
    halte(&t, &z, SW | L, 20);
    halte(&t, &z, L, 100);
    halte(&t, &z, 0, 100);
    h1 = kb_bed_tasten_ereignis(&t);
    h2 = kb_bed_tasten_ereignis(&t);
    h3 = kb_bed_tasten_ereignis(&t);
    PRUEFE(h1.art == KB_BED_LEISER && h2.art == KB_BED_WAHL && h2.taste == KB_ABT_LATERNE && h3.art == KB_BED_NICHTS);

    // Die Schlange läuft nicht über: höchstens acht Ereignisse, keins geht kaputt.
    for (unsigned i = 0; i < 20; i++) {
        halte(&t, &z, SW, 40);
        halte(&t, &z, 0, 40);
    }
    PRUEFE(zaehle(&t, KB_BED_WAHL, KB_ABT_SCHWERT, &andere) == KB_BED_SCHLANGE && andere == 0);
}

static void teste_laut(void)
{
    kb_bed_laut_t l = { 5, 1, 8 };
    for (int i = 0; i < 10; i++) {
        kb_bed_laut_aendern(&l, true);
    }
    PRUEFE(l.stufe == 8);
    PRUEFE(!kb_bed_laut_aendern(&l, true));
    for (int i = 0; i < 10; i++) {
        kb_bed_laut_aendern(&l, false);
    }
    PRUEFE(l.stufe == 1); // nie stumm
    PRUEFE(!kb_bed_laut_aendern(&l, false));
    PRUEFE(kb_bed_laut_aendern(&l, true) && l.stufe == 2);
    kb_bed_laut_t falsch = { 14, 12, 30 }; // Unsinn wird auf Stufe 10 begrenzt
    kb_bed_laut_aendern(&falsch, true);
    PRUEFE(falsch.stufe == 10);
}

static void teste_licht(void)
{
    uint8_t h[4];
    kb_licht_t z = { KB_LICHT_AUS, 0, -1, false, 0xFF, 0 };
    kb_licht_berechne(&z, 1234, h);
    PRUEFE(h[0] == 0 && h[1] == 0 && h[2] == 0 && h[3] == 0);

    z.art = KB_LICHT_BEREIT;
    unsigned tiefst = 255, hoechst = 0;
    for (uint32_t t = 0; t < 3000; t += 10) {
        kb_licht_berechne(&z, t, h);
        PRUEFE(h[1] == 0 && h[2] == 0 && h[3] == 0);
        tiefst = h[0] < tiefst ? h[0] : tiefst;
        hoechst = h[0] > hoechst ? h[0] : hoechst;
    }
    PRUEFE(tiefst == 20 && hoechst >= 250); // atmet, geht aber nie ganz aus
    // Pause atmet genauso: drück mich, dann geht es weiter.
    for (uint32_t t = 0; t < 3000; t += 10) {
        uint8_t p[4];
        z.art = KB_LICHT_BEREIT;
        kb_licht_berechne(&z, t, h);
        z.art = KB_LICHT_PAUSE;
        kb_licht_berechne(&z, t, p);
        PRUEFE(memcmp(h, p, 4) == 0);
    }
    z.art = KB_LICHT_BEREIT;

    z.art = KB_LICHT_PROBE;
    kb_licht_berechne(&z, 100, h);
    PRUEFE(h[3] == 255);
    kb_licht_berechne(&z, 600, h);
    PRUEFE(h[3] == 0);

    z.art = KB_LICHT_WAHL;
    z.maske = 0x05; // Schwert und Laterne
    kb_licht_berechne(&z, 100, h);
    PRUEFE(h[0] == 60 && h[1] == 255 && h[2] == 0 && h[3] == 255);
    z.vorgemerkt = KB_ABT_LATERNE;
    kb_licht_berechne(&z, 100, h);
    PRUEFE(h[3] == 255);
    kb_licht_berechne(&z, 400, h);
    PRUEFE(h[3] == 50 && h[1] == 255); // die vorgemerkte pulst, die andere leuchtet ruhig
    z.lang = true;
    kb_licht_berechne(&z, 400, h);
    PRUEFE(h[0] == 255);
    z.lang = false;

    z.art = KB_LICHT_TAKT;
    kb_licht_berechne(&z, 0, h);
    PRUEFE(h[0] == 0 && h[1] == 255 && h[2] == 255 && h[3] == 255);

    z.art = KB_LICHT_ERZAEHLT;
    z.blitz = KB_BED_LATERNE;
    z.blitz_bis = 0x10u;
    kb_licht_berechne(&z, 0xFFFFFFF0u, h); // vor dem Überlauf: blitzt
    PRUEFE(h[3] == 255 && h[1] == 0 && h[2] == 0);
    kb_licht_berechne(&z, 0x20u, h); // danach: aus
    PRUEFE(h[3] == 0);

    // Kerzenlicht beim Erzählen (22.12.2026): nur die Erzähltaste, immer an, immer schwächer als an einer Wahl (60).
    // Sanft: höchstens alle 100 ms eine neue Helligkeit und nie ein Sprung um mehr als 2.
    z.blitz = 0xFF;
    unsigned kleinst = 255, groesst = 0, wechsel = 0;
    int vorher = -1;
    for (uint32_t t = 0; t < 120000; t += 20) {
        kb_licht_berechne(&z, t, h);
        PRUEFE(h[1] == 0 && h[2] == 0 && h[3] == 0);
        kleinst = h[0] < kleinst ? h[0] : kleinst;
        groesst = h[0] > groesst ? h[0] : groesst;
        if (vorher >= 0 && h[0] != vorher) {
            wechsel++;
            PRUEFE(t % 100u == 0 && abs((int)h[0] - vorher) <= 2);
        }
        vorher = h[0];
    }
    PRUEFE(kleinst == KB_LICHT_KERZE_MIN && groesst == KB_LICHT_KERZE_MAX && KB_LICHT_KERZE_MAX < 40);
    PRUEFE(wechsel > 300); // sie lebt: im Mittel mehr als zwei kleine Schritte je Sekunde
    z.lang = true;
    kb_licht_berechne(&z, 0, h);
    PRUEFE(h[0] == 255);

    // Nach dem Abendlied brennt sie herunter: am Anfang heller als beim Erzählen, dann von Viertel zu Viertel schwächer,
    // am Ende aus.
    unsigned viertel[4] = { 0 };
    for (uint32_t t = 0; t < KB_BED_HERUNTER_MS; t += 20) {
        unsigned hell = kb_licht_brennt_herunter(77777u + t, t);
        unsigned v = t / (KB_BED_HERUNTER_MS / 4u);
        viertel[v] = hell > viertel[v] ? hell : viertel[v];
    }
    PRUEFE(viertel[0] > KB_LICHT_KERZE_MAX && viertel[0] <= 16u + KB_LICHT_KERZE_MAX);
    PRUEFE(viertel[0] > viertel[1] && viertel[1] > viertel[2] && viertel[2] > viertel[3] && viertel[3] <= 11);
    PRUEFE(kb_licht_brennt_herunter(5, KB_BED_HERUNTER_MS) == 0 && kb_licht_brennt_herunter(5, 0xFFFFFFFFu) == 0);
}

static void teste_pieps(void)
{
    static int16_t w[KB_BED_PIEPS_WERTE + 10], ganz[KB_BED_PIEPS_WERTE];
    unsigned schwingungen = 0;
    for (uint8_t stufe = 0; stufe < KB_TON_LAUT_STUFEN; stufe++) {
        size_t n = kb_bed_pieps(w, 100, 0, stufe) + kb_bed_pieps(w + 100, sizeof(w) / sizeof(w[0]) - 100, 100, stufe);
        PRUEFE(n == KB_BED_PIEPS_WERTE);
        PRUEFE(kb_bed_pieps(ganz, KB_BED_PIEPS_WERTE, 0, stufe) == n && memcmp(ganz, w, sizeof(ganz)) == 0);
        PRUEFE(kb_bed_pieps(w, 10, KB_BED_PIEPS_WERTE, stufe) == 0);
        int hoechst = 0, hinten = 0;
        unsigned null = 0;
        for (size_t i = 0; i < n; i++) {
            int b = abs(ganz[i]);
            hoechst = b > hoechst ? b : hoechst;
            hinten = i >= n - 480 && b > hinten ? b : hinten;
            null += i > 0 && ganz[i - 1] < 0 && ganz[i] >= 0;
            if (i < 96) {
                PRUEFE(b <= (int)(8200 * i / 96)); // weich eingeblendet
            }
        }
        PRUEFE(hoechst >= 6000 && hoechst <= 8200); // so laut wie der alte Pieps (8000), nie lauter als 1/4 von voll
        PRUEFE(ganz[0] == 0 && abs(ganz[n - 1]) <= 1 && hinten <= 160); // die letzten 20 ms sind fast still: kein Knacks
        PRUEFE(null > schwingungen + 3); // lauter klingt höher, jede Stufe hat ihren eigenen Ton
        schwingungen = null;
    }
    PRUEFE(kb_bed_pieps(w, 100, 0, 200) == 100); // Unsinn: der höchste Ton
}

// ---------------------------------------------------------------------------------------------------------------
// Gerät-Ersatz mit simulierter Uhr und ein Spieler, der Tasten drückt
// ---------------------------------------------------------------------------------------------------------------

#define STUECK_WERTE 4800 /**< 0,2 s je Tondatei */
#define MARKE        30000

enum { SPIELER_KEINER, SPIELER_WARTE, SPIELER_FRUEH, SPIELER_TAKT, SPIELER_LAUT, SPIELER_SKRIPT };

static struct {
    uint64_t us;
    uint64_t letzter_ton_us;
    uint8_t hell[4];
    unsigned licht_n;
    unsigned ton_ende_n;
    long ton_werte;
    int16_t letzter_wert;
    int16_t groesster;
    // Spur: je begonnenem Stück eine Kennung (+ Tonstück, − Klang), dazu, wie viele Werte davon kamen.
    int spur[4096];
    long werte_je[4096];
    unsigned n_spur;
    bool fehlerhaft_ton; // der Verstärker meldet einen Fehler
    // Spieler
    int art;
    const char *eingaben;
    size_t eingabe_i;
    uint8_t druck;
    uint64_t druck_bis_us;
    uint64_t ruhe_bis_us;
    bool gehandelt;          // an dieser Wahl schon etwas getan (bis wieder Ton kommt)
    bool frueh_getan;
    unsigned frueh_bei;      // bei diesem Stück der Spur war das
    unsigned takt_zaehler;
    unsigned takt_ziel;
    bool takt_licht_falsch;
    unsigned luecken_n;
    uint64_t erste_luecke_us; // wann das Gerät zum ersten Mal still wartete
    uint64_t zweite_luecke_us; // wann es zum zweiten Mal still wartete (nach der ersten Nachfrage)
    uint64_t luecke_min_us, luecke_max_us;
    unsigned luecken_kurz; // Lücken unter 2,5 s: die kürzere Wartezeit nach der Nachfrage
    // Skript: feste Drücke über die Zeit
    struct { uint32_t von, bis; uint8_t maske; } skript[16];
    unsigned skript_n;
    // Licht je Taste: die größte Helligkeit und wann es zuletzt ausging (Millisekunden der simulierten Uhr)
    uint8_t hell_max[4];
    uint32_t aus_ms[4];
    // Wann alle vier Lichter ausgingen und wann danach wieder eins anging (für „Licht aus, wenn niemand spielt“)
    uint32_t alle_aus[8], wieder_an[8];
    unsigned n_alle_aus, n_wieder_an;
    uint32_t zuletzt_an_ms; // zuletzt leuchtete mindestens eine Taste
    // Fenster: hellster und dunkelster Wert je Taste zwischen zwei Zeiten, während Ton spielt
    struct { uint32_t von, bis; uint8_t max[4], min[4]; unsigned n; } fenster[2];
} fx;

static uint32_t fx_jetzt(void *arg)
{
    (void)arg;
    return (uint32_t)(fx.us / 1000u);
}

static bool wahl_licht(void)
{
    return fx.hell[1] != 0 || fx.hell[2] != 0 || fx.hell[3] != 0;
}

static bool takt_licht(void)
{
    return fx.hell[0] == 0 && fx.hell[1] == 255 && fx.hell[2] == 255 && fx.hell[3] == 255;
}

static void druecke(uint8_t maske, uint32_t ms)
{
    fx.druck = maske;
    fx.druck_bis_us = fx.us + (uint64_t)ms * 1000u;
    fx.ruhe_bis_us = fx.druck_bis_us + 150000u;
}

static uint8_t fx_tasten(void *arg)
{
    (void)arg;
    if (fx.druck != 0 && fx.us >= fx.druck_bis_us) {
        fx.druck = 0;
    }
    if (fx.art == SPIELER_SKRIPT) {
        uint8_t m = 0;
        uint32_t t = fx_jetzt(NULL);
        for (unsigned i = 0; i < fx.skript_n; i++) {
            if (t >= fx.skript[i].von && t < fx.skript[i].bis) {
                m |= fx.skript[i].maske;
            }
        }
        return m;
    }
    if (fx.druck != 0 || fx.us < fx.ruhe_bis_us) {
        return fx.druck;
    }
    bool still = fx.us - fx.letzter_ton_us >= 60000u; // seit 60 ms kein Ton: Das Gerät wartet
    if ((fx.art == SPIELER_WARTE || fx.art == SPIELER_FRUEH) && wahl_licht() && still && !fx.gehandelt) {
        fx.gehandelt = true;
        char c = fx.eingaben[fx.eingabe_i] != '\0' ? fx.eingaben[fx.eingabe_i++] : '0';
        if (c >= '1' && c <= '3') {
            druecke((uint8_t)(1u << (c - '0')), 120);
        } else if (c == '4') {
            druecke(1u << KB_BED_ERZAEHL, 120);
        } else if (c == '5') {
            druecke(1u << KB_BED_ERZAEHL, 1300);
        }
        return fx.druck;
    }
    return 0;
}

static void fx_licht(void *arg, const uint8_t hell[4])
{
    (void)arg;
    bool vorher_aus = fx.licht_n > 0 && fx.hell[0] == 0 && fx.hell[1] == 0 && fx.hell[2] == 0 && fx.hell[3] == 0;
    bool jetzt_aus = hell[0] == 0 && hell[1] == 0 && hell[2] == 0 && hell[3] == 0;
    if (!vorher_aus && jetzt_aus && fx.n_alle_aus < 8) {
        fx.alle_aus[fx.n_alle_aus++] = fx_jetzt(NULL);
    } else if (vorher_aus && !jetzt_aus && fx.n_wieder_an < 8) {
        fx.wieder_an[fx.n_wieder_an++] = fx_jetzt(NULL);
    }
    if (!jetzt_aus) {
        fx.zuletzt_an_ms = fx_jetzt(NULL);
    }
    for (unsigned i = 0; i < 4; i++) {
        fx.hell_max[i] = hell[i] > fx.hell_max[i] ? hell[i] : fx.hell_max[i];
        if (fx.hell[i] != 0 && hell[i] == 0) {
            fx.aus_ms[i] = fx_jetzt(NULL);
        }
    }
    memcpy(fx.hell, hell, 4);
    fx.licht_n++;
}

static void fx_schlafe(void *arg, uint32_t ms)
{
    (void)arg;
    fx.us += (uint64_t)ms * 1000u;
}

static void fx_ton_ende(void *arg)
{
    (void)arg;
    fx.ton_ende_n++;
}

static bool fx_ton(void *arg, const int16_t *w, size_t n)
{
    (void)arg;
    if (fx.fehlerhaft_ton) {
        return false;
    }
    for (unsigned f = 0; f < 2; f++) {
        if (fx_jetzt(NULL) >= fx.fenster[f].von && fx_jetzt(NULL) < fx.fenster[f].bis) {
            for (unsigned i = 0; i < 4; i++) {
                uint8_t h = fx.hell[i];
                fx.fenster[f].max[i] = h > fx.fenster[f].max[i] ? h : fx.fenster[f].max[i];
                fx.fenster[f].min[i] = fx.fenster[f].n == 0 || h < fx.fenster[f].min[i] ? h : fx.fenster[f].min[i];
            }
            fx.fenster[f].n++;
        }
    }
    uint64_t luecke = fx.us - fx.letzter_ton_us;
    if (fx.letzter_ton_us != 0 && luecke >= 1000000u) {
        if (fx.luecken_n++ == 0) {
            fx.erste_luecke_us = fx.letzter_ton_us;
        } else if (fx.luecken_n == 2) {
            fx.zweite_luecke_us = fx.letzter_ton_us;
        }
        fx.luecke_min_us = fx.luecken_n == 1 || luecke < fx.luecke_min_us ? luecke : fx.luecke_min_us;
        fx.luecke_max_us = luecke > fx.luecke_max_us ? luecke : fx.luecke_max_us;
        fx.luecken_kurz += luecke < 2500000u;
    }
    if (n > 1 && w[0] == MARKE && fx.n_spur < 4096) {
        // Ein neues Stück beginnt. Der Spieler im Takt drückt am Anfang des gewünschten Stücks.
        fx.spur[fx.n_spur] = w[1];
        fx.werte_je[fx.n_spur] = 0;
        fx.n_spur++;
        fx.gehandelt = false;
        if (fx.art == SPIELER_TAKT && takt_licht()) {
            if (fx.takt_zaehler++ == fx.takt_ziel) {
                druecke(1u << KB_BED_SCHILD, 120);
            }
        }
        if (fx.art == SPIELER_FRUEH && wahl_licht() && !fx.frueh_getan && fx.druck == 0) {
            // Gleich beim ersten Stück einer Wahl (Frage oder „wer entscheidet“) drücken, nicht erst beim Warten.
            fx.frueh_getan = true;
            fx.frueh_bei = fx.n_spur - 1;
            fx.gehandelt = true;
            char c = fx.eingaben[fx.eingabe_i] != '\0' ? fx.eingaben[fx.eingabe_i++] : '0';
            if (c >= '1' && c <= '3') {
                druecke((uint8_t)(1u << (c - '0')), 120);
            }
        }
    }
    if (fx.art == SPIELER_TAKT && fx.n_spur > 0 && takt_licht() == false && fx.hell[0] == 0 && wahl_licht()) {
        fx.takt_licht_falsch = true;
    }
    if (fx.n_spur > 0) {
        fx.werte_je[fx.n_spur - 1] += (long)n;
    }
    for (size_t i = 0; i < n; i++) {
        int16_t b = w[i] < 0 ? (int16_t)-w[i] : w[i];
        fx.groesster = b > fx.groesster ? b : fx.groesster;
    }
    fx.letzter_wert = w[n - 1];
    fx.ton_werte += (long)n;
    fx.us += (uint64_t)n * 1000000u / KB_ABT_TON_RATE;
    fx.letzter_ton_us = fx.us;
    return true;
}

static const kb_bed_geraet_t GERAET = { NULL, fx_ton, fx_ton_ende, fx_jetzt, fx_tasten, fx_licht, fx_schlafe, NULL };

static void fx_neu(int art, const char *eingaben)
{
    memset(&fx, 0, sizeof(fx));
    fx.us = 5000000u;
    fx.art = art;
    fx.eingaben = eingaben != NULL ? eingaben : "";
}

// --- Tondateien für eine Karte ---

static void w16(uint8_t *d, size_t o, uint32_t v)
{
    d[o] = (uint8_t)v;
    d[o + 1] = (uint8_t)(v >> 8);
}

static void w32(uint8_t *d, size_t o, uint32_t v)
{
    w16(d, o, v);
    w16(d, o + 2, v >> 16);
}

static void ordner(const char *name)
{
    if (mkdir(name, 0755) != 0 && errno != EEXIST) {
        fprintf(stderr, "Ordner %s lässt sich nicht anlegen\n", name);
        exit(1);
    }
}

/** Eine kurze Tondatei: erster Wert MARKE, dann die Kennung. */
static void schreibe_ton(const char *name, int kennung)
{
    static uint8_t datei[44 + 2 * STUECK_WERTE];
    memcpy(datei, "RIFF", 4);
    w32(datei, 4, 36 + 2 * STUECK_WERTE);
    memcpy(datei + 8, "WAVEfmt ", 8);
    w32(datei, 16, 16);
    w16(datei, 20, 1);
    w16(datei, 22, 1);
    w32(datei, 24, KB_ABT_TON_RATE);
    w32(datei, 28, KB_ABT_TON_RATE * 2);
    w16(datei, 32, 2);
    w16(datei, 34, 16);
    memcpy(datei + 36, "data", 4);
    w32(datei, 40, 2 * STUECK_WERTE);
    w16(datei, 44, MARKE);
    for (unsigned i = 1; i < STUECK_WERTE; i++) {
        w16(datei, 44 + 2 * i, (uint16_t)(int16_t)kennung);
    }
    FILE *f = fopen(name, "wb");
    if (f == NULL || fwrite(datei, 1, sizeof(datei), f) != sizeof(datei)) {
        fprintf(stderr, "%s lässt sich nicht schreiben\n", name);
        exit(1);
    }
    fclose(f);
}

/** Je Stück eine Datei; Kennung: + Nummer + 1 für Tonstücke, − Nummer − 1 für Klänge. */
static void schreibe_toene(const char *wurzel, const kb_abt_karte_t *k)
{
    char name[600];
    snprintf(name, sizeof(name), "%s/KUNIBERT/T", wurzel);
    ordner(name);
    snprintf(name, sizeof(name), "%s/KUNIBERT/K", wurzel);
    ordner(name);
    snprintf(name, sizeof(name), "%s/KUNIBERT/" KB_KARTE_STAND_ORDNER, wurzel); // wie auf jeder Karte von karte.mjs
    ordner(name);
    for (int klang = 0; klang < 2; klang++) {
        unsigned anzahl = klang ? k->n_klaenge : k->n_stuecke;
        for (unsigned nr = 0; nr < anzahl; nr++) {
            // Karte Format 10: je KB_KARTE_TON_JE_ORDNER Dateien ein Unterordner
            snprintf(name, sizeof(name), "%s/KUNIBERT/%s/%03u", wurzel, klang ? "K" : "T", nr / KB_KARTE_TON_JE_ORDNER);
            ordner(name);
            snprintf(name, sizeof(name), "%s/KUNIBERT/%s/%03u/%05u.WAV", wurzel, klang ? "K" : "T", nr / KB_KARTE_TON_JE_ORDNER, nr);
            schreibe_ton(name, klang ? -(int)(nr + 1) : (int)(nr + 1));
        }
    }
}

/** Kennung eines Tastenklangs in der Spur: 20000 + 2 · Taste, +1 nach dem zweiten Druck. */
#define TASTEN_MARKE 20000
static const char *const TASTEN_NAME[KB_ABT_TASTEN] = { "SCHWERT", "SCHILD", "LATERNE" };

/** Schreibt die sechs Tastenklänge auf die Karte (mit da = false: löscht sie). */
static void tasten_toene(const char *wurzel, bool da)
{
    char name[600];
    snprintf(name, sizeof(name), "%s/KUNIBERT/" KB_KARTE_TASTEN_ORDNER, wurzel);
    ordner(name);
    for (unsigned i = 0; i < 2u * KB_ABT_TASTEN; i++) {
        snprintf(name, sizeof(name), "%s/KUNIBERT/" KB_KARTE_TASTEN_ORDNER "/%s%u.WAV", wurzel, TASTEN_NAME[i / 2], i % 2 + 1);
        if (da) {
            schreibe_ton(name, TASTEN_MARKE + (int)i);
        } else {
            remove(name);
        }
    }
}

// --- Was die Logik allein täte (wie abenteuer_spur.c) ---

static int ref_spur[4096];
static unsigned ref_n;

/** Eingaben wie bei abenteuer_spur.c; takt_ziel: beim wievielten Stück eines Takts gedrückt wird (sonst nie). */
static void referenz_modus(const kb_abt_karte_t *k, uint16_t folge, const kb_abt_wissen_t *vorher, const char *eingaben,
                           int takt_ziel, kb_abt_lauf_t *l, bool gute_nacht)
{
    ref_n = 0;
    kb_abt_beginne(l, k, folge, vorher, 1, gute_nacht);
    unsigned takt_i = 0;
    for (unsigned schritt = 0; schritt < 5000; schritt++) {
        kb_abt_schritt_t s = kb_abt_naechstes(l);
        if (s.art == KB_ABT_TON || s.art == KB_ABT_KLANG) {
            if (ref_n < 4096) {
                ref_spur[ref_n++] = s.art == KB_ABT_KLANG ? -(int)(s.nummer + 1) : (int)(s.nummer + 1);
            }
            if (s.takt != 0 && (int)(takt_i++) == takt_ziel) {
                kb_abt_taste(l, KB_ABT_SCHILD);
            }
        } else if (s.art == KB_ABT_WARTE) {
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
        } else {
            return;
        }
    }
}

static void referenz(const kb_abt_karte_t *k, uint16_t folge, const kb_abt_wissen_t *vorher, const char *eingaben,
                     int takt_ziel, kb_abt_lauf_t *l)
{
    referenz_modus(k, folge, vorher, eingaben, takt_ziel, l, false);
}

static bool gleicher_weg(const kb_abt_lauf_t *a, const kb_abt_lauf_t *b)
{
    unsigned n = a->n_entscheidungen < KB_ABT_MAX_WEG ? a->n_entscheidungen : KB_ABT_MAX_WEG;
    return a->n_entscheidungen == b->n_entscheidungen && memcmp(a->weg, b->weg, n) == 0
           && memcmp(&a->heute, &b->heute, sizeof(a->heute)) == 0 && a->knoten == b->knoten;
}

static bool gleiche_spur(void)
{
    if (fx.n_spur != ref_n) {
        return false;
    }
    return memcmp(fx.spur, ref_spur, ref_n * sizeof(ref_spur[0])) == 0;
}

static unsigned unterbrochene(void)
{
    unsigned n = 0;
    for (unsigned i = 0; i < fx.n_spur; i++) {
        n += fx.werte_je[i] < STUECK_WERTE;
    }
    return n;
}

static kb_bed_t bed;
static kb_abt_lauf_t lauf, ref;

static void spiele_modus(const char *wurzel, const kb_abt_karte_t *k, uint16_t folge, const kb_abt_wissen_t *vorher,
                         kb_bed_laut_t laut, bool mit_tasten, kb_karte_tag_t *tag, bool gute_nacht)
{
    kb_bed_init(&bed, &GERAET, laut, 3000, 1000, mit_tasten);
    kb_bed_nachfrage_ms(&bed, 2000);
    kb_abt_beginne(&lauf, k, folge, vorher, 1, gute_nacht);
    kb_bed_spiele_tag(&bed, wurzel, &lauf, tag);
}

static void spiele(const char *wurzel, const kb_abt_karte_t *k, uint16_t folge, const kb_abt_wissen_t *vorher,
                   kb_bed_laut_t laut, bool mit_tasten, kb_karte_tag_t *tag)
{
    spiele_modus(wurzel, k, folge, vorher, laut, mit_tasten, tag, false);
}

static const kb_bed_laut_t LAUT_VOLL = { 10, 1, 10 };

/** Zufallszahlen wie in karte.test.mjs: gleich bei jedem Lauf. */
static uint32_t zufall_stand = 20261130u;
static uint32_t zufall(uint32_t n)
{
    zufall_stand = zufall_stand * 1103515245u + 12345u;
    return (zufall_stand >> 16) % n;
}

static void teste_tage(const char *wurzel)
{
    static uint8_t *daten;
    size_t len = 0;
    PRUEFE(kb_karte_lies_staffel(wurzel, &daten, &len) == KB_KARTE_OK);
    static kb_abt_karte_t k;
    if (kb_abt_oeffne(&k, daten, len) != KB_ABT_OK) {
        fprintf(stderr, "%s: STAFFEL.KB lässt sich nicht öffnen\n", wurzel);
        fehler++;
        return;
    }
    schreibe_toene(wurzel, &k);
    kb_karte_tag_t tag;
    kb_abt_wissen_t nichts;
    memset(&nichts, 0, sizeof(nichts));

    // 1. Niemand drückt: wie kb_karte_spiele_tag, nur mit Warten an jeder Wahl (3 s, dann nachfragen, nach 2 s wartet
    //    Kunibert ab).
    for (uint16_t folge = 0; folge < k.n_folgen; folge++) {
        fx_neu(SPIELER_KEINER, "");
        spiele(wurzel, &k, folge, &nichts, LAUT_VOLL, true, &tag);
        referenz(&k, folge, &nichts, "", -1, &ref);
        // Den ganzen Tag hat niemand gedrückt, und Kunibert hat abgewartet: Vermutlich ist niemand da. Der Tag läuft
        // zu Ende, zählt aber nicht und beginnt beim nächsten Mal von vorn (Rückmeldung des Betreibers, 04.12.2026).
        PRUEFE(tag.zu_ende && tag.niemand_da == (ref.n_entscheidungen > 0));
        PRUEFE(kb_karte_tag_zaehlt(&tag, &lauf) == (ref.n_entscheidungen == 0));
        PRUEFE(gleiche_spur());
        PRUEFE(gleicher_weg(&lauf, &ref));
        PRUEFE(unterbrochene() == 0);
        PRUEFE(fx.luecken_n == 2u * ref.n_entscheidungen); // je Wahl zweimal gewartet
        PRUEFE(fx.luecke_min_us >= 2000000u && fx.luecke_max_us < 3100000u);
        PRUEFE(fx.luecken_kurz == ref.n_entscheidungen); // nach jeder Nachfrage die kürzere Zeit
        PRUEFE(fx.hell[0] == 0 && fx.hell[1] == 0 && fx.hell[2] == 0 && fx.hell[3] == 0); // am Ende aus
        PRUEFE(fx.ton_ende_n == 1);
        PRUEFE(tag.gespielt == fx.n_spur && tag.fehlten == 0);
    }

    // 1b. Ein einziger Druck genügt: Jemand drückt einmal leiser, sonst nichts. Der Tag zählt (auch ein Kind, das mit
    //     Absicht abwartet, kommt weiter, sobald es einmal irgendeine Taste gedrückt hat).
    fx_neu(SPIELER_SKRIPT, "");
    fx.skript[0].von = 5500; fx.skript[0].bis = 6500; fx.skript[0].maske = 1u << KB_BED_ERZAEHL;
    fx.skript[1].von = 5700; fx.skript[1].bis = 5800; fx.skript[1].maske = 1u << KB_BED_SCHWERT;
    fx.skript_n = 2;
    spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
    referenz(&k, 0, &nichts, "", -1, &ref);
    PRUEFE(ref.n_entscheidungen > 0 && gleicher_weg(&lauf, &ref));
    PRUEFE(!tag.niemand_da && kb_karte_tag_zaehlt(&tag, &lauf));

    // 1c. Pause (07.12.2026): Erzähltaste kurz, während erzählt wird. Das Gerät schweigt, die Erzähltaste atmet; ein
    //     zweiter Druck geht weiter, und dasselbe Stück beginnt von vorn. Der Weg der Geschichte ändert sich nicht.
    fx_neu(SPIELER_SKRIPT, "");
    fx.skript[0].von = 5040; fx.skript[0].bis = 5120; fx.skript[0].maske = 1u << KB_BED_ERZAEHL;
    fx.skript[1].von = 9000; fx.skript[1].bis = 9080; fx.skript[1].maske = 1u << KB_BED_ERZAEHL;
    fx.skript_n = 2;
    spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
    referenz(&k, 0, &nichts, "", -1, &ref);
    PRUEFE(bed.pausen == 1);
    PRUEFE(gleicher_weg(&lauf, &ref));
    PRUEFE(fx.n_spur == ref_n + 1 && fx.spur[0] == fx.spur[1]); // das erste Stück zweimal begonnen
    for (unsigned i = 1; i < fx.n_spur && i <= ref_n; i++) {
        PRUEFE(fx.spur[i] == ref_spur[i - 1]);
    }
    PRUEFE(fx.luecke_max_us >= 3500000u); // gut 3,8 s still: von der Pause bis zum zweiten Druck
    PRUEFE(tag.zu_ende && kb_karte_tag_zaehlt(&tag, &lauf));

    // 2. Ohne Tasten-Platine: kein Warten, Kunibert entscheidet sofort selbst (Gute Nacht; mit Tasten wartet er ab).
    fx_neu(SPIELER_KEINER, "");
    spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, false, &tag);
    referenz(&k, 0, &nichts, "", -1, &ref);
    PRUEFE(kb_karte_tag_zaehlt(&tag, &lauf) && gleiche_spur() && gleicher_weg(&lauf, &ref) && fx.luecken_n == 0);

    // 3. Ein Spieler drückt, wenn das Gerät wartet: zufällige Eingaben wie in karte.test.mjs, beide Tage.
    static char eingaben[64];
    unsigned laeufe = 0, mit_nochmal = 0, mit_dabei = 0;
    for (unsigned n = 0; n < 60; n++) {
        uint16_t folge = (uint16_t)zufall(k.n_folgen);
        unsigned laenge = 1 + zufall(30);
        for (unsigned i = 0; i < laenge; i++) {
            eingaben[i] = "011223312345"[zufall(12)];
        }
        eingaben[laenge] = '\0';
        mit_nochmal += strchr(eingaben, '4') != NULL;
        mit_dabei += strchr(eingaben, '5') != NULL;
        fx_neu(SPIELER_WARTE, eingaben);
        spiele(wurzel, &k, folge, &nichts, LAUT_VOLL, true, &tag);
        referenz(&k, folge, &nichts, eingaben, -1, &ref);
        // Der Tag zählt, außer es kam bis zum Ende kein einziger Druck (nur „0“ verbraucht): dann ist niemand da.
        bool nur_still = strspn(eingaben, "0") >= fx.eingabe_i;
        if (!gleiche_spur() || !gleicher_weg(&lauf, &ref)
            || kb_karte_tag_zaehlt(&tag, &lauf) == (nur_still && ref.n_entscheidungen > 0)) {
            fprintf(stderr, "Tag %u mit Eingaben „%s“: Gerät und Logik gehen verschiedene Wege (%u gegen %u Stücke)\n",
                    folge + 1u, eingaben, fx.n_spur, ref_n);
            fehler++;
        }
        PRUEFE(unterbrochene() == 0);
        laeufe++;
    }
    PRUEFE(laeufe == 60 && mit_nochmal > 5 && mit_dabei > 5);

    // 4. Gleich während der Frage drücken: Das Stück bricht ab, die Wahl zählt wie beim Warten.
    unsigned abgebrochen = 0;
    for (const char *const *e = (const char *const[]){ "11", "22", "33", "1122", "2233", "3311", NULL }; *e != NULL; e++) {
        fx_neu(SPIELER_FRUEH, *e);
        spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
        referenz(&k, 0, &nichts, *e, -1, &ref);
        PRUEFE(gleicher_weg(&lauf, &ref));
        PRUEFE(kb_karte_tag_zaehlt(&tag, &lauf));
        abgebrochen += unterbrochene();
    }
    PRUEFE(abgebrochen >= 6);

    // 5. Lautstärke während des Erzählens: Erzähltaste halten, zweimal Laterne. Lauter, aber die Geschichte geht
    //    weiter, als hätte niemand gedrückt (kein „Noch einmal“, kein „dabei“).
    fx_neu(SPIELER_SKRIPT, "");
    fx.skript[0].von = 5500; fx.skript[0].bis = 6500; fx.skript[0].maske = 1u << KB_BED_ERZAEHL;
    fx.skript[1].von = 5700; fx.skript[1].bis = 5800; fx.skript[1].maske = 1u << KB_BED_LATERNE;
    fx.skript[2].von = 5900; fx.skript[2].bis = 6000; fx.skript[2].maske = 1u << KB_BED_LATERNE;
    fx.skript[3].von = 6100; fx.skript[3].bis = 6200; fx.skript[3].maske = 1u << KB_BED_LATERNE; // über max: bleibt 7
    fx.skript_n = 4;
    kb_bed_laut_t laut = { 5, 1, 7 };
    spiele(wurzel, &k, 0, &nichts, laut, true, &tag);
    referenz(&k, 0, &nichts, "", -1, &ref);
    PRUEFE(kb_bed_stufe(&bed) == 7);
    PRUEFE(gleicher_weg(&lauf, &ref) && fx.n_spur == 0); // bei Stufe < 10 ist die Marke leiser: keine Spur
    PRUEFE(fx.groesster == (int16_t)((int32_t)MARKE * (int32_t)kb_ton_laut_faktor(7) / 32768));
    PRUEFE(kb_karte_tag_zaehlt(&tag, &lauf));

    // 6. Lautstärke beim Warten an einer Wahl: Pieps in der neuen Lautstärke, sonst ändert sich nichts. Die Uhr ist
    //    simuliert und alles läuft gleich: Ein erster Lauf misst, wann das Gerät zum ersten Mal wartet.
    fx_neu(SPIELER_KEINER, "");
    spiele(wurzel, &k, 0, &nichts, (kb_bed_laut_t){ 4, 1, 8 }, true, &tag);
    long werte_ohne = fx.ton_werte;
    uint32_t warte_ab = (uint32_t)(fx.erste_luecke_us / 1000u);
    PRUEFE(warte_ab > 5000);
    fx_neu(SPIELER_SKRIPT, "");
    fx.skript[0].von = warte_ab + 200; fx.skript[0].bis = warte_ab + 900; fx.skript[0].maske = 1u << KB_BED_ERZAEHL;
    fx.skript[1].von = warte_ab + 400; fx.skript[1].bis = warte_ab + 500; fx.skript[1].maske = 1u << KB_BED_SCHWERT;
    fx.skript_n = 2;
    spiele(wurzel, &k, 0, &nichts, (kb_bed_laut_t){ 4, 1, 8 }, true, &tag);
    referenz(&k, 0, &nichts, "", -1, &ref);
    PRUEFE(kb_bed_stufe(&bed) == 3);
    PRUEFE(fx.ton_werte == werte_ohne + (long)KB_BED_PIEPS_WERTE);
    PRUEFE(gleicher_weg(&lauf, &ref) && kb_karte_tag_zaehlt(&tag, &lauf));

    // 6b. Nach der Nachfrage gilt die kürzere Wartezeit nur, solange niemand drückt (Rückmeldung des Betreibers,
    //     30.11.2026). Drückt jemand nach der Nachfrage eine Taste (Ansage), wartet das Gerät wieder die volle Zeit.
    //     Kommt dann nichts mehr, nimmt Kunibert diese Taste (seit 14.12.2026: grübelnde Kinder nicht übergehen).
    fx_neu(SPIELER_KEINER, "");
    spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
    referenz(&k, 0, &nichts, "", -1, &ref);
    uint32_t nach_frage = (uint32_t)(fx.zweite_luecke_us / 1000u);
    PRUEFE(nach_frage > warte_ab);
    fx_neu(SPIELER_SKRIPT, "");
    fx.skript[0].von = nach_frage + 300; fx.skript[0].bis = nach_frage + 400; fx.skript[0].maske = 1u << KB_BED_SCHWERT;
    fx.skript_n = 1;
    spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
    referenz(&k, 0, &nichts, "010", -1, &ref);
    PRUEFE(ref.weg[0] == KB_ABT_SCHWERT && gleiche_spur());
    PRUEFE(gleicher_weg(&lauf, &ref) && kb_karte_tag_zaehlt(&tag, &lauf));
    PRUEFE(fx.luecken_n == 2u * ref.n_entscheidungen);
    PRUEFE(fx.luecken_kurz + 1u == ref.n_entscheidungen); // an der ersten Wahl nach dem Druck wieder die volle Zeit

    // 7. Der Verstärker meldet einen Fehler: Der Tag bricht ab und zählt nicht.
    fx_neu(SPIELER_KEINER, "");
    fx.fehlerhaft_ton = true;
    spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
    PRUEFE(tag.abgebrochen && !kb_karte_tag_zaehlt(&tag, &lauf));
    PRUEFE(fx.hell[0] == 0 && fx.hell[1] == 0 && fx.hell[2] == 0 && fx.hell[3] == 0 && fx.ton_ende_n == 1);

    // 8. Fehlende Tondateien werden übersprungen, wie ohne Tasten.
    char name[600];
    snprintf(name, sizeof(name), "%s/KUNIBERT/T/000/00000.WAV", wurzel);
    remove(name);
    fx_neu(SPIELER_KEINER, "");
    spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
    referenz(&k, 0, &nichts, "", -1, &ref);
    unsigned fehlt = 0;
    for (unsigned i = 0; i < ref_n; i++) {
        fehlt += ref_spur[i] == 1;
    }
    PRUEFE(fehlt > 0 && tag.fehlten == fehlt && fx.n_spur + fehlt == ref_n);
    schreibe_toene(wurzel, &k);
    free(daten);
}

static void teste_takt(const char *wurzel)
{
    static uint8_t *daten;
    size_t len = 0;
    PRUEFE(kb_karte_lies_staffel(wurzel, &daten, &len) == KB_KARTE_OK);
    static kb_abt_karte_t k;
    if (kb_abt_oeffne(&k, daten, len) != KB_ABT_OK) {
        fprintf(stderr, "%s: STAFFEL.KB lässt sich nicht öffnen\n", wurzel);
        fehler++;
        return;
    }
    schreibe_toene(wurzel, &k);
    kb_karte_tag_t tag;
    kb_abt_wissen_t nichts;
    memset(&nichts, 0, sizeof(nichts));
    // Frage, Klang vorher, drei Stücke vorher (Erzähler, Kunibert, Erzähler), Klang Fenster, ein Stück Fenster: sieben
    // Stücke zählen. Ziel 7 = nie drücken.
    unsigned wege = 0;
    uint16_t gesehen[8] = { 0 };
    for (unsigned ziel = 0; ziel <= 7; ziel++) {
        fx_neu(SPIELER_TAKT, "");
        fx.takt_ziel = ziel;
        spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
        referenz(&k, 0, &nichts, "", ziel < 7 ? (int)ziel : -1, &ref);
        if (!gleiche_spur()) {
            fprintf(stderr, "Takt, Druck bei Stück %u:", ziel);
            for (unsigned i = 0; i < fx.n_spur; i++) fprintf(stderr, " %d(%ld)", fx.spur[i], fx.werte_je[i]);
            fprintf(stderr, " / Logik:");
            for (unsigned i = 0; i < ref_n; i++) fprintf(stderr, " %d", ref_spur[i]);
            fprintf(stderr, "\n");
        }
        PRUEFE(gleiche_spur());
        PRUEFE(gleicher_weg(&lauf, &ref));
        PRUEFE(kb_karte_tag_zaehlt(&tag, &lauf));
        PRUEFE(!fx.takt_licht_falsch);
        PRUEFE(ziel == 7 ? fx.takt_zaehler == 7 && unterbrochene() == 0 : unterbrochene() == 1);
        bool neu = true;
        for (unsigned i = 0; i < wege; i++) {
            neu = neu && gesehen[i] != ref.weg[0];
        }
        if (neu && ref.n_entscheidungen > 0) {
            gesehen[wege++] = ref.weg[0];
        }
    }
    PRUEFE(wege == 3); // zu früh, im Takt, abgewartet
    free(daten);
}

/** Wie oft die Kennung in der Spur des Geräts steht. */
static unsigned in_spur(int kennung)
{
    unsigned n = 0;
    for (unsigned i = 0; i < fx.n_spur; i++) {
        n += fx.spur[i] == kennung;
    }
    return n;
}

/**
 * Karte Format 5 am Gerät-Ersatz: Nach der Wartezeit kommt die Nachfrage der Wahl (nicht noch einmal die Frage), und
 * im Gute-Nacht-Modus richten sich die Absätze nach dem Modus. Die Karte liegt in <Takt-Ordner>/format5.
 */
static void teste_format5(const char *takt_wurzel)
{
    static char wurzel[600];
    snprintf(wurzel, sizeof(wurzel), "%s/format5", takt_wurzel);
    static uint8_t *daten;
    size_t len = 0;
    PRUEFE(kb_karte_lies_staffel(wurzel, &daten, &len) == KB_KARTE_OK);
    static kb_abt_karte_t k;
    if (kb_abt_oeffne(&k, daten, len) != KB_ABT_OK) {
        fprintf(stderr, "%s: STAFFEL.KB lässt sich nicht öffnen (erst node test/takt-karte.mjs)\n", wurzel);
        fehler++;
        return;
    }
    schreibe_toene(wurzel, &k);
    kb_karte_tag_t tag;
    kb_abt_wissen_t nichts;
    memset(&nichts, 0, sizeof(nichts));

    // Was die Logik an den beiden Wahlen sagt: die Frage, und nach dem ersten „niemand drückt“ die Nachfrage.
    // Die erste Wahl hat eine eigene Nachfrage, die zweite nicht (dort kommt die Frage noch einmal).
    int frage[2] = { 0, 0 }, nach[2] = { 0, 0 }, letztes = 0;
    unsigned wahlen = 0;
    kb_abt_beginne(&ref, &k, 0, &nichts, 1, false);
    for (unsigned schritt = 0; schritt < 500; schritt++) {
        kb_abt_schritt_t s = kb_abt_naechstes(&ref);
        if (s.art == KB_ABT_ENDE) {
            break;
        }
        if (s.art == KB_ABT_TON) {
            letztes = (int)s.nummer + 1;
        } else if (s.art == KB_ABT_WARTE) {
            bool erstes_mal = ref.still == 0;
            if (erstes_mal && wahlen < 2) {
                frage[wahlen] = letztes;
            }
            kb_abt_niemand(&ref);
            if (erstes_mal && wahlen < 2) {
                nach[wahlen] = (int)kb_abt_naechstes(&ref).nummer + 1;
                letztes = nach[wahlen];
            } else {
                wahlen++;
            }
        }
    }
    PRUEFE(wahlen == 2 && frage[0] != 0 && frage[1] != 0);
    PRUEFE(nach[0] != frage[0]); // eigene Nachfrage
    PRUEFE(nach[1] == frage[1]); // keine eigene: die Frage noch einmal

    // 1. Niemand drückt: Nach 3 s kommt die Nachfrage, nach weiteren 2 s wartet Kunibert ab.
    fx_neu(SPIELER_KEINER, "");
    spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
    referenz(&k, 0, &nichts, "", -1, &ref);
    PRUEFE(gleiche_spur() && gleicher_weg(&lauf, &ref) && unterbrochene() == 0);
    PRUEFE(tag.niemand_da && !kb_karte_tag_zaehlt(&tag, &lauf)); // niemand hat gedrückt: Der Tag zählt nicht
    PRUEFE(ref.n_entscheidungen == 2 && ref.weg[0] == KB_ABT_WEG_WARTEN && ref.weg[1] == KB_ABT_WEG_WARTEN);
    PRUEFE(in_spur(nach[0]) == 1 && in_spur(frage[0]) == 1); // am Tor: die Frage einmal, die Nachfrage einmal
    PRUEFE(in_spur(frage[1]) == 2);                          // am Brunnen: die Frage zweimal
    PRUEFE(fx.luecken_n == 4 && fx.luecken_kurz == 2);       // je Wahl zweimal gewartet, nach der Nachfrage kürzer
    PRUEFE(in_spur(-1) == 0);                                // der Klang gehört zu einem Absatz nur bei Gute Nacht
    static int tags[4096];
    unsigned tags_n = fx.n_spur;
    memcpy(tags, fx.spur, tags_n * sizeof(tags[0]));

    // 2. Ein Spieler drückt, auch erst nach der Nachfrage, auch die Erzähltaste: Gerät und Logik gehen denselben Weg.
    unsigned mit_nachfrage = 0;
    for (const char *const *e = (const char *const[]){ "011", "0220", "04", "05", "40", "1010", "033011", "22", "0455", NULL }; *e != NULL; e++) {
        fx_neu(SPIELER_WARTE, *e);
        spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
        referenz(&k, 0, &nichts, *e, -1, &ref);
        // Der Tag zählt, außer es kam bis zum Ende kein einziger Druck (nur „0“ verbraucht): dann ist niemand da.
        bool nur_still = strspn(*e, "0") >= fx.eingabe_i;
        if (!gleiche_spur() || !gleicher_weg(&lauf, &ref)
            || kb_karte_tag_zaehlt(&tag, &lauf) == (nur_still && ref.n_entscheidungen > 0)) {
            fprintf(stderr, "Format 5 mit Eingaben „%s“: Gerät und Logik gehen verschiedene Wege (%u gegen %u Stücke)\n",
                    *e, fx.n_spur, ref_n);
            fehler++;
        }
        PRUEFE(in_spur(nach[0]) <= 1); // die Nachfrage kommt höchstens einmal, auch nach „Noch einmal“
        mit_nachfrage += in_spur(nach[0]);
    }
    PRUEFE(mit_nachfrage == 8); // überall außer bei "22": Dort entscheidet am Tor gleich jemand

    // 3. Gute Nacht mit Tasten-Platine: Das Gerät wartet nie, es gibt keine Nachfrage, Kunibert entscheidet selbst,
    //    und die Absätze sind die für die Nacht (mit ihrem Klang).
    fx_neu(SPIELER_KEINER, "");
    spiele_modus(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag, true);
    referenz_modus(&k, 0, &nichts, "", -1, &ref, true);
    PRUEFE(kb_karte_tag_zaehlt(&tag, &lauf) && gleiche_spur() && gleicher_weg(&lauf, &ref) && unterbrochene() == 0);
    PRUEFE(fx.luecken_n == 0);
    PRUEFE(in_spur(nach[0]) == 0 && in_spur(frage[0]) == 1 && in_spur(frage[1]) == 1);
    PRUEFE(lauf.n_entscheidungen == 2 && lauf.weg[0] == KB_ABT_SCHILD && lauf.weg[1] == KB_ABT_LATERNE);
    PRUEFE(in_spur(-1) == 1);
    unsigned nur_nachts = 0, nur_tags = 0;
    for (unsigned i = 0; i < fx.n_spur; i++) {
        bool auch_tags = false;
        for (unsigned j = 0; j < tags_n; j++) {
            auch_tags = auch_tags || tags[j] == fx.spur[i];
        }
        nur_nachts += !auch_tags;
    }
    for (unsigned j = 0; j < tags_n; j++) {
        nur_tags += in_spur(tags[j]) == 0;
    }
    // Nur nachts: Klang, „niemand muss drücken“, der feste Satz (zweimal), der Mond, das dunkle Dorf, und der Weg über
    // das Ducken (zwei Stücke, einmal Kunibert) mit dem Staub am Abend. Nur tags: der Hinweis aufs Abwarten, die
    // Nachfrage, die Sonne, das Tor knarrt und die beiden Absätze des Abwartens.
    PRUEFE(nur_nachts >= 6 && nur_tags >= 5);

    // 4. Gute Nacht, und jemand drückt trotzdem immer wieder das Schwert: Es bewirkt nichts und bricht nichts ab.
    static int nachts[4096];
    unsigned nachts_n = fx.n_spur;
    memcpy(nachts, fx.spur, nachts_n * sizeof(nachts[0]));
    fx_neu(SPIELER_SKRIPT, "");
    for (unsigned i = 0; i < 16; i++) {
        fx.skript[i].von = 5100u + 300u * i;
        fx.skript[i].bis = fx.skript[i].von + 120u;
        fx.skript[i].maske = 1u << KB_BED_SCHWERT;
    }
    fx.skript_n = 16;
    spiele_modus(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag, true);
    PRUEFE(kb_karte_tag_zaehlt(&tag, &lauf) && gleicher_weg(&lauf, &ref) && unterbrochene() == 0);
    PRUEFE(fx.n_spur == nachts_n && memcmp(fx.spur, nachts, nachts_n * sizeof(nachts[0])) == 0);
    free(daten);
}

/** Eine Taste im Skript drücken: von "von" bis "bis" Millisekunden nach t. */
static void skript(uint32_t t, uint32_t von, uint32_t bis, unsigned taste)
{
    fx.skript[fx.skript_n].von = t + von;
    fx.skript[fx.skript_n].bis = t + bis;
    fx.skript[fx.skript_n].maske = (uint8_t)(1u << taste);
    fx.skript_n++;
}

/** Nimmt die Tastenklänge aus der Spur und zählt sie: n[0] erster Druck, n[1] zweiter Druck. */
static void ohne_tastenklaenge(unsigned n[2])
{
    unsigned j = 0;
    n[0] = n[1] = 0;
    for (unsigned i = 0; i < fx.n_spur; i++) {
        if (fx.spur[i] >= TASTEN_MARKE) {
            n[(fx.spur[i] - TASTEN_MARKE) % 2]++;
            continue;
        }
        fx.spur[j] = fx.spur[i];
        fx.werte_je[j++] = fx.werte_je[i];
    }
    fx.n_spur = j;
}

/**
 * Jede Wahltaste klingt (seit 22.12.2026): erster Druck, dann Klang 1, dann die Ansage; zweiter Druck, dann Klang 2, dann
 * geht es weiter. Der Weg der Geschichte, die gespielten Stücke und das Zählen bleiben genau gleich.
 */
static void teste_tastenklang(const char *wurzel, const char *takt_wurzel)
{
    static uint8_t *daten;
    size_t len = 0;
    PRUEFE(kb_karte_lies_staffel(wurzel, &daten, &len) == KB_KARTE_OK);
    static kb_abt_karte_t k;
    PRUEFE(kb_abt_oeffne(&k, daten, len) == KB_ABT_OK);
    tasten_toene(wurzel, true);
    kb_karte_tag_t tag;
    kb_abt_wissen_t nichts;
    memset(&nichts, 0, sizeof(nichts));

    // Die erste Wahl mit Schwert, Schwert: Klang 1, Ansage, Klang 2, weiter. Alle Klänge ganz.
    fx_neu(SPIELER_WARTE, "11");
    spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
    referenz(&k, 0, &nichts, "11", -1, &ref);
    unsigned erster = 0;
    while (erster < fx.n_spur && fx.spur[erster] != TASTEN_MARKE) {
        erster++;
    }
    PRUEFE(erster > 0 && erster + 3 < fx.n_spur);
    unsigned zweiter = erster + 1;
    while (zweiter < fx.n_spur && fx.spur[zweiter] != TASTEN_MARKE + 1) {
        zweiter++;
    }
    PRUEFE(zweiter > erster + 1 && zweiter + 1 < fx.n_spur); // dazwischen die Ansage, danach die Geschichte
    PRUEFE(fx.werte_je[erster] == STUECK_WERTE && fx.werte_je[zweiter] == STUECK_WERTE);
    PRUEFE(tag.gespielt == ref_n && tag.fehlten == 0); // Tastenklänge sind keine Stücke
    unsigned n[2];
    ohne_tastenklaenge(n);
    PRUEFE(n[0] == 1 && n[1] == 1 && gleiche_spur() && gleicher_weg(&lauf, &ref));

    // Zufällige Eingaben: immer derselbe Weg und dieselben Stücke wie die Logik allein.
    static char eingaben[40];
    unsigned klaenge = 0;
    for (unsigned lauf_nr = 0; lauf_nr < 30; lauf_nr++) {
        uint16_t folge = (uint16_t)zufall(k.n_folgen);
        unsigned laenge = 1 + zufall(30);
        for (unsigned i = 0; i < laenge; i++) {
            eingaben[i] = "011223312345"[zufall(12)];
        }
        eingaben[laenge] = '\0';
        fx_neu(SPIELER_WARTE, eingaben);
        spiele(wurzel, &k, folge, &nichts, LAUT_VOLL, true, &tag);
        referenz(&k, folge, &nichts, eingaben, -1, &ref);
        PRUEFE(tag.gespielt == ref_n);
        ohne_tastenklaenge(n);
        klaenge += n[0] + n[1];
        PRUEFE(gleiche_spur() && gleicher_weg(&lauf, &ref) && unterbrochene() == 0);
    }
    PRUEFE(klaenge > 60);

    // Schnell zweimal gedrückt: Der zweite Druck bricht den ersten Klang ab und entscheidet, die Ansage fällt weg. Danach
    // leuchtet nur noch die gewählte Taste, gut eine halbe Sekunde, dann ist sie aus. Ein erster Lauf misst, wann gewartet wird.
    fx_neu(SPIELER_KEINER, "");
    spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
    uint32_t t = (uint32_t)(fx.erste_luecke_us / 1000u);
    fx_neu(SPIELER_SKRIPT, "");
    skript(t, 200, 280, KB_BED_SCHWERT);
    skript(t, 320, 400, KB_BED_SCHWERT);
    fx.fenster[0].von = t + 440; fx.fenster[0].bis = t + 1100;
    fx.fenster[1].von = t + 1200; fx.fenster[1].bis = t + 1300;
    spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
    referenz(&k, 0, &nichts, "11", -1, &ref);
    PRUEFE(gleicher_weg(&lauf, &ref) && ref.weg[0] == KB_ABT_SCHWERT);
    unsigned i1 = 0;
    while (i1 < fx.n_spur && fx.spur[i1] != TASTEN_MARKE) {
        i1++;
    }
    PRUEFE(i1 + 2 < fx.n_spur && fx.werte_je[i1] < STUECK_WERTE && fx.spur[i1 + 1] == TASTEN_MARKE + 1 &&
           fx.werte_je[i1 + 1] == STUECK_WERTE && fx.spur[i1 + 2] < TASTEN_MARKE);

    // Nachleuchten: Gleich nach dem zweiten Druck leuchtet nur noch die gewählte Taste, nach 0,8 s auch sie nicht mehr.
    // Die Erzähltaste glimmt dabei.
    PRUEFE(fx.fenster[0].n > 20 && fx.fenster[0].min[1] == 255 && fx.fenster[0].max[2] == 0 && fx.fenster[0].max[3] == 0);
    PRUEFE(fx.fenster[1].n >= 3 && fx.fenster[1].max[1] == 0 && fx.fenster[1].max[2] == 0 && fx.fenster[1].max[3] == 0);
    PRUEFE(fx.fenster[0].min[0] >= KB_LICHT_KERZE_MIN && fx.fenster[0].max[0] <= KB_LICHT_KERZE_MAX);
    PRUEFE(fx.fenster[1].min[0] >= KB_LICHT_KERZE_MIN && fx.fenster[1].max[0] <= KB_LICHT_KERZE_MAX);

    // Pause, während der zweite Klang noch spielt: Das Gerät hält an und geht danach mit dem nächsten Stück weiter.
    fx_neu(SPIELER_SKRIPT, "");
    skript(t, 200, 280, KB_BED_SCHWERT);
    skript(t, 320, 400, KB_BED_SCHWERT);
    skript(t, 430, 480, KB_BED_ERZAEHL);
    skript(t, 3000, 3080, KB_BED_ERZAEHL);
    spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
    PRUEFE(bed.pausen == 1 && gleicher_weg(&lauf, &ref) && kb_karte_tag_zaehlt(&tag, &lauf));
    PRUEFE(fx.luecke_max_us >= 2000000u && fx.luecke_max_us < 4000000u); // still vom ersten bis zum zweiten Druck, nicht länger

    // Lauter, während ein Klang spielt: Er geht weiter, nur lauter. Der Weg bleibt.
    fx_neu(SPIELER_SKRIPT, "");
    skript(t, 100, 600, KB_BED_ERZAEHL);
    skript(t, 640, 720, KB_BED_SCHWERT);
    skript(t, 700, 1000, KB_BED_ERZAEHL);
    skript(t, 760, 820, KB_BED_LATERNE);
    spiele(wurzel, &k, 0, &nichts, (kb_bed_laut_t){ 5, 1, 9 }, true, &tag);
    PRUEFE(kb_bed_stufe(&bed) == 6 && lauf.weg[0] == KB_ABT_SCHWERT);

    // Eine kaputte Klang-Datei: still, sonst ändert sich nichts.
    char name[600];
    snprintf(name, sizeof(name), "%s/KUNIBERT/" KB_KARTE_TASTEN_ORDNER "/SCHWERT1.WAV", wurzel);
    FILE *f = fopen(name, "wb");
    PRUEFE(f != NULL);
    if (f != NULL) {
        fputs("kein Ton", f);
        fclose(f);
    }
    fx_neu(SPIELER_WARTE, "11");
    spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
    PRUEFE(tag.fehlten == 0 && kb_karte_tag_zaehlt(&tag, &lauf));
    ohne_tastenklaenge(n);
    referenz(&k, 0, &nichts, "11", -1, &ref);
    PRUEFE(n[0] == 0 && n[1] == 1 && gleiche_spur() && gleicher_weg(&lauf, &ref));
    tasten_toene(wurzel, false);
    free(daten);

    // Im Takt klingt keine Taste: Dort zählt der Moment, und der nächste Satz kommt sofort.
    PRUEFE(kb_karte_lies_staffel(takt_wurzel, &daten, &len) == KB_KARTE_OK);
    PRUEFE(kb_abt_oeffne(&k, daten, len) == KB_ABT_OK);
    schreibe_toene(takt_wurzel, &k);
    tasten_toene(takt_wurzel, true);
    fx_neu(SPIELER_TAKT, "");
    fx.takt_ziel = 2;
    spiele(takt_wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
    referenz(&k, 0, &nichts, "", 2, &ref);
    PRUEFE(gleiche_spur() && gleicher_weg(&lauf, &ref) && unterbrochene() == 1);
    tasten_toene(takt_wurzel, false);
    free(daten);
}

/**
 * Nach dem Abendlied (seit 22.12.2026): Die Erzähltaste ruft nicht mehr („atmet“), sondern brennt in zwei Minuten
 * herunter und geht aus. Ein Druck macht sie wieder an und zählt wie sonst.
 */
static void teste_abend(const char *wurzel)
{
    static uint8_t *daten;
    size_t len = 0;
    PRUEFE(kb_karte_lies_staffel(wurzel, &daten, &len) == KB_KARTE_OK);
    static kb_abt_karte_t k;
    PRUEFE(kb_abt_oeffne(&k, daten, len) == KB_ABT_OK);
    static kb_abt_stand_t eins;
    memset(&eins, 0, sizeof(eins));
    kb_abt_wissen_t nichts;
    memset(&nichts, 0, sizeof(nichts));
    kb_karte_tag_t tag;
    int folge = -2;
    static const kb_licht_art_t arten[] = { KB_LICHT_BEREIT, KB_LICHT_NICHTS };
    for (unsigned i = 0; i < 2; i++) {
        fx_neu(SPIELER_KEINER, "");
        spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
        PRUEFE(tag.zu_ende && bed.abend);
        uint32_t t = fx_jetzt(NULL);
        memset(fx.hell_max, 0, sizeof(fx.hell_max));
        fx.n_alle_aus = fx.n_wieder_an = 0;
        // Kein Druck: Es wird dunkler und bleibt aus, auch ohne kb_bed_dunkel_ms.
        PRUEFE(kb_bed_bereit(&bed, arten[i], wurzel, &k, &eins, 1, 200000, &folge) == KB_BED_BEREIT_ZEIT);
        PRUEFE(fx.hell_max[0] > KB_LICHT_KERZE_MAX && fx.hell_max[0] <= 44);
        PRUEFE(fx.hell_max[1] == 0 && fx.hell_max[2] == 0 && fx.hell_max[3] == 0);
        PRUEFE(fx.zuletzt_an_ms >= t + KB_BED_HERUNTER_MS * 9 / 10 && fx.zuletzt_an_ms <= t + KB_BED_HERUNTER_MS);
        PRUEFE(bed.dunkel && bed.abend);
        // Ein Druck auf eine Taste, die hier nichts bewirkt: Die Erzähltaste atmet wieder.
        fx.art = SPIELER_SKRIPT;
        t = fx_jetzt(NULL);
        skript(t, 1000, 1100, KB_BED_SCHWERT);
        PRUEFE(kb_bed_bereit(&bed, KB_LICHT_BEREIT, wurzel, &k, &eins, 1, 5000, &folge) == KB_BED_BEREIT_ZEIT);
        PRUEFE(!bed.abend && fx.hell_max[0] >= 250);
    }
    // Die Erzähltaste zählt im Dunkeln beim ersten Mal, und mit dem neuen Tag ist der Abend vorbei.
    fx_neu(SPIELER_KEINER, "");
    spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
    fx.art = SPIELER_SKRIPT;
    uint32_t t = fx_jetzt(NULL);
    skript(t, 150000, 150080, KB_BED_ERZAEHL);
    PRUEFE(kb_bed_bereit(&bed, KB_LICHT_BEREIT, wurzel, &k, &eins, 1, 0, &folge) == KB_BED_NEU && folge == 1);
    PRUEFE(fx_jetzt(NULL) < t + 150200);
    // Ein abgebrochener Tag (Fehler am Verstärker) ist kein Abend. Eine eingelegte Karte beendet ihn (kb_bed_wecken).
    fx_neu(SPIELER_KEINER, "");
    fx.fehlerhaft_ton = true;
    spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
    PRUEFE(tag.abgebrochen && !bed.abend);
    bed.abend = true;
    kb_bed_wecken(&bed);
    PRUEFE(!bed.abend);
    free(daten);
}

/** Macht die Tondatei mit dieser Kennung unlesbar (ein Ordner an ihrer Stelle lässt sich öffnen, aber nicht lesen) oder wieder gut. */
static void mache_unlesbar(const char *wurzel, int kennung, bool unlesbar)
{
    char name[600];
    unsigned nr = (unsigned)abs(kennung) - 1u;
    snprintf(name, sizeof(name), "%s/KUNIBERT/%s/%03u/%05u.WAV", wurzel, kennung < 0 ? "K" : "T", nr / KB_KARTE_TON_JE_ORDNER, nr);
    remove(name);
    if (unlesbar) {
        ordner(name);
    } else {
        schreibe_ton(name, kennung);
    }
}

/** War zu hören, was in „ganz“ steht, ohne die Stücke in „ohne“? Liefert auch, wie viele fehlten. */
static bool spur_ohne(const int *ganz, unsigned n, const int *ohne, unsigned n_ohne, unsigned *fehlten)
{
    unsigned j = 0;
    *fehlten = 0;
    for (unsigned i = 0; i < n; i++) {
        bool fehlt = false;
        for (unsigned o = 0; o < n_ohne; o++) {
            fehlt = fehlt || ganz[i] == ohne[o];
        }
        if (fehlt) {
            (*fehlten)++;
        } else if (j >= fx.n_spur || fx.spur[j++] != ganz[i]) {
            return false;
        }
    }
    return j == fx.n_spur;
}

/**
 * Kaputte Stellen auf der Karte (seit 23.12.2026): Lässt sich ein Stück nicht lesen, überspringt das Gerät es, und der
 * Tag geht weiter wie sonst. Vorher endete er dort jedes Mal, und das Kind kam nie über diesen Satz hinaus.
 */
static void teste_unlesbar(const char *wurzel)
{
    static uint8_t *daten;
    size_t len = 0;
    PRUEFE(kb_karte_lies_staffel(wurzel, &daten, &len) == KB_KARTE_OK);
    static kb_abt_karte_t k;
    PRUEFE(kb_abt_oeffne(&k, daten, len) == KB_ABT_OK);
    kb_abt_wissen_t nichts;
    memset(&nichts, 0, sizeof(nichts));
    kb_karte_tag_t tag;
    unsigned fehlten = 0;

    // Der Tag, wie er sein soll. Kunibert entscheidet überall selbst; so kommen auch Nachfragen und Abwarten vor.
    static int ganz[4096];
    static kb_abt_lauf_t heil;
    fx_neu(SPIELER_KEINER, "");
    spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
    unsigned n = fx.n_spur;
    memcpy(ganz, fx.spur, sizeof(ganz));
    heil = lauf;
    PRUEFE(tag.zu_ende && n > 20);

    // Ein Stück ist nicht lesbar: vorn, hinten (auch das letzte mit dem Abendlied) und an Stellen dazwischen.
    for (unsigned i = 0; i < n; i += i < 3 || i + 9 >= n ? 1 : 9) {
        mache_unlesbar(wurzel, ganz[i], true);
        fx_neu(SPIELER_KEINER, "");
        spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
        PRUEFE(spur_ohne(ganz, n, &ganz[i], 1, &fehlten) && fehlten >= 1);
        PRUEFE(tag.zu_ende && !tag.lesefehler && !tag.abgebrochen && tag.fehlten == fehlten && tag.gespielt == n - fehlten);
        PRUEFE(gleicher_weg(&lauf, &heil) && bed.abend);
        mache_unlesbar(wurzel, ganz[i], false);
    }

    // Mehrere hintereinander: Bis KB_KARTE_UNLESBAR_MAX geht es weiter, danach endet der Tag (sonst bliebe es zu lange
    // still), und die Erzähltaste brennt nicht herunter wie nach einem Abendlied.
    for (unsigned i = 0; i <= KB_KARTE_UNLESBAR_MAX; i++) {
        mache_unlesbar(wurzel, ganz[i], true);
        fx_neu(SPIELER_KEINER, "");
        spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
        if (i < KB_KARTE_UNLESBAR_MAX) {
            PRUEFE(spur_ohne(ganz, n, ganz, i + 1, &fehlten) && tag.zu_ende && !tag.lesefehler && tag.fehlten == fehlten);
        } else {
            PRUEFE(fx.n_spur == 0 && tag.lesefehler && !tag.zu_ende && tag.fehlten == KB_KARTE_UNLESBAR_MAX && !bed.abend);
        }
    }

    // Dieselben Stücke sind nicht lesbar, und STAFFEL.KB auch nicht mehr: Die Karte ist weg. Der Tag endet sofort.
    char staffel[600], beiseite[600];
    snprintf(staffel, sizeof(staffel), "%s/KUNIBERT/STAFFEL.KB", wurzel);
    snprintf(beiseite, sizeof(beiseite), "%s/KUNIBERT/STAFFEL.WEG", wurzel);
    PRUEFE(rename(staffel, beiseite) == 0);
    fx_neu(SPIELER_KEINER, "");
    spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
    PRUEFE(fx.n_spur == 0 && tag.lesefehler && !tag.zu_ende && tag.fehlten == 0 && !bed.abend);
    PRUEFE(rename(beiseite, staffel) == 0);
    for (unsigned i = 0; i <= KB_KARTE_UNLESBAR_MAX; i++) {
        mache_unlesbar(wurzel, ganz[i], false);
    }

    // Am Anfang vier, dann wieder ein lesbares, dann noch einmal vier: Gezählt wird nur, was hintereinander kommt.
    static int kaputt[2 * KB_KARTE_UNLESBAR_MAX];
    for (unsigned i = 0; i < 2 * KB_KARTE_UNLESBAR_MAX; i++) {
        kaputt[i] = ganz[i < KB_KARTE_UNLESBAR_MAX ? i : i + 1];
        mache_unlesbar(wurzel, kaputt[i], true);
    }
    fx_neu(SPIELER_KEINER, "");
    spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
    PRUEFE(spur_ohne(ganz, n, kaputt, 2 * KB_KARTE_UNLESBAR_MAX, &fehlten) && tag.zu_ende && tag.fehlten == fehlten);
    for (unsigned i = 0; i < 2 * KB_KARTE_UNLESBAR_MAX; i++) {
        mache_unlesbar(wurzel, kaputt[i], false);
    }

    // Vier unlesbare, dann die Frage, in die das Kind gleich hineindrückt, dann eine unlesbare Ansage: Auch ein Stück,
    // das ein Druck abbricht, war lesbar. Danach zählt das Gerät wieder von vorn.
    fx_neu(SPIELER_FRUEH, "1");
    spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
    static int gedrueckt[4096];
    unsigned m = fx.n_spur;
    unsigned frage = fx.frueh_bei;
    memcpy(gedrueckt, fx.spur, sizeof(gedrueckt));
    PRUEFE(tag.zu_ende && fx.frueh_getan && frage >= KB_KARTE_UNLESBAR_MAX && fx.werte_je[frage] < STUECK_WERTE);
    for (unsigned i = 0; i <= KB_KARTE_UNLESBAR_MAX; i++) {
        kaputt[i] = gedrueckt[i < KB_KARTE_UNLESBAR_MAX ? frage - 1 - i : frage + 1];
        PRUEFE(kaputt[i] != gedrueckt[frage]);
        mache_unlesbar(wurzel, kaputt[i], true);
    }
    fx_neu(SPIELER_FRUEH, "1");
    spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
    PRUEFE(spur_ohne(gedrueckt, m, kaputt, KB_KARTE_UNLESBAR_MAX + 1, &fehlten) && tag.zu_ende && !tag.lesefehler);
    PRUEFE(tag.fehlten == fehlten);
    for (unsigned i = 0; i <= KB_KARTE_UNLESBAR_MAX; i++) {
        mache_unlesbar(wurzel, kaputt[i], false);
    }
    free(daten);
}

/** Bereitschaft mit alten Tagen und Rückblick (Karte Format 6). Die Tondateien hat teste_tage schon geschrieben. */
static void teste_bereit(const char *wurzel)
{
    static uint8_t *daten;
    size_t len = 0;
    PRUEFE(kb_karte_lies_staffel(wurzel, &daten, &len) == KB_KARTE_OK);
    static kb_abt_karte_t k;
    PRUEFE(kb_abt_oeffne(&k, daten, len) == KB_ABT_OK);
    PRUEFE(k.n_folgen >= 3);
    uint16_t rueck[KB_ABT_MAX_RUECKBLICK];
    uint8_t n_rueck = kb_abt_rueckblick(&k, 1, rueck);
    PRUEFE(n_rueck == 3); // Tag 2 hat einen Rückblick aus drei Sätzen (staffel-1.json)
    static kb_abt_stand_t stand;
    kb_abt_stand_leer(&stand);
    stand.gespielt = 3u; // Tag 1 und 2 gespielt, als Nächstes Tag 3
    PRUEFE(kb_abt_zuletzt_gespielt(&stand, &k) == 1);
    PRUEFE(kb_abt_frueherer_tag(&stand, &k, -1) == 1 && kb_abt_frueherer_tag(&stand, &k, 1) == 0 && kb_abt_frueherer_tag(&stand, &k, 0) == 1);
    int folge = -2;

    // Laterne: der zuletzt gespielte Tag, dann der davor, dann wieder der letzte. Erzähltaste spielt den gewählten.
    fx_neu(SPIELER_SKRIPT, "");
    kb_bed_init(&bed, &GERAET, LAUT_VOLL, 3000, 1000, true);
    uint32_t t = fx_jetzt(NULL);
    skript(t, 100, 250, KB_BED_LATERNE);
    skript(t, 1000, 1150, KB_BED_LATERNE);
    skript(t, 2000, 2150, KB_BED_LATERNE);
    skript(t, 3000, 3150, KB_BED_ERZAEHL);
    PRUEFE(kb_bed_bereit(&bed, KB_LICHT_BEREIT, wurzel, &k, &stand, 2, 0, &folge) == KB_BED_ALT && folge == 1);
    PRUEFE(fx.n_spur == 3 && fx.spur[0] == kb_abt_titel(&k, 1) + 1 && fx.spur[1] == kb_abt_titel(&k, 0) + 1 &&
           fx.spur[2] == kb_abt_titel(&k, 1) + 1);
    PRUEFE(fx.hell[0] == 0 && fx.hell[3] == 0); // beim Verlassen aus

    // Schwert: zurück zum neuen Tag; der Erzähler nennt ihn.
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 100, 250, KB_BED_LATERNE);
    skript(t, 1000, 1150, KB_BED_SCHWERT);
    skript(t, 2000, 2150, KB_BED_ERZAEHL);
    PRUEFE(kb_bed_bereit(&bed, KB_LICHT_BEREIT, wurzel, &k, &stand, 2, 0, &folge) == KB_BED_NEU && folge == 2);
    PRUEFE(fx.n_spur == 2 && fx.spur[1] == kb_abt_titel(&k, 2) + 1);

    // Ohne Laterne bewirkt Schwert nichts, die Erzähltaste startet den neuen Tag.
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 100, 250, KB_BED_SCHWERT);
    skript(t, 600, 750, KB_BED_ERZAEHL);
    PRUEFE(kb_bed_bereit(&bed, KB_LICHT_BEREIT, wurzel, &k, &stand, 2, 0, &folge) == KB_BED_NEU && folge == 2 && fx.n_spur == 0);

    // Schild halten: Rückblick, sobald die Zeit für „lang“ erreicht ist. Kurz drücken bewirkt nichts.
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 100, 3000, KB_BED_SCHILD);
    PRUEFE(kb_bed_bereit(&bed, KB_LICHT_BEREIT, wurzel, &k, &stand, 2, 0, &folge) == KB_BED_RUECKBLICK && folge == 2);
    PRUEFE(fx_jetzt(NULL) >= t + 1100 && fx_jetzt(NULL) < t + 1300 && fx.n_spur == 0);
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 100, 400, KB_BED_SCHILD);
    PRUEFE(kb_bed_bereit(&bed, KB_LICHT_BEREIT, wurzel, &k, &stand, 2, 3000, &folge) == KB_BED_BEREIT_ZEIT);
    // Eine Hand: Schild zuerst (zählt schon), dann Schwert und Laterne dazu, alles 3 s lang. Kein Rückblick, nichts.
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 100, 3100, KB_BED_SCHILD);
    skript(t, 200, 3100, KB_BED_SCHWERT);
    skript(t, 200, 3100, KB_BED_LATERNE);
    PRUEFE(kb_bed_bereit(&bed, KB_LICHT_BEREIT, wurzel, &k, &stand, 2, 4000, &folge) == KB_BED_BEREIT_ZEIT && fx.n_spur == 0);

    // Der Rückblick selbst: drei Sätze; die Erzähltaste beendet den Rest.
    fx_neu(SPIELER_SKRIPT, "");
    PRUEFE(kb_bed_spiele_stuecke(&bed, wurzel, rueck, n_rueck) == 3);
    PRUEFE(fx.n_spur == 3 && fx.spur[0] == rueck[0] + 1 && fx.spur[2] == rueck[2] + 1 && fx.ton_ende_n >= 1);
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 50, 150, KB_BED_ERZAEHL);
    PRUEFE(kb_bed_spiele_stuecke(&bed, wurzel, rueck, n_rueck) == 1 && fx.n_spur == 1);

    // Nach KB_BED_ALT_MS ohne Druck gilt wieder der neue Tag.
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 100, 250, KB_BED_LATERNE);
    skript(t, 100 + KB_BED_ALT_MS + 1000, 100 + KB_BED_ALT_MS + 1150, KB_BED_ERZAEHL);
    PRUEFE(kb_bed_bereit(&bed, KB_LICHT_BEREIT, wurzel, &k, &stand, 2, 0, &folge) == KB_BED_NEU && folge == 2);

    // Noch kein Tag gespielt: Laterne und Schild bewirken nichts.
    kb_abt_stand_leer(&stand);
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 100, 250, KB_BED_LATERNE);
    skript(t, 500, 2500, KB_BED_SCHILD);
    skript(t, 3000, 3150, KB_BED_ERZAEHL);
    PRUEFE(kb_bed_bereit(&bed, KB_LICHT_BEREIT, wurzel, &k, &stand, 0, 0, &folge) == KB_BED_NEU && folge == 0 && fx.n_spur == 0);

    // Alles gespielt (kein neuer Tag): Laterne geht, Schild nicht; die Erzähltaste ohne Wahl liefert folge = -1.
    stand.gespielt = (1u << k.n_folgen) - 1u;
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 100, 2000, KB_BED_SCHILD);
    skript(t, 2500, 2650, KB_BED_ERZAEHL);
    PRUEFE(kb_bed_bereit(&bed, KB_LICHT_NICHTS, wurzel, &k, &stand, -1, 0, &folge) == KB_BED_NEU && folge == -1 && fx.n_spur == 0);
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 100, 250, KB_BED_LATERNE);
    skript(t, 1000, 1150, KB_BED_ERZAEHL);
    PRUEFE(kb_bed_bereit(&bed, KB_LICHT_NICHTS, wurzel, &k, &stand, -1, 0, &folge) == KB_BED_ALT && folge == k.n_folgen - 1);
    free(daten);
}

/** "<wurzel>/KUNIBERT/<name>" (ein fester Puffer: nur kurz benutzen). */
static const char *datei_auf(const char *wurzel, const char *name)
{
    static char pfad[600];
    snprintf(pfad, sizeof(pfad), "%s/KUNIBERT/%s", wurzel, name);
    return pfad;
}

/** Liest eine kleine Datei als Text; "" wenn sie fehlt. */
static const char *text_von(const char *wurzel, const char *name)
{
    static char text[8192];
    text[0] = '\0';
    FILE *f = fopen(datei_auf(wurzel, name), "rb");
    if (f != NULL) {
        size_t n = fread(text, 1, sizeof(text) - 1, f);
        text[n] = '\0';
        fclose(f);
    }
    return text;
}

static void schreibe_datei_text(const char *wurzel, const char *name, const char *text)
{
    FILE *f = fopen(datei_auf(wurzel, name), "wb");
    if (f == NULL || fwrite(text, 1, strlen(text), f) != strlen(text) || fclose(f) != 0) {
        fprintf(stderr, "%s lässt sich nicht schreiben\n", name);
        exit(1);
    }
}

static void buecher_aufraeumen(const char *wurzel)
{
    static const char *const NAMEN[] = { KB_KARTE_STAND_ORDNER "/STAND.TXT", KB_KARTE_STAND_ORDNER "/STAND.NEU", KB_KARTE_STAND_ORDNER "/STAND2.TXT", KB_KARTE_STAND_ORDNER "/STAND2.NEU", KB_KARTE_STAND_ORDNER "/STAND3.TXT", KB_KARTE_STAND_ORDNER "/STAND3.NEU", KB_KARTE_STAND_ORDNER "/BUCH.TXT" };
    for (size_t i = 0; i < sizeof(NAMEN) / sizeof(NAMEN[0]); i++) {
        remove(datei_auf(wurzel, NAMEN[i]));
    }
}

/** Alle Tage der Karte sind gespielt. gewonnen: am letzten Tag kam der Sieg; ohne ihn kommt dieser Tag wieder (Format 11). */
static void alles_gespielt(kb_abt_stand_t *s, const kb_abt_karte_t *k, bool gewonnen)
{
    kb_abt_stand_leer(s);
    s->gespielt = (1u << k->n_folgen) - 1u;
    bool gefunden = false;
    for (uint16_t w = 0; w < k->n_woerter; w++) {
        if (strcmp(kb_abt_wort(k, w), "sieg") == 0) {
            gefunden = true;
            if (gewonnen) {
                kb_abt_merke(&s->tage[k->n_folgen - 1], w);
            }
        }
    }
    PRUEFE(gefunden && kb_abt_naechste_folge(s, k) == (gewonnen ? -1 : k->n_folgen - 1));
}

/**
 * Bücher: eigene Spielstände für Geschwister (Karte Format 7). Erzähltaste halten und Schild drücken wechselt im
 * Bereitschaftszustand das Buch. Die Tondateien hat teste_tage schon geschrieben. Wie kb_stufe1.c es tut, wird danach
 * ein Tag gespielt und im gewählten Buch gespeichert.
 */
static void teste_buecher(const char *wurzel)
{
    static uint8_t *daten;
    size_t len = 0;
    PRUEFE(kb_karte_lies_staffel(wurzel, &daten, &len) == KB_KARTE_OK);
    static kb_abt_karte_t k;
    PRUEFE(kb_abt_oeffne(&k, daten, len) == KB_ABT_OK);
    PRUEFE(k.n_folgen >= 3);
    for (uint8_t b = 1; b <= 3; b++) {
        PRUEFE(kb_abt_buch_satz(&k, b) != KB_ABT_KEIN && kb_abt_buch_satz(&k, b) < k.n_stuecke);
    }
    PRUEFE(kb_abt_buch_satz(&k, 1) != kb_abt_buch_satz(&k, 2) && kb_abt_buch_satz(&k, 2) != kb_abt_buch_satz(&k, 3));
    buecher_aufraeumen(wurzel);

    // Buch 1 (rot): Tag 1 und 2 gespielt. Buch 2 (blau): Tag 1 gespielt. Buch 3 (gelb): noch nichts.
    static kb_abt_stand_t s1, s2, stand, gelesen;
    kb_abt_stand_leer(&s1);
    kb_abt_stand_leer(&s2);
    s1.gespielt = 3u;
    s2.gespielt = 1u;
    PRUEFE(kb_karte_schreibe_stand_buch(wurzel, &k, 1, &s1) == KB_KARTE_OK);
    PRUEFE(kb_karte_schreibe_stand_buch(wurzel, &k, 2, &s2) == KB_KARTE_OK);
    static char stand1_vorher[8192];
    snprintf(stand1_vorher, sizeof(stand1_vorher), "%s", text_von(wurzel, KB_KARTE_STAND_ORDNER "/STAND.TXT"));
    PRUEFE(strstr(stand1_vorher, "#ENDE") != NULL);

    // BUCH.TXT fehlt: Buch 1. Erzähltaste halten, Schild drücken: blaues Buch. Der Erzähler sagt „Das blaue Buch.“ und
    // den Titel des nächsten Tages in diesem Buch (Tag 2). Der Schild leuchtet kurz. Das Loslassen der Erzähltaste zählt
    // nicht; erst der nächste Druck startet den Tag.
    PRUEFE(kb_karte_lies_buch(wurzel) == 1);
    uint8_t buch = kb_karte_lies_buch(wurzel);
    stand = s1;
    int folge = -2;
    fx_neu(SPIELER_SKRIPT, "");
    kb_bed_init(&bed, &GERAET, LAUT_VOLL, 3000, 1000, true);
    bed.buch_genannt = true; // das Gerät ist schon länger an; gleich nach dem Einschalten: teste_buch_nach_einschalten
    uint32_t t = fx_jetzt(NULL);
    skript(t, 100, 1500, KB_BED_ERZAEHL);
    skript(t, 300, 400, KB_BED_SCHILD);
    skript(t, 5000, 5150, KB_BED_ERZAEHL);
    PRUEFE(kb_bed_bereit_buecher(&bed, wurzel, &k, &buch, &stand, false, 0, &folge) == KB_BED_NEU);
    PRUEFE(buch == 2 && folge == 1 && stand.gespielt == 1u);
    PRUEFE(strcmp(text_von(wurzel, KB_KARTE_STAND_ORDNER "/BUCH.TXT"), "2\n") == 0 && kb_karte_lies_buch(wurzel) == 2);
    PRUEFE(fx.n_spur == 2 && fx.spur[0] == kb_abt_buch_satz(&k, 2) + 1 && fx.spur[1] == kb_abt_titel(&k, 1) + 1);
    PRUEFE(fx.hell_max[KB_BED_SCHILD] == 255 && fx.hell_max[KB_BED_SCHWERT] == 0 && fx.hell_max[KB_BED_LATERNE] == 0);
    PRUEFE(fx.aus_ms[KB_BED_SCHILD] >= t + 300 + KB_BED_BUCH_LICHT_MS && fx.aus_ms[KB_BED_SCHILD] < t + 3000); // kurz
    PRUEFE(fx_jetzt(NULL) >= t + 5150 && fx_jetzt(NULL) < t + 5300); // erst der neue Druck startet
    PRUEFE(fx.hell[0] == 0 && fx.hell[KB_BED_SCHILD] == 0); // beim Verlassen aus
    PRUEFE(strcmp(text_von(wurzel, KB_KARTE_STAND_ORDNER "/STAND.TXT"), stand1_vorher) == 0);

    // Wie kb_stufe1.c: den Tag spielen (ohne Tasten-Platine entscheidet Kunibert selbst) und im gewählten Buch speichern.
    kb_abt_wissen_t vorher;
    kb_abt_wissen_vor(&stand, &k, (uint16_t)folge, &vorher);
    static kb_bed_t ohne;
    fx_neu(SPIELER_KEINER, "");
    kb_bed_init(&ohne, &GERAET, LAUT_VOLL, 3000, 1000, false);
    PRUEFE(kb_abt_beginne(&lauf, &k, (uint16_t)folge, &vorher, 1, true));
    kb_karte_tag_t tag;
    kb_bed_spiele_tag(&ohne, wurzel, &lauf, &tag);
    PRUEFE(kb_karte_tag_zaehlt(&tag, &lauf));
    kb_abt_tag_beenden(&stand, &lauf);
    PRUEFE(kb_karte_schreibe_stand_buch(wurzel, &k, buch, &stand) == KB_KARTE_OK);
    PRUEFE(kb_karte_lies_stand_buch(wurzel, &k, 2, &gelesen) == KB_KARTE_OK && gelesen.gespielt == 3u);
    PRUEFE(strcmp(text_von(wurzel, KB_KARTE_STAND_ORDNER "/STAND.TXT"), stand1_vorher) == 0); // das rote Buch bleibt, wie es war
    PRUEFE(text_von(wurzel, KB_KARTE_STAND_ORDNER "/STAND3.TXT")[0] == '\0');

    // Zweimal wechseln: blau → gelb → rot. Der zweite Druck kommt nach der Ansage des gelben Buchs (Tag 1, weil dort
    // noch nichts gespielt ist). Das rote Buch hat wieder seinen Stand: Tag 3 kommt.
    fx_neu(SPIELER_SKRIPT, "");
    kb_bed_init(&bed, &GERAET, LAUT_VOLL, 3000, 1000, true);
    bed.buch_genannt = true;
    t = fx_jetzt(NULL);
    skript(t, 100, 3000, KB_BED_ERZAEHL);
    skript(t, 300, 400, KB_BED_SCHILD);
    skript(t, 2000, 2100, KB_BED_SCHILD);
    skript(t, 4000, 4150, KB_BED_ERZAEHL);
    PRUEFE(kb_bed_bereit_buecher(&bed, wurzel, &k, &buch, &stand, false, 0, &folge) == KB_BED_NEU);
    PRUEFE(buch == 1 && folge == 2 && stand.gespielt == 3u && kb_karte_lies_buch(wurzel) == 1);
    PRUEFE(fx.n_spur == 4 && fx.spur[0] == kb_abt_buch_satz(&k, 3) + 1 && fx.spur[1] == kb_abt_titel(&k, 0) + 1 &&
           fx.spur[2] == kb_abt_buch_satz(&k, 1) + 1 && fx.spur[3] == kb_abt_titel(&k, 2) + 1);
    PRUEFE(fx.hell_max[KB_BED_LATERNE] == 255 && fx.hell_max[KB_BED_SCHWERT] == 255 && fx.hell_max[KB_BED_SCHILD] == 0);

    // Ein alter Tag ist gewählt (Laterne zweimal: Tag 1), dann ein Buchwechsel: Die Wahl gilt nicht mehr. Die
    // Erzähltaste startet den neuen Tag im blauen Buch (Tag 3), nicht den alten Tag.
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 100, 250, KB_BED_LATERNE);
    skript(t, 1000, 1150, KB_BED_LATERNE);
    skript(t, 2000, 3500, KB_BED_ERZAEHL);
    skript(t, 2200, 2300, KB_BED_SCHILD);
    skript(t, 5000, 5150, KB_BED_ERZAEHL);
    PRUEFE(kb_bed_bereit_buecher(&bed, wurzel, &k, &buch, &stand, false, 0, &folge) == KB_BED_NEU);
    PRUEFE(buch == 2 && folge == 2 && stand.gespielt == 3u);
    PRUEFE(fx.n_spur == 4 && fx.spur[0] == kb_abt_titel(&k, 1) + 1 && fx.spur[1] == kb_abt_titel(&k, 0) + 1 &&
           fx.spur[2] == kb_abt_buch_satz(&k, 2) + 1 && fx.spur[3] == kb_abt_titel(&k, 2) + 1);

    // Rückblick und alte Tage gelten im gewählten Buch: Im gelben Buch ist nichts gespielt, Laterne und Schild halten
    // bewirken nichts; die Erzähltaste startet dort Tag 1.
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 100, 1500, KB_BED_ERZAEHL);
    skript(t, 300, 400, KB_BED_SCHILD);
    skript(t, 2000, 2150, KB_BED_LATERNE);
    skript(t, 2500, 4500, KB_BED_SCHILD);
    skript(t, 5000, 5150, KB_BED_ERZAEHL);
    PRUEFE(kb_bed_bereit_buecher(&bed, wurzel, &k, &buch, &stand, false, 0, &folge) == KB_BED_NEU);
    PRUEFE(buch == 3 && folge == 0 && stand.gespielt == 0u && fx.n_spur == 2);

    // BUCH.TXT kaputt: Buch 1. Ein ungültiges Buch im Speicher gilt auch als Buch 1.
    schreibe_datei_text(wurzel, KB_KARTE_STAND_ORDNER "/BUCH.TXT", "kaputt\n");
    buch = kb_karte_lies_buch(wurzel);
    PRUEFE(buch == 1);
    buch = 0;
    PRUEFE(kb_karte_lies_stand_buch(wurzel, &k, 1, &stand) == KB_KARTE_OK);
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 100, 1500, KB_BED_ERZAEHL);
    skript(t, 300, 400, KB_BED_SCHILD);
    PRUEFE(kb_bed_bereit_buecher(&bed, wurzel, &k, &buch, &stand, false, 3000, &folge) == KB_BED_BEREIT_ZEIT);
    PRUEFE(buch == 2 && strcmp(text_von(wurzel, KB_KARTE_STAND_ORDNER "/BUCH.TXT"), "2\n") == 0);

    // Der Stand des nächsten Buchs lässt sich nicht lesen (STAND3.TXT ist ein Ordner): Das blaue Buch bleibt, BUCH.TXT
    // bleibt, und der Erzähler nennt das blaue Buch.
    ordner(datei_auf(wurzel, KB_KARTE_STAND_ORDNER "/STAND3.TXT"));
    PRUEFE(kb_karte_lies_stand_buch(wurzel, &k, 2, &stand) == KB_KARTE_OK);
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 100, 1500, KB_BED_ERZAEHL);
    skript(t, 300, 400, KB_BED_SCHILD);
    skript(t, 4000, 4150, KB_BED_ERZAEHL);
    PRUEFE(kb_bed_bereit_buecher(&bed, wurzel, &k, &buch, &stand, false, 0, &folge) == KB_BED_NEU);
    PRUEFE(buch == 2 && folge == 2 && stand.gespielt == 3u && kb_karte_lies_buch(wurzel) == 2);
    PRUEFE(fx.n_spur == 2 && fx.spur[0] == kb_abt_buch_satz(&k, 2) + 1);
    remove(datei_auf(wurzel, KB_KARTE_STAND_ORDNER "/STAND3.TXT"));

    // Alles gespielt im roten Buch: Nach dem Wechsel dorthin sagt der Erzähler nur das Buch (kein neuer Tag), und die
    // Erzähltaste liefert folge = -1 (Karte neu lesen). Mit Entwürfen: Licht zum Probehören.
    static kb_abt_stand_t alle;
    alles_gespielt(&alle, &k, true);
    PRUEFE(kb_karte_schreibe_stand_buch(wurzel, &k, 1, &alle) == KB_KARTE_OK);
    PRUEFE(kb_karte_schreibe_stand_buch(wurzel, &k, 3, &alle) == KB_KARTE_OK);
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 100, 3000, KB_BED_ERZAEHL);
    skript(t, 300, 400, KB_BED_SCHILD);  // gelb
    skript(t, 2000, 2100, KB_BED_SCHILD); // rot
    skript(t, 4000, 4150, KB_BED_ERZAEHL);
    PRUEFE(kb_bed_bereit_buecher(&bed, wurzel, &k, &buch, &stand, true, 0, &folge) == KB_BED_NEU);
    PRUEFE(buch == 1 && folge == -1);
    PRUEFE(fx.n_spur == 2 && fx.spur[0] == kb_abt_buch_satz(&k, 3) + 1 && fx.spur[1] == kb_abt_buch_satz(&k, 1) + 1);
    // Dasselbe, aber im roten Buch hat Kunibert am letzten Tag verloren: Dieser Tag ist wieder der nächste. Der Erzähler
    // nennt ihn nach dem Buch, und die Erzähltaste startet ihn als neuen Tag (nicht als alten: Der Stand zählt).
    alles_gespielt(&alle, &k, false);
    PRUEFE(kb_karte_schreibe_stand_buch(wurzel, &k, 1, &alle) == KB_KARTE_OK);
    buch = 3;
    PRUEFE(kb_karte_lies_stand_buch(wurzel, &k, buch, &stand) == KB_KARTE_OK && kb_abt_naechste_folge(&stand, &k) == -1);
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 100, 1500, KB_BED_ERZAEHL);
    skript(t, 300, 400, KB_BED_SCHILD); // rot
    skript(t, 5000, 5150, KB_BED_ERZAEHL);
    PRUEFE(kb_bed_bereit_buecher(&bed, wurzel, &k, &buch, &stand, true, 0, &folge) == KB_BED_NEU);
    PRUEFE(buch == 1 && folge == k.n_folgen - 1);
    PRUEFE(fx.n_spur == 2 && fx.spur[0] == kb_abt_buch_satz(&k, 1) + 1 && fx.spur[1] == kb_abt_titel(&k, (uint16_t)folge) + 1);
    // Dieser Tag ist zugleich der letzte, den das Kind gehört hat. Er zählt auch, wenn es ihn über die Laterne oder über
    // „gestern noch einmal“ im Menü startet: Sonst hörte es den Sieg, und danach wäre derselbe Tag wieder dran.
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 100, 250, KB_BED_LATERNE);
    skript(t, 2000, 2150, KB_BED_ERZAEHL);
    PRUEFE(kb_bed_bereit_buecher(&bed, wurzel, &k, &buch, &stand, true, 0, &folge) == KB_BED_NEU);
    PRUEFE(folge == k.n_folgen - 1 && fx.n_spur == 1 && fx.spur[0] == kb_abt_titel(&k, (uint16_t)folge) + 1);
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 100, 1300, KB_BED_ERZAEHL);
    skript(t, 2500, 2600, KB_BED_LATERNE);
    PRUEFE(kb_bed_bereit_buecher(&bed, wurzel, &k, &buch, &stand, true, 0, &folge) == KB_BED_NEU);
    PRUEFE(folge == k.n_folgen - 1);
    // Der Tag davor bleibt ein alter Tag. Und ist am letzten Tag gewonnen, ist auch er nur noch ein alter Tag.
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 100, 250, KB_BED_LATERNE);
    skript(t, 1000, 1150, KB_BED_LATERNE);
    skript(t, 2000, 2150, KB_BED_ERZAEHL);
    PRUEFE(kb_bed_bereit_buecher(&bed, wurzel, &k, &buch, &stand, true, 0, &folge) == KB_BED_ALT);
    PRUEFE(folge == k.n_folgen - 2);
    alles_gespielt(&stand, &k, true);
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 100, 250, KB_BED_LATERNE);
    skript(t, 2000, 2150, KB_BED_ERZAEHL);
    PRUEFE(kb_bed_bereit_buecher(&bed, wurzel, &k, &buch, &stand, true, 0, &folge) == KB_BED_ALT);
    PRUEFE(folge == k.n_folgen - 1);

    // Außerhalb der Bereitschaft bewirkt Erzähltaste + Schild nichts: Beim Warten auf den Start nicht, und während eines
    // Tages auch nicht (es zählt nur als Zeichen, dass jemand da ist).
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 100, 1500, KB_BED_ERZAEHL);
    skript(t, 300, 400, KB_BED_SCHILD);
    PRUEFE(kb_bed_warte_auf_start(&bed, KB_LICHT_BEREIT, 3000) == KB_BED_ZEIT && fx.n_spur == 0);
    buecher_aufraeumen(wurzel);
    free(daten);
}

/**
 * Nach dem Einschalten nennt der Erzähler das Buch, das gilt, wenn mehrere in Gebrauch sind (seit 23.12.2026). Sonst
 * merkt ein Kind erst mitten im Tag, dass zuletzt das Buch der Schwester dran war.
 */
static void teste_buch_nach_einschalten(const char *wurzel)
{
    static uint8_t *daten;
    size_t len = 0;
    PRUEFE(kb_karte_lies_staffel(wurzel, &daten, &len) == KB_KARTE_OK);
    static kb_abt_karte_t k;
    PRUEFE(kb_abt_oeffne(&k, daten, len) == KB_ABT_OK);
    static kb_abt_stand_t stand[KB_ABT_BUECHER + 1], s;
    uint8_t buch;
    int folge = -2;
    uint32_t t;

    // Alle Fälle: welches Buch gilt, und in welchen Büchern (Bit 0 bis 2) schon Tag 1 gespielt ist.
    for (uint8_t gilt = 1; gilt <= KB_ABT_BUECHER; gilt++) {
        for (unsigned benutzt = 0; benutzt < 8; benutzt++) {
            buecher_aufraeumen(wurzel);
            for (uint8_t i = 1; i <= KB_ABT_BUECHER; i++) {
                kb_abt_stand_leer(&stand[i]);
                if ((benutzt >> (i - 1) & 1u) != 0) {
                    stand[i].gespielt = 1u;
                    PRUEFE(kb_karte_schreibe_stand_buch(wurzel, &k, i, &stand[i]) == KB_KARTE_OK);
                }
            }
            bool mehrere = (benutzt & ~(1u << (gilt - 1))) != 0; // auch in einem anderen Buch als dem, das gilt
            buch = gilt;
            s = stand[gilt];
            fx_neu(SPIELER_KEINER, "");
            kb_bed_init(&bed, &GERAET, LAUT_VOLL, 3000, 1000, true);
            t = fx_jetzt(NULL);
            PRUEFE(kb_bed_bereit_buecher(&bed, wurzel, &k, &buch, &s, false, 5000, &folge) == KB_BED_BEREIT_ZEIT);
            PRUEFE(buch == gilt && s.gespielt == stand[gilt].gespielt);
            // Nur das Buch, nicht der Tag: Dessen Titel kommt gleich beim Start. Die Taste in der Farbe leuchtet kurz.
            PRUEFE(fx.n_spur == (mehrere ? 1u : 0u) && (!mehrere || fx.spur[0] == kb_abt_buch_satz(&k, gilt) + 1));
            for (uint8_t i = 1; i <= KB_ABT_BUECHER; i++) {
                PRUEFE(fx.hell_max[i] == (mehrere && i == gilt ? 255 : 0));
            }
            PRUEFE(!mehrere || (fx.aus_ms[gilt] >= t + KB_BED_BUCH_LICHT_MS && fx.aus_ms[gilt] < t + KB_BED_BUCH_LICHT_MS + 200));
            // Nur einmal: Kommt das Gerät danach wieder in die Bereitschaft (nach einem Tag), bleibt es still.
            PRUEFE(kb_bed_bereit_buecher(&bed, wurzel, &k, &buch, &s, false, 3000, &folge) == KB_BED_BEREIT_ZEIT);
            PRUEFE(fx.n_spur == (mehrere ? 1u : 0u));
        }
    }

    // Wer gleich drückt, muss nicht warten: Der Satz bricht ab, und der Druck startet den Tag.
    buch = 2;
    s = stand[2];
    fx_neu(SPIELER_SKRIPT, "");
    kb_bed_init(&bed, &GERAET, LAUT_VOLL, 3000, 1000, true);
    t = fx_jetzt(NULL);
    skript(t, 20, 100, KB_BED_ERZAEHL);
    PRUEFE(kb_bed_bereit_buecher(&bed, wurzel, &k, &buch, &s, false, 0, &folge) == KB_BED_NEU && folge == 1 && buch == 2);
    PRUEFE(fx.n_spur == 1 && fx.werte_je[0] < STUECK_WERTE && fx_jetzt(NULL) < t + 200);

    // Gleich nach dem Einschalten das Buch wechseln: Danach nennt der Erzähler wie immer Buch und Tag.
    s = stand[2];
    fx_neu(SPIELER_SKRIPT, "");
    kb_bed_init(&bed, &GERAET, LAUT_VOLL, 3000, 1000, true);
    t = fx_jetzt(NULL);
    skript(t, 20, 1500, KB_BED_ERZAEHL);
    skript(t, 300, 400, KB_BED_SCHILD);
    PRUEFE(kb_bed_bereit_buecher(&bed, wurzel, &k, &buch, &s, false, 3000, &folge) == KB_BED_BEREIT_ZEIT && buch == 3);
    PRUEFE(fx.n_spur == 3 && fx.spur[0] == kb_abt_buch_satz(&k, 2) + 1 && fx.spur[1] == kb_abt_buch_satz(&k, 3) + 1 &&
           fx.spur[2] == kb_abt_titel(&k, 1) + 1);

    // Der Stand eines anderen Buchs lässt sich nicht lesen: Es zählt nicht als benutzt, und das Gerät ist trotzdem bereit.
    buecher_aufraeumen(wurzel);
    ordner(datei_auf(wurzel, KB_KARTE_STAND_ORDNER "/STAND2.TXT"));
    buch = 1;
    kb_abt_stand_leer(&s);
    fx_neu(SPIELER_KEINER, "");
    kb_bed_init(&bed, &GERAET, LAUT_VOLL, 3000, 1000, true);
    PRUEFE(kb_bed_bereit_buecher(&bed, wurzel, &k, &buch, &s, false, 3000, &folge) == KB_BED_BEREIT_ZEIT && fx.n_spur == 0);
    buecher_aufraeumen(wurzel);
    free(daten);
}

/**
 * Bedienhilfen (seit 14.12.2026, Karte Format 8): „Drück noch einmal, dann tut er es.“ nach der Ansage, bis heute eine
 * Wahl bestätigt ist; eine vorgemerkte Taste nimmt Kunibert nach der Nachfrage; nach Tag 1 und 2 der Hinweis auf das Menü.
 */
static void teste_hilfen(const char *wurzel)
{
    static uint8_t *daten;
    size_t len = 0;
    PRUEFE(kb_karte_lies_staffel(wurzel, &daten, &len) == KB_KARTE_OK);
    static kb_abt_karte_t k;
    PRUEFE(kb_abt_oeffne(&k, daten, len) == KB_ABT_OK);
    PRUEFE(k.n_folgen >= 3);
    uint16_t zweiter = kb_abt_zweiter_druck_satz(&k), hinweis = kb_abt_menue_hinweis_satz(&k);
    PRUEFE(zweiter != KB_ABT_KEIN && hinweis != KB_ABT_KEIN && zweiter != hinweis && zweiter < k.n_stuecke &&
           hinweis < k.n_stuecke && zweiter != kb_abt_menue_satz(&k));
    kb_karte_tag_t tag;
    kb_abt_wissen_t nichts;
    memset(&nichts, 0, sizeof(nichts));

    // Einmal Schwert, dann nichts mehr: Nach der Nachfrage nimmt Kunibert das Schwert, statt abzuwarten. Der Tag zählt.
    fx_neu(SPIELER_WARTE, "1");
    spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
    referenz(&k, 0, &nichts, "100", -1, &ref);
    PRUEFE(ref.weg[0] == KB_ABT_SCHWERT && gleiche_spur() && gleicher_weg(&lauf, &ref));
    PRUEFE(kb_karte_tag_zaehlt(&tag, &lauf) && !tag.niemand_da);
    PRUEFE(in_spur((int)zweiter + 1) == 1); // nach der einen Ansage
    PRUEFE(bed.abgewartet + 1u == ref.n_entscheidungen); // an der ersten Wahl nicht abgewartet, sonst überall
    // Danach der Hinweis auf das Menü, als letztes Stück.
    unsigned n = fx.n_spur;
    PRUEFE(kb_bed_menue_hinweis(&bed, wurzel, &lauf, &tag, false));
    PRUEFE(fx.n_spur == n + 1 && fx.spur[n] == (int)hinweis + 1);
    // Nie bei „alte Tage noch einmal“.
    PRUEFE(!kb_bed_menue_hinweis(&bed, wurzel, &lauf, &tag, true) && fx.n_spur == n + 1);

    // Bestätigt: Danach kommt nach einer Ansage kein „Drück noch einmal“ mehr (Spur wie die Logik).
    fx_neu(SPIELER_WARTE, "11111111111111111111111111111111");
    spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
    referenz(&k, 0, &nichts, "11111111111111111111111111111111", -1, &ref);
    PRUEFE(gleiche_spur() && gleicher_weg(&lauf, &ref) && lauf.bestaetigt && ref.n_entscheidungen >= 2);
    PRUEFE(in_spur((int)zweiter + 1) == 1);

    // Tag 2: auch. Tag 3: nicht mehr.
    fx_neu(SPIELER_WARTE, "1");
    spiele(wurzel, &k, 1, &nichts, LAUT_VOLL, true, &tag);
    PRUEFE(kb_karte_tag_zaehlt(&tag, &lauf) && kb_bed_menue_hinweis(&bed, wurzel, &lauf, &tag, false));
    fx_neu(SPIELER_WARTE, "1");
    spiele(wurzel, &k, 2, &nichts, LAUT_VOLL, true, &tag);
    n = fx.n_spur;
    PRUEFE(kb_karte_tag_zaehlt(&tag, &lauf) && !kb_bed_menue_hinweis(&bed, wurzel, &lauf, &tag, false) && fx.n_spur == n);

    // Niemand hat gedrückt (der Tag zählt nicht) oder es gibt keine Tasten: kein Hinweis.
    fx_neu(SPIELER_KEINER, "");
    spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
    PRUEFE(!kb_karte_tag_zaehlt(&tag, &lauf) && !kb_bed_menue_hinweis(&bed, wurzel, &lauf, &tag, false));
    fx_neu(SPIELER_KEINER, "");
    spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, false, &tag);
    PRUEFE(kb_karte_tag_zaehlt(&tag, &lauf) && !kb_bed_menue_hinweis(&bed, wurzel, &lauf, &tag, false));
    PRUEFE(in_spur((int)zweiter + 1) == 0);
}

/** Kein neuer Tag im Buch (Karte Format 9) und Licht aus, wenn niemand spielt (beides seit 17.12.2026). */
static void teste_ende_und_dunkel(const char *wurzel)
{
    static uint8_t *daten;
    size_t len = 0;
    PRUEFE(kb_karte_lies_staffel(wurzel, &daten, &len) == KB_KARTE_OK);
    static kb_abt_karte_t k;
    PRUEFE(kb_abt_oeffne(&k, daten, len) == KB_ABT_OK);
    PRUEFE(k.n_folgen >= 3);
    uint16_t satz = kb_abt_kein_neuer_tag_satz(&k);
    PRUEFE(satz != KB_ABT_KEIN && satz < k.n_stuecke && satz != kb_abt_menue_satz(&k) &&
           satz != kb_abt_menue_hinweis_satz(&k) && satz != kb_abt_zweiter_druck_satz(&k));
    static kb_abt_stand_t alle, zwei;
    kb_abt_stand_leer(&alle);
    alle.gespielt = (1u << k.n_folgen) - 1u;
    kb_abt_stand_leer(&zwei);
    zwei.gespielt = 3u; // Tag 1 und 2 gespielt, als Nächstes Tag 3
    int folge = -2;

    uint16_t hinweis = kb_abt_menue_hinweis_satz(&k);
    PRUEFE(hinweis != KB_ABT_KEIN && hinweis != satz);

    // Nach der Erzähltaste: der Satz und danach der Hinweis auf das Menü, beide ganz. Die Erzähltaste leuchtet dabei
    // schwach wie ohne neuen Tag, die Wahltasten nicht.
    fx_neu(SPIELER_SKRIPT, "");
    kb_bed_init(&bed, &GERAET, LAUT_VOLL, 3000, 1000, true);
    PRUEFE(kb_bed_kein_neuer_tag(&bed, wurzel, &k, true));
    PRUEFE(fx.n_spur == 2 && fx.spur[0] == satz + 1 && fx.spur[1] == hinweis + 1 && fx.werte_je[0] == STUECK_WERTE &&
           fx.werte_je[1] == STUECK_WERTE && fx.ton_ende_n >= 1);
    PRUEFE(fx.hell_max[0] == 40 && fx.hell_max[1] == 0 && fx.hell_max[2] == 0 && fx.hell_max[3] == 0);

    // Nach „weiter“ im Menü nur der Satz: Der Hinweis schickte das Kind sonst im Kreis zurück ins Menü.
    fx_neu(SPIELER_SKRIPT, "");
    kb_bed_init(&bed, &GERAET, LAUT_VOLL, 3000, 1000, true);
    PRUEFE(kb_bed_kein_neuer_tag(&bed, wurzel, &k, false));
    PRUEFE(fx.n_spur == 1 && fx.spur[0] == satz + 1 && fx.werte_je[0] == STUECK_WERTE);

    // Ein Druck bricht den Satz ab, der Hinweis kommt dann nicht, und der Druck bleibt in der Schlange: Die Bereitschaft
    // danach nimmt ihn sofort (kurz: wieder kein neuer Tag, folge = -1; ein langer Druck öffnete hier das Menü).
    fx_neu(SPIELER_SKRIPT, "");
    kb_bed_init(&bed, &GERAET, LAUT_VOLL, 3000, 1000, true);
    uint32_t t = fx_jetzt(NULL);
    skript(t, 20, 90, KB_BED_ERZAEHL);
    PRUEFE(kb_bed_kein_neuer_tag(&bed, wurzel, &k, true));
    PRUEFE(fx.n_spur == 1 && fx.werte_je[0] > 0 && fx.werte_je[0] < STUECK_WERTE);
    PRUEFE(kb_bed_bereit(&bed, KB_LICHT_NICHTS, wurzel, &k, &alle, -1, 2000, &folge) == KB_BED_NEU && folge == -1);
    PRUEFE(fx_jetzt(NULL) < t + 400 && fx.n_spur == 1);

    // Ein Druck während des Hinweises (auch Schwert) bricht ihn ab und bleibt ebenso in der Schlange.
    fx_neu(SPIELER_SKRIPT, "");
    kb_bed_init(&bed, &GERAET, LAUT_VOLL, 3000, 1000, true);
    t = fx_jetzt(NULL);
    skript(t, 250, 300, KB_BED_SCHWERT);
    PRUEFE(kb_bed_kein_neuer_tag(&bed, wurzel, &k, true));
    PRUEFE(fx.n_spur == 2 && fx.werte_je[0] == STUECK_WERTE && fx.werte_je[1] > 0 && fx.werte_je[1] < STUECK_WERTE);
    PRUEFE(bed.tasten.n != 0);

    // Fehlt die Tondatei des Satzes (Karte vor dem Vertonen), kommt nach der Erzähltaste nur der Hinweis, nach „weiter“
    // nichts (still wie vorher). Ohne Karte und ohne Tasten-Platine (dann gibt es kein Menü) bleibt es still.
    char wav[600], weg[620];
    snprintf(wav, sizeof(wav), "%s/KUNIBERT/T/%03u/%05u.WAV", wurzel, (unsigned)satz / KB_KARTE_TON_JE_ORDNER, (unsigned)satz);
    snprintf(weg, sizeof(weg), "%s.weg", wav);
    PRUEFE(rename(wav, weg) == 0);
    fx_neu(SPIELER_SKRIPT, "");
    kb_bed_init(&bed, &GERAET, LAUT_VOLL, 3000, 1000, true);
    PRUEFE(kb_bed_kein_neuer_tag(&bed, wurzel, &k, true) && fx.n_spur == 1 && fx.spur[0] == hinweis + 1);
    fx_neu(SPIELER_SKRIPT, "");
    kb_bed_init(&bed, &GERAET, LAUT_VOLL, 3000, 1000, true);
    PRUEFE(!kb_bed_kein_neuer_tag(&bed, wurzel, &k, false) && fx.n_spur == 0);
    PRUEFE(rename(weg, wav) == 0);
    static kb_abt_karte_t ohne_karte;
    memset(&ohne_karte, 0, sizeof(ohne_karte));
    PRUEFE(!kb_bed_kein_neuer_tag(&bed, wurzel, &ohne_karte, true) && fx.n_spur == 0);
    kb_bed_init(&bed, &GERAET, LAUT_VOLL, 3000, 1000, false);
    PRUEFE(!kb_bed_kein_neuer_tag(&bed, wurzel, &k, true) && fx.n_spur == 0);

    // Licht aus, wenn niemand spielt: In der Bereitschaft nach dunkel_ms ohne Druck und ohne Ton alle Lichter aus. Ein
    // Druck macht sie gleich wieder an und zählt wie sonst (hier die Laterne: Sie wählt den zuletzt gespielten Tag).
    fx_neu(SPIELER_SKRIPT, "");
    kb_bed_init(&bed, &GERAET, LAUT_VOLL, 3000, 1000, true);
    kb_bed_dunkel_ms(&bed, 60000);
    t = fx_jetzt(NULL);
    skript(t, 90000, 90150, KB_BED_LATERNE);
    skript(t, 92000, 92150, KB_BED_ERZAEHL);
    PRUEFE(kb_bed_bereit(&bed, KB_LICHT_BEREIT, wurzel, &k, &zwei, 2, 0, &folge) == KB_BED_ALT && folge == 1);
    PRUEFE(fx.n_alle_aus == 2 && fx.alle_aus[0] >= t + 60000 && fx.alle_aus[0] <= t + 60040);
    PRUEFE(fx.n_wieder_an == 1 && fx.wieder_an[0] >= t + 90000 && fx.wieder_an[0] <= t + 90040);
    PRUEFE(fx.alle_aus[1] >= t + 92150); // beim Verlassen aus
    PRUEFE(fx.n_spur == 1 && fx.spur[0] == kb_abt_titel(&k, 1) + 1); // der Erzähler nennt den gewählten Tag

    // Ton hält wach: Nach 8 s Erzählen ohne Druck (länger als dunkel_ms) bleibt das Licht an und geht erst dunkel_ms nach
    // dem letzten Ton aus, nicht dunkel_ms nach dem Einschalten.
    fx_neu(SPIELER_SKRIPT, "");
    kb_bed_init(&bed, &GERAET, LAUT_VOLL, 3000, 1000, true);
    kb_bed_dunkel_ms(&bed, 5000);
    static uint16_t viele[40];
    for (unsigned i = 0; i < 40; i++) {
        viele[i] = (uint16_t)i;
    }
    t = fx_jetzt(NULL);
    PRUEFE(kb_bed_spiele_stuecke(&bed, wurzel, viele, 40) == 40 && !bed.dunkel);
    uint32_t still = fx_jetzt(NULL);
    PRUEFE(still >= t + 7900);
    unsigned aus_vorher = fx.n_alle_aus;
    PRUEFE(kb_bed_bereit(&bed, KB_LICHT_BEREIT, wurzel, &k, &zwei, 2, 7000, &folge) == KB_BED_BEREIT_ZEIT);
    PRUEFE(fx.n_alle_aus == aus_vorher + 1 && fx.alle_aus[aus_vorher] >= still + 4960 &&
           fx.alle_aus[aus_vorher] <= still + 5040);

    // Eine Taste, die unten liegen bleibt (das Gerät liegt in der Kiste auf den Tasten), hält nicht wach: dunkel_ms nach
    // dem Druck ist es dunkel, und das Loslassen weckt auch nicht. Drei Tasten zugleich zählen nicht (Hand-Regel).
    fx_neu(SPIELER_SKRIPT, "");
    kb_bed_init(&bed, &GERAET, LAUT_VOLL, 3000, 1000, true);
    kb_bed_dunkel_ms(&bed, 60000);
    t = fx_jetzt(NULL);
    skript(t, 100, 200000, KB_BED_SCHWERT);
    skript(t, 100, 200000, KB_BED_SCHILD);
    skript(t, 100, 200000, KB_BED_LATERNE);
    PRUEFE(kb_bed_bereit(&bed, KB_LICHT_BEREIT, wurzel, &k, &zwei, 2, 250000, &folge) == KB_BED_BEREIT_ZEIT);
    PRUEFE(fx.n_alle_aus >= 1 && fx.alle_aus[0] >= t + 60100 && fx.alle_aus[0] <= t + 60160);
    PRUEFE(fx.n_wieder_an == 0 && fx.zuletzt_an_ms <= t + 60160 && fx.n_spur == 0);

    // An einer Wahl, im Takt und im Menü bleibt das Licht an, auch wenn dunkel_ms kürzer ist als das Warten dort.
    static const kb_licht_art_t nie_dunkel[] = { KB_LICHT_WAHL, KB_LICHT_TAKT, KB_LICHT_MENUE };
    for (unsigned i = 0; i < sizeof(nie_dunkel) / sizeof(nie_dunkel[0]); i++) {
        fx_neu(SPIELER_SKRIPT, "");
        kb_bed_init(&bed, &GERAET, LAUT_VOLL, 3000, 1000, true);
        kb_bed_dunkel_ms(&bed, 1000);
        t = fx_jetzt(NULL);
        PRUEFE(kb_bed_warte_auf_start(&bed, nie_dunkel[i], 3000) == KB_BED_ZEIT);
        PRUEFE(fx.n_alle_aus == 1 && fx.alle_aus[0] >= t + 3000); // erst beim Verlassen aus
    }
    fx_neu(SPIELER_SKRIPT, "");
    kb_bed_init(&bed, &GERAET, LAUT_VOLL, 3000, 1000, true);
    kb_bed_dunkel_ms(&bed, 1000);
    t = fx_jetzt(NULL);
    PRUEFE(kb_bed_warte_auf_start(&bed, KB_LICHT_BEREIT, 3000) == KB_BED_ZEIT);
    PRUEFE(fx.n_alle_aus == 1 && fx.alle_aus[0] >= t + 1000 && fx.alle_aus[0] <= t + 1040);

    // Auch ohne Karte (die Erzähltaste blinkt) wird es dunkel, und das Blinken hört auf; kb_bed_wecken (eine Karte ist
    // da) macht wieder hell.
    fx_neu(SPIELER_SKRIPT, "");
    kb_bed_init(&bed, &GERAET, LAUT_VOLL, 3000, 1000, true);
    kb_bed_dunkel_ms(&bed, 60000);
    uint32_t t0 = fx_jetzt(NULL);
    PRUEFE(kb_bed_warte_auf_start(&bed, KB_LICHT_KEINE_KARTE, 59000) == KB_BED_ZEIT && !bed.dunkel);
    PRUEFE(kb_bed_warte_auf_start(&bed, KB_LICHT_KEINE_KARTE, 2000) == KB_BED_ZEIT && bed.dunkel);
    PRUEFE(fx.zuletzt_an_ms <= t0 + 60040);
    kb_bed_wecken(&bed);
    PRUEFE(!bed.dunkel);
    t = fx_jetzt(NULL);
    fx.n_alle_aus = 0; // das Blinken ging oft aus; nur noch die Bereitschaft zählen (die Uhr läuft weiter)
    PRUEFE(kb_bed_bereit(&bed, KB_LICHT_BEREIT, wurzel, &k, &zwei, 2, 3000, &folge) == KB_BED_BEREIT_ZEIT);
    PRUEFE(fx.n_alle_aus == 1 && fx.alle_aus[0] >= t + 3000); // erst beim Verlassen aus

    // dunkel_ms = 0 (Vorgabe): nie dunkel, auch nach mehr als fünf Minuten nicht.
    fx_neu(SPIELER_SKRIPT, "");
    kb_bed_init(&bed, &GERAET, LAUT_VOLL, 3000, 1000, true);
    t = fx_jetzt(NULL);
    PRUEFE(kb_bed_bereit(&bed, KB_LICHT_BEREIT, wurzel, &k, &zwei, 2, 400000, &folge) == KB_BED_BEREIT_ZEIT);
    PRUEFE(fx.n_alle_aus == 1 && fx.alle_aus[0] >= t + 400000 && !bed.dunkel);
    free(daten);
}

/** Was vor_letztem_fn beim Aufruf gesehen hat. */
static struct {
    unsigned n;
    unsigned spur_n;        /**< so viele Stücke hatten schon begonnen */
    bool zaehlt;            /**< kb_karte_tag_zaehlt(bisher, danach) */
    kb_abt_wissen_t heute;  /**< danach.heute */
    uint16_t folge;
} vl;

static void vor_letztem_fn(void *arg, const kb_abt_lauf_t *danach, const kb_karte_tag_t *bisher)
{
    PRUEFE(arg == &vl);
    vl.n++;
    vl.spur_n = fx.n_spur;
    vl.zaehlt = kb_karte_tag_zaehlt(bisher, danach);
    vl.heute = danach->heute;
    vl.folge = danach->folge;
}

static void spiele_mit_vor_letztem(const char *wurzel, const kb_abt_karte_t *k, uint16_t folge, bool mit_tasten,
                                   kb_karte_tag_t *tag)
{
    memset(&vl, 0, sizeof(vl));
    kb_bed_init(&bed, &GERAET, LAUT_VOLL, 3000, 1000, mit_tasten);
    kb_bed_nachfrage_ms(&bed, 2000);
    kb_bed_vor_letztem(&bed, vor_letztem_fn, &vl);
    kb_abt_wissen_t nichts;
    memset(&nichts, 0, sizeof(nichts));
    kb_abt_beginne(&lauf, k, folge, &nichts, 1, false);
    kb_bed_spiele_tag(&bed, wurzel, &lauf, tag);
}

/**
 * Vor dem letzten Stück (seit 17.12.2026): kb_bed_vor_letztem wird je Tag genau einmal gerufen, bevor das letzte Stück
 * beginnt, mit dem Stand, wie er am Ende ist. Der Tag selbst geht genau so weiter wie ohne. Die Tondateien hat
 * teste_tage geschrieben.
 */
static void teste_vor_letztem(const char *wurzel)
{
    static uint8_t *daten;
    size_t len = 0;
    PRUEFE(kb_karte_lies_staffel(wurzel, &daten, &len) == KB_KARTE_OK);
    static kb_abt_karte_t k;
    PRUEFE(kb_abt_oeffne(&k, daten, len) == KB_ABT_OK);
    kb_karte_tag_t tag;
    kb_abt_wissen_t nichts;
    memset(&nichts, 0, sizeof(nichts));
    for (uint16_t folge = 0; folge < k.n_folgen && folge < 3; folge++) {
        const char *eingaben = folge == 1 ? "3311" : "1";
        fx_neu(SPIELER_WARTE, eingaben);
        spiele_mit_vor_letztem(wurzel, &k, folge, true, &tag);
        PRUEFE(vl.n == 1 && vl.folge == folge);
        PRUEFE(tag.zu_ende && fx.n_spur == vl.spur_n + 1); // danach kam genau ein Stück: das letzte
        PRUEFE(vl.zaehlt && kb_karte_tag_zaehlt(&tag, &lauf));
        PRUEFE(memcmp(&vl.heute, &lauf.heute, sizeof(vl.heute)) == 0); // derselbe Stand wie am Ende
        // Derselbe Weg und dieselben Stücke wie die Logik allein: Der Blick nach vorn ändert den Tag nicht.
        referenz(&k, folge, &nichts, eingaben, -1, &ref);
        PRUEFE(gleiche_spur() && gleicher_weg(&lauf, &ref));
    }
    // Niemand drückt: gerufen wird trotzdem, aber der Tag zählt dann nicht (wie am Ende).
    fx_neu(SPIELER_KEINER, "");
    spiele_mit_vor_letztem(wurzel, &k, 0, true, &tag);
    PRUEFE(vl.n == 1 && !vl.zaehlt && !kb_karte_tag_zaehlt(&tag, &lauf));
    // Ohne Tasten-Platine (Kunibert entscheidet selbst): Der Tag zählt schon vor dem letzten Stück.
    fx_neu(SPIELER_KEINER, "");
    spiele_mit_vor_letztem(wurzel, &k, 0, false, &tag);
    PRUEFE(vl.n == 1 && vl.zaehlt && kb_karte_tag_zaehlt(&tag, &lauf));
    // Ohne Aufruf von kb_bed_vor_letztem: keiner (kb_bed_init setzt nichts).
    memset(&vl, 0, sizeof(vl));
    fx_neu(SPIELER_WARTE, "1");
    spiele(wurzel, &k, 0, &nichts, LAUT_VOLL, true, &tag);
    PRUEFE(vl.n == 0 && kb_karte_tag_zaehlt(&tag, &lauf));
}

/**
 * Vor dem letzten Stück mit einem Takt, dessen Ziele ohne eigenen Absatz enden (Karte <Takt-Ordner>/takt-ende; echte
 * Folgen lässt pruefen.mjs so nicht zu): Während des Takts kann ein Druck den Weg noch ändern. Darum wird dort nicht
 * gerufen; die Firmware speichert dann am Ende. Gerufen wird nie mit einem anderen Stand als dem am Ende.
 */
static void teste_vor_letztem_takt(const char *takt_wurzel)
{
    char wurzel[400];
    snprintf(wurzel, sizeof(wurzel), "%s/takt-ende", takt_wurzel);
    static uint8_t *daten;
    size_t len = 0;
    PRUEFE(kb_karte_lies_staffel(wurzel, &daten, &len) == KB_KARTE_OK);
    static kb_abt_karte_t k;
    if (kb_abt_oeffne(&k, daten, len) != KB_ABT_OK) {
        fprintf(stderr, "%s: STAFFEL.KB lässt sich nicht öffnen\n", wurzel);
        fehler++;
        return;
    }
    schreibe_toene(wurzel, &k);
    kb_karte_tag_t tag;
    // Frage, Klang vorher, ein Stück vorher, Klang Fenster, ein Stück Fenster: Druck bei Stück 0 bis 4, 5 = nie.
    unsigned gerufen = 0, im_takt = 0;
    for (unsigned ziel = 0; ziel <= 5; ziel++) {
        fx_neu(SPIELER_TAKT, "");
        fx.takt_ziel = ziel;
        spiele_mit_vor_letztem(wurzel, &k, 0, true, &tag);
        PRUEFE(tag.zu_ende);
        PRUEFE(vl.n == 0 || memcmp(&vl.heute, &lauf.heute, sizeof(vl.heute)) == 0);
        gerufen += vl.n;
        im_takt += kb_abt_weiss(&lauf.heute, 1u) ? 1u : 0u;
    }
    PRUEFE(gerufen == 0 && im_takt == 2); // nie während des Takts; zweimal im Takt gedrückt (Klang und Stück des Fensters)
    free(daten);
}

/**
 * Das kleine Menü (14.12.2026): Erzähltaste lang im Bereitschaftszustand. Der Erzähler sagt den Satz des Menüs, ein
 * Druck wählt (Schwert weiter, Schild anderes Buch, Laterne gestern noch einmal). Die Tondateien hat teste_tage
 * geschrieben.
 */
static void teste_menue(const char *wurzel)
{
    static uint8_t *daten;
    size_t len = 0;
    PRUEFE(kb_karte_lies_staffel(wurzel, &daten, &len) == KB_KARTE_OK);
    static kb_abt_karte_t k;
    PRUEFE(kb_abt_oeffne(&k, daten, len) == KB_ABT_OK);
    PRUEFE(k.n_folgen >= 3);
    uint16_t satz = kb_abt_menue_satz(&k);
    PRUEFE(satz != KB_ABT_KEIN && satz < k.n_stuecke);
    for (uint8_t b = 1; b <= 3; b++) {
        PRUEFE(satz != kb_abt_buch_satz(&k, b));
    }

    // Das Licht des Menüs: die Tasten der Maske ruhig hell, die Erzähltaste schwach.
    kb_licht_t z = { KB_LICHT_MENUE, 3u, -1, false, 0xFF, 0 };
    uint8_t h[4];
    for (uint32_t ms = 0; ms < 3000; ms += 100) {
        kb_licht_berechne(&z, ms, h);
        PRUEFE(h[0] == 60 && h[1] == 255 && h[2] == 255 && h[3] == 0);
    }
    z.maske = 7u;
    kb_licht_berechne(&z, 0, h);
    PRUEFE(h[3] == 255);

    buecher_aufraeumen(wurzel);
    static kb_abt_stand_t s1, s2, stand, leer;
    kb_abt_stand_leer(&s1);
    kb_abt_stand_leer(&s2);
    kb_abt_stand_leer(&leer);
    s1.gespielt = 3u; // rot: Tag 1 und 2 gespielt
    s2.gespielt = 1u; // blau: Tag 1 gespielt
    PRUEFE(kb_karte_schreibe_stand_buch(wurzel, &k, 1, &s1) == KB_KARTE_OK);
    PRUEFE(kb_karte_schreibe_stand_buch(wurzel, &k, 2, &s2) == KB_KARTE_OK);
    uint8_t buch = 1;
    stand = s1;
    int folge = -2;

    // Öffnen und Schwert: der nächste neue Tag (Tag 3). Schwert, Schild und Laterne leuchten. Ein Druck genügt.
    fx_neu(SPIELER_SKRIPT, "");
    kb_bed_init(&bed, &GERAET, LAUT_VOLL, 3000, 1000, true);
    bed.buch_genannt = true;
    uint32_t t = fx_jetzt(NULL);
    skript(t, 100, 1300, KB_BED_ERZAEHL);
    skript(t, 2500, 2650, KB_BED_SCHWERT);
    PRUEFE(kb_bed_bereit_buecher(&bed, wurzel, &k, &buch, &stand, false, 0, &folge) == KB_BED_NEU);
    PRUEFE(folge == 2 && buch == 1 && stand.gespielt == 3u);
    PRUEFE(kb_bed_weiter_aus_menue(&bed)); // „weiter“ im Menü: ohne neuen Tag dann kein Hinweis aufs Menü (Format 9)
    PRUEFE(fx.n_spur == 1 && fx.spur[0] == satz + 1);
    PRUEFE(fx.hell_max[KB_BED_SCHWERT] == 255 && fx.hell_max[KB_BED_SCHILD] == 255 && fx.hell_max[KB_BED_LATERNE] == 255);
    PRUEFE(fx.aus_ms[KB_BED_SCHILD] >= t + 2500 && fx_jetzt(NULL) >= t + 2500 && fx_jetzt(NULL) < t + 2700);
    PRUEFE(fx.hell[0] == 0 && fx.hell[1] == 0 && fx.hell[2] == 0 && fx.hell[3] == 0); // beim Verlassen aus

    // Schild: das nächste Buch (blau), angesagt wie mit Erzähltaste + Schild, danach wieder bereit. Erst die
    // Erzähltaste startet den Tag (Tag 2 im blauen Buch).
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 100, 1300, KB_BED_ERZAEHL);
    skript(t, 2500, 2600, KB_BED_SCHILD);
    skript(t, 6000, 6150, KB_BED_ERZAEHL);
    PRUEFE(kb_bed_bereit_buecher(&bed, wurzel, &k, &buch, &stand, false, 0, &folge) == KB_BED_NEU);
    PRUEFE(buch == 2 && folge == 1 && stand.gespielt == 1u && kb_karte_lies_buch(wurzel) == 2);
    PRUEFE(!kb_bed_weiter_aus_menue(&bed)); // die Erzähltaste, nicht „weiter“ im Menü
    PRUEFE(fx.n_spur == 3 && fx.spur[0] == satz + 1 && fx.spur[1] == kb_abt_buch_satz(&k, 2) + 1 &&
           fx.spur[2] == kb_abt_titel(&k, 1) + 1);
    PRUEFE(fx_jetzt(NULL) >= t + 6000);

    // Laterne: gestern noch einmal, der zuletzt gespielte Tag dieses Buchs (Tag 1). Der Stand bleibt.
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 100, 1300, KB_BED_ERZAEHL);
    skript(t, 2500, 2600, KB_BED_LATERNE);
    PRUEFE(kb_bed_bereit_buecher(&bed, wurzel, &k, &buch, &stand, false, 0, &folge) == KB_BED_ALT);
    PRUEFE(folge == 0 && buch == 2 && stand.gespielt == 1u && fx.n_spur == 1 && fx_jetzt(NULL) < t + 2700);

    // Noch kein Tag gespielt: Die Laterne bleibt dunkel; ein Druck darauf schließt nur das Menü. Danach ist das Gerät
    // wieder bereit: Die Erzähltaste kurz startet Tag 1.
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 100, 1300, KB_BED_ERZAEHL);
    skript(t, 2500, 2600, KB_BED_LATERNE);
    skript(t, 4000, 4150, KB_BED_ERZAEHL);
    PRUEFE(kb_bed_bereit(&bed, KB_LICHT_BEREIT, wurzel, &k, &leer, 0, 0, &folge) == KB_BED_NEU && folge == 0);
    PRUEFE(fx.n_spur == 1 && fx.hell_max[KB_BED_LATERNE] == 0 && fx.hell_max[KB_BED_SCHWERT] == 255);
    PRUEFE(fx_jetzt(NULL) >= t + 4000);

    // Erzähltaste kurz schließt das Menü, nichts geändert: Danach wählt die Laterne wie sonst einen alten Tag.
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 100, 1300, KB_BED_ERZAEHL);
    skript(t, 2500, 2650, KB_BED_ERZAEHL);
    skript(t, 3500, 3600, KB_BED_LATERNE);
    skript(t, 5000, 5150, KB_BED_ERZAEHL);
    PRUEFE(kb_bed_bereit(&bed, KB_LICHT_BEREIT, wurzel, &k, &s1, 2, 0, &folge) == KB_BED_ALT && folge == 1);
    PRUEFE(fx.n_spur == 2 && fx.spur[0] == satz + 1 && fx.spur[1] == kb_abt_titel(&k, 1) + 1);

    // Ein alter Tag ist gewählt, das Menü geht auf und wieder zu: Der alte Tag bleibt gewählt.
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 100, 250, KB_BED_LATERNE);
    skript(t, 1000, 2200, KB_BED_ERZAEHL);
    skript(t, 3500, 3650, KB_BED_ERZAEHL);
    skript(t, 4500, 4650, KB_BED_ERZAEHL);
    PRUEFE(kb_bed_bereit(&bed, KB_LICHT_BEREIT, wurzel, &k, &s1, 2, 0, &folge) == KB_BED_ALT && folge == 1);
    PRUEFE(fx.n_spur == 2 && fx.spur[0] == kb_abt_titel(&k, 1) + 1 && fx.spur[1] == satz + 1);

    // Zeit: Das Menü bleibt KB_BED_MENUE_MS nach dem Satz offen. Kurz davor wählt Schwert noch ...
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 100, 1300, KB_BED_ERZAEHL);
    skript(t, 11000, 11150, KB_BED_SCHWERT);
    PRUEFE(kb_bed_bereit(&bed, KB_LICHT_BEREIT, wurzel, &k, &s1, 2, 0, &folge) == KB_BED_NEU && folge == 2);
    PRUEFE(fx_jetzt(NULL) >= t + 11000 && fx_jetzt(NULL) < t + 11200);
    // ... danach ist es zu, ohne Ton, und die Laterne wählt wie sonst einen alten Tag.
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 100, 1300, KB_BED_ERZAEHL);
    skript(t, 12500, 12600, KB_BED_LATERNE);
    skript(t, 14000, 14150, KB_BED_ERZAEHL);
    PRUEFE(kb_bed_bereit(&bed, KB_LICHT_BEREIT, wurzel, &k, &s1, 2, 0, &folge) == KB_BED_ALT && folge == 1);
    PRUEFE(fx.n_spur == 2 && fx.spur[0] == satz + 1 && fx.spur[1] == kb_abt_titel(&k, 1) + 1);
    PRUEFE(fx.aus_ms[KB_BED_SCHWERT] >= t + 11300 && fx.aus_ms[KB_BED_SCHWERT] < t + 12000); // Menü-Licht aus

    // Lautstärke geht im Menü (Erzähltaste halten, zweimal Schwert: zwei Stufen leiser, mit Pieps) und schließt es
    // nicht; danach wählt Schwert.
    fx_neu(SPIELER_SKRIPT, "");
    kb_bed_init(&bed, &GERAET, LAUT_VOLL, 3000, 1000, true); // voll: Nur so erkennt der Ersatz den Anfang eines Stücks
    t = fx_jetzt(NULL);
    skript(t, 100, 1300, KB_BED_ERZAEHL);
    skript(t, 2500, 3500, KB_BED_ERZAEHL);
    skript(t, 2700, 2800, KB_BED_SCHWERT);
    skript(t, 3000, 3100, KB_BED_SCHWERT);
    skript(t, 4500, 4650, KB_BED_SCHWERT);
    PRUEFE(kb_bed_bereit(&bed, KB_LICHT_BEREIT, wurzel, &k, &s1, 2, 0, &folge) == KB_BED_NEU && folge == 2);
    PRUEFE(kb_bed_stufe(&bed) == 8 && fx.n_spur == 1 && fx.ton_werte >= (long)(2 * KB_BED_PIEPS_WERTE));
    PRUEFE(fx_jetzt(NULL) >= t + 4500 && fx_jetzt(NULL) < t + 4700);

    // Außerhalb der Bereitschaft öffnet „lang“ kein Menü: Beim Warten auf den Start startet es wie bisher.
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    skript(t, 100, 1300, KB_BED_ERZAEHL);
    PRUEFE(kb_bed_warte_auf_start(&bed, KB_LICHT_BEREIT, 5000) == KB_BED_START && fx.n_spur == 0);
    buecher_aufraeumen(wurzel);
    free(daten);
}

static void teste_start(void)
{
    // Ohne Druck: Die Zeit läuft ab, die Erzähltaste atmet.
    fx_neu(SPIELER_SKRIPT, "");
    kb_bed_init(&bed, &GERAET, (kb_bed_laut_t){ 5, 1, 8 }, 3000, 1000, true);
    PRUEFE(kb_bed_warte_auf_start(&bed, KB_LICHT_BEREIT, 2000) == KB_BED_ZEIT);
    PRUEFE(fx.licht_n > 20 && fx.ton_werte == 0);
    PRUEFE(fx.hell[0] == 0); // beim Verlassen aus

    // Erzähltaste kurz: Start. Eine Wahltaste bewirkt nichts.
    fx_neu(SPIELER_SKRIPT, "");
    uint32_t t = fx_jetzt(NULL);
    fx.skript[0].von = t + 100; fx.skript[0].bis = t + 300; fx.skript[0].maske = 1u << KB_BED_SCHWERT;
    fx.skript[1].von = t + 500; fx.skript[1].bis = t + 650; fx.skript[1].maske = 1u << KB_BED_ERZAEHL;
    fx.skript_n = 2;
    PRUEFE(kb_bed_warte_auf_start(&bed, KB_LICHT_BEREIT, 0) == KB_BED_START);
    PRUEFE(fx_jetzt(NULL) >= t + 650 && fx_jetzt(NULL) < t + 800);

    // Lautstärke: Pieps in der neuen Stufe, danach schweigt der Verstärker; das Loslassen startet nichts.
    fx_neu(SPIELER_SKRIPT, "");
    kb_bed_init(&bed, &GERAET, (kb_bed_laut_t){ 5, 1, 8 }, 3000, 1000, true);
    t = fx_jetzt(NULL);
    fx.skript[0].von = t + 100; fx.skript[0].bis = t + 1000; fx.skript[0].maske = 1u << KB_BED_ERZAEHL;
    fx.skript[1].von = t + 300; fx.skript[1].bis = t + 400; fx.skript[1].maske = 1u << KB_BED_LATERNE;
    fx.skript_n = 2;
    PRUEFE(kb_bed_warte_auf_start(&bed, KB_LICHT_BEREIT, 3000) == KB_BED_ZEIT);
    PRUEFE(kb_bed_stufe(&bed) == 6);
    PRUEFE(fx.ton_werte == (long)KB_BED_PIEPS_WERTE && fx.ton_ende_n == 1);
    static int16_t ton6[KB_BED_PIEPS_WERTE];
    int16_t hoechst6 = 0;
    kb_bed_pieps(ton6, KB_BED_PIEPS_WERTE, 0, 6); // der Ton der neuen Stufe, in der neuen Stufe
    kb_ton_stelle_leiser(ton6, KB_BED_PIEPS_WERTE, 6);
    for (size_t i = 0; i < KB_BED_PIEPS_WERTE; i++) {
        hoechst6 = abs(ton6[i]) > hoechst6 ? (int16_t)abs(ton6[i]) : hoechst6;
    }
    PRUEFE(fx.groesster == hoechst6);

    // Schnell hintereinander lauter: Der zweite und dritte Druck fallen in den Ton des ersten und gehen nicht verloren.
    // Die Laterne blitzt dabei gleich, nicht erst nach dem Ton.
    fx_neu(SPIELER_SKRIPT, "");
    kb_bed_init(&bed, &GERAET, (kb_bed_laut_t){ 5, 1, 9 }, 3000, 1000, true);
    t = fx_jetzt(NULL);
    fx.skript[0].von = t + 100; fx.skript[0].bis = t + 1000; fx.skript[0].maske = 1u << KB_BED_ERZAEHL;
    for (unsigned i = 0; i < 3; i++) {
        fx.skript[i + 1].von = t + 300 + 130 * i;
        fx.skript[i + 1].bis = t + 365 + 130 * i;
        fx.skript[i + 1].maske = 1u << KB_BED_LATERNE;
    }
    fx.skript_n = 4;
    PRUEFE(kb_bed_warte_auf_start(&bed, KB_LICHT_BEREIT, 3000) == KB_BED_ZEIT);
    PRUEFE(kb_bed_stufe(&bed) == 8 && fx.ton_werte == 3 * (long)KB_BED_PIEPS_WERTE);
    PRUEFE(fx.hell_max[3] == 255);

    // Keine Karte: Erzähltaste blinkt.
    fx_neu(SPIELER_SKRIPT, "");
    kb_bed_init(&bed, &GERAET, (kb_bed_laut_t){ 5, 1, 8 }, 3000, 1000, false);
    unsigned an = 0;
    for (unsigned i = 0; i < 10; i++) {
        kb_bed_warte_auf_start(&bed, KB_LICHT_KEINE_KARTE, 200);
        an += fx.licht_n;
    }
    PRUEFE(an >= 20);

    // Ohne Tasten-Platine zählt die eingebaute Taste (Bit 0) als Erzähltaste.
    fx_neu(SPIELER_SKRIPT, "");
    t = fx_jetzt(NULL);
    fx.skript[0].von = t + 100; fx.skript[0].bis = t + 300; fx.skript[0].maske = 1u << KB_BED_ERZAEHL;
    fx.skript_n = 1;
    PRUEFE(kb_bed_warte_auf_start(&bed, KB_LICHT_BEREIT, 2000) == KB_BED_START);
}

// --- Kopfhörer (Wunsch „Kopfhörer im Bett“, 14.12.2026) ---

static struct {
    uint32_t t;
    bool kopf;
    uint32_t lauter_ab; /**< ab hier: Erzähltaste gehalten, Laterne kurz gedrückt (lauter), 0 = nie */
} kh;

static uint32_t kh_jetzt(void *arg) { (void)arg; return kh.t; }
static void kh_schlafe(void *arg, uint32_t ms) { (void)arg; kh.t += ms; }
static bool kh_ton(void *arg, const int16_t *w, size_t n) { (void)arg; (void)w; kh.t += (uint32_t)(n * 1000u / 24000u) + 1u; return true; }
static void kh_ton_ende(void *arg) { (void)arg; }
static void kh_licht(void *arg, const uint8_t hell[4]) { (void)arg; (void)hell; }
static bool kh_kopf(void *arg) { (void)arg; return kh.kopf; }
static uint8_t kh_tasten(void *arg)
{
    (void)arg;
    if (kh.lauter_ab == 0 || kh.t < kh.lauter_ab || kh.t >= kh.lauter_ab + 400u) {
        return 0;
    }
    uint32_t d = kh.t - kh.lauter_ab;
    uint8_t roh = 1u << KB_BED_ERZAEHL;
    if (d >= 100u && d < 200u) {
        roh |= 1u << KB_BED_LATERNE;
    }
    return roh;
}
static const kb_bed_geraet_t KH_GERAET = { NULL, kh_ton, kh_ton_ende, kh_jetzt, kh_tasten, kh_licht, kh_schlafe, kh_kopf };
static const kb_bed_geraet_t KH_OHNE = { NULL, kh_ton, kh_ton_ende, kh_jetzt, kh_tasten, kh_licht, kh_schlafe, NULL };

/** Wartet max_ms in Bereitschaft (fragt Tasten und Kopfhörer ab); auf Wunsch mit einem Druck „lauter“. */
static void kh_warte(kb_bed_t *b, uint32_t max_ms, bool lauter)
{
    kh.lauter_ab = lauter ? kh.t + 50u : 0;
    kb_bed_warte_auf_start(b, KB_LICHT_BEREIT, max_ms);
    kh.lauter_ab = 0;
}

static void teste_kopfhoerer(void)
{
    kb_bed_t b;
    memset(&kh, 0, sizeof(kh));
    kh.t = 1;
    kb_bed_init(&b, &KH_GERAET, (kb_bed_laut_t){ 8, 1, 10 }, 10000u, 1000u, true);
    PRUEFE(b.kopf_max == 10); // ohne Angabe keine eigene Grenze
    kb_bed_kopfhoerer_max(&b, 14);
    PRUEFE(b.kopf_max == 10); // nie über laut.max
    kb_bed_kopfhoerer_max(&b, 4);
    kh_warte(&b, 200u, false);
    PRUEFE(kb_bed_stufe(&b) == 8); // ohne Kopfhörer wie vorher

    kh.kopf = true;
    kh_warte(&b, 200u, false);
    PRUEFE(kb_bed_stufe(&b) == 4); // eingesteckt: sofort leiser
    kh_warte(&b, 800u, true);
    PRUEFE(kb_bed_stufe(&b) == 4); // „lauter“ geht nicht über die Grenze
    PRUEFE(b.laut.stufe == 4);

    kh.kopf = false;
    kh_warte(&b, 200u, false);
    PRUEFE(kb_bed_stufe(&b) == 4); // herausgezogen: nicht plötzlich lauter
    kh_warte(&b, 800u, true);
    PRUEFE(kb_bed_stufe(&b) == 5); // ohne Kopfhörer geht es wieder lauter

    kb_bed_t c; // ein Gerät ohne Buchse mit Schalter: alles wie bisher
    kb_bed_init(&c, &KH_OHNE, (kb_bed_laut_t){ 8, 1, 10 }, 10000u, 1000u, true);
    kb_bed_kopfhoerer_max(&c, 4);
    kh.kopf = true;
    kh_warte(&c, 200u, false);
    PRUEFE(kb_bed_stufe(&c) == 8);
}

int main(int argc, char **argv)
{
    if (argc != 3) {
        fprintf(stderr, "Aufruf: %s <Karten-Ordner mit der Staffel> <Karten-Ordner mit der Takt-Karte>\n", argv[0]);
        return 2;
    }
    teste_seesaw();
    teste_tasten();
    teste_laut();
    teste_licht();
    teste_pieps();
    teste_start();
    teste_kopfhoerer();
    teste_tage(argv[1]);
    teste_bereit(argv[1]);
    teste_buecher(argv[1]);
    teste_buch_nach_einschalten(argv[1]);
    teste_menue(argv[1]);
    teste_hilfen(argv[1]);
    teste_ende_und_dunkel(argv[1]);
    teste_vor_letztem(argv[1]);
    teste_tastenklang(argv[1], argv[2]);
    teste_abend(argv[1]);
    teste_unlesbar(argv[1]);
    teste_takt(argv[2]);
    teste_format5(argv[2]);
    teste_vor_letztem_takt(argv[2]);
    if (fehler != 0) {
        fprintf(stderr, "%d Prüfungen gescheitert\n", fehler);
        return 1;
    }
    printf("Bedienung (Teil 4): Tasten-Platine, Tasten, Licht, Lautstärke, Pieps und ganze Tage mit Tasten in Ordnung.\n");
    return 0;
}
