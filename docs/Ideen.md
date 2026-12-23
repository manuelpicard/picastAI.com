# Ideen für mehr Freude

**Stand:** 22.12.2026 (erste Fassung 29.11.2026, 14:48). Rückmeldung des Betreibers zu dieser Liste (29.11.2026, 14:44): „Die Ideen sind ganz ok.“ Das heißt: Die Latte liegt höher. **Wort des Betreibers (29.11.2026, 14:25):** „Generell so Ideen von mir wie das mit dem Knopf zweimal drücken oder andere Ideen: Ich will, dass du so gute Ideen selbst hast und vorschlägst beziehungsweise direkt umsetzt. Alles, was das Produkt so Freude gebend wie möglich macht.“

So wird hier gearbeitet (Auslegung von Claude, vorläufig): Claude bringt eigene Ideen ein, ohne gefragt zu werden. Was klein ist und sich zurücknehmen lässt, wird gleich umgesetzt und hier eingetragen. Was größer ist, das Format der Folgen ändert oder Geld kostet, steht hier als Vorschlag und in der Arbeitsliste. Jede Idee wird am [Versprechen](Kunibert-Versprechen.md) gemessen: kein Mikrofon, kein Kaufdruck, keine Belohnung fürs Einschalten, das Gerät spielt nie den Freund, kein Schreck am Ende. Freude heißt hier: staunen, mitfiebern, selbst draufkommen, zusammen lachen, ruhig einschlafen.

| Idee | Von | Stand |
| --- | --- | --- |
| Zweimal drücken: Der erste Druck sagt an, der zweite entscheidet | Betreiber, 29.11.2026, 12:44 | umgesetzt (PR #164) |
| Klänge für mehr Tiefe und eigene Stimmen je Figur | Betreiber, 29.11.2026, 14:24 | Grundlage umgesetzt: jede Rede hat ihre Figur, elf Klänge sitzen an ihren Stellen ([`abenteuer/README.md`](../abenteuer/README.md)). Seit 06.12.2026 hat jede Figur eine eigene KI-Stimme, der Erzähler ist seit 07.12.2026 „Jones“ ([`Stimme.md`](Stimme.md)); davor galt „eine Stimme, die sich verstellt“ (29.11.2026, 14:44). Musik und die meisten Geräusche kommen von ElevenLabs (`abenteuer/klang-ki.json`) |
| Jede Figur hat ihren Klang: Hufe für den Kutscher, der blubbernde Topf für die alte Frau, der Hammer für den Schmied, das Knistern für den Köhler. Wie in „Peter und der Wolf“ weiß der Hörer schon am Klang, wer kommt | Claude, 29.11.2026 | umgesetzt in Tag 1 und 2 |
| Abendlied: Jeder Tag hört mit denselben leisen Tönen auf. Das Gerät muss nie sagen, dass Schluss ist | Claude, 29.11.2026 | umgesetzt als Klang `abendlied`; die Töne selbst sind ein Platzhalter |
| Der schiefe Balken: An manchen Morgen stößt sich Kunibert den Kopf, an manchen denkt er daran | Claude, 29.11.2026 | umgesetzt in Tag 1 und 2 |
| Denkpause: An einer Rätselstelle wartet der Erzähler drei Atemzüge, bevor er auflöst („Woran kratzt sich ein Drache, der fliegen kann?“). Wer mag, rät laut; mehrere Kinder reden miteinander. Ohne Mikrofon, ohne Taste | Claude, 29.11.2026 | Wort des Betreibers (14.12.2026, 12:52). Klang `denkpause` gebaut 14.12.2026 (`abenteuer/denkpause.mjs`: drei leise Töne vor der Auflösung, kein neues Format); steht an Tag 5 und 7 (PR #310) |
| Mitzählen: Wo Kunibert das Brüllen zählt, brüllt der Drache wirklich, und der Hörer kann selbst mitzählen, bevor Kunibert die Zahl nennt | Claude, 29.11.2026 | Vorschlag; braucht echte Geräusche und eine Entscheidung zur Länge (zwölf und dreißig sind zusammen über eine halbe Minute) |
| Im Takt drücken: An wenigen Stellen zählt nicht nur, welche Taste, sondern wann (zum Beispiel während der Drache brüllt). Hinhören wird zur Fähigkeit | Claude, 30.11.2026 | gebaut 30.11.2026 (`takt` im Format, Logik am Rechner und in der Firmware, Karte Format 3; im Gerüst Tag 6 und 7, Frage 4); am Gerät mit Teil 4 |
| Noch einmal: Kurz auf die Erzähltaste an einer Frage, und der letzte Absatz kommt noch einmal. Kein Hinweis geht verloren, weil ein Kind kurz weggehört hat | Claude, 30.11.2026 | gebaut 30.11.2026 (Logik am Rechner und in der Firmware, `spielen.mjs`: Eingabe n); am Gerät mit Teil 4 der Firmware (kurzer Druck auf die Erzähltaste) |
| Was Kunibert dabeihat: Lang auf die Erzähltaste, und der Erzähler sagt, was Kunibert bei sich trägt, nicht was er weiß (eine Liste seines Wissens wäre ein Knopf für Lösungen) | Claude, 30.11.2026 | gebaut 30.11.2026 (`staffel.dabei`, Logik am Rechner und in der Firmware, Karte Format 2, `spielen.mjs`: Eingabe d); am Gerät mit Teil 4 (langer Druck) |
| Beziehungen wandern mit: Zwei bis drei Wörter je Staffel (Kutscher vertraut, Köhler versöhnt, alte Frau bezahlt) nimmt das Gerät in die nächste Staffel mit. Wem das Kind half, der hilft in Staffel 4 | Claude, 30.11.2026 | Teil 1 gebaut 30.11.2026 (`staffel.mitnehmen`: pferd, wiedergut, bezahlt; geprüft in `geruest.test.mjs`); Teil 2 (Stand über Staffeln) mit Staffel 2 |
| Ein Blatt für danach: je Staffel eine Frage zum Gespräch für Eltern und Geschwister, ohne Lösung | Claude, 30.11.2026 | gebaut 30.11.2026 für Staffel 1 ([`Blatt-fuer-danach-Staffel-1.md`](Blatt-fuer-danach-Staffel-1.md)), Entwurf |
| Tasten zum Fühlen: Wahltasten mit Kappen als Schwert, Schild und Laterne aus dem 3D-Drucker | Claude, 30.11.2026 | gebaut 30.11.2026 als Fühlringe ([`hardware/fuehlringe/`](../hardware/fuehlringe/README.md)); nicht gedruckt, Kragen der Taste nachmessen |
| Laternenlicht: Die Laterne der Figur leuchtet wirklich, warm und schwach, solange erzählt wird, und geht nach dem Abendlied langsam aus. Bei einer Wahl leuchten die drei Tasten | Claude, 29.11.2026 | Vorschlag für die Stückliste (eine Leuchtdiode; N1129-1150-d) |
| Kuniberts Karte zum Weitermalen: Das Poster hat leere Stellen. Nach jedem Tag kann das Kind eintragen, was Kunibert gefunden hat (die zwei Kiefern, das Kreidekreuz) | Claude, 29.11.2026 | gebaut 22.12.2026 als Druckvorlage ([`abenteuer/druck/`](../abenteuer/druck/README.md): Karte A3 und A4, Rollenkarten, Merkzettel; N1129-1150-g). Die Orte, die das Kind erst findet, stehen nicht darauf. Auf Papier noch nicht gedruckt |
| Pause: Erzähltaste kurz, während erzählt wird; noch einmal geht weiter, das Stück beginnt von vorn | Betreiber (Frage, 07.12.2026, 15:17); „Start und Pause“ schon in `Produkt-Richtung-C.md` | gebaut 07.12.2026 (PR #263); am Gerät offen |
| Gute Nacht beim Start: Laterne gedrückt halten und Erzähltaste drücken, dann entscheidet Kunibert überall selbst, ruhig | Claude, 04.12.2026 | **verworfen** (Wort des Betreibers, 07.12.2026, 15:40: „das mit dem gute nacht modus finde ich eigentlich doch nicht mehr so gut. lassen wir das lieber“) |
| Eltern-Griff: Schwert und Schild zusammen 5 s halten, dann ein kleines Menü per Ansage („von vorn beginnen“, „Obergrenze der Lautstärke“), jeweils mit Bestätigung. Niemand braucht dafür den PC | Claude, 07.12.2026 | **verworfen** (Wort des Betreibers, 07.12.2026, 15:48: „eltern griff nein“). Von vorn beginnen geht weiter über `KUNIBERT/STAND/STAND.TXT` am Rechner (Ordner `STAND` seit Karte Format 10, 22.12.2026) |
| Rückblick: Schild beim Start halten, dann sagt der Erzähler in drei Sätzen, was zuletzt geschah. Gut nach ein paar Tagen Pause | Claude, 07.12.2026; vom Betreiber gutgeheißen (07.12.2026, 15:37) | gebaut 07.12.2026 (Karte Format 6): Schild im Bereitschaftszustand 1 s halten; drei Sätze je Tag in `abenteuer/staffel-1.json` (Opus 5.5, Fable gesperrt; Lektorat durch einen zweiten Agenten). Am Gerät offen |
| Alte Tage noch einmal: einen gespielten Tag wieder hören, ohne dass sich der Stand ändert | vorgemerkt 29.11.2026 („alte Folgen jederzeit“); vom Betreiber bestätigt (07.12.2026, 15:37) | gebaut 07.12.2026 (Karte Format 6): Laterne im Bereitschaftszustand wählt den zuletzt gespielten Tag, jeder weitere Druck den davor; Erzähltaste spielt ihn mit dem Wissen von damals, der Stand bleibt; Schwert zurück zum neuen Tag (Entscheidung Claude, vorläufig). Am Gerät offen |
| Siegeslied: Nach dem Sieg singt im Dorf jemand ein kurzes Lied über genau den Weg, den das Kind genommen hat (Köhler oder Schmied, Brüllen oder Dämmerung). Aus Bausteinen je Wort im Stand. Keine Punkte, nur die eigene Geschichte noch einmal | Claude als Kind-Tester, 14.12.2026 | gebaut 14.12.2026 (Wort des Betreibers, 12:52: „Ja mach das alles“; PR #310); nicht vertont |
| Wo der Drache jetzt ist: ein letzter Satz nach dem Sieg, dass der Drache weit weg einen warmen Berg gefunden hat. Antwort auf Befund 8 der Spielprobe („eher traurig als besiegt“) | Claude als Kind-Tester, 14.12.2026 | gebaut 14.12.2026 (Wort des Betreibers, 12:52; PR #310); nicht vertont |
| Mehr drücken an Tag 5 und 7: je eine zweite, frühere Wahl. Bestätigt Befund 4 der Spielprobe aus Sicht eines ungeduldigen Kindes | Claude als Kind-Tester, 14.12.2026 | gebaut 14.12.2026 (Wort des Betreibers, 12:52; PR #310); seitdem gilt „Oft wählen“ für alle Tage (N1214-1631-a) |
| Eine Figur zum Lachen: eine freche Dohle, die Kunibert jeden Tag etwas Kleines klaut oder bringt. Ein Witz, der durch die Staffel läuft, wie der schiefe Balken | Claude als Kind-Tester, 14.12.2026 | Wort des Betreibers (14.12.2026, 12:52); steht im Gerüst von Staffel 2, an jedem Tag ([`Abenteuer-Staffel-2-Geruest.md`](Abenteuer-Staffel-2-Geruest.md)) |
| Übungskampf: Kunibert ficht mit dem Schmied gegen eine Strohpuppe, Schwert im Takt drücken. Ein Kampf, bei dem niemand verletzt wird | Claude als Kind-Tester, 14.12.2026 | Wort des Betreibers (14.12.2026, 12:52); steht im Gerüst von Staffel 2, Tag 3 (Strohritter im Hof der Schmiede) |
| Eigener Stand für Geschwister: zwei oder drei Spielstände auf der Karte, damit der Bruder nicht den Weg des anderen weiterspielt | Claude als Kind-Tester, 14.12.2026 | gebaut 14.12.2026 (Wort des Betreibers, 12:52: drei „Bücher“ rot, grün, gelb, seit 23.12.2026 rot, blau, gelb; Erzähltaste halten und Schild drücken; `STAND.TXT`, `STAND2.TXT`, `STAND3.TXT`, `BUCH.TXT`; Karte Format 7; `spielen.mjs --buch`); am Gerät offen |
| Kopfhörer im Bett: Buchse mit fester Obergrenze der Lautstärke | Claude als Kind-Tester, 14.12.2026 | gebaut 14.12.2026 (Wort des Betreibers, 12:52): Firmware begrenzt die Lautstärke, solange ein Kopfhörer steckt (`KB_S1_KOPFHOERER_MAX`, Vorgabe Stufe 4; `KB_S1_PIN_KOPFHOERER`). Wirkt nur mit einer Buchse mit Schaltkontakt; die Buchse der SPK Base meldet das nach der Doku nicht. Kopfhörer am Prototyp erst nach einer Messung benutzen. Grenzwert, Buchse und Verstärker fürs Seriengerät: offen ([`recherche/stueckliste-stufe-1.md`](recherche/stueckliste-stufe-1.md), Nachtrag 14.12.2026) |
| Kleines Menü: Erzähltaste lang in Bereitschaft (weiter, anderes Buch, gestern noch einmal) | Claude (Koordinator), 14.12.2026; Wort des Betreibers „Top“, 13:18 | gebaut 14.12.2026; am Gerät offen |
| Ende der Staffel hörbar: Nach dem letzten Tag geschieht auf die Erzähltaste nichts Hörbares (die Karte wird nur neu gelesen). Ein Kind hält das Gerät dann für kaputt. Besser ein kurzer fester Satz, zum Beispiel „Diese Geschichte ist zu Ende. Mit der Laterne hörst du alte Tage.“ | Claude am Prüfstand von Prototyp 2, 17.12.2026 | gebaut 17.12.2026 (Auftrag des Betreibers „Verbessere es basierend von deinem test“): „In diesem Buch ist kein neuer Tag da.“, nach der Erzähltaste danach der Hinweis auf das Menü (Text Claude Fable, vorläufig; Karte Format 9, beide Firmwares, `spielen.mjs`). Vertonen offen; am Gerät offen |
| Schlafen, wenn niemand spielt: Bereit oder in der Pause bleibt das Gerät heute ohne Ende an (Prüfstand: 8 Stunden). Mit Akku nach rund 15 Minuten ohne Druck schlafen (Licht und Verstärker aus); die Erzähltaste weckt | Claude am Prüfstand von Prototyp 2, 17.12.2026 | Teil gebaut 17.12.2026: Nach 5 Minuten ohne neuen Druck und ohne Ton sind alle Lichter aus, jeder neue Druck macht sie wieder an (`KB_DUNKEL_S`, `KB_S1_DUNKEL_S`, vorläufig). Richtig schlafen (Strom sparen) hängt am Akku (offen) |
| Tastenklänge: Jede Wahltaste klingt nach ihrem Ding. Der erste Druck fasst es an (Schwert „Sching“, Schild „Tock“, Laterne „Kling“), der zweite benutzt es (die Klinge fährt heraus, der Schild sitzt fest, die Flamme springt an). So weiß das Kind sofort, dass der Druck ankam und welche Taste es war, auch im Dunkeln | „jede Taste mit eigenem Klang“, vom Betreiber gutgeheißen 29.11.2026; Claude, 22.12.2026 | gebaut 22.12.2026 am Rechner, auf der Probe-Seite, auf der Karte und in der Firmware (`abenteuer/tastenklang.mjs`, `kb_bedienung.c`); niemand hat sie gehört, am Gerät offen |
| Rollenkarten: Spielen mehrere Kinder, bekommt jedes eine Rolle, und die Wahl geht reihum. Wer dran ist, darf trotzdem jede Taste drücken. Das Gerät ruft niemanden auf, es weiß nicht, wie viele zuhören | Richtung C (29.11.2026); Claude, 22.12.2026 | gebaut 22.12.2026 als Blatt zum Ausschneiden (`abenteuer/druck/rollenkarten.svg`) |
| Merkzettel: Ein Blatt mit einem leeren Zettel je Tag. „Was hat Kunibert heute herausgefunden?“ Das Knobeln geht am Tisch weiter, wenn das Gerät aus ist | Claude, 22.12.2026 | gebaut 22.12.2026 (`abenteuer/druck/merkzettel.svg`) |
| Kerzenlicht beim Erzählen: Bis heute waren alle Lichter dunkel, solange erzählt wurde. Jetzt glimmt die Erzähltaste ganz schwach wie eine Kerze, und nach dem Abendlied brennt sie in 2 Minuten herunter, statt mit dem Atmen zum nächsten Tag zu rufen. Nicht die Laterne, wie zuerst gedacht: Sie wirkt beim Erzählen nicht, und was leuchtet, soll auch wirken. Die Erzähltaste wirkt (Pause) | Claude, 22.12.2026 | gebaut 22.12.2026 in der Firmware (`kb_bedienung.c`), am Rechner getestet, am Gerät offen |
| Laut und leise als Ton: Der Pieps bei der Lautstärke ist jetzt ein gezupfter Ton. Jede Stufe hat ihren eigenen, lauter klingt höher, leiser tiefer; ganz oben und ganz unten bleibt er gleich | Claude, 22.12.2026 | gebaut 22.12.2026 in der Firmware (`kb_bed_pieps`), am Rechner getestet, am Gerät offen |

## Stimmen: entschieden (Betreiber, 29.11.2026, 14:44; überholt seit 06.12.2026)

**Heute gilt:** KI-Stimmen von ElevenLabs, für jede Figur eine eigene, Erzähler „Jones“ ([`Stimme.md`](Stimme.md)). Was hier folgt, ist der Stand davor.

Eine Stimme, die sich verstellt. Für den Ton am Rechner heißt das: dieselbe künstliche Stimme, je Figur höher oder tiefer und etwas schneller oder langsamer (`abenteuer/stimmen.json`). Für einen menschlichen Sprecher: einer, der alle Figuren spricht.

Die Einschätzung von Claude davor:

- Mit einem menschlichen Sprecher ist ein Erzähler, der die Figuren mit verstellter Stimme spricht, wahrscheinlich das Wärmste und Günstigste: Es klingt nach Vorlesen. Ein ganzes Ensemble klingt nach Hörspiel und kostet ein Vielfaches. Zahlen: [`recherche/sprecher-und-geraeusche.md`](recherche/sprecher-und-geraeusche.md) (Einschätzung: rund 5.000 € für die Staffel mit einer Stimme).
- Mit künstlichen Stimmen können verschiedene Stimmen in einem Absatz zusammengestückelt klingen. Das entscheidet nur ein Hörtest des Betreibers.
- Der Drache spricht nie. Er hat nur Klänge. Das hält ihn fremd und groß.
- Das Format lässt beides zu: Jede Rede kennt ihre Figur.

## Nachtrag 14.12.2026: Wünsche aus Sicht eines Kindes

Der Betreiber fragte, was sich ein Kind beim Testen wünschen würde. Claude hat sich in einen Jungen von etwa sieben Jahren hineinversetzt (kein echtes Kind, keine Messung). Die neuen Zeilen oben stammen daher. Bewusst nicht aufgenommen: eine Taste zum Zurücknehmen einer Wahl (nimmt den Entscheidungen ihr Gewicht), das Kind als Knappe ansprechen (das Gerät spielt nie den Freund), Sterne oder Urkunden je Tag (keine Belohnung, kein Kaufdruck). Die Denkpause (oben) wünscht sich so ein Kind besonders; sie ist seit 14.12.2026 gebaut.

## Nicht geprüft

- Ob die Klänge an den richtigen Stellen sitzen und ob elf zu viele sind. Niemand hat sie mit echten Geräuschen gehört.
- Ob ein Klang einen Sechsjährigen erschreckt. Bis zur Rechtsprüfung testen nur Erwachsene.
- Lizenzen für Geräusche und Stimmen (keine Rechtsberatung).
- Ob echte Kinder sich das Gleiche wünschen wie der gedachte Kind-Tester vom 14.12.2026. Bis zur Rechtsprüfung testen nur Erwachsene.

## Nächste Schritte

- **Betreiber:** auf der Probe-Seite „Vorlesen“ einschalten und sagen, wo ein Klang fehlt oder stört und welche Figur anders klingen soll.
- **Claude:** bessere Ideen suchen, vor allem beim Schreiben der Staffeln 2 bis 4; kleine gleich umsetzen.

## Nachtrag 14.12.2026, abends: Was einem Kind beim Testen auffällt

Wort des Betreibers (14.12.2026, 20:12): „Finde zu jedem Punkt die beste Lösung und setze sie um“.

| Beobachtung | Lösung | Stand |
| --- | --- | --- |
| Wer lange grübelt, wird übergangen | Zeiten bleiben (10 s, Nachfrage, 6 s); ist eine Taste schon vorgemerkt, tut Kunibert diese statt abzuwarten | Firmware und `folge.mjs`, Karte Format 8; am Gerät nicht geprüft |
| Zweimal drücken verwirrt | Satz „Drück noch einmal, dann tut er es.“ nach dem ersten Druck, bis am Tag eine Wahl bestätigt ist | wie oben |
| Menü und Bücher findet kein Kind | Nach Tag 1 und 2 sagt der Erzähler: „Wenn du die Erzähltaste lange drückst, hörst du, was du noch tun kannst.“ | wie oben |
| Lange zuhören bis zur ersten Wahl | Regel „Oft wählen“ | Punkt N1214-1631-a (Autopilot, Fable) |
| Schwere Wörter, Rätsel ohne Auflösung, Fehlschlag ohne Faden, Bezahlen | Messlatte ergänzt; beim Nachrüsten der Wahlen mit erledigt | Punkt N1214-1631-a |
| Tag 4 bis 7 sind nicht vertont | Vertonen am PC des Betreibers | offen, Betreiber |
