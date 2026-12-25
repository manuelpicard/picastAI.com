# Texte für Packung und Anleitung (Entwurf)

**Stand:** 23.12.2026, Entwurf von Claude, vorläufig (erste Fassung 11.12.2026; was sich geändert hat: „Nachtrag 22.12.2026“ und „Nachtrag 23.12.2026“ unten). Auftrag des Betreibers im Chat (11.12.2026, 12:52: „setze das was noch offen ist um“; Punkt „Texte für Packung und Anleitung mit dem KI-Hinweis“ aus `claude/aufgaben.md`). Keine Rechtsberatung.

**Wozu:** Seit 07.12.2026, 17:44 spricht das Gerät keinen KI-Hinweis mehr (Wort des Betreibers). Den Hinweis tragen darum nur noch Packung, Anleitung, Produktseite und `KUNIBERT/KI-HINWEIS.TXT` auf der Karte ([`Stimme.md`](Stimme.md), Abschnitt „KI-Hinweis: Wortlaut (07.12.2026)“, Restrisiko dort). Vor dem Verkauf müssen diese Texte fertig sein.

**Welches Gerät (Entscheidung von Claude, 22.12.2026, vorläufig):** Die Texte beschreiben **Prototyp 2** (RP2040 ohne Funk, Figur auf der Steintreppe, Akku, Ein/Aus-Schalter, blauer Schild), weil er so nah am Serienmodell sein soll wie möglich. Er ist gezeichnet, aber noch nicht zusammengebaut. Wo Prototyp 1 (AtomS3 auf dem runden Sockel) abweicht, steht im Abschnitt „Was bei Prototyp 1 anders ist“.

**Grundlage:** [`Kunibert-Versprechen.md`](Kunibert-Versprechen.md) (vor allem Satz 1, 3, 4, 6, 7 und 8), [`abenteuer/ki-hinweis.mjs`](../abenteuer/ki-hinweis.mjs) (Text auf der Karte), [`firmware/esp32-s3/README.md`](../firmware/esp32-s3/README.md) (Abschnitte „Was das Grundgerät tut“ und „Die Tasten“; die Bedienung ist auf beiden Geräten dieselbe Datei `kb_bedienung.c`), [`firmware/rp2040/README.md`](../firmware/rp2040/README.md), [`hardware/platine/README.md`](../hardware/platine/README.md), [`hardware/sockel-treppe/README.md`](../hardware/sockel-treppe/README.md).

## Regeln für diese Texte

- Nur sagen, was das Gerät wirklich tut. Was nur geplant ist („eine Folge pro Tag“, von selbst schlafen, Kopfhörer), steht nicht drauf.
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
> Schwert, Schild oder Laterne: Du entscheidest, was Kunibert tut.
>
> Ohne Mikrofon · ohne Internet · ohne App
>
> **Mit KI gemacht:** Alle Stimmen, die Musik und die meisten Geräusche sind mit künstlicher Intelligenz (KI) erzeugt. Die Geschichten schreibt eine KI mit. Mehr auf der Rückseite.

Warum der KI-Satz vorn steht: Wer die Packung im Laden oder auf einem Bild im Netz sieht, soll es vor dem Kauf lesen, nicht erst nach dem Öffnen ([`recherche/ki-hinweis.md`](recherche/ki-hinweis.md), E5; Einschätzung).

### Rückseite

> **So geht Ritter Kunibert**
>
> Ein Drache macht dem Dorf Angst. Ritter Kunibert will ihn vertreiben. Jede Folge erzählt einen Tag seines Abenteuers. Immer wieder fragt der Erzähler: Was soll Kunibert tun?
>
> - **Schwert:** mutig voran.
> - **Schild:** behutsam sein.
> - **Laterne:** genau hinsehen.
>
> Jede Taste erzählt die Geschichte anders weiter. Was Kunibert heute lernt oder findet, kann ihm an einem späteren Tag helfen. Den Drachen zu besiegen ist nicht leicht, und ein Plan darf auch schiefgehen.
>
> Einmal drücken: hören, was Kunibert tun würde. Noch einmal drücken: Er tut es. Drückt niemand, wartet Kunibert ab.
>
> Mehrere Kinder können zusammen hören und sich beraten. Und für Geschwister gibt es drei „Bücher“: In jedem geht ein eigenes Abenteuer weiter.
>
> Eine Folge dauert rund 10 bis 15 Minuten. Danach ist Schluss. Nichts spielt von allein weiter.
>
> **In der Packung:** Ritter Kunibert auf seiner Steintreppe mit Lautsprecher, vier Leuchttasten und eingebautem Akku; Speicherkarte mit Staffel 1 „Der Drache am Berg“, schon eingesetzt [offen: „7 Folgen“ erst schreiben, wenn alle vertont sind]; Anleitung. USB-C-Kabel und Netzteil [offen: liegen bei oder nicht].
>
> **Was das Gerät nicht tut:**
> Es hat kein Mikrofon und hört nicht zu. Es hat keinen Funk: kein WLAN, kein Bluetooth, kein Internet. Es braucht kein Konto und keine App. Es sammelt nichts über Ihr Kind. Es merkt sich nur, wie weit Kunibert ist, was er dabei erlebt hat und welches Buch gerade gilt.
>
> **Hinweis zu künstlicher Intelligenz (KI)**
> Diese Hörabenteuer sind mit KI gemacht. Alle Stimmen, auch die des Erzählers, die Musik und die meisten Geräusche sind mit KI von ElevenLabs erzeugt; einzelne Geräusche berechnet ein eigenes Programm. Die Geschichten schreibt die KI Claude von Anthropic nach einem Plan von picastAI.com mit. Das Gerät selbst enthält keine KI. Es spielt nur ab, was auf der Speicherkarte liegt.
>
> [offen: Hersteller mit Name, Postanschrift und E-Mail · Typ- oder Seriennummer · CE-Zeichen · Symbol durchgestrichene Mülltonne · Angaben zum Akku · Warnhinweise · Verpackungs-Symbole]

## 2. Anleitung

> # Ritter Kunibert – Anleitung
>
> ## Kurz: So geht es los
>
> 1. **Einschalten:** den kleinen Schieber vorn unten links umlegen [offen: welche Seite „an“ ist].
> 2. **Warten,** bis die weiße Erzähltaste langsam heller und dunkler wird. Das dauert ein paar Sekunden.
> 3. **Die Erzähltaste kurz drücken.** Der Tag beginnt. Während erzählt wird, glimmt nur die Erzähltaste, ganz schwach wie eine Kerze. Schwert, Schild und Laterne bleiben dunkel. Das ist richtig so.
> 4. **Wenn der Erzähler fragt,** leuchten Tasten. Einmal drücken: Sie hören, was Kunibert dann tun würde. Dieselbe Taste noch einmal drücken: Er tut es.
> 5. **Nach dem Abendlied** ist der Tag zu Ende. Dann das Gerät mit dem Schieber ausschalten.
>
> ## Bevor Ihr Kind zum ersten Mal hört
>
> - **Stimmen vom Computer:** Bitte sagen Sie Ihrem Kind vor dem ersten Hören, dass die Stimmen ein Computer gemacht hat. Das Gerät sagt es nicht selbst. Ein Vorschlag: „Die Stimmen, die Geräusche und die Musik hat ein Computer gemacht. Die Geschichte hat ein Computer mit ausgedacht.“
> - **Hinweis zu KI:** Alle Stimmen, auch die des Erzählers, die Musik und die meisten Geräusche sind mit künstlicher Intelligenz (KI) von ElevenLabs erzeugt; einzelne Geräusche berechnet ein eigenes Programm. Die Geschichten schreibt die KI Claude von Anthropic nach einem Plan von picastAI.com mit. Das Gerät selbst enthält keine KI.
> - **Kein Freund, kein Ersatz:** Kunibert ist eine Figur in einer Geschichte. Das Gerät ersetzt niemanden, der vorliest oder zuhört.
> - **Kein Mikrofon, kein Internet:** Das Gerät spielt fertige Folgen von einer Speicherkarte. Es braucht kein Konto und keine App.
>
> ## Das Gerät
>
> Stellen Sie das Gerät so hin, dass die Schräge mit den Tasten zu Ihnen zeigt. [offen: Bild mit Beschriftung]
>
> | Von links nach rechts | Farbe | Was die Taste heißt |
> | --- | --- | --- |
> | **Laterne** | gelb | genau hinsehen |
> | **Schild** | blau | behutsam sein |
> | **Schwert** | rot | mutig voran |
> | **Erzähltaste** (mit einem Buch darauf) | weiß | starten, Pause und mehr (siehe „Die Erzähltaste“) |
>
> Unter den Tasten ist ein kleines Loch: das Ladelicht. Vorn unten sitzen links der Schieber zum Ein- und Ausschalten und rechts der Anschluss zum Laden (USB-C).
>
> ## Laden
>
> Verbinden Sie den USB-C-Anschluss mit einem USB-Netzteil (5 V) [offen: Mindeststrom, Kabel und Netzteil dabei oder nicht]. Das Ladelicht leuchtet rot. Es geht aus, wenn der Akku voll ist. [offen: Ladezeit und Spieldauer, am Gerät messen] Beim Laden kann man weiter hören. Laden geht auch, wenn das Gerät ausgeschaltet ist.
>
> Das Gerät warnt nicht, bevor der Akku leer ist. Es geht dann einfach aus. Ein angefangener Tag beginnt danach von vorn.
>
> ## Einen Tag hören
>
> **Starten:** Die Erzähltaste kurz drücken. Der Erzähler nennt den Tag, dann geht es los. Ein Tag ist eine Folge und dauert rund 10 bis 15 Minuten, mit viel Bedenkzeit etwas länger.
>
> **Entscheiden:** Wenn der Erzähler fragt, leuchten die Tasten, die gerade gehen.
> - **Erster Druck:** Die Taste klingt und blinkt, und der Erzähler sagt, was Kunibert mit ihr tun würde.
> - **Zweiter Druck auf dieselbe Taste:** Sie klingt noch einmal, etwas anders, und Kunibert tut es.
> - **Doch lieber anders?** Eine andere leuchtende Taste drücken. Auch sie gilt erst beim zweiten Druck.
>
> Am Anfang jedes Tages hilft der Erzähler. Nach dem ersten Druck sagt er: „Drück noch einmal, dann tut er es.“ Das sagt er so lange, bis an diesem Tag zum ersten Mal mit dem zweiten Druck entschieden wurde.
>
> **Wenn niemand drückt:** Nach etwa 10 Sekunden fragt der Erzähler nach. Drückt dann ein paar Sekunden lang wieder niemand, geht die Geschichte weiter. Blinkt schon eine Taste, tut Kunibert, was sie bedeutet. Sonst wartet er ab. Falsch ist beides nicht.
>
> **Der richtige Moment:** An wenigen Stellen sagt der Erzähler: „Drück eine Taste, wenn es so weit ist.“ Dann zählt schon der erste Druck, und es ist gleich, ob Schwert, Schild oder Laterne. Wann der Moment da ist, hört man; das Licht verrät es nicht. Wer sofort drückt, ist zu früh. Drückt niemand, wartet Kunibert ab.
>
> **Die Erzähltaste:** Was sie tut, hängt davon ab, was gerade los ist.
>
> | Was gerade los ist | Kurz drücken | 1 Sekunde halten; wird sie hell, loslassen |
> | --- | --- | --- |
> | Vor dem Start | Der nächste Tag beginnt. | Das kleine Menü geht auf (siehe unten). |
> | Es wird erzählt | Pause | nichts |
> | Pause | Es geht weiter. | Es geht weiter. |
> | Der Erzähler fragt | Der letzte Abschnitt und die Frage kommen noch einmal. | Der Erzähler sagt, was Kunibert bei sich trägt, und fragt noch einmal. |
> | „Drück, wenn es so weit ist“ | nichts | nichts |
>
> Nach einer Pause beginnt das Stück, das gerade lief, noch einmal. Während einer Frage gibt es keine Pause: erst entscheiden, dann anhalten.
>
> **Leiser und lauter:** Das geht jederzeit, auch mitten in der Geschichte. Die Erzähltaste festhalten und dazu das Schwert drücken: leiser. Oder die Laterne: lauter. Jeder Druck ist eine Stufe. Dann die Erzähltaste loslassen; die Geschichte läuft weiter. Wird gerade nichts erzählt, zeigt ein kurzer Ton die neue Lautstärke: je lauter, desto höher. Nach jedem Einschalten beginnt das Gerät mit mittlerer Lautstärke.
>
> ## Am Ende eines Tages
>
> Nach dem Abendlied hört das Gerät auf. Drückt dann niemand mehr, brennt die Erzähltaste langsam herunter wie eine Kerze und ist nach 2 Minuten aus. Den nächsten Tag startet erst ein neuer Druck auf die Erzähltaste. Das geht auch sofort: Wie viel an einem Abend gehört wird, bestimmen Sie.
>
> **Bitte ausschalten.** Auch wenn alle Lichter aus sind, ist das Gerät noch an und verbraucht Strom. Sonst, zum Beispiel in einer Pause, gehen die Lichter nach 5 Minuten ohne Druck und ohne Ton aus. Sie wollen nur nachsehen? Kurz das Schwert drücken: Es macht das Licht an, mehr nicht. Die Erzähltaste startet dagegen gleich den nächsten Tag. War gerade Pause, geht die Geschichte weiter.
>
> **Wenn Ihr Kind einschläft:** Am besten gleich ausschalten. Dann beginnt dieser Tag beim nächsten Mal von vorn. Bleibt das Gerät an, erzählt es den Tag allein zu Ende, und Kunibert wartet an jeder Frage ab.
>
> **Wann ein Tag zählt:** Hören Sie das Abendlied, ist der Tag gespeichert, und es geht beim nächsten Mal mit dem neuen Tag weiter. Nur wenn den ganzen Tag niemand eine Taste gedrückt hat, zählt er nicht. Ein einziger Druck genügt, auch eine Pause.
>
> **Wenn der Drache an Tag sieben, dem letzten Tag der Geschichte, noch nicht besiegt ist:** Dann ist dieser Tag beim nächsten Mal wieder dran, so oft, bis Kunibert es schafft. Der Tag beginnt wieder am Morgen. Was Kunibert beim letzten Mal gelernt oder bekommen hat, behält er. Und Ihr Kind kann anders entscheiden. Es ist egal, mit welcher Taste Sie ihn starten.
>
> **Wenn alle Tage gehört sind und der Drache besiegt ist:** Der Erzähler sagt auf die Erzähltaste: „In diesem Buch ist kein neuer Tag da.“ Die Erzähltaste leuchtet dann nur noch schwach. Alte Tage kann man weiter hören.
>
> ## Mehr Möglichkeiten vor dem Start
>
> Das alles geht nur vor dem Start oder nach dem Ende eines Tages, nicht mitten in der Geschichte und nicht in der Pause. Schild und Laterne gehen hier auch, wenn sie nicht leuchten.
>
> **Das kleine Menü:** Die Erzähltaste 1 Sekunde halten. Wird sie hell, loslassen. Der Erzähler sagt, was geht: „Schwert: weiter. Schild: ein anderes Buch. Laterne: gestern noch einmal.“ Hier reicht ein Druck.
> - **Schwert:** Der nächste neue Tag beginnt.
> - **Schild:** Das nächste Buch gilt (siehe unten).
> - **Laterne:** Der zuletzt gehörte Tag kommt noch einmal. Am eigentlichen Abenteuer ändert das nichts. Sie leuchtet nur, wenn in diesem Buch schon ein Tag gehört wurde.
>
> Nichts davon? Die Erzähltaste kurz drücken oder 10 Sekunden warten. Nach den ersten beiden Tagen erinnert der Erzähler am Ende an dieses Menü.
>
> **Was ist zuletzt geschehen?** Den Schild 1 Sekunde halten. Der Erzähler sagt in drei Sätzen, was am zuletzt gehörten Tag geschah. Danach beginnt gleich der neue Tag; wollen Sie ihn noch nicht hören, schalten Sie aus. Den Rückblick gibt es nur, wenn schon ein Tag gehört wurde und noch ein neuer da ist.
>
> **Alte Tage noch einmal hören:** Die Laterne drücken. Der Erzähler nennt den zuletzt gehörten Tag, und die Laterne blinkt. Jeder weitere Druck geht einen Tag zurück. Die Erzähltaste spielt den genannten Tag. Dabei darf man auch anders entscheiden: Am eigentlichen Abenteuer ändert das nichts. Doch lieber der neue Tag? Das Schwert drücken und danach die Erzähltaste. Drückt eine Minute lang niemand, gilt von selbst wieder der neue Tag.
>
> **Drei Bücher, zum Beispiel für Geschwister:** Das Gerät kennt ein rotes, ein blaues und ein gelbes Buch. In jedem geht ein eigenes Abenteuer weiter. Am Anfang gilt das rote.
> - **Wechseln:** Die Erzähltaste festhalten und dazu den Schild drücken. Der Erzähler nennt das nächste Buch und seinen nächsten Tag, und die Taste in der Farbe des Buchs leuchtet kurz. Die Reihenfolge ist rot, blau, gelb, wieder rot.
> - **Starten:** Die Erzähltaste loslassen und dann kurz drücken.
> - **Gut zu wissen:** Nach dem Einschalten gilt das Buch vom letzten Mal. Ist auch in einem anderen Buch schon ein Tag gehört, sagt der Erzähler gleich nach dem Einschalten, welches gilt, zum Beispiel: „Das blaue Buch.“ Ist es das falsche, wechseln Sie. Wer nur ein Buch benutzt, hört diesen Satz nach dem Einschalten nicht.
> - **Ein Tipp:** Lassen Sie wenn möglich ein Buch frei. Dort kann Ihr Kind die ganze Geschichte später noch einmal erleben und anders entscheiden.
>
> ## Wenn etwas nicht geht
>
> | Was Sie bemerken | Was hilft |
> | --- | --- |
> | Kein Licht und kein Ton | Kurz das Schwert drücken: Vielleicht waren nur die Lichter aus. Sonst den Schieber prüfen und das Gerät laden. |
> | Die Erzähltaste blinkt schnell | Das Gerät findet keine passende Speicherkarte. Aus- und wieder einschalten. Hilft das nicht: siehe „Für Erwachsene mit Computer“. |
> | Mitten in der Geschichte ist es still, und die Erzähltaste wird langsam heller und dunkler | Das ist die Pause. Die Erzähltaste kurz drücken. |
> | Schwert, Schild oder Laterne tun nichts | Während erzählt wird, gehen sie nicht. Warten Sie, bis der Erzähler fragt und sie leuchten. |
> | Gar keine Taste geht | Alle loslassen und eine einzelne drücken. Liegen drei oder vier Tasten zugleich unten, zählt absichtlich keine. |
> | Mitten in der Geschichte fehlt ein Stück: Es ist ein paar Sekunden still, dann geht es weiter | Eine Stelle der Speicherkarte ist beschädigt; das Gerät überspringt sie. Kommt das öfter vor, hilft eine neue Karte: siehe „Für Erwachsene mit Computer“. |
> | Derselbe Tag beginnt noch einmal | Er war noch nicht bis zum Abendlied gehört, oder niemand hat eine Taste gedrückt. Oder ein alter Tag ist gewählt (die Laterne blinkt): dann das Schwert drücken. Ist es Tag sieben, und der Drache ist noch nicht besiegt, soll das so sein: Kunibert versucht es noch einmal. Kommt sonst ein Tag jeden Abend wieder, obwohl gedrückt wurde und das Abendlied zu hören war, ist die Speicherkarte wohl kaputt: siehe „Für Erwachsene mit Computer“. |
> | Die Geschichte ist an einer anderen Stelle als gedacht | Vielleicht gilt ein anderes Buch. Aus- und wieder einschalten: Werden mehrere Bücher benutzt, nennt der Erzähler, welches gilt. Zum Wechseln die Erzähltaste festhalten und den Schild drücken, bis er das richtige nennt. |
> | „In diesem Buch ist kein neuer Tag da.“ | Alle Tage dieses Buchs sind gehört, und der Drache ist besiegt. Mit der Laterne alte Tage hören oder ein anderes Buch wählen. |
> | Zu leise oder zu laut | Die Erzähltaste halten, dazu die Laterne (lauter) oder das Schwert (leiser). |
>
> ## Für Erwachsene mit Computer: die Speicherkarte
>
> Die Speicherkarte steckt innen im Gerät, hinter der verschraubten Bodenplatte. Im Alltag braucht man sie nicht. [offen: wie Erwachsene an die Karte kommen; bei Prototyp 2 muss dafür auch die Platine heraus]
>
> Alle Folgen liegen offen darauf, im Ordner `KUNIBERT`, als viele kurze, nummerierte Tondateien. Das Gerät braucht keinen Server und spielt auch dann, wenn es picastAI.com nicht mehr gibt. Wer an die Karte geht, sichert am besten diesen Ordner einmal auf einem Computer. Formatieren Sie die Karte nicht, sonst sind die Folgen weg. Ist eine Karte kaputt: den gesicherten Ordner `KUNIBERT` auf eine neue kopieren (microSD mit 4 bis 32 GB, Format FAT32; kleinere Karten liest das Gerät nicht). Der Hinweis zu KI liegt auch auf der Karte: `KI-HINWEIS.TXT`.
>
> Das Gerät schreibt nur zwei Dinge auf die Karte, beide in den Ordner `STAND` im Ordner `KUNIBERT`: wie weit Kunibert in jedem Buch ist und was er dort weiß (`STAND.TXT`, `STAND2.TXT`, `STAND3.TXT`), und welches Buch gerade gilt (`BUCH.TXT`). Keine Uhrzeit, keine Namen, nichts über Ihr Kind.
>
> **Ein Buch ganz von vorn beginnen:** Das geht nur an einem Computer. Öffnen Sie im Ordner `KUNIBERT` den Ordner `STAND` und löschen Sie dort die Datei des Buchs: `STAND.TXT` (rot), `STAND2.TXT` (blau) oder `STAND3.TXT` (gelb). Liegt daneben eine Datei mit demselben Namen und der Endung `.NEU`, löschen Sie auch diese. Danach beginnt dieses Buch wieder mit Tag 1. Die anderen Bücher bleiben, wie sie sind.
>
> ## Sicherheit
>
> [offen: Warnhinweise nach den Vorgaben für Spielzeug und Elektrogeräte, zum Beispiel zu Akku und Laden, Kleinteilen (Speicherkarte, Schrauben), Kabel und Netzteil, Lautstärke, Reinigung und Entsorgung; Altersangabe nur, wenn sie Pflicht ist]
>
> ## Hersteller
>
> [offen: Name, Postanschrift, E-Mail, Typ- oder Seriennummer, Hinweis auf die Konformitätserklärung]

## 3. Produktseite (kurz)

> **Ritter Kunibert** – Hörabenteuer zum Mitentscheiden. Ein Erzähler erzählt Tag für Tag ein Stück eines großen Abenteuers. Mit Schwert, Schild und Laterne entscheidest du, was Ritter Kunibert tut. Ohne Mikrofon, ohne Internet, ohne App. Nach jeder Folge hört das Gerät von selbst auf.
>
> **Mit KI gemacht:** Alle Stimmen, die Musik und die meisten Geräusche sind mit künstlicher Intelligenz (KI) erzeugt (ElevenLabs). Die Geschichten schreibt die KI Claude von Anthropic nach unserem Plan mit. Das Gerät selbst enthält keine KI.

## Was bei Prototyp 1 anders ist

Nur für Tests mit dem heutigen Gerät (AtomS3, runder Sockel). Gehört nicht in die gedruckte Anleitung.

| Prototyp 2 (Text oben) | Prototyp 1 |
| --- | --- |
| Akku, Schieber zum Ausschalten, Ladelicht | kein Akku, kein Schalter: Es läuft, solange das USB-C-Kabel steckt |
| Schild leuchtet blau, „Das blaue Buch.“ | Schild leuchtet grün. Bücher kennt die Firmware, die heute darauf läuft (Karte Format 6), noch nicht; mit einer neueren hieße das zweite Buch auch dort „blau“ |
| Tasten von links: Laterne, Schild, Schwert, Erzähltaste | Anordnung: [`hardware/sockel-rund/README.md`](../hardware/sockel-rund/README.md) |
| kein Funk im Chip | Der Chip kann WLAN und Bluetooth, die Firmware enthält keinen Code dafür. Auf der Packung müsste dann stehen: „Die Software enthält keinen Code für WLAN oder Bluetooth.“ |

## Abgleich mit dem Gerät (22.12.2026)

Jede Aussage oben und wo sie belegt ist. „Prüfstand“ heißt: die echte Firmware von Prototyp 2 auf dem Rechner, in dieser Runde gelaufen (0 Fehler). Am echten Gerät ist nichts davon für Prototyp 2 geprüft.

| Aussage | Beleg |
| --- | --- |
| kein Mikrofon, kein Funk im Chip | `hardware/platine/README.md`, „Was auf die Platine kommt“; CI-Job `build-rp2040` |
| Lage und Farben der Tasten, Schieber links, USB-C rechts, Ladelicht | `hardware/sockel-treppe/README.md` und `anschluesse.png`; Farben: `firmware/rp2040/main/kb_rp_config.h` |
| Laden: rotes Licht, aus bei vollem Akku, Hören beim Laden | `hardware/platine/README.md`, Nachtrag 15.12.2026, „Strom“ (MCP73831, Umschaltung auf USB); „aus bei voll“ nach meinem Wissen über den Lade-Chip |
| keine Warnung bei leerem Akku | dort, „Nicht geprüft“: Der Akkustand wird nicht gemessen |
| hört nach einem Tag auf, nächster Tag sofort möglich | `firmware/esp32-s3/README.md`, „Was das Grundgerät tut“ |
| zweimal drücken; die Erinnerung kommt nach jedem ersten Druck, bis an diesem Tag eine Wahl bestätigt ist | dort, „Bedienhilfen“ und „Die Tasten“; Prüfstand |
| Nachfrage nach 10 s, dann 6 s, dann Abwarten oder die schon gedrückte Taste | `kb_rp_config.h` (`KB_WARTE_S`, `KB_NACHFRAGE_S`), `kb_bedienung.c` (`warte_an_wahl`) |
| Pause, das Stück beginnt von vorn; Schwert macht in der Pause und vor dem Start nur Licht (außer ein alter Tag ist gewählt; das verfällt nach 60 s) | `kb_bedienung.c` (`pausiere`, `bereit`) |
| Lichter aus nach 5 Minuten, Gerät bleibt an, jeder Druck weckt und zählt | `KB_DUNKEL_S`; Prüfstand, Szenario `vergessen` |
| Erzähltaste glimmt beim Erzählen und ist 2 Minuten nach dem Abendlied aus | `kb_bedienung.c` (`kerze`, `kb_licht_brennt_herunter`); Test `test_bedienung.c` (`teste_licht`, `teste_abend`); Prüfstand, Szenarien der Kinder-Arten |
| Tasten klingen beim ersten und beim zweiten Druck; der Ton zur Lautstärke | `kb_bedienung.c` (`spiele_tastenklang`, `kb_bed_pieps`), `abenteuer/tastenklang.mjs`; Tastenklänge: Prüfstand, Szenarien der Kinder-Arten; Ton zur Lautstärke: Szenario `entdecker` und `test_bedienung.c` |
| Tag zählt ab dem letzten Satz mit Abendlied; ohne einen Druck zählt er nicht | `kb_bed_vor_letztem`, `kb_karte_tag_zaehlt`; Prüfstand, Szenarien `abendlied` und `still` |
| „In diesem Buch ist kein neuer Tag da.“ | `kb_bed_kein_neuer_tag` (Karte Format 9); Prüfstand, Szenario `ende`; Satz nicht vertont |
| Der letzte Tag kommt wieder, bis der Drache besiegt ist, egal mit welcher Taste er beginnt (seit 23.12.2026) | `kb_abenteuer.c` (`kb_abt_naechste_folge`, `kb_abt_wissen_vor`), `kb_bedienung.c` (`gehoerter_tag`), Karte Format 11; dass er Gelerntes behält: Karte Format 12, `test_abenteuer.c` (`teste_staffeln`); Prüfstand, Szenarien `ende` und `winter`; Emulator, Szenario `staffelwechsel` |
| Tabelle „Die Erzähltaste“; der richtige Moment | `kb_bedienung.c` (`ereignis_im_tag`, `pausiere`, `bereit`), `kb_abenteuer.c`; Satz: Folgen 6 und 7 |
| ab drei Tasten zugleich zählt nichts | `KB_BED_HAND_TASTEN`; Prüfstand, Szenarien `hand` und `hand-oft` |
| Bücher, Menü, Rückblick, alte Tage | `firmware/esp32-s3/README.md`, „Die Tasten“; Prüfstand, Szenarien `geschwister` und `entdecker` |
| Nach dem Einschalten nennt der Erzähler das Buch, wenn mehrere benutzt werden (seit 23.12.2026) | `kb_bedienung.c` (`kb_bed_bereit_buecher`, `mehrere_buecher`); Test `test_bedienung.c` (`teste_buch_nach_einschalten`); Prüfstand, Szenario `geschwister`. Der Satz ist noch nicht vertont |
| Eine beschädigte Stelle der Karte wird übersprungen; nimmt die Karte nichts mehr an, kommt derselbe Tag wieder (seit 23.12.2026) | `kb_karte.c` (`kb_karte_nur_eine_stelle`), `kb_rp_platz.c`; Emulator, Szenarien `unlesbar` und `schreibfehler` |
| Ordner `KUNIBERT` und `STAND`, Dateien auf der Karte, `.NEU` | `kb_karte.c` (`stand_pfade`, `kb_karte_lies_stand_buch`), Karte Format 10; Emulator (`firmware/rp2040/README.md`): Ordner auf der nachgebildeten Karte nach jedem Szenario gelesen |
| Karte mit 4 bis 32 GB, FAT32 | `firmware/rp2040/README.md`, „Die Speicherkarte“: Karten bis 2 GB kann der Kartentreiber nicht lesen. Größere sind ab Werk anders formatiert (exFAT) und nicht geprüft |
| Keine Uhrzeit auf der Karte | Das Gerät hat keine gestellte Uhr. Emulator, Szenario `tag`: Die Dateien im Ordner `STAND` tragen weder Datum noch Uhrzeit |
| 10 bis 15 Minuten je Tag, mit viel Bedenkzeit länger | Prüfstand: sechs Kinder-Arten, je sieben Tage: 9:28 bis 16:09 Minuten, 40 von 42 Tagen zwischen 10 und 15 Minuten. Sprechzeiten geschätzt |
| Karte hinter der verschraubten Bodenplatte | `hardware/platine/README.md`, „Was auf die Platine kommt“; `hardware/sockel-treppe/README.md`, „Zusammenbauen“ |
| KI-Hinweis | `abenteuer/ki-hinweis.mjs` (`KI_HINWEIS_DATEI`) |

## Offen

- **An die Speicherkarte kommt eine Familie bei Prototyp 2 praktisch nicht.** Sie steckt seitlich in der Platine. Dafür müssen vier Schrauben auf und die Platine heraus. Damit gehen auch „Ordner sichern“ und „ein Buch von vorn beginnen“ nicht mehr so, wie es gedacht war: Der Eltern-Griff ist verworfen (Wort des Betreibers, 07.12.2026), und als Ersatz blieb nur die Karte am Rechner ([`Ideen.md`](Ideen.md)). Bis zur Serie braucht es entweder eine Klappe mit Schraube vor der Karte oder einen Weg am Gerät.
- **Der Schieber hat keine Beschriftung.** Weil „dunkel“ nicht „aus“ heißt, erkennt man am Gerät nicht, ob es aus ist. Ein Zeichen für „an“ und „aus“ am Sockel fehlt (`hardware/sockel-treppe/treppe.py`).
- **Noch nicht vertont** (neues Guthaben ab 06.01.2027): die drei Sätze der Bücher, das kleine Menü, „Drück noch einmal, dann tut er es.“, der Hinweis auf das Menü und „In diesem Buch ist kein neuer Tag da.“ Bis dahin bleibt es an diesen Stellen still.
- **Warnhinweise, CE, Hersteller-Angaben, Akku, Entsorgung:** Was Pflicht ist, steht in [`recherche/vorgaben-serienprodukt.md`](recherche/vorgaben-serienprodukt.md), „Checkliste vor dem ersten Verkauf“, Schritte 7, 8, 10 und 11 (geschrieben für das alte Gerät mit WLAN; die Teile zu Funk entfallen wohl, Einschätzung). Eine Prüfung für dieses Gerät gibt es nicht (Punkt N1129-1150-f, ruht). Keine Rechtsberatung.
- **Altersangabe:** Ob trotz „kein Alterslimit“ ein Warnhinweis wie „Nicht für Kinder unter 3 Jahren“ nötig ist (Kleinteile), ist offen.
- **Restrisiko KI-Hinweis (Einschätzung):** Ohne gesprochenen Hinweis erreicht er das Kind nur über Erwachsene. Die Anleitung bittet sie darum. Ob das nach Art. 50 der KI-Verordnung reicht, ist offen ([`Stimme.md`](Stimme.md), Restrisiko vom 07.12.2026).
- **Am Gerät zu messen:** Dauer eines Tages, Ladezeit, Spieldauer mit Akku, nötiger Strom des Netzteils.
- **Was in der Packung liegt:** Kabel, Netzteil, Zahl der Folgen, das [`Blatt für danach`](Blatt-fuer-danach-Staffel-1.md).
- **Bild mit Beschriftung** für „Das Gerät“: sobald Prototyp 2 gebaut ist. Vorlage: `hardware/sockel-treppe/anschluesse.png`.
- **Von selbst schlafen:** Kommt es in die Firmware, wird „Bitte ausschalten“ neu geschrieben.
- **Barrierefreiheit:** Ob ein gedruckter Hinweis für gehörlose Erwachsene reicht, ist offen ([`recherche/ki-hinweis.md`](recherche/ki-hinweis.md), Punkt N1126-1153-f).

## Nachtrag 22.12.2026: was sich geändert hat

Auftrag: Texte prüfen und verbessern. Den ersten Entwurf hatte der Betreiber angenommen (11.12.2026, 13:25: „ok passt“); die neue Fassung ist vorläufig (Claude). Die Fassung davor bleibt im Verlauf des Repos (Commit `61b6053`) und als Kopie im Claude-Projekt (`claude/archiv/Packung-und-Anleitung-vor-2026-12-22.md`). Danach hat ein Leser, der nur Packung und Anleitung bekam, zwölf Fragen dazu beantwortet, und ein zweiter Prüfer hat jeden Satz gegen den Code gehalten. Beide sind Claude, keine Menschen. Was sie fanden, ist eingearbeitet oder steht unter „Offen“.

- **Anderes Gerät:** Prototyp 2 statt Prototyp 1 (Akku, Schieber, Ladelicht, blauer Schild, Reihenfolge der Tasten, Karte innen).
- **Falsch war:** „Jede Wahl hat Folgen“ (kleine Wahlen seit 14.12. ändern nur eine Szene); „erinnert am Anfang eines Tages“ (kommt nach jedem ersten Druck, bis einmal mit dem zweiten Druck entschieden ist); „Tag zählt erst, wenn er zu Ende gehört ist“ (seit 17.12. ab dem Abendlied); die Packung nannte vorn alle Geräusche KI, hinten nur die meisten.
- **Es fehlte:** Licht aus nach 5 Minuten, obwohl das Gerät an bleibt; der Satz nach dem letzten Tag; ein Tag ohne Druck zählt nicht; Einschlafen; beim Erzählen leuchtet nichts; keine Pause während einer Frage; Hand auf allen Tasten; was tun, wenn der Drache nicht besiegt ist.
- **Neu gebaut:** fünf Schritte zum Loslegen, eine Tabelle für die Erzähltaste, mehr Zeilen in „Wenn etwas nicht geht“, Computer-Dinge ans Ende.
- **Danach, am selben Tag (vorläufig):** Kerzenlicht beim Erzählen, Herunterbrennen nach dem Abendlied, Klänge der Tasten und der Ton zur Lautstärke. Die Fassung, die der Betreiber um 10:56 genehmigt hat, liegt als Kopie im Claude-Projekt (`claude/archiv/Packung-und-Anleitung-vor-kerzenlicht-2026-12-22.md`).
- **KI-Hinweis:** „die Musik und die meisten Geräusche“ steht jetzt überall gleich, auch in `KI-HINWEIS.TXT` (`abenteuer/ki-hinweis.mjs`). Alle Musik ist mit KI erzeugt; berechnet sind nur einzelne Geräusche.
- **Karte Format 10 (selber Tag, später, Test des ganzen Geräts):** Der Stand liegt jetzt im Ordner `STAND`; die Karte braucht 4 bis 32 GB statt nur „höchstens 32 GB“. Geändert ist nur der Abschnitt „Für Erwachsene mit Computer: die Speicherkarte“.

## Nachtrag 23.12.2026: Buch nach dem Einschalten, blaues Buch, kaputte Stellen (Claude, vorläufig)

Anlass: Auftrag des Betreibers, das ganze Gerät zu testen und zu verbessern (22.12.2026, 09:23). Die Fassung davor liegt als Kopie im Claude-Projekt (`claude/archiv/Packung-und-Anleitung-vor-buchansage-2026-12-23.md`).

- **Zwei Punkte aus „Offen“ sind erledigt:** Der Erzähler nennt nach dem Einschalten das Buch, wenn mehrere benutzt werden. Und das zweite Buch heißt jetzt „Das blaue Buch.“ wie die Taste. Prototyp 1 stört das nicht: Seine Firmware kennt noch keine Bücher. Vertont ist der Satz noch nicht, er kostet also kein zweites Mal.
- **Neu in „Wenn etwas nicht geht“:** eine beschädigte Stelle der Speicherkarte (früher endete der Tag dort, jeden Abend an derselben Stelle; jetzt überspringt das Gerät sie), und eine Karte, die nichts mehr annimmt.
- **Nachgerechnet:** Ein Tag dauert im Prüfstand so lange wie vorher (9:28 bis 16:09 Minuten).
- **Der letzte Tag kommt wieder (selber Tag, später, Karte Format 11):** Wer den Drachen am letzten Tag nicht besiegte, konnte es bis dahin nur in einem anderen Buch ganz von vorn versuchen. Jetzt ist der letzte Tag wieder dran, bis Kunibert es schafft. Geändert sind „Am Ende eines Tages“, der Tipp zu den Büchern, der Rückblick („am zuletzt gehörten Tag“) und zwei Zeilen in „Wenn etwas nicht geht“. Ein Leser, der nur das Repo kannte (Claude), hat die Sätze gegen den Code gehalten; danach steht dort „Tag sieben“ statt „letzter Tag“. Die Fassung davor: `claude/archiv/Packung-und-Anleitung-vor-letzter-tag-2026-12-23.md`.

## Nachtrag 24.12.2026: Kunibert behält, was er gelernt hat (Claude, vorläufig)

- **Karte Format 12:** Kommt der letzte Tag wieder, behält Kunibert, was er dort gelernt oder bekommen hat. Geändert sind zwei Sätze in „Am Ende eines Tages“. Die Fassung davor: `claude/archiv/Packung-und-Anleitung-vor-gelernt-2026-12-24.md`.

## Nicht geprüft

- Kein Mensch hat die neue Fassung gelesen oder mit ihr ein Gerät bedient.
- Am echten Gerät: alles, was Prototyp 2 betrifft (Licht, Laden, Akku, Schieber, Dauer). Er ist noch nicht gebaut.
- Ob das Ladelicht bei vollem Akku ausgeht und was kurz vor leerem Akku geschieht (nach meinem Wissen über die Bauteile).
- Ob „Jones“ auf der Aufnahme eines echten Sprechers beruht; der Text sagt darum nur „mit KI erzeugt“, nicht „erfunden“.

## Nächste Schritte

- **Betreiber (im Chat):** nichts nötig; wer mag, liest Abschnitt 2 und sagt, was nicht passt. Sonst gilt der Entwurf.
- **Claude, wenn Prototyp 2 läuft (Januar):** Anleitung Schritt für Schritt am Gerät durchgehen, messen, Bild einsetzen, Klammern füllen.
- **Claude:** bei jeder Änderung an Tasten, Firmware oder `ki-hinweis.mjs` diesen Text mitprüfen.
