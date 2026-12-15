#!/usr/bin/env python3
"""Sockel für Prototyp 2: die Platine aus hardware/platine (RP2040, 100 x 64 mm) unter dem Deckel, die Ritterfigur oben drauf.

Entwurf von Claude (15.12.2026, vorläufig). Erzeugt alle Druckteile aus Maßen, nichts aus Vorlagen. Die Maße der Platine
(Löcher, Taster, USB-C, Schalter, Stecker) kommen aus hardware/platine/kicad/kunibert-p2.kicad_pcb und
hardware/platine/fertigung/kunibert-p2-cpl.csv; was dort nicht steht, ist in OFFEN geschätzt.

Koordinaten (fertiges Gerät): x nach rechts (vom Kind aus gesehen), y nach hinten, z nach oben, Millimeter.
Die Tastenreihe liegt auf y = 0, ihre Mitte auf x = 0.

Aufruf:  python3 hardware/sockel-p2/sockel.py [Zielordner] [--lautsprecher 28] [--lautsprecher-tiefe 5]
Braucht: pip install manifold3d trimesh shapely numpy
Schreibt: oberteil.stl, boden.stl, kammer.stl, schieber.stl, kappe-buch.stl, kappe-schwert.stl, kappe-schild.stl,
          kappe-laterne.stl (je in Drucklage) und zusammengebaut-nur-ansehen.stl. Bilder: vorschau.py.
Prüft dabei: jedes Teil ein geschlossener Körper aus einem Stück; kein Teil stößt an ein anderes oder an Bauteile der
Platine; Platine, Akku, Lautsprecher und Figur haben Platz; Kappen lösen den Taster aus, bevor sie aufsetzen.
"""
import argparse
import math
import sys
from pathlib import Path

import numpy as np
import trimesh
from manifold3d import CrossSection, Manifold, OpType
from shapely import affinity
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

HIER = Path(__file__).resolve().parent
SEG = 64

# ---------------------------------------------------------------- Platine (aus build.py / CPL, Platinen-Koordinaten bx, by)
# Platine 100 x 64 mm; bx nach rechts, by nach unten (KiCad). Im Sockel: x = bx - 48, y = 55 - by (Tasten vorn auf y = 0).
PL_B, PL_T, PL_D = 100.0, 64.0, 1.6
TASTEN_BX = (12.0, 36.0, 60.0, 84.0)          # SW2..SW5, by = 55
TASTEN = ("buch", "schwert", "schild", "laterne")  # Erzähltaste, Schwert, Schild, Laterne (build.py, BTN)
LOECHER_BX = [(3.5, 15.0), (96.0, 14.0), (4.0, 44.0)]   # H1, H2, H3; H4 (60, 16) bleibt frei: dort sitzt eine Schraube der Figur


def p2s(bx, by):
    return bx - 48.0, 55.0 - by


TASTER_H = 1.5         # Höhe der Taster TS-1187A über der Platine (OFFEN: am Teil messen)

# Bauteile als Kästen: (Name, bx0, bx1, by0, by1, Höhe über der Platine). Umrisse aus dem Hof (Courtyard) im kicad_pcb.
# Höhen aus Datenblättern nach meinem Wissen (OFFEN), lieber etwas mehr.
BAUTEILE = [
    ("USB-C J1", 9.7, 20.3, -1.2, 8.3, 3.4),
    ("Akku-Stecker J2 mit Stecker", 72.4, 81.6, -9.0, 10.4, 6.2),
    ("microSD J3", 83.4, 96.5, 21.2, 34.8, 2.0),
    ("Lautsprecher-Stecker J4 mit Stecker", 87.3, 103.0, 37.8, 44.6, 3.6),
    ("Schalter SW1", 85.6, 94.4, -0.8, 5.0, 1.6),
    ("Taste BOOTSEL SW6", 14.2, 21.8, 19.2, 24.8, 1.6),
    ("Quarz Y1", 31.0, 44.6, 34.5, 39.7, 4.5),
    ("Flash U2", 28.4, 37.7, 8.4, 14.1, 2.0),
    ("RP2040 U3", 35.9, 44.1, 19.9, 28.1, 1.0),
    ("Diode D1", 23.7, 28.3, 1.8, 4.2, 2.4),
    ("Kleinteile oben", 5.0, 95.0, 4.0, 40.0, 1.6),
] + [(f"Taster SW{2 + i}", bx - 3.8, bx + 3.8, 52.2, 57.8, TASTER_H) for i, bx in enumerate(TASTEN_BX)] \
  + [(f"LED, Transistor, Widerstand {i}", bx - 6.0, bx + 3.6, 46.3, 49.7, 1.2) for i, bx in enumerate(TASTEN_BX)]

# ---------------------------------------------------------------- Höhen (z)
BODEN = 2.5            # Bodenplatte
SPK_D = 28.0           # Lautsprecher: Durchmesser des Korbs (27-mm-Typ, OFFEN: am Teil messen); Reserve 40 mm mit --lautsprecher 40
SPK_T = 5.0            # Tiefe des Lautsprechers (OFFEN)
DECKE = 3.0            # Deckplatte
LUFT_OBEN = 7.0        # Platinen-Oberseite bis Unterseite Deckplatte (höchstes Bauteil J2 mit Stecker rund 6 mm)
WAND = 2.4
SPIEL = 0.3            # je Seite bei Steckteilen

# Tasten: Taster TS-1187A (5,1 x 5,1 mm). Hub 0,25 mm (OFFEN: Datenblatt, am Teil prüfen)
TASTER_HUB = 0.25
KAPPE_D = 21.0         # Kappe 20 bis 25 mm (Vorgabe); 21 mm lässt bei 24 mm Abstand 3 mm Steg in der Führung
KAPPE_UEBER = 3.5      # so weit steht die Kappe über dem Deckel
FUEHRUNG = 3.0         # Führung unter der Deckplatte (Bohrung insgesamt DECKE + FUEHRUNG lang)
ANSCHLAG = 0.6         # Füße der Kappe bis zur Platine: Hub, bis die Kappe aufsetzt (größer als TASTER_HUB)
SYMBOL_TIEFE = 1.0
KAPPE_DECKE = 2.0

# Figur (hardware/ritter): Steinsockel Ø 56 mm, zwei Löcher 2,5 mm, 30 mm auseinander in x
FIGUR_R = 28.0
FIGUR_SCHRAUBE = 15.0


def masse(spk_d):
    """Alle Höhen hängen am Lautsprecher: er steht senkrecht in der Vorderwand unter der Platine."""
    z = {}
    z["boden"] = BODEN
    z["pl_u"] = BODEN + spk_d + 8.0                 # Platinen-Unterseite: Lautsprecher, Ring, Wände der Kammer
    z["pl_o"] = z["pl_u"] + PL_D
    z["deck_u"] = z["pl_o"] + LUFT_OBEN
    z["deck_o"] = z["deck_u"] + DECKE
    z["spk"] = BODEN + (z["pl_u"] - BODEN) / 2      # Mitte des Lautsprechers
    return z


# ---------------------------------------------------------------- Werkzeuge

def cs(g):
    polys = []
    for p in (g.geoms if isinstance(g, MultiPolygon) else [g]):
        if p.is_empty:
            continue
        p = orient(p, 1.0)
        polys.append(np.array(p.exterior.coords[:-1]))
        polys += [np.array(i.coords[:-1]) for i in p.interiors]
    return CrossSection(polys)


def prisma(g, z0, z1):
    return Manifold.extrude(cs(g), z1 - z0).translate([0, 0, z0])


def zyl(r, z0, z1, x=0.0, y=0.0, r2=None, seg=SEG):
    return Manifold.cylinder(z1 - z0, r, r if r2 is None else r2, seg).translate([x, y, z0])


def quader(x0, x1, y0, y1, z0, z1):
    return Manifold.cube([x1 - x0, y1 - y0, z1 - z0]).translate([x0, y0, z0])


def summe(teile):
    teile = [t for t in teile if t is not None and not t.is_empty()]
    return Manifold.batch_boolean(teile, OpType.Add) if teile else Manifold()


def drehe_x(m, grad):
    return m.rotate([grad, 0, 0])


def to_trimesh(m):
    g = m.to_mesh()
    return trimesh.Trimesh(np.asarray(g.vert_properties)[:, :3], np.asarray(g.tri_verts), process=False)


def schreibe_stl(m, pfad):
    t = to_trimesh(m)
    t.export(pfad)
    return t


# ---------------------------------------------------------------- Umriss

def tasten_xy():
    return [p2s(bx, 55.0) for bx in TASTEN_BX]


FIGUR_Y = KAPPE_D / 2 + 2.5 + FIGUR_R           # Figur direkt hinter der Tastenreihe, 2,5 mm Luft zur Kappe
PLATINE_XY = (p2s(0, 0)[0], p2s(PL_B, 0)[0], p2s(0, PL_T)[1], p2s(0, 0)[1])   # x0, x1, y0 (vorn), y1 (hinten)
USB_X = p2s(15.0, 0)[0]
SCHALTER_X = p2s(90.0, 0)[0]
AKKU_STECKER_X = p2s(77.0, 0)[0]


def umriss():
    """Außenumriss von oben: konvexe Hülle aus Kappen, Platine, Figur und dem Raum hinter dem Akku-Stecker, abgerundet."""
    x0, x1, y0, y1 = PLATINE_XY
    innen = [
        box(x0 - 2.0, y0 - 2.5, x1 + 3.5, y1 + 0.6),            # Platine: links 2 mm, rechts 3,5 mm (Kabel zum Lautsprecher)
        box(AKKU_STECKER_X - 6.0, y1, AKKU_STECKER_X + 6.0, y1 + 9.0),   # Stecker des Akkus wird von hinten gesteckt
        Point(0, FIGUR_Y).buffer(FIGUR_R + 1.5, 128),
    ] + [Point(x, y).buffer(KAPPE_D / 2 + 1.5, 64) for x, y in tasten_xy()]
    huelle = unary_union(innen).convex_hull.buffer(WAND, 128)
    return huelle


SCHRAEGE = 3.0         # die Wand steht unten so viel weiter außen als oben (Sockel wird nach unten breiter)
RUNDUNG = 3.0          # Rundung der oberen Kante


def koerper(aussen, H):
    """Voller Außenkörper: unten um SCHRAEGE breiter, oben mit RUNDUNG. Der Umriss ist konvex, darum reicht eine Hülle."""
    lagen = [prisma(aussen.buffer(SCHRAEGE, 128), 0, 0.01)]
    for w in np.linspace(0, 90, 7):
        d = RUNDUNG * (1 - math.cos(math.radians(w)))
        zz = H - RUNDUNG + RUNDUNG * math.sin(math.radians(w))
        lagen.append(prisma(aussen.buffer(-d, 128), zz - 0.01, zz))
    return Manifold.batch_hull(lagen)


def aussen_bei(aussen, H, zz):
    """Außenumriss in der Höhe zz (wegen der Schräge)."""
    return aussen.buffer(SCHRAEGE * max(0.0, 1 - zz / (H - RUNDUNG)), 128)


def wand_y(aussen, x, z_fern=200.0):
    """Hinterste y des Außenumrisses bei x."""
    s = aussen.intersection(LineString([(x, -z_fern), (x, z_fern)]))
    return max(c[1] for c in s.coords)


def vorn_y(aussen, x, z_fern=200.0):
    s = aussen.intersection(LineString([(x, -z_fern), (x, z_fern)]))
    return min(c[1] for c in s.coords)


# ---------------------------------------------------------------- Symbole (aus hardware/sockel-stein/stein.py, kleiner)

def _ring(p, w):
    return p.difference(p.buffer(-w, join_style=2))


def symbol(name, groesse):
    """Umriss in shapely, 'oben' = +y (zur Figur), Mitte bei (0, 0)."""
    if name == "schwert":
        klinge = Polygon([(-2.2, 0.5), (2.2, 0.5), (2.2, 10), (0, 13), (-2.2, 10)])
        g = unary_union([klinge, box(-7, -1.8, 7, 0.5), box(-1.8, -7.5, 1.8, -1.8), Point(0, -9).buffer(2.4)])
    elif name == "schild":
        pts = [(-9, 11), (9, 11), (9, 2)]
        for t in np.linspace(0, 1, 12)[1:]:
            pts.append((9 * (1 - t ** 1.6) ** 0.8, 2 - 13 * t))
        pts += [(-x, y) for x, y in reversed(pts[2:-1])] + [(-9, 2)]
        aussen = Polygon(pts).buffer(0)
        g = unary_union([_ring(aussen, 2.4), box(-1.3, -9, 1.3, 9), box(-7, 3.2, 7, 5.8)]).intersection(aussen)
    elif name == "laterne":
        koerper = box(-5.5, -6, 5.5, 6)
        flamme = unary_union([Point(0, -1.5).buffer(2.2), Polygon([(-2.0, -0.8), (2.0, -0.8), (0, 4)])])
        g = unary_union([_ring(koerper, 1.8), Polygon([(-7.5, 6), (7.5, 6), (4, 8.5), (-4, 8.5)]),
                         _ring(Point(0, 10.5).buffer(2.8), 1.4),
                         Polygon([(-7, -8.5), (7, -8.5), (5.5, -6), (-5.5, -6)]), flamme])
    elif name == "buch":
        links = Polygon([(-12, -7), (-1, -9), (-1, 8), (-12, 10)])
        rechts = Polygon([(x * -1, y) for x, y in links.exterior.coords])
        teile = [_ring(links, 2.0), _ring(rechts, 2.0), box(-0.9, -9, 0.9, 8)]
        for k in range(3):
            y = 4.0 - k * 4.0
            teile.append(LineString([(-9.5, y + 0.4), (-3.5, y - 0.6)]).buffer(0.7))
            teile.append(LineString([(3.5, y - 0.6), (9.5, y + 0.4)]).buffer(0.7))
        g = unary_union(teile)
    else:
        raise ValueError(name)
    x0, y0, x1, y1 = g.bounds
    f = groesse / max(y1 - y0, x1 - x0)
    g = affinity.scale(g, f, f, origin=((x0 + x1) / 2, (y0 + y1) / 2))
    return affinity.translate(g, -(x0 + x1) / 2, -(y0 + y1) / 2)


# ---------------------------------------------------------------- Teile

def kappe(name, z):
    """Tastenkappe im Gerät, Mitte bei (0, 0). Ein Becher: oben das Symbol (vertieft, das Licht scheint dort heller durch),
    innen hohl für das Licht der LED, unten zwei Lappen (halten die Kappe in der Führung), ein Stößel auf den Taster und
    drei Füße, die nach ANSCHLAG auf der Platine aufsetzen (schützt den Taster). Eine Rippe vorn hält die Richtung."""
    r = KAPPE_D / 2
    top = z["deck_o"] + KAPPE_UEBER
    unten_fuehrung = z["deck_u"] - FUEHRUNG
    lappen_o = unten_fuehrung - 0.6                  # 0,6 mm Luft: die Kappe liegt auf dem Taster, nicht auf den Lappen
    lappen_u = lappen_o - 1.4
    stoessel_u = z["pl_o"] + TASTER_H
    fuss_u = z["pl_o"] + ANSCHLAG
    wand = 1.4
    becher = zyl(r, lappen_u, top) - zyl(r - wand, lappen_u - 1, top - KAPPE_DECKE)
    lappen = prisma(box(-3.0, -(r + 1.3), 3.0, r + 1.3).difference(Point(0, 0).buffer(r - wand, 64)), lappen_u, lappen_o)
    rippe = quader(-0.75, 0.75, -(r + 0.7), -(r - 0.2), lappen_o, top - 0.8)
    stoessel = zyl(1.8, stoessel_u, top - KAPPE_DECKE + 0.01)
    fuesse = summe([zyl(1.1, fuss_u, lappen_o, x, y) for x, y in ((-6.5, -3.5), (6.5, -3.5), (6.5, 5.5))])
    # Stege von den Füßen zur Wand, damit die Füße nicht abbrechen
    stege = summe([prisma(LineString([(x, y), (x * (r - wand) / math.hypot(x, y), y * (r - wand) / math.hypot(x, y))]).buffer(0.7),
                          fuss_u + 1.0, top - KAPPE_DECKE + 0.01)
                   for x, y in ((-6.5, -3.5), (6.5, -3.5), (6.5, 5.5))])
    k = summe([becher, lappen, rippe, stoessel, fuesse, stege])
    sym = symbol(name, 13.5)
    k -= prisma(sym, top - SYMBOL_TIEFE, top + 1)
    return k


def oberteil(z, aussen, spk_d, spk_t):
    innen = aussen.buffer(-WAND, 128)
    H = z["deck_o"]
    m = (koerper(aussen, H) - quader(-999, 999, -999, 999, -1, BODEN)) - prisma(innen, BODEN - 1, z["deck_u"])
    teile = [m]
    # Führung der Kappen unter der Deckplatte
    fuehrung = unary_union([Point(x, y).buffer(KAPPE_D / 2 + 1.8, 64) for x, y in tasten_xy()])
    teile.append(prisma(fuehrung, z["deck_u"] - FUEHRUNG, z["deck_u"] + 0.5))
    # Säulen für die Platine (Schrauben M2,5 x 6 von unten, Vorbohrung 2,1 mm)
    for bx, by in LOECHER_BX:
        x, y = p2s(bx, by)
        teile.append(zyl(2.9, z["pl_o"], z["deck_u"] + 0.5, x, y))
    # Dome für die Bodenschrauben (M3 x 10 Senkkopf von unten, Vorbohrung 2,5 mm), an der Wand
    ring_innen = innen.exterior
    for x, y in DOME:
        wx, wy = ring_innen.interpolate(ring_innen.project(Point(x, y))).coords[0]
        wx, wy = wx + (wx - x) * 0.3, wy + (wy - y) * 0.3        # ein Stück in der Wand
        # Dom und darüber eine Schräge (45°) zur Wand: druckt kopfüber ohne Stützen
        teile.append(zyl(4.0, BODEN, BODEN + 9.0, x, y) + Manifold.hull(
            zyl(4.0, BODEN + 9.0, BODEN + 9.01, x, y) + zyl(1.0, BODEN + 9.0 + 6.5, BODEN + 9.01 + 6.5, wx, wy)))
    # Sitz des Lautsprechers innen an der Vorderwand: Ring, in den der Korb gedrückt wird
    yv = vorn_y(innen, 0.0)
    ring = (zyl(spk_d / 2 + SPIEL + 1.3, 0, 2.5, seg=96) - zyl(spk_d / 2 + SPIEL, -1, 3.5, seg=96))
    teile.append(drehe_x(ring, -90).translate([0, yv - 0.01, z["spk"]]))
    # Schienen für die Kammer (links und rechts), damit sie beim Einsetzen an der Wand sitzt
    kb = KAMMER_B / 2
    for s in (-1, 1):
        teile.append(quader(s * (kb + SPIEL) - (2.0 if s < 0 else 0), s * (kb + SPIEL) + (2.0 if s > 0 else 0),
                            yv - 0.5, yv + 4.0, BODEN + 4.0, z["pl_u"] - 0.5))
    # Verstärkung um den Schlitz des Schiebers
    ys = wand_y(aussen_bei(aussen, H, z["pl_o"]), SCHALTER_X)
    teile.append(quader(SCHALTER_X - 7.5, SCHALTER_X + 7.5, ys - WAND - 4.0, ys - 0.5, z["pl_o"] - 5.5, z["deck_u"] + 0.5)
                 ^ prisma(innen.buffer(0.5), 0, H))
    m = summe(teile)

    # Abzüge
    ab = []
    # Bohrungen der Kappen und Nut für die Rippe
    for x, y in tasten_xy():
        ab.append(zyl(KAPPE_D / 2 + SPIEL, z["deck_u"] - FUEHRUNG - 1, H + 1, x, y))
        ab.append(quader(x - 0.75 - SPIEL, x + 0.75 + SPIEL, y - KAPPE_D / 2 - 0.7 - SPIEL, y - KAPPE_D / 2 + 0.5,
                         z["deck_u"] - FUEHRUNG - 1, H + 1))
    # Löcher für die Säulen
    for bx, by in LOECHER_BX:
        x, y = p2s(bx, by)
        ab.append(zyl(1.05, z["pl_o"] - 1, z["deck_u"] - 2.0, x, y))
    for x, y in DOME:
        ab.append(zyl(1.25, BODEN - 1, BODEN + 8.0, x, y))
    # Figur: zwei Löcher 3,4 mm für M3 von unten
    for s in (-1, 1):
        ab.append(zyl(1.7, z["deck_u"] - 1, H + 1, s * FIGUR_SCHRAUBE, FIGUR_Y))
    # Burgtor vor dem Lautsprecher: senkrechte Schlitze in einem Bogen
    tor_b = spk_d - 2.0
    tor = unary_union([box(-tor_b / 2, z["spk"] - spk_d / 2 + 1.0, tor_b / 2, z["spk"] + 2.0),
                       Point(0, z["spk"] + 2.0).buffer(tor_b / 2, 64)])
    tor = tor.intersection(box(-99, -99, 99, z["spk"] + spk_d / 2 - 1.0))
    schlitze = unary_union([box(x - 0.9, -99, x + 0.9, 99) for x in np.arange(-tor_b / 2 + 1.7, tor_b / 2 - 1.0, 3.4)])
    g = tor.intersection(schlitze)
    ab.append(drehe_x(prisma(g, -0.01, WAND + 1.0), 90).translate([0, yv, 0]))   # nur durch die Wand, nicht durch den Ring
    # USB-C: Tor hinten, so groß, dass auch dicke Stecker hineingehen (13 x 8 mm)
    usb = prisma(box(-5.5, -3.0, 5.5, 3.0).buffer(1.5, 32), 0, 40).rotate([-90, 0, 0])   # 14 x 9 mm, Ecken r 1,5
    ab.append(usb.translate([USB_X, PLATINE_XY[3] + 0.4, z["pl_o"] + 1.6]))
    # Schalter: Schlitz für den Schieber
    sz = z["pl_o"] + SCHALTER_HOEHE
    ab.append(quader(SCHALTER_X - SCHIEBER_STIEL / 2 - SCHIEBER_HUB / 2 - 0.3, SCHALTER_X + SCHIEBER_STIEL / 2 + SCHIEBER_HUB / 2 + 0.3,
                     PLATINE_XY[3] + 0.3, ys + 5, sz - 2.0 - 0.25, sz + 2.0 + 0.25))
    # innen davor Platz für die Platte des Schiebers
    ab.append(quader(SCHALTER_X - 6.0 - SCHIEBER_HUB / 2 - 0.3, SCHALTER_X + 6.0 + SCHIEBER_HUB / 2 + 0.3,
                     PLATINE_XY[3] + 0.3, ys - WAND - 0.01, sz - 3.5 - 0.3, sz + 3.5 + 0.3))
    # außen eine Mulde um den Griff, damit ein Finger hinkommt
    ab.append(drehe_x(zyl(7.0, -20, 1.2, seg=48), -90).translate([SCHALTER_X, ys - 1.2, sz]))
    m = m - summe(ab)
    return m


def boden(z, aussen):
    innen = aussen.buffer(-WAND, 128)
    m = koerper(aussen, z["deck_o"]) ^ quader(-999, 999, -999, 999, -1, BODEN)
    # Rand, der innen in die Wand greift (hält den Boden seitlich)
    rand = innen.buffer(-SPIEL, 128).difference(innen.buffer(-SPIEL - 1.6, 128))
    for x, y in DOME:
        rand = rand.difference(Point(x, y).buffer(5.0))
    rand = rand.difference(box(-KAMMER_B / 2 - 1.0, -99, KAMMER_B / 2 + 1.0, KAMMER_Y1 + 1.0))   # dort steht die Kammer
    teile = [m, prisma(rand, BODEN - 0.01, BODEN + 2.0)]
    # Akku-Fach: Wanne mit Wänden 6 mm, oben je Längsseite drei Nasen (halten den Akku)
    ax0, ax1, ay0, ay1 = AKKU_FACH
    wanne = box(ax0 - 1.8, ay0 - 1.8, ax1 + 1.8, ay1 + 1.8).difference(box(ax0, ay0, ax1, ay1))
    wanne = wanne.difference(box(ax1 - 1, ay1 - 12, ax1 + 3, ay1 - 2))   # Durchgang für das Kabel (rechts hinten)
    teile.append(prisma(wanne, BODEN - 0.01, BODEN + AKKU[2] + 1.6))
    for x in np.linspace(ax0 + 10, ax1 - 10, 3):
        for y, v in ((ay0, 1), (ay1, -1)):
            # Nase 1 mm nach innen, unten flach (hält), oben schräg (Akku drückt sich hinein)
            zu, zo = BODEN + AKKU[2] + 0.3, BODEN + AKKU[2] + 1.6
            profil = Polygon([(y, zu), (y + v * 1.0, zu), (y, zo)]).buffer(0)
            nase = Manifold.extrude(cs(Polygon([(py, pz) for py, pz in profil.exterior.coords])), 6.0)
            nase = nase.rotate([90, 0, 90]).translate([x - 3.0, 0, 0])
            teile.append(nase)
    # Anschlag hinter der Kammer: drückt sie nach vorn an die Wand
    kb = KAMMER_B / 2
    teile.append(quader(-kb + 6, kb - 6, KAMMER_Y1 + SPIEL, KAMMER_Y1 + SPIEL + 2.0, BODEN - 0.01, BODEN + 6.0))
    m = summe(teile)
    ab = []
    for x, y in DOME:   # Senkkopf M3
        ab.append(zyl(1.7, -1, BODEN + 1, x, y) + zyl(3.1, -0.01, 1.6, x, y, r2=1.7))
    # Mulden für Gummifüße (Ø 10 mm), optional
    for x, y in FUESSE:
        ab.append(zyl(5.2, -0.01, 0.8, x, y))
    return m - summe(ab)


def kammer(z, spk_d, spk_t):
    """Geschlossene Kammer hinter dem Lautsprecher, vorn offen. Sitzt zwischen Bodenplatte und Platine, der Rand liegt
    mit Moosgummi (1 mm) an der Vorderwand. Vier Rippen drücken den Korb des Lautsprechers in seinen Ring."""
    kb = KAMMER_B / 2
    yv = KAMMER_Y0
    h0, h1 = BODEN + SPIEL, z["pl_u"] - 0.1
    aussen = quader(-kb, kb, yv + 1.0, KAMMER_Y1, h0, h1)
    hohl = quader(-kb + 2.0, kb - 2.0, yv, KAMMER_Y1 - 2.0, h0 + 2.0, h1 - 2.0)
    k = aussen - hohl
    # Rippen auf den Korbrand (Radius knapp innerhalb des Korbs)
    r = spk_d / 2 - 1.5
    hinten_spk = yv + 1.0 + 1.0 + spk_t        # Moosgummi 1 mm + Tiefe des Lautsprechers
    for a in (45, 135, 225, 315):
        x, zz = r * math.cos(math.radians(a)), z["spk"] + r * math.sin(math.radians(a))
        k += quader(x - 1.0, x + 1.0, hinten_spk, KAMMER_Y1 - 1.0, zz - 1.0, zz + 1.0)
    # Kerbe oben rechts hinten für das Kabel (mit Knete oder Heißkleber abdichten)
    k -= quader(kb - 6.0, kb - 3.0, KAMMER_Y1 - 2.5, KAMMER_Y1 + 1, h1 - 2.5, h1 + 1)
    return k


def schieber(z):
    """Verlängert den kleinen Schiebeschalter nach außen: Griff außen, Stiel durch die Wand, Platte innen (fällt nicht
    heraus), vorn eine Gabel um den Hebel des Schalters."""
    sz = z["pl_o"] + SCHALTER_HOEHE
    y_rand = PLATINE_XY[3]                     # Kante der Platine
    ys = SCHALTER_WAND_Y
    platte = quader(-6.0, 6.0, y_rand + 0.6, ys - WAND - 0.3, sz - 3.5, sz + 3.5)
    stiel = quader(-SCHIEBER_STIEL / 2, SCHIEBER_STIEL / 2, y_rand + 0.6, ys + 0.2, sz - 2.0, sz + 2.0)
    griff = quader(-1.2, 1.2, ys - 0.5, ys + 0.2, sz - 2.0, sz + 2.0)
    # Gabel: zwei Zinken links und rechts vom Hebel, ragen über die Platinenkante
    zinken = summe([quader(min(v * GABEL_LUECKE / 2, v * (GABEL_LUECKE / 2 + 1.2)), max(v * GABEL_LUECKE / 2, v * (GABEL_LUECKE / 2 + 1.2)),
                           y_rand - 1.4, y_rand + 1.0, z["pl_o"] + 0.15, sz + 2.0) for v in (-1, 1)])
    s = summe([platte, stiel, griff, zinken])
    return s.translate([SCHALTER_X, 0, 0])


# ---------------------------------------------------------------- Lage der Innenteile (werden in main gesetzt)
AKKU = (62.0, 35.0, 5.0)        # Eckstein LP503562, 1.200 mAh (OFFEN: nachmessen, Stecker JST-PH 2,0, Polung prüfen)
AKKU_FACH = None
KAMMER_B = 66.0
KAMMER_Y0 = None
KAMMER_Y1 = 13.0
DOME = []
FUESSE = []
SCHALTER_HOEHE = 0.75          # Mitte des Hebels über der Platine (PCM12, OFFEN)
SCHIEBER_STIEL = 4.0
SCHIEBER_HUB = 1.5             # Weg des Hebels (PCM12 nach meinem Wissen 1,5 mm, OFFEN)
GABEL_LUECKE = 1.5             # Hebel rund 1 mm breit (OFFEN)
SCHALTER_WAND_Y = None


def bauteile_koerper(z):
    teile = []
    for name, bx0, bx1, by0, by1, h in BAUTEILE:
        x0, y1 = p2s(bx0, by0)
        x1, y0 = p2s(bx1, by1)
        k = quader(x0, x1, y0, y1, z["pl_o"], z["pl_o"] + h)
        for lbx, lby in LOECHER_BX:     # um die Löcher hat die Platine keine Bauteile
            k -= zyl(3.2, z["pl_o"] - 1, z["pl_o"] + 20, *p2s(lbx, lby))
        teile.append((name, k))
    return teile


def pruefe(name, a, b, toleranz=0.01):
    v = (a ^ b).volume()
    ok = v <= toleranz
    print(f"  {'ok ' if ok else 'FEHLER'} {name}: Überschneidung {v:.2f} mm³" + ("" if ok else f" bei {np.round((a ^ b).bounding_box(), 1)}"))
    return ok


def ein_stueck(name, m):
    teile = len(m.decompose())
    ok = teile == 1 and m.status().name == "NoError" and m.volume() > 0
    print(f"  {'ok ' if ok else 'FEHLER'} {name}: {teile} Stück, {m.volume() / 1000:.1f} cm³")
    return ok


def baue(spk_d=SPK_D, spk_t=SPK_T, ausgabe=True):
    """Alle Teile im Gerät (Koordinaten wie oben) und die Platzhalter für Platine, Akku, Lautsprecher und Figur."""
    global AKKU_FACH, KAMMER_Y0, DOME, FUESSE, SCHALTER_WAND_Y
    z = masse(spk_d)
    aussen = umriss()
    innen = aussen.buffer(-WAND, 128)
    KAMMER_Y0 = vorn_y(innen, 0.0)
    SCHALTER_WAND_Y = wand_y(aussen_bei(aussen, z["deck_o"], z["pl_o"]), SCHALTER_X)
    # Akku liegt hinter der Kammer, längs, Kabel rechts
    ay0 = KAMMER_Y1 + SPIEL + 2.0 + 2.5
    AKKU_FACH = (-AKKU[0] / 2 - 0.5 - 4.0, AKKU[0] / 2 + 0.5 - 4.0, ay0, ay0 + AKKU[1] + 1.0)
    # Dome: vier Punkte an der Wand
    rand = innen.buffer(-3.0, 128).exterior

    def nahe(px, py):
        return rand.interpolate(rand.project(Point(px, py))).coords[0]
    DOME = [nahe(-60, -20), nahe(60, -20), nahe(-60, 60), nahe(60, 60)]
    FUESSE = [nahe(-40, -30), nahe(40, -30), nahe(-30, 80), nahe(30, 80)]
    FUESSE = [(x * 0.92, y * 0.92 + 3) for x, y in FUESSE]

    x0, y0, x1, y1 = aussen.bounds
    if ausgabe:
        print(f"Sockel außen oben {x1 - x0:.1f} x {y1 - y0:.1f} mm, unten {x1 - x0 + 2 * SCHRAEGE:.1f} x {y1 - y0 + 2 * SCHRAEGE:.1f} mm, "
              f"hoch {z['deck_o']:.1f} mm; Lautsprecher Ø {spk_d:.0f} mm")
        print(f"  Platine: Unterseite z = {z['pl_u']:.1f}, Oberseite {z['pl_o']:.1f}; Deckel oben {z['deck_o']:.1f}")
        print(f"  USB-C: Wand hinten bei y = {wand_y(aussen_bei(aussen, z['deck_o'], z['pl_o']), USB_X):.1f}, Buchse bei y = {PLATINE_XY[3] + 0.7:.1f}")
        print(f"  Schalter: Wand hinten bei y = {SCHALTER_WAND_Y:.1f}, Hebel bei y = {PLATINE_XY[3] + 0.3:.1f}")

    ob = oberteil(z, aussen, spk_d, spk_t)
    bo = boden(z, aussen)
    ka = kammer(z, spk_d, spk_t)
    sc = schieber(z)
    kappen = {n: kappe(n, z) for n in TASTEN}
    kappen_im_geraet = {n: kappen[n].translate([x, y, 0]) for n, (x, y) in zip(TASTEN, tasten_xy())}

    # Platzhalter
    platine = quader(PLATINE_XY[0], PLATINE_XY[1], PLATINE_XY[2], PLATINE_XY[3], z["pl_u"], z["pl_o"])
    for bx, by in LOECHER_BX:
        x, y = p2s(bx, by)
        platine -= zyl(1.35, z["pl_u"] - 1, z["pl_o"] + 1, x, y)
    bauteile = bauteile_koerper(z)
    akku = quader(AKKU_FACH[0] + 0.5, AKKU_FACH[1] - 0.5, AKKU_FACH[2] + 0.5, AKKU_FACH[3] - 0.5, BODEN, BODEN + AKKU[2])
    yv = KAMMER_Y0
    lautsprecher = drehe_x(zyl(spk_d / 2, 0, spk_t, seg=96), -90).translate([0, yv + 1.0, z["spk"]])
    figur_fuss = zyl(FIGUR_R, z["deck_o"], z["deck_o"] + 14.0, 0, FIGUR_Y, seg=128)
    schrauben_figur = summe([zyl(2.75, z["deck_u"] - 2.2, z["deck_u"], s * FIGUR_SCHRAUBE, FIGUR_Y) for s in (-1, 1)])
    schrauben_platine = summe([zyl(2.3, z["pl_u"] - 2.0, z["pl_u"], *p2s(bx, by)) for bx, by in LOECHER_BX])
    stecker_usb = quader(USB_X - 6.25, USB_X + 6.25, PLATINE_XY[3] + 0.7 + 6.6, PLATINE_XY[3] + 30, z["pl_o"] + 1.6 - 3.5, z["pl_o"] + 1.6 + 3.5)
    stecker_usb += quader(USB_X - 4.2, USB_X + 4.2, PLATINE_XY[3] - 6.0, PLATINE_XY[3] + 7.4, z["pl_o"] + 1.6 - 1.3, z["pl_o"] + 1.6 + 1.3)

    return dict(z=z, aussen=aussen, oberteil=ob, boden=bo, kammer=ka, schieber=sc, kappen=kappen, kappen_im_geraet=kappen_im_geraet,
                platine=platine, bauteile=bauteile, akku=akku, lautsprecher=lautsprecher, figur_fuss=figur_fuss,
                schrauben_figur=schrauben_figur, schrauben_platine=schrauben_platine, stecker_usb=stecker_usb)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("ziel", nargs="?", default=str(HIER))
    ap.add_argument("--lautsprecher", type=float, default=SPK_D, help="Durchmesser des Korbs in mm (27-mm-Typ: 28; Reserve: 40)")
    ap.add_argument("--lautsprecher-tiefe", type=float, default=SPK_T)
    a = ap.parse_args()
    ziel = Path(a.ziel)
    ziel.mkdir(parents=True, exist_ok=True)
    t = baue(a.lautsprecher, a.lautsprecher_tiefe)
    z, aussen, ob, bo, ka, sc = t["z"], t["aussen"], t["oberteil"], t["boden"], t["kammer"], t["schieber"]
    kappen, kappen_im_geraet, platine, bauteile = t["kappen"], t["kappen_im_geraet"], t["platine"], t["bauteile"]
    akku, lautsprecher, figur_fuss = t["akku"], t["lautsprecher"], t["figur_fuss"]
    schrauben_figur, schrauben_platine, stecker_usb = t["schrauben_figur"], t["schrauben_platine"], t["stecker_usb"]

    print("Prüfungen:")
    ok = True
    for n, m in [("Oberteil", ob), ("Boden", bo), ("Kammer", ka), ("Schieber", sc)] + [(f"Kappe {k}", v) for k, v in kappen.items()]:
        ok &= ein_stueck(n, m)
    ok &= pruefe("Platine gegen Oberteil", platine, ob)
    for name, b in bauteile:
        if "Taster" in name or "LED" in name:
            continue
        ok &= pruefe(f"{name} gegen Oberteil", b, ob)
    alle_kappen = summe(list(kappen_im_geraet.values()))
    ok &= pruefe("Kappen gegen Oberteil", alle_kappen, ob)
    ok &= pruefe("Kappen gegen Platine", alle_kappen, platine)
    for name, b in bauteile:
        ok &= pruefe(f"Kappen gegen {name}", alle_kappen, b)
    # Kappe unten gedrückt (ANSCHLAG): Stößel hat den Taster weiter als den Hub gedrückt, Füße auf der Platine
    print(f"  ok  Kappe: Taster löst nach {TASTER_HUB} mm aus, Kappe setzt nach {ANSCHLAG} mm auf" if ANSCHLAG > TASTER_HUB + 0.2
          else "  FEHLER Anschlag zu knapp")
    gedrueckt = alle_kappen.translate([0, 0, -(ANSCHLAG - 0.05)])
    ok &= pruefe("gedrückte Kappen gegen Oberteil", gedrueckt, ob)
    ok &= pruefe("Kammer gegen Oberteil", ka, ob)
    ok &= pruefe("Kammer gegen Boden", ka, bo)
    ok &= pruefe("Kammer gegen Platine", ka, platine)
    ok &= pruefe("Akku gegen Boden", akku, bo)
    ok &= pruefe("Akku gegen Kammer", akku, ka)
    ok &= pruefe("Akku gegen Oberteil", akku, ob)
    ok &= pruefe("Lautsprecher gegen Oberteil", lautsprecher, ob)
    ok &= pruefe("Lautsprecher gegen Kammer", lautsprecher, ka)
    ok &= pruefe("Boden gegen Oberteil", bo, ob)
    ok &= pruefe("Schieber gegen Oberteil", sc, ob)
    ok &= pruefe("Schieber gegen Platine", sc, platine)
    for name, b in bauteile:
        if "SW1" in name:
            continue
        ok &= pruefe(f"Schieber gegen {name}", sc, b)
    for d in (-SCHIEBER_HUB / 2, SCHIEBER_HUB / 2):
        ok &= pruefe(f"Schieber verschoben um {d:+.2f} mm gegen Oberteil", sc.translate([d, 0, 0]), ob)
    ok &= pruefe("Schrauben der Figur gegen Bauteile", schrauben_figur, summe([b for _, b in bauteile]))
    ok &= pruefe("Schrauben der Figur gegen Oberteil (nur Köpfe unter dem Deckel)", schrauben_figur, ob - prisma(aussen, z["deck_u"], 999))
    ok &= pruefe("Fuß der Figur gegen Kappen", figur_fuss, alle_kappen)
    oben_flach = aussen.buffer(-RUNDUNG, 128)
    ok &= pruefe("Fuß der Figur steht auf der flachen Deckfläche", figur_fuss, Manifold.extrude(cs(box(-200, -200, 200, 200).difference(oben_flach)), 500))
    ok &= pruefe("Kappen liegen in der flachen Deckfläche", alle_kappen ^ quader(-999, 999, -999, 999, z["deck_o"], 999),
                 Manifold.extrude(cs(box(-200, -200, 200, 200).difference(oben_flach)), 500))
    ok &= pruefe("USB-C-Stecker (13 x 7 mm Griff) gegen Oberteil", stecker_usb, ob)
    ok &= pruefe("Schrauben der Platine gegen Kammer", schrauben_platine, ka)
    ok &= pruefe("Schrauben der Platine gegen Akku", schrauben_platine, akku)

    # Dateien in Drucklage
    dateien = {
        "oberteil.stl": drehe_x(ob, 180).translate([0, 0, z["deck_o"]]),     # kopfüber, Deckel aufs Bett
        "boden.stl": bo,
        "kammer.stl": drehe_x(ka, -90),                                     # offene Seite nach oben
        "schieber.stl": sc,
    }
    for n, k in kappen.items():
        dateien[f"kappe-{n}.stl"] = drehe_x(k, 180)   # kopfüber, Symbol aufs Bett
    for n, m in dateien.items():
        lo = np.array(m.bounding_box()[:3])
        schreibe_stl(m.translate([-lo[0], -lo[1], -lo[2]]), ziel / n)
    zusammen = summe([ob, bo, ka, sc] + list(kappen_im_geraet.values()))
    schreibe_stl(zusammen, ziel / "zusammengebaut-nur-ansehen.stl")
    schreibe_stl(summe([platine] + [b for _, b in bauteile]), ziel / "platine-nur-ansehen.stl")
    schreibe_stl(summe([akku, lautsprecher]), ziel / "akku-lautsprecher-nur-ansehen.stl")
    print("geschrieben:", ", ".join(list(dateien) + ["zusammengebaut-nur-ansehen.stl"]))
    if not ok:
        print("Es gibt Fehler (siehe oben).")
        sys.exit(1)


if __name__ == "__main__":
    main()
