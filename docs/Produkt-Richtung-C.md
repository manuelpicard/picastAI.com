# Ritter Kunibert: Produkt nach Richtung C

**Stand:** 29.11.2026, ergänzt um 12:20; Nachträge 12.12.2026 (kein Live-Modus mehr) und 22.12.2026 (Prototyp 2, Stimmen). **Entscheidung des Betreibers:** 29.11.2026, 11:28: „Richtung C“. Die Einzelheiten unten hat Claude am selben Tag vorläufig festgelegt; sie gelten, bis der Betreiber sie ändert. Keine Rechtsberatung.

Woran jede Entscheidung gemessen wird: [`Kunibert-Versprechen.md`](Kunibert-Versprechen.md).

## Nachtrag 12.12.2026: kein Live-Modus mehr

**Wort des Betreibers (12.12.2026, 17:05):** „Ich will den Weg C gar nicht mehr nehmen mit späterem Anbaumöglichkeit mit KI, sondern einfach so ohne WLAN oder Bluetooth.“

Das heißt (Auslegung Claude, vorläufig):

- **Es gibt nur noch das Grundgerät.** Stufe 2 (Live-Modus mit Claude, Mikrofon, WLAN, Server) ist gestrichen, nicht nur verschoben. Das Gerät bleibt dauerhaft ohne WLAN, ohne Bluetooth, ohne Mikrofon und ohne Server. Alles unten über Stufe 2 ist durchgestrichen oder gilt nur noch als Geschichte.
- **Claude bleibt in der Werkstatt.** Die Folgen schreibt, prüft und überarbeitet weiter Claude am Rechner (Folgen-Werkstatt, Autopilot). Ins Gerät kommt nur fertiger Ton auf der Speicherkarte.
- **Neue Folgen und neue Firmware** kommen nur über die Speicherkarte oder per USB-Kabel durch einen Erwachsenen, nie über Funk.
- **Der Code für Stufe 2 bleibt im Repo und ist geparkt:** Server (`server.ts`, `server-api/`), Pi-Client (`pi-client/`), Server-Einrichtung (`deploy/`), Simulator (`src/`) und die Live-Teile der Firmware. Er wird nicht gelöscht, nicht weiterentwickelt und nicht mehr als Ziel geführt. Seine Tests laufen weiter, damit er nicht unbemerkt verrottet; wird er einmal zur Last, kann er in einem eigenen PR entfernt werden.
- **Prototyp bleibt der M5Stack AtomS3 Lite** (ESP32-S3 mit WLAN und Bluetooth im Chip; seit 14.12.2026 nur noch Prototyp 1, siehe Nachtrag 22.12.2026). Die Firmware des Grundgeräts (`KB_STUFE_1`) enthält keinen Code für WLAN, Bluetooth, Netz, Server oder Aufnahme; die CI prüft das an der fertigen Firmware (Job `build-stufe1` in `.github/workflows/firmware.yml`, Liste der verbotenen Funktionen). Der Funkteil des Chips bleibt damit stumm.
- **Fürs Seriengerät** wurde geprüft, ob ein Chip ganz ohne Funk reicht (billiger, und „kein Funk“ wird auch für Prüfung und Packung einfacher). Ergebnis: ja, der RP2040. Begründung in [`recherche/stueckliste-stufe-1.md`](recherche/stueckliste-stufe-1.md).
- Die Namen „Stufe 1“, `KB_STUFE_1` und `sdkconfig.stufe1` bleiben, damit Code, CI und Dokumente nicht brechen. „Stufe 1“ heißt ab jetzt einfach: das Gerät.

## Nachtrag 22.12.2026: was seitdem entschieden ist

Dieser Abschnitt gilt vor allem, was weiter unten steht.

- **Prototyp 2 ist ein RP2040 ohne Funk** (Wort des Betreibers, 14.12.2026, 19:59): eigene Platine, Lautsprecher in einer Kammer, vier kleine Leuchttasten, Akku. Platine: [`hardware/platine/README.md`](../hardware/platine/README.md), Sockel als Steintreppe: [`hardware/sockel-treppe/README.md`](../hardware/sockel-treppe/README.md), Firmware: [`firmware/rp2040/README.md`](../firmware/rp2040/README.md). Er soll so nah am Seriengerät sein wie möglich (15.12.2026, 12:30). Bestellt am 15.12.2026, noch nicht aufgebaut. Prototyp 1 (AtomS3 Lite) läuft seit 07.12.2026 beim Betreiber.
- **Stimmen:** Es spricht eine KI-Stimme von ElevenLabs. Der Erzähler ist „Jones“ (07.12.2026), jede Figur hat ihre eigene Stimme (06.12.2026). Das löst „menschlicher Sprecher“ und „eine Stimme, die sich verstellt“ ab. Musik und die meisten Geräusche kommen auch von dort. Einzelheiten: [`Stimme.md`](Stimme.md).
- **Freigabe:** Ein Tag ist mit der Hörprobe der Werkstatt freigegeben (07.12.2026, 12:54). Der Betreiber muss ihn nicht vorher hören.
- **Umfang:** vier Staffeln und ein Epilog mit drei Tagen als Staffel 5 (30.11. und 11.12.2026). Plan: [`Kunibert-Bogen.md`](Kunibert-Bogen.md).
- **Dazugekommen:** drei Bücher für Geschwister, ein kleines Menü, alte Tage noch einmal, Rückblick, Tagesansage. Bedienung aus Sicht der Eltern: [`Packung-und-Anleitung.md`](Packung-und-Anleitung.md).

## Wofür

Ein gutes, hilfreiches Spielzeug für Jungen, ohne Altersgrenze. Besonders für Jungen, denen niemand Geschichten erzählt. Es ersetzt keinen Menschen und verspricht das auch nicht.

**Zielgruppe (Wort des Betreibers, 29.11.2026, 12:49):** Ritter Kunibert ist nur für Jungen gedacht. Eine Alternative für Mädchen kommt später; sie ist ein eigenes Produkt und noch nicht geplant. Auslegung (Claude, vorläufig): Gestaltung, Ton und Themen richten sich an Jungen. Die Folgen sprechen niemanden mit seinem Geschlecht an und setzen niemanden herab; die Wirtin und die alte Frau bleiben starke Figuren. Wo in den Dokumenten „Kind“ steht, ist für Kunibert ein Junge gemeint.

**Kein Alterslimit (Wort des Betreibers, 29.11.2026, 13:00):** Kunibert hat keine Altersgrenze, weder nach oben noch nach unten. Auslegung (Claude, vorläufig): In Beschreibung und Werbung steht keine Altersspanne. Die Folgen sind so geschrieben, dass ein Junge von etwa sechs Jahren sie allein hören kann (keine ausgemalte Gewalt, kein Schreck am Ende, wie im Kanon), und so klug, dass Ältere nicht unterfordert sind. Warnhinweise, die das Recht für Spielzeug verlangt (zum Beispiel für Kinder unter drei Jahren), bleiben davon unberührt; ob und welche nötig sind, ist offen (Punkt N1129-1150-f, keine Rechtsberatung).

**Zuerst die Qualität (Wort des Betreibers, 29.11.2026, 12:48 und 13:01):** Das Produkt wird so gut gemacht, wie es geht. Das Wichtigste ist die Qualität der Abenteuer: Die Folgen und ihr Feinschliff gehen vor Technik und Hardware. Gespräche mit Trägern kommen danach, mit einem Prototyp in der Hand. Woran eine Folge gemessen wird: [`Abenteuer-Messlatte.md`](Abenteuer-Messlatte.md). Seit 29.11.2026 arbeitet auch der Wochen-Autopilot in dieser Reihenfolge ([`autopilot/auftrag.md`](autopilot/auftrag.md)).

## Zwei Stufen (überholt seit 12.12.2026: nur noch Stufe 1, siehe Nachtrag oben)

| | Stufe 1: Grundgerät (das Produkt) | ~~Stufe 2: Live-Modus~~ (gestrichen 12.12.2026) |
| --- | --- | --- |
| Was es tut | erzählt fertige Abenteuer-Folgen; das Kind entscheidet mit drei Tasten mit | erzählt neue Geschichten nach Wunsch und geht auf Ideen des Kindes ein |
| Netz | keins im Alltag | WLAN und der eigene Server |
| Mikrofon | keins im Gerät | als Steckmodul |
| Sprachmodell | nur in der Werkstatt: Claude entwirft, Lektorat und Hörprobe geben frei (seit 07.12.2026 ohne Pflicht, dass ein Mensch hört) | Claude, live, hinter Sicherheitsweiche und Ausgabe-Check |
| Wer schaltet es ein | jedes Kind, ohne Hilfe | nur ein Erwachsener, mit Einwilligung |
| Laufende Kosten | keine | Claude und Server |

Stufe 1 muss für sich allein ein vollständiges, gutes Produkt sein. ~~Stufe 2 ist ein Zusatz, kein Ziel, auf das Stufe 1 wartet.~~ Seit 12.12.2026 ist Stufe 1 das ganze Produkt.

## Stufe 1: das Grundgerät

- **Gerät:** Ritterfigur mit Lautsprecher, Erzähltaste (Start und Pause), drei großen Wahltasten (Schwert, Schild, Laterne), Lautstärke, Speicherkarte, Akku. ~~Endgerät bleibt der ESP32-S3.~~ Seit 14.12.2026: RP2040 ohne Funk.
- **Folgen:** Eine Folge ist ein Tag, vom Erwachen im Dachzimmer bis zum Einschlafen. Der Drache bleibt das ferne Ziel. Nach dem Ende ist Schluss; das Gerät spielt nicht von selbst weiter.
- **Mitentscheiden:** An festen Stellen fragt der Erzähler „Was soll Kunibert tun?“. Schwert heißt mutig vorangehen, Schild heißt behutsam sein und schützen, Laterne heißt genau hinsehen. Keine Taste ist verboten, und der Erzähler tadelt nie. Aber jede Wahl hat Folgen. Format und Folgen: [`abenteuer/`](../abenteuer/README.md).
- **Zweimal drücken (Idee des Betreibers, 29.11.2026, 12:44):** Der Erzähler stellt nur die Frage. Der erste Druck auf eine Taste sagt an, was sie hier bedeutet, der zweite Druck auf dieselbe Taste entscheidet. Das macht die Ansage kurz, lädt zum Ausprobieren ein und verhindert Versehen.
- **Eine echte Herausforderung (Wort des Betreibers, 29.11.2026, 12:04):** Den Drachen zu besiegen ist schwer. Das Kind muss zuhören, sich etwas merken und nachdenken; Pläne dürfen scheitern. Plan der ersten Staffel: [`Abenteuer-Staffel-1.md`](Abenteuer-Staffel-1.md).
- **Gedächtnis:** Was Kunibert an einem Tag herausfindet, weiß er an den nächsten Tagen noch. Das Gerät merkt sich nur die Geschichte, nie etwas über das Kind.
- **Abwarten, die vierte Wahl (Idee des Betreibers, 30.11.2026, 16:24):** Drückt niemand, fragt der Erzähler einmal nach. Drückt wieder niemand, wartet Kunibert ab. Das ist ein eigener Weg: Meist kostet er etwas Kleines, an wenigen festen Stellen ist er die kluge Wahl. Wer nie drückt, gewinnt nie. Regeln: [`abenteuer/README.md`](../abenteuer/README.md), Abschnitt „Abwarten“.
- ~~**Gute Nacht:** Niemand muss drücken. Kunibert entscheidet an jeder Wahl selbst, auf dem ruhigsten Weg, und die Folge läuft zu Ende.~~ Als eigene Betriebsart verworfen (Wort des Betreibers, 07.12.2026, 15:40). Es bleibt: Drückt niemand, wartet Kunibert ab (siehe „Abwarten“); ohne Tasten-Platine entscheidet die Firmware wie bisher selbst. Was in den Folgen schon nach „Gute Nacht“ fragt (Bedingung `gute_nacht`), schadet nicht und wird nicht mehr ausgebaut.
- **Mehrere Kinder:** Jedes Kind trägt eine Rolle (Schwert, Schild oder Laterne). Der Erzähler ruft reihum eine Rolle auf. Alle spielen zusammen, niemand gegen den anderen. (Stand 22.12.2026: Das Aufrufen gibt es nur am Rechner. Das Gerät weiß nicht, wie viele zuhören; dort zählen die Kinder selbst mit, mit den Rollenkarten aus [`abenteuer/druck/`](../abenteuer/druck/README.md).)
- **Welt zum Anfassen:** Karte als Poster, Rollenkarten, kleine Aufgaben für den Tag. Das Gerät soll eigenes Spielen anstoßen. Seit 22.12.2026 gibt es Druckvorlagen: [`abenteuer/druck/`](../abenteuer/druck/README.md).
- **Vorgemerkt (29.11.2026, vom Betreiber gutgeheißen, noch nicht gebaut):** menschlicher Sprecher und sparsame Geräusche; eine neue Folge pro Tag, alte Folgen jederzeit; Stellen, an denen zwei Kinder ihre Tasten zugleich drücken; Tasten, die nur bei einer Wahl leuchten, jede mit eigenem Klang. (Der eigene Klang je Taste ist seit 22.12.2026 gebaut, am Rechner und in der Firmware: [`abenteuer/README.md`](../abenteuer/README.md), „Tastenklänge“. Beim Erzählen glimmt seither die Erzähltaste ganz schwach; die Wahltasten leuchten weiter nur bei einer Wahl.)
- **Klänge und Stimmen (Wort des Betreibers, 29.11.2026, 14:24):** verschiedene Töne für möglichst viel Tiefe und eigene Stimmen für die Figuren. **Eine Stimme, die sich verstellt (Wort des Betreibers, 29.11.2026, 14:44):** Ein Erzähler spricht alles, auch die Figuren, mit verstellter Stimme, wie beim Vorlesen. Auslegung (Claude, vorläufig): Der Drache spricht nie, er hat nur Klänge. Klänge sind sparsam, schwellen an und erschrecken nie; jede Figur hat ihren Klang, und jeder Tag hört mit denselben leisen Tönen auf. Die Entscheidung vom 6.11.2026 („nur eine männliche Stimme“) gilt damit weiter. In den Folgen steht bei jeder Rede die Figur und an elf Stellen ein Klang ([`abenteuer/README.md`](../abenteuer/README.md)); echte Geräusche fehlen noch. Für den Ton am Rechner verstellt sich die künstliche Stimme je Figur in Höhe und Tempo (`abenteuer/stimmen.json`).
- **Eigene Ideen (Wort des Betreibers, 29.11.2026, 14:25):** Claude soll selbst gute Ideen haben, vorschlagen und direkt umsetzen: alles, was das Produkt so viel Freude wie möglich macht. Die Liste steht in [`Ideen.md`](Ideen.md).
- **Bewusst nicht:** Punkte, Belohnungen fürs tägliche Einschalten, Sammelfiguren mit Kaufzwang.
- **Haltung:** Der Erzähler erzählt von Kunibert. Das Gerät ist nicht Kunibert, kein Freund und kein Elternteil ([`Kunibert-Kanon.md`](Kunibert-Kanon.md)). Es sagt nie „ich hab dich lieb“ und verspricht keine Geheimnisse.
- **Neue Folgen:** per Speicherkarte oder durch einen Erwachsenen per Update.
- **Wissensfragen:** in Stufe 1 keine.

## ~~Stufe 2: der Live-Modus~~ (gestrichen 12.12.2026)

Dieser Abschnitt gilt nicht mehr und bleibt nur als Geschichte stehen. Der Code dafür ist geparkt (siehe Nachtrag oben).

Was bisher gebaut wurde (Server, Erzähler-Engine, Ton-Strom, Sicherheitsweiche, Einwilligung, Eltern-Seite), ist die Grundlage für Stufe 2. Es bleibt im Repo und ruht.

Stufe 2 beginnt erst, wenn alle vier Punkte erfüllt sind (vorläufig):

1. Stufe 1 läuft mit freigegebenen Folgen auf einem Gerät.
2. Die Sicherheitsweiche ist fachlich geprüft.
3. Die Rechtslage für Spielzeug mit Chatbot ist für den Zielmarkt geklärt.
4. Die „Freigabe-Checkliste vor dem ersten Kind“ ist mit dem Betreiber durchgegangen.

Die festen Regeln gelten für Stufe 2 unverändert: Kinderstimmen nur an den eigenen Sprachserver, nichts davon in Protokollen, bis zur Rechtsprüfung testen nur Erwachsene.

## Bauteile für Stufe 1 (Entwurf vom 29.11.2026, überholt)

**Heute gilt die Stückliste von Prototyp 2:** [`hardware/platine/README.md`](../hardware/platine/README.md). Die Tabelle zeigt nur, womit es angefangen hat.

| Teil | Wofür | Stand |
| --- | --- | --- |
| ESP32-S3-Board | spielt Ton, liest Tasten, merkt sich den Stand | Board offen (Punkt N1129-1150-d) |
| Verstärker (I2S) und Lautsprecher | Ton | offen |
| Kartenleser und Speicherkarte | Folgen als Tondateien | offen |
| Vier große Taster | Erzähltaste und drei Wahltasten | offen |
| Akku mit Ladeschaltung | ohne Kabel spielen | offen; Batterieverordnung prüfen (N1123-1153-c) |
| Gehäuse (Ritterfigur) | Spielzeug | offen |

Der ESP32-S3 (Prototyp 1) hat WLAN und Bluetooth im Chip, der RP2040 (Prototyp 2) nicht. Die Firmware des Grundgeräts enthält keinen Code dafür (seit 12.12.2026 dauerhaft, auch nicht für Updates; Updates nur per Speicherkarte oder USB).

Erste Sichtung mit Preisen (29.11.2026): [`recherche/stueckliste-stufe-1.md`](recherche/stueckliste-stufe-1.md). Für das erste Gerät reicht ein Aufbau zum Zusammenstecken; der Raspberry Pi 5 wird für Stufe 1 nicht gebraucht.

## Was ruht und was bleibt

- **Bleibt und wird gebraucht:** Kanon, Regeln für Folgen, Erzähler-Engine (als Werkstatt für Entwürfe), Recherchen zu Stimme, Hardware und Recht, Firmware-Grundlagen.
- **Geparkt (seit 12.12.2026 ohne Ziel, vorher „ruht bis Stufe 2“):** Server-Betrieb, Ton-Strom, Sicherheitsweiche, Einwilligung, Eltern-Seite, Pi mit Mikrofon. In der Arbeitsliste stehen diese Punkte auf „blockiert (ruht bis Stufe 2 …)“.

## Nicht geprüft

- ~~Ob Verbote für Chatbot-Spielzeug ein Gerät mit zuschaltbarem Live-Modus treffen~~ (entfällt seit 12.12.2026: kein Live-Modus).
- Welche Vorgaben für ein Offline-Spielzeug mit Funkchip gelten, dessen Funk nie benutzt wird (entfällt mit dem RP2040, wenn das Seriengerät ihn bekommt).
- Preise, Lieferbarkeit und ob ein fertiges Board alle Teile mitbringt.
- Ob Kinder die drei Tasten so verstehen wie gedacht. Bis zur Rechtsprüfung testen nur Erwachsene.

## Nächste Schritte

- **Betreiber:** sobald die Platinen da sind (voraussichtlich Anfang Januar 2027), Prototyp 2 aufbauen und nach `firmware/rp2040/README.md` abnehmen.
- **Claude:** Staffel 2 bis 4 und den Epilog bauen ([`autopilot/backlog.md`](autopilot/backlog.md)); neue Folgen vertonen, sobald wieder Guthaben da ist (06.01.2027).
