import type * as THREE_NS from "three";

export const THREE: typeof THREE_NS;
export class RoundedBoxGeometry extends THREE_NS.BufferGeometry {
  constructor(width?: number, height?: number, depth?: number, segments?: number, radius?: number);
}
export const FONT_SANS: string;
export const FONT_SERIF: string;
export const PLUM: string;
export const PLUM_DARK: string;
export const PLUM_LIGHT: string;
export const PETAL: string;
export const BLUSH: string;
export const GOLD: string;
export const CREAM: string;
export const INK: string;
export const W: number;
export const H: number;
export const renderer: THREE_NS.WebGLRenderer | null;
export const scene: THREE_NS.Scene | null;
export const camera: THREE_NS.PerspectiveCamera | null;
export const ASSETS: {
  logoMark: HTMLImageElement | null;
  logoBadge: HTMLImageElement | null;
  wordmark: HTMLImageElement | null;
  wordmarkLight: HTMLImageElement | null;
  mascot: HTMLImageElement | null;
  products: { img: HTMLImageElement; name: string }[];
};

export function preloadCoreAssets(): Promise<void>;
export function preloadRealHeads(): Promise<void>;
export function initCore(
  container: HTMLElement,
  opts?: { maxDpr?: number },
): {
  renderer: THREE_NS.WebGLRenderer;
  scene: THREE_NS.Scene;
  camera: THREE_NS.PerspectiveCamera;
};
export function resizeCore(w: number, h: number, maxDpr?: number): void;
export function disposeCore(): void;
export function resetAllLibCaches(): void;
export function runBeforeHooks(cam?: THREE_NS.Camera): void;
export function renderFrame(): void;
export function toOverlay(obj: THREE_NS.Object3D): THREE_NS.Object3D;
export function mat(color: string, o?: Record<string, unknown>): THREE_NS.MeshStandardMaterial;
export function mesh(
  geo: THREE_NS.BufferGeometry,
  material: THREE_NS.Material | THREE_NS.Material[],
  x?: number,
  y?: number,
  z?: number,
  parent?: THREE_NS.Object3D,
): THREE_NS.Mesh;
export function box(
  w: number,
  h: number,
  d: number,
  m: THREE_NS.Material,
  x?: number,
  y?: number,
  z?: number,
  parent?: THREE_NS.Object3D,
  r?: number,
): THREE_NS.Mesh;
export function cyl(
  rt: number,
  rb: number,
  h: number,
  m: THREE_NS.Material,
  x?: number,
  y?: number,
  z?: number,
  parent?: THREE_NS.Object3D,
  seg?: number,
): THREE_NS.Mesh;
export function planks(a: string, b: string, rep?: [number, number]): THREE_NS.CanvasTexture;
export function tiles(
  c: string,
  line: string,
  n?: number,
  rep?: [number, number],
  vary?: number,
): THREE_NS.CanvasTexture;
export function brickTex(c: string, rep?: [number, number]): THREE_NS.CanvasTexture;
export function group(
  x?: number,
  y?: number,
  z?: number,
  ry?: number,
  parent?: THREE_NS.Object3D,
): THREE_NS.Group;
export function brandSign(
  wm: number,
  hm: number,
  x: number,
  y: number,
  z: number,
  ry?: number,
  parent?: THREE_NS.Object3D,
  opts?: Record<string, unknown>,
): THREE_NS.Mesh;
export function panel(
  tex: THREE_NS.Texture,
  wm: number,
  hm: number,
  o?: Record<string, unknown>,
): THREE_NS.Mesh;
export function textTex(lines: unknown, opts?: Record<string, unknown>): THREE_NS.CanvasTexture;
export function canvasTex(
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
  repeat?: [number, number],
): THREE_NS.CanvasTexture;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const fx: Record<string, (...args: any[]) => any>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const people: Record<string, (...args: any[]) => any>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const product: Record<string, (...args: any[]) => any>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const props: Record<string, (...args: any[]) => any>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const arch: Record<string, any>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const town: Record<string, (...args: any[]) => any>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const env: Record<string, (...args: any[]) => any>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const vehicles: Record<string, (...args: any[]) => any>;
