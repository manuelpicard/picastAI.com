# Staffel 1: Der Drache am Berg (Plan)

**Stand:** 01.12.2026, 01:00 (Tag 1 ist nach der zweiten Hörprobe überarbeitet, diesmal mit den Wegen des Abwartens, PR #206. Tag 2 steht weiter auf „Entwurf“, bis seine Wege des Abwartens gehört sind. Davor, 30.11.2026, 17:50: Abwarten als vierte Wahl, Idee des Betreibers: Jede Wahl hat einen eigenen Weg, wenn niemand drückt, PR #203. Gerüst für alle sieben Tage: [`Abenteuer-Staffel-1-Geruest.md`](Abenteuer-Staffel-1-Geruest.md), durchgerechnet mit `node abenteuer/geruest.mjs`. Die Folgen 001 und 002 sind am 29.11.2026 im Chat neu gefasst und lektoriert, PR #170; die erste Hörprobe von Tag 1 war PR #179.) **Wort des Betreibers (29.11.2026, 12:04):** „Kinder sind klug. Es muss eine echte Herausforderung sein, den Drachen zu besiegen.“ Alles Weitere hier ist die Auslegung von Claude, vorläufig, bis der Betreiber sie ändert.

## Was „echte Herausforderung“ hier heißt

1. **Wissen statt Glück.** Alles, was Kunibert braucht, kann das Kind finden. Nichts hängt vom Zufall oder von schnellen Fingern ab. Wer zuhört, sich etwas merkt und nachdenkt, kommt weiter.
2. **Kein Tag bringt alles.** Ein Tag reicht für einen Ort. Wer zum Köhler geht, sieht den Berg heute nicht von innen.
3. **Entscheidungen haben Folgen, auch unbequeme.** Wer zu nah an den Rand kriecht, wird gesehen. Wer den Köhler vom Meiler wegholt, sieht den Stein, aber der Meiler fällt ein. Der Erzähler tadelt nie und nennt keine Taste falsch.
4. **Scheitern gehört dazu.** Ein Plan geht schief, Kunibert ruht sich aus und lernt etwas daraus. Es gibt kein „verloren“: Jeder Tag endet im Dachzimmer.
5. **Der Drache ist zu besiegen, aber schwer.** An Tag 6 versucht Kunibert es. Fehlt ihm etwas oder entscheidet er unklug, muss er umkehren, und der Drache ist am Abend noch da. Am Abend und am nächsten Morgen helfen ihm andere mit dem, was gefehlt hat, und an Tag 7 versucht er es noch einmal (seit 30.11.2026, Gerüst: [`Abenteuer-Staffel-1-Geruest.md`](Abenteuer-Staffel-1-Geruest.md)).
6. **Der Erzähler verrät nicht, was fehlt.** Hinweise stecken in der Geschichte (die graue Schuppe, der Satz der alten Frau, der Köhler).
7. **Besiegen heißt überlisten und vertreiben.** Niemand stirbt, auch der Drache nicht ([`Kunibert-Kanon.md`](Kunibert-Kanon.md)).

Das ändert die Regel vom 14.11.2026 („in keiner Folge gelingt der endgültige Sieg“) für die Abenteuer-Folgen: In den gewöhnlichen Tagen bleibt der Sieg fern. An den letzten Tagen einer Staffel ist er möglich (Staffel 1: Tag 6, nach einer Umkehr Tag 7). Für den Live-Modus (ruht) gilt die alte Regel weiter.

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

### Was jedes Wort später bewirken soll

Steht seit 30.11.2026 im Gerüst: [`Abenteuer-Staffel-1-Geruest.md`](Abenteuer-Staffel-1-Geruest.md), Abschnitt „Das Rätsel“ und „Die Tage“. Ob jedes Wort an einem späteren Tag wirkt, rechnet `node abenteuer/geruest.mjs` nach. Die Tabelle, die hier bis zum 30.11.2026 stand, ist durch das Gerüst ersetzt; wo sie abweicht, gilt das Gerüst (zum Beispiel wartet der Kutscher an Tag 6 am Waldrand, statt an Tag 4 mitzukommen).

Zwei Fäden, die über die Staffel laufen und am Ende zusammenkommen sollen:

- **Der Satz der alten Frau** („Wo er es verliert, da tut es ihm weh“) hat zwei Bedeutungen. Die erste findet Kunibert an Tag 1: der enge Spalt. Die zweite kommt später: Der Drache verliert Schuppen dort, wo er kalt wird.
- **Warum nicht einfach hineingehen, wenn er ausfliegt?** Tag 1 beginnt damit, dass der Drache früh am Morgen über das Dorf geflogen ist. Wer an Tag 1 am Berg abwartet (keine Taste) oder an Tag 2 bis zur Dämmerung wartet, sieht: Er fliegt nur eine kurze Runde und hat es eilig zurück. Das ist ein zweiter Weg für das Wann, mit eigener Gefahr.
- **Abwarten** (seit 30.11.2026, Idee des Betreibers): Drückt niemand, wartet Kunibert ab. Die alte Frau sagt dazu den Satz, der am großen Tag zählt: Klug ist Warten nur, wenn man weiß, worauf. Am großen Tag ist es das Brüllen.

## Die Tage

| Tag | Folge | Stand |
| --- | --- | --- |
| 1 | Die Schuppe auf der Brücke: Schuppe, alte Frau, zweiter Eingang. Erklärt die drei Tasten, das doppelte Drücken und das Abwarten | überarbeitet (PR #206), **freigegeben** (Wort des Betreibers, 01.12.2026, 12:19; Sätze für Nachfrage und Gute Nacht mit PR #216, freigegeben 13:53) |
| 2 | Was im Berg glüht: Spalt, Köhler oder Schmied. Wer nicht gezählt hat, scheitert am Spalt und hat danach drei Wege | Entwurf (PR #203) |
| 3 | Kiefern, Dohlen und das Grüne: drei neue Orte (das Loch bei den Kiefern, der Riss bei den Dohlen, die alte Frau und ihr Preis). Wer `gesehen` wurde, findet den Spalt versperrt. Gerüst: `abenteuer/geruest/003-kiefern-dohlen-und-das-gruene.json` | offen |
| 4 | Wer hilft? Kutscher, Köhler oder Schmied, je um eine Sache. Wer beim Köhler in der `schuld` steht, baut erst den Meiler mit auf. Gerüst: `abenteuer/geruest/004-wer-hilft.json` | offen |
| 5 | Die Probe: Weg, Tragen oder Zeit. Was fehlt, zeigt sich bei der Probe und kommt dazu, eins davon. Gerüst: `abenteuer/geruest/005-die-probe.json` | offen |
| 6 | Der Tag, an dem der Berg kalt wird: der erste Versuch, drei bis fünf Fragen. Gelingt nur mit Wann, Wo, Was und Womit und mit klugen Entscheidungen im Berg. Gerüst: `abenteuer/geruest/006-der-tag-an-dem-der-berg-kalt-wird.json` | offen |
| 7 | Noch einmal zum Berg, oder: Der Morgen danach. Nach einer Umkehr der zweite Versuch, mit Hilfe aus dem Dorf; nach einem Sieg der Morgen mit dem Hahn und dem Preis der alten Frau. Gerüst: `abenteuer/geruest/007-noch-einmal-zum-berg.json` | offen |

Für die Tage 3 bis 6 gilt das Gerüst ([`Abenteuer-Staffel-1-Geruest.md`](Abenteuer-Staffel-1-Geruest.md)). Wer beim Schreiben davon abweichen will, ändert zuerst das Gerüst und zeigt mit `node abenteuer/geruest.mjs`, dass die Zahlen halten.

**Spalte „Stand“ (seit 29.11.2026, Folgen-Werkstatt des Wochen-Autopiloten, [`autopilot/auftrag.md`](autopilot/auftrag.md), Abschnitt 6):** `offen` → `Entwurf (PR #n)` → `überarbeitet (PR #n)`. Ein Entwurf ist geschrieben und vor dem Merge lektoriert. Überarbeitet ist eine Folge nach der Hörprobe eines anderen Laufs, gemessen an [`Abenteuer-Messlatte.md`](Abenteuer-Messlatte.md). Der nächste Tag entsteht erst, wenn alle Tage davor überarbeitet sind. Auch eine überarbeitete Folge bleibt in ihrer Datei ein Entwurf (`"freigabe": "entwurf"`): Freigeben kann nur der Betreiber. Gibt er eine Folge frei, steht es hinter ihrem Stand („…, freigegeben (Wort des Betreibers, Datum)“), und Claude setzt im Chat `"freigabe": "freigegeben"`. Eine freigegebene Folge ändert danach niemand nebenbei: Jede Änderung an dem, was Kinder hören, ist ein eigener PR, der auf das Wort des Betreibers wartet. Die Zeilen fangen mit der Nummer des Tages an; `ap.py lage` liest die Tabelle.

Großer Bogen über vier Staffeln (seit 30.11.2026): [`Kunibert-Bogen.md`](Kunibert-Bogen.md).

**Werkstatt:** offen (seit 30.11.2026, 11:45: Der Betreiber hat Gerüst und Auftrag Fassung 7 gutgeheißen. Davor ruhte sie am 30.11.2026, während Claude im Chat das Gerüst baute.)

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

Vier Hörer (Claude Opus, keine Kinder) haben je einen Weg von Tag 1 gehört: niemand drückt (damals der Weg Schild, Schild, Schild; das Abwarten gab es noch nicht); Laterne, Schwert, Schwert; Schild, Laterne, Laterne; Schwert, Schild, Schwert. Sie bekamen nur den erzählten Text. Danach hat ein unabhängiger Leser die überarbeitete Fassung lektoriert. Einzelheiten stehen in PR #179.

- **Was trug:** Jeder Hörer hätte an mindestens einer Wahl gern anders gedrückt, am häufigsten beim Fläschchen. Kreide, Zählen, Rauch, Kratzer, das Fläschchen und die Hinweise der alten Frau hat jeder Hörer auf seinem Weg von selbst genannt. Das Brüllen fand niemand zu gruselig.
- **Was fehlte:** Das Vertrauen des Pferdes (Schild an der Brücke) nannte keiner der zwei Hörer dieses Wegs. Jetzt sagt der Kutscher: „Das macht er sonst bei keinem. Der vergisst dich nicht mehr.“
- **Was unklar war:** Drei von vier Hörern fragten, wo der Kutscher am Abend herkommt. Jetzt sagt er am Waldrand zu, am Abend wiederzukommen, und wartet dort.
- **Wörter:** Alle vier nannten dieselben schweren Wörter. Sie sind jetzt im Satz erklärt oder ersetzt („einen warmen Kanten“ wird abgeschnitten, „im Geröll, zwischen den losen Steinen“, „flimmerte vor Hitze“). „Geröll“, „Kiefern“ und „der Braune“ bleiben, weil Tag 2 sie braucht.
- **Sätze:** Was mehreren Hörern geschrieben klang, ist einfacher gesagt (die Münzen für den Kutscher; „Bei der alten Frau ging das fast jedem so“).
- **Aus dem Lektorat:** Die Schuppe auf der Brücke ist heiß, nicht warm. Vom Rauch am Spalt hört man schon vor der Wahl. Nach dem heißen Windstoß weiß Kunibert: Einfach hineinspazieren geht nicht, solange der Berg so heiß atmet. Die Ansagen heißen jetzt „Das Pferd hinter dem Schild an der Schuppe vorbeiführen“ und „Bis ganz an den Spalt gehen und mit Kreide ein Kreuz an den Fels malen“.
- **Bewusst gelassen:** Der Satz der alten Frau bleibt dunkel und kommt auf manchen Wegen dreimal vor; er ist ein Faden der Staffel, und die Hörer behielten ihn. Am Spalt erklärt der Erzähler weiter, woher die Kratzer kommen: Dort findet Kunibert die erste Bedeutung des Satzes.

## Zweite Hörprobe von Tag 1: die Wege des Abwartens (Lauf „Prüfen“, 01.12.2026, vorläufig)

Sechs Hörer (Claude Fable, keine Kinder) haben je einen Weg von Tag 1 gehört, auf dem Stand von PR #203: zwei den Weg, auf dem niemand je drückt; dazu Schwert, Abwarten, Schwert; Laterne, Schwert, Schild; Abwarten, Schild, Abwarten; Schild, Laterne, Abwarten. Sie bekamen nur den erzählten Text. Danach hat ein unabhängiger Leser (Claude Fable) die überarbeitete Fassung lektoriert. Einzelheiten stehen in PR #206.

- **Was trug:** Alle sechs haben verstanden, was geschieht, wenn man nicht drückt: Kunibert wartet ab, und das ist eine Wahl, kein Fehler. Jeder hätte an mindestens einer Wahl gern anders gedrückt. Alle vier, die am Berg abgewartet haben, nannten danach den Ausflug in der Dämmerung. Drei Hörer nannten von selbst den eiskalten Bach als Hinweis. Zu gruselig fand es niemand.
- **Die kluge Stelle war nicht zu ahnen:** Alle vier Hörer am Berg sagten, vorher habe kaum etwas darauf hingedeutet, dass sich Warten dort lohnt. Zwei schlossen aus dem Satz der alten Frau sogar, Warten sei dort unklug. Jetzt denkt Kunibert am Spalt, für alle hörbar: Hier ist der Drache heute früh hinausgekrochen, und irgendwann kommt er wieder heraus. Die alte Frau zeigt an einer Amsel, was Warten mit Ziel ist („Die Amsel wartet auch. Auf ihren Wurm.“). Wer bei ihr gewartet hat, hört am Berg Kuniberts Gedanken: „Worauf diesmal? Auf den Drachen.“
- **Lob und Spott:** Alle drei Hörer bei der alten Frau hörten in „Das können nicht viele“ ein Lob und danach einen halben Tadel. Alle drei Hörer an der Brücke hörten Spott des Erzählers („Dieses Ding erledigte sich nicht von selbst“, „Nur der halbe Tag, der war jetzt auch fort“). Beides ist fort. „Das ist schwerer, als es klingt“ am Berg klang allen vier Hörern dort nach Lob; jetzt ist das Warten nur unbequem.
- **Unklar war:** „Dann war er fort“ am Spalt: Vier von vier dachten zuerst, der Drache sei weggeflogen. Jetzt ist er „im Berg verschwunden“, und man hört ihn auch beim Hinauskriechen. „Ihr erster Satz“ stimmte nicht (drei von drei). Der Sprung vom Berg in den Abend war zu schnell (vier von sechs); Kunibert steigt jetzt hörbar hinunter. Die heiße Schuppe im Umhang (vier von sechs): Er legt den Umhang doppelt, und nach dem Abwarten ist sie nur noch warm wie ein frisches Brot.
- **Eintönig:** Die drei Wege des Abwartens fingen fast gleich an („tat gar nichts“, „wartete ab“). Jetzt beginnt jeder anders.
- **Schild und Abwarten am Berg:** Ein Hörer fragte, was „hinter dem Felsen bleiben“ vom Nichtdrücken unterscheidet. Die Ansage heißt jetzt „Hinter dem Felsen mitzählen, wie lange der Drache brüllt“, und Kunibert spitzt die Ohren.
- **Fair:** Wer das Fläschchen nahm, fühlte sich hereingelegt, weil der Preis erst danach kam. Vor der Wahl steht jetzt: „Sonst gab die alte Frau nie etwas umsonst her.“
- **Aus dem Lektorat:** Der Klang der Flügel kommt erst vor dem Rauschen, nicht schon vor der Stille. Mit den Kratzern sagt Kunibert jetzt selbst, was zusammenpasst. Am Abend ist der Drache „noch immer da, oben in seinem Berg“.
- **Bewusst gelassen:** Die Frage heißt an allen drei Wahlen gleich; sie ist das Zeichen zum Drücken. Wer nie drückt, hört keine Ansage und weiß nicht, was zur Wahl stand; das gehört zum doppelten Drücken. Der Satz der alten Frau bleibt dunkel. Die Sätze, die das Gerüst wörtlich nennt (Bach, leere Halle), bleiben.
- **Offen:** Im Gute-Nacht-Modus passt die Erklärung der Tasten nicht: „Drückst du gar nichts, wartet Kunibert ab“, und gleich danach entscheidet er selbst. Das löst kein Text allein (Punkt N1130-2323-a der Arbeitsliste).
- **Nachtrag 01.12.2026 (Chat, Text von Claude Fable):** Das Format kann es seit PR #215 (Karte Format 5). Tag 1 hat jetzt an jeder Wahl eine eigene Nachfrage („Na? Was soll Kunibert tun?“, an der ersten Wahl mit „Drückst du nichts, wartet er ab.“). Die Erklärung der Tasten kommt nur noch ohne Gute Nacht; bei Gute Nacht heißt es stattdessen: „Heute musst du nichts drücken. Hör einfach zu. Wenn Kunibert sich entscheiden muss, entscheidet er selbst.“ Ohne Gute Nacht ist der erzählte Text Wort für Wort die freigegebene Fassung. Die Kopie der freigegebenen Datei liegt in `abenteuer/freigaben/`.

## Vorrang

**Wort des Betreibers (29.11.2026, 13:01):** Das Wichtigste ist die Qualität der Abenteuer. Lieber wenige Folgen, die wirklich gut sind, als viele. Jede Folge wird nach dem Schreiben noch einmal laut gelesen und überarbeitet, bevor die nächste entsteht.

## Regeln für neue Folgen dieser Staffel

- Jede Folge stimmt auch für ein Kind, das an den Tagen davor wenig herausgefunden hat. Wissen öffnet Wege (Weiche), es ist nie Voraussetzung dafür, dass der Tag zu Ende geht.
- Mindestens eine Wahl je Folge führt an verschiedene Orte oder zu verschiedenen Begegnungen.
- Mindestens ein Weg je Folge enthält einen Rückschlag, aus dem Kunibert etwas lernt.
- Jede Wahl hat `warten`: den Weg, wenn niemand drückt und Kunibert abwartet (eigener Knoten, eigener Text; Regeln in [`../abenteuer/README.md`](../abenteuer/README.md), Abschnitt „Abwarten“, und im Gerüst). Meist kostet Abwarten etwas Kleines; klug ist es nur dort, wo das Gerüst es festlegt.
- Jede Wahl hat `ohne_wahl`: den ruhigsten Weg, für den Gute-Nacht-Modus.
- Jedes neue Wort bekommt einen Satz in `abenteuer/staffel-1.json`.
- Kunibert ist für Jungen gedacht, ohne Altersgrenze (Wort des Betreibers, 29.11.2026, 12:49 und 13:00). Jede Folge bleibt so, dass ein Junge von etwa sechs Jahren sie allein hören kann, und so klug, dass Ältere nicht unterfordert sind. Die Folgen sprechen den Hörer nie mit seinem Geschlecht an und setzen niemanden herab.

## Nicht geprüft

- Ob jüngere Hörer (um sechs Jahre) die Hinweise finden, ob ältere sich gefordert fühlen und ob das Scheitern am letzten Tag sie anspornt oder entmutigt. Bis zur Rechtsprüfung testen nur Erwachsene.
- Ob sieben Tage die richtige Länge sind (seit 30.11.2026 vorläufig sieben, Gerüst). Spielzeit (30.11.2026, 14:50, vorläufig): je Tag 7 bis 11 Minuten, die Staffel rund eine Stunde beim ersten Hören; jeder Tag lässt sich mit anderen Entscheidungen noch einmal hören ([`Abenteuer-Messlatte.md`](Abenteuer-Messlatte.md), Abschnitt 6).
- Ob die Erklärung der Tasten vor der ersten Wahl kurz genug ist. Tag 1 hat seit der zweiten Überarbeitung 1164 bis 1369 Wörter je Weg (`node abenteuer/pruefen.mjs`, 01.12.2026; geschätzt rund acht bis neun Minuten Vorlesen), Tag 2 hat 318 bis 693; der kürzeste Weg ist der, auf dem Kunibert schon am Morgen abwartet.
- Laut gelesen hat die Folgen noch kein Mensch. Die Hörproben von Tag 1 sind gemacht, auch für die Wege des Abwartens; die von Tag 2 steht aus. Hörer und Lektorat waren Claude, kein Mensch und kein Kind.

## Nächste Schritte

- **Betreiber:** Tag 1 ist freigegeben (01.12.2026, 12:19) und kann eingesprochen werden; mit den neuen Sätzen für Nachfrage und Gute Nacht (N1130-2323-a, freigegeben mit dem Merge dieses PRs auf sein Wort). Tag 2 durchspielen und sagen, was nicht nach Kunibert klingt und ob die Schwierigkeit stimmt. Tag 1 als Text: in PowerShell im Repo-Ordner nach `git pull` mit `node abenteuer/spielen.mjs --tag 1`. Die Probe-Seite zeigt Tag 1 seit 01.12.2026, 11:30 in dieser Fassung (neu gebaut mit `node abenteuer/probe.mjs`, im Chat veröffentlicht); dort führt zweimal „Niemand drückt“ auf den Weg des Abwartens.
- **Claude:** erst die Hörprobe von Tag 2 durch einen anderen Lauf, dann die Tage 3 bis 7 schreiben, einen nach dem anderen (Punkt N1129-1150-b der Arbeitsliste).
