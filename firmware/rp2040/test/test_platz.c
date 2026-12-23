// Prüft main/kb_rp_platz.c auf dem Rechner: An welche Stelle der Karte schreibt das Gerät, und was tut es, wenn die Karte
// dort nichts annimmt? pruefstand.sh übersetzt und startet dies vor den Szenarien. Die Belegungstabelle (FAT) ist hier
// eine Liste: je Block nur, ob etwas darin steht.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "diskio.h"
#include "kb_rp_platz.h"

#define FATBASIS 8224u /**< so weit vorn auf der Karte liegt die Tabelle (Partition ab 4 MB, dann 32 Blöcke) */
#define VIELE    9000u
#define PC_WERT  77u   /**< diesen Wert hat der PC hinterlassen: Dort würde FatFs suchen */

static int s_fehler;
static int s_geprueft;

static void pruefe(int gut, const char *was)
{
    s_geprueft++;
    if (!gut) {
        s_fehler++;
        printf("FEHLER: %s\n", was);
    }
}

static BYTE s_belegt[VIELE]; /**< je Block der Tabelle: 0 leer, 1 steht etwas darin */
static DWORD s_bloecke;
static DWORD s_kaputt;       /**< dieser Block lässt sich nicht lesen (0: alle gehen) */
static unsigned s_gelesen;
static unsigned s_unlesbar;  /**< so oft wartete das Gerät an diesem Block */
static unsigned s_eingebunden; /**< so oft band das Gerät die Karte neu ein */
static bool s_stumm;           /**< die Karte antwortet nicht mehr */
static FATFS s_fs;

DRESULT disk_read(BYTE pdrv, BYTE *buff, LBA_t sector, UINT count)
{
    s_gelesen++;
    if (pdrv != 0 || count != 1 || sector < FATBASIS || sector - FATBASIS >= s_bloecke) {
        pruefe(0, "liest nur in der Tabelle, Block für Block");
        return RES_ERROR;
    }
    DWORD block = sector - FATBASIS;
    if (s_kaputt != 0 && block == s_kaputt) {
        s_unlesbar++;
        return RES_ERROR;
    }
    memset(buff, 0, 512);
    if (s_belegt[block]) {
        buff[rand() % 512] = 0x0f; // ein einziges Byte irgendwo im Block reicht
    }
    return RES_OK;
}

FRESULT f_mount(FATFS *fs, const TCHAR *path, BYTE opt)
{
    pruefe(fs == &s_fs && path[0] == '\0' && opt == 1, "bindet dieselbe Karte neu ein, und zwar sofort");
    s_eingebunden++;
    s_fs.fs_type = s_stumm ? 0 : FS_FAT32;
    s_fs.last_clst = PC_WERT; // FatFs liest ihn wieder von der Karte
    return s_stumm ? FR_DISK_ERR : FR_OK;
}

static unsigned s_ordner;    /**< so oft wollte das Gerät einen Ordner anlegen */
static FRESULT s_antwort[8]; /**< was die Karte dazu sagt, der Reihe nach */

FRESULT f_mkdir(const TCHAR *path)
{
    pruefe(strcmp(path, "KUNIBERT/STAND") == 0, "der Ordner für den Stand");
    return s_antwort[s_ordner++ % 8];
}

/** Eine Karte mit so vielen Stücken; die ersten Blöcke der Tabelle sind belegt. */
static void karte(DWORD stuecke, DWORD belegt)
{
    kb_rp_platz_karte(NULL); // die alte ist ausgeworfen
    memset(s_belegt, 0, sizeof(s_belegt));
    memset(s_belegt, 1, belegt);
    s_bloecke = (stuecke + 2) / 128;
    s_kaputt = 0;
    s_fs = (FATFS){ .fs_type = FS_FAT32, .pdrv = 0, .last_clst = PC_WERT, .n_fatent = stuecke + 2, .fatbase = FATBASIS };
}

/** Der Block der Tabelle, in dem das Gerät schreibt (-1: FatFs sucht wie immer). */
static long gewaehlt(void)
{
    DWORD sonst = kb_rp_platz_vor();
    pruefe(sonst == PC_WERT, "kb_rp_platz_vor liefert, wo FatFs sonst gesucht hätte");
    DWORD davor = s_fs.last_clst;
    s_fs.last_clst = davor + 1; // FatFs legt etwas an und merkt sich das Stück
    kb_rp_platz_zurueck(sonst);
    if (davor == PC_WERT) {
        pruefe(s_fs.last_clst == PC_WERT + 1, "ohne freie Stelle bleibt, was FatFs sich gemerkt hat");
        return -1;
    }
    pruefe(s_fs.last_clst == PC_WERT, "danach steht wieder da, was der PC hinterlassen hat");
    pruefe((davor + 1) % 128 == 0, "die Suche beginnt am Anfang eines Blocks der Tabelle");
    return (long)((davor + 1) / 128);
}

/** Bindet die Karte ein und liefert, wo das Gerät schreibt. */
static long stelle(void)
{
    s_gelesen = 0;
    kb_rp_platz_karte(&s_fs);
    return gewaehlt();
}

int main(void)
{
    srand(1);
    // 16 GB mit Stücken von 32 KB: 3750 Blöcke, Schritt 58. Die Geschichte (1,3 GB) belegt die ersten 330.
    karte(480000, 330);
    pruefe(stelle() == 406, "16 GB: Block 348 und 406 sind leer, genommen wird der zweite");
    pruefe(s_gelesen == 7, "dafür liest das Gerät sieben Blöcke");

    // Beim nächsten Mal steht der Stand schon dort: die nächsten zwei leeren Stellen hintereinander. Ist er dort wieder
    // gelöscht, geht es zurück.
    s_belegt[406] = 1;
    pruefe(stelle() == 522, "steht in 406 schon der Stand, wird es 522 (davor ist 464 leer)");
    s_belegt[406] = 0;
    s_belegt[522] = 1;
    pruefe(stelle() == 406, "und danach wieder 406");

    karte(480000, 1);
    pruefe(stelle() == 116, "fast leere Karte: die zweite Stelle");

    // Ein Loch mitten in der Geschichte ist auch recht: In dem Block steht dann nichts von ihr.
    karte(480000, 200);
    memset(s_belegt + 300, 1, 900);
    pruefe(stelle() == 290, "ein Loch in der Geschichte, groß genug für zwei Stellen");

    // Eine beschädigte Karte: Jeder Leseversuch an einer kaputten Stelle dauert rund sechs Sekunden. Nach dem ersten hört
    // das Gerät auf zu suchen (vorher: an bis zu 64 Stellen, also minutenlang), und FatFs sucht wie immer.
    karte(480000, 330);
    s_kaputt = 348;
    pruefe(stelle() == -1, "nach einem Lesefehler sucht FatFs wie immer");
    pruefe(s_gelesen == 6, "und das Gerät liest keine Stelle mehr danach");
    karte(480000, 330);
    s_kaputt = 464;
    pruefe(stelle() == 406, "eine kaputte Stelle hinter dem gefundenen Platz stört nicht");

    // Die Karte ist voll, oder nur am Ende ist noch eine einzige Stelle leer: FatFs sucht wie immer.
    karte(480000, 3750);
    pruefe(stelle() == -1, "volle Karte");
    pruefe(s_gelesen <= 72, "auch dafür liest das Gerät höchstens 72 Blöcke");
    karte(480000, 3700);
    pruefe(stelle() == -1, "eine einzige leere Stelle am Ende reicht nicht");

    // Die kleinste und die größte Karte: FAT32 hat mindestens 65.526 Stücke; 32 GB haben rund eine Million.
    karte(65526, 100);
    pruefe(stelle() == 112, "kleinste Karte: Schritt 7");
    karte(1048000, 330);
    pruefe(stelle() == 508, "32 GB: Schritt 127");

    // Kein FAT32 (exFAT, FAT16) und keine Karte: Das Gerät liest nichts und stört FatFs nicht.
    karte(480000, 330);
    s_fs.fs_type = 4;
    pruefe(stelle() == -1 && s_gelesen == 0, "exFAT: FatFs sucht wie immer");
    kb_rp_platz_karte(NULL);
    s_fs.last_clst = 5;
    pruefe(kb_rp_platz_vor() == 0 && s_fs.last_clst == 5, "ohne Karte geschieht nichts");
    kb_rp_platz_zurueck(9);
    pruefe(s_fs.last_clst == 5, "ohne Karte geschieht nichts, auch danach");

    // Die Karte nimmt einen Block nicht an: Vor dem nächsten Zugriff bindet das Gerät sie neu ein, einmal, und schreibt
    // dann an einer anderen Stelle. Andere Ergebnisse (Datei fehlt, Ordner ist schon da, Karte voll) ändern nichts.
    karte(480000, 330);
    pruefe(stelle() == 406, "vorher 406");
    const FRESULT harmlos[] = { FR_OK, FR_NO_FILE, FR_NO_PATH, FR_EXIST, FR_DENIED, FR_INVALID_OBJECT };
    for (size_t i = 0; i < sizeof(harmlos) / sizeof(harmlos[0]); i++) {
        kb_rp_platz_ergebnis(harmlos[i]);
    }
    pruefe(kb_rp_platz_bereit() && s_eingebunden == 0 && gewaehlt() == 406, "alles angenommen: Es bleibt, wie es ist");
    kb_rp_platz_ergebnis(FR_DISK_ERR);
    kb_rp_platz_ergebnis(FR_OK); // FatFs hält den Block trotzdem noch fest
    pruefe(s_eingebunden == 0 && kb_rp_platz_bereit() && s_eingebunden == 1, "nicht angenommen: neu eingebunden");
    pruefe(gewaehlt() == 522, "und geschrieben wird künftig in 522 (464 ist auch leer)");
    pruefe(kb_rp_platz_bereit() && s_eingebunden == 1, "das genügt einmal");
    kb_rp_platz_ergebnis(FR_DISK_ERR);
    pruefe(kb_rp_platz_bereit() && gewaehlt() == 638, "geht es auch dort nicht, wieder weiter hinten (580 ist auch leer)");
    // Kommt dahinter keine Stelle mehr, sucht FatFs selbst. Geht es auch dort nicht, beginnt die Suche wieder vorn.
    memset(s_belegt + 696, 1, 3750 - 696);
    kb_rp_platz_ergebnis(FR_DISK_ERR);
    pruefe(kb_rp_platz_bereit() && gewaehlt() == -1, "dahinter ist alles belegt: FatFs sucht selbst");
    kb_rp_platz_ergebnis(FR_DISK_ERR);
    pruefe(kb_rp_platz_bereit() && gewaehlt() == 406, "und danach wieder die erste Stelle");
    // Die Karte ist gezogen: Auch das Einbinden geht nicht. Bei jedem Zugriff kommt ein Versuch, mehr nicht.
    kb_rp_platz_ergebnis(FR_DISK_ERR);
    s_stumm = true;
    s_eingebunden = 0;
    pruefe(!kb_rp_platz_bereit() && s_eingebunden == 1 && !kb_rp_platz_bereit() && s_eingebunden == 2, "gezogene Karte");
    s_stumm = false;
    pruefe(kb_rp_platz_bereit() && s_eingebunden == 3 && gewaehlt() == 522, "steckt sie wieder, geht es weiter");
    // Eine neue Karte fängt von vorn an: keine Stelle gilt als schlecht, nichts als abgelehnt.
    kb_rp_platz_ergebnis(FR_DISK_ERR);
    kb_rp_platz_karte(NULL);
    pruefe(stelle() == 406 && kb_rp_platz_bereit() && s_eingebunden == 3, "nach dem Auswerfen ist alles vergessen");
    kb_rp_platz_karte(NULL);
    kb_rp_platz_ergebnis(FR_DISK_ERR);
    pruefe(kb_rp_platz_bereit() && s_eingebunden == 3, "ohne Karte geschieht nichts");
    // Nimmt die Karte in 406 nichts an und lässt sich dahinter 464 nicht lesen, wartet das Gerät dort einmal (6 s), nicht
    // bei jedem Versuch. Danach sucht FatFs selbst: Es fände sonst immer wieder 406.
    kb_rp_platz_karte(NULL);
    karte(480000, 330);
    s_kaputt = 464;
    pruefe(stelle() == 406, "464 ist kaputt: Davor stört es nicht");
    unsigned gewartet = 0;
    const long reihe[] = { -1, 406, -1, 406 };
    for (size_t i = 0; i < sizeof(reihe) / sizeof(reihe[0]); i++) {
        kb_rp_platz_ergebnis(FR_DISK_ERR);
        s_unlesbar = 0;
        pruefe(kb_rp_platz_bereit() && gewaehlt() == reihe[i], "abwechselnd dort, wo FatFs selbst sucht, und in 406");
        gewartet += s_unlesbar;
    }
    pruefe(gewartet == 1, "und nur einmal an der kaputten Stelle gewartet");
    kb_rp_platz_karte(NULL);
    s_kaputt = 0;
    s_belegt[406] = 1;
    pruefe(stelle() == 522, "nach dem Auswerfen ist auch die kaputte Stelle vergessen");
    // Der Ordner STAND: bis zu vier Versuche, jedes Mal nach neuem Einbinden, aber nur, wenn die Karte nichts annahm.
    const struct {
        FRESULT antwort[4];
        unsigned versuche, eingebunden;
    } faelle[] = {
        { { FR_OK }, 1, 0 },
        { { FR_EXIST }, 1, 0 }, // er ist schon da: der gewöhnliche Fall
        { { FR_DENIED }, 1, 0 },
        { { FR_DISK_ERR, FR_DISK_ERR, FR_DISK_ERR, FR_OK }, 4, 3 },
        { { FR_DISK_ERR, FR_EXIST }, 2, 1 },
        { { FR_DISK_ERR, FR_DISK_ERR, FR_DISK_ERR, FR_DISK_ERR }, 4, 3 },
    };
    for (size_t i = 0; i < sizeof(faelle) / sizeof(faelle[0]); i++) {
        karte(480000, 330);
        stelle();
        memcpy(s_antwort, faelle[i].antwort, sizeof(faelle[i].antwort));
        s_ordner = s_eingebunden = 0;
        kb_rp_platz_ordner("KUNIBERT/STAND");
        pruefe(s_ordner == faelle[i].versuche && s_eingebunden == faelle[i].eingebunden, "Ordner STAND: so viele Versuche");
    }
    pruefe(kb_rp_platz_bereit() && s_eingebunden == 4, "nahm die Karte ihn gar nicht an, wird sie danach neu eingebunden");
    // Auf der vollen Karte sucht FatFs selbst; auch dann hilft nur neu einbinden.
    s_eingebunden = 0;
    karte(480000, 3750);
    pruefe(stelle() == -1, "volle Karte: FatFs sucht wie immer");
    kb_rp_platz_ergebnis(FR_DISK_ERR);
    pruefe(kb_rp_platz_bereit() && s_eingebunden == 1 && gewaehlt() == -1, "volle Karte: neu eingebunden, FatFs sucht wie immer");

    // Zufällige Karten: Der gewählte Block ist immer leer, und der Block an der Stelle davor auch.
    unsigned gefunden = 0;
    for (int i = 0; i < 20000; i++) {
        karte(65526u + (DWORD)(rand() % 1000000), 0);
        int dichte = rand() % 100;
        for (DWORD b = 0; b < s_bloecke; b++) {
            s_belegt[b] = rand() % 100 < dichte;
        }
        long b = stelle();
        DWORD schritt = s_bloecke / 64;
        if (b >= 0) {
            gefunden++;
            pruefe(b < (long)s_bloecke && !s_belegt[b] && !s_belegt[b - (long)schritt], "zufällige Karte: die Stelle ist leer");
        }
    }
    pruefe(gefunden > 15000, "zufällige Karten: Meist gibt es eine Stelle");

    printf("test_platz: %d geprüft, %d Fehler\n", s_geprueft, s_fehler);
    return s_fehler ? 1 : 0;
}
