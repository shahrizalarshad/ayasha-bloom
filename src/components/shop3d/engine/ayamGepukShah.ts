import type * as THREE_NS from "three";
import type { ShopAtmospherePreset } from "@/lib/shop3d";
import {
  THREE,
  RoundedBoxGeometry,
  FONT_SANS,
  box,
  cyl,
  mat,
  mesh,
  group,
  panel,
  canvasTex,
  planks,
  tiles,
  brickTex,
  people,
  env,
} from "./lib/index.js";

// Logo 1 ("Lesung Bold") modern franchise palette — flat, crisp, zero gold
const RED = "#D63322";
const RED_DARK = "#A82417";
const CHARCOAL = "#1C1917";
const CHARCOAL_MID = "#2B2724";
const CREAM = "#FAF6EE";
const SANDSTONE = "#EFE7DA";
const FLAME_YELLOW = "#FFC436";
const TEAK = "#8B5A2B";
const TEAK_LIGHT = "#A8703C";
const TERRACOTTA = "#B55239";
const PI = Math.PI;

export type BuiltAyamGepukShah = {
  root: THREE_NS.Group;
  upperStorey: THREE_NS.Group;
  setAtmosphere: (preset: ShopAtmospherePreset) => void;
  setCutaway: (enabled: boolean) => void;
};

/** Draws our crisp Logo 1 ("Lesung Bold") mark centered at (cx, cy) with given size. */
function drawLesungMark(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  opts: { bg?: string | null; bowl?: string; flame?: string } = {},
) {
  const s = size / 208;
  const bg = opts.bg === undefined ? RED : opts.bg;
  const bowl = opts.bowl ?? CREAM;
  const flame = opts.flame ?? FLAME_YELLOW;

  g.save();
  g.translate(cx, cy);
  g.scale(s, s);

  if (bg) {
    g.fillStyle = bg;
    g.beginPath();
    g.roundRect(-104, -104, 208, 208, 46);
    g.fill();
  }

  // Angled geometric pestle (alu)
  g.fillStyle = bowl;
  g.beginPath();
  g.moveTo(10, -6);
  g.lineTo(54, -62);
  g.bezierCurveTo(60, -70, 72, -66, 69, -54);
  g.lineTo(38, -6);
  g.closePath();
  g.fill();

  // Single bold spice flame tear
  g.fillStyle = flame;
  g.beginPath();
  g.moveTo(-18, -18);
  g.bezierCurveTo(-30, -38, -20, -64, -2, -76);
  g.bezierCurveTo(6, -58, 14, -44, 6, -24);
  g.bezierCurveTo(2, -16, -12, -14, -18, -18);
  g.closePath();
  g.fill();

  // Mortar rim (pill)
  g.fillStyle = bowl;
  g.beginPath();
  g.roundRect(-68, -12, 136, 19, 9.5);
  g.fill();

  // Mortar bowl semicircle
  g.beginPath();
  g.moveTo(-60, 15);
  g.lineTo(60, 15);
  g.bezierCurveTo(57, 54, 32, 74, 0, 74);
  g.bezierCurveTo(-32, 74, -57, 54, -60, 15);
  g.closePath();
  g.fill();

  // Mortar foot
  g.beginPath();
  g.roundRect(-32, 79, 64, 11, 5.5);
  g.fill();

  g.restore();
}

/** 2-Lot Giant Lightbox Fascia Texture (2048x320) matching Franchise Logo 1 pixel-for-pixel. */
function makeGiantFasciaTex() {
  return canvasTex(2048, 320, (g: CanvasRenderingContext2D, w: number, h: number) => {
    // Deep matte charcoal fluted aluminium background
    g.fillStyle = CHARCOAL;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(255,255,255,0.03)";
    for (let x = 0; x < w; x += 22) g.fillRect(x, 0, 9, h);

    // Bold signature Vermilion Red bottom franchise stripe
    g.fillStyle = RED;
    g.fillRect(0, h - 24, w, 24);
    // Crisp top thin cream-warm highlight edge
    g.fillStyle = "rgba(250,246,238,0.14)";
    g.fillRect(0, 0, w, 4);

    // Space reserved on left (x = 0..400) for the 3D protruding Red Squircle Medallion!
    // Main Bold Franchise Typography: AYAM GEPUK  [ SHAH ] (generous breathing room before red pill)
    g.textBaseline = "middle";
    g.textAlign = "left";
    g.font = `900 120px "Avenir Next", "Helvetica Neue", ${FONT_SANS}`;
    g.fillStyle = CREAM;
    g.fillText("AYAM GEPUK", 436, 136);

    // Signature Vermilion Red Pill for SHAH
    const pillX = 1412;
    const pillY = 58;
    const pillW = 516;
    const pillH = 148;
    g.fillStyle = RED;
    g.beginPath();
    g.roundRect(pillX, pillY, pillW, pillH, 30);
    g.fill();
    g.font = `900 124px "Avenir Next", "Helvetica Neue", ${FONT_SANS}`;
    g.textAlign = "center";
    g.fillStyle = CREAM;
    g.fillText("SHAH", pillX + pillW / 2, pillY + pillH / 2 + 4);

    // Crisp wide-tracked franchise tagline underneath
    g.font = `700 34px "Avenir Next", "Helvetica Neue", ${FONT_SANS}`;
    g.textAlign = "left";
    g.fillStyle = "#D8CFC4";
    try {
      g.letterSpacing = "11px";
    } catch {
      // Fallback when letterSpacing unsupported
    }
    g.fillText("SAMBAL ULEK SEGAR  ·  AYAM RANGUP", 440, 246);
    try {
      g.letterSpacing = "0px";
    } catch {
      // Ignore
    }
  });
}

/** 3D Protruding Squircle Medallion Face Texture (512x512). */
function makeMedallionTex() {
  return canvasTex(512, 512, (g: CanvasRenderingContext2D, w: number, h: number) => {
    g.fillStyle = RED;
    g.fillRect(0, 0, w, h);
    // Subtle inner clean cream frame border
    g.strokeStyle = "rgba(250,246,238,0.22)";
    g.lineWidth = 10;
    g.beginPath();
    g.roundRect(18, 18, w - 36, h - 36, 86);
    g.stroke();
    drawLesungMark(g, w / 2, h / 2, 410, { bg: null, bowl: CREAM, flame: FLAME_YELLOW });
  });
}

/** Illuminated 4-Screen Franchise Digital Menu Board Texture (1536x384). */
function makeDigitalMenuTex() {
  return canvasTex(1536, 384, (g: CanvasRenderingContext2D, w: number, h: number) => {
    g.fillStyle = "#161413";
    g.fillRect(0, 0, w, h);

    const panels = [
      { title: "SET GEPUK ORI", price: "RM 12.90", accent: RED, items: ["Ayam Goreng Rangup", "Nasi Putih + Kubis", "Sambal Ulek Level 1-5", "Tahu & Tempe Goreng"] },
      { title: "SET GEPUK KACANG", price: "RM 14.90", accent: "#E07A1F", items: ["Ayam Rangup Jumbo", "Sambal Kacang Gajus", "Nasi + Ulam Segar", "Sup Kosong Panas"] },
      { title: "SET KELUARGA (4 PAX)", price: "RM 49.90", accent: RED, items: ["4x Ayam Gepuk Penuh", "4x Nasi + 4x Teh Ais", "3x Jenis Sambal Ulek", "Platter Tempe & Tahu"] },
      { title: "TAHAP PEDAS", price: "LVL 1–5", accent: FLAME_YELLOW, items: ["LVL 1 · Manja", "LVL 2 · Biasa", "LVL 3 · Padu", "LVL 4-5 · Berapi!"] },
    ];

    const pad = 18;
    const pw = (w - pad * 5) / 4;
    panels.forEach((p, idx) => {
      const x0 = pad + idx * (pw + pad);
      g.fillStyle = "#221E1C";
      g.beginPath();
      g.roundRect(x0, 18, pw, h - 36, 16);
      g.fill();

      // Top colored header strip
      g.fillStyle = p.accent;
      g.beginPath();
      g.roundRect(x0, 18, pw, 68, [16, 16, 0, 0]);
      g.fill();

      g.fillStyle = p.accent === FLAME_YELLOW ? CHARCOAL : CREAM;
      g.font = `800 24px "Avenir Next", ${FONT_SANS}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(p.title, x0 + pw / 2, 52);

      // Price badge
      g.fillStyle = FLAME_YELLOW;
      g.font = `900 36px "Avenir Next", ${FONT_SANS}`;
      g.fillText(p.price, x0 + pw / 2, 134);

      // Menu bullet rows
      g.fillStyle = "#EAE2D7";
      g.font = `600 21px "Avenir Next", ${FONT_SANS}`;
      p.items.forEach((line, li) => {
        g.fillText(line, x0 + pw / 2, 192 + li * 40);
      });
    });
  });
}

/** Stairwell Feature Graphic Wall ("LEVEL 1-5 TAHAP PEDAS"). */
function makeSpiceWallTex() {
  return canvasTex(512, 768, (g: CanvasRenderingContext2D, w: number, h: number) => {
    g.fillStyle = CREAM;
    g.fillRect(0, 0, w, h);
    g.fillStyle = CHARCOAL;
    g.font = `900 44px "Avenir Next", ${FONT_SANS}`;
    g.textAlign = "center";
    g.fillText("TAHAP PEDAS", w / 2, 76);
    g.fillStyle = RED;
    g.font = `800 34px "Avenir Next", ${FONT_SANS}`;
    g.fillText("LEVEL 1 – 5", w / 2, 126);

    // Thermometer meter bar
    const levels = [
      { lbl: "LVL 5 · BERAPI!", col: "#B91C1C" },
      { lbl: "LVL 4 · EXTRA", col: "#D63322" },
      { lbl: "LVL 3 · PADU", col: "#EA580C" },
      { lbl: "LVL 2 · BIASA", col: "#F59E0B" },
      { lbl: "LVL 1 · MANJA", col: "#FACC15" },
    ];
    levels.forEach((lv, i) => {
      const y = 178 + i * 96;
      g.fillStyle = lv.col;
      g.beginPath();
      g.roundRect(56, y, w - 112, 70, 18);
      g.fill();
      g.fillStyle = i >= 3 ? CHARCOAL : CREAM;
      g.font = `800 28px "Avenir Next", ${FONT_SANS}`;
      g.textBaseline = "middle";
      g.fillText(lv.lbl, w / 2, y + 35);
    });
    drawLesungMark(g, w / 2, 696, 86, { bg: RED, bowl: CREAM, flame: FLAME_YELLOW });
  });
}

/** Sidewalk A-Frame Promo Poster Texture. */
function makePromoStandTex() {
  return canvasTex(384, 576, (g: CanvasRenderingContext2D, w: number, h: number) => {
    g.fillStyle = CHARCOAL;
    g.fillRect(0, 0, w, h);
    g.fillStyle = RED;
    g.fillRect(0, 0, w, 18);
    g.fillRect(0, h - 18, w, 18);
    drawLesungMark(g, w / 2, 122, 146, { bg: RED, bowl: CREAM, flame: FLAME_YELLOW });
    g.fillStyle = CREAM;
    g.textAlign = "center";
    g.font = `900 38px "Avenir Next", ${FONT_SANS}`;
    g.fillText("AYAM GEPUK", w / 2, 248);
    g.fillStyle = RED;
    g.beginPath();
    g.roundRect(w / 2 - 86, 272, 172, 54, 12);
    g.fill();
    g.fillStyle = CREAM;
    g.font = `900 36px "Avenir Next", ${FONT_SANS}`;
    g.fillText("SHAH", w / 2, 311);
    g.fillStyle = FLAME_YELLOW;
    g.font = `900 44px "Avenir Next", ${FONT_SANS}`;
    g.fillText("RM 12.90", w / 2, 400);
    g.fillStyle = "#E5DDD3";
    g.font = `700 22px "Avenir Next", ${FONT_SANS}`;
    g.fillText("SET ORI + SAMBAL ULEK", w / 2, 450);
    g.fillText("DINE-IN · 2 TINGKAT", w / 2, 492);
    g.fillStyle = FLAME_YELLOW;
    g.font = `700 20px "Avenir Next", ${FONT_SANS}`;
    g.fillText("BUKA SETIAP HARI", w / 2, 532);
  });
}

/** Glowing interior wall neon / brand banner texture. */
function makeWallBannerTex(text: string, sub: string, bg: string, fg: string, accent: string) {
  return canvasTex(1024, 256, (g: CanvasRenderingContext2D, w: number, h: number) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = accent;
    g.fillRect(0, h - 14, w, 14);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = fg;
    g.font = `900 84px "Avenir Next", ${FONT_SANS}`;
    g.fillText(text, w / 2, 108);
    g.fillStyle = accent;
    g.font = `800 36px "Avenir Next", ${FONT_SANS}`;
    g.fillText(sub, w / 2, 192);
  });
}

/**
 * Builds the complete 2-Storey Double-Lot Flagship Restaurant "AYAM GEPUK SHAH"
 * with Logo 1 ("Lesung Bold") giant 12m signboard spanning 2 lots, walkable ground-floor
 * Live Ulek Sambal kitchen & dining room, staircase, and visible 2nd-floor dining hall.
 */
export function buildAyamGepukShah(opts: {
  x: number;
  z: number;
  parent?: THREE_NS.Object3D | null;
  initialPreset?: ShopAtmospherePreset;
}): BuiltAyamGepukShah {
  const { x, z, parent, initialPreset = "morning" } = opts;
  const W = 12.16; // Double-lot width cleanly filling [-6.08, +6.08] without Z-fighting neighbors
  const D = 18.0;
  const ZF = D / 2; // +9.0 (front street facade plane)
  const ZS = ZF - 2.2; // +6.8 (ground-floor glass shopfront behind kaki-lima)
  const GH = 3.85; // Ground floor ceiling height (matches Ayasha Blooms)
  const UH = 3.7; // Upper storey height (3.95 -> 7.65, parapet to 8.15)
  const TOP_Y = 7.55;

  const root = group(x, 0, z, 0, parent ?? undefined) as THREE_NS.Group;
  const upperStorey = group(0, 0, 0, 0, root) as THREE_NS.Group;

  // Shared PBR Materials
  const sandstoneMat = mat(SANDSTONE, { roughness: 0.85 });
  const charcoalMat = mat(CHARCOAL, { roughness: 0.52, metalness: 0.15 });
  const charcoalSoft = mat(CHARCOAL_MID, { roughness: 0.65 });
  const redMat = mat(RED, { roughness: 0.55 });
  const redDarkMat = mat(RED_DARK, { roughness: 0.65 });
  const creamWallMat = mat(CREAM, { roughness: 0.82 });
  const brickMat = new THREE.MeshStandardMaterial({ map: brickTex(TERRACOTTA, [4, 2]), roughness: 0.88 });
  const teakMat = new THREE.MeshStandardMaterial({ map: planks(TEAK, TEAK_LIGHT, [3, 2]), roughness: 0.62 });
  const terrazzoMat = new THREE.MeshStandardMaterial({ map: tiles("#e5dfd3", "#d4ccbe", 4, [6, 6], 0.04), roughness: 0.48 });
  const walkwayMat = new THREE.MeshStandardMaterial({ map: tiles("#cfc6b8", "#b9afa0", 4, [6, 2], 0.04), roughness: 0.72 });
  const oakFloorMat = new THREE.MeshStandardMaterial({ map: planks("#b48350", "#9e6f3f", [5, 4]), roughness: 0.58 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: "#e6f2f5",
    transparent: true,
    opacity: 0.22,
    roughness: 0.08,
    metalness: 0.05,
    depthWrite: false,
  });
  const blackFrameMat = mat("#191817", { roughness: 0.42, metalness: 0.35 });
  const steelMat = mat("#c6cbd0", { roughness: 0.28, metalness: 0.78 });
  const graniteMat = mat("#262423", { roughness: 0.25, metalness: 0.12 });
  const warmWoodTableMat = mat("#9a6739", { roughness: 0.52 });
  const leatherTanMat = mat("#9b5a34", { roughness: 0.55 });
  const chickenGoldMat = mat("#d98b26", { roughness: 0.55 });
  const sambalRedMat = mat("#b82214", { roughness: 0.35 });
  const riceWhiteMat = mat("#f6f3eb", { roughness: 0.85 });
  const leafGreenMat = mat("#3d6e35", { roughness: 0.78 });

  // Dynamic emissive materials (controlled by Morning/Afternoon/Golden/Dusk/Night!)
  const sconceGlowMat = new THREE.MeshStandardMaterial({
    color: "#fff5dc",
    emissive: new THREE.Color("#ffbe6b"),
    emissiveIntensity: 0.7,
    roughness: 0.3,
  });
  const ledStripMat = new THREE.MeshStandardMaterial({
    color: "#fff7e8",
    emissive: new THREE.Color("#ffdca3"),
    emissiveIntensity: 1.1,
    roughness: 0.2,
  });
  const pendantGlowMat = new THREE.MeshStandardMaterial({
    color: "#ffebd0",
    emissive: new THREE.Color("#ffb65c"),
    emissiveIntensity: 1.4,
    roughness: 0.45,
  });
  const neonMat = new THREE.MeshStandardMaterial({
    color: "#fff4e6",
    emissive: new THREE.Color("#ff5b35"),
    emissiveIntensity: 1.3,
    roughness: 0.3,
  });

  // =========================================================================
  // 1. STRUCTURAL SHELL — GROUND FLOOR (Walkable depth z_local = -2.2..+6.8)
  // =========================================================================
  const RD = 9.0; // Deep open restaurant hall (z_local from +6.8 back to -2.2)
  // Back utility / rear kitchen solid block (z_local = -9.0..-2.2)
  box(W, GH, D - 2.2 - RD, sandstoneMat, 0, GH / 2, -ZF + (D - 2.2 - RD) / 2, root);
  // Left & Right party walls for ground dining hall
  box(0.18, GH, RD, creamWallMat, -W / 2 + 0.09, GH / 2, ZS - RD / 2, root);
  box(0.18, GH, RD, creamWallMat, W / 2 - 0.09, GH / 2, ZS - RD / 2, root);
  // Ground interior terrazzo floor & kaki-lima walkway floor
  box(W - 0.2, 0.08, RD, terrazzoMat, 0, 0.04, ZS - RD / 2, root);
  box(W, 0.06, 2.5, walkwayMat, 0, 0.03, ZF - 1.15, root);
  // Ground floor interior ceiling + warm acoustic teak ceiling slats
  box(W - 0.2, 0.14, RD, creamWallMat, 0, GH - 0.04, ZS - RD / 2, root);
  for (let sx = -5.2; sx <= 5.2; sx += 0.8) {
    box(0.12, 0.08, RD - 0.8, teakMat, sx, GH - 0.14, ZS - RD / 2, root);
  }
  // Recessed interior LED ceiling light bars (ground floor)
  for (const lz of [ZS - 1.7, ZS - 4.4, ZS - 6.8]) {
    box(8.8, 0.04, 0.14, ledStripMat, -0.4, GH - 0.12, lz, root);
  }

  // Kaki-Lima Veranda Ceiling, Columns (3 bold piers with brick dado + charcoal shaft + sconces)
  box(W, 0.24, 2.35, charcoalSoft, 0, GH + 0.02, ZF - 1.12, root);
  box(W - 0.4, 0.04, 0.1, ledStripMat, 0, GH - 0.11, ZF - 1.05, root);

  for (const cx of [-5.86, 0, 5.86]) {
    // Terracotta brick lower dado (0..1.3m)
    box(0.46, 1.3, 0.52, brickMat, cx, 0.65, ZF - 0.26, root);
    // Matte charcoal upper column shaft
    box(0.42, GH - 1.3, 0.46, charcoalMat, cx, 1.3 + (GH - 1.3) / 2, ZF - 0.26, root);
    // Thin vermilion brand accent collar band
    box(0.45, 0.07, 0.49, redMat, cx, 1.32, ZF - 0.26, root);
    // Up-Down architectural exterior wall sconce
    box(0.11, 0.34, 0.12, blackFrameMat, cx, 2.55, ZF + 0.04, root);
    box(0.09, 0.06, 0.09, sconceGlowMat, cx, 2.74, ZF + 0.04, root);
    box(0.09, 0.06, 0.09, sconceGlowMat, cx, 2.36, ZF + 0.04, root);
  }

  // Sleek Matte-Charcoal Exterior Canopy + Striped Charcoal-Vermilion Awning across both lots
  box(W, 0.12, 1.15, charcoalMat, 0, 3.45, ZF + 0.52, root);
  box(W - 0.2, 0.03, 0.06, ledStripMat, 0, 3.38, ZF + 0.92, root);
  // Subtle striped awning valance under canopy (12 alternating charcoal & vermilion ribs)
  const nStripes = 16;
  const sw = (W - 0.5) / nStripes;
  for (let i = 0; i < nStripes; i++) {
    const sx = -(W - 0.5) / 2 + sw * (i + 0.5);
    box(sw - 0.01, 0.24, 0.05, i % 2 === 0 ? charcoalMat : redMat, sx, 3.28, ZF + 1.05, root);
  }

  // =========================================================================
  // 2. GROUND-FLOOR SHOPFRONT — BIFOLD GLASS, OPEN ENTRANCE & TAKEAWAY WINDOW
  // =========================================================================
  const oh = 3.15;
  // Top transom lintel above shopfront
  box(W - 0.36, GH - oh, 0.24, charcoalMat, 0, oh + (GH - oh) / 2, ZS, root);
  // Left & right terracotta brick framing piers
  box(0.42, oh, 0.26, brickMat, -W / 2 + 0.36, oh / 2, ZS, root);
  box(0.42, oh, 0.26, brickMat, W / 2 - 0.36, oh / 2, ZS, root);

  // Left lot crystal-clear glass showcase window (x_local = -5.5..-1.35) showing Live Ulek Sambal!
  box(4.15, 0.72, 0.2, brickMat, -3.42, 0.36, ZS, root); // low brick knee wall
  box(4.15, 0.06, 0.24, graniteMat, -3.42, 0.75, ZS, root); // granite sill
  box(4.12, oh - 0.78, 0.02, glassMat, -3.42, 0.78 + (oh - 0.78) / 2, ZS, root);
  for (const mx of [-5.48, -4.1, -2.72, -1.36]) {
    box(0.06, oh, 0.08, blackFrameMat, mx, oh / 2, ZS, root);
  }
  box(4.15, 0.06, 0.08, blackFrameMat, -3.42, oh - 0.03, ZS, root);

  // Wide Open Central Double Entrance (x_local = -1.35..+1.35 — walkable in WASD!)
  box(2.7, 0.06, 0.09, blackFrameMat, 0, oh - 0.03, ZS, root);
  // Pushed-open glass door leaves resting neatly on sides
  for (const s of [-1, 1]) {
    box(0.05, 2.55, 0.85, glassMat, s * 1.3, 1.28, ZS - 0.45, root);
    box(0.06, 2.55, 0.05, blackFrameMat, s * 1.3, 1.28, ZS - 0.86, root);
    box(0.04, 0.55, 0.04, redMat, s * 1.26, 1.15, ZS - 0.75, root);
  }
  // Open red welcome sign positioned cleanly in right-dining glass transom (never blocked by center column!)
  panel(
    canvasTex(512, 112, (g: CanvasRenderingContext2D, w: number, h: number) => {
      g.fillStyle = RED;
      g.fillRect(0, 0, w, h);
      g.fillStyle = CREAM;
      g.font = `800 42px "Avenir Next", ${FONT_SANS}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("DINE-IN · 2 TINGKAT", w / 2, h / 2 + 2);
    }),
    2.02,
    0.42,
    { parent: root, x: 2.45, y: 2.66, z: ZS + 0.05, depth: 0.04, glow: 0.38 },
  );

  // Right lot bifold dining glass + Dedicated Takeaway / GrabFood Pickup Window (x_local = +1.35..+5.5)
  // Dining window (x_local = +1.35..+3.55)
  box(2.2, oh - 0.1, 0.02, glassMat, 2.45, oh / 2, ZS, root);
  for (const mx of [1.36, 2.45, 3.54]) box(0.06, oh, 0.08, blackFrameMat, mx, oh / 2, ZS, root);
  box(2.2, 0.08, 0.08, blackFrameMat, 2.45, 0.08, ZS, root);
  box(2.2, 0.06, 0.08, blackFrameMat, 2.45, oh - 0.03, ZS, root);

  // Takeaway / GrabFood Pickup Window (x_local = +3.55..+5.5)
  box(1.95, 1.05, 0.22, redMat, 4.52, 0.525, ZS, root);
  box(2.0, 0.07, 0.42, graniteMat, 4.52, 1.08, ZS + 0.12, root); // Pickup pass-through ledge!
  box(0.06, oh, 0.08, blackFrameMat, 5.48, oh / 2, ZS, root);
  // Crisp Vermilion Mini-Canopy + "PICKUP · GRABFOOD" illuminated header
  box(1.96, 0.1, 0.55, redDarkMat, 4.52, 2.38, ZS + 0.28, root);
  panel(
    canvasTex(512, 128, (g: CanvasRenderingContext2D, w: number, h: number) => {
      g.fillStyle = FLAME_YELLOW;
      g.fillRect(0, 0, w, h);
      g.fillStyle = CHARCOAL;
      g.font = `900 44px "Avenir Next", ${FONT_SANS}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("TAKEAWAY · PICKUP", w / 2, h / 2 + 2);
    }),
    1.86,
    0.42,
    { parent: root, x: 4.52, y: 2.66, z: ZS + 0.12, depth: 0.05, glow: 0.4 },
  );

  // =========================================================================
  // 3. GIANT 2-LOT FRANCHISE SIGNBOARD (11.96m wide!) + 3D LESUNG BOLD MEDALLION
  // =========================================================================
  const fasciaTex = makeGiantFasciaTex();
  const fasciaMat = new THREE.MeshStandardMaterial({
    map: fasciaTex,
    emissive: new THREE.Color("#ffffff"),
    emissiveMap: fasciaTex,
    emissiveIntensity: 0.25,
    roughness: 0.42,
  });
  const fasciaEdge = mat("#151312", { roughness: 0.5 });
  const mainSign = mesh(
    new THREE.BoxGeometry(11.96, 1.52, 0.18),
    [fasciaEdge, fasciaEdge, fasciaEdge, fasciaEdge, fasciaMat, fasciaEdge],
    0,
    4.62,
    ZF + 0.11,
    upperStorey,
  );
  mainSign.castShadow = true;

  // 3D Protruding Illuminated Red Squircle Emblem (Logo 1 — breaks cleanly out of fascia!)
  const medTex = makeMedallionTex();
  const medFaceMat = new THREE.MeshStandardMaterial({
    map: medTex,
    emissive: new THREE.Color("#ffffff"),
    emissiveMap: medTex,
    emissiveIntensity: 0.32,
    roughness: 0.35,
  });
  const medSideMat = mat(RED_DARK, { roughness: 0.45 });
  const medHousing = mesh(
    new RoundedBoxGeometry(1.72, 1.72, 0.22, 4, 0.34),
    medSideMat,
    -4.82,
    4.66,
    ZF + 0.22,
    upperStorey,
  );
  medHousing.castShadow = true;
  // Crisp flat front illuminated emblem face slightly proud of rounded housing
  const medFace = mesh(new THREE.PlaneGeometry(1.52, 1.52), medFaceMat, -4.82, 4.66, ZF + 0.335, upperStorey);
  medFace.castShadow = false;

  // Double-Sided Hanging Kaki-Lima Blade Sign (visible to pedestrians walking toward Ayasha Blooms!)
  const bladeBracket = box(0.24, 0.06, 0.06, blackFrameMat, 5.75, 3.02, ZF + 0.18, root);
  bladeBracket.castShadow = false;
  const bladeSign = mesh(
    new THREE.BoxGeometry(0.08, 0.78, 0.78),
    [medFaceMat, medFaceMat, medSideMat, medSideMat, medSideMat, medSideMat],
    5.75,
    2.96,
    ZF + 0.54,
    root,
  );
  bladeSign.castShadow = true;

  // =========================================================================
  // 4. UPPER STOREY EXTERIOR ("TINGKAT ATAS" — 2-Lot Panoramic Windows & Timber Louvers)
  // =========================================================================
  const UY = 3.95;
  // Rear upper block & side walls
  box(W, UH, D - 7.8, sandstoneMat, 0, UY + UH / 2, -ZF + (D - 7.8) / 2, upperStorey);
  box(0.2, UH, 7.8, creamWallMat, -W / 2 + 0.1, UY + UH / 2, ZF - 3.9, upperStorey);
  box(0.2, UH, 7.8, creamWallMat, W / 2 - 0.1, UY + UH / 2, ZF - 3.9, upperStorey);
  // Upper floor slab & ceiling/roof slab
  box(W - 0.1, 0.14, 7.8, oakFloorMat, 0, UY + 0.07, ZF - 3.9, upperStorey);
  box(W, 0.16, D, mat("#87847f", { roughness: 0.92 }), 0, TOP_Y, 0, upperStorey);
  // Slatted warm timber ceiling inside Tingkat Atas (visible from street!)
  box(W - 0.4, 0.08, 7.4, creamWallMat, 0, TOP_Y - 0.12, ZF - 3.8, upperStorey);
  for (let tx = -5.2; tx <= 5.2; tx += 0.75) {
    box(0.11, 0.07, 7.2, teakMat, tx, TOP_Y - 0.18, ZF - 3.8, upperStorey);
  }

  // Front Upper Wall Framing around TWO massive panoramic dining windows (x_local = -2.85 & +2.85)
  // Solid spandrel behind signboard (y = 3.95..5.35)
  box(W, 1.4, 0.22, sandstoneMat, 0, UY + 0.7, ZF - 0.11, upperStorey);
  // Upper header beam above panoramic windows (y = 7.22..7.55)
  box(W, 0.36, 0.22, sandstoneMat, 0, 7.38, ZF - 0.11, upperStorey);
  // Left, Center, Right vertical facade piers with signature Vertical Teak Timber Louver Fins!
  for (const px of [-5.55, 0, 5.55]) {
    const pw = px === 0 ? 1.3 : 1.08;
    box(pw, 1.95, 0.24, brickMat, px, 6.3, ZF - 0.11, upperStorey);
    // Vertical teak architectural louver fins standing proud on the pier
    const nFins = px === 0 ? 5 : 4;
    for (let f = 0; f < nFins; f++) {
      const fx = px - (pw - 0.24) / 2 + (f / (nFins - 1)) * (pw - 0.24);
      box(0.06, 1.92, 0.16, teakMat, fx, 6.3, ZF + 0.06, upperStorey);
    }
    // Warm up-down architectural sconces on upper piers
    box(0.1, 0.28, 0.1, blackFrameMat, px, 6.3, ZF + 0.16, upperStorey);
    box(0.08, 0.05, 0.08, sconceGlowMat, px, 6.46, ZF + 0.16, upperStorey);
    box(0.08, 0.05, 0.08, sconceGlowMat, px, 6.14, ZF + 0.16, upperStorey);
  }

  // Two Massive Clear Panoramic Upper-Floor Dining Windows + Lush Green Planter Boxes!
  for (const wx of [-2.84, 2.84]) {
    const ww = 4.35;
    const wh = 1.9;
    const wy = 6.3;
    // Clear window glass so 2nd floor diners, booths & glowing pendants show cleanly from the street!
    box(ww, wh, 0.02, glassMat, wx, wy, ZF - 0.08, upperStorey);
    // Matte-black aluminum perimeter + vertical mullions
    box(ww + 0.08, 0.07, 0.1, blackFrameMat, wx, wy + wh / 2, ZF - 0.06, upperStorey);
    box(ww + 0.08, 0.07, 0.1, blackFrameMat, wx, wy - wh / 2, ZF - 0.06, upperStorey);
    for (const mx of [-ww / 2, -ww / 6, ww / 6, ww / 2]) {
      box(0.06, wh, 0.09, blackFrameMat, wx + mx, wy, ZF - 0.06, upperStorey);
    }
    // Exterior architectural planter trough along window sill + lush tropical greenery
    box(ww + 0.12, 0.24, 0.34, charcoalMat, wx, 5.44, ZF + 0.16, upperStorey);
    for (let gx = -ww / 2 + 0.35; gx <= ww / 2 - 0.3; gx += 0.48) {
      const puff = mesh(
        new THREE.DodecahedronGeometry(0.18 + ((Math.abs(gx * 7) % 3) * 0.03), 0),
        leafGreenMat,
        wx + gx,
        5.62,
        ZF + 0.18,
        upperStorey,
      );
      puff.scale.set(1.25, 0.85, 0.9);
    }
  }

  // Architectural Matte-Charcoal Rooftop Parapet + Vermilion Brand Accent Stripe (aligns at y = 8.15m!)
  box(W, 0.56, 0.24, charcoalMat, 0, TOP_Y + 0.3, ZF - 0.08, upperStorey);
  box(W + 0.06, 0.09, 0.34, charcoalSoft, 0, TOP_Y + 0.6, ZF - 0.08, upperStorey);
  box(W + 0.02, 0.08, 0.06, redMat, 0, TOP_Y + 0.12, ZF + 0.05, upperStorey);
  // Side & back roof parapets + rooftop AC condensers
  for (const sx of [-1, 1]) box(0.18, 0.48, D - 0.3, sandstoneMat, sx * (W / 2 - 0.09), TOP_Y + 0.24, 0, upperStorey);
  box(W, 0.48, 0.18, sandstoneMat, 0, TOP_Y + 0.24, -ZF + 0.09, upperStorey);
  box(1.5, 0.95, 1.4, mat("#d2d0ca", { roughness: 0.6 }), -3.2, TOP_Y + 0.55, -2.5, upperStorey);
  box(1.1, 0.75, 0.9, mat("#c6c4be", { roughness: 0.6 }), 2.8, TOP_Y + 0.45, -3.5, upperStorey);

  // =========================================================================
  // 5. GROUND-FLOOR INTERIOR — LIVE ULEK SAMBAL, CHICKEN WARMER, MENU & DINING
  // =========================================================================
  const counterZ = ZS - 4.4; // z_local = +2.4 (nice airy 4.4m dining floor in front!)
  // Terracotta feature accent back wall behind the counter (z_local = -0.3)
  box(9.6, GH - 0.2, 0.16, brickMat, -0.9, GH / 2, counterZ - 2.3, root);
  // Glowing brand wall sign cleanly framed on left-center terracotta wall (unobstructed by digital menu!)
  const wallLogoTex = makeWallBannerTex("AYAM GEPUK SHAH", "SAMBAL ULEK SEGAR · PEDAS PADU!", CHARCOAL, CREAM, RED);
  const wallLogoMat = new THREE.MeshStandardMaterial({
    map: wallLogoTex,
    emissive: new THREE.Color("#ffffff"),
    emissiveMap: wallLogoTex,
    emissiveIntensity: 0.48,
    roughness: 0.4,
  });
  mesh(new THREE.BoxGeometry(3.0, 0.76, 0.08), wallLogoMat, -3.55, 2.85, counterZ - 2.18, root);

  // Long Ordering Counter (x_local = -5.2..+2.8, w = 8.0m) — Teak slatted front + Charcoal Granite top
  box(8.0, 1.02, 0.82, teakMat, -1.2, 0.55, counterZ, root);
  box(8.06, 0.07, 0.92, graniteMat, -1.2, 1.09, counterZ, root);
  box(8.02, 0.12, 0.85, charcoalMat, -1.2, 0.1, counterZ, root); // recessed toe kick
  box(8.04, 0.05, 0.04, redMat, -1.2, 0.98, counterZ + 0.42, root); // subtle vermilion stripe

  // Overhead 4-Screen Illuminated Digital Menu Board (centered cleanly over warmer + cashier)
  const menuTex = makeDigitalMenuTex();
  const menuMat = new THREE.MeshStandardMaterial({
    map: menuTex,
    emissive: new THREE.Color("#ffffff"),
    emissiveMap: menuTex,
    emissiveIntensity: 0.55,
    roughness: 0.25,
  });
  mesh(new THREE.BoxGeometry(4.3, 1.05, 0.08), menuMat, 0.55, 2.86, counterZ + 0.22, root);
  for (const hx of [-1.2, 0.55, 2.3]) cyl(0.02, 0.02, 0.5, blackFrameMat, hx, 3.55, counterZ + 0.22, root, 8);

  // "LIVE ULEK SAMBAL" Glass Showcase Station (left end of counter — visible from street window!)
  const sambalX = -3.75;
  box(2.45, 0.86, 0.02, glassMat, sambalX, 1.56, counterZ + 0.42, root);
  for (const gx of [-1.22, 1.22]) box(0.04, 0.86, 0.04, blackFrameMat, sambalX + gx, 1.56, counterZ + 0.42, root);
  panel(
    canvasTex(512, 96, (g: CanvasRenderingContext2D, w: number, h: number) => {
      g.fillStyle = CHARCOAL;
      g.fillRect(0, 0, w, h);
      g.fillStyle = FLAME_YELLOW;
      g.font = `900 42px "Avenir Next", ${FONT_SANS}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("LIVE ULEK SAMBAL", w / 2, h / 2 + 2);
    }),
    2.45,
    0.34,
    { parent: root, x: sambalX, y: 2.02, z: counterZ + 0.43, depth: 0.04, glow: 0.42 },
  );
  // 3 Sculpted Stone Mortars (Lesung Batu) + Sambal + Wooden Pestles!
  for (const lx of [-0.72, 0, 0.72]) {
    cyl(0.22, 0.16, 0.14, charcoalSoft, sambalX + lx, 1.2, counterZ + 0.04, root, 16);
    cyl(0.18, 0.18, 0.03, sambalRedMat, sambalX + lx, 1.26, counterZ + 0.04, root, 14);
    const alu = cyl(0.035, 0.045, 0.24, warmWoodTableMat, sambalX + lx + 0.07, 1.34, counterZ + 0.04, root, 10);
    alu.rotation.z = -0.45;
  }

  // Illuminated Golden Crispy Ayam Gepuk Warmer Display (center-left of counter)
  const warmX = -1.35;
  box(1.55, 0.72, 0.66, glassMat, warmX, 1.5, counterZ + 0.04, root);
  box(1.58, 0.06, 0.68, steelMat, warmX, 1.88, counterZ + 0.04, root);
  box(1.42, 0.03, 0.1, pendantGlowMat, warmX, 1.83, counterZ + 0.04, root); // warm food heat lamp
  for (const shelfY of [1.24, 1.52]) {
    box(1.42, 0.03, 0.56, steelMat, warmX, shelfY, counterZ + 0.04, root);
    for (let cx = -0.5; cx <= 0.52; cx += 0.25) {
      const piece = mesh(new THREE.DodecahedronGeometry(0.1, 0), chickenGoldMat, warmX + cx, shelfY + 0.08, counterZ + 0.04, root);
      piece.scale.set(1.2, 0.75, 1.0);
    }
  }

  // POS Register (offset cleanly beside cashier) + Stacked Kraft Takeaway Bags
  box(0.4, 0.32, 0.12, blackFrameMat, 0.12, 1.28, counterZ + 0.05, root);
  for (let bx = 0; bx < 4; bx++) {
    box(0.22, 0.32, 0.16, mat("#c9a87c", { roughness: 0.9 }), 1.45 + bx * 0.28, 1.29, counterZ + 0.05, root);
  }

  // 2 Uniformed Franchise Staff behind counter (charcoal polo + vermilion apron)
  people.person({
    parent: root,
    x: sambalX,
    y: 0.08,
    z: counterZ - 0.85,
    ry: 0,
    sex: "m",
    height: 1.7,
    skin: "tan",
    top: "polo",
    topColor: CHARCOAL,
    bottom: "trousers",
    bottomColor: "#242428",
    apron: { color: RED },
    head: "cap",
    headColor: CHARCOAL,
    pose: "work",
    tableH: 1.08,
  });
  people.person({
    parent: root,
    x: 0.65,
    y: 0.08,
    z: counterZ - 0.85,
    ry: 0,
    sex: "f",
    height: 1.58,
    skin: "lightTan",
    top: "blouse",
    topColor: CHARCOAL,
    bottom: "skirt",
    bottomColor: "#242428",
    head: "bawal",
    headColor: RED,
    apron: { color: CHARCOAL },
    pose: "stand",
  });

  // Helper: Builds a modern teak & charcoal dining set with Ayam Gepuk plates
  const addDiningSet = (parentObj: THREE_NS.Object3D, tx: number, ty: number, tz: number, seats = 4) => {
    const tw = seats >= 4 ? 1.25 : 0.85;
    box(tw, 0.06, 0.78, warmWoodTableMat, tx, ty + 0.75, tz, parentObj);
    for (const lx of [-tw / 2 + 0.12, tw / 2 - 0.12]) {
      box(0.06, 0.74, 0.62, blackFrameMat, tx + lx, ty + 0.37, tz, parentObj);
    }
    // Chairs + plates
    const cxs = seats >= 4 ? [-0.34, 0.34] : [0];
    for (const cx of cxs) {
      for (const sz of [-0.56, 0.56]) {
        const chairMat = sz > 0 ? redMat : charcoalSoft;
        box(0.4, 0.05, 0.4, chairMat, tx + cx, ty + 0.45, tz + sz, parentObj);
        box(0.4, 0.42, 0.05, chairMat, tx + cx, ty + 0.68, tz + sz + (sz > 0 ? 0.18 : -0.18), parentObj);
        for (const lx of [-0.16, 0.16]) box(0.035, 0.45, 0.035, blackFrameMat, tx + cx + lx, ty + 0.225, tz + sz, parentObj);
      }
      // Crisp Ayam Gepuk plate (rice + crispy golden chicken + red sambal dab)
      cyl(0.12, 0.1, 0.02, riceWhiteMat, tx + cx, ty + 0.79, tz + 0.16, parentObj, 10);
      box(0.09, 0.05, 0.07, chickenGoldMat, tx + cx + 0.03, ty + 0.82, tz + 0.15, parentObj);
      cyl(0.035, 0.035, 0.025, sambalRedMat, tx + cx - 0.05, ty + 0.81, tz + 0.18, parentObj, 8);
    }
  };

  // Ground-floor interior dining sets (visible through front glass & walkable!)
  addDiningSet(root, -4.1, 0.08, ZS - 1.55, 4);
  addDiningSet(root, -1.9, 0.08, ZS - 1.55, 2);
  addDiningSet(root, 2.35, 0.08, ZS - 1.55, 4);
  addDiningSet(root, 2.35, 0.08, ZS - 3.35, 4);

  // Ambient seated diners inside ground floor (adds living Malaysian restaurant buzz!)
  people.person({ parent: root, x: -4.44, y: 0.08, z: ZS - 2.1, ry: 0, sex: "m", height: 1.72, skin: "tan", top: "tshirt", topColor: "#2f4e6d", pose: "sit", seatH: 0.45 });
  people.person({ parent: root, x: -3.76, y: 0.08, z: ZS - 1.0, ry: PI, sex: "f", height: 1.58, skin: "lightTan", head: "bawal", headColor: "#d9a441", top: "blouse", topColor: "#f0e6d8", pose: "sit", seatH: 0.45 });
  people.person({ parent: root, x: 2.02, y: 0.08, z: ZS - 2.1, ry: 0, sex: "m", height: 1.69, skin: "mediumTan", top: "polo", topColor: "#3e6253", pose: "sit", seatH: 0.45 });

  // Outdoor Kaki-Lima Bistro Tables + Potted Palms + Sidewalk Promo A-Frame
  addDiningSet(root, -4.3, 0.06, ZF - 1.05, 2);
  addDiningSet(root, -2.55, 0.06, ZF - 1.05, 2);
  addDiningSet(root, 2.4, 0.06, ZF - 1.05, 2);
  env.pottedPlant({ parent: root, kind: "ficus", pot: "terracotta", x: -5.45, y: 0.06, z: ZF - 0.55 });
  env.pottedPlant({ parent: root, kind: "ficus", pot: "terracotta", x: 5.4, y: 0.06, z: ZF - 0.55 });
  // Sidewalk Franchise Promo A-Frame Stand
  const aframe = group(1.45, 0.06, ZF + 0.15, -0.22, root) as THREE_NS.Group;
  const promoTex = makePromoStandTex();
  const promoFace = new THREE.MeshStandardMaterial({ map: promoTex, roughness: 0.55 });
  for (const s of [-1, 1]) {
    const leg = mesh(new THREE.BoxGeometry(0.62, 0.96, 0.03), [charcoalMat, charcoalMat, charcoalMat, charcoalMat, promoFace, promoFace], 0, 0.47, s * 0.14, aframe);
    leg.rotation.x = s * -0.14;
  }

  // Open Timber-and-Steel Feature Staircase (right side climbing to Tingkat Atas!)
  const stairX = 4.75;
  const steps = 14;
  for (let i = 0; i < steps; i++) {
    const sy = 0.2 + i * ((UY - 0.15) / steps);
    const sz = ZS - 2.6 - i * 0.34;
    box(1.35, 0.07, 0.32, teakMat, stairX, sy, sz, root);
  }
  // Matte-black angled handrail along staircase
  const rail = box(0.06, 0.06, 5.9, blackFrameMat, stairX - 0.65, 2.55, ZS - 4.85, root);
  rail.rotation.x = -0.66;
  // Crisp "TAHAP PEDAS LEVEL 1-5" Mural on Stairwell Wall!
  panel(makeSpiceWallTex(), 1.65, 2.45, { parent: root, x: W / 2 - 0.22, y: 2.05, z: ZS - 3.6, ry: -PI / 2, depth: 0.04, glow: 0.18 });

  // =========================================================================
  // 6. UPPER FLOOR INTERIOR ("TINGKAT ATAS" — Visible Through Panoramic Windows!)
  // =========================================================================
  // Back accent wall with glowing red-and-cream neon "PEDAS PADU!" visible from street!
  box(W - 0.4, UH - 0.2, 0.16, charcoalSoft, 0, UY + UH / 2, ZF - 6.8, upperStorey);
  const upperNeonTex = makeWallBannerTex("AYAM GEPUK SHAH", "TINGKAT ATAS · PEDAS PADU!", "#241918", CREAM, FLAME_YELLOW);
  const upperNeonMat = new THREE.MeshStandardMaterial({
    map: upperNeonTex,
    emissive: new THREE.Color("#ffbf66"),
    emissiveMap: upperNeonTex,
    emissiveIntensity: 0.62,
    roughness: 0.35,
  });
  mesh(new THREE.BoxGeometry(5.6, 1.35, 0.08), upperNeonMat, 0, UY + 2.15, ZF - 6.68, upperStorey);
  // Subtle red neon accent bar inside upper room
  box(9.6, 0.07, 0.07, neonMat, 0, UY + 3.05, ZF - 6.68, upperStorey);

  // 8 Warm Glowing Woven/Amber Pendant Lamps hanging right behind the panoramic upper windows!
  for (const px of [-4.2, -2.85, -1.5, 1.5, 2.85, 4.2]) {
    cyl(0.014, 0.014, 0.95, blackFrameMat, px, TOP_Y - 0.65, ZF - 1.45, upperStorey, 6);
    cyl(0.14, 0.26, 0.26, pendantGlowMat, px, TOP_Y - 1.2, ZF - 1.45, upperStorey, 14);
  }
  for (const px of [-2.85, 2.85]) {
    cyl(0.014, 0.014, 0.85, blackFrameMat, px, TOP_Y - 0.6, ZF - 4.1, upperStorey, 6);
    cyl(0.16, 0.28, 0.26, pendantGlowMat, px, TOP_Y - 1.1, ZF - 4.1, upperStorey, 14);
  }

  // Family Booth Sofas & Tables right along the panoramic windows (clearly visible from street!)
  for (const bx of [-3.65, -1.95, 1.95, 3.65]) {
    addDiningSet(upperStorey, bx, UY + 0.14, ZF - 1.55, 4);
  }
  // Long Tan & Vermilion Leather Booth Banquettes along back wall of Tingkat Atas
  for (const bx of [-3.2, 3.2]) {
    box(3.2, 0.48, 0.65, leatherTanMat, bx, UY + 0.38, ZF - 5.9, upperStorey);
    box(3.2, 0.68, 0.16, redDarkMat, bx, UY + 0.86, ZF - 6.15, upperStorey);
    addDiningSet(upperStorey, bx - 0.85, UY + 0.14, ZF - 4.8, 2);
    addDiningSet(upperStorey, bx + 0.85, UY + 0.14, ZF - 4.8, 2);
  }

  // Seated upstairs diners visible through the panoramic windows!
  people.person({ parent: upperStorey, x: -3.95, y: UY + 0.14, z: ZF - 2.1, ry: 0, sex: "f", height: 1.58, skin: "light", head: "bawal", headColor: "#d79aa6", top: "kurung", topColor: "#8b4c63", pose: "sit", seatH: 0.45 });
  people.person({ parent: upperStorey, x: -3.3, y: UY + 0.14, z: ZF - 1.0, ry: PI, sex: "m", height: 1.73, skin: "tan", top: "shirt", topColor: "#dfe5ec", pose: "sit", seatH: 0.45 });
  people.person({ parent: upperStorey, x: 2.3, y: UY + 0.14, z: ZF - 2.1, ry: 0, sex: "m", height: 1.7, skin: "lightTan", top: "polo", topColor: "#1d3557", pose: "sit", seatH: 0.45 });
  people.person({ parent: upperStorey, x: 3.3, y: UY + 0.14, z: ZF - 2.1, ry: 0, sex: "f", height: 1.56, skin: "tan", head: "shawl", headColor: "#e6c9a8", top: "blouse", topColor: "#f3efe8", pose: "sit", seatH: 0.45 });

  // Warm upper-room ambient point lights (subtle cozy glow when Dusk/Night)
  const upperWarmLights: THREE_NS.PointLight[] = [];
  for (const lx of [-2.85, 2.85]) {
    const pl = new THREE.PointLight("#ffc278", 0, 9.5, 1.6);
    pl.position.set(lx, UY + 2.3, ZF - 2.2);
    upperStorey.add(pl);
    upperWarmLights.push(pl);
  }
  const groundWarmLight = new THREE.PointLight("#ffd69e", 3.5, 11, 1.5);
  groundWarmLight.position.set(-1.2, 2.8, counterZ + 1.0);
  root.add(groundWarmLight);

  function setAtmosphere(preset: ShopAtmospherePreset) {
    const isNight = preset === "dusk" || preset === "night";
    const isGolden = preset === "golden";
    fasciaMat.emissiveIntensity = isNight ? 1.05 : isGolden ? 0.48 : 0.24;
    medFaceMat.emissiveIntensity = isNight ? 1.12 : isGolden ? 0.55 : 0.28;
    menuMat.emissiveIntensity = isNight ? 0.95 : isGolden ? 0.65 : 0.5;
    wallLogoMat.emissiveIntensity = isNight ? 0.88 : isGolden ? 0.55 : 0.42;
    upperNeonMat.emissiveIntensity = isNight ? 1.15 : isGolden ? 0.65 : 0.35;
    sconceGlowMat.emissiveIntensity = isNight ? 2.4 : isGolden ? 1.3 : 0.45;
    ledStripMat.emissiveIntensity = isNight ? 2.1 : isGolden ? 1.3 : 0.7;
    pendantGlowMat.emissiveIntensity = isNight ? 2.6 : isGolden ? 1.6 : 0.95;
    neonMat.emissiveIntensity = isNight ? 2.2 : isGolden ? 1.4 : 0.85;
    groundWarmLight.intensity = isNight ? 8.5 : isGolden ? 5.5 : 3.5;
    for (const pl of upperWarmLights) {
      pl.intensity = isNight ? 9.0 : isGolden ? 4.2 : 1.4;
    }
  }

  function setCutaway(enabled: boolean) {
    upperStorey.visible = !enabled;
  }

  setAtmosphere(initialPreset);

  return { root, upperStorey, setAtmosphere, setCutaway };
}
