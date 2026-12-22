#pragma once

// Ersatz für das Pico-SDK auf dem Rechner (Prüfstand, firmware/rp2040/test/pruefstand.c). Nur das, was
// main/kb_rp_main.c benutzt. Die Zeit, die Tasten, das Licht und der Ton sind simuliert: Die Uhr läuft nur, wenn die
// Firmware schläft oder auf den Verstärker wartet (sleep_ms, __wfi), und dann meldet sich die DMA wie am Gerät.

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <sys/types.h> // uint

typedef uint64_t absolute_time_t;

absolute_time_t get_absolute_time(void);
uint32_t to_ms_since_boot(absolute_time_t t);
absolute_time_t make_timeout_time_ms(uint32_t ms);
bool time_reached(absolute_time_t t);
void sleep_ms(uint32_t ms);
bool stdio_init_all(void);

// --- GPIO ---
enum { GPIO_IN = 0, GPIO_OUT = 1 };
typedef enum { GPIO_FUNC_SIO = 5, GPIO_FUNC_PWM = 4 } gpio_function_t;
void gpio_init(uint gpio);
void gpio_set_dir(uint gpio, bool out);
void gpio_pull_up(uint gpio);
bool gpio_get(uint gpio);
void gpio_put(uint gpio, bool value);
void gpio_set_function(uint gpio, gpio_function_t fn);

// --- PWM ---
#define NUM_PWM_SLICES 8u
typedef struct {
    uint32_t csr, div, top;
} pwm_config;
uint pwm_gpio_to_slice_num(uint gpio);
pwm_config pwm_get_default_config(void);
void pwm_init(uint slice_num, pwm_config *c, bool start);
void pwm_set_gpio_level(uint gpio, uint16_t level);

// --- PIO ---
typedef struct {
    volatile uint32_t txf[4];
} pio_hw_t;
typedef pio_hw_t *PIO;
extern pio_hw_t sim_pio0;
extern uint32_t sim_ton_rate; /**< so viele Wörter je Sekunde gibt die Zustandsmaschine aus (kb_i2s_init) */
#define pio0 (&sim_pio0)
typedef struct {
    const uint16_t *instructions;
    uint8_t length;
    int8_t origin;
} pio_program_t;
int pio_add_program(PIO pio, const pio_program_t *program);
int pio_claim_unused_sm(PIO pio, bool required);
uint pio_get_dreq(PIO pio, uint sm, bool is_tx);
void pio_sm_set_enabled(PIO pio, uint sm, bool enabled);

// --- DMA und Interrupts ---
enum dma_channel_transfer_size { DMA_SIZE_8 = 0, DMA_SIZE_16 = 1, DMA_SIZE_32 = 2 };
typedef struct {
    uint32_t ctrl;
    uint kette;     /**< dieser Kanal startet, wenn der eigene fertig ist (er selbst: keiner) */
    uint ring_bits; /**< die Adresse, von der gelesen wird, läuft in 2 hoch ring_bits Byte im Kreis (0: gar nicht) */
} dma_channel_config;
int dma_claim_unused_channel(bool required);
dma_channel_config dma_channel_get_default_config(uint channel);
void channel_config_set_transfer_data_size(dma_channel_config *c, enum dma_channel_transfer_size size);
void channel_config_set_read_increment(dma_channel_config *c, bool incr);
void channel_config_set_write_increment(dma_channel_config *c, bool incr);
void channel_config_set_dreq(dma_channel_config *c, uint dreq);
void channel_config_set_ring(dma_channel_config *c, bool write, uint size_bits);
void channel_config_set_chain_to(dma_channel_config *c, uint chain_to);
void dma_channel_configure(uint channel, const dma_channel_config *config, volatile void *write_addr,
                           const volatile void *read_addr, uint transfer_count, bool trigger);
void dma_channel_start(uint channel);
void dma_channel_set_irq1_enabled(uint channel, bool enabled);
bool dma_channel_get_irq1_status(uint channel);
void dma_channel_acknowledge_irq1(uint channel);

#define DMA_IRQ_1 12u
#define PICO_SHARED_IRQ_HANDLER_DEFAULT_ORDER_PRIORITY 0x80
typedef void (*irq_handler_t)(void);
void irq_add_shared_handler(uint num, irq_handler_t handler, uint8_t order_priority);
void irq_set_enabled(uint num, bool enabled);
void __wfi(void);
