#pragma once
// Absturz: still werden und neu starten (seit 22.12.2026).
//
// Geht im Programm etwas grundlegend schief (ein Zugriff ins Leere, panic() des Pico-SDK, eine verletzte Annahme in der
// Bibliothek der Speicherkarte), bliebe der Prozessor sonst einfach stehen. Der Tonausgang läuft dann aber weiter: Die
// beiden DMA-Kanäle stoßen sich gegenseitig an (kb_rp_main.c) und spielten die letzten 5 ms Ton immer wieder, ein lautes
// Brummen, bis jemand ausschaltet.
//
// Darum: Verstärker aus, Takt aus, Neustart. Nach rund zwei Sekunden leuchtet die Erzähltaste wieder. Ein Tag, der gerade
// lief, beginnt von vorn; gespeicherte Tage bleiben. Hängt ein Debugger am Gerät, hält es an der Stelle an wie gewohnt.
// Test: Szenario absturz im Emulator (test/emulator).

/** Ganz am Anfang von main: Ab jetzt endet ein Absturz im Neustart. */
void kb_rp_absturz_start(void);

/** Wenn das Protokoll läuft: Kam das Gerät gerade aus einem Absturz, steht es dort, mit der Stelle im Programm. */
void kb_rp_absturz_melden(void);
