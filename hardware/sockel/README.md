# Burgsockel: Einbauplan für das Grundgerät

**Stand:** 30.11.2026, Entwurf von Claude, vorläufig. Gehört zu [`docs/Hardware-Figur.md`](../../docs/Hardware-Figur.md). Nicht drucken, bevor die Teile da und nachgemessen sind.

![Einbauplan von oben und von vorn](plan.png)

Die ganze Technik steckt in einem Sockel von 200 x 140 x 80 mm, der wie ein Stück Burgmauer aussehen kann. Die Ritterfigur steht oben hinten links auf einer Fläche von 126 x 46 mm und ist reine Deko: Dein Freund kann sie frei gestalten, ohne an Kabel zu denken.

- Oben vorn die drei Wahltasten (Schwert, Schild, Laterne) mit Fühlringen, 60 mm auseinander, hinten rechts die Erzähltaste.
- Vorn in der Mitte das Lautsprechergitter, gleich daneben innen AtomS3 und SPK Base (das Lautsprecherkabel ist kurz). Hinten unten ein Schlitz für ein gewöhnliches USB-C-Kabel; innen hält es ein Kabelbinder an einer gedruckten Öse (seit 30.11.2026, 16:45: kein Drehknopf, keine Einbaubuchse mehr).
- Unten ein Deckel mit Schrauben, damit Kinder nicht an die Technik und die Speicherkarte kommen.

Erzeugen: `pip install manifold3d numpy matplotlib`, dann `python3 hardware/sockel/sockel.py`. Es entstehen `stl/sockel-huelle.stl` (Hülle mit allen Öffnungen, als Vorlage für die eigene Gestaltung), `stl/teile-platzhalter.stl` (alle Teile an ihrem Platz, zum Hineinladen ins CAD) und `stl/plan.png`. Das Skript prüft: Jedes Teil liegt im Innenraum, keine zwei überschneiden sich, keine Taste und kein Fühlring liegt unter der Figur, die Fühlringe berühren sich nicht.

Die Maße der Teile und was davon offen ist: [`docs/Hardware-Figur.md`](../../docs/Hardware-Figur.md).

## Nicht geprüft

- Nichts davon ist gedruckt. Die Länge des Lautsprecherkabels, die Größe des Lautsprechers und der Kragen der Tasten sind geschätzt. Wie es klingt, zeigt erst der Aufbau.

## Nächste Schritte

- **Claude (im Chat):** Maße anpassen, sobald die Teile gemessen sind.
