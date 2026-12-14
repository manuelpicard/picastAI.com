# Texte für Packung und Anleitung (Entwurf)

**Stand:** 11.12.2026, Entwurf von Claude Opus 5.5, vorläufig. Auftrag des Betreibers im Chat (11.12.2026, 12:52: „setze das was noch offen ist um“; Punkt „Texte für Packung und Anleitung mit dem KI-Hinweis“ aus `claude/aufgaben.md`). Keine Rechtsberatung.

**Wozu:** Seit 07.12.2026, 17:44 spricht das Gerät keinen KI-Hinweis mehr (Wort des Betreibers). Den Hinweis tragen darum nur noch Packung, Anleitung, Produktseite und `KUNIBERT/KI-HINWEIS.TXT` auf der Karte ([`Stimme.md`](Stimme.md), Abschnitt „KI-Hinweis: Wortlaut (07.12.2026)“, Restrisiko dort). Vor dem Verkauf müssen diese Texte fertig sein.

**Grundlage:** [`Kunibert-Versprechen.md`](Kunibert-Versprechen.md) (vor allem Satz 1, 3, 4, 6, 7 und 8), [`abenteuer/ki-hinweis.mjs`](../abenteuer/ki-hinweis.mjs) (Text auf der Karte), [`firmware/esp32-s3/README.md`](../firmware/esp32-s3/README.md) (Abschnitte „Was das Grundgerät tut“ und „Die Tasten“), [`Hardware-Figur.md`](Hardware-Figur.md).

## Regeln für diese Texte

- Nur sagen, was das Gerät heute wirklich tut. Was erst geplant ist (Akku, Live-Modus, „eine Folge pro Tag“), steht nicht drauf.
- Der KI-Hinweis sagt dasselbe wie `KI-HINWEIS.TXT`. Ändert sich einer, ändert sich der andere.
- Nie behaupten, ein Mensch habe jede Folge gehört (Tage werden automatisch freigegeben, Satz 2 ist gestrichen).
- Kunibert und das Gerät sind kein Freund (Satz 4). Keine Sätze wie „dein bester Freund“ oder „Kunibert wartet auf dich“.
- Kein Kaufdruck (Satz 6): keine Sammelaufrufe, kein „hol dir jetzt auch …“, keine Belohnung fürs Einschalten.
- Kein Alter als Zielgruppe (Wort des Betreibers, 29.11.2026, 13:00). Pflicht-Warnhinweise bleiben davon unberührt (siehe „Offen“).
- Platzhalter stehen in eckigen Klammern und heißen „offen“.

## 1. Packung

### Vorderseite

> **Ritter Kunibert**
> Hörabenteuer zum Mitentscheiden
>
> Drei Tasten. Du entscheidest, was Kunibert tut.
>
> Ohne Mikrofon · ohne Internet · ohne App
>
> **Mit KI gemacht:** Stimmen, Geräusche und Musik sind mit künstlicher Intelligenz (KI) erzeugt, die Geschichten mit KI geschrieben. Mehr auf der Rückseite.

Warum der KI-Satz vorn steht: Wer die Packung im Laden oder auf einem Bild im Netz sieht, soll es vor dem Kauf lesen, nicht erst nach dem Öffnen ([`recherche/ki-hinweis.md`](recherche/ki-hinweis.md), E5; Einschätzung).

### Rückseite

> **So geht Ritter Kunibert**
>
> Ritter Kunibert zieht los, um ein Dorf von einem Drachen zu befreien. Jeden Tag erlebt er ein neues Stück seines Abenteuers. An festen Stellen fragt der Erzähler: Was soll Kunibert tun?
>
> - **Schwert:** mutig voran.
> - **Schild:** vorsichtig sein und schützen.
> - **Laterne:** genau hinsehen.
>
> Jede Wahl hat Folgen. Was Kunibert heute lernt oder findet, hilft ihm an einem späteren Tag. Den Drachen zu besiegen ist nicht leicht. Ein Plan darf auch schiefgehen, und am nächsten Tag geht es weiter.
>
> Drückt niemand, wartet Kunibert ab. Auch das ist eine Wahl.
>
> Mehrere Kinder können zusammen hören: Jedes nimmt eine Taste.
>
> Ein Tag ist eine Folge. Danach hört das Gerät von selbst auf. Nichts spielt von allein weiter.
>
> **In der Packung:** Ritterfigur mit Lautsprecher und vier Leuchttasten, Speicherkarte mit Staffel 1 [offen: Zahl der Tage, nur wenn alle Tage freigegeben und vertont sind], Anleitung. USB-C-Kabel und Netzteil (5 V) [offen: liegen bei oder nicht].
>
> **Was das Gerät nicht tut:**
> Es hat kein Mikrofon und hört nicht zu. Die Software enthält keinen Code für WLAN, Bluetooth oder Internet. Es braucht kein Konto und keine App. Es sammelt nichts über das Kind. Auf der Speicherkarte merkt es sich nur, wo die Geschichte steht.
>
> **Hinweis zu künstlicher Intelligenz (KI)**
> Diese Hörabenteuer sind mit KI gemacht. Alle Stimmen, auch die des Erzählers, sind mit KI erzeugt (ElevenLabs). Die Geräusche und die Musik sind größtenteils mit KI erzeugt. Die Geschichten schreibt die KI Claude von Anthropic nach einem Plan von picastAI.com mit. Das Gerät selbst enthält keine KI. Es spielt nur ab, was auf der Speicherkarte liegt.
>
> [offen: Hersteller mit Name, Postanschrift und E-Mail · Typ- oder Seriennummer · CE-Zeichen · Symbol durchgestrichene Mülltonne · Warnhinweise · Verpackungs-Symbole]

## 2. Anleitung

> # Ritter Kunibert – Anleitung
>
> ## Bevor es losgeht (für Erwachsene)
>
> - Ritter Kunibert erzählt fertige Hörabenteuer von einer Speicherkarte. Das Gerät hat kein Mikrofon, kein Internet und keine App. Es braucht kein Konto.
> - **Hinweis zu KI:** Alle Stimmen, auch die des Erzählers, sind mit künstlicher Intelligenz (KI) von ElevenLabs erzeugt. Die Geräusche und die Musik sind größtenteils mit KI erzeugt; einzelne Geräusche berechnet ein eigenes Programm. Die Geschichten schreibt die KI Claude von Anthropic nach einem Plan von picastAI.com mit. Das Gerät selbst enthält keine KI. Diesen Hinweis gibt es auch als Datei auf der Speicherkarte: `KUNIBERT/KI-HINWEIS.TXT`.
> - Das Gerät sagt den Hinweis nicht beim Abspielen. Bitte erklären Sie Ihrem Kind vor dem ersten Hören in eigenen Worten, dass die Stimmen ein Computer gemacht hat. Ein Vorschlag: „Die Stimmen, die Geräusche und die Musik hat ein Computer gemacht. Die Geschichte hat ein Computer mit ausgedacht.“
> - Kunibert ist eine Figur in einer Geschichte. Das Gerät ist kein Freund und spielt keinen. Es ersetzt niemanden, der vorliest oder zuhört.
>
> ## Anschließen
>
> 1. Die Speicherkarte steckt schon im Gerät. Bitte nur herausnehmen, wenn Sie sie am Computer ansehen oder sichern wollen.
> 2. Das USB-C-Kabel hinten in die Figur stecken und mit einem USB-Netzteil (5 V) verbinden. Einen Ein-Schalter gibt es nicht [offen: bleibt das so].
> 3. Nach wenigen Sekunden atmet das Licht der weißen Erzähltaste langsam. Dann ist Kunibert bereit.
>
> ## Die Tasten
>
> | Taste | Was sie tut |
> | --- | --- |
> | **Erzähltaste (weiß)** | Kurz drücken: Der nächste Tag beginnt. Während erzählt wird: Pause; noch einmal drücken: weiter. Wenn der Erzähler fragt: Die Frage kommt noch einmal. Lange drücken (1 Sekunde), bis das Licht hell wird, dann loslassen: Wenn der Erzähler fragt, sagt er, was Kunibert dabeihat. Wenn das Gerät bereit ist, öffnet sich das kleine Menü. |
> | **Schwert (rot)** | mutig voran |
> | **Schild (grün)** | vorsichtig sein und schützen |
> | **Laterne (gelb)** | genau hinsehen |
>
> **Entscheiden:** Wenn der Erzähler fragt, leuchten die Tasten, die gerade gehen. Der erste Druck sagt, was diese Taste jetzt bedeutet. Der zweite Druck auf dieselbe Taste entscheidet. So kann man es sich noch anders überlegen. Am Anfang eines Tages erinnert der Erzähler daran: „Drück noch einmal, dann tut er es.“
>
> **Niemand drückt:** Nach etwa 10 Sekunden fragt der Erzähler nach. Drückt dann wieder niemand, wartet Kunibert ab, und die Geschichte geht weiter. Hat das Kind schon einmal gedrückt und nur noch nicht bestätigt, tut Kunibert das, was es gewählt hat.
>
> **Im Takt drücken:** Manchmal kommt es auf den richtigen Moment an. Dann leuchten alle drei Wahltasten. Den Moment hört man; das Licht verrät ihn nicht.
>
> **Leiser und lauter:** Erzähltaste gedrückt halten und dazu Schwert drücken (leiser) oder Laterne drücken (lauter). Nach jedem Einschalten beginnt das Gerät mittellaut.
>
> **Was gestern geschah:** Bevor ein neuer Tag beginnt, den Schild 1 Sekunde gedrückt halten. Der Erzähler sagt in drei Sätzen, was am letzten Tag geschah, dann beginnt der neue Tag.
>
> **Alte Tage noch einmal hören:** Wenn das Gerät bereit ist, die Laterne drücken. Der Erzähler nennt den letzten Tag, jeder weitere Druck den Tag davor. Mit der Erzähltaste spielt der gewählte Tag. Das verändert nichts am Stand der Geschichte. Mit dem Schwert geht es zurück zum neuen Tag.
>
> **Ein eigenes Buch für jedes Kind:** Das Gerät hat drei Bücher: ein rotes, ein grünes und ein gelbes. Jedes Buch merkt sich seinen eigenen Stand der Geschichte. So kann jedes Geschwisterkind sein eigenes Abenteuer hören, und keiner spielt den Weg des anderen weiter. Umschalten: Wenn das Gerät bereit ist, die Erzähltaste gedrückt halten und dazu den Schild drücken. Der Erzähler sagt das Buch („Das grüne Buch.“) und den nächsten Tag darin. Die Taste in der Farbe des Buchs leuchtet kurz. Das Gerät merkt sich das Buch auch nach dem Ausschalten. In einem Buch steht kein Name und nichts über das Kind.
>
> **Das kleine Menü:** Nach den ersten beiden Tagen sagt der Erzähler am Ende, wie man es findet. Wenn das Gerät bereit ist, die Erzähltaste 1 Sekunde gedrückt halten, bis das Licht hell wird, dann loslassen. Der Erzähler sagt: „Schwert: weiter. Schild: ein anderes Buch. Laterne: gestern noch einmal.“ Dann einmal drücken. Schwert: Der nächste Tag beginnt. Schild: Das nächste Buch gilt. Laterne: Der letzte Tag kommt noch einmal; das verändert nichts am Stand der Geschichte. Die Laterne leuchtet nur, wenn in diesem Buch schon ein Tag gespielt ist. Wer nichts wählen will: Erzähltaste kurz drücken oder 10 Sekunden warten.
>
> ## Ein Tag ist eine Folge
>
> Ein Tag dauert ungefähr 8 bis 15 Minuten [offen: am Gerät messen; geschätzt aus rund 1000 bis 1900 Wörtern je Weg, Tag 1 bis 6, bei rund 130 Wörtern je Minute]. Am Ende hört das Gerät von selbst auf. Den nächsten Tag startet erst ein neuer Druck auf die Erzähltaste. Wie oft am Tag gehört wird, bestimmen Sie.
>
> Das Gerät merkt sich, was Kunibert weiß, damit der nächste Tag dazu passt. Ein Tag zählt erst, wenn er zu Ende gehört ist. Wird der Stecker mitten im Tag gezogen, beginnt dieser Tag beim nächsten Mal von vorn.
>
> Ist alles gehört, leuchtet die Erzähltaste nur noch schwach. Mit der Laterne lassen sich alte Tage weiter hören.
>
> ## Von vorn beginnen
>
> Die Speicherkarte herausnehmen, in einen Computer stecken und im Ordner `KUNIBERT` die Datei des Buchs löschen: `STAND.TXT` (rotes Buch), `STAND2.TXT` (grünes Buch) oder `STAND3.TXT` (gelbes Buch). Karte wieder einstecken. In diesem Buch beginnt Kunibert wieder an Tag 1. Die anderen Bücher bleiben, wie sie sind.
>
> ## Die Speicherkarte
>
> Alle Folgen liegen offen auf der Karte, im Ordner `KUNIBERT`. Das Gerät braucht keinen Server und spielt auch dann, wenn es picastAI.com nicht mehr gibt. Bitte sichern Sie den Ordner einmal auf Ihrem Computer. Formatieren Sie die Karte nicht, sonst sind die Folgen weg.
>
> Was das Gerät auf die Karte schreibt: nur, wo die Geschichte in jedem Buch steht (`STAND.TXT`, `STAND2.TXT`, `STAND3.TXT`), und welches Buch gerade gilt (`BUCH.TXT`). Keine Uhrzeit, keine Zähler, keine Namen, nichts über das Kind.
>
> ## Wenn etwas nicht geht
>
> | Was Sie sehen | Was hilft |
> | --- | --- |
> | Kein Licht | Kabel und Netzteil prüfen. |
> | Die Erzähltaste blinkt | Die Speicherkarte fehlt oder passt nicht. Karte ganz hineinschieben; sonst den gesicherten Ordner `KUNIBERT` wieder auf die Karte kopieren. |
> | Die Erzähltaste leuchtet schwach, nichts spielt | Alle Tage sind gehört. Alte Tage mit der Laterne, oder von vorn beginnen (siehe oben). |
> | Zu leise oder zu laut | Erzähltaste halten, dazu Laterne (lauter) oder Schwert (leiser). |
> | Die Geschichte ist an einer anderen Stelle als gedacht | Vielleicht gilt ein anderes Buch. Erzähltaste halten und Schild drücken, bis der Erzähler das richtige Buch nennt. |
>
> ## Sicherheit
>
> [offen: Warnhinweise nach den Vorgaben für Spielzeug und Elektrogeräte, zum Beispiel zu Kleinteilen (Speicherkarte), Kabel, Netzteil, Lautstärke, Reinigung und Entsorgung; Altersangabe nur, wenn sie Pflicht ist]
>
> ## Hersteller
>
> [offen: Name, Postanschrift, E-Mail, Typ- oder Seriennummer, Hinweis auf die Konformitätserklärung]

## 3. Produktseite (kurz)

> **Ritter Kunibert** – Hörabenteuer zum Mitentscheiden. Eine Ritterfigur mit drei Tasten erzählt jeden Tag ein Stück eines großen Abenteuers, und du entscheidest mit. Ohne Mikrofon, ohne Internet, ohne App. Nach jeder Folge hört das Gerät von selbst auf.
>
> **Mit KI gemacht:** Alle Stimmen, die meisten Geräusche und die Musik sind mit künstlicher Intelligenz erzeugt (ElevenLabs). Die Geschichten schreibt die KI Claude von Anthropic nach unserem Plan mit. Das Gerät selbst enthält keine KI.

## Abgleich mit dem Gerät

Jede Aussage oben und wo sie belegt ist:

| Aussage | Beleg |
| --- | --- |
| kein Mikrofon, keine Netz-Software | `CLAUDE.md`, „Feste Regeln“; CI-Job `build-stufe1` prüft die fertige Firmware |
| hört nach einem Tag auf, nichts spielt von allein | `firmware/esp32-s3/README.md`, „Was das Grundgerät tut“ |
| zweimal drücken, Nachfrage nach 10 s, Abwarten | dort, „Die Tasten“ (`KB_S1_WARTE_S`, `KB_S1_NACHFRAGE_S`) |
| Lautstärke über Erzähltaste plus Schwert oder Laterne, Start mittellaut (Stufe 5 von 10), nicht gemerkt | dort, „Was das Grundgerät tut“ und „Die Tasten“ |
| Rückblick mit Schild, alte Tage mit Laterne | dort, „Die Tasten“ (Format 6) |
| drei Bücher (rot, grün, gelb), Erzähltaste halten plus Schild, Buch bleibt nach dem Ausschalten, Dateien `STAND2.TXT`, `STAND3.TXT`, `BUCH.TXT` | dort, „Was das Grundgerät tut“ und „Die Tasten“ (Format 7, seit 14.12.2026); am Gerät nicht geprüft |
| kleines Menü: Erzähltaste lang in Bereitschaft, Satz im Wortlaut, ein Druck wählt, zu nach 10 s | dort, „Die Tasten“ (Format 7, seit 14.12.2026); am Gerät nicht geprüft |
| Stand nur, wenn der Tag zählt; Stecker ziehen: Tag von vorn | dort, „Die Logik“, Schritt 5, und Abnahme Punkt 4 |
| Blinken ohne Karte, schwach bei „nichts zu spielen“ | dort, „Die Tasten“ |
| Strom über USB-C, kein Akku | `docs/Hardware-Figur.md` |
| KI-Hinweis | `abenteuer/ki-hinweis.mjs` (`KI_HINWEIS_DATEI`) |

## Offen

- **Warnhinweise, CE, Hersteller-Angaben, Entsorgung:** Was Pflicht ist, steht als Liste in [`recherche/vorgaben-serienprodukt.md`](recherche/vorgaben-serienprodukt.md), Abschnitt 8. Eine Prüfung für dieses Gerät gibt es nicht (Punkt N1129-1150-f, ruht). Keine Rechtsberatung.
- **Altersangabe:** Ob trotz „kein Alterslimit“ ein Warnhinweis wie „Nicht für Kinder unter 3 Jahren“ nötig ist (Speicherkarte als Kleinteil), ist offen.
- **Neues Restrisiko (Einschätzung):** Ohne gesprochenen Hinweis erreicht der KI-Hinweis das Kind nur über Erwachsene. Die Anleitung bittet sie darum, es dem Kind zu sagen. Ob das nach Art. 50 der KI-Verordnung reicht, ist offen ([`Stimme.md`](Stimme.md), Restrisiko vom 07.12.2026).
- **Dauer eines Tages:** geschätzt, nicht gemessen.
- **Was in der Packung liegt** (Kabel, Netzteil, wie viele Tage): hängt am fertigen Produkt.
- **Wenn Akku oder Ein-Schalter dazukommen:** Abschnitt „Anschließen“ neu schreiben.
- **Barrierefreiheit:** Ob ein gedruckter Hinweis für gehörlose Erwachsene reicht, ist offen ([`recherche/ki-hinweis.md`](recherche/ki-hinweis.md), Punkt N1126-1153-f).

## Nicht geprüft

- Ob ein Kind oder Erwachsener die Anleitung ohne Hilfe versteht (niemand hat sie gelesen).
- Ob die Tabelle „Wenn etwas nicht geht“ am Gerät stimmt; Blinken und Schwachleuchten sind am Gerät nicht eigens abgenommen.
- Ob ein Tag nach gezogenem Stecker wirklich von vorn beginnt (Abnahme am Gerät, Punkt 4, offen).
- Ob „Jones“ auf der Aufnahme eines echten Sprechers beruht; der Text sagt darum nur „mit KI erzeugt“, nicht „erfunden“.

## Nächste Schritte

- **Betreiber (im Chat):** lesen und sagen, was nicht passt; sonst gilt der Entwurf.
- **Claude:** bei jeder Änderung an Tasten, Firmware oder `ki-hinweis.mjs` diesen Text mitprüfen; die Platzhalter füllen, sobald Recht und Hardware feststehen.
