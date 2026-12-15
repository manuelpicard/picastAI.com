# Ritter Kunibert: eigene Figur auf Steinsockel

**Stand:** 12.12.2026, 14:20, Entwurf von Claude, vorläufig. Auf das Wort des Betreibers (12.12.2026, 14:08): „mach eine neue, eigene figur, basierend auf dieser figur und meinen anforderungen“. Vorbild ist die Form des Meshy-Modells [„Valiant Little Knight“](https://www.meshy.ai/de/posts/01a18422-08c0-74c0-9d14-a056dae33001) (CC0). Nichts davon ist übernommen: Die Figur ist aus einfachen Körpern selbst gebaut ([`ritter.py`](ritter.py)).

Anforderungen des Betreibers: keine Feder am Helm, kein Umhang, ein richtiges Schwert, ein Steinsockel mit Laterne. Gedruckt wird auf einem Bambu Lab in einer Farbe ohne AMS (die Mehrfarb-Einheit). Darum ist alles, was man erkennen soll, Form und nicht Farbe.

Ersetzt die Figur in [`../figur/`](../figur/README.md). Der runde Sockel mit Tasten und Technik bleibt: [`../sockel-rund/`](../sockel-rund/README.md).

![Vier Seiten](ansichten.png)

![Auf dem runden Sockel](auf-dem-sockel.png)

## Fassung ohne Helm, mit Haaren

Auf das Wort des Betreibers (12.12.2026, 15:18): „mach mal ein design ohne helm mit haaren“. Gleicher Körper, gleiches Schwert, gleicher Schild; nur der Kopf ist anders: lockige Haare mit Pony, Ohren, kein Helm. Dateien in [`haare/`](haare/): `ritter.stl` ersetzt das gleichnamige Teil oben, `schwert.stl` und `schild.stl` bleiben. Erzeugen: `python3 hardware/ritter/ritter.py --haare`.

![Ohne Helm, vier Seiten](haare/ansichten.png)

## Teile

| Datei | Teil | Wie drucken (Einschätzung) |
|---|---|---|
| [`ritter.stl`](ritter.stl) | Steinsockel (Ø 56 mm, 14 mm hoch) mit Laterne und dem Ritter, ein Stück, 159 mm hoch | stehend, Steinsockel aufs Bett. Stützen: „Baum (automatisch)“ in Bambu Studio, nötig unter Helm, Kinn, Armen und Fäusten |
| [`schwert.stl`](schwert.stl) | Schwert mit Parierstange, Klinge 74 mm, 6 mm dick, Spitze rund | flach, ohne Stützen, 100 % Füllung |
| [`schild.stl`](schild.stl) | runder Schild Ø 53 mm mit Brettern, Rand, Nieten und Buckel; hinten ein Loch für den Zapfen | Rückseite aufs Bett, ohne Stützen |
| `zusammengebaut-nur-ansehen.stl` | alles zusammen | **nicht drucken** |

Einstellungen (Einschätzung): PLA, 0,16 mm Schicht für das Gesicht, 3 Wände, 15 % Füllung. Eine Farbe für alles; Schwert und Schild dürfen eine andere Farbe haben, sie sind eigene Drucke.

## Zusammenbauen

- **Schwert:** von oben mit dem Griff voran durch das Loch der rechten Faust (für das Kind links) stecken, bis die Parierstange auf der Faust liegt. Das runde Griffende schaut unten heraus. Loch 7,6 mm, Griff 7 mm.
- **Schild:** mit dem Loch hinten auf den Zapfen an der linken Faust stecken. Zapfen 6 mm, Loch 6,6 mm. Sitzt er zu locker: ein Streifen Klebeband um den Zapfen, kein Kleber.
- **Auf den runden Sockel:** zwei Schrauben M3 × 12 von innen durch die Deckplatte in den Steinsockel (Löcher 2,5 mm, 30 mm auseinander, wie bisher). Auf die Steintreppe für Prototyp 2 ([`../sockel-treppe/`](../sockel-treppe/README.md)) genauso, von unten durch zwei Schächte im Podest.

## Was `ritter.py` prüft

Jedes Teil ist ein geschlossener Körper aus einem Stück; Schwert und Schild stoßen nirgends an; die Standfläche bleibt im Kreis von 56 mm (Platz für die Fühlringe); die Figur ist 150 bis 180 mm hoch (jetzt 166 mm mit Schwertspitze). Aufruf: `python3 hardware/ritter/ritter.py`, Bilder: `python3 hardware/ritter/ansichten.py` (braucht `manifold3d`, `trimesh`, `matplotlib`, `scipy`).

## Nicht geprüft

- Nichts gedruckt. Ob Gesicht, Visierschlitze und Laterne in 0,16 mm sauber werden und ob sich die Stützen unter dem Helm gut lösen.
- Passungen (Spiel 0,3 mm je Seite) für Griff und Zapfen.
- Ob ein Kind die Figur so festhält, dass Arm oder Schwert abbrechen (Handgelenke 12 mm, Schwert 6 mm). Bis zur Rechtsprüfung testen nur Erwachsene (keine Rechtsberatung).

## Nächste Schritte

- **Betreiber:** Bilder ansehen und sagen, was anders werden soll.
- **Freund (Bambu Studio):** erst `schwert.stl` und `schild.stl` (klein, schnell), dann `ritter.stl`.
- **Claude:** Rückmeldungen einarbeiten.
