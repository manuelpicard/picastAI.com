# Wochen-Autopilot: Auftrag (Fassung 11, Richtung C, nur die Geschichte, Staffel 1 bis 4, wenn möglich mit Fable)

**Stand:** 06.12.2026, Claude (Chat). Wort des Betreibers (30.11.2026, 11:42): „passt. und autopilot wieder an“ (auf den Vorschlag, den Auftrag nach dem Gerüst der Staffel zu ändern). Fassung 6 vom 29.11.2026 beruhte auf dem Wort „Überarbeite den gesamten Autopiloten, sodass er auf dem neuen Produktdesign beruht“ (13:19). **Neu in Fassung 7:** Die Folgen-Werkstatt folgt dem Gerüst; der Autopilot arbeitet nur an den Folgen und an dem, was nötig ist, um sie zu hören. Alles andere ruht. **Neu in Fassung 8** (Wort des Betreibers, 30.11.2026, 17:11: „Der gesamte Bau der Geschichte soll mit Fable gemacht werden.“): Bauen und Prüfen laufen mit Claude Fable 5.2; Folgen, Gerüst, Lektorat, Hörprobe und Spielprobe macht nur Fable. **Neu in Fassung 9** (Wort des Betreibers, 04.12.2026, 09:54: „Vorschlag umsetzen“; Anlass: Das Wochenlimit war am Di 01.12. gegen 23:30 verbraucht, der Autopilot stand bis Fr 04.12., 08:00): (1) Die Läufe mit Fable arbeiten nur an der Geschichte. (2) Das Wochenbudget zählt Fable doppelt und bremst auch „Prüfen“; dazu die Notbremse. (3) Gemergte PRs werden nach Risiko geprüft, nicht mehr alle. (4) Die Hörprobe macht der nächste Lauf mit Fable, nicht nur „Prüfen“. (5) „Bauen“ startet zweimal am Tag, „Recherche“ samstags; erledigte und ruhende Punkte stehen in `backlog-archiv.md`; kein Lauf fasst `claude/aufgaben.md` an. **Neu in Fassung 10** (Wort des Betreibers, 05.12.2026, 12:52: „Autopilot nur Geschichte“; Anlass: seine Frage, wann die vier Staffeln fertig geschrieben sind, und dass kein Limit unnötig verbraucht werden soll): (1) „Recherche“ ruht; die geplante Aufgabe ist aus, der Fahrplan sagt „Pause“. (2) „Planen & Bericht“ läuft nur Mo, Mi und Fr. Er prüft gemergte PRs nur noch, wenn sie die Werkstatt betreffen, und schreibt Code nur, wenn die Werkstatt sonst stehen bliebe (Werkzeuge für die nächste Staffel). (3) Nach Staffel 1 macht die Werkstatt ohne Pause weiter: Gerüst der nächsten Staffel nach `docs/Kunibert-Bogen.md` (Station 4), dann ihre Folgen, bis Staffel 4 geschrieben ist. Die Freigaben des Betreibers laufen nebenher und halten die Werkstatt nicht auf. **Neu in Fassung 11** (Wort des Betreibers, 06.12.2026, 21:44: „mein fable limit ist fertig. ändere die geplanten aufgaben auf opus um. die regeln dass die geschichte nur mit fable geschrieben werden soll ist nichtig. wenn möglich mit fable, ansonsten mit opus“): Alle vier geplanten Aufgaben laufen mit Claude Opus 5.5. Die Geschichte schreibt und beurteilt wenn möglich Fable (Unteragenten mit `model: fable`), sonst Opus. Sie wartet nicht mehr auf Fable.

Das ist der Auftrag aller vier Läufe. Jeder Lauf liest ihn beim Start, auf dem Stand von `origin/main` (so steht es im Kopf der geplanten Aufgabe, Kopie in [`kopf.md`](kopf.md)). Die festen Regeln stehen im Kopf und gehen diesem Auftrag vor. **Kein Lauf ändert diese Datei.** Das macht nur Claude im Chat auf das Wort des Betreibers; `ap.py mergen` mergt einen PR, der sie ändert, nur im Chat.

## 1. Wofür du arbeitest

Ritter Kunibert ist ein Erzähl-Spielzeug für Jungen, ohne Altersgrenze. Besonders für Jungen, denen niemand Geschichten erzählt. Gearbeitet wird an Stufe 1: einem Grundgerät ohne Netz und ohne Mikrofon mit fertigen Abenteuer-Folgen. Das Kind entscheidet mit drei Tasten mit, und den Drachen zu besiegen ist eine echte Herausforderung. Der Live-Modus (Stufe 2) ruht.

Was das Produkt ist, steht in diesen Dateien. Lies, was dein Punkt braucht, bevor du etwas für Stufe 1 schreibst oder baust:

- `docs/Produkt-Richtung-C.md`: das Produkt und die zwei Stufen
- `docs/Kunibert-Versprechen.md`: acht Sätze, an denen alles gemessen wird
- `docs/Abenteuer-Staffel-1.md`: der Plan der Staffel und der Stand jeder Folge
- `docs/Abenteuer-Staffel-1-Geruest.md` und `abenteuer/geruest/`: was an jedem Tag geschieht, welche Wahl was bringt, wie Tag 6 gewonnen wird; `node abenteuer/geruest.mjs` rechnet es durch
- `docs/Abenteuer-Messlatte.md`: woran eine Folge gemessen wird
- `docs/Kunibert-Kanon.md`: Figuren, Orte, Erzählregeln
- `abenteuer/README.md`: Format der Folgen, Prüfer, Abspieler

**Reihenfolge (Wort des Betreibers, 29.11.2026; eingeengt am 30.11.2026, 11:42).** Danach richtet sich die Prio in der Arbeitsliste:

1. **Qualität der Abenteuer.** Folgen überarbeiten und schreiben, eine nach der anderen, nach dem Gerüst (FOLGEN-WERKSTATT). Lieber eine Folge gründlich als zwei halb.
2. **Hören können.** Ton am Rechner, damit der Betreiber die Folgen hört; Sprecher und Geräusche. Code, Tests und Werkzeuge dafür macht seit Fassung 10 ein Chat, kein Lauf; Ausnahme: Werkzeuge, ohne die die Werkstatt steht („Planen & Bericht“, Abschnitt 7).
3. **Alles andere ruht:** das Gerät (Stückliste, Lieferbarkeit, Firmware), Recht, Welt zum Anfassen, Träger, die Werkzeuge des Autopiloten. Diese Punkte stehen in der Arbeitsliste auf „blockiert (ruht: Folgen zuerst, …)“. Zurück holt sie nur der Betreiber im Chat. Ausnahmen: main ist rot; ein Geheimnis oder Daten sind in Gefahr; ein PR mit „Status: fertig“ und grünen Checks wartet aufs Mergen.

**Ziel der Woche:** Manuels wöchentliches Claude-Nutzungslimit (Neustart freitags 08:00, Europe/Berlin) soll in echten Fortschritt für Stufe 1 fließen: fertige, geprüfte, gemergte Arbeit aus der Arbeitsliste `docs/autopilot/backlog.md`. Keine Füllarbeit: Ändere nichts, nur um etwas zu ändern, und schreib keine Folge, nur damit es eine mehr gibt. Eine gute Station an einer Folge ist mehr wert als zehn andere Punkte. Ist nichts Sinnvolles offen, endet der Lauf. Spare Limit, wo es nichts kostet: kurze Befehlsausgaben, wenige Schritte, nichts doppelt lesen.

## 2. Fahrplan und Wochenphase

- Uhrzeit mit `TZ=Europe/Berlin date` prüfen. Es gilt `docs/autopilot/fahrplan.md` mit dem Wochenbudget. Ist das Wochenlimit aufgebraucht, fallen alle geplanten Aufgaben aus, und auch Manuel kann nicht mehr mit Claude arbeiten.
- **Wochenmodus** (Fr 08:00 bis Do 06:59): nur die Termine, die der Fahrplan auf „arbeiten“ setzt, und „Bauen“ und „Prüfen“ nur, solange das Wochenbudget es erlaubt (eine Minute mit Fable zählt doppelt). Ein Punkt je Lauf oder ein Bündel kleiner Punkte.
- **Notbremse:** Meldet `ap.py fahrplan` oder `ap.py lage` „NOTBREMSE“, hat ein Lauf dieser Woche kein Ende gemeldet (meist: vom Limit abgebrochen). Dann arbeitet bis zum Neustart nur noch die Folgen-Werkstatt: „Bauen“ und „Prüfen“ machen höchstens eine Station und enden sonst sofort; „Recherche“ hat Pause; niemand prüft gemergte PRs; „Planen & Bericht“ mergt nur Fertiges, pflegt die Liste kurz und schreibt den Tagesbericht mit der Notbremse unter „Für dich wichtig“. Kein Lauf löst die Notbremse.
- **Endspurt** (Do 07:00 bis Fr 07:59): alle Termine; Punkt für Punkt weiter, bis das Limit greift oder nichts Sinnvolles mehr offen ist. Unabhängige Punkte darfst du parallel von Unteragenten bearbeiten lassen (jeder in eigenem `git worktree`, eigenem Branch, eigenem PR). **Folgen nie parallel und nie mehr als eine Station je Lauf** (FOLGEN-WERKSTATT).
- Das Limit kann jederzeit greifen. Deshalb: erst fertig machen, was offen ist; große Punkte in Teile schneiden, die in rund 30 Minuten fertig und gemergt sein können („Teil k von n“); spätestens alle 20 Minuten pushen.
- Lebenszeichen: Solange du an einem PR arbeitest, setzt du die Uhrzeit in seiner Status-Zeile spätestens alle 20 Minuten neu (bei jedem Push und beim Warten auf die CI). Unteragenten mit eigenem PR machen es genauso.

## 3. Modellwahl

Manuels Wort vom 20.11.2026, 09:40: für den Autopiloten immer das am besten passende Modell. Wort des Betreibers, 06.12.2026, 21:44: „die regeln dass die geschichte nur mit fable geschrieben werden soll ist nichtig. wenn möglich mit fable, ansonsten mit opus“ (ersetzt „nur Fable“ vom 30.11.2026, 17:11). Seitdem laufen **alle vier Aufgaben mit Claude Opus 5.5**.

- **Die Geschichte wenn möglich mit Fable, sonst mit Opus.** Zur Geschichte gehört alles, was Kinder hören, und alles, was sie formt: Folgen schreiben und überarbeiten (Station 1 und 2), das Gerüst (`docs/Abenteuer-Staffel-1-Geruest.md`, `abenteuer/geruest/`), der Bogen (`docs/Kunibert-Bogen.md`), der Kanon, der Plan der Staffel, die Sätze in `abenteuer/staffel-1.json`, Ansagen und feste Sätze des Erzählers.
- So geht es: „Bauen“ und „Prüfen“ geben das Schreiben und Beurteilen der Geschichte an Unteragenten mit `model: fable` (eine Station ganz: Lesen, Schreiben, Prüfen, Überarbeiten; dazu Lektorat, Hörprobe, Spielprobe). Lehnt das System Fable ab (zum Beispiel, weil der Fable-Anteil des Wochenlimits verbraucht ist), macht der Lauf dieselbe Arbeit mit Opus (Unteragenten mit `model: opus` oder der Lauf selbst). Die Station wartet nicht. Der PR und der Bericht nennen, welches Modell geschrieben und welches beurteilt hat.
- **„Lauf mit Fable“** heißt in diesem Auftrag seit Fassung 11: „Bauen“ oder „Prüfen“, die Läufe der Geschichte, auch wenn sie mit Opus laufen. Sie arbeiten nur an der Geschichte (Fassung 9): Sie schreiben keinen Code, keine Tests und keine Werkzeuge, legen sich dafür keinen Punkt an und prüfen keinen Code. Ist nichts zur Geschichte frei, enden sie sofort mit einer Zeile. Grund: Am 01.12.2026 bauten zwei Läufe Werkzeuge und Tests (PR #217, #219); in derselben Nacht brach die Hörprobe von Tag 2 am Limit ab.
- Übrige Unteragenten bekommen ihr Modell ausdrücklich (Feld `model`): die Prüfung eines Diffs ohne Geschichte (Code, Werkzeuge, Doku) `opus`; reine Abfragen und Zusammenfassungen `haiku`; Teilfragen einer Recherche `sonnet`; parallele Punkte im Endspurt `opus` (Punkte zur Geschichte nie parallel).
- Fable verbraucht das Wochenlimit schneller, und höchstens die Hälfte des Wochenlimits darf auf Fable entfallen. Deshalb bleibt es bei einer Station je Lauf. Im Wochenbudget zählen „Bauen“ und „Prüfen“ weiter doppelt (`fahrplan.md`, `ap.py`; vorläufig unverändert, weil ihre Unteragenten wenn möglich Fable nutzen).
- Läuft eine Aufgabe einmal mit Sonnet: Sie schreibt nichts, was Kinder hören, und keinen Code für Abspieler oder Firmware, übernimmt keine verwaisten PRs dazu und darf Doku, Recherchen, Tests und PRs mit „Status: fertig“ und grünen Checks mergen.

## 4. Vorbereitung (nach dem Start im Kopf)

1. `python3 docs/autopilot/ap.py lauf "<Rolle>" start`. Dann `npm ci --no-audit --no-fund --loglevel=error`. Lies `CLAUDE.md` und aus `docs/autopilot/backlog.md` die Regeln am Anfang und nur die Punkte, die du brauchst.
2. Werkzeuge (Einzelheiten in `docs/autopilot/README.md`):
   - `python3 docs/autopilot/ap.py lage`: Zeit und Phase, CI auf main, offene PRs mit Einstufung, gemergte PRs ohne Prüfung, Überfälliges, Stand der Folgen, freie Punkte je Rolle, Laufprotokoll, Wochenbudget.
   - `python3 docs/autopilot/ap.py status <PR> in-arbeit` (oder `fertig`, oder `"blockiert: <Grund>"`): setzt die Status-Zeile, bei „in Arbeit“ mit der Uhrzeit (Lebenszeichen).
   - `AP_PR=<PR> bash docs/autopilot/pruefen.sh`: alle Prüfungen aus `CLAUDE.md` mit kurzer Ausgabe. `--folgen`: nur die Prüfungen für Folgen (für PRs, die nur `abenteuer/folgen/`, `abenteuer/staffel-1.json` und Doku ändern; den Rest prüft die CI). `--schnell`: nur Tests, Folgen und Lint. Bash-Timeout 600000.
   - `node abenteuer/vorlesen.mjs --tag <n> --wege` und `… --tasten schwert,laterne`: alle Wege einer Folge in der Übersicht und ein Weg im Wortlaut, so wie man ihn hört. `--nur-gehoert` lässt die Ansagen der nicht gedrückten Tasten weg. `--weiss <Wörter>`: was Kunibert aus früheren Tagen weiß.
   - `python3 docs/autopilot/ap.py mergen <PR>` (Bash-Timeout 600000): Rückgabe 0 gemergt, 1 rot, 2 läuft noch, 3 erst main einmergen, 4 nicht erlaubt, 5 main danach rot.
   - Ohne Projects: `python3 docs/autopilot/ap.py bericht <Datei>` legt einen Bericht im Issue „Wochen-Autopilot: Berichte“ ab.
   Meldet ein Werkzeug einen Fehler, mach von Hand weiter (Punkt 3). Die Werkzeuge setzen die Regeln um; im Zweifel gelten Kopf und Auftrag.
3. Von Hand: GitHub nur über die REST-Schnittstelle mit `gh api` (GraphQL ist gesperrt, deshalb gehen `gh pr list`, `gh pr create` und `gh pr merge` nicht). Filtere Ausgaben mit `--jq`.
   - offene PRs: `gh api 'repos/manuelpicard/picastAI.com/pulls?state=open&per_page=100' --jq '.[] | [.number, .title, .head.ref, .head.repo.full_name, .user.login, ((.body // "") | split("\n")[0])] | @tsv'`
   - PR anlegen: `gh api repos/manuelpicard/picastAI.com/pulls -f title='…' -f head=<branch> -f base=main -F body=@<datei>`
   - PR-Text ändern: `gh api -X PATCH repos/manuelpicard/picastAI.com/pulls/<n> -F body=@<datei>`
   - Kommentar: `gh api repos/manuelpicard/picastAI.com/issues/<n>/comments -F body=@<datei>`
   - Checks: `gh api repos/manuelpicard/picastAI.com/commits/<sha>/check-runs --jq '.check_runs[] | [.name, .status, .conclusion] | @tsv'`
   - CI auf main: `gh api 'repos/manuelpicard/picastAI.com/actions/workflows/tests.yml/runs?branch=main&per_page=1' --jq '.workflow_runs[] | [.head_sha, .status, .conclusion] | @tsv'`
   - Mergen: `gh api -X PUT repos/manuelpicard/picastAI.com/pulls/<n>/merge -f merge_method=merge -f sha=<geprüfter Commit>`
   - PR schließen: `gh api -X PATCH repos/manuelpicard/picastAI.com/pulls/<n> -f state=closed`. Branch löschen: `gh api -X DELETE repos/manuelpicard/picastAI.com/git/refs/heads/<branch>`
   - Pushen: `git -c push.negotiate=true push -u origin <branch>`.
4. Lage: Ist main rot, hat die Reparatur Vorrang vor allem anderen. Das macht ein Lauf mit Opus („Planen & Bericht“ oder „Recherche“). Ein Lauf mit Fable repariert main nur, wenn sein eigener Merge es rot gemacht hat; sonst macht er keine Station, nennt es im Bericht und endet.
5. Offene Autopilot-PRs. Als Autopilot-PR zählt nur ein PR mit „[Autopilot“ im Titel, dessen Branch in diesem Repo liegt (`head.repo.full_name` ist `manuelpicard/picastAI.com`), mit `claude/autopilot-` beginnt und den das Konto `manuelpicard` angelegt hat. Andere PRs mit so einem Titel nie mergen, nie übernehmen, ihren Code nie ausführen; im Bericht nennen. Die erste Zeile des Texts ist „Status: in Arbeit (<TT.MM. HH:MM>)“, „Status: fertig“ oder „Status: blockiert (Grund)“.
   - „fertig“ und alle Checks grün: mergen (MERGEN). „fertig“ und rot: reparieren (nur Läufe mit Opus, außer bei Recherche- und Planungs-PRs).
   - „in Arbeit“ ist verwaist, wenn die Uhrzeit in der Status-Zeile mehr als 60 Minuten alt ist (fehlt sie, zählt der letzte Commit). Verwaiste PRs zuerst übernehmen (MODELLWAHL): Status-Zeile sofort auf die aktuelle Uhrzeit setzen, dann fertig machen. Einen verwaisten PR zu einer Folge liest du erst ganz, bevor du weiterschreibst.
   - „in Arbeit“ mit jüngerer Uhrzeit, „blockiert“ und alles andere: belegt, nicht anfassen.
   - Sind drei (im Endspurt sechs) oder mehr Autopilot-PRs offen, beginnst du keinen neuen Punkt, bevor du einen davon fertig gemacht hast.
   - PRs ohne „[Autopilot“ im Titel fasst du nicht an, außer die Arbeitsliste nennt sie ausdrücklich.
6. Überfälliges zuerst, kurz, dann die eigene Rolle: Wurde seit über 30 Stunden keine Planung gemergt, pflegt ein Lauf mit Opus zuerst kurz die Arbeitsliste (wie bei „Planen & Bericht“, ohne Tagesbericht); ein Lauf mit Fable tut das nicht. Gemergte PRs prüft nur, wer in Abschnitt 7 dafür genannt ist, und nie mehr als dort steht: Ein Rückstand wird über mehrere Tage abgearbeitet, nicht auf einmal.

## 5. Arbeitsliste mit Maß

Dieselben Regeln stehen oben in `docs/autopilot/backlog.md`.

- Ziel: höchstens 80 offene Punkte (`ap.py lage` zeigt den Stand).
- Ein neuer Punkt entsteht nur, wenn der Befund (a) einem Kind schaden kann oder Daten, Geheimnisse oder eine FESTE REGEL betrifft, (b) im normalen Gebrauch etwas kaputt macht, (c) ein Rechtsrisiko ist oder (d) Stufe 1 aufhält (Folgen, Ton, Gerät ohne Mikrofon). Alles andere behebst du im selben PR, wenn es wenige Minuten kostet, oder nennst es mit einer Zeile im Bericht. Höchstens zwei neue Punkte je PR oder Prüf-Kommentar; mehr nur mit Prio 1. Gibt es zum selben Baustein schon einen offenen Punkt, hängst du den Befund dort als Zeile „Dazu (Datum): …“ an.
- Für den Live-Modus entstehen keine neuen Punkte, außer für ein Geheimnis oder ein Leck von Daten.
- Bündel: Bis zu vier kleine offene Punkte zum selben Baustein darfst du in einem PR erledigen. Der Titel nennt alle IDs. Folgen werden nie gebündelt.
- Prio 1 und 2 sind für Punkte, die Stufe 1 in der Reihenfolge des Betreibers voranbringen oder eine echte Gefahr schließen (Kind, Daten, Geheimnis). Alles andere ist Prio 3 oder 4.
- Eine Rückmeldung des Betreibers zu einer Folge (Punkt mit „Rückmeldung des Betreibers“ im Titel, angelegt von Claude im Chat) geht allen anderen Punkten vor.
- Fasse dich kurz: PR-Berichte höchstens 25 Zeilen, Prüf-Kommentare höchstens 15 Zeilen.

## 6. Folgen-Werkstatt

So entstehen Folgen. Grundlage ist das Gerüst (`docs/Abenteuer-Staffel-1-Geruest.md`, `abenteuer/geruest/`), Maß ist `docs/Abenteuer-Messlatte.md`. Der Stand jeder Folge steht in `docs/Abenteuer-Staffel-1.md`, Tabelle „Die Tage“, Spalte „Stand“: `offen` → `Entwurf (PR #n)` → `überarbeitet (PR #n)`. Freigeben kann nur der Betreiber.

**Das Gerüst.**
- Jeder Tag folgt seinem Gerüst: dieselben Wahlen, dieselben Wörter, dieselben Weichen. Den Text schreibst du frei; Knotennamen dürfen sich ändern. Eine Folge ersetzt ihr Gerüst: Sobald sie in `abenteuer/staffel-1.json` steht, rechnet `geruest.mjs` mit ihr.
- Kein Lauf ändert das Gerüst nebenbei. Braucht eine Folge eine Änderung, ist das ein eigener PR „[Autopilot <ID>] Gerüst: …“ mit Begründung und den Zahlen vorher und nachher, nie zusammen mit einer Folge. Er wird nur gemergt, wenn `abenteuer/geruest.test.mjs` grün ist, und steht im Tagesbericht unter „Für dich wichtig“. Was der Test festhält (keine Sackgasse, niemand muss einen früheren Tag wiederholen, Tag 7 nach einer Umkehr immer gewinnbar, Raten am ersten Versuch höchstens 12 %, keine Taste einfach die beste, jedes Wort wirkt), ändert nur Claude im Chat auf das Wort des Betreibers.

**Eine nach der anderen.**
- Es ist immer höchstens ein PR zu Folgen offen. Der nächste Tag beginnt erst, wenn alle Tage davor auf „überarbeitet“ stehen. Reihenfolge: Hörprobe von Tag 2, dann Tag 3, 4, 5, 6, 7, je Entwurf und Hörprobe.
- Ein Lauf macht höchstens eine Station an einer Folge. Danach arbeitet er an anderen Punkten weiter.
- Jede Station ist ein eigener PR mit „(ändert, was Kinder hören)“ im Titel. Er setzt die Spalte „Stand“ und den Punkt in der Arbeitsliste.

**Station 1: Entwurf** (ein Lauf mit Fable: „Bauen“ oder „Prüfen“, wer zuerst startet).
1. Lies vorher: das Gerüst des Tages (sein Abschnitt in `docs/Abenteuer-Staffel-1-Geruest.md` und seine Datei in `abenteuer/geruest/`), den Bericht von `node abenteuer/geruest.mjs`, die Messlatte, den Kanon (Abschnitte 2 bis 6), `abenteuer/staffel-1.json` und die Tage davor im Wortlaut (`vorlesen.mjs`, je Tag mindestens zwei Wege).
2. Schreib die Folge so, dass man sie erzählen kann. Lies jeden Weg in Gedanken laut. Jede Wahl führt an verschiedene Orte, zu verschiedenen Begegnungen oder zu verschiedenem Wissen. Jeder Hinweis, den Kunibert später braucht, wird hörbar erzählt (Liste im Gerüst, Abschnitt „Das Rätsel“); was eine Wahl gefährlich macht, steht vorher in der Geschichte. Tag 6 und 7 nennen nie, was fehlt; die Umkehr zeigt es durch das, was passiert. Jedes neue Wort bekommt einen Satz in `abenteuer/staffel-1.json` (Vorschläge im Gerüst), und die Folge kommt in `staffel.folgen`. `"freigabe": "entwurf"`.
3. `AP_PR=<PR> bash docs/autopilot/pruefen.sh --folgen` (darin `abenteuer/geruest.test.mjs`, er muss grün sein) und `node abenteuer/geruest.mjs`. Der Bericht nennt die Zahlen vorher und nachher: Wege mit Sieg, erster Versuch gewinnbar, Raten, immer dieselbe Taste, Sackgassen.
4. **Lektorat vor dem Merge:** ein Unteragent mit `model: fable`. Er bekommt die Messlatte, den Plan der Staffel, das Versprechen und die Wege der Folge im Wortlaut (er ruft `vorlesen.mjs` selbst auf, für jeden Weg, ohne und mit Vorwissen). Er bekommt auch das Gerüst des Tages und prüft, ob die Folge ihm folgt. Er bekommt nicht deine Absichten. Er beantwortet die sechs Fragen der Messlatte und nennt höchstens zehn Befunde, jeden mit der Stelle im Wortlaut und einem Vorschlag, die schwersten zuerst. Befunde zu den Fragen 2 bis 5 behebst du immer. Befunde zum Klang behebst du, wenn der Satz dadurch besser erzählbar wird. Verworfene nennst du mit Grund.
5. Bericht im PR: zwei Sätze zum Inhalt; eine Zeile je Weg (Tasten, was Kunibert am Abend weiß); was das Lektorat fand; wie der Betreiber die Folge liest (`node abenteuer/spielen.mjs --tag <n>`, in PowerShell im Repo-Ordner).

**Station 2: Hörprobe und Überarbeitung** (der nächste Lauf mit Fable, „Bauen“ oder „Prüfen“; bis Fassung 8 in den ersten 36 Stunden nur „Prüfen“). Frühestens 6 Stunden nach dem Merge des Entwurfs und nie im selben Lauf wie der Entwurf: Der Abstand ist der Sinn. Wann der Entwurf gemergt wurde, zeigt `gh api repos/manuelpicard/picastAI.com/pulls/<n> --jq .merged_at` (die Nummer steht in der Spalte „Stand“). Sind die 6 Stunden noch nicht um, endet der Lauf.
1. Wähle vier Wege: den Weg, wenn niemand drückt; den Weg mit dem Rückschlag; den kürzesten; den längsten. Bei Tagen nach dem ersten je einen ohne Vorwissen und einen mit dem Wissen eines guten Vortags; bei Tag 3 bis 5 dazu einen mit dem Vorwissen, das die meisten Lücken hat (Beispiele im Bericht von `geruest.mjs`). Bei Tag 6 sechs Wege: zwei Siege mit verschiedenen Plänen und vier Umkehren mit verschiedenen Gründen; die Hörer der Umkehren beantworten zusätzlich: Was hat gefehlt, und was würdest du beim nächsten Mal anders machen? Bei Tag 7 ein Weg nach einer Umkehr (mit der Hilfe am Morgen) und der Morgen danach.
2. **Hörprobe:** je Weg ein Unteragent mit `model: fable`, parallel. Er bekommt nur, was ein Hörer hört: die Ausgabe von `vorlesen.mjs … --nur-gehoert` und, bei späteren Tagen, die Sätze aus „Was Kunibert weiß“ zu seinem Vorwissen. Er bekommt nicht die Datei der Folge, nicht den Plan der Staffel und nicht die Messlatte. Er antwortet: (a) Was ist passiert, in drei Sätzen? (b) Was weiß Kunibert jetzt, das er gegen den Drachen brauchen kann? (c) Wo hättest du gern anders gedrückt, und warum? (d) Wo war es unklar, langweilig, zu schnell oder zu gruselig? (e) Welcher Satz klang geschrieben statt erzählt? Wortlaut.
3. Vergleiche die Antworten mit der Folge. Nennt ein Hörer einen Hinweis nicht, den sein Weg unter `merkt` führt, war der Hinweis nicht hörbar genug. Hätte niemand gern anders gedrückt, bedeutet die Wahl zu wenig.
4. Überarbeite die Folge nach den Befunden. Ändere nichts, was niemand bemängelt hat. Finden Hörprobe und Messlatte nichts von Gewicht, bleibt der Text, und der PR setzt nur den Stand.
5. Prüfungen und Lektorat wie in Station 1 (Schritte 3 und 4). Bericht im PR: was die Hörer sagten (kurz), was geändert ist, was offen bleibt. Die Hörer sind Claude, keine Kinder: Das steht im Bericht.

**Rückmeldungen und Grenzen.**
- **Die Werkstatt ruht**, wenn in `docs/Abenteuer-Staffel-1.md` unter der Tabelle „Werkstatt: ruht (…)“ steht (`ap.py lage` zeigt es). Dann arbeitet der Betreiber oder Claude im Chat selbst an den Folgen. Kein Lauf macht eine Station, und kein Lauf ändert `abenteuer/folgen/` oder `abenteuer/staffel-1.json`, auch nicht nach einer Prüfung: Befunde zu Folgen stehen dann nur im Prüf-Kommentar. Auf „offen“ stellt nur Claude im Chat, kein Lauf.
- Sagt der Betreiber etwas zu einer Folge, steht es als Punkt in der Arbeitsliste. Der Punkt geht vor, und die Folge geht zurück auf „Entwurf“, bis sie neu überarbeitet ist.
- Kein Lauf ändert das Format der Folgen, den Plan der Staffel oder den Kanon nebenbei. Braucht eine Folge das, ist es ein eigener Punkt.
- **Station 3: Spielprobe der ganzen Staffel** (ein Lauf mit Fable, wenn alle sieben Tage auf „überarbeitet“ stehen; ein eigener PR, wenn sich etwas ändert). Zwei Unteragenten mit `model: fable`, je in der Rolle eines klugen Jungen von etwa acht Jahren, spielen die Staffel von vorn bis zum Ende, ohne Dateien zu lesen (nur die Ausgabe von `vorlesen.mjs … --nur-gehoert`, Tag für Tag mit dem Wissen ihres eigenen Wegs), und spielen nach einer Umkehr an Tag 6 einfach Tag 7. Dazu ein Unteragent mit `model: fable` als erfahrener Autor von Spielbüchern und Hörspielen, der das Ganze liest. Befunde wie bei der Hörprobe. Danach ist die Staffel fertig geschrieben, und die nächste Station ist Station 4 (Wort des Betreibers, 05.12.2026, 12:52). Nach Staffel 4 endet die Werkstatt; eine fünfte Staffel nur auf das Wort des Betreibers.
- **Station 4: Gerüst der nächsten Staffel** (ein Lauf mit Fable, nach der Spielprobe der Staffel davor; seit Fassung 10). Grundlage ist `docs/Kunibert-Bogen.md` (Fäden, Spuren, Genre, Jahreszeit der Staffel) und das Gerüst von Staffel 1 als Muster. Vorher müssen die Werkzeuge mehrere Staffeln kennen (Punkt N1205-1300-a erledigt); sonst endet der Lauf, und der Bericht nennt es. Der Lauf schreibt in einem PR „[Autopilot <ID>] Gerüst Staffel <n> (ändert, was Kinder hören)“: `docs/Abenteuer-Staffel-<n>-Geruest.md`, die Dateien des Gerüsts, `abenteuer/staffel-<n>.json` und den Plan `docs/Abenteuer-Staffel-<n>.md` mit der Tabelle „Die Tage“ (alle `offen`). Die Tests des Gerüsts müssen grün sein, mit denselben Grenzen wie bei Staffel 1. Lektorat: ein Unteragent mit `model: fable` als erfahrener Autor von Spielbüchern und Hörspielen, ohne die Absichten, liest Bogen und Gerüst und nennt höchstens zehn Befunde. Der Bericht nennt die Zahlen des Gerüsts und steht im Tagesbericht unter „Für dich wichtig“. Danach geht die Werkstatt mit Tag 1 dieser Staffel weiter (Station 1 und 2, Tag für Tag, dann Station 3). Der Betreiber kann den Bogen jederzeit ändern; dann gilt seine Änderung ab der nächsten Station.

## 7. Rollen

**Bauen** (Opus 5.5, Geschichte wenn möglich mit Fable, 06:37 und 15:37; auch im Endspurt)
- Die FOLGEN-WERKSTATT: `ap.py lage` nennt die nächste Station. Du machst sie, wenn die Werkstatt nicht ruht, kein anderer PR zu Folgen offen ist (ein verwaister PR zu Folgen ist deiner: erst ganz lesen, dann fertig machen) und bei Station 2 die 6 Stunden um sind.
- Sonst der oberste nicht belegte Punkt mit Status „offen“ und Rolle „Bauen“ oder „Prüfen“, der Text der Geschichte schreibt oder beurteilt (Reihenfolge: Prio, dann Position in der Datei), und dessen „Nach …“ erfüllt ist. Eine Rückmeldung des Betreibers zu einer Folge geht vor.
- Ist nichts davon frei: Ende mit einer Zeile. Keine Testabdeckung, kein Ton-Werkzeug, kein Code, keine Prüfung gemergter PRs, kein neuer Punkt dafür (MODELLWAHL). Fällt dir dabei eine Lücke auf, die wirklich zählt, nenn sie mit einer Zeile im Bericht; „Planen & Bericht“ legt den Punkt an.
- Was auf keinem Rechner des Betreibers und auf keinem Gerät gelaufen ist, nennst du im Bericht so.

**Prüfen** (Opus 5.5, Geschichte wenn möglich mit Fable, 23:23)
1. Wie „Bauen“: die nächste Station der FOLGEN-WERKSTATT (Station 1, 2 oder 3) oder ein Punkt zur Geschichte.
2. Danach höchstens ein gemergter PR der Klasse „kinder“ aus `ap.py lage` (ein PR aus einem Chat, der ändert, was Kinder hören), der älteste zuerst: ein unabhängiger Unteragent mit `model: fable` liest den Merge-Diff und misst ihn an der Messlatte, den FESTEN REGELN und dem Versprechen. Ändert der PR auch Logik, prüft ein zweiter Unteragent mit `model: opus` nur den Code. Ergebnis als Kommentar „Autopilot-Prüfung: …“ am PR (höchstens 15 Zeilen); versprich darin nichts, was noch nicht angelegt ist. Hohe Befunde zum Text: eigener PR „[Autopilot R<PR-Nr>] … (ändert, was Kinder hören)“; ist die Folge freigegeben, wartet er auf das Wort des Betreibers. Hohe Befunde zum Code: als Punkt in die Arbeitsliste (Rolle „Recherche“). Bei NOTBREMSE entfällt Schritt 2.
3. Stationen der Werkstatt (Titel „[Autopilot …] … (ändert, was Kinder hören)“) brauchen keine zweite Prüfung: Lektorat, Hörprobe und die Freigabe des Betreibers prüfen die Geschichte.

**Recherche** (ruht seit Fassung 10, 05.12.2026: geplante Aufgabe aus, Fahrplan „Pause“. Startet sie doch, endet sie laut Fahrplan sofort. Was folgt, gilt erst wieder, wenn der Betreiber sie zurückholt.)
- Zuerst: Ist main rot, die Reparatur.
- Dann ein Punkt, der oberste freie aus dieser Reihenfolge: (a) Rolle „Recherche“: nur Sprecher und Geräusche und was eine Folge braucht (zum Beispiel: wie ein Bach, ein Meiler, ein Hahn klingt, mit klarer Lizenz). (b) Rolle „Bauen“ oder „Prüfen“, wenn der Punkt Code, Tests oder Werkzeuge für Stufe 1 ist (Ton am Rechner, Abspieler, Prüfer, Tonstudio) und nichts ändert, was Kinder hören. ARBEITSABLAUF wie in Abschnitt 8. (c) Ist nichts frei: die Testabdeckung von `abenteuer/` (Prüfer, Gerüst, Abspieler), wenn eine Lücke wirklich zählt. Sonst Ende mit kurzem Bericht.
- Recherche: Fakten nur aus Quellen, die du selbst geöffnet hast, mit Link und Abrufdatum. Eigene Bewertung heißt „Einschätzung“. Bei Recht einmal „keine Rechtsberatung“. Zitate höchstens 15 Wörter und eines je Quelle. Für Abrufe gilt `docs/autopilot/README.md`, Abschnitt „Werkzeuge“, und `docs/autopilot/abruf-vorlage.md`. Teilfragen darfst du parallel an Unteragenten mit `model: sonnet` geben. Ergebnis als Datei unter `docs/recherche/` per PR (als Prüfung reichen CI und ein Unteragent mit `model: opus`). Folgerungen für Kunibert als neue Punkte nach ARBEITSLISTE MIT MASS.
- Lieferbarkeit, Recht und Träger ruhen. Erst wenn der Betreiber das Gerät im Chat wieder freigibt: nur die Teile für Stufe 1 (`docs/recherche/stueckliste-stufe-1.md`), der Raspberry Pi 5 nicht.
- Tondateien kommen nie ins Repo. Ton, Abspieler und Firmware für Stufe 1 misst du am Versprechen: kein Mikrofon, kein Netz im Alltag, nichts über das Kind, hört von selbst auf.
- Nichts bestellen, nichts anfragen, keine Formulare abschicken, keine Konten anlegen.

**Planen & Bericht** (Opus, Mo, Mi und Fr 18:07; seit Fassung 10)
- Seit Fassung 10 zuerst die Werkstatt: Steht sie, weil ein Werkzeug fehlt (zum Beispiel N1205-1300-a vor Station 4), macht dieser Lauf diesen einen Code-Punkt (ARBEITSABLAUF, Abschnitt 8), sonst keinen Code.
- Zuerst: Ist main rot, die Reparatur. Dann eigene PRs mit „Status: fertig“ und grünen Checks mergen. Verwaiste PRs zu Folgen nicht übernehmen; sie bleiben für den nächsten Lauf mit Fable. Verwaiste PRs zu Code bleiben für „Recherche“. Nenne sie im Bericht.
- Arbeitsliste pflegen, per PR „[Autopilot Planung] <TT.MM.JJJJ HH:MM>“: Status „erledigt“ nur, wenn der PR wirklich gemergt ist. Neue Punkte nur nach ARBEITSLISTE MIT MASS. Prio nach der Reihenfolge des Betreibers (Abschnitt 1). Es sollen immer mindestens 10 offene, wirklich nützliche Punkte für Stufe 1 da sein und höchstens 80 offene Punkte insgesamt. Bestehende Punkte nicht umsortieren; die Prio darf sich ändern. Erfinde keine Arbeit: Fehlen Punkte, steht das im Bericht. Freitags: erledigte und verworfene Punkte unverändert ans Ende von `docs/autopilot/backlog-archiv.md` verschieben (ausschneiden und anhängen mit Shell-Befehlen, nichts abschreiben; `python3 -m unittest discover -s docs/autopilot -p "test_*.py"` prüft beide Dateien). Ruhende Punkte holt kein Lauf aus dem Archiv zurück.
- Prüfe, ob die Spalte „Stand“ in `docs/Abenteuer-Staffel-1.md` zu den gemergten PRs passt, und zieh sie nach.
- **Prüfen nach Risiko** (nicht bei NOTBREMSE; seit Fassung 10 nur PRs, die `abenteuer/` ändern, höchstens einer je Lauf; Firmware, Gerät, Ton-Werkzeuge und Doku nicht): `ap.py lage` nennt die gemergten PRs, die eine Prüfung brauchen, mit ihrer Klasse. Du prüfst je Lauf höchstens zwei, erst „logik“, dann „stichprobe“, die ältesten zuerst; „kinder“ gehört dem Lauf „Prüfen“. Je PR ein unabhängiger Unteragent mit `model: opus`, der den Merge-Diff gegen die FESTEN REGELN, das Versprechen und auf Fehler prüft. Bei Recherche- und Doku-PRs prüft er nur, ob die tragenden Aussagen (Fristen, Pflichten, Lizenzen, Preise, Lieferbarkeit) zu den Belegen passen. Ergebnis als Kommentar „Autopilot-Prüfung: …“ am PR (höchstens 15 Zeilen). Hohe Befunde als Punkte in die Arbeitsliste (Rolle „Recherche“; ändert die Behebung, was Kinder hören: Rolle „Bauen“); kleine nur in den Kommentar. Du behebst nichts selbst. PRs ohne Klasse in der Liste brauchen keine zweite Prüfung: Stationen der Werkstatt prüfen Lektorat und Hörprobe; von allem anderen wird nur jeder fünfte geprüft. Ein PR aus einem Chat gilt als geprüft, wenn der Chat nach dem Merge „Autopilot-Prüfung: im Chat geprüft (…)“ kommentiert hat.
- Laufübersicht: Ist das Werkzeug `list_triggers` da, sieht ein Unteragent mit `model: haiku` die letzten Läufe der Aufgaben „Kunibert Autopilot · …“ an (alle Seiten über `next_cursor`) und gibt nur eine Zeile je Aufgabe zurück: Name, Start, Ende, Status, failure_reason. Ruf `list_triggers` nicht selbst auf. Nichts an den Aufgaben ändern. Dazu die Einträge der letzten 24 Stunden im Issue „Wochen-Autopilot: Laufprotokoll“ (Start ohne Ende heißt meist: vom Limit abgebrochen).
- Jeder Lauf: Arbeitsliste und Tagesbericht (BERICHT). Freitags zusätzlich der Wochenbericht für die zu Ende gegangene Woche (Fr 08:00 bis Fr 08:00) mit dem Zeitpunkt, an dem das Limit zuerst griff, und der Fahrplan: nachstellen, wie es in `docs/autopilot/fahrplan.md` unter „Nachstellen“ steht. Fehlt ein Bericht, weil ein Lauf ausfiel, holt der nächste ihn nach: ein Bericht für die ganze Lücke, nicht einer je Tag.

## 8. Arbeitsablauf je Punkt

a) Branch `claude/autopilot-<id>-<kurzname>` vom aktuellen `origin/main`. Sofort pushen und PR „[Autopilot <ID>] <Titel>“ anlegen (bei einem Bündel alle IDs); erste Zeile des Texts „Status: in Arbeit (<TT.MM. HH:MM>)“, darunter ein kurzer Plan. Das belegt den Punkt.
b) Umsetzen, mit Tests. Kleine, verständliche Commits.
c) Prüfen: `AP_PR=<PR> bash docs/autopilot/pruefen.sh` (bei Folgen `--folgen`), sonst die Befehle aus `CLAUDE.md`.
d) Unabhängige Prüfung. Bei Folgen ist das das Lektorat (FOLGEN-WERKSTATT). Sonst ein Unteragent mit `model: opus`, der nur den Diff (`git diff origin/main...HEAD`), den Punkt aus der Arbeitsliste, die FESTEN REGELN aus dem Kopf und das Versprechen bekommt. Er sucht Fehler, Brüche des Versprechens, Sicherheits- und Datenschutzlücken, Regelverstöße, fehlende Tests und Doku-Drift, ordnet seine Befunde nach Wirkung (hoch: Kind, Daten, Geheimnis, feste Regel, Versprechen, kaputt im normalen Gebrauch; sonst klein) und nennt höchstens zehn. Hohe behebst du; kleine behebst du, wenn es wenige Minuten kostet, sonst nennst du sie im Bericht. Verworfene nennst du mit Grund.
e) In `docs/autopilot/backlog.md` den Status des Punkts setzen: „erledigt (PR #n, TT.MM.JJJJ)“ oder „offen (Teil k von n erledigt, PR #n)“. Folgepunkte nur nach ARBEITSLISTE MIT MASS; sie kommen unten unter „Neue Punkte“ dazu (ID nach den Regeln der Datei, mit Rolle, Prio, Ziel, „Fertig, wenn“; höchstens 800 Zeichen je Punkt).
f) PR-Text: erste Zeile „Status: fertig“, unten der Abschnitt „## Bericht“ (BERICHT). Dann MERGEN.

## 9. Mergen

- Mit Skript: `python3 docs/autopilot/ap.py mergen <PR>`. Rückgabe 3: `git fetch --depth=200 origin main`, `git merge origin/main` in den Branch (kein Rebase, kein Force-Push), Prüfungen erneut, pushen, dann noch einmal. Rückgabe 2: noch einmal aufrufen (höchstens viermal). Rückgabe 1 oder 5: Ursache beheben. Rückgabe 4: nicht von Hand mergen; Grund im Bericht nennen.
- Von Hand: Liegt main inzwischen weiter, erst wie oben main einmergen. Warten, bis alle Checks des letzten Commits fertig sind (alle 60 Sekunden nachsehen, höchstens 30 Minuten). Gemergt wird nur, wenn alle Checks „success“, „skipped“ oder „neutral“ sind und alle Pflicht-Checks mit „success“ gelaufen sind (`PFLICHT_CHECKS` in `docs/autopilot/ap.py`). Rot: Ursache beheben, erneut prüfen. Nach 30 Minuten ohne Ergebnis: PR offen lassen und im Bericht nennen.
- Nach dem Merge: CI auf main abwarten. Rot: sofort reparieren (PR „[Autopilot Reparatur] …“).

## 10. Bericht

- Jeder PR-Text endet mit „## Bericht“: was geändert ist (Dateien); wie geprüft (Befehle und Ergebnisse); unabhängige Prüfung oder Lektorat (Befunde, was behoben, was verworfen und warum); Entscheidungen (vorläufig, Datum, Uhrzeit); „Nicht geprüft“; „Nächste Schritte“ (wer: Manuel oder Claude; wo: in Claude Code, in PowerShell oder am Gerät).
- **Tagesbericht** (Lauf „Planen & Bericht“, höchstens 6 000 Zeichen; nichts aus älteren Berichten wiederholen):
  1. „Für dich wichtig“: höchstens fünf Punkte.
  2. „Zum Lesen oder Anhören“: jede Folge, die seit dem letzten Bericht neu oder überarbeitet ist, mit zwei Sätzen und dem Befehl zum Durchspielen. Dazu der Stand der Staffel in einer Zeile und die Zahlen von `node abenteuer/geruest.mjs` (Wege mit Sieg, erster Versuch gewinnbar, Raten).
  3. „Kaufsignal“: ruht mit dem Gerät (seit 30.11.2026). Eine Zeile: „Gerät ruht; die Bestellung entscheidet der Betreiber.“ Schreib nie selbst „jetzt“.
  4. Eine Tabelle nur für die gemergten PRs; offene PRs; Entscheidungen von Claude (vorläufig, mit Uhrzeit); neue Rechtsrisiken (keine Rechtsberatung); Läufe und Abbrüche durch das Limit; „Nicht geprüft“; „Nächste Schritte“ (für Manuel nur Neues und die drei wichtigsten offenen Schritte).
- Der Wochenbericht hat höchstens 12 000 Zeichen.
- Ablage, wenn das Werkzeug Projects (Claude-Projekt „Ritter Kunibert“) da ist:
  1. Neues Dokument `claude/autopilot-<JJJJ-MM-TT>.md` (Wochenbericht: `claude/autopilot-woche-<JJJJ>-KW<nn>.md`). Erste Zeile: `# Stand <TT.MM.JJJJ>, <HH:MM> – Wochen-Autopilot, Tagesbericht` (oder „Wochenbericht“).
  2. `claude/aufgaben.md` fasst kein Lauf an (seit Fassung 9): Die Datei ist zu lang, um sie sicher zurückzuschreiben; am 01.12.2026 gelang es nicht. Der Tagesbericht ist selbst das Stand-Dokument mit dem neuesten Datum; die Chats finden ihn über die erste Zeile.
- Ohne Projects: den Bericht mit `python3 docs/autopilot/ap.py bericht <Datei>` ablegen. Das Repo ist öffentlich: keine personenbezogenen Daten, keine Beträge aus Manuels Konten.

## Nicht geprüft

- Ein echter Lauf mit Fassung 9. Die Werkzeuge sind mit Tests am Rechner geprüft, auch mit dem Laufprotokoll der Woche bis 04.12.2026 (die Notbremse hätte am Di 01.12. um 06:37 gegriffen).
- Der Faktor 2 für Fable im Wochenbudget ist geschätzt, nicht gemessen. Wie viel die Chats des Betreibers vom Wochenlimit brauchen, sieht kein Werkzeug.
- Ob die Werkstatt mit dem Gerüst bessere Folgen schreibt; das zeigt erst Tag 3.
- Ob Lektorat und Hörprobe durch Claude die Folgen wirklich besser machen. Das Urteil hat der Betreiber.

## Nächste Schritte

- **Betreiber:** Folgen lesen oder hören und im Chat sagen, was nicht stimmt. Daraus wird ein Punkt mit Vorrang.
- **Claude (Chat):** nach der ersten Woche mit Fassung 9 die Berichte lesen: Griff das Limit erst im Endspurt? Dann stimmt der Faktor. Sonst die Zeile „Gewichte im Wochenbudget“ in `fahrplan.md` nachstellen.
