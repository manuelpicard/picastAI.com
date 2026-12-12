#!/usr/bin/env python3
"""Steinsockel fuer Ritter Kunibert, gebaut aus der Vorlage "Stone Display Base".

Vorlage: "Stone Display Base" von Erick Santiago Rueda Cruz (MakerWorld), Lizenz CC BY-NC.
Die Vorlage und alles, was dieses Skript daraus erzeugt, sind NICHT im Repo (Lizenz: nicht
kommerziell, Namensnennung). Das Skript liest die Vorlage aus einer Datei, die man angibt.

Was es macht (Wort des Betreibers, 12.12.2026, 15:32):
- Vorlage gleichmaessig vergroessern (SKALA) und aushoehlen.
- Je Seite eine Taste, schraeg in der Steinflaeche, mit gedrucktem Innengewinde.
- Abnehmbarer Boden mit vier Schrauben in den Ecken (12.12.2026, 16:04).
- Klick-Halter mit Widerhaken fuer Tasten-Platine (Adafruit 5296) und Rechner
  (AtomS3 Lite auf Atomic SPK Base).
- Lautsprecher-Halter hinter einem Gitter vorn, daneben die Kerbe fuer das USB-Kabel.
- Oben vier eingelassene Symbole: Schild, Schwert, Laterne, Buch (mittig auf ihrer Seite).
- Vor jeder Taste ist der Stein frei; Rechner-Halter nach dem Aufbau des SPK (12.12.2026, 16:57/16:58).
- Gewinde-Probe zum Ausprobieren von Steigung und Durchmesser.

Koordinaten (Gebrauch): z oben, -y vorn (Kind), +y hinten. Druck: Oberteil kopfueber.

Aufruf:
  python3 stein.py VORLAGE.3mf AUSGABEORDNER [--steigung 2.0] [--gewinde-d 29.6]
"""
import argparse
import math
import os
import sys

import numpy as np
import trimesh
import manifold3d as mf
from shapely.geometry import Polygon, MultiPolygon, box as sbox
from shapely import affinity
from shapely.ops import unary_union

# ---------------------------------------------------------------- Mass
SKALA = 1.75           # 100 mm Vorlage -> 175 mm (kleinste Groesse, bei der alles passt; 12.12.2026, 17:30)
WAND = 3.0             # Wand des ausgehoehlten Steins
DECKE = 4.0            # Wand oben (unter der Figur)
PLATTE = 3.0           # Bodenplatte
SPIEL = 0.35           # Spalt Bodenplatte zur Wand
SITZ_D = 42.0          # flache Auflage um die Taste
BOSS_D = 50.0          # Gewinde-Block innen (groesser als die Auflage)
BOSS_L = 9.0           # Gewindelaenge (Wand bis ~20 mm erlaubt)
FIGUR_LOCH = 3.4       # zwei Schrauben M3 von innen in die Figur
FIGUR_ABSTAND = 30.0
SEG = 96
VERSATZ = 18.0         # Tasten seitlich versetzt (Windrad), damit sie sich in der Mitte ausweichen
DOM_R = 5.5            # Schraubdom
USB_B, USB_H = 13.0, 7.0   # Kerbe fuer das USB-C-Kabel
USB_X = 20.0           # vorn, links neben dem Lautsprecher
LS_X = 44.0            # Lautsprecher vorn rechts
LS_Y = -73.2           # Innenwand an dieser Stelle (aus der Platzsuche)
OHNE_TECHNIK = False   # nur fuer die Platzsuche

# Tasten: Seite -> (Farbe, Richtung nach aussen)
TASTEN = {
    "gruen (Schild), vorn": (0.0, -1.0),
    "rot (Schwert), links": (-1.0, 0.0),
    "gelb (Laterne), rechts": (1.0, 0.0),
    "weiss (Erzaehltaste), hinten": (0.0, 1.0),
}

# Teile (gemessen 07.12.2026 vom Foto, +-3 mm; Herstellerangaben)
RECHNER = (24.0, 48.0, 18.0)     # AtomS3 Lite auf SPK Base (Herstellerangabe 24 x 48 x 18)
STECKER_VORN = 26.0              # Platz vor dem USB-Ende fuer USB-C- und Grove-Stecker samt Kabelbogen
PLATINE = (76.3, 21.5, 1.6)      # Adafruit 5296
PLATINE_OBEN = 13.0              # Hoehe mit Bauteilen (Herstellerangabe 76,3 x 21,5 x 13)
PLATINE_HOCH = 4.0               # Saeulen unter der Platine
RECHNER_PLATZ = (46.0, -34.0, 180.0)   # vorn rechts, laengs; AtomS3-Ende (USB-C, Grove) zeigt nach hinten
PLATINE_PLATZ = (-32.0, -54.0, 0.0)    # vorn links
LAUTSPRECHER = (25.0, 8.0, 11.0) # breit, tief, hoch; Oeffnung zur Wand


def cs_from_shapely(g):
    polys = []
    geoms = g.geoms if isinstance(g, MultiPolygon) else [g]
    from shapely.geometry.polygon import orient
    for p in geoms:
        if p.is_empty or p.geom_type != "Polygon":
            continue
        p = orient(p, 1.0)
        polys.append(np.array(p.exterior.coords[:-1]))
        for i in p.interiors:
            polys.append(np.array(i.coords[:-1]))
    return mf.CrossSection(polys)


def to_manifold(m):
    return mf.Manifold(mf.Mesh(vert_properties=np.asarray(m.vertices, np.float32),
                               tri_verts=np.asarray(m.faces, np.uint32)))


def to_trimesh(M):
    g = M.to_mesh()
    return trimesh.Trimesh(np.asarray(g.vert_properties)[:, :3], np.asarray(g.tri_verts), process=False)


def frame(axis):
    """Matrix, die die z-Achse auf 'axis' dreht (4x4)."""
    a = np.asarray(axis, float)
    a /= np.linalg.norm(a)
    z = np.array([0, 0, 1.0])
    v = np.cross(z, a)
    c = float(np.dot(z, a))
    if np.linalg.norm(v) < 1e-9:
        R = np.eye(3) if c > 0 else np.diag([1, -1, -1.0])
    else:
        vx = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
        R = np.eye(3) + vx + vx @ vx * (1 / (1 + c))
    T = np.eye(4)
    T[:3, :3] = R
    return T


def place(M, T, origin):
    A = T.copy()
    A[:3, 3] = origin
    return M.transform(A[:3, :])


def cyl(h, r, r2=None, seg=SEG):
    return mf.Manifold.cylinder(h, r, r if r2 is None else r2, seg)


def cube(x, y, z, cx=True):
    return mf.Manifold.cube([x, y, z], cx)


# ---------------------------------------------------------------- Gewinde
def gewinde_zaehne(r_gross, steigung, laenge, tiefe_anteil=0.45, seg_pro_gang=72):
    """Innengewinde-Zaehne als Wendel (zeigen nach innen), Achse z, von z=0 bis laenge.
    Profil 60 Grad, Spitze abgeflacht. Wird in eine Bohrung mit Radius r_gross gesetzt."""
    P = steigung
    h = tiefe_anteil * P
    krone = 0.15 * P
    fuss = krone + 2 * h * math.tan(math.radians(30))
    r_in = r_gross - h
    r_aus = r_gross + 0.3   # ueberlappt in die Wand
    prof = [(r_aus, -fuss / 2), (r_in, -krone / 2), (r_in, krone / 2), (r_aus, fuss / 2)]
    gaenge = laenge / P + 2
    n = int(gaenge * seg_pro_gang)
    verts = []
    for i in range(n + 1):
        t = i / seg_pro_gang * 2 * math.pi
        z0 = -P + i / seg_pro_gang * P
        c, s = math.cos(t), math.sin(t)
        for r, dz in prof:
            verts.append((r * c, r * s, z0 + dz))
    verts = np.array(verts)
    faces = []
    k = len(prof)
    for i in range(n):
        a, b = i * k, (i + 1) * k
        for j in range(k):
            j2 = (j + 1) % k
            faces.append((a + j, b + j, b + j2))
            faces.append((a + j, b + j2, a + j2))
    faces.append((0, 1, 2)); faces.append((0, 2, 3))
    e = n * k
    faces.append((e, e + 2, e + 1)); faces.append((e, e + 3, e + 2))
    tm = trimesh.Trimesh(verts, np.array(faces), process=True)
    if tm.volume < 0:
        tm.invert()
    M = to_manifold(tm)
    return M ^ cyl(laenge, r_aus + 1, seg=SEG)


def gewindeloch(steigung, d_taste, laenge):
    """Werkzeug zum Abziehen: Bohrung minus Zaehne, Achse z, z=0..laenge (+Fasen)."""
    r_gross = d_taste / 2 + 0.3
    bohr = cyl(laenge + 2, r_gross, seg=SEG).translate([0, 0, -1])
    zaehne = gewinde_zaehne(r_gross, steigung, laenge)
    fase = cyl(1.2, r_gross + 1.0, r_gross - 0.2).translate([0, 0, -0.01])
    return (bohr - zaehne) + fase


# ---------------------------------------------------------------- Sockel
def lade_vorlage(pfad):
    m = trimesh.load(pfad, force="mesh")
    b = m.bounds
    m.apply_translation([-(b[0, 0] + b[1, 0]) / 2, -(b[0, 1] + b[1, 1]) / 2, -b[0, 2]])
    m.apply_scale(SKALA)
    return m


def schnitte(m, schritt=1.0):
    H = m.bounds[1, 2]
    zs = np.arange(0.0, H + 1e-6, schritt)
    out = []
    for z in zs:
        zz = min(max(z, 0.05), H - 0.05)
        s = m.section(plane_origin=[0, 0, zz], plane_normal=[0, 0, 1])
        P2, T = s.to_2D()
        # to_2D kann drehen/verschieben: zurueck in Weltkoordinaten
        polys = []
        for p in P2.polygons_full:
            c = np.array(p.exterior.coords)
            c3 = trimesh.transform_points(np.column_stack([c, np.zeros(len(c))]), T)
            polys.append(Polygon(c3[:, :2]).buffer(0))
        out.append((z, unary_union(polys)))
    return out, H


def innenform(sch, H):
    """Hohlraum: jede 1-mm-Scheibe = Schnitt oben und unten, um WAND verkleinert."""
    teile = []
    oben = H - DECKE
    for (z0, p0), (z1, p1) in zip(sch[:-1], sch[1:]):
        if z0 >= oben:
            break
        z1c = min(z1, oben)
        g = p0.intersection(p1).buffer(-WAND, join_style=1).simplify(0.2)
        if g.is_empty:
            continue
        teile.append(mf.Manifold.extrude(cs_from_shapely(g), z1c - z0 + 0.02).translate([0, 0, z0 - 0.01]))
    return mf.Manifold.batch_boolean(teile, mf.OpType.Add)


def wand_innen(sch, z, richtung, breite=10.0):
    """Abstand Mitte -> Innenwand entlang 'richtung' (Minimum ueber +-breite/2)."""
    idx = int(round(z))
    p = sch[idx][1].buffer(-WAND, join_style=1)
    dx, dy = richtung
    best = 1e9
    for off in np.linspace(-breite / 2, breite / 2, 5):
        ox, oy = -dy * off, dx * off
        for r in np.arange(0, 200, 0.25):
            from shapely.geometry import Point
            if not p.contains(Point(ox + dx * r, oy + dy * r)):
                best = min(best, r)
                break
    return best


def aussen_r(m, z, richtung, versatz=0.0):
    """Abstand Mitte -> Steinoberflaeche entlang 'richtung' auf Hoehe z (Strahl von aussen)."""
    dx, dy = richtung
    hits = []
    for off in np.linspace(-SITZ_D / 2, SITZ_D / 2, 7):
        for dz in np.linspace(-SITZ_D / 2, SITZ_D / 2, 7):
            o = np.array([dx * 300 - dy * (off + versatz), dy * 300 + dx * (off + versatz), z + dz])
            loc, _, _ = m.ray.intersects_location([o], [[-dx, -dy, 0]], multiple_hits=False)
            if len(loc):
                hits.append((dz, np.dot(loc[0][:2], [dx, dy])))
    return np.array(hits)


# ---------------------------------------------------------------- Symbole oben (Wort des Betreibers 12.12.2026, 16:38)
SYMBOL_TIEFE = 1.2
SYMBOL_ABSTAND = 41.0     # Mitte des Symbols vom Mittelpunkt (Figur braucht r 28)
SYMBOL_GROESSE = 22.0     # Hoehe des Symbols


def _ring(p, w):
    return p.difference(p.buffer(-w, join_style=2))


def symbol(name):
    """Umriss in shapely, Hoehe rund 24 mm, 'oben' = +y, Mitte bei (0, 0)."""
    from shapely.geometry import Polygon as P, Point, box as b, LineString
    if name == "schwert":
        klinge = P([(-2, 0.5), (2, 0.5), (2, 10), (0, 13), (-2, 10)])
        g = unary_union([klinge, b(-7, -1.5, 7, 0.5), b(-1.5, -7.5, 1.5, -1.5), Point(0, -9).buffer(2.3)])
        g = g.difference(b(-0.35, 0.5, 0.35, 9.5))        # Hohlkehle bleibt stehen
    elif name == "schild":
        pts = [(-9, 11), (9, 11), (9, 2)]
        for t in np.linspace(0, 1, 12)[1:]:
            pts.append((9 * (1 - t ** 1.6) ** 0.8, 2 - 13 * t))
        pts += [(-x, y) for x, y in reversed(pts[2:-1])] + [(-9, 2)]
        aussen = P(pts).buffer(0)
        g = unary_union([_ring(aussen, 2.0), b(-1, -9, 1, 9), b(-7, 3.5, 7, 5.5)]).intersection(aussen)
    elif name == "laterne":
        koerper = b(-5.5, -6, 5.5, 6)
        flamme = unary_union([Point(0, -1.5).buffer(2.0), P([(-1.8, -0.8), (1.8, -0.8), (0, 4)])])
        g = unary_union([_ring(koerper, 1.6), b(-0.6, -6, 0.6, -3.5),
                         P([(-7.5, 6), (7.5, 6), (4, 8.5), (-4, 8.5)]),
                         _ring(Point(0, 10.5).buffer(2.6), 1.2),
                         P([(-7, -8.5), (7, -8.5), (5.5, -6), (-5.5, -6)]), flamme])
    elif name == "buch":
        links = P([(-12, -7), (-1, -9), (-1, 8), (-12, 10)])
        rechts = P([(x * -1, y) for x, y in links.exterior.coords])
        teile = [_ring(links, 1.5), _ring(rechts, 1.5), b(-0.6, -9, 0.6, 8)]
        for k in range(4):
            y = 4.5 - k * 3.2
            teile.append(LineString([(-9.5, y + 0.4), (-3.5, y - 0.6)]).buffer(0.55))
            teile.append(LineString([(3.5, y - 0.6), (9.5, y + 0.4)]).buffer(0.55))
        g = unary_union(teile)
    else:
        raise ValueError(name)
    x0, y0, x1, y1 = g.bounds
    f = SYMBOL_GROESSE / max(y1 - y0, x1 - x0)
    g = affinity.scale(g, f, f, origin=((x0 + x1) / 2, (y0 + y1) / 2))
    return affinity.translate(g, -(x0 + x1) / 2, -(y0 + y1) / 2)


SYMBOLE = {   # Seite (nach aussen) -> Symbol
    (0.0, -1.0): "schild",
    (-1.0, 0.0): "schwert",
    (1.0, 0.0): "laterne",
    (0.0, 1.0): "buch",
}


def symbole_oben(H):
    teile = []
    for (dx, dy), name in SYMBOLE.items():
        g = symbol(name)
        # 'oben' des Symbols zeigt zur Mitte: Kind steht an seiner Taste und liest es richtig
        winkel = math.degrees(math.atan2(-dy, -dx)) - 90
        g = affinity.rotate(g, winkel, origin=(0, 0))
        # mittig auf der Seite (Wort des Betreibers 12.12.2026, 16:45), nicht ueber der versetzten Taste
        g = affinity.translate(g, dx * SYMBOL_ABSTAND, dy * SYMBOL_ABSTAND)
        teile.append(mf.Manifold.extrude(cs_from_shapely(g), SYMBOL_TIEFE + 5).translate([0, 0, H - SYMBOL_TIEFE]))
    return mf.Manifold.batch_boolean(teile, mf.OpType.Add)


def baue(vorlage, steigung, d_taste, rechner, platine):
    m = lade_vorlage(vorlage)
    aussen = to_manifold(m)
    sch, H = schnitte(m)
    hohl = innenform(sch, H)
    print(f"Vorlage {m.extents.round(1)} mm nach Skalierung, Hoehe {H:.1f}")

    # ---------------- Tasten
    tasten = []      # (name, sitzpunkt, achse nach innen)
    zusatz = []      # Material, das dazukommt (im Stein)
    abzug = []       # was weggeschnitten wird
    for name, (dx, dy) in TASTEN.items():
        # Flaeche: Mittelhoehe der Schraege fitten
        zc = 27.0 * SKALA
        hits = aussen_r(m, zc, (dx, dy), VERSATZ)
        A = np.column_stack([hits[:, 0], np.ones(len(hits))])
        k, r0 = np.linalg.lstsq(A, hits[:, 1], rcond=None)[0]   # r = r0 + k*dz
        # Normale der Ebene r = r0 + k*dz (k<0: Schraege nach innen oben)
        n_aus = np.array([dx, dy, -k])
        n_aus /= np.linalg.norm(n_aus)
        # Sitz: 0,8 mm unter der tiefsten Stelle der Steinflaeche (versenkt, flach)
        rel = hits[:, 1] - (r0 + k * hits[:, 0])
        tief = rel.min() * math.cos(math.atan(-k))
        sitz = np.array([dx * r0 - dy * VERSATZ, dy * r0 + dx * VERSATZ, zc]) + n_aus * (tief - 0.8)
        achse = -n_aus
        T = frame(achse)
        # flache runde Auflage: aussen alles weg, innen Block mit Gewinde
        # Platz vor der Taste: Auflage Ø42 (3 mm) und Freiraum Ø38 fuer Kragen und Kappe (25 mm nach aussen),
        # aber nicht in die Deckplatte schneiden
        frei_vorn = place(cyl(3, SITZ_D / 2), T, sitz - achse * 3) + place(cyl(25, 19.0), T, sitz - achse * 25)
        abzug.append(frei_vorn ^ cube(400, 400, 40.0 * SKALA, cx=False).translate([-200, -200, -1]))
        # Block reicht nach aussen bis in den Stein (sonst Spalt zwischen Wand und Block)
        block = place(cyl(BOSS_L + 15, BOSS_D / 2), T, sitz - achse * 15)
        # 45-Grad-Stuetze (Druck kopfueber): Block nach oben (Gebrauch) verlaengern
        stuetze = mf.Manifold.batch_hull([block, block.translate([0, 0, BOSS_D * 0.9])])
        zusatz.append((block + stuetze) ^ aussen)
        loch = place(gewindeloch(steigung, d_taste, BOSS_L + 2.5), T, sitz - achse * 0.5)
        abzug.append(loch)
        tasten.append((name, sitz, achse))
        print(f"Taste {name}: Sitz {sitz.round(1)}, Neigung {math.degrees(math.asin(-achse[2])):.0f} Grad")

    # ---------------- Boden: Absatz, Haken-Taschen, Schraubdom
    z_absatz = PLATTE                      # Platte liegt von 0 bis PLATTE
    p_fuss = sch[2][1].intersection(sch[0][1]).intersection(sch[int(PLATTE) + 2][1])
    aussparung = p_fuss.buffer(-WAND, join_style=2).simplify(0.3)
    # Platte = Aussparung minus Spiel; vereinfachen zu einem glatten Vieleck
    platte_form = aussparung.buffer(-SPIEL, join_style=2)
    # Absatz: innerer Rand 4 mm breit, darueber 45 Grad
    absatz = []
    for i in range(5):
        g = aussparung.buffer(-(4.0 - i), join_style=2)
        absatz.append(mf.Manifold.extrude(cs_from_shapely(g), 1.0).translate([0, 0, z_absatz + i]))
    ring = mf.Manifold.extrude(cs_from_shapely(aussparung), 5.0).translate([0, 0, z_absatz]) - \
        mf.Manifold.batch_boolean(absatz, mf.OpType.Add)
    zusatz.append(ring)
    # Aussparung unten offen
    abzug.append(mf.Manifold.extrude(cs_from_shapely(aussparung), z_absatz + 0.01).translate([0, 0, -0.01]))

    vorn_innen = aussparung.bounds[1]   # ymin der Aussparung
    hinten_innen = aussparung.bounds[3]
    # Schraubdome in den vier Ecken (Schrauben M3 x 10 mit Senkkopf von unten)
    schrauben = []
    innen_frei = aussparung.buffer(-1.0, join_style=2)
    from shapely.geometry import Point
    for dx, dy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        d = np.array([dx, dy]) / math.sqrt(2)
        t_best = None
        for t in np.arange(40, 200, 0.5):
            if innen_frei.contains(Point(*(d * t)).buffer(DOM_R)):
                t_best = t
            elif t_best is not None:
                break
        p = d * t_best
        schrauben.append((float(p[0]), float(p[1])))
        dom = mf.Manifold.batch_hull([cyl(12, DOM_R).translate([p[0], p[1], z_absatz - 0.01]),
                                      cyl(24, DOM_R).translate([p[0] + d[0] * 12, p[1] + d[1] * 12, z_absatz - 0.01])])
        zusatz.append(dom ^ aussen)
        abzug.append(cyl(11, 1.25, seg=32).translate([p[0], p[1], z_absatz - 0.5]))

    # ---------------- Gitter vorn (im Fuss) und Lautsprecher-Halter (bei LS_X, an der Wand bei LS_Y)
    y_g = LS_Y
    gitter = []
    ls_teile = []
    for i in range(-3, 4):
        for j in range(3):
            gitter.append(cyl(30, 1.6, seg=16).rotate([90, 0, 0]).translate([LS_X + i * 4.2, y_g + 10, z_absatz + 7.5 + j * 4.0]))
    if not OHNE_TECHNIK:
        abzug.append(mf.Manifold.batch_boolean(gitter, mf.OpType.Add))
    # Halter: zwei Schienen links/rechts (reichen bis in die Wand), Lippe innen, Anschlag oben (45 Grad)
    lw, lt, lh = LAUTSPRECHER
    hal = []
    for sx in (-1, 1):
        x0 = sx * (lw / 2 + 0.4)
        lang = LS_Y + lt + 2.6 - (vorn_innen - 1)
        sch_ = cube(2.0, lang, lh + 6, cx=False).translate([x0 if sx > 0 else x0 - 2.0, vorn_innen - 1, z_absatz + 4.0])
        lippe = cube(2.5, 1.6, lh + 6, cx=False).translate([x0 - (2.5 if sx > 0 else 0), LS_Y + lt + 0.3, z_absatz + 4.0])
        hal += [sch_, lippe]
    deckel = mf.Manifold.batch_hull([cube(lw + 4.8, LS_Y + lt + 1.6 - (vorn_innen - 1), 0.1, cx=False).translate([-(lw + 4.8) / 2, vorn_innen - 1, z_absatz + 4 + lh + 0.5]),
                                     cube(lw + 4.8, 0.1, 0.1, cx=False).translate([-(lw + 4.8) / 2, vorn_innen - 1, z_absatz + 4 + lh + 0.5 + lt + 1.6])])
    halter = ((mf.Manifold.batch_boolean(hal, mf.OpType.Add) + deckel).translate([LS_X, 0, 0])) ^ aussen
    if not OHNE_TECHNIK:
        zusatz.append(halter)

    # ---------------- USB-Kerbe vorn, vor dem USB-Ende des Rechners (unten offen)
    if not OHNE_TECHNIK:
      abzug.append(cube(USB_B, 40, PLATTE + USB_H, cx=False).translate([USB_X - USB_B / 2, vorn_innen - 30, -0.1]))

    # ---------------- Figur: zwei Loecher in der Decke
    for sx in (-1, 1):
        abzug.append(cyl(20, FIGUR_LOCH / 2, seg=24).translate([sx * FIGUR_ABSTAND / 2, 0, H - DECKE - 5]))

    abzug.append(symbole_oben(H))
    schale = aussen - hohl
    schale = mf.Manifold.batch_boolean([schale] + zusatz, mf.OpType.Add)
    schale = schale - mf.Manifold.batch_boolean(abzug, mf.OpType.Add)

    # ---------------- Bodenplatte
    pl = mf.Manifold.extrude(cs_from_shapely(platte_form), PLATTE)
    # vier Senkloecher M3
    for sx_, sy_ in schrauben:
        pl = pl - (cyl(PLATTE + 2, 1.7, seg=32).translate([sx_, sy_, -1]) + cyl(1.75, 3.2, 1.6, seg=32).translate([sx_, sy_, -0.01]))
    # USB-Kerbe in der Platte
    pl = pl - cube(USB_B, 40, 10, cx=False).translate([USB_X - USB_B / 2, vorn_innen - 30, -1])

    # Klick-Halter Rechner und Platine
    halter_teile, freiraeume = klick_halter(vorn_innen, rechner, platine)
    pl = mf.Manifold.batch_boolean([pl] + halter_teile, mf.OpType.Add)

    return dict(m=m, H=H, schale=schale, platte=pl, tasten=tasten, freiraeume=freiraeume,
                aussen=aussen, hohl=hohl, vorn_innen=vorn_innen, hinten_innen=hinten_innen, schrauben=schrauben)


def schnapp_arm(laenge_x, hoehe, griff_z, nach, dicke=2.0, nase=1.2):
    """Federarm mit Widerhaken. Steht auf z=PLATTE, Breite laenge_x (x), Dicke in y.
    'nach' = +1: Nase zeigt nach +y. griff_z: Hoehe der Unterkante der Nase."""
    arm = cube(laenge_x, dicke, hoehe, cx=False).translate([-laenge_x / 2, -dicke / 2, PLATTE - 0.01])
    # Nase: unten waagrecht (haelt), oben 45 Grad (Einfuehrung)
    y0 = nach * dicke / 2
    n = mf.Manifold.batch_hull([
        cube(laenge_x, 0.1, nase + 1.4, cx=False).translate([-laenge_x / 2, y0 - (0.1 if nach < 0 else 0), griff_z]),
        cube(laenge_x, 0.1, 0.4, cx=False).translate([-laenge_x / 2, y0 + nach * nase - (0.1 if nach < 0 else 0), griff_z]),
    ])
    return arm + n


def klick_halter(vorn_innen, rechner, platine):
    """rechner = (x, y, Drehung), platine = (x, y, Drehung). Drehung 0: Laengsseite in y (Rechner) bzw. x (Platine)."""
    teile = []
    frei = {}
    # ---- Rechner (AtomS3 Lite auf SPK Base), liegt flach, laengs in y.
    # Lokal: AtomS3 sitzt am Ende -y; dort zeigen USB-C und die weisse Grove-Buchse nach aussen
    # (Aufbau 07.12.2026: "USB-C zeigt nach aussen", Kabel 4528 "in die weisse Buchse unter dem USB-C").
    # Darum dieses Ende ganz frei (Stecker), Federarme nur am AtomS3 (Nase ueber dessen Oberkante),
    # am anderen Ende nur zwei niedrige Fuehrungen und ein Anschlag. Alle Seiten bleiben sonst offen
    # (Kartenschlitz, Lautsprecherstecker, Kopfhoererbuchse der SPK Base: Lage offen).
    bx, by, bz = RECHNER
    S = 0.3
    rt = []
    y_atom = -by / 2 + 12.0
    for sx in (-1, 1):
        arm = schnapp_arm(8.0, bz + 3.2, PLATTE + bz + 0.15, nach=1, dicke=1.6, nase=1.0)
        arm = arm.rotate([0, 0, 90 if sx > 0 else -90])
        rt.append(arm.translate([sx * (bx / 2 + S + 0.8), y_atom, 0]))
        rt.append(cube(1.6, 6, 6).translate([sx * (bx / 2 + S + 0.8), by / 2 - 6, PLATTE + 3]))
    rt.append(cube(8, 1.6, 3).translate([0, by / 2 + S + 0.8, PLATTE + 1.5]))
    teile.append(mf.Manifold.batch_boolean(rt, mf.OpType.Add).rotate([0, 0, rechner[2]]).translate([rechner[0], rechner[1], 0]))
    frei["Rechner"] = ((bx, by), PLATTE, PLATTE + bz, rechner[2], (rechner[0], rechner[1]))

    # ---- Platine 5296 auf vier Saeulen, flach
    px, py, pz = PLATINE
    pteile = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            pteile.append(cube(5, 5, PLATINE_HOCH, cx=False).translate([sx * (px / 2 - 2.5) - 2.5, sy * (py / 2 - 2.5) - 2.5, PLATTE - 0.01]))
    # Federarme an den Laengsseiten (2 je Seite), Nase ueber die Platinenkante
    for sy in (-1, 1):
        for ox in (-22.0, 22.0):
            # PLA+ (Wort des Betreibers 12.12.2026, 16:37): kurze Arme duenn und mit kleiner Nase, Dehnung rund 1 %
            arm = schnapp_arm(10.0, PLATINE_HOCH + pz + 2.4, PLATTE + PLATINE_HOCH + pz + 0.15, nach=-sy, dicke=1.0, nase=0.6)
            pteile.append(arm.translate([ox, sy * (py / 2 + 0.3 + 0.5), 0]))
    # Anschlaege an den Stirnseiten
    for sx in (-1, 1):
        pteile.append(cube(2.0, 8, PLATINE_HOCH + pz + 1.5, cx=False).translate([sx * (px / 2 + 0.3) - (0 if sx > 0 else 2.0), -4, PLATTE - 0.01]))
    teile.append(mf.Manifold.batch_boolean(pteile, mf.OpType.Add).rotate([0, 0, platine[2]]).translate([platine[0], platine[1], 0]))
    frei["Platine"] = ((px, py), PLATTE + PLATINE_HOCH, PLATTE + PLATINE_HOCH + PLATINE_OBEN, platine[2], (platine[0], platine[1]))
    return teile, frei


# ---------------------------------------------------------------- Probe
def gewinde_probe(steigungen=(1.5, 2.0, 2.5, 3.0), durchmesser=(29.0, 29.8)):
    """Platte mit 8 Gewinderingen: Spalten = Steigung, Reihen = Durchmesser.
    Abgeschraegte Ecke = oben links (Steigung 1,5, Durchmesser 29,0)."""
    teile = []
    loecher = []
    for i, P in enumerate(steigungen):
        for j, D in enumerate(durchmesser):
            x, y = i * 42.0, -j * 42.0
            teile.append(cyl(BOSS_L, 19.0).translate([x, y, 0]))
            loecher.append(gewindeloch(P, D, BOSS_L + 1.0).translate([x, y, -0.5]))
            # Markierung: Anzahl Punkte = Spalte (Steigung), Strich unten = Reihe 2
            for k in range(i + 1):
                teile.append(cyl(1.2, 1.2, seg=16).translate([x - 12 + k * 3.2, y + 21.0, 1.99]))
    steg = cube(3 * 42.0 + 46, 42.0 + 46, 2.0, cx=False).translate([-23, -42.0 - 23, 0])
    M = mf.Manifold.batch_boolean(teile + [steg], mf.OpType.Add)
    ecke = cube(14, 14, 30).rotate([0, 0, 45]).translate([-23, 23, 0])
    M = M - mf.Manifold.batch_boolean(loecher + [ecke], mf.OpType.Add)
    return M


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("vorlage")
    ap.add_argument("ausgabe")
    ap.add_argument("--steigung", type=float, default=2.0)
    ap.add_argument("--gewinde-d", type=float, default=29.6)
    a = ap.parse_args()
    os.makedirs(a.ausgabe, exist_ok=True)
    r = baue(a.vorlage, a.steigung, a.gewinde_d, RECHNER_PLATZ, PLATINE_PLATZ)
    import pickle
    for name, M in (("oberteil", r["schale"]), ("boden", r["platte"])):
        t = to_trimesh(M)
        teile = t.split(only_watertight=False)
        t = max(teile, key=lambda p: abs(p.volume))   # Splitter ohne Volumen weg
        t.export(os.path.join(a.ausgabe, f"stein-{name}.stl"))
        print(name, "Teile", len(M.decompose()), "Volumen cm3", round(M.volume() / 1000, 1),
              "Masse", t.extents.round(1))
    probe = gewinde_probe()
    to_trimesh(probe).export(os.path.join(a.ausgabe, "gewinde-probe.stl"))
    with open(os.path.join(a.ausgabe, "info.pkl"), "wb") as f:
        pickle.dump(dict(tasten=r["tasten"], frei=r["freiraeume"], H=r["H"], schrauben=r["schrauben"],
                         vorn_innen=r["vorn_innen"], hinten_innen=r["hinten_innen"]), f)


if __name__ == "__main__":
    main()
