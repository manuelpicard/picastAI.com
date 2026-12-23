// Wohin das Gerät auf der Speicherkarte schreibt (siehe kb_rp_platz.h).
#include "kb_rp_platz.h"

#include <stdbool.h>
#include <stddef.h>

#include "diskio.h"

#define BLOCK    512u /**< so viele Byte hat ein Block der Karte */
#define JE_BLOCK 128u /**< so viele Stücke der Karte beschreibt ein Block der Belegungstabelle (FAT32: 4 Byte je Stück) */
#define STELLEN  64u  /**< an rund so vielen Stellen, gleichmäßig über die Karte verteilt, wird nachgesehen */

static FATFS *s_fs;
static DWORD s_davor; /**< das letzte Stück vor der freien Stelle; 0: keine Stelle, FatFs sucht wie immer */

/** Gehört an dieser Stelle der Tabelle noch kein Stück der Karte zu einer Datei? */
static bool leer(DWORD block)
{
    static BYTE inhalt[BLOCK]; // nicht auf dem Stapel (4 KB)
    if (disk_read(s_fs->pdrv, inhalt, s_fs->fatbase + block, 1) != RES_OK) {
        return false;
    }
    for (size_t i = 0; i < BLOCK; i++) {
        if (inhalt[i] != 0) {
            return false;
        }
    }
    return true;
}

void kb_rp_platz_karte(FATFS *fs)
{
    s_fs = fs;
    s_davor = 0;
    if (fs == NULL || fs->fs_type != FS_FAT32) {
        return;
    }
    DWORD bloecke = fs->n_fatent / JE_BLOCK; // nur ganze; FAT32 hat immer mindestens 511
    DWORD schritt = bloecke / STELLEN;
    bool vorige_leer = false;
    for (DWORD b = schritt; schritt > 0 && b < bloecke; b += schritt) {
        bool diese_leer = leer(b);
        if (diese_leer && vorige_leer) {
            s_davor = b * JE_BLOCK - 1; // FatFs sucht ab dem Stück danach
            return;
        }
        vorige_leer = diese_leer;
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
    if (s_fs != NULL) {
        s_fs->last_clst = sonst;
    }
}
