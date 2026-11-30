// Hält fest, was das Gerüst der Staffel verspricht (docs/Abenteuer-Staffel-1-Geruest.md).
// Rechnet alle Wege durch alle Tage: echte Folgen, wo es sie gibt, sonst das Gerüst aus abenteuer/geruest/.
import test from "node:test";
import assert from "node:assert/strict";
import { ladeTage, pruefeTage, rechne, tagWege } from "./geruest.mjs";
import { ladeStaffel, merkbar } from "./folge.mjs";

const tage = ladeTage();
const z = rechne(tage);

test("Gerüst und Folgen sind gültige Folgen (kein Kreis, alles erreichbar, jede Wahl mit ohne_wahl)", () => {
  assert.deepEqual(pruefeTage(tage), []);
  assert.equal(tage.length, 7);
  assert.deepEqual(tage.map((t) => t.nr), [1, 2, 3, 4, 5, 6, 7]);
});

test("Der Sieg ist erreichbar, auf vielen verschiedenen Wegen", () => {
  assert.ok(z.siegWege > 0);
  assert.ok(z.plaene.length >= 20, `nur ${z.plaene.length} Pläne gewinnen`);
});

test("Keine Sackgasse nach Tag 1 bis 6: Jeder Stand kann noch gewinnen", () => {
  for (const s of z.sackgassen) assert.equal(s.staendeTot, 0, `nach Tag ${s.nachTag}: ${s.staendeTot} Sackgassen, z. B. ${JSON.stringify(s.beispiel)}`);
});

test("Vor dem ersten Versuch muss niemand einen früheren Tag wiederholen", () => {
  assert.deepEqual(Object.keys(z.wiederholen), [String(z.versuchTag)]);
});

test("Nach einer Umkehr am ersten Versuch ist der Sieg am Tag danach immer möglich", () => {
  assert.equal(z.umkehrDannSieg, z.umkehr);
});

test("Der erste Versuch ist eine echte Probe: nicht immer gewinnbar, aber oft", () => {
  assert.ok(z.sofort / z.wegeVorVersuch >= 0.4 && z.sofort / z.wegeVorVersuch <= 0.85, `${(100 * z.sofort / z.wegeVorVersuch).toFixed(1)} %`);
});

test("Keine Taste ist einfach die beste: Immer dieselbe Taste gewinnt am ersten Versuch selten", () => {
  for (const [t, p] of Object.entries(z.eineTaste)) assert.ok(p <= 0.25, `${t}: ${(100 * p).toFixed(1)} %`);
});

test("Raten hilft wenig, und ohne Drücken gibt es keinen Sieg", () => {
  assert.equal(z.siegOhneDruecken, false);
  assert.ok(z.siegRaten <= 0.2, `Raten gewinnt (über beide Versuche) in ${(100 * z.siegRaten).toFixed(1)} %`);
  assert.ok(z.ratenVersuchstag.mittel <= 0.12, `Raten am ersten Versuch gewinnt in ${(100 * z.ratenVersuchstag.mittel).toFixed(1)} %`);
});

test("Kein Versuchstag hat mehr als fünf Wahlen auf einem Weg", () => {
  for (const [t, n] of Object.entries(z.wahlenHoechstens)) if (Number(t) >= z.versuchTag) assert.ok(n <= 5, `Tag ${t}: ${n} Wahlen`);
});

test("Jedes Wort wirkt an einem späteren Tag (Weiche oder Text)", () => {
  const ohne = z.woerter.filter((w) => !w.weiche.length && !w.text.length).map((w) => w.wort);
  assert.deepEqual(ohne, []);
});

test("Keine Wahl hat zwei Tasten mit demselben Ziel", () => {
  assert.deepEqual(z.gleicheZiele, []);
});

test("Jeder Tag endet auf jedem Weg, auch ohne Vorwissen", () => {
  for (const t of tage) assert.ok(tagWege(t.folge, []).length > 0, `Tag ${t.nr}`);
});

test("Beziehungen für die nächste Staffel (staffel.mitnehmen) kann man in Staffel 1 gewinnen", () => {
  const mit = ladeStaffel().mitnehmen ?? [];
  assert.ok(mit.length >= 2 && mit.length <= 3);
  const alle = new Set(tage.flatMap((t) => [...merkbar(t.folge)]));
  for (const w of mit) assert.ok(alle.has(w), `„${w}“ merkt kein Tag`);
});
