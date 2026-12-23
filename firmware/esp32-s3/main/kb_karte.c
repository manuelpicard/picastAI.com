// Speicherkarte des Grundgeräts (Richtung C, Stufe 1). Erklärung: kb_karte.h und README.md, Abschnitt „Stufe 1“.
// Nur C11 und die Dateifunktionen der C-Bibliothek, kein POSIX: Auf dem Gerät gehen fopen, rename und remove über
// die FAT-Einbindung von ESP-IDF. Auf dem Rechner getestet (test/test_karte.c).
// Jeder Puffer auf dem Stapel bleibt bei rund 1 KB (das Gerät hat kleine Stapel); Größeres kommt vom Heap.
#include "kb_karte.h"

#include <errno.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

// Umbenennen über einen Namen, den der Bau des Tests ersetzen kann: Unter Linux überschreibt rename ein
// vorhandenes Ziel, FAT nicht. Der Test bringt eine Fassung mit, die wie FAT scheitert (test/test_karte.c).
#ifdef KB_KARTE_UMBENENNEN
int KB_KARTE_UMBENENNEN(const char *alt, const char *neu);
#else
#define KB_KARTE_UMBENENNEN rename
#endif

/** Platz für "<wurzel>/KUNIBERT/TASTEN/LATERNE1.WAV" (der längste Name) mit der längsten Wurzel. */
#define PFAD_LAENGE (KB_KARTE_WURZEL_MAX + 32)
/** So groß wird der Puffer zuerst; reicht er nicht, wird er verdoppelt, bis zur Grenze der Datei. */
#define ANFANG_PUFFER 2048u

/** Baut "<wurzel>/KUNIBERT/<name>". false, wenn die Wurzel zu lang ist oder der Pfad nicht passt. */
static bool pfad(char *aus, const char *wurzel, const char *name)
{
    if (wurzel == NULL || strlen(wurzel) > KB_KARTE_WURZEL_MAX) {
        return false;
    }
    int n = snprintf(aus, PFAD_LAENGE, "%s/KUNIBERT/%s", wurzel, name);
    return n > 0 && (size_t)n < PFAD_LAENGE;
}

/**
 * Liest eine Datei ganz in den Speicher (mit einer 0 dahinter, damit Text sicher endet). Nach KB_KARTE_OK gehört
 * *daten dem Aufrufer. Eine leere Datei ist hier in Ordnung (Länge 0); ob das reicht, entscheidet der Aufrufer.
 */
static kb_karte_fehler_t lies_datei(const char *name, size_t max, uint8_t **daten, size_t *len)
{
    *daten = NULL;
    *len = 0;
    errno = 0;
    FILE *f = fopen(name, "rb");
    if (f == NULL) {
        return errno == ENOENT ? KB_KARTE_FEHLT : KB_KARTE_LESEN;
    }
    // Verrät die Datei ihre Länge, ist der Puffer gleich passend: Er wird dann nie verdoppelt. Mit dem Verdoppeln
    // belegte eine Staffel von 42 KB am Ende 64 KB und beim Umziehen kurz 96 KB. Der RP2040 hat nur 264 KB, und eine
    // Staffel über 128 KB wäre dort am Speicher gescheitert, weit unter KB_KARTE_STAFFEL_MAX.
    size_t groesse = ANFANG_PUFFER;
    if (fseek(f, 0, SEEK_END) == 0) {
        long ende = ftell(f);
        if (fseek(f, 0, SEEK_SET) != 0) {
            fclose(f);
            return KB_KARTE_LESEN;
        }
        if (ende > 0 && (unsigned long)ende > max) {
            // Zu groß, wenn sich wirklich etwas lesen lässt. (Ein Ordner mit diesem Namen meldet auf dem Rechner eine
            // riesige Länge, lässt sich aber nicht lesen: Das ist ein Lesefehler.)
            unsigned char probe;
            bool lesbar = fread(&probe, 1, 1, f) == 1;
            fclose(f);
            return lesbar ? KB_KARTE_GROESSE : KB_KARTE_LESEN;
        }
        if (ende > 0) {
            groesse = (size_t)ende + 1; // ein Byte mehr: So endet das Lesen, ohne dass der Puffer voll wird
        }
    } else {
        clearerr(f); // die Länge bleibt unbekannt: lesen und bei Bedarf verdoppeln
    }
    size_t n = 0;
    uint8_t *puffer = malloc(groesse + 1);
    kb_karte_fehler_t fehler = puffer == NULL ? KB_KARTE_SPEICHER : KB_KARTE_OK;
    while (fehler == KB_KARTE_OK) {
        if (n == groesse) {
            if (groesse > max) {
                fehler = KB_KARTE_GROESSE; // schon mehr gelesen, als erlaubt ist
                break;
            }
            size_t neu = groesse * 2 > max ? max + 1 : groesse * 2; // max + 1: so fällt "zu groß" auf
            uint8_t *mehr = realloc(puffer, neu + 1);
            if (mehr == NULL) {
                fehler = KB_KARTE_SPEICHER;
                break;
            }
            puffer = mehr;
            groesse = neu;
        }
        size_t gelesen = fread(puffer + n, 1, groesse - n, f);
        n += gelesen;
        if (gelesen == 0 || n < groesse) {
            if (ferror(f)) {
                fehler = KB_KARTE_LESEN;
            }
            break;
        }
    }
    if (fehler == KB_KARTE_OK && n > max) {
        fehler = KB_KARTE_GROESSE;
    }
    fclose(f); // nur gelesen: Ein Fehler beim Schließen ändert nichts an dem, was da ist
    if (fehler != KB_KARTE_OK) {
        free(puffer);
        return fehler;
    }
    puffer[n] = 0;
    *daten = puffer;
    *len = n;
    return KB_KARTE_OK;
}

kb_karte_fehler_t kb_karte_lies_staffel(const char *wurzel, uint8_t **daten, size_t *len)
{
    char name[PFAD_LAENGE];
    *daten = NULL;
    *len = 0;
    if (!pfad(name, wurzel, "STAFFEL.KB")) {
        return KB_KARTE_PFAD;
    }
    kb_karte_fehler_t fehler = lies_datei(name, KB_KARTE_STAFFEL_MAX, daten, len);
    if (fehler == KB_KARTE_OK && *len == 0) {
        free(*daten);
        *daten = NULL;
        return KB_KARTE_GROESSE;
    }
    return fehler;
}

// --- Stand ---

#define ENDE_LAENGE (sizeof(KB_KARTE_STAND_ENDE) - 1)

/** Endet der Text genau mit der Ende-Zeile (am Anfang oder nach einem Zeilenende)? Dann ist er ganz geschrieben. */
static bool vollstaendig(const uint8_t *text, size_t len)
{
    return len >= ENDE_LAENGE && memcmp(text + len - ENDE_LAENGE, KB_KARTE_STAND_ENDE, ENDE_LAENGE) == 0
        && (len == ENDE_LAENGE || text[len - ENDE_LAENGE - 1] == '\n');
}

/** Liegt da ein vollständiger Stand? */
static bool ist_ganz(const char *name)
{
    uint8_t *text = NULL;
    size_t len = 0;
    if (lies_datei(name, KB_KARTE_STAND_MAX, &text, &len) != KB_KARTE_OK) {
        return false;
    }
    bool ganz = vollstaendig(text, len);
    free(text);
    return ganz;
}

/** Löscht eine Datei. Fehlt sie, ist das kein Fehler. */
static bool entferne(const char *name)
{
    errno = 0;
    return remove(name) == 0 || errno == ENOENT;
}

/**
 * STAND.NEU wird STAND.TXT: den alten Stand löschen, den neuen umbenennen. Nimmt die Karte das nicht an, noch einmal.
 * Jedes Mal sieht es vorher nach, ob STAND.NEU noch da ist. Fehlt es, hat das Umbenennen doch geklappt, und die Karte
 * meldete nur einen Fehler: STAND.TXT ist dann schon der neue Stand und darf nicht mehr gelöscht werden.
 */
static bool loese_ab(const char *txt, const char *neu)
{
    for (unsigned i = 0; i < KB_KARTE_SCHREIB_VERSUCHE; i++) {
        errno = 0;
        FILE *f = fopen(neu, "rb");
        if (f == NULL) {
            if (errno == ENOENT) {
                return true;
            }
            continue; // die Karte antwortet gerade nicht: nichts löschen
        }
        fclose(f);
        if (entferne(txt) && KB_KARTE_UMBENENNEN(neu, txt) == 0) {
            return true;
        }
    }
    return false;
}

/**
 * Die Dateien des Stands eines Buchs: Buch 1 STAND.TXT und STAND.NEU, Buch 2 und 3 STAND2 und STAND3 (8.3-Namen).
 * Seit Karte Format 10 liegen sie im eigenen Ordner KUNIBERT/STAND (kb_karte.h, KB_KARTE_STAND_ORDNER).
 */
static bool stand_pfade(char *txt, char *neu, const char *wurzel, uint8_t buch)
{
    static const char *const TXT[KB_KARTE_BUECHER] = { KB_KARTE_STAND_ORDNER "/STAND.TXT", KB_KARTE_STAND_ORDNER "/STAND2.TXT",
                                                       KB_KARTE_STAND_ORDNER "/STAND3.TXT" };
    static const char *const NEU[KB_KARTE_BUECHER] = { KB_KARTE_STAND_ORDNER "/STAND.NEU", KB_KARTE_STAND_ORDNER "/STAND2.NEU",
                                                       KB_KARTE_STAND_ORDNER "/STAND3.NEU" };
    if (buch < 1 || buch > KB_KARTE_BUECHER) {
        return false;
    }
    return pfad(txt, wurzel, TXT[buch - 1]) && pfad(neu, wurzel, NEU[buch - 1]);
}

kb_karte_fehler_t kb_karte_lies_stand(const char *wurzel, const kb_abt_karte_t *k, kb_abt_stand_t *s)
{
    return kb_karte_lies_stand_buch(wurzel, k, 1, s);
}

kb_karte_fehler_t kb_karte_lies_stand_buch(const char *wurzel, const kb_abt_karte_t *k, uint8_t buch, kb_abt_stand_t *s)
{
    char txt[PFAD_LAENGE];
    char neu[PFAD_LAENGE];
    kb_abt_stand_leer(s);
    if (!stand_pfade(txt, neu, wurzel, buch)) {
        return KB_KARTE_PFAD;
    }
    uint8_t *text = NULL;
    size_t len = 0;
    kb_karte_fehler_t fehler = lies_datei(neu, KB_KARTE_STAND_MAX, &text, &len);
    if (fehler == KB_KARTE_OK && vollstaendig(text, len)) {
        // Der Strom fiel nach dem Schreiben aus: STAND.NEU ist der neuere Stand. Klappt das Aufräumen nicht,
        // gilt er trotzdem; beim nächsten Lesen oder Schreiben wird es wieder versucht.
        kb_abt_stand_lies(s, k, (const char *)text, len);
        free(text);
        (void)loese_ab(txt, neu);
        return KB_KARTE_OK;
    }
    if (fehler == KB_KARTE_OK) {
        free(text); // halb geschrieben: Es gilt der alte Stand
        (void)entferne(neu);
    } else if (fehler != KB_KARTE_FEHLT) {
        return fehler; // unbekannt: nichts löschen, nicht spielen
    }
    // STAND.TXT schreibt das Gerät nie direkt. Fehlt die Ende-Zeile, hat ein Mensch die Datei angefasst:
    // Die Geschichte geht trotzdem weiter. Die Ende-Zeile selbst übergeht kb_abt_stand_lies (keine Folge).
    fehler = lies_datei(txt, KB_KARTE_STAND_MAX, &text, &len);
    if (fehler == KB_KARTE_FEHLT) {
        return KB_KARTE_OK; // erster Tag
    }
    if (fehler != KB_KARTE_OK) {
        return fehler;
    }
    kb_abt_stand_lies(s, k, (const char *)text, len);
    free(text);
    return KB_KARTE_OK;
}

/** Hat der Stand mindestens einen gespielten Tag, den kb_abt_stand_schreibe aufschreiben würde? */
static bool hat_tage(const kb_abt_stand_t *s, const kb_abt_karte_t *k)
{
    for (uint16_t f = 0; f < k->n_folgen && f < KB_ABT_MAX_FOLGEN; f++) {
        if ((s->gespielt >> f) & 1u) {
            return true;
        }
    }
    return false;
}

/** Schreibt den ganzen Text nach "name". false bei jedem Fehler, auch beim Leeren des Puffers und beim Schließen. */
static bool schreibe_einmal(const char *name, const char *text, size_t len)
{
    FILE *f = fopen(name, "wb");
    if (f == NULL) {
        return false;
    }
    bool ok = fwrite(text, 1, len, f) == len;
    ok = fflush(f) == 0 && ok;
    ok = fclose(f) == 0 && ok;
    return ok;
}

/** Wie schreibe_einmal, mit bis zu KB_KARTE_SCHREIB_VERSUCHE Versuchen. */
static bool schreibe_datei(const char *name, const char *text, size_t len)
{
    bool ok = false;
    for (unsigned i = 0; !ok && i < KB_KARTE_SCHREIB_VERSUCHE; i++) {
        ok = schreibe_einmal(name, text, len);
    }
    return ok;
}

kb_karte_fehler_t kb_karte_schreibe_stand(const char *wurzel, const kb_abt_karte_t *k, const kb_abt_stand_t *s)
{
    return kb_karte_schreibe_stand_buch(wurzel, k, 1, s);
}

kb_karte_fehler_t kb_karte_schreibe_stand_buch(const char *wurzel, const kb_abt_karte_t *k, uint8_t buch,
                                               const kb_abt_stand_t *s)
{
    char txt[PFAD_LAENGE];
    char neu[PFAD_LAENGE];
    if (!stand_pfade(txt, neu, wurzel, buch)) {
        return KB_KARTE_PFAD;
    }
    // kb_abt_stand_schreibe gibt 0 zurück, wenn der Puffer nicht reicht, aber auch bei einem leeren Stand.
    // Darum wird der Puffer verdoppelt, bis der Text passt oder die Grenze erreicht ist.
    const size_t platz = KB_KARTE_STAND_MAX - ENDE_LAENGE + 1; // Text höchstens STAND_MAX - Ende-Zeile, dazu die 0
    bool tage = hat_tage(s, k);
    size_t groesse = ANFANG_PUFFER;
    char *text = NULL;
    size_t n = 0;
    for (;;) {
        char *mehr = realloc(text, groesse + ENDE_LAENGE);
        if (mehr == NULL) {
            free(text);
            return KB_KARTE_SPEICHER;
        }
        text = mehr;
        n = kb_abt_stand_schreibe(s, k, text, groesse);
        if (n > 0 || !tage) {
            break; // passt, oder der Stand ist leer
        }
        if (groesse >= platz) {
            free(text);
            return KB_KARTE_GROESSE; // reicht nicht: nichts schreiben
        }
        groesse = groesse * 2 > platz ? platz : groesse * 2;
    }
    memcpy(text + n, KB_KARTE_STAND_ENDE, ENDE_LAENGE);
    n += ENDE_LAENGE;
    // Liegt noch ein ganzes STAND.NEU da, nahm die Karte beim letzten Mal das Umbenennen nicht an. Es ist der neueste
    // Stand, vielleicht der einzige: erst umbenennen. Das Schreiben leert es, und fiele dabei der Strom aus, wäre er weg.
    if (ist_ganz(neu) && !loese_ab(txt, neu)) {
        free(text);
        return KB_KARTE_SCHREIBEN;
    }
    bool ok = schreibe_datei(neu, text, n);
    free(text);
    if (!ok) {
        (void)entferne(neu); // nichts Halbes liegen lassen; der alte Stand bleibt
        return KB_KARTE_SCHREIBEN;
    }
    // Ab hier liegt ein vollständiges STAND.NEU auf der Karte. Scheitert der Rest, gilt es beim nächsten Lesen.
    return loese_ab(txt, neu) ? KB_KARTE_OK : KB_KARTE_SCHREIBEN;
}

bool kb_karte_stand_ordner(const char *wurzel, char *aus, size_t platz)
{
    char name[PFAD_LAENGE];
    if (aus == NULL || !pfad(name, wurzel, KB_KARTE_STAND_ORDNER) || strlen(name) >= platz) {
        return false;
    }
    memcpy(aus, name, strlen(name) + 1);
    return true;
}

// --- Bücher ---

uint8_t kb_karte_lies_buch(const char *wurzel)
{
    char name[PFAD_LAENGE];
    if (!pfad(name, wurzel, KB_KARTE_STAND_ORDNER "/BUCH.TXT")) {
        return 1;
    }
    uint8_t *text = NULL;
    size_t len = 0;
    if (lies_datei(name, 16, &text, &len) != KB_KARTE_OK) {
        return 1; // fehlt, unlesbar oder zu groß: das rote Buch
    }
    // Genau eine Ziffer 1 bis 3, davor und dahinter höchstens Leerzeichen und Zeilenenden. Alles andere ist kaputt.
    uint8_t buch = 0;
    bool kaputt = false;
    for (size_t i = 0; i < len; i++) {
        uint8_t c = text[i];
        if (c == ' ' || c == '\t' || c == '\r' || c == '\n') {
            continue;
        }
        if (buch == 0 && c >= '1' && c < '1' + KB_KARTE_BUECHER) {
            buch = (uint8_t)(c - '0');
        } else {
            kaputt = true;
        }
    }
    free(text);
    return kaputt || buch == 0 ? 1 : buch;
}

kb_karte_fehler_t kb_karte_schreibe_buch(const char *wurzel, uint8_t buch)
{
    char name[PFAD_LAENGE];
    if (buch < 1 || buch > KB_KARTE_BUECHER) {
        return KB_KARTE_PFAD;
    }
    if (!pfad(name, wurzel, KB_KARTE_STAND_ORDNER "/BUCH.TXT")) {
        return KB_KARTE_PFAD;
    }
    char text[2] = { (char)('0' + buch), '\n' };
    return schreibe_datei(name, text, sizeof(text)) ? KB_KARTE_OK : KB_KARTE_SCHREIBEN;
}

uint8_t kb_karte_naechstes_buch(uint8_t buch)
{
    return buch >= 1 && buch < KB_KARTE_BUECHER ? (uint8_t)(buch + 1u) : 1u;
}

int kb_karte_naechste_folge(const kb_abt_stand_t *s, const kb_abt_karte_t *k, bool entwuerfe_erlaubt)
{
    int folge = kb_abt_naechste_folge(s, k);
    if (folge < 0) {
        return KB_KARTE_ALLE_GESPIELT;
    }
    // Nie einen Tag überspringen: Ist der nächste ein Entwurf, wird gar nichts gespielt.
    if (!entwuerfe_erlaubt && !kb_abt_folge_freigegeben(k, (uint16_t)folge)) {
        return KB_KARTE_NUR_ENTWURF;
    }
    return folge;
}

// --- Ton ---

static uint32_t rd32(const uint8_t *d, size_t o)
{
    return (uint32_t)d[o] | ((uint32_t)d[o + 1] << 8) | ((uint32_t)d[o + 2] << 16) | ((uint32_t)d[o + 3] << 24);
}

static uint16_t rd16(const uint8_t *d, size_t o)
{
    return (uint16_t)(d[o] | (d[o + 1] << 8));
}

kb_ton_kopf_t kb_ton_pruefe_kopf(const uint8_t *kopf, size_t len, uint32_t *daten_bytes)
{
    if (daten_bytes != NULL) {
        *daten_bytes = 0;
    }
    if (kopf == NULL || len < KB_TON_KOPF) {
        return KB_TON_ZU_KURZ;
    }
    if (memcmp(kopf, "RIFF", 4) != 0 || memcmp(kopf + 8, "WAVEfmt ", 8) != 0 || rd32(kopf, 16) != 16
        || memcmp(kopf + 36, "data", 4) != 0) {
        return KB_TON_KEIN_WAV;
    }
    if (rd16(kopf, 20) != 1 || rd16(kopf, 22) != 1 || rd32(kopf, 24) != KB_ABT_TON_RATE || rd16(kopf, 34) != 16) {
        return KB_TON_FORMAT;
    }
    uint32_t laenge = rd32(kopf, 40);
    if (laenge < 2) {
        return KB_TON_LEER;
    }
    if (daten_bytes != NULL) {
        *daten_bytes = laenge & ~(uint32_t)1; // ganze Abtastwerte
    }
    return KB_TON_OK;
}

/**
 * 32768 · 10^(dB/20), gerundet; Stufe 0 ist stumm. Feste Werte, keine Gleitkommazahlen.
 * Stufe 1 bis 5 je 3 dB (−18 bis −6 dB), Stufe 5 bis 10 je 1,2 dB (−6 dB bis unverändert).
 * Seit 07.12.2026 (Wort des Betreibers: „dass die jetzige stufe 8 die neue stufe 5 wird“): Stufe 5 ist so laut wie
 * vorher Stufe 8 (−6 dB), und nach oben bleibt Luft in kleineren Schritten.
 */
static const uint16_t LAUT[KB_TON_LAUT_STUFEN] = { 0, 4125, 5827, 8231, 11627, 16423, 18856, 21650, 24857, 28540, 32768 };

uint32_t kb_ton_laut_faktor(uint8_t stufe)
{
    return LAUT[stufe >= KB_TON_LAUT_STUFEN ? KB_TON_LAUT_STUFEN - 1 : stufe];
}

void kb_ton_stelle_leiser(int16_t *werte, size_t n, uint8_t stufe)
{
    int32_t faktor = (int32_t)kb_ton_laut_faktor(stufe);
    if (faktor == 32768) {
        return; // unverändert, Bit für Bit
    }
    for (size_t i = 0; i < n; i++) {
        // Höchstens 32768 · 32768 = 2^30: passt in 32 Bit. Die Division rundet zur Null, also nie lauter.
        werte[i] = (int16_t)((int32_t)werte[i] * faktor / 32768);
    }
}

/** Spielt eine Tondatei: Kopf prüfen, dann Block für Block an die Senke. */
static kb_spiel_t spiele_datei(const char *name, uint8_t stufe, kb_ton_senke_t senke, void *arg)
{
    errno = 0;
    FILE *f = fopen(name, "rb");
    if (f == NULL) {
        return errno == ENOENT ? KB_SPIEL_FEHLT : KB_SPIEL_LESEN;
    }
    uint8_t kopf[KB_TON_KOPF];
    size_t n_kopf = fread(kopf, 1, sizeof(kopf), f);
    uint32_t rest = 0;
    kb_spiel_t ergebnis = KB_SPIEL_FERTIG;
    if (n_kopf < sizeof(kopf) && ferror(f)) {
        ergebnis = KB_SPIEL_LESEN;
    } else if (kb_ton_pruefe_kopf(kopf, n_kopf, &rest) != KB_TON_OK) {
        ergebnis = KB_SPIEL_FORMAT;
    }
    // Ein Block: die Bytes der Datei kommen in denselben Speicher und werden dort zu Abtastwerten (1 KB Stapel).
    int16_t werte[KB_TON_BLOCK];
    unsigned char *roh = (unsigned char *)werte;
    size_t abgegeben = 0;
    while (ergebnis == KB_SPIEL_FERTIG && rest > 0) {
        size_t will = rest < sizeof(werte) ? (size_t)rest : sizeof(werte);
        size_t gelesen = fread(roh, 1, will, f);
        size_t n = gelesen / 2; // ein einzelnes Rest-Byte fällt weg
        for (size_t i = 0; i < n; i++) {
            // Niedriges Byte zuerst, unabhängig von der Bytefolge des Rechners. Vorwärts gelesen, darum
            // überschreibt werte[i] nur die zwei Bytes, die gerade gelesen wurden.
            uint32_t u = (uint32_t)roh[2 * i] | ((uint32_t)roh[2 * i + 1] << 8);
            werte[i] = (int16_t)((int32_t)u - (u >= 0x8000u ? 65536 : 0));
        }
        if (n > 0) {
            kb_ton_stelle_leiser(werte, n, stufe);
            if (!senke(arg, werte, n)) {
                ergebnis = KB_SPIEL_ABBRUCH;
                break;
            }
            abgegeben += n;
        }
        rest -= (uint32_t)gelesen;
        if (gelesen < will) {
            if (ferror(f)) {
                ergebnis = KB_SPIEL_LESEN;
            }
            break; // die Datei ist kürzer, als der Kopf sagt: nur spielen, was da ist
        }
    }
    fclose(f); // nur gelesen
    if (ergebnis == KB_SPIEL_FERTIG && abgegeben == 0) {
        ergebnis = KB_SPIEL_FORMAT; // nichts zu hören: zählt wie eine kaputte Datei
    }
    return ergebnis;
}

kb_spiel_t kb_karte_spiele(const char *wurzel, bool klang, uint16_t nummer, uint8_t stufe, kb_ton_senke_t senke,
                           void *arg)
{
    char teil[20];
    char name[PFAD_LAENGE];
    // Je KB_KARTE_TON_JE_ORDNER Dateien ein Unterordner (Karte Format 10): T/042/04217.WAV.
    int t = snprintf(teil, sizeof(teil), "%s/%03u/%05u.WAV", klang ? "K" : "T",
                     (unsigned)nummer / KB_KARTE_TON_JE_ORDNER, (unsigned)nummer);
    if (t <= 0 || (size_t)t >= sizeof(teil) || !pfad(name, wurzel, teil)) {
        return KB_SPIEL_LESEN;
    }
    return spiele_datei(name, stufe, senke, arg);
}

kb_spiel_t kb_karte_spiele_taste(const char *wurzel, uint8_t taste, bool zweiter, uint8_t stufe, kb_ton_senke_t senke,
                                 void *arg)
{
    static const char *const NAME[KB_ABT_TASTEN][2] = {
        { KB_KARTE_TASTEN_ORDNER "/SCHWERT1.WAV", KB_KARTE_TASTEN_ORDNER "/SCHWERT2.WAV" },
        { KB_KARTE_TASTEN_ORDNER "/SCHILD1.WAV", KB_KARTE_TASTEN_ORDNER "/SCHILD2.WAV" },
        { KB_KARTE_TASTEN_ORDNER "/LATERNE1.WAV", KB_KARTE_TASTEN_ORDNER "/LATERNE2.WAV" },
    };
    char name[PFAD_LAENGE];
    if (taste >= KB_ABT_TASTEN || !pfad(name, wurzel, NAME[taste][zweiter ? 1 : 0])) {
        return KB_SPIEL_LESEN;
    }
    return spiele_datei(name, stufe, senke, arg);
}

// --- Ein Tag ohne Wahltasten ---

bool kb_karte_nur_eine_stelle(const char *wurzel, kb_karte_tag_t *t)
{
    // Lässt sich STAFFEL.KB noch anlesen, steckt die Karte und antwortet.
    char name[PFAD_LAENGE];
    FILE *f = t->unlesbar < KB_KARTE_UNLESBAR_MAX && pfad(name, wurzel, "STAFFEL.KB") ? fopen(name, "rb") : NULL;
    unsigned char probe;
    bool da = f != NULL && fread(&probe, 1, 1, f) == 1;
    if (f != NULL) {
        fclose(f); // nur gelesen
    }
    if (!da) {
        t->lesefehler = true;
        return false;
    }
    t->unlesbar++;
    t->fehlten++;
    return true;
}

void kb_karte_spiele_tag(const char *wurzel, kb_abt_lauf_t *l, uint8_t stufe, kb_ton_senke_t senke, void *arg,
                         kb_karte_tag_t *aus)
{
    memset(aus, 0, sizeof(*aus));
    for (unsigned schritt = 0; schritt < KB_KARTE_TAG_SCHRITTE_MAX; schritt++) {
        kb_abt_schritt_t s = kb_abt_naechstes(l);
        if (l->fehler) {
            aus->abgebrochen = true; // die Karte hat einen Kreis
            return;
        }
        if (s.art == KB_ABT_ENDE) {
            aus->zu_ende = true;
            return;
        }
        if (s.art == KB_ABT_WARTE) {
            kb_abt_niemand(l); // niemand drückt: einmal nachfragen, dann wartet Kunibert ab (Gute Nacht: er entscheidet selbst)
            continue;
        }
        kb_spiel_t r = kb_karte_spiele(wurzel, s.art == KB_ABT_KLANG, s.nummer, stufe, senke, arg);
        if (r == KB_SPIEL_FERTIG) {
            aus->unlesbar = 0;
            if (stufe > 0) {
                aus->gespielt++; // bei Stufe 0 lief der Ton durch die Senke, war aber nicht zu hören
            }
        } else if (r == KB_SPIEL_FEHLT || r == KB_SPIEL_FORMAT) {
            aus->fehlten++;
        } else if (r == KB_SPIEL_LESEN) {
            if (!kb_karte_nur_eine_stelle(wurzel, aus)) {
                return;
            }
        } else {
            aus->abgebrochen = true;
            return;
        }
    }
    aus->abgebrochen = true; // der Tag fand kein Ende
}

bool kb_karte_tag_zaehlt(const kb_karte_tag_t *t, const kb_abt_lauf_t *l)
{
    return t->zu_ende && t->gespielt > 0 && !t->lesefehler && !t->abgebrochen && !t->niemand_da && l->k != NULL
           && !l->fehler;
}
