#pragma once

// Speicherkarte des Grundgeräts (Richtung C, Stufe 1): die Dateien im Ordner KUNIBERT lesen, Tondateien
// Block für Block weitergeben, einen Tag durchspielen und den Stand sicher schreiben.
// Nur C und die Dateifunktionen der C-Bibliothek (fopen, rename, remove). Auf dem Gerät gehen sie über die
// FAT-Einbindung von ESP-IDF auf die Karte, auf dem Rechner auf einen Ordner. Darum ist alles hier auf dem
// Rechner getestet (test/test_karte.c). Kein Netz, kein Mikrofon; die Karte trägt nur die Geschichte.

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#include "kb_abenteuer.h"

/** So lang darf die Wurzel der Karte höchstens sein (auf dem Gerät "/sd"). */
#define KB_KARTE_WURZEL_MAX  96
/** Größer wird STAFFEL.KB nicht gelesen (eine Staffel hat wenige Kilobyte). */
#define KB_KARTE_STAFFEL_MAX (256u * 1024u)
/** Größer wird der Stand nicht gelesen und nicht geschrieben. */
#define KB_KARTE_STAND_MAX   (64u * 1024u)
/**
 * So viele Tondateien liegen in einem Unterordner (seit Karte Format 10): Tonstück 4217 ist T/042/04217.WAV, Klang 3
 * ist K/000/00003.WAV. Wie TON_JE_ORDNER in abenteuer/karte.mjs.
 *
 * Warum: FAT sucht eine Datei, indem es den Ordner von vorn durchliest. Lagen alle 4290 Tonstücke einer Staffel in
 * einem Ordner, las das Gerät für die hinteren bis zu 270 Sektoren, bevor der Ton begann. Im Emulator (echte
 * RP2040-Firmware, 22.12.2026) gab das am Ende der Staffel zwischen allen Sätzen eine Pause von 0,1 s (schnelle
 * Karte) bis 0,5 s (2 ms je Sektor). Mit Unterordnern sind es höchstens rund 10 Sektoren.
 */
#define KB_KARTE_TON_JE_ORDNER 100u
/**
 * In diesem Ordner unter KUNIBERT liegen der Stand und das gewählte Buch (seit Karte Format 10). Das Gerät schreibt
 * nur hier. So ändert es nie den Ordner, in dem STAFFEL.KB und die Ordner T und K eingetragen sind: Fällt der Strom
 * mitten im Schreiben aus und die Karte verdirbt dabei den Sektor, trifft es den Ordner des Stands, nie den der
 * Geschichte. In der Belegungstabelle der Karte (FAT) hält am RP2040 kb_rp_platz.c den Stand von den Tondateien fern;
 * am ESP32-S3 sucht FatFs den Platz selbst, gleich hinter der letzten Tondatei.
 */
#define KB_KARTE_STAND_ORDNER "STAND"
/**
 * Klänge der Wahltasten (seit 22.12.2026, abenteuer/tastenklang.mjs): SCHWERT1.WAV, SCHILD1.WAV, LATERNE1.WAV für den
 * ersten Druck, SCHWERT2.WAV, SCHILD2.WAV, LATERNE2.WAV für den zweiten. Der Ordner darf fehlen (Karten von vorher):
 * Dann bleiben die Tasten still. Darum hat sich die Formatnummer der Karte nicht geändert.
 */
#define KB_KARTE_TASTEN_ORDNER "TASTEN"
/** Letzte Zeile von STAND.NEU und STAND.TXT (ebenso STAND2 und STAND3): Wer sie liest, weiß, dass die Datei ganz geschrieben ist. */
#define KB_KARTE_STAND_ENDE  "#ENDE\n"
/**
 * So oft versucht das Gerät, etwas zu schreiben, wenn die Karte es nicht annimmt (seit 23.12.2026; jede Datei und beim
 * RP2040 auch der Ordner STAND). Der RP2040 nimmt dabei, wenn es geht, eine andere Stelle der Karte
 * (firmware/rp2040/main/kb_rp_platz.h).
 */
#define KB_KARTE_SCHREIB_VERSUCHE 4u

typedef enum {
    KB_KARTE_OK = 0,
    KB_KARTE_FEHLT,     /**< die Datei gibt es nicht (keine Karte von Kunibert) */
    KB_KARTE_GROESSE,   /**< leer oder größer als erlaubt */
    KB_KARTE_SPEICHER,  /**< kein Arbeitsspeicher */
    KB_KARTE_LESEN,     /**< die Karte ließ sich nicht lesen */
    KB_KARTE_SCHREIBEN, /**< die Karte ließ sich nicht schreiben (voll, gesperrt, herausgezogen) */
    KB_KARTE_PFAD       /**< die Wurzel ist zu lang */
} kb_karte_fehler_t;

/**
 * Liest <wurzel>/KUNIBERT/STAFFEL.KB ganz in den Speicher. Nach KB_KARTE_OK gehört *daten dem Aufrufer
 * (free). Geprüft wird die Datei danach mit kb_abt_oeffne.
 */
kb_karte_fehler_t kb_karte_lies_staffel(const char *wurzel, uint8_t **daten, size_t *len);

// --- Stand: wo die Geschichte steht. Nichts über das Kind. ---

/**
 * Schreibt "<wurzel>/KUNIBERT/STAND" nach aus (platz Bytes). Reines C kann keinen Ordner anlegen: Das Gerät legt ihn
 * nach dem Einbinden der Karte selbst an, falls er fehlt (ESP-IDF: mkdir, RP2040: f_mkdir). abenteuer/karte.mjs legt
 * ihn auf jeder Karte an. Fehlt er, ist der Stand leer, und Schreiben meldet KB_KARTE_SCHREIBEN.
 * false: Die Wurzel ist zu lang oder der Platz reicht nicht.
 */
bool kb_karte_stand_ordner(const char *wurzel, char *aus, size_t platz);

/**
 * Liest den Stand. Gibt es keine Datei, ist der Stand leer (erster Tag) und das Ergebnis KB_KARTE_OK.
 *
 * Wurde das Gerät beim letzten Schreiben ausgeschaltet, räumt diese Funktion auf: Ein vollständiges
 * STAND.NEU (letzte Zeile KB_KARTE_STAND_ENDE) ist der neuere Stand und wird zu STAND.TXT. Ein halbes
 * STAND.NEU wird gelöscht, und es gilt der alte Stand in STAND.TXT.
 *
 * Bei jedem Ergebnis außer KB_KARTE_OK (auch KB_KARTE_SPEICHER und KB_KARTE_PFAD) ist der Stand unbekannt:
 * Dann darf nicht gespielt werden, sonst überschriebe der nächste Tag einen Stand, der vielleicht noch zu
 * retten ist.
 */
kb_karte_fehler_t kb_karte_lies_stand(const char *wurzel, const kb_abt_karte_t *k, kb_abt_stand_t *s);

/**
 * Schreibt den Stand: erst ganz nach STAND.NEU, dann STAND.TXT löschen, dann umbenennen. Geht dabei etwas
 * schief oder fällt der Strom aus, bleibt immer ein vollständiger Stand auf der Karte (der alte oder der neue).
 * Umbenannt wird erst nach dem Löschen, weil FAT nicht über eine vorhandene Datei umbenennen kann. Liegt vom letzten Mal
 * noch ein vollständiges STAND.NEU da, wird es zuerst STAND.TXT (seit 23.12.2026): Es ist vielleicht die einzige Kopie.
 *
 * Inhalt: der Text von kb_abt_stand_schreibe, danach die Zeile KB_KARTE_STAND_ENDE. Ein leerer Stand ist
 * erlaubt (nur die Ende-Zeile). Wird der Text größer als KB_KARTE_STAND_MAX: KB_KARTE_GROESSE, nichts
 * geschrieben. Scheitert das Schreiben von STAND.NEU: STAND.NEU wird entfernt, KB_KARTE_SCHREIBEN, der alte
 * Stand bleibt. Scheitert danach das Löschen oder Umbenennen: KB_KARTE_SCHREIBEN, aber das vollständige
 * STAND.NEU bleibt liegen und gilt beim nächsten kb_karte_lies_stand.
 */
kb_karte_fehler_t kb_karte_schreibe_stand(const char *wurzel, const kb_abt_karte_t *k, const kb_abt_stand_t *s);

// --- Bücher: eigene Spielstände für Geschwister (seit 14.12.2026) ---
//
// Drei Bücher in den Farben der Wahltasten: 1 rot (Schwert), 2 blau (Schild), 3 gelb (Laterne). Jedes Buch ist nur
// ein Stand der Geschichte, ohne Namen und ohne etwas über das Kind. Buch 1 liegt in STAND.TXT, Buch 2 in STAND2.TXT,
// Buch 3 in STAND3.TXT, je mit eigenem .NEU zum sicheren Schreiben. Welches Buch gilt, steht in BUCH.TXT (eine
// Ziffer). Fehlt die Datei oder ist sie kaputt: Buch 1. Alle liegen in KUNIBERT/STAND (KB_KARTE_STAND_ORDNER).

#define KB_KARTE_BUECHER KB_ABT_BUECHER

/** Das gewählte Buch aus BUCH.TXT: 1 bis KB_KARTE_BUECHER. Fehlt die Datei, ist sie unlesbar oder kaputt: 1. */
uint8_t kb_karte_lies_buch(const char *wurzel);

/**
 * Schreibt das gewählte Buch nach BUCH.TXT (eine Ziffer und ein Zeilenende). Fällt dabei der Strom aus, ist die Datei
 * vielleicht leer: Dann gilt Buch 1, und kein Stand geht verloren. Ein Buch außerhalb 1 bis 3: KB_KARTE_PFAD.
 */
kb_karte_fehler_t kb_karte_schreibe_buch(const char *wurzel, uint8_t buch);

/** Das Buch nach "buch": rot → blau → gelb → rot. Ein unbekanntes Buch gilt als rot. */
uint8_t kb_karte_naechstes_buch(uint8_t buch);

/** Wie kb_karte_lies_stand, für ein Buch (1 bis 3; sonst KB_KARTE_PFAD). Buch 1 ist kb_karte_lies_stand. */
kb_karte_fehler_t kb_karte_lies_stand_buch(const char *wurzel, const kb_abt_karte_t *k, uint8_t buch, kb_abt_stand_t *s);

/** Wie kb_karte_schreibe_stand, für ein Buch (1 bis 3; sonst KB_KARTE_PFAD). Buch 1 ist kb_karte_schreibe_stand. */
kb_karte_fehler_t kb_karte_schreibe_stand_buch(const char *wurzel, const kb_abt_karte_t *k, uint8_t buch,
                                               const kb_abt_stand_t *s);

/** Ergebnis von kb_karte_naechste_folge, wenn nichts gespielt wird. */
enum { KB_KARTE_ALLE_GESPIELT = -1, KB_KARTE_NUR_ENTWURF = -2 };

/**
 * Die Folge, die als Nächstes gespielt wird: die erste noch nicht gespielte. Ist sie ein Entwurf und
 * entwuerfe_erlaubt false, wird nichts gespielt (KB_KARTE_NUR_ENTWURF): Entwürfe hören nur Erwachsene,
 * mit einer Firmware, die dafür gebaut ist. Tage werden nie übersprungen.
 */
int kb_karte_naechste_folge(const kb_abt_stand_t *s, const kb_abt_karte_t *k, bool entwuerfe_erlaubt);

// --- Ton ---

#define KB_TON_KOPF        44  /**< Länge des einfachen WAV-Kopfs */
#define KB_TON_BLOCK       512 /**< Abtastwerte je Block: rund 21 ms bei 24 000 Hz */
#define KB_TON_LAUT_STUFEN 11  /**< Lautstärke 0 (stumm) bis 10 (unverändert) */

typedef enum {
    KB_TON_OK = 0,
    KB_TON_ZU_KURZ,  /**< weniger als 44 Byte */
    KB_TON_KEIN_WAV, /**< kein RIFF/WAVE mit fmt- und data-Block an der üblichen Stelle */
    KB_TON_FORMAT,   /**< nicht PCM, mono, 16 Bit, 24 000 Hz */
    KB_TON_LEER      /**< keine Audiodaten */
} kb_ton_kopf_t;

/**
 * Prüft den Kopf einer Tondatei der Karte, bevor Ton an den Lautsprecher geht: PCM, mono, 16 Bit,
 * KB_ABT_TON_RATE, einfacher Kopf mit 44 Byte (dieselbe Regel wie passtZumGeraet in abenteuer/karte.mjs).
 */
kb_ton_kopf_t kb_ton_pruefe_kopf(const uint8_t *kopf, size_t len, uint32_t *daten_bytes);

/** Faktor einer Lautstärke-Stufe, 32768 = unverändert. Stufe 1 bis 5 je 3 dB, darüber je 1,2 dB; Stufe 0 ist stumm. */
uint32_t kb_ton_laut_faktor(uint8_t stufe);

/** Macht n Abtastwerte so leise, wie die Stufe sagt. Nie lauter als das Original, also nie übersteuert. */
void kb_ton_stelle_leiser(int16_t *werte, size_t n, uint8_t stufe);

/**
 * Nimmt einen Block Ton entgegen (auf dem Gerät: an den Verstärker geben; das wartet, bis Platz ist).
 * false bricht das Abspielen ab.
 */
typedef bool (*kb_ton_senke_t)(void *arg, const int16_t *werte, size_t n);

typedef enum {
    KB_SPIEL_FERTIG = 0,
    KB_SPIEL_FEHLT,   /**< die Datei gibt es nicht: Das Gerät überspringt, was fehlt */
    KB_SPIEL_FORMAT,  /**< keine Tondatei, wie das Gerät sie spielt: wird übersprungen */
    KB_SPIEL_ABBRUCH, /**< die Senke hat abgebrochen */
    KB_SPIEL_LESEN    /**< die Karte ließ sich nicht lesen (oder die Wurzel ist zu lang) */
} kb_spiel_t;

/**
 * Spielt ein Tonstück (<wurzel>/KUNIBERT/T/<nummer / 100>/<nummer>.WAV) oder, mit klang = true, einen Klang (…/K/…),
 * in der Lautstärke "stufe". Es wird nie mehr gespielt, als der Kopf ansagt, und nie mehr, als da ist.
 * Kommt dabei kein einziger Abtastwert an (die Datei endet nach dem Kopf), ist das KB_SPIEL_FORMAT.
 */
kb_spiel_t kb_karte_spiele(const char *wurzel, bool klang, uint16_t nummer, uint8_t stufe, kb_ton_senke_t senke,
                           void *arg);

/**
 * Spielt den Klang einer Wahltaste (KB_ABT_SCHWERT, KB_ABT_SCHILD, KB_ABT_LATERNE) aus KB_KARTE_TASTEN_ORDNER: beim
 * ersten Druck (zweiter = false) oder nach der Entscheidung (zweiter = true). Sonst wie kb_karte_spiele. Gibt es die
 * Datei nicht: KB_SPIEL_FEHLT, nichts zu hören. Eine unbekannte Taste: KB_SPIEL_LESEN.
 */
kb_spiel_t kb_karte_spiele_taste(const char *wurzel, uint8_t taste, bool zweiter, uint8_t stufe, kb_ton_senke_t senke,
                                 void *arg);

// --- Ein Tag ohne Wahltasten (Teil 2 der Firmware; die Tasten kommen mit Teil 4) ---

/**
 * So viele Schritte (Aufrufe von kb_abt_naechstes) darf ein Tag höchstens brauchen. Eine Karte mit einem Kreis
 * durch Absätze mit Ton (kb_abt_oeffne findet ihn nicht, pruefen.mjs schon) spielte sonst ohne Ende; das Gerät
 * hört aber immer von selbst auf. Gemessen am 30.11.2026 mit test/test_karte.c (jede Taste und "niemand drückt"
 * an jeder Wahl, ein und drei Kinder, Gute Nacht, ohne und mit allem Wissen): höchstens 103 Schritte, rund acht
 * Minuten. Der Test nennt den Höchstwert bei jedem Lauf und verlangt, dass kein echter Weg die Hälfte der Grenze
 * braucht. Ein Kreis endet so nach höchstens 600 Stücken. Genau erkennen (Knoten zählen) kommt mit Teil 4.
 */
#define KB_KARTE_TAG_SCHRITTE_MAX 600u

/** So viele Stücke hintereinander dürfen nicht lesbar sein; beim nächsten endet der Tag (kb_karte_nur_eine_stelle). */
#define KB_KARTE_UNLESBAR_MAX 4u

typedef struct {
    uint16_t gespielt; /**< Tonstücke und Klänge, die zu hören waren (bei Lautstärke 0 keine: stumm) */
    uint16_t fehlten;  /**< Dateien, die fehlten, das falsche Format hatten oder nicht ganz lesbar waren (übersprungen) */
    uint8_t unlesbar;  /**< so viele Stücke zuletzt hintereinander waren nicht lesbar (0: das letzte war es) */
    bool lesefehler;   /**< die Karte ließ sich nicht mehr lesen */
    bool abgebrochen;  /**< die Senke hat abgebrochen, oder der Tag fand kein Ende */
    bool zu_ende;      /**< der Tag hat sein Ende erreicht (KB_ABT_ENDE ohne Fehler der Karte) */
    bool niemand_da;   /**< mit Tasten: Kunibert hat abgewartet, und den ganzen Tag hat niemand eine Taste gedrückt */
} kb_karte_tag_t;

/**
 * Ein Stück ließ sich nicht lesen (KB_SPIEL_LESEN). Ist nur eine Stelle auf der Karte kaputt? (Seit 23.12.2026.)
 * true: Der Rest der Karte ist noch da. Das Stück zählt als fehlend, und die Geschichte geht mit dem nächsten weiter.
 * false: Die Karte ist weg, oder das ist schon das Stück nach KB_KARTE_UNLESBAR_MAX unlesbaren: Der Tag endet mit
 * einem Lesefehler. Vorher endete er immer. Eine einzige kaputte Stelle in einer Tondatei, und das Kind kam nie über
 * diesen Satz hinaus: Der Tag zählte nicht und begann jedes Mal von vorn.
 */
bool kb_karte_nur_eine_stelle(const char *wurzel, kb_karte_tag_t *t);

/**
 * Spielt den begonnenen Tag (kb_abt_beginne) bis zum Ende. Steht eine Wahl an, drückt niemand: Der Erzähler
 * fragt einmal nach, dann wartet Kunibert ab (bei "Gute Nacht" entscheidet er gleich selbst). Hört sofort auf, wenn
 * die Senke abbricht oder die Karte weg ist; ein einzelnes unlesbares Stück überspringt es.
 */
void kb_karte_spiele_tag(const char *wurzel, kb_abt_lauf_t *l, uint8_t stufe, kb_ton_senke_t senke, void *arg,
                         kb_karte_tag_t *aus);

/**
 * Zählt der Tag als gespielt? Nur wenn er zu Ende lief, etwas zu hören war und die Karte lesbar blieb.
 * Eine Karte ohne Tondateien verbraucht so keine Tage, und ein Tag mit Lautstärke 0 auch nicht: Dreht ein
 * Kind den Knopf ganz herunter, geht kein Tag der Geschichte verloren. Ebenso zählt ein Tag nicht, an dem Kunibert
 * abgewartet hat und niemand eine einzige Taste gedrückt hat (niemand_da): Ist das Kind eingeschlafen oder
 * weggegangen, geht der Tag nicht verloren (Rückmeldung des Betreibers, 04.12.2026).
 */
bool kb_karte_tag_zaehlt(const kb_karte_tag_t *t, const kb_abt_lauf_t *l);
