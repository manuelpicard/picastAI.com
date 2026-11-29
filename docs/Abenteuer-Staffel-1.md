# Staffel 1: Der Drache am Berg (Plan)

**Stand:** 30.11.2026, 00:01 (Tag 1 nach der Hörprobe überarbeitet, PR #179; die Folgen 001 und 002 sind am 29.11.2026 im Chat neu gefasst und lektoriert). **Wort des Betreibers (29.11.2026, 12:04):** „Kinder sind klug. Es muss eine echte Herausforderung sein, den Drachen zu besiegen.“ Alles Weitere hier ist die Auslegung von Claude, vorläufig, bis der Betreiber sie ändert.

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
| **Wann** hinein | `gezaehlt` (zwölf laut, dreißig leise); `ausflug` (in der Dämmerung fliegt er eine kurze Runde); `taub` (solange er brüllt, hört er nichts) | Tag 1 am Berg (Schild); Tag 2 am Spalt nach dem Scheitern; Tag 2 auf dem Felsvorsprung (Laterne) |
| **Wo** hinein und hinunter | `gang` (zehn Schritte, dann links); `abstieg` (Rampe aus Geröll); `seitengang` und `rauch` (ein zweites Loch); `kreide` (Rückweg auch ohne Licht) | Tag 1 am Berg; Tag 2 im Berg |
| **Was** holen und warum | `glutstein`; `waerme` (Stein und Drache halten einander warm); `sproede` (kalt zerbröselt eine Schuppe); `feuer` und `luft` (jedes Feuer will gehütet werden und braucht Luft) | Tag 2 im Berg, durch den Riss beim Köhler, beim Schmied |
| **Womit** tragen und schützen | `handschuhe`, `kasten` (Glutkasten), `schuppenschild`, `flasche` mit `trank` oder `zuheiss` | Tag 1 bei der alten Frau; Tag 2 beim Köhler oder beim Schmied |

Was es schwerer macht: `gesehen` (der Drache weiß vom zweiten Eingang), `schuld` (der Meiler des Köhlers ist eingefallen).

### Was jedes Wort später bewirken soll (Plan, vorläufig)

Jedes Wort, das eine Wahl bringt, soll an einem späteren Tag etwas ändern. Sonst hat die Wahl nichts bedeutet. `node abenteuer/pruefen.mjs` nennt die Wörter, nach denen noch keine Folge fragt.

| Wort | Wirkt schon | Soll später |
| --- | --- | --- |
| `mut` | Tag 1 Abend; Tag 2 beim Schmied (der Kutscher hat es erzählt) | Tag 4: Der Kutscher traut Kunibert etwas zu und kommt selbst mit bis zum Berg |
| `pferd` | Tag 1 Abend; Tag 2 auf dem Weg zum Köhler | Tag 4 und 6: Der Braune trägt etwas Heißes schnell vom Berg weg |
| `kratzer`, `loch` | Tag 1 am Spalt; Tag 2 auf der Flucht und am Abend (der kürzeste Weg zum Stein) | Tag 6: Durch den Spalt folgt der Drache nur langsam |
| `flasche` | Tag 2 beim Schmied (`trank`) | Tag 3: Die alte Frau nennt den Preis |
| `zuheiss` | Tag 2 beim Schmied (Kunibert weiß, wo er fragen muss) | Tag 3: Er kann das Fläschchen holen und weiß schon, wofür |
| `kreide` | Tag 2 im Gang und auf der Flucht | Tag 6: Rückweg im Rauch |
| `gezaehlt` | Tag 2: nur damit kommt er in den Berg | Tag 5 und 6 |
| `rauch` | Tag 2 am Spalt und beim Seitengang | Tag 3: zweiter Weg, wenn der Spalt versperrt ist |
| `gang`, `glutstein`, `waerme`, `taub`, `sproede`, `feuer`, `ausflug`, `handschuhe`, `schuppenschild`, `kasten`, `gesehen`, `schuld` | Tag 2 Abend | Tage 3 bis 6 (Zeile oben und Tabelle der Tage) |
| `luft` | Tag 2 Abend | Tag 5 und 6: Im geschlossenen Glutkasten glüht der Stein schwächer, und der Drache sieht sein Licht nicht mehr |
| `abstieg`, `seitengang`, `wasser`, `trank` | noch nirgends | `abstieg`: Tag 6, ohne ihn braucht Kunibert ein Seil (Helfer). `seitengang`: Tag 3 und 6, Ausweg. `wasser`: Tag 6, der Bach unter der steinernen Brücke. `trank`: Tag 3 und 6 |

Zwei Fäden, die über die Staffel laufen und am Ende zusammenkommen sollen:

- **Der Satz der alten Frau** („Wo er es verliert, da tut es ihm weh“) hat zwei Bedeutungen. Die erste findet Kunibert an Tag 1: der enge Spalt. Die zweite kommt später: Der Drache verliert Schuppen dort, wo er kalt wird.
- **Warum nicht einfach hineingehen, wenn er ausfliegt?** Tag 1 beginnt damit, dass der Drache früh am Morgen über das Dorf geflogen ist. Wer an Tag 2 bis zur Dämmerung wartet, sieht: Er fliegt nur eine kurze Runde und hat es eilig zurück. Das ist ein zweiter Weg für das Wann, mit eigener Gefahr.

## Die Tage

| Tag | Folge | Stand |
| --- | --- | --- |
| 1 | Die Schuppe auf der Brücke: Schuppe, alte Frau, zweiter Eingang. Erklärt die drei Tasten und das doppelte Drücken | überarbeitet (PR #179) |
| 2 | Was im Berg glüht: Spalt, Köhler oder Schmied. Wer nicht gezählt hat, scheitert am Spalt und hat danach drei Wege | Entwurf (PR #170) |
| 3 | Bei der alten Frau: Was kann der Trank, und was will sie dafür. Wer `gesehen` wurde, findet den Spalt mit Felsen versperrt und braucht das Loch bei den zwei Kiefern (`rauch`, `seitengang`). Der Riss bei den Dohlen ist nur zum Hineinsehen, eine Hand passt kaum hinein | offen |
| 4 | Helfer: Kutscher und Pferd, Köhler, Schmied. Wen bittet Kunibert, und um was. Wer beim Köhler in der `schuld` steht, muss sie erst wiedergutmachen | offen |
| 5 | Die Probe: Kunibert übt den Weg mit einem heißen Stein aus dem Meiler. Was er noch nicht kann, merkt er hier | offen |
| 6 | Der Tag, an dem der Berg kalt wird: der Versuch. Gelingt nur mit Wann, Wo, Was und Womit und mit klugen Entscheidungen im Berg | offen |

Die Tage 3 bis 6 sind ein Entwurf. Anzahl und Inhalt können sich beim Schreiben ändern.

**Spalte „Stand“ (seit 29.11.2026, Folgen-Werkstatt des Wochen-Autopiloten, [`autopilot/auftrag.md`](autopilot/auftrag.md), Abschnitt 6):** `offen` → `Entwurf (PR #n)` → `überarbeitet (PR #n)`. Ein Entwurf ist geschrieben und vor dem Merge lektoriert. Überarbeitet ist eine Folge nach der Hörprobe eines anderen Laufs, gemessen an [`Abenteuer-Messlatte.md`](Abenteuer-Messlatte.md). Der nächste Tag entsteht erst, wenn alle Tage davor überarbeitet sind. Auch eine überarbeitete Folge bleibt in ihrer Datei ein Entwurf (`"freigabe": "entwurf"`): Freigeben kann nur der Betreiber. Die Zeilen fangen mit der Nummer des Tages an; `ap.py lage` liest die Tabelle.

**Werkstatt:** offen (seit 29.11.2026, 14:13: Die Neufassung der Folgen 001 und 002 aus dem Chat ist mit PR #170 im Repo. Von 13:50 bis dahin ruhte die Werkstatt.)

In dieser Zeile steht `offen` oder `ruht (Grund)`. „Ruht“ heißt: Der Betreiber oder Claude im Chat arbeitet selbst an den Folgen. Dann macht kein Lauf des Autopiloten eine Station, und kein Lauf ändert `abenteuer/folgen/` oder `abenteuer/staffel-1.json`. Auf `offen` stellt nur Claude im Chat.

## Neufassung vom 29.11.2026 (Claude im Chat, vorläufig)

Die Folgen 001 und 002 sind am 29.11.2026 im Chat neu gefasst worden, gemessen an [`Abenteuer-Messlatte.md`](Abenteuer-Messlatte.md). Sie bleiben „Entwurf“: Die Hörprobe durch einen anderen Lauf steht aus. Ein Lektorat vor dem Merge hat es gegeben (ein zweiter Claude ohne Kenntnis der Absichten, alle Wege von Tag 2 und alle Zweige von Tag 1 im Wortlaut); seine neun Befunde und was daraus wurde, stehen in PR #170. Was sich geändert hat und warum:

- **Der Anfang erklärt, worum es geht.** Tag 1 sagt jetzt, wer Kunibert ist, wo der Drache wohnt und dass es mit dem Schwert voran dreimal nicht geklappt hat. Darum heißt das Schwert in diesem Spiel „mutig voran“ und nie „zuschlagen“.
- **Die Tasten werden einmal erklärt**, direkt vor der ersten Wahl.
- **Jede Taste bringt etwas Eigenes.** Vorher brachte der Schild im Wald nichts, und die Kreide am Berg war ohne Nutzen. Jetzt: Wer das Fläschchen höflich ablehnt, erfährt, wofür es ist, hat es aber nicht. Wer es nimmt, hat es, weiß aber nicht, was es kann, und es ist nicht geschenkt.
- **Kunibert rät nicht mehr von allein.** Vorher ging er an Tag 1 ohne Grund außen um den Berg. Jetzt folgt er einer Spur aus Schuppen, und wer vorher genau hingesehen oder nachgefragt hat, versteht früher, wohin sie führt.
- **Gefahr ist angekündigt.** Vor der Wahl am Felsvorsprung steht, dass der Rand mürbe ist. Wer trotzdem hinkriecht, sieht den Weg hinunter zum Stein, wird aber gesehen.
- **Wer scheitert, hat danach eine Wahl.** Ohne Zählen endete Tag 2 am Spalt nach einer einzigen Entscheidung. Jetzt gibt es danach drei Wege: im Dunkeln noch einmal hinein, zum Schmied, oder bis zur Dämmerung warten.
- **Keine Taste ist einfach die bessere.** Ein Test prüft für Tag 2, dass kein Weg ein anderer Weg mit Zugabe ist.
- **Das Brüllen hat einen Grund.** Zwölf lang bläst der Drache Feuer auf den Stein, dreißig lang ruht er. Wer zusieht, versteht das.
- **Ansagen ohne „mutig“.** Die Ansage nennt nur die Tat.
- **Aus dem Lektorat:** Der Drache fliegt an Tag 1 früh am Morgen, und die Schuppe ist auf der Brücke heiß und rot wie Kupfer, am Abend nur noch handwarm, am nächsten Morgen grau (vorher war sie nach einer Nacht auf der Brücke heiß und nach einer Nacht auf dem Fensterbrett kalt). Beim Köhler gelten alle drei Tasten; neu ist der Weg der Laterne (wo zieht der Meiler Luft, Wort `luft`), und den Köhler vom Meiler wegzuholen ist jetzt das Schwert. Beim Schmied baut der Schild den Schild und das Schwert den Glutkasten. Die Erklärung der Tasten sagt auch, was geschieht, wenn niemand drückt. Wer gesehen wurde, nimmt die Angst nicht mit an den Abendtisch.

## Hörprobe von Tag 1 (Lauf „Prüfen“, 29./30.11.2026, vorläufig)

Vier Hörer (Claude Opus, keine Kinder) haben je einen Weg von Tag 1 gehört: niemand drückt; Laterne, Schwert, Schwert; Schild, Laterne, Laterne; Schwert, Schild, Schwert. Sie bekamen nur den erzählten Text. Danach hat ein unabhängiger Leser die überarbeitete Fassung lektoriert. Einzelheiten stehen in PR #179.

- **Was trug:** Jeder Hörer hätte an mindestens einer Wahl gern anders gedrückt, am häufigsten beim Fläschchen. Kreide, Zählen, Rauch, Kratzer, das Fläschchen und die Hinweise der alten Frau hat jeder Hörer auf seinem Weg von selbst genannt. Das Brüllen fand niemand zu gruselig.
- **Was fehlte:** Das Vertrauen des Pferdes (Schild an der Brücke) nannte keiner der zwei Hörer dieses Wegs. Jetzt sagt der Kutscher: „Das macht er sonst bei keinem. Der vergisst dich nicht mehr.“
- **Was unklar war:** Drei von vier Hörern fragten, wo der Kutscher am Abend herkommt. Jetzt sagt er am Waldrand zu, am Abend wiederzukommen, und wartet dort.
- **Wörter:** Alle vier nannten dieselben schweren Wörter. Sie sind jetzt im Satz erklärt oder ersetzt („einen warmen Kanten“ wird abgeschnitten, „im Geröll, zwischen den losen Steinen“, „flimmerte vor Hitze“). „Geröll“, „Kiefern“ und „der Braune“ bleiben, weil Tag 2 sie braucht.
- **Sätze:** Was mehreren Hörern geschrieben klang, ist einfacher gesagt (die Münzen für den Kutscher; „Bei der alten Frau ging das fast jedem so“).
- **Aus dem Lektorat:** Die Schuppe auf der Brücke ist heiß, nicht warm. Vom Rauch am Spalt hört man schon vor der Wahl. Nach dem heißen Windstoß weiß Kunibert: Einfach hineinspazieren geht nicht, solange der Berg so heiß atmet. Die Ansagen heißen jetzt „Das Pferd hinter dem Schild an der Schuppe vorbeiführen“ und „Bis ganz an den Spalt gehen und mit Kreide ein Kreuz an den Fels malen“.
- **Bewusst gelassen:** Der Satz der alten Frau bleibt dunkel und kommt auf manchen Wegen dreimal vor; er ist ein Faden der Staffel, und die Hörer behielten ihn. Am Spalt erklärt der Erzähler weiter, woher die Kratzer kommen: Dort findet Kunibert die erste Bedeutung des Satzes.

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
- Ob die Erklärung der Tasten vor der ersten Wahl kurz genug ist. Tag 1 hat seit der Überarbeitung rund 1080 bis 1180 Wörter je Weg (geschätzt rund acht Minuten Vorlesen), Tag 2 rund 510 bis 670.
- Laut gelesen hat die Folgen noch kein Mensch. Die Hörprobe von Tag 1 ist gemacht, die von Tag 2 steht aus. Hörer und Lektorat waren Claude, kein Mensch und kein Kind.

## Nächste Schritte

- **Betreiber:** Tag 1 und Tag 2 durchspielen und sagen, was nicht nach Kunibert klingt und ob die Schwierigkeit stimmt. Tag 1 in der überarbeiteten Fassung: in PowerShell im Repo-Ordner nach `git pull` mit `node abenteuer/spielen.mjs --tag 1`. Die Probe-Seite zeigt Tag 1 noch in der Fassung von PR #170, bis sie neu gebaut ist.
- **Claude:** erst die Hörprobe von Tag 2 durch einen anderen Lauf, dann die Tage 3 bis 6 schreiben, einen nach dem anderen (Punkt N1129-1150-b der Arbeitsliste).
