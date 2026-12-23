// Liest die Schalter der Werkzeuge streng: Was ein Werkzeug nicht kennt, ist ein Fehler und wird nie still überlesen.
// Grund (22.12.2026): „--tag=1“, „--list“ statt „--liste“ oder ein vergessenes „--“ hinter „npm run …“ hießen bisher
// „alles“. Beim Vertonen kostet das Guthaben, beim Lesen und Hören zeigt es still den falschen Tag.

/** Ein Fehler in der Eingabe: Die Meldung ist für den Menschen gedacht, ohne Stapel. */
export class SchalterFehler extends Error {}

/**
 * Schalter, die npm verschluckt hat: „npm run abenteuer:vertonen-ki --liste“ (ohne „--“ davor) kommt im Werkzeug ohne
 * Schalter an; npm legt ihn stattdessen als npm_config_liste in die Umgebung. Ältere npm-Fassungen in PowerShell
 * verschlucken ihn womöglich auch mit „--“ davor (nicht geprüft). Rückgabe: Namen der verschluckten Schalter.
 */
export function verschluckt(namen, umgebung = process.env) {
  return namen.filter((n) => umgebung[`npm_config_${n.replaceAll("-", "_")}`] !== undefined);
}

/**
 * Liest argv: mitWert (Schalter mit einem Wert, „--tag 1“ oder „--tag=1“), ohneWert (nur an oder aus). frei: So viele
 * Angaben ohne „--“ sind erlaubt (zum Beispiel ein Dateiname).
 * Rückgabe: { werte: { tag: "1" }, an: Set, frei: [], argv }. argv ist dieselbe Eingabe in einheitlicher Form
 * („--tag=1“ wird zu „--tag 1“) für Funktionen, die selbst darin suchen. Unbekanntes, Doppeltes, ein fehlender Wert und
 * von npm Verschlucktes sind ein SchalterFehler.
 */
export function leseSchalter(argv, { mitWert = [], ohneWert = [], frei = 0, umgebung = process.env, skript = "" } = {}) {
  const alle = [...mitWert, ...ohneWert];
  const da = `Es gibt: ${alle.map((n) => `--${n}${mitWert.includes(n) ? " <…>" : ""}`).join(", ")}`;
  const weg = verschluckt(alle, umgebung);
  if (weg.length) {
    throw new SchalterFehler(`npm hat ${weg.map((n) => `--${n}`).join(" und ")} verschluckt: Hinter „npm run …“ gehört ein „--“ vor die Schalter. Am sichersten ohne npm: node ${skript || "abenteuer/<werkzeug>.mjs"} ${weg.map((n) => `--${n}${mitWert.includes(n) ? " <…>" : ""}`).join(" ")}`);
  }
  const aus = { werte: {}, an: new Set(), frei: [], argv: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) {
      if (aus.frei.length >= frei) throw new SchalterFehler(`Mit „${a}“ kann das Werkzeug nichts anfangen. ${da}`);
      aus.frei.push(a);
      aus.argv.push(a);
      continue;
    }
    const gleich = a.indexOf("=");
    const name = a.slice(2, gleich < 0 ? undefined : gleich);
    if (!alle.includes(name)) throw new SchalterFehler(`Den Schalter --${name} gibt es nicht. ${da}`);
    if (aus.an.has(name)) throw new SchalterFehler(`--${name} steht zweimal da.`);
    aus.an.add(name);
    if (!mitWert.includes(name)) {
      if (gleich >= 0) throw new SchalterFehler(`--${name} hat keinen Wert.`);
      aus.argv.push(a);
      continue;
    }
    const wert = gleich < 0 ? argv[++i] : a.slice(gleich + 1);
    if (wert === undefined || wert === "" || wert.startsWith("--")) throw new SchalterFehler(`Hinter --${name} fehlt der Wert.`);
    aus.werte[name] = wert;
    aus.argv.push(`--${name}`, wert);
  }
  return aus;
}

/** Eine ganze Zahl ab min aus einem Schalter; fehlt er, undefined. Alles andere ist ein SchalterFehler. */
export function ganzeZahl(wert, name, { min = 1, max = Infinity } = {}) {
  if (wert === undefined) return undefined;
  const n = Number(wert);
  if (!/^\d+$/.test(wert) || n < min || n > max) throw new SchalterFehler(`--${name} braucht eine ganze Zahl${max === Infinity ? ` ab ${min}` : ` von ${min} bis ${max}`}, nicht „${wert}“.`);
  return n;
}
