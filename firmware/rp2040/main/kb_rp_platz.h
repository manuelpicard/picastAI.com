#pragma once
// Wohin das Gerät auf der Speicherkarte schreibt: an eine Stelle weitab von der Geschichte (seit 22.12.2026). Und was
// geschieht, wenn die Karte dort nichts annimmt (unten, seit 23.12.2026).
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
// Nimmt die Karte einen Block nicht an, hält FatFs ihn fest und will ihn vor jedem weiteren Zugriff noch einmal
// schreiben. Solange das scheitert, liest es auch nichts mehr, keinen einzigen Satz: Der Tag endete dann ohne das
// Abendlied, und ohne den Ordner STAND wurde die Karte nie bereit. Darum bindet das Gerät die Karte danach neu ein (das
// vergisst den Block) und schreibt künftig weiter hinten, wenn dort nichts mehr frei ist, wo FatFs selbst etwas findet.
// kb_karte.c versucht eine Datei bis zu viermal (KB_KARTE_SCHREIB_VERSUCHE).
//
// Test: test/test_platz.c, test/test_speichern.c (Zufallskarten mit dem echten FatFs) und die Szenarien strom-weg,
// ohne-stand-ordner, unlesbar und schreibfehler im Emulator (test/emulator).
#include <stdbool.h>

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

/** Nach jedem Aufruf von FatFs, der auf die Karte schreibt: Nahm sie es an? */
void kb_rp_platz_ergebnis(FRESULT fr);

/**
 * Vor jedem Zugriff auf eine Datei; es darf keine offen sein. Nahm die Karte zuletzt etwas nicht an, wird sie neu
 * eingebunden. false: Auch das geht nicht, die Karte antwortet nicht mehr.
 */
bool kb_rp_platz_bereit(void);

/** Legt einen Ordner an, wenn es ihn noch nicht gibt, mit so vielen Versuchen wie kb_karte.c bei einer Datei. */
void kb_rp_platz_ordner(const TCHAR *name);
