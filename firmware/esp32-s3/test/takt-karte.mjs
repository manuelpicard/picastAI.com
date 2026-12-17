// Schreibt zwei kleine Karten für test/test_bedienung.c:
//   node firmware/esp32-s3/test/takt-karte.mjs <Ordner>
//   →   <Ordner>/KUNIBERT/STAFFEL.KB           ein Takt (Im Takt drücken)
//   →   <Ordner>/format5/KUNIBERT/STAFFEL.KB   Nachfrage je Wahl und Gute Nacht als Bedingung (Karte Format 5)
//   →   <Ordner>/takt-ende/KUNIBERT/STAFFEL.KB ein Takt, dessen Ziele ohne eigenen Absatz enden (seit 17.12.2026)
// Die erste ist dieselbe Folge wie im Test „Im Takt drücken“ in abenteuer/karte.test.mjs, die zweite die Test-Folge
// abenteuer/test-folge-format-5.mjs. Tondateien schreibt der C-Test selbst.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { packe } from "../../../abenteuer/karte.mjs";
import { staffel as staffel5, folge as folge5 } from "../../../abenteuer/test-folge-format-5.mjs";

const ziel = process.argv[2];
if (!ziel) {
  console.error("Aufruf: node takt-karte.mjs <Ordner>");
  process.exit(2);
}
const staffel = { folgen: ["001-takt"], figuren: { kunibert: "x" }, klaenge: { bruellen: "x", wind: "x" }, wissen: { zu_frueh_gemerkt: "x" }, dabei: [] };
const folge = {
  id: "001-takt", titel: "Takt", freigabe: "entwurf", start: "a",
  knoten: {
    a: { text: ["Draußen hinter dem Felsen."], weiter: "spaeter", takt: { frage: "Wann rennt Kunibert los? Drück, wenn es so weit ist.", vorher: { text: "Der Drache schnuppert. „Still“, denkt Kunibert.", stimmen: ["kunibert"], klang: "wind" }, fenster: { text: "Der Drache brüllt.", klang: "bruellen" }, frueh: "frueh", ziel: "im_takt" } },
    frueh: { text: ["Zu früh."], merkt: "zu_frueh_gemerkt", weiter: "ende" },
    im_takt: { text: ["Genau richtig."], weiter: "ende" },
    spaeter: { text: ["Zu lange gewartet."], weiter: "ende" },
    ende: { text: ["Abend."], ende: true },
  },
};
const ordner = join(ziel, "KUNIBERT");
mkdirSync(ordner, { recursive: true });
writeFileSync(join(ordner, "STAFFEL.KB"), packe(staffel, [folge]).daten);

// Die zweite Karte: In den echten Folgen gibt es Nachfrage und Gute Nacht als Bedingung noch nicht.
const ordner5 = join(ziel, "format5", "KUNIBERT");
mkdirSync(ordner5, { recursive: true });
writeFileSync(join(ordner5, "STAFFEL.KB"), packe(staffel5, [folge5]).daten);
// Die dritte: Die Ziele des Takts enden gleich, ohne eigenen Absatz. pruefen.mjs lässt das in echten Folgen nicht zu,
// kb_abt_oeffne schon. Dann darf kb_bed_vor_letztem nicht schon während des Takts rufen: Ein Druck im Fenster ändert
// den Weg noch (teste_vor_letztem_takt in test_bedienung.c).
const staffelEnde = { folgen: ["001-takt-ende"], figuren: { kunibert: "x" }, klaenge: { bruellen: "x", wind: "x" }, wissen: { zu_frueh_gemerkt: "x", im_takt_gemerkt: "x" }, dabei: [] };
const folgeEnde = {
  id: "001-takt-ende", titel: "Takt bis zum Ende", freigabe: "entwurf", start: "a",
  knoten: {
    a: { text: ["Draußen hinter dem Felsen."], weiter: "spaeter", takt: { frage: "Wann rennt Kunibert los?", vorher: { text: "Der Drache schnuppert.", klang: "wind" }, fenster: { text: "Der Drache brüllt.", klang: "bruellen" }, frueh: "frueh", ziel: "im_takt" } },
    frueh: { text: [], merkt: "zu_frueh_gemerkt", ende: true },
    im_takt: { text: [], merkt: "im_takt_gemerkt", ende: true },
    spaeter: { text: [], ende: true },
  },
};
const ordnerEnde = join(ziel, "takt-ende", "KUNIBERT");
mkdirSync(ordnerEnde, { recursive: true });
writeFileSync(join(ordnerEnde, "STAFFEL.KB"), packe(staffelEnde, [folgeEnde]).daten);
