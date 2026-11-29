# Abenteuer-Folgen (Richtung C, Stufe 1)

Hier liegen Kunibert-Folgen, bei denen das Kind mit drei Tasten mitentscheidet. Sie laufen ohne Netz, ohne Mikrofon und ohne Sprachmodell. Was das Produkt sein soll, steht in [`docs/Produkt-Richtung-C.md`](../docs/Produkt-Richtung-C.md).

## Ausprobieren

```bash
node abenteuer/pruefen.mjs                 # prüft die Staffel und alle Folgen
node abenteuer/spielen.mjs                 # den nächsten Tag als Text spielen: 1 Schwert, 2 Schild, 3 Laterne
node abenteuer/spielen.mjs --tag 1         # einen Tag noch einmal erleben (spätere Tage sind danach wieder offen)
node abenteuer/spielen.mjs --spieler 3     # mehrere Kinder: die Wahl geht reihum
node abenteuer/spielen.mjs --gute-nacht    # niemand drückt: Kunibert entscheidet selbst
node abenteuer/spielen.mjs --neu           # von vorn
```

Leere Eingabe heißt „niemand drückt“: Der Erzähler fragt einmal nach, dann entscheidet Kunibert selbst. Der Stand liegt in `abenteuer/stand.json` (nicht im Repo). Ton gibt es noch nicht (Punkt N1129-1150-a der Arbeitsliste).

## Die drei Tasten

| Taste | Bedeutung in jeder Folge |
| --- | --- |
| Schwert | mutig vorangehen. Nie: zuschlagen oder kämpfen |
| Schild | behutsam sein, jemanden schützen, abwarten |
| Laterne | genau hinsehen, nachfragen |

Keine Taste ist verboten, und der Erzähler tadelt nie. Aber jede Wahl hat Folgen: Mut kann zu forsch sein, Vorsicht kann etwas verpassen. Den Drachen zu besiegen soll eine echte Herausforderung sein (Wort des Betreibers, 29.11.2026). Wie, steht in [`docs/Abenteuer-Staffel-1.md`](../docs/Abenteuer-Staffel-1.md).

Spielen mehrere Kinder, bekommt jedes eine Rolle (wer das Schwert, das Schild oder die Laterne trägt). Der Erzähler ruft reihum eine Rolle auf; dieses Kind entscheidet und darf jede Taste drücken.

## Format einer Folge

Eine Folge ist eine JSON-Datei in `folgen/`: `id`, `titel`, `freigabe`, `start` und `knoten`. Jeder Knoten hat `text` (Absätze), wahlweise `merkt`, und genau eins von:

- `"weiter": "<Knoten>"`: Es geht ohne Taste weiter.
- `"frage"`, `"wahl"` und `"ohne_wahl"`: je Taste `sagt` (was die Taste hier bedeutet), `ziel` (nächster Knoten) und wahlweise `merkt`. `ohne_wahl` nennt die Taste, die gilt, wenn niemand drückt: den ruhigsten Weg.
- `"weiche": [{ "wenn": <Bedingung>, "ziel": "<Knoten>" }, …, { "ziel": "<Knoten>" }]`: Es geht ohne Taste weiter, je nachdem, was Kunibert weiß. Der letzte Weg hat keine Bedingung.
- `"ende": true`: Der Tag ist aus.

`merkt` (an einem Knoten oder an einer Taste) ist ein Wort oder eine Liste von Wörtern. Kunibert weiß es ab dann, auch an den nächsten Tagen. Ein Absatz kann `{ "wenn": <Bedingung>, "text": "…" }` sein; er wird nur erzählt, wenn die Bedingung gilt.

Eine Bedingung ist ein Wort oder eins von `{ "alle": […] }`, `{ "eins": […] }`, `{ "anzahl": 2, "von": […] }`, `{ "nicht": <Bedingung> }`.

## Staffel und Stand

`staffel-1.json` nennt die Folgen in der Reihenfolge der Tage und zu jedem Wort, das eine Folge merkt, einen Satz („Was Kunibert weiß“). Der Stand ist klein: je gespieltem Tag die Wörter, die Kunibert an diesem Tag gemerkt hat. Erlebt das Kind einen Tag noch einmal, ersetzt das neue Wissen das alte, und die Tage danach sind wieder offen. Im Stand steht nie etwas über das Kind.

## Regeln, die `pruefen.mjs` und die Tests festhalten

- Jeder Weg endet (kein Kreis), jeder Knoten ist erreichbar, jede Wahl hat mindestens zwei Tasten und ein `ohne_wahl`.
- Eine Folge nutzt nur Wissen, das am selben oder an einem früheren Tag gemerkt werden kann, und sie geht auch ohne jedes Vorwissen zu Ende.
- Eine Folge ist ein Tag. Das Ende fragt nicht nach ([`docs/Kunibert-Kanon.md`](../docs/Kunibert-Kanon.md), festgelegt am 14.11.2026).
- Kein Blut, kein Tod, keine Ziffern im Text (Zahlen ausschreiben, es wird vorgelesen).
- Der Erzähler erzählt von Kunibert. Das Gerät ist nicht Kunibert und spielt keinen Freund.

## Freigabe

`"freigabe": "entwurf"` heißt: von Claude geschrieben, von keinem Menschen freigegeben. Auf ein Gerät für Kinder kommen nur Folgen mit `"freigegeben"`. Das setzt nur der Betreiber, nachdem er die Folge gelesen oder gehört hat. Kein Lauf des Autopiloten setzt es.
