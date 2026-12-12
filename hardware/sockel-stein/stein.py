#!/usr/bin/env python3
"""Steinsockel fuer Ritter Kunibert, gebaut aus der Vorlage "Stone Display Base".

Vorlage: "Stone Display Base" von Erick Santiago Rueda Cruz (MakerWorld), Lizenz CC BY-NC.
Die Vorlage und alles, was dieses Skript daraus erzeugt, sind NICHT im Repo (Lizenz: nicht
kommerziell, Namensnennung). Das Skript liest die Vorlage aus einer Datei, die man angibt.

Was es macht (Wort des Betreibers, 12.12.2026, 15:32):
- Vorlage gleichmaessig vergroessern (SKALA) und aushoehlen.
- Je Seite eine Taste, schraeg in der Steinflaeche, mit gedrucktem Innengewinde.
- Abnehmbarer Boden: zwei Haken vorn, eine Schraube hinten.
- Klick-Halter mit Widerhaken fuer Tasten-Platine (Adafruit 5296) und Rechner
  (AtomS3 Lite auf Atomic SPK Base).
- Lautsprecher-Halter hinter einem Gitter vorn, Kerbe fuer das USB-Kabel hinten.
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
SKALA = 2.0            # 100 mm Vorlage -> 200 mm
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

# Tasten: Seite -> (Farbe, Richtung nach aussen)
TASTEN = {
    "gruen (Schild), vorn": (0.0, -1.0),
    "rot (Schwert), links": (-1.0, 0.0),
    "gelb (Laterne), rechts": (1.0, 0.0),
    "weiss (Erzaehltaste), hinten": (0.0, 1.0),
}

# Teile (gemessen 07.12.2026 vom Foto, +-3 mm; Herstellerangaben)
RECHNER = (24.0, 68.0, 18.0)     # mit Steckern an beiden Enden
PLATINE = (76.3, 21.5, 1.6)      # Adafruit 5296
PLATINE_OBEN = 13.0              # Bauteile auf der Platine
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


def aussen_r(m, z, richtung):
    """Abstand Mitte -> Steinoberflaeche entlang 'richtung' auf Hoehe z (Strahl von aussen)."""
    dx, dy = richtung
    hits = []
    for off in np.linspace(-SITZ_D / 2, SITZ_D / 2, 7):
        for dz in np.linspace(-SITZ_D / 2, SITZ_D / 2, 7):
            o = np.array([dx * 300 - dy * off, dy * 300 + dx * off, z + dz])
            loc, _, _ = m.ray.intersects_location([o], [[-dx, -dy, 0]], multiple_hits=False)
            if len(loc):
                hits.append((dz, np.dot(loc[0][:2], [dx, dy])))
    return np.array(hits)


def baue(vorlage, steigung, d_taste):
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
        hits = aussen_r(m, zc, (dx, dy))
        A = np.column_stack([hits[:, 0], np.ones(len(hits))])
        k, r0 = np.linalg.lstsq(A, hits[:, 1], rcond=None)[0]   # r = r0 + k*dz
        # Normale der Ebene r = r0 + k*dz (k<0: Schraege nach innen oben)
        n_aus = np.array([dx, dy, -k])
        n_aus /= np.linalg.norm(n_aus)
        # Sitz: 0,8 mm unter der tiefsten Stelle der Steinflaeche (versenkt, flach)
        rel = hits[:, 1] - (r0 + k * hits[:, 0])
        tief = rel.min() * math.cos(math.atan(-k))
        sitz = np.array([dx * r0, dy * r0, zc]) + n_aus * (tief - 0.8)
        achse = -n_aus
        T = frame(achse)
        # flache runde Auflage: aussen alles weg, innen Block mit Gewinde
        abzug.append(place(cyl(30, SITZ_D / 2), T, sitz - achse * 30))
        block = place(cyl(BOSS_L, BOSS_D / 2), T, sitz)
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
    # Haken: vorn bei x = +-45; Taschen in Kloetzen an der Vorderwand
    HAKEN_X = (-45.0, 45.0)
    klotz = []
    taschen = []
    haken = []
    for hx in HAKEN_X:
        y_w = vorn_innen + 4.0                       # innerer Rand des Absatzes
        k = cube(16, 7, 12, cx=False).translate([hx - 8, vorn_innen - 1, z_absatz + 4.0])
        # 45-Grad-Dach (Druck kopfueber)
        dach = mf.Manifold.batch_hull([cube(16, 7, 0.1, cx=False).translate([hx - 8, vorn_innen - 1, z_absatz + 16]),
                                       cube(16, 0.1, 0.1, cx=False).translate([hx - 8, vorn_innen - 1, z_absatz + 22.9])])
        klotz.append(k + dach)
        # Tasche: 2,4 tief (in y), 2,8 hoch, 15 breit
        taschen.append(cube(15.0, 2.6, 2.8, cx=False).translate([hx - 7.5, vorn_innen + 6.0 - 2.6 + 0.01, z_absatz + 9.0]))
        # Haken an der Platte: Steg innen vor dem Klotz, Nase nach vorn in die Tasche
        steg = cube(14, 2.2, 13.5, cx=False).translate([hx - 7, vorn_innen + 6.0 + 0.4, PLATTE - 0.01])
        nase = mf.Manifold.batch_hull([
            cube(14, 2.2, 2.2, cx=False).translate([hx - 7, vorn_innen + 6.0 + 0.4, z_absatz + 9.2]),
            cube(14, 0.1, 0.6, cx=False).translate([hx - 7, vorn_innen + 6.0 - 2.0, z_absatz + 9.3]),
        ])
        haken.append(steg + nase)
    zusatz += [ (k ^ aussen) for k in klotz]
    abzug += taschen

    # Schraubdom hinten links
    SCHRAUBE = (-50.0, hinten_innen - 8.0)
    dom = cyl(14, 6.0).translate([SCHRAUBE[0], SCHRAUBE[1], z_absatz - 0.01])
    dom_stuetze = mf.Manifold.batch_hull([cyl(0.1, 6.0).translate([SCHRAUBE[0], SCHRAUBE[1], z_absatz + 13.9]),
                                          cube(12, 0.1, 0.1).translate([SCHRAUBE[0], hinten_innen + 2, z_absatz + 13.9 + 10])])
    brücke = cube(12, 10, 14, cx=False).translate([SCHRAUBE[0] - 6, SCHRAUBE[1], z_absatz])
    zusatz.append((dom + dom_stuetze + brücke) ^ aussen)
    abzug.append(cyl(11, 1.25, seg=32).translate([SCHRAUBE[0], SCHRAUBE[1], z_absatz - 0.5]))

    # ---------------- Gitter vorn (im Fuss) und Lautsprecher-Halter
    y_g = vorn_innen
    gitter = []
    for i in range(-3, 4):
        for j in range(3):
            gitter.append(cyl(30, 1.6, seg=16).rotate([90, 0, 0]).translate([i * 4.2, y_g + 10, z_absatz + 7.5 + j * 4.0]))
    abzug.append(mf.Manifold.batch_boolean(gitter, mf.OpType.Add))
    # Halter: zwei Schienen links/rechts, Anschlag oben (45 Grad)
    lw, lt, lh = LAUTSPRECHER
    hal = []
    for sx in (-1, 1):
        x0 = sx * (lw / 2 + 0.4)
        sch_ = cube(2.0, lt + 2.6, lh + 6, cx=False).translate([x0 if sx > 0 else x0 - 2.0, vorn_innen - 1, z_absatz + 4.0])
        lippe = cube(2.5, 1.6, lh + 6, cx=False).translate([x0 - (2.5 if sx > 0 else 0) + (0 if sx > 0 else 0), vorn_innen + lt + 0.3, z_absatz + 4.0])
        hal += [sch_, lippe]
    deckel = mf.Manifold.batch_hull([cube(lw + 4.8, lt + 1.6, 0.1).translate([0, vorn_innen + (lt + 1.6) / 2 - 1, z_absatz + 4 + lh + 0.5]),
                                     cube(lw + 4.8, 0.1, 0.1).translate([0, vorn_innen - 1, z_absatz + 4 + lh + 0.5 + lt + 1.6])])
    halter = (mf.Manifold.batch_boolean(hal, mf.OpType.Add) + deckel) ^ aussen
    zusatz.append(halter)

    # ---------------- USB-Kerbe hinten rechts (unten offen)
    abzug.append(cube(13, 40, PLATTE + 7, cx=False).translate([40 - 6.5, hinten_innen - 10, -0.1]))

    # ---------------- Figur: zwei Loecher in der Decke
    for sx in (-1, 1):
        abzug.append(cyl(20, FIGUR_LOCH / 2, seg=24).translate([sx * FIGUR_ABSTAND / 2, 0, H - DECKE - 5]))

    schale = aussen - hohl
    schale = mf.Manifold.batch_boolean([schale] + zusatz, mf.OpType.Add)
    schale = schale - mf.Manifold.batch_boolean(abzug, mf.OpType.Add)

    # ---------------- Bodenplatte
    pl = mf.Manifold.extrude(cs_from_shapely(platte_form), PLATTE)
    # Spiel hinten 2,6 mm, damit die Haken einfahren: Platte hinten kuerzen
    pl = pl - cube(400, 50, 20, cx=False).translate([-200, hinten_innen - SPIEL - 2.6, -1])
    # Senkloch M3
    sx_, sy_ = SCHRAUBE
    pl = pl - (cyl(PLATTE + 2, 1.7, seg=32).translate([sx_, sy_, -1]) + cyl(1.75, 3.2, 1.6, seg=32).translate([sx_, sy_, -0.01]))
    # USB-Kerbe in der Platte
    pl = pl - cube(13, 40, 10, cx=False).translate([40 - 6.5, hinten_innen - 10, -1])
    pl = mf.Manifold.batch_boolean([pl] + haken, mf.OpType.Add)

    # Klick-Halter Rechner (vorn links, laengs) und Platine (Mitte, diagonal)
    halter_teile, freiraeume = klick_halter(vorn_innen)
    pl = mf.Manifold.batch_boolean([pl] + halter_teile, mf.OpType.Add)

    return dict(m=m, H=H, schale=schale, platte=pl, tasten=tasten, freiraeume=freiraeume,
                aussen=aussen, hohl=hohl, vorn_innen=vorn_innen, hinten_innen=hinten_innen, schraube=SCHRAUBE)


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


def klick_halter(vorn_innen):
    teile = []
    frei = {}
    # ---- Rechner: liegt flach, laengs in y, vorn links, Lautsprecher-Ende vorn
    bx, by, bz = RECHNER
    cx_, cy_ = -40.0, vorn_innen + 18 + by / 2
    S = 0.3
    # Boden-Rahmen
    rahmen = cube(bx + 2 * S + 3.6, by * 0.6, 1.2).translate([cx_, cy_, PLATTE + 0.6])
    rahmen = rahmen - cube(bx + 2 * S, by * 0.6 + 1, 3).translate([cx_, cy_, PLATTE + 1.5])
    teile.append(rahmen)
    # je Seite zwei Federarme, Nase greift ueber die Oberkante (z = PLATTE + bz)
    for sx in (-1, 1):
        for oy in (-14.0, 14.0):
            a = schnapp_arm(8.0, bz + 3.2, PLATTE + bz + 0.15, nach=1)
            # nach=+1 zeigt +y; drehen, damit die Nase zur Mitte des Rechners zeigt
            a = a.rotate([0, 0, 90 if sx > 0 else -90])
            teile.append(a.translate([cx_ + sx * (bx / 2 + S + 1.0), cy_ + oy, 0]))
    # Anschlaege an den Enden (3 mm niedrig, Stecker frei)
    for sy in (-1, 1):
        teile.append(cube(10, 2.0, 3).translate([cx_, cy_ + sy * (by / 2 + S + 1.0), PLATTE + 1.5]))
    frei["Rechner"] = (np.array([cx_ - bx / 2, cy_ - by / 2, PLATTE]), np.array([cx_ + bx / 2, cy_ + by / 2, PLATTE + bz]))

    # ---- Platine: auf vier Saeulen (10 mm), diagonal in der Mitte
    px, py, pz = PLATINE
    HOCH = 12.0
    w = -45.0                       # diagonal, vorn rechts in der Ecke
    mitte = (47.0, -47.0)
    pteile = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            pteile.append(cube(5, 5, HOCH, cx=False).translate([sx * (px / 2 - 2.5) - 2.5, sy * (py / 2 - 2.5) - 2.5, PLATTE - 0.01]))
    # Federarme an den Laengsseiten (2 je Seite), Nase ueber die Platinenkante
    for sy in (-1, 1):
        for ox in (-22.0, 22.0):
            a = schnapp_arm(8.0, HOCH + pz + 3.0, PLATTE + HOCH + pz + 0.15, nach=-sy, dicke=1.6, nase=1.0)
            pteile.append(a.translate([ox, sy * (py / 2 + 0.3 + 1.0), 0]))
    # Anschlaege an den Stirnseiten
    for sx in (-1, 1):
        pteile.append(cube(2.0, 8, HOCH + pz + 1.5, cx=False).translate([sx * (px / 2 + 0.3) - (0 if sx > 0 else 2.0), -4, PLATTE - 0.01]))
    pl = mf.Manifold.batch_boolean(pteile, mf.OpType.Add).rotate([0, 0, w]).translate([mitte[0], mitte[1], 0])
    teile.append(pl)
    frei["Platine"] = (px, py, PLATTE + HOCH, PLATTE + HOCH + pz + PLATINE_OBEN, w, mitte)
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
    r = baue(a.vorlage, a.steigung, a.gewinde_d)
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
        pickle.dump(dict(tasten=r["tasten"], frei=r["freiraeume"], H=r["H"], schraube=r["schraube"],
                         vorn_innen=r["vorn_innen"], hinten_innen=r["hinten_innen"]), f)


if __name__ == "__main__":
    main()
