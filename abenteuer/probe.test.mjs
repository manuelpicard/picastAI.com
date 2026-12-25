// Tests für die Probe-Seite (abenteuer/probe-vorlage.html): Das Skript der fertigen Seite läuft hier wirklich, mit einem
// kleinen Ersatz für den Browser (nur was die Seite braucht). Geprüft wird, was auf der Seite steht, gegen die Logik
// in folge.mjs. Ein echter Browser ist nicht nötig, darum läuft das in jedem npm test mit.
import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { baueProbe } from "./probe.mjs";
import { absaetzeMitTonImLauf, alleFolgen, beginne, behaltenWoerter, ladeFolge, ladeStaffel, leererStand, letzterVersuch, mitnehmenVor, nachfrage, schritt, SIEG, staffeln, staffelOrte, tagBeenden, TAKT, titelSatz, WARTEN } from "./folge.mjs";

const vorlage = readFileSync(new URL("./probe-vorlage.html", import.meta.url), "utf8");
const KNOPF = { [TAKT.frueh]: "takt-frueh", [TAKT.ziel]: "takt-ziel", [TAKT.weiter]: "takt-weiter" };

class Ding {
  constructor() { this.kinder = []; this.hoerer = {}; this.merkmale = {}; this.style = {}; this.hidden = false; this.className = ""; this.eigen = ""; this.innen = null; }
  get textContent() { return this.eigen + this.kinder.map((k) => (typeof k === "string" ? k : k.textContent)).join(""); }
  set textContent(t) { this.eigen = String(t); this.kinder = []; }
  get classList() {
    const ich = this, da = () => new Set(ich.className.split(/\s+/).filter(Boolean));
    const setze = (n, an) => { const s = da(); if (an) s.add(n); else s.delete(n); ich.className = [...s].join(" "); };
    return { add: (n) => setze(n, true), remove: (n) => setze(n, false), toggle: setze, contains: (n) => da().has(n) };
  }
  append(...k) { this.kinder.push(...k); }
  appendChild(k) { this.kinder.push(k); return k; }
  replaceChildren(...k) { this.eigen = ""; this.kinder = k; }
  setAttribute(n, w) { this.merkmale[n] = w; }
  querySelector() { return (this.innen ??= new Ding()); }
  addEventListener(art, f) { (this.hoerer[art] ??= []).push(f); }
  scrollIntoView() {}
  klick() { assert.ok(!this.hidden && !this.disabled, "der Knopf ist nicht zu sehen"); for (const f of this.hoerer.click ?? []) f({}); }
}

/** Startet die Seite. merker: der Speicher des Browsers (bleibt über ein Neuladen, wenn man ihn wieder mitgibt). */
function oeffne(html, merker = new Map()) {
  const da = new Map();
  for (const [, tag, id] of html.matchAll(/<(\w+)[^>]*\bid="([^"]+)"/g)) { const d = new Ding(); d.art = tag; da.set(id, d); }
  for (const [ganz, id] of html.matchAll(/<\w+[^>]*\bid="([^"]+)"[^>]*\bhidden\b[^>]*>/g)) if (ganz) da.get(id).hidden = true;
  const document = new Ding();
  document.getElementById = (id) => { assert.ok(da.has(id), `Die Seite hat kein Element „${id}“`); return da.get(id); };
  document.createElement = () => new Ding();
  const window = { scrollTo() {} };
  const localStorage = { getItem: (k) => merker.get(k) ?? null, setItem: (k, w) => merker.set(k, w) };
  const skript = /<script>([\s\S]*)<\/script>/.exec(html)[1];
  vm.runInNewContext(skript, { document, window, localStorage, matchMedia: () => ({ matches: true }), setTimeout, console });
  const el = document.getElementById;
  return { el, merker, zeilen: () => el("geschichte").kinder.map((k) => ({ text: k.textContent, klasse: k.className })), taste: (e) => { for (const f of document.hoerer.keydown) f(e); } };
}

function lade(n) {
  const orte = staffelOrte(n);
  const staffel = ladeStaffel(orte.staffel);
  const folgen = alleFolgen(orte.folgen).map(ladeFolge);
  return { n, staffel, folgen, davor: n > 1 ? ladeStaffel(staffelOrte(n - 1).staffel) : undefined };
}
const mitFolgen = () => staffeln().map(lade).filter((s) => s.folgen.length);
const baue = ({ n, staffel, folgen, davor }, fassung = "Test-Fassung") => baueProbe({ vorlage, staffel, folgen, fassung, nummer: n, davor });
/** Die erzählten Absätze (ohne Klangzeilen, Entscheidungen und Fragen). */
const erzaehlt = (seite) => seite.zeilen().filter((z) => z.klasse === "neu").map((z) => z.text);

test("Kopf, Tagesansage und Freigabe stehen auf der Seite, wie sie in den Daten stehen", () => {
  for (const s of mitFolgen()) {
    const erste = s.folgen.find((f) => f.id === s.staffel.folgen[0]);
    for (const freigabe of ["freigegeben", "entwurf"]) {
      const seite = oeffne(baue({ ...s, folgen: s.folgen.map((f) => (f === erste ? { ...f, freigabe } : f)) }));
      assert.equal(seite.el("freigabe").textContent, freigabe === "freigegeben" ? "Dieser Tag ist freigegeben." : "Dieser Tag ist ein Entwurf, nicht freigegeben.");
      assert.equal(seite.el("reihe").textContent, ["Ritter Kunibert", `Staffel ${s.n}`, s.staffel.titel].filter(Boolean).join(" · "));
      assert.equal(seite.el("titel").textContent, `Tag 1: ${erste.titel}`);
      assert.equal(erzaehlt(seite)[0], titelSatz(s.staffel, erste));
      assert.equal(seite.el("fassung").textContent, "Test-Fassung");
    }
  }
});

test("jede Staffel lässt sich auf der Seite durchspielen und erzählt dasselbe wie folge.mjs", () => {
  let z = 7;
  const wuerfel = (n) => { z = (Math.imul(z, 1664525) + 1013904223) >>> 0; return Math.floor((z / 2 ** 32) * n); };
  let gelernt = 0;
  for (const s of mitFolgen()) for (let runde = 0; runde < 4; runde++) {
    const seite = oeffne(baue(s));
    const versuch = letzterVersuch(s.staffel, s.folgen);
    const behalten = behaltenWoerter(s.folgen, versuch);
    let stand = leererStand();
    const weiss = new Set();
    const moegliches = [...mitnehmenVor(s.n)].sort(); // in dieser Reihenfolge stehen die Kästchen da
    for (const w of moegliches) if (wuerfel(2)) weiss.add(w);
    seite.el("davor-liste").kinder.forEach((zeile, i) => {
      const kasten = zeile.kinder[0].kinder[0];
      kasten.checked = weiss.has(moegliches[i]);
      for (const f of kasten.hoerer.change) f({});
    });
    s.staffel.folgen.forEach((id, i) => {
      const folge = s.folgen.find((f) => f.id === id);
      const lauf = beginne(folge, weiss);
      const soll = [titelSatz(s.staffel, folge)].filter(Boolean);
      for (;;) {
        const k = folge.knoten[lauf.name];
        soll.push(...absaetzeMitTonImLauf(lauf).map((a) => a.text));
        if (k.ende) break;
        if (k.takt) {
          assert.equal(seite.el("frage").textContent, k.takt.frage);
          assert.ok(seite.el("wahl-hinweis").hidden && seite.el("niemand").hidden && !seite.el("takt").hidden);
          soll.push(...[["vorher", k.takt.vorher], ["Fenster", k.takt.fenster]].map(([art, a]) => `${typeof a === "string" ? a : a.text} (${art})`));
          const t = Object.values(TAKT)[wuerfel(3)];
          seite.el(KNOPF[t]).klick();
          schritt(lauf, t);
        } else if (k.wahl) {
          assert.equal(seite.el("frage").textContent, k.frage);
          assert.ok(!seite.el("wahl-hinweis").hidden && seite.el("takt").hidden);
          const moeglich = [...Object.keys(k.wahl), undefined];
          const t = moeglich[wuerfel(moeglich.length)];
          if (t) { seite.el(`t-${t}`).klick(); seite.el(`t-${t}`).klick(); schritt(lauf, t); } else {
            seite.el("niemand").klick();
            assert.ok(seite.el("frage").textContent.startsWith(nachfrage(k)));
            seite.el("niemand").klick();
            if (!k.warten) soll.push("Kunibert überlegte einen Moment. Dann entschied er selbst.");
            schritt(lauf, k.warten ? WARTEN : undefined, { ohneWahl: true });
          }
        } else schritt(lauf);
      }
      assert.deepEqual(erzaehlt(seite), soll, `${id}: ${lauf.tasten.join(",")}`);
      assert.ok(!seite.el("ende").hidden && seite.el("wahl").hidden);
      for (const w of lauf.heute) weiss.add(w);
      if (id === versuch && ![...lauf.heute, ...Object.values(stand.tage).flat()].includes(SIEG) && behalten.some((w) => lauf.heute.has(w))) gelernt++;
      stand = tagBeenden(stand, lauf, { versuch, behalten });
      const [roh] = seite.merker.values();
      assert.deepEqual(Object.fromEntries(Object.entries(JSON.parse(roh).tage).map(([k, v]) => [k, [...v].sort()])), stand.tage, `Stand nach ${id}`);
      if (i + 1 < s.staffel.folgen.length) seite.el("weiter-tag").klick();
    });
  }
  assert.ok(gelernt > 0, "mindestens einmal endet der letzte Tag ohne Sieg, und Kunibert behält etwas (Karte Format 12)");
});

test("beginnt ein Tag mitten im Takt neu, ist die nächste Wahl wieder vollständig", () => {
  // Eine kleine Folge: erst eine Wahl, dann der Takt. Ihren Takt leiht sie sich von einer echten Folge.
  const s = mitFolgen().find((x) => x.folgen.some((f) => Object.values(f.knoten).some((k) => k.takt)));
  const takt = s.folgen.flatMap((f) => Object.values(f.knoten)).find((k) => k.takt).takt;
  const ende = (satz) => ({ text: [satz], ende: true });
  const folge = {
    ...s.folgen[0], start: "a", knoten: {
      a: { text: ["Los."], frage: "Was nun?", wahl: { schwert: { sagt: "Vor.", ziel: "t" }, schild: { sagt: "Halt.", ziel: "t" } }, ohne_wahl: "schwert", warten: { ziel: "w" } },
      t: { text: ["Achtung."], takt: { ...takt, frueh: "x", ziel: "y" }, weiter: "z" },
      w: { text: ["Nichts geschah."], weiter: "t" },
      x: ende("Zu früh."), y: ende("Getroffen."), z: ende("Vorbei."),
    },
  };
  const { rueckblick: _, ...staffel } = s.staffel;
  const seite = oeffne(baue({ ...s, folgen: [folge], staffel: { ...staffel, folgen: [folge.id] } }));
  seite.el("s2").klick();
  assert.ok(!seite.el("dran").hidden, "bei zwei Kindern steht da, wer entscheidet");
  seite.el("t-schwert").klick(); seite.el("t-schwert").klick();
  assert.ok(!seite.el("takt").hidden && seite.el("dran").hidden);
  seite.el("s3").klick();
  assert.ok(seite.el("dran").hidden, "im Takt entscheidet kein bestimmtes Kind");
  seite.el("gute-nacht").klick(); // beginnt den Tag neu
  seite.el("gute-nacht").klick();
  assert.ok(seite.el("takt").hidden && !seite.el("niemand").hidden && !seite.el("wahl-hinweis").hidden && !seite.el("dran").hidden);
  // Eine gehaltene Taste der Tastatur ist ein Druck, nicht Ansage und Entscheidung zugleich.
  seite.taste({ key: "1" }); seite.taste({ key: "1", repeat: true });
  assert.ok(seite.el("takt").hidden && !seite.el("wahl").hidden);
  seite.taste({ key: "1" });
  assert.ok(!seite.el("takt").hidden);
});

test("der Stand bleibt je Staffel und nur für dieselbe Fassung; was mitgebracht ist, bleibt auch", () => {
  const alle = mitFolgen();
  const merker = new Map();
  for (const s of alle) {
    const seite = oeffne(baue(s), merker);
    seite.el("gute-nacht").klick(); // Gute Nacht: der Tag läuft von selbst bis zum Ende
    assert.ok(!seite.el("ende").hidden);
  }
  assert.equal(merker.size, alle.length);
  for (const s of alle) {
    assert.match(oeffne(baue(s), merker).el("titel").textContent, s.staffel.folgen.length > 1 ? /^Tag 2: / : /^Tag 1: /);
    assert.match(oeffne(baue(s, "andere"), new Map(merker)).el("titel").textContent, /^Tag 1: /);
  }
  const zweite = alle.find((s) => mitnehmenVor(s.n).length);
  if (!zweite) return;
  const kasten = (seite) => seite.el("davor-liste").kinder[0].kinder[0].kinder[0];
  const seite = oeffne(baue(zweite), merker);
  assert.ok(!kasten(seite).checked);
  kasten(seite).checked = true;
  for (const f of kasten(seite).hoerer.change) f({});
  seite.el("neu").klick();
  const neu = oeffne(baue(zweite), merker);
  assert.ok(kasten(neu).checked);
  assert.match(neu.el("titel").textContent, /^Tag 1: /);
});
