#!/usr/bin/env python3
"""Steinige, erdige Außenwand für das Sockel-Oberteil: Mauersteine als Relief, unten Felsbrocken wie Erde.

Auf das Wort des Betreibers (12.12.2026, 15:19 und 15:20): „die basis soll so steinig/ erdig sein … so halt dass man die
tasten reinbekommt“. Die Deckplatte mit den Tastenlöchern bleibt unverändert und glatt (sie liegt beim Druck auf dem Bett),
ebenso Gitter und Kabelkerbe: Dort sitzt kein Stein.

Aufruf:  python3 hardware/sockel-rund/steinwand.py
Braucht: pip install manifold3d numpy trimesh scipy
Liest:   sockel-oberteil.stl (Druckrichtung: Deckplatte bei z = 0, Wand nach oben)
Schreibt: sockel-oberteil-stein.stl
"""
import math
from pathlib import Path

import numpy as np
import trimesh
from manifold3d import CrossSection, Manifold, Mesh

HIER = Path(__file__).resolve().parent
R_WAND = 106.0      # Außenradius der Wand
HOEHE = 72.0        # Wandhöhe in Druckrichtung (z = 0: Deckplatte, oben im Gebrauch)
FUGE = 1.3          # Fuge zwischen den Steinen (mm)
# Bereiche ohne Steine: (Winkel von, bis in Grad, z von, bis) in Druckkoordinaten, aus einem Strahltest am Oberteil
FREI = [
    (78.0, 102.0, 44.0, 66.0),    # Gitter des Lautsprechers (vorn im Gebrauch)
    (259.0, 281.0, 57.0, 72.0),   # Kerbe für das USB-C-Kabel (hinten im Gebrauch)
]


def manifold_aus(t):
    return Manifold(Mesh(vert_properties=np.asarray(t.vertices, np.float32), tri_verts=np.asarray(t.faces, np.uint32)))


def sektor(r, a0, a1, n=8):
    pts = [(0.0, 0.0)] + [(r * math.cos(math.radians(a)), r * math.sin(math.radians(a))) for a in np.linspace(a0, a1, n)]
    return CrossSection([pts])


def stein(a0, a1, z0, z1, tiefe, fase):
    """Stein als Relief: innen volle Fläche am Radius R_WAND - 1, außen um die Fase kleiner (schräge Kanten, druckbar)."""
    innen = (Manifold.extrude(sektor(R_WAND - 1.0 + 0.01, a0, a1), z1 - z0).translate((0, 0, z0))
             - Manifold.cylinder(HOEHE + 2, R_WAND - 1.0, R_WAND - 1.0, 256).translate((0, 0, -1)))
    da = math.degrees(fase / R_WAND)
    aussen_r = R_WAND + tiefe
    aussen = (Manifold.extrude(sektor(aussen_r, a0 + da, a1 - da), max(z1 - z0 - 2 * fase, 0.4)).translate((0, 0, z0 + fase))
              - Manifold.cylinder(HOEHE + 2, aussen_r - 0.4, aussen_r - 0.4, 256).translate((0, 0, -1)))
    return Manifold.batch_hull([innen, aussen])


def frei(a0, a1, z0, z1):
    for f0, f1, g0, g1 in FREI:
        if a1 > f0 and a0 < f1 and z1 > g0 and z0 < g1:
            return False
    return True


TASTEN = [(-68.8, 36.6), (0.0, 67.5), (63.1, -44.1), (67.1, 35.7)]  # Mitte der Tastenlöcher, Druckkoordinaten


def pflaster(rng):
    """Fugen von Pflastersteinen in der Deckplatte, 0,8 mm tief. Frei bleiben: Standfläche der Figur und die Flächen
    unter den Fühlringen (die müssen flach aufliegen) und der Rand."""
    from scipy.spatial import Voronoi
    pts = []
    while len(pts) < 70:
        x, y = rng.uniform(-110, 110, 2)
        if math.hypot(x, y) < 115:
            pts.append((x, y))
    vor = Voronoi(np.array(pts))
    fugen = []
    for (i, j) in vor.ridge_vertices:
        if i < 0 or j < 0:
            continue
        a, b = vor.vertices[i], vor.vertices[j]
        l = float(np.linalg.norm(b - a))
        if l < 0.5:
            continue
        w = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
        fugen.append(Manifold.cube((l + 1.2, 1.2, 0.8)).translate((-0.6, -0.6, -0.01)).rotate((0, 0, w)).translate((a[0], a[1], 0)))
    netz = Manifold.batch_boolean(fugen, 0)
    netz = netz ^ Manifold.cylinder(2, R_WAND - 5.0, R_WAND - 5.0, 256).translate((0, 0, -0.5))
    frei_ = [Manifold.cylinder(3, 31.0, 31.0, 96).translate((0, 0, -1))]
    frei_ += [Manifold.cylinder(3, 29.0, 29.0, 96).translate((x, y, -1)) for x, y in TASTEN]
    return netz - Manifold.batch_boolean(frei_, 0)


def main():
    rng = np.random.default_rng(12)
    ober = manifold_aus(trimesh.load(HIER / "sockel-oberteil.stl"))
    steine = []
    # Lagen in Druckrichtung; die letzte Lage (im Gebrauch unten) sind grobe Felsbrocken: „erdig“
    lagen = [(1.0, 13.0), (13.0, 25.0), (25.0, 37.5), (37.5, 50.0), (50.0, 61.0), (61.0, HOEHE)]
    for li, (z0, z1) in enumerate(lagen):
        unten = li == len(lagen) - 1
        a = rng.uniform(0, 12) + li * 7.0
        ende = a + 360.0
        while a < ende - 1:
            breite_mm = rng.uniform(16, 24) if unten else rng.uniform(22, 36)
            b = min(a + math.degrees(breite_mm / R_WAND), ende)
            fa = math.degrees(FUGE / 2 / R_WAND)
            za = z0 + FUGE / 2 + (rng.uniform(-1.2, 1.2) if unten and li > 0 else 0)
            zb = (min(z1 + rng.uniform(-0.5, 0.0), HOEHE) if unten else z1 - FUGE / 2)
            tiefe = rng.uniform(2.2, 3.2) if unten else rng.uniform(1.2, 2.2)
            fase = tiefe * (1.0 if unten else 0.85)
            aa, bb = (a + fa) % 360, (b - fa) % 360
            if bb < aa:
                bb += 360
            if frei(aa % 360, (aa % 360) + (bb - aa), za, zb) and frei((aa % 360) - 360, (aa % 360) - 360 + (bb - aa), za, zb):
                steine.append(stein(aa, bb, za, zb, tiefe, fase))
            a = b
    relief = Manifold.batch_boolean(steine, 0)
    neu = ober + relief - pflaster(rng)
    teile = neu.decompose()
    assert len(teile) == 1, f"{len(teile)} Stücke"
    m = neu.to_mesh()
    t = trimesh.Trimesh(np.asarray(m.vert_properties)[:, :3], np.asarray(m.tri_verts))
    assert t.is_watertight
    # Deckplatte unverändert: unterhalb z = 0,5 dieselbe Fläche wie vorher
    t.export(HIER / "sockel-oberteil-stein.stl")
    print(f"{len(steine)} Steine, Durchmesser {t.bounds[1][0] - t.bounds[0][0]:.1f} mm, Volumen {t.volume / 1000:.0f} cm³")


if __name__ == "__main__":
    main()
