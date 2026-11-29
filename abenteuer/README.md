# Abenteuer-Folgen (Richtung C, Stufe 1)

Hier liegen Kunibert-Folgen, bei denen das Kind mit drei Tasten mitentscheidet. Sie laufen ohne Netz, ohne Mikrofon und ohne Sprachmodell. Was das Produkt sein soll, steht in [`docs/Produkt-Richtung-C.md`](../docs/Produkt-Richtung-C.md).

## Ausprobieren

```bash
node abenteuer/pruefen.mjs                 # prüft alle Folgen, je Folge eine Zeile
node abenteuer/spielen.mjs                 # erste Folge als Text durchspielen: 1 Schwert, 2 Schild, 3 Laterne
node abenteuer/spielen.mjs --spieler 3     # mehrere Kinder: die Wahl geht reihum
```

Ton gibt es noch nicht (Punkt N1129-1150-a der Arbeitsliste).

## Die drei Tasten

| Taste | Bedeutung in jeder Folge |
| --- | --- |
| Schwert | mutig vorangehen. Nie: zuschlagen oder kämpfen |
| Schild | behutsam sein, jemanden schützen, abwarten |
| Laterne | genau hinsehen, nachfragen |

Keine Taste ist „falsch“. Jede führt zu einem anderen Stück Geschichte, und alle Wege enden am Abend im Dachzimmer.

Spielen mehrere Kinder, bekommt jedes eine Rolle (wer das Schwert, das Schild oder die Laterne trägt). Der Erzähler ruft reihum eine Rolle auf; dieses Kind entscheidet und darf jede Taste drücken.

## Format einer Folge

Eine Folge ist eine JSON-Datei in `folgen/`: `id`, `titel`, `freigabe`, `start` und `knoten`. Jeder Knoten hat `text` (Absätze) und genau eins von:

- `"weiter": "<Knoten>"`: Es geht ohne Taste weiter.
- `"frage"` und `"wahl"`: je Taste `sagt` (was die Taste hier bedeutet), `ziel` (nächster Knoten) und wahlweise `merkt` (ein Wort, das sich das Gerät bis zum Ende der Folge merkt).
- `"ende": true`: Die Folge ist aus.

Ein Absatz kann `{ "wenn": "<gemerktes Wort>", "text": "…" }` sein. Er wird nur erzählt, wenn das Wort gemerkt wurde. So klingt der Abend je nach Weg ein wenig anders, ohne dass die Folge in viele Enden zerfällt.

## Regeln, die `pruefen.mjs` und die Tests festhalten

- Jeder Weg endet (kein Kreis), jeder Knoten ist erreichbar, jede Wahl hat mindestens zwei Tasten.
- Eine Folge ist ein Tag. Das Ende fragt nicht nach ([`docs/Kunibert-Kanon.md`](../docs/Kunibert-Kanon.md), festgelegt am 14.11.2026).
- Kein Blut, kein Tod, keine Ziffern im Text (Zahlen ausschreiben, es wird vorgelesen).
- Der Erzähler erzählt von Kunibert. Das Gerät ist nicht Kunibert und spielt keinen Freund.

## Freigabe

`"freigabe": "entwurf"` heißt: von Claude geschrieben, von keinem Menschen freigegeben. Auf ein Gerät für Kinder kommen nur Folgen mit `"freigegeben"`. Das setzt nur der Betreiber, nachdem er die Folge gelesen oder gehört hat. Kein Lauf des Autopiloten setzt es.
