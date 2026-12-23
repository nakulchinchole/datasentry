"use client";

import { Canvas } from "@react-three/fiber";
import {
  Float,
  OrbitControls,
  RoundedBox,
  Environment,
} from "@react-three/drei";

function DataBlock({
  position,
  color,
  size,
}: {
  position: [number, number, number];
  color: string;
  size: [number, number, number];
}) {
  return (
    <RoundedBox
      position={position}
      args={size}
      radius={0.08}
      smoothness={4}
    >
      <meshStandardMaterial
        color={color}
        roughness={0.3}
        metalness={0.35}
      />
    </RoundedBox>
  );
}

function DataCoreModel() {
  return (
    <group rotation={[0.2, 0.3, 0]}>
      <Float speed={1.2} rotationIntensity={0.15} floatIntensity={0.35}>
        <DataBlock
          position={[0, 0, 0]}
          color="#24635B"
          size={[1.4, 1.4, 1.4]}
        />

        <DataBlock
          position={[0, 0.95, 0]}
          color="#C17B55"
          size={[0.75, 0.35, 0.75]}
        />

        <DataBlock
          position={[0.95, 0, 0]}
          color="#D9E4DC"
          size={[0.35, 0.75, 0.75]}
        />

        <DataBlock
          position={[-0.95, 0, 0]}
          color="#B9CFC2"
          size={[0.35, 0.75, 0.75]}
        />

        <DataBlock
          position={[0, -0.95, 0]}
          color="#D6A27F"
          size={[0.75, 0.35, 0.75]}
        />
      </Float>
    </group>
  );
}

export default function DataCore() {
  return (
    <div className="h-[420px] w-full">
      <Canvas
        camera={{ position: [4, 3, 5], fov: 40 }}
        dpr={[1, 1.5]}
      >
        <ambientLight intensity={1.4} />
        <directionalLight position={[5, 5, 5]} intensity={2} />
        <pointLight position={[-4, -2, 3]} color="#C17B55" intensity={2} />

        <DataCoreModel />

        <Environment preset="studio" />

        <OrbitControls
          enableZoom={false}
          enablePan={false}
          autoRotate
          autoRotateSpeed={0.6}
        />
      </Canvas>
    </div>
  );
}