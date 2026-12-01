// Eine kleine Test-Folge mit den beiden Neuerungen von Karte Format 5: "nachfrage" je Wahl und die Bedingung
// "gute_nacht" in Absätzen. Nur für Tests (abenteuer/*.test.mjs, firmware/esp32-s3/test/takt-karte.mjs).
// Sie steht nicht in abenteuer/folgen/ und kommt nie auf eine Karte für Kinder. Die Sätze sind Platzhalter.
//
// Was sie abdeckt:
// - Wahl "tor": eigene Nachfrage. Wahl "brunnen": keine Nachfrage, dort kommt die Frage noch einmal.
// - Absätze nur bei Gute Nacht, nur ohne Gute Nacht, und verschachtelt mit Wissen (alle, eins, anzahl/von, nicht).
// - Der letzte Absatz vor der Wahl "brunnen" hängt am Modus: „Noch einmal“ wiederholt den, der erzählt wurde.
// - Eine Weiche und ein Ding für „Was Kunibert dabeihat“: Beide hängen nur am Wissen, nie am Modus.

export const staffel = {
  id: "test-format-5",
  titel: "Test für Karte Format 5",
  folgen: ["001-format-fuenf"],
  figuren: { kunibert: "Kunibert" },
  klaenge: { wind: "Wind" },
  wissen: {
    kreide: "Kunibert hat am Tor ein Stück Kreide gefunden.",
    geduckt: "Kunibert hat sich am Tor geduckt.",
    gewartet: "Kunibert hat am Tor abgewartet.",
    hinueber: "Kunibert ist über den Brunnenrand gestiegen.",
  },
  dabei: [{ wenn: "kreide", text: "Ein Stück Kreide." }, { wenn: "geduckt", text: "Staub vom Tor an den Knien." }],
};

export const NACHFRAGE = "Na? Was soll Kunibert tun?";
export const NUR_NACHT = "Heute muss niemand drücken. Kunibert entscheidet selbst.";
export const NICHT_NACHT = "Drückst du gar nichts, wartet Kunibert ab.";

export const folge = {
  id: "001-format-fuenf",
  titel: "Das Tor und der Brunnen",
  freigabe: "entwurf",
  start: "tor",
  knoten: {
    tor: {
      text: [
        "Kunibert stand vor dem alten Tor.",
        { wenn: { nicht: "gute_nacht" }, text: NICHT_NACHT },
        { wenn: "gute_nacht", text: NUR_NACHT, klang: "wind" },
        { wenn: { alle: ["gute_nacht", "kreide"] }, text: "Die Kreide blieb heute in der Tasche." },
        { wenn: { eins: [{ nicht: "gute_nacht" }, "kreide"] }, text: "Das Tor knarrte leise." },
        { wenn: { anzahl: 2, von: ["gute_nacht", "kreide", { nicht: "kreide" }] }, text: "Über dem Tor hing ein Wappen." },
      ],
      frage: "Was soll Kunibert tun?",
      nachfrage: NACHFRAGE,
      ohne_wahl: "schild",
      wahl: {
        schwert: { sagt: "Durch das Tor gehen.", ziel: "hof" },
        schild: { sagt: "Sich hinter dem Tor ducken.", ziel: "geduckt", merkt: "geduckt" },
        laterne: { sagt: "Das Tor genau ansehen.", ziel: "hof", merkt: "kreide" },
      },
      warten: { ziel: "gewartet", merkt: "gewartet" },
    },
    hof: { text: ["Er ging in den Hof."], weiter: "brunnen" },
    geduckt: { text: [{ text: "Er duckte sich. „Leise“, dachte Kunibert.", stimmen: ["kunibert"] }], weiter: "brunnen" },
    gewartet: { text: ["Kunibert wartete ab. Nichts rührte sich."], weiter: "brunnen" },
    brunnen: {
      text: [
        "Im Hof stand ein Brunnen.",
        { wenn: "gute_nacht", text: "Der Mond stand schon über dem Hof." },
        { wenn: { nicht: "gute_nacht" }, text: "Die Sonne stand hoch über dem Hof." },
      ],
      frage: "Und jetzt?",
      ohne_wahl: "laterne",
      wahl: {
        schwert: { sagt: "Über den Rand steigen.", ziel: "weiche", merkt: "hinueber" },
        laterne: { sagt: "In den Brunnen leuchten.", ziel: "weiche" },
      },
      warten: { ziel: "wieder" },
    },
    wieder: { text: ["Kunibert wartete wieder ab."], weiter: "weiche" },
    weiche: { text: ["Es wurde spät."], weiche: [{ wenn: { eins: ["geduckt", "hinueber"] }, ziel: "abend_staub" }, { ziel: "abend" }] },
    abend_staub: { text: ["Er klopfte sich den Staub ab."], weiter: "abend" },
    abend: { text: ["Kunibert ging nach Hause.", { wenn: "gute_nacht", text: "Im Dorf brannte kein Licht mehr." }, "Der Tag war aus."], ende: true },
  },
};
