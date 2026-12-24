#pragma once

// Abenteuer-Folgen auf dem Grundgerät (Richtung C, Stufe 1): ohne Netz, ohne Mikrofon, ohne JSON.
// Liest die Datei STAFFEL.KB von der Speicherkarte (gebaut von abenteuer/karte.mjs) und sagt der Firmware
// Schritt für Schritt, was zu tun ist: ein Tonstück spielen, einen Klang spielen, auf eine Taste warten.
// Dieselbe Logik wie abenteuer/folge.mjs; ein Test vergleicht beide (abenteuer/karte.test.mjs).
// Ohne ESP-IDF und ohne malloc; auf dem Rechner getestet (test/test_abenteuer.c).

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#define KB_ABT_FORMAT      12
#define KB_ABT_MAX_WOERTER 256
#define KB_ABT_MAX_FOLGEN  32
#define KB_ABT_WORT_LAENGE 24
#define KB_ABT_ID_LAENGE   48
#define KB_ABT_TASTEN      3
/**
 * Abwarten (seit Format 4): Drückt niemand, auch nicht nach der Nachfrage, geht die Geschichte den Weg "warten"
 * (wie eine vierte Taste). Im Lauf steht dafür KB_ABT_WEG_WARTEN in "weg". Nur im Gute-Nacht-Modus
 * oder an einer Wahl ohne diesen Weg entscheidet Kunibert selbst (die Taste für "niemand drückt").
 * Seit Format 5 kann jede Wahl eine eigene Nachfrage haben (auf der Karte die „Ansage“ dieser vierten Taste); ohne sie
 * kommt die Frage noch einmal. Und ein Absatz kann am Gute-Nacht-Modus hängen (Bedingung mit dem Code 6): So sagt
 * eine Folge etwas nur bei Gute Nacht oder nur ohne. Weichen und „Was Kunibert dabeihat“ fragen nie nach dem Modus.
 */
#define KB_ABT_WARTEN      3
#define KB_ABT_WEG_WARTEN  6
#define KB_ABT_KEIN        0xFFFFu
/** So viele Dinge nennt „Was Kunibert dabeihat“ höchstens (wie MAX_DABEI in abenteuer/folge.mjs). */
#define KB_ABT_MAX_DABEI   12
/** Platz für Tonstücke, die nacheinander kommen: Anfang, alle Dinge, wer entscheidet, Frage. */
#define KB_ABT_SCHLANGE    (KB_ABT_MAX_DABEI + 3)
/** So viele Entscheidungen eines Tages merkt sich der Lauf als Weg (gezählt wird weiter). */
#define KB_ABT_MAX_WEG     64
/** So viele Sätze hat ein Rückblick höchstens (seit Format 6; wie MAX_RUECKBLICK in abenteuer/folge.mjs). */
#define KB_ABT_MAX_RUECKBLICK 8
/** Eigene Spielstände (seit Format 7): das rote, das blaue und das gelbe Buch. */
#define KB_ABT_BUECHER     3
/** Tondateien der Karte: PCM, mono, 16 Bit, 24 000 Hz (wie abenteuer/ton.mjs sie erzeugt). */
#define KB_ABT_TON_RATE    24000

enum { KB_ABT_SCHWERT = 0, KB_ABT_SCHILD = 1, KB_ABT_LATERNE = 2 };

/** Was Kunibert weiß: ein Bit je Wort der Karte. Nur die Geschichte, nie etwas über das Kind. */
typedef struct {
    uint32_t bits[KB_ABT_MAX_WOERTER / 32];
} kb_abt_wissen_t;

typedef struct {
    const uint8_t *d;
    size_t len;
    uint16_t n_folgen;
    uint16_t n_woerter;
    uint16_t n_stuecke;
    uint16_t n_klaenge;
    uint16_t n_staffeln; /**< Staffeln auf der Karte, in der Reihenfolge ihrer Tage (seit Format 11) */
} kb_abt_karte_t;

typedef enum {
    KB_ABT_OK = 0,
    KB_ABT_KEINE_KARTE, /**< zu kurz oder fängt nicht mit "KBA1" an */
    KB_ABT_FORMAT_NEU,  /**< Formatnummer, die diese Firmware nicht kennt */
    KB_ABT_KAPUTT       /**< eine Angabe zeigt aus der Datei hinaus oder passt nicht zusammen */
} kb_abt_fehler_t;

/**
 * Prüft die ganze Datei einmal (jede Länge, jede Nummer, jede Bedingung). Nur nach KB_ABT_OK dürfen die
 * anderen Funktionen mit dieser Karte arbeiten. d muss gültig bleiben, solange die Karte benutzt wird.
 */
kb_abt_fehler_t kb_abt_oeffne(kb_abt_karte_t *k, const uint8_t *d, size_t len);

/** Kennung einer Folge (zum Beispiel "001-die-schuppe-auf-der-bruecke"). */
const char *kb_abt_folge_id(const kb_abt_karte_t *k, uint16_t folge);
/** false heißt Entwurf: nur für Tests durch Erwachsene. */
bool kb_abt_folge_freigegeben(const kb_abt_karte_t *k, uint16_t folge);
const char *kb_abt_wort(const kb_abt_karte_t *k, uint16_t wort);

bool kb_abt_weiss(const kb_abt_wissen_t *w, uint16_t wort);
void kb_abt_merke(kb_abt_wissen_t *w, uint16_t wort);

typedef enum {
    KB_ABT_TON,   /**< Tonstück "nummer" spielen (T/<nummer>.WAV), danach wieder kb_abt_naechstes */
    KB_ABT_KLANG, /**< Klang "nummer" spielen (K/<nummer>.WAV), danach wieder kb_abt_naechstes */
    KB_ABT_WARTE, /**< auf eine Taste warten; "tasten" und "vorgemerkt" sagen, welche leuchten */
    KB_ABT_ENDE   /**< der Tag ist aus */
} kb_abt_art_t;

typedef struct {
    kb_abt_art_t art;
    uint16_t nummer;   /**< bei TON und KLANG */
    uint8_t tasten;    /**< bei WARTE: Bit 0 Schwert, Bit 1 Schild, Bit 2 Laterne */
    int8_t vorgemerkt; /**< bei WARTE: die Taste, die schon einmal gedrückt ist, sonst -1 */
    /**
     * Bei TON und KLANG: Zählt ein Tastendruck, während dieses Stück spielt (Im Takt drücken)? 0 nein,
     * KB_ABT_TAKT_FRUEH (wer jetzt drückt, ist zu früh), KB_ABT_TAKT_FENSTER (wer jetzt drückt, ist im Takt).
     * Dann leuchten die Tasten, und ein Druck bricht das Stück ab (kb_abt_taste).
     */
    uint8_t takt;
} kb_abt_schritt_t;

enum { KB_ABT_TAKT_FRUEH = 1, KB_ABT_TAKT_FENSTER = 2 };

typedef enum {
    KB_ABT_NICHTS,     /**< die Taste gilt hier nicht, oder es steht gerade keine Wahl an */
    KB_ABT_ANSAGE,     /**< erster Druck: Als Nächstes kommt, was diese Taste hier bedeutet */
    KB_ABT_ENTSCHIEDEN /**< zweiter Druck auf dieselbe Taste: Die Geschichte geht auf diesem Weg weiter */
} kb_abt_druck_t;

/** Ein Tag im Lauf. Alle Felder gehören kb_abenteuer.c; lesen ist erlaubt (Tests, Anzeige). */
typedef struct {
    const kb_abt_karte_t *k;
    uint16_t folge;
    uint16_t knoten;
    kb_abt_wissen_t vorher; /**< aus den Tagen davor */
    kb_abt_wissen_t heute;  /**< heute gemerkt */
    uint8_t weg[KB_ABT_MAX_WEG];
    uint16_t n_entscheidungen;
    int8_t vorgemerkt;
    uint8_t still;      /**< wie oft an dieser Wahl schon niemand gedrückt hat */
    bool bestaetigt;    /**< heute hat schon ein zweiter Druck eine Wahl bestätigt (dann kein „Drück noch einmal …“) */
    uint8_t spieler;    /**< 1 bis 3; ab 2 sagt der Erzähler, wer entscheidet */
    bool gute_nacht;    /**< niemand muss drücken: Kunibert entscheidet an jeder Wahl selbst; Absätze können danach fragen */
    bool fehler;        /**< die Karte hat einen Kreis (sollte nach kb_abt_oeffne und pruefen.mjs nie vorkommen) */
    bool an_wahl;       /**< dieser Knoten ist eine Wahl, und ihre Frage hat begonnen: Tasten und Erzähltaste gelten */
    uint8_t phase;
    uint8_t absatz_rest;
    uint8_t stueck_rest;
    uint8_t schlange_n;
    uint8_t schlange_i;
    uint8_t danach;
    uint16_t schlange[KB_ABT_SCHLANGE];
    uint32_t pos;
    uint32_t letzter;   /**< Ort des letzten erzählten Absatzes dieses Knotens (für „Noch einmal“), 0 = keiner */
    uint8_t takt_teil;  /**< wie weit ein Takt ist: Frage, vorher, Fenster, abgewartet */
    uint8_t takt_stand; /**< was ein Druck gerade bedeutet: 0, KB_ABT_TAKT_FRUEH oder KB_ABT_TAKT_FENSTER */
    uint32_t stueck_pos;
} kb_abt_lauf_t;

/**
 * Beginnt einen Tag. vorher darf NULL sein (Kunibert weiß noch nichts). false, wenn es die Folge nicht gibt.
 * Der KI-Hinweis steht seit Format 6 als fester Satz auf der Karte, wird aber nicht gesprochen (Wort des Betreibers,
 * 07.12.2026, 17:44).
 */
bool kb_abt_beginne(kb_abt_lauf_t *l, const kb_abt_karte_t *k, uint16_t folge, const kb_abt_wissen_t *vorher,
                    uint8_t spieler, bool gute_nacht);

/** Was als Nächstes zu tun ist. Bei WARTE und ENDE gibt jeder weitere Aufruf dasselbe zurück. */
kb_abt_schritt_t kb_abt_naechstes(kb_abt_lauf_t *l);

/**
 * Eine Wahltaste wurde gedrückt. Gilt, während das Gerät wartet, und auch schon, während Frage oder Ansage
 * noch laufen (dann bricht die Firmware das Tonstück ab). Danach wieder kb_abt_naechstes.
 * Seit Format 8 folgt der Ansage eines ersten Drucks der feste Satz „Drück noch einmal, dann tut er es.“, solange an
 * diesem Tag noch keine Wahl mit dem zweiten Druck bestätigt ist (druecke in abenteuer/folge.mjs).
 * Bei einem Takt (Stück mit takt != 0) zählt jede Wahltaste: zu früh oder im Takt, je nach Stück (KB_ABT_ENTSCHIEDEN).
 */
kb_abt_druck_t kb_abt_taste(kb_abt_lauf_t *l, uint8_t taste);

/**
 * Die Wartezeit ist um, niemand hat gedrückt: einmal nachfragen, beim zweiten Mal wartet Kunibert ab (Weg "warten").
 * Nachgefragt wird mit der Nachfrage dieser Wahl; hat sie keine, kommt die Frage noch einmal.
 * Hat die Wahl keinen Weg "warten", entscheidet er selbst (wie im Gute-Nacht-Modus).
 * Grübelnde Kinder nicht übergehen (seit 14.12.2026): Ist beim zweiten Mal eine Taste vorgemerkt (einmal gedrückt,
 * nicht bestätigt), nimmt Kunibert diese Taste wie nach einem zweiten Druck (ohneDruck in abenteuer/folge.mjs).
 */
void kb_abt_niemand(kb_abt_lauf_t *l);

/**
 * „Noch einmal“ (kurzer Druck auf die Erzähltaste): Steht eine Wahl an, kommt der letzte Absatz dieses Knotens noch
 * einmal (mit seinem Klang), danach wieder die Frage (nie die Nachfrage). Der erste Druck auf eine Wahltaste sagt danach wieder nur an.
 * Gilt wie kb_abt_taste auch, während Frage oder Ansage noch laufen. false: Es steht keine Wahl an.
 */
bool kb_abt_nochmal(kb_abt_lauf_t *l);

/**
 * „Was Kunibert dabeihat“ (langer Druck auf die Erzähltaste): Steht eine Wahl an, sagt der Erzähler, was Kunibert
 * bei sich trägt (nie, was er weiß), danach wieder die Frage. Es gelten die Dinge der Staffel, in der der Tag liegt.
 * false: Es steht keine Wahl an.
 */
bool kb_abt_dabei(kb_abt_lauf_t *l);

/**
 * Welche Wahltasten gerade etwas bewirken (Bit 0 Schwert, Bit 1 Schild, Bit 2 Laterne), auch während Frage, Ansage,
 * „Noch einmal“ oder „Was Kunibert dabeihat“ noch laufen; 0, wenn keine Wahl ansteht. Nur lesen: Damit weiß die
 * Firmware, welche Tasten leuchten und ob ein Druck das laufende Stück abbricht. Ändert nichts am Ablauf.
 */
uint8_t kb_abt_wahl_tasten(const kb_abt_lauf_t *l);

/** Was Kunibert jetzt weiß: vorher und heute zusammen. */
void kb_abt_wissen(const kb_abt_lauf_t *l, kb_abt_wissen_t *aus);

// --- Am Anfang (seit Format 6): Titel einer Folge und Rückblick ---

/**
 * Das Tonstück mit der Tagesansage der Folge („Es ist Herbst im Tal. Tag zwei: Was im Berg glüht.“): am Anfang jedes
 * neuen Tages (kb_stufe1.c, seit 12.12.2026) und für „Alte Tage noch einmal“.
 * KB_ABT_KEIN, wenn es die Folge nicht gibt.
 */
uint16_t kb_abt_titel(const kb_abt_karte_t *k, uint16_t folge);

/**
 * Der feste Satz eines Buchs (seit Format 7): buch 1 „Das rote Buch.“, 2 „Das blaue Buch.“, 3 „Das gelbe Buch.“
 * (BUCH_SAETZE in abenteuer/ton.mjs). Der Erzähler sagt ihn, wenn im Bereitschaftszustand das Buch wechselt.
 * KB_ABT_KEIN, wenn es das Buch nicht gibt.
 */
uint16_t kb_abt_buch_satz(const kb_abt_karte_t *k, uint8_t buch);

/**
 * Der feste Satz des kleinen Menüs (seit Format 7, MENUE_SATZ in abenteuer/ton.mjs): „Schwert: weiter. Schild: ein
 * anderes Buch. Laterne: gestern noch einmal.“ Der Erzähler sagt ihn, wenn im Bereitschaftszustand die Erzähltaste
 * lang gedrückt wird. KB_ABT_KEIN ohne Karte.
 */
uint16_t kb_abt_menue_satz(const kb_abt_karte_t *k);

/**
 * Fester Satz 11 (seit Format 8, ZWEITER_DRUCK_SATZ in abenteuer/ton.mjs): „Drück noch einmal, dann tut er es.“
 * kb_abt_taste stellt ihn selbst hinter die Ansage eines ersten Drucks. KB_ABT_KEIN ohne Karte.
 */
uint16_t kb_abt_zweiter_druck_satz(const kb_abt_karte_t *k);

/**
 * Fester Satz 12 (seit Format 8, MENUE_HINWEIS_SATZ in abenteuer/ton.mjs): „Wenn du die Erzähltaste lange drückst,
 * hörst du, was du noch tun kannst.“ Am Ende von Tag 1 und 2 (kb_bed_menue_hinweis). KB_ABT_KEIN ohne Karte.
 */
uint16_t kb_abt_menue_hinweis_satz(const kb_abt_karte_t *k);

/**
 * Fester Satz 13 (seit Format 9, KEIN_NEUER_TAG_SATZ in abenteuer/ton.mjs): „In diesem Buch ist kein neuer Tag da.“
 * Wenn das Kind die Erzähltaste drückt und es im Buch keinen neuen Tag gibt, zum Beispiel nach dem letzten Tag der
 * Staffel (kb_bed_kein_neuer_tag; danach der Hinweis auf das Menü, Satz 12). KB_ABT_KEIN ohne Karte.
 */
uint16_t kb_abt_kein_neuer_tag_satz(const kb_abt_karte_t *k);

/**
 * Die Tonstücke des Rückblicks einer Folge („Was bisher geschah“), höchstens KB_ABT_MAX_RUECKBLICK, in ihrer
 * Reihenfolge. Rückgabe: wie viele (0, wenn die Folge keinen Rückblick hat oder es sie nicht gibt).
 */
uint8_t kb_abt_rueckblick(const kb_abt_karte_t *k, uint16_t folge, uint16_t aus[KB_ABT_MAX_RUECKBLICK]);

// --- Stand: was das Gerät sich über Tage merkt. Je gespieltem Tag die Wörter dieses Tages. ---

typedef struct {
    uint32_t gespielt; /**< Bit je Folge */
    kb_abt_wissen_t tage[KB_ABT_MAX_FOLGEN];
} kb_abt_stand_t;

void kb_abt_stand_leer(kb_abt_stand_t *s);
/**
 * Was Kunibert am Morgen einer Folge weiß: alles aus den Tagen davor in derselben Staffel, und aus der Staffel davor
 * nur, was sie mitgibt (seit Format 11; staffel.mitnehmen, startwissen in abenteuer/folge.mjs). Ohne die Staffel davor
 * auf der Karte beginnt er ohne Wissen.
 */
void kb_abt_wissen_vor(const kb_abt_stand_t *s, const kb_abt_karte_t *k, uint16_t folge, kb_abt_wissen_t *aus);
/**
 * Ein Tag ist zu Ende: Sein Wissen ersetzt, was dieser Tag früher gebracht hat. Spätere Tage verfallen. War es der letzte
 * Tag einer Staffel und fehlt ihr noch der Sieg, kommt dieser Tag wieder (kb_abt_naechste_folge). Was Kunibert dort
 * gelernt hat, kommt dann zum Tag davor: So weiß er es am Morgen jedes weiteren Versuchs (seit Format 12;
 * behaltenWoerter und tagBeenden in abenteuer/folge.mjs).
 */
void kb_abt_tag_beenden(kb_abt_stand_t *s, const kb_abt_lauf_t *l);
/**
 * Die nächste Folge, die noch nicht gespielt ist; -1, wenn alle gespielt sind. Seit Format 11 (naechsteFolge in
 * abenteuer/folge.mjs): Hat Kunibert am letzten Tag einer Staffel nicht gewonnen, ist dieser Tag wieder der nächste,
 * bis er gewinnt. Erst dann beginnt die nächste Staffel (docs/Kunibert-Bogen.md, „Reihenfolge“).
 */
int kb_abt_naechste_folge(const kb_abt_stand_t *s, const kb_abt_karte_t *k);
/**
 * Der zuletzt gespielte Tag: die späteste gespielte Folge der Karte; -1, wenn noch keiner gespielt ist.
 * Wie zuletztGespielt in abenteuer/folge.mjs. Von ihm erzählt der Rückblick.
 */
int kb_abt_zuletzt_gespielt(const kb_abt_stand_t *s, const kb_abt_karte_t *k);
/**
 * Für „Alte Tage noch einmal“: der gespielte Tag vor "von" (von = -1: der zuletzt gespielte). Vor dem ersten
 * gespielten geht es wieder beim zuletzt gespielten weiter. -1, wenn noch keiner gespielt ist.
 */
int kb_abt_frueherer_tag(const kb_abt_stand_t *s, const kb_abt_karte_t *k, int von);

/**
 * Der Stand als Text für die Speicherkarte: je gespieltem Tag eine Zeile "<Folge>: wort wort".
 * Wörter statt Nummern, damit der Stand eine neue Fassung der Karte übersteht.
 * Rückgabe: Länge ohne die 0 am Ende; 0, wenn der Puffer nicht reicht (dann steht nichts Halbes darin).
 */
size_t kb_abt_stand_schreibe(const kb_abt_stand_t *s, const kb_abt_karte_t *k, char *puffer, size_t groesse);
/** Liest den Text wieder ein. Unbekannte Folgen und Wörter fallen weg; kaputte Zeilen werden übergangen. */
void kb_abt_stand_lies(kb_abt_stand_t *s, const kb_abt_karte_t *k, const char *text, size_t len);
