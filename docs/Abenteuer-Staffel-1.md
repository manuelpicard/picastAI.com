# Staffel 1: Der Drache am Berg (Plan)

**Stand:** 29.11.2026. **Wort des Betreibers (29.11.2026, 12:04):** „Kinder sind klug. Es muss eine echte Herausforderung sein, den Drachen zu besiegen.“ Alles Weitere hier ist die Auslegung von Claude, vorläufig, bis der Betreiber sie ändert.

## Was „echte Herausforderung“ hier heißt

1. **Wissen statt Glück.** Alles, was Kunibert braucht, kann das Kind finden. Nichts hängt vom Zufall oder von schnellen Fingern ab. Wer zuhört, sich etwas merkt und nachdenkt, kommt weiter.
2. **Kein Tag bringt alles.** Ein Tag reicht für einen Ort. Wer zum Köhler geht, sieht den Berg heute nicht von innen.
3. **Entscheidungen haben Folgen, auch unbequeme.** Wer zu nah an den Rand kriecht, wird gesehen. Wer den Köhler vom Meiler wegholt, sieht den Stein, aber der Meiler fällt ein. Der Erzähler tadelt nie und nennt keine Taste falsch.
4. **Scheitern gehört dazu.** Ein Plan geht schief, Kunibert ruht sich aus und lernt etwas daraus. Es gibt kein „verloren“: Jeder Tag endet im Dachzimmer.
5. **Der Drache ist zu besiegen, aber schwer.** Am letzten Tag der Staffel kann Kunibert es versuchen. Fehlt ihm etwas oder entscheidet er unklug, muss er umkehren, und der Drache ist am Abend noch da. Dann kann das Kind es an einem neuen Tag wieder versuchen oder einen früheren Tag noch einmal anders erleben.
6. **Der Erzähler verrät nicht, was fehlt.** Hinweise stecken in der Geschichte (die graue Schuppe, der Satz der alten Frau, der Köhler).
7. **Besiegen heißt überlisten und vertreiben.** Niemand stirbt, auch der Drache nicht ([`Kunibert-Kanon.md`](Kunibert-Kanon.md)).

Das ändert die Regel vom 14.11.2026 („in keiner Folge gelingt der endgültige Sieg“) für die Abenteuer-Folgen: In den gewöhnlichen Tagen bleibt der Sieg fern. Am letzten Tag einer Staffel ist er möglich. Für den Live-Modus (ruht) gilt die alte Regel weiter.

## Das Rätsel der Staffel

Im Berg glüht ein Stein, so groß wie ein Laib Brot. Der Drache hütet ihn, und der Stein hält den Drachen warm. Ohne Wärme werden seine Schuppen grau und spröde, und sein Feuer geht aus. Wer den Stein aus dem Berg trägt, vertreibt den Drachen: Er muss fortfliegen und sich weit weg ein neues Feuer suchen.

Dafür braucht Kunibert vier Dinge. Für jedes gibt es mehrere Wege.

| Was | Wissen (Wort im Stand) | Woher bisher |
| --- | --- | --- |
| **Wann** hinein | `gezaehlt` (zwölf brüllen, dreißig still) | Tag 1 am Berg (Schild); Tag 2 am Spalt nach dem Scheitern |
| **Wo** hinein | `gang` (zehn Schritte, dann links); dazu `kreide`, `rauch` | Tag 1 am Berg; Tag 2 im Berg |
| **Was** holen | `glutstein`, und warum: `waerme` | Tag 2 im Berg, durch den Riss beim Köhler, beim Schmied |
| **Womit** tragen | `handschuhe`, `schuppenschild`, `flasche` mit `trank` | Tag 1 bei der alten Frau; Tag 2 beim Köhler oder beim Schmied |

Was es schwerer macht: `gesehen` (der Drache weiß vom zweiten Eingang). Was noch nichts bewirkt, aber später zählen soll: `pferd`, `mut`, `kratzer`, `feuer`, `wasser`.

## Die Tage

| Tag | Folge | Stand |
| --- | --- | --- |
| 1 | Die Schuppe auf der Brücke: Schuppe, alte Frau, zweiter Eingang | Entwurf (PR #161) |
| 2 | Was im Berg glüht: Spalt, Köhler oder Schmied | Entwurf (PR #162) |
| 3 | Bei der alten Frau: Was kann der Trank, und was will sie dafür. Wer `gesehen` wurde, findet den Spalt mit Felsen versperrt und braucht den Riss bei den Dohlen | offen |
| 4 | Helfer: Kutscher und Pferd, Köhler, Schmied. Wen bittet Kunibert, und um was | offen |
| 5 | Die Probe: Kunibert übt den Weg mit einem heißen Stein aus dem Meiler. Was er noch nicht kann, merkt er hier | offen |
| 6 | Der Tag, an dem der Berg kalt wird: der Versuch. Gelingt nur mit Wann, Wo, Was und Womit und mit klugen Entscheidungen im Berg | offen |

Die Tage 3 bis 6 sind ein Entwurf. Anzahl und Inhalt können sich beim Schreiben ändern.

**Spalte „Stand“ (seit 29.11.2026, Folgen-Werkstatt des Wochen-Autopiloten, [`autopilot/auftrag.md`](autopilot/auftrag.md), Abschnitt 6):** `offen` → `Entwurf (PR #n)` → `überarbeitet (PR #n)`. Ein Entwurf ist geschrieben und vor dem Merge lektoriert. Überarbeitet ist eine Folge nach der Hörprobe eines anderen Laufs, gemessen an [`Abenteuer-Messlatte.md`](Abenteuer-Messlatte.md). Der nächste Tag entsteht erst, wenn alle Tage davor überarbeitet sind. Auch eine überarbeitete Folge bleibt in ihrer Datei ein Entwurf (`"freigabe": "entwurf"`): Freigeben kann nur der Betreiber. Die Zeilen fangen mit der Nummer des Tages an; `ap.py lage` liest die Tabelle.

**Werkstatt:** ruht (seit 29.11.2026, 13:50: Die Folgen 001 und 002 sind in einem Chat neu gefasst worden, und diese Neufassung ist noch nicht im Repo. Bis sie gemergt ist, ändert kein Lauf eine Folge.)

In dieser Zeile steht `offen` oder `ruht (Grund)`. „Ruht“ heißt: Der Betreiber oder Claude im Chat arbeitet selbst an den Folgen. Dann macht kein Lauf des Autopiloten eine Station, und kein Lauf ändert `abenteuer/folgen/` oder `abenteuer/staffel-1.json`. Auf `offen` stellt nur Claude im Chat. Nach dem Merge der Neufassung: diese Zeile auf `offen`, den Punkt N1129-1150-b in der Arbeitsliste wieder auf `offen (Teil 2 von 12 erledigt, …)`, und in der Tabelle den PR der Neufassung bei Tag 1 und Tag 2 eintragen (`Entwurf (PR #n)`), damit die Hörprobe auf der neuen Fassung läuft.

## Vorrang

**Wort des Betreibers (29.11.2026, 13:01):** Das Wichtigste ist die Qualität der Abenteuer. Lieber wenige Folgen, die wirklich gut sind, als viele. Jede Folge wird nach dem Schreiben noch einmal laut gelesen und überarbeitet, bevor die nächste entsteht.

## Regeln für neue Folgen dieser Staffel

- Jede Folge stimmt auch für ein Kind, das an den Tagen davor wenig herausgefunden hat. Wissen öffnet Wege (Weiche), es ist nie Voraussetzung dafür, dass der Tag zu Ende geht.
- Mindestens eine Wahl je Folge führt an verschiedene Orte oder zu verschiedenen Begegnungen.
- Mindestens ein Weg je Folge enthält einen Rückschlag, aus dem Kunibert etwas lernt.
- Jede Wahl hat `ohne_wahl`: den ruhigsten Weg, wenn niemand drückt.
- Jedes neue Wort bekommt einen Satz in `abenteuer/staffel-1.json`.
- Kunibert ist für Jungen gedacht, ohne Altersgrenze (Wort des Betreibers, 29.11.2026, 12:49 und 13:00). Jede Folge bleibt so, dass ein Junge von etwa sechs Jahren sie allein hören kann, und so klug, dass Ältere nicht unterfordert sind. Die Folgen sprechen den Hörer nie mit seinem Geschlecht an und setzen niemanden herab.

## Nicht geprüft

- Ob jüngere Hörer (um sechs Jahre) die Hinweise finden, ob ältere sich gefordert fühlen und ob das Scheitern am letzten Tag sie anspornt oder entmutigt. Bis zur Rechtsprüfung testen nur Erwachsene.
- Ob sechs Tage die richtige Länge sind.

## Nächste Schritte

- **Betreiber:** Tag 2 durchspielen und sagen, ob die Schwierigkeit stimmt.
- **Claude:** erst die Tage 1 und 2 nach der Hörprobe überarbeiten, dann die Tage 3 bis 6 schreiben, einen nach dem anderen (Punkt N1129-1150-b der Arbeitsliste).
