# Messlatte für Abenteuer-Folgen

**Stand:** 30.11.2026 (Abwarten als vierte Wahl ergänzt), Entwurf von Claude, vorläufig, bis der Betreiber ihn ändert. **Wort des Betreibers (29.11.2026, 13:01):** „Das Wichtigste ist die Qualität der Abenteuer.“ Und (12:04): „Kinder sind klug. Es muss eine echte Herausforderung sein, den Drachen zu besiegen.“

An dieser Liste wird jede Folge gemessen: beim Schreiben, im Lektorat vor dem Merge und in der Hörprobe danach. Sie fasst zusammen, was in [`Kunibert-Kanon.md`](Kunibert-Kanon.md) (Abschnitt 6), [`Abenteuer-Staffel-1.md`](Abenteuer-Staffel-1.md), [`Kunibert-Versprechen.md`](Kunibert-Versprechen.md) und [`../abenteuer/README.md`](../abenteuer/README.md) steht. Bei Widerspruch gelten diese Dateien.

## Die Fragen

**1. Klingt es erzählt?**
- Kurze Sätze, ein Bild je Absatz, keine Schachtelsätze. Laut gelesen stolpert man nirgends.
- **Wörter, die ein Sechsjähriger kennt (seit 14.12.2026, Beobachtung aus Sicht eines Kindes, Wort des Betreibers „Finde zu jedem Punkt die beste Lösung“; vorläufig):** Ein altes oder seltenes Wort (Kanten, Kutscher, Köhler, gähnen für eine Öffnung) bleibt nur, wenn der Satz es beim ersten Mal nebenbei erklärt („der Kutscher, der Mann mit der Kutsche“); sonst kommt ein einfaches Wort. Figuren behalten ihre Namen.
- Warm, ruhig, leicht verschmitzt. Keine Moralpredigt, keine Erklärung, was man lernen soll.
- Nichts, was nur gelesen stimmt: keine Ziffern, keine Listen, keine Klammern, keine Überschriften.
- Jede Ansage einer Taste (`sagt`) ist ein kurzer Satz und klingt nach einer Tat, nicht nach einem Menü.
- Jede wörtliche Rede hat ihre Figur (`stimmen`). Klänge (`klang`) sind sparsam, höchstens sieben auf einem Weg (Musik zählt mit; die Prüfung der Staffel meldet mehr), sie schwellen an und erschrecken nie. Ein Name ist ein Klang, in allen Staffeln: Soll es anders klingen oder länger dauern (das Fenster im Takt), bekommt er einen neuen Namen in `staffel-<n>.json`. Der Drache spricht nicht.
- Musik ist der Rahmen eines Tages und erzählt nicht mit (Plan vom 30.11.2026, eingebaut 07.12.2026): `morgenlied` am ersten Absatz jedes Tages, `abendlied` am letzten. `aufbruch` nur an Tag 6 und 7, wenn Kunibert das Dorf zum Berg verlässt; `berg_kalt` nur nach dem Sieg, am Absatz nach dem, in dem der Drache davonfliegt. Nie im Absatz direkt vor einer Wahl und nie im Takt (die Prüfung meldet es), keine Musik für Gefahr, Umkehr, Scheitern, Orte oder den Drachen. Musik spielt immer in derselben Fassung.

**2. Bedeutet jede Wahl etwas?**
- Die Wege einer Wahl führen an verschiedene Orte, zu verschiedenen Begegnungen oder zu verschiedenem Wissen. Keine Scheinwahl: Führen zwei Tasten in denselben Text, ist die Wahl falsch gebaut.
- Jede Taste bleibt bei ihrer Bedeutung: Schwert ist mutig vorangehen (nie zuschlagen), Schild ist behutsam sein und schützen, Laterne ist genau hinsehen.
- Keine Taste ist die „richtige“. Mut kann zu forsch sein, Vorsicht kann etwas verpassen. Der Erzähler tadelt nie und nennt keine Wahl falsch.
- **Abwarten ist die vierte Wahl (seit 30.11.2026, Idee des Betreibers):** Drückt niemand, wartet Kunibert ab, auf einem eigenen Weg (`warten`). Der erste Absatz sagt hörbar, dass er wartet; einen festen Satz des Erzählers gibt es dafür nicht. Meist kostet Abwarten etwas Kleines: Ein anderer oder der Tag entscheidet für ihn. Klug ist es nur an wenigen, festen Stellen (`"gut": true`), und dort steht der Hinweis vorher in der Geschichte. Der Erzähler tadelt das Abwarten nie und lobt es nie. Was der Schild an derselben Stelle tut, ist deutlich etwas anderes: behutsam handeln, nicht geschehen lassen.
- `ohne_wahl` (gilt im Gute-Nacht-Modus) ist wirklich der ruhigste Weg.
- **Oft wählen (seit 14.12.2026, Rückmeldung des Betreibers: „zu wenig Optionen zum selbst auswählen“; Zahlen von Claude, vorläufig):** Auf jedem Weg kommt spätestens nach rund 300 Wörtern (gut 2 Minuten) eine Wahl, und jeder Weg hat mindestens 4 Wahlen. Bis 14.12. waren es auf den meisten Wegen 1 bis 2 Wahlen, eine alle 600 bis 960 Wörter (4 bis 6 Minuten; gezählt mit `node abenteuer/vorlesen.mjs --tag <n> --wege`).
  - Dafür gibt es zwei Arten. **Große Wahlen** ändern den Tag (Ort, Begegnung, Wissen) und stehen im Gerüst. **Kleine Wahlen** liegen dazwischen: Jede Taste bringt eine eigene kurze Szene von 40 bis 120 Wörtern (was Kunibert sieht, wen er grüßt, wie er etwas tut), danach laufen die Wege wieder zusammen. Eine kleine Wahl ist keine Scheinwahl, weil jede Taste etwas anderes erleben lässt; sie darf ein Merkwort setzen, das später nur eine Kleinigkeit färbt, aber nie eines, mit dem das Gerüst rechnet. So wächst die Zahl der Wege nicht unbegrenzt.
  - Kleine Wahlen sind keine Pflichtübung: Jede fragt etwas, das ein Kind wirklich gern entscheidet. Lieber eine gute Frage mehr als zwei leere.

**3. Ist die Herausforderung echt und fair?**
- Was Kunibert später braucht, kann der Hörer in der Geschichte finden: Der Hinweis wird hörbar erzählt, nicht nur im Stand gemerkt. Wer zuhört und nachdenkt, kommt weiter; Glück und schnelle Finger helfen nicht. Auch beim Im-Takt-Drücken (höchstens eine Stelle je Staffel) ist das Fenster so lang wie das Geräusch, auf das es ankommt: Wer hinhört, trifft es.
- Für jedes der vier Dinge der Staffel (Wann, Wo, Was, Womit) gibt es mehr als einen Weg.
- Kein Tag bringt alles. Mindestens ein Weg hat einen Rückschlag, aus dem Kunibert etwas lernt.
- Der Erzähler verrät nicht, was fehlt, und nimmt die Lösung nicht vorweg.
- **Rätsel lösen sich hörbar (seit 14.12.2026, vorläufig):** Ein Rätselsatz (wie der der alten Frau) löst sich auf jedem Weg der Staffel spätestens am Versuchstag hörbar auf: Kunibert merkt laut, was er bedeutet. Kein Kind bleibt mit „Hä?“ zurück.
- **Ein Faden nach dem Fehlschlag (seit 14.12.2026, vorläufig):** Geht ein Versuch schief, erinnert sich Kunibert am Abend selbst an eine Sache, die er gehört hat und die er nicht verstanden hat, und fragt sich, ob sie wichtig war. Das ist ein Faden zum Nachdenken, keine Lösung; der Erzähler sagt weiter nie, was fehlt. So wirkt der zweite Versuch nicht wie Zufall.
- Ein Hörer von etwa sechs Jahren kann allein folgen. Ein älterer Hörer muss trotzdem nachdenken.

**4. Stimmt die Welt?**
- Eine Folge ist ein Tag: vom Erwachen im Dachzimmer bis zum Einschlafen. Das Ende ist ruhig und fragt nicht nach.
- Die Folge stimmt ohne jedes Vorwissen und mit jedem Vorwissen. Kein Weg widerspricht einem früheren Tag oder einem Satz in `abenteuer/staffel-1.json`.
- Figuren und Orte wie im Kanon. Der Drache ist böse und gefürchtet. Niemand stirbt, auch der Drache nicht. Kein Blut, keine ausgemalte Gewalt, kein Schreck am Ende.
- In den gewöhnlichen Tagen bleibt der Sieg über den Drachen fern. Nur an den letzten Tagen einer Staffel kann er gelingen (Staffel 1: Tag 6, nach einer Umkehr Tag 7; [`Abenteuer-Staffel-1-Geruest.md`](Abenteuer-Staffel-1-Geruest.md)).

**5. Hält die Folge das Versprechen?**
- Der Erzähler erzählt von Kunibert. Das Gerät ist nicht Kunibert, kein Freund und kein Elternteil; es sagt nie „ich hab dich lieb“ und verspricht keine Geheimnisse.
- Die Folge hört von selbst auf. Nichts lockt zum Weiterhören: keine Punkte, keine Belohnung, kein „morgen musst du unbedingt“.
- Die Folge führt zu Menschen und zum eigenen Spielen hin, nicht von ihnen weg.
- Für Jungen gedacht, ohne Altersgrenze: Niemand wird mit seinem Geschlecht angesprochen, niemand wird herabgesetzt. Die Wirtin und die alte Frau bleiben starke Figuren.

**6. Trägt die Länge?**
- `node abenteuer/pruefen.mjs` zeigt die Wörter je Weg. Kein Weg ist so kurz, dass der Tag sich leer anfühlt, und keiner so lang, dass ein müder Hörer nicht bis ins Dachzimmer kommt.
- **Richtwert (seit 30.11.2026, 14:50, auf das Wort des Betreibers „für eine solide Spielzeit“, 14:31; Zahlen von Claude, vorläufig):** 1100 bis 1600 Wörter je Weg, rund 7 bis 11 Minuten. Tag 6 und 7 dürfen bis 1800 Wörter haben. Länger wird ein Tag durch mehr Geschichte (Orte, Figuren, Hinweise), nie durch Füllsätze oder längere Wiederholungen. Der Richtwert wird nach dem ersten Hören mit Ton überprüft.

## Wie geprüft wird

| Station | Wer | Was |
| --- | --- | --- |
| Lektorat | ein unabhängiger Leser vor dem Merge | liest jeden Weg (`node abenteuer/vorlesen.mjs`) gegen die sechs Fragen und nennt die Stellen wörtlich |
| Hörprobe | ein anderer Lauf nach dem Merge | Hörer, die nur den erzählten Text bekommen und nicht die Datei: Was weiß ich jetzt? Was hätte ich anders gedrückt? Wo war es unklar, langweilig oder zu viel? |
| Freigabe | nur der Betreiber | liest oder hört die Folge und setzt `"freigabe": "freigegeben"` |

Bis zur Rechtsprüfung testen nur Erwachsene. Die Hörer der Hörprobe sind Claude, keine Kinder: Ob Kinder die Hinweise finden, zeigt die Hörprobe nicht.

## Zwischen den Tagen (Nachtrag 22.12.2026)

Sechs Hörer (Claude Opus) haben alle sieben Abende von Staffel 1 am Stück gehört, jeder auf einem anderen Weg. Jeder Tag für sich war gut. Die Fehler lagen zwischen den Tagen. Diese Lehren gelten für alles, was neu geschrieben wird.

1. **Kunibert nutzt, was er weiß und bei sich hat.** Hat er Handschuhe im Gürtel, einen Kasten im Bündel oder ein Wissen vom Vortag, dann denkt er an der Stelle daran, wo es zählt. Reicht es nicht, sagt ein Satz, warum. Sonst wirkt er dumm, und das Kind fühlt sich überlistet statt besiegt.
2. **Niemand erklärt ihm, was er selbst erlebt hat.** Kennt Kunibert einen Ort oder eine Regel schon (auf mindestens einem Weg), sagt er das („Den Bach kenne ich“), und die andere Figur bestätigt nur. Dieselbe Entdeckung steht nie an zwei Tagen als neu da.
3. **Der zweite Versuch ist nie der erste noch einmal.** Tag 7 nach einer Umkehr hat einen anderen Weg, andere Bilder, andere Sätze als Tag 6. Kunibert erinnert sich an gestern und scheitert, wenn überhaupt, an etwas Neuem.
4. **Was eingeführt wird, wird eingelöst.** Ein Ding, das auffällig beschrieben wird, kommt später vor oder wird mit einem Satz verabschiedet. Ein Hinweis, der groß angekündigt wird, wird einmal aufgelöst.
5. **Anschlüsse stimmen auf jedem Weg.** Dinge (wo liegt das Bündel, hat die Laterne einen Sprung, hat der Helm eine Beule), Orte (was liegt näher am Dorf), Zeiten (was geschah „gestern Abend“, war Kunibert da nicht selbst draußen), Leute (wer saß wo). Ein Satz, der sich auf den Vortag bezieht, muss für jeden Ausgang des Vortags stimmen.
6. **Feste Wendungen sparsam.** Eine Geste wie „fragte nichts“ oder ein Vergleich wie „nicht größer als ein Laib Brot“ trägt einmal je Tag und höchstens zweimal je Staffel. Ganze Sätze nie wörtlich an zwei Tagen (das Schlussritual am Bett ausgenommen, das mochten alle).
7. **Keine Worterklärung im Satz** („der Helmbusch, die Federn auf dem Helm“). Das Wort erklärt sich durch das, was geschieht, oder es steht ein anderes da.
8. **Jede Frage ändert etwas.** Kleine Fragen ohne Folgen (wie rührt er die Suppe) bremsen. Auch der Weg ohne Drücken bringt an gewöhnlichen Tagen eine kleine nützliche Entdeckung.
9. **Der Titel hält, was er verspricht, auf jedem Weg.**
10. **Ein Ende nach einem Fehlschlag ist warm und öffnet etwas.** Ein Satz sagt, dass es weitergeht oder was bleibt. Kein Abend endet, als sei nichts gewesen.
11. **Wer hütet was, wer hat wann was verabredet:** ein Satz genügt, aber er muss da sein.

**Dazu aus der Spielprobe von Staffel 2 (Nachtrag 24.12.2026, vorläufig):**

12. **Was jedes Kind gehört hat, weiß auch Kunibert.** Kein fehlendes Merkwort bestraft einen richtigen Schluss. Hört jedes Kind abends das Heulen am Wald, dann darf „auf die Lauer legen“ nicht scheitern, nur weil ein Wort fehlt.
13. **Vor jeder großen Frage gibt es zu jeder Taste einen Hinweis, den man im Raum hört oder sieht.** Eine angedrohte Gefahr wird mindestens einmal fällig; „es wird spät“, das nie etwas kostet, glaubt beim dritten Mal niemand.
14. **Der zweite Versuch hat eigene Fragen und eigene Ansagen,** auch wenn die Wege dieselben sind. Kommt der letzte Tag wieder, wird das im Gerüst mitgeplant.
15. **Eine Ansage verspricht nicht mehr, als sie hält.** Wählt das Kind „erst genau hinsehen“, darf Kunibert danach nicht achtlos das Falsche nehmen, ohne dass man hört, warum.
16. **Wo die Gefahr beginnt, macht der Witz Pause.** Je Abend reicht eine Frage, die nur Spaß macht.

**Dazu aus der Spielprobe von Staffel 3 (Nachtrag 30.12.2026, vorläufig):**

17. **Die Taste sagt, was Kunibert tut.** Heißt „nachsehen“ in Wahrheit „mit der Laterne hinleuchten“, dann sagt es die Ansage oder der Satz davor. Sonst verliert ein Kind für etwas, das es nicht gewählt hat.
18. **Kein Vorwurf für etwas, wofür es keine Taste gab.** „Das hätte er fragen sollen“ ärgert jedes Kind, das fragen wollte. Besser kommt Kunibert etwas dazwischen.
19. **Wer einen Beweis in der Tasche hat, zeigt ihn, bevor die Geschichte danach fragt.** Fragt das Dorf nach Spuren und Kunibert schweigt, denkt das Kind, das Gerät habe seinen Fund vergessen.
20. **Wer als Zeuge angekündigt wird, kommt auch dran.** Wollte einer etwas sagen und wurde unterbrochen, dann wird das bis zum Ende der Staffel eingelöst, und sei es mit einem Nicken.
21. **Eine Regel gilt jeden Abend gleich.** Merkt der Dieb beim Schlürfen an einem Abend das Licht nicht, dann auch an keinem anderen. Geht es doch anders aus, hört man den Grund.
22. **Nach dem Höhepunkt kurz.** Ist der Dieb fort, sind Kinder müde. Dann kommt nur noch, was offen war.
23. **Wo Nichtdrücken richtig sein kann, drängt die Nachfrage nicht.** „Der Dieb schlürft noch“ statt „Na? Wie macht er es?“
24. **Auch wer eine Lücke hat, hört einen Hinweis.** Ein Satz, der nur mit Wissen kommt („Beim Schlürfen waren die Augen zu“), hilft dem nicht, der es braucht. Der hört stattdessen, was ihm fehlt („Wohin die Augen sahen, wusste er nicht“).

## Nicht geprüft

- Ob diese Fragen die richtigen sind. Ein Mensch mit Blick für Kinder hat sie nicht gelesen.
- Ob Lektorat und Hörprobe durch Claude finden, was ein Kind stört.

## Nächste Schritte

- **Betreiber:** sagen, was an einer Folge nicht nach Kunibert klingt. Jede Rückmeldung wird hier zu einer Frage.
- **Claude:** jede Folge an dieser Liste messen (Lauf „Bauen“ und Lauf „Prüfen“ des Wochen-Autopiloten).
