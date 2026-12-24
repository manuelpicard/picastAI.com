# Staffel 1: Gerüst für alle Tage

**Stand:** 30.11.2026, 17:50 (mit Abwarten als vierter Wahl, Idee des Betreibers, 16:24; geschrieben von Claude Fable). Entwurf von Claude im Chat, vorläufig, bis der Betreiber ihn ändert. **Wort des Betreibers:** „Kinder sind klug. Es muss eine echte Herausforderung sein, den Drachen zu besiegen“ (29.11.2026, 12:04). „Das Wichtigste ist die Qualität der Abenteuer“ (29.11.2026, 13:01). Auftrag für dieses Gerüst: Chat vom 30.11.2026, 10:06.

Dieses Gerüst legt fest, was an jedem Tag geschieht, welche Wahl was bringt und was kostet, und wo jedes Wort später wirkt. Die Folgen der Tage 3 bis 7 werden danach geschrieben. Den erzählten Text macht die Folgen-Werkstatt; das Gerüst sagt nur, was passiert.

## Ergebnis in Kürze

- **Das Rätsel:** Kunibert muss den glühenden Stein aus dem Berg holen und ihn kalt oder dunkel machen. Dann wird der Drache grau und fliegt fort. Dafür braucht es vier Dinge: **Wann** (der Drache ist fort), **Wo** (hinein, hinunter, hinaus), **Womit** (den heißen Stein anfassen) und **Was** (den Stein kalt oder dunkel machen). Für jedes gibt es mindestens zwei Wege.
- **Sieben Tage statt sechs (Claude, vorläufig).** Tag 6 ist der große Tag. Wer dort umkehren muss, bekommt am Abend Hilfe für das, was gefehlt hat, am Morgen von Tag 7 hilft das Dorf mit dem Rest, und Kunibert versucht es noch einmal. Wer an Tag 6 gewinnt, hört an Tag 7 den Morgen danach. Grund: Das Gerät ersetzt beim Wiederholen eines Tages dessen Wissen. Was Kunibert bei einer Umkehr an Tag 6 lernt, wäre beim Wiederholen von Tag 6 wieder weg. Ein siebter Tag behält es, ohne dass sich Format oder Firmware ändern.
- **Tag 6 und 7 haben drei bis fünf Fragen, jede mit drei Tasten.** Ob eine Taste hilft, hängt davon ab, was Kunibert weiß und hat. Welche Taste die richtige ist, muss das Kind aus dem schließen, was es an den Tagen davor gehört hat.
- **Abwarten ist die vierte Wahl (Idee des Betreibers, 30.11.2026, 16:24).** Drückt niemand, auch nicht nach der Nachfrage, wartet Kunibert ab: ein eigener Weg an jeder Wahl. Meist kostet das etwas Kleines; an drei festen Stellen ist es die kluge Wahl (Tag 1 am Berg, Tag 4 beim Kutscher, am großen Tag bei Frage 3). Abschnitt „Abwarten: die vierte Wahl“.
- **Durchgerechnet mit einem Skript** (`node abenteuer/geruest.mjs`), nicht im Kopf: alle 48 246 624 Wege mit Tasten durch die sieben Tage, mit dem Abwarten 1 221 386 374 Wege. Ergebnisse im Abschnitt „Was das Skript zeigt“.
- **Keine Sackgasse, nirgends.** Der erste Versuch an Tag 6 ist eine echte Probe: Nur in 57 % der Stände ist der Sieg dort überhaupt möglich, und dann nur mit den richtigen Tasten. Nach einer Umkehr ist der Sieg an Tag 7 immer möglich. Kein Kind muss einen früheren Tag wiederholen.
- **Raten hilft wenig, und keine Taste ist die beste.** Wer an Tag 6 zufällig drückt, gewinnt im Mittel in 10 % der Fälle (wenn der Sieg dort möglich ist); über beide Versuche in 18 %. Wer an Tag 6 immer dieselbe Taste drückt, gewinnt in höchstens 16 %. Wer nie drückt, gewinnt nie, weder mit Abwarten noch im Gute-Nacht-Modus.
- **Tag 1 bekommt zwei Sätze** (der eiskalte Bach unter der Brücke; hinter dem großen Eingang liegt nur eine leere Halle). **Tag 2 einen** (der Schmied nennt den Bach jetzt auf beiden Wegen am Löschtrog).
- **Gegengelesen** von einem Spielbuch-Autor und einem Achtjährigen (beide Claude Opus, ohne meine Absichten). Was eingearbeitet ist: Abschnitt „Gegenlesen“.

## Wie man das Gerüst prüft

```bash
node abenteuer/geruest.mjs          # Bericht: Wege, Sieg, Sackgassen, Wirkung jedes Worts, Scheinwahlen, Abwarten (rund ein bis zwei Minuten)
node abenteuer/geruest.mjs --json   # dieselben Zahlen für Tests
```

Das Skript nimmt für jeden Tag die echte Folge aus `abenteuer/folgen/`, sobald sie in `abenteuer/staffel-1.json` steht, sonst das Gerüst aus `abenteuer/geruest/` (gleiches Format wie eine Folge, aber nur kurze Sätze). Es spielt jeden Weg mit dem Stand, wie ihn das Gerät führt (`abenteuer/folge.mjs`). Der Test `abenteuer/geruest.test.mjs` hält fest, was das Gerüst verspricht (Abschnitt „Regeln für die Folgen-Werkstatt“). So zeigt jede neue Folge sofort, ob sie das Gerüst bricht.

## Das Rätsel: Wann, Wo, Was, Womit

Im Berg glüht ein Stein, so groß wie ein Laib Brot. Er hält den Drachen warm, seit dem Winter, in dem der Berg von innen warm wurde; der Drache füttert ihn mit Feuer. Nur dieser Stein hält sein Feuer. Holt Kunibert ihn heraus und macht ihn kalt oder dunkel, wird der Drache über Nacht grau und fliegt fort, weit über die Berge, um sich ein neues Feuer zu suchen. Niemand stirbt.

**Die Welt dazu (neu im Kanon des Gerüsts):** Hinter dem großen Eingang liegt nur eine leere Halle voller Ruß; dort hat Kunibert dreimal gekämpft. Zum Stein führt allein der enge Spalt mit dem Gang dahinter. Hat der Drache Felsen vor den Spalt gewälzt (`versperrt`), schiebt er sie selbst beiseite, wenn er hinaus- oder hineinwill; solange er fort ist, ist der Spalt offen. Von außen bewegt die Felsen nur der Braune. Deshalb zwängt sich der Drache hindurch, obwohl es ihm die Schuppen abschabt. Vom Gang zweigt kurz hinter dem Spalt ein niedriges Loch ab (rechts, wenn man hinausgeht); es kommt bei zwei krummen Kiefern heraus, wo auch ein eiskalter Bach aus dem Berg fließt. Der Bach fließt hinunter bis unter die steinerne Brücke. Der Drache meidet kaltes Wasser.

| Teil | Was Tag 6 fragt | Wege | Woher (Tag: Ort, Taste) |
| --- | --- | --- | --- |
| **Wann** | Ist der Drache fort, wenn Kunibert zum Stein will? | 1. Schon drinnen warten, bis er in der Dämmerung ausfliegt: in der Stille hinein (braucht `gezaehlt`) oder durchs Loch bei den Kiefern. 2. Draußen warten, wenn Kunibert weiß, dass und wie kurz er fortfliegt: `ausflug` (Dämmerung) oder `lockfeuer` / `wiedergut` (Feuer des Köhlers am anderen Hang) | `gezaehlt`: 1 Berg Schild; 2 Spalt (immer); 5 Weg-Probe. `ausflug`: 2 Spalt, Laterne nach dem Scheitern; 3 Dohlen Schild; 4 Kutscher Laterne; 5 Zeit-Probe. `lockfeuer`: 4 Köhler Schwert. `wiedergut`: 4 Köhler, wenn er in der Schuld steht |
| **Wo** hinein | Kommt Kunibert hinein? | Ist der Drache fort, ist der Spalt offen. Will Kunibert hinein, solange der Drache da ist: Bei versperrtem Spalt (`versperrt`, Folge von `gesehen`) geht das nur, wenn der Braune die Felsen weggezogen hat (`frei`), oder durchs Loch bei den Kiefern (`rauch`, `seitengang`). Wer das Loch nicht kennt und einen anderen Weg sucht, findet es, aber erst am Abend | `rauch`: 1 Berg Laterne; 3 Kiefern; 5 Weg-Probe. `seitengang`: 2 Gang Schild; 3 Kiefern Schwert; 5 Weg-Probe. `frei`: 4 Kutscher Schild (nur mit `pferd` und `versperrt`) |
| **Wo** hinunter | Wie kommt er vom Vorsprung zum Stein? | Kennt er den Weg (`abstieg` oder `seil`), geht es schnell. Sonst sucht er und verliert Zeit (`spaet`) | `abstieg`: 2 Rand Schwert; 3 Dohlen Laterne; 5 Weg-Probe. `seil`: 4 Kutscher Schwert; 4 Schmied Laterne |
| **Womit** | Womit fasst er den Stein an? | Zupacken mit `handschuhe`; einpacken in den `kasten`; abkühlen mit der `flasche` (das ganze Fläschchen nur, wenn er weiß, wofür es ist: `trank`, `zuheiss` oder `bezahlt`; sonst nur ein Tropfen) | `handschuhe`: 2 Köhler Schild; 4 Köhler Schild; 4 Schmied Schild (ohne freie Schuppe); 5 Trag-Probe. `kasten`: 2 Schmied Schwert; 4 Schmied Schwert. `flasche`: 1 alte Frau Schwert; 3 alte Frau Schwert (der Preis) |
| **Was** | Wie wird der Stein kalt oder dunkel, damit der Drache ihn nicht zurückholt? | 1. Das ganze Fläschchen: grau und kalt. 2. `kasten` mit `luft` oder `dicht`: Deckel zu, jede Ritze gestopft, die Glut geht aus. 3. Glühend hinaus, dann: zum Wasser (`bach`: der Bach unter den Kiefern; ohne `bach` bis zur Brücke, was nur mit dem Kutscher klappt: `mut` oder `pferd`), oder vergraben und Erde festtreten wie beim Meiler (`luft`) | `luft`: 2 Köhler Laterne; 4 Köhler Laterne (auch bei Schuld); 4 Schmied Schwert (mit dem Kasten); 5 Trag-Probe. `dicht`: 4 Schmied. `bach`: 3 Kiefern Schild; 3 alte Frau Schwert; 4 Kutscher Schild; 4 Köhler Schild; 5 Trag-Probe. `mut`, `pferd`: 1 Brücke |
| **Wo** hinaus | Wie kommt er mit dem Stein hinaus, wenn der Drache zurückkommt, und an ihm vorbei? | Im Berg: den Gang hinaus rennen (klappt mit Zeit: `vorn`, `lockfeuer`, `wiedergut`, oder mit `kreide`/`gang`, wenn er nicht suchen musste); sich verstecken (nur mit dunklem oder kaltem Stein); durchs Loch bei den Kiefern. Zu spät im Gang: **dorthin, wo die Flamme hinflackert** (das niedrige Loch), mit `schuppenschild` gegen das Feuer, oder mit dunklem Stein die Laterne abdecken und still stehen. Draußen, wenn der Drache herauskommt (auch bei den Kiefern, gleich neben dem Spalt): **losrennen, während er brüllt** (er hört nichts, `taub`), sofort, solange er im Spalt steckt (`kratzer`, `loch`), oder mit dem `schuppenschild` gegen das Feuer | `kreide`: 1 Berg Schwert; 5 Weg-Probe. `gang`: 2 Spalt; 5 Weg-Probe. `taub`: 2 Vorsprung Laterne; 3 Kiefern Laterne; 3 Dohlen Schwert; 5 Zeit-Probe; Tag 6 selbst (ein Stein poltert beim Brüllen, der Drache dreht nicht den Kopf). `schuppenschild`: 2 Schmied Schild; 4 Schmied Schild |

**Was es schwerer macht:** `gesehen` (Tag 2) führt zu `versperrt` (Tag 3): Der Drache hat den Spalt mit Felsen zugemacht. `schuld` (Tag 2): Der Köhler hilft an Tag 4 erst, wenn Kunibert den Meiler mit aufbaut (`wiedergut`); dafür zündet er am großen Tag von sich aus ein Feuer am anderen Hang. Wer der alten Frau an Tag 3 den Preis zahlt, gibt ihr die graue Schuppe (`ohne_schuppe`); dann kann der Schmied keinen Schuppenschild mehr bauen.

**Wissen des Kindes und Wissen von Kunibert.** Was Kunibert weiß und hat, steht im Stand und entscheidet, ob eine Taste hilft. Welche Taste, muss das Kind selbst schließen. Die Ansagen verraten es nicht: Sie heißen an jeder Frage gleich („Zupacken und los“, „Den Stein einpacken“, „Den Stein erst abkühlen“), egal was Kunibert dabeihat. Die richtige Taste liegt mal auf Schwert, mal auf Schild, mal auf Laterne. Auch die Laterne ist einmal eine Falle („In der langen Stille los, da hat er mehr Zeit“).

## Die Tage

Jede Tabelle nennt je Taste: was sie bringt (Wort im Stand), was sie kostet und wo das Wort später wirkt. Die Gerüste liegen in `abenteuer/geruest/` als Folgen mit kurzen Sätzen. Für jeden Tag gilt: ein Ort und eine Begegnung, mindestens ein Rückschlag, ein ruhiger Abend.

### Tag 1: Die Schuppe auf der Brücke (Folge, überarbeitet)

Ort: Dachzimmer, Brücke, Wald, Berg. Drei Wahlen, jede bringt ein Wort. **Neu:** Unter der Brücke rauscht ein eiskalter Bach (für Tag 6); hinter dem großen Eingang liegt nur eine leere Halle (darum der Spalt).

| Wahl | Schwert | Schild | Laterne |
| --- | --- | --- | --- |
| Brücke | `mut`: Kutscher wartet an Tag 6 am Waldrand. Kostet: Umhang angesengt | `pferd`: wie `mut`, dazu an Tag 4 Felsen wegziehen. Kostet: kein Blick auf die Schuppe | `kratzer`: an Tag 6 weiß Kunibert, dass der Drache im Spalt feststeckt, und rennt sofort los. Kostet: Kutscher und Pferd bleiben fremd |
| Alte Frau | `flasche`. Kostet: nicht bezahlt, Zweck unbekannt (an Tag 6 nur ein Tropfen) | `zuheiss`: weiß, wofür es ist. Kostet: hat es nicht | `loch`: wie `kratzer` an Tag 6. Kostet: weder Fläschchen noch Zweck |
| Berg | `kreide`: findet an Tag 6 im Gang schnell hinaus. Kostet: heißer Windstoß | `gezaehlt`: kommt an Tag 2 und 6 in der Stille hinein. Kostet: nichts gesehen | `rauch`: kennt das Loch bei den Kiefern. Kostet: nicht gezählt |

**Abwarten (Folge, geschrieben):** Brücke: Kunibert wartet, bis die Schuppe gegen Mittag nicht mehr so heiß ist; der halbe Tag ist fort, und weder Kutscher noch Pferd noch die Kratzer kommen dazu. Alte Frau: Sie wartet länger als er, stellt das Fläschchen weg und sagt: „Klug ist Warten nur, wenn man weiß, worauf.“ **Berg (klug):** Kunibert bleibt hinter dem Felsen, bis es dämmert, und sieht den Drachen ausfliegen (`ausflug`); gezählt hat er dabei nicht. Hinweise vorher: Die Wirtin erzählt am Morgen, dass der Drache im Dämmerlicht über das Dorf geflogen ist, und die Ränder des Spalts sind blank gerieben.

### Tag 2: Was im Berg glüht (Folge, überarbeitet)

Ort nach Wahl: Spalt, Köhler oder Schmied. Wer nicht gezählt hat, scheitert am Spalt und hat danach drei Wege. **Neu:** Am Löschtrog sagt der Schmied auf beiden Wegen, dass es einen ganzen Bach bräuchte (bisher nur ohne Fläschchen).

| Ort | Schwert | Schild | Laterne |
| --- | --- | --- | --- |
| Spalt, gezählt (`gang`, `glutstein`) | `abstieg` und `gesehen`: Weg hinunter, aber an Tag 3 ist der Spalt versperrt | `seitengang` | `waerme`, `taub` |
| Spalt, nicht gezählt (`gezaehlt`) | `gang` | `sproede` beim Schmied | `ausflug` |
| Köhler (`feuer`) | `glutstein` und `schuld` | `handschuhe` | `luft` |
| Schmied (`sproede`) | `kasten` | `schuppenschild` | `wasser`, oder `trank`, wenn er das Fläschchen hat |

**Abwarten (Folge, geschrieben), überall ein kleiner Preis:** Morgen: Kunibert bleibt in der Gaststube, hackt Holz und bekommt Kuchen; der Tag bringt nichts (eigener Abend). Am Spalt nach dem Scheitern: Er schläft am warmen Fels ein und verschläft den Ausflug des Drachen um ein Haar. Auf dem Vorsprung: Er zögert, bis der Drache brüllt, hält sich die Ohren zu und sieht nichts weiter. Köhler: Er steht im Weg, der Köhler rettet den Meiler allein (keine Schuld, kein Dank, keine Handschuhe). Schmied: Der Schmied bedient erst alle anderen.

### Tag 3: Kiefern, Dohlen und das Grüne (Gerüst)

Morgen: Wer an Tag 2 gesehen wurde, sieht vom Fenster Felsen vor dem Spalt (`versperrt`). Die Wirtin erzählt von den Dohlen über einem Riss im Fels; vom Fenster sieht man Rauch zwischen zwei krummen Kiefern. So kennt jedes Kind die drei Orte, bevor es wählt. Das Fläschchen: Wer es hat, hat es in der Tasche; sonst steht es noch bei ihr. Das sagt die Folge deutlich.

| Ort (erste Wahl) | Schwert | Schild | Laterne |
| --- | --- | --- | --- |
| Schwert: **Kiefern** (`rauch`; unter den Kiefern kommt der Bach aus dem Berg) | `seitengang`: hineinkriechen, Helm bleibt stecken (Rückschlag) | `bach`: eiskalt; seit der Berg warm ist, friert er nicht mehr zu (Spur für Staffel 2) | `taub`: horchen am Loch |
| Schild: **alte Frau** | Preis zahlen: Wasser aus dem Bach holen; dazu will sie die graue Schuppe (`ohne_schuppe`), außer sie sitzt auf dem Schild. Bringt `flasche`, `bach`, `bezahlt`. Kostet den ganzen Tag und die Schuppe | `trank`: ein Tropfen für eine Schuppe, alles für einen Stein | `waerme`: die zweite Bedeutung ihres Satzes |
| Laterne: **Dohlen** (`glutstein`) | `taub`, mit Rückschlag (Feuer zum Riss hinauf) | `ausflug` | `abstieg` |

`ohne_wahl` (Gute Nacht): alte Frau, beim Kochen helfen. Bei den Dohlen heißt der Schild jetzt „Sich unter dem Schild verbergen und ausharren, bis es dämmert“: behutsam handeln, nicht bloß liegen bleiben.

**Abwarten, überall ein kleiner Preis:** Morgen: Kunibert bleibt am Fenster; am Nachmittag flickt er der Wirtin die Dachrinne (anders erzählen als den Tag in der Gaststube an Tag 2). Kiefern: Er sitzt, ohne zu wissen, worauf er wartet, und döst ein. Alte Frau: Sie sagt, was sie vom Warten hält, ein Stück deutlicher als an Tag 1: Klug ist es nur, wenn man weiß, worauf, auf ein Geräusch zum Beispiel. Das ist der Hinweis für den großen Tag. Dohlen: Er liegt offen am Riss; die Dohlen vertreiben ihn lange vor der Dämmerung.

### Tag 4: Wer hilft? (Gerüst)

Ein Helfer pro Tag. **Jeder Helfer hat heute ein eigenes kleines Problem**, das Kunibert mit löst; das Ding für Tag 6 fällt dabei ab (kein Einkaufsgang). **Der Drache reagiert:** Seit Kunibert so oft am Berg war, fliegt er unruhig, angesengte Stellen am Waldrand. Beim Lockfeuer: Der Köhler zündet es an und versteckt sich am Bach.

| Helfer (erste Wahl) | Schwert | Schild | Laterne |
| --- | --- | --- | --- |
| Schwert: **Kutscher** | `seil` | mit `pferd` und `versperrt`: `frei`; sonst `bach` | `ausflug` |
| Schild: **Köhler**, in der Schuld | (zwei Tasten) | `wiedergut` | `luft` |
| Schild: **Köhler**, sonst | `lockfeuer` | `handschuhe` und `bach` (wer schon Handschuhe hat: `bach`) | `luft` |
| Laterne: **Schmied** | `kasten` und `luft` (der Deckel hat einen Spalt, weil Glut Luft braucht); wer schon einen Kasten hat: `dicht` | `schuppenschild`; ohne freie Schuppe: `handschuhe` | `seil` |

**Abwarten:** Am Morgen: Niemand kommt von selbst („Wer Hilfe will, muss hingehen“, sagt die Wirtin). Köhler und Schmied: Wer nichts fragt, bekommt nichts; der Schmied redet den ganzen Tag über Hufnägel. In der Schuld beim Köhler: Der Köhler schweigt, die Schuld bleibt. **Kutscher (klug), wenn die Felsen kein Thema sind:** Der Kutscher sagt vorher für alle hörbar: „Der Braune mag keine Eile. Wer ihm Zeit lässt, hat einen Freund.“ Wer sich dazusetzt und abwartet, gewinnt das Pferd (`pferd`; es wartet dann am großen Tag am Waldrand und geht in die nächste Staffel mit). Wer `pferd` schon hat, erlebt ein Wiedersehen, nichts Neues.

### Tag 5: Die Probe (Gerüst)

Rahmen: In der Nacht ist der Drache tief und unruhig über das Dorf geflogen. Am Morgen legt Kunibert aufs Bett, was er hat (hier, nicht an Tag 6, hört das Kind seine Ausrüstung). Wer den Stein noch nicht kennt, hört von ihm (`glutstein`). Der Köhler hat den Drachen gesehen: draußen stumpf und grau (`waerme`). Dann probt Kunibert einen Teil seines Plans, im Ernst. **Die Probe zeigt durch das, was passiert, was fehlt, und bringt eins davon.** Welcher Teil fehlt, muss das Kind wählen. Der Erzähler sagt es nicht.

| Taste | Probe | Bringt (das Erste, was fehlt) |
| --- | --- | --- |
| Schwert | **Der Weg** am Berg | Spalt versperrt und kein anderer Weg: `seitengang`, `rauch`. Sonst ohne `gezaehlt` und ohne Kiefern: `gezaehlt`. Sonst ohne Weg hinunter: `abstieg`. Sonst `gang`, sonst `kreide`, sonst nur Mut für morgen |
| Schild | **Das Tragen** mit einem heißen Stein aus dem Meiler (Umhang qualmt: Rückschlag) | Nichts zum Anfassen: `handschuhe` und `bach`. Kasten ohne `luft`/`dicht`: `luft`. Sonst ohne `bach`: `bach`. Sonst nichts Neues |
| Laterne | **Die Zeit**: den ganzen Tag den Drachen beobachten | Kein Zeitfenster: `ausflug`. Sonst ohne `taub`: `taub`. Sonst ohne `gezaehlt`: `gezaehlt`. Sonst nichts Neues |

`ohne_wahl` (Gute Nacht): das Tragen. **Abwarten:** keine Probe. Kunibert sitzt am Fenster und wartet auf morgen; ausgeruht ist er am Abend, klüger nicht.

**Seit 14.12.2026 (Wunsch des Kind-Testers, N1214-1252-a, vorläufig bis Lektorat und Hörprobe): eine frühere Wahl am Morgen.** Vor dem Hellwerden fliegt der Drache tief zum Hang des Köhlers und streut Funken. „Was tut Kunibert?“ Diese Wahl merkt kein Wort und ändert die Probe nicht; sie gibt dem Kind früh etwas zu tun, und jede Taste bringt ein eigenes Erlebnis und kostet eins.

| Taste | Morgen | Bringt | Kostet |
| --- | --- | --- | --- |
| Schwert | Hinaus, zum Hang des Köhlers | Er hilft dem Köhler, die Funken auszutreten | Vom Drachen sieht er nichts |
| Schild | Die Wirtin wecken, Fensterläden schließen | Das Dorf macht es nach, Eimer stehen bereit | Vom Drachen sieht er nichts; dem Köhler hilft niemand |
| Laterne | Am Fenster bleiben und hinsehen | Er sieht: hin rot wie Kupfer, zurück stumpf und grau | Er hilft niemandem |

`ohne_wahl`: Laterne. **Abwarten:** Kunibert kriecht zurück unter die Decke und verschläft alles. Danach `m_tisch` (Frühstück mit dem Köhler), dann wie bisher. Im selben Morgen steht eine **Denkpause** (Klang `denkpause`): Was täte der Drache, wenn der Stein nicht mehr im Berg läge? Die Ansage des Schwerts bei der Probe heißt jetzt „Zum Berg steigen und den Weg zum Stein erkunden, so weit es heute geht.“

### Tag 6: Hinauf zum Berg (Gerüst)

Morgen: Kunibert packt; man hört, was er hat (der Kasten klirrt, das Fläschchen schwappt). Ein einziger Satz zum Plan, keine Liste. Erinnerungen kommen als Sinnesreiz an der Stelle, wo sie helfen (das Brüllen, der kühle Zug, das Zischen). Wer `mut` oder `pferd` hat, dem verspricht der Kutscher, am Abend am Waldrand zu warten. Wer `lockfeuer` oder `wiedergut` hat, sieht den Köhler am anderen Hang Holz aufschichten. Richtwert für die Länge: wie Tag 1, rund 1 200 bis 1 500 Wörter je Weg.

| Frage | Schwert | Schild | Laterne |
| --- | --- | --- | --- |
| **1. Wann geht Kunibert hinein?** (Vorher, für alle: Beim Brüllen poltert ein Stein den Hang hinunter, der Drache dreht nicht den Kopf.) | „Gleich hinein, in der Stille zwischen dem Brüllen.“ Braucht offenen Spalt und `gezaehlt`, dann wartet er drinnen (`vorn`). Sonst Umkehr | „Hinter dem Felsen warten und den Spalt beobachten.“ Braucht ein Zeitfenster (`ausflug`, `lockfeuer`, `wiedergut`); sonst zu langsam, Umkehr | „Einen anderen Weg hinein suchen.“ Mit `rauch`/`seitengang` durchs Loch, drinnen warten (`vorn`). Sonst sucht er, findet das Loch erst am Abend und braucht dann ein Zeitfenster |
| (Weiche) hinunter | mit `abstieg` oder `seil` schnell; sonst sucht er die Rampe und ist `spaet` | | |
| **2. Wie nimmt Kunibert den Stein?** (Vorher: Er glüht fast weiß, viel heißer als die Schuppe auf der Brücke.) | „Zupacken und los.“ Mit `handschuhe`, der Stein bleibt heiß. Sonst Umkehr | „Den Stein einpacken.“ Mit Kasten und `luft`/`dicht` dunkel, mit Kasten allein heiß, ohne Kasten (Umhang) Umkehr | „Den Stein erst abkühlen.“ Fläschchen und Wissen: kalt. Fläschchen ohne Wissen: ein Tropfen, dann nur mit Handschuhen oder Kasten weiter. Nichts zum Kühlen: Umkehr |
| **3. Der Drache kommt zurück. Was tut Kunibert?** | „Mit dem Stein den Gang hinaus rennen.“ Mit Zeit hinaus (Frage 4); ohne Zeit: Frage 3b | „Sich mit dem Stein hinter einem Felsen verstecken.“ Glüht der Stein: gefunden, Umkehr. Sonst stürmt der Drache hinaus, um draußen zu suchen; Kunibert schleicht hinterher (Frage 4) | „Einen anderen Weg hinaus suchen.“ Mit `rauch`/`seitengang` durchs Loch zu den Kiefern; aber der Drache hat den Verlust bemerkt und stürmt gleich nebenan aus dem Spalt (Frage 4). Sonst Frage 3b |
| **3b. (zu spät im Gang; vorn zwängt sich der Drache herein, die Flamme flackert)** | „Ins Dunkle, dorthin, wo die Flamme hinflackert.“ Ins niedrige Loch, hinaus zu den Kiefern; der Drache ist dann tief im Berg | „Sich an die Wand drücken und den Schild hochhalten.“ Nur mit `schuppenschild` | „Die Laterne abdecken und ganz still stehen.“ Nur mit kaltem oder dunklem Stein; mit glühendem sieht er ihn |
| **4. Draußen: Der Drache zwängt sich heraus. Wann rennt Kunibert los? (Im Takt drücken, seit 30.11.2026)** Der Erzähler sagt: „Drück eine Taste, wenn es so weit ist.“ Dann schnuppert der Drache (Klang Wind), dann brüllt er (Klang Brüllen, zwölf laut: das Fenster). Welche Taste, ist gleich | Zu früh (während Frage oder Schnuppern): wie „sofort“. Mit `kratzer`/`loch` (er steckt im Spalt) oder `schuppenschild`. Sonst Umkehr | Im Takt (während des Brüllens): immer richtig | Nicht gedrückt: Kunibert wartet zu lange und rennt in der Stille. Er hört ihn. Nur mit `schuppenschild` |
| **5. (nur mit glühendem Stein) Wohin damit?** | „Damit den Hang hinunter, so schnell er kann.“ Mit `mut`/`pferd` wartet der Kutscher am Waldrand, und der Stein landet unter der Brücke im Bach: Sieg. Sonst führt das Leuchten den Drachen hinterher | „Ihn vergraben und die Erde festtreten.“ Mit `luft` Sieg, sonst Umkehr | „Zum Wasser damit.“ Mit `bach` (unter den Kiefern) Sieg; sonst ist das einzige Wasser, das Kunibert kennt, zu weit |

Jeder Weg hat höchstens fünf Fragen (das Skript prüft es).

**Abwarten am großen Tag: Zögern kostet.** Vor Frage 2 sagt die Folge einmal für alle hörbar, dass im Berg keine Zeit zum Zögern ist.

| Frage | Niemand drückt |
| --- | --- |
| 1 | Kunibert kann sich nicht entschließen und döst hinter dem Felsen. Kennt er ein Zeitfenster (`ausflug`, `lockfeuer`, `wiedergut`), kommt er noch hinein, aber spät (`spaet`: wie nach dem Suchen der Rampe). Sonst: zu langsam, Umkehr |
| 2 | Er wartet, ob der Stein von allein kühler wird. Er wird es nicht. Umkehr; am Abend bringt der Köhler Handschuhe: „Glut kühlt nicht vom Zusehen“ (`handschuhe`, `bach`) |
| **3 (klug)** | Kunibert rennt nicht und versteckt sich nicht; er bleibt stehen. Ohne das Glühen ist die Höhle stockdunkel. Der Drache findet seinen Stein nicht und brüllt vor Wut, zwölf lang. **Mit kaltem oder dunklem Stein und mit `taub`:** Darauf hat Kunibert gewartet. Solange der Drache brüllt, hört er nichts; Kunibert geht hinaus und ist fort, bevor der Drache draußen sucht (ohne Frage 4). Ohne `taub`: Er wagt sich erst in der Stille los und wird gehört (Umkehr, lernt `taub`). Mit glühendem Stein: gefunden, Umkehr |
| 3b | Er bleibt mit offener Laterne im Gang stehen: Feuer im Gang, Umkehr |
| 4 (Takt) | wie bisher: Wer nicht drückt, wartet zu lange |
| 5 | Er bleibt mit dem glühenden Stein am Hang stehen: gefunden, Umkehr |

Warum Frage 3: Das ist der Satz der alten Frau („Klug ist Warten nur, wenn man weiß, worauf“) und der Kern der ersten Geschichte von Kunibert („Dann geh nicht hinein“). Wer weiß, dass der Drache beim Brüllen nichts hört, und einen Stein trägt, der nicht leuchtet, wartet auf das Brüllen. Der Erzähler sagt nicht, dass das klug war; die Geschichte zeigt es. An Tag 7 gilt dasselbe; nach einem Sieg (der Morgen danach) kommen alle von selbst ins Gasthaus, wenn Kunibert am Fenster sitzen bleibt.

**Sieg:** Mit kaltem oder dunklem Stein draußen, im Bach oder unter festgetretener Erde. Kunibert sieht am Abend vom Fenster im Mondlicht, wie der Drache grau über den Berg davonfliegt. Ruhiger Abend in der Gaststube.

**Umkehr:** Jede Umkehr endet ruhig im Dachzimmer. Der Erzähler sagt nicht, was gefehlt hat; die Geschichte zeigt es. Am Abend hilft jemand mit genau diesem Teil. Das Wort gilt ab Tag 7.

| Ende | Was passiert | Am Abend (Wort für Tag 7) |
| --- | --- | --- |
| versperrt | Die Felsen rühren sich nicht | Auf dem Rückweg findet er das Loch bei den Kiefern (`rauch`, `seitengang`) |
| Glocke | In der Stille hinein, ohne zu zählen | Draußen zählt er (`gezaehlt`) |
| zu langsam | Läuft hinein, als der Drache ausfliegt, und trödelt; schon kommt er zurück | So kurz ist er nur fort (`ausflug`) |
| zu heiß / nichts zum Kühlen | Kann den Stein nicht anfassen | Der Köhler legt ihm Handschuhe hin; was zu heiß ist, gehört in den Bach (`handschuhe`, `bach`) |
| nur ein Tropfen | Es zischt nur | Die Wirtin: Bei der alten Frau gibt es nichts halb (`trank`) |
| im Gang | Feuer im Gang, die Nische ist ein Loch mit kühler Luft | `seitengang`, `rauch` |
| gefunden | Der glühende Stein verrät ihn | Der Köhler: Erde drauf oder Wasser (`luft`, `bach`) |
| Drache draußen | Gesehen oder gehört | Er merkt: Beim Brüllen drehte der Drache nicht einmal den Kopf (`taub`) |
| leuchtet, zu weit | Das Leuchten führt den Drachen hinterher | Der Bach (`bach`) |
| vergraben | Lose Steine, das Glühen scheint durch | Der Köhler: festgetreten wie beim Meiler (`luft`) |
| abgewartet (am Stein) | Er wartet, ob der Stein kühler wird; die Flügel rauschen | Der Köhler: Glut kühlt nicht vom Zusehen (`handschuhe`, `bach`) |

**Seit 14.12.2026 (Rückmeldung des Betreibers „zu wenig Optionen“, N1214-1631-a, vorläufig bis Lektorat und Hörprobe): kleine Wahlen.** Sie merken kein Wort, ändern keine Weiche des Gerüsts und keinen Ausgang; jede Taste bringt eine eigene kurze Szene, dann laufen die Wege zusammen. Weil kein Weg mehr als fünf Wahlen haben darf (Test), hängt an drei neuen Weichen, wer welche bekommt. Sie fragen nur, was Kunibert am Morgen schon hat:

| Kunibert hat | Große Wahlen höchstens | Kleine Wahlen |
| --- | --- | --- |
| nichts zum Tragen und nichts zum Kühlen (weder `handschuhe` noch `kasten` noch Fläschchen mit Wissen) | 2 (Umkehr spätestens am Stein) | Morgen: „Wie kommt Kunibert die Treppe hinunter?“ (`s1`). Am Berg: „Wie steigt Kunibert hinauf?“ (`s3`). Nach der Umkehr eine oder zwei am Abend |
| nur Kasten mit `luft`/`dicht` oder nur das Fläschchen mit Wissen (der Stein kann nie glühend hinaus) | 4 | Im Dorf: „Was macht Kunibert am Brunnen?“ (`s2`). Nach einer Umkehr am Abend, solange noch Wahlen frei sind |
| etwas, womit der Stein glühend hinaus kann (`handschuhe`, Kasten ohne `luft`/`dicht`, Kasten und Fläschchen ohne Wissen) | 5 | keine vor Frage 2. Nach einer Umkehr am Abend, solange noch Wahlen frei sind |

Am Abend nach einer Umkehr: nach Frage 1 „Wie kommt Kunibert den Hang hinunter?“ (`eh_v`, `eh_g`, `eh_l`: dieselben vier Szenen an drei Enden), dann in der Gaststube „Was macht Kunibert mit den beiden?“ (die zwei Kinder vom Brunnen am Fenster, `ea`) und „Was tut Kunibert noch, bevor er schlafen geht?“ (`eb`). Nach einem Sieg gibt es keine kleine Wahl: Der Test verlangt, dass Abwarten außer an Frage 1 und Frage 3 nie mehr zum Sieg führt. Dazu: Der Satz der alten Frau („Wo er es verliert, da tut es ihm weh“) löst sich für alle am Spalt auf (Knoten `spalt`), und nach jeder Umkehr erinnert sich Kunibert am Abend an etwas, das er gehört oder gesehen und nicht verstanden hat (Messlatte, Abschnitt 3). `node abenteuer/geruest.mjs`: dieselben 977 Pläne, Raten und „immer dieselbe Taste“ unverändert; die Zahl der Wege wächst, darum ändern sich die Anteile, die Wege zählen (Sieg 27,5 % statt 31,9 % aller Wege, 45,1 % statt 47,4 % der Wege nur mit Tasten).

### Tag 7: Der Morgen danach (Gerüst)

- **Nach einer Umkehr:** Der zweite Versuch, gleich gebaut wie Tag 6, mit allem, was Kunibert seit gestern Abend weiß und hat. Eigener Text, eigene Stimmung (die Wirtin stellt ein doppeltes Frühstück hin; Kunibert reibt sich die Beulen). Am Morgen warten Leute vor der Tür, die helfen wollen, und bringen, was noch fehlt: Handschuhe und den Bach (Köhler), wenn nichts zum Anfassen da ist; den Bach (Kutscher), wenn nichts den Stein kalt macht; das Ausfliegen in der Dämmerung (ein Hirtenjunge), wenn Kunibert weder zählen kann noch ein Zeitfenster kennt. So ist der Sieg an Tag 7 immer möglich; die Herausforderung sind dann die Tasten. Wer auch hier umkehren muss, spielt Tag 7 noch einmal; die Hilfe bleibt.
- **Nach einem Sieg an Tag 6:** Ein Hahn kräht, zum ersten Mal seit Langem (Tag 1 begann damit, dass kein Hahn krähte). Das Dorf ist auf den Beinen. Eine Wahl: zuerst zum Kutscher, zum Köhler oder zur alten Frau. Am Abend steht auf jedem Weg die alte Frau an der Tür und nimmt den Stein: ohne `bezahlt` als ihren Preis („Was der Drache verliert, vermisst er nicht. Aber ich.“), mit `bezahlt` als Geschenk. So schließt sich ihr Faden. Ruhiger Abend, Suppe, „fragte nichts“.
- **Seit 14.12.2026 (Wunsch des Kind-Testers, N1214-1252-a, vorläufig bis Lektorat und Hörprobe):** Nach einem Sieg an Tag 6 gibt es am Morgen eine frühere Wahl. Die Kinder fragen, wie Kunibert den Drachen vertrieben hat; nach einer Denkpause (Womit, wenn nicht mit dem Schwert? Mit dem Stein.) fragt die Folge: „Wie erzählt Kunibert es den Kindern?“ Schwert: vormachen (alle klatschen; die Helfer vergisst er). Schild: erzählen, wer geholfen hat (die Helfer freuen sich; die Kinder vermissen den Kampf). Laterne: den Stein zeigen (alle sehen ihn selbst; niemand lacht). Abwarten: Die Leute erzählen es selbst, dreimal falsch. `ohne_wahl`: Schild. Kein Wort wird gemerkt. Danach `n_wohin` mit der Wahl „Zu wem geht Kunibert zuerst?“. Nach jedem Sieg (Tag 6 und Tag 7) singt die Wirtin ein kurzes Lied über den Weg dieses Hörers, und der Erzähler sagt, dass der Drache weit im Süden einen warmen Berg gefunden hat. Wer erst an Tag 7 gewinnt, hört dazu den Dank des Dorfs.

## Abwarten: die vierte Wahl

**Idee des Betreibers (30.11.2026, 16:24, sinngemäß):** Keinen Knopf zu drücken ist auch eine Option, quasi eine vierte: das Nichtstun. Meistens führt es schneller als Fehlschlag zurück in die Gaststube, manchmal ist es richtig gut. Dazu (16:31): Die Änderung soll so gut wie möglich umgesetzt werden. Die Texte hat Claude Fable geschrieben (Wort des Betreibers, 17:20: Die Geschichte wird mit Fable gebaut).

**Auslegung von Claude (vorläufig, 30.11.2026, 16:30 bis 17:50):**

1. **Eigener Weg an jeder Wahl.** Drückt niemand, fragt der Erzähler einmal nach. Drückt wieder niemand, wartet Kunibert ab (`"warten"` an der Wahl, eigener Knoten). Das ersetzt die Regel vom 29.11.2026 („dann entscheidet Kunibert selbst, auf dem ruhigsten Weg“); die gilt nur noch im Gute-Nacht-Modus.
2. **Meist ein kleiner Preis, nicht das Scheitern** (Abweichung von der Idee, mit Grund): Oft drückt ein Kind nicht, weil es abgelenkt, kurz weg oder eingeschlafen ist. Das soll nicht meistens in die Gaststube führen. Der Preis folgt einem Gedanken, den Kinder kennen: **Wer nicht wählt, für den wählt ein anderer oder der Tag.** Nur im Berg am großen Tag kostet Zögern oft die Umkehr, und das sagt die Folge vorher.
3. **Klug nur an festen Stellen, nie zufällig** (Wissen statt Glück): Tag 1 am Berg, Tag 4 beim Kutscher, am großen Tag bei Frage 3. Jede Stelle hat ihren Hinweis vorher in der Geschichte. In der Datei steht dort `"gut": true`; das Skript prüft, dass Abwarten vor dem großen Tag nur an diesen Stellen etwas bringt, das dort keine Taste bringt.
4. **Der Satz der alten Frau trägt das Ganze:** „Klug ist Warten nur, wenn man weiß, worauf.“ Sie sagt ihn, wenn Kunibert bei ihr abwartet (Tag 1 und Tag 3). Am großen Tag ist die Antwort das Brüllen.
5. **Schild ist nicht Abwarten.** Mit dem Schild handelt Kunibert behutsam und mit einem Ziel. Steht beides nebeneinander (Tag 1 am Berg, Tag 3 bei den Dohlen, Tag 6 bei Frage 1), muss die Folge den Unterschied hörbar machen.
6. **Kein fester Satz, kein Tadel, kein Lob.** Der erste Absatz des Wegs sagt, dass Kunibert abwartet (ein Test prüft es bei den geschriebenen Folgen).
7. **Wer nie drückt, gewinnt nie**, und wer an einem Tag nie drückt, erfährt an diesem Tag am wenigsten (Tests).
8. **Gute Nacht:** Niemand muss drücken, Kunibert entscheidet gleich selbst (`ohne_wahl`), Abwarten gibt es dort nicht. Ein eingeschlafenes Kind verliert nichts.
9. **Mehrere Kinder:** Drückt das Kind nicht, das dran ist, wartet Kunibert ab. Der Erzähler nennt niemanden und macht niemandem einen Vorwurf.
10. **Am Gerät:** Die Firmware wartet 10 Sekunden bis zur Nachfrage und dann 6 bis zum Abwarten (`KB_S1_WARTE_S`, `KB_S1_NACHFRAGE_S`; vorher zweimal 15, gekürzt auf die Rückmeldung des Betreibers vom 30.11.2026; am Gerät zu erproben). Das Gerät merkt sich davon nichts. Wie man am Gerät „Gute Nacht“ einschaltet, ist offen; ohne Tasten-Platine gilt es von selbst.
11. **Ein Tag ganz ohne Druck zählt nicht** (Rückmeldung des Betreibers, 04.12.2026: Mit dem Abwarten kann ein Tag vorübergehen, ohne dass jemand drückt). Hat Kunibert abgewartet und den ganzen Tag kam kein einziger Druck, beginnt derselbe Tag beim nächsten Mal von vorn. Ein Druck genügt. Am Gerät geprüft in `firmware/esp32-s3/test/test_bedienung.c`. An den Wegen und Zahlen oben ändert das nichts; es entscheidet nur, ob der Tag gespeichert wird.

## Was das Skript zeigt

Stand 30.11.2026, 17:50: Tag 1 und 2 als Folge (mit den Wegen des Abwartens), Tag 3 bis 7 als Gerüst. „Mit Tasten“ heißt: Wege, auf denen an jeder Wahl eine Taste gedrückt wird. Diese Zahlen sind dieselben wie vor dem Abwarten; das Abwarten hat an den Wegen mit Tasten nichts geändert.

| Frage | Antwort |
| --- | --- |
| Wege durch die Staffel mit Tasten (alle Tasten an allen Tagen) | 48 246 624 |
| davon mit Sieg (an Tag 6 oder 7) | 21 530 155 (44,6 %) |
| Wege durch die Staffel mit dem Abwarten als vierter Wahl | 1 221 386 374, davon mit Sieg 362 958 759 (29,7 %) |
| verschiedene Pläne, die gewinnen (Wann, hinein, hinunter, Stein, hinaus, kalt) | 704 (696 mit Tasten; dazu das Abwarten bei Frage 3 und das Zögern bei Frage 1) |
| Stände vor Tag 6, in denen der Sieg gleich beim ersten Versuch möglich ist | 57,4 % der Wege mit Tasten; 42,8 % aller Wege (wer an den Tagen davor oft abwartet, weiß weniger) |
| Nach einer Umkehr an Tag 6: Sieg an Tag 7 möglich | immer (100 %) |
| Wer muss einen früheren Tag wiederholen? | niemand |
| Sackgassen nach Tag 1 bis 6 | keine |
| Sieg durch Raten an Tag 6, wenn dort möglich | im Mittel 9,8 % (je nach Stand 0,8 % bis 66,7 %) |
| Sieg durch Raten an allen Tagen, über beide Versuche | 17,8 % |
| Immer dieselbe Taste an Tag 6, wenn der Sieg dort möglich ist | Schwert 16,4 %, Schild 6,9 %, Laterne 15,4 % (seit dem Takt bei Frage 4; hier standen bis 30.11.2026, 17:50 noch die Zahlen von vor dem Takt) |
| Sieg, wenn nie jemand drückt | nein: weder mit Abwarten an jeder Wahl noch im Gute-Nacht-Modus |
| Abwarten vor Tag 6: Wo bringt es etwas, das dort keine Taste bringt? | nur an den zwei klugen Stellen: Tag 1 am Berg (`ausflug`), Tag 4 beim Kutscher (`pferd`) |
| Abwarten an Tag 6 und 7: Wo ist danach noch ein Sieg möglich? | bei Frage 3 (klug) und bei Frage 1 (Kunibert verliert Zeit, kann aber noch gewinnen); sonst führt Zögern zur Umkehr |
| Sackgassen und Tag 7 nach einer Umkehr, mit dem Abwarten | keine Sackgasse; nach jeder Umkehr an Tag 6 ist der Sieg an Tag 7 möglich (auch nach den neuen Umkehren) |
| Wahlen je Weg, höchstens | Tag 1: 3, Tag 2 bis 4: 2, Tag 5: 2 (seit 14.12.2026, davor 1), Tag 6 und 7: 5 |
| Wörter ohne Wirkung an einem späteren Tag | keine. Nur im Text wirken `feuer`, `sproede`, `waerme`, `wasser` (sie erklären), alle anderen auch an einer Weiche |
| Zwei Tasten mit demselben Ziel | keine |

**Nachtrag 14.12.2026 (N1214-1252-a, gerechnet in dieser Sitzung):** Mit den zwei neuen Wahlen (Tag 5 am Morgen, Tag 7 am Morgen danach) zählt das Skript 5 040 103 192 Wege, davon mit Sieg 1 606 392 732 (31,9 %); nur mit Tasten 152 371 692, davon mit Sieg 72 222 285 (47,4 %). Die Pläne (977), der Sieg durch Raten, die Zahlen zur gleichen Taste und alle Aussagen zu Sackgassen und Abwarten sind gleich geblieben. Der Anteil mit Sieg steigt nur, weil der Morgen danach jetzt mehr Wege hat und jeder davon als Sieg zählt. Beide neuen Wahlen merken kein Wort; das Skript nennt „Tag 5, morgen“ darum unter „Scheinwahl im Stand“. Das ist gewollt: Sie bringen Erlebnis, kein Wissen. Die Zahlen in der Tabelle oben sind älter und hier nicht neu geschrieben.

**Nachtrag 15.12.2026 (N1214-1631-a, PR #322):** Tag 5 hat jetzt 3 Wahlen je Weg (eine kleine ohne Merkwort je Probe-Zweig). Pläne, Raten und „immer dieselbe Taste“ sind gleich geblieben. Mehr Wahlen an Tag 2 bis 5 scheitern bisher am Speicher von `abenteuer/geruest.test.mjs` (ab rund 112 Wegen je Stand). Die Tabelle oben ist älter und hier nicht neu geschrieben.

**Nachtrag 15.12.2026 (Chat):** `abenteuer/geruest.mjs` ist sparsamer: Vor dem ersten Versuch rechnet es je Tag die Wege für gleiches Wissen nur einmal und hält sie zusammengefasst. Die Zahlen bleiben aufs Byte gleich. Mehr Wahlen an Tag 2 bis 5 scheitern nicht mehr am Speicher (Probe: Tag 5 mit 4 Wahlen auf jedem Weg, rund 1 Minute, 600 MB).

**Nachtrag 16.12.2026 (N1214-1631-a, PR #330):** Tag 4 hat jetzt 6 Wahlen je Weg (wer morgens abwartet 5), davon vier kleine ohne Merkwort. Pläne, Raten und „immer dieselbe Taste“ sind gleich geblieben; die Zahl aller Wege ist 256-mal so groß (154 386 091 270 144). Die neuen Wahlen stehen in den Listen „bringt nichts Neues“; das ist gewollt. Die Tabelle oben ist älter und hier nicht neu geschrieben.

Was die Zahlen nicht sagen: ob es Kindern Spaß macht, ob sie die Hinweise finden und ob die Schwierigkeit stimmt. Gezählt sind Wege, nicht Kinder; ein Kind, das zuhört, wählt nicht zufällig. Dass 43 % der Stände den Sieg erst beim zweiten Versuch erlauben, ist gewollt (Einschätzung): Der erste Versuch zeigt, was fehlt. **Stellschraube, wenn es zu leicht wirkt:** weniger Hilfe am Morgen von Tag 7. Das Skript zeigt sofort, was das kostet.

**Wo eine Taste in manchen Ständen nichts Neues bringt** (kein Fehler, aber beim Schreiben im Blick behalten): Tag 4 Kutscher Schild und Laterne, Köhler Laterne, wenn Kunibert `bach`, `ausflug` oder `luft` schon kennt; Tag 3 bei den Dohlen der Schild, wenn Kunibert den Ausflug schon an Tag 1 gesehen hat; Tag 5, wenn ihm nichts mehr fehlt. Die Folge soll dann trotzdem etwas Schönes erzählen, aber nichts versprechen, was nicht kommt.

## Was sich an Tag 1 und 2 ändert

- **Tag 1, Knoten `bruecke`:** „Unter der Brücke rauschte der Bach vorbei, eiskalt, so wie er vom Berg herunterkommt.“ Grund: An Tag 6 muss jedes Kind vom Bach gehört haben. Er steht direkt neben der heißen Schuppe.
- **Tag 1, Knoten `berg`:** „Dahinter lag nur eine leere Halle voller Ruß. Dort hatte er dreimal gegen den Drachen gestanden. Wo der Drache schlief, wusste niemand.“ Grund: Sonst fragt jedes kluge Kind, warum Kunibert nicht einfach durch den großen Eingang geht.
- **Tag 2, Knoten `schmiede_kalt` und `schmiede_wasser`:** Der Satz vom ganzen Bach steht jetzt am Löschtrog, also auf beiden Wegen; am Ende des Wegs ohne Fläschchen ist er kürzer. Grund: Wer mit dem Fläschchen kam, lernte bisher nur „Wasser hilft nicht“.

## Neue Wörter (für `abenteuer/staffel-1.json`, wenn die Folge geschrieben wird)

| Wort | Tag | Satz für „Was Kunibert weiß“ (Vorschlag) |
| --- | --- | --- |
| `versperrt` | 3 | Der Drache hat Felsen vor den Spalt gewälzt. |
| `bach` | 3 | Unter den zwei Kiefern kommt ein eiskalter Bach aus dem Berg. Darin geht jede Glut aus. |
| `bezahlt` | 3 | Kunibert hat der alten Frau ihren Preis bezahlt. Er weiß jetzt, wofür das Grüne ist. |
| `ohne_schuppe` | 3 | Die graue Schuppe hat jetzt die alte Frau. |
| `seil` | 4 | Kunibert hat ein langes Seil (mit Haken), lang genug für eine Felswand. |
| `frei` | 4 | Der Braune hat die Felsen vom Spalt gezogen. Der Spalt ist wieder offen. |
| `lockfeuer` | 4 | Am großen Tag macht der Köhler ein Feuer am anderen Hang. Das will sich der Drache ansehen. |
| `wiedergut` | 4 | Kunibert hat den Meiler mit aufgebaut. Der Köhler hilft ihm am großen Tag. |
| `dicht` | 4 | Der Deckel des Glutkastens schließt jetzt ganz dicht. |
| `vorn`, `spaet`, `stein_heiss`, `stein_dunkel`, `stein_kalt` | 6 | Nur für den Tag (was heute geschah). An Tag 7 heißen sie `vorn2` und so weiter, damit nichts von Tag 6 übrig bleibt. |
| `sieg` | 6, 7 | Der Drache ist fortgeflogen. Der Berg ist kalt. |

Neue Klänge, wenn nötig: `bach` (Wasser rauscht über Steine), `hahn` (für den Morgen danach).

Klänge für Tag 6 und 7 (stehen seit 07.12.2026 in `staffel-1.json`; Regeln in `Abenteuer-Messlatte.md`): `morgenlied` am ersten Absatz wie an jedem Tag. `aufbruch` am Absatz, in dem Kunibert das Dorf zum Berg verlässt. `wind` und `bruellen` im Takt (Frage 4). `berg_kalt` am Absatz nach dem, in dem der Drache davonfliegt; nicht direkt vor einer Wahl. `hahn` am Morgen nach dem Sieg (Tag 7): der Hahn kräht zum ersten Mal seit Langem. Je Absatz geht nur ein Klang: Steht dort das Morgenlied, kommt der Hahn im zweiten Absatz. Höchstens sieben Klänge je Weg; im Zweifel fällt ein Geräusch weg, nie das Morgen- oder Abendlied.

## Spuren für den großen Bogen

Seit 30.11.2026 (Wort des Betreibers, 13:21) ist Staffel 1 die erste von vier Staffeln, die zusammen eine Geschichte erzählen: [`Kunibert-Bogen.md`](Kunibert-Bogen.md). Staffel 1 legt dafür einige Spuren, nur im Text, ohne neue Wahl und ohne neues Wort im Stand. Welche, steht dort im Abschnitt „Was Staffel 1 dafür säen muss“. Jede Spur steht einmal da, beiläufig, nie als Frage und nie als Andeutung auf mehr.

## Regeln für die Folgen-Werkstatt

1. Eine Folge folgt ihrem Gerüst: dieselben Wahlen, dieselben Wörter, dieselben Weichen. Den Text schreibt die Werkstatt frei; Knotennamen dürfen sich ändern.
2. Wer vom Gerüst abweichen will, ändert zuerst das Gerüst (eigener PR) und zeigt mit `node abenteuer/geruest.mjs`, dass die Zahlen halten.
3. Der Test `abenteuer/geruest.test.mjs` muss grün bleiben: keine Sackgasse; niemand muss einen früheren Tag wiederholen; nach einer Umkehr an Tag 6 ist Tag 7 immer gewinnbar; der erste Versuch ist in 40 bis 85 % der Stände gewinnbar (Wege mit Tasten); immer dieselbe Taste gewinnt am ersten Versuch in höchstens 25 %; kein Sieg ohne Drücken (Abwarten und Gute Nacht); Raten am ersten Versuch höchstens 12 %, über alle Tage höchstens 20 %; höchstens fünf Wahlen an Tag 6 und 7; jedes Wort wirkt; keine zwei Tasten mit demselben Ziel; jede Wahl hat den Weg des Abwartens, und klug ist er nur an den festen Stellen (Regel 9).
4. Jeder Hinweis, den Tag 6 braucht, wird hörbar erzählt, nicht nur gemerkt: der Bach, die kühle Luft am Loch, das Brüllen, bei dem der Drache nichts hört, Kohlen, die Luft brauchen.
5. Was eine Wahl gefährlich macht, steht vorher in der Geschichte (der Stein glüht fast weiß; der Stein poltert beim Brüllen).
6. Tag 6 und 7 nennen nie, was fehlt. Die Umkehr zeigt es durch das, was passiert, und am Abend kommt Hilfe.
7. An Tag 6 und 7 hat jede Frage drei Tasten mit gleichem Wortlaut, egal was Kunibert dabeihat.
8. **Im Takt drücken (seit 30.11.2026, Wort des Betreibers „Mach deine Vorschläge“, 13:47):** höchstens eine Stelle je Staffel, in Staffel 1 Frage 4 an Tag 6 und 7. Das Fenster ist großzügig: das ganze Brüllen, zwölf laut. Es geht ums Hinhören, nicht um schnelle Finger. Der Erzähler sagt vorher deutlich, dass jetzt der Moment zählt („Drück eine Taste, wenn es so weit ist“). Dass der Drache beim Brüllen nichts hört (`taub`), wird an Tag 2, 3 und 5 hörbar erzählt, an Tag 6 auch im Fenster selbst. Format: `takt` in [`abenteuer/README.md`](../abenteuer/README.md).

9. **Abwarten (seit 30.11.2026, Idee des Betreibers):** Jede Wahl bekommt `"warten"` mit einem eigenen Knoten, wie im Gerüst. Der erste Absatz sagt hörbar, dass Kunibert abwartet. Der Preis ist klein und kommt aus der Welt (ein anderer oder der Tag entscheidet), heiter, wo es passt, nie als Tadel. Klug ist Abwarten nur dort, wo im Gerüst `"gut": true` steht: Dort steht der Hinweis vorher für alle hörbar in der Geschichte, und der Erzähler lobt es nicht. Wo der Schild an derselben Stelle steht, ist der Unterschied hörbar. Wiederholt sich ein Abwarten (zweimal bei der alten Frau, zweimal ein Tag in der Gaststube, zweimal beim Schmied), wird es jedes Mal anders erzählt. Abschnitt „Abwarten: die vierte Wahl“.

## Gegenlesen

Zwei Leser (Claude Opus), die meine Absichten nicht kannten: ein erfahrener Autor von Spielbüchern und Hörspielen (er las Gerüst, Messlatte, Kanon, Tag 1 und 2 im Wortlaut und den Bericht des Skripts) und ein kluger Junge von etwa acht Jahren (er hat die Staffel gespielt, ohne Dateien zu lesen; Umkehr beim ersten Versuch, Sieg beim zweiten).

| Befund | Von | Was daraus wurde |
| --- | --- | --- |
| Was eine Umkehr lehrt, vergisst Kunibert beim Wiederholen von Tag 6; ein Sechsjähriger kommt nicht darauf, Tag 5 zu wiederholen | Autor | Tag 7 als zweiter Versuch, Hilfe am Abend nach jeder Umkehr und am Morgen von Tag 7. Niemand muss einen früheren Tag wiederholen |
| Die Zahl der Tasten verrät die Lösung (dritte Taste nur, wenn sie hilft) | Autor | Immer drei Tasten, gleicher Wortlaut; Lösung auf alle drei Tasten verteilt; Laterne auch einmal Falle |
| Warum nicht durch den großen Eingang? Bei versperrtem Spalt rannte Kunibert durch die Felsen hinaus | Autor | Satz in Tag 1 (leere Halle); eine Regel für die Felsen: Der Drache schiebt sie selbst, solange er fort ist, ist der Spalt offen |
| Vergraben scheiterte, obwohl der Köhler lehrt, dass Glut ohne Luft ausgeht; Fläschchen-Weg an Tag 2 lehrte „Wasser hilft nicht“ | Autor | Vergraben mit `luft` gewinnt; Bach-Satz am Löschtrog für beide Wege |
| Fläschchen zu stark, Beobachten (Laterne an Tag 1) bringt am Ende nichts; Ansagen verraten die Antwort | Autor | Ohne Wissen nur ein Tropfen; `kratzer`/`loch` öffnen einen Weg an Tag 6; neutrale Ansagen |
| Tag 6 zu lang, Plan als Liste am Morgen | Autor | Höchstens fünf Fragen (geprüft); Packen mit Geräuschen, Erinnerung an der Stelle |
| Tag 5 schwach, kein Einsatz; lose Schuppe gibt es nicht immer | Autor | Rahmen „der Drache ist unruhig“, Probe im Ernst; Ausrüstung am Morgen von Tag 5; Schuppen-Logik ersetzt |
| Tag 4 wie ein Einkaufsgang, der Drache reagiert kaum; was ist mit dem Köhler beim Lockfeuer? | Autor | Jeder Helfer hat ein eigenes Problem; der Drache fliegt unruhig (Tag 4 und 5); der Köhler versteckt sich am Bach. Text der Werkstatt, ohne neue Wahl |
| „Warten“ ohne Wissen ums Ausfliegen bestrafte eine Schwäche des Helden | Autor | Neue Umkehr „zu langsam“: Folge aus der Welt (er ist nur kurz fort) |
| Sieg nur behauptet; Preis der alten Frau unheimlich offen; warum kein anderer Stein? | Autor | Kunibert sieht den Drachen davonfliegen; Tag 7 mit dem Hahn; ihr Preis ist der kalte Stein; nur dieser Stein hält sein Feuer |
| Tag 5 „Weg proben“ brachte nur, was ich schon wusste | Kind | Die Probe bringt nichts Bekanntes mehr (`gang`, dann `kreide`, dann ein Satz Mut) |
| Kiefern-Loch und Dohlen-Riss tauchten an Tag 3 ohne Vorstellung auf | Kind | Die Wirtin und der Blick aus dem Fenster stellen beide Orte vor der Wahl vor |
| Hatte ich das Fläschchen? | Kind | Tag 3 sagt es ausdrücklich |
| „Wie die Schuppe auf der Brücke“ fühlte sich wie eine Falle an | Kind | Vor der Frage: Der Stein glüht fast weiß, viel heißer als die Schuppe. Die Ansage heißt jetzt „Den Stein einpacken“ |
| Gewinnen zu leicht, kein echter Moment mit dem Drachen; Zählen und „solange er brüllt“ nicht gebraucht | Kind | Neue Frage 4: Der Drache kommt heraus und brüllt; Losrennen beim Brüllen, sofort (wenn er im Spalt steckt) oder in der Stille (Falle) |
| Wohin fliegt er? Kommt er wieder? | Kind | Offen gelassen: Er fliegt weit über die Berge. Kein Versprechen auf mehr (Versprechen, Satz 3) |

**Zweite Runde (Autor, nach der Überarbeitung):** gut gelöst seien Hilfe nach der Umkehr, drei neutrale Tasten, Vergraben mit Luft, Wissen, das spielentscheidend wird, der Hahn und der Preis der alten Frau. Seine weiteren Befunde und was daraus wurde:

| Befund | Was daraus wurde |
| --- | --- |
| Nur ein zweiter Versuch: Wer an Tag 7 eine zweite Lücke hat, hört kein Finale | Am Morgen von Tag 7 bringt das Dorf, was noch fehlt. Sieg an Tag 7 jetzt immer möglich; wer falsch drückt, spielt Tag 7 noch einmal |
| Versperrter Spalt nur verschoben (der Drache zwängt sich durch die Felsen) | Regel: Der Drache schiebt die Felsen selbst; offen, solange er fort ist |
| Laterne als beste Einzeltaste (35 %); bei Frage 3b und 5 nie das Schwert | Lösungen verteilt (3b: Schwert zum Loch, Laterne abdecken bei dunklem Stein; 5: Schwert hinunter zum Kutscher); der Weg durchs Loch bei den Kiefern führt auch an den Drachen. Jetzt: Schwert 16 %, Schild 12 %, Laterne 4 %; neuer Test |
| Die alte Frau verlangt zweimal einen Preis; ihr Ende hört nur, wer zu ihr geht | Ihr Ende steht auf jedem Weg, mit `bezahlt` als Geschenk |
| „Vor dem Hahn“ an Tag 6 nimmt dem Hahn an Tag 7 die Wirkung | „bevor es hell wird“ |
| Bei Frage 4 ist die richtige Taste auch die, die gilt, wenn niemand drückt | Bewusst so gelassen: die ruhigste Taste. Wer an Tag 6 nie drückt, verliert trotzdem früher (Umhang) |

Was gut ist und bleibt (Autor): „Zwölf laut, dreißig leise“ als hörbares Motiv; Kosten, die über Tage wirken (Schuld und Wiedergutmachung beim Köhler, der Preis der alten Frau); das Ritual am Abend und die feste Prüfung durch das Skript. Was cool war (Kind): das Zählen, der geheime Eingang, der Drache von oben „wie eine Katze am Ofen“, dass die Schuppe grau wird und man versteht, warum. Zu gruselig war nichts.

## Offen

- **Abwarten:** Die Wege des Abwartens hat noch kein unabhängiger Leser gehört (kein Lektorat, keine Hörprobe; geschrieben und geprüft nur in einem Chat). Ob Kinder das Nichtdrücken als Wahl begreifen, ob der Satz in Tag 1 dafür reicht und ob die Wartezeiten am Gerät stimmen, zeigt erst das Gerät. Ob ein Sieg bei Frage 3 ganz ohne Frage 4 (den Takt) zu leicht ist, ist eine Einschätzung: Er verlangt `taub` und einen Stein, der nicht leuchtet. Stellschraube: Das Abwarten führt stattdessen zu Frage 4.
- **Sieben Tage:** Der Betreiber hat sechs genannt. Der siebte Tag ist eine vorläufige Entscheidung von Claude (Begründung oben). Ein Kind, das an Tag 6 gewinnt, hört an Tag 7 nur den Morgen danach.
- **Wiederholen am Gerät:** Gelöst am 23.12.2026 (Karte Format 11, vorläufig): Hat Kunibert auch an Tag 7 nicht gewonnen, startet die Erzähltaste beim nächsten Mal wieder Tag 7, mit dem Wissen von diesem Morgen und (seit 24.12.2026, Format 12) dem, was er dort gelernt hat, bis er gewinnt. Vorher hieß es danach „In diesem Buch ist kein neuer Tag da.“ Einen früheren Tag braucht niemand zu wiederholen.
- **Tag 5 hat nur eine Wahl.** Sie entscheidet viel. Eine zweite Wahl darf die Werkstatt einbauen, wenn beide Tasten etwas Eigenes bringen; das Skript zeigt, ob die Zahlen halten.
- **Leicht genug oder zu leicht?** Gewinnen über beide Versuche 45 % aller Wege (Raten: 18 %), ist das Einschätzung des Betreibers. Stellschraube: die Hilfe am Morgen von Tag 7.
- Ob der Kutscher an Tag 6 am Waldrand wartet, nur weil Kunibert an Tag 1 mutig oder freundlich war, muss der Text glaubhaft machen.
- Die Zahlen der Probe (Raten, zweiter Versuch) sind gegen Wege gerechnet, nicht gegen Kinder.

## Nicht geprüft

- Ob Kinder die Hinweise finden und ob die Schwierigkeit stimmt. Gegengelesen haben nur Claude-Leser. Bis zur Rechtsprüfung testen nur Erwachsene.
- Ob die Gerüste der Tage 3 bis 7 als erzählte Folgen gut klingen. Sie sind kurze Sätze, kein Text.
- Die neuen Sätze in Tag 1 und 2 hat niemand gehört. Das gilt auch für alle Wege des Abwartens (30.11.2026).

## Nächste Schritte

- **Betreiber, im Chat:** das Gerüst lesen; sagen, ob sieben Tage in Ordnung sind; den Vorschlag für den Auftrag des Autopiloten freigeben oder ändern („Auftrag ändern“).
- **Claude (Folgen-Werkstatt), nach dem Wort des Betreibers:** erst die Hörprobe von Tag 1 und Tag 2 mit den Wegen des Abwartens, dann Tag 3 nach diesem Gerüst.
- **Betreiber, im Chat, wenn er es anders will:** „Abwarten soll meistens scheitern“ (seine erste Idee) oder „Abwarten bei Frage 3 soll zum Takt führen“.
