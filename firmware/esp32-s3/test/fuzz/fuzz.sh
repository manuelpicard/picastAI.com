#!/usr/bin/env bash
# Fuzzing der Firmware-Logik am Rechner: Der Fuzzer (libFuzzer aus clang) verändert eine Karte und die Tastendrücke
# so lange, bis er neue Wege im Programm findet, und der Speicherwächter prüft jeden Zugriff. Zwei Ziele:
#   fuzz_abenteuer   eine beliebig beschädigte STAFFEL.KB und beliebige Tastendrücke (kb_abenteuer.c)
#   fuzz_stand       ein beliebiger Stand-Text und ein beliebiger Kopf einer Tondatei (kb_abenteuer.c, kb_karte.c)
# Erklärung: firmware/esp32-s3/README.md, Abschnitt „Fuzzing“.
#
# Aufruf (aus dem Hauptordner des Repos):
#   bash firmware/esp32-s3/test/fuzz/fuzz.sh [Sekunden je Ziel]     Vorgabe: 60
#   bash firmware/esp32-s3/test/fuzz/fuzz.sh --kann                 sagt nur, ob clang mit libFuzzer da ist (Ende 0)
# Braucht clang mit libFuzzer (Debian/Ubuntu: Pakete clang und libclang-rt-dev) und node.
# Arbeitsordner: $KB_FUZZ (Vorgabe /tmp/kb_fuzz); dort wächst der Korpus, und ein Fund liegt als crash-… oder
# timeout-… daneben. Ende mit 0, wenn nichts gefunden wurde, mit 1 bei einem Fund, mit 2, wenn etwas fehlt.
set -euo pipefail

cd "$(dirname "$0")/../../../.."
ORDNER="${KB_FUZZ:-/tmp/kb_fuzz}"
SEKUNDEN="${1:-60}"
M=firmware/esp32-s3/main
Z=firmware/esp32-s3/test/fuzz

# Geht hier Fuzzing? clang allein reicht nicht: Die Laufzeit-Bibliothek (libclang-rt) ist ein eigenes Paket.
kann() {
  command -v clang > /dev/null 2>&1 || { echo "clang fehlt (Paket clang)."; return 1; }
  command -v node > /dev/null 2>&1 || { echo "node fehlt."; return 1; }
  local probe
  probe="$(mktemp -d)"
  printf 'int LLVMFuzzerTestOneInput(const unsigned char *d, unsigned long n) { (void)d; (void)n; return 0; }\n' > "$probe/p.c"
  if clang "-fsanitize=fuzzer,address,undefined" -o "$probe/p" "$probe/p.c" > /dev/null 2>&1; then
    rm -rf "$probe"
    return 0
  fi
  rm -rf "$probe"
  echo "clang ist da, aber libFuzzer fehlt (Paket libclang-rt-dev)."
  return 1
}
if [ "${1:-}" = "--kann" ]; then
  kann && echo "Fuzzing geht hier."
  exit $?
fi
kann >&2 || exit 2
case "$SEKUNDEN" in
  '' | *[!0-9]*) echo "Aufruf: fuzz.sh [Sekunden je Ziel] oder fuzz.sh --kann" >&2; exit 2 ;;
esac
mkdir -p "$ORDNER"
rm -f "$ORDNER"/crash-* "$ORDNER"/timeout-* "$ORDNER"/oom-* "$ORDNER"/leak-*

CF=(-std=c11 -g -O1 -Wall -Wextra -Werror "-fsanitize=fuzzer,address,undefined" "-fno-sanitize-recover=undefined" -I "$M")
clang "${CF[@]}" -o "$ORDNER/fuzz_abenteuer" "$Z/fuzz_abenteuer.c" "$M/kb_abenteuer.c"
clang "${CF[@]}" -o "$ORDNER/fuzz_stand" "$Z/fuzz_stand.c" "$M/kb_abenteuer.c" "$M/kb_karte.c"

node abenteuer/karte.mjs --mit-entwuerfen --nur-daten --ziel "$ORDNER/karte" > /dev/null
node abenteuer/karte.mjs --mit-entwuerfen --bis-staffel 2 --nur-daten --ziel "$ORDNER/karte-2" > /dev/null
node firmware/esp32-s3/test/takt-karte.mjs "$ORDNER/takt"
node "$Z/saat.mjs" "$ORDNER"

# -timeout: Ein einzelner Lauf, der länger als 10 s braucht, ist ein Fund (ein Tag ohne Ende).
cd "$ORDNER"
./fuzz_abenteuer -max_total_time="$SEKUNDEN" -max_len=70000 -timeout=10 -print_final_stats=1 korpus-abenteuer 2> abenteuer.log \
  || { tail -n 30 abenteuer.log; echo "fuzz_abenteuer hat etwas gefunden (Eingabe: $ORDNER/crash-… oder timeout-…)." >&2; exit 1; }
grep -E "^(stat::number_of_executed_units|stat::new_units_added)" abenteuer.log | sed 's/^/fuzz_abenteuer  /'
KB_FUZZ_KARTE="$ORDNER/karte-2/KUNIBERT/STAFFEL.KB" ./fuzz_stand -max_total_time="$SEKUNDEN" -max_len=8192 -timeout=10 -print_final_stats=1 korpus-stand 2> stand.log \
  || { tail -n 30 stand.log; echo "fuzz_stand hat etwas gefunden (Eingabe: $ORDNER/crash-… oder timeout-…)." >&2; exit 1; }
grep -E "^(stat::number_of_executed_units|stat::new_units_added)" stand.log | sed 's/^/fuzz_stand      /'
echo "Fuzzing: nichts gefunden (je Ziel $SEKUNDEN s)."
