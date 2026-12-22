# Druckvorlagen: die Welt zum Anfassen

**Stand:** 22.12.2026. Entwurf von Claude, vorläufig. Auftrag des Betreibers im Chat (22.12.2026, 11:13: „mach auch kreative Verbesserungen“). Grundlage: „Welt zum Anfassen“ in [`docs/Produkt-Richtung-C.md`](../../docs/Produkt-Richtung-C.md) und die Idee „Kuniberts Karte zum Weitermalen“ in [`docs/Ideen.md`](../../docs/Ideen.md).

Drei Blätter, die das Spiel vom Gerät weg an den Tisch holen. Alles ist schwarz auf weiß, zum Ausmalen. Nichts davon ist nötig, um die Geschichte zu hören.

| Blatt | Papier | Was das Kind damit tut |
| --- | --- | --- |
| [`karte.svg`](karte.svg) | A3 quer, geht auch auf A4 | Kuniberts Karte ausmalen und weitermalen: das Dorf mit dem Gasthaus, die steinerne Brücke, der Wald, der Berg. Drei leere Bänder sind für Namen, die sich das Kind ausdenkt. Unten ist für jeden Tag ein Feld |
| [`rollenkarten.svg`](rollenkarten.svg) | A4 hoch | Schwert, Schild und Laterne ausschneiden. Für mehrere Kinder: Die Wahl geht reihum. Zu zweit bleibt eine Karte liegen, ab vier teilen sich zwei eine |
| [`merkzettel.svg`](merkzettel.svg) | A4 hoch | Aufschreiben oder malen, was Kunibert neu weiß. Das hilft beim Rätseln: Was Kunibert an einem Tag lernt, kann Tage später zählen |

## Drucken

- **Fertige PDF-Dateien:** `node abenteuer/druck/pdf.mjs` legt sie in `abenteuer/druck/aus/` (die Karte in A3 und in A4). Das braucht das npm-Paket `playwright` mit Chromium. Es ist keine Abhängigkeit des Repos.
- **Ohne das Skript:** die SVG-Datei im Browser öffnen und drucken. Karte: Querformat. Bei einem A4-Drucker „an Seite anpassen“ wählen.
- Die Farben auf den Rollenkarten sind die der Tasten von Prototyp 2: Schwert rot, Schild blau, Laterne gelb.

## Regeln für diese Blätter

1. **Nichts verraten.** Auf den Blättern steht nur, was in den ersten Minuten von Tag 1 vorkommt. Alles andere findet das Kind beim Hören und malt es selbst dazu.
2. **Nichts festlegen, was der Kanon offen lässt** ([`docs/Kunibert-Kanon.md`](../../docs/Kunibert-Kanon.md), Abschnitt 4): keine Namen, keine Himmelsrichtung, kein Maßstab, kein Wappen.
3. **Keine Belohnung.** Die Felder sind zum Malen da, nicht zum Abhaken. Es gibt keine Sterne, keine Urkunde und nichts zu sammeln ([`docs/Kunibert-Versprechen.md`](../../docs/Kunibert-Versprechen.md)).
4. **Nichts versprechen, was das Gerät nicht tut.** Es zählt die Kinder nicht und weiß nicht, wer dran ist. Darum steht das auf den Rollenkarten.
5. **Eine Rolle sperrt keine Taste.** Wer dran ist, darf alle drei drücken.

`abenteuer/druck.test.mjs` (in `npm test`) prüft das, soweit ein Rechner es prüfen kann.

## Ändern

Die SVG-Dateien nicht von Hand ändern. `zeichne.mjs` ändern, dann `node abenteuer/druck/zeichne.mjs` (oder `npm run abenteuer:druck`). Der Zufall ist fest: Bei jedem Lauf entsteht dieselbe Zeichnung. `stift.mjs` macht die Linien wie von Hand und die Buchstaben zum Ausmalen; ein neuer Buchstabe kommt dort ins Alphabet.

## Nicht geprüft

- Auf Papier gedruckt hat die Blätter noch niemand. Geprüft sind nur die Bilder am Bildschirm.
- Ob die Linien für einen Sechsjährigen groß genug zum Ausmalen sind. Bis zur Rechtsprüfung testen nur Erwachsene.
- Ob die Reihum-Regel für mehrere Kinder Spaß macht.

## Nächste Schritte

- **Betreiber:** die Karte einmal ausdrucken und ansehen. Nichts davon eilt.
- **Claude:** wenn Staffel 2 fertig ist, prüfen, ob sie neue Orte braucht. Dann entsteht eine zweite Karte, diese hier bleibt.
