"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { BouquetStyleId, WrapperPatternId } from "@/lib/bouquet";

type WrapperModelProps = {
  styleId: BouquetStyleId;
  outerColorHex: string;
  innerColorHex: string;
  pattern: WrapperPatternId;
};

/** Generates crisp procedural pattern + bump textures for realistic wrapping paper. */
function usePaperTextures(pattern: WrapperPatternId, colorHex: string) {
  const textures = useMemo(() => {
    if (typeof document === "undefined") {
      return { map: null as THREE.CanvasTexture | null, bumpMap: null as THREE.CanvasTexture | null };
    }

    const size = 512;
    const colorCanvas = document.createElement("canvas");
    colorCanvas.width = size;
    colorCanvas.height = size;
    const cctx = colorCanvas.getContext("2d");

    const bumpCanvas = document.createElement("canvas");
    bumpCanvas.width = size;
    bumpCanvas.height = size;
    const bctx = bumpCanvas.getContext("2d");

    if (!cctx || !bctx) return { map: null, bumpMap: null };

    // Base fill
    cctx.fillStyle = colorHex;
    cctx.fillRect(0, 0, size, size);

    bctx.fillStyle = "#808080";
    bctx.fillRect(0, 0, size, size);

    if (pattern === "embossed-floral") {
      // Delicate tone-on-tone embossed botanical damask relief (matching reference photo)
      bctx.strokeStyle = "#d8d8d8";
      bctx.fillStyle = "#c8c8c8";
      cctx.strokeStyle = "rgba(255,255,255,0.16)";
      bctx.lineWidth = 3;
      cctx.lineWidth = 2;

      for (let y = 32; y < size; y += 64) {
        for (let x = 32; x < size; x += 64) {
          const ox = (Math.floor(y / 64) % 2) * 32;
          const cx = (x + ox) % size;
          for (let p = 0; p < 6; p++) {
            const ang = (p / 6) * Math.PI * 2;
            const px = cx + Math.cos(ang) * 14;
            const py = y + Math.sin(ang) * 14;
            bctx.beginPath();
            bctx.ellipse(px, py, 9, 5, ang, 0, Math.PI * 2);
            bctx.fill();
            cctx.beginPath();
            cctx.ellipse(px, py, 9, 5, ang, 0, Math.PI * 2);
            cctx.stroke();
          }
          bctx.beginPath();
          bctx.arc(cx, y, 5, 0, Math.PI * 2);
          bctx.fillStyle = "#efefef";
          bctx.fill();
          bctx.fillStyle = "#c8c8c8";
        }
      }
    } else if (pattern === "gold-edge") {
      // Elegant metallic gold trim near top edge + fine vertical paper grain
      cctx.fillStyle = "#d4af5a";
      cctx.fillRect(0, 14, size, 12);
      cctx.fillStyle = "rgba(212, 175, 90, 0.45)";
      cctx.fillRect(0, 32, size, 3);
      bctx.fillStyle = "#bdbdbd";
      bctx.fillRect(0, 14, size, 12);
    } else if (pattern === "gingham") {
      // Classic woven gingham check
      const cell = 32;
      cctx.fillStyle = "rgba(255,255,255,0.34)";
      for (let x = 0; x < size; x += cell * 2) {
        cctx.fillRect(x, 0, cell, size);
      }
      cctx.fillStyle = "rgba(0,0,0,0.07)";
      for (let y = 0; y < size; y += cell * 2) {
        cctx.fillRect(0, y, size, cell);
      }
      bctx.fillStyle = "#969696";
      for (let y = 0; y < size; y += 8) {
        bctx.fillRect(0, y, size, 2);
      }
    } else if (pattern === "kraft") {
      // Warm fibrous organic kraft paper specks & streaks
      for (let i = 0; i < 1600; i++) {
        const rx = (i * 73) % size;
        const ry = (i * 137) % size;
        const len = 4 + (i % 10);
        cctx.fillStyle = i % 3 === 0 ? "rgba(92,62,36,0.14)" : "rgba(255,244,228,0.12)";
        cctx.fillRect(rx, ry, len, 1.5);
        bctx.fillStyle = i % 2 === 0 ? "#9c9c9c" : "#6c6c6c";
        bctx.fillRect(rx, ry, len, 1.5);
      }
    } else {
      // Subtle micro paper grain for matte-korean & frosted
      for (let i = 0; i < 900; i++) {
        const rx = (i * 97) % size;
        const ry = (i * 53) % size;
        bctx.fillStyle = i % 2 === 0 ? "#8a8a8a" : "#767676";
        bctx.fillRect(rx, ry, 2, 2);
      }
    }

    const map = new THREE.CanvasTexture(colorCanvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(1.5, 1.5);

    const bumpMap = new THREE.CanvasTexture(bumpCanvas);
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(1.5, 1.5);

    return { map, bumpMap };
  }, [pattern, colorHex]);

  useEffect(() => {
    return () => {
      textures.map?.dispose();
      textures.bumpMap?.dispose();
    };
  }, [textures]);

  return textures;
}

/** Curved flared paper sheet geometry to mimic real folded bouquet wrapping paper. */
function CurvedPaperSheet({
  width,
  height,
  curve = 0.28,
  flare = 0.32,
  position,
  rotation,
  materialProps,
}: {
  width: number;
  height: number;
  curve?: number;
  flare?: number;
  position: [number, number, number];
  rotation: [number, number, number];
  materialProps: React.ComponentProps<"meshPhysicalMaterial">;
}) {
  const geom = useMemo(() => {
    const g = new THREE.PlaneGeometry(width, height, 14, 14);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      // Normalized vertical coordinate: 0 at bottom, 1 at top
      const ny = (y + height / 2) / height;
      // Taper narrower at the handle base, flare wide at top
      const taper = 0.42 + ny * (0.58 + flare);
      const nx = x * taper;
      // Gentle cylindrical cup curve + soft natural wave at top edge
      const zCurve = -Math.pow(nx / (width * 0.65), 2) * curve * (0.4 + ny * 0.8);
      const topWave = Math.sin(nx * 3.5) * 0.035 * Math.pow(ny, 2);
      pos.setXYZ(i, nx, y, zCurve + topWave);
    }
    g.computeVertexNormals();
    return g;
  }, [width, height, curve, flare]);

  useEffect(() => () => geom.dispose(), [geom]);

  return (
    <mesh geometry={geom} position={position} rotation={rotation} castShadow receiveShadow>
      <meshPhysicalMaterial side={THREE.DoubleSide} {...materialProps} />
    </mesh>
  );
}

export function BouquetWrapper({ styleId, outerColorHex, innerColorHex, pattern }: WrapperModelProps) {
  const { map, bumpMap } = usePaperTextures(pattern, outerColorHex);

  const isFrosted = pattern === "frosted";
  const outerMat: React.ComponentProps<"meshPhysicalMaterial"> = {
    color: map ? "#ffffff" : outerColorHex,
    map: map ?? undefined,
    bumpMap: bumpMap ?? undefined,
    bumpScale: pattern === "embossed-floral" ? 0.032 : pattern === "kraft" ? 0.018 : 0.008,
    roughness: isFrosted ? 0.42 : pattern === "kraft" ? 0.92 : 0.72,
    metalness: 0.02,
    transparent: isFrosted,
    opacity: isFrosted ? 0.78 : 1,
    sheen: pattern === "embossed-floral" ? 0.25 : 0.1,
    sheenColor: "#ffffff",
  };

  const innerTissueMat: React.ComponentProps<"meshPhysicalMaterial"> = {
    color: innerColorHex,
    roughness: 0.88,
    metalness: 0,
    transparent: true,
    opacity: 0.9,
    sheen: 0.2,
  };

  const scaleFactor = styleId === "petite" ? 0.74 : styleId === "tall-cascade" ? 1.12 : 1;

  return (
    <group scale={[scaleFactor, styleId === "tall-cascade" ? 1.18 : scaleFactor, scaleFactor]}>
      {/* Tapered handle sleeve */}
      <mesh position={[0, -0.58, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.37, 0.27, 1.15, 24, 1, true]} />
        <meshPhysicalMaterial side={THREE.DoubleSide} {...outerMat} />
      </mesh>
      {/* Closed bottom cap so stems don't poke out visually */}
      <mesh position={[0, -1.14, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.27, 20]} />
        <meshPhysicalMaterial color={outerColorHex} roughness={0.85} side={THREE.DoubleSide} />
      </mesh>

      {styleId === "korean-fan" && (
        <group>
          {/* Tall crisp layered back fan wings (signature Korean Fan Wrap) */}
          <CurvedPaperSheet
            width={1.6}
            height={2.35}
            curve={0.34}
            flare={0.48}
            position={[-0.42, 1.05, -0.64]}
            rotation={[-0.14, 0.24, 0.24]}
            materialProps={outerMat}
          />
          <CurvedPaperSheet
            width={1.6}
            height={2.35}
            curve={0.34}
            flare={0.48}
            position={[0.42, 1.05, -0.64]}
            rotation={[-0.14, -0.24, -0.24]}
            materialProps={outerMat}
          />
          <CurvedPaperSheet
            width={1.5}
            height={2.48}
            curve={0.28}
            flare={0.35}
            position={[0, 1.15, -0.72]}
            rotation={[-0.16, 0, 0]}
            materialProps={outerMat}
          />

          {/* Side curled paper rolls / wings */}
          <CurvedPaperSheet
            width={1.15}
            height={1.55}
            curve={0.46}
            flare={0.38}
            position={[-1.02, 0.54, -0.08]}
            rotation={[0.08, 0.78, 0.44]}
            materialProps={outerMat}
          />
          <CurvedPaperSheet
            width={1.15}
            height={1.55}
            curve={0.46}
            flare={0.38}
            position={[1.02, 0.54, -0.08]}
            rotation={[0.08, -0.78, -0.44]}
            materialProps={outerMat}
          />

          {/* Inner tissue ruffles peeking softly in front */}
          <CurvedPaperSheet
            width={1.32}
            height={0.92}
            curve={0.4}
            flare={0.34}
            position={[-0.28, 0.34, 0.44]}
            rotation={[0.62, -0.22, 0.16]}
            materialProps={innerTissueMat}
          />
          <CurvedPaperSheet
            width={1.32}
            height={0.92}
            curve={0.4}
            flare={0.34}
            position={[0.28, 0.34, 0.44]}
            rotation={[0.62, 0.22, -0.16]}
            materialProps={innerTissueMat}
          />

          {/* Front lower crisp folded collar */}
          <CurvedPaperSheet
            width={1.42}
            height={0.78}
            curve={0.36}
            flare={0.3}
            position={[0, 0.16, 0.54]}
            rotation={[0.72, 0, 0]}
            materialProps={outerMat}
          />
        </group>
      )}

      {styleId === "classic-round" && (
        <group>
          {/* Symmetrical 6-sheet 360° scalloped collar sitting neatly below the bloom dome */}
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const ang = (i / 6) * Math.PI * 2;
            return (
              <group key={`cr-${i}`} rotation={[0, ang, 0]}>
                <CurvedPaperSheet
                  width={1.28}
                  height={1.38}
                  curve={0.44}
                  flare={0.38}
                  position={[0, 0.48, -0.62]}
                  rotation={[-0.36, 0, 0]}
                  materialProps={outerMat}
                />
              </group>
            );
          })}
          {/* Inner tissue ring */}
          {[0, 1, 2, 3].map((i) => {
            const ang = (i / 4) * Math.PI * 2 + 0.4;
            return (
              <group key={`crt-${i}`} rotation={[0, ang, 0]}>
                <CurvedPaperSheet
                  width={1.08}
                  height={1.0}
                  curve={0.4}
                  flare={0.28}
                  position={[0, 0.42, -0.5]}
                  rotation={[-0.28, 0, 0]}
                  materialProps={innerTissueMat}
                />
              </group>
            );
          })}
        </group>
      )}

      {styleId === "petite" && (
        <group>
          {/* Neat 3-wing compact cone */}
          <CurvedPaperSheet
            width={1.25}
            height={1.95}
            curve={0.38}
            flare={0.34}
            position={[0, 0.88, -0.46]}
            rotation={[-0.14, 0, 0]}
            materialProps={outerMat}
          />
          <CurvedPaperSheet
            width={1.08}
            height={1.7}
            curve={0.42}
            flare={0.32}
            position={[-0.56, 0.7, -0.14]}
            rotation={[0.04, 0.58, 0.24]}
            materialProps={outerMat}
          />
          <CurvedPaperSheet
            width={1.08}
            height={1.7}
            curve={0.42}
            flare={0.32}
            position={[0.56, 0.7, -0.14]}
            rotation={[0.04, -0.58, -0.24]}
            materialProps={outerMat}
          />
          <CurvedPaperSheet
            width={1.12}
            height={0.95}
            curve={0.38}
            flare={0.24}
            position={[0, 0.3, 0.42]}
            rotation={[0.55, 0, 0]}
            materialProps={innerTissueMat}
          />
        </group>
      )}

      {styleId === "tall-cascade" && (
        <group>
          {/* Dramatic high diamond back wings */}
          <CurvedPaperSheet
            width={1.38}
            height={2.65}
            curve={0.26}
            flare={0.32}
            position={[0, 1.24, -0.62]}
            rotation={[-0.1, 0, 0]}
            materialProps={outerMat}
          />
          <CurvedPaperSheet
            width={1.22}
            height={2.25}
            curve={0.34}
            flare={0.38}
            position={[-0.58, 0.96, -0.34]}
            rotation={[-0.06, 0.42, 0.22]}
            materialProps={outerMat}
          />
          <CurvedPaperSheet
            width={1.22}
            height={2.25}
            curve={0.34}
            flare={0.38}
            position={[0.58, 0.96, -0.34]}
            rotation={[-0.06, -0.42, -0.22]}
            materialProps={outerMat}
          />
          <CurvedPaperSheet
            width={1.28}
            height={1.1}
            curve={0.36}
            flare={0.3}
            position={[0, 0.36, 0.44]}
            rotation={[0.58, 0, 0]}
            materialProps={innerTissueMat}
          />
          <CurvedPaperSheet
            width={1.32}
            height={0.9}
            curve={0.36}
            flare={0.28}
            position={[0, 0.18, 0.5]}
            rotation={[0.64, 0, 0]}
            materialProps={outerMat}
          />
        </group>
      )}
    </group>
  );
}
