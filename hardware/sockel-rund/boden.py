#!/usr/bin/env python3
"""Abnehmbarer Boden für den runden Sockel: eine Platte, eine Schraube. Dazu Halter für den Rechner (AtomS3 Lite auf
Atomic SPK Base) und für die Tasten-Platine (Adafruit 5296), beide mit Kabelbinder fest.

Auf das Wort des Betreibers (12.12.2026, 15:22): „mit anehmbaren boden … dass man es mit einer platte und einer schraube
verschießen kann und eine halterung für den spk. und das board muss man auch befestigen können“.

So geht der Boden zu: Die zwei Haken vorn rechts in die Taschen der Wand einhängen (Boden dazu leicht schräg halten und
1 bis 2 mm nach hinten links schieben, dann nach vorn), Boden hinten absenken, eine Schraube M3 × 10 (Senkkopf) hinten links
in den Dom. Auf geht es umgekehrt.

Koordinaten wie im Gebrauch: z nach oben, vorn (Gitter, Kind) ist -y, hinten (Kabel) ist +y. Der Boden liegt mit z = 0 auf
dem Tisch; die Wand steht ab z = 3 auf seinem Rand. Das Oberteil wird kopfüber gedruckt (Druckkoordinaten: y gespiegelt,
z = 72 - Höhe über der Wandunterkante).

Aufruf:  python3 hardware/sockel-rund/boden.py
Braucht: pip install manifold3d numpy trimesh scipy
Liest:   sockel-deckel.stl, sockel-oberteil-stein.stl (aus steinwand.py)
Schreibt: sockel-boden.stl, sockel-oberteil-stein-boden.stl
"""
import math
from pathlib import Path

import numpy as np
import trimesh
from manifold3d import CrossSection, Manifold, Mesh

HIER = Path(__file__).resolve().parent
PLATTE = 3.0          # Dicke des Bodens
R_INNEN = 103.0       # Innenradius der Wand
WAND_H = 72.0
HAKEN_WINKEL = (290.0, 340.0)   # vorn rechts, neben dem Gitter (258° bis 282°)
HAKEN_BREITE = 14.0
SCHRAUBE = (-69.0, 69.0)        # Dom hinten links (vorhanden im Oberteil)
SPIEL = 0.3

# Rechner: AtomS3 Lite auf SPK Base, 24 x 48 mm Grundfläche, hochkant 18 + 9,5 mm; vorn links neben dem Lautsprecher
RECHNER = dict(mitte=(-27.0, -64.0), innen=(24.0 + 2 * SPIEL, 48.0 + 2 * SPIEL), wand=1.8, hoehe=10.0)
# Tasten-Platine 5296: 76,3 x 21,5 x 13 mm (Adafruit), unter der Figur
PLATINE = dict(mitte=(0.0, -4.25), innen=(76.3 + 2 * SPIEL, 21.5 + 2 * SPIEL), wand=1.6, hoehe=6.0, auflage=2.0)


def lade(name):
    t = trimesh.load(HIER / name)
    return Manifold(Mesh(vert_properties=np.asarray(t.vertices, np.float32), tri_verts=np.asarray(t.faces, np.uint32)))


def quader(lo, hi):
    lo, hi = np.array(lo, float), np.array(hi, float)
    return Manifold.cube(tuple(hi - lo)).translate(tuple(lo))


def sektor(r0, r1, a_mitte, breite_mm, z0, z1):
    da = math.degrees(breite_mm / 2 / r1)
    pts = [(r * math.cos(math.radians(a)), r * math.sin(math.radians(a)))
           for r, a in [(r0, a_mitte - da), (r1, a_mitte - da), (r1, a_mitte + da), (r0, a_mitte + da)]]
    return Manifold.extrude(CrossSection([pts]), z1 - z0).translate((0, 0, z0))


def kabelbinder_bruecke(x, y, laenge, quer=False):
    """Kleiner Tunnel auf dem Boden, durch den ein Kabelbinder (bis 4,8 mm breit) läuft."""
    b, h, w = 6.0, 2.2, 1.6  # Tunnelbreite, -höhe, Wandstärke
    if quer:
        aussen = quader((x - laenge / 2, y - (b / 2 + w), PLATTE), (x + laenge / 2, y + (b / 2 + w), PLATTE + h + w))
        innen = quader((x - laenge / 2 - 1, y - b / 2, PLATTE - 0.01), (x + laenge / 2 + 1, y + b / 2, PLATTE + h))
    else:
        aussen = quader((x - (b / 2 + w), y - laenge / 2, PLATTE), (x + (b / 2 + w), y + laenge / 2, PLATTE + h + w))
        innen = quader((x - b / 2, y - laenge / 2 - 1, PLATTE - 0.01), (x + b / 2, y + laenge / 2 + 1, PLATTE + h))
    return aussen - innen


def wanne(mitte, innen, wand, hoehe, offen_vorn=True, offen_hinten=True):
    """Niedrige Wanne: hält das Teil seitlich; die Enden sind in der Mitte offen für Stecker und Kabel."""
    cx, cy = mitte
    ix, iy = innen
    aussen = quader((cx - ix / 2 - wand, cy - iy / 2 - wand, PLATTE), (cx + ix / 2 + wand, cy + iy / 2 + wand, PLATTE + hoehe))
    loch = quader((cx - ix / 2, cy - iy / 2, PLATTE - 0.01), (cx + ix / 2, cy + iy / 2, PLATTE + hoehe + 1))
    w = aussen - loch
    luecke = ix * 0.6
    if offen_vorn:
        w -= quader((cx - luecke / 2, cy - iy / 2 - wand - 1, PLATTE + 0.01), (cx + luecke / 2, cy - iy / 2 + 1, PLATTE + hoehe + 1))
    if offen_hinten:
        w -= quader((cx - luecke / 2, cy + iy / 2 - 1, PLATTE + 0.01), (cx + luecke / 2, cy + iy / 2 + wand + 1, PLATTE + hoehe + 1))
    return w


def boden():
    alt = lade("sockel-deckel.stl")
    # Alte Halter weg (Tasche für den Rechner, Leisten für die Platine); Platte und übrige Teile bleiben
    weg = (quader((12.0, -93.0, PLATTE - 0.01), (42.0, -39.0, 30.0))
           + quader((-31.0, -17.5, PLATTE - 0.01), (31.0, 9.0, 30.0)))
    b = alt - weg
    # Drei der vier Schraublöcher schließen, nur hinten links bleibt eins
    for x, y in [(69.0, 69.0), (69.0, -69.0), (-69.0, -69.0)]:
        b += Manifold.cylinder(PLATTE, 3.2, 3.2, 48).translate((x, y, 0))
    # Haken vorn rechts: Steg innen an der Wand, oben eine Nase nach außen (in die Tasche der Wand)
    for a in HAKEN_WINKEL:
        steg = sektor(R_INNEN - 0.5 - 2.4, R_INNEN - 0.5, a, HAKEN_BREITE, PLATTE - 0.01, PLATTE + 11.0)
        nase = Manifold.batch_hull([
            sektor(R_INNEN - 0.6, R_INNEN + 1.3, a, HAKEN_BREITE - 1.0, PLATTE + 6.4, PLATTE + 8.4),
            sektor(R_INNEN - 0.6, R_INNEN - 0.4, a, HAKEN_BREITE - 1.0, PLATTE + 6.4, PLATTE + 10.0),
        ])
        b += steg + nase
    # Rechner: Wanne und zwei Kabelbinder quer darüber
    r = RECHNER
    b += wanne(r["mitte"], r["innen"], r["wand"], r["hoehe"])
    for dy in (-13.0, 13.0):
        b -= quader((r["mitte"][0] - r["innen"][0] / 2 - r["wand"] - 1, r["mitte"][1] + dy - 2.6, PLATTE + 0.01),
                    (r["mitte"][0] + r["innen"][0] / 2 + r["wand"] + 1, r["mitte"][1] + dy + 2.6, PLATTE + r["hoehe"] + 1))  # Schlitz in den Wannenwänden für den Kabelbinder
        b += kabelbinder_bruecke(r["mitte"][0], r["mitte"][1] + dy, r["innen"][0] - 4.0, quer=True)
    # Tasten-Platine: Auflagen an den Ecken (Platz für Lötstellen), Eckwinkel, ein Kabelbinder in der Mitte
    p = PLATINE
    cx, cy = p["mitte"]
    ix, iy = p["innen"]
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = cx + sx * (ix / 2 - 3.0), cy + sy * (iy / 2 - 3.0)
            b += quader((x - 3.0, y - 3.0, PLATTE - 0.01), (x + 3.0, y + 3.0, PLATTE + p["auflage"]))
            ex, ey = cx + sx * ix / 2, cy + sy * iy / 2
            winkel = (quader((min(ex, ex + sx * p["wand"]), min(ey, ey - sy * 8.0), PLATTE - 0.01),
                             (max(ex, ex + sx * p["wand"]), max(ey, ey - sy * 8.0), PLATTE + p["hoehe"]))
                      + quader((min(ex - sx * 8.0, ex + sx * p["wand"]), min(ey, ey + sy * p["wand"]), PLATTE - 0.01),
                               (max(ex - sx * 8.0, ex + sx * p["wand"]), max(ey, ey + sy * p["wand"]), PLATTE + p["hoehe"])))
            b += winkel
    b += kabelbinder_bruecke(cx, cy, iy + 6.0, quer=False)
    return b


def oberteil():
    o = lade("sockel-oberteil-stein.stl")
    # Taschen für die Haken in der Innenseite der Wand, 6 bis 10 mm über der Unterkante (Druckkoordinaten: y gespiegelt)
    for a in HAKEN_WINKEL:
        a_druck = -a
        tasche = sektor(R_INNEN - 1.0, R_INNEN + 1.7, a_druck, HAKEN_BREITE + 1.2, WAND_H - 10.4, WAND_H - 5.6)
        einfuehrung = sektor(R_INNEN - 1.0, R_INNEN + 0.3, a_druck, HAKEN_BREITE + 1.2, WAND_H - 10.4, WAND_H + 1)
        o -= tasche + einfuehrung
    return o


def speichern(m, name):
    mesh = m.to_mesh()
    t = trimesh.Trimesh(np.asarray(mesh.vert_properties)[:, :3], np.asarray(mesh.tri_verts))
    assert t.is_watertight, name
    assert len(m.decompose()) == 1, f"{name}: {len(m.decompose())} Stücke"
    t.export(HIER / name)
    return t


def main():
    b = speichern(boden(), "sockel-boden.stl")
    o = speichern(oberteil(), "sockel-oberteil-stein-boden.stl")
    # Prüfen: Boden in Gebrauchslage gegen das Oberteil in Gebrauchslage, nichts darf sich überschneiden
    og = o.copy()
    og.apply_transform(trimesh.transformations.rotation_matrix(math.pi, [1, 0, 0]))
    og.apply_translation([0, 0, PLATTE + WAND_H - og.bounds[1][2] + WAND_H])
    og.apply_translation([0, 0, PLATTE - og.bounds[0][2]])
    bm = Manifold(Mesh(vert_properties=np.asarray(b.vertices, np.float32), tri_verts=np.asarray(b.faces, np.uint32)))
    om = Manifold(Mesh(vert_properties=np.asarray(og.vertices, np.float32), tri_verts=np.asarray(og.faces, np.uint32)))
    ueber = (bm ^ om).volume()
    print(f"Boden {b.bounds[1][2]:.1f} mm hoch, Oberteil mit Taschen; Überschneidung {ueber:.2f} mm³")
    assert ueber < 1.0, "Boden stößt am Oberteil an"


if __name__ == "__main__":
    main()
