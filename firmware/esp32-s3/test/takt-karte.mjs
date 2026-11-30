// Schreibt eine kleine Karte mit einem Takt (Im Takt drücken) für test/test_bedienung.c:
//   node firmware/esp32-s3/test/takt-karte.mjs <Ordner>   →   <Ordner>/KUNIBERT/STAFFEL.KB
// Dieselbe Folge wie im Test „Im Takt drücken“ in abenteuer/karte.test.mjs. Tondateien schreibt der C-Test selbst.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { packe } from "../../../abenteuer/karte.mjs";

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
