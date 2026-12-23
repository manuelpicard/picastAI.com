// Zufallsprüfung (seit 23.12.2026): Geht auf einer fast kaputten Speicherkarte ein gespielter Tag verloren?
//
// Das echte FatFs, in derselben Fassung wie in der Firmware, schreibt mit den echten Dateien main/kb_rp_platz.c,
// main/kb_rp_datei.c und kb_karte.c den Stand auf eine Karte, die es nur im Arbeitsspeicher gibt (16 GB, 1,3 GB belegt).
// Der Zufall macht sie auf jede Art schlecht, die das Gerät überstehen soll:
//   - An manchen Stellen nimmt sie nie etwas an (Belegungstabelle, Daten, selten der Ordner STAND selbst).
//   - Hin und wieder lehnt sie irgendetwas ab.
//   - Hin und wieder schreibt sie etwas und meldet trotzdem einen Fehler.
//   - Eine Stelle, an der das Gerät nach Platz sucht, lässt sich nicht lesen (am Gerät kostet das je Versuch rund 6 s).
//   - Der Strom fällt mitten im Speichern aus, oder jemand zieht die Karte.
//   - Der Ordner STAND fehlt.
//
// Was immer gelten muss:
//   1. Nach dem Einlegen fehlt kein Tag, der sicher war. Sicher ist, was das Gerät als gespeichert meldete oder beim Einlegen
//      davor schon las. Es kommt auch keiner dazu, den niemand gespielt hat.
//   2. Nach dem Speichern, auch nach einem misslungenen, lässt sich gleich wieder ein Satz lesen.
//   3. An einer unlesbaren Stelle wartet das Gerät je Einlegen höchstens einmal.
//   4. Es bleibt nie hängen.
//
// Nicht dabei: ein Block, den der Stromausfall verdirbt (das prüft der Emulator, Szenario strom-weg), und Karten, die ganz
// kaputt sind (Szenarien unlesbar und schreibfehler). Aufruf: speichern.sh.
#define _GNU_SOURCE
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <sys/wait.h>
#include <unistd.h>

#include "ff.h"

#include "diskio.h"

#include "kb_abenteuer.h"
#include "kb_karte.h"
#include "kb_rp_platz.h"

FILE *kb_rp_fopen(const char *name, const char *art); // main/kb_rp_datei.h leitet auch fopen um; hier nicht

#define SEKTOREN  31250000ull /**< 16 GB */
#define STUECK    64u         /**< Blöcke je Stück der Karte (32 KB) */
#define GESCHICHTE (1300ull << 20)
#define TAGE      14u         /**< so viele Tage spielt jede Karte höchstens */

// --- Zufall: aus der Nummer der Karte, damit sich jeder Fehler wiederholen lässt ---

static uint64_t s_zufall;

static uint32_t zufall(uint32_t bis)
{
    s_zufall ^= s_zufall << 13;
    s_zufall ^= s_zufall >> 7;
    s_zufall ^= s_zufall << 17;
    return (uint32_t)(s_zufall >> 11) % bis;
}

/** Eine feste Zufallszahl von 0 bis 99 für diese Stelle dieser Karte. */
static uint32_t los(uint64_t stelle)
{
    static uint64_t salz;
    if (salz == 0) {
        salz = ((uint64_t)zufall(UINT32_MAX) << 32) | 1u;
    }
    uint64_t x = (stelle ^ salz) * 0x9E3779B97F4A7C15ull;
    x = (x ^ (x >> 31)) * 0xBF58476D1CE4E5B9ull;
    return (uint32_t)((x ^ (x >> 29)) >> 16) % 100u;
}

// --- Die Karte ---

static uint8_t *s_karte_bild;
static LBA_t s_tabelle, s_tabelle_block, s_daten, s_ordner; /**< wo sie anfangen; s_tabelle_block: Länge einer Tabelle */
static bool s_schlecht_an;       /**< vorher ist die Karte heil */
static uint32_t s_nie_tabelle, s_nie_daten; /**< so viele von 100 Stellen nehmen nie etwas an */
static bool s_nie_ordner;        /**< der Ordner STAND nimmt nie etwas an */
static uint32_t s_ablehnen;      /**< so viele von 1000 Schreibversuchen lehnt die Karte ab */
static uint32_t s_falsch_melden; /**< so viele von 1000 meldet sie als Fehler, obwohl es geschrieben ist */
static LBA_t s_unlesbar;         /**< dieser Block lässt sich nicht lesen (0: alle gehen) */
static unsigned s_gewartet;      /**< so oft wartete das Gerät dort */
static long s_strom_nach = -1;   /**< nach so vielen geschriebenen Blöcken fällt der Strom aus (-1: nie) */
static long s_zieh_nach = -1;    /**< nach so vielen Zugriffen ist die Karte gezogen (-1: nie) */
static bool s_strom_weg, s_gezogen;

/** Ein Zugriff auf die Karte. false: Sie ist nicht mehr da. */
static bool zugriff(void)
{
    if (s_zieh_nach >= 0 && s_zieh_nach-- == 0) {
        s_gezogen = true;
    }
    return !s_gezogen && !s_strom_weg;
}

/** Nimmt die Karte an dieser Stelle nie etwas an? */
static bool nimmt_nie(LBA_t block)
{
    if (block >= s_ordner && block < s_ordner + STUECK) {
        return s_nie_ordner;
    }
    if (block >= s_tabelle && block < s_tabelle + 2 * s_tabelle_block) {
        return los((block - s_tabelle) % s_tabelle_block) < s_nie_tabelle;
    }
    return block >= s_daten && los(1000000000ull + (block - s_daten) / STUECK) < s_nie_daten;
}

DSTATUS disk_status(BYTE pdrv) { (void)pdrv; return 0; }
DSTATUS disk_initialize(BYTE pdrv) { (void)pdrv; return 0; }
DWORD get_fattime(void) { return 0; }

DRESULT disk_ioctl(BYTE pdrv, BYTE befehl, void *antwort)
{
    (void)pdrv;
    switch (befehl) {
    case CTRL_SYNC:
        return RES_OK;
    case GET_SECTOR_COUNT:
        *(LBA_t *)antwort = SEKTOREN;
        return RES_OK;
    case GET_BLOCK_SIZE:
        *(DWORD *)antwort = 1;
        return RES_OK;
    default:
        return RES_PARERR;
    }
}

DRESULT disk_read(BYTE pdrv, BYTE *puffer, LBA_t block, UINT zahl)
{
    (void)pdrv;
    for (UINT i = 0; i < zahl; i++) {
        if (!zugriff()) {
            return RES_NOTRDY;
        }
        if (s_unlesbar != 0 && block + i == s_unlesbar) {
            s_gewartet++;
            return RES_ERROR;
        }
        if (block + i >= SEKTOREN) {
            return RES_PARERR;
        }
        memcpy(puffer + 512u * i, s_karte_bild + 512u * (block + i), 512);
    }
    return RES_OK;
}

DRESULT disk_write(BYTE pdrv, const BYTE *daten, LBA_t block, UINT zahl)
{
    (void)pdrv;
    for (UINT i = 0; i < zahl; i++) {
        if (!zugriff()) {
            return RES_NOTRDY;
        }
        if (block + i >= SEKTOREN) {
            return RES_PARERR;
        }
        if (s_schlecht_an && (nimmt_nie(block + i) || zufall(1000) < s_ablehnen)) {
            return RES_ERROR;
        }
        if (s_strom_nach >= 0 && s_strom_nach-- == 0) {
            s_strom_weg = true;
            return RES_ERROR;
        }
        memcpy(s_karte_bild + 512u * (block + i), daten + 512u * i, 512);
        if (s_schlecht_an && zufall(1000) < s_falsch_melden) {
            return RES_ERROR;
        }
    }
    return RES_OK;
}

// --- Das Gerät: dieselben Schritte in derselben Reihenfolge wie karte_einlegen und karte_auswerfen (main/kb_rp_main.c) ---

static FATFS s_fs;
static kb_abt_karte_t s_karte;
static kb_abt_stand_t s_stand;
static uint8_t s_buch;

static void auswerfen(void)
{
    kb_rp_platz_karte(NULL);
    f_unmount("");
}

static bool einlegen(void)
{
    s_gewartet = 0;
    if (f_mount(&s_fs, "", 1) != FR_OK) {
        return false;
    }
    kb_rp_platz_karte(&s_fs);
    char ordner[KB_KARTE_WURZEL_MAX + 32];
    if (kb_karte_stand_ordner("", ordner, sizeof(ordner))) {
        kb_rp_platz_ordner(ordner);
    }
    s_buch = kb_karte_lies_buch("");
    if (kb_karte_lies_stand_buch("", &s_karte, s_buch, &s_stand) != KB_KARTE_OK) {
        auswerfen();
        return false;
    }
    return true;
}

#define SATZ "KUNIBERT/SATZ.WAV"
static const char SATZ_INHALT[] = "Es war einmal ein Ritter, der hieß Kunibert.";

static bool liest_einen_satz(void)
{
    char gelesen[sizeof(SATZ_INHALT)] = { 0 };
    FILE *f = kb_rp_fopen(SATZ, "rb");
    if (f == NULL) {
        return false;
    }
    size_t n = fread(gelesen, 1, sizeof(gelesen), f);
    fclose(f);
    return n == sizeof(gelesen) && memcmp(gelesen, SATZ_INHALT, n) == 0;
}

// Wie viele Tage gespielt sind, steht im Stand als Zweierzahl in den ersten zehn Wörtern von Tag 1. So lassen sich mehr
// Tage zählen, als die Staffel hat, und jeder Stand sieht anders aus.
static unsigned tage(void)
{
    return (s_stand.gespielt & 1u) ? s_stand.tage[0].bits[0] & 0x3ffu : 0;
}

static void setze_tage(unsigned n, bool langer_stand)
{
    s_stand.gespielt |= 1u;
    s_stand.tage[0].bits[0] = n & 0x3ffu;
    for (unsigned f = 1; langer_stand && f < 5 && f < s_karte.n_folgen; f++) { // mehr als ein Block
        s_stand.gespielt |= 1u << f;
        for (uint16_t w = 0; w < s_karte.n_woerter && w < 40; w++) {
            kb_abt_merke(&s_stand.tage[f], w);
        }
    }
}

// --- Vorbereiten ---

#define MUSS(aufruf)                                                                      \
    do {                                                                                  \
        int ergebnis_ = (int)(aufruf);                                                    \
        if (ergebnis_ != 0) {                                                             \
            printf("Vorbereiten: %s ergab %d (Zeile %d)\n", #aufruf, ergebnis_, __LINE__); \
            exit(2);                                                                      \
        }                                                                                 \
    } while (0)

static LBA_t anfang_von(const char *ordner)
{
    DIR d;
    MUSS(f_opendir(&d, ordner));
    LBA_t block = s_fs.database + (LBA_t)s_fs.csize * (d.obj.sclust - 2);
    f_closedir(&d);
    return block;
}

static void baue_karte(void)
{
    s_karte_bild = mmap(NULL, SEKTOREN * 512u, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS | MAP_NORESERVE, -1, 0);
    if (s_karte_bild == MAP_FAILED) {
        perror("mmap");
        exit(2);
    }
    static BYTE arbeit[65536];
    MKFS_PARM art = { FM_FAT32 | FM_SFD, 2, 8192, 0, STUECK * 512u };
    MUSS(f_mkfs("", &art, arbeit, sizeof(arbeit)));
    MUSS(f_mount(&s_fs, "", 1));
    MUSS(f_mkdir("KUNIBERT"));
    MUSS(f_mkdir("KUNIBERT/STAND"));
    FIL f;
    UINT n = 0;
    MUSS(f_open(&f, SATZ, FA_CREATE_ALWAYS | FA_WRITE));
    MUSS(f_write(&f, SATZ_INHALT, sizeof(SATZ_INHALT), &n));
    MUSS(f_close(&f));
    MUSS(f_open(&f, "KUNIBERT/TON.BIN", FA_CREATE_ALWAYS | FA_WRITE)); // steht für alle Tondateien
    MUSS(f_lseek(&f, GESCHICHTE));
    MUSS(f_close(&f));
    s_tabelle = s_fs.fatbase;
    s_tabelle_block = s_fs.fsize;
    s_daten = s_fs.database;
    s_ordner = anfang_von("KUNIBERT/STAND");
    MUSS(f_unmount(""));
}

static void lies_staffel(const char *name)
{
    static uint8_t daten[KB_KARTE_STAFFEL_MAX];
    FILE *f = fopen(name, "rb");
    if (f == NULL) {
        perror(name);
        exit(2);
    }
    size_t n = fread(daten, 1, sizeof(daten), f);
    fclose(f);
    MUSS(kb_abt_oeffne(&s_karte, daten, n));
}

// --- Eine Karte ---

typedef struct {
    unsigned gespeichert, mit_fehler, eingelegt, nicht_lesbar, strom_weg, gezogen, gewartet;
} zahlen_t;

static zahlen_t *s_zahlen; /**< gemeinsam mit den Kindprozessen */

static void pruefe(bool gut, unsigned long karte, unsigned tag, const char *was, unsigned a, unsigned b)
{
    if (!gut) {
        printf("FEHLER, Karte %lu, Schritt %u: %s (%u, %u)\n", karte, tag, was, a, b);
        printf("  Tabelle %u %%, Daten %u %%, Ordner %d, ablehnen %u, falsch melden %u, unlesbar %d. Nur diese: speichern.sh 1 %lu\n",
               s_nie_tabelle, s_nie_daten, s_nie_ordner, s_ablehnen, s_falsch_melden, s_unlesbar != 0, karte);
        fflush(stdout);
        _exit(3);
    }
}

static void spiele_karte(unsigned long nummer)
{
    s_zufall = (nummer + 1u) * 0x9E3779B97F4A7C15ull;
    for (int i = 0; i < 8; i++) {
        zufall(2);
    }
    s_nie_tabelle = zufall(3) ? zufall(70) : 0;
    s_nie_daten = zufall(3) ? zufall(60) : 0;
    s_nie_ordner = zufall(12) == 0;
    s_ablehnen = zufall(3) ? 0 : zufall(200);
    s_falsch_melden = zufall(4) ? 0 : zufall(100);
    unsigned heil_bis = zufall(4); // so viele Tage geht alles gut
    unsigned strom = zufall(2) ? 0 : zufall(40), ziehen = zufall(3) ? 0 : zufall(30); // von 100 Tagen
    bool lang = zufall(2);
    if (zufall(3) == 0) {
        // eine der rund 64 Stellen, an denen das Gerät nach Platz sucht, hinter der Geschichte
        DWORD schritt = s_fs.n_fatent / 128u / 64u;
        s_unlesbar = s_tabelle + schritt * (6u + zufall(50));
    }
    if (zufall(6) == 0) {
        MUSS(f_mount(&s_fs, "", 1));
        MUSS(f_unlink("KUNIBERT/STAND"));
        MUSS(f_unmount(""));
        s_ordner = 0;
        s_nie_ordner = false;
    }

    unsigned sicher = 0, hoechstens = 0;
    bool da = false;
    for (unsigned tag = 0; tag < TAGE; tag++) {
        s_schlecht_an = tag >= heil_bis;
        if (!da) {
            da = einlegen();
            if (!da) {
                s_zahlen->nicht_lesbar++;
                continue;
            }
            s_zahlen->eingelegt++;
            pruefe(tage() >= sicher, nummer, tag, "Tage fehlen: da sind, sicher waren", tage(), sicher);
            pruefe(tage() <= hoechstens, nummer, tag, "Tage zu viel: da sind, gespielt waren", tage(), hoechstens);
            sicher = tage();
        }
        if (s_schlecht_an && zufall(100) < strom) {
            s_strom_nach = zufall(14);
        }
        if (s_schlecht_an && zufall(100) < ziehen) {
            s_zieh_nach = zufall(120);
        }
        hoechstens = tage() + 1u;
        setze_tage(hoechstens, lang);
        bool ok = kb_karte_schreibe_stand_buch("", &s_karte, s_buch, &s_stand) == KB_KARTE_OK;
        bool satz = liest_einen_satz();
        pruefe(satz || s_gezogen || s_strom_weg, nummer, tag, "nach dem Speichern lässt sich kein Satz mehr lesen", ok, 0);
        pruefe(s_gewartet <= 1, nummer, tag, "wartet mehr als einmal an der unlesbaren Stelle", s_gewartet, 1);
        s_zahlen->gewartet += s_gewartet;
        s_gewartet = 0;
        ok ? s_zahlen->gespeichert++ : s_zahlen->mit_fehler++;
        if (ok) {
            sicher = hoechstens;
        }
        if (s_strom_weg || s_gezogen || !ok || zufall(3) == 0) { // nach einem Fehler liest das Gerät die Karte neu
            s_zahlen->strom_weg += s_strom_weg;
            s_zahlen->gezogen += s_gezogen;
            s_strom_weg = s_gezogen = false;
            s_strom_nach = s_zieh_nach = -1;
            auswerfen();
            da = false;
        }
        s_strom_nach = -1;
    }
    // Zum Schluss ein PC, der alles lesen und schreiben kann: Auch er findet jeden Tag.
    s_schlecht_an = false;
    s_unlesbar = 0;
    s_strom_nach = s_zieh_nach = -1;
    auswerfen();
    pruefe(einlegen(), nummer, TAGE, "zum Schluss lässt sich der Stand nicht lesen", 0, 0);
    pruefe(tage() >= sicher && tage() <= hoechstens, nummer, TAGE, "zum Schluss: da sind, sicher waren", tage(), sicher);
}

int main(int argc, char **argv)
{
    if (argc < 2 || argc > 4) {
        fprintf(stderr, "Aufruf: %s <STAFFEL.KB> [wie viele Karten] [erste Nummer]\n", argv[0]);
        return 2;
    }
    unsigned long wie_viele = argc > 2 ? strtoul(argv[2], NULL, 10) : 4000;
    unsigned long erste = argc > 3 ? strtoul(argv[3], NULL, 10) : 1;
    s_zahlen = mmap(NULL, sizeof(*s_zahlen), PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);
    if (s_zahlen == MAP_FAILED) {
        perror("mmap");
        return 2;
    }
    lies_staffel(argv[1]);
    baue_karte();
    unsigned schlecht = 0;
    for (unsigned long i = 0; i < wie_viele && schlecht < 10; i++) {
        fflush(stdout);
        pid_t kind = fork(); // Jede Karte in einem eigenen Prozess: Sie beginnt immer gleich, und ein Absturz trifft nur sie.
        if (kind == 0) {
            alarm(60);
            spiele_karte(erste + i);
            fflush(stdout);
            _exit(0);
        }
        int ende = 0;
        if (kind < 0 || waitpid(kind, &ende, 0) != kind) {
            perror("fork");
            return 2;
        }
        if (WIFSIGNALED(ende)) {
            printf("FEHLER, Karte %lu: %s\n", erste + i, WTERMSIG(ende) == SIGALRM ? "hängt" : strsignal(WTERMSIG(ende)));
        } else if (WEXITSTATUS(ende) != 0 && WEXITSTATUS(ende) != 3) {
            printf("FEHLER, Karte %lu: Ende mit %d\n", erste + i, WEXITSTATUS(ende));
        }
        schlecht += !WIFEXITED(ende) || WEXITSTATUS(ende) != 0;
    }
    printf("Speichern auf %lu fast kaputten Karten: %u Mal gespeichert, %u Mal misslungen, %u Mal eingelegt (%u Mal nicht "
           "lesbar), %u Mal Strom weg, %u Mal gezogen, %u Mal gewartet. %s\n",
           wie_viele, s_zahlen->gespeichert, s_zahlen->mit_fehler, s_zahlen->eingelegt, s_zahlen->nicht_lesbar,
           s_zahlen->strom_weg, s_zahlen->gezogen, s_zahlen->gewartet,
           schlecht == 0 ? "Kein Tag ging verloren." : "NICHT BESTANDEN.");
    return schlecht == 0 ? 0 : 1;
}
