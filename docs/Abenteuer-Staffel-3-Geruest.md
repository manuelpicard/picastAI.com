# Staffel 3: Gerüst für alle Tage

**Stand:** 22.12.2026. Entwurf von Claude Fable (im Chat gebaut, Station 4 der Folgen-Werkstatt). Am selben Tag hat Claude Opus ihn gegengelesen, und Claude Fable hat ihn danach überarbeitet (Abschnitt „Lektorat“). Vorläufig, bis der Betreiber ihn ändert. Grundlage: [`Kunibert-Bogen.md`](Kunibert-Bogen.md), Abschnitt „Staffel 3, Frühling: Wer nimmt die Glut?“, und die Gerüste von Staffel 1 und 2 als Muster ([`Abenteuer-Staffel-2-Geruest.md`](Abenteuer-Staffel-2-Geruest.md)). Die Überarbeitung selbst hat noch kein zweiter Leser gelesen (Abschnitt „Nicht geprüft“).

Dieses Gerüst legt fest, was an jedem Tag geschieht, welche Wahl was bringt und was kostet, und wo jedes Wort später wirkt. Den erzählten Text macht die Folgen-Werkstatt; das Gerüst sagt nur, was passiert. Plan der Staffel: [`Abenteuer-Staffel-3.md`](Abenteuer-Staffel-3.md).

## Ergebnis in Kürze

- **Die Geschichte:** Es ist Frühling. Nachts verschwindet Glut: aus dem Meiler, aus der Esse, aus dem Herd der Wirtin. Das Dorf sagt: Der Drache ist fort, den haben alle fliegen sehen; also war es die alte Frau im Wald. Ihr Topf wird nie kalt, und den Stein des Drachen hat sie auch. Das Dorf will sie mit dem Wagen über die Brücke fahren. In Wahrheit ist es der Drache: dünn, grau, ohne Feuer, zu schwach für den Weg nach Süden. Er kommt heimlich und frisst Glut. Kunibert muss ihn dem ganzen Dorf zeigen, bevor der Wagen fährt.
- **Spannung statt Rätsel:** Das Kind ahnt vom ersten Morgen an, wer es ist. Das Dorf weiß es nicht. Die Frage der Staffel ist nicht „wer?“, sondern „wie zeige ich es denen, die mir nicht glauben?“. Der Erzähler sagt das Wort „Drache“ vor dem Sieg nur an einer Stelle selbst (Tag 4, wer im Takt drückt).
- **Sieben Tage wie in Staffel 1 und 2.** Tag 1 bis 3: Spuren und Zeugen. Tag 4: Kunibert wacht allein an der Esse (die einzige Takt-Stelle). Tag 5: Die Falle wird vorbereitet. Tag 6 ist der erste Versuch, „die lange Nacht“. Wer umkehren muss, bekommt noch in derselben Nacht Hilfe für das, was gefehlt hat. Tag 7 ist dann ein eigener Tag: der Morgen, an dem der Wagen fahren soll. Die alte Frau sitzt schon oben, das Dorf bringt, was noch fehlt, und Kunibert versucht es am Wagen noch einmal, mit neuen Bildern und einer neuen dritten Frage. Wer an Tag 6 gewinnt, erlebt an Tag 7 den Morgen danach.
- **Der Drache bleibt böse.** Er ist dünn, aber nicht arm dran. Er nimmt, was andere zum Leben brauchen, und es ist ihm gleich. Niemand verletzt ihn, niemand jagt ihn; Kunibert überlistet ihn, und er flieht über den Grat.
- **Die Wende** (am Tag des Siegs): Die alte Frau war es nicht. Aber sie hat den Stein einst aus den Feuerbergen geholt, damit ihr Topf nie kalt wird. Ihr Satz aus dem Herbst kommt wörtlich wieder: „Was der Drache verliert, das vermisst er nicht. Aber ich.“ Das Dorf dreht ihn an Tag 3 gegen sie; was er heißt, sagt erst der Tag des Siegs. Sie bleibt zweideutig.
- **Durchgerechnet mit dem Skript** (`node abenteuer/geruest.mjs --staffel 3`, in dieser Sitzung): keine Sackgasse, niemand muss einen früheren Tag wiederholen, nach einer Umkehr ist Tag 7 immer gewinnbar. Der erste Versuch ist in 85 % der Wege mit Tasten gewinnbar (genau 84,7 %; die Grenze der Tests ist 85 %; Staffel 2: 63 %). Raten gewinnt am ersten Versuch im Mittel 6,0 % (Staffel 2: 4,9 %). Mit immer derselben Taste gewinnt niemand. Zahlen im Abschnitt „Was das Skript zeigt“.

## Wie man das Gerüst prüft

```bash
node abenteuer/geruest.mjs --staffel 3      # rechnet alle Wege durch alle sieben Tage, wenige Sekunden
node --test abenteuer/geruest.test.mjs      # dieselben Grenzen wie für Staffel 1 und 2
node abenteuer/pruefen.mjs                  # alle Staffeln; Staffel 3 hat noch keine Folge
```

Die Gerüst-Dateien liegen in `abenteuer/geruest-3/`, im Format der Folgen, mit `"geruest": true`. Die Texte darin sind Notizen für die Werkstatt, keine Erzählung: ohne wörtliche Rede in Anführungszeichen, damit sie ohne Stimmen gültig sind. Sätze, die später wörtlich fallen sollen, stehen trotzdem im Wortlaut da.

## Die Regeln des Diebs

Das ist die Welt, die das Kind nach und nach herausfindet. Jede Regel ist ein Wort, und jedes Wort hat mindestens drei Quellen an den Tagen 1 bis 5.

| Wort | Was Kunibert weiß | Woher (Tag) |
| --- | --- | --- |
| `stunde` | Er kommt nur in klaren Nächten, gleich nachdem der Mond untergegangen ist, in der kältesten Stunde. Dann kräht der Hahn im Dunkeln. Bei Regen kommt er nicht | Köhler beim Flicken (1), Wirtin (1), Stundenglas der Bäckerin (2), Hund des Hirtenjungen (2), Kerben des Kutschers (3), eigenes Stundenglas (4; nur damit, denn hinter den Läden der Schmiede sieht er den Mond nicht), Dorf (5) |
| `anflug` | Er kommt den Bach herunter, tief im Nebel, und landet an der alten Weide. Das letzte Stück geht er | Schleifspur (1), Weide (2), Kinder auf der Brücke (2), die alte Frau liest es aus den Linien (3), Ritt mit dem Braunen (3), Köhler (5) |
| `scheu` | Er mag kein Licht. Um Flammen geht er herum; er nimmt nur Glut, die still und dunkel glimmt | Rand des Meilers (1), das eine Scheit (1), die alte Frau (3), der Schmied (3), zu früh aufgedeckt (4), Köhler (5) |
| `augenzu` | Beim Schnuppern hat er die Augen offen. Beim Schlürfen kneift er sie zu, wie der Hahn beim Krähen | Hirtenjunge (2, Abwarten), das kleinste Kind (2), im Takt aufgedeckt (4) |
| `glutbauch` | „Wer Glut frisst, dem scheint sie durch die Rippen.“ Hat er gefressen, leuchtet er rot zwischen den Schuppen | Naht an der Schuppe (1), Bäckerin (2), Bild der Kinder (2), Rätsel der alten Frau (3), Botschaft der alten Frau (5, mit `bezahlt`) |

Dazu drei Dinge und zwei Arten von Rückhalt:

| Wort | Was es ist | Woher (Tag) |
| --- | --- | --- |
| `glutkasten` | Ein Kasten aus Eisen mit einem Deckel an einer Kette, vom Schmied | Schmiede (1, 3, 5) |
| `laternen` | Die zwei Kutschenlaternen mit Klappen: ein Zug an der Schnur, beide springen auf | Stall (3), der Braune zeigt sie (5, mit `pferd`), Schmied (5) |
| `schuppe`, `abdruck` | Etwas zum Vorzeigen: eine graue Schuppe; ein Tritt mit drei Zehen und einer Ferse (auf der Schindel, im Lehm, in Zinn oder im Mehl; nach dem Tag des Funds heißt er überall nur „der Tritt“) | Esse (1), Dachrinne der Dohle (4); Dach (1), Lamm (2), Lehm vor der Esse (3), Stall ohne `pferd` (3), Mehl (4) |
| `zeuge` | Jemand, der nachts etwas Graues gesehen hat und aufsteht, wenn Kunibert ihn aufruft. Ist es der Hirtenjunge, merkt sich das Gerüst dazu `z_hirte` (nur für den Text); sonst ist es die Bäckerin | Bäckerin (2), Hirtenjunge (2, Abwarten), Dorf (5) |
| `pferd`, `wiedergut`, `bezahlt` | Die drei Beziehungen aus Staffel 1 und 2. Wer sie nicht mitbringt, kann sie hier gewinnen | Stall (3, Abwarten); Meiler flicken (1); Salz und Brot für die alte Frau (3) |

**Warum das Dorf irrt, ohne dumm oder grausam zu sein:** Der Drache ist vor aller Augen nach Süden geflogen. Dieser Dieb brüllt nicht und brennt nichts an. Die alte Frau hat den Stein, ihr Topf wird nie kalt, und der Müller hat sie wirklich nachts mit einem Topf am Meiler gesehen. Jede Spur lässt sich zum Verdacht hin drehen („Dann hat sie eben eine Harke“). Das Dorf will sie fortschicken, nicht strafen; die Bäckerin packt ihr Brot ein.

## Die lange Nacht: vier Fragen

Das Muster Wann, Wo, Was, Womit gilt, fühlt sich aber anders an als im Herbst und im Winter: Es geht nicht in den Berg, sondern um Menschen. Zwei der vier Fragen sind Fragen an das Dorf.

Tag 6 und Tag 7 fragen nach denselben Wörtern, aber nicht mit denselben Bildern. Tag 6 spielt unter der Linde und in der Nacht. Tag 7 spielt am Wagen, auf dem die alte Frau sitzt, und die dritte Frage ist dort eine andere (Abschnitt „Tag 7“).

| Was | Frage an Tag 6 | Frage an Tag 7 | Wege (an beiden Tagen dieselben Wörter) |
| --- | --- | --- | --- |
| **Wer** kommt mit | Wie bringt Kunibert das Dorf dazu, heute Nacht mit ihm zu wachen? | Wie hält Kunibert den Wagen auf? | Einen Zeugen aufrufen (`zeuge`); vorzeigen, was er gefunden hat (`schuppe` oder `abdruck`); für die alte Frau bürgen (`pferd` oder `wiedergut`). Die ersten beiden machen das Dorf unsicher (`zweifel`), das Bürgen nicht |
| **Wo** und **Wann** | Wo legt Kunibert die Glut aus? | Wohin lässt Kunibert den Wagen schieben? | Dorfplatz, zugedeckt und ohne Licht (`scheu`); Hof der Schmiede, im Kasten (`glutkasten`); am Bach unter der Weide (`anflug`). Dazu an Tag 6 `stunde`: Wer sie kennt, lässt das Dorf schlafen. Ohne sie wird das Dorf laut; nur am Bach hört das keiner. An Tag 7 kennt jeder die Stunde |
| **Stillhalten** | Die alte Frau ist da, und das Dorf will aufspringen. Was tut Kunibert? | Der Dieb bleibt am Rand stehen, und das Dorf wird unruhig. Was tut Kunibert? | Zu der alten Frau gehen (`bezahlt`: Sie hilft ihm); den Schmied halten (`zweifel`: Das Dorf lässt sich halten); im Dunkeln nachsehen, ohne Licht zu machen (`scheu`) |
| **Was** und **Womit** | Der Dieb ist da. Wie zeigt Kunibert ihn dem Dorf? | Der Dieb frisst. Wie zeigt Kunibert ihn dem Dorf? | Deckel zu, die Schnauze steckt im Kasten (Glut im Kasten); beide Kutschenlaternen auf einmal (`laternen`); die eigene Laterne dicht vor die Schnauze, während er die Augen zu hat (`augenzu`); warten, bis er von innen leuchtet (Abwarten: mit `glutbauch` an jedem Platz, an der Weide auch ohne). Im Nebel an der Weide hilft kein Licht von außen: Dort gewinnt nur, wer wartet. Damit das keine unsichtbare Falle ist, wird der Nebel beim ersten Schluck für alle ein wenig rosa |

Keine Taste ist die beste: Mit immer derselben Taste gewinnt niemand, und jeder Platz hat seinen eigenen Weg zum Sieg. Das kommt vom Aufbau: Das Schwert führt bei der zweiten Frage auf den Dorfplatz, braucht bei der vierten aber den Kasten im Hof. Das Schild bürgt, ohne dass das Dorf zweifelt, braucht den Zweifel aber bei der dritten Frage. Die Laterne führt an die Weide, und dort hilft die eigene Laterne nicht.

## Die Tage

Jeder Tag beginnt mit dem Erwachen im Dachzimmer und endet mit Suppe und Schlafen; die Wirtin fragt nichts. Tagesansage: „Es ist Frühling im Tal.“ Die Titel verraten nichts und stimmen für jeden Ausgang des Vortags.

Zu jedem Tag stehen unten **Vorschläge für kleine Wahlen** (Messlatte, Abschnitt 2, „Oft wählen“): Jede Taste bringt eine eigene kurze Szene, danach laufen die Wege zusammen. Sie bringen kein Wort und ändern keine Zahl. Die Werkstatt nimmt zwei bis drei je Tag, an den Versuchstagen höchstens eine (dort gilt: höchstens fünf Wahlen je Weg).

### Tag 1: Der kalte Herd

Der Hahn kräht, es tropft vom Dach. Die Wirtin sagt ihre zwei Sätze: Der Bach fließt wieder, und die Wölfe sind im Wald geblieben. Aber der Herd ist kalt, die Asche durchwühlt. Der Schmied sagt als Erster, was viele denken: die Alte im Wald.

| Ort | Schwert | Schild | Laterne | Abwarten |
| --- | --- | --- | --- | --- |
| **Meiler** (Schwert) | Der Schleifspur nach bis zur Weide; dann wäscht der Regen sie fort: `anflug` | Dem Köhler flicken helfen. Er erzählt vom Hahn und sagt: „Die hat kleine Hände.“ `wiedergut`, `stunde` | In das Loch leuchten: Wo es brennt, ist nichts angerührt. `scheu` | Der Regen kommt, nichts |
| **Herd** (Schild) | Aufs Dach: eine Schindel mit Rußabdruck. Er rutscht in den Hühnerhof. `abdruck` | Die Wirtin erzählt, was sie gehört hat. „Der Hahn ist nicht verrückt.“ `stunde` | In den Herd leuchten: Um das brennende Scheit ist die Asche glatt. `scheu` | Die Wirtin fegt alles weg, nichts |
| **Esse** (Laterne) | Die graue Schuppe einstecken, bevor die Dohle sie holt. `schuppe` | Mit dem Schmied einen Kasten für die Glut nieten. `glutkasten` | Die Schuppe ins Licht halten: Am Rand glimmt sie rot nach. Dann holt die Dohle sie. `glutbauch` | Die Dohle holt die Schuppe, nichts |

Wer an der ersten Wahl abwartet, tritt den Blasebalg, bis alle Spuren gefegt sind.

Für alle am Morgen: Die Dohle klaut der Wirtin den Zunderschwamm, und ein Kind in der Tür ruft: „Vielleicht war es die Dohle!“ Da lachen alle, zum einzigen Mal an diesem Morgen. Der Witz läuft bis zum letzten Tag (Abschnitt „Dohle und Hahn“). Der Kasten des Schmieds ist so groß wie ein Melkeimer; der Schmied sagt dazu: „Wenn du so einen brauchst, sag es. Dann bekommst du ihn.“

Kleine Wahlen: (a) Am Morgen: Womit hilft Kunibert am kalten Herd? Holz spalten, den Blasebalg treten oder den Zunder suchen, den die Dohle hat. (b) Unterwegs am Brunnen wird geredet: weitergehen, höflich zuhören oder zum Rauch über dem Wald hinübersehen. (c) Am Abend: der Wirtin den eisernen Topf über die Glut heben, noch einmal ums Haus gehen oder vom Fenster zum Wald sehen.

### Tag 2: Der Hahn kräht in der Nacht

Der Hahn hat im Stockdunkeln gekräht. Die Glut im Waschhaus fehlt. Der Müller erzählt, er habe die alte Frau nachts mit einem Topf am Meiler gesehen; er lügt nicht. Die Wirtin nennt, wer nachts wach ist, und sagt für alle: „Der Hirtenjunge redet nicht, wenn man ihn drängt.“

| Zeuge | Schwert | Schild | Laterne | Abwarten |
| --- | --- | --- | --- | --- |
| **Bäckerin** (Schwert) | Geradeheraus fragen: ein rotes Glimmen über dem Bach. `glutbauch` | Kneten helfen und bitten: „Wenn du mich aufrufst, stehe ich auf.“ `zeuge` | Ihr Stundenglas: immer dasselbe Glas, nie bei Regen. `stunde` | Sie redet vom Wetter, nichts |
| **Hirtenjunge** (Schild) | Zur alten Weide: geknickte Äste, Tritte. `anflug` | Das Lamm aus dem Schlamm ziehen: Das Loch ist ein Tritt. `abdruck` | Der Hund will nicht zum Bach: „Jede klare Nacht. Nie bei Regen.“ `stunde` | **Klug:** Kunibert setzt sich daneben und fragt nichts. Der Junge erzählt von selbst: Es hatte die Augen zu. Und er würde es auch den Großen sagen. `zeuge`, `augenzu` |
| **Kinder am Brunnen** (Laterne) | Von wo kam es? Den Bach herunter, bis zur Weide. `anflug` | Wie nah wart ihr? „Es hat die Augen zugemacht beim Trinken.“ `augenzu` | Das Bild an der Mauer: außen grau, innen rot. `glutbauch` | Die Kinder rennen fort, das Bild wird abgewischt, nichts |

**Was Kunibert schon weiß, entdeckt er nicht noch einmal** (gilt an Tag 2 bis 4): Kennt er die Weide schon (`anflug`), sagt er es selbst, und die Szene bestätigt es nur. An der Weide vergleicht er: Die Äste sind frisch geknickt, neue Tritte stehen über den alten. Auf der Brücke sagt er es vor den Kindern, und sie staunen, dass ein Großer das weiß. Erzählt der Hirtenjunge von selbst, merkt sich das Gerüst `z_hirte`: Dann ist er Kuniberts Zeuge und nicht die Bäckerin.

Kleine Wahlen: (a) In der Nacht, als der Hahn kräht: ans Fenster springen (nur Nebel), die Decke über den Kopf ziehen oder im Dunkeln horchen (weit weg ein leises Schlürfen: derselbe Klang wie an Tag 4 und in der langen Nacht, und niemand erklärt ihn). Keine Taste bringt Wissen. (b) Der Müller erzählt seine Geschichte: widersprechen, höflich nicken oder fragen, wie groß der Topf war (er wird jedes Mal größer). (c) Was Kunibert mitbringt, wenn er jemanden besucht: nichts, ein Brot der Wirtin oder einen Apfel für das Lamm.

### Tag 3: Rauch über dem Wald

Es hat die ganze Nacht geregnet: kein Hahn, keine Glut fehlt. Das Dorf: „Bei Regen bleibt die Alte eben daheim.“ Über dem Wald steigt ihr Rauch auf. Der Kutscher sagt für alle: „Der Braune mag keine Eile.“

| Ort | Schwert | Schild | Laterne | Abwarten |
| --- | --- | --- | --- | --- |
| **Alte Frau** (Schwert) | „Nimmst du die Glut?“ – „Ich habe schon vieles genommen, Ritter. Glut war nicht dabei.“ Dann das Rätsel mit den Rippen. `glutbauch` | Ihr Salz und Brot holen, weil ihr keiner mehr etwas verkauft. „Dein Dieb mag kein Licht.“ `bezahlt`, `scheu` | Der Stein: Sie liest eine Linie. „Das hier ist euer Bach. Hier steht eine Weide.“ `anflug` | „Schweigen kostet bei mir nichts. Es bringt auch nichts.“ Nichts |
| **Schmied** (Schild) | Einen Kasten für die Glut schmieden. `glutkasten` | Ihn ausreden lassen: In der Nacht mit hohem Feuer fehlte nichts. `scheu` | Die Mulde im Lehm vor der Esse: Der Abguss aus Zinn ist ein Tritt mit drei Zehen. „Dann hat sie eben eine Harke.“ `abdruck` | Blasebalg treten, nichts |
| **Stall** (Laterne) | Den Bach hinaufreiten. Mit `pferd`: bis zur Weide, `anflug`. Ohne: Er rutscht in den Schlamm, mitten in einen Tritt, `abdruck` | Die zwei Kutschenlaternen. `laternen` | Die Kerben im Türpfosten: jede klare Nacht, nie bei Regen. `stunde` | **Klug:** Er setzt sich neben den Braunen und will nichts. „Jetzt kennt er dich.“ `pferd` |

Für alle am Morgen: Einer will noch wissen, was sie im Herbst gesagt hat, als sie den kalten Stein des Drachen nahm: „Was der Drache verliert, das vermisst er nicht. Aber ich.“ Der Schmied: „Da hört ihr es. Die vermisst immer etwas.“ So hat jedes Kind den Satz im Ohr, bevor die Wende ihn umdreht.

Bei der alten Frau, für alle: Auf ihrem Dach fehlt an einer Stelle das Moos, als hätte dort etwas Schweres gesessen. Der kalte Stein liegt auf dem Rußfleck im Regal. Niemand erklärt es.

Wer etwas schon hat, bekommt eine eigene Fassung: Mit `anflug` legt Kunibert bei den Linien den Finger daneben („Und hier steht die Weide.“ – „Dann kannst du ja auch lesen, Ritter.“). Mit `glutkasten` wird kein zweiter Kasten gebaut; der Schmied holt den ersten vom Bett herüber, und von heute an trägt Kunibert ihn selbst. Mit `pferd` und `anflug` weiß Kunibert, wohin er reitet, und der Braune will den Platz nicht noch einmal sehen.

Kleine Wahlen: (a) Der Weg durch die Pfützen: hindurchspringen, außen herum oder hineinsehen. (b) Die Dohle klaut den Korken vom Tintenfass: ihr nachlaufen, ihr einen Tausch anbieten oder zusehen, wohin sie fliegt (zur Dachrinne). (c) Am Abend Mühle mit dem Kutscher: angreifen, zumachen oder ihm auf die Finger sehen.

### Tag 4: Die Wache an der Esse

Der Backofen ist kalt, zum ersten Mal gibt es kein Brot. Der Hahn kräht mit zugekniffenen Augen, und die Dohle zieht ihm dabei eine Feder aus. Der Kutscher: „Wer den Schnabel voll hat, sieht nichts.“ Mittags unter der Linde: Noch eine Nacht ohne Glut, und der Wagen fährt. Kunibert: „Heute Nacht wache ich an der Esse.“

| Vorbereitung | Schwert | Schild | Laterne | Abwarten |
| --- | --- | --- | --- | --- |
| **Wie bereitet er sich vor?** | In der Dachrinne der Dohle nachsehen: zwei graue Schuppen. `schuppe` (wer schon eine hat, hält sie daneben: Sie passen aneinander wie Dachziegel) | Mehl rund um die Esse streuen. Am Morgen stehen Tritte darin: `abdruck` | Das Stundenglas der Bäckerin leihen. Am Morgen weiß er die Stunde: `stunde` | Er schläft vor und ist wach wie eine Eule. Nichts |

Dann für alle **die einzige Takt-Stelle der Staffel**: Etwas Langes, Graues schiebt sich durch das Tor. Frage: „Wann deckt Kunibert die Laterne auf? Drück eine Taste, wenn es so weit ist.“ Erst schnuppert es (Augen offen), dann schlürft es (Augen zu).

| Wann gedrückt | Was geschieht | Wort |
| --- | --- | --- |
| zu früh (beim Schnuppern) | Die gelben Augen sehen das Licht sofort. Ein heiseres Fauchen, und es ist fort. Später ist die Esse trotzdem leer | `scheu` |
| im Takt (beim Schlürfen) | Drei Atemzüge lang sieht Kunibert ihn ganz: der Drache, dünn und grau. Der Erzähler sagt hier das Wort | `augenzu` |
| gar nicht | Er hört alles und sieht nichts. Es war groß und ging auf vier Beinen | nichts |

Auf jedem Weg ist die Esse am Morgen leer. Was Kunibert allein im Dunkeln gesehen hat, zählt im Dorf nicht. Nichts greift an, nichts kommt auf ihn zu.

Die Läden der Schmiede sind zu: Vom Himmel sieht Kunibert in dieser Nacht nichts. Wer die Stunde schon kennt, döst bis dahin. Wer sie nicht kennt, weiß nicht, wie spät es ist, als der Hahn kräht; nur das Stundenglas zeigt es am Morgen. So erlebt niemand die Stunde und vergisst sie wieder.

Kleine Wahlen: (a) Unter der Linde: Wo stellt Kunibert sich hin? Neben die Wirtin, neben den Köhler oder auf den Brunnenrand. (b) Was nimmt er für die lange Wache mit: ein Brot, eine Decke oder einen Apfel für den Braunen auf dem Weg. (c) Wo setzt er sich in der Schmiede hin: hinter den Amboss, auf den Kohlenhaufen oder oben auf den Balken.

### Tag 5: Ein Korb voll Glut

Der Wagen soll übermorgen bei Tagesanbruch fahren. Kunibert: „Gebt mir eine Nacht. Ich zeige euch den Dieb, mit euren eigenen Augen.“ Der Schmied: „Eine Nacht. So lange steht der Wagen. Wer mit dir friert, das frag die Leute morgen selbst.“ Die Nacht hat Kunibert damit; die Leute muss er an Tag 6 selbst gewinnen. Heute Nacht regnet es, also morgen Nacht: Es ist die letzte Nacht, bevor der Wagen fährt. Der Köhler bringt einen Korb Glut. Die Dohle stochert darin, lässt die heiße Kohle fallen und schimpft; die Wirtin: „Die war es also wirklich nicht.“

**Der Kalender der letzten drei Tage:** Tag 5 ist der Regentag. Die Nacht von Tag 6 ist die lange Nacht. Der Morgen von Tag 7 ist der Morgen, an dem der Wagen fahren soll.

Erst hilft von selbst, was Kunibert mitgebracht hat: mit `pferd` stupst ihn der Braune zu den Laternen (`laternen`, wenn sie fehlen); mit `wiedergut` sagt der Köhler: „Er nimmt nur, was still glimmt“ (`scheu`); mit `bezahlt` lässt die alte Frau das Rätsel ausrichten (`glutbauch`).

| Arbeit | Bringt, was noch fehlt |
| --- | --- |
| **Schwert:** mit dem Köhler einen Platz suchen | zuerst `anflug`, sonst `scheu`, sonst nichts Neues |
| **Schild:** mit dem Schmied bauen | zuerst `glutkasten`, sonst `laternen`, sonst nichts Neues |
| **Laterne:** durchs Dorf gehen | zuerst `zeuge`, sonst `stunde`, sonst nichts Neues |
| **Abwarten** | Er denkt nach, bis es regnet. Nichts |

Kleine Wahlen: (a) Der Korb des Köhlers: allein tragen, zu zweit an einer Stange oder erst unter die Säcke sehen (der Köhler klopft ihm auf die Finger). (b) Mittags: Wem bringt Kunibert die erste Schüssel Suppe? Dem Köhler, dem Schmied oder den Kindern. (c) Am Abend tropft es im Dachzimmer: den Stiefel, die Schüssel oder den Helm darunterstellen.

### Tag 6: Die lange Nacht

Kunibert schläft bis Mittag. Die Nacht wird klar und kalt; im Hof steht der Wagen, noch ohne Pferd. Vier Fragen; jede Antwort braucht etwas, das Kunibert weiß, hat oder gewonnen hat. Vor jeder Frage erinnert ein Sinnesreiz an das, was er hat (nie eine Liste, nie ein Tipp). Der Tag endet auf jedem Weg in dieser Nacht oder im Morgengrauen danach und erzählt nie über sie hinaus.

| Frage | Schwert | Schild | Laterne |
| --- | --- | --- | --- |
| **1. Wie bringt Kunibert das Dorf dazu, heute Nacht mit ihm zu wachen?** | „Wer hat in der Nacht etwas gesehen? Der soll aufstehen.“ Mit `zeuge` steht die Bäckerin auf (mit `z_hirte` der Hirtenjunge); das Dorf zweifelt (`zweifel`). Sonst steht keiner auf: Kunibert wacht allein | Für die alte Frau bürgen. Mit `pferd` oder `wiedergut` stellt sich einer neben ihn; das Dorf kommt mit, zweifelt aber nicht. Sonst: „Und wer bürgt für dich, Ritter?“ Kunibert wacht allein | Auf den Tisch legen, was er gefunden hat. Mit `schuppe` oder `abdruck`: Das Dorf zweifelt (`zweifel`). Sonst: „Erzählen kann ich auch.“ Kunibert wacht allein |
| **2. Wo legt Kunibert die Glut aus?** | Mitten auf dem Dorfplatz. Mit `scheu`: kein Feuer, die Glut zugedeckt, alle Fenster finster; das ganze Dorf hockt draußen, unter der Linde und hinter der Brunnenmauer (`k_platz`). Sonst brennt ein großes Feuer, und keiner kommt: Umkehr | Im Hof der Schmiede. Mit `glutkasten`: im Kasten, Deckel offen (`k_kasten`). Sonst gibt es Streit um die Esse, das Dorf geht heim, und Kunibert wacht allein | Unten am Bach. Mit `anflug`: unter der Weide (`k_weide`). Sonst an der Brücke, und er landet woanders: Umkehr |
| *Dazwischen, ohne Frage: die Stunden bis zum Untergang des Mondes.* | Mit `stunde` lässt Kunibert alle schlafen und weckt sie. | Ohne `stunde` am Bach: Sie werden laut, aber Bach und Nebel schlucken es. | Ohne `stunde` im Dorf: Sie werden laut, und der Dieb dreht ab. Umkehr |
| **3. Die alte Frau ist da, und das Dorf will aufspringen. Was tut Kunibert?** | Ihr entgegengehen. Mit `bezahlt` kommt sie mit. Sonst: „Ich stehe, wo ich will, Ritter.“ Umkehr | Den Schmied festhalten: „Noch nicht.“ Mit `zweifel` hört er. Sonst springt das Dorf auf: Umkehr | Im Dunkeln hinsehen, was im Topf ist. Mit `scheu` lässt er die Laterne zu: Der Topf ist leer. Sonst macht er Licht, und der Dieb dreht ab: Umkehr |
| **4. Der Dieb ist da. Wie zeigt Kunibert ihn dem Dorf?** | Hinspringen und zudecken. Mit dem Kasten schlägt der Deckel zu: **Sieg** (`o_kasten`). Sonst hat er nur seinen Umhang: Umkehr | „Licht!“ Mit `laternen` springen beide auf: **Sieg** (`o_licht`). An der Weide wird nur der Nebel hell: Umkehr. Ohne `laternen` schlägt jeder erst Feuer: Umkehr | Die eigene Laterne vor die Schnauze. Mit `augenzu` weiß er, wann er gehen kann: **Sieg** (`o_laterne`). An der Weide ist sein Licht nur eine weiße Kugel: Umkehr. Ohne `augenzu` sieht der Dieb ihn kommen: Umkehr |

Bei Frage 3 gilt auf jedem guten Weg: Die alte Frau dreht ihren Topf um, er ist leer, und setzt sich darauf, mitten zwischen die Leute. „So habe ich am Meiler auch gesessen. Ich will sehen, wer mir meinen Ruf stiehlt.“ Damit ist gesagt, was sie nachts am Meiler tat: sitzen und warten. Worauf, und warum sie es keinem gesagt hat, bleibt offen. Als der Dieb kommt, sieht jeder im Dorf, wo sie sitzt.

**Wer das Dorf nicht gewinnt, wacht allein.** Scheitert die erste Frage (oder gibt es im Hof keinen Kasten), geht das Dorf heim. Die lange Nacht hält trotzdem ihren Namen: Kunibert trägt den Korb unter die Linde und wacht allein auf der Brunnenmauer. Das Graue kommt, und eine kleine Wahl ohne Wort fragt: „Es ist da, und Kunibert ist allein. Was tut er?“ Aufstehen und sich vor den Korb stellen (es dreht um und frisst woanders); sich ducken und es fressen lassen (er hört jeden Schluck); zu den Fenstern hinaufsehen (in der Backstube steht jemand am Fenster, aber „zwei sind nicht das Dorf“); Abwarten (er hält den Atem an). Auf allen vier Wegen gilt: Gesehen hat es wieder nur einer. Nichts kommt auf Kunibert zu. Die Wahl ändert keine Zahl.

**Abwarten an Tag 6:**

| Frage | Wer abwartet |
| --- | --- |
| 1 | Kunibert wartet, wer von selbst etwas sagt. Mit `zeuge` steht spät doch noch jemand auf; das Dorf kommt mit, zweifelt aber nicht. Sonst gehen alle heim, und Kunibert wacht allein |
| 2 | Er trägt den Korb hin und her, bis die Glut Asche ist. Umkehr; in der Nacht stellt der Schmied den Kasten auf den Tisch (`glutkasten`) |
| 3 | Er wartet ab, was das Dorf tut. Das Dorf springt auf. Umkehr |
| **4 (klug)** | Kunibert tut nichts. **Mit `glutbauch`:** „Lass ihn fressen. Gleich leuchtet er.“ Der Schmied bleibt sitzen. Mit jedem Schluck steigt das rote Glimmen höher, bis das ganze Dorf jede Rippe sieht. Hier löst sich das Rätsel hörbar, nach den drei tiefen Tönen: **Sieg** (`o_glut`), auch im Nebel. **An der Weide ohne `glutbauch`:** Der Nebel wird beim ersten Schluck für alle ein wenig rosa. Kunibert weiß nicht, warum; aber er wartet, und im Nebel sieht der Schmied nichts, wonach er springen könnte. Aus Rosa wird Rot: **Sieg** (`o_glut`). **Sonst:** Er weiß nicht, worauf er wartet, und der Schmied springt auf. Umkehr |

**Nach dem Sieg, auf jedem Weg:** Das Dorf sieht den Drachen, der Schmied sagt das Wort als Erster. Er faucht die Lichter an, die jetzt überall aufgehen, und schnappt nach der letzten Glut; wo sein Schwanz hinschlägt, knickt ein Zaun um. Er flieht über den Grat; niemand läuft ihm nach. Wer das Rätsel kennt (`glutbauch`) und nicht durch Abwarten gewonnen hat, hört es jetzt eingelöst: Über dem Grat leuchtet es rot zwischen seinen Rippen, und Kunibert sagt: „Durch die Rippen. Das hat sie gemeint.“ Der Erzähler sagt nur: „Hier findet er nachts keine Glut mehr.“ Ob er wiederkommt, sagt niemand. Dann die Entschuldigung des Schmieds („Das kostet dich nichts. Aber ich nehme es.“), die Antwort an den Müller („Hast du. Gefragt hast du mich nicht.“) und in ihrem Haus die Wende. Kunibert sagt dort laut, was ihr Satz heißt („Der Stein war deiner. Lange bevor der Drache kam.“), damit es auch versteht, wer den Herbst nicht mehr im Ohr hat. Kein Fest.

**Umkehr:** Jede Umkehr endet in derselben Nacht: Heimweg durch das dunkle Dorf, im Gasthaus brennt noch Licht, Suppe, Dachzimmer. Kunibert schläft ein, als der Himmel grau wird. Der Erzähler sagt nicht, was gefehlt hat; noch in der Nacht hilft jemand mit genau diesem einen Ding. Hat Kunibert das Ding schon, bekommt er es nicht noch einmal: Dann sagt die Figur, was nicht zusammengepasst hat. Der alten Frau geschieht nichts. Zuletzt sieht Kunibert durch das Fenster den Kutscher im Stall: Er hebt dem Braunen einen Huf und pfeift leise (Spur für den Morgen; niemand erklärt sie).

Jede Umkehr merkt sich außerdem, wie weit Kunibert gekommen ist: `g_dorf` (das Dorf kam nicht mit), `g_glut` (der Platz für die Glut stimmte nicht), `g_frau` (der Dieb war schon über den Dächern und drehte ab), `g_dieb` (der Dieb stand an der Glut, und keiner hat ihn richtig gesehen). Diese vier Wörter gewinnen nichts; an Tag 7 erinnert sich Kunibert damit an gestern.

| Ende | Was passiert | Noch in der Nacht (Wort für Tag 7) | Wenn er es schon hat |
| --- | --- | --- | --- |
| `u_keiner`, `u_stumm`, `u_allein`, `u_leer` (`g_dorf`) | Keiner steht auf, keiner bürgt mit, oder er hat nichts vorzuzeigen. Kunibert wacht allein | Was ihm fehlt, um das Dorf zu gewinnen. Zuerst ein Zeuge: die Bäckerin an der Hintertür, „Wenn du mich aufrufst, vor allen, dann stehe ich auf.“ `zeuge`. Sonst etwas zum Vorzeigen: Die Wirtin legt die Schindel mit dem Rußabdruck neben seinen Teller. `abdruck` | Hat er beides (er hat gebürgt und es nicht benutzt): „Ich war schon halb aufgestanden, Ritter. Gerufen hast du mich nicht.“ Kein Wort |
| `u_esse` (`g_glut`) | Kein Kasten: Streit um die Esse, das Dorf geht heim. Kunibert wacht allein | Der Schmied, der auch nicht schlafen konnte, schiebt den Kasten über den Tisch: „Meine Esse kriegst du nicht. Aber den hier.“ `glutkasten` | kommt nicht vor |
| `u_flammen` (`g_glut`) | Großes Feuer auf dem Platz; der Dieb holt die stille Glut im leeren Gasthaus | Die Wirtin: „Neben dem brennenden Scheit hat nie etwas gefehlt.“ `scheu` | kommt nicht vor |
| `u_nebel` (`g_glut`) | Die Glut liegt an der Brücke; er landet woanders | Das kleinste Kind: „Und landet immer an der alten Weide. Nie an der Brücke.“ `anflug` | kommt nicht vor |
| `u_glut_aus` (`g_glut`) | Abwarten bei Frage 2: Die Glut verbrennt im offenen Korb | Der Schmied stellt den Kasten auf den Tisch. `glutkasten` | „Hab ich dir den gebaut, damit er nebenherläuft?“ |
| `u_laut` (`g_frau`) | Das Dorf wacht zu lange und wird laut | Die Bäckerin dreht ihr Stundenglas um. `stunde` | kommt nicht vor |
| `u_steht`, `u_tumult` (`g_frau`) | Die alte Frau lässt sich nicht führen; das Dorf springt auf. Keiner fasst sie an | Die Bäckerin: „Ruf mich auf, vor allen. Dann sind sie sich nicht mehr so sicher.“ `zeuge` | „Ich war schon halb aufgestanden, Ritter. Gerufen hast du mich nicht.“ |
| `u_licht` (`g_frau`) | Licht im falschen Augenblick | Die Wirtin: „Der mag kein Licht.“ `scheu` | kommt nicht vor |
| `u_kein_deckel` (`g_dieb`) | Der Umhang hält nichts | Der Schmied stellt den Kasten auf den Tisch. `glutkasten` | „Hab ich dir den gebaut, damit er danebensteht?“ |
| `u_nebelwand`, `u_nebelball` (`g_dieb`) | Im Nebel hilft kein Licht von außen | Das kleinste Kind malt: außen grau, innen rot. „Es leuchtet doch selber.“ `glutbauch` | „Warum macht ihr denn Licht? Es leuchtet doch selber.“ |
| `u_erschrocken` (`g_dieb`) | Er hat nicht gewusst, worauf er wartet | Das Bild des kleinsten Kindes. `glutbauch` | kommt nicht vor |
| `u_schatten` (`g_dieb`) | Kein großes Licht zur Hand | Der Kutscher hängt die zwei Laternen an den Haken. `laternen` | kommt nicht vor |
| `u_gesehen` (`g_dieb`) | Er geht los, als die Augen offen sind | Das kleinste Kind: „Beim Trinken macht es sie zu.“ `augenzu` | kommt nicht vor |

Kleine Wahl (höchstens eine, weil an den Versuchstagen höchstens fünf Wahlen je Weg gelten): Am Mittag weckt ihn die Dohle am Fenster: sie verscheuchen, das Kissen über den Kopf ziehen oder nachsehen, was sie hingelegt hat.

### Tag 7: Der Wagen vor dem Gasthaus

**Nach einer Umkehr: ein eigener Tag am Wagen.** Es ist der Morgen, an dem der Wagen fahren soll. Er steht vor dem Gasthaus, und oben auf dem Kutschbock sitzt schon die alte Frau: auf ihrem umgedrehten Topf, ein Bündel neben sich. Keiner hat sie geholt. „Ihr wolltet fahren. Ich bin da.“ Der Müller zeigt hinauf: So saß sie nachts am Meiler! Sie: „So habe ich am Meiler auch gesessen.“ Der Braune hat „über Nacht ein Eisen verloren“, sagt der Kutscher und sieht dabei in die Luft. Der Schmied: „Ein Eisen? Das ist in einer Stunde drauf. Dann fahrt ihr.“ Das Eisen schenkt eine Stunde; die Nacht muss Kunibert selbst gewinnen. Die Dohle lässt ein Hufeisen in den Brunneneimer fallen, und der Kutscher steckt es sehr schnell ein.

Alles spielt heute am Wagen und um den Wagen. Die alte Frau hört alles mit und sagt wenig. Kein Satz von Tag 6 kommt wörtlich wieder, außer der Wende, die ein Kind nur an einem der beiden Tage hört. Kunibert erinnert sich an gestern: je ein Satz am Morgen für `g_dorf`, `g_glut`, `g_frau` und `g_dieb`. Wer gestern den Dieb verjagt hat, hört in der Nacht: „Das hat er nicht vergessen.“

**Am Morgen bringen Leute, was noch fehlt.** Die Weichen sind dieselben wie im Entwurf; darum ist der Tag immer zu gewinnen. Die Bäckerin hält den Henkel ihres Brotkorbs fest und verspricht ihr Wort (`zeuge`). Der Schmied stellt Kunibert den Kasten vor die Füße (`glutkasten`). Die Wirtin sagt es mehr zum Hahn als zu Kunibert: Er kräht, wenn der Mond unter ist (`stunde`). Der Hirtenjunge hält ein Lamm gegen die Morgensonne, und durch die Ohren scheint es rot: „So war es auch.“ (`glutbauch`).

| Frage | Schwert | Schild | Laterne | Abwarten |
| --- | --- | --- | --- | --- |
| **1. Wie hält Kunibert den Wagen auf?** | Auf die Radnabe steigen und rufen: „Wer hat in der Nacht etwas gesehen?“ Mit `zeuge` steigt die Bäckerin neben ihn auf die Nabe (mit `z_hirte` der Hirtenjunge). Der Kutscher lässt die Zügel fallen: „Ich fahre keine fort, über die einer so etwas sagt.“ `zweifel2` | Sich vor den Braunen stellen und bürgen. Mit `pferd` gibt der Braune den Huf nicht her; mit `wiedergut` setzt sich der Köhler mitten auf die Deichsel. Das Dorf kommt mit, zweifelt aber nicht | Auf das Wagenbrett legen, was er gefunden hat. Mit `schuppe` oder `abdruck`: Der Schmied legt das Eisen in den Sand. `zweifel2` | Mit `zeuge` sagt spät doch noch jemand etwas, hinauf zum Kutschbock: „Du warst es nicht.“ Kein Zweifel |
| **2. Wohin lässt Kunibert den Wagen schieben?** | Nirgendwohin: Er bleibt auf dem Platz. Mit `scheu`: jedes Licht aus, die Glut unter Asche; das Dorf hockt um den Wagen und darunter (`k_platz2`) | In den Hof der Schmiede. Mit `glutkasten`: der Kasten drei Schritte vor dem Wagen, mit einer zweiten Kette an der Wagenachse (`k_kasten2`) | Den Wiesenweg hinunter an den Bach. Mit `anflug`: bis zum Waschhaus bei der alten Weide (`k_weide2`) | Das Dorf schiebt den Wagen einmal durchs ganze Dorf und zurück. Umkehr |
| *Dazwischen, ohne Frage:* | Alle schlafen um den Wagen wie um ein Lagerfeuer, das nicht brennt; die Kinder liegen zwischen den Rädern. | Wach bleiben nur Kunibert und, oben auf ihrem Topf, die alte Frau. | An Tag 7 kennt jeder die Stunde; darum steht hier keine Weiche. | |
| **3. Der Dieb bleibt am Rand stehen, und das Dorf wird unruhig. Was tut Kunibert?** | Zu der alten Frau auf den Wagen steigen. Mit `bezahlt` hat sie schon Platz gemacht und sagt trocken hinunter: „Wer jetzt aufsteht, den fahre ich morgen selber über die Brücke.“ | Sich vor den Schmied hocken und den Finger an die Lippen legen. Mit `zweifel2` gibt er das Zeichen weiter, bis zu den Kindern zwischen den Rädern | Nachsehen, was den Dieb aufhält. Mit `scheu` macht Kunibert kein Licht, er sucht eines: das Lämpchen unter dem Mantel des Müllers. Er stülpt seinen Helm darüber | Der Dieb lässt sich Zeit, und das Dorf springt auf. Umkehr |
| **4. Der Dieb frisst. Wie zeigt Kunibert ihn dem Dorf?** | Hinspringen und zudecken. Mit dem Kasten: Der Dieb zieht, und der ganze Wagen rollt ihm eine Handbreit nach. „Jetzt fährt er doch, euer Wagen.“ **Sieg** | „Jetzt Licht, alle zusammen!“ Mit `laternen` springen beide Wagenlaternen auf: Zwischen den Lichtern sitzt die alte Frau, davor steht der Dieb. **Sieg**. An der Weide wird nur der Nebel hell: Umkehr | Mit der eigenen Laterne hinschleichen. Mit `augenzu` nimmt er den Müller mit: „Wenn es schlürft, gehen wir. Wenn es schnuppert, stehen wir.“ **Sieg**; „Der Müller sagt nie wieder Kalb.“ An der Weide ist das Licht nur ein heller Fleck: Umkehr | **Klug.** Mit `glutbauch`: „Lasst ihn fressen. Zählt seine Rippen.“ Die Kinder unter dem Wagen zählen mit. **Sieg** (`o_glut2`). An der Weide auch ohne `glutbauch`. Sonst ruft der Müller „Ein Kalb!“: Umkehr |

Was die Antworten brauchen, ist an beiden Tagen gleich; darum ist Tag 7 so schwer wie Tag 6. Neu sind der Ort, die Bilder und die dritte Frage: Nicht die alte Frau kommt mit dem Topf, sondern der Dieb zögert, und das Dorf hält es kaum aus. Für ein Kind von sechs Jahren: Er steht weit weg und kommt auf niemanden zu.

**Umkehr an Tag 7:** Scheitert die erste Frage, hält ein anderer den Wagen auf: Der Kutscher findet nach dem ersten Eisen ein zweites locker und dann noch eines, bis die Sonne am Grat steht. „Im Dunkeln fährt keiner über die Brücke.“ Kunibert sitzt den Abend bei der alten Frau am Wagen, und weit weg schlürft es. Sie: „Dann weißt du jetzt, wie das ist, wenn es einer weiß und keiner glaubt es.“ Die anderen Umkehren haben eigene Bilder: der Platz hell wie an einem Markttag (und der Herd des Müllers wird leer, während sie vor seiner Nase sitzt), der qualmende Tränkeimer, der Wagen bis zur Achse in der Furt, der Korb des Köhlers statt eines Deckels.

**Am Abend von Tag 7 schenkt niemand mehr etwas.** Der Grund ist das Gerät: Wer einen Tag noch einmal spielt, verliert, was er an diesem Tag gemerkt hat. Ein Wort vom Abend des siebten Tags käme am nächsten Morgen nie an. Stattdessen zeigt jemand auf etwas, das Kunibert schon hat und heute nicht gebraucht hat (Messlatte: ein Faden nach dem Fehlschlag). Beispiele: Der Schmied sagt halblaut zu seiner Suppe: „Ich hätte ja gewartet. Es hat mir nur keiner gesagt, dass ich soll.“ Neben der alten Frau ist auf dem Kutschbock ein Platz frei. An der Schnur der zwei Laternen am Wagen hat heute keiner gezogen. Der Hahn schläft auf der Deichsel, die Augen fest zugekniffen. Jeder dieser Hinweise zeigt auf etwas, das Kunibert wirklich hat, und auf eine Taste, die damit weiterkommt (für alle Wege durch Tag 7 nachgerechnet, Abschnitt „Lektorat“). Zuletzt begegnet Kunibert auf der Treppe dem Kutscher mit einer Zange: „Der Braune hat vier Hufe, Ritter.“ So bleibt der Morgen des Wagens wahr, so oft ein Kind den Tag spielt.

**Nach dem Sieg an Tag 7:** wie an Tag 6 (der Schmied sagt das Wort als Erster, die Flucht, das Rätsel, „Hier findet er nachts keine Glut mehr.“), aber am Wagen. Der Schmied hält der alten Frau die Hand hin, damit sie absteigen kann; sie steigt allein herunter. Der Müller: „Was wolltest du denn da?“ Sie: „Sitzen.“ Die Bäckerin nimmt ihren Brotkorb vom Wagen: „Der war für unterwegs. Jetzt ist er für daheim.“ Die Wende in ihrem Haus hat denselben Wortlaut wie an Tag 6. Dann zieht der Kutscher das Hufeisen aus der Tasche und nagelt es dem Braunen in aller Ruhe wieder auf; angespannt wird nicht. Die Dachrinne der Dohle läuft über.

**Nach dem Sieg an Tag 6:** Der Morgen danach. Der Hahn bekommt eine Schüssel Körner: Er hat es die ganze Zeit gesagt. Der Wagen ist bepackt, aber anders als gedacht: Holz, Mehl, Salz für das Waldhaus. Je nach Sieg ein Satz (`o_kasten`, `o_licht`, `o_laterne`, `o_glut`). Eine Wahl ohne Folgen für den Sieg: mit dem Kutscher zum Waldhaus fahren („Holz nehme ich. Worte brauche ich nicht.“), mit dem Schmied Deckel für jeden Herd schmieden oder mit den Kindern den Bach hinaufgehen. Abwarten: Das Dorf macht es allein. Am Abend je ein Satz für `pferd`, `wiedergut`, `bezahlt`. Kein Fest.

Kleine Wahlen: nach einer Umkehr höchstens eine (beim doppelten Frühstück: Wem dankt Kunibert zuerst?). Nach dem Sieg zwei bis drei: (a) Die Kinder wollen wissen, wie es war: vormachen, erzählen oder sie raten lassen. (b) Der Hahn und seine Körner: ihm zusehen, ihm die Feder der Dohle zurückbringen oder ihm einen Kranz umhängen lassen. (c) Am Abend auf der Bank: mit dem Kutscher, mit der Wirtin oder allein.

## Dohle und Hahn

Beide leben klein weiter und helfen nie beim Rätsel. Sie sprechen nicht und sind keine Freunde des Hörers.

| Tag | Die Dohle |
| --- | --- |
| 1 | Klaut der Wirtin den Zunderschwamm. Ein Kind ruft: „Vielleicht war es die Dohle!“, und alle lachen. An der Esse will sie die graue Schuppe |
| 2 | Bringt ein angekohltes Hölzchen |
| 3 | Klaut den Korken vom Tintenfass des Schmieds |
| 4 | Zieht dem Hahn beim Krähen eine Feder aus. In ihrer Dachrinne liegen zwei graue Schuppen |
| 5 | Stochert im Korb des Köhlers, lässt die heiße Kohle fallen und schimpft. Die Wirtin: „Die war es also wirklich nicht.“ |
| 6 | Legt eine Schuppe aufs Fensterbrett und nimmt sie wieder mit |
| 7 | Nach einer Umkehr: lässt das „verlorene“ Hufeisen in den Brunneneimer fallen. Nach dem Sieg geht der Witz auf: Die Dachrinne läuft über, heraus kommen Knopf, Zunderschwamm, Korken und eine Handvoll Schuppen. Die Wirtin: „Du hast es die ganze Zeit gewusst, du Diebin. Dich jagt keiner fort.“ |

Der Witz hat diesmal einen Sinn: Das Dorf hat eine Diebin, die jeder kennt und keiner fortjagt. Am ersten Morgen ist sie zum Lachen mit verdächtig, am letzten liegt der Beweis in ihrer Dachrinne.

**Der Hahn** kräht jede klare Nacht im Dunkeln, und das Dorf hält ihn für verrückt. Er hat recht: Er kräht, wenn der Dieb kommt. Nach dem Sieg lacht keiner mehr über ihn. Er kräht mit zugekniffenen Augen (Faden für den Epilog) und sieht dabei nichts, genau wie der Dieb beim Schlürfen.

## Abwarten: die vierte Wahl

Jede Wahl hat den Weg „niemand drückt“. Klug ist er an vier festen Stellen:

| Stelle | Warum Abwarten klug ist | Hinweis davor |
| --- | --- | --- |
| Tag 2, Hirtenjunge | Er redet nur, wenn man ihn nicht drängt | Die Wirtin am Morgen |
| Tag 3, Stall | Der Braune mag keine Eile | Der Kutscher beim Frühstück |
| Tag 6 und 7, Frage 4 | Wer den Dieb fressen lässt, sieht ihn leuchten. An der Weide gewinnt das Warten auch ohne das Rätsel | Das Rätsel der alten Frau, das Bild der Kinder, die Bäckerin; an der Weide der Nebel, der beim ersten Schluck rosa wird |

Überall sonst kostet Abwarten etwas Kleines und bringt kein Wort, das dort keine Taste bringt. An den Versuchstagen geht Zögern nur an der ersten Frage noch gut aus, und es kostet den Zweifel des Dorfs. Der Gute-Nacht-Modus nimmt bei Frage 2 den Bach (`ohne_wahl`: Laterne) und sonst das Schild; so gewinnt er nie.

## Was das Skript zeigt

Stand 22.12.2026, nach der Überarbeitung gerechnet in dieser Sitzung: alle sieben Tage als Gerüst, acht Anfänge (jede Auswahl aus `pferd`, `wiedergut`, `bezahlt`). Die Spalte für Staffel 2 stammt vom Entwurf am selben Tag (Tag 1 bis 3 als Folge, Tag 4 bis 7 als Gerüst); sie ist bei der Überarbeitung nicht neu gerechnet.

| Frage | Staffel 3 | Staffel 2 |
| --- | --- | --- |
| Wege durch die Staffel mit Tasten | 157 279 282 | 310 944 611 322 |
| davon mit Sieg (Tag 6 oder 7) | 47 901 853 (30,5 %) | 33,6 % |
| Wege mit dem Abwarten als vierter Wahl | 1 860 355 491, davon mit Sieg 34,8 % | 60 439 832 395 776, davon mit Sieg 23,9 % |
| verschiedene Pläne, die gewinnen | 160: 80 an Tag 6 und 80 an Tag 7. Die Fragen von Tag 7 sind jetzt eigene Fragen und zählen darum eigens | 135 |
| Sieg gleich beim ersten Versuch möglich | 84,7 % der Wege mit Tasten (Grenze der Tests: 85 %); 69,0 % aller Wege | 63,2 %; 31,7 % |
| Nach einer Umkehr an Tag 6: Sieg an Tag 7 möglich | immer (27 614 411 von 27 614 411 Fällen) | immer |
| Wer muss einen früheren Tag wiederholen? | niemand | niemand |
| Sackgassen nach Tag 1 bis 6 | keine | keine |
| Sieg durch Raten an Tag 6, wenn dort möglich | im Mittel 6,0 % (je nach Stand 0,0 % bis 49,4 %) | 4,9 % (bis 29,6 %) |
| Sieg durch Raten an allen Tagen, über beide Versuche | 18,2 % (Grenze: 20 %) | 11,7 % |
| Immer dieselbe Taste an Tag 6 | Schwert 0 %, Schild 0 %, Laterne 0 % | 2,1 %, 9,0 %, 4,3 % |
| Sieg, wenn nie jemand drückt | nein (Abwarten und Gute Nacht) | nein |
| Abwarten vor Tag 6 bringt etwas, das dort keine Taste bringt | nur an den zwei klugen Stellen (Tag 2 Hirtenjunge, Tag 3 Stall) | nur an den zwei klugen Stellen |
| Abwarten an Tag 6 und 7: danach noch ein Sieg möglich | bei Frage 4 (klug) und bei Frage 1 (das Dorf zweifelt dann nicht) | bei Frage 4 und Frage 1 |
| Wahlen je Weg, höchstens | Tag 1 bis 3: 2; Tag 4: 2 (mit dem Takt); Tag 5: 1; Tag 6 und 7: 4 (die kleine Wahl beim Alleinwachen steht nur auf kurzen Wegen) | Tag 6 und 7: 4 |
| Wörter ohne Wirkung | keine | keine |
| Zwei Tasten mit demselben Ziel | keine | keine |

Was die Zahlen sagen (Einschätzung): Der erste Versuch ist viel öfter gewinnbar als im Winter. Jede Regel des Diebs hat viele Quellen, und an der Weide gewinnt das Warten jetzt auch ohne das Rätsel. Der Wert liegt knapp unter der Grenze der Tests (85 %): Wer noch eine Quelle für ein Wort dazunimmt, reißt sie leicht. Dafür gewinnt keine einzelne Taste (Grund im Abschnitt „Die lange Nacht: vier Fragen“), und wer nur rät, gewinnt an Tag 6 selten. Die 49,4 % (40 von 81 Tastenfolgen) gelten nur für Kinder, die fast alles gefunden haben: Wer alles hat, kann kaum noch falsch drücken. Raten über beide Versuche liegt mit 18,2 % nah an der Grenze von 20 %; das kommt von der Hilfe am Morgen von Tag 7. **Stellschrauben, wenn es zu leicht oder zu schwer wirkt:** die Hilfe am Morgen von Tag 7; was das Mitgebrachte an Tag 5 von selbst bringt; ob Bürgen bei Frage 1 das Dorf zweifeln lässt; ob das Warten an der Weide ohne `glutbauch` gewinnt.

Was die Zahlen nicht sagen: ob es Kindern Spaß macht, ob sie die Hinweise finden und ob die Schwierigkeit stimmt. Gezählt sind Wege, nicht Kinder.

**Wo eine Taste in manchen Ständen nichts Neues bringt** (kein Fehler, beim Schreiben im Blick behalten): Tag 5 bei der Arbeit, wenn nichts mehr fehlt; Tag 2 bis 4, wenn Kunibert das Wort schon kennt; Tag 3 im Stall beim Abwarten, wenn er `pferd` schon hat. Für die Weide, den Kasten, den Ritt und die Schuppe stehen dafür eigene Fassungen im Gerüst: Kunibert sagt, was er weiß, und die Szene bestätigt es. Überall sonst erzählt die Folge trotzdem etwas Schönes und verspricht nichts, was nicht kommt.

## Neue Wörter (stehen in `abenteuer/staffel-3.json`)

| Wort | Ab Tag | Wirkt |
| --- | --- | --- |
| `zeuge`, `schuppe`, `abdruck` | 2, 1, 1 | Tag 6 und 7, Frage 1; `zeuge` auch an Tag 5 (Dorf); `schuppe` auch an Tag 4 (eigene Fassung in der Dachrinne) |
| `z_hirte` | 2 | Nur für den Text an Tag 6 und 7: Kuniberts Zeuge ist der Hirtenjunge, sonst die Bäckerin |
| `scheu` | 1 | Tag 5 (Hilfe), Tag 6 und 7, Frage 2 (Dorfplatz) und Frage 3 (Laterne) |
| `glutkasten` | 1 | Tag 3 (eigene Fassung), Tag 5, Tag 6 und 7, Frage 2 (Hof) und damit Frage 4 (Deckel) |
| `anflug` | 1 | Tag 2 und 3 (eigene Fassungen), Tag 5, Tag 6 und 7, Frage 2 (Bach) |
| `stunde` | 1 | Tag 4 (Text in der Wache), Tag 5, Tag 6: die Stunden vor Frage 3. An Tag 7 bringt die Wirtin sie am Morgen, wenn sie fehlt |
| `laternen`, `augenzu`, `glutbauch` | 3, 2, 1 | Tag 6 und 7, Frage 4 |
| `pferd`, `wiedergut`, `bezahlt` | mitgebracht oder 3, 1, 3 | Tag 5 (Hilfe von selbst), Tag 6 und 7, Frage 1 und 3; `pferd` auch an Tag 3 |
| `v_mehl`, `v_glas` | 4 | Nur für die Nacht an der Esse: Am Morgen bringen sie `abdruck` und `stunde` |
| `zweifel`, `k_platz`, `k_kasten`, `k_weide` | 6 | Nur für den Tag. An Tag 7 heißen sie `zweifel2` und so weiter |
| `g_dorf`, `g_glut`, `g_frau`, `g_dieb` | 6 | Wie weit Kunibert beim ersten Versuch gekommen ist (Frage 1, 2, 3 oder 4). Nur für den Text an Tag 7: Er erinnert sich an gestern. `g_glut` stellt an Tag 6 dazu eine Weiche (nach dem Streit um die Esse bringt der Schmied den Kasten) |
| `o_kasten`, `o_licht`, `o_laterne`, `o_glut` | 6 | Wie Kunibert gewonnen hat; je ein Satz an Tag 7 |
| `o_glut2` | 7 | Nur für den Tag: Wer an Tag 7 durch Abwarten gewonnen hat, hört das Rätsel bei der Flucht nicht ein zweites Mal |
| `sieg` | 6 oder 7 | Tag 7 beginnt danach anders |

`mitnehmen` für Staffel 4: `pferd`, `wiedergut`, `bezahlt`, wie bisher. Was Kunibert bei sich hat (`dabei`): Kasten, Laternen, Schuppe, Tritt.

## Spuren für den großen Bogen

| Tag | Spur | Wofür |
| --- | --- | --- |
| 1 | Die Krallenfurchen sind schmaler als im Herbst | Der Drache ist schwach (Staffel 4: im Sommer wieder stark) |
| 3 | Auf dem Dach der alten Frau fehlt das Moos, als hätte dort etwas Schweres gesessen. Der kalte Stein liegt auf dem Rußfleck | Staffel 4: Der Drache will seinen Stein |
| 3 | Sie liest eine Linie des Steins: „Das hier ist euer Bach.“ | Der Faden „Sie kann die Linien lesen“ aus dem Bogen; Staffel 4: der Weg |
| 3, 6 oder 7 | „Wer Glut frisst, dem scheint sie durch die Rippen.“ | Auflösung in dieser Staffel, auf jedem Weg zum Sieg: beim Abwarten an Frage 4, sonst bei der Flucht über dem Grat |
| 3, 6 oder 7 | „Was der Drache verliert, das vermisst er nicht. Aber ich.“ An Tag 3 dreht das Dorf den Satz gegen sie | Die Wende: Der Stein war ihrer, lange bevor der Drache kam |
| 1, 3, 5, 7 | Der Kasten des Schmieds: „Einen Kasten, der hält, was heiß ist, den kann ich jetzt.“ | Staffel 4: der Kasten für den Stein; Epilog: Glut tragen |
| 5 | Der Köhler hält Glut einen Tag lang unter Asche und nassen Säcken | Staffel 4: Glut für die kalten Nächte; Epilog |
| 6 oder 7 | Die Wende: die Feuerberge, der Stein, „Aber ich“. Ob es ihr leidtut, sagt sie nicht | Staffel 4: die Reise |
| 6 oder 7 | Der Drache flieht über den Grat, nach Süden. „Hier findet er nachts keine Glut mehr.“ Ob er wiederkommt, sagt niemand | Staffel 4: die Richtung; im Sommer ist er wieder stark |
| alle | Ihr Topf wird nie kalt; der Hahn kräht mit zugekniffenen Augen; die Wirtin fragt nichts; kein Fest | Epilog |

## Regeln für die Folgen-Werkstatt

1. Jede Folge folgt ihrem Gerüst: dieselben Wörter an denselben Tasten, dieselben Weichen. Wer abweichen will, ändert zuerst das Gerüst und rechnet es durch.
2. **Der Drache bleibt böse und wird kein Opfer.** Er ist dünn und grau, aber der Erzähler bedauert ihn nie. Er nimmt, was andere zum Leben brauchen. Er faucht heiser und ohne Feuer; mehr tut er nicht. Er greift niemanden an, läuft niemandem nach und kommt nie auf Kunibert oder ein Kind zu. Nach dem Sieg faucht er Lichter an, keine Menschen; ein Zaun knickt um oder ein leerer Korb fliegt, mehr nicht. Niemand verletzt ihn, niemand wirft etwas.
3. **Das Wort „Drache“** sagt der Erzähler vor dem Sieg nur an Tag 4, wenn Kunibert im Takt aufdeckt. Sonst heißt er „der Dieb“, „etwas Graues“, „es“. Das Dorf sagt das Wort nur, um es abzutun („Der Drache ist fort“). Das Kind darf mehr wissen als das Dorf.
4. **Das Dorf irrt, aber es ist nicht grausam.** Keiner fasst die alte Frau an, keiner beschimpft sie, keiner geht nachts zu ihrem Haus. Der Wagen soll sie fortbringen, mit allem, was ihr gehört. Der Schmied ist der Lauteste und entschuldigt sich als Erster.
5. **Die alte Frau bleibt zweideutig.** Sie verteidigt sich nicht. Was sie nachts mit dem Topf am Meiler wollte, erfährt niemand. Ob sie den Dieb von Anfang an kannte, sagt sie nicht. In der Wende erzählt sie, was der Bogen festlegt, und kein Wort mehr.
6. Das Rätsel mit den Rippen erklärt niemand vor der langen Nacht. Es löst sich auf jedem Weg zum Sieg hörbar: beim Abwarten an Frage 4 (erst die drei tiefen Töne, dann das Leuchten, dann ihr Satz), sonst bei der Flucht über dem Grat.
7. Tag 6 und 7 nennen nie, was fehlt. Die Umkehr zeigt es. An Tag 6 hilft noch in der Nacht jemand mit dem einen Ding; an Tag 7 zeigt jemand auf das, was Kunibert schon hat. Der Erzähler tadelt nie.
8. Jede Umkehr endet ruhig und in derselben Nacht: Heimweg, Licht im Gasthaus, Suppe, Dachzimmer. Kein Tag endet gleich nach dem Fauchen, und kein Tag erzählt über seine Nacht hinaus.
9. **Für ein Kind von sechs Jahren, das allein hört:** Die Nächte sind still, nicht gruselig. Zu hören sind Schnuppern, Schlürfen, ein heiseres Fauchen, Flügel. Kein Schrei, kein Brüllen, kein plötzlicher Lärm. Die gelben Augen sehen nie den Hörer an.
10. Genau eine Takt-Stelle: die Wache an Tag 4. An Tag 6 und 7 gibt es keinen Takt; dort zählt Wissen.
11. Die Wirtin fragt nichts. Kein Fest vor dem Epilog.
12. Bäckerin, Hirtenjunge, Kinder und Müller haben keine eigene Stimme (Abschnitt „Offen“). Bis das entschieden ist, gibt der Erzähler wieder, was sie sagen.
13. Höchstens sieben Klänge je Weg. Neu sind `schnuppern`, `schluerfen`, `fauchen`, `fluegel` und `regen`. Vorschlag: Das Schlürfen ist der Klang des Diebs. Es kommt leise schon in der Nacht von Tag 2 vor und wird nie erklärt.
14. **Was Kunibert weiß oder hat, das sagt und nutzt er.** Findet er etwas, das er schon kennt, sagt er es selbst, und die Szene bestätigt es nur (die Fassungen `…_kennt` an Tag 2 bis 4). Keine Figur erklärt ihm, was er selbst erlebt hat, und niemand schenkt ihm, was er schon hat. Bleibt an Tag 6 oder 7 etwas ungenutzt, sagt ein Satz, warum es nicht geholfen hat.
15. **Tag 7 nach einer Umkehr ist nie Tag 6 noch einmal.** Er hat einen eigenen Ort (den Wagen) und eigene Bilder. Kein Satz kommt wörtlich wieder, außer der Wende. Kunibert erinnert sich an gestern (`g_dorf`, `g_glut`, `g_frau`, `g_dieb`).
16. **Der Kalender steht fest:** Tag 5 ist der Regentag, die Nacht von Tag 6 die lange Nacht, der Morgen von Tag 7 der Morgen des Wagens. Tag 7 muss wahr bleiben, so oft ein Kind ihn spielt: Darum nennt er keine neue Frist, und darum hat der Braune vier Hufe.
17. **Ein Wort, ein Ding:** `abdruck` ist immer ein Tritt mit drei Zehen und einer Ferse und heißt nach dem Tag des Funds nur „der Tritt“. `zeuge` ist die Bäckerin, mit `z_hirte` der Hirtenjunge. Der Kasten ist so groß wie ein Melkeimer.
18. **Der Satz der alten Frau** heißt überall: „Was der Drache verliert, das vermisst er nicht. Aber ich.“ Er fällt an Tag 3 für alle und in der Wende; dort sagt Kunibert laut, was er heißt.

## Lektorat

22.12.2026: Ein unabhängiger Leser (Claude Opus), der die Absichten nicht kannte, hat das Gerüst gelesen und zehn Befunde und drei freie Ideen aufgeschrieben. Danach hat Claude Fable es überarbeitet (zuerst Tag 1 bis 6, dann Tag 7, Doku und Zahlen) und neu gerechnet (`node abenteuer/geruest.mjs --staffel 3`, in dieser Sitzung). Die Überarbeitung selbst hat niemand ein zweites Mal gegengelesen.

| Nr. | Befund | Was geändert ist |
| --- | --- | --- |
| 1 | Tag 7 nach einer Umkehr war Tag 6 noch einmal: 59 von 64 gemeinsamen Knoten wortgleich, auch alle Siege und Umkehren | Tag 7 ist ein eigener Tag am Wagen. Die alte Frau sitzt vom Morgen an oben auf ihrem Topf. Die vier Fragen haben eine neue Form, die dritte ist ganz neu (der Dieb zögert am Rand). Alle Siege und Umkehren haben eigene Bilder. Wörter und Weichen sind geblieben, die Zahlen damit auch. Vier Wörter nur für den Text (`g_dorf`, `g_glut`, `g_frau`, `g_dieb`): Kunibert erinnert sich an gestern. Anders als vorgeschlagen: Bei der Laterne an Frage 3 löscht er kein helles Fenster, sondern stülpt den Helm über das Lämpchen des Müllers (auf dem Platz hat er schon bei Frage 2 jedes Licht löschen lassen). Dazu eine eigene Lösung für den Abend: An Tag 7 schenkt niemand mehr etwas, es gibt nur Hinweise auf das, was Kunibert hat. Grund: Das Gerät vergisst beim Wiederholen, was der Tag gebracht hat |
| 2 | Der Kalender ging nach einer Umkehr nicht auf: Der Fahrtag verging stumm. Dazu „seine Esse ist kalt“, und drei Absätze später ein Korb Glut | Jede Umkehr an Tag 6 endet in derselben Nacht („Im Gasthaus brennt noch Licht“, der Helfer ist schon da, Schlaf im Morgengrauen). Tag 7 beginnt am Morgen des Wagens. Die kalte Esse ist gestrichen. **Verworfen: „Ein Eisen? Das dauert bis heute Abend, und im Dunkeln fährt keiner.“** Grund: Dann wäre die zweite Nacht geschenkt und die erste Frage von Tag 7 leer. Jetzt schenkt das Eisen eine Stunde („Das ist in einer Stunde drauf. Dann fahrt ihr.“). Wer die erste Frage nicht schafft, dem hilft der Kutscher mit immer neuen lockeren Eisen bis zum Abend, und der Tag endet mit „Der Braune hat vier Hufe, Ritter.“ |
| 3 | Kunibert vergaß, was er an Tag 4 erlebte: Er sah den Mond untergehen, aber `stunde` gab es nur mit dem Stundenglas | Die Läden der Schmiede sind zu, vom Himmel sieht er nichts. Wer die Stunde kennt, döst bis dahin; wer sie nicht kennt, weiß nicht, wie spät es ist. Nur das Stundenglas löst sie auf |
| 4 | Frage 1 widersprach Tag 5 („Aber dann wachen wir alle“), und für rund 70 % der Wege endete die lange Nacht vor der Nacht | Tag 5, der Schmied: „Eine Nacht. So lange steht der Wagen. Wer mit dir friert, das frag die Leute morgen selbst.“ Wer an Frage 1 scheitert (oder im Hof keinen Kasten hat), wacht allein am Korb: eine Nachtszene mit kleiner Wahl ohne Wort (`allein`). Auch an Tag 7 hat dieser Weg seine Nacht: Kunibert sitzt bei der alten Frau am Wagen |
| 5 | Die Weide war für Kinder ohne `glutbauch` eine unsichtbare Falle | Für alle an der Weide: Beim ersten Schluck wird der Nebel ein wenig rosa. Abwarten gewinnt dort auch ohne `glutbauch` (`sieg_rosa`, an beiden Tagen). **Nicht übernommen, wie der Leser selbst geraten hat: die eigene Laterne an der Weide freigeben.** Grund: Raten läge dann bei 20,8 %, über der Grenze von 20 % |
| 6 | Am Abend bekam Kunibert Dinge, die er schon hatte (11 % aller Umkehren) | Zwei Fassungen: Hat er das Ding, sagt die Figur, was nicht zusammengepasst hat („Hab ich dir den gebaut, damit er danebensteht?“, „Ich war schon halb aufgestanden, Ritter. Gerufen hast du mich nicht.“, „Warum macht ihr denn Licht? Es leuchtet doch selber.“). Wer gebürgt hat und Zeuge und Fund besitzt, bekommt kein Wort. An Tag 7 gibt es am Abend gar keine Geschenke |
| 7 | Auf dem Dorfplatz saß das Dorf an zwei Orten zugleich (in den Stuben und draußen) | Alle Fenster sind finster, in den Stuben ist keiner. Das Dorf hockt draußen: an Tag 6 unter der Linde und hinter der Brunnenmauer, an Tag 7 um den Wagen und darunter |
| 8 | Rätsel und Topf wurden nicht auf jedem Weg eingelöst | Rätsel: Wer `glutbauch` hat und nicht durch Abwarten gewinnt, sieht den Drachen bei der Flucht über dem Grat rot zwischen den Rippen leuchten („Durch die Rippen. Das hat sie gemeint.“). Wer an der Weide ohne das Rätsel wartet, hört den Satz von ihr selbst. Topf: „So habe ich am Meiler auch gesessen.“ (Tag 6, wenn sie sich setzt; Tag 7 am Morgen für alle). Warum sie schwieg, bleibt offen |
| 9 | Schluss und Bogen: „kommt er nicht wieder“; „faucht die Kinder an“; der Satz aus dem Herbst in anderem Wortlaut | „Hier findet er nachts keine Glut mehr.“ Ob er wiederkommt, sagt niemand. Er faucht die Lichter an; ein Zaun knickt um (Tag 7: ein leerer Korb fliegt). Der Satz heißt überall „Was der Drache verliert, das vermisst er nicht. Aber ich.“ Er ist an Tag 3 für alle gesät, und in der Wende sagt Kunibert laut, was er heißt |
| 10 | Ein Wort für mehrere Dinge, Entdeckungen doppelt | `z_hirte`: Der Zeuge ist der Hirtenjunge, sonst die Bäckerin. `abdruck` ist immer ein Tritt mit drei Zehen und einer Ferse und heißt nach dem Fund nur „der Tritt“. Eigene Fassungen, wenn Kunibert etwas schon kennt (Weide an Tag 2 und 3, Kasten und Ritt an Tag 3, Schuppe an Tag 4). „Schon einmal mit angepackt.“ Der Kasten ist so groß wie ein Melkeimer. Dazu die Regeln 14 und 17. **Nicht umgebaut:** `abdruck` bleibt ein einziges Wort für vier Fundorte. Eigene Textwörter je Fundort hätten die Stände vervielfacht und nichts hörbar besser gemacht |
| Idee | Hör-Beweis: Bei jedem Diebstahl derselbe leise Klang; wer zugehört hat, weiß, welchem Zeugen er glauben kann | **Als Bauteil verworfen:** Das Gerüst hat keinen falschen Zeugen, und ein Klang als Beweis wäre eine zweite Stelle, an der das Ohr entscheidet (Regel 10). Als Vorschlag übernommen: Das Schlürfen ist schon in der Nacht von Tag 2 leise zu hören und wird nie erklärt (Tag 2, kleine Wahl a; Regel 13) |
| Idee | Die Dachrinne: Die Dohle ist zuerst mit verdächtig, und in der Rinne liegt eine graue Schuppe | Die Schuppen in der Rinne gab es schon (Tag 4, Tag 7). Neu: An Tag 1 ruft ein Kind „Vielleicht war es die Dohle!“, an Tag 5 sagt die Wirtin „Die war es also wirklich nicht.“ |
| Idee | Takt-Stelle umgekehrt: Das Zeichen ist die Stille nach dem Klang | **Verworfen.** „Beim Schlürfen sind die Augen zu“ ist das Wissen, das bei Frage 4 wiederkommt; ein Zeichen in der Stille würde es umdrehen. Und Stille trifft ein Kind schwerer als einen Klang |
| klein | Ohne Befund, beim Überarbeiten gefunden | Tag 6, nach dem Sieg: Der Drache faucht „die Lichter an, die jetzt überall aufgehen“ statt „die Laternen“; so stimmt der Satz auch, wenn Kunibert ohne Laternen gewinnt. Tag 7: Die Weiche für die Stunden vor Frage 3 ist fort, weil am Morgen jeder die Stunde bekommt |

Der Leser schrieb außerdem: Am schwersten für Sechsjährige ist Frage 3, weil der Zweifel des Dorfs unsichtbar aus Frage 1 kommt. Das ist nicht umgebaut. An Tag 7 macht es ein Sinnesreiz vor der Frage hörbar (der Schmied stellt einen Fuß auf und sieht sich nach Kunibert um), und nach der Umkehr sagt der Schmied: „Ich hätte ja gewartet. Es hat mir nur keiner gesagt, dass ich soll.“ Es steht weiter unter „Offen“.

Die Hinweise am Abend von Tag 7 sind eigens nachgerechnet (kleines Skript außerhalb des Repos, nicht eingecheckt): 523 901 Wege durch Tag 7, aus allen 8 192 Ständen der dreizehn Wörter (bei drei der vier Erinnerungswörter aus jedem siebten Stand). Jede Umkehr hat einen Hinweis; jeder Hinweis zeigt auf etwas, das Kunibert in diesem Stand hat; und wo der Hinweis auf eine Taste derselben Frage zeigt, kommt diese Taste über die Frage hinaus oder gewinnt. Kein Knoten bleibt auf einem Weg ohne Text.

Zahlen vorher und nachher: erster Versuch gewinnbar 76,3 % → 84,7 % (mit Tasten), 59,0 % → 69,0 % (alle Wege); Raten am ersten Versuch 6,7 % → 6,0 %; Raten über alle Tage 18,2 % → 18,2 %; immer dieselbe Taste 0 % → 0 %; Pläne 80 → 160 (80 je Versuchstag, weil Tag 7 jetzt eigene Fragen hat); Wege mit Tasten 128 428 922 → 157 279 282 (die Nachtszene beim Alleinwachen hat eine Wahl), davon mit Sieg 30,8 % → 30,5 %; Sackgassen 0 → 0; Tag 7 nach Umkehr 100 % → 100 %. Der Sprung beim ersten Versuch kommt von Befund 5 (das Warten an der Weide).

## Offen

- **Stimmen:** Die Staffel hat vier wichtige Nebenfiguren ohne Stimme: Bäckerin, Hirtenjunge, das kleinste Kind, Müller. Das Gerüst kommt mit den sechs alten Stimmen aus, wenn der Erzähler ihre Sätze wiedergibt. Schöner wäre eine Stimme für die Bäckerin und eine für das Kind. Das entscheidet der Betreiber.
- **Klänge:** `schnuppern` und `schluerfen` tragen die Takt-Stelle und die lange Nacht. Sie sind noch nicht gemacht. Das Fenster des Takts muss lang genug sein (das Schlürfen).
- **Wer früh errät, wie es geht:** Wer an Tag 4 im Takt drückt, hat den Drachen gesehen und kennt `augenzu`. Das ist gewollt, aber es macht Tag 6 für diese Kinder leichter.
- **Bürgen bringt keinen Zweifel:** Wer bei Frage 1 bürgt, braucht bei Frage 3 `bezahlt` oder `scheu`. Ob ein Kind das als gerecht empfindet, muss die Hörprobe zeigen. Der Sinnesreiz vor Frage 3 („Hab ich es nicht gesagt?“) soll es hörbar machen.
- **Die Weide:** Dort gewinnt nur das Abwarten, jetzt auch ohne das Rätsel. Der Nebel wird vorher deutlich gesagt, und er wird beim ersten Schluck rosa. Ob ein Kind das als Einladung zum Warten hört, zeigt die Hörprobe.
- **Der erste Versuch ist sehr oft gewinnbar** (84,7 %, Grenze 85 %). Das ist die Folge von Befund 5. Wenn es zu leicht wirkt: Stellschrauben im Abschnitt „Was das Skript zeigt“.
- **Der Wagen fährt nie:** Wer an Tag 7 scheitert, sieht den Kutscher wieder ein Eisen locker finden. Das ist gewollt (kein böses Ende), nimmt der Frist aber beim dritten Mal den Ernst. Ob das stört, zeigt die Hörprobe.
- **Am Abend von Tag 7 gibt es nur noch Hinweise,** keine Geschenke. Ob ein Kind sie versteht, zeigt die Hörprobe. Die Hilfe am Morgen bleibt stark.
- **Tag 7 braucht den Müller, die Bäckerin und den Hirtenjungen oft.** Ohne eigene Stimmen gibt der Erzähler viele Sätze wieder; das spricht für die Stimmen oben.
- **Der Topf am Meiler:** Sie hat dort gesessen und gewartet; das sagt sie jetzt. Worauf sie gewartet hat und warum sie schwieg, bleibt offen. Wenn der Betreiber mehr will, gehört es in Staffel 4 oder in den Epilog.
- **Tag 4, Tag 6 und nach einer Umkehr auch Tag 7 enden in der Nacht oder am frühen Morgen** statt am Abend. Das Abendlied passt trotzdem (Kunibert geht schlafen); prüfen, wenn die Folgen stehen.
- **Musik:** Der Klang `berg_kalt` heißt weiter so, steht hier aber für den Augenblick, in dem der Dieb flieht.

## Nicht geprüft

- Kein Mensch und kein Kind hat dieses Gerüst gelesen. Ein zweiter Leser (Claude Opus) hat den Entwurf gelesen. Die Überarbeitung hat niemand ein zweites Mal gelesen; das gilt vor allem für Tag 7, der neu geschrieben ist, und für die Nachtszene an Tag 6.
- Die Spalte für Staffel 2 in der Tabelle der Zahlen ist bei der Überarbeitung nicht neu gerechnet.
- Ob ein Sechsjähriger die Nächte allein gut hört. Das Gerüst hält sie leise; geprüft ist es nicht.
- Ob die Schwierigkeit stimmt. Das Skript zählt Wege, nicht Kinder.
- Ob die Klänge des Takts gut zu unterscheiden sind.
- Bis zur Rechtsprüfung testen nur Erwachsene.

## Nächste Schritte

- **Betreiber, im Chat:** sagen, ob die Welt so stimmt (der Drache im Frühling, die Rolle der alten Frau, die Wende im Wortlaut, der zweite Versuch am Wagen, Stimmen für Bäckerin und Kind).
- **Claude:** Tag 7 und die Nachtszene an Tag 6 noch einmal von einem unabhängigen Leser lesen lassen; beide sind neu.
- **Folgen-Werkstatt:** erst wenn Staffel 2 fertig ist. Dann Tag 1 als Entwurf.
