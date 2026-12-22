#pragma once
// Prüfstand: Ersatz für die Datei, die pioasm aus main/kb_rp_i2s.pio erzeugt. Die Zustandsmaschine selbst läuft nicht;
// den Takt des Tons gibt die simulierte DMA (sim_pico.h).
#include "sim_pico.h"

static const pio_program_t kb_i2s_program = { 0 };

static inline void kb_i2s_init(PIO pio, uint sm, uint offset, uint pin_daten, uint pin_bclk, uint rate)
{
    (void)pio, (void)sm, (void)offset, (void)pin_daten, (void)pin_bclk;
    sim_ton_rate = rate;
}
