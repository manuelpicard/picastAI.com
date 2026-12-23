// Wohin das Gerät auf der Speicherkarte schreibt, und was geschieht, wenn sie nichts annimmt (siehe kb_rp_platz.h).
#include "kb_rp_platz.h"

#include <stddef.h>

#include "diskio.h"

#include "kb_karte.h"

#define BLOCK    512u /**< so viele Byte hat ein Block der Karte */
#define JE_BLOCK 128u /**< so viele Stücke der Karte beschreibt ein Block der Belegungstabelle (FAT32: 4 Byte je Stück) */
#define STELLEN  64u  /**< an rund so vielen Stellen, gleichmäßig über die Karte verteilt, wird nachgesehen */

static FATFS *s_fs;
static DWORD s_davor;    /**< das letzte Stück vor der freien Stelle; 0: keine Stelle, FatFs sucht wie immer */
static DWORD s_ab;       /**< erst ab diesem Block der Tabelle suchen: Davor nahm die Karte schon etwas nicht an */
static DWORD s_bis;      /**< dieser Block ließ sich nicht lesen: nur davor suchen; 0: alle ließen sich lesen */
static bool s_abgelehnt; /**< die Karte nahm etwas nicht an und ist noch nicht neu eingebunden */

typedef enum { BELEGT, LEER, UNLESBAR } stelle_t;

/** Gehört an dieser Stelle der Tabelle schon ein Stück der Karte zu einer Datei? */
static stelle_t sieh_nach(DWORD block)
{
    static BYTE inhalt[BLOCK]; // nicht auf dem Stapel (4 KB)
    if (block < s_ab) {
        return BELEGT;
    }
    if (disk_read(s_fs->pdrv, inhalt, s_fs->fatbase + block, 1) != RES_OK) {
        return UNLESBAR;
    }
    for (size_t i = 0; i < BLOCK; i++) {
        if (inhalt[i] != 0) {
            return BELEGT;
        }
    }
    return LEER;
}

void kb_rp_platz_karte(FATFS *fs)
{
    s_fs = fs;
    s_davor = 0;
    s_abgelehnt = false;
    if (fs == NULL) {
        s_ab = s_bis = 0; // die nächste Karte ist vielleicht eine andere
        return;
    }
    if (fs->fs_type != FS_FAT32) {
        return;
    }
    DWORD bloecke = fs->n_fatent / JE_BLOCK; // nur ganze; FAT32 hat immer mindestens 511
    DWORD schritt = bloecke / STELLEN;
    DWORD ende = s_bis != 0 ? s_bis : bloecke;
    stelle_t vorige = BELEGT;
    for (DWORD b = schritt; schritt > 0 && b < ende; b += schritt) {
        stelle_t diese = sieh_nach(b);
        if (diese == UNLESBAR) {
            s_bis = b; // jeder Versuch kostet rund sechs Sekunden: Die Karte ist beschädigt, nicht an 64 Stellen warten
            return;
        }
        if (diese == LEER && vorige == LEER) {
            s_davor = b * JE_BLOCK - 1; // FatFs sucht ab dem Stück danach
            return;
        }
        vorige = diese;
    }
}

DWORD kb_rp_platz_vor(void)
{
    if (s_fs == NULL) {
        return 0;
    }
    DWORD sonst = s_fs->last_clst;
    if (s_davor != 0) {
        s_fs->last_clst = s_davor;
    }
    return sonst;
}

void kb_rp_platz_zurueck(DWORD sonst)
{
    if (s_fs != NULL && s_davor != 0) {
        s_fs->last_clst = sonst;
    }
}

void kb_rp_platz_ergebnis(FRESULT fr)
{
    s_abgelehnt = s_abgelehnt || (fr == FR_DISK_ERR && s_fs != NULL);
}

bool kb_rp_platz_bereit(void)
{
    if (!s_abgelehnt) {
        return true;
    }
    if (f_mount(s_fs, "", 1) != FR_OK) {
        return false; // beim nächsten Zugriff noch einmal
    }
    // Jedes Mal ein Stück weiter hinten. Findet sich dort nichts mehr, sucht FatFs selbst; danach geht es vorn weiter.
    s_ab = s_davor == 0 ? 0 : (s_davor + 1) / JE_BLOCK + 1;
    kb_rp_platz_karte(s_fs);
    return true;
}

void kb_rp_platz_ordner(const TCHAR *name)
{
    FRESULT fr = FR_DISK_ERR;
    for (unsigned i = 0; fr == FR_DISK_ERR && i < KB_KARTE_SCHREIB_VERSUCHE && kb_rp_platz_bereit(); i++) {
        DWORD sonst = kb_rp_platz_vor();
        fr = f_mkdir(name);
        kb_rp_platz_zurueck(sonst);
        kb_rp_platz_ergebnis(fr);
    }
}
