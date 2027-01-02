# Staffel 4: Gerüst für alle Tage

**Stand:** 23.12.2026. Entwurf (Station 4 der Folgen-Werkstatt, im Chat gebaut): angefangen von Claude Fable, fertig gebaut und durchgerechnet von Claude Opus. Am selben Tag hat ein unabhängiger Leser (Claude Opus) es gelesen und zehn Befunde aufgeschrieben. Danach hat Claude Opus es in zwei Läufen überarbeitet und neu gerechnet (Abschnitt „Lektorat“). Dann hat ein zweiter unabhängiger Leser (Claude Opus) Tag 6 und 7 gelesen und zwölf Befunde aufgeschrieben; auch die sind eingearbeitet (Abschnitt „Zweites Gegenlesen, 23.12.2026“). Diese letzte Überarbeitung hat am 25.12.2026 ein dritter Leser (Claude Fable) gelesen; was er fand, steht unter „Offen“, erster Punkt. Vorläufig, bis der Betreiber es ändert. Grundlage: [`Kunibert-Bogen.md`](Kunibert-Bogen.md), Abschnitt „Staffel 4, Sommer: Die Reise zu den Feuerbergen“, und das Gerüst von Staffel 3 als Anschluss und Muster ([`Abenteuer-Staffel-3-Geruest.md`](Abenteuer-Staffel-3-Geruest.md)).

Dieses Gerüst legt fest, was an jedem Tag geschieht, welche Wahl was bringt und was kostet, und wo jedes Wort später wirkt. Den erzählten Text macht die Folgen-Werkstatt; das Gerüst sagt nur, was passiert. Plan der Staffel: [`Abenteuer-Staffel-4.md`](Abenteuer-Staffel-4.md).

## Ergebnis in Kürze

- **Die Geschichte:** Es ist Sommer, und der Drache ist wieder stark. Am hellen Tag kreist er über dem Haus der alten Frau, denn dort liegt sein Stein. Kunibert versteht: Solange der Stein im Tal ist, kommt der Drache wieder. Also trägt er ihn dorthin zurück, woher er kam, in die Feuerberge weit im Süden. Dort wirft er ihn in den Schlund, und der Drache stürzt ihm nach. In der Glut ist es so warm, dass er nie mehr heraus will.
- **Eine Reise:** Jeder Tag ist ein neuer Ort: Dorf und Wald, Pass, Schlucht, Fluss, das Dorf mit den Glocken, der Berg. Die Helfer aus dem Tal kommen ein Stück mit oder geben etwas mit. Ab Tag 3 ist Kunibert allein unterwegs.
- **Das Rätsel ist Staffel 1, umgekehrt:** Unterwegs muss der Stein schlafen, kühl und dunkel, sonst findet ihn der Drache. Am Rand des Schlunds muss er wach werden und glühen, sonst folgt der Drache ihm nicht.
- **Sieben Tage wie in den anderen Staffeln.** Tag 1 bis 5: Kunibert lernt, was der Stein, der Berg und der Drache tun, und bekommt Dinge mit. Tag 3 hat die einzige Takt-Stelle. Tag 6 ist der erste Versuch am Berg. Wer umkehren muss, bekommt am Abend Hilfe für das, was gefehlt hat, oder hört, was nicht zusammengepasst hat. Tag 7 ist dann ein eigener Tag: noch in der Nacht hinein in den Berg, durch einen alten Gang, zu einem Guckloch in der Wand des Schlunds. Wer an Tag 6 gewinnt, erlebt an Tag 7 den Morgen danach. Die Heimreise hören alle, die gewonnen haben.
- **Neu: Folgen zwischen den Fragen.** Was Kunibert am Berg tut, wirkt eine oder zwei Fragen später nach. Wer den Stein tropfnass über die Asche trägt, bekommt ihn oben mit einer kleinen Glut nicht wach. Wer das Dorf läuten lässt, holt den Drachen tief herunter. Man hört es immer, bevor die nächste Frage kommt.
- **Der Drache bleibt böse, und er ist nicht dumm.** Es ist derselbe wie in Staffel 1: Er spuckt Feuer, er lernt dazu, und wer den Stein in der Hand hält, den sieht er sehr wohl. Nur eins ist stärker: Solange er etwas haben will, sieht er sonst nichts. Es ist eine List und keine Heimkehr. Am Ende liegt er auf der Glut wie ein Deckel auf dem Topf: Nimmt er den Stein mit hinauf, wird er im Wind schwarz, da hilft auch kein Hauchen. Lässt er ihn los, sinkt er. Niemand bedauert ihn, niemand verletzt ihn. Seine eigene Gier hält ihn fest.
- **Der Rätselsatz** der alten Frau an Tag 3: „Du kannst ihn nicht festhalten, Ritter. Niemand kann das. Das muss er schon selber tun.“ Er löst sich am Tag des Siegs, auf jedem Weg.
- **Der Schluss:** Die Wirtin, die in vier Staffeln nie etwas gefragt hat, fragt: „Und? War es weit?“ Kunibert: „Hin schon.“ Kein Fest.
- **Durchgerechnet mit dem Skript** (`node abenteuer/geruest.mjs --staffel 4`, in dieser Sitzung): keine Sackgasse, niemand muss einen früheren Tag wiederholen, nach einer Umkehr ist Tag 7 immer gewinnbar. Der erste Versuch ist in 80 % der Wege mit Tasten gewinnbar (Staffel 3: 85 %). Raten gewinnt am ersten Versuch im Mittel 6,2 %, über alle Tage 19,5 % (Grenze: 20 %). Mit immer derselben Taste gewinnt niemand. Die Überarbeitung nach dem Gegenlesen hat an diesen Zahlen nichts geändert: Kein Wort kam dazu, und jede Taste führt zum selben Ausgang wie vorher. Neu sind Texte und ein paar Knoten, die nur erzählen. Auch nach dem zweiten Gegenlesen führt jede Rätsel-Taste zum selben Ausgang. Dazu kamen an Tag 7 kleine Wahlen ohne Wort: Dadurch gibt es mehr Wege, aber es wird nicht leichter und nicht schwerer (Abschnitt „Was das Skript zeigt“).

## Wie man das Gerüst prüft

```bash
node abenteuer/geruest.mjs --staffel 4      # rechnet alle Wege durch alle sieben Tage, wenige Sekunden
node --test abenteuer/geruest.test.mjs      # dieselben Grenzen für alle Staffeln (mehrere Minuten)
node abenteuer/pruefen.mjs                  # alle Staffeln; von Staffel 4 gibt es bisher nur Tag 1
```

Die Gerüst-Dateien liegen in `abenteuer/geruest-4/`, im Format der Folgen, mit `"geruest": true`. Die Texte darin sind Notizen für die Werkstatt, keine Erzählung: ohne wörtliche Rede in Anführungszeichen, damit sie ohne Stimmen gültig sind. Sätze, die später wörtlich fallen sollen, stehen trotzdem im Wortlaut da.

## Die Regeln der Reise

Zwei Regeln gelten für alle und fallen an Tag 1 hörbar:

1. **Mittags, wenn die Sonne ganz oben steht, wird der Stein von selbst wach.** Dann knistert und leuchtet er, und der Drache kommt. Das geschieht an jedem Tag der Reise einmal. Kaltes Wasser macht ihn wieder still (das hört an Tag 1 nur, wer das nasse Moos sieht; alle anderen an Tag 2 an der Tränke).
2. **Der Stein knistert, wenn man ihn nach Süden dreht.** Das kennt das Kind seit dem Herbst. Jetzt ist es der Weg.

Der Rest ist Wissen und Ausrüstung. Jedes Wort hat zwei bis vier Quellen an den Tagen 1 bis 5:

| Wort | Was Kunibert weiß | Woher (Tag) |
| --- | --- | --- |
| `nass` | Dick und nass eingepackt schläft der Stein, sogar mittags in der Sonne | Lichtung (1), Kiesel mit `bezahlt` (1), Steig in der Schlucht (3), Waschplatz (5) |
| `kreis` | Der Drache kreist linksherum. Wo er der Sonne entgegenfliegt, ist er blind, zwei ruhige Atemzüge lang | Köhler am Hang (1), Schaufeln mit `wiedergut` (1), Blick zurück vom Pass (2), Türmer (5) |
| `sturz` | Klappt er die Flügel zu und stürzt, kann er nicht mehr abbiegen | Hang (1), Takt in der Schlucht (3), Eisvogel (4, Abwarten), Türmer (5) |
| `gier` | Solange er etwas haben will, sieht er sonst nichts, auch Kunibert nicht. Erst wenn er es hat, passt er auf | Lichtung (1), Kutscher mit `pferd` (2), zu früh gezogen (3), das Dorf erzählt (5) |
| `atem` | Der Berg atmet: Erst zischt er lange, dann ist er still, drei ruhige Atemzüge lang | Felsen am Pass (2), der Fluss zittert (4), Türmer (5) |
| `linien` | Die dicken roten Linien führen dahin, wo es heiß ist. Die alte Frau ist der dünnsten nachgegangen | Feuer am Pass (2, Abwarten), am Abend mit `bezahlt` (2), Höhle (3) |
| `echo` | In einer Schlucht ruft es von überall zurück. Niemand weiß, wo der Rufer sitzt | Kutscher mit `pferd` (2), Bachbett (3) |

Dazu drei Dinge, eine Zusage und die drei Beziehungen:

| Wort | Was es ist | Woher (Tag) |
| --- | --- | --- |
| `zange` | Eine Zange, so lang wie Kunibert selbst. Sie fasst Heißes und wirft weit, aber nur, wenn sie kalt ist: Rotes Eisen ist weich | Schmied (1), Glockengießer (5) |
| `sohlen` | Sohlen aus dickem Holz mit Riemen. Heißer Boden macht ihnen nichts | Schmied (1), Fährfrau (4), Mädchen im Dorf (5) |
| `glut` | Ein kleiner Topf aus Ton mit Glut unter Asche. Man sieht sie nicht. Langsam pusten macht heiß, Wasser macht sie aus. **Nachts steht der Topf immer draußen** | Schmied (1), Köhler mit `wiedergut` (2), Fährfrau (4), Glockengießer (5) |
| `glocken` | Das Dorf an den Feuerbergen läutet, sobald Kunibert an den Kupferkessel schlägt. Der Drache hört es auch und kommt tief herunter | Die ganze Wahrheit sagen (5), beim Nähen erzählen (5) |
| `pferd`, `wiedergut`, `bezahlt` | Die drei Beziehungen aus den Staffeln davor. Wer sie nicht mitbringt, kann sie hier gewinnen | Den Braunen zudecken (2); beim Köhler schaufeln (1); der alten Frau einen Kiesel für das leere Brett bringen (1) |

**Drei Dinge hat jeder:** den Kasten des Schmieds (Eisen außen, Lehm innen, gerade so groß wie ein Laib Brot), die kleine Schaufel vom Herd und den Kupferkessel der Wirtin. Der Kasten hält das Leuchten drinnen, aber keine Hitze draußen. Wird er heiß, schrumpft das Leder am Deckel, und es leuchtet aus jeder Ritze (der Schmied sagt es an Tag 2). Darum reicht er allein nicht.

**Zwei Sätze hört jeder am Abend von Tag 5,** vom Glockengießer: „Holz hält so etwas Heißes nicht lange aus. Und Handschuhe noch kürzer!“ und „Außen heiß ist schnell kalt! Nur was durch und durch glüht, das bleibt heiß!“ Ohne sie sind zwei Folgen an Tag 6 (`k_nest`, `k_glut`) nicht zu ahnen.

## Der Berg: vier Fragen, zweimal

Das Muster heißt: hin (kühl und dunkel), hindurch, wach machen, hinein. Tag 6 und Tag 7 haben je vier Fragen, aber nicht dieselben. Tag 6 geht außen hinauf, am hellen Tag. Tag 7 geht innen hindurch, in der Nacht, und eine Aufgabe ist umgedreht: Oben im kalten Wind muss man den Stein wecken. Im Berg ist es warm, da wird er von selbst wach, viel zu früh.

| Tag 6, außen hinauf | Schwert | Schild | Laterne | Abwarten |
| --- | --- | --- | --- | --- |
| **1. Wie bringt Kunibert den Stein über die Asche?** | Rennen: `sohlen` | Dick einpacken und ruhig gehen: `nass`. **Folge:** Der Stein ist tropfnass (`k_nass`) | Dem Drachen beim Kreisen zusehen: `kreis`. **Folge:** Der Mittag ist vorbei (`spaet`) | Mit `kreis` kommt er spät hinüber (`spaet`), sonst Umkehr |
| **2. Wie findet Kunibert durch den Dampf?** | Von Stein zu Stein, wenn der Weg frei ist: `atem` | An den Kessel schlagen und dann langsam gehen, immer nach hinten horchen: `glocken`. Das Dorf antwortet erst auf dieses Zeichen. **Folge:** Der Drache fliegt jetzt tief (`k_glocken`) | Die Laterne dicht über den Boden: `linien` | Umkehr |
| **3. Wie macht Kunibert den Stein wieder heiß?** | Tief in den roten Spalt halten: `zange`. **Folge:** Die Zange ist weich (`k_zange`) | Ein kleines Feuer machen und pusten: `glut`, wenn der Stein nicht nass ist. **Folge:** Er ist nicht durch und durch heiß (`k_glut`) | Die Stelle suchen, wo er hingehört: `linien`. **Folge:** Er ist zu heiß zum Halten (`k_nest`) | **Klug:** Kunibert wartet auf den Mittag. Die Sonne weckt den Stein. Geht nicht, wenn es schon zu spät ist oder der Stein tropft |
| **4. Der Drache kommt. Was tut Kunibert mit dem Stein?** | Sofort weit hinauswerfen: `zange`, wenn sie kalt ist. **Sieg** (`o_wurf`) | Auf die schräge Kante legen und weggehen: `gier`, wenn er durch und durch heiß ist. **Sieg** (`o_kante`) | Hochhalten und den Augenblick abpassen: `sturz`, wenn der Stiel hält und der Drache von oben kommt. **Sieg** (`o_sturz`) | Der Stein wird dunkel. Umkehr |

| Tag 7 nach einer Umkehr, innen hindurch | Schwert | Schild | Laterne | Abwarten |
| --- | --- | --- | --- | --- |
| **1. Wie kommt Kunibert ungesehen zum alten Gang?** | Alle Glocken läuten lassen (ein Schlag an den Kessel) und offen gehen: `glocken`. **Folge:** Dem Drachen summen die Ohren (`k_ohren2`) | Mitten in der Ziegenherde gehen: `pferd`. **Folge:** Eine kleine weiße Ziege kommt mit (`k_ziege2`) | Nur gehen, wenn der Dampf davorsteht: `atem`. **Folge:** Das Glas der Laterne ist beschlagen (`k_beschlagen2`) | Mit `kreis`: Er geht, als die Sonne den Drachen blendet. **Folge:** Der breite Gang wird zu heiß (`spaet2`). Sonst Umkehr |
| **2. Welchen Weg nimmt Kunibert im Berg?** | Den breiten Gang, rennen: `sohlen`, wenn es noch Nacht ist | Stehen und fühlen, wo die Luft geht: `atem`, wenn die Ziege nicht dabei ist | Den Linien nach: `linien`, wenn das Glas klar ist | Umkehr |
| **3. Wie hält Kunibert den Stein dunkel bis zum Guckloch?** | In die tiefe kalte Rinne halten: `zange` | Ganz neu verpacken: `nass`, wenn die Ziege nicht dabei ist (sie frisst das Tuch) | Etwas suchen, das kein Licht hinauslässt: `glut`. Unter Asche sieht man Glut nicht | Umkehr |
| **4. Was tut Kunibert mit dem glühenden Stein?** | Laut in den Schlund rufen und werfen: `echo`, wenn dem Drachen nicht die Ohren summen. **Sieg** | Ins Guckloch legen und rückwärts ins Dunkle gehen: `gier`. **Sieg** | Weit hinaushalten und das Licht wandern lassen: `zange`. **Sieg** | **Klug:** mit `sturz` wartet er, bis die Flügel zuklappen. **Sieg** |

**Der Ort der vierten Frage, Tag 6:** Unter der Kante steht ein breites Sims vor. Nur an einer Stelle ist die Kante schräg, und der Fels fällt glatt bis in die Glut. Dort liegt ein Buckel im Fels, hinter dem gerade ein Ritter knien kann. Schild und Laterne geschehen dort. Zum Ausholen ist dort kein Platz: Wer wirft, steht über dem Sims, drei Schritte vor dem Rand, und schwingt die Zange, wie man Heu auf einen Wagen wirft. Er dreht sich nicht.

**Der Ort der vierten Frage, Tag 7:** Vor dem Guckloch steht der Fels Kunibert bis an die Brust. Er steht immer dahinter, nie darin, und beugt sich nie hinaus. „Für einen Drachen ist es ein Mauseloch.“ Ob der Stein aus der Rinne kommt, aus dem nassen Tuch oder unter der Asche hervor: Die Hitze aus dem Schlund macht ihn rot, durch und durch. Der Drache liegt genau darüber auf dem Rand, mit dem Rücken zum Schlund. Zwei der drei Gänge führen hin, der mit dem Schlamm nicht.

**Jede Folge ist zu hören, bevor sie zählt,** und sie kommt als Letztes vor der Frage. Davor stehen an Tag 6 bei Frage 3 und 4 und an Tag 7 bei jeder Frage höchstens zwei Erinnerungen, auch wenn Kunibert mehr weiß (an Tag 6 bei Frage 3 dazu ein Satz zum Stand der Sonne). Vor der dritten Frage tropft der Stein, oder der Schatten ist schon lang. Vor der vierten hängt die Zangenspitze herunter wie eine Kerze in der Sonne, der Stiel raucht, der Stein wird im Wind schwarz, oder der Drache kommt flach von der Seite. Kein Satz sagt, was das bedeutet.

**Keine Taste ist die beste:** Mit immer derselben Taste gewinnt an Tag 6 niemand. Schwert, Schwert, Schwert macht die Zange weich. Viermal Schild löscht die Glut. Bei viermal Laterne raucht der Stiel.

## Die Tage

Jeder Tag beginnt mit dem Erwachen und endet mit Schlafen. Was über Kunibert hängt, ist jede Nacht etwas anderes, und jede Nacht stimmt etwas daran nicht: am Pass ist der Balken gerade, in der Schlucht hängt der Fels auf der falschen Seite schief, das Boot ist rund. In der Kammer an Tag 5 ist der Balken schief, genau richtig schief. Tagesansage: „Es ist Sommer.“ (Der Bogen wollte das prüfen: Es passt, weil es an jedem Ort stimmt.) Die Titel verraten nichts und stimmen für jeden Ausgang des Vortags.

Ab Tag 2 fragt ihn fast jeden Abend jemand etwas: der Kutscher, die Fährfrau, das ganze Dorf. Nur in der Schlucht und beim Türmer ist es still. Der Erzähler sagt nie, worauf das hinausläuft: auf die eine Frage der Wirtin.

Zu jedem Tag stehen unten **Vorschläge für kleine Wahlen** (Messlatte, Abschnitt 2, „Oft wählen“): Jede Taste bringt eine eigene kurze Szene, danach laufen die Wege zusammen. Sie bringen kein Wort und ändern keine Zahl. An Tag 2 und 4 steht je eine schon im Gerüst. An Tag 7 sind alle eingebaut: vier am Morgen danach, ein oder zwei nach einer Umkehr. Die Werkstatt nimmt zwei bis drei je Tag, an Tag 6 höchstens eine und an Tag 7 keine weitere (an den Versuchstagen gilt: höchstens fünf Wahlen je Weg).

### Tag 1: Der heißeste Tag

Der Hahn kräht nur halb und lässt den Rest weg. Die Wirtin sagt ihre zwei Sätze: Die alte Frau bekommt wieder Brot und Gruß wie alle anderen. Und jeder Herd im Dorf hat jetzt einen Deckel. Dann ziehen die Leute die Läden zu: Der Drache kreist am hellen Tag, rot wie ein Ziegel, immer über dem Haus der alten Frau. Er spuckt wieder Feuer; quer über ihr Moosdach läuft ein schwarzer Streifen. Kunibert denkt es zu Ende, bevor es ein anderer sagt. Die Wirtin sagt nichts. Sie holt den großen Rucksack vom Haken.

| Ort | Schwert | Schild | Laterne | Abwarten |
| --- | --- | --- | --- | --- |
| **Lichtung der alten Frau** (Schwert) | Mitten hinüberlaufen. Der Drache sieht ihn gar nicht an. `gier` | Ihr einen grauen Kiesel für das leere Brett bringen. „Der kann nichts.“ – „Eben.“ `bezahlt`. Wer das schon hat, bekommt nasses Moos: `nass` | Im Farn liegen und zusehen: Mittags knistert es im Haus, nasses Moos macht es still. `nass` | Er wartet, bis der Schatten fort ist. Kein Wort. Er sieht: Als die Sonne mittags ins Fenster scheint, kommt der Drache tiefer |
| **Schmiede** (Schild) | Etwas zum Zupacken. `zange` | Etwas, worauf er sicher steht. `sohlen` | Zusehen, wie kaltes Eisen rot wird. `glut` | Er tritt den Blasebalg. Kein Wort. Er sieht: Die rote Stange wird außen schwarz, sobald sie im Zug liegt |
| **Hang des Köhlers** (Laterne) | Das Loch im Meiler zuschaufeln. `wiedergut`. Wer das schon hat, bleibt mit dem Köhler liegen und zählt: `kreis` | Den Köhler fragen, was er gesehen hat. `kreis` | Hinsehen, wie der Drache herunterkommt, quer durch die Brombeeren. `sturz` | Der Köhler schaufelt allein. Kein Wort. Er sieht: Oben am kalten Grat dreht der Drache jedes Mal um |

Wer an der ersten Wahl abwartet, sitzt hinter dem Laden, bis die Sonne sinkt.

Für alle am Abend, im Haus der alten Frau: die Regel mit dem Mittag, der Fleck aus Ruß und ihr Topf. Sie sagt: „Wer so etwas hat, der muss darauf aufpassen, Tag und Nacht.“ Am Tag des Siegs gilt der Satz dem Drachen. Sie legt Kunibert den Stein in die Hände. „Hinter ihr blubbert der Topf langsamer. Und langsamer. Dann blubbert er nicht mehr.“ Sie legt ein Scheit nach. Das hat sie lange nicht tun müssen. Niemand erklärt es.

**Nachtrag 01.01.2027 (Station 2, PR #414, vorläufig):** Die Folge sagt einiges genauer als die Notizen oben. Es gilt die Folge. Wahlen, Ziele, Wörter und Weichen sind gleich geblieben.

- **Warum der Stein fort muss:** „Wo der Stein ist, da ist auch der Drache.“ Gäbe man ihm den Stein, bliebe er hier und spuckte Feuer. In den Feuerbergen „brennt es sowieso“. An Leute dort denkt Kunibert an Tag 1 nicht; das trifft ihn erst im Dorf mit den Glocken (Tag 5). Der Stein gehörte zuerst der alten Frau (Staffel 3), darum nie „sein Stein“.
- **Warum gerade heute:** Im Frühling hat der Stein geschlafen; da saß der Drache auf dem Dach und lauschte umsonst (das Loch im Moos aus Staffel 3). Seit drei Tagen weckt ihn die Hitze, jeden Mittag, auch im Rucksack, auch im Schrank. Dann knistert er laut. Gestern hat es der Drache gehört. Der Sonnenstreifen am Fenster ist nicht mehr der Grund.
- **Warum der Drache ihn nicht holt:** Unter dem Moos ist das Dach aus Stein, die Mauern sind dick, „und für die Tür ist er zu dick“. Abends fliegt er fort, weil es kühl wird, und schläft auf den sonnenwarmen Felsen hinter dem Wald.
- **Topf und Stein:** Außen ist der Stein kalt. „Wie warm er innen ist, weiß nur der Topf.“ Das bleibt ein kleines Wunder. Im Sommer kocht der Topf ohne Feuer, im Winter und Frühling brannte eins. Als der Stein fort ist, macht sie „wieder Feuer unter dem Topf, wie alle anderen“.
- **Nach Süden** knistert er nur ganz leise, das hört kein Drache. Mittags knistert er laut.
- **Mit `nass`** denkt Kunibert am Abend selbst: „Also Moos. Viel nasses Moos.“
- **Der Topf mit der Glut** steht nachts draußen im Hof, nicht am Brunnen (der steht auf dem Dorfplatz).

**Glut schläft draußen.** Wer den kleinen Topf hat, hört es vom Schmied: „Und nachts stellst du sie vor die Tür. Glut schläft draußen. Nie da, wo du schläfst.“ In der ersten Nacht steht der Topf im Hof, auf dem Stein neben dem Brunnen.

**Das Lied (für alle, am Abend):** Der Kutscher sagt: Für einen weiten Weg braucht man ein Lied. Er kennt drei und pfeift sie an: eins geht wie ein Pferd im Trab (Schwert), eins steigt wie eine Treppe (Schild), eins hört auf wie eine Frage (Laterne). Diese Wahl gewinnt nichts und kostet nichts. Kunibert pfeift sein Lied auf der Treppe, weil er denkt, es hört keiner. Es kommt an Tag 2 und Tag 5 wieder. Und am letzten Abend der Staffel summt es jemand in der Küche (Abschnitt „Das Lied“).

Kleine Wahlen: (a) Am heißen Morgen: den Kopf in den Brunneneimer stecken, der Wirtin beim Lädenschließen helfen oder nachsehen, was die Dohle im Eimer sucht. (b) Was kommt als Erstes in den Rucksack: das Seil, die warmen Socken oder ein Apfel? (Nichts davon zählt später.)

### Tag 2: Hinauf zum Pass

Der Wagen steht vor dem Gasthaus. Die Wirtin bindet ihren Kupferkessel auf den Rucksack: „Der Kessel kommt wieder mit heim.“ Der Schmied bringt den Kasten: „Einen Kasten, der hält, was heiß ist, den kann ich jetzt.“ Nur warm darf er nicht werden: „Dann schrumpft das Leder, und es leuchtet aus jeder Ritze.“ Auf der Bank sitzt schon die alte Frau: „Bis zum Pass. Weiter gehe ich nicht. Weiter war ich schon.“ Und: „Wer mich nicht fragt, bekommt manchmal eine Geschichte.“ (Hinweis für die kluge Stelle.) Mit `wiedergut` steht der Köhler am Wagen und bringt einen Topf Glut (`glut`; wer schon einen hat, bekommt Kohle dazu). Er sagt, wozu: oben am Pass die Finger wärmen, und unten wird sie auch zu etwas gut sein. „Und nachts bleibt sie vor der Tür.“

Am steilen Stück kommt eine **kleine Wahl** ohne Wort: schieben (Schwert), dem Braunen im Helm Wasser bringen (Schild) oder nachsehen, was im Bündel der alten Frau ist (Laterne: ihre Kelle). Wer abwartet, sitzt als Einziger auf dem Wagen und sieht als Erster den Schnee am Pass. Mittags wird der Stein wach, und die Tränke macht ihn still.

| Abend am Pass | Schwert | Schild | Laterne | Abwarten |
| --- | --- | --- | --- | --- |
| **Was tut Kunibert an diesem Abend?** | Auf den Felsen steigen und nach Süden sehen: Der Berg wird hell und dunkel, wie einer, der schnauft. `atem` | Den Braunen zudecken. `pferd`. Wer das schon hat, hört vom Kutscher die Geschichte mit dem Milchkannendeckel: `gier` | Zurücksehen: Der rote Punkt kreist linksherum. `kreis` | **Klug:** Er setzt sich zur alten Frau und fragt nichts. Sie erzählt von den Linien. `linien` |

Danach hilft, was er mitgebracht hat: Mit `pferd` zeigt ihm der Kutscher, wie die Schlucht zurückruft (`echo`). Mit `bezahlt` erklärt ihm die alte Frau die Linien (`linien`). Der Drache hat gemerkt, dass der Stein fort ist, und dreht nach Süden. Der Topf mit der Glut steht nachts hinter der Hütte: „Der Herd hat einen Schornstein, und der Topf hat keinen.“ Kunibert zieht dafür das zweite Paar Socken an.

Kleine Wahlen, zusätzlich: (a) Beim Winken im Dorf: aufstehen, den Hut schwenken oder sich nach dem Fenster im Dach umsehen. (b) Schnee im Sommer: einen Schneeball werfen, eine Handvoll in den Helm legen oder nach Spuren sehen (es war ein Hase).

**Nachtrag 01. und 02.01.2027 (Station 1, PR #418, und Station 2, PR #420, vorläufig):** Die Folge sagt einiges anders als die Notizen oben. Es gilt die Folge. Große Wahlen, Ziele, Wörter und Weichen sind gleich geblieben.

- **Die kleinen Wahlen sind andere:** wie Kunibert den Hund vom Müller zu Hause lässt (am Morgen), das steile Stück, wer da pfeift (ein Murmeltier, am Nachmittag) und wohin mit dem Kessel, bevor der Drache ihn sieht (am Abend, nach der großen Frage).
- **Der Mittag hat eine Frist:** Mittags wird der Stein wach. Oben steht ein Trog mit eiskaltem Wasser, bis dahin müssen sie es schaffen. Das sagt der Kutscher schon am Morgen. Mit `nass` muss das Moos dort hinein, denn länger bleibt es nicht nass.
- **Warum der Drache sucht:** Am Morgen schläft er noch. Mittags hört er den Stein knistern (ohne `nass`) oder er horcht umsonst (mit `nass`). Woher es kam, weiß er nicht. Also fängt er beim Wald an, „wo der Stein gestern Mittag gelegen hatte“, und jede Runde wird größer. Am Abend hat er unten alles abgesucht, und die Berge kommen dran. Am Schnee glänzt nichts, nichts knistert, und kalt ist es auch. Da fliegt er um die Berge herum nach Süden, dorthin, wohin auch Kunibert will. Das sagt Kunibert selbst.
- **Was ihm egal ist:** Er sieht auch ein Pferd. Er sucht einen Stein.
- **Kaltes Wasser:** „Im Kalten schlief der Stein wieder ein.“ Das hört jeder ohne `nass` schon heute.
- **Der Kasten** versteckt das Leuchten, das Knistern nicht. Heiß werden darf er nicht von außen: „Nur stell den Kasten nie ans Feuer!“ Sonst schrumpft das Leder, und es leuchtet aus der Ritze.
- **Der Pfiff:** „Kommt etwas Großes, dann pfeift er, und alle sind weg.“ Das erklärt der Kutscher am Nachmittag, und am Abend warnt es alle.
- **Kein Feuer auf dem Pass:** „Ein Feuer hätte der Drache gesehen.“ Darum gibt es kalte Suppe von der Wirtin. In die Hütte können sie nicht, die Tür quietscht.
- **Der Kessel** glänzt in der Abendsonne „rund und rot. So hatte früher der Stein geglüht.“ Heute muss Kunibert ihn verstecken, an Tag 3 stellt er ihn mit Absicht hin. Auch der Helm glänzt. Im Kessel sitzt die Dohle. Drei Knoten hat die Wirtin gemacht. Warum, versteht Kunibert am Abend: „Ach so.“
- **Wie der Stein in den Berg kam,** fragt hier der Kutscher, und die alte Frau sagt es ihm. Danach fragt in dieser Staffel keiner mehr danach.
- **Die Linien** (mit `bezahlt`) kommen vor dem Pfiff, das Echo (mit `pferd`) danach. In beiden Fassungen und beim Abwarten sagt die alte Frau, dass die Linien Wege sind und dass die dünnste dahin führt, wo sie war.
- **Den Berg** hört Kunibert vom Felsen aus auch zischen. An Tag 4 (`fl_wasser_kennt`) passt „Dort hat Kunibert es nur gesehen“ darum nicht mehr.
- **Die Glut** wärmt am Abend die Finger, bekommt Kohle und dick Asche und „schläft draußen“. Die zweiten Socken kommen nicht vor.

### Tag 3: In der Schlucht

Abschied am Pass. Der Kutscher will sich nach einem Weg außen herum umhören. Die alte Frau sagt ihren Rätselsatz und dreht sich nicht mehr um. Dann ist Kunibert allein, bis auf die Dohle.

| Weg | Schwert | Schild | Laterne | Abwarten |
| --- | --- | --- | --- | --- |
| **Welchen Weg nimmt Kunibert durch die Schlucht?** | Durch das Bachbett: Er fällt hinein und sagt Au, und die Schlucht sagt auch Au. `echo` | Auf dem nassen Steig: Das Moos hält ihn und kühlt den Kasten. `nass` | Durch die Höhle: Rußflecken an der dünnsten Linie. `linien` | Er wartet auf besseres Licht. Kein Wort. Er sieht: Der rote Punkt zieht schon über dem Faden Himmel hin und her |

Dann für alle **die einzige Takt-Stelle der Staffel.** Es ist Mittag, und Kunibert hat es in der engen Schlucht nicht gemerkt. Der Stein leuchtet, der Drache kommt. Kunibert versteckt den Stein und stellt den blanken Kupferkessel als Köder in die Sonne, ein Seil am Henkel. Frage: „Wann zieht Kunibert am Seil? Drück eine Taste, wenn es so weit ist.“ Erst schlagen die Flügel, dann hören sie auf, und es saust.

| Wann gedrückt | Was geschieht | Wort |
| --- | --- | --- |
| zu früh (die Flügel schlagen) | Der Drache hüpft dem Kessel nach, an Kunibert vorbei, und sieht ihn nicht | `gier` |
| im Takt (es saust) | Der Kessel springt zur Seite, der Drache saust vorbei und durch drei Wacholderbüsche | `sturz` |
| gar nicht | Der Drache trägt den Kessel davon und lässt ihn fallen. Er fällt lange, wie eine Glocke, die eine Treppe hinunterfällt | nichts |

Auf jedem Weg hat der Kessel danach eine Beule. Kunibert kocht zum ersten Mal selbst eine Suppe. „So gut wie die der Wirtin ist sie nicht. Aber sie ist von ihm.“ Das Feuer brennt vor dem Felsdach, nicht darunter, und Kunibert gießt es mit dem Abwaschwasser aus. Der Topf mit der Glut steht ein gutes Stück weg hinter einem Stein.

Kleine Wahlen: (a) Der Abschied: dem Braunen etwas ins Ohr sagen, dem Kutscher das letzte Stück Kuchen geben oder dem Wagen nachsehen, bis er weg ist. (b) Was kommt in die Suppe: die ganze Zwiebel, ein Kraut vom Bach oder erst einmal ein Löffel zum Probieren?

**Nachtrag 02.01.2027 (Station 1, PR #421, vorläufig):** Der Entwurf sagt einiges anders als die Notizen oben. Die große Wahl, der Takt, Wörter und Ziele sind gleich geblieben; gerechnet ist die Staffel danach noch einmal (Siegchance unverändert).

- **Die kleinen Wahlen sind andere:** wie Kunibert dem Kutscher beim Abschied hilft, wie er seinen Käse vor der Dohle schützt, was er mit der Beule tut und wie er die beleidigte Dohle ans Feuer holt. Mit dem Takt sind es sechs Entscheidungen auf jedem Weg.
- **Das Rätsel ist eine Antwort ohne Frage.** Kunibert fragt: „Wen kann ich nicht festhalten?“ Die alte Frau sagt: „Das war die Antwort. Die Frage kommt noch.“ Er probiert den Satz den ganzen Tag aus, am Moos, im Echo, am Käse, an der Suppe und an der Dohle. Ganz passt er nie. **Das ist ein Versprechen für Tag 6 und 7:** Dort muss die Frage wirklich fallen, kurz vor den drei tiefen Tönen, sinngemäß: Und wenn er wieder herauskommt? Wie soll ich ihn da festhalten?
- **Der Mittag:** Kunibert will auf die Sonne achten und den Stein in den Bach legen. Unten in der Schlucht sieht er keine Sonne. Sein Bauch knurrt zur richtigen Zeit, aber darauf hört er nicht. Den Stein hat er in der Hand, weil die Schlucht sich teilt und er hören will, wo Süden ist. Er steckt ihn sofort zwischen die Steine im Bach, nicht unter den Helm. Der Drache hat das Leuchten trotzdem gesehen.
- **Der Takt wird vorher geübt:** Die Dohle holt den Käse auf jedem Weg mit denselben Zeichen (Flapp, flapp, flapp. Dann nicht mehr flapp. Es saust kurz.). Die Regel dazu sagt keiner.
- **Warum der Drache jedes Mal fortfliegt:** Er merkt, dass es nur Kupfer ist. Abends schläft er irgendwo im Warmen, darum darf Kunibert ein Feuer machen.
- **Die Beule vertreibt die Dohle,** und am Abend passt sie ihr genau. Statt „Aber sie ist von ihm“ schmeckt die Suppe auf einmal, als die Dohle wieder da ist.

### Tag 4: Am großen Fluss

Die Schlucht hört auf. Der Fluss ist breit wie zehn Dorfplätze, und dahinter stehen klein drei schwarze Berge. Die Fährfrau fragt neun Dinge hintereinander und wartet auf keine Antwort. „Hier hat es keiner eilig. Außer dem Eisvogel!“ (Hinweis für die kluge Stelle.)

| Überfahrt | Schwert | Schild | Laterne | Abwarten |
| --- | --- | --- | --- | --- |
| **Wie will Kunibert über den Fluss?** | Zu Fuß über die Sandbänke. Die vierte ist Schlamm. Die Fährfrau gibt ihm Holzsohlen. `sohlen` | Am Seil mitziehen. Unter ihrer Bank glimmt es unter der Asche. `glut` | Lange ins Wasser sehen: Es zittert und wird still, drei Atemzüge lang. `atem` | **Klug:** Er wartet auf die Fähre und sieht den Eisvogel stürzen. `sturz` |

Wer das Wort schon hat, bekommt eine eigene Fassung: Die Fährfrau zeigt ihm, wie man die Riemen kreuzt, oder legt ihm harte Kohle dazu.

Mittag, mitten auf dem Fluss: **Der Drache kommt tief herunter.** Ohne `nass` ist der Stein wach geworden, mit `nass` sieht er nach, was auf dem Wasser so glitzert. Seine Flügel machen Wellen, sein Feuer geht als langer Streifen quer über das Wasser, weit weg von der Fähre, und der halbe Fluss wird weiß vor Dampf. Zum ersten Mal fragt die Fährfrau nichts. Dann eine **kleine Wahl** ohne Wort: „Wo verstecken sie sich?“ Mitten im Dampf, den er selbst gemacht hat (Schwert), mit elf Ziegen unter dem alten Boot (Schild) oder still zwischen Treibholz (Laterne). Wer abwartet, den schiebt der Wind seiner Flügel ans andere Ufer. Danach das Gewitter: Nass wird er nicht gern, er dreht ab. Im Blitz sieht Kunibert die drei Berge, „der mittlere oben offen wie ein Topf ohne Deckel“. Dann die zehnte Frage der Fährfrau, die erste mit Antwort: „Hattest du keine Angst?“ – „Doch.“ Die Suppe kocht draußen im Sand. Auch die Glut bleibt nachts draußen, in einem Haus aus drei Steinen. Die Fährfrau: „Wo Glut schläft, schlafe ich nicht.“

Kleine Wahlen, zusätzlich: (a) Welche von den neun Fragen beantwortet Kunibert: die nach dem Helm, die nach der Dohle oder die nach dem Rucksack? (b) Am Abend: Fischsuppe rühren, der Ziege Grete den Umhang lassen oder durch das Loch im Bootsboden die Sterne suchen.

### Tag 5: Das Dorf mit den Glocken

Überall hängen Glocken, und in jeder steckt ein Lappen. Der Stein knattert so nah an den Bergen, dass ihn alle hören. Die Alte sagt es: „Der Stein. Den hat vor vielen Jahren eine weggetragen, eine junge Frau mit einem Topf unter dem Arm.“ Der Drache flog ihr nach, und das Dorf hat ihn nicht vermisst. „Und nun bringst du ihn uns zurück?“

| Am Morgen | Schwert | Schild | Laterne | Abwarten |
| --- | --- | --- | --- | --- |
| **Wie antwortet Kunibert dem Dorf?** | Die ganze Wahrheit sagen, auch das Schlimme. „Du sagst es wenigstens.“ `glocken` | Erst einmal mit anpacken, am Waschplatz. `nass` | Zurückfragen und zuhören: Er sah nur den blanken Eimer, nie den Mann daneben. `gier` | Er sagt nichts, und die Leute müssen kochen. Kein Wort. Ein Kind schenkt ihm einen Blick auf sein Glöckchen |

| Am Nachmittag | Bringt, was noch fehlt |
| --- | --- |
| **Schwert:** beim Glockengießer am Ofen | zuerst `zange`, sonst `glut`, sonst darf er eine Glocke gießen |
| **Schild:** auf dem Platz bei den Leuten | zuerst `sohlen`, sonst `glocken`, sonst ein Stück schwarzer Kuchen |
| **Laterne:** beim Türmer | zuerst `atem`, dann `kreis`, dann `sturz`, sonst setzt er ihm seinen Hut auf |
| **Abwarten** | Er nimmt den ganzen Nachmittag für die Kinder den Helm ab und auf. Kein Wort. Er sieht: Unter dem Drachen geht eine Ziegenherde heim, und er sieht nicht einmal hin (Saat für Tag 7) |

Für alle: Der Weg hinauf hat drei Stücke, erst Asche, dann Dampf, dann den Rand. Am Abend sieht Kunibert vom Turm in den Schlund. Die Alte: „Er hat davor gelegen, so lange ich denken kann, und hat nie hineingesehen. Er sieht nur, was andere haben.“ Da fällt Kunibert ein, wie es gehen könnte. Die Aufgabe ist ausgesprochen: unterwegs dunkel, oben heiß. Warum nicht einfach schwarz hineinwerfen? „Dann ist der Stein fort, aber der Drache nicht.“ Der Glockengießer sagt seine zwei Sätze über Holz und über Heißes (Abschnitt „Die Regeln der Reise“).

**Die Frage der Alten bekommt auf jedem Weg eine Antwort.** Ohne `glocken` sagt Kunibert es am Tisch: „Ja. Er ist mir nachgeflogen, und das ist schlimm für euch. Ich will ihn nicht hierlassen. Wie das geht, weiß ich noch nicht.“ Die Alte nickt nicht. Aber sie schiebt ihm die Suppe hin. Von den Glocken sagt sie kein Wort. Der Topf mit der Glut steht nachts vor der Werkstatt, im Freien. Der Glockengießer: „Und nachts vor die Tür damit, wie mit dem Hund!“

Kleine Wahlen: (a) Was dürfen die Kinder ausprobieren: den Helm, die Laterne oder den Umhang? (b) Die sehr scharfe Suppe: aufessen, höflich blasen oder nachsehen, was darin schwimmt. (c) Welche Glocke gefällt ihm am besten: die größte, die kleinste oder die, die falsch klingt?

### Tag 6: Der schwarze Berg

Vier Fragen (Tabelle im Abschnitt „Der Berg“). Vor jeder Frage erinnert ein Sinnesreiz an das, was Kunibert weiß oder hat (nie eine Liste, nie ein Tipp).

**Umkehr:** Jede Umkehr endet am Abend im Dorf, mit scharfer Suppe und ohne Tadel. Jemand hilft mit genau dem Ding, das gefehlt hat. Hat Kunibert das Ding schon und hat nur etwas nicht zusammengepasst, bekommt er kein Wort: Dann sagt eine Figur, was es war. Den Stein bringt er immer wieder mit herunter, meist mit Seil und Kessel. Vom Turm sieht er: Der Drache hat sich oben an den Rand gelegt, da, wo der Weg durch die Asche ankommt. „Er hat gemerkt, dass sein Stein ganz nah ist. Also muss er nicht mehr suchen.“ (Das stimmt auch für den, der gar nicht losgegangen ist, `u_gewartet`.) Der Weg durch die Asche ist zu. „Dann eben anders.“ Die Alte sagt: „Das ist kein Berg für einen Tag. Die mit dem Topf hat auch zweimal losgehen müssen.“

| Ende | Was passiert | Am Abend |
| --- | --- | --- |
| `u_stiefel` (`kam_asche`) | Die Asche läuft ihm heiß in die Stiefel | Ein Mädchen stellt Holzsohlen neben den Teller. `sohlen` |
| `u_umhang` (`kam_asche`) | Er macht den Umhang nass, wie er es gelernt hat. Aber der dünne Stoff ist auf halbem Weg trocken | Die Wäscherin: „Nass war schon richtig. Aber nass reicht nicht. Dick muss es sein.“ `nass` |
| `u_schatten`, `u_gewartet` (`kam_asche`) | Er weiß nicht, wann der Drache nicht hersehen kann | Der Türmer zeigt die Runde und die blinde Stelle. `kreis` |
| `u_zischen` (`kam_dampf`) | Er springt, als es gerade zischt, und steht wieder am Anfang | Der Türmer legt seine Hand auf die große Glocke. `atem` |
| `u_im_kreis` (`kam_dampf`) | Er schlägt an den Kessel, aber im Dorf stecken noch die Lappen. Er geht im Kreis | Die Alte zieht den Lappen aus ihrer Glocke. `glocken` |
| `u_dicke_linie` (`kam_dampf`) | Die dickste Linie endet am Schlamm | Die Alte zeichnet Linien in die verschüttete Suppe. `linien` |
| `u_warm` (`kam_dampf`) | Er wartet, bis der Dampf weg ist. Er geht nie weg | Der Türmer: „Er atmet.“ `atem`. Wer es weiß: „Länger macht er nie Pause.“ |
| `u_zu_kurz` (`kam_rand`) | Die kleine Schaufel reicht nicht in den Spalt, und der Kessel passt nicht hinein | Der Glockengießer legt die Zange auf den Tisch. `zange` |
| `u_kein_feuer` (`kam_rand`) | Späne und Wut machen keine Glut | Der Glockengießer: „Langsam!“ `glut` |
| `u_nasse_glut` (`kam_rand`) | Der nasse Stein löscht die Glut | „Nass und Glut, das sind zwei, die sich nicht mögen!“ Kein Wort, aber neue Glut |
| `u_viele_linien` (`kam_rand`) | Der ganze Fels ist voller Linien | Die Alte: „Der dünnsten. Nur der.“ `linien` |
| `u_abendwind` (`kam_rand`) | Der Mittag ist schon vorbei | „Morgen ist auch ein Mittag.“ Der Türmer: „Aber der wartet auf keinen, der noch unterwegs ist.“ Kein Wort |
| `u_verschlafen` (`kam_rand`) | Der nasse Stein verschläft auch diesen Mittag | Die Wäscherin: „Fast zu gut.“ Kein Wort |
| `u_sims` (`kam_rand`) | Mit der Schaufel kommt der Stein nur bis auf das Sims | Der Glockengießer macht vor, wie man mit der Zange wirft. `zange` |
| `u_weich` (`kam_rand`) | Die rote Zange biegt sich | „Heiß machen kann sie. Werfen kann sie auch. Aber nicht beides hintereinander!“ Kein Wort |
| `u_zurueckgeholt` (`kam_rand`) | Er denkt, der Drache meint ihn | Ein Mann erzählt von seinem Eimer. `gier` |
| `u_ausgekuehlt` (`kam_rand`) | Der Stein wird auf der Kante schwarz. Kunibert zieht ihn weg, bevor der Drache da ist | „Außen heiß ist schnell kalt“, sagt Kunibert selbst. Der Glockengießer: „So etwas nimmt man gleich!“ Kein Wort |
| `u_zu_frueh` (`kam_rand`) | Er lässt los, als die Flügel noch schlagen | Ein Kind erzählt vom Misthaufen. `sturz` |
| `u_stiel` (`kam_rand`) | Der Stiel bricht, der Stein liegt unter dem Kessel | Ein neuer Stiel. „Holz hält so etwas nicht lange aus“, sagt Kunibert. Kein Wort |
| `u_flach` (`kam_rand`) | Der Drache kommt von der Seite und kann abbiegen | Der Türmer: „Wer unten fliegt, der stürzt nicht.“ Er zeigt auf die große Glocke. Kein Wort |
| `u_dunkel` (`kam_rand`) | Er kann sich nicht entscheiden, der Stein wird dunkel | Zwei Kinder spielen Drache. „Du musst früher loslassen. Oder später. Aber irgendwann musst du.“ Kein Wort |

**Nach dem Sieg, auf jedem Weg:** Der Drache liegt in der Glut bis zum Hals, den Stein zwischen den Krallen, „wie ein Deckel auf dem Topf“, und der rote Schein wird klein (der Satz der Wirtin von Tag 1, ohne dass es jemand sagt). Jetzt hat er, was er will, und muss darauf aufpassen: Er sieht Kunibert sofort. Er brüllt und stemmt sich hoch. Da macht der kalte Wind den Stein am Rand schwarz. Er haucht ihn an, heiß und lange, wie im Herbst in der Höhle. „Aber der Wind bläst länger.“ Also taucht er ihn schnell wieder ein. „Und dalassen kann er ihn nicht: Was man hier loslässt, das sinkt.“ „Er ist böse, und er ist warm, und warm ist ihm lieber.“ Dann die drei tiefen Töne und der Satz der alten Frau: „Du kannst ihn nicht festhalten. Das muss er schon selber tun.“ Kunibert: „Jetzt hält er sich selber fest.“ Im Dorf ziehen die Kinder die Lappen aus den Glocken.

Kleine Wahl (höchstens eine): Am Morgen auf der Treppe: Was antwortet er den Kindern, ob er Angst hat? „Ein bisschen“, „Nur vor der Suppe“ oder ein Blick zum Berg.

### Tag 7: Der Weg zurück

Der Titel stimmt für beide Hälften: Nach einer Umkehr geht Kunibert zurück zum Berg, nach dem Sieg zurück nach Hause.

**Nach einer Umkehr: ein anderer Weg.** Es ist noch Nacht. Die Alte zieht Kunibert am großen Zeh. Oben am Rand liegt der Drache und bewacht den Weg durch die Asche. So lag er damals auch, sagt sie. Da ging die mit dem Topf beim zweiten Mal innen: Es gibt einen alten Gang, von der warmen Quelle bis zu einem Guckloch in der Wand des Schlunds. Gern reden sie im Dorf nicht davon. „Innen, sagt die Alte. Innen, sagt Kunibert und sucht seine Stiefel.“ Kunibert erinnert sich mit einem Satz an den ersten Versuch (`kam_asche`, `kam_dampf` oder `kam_rand`; bei `kam_asche` hat er von schwarzer Asche geträumt).

**Dieser Morgen kommt wieder, bis Kunibert gewinnt.** Darum ist nichts darin eine Neuigkeit, nichts geschieht „zum ersten Mal“, und niemand wundert sich. Er muss beim ersten wie beim fünften Mal stimmen.

**Am Morgen geben Leute Kunibert etwas in die Hand,** damit jeder Weg eine offene Stelle hat. Sie erzählen nichts Neues:

| Knoten | Was er bekommt | Wort (`merkt`) | Wann |
| --- | --- | --- | --- |
| `hilfe_weg` | Ein Kind gibt ihm einen Holzlöffel für den Kessel. In keiner Glocke steckt mehr ein Lappen | `glocken` | wenn auch `atem` fehlt |
| `hilfe_stein` | Die Wäscherin gibt ihm ihr dickes Tuch | `nass` | wenn auch `zange` und `glut` fehlen |
| `hilfe_ende` | Der Mann mit dem Deckel ohne Pfanne erzählt, was er jedem erzählt | `gier` | wenn auch `zange` fehlt |
| `hilfe_gang` | Die Alte malt ihm mit Kohle die dünnste Linie in die Hand | `linien` | wenn auch `sohlen` und `atem` fehlen |

Darum ist der Tag immer zu gewinnen. **Bei diesen vier Knoten darf man Text kürzen, aber nie `merkt`.** Ohne die vier gewinnt in 8,6 % der Wege nur noch Abwarten und in 9,3 % gar nichts (gerechnet vom zweiten Leser). `abenteuer/geruest.test.mjs` prüft es.

Die vier Fragen stehen im Abschnitt „Der Berg“. Neu gegen Tag 6 sind Weg, Tageszeit, Figuren (eine Ziegenherde) und die Aufgabe, den Stein im Warmen dunkel zu halten. Ähnliche Bilder (das Schlammloch, der Umhang) trifft kein Kind zweimal: Wer sie an Tag 6 hatte, hat danach das Wort und kommt an Tag 7 dort nicht mehr hin. Vor jeder Frage stehen höchstens zwei Erinnerungen, und die Folge der letzten Antwort steht zuletzt.

Drei Stellen, an denen man die Folge ahnen kann: Vor Frage 1 kaut die kleinste Ziege, eine weiße, schon an Kuniberts Umhang (für alle, die Folge `k_ziege2`). Läuten die Glocken, will der Drache hinunter und nachsehen, wie an Tag 5 gelernt. „Aber dann wäre der Rand leer. Also bleibt er liegen, starrt nur auf das Dorf und schüttelt den Kopf.“ Und wer ohne `echo` in den Schlund ruft (`u7_stimme`), hört es von überall zurückrufen und fährt selbst herum. Dabei kollert der Stein nach innen. „Rufen kann da unten, wer will. Der Drache sucht etwas, das leuchtet.“

**Umkehr an Tag 7:** Jede endet unten im Dorf, der Stein liegt wieder im Kasten. Niemand schenkt am Abend noch etwas, und niemand nennt eine Frist. Vorher kommt ein kleiner Nachmittag mit einer oder zwei kleinen Wahlen (unten), dann der Hinweis, dann der Abend. Der Grund war das Gerät: Bis Karte Format 12 (24.12.2026) vergaß Kunibert, was er am letzten Tag bekommen hatte. Heute behält er es; die Regel bleibt, denn er hat schon, was er braucht. „Gestern“ fällt nach einer Umkehr nicht. Dafür gibt es **genau einen Hinweis**, beiläufig und je nach Frage. Er zeigt auf etwas, das Kunibert schon hat und das an dieser Frage geht:

| Umkehr bei | Knoten | Hinweis (der erste, der passt) |
| --- | --- | --- |
| Frage 1, Hang | `faden_weg` | `glocken`: Die Seile hängen noch neben jeder Tür, eins schaukelt. Sonst `atem`: Er zählt beim Essen mit, wie lange der Dampf am Hang steht |
| Frage 2, Gabelung | `faden_gang` | `sohlen`: unten nur ein wenig schwarz. Sonst `atem`: Es zieht kühl durch die Kammer. Sonst `linien`: Er fährt mit dem Finger die dünnste nach. Sonst sagt ein Satz, was gestört hat (die Ziege oder die Sonne) |
| Frage 3, der Stein wird wach | `faden_dunkel` | `glut`: „Unten vor der Tür steht der kleine Topf. Alle gehen daran vorbei. Keiner sieht, dass es darin glüht.“ Sonst `zange`: Die Kinder stecken sie ins Regenfass, sie reicht durch das Wasser bis auf den Grund. Sonst `nass`: Das dicke Tuch hängt über dem Balken und tropft immer noch. War die Ziege dabei: „Nur an die Ziegen darfst du es nicht lassen.“ |
| Frage 4, Guckloch | `faden_ende` | `gier`: Die Kinder spielen Drache mit einem Apfel; wer ihn hinlegt und weggeht, wird nicht gefangen. Sonst `zange`: Eine Katze tappt nach dem Lichtfleck, den sie an die Mauer wirft |

Danach für alle: Die Kinder erklären, was sie anders gemacht hätten. „Es sind elf verschiedene Pläne. Einer ist ziemlich gut.“ Die Alte: „Der Gang läuft nicht weg.“

**Der Nachmittag nach der Umkehr.** Er liegt vor dem Hinweis, ist hell und lustig und hat kleine Wahlen ohne Wort. Kein Nachmittag gibt einen Hinweis; danach kommt genau ein Faden.

| Umkehr bei | Knoten | Kleine Wahl | Schwert | Schild | Laterne | Abwarten |
| --- | --- | --- | --- | --- | --- | --- |
| Frage 1 | `u7_spiel` | Die Kinder üben Anschleichen. Wer ist Kunibert? | Der Drache auf der Treppe | Eine Ziege, die letzte in der Herde | Der, der aufpasst | Er sieht zu, bis er der Eimer ist |
| Frage 2 | `u7_bild` | Er zeichnet den Berg in die Asche vor dem Turm. Was kommt noch hinein? | Ein Riese, der schläft | Eine Küche mit warmer Suppe | Eine winzige Tür | Die Dohle läuft durch das Bild |
| Frage 1 und 2, danach | `u7_mittag` | Er ist mitten in der Nacht aufgestanden. Wo schläft er am Mittag? | Auf der Bank mitten auf dem Platz | Im Heu hinter dem letzten Haus | Beim Türmer unter dem Fenster | Auf der Stufe |
| Frage 3 | `u7_schlaf` | Die Kinder trauen dem stillen Stein nicht. Wie bringen sie ihn zum Schlafen? | Mit einem lauten Schlaflied | Mit einer Decke | Mit einer langweiligen Geschichte | Er wartet mit ihnen |
| Frage 4 | `u7_erzaehlen` | Was zeigt er den Kindern zuerst? | Wie lang der Schwanz ist | Wie der Drache schnuppert | Wie man durch ein Guckloch sieht | Die Kinder erzählen es selbst |

`u7_spaeter` ist nur eine Weiche: Sie schickt Kunibert nach dem Mittagsschlaf zum richtigen Faden.

**Nach dem Sieg an Tag 7:** Kunibert sieht vom Guckloch hinunter. Der Drache deckt die Glut zu wie ein Deckel den Topf. Er brüllt und schiebt sich hoch, der Stein wird am Rand schwarz, er haucht, der Wind bläst länger, und er taucht ihn schnell wieder ein. Wieder die drei tiefen Töne und der Satz, und dazu der von Tag 1: „Denn wer so etwas hat, der muss darauf aufpassen, Tag und Nacht.“ Im Dorf nickt er nur, und die Glocken fangen an zu läuten. Kunibert sagt: „Jetzt hält er sich selber fest.“ Dann steht schon der Wagen da.

**Damit dieser Tag nicht zu lang wird** (Berg und Heimreise an einem Tag), ist er überall gekürzt. Die Notiz ist hier fast schon der Text. Gezählt sind alle Wörter mit den Fragen und Ansagen, ohne die Notizen in Klammern, über alle 16 384 Auswahlen der vierzehn Wörter:

| Weg an Tag 7 | im Mittel | kürzester bis längster | Wahlen |
| --- | --- | --- | --- |
| Der Morgen danach (Sieg an Tag 6) | 1 231 | 1 172 bis 1 292 | 4 |
| Sieg an Tag 7 | 1 662 | 1 538 bis 1 799 | 4 |
| Umkehr bei Frage 1 | 781 | 698 bis 904 | 3 |
| Umkehr bei Frage 2 | 988 | 891 bis 1 115 | 4 |
| Umkehr bei Frage 3 | 1 029 | 933 bis 1 142 | 4 |
| Umkehr bei Frage 4 | 1 223 | 1 098 bis 1 354 | 5 |

Die Messlatte erlaubt 1 800. **Wer auf dem Weg zum Sieg etwas dazuschreibt, streicht an anderer Stelle,** auch bei den Helfern am Morgen, aber dort nie das Wort (`merkt`). Nach einer Umkehr ist noch Luft.

**Nach dem Sieg an Tag 6: der Morgen danach.** Je ein Satz, wie es gelang (`o_wurf`, `o_kante`, `o_sturz`). Dieser Tag ist nur Heimweg, darum hat er vier **kleine Wahlen** ohne Wort, etwa alle 300 Wörter eine. Ab dem Waldrand kommt keine mehr: Der letzte Abend gehört der Stille.

| Knoten | Frage | Schwert | Schild | Laterne | Abwarten |
| --- | --- | --- | --- | --- | --- |
| `nachher` | Was tut er mit dem halben Vormittag? | Noch einmal hinauf an den Rand | Dem Glockengießer die große Glocke gerade hängen | Vom Turm nach Norden sehen | Am Brunnen sitzen |
| `reisefertig` | Wie sagt er dem Dorf Auf Wiedersehen? | Auf den Kessel schlagen, und alle Glocken antworten | Jedem die Hand geben | Die winzige Glocke suchen, die der Dohle gefällt | Dastehen, bis die Alte sagt: „Geh schon.“ |
| `heim_fluss` | Was tut er auf der Fähre? | Mit am Seil ziehen, immer langsamer | Der kleinsten Ziege Platz machen | Nach Süden sehen: Der Berg atmet tiefer | Liegen bleiben und keine Frage beantworten |
| `heim_heu` | Was tut er in der Hütte am Pass gegen den geraden Balken? | Die Bank schief stellen | Zum Braunen ins Stroh | Nach dem Licht im Tal sehen | Den Kopf schief legen |

Die Knoten von `reisefertig` bis `heim_bruecke` gehören nur zum Morgen danach. Nach einem Sieg an Tag 7 geht es kurz über `wagen` oder `karren` und `fahrt`.

**Die Heimreise (für alle, die gewonnen haben):** Mit `pferd` kommt der Braune um die Ecke, und der Kutscher muss mit. Ohne `pferd` nimmt ihn ein Eselskarren mit bis zum Fluss, dort wartet der Kutscher. Unterwegs schläft Kunibert. Ob es ein Tag war oder viele, sagt niemand. Am Wald steht die alte Frau. „Er ist drin. Und er bleibt.“ Sie: „Dann ist das Regal jetzt frei.“ Ob ihr das gefällt, sagt sie nicht.

**Der letzte Abend:** Aus der Küche summt es: Kuniberts Lied. Als er die Tür aufmacht, hört es auf. Der Schmied bekommt den leeren Kasten zurück. Die Wirtin fährt mit dem Daumen über die Beule im Kessel und hängt ihn an seinen Haken. Niemand fragt etwas. Dann bleibt sie neben dem Tisch stehen und sagt etwas, das sie noch nie gesagt hat: „Und? War es weit?“ – „Hin schon.“ Sie gibt ihm noch eine Kelle. Im Dachzimmer ist der Balken schief, genau richtig schief. Vor dem kleinen Fenster steht der Himmel voller Sterne. „Nur ganz unten im Süden, wenn man es weiß, ist er ein klein wenig rot, wie unter einem Deckel.“

Kleine Wahlen: Sie sind alle eingebaut (Tabellen oben). Die Werkstatt nimmt keine dazu: Bei der Umkehr an Frage 4 sind es schon fünf, und mehr erlaubt der Test nicht.

## Das Lied

Eine Idee aus dem ersten Entwurf, hier fertig gebaut. Das Kind wählt am ersten Abend eine von drei kurzen Melodien. Sie hilft nie beim Rätsel. Aber sie ist das Einzige, was das Kind ganz allein ausgesucht hat, und sie kommt viermal wieder:

| Tag | Wo | Wer |
| --- | --- | --- |
| 1 | Auf der Treppe, leise. In der Küche hört das Klappern einen Augenblick auf | Kunibert pfeift. Die Wirtin hört es; das sagt niemand |
| 2 | Auf der Brücke. Die Wirtin steht in der Tür | Kunibert, dazu der Kutscher, falsch und fröhlich |
| 5 | Beim Abwaschen, auf drei zugestopften Glocken | Die Kinder im Dorf |
| 7 | Aus der Küche, bevor Kunibert die Tür aufmacht | Die Wirtin summt. Niemand sagt etwas dazu |

Wer am ersten Abend abwartet, nimmt kein Lied mit. Dann summt es am Ende drei Lieder durcheinander, so wie der Kutscher sie gepfiffen hat. Das Summen kommt **vor** der Frage der Wirtin, damit die Frage allein steht.

Preis: vier neue kurze Stücke zum Pfeifen und vier zum Summen (`lieder_drei`, `lied_…`, `summen_…`). Die Melodien müssen neu und eigen sein, kein bekanntes Lied.

## Die Dohle und die Kinder

Die Dohle hilft nie beim Rätsel und spricht nicht.

| Tag | Die Dohle |
| --- | --- |
| 1 | Badet im Brunneneimer und nimmt einen blanken Knopf mit |
| 2 | Kommt im Gerüst nicht vor (Vorschlag: Sie sitzt auf dem Wagen, und niemand hat sie eingeladen) |
| 3 | Sitzt auf dem Rucksack, zieht am Riemen vom Kessel, sucht den richtigen von zwanzig Kuniberts und schimpft |
| 4 | Bringt ein Stück Zwiebel, das ihr nicht schmeckt |
| 5 | Findet die falsch klingende Glocke großartig |
| 6 | Sitzt auf Kuniberts Helm, weil ihr der Boden zu warm ist |
| 7 | An der letzten Tür im Dorf fehlt eine winzige Glocke. „Die Dohle sieht zum Himmel.“ Im letzten Absatz der Staffel klingelt es in der Dachrinne, winzig und hell, nur einmal |

Die Kinder im Dorf mit den Glocken fragen alles auf einmal, haben elf Pläne und sind nie in Gefahr: Sie dürfen nur bis zum letzten Haus mit.

## Abwarten: die vierte Wahl

Jede Wahl hat den Weg „niemand drückt“. Klug ist er an vier festen Stellen:

| Stelle | Warum Abwarten klug ist | Hinweis davor |
| --- | --- | --- |
| Tag 2, Abend am Pass | Die alte Frau erzählt nur, wenn man sie nicht fragt | Sie selbst am Morgen: „Wer mich nicht fragt, bekommt manchmal eine Geschichte.“ |
| Tag 4, am Ufer | Wer es nicht eilig hat, sieht den Eisvogel stürzen | Die Fährfrau: „Hier hat es keiner eilig. Außer dem Eisvogel!“ |
| Tag 6, Frage 3 | Mittags wird der Stein von selbst wach. Das hat Kunibert an jedem Tag erlebt | Die Regel von Tag 1, der Mittag an jedem Tag, und vor der Frage der kurze Schatten |
| Tag 7, Frage 4 | Wer wartet, bis die Flügel zuklappen, trifft den Augenblick | `sturz` und der Flügel, der aufgeht (nicht, wenn schon zwei andere Erinnerungen da stehen) |

Überall sonst kostet Abwarten etwas Kleines und bringt kein Wort, das dort keine Taste bringt. An den großen Wahlen der Tage 1 bis 5 sieht Kunibert dafür etwas, das man im Gehen nicht sieht, und niemand macht sich über ihn lustig (Messlatte, „Zwischen den Tagen“, Lehre 8). An den Versuchstagen geht Zögern sonst nur an der ersten Frage gut aus, und nur mit `kreis`. Der Gute-Nacht-Modus nimmt überall das Schild, an der ersten Frage von Tag 7 die Laterne. So gewinnt er nie.

## Was das Skript zeigt

Stand 23.12.2026, in dieser Sitzung gerechnet: alle sieben Tage als Gerüst, acht Anfänge (jede Auswahl aus `pferd`, `wiedergut`, `bezahlt`). Die Spalte für Staffel 3 steht in deren Gerüst.

| Frage | Staffel 4 | Staffel 3 |
| --- | --- | --- |
| Wege durch die Staffel mit Tasten | 2 567 780 892 (vor dem zweiten Gegenlesen 767 450 700) | 157 279 282 |
| davon mit Sieg (Tag 6 oder 7) | 811 281 798 (31,6 %; vorher 47,2 %) | 30,5 % |
| Wege mit dem Abwarten als vierter Wahl | 151 652 918 208, davon mit Sieg 20,3 % (vorher 26 729 593 152 und 37,0 %) | 1 860 355 491, davon mit Sieg 34,8 % |
| verschiedene Pläne, die gewinnen | 158: 67 an Tag 6 und 91 an Tag 7 | 160 |
| Sieg gleich beim ersten Versuch möglich | 80,4 % der Wege mit Tasten (Grenze der Tests: 85 %); 65,6 % aller Wege | 84,7 %; 69,0 % |
| Nach einer Umkehr an Tag 6: Sieg an Tag 7 möglich | immer (600 665 856 von 600 665 856 Fällen) | immer |
| Wer muss einen früheren Tag wiederholen? | niemand | niemand |
| Sackgassen nach Tag 1 bis 6 | keine | keine |
| Sieg durch Raten an Tag 6, wenn dort möglich | im Mittel 6,2 % (je nach Stand 0,0 % bis 40,7 %) | 6,0 % (bis 49,4 %) |
| Sieg durch Raten an allen Tagen, über beide Versuche | 19,5 % (Grenze: 20 %) | 18,2 % |
| Immer dieselbe Taste an Tag 6 | Schwert 0 %, Schild 0 %, Laterne 0 % | 0 %, 0 %, 0 % |
| Sieg, wenn nie jemand drückt | nein (Abwarten und Gute Nacht) | nein |
| Abwarten vor Tag 6 bringt etwas, das dort keine Taste bringt | nur an den zwei klugen Stellen (Tag 2 und Tag 4) | nur an den zwei klugen Stellen |
| Abwarten an Tag 6 und 7: danach noch ein Sieg möglich | Tag 6 bei Frage 3 (klug) und Frage 1; Tag 7 bei Frage 4 (klug) und Frage 1 | bei Frage 4 und Frage 1 |
| Wahlen je Weg, höchstens | Tag 1: 3; Tag 2 bis 5: 2 (Tag 3 mit dem Takt); Tag 6: 4; Tag 7: 5 (vorher 4) | Tag 6 und 7: 4 |
| Wörter ohne Wirkung | keine | keine |
| Zwei Tasten mit demselben Ziel | keine | keine |

**Nachtrag 25.12.2026:** Seit Tag 1 als Folge da ist (PR #389), rechnet das Skript diesen Tag mit seinen kleinen Wahlen: 69 330 084 084 Wege mit Tasten, 9 705 786 765 312 mit dem Abwarten, an Tag 1 höchstens 6 Wahlen je Weg. Alle Anteile in der Tabelle sind gleich geblieben (31,6 %, 20,3 %, Raten 19,5 % und 6,2 %, 158 Pläne). Mit jeder weiteren Folge ändern sich die Wegezahlen wieder.

**Warum sich nach dem zweiten Gegenlesen nur die ersten drei Zeilen und die Wahlen je Weg geändert haben:** Das Skript zählt Wege, und eine kleine Wahl macht aus einem Weg vier, ohne am Ausgang etwas zu ändern. Am Morgen danach kamen drei dazu (mal 64), nach einer Umkehr bei Frage 1 und 2 zwei (mal 16), bei Frage 3 und 4 eine (mal 4). Der Weg zum Sieg an Tag 7 bekam keine: Es sind wie vorher 9 551 854 016 Wege. Umkehren und Morgen danach werden also öfter gezählt, darum sinkt der Anteil der Siege. Leichter oder schwerer ist nichts geworden: Raten, erster Versuch, Pläne und die Fälle nach einer Umkehr sind genau gleich.

Was die Zahlen sagen (Einschätzung): Der erste Versuch ist etwas schwerer als im Frühling und leichter als im Winter. Raten über beide Versuche liegt mit 19,5 % knapp unter der Grenze. Das kommt von der Hilfe am Morgen von Tag 7 und davon, dass `atem` und `glut` viele Quellen haben. **Wer noch eine Quelle für ein Wort dazunimmt, reißt die Grenze leicht.** Die 40,7 % (33 von 81 Tastenfolgen) gelten nur für Kinder, die fast alles gefunden haben.

**Stellschrauben, wenn es zu leicht oder zu schwer wirkt:** `atem` am Fluss (Tag 4) streichen senkt den ersten Versuch auf rund 76 %. Die Folge, dass die Ziege beim Fühlen stört, senkt das Raten um knapp 2 Punkte; wer sie streicht, liegt bei 21,2 % und damit über der Grenze. Beide Werte sind am 23.12.2026 neu gerechnet (75,9 % und 21,2 %).

Was die Zahlen nicht sagen: ob es Kindern Spaß macht, ob sie die Hinweise finden und ob die Schwierigkeit stimmt. Gezählt sind Wege, nicht Kinder.

**Wo eine Taste in manchen Ständen nichts Neues bringt** (kein Fehler, beim Schreiben im Blick behalten): Tag 2 bei der Laterne, Tag 3 beim Schwert und bei der Laterne, Tag 4 bei der Überfahrt und Tag 5 am Nachmittag, wenn Kunibert das Wort schon kennt. Dafür stehen eigene Fassungen im Gerüst (`…_kennt`, `…_fertig`): Kunibert sagt, was er weiß, und die Szene bestätigt es oder zeigt etwas Neues zum Hören. Die Straße (Tag 2) und das Versteck auf dem Fluss (Tag 4) sind mit Absicht kleine Wahlen ohne Wort.

## Neue Wörter (stehen in `abenteuer/staffel-4.json`)

| Wort | Ab Tag | Wirkt |
| --- | --- | --- |
| `nass` | 1 | Mittag an Tag 2, 4 und 5 (Text); eigene Fassungen an Tag 3 und 5; Tag 6, Frage 1; Tag 7, Frage 3 |
| `zange` | 1 | Tag 5 (Ofen); Tag 6, Frage 3 und 4; Tag 7, Frage 3 und 4 |
| `sohlen` | 1 | Tag 4 (eigene Fassung), Tag 5 (Platz); Tag 6, Frage 1; Tag 7, Frage 2 |
| `glut` | 1 | Tag 2, 4 und 5; am Abend von Tag 1 bis 6 ein Satz (der Topf steht draußen); Tag 6, Frage 3; Tag 7, Frage 3 |
| `kreis`, `sturz`, `gier` | 1 | Eigene Fassungen an Tag 2 bis 5; Tag 6, Frage 1 (`kreis`) und 4 (`sturz`, `gier`); Tag 7, Frage 1 (`kreis`, Abwarten) und 4 |
| `atem`, `linien` | 2 | Eigene Fassungen an Tag 3 und 4, Tag 5 (Turm, `atem`); Tag 6, Frage 2 und 3; Tag 7, Frage 1 und 2 |
| `echo` | 2 | Tag 3 (eigene Fassung und ein Satz am Abend); Tag 7, Frage 4 |
| `glocken` | 5 | Tag 5 (Platz); Tag 6, Frage 2; Tag 7, Frage 1 |
| `pferd`, `wiedergut`, `bezahlt` | mitgebracht oder 2, 1, 1 | Tag 1 und 2 (eigene Fassungen und Hilfe von selbst); `pferd` auch an Tag 7 (Ziegen, Heimfahrt); alle drei am letzten Abend oder am Waldrand |
| `lied_trab`, `lied_treppe`, `lied_frage` | 1 | Nur für den Text an Tag 1, 2, 5 und 7 |
| `spaet`, `k_nass`, `k_glocken`, `k_zange`, `k_glut`, `k_nest` | 6 | Nur für Tag 6: die Folgen zwischen den Fragen |
| `spaet2`, `k_ohren2`, `k_ziege2`, `k_beschlagen2` | 7 | Nur für Tag 7: die Folgen zwischen den Fragen. Sie enden auf „2“: Kommt der Tag wieder, verfallen sie (Karte Format 12) |
| `kam_asche`, `kam_dampf`, `kam_rand` | 6 | Wie weit Kunibert beim ersten Versuch kam. Nur für den Text am Morgen von Tag 7 |
| `o_wurf`, `o_kante`, `o_sturz` | 6 | Wie Kunibert gewonnen hat; je ein Satz an Tag 7 |
| `sieg` | 6 oder 7 | Tag 7 beginnt danach anders |

`mitnehmen` für Staffel 5: `pferd`, `wiedergut`, `bezahlt`, wie bisher. Was Kunibert bei sich hat (`dabei`): Zange, Sohlen, Glut.

## Spuren für den Epilog

Der Epilog (Staffel 5, drei Tage) erntet diese Dinge. Jedes steht im Gerüst einmal, beiläufig.

| Tag | Spur | Wofür |
| --- | --- | --- |
| 1 | Der Topf der alten Frau wird hörbar still, als sie den Stein hergibt. Sie legt ein Scheit nach | Epilog, Tag 1: der kalte Topf |
| 1, 7 | Der graue Kiesel aus dem Bach. Am Waldrand hat die alte Frau einen in der Hand; mit `bezahlt` zeigt sie ihn Kunibert, ohne `bezahlt` steckt sie ihn ein. Beides stimmt auch, wenn Kunibert ihr an Tag 1 keinen gebracht hat (`bezahlt` kann aus Staffel 3 kommen) | Epilog, Tag 1: Auf dem Fleck aus Ruß liegt ein grauer Kiesel |
| 7 | Über dem Wald steigt dünner Rauch auf, wie von jedem anderen Haus. Ob ihr das gefällt, sagt sie nicht | Epilog, Tag 1: kein Rauch, und die Frage, ob sie es bereut |
| 2, 7 | Der Kasten des Schmieds kommt leer zurück ins Dorf. „Hat gehalten.“ | Epilog, Tag 1: Glut darin tragen |
| 1, 2, 4, 5 | Glut unter Asche: Sie lebt, und keiner sieht sie | Epilog, Tag 1: Glut durch den nassen Wald tragen |
| 3 | Kunibert kocht zum ersten Mal selbst eine Suppe | Epilog, Tag 3: die Suppe für die Wirtin |
| 2, 3, 7 | Der Kupferkessel mit der Beule hängt wieder am Haken | Epilog, Tag 3 |
| 7 | Das Glöckchen der Dohle in der Dachrinne | Epilog, zum Hören |
| 7 | Die erste Frage der Wirtin | Epilog: jeden Abend eine Frage, zuletzt „Und wie fing es an?“ |
| 7 | Kein Fest, keine Rede, kein Abschied | Das Fest gehört dem Epilog |

**Was der Epilog nicht mehr öffnen soll:** Der Drache ist fertig. Er hat, was er will, und kommt nicht zurück.

**Eingelöst werden hier:** die Stelle ohne Moos auf dem Dach (Staffel 3: Der Drache hat nachts dort gesessen und gehorcht), die junge Frau mit dem Topf und das Knistern nach Süden aus dem Herbst.

## Regeln für die Folgen-Werkstatt

1. Jede Folge folgt ihrem Gerüst: dieselben Wörter an denselben Tasten, dieselben Weichen. Wer abweichen will, ändert zuerst das Gerüst und rechnet es durch.
2. **Der Drache bleibt böse und wird kein Opfer.** Der Schlund ist kein Zuhause und keine Heimkehr. Er war nie darin. Er springt hinein, weil er seinen Stein fallen sieht, und er bleibt, weil der Stein nur dort glüht und weil ihm warm ist. Niemand bedauert ihn. Niemand verletzt ihn: Für ihn ist die Glut ein Bad.
3. **Er ist derselbe Drache wie in Staffel 1 bis 3, und er ist nicht dumm.** Er spuckt Feuer (Tag 1 und 4), er haucht Steine heiß, er lernt dazu (nach jeder Umkehr bewacht er den Weg). Er jagt den Stein, den Kessel, die Pfanne, nicht Kunibert. Solange er etwas haben will, sieht er sonst nichts (`gier`). Wer den Stein in der Hand hält, den sieht er sehr wohl, und wenn er den Stein hat, passt er auf: Dann sieht er Kunibert sofort. **Nie schreiben:** dass er Menschen gar nicht sieht oder Kunibert „zum ersten Mal“ sieht. In Staffel 1 hat er ihn genau angesehen.
4. **Der Schlund:** Kunibert steht nie so, dass er fallen könnte. Er liegt auf dem Bauch oder kniet hinter einem Felsen. Kein Kind geht mit hinauf. Der Erzähler sagt nichts, was zum Nachmachen am Feuer einlädt: Mit Glut, Zange und Ofen hantiert Kunibert nur mit einem Großen daneben oder am Berg. Am Guckloch steht er immer hinter dem Fels, der ihm bis an die Brust geht: kein Hinausbeugen, kein Drehen am Rand, auch nicht im Spaß. Ein Kind könnte es am offenen Fenster nachmachen.
5. **Die Regel mit dem Mittag kommt an jedem Tag vor,** hörbar und beiläufig, auch auf dem Weg mit `nass` (dort verschläft der Stein ihn). Ohne sie ist das kluge Warten an Tag 6 ein Rätsel ohne Hinweis.
6. **Jede Folge zwischen den Fragen ist zu hören, bevor sie zählt.** Der Absatz mit dem Wort (`k_…`, `spaet…`) steht als letzter vor der Frage und wird nicht gekürzt. Er sagt, was zu sehen ist, nie, was es bedeutet. Davor höchstens zwei Erinnerungen (an Tag 6 bei Frage 3 und 4, an Tag 7 immer).
7. Tag 6 und 7 nennen nie, was fehlt. An Tag 6 hilft am Abend jemand mit dem einen Ding, oder eine Figur sagt, was nicht zusammengepasst hat. Kein Satz beginnt mit „du hast nicht“. Der Erzähler tadelt nie.
8. **Tag 7 nach einer Umkehr ist nie Tag 6 noch einmal.** Eigener Weg, eigene Tageszeit, eigene Bilder. „Gestern“ fällt nach einer Umkehr nicht, und es gibt keine Frist: Der Tag muss wahr bleiben, so oft ein Kind ihn spielt.
9. **Der Stein kommt nach jeder Umkehr wieder mit herunter.** Man hört, wie.
10. **Der Rätselsatz** heißt überall: „Du kannst ihn nicht festhalten. Das muss er schon selber tun.“ Er fällt an Tag 3, klingt nach einer Umkehr am Abend an und löst sich nach den drei tiefen Tönen. Vorher erklärt ihn niemand.
11. **Die Wirtin fragt nie. Ihre erste Frage kommt am letzten Abend.** Bis dahin hat keine Rede von ihr ein Fragezeichen, in keiner Staffel und an keinem Tag, auch nicht zum Rucksack und nicht zur Suppe: Sie sagt etwas, oder sie schweigt. Die Frage heißt wörtlich „Und? War es weit?“, und niemand sonst stellt sie auf der Reise. Der Erzähler erklärt sie nicht. Im Gerüst ist das geprüft (23.12.2026): An Tag 1 bis 7 fragt sie vorher nie.
12. **Das Lied** wird nie erklärt. Niemand sagt am letzten Abend: „Sie hat es gehört.“
13. Genau eine Takt-Stelle: der Kessel an Tag 3. Das Sausen muss lang genug sein.
14. Fährfrau, Alte, Glockengießer, Türmer, Wäscherin und die Kinder haben keine eigene Stimme (Abschnitt „Offen“). Bis das entschieden ist, gibt der Erzähler wieder, was sie sagen. Der Glockengießer hört schlecht und redet laut; das ist Spaß, kein Spott.
15. Höchstens sieben Klänge je Weg. Neu sind die Lieder, das Summen, `topf_still`, `sausen`, `bergatem`, `glocken`, `gloeckchen` und `ziege`. Der Atem des Bergs ist weich und nie plötzlich.
16. **Was Kunibert weiß oder hat, das sagt und nutzt er.** Kennt er etwas schon, sagt er es selbst (die Fassungen `…_kennt`). Niemand schenkt ihm, was er schon hat.
17. **Ein Wort, ein Ding:** Der Stein ist so groß wie ein Laib Brot. Drei ruhige Atemzüge gehören dem Berg, zwei dem blinden Drachen. Die dünnste Linie ist immer die der alten Frau. Asche macht Glut unsichtbar, Wasser macht sie aus. Was nur außen heiß ist, wird im Wind schnell schwarz; was durch und durch glüht, erst nach langer Zeit. Der Kasten leuchtet nur, wenn er heiß ist. Das Loch im Berg heißt „Guckloch“, nie „Fenster“. Unterwegs ist der Stein mit `nass` jeden Tag eingewickelt. Am Morgen von Tag 6 liegt das nasse Tuch nur obenauf: Eingewickelt wird der Stein erst, wenn das Kind an der ersten Frage das Schild nimmt. Sonst ist er oben trocken, und die Mittagssonne weckt ihn.
18. **Die alte Frau bleibt zweideutig.** Ob sie gern mitgegangen wäre, sieht man ihr nicht an. Ob sie es bereut, sagt sie nicht.

19. **Glut steht nachts immer draußen.** Nie in der Kammer, in der Hütte, unter dem Boot oder im Heu, und nie macht sie einen Schlafplatz gemütlich. Glühende Kohle in einem geschlossenen Raum ist lebensgefährlich, auch wenn man nichts sieht und nichts riecht. Der Satz dazu fällt an Tag 1: „Glut schläft draußen. Nie da, wo du schläfst.“ Der Erzähler erklärt nicht mehr und droht nicht. Auch das Feuer zum Kochen brennt unterwegs im Freien.
20. **Der letzte Tag kommt wieder, bis Kunibert gewinnt.** Sein Morgen muss beim ersten wie beim fünften Mal stimmen: keine Neuigkeit, kein „erst jetzt“, kein „zum ersten Mal“, kein „über Nacht“. Helfer geben etwas in die Hand, statt etwas zu enthüllen.
21. **Die vier Helfer am Morgen von Tag 7** (`hilfe_weg`, `hilfe_stein`, `hilfe_ende`, `hilfe_gang`): Text kürzen ist erlaubt, `merkt` streichen nie. Sonst ist der Tag für manche Kinder nicht mehr zu gewinnen.
22. **Kleine Nachmittage geben keinen Hinweis.** Danach kommt genau ein Faden. Und was Kunibert dort tut, wirkt nie weiter.

## Lektorat

23.12.2026: Ein unabhängiger Leser (Claude Opus), der die Absichten nicht kannte, hat das Gerüst gelesen und zehn Befunde und einige allgemeine Anmerkungen aufgeschrieben. Danach hat Claude Opus es überarbeitet, in zwei Läufen, weil der erste am Limit abbrach. Der zweite Lauf hat jeden Befund nachgeprüft, die sieben Tage noch einmal ganz gelesen und neu gerechnet (`node abenteuer/geruest.mjs --staffel 4`, in dieser Sitzung). Die Stellen, die der Leser aus Staffel 1 bis 3 anführt, sind dort nachgelesen: Sie stehen so da.

### Die zehn Befunde

| Nr. | Befund | Was geändert ist |
| --- | --- | --- |
| 1 | Tag 6, Frage 4: Unter der Kante steht ein Sims vor. Zwei der drei Lösungen gingen einfach darüber hinweg | Eine glatte, schräge Stelle neben dem Sims, mit einem Buckel davor, hinter dem ein Ritter knien kann. Schild und Laterne geschehen dort. „Zum Ausholen ist dort kein Platz“: Wer wirft, steht über dem Sims |
| 2 | Tag 6, Frage 2: Die Glocken läuteten immer, die Folge gab es nur beim Hinhören | Das Dorf wartet auf ein Zeichen: ein Schlag an den Kupferkessel (Tag 5 von der Alten gesagt, Tag 6 und 7). Ohne Zeichen läutet niemand, und der Drache merkt nichts. Am Abend nach dem Sieg stimmt der Satz auf beiden Wegen |
| 3 | Tag 6, Frage 3 zu 4: Zwei Folgen konnte kein Kind ahnen (`k_glut`, `k_nest`), eine wirkte verkehrt | Zwei Sätze des Glockengießers am Abend von Tag 5, für alle: Holz hält so etwas nicht lange; außen heiß ist schnell kalt. Beim Warten mit `k_glut` hält Kunibert den Stein tief hinter dem Buckel, wo kein Wind hinkommt. Beim Nachlesen gefunden: Auch Steine, die durch und durch glühten, wurden auf dem Sims sofort schwarz. Jetzt rollen sie dort unter den Fels, und keiner sieht sie |
| 4 | Der Drache war nicht der aus Staffel 1 bis 3, und er wirkte dumm | Die Regel ist enger: Solange er etwas haben will, sieht er sonst nichts. „Zum allerersten Mal“ und „Alles andere ist ihm Gras“ sind fort, auch aus den Regeln hier (Nr. 3). Er spuckt Feuer (Tag 1 und 4). In `u_ausgekuehlt` holt Kunibert den Stein weg, bevor der Drache da ist. **Anders als vorgeschlagen:** Warum der Drache ihn nicht selbst heiß haucht, steht nicht an Tag 6 vor der Frage, sondern am Abend von Tag 5, damit die Frage kurz bleibt. Dazu neu im Schlund: Er haucht, wie im Herbst, aber der Wind bläst länger |
| 5 | Die Wirtin hatte in Staffel 1 und 2 schon gefragt | Hier war nur zu prüfen: In den Gerüst-Dateien fragt sie an Tag 1 bis 7 nie, bis zum letzten Abend. Es steht jetzt als Regel 11. Die geschriebenen Folgen von Staffel 1 und 2 werden getrennt davon berichtigt, nicht hier |
| 6 | Tag 6: Beim Wasser wirkte Kunibert dumm, und der Hinweis führte irre | Er macht den Umhang nass, wie er es gelernt hat; nur ist der Stoff zu dünn. „Nass war schon richtig. Aber nass reicht nicht. Dick muss es sein.“ Das Tuch hängt sichtbar außen am Rucksack und ist noch nicht gewickelt. Den nassen Stein reibt er ab, und aus den Linien läuft es nach |
| 7 | Tag 7: Gang und Loch passten nicht zusammen, und die Alte nannte den Gang erst jetzt | „Nicht jeder führt zum Guckloch.“ Der Drache liegt genau darüber, mit dem Blick nach draußen. „Und das sagst du mir erst jetzt?“ – „Einmal hat ihn eine gefunden. Du weißt, was dann kam.“ (Seit dem zweiten Gegenlesen anders, Befund 2.) Das Loch heißt überall „Guckloch“, nie „Fenster“ |
| 8 | Tag 7: Nach der zweiten Umkehr fehlte der Faden | Vier Knoten (`faden_weg`, `faden_gang`, `faden_dunkel`, `faden_ende`): je Umkehr genau ein Hinweis auf etwas, das Kunibert hat und das an dieser Frage geht, oder darauf, was gestört hat. Die elf Pläne sind geblieben |
| 9 | Tag 7: Die Schnauze im Gang war schlimmer als das Auge | Die Schnauze im Gang ist fort: Es scharrt weit draußen und geht wieder weg. Beim Sieg mit `gier` steht zuerst, dass er nicht hereinpasst, dann kommt eine Nasenspitze, dick wie ein Kürbis, und dahinter schielen zwei Augen auf den Stein. **Anders als vorgeschlagen:** Der Stein leuchtet nicht zweimal in einem Auge, das wäre wieder ein Auge ganz nah |
| 10 | Tag 5 ließ die beste Frage offen, Tag 4 hatte keine Gefahr | Tag 5: Kunibert antwortet der Alten am Abend auf jedem Weg, der sie noch nicht beantwortet hat. Sie nickt nicht, aber sie schiebt ihm die Suppe hin. Tag 4: Der Drache kommt über dem Fluss tief herunter und spuckt Feuer; die kleine Wahl ohne Wort heißt „Wo verstecken sie sich?“ |

### Die allgemeinen Anmerkungen

| Anmerkung | Was geändert ist |
| --- | --- |
| Zu voll vor Frage 3 und 4 an Tag 6 | Höchstens zwei Erinnerungen, kürzere Sätze, die Folge der letzten Antwort steht zuletzt. Ohne die Notizen gezählt, in 60 000 Zufallswochen: vor Frage 3 im Mittel 136 Wörter statt 156 (höchstens 157 statt 220), vor Frage 4 im Mittel 109 statt 115 (höchstens 142 statt 147; dort kam die glatte Stelle dazu) |
| Tag 7 nach einer Umkehr war zu lang (über 2 100 Wörter) | Gekürzt auf im Mittel rund 1 650, höchstens 1 793 Wörter. Für die Werkstatt bleibt damit kaum Luft (Abschnitt „Offen“) |
| In jeder fünften Woche mit lauter passenden Antworten hat Frage 4 an Tag 6 keine richtige Antwort mehr | **Bleibt so.** Unfair war es, weil man die Folgen nicht ahnen konnte; das ist mit Befund 1, 2, 3 und 6 behoben. Die Weichen sind dieselben. Nachgerechnet: Abschnitt „Offen“ |
| Tadel und Spott | „Hat dir das keiner gesagt?“, „So etwas darf man nicht hinstellen!“, „ob er seinen Mund verloren hat“ und „auch im Regen steht“ sind fort. Dazu: Nach der nassen Glut lacht am Abend niemand mehr über Kunibert, und beim Abwarten am steilen Stück (Tag 2) dreht sich der Braune nicht mehr nach ihm um |
| Abwarten an Tag 1 und 5 brachte fast überall „Nichts“ | Jetzt sieht Kunibert dort jedes Mal eine Kleinigkeit, die später stimmt: nachts ist Ruhe; mittags liegt es an der Sonne; die rote Stange wird im Zug außen schwarz; am kalten Grat dreht der Drache um; ein Lappen in den Glocken ist ganz neu; auf die Ziegenherde sieht der Drache nicht. Dazu auch an Tag 2 |
| „Im Süden ist der Himmel schwarz, wie er sein soll“ | Der rote Schein wird klein, wie unter einem Deckel, am Schlund, am Abend und in der letzten Nacht. So löst sich der Satz der Wirtin von Tag 1 ein |

### Beim letzten Lesen gefunden

| Was war | Was geändert ist |
| --- | --- |
| Der Schmied sagt „Licht lässt der keins heraus“, aber an Tag 6 und 7 leuchtet es aus dem Kasten | „Nur warm darf er dir nicht werden: Dann schrumpft das Leder, und es leuchtet aus jeder Ritze.“ An Tag 7 ist das Leder geschrumpft |
| Am Rand (Tag 7, der Morgen danach) hieß es, der Drache müsse den Stein loslassen, um heraufzukommen. An Tag 6 hatte er ihn dabei in den Krallen | „Nimmt er den Stein mit, wird er schwarz. Und lässt er ihn los, dann sinkt er.“ |
| Tag 7 nach der zweiten Umkehr: Kunibert saß bis zum Abend im Bach, und dann war der Tag „noch lang“. Die Ziegen waren schon am Vormittag wieder unten | Bis der Mittag vorbei ist. Die Ziegen gehen hinauf und bleiben oben |
| Das Lied: „als er losfuhr, und gedacht, es hört keiner.“ Beim Losfahren pfiff der Kutscher aber mit | „Er hat es auf der Treppe gepfiffen und gedacht, es hört keiner.“ |
| An Tag 6 fand Kunibert oben am Rand den Rußfleck der jungen Frau, an Tag 7 war sie innen gegangen | „Beim zweiten Mal.“ Beim ersten Mal kam auch sie wieder herunter; das sagt die Alte nach jeder Umkehr |
| Tag 7, Frage 1: Der Dampf kam nur in der Ansage der Laterne vor | „Weißer Dampf kommt und geht“ steht für alle vor der Frage |

### Zweites Gegenlesen, 23.12.2026

Ein zweiter unabhängiger Leser (Claude Opus) hat Tag 6 und 7 gelesen und nachgerechnet. Die Mechanik hält: Nach jeder Umkehr an Tag 6 ist Tag 7 mit Tasten zu gewinnen. Er schrieb zwölf Befunde auf; Claude Opus hat sie eingearbeitet.

| Nr. | Befund | Was damit geschah |
| --- | --- | --- |
| 1 | Glut stand nachts im Schlafraum | Erledigt, an allen Tagen: Der Topf steht nachts draußen. Der Schmied sagt es an Tag 1, Köhler, Fährfrau und Glockengießer auf ihre Art auch. Neue Regel 19 |
| 2 | Der Morgen von Tag 7 stimmte beim zweiten Mal nicht | Erledigt: Der Gang ist Gewohnheit und keine Neuigkeit. Die Helfer geben etwas in die Hand. Neue Regel 20 |
| 3 | Hinausbeugen am Guckloch, Drehen am Abgrund | Erledigt: Fels bis an die Brust, drei Schritte vom Rand, keine Drehung. Dazu entschärft: Vorbeugen am Spalt (Tag 6), die Glocke am Seil und die Kinder auf der Mauer |
| 4 | `u7_stimme` tat nicht, was das Kind gedrückt hat | Erledigt: Er ruft hinein, es ruft von überall, er fährt herum, der Stein kollert nach innen. **Etwas anders:** Der Drache achtet nicht auf das Rufen, und niemand sagt, dass der Trick gehen könnte. Das Wort `echo` fehlt am nächsten Morgen ja wieder |
| 5 | Der Morgen nach dem Sieg war zu dünn | Erledigt: drei kleine Wahlen dazu (Abschied, Fähre, Hütte am Pass), im Mittel 1 231 statt 845 Wörter |
| 6 | Die Umkehr an Tag 7 war sehr kurz | Erledigt: je Frage ein eigener Nachmittag mit kleiner Wahl, bei Frage 1 und 2 noch eine zweite. Bei Frage 1 sind es im Mittel 781 statt 521 Wörter |
| 7 | `u_gewartet` passte nicht zum Folgenden | Erledigt: „Der Weg durch die Asche“ und der Traum von der Asche stimmen auch für den, der nicht losging |
| 8 | Glocken wirkten an Tag 7 anders als gelernt | Erledigt: Er will hinunter und nachsehen, aber dann wäre der Rand leer |
| 9 | Der nasse Stein glühte sofort | Erledigt: erst trocken, dann rot (seit 25.12.2026 ohne „trocken“, weil er nicht auf jedem Weg nass ist) |
| 10 | Der Mittagsstein war nicht „durch und durch“ heiß | Erledigt: erst die Linien, dann alles dazwischen |
| 11 | Die Folge der Ziege war nicht zu ahnen | Erledigt, **etwas anders:** Die weiße Ziege kaut für alle schon am Umhang, nicht nur mit `pferd`. Die Erinnerung mit `pferd` fällt nämlich manchmal weg |
| 12 | Kleinere Stellen | Erledigt: „Jetzt hält er sich selber fest“, die Kralle „ungeschickt wie ein Fäustling“, „Dort“ steht der Wagen |

### Beim Fertigbauen, vor dem Gegenlesen

Claude Opus hat den ersten Stand von Claude Fable geprüft und umgebaut:

| Was war | Was geändert ist |
| --- | --- |
| Viel zu leicht: erster Versuch 92,3 % gewinnbar, Raten 17,4 % an Tag 6 und 42,7 % über alle Tage, immer Laterne 25,5 % (gerechnet ohne das Lied) | Folgen zwischen den Fragen an Tag 6 und 7. Straße (Tag 2) und Gewitter (Tag 4) bringen kein Wort mehr. Jetzt 80,4 %, 6,2 %, 19,5 % und 0 % |
| Das Rechnen lief über zwei Minuten und fast vier Gigabyte | Weniger Stände; es dauert jetzt wenige Sekunden, auch mit dem Lied |
| Das Lied war angefangen: Wahl ohne Ende | Ganz eingebaut, an Tag 1, 2, 5 und 7 |
| Tag 7 nach einer Umkehr nahm Fragen von Tag 6 wieder auf | Eigener Weg innen durch den Berg, umgekehrte Aufgabe, eigene Folgen |
| Der Titel von Tag 6 („Der Berg, der atmet“) verriet das Wort `atem` | „Der schwarze Berg“ |
| Absätze „Mit …“ wurden immer erzählt, auch wenn Kunibert das Wort gerade erst fand | Getrennte Knoten `…_neu` und `…_kennt`, wie in Staffel 3 |
| Der Stein war so groß wie „zwei Fäuste“, in Staffel 1 aber wie ein Laib Brot. Die kleine Schaufel war am Berg einfach da. Glut ging abends aus und war am Morgen heiß | Laib Brot; die Schaufel steckt ab Tag 2 im Rucksack; Glut lebt unter Asche und bekommt jeden Abend Kohle |
| Wer an Tag 6 etwas schon hatte, bekam es am Abend noch einmal | Eigene Umkehren ohne Geschenk: Eine Figur sagt, was nicht zusammengepasst hat |

## Offen

- **Die Überarbeitung nach dem zweiten Gegenlesen** hat am 25.12.2026 ein dritter unabhängiger Leser (Claude Fable) gelesen: Tag 1, 6 und 7 ganz, auch die neuen kleinen Szenen, Tag 2 bis 5 nur an den geänderten Stellen. Nichts Schweres. Die Fehler an Tag 2, 6 und 7 sind behoben (unter anderem: der Kiesel am Waldrand stimmt jetzt für jeden, der Drache sieht beim Läuten auf das Dorf, die Quelle ist unten kalt, das gefressene Tuch wird ersetzt).
- **Der Morgen von Tag 7 klingt bei jeder Wiederholung gleich.** Er stimmt jedes Mal, aber wer den Tag zum vierten Mal spielt, hört dieselben Sätze noch einmal. Das Gerät weiß nicht, das wievielte Mal es ist. Die Umkehr bei Frage 1 ist mit im Mittel 781 Wörtern weiter die kürzeste.
- **Frage 4 an Tag 6 kann ohne richtige Antwort bleiben.** Nachgerechnet am 23.12.2026 mit einem kleinen Skript außerhalb des Repos (60 000 Zufallswochen; an Tag 6 nimmt das Kind bei jeder Frage eine Antwort, die weiterführt): Von den Wochen, die bis Frage 4 kommen, hat dort jede fünfte (20 %) keine richtige Antwort mehr, mit Abwarten an den Tagen davor jede dritte (34 %). Danach kommt Tag 7, und der ist immer zu gewinnen. Ob ein Kind das als gerecht empfindet, muss die Hörprobe zeigen.
- **Viele Folgen auf einmal:** An Tag 6 und 7 wirken zehn kleine Folgen zwischen den Fragen: je Weg höchstens drei an Tag 6 und eine an Tag 7. Ob ein Sechsjähriger sie hört, ist die größte offene Frage.
- **Die Ziege stört zweimal:** Wer mit der Herde geht (`pferd`), kann danach weder fühlen noch neu verpacken. Das ist als Spaß gemeint. Es ist aber auch der Weg, der eine Freundschaft belohnt.
- **Raten über beide Versuche** liegt mit 19,5 % knapp unter der Grenze (20 %).
- **Tag 7 ist voll:** Wer dort nach einer Umkehr gewinnt, hört Berg und Heimreise an einem Tag, als Notiz bis zu 1 799 Wörter. Erlaubt sind 1 800. Kürzen kann die Werkstatt in der Gaststube vor der Frage und im Text der Helfer am Morgen, dort aber nie `merkt` (Regel 21).
- **Die Nase im Guckloch** (Tag 7, Sieg mit `gier`) ist die nächste Nähe zum Drachen in allen Staffeln. Er passt nicht herein und sieht Kunibert nicht an. Ob es für ein Kind allein im Bett komisch ist und nicht eng, muss die Hörprobe zeigen.
- **Feuer auf dem Fluss** (Tag 4) ist neu: ein langer Streifen, weit weg von der Fähre. Der Klang dazu fehlt noch; er darf nicht erschrecken.
- **Wo die junge Frau den Stein fand,** sagt niemand genau: Die Mulde oben am Rand passt zu ihm, gegangen ist sie beim zweiten Mal innen. Das bleibt mit Absicht offen, der Epilog kann es berühren.
- **Die Frage der Wirtin:** Der Auftrag nannte „die erste Frage der ganzen Geschichte“, der Bogen gibt den Wortlaut vor („Und? War es weit?“, ihre erste Frage überhaupt). Es gilt der Bogen.
- **Stimmen:** Die Leute unterwegs haben keine eigene Stimme. Am meisten sprechen die Fährfrau und die Alte im Dorf. Das entscheidet der Betreiber.
- **Klänge:** acht Stücke für das Lied, dazu sechs neue Klänge. Noch keiner ist gemacht. Geht das Pfeifen oder Summen nicht gut, trägt auch der Text allein („wie ein Pferd im Trab“).
- **Der Takt:** `sausen` ist ein langer Ton. Ob er sich klar vom Flügelschlag trennt, zeigt die Hörprobe.
- **Die Handschuhe des Köhlers** aus dem Herbst kommen nicht vor. Ein kluges Kind kann fragen, warum Kunibert sie nicht nimmt. Der Glockengießer sagt an Tag 5 im Vorbeigehen, dass Handschuhe so etwas noch kürzer aushalten als Holz. Wo sie geblieben sind, kann ein Satz des Köhlers sagen (Vorschlag: Am Meiler werden sie gebraucht).
- **Der Kasten aus dem Frühling:** Er war ein Eimer für Glut mit einer Kette, dieser ist neu und kleiner. Ein Satz des Schmieds in der Folge genügt.
- **Musik:** Der Klang `berg_kalt` heißt weiter so, steht hier aber für den Augenblick, in dem der Drache in der Glut liegen bleibt.

## Nicht geprüft

- Kein Mensch und kein Kind hat dieses Gerüst gelesen. Ein unabhängiger Leser (Claude Opus) hat den ersten Stand gelesen, ein zweiter Tag 6 und 7 nach der ersten Überarbeitung. Ein dritter (Claude Fable) hat am 25.12.2026 Tag 1, 6 und 7 gelesen; Tag 2 bis 5 hat seit dem ersten Lesen niemand mehr ganz gelesen.
- Geprüft ist es mit dem Skript und den Tests. Dazu hat Claude Opus nach der ersten Überarbeitung jeden Knoten im Wortlaut gelesen und rund zehn Wege durch Tag 6 oder 7 am Stück, einige davon erst ab der Mitte. Das ist ein kleiner Teil aller Wege. Ein kleines Skript außerhalb des Repos hat 40 000 Zufallswochen durchgespielt: Jeder Knoten kam vor, keiner blieb ohne Text, und nur zwei Sätze ab fünf Wörtern konnte ein Kind an zwei Tagen gleich hören (das Erwachen unter dem schiefen Balken an Tag 6 und 7, und den Schluss des Rätselsatzes; beides mit Absicht). Nach dem zweiten Gegenlesen sind mehr als zehn Wege durch Tag 6 und 7 am Stück gelesen, auch mehrere, bei denen Tag 7 zwei- oder dreimal hintereinander kommt. Die Zufallswochen sind danach nicht noch einmal gelaufen.
- Ob die Kosten zwischen den Fragen für ein Kind hörbar und gerecht sind.
- Ob ein Sechsjähriger die Reise allein gut hört: allein in der Schlucht, das Feuer auf dem Fluss, die Nacht im Berg, die Nase im Guckloch.
- Ob die Schwierigkeit stimmt. Das Skript zählt Wege, nicht Kinder.
- Ob die drei Melodien und der Takt gut zu unterscheiden sind.
- Die Spalte für Staffel 3 ist aus deren Gerüst übernommen und hier nicht neu gerechnet, ebenso der Vergleich mit dem Winter.
- Bis zur Rechtsprüfung testen nur Erwachsene.

## Nächste Schritte

- **Betreiber, im Chat:** sagen, ob die Welt so stimmt (das Ende im Schlund, der Weg innen durch den Berg, das Lied, der Wortlaut am letzten Abend, Stimmen für Fährfrau und Alte).
- **Folgen-Werkstatt:** Tag 3 Hörprobe (Entwurf seit 02.01.2027, PR #421), dann Tag 4 als Entwurf. Tag 1 und 2 sind freigegeben (PR #414 und #420).
