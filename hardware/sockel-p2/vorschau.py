#!/usr/bin/env python3
"""Bilder zum Sockel für Prototyp 2: gesamt.png (mit Figur), explosion.png (alle Teile auseinander), innen.png (von oben
ohne Deckel und Schnitt von der Seite), kappen.png (die vier Tastenkappen von oben).

Aufruf:  python3 hardware/sockel-p2/vorschau.py [Zielordner]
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
import sockel as S  # noqa: E402

ZIEL = Path(sys.argv[1]) if len(sys.argv) > 1 else HIER
FIGUR = HIER.parent / "ritter" / "zusammengebaut-nur-ansehen.stl"

STEIN = (0.66, 0.62, 0.56)
GRAU = (0.72, 0.74, 0.78)
GRUEN = (0.16, 0.48, 0.28)
SCHWARZ = (0.22, 0.22, 0.24)
AKKU_F = (0.85, 0.66, 0.22)
SPK_F = (0.30, 0.30, 0.34)
KAPPEN_F = {"buch": (0.96, 0.96, 0.94), "schwert": (0.86, 0.22, 0.20), "schild": (0.22, 0.42, 0.86), "laterne": (0.96, 0.80, 0.20)}


def tm(m):
    return S.to_trimesh(m) if not isinstance(m, trimesh.Trimesh) else m


def schattiert(mesh, farbe, licht):
    licht = np.array(licht, float)
    licht /= np.linalg.norm(licht)
    n = mesh.face_normals
    k = 0.32 + 0.68 * np.clip(n @ licht, 0, 1) + 0.10 * np.clip(-(n @ licht), 0, 1)
    return np.clip(np.array(farbe)[None, :] * k[:, None], 0, 1)


def fein(mesh, kante=3.0):
    """Große Dreiecke teilen, damit das Sortieren von hinten nach vorn keine Fehler macht."""
    v, f = trimesh.remesh.subdivide_to_size(mesh.vertices, mesh.faces, max_edge=kante, max_iter=12)
    return trimesh.Trimesh(v, f, process=False)


def zeichne(ax, teile, licht, elev, azim):
    """teile: Liste (mesh, farbe). Alle Dreiecke zusammen von hinten nach vorn sortiert."""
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
    r = (hi - lo).max() / 2 * 0.62
    ax.set_xlim(mitte[0] - r, mitte[0] + r)
    ax.set_ylim(mitte[1] - r, mitte[1] + r)
    ax.set_zlim(mitte[2] - r, mitte[2] + r)
    ax.set_box_aspect((1, 1, 1))
    ax.view_init(elev=elev, azim=azim)
    ax.set_axis_off()


def main():
    t = S.baue(ausgabe=False)
    z = t["z"]
    kappen = [(m, KAPPEN_F[n]) for n, m in t["kappen_im_geraet"].items()]
    bauteile = S.summe([b for _, b in t["bauteile"]])
    figur = trimesh.load(FIGUR)
    figur.apply_translation([0, S.FIGUR_Y, z["deck_o"]])

    # 1) gesamt: schräg von vorn und von hinten
    fig = plt.figure(figsize=(18, 9), dpi=110)
    for i, (titel, elev, azim, licht) in enumerate([
            ("schräg von vorn", 18, -62, (-0.5, -1.0, 1.2)),
            ("von hinten: USB-C (links) und Ein/Aus-Schieber (rechts)", 12, 105, (0.3, 1.0, 0.9))]):
        ax = fig.add_subplot(1, 2, i + 1, projection="3d", computed_zorder=False)
        zeichne(ax, [(t["oberteil"], STEIN), (t["boden"], STEIN), (t["schieber"], SCHWARZ), (figur, GRAU)] + kappen, licht, elev, azim)
        ax.set_title(titel, fontsize=14)
    x0, y0, x1, y1 = t["aussen"].bounds
    fig.suptitle(f"Sockel Prototyp 2 mit Figur (Entwurf Claude, 15.12.2026): {x1 - x0:.0f} × {y1 - y0:.0f} × {z['deck_o']:.0f} mm",
                 fontsize=16)
    plt.subplots_adjust(left=0, right=1, wspace=0)
    plt.savefig(ZIEL / "gesamt.png", bbox_inches="tight")
    plt.close()

    # 2) Explosion
    abst = 34.0
    teile = [
        (t["boden"], STEIN),
        (tm(t["akku"]).apply_translation([0, 0, abst * 0.6]), AKKU_F),
        (tm(t["kammer"]).apply_translation([0, -0, abst * 1.0]), STEIN),
        (tm(t["lautsprecher"]).apply_translation([0, -0, abst * 1.0]), SPK_F),
        (tm(t["platine"]).apply_translation([0, 0, abst * 2.0]), GRUEN),
        (tm(bauteile).apply_translation([0, 0, abst * 2.0]), SCHWARZ),
        (tm(t["schieber"]).apply_translation([0, 12, abst * 2.0]), SCHWARZ),
        (tm(t["oberteil"]).apply_translation([0, 0, abst * 3.6]), STEIN),
    ] + [(tm(m).apply_translation([0, 0, abst * 4.6]), f) for m, f in kappen]
    fig = plt.figure(figsize=(12, 14), dpi=110)
    ax = fig.add_subplot(1, 1, 1, projection="3d", computed_zorder=False)
    zeichne(ax, teile, (-0.5, -1.0, 1.3), 14, -58)
    fig.suptitle("Von unten nach oben: Boden mit Akku-Fach, Akku, Lautsprecher-Kammer mit Lautsprecher,\n"
                 "Platine mit Schieber, Oberteil (Deckel, Wand, Burgtor), vier Tastenkappen", fontsize=14)
    plt.savefig(ZIEL / "explosion.png", bbox_inches="tight")
    plt.close()

    # 3) innen: von oben ohne Deckel (Schnitt knapp unter der Platine und auf Höhe der Bauteile) und Schnitt von der Seite
    fig, axs = plt.subplots(1, 3, figsize=(22, 8), dpi=110, gridspec_kw={"width_ratios": [1, 1, 1.05]})

    def schnitt_oben(ax, mesh, zs, farbe, alpha=1.0):
        mesh = tm(mesh)
        s = mesh.section(plane_origin=[0, 0, zs], plane_normal=[0, 0, 1])
        if s is None:
            return
        for linie in s.discrete:
            ax.add_patch(MplPolygon(linie[:, :2], closed=True, facecolor=farbe, edgecolor="k", lw=0.4, alpha=alpha))

    def umriss_oben(ax, mesh, farbe, alpha=1.0):
        mesh = tm(mesh)
        for c in mesh.split(only_watertight=False):
            from shapely.geometry import MultiPoint
            h = MultiPoint(c.vertices[:, :2]).convex_hull
            ax.add_patch(MplPolygon(np.array(h.exterior.coords), closed=True, facecolor=farbe, edgecolor="k", lw=0.4, alpha=alpha))

    ax = axs[0]
    schnitt_oben(ax, t["oberteil"], z["pl_u"] - 3.0, STEIN)
    schnitt_oben(ax, t["boden"], S.BODEN + 1.0, (0.85, 0.83, 0.80))
    umriss_oben(ax, t["kammer"], (0.75, 0.70, 0.62), 0.9)
    umriss_oben(ax, t["akku"], AKKU_F, 0.95)
    ax.set_title(f"unter der Platine (z = {z['pl_u'] - 3:.0f} mm): Kammer vorn, Akku hinten", fontsize=13)
    ax.text(0, -1, "Lautsprecher-\nKammer", ha="center", va="center", fontsize=11)
    ax.text(np.mean(S.AKKU_FACH[:2]), np.mean(S.AKKU_FACH[2:]), "Akku 62 × 35 × 5", ha="center", va="center", fontsize=11)
    ax = axs[1]
    schnitt_oben(ax, t["oberteil"], z["pl_o"] + 3.0, STEIN)
    umriss_oben(ax, t["platine"], GRUEN, 0.85)
    for name, b in t["bauteile"]:
        if "Kleinteile" in name:
            continue
        umriss_oben(ax, b, SCHWARZ, 0.9)
    umriss_oben(ax, t["schieber"], (0.5, 0.5, 0.55), 0.95)
    for n, m in t["kappen_im_geraet"].items():
        schnitt_oben(ax, m, z["pl_o"] + 3.0, KAPPEN_F[n], 0.9)
    ax.set_title(f"auf der Platine (z = {z['pl_o'] + 3:.0f} mm): Säulen, Kappen, USB-C, Schieber", fontsize=13)
    for ax in axs[:2]:
        ax.set_aspect("equal")
        ax.set_xlim(x0 - 4, x1 + 4)
        ax.set_ylim(y0 - 4, y1 + 4)
        ax.text(0, y0 - 2.5, "vorn (Kind)", ha="center", va="top", fontsize=10)
        ax.text(S.USB_X, y1 + 1.5, "USB-C", ha="center", fontsize=10)
        ax.text(S.SCHALTER_X, y1 + 1.5, "Ein/Aus", ha="center", fontsize=10)
        ax.axis("off")
    # Seite: Schnitt bei x = Schwert-Taste
    ax = axs[2]
    xs = S.tasten_xy()[1][0]
    for mesh, farbe in [(t["oberteil"], STEIN), (t["boden"], (0.85, 0.83, 0.80)), (t["kammer"], (0.75, 0.70, 0.62)),
                        (t["platine"], GRUEN), (t["akku"], AKKU_F), (t["lautsprecher"], SPK_F),
                        (t["kappen_im_geraet"]["schwert"], KAPPEN_F["schwert"]), (bauteile, SCHWARZ)]:
        s = tm(mesh).section(plane_origin=[xs, 0, 0], plane_normal=[1, 0, 0])
        if s is None:
            continue
        for linie in s.discrete:
            ax.add_patch(MplPolygon(linie[:, 1:3], closed=True, facecolor=farbe, edgecolor="k", lw=0.4))
    f = trimesh.intersections.slice_mesh_plane(trimesh.intersections.slice_mesh_plane(figur, [1, 0, 0], [xs - 0.01, 0, 0]),
                                               [-1, 0, 0], [xs + 0.01, 0, 0])
    sf = figur.section(plane_origin=[xs, 0, 0], plane_normal=[1, 0, 0])
    if sf is not None:
        for linie in sf.discrete:
            ax.add_patch(MplPolygon(linie[:, 1:3], closed=True, facecolor=GRAU, edgecolor="k", lw=0.3))
    del f
    ax.set_aspect("equal")
    ax.set_xlim(y0 - 8, y1 + 8)
    ax.set_ylim(-3, z["deck_o"] + 45)
    ax.set_title(f"Schnitt von links durch die Schwert-Taste (Figur nur unten)", fontsize=13)
    ax.text(y0 - 6, z["spk"], "Burgtor\n(Gitter)", ha="right", va="center", fontsize=10)
    ax.set_xlabel("vorn  ←  y (mm)  →  hinten")
    ax.set_ylabel("z (mm)")
    plt.tight_layout()
    plt.savefig(ZIEL / "innen.png", bbox_inches="tight")
    plt.close()

    # 4) Kappen von oben und von unten
    fig = plt.figure(figsize=(16, 8), dpi=110)
    for i, (n, m) in enumerate(t["kappen"].items()):
        for j, (elev, titel) in enumerate([(70, "oben"), (-60, "unten")]):
            ax = fig.add_subplot(2, 4, j * 4 + i + 1, projection="3d", computed_zorder=False)
            zeichne(ax, [(m, KAPPEN_F[n])], (0.2, -0.5, 1.0 if elev > 0 else -1.0), elev, -90)
            ax.set_title(f"{n.capitalize()} ({titel})", fontsize=12)
    fig.suptitle(f"Tastenkappen Ø {S.KAPPE_D:.0f} mm, Symbol {S.SYMBOL_TIEFE:.0f} mm vertieft (das Licht scheint dort heller durch)",
                 fontsize=14)
    plt.savefig(ZIEL / "kappen.png", bbox_inches="tight")
    plt.close()
    print("geschrieben: gesamt.png, explosion.png, innen.png, kappen.png")


if __name__ == "__main__":
    main()
