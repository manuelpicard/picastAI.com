#!/usr/bin/env node
// Zeichnet die Druckvorlagen für „Die Welt zum Anfassen“ (docs/Produkt-Richtung-C.md; docs/Ideen.md, „Kuniberts Karte zum
// Weitermalen“): karte.svg (A3 quer), rollenkarten.svg und merkzettel.svg (A4 hoch). Schwarz auf Weiß, zum Ausmalen.
//
// Regeln (README.md in diesem Ordner, geprüft von abenteuer/druck.test.mjs):
//   - Verrät nichts: nur Orte, die in den ersten Minuten von Tag 1 vorkommen (Kanon, Abschnitt 4).
//   - Legt nichts fest, was der Kanon offen lässt: keine Namen, keine Himmelsrichtung, kein Maßstab, kein Wappen.
//     Die leeren Bänder sind für Namen, die sich das Kind ausdenkt.
//   - Keine Belohnung: Die Felder sind zum Malen da, nicht zum Abhaken.
// Aufruf im Repo-Ordner:  node abenteuer/druck/zeichne.mjs [--ziel <Ordner>]
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { alsSvg, bogen, kurve, Stift, wortBreite } from "./stift.mjs";

const HIER = dirname(fileURLToPath(import.meta.url));

// ---------- Bausteine ----------

/** Der Rahmen: eine kräftige und eine feine Linie, dazwischen kleine Steine wie in einer Mauerkrone. */
function rahmen(s, x, y, b, h, { stein = 7, dicke = 4 } = {}) {
  s.linie([[x, y], [x + b, y], [x + b, y + h], [x, y + h], [x, y]], { dick: 0.9, wackel: 0.18, schritt: 9 });
  const i = dicke;
  s.linie([[x + i, y + i], [x + b - i, y + i], [x + b - i, y + h - i], [x + i, y + h - i], [x + i, y + i]], { dick: 0.45, wackel: 0.15, schritt: 9 });
  const quer = Math.round((b - 2 * i) / stein), hoch = Math.round((h - 2 * i) / stein);
  for (let k = 0; k <= quer; k++) { const p = x + i + (b - 2 * i) * k / quer; s.linie([[p, y], [p, y + i]], { dick: 0.35, wackel: 0.12 }).linie([[p, y + h - i], [p, y + h]], { dick: 0.35, wackel: 0.12 }); }
  for (let k = 0; k <= hoch; k++) { const p = y + i + (h - 2 * i) * k / hoch; s.linie([[x, p], [x + i, p]], { dick: 0.35, wackel: 0.12 }).linie([[x + b - i, p], [x + b, p]], { dick: 0.35, wackel: 0.12 }); }
}

/** Ein Band wie auf alten Karten, leicht geschwungen, mit umgeschlagenen Enden. mitte: [x, y] der Mitte. */
function band(s, x, y, b, h, { schwung = 0.06, ende = 0.13, dick = 0.55 } = {}) {
  const l = x - b / 2, r = x + b / 2, e = b * ende, d = h * 0.32, tief = b * schwung;
  const kante = (von, bis, oben) => Array.from({ length: 13 }, (_, k) => { const t = k / 12, px = von + (bis - von) * t; return [px, oben - tief * Math.sin(Math.PI * (px - l) / b)]; });
  for (const [aussen, innen, vz] of [[l - e * 0.55, l + e, -1], [r + e * 0.55, r - e, 1]]) {
    const ya = y - h / 2 + d;
    s.form([[innen, ya - tief * 0.3], [aussen, ya], [aussen - vz * h * 0.32, ya + h / 2], [aussen, ya + h], [innen, ya + h - tief * 0.3]], { dick });
    s.form([[innen, y + h / 2 - tief * 0.32], [innen, ya + h - tief * 0.3], [innen + vz * e * 0.45, y + h / 2 - tief * 0.12]], { dick: dick * 0.8, fuell: "#000" });
  }
  s.form([...kante(l, r, y - h / 2), ...kante(r, l, y + h / 2)], { dick, wackel: 0.1, schritt: 12 });
}

/** Rauch: eine Schnecke, die aufsteigt und größer wird. */
function rauch(s, x, y, gross = 1) {
  const p = [];
  for (let k = 0; k <= 9; k++) p.push([x + Math.sin(k * 1.05) * (0.8 + k * 0.42) * gross + k * 0.55 * gross, y - k * 2.5 * gross]);
  s.linie(p, { gerade: false, dick: 0.45, wackel: 0.15 });
  const [ex, ey] = p.at(-1);
  s.linie(Array.from({ length: 13 }, (_, k) => { const w = k * 0.62, r = (3.1 - k * 0.22) * gross; return [ex - 2.4 * gross + r * Math.cos(w), ey - r * Math.sin(w)]; }), { gerade: false, dick: 0.45, wackel: 0.08 });
}

/** Ein Fenster mit Kreuz; mit Läden, wenn laden wahr ist. */
function fenster(s, x, y, b, h, { laden = false, rundbogen = false } = {}) {
  if (laden) for (const vz of [-1, 1]) {
    const lx = vz < 0 ? x - b * 0.62 : x + b;
    s.form([[lx, y], [lx + b * 0.62, y], [lx + b * 0.62, y + h], [lx, y + h]], { dick: 0.32, wackel: 0.08 });
    for (const t of [0.3, 0.55, 0.8]) s.linie([[lx + 0.4, y + h * t], [lx + b * 0.62 - 0.4, y + h * t]], { dick: 0.25, wackel: 0.06 });
  }
  const oben = rundbogen ? bogen(x + b / 2, y, b / 2, b / 2, 180, 360, 6) : [[x, y], [x + b, y]];
  s.form([...oben, [x + b, y + h], [x, y + h]], { dick: 0.42, wackel: 0.08, schritt: 3 });
  s.linie([[x + b / 2, rundbogen ? y - b / 2 : y], [x + b / 2, y + h]], { dick: 0.3, wackel: 0.06 }).linie([[x, y + h * 0.45], [x + b, y + h * 0.45]], { dick: 0.3, wackel: 0.06 });
}

/** Dachziegel: Reihen kleiner Bögen in einem Dach, dessen linke und rechte Kante als Funktionen der Höhe gegeben sind. */
function ziegel(s, yOben, yUnten, links, rechts, { reihe = 3.4, breit = 3.4 } = {}) {
  let versatz = 0;
  for (let y = yOben + reihe; y < yUnten - 0.6; y += reihe) {
    const a = links(y) + 0.8, b = rechts(y) - 0.8, d = [];
    for (let x = a + versatz; x + breit <= b; x += breit) if (s.z() < 0.72) d.push([x, x + breit]);
    for (const [p, q] of d) s.linie([[p, y], [(p + q) / 2, y + 1.1], [q, y]], { gerade: false, dick: 0.28, wackel: 0.08 });
    versatz = versatz ? 0 : breit / 2;
  }
}

/** Ein kleines Haus, Giebel nach vorn. schief: so weit rutscht die Spitze zur Seite. */
function haus(s, x, y, b, h, { dach = h * 0.9, schief = 0, tuer = 0.3, fensterZahl = 1, schornstein = 0, qualm = 0 } = {}) {
  const ueber = b * 0.12, spitze = [x + b / 2 + schief, y - h - dach];
  if (schornstein) {
    const sx = x + b * (schornstein > 0 ? 0.72 : 0.2), sy = y - h - dach * 0.42;
    s.form([[sx, sy], [sx, sy - dach * 0.5], [sx + b * 0.12, sy - dach * 0.5], [sx + b * 0.12, sy]], { dick: 0.42, wackel: 0.1 });
    if (qualm) rauch(s, sx + b * 0.06, sy - dach * 0.55, qualm);
  }
  s.form([[x, y], [x, y - h], [x + b, y - h], [x + b, y]], { dick: 0.5 });
  s.form([[x - ueber, y - h + 1.2], spitze, [x + b + ueber, y - h + 1.2]], { dick: 0.6, wackel: 0.25 });
  ziegel(s, spitze[1] + 1.5, y - h + 1, (yy) => x - ueber + (spitze[0] - x + ueber) * (1 - (yy - spitze[1]) / (dach + 1.2)), (yy) => x + b + ueber - (x + b + ueber - spitze[0]) * (1 - (yy - spitze[1]) / (dach + 1.2)), { reihe: 3, breit: 2.8 });
  const tb = Math.min(b * 0.26, 4.6), th = h * 0.62, tx = x + b * tuer - tb / 2;
  s.form([[tx, y], [tx, y - th + tb / 3], ...bogen(tx + tb / 2, y - th + tb / 3, tb / 2, tb / 2.4, 180, 360, 5), [tx + tb, y]], { dick: 0.42, wackel: 0.07, schritt: 3 });
  s.linie([[tx + tb * 0.78, y - th * 0.42], [tx + tb * 0.8, y - th * 0.4]], { dick: 0.7, wackel: 0 });
  for (let k = 0; k < fensterZahl; k++) fenster(s, x + b * (tuer < 0.5 ? 0.6 + 0.24 * k : 0.14 + 0.24 * k), y - h * 0.68, b * 0.17, h * 0.3);
}

/** Eine Fichte: drei bis vier ausgefranste Stufen, von oben nach unten breiter. */
function fichte(s, x, y, h) {
  const b = h * s.zw(0.42, 0.52), stufen = h > 17 ? 4 : 3;
  s.form([[x - h * 0.035, y], [x - h * 0.03, y - h * 0.16], [x + h * 0.03, y - h * 0.16], [x + h * 0.04, y]], { dick: 0.4, wackel: 0.08 });
  for (let k = stufen - 1; k >= 0; k--) {
    const oben = y - h + h * 0.86 * (k * 0.8 / stufen), unten = y - h + h * 0.88 * ((k + 1) / stufen), hb = b / 2 * ((k + 1.1) / (stufen + 0.1));
    const zacken = 4 + k, kante = [];
    for (let i = 0; i <= zacken; i++) { const t = i / zacken, px = x + hb - 2 * hb * t; kante.push([px, unten - Math.sin(Math.PI * t) * -h * 0.03 + (i % 2 ? -h * 0.035 : 0)]); }
    s.form([[x + s.zw(-0.2, 0.2), oben], ...kante], { dick: 0.45, wackel: 0.18, schritt: 4 });
    if (h > 14) s.linie([[x + hb * 0.2, unten - h * 0.08], [x + hb * 0.45, unten - h * 0.045]], { dick: 0.28, wackel: 0.08 });
  }
}

/** Ein Laubbaum: Stamm und eine Krone aus Bögen. */
function laubbaum(s, x, y, h) {
  const r = h * 0.3, my = y - h * 0.66;
  s.form([[x - h * 0.05, y], [x - h * 0.035, y - h * 0.45], [x + h * 0.035, y - h * 0.45], [x + h * 0.055, y]], { dick: 0.42, wackel: 0.1 });
  const krone = [], n = 9;
  for (let k = 0; k < n; k++) for (const [t, rr] of [[0, 0.94], [0.35, 1.13], [0.7, 1.12]]) { const w = (k + t) / n * 2 * Math.PI; krone.push([x + r * rr * 1.06 * Math.cos(w), my + r * rr * Math.sin(w)]); }
  s.form(krone, { gerade: false, dick: 0.48, wackel: 0.12 });
  for (const [dx, dy] of [[-0.35, -0.2], [0.25, 0.15], [0.1, -0.45]]) s.linie(bogen(x + r * dx, my + r * dy, r * 0.2, r * 0.14, 200, 350, 4), { gerade: false, dick: 0.28, wackel: 0.06 });
}

/** Ein Busch oder Grasbüschel. */
function gras(s, x, y, gross = 1) { for (const [dx, h] of [[-1.1, 1.7], [-0.4, 2.6], [0.4, 2.3], [1.1, 1.5]]) s.linie([[x + dx * 0.5 * gross, y], [x + dx * gross, y - h * gross]], { dick: 0.3, wackel: 0.08 }); }

/** Eine Wolke. */
function wolke(s, x, y, b) {
  const p = [];
  for (const [dx, dy, r] of [[-0.36, 0, 0.13], [-0.18, -0.09, 0.17], [0.05, -0.14, 0.2], [0.26, -0.06, 0.15], [0.4, 0.02, 0.1]]) p.push(...bogen(x + dx * b, y + dy * b, r * b, r * b * 0.8, 200, 340, 4));
  s.linie([...p, [x + 0.5 * b, y + 0.07 * b]], { gerade: false, dick: 0.42, wackel: 0.12 });
  s.linie([[x - 0.48 * b, y + 0.06 * b], [x - 0.1 * b, y + 0.07 * b]], { dick: 0.42 }).linie([[x + 0.02 * b, y + 0.075 * b], [x + 0.36 * b, y + 0.08 * b]], { dick: 0.42 });
}

/** Ein Weg oder Bach: zwei Kanten links und rechts einer Mittellinie. breite(t) von 0 (Anfang) bis 1 (Ende). Rückgabe: Mitte und Kanten. */
function streifen(s, stuetz, breite, { dick = 0.5 } = {}) {
  const m = kurve(stuetz, 12), links = [], rechts = [];
  m.forEach(([x, y], i) => {
    const [ax, ay] = m[Math.max(0, i - 1)], [bx, by] = m[Math.min(m.length - 1, i + 1)], l = Math.hypot(bx - ax, by - ay) || 1, h = breite(i / (m.length - 1)) / 2;
    links.push([x + (by - ay) / l * h, y - (bx - ax) / l * h]); rechts.push([x - (by - ay) / l * h, y + (bx - ax) / l * h]);
  });
  s.flaeche([...links, ...rechts.slice().reverse()]);
  for (const k of [links, rechts]) s.linie(k.filter((_, i) => i % 3 === 0 || i === k.length - 1), { gerade: false, dick, wackel: 0.2 });
  return { m, links, rechts };
}

/** Pflastersteine auf einem Streifen. */
function pflaster(s, { m, links, rechts }, { von = 0, bis = 1, lang = 3.4 } = {}) {
  const n = m.length - 1;
  let weg = 0, reihe = 0;
  for (let i = Math.floor(von * n) + 1; i < bis * n; i++) {
    weg += Math.hypot(m[i][0] - m[i - 1][0], m[i][1] - m[i - 1][1]);
    if (weg < lang) continue;
    weg = 0; reihe++;
    const quer = Math.hypot(links[i][0] - rechts[i][0], links[i][1] - rechts[i][1]), steine = Math.max(2, Math.round(quer / 3.1));
    for (let k = 0; k < steine; k++) {
      if (s.z() < 0.28) continue;
      const t = (k + 0.5 + (reihe % 2 ? 0.22 : -0.22)) / steine;
      if (t < 0.08 || t > 0.92) continue;
      s.form(bogen(links[i][0] + (rechts[i][0] - links[i][0]) * t, links[i][1] + (rechts[i][1] - links[i][1]) * t, s.zw(1, 1.35), s.zw(0.72, 0.95), 0, 360, 7), { gerade: false, dick: 0.3, wackel: 0.12 });
    }
  }
}

// ---------- 1. Kuniberts Karte (A3 quer) ----------

function karte() {
  const s = new Stift(20261222);
  // Himmel
  wolke(s, 196, 60, 30); wolke(s, 374, 40, 25); wolke(s, 236, 34, 18);

  // Hügel ganz hinten
  s.linie(kurve([[14.4, 124], [48, 108], [78, 114], [112, 100], [150, 111], [190, 98], [226, 112]], 6), { gerade: false, dick: 0.4 });
  s.linie(kurve([[70, 113], [96, 121], [128, 118]], 5), { gerade: false, dick: 0.32 });

  // Der Berg: groß, mit viel freiem Platz auf der Flanke. Ganz oben der dunkle Fleck.
  const grat = [[202, 170], [214, 152], [224, 146], [236, 124], [247, 117], [259, 95], [268, 90], [279, 68], [287, 63], [297, 43], [305, 35], [313, 39], [321, 33], [331, 48], [339, 52], [350, 74], [360, 80], [371, 102], [380, 107], [392, 128], [405.6, 138]];
  s.flaeche([...grat, [405.6, 196], [202, 196]]);
  s.linie(grat, { dick: 0.95, wackel: 0.35, schritt: 6 });
  // Kanten und Falten, die vom Gipfel herunterlaufen: rechts dichter (Schatten), links bleibt Platz zum Malen
  for (const [k, d] of [[[[313, 39], [316, 58], [327, 74], [330, 96], [343, 118], [345, 140]], 0.6], [[[339, 52], [343, 72], [354, 90], [357, 112], [369, 130]], 0.5], [[[287, 63], [289, 76], [283, 90]], 0.45], [[[259, 95], [262, 108], [256, 120]], 0.42], [[[236, 124], [240, 134], [235, 145]], 0.4], [[[371, 102], [374, 118], [384, 134]], 0.45]]) s.linie(kurve(k, 4), { gerade: false, dick: d, wackel: 0.3 });
  s.schraffur([[322, 37], [331, 50]], { lang: 9, richtung: 104, abstand: 2 });
  s.schraffur([[341, 58], [350, 76], [359, 82]], { lang: 13, richtung: 102, abstand: 2.1 });
  s.schraffur([[361, 84], [371, 104], [379, 109]], { lang: 14, richtung: 101, abstand: 2.2 });
  s.schraffur([[381, 111], [391, 129], [403, 138]], { lang: 13, richtung: 101, abstand: 2.4 });
  s.schraffur([[318, 62], [327, 76], [330, 97], [340, 116]], { lang: 7, richtung: 112, abstand: 2.8 });
  // Geröll
  for (const [x, y, r] of [[250, 151, 1.7], [256, 153.5, 1.1], [352, 146, 1.9], [359, 149, 1.2], [246, 139, 1.3], [316, 143, 1.4], [321, 145, 0.9]]) s.form(bogen(x, y, r * 1.35, r, 0, 360, 7), { gerade: false, dick: 0.38, wackel: 0.2 });
  // Der dunkle Fleck: ein Knäuel aus Strichen, kein Eingang zum Erkennen
  s.form(bogen(303, 60, 6.6, 4.5, 0, 360, 11), { gerade: false, dick: 0.7, wackel: 0.55, fuell: "#000" });
  s.linie(Array.from({ length: 34 }, (_, k) => [303 + Math.cos(k * 2.4) * s.zw(5.4, 8.2), 60 + Math.sin(k * 2.4) * s.zw(3.4, 5.9)]), { gerade: false, dick: 0.4, wackel: 0.3 });

  // Der Bach kommt vom Berg her, verschwindet hinter dem Wald und läuft unter der Brücke durch
  const bach = streifen(s, [[216, 171], [202, 175], [190, 173], [179, 178], [168, 188]], (t) => 6 + 17 * t);
  for (let i = 4; i < bach.m.length - 2; i += 5) { const [x, y] = bach.m[i]; for (const dx of [-1.8, 1.7]) s.linie([[x + dx - 1.5, y + dx * 0.5], [x + dx - 0.5, y - 0.7 + dx * 0.5], [x + dx + 0.5, y + dx * 0.5], [x + dx + 1.5, y - 0.6 + dx * 0.5]], { gerade: false, dick: 0.3, wackel: 0.1 }); }

  // Die Straße: aus dem Dorf, über die Brücke, an den Waldrand
  const strasse = streifen(s, [[14.4, 205.6], [52, 200], [86, 199], [118, 193], [146, 187], [166, 184], [188, 187], [206, 195], [222, 198]], (t) => 10 - 4.5 * t);
  pflaster(s, strasse, { bis: 0.8 });

  bruecke(s);
  dorf(s);
  kutsche(s, 125, 189.5);
  wald(s);

  // Leere Bänder für Namen
  band(s, 75, 216.5, 56, 8.5, { schwung: 0.02, ende: 0.1, dick: 0.45 });
  band(s, 286, 216.5, 62, 8.5, { schwung: 0.02, ende: 0.1, dick: 0.45 });
  band(s, 292, 110, 46, 8.5, { schwung: 0.03, ende: 0.1, dick: 0.45 });

  // Titel auf einem großen Band
  band(s, 96, 47, 138, 25, { schwung: 0.035, ende: 0.1, dick: 0.8 });
  s.buchstaben(96 - wortBreite("Kuniberts Karte") * 1.25 / 2 + 1.4, 49.6, "Kuniberts Karte", { gross: 12.5 });
  s.text(28, 80, "Diese Karte gehört:", { gross: 5.4 });
  s.linie([[74, 80.6], [150, 80.6]], { dick: 0.4, wackel: 0.12, schritt: 12 });
  s.text(28, 90, "Die leeren Bänder sind für Namen. Wie heißt der Berg? Du entscheidest.", { gross: 4.4, kursiv: true });

  // Sieben Felder zum Malen
  s.text(22, 232.5, "Hat Kunibert heute etwas gefunden oder erlebt? Male es. Ist es ein Ort? Dann zeichne ihn auch oben in die Karte.", { gross: 5 });
  const breit = (376 - 6 * 5) / 7;
  for (let k = 0; k < 7; k++) {
    const x = 22 + k * (breit + 5), y = 236.5, h = 40;
    s.linie([[x, y], [x + breit, y], [x + breit, y + h], [x, y + h], [x, y]], { dick: 0.6, wackel: 0.28, schritt: 8 });
    s.text(x + 2.4, y + 5.6, `Tag ${k + 1}`, { gross: 4.6, fett: true });
  }
  rahmen(s, 10, 10, 400, 277);
  return alsSvg({ breite: 420, hoehe: 297, stift: s, titel: "Kuniberts Karte", beschreibung: "Eine gezeichnete Karte zum Ausmalen und Weitermalen: das Dorf mit dem Gasthaus, die steinerne Brücke, der Wald mit einem kleinen Haus und der Berg mit einem dunklen Fleck. Darunter sieben leere Felder für sieben Tage." });
}

/** Die steinerne Brücke über den Bach, von der Seite, die Straße läuft oben drüber. */
function bruecke(s) {
  const x0 = 143, x1 = 189, mitte = 166, oben = (x) => 184.5 - 5.5 * Math.sin(Math.PI * (x - x0) / (x1 - x0));
  const kante = Array.from({ length: 13 }, (_, i) => { const x = x0 + (x1 - x0) * i / 12; return [x, oben(x)]; });
  // hintere Brüstung
  s.linie(kante.map(([x, y]) => [x, y - 5.4]), { gerade: false, dick: 0.5, wackel: 0.15 });
  // Vorderseite mit zwei Bögen
  const unten = 201, b1 = bogen(155.4, 199, 7, 8.5, 180, 360, 8), b2 = bogen(176.6, 199, 7, 8.5, 180, 360, 8);
  for (const b of [b1, b2]) s.flaeche([[b[0][0], unten], ...b, [b.at(-1)[0], unten]]); // unter den Bögen ist nur Wasser zu sehen
  s.form([...kante, [x1, unten], [183.6, unten], ...b2.slice().reverse().map(([x, y]) => [x, y]), [169.6, unten], [162.4, unten], ...b1.slice().reverse(), [148.4, unten], [x0, unten]], { dick: 0.7, wackel: 0.16, schritt: 4 });
  // Steine um die Bögen
  for (const [mx, my] of [[155.4, 199], [176.6, 199]]) for (let w = 188; w <= 352; w += 20.5) { const c = Math.cos(w * Math.PI / 180), d = Math.sin(w * Math.PI / 180); s.linie([[mx + 7 * c, my + 8.5 * d], [mx + 9.4 * c, my + 11 * d]], { dick: 0.35, wackel: 0.08 }); }
  // Fugen
  for (const [x, y, l] of [[145, 189, 5], [150, 186.4, 6], [160, 185.5, 5], [163.5, 189.5, 5], [170, 185.4, 6], [181, 187.6, 5], [184, 192, 4], [144.5, 194, 3.2], [164, 194.5, 4]]) s.linie([[x, y], [x + l, y - 0.2]], { dick: 0.3, wackel: 0.12 });
  // vordere Brüstung: eine Reihe runder Decksteine
  for (let i = 0; i < 12; i++) { const x = x0 + 2 + (x1 - x0 - 4) * i / 11; s.form(bogen(x, oben(x) - 1.6, 2.15, 1.75, 0, 360, 8), { gerade: false, dick: 0.42, wackel: 0.12 }); }
  // Hinter der Brücke läuft der Bach nach vorn weiter und verliert sich
  s.linie(kurve([[148.6, 201.4], [144, 206], [134, 210], [129, 215]], 3), { gerade: false, dick: 0.5, wackel: 0.2 }).linie(kurve([[183.4, 201.4], [184, 206], [179, 210], [178, 215]], 3), { gerade: false, dick: 0.5, wackel: 0.2 });
  for (const [x, y] of [[152, 205], [164, 204.4], [175, 206], [146, 210.4], [159, 209.4], [170, 211.4], [151, 214.6], [163, 214.4]]) s.linie([[x - 2.6, y], [x - 0.9, y - 0.9], [x + 0.9, y], [x + 2.6, y - 0.8]], { gerade: false, dick: 0.32, wackel: 0.12 });
  // Wasser unter den Bögen
  for (const mx of [155.4, 176.6]) for (const dy of [-2.4, 0.2]) s.linie([[mx - 4, 199 + dy], [mx - 1.6, 198.2 + dy], [mx + 0.8, 199 + dy], [mx + 3.6, 198.2 + dy]], { gerade: false, dick: 0.3, wackel: 0.1 });
}

/** Das Dorf: kleine Häuser, davor groß das Gasthaus mit dem Dachzimmer. */
function dorf(s) {
  laubbaum(s, 30, 152, 20); laubbaum(s, 125, 163, 17);
  haus(s, 36, 153, 15, 9, { tuer: 0.32, schief: -0.8, schornstein: 1 });
  haus(s, 97, 148, 13, 8, { tuer: 0.7, schief: 0.9 });
  haus(s, 24, 172, 17, 10, { tuer: 0.68, schief: 0.6, schornstein: -1 });
  haus(s, 103, 171.5, 16, 9.5, { tuer: 0.3, schief: -0.7, schornstein: 1 });
  // Das Gasthaus. Das Dach sitzt ein wenig schief: Darunter ist der Balken, an dem sich Kunibert den Kopf stößt.
  const x = 50, y = 189, b = 44, h = 25, spitze = [x + b / 2 + 2.4, y - h - 29];
  s.form([[82, 142], [82, 124], [88, 124], [88, 150]], { dick: 0.55, wackel: 0.12 });
  s.linie([[81.2, 126.5], [88.8, 126.3]], { dick: 0.4 });
  rauch(s, 85, 122, 1.15);
  s.form([[x, y], [x, y - h], [x + b, y - h], [x + b, y]], { dick: 0.75 });
  const l = [x - 5, y - h + 2], r = [x + b + 5.4, y - h + 1];
  s.form([l, spitze, r], { dick: 0.9, wackel: 0.3 });
  const auf = (p, q, yy) => q[0] + (p[0] - q[0]) * ((yy - q[1]) / (p[1] - q[1]));
  ziegel(s, spitze[1] + 2, y - h + 1.5, (yy) => auf(l, spitze, yy), (yy) => auf(r, spitze, yy), { reihe: 3.5, breit: 3.5 });
  // Das kleine Fenster vom Dachzimmer
  s.form(bogen(x + b / 2 + 1.4, y - h - 9, 6.4, 6.6, 0, 360, 12), { gerade: false, dick: 0, wackel: 0 });
  fenster(s, x + b / 2 - 2.2, y - h - 11, 7.2, 7, { rundbogen: true });
  // Fachwerk, Fenster, Tür
  s.linie([[x, y - 12.5], [x + b, y - 12.2]], { dick: 0.5 });
  for (const [a, c] of [[x + 0.4, x + 8], [x + b - 0.4, x + b - 8]]) s.linie([[a, y - 12.6], [c, y - h + 0.6]], { dick: 0.42 });
  fenster(s, x + 11.5, y - h + 3.4, 5, 6, { laden: true }); fenster(s, x + b - 16.5, y - h + 3.4, 5, 6, { laden: true });
  fenster(s, x + 4.6, y - 9.6, 6, 5.4); fenster(s, x + b - 10.6, y - 9.6, 6, 5.4);
  s.form([[x + 17.6, y], [x + 17.6, y - 7], ...bogen(x + 22, y - 7, 4.4, 3.6, 180, 360, 7), [x + 26.4, y]], { dick: 0.6, wackel: 0.1, schritt: 3 });
  for (const dx of [20.6, 23.4]) s.linie([[x + dx, y - 0.4], [x + dx, y - 9.6]], { dick: 0.3, wackel: 0.08 });
  s.form([[x + 15.8, y + 1.6], [x + 28.2, y + 1.6], [x + 27.4, y], [x + 16.6, y]], { dick: 0.42, wackel: 0.1 });
  // Bank vor dem Haus
  s.linie([[x + 31, y - 1.6], [x + 41, y - 1.7]], { dick: 0.8 }).linie([[x + 32.4, y - 1.6], [x + 32.4, y + 1]], { dick: 0.5 }).linie([[x + 39.4, y - 1.6], [x + 39.4, y + 1]], { dick: 0.5 });
  // Das Schild über der Tür ist leer: Was darauf ist, malt das Kind
  s.linie([[x + b, y - 19], [x + b + 10, y - 19.4]], { dick: 0.7 }).linie([[x + b, y - 14.6], [x + b + 5, y - 19.2]], { dick: 0.4 });
  s.linie([[x + b + 3.4, y - 19], [x + b + 3.4, y - 17]], { dick: 0.35 }).linie([[x + b + 8.8, y - 19.2], [x + b + 8.8, y - 17]], { dick: 0.35 });
  s.form([[x + b + 1.8, y - 17], [x + b + 10.4, y - 17.2], [x + b + 10.2, y - 9.6], [x + b + 2, y - 9.4]], { dick: 0.6, wackel: 0.12 });
  for (const [gx, gy] of [[24, 178], [47, 192.5], [101, 187], [131, 182], [34, 213], [62, 209.5], [104, 207], [128, 204]]) gras(s, gx, gy, 0.95);
}

/** Die Kutsche steht auf der Straße, die Deichsel am Boden: Das Pferd ist vielleicht gerade beim Fressen. */
function kutsche(s, x, y) {
  s.form([[x - 9, y - 6], [x - 10.4, y - 15.6], [x - 7, y - 17.4], [x + 5.6, y - 17.4], [x + 8.4, y - 15.6], [x + 7.6, y - 6], [x + 4, y - 4.4], [x - 5.4, y - 4.4]], { dick: 0.62, wackel: 0.14 });
  s.linie([[x - 11.4, y - 15.8], [x + 9.4, y - 15.8]], { dick: 0.45 });
  fenster(s, x - 7.4, y - 13.8, 4.4, 4.6); s.form([[x - 1.6, y - 5], [x - 1.6, y - 13.8], [x + 4.8, y - 13.8], [x + 4.8, y - 5]], { dick: 0.4, wackel: 0.08 });
  s.linie([[x + 3.6, y - 9], [x + 3.7, y - 8.8]], { dick: 0.7, wackel: 0 });
  s.linie([[x + 8, y - 11], [x + 13, y - 10.6], [x + 13.2, y - 13.6]], { dick: 0.6 }).linie([[x + 9, y - 5], [x + 16.4, y - 1.2]], { dick: 0.6 });
  s.form([[x + 9.6, y - 16.4], [x + 11.8, y - 16.4], [x + 11.5, y - 13.6], [x + 9.9, y - 13.6]], { dick: 0.38, wackel: 0.06 });
  for (const [rx, r] of [[x - 6.4, 4.8], [x + 6.2, 3.9]]) {
    s.form(bogen(rx, y - r + 1.2, r, r, 0, 360, 12), { gerade: false, dick: 0.65, wackel: 0.1 });
    s.form(bogen(rx, y - r + 1.2, r * 0.8, r * 0.8, 0, 360, 11), { gerade: false, dick: 0.32, wackel: 0.08 });
    for (let w = 0; w < 180; w += 45) { const c = Math.cos((w + 12) * Math.PI / 180) * r * 0.8, d = Math.sin((w + 12) * Math.PI / 180) * r * 0.8; s.linie([[rx - c, y - r + 1.2 - d], [rx + c, y - r + 1.2 + d]], { dick: 0.3, wackel: 0.05, schritt: 9 }); }
    s.form(bogen(rx, y - r + 1.2, r * 0.2, r * 0.2, 0, 360, 6), { gerade: false, dick: 0.4, wackel: 0.03 });
  }
}

/** Der Wald: viele Bäume, darin eine Lichtung mit dem Haus der alten Frau und eine leere Lichtung zum Weitermalen. */
function wald(s) {
  const haelt = (x, y) => Math.hypot((x - 272) / 16, (y - 187) / 13) < 1 || (Math.abs(x - 272) < 15 && y > 186) // vor der Hütte steht kein Baum
    || Math.hypot((x - 340) / 24, (y - 188) / 12) < 1 || (Math.abs(x - 340) < 22 && y > 186) || (y > 201 && Math.abs(x - 286) < 42);
  const baeume = [];
  for (let reihe = 0; reihe < 6; reihe++) for (let k = 0; k < 24; k++) {
    const x = 212 + k * 7.7 + (reihe % 2) * 3.8 + s.zw(-1.6, 1.6), y = 170 + reihe * 7.6 + s.zw(-1.6, 1.6);
    if (x < 205 + Math.abs(reihe - 2) * 4 || x > 394 || y > 210 || haelt(x, y - 2) || (reihe === 3 && x < 226) || (reihe === 4 && x < 230)) continue;
    baeume.push({ x, y, h: s.zw(15, 21) + reihe * 0.5, laub: s.z() < 0.2 });
  }
  const huette = { x: 272, y: 191, huette: true };
  for (const b of [...baeume, huette].sort((p, q) => p.y - q.y)) {
    if (b.huette) {
      haus(s, 262, 191, 18, 9.5, { dach: 15, schief: 2.6, tuer: 0.3, schornstein: 1, qualm: 0.95 });
      s.linie([[258, 191.6], [283, 191.4]], { dick: 0.4 });
      for (const [hx, hy] of [[283.4, 191.2], [285.6, 191.6], [284.4, 189.4]]) s.form(bogen(hx, hy, 1.3, 1.1, 0, 360, 7), { gerade: false, dick: 0.36, wackel: 0.06 }); // Holzstapel
    } else (b.laub ? laubbaum : fichte)(s, b.x, b.y, b.h);
  }
  for (const [x, y] of [[328, 199], [345, 190], [354, 200], [262, 200], [283, 202], [335, 183]]) gras(s, x, y, 0.95);
}

// ---------- 2. Rollenkarten (A4 hoch) ----------

function schwert(s, x, y, f = 1) {
  const p = (a, b) => [x + a * f, y + b * f];
  s.form([p(-3.6, -14), p(-3.4, 24), p(0, 33), p(3.4, 24), p(3.6, -14)], { dick: 0.9, wackel: 0.18 });
  s.linie([p(0, -12), p(0, 26)], { dick: 0.45 });
  s.form([p(-15, -18.4), p(-16.5, -14.6), p(-14, -12.6), p(14, -12.6), p(16.5, -14.6), p(15, -18.4)], { dick: 0.9, wackel: 0.18 });
  s.form([p(-2.5, -18.4), p(-2.2, -31), p(2.2, -31), p(2.5, -18.4)], { dick: 0.8, wackel: 0.14 });
  for (const t of [-21, -24, -27, -30]) s.linie([p(-2.3, t + 1.4), p(2.3, t)], { dick: 0.42 });
  s.form(bogen(x, y - 34.6 * f, 4 * f, 3.8 * f, 0, 360, 10), { gerade: false, dick: 0.8, wackel: 0.12 });
  for (const [a, b, c, d] of [[8, 2, 13, -1], [8.5, 9, 14, 9], [8, 16, 13, 19]]) s.linie([p(a, b), p(c, d)], { dick: 0.5 }).linie([p(-a, b), p(-c, d)], { dick: 0.5 });
}
function schild(s, x, y, f = 1) {
  // Drei Kanten einzeln, damit alle Ecken gleich spitz bleiben: oben, rechts, links.
  const kontur = (k) => [[[-22, -26], [0, -31], [22, -26]], [[22, -26], [23, -2], [15, 17], [0, 31]], [[0, 31], [-15, 17], [-23, -2], [-22, -26]]].flatMap((kante) => kurve(kante, 5).slice(0, -1)).map(([a, b]) => [x + a * k * f, y + b * k * f]);
  s.form(kontur(1), { gerade: false, dick: 1, wackel: 0.12 });
  s.form(kontur(0.84), { gerade: false, dick: 0.5, wackel: 0.1 });
  for (const [a, b] of [[-20, -23], [20, -23], [-20.4, -2], [20.4, -2], [0, 27.6], [0, -28.4], [-12.6, 15.8], [12.6, 15.8]]) s.form(bogen(x + a * f, y + b * f, 1.1, 1.1, 0, 360, 7), { gerade: false, dick: 0.45, wackel: 0.05 });
}
function laterne(s, x, y, f = 1) {
  const p = (a, b) => [x + a * f, y + b * f];
  s.linie(bogen(x, y - 30 * f, 6 * f, 6 * f, 122, 418, 12), { gerade: false, dick: 0.8, wackel: 0.08 });
  s.form([p(-9, -18), p(-3.4, -25), p(3.4, -25), p(9, -18)], { dick: 0.85, wackel: 0.14 });
  s.form([p(-13.6, -14), p(-12, -18), p(12, -18), p(13.6, -14)], { dick: 0.85, wackel: 0.14 });
  s.form([p(-11, -14), p(-13, 19), p(13, 19), p(11, -14)], { dick: 0.9, wackel: 0.16 });
  s.linie([p(-5, -14), p(-6, 19)], { dick: 0.45 }).linie([p(5, -14), p(6, 19)], { dick: 0.45 });
  s.form([p(-15.4, 19), p(-15.4, 24), p(15.4, 24), p(15.4, 19)], { dick: 0.9, wackel: 0.14 });
  s.form(kurve([[0, -6], [3.6, 2], [3.9, 8], [0, 12.6], [-3.9, 8], [-3, 2.6], [0, -6]], 4).map(([a, b]) => p(a, b)), { gerade: false, dick: 0.75, wackel: 0.1 });
  s.form([p(-1.6, 12.4), p(-1.8, 19), p(1.8, 19), p(1.6, 12.4)], { dick: 0.5, wackel: 0.08 });
  for (let w = -52; w <= 232; w += 31.5) { if (w > 40 && w < 140) continue; const c = Math.cos(w * Math.PI / 180), d = Math.sin(w * Math.PI / 180); s.linie([p(20 * c, 2 + 24 * d), p(26 * c, 2 + 31 * d)], { dick: 0.5 }); }
}

function rollenkarten() {
  const s = new Stift(20261223);
  s.text(105, 17.5, "Hört ihr zusammen zu? Schneidet die Karten aus. Jeder nimmt eine.", { gross: 5, anker: "middle", fett: true });
  const karten = [
    { wort: "Schwert", bild: schwert, farbe: "rot", satz: ["Du gehst mutig voran."] },
    { wort: "Schild", bild: schild, farbe: "blau", satz: ["Du bist behutsam", "und beschützt andere."], dazu: "Auf den Schild passt dein eigenes Zeichen." },
    { wort: "Laterne", bild: laterne, farbe: "gelb", satz: ["Du siehst genau hin", "und fragst nach."] },
  ];
  karten.forEach((k, i) => {
    const y = 23 + i * 77, h = 74;
    s.roh(`<rect x="15" y="${y}" width="180" height="${h}" fill="none" stroke="#000" stroke-width="0.35" stroke-dasharray="3 2"/>`);
    s.linie([[19, y + 4], [191, y + 4], [191, y + h - 4], [19, y + h - 4], [19, y + 4]], { dick: 0.8, wackel: 0.22, schritt: 9 });
    k.bild(s, 54, y + h / 2 + (i === 0 ? 1.6 : i === 2 ? 4.5 : 0), i === 0 ? 0.82 : i === 1 ? 0.93 : 0.92);
    s.buchstaben(94, y + 30, k.wort, { gross: 15 });
    k.satz.forEach((z, n) => s.text(94, y + 43 + n * 7.4, z, { gross: 6.4 }));
    s.text(94, y + (k.dazu ? 60 : 62.5), `Die Taste leuchtet ${k.farbe}. Male die Karte so an.`, { gross: 4.3, kursiv: true });
    if (k.dazu) s.text(94, y + 65.6, k.dazu, { gross: 4.3, kursiv: true });
  });
  const y = 259.5;
  ["Die Wahl geht reihum: erst Schwert, dann Schild, dann Laterne, dann wieder von vorn.", "Wer dran ist, entscheidet und darf jede Taste drücken. Die anderen dürfen raten und helfen.", "Seid ihr zu zweit? Dann legt eine Karte weg. Seid ihr mehr als drei? Dann teilt euch eine.", "Zählt selbst mit, wer dran ist. Das Gerät weiß nicht, wie viele ihr seid."].forEach((z, i) => s.text(105, y + 6 + i * 6.6, z, { gross: 4.6, anker: "middle" }));
  return alsSvg({ breite: 210, hoehe: 297, stift: s, titel: "Rollenkarten: Schwert, Schild, Laterne", beschreibung: "Drei Karten zum Ausschneiden und Ausmalen, eine je Taste, mit einer Regel für mehrere Kinder." });
}

// ---------- 3. Kuniberts Merkzettel (A4 hoch) ----------

function merkzettel() {
  const s = new Stift(20261224);
  s.buchstaben(105 - wortBreite("Kuniberts Merkzettel") * 0.59 + 0.9, 33.5, "Kuniberts Merkzettel", { gross: 11.8 });
  s.text(105, 44.5, "Was hat Kunibert heute herausgefunden? Schreib es auf oder male es.", { gross: 4.5, anker: "middle" });
  const h = 30;
  for (let k = 0; k < 7; k++) {
    const y = 50 + k * (h + 1.9);
    // Ein Zettel, die Ecke unten rechts umgeknickt
    s.form([[20, y], [190, y], [190, y + h - 6], [184, y + h], [20, y + h]], { dick: 0.6, wackel: 0.22, schritt: 9 });
    s.linie([[190, y + h - 6], [184.6, y + h - 5.4], [184, y + h]], { dick: 0.45, wackel: 0.12 });
    s.text(24, y + 7.4, `Tag ${k + 1}`, { gross: 5.4, fett: true });
  }
  s.text(105, 280.6, "Raten ist erlaubt. Durchstreichen auch.", { gross: 4.4, anker: "middle", kursiv: true });
  rahmen(s, 10, 10, 190, 277);
  return alsSvg({ breite: 210, hoehe: 297, stift: s, titel: "Kuniberts Merkzettel", beschreibung: "Ein Blatt mit sieben leeren Zetteln, einer je Tag, zum Schreiben oder Malen." });
}

export const BLAETTER = { "karte.svg": karte, "rollenkarten.svg": rollenkarten, "merkzettel.svg": merkzettel };

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const i = process.argv.indexOf("--ziel"), ziel = i >= 0 ? process.argv[i + 1] : HIER;
  if (!ziel) { console.error("Nach --ziel fehlt der Ordner."); process.exit(1); }
  mkdirSync(ziel, { recursive: true });
  for (const [name, zeichne] of Object.entries(BLAETTER)) {
    const svg = zeichne();
    writeFileSync(join(ziel, name), svg);
    console.log(`${name}: ${Math.round(svg.length / 1024)} KB → ${join(ziel, name)}`);
  }
}
