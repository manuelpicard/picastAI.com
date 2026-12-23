// Ritter Kunibert – Grundgerät auf dem RP2040 (Prototyp 2, seit 14.12.2026, Wort des Betreibers 19:59: „Ok dann das
// neue Setup so wie du es Vorschlägst, auch mit leuchte“). Spielt fertige Abenteuer-Folgen von der Speicherkarte.
//
// Der RP2040 hat kein WLAN und kein Bluetooth: Funk gibt es auf diesem Gerät auch in der Hardware nicht. Es gibt kein
// Mikrofon; der Verstärker bekommt nur einen Ausgang. Das Gerät merkt sich nur, wo die Geschichte steht (STAND.TXT,
// STAND2.TXT, STAND3.TXT und BUCH.TXT im Ordner KUNIBERT/STAND), nichts über das Kind.
//
// Die Logik ist dieselbe wie auf dem ESP32-S3 und wird von dort übernommen (firmware/esp32-s3/main): kb_abenteuer.c
// (Ablauf einer Folge), kb_karte.c (Dateien, Ton, Stand), kb_bedienung.c (Tasten, Licht, Lautstärke, ein Tag mit
// Tasten). Alle drei sind auf dem Rechner getestet. Hier steht nur, was das Gerät selbst braucht, und der Ablauf aus
// kb_stufe1.c, ohne Tasten-Platine: Die vier Tasten und ihre LEDs hängen direkt am RP2040.
// Auf keinem Gerät gelaufen.
#include <stdatomic.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "ff.h"
#include "hardware/dma.h"
#include "hardware/gpio.h"
#include "hardware/irq.h"
#include "hardware/pio.h"
#include "hardware/pwm.h"
#include "hardware/sync.h"
#include "pico/stdlib.h"

#include "kb_abenteuer.h"
#include "kb_bedienung.h"
#include "kb_karte.h"
#include "kb_rp_absturz.h"
#include "kb_rp_config.h"
#include "kb_rp_hoch.h"
#include "kb_rp_i2s.pio.h"
#include "kb_rp_platz.h"
#include "kb_seesaw.h" // nur kb_seesaw_pwm: dieselbe Helligkeitskurve wie mit der Tasten-Platine

#define KB_WURZEL         "" /**< FatFs: "/KUNIBERT/…" liegt auf der einzigen Karte */
#define KB_KARTE_NEU_MS   5000
#define KB_START_PAUSE_MS 1500 /**< Zeit für ein Protokoll-Fenster am PC, sich nach dem Start zu verbinden */
#define KB_TON_VORRAT     4096 /**< so viele Werte Ton hält das Gerät vor (171 ms); eine Zweierpotenz */
#define KB_TON_STUECK     64   /**< so viele davon spielt ein DMA-Kanal am Stück (2,7 ms) */
#define KB_TON_RING_BITS  9    /**< ein Stück am Ausgang hat 2 hoch 9 Byte: 64 Werte, je zwei Wörter, je 4 Byte */
#define KB_TON_ANLAUF     192  /**< so viel Stille (8 ms) kommt zuerst: Der Verstärker braucht nach dem Einschalten bis 7,5 ms */
#define KB_TON_WARTE_MS   2000 /**< länger wartet ein Block nie auf Platz; dann stimmt etwas nicht */

_Static_assert(KB_LAUT_START <= KB_LAUT_MAX, "KB_LAUT_START darf nicht über KB_LAUT_MAX liegen");
_Static_assert(KB_LAUT_MAX < KB_TON_LAUT_STUFEN, "KB_LAUT_MAX: höchstens Stufe 10");
_Static_assert(KB_KOPFHOERER_MAX >= KB_LAUT_MIN, "KB_KOPFHOERER_MAX darf nicht unter KB_LAUT_MIN liegen");
_Static_assert(KB_LAUT_MIN <= KB_LAUT_START, "KB_LAUT_MIN darf nicht über KB_LAUT_START liegen");
_Static_assert(KB_PIN_I2S_BCLK + 1 < 30, "LRCLK liegt auf dem Pin nach BCLK");
_Static_assert(KB_TON_STUECK <= KB_HOCH_BLOCK, "Ein Stück Ton muss in kb_rp_hoch passen");
_Static_assert(KB_TON_STUECK * KB_HOCH_FAKTOR * sizeof(uint32_t) == 1u << KB_TON_RING_BITS, "KB_TON_RING_BITS passt nicht zum Stück");
_Static_assert((KB_TON_VORRAT & (KB_TON_VORRAT - 1)) == 0 && KB_TON_VORRAT >= 2 * KB_TON_BLOCK, "KB_TON_VORRAT: Zweierpotenz, mindestens zwei Blöcke");

static const uint TASTE_PIN[KB_BED_TASTEN] = { KB_PIN_TASTE_ERZAEHL, KB_PIN_TASTE_SCHWERT, KB_PIN_TASTE_SCHILD,
                                               KB_PIN_TASTE_LATERNE };
static const uint LICHT_PIN[KB_BED_TASTEN] = { KB_PIN_LICHT_ERZAEHL, KB_PIN_LICHT_SCHWERT, KB_PIN_LICHT_SCHILD,
                                               KB_PIN_LICHT_LATERNE };

static FATFS s_fs;
static bool s_eingebunden;
static uint8_t *s_staffel;
static kb_abt_karte_t s_karte;
static kb_abt_stand_t s_stand;
static uint8_t s_buch = 1;
static kb_abt_lauf_t s_lauf;
static kb_bed_t s_bed;

// --- Ton: ein Vorrat, zwei DMA-Kanäle im Wechsel und eine PIO-Zustandsmaschine (I2S) ---
//
// ton_block legt die Werte der Datei (24 kHz) in den Vorrat. Am Ausgang spielen zwei DMA-Kanäle abwechselnd je ein Stück
// von 2,7 ms und stoßen sich gegenseitig an: Der Takt zum Verstärker setzt nie aus, auch wenn der Prozessor gerade
// etwas anderes tut. Ist ein Stück gespielt, füllt die Unterbrechung es neu, mit dem, was im Vorrat liegt, auf 48 kHz
// hochgerechnet (warum: kb_rp_hoch.h). Dafür hat sie Zeit, solange das andere Stück spielt. Ist der Vorrat leer, wird
// das Stück still (wie auto_clear beim ESP32).

static PIO s_pio = pio0;
static uint s_sm;
static uint s_dma[2];
static uint32_t s_aus[2][KB_TON_STUECK * KB_HOCH_FAKTOR] __attribute__((aligned(1u << KB_TON_RING_BITS)));
static int16_t s_vorrat[KB_TON_VORRAT];
static _Atomic uint32_t s_geschrieben; /**< so viele Werte kamen bisher in den Vorrat (zählt nur ton_lege weiter) */
static _Atomic uint32_t s_gelesen;     /**< so viele davon sind heraus (zählt nur die Unterbrechung weiter) */
static _Atomic uint32_t s_stuecke;     /**< so viele Stücke sind gespielt */
static kb_rp_hoch_t s_hoch;            /**< nur in der Unterbrechung benutzt */
static bool s_ton_an;

/** Füllt ein Stück am Ausgang (in der Unterbrechung). */
static void ton_fuelle(uint32_t *aus)
{
    static int16_t ein[KB_TON_STUECK];
    static unsigned leer = 3; // so viele Stücke hintereinander kam nichts mehr aus dem Vorrat (3 heißt: und beide sind still)
    uint32_t ort = atomic_load_explicit(&s_gelesen, memory_order_relaxed);
    uint32_t da = atomic_load_explicit(&s_geschrieben, memory_order_acquire) - ort;
    if (da == 0 && leer > 0) {
        if (leer < 3) { // Schon das Stück davor war leer: Auch im Filter ist nur noch Stille.
            memset(aus, 0, sizeof(s_aus[0]));
            leer++;
        }
        return;
    }
    leer = da == 0 ? 1 : 0;
    for (uint32_t i = 0; i < KB_TON_STUECK; i++) {
        ein[i] = i < da ? s_vorrat[(ort + i) % KB_TON_VORRAT] : 0;
    }
    kb_rp_hoch(&s_hoch, ein, KB_TON_STUECK, aus);
    atomic_store_explicit(&s_gelesen, ort + (da < KB_TON_STUECK ? da : KB_TON_STUECK), memory_order_release);
}

static void ton_dma_fertig(void)
{
    for (unsigned i = 0; i < 2; i++) {
        if (dma_channel_get_irq1_status(s_dma[i])) { // sonst war es ein anderer Kanal
            dma_channel_acknowledge_irq1(s_dma[i]);
            ton_fuelle(s_aus[i]);
            atomic_store_explicit(&s_stuecke, atomic_load_explicit(&s_stuecke, memory_order_relaxed) + 1u, memory_order_release);
        }
    }
}

static void ton_init(void)
{
    uint offset = pio_add_program(s_pio, &kb_i2s_program);
    s_sm = (uint)pio_claim_unused_sm(s_pio, true);
    kb_i2s_init(s_pio, s_sm, offset, KB_PIN_I2S_DATEN, KB_PIN_I2S_BCLK, KB_ABT_TON_RATE * KB_HOCH_FAKTOR);

    s_dma[0] = (uint)dma_claim_unused_channel(true);
    s_dma[1] = (uint)dma_claim_unused_channel(true);
    for (unsigned i = 0; i < 2; i++) {
        dma_channel_config c = dma_channel_get_default_config(s_dma[i]);
        channel_config_set_transfer_data_size(&c, DMA_SIZE_32);
        channel_config_set_read_increment(&c, true);
        channel_config_set_write_increment(&c, false);
        channel_config_set_dreq(&c, pio_get_dreq(s_pio, s_sm, true));
        channel_config_set_ring(&c, false, KB_TON_RING_BITS); // am Ende des Stücks zeigt der Kanal wieder auf seinen Anfang
        channel_config_set_chain_to(&c, s_dma[1 - i]);        // danach spielt der andere
        dma_channel_configure(s_dma[i], &c, &s_pio->txf[s_sm], s_aus[i], KB_TON_STUECK * KB_HOCH_FAKTOR, false);
        dma_channel_set_irq1_enabled(s_dma[i], true);
    }
    irq_add_shared_handler(DMA_IRQ_1, ton_dma_fertig, PICO_SHARED_IRQ_HANDLER_DEFAULT_ORDER_PRIORITY);
    irq_set_enabled(DMA_IRQ_1, true);

    if (KB_PIN_VERSTAERKER_AN >= 0) {
        gpio_init(KB_PIN_VERSTAERKER_AN);
        gpio_set_dir(KB_PIN_VERSTAERKER_AN, GPIO_OUT);
        gpio_put(KB_PIN_VERSTAERKER_AN, 0); // aus, bis etwas zu hören ist
    }
    pio_sm_set_enabled(s_pio, s_sm, true);
    dma_channel_start(s_dma[0]); // ab jetzt läuft der Takt; ohne Ton ist es Stille
}

static void verstaerker(bool an)
{
    if (KB_PIN_VERSTAERKER_AN >= 0) {
        gpio_put(KB_PIN_VERSTAERKER_AN, an ? 1 : 0);
    }
}

/** Legt n Werte in den Vorrat (werte NULL: Stille). Wartet, bis Platz ist; so bestimmt der Verstärker das Tempo. */
static bool ton_lege(const int16_t *werte, size_t n)
{
    uint32_t ort = atomic_load_explicit(&s_geschrieben, memory_order_relaxed);
    while (n > 0) {
        uint32_t m = n < KB_TON_BLOCK ? (uint32_t)n : KB_TON_BLOCK;
        absolute_time_t bis = make_timeout_time_ms(KB_TON_WARTE_MS);
        while (KB_TON_VORRAT - (ort - atomic_load_explicit(&s_gelesen, memory_order_acquire)) < m) {
            if (time_reached(bis)) {
                printf("Der Ton steht: Der Verstärker nimmt seit %d ms nichts an.\n", KB_TON_WARTE_MS);
                return false;
            }
            __wfi(); // die DMA meldet sich nach jedem Stück
        }
        for (uint32_t i = 0; i < m; i++) {
            s_vorrat[(ort + i) % KB_TON_VORRAT] = werte != NULL ? werte[i] : 0;
        }
        ort += m;
        atomic_store_explicit(&s_geschrieben, ort, memory_order_release);
        werte = werte != NULL ? werte + m : NULL;
        n -= m;
    }
    return true;
}

/** Ein Block Ton an den Verstärker; schaltet ihn beim ersten Block ein. */
static bool ton_block(void *arg, const int16_t *werte, size_t n)
{
    (void)arg;
    if (!s_ton_an) {
        verstaerker(true);
        s_ton_an = true;
        if (!ton_lege(NULL, KB_TON_ANLAUF)) {
            return false;
        }
    }
    return ton_lege(werte, n);
}

/** Den Rest ausspielen und den Verstärker schweigen lassen. */
static void ton_ende(void *arg)
{
    (void)arg;
    if (!s_ton_an) {
        return;
    }
    absolute_time_t bis = make_timeout_time_ms(KB_TON_WARTE_MS);
    uint32_t alles = atomic_load_explicit(&s_geschrieben, memory_order_relaxed);
    while (atomic_load_explicit(&s_gelesen, memory_order_acquire) != alles && !time_reached(bis)) {
        __wfi();
    }
    // Der Vorrat ist leer, aber noch nicht alles zu hören: Ein Stück spielt gerade, das letzte aus dem Vorrat wartet, und
    // der Rest aus dem Filter kommt erst mit dem danach. Nach vieren ist auch noch ein Stück Stille durch. So schaltet der
    // Verstärker nie mitten in einem Ton ab.
    uint32_t ab = atomic_load_explicit(&s_stuecke, memory_order_acquire);
    while (atomic_load_explicit(&s_stuecke, memory_order_acquire) - ab < 4 && !time_reached(bis)) {
        __wfi();
    }
    verstaerker(false);
    s_ton_an = false;
}

// --- Tasten und Licht ---

static void tasten_init(void)
{
    for (unsigned i = 0; i < KB_BED_TASTEN; i++) {
        gpio_init(TASTE_PIN[i]);
        gpio_set_dir(TASTE_PIN[i], GPIO_IN);
        gpio_pull_up(TASTE_PIN[i]);
    }
#if KB_PIN_KOPFHOERER >= 0
    gpio_init(KB_PIN_KOPFHOERER);
    gpio_set_dir(KB_PIN_KOPFHOERER, GPIO_IN);
    gpio_pull_up(KB_PIN_KOPFHOERER);
#endif
}

static void licht_init(void)
{
    for (unsigned i = 0; i < KB_BED_TASTEN; i++) {
        gpio_set_function(LICHT_PIN[i], GPIO_FUNC_PWM);
        uint slice = pwm_gpio_to_slice_num(LICHT_PIN[i]) % NUM_PWM_SLICES; // % nur für den Übersetzer (-Warray-bounds)
        pwm_config c = pwm_get_default_config(); // 16 Bit, rund 1,9 kHz bei 125 MHz: flimmert nicht sichtbar
        pwm_init(slice, &c, true);
        pwm_set_gpio_level(LICHT_PIN[i], 0);
    }
}

static uint8_t geraet_tasten(void *arg)
{
    (void)arg;
    uint8_t roh = 0;
    for (unsigned i = 0; i < KB_BED_TASTEN; i++) {
        if (!gpio_get(TASTE_PIN[i])) {
            roh |= (uint8_t)(1u << i);
        }
    }
    return roh;
}

static void geraet_licht(void *arg, const uint8_t hell[KB_BED_TASTEN])
{
    (void)arg;
    for (unsigned i = 0; i < KB_BED_TASTEN; i++) {
        pwm_set_gpio_level(LICHT_PIN[i], kb_seesaw_pwm(hell[i]));
    }
}

#if KB_PIN_KOPFHOERER >= 0
static bool geraet_kopfhoerer(void *arg)
{
    (void)arg;
    return !gpio_get(KB_PIN_KOPFHOERER);
}
#define KOPFHOERER_FN geraet_kopfhoerer
#else
#define KOPFHOERER_FN NULL
#endif

static uint32_t geraet_jetzt(void *arg)
{
    (void)arg;
    return to_ms_since_boot(get_absolute_time());
}

static void geraet_schlafe(void *arg, uint32_t ms)
{
    (void)arg;
    sleep_ms(ms);
}

static const kb_bed_geraet_t GERAET = { NULL, ton_block, ton_ende, geraet_jetzt, geraet_tasten, geraet_licht,
                                        geraet_schlafe, KOPFHOERER_FN };

// --- Speicherkarte ---

static void karte_auswerfen(void)
{
    free(s_staffel);
    s_staffel = NULL;
    s_karte = (kb_abt_karte_t){ 0 };
    if (s_eingebunden) {
        kb_rp_platz_karte(NULL);
        f_unmount("");
        s_eingebunden = false;
    }
    kb_rp_sd_neu_anmelden(); // die Karte kann inzwischen gezogen und wieder eingesteckt sein (kb_rp_sd.c)
}

static bool karte_einlegen(void)
{
    FRESULT fr = f_mount(&s_fs, "", 1);
    if (fr != FR_OK) {
        // Der Treiber der Karte kann nur Karten ab 4 GB (SDHC); alte kleine Karten bis 2 GB meldet er als „nicht bereit“.
        printf("Keine Speicherkarte (FatFs-Fehler %d). Karte einstecken: microSD mit 4 bis 32 GB, FAT32.\n", (int)fr);
        kb_rp_sd_neu_anmelden(); // beim nächsten Versuch ganz von vorn (kb_rp_sd.c)
        return false;
    }
    s_eingebunden = true;
    kb_rp_platz_karte(&s_fs); // sucht eine Stelle für den Stand, weitab von der Geschichte (kb_rp_platz.h)
    size_t len = 0;
    kb_karte_fehler_t fehler = kb_karte_lies_staffel(KB_WURZEL, &s_staffel, &len);
    if (fehler != KB_KARTE_OK) {
        printf("KUNIBERT/STAFFEL.KB lässt sich nicht lesen (Fehler %d). Ist das eine Karte von abenteuer/karte.mjs?\n",
               (int)fehler);
        karte_auswerfen();
        return false;
    }
    kb_abt_fehler_t geprueft = kb_abt_oeffne(&s_karte, s_staffel, len);
    if (geprueft != KB_ABT_OK) {
        printf("STAFFEL.KB passt nicht (Fehler %d: 1 keine Karte, 2 anderes Format, 3 beschädigt). Karte neu bauen.\n",
               (int)geprueft);
        karte_auswerfen();
        return false;
    }
    // Der Ordner für den Stand (Karte Format 10). abenteuer/karte.mjs legt ihn an; fehlt er trotzdem, legt ihn das
    // Gerät an. Nimmt die Karte das nicht an, versucht es das Gerät an einer anderen Stelle, wie bei den Dateien. Klappt
    // es nirgends (Karte gesperrt), läuft der Tag, nur das Speichern meldet später den Fehler.
    char ordner[KB_KARTE_WURZEL_MAX + 32];
    if (kb_karte_stand_ordner(KB_WURZEL, ordner, sizeof(ordner))) {
        FRESULT fr = FR_DISK_ERR;
        for (unsigned i = 0; fr == FR_DISK_ERR && i < KB_KARTE_SCHREIB_VERSUCHE && kb_rp_platz_bereit(); i++) {
            DWORD sonst = kb_rp_platz_vor();
            fr = f_mkdir(ordner);
            kb_rp_platz_zurueck(sonst);
            kb_rp_platz_ergebnis(fr);
        }
    }
    s_buch = kb_karte_lies_buch(KB_WURZEL);
    fehler = kb_karte_lies_stand_buch(KB_WURZEL, &s_karte, s_buch, &s_stand);
    if (fehler != KB_KARTE_OK) {
        printf("Der Stand von Buch %u lässt sich nicht lesen (Fehler %d).\n", (unsigned)s_buch, (int)fehler);
        karte_auswerfen();
        return false;
    }
    printf("Karte gelesen: %u Folgen, %u Tonstücke, %u Klänge. Buch %u.\n", (unsigned)s_karte.n_folgen,
           (unsigned)s_karte.n_stuecke, (unsigned)s_karte.n_klaenge, (unsigned)s_buch);
    return true;
}

// --- Ein Tag (wie kb_stufe1.c) ---

static bool s_tag_alt;          /**< der laufende Tag ist ein alter Tag noch einmal: Der Stand bleibt */
static bool s_tag_gespeichert;  /**< der laufende Tag ist schon gespeichert (vor dem letzten Stück) */
static bool s_tag_speicher_ok;

/** Merkt sich den Tag im Stand und schreibt ihn auf die Karte. */
static bool speichere_tag(const kb_abt_lauf_t *l)
{
    s_tag_gespeichert = true;
    kb_abt_tag_beenden(&s_stand, l);
    kb_karte_fehler_t fehler = kb_karte_schreibe_stand_buch(KB_WURZEL, &s_karte, s_buch, &s_stand);
    if (fehler != KB_KARTE_OK) {
        printf("Der Stand ließ sich nicht sauber schreiben (Fehler %d).\n", (int)fehler);
        return false;
    }
    return true;
}

/**
 * Vor dem letzten Stück des Tages (kb_bed_vor_letztem, seit 17.12.2026): Die Geschichte ist entschieden, es kommt nur
 * noch der letzte Satz mit dem Abendlied. Zählt der Tag, wird er jetzt gespeichert: Wer beim Abendlied ausschaltet,
 * verliert ihn nicht (Prüfstand: vorher begann der ganze Tag beim nächsten Mal von vorn).
 */
static void vor_letztem(void *arg, const kb_abt_lauf_t *danach, const kb_karte_tag_t *bisher)
{
    (void)arg;
    if (s_tag_alt || s_tag_gespeichert || !kb_karte_tag_zaehlt(bisher, danach)) {
        return;
    }
    s_tag_speicher_ok = speichere_tag(danach);
    printf("Tag vor dem letzten Stück gespeichert%s.\n", s_tag_speicher_ok ? "" : " (mit Fehler)");
}

static bool spiele_tag(uint16_t folge, bool alt)
{
    kb_abt_wissen_t vorher;
    kb_karte_tag_t tag;
    kb_abt_wissen_vor(&s_stand, folge, &vorher);
    if (!kb_abt_beginne(&s_lauf, &s_karte, folge, &vorher, 1, false)) {
        printf("Tag %u lässt sich nicht beginnen: Folge %u fehlt, die Karte hat %u Folgen.\n", (unsigned)folge + 1u,
               (unsigned)folge, (unsigned)s_karte.n_folgen);
        return true;
    }
    printf("Tag %u beginnt%s: %s%s\n", (unsigned)folge + 1u, alt ? " noch einmal (Stand bleibt)" : "",
           kb_abt_folge_id(&s_karte, folge),
           kb_abt_folge_freigegeben(&s_karte, folge) ? "" : " (ENTWURF: nur für Erwachsene)");
    uint16_t ansage = kb_abt_titel(&s_karte, folge);
    if (!alt && ansage != KB_ABT_KEIN) {
        kb_bed_spiele_stuecke(&s_bed, KB_WURZEL, &ansage, 1);
    }
    s_tag_alt = alt;
    s_tag_gespeichert = false;
    s_tag_speicher_ok = true;
    kb_bed_spiele_tag(&s_bed, KB_WURZEL, &s_lauf, &tag);
    printf("Tag %u zu Ende: %u Stücke gespielt, %u fehlten, Lautstärke %u.\n", (unsigned)folge + 1u,
           (unsigned)tag.gespielt, (unsigned)tag.fehlten, (unsigned)kb_bed_stufe(&s_bed));
    if (alt) {
        return !tag.lesefehler;
    }
    if (!s_tag_gespeichert) {
        if (!kb_karte_tag_zaehlt(&tag, &s_lauf)) {
            printf("Der Tag zählt nicht (nichts zu hören, abgebrochen oder Karte nicht lesbar).\n");
            return !tag.lesefehler;
        }
        s_tag_speicher_ok = speichere_tag(&s_lauf);
    }
    if (!s_tag_speicher_ok || tag.lesefehler) {
        // Karte neu einbinden. Auch nach einem Lesefehler im letzten Stück, als der Tag schon gespeichert war. (Bricht das
        // letzte Stück anders ab, etwa weil der Ton steht, bleibt der Tag gespeichert: Die Geschichte war entschieden.)
        return false;
    }
    // Nach Tag 1 und 2: „Wenn du die Erzähltaste lange drückst, hörst du, was du noch tun kannst.“ (Karte Format 8, wie
    // kb_stufe1.c; fehlte hier bis 17.12.2026). Erst gespeichert, dann der Satz.
    kb_bed_menue_hinweis(&s_bed, KB_WURZEL, &s_lauf, &tag, alt);
    return true;
}

int main(void)
{
    kb_rp_absturz_start();
    stdio_init_all();
    sleep_ms(KB_START_PAUSE_MS);
    printf("Ritter Kunibert, Grundgerät auf dem RP2040: ohne Funk, ohne Mikrofon\n");
    kb_rp_absturz_melden();
    if (KB_ENTWUERFE) {
        printf("Diese Firmware spielt auch Entwürfe. Sie ist nur für Tests durch Erwachsene, nie für Kinder.\n");
    }
    tasten_init();
    licht_init();
    ton_init();
    kb_bed_init(&s_bed, &GERAET, (kb_bed_laut_t){ KB_LAUT_START, KB_LAUT_MIN, KB_LAUT_MAX },
                (uint32_t)KB_WARTE_S * 1000u, KB_LANG_MS, true);
    kb_bed_nachfrage_ms(&s_bed, (uint32_t)KB_NACHFRAGE_S * 1000u);
    kb_bed_kopfhoerer_max(&s_bed, KB_KOPFHOERER_MAX);
    kb_bed_vor_letztem(&s_bed, vor_letztem, NULL);
    kb_bed_dunkel_ms(&s_bed, (uint32_t)KB_DUNKEL_S * 1000u);

    bool karte_da = false;
    bool kein_neuer = false; // die Erzähltaste fand keinen neuen Tag: nach dem neuen Lesen der Karte sagen, wenn es so bleibt
    bool kein_neuer_hinweis = false; // danach den Hinweis auf das Menü (nicht nach „weiter“ im Menü, sonst ein Kreis)
    for (;;) {
        if (!karte_da) {
            karte_da = karte_einlegen();
            if (!karte_da) {
                kein_neuer = false;
                kb_bed_warte_auf_start(&s_bed, KB_LICHT_KEINE_KARTE, KB_KARTE_NEU_MS);
                continue;
            }
            kb_bed_wecken(&s_bed); // eine Karte ist da: Licht an, auch wenn es aus war
        }
        int folge = kb_karte_naechste_folge(&s_stand, &s_karte, KB_ENTWUERFE);
        if (folge == KB_KARTE_ALLE_GESPIELT) {
            printf("Buch %u: Alle Folgen dieser Karte sind gespielt.\n", (unsigned)s_buch);
        } else if (folge == KB_KARTE_NUR_ENTWURF) {
            printf("Buch %u: Die nächste Folge ist ein Entwurf. Dieses Gerät spielt nur freigegebene Folgen.\n",
                   (unsigned)s_buch);
        } else {
            printf("Bereit. Buch %u, die Erzähltaste startet Tag %d, lang: Menü.\n", (unsigned)s_buch, folge + 1);
        }
        if (kein_neuer) {
            kein_neuer = false;
            if (folge < 0) { // auch nach dem neuen Lesen kein neuer Tag (Karte Format 9, seit 17.12.2026)
                printf("Buch %u: kein neuer Tag. Der Erzähler sagt es%s.\n", (unsigned)s_buch,
                       kein_neuer_hinweis ? " und nennt das Menü" : "");
                kb_bed_kein_neuer_tag(&s_bed, KB_WURZEL, &s_karte, kein_neuer_hinweis);
            }
        }
        int gewaehlt = -1;
        kb_bed_bereit_t was = kb_bed_bereit_buecher(&s_bed, KB_WURZEL, &s_karte, &s_buch, &s_stand, KB_ENTWUERFE, 0,
                                                    &gewaehlt);
        if (was == KB_BED_RUECKBLICK) {
            uint16_t rueck[KB_ABT_MAX_RUECKBLICK];
            int zuletzt = kb_abt_zuletzt_gespielt(&s_stand, &s_karte);
            uint8_t n = zuletzt < 0 ? 0 : kb_abt_rueckblick(&s_karte, (uint16_t)zuletzt, rueck);
            kb_bed_spiele_stuecke(&s_bed, KB_WURZEL, rueck, n);
        }
        if (gewaehlt < 0) {
            kein_neuer = was == KB_BED_NEU; // Erzähltaste oder „weiter“ im Menü, aber kein neuer Tag da
            kein_neuer_hinweis = !kb_bed_weiter_aus_menue(&s_bed);
            karte_auswerfen();
            karte_da = false;
            continue;
        }
        if (!spiele_tag((uint16_t)gewaehlt, was == KB_BED_ALT)) {
            karte_auswerfen();
            karte_da = false;
        }
    }
}
