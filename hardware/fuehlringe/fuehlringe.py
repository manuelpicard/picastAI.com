#!/usr/bin/env python3
"""Fühlringe für die vier Leuchttasten der Ritterfigur (Vorschlag 2 aus docs/Kunibert-Bogen.md).

Ein Fühlring ist eine flache Platte, die zwischen Figur und Kragen der Taste geklemmt wird. Die Taste geht durch
das Loch in der Mitte, ihr Licht bleibt frei. Außen trägt der Ring eine Form, die man mit dem Finger erkennt,
auch im Dunkeln: ein Schwert, einen Schild, eine Laterne. Die Erzähltaste bekommt einen glatten Ring.

Aufruf:  python3 hardware/fuehlringe/fuehlringe.py [Zielordner]
Braucht: pip install manifold3d numpy (für die Vorschau auch matplotlib).
Schreibt je Taste eine STL-Datei (Millimeter) und, wenn matplotlib da ist, vorschau.png.
"""
import math
import struct
import sys
from pathlib import Path

import numpy as np
from manifold3d import CrossSection, JoinType, Manifold

# Maße in Millimetern. LOCH: Adafruit nennt rund 30 mm Bohrung. KRAGEN: Annahme, am Teil nachmessen (offen).
LOCH = 30.6
KRAGEN = 36.0          # Durchmesser des Kragens der Taste: Innerhalb davon liegt nichts Erhabenes
DICKE = 2.0            # Platte
RELIEF = 1.6           # so hoch steht die Form über der Platte
FASE = 0.6             # obere Kante etwas kleiner: keine scharfe Kante an Kinderfingern
RUND = 1.2             # Ecken im Grundriss gerundet
SEG = 96

def kreis(r, x=0.0, y=0.0):
    return CrossSection.circle(r, SEG).translate((x, y))

def poly(punkte):
    cs = CrossSection([punkte])
    assert cs.area() > 0, "Umriss gegen den Uhrzeigersinn angeben"
    return cs

def gerundet(cs, r=RUND):
    return cs.offset(-r, JoinType.Round, circular_segments=SEG).offset(r, JoinType.Round, circular_segments=SEG)

def platte(grundriss):
    """Grundriss mit Loch, 2 mm dick, oben mit kleiner Stufe statt scharfer Kante."""
    grundriss = gerundet(grundriss) - kreis(LOCH / 2)
    unten = grundriss.extrude(DICKE - FASE)
    oben = (grundriss.offset(-FASE, JoinType.Round, circular_segments=SEG) - kreis(LOCH / 2 + FASE)).extrude(FASE).translate((0, 0, DICKE - FASE))
    return unten + oben

def erhaben(form, hoehe=RELIEF):
    form = gerundet(form, 0.6)
    unten = form.extrude(hoehe - 0.5).translate((0, 0, DICKE))
    oben = form.offset(-0.5, JoinType.Round, circular_segments=SEG).extrude(0.5).translate((0, 0, DICKE + hoehe - 0.5))
    return unten + oben

def kuppel(x, y, r=2.4, hoehe=RELIEF):
    k = Manifold.sphere(r, 48).translate((x, y, DICKE + hoehe - r))
    return k ^ Manifold.cube((2 * r + 2, 2 * r + 2, hoehe + 1)).translate((x - r - 1, y - r - 1, DICKE))

def erzaehler():
    """Glatt und rund, nur ein erhabener Rand: die Taste, die anders ist als die drei Wahltasten."""
    r = 24.0
    return platte(kreis(r)) + erhaben(kreis(r - 0.8) - kreis(r - 3.4))

def schwert():
    """Ein Schwert zeigt nach oben: Klinge mit runder Spitze und Parierstange, außerhalb des Kragens."""
    klinge = poly([(-2.8, 24), (2.8, 24), (2.8, 50), (0, 55), (-2.8, 50)])
    parier = poly([(-13, 21.5), (13, 21.5), (13, 25.5), (-13, 25.5)])
    knauf = kreis(2.2, -13, 23.5) + kreis(2.2, 13, 23.5)
    form = klinge + parier + knauf
    grund = kreis(23) + form.offset(2.6, JoinType.Round, circular_segments=SEG)
    return platte(grund) + erhaben(form)

def schild_umriss(breite=27.0, oben=29.0, seite=-6.0, spitze=-40.0):
    pts = [(-breite, oben), (breite, oben), (breite, seite)]
    # Bogen von der Seite zur Spitze (quadratische Kurve), dann gespiegelt zurück
    for i in range(1, 24):
        t = i / 24
        x = (1 - t) ** 2 * breite + 2 * (1 - t) * t * breite * 0.85 + t ** 2 * 0
        y = (1 - t) ** 2 * seite + 2 * (1 - t) * t * (spitze + 6) + t ** 2 * spitze
        pts.append((x, y))
    pts += [(-x, y) for (x, y) in reversed(pts[3:-1])]
    pts.append((-breite, seite))
    return poly(list(reversed(pts)))  # gegen den Uhrzeigersinn, sonst ist die Fläche leer

def schild():
    """Die ganze Platte hat die Form eines Wappenschilds, mit erhabenem Rand."""
    umriss = schild_umriss()
    rand = umriss.offset(-0.8, JoinType.Round, circular_segments=SEG) - umriss.offset(-3.6, JoinType.Round, circular_segments=SEG)
    return platte(umriss) + erhaben(rand)

def laterne():
    """Rund mit acht Kuppen wie Lichtstrahlen und einem Henkel oben."""
    r = 25.0
    henkel = (kreis(9.5, 0, 25) - kreis(6.0, 0, 25)) ^ poly([(-12, 25), (12, 25), (12, 40), (-12, 40)])
    grund = kreis(r) + henkel.offset(2.6, JoinType.Round, circular_segments=SEG)
    teile = platte(grund) + erhaben(henkel)
    for i in range(8):
        w = math.pi / 8 + i * math.pi / 4
        teile += kuppel(21.5 * math.cos(w), 21.5 * math.sin(w))
    return teile

TEILE = {"erzaehltaste": erzaehler, "schwert": schwert, "schild": schild, "laterne": laterne}

def schreibe_stl(m, datei):
    mesh = m.to_mesh()
    v = np.asarray(mesh.vert_properties)[:, :3]
    t = np.asarray(mesh.tri_verts)
    with open(datei, "wb") as f:
        f.write(b"Ritter Kunibert Fuehlring".ljust(80, b" "))
        f.write(struct.pack("<I", len(t)))
        for a, b, c in t:
            p, q, r = v[a], v[b], v[c]
            n = np.cross(q - p, r - p)
            l = np.linalg.norm(n)
            n = n / l if l else n
            f.write(struct.pack("<12fH", *n, *p, *q, *r, 0))

def pruefe(name, m):
    """Prüft, was ohne Drucker geht: ein geschlossener Körper, ein freies Loch, nichts Erhabenes am Kragen."""
    assert m.status().name == "NoError" and m.volume() > 0, name
    lo, hi = m.bounding_box()[:3], m.bounding_box()[3:]
    assert abs(lo[2]) < 1e-6 and abs(hi[2] - (DICKE + RELIEF)) < 1e-3, (name, lo, hi)
    probe = Manifold.cylinder(DICKE + RELIEF + 2, LOCH / 2 - 0.05, LOCH / 2 - 0.05, SEG).translate((0, 0, -1))
    assert (m ^ probe).volume() < 1e-6, f"{name}: das Loch ist nicht frei"
    kragen = Manifold.cylinder(RELIEF + 1, KRAGEN / 2 + 0.5, KRAGEN / 2 + 0.5, SEG).translate((0, 0, DICKE + 0.01))
    assert (m ^ kragen).volume() < 1e-6, f"{name}: Erhabenes liegt unter dem Kragen der Taste"
    return hi[0] - lo[0], hi[1] - lo[1]

def vorschau(teile, datei):
    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
    except ImportError:
        return False
    fig, achsen = plt.subplots(1, len(teile), figsize=(4 * len(teile), 4.4))
    for ax, (name, m) in zip(achsen, teile.items()):
        mesh = m.to_mesh()
        v = np.asarray(mesh.vert_properties)[:, :3]
        t = np.asarray(mesh.tri_verts)
        n = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
        oben = t[n[:, 2] > 1e-9]
        hoehe = v[oben][:, :, 2].mean(axis=1)
        ax.tripcolor(v[:, 0], v[:, 1], oben, facecolors=hoehe, cmap="copper", vmin=0, vmax=DICKE + RELIEF)
        ax.add_patch(plt.Circle((0, 0), KRAGEN / 2, fill=False, ls="--", color="tab:red"))
        ax.set_title(name)
        ax.set_aspect("equal")
        ax.set_xlim(-32, 32)
        ax.set_ylim(-44, 60)
        ax.axis("off")
    fig.suptitle("Fühlringe von oben: hell = erhaben, rot gestrichelt = Kragen der Taste (Annahme 36 mm)")
    fig.savefig(datei, dpi=110, bbox_inches="tight")
    return True

if __name__ == "__main__":
    ziel = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parent / "stl")
    ziel.mkdir(parents=True, exist_ok=True)
    teile = {name: bau() for name, bau in TEILE.items()}
    for name, m in teile.items():
        b, h = pruefe(name, m)
        schreibe_stl(m, ziel / f"fuehlring-{name}.stl")
        print(f"{name}: {b:.0f} x {h:.0f} mm, {m.volume() / 1000:.1f} cm³")
    if vorschau(teile, ziel / "vorschau.png"):
        print(f"Vorschau: {ziel / 'vorschau.png'}")
