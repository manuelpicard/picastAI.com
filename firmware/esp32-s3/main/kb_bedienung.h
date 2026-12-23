#pragma once

// Bedienung des Grundgeräts (Richtung C, Stufe 1, Firmware Teil 4): vier Leuchttasten, Lautstärke über die Tasten,
// Licht, Wartezeit an einer Wahl und ein ganzer Tag mit Tasten.
//
// Die Tasten (Nummern wie auf der Tasten-Platine 5296, SWITCH1 bis 4):
//   0 Erzähltaste (weiß), 1 Schwert (rot), 2 Schild (blau, bei Prototyp 1 grün), 3 Laterne (gelb).
//
// Was ein Druck bewirkt:
//   - Wahltaste (Schwert, Schild, Laterne): zählt nur, wenn sie leuchtet. Erster Druck sagt an, was die Taste hier
//     bedeutet, der zweite auf dieselbe Taste entscheidet (Logik in kb_abenteuer.c). Auch während Frage oder Ansage
//     noch laufen: Dann bricht das Stück ab.
//   - Im Takt drücken: Während ein Stück zählt, leuchten alle drei Wahltasten gleich (das Licht verrät nicht, wann
//     der richtige Moment ist; das hört man). Jeder Druck bricht das Stück ab.
//   - Erzähltaste kurz: „Noch einmal“; zum Start eines Tages: der nächste Tag beginnt.
//   - Erzähltaste lang (ab KB_BED_LANG_MS, gezählt beim Loslassen): während eines Tages „Was Kunibert dabeihat“, im
//     Bereitschaftszustand das kleine Menü (unten). Ist die Zeit erreicht, leuchtet die Erzähltaste hell: jetzt loslassen.
//   - Erzähltaste halten und dabei Schwert drücken: leiser, Laterne: lauter, je Druck eine Stufe. Danach zählt das
//     Loslassen der Erzähltaste nicht. Geht immer, auch während erzählt wird.
//   - Im Bereitschaftszustand (seit Karte Format 6, kb_bed_bereit): Schild halten (KB_BED_LANG_MS) = Rückblick auf den
//     zuletzt gespielten Tag, dann beginnt der nächste. Laterne = einen alten Tag wählen (der Erzähler nennt ihn; jeder
//     weitere Druck einen Tag früher), Erzähltaste spielt ihn, der Stand bleibt. Schwert = zurück zum neuen Tag. Ist
//     der gewählte Tag zugleich der nächste neue (letzter Tag einer Staffel, verloren), zählt er wie ein neuer.
//   - Im Bereitschaftszustand (seit Karte Format 7, kb_bed_bereit_buecher): Erzähltaste halten und dabei Schild drücken
//     = das nächste Buch (rot → blau → gelb → rot). Ein Buch ist ein eigener Spielstand, zum Beispiel für Geschwister.
//     Der Erzähler sagt „Das blaue Buch.“ und den Titel des nächsten Tages in diesem Buch; die Taste in der Farbe des
//     Buchs leuchtet kurz. Danach zählt das Loslassen der Erzähltaste nicht. Rückblick, alte Tage und das Speichern
//     gelten für das gewählte Buch. Ein gewählter alter Tag gilt nach dem Wechsel nicht mehr.
//   - Im Bereitschaftszustand (seit 14.12.2026, Karte Format 7): Erzähltaste lang = das kleine Menü. Der Erzähler sagt
//     „Schwert: weiter. Schild: ein anderes Buch. Laterne: gestern noch einmal.“ (kb_abt_menue_satz); Schwert und Schild
//     leuchten, die Laterne nur, wenn es im Buch einen zuletzt gespielten Tag gibt (KB_LICHT_MENUE). Ein Druck wählt:
//     Schwert = der nächste neue Tag (wie Erzähltaste kurz), Schild = das nächste Buch (wie Erzähltaste + Schild, danach
//     wieder bereit), Laterne = der zuletzt gespielte Tag noch einmal, der Stand bleibt (wie alte Tage). Erzähltaste,
//     die dunkle Laterne oder KB_BED_MENUE_MS ohne Druck: zu, nichts geändert. Lautstärke geht auch im Menü.
//     Einstellungen für Eltern gibt es hier nicht. Die Wege oben bleiben als Abkürzungen.
//   - Hand auf den Tasten (seit 17.12.2026): Sind drei oder mehr Tasten zugleich unten, ist das eine Hand oder ein
//     Ellbogen, kein Wunsch. Dann zählt nichts, auch nicht das Loslassen der Erzähltaste, bis alle Tasten wieder oben
//     sind (KB_BED_HAND_TASTEN). Vorher wechselte eine Hand im Bereitschaftszustand meist das Buch (Prüfstand von
//     Prototyp 2: 78 von 100 Mal) oder wählte einen alten Tag.
//   - Vor dem letzten Stück eines Tages (seit 17.12.2026): Die Firmware kann den Tag schon speichern, bevor der letzte
//     Satz mit dem Abendlied beginnt (kb_bed_vor_letztem). Wer beim Abendlied ausschaltet, verliert den Tag dann nicht.
//   - Kein neuer Tag im Buch (seit 17.12.2026, Karte Format 9): Drückt das Kind die Erzähltaste, sagt der Erzähler „In
//     diesem Buch ist kein neuer Tag da.“ und dann den Hinweis auf das Menü (kb_bed_kein_neuer_tag); nach „weiter“ im
//     Menü nur den ersten Satz. Vorher blieb das Gerät nach dem letzten Tag der Staffel still.
//   - Licht aus, wenn niemand spielt (seit 17.12.2026): Nach kb_bed_dunkel_ms ohne neuen Druck und ohne Ton sind alle
//     Lichter aus, zum Beispiel wenn das Gerät nach dem Abend an bleibt oder in der Pause vergessen wird. Jeder neue
//     Druck macht sie wieder an und zählt wie sonst auch (die Erzähltaste startet also gleich den nächsten Tag).
//   - Jede Wahltaste klingt (seit 22.12.2026; vom Betreiber gutgeheißen am 29.11.2026): beim ersten Druck, als fasste
//     man das Ding an, beim zweiten, als benutzte man es (abenteuer/tastenklang.mjs; kb_karte_spiele_taste). Der Klang
//     kommt vor der Ansage oder dem nächsten Satz. Nach dem zweiten Druck leuchtet die gewählte Taste noch kurz
//     (KB_BED_NACHLEUCHTEN_MS), die anderen gehen gleich aus. Nur ein Druck klingt: Nimmt Kunibert eine einmal
//     gedrückte Taste, weil niemand mehr drückt, bleibt es still. Im Takt und in den Menüs klingt nichts. Fehlen die Dateien
//     auf der Karte, bleibt es still wie vorher.
//   - Kerzenlicht (seit 22.12.2026): Während erzählt wird, brennt die Erzähltaste ganz schwach wie eine Kerze. Sie wirkt
//     dann auch (kurz: Pause). Die Wahltasten bleiben dunkel, bis es etwas zu wählen gibt.
//   - Nach dem Abendlied (seit 22.12.2026): Die Erzähltaste atmet dann nicht („drück mich“), sondern brennt in
//     KB_BED_HERUNTER_MS langsam herunter und geht aus. Jeder neue Druck macht sie wieder an und zählt wie sonst.
//
// Reines C ohne ESP-IDF: Die Firmware (kb_stufe1.c) gibt Uhr, Tasten, Licht und Ton als Funktionen herein. So ist
// alles hier auf dem Rechner getestet (test/test_bedienung.c). Das Gerät misst nichts über das Kind und merkt sich
// keine Tastendrücke.

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#include "kb_abenteuer.h"
#include "kb_karte.h"

enum { KB_BED_ERZAEHL = 0, KB_BED_SCHWERT = 1, KB_BED_SCHILD = 2, KB_BED_LATERNE = 3, KB_BED_TASTEN = 4 };

/** So oft werden die Tasten abgefragt (Millisekunden). Ein Block Ton dauert rund 21 ms. */
#define KB_BED_ABFRAGE_MS 20u
/** So viele Abfragen hintereinander muss eine Taste gleich stehen, bevor sie zählt (Entprellen). */
#define KB_BED_ENTPRELL 2u
/** Vorgabe für „lang“ an der Erzähltaste (Millisekunden). Wird am Gerät festgelegt. */
#define KB_BED_LANG_MS 1000u
/** So viele Tasten zugleich unten sind eine Hand, kein Wunsch: Dann zählt nichts, bis alle oben sind (seit 17.12.2026). */
#define KB_BED_HAND_TASTEN 3u

// --- Tasten: aus dem rohen Zustand werden Ereignisse ---

typedef enum {
    KB_BED_NICHTS = 0,
    KB_BED_WAHL,   /**< eine Wahltaste; taste = KB_ABT_SCHWERT, KB_ABT_SCHILD oder KB_ABT_LATERNE */
    KB_BED_KURZ,   /**< Erzähltaste kurz */
    KB_BED_LANG,   /**< Erzähltaste lang */
    KB_BED_LEISER, /**< Erzähltaste gehalten, Schwert gedrückt */
    KB_BED_LAUTER, /**< Erzähltaste gehalten, Laterne gedrückt */
    KB_BED_BUCH    /**< Erzähltaste gehalten, Schild gedrückt: im Bereitschaftszustand das nächste Buch, sonst nichts */
} kb_bed_art_t;

typedef struct {
    kb_bed_art_t art;
    uint8_t taste;
} kb_bed_ereignis_t;

#define KB_BED_SCHLANGE 8

typedef struct {
    uint8_t stabil;                  /**< entprellter Zustand, Bit je Taste, 1 = gedrückt */
    uint8_t anders[KB_BED_TASTEN];   /**< wie viele Abfragen in Folge die Taste anders stand als stabil */
    bool erzaehl_unten;
    bool erzaehl_benutzt;            /**< während die Erzähltaste unten war, kam eine andere Taste dazu */
    bool hand;                       /**< KB_BED_HAND_TASTEN Tasten waren zugleich unten: nichts zählt, bis alle oben sind */
    uint32_t erzaehl_seit;
    uint32_t lang_ms;
    kb_bed_ereignis_t schlange[KB_BED_SCHLANGE];
    uint8_t n;
    uint8_t i;
} kb_bed_tasten_t;

void kb_bed_tasten_init(kb_bed_tasten_t *t, uint32_t lang_ms);
/** Eine Abfrage: roh = Bit je Taste, 1 = gedrückt; jetzt in Millisekunden (darf überlaufen). */
void kb_bed_tasten_abfrage(kb_bed_tasten_t *t, uint8_t roh, uint32_t jetzt);
/** Das nächste Ereignis; art = KB_BED_NICHTS, wenn keins wartet. */
kb_bed_ereignis_t kb_bed_tasten_ereignis(kb_bed_tasten_t *t);
/** Die Erzähltaste ist so lange allein gedrückt, dass Loslassen „lang“ ergäbe. */
bool kb_bed_tasten_lang_erreicht(const kb_bed_tasten_t *t, uint32_t jetzt);

// --- Lautstärke ---

typedef struct {
    uint8_t stufe;
    uint8_t min; /**< leiser geht es über die Tasten nicht (nie stumm: ein stummes Gerät wirkt kaputt) */
    uint8_t max; /**< lauter geht es nie */
} kb_bed_laut_t;

/** Eine Stufe leiser oder lauter, nie unter min und nie über max. true, wenn sich etwas geändert hat. */
bool kb_bed_laut_aendern(kb_bed_laut_t *l, bool lauter);

// --- Licht ---

typedef enum {
    KB_LICHT_AUS = 0,
    KB_LICHT_BEREIT,      /**< Erzähltaste atmet langsam: Drück mich, dann beginnt der nächste Tag */
    KB_LICHT_PROBE,       /**< wie BEREIT, dazu blinkt die Laterne: Firmware zum Probehören, nur für Erwachsene */
    KB_LICHT_KEINE_KARTE, /**< Erzähltaste blinkt: keine oder keine passende Speicherkarte */
    KB_LICHT_NICHTS,      /**< Erzähltaste leuchtet schwach: nichts zu spielen (alles gespielt oder nur Entwürfe) */
    KB_LICHT_ERZAEHLT,    /**< Erzähltaste ganz schwach wie eine Kerze: Es wird erzählt, keine Wahl */
    KB_LICHT_WAHL,        /**< die Wahltasten der Maske leuchten, die vorgemerkte pulst; Erzähltaste schwach */
    KB_LICHT_TAKT,        /**< alle drei Wahltasten leuchten gleich, Erzähltaste aus */
    KB_LICHT_PAUSE,       /**< Pause: Erzähltaste atmet wie beim Start, drück mich, dann geht es weiter */
    KB_LICHT_ALT,         /**< ein alter Tag ist gewählt: Erzähltaste atmet, die Laterne pulst langsam mit */
    KB_LICHT_MENUE        /**< das kleine Menü: die Wahltasten der Maske leuchten ruhig, Erzähltaste schwach */
} kb_licht_art_t;

typedef struct {
    kb_licht_art_t art;
    uint8_t maske;       /**< bei WAHL und MENUE: Bit 0 Schwert, Bit 1 Schild, Bit 2 Laterne */
    int8_t vorgemerkt;   /**< bei WAHL: Taste, die schon einmal gedrückt ist (KB_ABT_…), sonst -1 */
    bool lang;           /**< die Erzähltaste ist lang genug gehalten: hell */
    uint8_t blitz;       /**< Taste (KB_BED_…), die gerade kurz aufblitzt (Lautstärke), 0xFF = keine */
    uint32_t blitz_bis;
} kb_licht_t;

/** Das Kerzenlicht beim Erzählen: so dunkel und so hell wird die Erzähltaste (schwächer als an einer Wahl: 60). */
#define KB_LICHT_KERZE_MIN 16u
#define KB_LICHT_KERZE_MAX 28u

/** Helligkeit der vier Lichter (0 bis 255, Reihenfolge wie die Tasten) zu einem Zeitpunkt. */
void kb_licht_berechne(const kb_licht_t *z, uint32_t jetzt, uint8_t hell[KB_BED_TASTEN]);

/** So lange brennt die Erzähltaste nach dem Abendlied herunter (Millisekunden; vorläufig, am Gerät zu prüfen). */
#define KB_BED_HERUNTER_MS 120000u

/** Helligkeit der Erzähltaste, seit_ms nach dem letzten Ton: flackert sanft, wird immer schwächer, am Ende 0. */
uint8_t kb_licht_brennt_herunter(uint32_t jetzt, uint32_t seit_ms);

/** So lange leuchtet die gewählte Taste nach der Entscheidung noch (Millisekunden, so lang wie der längste Tastenklang). */
#define KB_BED_NACHLEUCHTEN_MS 800u

// --- Pieps: ein gezupfter Ton zeigt beim Warten die neue Lautstärke ---

/** Länge des Pieps in Abtastwerten (160 ms bei 24 000 Hz). */
#define KB_BED_PIEPS_WERTE 3840u
/**
 * Ein Stück des Pieps ab Abtastwert start: wie eine gezupfte Saite, je Lautstärke ein eigener Ton, lauter klingt höher
 * (seit 22.12.2026). An der lautesten und leisesten Stufe bleibt der Ton gleich: Weiter geht es nicht. Die Lautstärke
 * selbst stellt der Aufrufer ein. Liefert, wie viele Werte es sind.
 */
size_t kb_bed_pieps(int16_t *werte, size_t n, size_t start, uint8_t stufe);

// --- Das Gerät, von außen hereingegeben ---

typedef struct {
    void *arg;
    /** Ein Block Ton an den Verstärker; wartet, bis Platz ist (so bestimmt der Verstärker das Tempo). false: Fehler. */
    bool (*ton)(void *arg, const int16_t *werte, size_t n);
    /** Der Ton ist vorerst zu Ende: den Rest ausspielen und den Verstärker schweigen lassen. */
    void (*ton_ende)(void *arg);
    uint32_t (*jetzt_ms)(void *arg);
    /** Roher Zustand der vier Tasten, Bit je Taste (KB_BED_…), 1 = gedrückt. */
    uint8_t (*tasten)(void *arg);
    /** Helligkeit der vier Lichter. Wird nur gerufen, wenn sich etwas ändert. */
    void (*licht)(void *arg, const uint8_t hell[KB_BED_TASTEN]);
    void (*schlafe_ms)(void *arg, uint32_t ms);
    /** Wahlweise (NULL = keine Buchse mit Schalter): true, solange ein Kopfhörer steckt. Dann gilt die Grenze aus
     *  kb_bed_kopfhoerer_max (Wunsch „Kopfhörer im Bett“, 14.12.2026). Wird mit den Tasten abgefragt. */
    bool (*kopfhoerer)(void *arg);
} kb_bed_geraet_t;

/**
 * Wird gerufen, bevor das letzte Stück eines Tages beginnt (kb_bed_vor_letztem). danach: der Lauf, wie er nach diesem
 * Stück am Ende steht (für kb_abt_tag_beenden). bisher: der Tag, wie er dann zählt (zu_ende gesetzt, niemand_da wie am
 * Ende; das letzte Stück ist noch nicht mitgezählt), für kb_karte_tag_zaehlt.
 */
typedef void (*kb_bed_vor_letztem_t)(void *arg, const kb_abt_lauf_t *danach, const kb_karte_tag_t *bisher);

typedef struct {
    const kb_bed_geraet_t *g;
    kb_bed_tasten_t tasten;
    kb_bed_laut_t laut;
    kb_licht_t licht;
    uint8_t hell[KB_BED_TASTEN];
    bool hell_gesendet;
    uint32_t letzte_abfrage;
    uint32_t warte_ms;   /**< so lange wartet das Gerät an einer Wahl, bevor „niemand drückt“ gilt */
    uint32_t nachfrage_ms; /**< nach der Nachfrage: so lange, bis Kunibert abwartet (kürzer, seit 30.11.2026) */
    bool nachgefragt;    /**< an dieser Wahl kam zuletzt die Nachfrage, ohne Druck danach */
    bool mit_tasten;     /**< false: Tasten-Platine fehlt; an jeder Wahl gilt sofort „niemand drückt“ */
    // beim Spielen
    kb_abt_lauf_t *lauf;
    uint8_t takt;
    bool unterbrochen;
    bool gedrueckt;      /**< an diesem Tag kam irgendein Druck (auch Lautstärke): Jemand ist da */
    bool pause_gewuenscht; /**< Erzähltaste kurz, während erzählt wird: anhalten, dann das Stück von vorn */
    uint16_t pausen;     /**< so oft wurde an diesem Tag angehalten (für Tests und Log) */
    uint16_t abgewartet; /**< so oft hat Kunibert an diesem Tag abgewartet, weil niemand drückte */
    bool kopf;           /**< ein Kopfhörer steckt (zuletzt abgefragt) */
    kb_bed_vor_letztem_t vor_letztem; /**< kb_bed_vor_letztem; NULL: keiner */
    void *vor_letztem_arg;
    uint8_t kopf_max;    /**< lauteste Stufe, solange ein Kopfhörer steckt */
    uint32_t dunkel_ms;  /**< so lange ohne Druck und ohne Ton, dann sind alle Lichter aus (0 = nie; kb_bed_dunkel_ms) */
    uint32_t ruhig_seit; /**< seit dann drückt niemand und spielt nichts (letzter Druck, letzter Ton, kb_bed_wecken) */
    bool dunkel;         /**< die Lichter sind aus, weil niemand spielt; der nächste Druck oder Ton macht sie wieder an */
    bool abend;          /**< der Tag ist aus, seitdem kam kein Druck: Die Erzähltaste brennt herunter */
    uint8_t tastenklang; /**< Klang, der als Nächstes kommt: 2 · Taste, +1 nach dem zweiten Druck; 0xFF = keiner */
    uint8_t roh_vorher;  /**< die Tasten bei der letzten Abfrage (nur ein neuer Druck weckt das Licht) */
    bool weiter_aus_menue; /**< die letzte Bereitschaft endete mit „weiter“ im kleinen Menü (kb_bed_weiter_aus_menue) */
    bool buch_genannt;   /**< seit dem Einschalten war das Gerät schon einmal bereit (kb_bed_bereit_buecher) */
    int16_t puffer[KB_TON_BLOCK];
} kb_bed_t;

void kb_bed_init(kb_bed_t *b, const kb_bed_geraet_t *g, kb_bed_laut_t laut, uint32_t warte_ms, uint32_t lang_ms,
                 bool mit_tasten);

/**
 * Wartezeit nach der Nachfrage (Rückmeldung des Betreibers, 30.11.2026: Das Warten fürs Abwarten war zu lang).
 * Ohne diesen Aufruf gilt warte_ms auch nach der Nachfrage. Hat nach der Nachfrage jemand gedrückt, gilt wieder warte_ms.
 */
void kb_bed_nachfrage_ms(kb_bed_t *b, uint32_t ms);

/**
 * Lauteste Stufe, solange ein Kopfhörer steckt (Vorgabe nach kb_bed_init: keine eigene Grenze, also laut.max). Steckt
 * einer, spielt das Gerät höchstens so laut, und „lauter“ geht nicht darüber. Zieht man ihn heraus, gilt wieder die
 * Stufe von vorher, höchstens die Grenze, die beim Hören mit Kopfhörer zuletzt galt. Wird nie über laut.max gesetzt.
 */
void kb_bed_kopfhoerer_max(kb_bed_t *b, uint8_t max);

/** Die Lautstärke, mit der gerade gespielt wird. */
uint8_t kb_bed_stufe(const kb_bed_t *b);

/**
 * Vor dem letzten Stück eines Tages (seit 17.12.2026): kb_bed_spiele_tag ruft fn einmal je Tag, bevor das letzte Stück
 * beginnt (danach kommt das Ende; Logik wie kb_abt_naechstes, auf einer Kopie des Laufs). Dann ist die Geschichte
 * entschieden, es kommt nur noch der letzte Satz mit dem Abendlied. Die Firmware speichert hier den Tag, wenn er zählt:
 * Wer beim Abendlied ausschaltet, verliert ihn nicht. Nie während eines Takts (dort ändert ein Druck den Weg noch; dann
 * wird nicht gerufen, und die Firmware speichert am Ende). fn = NULL: keiner (Vorgabe nach kb_bed_init).
 */
void kb_bed_vor_letztem(kb_bed_t *b, kb_bed_vor_letztem_t fn, void *arg);

/** Vorgabe der Firmware für kb_bed_dunkel_ms: 5 Minuten (vorläufig, 17.12.2026; am Gerät mit Erwachsenen zu prüfen). */
#define KB_BED_DUNKEL_MS 300000u

/**
 * Licht aus, wenn niemand spielt (seit 17.12.2026): Nach ms Millisekunden ohne neuen Druck auf eine Taste und ohne Ton
 * sind alle Lichter aus: bereit, in der Pause, ohne Karte, ohne neuen Tag, mit einem gewählten alten Tag. An einer
 * Wahl, im Takt und im kleinen Menü nie, auch wenn die Wartezeiten länger eingestellt sind: Dort wartet das Gerät nur
 * kurz und geht dann von selbst weiter. Jeder neue Druck und jeder Ton macht das Licht wieder an; der Druck zählt dabei
 * wie sonst. Eine Taste, die unten liegen bleibt (das Gerät liegt in der Kiste auf ihr), hält nicht wach. ms = 0: nie
 * (Vorgabe nach kb_bed_init).
 */
void kb_bed_dunkel_ms(kb_bed_t *b, uint32_t ms);

/** Zählt wie ein Druck für das Licht (kb_bed_dunkel_ms): zum Beispiel, wenn eine Karte eingelegt und gelesen wurde. */
void kb_bed_wecken(kb_bed_t *b);

typedef enum {
    KB_BED_START = 0, /**< die Erzähltaste wurde gedrückt: Der nächste Tag soll beginnen */
    KB_BED_ZEIT       /**< die Zeit ist um, niemand hat gedrückt */
} kb_bed_start_t;

/**
 * Zeigt das Licht „art“ und wartet auf die Erzähltaste (kurz oder lang), höchstens max_ms (0 = ohne Ende).
 * Lautstärke über die Tasten geht auch hier; dann kommt ein kurzer Pieps in der neuen Lautstärke.
 */
kb_bed_start_t kb_bed_warte_auf_start(kb_bed_t *b, kb_licht_art_t art, uint32_t max_ms);

/** So lange bleibt das kleine Menü offen, wenn niemand drückt (Millisekunden, ab dem Ende des Satzes oder dem letzten Druck). */
#define KB_BED_MENUE_MS 10000u

/** So lange leuchtet nach einem Buchwechsel die Taste in der Farbe des Buchs (Millisekunden). */
#define KB_BED_BUCH_LICHT_MS 2000u

/** Wie lange ein gewählter alter Tag gewählt bleibt, wenn niemand mehr drückt (Millisekunden). Danach gilt wieder der neue Tag. */
#define KB_BED_ALT_MS 60000u

typedef enum {
    KB_BED_NEU = 0,      /**< Erzähltaste: der nächste neue Tag (folge = -1, wenn es keinen gibt: Karte neu lesen) */
    KB_BED_RUECKBLICK,   /**< Schild gehalten: erst der Rückblick auf den zuletzt gespielten Tag, dann der neue Tag */
    KB_BED_ALT,          /**< Erzähltaste, während ein alter Tag gewählt ist: diesen Tag noch einmal, Stand bleibt. Ist er
                              zugleich der nächste neue Tag (letzter Tag einer Staffel, verloren): KB_BED_NEU */
    KB_BED_BEREIT_ZEIT,  /**< max_ms ist um */
    KB_BED_NAECHSTES_BUCH /**< Erzähltaste gehalten, Schild gedrückt: das nächste Buch soll gelten (folge = -1) */
} kb_bed_bereit_t;

/**
 * Bereitschaft mit „Alte Tage noch einmal“ und Rückblick (Karte Format 6). Wie kb_bed_warte_auf_start, dazu:
 * - Laterne: wählt den zuletzt gespielten Tag, jeder weitere Druck den davor (nach dem ersten wieder den letzten). Der
 *   Erzähler nennt ihn (kb_abt_titel). Ein neuer Druck bricht die Ansage ab. Die Laterne pulst, solange er gewählt ist.
 * - Schwert, während ein alter Tag gewählt ist: zurück zum neuen Tag (der Erzähler nennt ihn, wenn es einen gibt).
 * - Schild halten (so lang wie „lang“ an der Erzähltaste), wenn ein neuer Tag kommt und der zuletzt gespielte einen
 *   Rückblick hat: KB_BED_RUECKBLICK.
 * - Nach KB_BED_ALT_MS ohne Druck gilt wieder der neue Tag.
 * - Erzähltaste halten und Schild drücken: KB_BED_NAECHSTES_BUCH (*folge = -1). Den Wechsel macht kb_bed_bereit_buecher.
 * - Erzähltaste lang: das kleine Menü (Kopf dieser Datei). Schwert: KB_BED_NEU mit naechste; Schild:
 *   KB_BED_NAECHSTES_BUCH; Laterne: KB_BED_ALT mit dem zuletzt gespielten Tag. Zu ohne Wahl: weiter bereit wie vorher.
 * naechste: der nächste neue Tag oder -1. *folge: welcher Tag gespielt werden soll. max_ms = 0: ohne Ende.
 */
kb_bed_bereit_t kb_bed_bereit(kb_bed_t *b, kb_licht_art_t art, const char *wurzel, const kb_abt_karte_t *k,
                              const kb_abt_stand_t *s, int naechste, uint32_t max_ms, int *folge);

/**
 * Bereitschaft mit Büchern (eigene Spielstände, Karte Format 7). So ruft kb_stufe1.c die Bereitschaft auf.
 * *buch (1 bis 3) und *s sind das gewählte Buch und sein Stand. Die Funktion bestimmt den nächsten neuen Tag
 * (kb_karte_naechste_folge mit entwuerfe) und das Licht (KB_LICHT_NICHTS ohne neuen Tag, sonst KB_LICHT_PROBE mit
 * entwuerfe, sonst KB_LICHT_BEREIT) und wartet wie kb_bed_bereit. Kommt KB_BED_NAECHSTES_BUCH, wechselt sie selbst:
 * Sie liest den Stand des nächsten Buchs, schreibt BUCH.TXT, sagt das Buch an (fester Satz, dann der Titel des nächsten
 * Tages in diesem Buch, wenn es einen gibt), lässt die Taste in seiner Farbe leuchten und wartet weiter. Lässt sich
 * der Stand des nächsten Buchs nicht lesen, bleibt das alte Buch, und der Erzähler nennt es. Rückgabe wie kb_bed_bereit,
 * nie KB_BED_NAECHSTES_BUCH. max_ms beginnt nach jedem Buchwechsel neu.
 * Nach dem Einschalten (erster Aufruf nach kb_bed_init, seit 23.12.2026): Ist auch in einem anderen Buch schon ein Tag
 * gespielt, nennt der Erzähler gleich das Buch, das gilt, und die Taste in seiner Farbe leuchtet kurz. So merkt ein
 * Kind, wenn zuletzt das Buch der Schwester dran war. Wer nur ein Buch benutzt, hört nichts.
 */
kb_bed_bereit_t kb_bed_bereit_buecher(kb_bed_t *b, const char *wurzel, const kb_abt_karte_t *k, uint8_t *buch,
                                      kb_abt_stand_t *s, bool entwuerfe, uint32_t max_ms, int *folge);

/**
 * Spielt Tonstücke nacheinander (zum Beispiel den Rückblick). Lautstärke geht; ein Druck auf die Erzähltaste beendet den
 * Rest. Rückgabe: wie viele Stücke zu hören waren.
 */
unsigned kb_bed_spiele_stuecke(kb_bed_t *b, const char *wurzel, const uint16_t *nummern, unsigned n);

/**
 * Spielt den begonnenen Tag (kb_abt_beginne) bis zum Ende, mit Tasten und Licht. Wie kb_karte_spiele_tag, nur dass
 * an einer Wahl auf die Tasten gewartet wird (höchstens warte_ms, dann kb_abt_niemand) und ein Druck ein laufendes
 * Stück abbrechen kann. Ein abgebrochenes Stück zählt als gespielt (es war zu hören). Danach ist das Licht aus.
 * Die Tastenklänge (kb_karte_spiele_taste) zählen nicht als Stück, und eine fehlende Datei zählt nicht als Lücke.
 */
void kb_bed_spiele_tag(kb_bed_t *b, const char *wurzel, kb_abt_lauf_t *l, kb_karte_tag_t *aus);

/** Nach so vielen Tagen am Anfang der Karte kommt der Hinweis auf das Menü (wie MENUE_HINWEIS_TAGE in abenteuer/ton.mjs). */
#define KB_BED_MENUE_HINWEIS_TAGE 2

/**
 * Das Menü auffindbar machen (seit 14.12.2026, Karte Format 8): Nach dem letzten Stück der ersten beiden Tage der Karte
 * (Staffel 1, Tag 1 und 2; in Staffel 2 nicht noch einmal) sagt der Erzähler „Wenn du die Erzähltaste lange drückst,
 * hörst du, was du noch tun kannst.“ Nur, wenn der Tag zählt (kb_karte_tag_zaehlt), an diesem Tag gedrückt wurde und es
 * die Tasten-Platine gibt; nie bei „alte Tage noch einmal“
 * (alt). Aufrufen direkt nach kb_bed_spiele_tag mit demselben Lauf. Die Erzähltaste beendet den Satz.
 * Rückgabe: true, wenn der Satz zu hören war.
 */
bool kb_bed_menue_hinweis(kb_bed_t *b, const char *wurzel, const kb_abt_lauf_t *l, const kb_karte_tag_t *tag, bool alt);

/** true, wenn die letzte Bereitschaft (kb_bed_bereit, kb_bed_bereit_buecher) mit „weiter“ im kleinen Menü endete. */
bool kb_bed_weiter_aus_menue(const kb_bed_t *b);

/**
 * Kein neuer Tag im Buch (seit 17.12.2026, Karte Format 9): Der Erzähler sagt „In diesem Buch ist kein neuer Tag da.“
 * (kb_abt_kein_neuer_tag_satz), mit mit_hinweis danach „Wenn du die Erzähltaste lange drückst, hörst du, was du noch
 * tun kannst.“ (kb_abt_menue_hinweis_satz). Die Firmware ruft das, wenn die Erzähltaste (oder „weiter“ im Menü) keinen
 * neuen Tag fand und auch nach dem neuen Lesen der Karte keiner da ist; den Hinweis nur nach der Erzähltaste
 * (kb_bed_weiter_aus_menue), sonst wäre es ein Kreis. Die Erzähltaste leuchtet dabei schwach (KB_LICHT_NICHTS). Jeder
 * Druck beendet die Sätze (auch Schwert oder die Lautstärke) und bleibt in der Schlange: Ein langer Druck öffnet danach
 * in der Bereitschaft das Menü. Fehlt die Tondatei des ersten Satzes, kommt nur der Hinweis. Nur mit Tasten-Platine
 * (ohne sie gibt es kein Menü). Rückgabe: true, wenn etwas davon zu hören war (auch abgebrochen).
 */
bool kb_bed_kein_neuer_tag(kb_bed_t *b, const char *wurzel, const kb_abt_karte_t *k, bool mit_hinweis);
