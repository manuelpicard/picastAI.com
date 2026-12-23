#pragma once

// Prüfstand: Ersatz für diskio.h von FatFs. Nur main/kb_rp_platz.c liest so, einzelne Blöcke der Belegungstabelle.
// pruefstand.c hat keine Tabelle (disk_read schlägt fehl), test_platz.c eine nachgebaute.

#include "ff.h"

typedef enum { RES_OK = 0, RES_ERROR } DRESULT;

DRESULT disk_read(BYTE pdrv, BYTE *buff, LBA_t sector, UINT count);
