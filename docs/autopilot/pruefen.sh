#!/usr/bin/env bash
# Alle Prüfungen aus CLAUDE.md mit kurzer Ausgabe (Wochen-Autopilot, siehe README.md).
#
# Aufruf im Repo-Ordner:  bash docs/autopilot/pruefen.sh [--schnell | --folgen]
#   --schnell       nur npm test, die Folgen und npm run lint (zum Zwischenprüfen)
#   --folgen        nur die Prüfungen für Abenteuer-Folgen: für PRs, die nur abenteuer/folgen/,
#                   abenteuer/staffel-1.json und Doku ändern (spätere Staffeln: folgen-<n>/,
#                   staffel-<n>.json, geruest-<n>/). Alles andere prüft bei ihnen die CI.
#   AP_PR=<Nummer>  setzt vorher und nachher das Lebenszeichen in der Status-Zeile des PRs
#
# Je Prüfung eine Zeile „OK“ oder „FEHLER“; bei FEHLER die letzten 40 Zeilen.
# Die vollen Protokolle liegen in $AP_PROTOKOLLE (Standard: /tmp/ap-pruefen).
# Rückgabe: 0 alles grün, 1 mindestens eine Prüfung rot.
set -uo pipefail

wurzel="$(git rev-parse --show-toplevel 2>/dev/null)" || { echo "Kein Git-Repo." >&2; exit 2; }
cd "$wurzel" || exit 2
protokolle="${AP_PROTOKOLLE:-/tmp/ap-pruefen}"
mkdir -p "$protokolle"
fehler=0

lebenszeichen() {
  if [ -n "${AP_PR:-}" ]; then
    python3 docs/autopilot/ap.py status "$AP_PR" in-arbeit >/dev/null 2>&1 \
      || echo "Hinweis: Lebenszeichen für #$AP_PR nicht gesetzt."
  fi
}

pruefe() {
  local name="$1"
  shift
  local datei="$protokolle/$name.log"
  local start=$SECONDS
  if "$@" >"$datei" 2>&1; then
    printf 'OK      %-16s %4ss\n' "$name" "$((SECONDS - start))"
  else
    printf 'FEHLER  %-16s %4ss  (Protokoll: %s)\n' "$name" "$((SECONDS - start))" "$datei"
    tail -n 40 "$datei" | sed 's/^/    /'
    fehler=$((fehler + 1))
  fi
}

# In einer Unter-Shell, damit das cd die anderen Prüfungen nicht verschiebt.
firmware_logik() (
  cd firmware/esp32-s3 \
    && cc -std=c11 -Wall -Wextra -Werror -pedantic -fsanitize=address,undefined -I main \
      -o /tmp/kb_logic test/test_logic.c main/kb_state.c main/kb_wav.c main/kb_url.c main/kb_settings_rules.c \
    && /tmp/kb_logic \
    && node ../../abenteuer/karte.mjs --mit-entwuerfen --nur-daten --ziel /tmp/kb_karte >/dev/null \
    && cc -std=c11 -Wall -Wextra -Werror -pedantic -fsanitize=address,undefined -I main \
      -o /tmp/kb_abt test/test_abenteuer.c main/kb_abenteuer.c \
    && /tmp/kb_abt /tmp/kb_karte/KUNIBERT/STAFFEL.KB \
    && node ../../abenteuer/karte.mjs --mit-entwuerfen --nur-daten --ziel /tmp/kb_karte2 >/dev/null \
    && cc -std=c11 -Wall -Wextra -Werror -pedantic -fsanitize=address,undefined -DKB_KARTE_UMBENENNEN=kb_test_umbenennen -I main \
      -o /tmp/kb_kartentest test/test_karte.c main/kb_karte.c main/kb_abenteuer.c \
    && /tmp/kb_kartentest /tmp/kb_karte2 \
    && node ../../abenteuer/karte.mjs --mit-entwuerfen --nur-daten --ziel /tmp/kb_karte3 >/dev/null \
    && node test/takt-karte.mjs /tmp/kb_takt \
    && cc -std=c11 -Wall -Wextra -Werror -pedantic -fsanitize=address,undefined -I main \
      -o /tmp/kb_bed test/test_bedienung.c main/kb_bedienung.c main/kb_seesaw.c main/kb_karte.c main/kb_abenteuer.c \
    && /tmp/kb_bed /tmp/kb_karte3 /tmp/kb_takt
)

pi_installer() {
  local ca=()
  if [ -n "${PIP_CERT:-}" ] && [ -f "$PIP_CERT" ]; then
    ca=(-e PIP_CERT=/ca.crt -v "$PIP_CERT:/ca.crt:ro")
  fi
  docker run --rm -e KUNIBERT_INSTALLER_TEST=1 "${ca[@]}" -v "$PWD:/src:ro" debian:trixie \
    bash /src/pi-client/install_raspberry_pi.test.sh
}

modus="${1:-}"
lebenszeichen
# Jede Folge: kein Kreis, jeder Weg endet, Regeln des Kanons, Wörter je Weg (abenteuer/README.md).
pruefe folgen node abenteuer/pruefen.mjs
if [ "$modus" = "--folgen" ]; then
  pruefe folgen-tests node --test abenteuer/folge.test.mjs abenteuer/vorlesen.test.mjs abenteuer/spielen.test.mjs abenteuer/geruest.test.mjs
  [ "$fehler" -eq 0 ] && sed -n 's/^OK /    /p' "$protokolle/folgen.log"
else
  pruefe npm-test npm test
  pruefe lint npm run lint
fi
if [ "$modus" != "--schnell" ] && [ "$modus" != "--folgen" ]; then
  pruefe build npm run build
  pruefe e2e npm run test:e2e
  pruefe pi-client python3 -m unittest discover -s pi-client -p "test_*.py"
  pruefe autopilot python3 -m unittest discover -s docs/autopilot -p "test_*.py"
  pruefe setup-server bash deploy/setup-server.test.sh
  # Fehlerzeilen von Caddy (Punkt N1123-0037-c). Nur mit Caddy (Debian/Ubuntu: Paket caddy).
  if command -v caddy >/dev/null 2>&1; then
    pruefe caddy bash deploy/caddy.test.sh
  else
    echo "OFFEN   caddy            (Caddy nicht installiert; die CI prüft es, Job caddy)"
  fi
  if command -v shellcheck >/dev/null 2>&1; then
    pruefe shellcheck shellcheck -S warning deploy/*.sh pi-client/*.sh docs/autopilot/*.sh firmware/rp2040/test/*.sh \
      firmware/rp2040/test/emulator/*.sh firmware/esp32-s3/test/fuzz/*.sh
  else
    echo "OFFEN   shellcheck       (nicht installiert; die CI prüft es)"
  fi
  # Pi-Installer als root in einem Wegwerf-Container (ändert sonst das System). Nur mit laufendem
  # Docker. Hinter einem Proxy mit eigener Zertifizierungsstelle: PIP_CERT=<Datei> setzen.
  if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
    pruefe pi-installer pi_installer
  else
    echo "OFFEN   pi-installer     (kein laufendes Docker; die CI prüft es, Job pi-installer)"
  fi
  if command -v cc >/dev/null 2>&1; then
    pruefe firmware-logik firmware_logik
    # Prüfstand von Prototyp 2: echte RP2040-Firmware, simuliertes Kind (firmware/rp2040/README.md), 1 bis 3 Minuten.
    pruefe pruefstand bash firmware/rp2040/test/pruefstand.sh
  else
    echo "OFFEN   firmware-logik   (kein C-Compiler; die CI prüft die Firmware)"
    echo "OFFEN   pruefstand       (kein C-Compiler; die CI prüft ihn, Job pruefstand-rp2040)"
  fi
  # Die fertig gebaute RP2040-Firmware im Emulator, mit nachgebildeter Speicherkarte (firmware/rp2040/README.md,
  # Abschnitt „Emulator“), rund 5 Minuten. Nur, wo ARM-Compiler, Pico-SDK, FatFs, dosfstools und mtools da sind.
  if bash firmware/rp2040/test/emulator/emulator.sh --kann >/dev/null 2>&1; then
    pruefe emulator bash firmware/rp2040/test/emulator/emulator.sh
  else
    echo "OFFEN   emulator         (Werkzeuge fehlen: emulator.sh --kann zeigt, welche; die CI prüft es, Job build-rp2040)"
  fi
  # Speichern des Spielstands auf fast kaputten Karten, mit dem echten FatFs (firmware/rp2040/README.md), rund 30 s.
  if bash firmware/rp2040/test/speichern.sh --kann >/dev/null 2>&1; then
    pruefe speichern bash firmware/rp2040/test/speichern.sh
  else
    echo "OFFEN   speichern        (FatFs fehlt: speichern.sh --kann zeigt es; die CI prüft es, Job build-rp2040)"
  fi
  # Fuzzing der Abenteuer-Logik (firmware/esp32-s3/README.md, Abschnitt „Fuzzing“), hier kurz: 20 s je Ziel.
  if bash firmware/esp32-s3/test/fuzz/fuzz.sh --kann >/dev/null 2>&1; then
    pruefe fuzz bash firmware/esp32-s3/test/fuzz/fuzz.sh 20
  else
    echo "OFFEN   fuzz             (clang mit libFuzzer fehlt; die CI prüft es, Workflow Fuzzing)"
  fi
  lebenszeichen
fi
if [ "$modus" = "--folgen" ]; then
  lebenszeichen
fi
if [ "$fehler" -eq 0 ]; then
  echo "Alle Prüfungen grün."
  exit 0
fi
echo "$fehler Prüfung(en) rot. Volle Protokolle in $protokolle."
exit 1
