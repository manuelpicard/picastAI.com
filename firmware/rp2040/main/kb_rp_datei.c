// Dateien auf der Speicherkarte für kb_karte.c (siehe kb_rp_datei.h). Nur lesen ("rb") und neu schreiben ("wb");
// mehr braucht kb_karte.c nicht. Was es schreibt, kommt an eine Stelle weitab von der Geschichte; nimmt die Karte dort
// nichts an, an eine andere (kb_rp_platz.h). Es ist immer nur eine Datei offen.
#define _GNU_SOURCE // fopencookie
#include <errno.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/types.h>

#include "ff.h"

#include "kb_rp_platz.h"

int kb_rp_umbenennen(const char *alt, const char *neu);
int kb_rp_remove(const char *name);
FILE *kb_rp_fopen(const char *name, const char *art);

static int fehler_nach_errno(FRESULT fr)
{
    switch (fr) {
    case FR_OK:
        return 0;
    case FR_NO_FILE:
    case FR_NO_PATH:
        return ENOENT;
    case FR_EXIST:
        return EEXIST;
    case FR_DENIED:
    case FR_WRITE_PROTECTED:
        return EACCES;
    case FR_NOT_ENOUGH_CORE:
        return ENOMEM;
    default:
        return EIO;
    }
}

static ssize_t lies(void *c, char *puffer, size_t n)
{
    UINT gelesen = 0;
    FRESULT fr = f_read((FIL *)c, puffer, (UINT)n, &gelesen);
    if (fr != FR_OK) {
        errno = fehler_nach_errno(fr);
        return -1;
    }
    return (ssize_t)gelesen;
}

static ssize_t schreibe(void *c, const char *puffer, size_t n)
{
    UINT geschrieben = 0;
    DWORD sonst = kb_rp_platz_vor();
    FRESULT fr = f_write((FIL *)c, puffer, (UINT)n, &geschrieben);
    kb_rp_platz_zurueck(sonst);
    kb_rp_platz_ergebnis(fr);
    if (fr != FR_OK) {
        errno = fehler_nach_errno(fr);
        return -1;
    }
    if (geschrieben < n) {
        errno = ENOSPC; // Karte voll
    }
    return (ssize_t)geschrieben;
}

static int suche(void *c, off_t *wo, int von)
{
    FIL *f = (FIL *)c;
    FSIZE_t ziel;
    switch (von) {
    case SEEK_SET:
        ziel = (FSIZE_t)*wo;
        break;
    case SEEK_CUR:
        ziel = f_tell(f) + (FSIZE_t)*wo;
        break;
    case SEEK_END:
        ziel = f_size(f) + (FSIZE_t)*wo;
        break;
    default:
        errno = EINVAL;
        return -1;
    }
    FRESULT fr = f_lseek(f, ziel);
    if (fr != FR_OK) {
        errno = fehler_nach_errno(fr);
        return -1;
    }
    *wo = (off_t)f_tell(f);
    return 0;
}

static int schliesse(void *c)
{
    FRESULT fr = f_close((FIL *)c); // schreibt auch Verzeichnis und Belegung auf die Karte
    kb_rp_platz_ergebnis(fr);
    free(c);
    if (fr != FR_OK) {
        errno = fehler_nach_errno(fr);
        return -1;
    }
    return 0;
}

FILE *kb_rp_fopen(const char *name, const char *art)
{
    BYTE modus;
    if (strcmp(art, "rb") == 0 || strcmp(art, "r") == 0) {
        modus = FA_READ;
    } else if (strcmp(art, "wb") == 0 || strcmp(art, "w") == 0) {
        modus = FA_CREATE_ALWAYS | FA_WRITE;
    } else {
        errno = EINVAL;
        return NULL;
    }
    if (!kb_rp_platz_bereit()) {
        errno = EIO;
        return NULL;
    }
    FIL *f = malloc(sizeof(FIL));
    if (f == NULL) {
        errno = ENOMEM;
        return NULL;
    }
    DWORD sonst = kb_rp_platz_vor(); // auch beim Lesen harmlos: Dabei sucht FatFs keinen Platz
    FRESULT fr = f_open(f, name, modus);
    kb_rp_platz_zurueck(sonst);
    if (modus != FA_READ) {
        kb_rp_platz_ergebnis(fr);
    }
    if (fr != FR_OK) {
        free(f);
        errno = fehler_nach_errno(fr);
        return NULL;
    }
    cookie_io_functions_t wege = { lies, schreibe, suche, schliesse };
    FILE *datei = fopencookie(f, art, wege);
    if (datei == NULL) {
        f_close(f);
        free(f);
        errno = ENOMEM;
    }
    return datei;
}

int kb_rp_remove(const char *name)
{
    if (!kb_rp_platz_bereit()) {
        errno = EIO;
        return -1;
    }
    FRESULT fr = f_unlink(name);
    kb_rp_platz_ergebnis(fr);
    if (fr != FR_OK) {
        errno = fehler_nach_errno(fr);
        return -1;
    }
    return 0;
}

int kb_rp_umbenennen(const char *alt, const char *neu)
{
    if (!kb_rp_platz_bereit()) {
        errno = EIO;
        return -1;
    }
    FRESULT fr = f_rename(alt, neu);
    kb_rp_platz_ergebnis(fr);
    if (fr != FR_OK) {
        errno = fehler_nach_errno(fr);
        return -1;
    }
    return 0;
}
