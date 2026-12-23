#!/usr/bin/env bash
# Zufallsprüfung des Speicherns (test_speichern.c): Das echte FatFs und die echten Dateien der Firmware schreiben den
# Spielstand auf Tausende fast kaputte Karten im Arbeitsspeicher. Kein gespielter Tag darf verloren gehen.
# Erklärung: firmware/rp2040/README.md, Abschnitt „Speichern auf fast kaputten Karten“.
#
# Aufruf (aus dem Hauptordner des Repos):
#   bash firmware/rp2040/test/speichern.sh [wie viele Karten] [erste Nummer]     ohne Angabe: 4000 ab Nummer 1 (rund 30 s)
#   bash firmware/rp2040/test/speichern.sh --kann                                sagt nur, ob hier alles Nötige da ist
#
# Braucht: cc, node und die FatFs-Bibliothek (KB_FATFS_PATH, Vorgabe /tmp/fatfs) in der Fassung aus firmware/rp2040/README.md.
set -euo pipefail

cd "$(dirname "$0")/../../.."
FATFS="${KB_FATFS_PATH:-/tmp/fatfs}"
FF="$FATFS/src/ff15/source"

luecken=""
for w in cc node; do
  command -v "$w" > /dev/null 2>&1 || luecken+="Programm $w"$'\n'
done
[ -f "$FF/ff.c" ] || luecken+="FatFs-Bibliothek in $FATFS (KB_FATFS_PATH)"$'\n'
if [ "${1:-}" = "--kann" ]; then
  printf '%s' "$luecken"
  [ -z "$luecken" ]
  exit
fi
if [ -n "$luecken" ]; then
  printf 'Die Zufallsprüfung des Speicherns kann hier nicht laufen. Es fehlt:\n%s' "$luecken" >&2
  exit 2
fi

ORDNER="$(mktemp -d)"
trap 'rm -rf "$ORDNER"' EXIT
M=firmware/esp32-s3/main
R=firmware/rp2040/main

node abenteuer/karte.mjs --mit-entwuerfen --nur-daten --ziel "$ORDNER/karte" > "$ORDNER/karte.log" \
  || { cat "$ORDNER/karte.log"; exit 1; }

CF=(-std=gnu11 -g -O1 "-fsanitize=address,undefined" "-fno-sanitize-recover=undefined" -I "$FATFS/src/include" -I "$FF" -I "$M" -I "$R")
for d in ff ffunicode ffsystem; do
  cc "${CF[@]}" -w -c "$FF/$d.c" -o "$ORDNER/$d.o"
done
cc "${CF[@]}" -Wall -Wextra -Werror -include "$R/kb_rp_datei.h" -c "$M/kb_karte.c" -o "$ORDNER/kb_karte.o"
cc "${CF[@]}" -Wall -Wextra -Werror -o "$ORDNER/speichern" firmware/rp2040/test/test_speichern.c "$M/kb_abenteuer.c" \
  "$R/kb_rp_platz.c" "$R/kb_rp_datei.c" "$ORDNER"/*.o
"$ORDNER/speichern" "$ORDNER/karte/KUNIBERT/STAFFEL.KB" "$@"
