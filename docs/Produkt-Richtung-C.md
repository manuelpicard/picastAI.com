# Ritter Kunibert: Produkt nach Richtung C

**Stand:** 29.11.2026, ergänzt um 12:20. **Entscheidung des Betreibers:** 29.11.2026, 11:28: „Richtung C“. Die Einzelheiten unten hat Claude am selben Tag vorläufig festgelegt; sie gelten, bis der Betreiber sie ändert. Keine Rechtsberatung.

Woran jede Entscheidung gemessen wird: [`Kunibert-Versprechen.md`](Kunibert-Versprechen.md).

## Wofür

Ein gutes, hilfreiches Spielzeug für Jungen, ohne Altersgrenze. Besonders für Jungen, denen niemand Geschichten erzählt. Es ersetzt keinen Menschen und verspricht das auch nicht.

**Zielgruppe (Wort des Betreibers, 29.11.2026, 12:49):** Ritter Kunibert ist nur für Jungen gedacht. Eine Alternative für Mädchen kommt später; sie ist ein eigenes Produkt und noch nicht geplant. Auslegung (Claude, vorläufig): Gestaltung, Ton und Themen richten sich an Jungen. Die Folgen sprechen niemanden mit seinem Geschlecht an und setzen niemanden herab; die Wirtin und die alte Frau bleiben starke Figuren. Wo in den Dokumenten „Kind“ steht, ist für Kunibert ein Junge gemeint.

**Kein Alterslimit (Wort des Betreibers, 29.11.2026, 13:00):** Kunibert hat keine Altersgrenze, weder nach oben noch nach unten. Auslegung (Claude, vorläufig): In Beschreibung und Werbung steht keine Altersspanne. Die Folgen sind so geschrieben, dass ein Junge von etwa sechs Jahren sie allein hören kann (keine ausgemalte Gewalt, kein Schreck am Ende, wie im Kanon), und so klug, dass Ältere nicht unterfordert sind. Warnhinweise, die das Recht für Spielzeug verlangt (zum Beispiel für Kinder unter drei Jahren), bleiben davon unberührt; ob und welche nötig sind, ist offen (Punkt N1129-1150-f, keine Rechtsberatung).

**Zuerst die Qualität (Wort des Betreibers, 29.11.2026, 12:48 und 13:01):** Das Produkt wird so gut gemacht, wie es geht. Das Wichtigste ist die Qualität der Abenteuer: Die Folgen und ihr Feinschliff gehen vor Technik und Hardware. Gespräche mit Trägern kommen danach, mit einem Prototyp in der Hand. Woran eine Folge gemessen wird: [`Abenteuer-Messlatte.md`](Abenteuer-Messlatte.md). Seit 29.11.2026 arbeitet auch der Wochen-Autopilot in dieser Reihenfolge ([`autopilot/auftrag.md`](autopilot/auftrag.md)).

## Zwei Stufen

| | Stufe 1: Grundgerät (jetzt) | Stufe 2: Live-Modus (später, zum Zuschalten) |
| --- | --- | --- |
| Was es tut | erzählt fertige Abenteuer-Folgen; das Kind entscheidet mit drei Tasten mit | erzählt neue Geschichten nach Wunsch und geht auf Ideen des Kindes ein |
| Netz | keins im Alltag | WLAN und der eigene Server |
| Mikrofon | keins im Gerät | als Steckmodul |
| Sprachmodell | nur in der Werkstatt: Claude entwirft, Lektorat und Hörprobe geben frei (seit 07.12.2026 ohne Pflicht, dass ein Mensch hört) | Claude, live, hinter Sicherheitsweiche und Ausgabe-Check |
| Wer schaltet es ein | jedes Kind, ohne Hilfe | nur ein Erwachsener, mit Einwilligung |
| Laufende Kosten | keine | Claude und Server |

Stufe 1 muss für sich allein ein vollständiges, gutes Produkt sein. Stufe 2 ist ein Zusatz, kein Ziel, auf das Stufe 1 wartet.

## Stufe 1: das Grundgerät

- **Gerät:** Ritterfigur mit Lautsprecher, Erzähltaste (Start und Pause), drei großen Wahltasten (Schwert, Schild, Laterne), Lautstärke, Speicherkarte, Akku. Endgerät bleibt der ESP32-S3.
- **Folgen:** Eine Folge ist ein Tag, vom Erwachen im Dachzimmer bis zum Einschlafen. Der Drache bleibt das ferne Ziel. Nach dem Ende ist Schluss; das Gerät spielt nicht von selbst weiter.
- **Mitentscheiden:** An festen Stellen fragt der Erzähler „Was soll Kunibert tun?“. Schwert heißt mutig vorangehen, Schild heißt behutsam sein und schützen, Laterne heißt genau hinsehen. Keine Taste ist verboten, und der Erzähler tadelt nie. Aber jede Wahl hat Folgen. Format und Folgen: [`abenteuer/`](../abenteuer/README.md).
- **Zweimal drücken (Idee des Betreibers, 29.11.2026, 12:44):** Der Erzähler stellt nur die Frage. Der erste Druck auf eine Taste sagt an, was sie hier bedeutet, der zweite Druck auf dieselbe Taste entscheidet. Das macht die Ansage kurz, lädt zum Ausprobieren ein und verhindert Versehen.
- **Eine echte Herausforderung (Wort des Betreibers, 29.11.2026, 12:04):** Den Drachen zu besiegen ist schwer. Das Kind muss zuhören, sich etwas merken und nachdenken; Pläne dürfen scheitern. Plan der ersten Staffel: [`Abenteuer-Staffel-1.md`](Abenteuer-Staffel-1.md).
- **Gedächtnis:** Was Kunibert an einem Tag herausfindet, weiß er an den nächsten Tagen noch. Das Gerät merkt sich nur die Geschichte, nie etwas über das Kind.
- **Abwarten, die vierte Wahl (Idee des Betreibers, 30.11.2026, 16:24):** Drückt niemand, fragt der Erzähler einmal nach. Drückt wieder niemand, wartet Kunibert ab. Das ist ein eigener Weg: Meist kostet er etwas Kleines, an wenigen festen Stellen ist er die kluge Wahl. Wer nie drückt, gewinnt nie. Regeln: [`abenteuer/README.md`](../abenteuer/README.md), Abschnitt „Abwarten“.
- ~~**Gute Nacht:** Niemand muss drücken. Kunibert entscheidet an jeder Wahl selbst, auf dem ruhigsten Weg, und die Folge läuft zu Ende.~~ Als eigene Betriebsart verworfen (Wort des Betreibers, 07.12.2026, 15:40). Es bleibt: Drückt niemand, wartet Kunibert ab (siehe „Abwarten“); ohne Tasten-Platine entscheidet die Firmware wie bisher selbst. Was in den Folgen schon nach „Gute Nacht“ fragt (Bedingung `gute_nacht`), schadet nicht und wird nicht mehr ausgebaut.
- **Mehrere Kinder:** Jedes Kind trägt eine Rolle (Schwert, Schild oder Laterne). Der Erzähler ruft reihum eine Rolle auf. Alle spielen zusammen, niemand gegen den anderen.
- **Welt zum Anfassen:** Karte als Poster, Rollenkarten, kleine Aufgaben für den Tag. Das Gerät soll eigenes Spielen anstoßen.
- **Vorgemerkt (29.11.2026, vom Betreiber gutgeheißen, noch nicht gebaut):** menschlicher Sprecher und sparsame Geräusche; eine neue Folge pro Tag, alte Folgen jederzeit; Stellen, an denen zwei Kinder ihre Tasten zugleich drücken; Tasten, die nur bei einer Wahl leuchten, jede mit eigenem Klang.
- **Klänge und Stimmen (Wort des Betreibers, 29.11.2026, 14:24):** verschiedene Töne für möglichst viel Tiefe und eigene Stimmen für die Figuren. **Eine Stimme, die sich verstellt (Wort des Betreibers, 29.11.2026, 14:44):** Ein Erzähler spricht alles, auch die Figuren, mit verstellter Stimme, wie beim Vorlesen. Auslegung (Claude, vorläufig): Der Drache spricht nie, er hat nur Klänge. Klänge sind sparsam, schwellen an und erschrecken nie; jede Figur hat ihren Klang, und jeder Tag hört mit denselben leisen Tönen auf. Die Entscheidung vom 6.11.2026 („nur eine männliche Stimme“) gilt damit weiter. In den Folgen steht bei jeder Rede die Figur und an elf Stellen ein Klang ([`abenteuer/README.md`](../abenteuer/README.md)); echte Geräusche fehlen noch. Für den Ton am Rechner verstellt sich die künstliche Stimme je Figur in Höhe und Tempo (`abenteuer/stimmen.json`).
- **Eigene Ideen (Wort des Betreibers, 29.11.2026, 14:25):** Claude soll selbst gute Ideen haben, vorschlagen und direkt umsetzen: alles, was das Produkt so viel Freude wie möglich macht. Die Liste steht in [`Ideen.md`](Ideen.md).
- **Bewusst nicht:** Punkte, Belohnungen fürs tägliche Einschalten, Sammelfiguren mit Kaufzwang.
- **Haltung:** Der Erzähler erzählt von Kunibert. Das Gerät ist nicht Kunibert, kein Freund und kein Elternteil ([`Kunibert-Kanon.md`](Kunibert-Kanon.md)). Es sagt nie „ich hab dich lieb“ und verspricht keine Geheimnisse.
- **Neue Folgen:** per Speicherkarte oder durch einen Erwachsenen per Update.
- **Wissensfragen:** in Stufe 1 keine.

## Stufe 2: der Live-Modus

Was bisher gebaut wurde (Server, Erzähler-Engine, Ton-Strom, Sicherheitsweiche, Einwilligung, Eltern-Seite), ist die Grundlage für Stufe 2. Es bleibt im Repo und ruht.

Stufe 2 beginnt erst, wenn alle vier Punkte erfüllt sind (vorläufig):

1. Stufe 1 läuft mit freigegebenen Folgen auf einem Gerät.
2. Die Sicherheitsweiche ist fachlich geprüft.
3. Die Rechtslage für Spielzeug mit Chatbot ist für den Zielmarkt geklärt.
4. Die „Freigabe-Checkliste vor dem ersten Kind“ ist mit dem Betreiber durchgegangen.

Die festen Regeln gelten für Stufe 2 unverändert: Kinderstimmen nur an den eigenen Sprachserver, nichts davon in Protokollen, bis zur Rechtsprüfung testen nur Erwachsene.

## Bauteile für Stufe 1 (Entwurf, Preise und Lieferbarkeit offen)

| Teil | Wofür | Stand |
| --- | --- | --- |
| ESP32-S3-Board | spielt Ton, liest Tasten, merkt sich den Stand | Board offen (Punkt N1129-1150-d) |
| Verstärker (I2S) und Lautsprecher | Ton | offen |
| Kartenleser und Speicherkarte | Folgen als Tondateien | offen |
| Vier große Taster | Erzähltaste und drei Wahltasten | offen |
| Akku mit Ladeschaltung | ohne Kabel spielen | offen; Batterieverordnung prüfen (N1123-1153-c) |
| Gehäuse (Ritterfigur) | Spielzeug | offen |

Der ESP32-S3 hat WLAN im Chip. In Stufe 1 bleibt es aus, außer ein Erwachsener startet ein Update.

Erste Sichtung mit Preisen (29.11.2026): [`recherche/stueckliste-stufe-1.md`](recherche/stueckliste-stufe-1.md). Für das erste Gerät reicht ein Aufbau zum Zusammenstecken; der Raspberry Pi 5 wird für Stufe 1 nicht gebraucht.

## Was ruht und was bleibt

- **Bleibt und wird gebraucht:** Kanon, Regeln für Folgen, Erzähler-Engine (als Werkstatt für Entwürfe), Recherchen zu Stimme, Hardware und Recht, Firmware-Grundlagen.
- **Ruht bis Stufe 2:** Server-Betrieb, Ton-Strom, Sicherheitsweiche, Einwilligung, Eltern-Seite, Pi mit Mikrofon. In der Arbeitsliste stehen diese Punkte auf „blockiert (ruht bis Stufe 2 …)“.

## Nicht geprüft

- Ob Verbote für Chatbot-Spielzeug (New York, Kalifornien) ein Gerät mit zuschaltbarem Live-Modus treffen; Stand in der EU (Punkt N1129-1150-f).
- Welche Vorgaben für ein Offline-Spielzeug mit Funkchip gelten.
- Preise, Lieferbarkeit und ob ein fertiges Board alle Teile mitbringt.
- Ob Kinder die drei Tasten so verstehen wie gedacht. Bis zur Rechtsprüfung testen nur Erwachsene.

## Nächste Schritte

- **Betreiber:** erste Folge lesen oder durchspielen und sagen, was nicht nach Kunibert klingt.
- **Claude:** Punkte N1129-1150-a bis -i der Arbeitsliste ([`autopilot/backlog.md`](autopilot/backlog.md)).
