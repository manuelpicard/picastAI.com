# Wochen-Autopilot

Angelegt am 17.11.2026 von Claude im Auftrag des Betreibers.

Der Wochen-Autopilot sind geplante Aufgaben in der Cloud (Claude Code). Sie arbeiten ohne Rückfragen die Arbeitsliste in [`backlog.md`](backlog.md) ab. Ziel: Das wöchentliche Claude-Nutzungslimit des Betreibers fließt in echten Fortschritt für Kunibert. Neustart des Limits: freitags 08:00 (Europe/Berlin).

## Wofür er arbeitet (seit 29.11.2026: Richtung C)

Am 29.11.2026 hat der Betreiber das Produkt neu ausgerichtet ([`../Produkt-Richtung-C.md`](../Produkt-Richtung-C.md)) und den Autopiloten darauf umstellen lassen („Überarbeite den gesamten Autopiloten, sodass er auf dem neuen Produktdesign beruht“, 13:19). Seitdem gilt Fassung 6, seit 30.11.2026 Fassung 7 (Wort des Betreibers, 11:42: Die Folgen-Werkstatt folgt dem Gerüst der Staffel, `docs/Abenteuer-Staffel-1-Geruest.md`; der Autopilot arbeitet nur an Folgen und Ton, alles andere ruht). Fassung 6 im Kern:

- Gearbeitet wird an **Stufe 1**: dem Grundgerät ohne Netz und ohne Mikrofon mit fertigen Abenteuer-Folgen. Der Live-Modus (Stufe 2) ruht; kein Lauf arbeitet an Server, Sicherheitsweiche, Eltern-Seite oder Pi-Client, außer `main` ist rot oder es geht um ein Geheimnis oder ein Leck von Daten.
- **Reihenfolge des Betreibers:** 1. Qualität der Abenteuer, 2. Hören können (Ton am Rechner, Sprecher), 3. das Gerät für Stufe 1 (bis zum Kaufsignal, dann Firmware), 4. Recht für Stufe 1, 5. Welt zum Anfassen und Träger.
- Jeder Baustein wird am [Versprechen](../Kunibert-Versprechen.md) gemessen, jede Folge an der [Messlatte](../Abenteuer-Messlatte.md).

## Auftrag und Kopf

| Datei | Was drin steht | Wer ändert sie |
|---|---|---|
| [`kopf.md`](kopf.md) | der Text in den vier geplanten Aufgaben: wer der Lauf ist, wie er startet, die festen Regeln | nur Claude im Chat auf das Wort des Betreibers (in den Aufgaben und hier) |
| [`auftrag.md`](auftrag.md) | alles andere: Reihenfolge, Fahrplan, Modelle, Folgen-Werkstatt, Rollen, Ablauf, Berichte | nur Claude im Chat auf das Wort des Betreibers |
| [`backlog.md`](backlog.md), [`fahrplan.md`](fahrplan.md) | welche Arbeit ansteht und wann gearbeitet wird | die Läufe, nach den Regeln im Auftrag |

Bis Fassung 5 stand der ganze Auftrag viermal in den geplanten Aufgaben. Seit Fassung 6 liest jeder Lauf beim Start `auftrag.md` auf dem Stand von `origin/main`. So ändert ein einziger PR den Auftrag aller Läufe, und der Verlauf steht im Repo. Die festen Regeln bleiben im Kopf: `auftrag.md` kann sie nicht lockern. `ap.py mergen` mergt einen PR, der `auftrag.md` oder `kopf.md` ändert, nur mit `--chat`; kein Lauf benutzt diesen Schalter.

## Folgen-Werkstatt

Wort des Betreibers (29.11.2026, 13:01): „Das Wichtigste ist die Qualität der Abenteuer.“ Darum entstehen Folgen eine nach der anderen, in zwei Stationen (Einzelheiten in [`auftrag.md`](auftrag.md), Abschnitt 6):

1. **Entwurf** (Lauf „Bauen“): schreiben, prüfen, vor dem Merge ein Lektorat durch einen unabhängigen Leser gegen die Messlatte.
2. **Hörprobe und Überarbeitung** (ein anderer Lauf, zuerst „Prüfen“, frühestens 6 Stunden später): Hörer, die nur den erzählten Text bekommen, sagen, was sie verstanden haben. Danach wird überarbeitet.

Der Stand jeder Folge steht im Plan ihrer Staffel, Tabelle „Die Tage“: [`../Abenteuer-Staffel-1.md`](../Abenteuer-Staffel-1.md), spätere Staffeln in `docs/Abenteuer-Staffel-<n>.md` (seit 07.12.2026; `ap.py lage` liest den Plan der höchsten Staffel und nennt nach dem letzten Tag „Station 3: Spielprobe“, dann „Station 4: Gerüst Staffel <n+1>“). Der nächste Tag beginnt erst, wenn alle Tage davor überarbeitet sind. Seit 07.12.2026 (Wort des Betreibers) gibt Station 2 der Werkstatt den Tag frei; an keiner anderen Stelle setzt ein Lauf `"freigabe": "freigegeben"`. Sagt der Betreiber im Chat etwas zu einer Folge, legt Claude im Chat einen Punkt „Rückmeldung des Betreibers: …“ an; er geht allem vor. Die Hörer der Hörprobe sind Claude, keine Kinder.

Arbeitet der Betreiber oder Claude im Chat selbst an den Folgen, steht im Plan der Staffel „Werkstatt: ruht (Grund)“. Dann macht kein Lauf eine Station und kein Lauf ändert eine Folge; `ap.py lage` zeigt es. Auf „offen“ stellt nur Claude im Chat (zum Beispiel beim Abgleich vor „Autopilot an“).

## Wie eine Woche läuft

Das Wochenlimit reicht nur für einen Teil der Woche (Schätzung nach der Woche ab 20.11.2026, vor dem Wechsel zum Max-Tarif am 22.11.2026: rund 6 bis 7 Stunden Arbeit mit Opus; für den Max-Tarif gibt es noch keine Messung, das Nachstellen im [Fahrplan](fahrplan.md) gleicht es aus). Ohne Bremse war es nach 1,6 Tagen aufgebraucht; danach brach jeder Lauf ab, auch die anderen geplanten Aufgaben des Betreibers. Deshalb gibt es zwei Phasen:

| Phase | Zeit (Europe/Berlin) | Was ein Lauf tut |
|---|---|---|
| Wochenmodus | Fr 08:00 bis Do 06:59 (Neustart des Wochenlimits: Zeile im [Fahrplan](fahrplan.md)) | nur die Termine, die der [Fahrplan](fahrplan.md) auf „arbeiten“ setzt; ein Punkt oder ein Bündel kleiner Punkte je Lauf |
| Endspurt | Do 07:00 bis Fr 07:59 | alle Termine; weiterarbeiten, solange das Wochenbudget es erlaubt und etwas Sinnvolles offen ist |
| Schlussrunde (seit 15.12.2026; seit 18.12.2026 zehn Stunden) | Do 22:00 bis Fr 07:59 (Prüfen Do 23:23, Bauen Fr 01:37, 04:37 und 06:37) | kein Wochenbudget, keine Notbremse: verbraucht, was vom Wochenlimit übrig ist; nach Fr 08:00 kein neuer Punkt |

Jeder Lauf fragt beim Start `python3 docs/autopilot/ap.py fahrplan <Rolle>`. Bei Pause endet er sofort. Die ganze Woche (seit 11.12.2026 auch im Endspurt) bremst zusätzlich das Wochenbudget die Läufe der Geschichte („Bauen“ und „Prüfen“; bis 04.12.2026 nur „Bauen“): Die erlaubte Laufzeit wächst gleichmäßig bis zum Neustart am Freitag 08:00; Bauen, Prüfen und Recherche zählen zum Verbrauch, eine Minute „Bauen“ oder „Prüfen“ doppelt (Zeile „Gewichte im Wochenbudget“ im Fahrplan). Das Programm misst den Verbrauch im Laufprotokoll. Höchstens 15 geplante Aufgaben starten am Tag (alle zusammen); der Autopilot hat vier Termine, samstags fünf. Der Lauf „Planen & Bericht“ stellt das Budget freitags nach. Ziel seit 18.12.2026 (Wort des Betreibers, 10:03: „das wochenlimit sollte imemr aufgebraucht werden“; davor 15.12.2026, 14:13): Das Limit wird jede Woche bis Freitag 08:00 ganz für Kunibert verbraucht. Das Budget verteilt die Arbeit bis Do 22:00 gleichmäßig, die Schlussrunde (Do 22:00 bis Fr 07:59, vier Läufe in der Nacht) verbraucht den Rest. Griff das Limit erst in der Schlussrunde, bleibt das Budget; griff es vorher im Endspurt, 10 % weniger (vor Donnerstag 07:00: 25 %); griff es gar nicht, 15 % mehr (Regeln in [`fahrplan.md`](fahrplan.md)).

**Notbremse (seit 04.12.2026, Fassung 9).** In der Woche bis 04.12.2026 war das Wochenlimit am Dienstagabend verbraucht; bis Freitag 08:00 lief nichts mehr, und die Hörprobe von Tag 2 blieb liegen. Das Budget hatte nicht gewarnt. Darum: Meldet ein Lauf kein Ende (seit 11.12.2026 auch im Endspurt, seit 15.12.2026 nicht in der Schlussrunde), arbeitet bis zum Neustart nur noch die Folgen-Werkstatt. `ap.py fahrplan` und `ap.py lage` melden dann „NOTBREMSE“. War es ein Absturz und nicht das Limit, löst Claude im Chat sie mit `python3 docs/autopilot/ap.py notbremse loesen "<Grund>"`. Kein Lauf löst sie.

## Die Aufgaben

| Aufgabe | Zeiten (Europe/Berlin) | Modell | Rolle |
|---|---|---|---|
| Kunibert Autopilot · Bauen | täglich 06:37 und 15:37 (bis 04.12.2026: 00:37, 06:37, 13:37, 19:37) | Claude Opus (bis 06.12.2026 Fable 5.2) | eine Station der Folgen-Werkstatt je Lauf, seit 11.12.2026 nach Station 2 auch Station 1 des nächsten Tages (Entwurf oder Hörprobe); sonst Ende. Kein Code, keine Tests |
| Kunibert Autopilot · Bauen (Weihnachts-Aktion) | **ausgeschaltet seit 23.12.2026, 19:13** (vorher seit 22.12. täglich 02:37, 09:37, 12:37 und 18:37) | Projekt-Modell (Feld leer) | keine; Claude im Chat löscht sie am Mo 04.01.2027 (siehe [Fahrplan](fahrplan.md)) |
| Kunibert Autopilot · Prüfen | täglich 23:23 | Claude Opus (bis 06.12.2026 Fable 5.2) | eine Station der Folgen-Werkstatt je Lauf; danach höchstens ein gemergter Chat-PR, der ändert, was Kinder hören (Klasse „kinder“) |
| Kunibert Autopilot · Recherche | samstags 11:53 (bis 04.12.2026: täglich) | Claude Opus | Sprecher und Geräusche mit Quellen; Code, Tests und Werkzeuge für den Ton und den Abspieler; main reparieren |
| Kunibert Autopilot · Planen & Bericht | täglich 18:07 | Claude Opus | Arbeitsliste pflegen; gemergte PRs nach Risiko prüfen (höchstens zwei je Lauf); Tagesbericht mit „Zum Lesen oder Anhören“; freitags Wochenbericht, Fahrplan und Archiv |

Seit 11.12.2026 startet jeder Termin einen frischen Thread im Projekt (vorher kurz: eine dauerhafte Sitzung je Aufgabe, deren Kontext gewachsen wäre); siehe `kopf.md`. Recherche gibt es seit 11.12.2026 nicht mehr als geplante Aufgabe; Planen & Bericht läuft Mo, Mi und Fr.

Die drei Läufe der Geschichte liegen rund acht Stunden auseinander (06:37, 15:37, 23:23). So passt nach jedem Entwurf der Abstand von sechs Stunden bis zur Hörprobe, und der nächste kann sie machen. Gebremst werden sie vom Wochenbudget (siehe oben und [Fahrplan](fahrplan.md)). Ändern kann die Zeiten nur der Betreiber oder Claude im Chat.

## Welches Modell wofür

Wort des Betreibers vom 20.11.2026, 09:40: Für den Autopiloten gilt immer das am besten passende Modell.
Wort des Betreibers, 06.12.2026, 21:44: „die regeln dass die geschichte nur mit fable geschrieben werden soll ist nichtig. wenn möglich mit fable, ansonsten mit opus“ (ersetzt „nur Fable“ vom 30.11.2026, 17:11).
Wort des Betreibers, 25.12.2026, 10:50: „Wenn opus besser ist dann mach doch lieber mit opus oder?“ (ersetzt beim Schreiben „wenn möglich mit fable“).
Wort des Betreibers, 27.12.2026, 19:44: „ok dein vorschlag“, auf den Vorschlag von Claude, dass Opus auch die Lektorate davor macht und Fable nur noch einmal am Schluss liest (ersetzt beim Beurteilen „wenn möglich mit fable“).

- Alle vier Aufgaben: das Modell des Projekts, seit 22.12.2026 Claude Opus.
- Die Geschichte (Folgen, Gerüst, Bogen, Kanon, Ansagen) schreiben und überarbeiten Unteragenten mit `model: opus` (seit Fassung 22). Grund: Im Blindtest vom 25.12.2026 lag Opus 5.6 in allen sechs Urteilen knapp vor Fable (`auftrag.md`, Abschnitt 3). Am 11.12.2026 hatte noch Fable gewonnen, gegen ein älteres Opus.
- Die Schlusslesung jedes Tages (das letzte Lektorat des ganzen Tages vor der Freigabe, Station 2) machen wenn möglich Unteragenten mit `model: fable`, damit einmal ein anderes Modell darauf sieht. Lehnt das System Fable ab, macht Opus auch das; die Geschichte wartet nicht.
- Alle anderen Lektorate, den blinden Vergleich, die Spielprobe und die Prüfung der Klasse „kinder“ macht seit Fassung 23 Opus, immer mit frischen Unteragenten, die nicht mitgeschrieben haben. Die Hörer der Hörprobe sind seit 11.12.2026 immer Opus (Fassung 14, Wort des Betreibers).
- Übrige Unteragenten: die Prüfung eines Diffs ohne Geschichte Opus; reine Abfragen Haiku; Teilfragen einer Recherche Sonnet.
- Fable verbraucht das Wochenlimit schneller; höchstens die Hälfte des Wochenlimits darf darauf entfallen.
- Läufe mit Sonnet schreiben nichts, was Kinder hören, und keinen Code für Abspieler, Firmware oder die ruhenden Bausteine.

## Werkzeuge

Sie sparen den Läufen Schritte und Limit. Die Regeln stehen im Auftrag der Läufe und hier; die Werkzeuge setzen sie nur um. Meldet ein Werkzeug einen Fehler, geht es von Hand mit `gh api` weiter.

| Aufruf (im Repo-Ordner) | Was er tut |
|---|---|
| `python3 docs/autopilot/ap.py fahrplan <Rolle>` | sagt, ob der Lauf laut Fahrplan, Wochenbudget und Notbremse arbeitet (Rückgabe 0) oder Pause hat (10); kann das Programm das Laufprotokoll nicht lesen, arbeitet der Lauf (außer in den ersten zwei Stunden nach dem Neustart); nach dem Neustart haben Läufe aus der alten Woche Pause (seit 25.12.2026, [Fahrplan](fahrplan.md), „Nach dem Neustart“) |
| `python3 docs/autopilot/ap.py notbremse` | zeigt, ob die Notbremse greift; `notbremse loesen "<Grund>"` löst sie (nur Claude im Chat mit dem Betreiber) |
| `python3 docs/autopilot/ap.py lage` | Zeit und Phase, CI auf `main`, offene PRs mit Einstufung (eigen, fremd, verwaist, belegt, fertig), gemergte PRs ohne Prüfung, Überfälliges, Stand der Folgen und nächste Station der Werkstatt, freie Punkte je Rolle, Laufprotokoll der letzten 24 Stunden |
| `python3 docs/autopilot/ap.py status <PR> in-arbeit` | setzt die Status-Zeile mit der aktuellen Uhrzeit (Lebenszeichen); auch `fertig` oder `"blockiert: <Grund>"` |
| `AP_PR=<PR> bash docs/autopilot/pruefen.sh` | alle Prüfungen aus `CLAUDE.md`, je eine Zeile; bei Fehlern die letzten 40 Zeilen; setzt dabei das Lebenszeichen. `--schnell`: nur Tests, Folgen und Lint. `--folgen`: nur die Prüfungen für Folgen (für PRs, die nur Folgen und Doku ändern; den Rest prüft die CI) |
| `node abenteuer/vorlesen.mjs --tag <n> --wege` / `… --tasten schwert,laterne [--nur-gehoert] [--weiss <Wörter>]` | alle Wege einer Folge in der Übersicht, oder ein Weg im Wortlaut, so wie man ihn hört. Für Lektorat und Hörprobe; ohne Eingabe und ohne Stand-Datei. `--nur-gehoert` gibt nur aus, was ein Hörer hört: keine Ansagen der anderen Tasten, kein „(entwurf)“, keine Kennwörter, keine Schlusszeile mit dem, was Kunibert gemerkt hat, und beim Takt nach einem zu frühen Druck nicht das Fenster |
| `python3 docs/autopilot/ap.py mergen <PR>` | nur eigene PRs mit „Status: fertig“: prüft den Stand von `main`, wartet auf die Checks (höchstens 6 Minuten), mergt nur bei Grün und wartet auf die CI von `main`. Rückgabe 0 gemergt, 1 rot, 2 läuft noch, 3 erst `main` einmergen, 4 nicht erlaubt, 5 `main` danach rot. Ändert der PR `auftrag.md` oder `kopf.md`, mergt es nur mit `--chat` (nur Claude im Chat mit dem Betreiber) |
| `python3 docs/autopilot/ap.py lauf <Rolle> start` / `… ende "<Ergebnis>"` | eine Zeile im Issue „Wochen-Autopilot: Laufprotokoll“; das Ende nennt seinen Start, damit es auch bei zwei Läufen zugleich zum richtigen gehört, oder heißt „(ohne Start)“ und zählt für keinen (seit 25.12.2026); `start` für „Bauen“ und „Prüfen“ gibt 10 zurück und trägt nichts ein, wenn ein anderer Lauf noch an der Werkstatt arbeitet (seit 22.12.2026), für alle Rollen auch, wenn der Lauf in die alte Woche gehört (seit 25.12.2026) |
| `python3 docs/autopilot/ap.py bericht <Datei>` | Bericht ins Issue „Wochen-Autopilot: Berichte“, wenn das Claude-Projekt nicht erreichbar ist |
| `python3 docs/autopilot/ap.py schalter` / `… schalter aus` / `… schalter abgleich` / `… schalter an` | Stand des Schalters; aus- und anschalten. Nur Claude im Chat auf das Wort des Betreibers, nie ein Lauf (siehe „An und Aus“) |

Abrufe im Lauf Recherche (gelernt am 25.11.2026, PR #118): Läuft die Aufgabe ohne Menschen, verlangt das Abrufwerkzeug für fast jede Adresse, die nicht aus der Websuche stammt, eine Freigabe (Fehler `PROVENANCE_REQUIRED`). Niemand beantwortet sie, der Abruf scheitert nach einigen Minuten. Darum: Seite zuerst über die Websuche holen (bei einem Händler mit `allowed_domains`), danach nur die gelieferten Adressen abrufen. Bei `PROVENANCE_REQUIRED` oder `client_error` nicht wiederholen und keinen Umweg nehmen (kein `curl`, kein Archiv). Die Seite als „nicht gelesen“ notieren. Das Werkzeug liefert nur die ersten etwa 40.000 Zeichen einer Seite wörtlich. Der Rest ist eine maschinelle Zusammenfassung, die sich mehrfach geirrt hat; sie zählt nur als Hinweis und wird so gekennzeichnet.

Stand 28.11.2026 (PR #153, Punkt H1): Das Abrufwerkzeug lieferte bei keiner der 48 Antworten, die ankamen, den Seitentext. Es gab nur die Antwort eines kleinen Modells auf die Frage im Prompt. Auf „den ganzen Text im Wortlaut“ antwortete es mit einer Zusammenfassung und nannte meist keine Zeichenzahl (nur bei zwei Seiten). Wörtliche Zitate (je höchstens 125 Zeichen, in Anführungszeichen) kamen, wenn der Prompt genau das verlangte. Eine Vorlage dafür steht in [`abruf-vorlage.md`](abruf-vorlage.md). Ob die Zitate wirklich auf der Seite stehen, lässt sich nicht prüfen. Werte aus solchen Antworten heißen darum „laut Werkzeugantwort“ und nie „wörtlich gelesen“. Die Angabe „40.000 Zeichen wörtlich“ oben gilt nur, solange das Werkzeug Rohtext liefert; ob es das wieder tut, prüft der Lauf am Anfang an einer Seite. Beschreibt die Antwort eine Kategorieseite statt der Produktseite (Elektor, dreimal), gilt die Seite als nicht gelesen. Von 56 Abrufen scheiterten 8 mit `client_error` (Botland, Conrad, Rasppishop, Reichelt, Elektor); sie wurden nicht wiederholt.

Kommentare im Laufprotokoll und „Autopilot-Prüfung“-Kommentare zählen nur, wenn das Konto des Repo-Eigentümers sie geschrieben hat. Die Tests der Werkzeuge: `python3 -m unittest discover -s docs/autopilot -p "test_*.py"` (läuft in der CI).

## Arbeitsliste mit Maß (seit 29.11.2026)

Seit 04.12.2026 (Fassung 9) stehen erledigte, verworfene und ruhende Punkte in [`backlog-archiv.md`](backlog-archiv.md); in [`backlog.md`](backlog.md) bleibt, woran gearbeitet werden kann. Kein Lauf liest das Archiv ganz. `ap.py lage` liest es für „Nach …“. Die Regeln stehen oben in `backlog.md`.

In der Woche bis 27.11.2026 wuchs die Arbeitsliste von 33 auf 171 Punkte: Jede unabhängige Prüfung brachte zwei bis vier Folgepunkte, viele davon zu seltenen Randfällen. Seitdem gelten die Regeln oben in [`backlog.md`](backlog.md):

- Ein neuer Punkt entsteht nur für Befunde mit echter Wirkung (Kind, Daten, Geheimnis, feste Regel; kaputt im normalen Gebrauch; Rechtsrisiko; hält Stufe 1 auf). Für den Live-Modus entstehen keine neuen Punkte, außer für ein Geheimnis oder ein Leck von Daten. Kleines wird im selben PR behoben oder steht als Zeile im Bericht. Höchstens zwei neue Punkte je PR oder Prüf-Kommentar.
- Verwandtes kommt an einen offenen Punkt, statt als neuer Punkt. Ein Lauf darf bis zu vier kleine Punkte zum selben Baustein in einem PR erledigen (`[Autopilot <ID1> <ID2>] …`). Folgen werden nie gebündelt.
- Prio 1 und 2 gehören den Zielen des Betreibers (seit 29.11.2026: Stufe 1 von Richtung C, siehe `docs/Produkt-Richtung-C.md`; Punkte nur für den Live-Modus ruhen) und echten Gefahren. Ziel: höchstens 80 offene Punkte. `ap.py lage` zeigt den Stand und je Rolle, wie viele freie Punkte Prio 1 oder 2 haben.
- Sicherheitsweiche (ruht mit dem Live-Modus): Die Muster sind die erste von zwei Stufen (die zweite ist die Einordnung durch Claude). Wird der Live-Modus wieder aufgenommen, gilt wie zuvor: ein Sammelpunkt zu den Mustern, höchstens eine Runde je Woche, und die Prüfung eines Muster-PRs erfindet keine neuen Probesätze.

## Wie die Läufe sich abstimmen

- Von den PRs mit „[Autopilot …]“ im Titel zählen nur die, deren Branch in diesem Repo liegt (kein Fork), mit `claude/autopilot-` beginnt und die das Konto des Repo-Eigentümers angelegt hat. Das Repo ist öffentlich: Jeder kann einen PR mit so einem Titel öffnen. Fremde PRs belegen nichts. Kein Lauf mergt sie oder übernimmt ihren Branch. Der Bericht nennt sie. Dasselbe gilt für die Entwurfs-PRs der Restlimit-Aufgaben (Branch `restlimit/…` in diesem Repo, Konto des Eigentümers; siehe Punkt A2).
- Der Lauf legt seinen PR gleich beim Start an, nachdem er die offenen PRs gezählt hat. Ein Punkt ist belegt, solange ein offener PR mit `[Autopilot <ID>]` im Titel existiert. Die erste Zeile des PR-Texts sagt „Status: in Arbeit (…)“, „Status: fertig“ oder „Status: blockiert (Grund)“.
- Vor dem ersten Branch `git fetch origin main` ausführen. Am 26.11.2026 lag die mitgebrachte `origin/main` 56 Commits hinter dem echten Stand: Ein Branch davon zeigte veraltete Dateien (zum Beispiel eine alte `docs/recherche/lieferbarkeit.md`). Erst nach dem Abruf von `origin/main` abzweigen und vor der Arbeit mit `git log -1 origin/main` den Stand prüfen.
- Lebenszeichen: Wer an einem PR „in Arbeit“ arbeitet, setzt die Uhrzeit in dessen Status-Zeile spätestens alle 20 Minuten neu (bei jedem Push und beim Warten auf die CI). Form: „Status: in Arbeit (TT.MM. HH:MM)“, Uhrzeit in Europe/Berlin (nicht UTC).
- Ein PR „in Arbeit“ gilt als verwaist, wenn diese Uhrzeit mehr als 60 Minuten alt ist. Meist hat dann das Nutzungslimit den Lauf abgebrochen. Der nächste passende Lauf übernimmt ihn zuerst. Fehlt die Uhrzeit, zählt die Zeit des letzten Commits.
- Das Limit kann jederzeit greifen, auch das 5-Stunden-Fenster. Deshalb schneiden die Läufe große Punkte in Teile, die in rund 30 Minuten fertig sind, und pushen spätestens alle 20 Minuten.
- Überfälliges zuerst: Wurde seit über 30 Stunden keine Planung gemergt, pflegt der nächste Lauf „Planen & Bericht“ zuerst die Arbeitsliste; ein Lauf der Geschichte tut das nicht. **Prüfen nach Risiko (seit 04.12.2026):** Nach dem Merge wird nicht mehr jeder PR geprüft. `ap.py lage` holt für jeden gemergten PR ohne „Autopilot-Prüfung“ die geänderten Dateien und nennt nur die, die eine Prüfung brauchen, mit ihrer Klasse: „kinder“ (ein PR aus einem Chat ändert, was Kinder hören: Lauf „Prüfen“ mit einem Unteragenten Opus, höchstens einer je Lauf), „logik“ (Firmware, `abenteuer/folge.mjs`, `karte.mjs`, `pruefen.mjs`, `geruest.mjs`, die ruhenden Bausteine, die CI und der Autopilot selbst: `ap.py`, `pruefen.sh`, Auftrag, Kopf) und „stichprobe“ (jeder fünfte der übrigen): „Planen & Bericht“ mit einem Unteragenten Opus je PR, höchstens zwei je Lauf. Stationen der Werkstatt brauchen keine zweite Prüfung; das sind Lektorat und Hörprobe. Planungs-PRs auch nicht. Ein Chat, der einen PR vor dem Merge unabhängig prüfen ließ, kommentiert nach dem Merge „Autopilot-Prüfung: im Chat geprüft (wie, Ergebnis)“; dann gilt der PR als geprüft. `ap.py lage` sucht bis 7 Tage zurück (`PRUEFUNG_ZEITRAUM`).
- Ein PR „fertig“ mit rotem Check: Ein anderer Lauf repariert ihn erst, wenn der letzte Push mehr als eine Stunde her ist. Vorher repariert ihn der Lauf, der ihn auf „fertig“ gesetzt hat.
- Ein PR „blockiert“ wird nicht angefasst und zählt bei der Höchstzahl unten nicht mit. Der Lauf „Planen & Bericht“ setzt den Punkt in der Arbeitsliste auf „blockiert (Grund)“, nennt ihn im Bericht und schließt den PR. Der Branch bleibt.
- Sind drei (im Endspurt sechs) Autopilot-PRs offen, macht ein Lauf erst einen davon fertig, bevor er Neues beginnt. Darf er keinen davon anfassen (frisch „in Arbeit“ oder „fertig“ und rot seit weniger als einer Stunde), beginnt er nichts Neues. Er macht dann nur Arbeit ohne eigenen Punkt (zum Beispiel Prüfungen) und berichtet.
- Erledigt ist ein Punkt, wenn sein PR gemergt ist. Der PR setzt den Status in `backlog.md` selbst.
- Braucht ein Punkt mehrere PRs, steht „Teil k von n“ im PR-Text. Ein Teil vor dem letzten setzt den Status auf „offen (Teil k von n erledigt, PR #x)“. Erst der letzte Teil setzt „erledigt“. Punkte mit „Nach …“ warten bis dahin.
- Folgen (seit Fassung 21, 23.12.2026, wieder): Es ist höchstens ein PR eines Laufs zu Folgen offen, und ein Tag entsteht nach dem anderen. Ein PR belegt seinen Tag durch „Staffel <n>, Tag <t>“ im Titel, Claude im Chat durch „in Arbeit“ in der Spalte „Stand“. Station 3 belegt ein PR mit „Staffel <n>: Schlusslesung und Spielprobe“ im Titel, Station 4 einer mit „Gerüst Staffel <n>“ (seit 23.12.2026). Es zählen nur PRs aus diesem Repo vom Konto des Eigentümers, auch die aus einem Chat; PRs aus Forks belegen nichts. `ap.py lage` nennt die nächste Station oder „keine frei“, `ap.py lauf … start` lässt nur einen Lauf zugleich an die Werkstatt. Je Lauf höchstens eine Station (Ausnahme: nach Station 2 eines Tages noch Station 1 des nächsten).
- Jeder PR wird vor dem Merge von einem unabhängigen Unteragenten (Opus) geprüft; bei Folgen ist das das Lektorat gegen die Messlatte. Gemergt wird nur, wenn alle Checks des letzten Commits fertig und grün sind und mindestens `test`, `pi-audio`, `firestore-emulator`, `pi-installer` (seit PR #108) und `caddy` (seit PR #117) mit Erfolg gelaufen sind. Fehlt ein Check, wird nicht gemergt.
- Ist `main` rot, hat die Reparatur Vorrang vor allem anderen.
- Branches löschen geht aus den Läufen bisher nicht: Die Cloud-Umgebung sperrt es (HTTP 403 am 20. und 21.11.2026). Scheitert das Löschen, keinen Umweg suchen. Der Bericht nennt Branch und letzten Commit-Hash, der Betreiber löscht ihn auf GitHub (Seite „Branches“). Den Branch eines gemergten PRs löscht GitHub selbst.

## Wo die Ergebnisse stehen

- Folgen: `abenteuer/folgen/` (spätere Staffeln: `abenteuer/folgen-<n>/`), immer als Entwurf; der Stand in `docs/Abenteuer-Staffel-1.md` (spätere: `docs/Abenteuer-Staffel-<n>.md`). Lesen am Rechner: `node abenteuer/spielen.mjs --tag <n>`.
- Code und Doku: gemergte PRs mit `[Autopilot` im Titel, je mit Abschnitt „Bericht“.
- Recherchen: `docs/recherche/`.
- Tagesbericht und Wochenbericht: im Claude-Projekt des Betreibers (nicht im Repo). Der Tagesbericht nennt, welche Folgen neu zu lesen sind, und den Stand des Kaufsignals. „Jetzt kaufen“ sagt nur Claude im Chat, nie ein Lauf.
- Start und Ende jedes Laufs: Issue „Wochen-Autopilot: Laufprotokoll“.

## Feste Grenzen

- Nie direkt auf `main`, kein Force-Push, kein Merge bei rotem oder fehlendem Check.
- Nichts bestellen, kaufen oder bezahlen. Keine Nachrichten an Dritte. Kein Deploy, keine DNS-Änderung.
- Kein Lauf ändert Repo-Einstellungen, Branch-Schutz oder geplante Aufgaben. Kein Lauf ändert `auftrag.md` oder `kopf.md`. Kein Lauf löscht Repos, Konten oder Domains. Kein Lauf schaltet den Autopiloten an oder aus (siehe „An und Aus“).
- Keine Schlüssel, Tokens oder Passwörter. Keine personenbezogenen Daten: Das Repo ist öffentlich.
- Kein Lauf gibt eine Folge frei. Was Kinder hören, ändert nur ein eigener PR mit „(ändert, was Kinder hören)“ im Titel, und daran schreibt Claude Opus; die Schlusslesung jedes Tages macht wenn möglich Claude Fable, jedes andere Lektorat ein frischer Unteragent mit Claude Opus.
- Das Versprechen wird nie gebrochen: kein Mikrofon und kein Netz im Grundgerät, nichts über das Kind, hört von selbst auf, spielt nie den Freund, kein Kaufdruck, läuft ohne Server.
- Der Live-Modus ruht. Wer dort wegen einer Ausnahme etwas ändert, hält die alten Regeln: Sprachmodell ist Claude, die Sicherheitsweiche wird nie aufgeweicht, nichts von Kindern in Protokollen.
- Bis zur Rechtsprüfung testen nur Erwachsene.

## An und Aus (seit 29.11.2026)

Der Betreiber sagt im Chat „Autopilot aus“ oder „Autopilot an“. Claude im Chat schaltet um, kein Lauf. Der Schalter ist das Issue „Wochen-Autopilot: Schalter“ in diesem Repo; es zählt die erste Zeile (`Autopilot: an` oder `Autopilot: aus · seit <Zeit>`). Er wirkt sofort, ohne PR.

**„Autopilot aus“** (im Repo-Ordner, auf aktuellem `main`):

1. `python3 docs/autopilot/ap.py schalter aus`
2. Dem Betreiber sagen: Ab jetzt macht jeder Lauf beim Start Pause (`ap.py fahrplan` gibt 10 zurück), und `ap.py mergen` mergt nichts. Ein Lauf, der gerade arbeitet, wird nicht abgebrochen; sein PR bleibt offen. Offene PRs nennen (`ap.py lage`).

Solange der Autopilot aus ist, starten die geplanten Aufgaben weiter, enden aber nach wenigen Schritten. Es gibt dann auch keinen Tagesbericht. Arbeitet Claude im Chat in dieser Zeit mit dem Betreiber, mergt er eigene PRs mit `ap.py mergen <PR> --trotz-aus` oder von Hand.

**„Autopilot an“**: Erst abgleichen, dann anschalten. So arbeitet kein Lauf an etwas, das der Betreiber inzwischen selbst erledigt oder anders entschieden hat.

1. `git switch main && git pull`, dann `python3 docs/autopilot/ap.py schalter abgleich`. Das zeigt, was seit dem Ausschalten geschah: gemergte PRs (mit und ohne Autopilot), geänderte Dateien, offene PRs und Punkte der Arbeitsliste, die ein gemergter PR nennt und die noch „offen“ sind.
2. Im Claude-Projekt `claude/aufgaben.md`, `claude/entscheidungen.md` und den neuesten Bericht `claude/autopilot-*.md` lesen: Was hat der Betreiber entschieden, gekauft, am Gerät getestet oder selbst erledigt? Im Zweifel den Betreiber im Chat fragen, was er gemacht hat.
3. [`backlog.md`](backlog.md) anpassen: Erledigtes auf „erledigt (…)“, Überholtes auf „verworfen (…)“, Neues und geänderte Prio nach den Regeln oben in der Datei. Woran der Betreiber selbst weiterarbeitet: „blockiert (Betreiber arbeitet daran, <Datum>)“.
4. Offene Autopilot-PRs von vor dem Ausschalten: Sind sie überholt, schließen. Sonst bleiben sie; der nächste Lauf mergt erst `main` ein.
5. Gibt es Änderungen: PR „[Autopilot Schalter] Abgleich <TT.MM.JJJJ>“ auf einem Branch `claude/autopilot-schalter-…`, erste Zeile „Status: fertig“, dann `ap.py mergen <PR>` (PRs mit diesem Titel mergt das Werkzeug auch, wenn der Autopilot aus ist).
6. `python3 docs/autopilot/ap.py schalter an`. Dem Betreiber in wenigen Zeilen sagen, was abgeglichen wurde.

Stand ansehen: `python3 docs/autopilot/ap.py schalter`. Jedes Umschalten steht als Kommentar im Issue. War der Autopilot in einer Woche zusammen länger als sechs Stunden aus, stellt „Planen & Bericht“ das Wochenbudget für diese Woche nicht nach (siehe [Fahrplan](fahrplan.md)).

Ganz ohne Starts: in der Claude-App unter „Geplante Aufgaben“ (oder auf claude.ai/code/routines) die Aufgaben „Kunibert Autopilot · …“ ausschalten. Ausschalten löscht nichts. Langsamer oder schneller: im [Fahrplan](fahrplan.md) das Wochenbudget ändern (nur für eine Zeit: Zeile „Wochenbudget befristet: … bis … · … Minuten“, danach gilt von selbst wieder das alte) oder Termine auf „Pause“ oder „arbeiten“ setzen.

## Verlauf des Auftrags (seit 11.12.2026 hier statt in `auftrag.md`)

Jeder Lauf liest `auftrag.md` ganz. Damit er nicht jedes Mal die Geschichte aller Fassungen mitliest, steht sie seit Fassung 15 hier. Es gilt nur, was in `auftrag.md` und im Kopf steht.

Fassung 22 (25. bis 27.12.2026): Opus schrieb und überarbeitete; Lektorat, blinden Vergleich, Spielprobe und die Prüfung der Klasse „kinder“ machte wenn möglich Fable, sonst Opus. Seit Fassung 23 bleibt davon für Fable nur die Schlusslesung jedes Tages.

Stand-Zeile von Fassung 19 und 20 (22.12.2026, unverändert übernommen; seit Fassung 21 gelten daraus nur noch die zwei Fassungen, die Schlusslesung der Staffel (Station 3) und der Aufwand `xhigh`):

**Stand:** 22.12.2026, 16:30, Claude (Chat). **Neu in Fassung 20** (Wort des Betreibers, 22.12.2026, 10:52: „Top mach das alles“ zu drei Vorschlägen von Claude; 11:13: „Nutze das viele Guthaben gerade um die Geschichte weiterzubauen vorallem“; 16:27, 16:31 und 16:32, siehe unten): (1) Die Tage einer Staffel dürfen nebeneinander entstehen, jeder Lauf an einem anderen Tag, bis zu drei Läufe zugleich (Abschnitt 6; `ap.py lage` nennt den nächsten freien Tag). (2) Station 1 schreibt zwei Fassungen, ein blinder Vergleich wählt (Abschnitt 6). (3) Vor der Spielprobe liest jemand die ganze Staffel am Stück auf Anschlussfehler (Station 3). (4) Gerüste späterer Staffeln dürfen schon entstehen, während die Staffel davor geschrieben wird. (5) Der Betreiber hat das Limit am 22.12.2026 gegen 16:27 zurückgesetzt; Fable ist wieder frei (16:27: „mach hier die geschichte schreiben mit fable weiter“). Geschrieben wird mit Fable und Aufwand `xhigh` (16:31: „das geschichtebauen auch auf fable ultracode“; Abschnitt 3). (6) Bis Fr 25.12.2026, 08:00 soll das Wochenlimit ganz verbraucht sein (16:32: „der autopilot sollte bis zum reset alles verbraucht haben“). **Neu in Fassung 19** (Wort des Betreibers, 22.12.2026, 09:25: „Wegen der erhöhtem Nutzungsguthaben wegen dem Claude Weihnachtsgeschenk willl ich dass du den autopilot dementsprechend anpasst und das Geschichte bauen höher taktest“): Bis Mo 04.01.2027, 01:00 zählt die Nutzung nur halb. Bis dahin startet „Bauen“ viermal am Tag zusätzlich (Abschnitt 2), Station 2 braucht keine sechs Stunden Abstand mehr, nur einen anderen Lauf (Abschnitt 6), und bis Fr 25.12., 08:00 bremsen weder Wochenbudget noch Notbremse. `ap.py lauf … start` ließ in Fassung 19 nur einen Lauf zugleich an die Werkstatt (seit Fassung 20 drei).

Stand-Zeile von Fassung 14 (unverändert übernommen):

**Stand:** 11.12.2026, 14:10, Claude (Chat). Nachtrag 11.12.2026, 14:10: Das Wochenbudget gilt die ganze Woche, auch im Endspurt; das Limit soll fast ganz verbraucht werden, aber nicht greifen (rund 10 % Reserve für Manuel, Wort des Betreibers 11.12.2026, 14:08: „10% wird schon reichen“; Anlass: Manuels Frage vom 11.12.2026, 13:38, ob das Wochenlimit immer ausgeschöpft wird), siehe Abschnitt 2 und `fahrplan.md`. Nachtrag 11.12.2026, 13:40: Nach Staffel 4 folgt der Epilog (Staffel 5, drei Tage; Wort des Betreibers, 13:27), siehe Station 3. Wort des Betreibers (30.11.2026, 11:42): „passt. und autopilot wieder an“ (auf den Vorschlag, den Auftrag nach dem Gerüst der Staffel zu ändern). Fassung 6 vom 29.11.2026 beruhte auf dem Wort „Überarbeite den gesamten Autopiloten, sodass er auf dem neuen Produktdesign beruht“ (13:19). **Neu in Fassung 7:** Die Folgen-Werkstatt folgt dem Gerüst; der Autopilot arbeitet nur an den Folgen und an dem, was nötig ist, um sie zu hören. Alles andere ruht. **Neu in Fassung 8** (Wort des Betreibers, 30.11.2026, 17:11: „Der gesamte Bau der Geschichte soll mit Fable gemacht werden.“): Bauen und Prüfen laufen mit Claude Fable 5.2; Folgen, Gerüst, Lektorat, Hörprobe und Spielprobe macht nur Fable. **Neu in Fassung 9** (Wort des Betreibers, 04.12.2026, 09:54: „Vorschlag umsetzen“; Anlass: Das Wochenlimit war am Di 01.12. gegen 23:30 verbraucht, der Autopilot stand bis Fr 04.12., 08:00): (1) Die Läufe mit Fable arbeiten nur an der Geschichte. (2) Das Wochenbudget zählt Fable doppelt und bremst auch „Prüfen“; dazu die Notbremse. (3) Gemergte PRs werden nach Risiko geprüft, nicht mehr alle. (4) Die Hörprobe macht der nächste Lauf mit Fable, nicht nur „Prüfen“. (5) „Bauen“ startet zweimal am Tag, „Recherche“ samstags; erledigte und ruhende Punkte stehen in `backlog-archiv.md`; kein Lauf fasst `claude/aufgaben.md` an. **Neu in Fassung 10** (Wort des Betreibers, 05.12.2026, 12:52: „Autopilot nur Geschichte“; Anlass: seine Frage, wann die vier Staffeln fertig geschrieben sind, und dass kein Limit unnötig verbraucht werden soll): (1) „Recherche“ ruht; die geplante Aufgabe ist aus, der Fahrplan sagt „Pause“. (2) „Planen & Bericht“ läuft nur Mo, Mi und Fr. Er prüft gemergte PRs nur noch, wenn sie die Werkstatt betreffen, und schreibt Code nur, wenn die Werkstatt sonst stehen bliebe (Werkzeuge für die nächste Staffel). (3) Nach Staffel 1 macht die Werkstatt ohne Pause weiter: Gerüst der nächsten Staffel nach `docs/Kunibert-Bogen.md` (Station 4), dann ihre Folgen, bis Staffel 4 geschrieben ist. Die Freigaben des Betreibers laufen nebenher und halten die Werkstatt nicht auf. **Neu in Fassung 11** (Wort des Betreibers, 06.12.2026, 21:44: „mein fable limit ist fertig. ändere die geplanten aufgaben auf opus um. die regeln dass die geschichte nur mit fable geschrieben werden soll ist nichtig. wenn möglich mit fable, ansonsten mit opus“): Alle vier geplanten Aufgaben laufen mit Claude Opus 5.5. Die Geschichte schreibt und beurteilt wenn möglich Fable (Unteragenten mit `model: fable`), sonst Opus. Sie wartet nicht mehr auf Fable. **Neu in Fassung 12** (Wort des Betreibers, 07.12.2026, 12:54: „ja ich gebe die tage immer automatisch frei“): Station 2 der Werkstatt gibt den Tag selbst frei (Abschnitt 6, Schritt 6). Eine Rückmeldung des Betreibers zu einem freigegebenen Tag ändert ihn in einem eigenen PR mit Lektorat; vorher liegt eine Kopie der alten Fassung in `abenteuer/freigaben/`. **Neu in Fassung 13** (Wort des Betreibers, 07.12.2026, 18:26: „Ja mach das“ auf den Vorschlag, dass jeder neue Tag seinen Rückblick bekommt): Station 2 schreibt mit der Freigabe auch den Rückblick des Tages (Abschnitt 6, Schritt 7). Ein Tag, der schon freigegeben ist und noch keinen Rückblick hat (Tag 4 und später, falls Station 2 vorher lief), bekommt ihn in einem eigenen kleinen PR „[Autopilot <ID>] Rückblick Tag <n> (ändert, was Kinder hören)“ mit demselben Lektorat; die Folge selbst bleibt dabei unverändert. **Neu in Fassung 14** (Wort des Betreibers, 11.12.2026, 12:42: „umsetzen“, auf die Empfehlung nach dem Blindtest Fable gegen Opus vom 11.12.2026): Die Hörer der Hörprobe (Station 2, Schritt 2) sind Unteragenten mit `model: opus`. Grund: Im Blindtest schrieb Fable die Folgen besser (4 von 4 Urteilen, je 1 bis 1,5 von 10 Punkten); die Hörprobe mit 15 bis 16 Hörern je Tag verbrauchte aber das meiste Fable-Limit. So bleibt Fable länger für Schreiben, Überarbeiten und Lektorat. Alles andere an der Geschichte bleibt wenn möglich Fable.

Text der ruhenden Rolle „Recherche“ aus Fassung 14 (gilt erst wieder, wenn der Betreiber sie zurückholt und Claude im Chat ihn in den Auftrag zurückholt):

**Recherche** (ruht seit Fassung 10, 05.12.2026: geplante Aufgabe aus, Fahrplan „Pause“. Startet sie doch, endet sie laut Fahrplan sofort. Was folgt, gilt erst wieder, wenn der Betreiber sie zurückholt.)
- Zuerst: Ist main rot, die Reparatur.
- Dann ein Punkt, der oberste freie aus dieser Reihenfolge: (a) Rolle „Recherche“: nur Sprecher und Geräusche und was eine Folge braucht (zum Beispiel: wie ein Bach, ein Meiler, ein Hahn klingt, mit klarer Lizenz). (b) Rolle „Bauen“ oder „Prüfen“, wenn der Punkt Code, Tests oder Werkzeuge für Stufe 1 ist (Ton am Rechner, Abspieler, Prüfer, Tonstudio) und nichts ändert, was Kinder hören. ARBEITSABLAUF wie in Abschnitt 8. (c) Ist nichts frei: die Testabdeckung von `abenteuer/` (Prüfer, Gerüst, Abspieler), wenn eine Lücke wirklich zählt. Sonst Ende mit kurzem Bericht.
- Recherche: Fakten nur aus Quellen, die du selbst geöffnet hast, mit Link und Abrufdatum. Eigene Bewertung heißt „Einschätzung“. Bei Recht einmal „keine Rechtsberatung“. Zitate höchstens 15 Wörter und eines je Quelle. Für Abrufe gilt `docs/autopilot/README.md`, Abschnitt „Werkzeuge“, und `docs/autopilot/abruf-vorlage.md`. Teilfragen darfst du parallel an Unteragenten mit `model: sonnet` geben. Ergebnis als Datei unter `docs/recherche/` per PR (als Prüfung reichen CI und ein Unteragent mit `model: opus`). Folgerungen für Kunibert als neue Punkte nach ARBEITSLISTE MIT MASS.
- Lieferbarkeit, Recht und Träger ruhen. Erst wenn der Betreiber das Gerät im Chat wieder freigibt: nur die Teile für Stufe 1 (`docs/recherche/stueckliste-stufe-1.md`), der Raspberry Pi 5 nicht.
- Tondateien kommen nie ins Repo. Ton, Abspieler und Firmware für Stufe 1 misst du am Versprechen: kein Mikrofon, kein Netz im Alltag, nichts über das Kind, hört von selbst auf.
- Nichts bestellen, nichts anfragen, keine Formulare abschicken, keine Konten anlegen.
