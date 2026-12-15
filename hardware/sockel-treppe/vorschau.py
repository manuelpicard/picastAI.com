#!/usr/bin/env python3
"""Bilder zur Steintreppe: gesamt.png (mit Figur, von vorn und von hinten), unten.png (von unten ohne Sockelplatte:
Platine, Klick-Halter, Akku), schnitt.png (Schnitte von der Seite), kappen.png (die vier Tastenkappen).

Aufruf:  python3 hardware/sockel-treppe/vorschau.py [Zielordner]
Braucht: pip install manifold3d trimesh shapely numpy matplotlib
"""
import sys
from pathlib import Path

import matplotlib
import numpy as np
import trimesh

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.patches import Polygon as MplPolygon  # noqa: E402
from mpl_toolkits.mplot3d.art3d import Poly3DCollection  # noqa: E402

HIER = Path(__file__).resolve().parent
sys.path.insert(0, str(HIER))
import treppe as S  # noqa: E402

ZIEL = Path(sys.argv[1]) if len(sys.argv) > 1 else HIER
FIGUR = HIER.parent / "ritter" / "zusammengebaut-nur-ansehen.stl"

STEIN = (0.66, 0.64, 0.60)
HELL = (0.84, 0.82, 0.78)
GRAU = (0.72, 0.74, 0.78)
GRUEN = (0.16, 0.48, 0.28)
SCHWARZ = (0.22, 0.22, 0.24)
AKKU_F = (0.85, 0.66, 0.22)
SPK_F = (0.30, 0.30, 0.34)
KLICK_F = (0.80, 0.35, 0.25)
KAPPEN_F = {"buch": (0.96, 0.96, 0.94), "schwert": (0.86, 0.22, 0.20), "schild": (0.22, 0.42, 0.86), "laterne": (0.96, 0.80, 0.20)}


def tm(m):
    return S.to_trimesh(m) if not isinstance(m, trimesh.Trimesh) else m


def schattiert(mesh, farbe, licht):
    licht = np.array(licht, float)
    licht /= np.linalg.norm(licht)
    n = mesh.face_normals
    k = 0.30 + 0.70 * np.clip(n @ licht, 0, 1) + 0.10 * np.clip(-(n @ licht), 0, 1)
    return np.clip(np.array(farbe)[None, :] * k[:, None], 0, 1)


def fein(mesh, kante=3.0):
    """Große Dreiecke teilen, damit das Sortieren von hinten nach vorn keine Fehler macht."""
    v, f = trimesh.remesh.subdivide_to_size(mesh.vertices, mesh.faces, max_edge=kante, max_iter=12)
    return trimesh.Trimesh(v, f, process=False)


def zeichne(ax, teile, licht, elev, azim, zoom=0.62):
    e, a = np.radians(elev), np.radians(azim)
    blick = np.array([np.cos(e) * np.cos(a), np.cos(e) * np.sin(a), np.sin(e)])
    tris, farben = [], []
    for mesh, farbe in teile:
        mesh = fein(tm(mesh))
        tris.append(mesh.vertices[mesh.faces])
        farben.append(schattiert(mesh, farbe, licht))
    tris = np.concatenate(tris)
    farben = np.concatenate(farben)
    ordnung = np.argsort(tris.mean(axis=1) @ blick)
    ax.add_collection3d(Poly3DCollection(tris[ordnung], facecolors=farben[ordnung], edgecolors="none"))
    alle = tris.reshape(-1, 3)
    lo, hi = alle.min(0), alle.max(0)
    mitte = (lo + hi) / 2
    r = (hi - lo).max() / 2 * zoom
    ax.set_xlim(mitte[0] - r, mitte[0] + r)
    ax.set_ylim(mitte[1] - r, mitte[1] + r)
    ax.set_zlim(mitte[2] - r, mitte[2] + r)
    ax.set_box_aspect((1, 1, 1))
    ax.view_init(elev=elev, azim=azim)
    ax.set_axis_off()


def schnitt(ax, mesh, xs, farbe, lw=0.4):
    s = tm(mesh).section(plane_origin=[xs, 0, 0], plane_normal=[1, 0, 0])
    if s is None:
        return
    for linie in s.discrete:
        ax.add_patch(MplPolygon(linie[:, 1:3], closed=True, facecolor=farbe, edgecolor="k", lw=lw))


def main():
    t = S.baue(ausgabe=False)
    M = t["M"]
    kappen = [(m, KAPPEN_F[n]) for n, m in t["kappen_w"].items()]
    bauteile = S.summe([b for _, b in t["bauteile"]])
    figur = trimesh.load(FIGUR)
    fx, fy = M["figur"]
    figur.apply_translation([fx, fy, M["H"]])

    # 1) gesamt
    fig = plt.figure(figsize=(18, 9), dpi=110)
    for i, (titel, elev, azim, licht) in enumerate([
            ("Seite des Kindes: Schräge mit vier Tasten", 20, -60, (-0.5, -1.0, 1.2)),
            ("von hinten: die Treppe", 22, 120, (0.4, 1.0, 1.0))]):
        ax = fig.add_subplot(1, 2, i + 1, projection="3d", computed_zorder=False)
        zeichne(ax, [(t["treppe"], STEIN), (t["boden"], STEIN), (t["schieber"], SCHWARZ), (figur, GRAU)] + kappen, licht, elev, azim)
        ax.set_title(titel, fontsize=14)
    fig.suptitle(f"Steintreppe mit Figur (Entwurf Claude, 15.12.2026): {S.BREITE + 2 * S.RAND:.0f} × {M['y_ende'] + 2 * S.RAND:.0f} mm, "
                 f"Podest {M['H']:.0f} mm hoch", fontsize=16)
    plt.subplots_adjust(left=0, right=1, wspace=0)
    plt.savefig(ZIEL / "gesamt.png", bbox_inches="tight")
    plt.close()

    # 2) vorn unten: Anschlüsse
    fig = plt.figure(figsize=(12, 8), dpi=110)
    ax = fig.add_subplot(1, 1, 1, projection="3d", computed_zorder=False)
    zeichne(ax, [(t["treppe"], STEIN), (t["boden"], STEIN), (t["schieber"], SCHWARZ)] + kappen, (-0.3, -1.0, 0.6), 10, -90, zoom=0.5)
    ax.set_title("Unten an der Schräge: Ein/Aus-Schieber (links), USB-C (rechts); das kleine Loch unter den Tasten ist die Lade-LED",
                 fontsize=12)
    plt.savefig(ZIEL / "anschluesse.png", bbox_inches="tight")
    plt.close()

    # 3) von unten ohne Sockelplatte
    fig = plt.figure(figsize=(12, 12), dpi=110)
    ax = fig.add_subplot(1, 1, 1, projection="3d", computed_zorder=False)
    zeichne(ax, [(t["treppe"], STEIN), (t["platine"], GRUEN), (bauteile, SCHWARZ), (t["akku"], AKKU_F),
                 (t["lautsprecher"], SPK_F)], (0.2, -0.6, -1.0), -62, -75)
    ax.set_title("Von unten ohne Sockelplatte: Platine unter der Schräge, Klick-Halter links und rechts,\n"
                 "Akku auf der Platte (hier schwebend gezeigt), Lautsprecher unter dem Podest", fontsize=13)
    plt.savefig(ZIEL / "unten.png", bbox_inches="tight")
    plt.close()

    # 4) Schnitte von der Seite
    xs_taste = -S.tasten_m()[1][0]          # Schwert-Taste (Welt-x)
    xs_klick = 49.2                          # rechter Klick-Halter
    fig, axs = plt.subplots(2, 1, figsize=(16, 15), dpi=110)
    for ax, xs, titel in ((axs[0], xs_taste, "Schnitt durch die Schwert-Taste"),
                          (axs[1], xs_klick, "Schnitt durch den rechten Klick-Halter")):
        for mesh, farbe in [(t["treppe"], STEIN), (t["boden"], HELL), (t["platine"], GRUEN), (t["akku"], AKKU_F),
                            (t["lautsprecher"], SPK_F), (bauteile, SCHWARZ), (t["stecker"], (0.55, 0.55, 0.6))] + kappen:
            schnitt(ax, mesh, xs, farbe)
        sf = figur.section(plane_origin=[xs, 0, 0], plane_normal=[1, 0, 0])
        if sf is not None:
            for linie in sf.discrete:
                ax.add_patch(MplPolygon(linie[:, 1:3], closed=True, facecolor=GRAU, edgecolor="k", lw=0.3))
        ax.set_aspect("equal")
        ax.set_xlim(-30, M["y_ende"] + 8)
        ax.set_ylim(-2, M["H"] + 40)
        ax.set_title(titel + " (grau: USB-C-Stecker)", fontsize=13)
        ax.set_xlabel("Kind  ←  y (mm)  →  Treppe")
        ax.set_ylabel("z (mm)")
    plt.tight_layout()
    plt.savefig(ZIEL / "schnitt.png", bbox_inches="tight")
    plt.close()

    # 5) Kappen
    fig = plt.figure(figsize=(16, 8), dpi=110)
    for i, (n, m) in enumerate(t["kappen"].items()):
        for j, (elev, titel) in enumerate([(70, "oben"), (-60, "unten")]):
            ax = fig.add_subplot(2, 4, j * 4 + i + 1, projection="3d", computed_zorder=False)
            zeichne(ax, [(m, KAPPEN_F[n])], (0.3, -0.6, 1.0) if j == 0 else (0.3, -0.6, -1.0), elev, -90)
            ax.set_title(f"{n} ({titel})", fontsize=12)
    fig.suptitle("Tastenkappen (Ø 21 mm, Symbol 1 mm tief); gedruckt kopfüber", fontsize=14)
    plt.savefig(ZIEL / "kappen.png", bbox_inches="tight")
    plt.close()
    print("Bilder:", ", ".join(["gesamt.png", "anschluesse.png", "unten.png", "schnitt.png", "kappen.png"]))


if __name__ == "__main__":
    main()
