#!/usr/bin/env python3
"""
Ayasha Blooms — FDM 3D-Printable Cutaway Miniature Shop Generator
=================================================================
Generates watertight, manifold, support-free FDM-ready 3D print files
(.stl, .obj + .mtl, and multi-color .3mf) faithfully based on Ayasha Blooms
Shop 1 (Corner Double Shoplot, Interior B — Luxe Boutique) in `world.ts`.

Outputs (in this directory):
  1. ayasha-blooms-shop-cutaway.{stl,obj,mtl,3mf}
       Main ground-floor cutaway diorama (~114 x 154 x 33.2 mm, 1:125 scale).
       Flat bottom at Z = 0, 4.0 mm solid plinth base, zero supports required.
  2. ayasha-blooms-fascia-sign.{stl,obj,mtl,3mf}
       Optional clip-on Signature Plum front fascia signboard with 3D relief
       8-petal brick flower logo + "Ayasha BLOOMS" 4-stud pill + "BRICK BOUQUETS · BANGI".
       Laid flat face-up for support-free razor-sharp printing; slips onto the
       3 front five-foot way columns with 0.25 mm FDM tolerance.
  3. ayasha-blooms-complete-plate.3mf
       Combined single build-plate 3MF containing both the cutaway diorama and
       the clip-on fascia sign side-by-side (~114 x 171 mm — fits Bambu A1 Mini 180x180!).

Requirements:
  manifold3d, trimesh, numpy, shapely, matplotlib, pillow
"""

from __future__ import annotations

import math
import os
import struct
import zipfile
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Sequence, Tuple
import xml.etree.ElementTree as ET

import manifold3d as m3d
import numpy as np
import trimesh
from matplotlib.font_manager import FontProperties
from matplotlib.textpath import TextPath

# =============================================================================
# GLOBAL SCALE & COORDINATE MAPPING (World metres -> Print mm, Z-up)
# =============================================================================
SCALE = 8.0  # 1:125 scale (1.0 m = 8.0 mm)
BASE_H = 4.8  # Solid flat diorama baseplate thickness (mm)

# World bounds in metres (Shop x: -6.3..+6.3, side awning/planter to +7.35;
# Shop z: -16.2..+0.2, front five-foot way to +2.8)
WX_MIN, WX_MAX = -6.55, 7.70   # 14.25 m -> 114.0 mm
WZ_MIN, WZ_MAX = -16.45, 2.80  # 19.25 m -> 154.0 mm
WX0 = (WX_MIN + WX_MAX) / 2.0  # +0.575 m
WZ0 = (WZ_MIN + WZ_MAX) / 2.0  # -6.825 m

WALL_H_M = 3.65                 # Ground floor cutaway wall height (m) -> 29.2 mm
WALL_H = WALL_H_M * SCALE       # 29.2 mm
WALL_T = 2.6                    # Thickened exterior wall (1.3 outer + 1.3 inner mm)

OUT_DIR = Path(__file__).resolve().parent

FONT_SANS_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_SERIF_BOLD = "/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf"


def wx2x(wx: float) -> float:
    return (wx - WX0) * SCALE


def wz2y(wz: float) -> float:
    # Three.js +Z (front) -> Print -Y (facing viewer); -Z (back) -> +Y
    return -(wz - WZ0) * SCALE


def wy2z(wy: float) -> float:
    return BASE_H + wy * SCALE


def m2mm(v: float) -> float:
    return v * SCALE


# =============================================================================
# COLOR GROUPS (Priority order: higher priority carves into lower priority
# so multi-color 3MF volumes are 100% disjoint and zero-overlap!)
# =============================================================================
@dataclass(frozen=True)
class ColorGroup:
    key: str
    name: str
    hex_color: str  # #RRGGBB


COLOR_GROUPS: List[ColorGroup] = [
    ColorGroup("pink",     "06_Petal_Pink_Flowers",       "#EA8FB0"),
    ColorGroup("green",    "07_Foliage_Green",            "#3F9A3C"),
    ColorGroup("gold",     "04_Gold_Columns_And_Brass",   "#C9A24B"),
    ColorGroup("charcoal", "08_Charcoal_Frames_Detail",   "#2B272A"),
    ColorGroup("plum",     "03_Plum_Signature_Brand",     "#881D4E"),
    ColorGroup("cream",    "05_Cream_Wood_Furniture",     "#EFE6DA"),
    ColorGroup("blush",    "02_Blush_Interior_Lounge",    "#F3DFE0"),
    ColorGroup("white",    "01_White_Shell_And_Marble",   "#F4EFE6"),
]
COLOR_MAP: Dict[str, ColorGroup] = {cg.key: cg for cg in COLOR_GROUPS}


class SceneBuilder:
    """Collects Manifold solids per named color bucket."""

    def __init__(self) -> None:
        self.buckets: Dict[str, List[m3d.Manifold]] = {cg.key: [] for cg in COLOR_GROUPS}

    def add(self, color: str, solid: m3d.Manifold) -> None:
        if solid is None:
            return
        if solid.is_empty():
            return
        self.buckets[color].append(solid)

    def finalize_disjoint(self) -> Tuple[Dict[str, m3d.Manifold], m3d.Manifold]:
        """
        Union each color bucket, then subtract higher-priority colors from lower
        colors so every color group is 100% disjoint (no overlapping 3MF volumes),
        and also return one unified watertight manifold for STL.
        """
        raw_unions: Dict[str, m3d.Manifold] = {}
        for cg in COLOR_GROUPS:
            items = self.buckets[cg.key]
            if items:
                u = m3d.Manifold.batch_boolean(items, m3d.OpType.Add)
                if not u.is_empty():
                    raw_unions[cg.key] = u

        disjoint: Dict[str, m3d.Manifold] = {}
        higher_so_far: m3d.Manifold | None = None
        for cg in COLOR_GROUPS:
            u = raw_unions.get(cg.key)
            if u is None:
                continue
            if higher_so_far is not None:
                carved = u - higher_so_far
            else:
                carved = u
            if not carved.is_empty():
                disjoint[cg.key] = carved.simplify(0.01)
            higher_so_far = u if higher_so_far is None else (higher_so_far + u)

        assert higher_so_far is not None, "Empty scene!"
        return disjoint, higher_so_far.simplify(0.01)


# =============================================================================
# MANIFOLD PRIMITIVE HELPERS (All dimensions in mm, Z-up)
# =============================================================================
def box(sx: float, sy: float, sz: float, cx: float, cy: float, cz: float) -> m3d.Manifold:
    return m3d.Manifold.cube([sx, sy, sz], center=True).translate([cx, cy, cz])


def box_z0(sx: float, sy: float, sz: float, cx: float, cy: float, z0: float) -> m3d.Manifold:
    return m3d.Manifold.cube([sx, sy, sz], center=True).translate([cx, cy, z0 + sz / 2.0])


def box_bounds(x0: float, x1: float, y0: float, y1: float, z0: float, z1: float) -> m3d.Manifold:
    sx, sy, sz = x1 - x0, y1 - y0, z1 - z0
    return m3d.Manifold.cube([sx, sy, sz], center=True).translate(
        [(x0 + x1) / 2.0, (y0 + y1) / 2.0, (z0 + z1) / 2.0]
    )


def cyl(r: float, h: float, cx: float, cy: float, z0: float, seg: int = 24) -> m3d.Manifold:
    return m3d.Manifold.cylinder(h, r, r, seg).translate([cx, cy, z0])


def cone(r_bot: float, r_top: float, h: float, cx: float, cy: float, z0: float, seg: int = 24) -> m3d.Manifold:
    return m3d.Manifold.cylinder(h, r_bot, r_top, seg).translate([cx, cy, z0])


def sphere(r: float, cx: float, cy: float, cz: float, seg: int = 18) -> m3d.Manifold:
    return m3d.Manifold.sphere(r, seg).translate([cx, cy, cz])


def ellipsoid(rx: float, ry: float, rz: float, cx: float, cy: float, cz: float, seg: int = 16) -> m3d.Manifold:
    return m3d.Manifold.sphere(1.0, seg).scale([rx, ry, rz]).translate([cx, cy, cz])


def rot_z_at(solid: m3d.Manifold, deg: float, cx: float, cy: float) -> m3d.Manifold:
    if abs(deg) < 1e-6:
        return solid
    return solid.translate([-cx, -cy, 0.0]).rotate([0.0, 0.0, deg]).translate([cx, cy, 0.0])


def rounded_rect_cs(w: float, d: float, r: float, seg: int = 16) -> m3d.CrossSection:
    r = min(r, w / 2.0 - 0.05, d / 2.0 - 0.05)
    if r <= 0.05:
        return m3d.CrossSection.square([w, d], center=True)
    pts = []
    hw, hd = w / 2.0 - r, d / 2.0 - r
    corners = [(hw, hd, 0.0), (-hw, hd, math.pi / 2), (-hw, -hd, math.pi), (hw, -hd, 1.5 * math.pi)]
    per = max(3, seg // 4)
    for cx, cy, a0 in corners:
        for i in range(per + 1):
            a = a0 + (i / per) * (math.pi / 2.0)
            pts.append([cx + r * math.cos(a), cy + r * math.sin(a)])
    return m3d.CrossSection([np.array(pts, dtype=np.float64)])


def rounded_box_z0(w: float, d: float, h: float, r: float, cx: float, cy: float, z0: float, seg: int = 16) -> m3d.Manifold:
    return rounded_rect_cs(w, d, r, seg).extrude(h).translate([cx, cy, z0])


def chamfered_slab_z0(w: float, d: float, h: float, ch_bot: float, ch_top: float, cx: float, cy: float, z0: float) -> m3d.Manifold:
    """Flat-bottom chamfered plinth slab (great bed adhesion + crisp diorama look)."""
    layers: List[m3d.Manifold] = []
    # Build via hull of 2 or 3 thin slices for exact 45 deg chamfers
    eps = 0.02
    s_bot = box(w - 2 * ch_bot, d - 2 * ch_bot, eps, cx, cy, z0 + eps / 2.0)
    s_mid1 = box(w, d, eps, cx, cy, z0 + max(ch_bot, eps))
    s_mid2 = box(w, d, eps, cx, cy, z0 + h - max(ch_top, eps))
    s_top = box(w - 2 * ch_top, d - 2 * ch_top, eps, cx, cy, z0 + h - eps / 2.0)
    return m3d.Manifold.hull(s_bot + s_mid1 + s_mid2 + s_top)


def text_3d(
    text: str,
    size_mm: float,
    depth_mm: float,
    font_path: str = FONT_SANS_BOLD,
    offset_mm: float = 0.06,
    letter_spacing: float = 0.0,
) -> Tuple[m3d.Manifold, float, float]:
    """
    Create watertight 3D extruded text in XY plane (Z from 0 to depth_mm),
    centered at (0, 0) in XY. Returns (solid, width_mm, height_mm).
    """
    fp = FontProperties(fname=font_path)
    if letter_spacing > 0.0 and len(text) > 1:
        # Build character by character with extra spacing
        parts = []
        cursor_x = 0.0
        for ch in text:
            if ch == " ":
                cursor_x += size_mm * 0.36 + letter_spacing
                continue
            tp = TextPath((0, 0), ch, size=size_mm, prop=fp)
            polys = [np.array(p, dtype=np.float64) for p in tp.to_polygons() if len(p) >= 3]
            if not polys:
                cursor_x += size_mm * 0.35 + letter_spacing
                continue
            cs = m3d.CrossSection(polys, m3d.FillRule.EvenOdd)
            if offset_mm > 0:
                cs = cs.offset(offset_mm, m3d.JoinType.Round)
            b = cs.bounds()
            w_ch = b[2] - b[0]
            cs = cs.translate([cursor_x - b[0], 0.0])
            parts.append(cs)
            cursor_x += w_ch + size_mm * 0.10 + letter_spacing
        cs_all = m3d.CrossSection.batch_boolean(parts, m3d.OpType.Add)
    else:
        tp = TextPath((0, 0), text, size=size_mm, prop=fp)
        polys = [np.array(p, dtype=np.float64) for p in tp.to_polygons() if len(p) >= 3]
        cs_all = m3d.CrossSection(polys, m3d.FillRule.EvenOdd)
        if offset_mm > 0:
            cs_all = cs_all.offset(offset_mm, m3d.JoinType.Round)

    b = cs_all.bounds()
    w = b[2] - b[0]
    h = b[3] - b[1]
    cx, cy = (b[0] + b[2]) / 2.0, (b[1] + b[3]) / 2.0
    cs_all = cs_all.translate([-cx, -cy])
    solid = cs_all.extrude(depth_mm)
    return solid, w, h


def brick_flower_icon_3d(
    diameter: float,
    petal_h: float,
    stud_h: float,
    center_h: float,
) -> Tuple[m3d.Manifold, m3d.Manifold]:
    """
    Exact 3D version of Ayasha Blooms 8-petal brick flower icon from logo-badge.svg!
    Centered at (0, 0) in XY, sitting at Z = 0..petal_h+stud_h.
    Returns (petals_manifold, gold_center_manifold).
    """
    s = diameter / 54.0  # SVG flower spans ~54 units inside 64x64 viewBox
    petals: List[m3d.Manifold] = []
    # 4 diagonal petals (45 deg) + 4 cardinal petals (0 deg)
    for idx, angle_deg in enumerate([45, 135, 225, 315, 0, 90, 180, 270]):
        is_cardinal = idx >= 4
        pw = (13.0 if is_cardinal else 12.0) * s
        pl = (21.0 if is_cardinal else 20.0) * s
        dist = (16.5 if is_cardinal else 15.5) * s
        stud_r = (2.8 if is_cardinal else 2.6) * s
        stud_dist = (20.0 if is_cardinal else 19.0) * s
        p = rounded_box_z0(pw, pl, petal_h, pw * 0.46, 0.0, dist, 0.0, seg=12)
        st = cyl(stud_r, petal_h + stud_h, 0.0, stud_dist, 0.0, seg=12)
        petal = (p + st).rotate([0.0, 0.0, angle_deg])
        petals.append(petal)
    petals_solid = m3d.Manifold.batch_boolean(petals, m3d.OpType.Add)
    # Gold center brick disc + subtle top dome/stud ring
    center_r = 10.2 * s
    center_solid = cyl(center_r, center_h, 0.0, 0.0, 0.0, seg=24) + cyl(
        center_r * 0.65, center_h + stud_h * 0.85, 0.0, 0.0, 0.0, seg=20
    )
    return petals_solid, center_solid


# =============================================================================
# CHUNKY FDM-READY INTERIOR / EXTERIOR PROP BUILDERS
# =============================================================================
def add_bouquet(
    sb: SceneBuilder,
    cx: float,
    cy: float,
    z0: float,
    scale: float = 1.0,
    wrap_color: str = "cream",
    bloom_color: str = "pink",
    accent_color: str = "plum",
    with_stand: bool = True,
) -> None:
    """
    Chunky, solid, support-free FDM miniature brick bouquet!
    Inspired by the bold geometric brick-flower aesthetic.
    """
    h = 4.2 * scale
    if with_stand:
        sb.add("white", cyl(1.15 * scale, 0.6 * scale, cx, cy, z0, seg=16))
        z0 = z0 + 0.45 * scale
    # Flared bouquet wrapper cone (solid cone >= 50 deg slope -> 100% support-free!)
    sb.add(wrap_color, cone(0.75 * scale, 1.75 * scale, h * 0.72, cx, cy, z0, seg=16))
    # Ribbon collar band
    sb.add("plum", cyl(1.02 * scale, 0.55 * scale, cx, cy, z0 + h * 0.24, seg=16))
    # Foliage bed tucked into top of wrapper
    z_top = z0 + h * 0.65
    sb.add("green", ellipsoid(1.7 * scale, 1.7 * scale, 0.9 * scale, cx, cy, z_top, seg=14))
    # Cluster of chunky sculpted flower heads (central + 5 surrounding)
    sb.add(bloom_color, ellipsoid(0.78 * scale, 0.78 * scale, 0.65 * scale, cx, cy, z_top + 0.85 * scale, seg=12))
    sb.add("gold", sphere(0.36 * scale, cx, cy, z_top + 1.32 * scale, seg=10))
    for i in range(5):
        a = i * (2.0 * math.pi / 5.0) + 0.3
        rx = math.cos(a) * 1.05 * scale
        ry = math.sin(a) * 1.05 * scale
        col = bloom_color if i % 2 == 0 else accent_color
        sb.add(col, ellipsoid(0.66 * scale, 0.66 * scale, 0.56 * scale, cx + rx, cy + ry, z_top + 0.55 * scale, seg=10))


def add_flower_box(
    sb: SceneBuilder,
    cx: float,
    cy: float,
    z0: float,
    scale: float = 1.0,
    box_color: str = "blush",
    bloom_color: str = "pink",
) -> None:
    """Round hatbox flower arrangement (solid cylinder + sculpted floral dome)."""
    r = 1.45 * scale
    bh = 1.9 * scale
    sb.add(box_color, cyl(r, bh, cx, cy, z0, seg=18))
    sb.add("plum", cyl(r + 0.12 * scale, 0.48 * scale, cx, cy, z0 + bh * 0.42, seg=18))
    sb.add("green", ellipsoid(r * 1.08, r * 1.08, 0.75 * scale, cx, cy, z0 + bh + 0.15 * scale, seg=14))
    for i in range(6):
        a = i * (2.0 * math.pi / 6.0)
        sb.add(
            bloom_color if i % 2 == 0 else "plum",
            sphere(0.56 * scale, cx + math.cos(a) * r * 0.58, cy + math.sin(a) * r * 0.58, z0 + bh + 0.65 * scale, seg=10),
        )
    sb.add(bloom_color, sphere(0.68 * scale, cx, cy, z0 + bh + 1.05 * scale, seg=12))
    sb.add("gold", sphere(0.32 * scale, cx, cy, z0 + bh + 1.52 * scale, seg=10))


def add_potted_plant(
    sb: SceneBuilder,
    cx: float,
    cy: float,
    z0: float,
    pot_r: float,
    pot_h: float,
    crown_r: float,
    crown_h: float,
    pot_color: str = "gold",
    kind: str = "ficus",
    bloom_color: str | None = None,
) -> None:
    """Chunky FDM-printable potted plant (sturdy pot + thick stem + connected sculpted crown)."""
    sb.add(pot_color, cone(pot_r * 0.80, pot_r, pot_h, cx, cy, z0, seg=18))
    sb.add("charcoal", cyl(pot_r * 0.88, 0.4, cx, cy, z0 + pot_h - 0.35, seg=16))
    if kind == "snake":
        # Upright tapered thick blades (min 1.1 mm thick)
        for i in range(5):
            a = i * (2.0 * math.pi / 5.0)
            bx = cx + math.cos(a) * pot_r * 0.42
            by = cy + math.sin(a) * pot_r * 0.42
            bh = crown_h * (0.78 + 0.22 * (i % 2))
            sb.add("green", cone(0.62, 0.22, bh, bx, by, z0 + pot_h - 0.2, seg=8))
        sb.add("green", cone(0.70, 0.25, crown_h * 1.05, cx, cy, z0 + pot_h - 0.2, seg=8))
    elif kind == "bush":
        # Lush low multi-lobed shrub (bougainvillea)
        zc = z0 + pot_h + crown_h * 0.38
        sb.add("green", ellipsoid(crown_r * 0.95, crown_r * 0.95, crown_h * 0.58, cx, cy, zc, seg=14))
        for i in range(6):
            a = i * (2.0 * math.pi / 6.0)
            rr = crown_r * 0.56
            sb.add("green", sphere(crown_r * 0.48, cx + math.cos(a) * rr, cy + math.sin(a) * rr, zc + (i % 2) * 0.8, seg=12))
            if bloom_color:
                sb.add(
                    bloom_color,
                    sphere(crown_r * 0.36, cx + math.cos(a + 0.3) * rr * 1.02, cy + math.sin(a + 0.3) * rr * 1.02, zc + 1.0 + (i % 2) * 0.7, seg=10),
                )
        if bloom_color:
            sb.add(bloom_color, sphere(crown_r * 0.42, cx, cy, zc + crown_h * 0.52, seg=12))
    else:
        # Ficus / fiddle / palm / monstera: sturdy trunk flaring cleanly into sculpted foliage canopy
        trunk_h = crown_h * 0.42
        sb.add("charcoal", cone(pot_r * 0.42, pot_r * 0.30, trunk_h + 0.8, cx, cy, z0 + pot_h - 0.2, seg=12))
        zc = z0 + pot_h + trunk_h + crown_h * 0.26
        # Support-free 45 deg lower foliage taper into crown
        sb.add("green", cone(pot_r * 0.32, crown_r * 0.92, crown_r * 0.75, cx, cy, z0 + pot_h + trunk_h - 0.3, seg=16))
        sb.add("green", ellipsoid(crown_r, crown_r, crown_h * 0.46, cx, cy, zc + 0.7, seg=16))
        for i in range(5):
            a = i * (2.0 * math.pi / 5.0)
            rr = crown_r * 0.52
            sb.add("green", sphere(crown_r * 0.48, cx + math.cos(a) * rr, cy + math.sin(a) * rr, zc + 0.6 + (i % 2) * 0.7, seg=12))
        sb.add("green", sphere(crown_r * 0.52, cx, cy, zc + crown_h * 0.42, seg=12))


def add_mini_character(sb: SceneBuilder, cx: float, cy: float, z0: float, yaw_deg: float, who: str) -> None:
    """
    Chunky, support-free architectural/stylized miniature figurine (~15.8 mm tall)
    representing Shah (Assembly) and Aisyah (Wrapping) in their Signature Plum uniforms!
    """
    parts: Dict[str, List[m3d.Manifold]] = {"charcoal": [], "plum": [], "cream": [], "blush": []}
    s = 1.12  # Chunky legible scale for 0.4 mm FDM nozzle

    if who == "shah":
        parts["charcoal"].append(rounded_box_z0(3.2, 2.4, 6.5, 0.7, 0.0, 0.0, -0.3, seg=12))
        parts["plum"].append(rounded_box_z0(3.8, 2.5, 4.7, 0.85, 0.0, 0.0, 5.8, seg=12))
        for sx in (-1, 1):
            parts["plum"].append(cone(0.60, 0.72, 3.8, sx * 2.0, 0.0, 6.4, seg=10))
            parts["cream"].append(sphere(0.56, sx * 2.0, 0.15, 6.3, seg=10))
        parts["cream"].append(rounded_box_z0(2.6, 0.65, 5.0, 0.2, 0.0, -1.18, 4.3, seg=8))
        parts["cream"].append(rounded_box_z0(1.7, 0.65, 2.2, 0.2, 0.0, -1.18, 8.5, seg=8))
        parts["blush"].append(cyl(0.72, 1.2, 0.0, 0.0, 10.1, seg=12))
        parts["blush"].append(ellipsoid(1.28, 1.30, 1.50, 0.0, 0.0, 12.2, seg=16))
        parts["charcoal"].append(ellipsoid(1.34, 1.36, 1.18, 0.0, 0.18, 12.75, seg=14))
        parts["charcoal"].append(box_z0(2.4, 1.35, 1.4, 0.0, 0.55, 11.45))
    else:
        parts["plum"].append(cone(1.95, 1.60, 7.1, 0.0, 0.0, -0.3, seg=18))
        parts["plum"].append(rounded_box_z0(3.4, 2.3, 3.8, 0.85, 0.0, 0.0, 6.3, seg=12))
        for sx in (-1, 1):
            parts["plum"].append(cone(0.56, 0.66, 3.4, sx * 1.85, -0.1, 6.3, seg=10))
        parts["cream"].append(rounded_box_z0(2.4, 0.65, 4.7, 0.2, 0.0, -1.20, 3.9, seg=8))
        parts["blush"].append(cone(2.15, 1.42, 2.9, 0.0, 0.0, 8.1, seg=18))
        parts["blush"].append(ellipsoid(1.42, 1.44, 1.58, 0.0, 0.08, 11.75, seg=16))
        parts["cream"].append(ellipsoid(0.98, 0.74, 1.12, 0.0, -0.80, 11.55, seg=14))

    for col, plist in parts.items():
        if not plist:
            continue
        m = m3d.Manifold.batch_boolean(plist, m3d.OpType.Add).scale([s, s, s])
        if abs(yaw_deg) > 1e-4:
            m = m.rotate([0.0, 0.0, yaw_deg])
        sb.add(col, m.translate([cx, cy, z0]))


def add_workbench(
    sb: SceneBuilder,
    cx: float,
    cy: float,
    z0: float,
    w: float,
    d: float,
    h: float,
    kind: str = "assembly",
) -> None:
    """
    Solid, FDM-friendly workbench (Assembly or Wrapping) with zero floating overhangs!
    Lower bay is cleanly filled with stacked kit boxes / wrapping rolls supporting the top.
    """
    leg = 1.4
    top_t = 1.2
    # Solid lower shelf resting on recessed dark plinth/feet so no sagging bridge underneath
    sb.add("gold", box_z0(w, d, 1.1, cx, cy, z0))
    sb.add("cream", box_z0(w - 0.8, d - 0.8, 0.9, cx, cy, z0 + 1.0))
    # Four sturdy corner gold legs
    for sx in (-1, 1):
        for sy in (-1, 1):
            sb.add("gold", box_z0(leg, leg, h - top_t, cx + sx * (w / 2 - leg / 2), cy + sy * (d / 2 - leg / 2), z0))
    # Front station nameplate strip under top
    sb.add("plum", box_z0(w * 0.44, 0.8, 1.6, cx, cy - d / 2 - 0.15, z0 + h - top_t - 1.5))

    # Solid support core items between lower shelf & tabletop so tabletop bridges effortlessly!
    inner_h = h - top_t - 1.8
    if kind == "assembly":
        # Two stacks of brick kit boxes supporting the tabletop cleanly
        for ox in (-w * 0.24, w * 0.24):
            sb.add("cream", box_z0(w * 0.34, d * 0.72, inner_h * 0.55, cx + ox, cy, z0 + 1.8))
            sb.add("plum", box_z0(w * 0.32, d * 0.70, inner_h * 0.48, cx + ox, cy, z0 + 1.8 + inner_h * 0.52))
    else:
        # Wrapping paper rolls stacked cleanly on lower shelf
        roll_r = min(1.05, inner_h * 0.28)
        for idx, (oy, col) in enumerate([(-1.2, "pink"), (0.0, "plum"), (1.2, "cream")]):
            r_cyl = m3d.Manifold.cylinder(w * 0.72, roll_r, roll_r, 14).rotate([0, 90, 0])
            sb.add(col, r_cyl.translate([cx - w * 0.36, cy + oy, z0 + 1.8 + roll_r]))
        # Central vertical support divider inside wrapping table (prevents tabletop sag)
        sb.add("gold", box_z0(1.4, d - 1.4, inner_h + 0.3, cx, cy, z0 + 1.7))

    # Tabletop
    sb.add("cream", box_z0(w + 0.4, d + 0.4, top_t, cx, cy, z0 + h - top_t))
    zt = z0 + h

    if kind == "assembly":
        # Green cutting mat
        sb.add("green", box_z0(w * 0.42, d * 0.52, 0.45, cx - w * 0.08, cy, zt))
        # Brick sorting trays
        sb.add("blush", box_z0(2.4, 2.2, 0.7, cx - w * 0.34, cy - 0.4, zt))
        sb.add("plum", box_z0(2.4, 2.0, 1.3, cx + w * 0.32, cy + 0.5, zt))
        # Bouquet being assembled
        add_bouquet(sb, cx - w * 0.05, cy - 0.2, zt + 0.3, scale=0.82, wrap_color="white", bloom_color="pink")
    else:
        # Ribbon spool rack on left end of wrapping table
        rx = cx - w * 0.38
        for sy in (-1, 1):
            sb.add("gold", cyl(0.55, 4.6, rx, cy + sy * 1.4, zt, seg=10))
        sb.add("gold", box_z0(1.1, 3.4, 0.8, rx, cy, zt + 4.0))
        # Stacked spools (supported by rack)
        for sz, col in [(1.1, "cream"), (2.3, "pink"), (3.5, "charcoal")]:
            sp = m3d.Manifold.cylinder(2.6, 0.72, 0.72, 12).rotate([90, 0, 0])
            sb.add(col, sp.translate([rx, cy + 1.3, zt + sz]))
        # Wrapping sheet + finished bouquet + gift bag
        sb.add("pink", box_z0(w * 0.32, d * 0.52, 0.38, cx + 0.2, cy, zt))
        add_bouquet(sb, cx + w * 0.24, cy + 0.2, zt, scale=0.92, wrap_color="pink", bloom_color="plum")
        sb.add("cream", box_z0(1.8, 1.1, 2.2, cx + w * 0.40, cy - 1.3, zt))


# =============================================================================
# BUILD MAIN CUTAWAY DIORAMA (Shop 1 — Interior B Luxe Boutique)
# =============================================================================
def build_shop_cutaway() -> Tuple[Dict[str, m3d.Manifold], m3d.Manifold]:
    sb = SceneBuilder()

    # ------------------------------------------------------------------
    # 1. SOLID FLAT DIORAMA BASEPLATE & FLOOR INLAYS (Z = 0..4.0 mm)
    # ------------------------------------------------------------------
    base_w = (WX_MAX - WX_MIN) * SCALE  # 114.0 mm
    base_d = (WZ_MAX - WZ_MIN) * SCALE  # 154.0 mm
    # Flat bottom with crisp 0.4 mm anti-elephant-foot bevel & 1.0 mm upper chamfer
    sb.add("white", chamfered_slab_z0(base_w, base_d, BASE_H, 0.4, 0.9, 0.0, 0.0, 0.0))

    # Interior marble floor subtle terrace (+0.25 mm inside shop footprint)
    x_in_l, x_in_r = wx2x(-6.15), wx2x(6.15)
    y_in_f, y_in_b = wz2y(0.1), wz2y(-16.05)
    sb.add("white", box_bounds(x_in_l, x_in_r, y_in_f, y_in_b, BASE_H - 0.2, BASE_H + 0.25))

    # Signature Plum marble floor inlay border (Interior B hallmark!)
    in_w = 1.2
    x_il, x_ir = wx2x(-5.55), wx2x(5.55)
    y_if, y_ib = wz2y(-0.7), wz2y(-15.4)
    z_fl = BASE_H + 0.25
    sb.add("plum", box_bounds(x_il, x_ir, y_if - in_w / 2, y_if + in_w / 2, z_fl - 0.3, z_fl + 0.35))
    sb.add("plum", box_bounds(x_il, x_ir, y_ib - in_w / 2, y_ib + in_w / 2, z_fl - 0.3, z_fl + 0.35))
    sb.add("plum", box_bounds(x_il - in_w / 2, x_il + in_w / 2, y_if, y_ib, z_fl - 0.3, z_fl + 0.35))
    sb.add("plum", box_bounds(x_ir - in_w / 2, x_ir + in_w / 2, y_if, y_ib, z_fl - 0.3, z_fl + 0.35))

    # Front Five-Foot Way subtle cream tile walkway pad
    sb.add("cream", box_bounds(wx2x(-6.3), wx2x(6.3), wz2y(2.65), wz2y(0.15), BASE_H - 0.2, BASE_H + 0.20))

    # Yellow/gold RIDER parking bay outline on right exterior walkway
    rx0, rx1 = wx2x(6.48), wx2x(7.42)
    ry0, ry1 = wz2y(-10.8), wz2y(-14.6)
    sb.add("gold", box_bounds(rx0, rx1, ry0, ry0 + 0.8, BASE_H - 0.2, BASE_H + 0.28))
    sb.add("gold", box_bounds(rx0, rx1, ry1 - 0.8, ry1, BASE_H - 0.2, BASE_H + 0.28))
    sb.add("gold", box_bounds(rx1 - 0.8, rx1, ry0, ry1, BASE_H - 0.2, BASE_H + 0.28))

    # Front Baseplate Embossed Nameplate: "AYASHA BLOOMS · BANGI"
    plate_y = -base_d / 2.0
    sb.add("plum", box_bounds(-43.0, 43.0, plate_y - 0.70, plate_y + 1.4, 0.55, BASE_H - 0.45))
    np_txt, _, _ = text_3d("AYASHA BLOOMS  •  BANGI", size_mm=2.55, depth_mm=1.05, font_path=FONT_SANS_BOLD, offset_mm=0.06)
    # Rotate upright so it faces -Y (front) cleanly
    np_txt = np_txt.rotate([90.0, 0.0, 0.0]).translate([0.0, plate_y - 0.55, BASE_H / 2.0 + 0.05])
    sb.add("cream", np_txt)

    # ------------------------------------------------------------------
    # 2. CUTAWAY SHELL WALLS (Outer White + Inner Blush/Plum, Z = BASE_H..BASE_H+WALL_H)
    # ------------------------------------------------------------------
    z_floor = BASE_H
    z_top = BASE_H + WALL_H
    xL_out, xL_in = wx2x(-6.35), wx2x(-6.35) + WALL_T
    xR_in, xR_out = wx2x(6.35) - WALL_T, wx2x(6.35)
    yB_in, yB_out = wz2y(-16.25) - WALL_T, wz2y(-16.25)
    yF_out, yF_in = wz2y(0.25), wz2y(0.25) + WALL_T
    half_t = WALL_T / 2.0

    # --- LEFT WALL (Solid: outer White, inner Blush) ---
    sb.add("white", box_bounds(xL_out, xL_out + half_t, yF_out, yB_out, z_floor - 0.4, z_top))
    sb.add("blush", box_bounds(xL_out + half_t - 0.15, xL_in, yF_in - 0.25, yB_in + 0.25, z_floor - 0.4, z_top))

    # --- BACK WALL (Solid: outer White, inner SIGNATURE PLUM!) ---
    sb.add("white", box_bounds(xL_out, xR_out, yB_out - half_t, yB_out, z_floor - 0.4, z_top))
    sb.add("plum", box_bounds(xL_in - 0.25, xR_in + 0.25, yB_in, yB_out - half_t + 0.15, z_floor - 0.4, z_top))

    # --- RIGHT WALL (Outer White + Inner Blush WITH Window & Rider Door cutouts!) ---
    r_win_y0, r_win_y1 = wz2y(-1.2), wz2y(-6.8)
    r_win_z0, r_win_z1 = wy2z(0.8), wy2z(2.85)
    r_door_y0, r_door_y1 = wz2y(-11.2), wz2y(-12.4)
    r_door_z1 = wy2z(2.2)

    r_wall_outer = box_bounds(xR_out - half_t, xR_out, yF_out, yB_out, z_floor - 0.4, z_top)
    r_wall_inner = box_bounds(xR_in, xR_out - half_t + 0.15, yF_in - 0.25, yB_in + 0.25, z_floor - 0.4, z_top)
    r_cutouts = (
        box_bounds(xR_in - 1.0, xR_out + 1.0, r_win_y0, r_win_y1, r_win_z0, r_win_z1)
        + box_bounds(xR_in - 1.0, xR_out + 1.0, r_door_y0, r_door_y1, z_floor - 0.5, r_door_z1)
    )
    sb.add("white", r_wall_outer - r_cutouts)
    sb.add("blush", r_wall_inner - r_cutouts)

    # Exterior lower blush wainscot strip along right wall
    sb.add("blush", box_bounds(xR_out - 0.2, xR_out + 0.45, wz2y(-0.2), r_door_y0 - 0.2, z_floor - 0.3, wy2z(0.75)))
    sb.add("blush", box_bounds(xR_out - 0.2, xR_out + 0.45, r_door_y1 + 0.2, yB_out - 0.4, z_floor - 0.3, wy2z(0.75)))

    # Right window charcoal frame + 2 vertical mullions (max span ~13 mm -> clean FDM bridge!)
    mull_t = 1.6
    sb.add("charcoal", box_bounds(xR_in + 0.2, xR_out - 0.2, r_win_y0 - 0.4, r_win_y1 + 0.4, r_win_z0 - 0.4, r_win_z0 + 1.1))
    sb.add("charcoal", box_bounds(xR_in + 0.2, xR_out - 0.2, r_win_y0 - 0.4, r_win_y1 + 0.4, r_win_z1 - 1.1, r_win_z1 + 0.4))
    for fy in [r_win_y0, r_win_y0 + (r_win_y1 - r_win_y0) / 3.0, r_win_y0 + 2.0 * (r_win_y1 - r_win_y0) / 3.0, r_win_y1]:
        sb.add("charcoal", box_bounds(xR_in + 0.2, xR_out - 0.2, fy - mull_t / 2, fy + mull_t / 2, r_win_z0 - 0.2, r_win_z1 + 0.2))

    # Side rider doorway frame + open glass-framed door leaf swung outward (resting on base!)
    sb.add("charcoal", box_bounds(xR_in + 0.2, xR_out - 0.2, r_door_y0 - 0.4, r_door_y0 + 1.0, z_floor - 0.3, r_door_z1 + 0.2))
    sb.add("charcoal", box_bounds(xR_in + 0.2, xR_out - 0.2, r_door_y1 - 1.0, r_door_y1 + 0.4, z_floor - 0.3, r_door_z1 + 0.2))
    sb.add("charcoal", box_bounds(xR_in + 0.2, xR_out - 0.2, r_door_y0 - 0.2, r_door_y1 + 0.2, r_door_z1 - 1.0, r_door_z1 + 0.4))
    door_w = r_door_y1 - r_door_y0 - 1.2
    door_h = r_door_z1 - z_floor - 0.8
    side_leaf = (
        box_bounds(-0.1, door_w + 0.1, -0.75, 0.75, z_floor - 0.3, z_floor + 3.2)
        + box_bounds(0.0, 1.35, -0.68, 0.68, z_floor - 0.3, z_floor + door_h)
        + box_bounds(door_w - 1.35, door_w, -0.68, 0.68, z_floor - 0.3, z_floor + door_h)
        + box_bounds(-0.1, door_w + 0.1, -0.75, 0.75, z_floor + door_h - 1.4, z_floor + door_h + 0.1)
    )
    sb.add("charcoal", side_leaf.rotate([0, 0, 14]).translate([xR_out - 0.3, r_door_y0 + 0.7, 0.0]))

    # --- FRONT SHOPFRONT WALL (Wide glazed shopfront + open double entrance doors!) ---
    f_open_x0, f_open_x1 = wx2x(-5.4), wx2x(5.4)
    f_door_x0, f_door_x1 = wx2x(-1.0), wx2x(1.0)
    f_open_z1 = wy2z(3.0)
    f_sill_z = wy2z(0.25)

    f_wall_outer = box_bounds(xL_out, xR_out, yF_out, yF_out + half_t, z_floor - 0.4, z_top)
    f_wall_inner = box_bounds(xL_in - 0.25, xR_in + 0.25, yF_out + half_t - 0.15, yF_in, z_floor - 0.4, z_top)
    f_cut = box_bounds(f_open_x0, f_open_x1, yF_out - 1.0, yF_in + 1.0, z_floor - 0.5, f_open_z1)
    sb.add("white", f_wall_outer - f_cut)
    sb.add("blush", f_wall_inner - f_cut)

    sb.add("charcoal", box_bounds(f_open_x0 - 0.4, f_door_x0 + 0.4, yF_out + 0.2, yF_in - 0.2, z_floor - 0.3, f_sill_z))
    sb.add("charcoal", box_bounds(f_door_x1 - 0.4, f_open_x1 + 0.4, yF_out + 0.2, yF_in - 0.2, z_floor - 0.3, f_sill_z))
    sb.add("charcoal", box_bounds(f_open_x0 - 0.4, f_open_x1 + 0.4, yF_out + 0.2, yF_in - 0.2, f_open_z1 - 1.2, f_open_z1 + 0.4))
    for mwx in [-5.4, -3.6, -1.8, -1.0, 1.0, 1.8, 3.6, 5.4]:
        mx = wx2x(mwx)
        sb.add("charcoal", box_bounds(mx - mull_t / 2, mx + mull_t / 2, yF_out + 0.2, yF_in - 0.2, z_floor - 0.3, f_open_z1 + 0.2))

    # Open double entrance doors swung INWARD (+Y) at 75 deg (anchored to floor!)
    fdoor_w = m2mm(0.92)
    fdoor_h = m2mm(2.25)
    for side_sign, hinge_wx in [(-1, -1.0), (1, 1.0)]:
        hx = wx2x(hinge_wx)
        leaf = (
            box_bounds(-0.1, fdoor_w + 0.1, -0.72, 0.72, z_floor - 0.3, z_floor + 3.2)
            + box_bounds(0.0, 1.35, -0.64, 0.64, z_floor - 0.3, z_floor + fdoor_h)
            + box_bounds(fdoor_w - 1.35, fdoor_w, -0.64, 0.64, z_floor - 0.3, z_floor + fdoor_h)
            + box_bounds(-0.1, fdoor_w + 0.1, -0.72, 0.72, z_floor + fdoor_h - 1.4, z_floor + fdoor_h + 0.1)
        )
        ang = 76.0 if side_sign == -1 else 104.0
        sb.add("charcoal", leaf.rotate([0, 0, ang]).translate([hx, yF_in - 0.4, 0.0]))

    # ------------------------------------------------------------------
    # 3. EXTERIOR RIGHT-SIDE AWNINGS (45° SELF-SUPPORTING!) & PLANTER
    # ------------------------------------------------------------------
    aw_y0, aw_y1 = wz2y(-0.9), wz2y(-7.1)
    aw_len = aw_y1 - aw_y0
    aw_out = 7.0
    aw_profile = np.array(
        [[0.0, z_floor + 19.0], [aw_out, z_floor + 26.0], [aw_out, z_floor + 27.4], [0.0, z_floor + 28.8]],
        dtype=np.float64,
    )
    aw_cs = m3d.CrossSection([aw_profile])
    n_stripes = 15
    stripe_w = aw_len / n_stripes
    for i in range(n_stripes):
        sy0 = aw_y0 + i * stripe_w
        st = aw_cs.extrude(stripe_w + 0.12).rotate([90.0, 0.0, 0.0]).translate([xR_out - 0.5, sy0 + stripe_w + 0.06, 0.0])
        if i % 2 == 0:
            sb.add("plum", st.translate([0.22, 0.0, 0.16]))
        else:
            sb.add("cream", st)

    # Dark plum metal rider canopy above side door — 45° self-supporting!
    rc_y0, rc_y1 = wz2y(-10.85), wz2y(-12.75)
    rc_out = 5.6
    rc_prof = np.array(
        [[0.0, z_floor + 17.8], [rc_out, z_floor + 23.4], [rc_out, z_floor + 24.6], [0.0, z_floor + 25.8]],
        dtype=np.float64,
    )
    rc_solid = m3d.CrossSection([rc_prof]).extrude(rc_y1 - rc_y0).rotate([90.0, 0.0, 0.0]).translate([xR_out - 0.5, rc_y1, 0.0])
    sb.add("plum", rc_solid)

    # Exterior flower planter box under right lounge window (wz = -4.0, w = 4.6 m)
    pl_y0, pl_y1 = wz2y(-1.7), wz2y(-6.3)
    sb.add("cream", box_bounds(xR_out - 0.2, xR_out + 4.4, pl_y0, pl_y1, z_floor - 0.3, z_floor + 4.2))
    sb.add("green", box_bounds(xR_out + 0.4, xR_out + 4.0, pl_y0 + 0.5, pl_y1 - 0.5, z_floor + 3.8, z_floor + 5.6))
    for k in range(9):
        py = pl_y0 + 2.2 + k * ((pl_y1 - pl_y0 - 4.4) / 8.0)
        sb.add("green", sphere(1.65, xR_out + 2.2, py, z_floor + 5.7, seg=10))
        sb.add("pink" if k % 2 == 0 else "plum", sphere(1.05, xR_out + 2.5, py, z_floor + 6.9, seg=10))

    # Exterior Aircon Compressor (45° wall bracket) + vertical downpipe on right wall
    ac_y = wz2y(-14.6)
    ac_prof = np.array(
        [[0.0, z_floor + 16.0], [3.8, z_floor + 19.8], [3.8, z_floor + 23.8], [0.0, z_floor + 23.8]],
        dtype=np.float64,
    )
    sb.add("white", m3d.CrossSection([ac_prof]).extrude(6.4).rotate([90, 0, 0]).translate([xR_out - 0.4, ac_y + 3.2, 0.0]))
    sb.add("charcoal", box(0.7, 2.8, 2.8, xR_out + 3.55, ac_y, z_floor + 21.8))
    sb.add("white", cyl(0.85, WALL_H + 0.3, xR_out + 0.65, yB_out - 1.4, z_floor - 0.3, seg=12))

    # ------------------------------------------------------------------
    # 4. FRONT FIVE-FOOT WAY COLUMNS, SIGN & EXTERIOR POTTED TREES
    # ------------------------------------------------------------------
    col_sz = 3.6  # 3.6 x 3.6 mm square pillars (match clip-on fascia sign sockets!)
    col_y = wz2y(2.4)
    for cwx in (-6.1, 0.0, 6.1):
        sb.add("white", box_z0(col_sz, col_sz, WALL_H + 0.3, wx2x(cwx), col_y, z_floor - 0.3))

    # Potted Ficus trees flanking the front entrance + Bougainvillea at corner
    add_potted_plant(sb, wx2x(-1.7), wz2y(0.9), z_floor - 0.25, pot_r=1.8, pot_h=3.8, crown_r=4.2, crown_h=9.0, pot_color="white", kind="ficus")
    add_potted_plant(sb, wx2x(1.7), wz2y(0.9), z_floor - 0.25, pot_r=1.8, pot_h=3.8, crown_r=4.2, crown_h=9.0, pot_color="white", kind="ficus")
    add_potted_plant(sb, wx2x(5.45), wz2y(1.15), z_floor - 0.25, pot_r=1.9, pot_h=3.4, crown_r=4.3, crown_h=6.8, pot_color="gold", kind="bush", bloom_color="pink")

    # A-frame "COME IN" sign (solid triangular wedge prism -> 100% support-free!)
    af_x, af_y = wx2x(2.4), wz2y(2.15)
    af_prof = np.array([[-1.7, -0.3], [1.7, -0.3], [0.45, 5.8], [-0.45, 5.8]], dtype=np.float64)
    af_solid = m3d.CrossSection([af_prof]).extrude(4.2).rotate([90, 0, 0]).translate([0, 2.1, 0]).rotate([0, 0, -14])
    sb.add("plum", af_solid.translate([af_x, af_y, z_floor]))

    # Street bin near front-left column
    sb.add("charcoal", cone(1.3, 1.5, 5.1, wx2x(-5.1), wz2y(1.95), z_floor - 0.3, seg=14))

    # ------------------------------------------------------------------
    # 5. TWO SIGNATURE BRUSHED-GOLD CYLINDRICAL COLUMNS
    # ------------------------------------------------------------------
    for cwz in (-5.33, -10.67):
        sb.add("gold", cyl(2.2, WALL_H + 0.3, wx2x(0.0), wz2y(cwz), z_floor - 0.3, seg=28))
        sb.add("gold", cyl(2.6, 1.3, wx2x(0.0), wz2y(cwz), z_floor - 0.3, seg=28))

    # ------------------------------------------------------------------
    # 6. BACK PLUM WALL FEATURES (Order Board, Clock, Aircon, Staff Door)
    # ------------------------------------------------------------------
    sd_x = wx2x(4.05)
    sb.add("plum", box_bounds(sd_x - 4.4, sd_x + 4.4, yB_in - 0.85, yB_in + 0.35, z_floor - 0.3, wy2z(2.25)))
    sb.add("charcoal", box_bounds(sd_x - 3.6, sd_x + 3.6, yB_in - 1.1, yB_in - 0.4, z_floor + 0.6, wy2z(2.1)))
    sb.add("plum", box_bounds(sd_x - 3.1, sd_x + 3.1, yB_in - 1.25, yB_in - 0.6, z_floor + 1.1, wy2z(2.0)))
    sb.add("gold", sphere(0.55, sd_x - 2.3, yB_in - 1.35, wy2z(1.05), seg=10))

    # Iconic 5-Column ORDER BOARD centered on back wall (wx = 0, wy = 2.15)
    ob_x, ob_w, ob_h = wx2x(0.0), m2mm(3.2), m2mm(1.65)
    ob_z0, ob_z1 = wy2z(1.32), wy2z(2.97)
    ob_prof = np.array([[0.0, ob_z0 - 1.1], [1.1, ob_z0], [1.1, ob_z1], [0.0, ob_z1]], dtype=np.float64)
    ob_board = m3d.CrossSection([ob_prof]).extrude(ob_w).rotate([90, 0, -90]).translate([ob_x + ob_w / 2.0, yB_in + 0.25, 0.0])
    sb.add("white", ob_board)
    sb.add("plum", box_bounds(ob_x - ob_w / 2 + 0.6, ob_x + ob_w / 2 - 0.6, yB_in - 1.45, yB_in - 0.5, ob_z1 - 2.4, ob_z1 - 0.5))
    col_w = (ob_w - 2.4) / 5.0
    col_colors = ["charcoal", "gold", "pink", "green", "blush"]
    for ci in range(5):
        cx0 = ob_x - ob_w / 2 + 1.2 + ci * col_w
        sb.add(col_colors[ci], box_bounds(cx0 + 0.3, cx0 + col_w - 0.3, yB_in - 1.45, yB_in - 0.7, ob_z1 - 4.0, ob_z1 - 2.7))
        n_cards = 3 if ci < 3 else 2
        for cj in range(n_cards):
            cz1 = ob_z1 - 4.4 - cj * 2.7
            sb.add("cream", box_bounds(cx0 + 0.45, cx0 + col_w - 0.45, yB_in - 1.45, yB_in - 0.7, cz1 - 2.1, cz1))

    # Wall Clock at wx = -3.2, wy = 2.85 (45° sloped back)
    clk_x, clk_z = wx2x(-3.2), wy2z(2.85)
    clk = cone(2.1, 1.8, 1.2, 0.0, 0.0, 0.0, seg=20).rotate([90, 0, 0]).translate([clk_x, yB_in + 0.25, clk_z])
    sb.add("white", clk)
    sb.add("charcoal", cone(1.4, 1.4, 0.45, 0.0, 0.0, 0.0, seg=16).rotate([90, 0, 0]).translate([clk_x, yB_in - 0.85, clk_z]))

    # Interior Aircon Unit at wx = +3.0, wy = 3.05 (45° bottom bevel!)
    iac_x = wx2x(3.0)
    iac_prof = np.array([[0.0, wy2z(2.75)], [2.6, wy2z(3.05)], [2.6, wy2z(3.38)], [0.0, wy2z(3.38)]], dtype=np.float64)
    sb.add("white", m3d.CrossSection([iac_prof]).extrude(9.6).rotate([90, 0, -90]).translate([iac_x + 4.8, yB_in + 0.25, 0.0]))

    # ------------------------------------------------------------------
    # 7. STATION 1 — KIT STOCK SHELVING WALL (Left Wall, 6 Bays)
    # ------------------------------------------------------------------
    ks_y0, ks_y1 = wz2y(-6.3), wz2y(-12.5)
    ks_d = 4.6
    ks_h = m2mm(2.25)
    sb.add("cream", box_bounds(xL_in - 0.3, xL_in + 1.1, ks_y0 + 0.15, ks_y1 - 0.15, z_floor - 0.3, z_floor + ks_h - 0.15))
    n_bays = 6
    bay_len = (ks_y1 - ks_y0) / n_bays
    for i in range(n_bays + 1):
        py = ks_y0 + i * bay_len
        sb.add("gold", box_bounds(xL_in - 0.2, xL_in + ks_d, py - 0.65, py + 0.65, z_floor - 0.3, z_floor + ks_h))
    tier_zs = [z_floor - 0.3, z_floor + 4.5, z_floor + 9.0, z_floor + 13.5]
    for ti, tz in enumerate(tier_zs):
        sh_top = z_floor + 0.95 if ti == 0 else tz + 0.98
        sb.add("cream", box_bounds(xL_in - 0.1, xL_in + ks_d - 0.15, ks_y0 + 0.15, ks_y1 - 0.15, tz, sh_top))
        box_h = 3.65 if ti < 3 else 3.25
        for bi in range(n_bays):
            by0 = ks_y0 + bi * bay_len + 0.85
            by1 = ks_y0 + (bi + 1) * bay_len - 0.85
            bmid = (by0 + by1) / 2.0
            col1 = ["plum", "cream", "pink"][(bi + ti) % 3]
            col2 = ["cream", "pink", "plum"][(bi + ti) % 3]
            sb.add(col1, box_bounds(xL_in + 0.8, xL_in + ks_d - 0.45, by0, bmid - 0.3, sh_top - 0.2, sh_top - 0.2 + box_h))
            sb.add(col2, box_bounds(xL_in + 0.8, xL_in + ks_d - 0.3, bmid + 0.3, by1, sh_top - 0.2, sh_top - 0.2 + box_h * 0.92))
    sb.add("gold", box_bounds(xL_in - 0.15, xL_in + ks_d + 0.08, ks_y0 - 0.08, ks_y1 + 0.08, z_floor + ks_h - 0.95, z_floor + ks_h + 0.08))
    sb.add("plum", box_bounds(xL_in + ks_d - 0.3, xL_in + ks_d + 0.55, ks_y0 + 14.0, ks_y1 - 14.0, z_floor + ks_h - 2.6, z_floor + ks_h + 0.6))

    # ------------------------------------------------------------------
    # 8. STATION 2 & 3 — ASSEMBLY & WRAPPING WORKBENCHES + SHAH & AISYAH
    # ------------------------------------------------------------------
    add_workbench(sb, wx2x(-3.9), wz2y(-13.6), z_floor - 0.25, m2mm(2.0), m2mm(0.86), m2mm(0.95), kind="assembly")
    add_workbench(sb, wx2x(-1.3), wz2y(-13.6), z_floor - 0.25, m2mm(2.0), m2mm(0.86), m2mm(0.95), kind="assembly")
    add_workbench(sb, wx2x(1.9), wz2y(-13.6), z_floor - 0.25, m2mm(2.0), m2mm(0.86), m2mm(0.95), kind="wrapping")
    add_workbench(sb, wx2x(4.25), wz2y(-13.6), z_floor - 0.25, m2mm(1.9), m2mm(0.86), m2mm(0.95), kind="wrapping")

    # Trolley with cartons (between stock & assembly)
    tr_x, tr_y = wx2x(-4.6), wz2y(-11.4)
    sb.add("charcoal", box_z0(4.8, 3.6, 1.7, tr_x, tr_y, z_floor - 0.3))
    sb.add("cream", box_z0(4.0, 3.0, 2.9, tr_x, tr_y, z_floor + 1.25))
    sb.add("plum", box_z0(3.4, 2.6, 2.3, tr_x, tr_y, z_floor + 3.95))
    # Carton stacks in back corners
    sb.add("cream", box_z0(4.8, 4.4, 6.3, wx2x(-5.4), wz2y(-15.2), z_floor - 0.3))
    sb.add("cream", box_z0(3.4, 3.4, 3.9, wx2x(-5.3), wz2y(-15.1), z_floor + 5.85))
    sb.add("cream", box_z0(4.2, 4.0, 5.5, wx2x(5.35), wz2y(-15.2), z_floor - 0.3))

    # SHAH (behind Assembly bench, facing front -Y) & AISYAH (behind Wrapping bench, facing front -Y)
    add_mini_character(sb, wx2x(-1.35), wz2y(-14.65), z_floor, yaw_deg=0.0, who="shah")
    add_mini_character(sb, wx2x(1.95), wz2y(-14.65), z_floor, yaw_deg=0.0, who="aisyah")

    # ------------------------------------------------------------------
    # 9. STATION 4 — READY SHELF WALL (Right Wall, 3 Bays, Populated!)
    # ------------------------------------------------------------------
    rd_y0, rd_y1 = wz2y(-7.35), wz2y(-10.75)  # 27.2 mm long
    rd_d = 4.6
    rd_h = m2mm(2.15)  # 17.2 mm tall
    sb.add("blush", box_bounds(xR_in - 1.1, xR_in + 0.3, rd_y0 + 0.15, rd_y1 - 0.15, z_floor - 0.3, z_floor + rd_h - 0.15))
    n_rbays = 3
    rbay_len = (rd_y1 - rd_y0) / n_rbays
    for i in range(n_rbays + 1):
        py = rd_y0 + i * rbay_len
        sb.add("cream", box_bounds(xR_in - rd_d, xR_in + 0.25, py - 0.65, py + 0.65, z_floor - 0.3, z_floor + rd_h))
    # 3 shelves slightly inset in X so zero coplanar seams with vertical dividers!
    for ti, tz in enumerate([z_floor - 0.3, z_floor + 5.4, z_floor + 10.8]):
        sh_top = z_floor + 1.0 if ti == 0 else tz + 1.05
        sb.add("cream", box_bounds(xR_in - rd_d + 0.15, xR_in + 0.15, rd_y0 + 0.15, rd_y1 - 0.15, tz, sh_top))
        for bi in range(n_rbays):
            bcy = rd_y0 + (bi + 0.5) * rbay_len
            bcx = xR_in - rd_d * 0.52
            if (bi + ti) % 2 == 0:
                add_bouquet(sb, bcx, bcy, sh_top - 0.15, scale=0.88, wrap_color="pink", bloom_color="plum")
            else:
                add_flower_box(sb, bcx, bcy, sh_top - 0.15, scale=0.95, box_color="cream", bloom_color="pink")
    sb.add("cream", box_bounds(xR_in - rd_d + 0.12, xR_in + 0.2, rd_y0 + 0.12, rd_y1 - 0.12, z_floor + rd_h - 1.0, z_floor + rd_h + 0.1))
    sb.add("plum", box_bounds(xR_in - rd_d - 0.55, xR_in - rd_d + 0.3, rd_y0 + 5.0, rd_y1 - 5.0, z_floor + rd_h - 2.4, z_floor + rd_h + 0.5))

    # ------------------------------------------------------------------
    # 10. STATION 5 — COUNTER + FEATURE WALL + 3D LOGO + ORDER SCREEN
    # ------------------------------------------------------------------
    ct_x, ct_y = wx2x(2.6), wz2y(-8.3)
    ct_w, ct_d, ct_h = m2mm(2.8), m2mm(0.76), m2mm(1.05)  # 22.4 x 6.1 x 8.4 mm
    sb.add("charcoal", box_z0(ct_w - 1.2, ct_d - 1.0, 1.4, ct_x, ct_y, z_floor - 0.3))
    sb.add("cream", box_z0(ct_w - 0.4, ct_d - 0.4, ct_h - 1.5, ct_x, ct_y, z_floor + 0.85))
    sb.add("gold", box_z0(ct_w, ct_d + 0.15, 0.75, ct_x, ct_y, z_floor + ct_h - 1.45))
    sb.add("white", box_z0(ct_w + 0.6, ct_d + 0.6, 1.05, ct_x, ct_y, z_floor + ct_h - 1.0))
    sb.add("plum", box_z0(ct_w * 0.48, 0.7, 3.8, ct_x, ct_y - ct_d / 2 - 0.05, z_floor + 2.4))
    sb.add("charcoal", box_z0(2.4, 1.8, 2.9, ct_x + 4.4, ct_y + 0.6, z_floor + ct_h - 0.15))
    sb.add("charcoal", box_z0(1.6, 1.4, 1.4, ct_x + 7.2, ct_y + 0.4, z_floor + ct_h - 0.15))
    add_bouquet(sb, wx2x(1.55), ct_y, z_floor + ct_h - 0.1, scale=1.02, wrap_color="plum", bloom_color="pink")
    sb.add("plum", box_z0(2.8, 2.2, 1.7, wx2x(3.6), ct_y + 0.3, z_floor + ct_h - 0.1))

    # Feature Partition Wall behind Counter (wx = 2.6, wz = -10.0)
    fw_x, fw_y = wx2x(2.6), wz2y(-10.0)
    fw_w, fw_t, fw_h = m2mm(3.35), 2.2, m2mm(2.75)
    sb.add("blush", box_z0(fw_w, fw_t, fw_h + 0.3, fw_x, fw_y, z_floor - 0.3))
    sb.add("gold", box_z0(fw_w + 0.25, fw_t + 0.25, 0.75, fw_x, fw_y, z_floor + fw_h - 0.7))

    # 3D Raised Ayasha Blooms Brick-Flower Logo on Counter Feature Wall (front -Y face!)
    fl_petals, fl_center = brick_flower_icon_3d(diameter=5.8, petal_h=0.90, stud_h=0.38, center_h=1.20)
    logo_cx = wx2x(1.65)
    logo_cz = wy2z(1.98)
    sb.add("plum", rounded_box_z0(6.6, 6.6, 1.1, 1.4, 0, 0, 0, seg=12).rotate([90, 0, 0]).translate([logo_cx, fw_y - fw_t / 2.0 + 0.35, logo_cz]))
    sb.add("pink", fl_petals.rotate([90, 0, 0]).translate([logo_cx, fw_y - fw_t / 2.0 - 0.65, logo_cz]))
    sb.add("gold", fl_center.rotate([90, 0, 0]).translate([logo_cx, fw_y - fw_t / 2.0 - 0.65, logo_cz]))
    sb.add("plum", box_z0(6.2, 0.95, 2.0, logo_cx + 6.6, fw_y - fw_t / 2.0 - 0.3, logo_cz + 0.4))
    sb.add("gold", box_z0(5.6, 0.95, 1.5, logo_cx + 6.4, fw_y - fw_t / 2.0 - 0.3, logo_cz - 1.6))

    # Live Order Screen TV mounted on right of feature wall
    tv_x, tv_z = wx2x(3.65), wy2z(1.95)
    sb.add("charcoal", box_z0(7.6, 1.2, 4.8, tv_x, fw_y - fw_t / 2.0 - 0.35, tv_z - 2.4))
    sb.add("pink", box_z0(6.2, 0.55, 0.75, tv_x, fw_y - fw_t / 2.0 - 0.95, tv_z + 1.1))
    sb.add("cream", box_z0(6.2, 0.55, 0.65, tv_x, fw_y - fw_t / 2.0 - 0.95, tv_z - 0.1))
    sb.add("cream", box_z0(6.2, 0.55, 0.65, tv_x, fw_y - fw_t / 2.0 - 0.95, tv_z - 1.2))

    # ------------------------------------------------------------------
    # 11. FRONT-LEFT DISPLAY ZONE (Flower Wall, Plinths, Table, Cabinets)
    # ------------------------------------------------------------------
    flw_y0, flw_y1 = wz2y(-1.1), wz2y(-3.7)
    flw_h = m2mm(2.6)
    sb.add("blush", box_bounds(xL_in - 0.25, xL_in + 1.35, flw_y0, flw_y1, z_floor - 0.3, z_floor + flw_h))
    rng = np.random.default_rng(42)
    for row in range(6):
        for col in range(6):
            fy = flw_y0 + 1.8 + col * ((flw_y1 - flw_y0 - 3.6) / 5.0) + float(rng.uniform(-0.4, 0.4))
            fz = z_floor + 2.2 + row * ((flw_h - 4.0) / 5.0) + float(rng.uniform(-0.4, 0.4))
            fr = float(rng.uniform(1.35, 1.95))
            fcol = ["pink", "plum", "cream", "pink"][(row * 3 + col) % 4]
            sb.add(fcol, ellipsoid(1.20, fr, fr, xL_in + 1.25, fy, fz, seg=10))

    # Two framed product posters on left wall (wz = -4.9)
    for py_off in (-2.5, 2.5):
        py = wz2y(-4.9) + py_off
        sb.add("gold", box_bounds(xL_in - 0.2, xL_in + 0.90, py - 1.9, py + 1.9, wy2z(1.45), wy2z(2.45)))
        sb.add("pink", box_bounds(xL_in + 0.5, xL_in + 1.15, py - 1.4, py + 1.4, wy2z(1.58), wy2z(2.32)))

    # 3-Tier Display Plinths at (-2.7, -2.2) with bold chunky bouquets!
    pl1_specs = [
        (wx2x(-2.7),       wz2y(-2.2),       4.6, 4.6, 7.6, "pink",  "plum"),
        (wx2x(-2.7) + 4.2, wz2y(-2.2) - 2.6, 4.2, 4.2, 5.4, "plum",  "pink"),
        (wx2x(-2.7) - 4.0, wz2y(-2.2) - 1.8, 4.0, 4.0, 4.0, "cream", "pink"),
    ]
    for px, py, pw, pd, ph, wcol, bcol in pl1_specs:
        sb.add("gold", box_z0(pw + 0.6, pd + 0.6, 1.1, px, py, z_floor - 0.3))
        sb.add("cream", box_z0(pw, pd, ph, px, py, z_floor + 0.6))
        add_bouquet(sb, px, py, z_floor + ph + 0.45, scale=1.12, wrap_color=wcol, bloom_color=bcol)

    # Round Display Table at (-3.9, -4.7) — 45° tapered pedestal (support-free!)
    dt_x, dt_y = wx2x(-3.9), wz2y(-4.7)
    dt_r, dt_h = 5.0, 6.2
    sb.add("cream", cyl(2.6, 1.2, dt_x, dt_y, z_floor - 0.3, seg=20))
    sb.add("cream", cone(1.5, dt_r * 0.92, dt_h - 1.6, dt_x, dt_y, z_floor + 0.7, seg=22))
    sb.add("white", cyl(dt_r, 1.15, dt_x, dt_y, z_floor + dt_h - 1.1, seg=24))
    add_bouquet(sb, dt_x - 2.1, dt_y + 1.2, z_floor + dt_h - 0.1, scale=0.95, wrap_color="plum", bloom_color="pink")
    add_bouquet(sb, dt_x + 2.1, dt_y + 1.0, z_floor + dt_h - 0.1, scale=0.95, wrap_color="cream", bloom_color="plum")
    add_flower_box(sb, dt_x, dt_y - 2.1, z_floor + dt_h - 0.1, scale=1.02, box_color="blush", bloom_color="pink")

    # 2-Tier Display Plinths at (-1.3, -4.6)
    for px, py, pw, ph, is_box in [
        (wx2x(-1.3), wz2y(-4.6), 4.4, 6.8, False),
        (wx2x(-1.3) + 4.0, wz2y(-4.6) + 1.8, 4.0, 4.8, True),
    ]:
        sb.add("gold", box_z0(pw + 0.6, pw + 0.6, 1.1, px, py, z_floor - 0.3))
        sb.add("cream", box_z0(pw, pw, ph, px, py, z_floor + 0.6))
        if is_box:
            add_flower_box(sb, px, py, z_floor + ph + 0.45, scale=1.08, box_color="plum", bloom_color="pink")
        else:
            add_bouquet(sb, px, py, z_floor + ph + 0.45, scale=1.12, wrap_color="pink", bloom_color="plum")

    # Front-Left Display Gondola at (-4.3, -0.95) with kit box stack
    gd_x, gd_y = wx2x(-4.3), wz2y(-0.95)
    sb.add("cream", box_z0(12.2, 4.4, 8.5, gd_x, gd_y, z_floor - 0.3))
    sb.add("gold", box_z0(12.6, 4.8, 1.1, gd_x, gd_y, z_floor - 0.3))
    for ox, col in [(-3.6, "plum"), (0.0, "pink"), (3.6, "plum")]:
        sb.add(col, box_z0(2.8, 2.8, 2.5, gd_x + ox, gd_y, z_floor + 8.05))

    # Two Glass Display Cabinets at (-1.2, -7.3) and (-2.4, -7.3)
    for gwx in (-1.2, -2.4):
        gx, gy = wx2x(gwx), wz2y(-7.3)
        gw, gd, base_ch, total_ch = 6.6, 5.6, 5.2, 16.4
        sb.add("white", box_z0(gw, gd, base_ch + 0.3, gx, gy, z_floor - 0.3))
        post = 1.35
        for sx in (-1, 1):
            for sy in (-1, 1):
                sb.add("charcoal", box_z0(post, post, total_ch - base_ch + 0.5, gx + sx * (gw / 2 - post / 2 - 0.08), gy + sy * (gd / 2 - post / 2 - 0.08), z_floor + base_ch - 0.25))
        sb.add("charcoal", box_z0(gw + 0.25, gd + 0.25, 1.35, gx, gy, z_floor + total_ch - 1.35))
        add_bouquet(sb, gx, gy, z_floor + base_ch - 0.1, scale=1.05, wrap_color="cream", bloom_color="pink")

    # ------------------------------------------------------------------
    # 12. FRONT-RIGHT WAITING LOUNGE (Rug, Plum Sofa, Blush Armchairs, Table)
    # ------------------------------------------------------------------
    # Blush rug with Signature Plum border (embedded cleanly into floor!)
    lg_x, lg_y = wx2x(3.9), wz2y(-3.7)
    sb.add("plum", box_z0(m2mm(3.4), m2mm(2.6), 0.75, lg_x, lg_y, z_fl - 0.3))
    sb.add("blush", box_z0(m2mm(3.0), m2mm(2.2), 0.92, lg_x, lg_y, z_fl - 0.3))

    # 3-Seater Signature Plum Sofa at (5.32, -3.7) facing -X (staggered dimensions -> zero coplanar slivers!)
    sf_x, sf_y = wx2x(5.32), wz2y(-3.7)
    sf_d, sf_w = 6.2, 16.4
    sofa_solid = (
        rounded_box_z0(sf_d - 0.3, sf_w - 0.4, 4.0, 0.7, 0.0, 0.0, -0.3, seg=12)
        + rounded_box_z0(2.3, sf_w - 0.2, 7.2, 0.7, sf_d / 2 - 1.15, 0.0, -0.3, seg=12)
        + rounded_box_z0(sf_d, 2.1, 5.5, 0.7, 0.0, -(sf_w / 2 - 1.05), -0.3, seg=12)
        + rounded_box_z0(sf_d, 2.1, 5.5, 0.7, 0.0, (sf_w / 2 - 1.05), -0.3, seg=12)
    )
    for oy in (-4.4, 0.0, 4.4):
        sofa_solid = sofa_solid + rounded_box_z0(3.6, 3.9, 1.2, 0.55, -0.75, oy, 3.3, seg=10)
    sb.add("plum", sofa_solid.translate([sf_x, sf_y, z_floor]))

    # Two Blush Armchairs at (2.45, -2.75) and (2.45, -4.65) (staggered -> zero coplanar slivers!)
    for ac_wz, ang in [(-2.75, -14.0), (-4.65, 14.0)]:
        ax, ay = wx2x(2.45), wz2y(ac_wz)
        chair = (
            rounded_box_z0(5.5, 5.8, 3.9, 0.7, 0.0, 0.0, -0.3, seg=12)
            + rounded_box_z0(2.1, 6.0, 6.8, 0.7, -1.85, 0.0, -0.3, seg=12)
            + rounded_box_z0(5.8, 1.7, 5.3, 0.6, 0.0, -2.25, -0.3, seg=10)
            + rounded_box_z0(5.8, 1.7, 5.3, 0.6, 0.0, 2.25, -0.3, seg=10)
        )
        sb.add("blush", chair.rotate([0, 0, ang]).translate([ax, ay, z_floor]))

    # Round Coffee Table at (3.9, -3.7) with 2 vases (45° tapered pedestal -> support-free!)
    cf_x, cf_y = wx2x(3.9), wz2y(-3.7)
    sb.add("gold", cyl(2.2, 1.1, cf_x, cf_y, z_floor - 0.3, seg=18))
    sb.add("gold", cone(1.3, 3.5, 2.9, cf_x, cf_y, z_floor + 0.6, seg=20))
    sb.add("cream", cyl(3.9, 0.95, cf_x, cf_y, z_floor + 3.2, seg=22))
    sb.add("white", cone(0.75, 0.45, 2.1, cf_x - 1.0, cf_y + 0.6, z_floor + 3.95, seg=12))
    sb.add("pink", sphere(0.78, cf_x - 1.0, cf_y + 0.6, z_floor + 6.0, seg=10))
    sb.add("blush", cone(0.65, 0.40, 1.6, cf_x + 1.0, cf_y - 0.5, z_floor + 3.95, seg=12))

    # Planter divider near counter (1.3, -6.9) + Interior Potted Plants + Doormat
    pln_x, pln_y = wx2x(1.3), wz2y(-6.9)
    sb.add("white", box_z0(3.0, 10.6, 4.7, pln_x, pln_y, z_floor - 0.3))
    for oy in (-3.4, -1.1, 1.1, 3.4):
        sb.add("green", cone(1.1, 0.45, 3.9 + (abs(oy) < 2) * 1.2, pln_x, pln_y + oy, z_floor + 4.1, seg=10))

    add_potted_plant(sb, wx2x(5.35), wz2y(-0.9), z_floor - 0.25, pot_r=1.7, pot_h=3.6, crown_r=3.4, crown_h=8.2, pot_color="gold", kind="ficus")
    add_potted_plant(sb, wx2x(5.35), wz2y(-6.2), z_floor - 0.25, pot_r=1.6, pot_h=3.4, crown_r=3.2, crown_h=7.8, pot_color="gold", kind="ficus")
    add_potted_plant(sb, wx2x(-5.25), wz2y(-5.4), z_floor - 0.25, pot_r=1.7, pot_h=3.4, crown_r=3.3, crown_h=6.8, pot_color="gold", kind="bush")
    add_potted_plant(sb, wx2x(0.95), wz2y(-9.6), z_floor - 0.25, pot_r=1.5, pot_h=3.2, crown_r=2.2, crown_h=5.2, pot_color="white", kind="snake")

    # Welcome doormat inside front door
    sb.add("plum", box_z0(9.2, 5.2, 0.75, wx2x(0.0), wz2y(-0.85), z_fl - 0.3))

    return sb.finalize_disjoint()


# =============================================================================
# BUILD CLIP-ON FRONT FASCIA SIGNBOARD (Printed flat face-up, zero supports!)
# =============================================================================
def build_fascia_sign() -> Tuple[Dict[str, m3d.Manifold], m3d.Manifold]:
    """
    Signature Plum exterior front fascia signboard matching `shop-exterior.jpg`.
    Oriented FLAT ON ITS BACK (face-up toward +Z, bottom edge at -Y) for
    razor-sharp support-free FDM printing!
    3 precision sockets on the -Y bottom edge slip cleanly onto the 3 front
    five-foot way columns (3.6 x 3.6 mm -> 4.1 x 4.1 mm socket = 0.25 mm/side fit).
    """
    sb = SceneBuilder()

    sign_w = 101.6
    sign_h = 13.0   # Upright height (laid along Y: -6.5..+6.5)
    beam_t = 5.2    # Beefy 5.2 mm white architectural backing beam (Z = 0..5.2)

    beam = rounded_box_z0(sign_w, sign_h, beam_t, 0.6, 0.0, 0.0, 0.0, seg=12)

    # 3 slip-fit column sockets on bottom (-Y) edge, open on back (Z=0) -> 4.1 mm trivial bridge!
    sock_w = 4.10   # 3.6 + 0.50 mm clearance (0.25 mm/side -> crisp FDM slip fit!)
    sock_h = 3.2    # Slips 3.2 mm cleanly onto the 3 front column tops!
    sockets: List[m3d.Manifold] = []
    for sx in (-48.8, 0.0, 48.8):
        sockets.append(
            box_bounds(
                sx - sock_w / 2.0,
                sx + sock_w / 2.0,
                -sign_h / 2.0 - 0.5,
                -sign_h / 2.0 + sock_h,
                -0.2,
                4.1,  # Leaves 1.1 mm solid white wall behind the plum fascia panel!
            )
        )
    beam = beam - m3d.Manifold.batch_boolean(sockets, m3d.OpType.Add)
    sb.add("white", beam)

    # Signature Plum fascia signboard panel on top face (Z = beam_t - 0.2 .. beam_t + 1.0)
    panel_w = sign_w - 3.2
    panel_h = sign_h - 1.6
    z_pan0 = beam_t - 0.2
    z_pan1 = beam_t + 1.0  # 6.2 mm
    sb.add("plum", rounded_box_z0(panel_w, panel_h, z_pan1 - z_pan0, 0.9, 0.0, 0.0, z_pan0, seg=12))

    # Centered Logo Lockup: 8-Petal Brick Flower Icon + "Ayasha" + 4-Stud Gold "BLOOMS" Pill
    petals, center = brick_flower_icon_3d(diameter=8.0, petal_h=0.90, stud_h=0.38, center_h=1.10)
    icon_x = -13.5
    icon_y = 0.85
    sb.add("pink", petals.translate([icon_x, icon_y, z_pan1 - 0.1]))
    sb.add("gold", center.translate([icon_x, icon_y, z_pan1 - 0.1]))

    word_x = 5.0
    ay_solid, _, _ = text_3d("Ayasha", size_mm=4.5, depth_mm=0.95, font_path=FONT_SERIF_BOLD, offset_mm=0.07)
    sb.add("cream", ay_solid.translate([word_x, 2.50, z_pan1 - 0.1]))

    pill_w, pill_h, pill_y = 18.8, 2.95, -1.20
    sb.add("gold", rounded_box_z0(pill_w, pill_h, 0.78, 0.65, word_x, pill_y, z_pan1 - 0.1, seg=10))
    for sx in (-6.4, -2.15, 2.15, 6.4):
        sb.add("gold", box_z0(2.25, 0.78, 0.78, word_x + sx, pill_y + pill_h / 2.0 + 0.2, z_pan1 - 0.1))
    bl_solid, _, _ = text_3d("BLOOMS", size_mm=1.70, depth_mm=0.58, font_path=FONT_SANS_BOLD, offset_mm=0.04, letter_spacing=0.34)
    sb.add("plum", bl_solid.translate([word_x, pill_y, z_pan1 + 0.58]))

    # Tagline along bottom: "BRICK BOUQUETS · BANGI"
    tag_solid, _, _ = text_3d("BRICK BOUQUETS  •  BANGI", size_mm=1.55, depth_mm=0.80, font_path=FONT_SANS_BOLD, offset_mm=0.05, letter_spacing=0.14)
    sb.add("cream", tag_solid.translate([0.0, -4.25, z_pan1 - 0.1]))

    return sb.finalize_disjoint()


# =============================================================================
# MESH CONVERSION & EXPORTERS (Binary STL, Colored OBJ+MTL, Multi-Color 3MF)
# =============================================================================
def manifold_to_trimesh(solid: m3d.Manifold) -> trimesh.Trimesh:
    mesh = solid.to_mesh()
    verts = np.asarray(mesh.vert_properties[:, :3], dtype=np.float64)
    faces = np.asarray(mesh.tri_verts, dtype=np.int64)
    tm = trimesh.Trimesh(vertices=verts, faces=faces, process=False)
    return tm


def export_stl(solid: m3d.Manifold, path: Path) -> trimesh.Trimesh:
    tm = manifold_to_trimesh(solid)
    tm.export(str(path), file_type="stl")
    return tm


def hex_to_rgb_f(hex_color: str) -> Tuple[float, float, float]:
    h = hex_color.lstrip("#")
    return (int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0)


def export_obj_mtl(parts: Dict[str, m3d.Manifold], obj_path: Path) -> None:
    mtl_path = obj_path.with_suffix(".mtl")
    # Write MTL
    with open(mtl_path, "w", encoding="utf-8") as mf:
        mf.write("# Ayasha Blooms 3D Print Materials\n")
        for cg in COLOR_GROUPS:
            if cg.key not in parts:
                continue
            r, g, b = hex_to_rgb_f(cg.hex_color)
            mf.write(f"\nnewmtl {cg.name}\n")
            mf.write(f"Ka {r*0.2:.4f} {g*0.2:.4f} {b*0.2:.4f}\n")
            mf.write(f"Kd {r:.4f} {g:.4f} {b:.4f}\n")
            mf.write("Ks 0.1500 0.1500 0.1500\n")
            mf.write("Ns 32.0\n")
            mf.write("d 1.0\n")
            mf.write("illum 2\n")

    # Write OBJ with cleanly named groups & materials
    v_offset = 1
    with open(obj_path, "w", encoding="utf-8") as of:
        of.write("# Ayasha Blooms FDM 3D-Printable Cutaway Miniature (Units: mm, Z-up)\n")
        of.write(f"mtllib {mtl_path.name}\n")
        for cg in COLOR_GROUPS:
            solid = parts.get(cg.key)
            if solid is None:
                continue
            mesh = solid.to_mesh()
            verts = np.asarray(mesh.vert_properties[:, :3], dtype=np.float64)
            faces = np.asarray(mesh.tri_verts, dtype=np.int64)
            of.write(f"\no {cg.name}\n")
            of.write(f"g {cg.name}\n")
            of.write(f"usemtl {cg.name}\n")
            for v in verts:
                of.write(f"v {v[0]:.4f} {v[1]:.4f} {v[2]:.4f}\n")
            for f in faces:
                of.write(f"f {f[0]+v_offset} {f[1]+v_offset} {f[2]+v_offset}\n")
            v_offset += len(verts)


def export_3mf_assemblies(
    assemblies: List[Tuple[str, Dict[str, m3d.Manifold], Tuple[float, float, float]]],
    out_path: Path,
) -> None:
    """
    Write a standards-compliant 3MF 1.2.3 archive with:
      - unit="millimeter"
      - <basematerials id="1"> with exact Ayasha Blooms hex colors
      - Each color body as a cleanly named watertight <object> with pid="1" pindex="i"
      - Wrapped in a parent assembly <object><components>...</components></object> so
        Bambu Studio, OrcaSlicer, PrusaSlicer, and Cura keep every color component
        locked in exact 3D registration (never collapsing elevated flowers/awnings to Z=0!).
    """
    NS_CORE = "http://schemas.microsoft.com/3dmanufacturing/core/2015/02"
    ET.register_namespace("", NS_CORE)

    model = ET.Element(
        f"{{{NS_CORE}}}model",
        {
            "unit": "millimeter",
            "{http://www.w3.org/XML/1998/namespace}lang": "en-US",
        },
    )
    meta_title = ET.SubElement(model, f"{{{NS_CORE}}}metadata", {"name": "Title"})
    meta_title.text = "Ayasha Blooms 3D Shop Cutaway Miniature"
    meta_app = ET.SubElement(model, f"{{{NS_CORE}}}metadata", {"name": "Application"})
    meta_app.text = "Ayasha Blooms Manifold3D CAD Builder"

    resources = ET.SubElement(model, f"{{{NS_CORE}}}resources")

    # Base materials palette (id="1")
    basemats = ET.SubElement(resources, f"{{{NS_CORE}}}basematerials", {"id": "1"})
    color_idx: Dict[str, int] = {}
    for idx, cg in enumerate(COLOR_GROUPS):
        color_idx[cg.key] = idx
        ET.SubElement(
            basemats,
            f"{{{NS_CORE}}}base",
            {"name": cg.name, "displaycolor": cg.hex_color.upper() + "FF"},
        )

    build = ET.SubElement(model, f"{{{NS_CORE}}}build")
    next_id = 2

    for asm_name, parts, (tx, ty, tz) in assemblies:
        comp_ids: List[int] = []
        for cg in COLOR_GROUPS:
            solid = parts.get(cg.key)
            if solid is None:
                continue
            oid = next_id
            next_id += 1
            comp_ids.append(oid)
            pidx = str(color_idx[cg.key])
            obj_el = ET.SubElement(
                resources,
                f"{{{NS_CORE}}}object",
                {
                    "id": str(oid),
                    "name": f"{asm_name}__{cg.name}" if len(assemblies) > 1 else cg.name,
                    "type": "model",
                    "pid": "1",
                    "pindex": pidx,
                },
            )
            mesh_el = ET.SubElement(obj_el, f"{{{NS_CORE}}}mesh")
            verts_el = ET.SubElement(mesh_el, f"{{{NS_CORE}}}vertices")
            tris_el = ET.SubElement(mesh_el, f"{{{NS_CORE}}}triangles")

            m = solid.to_mesh()
            verts = np.asarray(m.vert_properties[:, :3], dtype=np.float64)
            faces = np.asarray(m.tri_verts, dtype=np.int64)
            for v in verts:
                ET.SubElement(
                    verts_el,
                    f"{{{NS_CORE}}}vertex",
                    {"x": f"{v[0]:.4f}", "y": f"{v[1]:.4f}", "z": f"{v[2]:.4f}"},
                )
            for f in faces:
                ET.SubElement(
                    tris_el,
                    f"{{{NS_CORE}}}triangle",
                    {"v1": str(int(f[0])), "v2": str(int(f[1])), "v3": str(int(f[2])), "pid": "1", "pindex": pidx},
                )

        # Parent assembly object locking all color parts together
        asm_id = next_id
        next_id += 1
        asm_el = ET.SubElement(
            resources,
            f"{{{NS_CORE}}}object",
            {"id": str(asm_id), "name": asm_name, "type": "model"},
        )
        comps_el = ET.SubElement(asm_el, f"{{{NS_CORE}}}components")
        for cid in comp_ids:
            ET.SubElement(comps_el, f"{{{NS_CORE}}}component", {"objectid": str(cid)})

        item_attrs = {"objectid": str(asm_id)}
        if abs(tx) > 1e-6 or abs(ty) > 1e-6 or abs(tz) > 1e-6:
            item_attrs["transform"] = f"1 0 0 0 1 0 0 0 1 {tx:.4f} {ty:.4f} {tz:.4f}"
        ET.SubElement(build, f"{{{NS_CORE}}}item", item_attrs)

    model_xml = '<?xml version="1.0" encoding="UTF-8"?>\n' + ET.tostring(model, encoding="unicode")

    content_types = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n'
        '  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml" />\n'
        '  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml" />\n'
        "</Types>\n"
    )
    rels = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n'
        '  <Relationship Target="/3D/3dmodel.model" Id="rel0" '
        'Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel" />\n'
        "</Relationships>\n"
    )

    with zipfile.ZipFile(out_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        zf.writestr("[Content_Types].xml", content_types)
        zf.writestr("_rels/.rels", rels)
        zf.writestr("3D/3dmodel.model", model_xml)


def verify_mesh(label: str, tm: trimesh.Trimesh) -> None:
    bmin, bmax = tm.bounds
    dims = bmax - bmin
    print(
        f"[{label}] verts={len(tm.vertices):,} tris={len(tm.faces):,} | "
        f"size={dims[0]:.2f} x {dims[1]:.2f} x {dims[2]:.2f} mm | "
        f"Z=[{bmin[2]:.3f}, {bmax[2]:.3f}] | "
        f"watertight={tm.is_watertight} volume={tm.volume/1000.0:.2f} cm3"
    )
    assert tm.is_watertight, f"{label} is NOT watertight!"
    assert abs(bmin[2]) < 0.02, f"{label} bottom Z is not at 0.0 (got {bmin[2]:.4f})!"


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    print("Building Ayasha Blooms Cutaway Miniature Shop (1:125 FDM)...")
    shop_parts, shop_union = build_shop_cutaway()

    print("Building Clip-On Front Fascia Signboard...")
    fascia_parts, fascia_union = build_fascia_sign()

    # Export Main Cutaway Shop
    shop_stl_path = OUT_DIR / "ayasha-blooms-shop-cutaway.stl"
    shop_obj_path = OUT_DIR / "ayasha-blooms-shop-cutaway.obj"
    shop_3mf_path = OUT_DIR / "ayasha-blooms-shop-cutaway.3mf"

    shop_tm = export_stl(shop_union, shop_stl_path)
    verify_mesh("shop-cutaway.stl", shop_tm)
    export_obj_mtl(shop_parts, shop_obj_path)
    export_3mf_assemblies([("Ayasha_Blooms_Shop_Cutaway", shop_parts, (0.0, 0.0, 0.0))], shop_3mf_path)

    # Verify individual color groups are all watertight
    for k, m in shop_parts.items():
        ctm = manifold_to_trimesh(m)
        assert ctm.is_watertight, f"Shop color part {k} is NOT watertight!"
    print(f"  -> All {len(shop_parts)} shop color parts verified 100% watertight & disjoint!")

    # Export Clip-On Fascia Signboard
    fascia_stl_path = OUT_DIR / "ayasha-blooms-fascia-sign.stl"
    fascia_obj_path = OUT_DIR / "ayasha-blooms-fascia-sign.obj"
    fascia_3mf_path = OUT_DIR / "ayasha-blooms-fascia-sign.3mf"

    fascia_tm = export_stl(fascia_union, fascia_stl_path)
    verify_mesh("fascia-sign.stl", fascia_tm)
    export_obj_mtl(fascia_parts, fascia_obj_path)
    export_3mf_assemblies([("Ayasha_Blooms_Fascia_Sign", fascia_parts, (0.0, 0.0, 0.0))], fascia_3mf_path)
    for k, m in fascia_parts.items():
        ctm = manifold_to_trimesh(m)
        assert ctm.is_watertight, f"Fascia color part {k} is NOT watertight!"
    print(f"  -> All {len(fascia_parts)} fascia color parts verified 100% watertight & disjoint!")

    # Export Combined Ready-to-Slice Single Build Plate 3MF (fits 180x180 A1 Mini!)
    plate_3mf_path = OUT_DIR / "ayasha-blooms-complete-plate.3mf"
    # Shop spans Y=[-77.0, +77.0]; place Fascia flat at Y = -77.0 - 5.5 - 6.3 = -88.8 mm
    # Shift both by +6.0 mm in Y so combined plate is centered in Y: [-89.1, +83.0] -> total 172 mm!
    export_3mf_assemblies(
        [
            ("Ayasha_Blooms_Shop_Cutaway", shop_parts, (0.0, 8.0, 0.0)),
            ("Ayasha_Blooms_Fascia_Sign", fascia_parts, (0.0, -80.5, 0.0)),
        ],
        plate_3mf_path,
    )

    print("\nGenerated files:")
    for p in sorted(OUT_DIR.glob("ayasha-blooms-*")):
        print(f"  {p.name:40s}  {p.stat().st_size / 1024:8.1f} KB")


if __name__ == "__main__":
    main()
