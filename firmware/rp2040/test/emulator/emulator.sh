#!/usr/bin/env bash
# Prototyp 2 im Emulator: Die fertige Firmware für den RP2040 läuft auf einem nachgebildeten Chip (rp2040js), mit einer
# nachgebildeten Speicherkarte (FAT32-Abbild, SD-Karte am SPI-Bus), und ein Skript drückt die Tasten. Anders als der
# Prüfstand (../pruefstand.sh) läuft hier auch alles unterhalb der Geräte-Logik echt: Pico-SDK, FatFs, der Treiber der
# Speicherkarte, die Tonausgabe an den Pins. Erklärung: firmware/rp2040/README.md, Abschnitt „Emulator“.
#
# Aufruf (aus dem Hauptordner des Repos):
#   bash firmware/rp2040/test/emulator/emulator.sh [Szenario ...]     ohne Szenario: alle, vier Gruppen nebeneinander
#                                                                     (rund 3 Minuten mit vier Kernen)
#   bash firmware/rp2040/test/emulator/emulator.sh --kann             sagt nur, ob hier alles Nötige da ist (Ende 0)
#
# Braucht: node, curl, sha256sum, mkfs.vfat und fsck.fat (Paket dosfstools), mcopy (Paket mtools).
# Die Firmware:
#   KB_FIRMWARE_UF2=<kunibert.uf2>   Diese Datei läuft, es wird nichts gebaut (so macht es die CI: Sie prüft genau die
#                                    Datei, die sie zum Herunterladen anbietet). Dazu KB_FIRMWARE_ELF=<kunibert.elf>:
#                                    Ohne sie misst der Test weder Stapel noch Speicher und sagt das als Fehler.
#   sonst                            baut das Skript die Firmware selbst. Braucht cmake, arm-none-eabi-gcc, das Pico-SDK
#                                    (PICO_SDK_PATH, Vorgabe /tmp/pico-sdk) und die FatFs-Bibliothek (KB_FATFS_PATH,
#                                    Vorgabe /tmp/fatfs), beide in den Fassungen aus firmware/rp2040/README.md.
# Arbeitsordner: $KB_EMULATOR (Vorgabe /tmp/kb_emulator). Dort liegen danach die Karten, die Abbilder und ergebnis.json
# (bei allen Szenarien je Gruppe in gruppe-1 bis gruppe-4, ergebnis.json fasst sie zusammen).
set -euo pipefail

cd "$(dirname "$0")/../../../.."
E=firmware/rp2040/test/emulator
ORDNER="${KB_EMULATOR:-/tmp/kb_emulator}"
# mkfs.vfat und fsck.fat liegen bei Debian und Ubuntu in /usr/sbin; das steht nicht bei jedem Konto im Suchpfad.
export PATH="$PATH:/usr/sbin:/sbin"

# Das Start-Programm im Chip (Boot-ROM B1 des RP2040, BSD-3-Clause, Raspberry Pi Ltd.). Es liegt nicht im Repo: Das
# Skript holt es aus rp2040js in der Fassung 1.4.4 (fester Commit) und vergleicht die Prüfsumme.
ROM_ADRESSE=https://raw.githubusercontent.com/wokwi/rp2040js/f51207d8992266da29100434d5bd8d0aee61146d/demo/bootrom.ts
ROM_SUMME=99f8a1f813ce3aa9415884de3fb6c5b962d3c6fa0394b05413ad3c7b3c39ec62

SDK="${PICO_SDK_PATH:-/tmp/pico-sdk}"
FATFS="${KB_FATFS_PATH:-/tmp/fatfs}"

# Was fehlt hier? Eine Zeile je Lücke; leer heißt: Der Test kann laufen.
fehlendes() {
  local w
  for w in node curl sha256sum mkfs.vfat fsck.fat mcopy mmd mtype; do
    command -v "$w" > /dev/null 2>&1 || echo "Programm $w"
  done
  if [ -n "${KB_FIRMWARE_UF2:-}" ]; then
    [ -f "$KB_FIRMWARE_UF2" ] || echo "Datei $KB_FIRMWARE_UF2 (KB_FIRMWARE_UF2)"
    if [ -n "${KB_FIRMWARE_ELF:-}" ]; then
      [ -f "$KB_FIRMWARE_ELF" ] || echo "Datei $KB_FIRMWARE_ELF (KB_FIRMWARE_ELF)"
      command -v arm-none-eabi-nm > /dev/null 2>&1 || echo "Programm arm-none-eabi-nm"
    fi
  else
    for w in cmake arm-none-eabi-gcc arm-none-eabi-nm; do
      command -v "$w" > /dev/null 2>&1 || echo "Programm $w"
    done
    [ -f "$SDK/pico_sdk_init.cmake" ] || echo "Pico-SDK in $SDK (PICO_SDK_PATH)"
    [ -d "$FATFS/src" ] || echo "FatFs-Bibliothek in $FATFS (KB_FATFS_PATH)"
  fi
}

luecken="$(fehlendes)"
if [ "${1:-}" = "--kann" ]; then
  [ -z "$luecken" ] && exit 0
  echo "$luecken"
  exit 1
fi
if [ -n "$luecken" ]; then
  echo "Der Emulator-Test kann hier nicht laufen. Es fehlt:" >&2
  echo "$luecken" | sed 's/^/  /' >&2
  exit 2
fi

mkdir -p "$ORDNER"

if [ -n "${KB_FIRMWARE_UF2:-}" ]; then
  FIRMWARE="$KB_FIRMWARE_UF2"
  ELF="${KB_FIRMWARE_ELF:-}"
else
  # Dieselbe Bauart wie in der CI (Job build-rp2040): ohne Entwürfe, wie für ein Gerät in Kinderhand.
  if ! { PICO_SDK_PATH="$SDK" cmake -S firmware/rp2040 -B "$ORDNER/build" -DKB_FATFS_PATH="$FATFS" \
      && cmake --build "$ORDNER/build" -j4 --target kunibert; } > "$ORDNER/bauen.log" 2>&1; then
    tail -n 40 "$ORDNER/bauen.log"
    echo "Die Firmware lässt sich nicht bauen (ganzes Protokoll: $ORDNER/bauen.log)." >&2
    exit 1
  fi
  FIRMWARE="$ORDNER/build/kunibert.uf2"
  ELF="$ORDNER/build/kunibert.elf"
fi

ROM="$ORDNER/bootrom.ts"
rom_gut() { [ -f "$ROM" ] && [ "$(sha256sum "$ROM" | cut -d ' ' -f 1)" = "$ROM_SUMME" ]; }
if ! rom_gut; then
  curl -fsSL --retry 5 --retry-delay 3 -o "$ROM" "$ROM_ADRESSE"
  rom_gut || { echo "Das Start-Programm des RP2040 hat nicht die erwartete Prüfsumme ($ROM)." >&2; exit 1; }
fi

# rp2040js in der festen Fassung aus package-lock.json (eine Bibliothek, MIT, ohne eigene Abhängigkeiten).
if [ ! -d "$E/node_modules/rp2040js" ]; then
  npm ci --prefix "$E" --ignore-scripts --no-audit --no-fund > "$ORDNER/npm.log" 2>&1 \
    || { tail -n 20 "$ORDNER/npm.log"; echo "rp2040js lässt sich nicht einrichten." >&2; exit 1; }
fi

elf=()
[ -n "$ELF" ] && elf=(--elf "$ELF")
starte() { # Arbeitsordner, dann --gruppe n oder Szenarien
  local wo="$1"
  shift
  mkdir -p "$wo"
  node "$E/emulator.mjs" --firmware "$FIRMWARE" "${elf[@]}" --bootrom "$ROM" --ordner "$wo" "$@"
}
if [ "$#" -gt 0 ]; then
  starte "$ORDNER" "$@"
  exit
fi

# Alle Szenarien: vier Gruppen nebeneinander, jede mit eigener Karte und eigenem Protokoll.
laeufe=()
for g in 1 2 3 4; do
  rm -f "$ORDNER/gruppe-$g/ergebnis.json"
  mkdir -p "$ORDNER/gruppe-$g"
  starte "$ORDNER/gruppe-$g" --gruppe "$g" > "$ORDNER/gruppe-$g/protokoll.txt" 2>&1 &
  laeufe+=("$!")
done
schlecht=0
for i in 0 1 2 3; do
  wait "${laeufe[$i]}" || schlecht=1
  grep -v '^Karte bauen' "$ORDNER/gruppe-$((i + 1))/protokoll.txt" || true
done
# Eine Zusammenfassung; fehlt ein Ergebnis, ist die Gruppe abgestürzt.
node --input-type=module - "$ORDNER" << 'ENDE' || schlecht=1
import { existsSync, readFileSync, writeFileSync } from "node:fs";
const ordner = process.argv[2];
const alles = { fehler: 0, zahlen: {} };
for (const g of [1, 2, 3, 4]) {
  const datei = `${ordner}/gruppe-${g}/ergebnis.json`;
  if (!existsSync(datei)) {
    alles.fehler++;
    console.log(`FEHLER: Gruppe ${g} lief nicht zu Ende`);
    continue;
  }
  const e = JSON.parse(readFileSync(datei, "utf8"));
  alles.fehler += e.fehler;
  Object.assign(alles.zahlen, e.zahlen);
}
writeFileSync(`${ordner}/ergebnis.json`, `${JSON.stringify(alles, null, 2)}\n`);
console.log(`Alle Gruppen: ${alles.fehler ? "NICHT BESTANDEN" : "BESTANDEN"}, ${alles.fehler} Fehler`);
process.exit(alles.fehler ? 1 : 0);
ENDE
exit "$schlecht"
