// Der Stift für die Druckvorlagen (zeichne.mjs): Linien wie von Hand mit Tusche, dazu Buchstaben zum Ausmalen.
// Der Zufall ist fest (Samen), darum entsteht bei jedem Lauf dieselbe Zeichnung. Maße in Millimetern.
import { zufall } from "../wind.mjs";

const r2 = (v) => String(Math.round(v * 100) / 100);
const TAU = 2 * Math.PI;

/** Punkte entlang eines Linienzugs in gleichen Abständen (rund "schritt" mm). */
export function gleichmaessig(p, schritt = 4) {
  const aus = [p[0]];
  for (let i = 1; i < p.length; i++) {
    const [x0, y0] = p[i - 1], [x1, y1] = p[i], l = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(l / schritt));
    for (let k = 1; k <= n; k++) aus.push([x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n]);
  }
  return aus;
}

/** Ein weicher Weg durch alle Punkte (Catmull-Rom als Bézier-Kurven), als Text für <path d="…">. */
export function weich(p, zu = false) {
  const n = p.length, h = (i) => (zu ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${r2(p[0][0])} ${r2(p[0][1])}`;
  for (let i = 0; i < (zu ? n : n - 1); i++) {
    const [a, b, c, e] = [h(i - 1), h(i), h(i + 1), h(i + 2)];
    d += `C${r2(b[0] + (c[0] - a[0]) / 6)} ${r2(b[1] + (c[1] - a[1]) / 6)} ${r2(c[0] - (e[0] - b[0]) / 6)} ${r2(c[1] - (e[1] - b[1]) / 6)} ${r2(c[0])} ${r2(c[1])}`;
  }
  return d + (zu ? "Z" : "");
}

/** Punkte einer Kurve durch wenige Stützpunkte (für Wege, Bäche, Bergkanten): fein genug, um daran entlangzuzeichnen. */
export function kurve(p, teile = 10) {
  const aus = [], n = p.length, h = (i) => p[Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < n - 1; i++) {
    const [a, b, c, e] = [h(i - 1), h(i), h(i + 1), h(i + 2)];
    for (let k = 0; k < teile; k++) {
      const t = k / teile, t2 = t * t, t3 = t2 * t;
      aus.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * t3)));
    }
  }
  aus.push(p[n - 1]);
  return aus;
}

/** Punkte auf einem Bogen oder einer Ellipse (Winkel in Grad, 0 = rechts, 90 = unten). */
export function bogen(x, y, rx, ry = rx, von = 0, bis = 360, n = Math.max(6, Math.round(Math.abs(bis - von) / 24))) {
  return Array.from({ length: n + (Math.abs(bis - von) === 360 ? 0 : 1) }, (_, i) => { const w = (von + (bis - von) * i / n) / 360 * TAU; return [x + rx * Math.cos(w), y + ry * Math.sin(w)]; });
}

export class Stift {
  constructor(samen) { this.z = zufall(samen); this.teile = []; }
  /** Zufallszahl von a bis b. */
  zw(a, b) { return a + (b - a) * this.z(); }
  roh(text) { this.teile.push(text); return this; }
  /** Zittert die Punkte ein wenig, wie eine Hand. */
  hand(p, w) { return p.map(([x, y]) => [x + this.zw(-w, w), y + this.zw(-w, w)]); }
  pfad(d, { dick = 0.5, fuell = "none", farbe = "#000" } = {}) { return this.roh(`<path d="${d}" fill="${fuell}"${dick ? ` stroke="${farbe}" stroke-width="${dick}"` : ""}/>`); }

  /** Eine Linie von Hand. gerade: Ecken bleiben eckig (jede Strecke für sich), sonst weich durch alle Punkte. */
  linie(p, { dick = 0.5, wackel = 0.22, schritt = 5, zug = 1, gerade = true } = {}) {
    for (let k = 0; k < zug; k++) {
      if (gerade) for (let i = 1; i < p.length; i++) this.pfad(weich(this.hand(gleichmaessig([p[i - 1], p[i]], schritt), wackel)), { dick });
      else this.pfad(weich(this.hand(p, wackel)), { dick });
    }
    return this;
  }
  /** Nur eine Fläche ohne Rand: verdeckt, was dahinter liegt. */
  flaeche(p, fuell = "#fff") { return this.pfad(`M${p.map(([x, y]) => `${r2(x)} ${r2(y)}`).join("L")}Z`, { dick: 0, fuell }); }
  /** Eine geschlossene Form mit weißer Füllung (verdeckt, was dahinter liegt) und Rand von Hand. */
  form(p, { dick = 0.5, wackel = 0.22, schritt = 5, fuell = "#fff", gerade = true, zug = 1 } = {}) {
    if (!gerade) { this.pfad(weich(this.hand(p, wackel), true), { dick, fuell }); return this; }
    return this.flaeche(p, fuell).linie([...p, p[0]], { dick, wackel, schritt, zug });
  }
  /** Schraffur: kurze gleichlaufende Striche in einem Streifen von a nach b; "lang" und "richtung" (Grad) je Strich. */
  schraffur(p, { lang = 6, richtung = 60, abstand = 2.2, dick = 0.32, streu = 0.35 } = {}) {
    const w = richtung / 360 * TAU;
    for (const [x, y] of gleichmaessig(p, abstand)) {
      const l = lang * this.zw(1 - streu, 1 + streu), dx = Math.cos(w) * l, dy = Math.sin(w) * l;
      this.linie([[x, y], [x + dx, y + dy]], { dick, wackel: 0.12, schritt: 4 });
    }
    return this;
  }
  /** Text in einer Schrift, die auf jedem Rechner da ist. */
  text(x, y, inhalt, { gross = 5, anker = "start", kursiv = false, fett = false } = {}) {
    return this.roh(`<text x="${r2(x)}" y="${r2(y)}" font-size="${gross}" text-anchor="${anker}"${kursiv ? ' font-style="italic"' : ""}${fett ? ' font-weight="bold"' : ""}>${inhalt}</text>`);
  }
  /** Eine Reihe großer Buchstaben zum Ausmalen: dicker schwarzer Strich, darin ein weißer. Breite: wortBreite. */
  buchstaben(x, y, wort, { gross = 12, dick = 0.19, rand = 0.5 } = {}) {
    const f = gross / 10, d = [];
    let ort = 0;
    for (const z of wort) {
      const g = ABC[z];
      if (!g) throw new Error(`Buchstabe „${z}“ fehlt im gezeichneten Alphabet (stift.mjs).`);
      const kipp = this.zw(-0.03, 0.03), hub = this.zw(-0.25, 0.25);
      for (const s of g.striche) {
        const p = s.p.map(([a, b]) => [x + (ort + a - b * kipp) * f, y + (b + hub) * f]);
        d.push(s.weich ? weich(p, s.zu) : `M${p.map(([a, b]) => `${r2(a)} ${r2(b)}`).join("L")}`);
      }
      ort += g.breite;
    }
    const innen = dick * gross;
    return this.pfad(d.join(""), { dick: r2(innen + 2 * rand) }).pfad(d.join(""), { dick: r2(innen), farbe: "#fff" });
  }
}

// Das gezeichnete Alphabet: Grundlinie 0, kleine Buchstaben bis −6,2, große bis −10. Nur die Zeichen, die gebraucht werden.
const g = (...p) => ({ p, weich: false });
const w = (...p) => ({ p, weich: true });
const rund = (x, y, rx, ry = rx) => ({ p: bogen(x, y, rx, ry, 0, 360, 12), weich: true, zu: true });
const kragen = (x, y, von, bis) => ({ p: bogen(x, y, 2.8, 3.05, von, bis, 9), weich: true });
const N_BOGEN = w([0, -3.6], [0.7, -5.3], [2.5, -6.2], [4.3, -5.4], [5, -3.6], [5, -1.8], [5, 0]);
export const ABC = {
  " ": { breite: 4.6, striche: [] },
  K: { breite: 8.4, striche: [g([0, -10], [0, 0]), g([6, -10], [0.2, -4.2]), g([2.1, -6], [6.6, 0])] },
  M: { breite: 11, striche: [g([0, 0], [0, -10], [4.1, -4], [8.2, -10], [8.2, 0])] },
  S: { breite: 8, striche: [w([5.4, -8.4], [3.9, -9.8], [1.9, -9.8], [0.5, -8.5], [0.8, -6.7], [2.9, -5.4], [5, -4.2], [5.6, -2.3], [4.6, -0.5], [2.7, 0.1], [0.9, -0.4], [0, -1.8])] },
  L: { breite: 7.8, striche: [g([0, -10], [0, 0], [5.4, 0])] },
  a: { breite: 8, striche: [rund(2.7, -3.1, 2.8, 3.05), g([5.5, -6.2], [5.5, 0])] },
  b: { breite: 8, striche: [g([0, -10], [0, 0]), rund(2.8, -3.1, 2.8, 3.05)] },
  c: { breite: 6.9, striche: [kragen(2.7, -3.1, -45, -315)] },
  d: { breite: 8.2, striche: [rund(2.7, -3.1, 2.8, 3.05), g([5.5, -10], [5.5, 0])] },
  e: { breite: 7.7, striche: [{ p: [[0.3, -3.2], [2.9, -3.2], ...bogen(2.7, -3.1, 2.8, 3.05, 0, -318, 10)], weich: true }] },
  h: { breite: 7.8, striche: [g([0, -10], [0, 0]), N_BOGEN] },
  i: { breite: 3, striche: [g([0, -6.2], [0, 0]), g([0, -9.6], [0, -9.4])] },
  k: { breite: 7, striche: [g([0, -10], [0, 0]), g([4.4, -6.2], [0.2, -2.6]), g([1.7, -3.8], [4.8, 0])] },
  l: { breite: 3.2, striche: [g([0, -10], [0, 0])] },
  n: { breite: 7.8, striche: [g([0, -6.2], [0, 0]), N_BOGEN] },
  r: { breite: 5.8, striche: [g([0, -6.2], [0, 0]), w([0, -3.4], [0.8, -5.2], [2.3, -6.1], [3.7, -6])] },
  s: { breite: 6.8, striche: [w([4.3, -5.1], [3, -6.2], [1.3, -6.1], [0.3, -4.9], [1.1, -3.7], [2.9, -3], [4.4, -2], [4.1, -0.6], [2.5, 0.1], [0.9, -0.2], [0, -1.2])] },
  t: { breite: 6.4, striche: [w([1.7, -9], [1.7, -5], [1.7, -2], [2.3, -0.5], [3.5, 0], [4.3, -0.3]), g([0, -6.2], [3.9, -6.2])] },
  u: { breite: 7.8, striche: [w([0, -6.2], [0, -4.2], [0, -2.5], [0.7, -0.8], [2.5, 0], [4.3, -0.9], [5, -2.6]), g([5, -6.2], [5, 0])] },
  w: { breite: 9.8, striche: [g([0, -6.2], [1.9, 0], [3.7, -5.2], [5.5, 0], [7.4, -6.2])] },
  z: { breite: 7, striche: [g([0, -6.2], [4.5, -6.2], [0, 0], [4.7, 0])] },
};
/** Breite eines gezeichneten Worts in Einheiten des Alphabets (mal gross / 10 = Millimeter). */
export const wortBreite = (wort) => [...wort].reduce((s, z) => s + (ABC[z]?.breite ?? 0), 0);

/** Setzt die Teile zu einer SVG-Datei zusammen (Größe in mm, nichts von außen). */
export function alsSvg({ breite, hoehe, titel, beschreibung, stift }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Erzeugt von abenteuer/druck/zeichne.mjs. Nicht von Hand ändern: das Skript ändern und neu zeichnen. -->
<svg xmlns="http://www.w3.org/2000/svg" width="${breite}mm" height="${hoehe}mm" viewBox="0 0 ${breite} ${hoehe}" role="img" aria-labelledby="titel beschreibung" font-family="Charter, 'Bitstream Charter', Georgia, 'Palatino Linotype', serif" fill="#000" stroke-linecap="round" stroke-linejoin="round">
<title id="titel">${titel}</title>
<desc id="beschreibung">${beschreibung}</desc>
<rect width="${breite}" height="${hoehe}" fill="#fff"/>
${stift.teile.join("\n")}
</svg>
`;
}
