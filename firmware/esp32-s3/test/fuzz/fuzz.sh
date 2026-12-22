#!/usr/bin/env bash
# Fuzzing der Firmware-Logik am Rechner: Der Fuzzer (libFuzzer aus clang) verändert eine Karte und die Tastendrücke
# so lange, bis er neue Wege im Programm findet, und der Speicherwächter prüft jeden Zugriff. Zwei Ziele:
#   fuzz_abenteuer   eine beliebig beschädigte STAFFEL.KB und beliebige Tastendrücke (kb_abenteuer.c)
#   fuzz_stand       ein beliebiger Stand-Text und ein beliebiger Kopf einer Tondatei (kb_abenteuer.c, kb_karte.c)
# Erklärung: firmware/esp32-s3/README.md, Abschnitt „Fuzzing“.
#
# Aufruf (aus dem Hauptordner des Repos):
#   bash firmware/esp32-s3/test/fuzz/fuzz.sh [Sekunden je Ziel]     Vorgabe: 60
# Braucht clang (mit libFuzzer) und node. Arbeitsordner: $KB_FUZZ (Vorgabe /tmp/kb_fuzz); dort wächst der Korpus,
# und ein Fund liegt als crash-… daneben. Ende mit 0, wenn nichts gefunden wurde.
set -euo pipefail

cd "$(dirname "$0")/../../../.."
ORDNER="${KB_FUZZ:-/tmp/kb_fuzz}"
SEKUNDEN="${1:-60}"
M=firmware/esp32-s3/main
Z=firmware/esp32-s3/test/fuzz

command -v clang > /dev/null 2>&1 || { echo "clang fehlt (Paket clang)." >&2; exit 2; }
mkdir -p "$ORDNER"

CF=(-std=c11 -g -O1 -Wall -Wextra -Werror "-fsanitize=fuzzer,address,undefined" "-fno-sanitize-recover=undefined" -I "$M")
clang "${CF[@]}" -o "$ORDNER/fuzz_abenteuer" "$Z/fuzz_abenteuer.c" "$M/kb_abenteuer.c"
clang "${CF[@]}" -o "$ORDNER/fuzz_stand" "$Z/fuzz_stand.c" "$M/kb_abenteuer.c" "$M/kb_karte.c"

node abenteuer/karte.mjs --mit-entwuerfen --nur-daten --ziel "$ORDNER/karte" > /dev/null
node firmware/esp32-s3/test/takt-karte.mjs "$ORDNER/takt"
node "$Z/saat.mjs" "$ORDNER"

# -timeout: Ein einzelner Lauf, der länger als 10 s braucht, ist ein Fund (ein Tag ohne Ende).
cd "$ORDNER"
./fuzz_abenteuer -max_total_time="$SEKUNDEN" -max_len=70000 -timeout=10 -print_final_stats=1 korpus-abenteuer 2> abenteuer.log \
  || { tail -n 30 abenteuer.log; echo "fuzz_abenteuer hat etwas gefunden (Eingabe: $ORDNER/crash-… oder timeout-…)." >&2; exit 1; }
grep -E "^(stat::number_of_executed_units|stat::new_units_added)" abenteuer.log | sed 's/^/fuzz_abenteuer  /'
KB_FUZZ_KARTE="$ORDNER/karte/KUNIBERT/STAFFEL.KB" ./fuzz_stand -max_total_time="$SEKUNDEN" -max_len=8192 -timeout=10 -print_final_stats=1 korpus-stand 2> stand.log \
  || { tail -n 30 stand.log; echo "fuzz_stand hat etwas gefunden (Eingabe: $ORDNER/crash-… oder timeout-…)." >&2; exit 1; }
grep -E "^(stat::number_of_executed_units|stat::new_units_added)" stand.log | sed 's/^/fuzz_stand      /'
echo "Fuzzing: nichts gefunden (je Ziel $SEKUNDEN s)."
