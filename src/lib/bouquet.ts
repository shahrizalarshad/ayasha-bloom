export type BouquetStyleId = "korean-fan" | "classic-round" | "petite" | "tall-cascade";

export type FlowerId =
  | "rose"
  | "orchid"
  | "sunflower"
  | "lotus"
  | "carnation"
  | "daisy"
  | "tulip"
  | "lavender"
  | "eucalyptus"
  | "leaves";

export type WrapperPatternId =
  | "embossed-floral"
  | "matte-korean"
  | "gold-edge"
  | "frosted"
  | "gingham"
  | "kraft";

export type RibbonMaterialId = "satin" | "organza" | "velvet" | "grosgrain";
export type RibbonStyleId = "classic-bow" | "double-bow" | "long-tails";

export type SlotTier = "back" | "mid" | "front";

export type SlotPose = {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: number;
  tier: SlotTier;
};

export type SwatchColor = {
  id: string;
  hex: string;
  accentHex?: string;
  nameEn: string;
  nameMs: string;
};

export type FlowerSpec = {
  id: FlowerId;
  category: "focal" | "filler";
  nameEn: string;
  nameMs: string;
  price: number;
  defaultColorId: string;
  colors: SwatchColor[];
  /** Optional future .glb path for plug-and-play BrickLink/Blender assets */
  modelUrl?: string;
};

export type BouquetStyleSpec = {
  id: BouquetStyleId;
  nameEn: string;
  nameMs: string;
  descEn: string;
  descMs: string;
  basePrice: number;
  minStems: number;
  maxStems: number;
  slots: SlotPose[];
};

export type WrapperPatternSpec = {
  id: WrapperPatternId;
  nameEn: string;
  nameMs: string;
  addOnPrice: number;
};

export type RibbonMaterialSpec = {
  id: RibbonMaterialId;
  nameEn: string;
  nameMs: string;
  addOnPrice: number;
};

export type RibbonStyleSpec = {
  id: RibbonStyleId;
  nameEn: string;
  nameMs: string;
};

export type FlowerSelection = {
  flowerId: FlowerId;
  colorId: string;
  qty: number;
};

export type BouquetConfig = {
  styleId: BouquetStyleId;
  flowers: FlowerSelection[];
  wrapperOuterColor: string;
  wrapperInnerColor: string;
  wrapperPattern: WrapperPatternId;
  ribbonColor: string;
  ribbonMaterial: RibbonMaterialId;
  ribbonStyle: RibbonStyleId;
  shuffleSeed: number;
};

export type PlacedStem = {
  key: string;
  flowerId: FlowerId;
  colorHex: string;
  accentHex: string;
  pose: SlotPose;
  modelUrl?: string;
};

export type BouquetPreset = {
  id: string;
  nameEn: string;
  nameMs: string;
  config: BouquetConfig;
};

// ─────────────────────────────────────────────────────────────────────────────
// Flower Catalog (10 Brick Flowers & Foliage)
// ─────────────────────────────────────────────────────────────────────────────

export const FLOWERS: FlowerSpec[] = [
  {
    id: "rose",
    category: "focal",
    nameEn: "Brick Rose",
    nameMs: "Ros Brick",
    price: 12,
    defaultColorId: "pink",
    colors: [
      { id: "pink", hex: "#d978a6", accentHex: "#f5bfd8", nameEn: "Blush Pink", nameMs: "Merah Jambu" },
      { id: "red", hex: "#b81d3d", accentHex: "#e34f6e", nameEn: "Crimson Red", nameMs: "Merah Klasik" },
      { id: "orange", hex: "#e86322", accentHex: "#f7a24f", nameEn: "Tangerine", nameMs: "Oren" },
      { id: "peach", hex: "#e9a189", accentHex: "#f7cbb9", nameEn: "Soft Peach", nameMs: "Pic Lembut" },
      { id: "white", hex: "#f5f1ea", accentHex: "#e6dfd3", nameEn: "Ivory White", nameMs: "Putih Gading" },
      { id: "purple", hex: "#8e55b5", accentHex: "#c39be0", nameEn: "Royal Lilac", nameMs: "Ungu Lilac" },
    ],
  },
  {
    id: "orchid",
    category: "focal",
    nameEn: "Brick Orchid",
    nameMs: "Orkid Brick",
    price: 16,
    defaultColorId: "magenta",
    colors: [
      { id: "magenta", hex: "#c21878", accentHex: "#f4d8e8", nameEn: "Magenta", nameMs: "Magenta" },
      { id: "white", hex: "#f7f4ef", accentHex: "#e3b34c", nameEn: "Pure White", nameMs: "Putih Suci" },
      { id: "lilac", hex: "#a76bc9", accentHex: "#f3dff9", nameEn: "Soft Lilac", nameMs: "Ungu Lembut" },
      { id: "pink", hex: "#e87db1", accentHex: "#fff0f6", nameEn: "Sakura Pink", nameMs: "Pink Sakura" },
    ],
  },
  {
    id: "sunflower",
    category: "focal",
    nameEn: "Sunflower",
    nameMs: "Bunga Matahari",
    price: 12,
    defaultColorId: "gold",
    colors: [
      { id: "gold", hex: "#f2b705", accentHex: "#4d2c18", nameEn: "Golden Yellow", nameMs: "Kuning Emas" },
      { id: "sunset", hex: "#ed7d1f", accentHex: "#3e2214", nameEn: "Sunset Amber", nameMs: "Oren Senja" },
    ],
  },
  {
    id: "lotus",
    category: "focal",
    nameEn: "Lotus / Succulent",
    nameMs: "Teratai / Sukulen",
    price: 15,
    defaultColorId: "peach",
    colors: [
      { id: "peach", hex: "#e6a88c", accentHex: "#f5d7c6", nameEn: "Warm Peach", nameMs: "Pic Hangat" },
      { id: "blush", hex: "#e5a3b8", accentHex: "#f7d6e1", nameEn: "Blush Rose", nameMs: "Pink Lembut" },
      { id: "sage", hex: "#7aa68b", accentHex: "#b8d6c2", nameEn: "Sage Succulent", nameMs: "Hijau Sage" },
    ],
  },
  {
    id: "carnation",
    category: "focal",
    nameEn: "Carnation / Peony",
    nameMs: "Karnasi / Peony",
    price: 13,
    defaultColorId: "purple",
    colors: [
      { id: "purple", hex: "#7d4ea8", accentHex: "#b38ad6", nameEn: "Violet Purple", nameMs: "Ungu Violet" },
      { id: "pink", hex: "#e27aa3", accentHex: "#f7bcd3", nameEn: "Rose Pink", nameMs: "Pink Ros" },
      { id: "cream", hex: "#f2eadc", accentHex: "#e3d6c1", nameEn: "Cream", nameMs: "Krim" },
      { id: "red", hex: "#b8253c", accentHex: "#e05a70", nameEn: "Ruby Red", nameMs: "Merah Delima" },
    ],
  },
  {
    id: "daisy",
    category: "focal",
    nameEn: "Brick Daisy",
    nameMs: "Daisi Brick",
    price: 9,
    defaultColorId: "white",
    colors: [
      { id: "white", hex: "#f7f5f0", accentHex: "#f2c12e", nameEn: "Classic White", nameMs: "Putih Klasik" },
      { id: "blue", hex: "#2463c9", accentHex: "#f2c12e", nameEn: "Cobalt Blue", nameMs: "Biru Kobalt" },
      { id: "yellow", hex: "#f5cc42", accentHex: "#d97b18", nameEn: "Buttercup", nameMs: "Kuning Lembut" },
      { id: "pink", hex: "#f099ba", accentHex: "#f2c12e", nameEn: "Pastel Pink", nameMs: "Pink Pastel" },
    ],
  },
  {
    id: "tulip",
    category: "focal",
    nameEn: "Brick Tulip",
    nameMs: "Tulip Brick",
    price: 11,
    defaultColorId: "coral",
    colors: [
      { id: "coral", hex: "#e35d5b", accentHex: "#f79f9d", nameEn: "Coral Red", nameMs: "Merah Koral" },
      { id: "yellow", hex: "#f2c94c", accentHex: "#fae394", nameEn: "Sun Yellow", nameMs: "Kuning Cerah" },
      { id: "pink", hex: "#e88db4", accentHex: "#f7c6db", nameEn: "Soft Pink", nameMs: "Pink Lembut" },
      { id: "cream", hex: "#f4ede1", accentHex: "#e3d8c3", nameEn: "Cream White", nameMs: "Putih Krim" },
    ],
  },
  {
    id: "lavender",
    category: "filler",
    nameEn: "Lavender Stem",
    nameMs: "Tangkai Lavender",
    price: 8,
    defaultColorId: "lavender",
    colors: [
      { id: "lavender", hex: "#9370c9", accentHex: "#bda4e6", nameEn: "Lavender", nameMs: "Lavender" },
      { id: "berry", hex: "#a82c6f", accentHex: "#d96aa5", nameEn: "Berry Snap", nameMs: "Beri" },
    ],
  },
  {
    id: "eucalyptus",
    category: "filler",
    nameEn: "Eucalyptus",
    nameMs: "Daun Eukaliptus",
    price: 7,
    defaultColorId: "sage",
    colors: [
      { id: "sage", hex: "#5f8c74", accentHex: "#87b09a", nameEn: "Dusty Sage", nameMs: "Hijau Sage" },
      { id: "forest", hex: "#35664b", accentHex: "#558c6d", nameEn: "Deep Forest", nameMs: "Hijau Gelap" },
    ],
  },
  {
    id: "leaves",
    category: "filler",
    nameEn: "Botanical Leaves",
    nameMs: "Daun Hiasan",
    price: 6,
    defaultColorId: "forest",
    colors: [
      { id: "forest", hex: "#2f6b48", accentHex: "#4d9169", nameEn: "Botanical Green", nameMs: "Hijau Botani" },
      { id: "mint", hex: "#6ea88b", accentHex: "#96c7ae", nameEn: "Soft Mint", nameMs: "Hijau Pudina" },
    ],
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// Bouquet Styles & 3D Slot Blueprints
// ─────────────────────────────────────────────────────────────────────────────

const KOREAN_FAN_SLOTS: SlotPose[] = [
  // Back row (tall fillers / leaves)
  { position: [-0.88, 1.88, -0.34], rotation: [0.08, 0.15, 0.34], scale: 1.05, tier: "back" },
  { position: [-0.32, 2.02, -0.4], rotation: [0.05, 0.05, 0.12], scale: 1.08, tier: "back" },
  { position: [0.34, 2.0, -0.38], rotation: [0.06, -0.08, -0.14], scale: 1.08, tier: "back" },
  { position: [0.92, 1.84, -0.3], rotation: [0.1, -0.18, -0.36], scale: 1.04, tier: "back" },
  { position: [-1.12, 1.48, -0.16], rotation: [0.16, 0.22, 0.48], scale: 0.96, tier: "back" },
  { position: [1.14, 1.44, -0.14], rotation: [0.18, -0.22, -0.48], scale: 0.96, tier: "back" },
  // Mid row (main focal dome)
  { position: [-0.62, 1.56, 0.04], rotation: [0.24, 0.16, 0.24], scale: 1.04, tier: "mid" },
  { position: [0.02, 1.66, 0.02], rotation: [0.22, 0.0, 0.0], scale: 1.1, tier: "mid" },
  { position: [0.64, 1.52, 0.06], rotation: [0.26, -0.14, -0.24], scale: 1.04, tier: "mid" },
  { position: [-0.36, 1.24, 0.24], rotation: [0.38, 0.1, 0.16], scale: 1.0, tier: "mid" },
  { position: [0.38, 1.22, 0.26], rotation: [0.4, -0.12, -0.18], scale: 1.0, tier: "mid" },
  // Front row (lower forward-tilted blooms)
  { position: [-0.74, 1.04, 0.34], rotation: [0.48, 0.2, 0.32], scale: 0.95, tier: "front" },
  { position: [0.0, 0.96, 0.44], rotation: [0.56, 0.0, 0.0], scale: 1.02, tier: "front" },
  { position: [0.74, 1.02, 0.36], rotation: [0.48, -0.2, -0.32], scale: 0.95, tier: "front" },
  { position: [0.0, 1.36, 0.32], rotation: [0.36, 0.04, -0.04], scale: 0.98, tier: "front" },
];

const CLASSIC_ROUND_SLOTS: SlotPose[] = [
  // Outer back ring
  { position: [-0.68, 1.62, -0.42], rotation: [-0.14, 0.2, 0.28], scale: 1.0, tier: "back" },
  { position: [0.0, 1.72, -0.52], rotation: [-0.2, 0.0, 0.0], scale: 1.02, tier: "back" },
  { position: [0.68, 1.62, -0.42], rotation: [-0.14, -0.2, -0.28], scale: 1.0, tier: "back" },
  { position: [-0.88, 1.34, 0.02], rotation: [0.1, 0.22, 0.42], scale: 0.96, tier: "back" },
  { position: [0.88, 1.34, 0.02], rotation: [0.1, -0.22, -0.42], scale: 0.96, tier: "back" },
  // Center dome
  { position: [0.0, 1.68, 0.0], rotation: [0.08, 0.0, 0.0], scale: 1.12, tier: "mid" },
  { position: [-0.46, 1.48, 0.14], rotation: [0.22, 0.14, 0.22], scale: 1.02, tier: "mid" },
  { position: [0.46, 1.48, 0.14], rotation: [0.22, -0.14, -0.22], scale: 1.02, tier: "mid" },
  // Front curve
  { position: [-0.56, 1.12, 0.46], rotation: [0.46, 0.16, 0.26], scale: 0.95, tier: "front" },
  { position: [0.0, 1.16, 0.54], rotation: [0.5, 0.0, 0.0], scale: 1.0, tier: "front" },
  { position: [0.56, 1.12, 0.46], rotation: [0.46, -0.16, -0.26], scale: 0.95, tier: "front" },
  { position: [0.0, 1.44, 0.36], rotation: [0.32, 0.0, 0.0], scale: 0.98, tier: "front" },
];

const PETITE_SLOTS: SlotPose[] = [
  { position: [-0.4, 1.62, -0.18], rotation: [0.08, 0.12, 0.22], scale: 0.94, tier: "back" },
  { position: [0.4, 1.62, -0.18], rotation: [0.08, -0.12, -0.22], scale: 0.94, tier: "back" },
  { position: [0.0, 1.56, 0.02], rotation: [0.18, 0.0, 0.0], scale: 1.04, tier: "mid" },
  { position: [-0.42, 1.24, 0.2], rotation: [0.36, 0.14, 0.22], scale: 0.94, tier: "mid" },
  { position: [0.42, 1.24, 0.2], rotation: [0.36, -0.14, -0.22], scale: 0.94, tier: "front" },
  { position: [0.0, 1.06, 0.34], rotation: [0.48, 0.0, 0.0], scale: 0.96, tier: "front" },
];

const TALL_CASCADE_SLOTS: SlotPose[] = [
  // High dramatic back spires
  { position: [-0.44, 2.32, -0.38], rotation: [0.04, 0.1, 0.16], scale: 1.08, tier: "back" },
  { position: [0.04, 2.48, -0.44], rotation: [0.02, 0.0, -0.04], scale: 1.12, tier: "back" },
  { position: [0.5, 2.26, -0.34], rotation: [0.06, -0.12, -0.2], scale: 1.06, tier: "back" },
  { position: [-0.82, 1.92, -0.22], rotation: [0.12, 0.16, 0.34], scale: 1.0, tier: "back" },
  { position: [0.84, 1.88, -0.2], rotation: [0.12, -0.16, -0.34], scale: 1.0, tier: "back" },
  // Upper-mid focal cluster
  { position: [-0.36, 1.9, 0.02], rotation: [0.2, 0.1, 0.14], scale: 1.05, tier: "mid" },
  { position: [0.36, 1.86, 0.04], rotation: [0.22, -0.1, -0.14], scale: 1.05, tier: "mid" },
  { position: [0.0, 1.62, 0.14], rotation: [0.28, 0.0, 0.0], scale: 1.1, tier: "mid" },
  { position: [-0.64, 1.44, 0.18], rotation: [0.34, 0.18, 0.28], scale: 0.98, tier: "mid" },
  { position: [0.66, 1.4, 0.2], rotation: [0.34, -0.18, -0.28], scale: 0.98, tier: "mid" },
  // Cascading front
  { position: [-0.34, 1.18, 0.36], rotation: [0.46, 0.12, 0.16], scale: 0.98, tier: "front" },
  { position: [0.34, 1.16, 0.38], rotation: [0.46, -0.12, -0.16], scale: 0.98, tier: "front" },
  { position: [0.0, 0.92, 0.48], rotation: [0.58, 0.0, 0.0], scale: 1.02, tier: "front" },
  { position: [-0.56, 0.88, 0.44], rotation: [0.56, 0.2, 0.28], scale: 0.9, tier: "front" },
  { position: [0.58, 0.86, 0.44], rotation: [0.56, -0.2, -0.28], scale: 0.9, tier: "front" },
  { position: [0.0, 1.32, 0.32], rotation: [0.38, 0.0, 0.0], scale: 0.96, tier: "front" },
];

export const BOUQUET_STYLES: BouquetStyleSpec[] = [
  {
    id: "korean-fan",
    nameEn: "Korean Fan Wrap",
    nameMs: "Korean Fan Wrap",
    descEn: "Wide layered paper wings with lush front-tilted blooms.",
    descMs: "Lipatan kertas kipas lebar bertingkat dengan bunga condong ke depan.",
    basePrice: 28,
    minStems: 5,
    maxStems: KOREAN_FAN_SLOTS.length,
    slots: KOREAN_FAN_SLOTS,
  },
  {
    id: "classic-round",
    nameEn: "Classic Round Dome",
    nameMs: "Bulat Klasik (Dome)",
    descEn: "Full symmetrical 360° dome wrapped evenly all around.",
    descMs: "Susunan bulat padat 360° yang seimbang dari semua sudut.",
    basePrice: 25,
    minStems: 5,
    maxStems: CLASSIC_ROUND_SLOTS.length,
    slots: CLASSIC_ROUND_SLOTS,
  },
  {
    id: "petite",
    nameEn: "Petite Mini",
    nameMs: "Petite Mini",
    descEn: "Compact sweet bouquet, ideal for graduations & daily gifts.",
    descMs: "Saiz kompak comel, sesuai untuk konvokesyen & hadiah ringkas.",
    basePrice: 18,
    minStems: 3,
    maxStems: PETITE_SLOTS.length,
    slots: PETITE_SLOTS,
  },
  {
    id: "tall-cascade",
    nameEn: "Tall Cascade",
    nameMs: "Tinggi Cascade",
    descEn: "Dramatic tall silhouette with cascading layers for statement gifts.",
    descMs: "Siluet tinggi & dramatik bertingkat untuk hadiah istimewa.",
    basePrice: 35,
    minStems: 7,
    maxStems: TALL_CASCADE_SLOTS.length,
    slots: TALL_CASCADE_SLOTS,
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// Wrapper Colors & Patterns
// ─────────────────────────────────────────────────────────────────────────────

export const WRAPPER_COLORS: SwatchColor[] = [
  { id: "ivory", hex: "#f7f3ec", nameEn: "Ivory White", nameMs: "Putih Gading" },
  { id: "blush", hex: "#f4d7e3", nameEn: "Soft Blush", nameMs: "Pink Lembut" },
  { id: "champagne", hex: "#e8d7be", nameEn: "Champagne", nameMs: "Champagne" },
  { id: "sage", hex: "#c7d9cd", nameEn: "Sage Mist", nameMs: "Hijau Sage" },
  { id: "lilac", hex: "#ddd0ec", nameEn: "Pastel Lilac", nameMs: "Ungu Pastel" },
  { id: "dusty-blue", hex: "#c7d9e8", nameEn: "Dusty Blue", nameMs: "Biru Lembut" },
  { id: "terracotta", hex: "#d99b7c", nameEn: "Warm Clay", nameMs: "Terracotta" },
  { id: "midnight", hex: "#262328", nameEn: "Midnight Black", nameMs: "Hitam Matte" },
];

export const WRAPPER_PATTERNS: WrapperPatternSpec[] = [
  { id: "embossed-floral", nameEn: "Embossed Floral", nameMs: "Timbul Floral", addOnPrice: 6 },
  { id: "matte-korean", nameEn: "Matte Korean", nameMs: "Matte Korea", addOnPrice: 0 },
  { id: "gold-edge", nameEn: "Gold Border", nameMs: "Garis Emas", addOnPrice: 5 },
  { id: "frosted", nameEn: "Frosted Sheer", nameMs: "Frosted Lutsinar", addOnPrice: 4 },
  { id: "gingham", nameEn: "Gingham Check", nameMs: "Kotak Gingham", addOnPrice: 4 },
  { id: "kraft", nameEn: "Rustic Kraft", nameMs: "Kertas Kraf", addOnPrice: 0 },
];

// ─────────────────────────────────────────────────────────────────────────────
// Ribbon Colors, Materials & Styles
// ─────────────────────────────────────────────────────────────────────────────

export const RIBBON_COLORS: SwatchColor[] = [
  { id: "blush-pink", hex: "#e59cb3", nameEn: "Satin Blush", nameMs: "Pink Satin" },
  { id: "mulberry", hex: "#7d0a4f", nameEn: "Mulberry Plum", nameMs: "Mulberry" },
  { id: "champagne-gold", hex: "#d6b57c", nameEn: "Champagne Gold", nameMs: "Emas Champagne" },
  { id: "ivory", hex: "#f5efe6", nameEn: "Pearl Ivory", nameMs: "Putih Mutiara" },
  { id: "sage", hex: "#4a785f", nameEn: "Botanical Sage", nameMs: "Hijau Sage" },
  { id: "dusty-blue", hex: "#6a8fb8", nameEn: "Dusty Blue", nameMs: "Biru Lembut" },
  { id: "terracotta", hex: "#b85d38", nameEn: "Terracotta", nameMs: "Terracotta" },
  { id: "midnight", hex: "#1f1b20", nameEn: "Obsidian Black", nameMs: "Hitam" },
];

export const RIBBON_MATERIALS: RibbonMaterialSpec[] = [
  { id: "satin", nameEn: "Silk Satin", nameMs: "Satin Berkilat", addOnPrice: 0 },
  { id: "organza", nameEn: "Sheer Organza", nameMs: "Organza Lutsinar", addOnPrice: 3 },
  { id: "velvet", nameEn: "Plush Velvet", nameMs: "Baldu Velvet", addOnPrice: 5 },
  { id: "grosgrain", nameEn: "Grosgrain", nameMs: "Grosgrain", addOnPrice: 2 },
];

export const RIBBON_STYLES: RibbonStyleSpec[] = [
  { id: "classic-bow", nameEn: "Classic Bow", nameMs: "Ikatan Klasik" },
  { id: "double-bow", nameEn: "Double Bow", nameMs: "Ikatan Berganda" },
  { id: "long-tails", nameEn: "Long Flowing", nameMs: "Juntaian Panjang" },
];

// ─────────────────────────────────────────────────────────────────────────────
// Curated Presets (Default inspired by the Ayasha reference bouquet)
// ─────────────────────────────────────────────────────────────────────────────

export const DEFAULT_BOUQUET_CONFIG: BouquetConfig = {
  styleId: "korean-fan",
  flowers: [
    { flowerId: "orchid", colorId: "magenta", qty: 2 },
    { flowerId: "rose", colorId: "pink", qty: 2 },
    { flowerId: "lotus", colorId: "peach", qty: 2 },
    { flowerId: "carnation", colorId: "purple", qty: 1 },
    { flowerId: "daisy", colorId: "blue", qty: 1 },
    { flowerId: "daisy", colorId: "white", qty: 1 },
    { flowerId: "sunflower", colorId: "gold", qty: 2 },
    { flowerId: "lavender", colorId: "lavender", qty: 2 },
    { flowerId: "eucalyptus", colorId: "sage", qty: 2 },
  ],
  wrapperOuterColor: "ivory",
  wrapperInnerColor: "ivory",
  wrapperPattern: "embossed-floral",
  ribbonColor: "blush-pink",
  ribbonMaterial: "satin",
  ribbonStyle: "classic-bow",
  shuffleSeed: 1,
};

export const BOUQUET_PRESETS: BouquetPreset[] = [
  {
    id: "ayasha-garden",
    nameEn: "Ayasha Garden Mix",
    nameMs: "Taman Ayasha",
    config: DEFAULT_BOUQUET_CONFIG,
  },
  {
    id: "pastel-dream",
    nameEn: "Pastel Dream",
    nameMs: "Impian Pastel",
    config: {
      styleId: "classic-round",
      flowers: [
        { flowerId: "rose", colorId: "pink", qty: 3 },
        { flowerId: "lotus", colorId: "blush", qty: 2 },
        { flowerId: "orchid", colorId: "white", qty: 2 },
        { flowerId: "daisy", colorId: "white", qty: 2 },
        { flowerId: "eucalyptus", colorId: "sage", qty: 3 },
      ],
      wrapperOuterColor: "blush",
      wrapperInnerColor: "ivory",
      wrapperPattern: "matte-korean",
      ribbonColor: "champagne-gold",
      ribbonMaterial: "organza",
      ribbonStyle: "double-bow",
      shuffleSeed: 2,
    },
  },
  {
    id: "sunset-cascade",
    nameEn: "Sunset Cascade",
    nameMs: "Senja Cascade",
    config: {
      styleId: "tall-cascade",
      flowers: [
        { flowerId: "sunflower", colorId: "gold", qty: 3 },
        { flowerId: "rose", colorId: "orange", qty: 3 },
        { flowerId: "tulip", colorId: "yellow", qty: 2 },
        { flowerId: "lotus", colorId: "peach", qty: 2 },
        { flowerId: "eucalyptus", colorId: "forest", qty: 3 },
        { flowerId: "leaves", colorId: "forest", qty: 2 },
      ],
      wrapperOuterColor: "champagne",
      wrapperInnerColor: "terracotta",
      wrapperPattern: "gold-edge",
      ribbonColor: "terracotta",
      ribbonMaterial: "velvet",
      ribbonStyle: "long-tails",
      shuffleSeed: 3,
    },
  },
  {
    id: "petite-plum",
    nameEn: "Petite Mulberry",
    nameMs: "Petite Mulberry",
    config: {
      styleId: "petite",
      flowers: [
        { flowerId: "rose", colorId: "red", qty: 2 },
        { flowerId: "orchid", colorId: "lilac", qty: 1 },
        { flowerId: "daisy", colorId: "white", qty: 1 },
        { flowerId: "eucalyptus", colorId: "sage", qty: 2 },
      ],
      wrapperOuterColor: "midnight",
      wrapperInnerColor: "blush",
      wrapperPattern: "gold-edge",
      ribbonColor: "mulberry",
      ribbonMaterial: "satin",
      ribbonStyle: "classic-bow",
      shuffleSeed: 4,
    },
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// Lookup Helpers
// ─────────────────────────────────────────────────────────────────────────────

export function getStyleSpec(id: BouquetStyleId): BouquetStyleSpec {
  return BOUQUET_STYLES.find((s) => s.id === id) ?? BOUQUET_STYLES[0];
}

export function getFlowerSpec(id: FlowerId): FlowerSpec {
  return FLOWERS.find((f) => f.id === id) ?? FLOWERS[0];
}

export function getWrapperColor(id: string): SwatchColor {
  return WRAPPER_COLORS.find((c) => c.id === id) ?? WRAPPER_COLORS[0];
}

export function getWrapperPattern(id: WrapperPatternId): WrapperPatternSpec {
  return WRAPPER_PATTERNS.find((p) => p.id === id) ?? WRAPPER_PATTERNS[0];
}

export function getRibbonColor(id: string): SwatchColor {
  return RIBBON_COLORS.find((c) => c.id === id) ?? RIBBON_COLORS[0];
}

export function getRibbonMaterial(id: RibbonMaterialId): RibbonMaterialSpec {
  return RIBBON_MATERIALS.find((m) => m.id === id) ?? RIBBON_MATERIALS[0];
}

// ─────────────────────────────────────────────────────────────────────────────
// Pure Domain Logic: Stem Counting, Pricing, Clamping & Deterministic Layout
// ─────────────────────────────────────────────────────────────────────────────

export function totalStems(flowers: FlowerSelection[]): number {
  return flowers.reduce((sum, item) => sum + Math.max(0, item.qty), 0);
}

export type PriceBreakdown = {
  basePrice: number;
  flowersPrice: number;
  wrapperAddOn: number;
  ribbonAddOn: number;
  total: number;
};

export function calculateBouquetPrice(config: BouquetConfig): PriceBreakdown {
  const style = getStyleSpec(config.styleId);
  const pattern = getWrapperPattern(config.wrapperPattern);
  const ribbonMat = getRibbonMaterial(config.ribbonMaterial);

  const flowersPrice = config.flowers.reduce((sum, item) => {
    const spec = getFlowerSpec(item.flowerId);
    return sum + spec.price * Math.max(0, item.qty);
  }, 0);

  const basePrice = style.basePrice;
  const wrapperAddOn = pattern.addOnPrice;
  const ribbonAddOn = ribbonMat.addOnPrice;

  return {
    basePrice,
    flowersPrice,
    wrapperAddOn,
    ribbonAddOn,
    total: basePrice + flowersPrice + wrapperAddOn + ribbonAddOn,
  };
}

/** Trims stems cleanly when switching to a smaller bouquet style. */
export function clampFlowersToStyle(flowers: FlowerSelection[], styleId: BouquetStyleId): FlowerSelection[] {
  const max = getStyleSpec(styleId).maxStems;
  let remaining = max;
  const next: FlowerSelection[] = [];
  for (const item of flowers) {
    if (remaining <= 0) break;
    const take = Math.min(Math.max(0, item.qty), remaining);
    if (take > 0) {
      next.push({ ...item, qty: take });
      remaining -= take;
    }
  }
  return next;
}

/** Deterministic PRNG (Mulberry32) so shuffle results stay consistent across renders. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(arr: T[], seed: number): T[] {
  const out = [...arr];
  const rand = mulberry32(seed || 1);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Places fillers/foliage into back slots first, then distributes focal blooms across
 * mid and front slots so the bouquet always looks balanced and full.
 */
export function arrangeFlowers(config: BouquetConfig): PlacedStem[] {
  const style = getStyleSpec(config.styleId);
  const fillers: { flowerId: FlowerId; colorHex: string; accentHex: string; modelUrl?: string }[] = [];
  const focals: { flowerId: FlowerId; colorHex: string; accentHex: string; modelUrl?: string }[] = [];

  for (const sel of config.flowers) {
    const spec = getFlowerSpec(sel.flowerId);
    const color = spec.colors.find((c) => c.id === sel.colorId) ?? spec.colors[0];
    const entry = {
      flowerId: spec.id,
      colorHex: color.hex,
      accentHex: color.accentHex ?? color.hex,
      modelUrl: spec.modelUrl,
    };
    const count = Math.max(0, sel.qty);
    for (let i = 0; i < count; i++) {
      if (spec.category === "filler") fillers.push(entry);
      else focals.push(entry);
    }
  }

  const shuffledFillers = seededShuffle(fillers, config.shuffleSeed * 31 + 7);
  const shuffledFocals = seededShuffle(focals, config.shuffleSeed * 97 + 13);

  const backSlots = style.slots.filter((s) => s.tier === "back");
  const midSlots = style.slots.filter((s) => s.tier === "mid");
  const frontSlots = style.slots.filter((s) => s.tier === "front");

  // Fillers prefer back slots; overflow fillers go to mid/front.
  // Focals prefer mid -> front -> remaining back slots.
  const orderedSlotsForFillers = [...backSlots, ...midSlots, ...frontSlots];
  const usedIndices = new Set<number>();
  const placed: PlacedStem[] = [];

  let counter = 0;

  for (const stem of shuffledFillers) {
    const slotIdx = orderedSlotsForFillers.findIndex((_, idx) => !usedIndices.has(idx));
    if (slotIdx === -1) break;
    usedIndices.add(slotIdx);
    placed.push({
      key: `${stem.flowerId}-${counter++}`,
      ...stem,
      pose: orderedSlotsForFillers[slotIdx],
    });
  }

  // Remaining slots prioritized for focals: mid -> front -> back
  const remainingSlots = [
    ...midSlots.filter((s) => !usedIndices.has(orderedSlotsForFillers.indexOf(s))),
    ...frontSlots.filter((s) => !usedIndices.has(orderedSlotsForFillers.indexOf(s))),
    ...backSlots.filter((s) => !usedIndices.has(orderedSlotsForFillers.indexOf(s))),
  ];

  for (let i = 0; i < shuffledFocals.length && i < remainingSlots.length; i++) {
    const stem = shuffledFocals[i];
    placed.push({
      key: `${stem.flowerId}-${counter++}`,
      ...stem,
      pose: remainingSlots[i],
    });
  }

  return placed;
}
