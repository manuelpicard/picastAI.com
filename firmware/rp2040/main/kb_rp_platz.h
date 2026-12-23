#pragma once
// Wohin das Gerät auf der Speicherkarte schreibt: an eine Stelle weitab von der Geschichte (seit 22.12.2026).
//
// Die Karte ist in Stücke geteilt (Cluster, meist 32 KB). Welches Stück zu welcher Datei gehört, steht vorn auf der Karte
// in der Belegungstabelle (FAT), je Block von 512 Byte für 128 Stücke. Sucht FatFs selbst einen Platz für den Stand,
// nimmt es das nächste freie Stück, gleich hinter der letzten Tondatei. Dann teilen sich Stand und Tondateien einen
// Block der Tabelle. Fällt der Strom aus, während das Gerät diesen Block schreibt, und verdirbt ihn die Karte dabei,
// sind bis zu 128 Stücke Ton (4 MB) nicht mehr zu finden. Die unabhängige Prüfung hat das am 22.12.2026 im Emulator
// vorgeführt: 17 Sätze fehlten, auch das Menü.
//
// Darum sucht das Gerät nach dem Einbinden der Karte eine Stelle, an der die Tabelle leer ist, und legt alles, was es
// schreibt, dort an. Nachgesehen wird an rund 64 Stellen der Karte; das kostet wenige Millisekunden. Zwei leere Stellen
// hintereinander müssen es sein, genommen wird die zweite: So liegt immer ein Stück Tabelle dazwischen. Gibt es keine
// (die Karte ist voll), lässt sich die Tabelle dort nicht lesen (die Karte ist beschädigt) oder ist es kein FAT32,
// sucht FatFs wie immer; das Gerät geht dann trotzdem.
//
// Test: test/test_platz.c und die Szenarien strom-weg, ohne-stand-ordner und unlesbar im Emulator (test/emulator).
#include "ff.h"

/** Nach jedem Einbinden (f_mount) rufen, vor dem ersten Schreiben. NULL: keine Karte mehr. */
void kb_rp_platz_karte(FATFS *fs);

/**
 * Vor jedem Aufruf von FatFs, der etwas anlegt (f_open zum Schreiben, f_write, f_mkdir): FatFs sucht dann an der freien
 * Stelle. Liefert, wo es sonst gesucht hätte; das bekommt danach kb_rp_platz_zurueck.
 */
DWORD kb_rp_platz_vor(void);

/**
 * Nach dem Aufruf. FatFs schreibt diesen Wert auch auf die Karte, und ein PC fängt dort an, wenn er neue Dateien
 * darauf kopiert. Er soll weiter hinter den Tondateien anfangen, nicht beim Stand. Ohne freie Stelle bleibt, was FatFs
 * sich gemerkt hat: Es sucht beim nächsten Mal ein Stück weiter hinten und kommt so meist von den Tondateien weg.
 */
void kb_rp_platz_zurueck(DWORD sonst);
