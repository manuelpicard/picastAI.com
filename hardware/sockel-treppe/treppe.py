#!/usr/bin/env python3
"""Steintreppe als Untergrund für Ritter Kunibert, mit der Platine von Prototyp 2 schräg darunter.

Entwurf von Claude (15.12.2026, vorläufig), nach dem Bild des Betreibers (15.12.2026, 16:51): Steintreppe auf einer
Sockelplatte, hinten eine Schräge, darunter die Platine; Tasten schauen oben heraus, Anschlüsse unten von außen
erreichbar, auch der Schalter; ein kleines Loch für die Lade-LED; eine stabile Klick-Befestigung für die Platine.

Lesart (Claude): Das Kind sitzt vor der Schräge (der Rückseite der Treppe). Kunibert steht oben auf dem Podest und
schaut zum Kind; die Stufen führen hinter ihm hinunter. Die zwei Löcher für die Figur liegen symmetrisch: Um 180° gedreht
angeschraubt, schaut er zur Treppe.

Koordinaten (fertiges Gerät): x nach rechts (vom Kind aus), y vom Kind weg, z nach oben, Millimeter. Die Teile der
Platine werden in einem eigenen Rahmen gebaut ("Modul": Platine waagrecht, Oberseite bei z = 0, Tastenreihe bei y = 0,
Anschlusskante bei y = 55, wie in hardware/platine) und dann um 180° gedreht und um WINKEL gekippt.

Aufruf:  python3 hardware/sockel-treppe/treppe.py [Zielordner]
Braucht: pip install manifold3d trimesh shapely numpy
Schreibt in Drucklage: treppe.stl, boden.stl, kappe-buch.stl, kappe-schwert.stl, kappe-schild.stl, kappe-laterne.stl,
          schieber.stl, dazu zusammengebaut-nur-ansehen.stl. Bilder: vorschau.py.
Prüft dabei: jedes Teil ein Stück; nichts stößt an Platine, Bauteile, Kappen, Akku, Lautsprecher oder Stecker; die
Platine lässt sich einhängen und einklicken; die Kappen lösen aus, bevor sie aufsetzen.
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
SPIEL = 0.3

# ---------------------------------------------------------------- Platine (hardware/platine/kicad, CPL)
PL_B, PL_T, PL_D = 100.0, 64.0, 1.6
TASTEN_BX = (12.0, 36.0, 60.0, 84.0)                 # SW2..SW5 bei by = 55
TASTEN = ("buch", "schwert", "schild", "laterne")    # Erzähltaste, Schwert, Schild, Laterne (build.py, BTN)
TASTER_H = 1.5        # Höhe TS-1187A über der Platine (OFFEN)
TASTER_HUB = 0.25     # (OFFEN)


def p2m(bx, by):
    """Platinen-Koordinaten (KiCad) -> Modul (x, y)."""
    return bx - 48.0, 55.0 - by


BAUTEILE = [   # Name, bx0, bx1, by0, by1, Höhe; Umrisse aus dem Hof im kicad_pcb, Höhen nach meinem Wissen (OFFEN)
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
    ("Lade-LED D2", 55.5, 58.5, 10.3, 11.7, 0.8),
    ("Kleinteile oben", 4.0, 96.0, 4.0, 40.0, 1.6),
] + [(f"Taster SW{2 + i}", bx - 3.8, bx + 3.8, 52.2, 57.8, TASTER_H) for i, bx in enumerate(TASTEN_BX)] \
  + [(f"LED, Transistor, Widerstand {i}", bx - 6.0, bx + 3.6, 46.3, 49.7, 1.2) for i, bx in enumerate(TASTEN_BX)]

LADE_LED = p2m(57.0, 11.0)
USB_M = p2m(15.0, 0.0)[0]
SCHALTER_M = p2m(90.0, 0.0)[0]

# ---------------------------------------------------------------- Modul (Platine waagrecht, Oberseite z = 0)
LUFT = 7.0            # Oberseite Platine bis Unterseite Schräge (höchstes Bauteil J2 mit Stecker rund 6 mm)
DECKE = 3.0           # Wand der Schräge
KAPPE_D = 21.0
KAPPE_UEBER = 3.5
FUEHRUNG = 3.0
ANSCHLAG = 0.6
SYMBOL_TIEFE = 1.0
KAPPE_DECKE = 2.0
NUT_SPIEL = 0.5       # Luft hinter der oberen Kante der Platine in der Nut
NUT_UNTEN = 3.0       # bis hier trägt die untere Backe der Nut die Platine (Modul-y): bis hinter die Taster
NUT_LUFT = 1.2        # Luft über der Platine in der Nut (zum Einschwenken)
LIPPE_O = 2.5         # Oberkante der Lippe über der Nut (darüber nur die Kappen)
KLEMM = 0.15          # Luft unter der Platine
DU, DO = LUFT, LUFT + DECKE          # Unter- und Oberseite der Schräge im Modul

# ---------------------------------------------------------------- Treppe (Welt)
WINKEL = 35.0         # Neigung der Schräge
BREITE = 124.0        # x von -62 bis 62
WAND = 3.0
INNEN_X = 56.0        # Hohlraum unter der Schräge: |x| <= 56
BODEN = 5.0           # Sockelplatte (abnehmbarer Boden)
RAND = 3.0            # Sockelplatte steht so weit über
KANTE_Y = 15.0        # Anschlusskante der Platine (Oberseite) in der Welt: y
KANTE_Z = 22.0        # ... und z (so hoch, dass ein USB-C-Stecker nicht auf den Tisch stößt)
HOHL_HINTEN = 75.0    # Hohlraum unter der Schräge reicht bis y = 75
PODEST_L = 62.0
STUFEN = 4            # mit Sockelplatte 177 mm lang: passt auf jeden Bambu-Drucker (auch A1 mini, 180 mm)
AUFTRITT = 11.0

FIGUR_R = 28.0
FIGUR_SCHRAUBE = 15.0
FIGUR_X = 8.0
SPK_D = 28.0          # 27-mm-Lautsprecher, Korb rund 28 mm (OFFEN)
SPK_T = 5.0
SPK_X = -40.0
AKKU = (62.0, 35.0, 5.0)


def ca():
    return math.cos(math.radians(WINKEL))


def sa():
    return math.sin(math.radians(WINKEL))


def U():
    return np.array([0.0, ca(), sa()])      # die Schräge hinauf


def N():
    return np.array([0.0, -sa(), ca()])     # aus der Schräge heraus (zum Kind und nach oben)


def T():
    """Weltlage des Modul-Ursprungs (Mitte der Tastenreihe auf der Oberseite der Platine)."""
    return np.array([0.0, KANTE_Y, KANTE_Z]) + 55.0 * U()


def m2w(p):
    """Punkt im Modul -> Welt: erst 180° um z, dann um WINKEL kippen, dann verschieben."""
    x, y, z = p
    return T() + np.array([-x, 0, 0]) + (-y) * U() + z * N()


def ins_geraet(m):
    t = T()
    return m.rotate([0, 0, 180]).rotate([WINKEL, 0, 0]).translate(list(t))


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


def profil_x(g_yz, x0, x1):
    """Polygon in der y-z-Ebene, entlang x ausgedehnt."""
    return Manifold.extrude(cs(g_yz), x1 - x0).rotate([0, 0, 0]).transform(
        np.array([[0, 0, 1, x0], [1, 0, 0, 0], [0, 1, 0, 0]], float))


def to_trimesh(m):
    g = m.to_mesh()
    return trimesh.Trimesh(np.asarray(g.vert_properties)[:, :3], np.asarray(g.tri_verts), process=False)


def schreibe_stl(m, pfad):
    to_trimesh(m).export(pfad)


# ---------------------------------------------------------------- Symbole (aus hardware/sockel-stein/stein.py)

def _ring(p, w):
    return p.difference(p.buffer(-w, join_style=2))


def symbol(name, groesse):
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


# ---------------------------------------------------------------- Teile im Modul

def tasten_m():
    return [p2m(bx, 55.0) for bx in TASTEN_BX]


def kappe(name):
    """Tastenkappe im Modul, Mitte (0, 0). Becher mit Symbol (vertieft) oben, innen hohl für das Licht der LED, unten ein
    Lappen zur Platinenmitte hin (hält die Kappe), Stößel auf den Taster, drei Füße als Anschlag, Rippe als Führung."""
    r = KAPPE_D / 2
    top = DO + KAPPE_UEBER
    unten_fuehrung = DU - FUEHRUNG
    lappen_o = unten_fuehrung - 0.6
    lappen_u = lappen_o - 1.4
    stoessel_u = TASTER_H
    fuss_u = ANSCHLAG
    wand = 1.4
    becher = zyl(r, lappen_o, top) - zyl(r - wand, lappen_o - 1, top - KAPPE_DECKE)
    # Lappen nur zur Mitte der Platine (+y), oben an der Kante sitzt die Nut der Platine
    lappen = prisma(box(-3.0, 0, 3.0, r + 1.3).difference(Point(0, 0).buffer(r - wand, 64)), lappen_u, lappen_o)
    rippe_o = DO - 1.0 - 0.6                       # endet unter dem Ende ihrer Nut (hält die Kappe auch)
    rippe = quader(-0.75, 0.75, -(r + 0.7), -(r - 0.2), lappen_o, rippe_o)
    stoessel = zyl(1.8, stoessel_u, top - KAPPE_DECKE + 0.01)
    fuesse_xy = ((-6.5, -3.5), (6.5, -3.5), (6.5, 5.5))
    fuesse = summe([zyl(1.1, fuss_u, lappen_o, x, y) for x, y in fuesse_xy])
    stege = summe([prisma(LineString([(x, y), (x * (r - wand) / math.hypot(x, y), y * (r - wand) / math.hypot(x, y))]).buffer(0.7),
                          fuss_u + 1.0, top - KAPPE_DECKE + 0.01) for x, y in fuesse_xy])
    k = summe([becher, lappen, rippe, stoessel, fuesse, stege])
    # Symbol: im Gerät zeigt sein "oben" die Schräge hinauf (zur Figur). Das Modul wird um 180° gedreht, also hier -y.
    sym = affinity.rotate(symbol(name, 13.5), 180, origin=(0, 0))
    return k - prisma(sym, top - SYMBOL_TIEFE, top + 1)


def bauteile_m():
    teile = []
    for name, bx0, bx1, by0, by1, h in BAUTEILE:
        x0, y1 = p2m(bx0, by0)
        x1, y0 = p2m(bx1, by1)
        teile.append((name, quader(x0, x1, y0, y1, 0, h)))
    return teile


def platine_m():
    return quader(-48.0, 52.0, -9.0, 55.0, -PL_D, 0)


# Klick-Halter an den Seitenkanten, nahe der Anschlusskante (y im Modul)
KLICK_Y = (47.0, 54.0)
KLICK_UEBER = 0.8      # so weit greifen Haken und Nase über die Platine
KLICK_ARM = 1.5        # Dicke des Arms (biegt sich beim Einrasten um 0,8 mm, rund 0,6 % Dehnung)


def schieber_m(ray_aussen):
    """Griff für den Schalter PCM12 (im Modul, entlang +y nach außen). ray_aussen: y der Außenwand auf dieser Linie."""
    sz = SCHALTER_HOEHE
    y_rand = 55.0
    platte = quader(-6.0, 6.0, y_rand + 0.6, y_rand + 2.6, sz - 3.5, sz + 3.5)
    stiel = quader(-SCHIEBER_STIEL / 2, SCHIEBER_STIEL / 2, y_rand + 0.6, ray_aussen + 1.5, sz - 2.0, sz + 2.0)
    zinken = summe([quader(min(v * GABEL / 2, v * (GABEL / 2 + 1.2)), max(v * GABEL / 2, v * (GABEL / 2 + 1.2)),
                           y_rand - 1.4, y_rand + 1.0, 0.15, sz + 2.0) for v in (-1, 1)])
    return summe([platte, stiel, zinken]).translate([SCHALTER_M, 0, 0])


SCHALTER_HOEHE = 0.75
SCHIEBER_STIEL = 4.0
SCHIEBER_HUB = 1.5
GABEL = 1.5


# ---------------------------------------------------------------- Treppe

def masse():
    t = T()
    n, u = N(), U()
    aussen0 = t + DO * n                         # Punkt der Außenfläche der Schräge über der Tastenreihe
    # Schnitt der Außenfläche mit der Vorderwand y = 0
    s_k = (0.0 - aussen0[1]) / u[1]
    z_k = aussen0[2] + s_k * u[2]
    first = aussen0 + (KAPPE_D / 2 + 2.5) * u    # First: Kappen haben oben noch 2,5 mm Rand
    H = first[2]
    y_first = first[1]
    y_podest = y_first + PODEST_L
    stufe_h = (H - BODEN) / (STUFEN + 1)
    y_ende = y_podest + STUFEN * AUFTRITT
    return dict(z_k=z_k, H=H, y_first=y_first, y_podest=y_podest, stufe_h=stufe_h, y_ende=y_ende,
                figur=(FIGUR_X, y_first + 3.0 + FIGUR_R), spk=(SPK_X, y_first + 3.0 + FIGUR_R))


def profil(M):
    """Seitenansicht der Treppe (y, z) ohne Sockelplatte."""
    pts = [(0.0, BODEN), (0.0, M["z_k"]), (M["y_first"], M["H"]), (M["y_podest"], M["H"])]
    z = M["H"]
    y = M["y_podest"]
    for k in range(STUFEN):
        z -= M["stufe_h"]
        pts += [(y, z), (y + AUFTRITT, z)]
        y += AUFTRITT
    pts += [(y, BODEN)]
    return Polygon(pts)


def stein_fugen(M, prof):
    """Fugen (1 mm breit, 0,8 mm tief) auf Podest, Stufen, Seiten und Vorderwand; Fasen an den Stufenkanten."""
    ab = []
    tief, b = 0.8, 1.0
    rng = np.random.default_rng(7)
    # Podest: versetzte Steinreihen quer, außer unter der Figur und dem Gitter
    frei = unary_union([Point(*M["figur"]).buffer(FIGUR_R + 1.5), Point(*M["spk"]).buffer(SPK_D / 2 + 4.0)])
    reihen = np.arange(M["y_first"] + 1.0, M["y_podest"], 15.5)
    for i, y0 in enumerate(reihen):
        ab.append(LineString([(-62, y0), (62, y0)]))
        versatz = 0 if i % 2 else 11
        for x in np.arange(-62 + versatz + 14, 62, 22 + rng.uniform(-3, 3)):
            ab.append(LineString([(x, y0), (x + rng.uniform(-1.5, 1.5), min(y0 + 15.5, M["y_podest"]))]))
    fugen = unary_union([l.buffer(b / 2, cap_style=2) for l in ab]).difference(frei).intersection(
        box(-62, M["y_first"], 62, M["y_podest"]))
    teile = [prisma(fugen, M["H"] - tief, M["H"] + 1)]
    # Stufen: je Stufe zwei bis drei Steine
    z = M["H"]
    y = M["y_podest"]
    for k in range(STUFEN):
        z -= M["stufe_h"]
        lin = []
        x = -62 + rng.uniform(14, 30)
        while x < 58:
            lin.append(LineString([(x, y), (x + rng.uniform(-2, 2), y + AUFTRITT)]))
            x += rng.uniform(26, 40)
        g = unary_union([l.buffer(b / 2, cap_style=2) for l in lin]).intersection(box(-62, y, 62, y + AUFTRITT))
        teile.append(prisma(g, z - tief, z + 1))
        # dieselben Fugen in der Setzstufe darunter
        for l in lin:
            xa = l.coords[0][0]
            teile.append(quader(xa - b / 2, xa + b / 2, y - 1, y + tief, z - M["stufe_h"], z + 0.01))
        # Fase an der Vorderkante der Stufe
        teile.append(profil_x(Polygon([(y - 0.01, z + 0.01), (y + 1.2, z + 0.01), (y - 0.01, z - 1.2)]), -63, 63))
        y += AUFTRITT
    # Seiten links und rechts: Mauerwerk (Lagerfugen alle 12 mm, Stoßfugen versetzt), nur wo Treppe ist
    for xs in (-62.0, 62.0):
        lin = []
        for i, zz in enumerate(np.arange(BODEN + 12.0, M["H"], 12.0)):
            lin.append(LineString([(-1, zz), (M["y_ende"] + 1, zz)]))
            for yy in np.arange(8.0 + (i % 2) * 11, M["y_ende"], 22.0):
                lin.append(LineString([(yy, zz - 12.0), (yy, zz)]))
        g = unary_union([l.buffer(b / 2, cap_style=2) for l in lin]).intersection(prof.buffer(-1.5))
        dicke = profil_x(g, -tief, tief)
        teile.append(dicke.translate([xs, 0, 0]))
    # Vorderwand unter der Schräge: eine Lagerfuge
    teile.append(quader(-63, 63, -1, tief, BODEN + 9.0 - b / 2, BODEN + 9.0 + b / 2))
    return summe(teile)


def mauer(M):
    """Niedrige Mauer aus Blöcken am Rand der Stufen und hinten am Podest (wie im Bild: von der Treppe aus links)."""
    bloecke = []
    rng = np.random.default_rng(3)
    z = M["H"]
    y = M["y_podest"]
    for k in range(STUFEN):
        z -= M["stufe_h"]
        h = 7.0 + rng.uniform(-1, 1)
        bloecke.append((y + 0.3, y + AUFTRITT - 0.3, z, z + h))
        y += AUFTRITT
    bloecke.append((M["y_podest"] - 12.0, M["y_podest"] - 0.3, M["H"], M["H"] + 7.0))
    teile = []
    for y0, y1, z0, z1 in bloecke:
        q = quader(51.0, 62.0, y0, y1, z0 - 0.5, z1)
        f = 1.0   # Fase rundum oben
        oben = quader(51.0 + f, 62.0 - f, y0 + f, y1 - f, z1 - 0.01, z1)
        teile.append(Manifold.batch_hull([q.__xor__(quader(-99, 99, -999, 999, -99, z1 - f)), oben]))
    return summe(teile)


def klick_arm(seite):
    """Ein Klick-Halter. Gibt Arm (vom Boden bis zum Kopf), Kopf (Haken und Nase), Außenmaß in der Welt
    (x0, x1, y0, y1) und die Richtung nach außen (Welt-x) zurück."""
    xm_kante = 52.0 if seite == "links" else -48.0     # Modul-x der Seitenkante (Welt: -x)
    d = 1 if xm_kante > 0 else -1                       # Modul: nach außen
    aussen_dir = -d                                     # Welt: nach außen
    xi = xm_kante
    xa, xb = sorted((xi + d * 0.3, xi + d * (0.3 + KLICK_ARM)))
    zu, zo = -PL_D - 2.4, 1.4
    saeule = quader(xa, xb, KLICK_Y[0], KLICK_Y[1], zu, zo)
    haken = Polygon([(xi - d * KLICK_UEBER, -PL_D - 0.05), (xi + d * 0.31, -PL_D - 0.05), (xi + d * 0.31, zu)])
    nase = Polygon([(xi - d * KLICK_UEBER, 0.2), (xi + d * 0.31, 0.2), (xi + d * 0.31, zo), (xi - d * (KLICK_UEBER - 0.6), zo)])
    hn = summe([Manifold.extrude(cs(orient(g, 1.0)), KLICK_Y[1] - KLICK_Y[0]) for g in (haken, nase)])
    # Querschnitt (x, z) liegt in der x-y-Ebene, Extrusion entlang z: auf (x, y, z) = (x, extr, y) bringen
    hn = hn.transform(np.array([[1, 0, 0, 0], [0, 0, 1, KLICK_Y[0]], [0, 1, 0, 0]], float))
    kopf = ins_geraet(summe([saeule, hn]))
    ecken = np.array([m2w((x, y, z)) for x in (xa, xb) for y in KLICK_Y for z in (zu, zo)])
    x0, x1 = ecken[:, 0].min(), ecken[:, 0].max()
    y0, y1 = ecken[:, 1].min(), ecken[:, 1].max()
    unten = ecken[:, 2].min()
    fuss = quader(x0, x1, y0, y1, BODEN, BODEN + 1.0)
    arm = Manifold.batch_hull([fuss, ins_geraet(saeule) ^ quader(-999, 999, -999, 999, -999, unten + 2.0)])
    return arm, kopf, (x0, x1, y0, y1), aussen_dir


def treppe(M):
    """Der große Körper: Treppe, Podest, Schräge, Hohlraum, Klick-Halter, Durchbrüche."""
    prof = profil(M)
    k = profil_x(prof, -BREITE / 2, BREITE / 2)
    # Hohlraum unter der Platine (a), Schicht über der Platine (b), Nut für die obere Kante (c) im Modul
    gross = 400.0
    zu = -PL_D - KLEMM
    a = quader(-INNEN_X, INNEN_X, NUT_UNTEN, gross, -gross, zu)
    b = quader(-INNEN_X, INNEN_X, -6.0, gross, zu, DU)
    c = quader(-48.0 - 0.5, 52.0 + 0.5, -9.0 - NUT_SPIEL, -6.0 + 0.01, zu, NUT_LUFT)
    d = summe([zyl(KAPPE_D / 2 + 1.0, LIPPE_O, DU + 0.01, x, y) for x, y in tasten_m()])
    hohl = ins_geraet(summe([a, b, c, d])) ^ quader(-INNEN_X, INNEN_X, WAND, HOHL_HINTEN, BODEN - 1, 500)
    k -= hohl
    # Führung der Kappen unter der Schräge (im Modul) und die Bohrungen
    fuehr = unary_union([Point(x, y).buffer(KAPPE_D / 2 + 1.8, 64) for x, y in tasten_m()])
    k += ins_geraet(prisma(fuehr, DU - FUEHRUNG, DU + 0.5))
    ab = []
    for x, y in tasten_m():
        ab.append(zyl(KAPPE_D / 2 + SPIEL, DU - FUEHRUNG - 1, DO + 5, x, y))
        ab.append(quader(x - 0.75 - SPIEL, x + 0.75 + SPIEL, y - KAPPE_D / 2 - 0.7 - SPIEL, y - KAPPE_D / 2 + 0.5,
                         DU - FUEHRUNG - 1, DO - 1.0))
    # Lade-LED: kleines Loch mit Senkung außen
    lx, ly = LADE_LED
    ab.append(zyl(0.8, DU - 0.5, DO + 1, lx, ly, seg=24) + zyl(0.8, DO - 0.8, DO + 0.01, lx, ly, r2=1.6, seg=24))
    # USB-C: Kanal entlang der Platine nach außen (14 x 9 mm)
    usb = prisma(box(-5.5, -3.0, 5.5, 3.0).buffer(1.5, 32), 0, 60).rotate([-90, 0, 0])
    ab.append(usb.translate([USB_M, 55.4, 1.6]))
    # Schieber: Schlitz entlang +y
    sz = SCHALTER_HOEHE
    ab.append(quader(SCHALTER_M - SCHIEBER_STIEL / 2 - SCHIEBER_HUB / 2 - 0.3, SCHALTER_M + SCHIEBER_STIEL / 2 + SCHIEBER_HUB / 2 + 0.3,
                     55.3, 120, sz - 2.0 - 0.25, sz + 2.0 + 0.25))
    k -= ins_geraet(summe(ab))
    # außen eine Mulde um den Griff des Schiebers
    gw = m2w((SCHALTER_M, M["schieber_aussen"], sz))
    k -= zyl(6.0, -6, 6, seg=48).rotate([90, 0, 0]).translate([gw[0], -0.0, gw[2]]).translate([0, 1.2, 0]) \
        ^ quader(-99, 99, -10, 1.2, -99, 999)

    # Halter innen (nach dem Ausschneiden dazu)
    dazu = []
    # Anschläge an der Anschlusskante (Platine rutscht nicht die Schräge hinunter): Blöcke von der Vorderwand
    for xm0, xm1 in ((-7.0, 3.0), (-46.0, -41.0)):
        w0, w1 = -xm1, -xm0
        blk = quader(w0, w1, WAND - 0.01, 20.0, BODEN, 40.0)
        blk ^= ins_geraet(quader(-99, 99, 55.0 + 0.25, 99, -99, -0.05))
        dazu.append(blk)
    # Klick-Halter: an jeder Seite ein Arm vom Boden hinauf, oben ein Kopf mit Haken unter und Nase über der Platine
    for seite in ("links", "rechts"):
        arm, kopf, (x0, x1, y0, y1), aussen_dir = klick_arm(seite)
        wand_x = aussen_dir * INNEN_X
        fuss = quader(min(x0, x1, wand_x), max(x0, x1, wand_x), y0, y1, BODEN, BODEN + 2.0)
        dazu += [arm, kopf, fuss]
    k += summe(dazu)
    # Arme frei schneiden: Luft zwischen Arm und Wand (1,6 mm) und vor und hinter dem Arm, damit er federt
    for seite in ("links", "rechts"):
        _, _, (x0, x1, y0, y1), aussen_dir = klick_arm(seite)
        xa = x1 if aussen_dir > 0 else x0
        luft = quader(min(xa, xa + aussen_dir * 1.6), max(xa, xa + aussen_dir * 1.6), y0 - 1.5, y1 + 1.5, BODEN + 2.0, 200)
        k -= luft ^ hohl
        for yy0, yy1 in ((y0 - 1.5, y0), (y1, y1 + 1.5)):
            k -= quader(x0, x1, yy0, yy1, BODEN + 2.0, 200) ^ hohl
    # Podest: Lautsprecher-Schacht mit Gitter, Löcher für die Figur
    sx, sy = M["spk"]
    schacht = zyl(SPK_D / 2 + SPIEL, BODEN - 1, M["H"] - 2.0, sx, sy, seg=96)
    k -= schacht
    gitter = unary_union([Point(sx, sy).buffer(2.0, 16)] + [
        Point(sx + rr * math.cos(math.radians(a)), sy + rr * math.sin(math.radians(a))).buffer(1.6, 16)
        for rr, n in ((6.0, 8), (10.5, 14)) for a in np.linspace(0, 360, n, endpoint=False)])
    k -= prisma(gitter, M["H"] - 3.0, M["H"] + 1)
    k -= quader(sx - 2.0, sx + 2.0, HOHL_HINTEN - 1, sy, BODEN - 1, BODEN + 3.0)    # Kabelkanal zum Hohlraum
    fx, fy = M["figur"]
    for s in (-1, 1):
        x = fx + s * FIGUR_SCHRAUBE
        k -= zyl(1.7, M["H"] - 4, M["H"] + 1, x, fy) + zyl(4.0, BODEN - 1, M["H"] - 3.0, x, fy)
    # Sparhohlraum unter den Stufen (Dach entlang der Stufen, offen nach unten)
    dach = []
    y0 = M["y_podest"]
    st = M["stufe_h"] / AUFTRITT
    for yy in (y0 - 8.0, M["y_ende"]):
        dach.append((yy, M["H"] - M["stufe_h"] - (yy - y0) * st - 7.0))
    spar = Polygon([(y0 - 8.0 - 8.0, BODEN - 1), (y0 - 8.0, dach[0][1]), (M["y_ende"] - 6.0, dach[1][1] + st * 6.0 * 0 + (6.0 * st)),
                    (M["y_ende"] - 6.0, BODEN - 1)]).buffer(0)
    spar = spar.intersection(box(-999, BODEN - 1, M["y_ende"] - 6.0, 999))
    if not spar.is_empty and spar.area > 50:
        k -= profil_x(spar, -INNEN_X, INNEN_X)
    # Schraublöcher für die Sockelplatte
    for x, y in schrauben(M):
        k -= zyl(1.25, BODEN - 1, BODEN + 10.0, x, y)
    # Stein-Fugen und Mauer
    k -= stein_fugen(M, prof)
    k += mauer(M)
    return k


def schrauben(M):
    return [(-58.7, 30.0), (58.7, 30.0), (-48.0, M["y_ende"] - 3.0), (48.0, M["y_ende"] - 3.0)]


def boden(M):
    """Sockelplatte mit Fase (wie im Bild), Akku-Fach, Stützring für den Lautsprecher, vier Senkkopf-Löcher."""
    lo = box(-BREITE / 2 - RAND, -RAND, BREITE / 2 + RAND, M["y_ende"] + RAND)
    hi = box(-BREITE / 2 - 0.5, -0.5, BREITE / 2 + 0.5, M["y_ende"] + 0.5)
    platte = Manifold.batch_hull([prisma(lo, 0, 1.5), prisma(hi, BODEN - 0.01, BODEN)])
    teile = [platte]
    # Rand innen an den Seitenwänden des Hohlraums (führt die Platte)
    for s in (-1, 1):
        x0 = s * (INNEN_X - SPIEL)
        teile.append(quader(min(x0, x0 - s * 1.5), max(x0, x0 - s * 1.5), 30.0, HOHL_HINTEN - 4.0, BODEN - 0.01, BODEN + 2.0))
    # Akku-Fach mit Nasen
    ax0, ax1, ay0, ay1 = AKKU_FACH
    wanne = box(ax0 - 1.8, ay0 - 1.8, ax1 + 1.8, ay1 + 1.8).difference(box(ax0, ay0, ax1, ay1))
    wanne = wanne.difference(box(ax0 - 3, ay0 + 3, ax0 + 1, ay0 + 12))     # Durchgang für das Kabel (links vorn)
    teile.append(prisma(wanne, BODEN - 0.01, BODEN + AKKU[2] + 1.6))
    for x in np.linspace(ax0 + 10, ax1 - 10, 3):
        for y, v in ((ay0, 1), (ay1, -1)):
            zu, zo = BODEN + AKKU[2] + 0.3, BODEN + AKKU[2] + 1.6
            nase = Manifold.extrude(cs(Polygon([(y, zu), (y + v * 1.0, zu), (y, zo)])), 6.0)
            teile.append(nase.rotate([90, 0, 90]).translate([x - 3.0, 0, 0]))
    # Rohr, das den Lautsprecher oben ans Gitter drückt (mit 1 mm Moosgummi)
    sx, sy = M["spk"]
    rohr_h = M["H"] - 2.0 - 1.0 - SPK_T - BODEN
    teile.append(zyl(SPK_D / 2 - 1.2, BODEN - 0.01, BODEN + rohr_h, sx, sy, seg=96)
                 - zyl(SPK_D / 2 - 2.8, BODEN - 1, BODEN + rohr_h + 1, sx, sy, seg=96)
                 - quader(sx - 2.0, sx + 2.0, sy - 20, sy, BODEN + 0.5, BODEN + 3.5))
    m = summe(teile)
    ab = []
    for x, y in schrauben(M):
        ab.append(zyl(1.7, -1, BODEN + 1, x, y) + zyl(3.1, -0.01, 1.6, x, y, r2=1.7))
    return m - summe(ab)


AKKU_FACH = None


def strahl_aussen(prof, start_w, richtung_w):
    """Abstand entlang richtung_w (Welt, y-z), bis der Strahl die Treppe verlässt."""
    p0 = np.array(start_w[1:])
    d = np.array(richtung_w[1:])
    d = d / np.linalg.norm(d)
    drin = False
    for t in np.arange(0, 80, 0.05):
        q = Point(*(p0 + t * d))
        if prof.contains(q):
            drin = True
        elif drin:
            return t
    return None


def baue(ausgabe=True):
    global AKKU_FACH
    M = masse()
    prof = profil(M)
    # Schieber: wie weit bis außen, gemessen entlang +y im Modul (Welt: -U)
    start = m2w((SCHALTER_M, 55.3, SCHALTER_HOEHE))
    t_aus = strahl_aussen(prof, start, -U())
    M["schieber_aussen"] = 55.3 + t_aus
    ay0 = 22.0
    AKKU_FACH = (-AKKU[0] / 2 - 0.5 - 6.0, AKKU[0] / 2 + 0.5 - 6.0, ay0, ay0 + AKKU[1] + 1.0)
    if ausgabe:
        print(f"Treppe {BREITE:.0f} x {M['y_ende']:.0f} mm, mit Sockelplatte {BREITE + 2 * RAND:.0f} x {M['y_ende'] + 2 * RAND:.0f} mm, "
              f"Podest {M['H']:.1f} mm hoch, Schräge {WINKEL:.0f}°, {STUFEN} Stufen je {M['stufe_h']:.1f} mm")
        print(f"  Schieber: {t_aus:.1f} mm vom Schalter bis außen")
    tr = treppe(M)
    bo = boden(M)
    kappen = {n: kappe(n) for n in TASTEN}
    kappen_w = {n: ins_geraet(kappen[n].translate([x, y, 0])) for n, (x, y) in zip(TASTEN, tasten_m())}
    sc = schieber_m(M["schieber_aussen"])
    platine = ins_geraet(platine_m())
    bauteile = [(n, ins_geraet(b)) for n, b in bauteile_m()]
    akku = quader(AKKU_FACH[0] + 0.5, AKKU_FACH[1] - 0.5, AKKU_FACH[2] + 0.5, AKKU_FACH[3] - 0.5, BODEN, BODEN + AKKU[2])
    sx, sy = M["spk"]
    lautsprecher = zyl(SPK_D / 2, M["H"] - 3.0 - SPK_T, M["H"] - 3.0, sx, sy, seg=96)
    fx, fy = M["figur"]
    figur_fuss = zyl(FIGUR_R, M["H"], M["H"] + 14.0, fx, fy, seg=128)
    # USB-C-Stecker: Metall 8,4 x 2,6 und Griff 12,5 x 7 bis 26 mm vor der Buchse (im Modul entlang +y)
    stecker = summe([quader(USB_M - 4.2, USB_M + 4.2, 55.7 - 6.6, 55.7 + 6.6, 1.6 - 1.3, 1.6 + 1.3),
                     quader(USB_M - 6.25, USB_M + 6.25, 55.7 + 6.6, 55.7 + 32.0, 1.6 - 3.5, 1.6 + 3.5)])
    stecker = ins_geraet(stecker)
    return dict(M=M, treppe=tr, boden=bo, kappen=kappen, kappen_w=kappen_w, schieber=ins_geraet(sc), schieber_m=sc,
                platine=platine, bauteile=bauteile, akku=akku, lautsprecher=lautsprecher, figur_fuss=figur_fuss,
                stecker=stecker)


# ---------------------------------------------------------------- Prüfungen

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


def ohne_klickarme(tr, M):
    """Treppe ohne die federnden Arme (für die Prüfung beim Einsetzen)."""
    arme = []
    for seite in ("links", "rechts"):
        _, _, (x0, x1, y0, y1), aussen_dir = klick_arm(seite)
        arme.append(quader(x0 - (KLICK_UEBER + 0.31 if aussen_dir > 0 else 0.01), x1 + (KLICK_UEBER + 0.31 if aussen_dir < 0 else 0.01),
                           y0 - 0.01, y1 + 0.01, BODEN + 2.0, 200))
    return tr - summe(arme)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("ziel", nargs="?", default=str(HIER))
    a = ap.parse_args()
    ziel = Path(a.ziel)
    ziel.mkdir(parents=True, exist_ok=True)
    t = baue()
    M, tr, bo, sc = t["M"], t["treppe"], t["boden"], t["schieber"]
    platine, bauteile, akku = t["platine"], t["bauteile"], t["akku"]
    alle_kappen = summe(list(t["kappen_w"].values()))
    alle_bauteile = summe([b for _, b in bauteile])
    print("Prüfungen:")
    ok = True
    for n, m in [("Treppe", tr), ("Sockelplatte", bo), ("Schieber", t["schieber_m"])] + [(f"Kappe {k}", v) for k, v in t["kappen"].items()]:
        ok &= ein_stueck(n, m)
    ok &= pruefe("Platine gegen Treppe", platine, tr)
    for name, b in bauteile:
        ok &= pruefe(f"{name} gegen Treppe", b, tr)
    ok &= pruefe("Kappen gegen Treppe", alle_kappen, tr)
    ok &= pruefe("Kappen gegen Platine", alle_kappen, platine)
    for name, b in bauteile:
        ok &= pruefe(f"Kappen gegen {name}", alle_kappen, b)
    print(f"  {'ok ' if ANSCHLAG > TASTER_HUB + 0.2 else 'FEHLER'} Kappe: Taster löst nach {TASTER_HUB} mm aus, Kappe setzt nach {ANSCHLAG} mm auf")
    gedrueckt = summe([ins_geraet(t["kappen"][n].translate([x, y, -(ANSCHLAG - 0.05)])) for n, (x, y) in zip(TASTEN, tasten_m())])
    ok &= pruefe("gedrückte Kappen gegen Treppe", gedrueckt, tr)
    # Einsetzen: obere Kante in der Nut, unteres Ende um 0..9° von der Schräge weg gedreht
    frei = ohne_klickarme(tr, M)
    for grad in (2.0, 4.0, 5.0):
        drehpunkt = np.array([0, NUT_UNTEN, -PL_D - KLEMM])          # Kante der unteren Backe der Nut (im Modul)
        pl = summe([platine_m()] + [b for _, b in bauteile_m()])
        gedreht = pl.translate(list(-drehpunkt)).rotate([-grad, 0, 0]).translate(list(drehpunkt))
        ok &= pruefe(f"Platine beim Einhängen ({grad:.0f}° gekippt) gegen Treppe ohne Klick-Arme", ins_geraet(gedreht), frei)
    # Beim Einschwenken muss die Platine tief genug kommen, damit ihre Kante auf die Schräge des Hakens trifft
    z_haken_o, z_haken_u = -PL_D - 0.05, -PL_D - 2.4
    z_treffen = z_haken_o - KLICK_UEBER / (KLICK_UEBER + 0.31) * (z_haken_o - z_haken_u)
    noetig = math.degrees(math.asin(-z_treffen / (KLICK_Y[0] - NUT_UNTEN)))
    print(f"  {'ok ' if noetig < 5.0 else 'FEHLER'} Einschwenken: Kante trifft den Haken ab {noetig:.1f}° (geprüft bis 5°)")
    ok &= noetig < 5.0
    # Klick-Arme: weggebogen (KLICK_UEBER + 0,2 mm) stoßen sie nicht an die Wand
    for seite in ("links", "rechts"):
        arm, kopf, (x0, x1, y0, y1), aussen_dir = klick_arm(seite)
        oben = (arm + kopf) ^ quader(-999, 999, -999, 999, BODEN + 6.0, 999)
        gebogen = oben.translate([aussen_dir * (KLICK_UEBER + 0.2), 0, 0])
        rest = tr - quader(x0 - 0.01, x1 + 0.01, y0 - 0.01, y1 + 0.01, BODEN, 200) - (arm + kopf)
        ok &= pruefe(f"Klick-Halter {seite} weggebogen gegen Wand", gebogen, rest)
    ok &= pruefe("Sockelplatte gegen Treppe", bo, tr)
    ok &= pruefe("Akku gegen Sockelplatte", akku, bo)
    ok &= pruefe("Akku gegen Treppe", akku, tr)
    ok &= pruefe("Akku gegen Platine und Bauteile", akku, platine + alle_bauteile)
    ok &= pruefe("Lautsprecher gegen Treppe", t["lautsprecher"], tr)
    ok &= pruefe("Lautsprecher gegen Sockelplatte", t["lautsprecher"], bo)
    ok &= pruefe("Schieber gegen Treppe", sc, tr)
    ok &= pruefe("Schieber gegen Platine", sc, platine)
    ok &= pruefe("Schieber gegen Bauteile (ohne Schalter)", sc, summe([b for n, b in bauteile if "SW1" not in n]))
    for d in (-SCHIEBER_HUB / 2, SCHIEBER_HUB / 2):
        ok &= pruefe(f"Schieber verschoben um {d:+.2f} mm gegen Treppe", ins_geraet(t["schieber_m"].translate([d, 0, 0])), tr)
    ok &= pruefe("USB-C-Stecker (Griff 12,5 x 7, 26 mm lang) gegen Treppe", t["stecker"], tr)
    ok &= pruefe("USB-C-Stecker gegen Sockelplatte", t["stecker"], bo)
    ok &= pruefe("Fuß der Figur gegen Treppe", t["figur_fuss"], tr)
    fx, fy = M["figur"]
    unten = quader(-999, 999, -999, 999, M["H"] - 0.5, M["H"])
    ok &= pruefe("Fuß der Figur liegt ganz auf dem Podest (kein Loch, keine Fuge darunter)",
                 zyl(FIGUR_R, M["H"] - 0.5, M["H"], fx, fy, seg=128) - (tr ^ unten), Manifold.cube([1, 1, 1]).translate([999, 999, 999]))
    for x, y in schrauben(M):
        hals = zyl(2.4, BODEN, BODEN + 9.0, x, y) - zyl(1.3, BODEN - 1, BODEN + 10.0, x, y)
        v = (hals - tr).volume()
        print(f"  {'ok ' if v < 1 else 'FEHLER'} Schraube der Platte bei ({x:.0f}, {y:.0f}) sitzt in vollem Material: {v:.1f} mm³ Luft")
        ok &= v < 1

    dateien = {
        "treppe.stl": tr,                      # aufrecht, Unterseite aufs Bett
        "boden.stl": bo,
        "schieber.stl": t["schieber_m"],
    }
    for n, k in t["kappen"].items():
        dateien[f"kappe-{n}.stl"] = k.rotate([180, 0, 0])   # kopfüber, Symbol aufs Bett
    for n, m in dateien.items():
        lo = np.array(m.bounding_box()[:3])
        schreibe_stl(m.translate(list(-lo)), ziel / n)
    schreibe_stl(summe([tr, bo, sc] + list(t["kappen_w"].values())), ziel / "zusammengebaut-nur-ansehen.stl")
    print("geschrieben:", ", ".join(list(dateien) + ["zusammengebaut-nur-ansehen.stl"]))
    if not ok:
        print("Es gibt Fehler (siehe oben).")
        sys.exit(1)


if __name__ == "__main__":
    main()
