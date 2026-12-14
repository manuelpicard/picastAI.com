#pragma once

// Dateien auf der Speicherkarte für kb_karte.c: fopen, remove und rename über FatFs.
// kb_karte.c nutzt nur die Dateifunktionen der C-Bibliothek. Auf dem RP2040 gibt es kein Dateisystem darunter; darum
// bindet CMakeLists.txt diese Datei beim Übersetzen von kb_karte.c vorweg ein (-include), und die drei Namen gehen
// auf die Fassungen unten. fread, fwrite, fflush und fclose bleiben die der C-Bibliothek: Der FILE kommt von
// fopencookie (newlib) und liest und schreibt über FatFs.

#include <stdio.h>

FILE *kb_rp_fopen(const char *name, const char *art);
int kb_rp_remove(const char *name);
/** Wie FAT: scheitert, wenn das Ziel schon da ist (kb_karte.c löscht es vorher). */
int kb_rp_umbenennen(const char *alt, const char *neu);

#define fopen  kb_rp_fopen
#define remove kb_rp_remove
#define KB_KARTE_UMBENENNEN kb_rp_umbenennen
