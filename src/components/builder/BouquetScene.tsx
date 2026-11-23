"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type * as THREE from "three";
import {
  arrangeFlowers,
  getRibbonColor,
  getWrapperColor,
  type BouquetConfig,
} from "@/lib/bouquet";
import { BrickFlowerModel } from "./models/flowers";
import { BouquetWrapper } from "./models/wrappers";
import { BouquetRibbon } from "./models/ribbons";

export function BouquetScene({
  config,
  gentleFloat = true,
}: {
  config: BouquetConfig;
  gentleFloat?: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const stems = useMemo(() => arrangeFlowers(config), [config]);
  const outerColor = getWrapperColor(config.wrapperOuterColor).hex;
  const innerColor = getWrapperColor(config.wrapperInnerColor).hex;
  const ribbonColor = getRibbonColor(config.ribbonColor).hex;

  useFrame(({ clock }) => {
    if (!groupRef.current || !gentleFloat) return;
    groupRef.current.position.y = Math.sin(clock.getElapsedTime() * 0.9) * 0.03;
  });

  return (
    <group ref={groupRef} position={[0, -0.05, 0]} rotation={[0.14, 0, 0]}>
      {/* Paper wrapper & inner tissue */}
      <BouquetWrapper
        styleId={config.styleId}
        outerColorHex={outerColor}
        innerColorHex={innerColor}
        pattern={config.wrapperPattern}
      />

      {/* Auto-arranged 3D brick flower stems */}
      <group position={[0, 0.14, 0]}>
        {stems.map((stem) => (
          <group
            key={stem.key}
            position={stem.pose.position}
            rotation={stem.pose.rotation}
            scale={stem.pose.scale}
          >
            <BrickFlowerModel
              flowerId={stem.flowerId}
              colorHex={stem.colorHex}
              accentHex={stem.accentHex}
            />
          </group>
        ))}
      </group>

      {/* Tied ribbon & bow */}
      <BouquetRibbon
        colorHex={ribbonColor}
        material={config.ribbonMaterial}
        style={config.ribbonStyle}
        bouquetStyleId={config.styleId}
      />
    </group>
  );
}
