// Zwei kleine Test-Staffeln für das Wissen über Staffeln (Punkt N1205-1300-a, Teil 3): Staffel 1 gibt "pferd" und
// "mut" mit, Staffel 2 fragt danach, ohne dass ein Tag in Staffel 2 sie merkt. Nur für Tests (abenteuer/*.test.mjs);
// sie liegen nie in abenteuer/ als staffel-<n>.json und kommen nie auf eine Karte für Kinder. Die Sätze sind Platzhalter.
// legeAn(wurzel) schreibt sie wie im Repo: staffel-1.json, folgen/, staffel-2.json, folgen-2/.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const staffel1 = {
  id: "test-staffel-eins",
  titel: "Test: die Staffel davor",
  folgen: ["001-test-eins-stall"],
  figuren: { kunibert: "Kunibert" },
  klaenge: {},
  wissen: {
    pferd: "Kunibert hat ein Pferd zum Freund gewonnen.",
    mut: "Kunibert hat sich etwas getraut.",
    stroh: "Kunibert hat Stroh in den Haaren.",
  },
  mitnehmen: ["pferd", "mut"],
};

export const folgen1 = [{
  id: "001-test-eins-stall",
  titel: "Im Stall",
  freigabe: "freigegeben",
  start: "stall",
  knoten: {
    stall: {
      text: ["Kunibert stand im Stall."],
      frage: "Was tut Kunibert?",
      ohne_wahl: "laterne",
      wahl: {
        schwert: { sagt: "Das Pferd streicheln.", ziel: "abend", merkt: "pferd" },
        schild: { sagt: "Auf den hohen Balken klettern.", ziel: "abend", merkt: ["mut", "stroh"] },
        laterne: { sagt: "Nach Hause gehen.", ziel: "abend" },
      },
      warten: { ziel: "gewartet" },
    },
    gewartet: { text: ["Kunibert wartete, bis es dunkel war."], weiter: "abend" },
    abend: { text: ["Der Tag war aus."], ende: true },
  },
}];

export const staffel2 = {
  id: "test-staffel-zwei",
  titel: "Test: die Staffel danach",
  folgen: ["001-test-zwei-weg", "002-test-zwei-berg"],
  figuren: { kunibert: "Kunibert" },
  klaenge: {},
  wissen: {
    pferd: "Kunibert hat ein Pferd zum Freund.",
    freund: "Kunibert hat am Weg einen Freund gefunden.",
    sieg: "Kunibert hat es geschafft.",
  },
  mitnehmen: ["pferd"],
};

export const PFERD_SATZ = "Das Pferd trabte neben ihm her.";
export const MUT_SATZ = "Kunibert ging mutig voran.";

export const folgen2 = [{
  id: "001-test-zwei-weg",
  titel: "Der Weg",
  freigabe: "entwurf",
  start: "morgen",
  knoten: {
    morgen: {
      text: ["Kunibert brach auf.", { wenn: "pferd", text: PFERD_SATZ }],
      weiche: [{ wenn: "mut", ziel: "mutig" }, { ziel: "weg" }],
    },
    mutig: { text: [MUT_SATZ], weiter: "weg" },
    weg: {
      text: ["Am Weg saß ein Junge."],
      frage: "Was tut Kunibert?",
      ohne_wahl: "schild",
      wahl: {
        schwert: { sagt: "Den Jungen grüßen.", ziel: "abend", merkt: "freund" },
        schild: { sagt: "Weitergehen.", ziel: "abend" },
      },
      warten: { ziel: "gewartet" },
    },
    gewartet: { text: ["Kunibert wartete, bis der Junge fort war."], weiter: "abend" },
    abend: { text: ["Der Tag war aus."], ende: true },
  },
}, {
  id: "002-test-zwei-berg",
  titel: "Der Berg",
  freigabe: "entwurf",
  start: "morgen",
  knoten: {
    morgen: { text: ["Kunibert kam zum Berg."], weiche: [{ wenn: { eins: ["pferd", "freund"] }, ziel: "hinauf" }, { ziel: "unten" }] },
    hinauf: {
      text: ["Der Weg hinauf war frei."],
      frage: "Was tut Kunibert?",
      ohne_wahl: "schild",
      wahl: {
        schwert: { sagt: "Hinaufsteigen.", ziel: "oben", merkt: "sieg" },
        schild: { sagt: "Unten bleiben.", ziel: "unten" },
      },
      warten: { ziel: "zoegern" },
    },
    zoegern: { text: ["Kunibert zögerte, und es wurde dunkel."], weiter: "unten" },
    oben: { text: ["Oben war es geschafft."], ende: true },
    unten: { text: ["Kunibert blieb unten."], ende: true },
  },
}];

/** Schreibt beide Staffeln in "wurzel" wie im Repo (staffel-1.json, folgen/, staffel-2.json, folgen-2/). */
export function legeAn(wurzel) {
  for (const [nummer, staffel, folgen] of [[1, staffel1, folgen1], [2, staffel2, folgen2]]) {
    const ordner = join(wurzel, nummer === 1 ? "folgen" : `folgen-${nummer}`);
    mkdirSync(ordner, { recursive: true });
    writeFileSync(join(wurzel, `staffel-${nummer}.json`), JSON.stringify(staffel));
    for (const f of folgen) writeFileSync(join(ordner, `${f.id}.json`), JSON.stringify(f));
  }
  return wurzel;
}
