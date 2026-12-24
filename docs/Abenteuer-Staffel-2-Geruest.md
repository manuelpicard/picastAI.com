# Staffel 2: Gerüst für alle Tage

**Stand:** 14.12.2026. Entwurf von Claude Fable (Wochen-Autopilot, Station 4, Punkte N1209-1807-b und N1214-1252-b), vorläufig, bis der Betreiber ihn ändert. Grundlage: [`Kunibert-Bogen.md`](Kunibert-Bogen.md), Abschnitt „Staffel 2, Winter: Der Bach steht still“, und das Gerüst von Staffel 1 als Muster ([`Abenteuer-Staffel-1-Geruest.md`](Abenteuer-Staffel-1-Geruest.md)). **Wort des Betreibers (14.12.2026, 12:52):** eine freche Dohle als Figur zum Lachen und ein Übungskampf mit dem Schmied gegen eine Strohpuppe ([`Ideen.md`](Ideen.md)). Am 14.12.2026 von einem unabhängigen Leser gegengelesen und danach überarbeitet (Abschnitt „Lektorat“).

Dieses Gerüst legt fest, was an jedem Tag geschieht, welche Wahl was bringt und was kostet, und wo jedes Wort später wirkt. Den erzählten Text macht die Folgen-Werkstatt; das Gerüst sagt nur, was passiert. Plan der Staffel: [`Abenteuer-Staffel-2.md`](Abenteuer-Staffel-2.md).

## Ergebnis in Kürze

- **Die Geschichte:** Seit der Berg kalt ist, friert der Bach wieder zu. In diesem Winter läuft er auch unter dem Eis nicht mehr: Der Wind zieht jetzt durch den ganzen Berg und hat den Durchlass tief im Berg zufrieren lassen. Das Wasser staut sich in einer Halle aus Eis und läuft dort falsch. Im Gang wohnen Wölfe, weil es im Berg das letzte offene Wasser gibt. Kunibert muss an ihnen vorbei, über das Eis, und dem Wasser den Weg frei machen. Niemand kämpft, niemand wird verletzt.
- **Das Rätsel:** Wärme und Kälte, diesmal umgekehrt. Feuer, das im Herbst half, macht hier etwas kaputt. Schnee hält warm. Wasser aus der Tiefe taut leise. Vier Dinge braucht Kunibert: **Wann** und **Wo** hinein (an den Wölfen vorbei), **Womit** durch Dunkel und über das Eis, **Was** den Bach wieder fließen lässt, und wie er den Wölfen begegnet, wenn sie zum Trinken kommen. Für jedes gibt es mindestens drei Wege.
- **Sieben Tage wie in Staffel 1.** Tag 1 bis 5 sind gewöhnliche Tage: Der Sieg bleibt fern. Tag 6 ist der erste Versuch. Wer umkehren muss, bekommt am Abend Hilfe für das, was gefehlt hat, am Morgen von Tag 7 hilft das Dorf mit dem Rest, und Kunibert versucht es noch einmal. Wer an Tag 6 gewinnt, hört an Tag 7 den Morgen danach.
- **Die Frist:** An Tag 1 reichen der Rest im Brunnen, das Eis vom Teich und geschmolzener Schnee zusammen noch eine Woche. Am Abend von Tag 4 ist der Teich bis auf den Schlamm ausgesägt und das Holz zum Schmelzen knapp; erst dann ist das letzte Fass angestochen: Wasser für noch drei Tage (Bogen). Das sind Tag 5, 6 und 7.
- **Die Dohle (Wunsch des Betreibers):** Sie klaut oder bringt an jedem Tag etwas Kleines. Sie spricht nicht, ist kein Freund des Hörers und hilft nie beim Rätsel. Nach dem Sieg geht der Witz auf, an Tag 6 am Morgen danach, an Tag 7 am Abend: Alles Geklaute kommt aus der Dachrinne. Abschnitt „Die Dohle“.
- **Der Übungskampf (Wunsch des Betreibers):** An Tag 3 am Morgen im Hof der Schmiede, mit dem Schmied am Strohritter, vor der Wahl des Orts: Jeder hört ihn. Das ist die einzige Takt-Stelle der Staffel (Regel 8). Niemand wird verletzt; die Strohpuppe fällt um.
- **Durchgerechnet mit dem Skript** (`node abenteuer/geruest.mjs --staffel 2`, in dieser Sitzung): keine Sackgasse, niemand muss einen früheren Tag wiederholen, nach einer Umkehr ist Tag 7 immer gewinnbar. Der erste Versuch ist in 63 % der Wege mit Tasten gewinnbar (Staffel 1: 57 %). Raten gewinnt am ersten Versuch in 5 % (Staffel 1: 10 %). Abschnitt „Was das Skript zeigt“.
- **Was aus Staffel 1 mitkommt:** `pferd`, `wiedergut` und `bezahlt`. Wem Kunibert im Herbst geholfen hat, der hilft an Tag 5 zuerst. Wer sie nicht mitbringt, kann sie in diesem Winter noch gewinnen. Dieselben drei Wörter gehen in Staffel 3 weiter.

## Wie man das Gerüst prüft

```bash
node abenteuer/geruest.mjs --staffel 2          # Bericht: Wege, Sieg, Sackgassen, Wirkung jedes Worts, Abwarten (unter einer Minute)
node abenteuer/geruest.mjs --staffel 2 --json   # dieselben Zahlen für Tests
node --test abenteuer/geruest.test.mjs          # dieselben Grenzen wie bei Staffel 1, für jede Staffel
```

Das Skript nimmt für jeden Tag die echte Folge aus `abenteuer/folgen-2/`, sobald sie in `abenteuer/staffel-2.json` steht, sonst das Gerüst aus `abenteuer/geruest-2/` (gleiches Format wie eine Folge, nur kurze Sätze). Tag 1 beginnt mit jeder Auswahl aus `pferd`, `wiedergut` und `bezahlt` (acht Anfänge). `node abenteuer/vorlesen.mjs` liest nur Folgen, keine Gerüste; bis es Folgen gibt, liest man die Dateien in `abenteuer/geruest-2/` selbst.

## Das Rätsel: Wann, Wo, Was, Womit

**Die Welt dazu (neu im Kanon des Gerüsts, vorläufig):** Früher fror der Bach jeden Winter zu, aber unter dem Eis lief er weiter. Solange der Berg warm war, fror er gar nicht. Der Drache hat den Spalt weit gescheuert; seit er fort ist, zieht der Winterwind durch den ganzen Berg, **immer in dieselbe Richtung**: beim Spalt hinein, durch den Gang, hinunter in die Halle aus Eis, dort durch eine Ritze über dem Eiswulst und beim niedrigen Loch bei den zwei Kiefern wieder hinaus. (Ein Teil zieht durch die Ritze in die leere Halle voller Ruß.) Durch das niedrige Loch ist Kunibert im Herbst aus dem Berg gekrochen; jetzt ist es bis auf eine Ritze zugewachsen, und das Eis lässt nur noch den Wind durch. Schnee, den der Wind beim Spalt mitnimmt, bleibt vor dem Wulst liegen. Vom Riss bei den Dohlen sieht man nur den Vorsprung und die leere Höhle; die Halle aus Eis sieht von oben niemand. Tief im Berg, hinter der leeren Höhle des Drachen und einem niedrigen Gang, liegt eine **Halle aus Eis** mit einem gefrorenen See. Am Rand kommt die **Quelle** aus der Tiefe; sie ist wärmer als die Winterluft und dampft. Ihr Wasser lief früher durch den **Durchlass** zu den Kiefern. Jetzt hat der Wind den Durchlass mit einem Wulst aus Eis verschlossen. Das Wasser staut sich und läuft seitlich in einen schwarzen Felsspalt, in die Tiefe: Dort läuft es falsch. Die Wölfe sind in den Gang gezogen, weil im Wald alles Wasser gefroren ist; sie trinken am Felsspalt. Fließt der Bach wieder, ziehen sie in den Wald zurück. Böse sind sie nicht. Der Großvater der Wirtin trug jeden Herbst Stroh zu den Kiefern: gegen den Wind. Das weiß niemand mehr.

| Teil | Was Tag 6 fragt | Wege | Woher (Tag: Ort, Taste) |
| --- | --- | --- | --- |
| **Wann und Wo** hinein | Wie kommt Kunibert an den Wölfen vorbei? | 1. Warten, bis das Rudel in der Dämmerung zum Jagen in den Wald läuft (`jagdzeit`). 2. Der Kutscher lockt das Rudel mit der Schleppe fort (`schleppe`, braucht `pferd`; das Zeichen ist ausgemacht und wird wörtlich gesagt: „Tritt hinter dem Felsen hervor und heb den Arm.“). 3. Am Seil durch den Riss bei den Dohlen, hinter die Wölfe (`riss` und `seil`) | `jagdzeit`: 1 Brunnen Schild; 2 Spalt Schwert; 2 Köhler Schwert; 3 Dachboden Schild; 4 Spalt (immer); 4 Halle Schild; 5 Weg oder Wölfe. `schleppe`: 3 Stall Schwert (mit `pferd`); 5 am Morgen (mit `pferd`). `riss`: 2 Riss (immer). `seil`: 3 Stall Schild |
| **Womit** durch das Dunkel | Findet er im zugigen, dunklen Berg den Weg? | Mit der Sturmlaterne (`windlicht`) oder wenn er den Weg kennt (`weg`). Sonst bläst der Wind die Laterne aus, er tastet und verliert Zeit (`spaet`) | `windlicht`: 3 Schmied Laterne; 5 Weg. `weg`: 2 Riss Schwert; 4 Spalt Schild |
| **Womit** über das Eis | Wie kommt er über den gefrorenen See? | Mitten hinüber mit der `stange`; am Rand entlang mit `eisnaegel` (ohne: langsam, `spaet`; wer schon spät ist, schafft es nicht mehr); auf der dunklen Bahn, wenn er Eis lesen kann (`eiskunde`) | `stange`: 1 Teich Schild; 3 Stall Schwert (ohne `pferd`); 3 Dachboden Schwert. `eisnaegel`: 3 Schmied Schild; 3 Dachboden Laterne; 5 Eis. `eiskunde`: 1 Teich Schwert; 2 Riss Schild; 3 Stall Laterne; 4 Halle Laterne |
| **Was** | Wie macht er dem Wasser den Weg frei? | 1. Das warme Wasser der Quelle über den Wulst leiten (`tiefwarm`; wer nur weiß, dass Feuer schadet, `eisfeuer`, taut ohne Flamme und findet die Quelle selbst, aber spät. `eisfeuer` zählt sonst nirgends als „hat etwas für das Wasser“: Die Hilfe an Tag 5 und Tag 7 kommt trotzdem). 2. Die Ritze mit Schnee gegen den Wind zustopfen (`schneewarm`). 3. Die dünnste Stelle aufschlagen (`meissel`; mit `schlag` schnell, sonst `spaet`). **Die Falle:** Feuer. Es knallt, das Eis im See springt, das Wasser läuft falsch | `tiefwarm`: 1 Brunnen Schwert; 1 alte Frau Laterne; 2 Riss Laterne; 4 Spalt Schwert; 4 Kiefern Laterne. `schneewarm`: 1 Teich Laterne; 2 Köhler Laterne; 4 Kiefern Schild. `meissel`: 3 Schmied Schwert; 5 Eis. `schlag`: 3 Übungskampf im Takt (am Morgen, an jedem Weg); 5 Eis. `eisfeuer`: 4 Kiefern Schwert |
| **Die Wölfe** | Das Rudel kommt zum Trinken in die Halle, ehe das Wasser durch ist. Was tut Kunibert? | Schnell fertig machen (nur ohne `spaet`); ihnen den Weg zum Wasser lassen (`durst`); im Dunkeln in die Nische, in der ihm der Wind ins Gesicht bläst (`wind`); **stehen bleiben wie ein Baum** (Abwarten, `baum`) | `durst`: 1 Brunnen Laterne; 1 alte Frau Schild; 2 Spalt Laterne; 4 Spalt Laterne; 5 Wölfe. `wind`: 2 Spalt Schild; 2 Köhler Schild; 4 Halle Schwert; 5 am Morgen (mit `wiedergut`); 5 Wölfe. `baum`: 1 alte Frau Schwert; 2 Spalt Abwarten; 5 am Morgen (mit `bezahlt`) |

**Was es schwerer macht:** `gewittert` (Tag 2 am Spalt, Schwert): Die Wölfe kennen Kuniberts Geruch. Dann bleibt eine Wache im Spalt, wenn das Rudel jagen geht, außer Kunibert weiß, dass er mit dem Wind im Gesicht gehen muss (`wind`). `spaet`: Zeit, die Kunibert im Berg verliert, fehlt ihm, wenn die Wölfe kommen.

**Wissen des Kindes und Wissen von Kunibert.** Was Kunibert weiß und hat, steht im Stand und entscheidet, ob eine Taste hilft. Welche Taste, muss das Kind selbst schließen. Die Ansagen heißen an jeder Frage gleich, egal was Kunibert dabeihat („Das Eis auftauen“, „Die Ritze gegen den Wind zustopfen“, „Die dünnste Stelle im Eis suchen und sie aufschlagen“). Die richtige Taste liegt mal auf Schwert, mal auf Schild, mal auf Laterne, und einmal ist es gar keine.

**Anders als Staffel 1 (Genre: Erkundung mit Frist):** Kein Gegner, den man überlistet und vertreibt, sondern ein Berg, den man versteht. Die Wölfe sind keine Feinde; wer das herausfindet (`durst`), hat einen Weg mehr. Die Gefahr ist die Zeit: das Fass im Keller und der Augenblick, in dem das Rudel in die Halle kommt.

## Die Tage

Jede Tabelle nennt je Taste, was sie bringt (Wort im Stand). Was sie kostet, steht im Gerüst am Knoten („Kostet: …“). Die Gerüste liegen in `abenteuer/geruest-2/`. Für jeden Tag gilt: ein Ort und eine Begegnung, mindestens ein Rückschlag, ein ruhiger Abend mit Suppe und dem Heulen vom Waldrand, weit weg. Der Titel kommt jeden Morgen laut (Tagesansage „Es ist Winter im Tal. Tag …“); keiner verrät etwas, und jeder stimmt für jeden Ausgang des Vortags.

### Tag 1: Der Bach steht still

Morgen: Der Hahn kräht. Die Wirtin sagt ihre zwei Sätze über das Tal (Bogen): Der Drache ist fort seit dem Herbst, und seit der Berg kalt ist, ist der Winter wieder ein Winter. Der Bach steht still, im Brunnen steht eine Handbreit, und im Berg wohnen jetzt Wölfe. Drei Orte, vor der Wahl genannt.

| Ort (erste Wahl) | Schwert | Schild | Laterne |
| --- | --- | --- | --- |
| Schwert: **Teich an der Brücke** (Kutscher schneidet Eis) | `eiskunde`: aufs weiße Eis, es bricht (Rückschlag, knietief) | `stange`: mit anpacken, der Kutscher schenkt ihm eine | `schneewarm`: unter der Schneewehe am Pfeiler tropft es noch |
| Schild: **Dorfbrunnen** (das Dorf steht an) | `tiefwarm`: in den Brunnen hinunter, das letzte Wasser dampft; Helm steckt fest | `jagdzeit`: Eimerkette bis zum Abend, da heult es am Waldrand | `durst`: Wolfsspuren am Trog, das Eis blank geleckt |
| Laterne: **Pfotenspuren, alte Frau** | `baum`: „Wer rennt, ist Beute. Wer steht, ist ein Baum.“ | `bezahlt`, `durst`: Holz tragen ist ihr Preis; „Geh nachsehen, wo sie trinken.“ | `tiefwarm`: der kalte Stein auf dem Regal; „Ganz unten ist der Berg nicht kalt.“ |

**Abwarten, überall ein kleiner Preis:** Am Morgen: Jemand drückt ihm Eimer in die Hand, er trägt Schnee. Teich: Der Kutscher lädt allein auf. Brunnen: Er ist nie an der Reihe. Alte Frau: Sie wartet länger und sagt: „Vom Zusehen ist noch kein Topf heiß geworden, Ritter.“ Das ist ein reiner Witz, kein Hinweis: Über Wölfe fällt dort kein Wort (Lektorat, Befund 4).

### Tag 2: Spuren im Schnee

Morgen: Die Wirtin, für alle: „Am Spalt streunt ein junger Wolf herum, sagt der Köhler. Neugierig wie eine Katze. Der will bloß gucken, wer da kommt.“ Das ist der Hinweis vor der klugen Stelle am Spalt. Er gilt nur dem einen jungen Wolf; den Satz vom Baum hört nur, wer ihn auch im Stand hat (Lektorat, Befund 4).

| Ort (erste Wahl) | Schwert | Schild | Laterne |
| --- | --- | --- | --- |
| Schwert: **Spalt** (ein junger Wolf trottet auf Kuniberts Felsen zu) | `jagdzeit`, `gewittert`: entgegentreten; das Rudel hebt die Köpfe und schnuppert lange, keiner kommt ihm nach; vom Waldrand sieht er es jagen gehen (Rückschlag: Sie kennen seinen Geruch) | `wind`: um den Felsen zurückweichen; mit dem Wind im Gesicht verliert ihn der Wolf | `durst`: aus dem Versteck genau hinsehen; nasse Schnauze, Eis im Bart |
| Schild: **Köhler** | `wiedergut`, `jagdzeit`: die Hütte freischaufeln; am Abend zeigt er ihm das Rudel | `wind`: „Ein Wolf sieht mit der Nase.“ | `schneewarm`: Schnee auf dem Meiler ist die Decke |
| Laterne: **Riss bei den Dohlen** (`riss`) | `weg`: ein Stück hinunter, Handschuh fällt (Rückschlag); von dort sieht er den Weg im Berg | `eiskunde`: flach am Rand hinunterlauschen; die gefrorene Pfütze unter ihm trägt, wo sie dunkel ist, und knackt, wo sie weiß ist, und von tief unten klingt dasselbe herauf | `tiefwarm`: die Laterne hinunterlassen; warmer Dampf steigt herauf, von unten murmelt es |

**Abwarten:** Am Morgen: Schneeschippen im Hof. Köhler: Sie schweigen zusammen. Riss: Die Dohlen vertreiben ihn. **Am Spalt (klug):** Kunibert versteckt sich nicht und geht weder vor noch zurück; er steht. Der Wolf schnuppert an seinem Stiefel und trottet vorbei (`baum`). Der Schild weicht dort behutsam aus, die Laterne beobachtet aus dem Versteck: Beides ist hörbar etwas anderes.

### Tag 3: In der Schmiede ist es warm

Am Morgen berichtet der Kutscher beim Frühstück, für alle: Gestern war er bei den zwei Kiefern Holz holen. Dort sitzt ein Wulst aus Eis, dick wie ein Baum, dahinter gluckert es; der Hang ist blank gefroren, und aus dem Berg pfeift ein Wind, der ihm dreimal die Laterne ausgeblasen hat. Darum weiß Kunibert schon heute, worum er bittet (etwas für das Eis unter den Füßen, etwas für das Eis vor dem Bach, ein Licht für den Wind); er selbst sieht es an Tag 4. Dann geht er durch den Hof der Schmiede, **und dort kommt der Übungskampf, für alle, vor der Wahl des Orts.** Danach die Wahl. Jeder Helfer hat selbst zu tun (kein Einkaufsgang).

| Helfer (erste Wahl) | Schwert | Schild | Laterne |
| --- | --- | --- | --- |
| Schwert: **Schmied an der Esse**, eine Bitte | `meissel` | `eisnaegel` | `windlicht` |
| Schild: **Kutscher im Stall** | mit `pferd`: `schleppe` (der Braune bleibt ruhig; der Kutscher macht das Zeichen aus). Ohne: Der Schlitten kippt um (Rückschlag), `stange` | `seil` | `eiskunde` |
| Laterne: **Wirtin auf dem Dachboden** (Sachen aus den alten Wintern) | `stange`: die Truhe des Großvaters | `jagdzeit`: sie erzählt von den Wölfen ihrer Kindheit | `eisnaegel`: die Stiefel des Großvaters |

**Der Übungskampf (Wunsch des Betreibers, einzige Takt-Stelle der Staffel; seit dem Lektorat am Morgen, vor der Ortswahl).** Wohin Kunibert auch will, der Weg führt durch den Hof der Schmiede. Dort steht der Strohritter: eine Strohpuppe auf einem Pfahl, die sich dreht, mit einem Kochtopf als Helm und einem Sandsack am Arm. Der Schmied ficht zwei Hiebe vor und schlägt dann am Amboss den Takt. Die Regel steht vorher für alle hörbar da: „Wer zu früh zusticht, dem haut der Sandsack von hinten auf den Helm. Die Lücke ist offen, solange mein Hammer klingt.“ Der Erzähler sagt: „Drück eine Taste, wenn es so weit ist.“ Dann saust der Sandsack (Klang `schwung`), dann klingt der Hammer (Klang `amboss`, zwölf Schläge lang: das Fenster; bis 23.12.2026 hieß er `hammer` wie die drei Schläge aus Staffel 1). Welche Taste, ist gleich.

| Ausgang | Was geschieht | Wort |
| --- | --- | --- |
| zu früh | Der Sandsack haut ihm auf den Helm, er sitzt im Schnee, alle lachen, er auch | keins |
| im Takt | Der Strohritter kippt, der Kochtopf rollt über den Hof. Der Schmied: „Nicht fest zuschlagen. Im rechten Augenblick.“ | `schlag` |
| nicht gedrückt | Kunibert steht, bis die Puppe ausgedreht hat. „Auch gut. Aber kalt.“ | keins |

`schlag` wirkt am großen Tag: Wer den Meißel hat und schlagen kann, ist schnell fertig. Wer es an Tag 3 nicht trifft, kann es an Tag 5 beim Schmied lernen. Der Kampf passt zum Bogen: Die Schmiede ist im Winter der warme Ort des Dorfs, und das Schwert bleibt zum Vorangehen da; am Berg wird nicht gefochten.

**Abwarten:** Im Hof nach dem Kampf: Niemand ruft ihn, er schält Rüben. Schmied: Der Schmied bedient erst alle anderen. Dachboden: Nadel und Faden. **Kutscher (klug):** Der Kutscher sagt vorher für alle hörbar: „Der Braune mag keine Eile. Wer ihm Zeit lässt, hat einen Freund.“ Wer sich dazusetzt und abwartet, gewinnt das Pferd (`pferd`). Das Angebot aus dem Herbst gilt weiter; wer `pferd` schon hat, erlebt ein Wiedersehen.

### Tag 4: Der leere Berg

Der Brunnen ist leer. Kunibert will sehen, wo das Wasser bleibt. Die Wirtin, für alle: Gestern Abend haben sie wieder geheult, als die Sonne hinter den Berg rutschte.

| Ort (erste Wahl) | Schwert | Schild | Laterne |
| --- | --- | --- | --- |
| Schwert: **Spalt in der Dämmerung** (`jagdzeit`; der Gang ist leer, Kunibert geht bis in die kalte Höhle des Drachen) | `tiefwarm`: weiter bis an den Rand der Halle aus Eis; auf dem Rückweg geht die Laterne aus (Rückschlag) | `weg`: Rußpfeile für den Rückweg | `durst`: die Schlafmulden und die Spur zum Wasser |
| Schild: **Leere Halle voller Ruß** (großer Eingang; dort wohnen die Dohlen) | `wind`: durch die Ritze zum Gang; der Helm steckt fest wie im Herbst (Rückschlag), die Wölfe riechen ihn nicht | `jagdzeit`: sich an der Ritze auf die Lauer legen und horchen, wann das Rudel aufbricht | `eiskunde`: zwei Sorten gefrorener Pfützen |
| Laterne: **Zwei Kiefern** (der Wulst aus Eis; dahinter gluckert es; das niedrige Loch vom Herbst ist bis auf eine Ritze zugewachsen, das Eis lässt nur den Wind durch, und der pfeift heraus) | `eisfeuer`: Feuer wie im Herbst. Es knallt, das Wasser läuft falsch und friert zur Rutschbahn (der Rückschlag des Bogens) | `schneewarm`: Schnee vor die Ritze; dahinter tropft es. Über Nacht drückt der Wind aus dem Berg die Wand wieder hinaus: Von außen hält sie nicht | `tiefwarm`: oben am Wulst dampft es |

Am Spalt mit `gewittert` und ohne `wind`: Eine Wache bleibt sitzen; Kunibert kommt nicht hinein und lernt den Wind (`wind`). **Abwarten, überall ein kleiner Preis.** **Abend, für alle: die Frist.** Der Teich ist bis auf den Schlamm ausgesägt, und das Holz zum Schneeschmelzen wird knapp. Das letzte Fass ist angestochen. Es reicht noch drei Tage.

### Tag 5: Das Dorf packt an

Das ganze Dorf hilft zusammen (Faden „Das Dorf“ im Bogen). Am Morgen eine Wahl zum Lachen, die kein Wort merkt: Die Dohle hat den Fingerhut der Wirtin. Schwert: aufs Stalldach steigen (er landet im Schnee). Schild: einen Knopf zum Tausch hinlegen (sie nimmt beides). Laterne: zusehen, wohin sie fliegt (in die Dachrinne des Gasthauses, nicht zum Berg). Abwarten: Sie holt sich seinen Löffel. `ohne_wahl`: Laterne.

Dann in der Gaststube. Kunibert legt auf den Tisch, was er hat (hier, nicht an Tag 6, hört das Kind seine Ausrüstung). **Wem Kunibert geholfen hat, der hilft zuerst:** mit `pferd` bietet der Kutscher die Schleppe an und macht das Zeichen aus (`schleppe`: „Tritt hinter dem Felsen hervor und heb den Arm. Dann fahre ich los.“); mit `wiedergut` sagt der Köhler ungefragt den Satz vom Wind (`wind`); mit `bezahlt` richtet der Köhler aus, was die alte Frau ihm aufgetragen hat (`baum`). Danach kann Kunibert an einer Stelle mit anpacken. **Die Arbeit zeigt, was fehlt, und bringt eins davon.** Der Erzähler sagt es nicht.

| Taste | Arbeit | Bringt (das Erste, was fehlt) |
| --- | --- | --- |
| Schwert | „Mit dem Kutscher zum Spalt hinaufsteigen und den Weg in den Berg proben.“ | ohne `jagdzeit`: `jagdzeit`. Sonst mit `gewittert` und ohne `wind`: `wind`. Sonst ohne `windlicht` und `weg`: `windlicht`. Sonst nichts Neues |
| Schild | „Mit dem Schmied und der Wirtin Stiefel und Werkzeug für das Eis richten.“ | nichts für das Eis: `eisnaegel`. Sonst nichts für das Wasser (`tiefwarm`, `schneewarm`, `meissel`; `eisfeuer` zählt nicht): `meissel`. Sonst Meißel ohne `schlag`: `schlag`. Sonst nichts Neues |
| Laterne | „Mit dem Köhler an den Waldrand gehen und den Wölfen zusehen.“ | nichts über Wölfe: `wind`. Sonst ohne `durst`: `durst`. Sonst ohne `jagdzeit`: `jagdzeit`. Sonst nichts Neues |

**Abwarten:** Kunibert bleibt in der Gaststube; die Bäckerin drückt ihm einen Teigschaber in die Hand. Klüger ist er am Abend nicht.

### Tag 6: Der kürzeste Tag

Der kürzeste Tag des Jahres: Die Sonne rutscht früh hinter den Berg. Das Fass reicht noch heute und morgen. Kunibert packt; man hört, was er hat. Erinnerungen kommen als Sinnesreiz an der Stelle, wo sie helfen: an Frage 1 (`schleppe`: der Schlitten am Waldrand; `jagdzeit`: Kunibert misst die Sonne), an Frage 3 und an Frage 4, je Wort ein Satz. Richtwert für die Länge: wie Tag 6 in Staffel 1.

| Frage | Schwert | Schild | Laterne |
| --- | --- | --- | --- |
| **1. Wie kommt Kunibert an den Wölfen vorbei?** (Vorher, für alle: Die Wölfe liegen im Spalt; die Sonne steht tief.) | „Hervortreten und geradewegs zum Spalt gehen.“ Mit `schleppe` hebt er dabei den Arm: das ausgemachte Zeichen, das das Kind seit Tag 3 oder Tag 5 wörtlich kennt. Der Kutscher lockt das Rudel fort. Sonst Umkehr | „Sich hinter dem Felsen auf die Lauer legen und den Augenblick abpassen, in dem die Wölfe gehen.“ Mit `jagdzeit` weiß er, wann, und ist rechtzeitig drin. Ohne `jagdzeit` bleibt er liegen, bis die Sonne weg ist, begreift es dort und kommt spät hinein (`spaet`; seit 24.12.2026, PR #391: Dass es abends unten am Wald heult, hört jedes Kind, und wer richtig schließt, wird nicht bestraft). Mit `gewittert` und ohne `wind` bleibt eine Wache: Umkehr | „Einen anderen Weg in den Berg suchen.“ Mit `riss` und `seil` am Seil hinunter. Mit `riss` allein: zu tief, Umkehr. Sonst sucht er, bis es dämmert, und geht mit `jagdzeit` spät hinein (`spaet`), ohne: Umkehr |
| (Weiche) im Dunkeln | mit `windlicht` oder `weg` schnell; sonst tastet er und ist `spaet` | | |
| **2. Wie kommt Kunibert über das Eis?** (Vorher: dunkle Bahnen, weiße Felder; der See ist nirgends tiefer als bis zum Knie.) | „Geradewegs hinüber, mitten über den See.“ Mit `stange`. Sonst bricht er ein: Umkehr | „Am Rand entlang, Schritt für Schritt.“ Mit `eisnaegel`. Ohne: langsam (`spaet`); wer schon spät ist: Umkehr | „Erst das Eis ableuchten und sich eine Bahn aussuchen.“ Mit `eiskunde` die dunkle Bahn. Ohne nimmt er die weiße: Umkehr |
| **3. Wie macht Kunibert dem Wasser den Weg frei?** (Vorher, für alle: Die Laterne dicht am Eis lässt es scharf knacken. Der Wind pfeift durch die Ritze hinaus; vor dem Wulst liegt Schnee, den er hergetrieben hat. In der Felswand rote Linien wie Adern in einem Blatt. Dazu je Wort ein Sinnesreiz: `tiefwarm` der warme Hauch von der dampfenden Quelle nebenan; `eisfeuer` die Hand am Zunderkästchen, die er wieder wegnimmt: Wärme ja, Flamme nein; `schneewarm` die Hand im stillen Schneehaufen; `meissel` das Klirren am Gürtel; `schlag` ein Tropfen im Gleichmaß des Hammers.) | „Das Eis auftauen.“ Mit `tiefwarm`: das warme Quellwasser. Mit `eisfeuer` allein: Er taut ohne Flamme und findet die Quelle, aber spät (`spaet`). Sonst macht er Feuer: Umkehr | „Die Ritze gegen den Wind zustopfen.“ Mit `schneewarm`: Schnee. Sonst der Umhang, der steif friert: Umkehr | „Die dünnste Stelle im Eis suchen und sie aufschlagen.“ Mit `meissel` und `schlag` schnell, mit `meissel` allein spät (`spaet`). Ohne Werkzeug: Umkehr |
| **4. Die Wölfe kommen. Was tut Kunibert?** (Das Wasser rinnt erst fingerdick. Das Rudel will zum Felsspalt neben ihm.) | „Weiterarbeiten, so schnell er kann.“ Ohne `spaet` ist er fertig, bevor sie da sind. Sonst Umkehr | „Den Wölfen aus dem Weg gehen.“ Mit `durst` weiß er, wohin sie wollen, und geht weg vom Wasser. Sonst drückt er sich genau dorthin: Umkehr | „Die Laterne abdecken und sich in eine Nische stellen.“ Mit `wind` die richtige Nische. Sonst wittern sie ihn: Umkehr |

Jeder Weg hat höchstens vier Fragen (das Skript prüft: höchstens fünf).

**Abwarten am großen Tag: Zögern kostet.** Im Gang sagt die Folge einmal für alle hörbar, dass im Berg keine Zeit zu verlieren ist und dass die Wölfe früher oder später zum Wasser kommen.

| Frage | Niemand drückt |
| --- | --- |
| 1 | Kunibert kann sich nicht entschließen. Mit `jagdzeit` (und ohne Wache) kommt er noch hinein, aber spät (`spaet`). Sonst Umkehr |
| 2 | Er wartet, ob das Knacken aufhört. Vom Ansehen wird Eis nicht dicker. Umkehr; am Abend nagelt der Schmied seine Stiefel (`eisnaegel`) |
| 3 | Er wartet, ob das Gluckern näher kommt. Umkehr; die Wirtin zeigt aufs verschneite Dach (`schneewarm`) |
| **4 (klug)** | Kunibert rennt nicht, versteckt sich nicht und arbeitet nicht weiter; er bleibt stehen. **Mit `baum`:** Er steht wie ein Baum. Der Leitwolf schnuppert an seinem Stiefel, alle trinken und laufen hinaus; dann macht er fertig. **Ohne `baum`:** Er hält den Blick des Leitwolfs nicht aus und zappelt; der Leitwolf knurrt einmal, leise, und Kunibert geht langsam rückwärts hinaus. Keiner kommt ihm nach. Umkehr; draußen merkt er: Solange er still stand, war nichts geschehen (`baum`) |

Warum Frage 4: Das ist der Satz der alten Frau („Wer steht, ist ein Baum“) und die Probe im Kleinen von Tag 2. Den Satz hört das Kind nur an Stellen, die auch `baum` merken; so wartet kein Kind klug ab, während Kunibert es nicht kann. In Staffel 1 hieß es: Klug ist Warten nur, wenn man weiß, worauf. Hier weiß Kunibert es wieder. Der Erzähler lobt es nicht.

**Sieg:** Das Wasser bricht durch und rauscht durch den Durchlass zu den Kiefern; der Bach läuft unter dem Eis ins Tal, und Kunibert hört ihn unter der Brücke. Die Wölfe trinken am Bach im Wald. Am Waldrand erzählt er der alten Frau von den roten Linien; sie nickt nur (Bogen). Im Brunnen steigt das Wasser. Drei Enden, je nachdem, wie das Eis aufging (`o_warm`, `o_schnee`, `o_meissel`).

**Umkehr:** Jede Umkehr bekommt erst den Heimweg durch den Schnee, dann die Gaststube und die Suppe, und erst danach das Dachzimmer (Regel 10). So endet kein Tag gleich nach den Wölfen. Der Erzähler sagt nicht, was gefehlt hat; die Geschichte zeigt es, und am Abend hilft jemand mit genau diesem Teil. Das Wort gilt ab Tag 7.

| Ende | Was passiert | Am Abend (Wort für Tag 7) |
| --- | --- | --- |
| Rudel da | Niemand lockt die Wölfe fort; sie sehen her, er geht rückwärts | Vom Fenster hört er das Heulen, als die Sonne hinter den Berg rutscht (`jagdzeit`) |
| gefroren | Er kann sich nicht entschließen (niemand drückt) und weiß nicht, worauf er wartet; die Zehen werden taub (seit PR #391 nicht mehr nach der Lauer) | Auf dem Rückweg läuft das Rudel an ihm vorbei in den Wald (`jagdzeit`) |
| Wache | Eine Wache bleibt im Spalt | Der Köhler: mit dem Wind im Gesicht (`wind`) |
| zu tief | Am Riss geht es glatt hinunter | Der Kutscher legt ihm das Seil vor die Tür (`seil`) |
| gesucht | Er findet den Riss erst in der Dämmerung | `riss`, `jagdzeit`, `wind` |
| eingebrochen | Das weiße Eis bricht, nasse Stiefel | Eine Stange lehnt an der Tür (`stange`) |
| weißes Eis | Er nimmt die weiße Bahn | Der Kutscher: Schwarzes Eis trägt (`eiskunde`) |
| zu spät am Rand | Er rutscht, und Zeit hatte er schon verloren | Der Schmied nagelt die Stiefel (`eisnaegel`) |
| Feuer | Es knallt, das Wasser läuft falsch, der Wulst wird dicker | Beim Gehen sieht er: Wo die Quelle dampft, ist kein Eis (`tiefwarm`, `eisfeuer`) |
| Umhang | Der Umhang friert steif, der Wind pfeift weiter | Die Wirtin zeigt aufs Dach: Schnee hält warm (`schneewarm`) |
| kein Werkzeug | Der Knauf des Schwerts rutscht ab | Der Schmied bringt einen Meißel (`meissel`) |
| kein Platz | Er war zu spät; das Rudel drängt an ihm vorbei zum Wasser, zum Arbeiten ist kein Platz mehr | Solange er ruhig geht und nicht rennt, sieht keiner her (`baum`) |
| im Weg | Er drückt sich genau ans Wasser; der Leitwolf knurrt einmal, er geht zur Seite | Er sieht sie trinken (`durst`) |
| gewittert | Der Luftzug trägt seinen Geruch zu ihnen; sie trinken nicht, solange er da ist | Der Köhler: Ein Wolf sieht mit der Nase (`wind`) |
| gezappelt | Er zappelt, der Leitwolf knurrt einmal, er geht langsam rückwärts hinaus; keiner kommt ihm nach | Solange er still stand, war nichts geschehen (`baum`) |

### Tag 7: Frischer Schnee

- **Nach einer Umkehr:** Der zweite Versuch, gleich gebaut wie Tag 6, mit allem, was Kunibert seit gestern Abend weiß und hat. Über Nacht hat der Wind im Berg alles wieder zufrieren lassen, und frischer Schnee deckt die Spuren zu. Am Morgen stehen Leute vor der Tür und bringen, was noch fehlt: die Zeit der Wölfe und den Wind (Hirtenjunge und Köhler), wenn Kunibert keinen Weg hinein hat; Nägel unter die Stiefel (Schmied), wenn er nichts für das Eis hat; den Schnee (der Wirtin fällt ein, wozu ihr Großvater das Stroh trug), wenn er nichts für das Wasser hat; den Wind (Köhler), wenn er weder vom Durst noch vom Wind weiß (seit 23.12.2026 auch, wenn er nur `baum` kennt: Sonst gewann an Frage 4 manchmal nur, wer nicht drückt, und ein Kind, das immer drückt, wäre nie in Staffel 3 gekommen). So ist der Sieg an Tag 7 immer möglich, auch mit Tasten; die Herausforderung sind dann die Tasten. Wer auch hier umkehren muss, spielt Tag 7 noch einmal. **Die Hilfe vom Abend bleibt am Gerät heute nicht:** Es gibt am Morgen nur das Wissen der Tage davor zurück (`wissenVor` in `abenteuer/folge.mjs`, gleich in `kb_abenteuer.c`; Fund der Spielprobe, Punkt N1224-1500-a). Seit PR #391 hat Tag 7 an allen vier Stellen eigene Fragen und Ansagen. Tag 7 nennt keine Frist mehr („reicht noch heute“ ist gestrichen): Wer wiederholt, hört nichts, was nicht stimmt. **Wer an Tag 7 gewinnt, hört die Dachrinne am selben Abend** (ein Absatz auf dem Heimweg, in allen drei Siegknoten), damit jeder Sieger die Auflösung der Dohle bekommt.
- **Nach einem Sieg an Tag 6:** Der Hahn kräht, im Brunnen steht Wasser, die Spur des Rudels führt in den Wald. Die Dohle: Der Witz geht auf. Das ganze Dorf zieht mit Stroh und Schaufeln zum Berg und macht ihn winterfest, damit der Wind nicht mehr durchzieht. Eine Wahl: am Spalt mit dem Kutscher und dem Braunen (der Braune zieht Felsen davor; im Herbst zog er sie weg), bei den Kiefern mit der Wirtin und den Kindern (Stroh und Schnee, wie der Großvater), oder mit dem Köhler den Wölfen nach (sie trinken am Bach). Abwarten: Das Dorf schafft es ohne ihn und erzählt am Abend. Kein Wort wird gemerkt. Ruhiger Abend ohne Fest und ohne Rede; mit `pferd` und `bezahlt` je ein Satz Nähe (seit 23.12.2026, PR #388, ohne `wiedergut`: Der Köhler zählt dort für alle die Wölfe).

## Die Dohle

Wunsch des Betreibers (14.12.2026). Sie ist ein Witz, der durch die Staffel läuft, wie der schiefe Balken in Staffel 1. Regeln: Sie spricht nicht. Der Erzähler nennt sie nie Freund, weder von Kunibert noch vom Hörer. Sie klaut und bringt nur Kleines. Sie nimmt dem Rätsel nichts ab: Sie zeigt keinen Weg, warnt nicht und lenkt keinen Wolf ab. An Tag 5 fliegt sie mit dem Fingerhut zur Dachrinne, nicht zum Riss. Kein Wort im Stand hängt an ihr.

| Tag | Was sie tut |
| --- | --- |
| 1 | Klaut den losen Knopf von Kuniberts Umhang. Zieht dem Hahn ein Korn weg, während er kräht: Er macht beim Krähen die Augen zu (Spur für den Epilog) |
| 2 | Legt einen krummen Hufnagel aufs Fensterbrett und nimmt dafür den Löffel mit; am Abend isst Kunibert die Suppe mit der Gabel. Am Riss setzt sie sich auf seinen Helm |
| 3 | Lässt eine Eichel in seinen Stiefel fallen. Sitzt auf dem Kochtopf des Strohritters; klaut dem Braunen ein Haferkorn; holt einen Fingerhut aus dem Nähkorb |
| 4 | Bringt den Löffel zurück, in die Grütze, und nimmt die Eichel wieder mit. In der Halle fällt eine Nussschale auf den Helm; bei den Kiefern rutscht sie als Erste über die Eisbahn |
| 5 | Die Wahl am Morgen: der Fingerhut der Wirtin |
| 6 | Klaut nichts. Sie legt eine graue Feder aufs Brett. Mehr nicht; am Berg kommt sie an diesem Tag nicht vor |
| 7 | Nach dem Sieg an Tag 6, am Morgen: Die Dachrinne taut am Schornstein und läuft über; heraus kommen Knopf, Fingerhut, Eichel und Hufnagel. Sie legt Kunibert den Knopf aufs Fensterbrett und zieht dafür dem Hahn eine Schwanzfeder aus. Nach einer Umkehr: der Löffel in der Grütze; **nach dem Sieg an Tag 7, am Abend:** dieselbe Dachrinne, sie legt ihm den Knopf vor die Stiefel und nimmt die graue Feder wieder mit |

Die Werkstatt darf die Dinge tauschen, solange es klein und lustig bleibt und die Regeln oben gelten. Neuer Klang: `dohle`.

## Abwarten: die vierte Wahl

Es gelten die Regeln aus Staffel 1 ([`Abenteuer-Staffel-1-Geruest.md`](Abenteuer-Staffel-1-Geruest.md), Abschnitt „Abwarten: die vierte Wahl“): eigener Weg an jeder Wahl, meist ein kleiner Preis, kein Tadel, kein Lob. Klug ist Abwarten an drei festen Stellen (`"gut": true`), jede mit ihrem Hinweis vorher in der Geschichte:

| Stelle | Hinweis vorher | Bringt |
| --- | --- | --- |
| Tag 2 am Spalt | Die Wirtin am Morgen: „Der will bloß gucken, wer da kommt.“ | `baum` |
| Tag 3 beim Kutscher | Der Kutscher: „Der Braune mag keine Eile. Wer ihm Zeit lässt, hat einen Freund.“ | `pferd` |
| Tag 6 und 7, Frage 4 | Der Satz der alten Frau; an der Stelle selbst als Sinnesreiz, wenn Kunibert ihn kennt | Sieg, mit `baum` |

Zweimal steht Kunibert vor einem Wolf (Tag 2 und der große Tag). Das ist gewollt: Tag 2 ist die Probe im Kleinen. Die Werkstatt erzählt beide Stellen verschieden (ein junger Wolf am hellen Tag; das ganze Rudel im Laternenlicht).

## Was das Skript zeigt

Stand 14.12.2026, gerechnet in dieser Sitzung: alle sieben Tage als Gerüst, acht Anfänge (jede Auswahl aus `pferd`, `wiedergut`, `bezahlt`). Daneben die Zahlen von Staffel 1 vom selben Tag (alle Tage als Folge).

| Frage | Staffel 2 | Staffel 1 |
| --- | --- | --- |
| Wege durch die Staffel mit Tasten | 426 535 818 (mehr als vor dem Lektorat, weil jetzt jeder Weg an Tag 3 den Takt hat) | 152 371 692 |
| davon mit Sieg (Tag 6 oder 7) | 143 113 317 (33,6 %) | 72 222 285 (47,4 %) |
| Wege mit dem Abwarten als vierter Wahl | 8 621 070 336, davon mit Sieg 25,5 % | 5 040 103 192, davon mit Sieg 31,9 % |
| verschiedene Pläne, die gewinnen | 135 (anders gezählt: nach Knoten und Tasten am Tag des Siegs) | 977 |
| Sieg gleich beim ersten Versuch möglich | 63,2 % der Wege mit Tasten; 38,2 % aller Wege (vor dem Lektorat 64,4 % und 39,5 %) | 57,4 %; 42,8 % |
| Nach einer Umkehr an Tag 6: Sieg an Tag 7 möglich | immer (100 %) | immer |
| Wer muss einen früheren Tag wiederholen? | niemand | niemand |
| Sackgassen nach Tag 1 bis 6 | keine | keine |
| Sieg durch Raten an Tag 6, wenn dort möglich | im Mittel 4,9 % (je nach Stand bis 29,6 %) | 9,8 % |
| Sieg durch Raten an allen Tagen, über beide Versuche | 12,0 % (bis 23.12.2026: 11,7 %, vor dem Rat des Köhlers für alle, die nur `baum` kennen) | 17,8 % |
| Immer dieselbe Taste an Tag 6 | Schwert 2,1 %, Schild 9,0 %, Laterne 4,3 % | 16,4 %, 6,9 %, 15,4 % |
| Sieg, wenn nie jemand drückt | nein (Abwarten und Gute Nacht) | nein |
| Abwarten vor Tag 6 bringt etwas, das dort keine Taste bringt | nur an den zwei klugen Stellen (Tag 2 Spalt, Tag 3 Kutscher) | nur an den zwei klugen Stellen |
| Abwarten an Tag 6 und 7: danach noch ein Sieg möglich | bei Frage 4 (klug) und bei Frage 1 (er verliert Zeit) | bei Frage 3 und Frage 1 |
| Wahlen je Weg, höchstens | Tag 1, 2, 4, 5: 2; Tag 3: 3 (mit dem Takt); Tag 6 und 7: 4 | Tag 6 und 7: 5 |
| Wörter ohne Wirkung | keine. Alle wirken an einer Weiche | keine |
| Zwei Tasten mit demselben Ziel | keine | keine |

Was die Zahlen sagen (Einschätzung): Der erste Versuch ist etwas öfter gewinnbar als in Staffel 1, aber Raten und „immer dieselbe Taste“ helfen deutlich weniger. Es zählt also mehr, ob das Kind zugehört hat. **Stellschrauben, wenn es zu leicht oder zu schwer wirkt:** die Hilfe an Tag 5 (was das Dorf bringt) und am Morgen von Tag 7; die Regel „wer schon spät ist, schafft den Rand nicht mehr“ bei Frage 2.

Was die Zahlen nicht sagen: ob es Kindern Spaß macht, ob sie die Hinweise finden und ob die Schwierigkeit stimmt. Gezählt sind Wege, nicht Kinder.

**Wo eine Taste in manchen Ständen nichts Neues bringt** (kein Fehler, beim Schreiben im Blick behalten): Tag 5 bei der Arbeit, wenn nichts mehr fehlt; Tag 4 an jedem Ort, wenn Kunibert das Wort schon kennt. Die Folge erzählt dann trotzdem etwas Schönes und verspricht nichts, was nicht kommt. „Tag 5, morgen“ (die Dohle) nennt das Skript unter „Scheinwahl im Stand“; das ist gewollt, sie bringt Erlebnis, kein Wissen. „Tag 3, wohin“ stand dort bis 22.12.2026 zu Unrecht (Abschnitt „Offen“). Seitdem steht dort „Tag 3, m_abwarten“, eine kleine Wahl, die mit Absicht nichts merkt.

## Neue Wörter (stehen in `abenteuer/staffel-2.json`)

| Wort | Tag | Satz für „Was Kunibert weiß“ (Vorschlag) |
| --- | --- | --- |
| `eiskunde` | 1 | Schwarzes, klares Eis trägt. Weißes Eis mit Luft darin bricht. |
| `stange` | 1 | Kunibert hat eine lange Stange. Wer sie quer trägt, bleibt oben, wenn das Eis bricht. |
| `schneewarm` | 1 | Schnee hält den Wind ab. Darunter friert es nicht weiter. |
| `tiefwarm` | 1 | Wasser, das von tief unten kommt, ist wärmer als die Winterluft. Wo es dampft, ist kein Eis. |
| `jagdzeit` | 1 | Wenn die Sonne hinter den Berg rutscht, laufen die Wölfe zum Jagen in den Wald. Heim kommen sie, wenn der Mond über dem Wald steht. |
| `durst` | 1 | Die Wölfe wohnen im Berg, weil es dort noch Wasser gibt. Sie haben Durst wie das Dorf. |
| `baum` | 1 | Die alte Frau sagt: Wer rennt, ist Beute. Wer steht, ist ein Baum. |
| `wind` | 2 | Ein Wolf sieht mit der Nase. Wem der Wind ins Gesicht bläst, den riecht er nicht. |
| `gewittert` | 2 | Die Wölfe kennen Kuniberts Geruch. |
| `riss` | 2 | Über dem Berg ist der Riss bei den Dohlen. Von dort geht es tief hinunter, auf den Vorsprung vor der leeren Höhle. |
| `weg` | 2 | Kunibert kennt den Weg im Berg auch im Dunkeln. |
| `schlag` | 3 | Der Schmied sagt: nicht fest zuschlagen, sondern im rechten Augenblick. |
| `meissel`, `eisnaegel`, `windlicht`, `seil` | 3 | Dinge; auch in `staffel.dabei` („Was Kunibert dabeihat“), zusammen mit der Stange. |
| `schleppe` | 3 | Der Kutscher lockt die Wölfe mit dem Schlitten fort. Das Zeichen: Kunibert tritt hinter dem Felsen hervor und hebt den Arm. |
| `eisfeuer` | 4 | Feuer und Eis: Es knallt, und das Wasser läuft falsch. Auftauen geht nur ohne Flamme. |
| `spaet`, `o_warm`, `o_schnee`, `o_meissel` | 6 | Nur für den Tag. An Tag 7 heißen sie `spaet2` und so weiter, damit nichts von Tag 6 übrig bleibt. |
| `sieg` | 6, 7 | Der Bach fließt wieder. Die Wölfe sind in den Wald zurückgezogen. |
| `pferd`, `wiedergut`, `bezahlt` | 1 bis 3 | Aus Staffel 1 mitgebracht oder hier gewonnen (Tag 3 Kutscher, Tag 2 Köhler, Tag 1 alte Frau). Gehen in Staffel 3 mit (`mitnehmen`). |

**Klänge** (in `staffel-2.json`; Regeln in [`Abenteuer-Messlatte.md`](Abenteuer-Messlatte.md)): neu `dohle`, `wolfsheulen` (weit weg, schwillt langsam an), `pfoten`, `eis`, `tropfen`, `schellen`, `schwung` (der Sandsack, im Takt vor dem Fenster), `amboss` (im Takt das Fenster: zwölf Schläge lang). Geblieben sind `hammer` (drei Schläge), `morgenlied`, `abendlied`, `aufbruch`, `berg_kalt` (nach dem Sieg; der Name bleibt, weil die Prüfung Musik an diesen vier Namen erkennt), `denkpause`, `hahn`, `wind`, `bach`, `pferd`, `topf`, `knistern`. Das Brüllen gibt es nicht: Der Drache ist fort. Kein Klang erschreckt; die Wölfe heulen nie nah.

## Spuren für den großen Bogen

| Tag | Spur | Wofür |
| --- | --- | --- |
| 1 | Die Wirtin sagt zwei Sätze über das, was im Tal geschehen ist | Bogen: Tag 1 jeder späteren Staffel |
| 1 | Der Hahn macht beim Krähen die Augen zu | Epilog, Tag 2 |
| 1 | Bei der alten Frau liegt der kalte Stein auf dem Regal, wo der Rußfleck war; er knistert leise, nur in einer Lage. Sie sagt über die Linien nur halb, was sie weiß | Staffel 3 und 4 |
| 3 | Der Großvater der Wirtin trug Stroh zu den Kiefern; früher lief der Bach unter dem Eis weiter | Auflösung in dieser Staffel (Sieg, Tag 7) |
| 4 | Der Brunnen ist leer; das Fass reicht noch drei Tage | Frist des Bogens |
| 6, 7 | Rote Linien in der Felswand tief im Berg, wie Adern in einem Blatt, wie im kalten Stein. Die alte Frau nickt nur | Staffel 3 und 4 |
| 6, 7 | Die Wölfe ziehen in den Wald zurück | Ende laut Bogen |
| 7 | Das ganze Dorf macht den Berg winterfest | Faden „Das Dorf“ |
| 1 bis 7 | In der Schmiede brennt die Esse, beim Köhler der Meiler, bei der Wirtin der Herd: Die drei Feuer sind da, beiläufig | Staffel 3 (dort verschwindet Glut) |

Jede Spur steht einmal da, beiläufig, nie als Frage und nie als Andeutung auf mehr. Der Drache kommt in dieser Staffel nicht vor, auch nicht als Schatten oder Brüllen.

## Regeln für die Folgen-Werkstatt

Es gelten die Regeln 1 bis 9 aus dem Gerüst von Staffel 1, mit diesen Zahlen und Namen:

1. Eine Folge folgt ihrem Gerüst: dieselben Wahlen, dieselben Wörter, dieselben Weichen. Den Text schreibt die Werkstatt frei; Knotennamen dürfen sich ändern.
2. Wer abweichen will, ändert zuerst das Gerüst (eigener PR) und zeigt mit `node abenteuer/geruest.mjs --staffel 2`, dass die Zahlen halten.
3. `abenteuer/geruest.test.mjs` muss grün bleiben, mit denselben Grenzen wie bei Staffel 1.
4. Jeder Hinweis, den der große Tag braucht, wird hörbar erzählt, nicht nur gemerkt: das Heulen in der Dämmerung, schwarzes und weißes Eis, der Dampf der Quelle, Schnee als Decke, der Wolf mit der nassen Schnauze, der Wind im Gesicht, der Satz vom Baum.
5. Was eine Wahl gefährlich macht, steht vorher in der Geschichte: Die Laterne dicht am Eis lässt es knacken (vor Frage 3); der See ist nur knietief (vor Frage 2); die Wölfe kommen zum Wasser (im Gang).
6. Tag 6 und 7 nennen nie, was fehlt. Die Umkehr zeigt es, und am Abend kommt Hilfe.
7. An Tag 6 und 7 hat jede Frage drei Tasten mit gleichem Wortlaut, egal was Kunibert dabeihat.
8. **Im Takt drücken:** nur der Übungskampf an Tag 3, am Morgen im Hof der Schmiede, vor der Wahl des Orts, damit ihn jeder hört. Das Fenster ist so lang wie der Hammer klingt (zwölf Schläge). Der Erzähler sagt vorher deutlich, dass jetzt der Augenblick zählt, und der Schmied sagt, worauf zu hören ist. Wer zu früh ist, hört das Fenster nicht mehr; darum steht die Regel vorher im Text.
9. **Abwarten:** wie in Staffel 1; klug nur an den drei Stellen oben.
10. **Die Wölfe werden nie verletzt, bedroht oder vertrieben.** Kunibert überlistet sie, lenkt sie ab oder weicht aus. Kein Wolf beißt, keiner springt jemanden an. Knurren ist das Äußerste: ein Wolf, einmal, leise. Kein Wolf läuft Kunibert nach, kein Rudel steht um ihn herum, und kein Satz droht mit mehr („noch nicht“). Kunibert rennt nie vor ihnen weg; er geht langsam, und sie lassen ihn. **Jede Umkehr bekommt Heimweg und Suppe vor dem Dachzimmer,** auch an den gewöhnlichen Tagen, wenn Wölfe vorkamen. Schwert heißt mutig vorangehen, nie zuschlagen; das Schwert wird am Berg nicht gezogen. Der Erzähler nennt die Wölfe nie böse.
11. **Die Dohle:** Regeln im Abschnitt „Die Dohle“.
12. **Kein Schreck am Ende, auch nicht durch die Frist.** Die Wirtin nennt das Fass ruhig. An Tag 7 nennt niemand das Fass: Nach einer Umkehr gibt es Suppe wie jeden Abend; niemand verdurstet, das Dorf schmilzt Schnee.
13. **Der Erzähler sagt nie „du“ zum Hörer,** außer in der einen Ansage zum Takt („Drück eine Taste, wenn es so weit ist“). Sagt eine Figur „du“ zu Kunibert, steht vorher, wer spricht.
14. **Schild ist eine Tat mit Ziel,** nie „bleiben, bis …“: auf der Lauer liegen und den Augenblick abpassen, lauschen, schützen. So klingt der Schild nie wie Abwarten.
15. **Der Wind hat eine Richtung** (Abschnitt „Das Rätsel“, die Welt): beim Spalt hinein, bei den Kiefern hinaus. Wer im Berg vom Spalt kommt, hat ihn im Rücken.
16. Niemand wird mit seinem Geschlecht angesprochen. Im Hof der Schmiede üben „die Großen“, zusehen dürfen alle Kinder.

## Lektorat

14.12.2026: Ein unabhängiger Leser, der die Absichten nicht kannte, hat das Gerüst gelesen. Danach hat Claude Fable es überarbeitet und neu gerechnet (`node abenteuer/geruest.mjs --staffel 2`, in dieser Sitzung). Die Überarbeitung selbst hat niemand ein zweites Mal gegengelesen.

| Nr. | Befund | Was geändert ist |
| --- | --- | --- |
| 1 | Den Übungskampf hörte nur, wer an Tag 3 am Morgen Schwert drückte | Der Kampf steht jetzt am Morgen im Hof der Schmiede, vor der Wahl des Orts (Knoten `hof`, danach `wohin`). Jeder Weg hat ihn. `schlag` ist dadurch häufiger; neu gerechnet |
| 2 | Die Dachrinne hörte nur, wer an Tag 6 gewinnt | Die drei Siegknoten von Tag 7 haben einen Absatz Dachrinne auf dem Heimweg |
| 3 | Tag 6 und 7: Wölfe laufen nach, stehen um ihn, „Noch nicht“ | Kein Nachlaufen (`u_gezappelt`: er zappelt, der Leitwolf knurrt einmal, er geht langsam rückwärts), kein Umstellen (`u_kein_platz`), „Noch nicht“ gestrichen. Auch Tag 2 `sp_vor`: Das Rudel folgt ihm nicht mehr. Jede Umkehr hat einen eigenen Absatz: Heimweg, Suppe, dann Dachzimmer (Regel 10) |
| 4 | Der Baum-Hinweis kam zweimal ohne Wort im Stand (Tag 1 Abwarten bei der alten Frau, Tag 2 am Morgen) | Tag 1: ein reiner Witz über den Topf. Tag 2: Die Wirtin spricht nur von dem einen neugierigen jungen Wolf. Den Satz vom Baum hört nur, wer `baum` merkt. Dazu Regel 13 („du“) |
| 5 | `eisfeuer` sperrte die Hilfe und half nur auf der Taste „Das Eis auftauen“ | `eisfeuer` ist aus den Weichen von Tag 5 (`w_eis`) und Tag 7 (`hilfe_was_frage`) heraus. Frage 3 hat je Wort einen Sinnesreiz; mit `eisfeuer`: Wärme ja, Flamme nein |
| 6 | Die Richtung des Windes widersprach sich | Eine Richtung: beim Spalt hinein, bei den Kiefern hinaus. Frage 3, Tag 4 Kiefern, `c1_suchen` und die Welt sind angepasst. Das Loch vom Herbst lässt nur noch den Wind durch |
| 7 | Vom Riss sah man den Eissee | Vom Riss sieht man nur Vorsprung und Höhle. `eiskunde` kommt aus der Pfütze am Rand und dem, was heraufklingt, `tiefwarm` aus dem Dampf, der heraufsteigt |
| 8 | Tag 3 bittet um Dinge für etwas, das erst Tag 4 zeigt | Die kleinere Lösung: Der Kutscher berichtet am Morgen von Tag 3 vom Eiswulst, vom blanken Hang und vom Wind. **Verworfen: der Tausch von Tag 3 und Tag 4.** Grund: Tag 4 trägt die Frist am Abend und die Weiche mit `gewittert` aus Tag 2, die Dohle läuft über beide Tage, und der Tausch wäre nicht klar besser |
| 9 | Das Zeichen für die Schleppe kannte das Kind nicht; Schild klang dreimal wie Abwarten; Tag 5 klang nach Menü | Der Kutscher sagt das Zeichen wörtlich (Tag 3, Tag 5, am Morgen von Tag 6). Schild ist an Tag 2, Tag 4 und Frage 1 eine Tat mit Ziel (Regel 14). Die drei Ansagen von Tag 5 erzählen |
| 10 | Eis vom Teich, und trotzdem geht das Wasser aus; Frist an Tag 7; „noch etwas schuldig“ | Der Teich ist klein und am Abend von Tag 4 ausgesägt, das Holz knapp; erst dann das Fass. Tag 7 nennt keine Frist. Ohne `bezahlt` nickt die alte Frau nur; von Schuld ist keine Rede |
| klein | Die Dohle „fliegt zum Berg voraus“ | Nur die Feder bleibt |

Zahlen vorher und nachher: erster Versuch gewinnbar 64,4 % → 63,2 % (mit Tasten), 39,5 % → 38,2 % (alle Wege); Raten am ersten Versuch 4,9 % → 4,9 %; Raten über alle Tage 11,3 % → 11,7 %; immer dieselbe Taste höchstens 10,2 % → 9,0 %; Pläne 135 → 135; Sackgassen 0 → 0; Tag 7 nach Umkehr 100 % → 100 %.

## Offen

- **Tag 3 liegt vor Tag 4** (Lektorat, Befund 8): Gelöst mit dem Bericht des Kutschers am Morgen von Tag 3, nicht mit einem Tausch der Tage. Ob das trägt, zeigt die Hörprobe von Tag 3.
- **Der erste Versuch ist mit 63 % öfter gewinnbar als in Staffel 1 (57 %).** Stellschrauben stehen unter „Was das Skript zeigt“; gedreht ist daran nach dem Lektorat nichts.
- **Die Welt im Berg ist neu** (Halle aus Eis, Quelle, Durchlass, der Wind als Ursache, der Großvater mit dem Stroh). Das legt fest, was der Kanon offen ließ. Der Betreiber entscheidet; bis dahin vorläufig.
- **Die Frist:** Der Bogen sagt „Wasser für noch drei Tage“. Hier beginnt sie am Abend von Tag 4, damit sie auf Tag 5, 6 und 7 fällt; davor reicht der Brunnen „eine Woche, wenn alle sparen“. Tag 7 nennt keine Frist mehr; wer ihn wiederholt, hört nichts Falsches.
- **Feuer hat keinen Weg zum Sieg.** Bei Frage 3 hilft das Schwert nur mit dem warmen Wasser der Quelle. Das ist der Rückschlag des Bogens. Ob ein Kind die Ansage „Das Eis auftauen“ als Falle empfindet, zeigt die Hörprobe; der Hinweis (die Laterne lässt das Eis knacken) steht direkt davor.
- **Zwei Stellen mit Wolf und Abwarten** (Tag 2, großer Tag): Ob das eine schöne Wiederkehr ist oder eine Wiederholung, muss ein Leser sagen.
- **Was aus Staffel 1 mitkommt, wirkt an einem Tag** (Tag 5, dazu Sätze an Tag 1, 2, 3, 6 und 7). Wer alle drei mitbringt, hat an Tag 6 schon drei Teile. Stellschraube: nur ein Teil je Helfer, oder erst am Morgen von Tag 6.
- **Behoben am 22.12.2026** (`scheinwahlen` in `abenteuer/geruest.mjs`; der Stand davor zum Nachlesen): **Das Skript nennt „Tag 3, wohin“ zu Unrecht als Scheinwahl.** Vor dieser Wahl steht der Takt, und `zaehleScheinwahlen` in `abenteuer/geruest.mjs` zählt den Ausgang des Takts wie die Taste der Wahl. Das ändert keine Zahl, die ein Test prüft. Die Änderung am Code war damals nur beschrieben.
- **Musik nach dem Sieg heißt weiter `berg_kalt`.** Ein eigener Name bräuchte eine Änderung an `MUSIK` in `abenteuer/folge.mjs`.
- **`vorlesen.mjs` liest keine Gerüste.** Für das Gegenlesen von Station 4 wäre das bequem; nötig ist es nicht.
- **Sechsjährige und Wölfe:** Der Bogen fragt, ob Wölfe für einen Sechsjährigen allein gut hörbar sind. Das Gerüst hält sie leise (Regel 10); geprüft ist es nicht.

## Nicht geprüft

- Ob Kinder die Hinweise finden und ob die Schwierigkeit stimmt. Gegengelesen hat ein Claude-Leser (Abschnitt „Lektorat“), kein Mensch und kein Kind. Die Überarbeitung danach hat niemand ein zweites Mal gegengelesen.
- Ob die Gerüste als erzählte Folgen gut klingen. Sie sind kurze Sätze, kein Text.
- Ob das Eis, der Wind und die Quelle so stimmen, wie ein Erwachsener mit Ahnung vom Winter sie kennt. Es ist Märchen-Physik, gebaut für ein Kind, das zuhört.
- Ob der Übungskampf am Gerät Spaß macht: Der Takt ist an keinem Gerät gelaufen.
- Die Zahlen sind gegen Wege gerechnet, nicht gegen Kinder. Bis zur Rechtsprüfung testen nur Erwachsene.

## Nächste Schritte

- **Claude (Wochen-Autopilot):** Tag 1 als Entwurf (Station 1), nach diesem überarbeiteten Gerüst.
- **Betreiber, im Chat:** sagen, ob die Welt im Berg, die Wölfe und die Dohle so nach Kunibert sind; sonst ändert Claude das Gerüst vor der nächsten Folge.
