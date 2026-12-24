// Rechner-Test für kb_karte.c mit einer echten Karte (gebaut von abenteuer/karte.mjs). Der Test bekommt den ORDNER
// der Karte und schreibt seine kleinen Tondateien und Stand-Dateien selbst hinein (nie Tondateien ins Repo):
//   node abenteuer/karte.mjs --mit-entwuerfen --nur-daten --ziel /tmp/kb_karte2
//   cc -std=c11 -Wall -Wextra -Werror -pedantic -fsanitize=address,undefined -DKB_KARTE_UMBENENNEN=kb_test_umbenennen
//     -I firmware/esp32-s3/main -o /tmp/kb_kartentest
//     firmware/esp32-s3/test/test_karte.c firmware/esp32-s3/main/kb_karte.c firmware/esp32-s3/main/kb_abenteuer.c
//   /tmp/kb_kartentest /tmp/kb_karte2
// Prüft: Staffel lesen, Stand sicher schreiben und nach jedem denkbaren Stromausfall richtig lesen, Entwurfs-Sperre,
// WAV-Kopf, Lautstärke, Abspielen Block für Block und einen ganzen Tag ohne Tasten. Läuft beliebig oft auf
// demselben Ordner (räumt vorher auf). Der Test selbst darf POSIX benutzen (mkdir), kb_karte.c nicht.
#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>

#include "kb_karte.h"
#include "karte_format5.h"

static int fehler;
#define PRUEFE(bedingung)                                                  \
    do {                                                                   \
        if (!(bedingung)) {                                                \
            printf("FEHLER %s:%d: %s\n", __FILE__, __LINE__, #bedingung);  \
            fehler++;                                                      \
        }                                                                  \
    } while (0)

static const char *ordner;

// Umbenennen wie FAT: Gibt es das Ziel schon, scheitert es (Linux würde es überschreiben). kb_karte.c benutzt
// diese Fassung, wenn der Test mit -DKB_KARTE_UMBENENNEN=kb_test_umbenennen gebaut ist.
static unsigned umbenannt;
static unsigned lehnt_ab;    /**< so viele Male nimmt die Karte das Umbenennen noch nicht an */
static unsigned meldet_nur;  /**< so viele Male klappt es, und die Karte meldet trotzdem einen Fehler */
int kb_test_umbenennen(const char *alt, const char *neu);
int kb_test_umbenennen(const char *alt, const char *neu)
{
    struct stat st;
    umbenannt++;
    if (lstat(neu, &st) == 0) {
        errno = EEXIST;
        return -1;
    }
    if (lehnt_ab > 0) {
        lehnt_ab--;
        errno = EIO;
        return -1;
    }
    int ergebnis = rename(alt, neu);
    if (ergebnis == 0 && meldet_nur > 0) {
        meldet_nur--;
        errno = EIO;
        return -1;
    }
    return ergebnis;
}

/** "<ordner>/KUNIBERT/<name>" in einen festen Puffer (reihum einer von vier: nur kurz benutzen, nicht aufheben). */
static const char *auf_karte(const char *name)
{
    static char puffer[4][512];
    static unsigned i;
    char *aus = puffer[i++ % 4];
    int n = snprintf(aus, sizeof(puffer[0]), "%s/KUNIBERT/%s", ordner, name);
    if (n <= 0 || (size_t)n >= sizeof(puffer[0])) {
        fprintf(stderr, "Ordner zu lang\n");
        exit(2);
    }
    return aus;
}

static void schreibe(const char *name, const void *daten, size_t len)
{
    FILE *f = fopen(name, "wb");
    if (f == NULL || fwrite(daten, 1, len, f) != len || fclose(f) != 0) {
        fprintf(stderr, "Konnte %s nicht schreiben\n", name);
        exit(2);
    }
}

static void schreibe_text(const char *name, const char *text)
{
    schreibe(name, text, strlen(text));
}

static bool gibt_es(const char *name)
{
    struct stat st;
    return stat(name, &st) == 0;
}

static bool ist_ordner(const char *name)
{
    struct stat st;
    return stat(name, &st) == 0 && S_ISDIR(st.st_mode);
}

/** Liest eine kleine Datei als Text; "" wenn sie fehlt. */
static const char *inhalt(const char *name)
{
    static char text[1 << 17];
    text[0] = '\0';
    FILE *f = fopen(name, "rb");
    if (f != NULL) {
        size_t n = fread(text, 1, sizeof(text) - 1, f);
        text[n] = '\0';
        fclose(f);
    }
    return text;
}

static void ordner_anlegen(const char *name)
{
    if (mkdir(name, 0755) != 0 && errno != EEXIST) {
        fprintf(stderr, "Konnte Ordner %s nicht anlegen\n", name);
        exit(2);
    }
}

// --- Tondateien, im Test erzeugt ---

/** Abtastwert i einer Testdatei: über den ganzen Bereich verstreut, auch −32768 und 32767 kommen vor. */
static int16_t wert(uint32_t start, size_t i)
{
    uint32_t u = (start + (uint32_t)i * 2654435761u) & 0xFFFFu;
    return (int16_t)((int32_t)u - 32768);
}

static void kopf(uint8_t *k, uint32_t daten, uint32_t rate, uint16_t kanaele, uint16_t bits, uint16_t art)
{
    memset(k, 0, KB_TON_KOPF);
    memcpy(k, "RIFF", 4);
    uint32_t riff = 36 + daten;
    for (int i = 0; i < 4; i++) {
        k[4 + i] = (uint8_t)(riff >> (8 * i));
        k[24 + i] = (uint8_t)(rate >> (8 * i));
        k[28 + i] = (uint8_t)((rate * 2u * kanaele) >> (8 * i));
        k[40 + i] = (uint8_t)(daten >> (8 * i));
    }
    memcpy(k + 8, "WAVEfmt ", 8);
    k[16] = 16;
    k[20] = (uint8_t)art;
    k[22] = (uint8_t)kanaele;
    k[32] = (uint8_t)(2 * kanaele);
    k[34] = (uint8_t)bits;
    memcpy(k + 36, "data", 4);
}

/** Eine Tondatei: Kopf sagt "angesagt" Byte an, dahinter n Abtastwerte (niedriges Byte zuerst) und ein Rest-Byte. */
static void wav_datei(const char *name, uint32_t angesagt, size_t n, uint32_t start, uint32_t rate, uint16_t kanaele,
                      bool rest_byte)
{
    size_t len = KB_TON_KOPF + 2 * n + (rest_byte ? 1 : 0);
    uint8_t *d = malloc(len);
    kopf(d, angesagt, rate, kanaele, 16, 1);
    for (size_t i = 0; i < n; i++) {
        uint16_t u = (uint16_t)wert(start, i);
        d[KB_TON_KOPF + 2 * i] = (uint8_t)(u & 0xFFu);
        d[KB_TON_KOPF + 2 * i + 1] = (uint8_t)(u >> 8);
    }
    if (rest_byte) {
        d[len - 1] = 0x7F;
    }
    schreibe(name, d, len);
    free(d);
}

static const char *ton_name(bool klang, unsigned nummer)
{
    char name[40];
    // Karte Format 10: je KB_KARTE_TON_JE_ORDNER Dateien ein Unterordner. Die Karte von karte.mjs hat nur die Unterordner
    // ihrer eigenen Stücke; der Test legt Dateien mit hohen Nummern dazu.
    char unter[600];
    snprintf(unter, sizeof(unter), "%s/KUNIBERT/%s/%03u", ordner, klang ? "K" : "T", nummer / KB_KARTE_TON_JE_ORDNER);
    ordner_anlegen(unter);
    snprintf(name, sizeof(name), "%s/%03u/%05u.WAV", klang ? "K" : "T", nummer / KB_KARTE_TON_JE_ORDNER, nummer);
    return auf_karte(name);
}

typedef struct {
    size_t n;
    size_t bloecke;
    size_t groesster;
    size_t abbruch_nach; /**< nach so vielen Blöcken false (0 = nie) */
    uint32_t start;
    uint8_t stufe;
    bool vergleiche;
    bool falsch;
} sammler_t;

static bool sammle(void *arg, const int16_t *werte, size_t n)
{
    sammler_t *s = arg;
    s->bloecke++;
    if (n > s->groesster) {
        s->groesster = n;
    }
    for (size_t i = 0; s->vergleiche && i < n; i++) {
        int32_t soll = (int32_t)wert(s->start, s->n + i) * (int32_t)kb_ton_laut_faktor(s->stufe) / 32768;
        if (werte[i] != (int16_t)soll) {
            s->falsch = true;
        }
    }
    s->n += n;
    return s->abbruch_nach == 0 || s->bloecke < s->abbruch_nach;
}

static sammler_t sammler(uint32_t start, uint8_t stufe)
{
    sammler_t s;
    memset(&s, 0, sizeof(s));
    s.start = start;
    s.stufe = stufe;
    s.vergleiche = true;
    return s;
}

// --- Kleine Karten, im Test gebaut (Entwurfs-Sperre, großer Stand, Kreis) ---

static void w16(uint8_t *d, size_t o, uint32_t v)
{
    d[o] = (uint8_t)v;
    d[o + 1] = (uint8_t)(v >> 8);
}

static void w32(uint8_t *d, size_t o, uint32_t v)
{
    w16(d, o, v & 0xFFFFu);
    w16(d, o + 2, v >> 16);
}

/**
 * Eine Karte mit n_folgen Folgen zu je einem Knoten. frei[f] sagt, ob Folge f freigegeben ist. Mit kreis hat die
 * erste Folge einen Knoten "weiter" mit einem Tonstück, der auf sich selbst zeigt; sonst ist jeder Knoten ein Ende.
 * Kennungen haben 47 Zeichen, Wörter 23: So wird der Stand groß.
 */
static uint8_t *baue_karte(uint16_t n_folgen, uint16_t n_woerter, const bool *frei, bool kreis, size_t *len)
{
    const size_t knoten = kreis ? 12 : 4;
    size_t woerter = 16 + 28 + 4u * n_folgen; // seit Format 9 vierzehn feste Sätze
    size_t staffeln = woerter + 24u * n_woerter; // dahinter die Tabelle der Staffeln: eine einzige, ohne letzten Versuch,
    size_t anfang = staffeln + 2 + 10;           // ohne Mitgebrachtes, ohne Behaltenes und ohne Dinge für „dabei“ (Format 12)
    size_t je_folge = 56 + 4 + knoten;
    *len = anfang + je_folge * n_folgen;
    uint8_t *d = calloc(1, *len);
    memcpy(d, "KBA1", 4);
    w16(d, 4, KB_ABT_FORMAT);
    w16(d, 6, n_folgen);
    w16(d, 8, n_woerter);
    w16(d, 10, 1); // ein Tonstück
    w16(d, 12, 0);
    w16(d, 14, 14); // alle vierzehn festen Sätze sind Tonstück 0
    for (uint16_t w = 0; w < n_woerter; w++) {
        snprintf((char *)d + woerter + 24u * w, 24, "wort-%03u-abcdefghijklmn", (unsigned)(w % 1000u));
    }
    w16(d, staffeln, 1);
    w16(d, staffeln + 2, n_folgen);
    w16(d, staffeln + 4, KB_ABT_KEIN);
    for (uint16_t f = 0; f < n_folgen; f++) {
        size_t o = anfang + je_folge * f;
        w32(d, 44 + 4u * f, (uint32_t)o);
        snprintf((char *)d + o, 48, "%03u-eine-sehr-lange-kennung-fuer-den-test-xxxxx", (unsigned)(f % 1000u));
        w16(d, o + 48, 1);
        w16(d, o + 50, 0);
        d[o + 52] = frei[f] ? 1 : 0; // dahinter (Format 6): kein Rückblick, Titel = Tonstück 0
        w32(d, o + 56, (uint32_t)(o + 60));
        uint8_t *k = d + o + 60;
        if (kreis && f == 0) {
            k[0] = 0; // weiter
            k[1] = 1; // ein Absatz
            k[3] = 1; // ein Weg
            k[4] = 0; // ohne Bedingung
            w16(k, 5, KB_ABT_KEIN);
            k[7] = 1;
            w16(k, 8, 0);  // Tonstück 0
            w16(k, 10, 0); // weiter zu sich selbst
        } else {
            k[0] = 3; // Ende
        }
    }
    return d;
}

// --- Wie viele Schritte brauchen die echten Folgen? ---

static unsigned hoechste_schritte;
static unsigned long erkundete_wege;
static unsigned wege_mit_fehler;

/** Geht von "start" aus jeden Weg: an jeder Wahl jede leuchtende Taste (zweimal) und "niemand drückt" (zweimal). */
static void erkunde(const kb_abt_lauf_t *start, unsigned schritte)
{
    kb_abt_lauf_t l = *start;
    for (;;) {
        kb_abt_schritt_t s = kb_abt_naechstes(&l);
        schritte++;
        if (s.art == KB_ABT_ENDE || l.fehler || schritte > 100000) {
            if (schritte > hoechste_schritte) {
                hoechste_schritte = schritte;
            }
            erkundete_wege++;
            if (s.art != KB_ABT_ENDE || l.fehler) {
                wege_mit_fehler++;
            }
            return;
        }
        if (s.art != KB_ABT_WARTE) {
            continue;
        }
        if (s.vorgemerkt >= 0) {
            kb_abt_taste(&l, (uint8_t)s.vorgemerkt); // zweiter Druck entscheidet
            continue;
        }
        if (l.still == 0) {
            for (uint8_t t = 0; t < KB_ABT_TASTEN; t++) {
                if ((s.tasten >> t) & 1u) {
                    kb_abt_lauf_t mit_taste = l;
                    kb_abt_taste(&mit_taste, t);
                    erkunde(&mit_taste, schritte);
                }
            }
        }
        kb_abt_niemand(&l);
    }
}

static void miss_schritte(const kb_abt_karte_t *k)
{
    kb_abt_wissen_t nichts;
    kb_abt_wissen_t alles;
    memset(&nichts, 0, sizeof(nichts));
    memset(&alles, 0xFF, sizeof(alles)); // mehr Wissen, als es je gibt: mehr Absätze, eher zu viele Schritte
    static kb_abt_lauf_t l;
    for (uint16_t f = 0; f < k->n_folgen; f++) {
        for (int v = 0; v < 2; v++) {
            for (uint8_t spieler = 1; spieler <= 3; spieler += 2) {
                for (int nacht = 0; nacht < 2; nacht++) {
                    PRUEFE(kb_abt_beginne(&l, k, f, v ? &alles : &nichts, spieler, nacht == 1));
                    erkunde(&l, 0);
                }
            }
        }
    }
}

// --- Aufräumen, damit der Test beliebig oft auf demselben Ordner läuft ---

static void aufraeumen(const kb_abt_karte_t *k)
{
    remove(auf_karte(KB_KARTE_STAND_ORDNER "/STAND.TXT/x"));
    remove(auf_karte(KB_KARTE_STAND_ORDNER "/STAND.NEU/x"));
    remove(auf_karte(KB_KARTE_STAND_ORDNER "/STAND.TXT"));
    remove(auf_karte(KB_KARTE_STAND_ORDNER "/STAND.NEU"));
    remove(auf_karte(KB_KARTE_STAND_ORDNER "/STAND2.TXT"));
    remove(auf_karte(KB_KARTE_STAND_ORDNER "/STAND2.NEU"));
    remove(auf_karte(KB_KARTE_STAND_ORDNER "/STAND3.TXT"));
    remove(auf_karte(KB_KARTE_STAND_ORDNER "/STAND3.NEU"));
    remove(auf_karte(KB_KARTE_STAND_ORDNER "/BUCH.TXT"));
    for (int klang = 0; klang < 2; klang++) {
        unsigned n = klang ? k->n_klaenge : k->n_stuecke;
        for (unsigned i = 0; i < n; i++) {
            remove(ton_name(klang == 1, i));
        }
        for (unsigned i = 60000; i < 60020; i++) {
            remove(ton_name(klang == 1, i));
        }
    }
}

static void stand_gleich(const kb_abt_stand_t *a, const kb_abt_stand_t *b, int zeile)
{
    if (memcmp(a, b, sizeof(*a)) != 0) {
        printf("FEHLER %s:%d: Stand ist nicht derselbe\n", __FILE__, zeile);
        fehler++;
    }
}
#define STAND_GLEICH(a, b) stand_gleich((a), (b), __LINE__)

int main(int argc, char **argv)
{
    if (argc != 2) {
        fprintf(stderr, "Aufruf: %s <Ordner der Karte, darin KUNIBERT/STAFFEL.KB>\n", argv[0]);
        return 2;
    }
    // Im Ordner der Karte arbeiten: So bleiben alle Wurzeln kurz, auch wenn der Ordner selbst lang ist.
    if (chdir(argv[1]) != 0) {
        fprintf(stderr, "Ordner fehlt: %s\n", argv[1]);
        return 2;
    }
    ordner = ".";
#ifndef KB_KARTE_UMBENENNEN
    fprintf(stderr, "Test ohne -DKB_KARTE_UMBENENNEN=kb_test_umbenennen gebaut: so prüft er nicht, ob kb_karte.c auf FAT "
                    "vor dem Umbenennen löscht. Bitte mit dem Schalter bauen.\n");
    return 2;
#endif

    // --- Staffel ---
    uint8_t *daten = NULL;
    size_t len = 0;
    kb_karte_fehler_t gelesen_staffel = kb_karte_lies_staffel(ordner, &daten, &len);
    if (gelesen_staffel != KB_KARTE_OK) {
        fprintf(stderr, "Karte nicht lesbar (Fehler %d): %s/KUNIBERT/STAFFEL.KB (erst abenteuer/karte.mjs)\n",
                (int)gelesen_staffel, argv[1]);
        return 2;
    }
    static kb_abt_karte_t karte;
    PRUEFE(kb_abt_oeffne(&karte, daten, len) == KB_ABT_OK);
    PRUEFE(karte.n_folgen >= 1 && karte.n_stuecke > 0);
    aufraeumen(&karte);

    static uint8_t platzhalter;
    uint8_t *nichts = &platzhalter;
    size_t nichts_len = 1;
    char weg[512];
    snprintf(weg, sizeof(weg), "%s/gibt-es-nicht", ordner);
    PRUEFE(kb_karte_lies_staffel(weg, &nichts, &nichts_len) == KB_KARTE_FEHLT && nichts == NULL && nichts_len == 0);
    char lang[KB_KARTE_WURZEL_MAX + 2];
    memset(lang, 'a', sizeof(lang) - 1);
    lang[sizeof(lang) - 1] = '\0';
    PRUEFE(kb_karte_lies_staffel(lang, &nichts, &nichts_len) == KB_KARTE_PFAD && nichts == NULL);
    lang[KB_KARTE_WURZEL_MAX] = '\0'; // genau so lang wie erlaubt: kein Pfad-Fehler, die Karte fehlt nur
    PRUEFE(kb_karte_lies_staffel(lang, &nichts, &nichts_len) == KB_KARTE_FEHLT);
    char leer[512];
    char name[600];
    snprintf(leer, sizeof(leer), "%s/leer", ordner);
    ordner_anlegen(leer);
    snprintf(name, sizeof(name), "%s/KUNIBERT", leer);
    ordner_anlegen(name);
    snprintf(name, sizeof(name), "%s/KUNIBERT/STAFFEL.KB", leer);
    schreibe(name, "", 0);
    PRUEFE(kb_karte_lies_staffel(leer, &nichts, &nichts_len) == KB_KARTE_GROESSE && nichts == NULL);
    uint8_t *riesig = calloc(1, KB_KARTE_STAFFEL_MAX + 1);
    schreibe(name, riesig, KB_KARTE_STAFFEL_MAX + 1);
    PRUEFE(kb_karte_lies_staffel(leer, &nichts, &nichts_len) == KB_KARTE_GROESSE && nichts == NULL);
    schreibe(name, riesig, KB_KARTE_STAFFEL_MAX); // genau an der Grenze: wird gelesen (und von kb_abt_oeffne abgelehnt)
    PRUEFE(kb_karte_lies_staffel(leer, &nichts, &nichts_len) == KB_KARTE_OK && nichts_len == KB_KARTE_STAFFEL_MAX);
    if (nichts_len == KB_KARTE_STAFFEL_MAX) {
        static kb_abt_karte_t keine;
        PRUEFE(kb_abt_oeffne(&keine, nichts, nichts_len) == KB_ABT_KEINE_KARTE);
        free(nichts);
    }
    free(riesig);
    remove(name);

    // --- Stand: leer, schreiben, lesen ---
    static kb_abt_stand_t stand, gelesen, leerer;
    kb_abt_stand_leer(&leerer);
    gelesen.gespielt = 7;
    PRUEFE(kb_karte_lies_stand(ordner, &karte, &gelesen) == KB_KARTE_OK);
    STAND_GLEICH(&gelesen, &leerer);
    PRUEFE(kb_karte_schreibe_stand(ordner, &karte, &leerer) == KB_KARTE_OK);
    PRUEFE(strcmp(inhalt(auf_karte(KB_KARTE_STAND_ORDNER "/STAND.TXT")), KB_KARTE_STAND_ENDE) == 0);
    PRUEFE(!gibt_es(auf_karte(KB_KARTE_STAND_ORDNER "/STAND.NEU")));
    PRUEFE(kb_karte_lies_stand(ordner, &karte, &gelesen) == KB_KARTE_OK);
    STAND_GLEICH(&gelesen, &leerer);
    PRUEFE(kb_karte_lies_stand(lang, &karte, &gelesen) == KB_KARTE_OK); // Wurzel genau so lang wie erlaubt, ohne Stand
    lang[KB_KARTE_WURZEL_MAX] = 'a';
    PRUEFE(kb_karte_lies_stand(lang, &karte, &gelesen) == KB_KARTE_PFAD);
    PRUEFE(kb_karte_schreibe_stand(lang, &karte, &leerer) == KB_KARTE_PFAD);
    PRUEFE(kb_karte_schreibe_stand(weg, &karte, &leerer) == KB_KARTE_SCHREIBEN); // den Ordner gibt es nicht

    // Zwei Stände: A nach Tag 1 (Gute Nacht), B nach Tag 1 und Tag 2. Ihre Texte, wie das Gerät sie schreibt.
    static kb_abt_lauf_t lauf;
    static kb_abt_stand_t stand_a, stand_b;
    kb_abt_stand_leer(&stand_a);
    PRUEFE(kb_abt_beginne(&lauf, &karte, 0, NULL, 1, true));
    while (kb_abt_naechstes(&lauf).art != KB_ABT_ENDE) {
    }
    kb_abt_tag_beenden(&stand_a, &lauf);
    stand_b = stand_a;
    if (karte.n_folgen > 1) {
        kb_abt_wissen_t vorher;
        kb_abt_wissen_vor(&stand_b, &karte, 1, &vorher);
        PRUEFE(kb_abt_beginne(&lauf, &karte, 1, &vorher, 1, true));
        while (kb_abt_naechstes(&lauf).art != KB_ABT_ENDE) {
        }
        kb_abt_tag_beenden(&stand_b, &lauf);
    }
    static char text_a[4096], text_b[4096], ganz_a[8192], ganz_b[8192];
    PRUEFE(kb_abt_stand_schreibe(&stand_a, &karte, text_a, sizeof(text_a)) > 0);
    PRUEFE(kb_abt_stand_schreibe(&stand_b, &karte, text_b, sizeof(text_b)) > 0);
    snprintf(ganz_a, sizeof(ganz_a), "%s%s", text_a, KB_KARTE_STAND_ENDE);
    snprintf(ganz_b, sizeof(ganz_b), "%s%s", text_b, KB_KARTE_STAND_ENDE);
    PRUEFE(kb_karte_schreibe_stand(ordner, &karte, &stand_b) == KB_KARTE_OK);
    PRUEFE(strcmp(inhalt(auf_karte(KB_KARTE_STAND_ORDNER "/STAND.TXT")), ganz_b) == 0);
    PRUEFE(kb_karte_lies_stand(ordner, &karte, &gelesen) == KB_KARTE_OK);
    STAND_GLEICH(&gelesen, &stand_b);

    // --- Bücher (eigene Spielstände, seit 14.12.2026): jedes Buch hat seine eigenen Dateien ---
    // Buch 1 ist STAND.TXT (wie bisher). Buch 2 bekommt Stand A, Buch 3 bleibt leer; keins berührt das andere.
    PRUEFE(kb_karte_lies_stand_buch(ordner, &karte, 1, &gelesen) == KB_KARTE_OK);
    STAND_GLEICH(&gelesen, &stand_b);
    PRUEFE(kb_karte_lies_stand_buch(ordner, &karte, 2, &gelesen) == KB_KARTE_OK);
    STAND_GLEICH(&gelesen, &leerer); // STAND2.TXT fehlt: erster Tag
    PRUEFE(kb_karte_schreibe_stand_buch(ordner, &karte, 2, &stand_a) == KB_KARTE_OK);
    PRUEFE(strcmp(inhalt(auf_karte(KB_KARTE_STAND_ORDNER "/STAND2.TXT")), ganz_a) == 0 && !gibt_es(auf_karte(KB_KARTE_STAND_ORDNER "/STAND2.NEU")));
    PRUEFE(strcmp(inhalt(auf_karte(KB_KARTE_STAND_ORDNER "/STAND.TXT")), ganz_b) == 0); // Buch 1 unverändert
    PRUEFE(!gibt_es(auf_karte(KB_KARTE_STAND_ORDNER "/STAND3.TXT")));
    PRUEFE(kb_karte_lies_stand_buch(ordner, &karte, 2, &gelesen) == KB_KARTE_OK);
    STAND_GLEICH(&gelesen, &stand_a);
    PRUEFE(kb_karte_lies_stand_buch(ordner, &karte, 3, &gelesen) == KB_KARTE_OK);
    STAND_GLEICH(&gelesen, &leerer);
    PRUEFE(kb_karte_lies_stand(ordner, &karte, &gelesen) == KB_KARTE_OK); // ohne Buch: Buch 1
    STAND_GLEICH(&gelesen, &stand_b);
    PRUEFE(kb_karte_schreibe_stand_buch(ordner, &karte, 3, &stand_b) == KB_KARTE_OK);
    PRUEFE(strcmp(inhalt(auf_karte(KB_KARTE_STAND_ORDNER "/STAND3.TXT")), ganz_b) == 0 && strcmp(inhalt(auf_karte(KB_KARTE_STAND_ORDNER "/STAND2.TXT")), ganz_a) == 0);
    // Ein Buch, das es nicht gibt: PFAD, nichts geschrieben.
    gelesen.gespielt = 7;
    PRUEFE(kb_karte_lies_stand_buch(ordner, &karte, 0, &gelesen) == KB_KARTE_PFAD && gelesen.gespielt == 0);
    PRUEFE(kb_karte_lies_stand_buch(ordner, &karte, 4, &gelesen) == KB_KARTE_PFAD);
    PRUEFE(kb_karte_schreibe_stand_buch(ordner, &karte, 0, &stand_a) == KB_KARTE_PFAD);
    PRUEFE(kb_karte_schreibe_stand_buch(ordner, &karte, 4, &stand_a) == KB_KARTE_PFAD);
    PRUEFE(strcmp(inhalt(auf_karte(KB_KARTE_STAND_ORDNER "/STAND.TXT")), ganz_b) == 0);
    // Stromausfall in Buch 2: ein halbes STAND2.NEU wird gelöscht, STAND2.TXT gilt; ein ganzes gilt und wird zu TXT.
    // STAND.NEU und die anderen Bücher bleiben unberührt.
    schreibe_text(auf_karte(KB_KARTE_STAND_ORDNER "/STAND2.NEU"), text_b);
    PRUEFE(kb_karte_lies_stand_buch(ordner, &karte, 2, &gelesen) == KB_KARTE_OK);
    STAND_GLEICH(&gelesen, &stand_a);
    PRUEFE(!gibt_es(auf_karte(KB_KARTE_STAND_ORDNER "/STAND2.NEU")) && strcmp(inhalt(auf_karte(KB_KARTE_STAND_ORDNER "/STAND2.TXT")), ganz_a) == 0);
    schreibe_text(auf_karte(KB_KARTE_STAND_ORDNER "/STAND2.NEU"), ganz_b);
    PRUEFE(kb_karte_lies_stand_buch(ordner, &karte, 2, &gelesen) == KB_KARTE_OK);
    STAND_GLEICH(&gelesen, &stand_b);
    PRUEFE(!gibt_es(auf_karte(KB_KARTE_STAND_ORDNER "/STAND2.NEU")) && strcmp(inhalt(auf_karte(KB_KARTE_STAND_ORDNER "/STAND2.TXT")), ganz_b) == 0);
    schreibe_text(auf_karte(KB_KARTE_STAND_ORDNER "/STAND3.NEU"), text_a); // halbes NEU in Buch 3 stört Buch 1 nicht
    PRUEFE(kb_karte_lies_stand_buch(ordner, &karte, 1, &gelesen) == KB_KARTE_OK);
    STAND_GLEICH(&gelesen, &stand_b);
    PRUEFE(gibt_es(auf_karte(KB_KARTE_STAND_ORDNER "/STAND3.NEU")));
    remove(auf_karte(KB_KARTE_STAND_ORDNER "/STAND3.NEU"));

    // BUCH.TXT: fehlt oder kaputt = Buch 1. Schreiben: eine Ziffer.
    remove(auf_karte(KB_KARTE_STAND_ORDNER "/BUCH.TXT"));
    PRUEFE(kb_karte_lies_buch(ordner) == 1);
    PRUEFE(kb_karte_schreibe_buch(ordner, 2) == KB_KARTE_OK && strcmp(inhalt(auf_karte(KB_KARTE_STAND_ORDNER "/BUCH.TXT")), "2\n") == 0);
    PRUEFE(kb_karte_lies_buch(ordner) == 2);
    PRUEFE(kb_karte_schreibe_buch(ordner, 3) == KB_KARTE_OK && kb_karte_lies_buch(ordner) == 3);
    PRUEFE(kb_karte_schreibe_buch(ordner, 0) == KB_KARTE_PFAD && kb_karte_schreibe_buch(ordner, 4) == KB_KARTE_PFAD);
    PRUEFE(kb_karte_lies_buch(ordner) == 3); // nichts überschrieben
    PRUEFE(kb_karte_schreibe_buch(weg, 2) == KB_KARTE_SCHREIBEN); // den Ordner gibt es nicht
    PRUEFE(kb_karte_lies_buch(weg) == 1);
    PRUEFE(kb_karte_lies_buch(lang) == 1); // Wurzel zu lang
    static const struct { const char *text; uint8_t buch; } BUCH_TEXTE[] = {
        { "", 1 },  { "\n", 1 },   { "2", 2 },  { " 3 \r\n", 3 }, { "1\n", 1 }, { "0\n", 1 },   { "4\n", 1 },
        { "22\n", 1 }, { "2x\n", 1 }, { "x", 1 }, { "rot\n", 1 }, { "2\n3\n", 1 }, { "\xff", 1 },
    };
    for (size_t i = 0; i < sizeof(BUCH_TEXTE) / sizeof(BUCH_TEXTE[0]); i++) {
        schreibe_text(auf_karte(KB_KARTE_STAND_ORDNER "/BUCH.TXT"), BUCH_TEXTE[i].text);
        if (kb_karte_lies_buch(ordner) != BUCH_TEXTE[i].buch) {
            printf("FEHLER %s:%d: BUCH.TXT \"%s\" ergibt nicht Buch %u\n", __FILE__, __LINE__, BUCH_TEXTE[i].text,
                   (unsigned)BUCH_TEXTE[i].buch);
            fehler++;
        }
    }
    static char gross_buch[64];
    memset(gross_buch, ' ', sizeof(gross_buch) - 1);
    gross_buch[0] = '2';
    schreibe_text(auf_karte(KB_KARTE_STAND_ORDNER "/BUCH.TXT"), gross_buch); // größer als erlaubt: kaputt
    PRUEFE(kb_karte_lies_buch(ordner) == 1);
    remove(auf_karte(KB_KARTE_STAND_ORDNER "/BUCH.TXT"));
    ordner_anlegen(auf_karte(KB_KARTE_STAND_ORDNER "/BUCH.TXT")); // ein Ordner statt einer Datei: unlesbar, Buch 1
    PRUEFE(kb_karte_lies_buch(ordner) == 1);
    PRUEFE(kb_karte_schreibe_buch(ordner, 2) == KB_KARTE_SCHREIBEN);
    remove(auf_karte(KB_KARTE_STAND_ORDNER "/BUCH.TXT"));
    PRUEFE(kb_karte_naechstes_buch(1) == 2 && kb_karte_naechstes_buch(2) == 3 && kb_karte_naechstes_buch(3) == 1);
    PRUEFE(kb_karte_naechstes_buch(0) == 1 && kb_karte_naechstes_buch(9) == 1);
    remove(auf_karte(KB_KARTE_STAND_ORDNER "/STAND2.TXT"));
    remove(auf_karte(KB_KARTE_STAND_ORDNER "/STAND3.TXT"));

    // Jede Lage nach einem Stromausfall, von Hand nachgestellt.
    static char txt[512], neu[512]; // eigene Kopien: auf_karte benutzt seine Puffer reihum
    snprintf(txt, sizeof(txt), "%s", auf_karte(KB_KARTE_STAND_ORDNER "/STAND.TXT"));
    snprintf(neu, sizeof(neu), "%s", auf_karte(KB_KARTE_STAND_ORDNER "/STAND.NEU"));
    remove(neu);
    schreibe_text(txt, ganz_a); // nur TXT
    PRUEFE(kb_karte_lies_stand(ordner, &karte, &gelesen) == KB_KARTE_OK);
    STAND_GLEICH(&gelesen, &stand_a);
    schreibe_text(neu, ganz_b); // TXT und vollständiges NEU: NEU gilt und wird zu TXT
    PRUEFE(kb_karte_lies_stand(ordner, &karte, &gelesen) == KB_KARTE_OK);
    STAND_GLEICH(&gelesen, &stand_b);
    PRUEFE(!gibt_es(neu) && strcmp(inhalt(txt), ganz_b) == 0);
    schreibe_text(txt, ganz_a);
    schreibe_text(neu, text_b); // TXT und halbes NEU (Ende-Zeile fehlt): TXT gilt, NEU ist weg
    PRUEFE(kb_karte_lies_stand(ordner, &karte, &gelesen) == KB_KARTE_OK);
    STAND_GLEICH(&gelesen, &stand_a);
    PRUEFE(!gibt_es(neu) && strcmp(inhalt(txt), ganz_a) == 0);
    static char halb[8192];
    snprintf(halb, sizeof(halb), "%s#EN", text_b); // mitten in der Ende-Zeile abgeschnitten
    schreibe_text(neu, halb);
    PRUEFE(kb_karte_lies_stand(ordner, &karte, &gelesen) == KB_KARTE_OK);
    STAND_GLEICH(&gelesen, &stand_a);
    PRUEFE(!gibt_es(neu));
    snprintf(halb, sizeof(halb), "%sx%s", text_b, KB_KARTE_STAND_ENDE); // "x#ENDE": keine eigene Zeile
    schreibe_text(neu, halb);
    PRUEFE(kb_karte_lies_stand(ordner, &karte, &gelesen) == KB_KARTE_OK);
    STAND_GLEICH(&gelesen, &stand_a);
    remove(txt);
    schreibe_text(neu, ganz_b); // nur vollständiges NEU
    PRUEFE(kb_karte_lies_stand(ordner, &karte, &gelesen) == KB_KARTE_OK);
    STAND_GLEICH(&gelesen, &stand_b);
    PRUEFE(!gibt_es(neu) && strcmp(inhalt(txt), ganz_b) == 0);
    remove(txt);
    schreibe_text(neu, text_b); // nur halbes NEU: leer
    PRUEFE(kb_karte_lies_stand(ordner, &karte, &gelesen) == KB_KARTE_OK);
    STAND_GLEICH(&gelesen, &leerer);
    PRUEFE(!gibt_es(neu) && !gibt_es(txt));
    schreibe_text(neu, KB_KARTE_STAND_ENDE); // nur die Ende-Zeile: ein vollständiger, leerer Stand
    schreibe_text(txt, ganz_a);
    PRUEFE(kb_karte_lies_stand(ordner, &karte, &gelesen) == KB_KARTE_OK);
    STAND_GLEICH(&gelesen, &leerer);
    PRUEFE(!gibt_es(neu));
    schreibe_text(txt, text_a); // TXT ohne Ende-Zeile (ein Mensch hat sie angefasst): gilt trotzdem
    PRUEFE(kb_karte_lies_stand(ordner, &karte, &gelesen) == KB_KARTE_OK);
    STAND_GLEICH(&gelesen, &stand_a);
    schreibe_text(txt, ""); // leere TXT: leerer Stand
    PRUEFE(kb_karte_lies_stand(ordner, &karte, &gelesen) == KB_KARTE_OK);
    STAND_GLEICH(&gelesen, &leerer);

    // Zu groß: unbekannt, nichts wird gelöscht.
    char *gross = malloc(KB_KARTE_STAND_MAX + 2);
    memset(gross, '\n', KB_KARTE_STAND_MAX + 1);
    gross[KB_KARTE_STAND_MAX + 1] = '\0';
    schreibe_text(txt, gross);
    PRUEFE(kb_karte_lies_stand(ordner, &karte, &gelesen) == KB_KARTE_GROESSE);
    PRUEFE(gibt_es(txt));
    gross[KB_KARTE_STAND_MAX] = '\0'; // genau an der Grenze: wird gelesen
    schreibe_text(txt, gross);
    PRUEFE(kb_karte_lies_stand(ordner, &karte, &gelesen) == KB_KARTE_OK);
    gross[KB_KARTE_STAND_MAX] = '\n';
    schreibe_text(txt, ganz_a);
    schreibe_text(neu, gross);
    PRUEFE(kb_karte_lies_stand(ordner, &karte, &gelesen) == KB_KARTE_GROESSE);
    PRUEFE(gibt_es(neu) && strcmp(inhalt(txt), ganz_a) == 0);
    free(gross);
    remove(neu);

    // Lesefehler: Ein Ordner mit dem Namen der Datei lässt sich öffnen, aber nicht lesen.
    remove(txt);
    ordner_anlegen(txt);
    PRUEFE(kb_karte_lies_stand(ordner, &karte, &gelesen) == KB_KARTE_LESEN);
    PRUEFE(ist_ordner(txt));
    // Löschen von STAND.TXT scheitert (Ordner mit Inhalt): SCHREIBEN, aber das vollständige NEU bleibt und gilt.
    schreibe_text(auf_karte(KB_KARTE_STAND_ORDNER "/STAND.TXT/x"), "x");
    PRUEFE(kb_karte_schreibe_stand(ordner, &karte, &stand_b) == KB_KARTE_SCHREIBEN);
    PRUEFE(strcmp(inhalt(neu), ganz_b) == 0);
    PRUEFE(kb_karte_lies_stand(ordner, &karte, &gelesen) == KB_KARTE_OK); // Aufräumen scheitert, Stand gilt trotzdem
    STAND_GLEICH(&gelesen, &stand_b);
    PRUEFE(gibt_es(neu));
    remove(auf_karte(KB_KARTE_STAND_ORDNER "/STAND.TXT/x"));
    remove(txt);
    PRUEFE(kb_karte_lies_stand(ordner, &karte, &gelesen) == KB_KARTE_OK); // jetzt klappt das Aufräumen
    STAND_GLEICH(&gelesen, &stand_b);
    PRUEFE(!gibt_es(neu) && strcmp(inhalt(txt), ganz_b) == 0);
    // Die Karte nimmt das Umbenennen nicht an: Das Gerät versucht es viermal.
    schreibe_text(txt, ganz_a);
    lehnt_ab = KB_KARTE_SCHREIB_VERSUCHE - 1;
    PRUEFE(kb_karte_schreibe_stand(ordner, &karte, &stand_b) == KB_KARTE_OK && lehnt_ab == 0);
    PRUEFE(!gibt_es(neu) && strcmp(inhalt(txt), ganz_b) == 0);
    // Nimmt sie es gar nicht an, liegt der Stand nur noch in STAND.NEU. So lange darf das Gerät STAND.NEU nicht leeren:
    // Fiele dabei der Strom aus, wären alle Tage weg. Es speichert dann lieber den neuen Tag nicht.
    schreibe_text(txt, ganz_a);
    lehnt_ab = 1000;
    PRUEFE(kb_karte_schreibe_stand(ordner, &karte, &stand_b) == KB_KARTE_SCHREIBEN);
    PRUEFE(lehnt_ab == 1000 - KB_KARTE_SCHREIB_VERSUCHE);
    PRUEFE(!gibt_es(txt) && strcmp(inhalt(neu), ganz_b) == 0);
    PRUEFE(kb_karte_lies_stand(ordner, &karte, &gelesen) == KB_KARTE_OK);
    STAND_GLEICH(&gelesen, &stand_b);
    PRUEFE(lehnt_ab == 1000 - 2 * KB_KARTE_SCHREIB_VERSUCHE);
    PRUEFE(kb_karte_schreibe_stand(ordner, &karte, &stand_a) == KB_KARTE_SCHREIBEN);
    PRUEFE(!gibt_es(txt) && strcmp(inhalt(neu), ganz_b) == 0);
    // Geht es wieder, wird es zuerst STAND.TXT. Scheitert dann das Schreiben, bleibt der Stand davor.
    lehnt_ab = 0;
    schreibe_text(txt, ganz_a); // daneben liegt noch ein älterer: Auch dann zählt STAND.NEU
    unsigned davor = umbenannt;
    PRUEFE(kb_karte_schreibe_stand(ordner, &karte, &stand_a) == KB_KARTE_OK && umbenannt == davor + 2);
    PRUEFE(!gibt_es(neu) && strcmp(inhalt(txt), ganz_a) == 0);
    // Es klappt, und die Karte meldet trotzdem einen Fehler: STAND.TXT ist schon der neue Stand und bleibt.
    meldet_nur = 1;
    PRUEFE(kb_karte_schreibe_stand(ordner, &karte, &stand_b) == KB_KARTE_OK && meldet_nur == 0);
    PRUEFE(!gibt_es(neu) && gibt_es(txt) && strcmp(inhalt(txt), ganz_b) == 0);
    remove(txt);
    schreibe_text(neu, ganz_a);
    meldet_nur = 1;
    PRUEFE(kb_karte_lies_stand(ordner, &karte, &gelesen) == KB_KARTE_OK && meldet_nur == 0);
    STAND_GLEICH(&gelesen, &stand_a);
    PRUEFE(!gibt_es(neu) && gibt_es(txt) && strcmp(inhalt(txt), ganz_a) == 0);
    // STAND.NEU lässt sich nicht anlegen: SCHREIBEN, der alte Stand bleibt unverändert.
    schreibe_text(txt, ganz_a);
    ordner_anlegen(neu);
    schreibe_text(auf_karte(KB_KARTE_STAND_ORDNER "/STAND.NEU/x"), "x");
    PRUEFE(kb_karte_schreibe_stand(ordner, &karte, &stand_b) == KB_KARTE_SCHREIBEN);
    PRUEFE(strcmp(inhalt(txt), ganz_a) == 0);
    PRUEFE(kb_karte_lies_stand(ordner, &karte, &gelesen) == KB_KARTE_LESEN); // NEU unlesbar: unbekannt
    PRUEFE(ist_ordner(neu));
    remove(auf_karte(KB_KARTE_STAND_ORDNER "/STAND.NEU/x"));
    remove(neu);
    // Die Karte ist voll (STAND.NEU zeigt auf /dev/full): Erst fflush merkt es. STAND.NEU wird entfernt, TXT bleibt.
    if (gibt_es("/dev/full") && symlink("/dev/full", neu) == 0) {
        PRUEFE(kb_karte_schreibe_stand(ordner, &karte, &stand_b) == KB_KARTE_SCHREIBEN);
        struct stat st;
        PRUEFE(lstat(neu, &st) != 0);
        PRUEFE(strcmp(inhalt(txt), ganz_a) == 0);
        remove(neu);
    } else {
        printf("Hinweis: /dev/full fehlt, die volle Karte ist nicht geprüft\n");
    }

    // Großer Stand mit einer im Test gebauten Karte: passt in mehr als den ersten Puffer, und zu groß wird nie geschrieben.
    bool frei[KB_ABT_MAX_FOLGEN];
    for (int i = 0; i < KB_ABT_MAX_FOLGEN; i++) {
        frei[i] = true;
    }
    size_t klein_len = 0;
    uint8_t *klein_daten = baue_karte(KB_ABT_MAX_FOLGEN, 40, frei, false, &klein_len);
    static kb_abt_karte_t vierzig;
    PRUEFE(kb_abt_oeffne(&vierzig, klein_daten, klein_len) == KB_ABT_OK);
    static kb_abt_stand_t voll;
    kb_abt_stand_leer(&voll);
    voll.gespielt = 0xFFFFFFFFu;
    for (int f = 0; f < KB_ABT_MAX_FOLGEN; f++) {
        memset(&voll.tage[f], 0, sizeof(voll.tage[f]));
        for (uint16_t w = 0; w < 40; w++) {
            kb_abt_merke(&voll.tage[f], w);
        }
    }
    PRUEFE(kb_karte_schreibe_stand(ordner, &vierzig, &voll) == KB_KARTE_OK);
    PRUEFE(strlen(inhalt(txt)) > 20000);
    PRUEFE(kb_karte_lies_stand(ordner, &vierzig, &gelesen) == KB_KARTE_OK);
    STAND_GLEICH(&gelesen, &voll);
    size_t riesen_len = 0;
    uint8_t *riesen_daten = baue_karte(KB_ABT_MAX_FOLGEN, KB_ABT_MAX_WOERTER, frei, false, &riesen_len);
    static kb_abt_karte_t riesen;
    PRUEFE(kb_abt_oeffne(&riesen, riesen_daten, riesen_len) == KB_ABT_OK);
    memset(voll.tage, 0xFF, sizeof(voll.tage)); // 32 Tage mit je 256 Wörtern: rund 200 KB Text
    schreibe_text(txt, ganz_a);
    PRUEFE(kb_karte_schreibe_stand(ordner, &riesen, &voll) == KB_KARTE_GROESSE);
    PRUEFE(!gibt_es(neu) && strcmp(inhalt(txt), ganz_a) == 0);
    free(riesen_daten);

    // --- Nächste Folge: Entwürfe nur, wenn erlaubt; nie einen Tag überspringen ---
    frei[1] = false;
    static kb_abt_karte_t drei;
    size_t drei_len = 0;
    uint8_t *drei_daten = baue_karte(3, 0, frei, false, &drei_len);
    PRUEFE(kb_abt_oeffne(&drei, drei_daten, drei_len) == KB_ABT_OK);
    kb_abt_stand_leer(&stand);
    PRUEFE(kb_karte_naechste_folge(&stand, &drei, false) == 0);
    stand.gespielt = 1u;
    PRUEFE(kb_karte_naechste_folge(&stand, &drei, false) == KB_KARTE_NUR_ENTWURF); // Tag 3 wäre frei, wird aber nicht gespielt
    PRUEFE(kb_karte_naechste_folge(&stand, &drei, true) == 1);
    stand.gespielt = 3u;
    PRUEFE(kb_karte_naechste_folge(&stand, &drei, false) == 2);
    stand.gespielt = 7u;
    PRUEFE(kb_karte_naechste_folge(&stand, &drei, false) == KB_KARTE_ALLE_GESPIELT);
    PRUEFE(kb_karte_naechste_folge(&stand, &drei, true) == KB_KARTE_ALLE_GESPIELT);
    free(drei_daten);
    kb_abt_stand_leer(&stand);
    PRUEFE(kb_karte_naechste_folge(&stand, &karte, true) == 0);
    PRUEFE(kb_karte_naechste_folge(&stand, &karte, false) == (kb_abt_folge_freigegeben(&karte, 0) ? 0 : KB_KARTE_NUR_ENTWURF));

    // --- WAV-Kopf: jede Ablehnung einzeln ---
    uint8_t k[KB_TON_KOPF];
    uint32_t bytes = 99;
    kopf(k, 1000, KB_ABT_TON_RATE, 1, 16, 1);
    PRUEFE(kb_ton_pruefe_kopf(k, sizeof(k), &bytes) == KB_TON_OK && bytes == 1000);
    PRUEFE(kb_ton_pruefe_kopf(k, sizeof(k) - 1, &bytes) == KB_TON_ZU_KURZ && bytes == 0);
    PRUEFE(kb_ton_pruefe_kopf(NULL, 0, &bytes) == KB_TON_ZU_KURZ);
    PRUEFE(kb_ton_pruefe_kopf(k, sizeof(k), NULL) == KB_TON_OK);
    const size_t stellen[] = { 0, 3, 8, 11, 12, 15, 36, 39 }; // RIFF, WAVE, "fmt ", data
    for (size_t i = 0; i < sizeof(stellen) / sizeof(stellen[0]); i++) {
        kopf(k, 1000, KB_ABT_TON_RATE, 1, 16, 1);
        k[stellen[i]] ^= 0x20;
        PRUEFE(kb_ton_pruefe_kopf(k, sizeof(k), &bytes) == KB_TON_KEIN_WAV);
    }
    kopf(k, 1000, KB_ABT_TON_RATE, 1, 16, 1);
    k[16] = 18; // fmt-Block mit 18 Byte: data steht nicht an der üblichen Stelle
    PRUEFE(kb_ton_pruefe_kopf(k, sizeof(k), &bytes) == KB_TON_KEIN_WAV);
    kopf(k, 1000, KB_ABT_TON_RATE, 1, 16, 3); // Gleitkomma
    PRUEFE(kb_ton_pruefe_kopf(k, sizeof(k), &bytes) == KB_TON_FORMAT);
    kopf(k, 1000, KB_ABT_TON_RATE, 2, 16, 1); // Stereo
    PRUEFE(kb_ton_pruefe_kopf(k, sizeof(k), &bytes) == KB_TON_FORMAT);
    kopf(k, 1000, 16000, 1, 16, 1);
    PRUEFE(kb_ton_pruefe_kopf(k, sizeof(k), &bytes) == KB_TON_FORMAT);
    kopf(k, 1000, KB_ABT_TON_RATE, 1, 8, 1);
    PRUEFE(kb_ton_pruefe_kopf(k, sizeof(k), &bytes) == KB_TON_FORMAT);
    kopf(k, 0, KB_ABT_TON_RATE, 1, 16, 1);
    PRUEFE(kb_ton_pruefe_kopf(k, sizeof(k), &bytes) == KB_TON_LEER);
    kopf(k, 1, KB_ABT_TON_RATE, 1, 16, 1);
    PRUEFE(kb_ton_pruefe_kopf(k, sizeof(k), &bytes) == KB_TON_LEER);
    kopf(k, 1001, KB_ABT_TON_RATE, 1, 16, 1);
    PRUEFE(kb_ton_pruefe_kopf(k, sizeof(k), &bytes) == KB_TON_OK && bytes == 1000);
    kopf(k, 0xFFFFFFFFu, KB_ABT_TON_RATE, 1, 16, 1); // Kopf aus einem Datenstrom: Länge unbekannt
    PRUEFE(kb_ton_pruefe_kopf(k, sizeof(k), &bytes) == KB_TON_OK && bytes == 0xFFFFFFFEu);

    // --- Lautstärke ---
    PRUEFE(kb_ton_laut_faktor(10) == 32768 && kb_ton_laut_faktor(0) == 0);
    PRUEFE(kb_ton_laut_faktor(5) == 16423); // Stufe 5 = −6 dB, so laut wie bis 07.12.2026 Stufe 8
    PRUEFE(kb_ton_laut_faktor(11) == 32768 && kb_ton_laut_faktor(255) == 32768);
    for (uint8_t s = 0; s < 10; s++) {
        PRUEFE(kb_ton_laut_faktor(s) < kb_ton_laut_faktor((uint8_t)(s + 1)));
        // bis Stufe 5 je 3 dB (mal 1,4125), darüber je 1,2 dB (mal 1,1482); auf ein paar Einheiten genau, wegen des Rundens
        uint32_t naechste = kb_ton_laut_faktor(s) * (s < 5 ? 14125u : 11482u) / 10000u;
        PRUEFE(s == 0 || (naechste + 3 >= kb_ton_laut_faktor((uint8_t)(s + 1)) && naechste <= kb_ton_laut_faktor((uint8_t)(s + 1)) + 3));
    }
    const int16_t proben[] = { -32768, -32767, -1000, -2, -1, 0, 1, 2, 1000, 32766, 32767 };
    const size_t n_proben = sizeof(proben) / sizeof(proben[0]);
    for (uint8_t s = 0; s <= 12; s++) {
        int16_t w[sizeof(proben) / sizeof(proben[0])];
        memcpy(w, proben, sizeof(w));
        kb_ton_stelle_leiser(w, n_proben, s);
        for (size_t i = 0; i < n_proben; i++) {
            int32_t vorher = proben[i];
            int32_t nachher = w[i];
            PRUEFE((nachher < 0 ? -nachher : nachher) <= (vorher < 0 ? -vorher : vorher)); // nie lauter
            PRUEFE(nachher == 0 || (nachher < 0) == (vorher < 0));                         // Vorzeichen bleibt
            PRUEFE(nachher == (int32_t)(vorher * (int32_t)kb_ton_laut_faktor(s) / 32768));
        }
        if (s >= 10) {
            PRUEFE(memcmp(w, proben, sizeof(w)) == 0); // Bit für Bit unverändert
        }
        if (s == 0) {
            for (size_t i = 0; i < n_proben; i++) {
                PRUEFE(w[i] == 0);
            }
        }
    }
    int16_t rand_werte[2] = { -32768, 32767 };
    kb_ton_stelle_leiser(rand_werte, 2, 9);
    PRUEFE(rand_werte[0] == -28540 && rand_werte[1] == 28539);

    // --- Spielen ---
    sammler_t z = sammler(5, 10);
    wav_datei(ton_name(false, 60000), 2 * 1300, 1300, 5, KB_ABT_TON_RATE, 1, false); // kein Vielfaches des Blocks
    PRUEFE(kb_karte_spiele(ordner, false, 60000, 10, sammle, &z) == KB_SPIEL_FERTIG);
    PRUEFE(z.n == 1300 && !z.falsch && z.bloecke == 3 && z.groesster == KB_TON_BLOCK);
    z = sammler(5, 4);
    PRUEFE(kb_karte_spiele(ordner, false, 60000, 4, sammle, &z) == KB_SPIEL_FERTIG);
    PRUEFE(z.n == 1300 && !z.falsch);
    z = sammler(5, 0);
    PRUEFE(kb_karte_spiele(ordner, false, 60000, 0, sammle, &z) == KB_SPIEL_FERTIG);
    PRUEFE(z.n == 1300 && !z.falsch);
    wav_datei(ton_name(false, 60001), 2 * 2000, 700, 11, KB_ABT_TON_RATE, 1, false); // Kopf sagt mehr an, als da ist
    z = sammler(11, 10);
    PRUEFE(kb_karte_spiele(ordner, false, 60001, 10, sammle, &z) == KB_SPIEL_FERTIG && z.n == 700 && !z.falsch);
    wav_datei(ton_name(false, 60002), 2 * 300, 700, 12, KB_ABT_TON_RATE, 1, false); // Kopf sagt weniger an
    z = sammler(12, 10);
    PRUEFE(kb_karte_spiele(ordner, false, 60002, 10, sammle, &z) == KB_SPIEL_FERTIG && z.n == 300 && !z.falsch);
    wav_datei(ton_name(false, 60003), 2 * 100 + 1, 100, 13, KB_ABT_TON_RATE, 1, true); // ungerade Länge
    z = sammler(13, 10);
    PRUEFE(kb_karte_spiele(ordner, false, 60003, 10, sammle, &z) == KB_SPIEL_FERTIG && z.n == 100 && !z.falsch);
    wav_datei(ton_name(false, 60004), 4000, 100, 14, KB_ABT_TON_RATE, 1, true); // Datei endet nach einem halben Wert
    z = sammler(14, 10);
    PRUEFE(kb_karte_spiele(ordner, false, 60004, 10, sammle, &z) == KB_SPIEL_FERTIG && z.n == 100 && !z.falsch);
    wav_datei(ton_name(false, 60005), 2 * 512, 512, 15, KB_ABT_TON_RATE, 1, false); // genau ein Block
    z = sammler(15, 10);
    PRUEFE(kb_karte_spiele(ordner, false, 60005, 10, sammle, &z) == KB_SPIEL_FERTIG && z.n == 512 && z.bloecke == 1);
    z = sammler(5, 10);
    z.abbruch_nach = 1; // die Senke bricht ab
    PRUEFE(kb_karte_spiele(ordner, false, 60000, 10, sammle, &z) == KB_SPIEL_ABBRUCH && z.bloecke == 1);
    z = sammler(5, 10);
    PRUEFE(kb_karte_spiele(ordner, false, 60019, 10, sammle, &z) == KB_SPIEL_FEHLT && z.bloecke == 0);
    wav_datei(ton_name(false, 60006), 400, 200, 16, KB_ABT_TON_RATE, 2, false); // Stereo
    PRUEFE(kb_karte_spiele(ordner, false, 60006, 10, sammle, &z) == KB_SPIEL_FORMAT && z.bloecke == 0);
    wav_datei(ton_name(false, 60007), 400, 200, 16, 22050, 1, false); // falsche Rate
    PRUEFE(kb_karte_spiele(ordner, false, 60007, 10, sammle, &z) == KB_SPIEL_FORMAT);
    schreibe_text(ton_name(false, 60008), "RIFF zu kurz");
    PRUEFE(kb_karte_spiele(ordner, false, 60008, 10, sammle, &z) == KB_SPIEL_FORMAT);
    wav_datei(ton_name(false, 60009), 400, 0, 16, KB_ABT_TON_RATE, 1, false); // nur der Kopf: nichts zu hören
    PRUEFE(kb_karte_spiele(ordner, false, 60009, 10, sammle, &z) == KB_SPIEL_FORMAT && z.bloecke == 0);
    wav_datei(ton_name(false, 60010), 0, 200, 16, KB_ABT_TON_RATE, 1, false); // Kopf sagt "leer"
    PRUEFE(kb_karte_spiele(ordner, false, 60010, 10, sammle, &z) == KB_SPIEL_FORMAT && z.bloecke == 0);
    ordner_anlegen(ton_name(false, 60011)); // lässt sich öffnen, aber nicht lesen
    PRUEFE(kb_karte_spiele(ordner, false, 60011, 10, sammle, &z) == KB_SPIEL_LESEN);
    wav_datei(ton_name(true, 60000), 2 * 50, 50, 17, KB_ABT_TON_RATE, 1, false); // ein Klang liegt in K
    z = sammler(17, 10);
    PRUEFE(kb_karte_spiele(ordner, true, 60000, 10, sammle, &z) == KB_SPIEL_FERTIG && z.n == 50 && !z.falsch);
    PRUEFE(kb_karte_spiele(ordner, true, 60001, 10, sammle, &z) == KB_SPIEL_FEHLT);
    PRUEFE(kb_karte_spiele(lang, false, 60000, 10, sammle, &z) == KB_SPIEL_LESEN); // Wurzel zu lang

    // --- Tastenklänge: je Taste zwei Dateien; fehlt der Ordner oder eine Datei, bleibt es still ---
    PRUEFE(kb_karte_spiele_taste(ordner, KB_ABT_SCHWERT, false, 10, sammle, &z) == KB_SPIEL_FEHLT);
    static const char *const TASTE[] = { "SCHWERT1", "SCHWERT2", "SCHILD1", "SCHILD2", "LATERNE1", "LATERNE2" };
    char taste_wav[40];
    ordner_anlegen(auf_karte(KB_KARTE_TASTEN_ORDNER));
    for (unsigned i = 0; i < 6; i++) {
        PRUEFE(kb_karte_spiele_taste(ordner, (uint8_t)(i / 2), i % 2 == 1, 10, sammle, &z) == KB_SPIEL_FEHLT);
        snprintf(taste_wav, sizeof(taste_wav), KB_KARTE_TASTEN_ORDNER "/%s.WAV", TASTE[i]);
        wav_datei(auf_karte(taste_wav), 2 * (600 + i), 600 + i, 20 + i, KB_ABT_TON_RATE, 1, false);
        z = sammler(20 + i, 5); // in der eingestellten Lautstärke
        PRUEFE(kb_karte_spiele_taste(ordner, (uint8_t)(i / 2), i % 2 == 1, 5, sammle, &z) == KB_SPIEL_FERTIG);
        PRUEFE(z.n == 600 + i && !z.falsch);
    }
    z = sammler(20, 10);
    PRUEFE(kb_karte_spiele_taste(ordner, KB_ABT_TASTEN, false, 10, sammle, &z) == KB_SPIEL_LESEN && z.n == 0);
    for (unsigned i = 0; i < 6; i++) {
        snprintf(taste_wav, sizeof(taste_wav), KB_KARTE_TASTEN_ORDNER "/%s.WAV", TASTE[i]);
        remove(auf_karte(taste_wav));
    }
    remove(auf_karte(KB_KARTE_TASTEN_ORDNER));

    // --- Ein Tag ohne Tasten ---
    kb_karte_tag_t tag;
    z = sammler(0, 10);
    z.vergleiche = false;
    PRUEFE(kb_abt_beginne(&lauf, &karte, 0, NULL, 1, false));
    kb_karte_spiele_tag(ordner, &lauf, 10, sammle, &z, &tag); // keine Tondateien: Der Tag endet, zählt aber nicht
    PRUEFE(tag.zu_ende && tag.gespielt == 0 && tag.fehlten > 0 && !tag.lesefehler && !tag.abgebrochen);
    PRUEFE(!kb_karte_tag_zaehlt(&tag, &lauf));
    unsigned stuecke_am_tag = tag.fehlten;

    for (unsigned i = 0; i < karte.n_stuecke; i++) {
        wav_datei(ton_name(false, i), 10, 5, i, KB_ABT_TON_RATE, 1, false);
    }
    for (unsigned i = 0; i < karte.n_klaenge; i++) {
        wav_datei(ton_name(true, i), 6, 3, i, KB_ABT_TON_RATE, 1, false);
    }
    kb_abt_stand_leer(&stand);
    int folge = kb_karte_naechste_folge(&stand, &karte, true);
    PRUEFE(folge == 0);
    z = sammler(0, 10);
    z.vergleiche = false;
    PRUEFE(kb_abt_beginne(&lauf, &karte, 0, NULL, 1, false));
    kb_karte_spiele_tag(ordner, &lauf, 10, sammle, &z, &tag);
    PRUEFE(tag.zu_ende && tag.gespielt == stuecke_am_tag && tag.fehlten == 0 && !tag.lesefehler && !tag.abgebrochen);
    PRUEFE(kb_karte_tag_zaehlt(&tag, &lauf));
    PRUEFE(z.bloecke == tag.gespielt);
    PRUEFE(lauf.n_entscheidungen > 0); // Kunibert hat an jeder Wahl selbst entschieden
    kb_abt_tag_beenden(&stand, &lauf);
    kb_abt_wissen_t tag1;
    kb_abt_wissen(&lauf, &tag1);
    remove(txt);
    PRUEFE(kb_karte_schreibe_stand(ordner, &karte, &stand) == KB_KARTE_OK);
    PRUEFE(kb_karte_lies_stand(ordner, &karte, &gelesen) == KB_KARTE_OK);
    STAND_GLEICH(&gelesen, &stand);
    if (karte.n_folgen > 1) {
        PRUEFE(kb_karte_naechste_folge(&gelesen, &karte, true) == 1);
        kb_abt_wissen_t vorher;
        kb_abt_wissen_vor(&gelesen, &karte, 1, &vorher);
        PRUEFE(memcmp(&vorher, &tag1, sizeof(vorher)) == 0); // Tag 2 weiß, was Tag 1 gebracht hat
        PRUEFE(kb_abt_beginne(&lauf, &karte, 1, &vorher, 2, false));
        kb_karte_spiele_tag(ordner, &lauf, 7, sammle, &z, &tag);
        PRUEFE(tag.zu_ende && kb_karte_tag_zaehlt(&tag, &lauf));
    } else {
        PRUEFE(kb_karte_naechste_folge(&gelesen, &karte, true) == KB_KARTE_ALLE_GESPIELT);
    }

    // Lautstärke 0: Der Tag läuft bis zum Ende, der Ton geht durch die Senke, aber nichts war zu hören.
    // Der Tag zählt nicht, und der Stand auf der Karte bleibt, wie er war.
    static kb_abt_stand_t vorher_stand;
    PRUEFE(kb_karte_lies_stand(ordner, &karte, &vorher_stand) == KB_KARTE_OK);
    stand = vorher_stand;
    int stumm_folge = kb_karte_naechste_folge(&stand, &karte, true);
    z = sammler(0, 0);
    z.vergleiche = false;
    if (stumm_folge >= 0) {
        kb_abt_wissen_t vorher;
        kb_abt_wissen_vor(&stand, &karte, (uint16_t)stumm_folge, &vorher);
        PRUEFE(kb_abt_beginne(&lauf, &karte, (uint16_t)stumm_folge, &vorher, 1, false));
    } else {
        PRUEFE(kb_abt_beginne(&lauf, &karte, 0, NULL, 1, false));
    }
    kb_karte_spiele_tag(ordner, &lauf, 0, sammle, &z, &tag);
    PRUEFE(tag.zu_ende && tag.gespielt == 0 && tag.fehlten == 0 && z.bloecke > 0);
    PRUEFE(!kb_karte_tag_zaehlt(&tag, &lauf));
    if (kb_karte_tag_zaehlt(&tag, &lauf)) { // so macht es das Gerät: nur ein Tag, der zählt, kommt in den Stand
        kb_abt_tag_beenden(&stand, &lauf);
        PRUEFE(kb_karte_schreibe_stand(ordner, &karte, &stand) == KB_KARTE_OK);
    }
    PRUEFE(kb_karte_lies_stand(ordner, &karte, &gelesen) == KB_KARTE_OK);
    STAND_GLEICH(&gelesen, &vorher_stand);

    // Einzelne Dateien fehlen oder sind kaputt: Der Tag läuft weiter und zählt. Gelöscht wird jedes dritte
    // Tonstück, kaputt ist ein Tonstück dieses Tages, das nicht gelöscht ist. Erwartet: genau so viele "fehlten".
    unsigned kaputt_nr = KB_ABT_KEIN;
    unsigned erwartet_fehlt = 0;
    PRUEFE(kb_abt_beginne(&lauf, &karte, 0, NULL, 1, false));
    for (unsigned i = 0; i < KB_KARTE_TAG_SCHRITTE_MAX; i++) {
        kb_abt_schritt_t s = kb_abt_naechstes(&lauf);
        if (s.art == KB_ABT_ENDE) {
            break;
        }
        if (s.art == KB_ABT_WARTE) {
            kb_abt_niemand(&lauf);
        } else if (s.art == KB_ABT_TON && s.nummer % 3 != 0 && kaputt_nr == KB_ABT_KEIN) {
            kaputt_nr = s.nummer;
        }
    }
    PRUEFE(kaputt_nr != KB_ABT_KEIN);
    PRUEFE(kb_abt_beginne(&lauf, &karte, 0, NULL, 1, false));
    for (unsigned i = 0; i < KB_KARTE_TAG_SCHRITTE_MAX; i++) {
        kb_abt_schritt_t s = kb_abt_naechstes(&lauf);
        if (s.art == KB_ABT_ENDE) {
            break;
        }
        if (s.art == KB_ABT_WARTE) {
            kb_abt_niemand(&lauf);
        } else if (s.art == KB_ABT_TON && (s.nummer % 3 == 0 || s.nummer == kaputt_nr)) {
            erwartet_fehlt++;
        }
    }
    for (unsigned i = 0; i < karte.n_stuecke; i += 3) {
        remove(ton_name(false, i));
    }
    schreibe_text(ton_name(false, kaputt_nr), "kaputt");
    PRUEFE(kb_abt_beginne(&lauf, &karte, 0, NULL, 1, false));
    kb_karte_spiele_tag(ordner, &lauf, 10, sammle, &z, &tag);
    PRUEFE(tag.zu_ende && erwartet_fehlt > 1 && tag.fehlten == erwartet_fehlt);
    PRUEFE(tag.gespielt == stuecke_am_tag - erwartet_fehlt); // die kaputte Datei zählt nicht als gespielt
    PRUEFE(kb_karte_tag_zaehlt(&tag, &lauf));
    for (unsigned i = 0; i < karte.n_stuecke; i += 3) {
        wav_datei(ton_name(false, i), 10, 5, i, KB_ABT_TON_RATE, 1, false);
    }
    wav_datei(ton_name(false, kaputt_nr), 10, 5, kaputt_nr, KB_ABT_TON_RATE, 1, false);

    // Die Senke bricht mitten im Tag ab: zählt nicht.
    z = sammler(0, 10);
    z.vergleiche = false;
    z.abbruch_nach = 3;
    PRUEFE(kb_abt_beginne(&lauf, &karte, 0, NULL, 1, false));
    kb_karte_spiele_tag(ordner, &lauf, 10, sammle, &z, &tag);
    PRUEFE(tag.abgebrochen && !tag.zu_ende && tag.gespielt == 2 && !kb_karte_tag_zaehlt(&tag, &lauf));

    // Unlesbare Stücke (hier: ein Ordner anstelle der Tondatei, der lässt sich öffnen, aber nicht lesen). In jeder Runde
    // eins mehr, vom Anfang des Tages an hintereinander.
    static char kaputt[KB_KARTE_UNLESBAR_MAX + 1][512];
    unsigned n_kaputt = 0;
    PRUEFE(kb_abt_beginne(&lauf, &karte, 0, NULL, 1, false));
    for (unsigned i = 0; i < KB_KARTE_UNLESBAR_MAX + 1; i++) {
        kb_abt_schritt_t s = kb_abt_naechstes(&lauf);
        PRUEFE(s.art == KB_ABT_TON || s.art == KB_ABT_KLANG); // so früh am Tag gibt es noch keine Wahl
        snprintf(kaputt[i], sizeof(kaputt[i]), "%s", ton_name(s.art == KB_ABT_KLANG, s.nummer));
    }
    static char staffel[512], beiseite[512];
    snprintf(staffel, sizeof(staffel), "%s", auf_karte("STAFFEL.KB"));
    snprintf(beiseite, sizeof(beiseite), "%s", auf_karte("STAFFEL.WEG"));
    for (; n_kaputt <= KB_KARTE_UNLESBAR_MAX; n_kaputt++) {
        z = sammler(0, 10);
        z.vergleiche = false;
        PRUEFE(kb_abt_beginne(&lauf, &karte, 0, NULL, 1, false));
        kb_karte_spiele_tag(ordner, &lauf, 10, sammle, &z, &tag);
        // Bis zu vier hintereinander: Die Geschichte geht weiter, und der Tag zählt.
        PRUEFE(tag.zu_ende && !tag.lesefehler && tag.unlesbar == 0 && kb_karte_tag_zaehlt(&tag, &lauf));
        PRUEFE(tag.fehlten >= n_kaputt && tag.gespielt == stuecke_am_tag - tag.fehlten);
        if (n_kaputt > 0) {
            // Dieselbe Karte, aber auch STAFFEL.KB lässt sich nicht mehr lesen: Sie ist gezogen. Sofort aufhören, zählt nicht.
            // Zuerst geht schon das Öffnen nicht, dann nur das Lesen (FatFs kennt den Ordner noch aus seinem Puffer).
            PRUEFE(rename(staffel, beiseite) == 0);
            for (int nur_lesen = 0; nur_lesen < 2; nur_lesen++) {
                if (nur_lesen) {
                    ordner_anlegen(staffel);
                }
                PRUEFE(kb_abt_beginne(&lauf, &karte, 0, NULL, 1, false));
                kb_karte_spiele_tag(ordner, &lauf, 10, sammle, &z, &tag);
                PRUEFE(tag.lesefehler && !tag.zu_ende && tag.gespielt == 0 && tag.fehlten == 0);
                PRUEFE(!kb_karte_tag_zaehlt(&tag, &lauf));
            }
            PRUEFE(remove(staffel) == 0 && rename(beiseite, staffel) == 0);
        }
        remove(kaputt[n_kaputt]);
        ordner_anlegen(kaputt[n_kaputt]);
    }
    // Fünf hintereinander: zu viel Stille. Der Tag endet und zählt nicht.
    PRUEFE(kb_abt_beginne(&lauf, &karte, 0, NULL, 1, false));
    kb_karte_spiele_tag(ordner, &lauf, 10, sammle, &z, &tag);
    PRUEFE(tag.lesefehler && !tag.zu_ende && tag.gespielt == 0 && tag.fehlten == KB_KARTE_UNLESBAR_MAX);
    PRUEFE(!kb_karte_tag_zaehlt(&tag, &lauf));
    for (unsigned i = 0; i < n_kaputt; i++) {
        remove(kaputt[i]);
        wav_datei(kaputt[i], 10, 5, 0, KB_ABT_TON_RATE, 1, false);
    }

    // Ein Lauf, der nie begann (keine Folge), zählt nicht.
    PRUEFE(!kb_abt_beginne(&lauf, &karte, karte.n_folgen, NULL, 1, false));
    kb_karte_spiele_tag(ordner, &lauf, 10, sammle, &z, &tag);
    PRUEFE(!kb_karte_tag_zaehlt(&tag, &lauf));

    // Obergrenze der Schritte: eine Karte mit einem Kreis durch einen Absatz mit Ton spielt nicht endlos.
    size_t kreis_len = 0;
    uint8_t *kreis_daten = baue_karte(1, 0, frei, true, &kreis_len);
    static kb_abt_karte_t kreis;
    PRUEFE(kb_abt_oeffne(&kreis, kreis_daten, kreis_len) == KB_ABT_OK); // kb_abt_oeffne findet den Kreis nicht
    PRUEFE(kb_abt_beginne(&lauf, &kreis, 0, NULL, 1, false));
    z = sammler(0, 10);
    z.vergleiche = false;
    kb_karte_spiele_tag(ordner, &lauf, 10, sammle, &z, &tag); // Tonstück 0 gibt es im Ordner
    PRUEFE(tag.abgebrochen && !tag.zu_ende && tag.gespielt == KB_KARTE_TAG_SCHRITTE_MAX && !kb_karte_tag_zaehlt(&tag, &lauf));
    free(kreis_daten);

    // Karte Format 5 (von Hand gebaut, karte_format5.h): Ein Tag ohne Tasten spielt die Nachfrage als eigenes Stück,
    // im Gute-Nacht-Modus kommt sie nie, und dort gelten die Absätze für die Nacht mit ihrem Klang. Die Tondateien
    // dazu liegen schon im Ordner (je Tonstück 5 Werte, je Klang 3): Die Zahl der Werte zeigt, was kam.
    static f5_karte_t f5;
    static kb_abt_karte_t karte5;
    f5_baue(&f5);
    PRUEFE(kb_abt_oeffne(&karte5, f5.d, f5.len) == KB_ABT_OK);
    PRUEFE(karte.n_stuecke >= F5_STUECKE && karte.n_klaenge >= 1);
    // Ohne Gute Nacht: Anfang, „nicht bei Gute Nacht“, Frage, Nachfrage, gewartet, spät, Abend. Kein Klang.
    z = sammler(0, 10);
    z.vergleiche = false;
    PRUEFE(kb_abt_beginne(&lauf, &karte5, 0, NULL, 1, false));
    kb_karte_spiele_tag(ordner, &lauf, 10, sammle, &z, &tag);
    PRUEFE(tag.zu_ende && tag.gespielt == 7 && tag.fehlten == 0 && z.n == 7 * 5);
    PRUEFE(lauf.n_entscheidungen == 1 && lauf.weg[0] == KB_ABT_WEG_WARTEN);
    // Gute Nacht: Anfang, Klang, „nur bei Gute Nacht“, Frage, fester Satz, spät, „nur bei Gute Nacht“, Abend.
    z = sammler(0, 10);
    z.vergleiche = false;
    PRUEFE(kb_abt_beginne(&lauf, &karte5, 0, NULL, 1, true));
    kb_karte_spiele_tag(ordner, &lauf, 10, sammle, &z, &tag);
    PRUEFE(tag.zu_ende && tag.gespielt == 8 && tag.fehlten == 0 && z.n == 7 * 5 + 3);
    PRUEFE(lauf.n_entscheidungen == 1 && lauf.weg[0] == KB_ABT_SCHILD);
    // Fehlt genau die Tondatei der Nachfrage, fehlt ohne Gute Nacht genau ein Stück, bei Gute Nacht keins.
    remove(ton_name(false, F5_NACHFRAGE));
    PRUEFE(kb_abt_beginne(&lauf, &karte5, 0, NULL, 1, false));
    kb_karte_spiele_tag(ordner, &lauf, 10, sammle, &z, &tag);
    PRUEFE(tag.zu_ende && tag.gespielt == 6 && tag.fehlten == 1);
    PRUEFE(kb_abt_beginne(&lauf, &karte5, 0, NULL, 1, true));
    kb_karte_spiele_tag(ordner, &lauf, 10, sammle, &z, &tag);
    PRUEFE(tag.zu_ende && tag.gespielt == 8 && tag.fehlten == 0);
    wav_datei(ton_name(false, F5_NACHFRAGE), 10, 5, F5_NACHFRAGE, KB_ABT_TON_RATE, 1, false);

    // Wie viele Schritte brauchen die echten Folgen höchstens? Kein Weg darf die Hälfte der Grenze brauchen.
    miss_schritte(&karte);
    PRUEFE(wege_mit_fehler == 0);
    PRUEFE(erkundete_wege > 0 && hoechste_schritte > 0);
    if (hoechste_schritte * 2 >= KB_KARTE_TAG_SCHRITTE_MAX) {
        printf("FEHLER %s:%d: Ein Weg braucht %u Schritte, mehr als die Hälfte der Grenze %u. Folgen sind länger "
               "geworden: KB_KARTE_TAG_SCHRITTE_MAX in kb_karte.h anheben\n",
               __FILE__, __LINE__, hoechste_schritte, (unsigned)KB_KARTE_TAG_SCHRITTE_MAX);
        fehler++;
    }
    if (umbenannt == 0) {
        printf("FEHLER %s:%d: kb_karte.c hat kb_test_umbenennen nie benutzt. Mit "
               "-DKB_KARTE_UMBENENNEN=kb_test_umbenennen bauen\n", __FILE__, __LINE__);
        fehler++;
    }

    aufraeumen(&karte);
    free(klein_daten);
    free(daten);
    if (fehler == 0) {
        printf("kb_karte: in Ordnung (%lu Wege erkundet, höchstens %u Schritte an einem Tag, Grenze %u)\n",
               erkundete_wege, hoechste_schritte, (unsigned)KB_KARTE_TAG_SCHRITTE_MAX);
    }
    return fehler == 0 ? 0 : 1;
}
