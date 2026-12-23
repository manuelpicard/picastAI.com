# Ritter Kunibert – ein kleines Zuhör- und Erzählgerät

> **Geparkt seit 12.12.2026:** Dieses Dokument beschreibt den früheren Live-Modus. Den gibt es nicht mehr. Das Gerät läuft ohne Mikrofon, WLAN und Server. Heute gilt [`Produkt-Richtung-C.md`](Produkt-Richtung-C.md).

**Stand:** erster Produktentwurf, kein gebautes Gerät. **Annahme für den ersten Prototyp:** Kinder ungefähr von 6 bis 10 Jahren. Die Altersgruppe ist noch zu bestätigen.

## Die Idee

Ein kleines Gerät ohne Bildschirm, das ein Kind jederzeit selbst ansprechen kann. Es hört auf Fragen, gibt verständliche Antworten und erzählt auf Wunsch immer neue Geschichten von Ritter Kunibert. Die Geschichte, die der Vater des Initiators früher spontan erzählte, ist der Ausgangspunkt – nicht ein Text, der angeblich wortgetreu rekonstruiert wurde.

Es soll sich **zugewandt, verlässlich und lebendig** anfühlen, aber **niemals behaupten, der Vater des Kindes zu sein oder einen Menschen ersetzen zu können**. Kinder in unterschiedlichen Familien können es benutzen; sein Ton setzt keinen bestimmten Familienhintergrund voraus.

## Was das Kind erlebt

- **Eine große Sprechtaste:** drücken, Frage stellen, loslassen. Keine dauernde Aufnahme und kein heimliches Zuhören. Das Gerät ist jederzeit *bereit*, aber das Mikrofon wird nur während einer bewussten Interaktion aktiviert. Ein eindeutiges Licht oder ein kurzer Ton zeigt das an.
- **Eine Erzähltaste:** „Erzähl mir etwas von Ritter Kunibert.“ Die Antwort ist eine neue, abgeschlossene Geschichte oder die Fortsetzung der gerade erzählten Geschichte.
- **Ein Lautstärkerad und ein echter Mikrofon-Aus-Schalter:** für Kinder und Bezugspersonen verständlich, nicht bloß eine Einstellung im Menü.
- **Kurze Antworten zuerst:** Auf Wissensfragen einfach und altersgerecht antworten; bei Bedarf fragt das Kind nach. Geschichten dürfen länger sein und machen Pausen, in denen das Kind „weiter“ sagen kann.
- **Ohne Kinderkonto und ohne Bildschirm:** Einrichtung, falls nötig, übernehmen Erwachsene auf einem anderen Gerät.

## Kuniberts Welt

Wiederkehrende Anker schaffen Vertrautheit: das Dachzimmer im Gasthaus, die knarrende Treppe, der Kutscher und die holprigen Pflastersteine, der düstere Wald, die nicht ganz durchschaubare Hexe, der Berg und der Drache. Kunibert kann verlieren und verletzt oder traurig zurückkehren; im Gasthaus findet er Ruhe und etwas zu essen. Nicht jede Folge muss alle Stationen enthalten. Manchmal hilft der zweideutige Rat der Hexe, und manchmal löst Kunibert ein Problem auf eine andere Weise. Das erneute Erwachen im Dachzimmer kann als sanftes, rätselhaftes Ende wiederkehren.

Die erzählerische Regel ist **Variation bei Wiedererkennung**: keine endlose Wiedergabe derselben Vorlage und keine Behauptung, die unbekannten Geschichten des Vaters exakt nachzubilden. Gefahr darf spannend und ernst sein, aber nicht grausam ausgespielt werden.

## Wie es auf andere Fragen reagiert

Kunibert ist ein Erzähluniversum, keine Schranke für Fragen. Fragt ein Kind „Warum ist der Himmel blau?“, bekommt es eine sachlich richtige, einfache Antwort – nicht zwanghaft eine Drachenmetapher. Fragt es nach Gefühlen, hört das Gerät aufmerksam zu, fragt gegebenenfalls nach und schlägt kleine, machbare Schritte vor.

Bei „Ich vermisse meinen Papa“ könnte es sagen: „Das kann ganz schön wehtun. Magst du erzählen, was du gerade vermisst? Vielleicht gibt es jemanden, dem du das heute auch sagen kannst.“ **Nicht:** „Ich bin jetzt dein Papa.“

Bei akuter Gefahr, Missbrauch, Selbstverletzung oder einem medizinischen Notfall gibt das Gerät keine beschwichtigende Fantasieantwort und verspricht keine Geheimhaltung. Es ermutigt das Kind, sofort eine vertrauenswürdige erwachsene Person oder örtliche Hilfe einzubeziehen. Solche Antworten müssen vor einer Nutzung durch Kinder fachlich geprüft und getestet werden; generierte Antworten sind nicht automatisch sicher.

## Technische Richtung für einen ersten echten Prototyp

1. **Gehäuse:** handliches, stoßfestes Gerät mit Lautsprecher, Mikrofon, großer Taste, Lautstärke und physischem Mikrofon-Schalter.
2. **Aufnahme:** nur nach Tastendruck, mit hörbarem/ sichtbarem Aufnahmeindikator und einer festen Zeitgrenze. Kein Wake Word beim Start.
3. **Sprachkette:** Sprache-zu-Text → kindgerechtes Antwort- und Erzählmodell → Text-zu-Sprache. Die KI-Stimme soll eine eigene, warme Erzählerstimme sein; **keine nachgeahmte Stimme des Vaters** ohne dessen ausdrückliche Einwilligung und geeignetes Material.
4. **Verarbeitung:** ein lokales Gerät kann Aufnahme und Wiedergabe übernehmen; die KI-Dienste könnten für den ersten Prototyp über eine gesicherte Verbindung laufen. Eine vollständig lokale Variante wäre datensparsamer, müsste aber mit Hardware und Sprachqualität erprobt werden.
5. **Datenschutz als Voreinstellung:** möglichst keine Audiodateien oder Transkripte speichern; nur das notwendige Gesprächskontextfenster während der Sitzung halten. Vor einer realen Kinder-Nutzung müssen Datenfluss, Aufbewahrung, Zugriff und Einwilligung der Sorgeberechtigten ausdrücklich festgelegt und geprüft werden.
6. **Verbindungsfehler:** klar und freundlich sagen, dass gerade keine Antwort möglich ist, statt eine erfundene Antwort zu liefern. Ein paar fest gespeicherte Geschichten könnten ohne Internet funktionieren.

## Was als Nächstes gebaut werden sollte

**Ein Tisch-Prototyp, noch kein fertiges Kinderprodukt:** mit Taste, Mikrofon und Lautsprecher; zunächst in Gegenwart eines Erwachsenen getestet. Er muss drei Dinge können: auf eine freie Frage sinnvoll antworten, eine neue Kunibert-Geschichte erzählen und bei einer beunruhigenden Äußerung ruhig an echte Hilfe verweisen. Danach folgen gemeinsame Tests mit Bezugspersonen, Datenschutz- und Sicherheitsprüfung, erst dann ein tragbares Gehäuse und Kinder-Tests.

> **Stand 18.11.2026:** Bis zur Rechtsprüfung testen nur Erwachsene. Tests mit Kindern, auch zusammen mit Bezugspersonen, erst nach der „Freigabe-Checkliste vor dem ersten Kind“ (Doc „Datenschutz-Folgenabschätzung“ des Betreibers; siehe auch `deploy/CHECKLISTE.md`, „Go / No-Go“).

**Offene Gestaltungsfrage:** Für welches Alter soll der erste Prototyp wirklich sein? Ein Gerät für Vierjährige braucht andere Antwortlängen, Sprache und Schutzmechanismen als eines für Zehnjährige.
