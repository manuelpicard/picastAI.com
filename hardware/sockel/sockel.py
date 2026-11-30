#!/usr/bin/env python3
"""Einbauplan für das Grundgerät: ein Burgsockel, in dem alle Teile ohne Löten Platz haben. Ritter Kunibert steht oben drauf.

Der Plan ist für den Freund des Betreibers, der die Figur druckt. Er zeigt, wo jedes Teil sitzt und wie viel Platz es braucht.
Die Teile sind Platzhalter-Quader und -Zylinder mit den Maßen der Hersteller (Quellen in docs/Hardware-Figur.md). Was niemand
gemessen hat, ist großzügig geschätzt und steht in OFFEN. Gedruckt wird erst, wenn die Teile da und nachgemessen sind.

Aufruf:  python3 hardware/sockel/sockel.py [Zielordner]
Braucht: pip install manifold3d numpy matplotlib
Schreibt: sockel-huelle.stl (Hülle mit allen Öffnungen, nur als Vorlage), teile-platzhalter.stl (alle Teile an ihrem Platz),
          plan.png (von oben und von vorn, mit Maßen).
"""
import struct
import sys
from pathlib import Path

import numpy as np
from manifold3d import Manifold

# Außenmaße des Sockels (mm) und Wandstärke. Innen bleibt um jedes Teil Luft für Kabel und Stecker.
BREITE, TIEFE, HOEHE, WAND = 200.0, 140.0, 80.0, 3.0
SEG = 64

# Teile: Name, Art ("quader"/"zylinder"), Ort der unteren linken vorderen Ecke bzw. Mitte, Maße, Quelle/Annahme.
TASTE_LOCH = 30.6       # Bohrung der Leuchttasten (Adafruit: rund 30 mm)
TASTE_TIEFE = 38.0      # Einbautiefe unter der Platte (Händlerangabe 38 mm, mit gebogenen Kontakten 32 mm)
TASTE_STECKER = 12.0    # Kabelstecker unter den Kontakten (Annahme)
TASTEN = {              # Mitte der Taste auf der Oberseite (x, y von vorn links)
    "schwert": (40.0, 40.0),
    "schild": (100.0, 40.0),
    "laterne": (160.0, 40.0),
    "erzaehltaste": (168.0, 108.0),
}
FIGUR = (12.0, 90.0, 126.0, 46.0)  # Standfläche der Ritterfigur oben: x, y, Breite, Tiefe

TEILE = [
    # name, art, (x, y, z), (b, t, h) bzw. (durchmesser, höhe), Bemerkung
    ("AtomS3 Lite auf Atomic SPK Base", "quader", (118.0, 16.0, WAND), (24.0, 48.0, 27.5), "24 x 24 x 9,5 auf 24 x 48 x 18 (M5Stack); vorn neben dem Lautsprecher, damit sein kurzes Kabel reicht"),
    ("Tasten-Platine Adafruit 5296", "quader", (60.0, 112.0, WAND), (76.3, 21.5, 13.0), "76,3 x 21,5 x 13 (Adafruit)"),
    ("Drehgeber Adafruit 5880", "quader", (BREITE - WAND - 22.0, 66.0, 30.0), (22.0, 25.4, 25.4), "25,4 x 25,4 Platine, Achse zur rechten Wand (Tiefe geschätzt)"),
    ("Lautsprecher (liegt der SPK Base bei)", "zylinder", (100.0, WAND, 25.0), (40.0, 10.0), "Größe nicht angegeben: Platz für bis zu 40 mm"),
    ("USB-C-Einbaubuchse mit Kabel (Adafruit 4218)", "quader", (18.0, TIEFE - WAND - 30.0, 26.0), (24.0, 30.0, 24.0), "Buchse in der Rückwand, 30 cm Kabel innen zum AtomS3"),
]

OFFEN = [
    "Außendurchmesser und Höhe des Kragens der Leuchttasten (Annahme 33 bis 36 mm).",
    "Größe des Lautsprechers der SPK Base und ob er an die Vorderwand passt.",
    "Länge des Lautsprecherkabels (der AtomS3 sitzt darum vorn, gleich neben dem Lautsprecher).",
    "Länge der Achse des Drehgebers und Wandstärke dort (Knopf ist nicht dabei, druckt der Freund).",
    "Länge der Tastenkabel (Adafruit 1152) bis zur Platine.",
]

def quader(x, y, z, b, t, h):
    return Manifold.cube((b, t, h)).translate((x, y, z))

def zylinder_y(mx, y, mz, d, l):
    """Zylinder entlang der y-Achse (Lautsprecher an der Vorderwand)."""
    return Manifold.cylinder(l, d / 2, d / 2, SEG).rotate((-90, 0, 0)).translate((mx, y, mz))

def zylinder_z(mx, my, z, d, h):
    return Manifold.cylinder(h, d / 2, d / 2, SEG).translate((mx, my, z))

def platzhalter():
    teile = Manifold()
    for _name, art, (x, y, z), m, _ in TEILE:
        teile += quader(x, y, z, *m) if art == "quader" else zylinder_y(x, y, z, m[0], m[1])
    for name, (x, y) in TASTEN.items():
        unter = HOEHE - WAND
        teile += zylinder_z(x, y, unter - TASTE_TIEFE, 26.0, TASTE_TIEFE)            # Körper
        teile += quader(x - 10, y - 8, unter - TASTE_TIEFE - TASTE_STECKER, 20, 16, TASTE_STECKER)  # Stecker
        teile += zylinder_z(x, y, HOEHE, 33.0, 4.0)                                   # Kragen über der Platte
    return teile

def huelle():
    aussen = quader(0, 0, 0, BREITE, TIEFE, HOEHE)
    innen = quader(WAND, WAND, WAND, BREITE - 2 * WAND, TIEFE - 2 * WAND, HOEHE - 2 * WAND)
    h = aussen - innen
    for _name, (x, y) in TASTEN.items():
        h -= zylinder_z(x, y, HOEHE - WAND - 1, TASTE_LOCH, WAND + 2)
    # Lautsprecher: Gitter aus Löchern in der Vorderwand, rund ein Drittel der Membranfläche offen
    for i in range(-4, 5):
        for k in range(-4, 5):
            if i * i + k * k <= 12:
                h -= zylinder_y(100 + 4.5 * i, -1, 25 + 4.5 * k, 3.5, WAND + 2)
    # Rückwand: rundes Loch für die USB-C-Einbaubuchse (Adafruit 4218: Bohrung 21,5 bis 27 mm). Die Speicherkarte
    # erreicht man nur über den verschraubten Deckel unten: Sie ist ein Kleinteil und gehört nicht in Kinderhand.
    h -= Manifold.cylinder(WAND + 2, 12, 12, SEG).rotate((-90, 0, 0)).translate((30, TIEFE - WAND - 1, 38))
    # Rechte Wand: Loch für die Achse des Drehgebers
    h -= Manifold.cylinder(WAND + 2, 4, 4, SEG).rotate((0, 90, 0)).translate((BREITE - WAND - 1, 66 + 12.7, 30 + 12.7))
    return h

def schreibe_stl(m, datei):
    mesh = m.to_mesh()
    v = np.asarray(mesh.vert_properties)[:, :3]
    t = np.asarray(mesh.tri_verts)
    with open(datei, "wb") as f:
        f.write(b"Ritter Kunibert Sockel".ljust(80, b" "))
        f.write(struct.pack("<I", len(t)))
        for a, b, c in t:
            p, q, r = v[a], v[b], v[c]
            n = np.cross(q - p, r - p)
            l = np.linalg.norm(n)
            f.write(struct.pack("<12fH", *(n / l if l else n), *p, *q, *r, 0))

def pruefe(teile, huelle_m):
    """Alles steckt im Innenraum, nichts überschneidet sich, nichts ragt in die Hülle (außer den Kragen oben)."""
    innen = quader(WAND, WAND, WAND, BREITE - 2 * WAND, TIEFE - 2 * WAND, HOEHE - 2 * WAND)
    einzeln = []
    for _name, art, (x, y, z), m, _ in TEILE:
        einzeln.append(quader(x, y, z, *m) if art == "quader" else zylinder_y(x, y, z, m[0], m[1]))
    for name, (x, y) in TASTEN.items():
        unter = HOEHE - WAND
        einzeln.append(zylinder_z(x, y, unter - TASTE_TIEFE, 26.0, TASTE_TIEFE) + quader(x - 10, y - 8, unter - TASTE_TIEFE - TASTE_STECKER, 20, 16, TASTE_STECKER))
    for i, a in enumerate(einzeln):
        assert (a - innen).volume() < 1e-6, f"Teil {i} ragt aus dem Innenraum"
        for b in einzeln[i + 1:]:
            assert (a ^ b).volume() < 1e-6, "zwei Teile überschneiden sich"
    fx, fy, fb, ft = FIGUR
    for name, (x, y) in TASTEN.items():
        abstand_figur = not (fx - 18 < x < fx + fb + 18 and fy - 18 < y < fy + ft + 18)
        assert abstand_figur, f"{name} liegt unter der Figur"
    # Die Fühlringe (hardware/fuehlringe) liegen ganz auf der Oberseite, berühren sich nicht und nicht die Figur.
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "fuehlringe"))
    import fuehlringe
    ringe = {}
    for name, (x, y) in TASTEN.items():
        lo = fuehlringe.TEILE[name]().bounding_box()
        ringe[name] = (x + lo[0], y + lo[1], x + lo[3], y + lo[4])
    for name, (x0, y0, x1, y1) in ringe.items():
        assert x0 >= 0 and y0 >= 0 and x1 <= BREITE and y1 <= TIEFE, f"Fühlring {name} ragt über den Rand"
        assert x1 <= fx or x0 >= fx + fb or y1 <= fy or y0 >= fy + ft, f"Fühlring {name} liegt unter der Figur"
    namen = list(ringe)
    for i, a in enumerate(namen):
        for b in namen[i + 1:]:
            ax0, ay0, ax1, ay1 = ringe[a]
            bx0, by0, bx1, by1 = ringe[b]
            assert ax1 <= bx0 or bx1 <= ax0 or ay1 <= by0 or by1 <= ay0, f"Fühlringe {a} und {b} überlappen"
    return ringe

def plan(datei, ringe=None):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from matplotlib.patches import Circle, Rectangle
    fig, (oben, vorn) = plt.subplots(1, 2, figsize=(13, 5.6), gridspec_kw={"width_ratios": [1, 1]})
    oben.add_patch(Rectangle((0, 0), BREITE, TIEFE, fill=False, lw=2))
    fx, fy, fb, ft = FIGUR
    oben.add_patch(Rectangle((fx, fy), fb, ft, color="tab:brown", alpha=0.25))
    oben.text(fx + fb / 2, fy + ft / 2, "Standfläche\nRitterfigur", ha="center", va="center", fontsize=9)
    farben = {"schwert": "tab:red", "schild": "tab:green", "laterne": "gold", "erzaehltaste": "lightgrey"}
    for name, (x, y) in TASTEN.items():
        oben.add_patch(Circle((x, y), 16.5, color=farben[name], alpha=0.8))
        oben.text(x, y - 24, name, ha="center", fontsize=8)
    for name, (x0, y0, x1, y1) in (ringe or {}).items():
        oben.add_patch(Rectangle((x0, y0), x1 - x0, y1 - y0, fill=False, ls=":", color="grey"))
    for name, art, (x, y, z), m, _ in TEILE:
        if art == "quader":
            oben.add_patch(Rectangle((x, y), m[0], m[1], fill=False, ls="--", color="tab:blue"))
            oben.text(x + m[0] / 2, y + m[1] / 2, name.split(" (")[0].replace(" auf ", "\nauf "), ha="center", va="center", fontsize=6.5, color="tab:blue")
        else:
            oben.add_patch(Rectangle((x - m[0] / 2, y), m[0], m[1], fill=False, ls="--", color="tab:blue"))
    oben.annotate("", (0, -8), (BREITE, -8), arrowprops=dict(arrowstyle="<->"))
    oben.text(BREITE / 2, -15, f"{BREITE:.0f} mm", ha="center")
    oben.annotate("", (-8, 0), (-8, TIEFE), arrowprops=dict(arrowstyle="<->"))
    oben.text(-16, TIEFE / 2, f"{TIEFE:.0f} mm", rotation=90, va="center")
    oben.text(BREITE / 2, TIEFE + 6, "hinten: USB-C-Buchse · Speicherkarte nur über den Deckel unten", ha="center", fontsize=8)
    oben.text(BREITE + 4, 78, "Knopf\nLautstärke", fontsize=8)
    oben.set_title("Von oben (vorn ist unten)")
    oben.set_xlim(-25, BREITE + 30); oben.set_ylim(-22, TIEFE + 14); oben.set_aspect("equal"); oben.axis("off")

    vorn.add_patch(Rectangle((0, 0), BREITE, HOEHE, fill=False, lw=2))
    for name, (x, y) in TASTEN.items():
        if name == "erzaehltaste":
            continue
        vorn.add_patch(Rectangle((x - 13, HOEHE - WAND - TASTE_TIEFE), 26, TASTE_TIEFE, color=farben[name], alpha=0.5))
        vorn.add_patch(Rectangle((x - 10, HOEHE - WAND - TASTE_TIEFE - TASTE_STECKER), 20, TASTE_STECKER, color="grey", alpha=0.5))
        vorn.add_patch(Rectangle((x - 16.5, HOEHE), 33, 4, color=farben[name]))
    vorn.add_patch(Circle((100, 25), 20, fill=False, ls="--", color="tab:blue"))
    vorn.text(100, 25, "Lautsprecher\nhinter Gitter", ha="center", va="center", fontsize=7, color="tab:blue")
    vorn.annotate("", (BREITE + 8, 0), (BREITE + 8, HOEHE), arrowprops=dict(arrowstyle="<->"))
    vorn.text(BREITE + 12, HOEHE / 2, f"{HOEHE:.0f} mm", va="center")
    vorn.text(40, HOEHE - WAND - TASTE_TIEFE / 2, f"{TASTE_TIEFE:.0f} mm\nTiefe", ha="center", fontsize=7)
    vorn.set_title("Von vorn (Schnitt durch die Wahltasten)")
    vorn.set_xlim(-10, BREITE + 40); vorn.set_ylim(-10, HOEHE + 40); vorn.set_aspect("equal"); vorn.axis("off")
    fig.suptitle("Burgsockel für Ritter Kunibert: Einbauplan, Maße in mm (Entwurf, vor dem Druck an echten Teilen nachmessen)\nblau gestrichelt: Teile innen · grau gepunktet: Fühlringe")
    fig.savefig(datei, dpi=110, bbox_inches="tight")

if __name__ == "__main__":
    ziel = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parent / "stl")
    ziel.mkdir(parents=True, exist_ok=True)
    t, h = platzhalter(), huelle()
    ringe = pruefe(t, h)
    schreibe_stl(h, ziel / "sockel-huelle.stl")
    schreibe_stl(t, ziel / "teile-platzhalter.stl")
    plan(ziel / "plan.png", ringe)
    print(f"Sockel {BREITE:.0f} x {TIEFE:.0f} x {HOEHE:.0f} mm · Teile geprüft · {ziel}")
