# Ritter Kunibert: Figur und runder Sockel zum Drucken

**Stand:** 07.12.2026, 16:20, Entwurf von Claude, vorläufig. Auf das Wort des Betreibers (07.12.2026, 15:58): „entwirf du die figur und bereite eine druckdatei für ihn vor“. Gehört zu [`../sockel-rund/README.md`](../sockel-rund/README.md) (Vorgaben und Maße). Ins Repo gestellt am 11.12.2026 (vorher nur als `Kunibert-Druck.zip` im Chat).

**Nachtrag 12.12.2026:** Abgelöst durch die eigene Figur auf Steinsockel in [`../ritter/`](../ritter/README.md) (Wort des Betreibers, 12.12.2026, 14:08). Diese Fassung bleibt als Rückfall.

![Figur auf dem Sockel](gesamt.png)

![Figur von vorn, schräg und von der Seite](figur.png)

## Was im Paket ist

| Datei | Teil | Wie drucken |
|---|---|---|
| [`koerper.stl`](koerper.stl) | Fußplatte, Beine, Rumpf, Kopf mit Helm (rund 16 cm hoch) | stehend, ohne Stützen; falls dein Drucker es braucht, Stützen nur unter den Schultern |
| `arm-rechts.stl` | Arm mit Faust, Loch für das Schwert | liegend, mit Stützen (Baumstützen gehen gut) |
| `arm-links.stl` | Arm mit Faust und fest angeformter Laterne | liegend, mit Stützen |
| `schwert.stl` | Schwert, 92 mm lang, 6 mm dick, Spitze rund | flach, ohne Stützen |
| `schild.stl` | Schild 38 × 56 mm, mit Rand und Buckel, ohne Wappen | flach, Vorderseite nach oben, ohne Stützen |
| [`../sockel-rund/sockel-oberteil.stl`](../sockel-rund/sockel-oberteil.stl) | Deckplatte mit vier Tastenlöchern, Wand, Gitter, Halter für den Lautsprecher | kopfüber (Deckplatte aufs Bett), ohne Stützen |
| [`../sockel-rund/sockel-deckel.stl`](../sockel-rund/sockel-deckel.stl) | Boden mit Haltern für Rechner und Tasten-Platine, Öse für den Kabelbinder | flach, ohne Stützen |
| `../sockel-rund/fuehlring-schwert.stl`, `-schild`, `-laterne`, `-erzaehltaste` | Fühlringe unter den Tasten | flach, 100 % Füllung |
| `zusammengebaut-nur-ansehen.stl` | Figur zusammengesetzt | **nicht drucken**, nur zum Anschauen |

**Druckbett:** Der Sockel hat 212 mm Durchmesser. Das Bett braucht mindestens rund 215 × 215 mm. Ist es kleiner, Bescheid geben, dann wird der Sockel kleiner (offen).

**Vorschlag für die Einstellungen (Einschätzung):** PLA oder PETG, 0,2 mm Schicht, 3 Wände, 20 % Füllung; Schwert und Fühlringe 100 %. Farbe frei; Grau für Kunibert, Blau für den Schild sieht gut aus.

## Reihenfolge

1. **Probeplatte** aus dem Druckplan: Welches der Tastenlöcher (28, 29, 30, 31 mm) passt am besten, auch für die gelbe Taste? Das Oberteil hat zurzeit **30,6 mm**. Passt ein anderes Maß, erzeugt Claude das Oberteil neu.
2. **Figur:** jederzeit, hängt an keinem Maß der Technik.
3. **Sockel und Fühlringe:** nach Schritt 1.

## Zusammenbauen

- **Arme:** Der Zapfen (8 mm) steckt in der Schulter. Er soll stramm sitzen; ist er zu locker, ein Streifen Klebeband um den Zapfen. Kein Kleber, damit man ihn wieder herausbekommt.
- **Schwert:** von oben durch die rechte Faust (für das Kind links), bis die Parierstange aufliegt.
- **Schild:** mit der Lasche unten in den Schlitz vorn in der Fußplatte stecken.
- **Figur auf den Sockel:** zwei Schrauben M3 × 12 von innen durch die Deckplatte in die Fußplatte (Löcher 2,5 mm, die Schraube schneidet ihr Gewinde selbst).
- **Technik:** Tasten mit Fühlring durch die Deckplatte, Mutter von innen. Lautsprecher von unten zwischen die zwei Rippen schieben, Öffnung zum Gitter. Rechner in die Tasche im Deckel, Tasten-Platine zwischen die zwei Leisten. USB-C-Kabel durch die Kerbe hinten, mit einem Kabelbinder an der Öse fest.
- **Deckel:** vier Schrauben M3 × 10 (Senkkopf) von unten in die Dome im Oberteil.

Was man dazu braucht: 6 Schrauben M3 (2 × 12 mm, 4 × 10 mm Senkkopf), 1 Kabelbinder, nach Wunsch 4 Gummifüße.

## Sicherheit

- Nur für Erwachsene, bis die Rechtsprüfung durch ist (keine Rechtsberatung). Gedruckte Teile können splittern; Schwert und Schild sind groß genug, um nicht verschluckt zu werden, die Zapfen der Arme sind es vielleicht nicht, wenn ein Arm abbricht (Einschätzung).
- Die Speicherkarte erreicht man nur mit Schraubendreher (Deckel unten).

## Erzeugen

Die STL-Dateien hier sind die Quelle. Die Skripte, die sie am 07.12.2026 erzeugt haben (`figur.py` für die Figur, `druckteile.py` für Sockel und Fühlringe), liefen nur in einem Chat ohne Schreibrecht aufs Repo und sind dabei verloren gegangen (offen). Sie prüften damals: jedes Teil ein geschlossener Körper aus einem Stück; Arme, Schwert und Schild stoßen nicht an den Körper und nicht aneinander; das Schwert passt in die Faust; die Fußplatte bleibt im Kreis von 56 mm (Platz für die Fühlringe); im Sockel stößt kein Teil an Oberteil oder Deckel; der Lautsprecher passt in seinen Halter.

Muss das Tastenloch (zurzeit 30,6 mm) oder eine Passung geändert werden, schreibt Claude die Skripte neu, mit diesen STL-Dateien als Vorlage (`manifold3d`, wie [`../sockel/sockel.py`](../sockel/sockel.py)).

## Nicht geprüft

- Nichts davon ist gedruckt. Ob Zapfen, Schwert und Lasche zu stramm oder zu locker sitzen, zeigt erst der Druck (Spiel 0,2 mm je Seite).
- Ob der Körper ohne Stützen sauber druckt (Schultern, Gesichtsfenster).
- Lautsprecher-Halter: Dicke des Lautsprechers geschätzt (8 mm).
- Wie es durch das Gitter klingt.
- Aussehen und Wappen von Kunibert sind im Kanon offen (`docs/Kunibert-Kanon.md`); die Figur legt sie nicht fest.

## Nächste Schritte

- **Betreiber:** das Paket an den Freund schicken.
- **Freund:** Probeplatte und Figur drucken; melden, welches Loch passt und was beim Druck hakt.
- **Claude:** Oberteil mit dem passenden Loch neu erzeugen; Rückmeldungen zum Druck einarbeiten.
