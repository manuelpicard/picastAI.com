// Tasten-Platine Adafruit 5296 über seesaw (I2C). Nur die Bytes; gesendet wird über kb_seesaw_t. Erklärung in kb_seesaw.h.
#include "kb_seesaw.h"

enum {
    BEREICH_STATUS = 0x00,
    BEREICH_GPIO = 0x01,
    BEREICH_TIMER = 0x08,
    STATUS_HW_ID = 0x01,
    STATUS_SWRST = 0x7F,
    GPIO_DIRCLR_BULK = 0x03,
    GPIO_BULK = 0x04,
    GPIO_BULK_SET = 0x05,
    GPIO_PULLENSET = 0x0B,
    TIMER_PWM = 0x01,
};

static const uint8_t PIN_TASTE[KB_SEESAW_TASTEN] = KB_SEESAW_PIN_TASTE;
static const uint8_t PIN_LICHT[KB_SEESAW_TASTEN] = KB_SEESAW_PIN_LICHT;

static uint32_t maske_tasten(void)
{
    uint32_t m = 0;
    for (unsigned i = 0; i < KB_SEESAW_TASTEN; i++) {
        m |= 1ul << PIN_TASTE[i];
    }
    return m;
}

/** Schreibt Bereich, Register und eine 32-Bit-Maske (höchstes Byte zuerst, wie seesaw es erwartet). */
static bool schreibe_maske(const kb_seesaw_t *s, uint8_t reg, uint32_t maske)
{
    uint8_t d[6] = { BEREICH_GPIO, reg, (uint8_t)(maske >> 24), (uint8_t)(maske >> 16), (uint8_t)(maske >> 8), (uint8_t)maske };
    return s->schreibe(s->arg, d, sizeof(d));
}

kb_seesaw_fehler_t kb_seesaw_beginne(const kb_seesaw_t *s)
{
    // Zurücksetzen. Antwortet beim Zurücksetzen niemand, fehlt die Platine.
    static const uint8_t reset[3] = { BEREICH_STATUS, STATUS_SWRST, 0xFF };
    if (!s->schreibe(s->arg, reset, sizeof(reset))) {
        return KB_SEESAW_STUMM;
    }
    // Nach dem Zurücksetzen braucht der ATtiny einen Moment. Adafruit fragt bis zu zehnmal im Abstand von 10 ms.
    static const uint8_t frage_id[2] = { BEREICH_STATUS, STATUS_HW_ID };
    bool antwort = false;
    uint8_t id = 0;
    for (unsigned versuch = 0; versuch < 10 && !antwort; versuch++) {
        s->warte_ms(s->arg, 10);
        antwort = s->lies(s->arg, frage_id, &id, 1);
    }
    if (!antwort) {
        return KB_SEESAW_STUMM;
    }
    if (id < 0x84u || id > 0x89u) {
        return KB_SEESAW_FREMD;
    }
    // Tasten: Eingang, Pull-up an (Richtung „Eingang“, Pull an, Pegel 1 heißt bei seesaw: Pull nach oben).
    uint32_t m = maske_tasten();
    if (!schreibe_maske(s, GPIO_DIRCLR_BULK, m) || !schreibe_maske(s, GPIO_PULLENSET, m) || !schreibe_maske(s, GPIO_BULK_SET, m)) {
        return KB_SEESAW_STUMM;
    }
    for (uint8_t i = 0; i < KB_SEESAW_TASTEN; i++) {
        if (!kb_seesaw_licht(s, i, 0)) {
            return KB_SEESAW_STUMM;
        }
    }
    return KB_SEESAW_OK;
}

bool kb_seesaw_lies_tasten(const kb_seesaw_t *s, uint8_t *gedrueckt)
{
    static const uint8_t frage[2] = { BEREICH_GPIO, GPIO_BULK };
    uint8_t d[4] = { 0 };
    *gedrueckt = 0;
    if (!s->lies(s->arg, frage, d, sizeof(d))) {
        return false;
    }
    uint32_t pegel = ((uint32_t)d[0] << 24) | ((uint32_t)d[1] << 16) | ((uint32_t)d[2] << 8) | d[3];
    uint8_t aus = 0;
    for (unsigned i = 0; i < KB_SEESAW_TASTEN; i++) {
        if ((pegel & (1ul << PIN_TASTE[i])) == 0) {
            aus |= (uint8_t)(1u << i); // gegen Masse: gedrückt heißt 0
        }
    }
    *gedrueckt = aus;
    return true;
}

uint16_t kb_seesaw_pwm(uint8_t hell)
{
    // Quadratisch: Unser Auge sieht kleine Werte heller, als sie sind. 255 · 255 · 257 / 255 ergibt genau 65535.
    uint32_t q = (uint32_t)hell * hell; // höchstens 65025
    return (uint16_t)((q * 65535u + 32512u) / 65025u);
}

bool kb_seesaw_licht(const kb_seesaw_t *s, uint8_t licht, uint8_t hell)
{
    if (licht >= KB_SEESAW_TASTEN) {
        return false;
    }
    uint16_t wert = kb_seesaw_pwm(hell);
    if (hell != 0 && wert < 256u) {
        wert = 256u; // die Platine nutzt nur das obere Byte (analogWrite mit wert >> 8): Schwach bleibt an, nur 0 ist aus
    }
    uint8_t d[5] = { BEREICH_TIMER, TIMER_PWM, PIN_LICHT[licht], (uint8_t)(wert >> 8), (uint8_t)wert };
    return s->schreibe(s->arg, d, sizeof(d));
}
