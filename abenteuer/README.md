# Abenteuer-Folgen (Richtung C, Stufe 1)

Hier liegen Kunibert-Folgen, bei denen das Kind mit drei Tasten mitentscheidet. Sie laufen ohne Netz, ohne Mikrofon und ohne Sprachmodell. Was das Produkt sein soll, steht in [`docs/Produkt-Richtung-C.md`](../docs/Produkt-Richtung-C.md).

## Ausprobieren

```bash
node abenteuer/pruefen.mjs                 # prüft die Staffel und alle Folgen
node abenteuer/spielen.mjs                 # den nächsten Tag als Text spielen: 1 Schwert, 2 Schild, 3 Laterne
node abenteuer/spielen.mjs --tag 1         # einen Tag noch einmal erleben (spätere Tage sind danach wieder offen)
node abenteuer/spielen.mjs --spieler 3     # mehrere Kinder: die Wahl geht reihum
node abenteuer/spielen.mjs --gute-nacht    # niemand muss drücken: Kunibert entscheidet an jeder Wahl selbst; Absätze mit "gute_nacht" richten sich danach
node abenteuer/spielen.mjs --neu           # von vorn
# an einer Wahl: n = noch einmal hören (letzter Absatz und Frage), d = was Kunibert dabeihat
node abenteuer/vorlesen.mjs --tag 2 --wege # alle Wege eines Tages: Tasten, Wörter, was Kunibert am Abend weiß
node abenteuer/vorlesen.mjs --tag 2 --tasten laterne,schwert   # ein Weg im Wortlaut, ohne Eingabe (für Lektorat und Hörprobe)
node abenteuer/vorlesen.mjs --tag 2 --tasten schild,warten     # "warten" oder "-": Niemand drückt, der Erzähler fragt nach, Kunibert wartet ab
node abenteuer/vorlesen.mjs --tag 1 --gute-nacht               # der Tag, wie er im Gute-Nacht-Modus klingt (ohne --tasten; geht mit --nur-gehoert)
node abenteuer/geruest.mjs                 # die ganze Staffel durchrechnen: Sieg, Sackgassen, Wirkung jedes Worts (docs/Abenteuer-Staffel-1-Geruest.md)
```

Zum Durchklicken im Browser, auch am Handy: `node abenteuer/probe.mjs` schreibt `abenteuer/probe.html`, eine einzelne Datei mit allen Folgen (Vorlage: `probe-vorlage.html`). Sie zeigt auch Entwürfe und ist für Erwachsene zum Ausprobieren, nicht für Kinder. Mit „Vorlesen: an“ spricht die Stimme des Geräts jede Figur etwas höher oder tiefer, und an den Stellen mit ♪ erklingen einfache Platzhalter-Klänge aus dem Browser. „Niemand drückt“ zeigt und spricht beim ersten Mal die Nachfrage der Wahl. Der Knopf „Gute Nacht: aus/an“ beginnt den Tag neu und zeigt ihn so, wie er im Gute-Nacht-Modus klingt: Kunibert entscheidet an jeder Wahl selbst, und die Absätze richten sich danach.

Am Rechner: 1, 2 oder 3 einmal tippen, um die Bedeutung zu hören, noch einmal dieselbe Zahl, um zu entscheiden. Leere Eingabe heißt „niemand drückt“: Der Erzähler fragt einmal nach (mit der `nachfrage` der Wahl, sonst mit der Frage), dann wartet Kunibert ab (Abschnitt „Abwarten“). Der Stand liegt in `abenteuer/stand.json` (nicht im Repo). Mit Ton: Abschnitt „Anhören“.

## Anhören (Ton am Rechner)

Zum Probehören für Erwachsene. Die Stimme kommt von Pocket TTS auf dem eigenen Rechner; sie ist künstlich, und so muss Kunibert später nicht klingen. In PowerShell im Repo-Ordner, während Pocket TTS läuft (Adresse wie beim Probelauf, im Beispiel Port 8001):

```powershell
$env:PICASTAI_POCKET_TTS_URL = "http://127.0.0.1:8001"; npm run abenteuer:vertonen
node abenteuer/spielen.mjs --ton --neu
```

Die erste Zeile erzeugt zu jedem Absatz, jeder Frage und jeder Ansage eine WAV-Datei in `abenteuer/ton/` (nie im Repo). Das dauert beim ersten Mal lange; was schon da ist, wird nicht neu erzeugt, und nach einer geänderten Folge entstehen nur die geänderten Sätze neu. `-- --tag 1` beschränkt es auf einen Tag, `-- --liste` zeigt nur, wie viel fehlt. Die zweite Zeile spielt wie bisher, nur mit Ton: 1, 2 oder 3 einmal tippen, um die Ansage zu hören, noch einmal dieselbe Zahl, um zu entscheiden. Fehlt eine Tondatei, bleibt es bei diesem Absatz beim Text.

Eine Stimme, die sich verstellt (Wort des Betreibers, 29.11.2026, 14:44): Alle Figuren spricht dieselbe Stimme. In `abenteuer/stimmen.json` steht je Figur `hoehe` (1 = unverändert; 0,8 bis 1,25) und `tempo` (0,8 bis 1,2). Der Schmied spricht tiefer, die Wirtin höher, die alte Frau langsamer. Nach einer Änderung erzeugt `npm run abenteuer:vertonen` nur die Sätze dieser Figur neu. Ob die Werte gut klingen, entscheidet ein Hörtest des Betreibers. Geräusche: Liegt in `abenteuer/klang/` eine Datei `<klang>.wav` (zum Beispiel `bruellen.wav`), spielt `spielen.mjs --ton` sie mit dem Absatz (siehe „Klang und Stimme zusammen“); sonst zeigt es nur die Zeile „(Klang: …)“. Kandidaten mit Lizenz nennt [`docs/recherche/sprecher-und-geraeusche.md`](../docs/recherche/sprecher-und-geraeusche.md); die Dateien selbst kommen nie ins Repo (Punkt N1130-1220-a).

**Geräusche und Musik aufnehmen (seit 01.12.2026, Punkt N1201-1130-a).** Im Tonstudio (`npm run abenteuer:aufnehmen`) öffnet der Knopf „Geräusche und Musik“ eine zweite Ansicht: je Klang die Beschreibung, die Länge, die er haben soll, und mehrere Versuche (Brüllen fünf, sonst drei). Jeder Versuch liegt roh in `abenteuer/klang-eigen/<name>/versuch-<n>.wav`; „Diesen nehmen“ schneidet die Stille ab, blendet kurz ein und aus und bringt den Klang auf den Pegel seiner Art (Geräusch −20 dB, Musik −25 dB, `abendlied` −28 dB; die Sprache steht bei −18 dB), Spitze höchstens 0,7. Seit 01.12.2026 wird dabei kein 30-ms-Stück lauter als die laute Sprache (−18 dB): Ein kurzer Schlag über leisem Grund würde sonst bis zur Spitze hochgezogen. Das Ergebnis ist `abenteuer/klang/<name>.wav`; beide Ordner stehen in `.gitignore`. `wind` nimmt niemand auf: `npm run abenteuer:wind` erzeugt ihn (`abenteuer/wind.mjs`, immer gleich, hoch und wehend, damit er sich vom tiefen Brüllen unterscheidet). Wo die Klänge in Tag 1 und 2 stehen: [`docs/Musik-Geraeusche-Stellen.md`](../docs/Musik-Geraeusche-Stellen.md).

**Klang und Stimme zusammen (seit 07.12.2026, Frage des Betreibers 11:58; Entscheidung von Claude, vorläufig).** Bisher kam erst das ganze Geräusch, dann der Satz; dazwischen entstand eine Pause, und der Klang stand für sich. Jetzt regelt [`mischen.mjs`](mischen.mjs) je Klang, wie er zum Absatz kommt:

- **unter** (alle Geräusche außer Brüllen und Wind): Der Klang fängt allein an, damit man ihn erkennt (1,2 s, bei kurzen Klängen 70 % ihrer Länge). Dann setzt die Stimme ein, der Klang läuft 12 dB leiser unter ihr weiter. Ist er länger als der Satz, wird er danach in 0,8 s ausgeblendet. Gemischt wird ins erste Tonstück des Absatzes.
- **allein** (`bruellen`, `wind`): wie bisher, erst der ganze Klang, dann der Text. Beide sind Spielmechanik (Takt, Frage 3 an Tag 6 und 7) und sollen klar und wiedererkennbar sein. Im Takt bleibt jeder Klang allein, weil das Fenster so lang ist wie der Klang.
- **ausklang** (`abendlied`): Die Musik liegt leise unter dem letzten Satz, wird danach in 1 s lauter und spielt zu Ende. Gemischt wird ins letzte Tonstück.

Die Firmware spielt immer nur eine Datei. Darum mischt `karte.mjs` beim Bauen der Karte Klang und Stimme zu einem Tonstück; der Absatz hat dann keinen eigenen Klang (`0xFFFF`). Format und Firmware bleiben gleich. Ein gemischtes Stück hat eine eigene Nummer (Stimme, Text, Klang-Variante); `inhalt.json` zeigt `klang`, `mischung` und `gemischt`. Fehlt der Klang, bleibt die Stimme allein. Die Mischung wird nie lauter als 0,95 (sonst wird das ganze Stück leiser, nichts abgeschnitten). `spielen.mjs --ton` mischt genauso (in eine Datei im Temp-Ordner). Ob 12 dB und 1,2 s gut klingen, entscheidet das Ohr; die Werte stehen oben in `mischen.mjs`.

**Varianten (seit 07.12.2026, Wort des Betreibers: „nimm doch einfach für jedes mal, wenn das geräusch wieder vorkommt, eine andere variante. so kannst du alle benutzen“).** `npm run abenteuer:klang-alle` nimmt alle hörbaren Versuche jedes Klangs (oder nur der genannten: `npm run abenteuer:klang-alle -- topf hammer`), bereitet sie auf wie „Diesen nehmen“ und legt sie als `abenteuer/klang/<name>.wav` (Variante 1), `<name>.2.wav`, `<name>.3.wav` … ab, höchstens neun. „Diesen nehmen“ im Tonstudio heißt dagegen: nur diese eine Fassung, die Varianten fallen weg. Die Karte (`karte.mjs`) gibt jedem Vorkommen eines Klangs die nächste Variante, in der Reihenfolge Folge, Knoten, Absatz (1, 2, 3, 1, …); Variante 1 behält ihre Nummer, die weiteren kommen ans Ende der Klang-Liste. Die Firmware merkt davon nichts, das Format der Karte bleibt. Der Abspieler am Rechner (`spielen.mjs --ton`) nimmt bei jedem Abspielen die nächste Variante. Das gilt auch für das Brüllen im Takt: Das Fenster ist so lang wie die jeweilige Variante (6,8 bis 8,3 s). Gelesen wird beim Aufbereiten nur der `data`-Block einer WAV-Datei; Blöcke dahinter (zum Beispiel ein C2PA-Herkunftsnachweis) bleiben unberührt.

**Geräusche und Musik mit ElevenLabs (seit 06.12.2026, Wort des Betreibers: Geräusche 20:57, Musik 21:32).** `npm run abenteuer:klang-ki` erzeugt die Geräusche aus [`klang-ki.json`](klang-ki.json) (Brüllen fünf Versuche, sonst drei; Beschreibung auf Englisch, Länge in Sekunden; seit 06.12.2026 auch `hammer`, `knistern`, `bach` und `hahn`, die vorher von Freesound kommen sollten) mit der Schnittstelle für Soundeffekte und legt sie als Versuche auf freie Nummern in `abenteuer/klang-eigen/<name>/` (eigene Aufnahmen bleiben). Dazu die vier Musikstücke unter `musik.stuecke` (Eleven Music, Modell `music_v2_5`, nur Instrumente, Längen wie im Musik-Plan: `morgenlied` 8 s, `abendlied` 20 s, `aufbruch` 12 s, `berg_kalt` 25 s). Auswählen und fürs Gerät aufbereiten wie oben im Tonstudio; Musik wird dort nach dem Musik-Plan geblendet (1,5 s ein, 2 s aus, `abendlied` 4 s aus). Ein gemeinsames Motiv ist bei getrennt erzeugten Stücken nicht sicher: zuerst das Morgenlied wählen und die anderen danach aussuchen. `--nur <name>` für ein Geräusch oder Stück, `--liste` zeigt nur, was fehlt. Schlüssel wie beim Vertonen (`ELEVENLABS_API_KEY`). Der Schlüssel braucht bei ElevenLabs die Rechte „Sound Effects“ und „Music“. ElevenLabs liefert Geräusche und Musik in Stereo; das Werkzeug mittelt sie seit 07.12.2026 auf Mono (`zuMono`). Die Versuche vom 07.12., 10:45 hat Claude nachträglich umgewandelt; die Stereo-Originale liegen in `abenteuer/klang-eigen/_stereo-roh/` (nur auf dem PC). Schlägt etwas fehl, nennt die letzte Zeile den Grund (nur Status, nie Text des Dienstes); bei Status 401, 402 oder 403 hört der Lauf gleich auf. Kosten laut ElevenLabs: 40 Credits je Sekunde (alle 11 Geräusche zusammen rund 186 s, also rund 7.400 Credits; Stand der Doku 06.12.2026).

**Neu schneiden (seit 07.12.2026).** Die Zeitmarken von ElevenLabs lagen an Tag 1 oft ein paar Zehntelsekunden neben den Satzgrenzen; dann begann ein Satz mit dem Ende des vorigen oder hörte zu früh auf. Seitdem schneidet `vertonen-ki.mjs` an der leisesten Stelle in der Nähe der Marken (bis 0,5 s daneben, in der Mitte der Pause) und hebt jede Antwort in `abenteuer/ton-ki-roh/` auf (nie im Repo). `npm run abenteuer:vertonen-ki -- --tag 1 --neu` schneidet neu und überschreibt; was aufgehoben ist, kostet dabei nichts.

**Einzeln nachsprechen (seit 07.12.2026, Rückmeldung des Betreibers: „der Satz der Glühkasten ist zwischendurch abgehackt“).** Auch nach dem Schneiden an der leisesten Stelle bleiben einzelne Sätze unsauber: Das letzte Wort fehlt halb, oder am Ende hängt schon der Anfang des nächsten Satzes (gemessen an Tag 3: rund 18 von 396). `npm run abenteuer:vertonen-ki -- --einzeln` findet diese Sätze an den fertigen Dateien (`unsauber` in `vertonen-ki.mjs`: Anfang oder Ende weniger als 35 dB unter dem Lautesten, oder nach 150 ms Stille wieder Sprache in den letzten 0,8 s) und spricht jeden für sich neu. Dann muss nichts geschnitten werden. Es kostet nur die Zeichen dieser Sätze; `--liste` zählt nur. Achtung: `--neu` mit `--tag` stellt die Abschnitte anders zusammen als ohne `--tag`; dann passen die gespeicherten Antworten nicht, und fast alles wird neu gesprochen.

**Abgeschnittene Ränder (seit 06.12.2026, 22:00).** Manchmal hört eine Antwort von ElevenLabs mitten im letzten Wort auf oder beginnt ohne Luft (gemessen an Tag 1: 2 von 18 Abschnitten). `vertonen-ki.mjs` erkennt das (die ersten oder letzten 30 ms liegen weniger als 40 dB unter dem Lautesten; sauber sind es 59 bis 85 dB) und spricht den Abschnitt einmal neu, auch wenn er aus `abenteuer/ton-ki-roh/` kommt. Das kostet nur die Zeichen dieses Abschnitts; genommen und aufgehoben wird die bessere Antwort. Bleibt ein Rand abgeschnitten, blendet das Werkzeug dort 30 ms weich aus. Am Anfang und Ende einer Antwort bekommt der Satz die fehlende Luft als Stille (vorn 0,12 s, hinten 0,3 s). Die letzte Zeile nennt „Am Rand abgeschnitten: … neu gesprochen“ und, wenn nötig, „noch abgeschnitten“: dann später noch einmal `--neu`.

**Geladene Klänge schneiden (seit 01.12.2026, Punkt N1130-1220-a).** Für Klänge aus einer geladenen Datei (bis 06.12.2026 waren dafür `hammer`, `knistern`, `bach`, `hahn` von Freesound unter CC0 gedacht, jetzt kommen sie von ElevenLabs; Freesound bleibt der Ausweg, wenn ein Versuch nicht passt; Kandidaten in [`docs/recherche/sprecher-und-geraeusche.md`](../docs/recherche/sprecher-und-geraeusche.md), Nachtrag vom 01.12.2026), und für eigene Musik aus einem anderen Programm. Die geladene Datei bleibt außerhalb des Repos, zum Beispiel im Ordner Downloads. In PowerShell im Repo-Ordner:

```powershell
node abenteuer/klang.mjs
node abenteuer/klang.mjs bach "$HOME\Downloads\bach.wav" --von 12 --bis 17
```

Die erste Zeile zeigt, welche Klänge in `abenteuer/klang/` liegen, welche fehlen und ob einer zu laut ist, zu lang ist oder plötzlich laut wird; gleich, ob er aus dem Tonstudio, aus diesem Befehl oder von Hand kommt. Die zweite nimmt aus der geladenen Datei das Stück von Sekunde 12 bis 17 und schreibt `abenteuer/klang/bach.wav` (nie im Repo). Der Befehl macht aus allen Kanälen einen, rechnet auf 24 000 Hz um, blendet ein und aus, bringt den Klang auf den Pegel seiner Art wie das Tonstudio (Geräusch −20 dB, Musik −25 dB, `abendlied` −28 dB) und hängt kurze Stille an. Derselbe Aufruf ergibt dieselbe Datei. Die Konsole nennt nur Zahlen, nie den Namen der geladenen Datei: Bei Freesound steht darin, wer den Klang hochgeladen hat.

Regeln, die der Befehl festhält (Tests in `abenteuer/klang.test.mjs`):

- **Anschwellen:** Ein Geräusch wird mindestens 0,3 s eingeblendet. Klänge schwellen an und erschrecken nie. Ausnahme sind `hammer` und `steinchen`; dort ist der Anschlag der Klang. Länger geht mit `--ein`. Ausgeblendet wird 0,5 s (bei `hammer` und `steinchen` 0,3 s); das stellt `--aus`.
- **Nie laut:** Es gilt die strengste von drei Grenzen. Erstens der Pegel der Art (die lautesten 10 % des Klangs). Zweitens ist kein 30-ms-Stück lauter als die laute Sprache (−18 dB): Auch ein kurzer Schlag über leisem Grund bleibt so leise. Der Wert ist vorläufig; ob er passt, entscheidet das Ohr. Drittens bleibt die Spitze unter der lautesten Stimme in `abenteuer/ton/` und `abenteuer/ton-eigen/` (gibt es beide, zählt die leisere) und nie über 0,7. Das Gerät macht Ton nur leiser: Wie laut ein Klang neben der Stimme ist, legt die Datei fest.
- **Plötzlich laut:** Wird ein Klang mittendrin in 30 ms viermal so laut (12 dB), nennt der Befehl die Sekunde. Er ändert dort nichts. Ob es stört, entscheidet das Ohr; meist hilft ein anderer Ausschnitt.
- **Länge:** Ein Klang ist höchstens doppelt so lang wie geplant und nie länger als 30 s. Sonst verlangt der Befehl einen Ausschnitt, denn die Geschichte wartet, solange ein Klang spielt. Geplant sind für `hammer` 2 bis 4 s, `knistern` 3 bis 5 s, `bach` 4 bis 6 s, `hahn` 2 bis 3 s, `bruellen` 6 bis 14 s (Einschätzung von Claude, vorläufig); für die übrigen gilt die Länge aus dem Tonstudio.
- **Musik** blendet er nach dem Musik-Plan: 1,5 s ein, 2 s aus (`abendlied` 4 s), danach 0,4 s Stille. Bringt ein Stück seine Blenden schon mit, geht es kürzer (`--ein 0.03 --aus 0.03`). Dann erinnert ein Hinweis an den Plan, und ein harter Anfang fällt auf.

Die Quelle muss eine WAV-Datei sein (jede Abtastrate, 8 bis 32 Bit, auch Stereo). FLAC oder MP3 vorher in WAV umwandeln, zum Beispiel mit Audacity; die Fehlermeldung sagt, was die Datei ist. `--ordner <Ordner>` nimmt einen anderen Ordner als `abenteuer/klang/`; die Datei heißt immer wie der Klang. `wind` lädt niemand (`npm run abenteuer:wind`); Aufnahmen mit dem Mikrofon gehen über das Tonstudio. Das Brüllen tiefer und langsamer machen kann der Befehl nicht (Punkt N1201-1130-a, Teil 2). Lizenz, Kurzadresse und Abrufdatum eines geladenen Klangs notierst du selbst (Recherche, Abschnitt 3.2). Wie ein Klang klingt, kann nur ein Mensch hören: Der Befehl misst Länge, Pegel und Spitze.

Noch nicht gebaut: die feste Wartezeit an einer Wahl (bisher wartet der Abspieler auf die Eingabetaste), ein eigener Klang je Taste und der Klang zur Bestätigung.

## Speicherkarte für das Gerät

Das Grundgerät liest die Folgen von einer microSD-Karte. `npm run abenteuer:karte` baut ihren Inhalt aus den Folgen und aus den Tondateien in `abenteuer/ton/` (vorher: `npm run abenteuer:vertonen`). In PowerShell im Repo-Ordner:

```powershell
npm run abenteuer:karte -- --mit-entwuerfen
```

Das Ergebnis liegt in `abenteuer/karte/` (nie im Repo). Den Ordner `KUNIBERT` daraus auf die oberste Ebene einer microSD-Karte kopieren (FAT32, höchstens 32 GB).

| Auf der Karte | Inhalt |
| --- | --- |
| `KUNIBERT/STAFFEL.KB` | alle Folgen in einer kleinen Datei, die die Firmware ohne JSON liest: Knoten, Wahlen, Weichen, Bedingungen. Kein Text, nur Nummern von Tonstücken |
| `KUNIBERT/T/00000.WAV` … | je gesprochenem Stück eine Tondatei (mono, 16 Bit, 24 000 Hz), auch Fragen, Nachfragen, Ansagen der Tasten und die festen Sätze |
| `KUNIBERT/K/00000.WAV` … | die Klänge aus `staffel.klaenge`, in ihrer Reihenfolge; fehlt eine Datei, bleibt die Stelle still |
| `KUNIBERT/STAND.TXT` | schreibt das Gerät selbst: je gespieltem Tag eine Zeile `<Folge>: wort wort`, am Ende die Zeile `#ENDE`. Nur die Geschichte, nichts über das Kind. Löschen heißt: von vorn beginnen |

`abenteuer/karte/inhalt.json` bleibt am Rechner: welche Nummer welcher Satz ist und wozu noch Ton fehlt.

- **Freigabe:** Ohne `--mit-entwuerfen` kommen nur Folgen mit `"freigabe": "freigegeben"` auf die Karte, vom ersten Tag an ohne Lücke. Eine Karte mit Entwürfen ist nur für Tests durch Erwachsene.
- **Lauter für den kleinen Lautsprecher (seit 07.12.2026):** Die Karte hebt alle Tondateien um einen Gewinn an, der aus dem Median der Sprachstücke kommt (Ziel −13 dBFS, höchstens +12 dB, nie leiser), und begrenzt die Spitzen weich bei −1 dBFS (`abenteuer/lauter.mjs`). Die Abstände zwischen den Stücken bleiben. Anlass: Am Gerät war selbst Stufe 10 zu leise. Ohne: `--ohne-lauter`.
- `--nur-daten` schreibt keine Tondateien. `--luecken-erlaubt` meldet keinen Fehler, wenn Tonstücke fehlen (das Gerät überspringt sie dann).
- `--bis-tag <n>` nimmt nur Tag 1 bis n auf die Karte, zum Beispiel solange ein freigegebener Tag noch nicht vertont ist (`npm run abenteuer:karte -- --bis-tag 3 --ziel ..\karte-format6`).
- Die Logik auf dem Gerät (`firmware/esp32-s3/main/kb_abenteuer.c`) ist dieselbe wie in `folge.mjs`. Der Test `abenteuer/karte.test.mjs` spielt jeden Weg durch jede Folge und dazu zufällige Tasten auf beiden Wegen und vergleicht, was zu hören wäre und was Kunibert danach weiß. Wer `folge.mjs` ändert, ändert auch `kb_abenteuer.c`; sonst schlägt dieser Test fehl.
- Ändert sich das Format der Datei, steigt `FORMAT` in `karte.mjs` und `KB_ABT_FORMAT` in `kb_abenteuer.h`. Eine Firmware lehnt eine Karte mit fremder Formatnummer ab. Seit 07.12.2026 gilt Format 6: KI-Hinweis als feste Sätze (seit 17:44 nicht gesprochen, Wort des Betreibers), Titel je Folge für „Alte Tage noch einmal“ (Laterne im Bereitschaftszustand) und Rückblick je Folge (Schild beim Start halten; Sätze in `staffel-1.json` unter `rueckblick`, geprüft von `pruefeStaffel`). Karte und Firmware gehören zusammen neu gebaut. Die neuen Sätze bekommen Nummern hinter allen anderen; die bisherigen Tonstücke behalten ihre Nummern. Bedienung am Gerät: `firmware/esp32-s3/README.md`, Abschnitt „Die Tasten“.

Stand 29.11.2026: Die Karte lässt sich bauen und am Rechner mit der Logik der Firmware durchspielen. Auf einem Gerät ist nichts gelaufen; die Teile der Firmware für Karte, Ton und Tasten gibt es noch nicht (`firmware/esp32-s3/README.md`, Abschnitt „Stufe 1“).

## Die drei Tasten

| Taste | Bedeutung in jeder Folge |
| --- | --- |
| Schwert | mutig vorangehen. Nie: zuschlagen oder kämpfen |
| Schild | behutsam sein, jemanden schützen, mit Bedacht handeln |
| Laterne | genau hinsehen, nachfragen |
| keine Taste | abwarten: nichts tun und sehen, was geschieht (seit 30.11.2026) |

**Zweimal drücken (Idee des Betreibers, 29.11.2026, 12:44):** Der Erzähler stellt nur die Frage. Der erste Druck auf eine Taste sagt an, was sie hier bedeutet. Erst der zweite Druck auf dieselbe Taste entscheidet. So kann ein Kind alle drei Wege anhören, bevor es wählt, und ein Versehen entscheidet nichts. In `folge.mjs` ist das die Funktion `druecke`. Die erste Folge erklärt das einmal, direkt vor der ersten Wahl (zwei Absätze im Knoten `bruecke`).

**Eine Ansage nennt die Tat, nicht die Taste.** „Hingehen und die Schuppe aufheben“, nicht „Mutig hingehen …“: Was das Schwert heißt, weiß das Kind schon. Eine Ansage ist ein kurzer Satz (höchstens 110 Zeichen).

Keine Taste ist verboten, und der Erzähler tadelt nie. Aber jede Wahl hat Folgen: Mut kann zu forsch sein, Vorsicht kann etwas verpassen. Den Drachen zu besiegen soll eine echte Herausforderung sein (Wort des Betreibers, 29.11.2026). Wie, steht in [`docs/Abenteuer-Staffel-1.md`](../docs/Abenteuer-Staffel-1.md).

**Abwarten: die vierte Wahl (Idee des Betreibers, 30.11.2026, 16:24).** Drückt niemand, fragt der Erzähler einmal nach: mit der `nachfrage` dieser Wahl, und wenn sie keine hat, mit der Frage noch einmal. Drückt wieder niemand, wartet Kunibert ab. Das ist ein eigener Weg mit eigenem Text und eigenen Folgen, keine Notlösung. Die Regeln (Auslegung von Claude, vorläufig):

- **Meist kostet Abwarten etwas Kleines.** Wer nicht wählt, für den wählt ein anderer oder der Tag: Eine Gelegenheit ist vorbei, der halbe Tag ist fort, der Schmied bedient erst die anderen. Nur am großen Tag im Berg kostet Zögern oft die Umkehr. Grund: Oft drückt ein Kind nicht, weil es abgelenkt oder kurz weg ist. Das soll nicht meistens zum Scheitern führen.
- **An wenigen, festen Stellen ist Abwarten die kluge Wahl** (in der Datei `"gut": true`): zwei bis drei je Staffel, eine davon am großen Tag. Nie zufällig: Der Hinweis steht vorher in der Geschichte. Vorbild ist die erste Geschichte von Kunibert („Dann geh nicht hinein“).
- **Der Erzähler sagt keinen festen Satz dazu.** Der erste Absatz des Wegs erzählt hörbar, dass Kunibert abwartet. Er tadelt das Abwarten nie und lobt es nie; die Geschichte zeigt, was daraus wird.
- **Schild ist nicht Abwarten.** Mit dem Schild handelt Kunibert behutsam und mit einem Ziel (zählen, sich verbergen, jemanden schützen). Ohne Taste lässt er geschehen.
- **Wer nie drückt, gewinnt nie.** `node abenteuer/geruest.mjs` rechnet es nach und zeigt, wo Abwarten etwas bringt.
- **Gute Nacht** (`--gute-nacht`, am Gerät später ein eigener Modus): Niemand muss drücken. Kunibert entscheidet an jeder Wahl gleich selbst, auf dem ruhigsten Weg (`ohne_wahl`), mit dem festen Satz `KUNIBERT_ENTSCHEIDET`. Abwarten und Nachfrage gibt es dort nicht, und ein eingeschlafenes Kind verpasst nichts. Sätze, die nur ohne Gute Nacht stimmen (zum Beispiel „Drückst du gar nichts, wartet Kunibert ab“), bekommen die Bedingung `{ "nicht": "gute_nacht" }` (Abschnitt „Format einer Folge“).
- **Ein Tag ganz ohne Druck zählt nicht (Rückmeldung des Betreibers, 04.12.2026).** Hat Kunibert an einem Tag abgewartet und hat bis zum Ende niemand eine einzige Taste gedrückt (auch nicht leiser oder lauter), ist vermutlich niemand da: Das Kind ist eingeschlafen oder weggegangen. Der Tag läuft zu Ende, wird aber nicht gespeichert und beginnt beim nächsten Mal von vorn. Ein Druck genügt, damit der Tag zählt; ein Kind, das mit Absicht abwartet, kommt also weiter. Die Erzähltaste zum Start zählt nicht mit. Ohne Tasten-Platine (Gute Nacht) gilt das nicht. Am Gerät: `kb_bed_spiele_tag` und `kb_karte_tag_zaehlt` (`firmware/esp32-s3/main/`). Der Abspieler am Rechner speichert wie bisher.
- Das Gerät misst dabei nichts über das Kind: Es zählt nur die Wartezeit an dieser einen Wahl und, bis der Tag zu Ende ist, ob überhaupt eine Taste kam. Danach vergisst es beides; gespeichert wird davon nichts.

Tag 1 sagt es einmal, dort, wo die Tasten erklärt werden: „Drückst du gar nichts, wartet Kunibert ab. Auch das ist eine Wahl.“

Spielen mehrere Kinder, bekommt jedes eine Rolle (wer das Schwert, den Schild oder die Laterne trägt). Der Erzähler ruft reihum eine Rolle auf; dieses Kind entscheidet und darf jede Taste drücken.

## Format einer Folge

Eine Folge ist eine JSON-Datei in `folgen/`: `id`, `titel`, `freigabe`, `start` und `knoten`. Jeder Knoten hat `text` (Absätze), wahlweise `merkt`, und genau eins von:

- `"weiter": "<Knoten>"`: Es geht ohne Taste weiter.
- `"frage"`, `"wahl"`, `"warten"` und `"ohne_wahl"`: je Taste `sagt` (was die Taste hier bedeutet), `ziel` (nächster Knoten) und wahlweise `merkt`. `"warten": { "ziel": "<Knoten>", "merkt": …, "gut": true }` ist der Weg, wenn niemand drückt (Abwarten): ein eigener Knoten, nicht das Ziel einer Taste, ohne `sagt`; `merkt` und `gut` nur, wenn nötig. `ohne_wahl` nennt die Taste, die im Gute-Nacht-Modus gilt: den ruhigsten Weg. Im Lauf steht nach dem Abwarten `warten` in `lauf.tasten` (`WARTEN` in `folge.mjs`). Karte: Format 4. Dazu wahlweise `"nachfrage": "<Text>"` (siehe unten).
- `"weiche": [{ "wenn": <Bedingung>, "ziel": "<Knoten>" }, …, { "ziel": "<Knoten>" }]`: Es geht ohne Taste weiter, je nachdem, was Kunibert weiß. Der letzte Weg hat keine Bedingung.
- `"ende": true`: Der Tag ist aus.

**Noch einmal und was Kunibert dabeihat (seit 30.11.2026, Vorschläge 1 und 6 aus [`docs/Kunibert-Bogen.md`](../docs/Kunibert-Bogen.md)).** Steht eine Wahl an, wiederholt ein kurzer Druck auf die Erzähltaste den letzten Absatz dieses Knotens und die Frage (`nochmal` in `folge.mjs`, `kb_abt_nochmal` in der Firmware). Ein langer Druck sagt, was Kunibert bei sich trägt: den Satz `DABEI_ANFANG` (`ton.mjs`) und die Dinge aus `staffel.dabei` (`[{ "wenn": Bedingung, "text": "…" }]`, höchstens zwölf, kurze Sätze ohne wörtliche Rede), deren Bedingung gilt (`dabei`, `kb_abt_dabei`). Nur Dinge, nie Wissen: Eine Liste dessen, was Kunibert weiß, wäre ein Knopf für Lösungen. Ein Ding, dessen Wort noch keine Folge merkt (zum Beispiel das Seil von Tag 4), kommt erst mit dieser Folge auf die Karte. Daran hängt das Format 2 der Karte.

**Im Takt drücken (seit 30.11.2026, Vorschlag 3 aus [`docs/Kunibert-Bogen.md`](../docs/Kunibert-Bogen.md)).** Ein Knoten mit `weiter` kann `takt` haben: `{ "frage": "…", "vorher": Absatz, "fenster": Absatz, "frueh": Knoten, "ziel": Knoten }`. Nach dem Text sagt der Erzähler die Frage, dann kommt `vorher` (zum Beispiel der Drache schnuppert), dann `fenster` (zum Beispiel das Brüllen). Wer während Frage oder `vorher` drückt, ist zu früh (`frueh`); wer während `fenster` drückt, ist im Takt (`ziel`); wer nicht drückt, geht nach `weiter`. Welche Taste, ist gleich. Beide Absätze haben keine Bedingung, sonst gelten die Regeln eines Absatzes (Klang, Stimmen). Im Lauf steht der Ausgang als `zu_frueh`, `im_takt` oder `abgewartet` in `lauf.tasten` (`TAKT` in `folge.mjs`). `spielen.mjs` fragt nach jedem Teil („t“ = jetzt drücken), `vorlesen.mjs --tasten …,im_takt` nimmt den Ausgang wie eine Taste, die Probe-Seite zeigt drei Knöpfe. Wer zu früh drückt, hört `fenster` nicht mehr: `spielen.mjs` erzählt es dann nicht, und `vorlesen.mjs --nur-gehoert` lässt es weg. Karte: Format 3 (Knotenart 4). Höchstens eine Stelle je Staffel (Regel 8 im Gerüst).

**KI-Stimme mit ElevenLabs (seit 06.12.2026, [`docs/Stimme.md`](../docs/Stimme.md)).** `npm run abenteuer:vertonen-ki` vertont die freigegebenen Folgen mit den Stimmen aus [`stimmen-ki.json`](stimmen-ki.json): Erzähler ist der Stimmklon des Betreibers, die Figuren sind eigene Stimmen aus dem Stimmendesign (Namen der Stimmen im Konto, keine Geheimnisse). Den Schlüssel liest das Werkzeug nur aus der Umgebungsvariablen `ELEVENLABS_API_KEY` (in PowerShell einmalig `setx ELEVENLABS_API_KEY "<Schlüssel>"`, dann ein neues Fenster); er steht nie im Repo und nie in der Konsole. Gesprochen wird Abschnitt für Abschnitt über die Dialog-Schnittstelle (eine Stelle der Geschichte, höchstens 1.800 Zeichen), damit die Sätze im Zusammenhang klingen; dann wird an den Zeitmarken in einzelne Sätze geschnitten, auf 24 000 Hz mono und denselben Sprachpegel wie die eigenen Aufnahmen gebracht und in `abenteuer/ton/` gelegt (nie im Repo). Die Kennung im Dateinamen enthält Modell und Stimme: Wird eine Stimme ersetzt, entstehen neue Dateien, die alten bleiben liegen. Was schon da ist, wird weder neu gesprochen noch überschrieben. `--liste` sendet nichts und zeigt, wie viele Zeichen (rund so viele Credits) ein Lauf kostet; `--tag <n>` nur einen Tag; `--mit-entwuerfen` auch Entwürfe (nur zum Probehören für Erwachsene). Danach wie gewohnt: `node abenteuer/spielen.mjs --ton` und `npm run abenteuer:karte`.

**Selbst einsprechen (seit 30.11.2026, [`docs/Stimme.md`](../docs/Stimme.md)).** `npm run abenteuer:aufnehmen -- --tag 1` startet eine Seite nur auf diesem Rechner (`http://127.0.0.1:8765/`); ihr kleiner Server nimmt nur Anfragen dieser Seite an und weist andere Webseiten im Browser ab. Sie zeigt Satz für Satz, wer spricht und in welchem Absatz, nimmt im Browser auf, schneidet Stille ab, bringt den Ton auf 24 000 Hz mono und speichert ihn in `abenteuer/ton-eigen/` (nie im Repo). Gespeichert wird nur, was das Gerät spielen kann. Beim Speichern bekommt jede Aufnahme denselben Sprachpegel (rund -18 dB, Spitze höchstens -1 dB), damit kurze Rufe und lange Erzählsätze gleich laut klingen; ältere Aufnahmen gleicht `npm run abenteuer:aufnehmen -- --angleichen` an. Der Dateiname hängt am Text: Ändert sich ein Satz, fehlt nur dieser. Die Nachfrage einer Wahl ist ein eigener Satz in der Liste („Nachfrage, wenn niemand drückt“), und ein Absatz, der am Gute-Nacht-Modus hängt, zeigt über dem Satz „nur bei Gute Nacht“ oder „nicht bei Gute Nacht“. Anhören: `node abenteuer/spielen.mjs --ton --eigene-stimme` (eigene Aufnahme, sonst künstliche Stimme). Auf die Karte: `npm run abenteuer:karte -- --eigene-stimme`.

**Beziehungen für die nächste Staffel (seit 30.11.2026).** `staffel.mitnehmen` nennt höchstens drei Wörter, die in die nächste Staffel mitgehen (Vorschlag 4 aus [`docs/Kunibert-Bogen.md`](../docs/Kunibert-Bogen.md)): nur Beziehungen, keine Dinge. `geruest.test.mjs` prüft für jede Staffel außer der letzten, dass ein Tag zwei oder drei solche Wörter merkt. Wie die nächste Staffel sie liest, kommt mit Teil 2 von Punkt N1205-1300-a (siehe „Mehrere Staffeln“).

**Stimmen und Klänge (seit 29.11.2026).** Ein Absatz kann statt eines Textes ein Objekt sein: `{ "text": "…", "stimmen": ["kutscher", "kunibert"], "klang": "kutsche", "wenn": … }`. `stimmen` nennt für jede wörtliche Rede („…“) im Absatz die Figur, in der Reihenfolge des Textes; alles andere spricht der Erzähler. `klang` ist ein Geräusch zum Absatz; wie es mit der Stimme zusammenkommt, regelt `mischen.mjs` (siehe oben „Klang und Stimme zusammen“). Figuren und Klänge stehen mit einer kurzen Beschreibung in `staffel-1.json` (`figuren`, `klaenge`). Die Prüfung verlangt für jede Rede eine Figur. Der Drache spricht nie.

**Nachfrage je Wahl (seit 01.12.2026, Punkt N1130-2323-a; Karte Format 5).** Ein Knoten mit `wahl` kann `"nachfrage": "Na? Was soll Kunibert tun?"` haben. Das sagt der Erzähler, wenn die Wartezeit um ist und niemand gedrückt hat: einmal, an Stelle der wiederholten Frage. So hört man die zweite Frage als zweite. Fehlt das Feld, kommt wie bisher die Frage noch einmal. Alles andere bleibt: Drückt wieder niemand, wartet Kunibert ab (`warten`); „Noch einmal“ wiederholt den letzten Absatz und die `frage`, nie die Nachfrage; im Gute-Nacht-Modus gibt es keine Nachfrage. Die Prüfung behandelt den Text wie die Frage (keine Ziffern, Wörter des Kanons), begrenzt ihn auf 160 Zeichen und lehnt `nachfrage` an einem Knoten ohne `wahl` ab. In `folge.mjs`: `nachfrage(knoten)`. Die Nachfrage ist ein eigenes Tonstück (Vertonen, Tonstudio, Karte).

**Gute Nacht als Bedingung (seit 01.12.2026, Punkt N1130-2323-a; Karte Format 5).** Das Wort `"gute_nacht"` in der Bedingung `wenn` eines Absatzes gilt genau dann, wenn der Tag im Gute-Nacht-Modus läuft. Es geht auch verschachtelt:

```json
{ "wenn": "gute_nacht", "text": "Heute muss niemand drücken." }
{ "wenn": { "nicht": "gute_nacht" }, "text": "Drückst du gar nichts, wartet Kunibert ab." }
{ "wenn": { "alle": ["gute_nacht", "kreide"] }, "text": "…" }
```

Erlaubt ist es nur in Absätzen (`text` eines Knotens). Die Prüfung lehnt es ab in einer `weiche`, in `staffel.dabei`, in `merkt` und als Wort in `staffel.wissen`: Die Wege einer Folge hängen nie vom Modus ab. Es ist kein Wissen: Es steht nie im Stand, nie in „Was Kunibert weiß“, nie in „noch ohne Wirkung“ und nie in den Zahlen von `geruest.mjs`. In `folge.mjs` kennt der Lauf den Modus (`beginne(folge, vorher, { guteNacht: true })`); `absaetze`, `absaetzeMitTon` und `nochmal` richten sich danach (`absaetzeImLauf(lauf)`). Aufrufe ohne Modus gelten weiter und rechnen ohne Gute Nacht, auch `wege()` und die Wortzahlen von `pruefen.mjs`. Wie ein Tag bei Gute Nacht klingt, zeigen `vorlesen.mjs --gute-nacht`, `spielen.mjs --gute-nacht` und der Knopf auf der Probe-Seite. Im Tonstudio steht an einem solchen Absatz „nur bei Gute Nacht“ oder „nicht bei Gute Nacht“.

`merkt` (an einem Knoten oder an einer Taste) ist ein Wort oder eine Liste von Wörtern. Kunibert weiß es ab dann, auch an den nächsten Tagen. Ein Absatz kann `{ "wenn": <Bedingung>, "text": "…" }` sein; er wird nur erzählt, wenn die Bedingung gilt.

Eine Bedingung ist ein Wort oder eins von `{ "alle": […] }`, `{ "eins": […] }`, `{ "anzahl": 2, "von": […] }`, `{ "nicht": <Bedingung> }`. In der Bedingung eines Absatzes darf an der Stelle eines Worts auch `"gute_nacht"` stehen (siehe oben).

## Staffel und Stand

`staffel-1.json` nennt die Folgen in der Reihenfolge der Tage und zu jedem Wort, das eine Folge merkt, einen Satz („Was Kunibert weiß“). Der Stand ist klein: je gespieltem Tag die Wörter, die Kunibert an diesem Tag gemerkt hat. Erlebt das Kind einen Tag noch einmal, ersetzt das neue Wissen das alte, und die Tage danach sind wieder offen. Im Stand steht nie etwas über das Kind.

**Mehrere Staffeln (seit 07.12.2026, Punkt N1205-1300-a, Teil 1 von 2).** Staffel 1 liegt wie bisher in `staffel-1.json`, `folgen/` und `geruest/`. Jede spätere Staffel n liegt in `staffel-<n>.json`, `folgen-<n>/` und `geruest-<n>/`; ihr Plan steht in `docs/Abenteuer-Staffel-<n>.md`, ihr Gerüst in `docs/Abenteuer-Staffel-<n>-Geruest.md`. Die Nummer des Tages steht vorn in der ID (`001` bis `007`), in jeder Staffel neu; die IDs selbst sind über alle Staffeln verschieden (die Kopien in `freigaben/` heißen nach der ID; `pruefen.mjs` meldet doppelte). Ohne `--staffel <n>` nehmen die Werkzeuge die Staffel, an der die Werkstatt gerade arbeitet: die höchste Nummer, zu der es `staffel-<n>.json` gibt (`staffelAus` in `folge.mjs`). `ap.py lage` nimmt den höchsten Plan in `docs/`; ein Test in `folge.test.mjs` hält fest, dass es zu jeder `staffel-<n>.json` den Plan gibt und umgekehrt, und dass jede Staffel die Prüfung besteht und keine ID doppelt vorkommt. Schon so: `node abenteuer/pruefen.mjs` (alle Staffeln, oder `--staffel <n>`), `node abenteuer/geruest.mjs --staffel <n>`, und `geruest.test.mjs` rechnet jede Staffel mit denselben Tests durch (bei mehreren Staffeln jede in einem eigenen Prozess: das Durchrechnen braucht bis gegen 2 GB). Im Autopiloten nennt `ap.py lage` die Staffel, an der die Werkstatt arbeitet, und nach dem letzten Tag „Station 3: Spielprobe“ und danach „Station 4: Gerüst Staffel <n+1>“; die Spielprobe ist erledigt, wenn unter der Tabelle „Die Tage“ die Zeile „Spielprobe: erledigt (PR #n, TT.MM.JJJJ)“ steht. Station 4 nennt `lage` erst, wenn Teil 2 erledigt ist. **Noch nicht (Teil 2):** `vorlesen.mjs`, `spielen.mjs`, Probe-Seite, Karte und Vertonen kennen nur Staffel 1; was Kunibert am Morgen einer neuen Staffel aus der davor weiß (nur die Wörter aus `staffel.mitnehmen`), rechnen Logik und Gerüst noch nicht; und zwei Stellen im Gerüst hängen noch an Namen aus Staffel 1: die Pläne in Worten (`planVon` in `geruest.mjs`, darauf zählt der Test „mindestens 20 Pläne“) und die erste Frage eines Versuchstags (Knoten `c1` im Test zum Abwarten). Eine neue Staffel mit eigenen Namen besteht diese Tests erst nach Teil 2. Bibliothek ohne Angabe (`ladeStaffel()`, `alleFolgen()`): immer Staffel 1.

## Regeln, die `pruefen.mjs` und die Tests festhalten

- Jeder Weg endet (kein Kreis), jeder Knoten ist erreichbar, jede Wahl hat mindestens zwei Tasten, ein `ohne_wahl` und einen Weg `warten` mit eigenem Knoten.
- Der erste Absatz jedes Warte-Wegs sagt hörbar, dass Kunibert wartet. Kein Weg mit Abwarten bringt an einem Tag mehr als der beste Weg mit Tasten, und wer an einem Tag nie drückt, erfährt am wenigsten.
- Eine Folge nutzt nur Wissen, das am selben oder an einem früheren Tag gemerkt werden kann, und sie geht auch ohne jedes Vorwissen zu Ende.
- Eine Folge ist ein Tag. Das Ende fragt nicht nach ([`docs/Kunibert-Kanon.md`](../docs/Kunibert-Kanon.md), festgelegt am 14.11.2026).
- Kein Blut, kein Tod, keine Ziffern im Text, in der Frage, in der Nachfrage und in den Ansagen (Zahlen ausschreiben, es wird vorgelesen).
- `nachfrage` gibt es nur an einer Wahl, höchstens 160 Zeichen. `gute_nacht` gibt es nur in der Bedingung eines Absatzes, nie in einer Weiche, in `staffel.dabei`, in `merkt` oder als Wort in `staffel.wissen`.
- Jede Wahl bedeutet etwas: Jede Taste bringt etwas Eigenes (ein Ding, ein Wissen, einen Helfer) oder kostet etwas, und kein Weg ist ein anderer Weg mit Zugabe. Sonst wäre eine Taste einfach die bessere.
- Hinweise sind fair: Was eine Wahl gefährlich macht, steht vorher in der Geschichte (zum Beispiel der mürbe Fels am Rand).
- `pruefen.mjs` nennt am Ende die Wörter, die gemerkt werden und nach denen noch keine Folge fragt („noch ohne Wirkung“). Das ist kein Fehler, aber jedes dieser Wörter braucht einen späteren Tag, der es aufgreift (Plan: [`docs/Abenteuer-Staffel-1.md`](../docs/Abenteuer-Staffel-1.md)).
- Der Erzähler erzählt von Kunibert. Das Gerät ist nicht Kunibert und spielt keinen Freund.
- Der Abspieler am Rechner erzählt einen Weg so, wie `vorlesen.mjs --nur-gehoert` ihn zeigt: `abenteuer/spielen.test.mjs` startet `spielen.mjs` wie am Rechner des Betreibers und tippt Tasten, Abwarten, „Noch einmal“, „Was Kunibert dabeihat“ und den Takt; der Stand geht dabei von Tag zu Tag mit. Jede neue Folge läuft dort von selbst mit: bis 24 Wege alle, sonst eine feste Auswahl, die jeden Knoten mit jeder Taste, jedem Abwarten und jedem Ausgang im Takt spielt und jede Zeile erzählt, die man an dem Tag hören kann. Für die Test-Folgen hat `spielen.mjs` die Schalter `--staffel <Datei>` und `--folgen <Ordner>`.

## Wie Folgen entstehen

Für die Tage 3 bis 6 gibt es ein Gerüst: `abenteuer/geruest/` (gleiches Format wie eine Folge, nur kurze Sätze) und [`docs/Abenteuer-Staffel-1-Geruest.md`](../docs/Abenteuer-Staffel-1-Geruest.md). `geruest.mjs` nimmt für jeden Tag die echte Folge, sobald sie in `staffel-1.json` steht, sonst das Gerüst, und spielt alle Wege durch alle Tage. `geruest.test.mjs` hält fest, was das Gerüst verspricht (keine Sackgasse nach Tag 1 bis 3, kein Sieg ohne Drücken, Raten hilft wenig, jedes Wort wirkt).

Woran eine Folge gemessen wird, steht in [`docs/Abenteuer-Messlatte.md`](../docs/Abenteuer-Messlatte.md). Folgen entstehen eine nach der anderen: Entwurf mit Lektorat, dann Hörprobe und Überarbeitung. Der Stand jeder Folge steht in [`docs/Abenteuer-Staffel-1.md`](../docs/Abenteuer-Staffel-1.md), Tabelle „Die Tage“.

## Freigabe

`"freigabe": "entwurf"` heißt: von Claude geschrieben, von keinem Menschen freigegeben. Auf ein Gerät für Kinder kommen nur Folgen mit `"freigegeben"`. Das setzt nur der Betreiber, nachdem er die Folge gelesen oder gehört hat. Kein Lauf des Autopiloten setzt es.
