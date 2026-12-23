#!/usr/bin/env bash
# Prüfstand für Prototyp 2 (RP2040): baut die echte Firmware für den Rechner, baut eine Karte ohne Ton und lässt ein
# simuliertes Kind spielen. Erklärung: firmware/rp2040/README.md, Abschnitt „Prüfstand“.
#
# Aufruf (aus dem Hauptordner des Repos):
#   bash firmware/rp2040/test/pruefstand.sh [Szenario ...]     ohne Szenario: alle, fünf Gruppen nebeneinander
#                                                              (1 bis 3 Minuten mit vier Kernen)
# Protokolle: $KB_PRUEFSTAND (Vorgabe /tmp/kb_pruefstand), je Szenario <Name>.log. Lesbar machen:
#   node firmware/rp2040/test/protokoll.mjs /tmp/kb_pruefstand/brav.log /tmp/kb_pruefstand/karte/inhalt.json
# (für winter.log die andere Karte: karte-2/inhalt.json)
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
for d in kb_rp_datei kb_rp_platz; do
  cc "${CF[@]}" -c "$F/rp2040/main/$d.c" -o "$ORDNER/obj/$d.o"
done
# Das Hochrechnen des Tons läuft für jeden Wert jedes Satzes. Ohne Speicherwächter ist der Prüfstand dreimal so schnell;
# mit Speicherwächter prüft es test_hoch (unten).
cc -std=gnu11 -Wall -Wextra -Werror -O2 -I "$F/rp2040/main" -c "$F/rp2040/main/kb_rp_hoch.c" -o "$ORDNER/obj/kb_rp_hoch.o"
cc "${CF[@]}" -include "$F/rp2040/main/kb_rp_datei.h" -c "$M/kb_karte.c" -o "$ORDNER/obj/kb_karte.o"
for d in kb_abenteuer kb_bedienung kb_seesaw; do
  cc "${CF[@]}" -c "$M/$d.c" -o "$ORDNER/obj/$d.o"
done
cc "${CF[@]}" -c "$F/rp2040/test/pruefstand.c" -o "$ORDNER/obj/pruefstand.o"
cc "${CF[@]}" -o "$ORDNER/pruefstand" "$ORDNER"/obj/*.o

# Der Ton von 24 auf 48 kHz für sich (main/kb_rp_hoch.c).
cc "${CF[@]}" -o "$ORDNER/test_hoch" "$F/rp2040/test/test_hoch.c" "$F/rp2040/main/kb_rp_hoch.c" -lm
"$ORDNER/test_hoch"
# Wohin das Gerät auf der Karte schreibt, für sich (main/kb_rp_platz.c).
cc "${CF[@]}" -o "$ORDNER/test_platz" "$F/rp2040/test/test_platz.c" "$F/rp2040/main/kb_rp_platz.c"
"$ORDNER/test_platz"

# Zwei Karten: die der ersten Staffel für fast alles, und eine mit zwei Staffeln für das Szenario "winter".
baue_karte() { # Ordner, dann Schalter für abenteuer/karte.mjs
  rm -rf "${ORDNER:?}/$1"
  node abenteuer/karte.mjs --nur-daten --ziel "$ORDNER/$1" "${@:2}" > /dev/null
  node "$F/rp2040/test/dauern.mjs" "$ORDNER/$1/inhalt.json" > "$ORDNER/$1.txt"
}
baue_karte karte
if [ "$#" -eq 0 ] || [[ " $* " == *" winter "* ]]; then baue_karte karte-2 --bis-staffel 2; fi
spiele() { # Szenarien. "winter" steht für sich, wegen der anderen Karte.
  local k=karte
  if [ "$1" = winter ]; then k=karte-2; fi
  "$ORDNER/pruefstand" "$ORDNER/$k" "$ORDNER/$k.txt" "$ORDNER" "$@" | grep -v -e '^Karte gelesen' -e '^Buch ' -e '^Bereit' -e '^Ritter'
}
if [ "$#" -gt 0 ]; then
  schlecht=0
  andere=()
  for s in "$@"; do
    if [ "$s" = winter ]; then spiele winter || schlecht=1; else andere+=("$s"); fi
  done
  if [ "${#andere[@]}" -gt 0 ]; then spiele "${andere[@]}" || schlecht=1; fi
  exit "$schlecht"
fi

# Alle Szenarien: fünf Gruppen, die ersten vier brauchen etwa gleich lange. Jedes Szenario hat seine eigene Karte und
# sein eigenes Protokoll, keins braucht ein anderes.
GRUPPEN=(
  "brav mutig vorsichtig neugierig ungeduldig gruebler still klein"
  "strom abendlied geschwister hand hand-oft entdecker festhalten ende vergessen uhr"
  "zufall"
  "zufall-2"
  "winter"
)
# Steht ein Szenario im Prüfstand, aber in keiner Gruppe (oder umgekehrt), liefe es hier still nicht mit.
alle="$(grep -o 'WENN("[^"]*")' "$F/rp2040/test/pruefstand.c" | cut -d '"' -f 2 | sort)"
if [ "$alle" != "$(printf '%s\n' "${GRUPPEN[@]}" | tr ' ' '\n' | sort)" ]; then
  echo "Die Gruppen in pruefstand.sh passen nicht zu den Szenarien in pruefstand.c." >&2
  exit 2
fi
laeufe=()
for i in "${!GRUPPEN[@]}"; do
  read -r -a namen <<< "${GRUPPEN[$i]}"
  spiele "${namen[@]}" > "$ORDNER/gruppe-$((i + 1)).txt" 2>&1 &
  laeufe+=("$!")
done
schlecht=0
for i in "${!GRUPPEN[@]}"; do
  wait "${laeufe[$i]}" || schlecht=1
  cat "$ORDNER/gruppe-$((i + 1)).txt"
done
if [ "$schlecht" = 0 ]; then echo "Alle Szenarien: BESTANDEN"; else echo "Alle Szenarien: NICHT BESTANDEN"; fi
exit "$schlecht"
