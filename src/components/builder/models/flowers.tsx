"use client";

import { useMemo } from "react";
import * as THREE from "three";
import type { FlowerId } from "@/lib/bouquet";

const STEM_GREEN = "#2d5e3f";
const CALYX_GREEN = "#3a734f";

const ABS_MATERIAL = {
  roughness: 0.24,
  metalness: 0.02,
  clearcoat: 0.42,
  clearcoatRoughness: 0.22,
} as const;

type FlowerModelProps = {
  flowerId: FlowerId;
  colorHex: string;
  accentHex: string;
};

/** Shared sculpted Technic-style brick stem extending downward into the bouquet handle. */
function BrickStem({ length = 1.05, radius = 0.025 }: { length?: number; radius?: number }) {
  return (
    <group>
      <mesh position={[0, -length / 2, 0]} castShadow>
        <cylinderGeometry args={[radius, radius * 0.85, length, 8]} />
        <meshPhysicalMaterial color={STEM_GREEN} {...ABS_MATERIAL} />
      </mesh>
      {/* Brick axle connector collar */}
      <mesh position={[0, -0.08, 0]} castShadow>
        <cylinderGeometry args={[radius * 1.75, radius * 1.45, 0.08, 10]} />
        <meshPhysicalMaterial color={CALYX_GREEN} {...ABS_MATERIAL} />
      </mesh>
    </group>
  );
}

/** Brick Rose: 3 concentric curled layers of beveled brick petals + green calyx. */
function BrickRose({ colorHex, accentHex }: { colorHex: string; accentHex: string }) {
  const innerPetals = useMemo(() => [0, 1, 2, 3].map((i) => (i / 4) * Math.PI * 2), []);
  const midPetals = useMemo(() => [0, 1, 2, 3, 4, 5].map((i) => (i / 6) * Math.PI * 2 + 0.35), []);
  const outerPetals = useMemo(() => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (i / 8) * Math.PI * 2 + 0.15), []);

  return (
    <group>
      <BrickStem />
      {/* Calyx cup */}
      <mesh position={[0, 0.02, 0]} castShadow>
        <cylinderGeometry args={[0.11, 0.055, 0.09, 8]} />
        <meshPhysicalMaterial color={CALYX_GREEN} {...ABS_MATERIAL} />
      </mesh>

      {/* Center bud stud */}
      <mesh position={[0, 0.14, 0]} castShadow>
        <cylinderGeometry args={[0.055, 0.06, 0.11, 12]} />
        <meshPhysicalMaterial color={accentHex} {...ABS_MATERIAL} />
      </mesh>

      {/* Inner tight petals */}
      {innerPetals.map((angle, i) => (
        <group key={`in-${i}`} rotation={[0, angle, 0]}>
          <mesh position={[0, 0.14, 0.068]} rotation={[-0.18, 0, 0]} castShadow>
            <boxGeometry args={[0.11, 0.13, 0.032]} />
            <meshPhysicalMaterial color={accentHex} {...ABS_MATERIAL} />
          </mesh>
        </group>
      ))}

      {/* Mid cupped petals */}
      {midPetals.map((angle, i) => (
        <group key={`mid-${i}`} rotation={[0, angle, 0]}>
          <mesh position={[0, 0.13, 0.125]} rotation={[-0.42, 0, 0]} castShadow>
            <boxGeometry args={[0.15, 0.145, 0.034]} />
            <meshPhysicalMaterial color={colorHex} {...ABS_MATERIAL} />
          </mesh>
        </group>
      ))}

      {/* Outer splayed petals */}
      {outerPetals.map((angle, i) => (
        <group key={`out-${i}`} rotation={[0, angle, 0]}>
          <mesh position={[0, 0.1, 0.185]} rotation={[-0.78, 0, 0]} castShadow>
            <boxGeometry args={[0.17, 0.15, 0.03]} />
            <meshPhysicalMaterial color={colorHex} {...ABS_MATERIAL} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Brick Orchid: 3 pointed sepals + 2 broad lateral wings + sculpted labellum lip. */
function BrickOrchid({ colorHex, accentHex }: { colorHex: string; accentHex: string }) {
  const petalShape = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.quadraticCurveTo(0.14, 0.08, 0.12, 0.24);
    s.quadraticCurveTo(0, 0.34, -0.12, 0.24);
    s.quadraticCurveTo(-0.14, 0.08, 0, 0);
    return s;
  }, []);

  const extrudeSettings = useMemo(
    () => ({ depth: 0.022, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }),
    [],
  );

  return (
    <group>
      <BrickStem />
      <group position={[0, 0.12, 0]} rotation={[-0.22, 0, 0]}>
        {/* 3 back sepals */}
        {[0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].map((ang, i) => (
          <group key={`sep-${i}`} rotation={[0, 0, ang]}>
            <mesh position={[0, 0.02, -0.02]} rotation={[0.18, 0, 0]} castShadow>
              <extrudeGeometry args={[petalShape, extrudeSettings]} />
              <meshPhysicalMaterial color={colorHex} {...ABS_MATERIAL} />
            </mesh>
          </group>
        ))}

        {/* 2 broad lateral wings */}
        {[-1.15, 1.15].map((ang, i) => (
          <group key={`wing-${i}`} rotation={[0, 0, ang]} scale={[1.15, 1.05, 1]}>
            <mesh position={[0, 0.02, 0.015]} rotation={[0.12, 0, 0]} castShadow>
              <extrudeGeometry args={[petalShape, extrudeSettings]} />
              <meshPhysicalMaterial color={colorHex} {...ABS_MATERIAL} />
            </mesh>
          </group>
        ))}

        {/* Contrasting brick labellum (lip) + center stud */}
        <mesh position={[0, -0.04, 0.065]} rotation={[0.35, 0, 0]} castShadow>
          <boxGeometry args={[0.13, 0.14, 0.07]} />
          <meshPhysicalMaterial color={accentHex} {...ABS_MATERIAL} />
        </mesh>
        <mesh position={[0, 0.01, 0.105]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.042, 0.042, 0.045, 12]} />
          <meshPhysicalMaterial color="#f2c12e" {...ABS_MATERIAL} />
        </mesh>
      </group>
    </group>
  );
}

/** Brick Sunflower: Dark studded center disc + 2 staggered rings of tapered brick petals. */
function BrickSunflower({ colorHex, accentHex }: { colorHex: string; accentHex: string }) {
  const outerAngles = useMemo(() => Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2), []);
  const innerAngles = useMemo(() => Array.from({ length: 10 }, (_, i) => ((i + 0.5) / 10) * Math.PI * 2), []);
  const studs = useMemo(() => Array.from({ length: 7 }, (_, i) => (i / 7) * Math.PI * 2), []);

  return (
    <group>
      <BrickStem />
      {/* Center dark brick plate */}
      <mesh position={[0, 0.09, 0]} castShadow>
        <cylinderGeometry args={[0.145, 0.13, 0.065, 16]} />
        <meshPhysicalMaterial color={accentHex} {...ABS_MATERIAL} />
      </mesh>
      {/* Raised LEGO studs on center disc */}
      <mesh position={[0, 0.135, 0]} castShadow>
        <cylinderGeometry args={[0.032, 0.032, 0.03, 10]} />
        <meshPhysicalMaterial color={accentHex} {...ABS_MATERIAL} />
      </mesh>
      {studs.map((a, i) => (
        <mesh key={`st-${i}`} position={[Math.cos(a) * 0.082, 0.132, Math.sin(a) * 0.082]} castShadow>
          <cylinderGeometry args={[0.025, 0.025, 0.026, 10]} />
          <meshPhysicalMaterial color={accentHex} {...ABS_MATERIAL} />
        </mesh>
      ))}

      {/* Inner petal ring */}
      {innerAngles.map((a, i) => (
        <group key={`ip-${i}`} rotation={[0, a, 0]}>
          <mesh position={[0, 0.105, 0.195]} rotation={[-1.22, 0, 0]} castShadow>
            <boxGeometry args={[0.072, 0.15, 0.026]} />
            <meshPhysicalMaterial color={colorHex} {...ABS_MATERIAL} />
          </mesh>
        </group>
      ))}

      {/* Outer petal ring */}
      {outerAngles.map((a, i) => (
        <group key={`op-${i}`} rotation={[0, a, 0]}>
          <mesh position={[0, 0.085, 0.23]} rotation={[-1.42, 0, 0]} castShadow>
            <boxGeometry args={[0.078, 0.18, 0.026]} />
            <meshPhysicalMaterial color={colorHex} {...ABS_MATERIAL} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Brick Lotus / Succulent: 3 radial tiers of pointed brick wedge petals (matching reference). */
function BrickLotus({ colorHex, accentHex }: { colorHex: string; accentHex: string }) {
  const inner = useMemo(() => Array.from({ length: 6 }, (_, i) => (i / 6) * Math.PI * 2), []);
  const mid = useMemo(() => Array.from({ length: 9 }, (_, i) => (i / 9) * Math.PI * 2 + 0.22), []);
  const outer = useMemo(() => Array.from({ length: 11 }, (_, i) => (i / 11) * Math.PI * 2 + 0.1), []);

  return (
    <group>
      <BrickStem />
      <mesh position={[0, 0.1, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.08, 0.08, 10]} />
        <meshPhysicalMaterial color={accentHex} {...ABS_MATERIAL} />
      </mesh>
      {inner.map((a, i) => (
        <group key={`li-${i}`} rotation={[0, a, 0]}>
          <mesh position={[0, 0.14, 0.085]} rotation={[0.45, 0, 0]} castShadow>
            <coneGeometry args={[0.055, 0.15, 4]} />
            <meshPhysicalMaterial color={accentHex} {...ABS_MATERIAL} />
          </mesh>
        </group>
      ))}
      {mid.map((a, i) => (
        <group key={`lm-${i}`} rotation={[0, a, 0]}>
          <mesh position={[0, 0.11, 0.155]} rotation={[0.92, 0, 0]} castShadow>
            <coneGeometry args={[0.065, 0.19, 4]} />
            <meshPhysicalMaterial color={colorHex} {...ABS_MATERIAL} />
          </mesh>
        </group>
      ))}
      {outer.map((a, i) => (
        <group key={`lo-${i}`} rotation={[0, a, 0]}>
          <mesh position={[0, 0.075, 0.22]} rotation={[1.32, 0, 0]} castShadow>
            <coneGeometry args={[0.07, 0.21, 4]} />
            <meshPhysicalMaterial color={colorHex} {...ABS_MATERIAL} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Brick Carnation / Peony: Dense multi-tiered ruffled brick tile rosette. */
function BrickCarnation({ colorHex, accentHex }: { colorHex: string; accentHex: string }) {
  const tiers = useMemo(
    () => [
      { count: 5, radius: 0.055, y: 0.19, tilt: -0.25, size: 0.075, useAccent: true },
      { count: 8, radius: 0.11, y: 0.16, tilt: -0.55, size: 0.088, useAccent: false },
      { count: 11, radius: 0.165, y: 0.115, tilt: -0.9, size: 0.096, useAccent: true },
      { count: 12, radius: 0.205, y: 0.07, tilt: -1.2, size: 0.1, useAccent: false },
    ],
    [],
  );

  return (
    <group>
      <BrickStem />
      <mesh position={[0, 0.04, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.06, 0.08, 10]} />
        <meshPhysicalMaterial color={CALYX_GREEN} {...ABS_MATERIAL} />
      </mesh>
      {tiers.map((tier, tIdx) =>
        Array.from({ length: tier.count }, (_, i) => {
          const ang = (i / tier.count) * Math.PI * 2 + tIdx * 0.4;
          return (
            <group key={`c-${tIdx}-${i}`} rotation={[0, ang, 0]}>
              <mesh
                position={[0, tier.y, tier.radius]}
                rotation={[tier.tilt, 0, (i % 2 === 0 ? 1 : -1) * 0.18]}
                castShadow
              >
                <boxGeometry args={[tier.size, tier.size * 1.15, 0.024]} />
                <meshPhysicalMaterial color={tier.useAccent ? accentHex : colorHex} {...ABS_MATERIAL} />
              </mesh>
            </group>
          );
        }),
      )}
    </group>
  );
}

/** Brick Daisy: Yellow stud center + 12 crisp radial brick petals. */
function BrickDaisy({ colorHex, accentHex }: { colorHex: string; accentHex: string }) {
  const petals = useMemo(() => Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2), []);

  return (
    <group>
      <BrickStem />
      <mesh position={[0, 0.085, 0]} castShadow>
        <cylinderGeometry args={[0.095, 0.09, 0.055, 14]} />
        <meshPhysicalMaterial color={accentHex} {...ABS_MATERIAL} />
      </mesh>
      <mesh position={[0, 0.12, 0]} castShadow>
        <cylinderGeometry args={[0.048, 0.048, 0.03, 12]} />
        <meshPhysicalMaterial color={accentHex} {...ABS_MATERIAL} />
      </mesh>
      {petals.map((a, i) => (
        <group key={`d-${i}`} rotation={[0, a, 0]}>
          <mesh position={[0, 0.085, 0.175]} rotation={[-1.45, 0, 0]} castShadow>
            <boxGeometry args={[0.058, 0.17, 0.022]} />
            <meshPhysicalMaterial color={colorHex} {...ABS_MATERIAL} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Brick Tulip: 6 cupped upright brick petals forming an elegant goblet. */
function BrickTulip({ colorHex, accentHex }: { colorHex: string; accentHex: string }) {
  const outer = useMemo(() => [0, 1, 2].map((i) => (i / 3) * Math.PI * 2), []);
  const inner = useMemo(() => [0, 1, 2].map((i) => (i / 3) * Math.PI * 2 + Math.PI / 3), []);

  return (
    <group>
      <BrickStem />
      <mesh position={[0, 0.11, 0]} castShadow>
        <cylinderGeometry args={[0.05, 0.04, 0.12, 8]} />
        <meshPhysicalMaterial color={accentHex} {...ABS_MATERIAL} />
      </mesh>
      {inner.map((a, i) => (
        <group key={`ti-${i}`} rotation={[0, a, 0]}>
          <mesh position={[0, 0.15, 0.082]} rotation={[-0.14, 0, 0]} castShadow>
            <boxGeometry args={[0.135, 0.24, 0.032]} />
            <meshPhysicalMaterial color={accentHex} {...ABS_MATERIAL} />
          </mesh>
        </group>
      ))}
      {outer.map((a, i) => (
        <group key={`to-${i}`} rotation={[0, a, 0]}>
          <mesh position={[0, 0.14, 0.105]} rotation={[-0.24, 0, 0]} castShadow>
            <boxGeometry args={[0.15, 0.25, 0.032]} />
            <meshPhysicalMaterial color={colorHex} {...ABS_MATERIAL} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Brick Lavender: Tall vertical spire of stacked angled lavender brick buds. */
function BrickLavender({ colorHex, accentHex }: { colorHex: string; accentHex: string }) {
  const levels = useMemo(() => [0.06, 0.16, 0.26, 0.36, 0.45], []);

  return (
    <group>
      <BrickStem length={1.15} radius={0.022} />
      <mesh position={[0, 0.24, 0]} castShadow>
        <cylinderGeometry args={[0.018, 0.022, 0.5, 8]} />
        <meshPhysicalMaterial color={STEM_GREEN} {...ABS_MATERIAL} />
      </mesh>
      {levels.map((y, idx) => {
        const s = 1 - idx * 0.11;
        return [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((a, j) => (
          <group key={`lav-${idx}-${j}`} position={[0, y, 0]} rotation={[0, a + idx * 0.45, 0]}>
            <mesh position={[0, 0, 0.048 * s]} rotation={[0.55, 0, 0]} castShadow>
              <cylinderGeometry args={[0.024 * s, 0.028 * s, 0.072 * s, 8]} />
              <meshPhysicalMaterial color={idx % 2 === 0 ? colorHex : accentHex} {...ABS_MATERIAL} />
            </mesh>
          </group>
        ));
      })}
      <mesh position={[0, 0.52, 0]} castShadow>
        <coneGeometry args={[0.034, 0.09, 6]} />
        <meshPhysicalMaterial color={accentHex} {...ABS_MATERIAL} />
      </mesh>
    </group>
  );
}

/** Brick Eucalyptus: Slender stem with alternating flat disc brick leaves + tiny studs. */
function BrickEucalyptus({ colorHex, accentHex }: { colorHex: string; accentHex: string }) {
  const pairs = useMemo(() => [0.04, 0.15, 0.26, 0.37, 0.48], []);

  return (
    <group>
      <BrickStem length={1.15} radius={0.02} />
      <mesh position={[0, 0.26, 0]} castShadow>
        <cylinderGeometry args={[0.016, 0.02, 0.56, 8]} />
        <meshPhysicalMaterial color={colorHex} {...ABS_MATERIAL} />
      </mesh>
      {pairs.map((y, idx) => {
        const scale = 1.05 - idx * 0.12;
        return [-1, 1].map((side) => (
          <group
            key={`euc-${idx}-${side}`}
            position={[side * 0.08 * scale, y, 0]}
            rotation={[0.25, idx * 0.5, side * -0.55]}
          >
            <mesh castShadow>
              <cylinderGeometry args={[0.072 * scale, 0.072 * scale, 0.018, 12]} />
              <meshPhysicalMaterial color={idx % 2 === 0 ? colorHex : accentHex} {...ABS_MATERIAL} />
            </mesh>
            <mesh position={[0, 0.014, 0]}>
              <cylinderGeometry args={[0.022 * scale, 0.022 * scale, 0.014, 8]} />
              <meshPhysicalMaterial color={accentHex} {...ABS_MATERIAL} />
            </mesh>
          </group>
        ));
      })}
    </group>
  );
}

/** Brick Botanical Leaves: Sculpted green fan fronds for rich backdrop structure. */
function BrickLeaves({ colorHex, accentHex }: { colorHex: string; accentHex: string }) {
  const blades = useMemo(
    () => [
      { pos: [0, 0.26, 0] as [number, number, number], rot: [0.08, 0, 0] as [number, number, number], h: 0.42 },
      { pos: [-0.11, 0.19, 0.02] as [number, number, number], rot: [0.14, 0, 0.45] as [number, number, number], h: 0.34 },
      { pos: [0.11, 0.19, 0.02] as [number, number, number], rot: [0.14, 0, -0.45] as [number, number, number], h: 0.34 },
    ],
    [],
  );

  return (
    <group>
      <BrickStem length={1.1} radius={0.024} />
      {blades.map((b, i) => (
        <mesh key={`lf-${i}`} position={b.pos} rotation={b.rot} castShadow>
          <coneGeometry args={[0.078, b.h, 4]} />
          <meshPhysicalMaterial color={i === 0 ? colorHex : accentHex} {...ABS_MATERIAL} />
        </mesh>
      ))}
    </group>
  );
}

export function BrickFlowerModel({ flowerId, colorHex, accentHex }: FlowerModelProps) {
  switch (flowerId) {
    case "rose":
      return <BrickRose colorHex={colorHex} accentHex={accentHex} />;
    case "orchid":
      return <BrickOrchid colorHex={colorHex} accentHex={accentHex} />;
    case "sunflower":
      return <BrickSunflower colorHex={colorHex} accentHex={accentHex} />;
    case "lotus":
      return <BrickLotus colorHex={colorHex} accentHex={accentHex} />;
    case "carnation":
      return <BrickCarnation colorHex={colorHex} accentHex={accentHex} />;
    case "daisy":
      return <BrickDaisy colorHex={colorHex} accentHex={accentHex} />;
    case "tulip":
      return <BrickTulip colorHex={colorHex} accentHex={accentHex} />;
    case "lavender":
      return <BrickLavender colorHex={colorHex} accentHex={accentHex} />;
    case "eucalyptus":
      return <BrickEucalyptus colorHex={colorHex} accentHex={accentHex} />;
    case "leaves":
      return <BrickLeaves colorHex={colorHex} accentHex={accentHex} />;
  }
}
