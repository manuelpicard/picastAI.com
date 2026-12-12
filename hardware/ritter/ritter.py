#!/usr/bin/env python3
"""Ritter Kunibert als eigene Druckfigur: kleiner Ritter mit großem Helm, Schwert, rundem Schild, auf einem Steinsockel mit Laterne.

Angelehnt an die Form des Meshy-Modells „Valiant Little Knight“ (CC0), aber selbst gebaut aus einfachen Körpern:
ohne Feder am Helm, ohne Umhang, mit einem echten Schwert. Auf das Wort des Betreibers (12.12.2026, 14:08).

Gedruckt wird in einer Farbe ohne AMS (Bambu Lab). Alles, was man sehen soll, ist darum Form, nicht Farbe.

Aufruf:  python3 hardware/ritter/ritter.py [Zielordner]          (mit Helm)
         python3 hardware/ritter/ritter.py --haare [Zielordner]  (ohne Helm, mit Haaren; Ziel sonst haare/)
Braucht: pip install manifold3d numpy
Schreibt: ritter.stl (Steinsockel mit Laterne und Ritter, ein Stück, stehend drucken), schwert.stl (flach),
          schild.stl (Vorderseite nach oben), zusammengebaut-nur-ansehen.stl (nicht drucken)
und prüft: jedes Teil ein geschlossener Körper aus einem Stück, Schwert und Schild stoßen nirgends an,
die Standfläche bleibt im Kreis von 56 mm, die Figur ist 15 bis 18 cm hoch.

Koordinaten: z nach oben, die Figur schaut nach -y (zum Kind). Ihre rechte Hand (Schwert) liegt bei -x.
"""
import math
import struct
import sys
from pathlib import Path

import numpy as np
from manifold3d import CrossSection, Manifold

SEG = 48
SPIEL = 0.3            # Spiel je Seite für Steckteile (mm)
SOCKEL_R = 28.0        # Steinsockel: Kreis von 56 mm (Platz für die Fühlringe, hardware/sockel-rund/README.md)
SOCKEL_H = 14.0
SCHRAUB_ABSTAND = 30.0  # zwei Löcher für M3 von unten, wie die Deckplatte des runden Sockels
SCHRAUB_LOCH = 2.5
SCHRAUB_TIEFE = 10.0
GRIFF_D = 7.0          # Griff des Schwerts; die Faust hat ein Loch GRIFF_D + 2 * SPIEL
ZAPFEN_D = 6.0         # Zapfen an der linken Faust für den Schild


# ---------------------------------------------------------------- Bausteine

def kugel(r, p, s=(1, 1, 1), seg=SEG):
    return Manifold.sphere(r, seg).scale(s).translate(p)


def kapsel(a, b, ra, rb=None, seg=32):
    """Glatter Körper zwischen zwei Kugeln (Arm, Bein)."""
    rb = ra if rb is None else rb
    return Manifold.batch_hull([Manifold.sphere(ra, seg).translate(a), Manifold.sphere(rb, seg).translate(b)])


def quader(lo, hi):
    lo, hi = np.array(lo, float), np.array(hi, float)
    return Manifold.cube(tuple(hi - lo)).translate(tuple(lo))


def zylinder(r, h, p=(0, 0, 0), r2=None, seg=SEG):
    return Manifold.cylinder(h, r, r if r2 is None else r2, seg).translate(p)


def ring(r_mitte, r_rohr, p=(0, 0, 0), seg=SEG):
    """Wulst (Torus) um die z-Achse."""
    cs = CrossSection.circle(r_rohr, 24).translate((r_mitte, 0))
    return Manifold.revolve(cs, seg).translate(p)


def dreh(m, achse, grad):
    r = [0.0, 0.0, 0.0]
    r["xyz".index(achse)] = grad
    return m.rotate(r)


def vereinige(teile):
    return Manifold.batch_boolean(teile, 0) if hasattr(Manifold, "batch_boolean") else _union(teile)


def _union(teile):
    m = teile[0]
    for t in teile[1:]:
        m = m + t
    return m


# ---------------------------------------------------------------- Steinsockel mit Laterne

def steinsockel():
    rng = np.random.default_rng(7)
    kern = zylinder(SOCKEL_R - 1.6, SOCKEL_H)
    steine = []
    lagen = [(0.0, 7.2), (7.0, SOCKEL_H)]
    for li, (z0, z1) in enumerate(lagen):
        n = 9
        for i in range(n):
            a0 = (i + 0.5 * li) / n * 360 + 1.8
            a1 = (i + 1 + 0.5 * li) / n * 360 - 1.8
            r = SOCKEL_R - rng.uniform(0.0, 0.7)
            # Stein als Kreissegment: Zylinderscheibe geschnitten mit einem Keil
            keil = CrossSection([[(0, 0),
                                  (60 * math.cos(math.radians(a0)), 60 * math.sin(math.radians(a0))),
                                  (60 * math.cos(math.radians((a0 + a1) / 2)), 60 * math.sin(math.radians((a0 + a1) / 2))),
                                  (60 * math.cos(math.radians(a1)), 60 * math.sin(math.radians(a1)))]])
            h = (z1 - z0) - 0.8
            stein = zylinder(r, h, (0, 0, z0 + 0.4), seg=72) ^ Manifold.extrude(keil, h).translate((0, 0, z0 + 0.4))
            # Kanten brechen: oben etwas kleiner
            steine.append(stein)
            steine.append(zylinder(r - 0.6, h + 0.4, (0, 0, z0 + 0.2), seg=72) ^ Manifold.extrude(keil, h + 0.4).translate((0, 0, z0 + 0.2)))
    sockel = vereinige([kern] + steine)
    # Pflaster oben: flache Fugen
    for x in (-14.0, 0.0, 14.0):
        sockel -= quader((x - 0.5, -SOCKEL_R, SOCKEL_H - 0.6), (x + 0.5, SOCKEL_R, SOCKEL_H + 1))
    for y in (-10.0, 6.0):
        sockel -= quader((-SOCKEL_R, y - 0.5, SOCKEL_H - 0.6), (SOCKEL_R, y + 0.5, SOCKEL_H + 1))
    # Löcher für zwei Schrauben M3 von unten
    for x in (-SCHRAUB_ABSTAND / 2, SCHRAUB_ABSTAND / 2):
        sockel -= zylinder(SCHRAUB_LOCH / 2, SCHRAUB_TIEFE, (x, 0, -0.01), seg=24)
    return sockel


def laterne(p):
    x, y, z = p
    b = 13.0
    teile = [
        quader((x - b / 2, y - b / 2, z), (x + b / 2, y + b / 2, z + 3)),                     # Fuß
        quader((x - 4.6, y - 4.6, z + 3), (x + 4.6, y + 4.6, z + 17)),                       # Glas (zurückgesetzt)
        quader((x - b / 2 + 0.5, y - b / 2 + 0.5, z + 17), (x + b / 2 - 0.5, y + b / 2 - 0.5, z + 19.5)),  # Rahmen oben
        zylinder(b / 2 * 1.3, 6.5, (0, 0, 0), r2=1.8, seg=4).rotate((0, 0, 45)).translate((x, y, z + 19.5)),  # Dach
        dreh(ring(3.6, 1.6, seg=32), "x", 90).translate((x, y, z + 28.5)),                    # Henkel
        kugel(2.2, (x, y, z + 25.5), seg=24),
    ]
    # Pfosten an den Ecken (3,4 mm, kräftig genug)
    for sx in (-1, 1):
        for sy in (-1, 1):
            teile.append(quader((x + sx * 5.0 - 1.7, y + sy * 5.0 - 1.7, z + 3), (x + sx * 5.0 + 1.7, y + sy * 5.0 + 1.7, z + 17)))
    m = vereinige(teile)
    # Fenster: Kreuz im Glas angedeutet
    for sx in (-1, 1):
        m -= quader((x - 3.6, y + sx * 4.6 - (0.6 if sx > 0 else 0.0), z + 5), (x + 3.6, y + sx * 4.6 + (0.0 if sx > 0 else 0.6), z + 15))
    return m


# ---------------------------------------------------------------- Ritter

Z0 = SOCKEL_H  # Oberkante Steinsockel = Fußsohle


def stiefel(sx):
    x = sx * 10.0
    sohle = Manifold.batch_hull([
        kugel(5.5, (x - 1.5, -9.0, Z0 + 5.5), seg=32), kugel(5.5, (x + 1.5, -9.0, Z0 + 5.5), seg=32),
        kugel(6.0, (x, 5.0, Z0 + 6.0), seg=32),
        quader((x - 7.0, -14.5, Z0), (x + 7.0, 9.5, Z0 + 2.0)),
    ])
    schaft = kapsel((x, 0.5, Z0 + 8), (x, 0.5, Z0 + 16), 7.5)
    rand = ring(7.2, 1.6, (x, 0.5, Z0 + 16.5), seg=40)
    return vereinige([sohle, schaft, rand])


def bein(sx):
    x = sx * 10.0
    return vereinige([
        kapsel((x, 0.5, Z0 + 16), (x, 0.0, Z0 + 30), 7.0, 7.4),          # Unterschenkel (Schiene)
        kugel(6.4, (x, -4.5, Z0 + 29.5), (1, 0.8, 1), seg=32),            # Kniekachel
        kapsel((x, 0.0, Z0 + 30), (x * 0.9, 0.0, Z0 + 44), 7.6, 8.6),     # Oberschenkel
    ])


def rumpf():
    brust = kugel(1.0, (0, 0, Z0 + 76), (22.0, 16.5, 19.0), seg=64)
    bauch = kugel(1.0, (0, 0, Z0 + 56), (18.5, 14.0, 9.0), seg=64)
    koerper = Manifold.batch_hull([brust, bauch])
    grat = Manifold.batch_hull([kugel(1.6, (0, -16.2, Z0 + 84), seg=16), kugel(1.6, (0, -14.6, Z0 + 62), seg=16)])
    guertel = (zylinder(1.0, 6.0, (0, 0, 0), seg=64).scale((19.8, 15.3, 1)).translate((0, 0, Z0 + 51))
               - zylinder(1.0, 8.0, (0, 0, 0), seg=64).scale((17.0, 12.5, 1)).translate((0, 0, Z0 + 50)))
    schnalle = quader((-4.5, -16.8, Z0 + 50.2), (4.5, -14.0, Z0 + 57.8)) - quader((-2.6, -17.5, Z0 + 52.0), (2.6, -16.0, Z0 + 56.0))
    # Schurz aus Platten (Tasse) unter dem Gürtel
    schurz = zylinder(1.0, 10.0, (0, 0, 0), r2=1.0, seg=64).scale((20.5, 15.8, 1)).translate((0, 0, Z0 + 42))
    schurz = schurz - zylinder(1.0, 12.0, (0, 0, 0), seg=64).scale((16.0, 11.5, 1)).translate((0, 0, Z0 + 41))
    for a in range(0, 360, 45):
        schurz -= dreh(quader((-0.6, -30, Z0 + 41), (0.6, 0, Z0 + 49)), "z", a + 22.5)
    return vereinige([koerper, grat, guertel, schnalle, schurz])


def halstuch():
    tuch = ring(11.5, 3.6, (0, -1.0, Z0 + 92.5), seg=48)
    knoten = kugel(3.8, (0, -14.2, Z0 + 90.5), seg=32)
    zipfel = vereinige([
        Manifold.batch_hull([kugel(2.6, (-1.5, -14.5, Z0 + 88), seg=16), kugel(2.0, (-5.0, -17.0, Z0 + 79), seg=16)]),
        Manifold.batch_hull([kugel(2.6, (1.5, -14.5, Z0 + 88), seg=16), kugel(2.0, (3.5, -17.5, Z0 + 80), seg=16)]),
    ])
    return vereinige([tuch, knoten, zipfel])


def schulter(sx):
    x = sx * 21.0
    oben = kugel(1.0, (x, 0, Z0 + 86), (11.5, 11.5, 8.5), seg=48)
    rand = kugel(1.0, (x * 1.05, 0, Z0 + 82), (10.5, 10.5, 5.0), seg=48)
    return oben + rand


# Hände: Mitte der Faust
FAUST_R = (-31.0, -21.0, Z0 + 56.0)   # rechte Hand (Schwert), für das Kind links
FAUST_L = (31.0, -15.0, Z0 + 58.0)    # linke Hand (Schild)
SCHILD_RICHTUNG = np.array([math.cos(math.radians(-38)), math.sin(math.radians(-38)), 0.0])  # nach außen und etwas nach vorn


def arm_rechts():
    schulter_p = (-22.0, 0.0, Z0 + 81)
    ellbogen = (-29.0, 1.0, Z0 + 64)
    return vereinige([
        kapsel(schulter_p, ellbogen, 7.0, 6.6),
        kugel(6.8, ellbogen, seg=32),
        kapsel(ellbogen, FAUST_R, 6.6, 6.2),                               # Unterarm, Handgelenk 12 mm
        zylinder(1.0, 5.0, (0, 0, 0), seg=40).scale((7.8, 7.8, 1)).rotate((90 + 40, 0, 0)).translate(
            tuple(np.array(ellbogen) + (np.array(FAUST_R) - np.array(ellbogen)) * 0.62)),  # Stulpe
        kugel(8.6, FAUST_R, (1.0, 1.0, 1.05), seg=40),
    ])


def arm_links():
    schulter_p = (22.0, 0.0, Z0 + 81)
    ellbogen = (29.0, 2.0, Z0 + 65)
    zapfen_a = np.array(FAUST_L)
    zapfen_b = zapfen_a + SCHILD_RICHTUNG * 15.0
    return vereinige([
        kapsel(schulter_p, ellbogen, 7.0, 6.6),
        kugel(6.8, ellbogen, seg=32),
        kapsel(ellbogen, FAUST_L, 6.6, 6.2),
        kugel(8.6, FAUST_L, seg=40),
        kapsel(tuple(zapfen_a), tuple(zapfen_b), ZAPFEN_D / 2, seg=24),   # Zapfen für den Schild
    ])


def kopf():
    hc = np.array((0.0, -1.0, Z0 + 121.0))   # Mitte des Helms
    R = 30.0
    helm = kugel(1.0, tuple(hc), (R, R * 0.98, R * 1.02), seg=96)
    # Gesichtsfenster: vorn unten ausgeschnitten
    fenster = Manifold.batch_hull([
        kugel(9.0, (-10.0, hc[1] - 30, hc[2] - 6), seg=24), kugel(9.0, (10.0, hc[1] - 30, hc[2] - 6), seg=24),
        kugel(9.0, (-10.0, hc[1] - 30, hc[2] - 22), seg=24), kugel(9.0, (10.0, hc[1] - 30, hc[2] - 22), seg=24),
        kugel(9.0, (-8.0, hc[1] - 4, hc[2] - 8), seg=24), kugel(9.0, (8.0, hc[1] - 4, hc[2] - 8), seg=24),
        kugel(9.0, (-8.0, hc[1] - 4, hc[2] - 22), seg=24), kugel(9.0, (8.0, hc[1] - 4, hc[2] - 22), seg=24),
    ])
    helm = helm - fenster
    # Rand um das Fenster
    rahmen = (Manifold.batch_hull([
        kugel(11.0, (-10.0, hc[1] - 18, hc[2] - 6), seg=24), kugel(11.0, (10.0, hc[1] - 18, hc[2] - 6), seg=24),
        kugel(11.0, (-10.0, hc[1] - 18, hc[2] - 22), seg=24), kugel(11.0, (10.0, hc[1] - 18, hc[2] - 22), seg=24)])
        ^ (kugel(1.0, tuple(hc), (R + 1.6, (R + 1.6) * 0.98, (R + 1.6) * 1.02), seg=96))) - fenster
    rahmen = rahmen - kugel(1.0, tuple(hc), (R - 0.5, (R - 0.5) * 0.98, (R - 0.5) * 1.02), seg=96)
    # Gesicht
    gc = np.array((0.0, hc[1] - 3.0, hc[2] - 13.0))
    gesicht = kugel(1.0, tuple(gc), (19.0, 21.5, 18.0), seg=64)
    augen = []
    for sx in (-1, 1):
        ax = sx * 7.4
        augen.append(kugel(1.0, (ax, gc[1] - 19.6, gc[2] + 2.0), (3.6, 2.6, 4.4), seg=32))
        augen.append(Manifold.batch_hull([kugel(1.1, (sx * 3.6, gc[1] - 19.8, gc[2] + 8.4), seg=12),
                                          kugel(1.1, (sx * 11.0, gc[1] - 18.4, gc[2] + 9.6), seg=12)]))  # Brauen, entschlossen
    nase = kugel(2.0, (0, gc[1] - 21.6, gc[2] - 2.5), seg=24)
    pupillen = [kugel(1.7, (sx * 7.4, gc[1] - 22.2, gc[2] + 1.6), seg=20) for sx in (-1, 1)]
    mund = dreh(ring(4.0, 0.8, seg=32), "x", 90).translate((0, gc[1] - 20.4, gc[2] - 3.0)) ^ quader((-6, gc[1] - 24, gc[2] - 9), (6, gc[1] - 16, gc[2] - 6.2))
    gesicht = vereinige([gesicht] + augen + [nase]) - vereinige(pupillen) - mund
    # Hochgeklapptes Visier: Band über der Stirn mit fünf Schlitzen
    visier = (kugel(1.0, tuple(hc), (R + 2.2, (R + 2.2) * 0.98, (R + 2.2) * 1.02), seg=96)
              - kugel(1.0, tuple(hc), (R - 1.0, (R - 1.0) * 0.98, (R - 1.0) * 1.02), seg=96))
    visier = visier ^ quader((-21, hc[1] - 40, hc[2] - 1.0), (21, hc[1] - 12, hc[2] + 13.0))
    for i in range(-2, 3):
        visier -= quader((i * 6.6 - 1.7, hc[1] - 40, hc[2] + 2.0), (i * 6.6 + 1.7, hc[1] - 10, hc[2] + 10.5))
    # Nieten seitlich (Gelenk des Visiers)
    nieten = [dreh(zylinder(5.2, 3.0, (0, 0, -1.5), seg=32), "y", 90).translate((sx * (R - 0.5), hc[1] - 2, hc[2] - 3)) for sx in (-1, 1)]
    return vereinige([helm, rahmen, gesicht, visier] + nieten)


def gesichtszuege(gc, vorn):
    """Augen mit Pupillen, entschlossene Brauen, Nase, Lächeln. vorn = y der Gesichtsoberfläche."""
    dazu, weg = [], []
    for sx in (-1, 1):
        dazu.append(kugel(1.0, (sx * 7.4, vorn + 1.4, gc[2] + 2.0), (3.6, 2.6, 4.4), seg=32))
        dazu.append(Manifold.batch_hull([kugel(1.1, (sx * 3.6, vorn + 1.2, gc[2] + 8.4), seg=12),
                                         kugel(1.1, (sx * 11.0, vorn + 2.6, gc[2] + 9.6), seg=12)]))
        weg.append(kugel(1.7, (sx * 7.4, vorn - 1.2, gc[2] + 1.6), seg=20))
    dazu.append(kugel(2.0, (0, vorn - 0.6, gc[2] - 2.5), seg=24))
    weg.append(dreh(ring(4.0, 0.8, seg=32), "x", 90).translate((0, vorn + 0.6, gc[2] - 3.0))
               ^ quader((-6, vorn - 3, gc[2] - 9), (6, vorn + 5, gc[2] - 6.2)))
    return dazu, weg


def kopf_haare():
    """Kopf ohne Helm: kurze, dicke Haarsträhnen, Pony nach vorn, Ohren. Keine dünnen Spitzen (druckbar, bricht nicht)."""
    hc = np.array((0.0, -1.0, Z0 + 118.0))
    kopf = kugel(1.0, tuple(hc), (26.0, 24.0, 26.0), seg=96)
    hals = kapsel((0, 0, Z0 + 90), (0, -1, Z0 + 100), 9.0)
    ohren = [kugel(1.0, (sx * 25.0, hc[1] + 1.0, hc[2] - 3.0), (3.6, 5.0, 6.4), seg=32) for sx in (-1, 1)]
    # Haarkappe: etwas größer als der Kopf; vorn bis zur Stirn, an den Seiten bis über die Ohren, hinten tiefer
    kappe = kugel(1.0, tuple(hc), (28.6, 27.0, 29.0), seg=96)
    bereich = vereinige([
        quader((-40, hc[1] - 40, hc[2] + 9.0), (40, hc[1] + 40, hc[2] + 40)),
        quader((-40, hc[1] - 12.0, hc[2] + 2.0), (40, hc[1] + 40, hc[2] + 40)),
        quader((-40, hc[1] + 3.0, hc[2] - 16.0), (40, hc[1] + 40, hc[2] + 40)),
    ])
    kappe = (kappe ^ bereich) - vereinige([kugel(1.0, (sx * 25.0, hc[1] + 1.0, hc[2] - 3.0), (5.0, 6.6, 8.0), seg=24) for sx in (-1, 1)])
    straehnen = []
    # Pony: runde Locken, die über die Stirn fallen
    for i, wx in enumerate((-16.0, -8.0, 0.0, 8.0, 16.0)):
        y = hc[1] - math.sqrt(max(27.0 ** 2 - wx ** 2, 1)) * 0.93
        straehnen.append(kugel(1.0, (wx, y, hc[2] + 9.5 - (1.5 if i % 2 else 0)), (5.6, 4.6, 6.6), seg=32))
    # Wuschel oben und hinten: flache Büschel auf der Kappe
    for wx, wy, wz in ((-9, -8, 25), (6, -4, 27), (-2, 8, 28), (12, 6, 22), (-14, 4, 21), (0, 20, 19), (-11, 18, 14), (11, 18, 14)):
        p = np.array((wx, hc[1] + wy, hc[2] + wz), float)
        straehnen.append(kugel(1.0, tuple(p), (8.0, 8.0, 5.5), seg=32))
    haare = vereinige([kappe] + straehnen)
    dazu, weg = gesichtszuege(hc - (0, 0, 4.0), hc[1] - 24.0 + 1.2)
    return vereinige([kopf, hals, haare] + ohren + dazu) - vereinige(weg)


KOPF = kopf


def ritter_ohne_loecher():
    return vereinige([stiefel(-1), stiefel(1), bein(-1), bein(1), rumpf(), halstuch(),
                      schulter(-1), schulter(1), arm_rechts(), arm_links(), KOPF()])


# ---------------------------------------------------------------- Schwert und Schild

KLINGE_L, KLINGE_B, KLINGE_D = 74.0, 12.0, 6.0
GRIFF_L = 24.0


def schwert_flach():
    """Schwert liegend (Klinge in x-Richtung, Breite in y), Unterseite flach auf z = 0. Spitze rund."""
    d = KLINGE_D
    klinge = Manifold.batch_hull([
        quader((0, -KLINGE_B / 2, 0), (KLINGE_L - 16, KLINGE_B / 2, d * 0.55)),
        quader((0, -1.5, 0), (KLINGE_L - 16, 1.5, d)),
        zylinder(KLINGE_B / 2 - 2.5, d * 0.55, (KLINGE_L - 2.5, 0, 0), seg=32),
        zylinder(1.5, d, (KLINGE_L - 4.0, 0, 0), seg=16),
    ])
    hohlkehle = quader((6, -0.9, d - 0.6), (KLINGE_L - 22, 0.9, d + 1))  # Rinne in der Mitte
    klinge = klinge - hohlkehle
    parier = Manifold.batch_hull([zylinder(3.0, 7.0, (-3.5, -17.0, 0), seg=24), zylinder(3.0, 7.0, (-3.5, 17.0, 0), seg=24),
                                  quader((-7.0, -4, 0), (0, 4, 7.0))])
    griff = dreh(zylinder(GRIFF_D / 2, GRIFF_L + 1, (0, 0, 0), seg=32), "y", -90).translate((-6.0, 0, GRIFF_D / 2))
    knauf = kugel(GRIFF_D / 2, (-6.0 - GRIFF_L - 1.0, 0, GRIFF_D / 2), seg=32)  # nicht dicker als der Griff: passt durchs Loch
    schwert = vereinige([klinge, parier, griff, knauf])
    return schwert ^ quader((-100, -50, 0), (200, 50, 50))  # flach abschneiden


def schwert_in_hand():
    """Schwert senkrecht in der rechten Faust: Parierstange liegt auf der Faust, Griff steckt im Loch, Knauf unten."""
    s = schwert_flach().translate((0, 0, -GRIFF_D / 2))   # Mittelebene auf z = 0
    s = dreh(s, "y", -90)                                  # Klinge nach oben (+z)
    s = dreh(s, "z", 90)                                   # Breite der Klinge quer zum Kind (x)
    oben_faust = FAUST_R[2] + 8.6 * 1.05
    return s.translate((FAUST_R[0], FAUST_R[1], oben_faust + 7.0 + 0.4))  # +7: Parierstange beginnt bei x = -7


SCHILD_R, SCHILD_D = 25.0, 4.2


def schild_flach():
    """Runder Holzschild mit Metallrand und Buckel, Vorderseite nach oben, hinten eine Hülse für den Zapfen."""
    platte = zylinder(SCHILD_R, SCHILD_D, (0, 0, 0), seg=96)
    for x in (-12.5, 0.0, 12.5):  # Fugen der Bretter
        if x != 0.0:
            platte -= quader((x - 0.5, -SCHILD_R, SCHILD_D - 0.7), (x + 0.5, SCHILD_R, SCHILD_D + 1))
    platte -= quader((-0.5 - 6.25, -SCHILD_R, SCHILD_D - 0.7), (0.5 - 6.25, SCHILD_R, SCHILD_D + 1))
    platte -= quader((-0.5 + 6.25, -SCHILD_R, SCHILD_D - 0.7), (0.5 + 6.25, SCHILD_R, SCHILD_D + 1))
    rand = ring(SCHILD_R - 1.0, 2.4, (0, 0, SCHILD_D - 0.6), seg=96) ^ zylinder(SCHILD_R + 3, 20, (0, 0, 0))
    rand = rand + (zylinder(SCHILD_R + 1.4, SCHILD_D, (0, 0, 0), seg=96) - zylinder(SCHILD_R - 1.0, SCHILD_D + 1, (0, 0, -0.5), seg=96))
    buckel = kugel(7.0, (0, 0, SCHILD_D - 1.5), (1, 1, 0.75), seg=48) ^ zylinder(8, 20, (0, 0, 0))
    buckel_ring = ring(7.6, 1.2, (0, 0, SCHILD_D), seg=48)
    nieten = [kugel(1.3, (math.cos(a) * (SCHILD_R - 4.5), math.sin(a) * (SCHILD_R - 4.5), SCHILD_D), seg=16)
              for a in np.linspace(0, 2 * math.pi, 8, endpoint=False)]
    s = vereinige([platte, rand, buckel, buckel_ring] + nieten)
    return s ^ quader((-50, -50, 0), (50, 50, 50))


def schild_mit_huelse():
    """Schild, wie er gedruckt wird: Rückseite flach auf dem Bett, von hinten ein Sackloch unter dem Buckel für den Zapfen."""
    return schild_flach() - zylinder(ZAPFEN_D / 2 + SPIEL, LOCH_TIEFE, (0, 0, -0.01), seg=32)


LOCH_TIEFE = 6.5


def schild_in_hand():
    s = schild_mit_huelse()
    # Rückseite (z = 0) zur Faust, Vorderseite (+z) nach außen
    ang = math.degrees(math.atan2(SCHILD_RICHTUNG[1], SCHILD_RICHTUNG[0]))
    s = dreh(s, "y", 90)          # +z -> +x
    s = dreh(s, "z", ang)         # +x -> SCHILD_RICHTUNG
    zapfen_ende = np.array(FAUST_L) + SCHILD_RICHTUNG * 15.0
    # Boden des Lochs liegt LOCH_TIEFE über der Rückseite und soll 0,5 mm hinter dem Zapfenende liegen
    pos = zapfen_ende + SCHILD_RICHTUNG * (ZAPFEN_D / 2 - LOCH_TIEFE + 0.5)  # Zapfen endet rund (Halbkugel)
    return s.translate(tuple(pos))


# ---------------------------------------------------------------- Zusammenbau, Prüfung, Ausgabe

def ritter_druckteil():
    r = ritter_ohne_loecher()
    # Griffloch senkrecht durch die rechte Faust
    r -= zylinder(GRIFF_D / 2 + SPIEL, 40, (FAUST_R[0], FAUST_R[1], FAUST_R[2] - 20), seg=32)
    teil = vereinige([steinsockel(), laterne((14.0, -13.5, SOCKEL_H - 0.6)), r])
    return teil


def stl(m, pfad):
    mesh = m.to_mesh()
    v = np.asarray(mesh.vert_properties)[:, :3]
    t = np.asarray(mesh.tri_verts)
    with open(pfad, "wb") as f:
        f.write(b"Ritter Kunibert, Claude 12.12.2026".ljust(80, b" "))
        f.write(struct.pack("<I", len(t)))
        for a, b, c in t:
            p0, p1, p2 = v[a], v[b], v[c]
            n = np.cross(p1 - p0, p2 - p0)
            l = np.linalg.norm(n)
            n = n / l if l > 0 else n
            f.write(struct.pack("<12fH", *n, *p0, *p1, *p2, 0))


def pruefen(ritter, schwert, schild):
    fehler = []
    for name, m in (("ritter", ritter), ("schwert", schwert), ("schild", schild)):
        teile = m.decompose()
        if len(teile) != 1:
            fehler.append(f"{name}: {len(teile)} Stücke statt 1 (Volumen: {[round(t.volume()) for t in teile][:6]})")
    for name, m in (("schwert", schwert), ("schild", schild)):
        v = (ritter ^ m).volume()
        if v > 0.5:
            fehler.append(f"{name} stößt an den Ritter ({v:.1f} mm³)")
    if (schwert ^ schild).volume() > 0.5:
        fehler.append("Schwert stößt an den Schild")
    bb = ritter.bounding_box()
    hoehe = max(bb[5], schwert.bounding_box()[5])
    if not (150 <= hoehe <= 180):
        fehler.append(f"Höhe {hoehe:.0f} mm, erlaubt 150 bis 180")
    unten = ritter ^ quader((-100, -100, -1), (100, 100, 0.5))
    ub = unten.bounding_box()
    r_max = max(math.hypot(x, y) for x in (ub[0], ub[3]) for y in (ub[1], ub[4]))
    mesh = unten.to_mesh()
    vv = np.asarray(mesh.vert_properties)[:, :3]
    r_max = float(np.max(np.hypot(vv[:, 0], vv[:, 1])))
    if r_max > SOCKEL_R + 0.01:
        fehler.append(f"Standfläche reicht bis {r_max:.1f} mm vom Mittelpunkt, erlaubt {SOCKEL_R}")
    # Was ragt über den Steinsockel hinaus (nur zur Info)?
    alles = vereinige([ritter, schwert, schild])
    ab = alles.bounding_box()
    info = {
        "hoehe_mm": round(hoehe, 1),
        "breite_x_mm": round(ab[3] - ab[0], 1),
        "tiefe_y_mm": round(ab[4] - ab[1], 1),
        "standflaeche_r_mm": round(r_max, 1),
        "volumen_ritter_cm3": round(ritter.volume() / 1000, 1),
        "volumen_schwert_cm3": round(schwert.volume() / 1000, 1),
        "volumen_schild_cm3": round(schild.volume() / 1000, 1),
        "genus_ritter": ritter.genus(),
    }
    return fehler, info


def main():
    global KOPF
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if "--haare" in sys.argv:
        KOPF = kopf_haare
    ziel = Path(args[0]) if args else Path(__file__).parent / ("haare" if KOPF is kopf_haare else "")
    ziel.mkdir(parents=True, exist_ok=True)
    ritter = ritter_druckteil()
    schwert = schwert_in_hand()
    schild = schild_in_hand()
    fehler, info = pruefen(ritter, schwert, schild)
    for k, v in info.items():
        print(f"{k}: {v}")
    if fehler:
        print("FEHLER:")
        for f in fehler:
            print(" -", f)
    stl(ritter, ziel / "ritter.stl")
    stl(schwert_flach(), ziel / "schwert.stl")
    stl(schild_mit_huelse(), ziel / "schild.stl")
    stl(vereinige([ritter, schwert, schild]), ziel / "zusammengebaut-nur-ansehen.stl")
    print("geschrieben:", ", ".join(p.name for p in sorted(ziel.glob("*.stl"))))
    return 1 if fehler else 0


if __name__ == "__main__":
    sys.exit(main())
