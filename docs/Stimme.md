# Die Stimme von Kunibert: wer spricht die Folgen?

**Stand:** 30.11.2026, 14:55, Nachtrag 15:45 (Wort des Betreibers: selbst einsprechen), Entwurf von Claude, vorläufig. Auf das Wort des Betreibers (30.11.2026, 14:35): „auch das mit der stimme sollten wir klären. ich überlege es selbst einzusprechen wenn die ki stimme zu kacke ist.“ Grundlage: [`recherche/sprecher-und-geraeusche.md`](recherche/sprecher-und-geraeusche.md) (Lauf „Recherche“, 30.11.2026). Keine Rechtsberatung.

## Entscheidung (Claude, vorläufig)

1. **Zum Probehören bleibt die künstliche Stimme** (Pocket TTS auf dem eigenen Rechner). Sie kostet nichts, und jede Textänderung ist sofort hörbar. So werden die Folgen fertig.
2. **Ins Gerät für Kinder kommt eine echte Stimme.** Gründe: Eine Gute-Nacht-Geschichte lebt von Wärme und Pausen; die künstliche Stimme hat offene Fragen bei Lizenz, Einwilligung des Sprechers hinter der Stimme und Kennzeichnung (Recherche, Kurzfassung); und das Versprechen „Es ist ehrlich“ ([`Kunibert-Versprechen.md`](Kunibert-Versprechen.md), Satz 8) ist mit einem Menschen am einfachsten zu halten.
3. **Erste Wahl: Du sprichst selbst.** Das passt zu deinem Wort vom 29.11.2026, 14:44: eine Stimme, die sich verstellt, wie beim Vorlesen. Es kostet kein Geld und klärt alle Rechte. Zweite Wahl ist ein Sprecher; die Recherche schätzt rund 5.000 € je Staffel (bis rund 9.000 €).
4. **Aufgenommen wird erst, was freigegeben ist.** Jede Textänderung danach heißt: diese Sätze neu sprechen. Die Dateinamen hängen am Text, darum müssen nur geänderte Sätze neu aufgenommen werden, nie eine ganze Folge.

Ob die künstliche Stimme doch reicht, entscheidest du nach dem Hörtest von Tag 1 (Skript `tag1-mit-ton.ps1`). Klingt sie gut, bleibt Punkt 2 trotzdem, bis Lizenz und Kennzeichnung geklärt sind.

## Wie viel Arbeit das Selbersprechen ist (Einschätzung)

- Staffel 1 hat laut Recherche rund 110 bis 230 Minuten Text, weil alle Wege und alle Absätze, die vom Wissen abhängen, aufgenommen werden müssen. Ein Kind hört davon an einem Abend nur einen Weg (7 bis 11 Minuten).
- Mit Versprechern und Wiederholungen rechne ich mit dem Zwei- bis Dreifachen: **rund 5 bis 10 Stunden je Staffel**, gut verteilt auf Abende zu je einer Stunde, Tag für Tag.
- Du nimmst Satz für Satz auf, nicht am Stück. Jeder Satz lässt sich sofort anhören und neu sprechen.

## Was du brauchst

- Einen ruhigen Raum mit viel Stoff (Kleiderschrank, Decken). Kein Hall, kein Kühlschrank im Hintergrund.
- Ein USB-Mikrofon (rund 50 bis 100 €, Einschätzung, Lieferbarkeit nicht geprüft). Ein Headset geht zum Ausprobieren. Gekauft wird nur mit deinem Okay.
- Das Aufnahme-Werkzeug im Repo (`npm run abenteuer:aufnehmen`, siehe [`abenteuer/README.md`](../abenteuer/README.md)): Es zeigt Satz für Satz, wer spricht und in welchem Absatz, nimmt im Browser auf, schneidet Stille ab und legt die Datei so ab, dass Karte und Abspieler sie finden. Die Aufnahmen bleiben auf deinem Rechner und kommen nie ins Repo.

## Nachtrag 30.11.2026, 15:45: Hörtest und Wort des Betreibers

- **Hörtest der künstlichen Stimme (Betreiber, 15:40):** „die stimme ist eigentlich ganz gut“.
- **Wort des Betreibers (15:40):** „aber ich mach es wohl trotzdem selber“. Damit gilt: Du sprichst die freigegebenen Folgen selbst. Zum Probehören bleibt die künstliche Stimme.
- **Mikrofon (Einschätzung von Claude, vorläufig):** Samson G-Track Pro (Amazon-Nummer B075KL6ZLC), dein Vorschlag. Es ist ein USB-Mikrofon mit eingebautem Audio-Interface und einem 6,3-mm-Eingang für Instrumente, also auch für Gitarre oder Keyboard nutzbar. Einstellungen fürs Einsprechen:
  - Richtcharakteristik **Niere** (cardioid), nicht Kugel oder Acht: Dann hört es den Raum weniger.
  - Schalter auf **Mono**, nicht 2-Track: Im 2-Track-Modus liegt die Stimme nur auf einem Kanal, und die Aufnahme-Seite würde sie leiser mischen.
  - Abstand rund eine Handbreit, mit Poppschutz (Einschätzung: rund 10 bis 15 €).
  - Ein Kondensatormikrofon hört viel: Ein ruhiger Raum mit viel Stoff ist wichtiger als das Mikrofon.
- **Erst mit dem Headset probieren (Wort des Betreibers, 15:42).** Das reicht, um Ablauf und eigene Stimme kennenzulernen. Für die Aufnahmen, die ins Gerät kommen, ist das Tischmikrofon besser (Einschätzung).
- **Die Aufnahme-Seite ist jetzt ein geführtes Studio („Kuniberts Tonstudio“, 15:55):** erst drei Schritte zum Einrichten (Mikrofon wählen, Lautstärke mit Ampel, Stille messen), dann Satz für Satz mit dem Satz davor und danach, wer spricht und wie die Figur klingen soll (aus `abenteuer/stimmen.json`, zum Beispiel „Stimme: deutlich tiefer“). Die Aufnahme stoppt nach einer Pause von selbst, spielt sich vor und prüft Lautstärke und Länge („übersteuert“, „Ist der ganze Satz drauf?“). Fortschritt und Restzeit je Tag, Erinnerung an Pausen, alles mit der Tastatur.
- Preise schwanken stark, je nach Händler zwischen rund 78 und 220 € (Suchergebnisse vom 30.11.2026, nicht im Shop geprüft). Gekauft wird von dir.

## Nachtrag 30.11.2026, 16:45: die ersten 39 Sätze

Du hast mit dem Headset 39 Sätze von Tag 1 aufgenommen (4 Minuten 45). Claude hat sie mit deinem Okay gelesen und gemessen (nur Zahlen, nichts davon im Repo):
- **Ruhig genug:** Das Rauschen liegt im Mittel bei -51 dB, die Sprache rund 35 dB darüber. Das reicht gut; ein Studio läge bei 40 bis 50 dB (Einschätzung).
- **Tempo gut:** rund zwei Wörter je Sekunde, ruhig zum Vorlesen.
- **Lautstärke sprang:** Kurze Rufe („Na also“) waren bis zu 9 dB lauter als lange Erzählsätze, weil die Seite nur auf die Spitze angeglichen hat. Behoben: Jetzt wird auf den Pegel der Sprache angeglichen. Bei deinen 39 Sätzen liegt die Spanne danach bei 2 dB statt 9.

## Nicht geprüft

- Ob die Aufnahmen aus dem Browser mit dem G-Track Pro gut klingen. Das zeigt der erste Test mit zehn Sätzen.
- Ob die Aufnahmen aus dem Browser für das Gerät gut genug klingen (24 000 Hz, mono). Das zeigt ein erster Test mit ein paar Sätzen.
- Rechtliches zur künstlichen Stimme (Recherche, Abschnitt Pocket TTS). Keine Rechtsberatung.

## Nächste Schritte

- **Du, in PowerShell:** `powershell -ExecutionPolicy Bypass -File $HOME\kunibert-test\tag1-mit-ton.ps1`, dann im Chat sagen, wie die künstliche Stimme klingt.
- **Du, wenn du es ausprobieren willst:** zehn Sätze mit dem Aufnahme-Werkzeug sprechen und mit `--eigene-stimme` anhören. Dann entscheidest du, ob du die Staffel sprichst.
- **Claude:** das Aufnahme-Werkzeug bauen und testen (gleicher Tag); nach deinem Hörtest diese Entscheidung festmachen.

## Nachtrag 04.12.2026, 15:45: Satzenden und Lautstärke im Tonstudio

- **Rückmeldung des Betreibers (15:22):** Beim Anhören fehlt am Ende ein Stück; ist es zu leise? Gemessen an den ersten Aufnahmen mit dem Samson G-Track Pro: Am Schnitt war noch Stimme, rund 25 dB über der Stille. Die Sprache lag bei −24 bis −29 dB statt −18 dB, weil einzelne Spitzen (Ploppen von nahem) das Anheben bremsten. Rauschen sehr gering (−66 dB).
- **Geändert (`abenteuer/aufnehmen.html`, `abenteuer/aufnehmen.mjs`):** Das Studio schneidet die Stille jetzt gegen das gemessene Rauschen des Raums ab, nicht mehr bei 6 % der Spitze; Luft 0,2 s vorn und 0,4 s hinten, Ausblenden 60 ms. Beim Speichern drückt ein Begrenzer nur die Spitzen, höchstens um 12 dB, damit die Sprache −18 dB erreicht. „Zurück“ zeigt auch schon Aufgenommenes (der Filter „nur Fehlendes“ geht dabei aus).
- Mit den drei Probe-Aufnahmen gerechnet: danach −18,0 bis −18,3 dB, Spitze 0,89; der Begrenzer greift in 2 bis 4 % der Zeit um mehr als 1 dB.
- Sätze, die vorher aufgenommen wurden, haben ihr Ende verloren: neu aufnehmen.

## Nachtrag 05.12.2026, 18:30: Leise Satzenden nicht mehr abschneiden

- **Rückmeldung des Betreibers (18:13):** Tag 2, Satz 2 endet zu früh. Gemessen: Die Aufnahme endet, während noch Stimme zu hören ist; das letzte Stück des Satzes war leise gesprochen.
- **Grund:** Das Tonstudio hielt alles unter einer festen Schwelle (RMS 0,02) für Stille und hörte nach 1,3 s davon auf. Seit der Regler am Mikrofon zurückgedreht ist (weniger Rauschen), lagen leise Satzenden darunter.
- **Geändert (`abenteuer/aufnehmen.html`):** Still ist nur noch, was kaum über dem gemessenen Raumrauschen und weit unter dem Lautesten der Aufnahme liegt (dieselbe Schwelle wie beim Schneiden). Aufhören nach 1,5 s Stille. Neuer Hinweis „Das Ende klingt abgeschnitten“, wenn die Aufnahme endet, während noch etwas zu hören ist.

## Nachtrag 06.12.2026, 20:25: KI-Stimme mit ElevenLabs

Dieser Nachtrag ersetzt die Punkte 2 und 3 der Entscheidung oben und den Nachtrag vom 30.11.2026, 15:45 („ich mach es wohl trotzdem selber“).

- **Wort des Betreibers (06.12.2026, 18:49):** „ki stimme ja auf jeden fall“. Die Folgen werden mit einer KI-Stimme vertont, nicht mehr selbst eingesprochen.
- **Dienst:** ElevenLabs, Modell Eleven v4, Tarif „Creator“ (vom Betreiber abgeschlossen). Der Text-zu-Sprache-Editor kann mehrere Sprecher in einem Stück.
- **Erzähler: der Stimmklon des Betreibers (Wort des Betreibers, 06.12.2026, 20:21: „erzähler wird mein klon“).** In ElevenLabs heißt er „Manuel – Erzähler Kunibert (Profi)“: ein professioneller Stimmklon, trainiert mit rund 33 Minuten seiner eigenen Aufnahmen von Tag 1 und Tag 2. Verglichen wurden dabei seine Originalaufnahme, der Klon und die fertige Bibliotheksstimme „KonradKlar – Deep, Warm and Storytelling“.
- **Figuren: eigene Stimmen aus dem Stimmendesign** (aus einer Beschreibung erzeugt, ohne fremde Aufnahme): Kunibert (neu, Mann um 25, Hochdeutsch, natürlich; vom Betreiber für besser befunden, 06.12.2026), Wirtin („Wirtin neu“, Frau um 55, warm, mütterlich; Wort des Betreibers 20:21: „wirtin passt besser“), Kutscher, Alte Frau, Köhler, Schmied (Proben gehört bzw. verschickt; noch nicht einzeln bestätigt).
- **Text bleibt Wort für Wort, ohne Regieanweisungen in Klammern.** Regie-Tags wären Teil der Geschichte und gehören zu Fable; bis dahin klingt die Probe ohne sie gut genug (Einschätzung, vorläufig).
- **Aufnahme-Werkzeug und Tonstudio bleiben im Repo.** Die eigenen Aufnahmen waren das Material für den Klon. Neue Aufnahmen sind nicht mehr nötig.

## Offen nach dem 06.12.2026

- Ganze Folgen vertonen: über die ElevenLabs-Schnittstelle mit einem Werkzeug im Repo. Den Schlüssel setzt der Betreiber selbst in seiner Umgebung; er kommt nie ins Repo (offen).
- Kennzeichnung als KI-Stimme (KI-Verordnung, Art. 50) und Versprechen „Es ist ehrlich“ (`Kunibert-Versprechen.md`, Satz 8): wo und wie das Gerät oder die Verpackung es sagt (offen). Keine Rechtsberatung.
- Nutzungsrechte am Ton im Tarif „Creator“ für ein verkauftes Gerät: in den Bedingungen von ElevenLabs nachlesen (offen, nicht geprüft).

## Nicht geprüft (06.12.2026)

- Wie der Klon über eine ganze Folge klingt (geprüft ist nur der Anfang von Tag 1).
- Die Bedingungen von ElevenLabs zu Nutzungsrechten und Kennzeichnung.

## Nächste Schritte (06.12.2026)

- **Betreiber, im Chat:** Köhler und Schmied anhören und sagen, ob sie passen.
- **Claude:** Werkzeug für das Vertonen ganzer Folgen bauen; Bedingungen von ElevenLabs prüfen; Vorschlag zur Kennzeichnung.

## Nachtrag 06.12.2026, 21:00: alle Figuren bestätigt, Werkzeug zum Vertonen

- **Wort des Betreibers (20:27):** „ja, passt alles so“ zu Kutscher, Alter Frau, Köhler und Schmied. Damit stehen alle Stimmen: Erzähler = Klon des Betreibers, Kunibert, Wirtin neu, Kutscher, Alte Frau, Köhler, Schmied (Zuordnung: [`abenteuer/stimmen-ki.json`](../abenteuer/stimmen-ki.json)).
- **Werkzeug:** `npm run abenteuer:vertonen-ki` ([`abenteuer/vertonen-ki.mjs`](../abenteuer/vertonen-ki.mjs), Beschreibung in [`abenteuer/README.md`](../abenteuer/README.md)). Es spricht Abschnitt für Abschnitt über die Dialog-Schnittstelle von ElevenLabs (Modell `eleven_v4`) und schneidet an den Zeitmarken in Sätze, die Karte und Abspieler wie bisher finden. Den Schlüssel setzt der Betreiber selbst als Umgebungsvariable `ELEVENLABS_API_KEY`; er kommt nie ins Repo.
- **Kosten (gerechnet mit `vertoneKi`, nur Zählen):** Tag 1 und 2 (freigegeben) sind 515 Sätze in 53 Abschnitten, rund 58.400 Zeichen, also rund 58.400 Credits. Mit dem Entwurf von Tag 3: 889 Sätze, rund 106.400 Zeichen. Das Konto hatte am 06.12.2026, 20:25 rund 109.600 Credits (Einschätzung: Tag 1 und 2 passen, Tag 3 erst nach dem nächsten Monatsguthaben).
- **Nicht geprüft:** ein echter Lauf gegen ElevenLabs (das Werkzeug ist nur mit nachgebauten Antworten getestet); ob die Dialog-Schnittstelle mit `pcm_24000` im Tarif „Creator“ antwortet; wie die geschnittenen Sätze am Übergang klingen.

## Nachtrag 06.12.2026, 21:30: erster Lauf, neue Schnitte, Geräusche

- **Erster echter Lauf (Betreiber, 20:56):** Tag 1 mit 159 Sätzen, 14.678 Zeichen, 209 s, ohne Fehler.
- **Gemessen von Claude an 50 Sätzen:** An gut der Hälfte der Übergänge lag am Rand Sprache statt Stille. Die Zeitmarken von ElevenLabs lagen ein paar Zehntelsekunden daneben: Manche Sätze begannen mit dem Ende des vorigen, andere hörten mit dem Anfang des nächsten auf.
- **Geändert:** `vertonen-ki.mjs` schneidet jetzt an der leisesten Stelle nahe den Marken (Buchstaben-Zeiten, bis 0,5 s daneben, in der Mitte der Pause) und hebt jede Antwort auf (`abenteuer/ton-ki-roh/`, nie im Repo). `--neu` schneidet neu und überschreibt; Aufgehobenes kostet dabei nichts. Tag 1 vom 06.12. war noch nicht aufgehoben: Neu schneiden heißt dort einmal neu sprechen (rund 14.700 Credits).
- **Geräusche mit ElevenLabs (Wort des Betreibers, 20:57: „mit eleven labs kann man ja auch soundeffekte machen. mach das doch darüber“):** `npm run abenteuer:klang-ki` erzeugt Versuche für die sieben Geräusche des Tonstudios (Brüllen, Topf, Zischen, Steinchen, Flügel, Kutsche, Pferd); Auswahl im Tonstudio. Die Musik bleibt beim Betreiber (Entscheidung vom 30.11.2026). Die vier Geräusche von Freesound (Hammer, Knistern, Bach, Hahn) bleiben vorerst (Einschätzung, vorläufig).
- **Nicht geprüft:** ob die neuen Schnitte an echten Antworten sauber sind (getestet mit nachgebauten Antworten, deren Marken 0,4 s danebenliegen); was Soundeffekte kosten und ob das Modell `eleven_text_to_sound_v3` mit `pcm_24000` antwortet; Nutzungsrechte an Soundeffekten im Tarif „Creator“. Keine Rechtsberatung.

## Nachtrag 06.12.2026, 22:00: Tag 1 nach dem Neu-Schneiden geprüft

- **Lauf des Betreibers (21:23 bis 21:27):** `npm run abenteuer:vertonen-ki -- --tag 1 --neu`. 159 Sätze in 18 Abschnitten, alle 18 Antworten in `abenteuer/ton-ki-roh/` aufgehoben.
- **Gemessen von Claude an den Dateien auf dem PC des Betreibers (über die Geräte-Verbindung):**
  - Fehlende Sätze: keine. Alle 159 Dateien da, alle vom neuen Lauf.
  - Lautstärke: Jeder Satz hat −18 dB Sprachpegel. Lautheit je Stimme (Sätze ab 1,5 s, Median): Erzähler −23,0, Kunibert −22,6, Kutscher −22,1, Alte Frau −22,8, Wirtin −22,4 LUFS. Die Figuren sind also gleich laut wie der Erzähler. Einziger Ausreißer: „flüsterte Kunibert.“ (−28,6 LUFS); der Erzähler flüstert dort, das passt zum Text und bleibt (Einschätzung).
  - Übergänge: 316 von 318 Satzrändern beginnen und enden in der Stille (vorher: an gut der Hälfte Sprache am Rand). Der neue Schnitt an der Pause wirkt.
  - Zwei Fehler, beide in der Antwort von ElevenLabs selbst, nicht im Schnitt: Abschnitt 2 hört mitten im letzten Wort auf (Nachfrage an der Brücke: „…wartet er ab.“). Abschnitt 18 beginnt ohne Luft („Jetzt entscheidet, wer das Schwert trägt.“).
- **Geändert (`abenteuer/vertonen-ki.mjs`):** Das Werkzeug erkennt eine Antwort, die mitten in der Sprache anfängt oder aufhört (erste oder letzte 30 ms weniger als 40 dB unter dem Lautesten; an Tag 1 lagen saubere Ränder 59 bis 85 dB darunter, der abgeschnittene 31 dB). Dann spricht es den Abschnitt einmal neu, auch aus dem Speicher, und hebt die bessere Antwort auf. Am Anfang und Ende einer Antwort bekommt der Satz fehlende Luft als Stille; bleibt ein Rand abgeschnitten, blendet es dort 30 ms aus. An den 18 echten Antworten erkennt es genau die Abschnitte 2 und 18, keinen anderen.
- **Kosten der Korrektur (Schätzung):** einmal `--tag 1 --neu` spricht nur die Abschnitte 2 und 18 neu, rund 1.530 Credits; der Rest kommt aus dem Speicher.
- **Hörprobe:** Sätze 1 bis 24 (Anfang bis zur ersten Wahl, mit Nachfrage), 2:48, so aneinandergehängt wie auf dem Gerät, ohne Musik und Geräusche. Im Chat vom 06.12.2026 verschickt.

### Nicht geprüft

- Wie die Übergänge klingen: Claude kann nicht hören, gemessen ist nur die Lautstärke am Rand. Knapp, aber vermutlich unhörbar: nach „Aha“ und zwischen den beiden Gedanken „Zwölf laut, dreißig leise“ und „Zwei krumme Kiefern“ (Einschätzung).
- Ob eine neue Antwort für Abschnitt 2 sauber endet (ElevenLabs kann wieder abschneiden; dann zeigt die letzte Zeile „noch abgeschnitten“).

### Nächste Schritte

- **Betreiber, PowerShell im Repo-Ordner:** `git pull`, dann `npm run abenteuer:vertonen-ki -- --tag 1 --neu` (rund 1.530 Credits), dann `npm run abenteuer:vertonen-ki` für Tag 2 und die festen Sätze (rund 43.700 Credits).
- **Claude, im Chat:** Tag 2 genauso prüfen, dann die Speicherkarte bauen (`npm run abenteuer:karte`).
