#!/usr/bin/env python3
"""Bilder der Ritterfigur: vier Seiten (ansichten.png) und die Figur auf dem runden Sockel (auf-dem-sockel.png).

Aufruf:  python3 hardware/ritter/ansichten.py [Ordner mit den STL-Dateien] [Zielordner]
Braucht: pip install trimesh numpy matplotlib scipy
"""
import sys
from pathlib import Path

import matplotlib
import numpy as np
import trimesh

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from mpl_toolkits.mplot3d.art3d import Poly3DCollection  # noqa: E402

HIER = Path(__file__).resolve().parent
QUELLE = Path(sys.argv[1]) if len(sys.argv) > 1 else HIER
ZIEL = Path(sys.argv[2]) if len(sys.argv) > 2 else HIER
GRAU = (0.70, 0.72, 0.76)


def schattiert(mesh, farbe, licht):
    licht = np.array(licht, float)
    licht /= np.linalg.norm(licht)
    n = mesh.face_normals
    k = 0.30 + 0.70 * np.clip(n @ licht, 0, 1) + 0.12 * np.clip(-(n @ licht), 0, 1)
    return np.clip(np.array(farbe)[None, :] * k[:, None], 0, 1)


def zeichne(ax, mesh, farbe, licht, azim):
    # Dreiecke von hinten nach vorn sortieren (Maler-Verfahren), damit nichts Falsches oben liegt
    blick = np.array([np.cos(np.radians(azim)), np.sin(np.radians(azim)), 0.25])
    tris = mesh.vertices[mesh.faces]
    tiefe = (mesh.triangles_center @ blick)
    ordnung = np.argsort(tiefe)
    farben = schattiert(mesh, farbe, licht)
    ax.add_collection3d(Poly3DCollection(tris[ordnung], facecolors=farben[ordnung], edgecolors="none"))


def rahmen(ax, lo, hi, elev, azim):
    mitte = (lo + hi) / 2
    r = (hi - lo).max() / 2 * 0.62
    ax.set_xlim(mitte[0] - r, mitte[0] + r)
    ax.set_ylim(mitte[1] - r, mitte[1] + r)
    ax.set_zlim(mitte[2] - r, mitte[2] + r)
    ax.set_box_aspect((1, 1, 1))
    ax.view_init(elev=elev, azim=azim)
    ax.set_axis_off()


def main():
    figur = trimesh.load(QUELLE / "zusammengebaut-nur-ansehen.stl")
    lo, hi = figur.bounds
    seiten = [("von vorn", -90), ("von rechts (Schwertseite)", 180), ("von hinten", 90), ("von links (Schild und Laterne)", 0)]
    fig = plt.figure(figsize=(20, 8.5), dpi=110)
    for i, (titel, azim) in enumerate(seiten):
        ax = fig.add_subplot(1, 4, i + 1, projection="3d", computed_zorder=False)
        a = np.radians(azim)
        licht = (np.cos(a) - 0.5 * np.sin(a), np.sin(a) + 0.5 * np.cos(a), 1.1)
        zeichne(ax, figur, GRAU, licht, azim)
        rahmen(ax, lo, hi, 8, azim)
        fig.text((i + 0.5) / 4, 0.1, titel, ha="center", fontsize=14)
    fig.suptitle("Ritter Kunibert, eigene Figur (Entwurf Claude, 12.12.2026): einfarbig, wie gedruckt", fontsize=16)
    fig.text(0.5, 0.03, f"Höhe {hi[2] - lo[2]:.0f} mm mit Steinsockel (Ø 56 mm) und Laterne; Schwert und Schild werden gesteckt.",
             ha="center", fontsize=12)
    plt.subplots_adjust(left=0, right=1, wspace=0)
    plt.savefig(ZIEL / "ansichten.png", bbox_inches="tight")
    plt.close()

    # Schräg von vorn, größer
    fig = plt.figure(figsize=(9, 11), dpi=110)
    ax = fig.add_subplot(1, 1, 1, projection="3d", computed_zorder=False)
    zeichne(ax, figur, GRAU, (-0.6, -1.0, 1.2), -60)
    rahmen(ax, lo, hi, 14, -60)
    fig.suptitle("Ritter Kunibert, schräg von vorn", fontsize=15)
    plt.savefig(ZIEL / "schraeg.png", bbox_inches="tight")
    plt.close()
    print("geschrieben: ansichten.png, schraeg.png")


if __name__ == "__main__":
    main()
