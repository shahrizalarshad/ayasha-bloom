"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { BouquetStyleId, RibbonMaterialId, RibbonStyleId } from "@/lib/bouquet";

type RibbonModelProps = {
  colorHex: string;
  material: RibbonMaterialId;
  style: RibbonStyleId;
  bouquetStyleId: BouquetStyleId;
};

/** Builds a smooth sculpted ribbon loop using a flattened CatmullRomCurve3 tube. */
function RibbonLoop({
  side,
  scale = 1,
  tiltY = 0,
  tiltZ = 0,
  matProps,
}: {
  side: -1 | 1;
  scale?: number;
  tiltY?: number;
  tiltZ?: number;
  matProps: React.ComponentProps<"meshPhysicalMaterial">;
}) {
  const geom = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(side * 0.22, 0.13, 0.08),
        new THREE.Vector3(side * 0.42, 0.09, 0.05),
        new THREE.Vector3(side * 0.44, -0.08, 0.01),
        new THREE.Vector3(side * 0.22, -0.1, 0.03),
        new THREE.Vector3(0, 0, 0),
      ],
      true,
    );
    const tube = new THREE.TubeGeometry(curve, 36, 0.052, 8, true);
    // Flatten along Z to look like a real woven satin ribbon band
    tube.scale(1, 1.35, 0.32);
    tube.computeVertexNormals();
    return tube;
  }, [side]);

  useEffect(() => () => geom.dispose(), [geom]);

  return (
    <mesh geometry={geom} scale={scale} rotation={[0, tiltY, tiltZ]} castShadow receiveShadow>
      <meshPhysicalMaterial {...matProps} />
    </mesh>
  );
}

/** Graceful flowing ribbon tail hanging down from the center knot. */
function RibbonTail({
  side,
  length = 0.85,
  matProps,
}: {
  side: -1 | 1;
  length?: number;
  matProps: React.ComponentProps<"meshPhysicalMaterial">;
}) {
  const geom = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0.02),
      new THREE.Vector3(side * 0.12, -length * 0.28, 0.09),
      new THREE.Vector3(side * 0.19, -length * 0.62, 0.05),
      new THREE.Vector3(side * 0.24, -length, 0.11),
    ]);
    const tube = new THREE.TubeGeometry(curve, 24, 0.058, 6, false);
    tube.scale(1.15, 1, 0.18);
    tube.computeVertexNormals();
    return tube;
  }, [side, length]);

  useEffect(() => () => geom.dispose(), [geom]);

  return (
    <mesh geometry={geom} castShadow receiveShadow>
      <meshPhysicalMaterial {...matProps} />
    </mesh>
  );
}

export function BouquetRibbon({ colorHex, material, style, bouquetStyleId }: RibbonModelProps) {
  const scaleFactor = bouquetStyleId === "petite" ? 0.78 : bouquetStyleId === "tall-cascade" ? 1.08 : 1;

  const matProps = useMemo<React.ComponentProps<"meshPhysicalMaterial">>(() => {
    switch (material) {
      case "organza":
        return {
          color: colorHex,
          roughness: 0.22,
          metalness: 0.05,
          transparent: true,
          opacity: 0.62,
          sheen: 0.65,
          sheenColor: "#ffffff",
          side: THREE.DoubleSide,
        };
      case "velvet":
        return {
          color: colorHex,
          roughness: 0.94,
          metalness: 0,
          sheen: 1.0,
          sheenRoughness: 0.6,
          sheenColor: colorHex,
        };
      case "grosgrain":
        return {
          color: colorHex,
          roughness: 0.68,
          metalness: 0.02,
          sheen: 0.25,
          sheenColor: "#ffffff",
        };
      case "satin":
      default:
        return {
          color: colorHex,
          roughness: 0.26,
          metalness: 0.06,
          clearcoat: 0.22,
          clearcoatRoughness: 0.35,
          sheen: 0.9,
          sheenRoughness: 0.3,
          sheenColor: "#ffffff",
        };
    }
  }, [colorHex, material]);

  const tailLength = style === "long-tails" ? 1.18 : 0.78;

  return (
    <group position={[0, -0.2 * scaleFactor, 0]} scale={scaleFactor}>
      {/* Ribbon waist wrap band */}
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[0.36, 0.34, 0.21, 28, 1, true]} />
        <meshPhysicalMaterial side={THREE.DoubleSide} {...matProps} />
      </mesh>

      {/* Bow assembly on front of bouquet */}
      <group position={[0, 0, 0.365]} scale={1.22}>
        {/* Center sculpted knot */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.13, 0.14, 0.095]} />
          <meshPhysicalMaterial {...matProps} />
        </mesh>

        {/* Primary bow loops */}
        <RibbonLoop side={-1} scale={1.04} tiltY={-0.18} tiltZ={0.08} matProps={matProps} />
        <RibbonLoop side={1} scale={1.04} tiltY={0.18} tiltZ={-0.08} matProps={matProps} />

        {/* Extra layered loops for Double Bow */}
        {style === "double-bow" && (
          <>
            <RibbonLoop side={-1} scale={0.78} tiltY={-0.32} tiltZ={-0.22} matProps={matProps} />
            <RibbonLoop side={1} scale={0.78} tiltY={0.32} tiltZ={0.22} matProps={matProps} />
          </>
        )}

        {/* Flowing ribbon tails */}
        <RibbonTail side={-1} length={tailLength} matProps={matProps} />
        <RibbonTail side={1} length={tailLength * 0.94} matProps={matProps} />
      </group>
    </group>
  );
}
