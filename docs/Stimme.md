# Die Stimme von Kunibert: wer spricht die Folgen?

**Stand:** 30.11.2026, 14:55, Nachtrag 15:45 (Wort des Betreibers: selbst einsprechen), Entwurf von Claude, vorläufig. Auf das Wort des Betreibers (30.11.2026, 14:35): „auch das mit der stimme sollten wir klären. ich überlege es selbst einzusprechen wenn die ki stimme zu kacke ist.“ Grundlage: [`recherche/sprecher-und-geraeusche.md`](recherche/sprecher-und-geraeusche.md) (Lauf „Recherche“, 30.11.2026). Keine Rechtsberatung.

> **Was heute gilt (22.12.2026):** Alle Folgen spricht eine KI-Stimme von ElevenLabs. Erzähler ist „Jones“ aus der Stimmenbibliothek (Wort des Betreibers, 07.12.2026), jede Figur hat eine eigene Stimme aus dem Stimmendesign (06.12.2026). Einen gesprochenen KI-Hinweis gibt es nicht (07.12.2026, 17:44). Der erste Teil dieses Dokuments (selbst einsprechen, eine Stimme, die sich verstellt) ist Geschichte. Womit vertont wird: [`abenteuer/README.md`](../abenteuer/README.md), „KI-Stimme mit ElevenLabs“.

## Entscheidung (Claude, vorläufig; überholt seit 06.12.2026)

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

## Nachtrag 06.12.2026, 21:35: Nutzungsrechte bei ElevenLabs und Kennzeichnung als KI (Vorschlag)

Auf das Wort des Betreibers (06.12.2026, 21:24): klären, ob die Tondateien auf einem verkauften Gerät liegen dürfen, was die KI-Verordnung (Art. 50) verlangt und ob das zu Satz 8 des Versprechens passt. Entwurf von Claude, vorläufig. **Keine Rechtsberatung.** Gelesen am 06.12.2026; ElevenLabs-Bedingungen in der Fassung vom 09.10.2026.

### Kurz

1. **Verkaufen geht grundsätzlich**, aber ElevenLabs verlangt für Produkte, die sich an Kinder richten, **vorher eine schriftliche Erlaubnis**. Die haben wir nicht. Bis sie da ist, kommt kein ElevenLabs-Ton auf ein verkauftes Gerät und zu keinem Kind.
2. **Geräusche von ElevenLabs** dürfen nicht als einzelne Tondateien weitergegeben werden. Auf unserer Speicherkarte liegen sie genau so (`KUNIBERT/K/00000.WAV …`). Das muss sich ändern, bevor sie auf ein Gerät kommen.
3. **KI-Verordnung, Art. 50 Abs. 4:** gilt seit 02.08.2026. Der Erzähler (Klon deiner Stimme) ist sehr wahrscheinlich ein „Deepfake“ im Sinn des Gesetzes. Weil Kunibert erkennbar eine erfundene Geschichte ist, reicht ein Hinweis, der das Hören nicht stört. Er muss spätestens beim ersten Hören kommen und für Kinder verständlich sein: ein kurzer gesprochener Satz am Anfang, dazu Packung und Anleitung.
4. **Satz 8 („Es ist ehrlich“) verlangt mehr als das Gesetz:** alle KI-Anteile nennen, auch die Figurenstimmen, die Geräusche und die Entwürfe der Folgen. Der Vorschlag unten erfüllt beides.

### 1. ElevenLabs: was die Bedingungen sagen

Quellen: [Terms of Service (EWR)](https://elevenlabs.io/terms-of-use-eu), [Prohibited Use Policy](https://elevenlabs.io/use-policy), [ElevenCreative Terms, Exhibit 4 Sound Effects](https://elevenlabs.io/creative-terms) (alle „Last Updated 09 October 2026“), [Hilfe-Artikel „Can I publish the content I generate?“](https://help.elevenlabs.io/hc/en-us/articles/13313564601361) (ohne Datum).

| Punkt | Was dort steht (sinngemäß) | Folge für Kunibert |
|---|---|---|
| Rechte am Ton | Die Rechte an der Ausgabe liegen bei dir (ToS §4(c)). | Gut. |
| Gewerbliche Nutzung | Bezahlte Tarife dürfen gewerblich nutzen (ToS §1(c)); alle bezahlten Tarife haben eine kommerzielle Lizenz, außer bei Beta-Diensten; was in einem bezahlten Abo entstanden ist, darf dauerhaft genutzt werden (Hilfe-Artikel). | Creator reicht. Eleven v4 und SFX v3 sind laut Doku freigegeben, nicht Beta (Stand 06.12.2026). Rechnungen und Erzeugungsdatum aufheben. |
| **Produkte für Kinder** | Apps, Produkte oder Angebote, die sich an Menschen unter 18 richten, sind verboten, **außer ElevenLabs hat sie geprüft und schriftlich erlaubt**; dann ist eine gesetzlich nötige Einwilligung der Eltern einzuholen und zu belegen (Use Policy, Abschnitt 1 „Use by and for Minors“). Die Policy gilt auch für die Nutzung der Ausgabe. | **Neues Risiko, hoch.** Ohne Erlaubnis: Verstoß, Sperre des Kontos möglich, Ton nicht nutzbar. Das Gerät sammelt keine Daten; eine Einwilligung der Eltern ist dann nach meiner Einschätzung nicht nötig. |
| Stimmen von Kindern | Keine Aufnahmen von unter 18-Jährigen für Stimmmodelle; keine Stimme, die wie ein bestimmtes echtes Kind klingen soll (Use Policy, Abschnitt 1). | Unsere Stimmen sind erwachsen und erfunden. So bleiben. |
| Klon der eigenen Stimme | Nur eigene Stimme oder mit ausdrücklicher, informierter Einwilligung (ToS §4(b); Use Policy, Abschnitt 3). Du gibst ElevenLabs eine dauerhafte, unwiderrufliche Lizenz an deinen Inhalten, auch an deiner Stimme; ElevenLabs verkauft deine Stimme nicht für sich allein ohne deine Erlaubnis (ToS §4(d)–(e)). | Erlaubt. **Neues Risiko, mittel:** Die Lizenz an deiner Stimme lässt sich nicht zurücknehmen. Den Klon nie in der öffentlichen Stimmen-Bibliothek teilen. |
| Stimmendesign | Keine eigenen Bedingungen gefunden; es gelten ToS und Use Policy. | Figuren dürfen gewerblich genutzt werden (Einschätzung). |
| **Geräusche** | Nutzung nur zusammen mit anderem Material; nicht einzeln verkaufen oder weitergeben, nicht „als einzelne Tondateien oder Samples“, nicht in einer Geräusch-Sammlung (Exhibit 4, Abschnitt 2). | **Neues Risiko, mittel.** Die Karte liegt offen (Versprechen, Satz 7); jeder kann `K/*.WAV` herauskopieren. |
| KI-Transparenz | Hinweis auf KI, wo das Gesetz es verlangt oder wo sonst jemand wesentlich getäuscht würde; Wasserzeichen, Metadaten und Herkunftssignale nicht entfernen, um KI-Inhalt zu verbergen (Use Policy, Abschnitt 10). Die Einordnung nach der KI-Verordnung ist deine Sache (Abschnitt 9). | Deckt sich mit Teil 2. Unser Umwandeln in WAV 24 kHz verbirgt nichts absichtlich; trotzdem selbst kennzeichnen (Teil 3). |
| Bedingungen ändern sich | ElevenLabs kann die Bedingungen ändern; wer weiter nutzt, stimmt zu (ToS). | Vor jedem großen Vertonungslauf und vor dem Verkauf neu lesen. |

**Entscheidungen (Claude, vorläufig, 06.12.2026, 21:35):**

- **Erlaubnis bei ElevenLabs anfragen.** Das ist eine Nachricht an Dritte; sie geht nur mit deinem Okay raus (Entwurf unten). Bis zur schriftlichen Antwort: weiter vertonen zum Probehören durch Erwachsene, aber kein ElevenLabs-Ton auf ein verkauftes Gerät oder zu einem Kind. Begründung: Probehören richtet sich nicht an Kinder; das Risiko ist klein (Einschätzung). Plan B bei Absage: eigene Aufnahmen (Tonstudio ist da) oder ein anderer Anbieter, vorher dessen Bedingungen prüfen.
- **Geräusche von ElevenLabs nicht als eigene Datei auf die Karte.** Beim Bau der Karte wird jedes ElevenLabs-Geräusch in das Sprachstück gemischt, zu dem es gehört; `K/` enthält dann nur noch eigene oder freie Geräusche (Freesound: Lizenz je Geräusch, offen). Das ist eine Änderung an `abenteuer/karte.mjs` und vielleicht am Format der Karte (Aufgabe für Claude, eigener PR). Wer es einfacher will: Erlaubnis für Einzeldateien in derselben Anfrage miterbitten.
- **Deine Einwilligung schriftlich festhalten:** ein Satz mit Datum, dass du, Manuel Picard, dem Klon deiner Stimme für Kunibert zustimmst. Das hilft, wenn später eine Firma die Rechte braucht.

**Entwurf der Anfrage an ElevenLabs (englisch, geht nur mit deinem Okay raus; Weg: Support oder Vertrieb, offen):**

> Subject: Request for written approval – offline children's audio-story device (Prohibited Use Policy, "Use by and for Minors")
>
> Hello ElevenLabs team,
>
> I run picastAI (Germany) and am building "Ritter Kunibert", an offline audio-story player for children. The device has no microphone, no internet connection and collects no data. It plays pre-produced German story episodes from an SD card; the child chooses how the story continues with three buttons. Children never use ElevenLabs services or any account themselves.
>
> I produce the episodes on the Creator plan: narration with my own Professional Voice Clone, characters from Voice Design voices (all adult, fictional), and some sound effects (SFX v3), via the Text to Dialogue API (eleven_v4). Every episode is reviewed and approved by an adult before it goes on a device. Each episode starts with a short spoken notice that the voices were made by a computer, and the packaging says so too (EU AI Act, Art. 50).
>
> Under your Prohibited Use Policy, products directed at individuals under 18 need your assessment and written approval. Could you please assess this use and confirm in writing that I may sell devices containing this audio? Please also confirm whether sound effects may be stored on the card as separate audio files that are only played as part of the story, or whether they must be mixed into the narration.
>
> Thank you,
> Manuel Picard, picastAI

### 2. KI-Verordnung, Art. 50: was gilt und ab wann

Quellen: [Art. 50 im Service Desk der Kommission](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-50), [Leitlinien der Kommission zu Art. 50, C/2026/6005](https://eur-lex.europa.eu/eli/C/2026/6005), [FAQ der Kommission](https://digital-strategy.ec.europa.eu/en/faqs/transparency-obligations-under-article-50-ai-act), [Bundesnetzagentur](https://bundesnetzagentur.de/EN/Areas/Digitalisation/AI/04_Transparency/start.html), [Orrick zu Leitlinien und Verhaltenskodex, 14.08.2026](https://www.orrick.com/en/Insights/2026/08/EU-AI-Act-Transparency-OBLIGATIONS-for-AI-Generated-Content-Article-50), [White & Case zum Omnibus](https://www.whitecase.com/insight-alert/eu-ai-omnibus-enters-force-amending-ai-act).

- **Wer bist du?** „Betreiber“ (deployer): Du nutzt ElevenLabs beruflich und entscheidest, was erzeugt wird. ElevenLabs ist „Anbieter“ (provider).
- **Ab wann?** Art. 50 gilt seit **02.08.2026**. Der Omnibus (Verordnung (EU) 2026/1744, in Kraft seit 27.07.2026) hat nur die Pflicht der Anbieter zur maschinenlesbaren Markierung (Abs. 2) auf **02.12.2026** geschoben. Deine Pflicht aus Abs. 4 gilt also schon; sie greift, sobald Menschen außerhalb des Projekts den Ton hören (Verkauf, Tests mit Dritten).
- **Abs. 4, Deepfake:** Wer Ton erzeugt, der einen Deepfake darstellt, muss offenlegen, dass er künstlich erzeugt ist. Deepfake heißt nach den Leitlinien (Rn. 112–116): ähnelt deutlich einer existierenden Person, einem Ort, einer Sache oder einem Ereignis und wirkt fälschlich echt. Täuschungsabsicht ist nicht nötig. Es zählt auch, ob Kinder im erwartbaren Publikum getäuscht werden könnten.
  - **Erzähler (Klon deiner Stimme): wahrscheinlich Deepfake.** Die Leitlinien nennen den Stimmklon eines echten Sprechers als Beispiel. Hörer halten ihn für eine echte Lesung.
  - **Figuren (Stimmendesign):** wahrscheinlich kein Deepfake. Stimmen erfundener Figuren sind es nicht, wenn niemand über die Sprecher getäuscht wird; Hörbücher und Spiele stehen bei den Beispielen ohne Deepfake.
  - **Geräusche:** kein Deepfake (Einschätzung): Niemand hält das Brüllen eines Drachen für eine echte Aufnahme.
- **Ausnahme für erfundene Werke:** Bei erkennbar künstlerischen oder erfundenen Werken bleibt die Pflicht, aber nur „in geeigneter Weise, die die Darstellung oder den Genuss des Werks nicht beeinträchtigt“ (Abs. 4; Leitlinien Rn. 119–123). Das gilt für Kunibert.
- **Abs. 5, wie und wann:** klar und erkennbar, **spätestens beim ersten Hören**, barrierefrei; wenn Kinder zum Publikum gehören, so, dass Kinder es verstehen (Leitlinien Rn. 142). Ein Hinweis am Anfang reicht, soll aber wiederholt werden, wenn man den Anfang verpassen kann (Rn. 143).
- **Verhaltenskodex für reinen Ton (freiwillig):** kurzer gesprochener Hinweis in einfacher Sprache am Anfang; bei langem Ton Erinnerungen nach Unterbrechungen; wo ein Bildschirm ist, zusätzlich sichtbar. Ein EU-Symbol für Ton gibt es noch nicht.
- **Abs. 1 (Gespräch mit einer KI)** gilt für Stufe 1 nicht: Das Gerät hat keine KI, es spielt Dateien. (Der Live-Modus, für den Abs. 1 zusätzlich gegolten hätte, ist seit 12.12.2026 gestrichen.)
- **Strafen:** Verstöße gegen Art. 50 können nach meinem Wissen bis 15 Mio. € oder 3 % des Jahresumsatzes kosten (Art. 99 Abs. 4; für kleine Firmen der niedrigere Wert). Zuständig in Deutschland ist nach Seite der Bundesnetzagentur sie selbst (nicht geprüft, ob schon per Gesetz bestimmt).

### 3. Umsetzung (Vorschlag)

> **Teilweise überholt (07.12.2026):** Der Erzähler ist nicht mehr der Klon von Manuels Stimme, sondern „Jones“ aus der Bibliothek von ElevenLabs (Wort des Betreibers, 07.12.2026, 10:50). Und seit 07.12.2026, 12:54 werden Tage automatisch freigegeben; der Satz „ein Mensch hat jede Geschichte gehört“ ist damit nicht sicher wahr und steht in keinem Hinweis mehr. Gültiger Wortlaut: Abschnitt „KI-Hinweis: Wortlaut (07.12.2026)“ unten und `abenteuer/ki-hinweis.mjs`.

| Wo | Was | Wer |
|---|---|---|
| **Gerät: gesprochener Hinweis** | Am Anfang **jedes Tages** ein kurzer Satz des Erzählers, vor der Geschichte (jeder Abend ist ein neues erstes Hören). Inhalt: Die Stimmen hat ein Computer gemacht. Am ersten Tag etwas länger: Die Erzählerstimme klingt wie ein echter Mensch (Manuel), ist aber vom Computer gemacht; die Figuren-Stimmen sind erfunden; ein Mensch hat jede Geschichte gehört, bevor sie auf das Gerät kam. Höchstens rund 6 s (jeder Tag) und 15 s (Tag 1), ruhig, ohne Werbeton, nicht in der Ich-Form eines Freundes (Satz 4). | **Wortlaut: Fable** (Ansagen sind Geschichte). Der Auftrag lief am 06.12.2026 an, brach aber ab: Fable-Limit bis 11.12.2026, 8:00. Danach neu. Einbau als fester Satz auf der Karte und im Abspieler: Claude (Code, eigener PR; vermutlich neue Formatnummer). |
| **Packung** | Gut sichtbar, vor dem Kauf lesbar, Vorschlag: „Mit KI gemacht: Alle Stimmen in den Geschichten sind mit künstlicher Intelligenz erzeugt (ElevenLabs). Die Erzählerstimme ist ein KI-Klon der Stimme von Manuel Picard, mit seiner Zustimmung. Figurenstimmen und einige Geräusche sind am Computer erfunden. Die Geschichten hat eine KI mit entworfen; jede Folge hat ein Mensch gehört und freigegeben. Das Gerät selbst hat keine KI, kein Mikrofon und kein Internet.“ Das EU-Symbol für KI-Inhalte dazu, sobald es feststeht (offen). | Claude (Text), du (Freigabe, Druck). |
| **Anleitung** | Abschnitt „Wie Kunibert entsteht“ mit demselben Inhalt, dazu für Eltern: Der Hinweis kommt jeden Abend; so können Sie mit Ihrem Kind darüber reden. | Claude (Text), du (Freigabe). |
| **Speicherkarte** | Eine Textdatei `KI-HINWEIS.TXT` im Hauptordner mit dem Text der Packung. Grund: Die Karte ist offen (Satz 7), Dateien werden kopiert. Eine Markierung in den WAV-Dateien selbst geht nicht ohne Firmware-Änderung: `kb_karte.c` erwartet den Datenteil fest an Byte 36. | Claude (Code). |
| **Shop und Webseite** | Derselbe Hinweis auf der Produktseite. Einschätzung: Ein verschwiegener KI-Klon könnte auch nach Wettbewerbsrecht als irreführend gelten (neues Risiko, klein, nicht geprüft). | Claude (Text), wenn es einen Shop gibt. |
| **Original-Antworten** | `abenteuer/ton-ki-roh/` auf deinem PC behalten (nie im Repo): Sie zeigen Herkunft und Datum. | Du (nichts löschen). |

### KI-Hinweis: Wortlaut (07.12.2026)

Geschrieben von Claude Opus 5.5 (Fable war bis 11.12.2026, 08:00 gesperrt; Projektregel „wenn möglich Fable, sonst Opus“). Claude, vorläufig, bis zur Hörprobe durch den Betreiber. Keine Rechtsberatung. Quelle im Code: [`abenteuer/ki-hinweis.mjs`](../abenteuer/ki-hinweis.mjs).

| Wo | Wortlaut | Stand |
|---|---|---|
| Anfang Tag 1 (Erzähler, rund 15 s) | „Bevor es losgeht: Die Stimme, die erzählt, hat ein Computer gemacht. Auch alle anderen Stimmen, die Geräusche und die Musik. Das nennt man KI. Die Geschichte hat ein Computer mit ausgedacht. Und nun zu Kunibert.“ | vertont mit Jones; steht auf der Karte (Format 6), wird aber **nicht gesprochen** (Wort des Betreibers, 07.12.2026, 17:44: „der KI hinweis soll weg. es lähmt die erzähler athmosphäre“) |
| Anfang jedes weiteren Tages (Erzähler, rund 6 s) | „Die Stimmen, Geräusche und Musik hat ein Computer gemacht, die Geschichte hat er mit ausgedacht.“ | wie oben |
| Speicherkarte `KUNIBERT/KI-HINWEIS.TXT` | Sechs Sätze für Erwachsene: Stimmen, Geräusche und Musik mit KI von ElevenLabs (einzelne Geräusche aus eigenem Programm), Geschichten mit Claude, Gerät ohne KI, Mikrofon und Internet | `npm run abenteuer:karte` legt sie an |

Warum so:

- Tag 1 nennt die Erzählerstimme zuerst. Ein Kind zählt sie bei „alle Stimmen“ leicht nicht mit.
- Der kurze Satz nennt auch die Geschichte. Ein Kind kann an jedem Tag einsteigen, ohne Tag 1 gehört zu haben.
- Kein „ich“, kein Ausrufezeichen, keine Ziffern; der Erzähler spricht, nicht Kunibert (Satz 4). `abenteuer/karte.test.mjs` prüft das.
- Kein Satz sagt, ein Mensch habe die Folge gehört (siehe unten).

Offen:

- ~~**Einbau in Karte und Gerät:** eigener PR, sobald Tag 1 auf dem Gerät läuft.~~ Eingebaut mit Karte Format 6 (07.12.2026), um 17:44 auf das Wort des Betreibers wieder stumm geschaltet. **Neues Restrisiko (keine Rechtsberatung):** Art. 50 Abs. 4 und 5 verlangen den Hinweis spätestens beim ersten Hören, für Kinder verständlich; ohne gesprochenen Satz tragen ihn nur Packung, Anleitung und `KI-HINWEIS.TXT`. Packungs- und Anleitungstext sind darum vor dem Verkauf Pflicht. Er braucht eine neue Formatnummer (zwei neue feste Sätze im Kopf von `STAFFEL.KB`) und dieselbe Änderung in `abenteuer/folge.mjs` und `firmware/esp32-s3/main/kb_abenteuer.c`. Nicht jetzt, damit die Karte von heute zur Firmware von heute passt.
- **Vertonen** mit Jones: braucht den PC mit dem Schlüssel für ElevenLabs.
- ~~Versprechen Satz 2 passt nicht zur automatischen Freigabe~~ Erledigt: Satz 2 ist gestrichen (Wort des Betreibers, 07.12.2026, 13:44). Der Hinweis behauptet trotzdem nicht, dass ein Mensch die Folgen gehört hat, weil das nicht sicher stimmt.
- Ob „Jones“ auf der Aufnahme eines echten Sprechers beruht: nicht geprüft. Der Hinweis nennt die Stimme darum nicht „erfunden“.
- Kommen eigene Aufnahmen statt KI-Geräuschen auf die Karte, muss der Text angepasst werden.

### 4. Passt das zu Satz 8 („Es ist ehrlich“)?

Ja, mit dem Vorschlag oben. Satz 8 sagt: Wo eine KI mitgearbeitet hat (Entwurf einer Folge, eine künstliche Stimme), wird es gesagt; und das Gerät ersetzt keinen Menschen und behauptet das nicht.

- Das Gesetz verlangt den Hinweis sicher nur für den Erzähler. Satz 8 verlangt ihn für alles: Figuren, Geräusche, Entwürfe. Darum nennt der Vorschlag alles.
- Der Klon klingt wie du. Ehrlich heißt: nie so tun, als läsest du selbst vor („Manuel liest dir vor“ wäre falsch). Der Hinweis sagt, dass die Stimme vom Computer kommt.
- Die alte Begründung in Punkt 2 der Entscheidung oben („mit einem Menschen am einfachsten zu halten“) ist damit erledigt: Satz 8 hält auch mit KI-Stimme, wenn der Hinweis jeden Tag kommt und auf der Packung steht. (Seit 07.12.2026, 17:44 kommt er nicht mehr jeden Tag, sondern steht nur auf Packung, Anleitung und Karte; Restrisiko siehe „Offen“ oben.)
- Der Wortlaut von Satz 8 muss sich nicht ändern (Einschätzung). Die Frage in `Kunibert-Versprechen.md` unter „Nicht geprüft“ („ob Satz 8 mehr verlangt als einen Hinweis auf der Packung“) war damit beantwortet: ja, einen gesprochenen Hinweis. Der Betreiber hat danach anders entschieden (07.12.2026, 17:44: kein gesprochener Hinweis).

### Neue Risiken (zusammen)

1. **Hoch:** Ohne schriftliche Erlaubnis von ElevenLabs verstößt ein Kindergerät gegen deren Use Policy.
2. **Mittel:** ElevenLabs-Geräusche als Einzeldateien auf der offenen Karte.
3. **Mittel:** unwiderrufliche Lizenz an deiner Stimme bei ElevenLabs.
4. **Mittel:** Bedingungen von ElevenLabs können sich vor dem Verkauf ändern.
5. **Klein:** Irreführung nach Wettbewerbsrecht, wenn der KI-Klon nicht genannt wird.
6. Bleibt: kein Anwalt (vom Betreiber so festgehalten).

### Nicht geprüft

- Ob ElevenLabs die Erlaubnis gibt und unter welchen Bedingungen; über welchen Weg man sie beantragt.
- Ob Freesound-Geräusche (Hammer, Knistern, Bach, Hahn) für den Verkauf lizenziert sind (Lizenz je Geräusch).
- Ob die Kurzfassungen der Leitlinien und des Verhaltenskodex (Orrick) den Wortlaut genau treffen; die Leitlinien habe ich nur in Teilen gelesen.
- Höhe der Strafen und die zuständige Behörde in Deutschland (nach meinem Wissen).
- Ob ElevenLabs-Ton ein hörbares Wasserzeichen trägt, das beim Umwandeln bleibt.
- Ob ein Hinweis von 6 s die Stimmung stört (Hörprobe nach dem Wortlaut von Fable).

### Nächste Schritte

| Wer und wo | Was |
|---|---|
| **Du, im Chat** | Okay für die Anfrage an ElevenLabs geben (oder sie selbst schicken). Bis zur Antwort: kein ElevenLabs-Ton auf ein verkauftes Gerät. |
| **Du, im Chat** | Einen Satz zu deiner Einwilligung in den Klon schreiben (mit Datum); Claude legt ihn im Projekt ab. |
| **Claude, ab 11.12.2026** | Fable schreibt den Wortlaut der beiden Hinweise; danach Hörprobe durch dich. |
| **Claude, eigener PR** | Hinweis als fester Satz auf Karte und Abspieler; ElevenLabs-Geräusche in die Sprachstücke mischen; `KI-HINWEIS.TXT` auf die Karte. |
| **Claude, vor dem Verkauf** | Bedingungen von ElevenLabs neu lesen; Texte für Packung, Anleitung und Shop fertig machen. **Entwurf seit 11.12.2026:** [`Packung-und-Anleitung.md`](Packung-und-Anleitung.md); er ersetzt die Vorschläge für Packung und Anleitung in der Tabelle oben (Klon und „jede Folge hat ein Mensch gehört“ gelten nicht mehr). |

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

## Nachtrag 07.12.2026, 10:55: Erzähler ist jetzt „Jones“ (Bibliotheksstimme)

- **Wort des Betreibers (07.12.2026):** 10:34 „doch nicht meine geklonte stimme als erzähler“. 10:40 zuerst „Opa Johan ist der beste“, 10:44 zurückgenommen („ich hatte die stimme verwechselt“). **10:50: „ok jones ist am besten. nimm den“.** Das ersetzt „erzähler wird mein klon“ vom 06.12.2026, 20:21, und die vorläufige Entscheidung von Claude vom 06.12.2026, 19:00 („eigene Stimme statt Bibliotheksstimme“).
- **Proben (07.12., 10:36 bis 10:39, im Verlauf des Kontos unter „Text zu Sprache“):** Anfang von Tag 1 (590 Zeichen, nur Erzähltext, Eleven v4, Stabilität 50 %, Ähnlichkeit 75 %), je zwei Fassungen mit „Finn Fable – Children's Stories“, „William – Soothing and Calm“, „Helmut – Warm, Gentle and Soothing“, „Opa Johann – gentle & wise“ und „Jones – Children's audiobook narrator“. Der Betreiber hat sie im Verlauf angehört.
- **Die Stimme:** „Jones - Children's audiobook narrator“ aus der Stimmenbibliothek von ElevenLabs. Laut Beschreibung ein warmer, freundlicher Vorleser für Kinder-Hörbücher, der auch Figuren spielt; Sprache Deutsch. Kündigungsfrist laut Bibliothek: 2 Jahre. Am 07.12.2026, 10:52 zu „Meine Stimmen“ hinzugefügt; Stimmen-ID `aCs3HCmWDdyMu3BKlkW1` (kein Geheimnis, nur die Kennung der Stimme beim Anbieter). „Opa Johann“ liegt ebenfalls in „Meine Stimmen“ (10:45 hinzugefügt), wird aber nicht benutzt.
- **Im Repo:** `abenteuer/stimmen-ki.json`, Eintrag `erzaehler` = „Jones - Children's audiobook narrator“ (mit einfachem Bindestrich und geradem Apostroph, genau wie im Konto). `vertonen-ki.mjs` sucht die Stimme über den Namen. Die Figurenstimmen bleiben (Kunibert, Wirtin neu, Kutscher, Alte Frau, Köhler, Schmied).
- **Neu vertonen:** Der Erzähler spricht in fast jedem Abschnitt. Darum wird Tag 1 fast ganz neu gesprochen; die aufgehobenen Antworten mit dem Klon passen nicht mehr. Befehl: `npm run abenteuer:vertonen-ki -- --neu` (Tag 1, Tag 2 und feste Sätze). Kosten (Schätzung): rund 58.400 Credits. Im Konto waren am 07.12., 10:35 rund 96.800 Credits, vor den Proben (die kosteten rund 5.900).
- **Rechte (Einschätzung, keine Rechtsberatung):**
  - Bibliotheksstimmen dürfen in bezahlten Tarifen gewerblich genutzt werden. Schon erzeugte Dateien bleiben nutzbar, auch wenn der Sprecher die Stimme zurückzieht (Voice Library Addendum, gelesen 06.12.2026).
  - **Neues Risiko, mittel:** Zieht der Sprecher die Stimme zurück, gibt es nach 2 Jahren keine neuen Sätze mehr mit derselben Stimme. Staffel 2 bis 4 und spätere Änderungen bräuchten dann einen anderen Erzähler. Gegenmittel: die Staffeln vertonen, solange die Stimme da ist; Benachrichtigungen über Kündigungen im Konto beachten.
  - Die schriftliche Erlaubnis von ElevenLabs für ein Produkt an Kinder (Anfrage 06.12.2026, 21:40) gilt genauso. Ob der Sprecher eigene Bedingungen für Kinderprodukte hat: offen.
  - KI-Verordnung Art. 50: Die Stimme bleibt künstlich erzeugt; der geplante KI-Hinweis bleibt nötig. Der Erzähler ahmt nicht mehr den Betreiber nach.
- **Der Klon des Betreibers** („Manuel – Erzähler Kunibert (Profi)“) wird nicht mehr gebraucht. Er bleibt im Konto, bis der Betreiber ihn löscht. Die Einwilligung vom 06.12.2026 bleibt im Claude-Projekt abgelegt.

### Nicht geprüft

- Ob `GET /v2/voices` die hinzugefügte Bibliotheksstimme unter genau diesem Namen liefert. Wenn nicht, meldet das Werkzeug „Stimme nicht gefunden“, und der Name in `stimmen-ki.json` muss angepasst werden.
- Wie Jones über einen ganzen Tag klingt (gehört hat der Betreiber nur den Anfang) und wie er neben den Figurenstimmen wirkt. Bedingungen des Sprechers für Kinderprodukte.

### Nächste Schritte

- **Betreiber, PowerShell im Repo-Ordner `kunibert-test\picastAI-repo`:** `git pull`, dann `npm run abenteuer:vertonen-ki -- --neu`; die letzten zwei Zeilen in den Chat. PC und Claude-App anlassen.
- **Claude, im Chat:** Tag 1 und 2 messen (Übergänge, Lautstärke, fehlende Sätze), Hörprobe schicken, dann Speicherkarte (`npm run abenteuer:karte`).
- **Betreiber, wenn er mag (Browser, ElevenLabs → Stimmen):** den Klon, „Opa Johann“ und die alten Stimmen aus „Meine Stimmen“ entfernen. Claude löscht nichts ohne sein Wort.

## Nachtrag 07.12.2026, 11:35: Werkzeug fand Jones nicht

- **Lauf des Betreibers (11:26):** `npm run abenteuer:vertonen-ki -- --neu` brach ab mit „Diese Stimmen gibt es im Konto nicht: Jones - Children's audiobook narrator. Nichts erzeugt.“ Es hat nichts gekostet (Credits unverändert).
- **Grund:** `vertonen-ki.mjs` fragte die Stimmen mit `voice_type=personal` ab. Das sind nur eigene Stimmen (Klon, Stimmendesign). Stimmen aus der Bibliothek zählen bei ElevenLabs als „community“ (Doku zu GET /v2/voices, gelesen 07.12.2026).
- **Behoben:** Abfrage jetzt mit `voice_type=non-default` (alle Stimmen des Kontos außer den Standardstimmen von ElevenLabs). Test in `abenteuer/vertonen-ki.test.mjs`.
- **Nicht geprüft:** ein echter Lauf mit dem Schlüssel des Betreibers.
- **Nächste Schritte:** Betreiber, PowerShell im Repo-Ordner: `git pull`, dann `npm run abenteuer:vertonen-ki -- --neu`; die letzten Zeilen in den Chat.
