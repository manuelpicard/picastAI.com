#pragma once

// Prüfstand: Ersatz für FatFs (ff.h aus no-OS-FatFS-SD-SDIO-SPI-RPi-Pico). Die Speicherkarte ist ein Ordner auf dem
// Rechner; Tondateien kann der Prüfstand auch selbst erzeugen (nur ihre Länge zählt). Geschrieben wird wie bei FatFs:
// f_open mit FA_CREATE_ALWAYS legt die Datei sofort leer an, der Inhalt steht erst nach f_close auf der Karte.
// So lässt sich der Strom an jeder Stelle eines Schreibvorgangs abschalten (pruefstand.c, "Strom aus").

#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>

typedef unsigned char BYTE;
typedef unsigned int UINT;
typedef uint32_t DWORD;
typedef uint32_t LBA_t;
typedef uint64_t FSIZE_t;
typedef char TCHAR;

typedef enum {
    FR_OK = 0,
    FR_DISK_ERR,
    FR_INT_ERR,
    FR_NOT_READY,
    FR_NO_FILE,
    FR_NO_PATH,
    FR_INVALID_NAME,
    FR_DENIED,
    FR_EXIST,
    FR_INVALID_OBJECT,
    FR_WRITE_PROTECTED,
    FR_INVALID_DRIVE,
    FR_NOT_ENABLED,
    FR_NO_FILESYSTEM,
    FR_MKFS_ABORTED,
    FR_TIMEOUT,
    FR_LOCKED,
    FR_NOT_ENOUGH_CORE,
    FR_TOO_MANY_OPEN_FILES,
    FR_INVALID_PARAMETER
} FRESULT;

#define FA_READ          0x01
#define FA_WRITE         0x02
#define FA_CREATE_ALWAYS 0x08

#define FS_FAT32 3

/** Nur, was main/kb_rp_platz.c liest. Der Prüfstand hat keine Belegungstabelle: fs_type bleibt 0 (test_platz.c setzt mehr). */
typedef struct {
    BYTE fs_type;
    BYTE pdrv;
    DWORD last_clst;
    DWORD n_fatent;
    LBA_t fatbase;
} FATFS;

typedef struct {
    int art;          /**< 1 Datei auf dem Rechner (lesen), 2 Tondatei des Prüfstands, 3 schreiben */
    FILE *f;
    char pfad[1200];
    char name[64];    /**< Name auf der Karte, zum Beispiel KUNIBERT/T/000/00012.WAV */
    uint8_t *puffer;  /**< beim Schreiben: steht erst nach f_close auf der Karte */
    size_t n, platz;
    FSIZE_t pos, groesse;
    uint32_t werte;   /**< Tondatei des Prüfstands: so viele Abtastwerte */
    uint64_t auf_us;  /**< wann geöffnet (Zeit seit dem Einschalten) */
} FIL;

FRESULT f_mount(FATFS *fs, const TCHAR *path, BYTE opt);
FRESULT f_unmount(const TCHAR *path);
FRESULT f_open(FIL *fp, const TCHAR *path, BYTE mode);
FRESULT f_close(FIL *fp);
FRESULT f_read(FIL *fp, void *buff, UINT btr, UINT *br);
FRESULT f_write(FIL *fp, const void *buff, UINT btw, UINT *bw);
FRESULT f_lseek(FIL *fp, FSIZE_t ofs);
FSIZE_t f_tell(FIL *fp);
FSIZE_t f_size(FIL *fp);
FRESULT f_unlink(const TCHAR *path);
FRESULT f_rename(const TCHAR *path_old, const TCHAR *path_new);
FRESULT f_mkdir(const TCHAR *path);
