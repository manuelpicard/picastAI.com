#!/usr/bin/env bash
# Prüfstand für Prototyp 2 (RP2040): baut die echte Firmware für den Rechner, baut eine Karte ohne Ton und lässt ein
# simuliertes Kind spielen. Erklärung: firmware/rp2040/README.md, Abschnitt „Prüfstand“.
#
# Aufruf (aus dem Hauptordner des Repos):
#   bash firmware/rp2040/test/pruefstand.sh [Szenario ...]     ohne Szenario: alle
# Protokolle: $KB_PRUEFSTAND (Vorgabe /tmp/kb_pruefstand), je Szenario <Name>.log. Lesbar machen:
#   node firmware/rp2040/test/protokoll.mjs /tmp/kb_pruefstand/brav.log /tmp/kb_pruefstand/karte/inhalt.json
set -euo pipefail

cd "$(dirname "$0")/../../.."
ORDNER="${KB_PRUEFSTAND:-/tmp/kb_pruefstand}"
F=firmware
S=$F/rp2040/test/sim
M=$F/esp32-s3/main
mkdir -p "$ORDNER/obj"

# Die Firmware-Dateien unverändert; nur das Pico-SDK und FatFs sind ersetzt (test/sim). printf der Firmware geht an den
# Prüfstand, main() heißt kb_geraet_main. _FORTIFY_SOURCE aus, sonst ersetzt glibc printf durch eine eigene Fassung.
CF=(-U_FORTIFY_SOURCE -D_FORTIFY_SOURCE=0 -std=gnu11 -Wall -Wextra -Werror -g -O1
    "-fsanitize=address,undefined" "-fno-sanitize-recover=undefined" -I "$S" -I "$F/rp2040/main" -I "$M")
cc "${CF[@]}" -Dmain=kb_geraet_main -Dprintf=sim_printf -include "$S/sim_printf.h" -c "$F/rp2040/main/kb_rp_main.c" -o "$ORDNER/obj/kb_rp_main.o"
cc "${CF[@]}" -c "$F/rp2040/main/kb_rp_datei.c" -o "$ORDNER/obj/kb_rp_datei.o"
cc "${CF[@]}" -include "$F/rp2040/main/kb_rp_datei.h" -c "$M/kb_karte.c" -o "$ORDNER/obj/kb_karte.o"
for d in kb_abenteuer kb_bedienung kb_seesaw; do
  cc "${CF[@]}" -c "$M/$d.c" -o "$ORDNER/obj/$d.o"
done
cc "${CF[@]}" -c "$F/rp2040/test/pruefstand.c" -o "$ORDNER/obj/pruefstand.o"
cc "${CF[@]}" -o "$ORDNER/pruefstand" "$ORDNER"/obj/*.o

rm -rf "$ORDNER/karte"
node abenteuer/karte.mjs --nur-daten --ziel "$ORDNER/karte" > /dev/null
node "$F/rp2040/test/dauern.mjs" "$ORDNER/karte/inhalt.json" > "$ORDNER/tonlaengen.txt"
"$ORDNER/pruefstand" "$ORDNER/karte" "$ORDNER/tonlaengen.txt" "$ORDNER" "$@" | grep -v -e '^Karte gelesen' -e '^Buch ' -e '^Bereit' -e '^Ritter'
