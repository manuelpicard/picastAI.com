// Absturz: still werden und neu starten (siehe kb_rp_absturz.h).
#include "kb_rp_absturz.h"

#include <stdint.h>
#include <stdio.h>

#include "hardware/gpio.h"
#include "hardware/pio.h"
#include "hardware/structs/scb.h"
#include "hardware/watchdog.h"
#include "pico/platform.h"

#include "kb_rp_config.h"

#define MARKE     0x4b424142u /**< „KBAB“: Der Neustart kam von hier (nicht vom Einschalten, nicht vom Aufspielen) */
#define HARDFAULT 3           /**< Nummer des schweren Fehlers in der Sprungtabelle des Prozessors */

/**
 * rahmen: Das hat der Prozessor bei dem Fehler auf den Stapel gelegt (r0 bis r3, r12, LR, PC, xPSR).
 * Zuerst Ruhe, dann alles andere. Hier wird nichts ausgegeben: Die Ausgabe kann selbst der Grund des Absturzes sein.
 */
static void __attribute__((noreturn, used)) absturz(const uint32_t *rahmen)
{
    if (KB_PIN_VERSTAERKER_AN >= 0) {
        gpio_put(KB_PIN_VERSTAERKER_AN, 0);
    }
    pio_set_sm_mask_enabled(pio0, 0xf, false); // ohne Takt schweigt auch ein Verstärker, der keinen Schalter hat
    watchdog_hw->scratch[0] = MARKE;           // diese Speicherstellen überstehen den Neustart
    watchdog_hw->scratch[1] = rahmen[6];
    watchdog_hw->scratch[2] = rahmen[5];
    watchdog_reboot(0, 0, 0);
    for (;;) {
        tight_loop_contents();
    }
}

/** Hierhin springt der Prozessor bei einem schweren Fehler: Er gibt absturz den Zeiger auf den Stapel weiter. */
static void __attribute__((naked)) springe(void)
{
    __asm volatile("mrs r0, msp\n"
                   "ldr r1, 1f\n"
                   "bx r1\n"
                   ".align 2\n"
                   "1: .word absturz\n");
}

void kb_rp_absturz_start(void)
{
    // Von Hand in die Sprungtabelle (sie liegt im Arbeitsspeicher): Dort steht schon ein Sprung aus der Bibliothek der
    // Speicherkarte (crash.c). Er wartet auf einen Debugger, und ohne einen bleibt der Prozessor dort für immer stehen.
    // exception_set_exclusive_handler des SDK weigert sich, einen fremden Sprung zu ersetzen.
    ((volatile uint32_t *)scb_hw->vtor)[HARDFAULT] = (uint32_t)springe;
}

void kb_rp_absturz_melden(void)
{
    if (watchdog_hw->scratch[0] != MARKE) {
        return;
    }
    watchdog_hw->scratch[0] = 0;
    printf("Das Gerät ist abgestürzt und hat neu gestartet (Stelle 0x%08lx, davor 0x%08lx).\n",
           (unsigned long)watchdog_hw->scratch[1], (unsigned long)watchdog_hw->scratch[2]);
}
