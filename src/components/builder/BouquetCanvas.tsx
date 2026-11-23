"use client";

import { forwardRef, useImperativeHandle, useRef } from "react";
import * as THREE from "three";
import { Canvas } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import type { BouquetConfig } from "@/lib/bouquet";
import { BouquetScene } from "./BouquetScene";

export type BouquetCanvasHandle = {
  resetView: () => void;
  capturePng: () => string | null;
};

type BouquetCanvasProps = {
  config: BouquetConfig;
  autoRotate: boolean;
};

const DEFAULT_CAMERA_POS: [number, number, number] = [0, 2.45, 4.75];
const DEFAULT_TARGET: [number, number, number] = [0, 0.72, 0];

export const BouquetCanvas = forwardRef<BouquetCanvasHandle, BouquetCanvasProps>(
  function BouquetCanvas({ config, autoRotate }, ref) {
    const controlsRef = useRef<OrbitControlsImpl | null>(null);
    const glCanvasRef = useRef<HTMLCanvasElement | null>(null);

    useImperativeHandle(ref, () => ({
      resetView() {
        const ctrl = controlsRef.current;
        if (!ctrl) return;
        ctrl.object.position.set(...DEFAULT_CAMERA_POS);
        ctrl.target.set(...DEFAULT_TARGET);
        ctrl.update();
      },
      capturePng() {
        const el = glCanvasRef.current;
        if (!el) return null;
        try {
          return el.toDataURL("image/png");
        } catch {
          return null;
        }
      },
    }));

    return (
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: DEFAULT_CAMERA_POS, fov: 36, near: 0.1, far: 40 }}
        gl={{
          preserveDrawingBuffer: true,
          antialias: true,
          alpha: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.06,
        }}
        onCreated={({ gl }) => {
          glCanvasRef.current = gl.domElement;
        }}
        className="size-full touch-none"
      >
        {/* Warm boutique studio lighting (zero external HDRI fetches) */}
        <ambientLight intensity={0.45} color="#fff9f2" />
        <directionalLight
          position={[4.2, 6.5, 4.8]}
          intensity={1.35}
          color="#fff7eb"
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-bias={-0.0005}
        />
        <directionalLight position={[-4.5, 3.2, -2.5]} intensity={0.55} color="#f6e7ef" />
        <pointLight position={[0, 1.2, 3.2]} intensity={0.42} color="#ffffff" />

        <Environment resolution={256}>
          {/* Overhead softbox */}
          <Lightformer
            form="rect"
            intensity={2.2}
            color="#fffaf4"
            scale={[6, 6, 1]}
            position={[0, 6, 2]}
            rotation={[Math.PI / 2, 0, 0]}
          />
          {/* Left warm fill */}
          <Lightformer
            form="circle"
            intensity={1.5}
            color="#fce8f1"
            scale={4}
            position={[-5, 2, 3]}
            rotation={[0, Math.PI / 3, 0]}
          />
          {/* Right crisp specular rim for ABS plastic & satin ribbon */}
          <Lightformer
            form="rect"
            intensity={1.9}
            color="#ffffff"
            scale={[3, 7, 1]}
            position={[5, 2.5, 2]}
            rotation={[0, -Math.PI / 2.6, 0]}
          />
        </Environment>

        <BouquetScene config={config} gentleFloat={autoRotate} />

        <ContactShadows
          position={[0, -1.35, 0]}
          opacity={0.3}
          scale={6.5}
          blur={2.4}
          far={4}
          color="#4a3840"
        />

        <OrbitControls
          ref={controlsRef}
          makeDefault
          target={DEFAULT_TARGET}
          enablePan={false}
          enableDamping
          dampingFactor={0.07}
          minDistance={2.8}
          maxDistance={7.6}
          minPolarAngle={0.25}
          maxPolarAngle={Math.PI / 1.78}
          autoRotate={autoRotate}
          autoRotateSpeed={1.15}
        />
      </Canvas>
    );
  },
);
