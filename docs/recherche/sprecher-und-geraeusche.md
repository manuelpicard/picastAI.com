# Sprecher und Geräusche: Wege und Kosten

Stand: 30.11.2026, 12:45 (Europe/Berlin) · Punkt N1129-1220-a der Arbeitsliste · Wochen-Autopilot, Rolle Recherche.

**Keine Rechtsberatung.** Ein Anwalt war bewusst nicht beteiligt. Das ist als Restrisiko festgehalten.

**So wurde gelesen.** Alle Seiten wurden am 30.11.2026 über die Websuche gefunden und dann abgerufen, zum Teil von Unteragenten dieses Laufs. Die zwei PDFs des Sprecherverbands (Q1, Q2) lagen laut Werkzeug im Wortlaut vor. Alle anderen Seiten kamen nur als Antwort eines kleinen Modells. Werte von dort heißen „laut Werkzeugantwort“; ob sie wörtlich so auf der Seite stehen, ist nicht geprüft. „Einschätzung“ heißt: meine Bewertung, kein Satz aus einer Quelle. Nichts wurde gekauft, angefragt oder heruntergeladen. Keine Tondatei liegt im Repo. Freesound-Klänge stehen nur mit ihrer Kurzadresse (`https://freesound.org/s/<Nummer>/`), ohne Namen der Hochladenden.

## Kurzfassung

- **Menge:** Für die ganze Staffel (sieben Folgen, alle Wege) sind rund **110 bis 230 Minuten** Text zu sprechen, in der Mitte rund **145 Minuten**. Die obere Zahl rechnet mit der Zahl der Knoten im Gerüst der späten Tage. Ein Hörer hört an einem Tag nur einen Weg (Tag 1: rund 7,5 Minuten).
- **Ein Sprecher für alle Figuren:** Der Gagenkompass 2026 des Verbands Deutscher Sprecher:innen (VDS) ist eine Umfrage, keine Empfehlung. Er hat laut Werkzeugantwort keine Zeile für Spielzeug, Hörspiel oder mehrere Rollen. Am nächsten liegen der Satz für Apps (Lizenz je App, zeitlich unbegrenzt) und der Satz für Hörbücher. Für 145 Minuten ergibt das rund **850 €** (Hörbuch, mittlerer Wert) bis rund **4.050 €** (App, mittlerer Wert): nur die Gage, nach Textlänge gerechnet, ohne Tonstudio und Schnitt. Je Wort sind das rund 4 bis 16 Cent.
- **Einschätzung zum Budget (vorläufig, bis Tag 3 geschrieben ist):** rund **5.000 €** für die Staffel, ohne Umsatzsteuer, mit Studio und Schnitt. Haben die späten Tage so viel Text, wie ihr Gerüst Knoten hat, sind es bis rund 9.000 €. Jede spätere Textänderung kostet einen neuen Aufnahmetermin.
- **Geräusche:** Für 9 der 13 Klänge gibt es einen Kandidaten unter CC0 auf Freesound. `wind` und `abendlied` macht man am besten selbst (Einschätzung). Für `pferd` und `kutsche` fand sich kein brauchbares CC0; dort bleiben eine eigene Aufnahme, ein Klang unter CC BY 4.0 mit Namensnennung oder ein Paket von Sonniss.
- **Sammlungen mit eigener Lizenz:** Pixabay verbietet, Inhalte unbearbeitet weiterzugeben; Mixkit und Zapsplat verbieten die Weitergabe einzelner Dateien. Auf der Speicherkarte liegen die Klänge als einzelne Dateien. Einschätzung: für das Gerät meiden, solange es CC0 gibt.
- **Pocket TTS:** keine Lizenzkosten, und Änderungen kosten nichts. Offen sind die Lizenz der deutschen Gewichte, die Einwilligung des Sprechers hinter der Stimme und die Kennzeichnung. Der VDS liest die KI-Verordnung so: Veröffentlichte künstliche Stimmen, die menschlich wirken, sind seit dem 2.8.2026 als KI zu kennzeichnen, und zwar direkt vor dem Ton. Ob die Stimme in Kuniberts Folgen darunter fällt, ist offen. Mit einem Menschen am Mikrofon fällt diese Frage für die Stimme weg (Einschätzung).
- **Empfehlung (Einschätzung, vorläufig):** Probehören weiter mit Pocket TTS. Sobald der Betreiber Folgen freigibt, spricht sie ein Mensch, alle Figuren mit verstellter Stimme. Die CC0-Klänge vorher anhören und ihre Seiten sichern.

## 1. Wie viel Text zu sprechen ist

Gezählt mit derselben Liste, aus der `npm run abenteuer:vertonen` die Tondateien macht (`alleTeile` in `abenteuer/ton.mjs`): alle Absätze aller Knoten, die Fragen, die Ansagen der Tasten und die festen Sätze, jedes Stück einmal; die festen Sätze stehen in einer eigenen Zeile. Umgerechnet mit der Formel des VDS: 900 Zeichen mit Leerzeichen sind rund eine Minute gesprochener Text (Q1, Abschnitt 3.1). Ein Wort hat in den Folgen im Schnitt 5,75 Zeichen; eine Minute sind also rund 156 Wörter.

| Tag | Wörter | Zeichen | Minuten | Grundlage |
| --- | ---: | ---: | ---: | --- |
| 1 | 1.912 | 11.027 | 12,3 | gemessen (Entwurf auf `main`, 30.11.2026) |
| 2 | 3.310 | 18.945 | 21,1 | gemessen; viele Absätze hängen am Wissen der Vortage |
| feste Sätze | 26 | 180 | 0,2 | gemessen |
| 3 bis 5 | | | je 12,3 bis 21,1 | Annahme: so viel wie Tag 1 bis Tag 2 (Mitte: je 16,7) |
| 6 und 7 | | | je 20 bis 40 | Annahme: ein Weg so lang wie Tag 1 (Angabe aus dem Chat in der Arbeitsliste, 30.11.2026, 11:45), aber 16 und 17 Enden im Gerüst statt einem (Mitte: je 30) |
| **Staffel** | | | **110 / 145 / 230** | unten / Mitte / oben. Oben: Tag 3 bis 7 mit 0,9 bis 1,0 Minuten je Knoten im Gerüst, so viel wie an Tag 1 und 2 (zusammen 176 bis 195 Minuten) |

Ein Weg von Tag 1 hat 1.115 bis 1.217 Wörter (`node abenteuer/vorlesen.mjs --tag 1 --wege`), also rund 7,5 Minuten. Ein Weg von Tag 2 hat ohne Vorwissen 514 bis 608 Wörter. Aufnehmen muss man aber alle Wege und alle Absätze, die vom Wissen der Vortage abhängen. Darum ist die Menge knapp doppelt (Tag 1) bis sechsmal (Tag 2) so groß wie das, was ein Kind an einem Tag hört.

## 2. Ein Sprecher, der alle Figuren spricht

### 2.1 Was die Verbände sagen

**Gagenkompass 2026 des VDS (Q1, Stand Juni 2026).** Der Verband erhebt die Gagen bei Mitgliedern und deren Kunden. Die Werte sind laut Werkzeugantwort weder Empfehlung noch Pflicht. Je Zeile gibt es einen unteren, mittleren und oberen Durchschnitt. Diese Zeilen passen am ehesten:

| Zeile im Kompass | unterer | mittlerer | oberer | was dazu steht |
| --- | ---: | ---: | ---: | --- |
| 1.8 Hörbuch, je fertiger Stunde (Final Audio Hour) | 250 € | 350 € | 450 € | Der Umfang der Lizenzen und eine Gewinnbeteiligung bestimmen den Preis. Welche Nutzung enthalten ist, steht nicht da. |
| 1.4 App, bis 5 Minuten Text | 500 € | 550 € | 600 € | Lizenz je App, zeitlich unbegrenzt, kein TTS. Es zählt die Textlänge. (Bis 2 Minuten: 300, 400, 450 €.) |
| 1.4 App, je weitere 5 Minuten | 100 € | 125 € | 150 € | wie oben |
| 1.9 Games, erste Stunde | 200 € | 250 € | 350 € | Die erste Stunde fällt an jedem Aufnahmetag neu an. Ob Studiostunde gemeint ist, steht nicht ausdrücklich da. |
| 1.9 Games, jede weitere Stunde | 150 € | 200 € | 350 € | Nutzung in Spielen aller Größen |

Weitere Befunde aus Q1:
- Spielzeug, Hörspiel, Kinder, Rollen, Figuren und Preise je Wort kommen im Kompass nicht vor (laut Werkzeugantwort).
- Die Aufschläge für unbegrenzte Nutzung (zeitlich mindestens dreifach, weltweit mindestens vierfach; zusammen zwölffach laut Werkzeugantwort) stehen im Teil 2 des Kompasses, den Gagenoptionen und Paketen für Werbung. Sie gelten dort für ein Motiv und werden nur von einigen Sprechern auf Anfrage angeboten. Für Hörbuch, App und Games nennt der Kompass sie nicht.
- Eine Abtretung aller Rechte gegen eine Pauschale (Total Buyout) widerspricht laut Werkzeugantwort dem Grundgedanken der Gagen, die auf Lizenzen beruhen.
- Die Gagen enthalten kein Tonstudio. Manche Sprecher bieten ihr eigenes Studio kostenlos an (laut Werkzeugantwort).
- Im Teil Werbung steht: keine Nutzung für maschinelles Lernen oder KI inbegriffen.

**Mehrere Sprecher (zum Vergleich).** Die ältere Gagenliste des VDS von 2019 schlägt für Nebensprecher 50 bis 70 % der Kommentargage vor (Q5, laut Werkzeugantwort). Einschätzung: Ein Ensemble aus Erzähler und sechs Figuren kostet ein Mehrfaches. Der Betreiber hat sich ohnehin für eine Stimme entschieden, die sich verstellt (29.11.2026, 14:44).

**Eine künstliche Kopie der Stimme eines Sprechers.** Der KI-Gagenkompass von VDS, VOICE und VPS-ASP (Q3, Juni 2024) nennt laut Werkzeugantwort 5.000 bis 7.500 € für eine Basis-Synthese mit fünf Studiotagen. Die Gebühr fürs Lernen der Stimme soll danach sechsstellig sein. Einschätzung: Eine echte Aufnahme der Staffel ist viel günstiger als eine geklonte Stimme.

**Andere Quellen.** Der österreichische Verband VOICE nennt für Hörbücher 350 bis 700 € je Stunde; ob die Studiostunde oder die fertige Stunde gemeint ist, sagt der Wortlaut nicht eindeutig. Dazu kommen 80 bis 150 € je Stunde für das Heimstudio und der Schnitt (Q4, Stand 2024, laut Werkzeugantwort; Österreich, nicht Deutschland). Die Agentur Stimme24 nennt Preise für E-Learning, Telefonansagen und Fernsehwerbung; ihre zwei Seiten unterscheiden sich beim E-Learning (Q6: 250 € je Video bis 5 Minuten; Q7: ab 179 € je Minute mit weltweiter, unbefristeter Nutzung; laut Werkzeugantwort). Für Spielzeug nennt keine gelesene Quelle einen Preis.

### 2.2 Schätzung für sieben Folgen

Beträge ohne Umsatzsteuer (Annahme; ob die Werte des Kompasses netto sind, ist nicht geprüft). In Klammern der untere und der obere Durchschnitt.

| Rechenweg | unten (110 Min.) | Mitte (145 Min.) | oben (230 Min.) |
| --- | ---: | ---: | ---: |
| Hörbuch-Satz (1.8), nur Gage | 642 € (458 bis 825) | 846 € (604 bis 1.088) | 1.342 € (958 bis 1.725) |
| App-Satz (1.4), nur Gage | 3.175 € (2.600 bis 3.750) | 4.050 € (3.300 bis 4.800) | 6.175 € (5.000 bis 7.350) |
| Games-Satz (1.9), nur Gage | 1.050 € (800 bis 1.750), 5 Std. | 1.250 € (950 bis 2.100), 6 Std. | 2.050 € (1.550 bis 3.500), 10 Std. |
| Studio und Schnitt (Einschätzung) | 400 bis 1.500 € | 480 bis 1.800 € | 800 bis 3.000 € |

So ist gerechnet: Hörbuch: Minuten durch 60 mal Satz. App: erste 5 Minuten, dann je angefangene 5 Minuten. Games: erste Stunde, dann Folgestunden; angenommen sind 2,5 Aufnahmestunden je fertiger Stunde, auf ganze Stunden gerundet (Einschätzung ohne Quelle: viele kurze Stücke, Wechsel zwischen Figuren). Studio und Schnitt: Der Schnitt kommt immer dazu (Q4); das Studio ist frei, wenn der Sprecher sein eigenes kostenlos mitbringt (Q1, laut Werkzeugantwort). Angenommen sind so viele Schnittstunden wie Aufnahmestunden zu 80 bis 150 € (Stundensatz aus Q4): unten nur der Schnitt zu 80 €, oben Aufnahme und Schnitt zu 150 €. Der Hörbuch-Satz gilt je fertiger Stunde Ton, gerechnet ist hier nach Textlänge. Ruhiges Vorlesen für Kinder dauert vermutlich länger; dann steigt dieser Betrag (Einschätzung).

**Je Minute und je Wort (mittlerer Wert):** Hörbuch-Satz rund 5,80 € je fertiger Minute, also rund 4 Cent je Wort. App-Satz 25 € je Minute, also rund 16 Cent je Wort.

**Einschätzung:** Für ein verkauftes Gerät passt der App-Satz am besten: Die Aufnahmen gehören fest zu einem Produkt, und die Lizenz ist zeitlich unbegrenzt. Mit Studio und Schnitt sind das in der Mitte rund 4.500 bis 5.900 €, oben bis rund 9.200 €. Mit dem Hörbuch-Satz ginge es in der Mitte ab rund 1.300 € (Gage und Schnitt); dann ist der Umfang der Rechte aber Verhandlungssache. Für den Plan (vorläufig, bis Tag 3 geschrieben ist): rund 5.000 € für die Staffel.

### 2.3 Was ein Vertrag regeln sollte (Einschätzung)

- Nutzung: in einem verkauften Gerät, auf einer Speicherkarte, zeitlich unbegrenzt, für jede Stückzahl; Gebiet (deutschsprachige Länder oder weltweit) nennen.
- Bearbeitung: schneiden, Lautstärke angleichen, Klänge darunterlegen.
- KI: keine Nutzung der Aufnahmen zum Training oder Klonen einer Stimme (so auch Q1 und Q3).
- Nennung: ob und wo der Sprecher genannt wird (Anleitung, Packung).
- Nachaufnahmen: Preis für spätere Korrekturen. Darum erst aufnehmen, wenn die Folgen freigegeben sind, und Korrekturen sammeln.
- Eine Anfrage an Sprecher schickt nur der Betreiber (Nachrichten an Dritte).

## 3. Die Klänge

**CC0 kurz:** Der Rechtstext erlaubt jede Nutzung, auch geschäftlich, ohne Namensnennung. Er gibt aber keine Gewähr, und Rechte anderer Personen klärt er nicht (Q9, laut Werkzeugantwort). Wer CC0 wählt, verlässt sich darauf, dass der Hochladende die Rechte hatte.

Alle Angaben laut Werkzeugantwort; kein Klang ist angehört oder heruntergeladen. Abruf 30.11.2026.

| Klang | Wahl | Lizenz laut Seite | Dauer und Art | Ersatz | Hinweis |
| --- | --- | --- | --- | --- | --- |
| `pferd` | kein CC0 | | | CC BY 4.0: https://freesound.org/s/322454/ (Schnauben, Feldaufnahme, 4,8 s) | Abgelehnt: https://freesound.org/s/479792/ (CC0, aber Kopie aus einer alten Sammlung von Filmgeräuschen; Rechte unklar) |
| `kutsche` | kein CC0 | | | CC BY 4.0: https://freesound.org/s/333680/ (Kutsche fährt heran und hält, 39 s) | Abgelehnt: https://freesound.org/s/437075/ und https://freesound.org/s/437071/ (CC0, aber aus derselben Filmsammlung) |
| `topf` | https://freesound.org/s/405589/ | Creative Commons 0 | 44 s, Suppe im Topf auf dem Herd | https://freesound.org/s/343743/ (CC0, laut Beschreibung eher eine heiße Quelle) | |
| `bruellen` | https://freesound.org/s/479380/ | Creative Commons 0 | 60 s, mehrere Brüller, für eine Drachenfigur gestaltet | CC BY 4.0: https://freesound.org/s/334475/ (laut Titel fern, 7,9 s) | Einen Brüller ausschneiden, langsam anschwellen und fern klingen lassen. Vermutlich nicht https://freesound.org/s/466830/ (CC0; der Titel nennt einen Angriff, also wohl zu plötzlich) |
| `wind` | selbst erzeugen | | | | Die CC0-Treffer https://freesound.org/s/60013/ und https://freesound.org/s/60002/ sind unter 0,5 s lang |
| `steinchen` | https://freesound.org/s/567249/ | Creative Commons 0 | 4,2 s, Steine fallen und rollen | https://freesound.org/s/364711/ (CC0, ein Klick, 0,5 s; dreimal setzen) | Vielleicht zu schwer; anhören |
| `fluegel` | https://freesound.org/s/596541/ | Creative Commons 0 | 3,9 s, Flügelschläge eines großen Tiers | https://freesound.org/s/711122/ (CC0, 43 s, Stoffgeräusche, MP3) | Ob es drei Schläge sind: anhören |
| `knistern` | https://freesound.org/s/484338/ | Creative Commons 0 | 2:04, fast erloschener Kamin | https://freesound.org/s/508110/ (CC0, 27 s) | |
| `zischen` | https://freesound.org/s/435832/ | Creative Commons 0 | 4:05, Wasser tropft auf eine heiße Platte | CC BY 3.0: https://freesound.org/s/85482/ (Wasser auf heißem Metall) | Kein Schmied, aber derselbe Klang; Ausschnitt wählen |
| `hammer` | https://freesound.org/s/321889/ | Creative Commons 0 | 25,6 s, Hammer auf Amboss, viele Schläge | CC BY 4.0: https://freesound.org/s/103628/ (ein Schlag) | Drei helle Schläge ausschneiden |
| `abendlied` | selbst erzeugen | | | CC BY 4.0: https://freesound.org/s/118523/ (Spieluhr; welche Melodie und ob sie geschützt ist, ist unklar; CC BY deckt nur die Aufnahme, Einschätzung) | Kein CC0 gefunden |
| `bach` | https://freesound.org/s/442478/ | Creative Commons 0 | 1:56, Fluss über große Steine, eigene Aufnahme | CC BY 3.0: https://freesound.org/s/233445/ | |
| `hahn` | https://freesound.org/s/435506/ | Creative Commons 0 | 2,2 s | https://freesound.org/s/383930/ (CC0, 2,4 s), https://freesound.org/s/347040/ (CC0, 2,7 s) | Leise und fern mischen, nie plötzlich laut |

### 3.1 Die Lücken (Einschätzung)

- **`wind`:** Ein Windstoß lässt sich aus gefiltertem Rauschen selbst erzeugen, mit Anschwellen und Abklingen. Dann gibt es keine fremden Rechte.
- **`abendlied`:** wenige eigene, leise Töne, selbst erzeugt; keine bekannte Melodie. Jeder Tag endet mit denselben Tönen. Auch hier gibt es dann keine fremden Rechte. Die Probe-Seite spielt dafür schon vier fallende Töne als Platzhalter (`abendlied` in `abenteuer/probe-vorlage.html`); daraus lässt es sich machen.
- **`pferd`:** am saubersten eine eigene Aufnahme, zum Beispiel mit dem Handy in einem Reitstall, mit Erlaubnis des Stalls. Sonst CC BY 4.0 mit Namensnennung in der Anleitung.
- **`kutsche`:** eine eigene Aufnahme ist schwer. Wege: CC BY 4.0 mit Namensnennung, oder in den Paketen von Sonniss suchen (Lizenz unten; welche Klänge drin sind, ist nicht geprüft).

### 3.2 Bevor ein Klang ins Gerät kommt (Einschätzung)

1. Seite öffnen und die Lizenz am Tag des Herunterladens prüfen. Die Seite sichern (PDF oder Bildschirmfoto mit Datum). Die Kopie zeigt den Namen des Hochladenden: Sie bleibt außerhalb des Repos.
2. Anhören: keine Stimmen, keine Musik, nichts, was man erkennt.
3. Herunterladen geht bei Freesound wohl nur mit Konto (nicht geprüft). Das ist Sache des Betreibers; Läufe legen keine Konten an.
4. Schneiden, sanft ein- und ausblenden, die Lautstärke begrenzen: Klänge schwellen an und erschrecken nie (`docs/Abenteuer-Messlatte.md`). Die Firmware macht Ton nur leiser, nie lauter (`kb_ton_stelle_leiser` in `firmware/esp32-s3/main/kb_karte.h`): Wie laut ein Klang neben der Stimme ist, legt allein die Datei fest. Format wie auf der Karte: WAV, mono, 16 Bit, 24.000 Hz (`ZIEL_RATE` in `abenteuer/ton.mjs`), einfacher Kopf mit 44 Byte (`kb_ton_pruefe_kopf`, ebenda). Ablage: `abenteuer/klang/<name>.wav`; der Ordner steht seit diesem PR in `.gitignore`. Seit 01.12.2026 macht das der Befehl `node abenteuer/klang.mjs` ([`abenteuer/README.md`](../../abenteuer/README.md), „Geladene Klänge schneiden“).
5. Eine Liste führen: Klang, Kurzadresse, Lizenz, Abrufdatum. Klänge unter CC BY brauchen eine Nennung in der Anleitung. Die Nennung mit Namen liegt nicht im Repo; dort stehen nur Kurzadressen.

### 3.3 Lizenzen der Sammlungen

| Quelle | Geschäftlich | Namensnennung | Dateien einzeln weitergeben | Einschätzung für das Gerät |
| --- | --- | --- | --- | --- |
| Freesound (Q8) | je Klang eine von drei Lizenzen: CC0 und CC BY ja, CC BY-NC nein | bei CC BY ja | nach der Lizenz des Klangs | CC0 bevorzugen; CC BY mit Nennung; NC nie |
| CC0 1.0 (Q9) | für jeden Zweck, auch geschäftlich | nein | erlaubt (jeder Zweck) | gut; keine Gewähr für Rechte Dritter |
| Sonniss, Pakete zur GDC (Q10) | für private und geschäftliche Projekte | nein | Weitergabe und Kopien erlaubt; die Klänge so, wie sie kommen, verkaufen nicht | geeignet, wenn bearbeitet (Einschätzung) |
| Pixabay (Q11, Q12) | ja | nein | nicht unbearbeitet (Standalone); nicht auf Waren drucken (Zusammenhang laut Werkzeugantwort: Marken und Logos) | meiden: einzelne Dateien auf der Karte könnten als unbearbeitet gelten (Einschätzung) |
| Mixkit (Q13) | ja | nicht gefunden | nicht einzeln weitergeben | meiden, aus demselben Grund |
| Zapsplat, kostenlos (Q14) | ja | ja, außer mit bezahltem Konto | Weitergabe auf Festplatte oder DVD gilt als Verstoß | meiden; die eigene Lizenz für Waren war nicht lesbar |
| Kenney (Q15) | (nur ein Paket gelesen: CC0) | | | kein passender Klang gesucht |
| BBC Sound Effects | nicht gelesen | | | offen; die Suche lieferte keine Lizenzseite |

## 4. Vergleich mit der künstlichen Stimme (Pocket TTS)

| | Ein Mensch spricht | Pocket TTS |
| --- | --- | --- |
| Kosten | rund 5.000 € für die Staffel (Einschätzung, Abschnitt 2.2) | keine Lizenzkosten; Rechenzeit am eigenen Rechner |
| Änderungen | neuer Aufnahmetermin; die erste Stunde fällt je Tag neu an (Q1, Games) | geänderte Sätze neu erzeugen kostet nichts (`npm run abenteuer:vertonen` macht nur die geänderten) |
| Lizenz | Vertrag mit dem Sprecher (Abschnitt 2.3) | Programm MIT; Gewichte laut Modellkarte CC BY 4.0, für die deutschen Gewichte nicht belegt (Risiko R6); Stimme `stuart_bell` CC0, Einwilligung des Sprechers offen (Risiko R1); Verbotsliste von Kyutai. Einzelheiten: [`stimme-lizenz.md`](stimme-lizenz.md) |
| Kennzeichnung | für die Stimme keine (Einschätzung) | Der VDS liest die KI-Verordnung so: Seit dem 2.8.2026 sind veröffentlichte Deepfakes zu kennzeichnen. Synthetisches Audio, das menschlich wirkt, muss als KI-generiert gekennzeichnet werden, direkt vor dem Ton. Verantwortlich ist, wer das KI-System nutzt (Q2; Auslegung eines Verbands, keine amtliche). Das Papier nennt auch eine Auslegung der Radiozentrale für allgemeine KI-Stimmen; nach der Antwort des Abrufs sind sie danach nur Deepfakes, wenn sie einen falschen Anschein von Echtheit wecken. Ob `stuart_bell` als allgemeine Stimme gilt, ist offen: Sie beruht auf der Aufnahme eines echten Sprechers (R1). Dazu nach [`ki-hinweis.md`](ki-hinweis.md): Art. 50 Abs. 2 verlangt eine maschinenlesbare Marke, und Pocket TTS setzt nach den gelesenen Seiten keine. Für Stufe 1 klärt das N1129-1150-f (ruht). |
| Klang und Figuren | Einschätzung: klingt nach Vorlesen ([`../Ideen.md`](../Ideen.md)); Figuren durch Schauspiel | künstlich; Figuren nur über Tonhöhe und Tempo (`abenteuer/stimmen.json`) |

## 5. Einschätzung und Empfehlung

Vorläufig, Claude (Lauf Recherche), 30.11.2026, 12:45:

1. **Jetzt:** weiter mit Pocket TTS probehören. Es kostet nichts, und die Folgen ändern sich noch.
2. **Nach der Freigabe:** die freigegebenen Folgen von einem Menschen sprechen lassen, eine Stimme für alle Figuren. Budget rund 5.000 € (vorläufig; oben bis rund 9.000 €). Gründe: wärmer, keine Frage der KI-Kennzeichnung für die Stimme, keine offene Einwilligung hinter einer fremden Stimme. Risiken: Kosten; jede spätere Änderung braucht eine neue Aufnahme; nicht jeder Sprecher kann sieben Figuren gut unterscheiden (Hörprobe vorher).
3. **Klänge:** die neun CC0-Kandidaten anhören und ihre Seiten sichern; `wind` und `abendlied` selbst erzeugen (Folgepunkt N1130-1220-a); für `pferd` und `kutsche` eine eigene Aufnahme oder CC BY mit Nennung. Pixabay, Mixkit und Zapsplat für das Gerät meiden.

## Quellen

Alle abgerufen am 30.11.2026. Je Quelle höchstens ein Zitat.

| Nr. | Quelle | Adresse | gelesen | Zitat |
| --- | --- | --- | --- | --- |
| Q1 | VDS, Gagenkompass 2026 (Stand Juni 2026) | https://www.sprecherverband.de/wp-content/uploads/2026/10/VDS_Gagenkompass_2026.pdf | ja, im Wortlaut laut Werkzeug | „900 Zeichen inkl. Leerzeichen = ca. 1 Minute gesprochener Text“ |
| Q2 | VDS, Kennzeichnungspflicht für KI-generierte Audio-Inhalte nach dem AI Act (20.08.2026) | https://www.sprecherverband.de/wp-content/uploads/2026/08/VDS_Kennzeichnungspflicht_KI_2026.pdf | ja, im Wortlaut laut Werkzeug | „Seit dem 2. August 2026 sind Deepfakes, die öffentlich gemacht werden, kennzeichnungspflichtig.“ |
| Q3 | VDS, VOICE und VPS-ASP: KI-Gagenkompass und Vertragsrichtlinien DACH (Juni 2024) | https://sprecherverband.at/sites/default/files/media/docs/KI-Gagenkompass%20DACH%20-%20VOICE%20-%20final.pdf | Werkzeugantwort | „Basis-Synthese pauschal (inklusive 5 Studiotage) 5.000 € - 7.500 €“ |
| Q4 | VOICE (Österreich), Rate Guide 2024 | https://sprecherverband.at/sites/default/files/media/docs/VOICE_Rate%20Guide%20-%202024.pdf | Werkzeugantwort | „Audio Book 350-700 € per completed studio hour“ |
| Q5 | VDS, Gagenliste 2019 (Kopie bei casting-network.de) | https://www.casting-network.de/hilfetexte/151_Gagenliste_des_Verbandes_Deutscher_Sprecher.pdf | Werkzeugantwort | „zwischen 50 und 70% der Kommentargage anzusetzen“ |
| Q6 | Stimme24, Preisliste (Stand März 2026) | https://www.stimme24.com/en/price-list | Werkzeugantwort | „Per video up to 5 minutes €250excl. VAT“ |
| Q7 | Stimme24, Pricing Guide 2026 | https://www.stimme24.com/en/guide/german-voice-over-rates/ | Werkzeugantwort | „From €179 / min“ |
| Q8 | Freesound, Hilfe: FAQ | https://freesound.org/help/faq/ | Werkzeugantwort | „freesound lets the user select one of three licenses for their sounds“ |
| Q9 | Creative Commons, CC0 1.0 Universal, Rechtstext | https://creativecommons.org/publicdomain/zero/1.0/legalcode.en | Werkzeugantwort | „Affirmer disclaims responsibility for clearing rights of other persons“ |
| Q10 | Sonniss, GDC Game Audio Bundle License | https://sonniss.com/gdc-bundle-license/ | Werkzeugantwort | „Licensee may not sell any of the sound effects as they come.“ |
| Q11 | Pixabay, License Summary | https://pixabay.com/service/license-summary/ | Werkzeugantwort | „cannot sell or distribute Content (either in digital or physical form) on a Standalone basis“ |
| Q12 | Pixabay, Terms of Service (Stand 20.10.2026) | https://pixabay.com/service/terms/ | Werkzeugantwort | „You do not need to credit Pixabay or the contributor of Content“ |
| Q13 | Mixkit, Sound Effects Free License | https://mixkit.co/license/modal/sfxFree/ | Werkzeugantwort | „You can't redistribute the Item on its own, as stock, in a tool or template“ |
| Q14 | Zapsplat, „Can I use your sound effects in my project?“ | https://www.zapsplat.com/can-i-use-your-sound-effects-in-my-project/ | Werkzeugantwort | „classed as redistributing our sound effects and is a violation of our License Agreement“ |
| Q15 | Kenney, RPG Audio | https://kenney.nl/assets/rpg-audio | Werkzeugantwort | „Creative Commons CC0“ |

Die Klangseiten aus Abschnitt 3 sind eigene Quellen (Abruf 30.11.2026, Werkzeugantwort). Ihr Zitat ist die Lizenz, wie sie in der Tabelle steht („Creative Commons 0“, „Attribution 4.0“ oder „Attribution 3.0“).

Nicht lesbar (nicht wiederholt): Sonniss, Sound Library License (`client_error`); Zapsplat, Standard License und Merchandising License (`client_error`); zwei Dateiseiten bei Wikimedia Commons (`url_not_found`); mehrere Klangseiten bei Freesound (`client_error`); das Glossar des VDS (Freigabe nötig).

## Nicht geprüft

- Kein Klang angehört oder heruntergeladen. Ob er sauber ist (keine Stimmen, keine Musik), ist offen.
- Fast alle Werte kommen aus Antworten eines kleinen Modells. Nur Q1 und Q2 lagen laut Werkzeug im Wortlaut vor.
- Ob die Werte des Gagenkompasses netto sind; welche Nutzung der Hörbuch-Satz enthält; ob die App-Lizenz Verkauf, Gebiet und Stückzahl deckt; was kein TTS genau heißt (Glossar nicht lesbar).
- Die Länge von Tag 3 bis 7 (Annahmen; oben über die Zahl der Knoten). Die Zahl der Aufnahme- und Schnittstunden (Einschätzung ohne Quelle). Wie lange ruhiges Vorlesen wirklich dauert (die Formel des VDS rechnet nach Textlänge).
- Ob die CC0-Angaben bei Freesound stimmen, also ob die Hochladenden die Rechte hatten.
- Welche Klänge in den Paketen von Sonniss stecken; die Lizenzen von Zapsplat für Waren; die Lizenz der BBC.
- Ob Herunterladen bei Freesound ein Konto braucht.
- Kennzeichnung der künstlichen Stimme in Stufe 1: Recht ruht (N1129-1150-f). Q2 ist die Auslegung eines Verbands.
- Kein Sprecher wurde angefragt.

## Nächste Schritte

- **Manuel (im Chat):** sagen, ob die freigegebenen Folgen später ein Mensch sprechen soll, und ob rund 5.000 € als Rahmen passen. Wenn ja, schreibt Claude im Chat eine Anfrage an zwei bis drei Sprecher; abgeschickt wird sie nur mit deinem Okay.
- **Manuel (im Browser):** die gewählten CC0-Klänge bei Freesound öffnen, anhören, Seiten sichern und herunterladen. Ablage am Rechner in `abenteuer/klang/` (nie ins Repo).
- **Claude (Lauf „Bauen“):** N1130-1220-a: `wind` und `abendlied` selbst erzeugen; geladene Klänge schneiden und ins Format bringen.
- **Claude (Lauf „Recherche“):** N1130-1220-b: für `pferd` und `kutsche` Klänge mit klarer Lizenz finden (Pakete von Sonniss, weitere Suche nach CC0).

## Nachtrag 01.12.2026, 11:45: zwei CC0-Kandidaten je Klang (Chat, vorläufig)

Gesucht mit der Websuche in freesound.org, nichts angehört oder heruntergeladen. „CC0 laut Seite“ heißt: Der Suchausschnitt zeigte „Creative Commons 0“. Lizenz am Tag des Herunterladens neu prüfen (Abschnitt 3.2). Keine Rechtsberatung.

| Klang | Kandidat 1 | Kandidat 2 | Hinweis |
| --- | --- | --- | --- |
| `hammer` | https://freesound.org/s/321889/ (25,6 s, viele Schläge; CC0 laut Recherche vom 30.11., heute nicht im Ausschnitt) | https://freesound.org/s/434339/ (19,6 s, verschiedene Schläge; CC0 laut Seite) | Drei helle Schläge ausschneiden. Ein einzelner Schlag zum Setzen: https://freesound.org/s/475416/ (4 s, CC0 laut Seite) |
| `knistern` | https://freesound.org/s/484338/ (2:04, Kamin fast aus; CC0 laut Seite) | https://freesound.org/s/508110/ (27 s, mono, Feuer mit kleinen Knacklauten; CC0 laut Seite) | Die Schlagwörter von 508110 nennen auch „sinister“: anhören |
| `bach` | https://freesound.org/s/442478/ (1:56, Fluss über Steine; CC0 laut Recherche vom 30.11.) | https://freesound.org/s/381202/ (Wasser rieselt in einem Bach; CC0 laut Seite; Dauer nicht im Ausschnitt) | Ein ruhiges Stück ohne Vögel wählen; https://freesound.org/s/370870/ (30,8 s, CC0) hat Vogelrufe im Hintergrund |
| `hahn` | https://freesound.org/s/435506/ (2,2 s; CC0 laut Seite) | https://freesound.org/s/383930/ (2,4 s, ein Zwerghahn; CC0 laut Seite) | Leise und fern mischen, nie plötzlich laut. Noch ein Ersatz: https://freesound.org/s/347040/ (2,7 s, CC0 laut Seite; am Ende abgeschnitten) |

Nicht geprüft: ob die Hochladenden die Rechte hatten (CC0 gibt dafür keine Gewähr); wie die Klänge klingen; ob Freesound zum Herunterladen ein Konto verlangt (Sache des Betreibers).
