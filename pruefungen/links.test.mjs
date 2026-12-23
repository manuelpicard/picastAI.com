// Tests für die Link-Prüfung (pruefungen/links.mjs) und für die Liste der Tests in package.json.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { ROOT, imGitOrdner } from "./geheimnisse.mjs";
import { linkZiele, pfadImRepo, pruefeLinks, pruefeText } from "./links.mjs";

const skip = imGitOrdner() || process.env.CI ? false : "kein Git-Ordner";

test("alle Links in der Doku treffen eine Datei im Repo", { skip }, () => {
  const { anzahl, befunde } = pruefeLinks();
  assert.ok(anzahl > 30, `nur ${anzahl} Markdown-Dateien gefunden`);
  assert.deepEqual(befunde, []);
});

test("Links finden: Klammern im Namen, spitze Klammern, Titel, mehrere in einer Zeile", () => {
  const text = "[a](b.md) und [`c.md`](../c.md#teil)\n[d](<e f.md>) ![g](h(1).png \"Bild\")";
  assert.deepEqual(linkZiele(text), [
    { zeile: 1, ziel: "b.md" },
    { zeile: 1, ziel: "../c.md#teil" },
    { zeile: 2, ziel: "e f.md" },
    { zeile: 2, ziel: "h(1).png" },
  ]);
});

test("Code ist kein Link", () => {
  assert.deepEqual(linkZiele("```\n[a](weg.md)\n```\n`[b](weg.md)` und [c](da.md)"), [{ zeile: 4, ziel: "da.md" }]);
  assert.deepEqual(linkZiele("> ~~~\n> [a](weg.md)\n> ~~~\n[b](da.md)"), [{ zeile: 4, ziel: "da.md" }]);
  // Drei Striche in einem Block mit vier beenden ihn nicht.
  assert.deepEqual(linkZiele("````\n```\n[a](weg.md)\n````\n[b](da.md)"), [{ zeile: 5, ziel: "da.md" }]);
});

test("Ziele auflösen: Netz und Sprungmarken zählen nicht", () => {
  assert.equal(pfadImRepo("docs/a.md", "https://example.org/x.md"), null);
  assert.equal(pfadImRepo("docs/a.md", "mailto:a@example.org"), null);
  assert.equal(pfadImRepo("docs/a.md", "#abschnitt"), null);
  assert.equal(pfadImRepo("docs/a.md", "../README.md#teil"), "README.md");
  assert.equal(pfadImRepo("docs/a.md", "Ritter%20Kunibert.md"), "docs/Ritter Kunibert.md");
  assert.equal(pfadImRepo("docs/a.md", "100%.md"), "docs/100%.md");
});

test("ein Link ins Leere wird mit Datei und Zeile genannt", () => {
  const gibtEs = (p) => p === "docs/da.md";
  assert.deepEqual(pruefeText("docs/a.md", "[x](da.md)\n[y](Da.md)\n[z](weg.md#x)", gibtEs), ["docs/a.md:2: Da.md", "docs/a.md:3: weg.md#x"]);
});

// Eine Testdatei, die niemand aufruft, sieht grün aus und prüft nichts.
test("jede Testdatei steht in einem Skript von package.json", { skip }, () => {
  const git = spawnSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: ROOT, encoding: "utf8" });
  const tests = git.stdout.split("\0").filter((d) => /\.test\.(ts|mjs|js)$/.test(d) && fs.existsSync(path.join(ROOT, d)));
  assert.ok(tests.length > 40, `nur ${tests.length} Testdateien gefunden`);
  const skripte = Object.values(JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).scripts).join(" ").split(/\s+/);
  assert.deepEqual(tests.filter((t) => !skripte.includes(t)), []);
});
