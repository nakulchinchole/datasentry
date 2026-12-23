"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import {
  Float,
  PerspectiveCamera,
  RoundedBox,
  Sparkles,
} from "@react-three/drei";
import { useRef } from "react";
import * as THREE from "three";

function DataBars() {
  const group = useRef<THREE.Group>(null);

  const bars = [
    { x: -1.5, height: 1.2 },
    { x: -1, height: 1.8 },
    { x: -0.5, height: 1.45 },
    { x: 0, height: 2.3 },
    { x: 0.5, height: 1.9 },
    { x: 1, height: 2.7 },
    { x: 1.5, height: 2.25 },
  ];

  useFrame((state) => {
    if (group.current) {
      group.current.children.forEach((bar, index) => {
        const mesh = bar as THREE.Mesh;
        const base = bars[index].height;
        const wave = Math.sin(state.clock.elapsedTime * 1.4 + index * 0.7);
        mesh.scale.y = base * (0.88 + wave * 0.08);
      });
    }
  });

  return (
    <group ref={group} position={[0, -0.15, 0.2]}>
      {bars.map((bar, index) => (
        <RoundedBox
          key={index}
          args={[0.25, bar.height, 0.25]}
          radius={0.08}
          smoothness={4}
          position={[bar.x, bar.height / 2 - 0.65, 0]}
        >
          <meshPhysicalMaterial
            color={index === 5 ? "#C17B55" : "#397E73"}
            roughness={0.25}
            metalness={0.2}
            clearcoat={1}
          />
        </RoundedBox>
      ))}
    </group>
  );
}

function OrbitalRings() {
  const ringOne = useRef<THREE.Mesh>(null);
  const ringTwo = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (ringOne.current) {
      ringOne.current.rotation.z = state.clock.elapsedTime * 0.12;
      ringOne.current.rotation.x = Math.PI / 2.5;
    }

    if (ringTwo.current) {
      ringTwo.current.rotation.z = -state.clock.elapsedTime * 0.09;
      ringTwo.current.rotation.x = Math.PI / 2.1;
    }
  });

  return (
    <group position={[0, 0, -0.5]}>
      <mesh ref={ringOne}>
        <torusGeometry args={[2.7, 0.012, 12, 120]} />
        <meshBasicMaterial color="#C17B55" transparent opacity={0.65} />
      </mesh>

      <mesh ref={ringTwo}>
        <torusGeometry args={[3.15, 0.009, 12, 120]} />
        <meshBasicMaterial color="#397E73" transparent opacity={0.5} />
      </mesh>
    </group>
  );
}

function CentralCore() {
  const core = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (core.current) {
      core.current.rotation.y = state.clock.elapsedTime * 0.18;
      core.current.rotation.x =
        Math.sin(state.clock.elapsedTime * 0.25) * 0.08;
    }
  });

  return (
    <Float speed={1.2} rotationIntensity={0.15} floatIntensity={0.2}>
      <mesh ref={core} position={[0, 0.2, -0.45]}>
        <icosahedronGeometry args={[0.9, 1]} />
        <meshPhysicalMaterial
          color="#DDECE5"
          roughness={0.16}
          metalness={0.18}
          transmission={0.35}
          thickness={1.2}
          clearcoat={1}
          clearcoatRoughness={0.1}
        />
      </mesh>

      <mesh position={[0, 0.2, -0.45]}>
        <icosahedronGeometry args={[0.96, 1]} />
        <meshBasicMaterial
          color="#397E73"
          wireframe
          transparent
          opacity={0.3}
        />
      </mesh>
    </Float>
  );
}

function FloatingPanel({
  position,
  rotation,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
}) {
  return (
    <Float speed={1.5} rotationIntensity={0.08} floatIntensity={0.18}>
      <group position={position} rotation={rotation}>
        <RoundedBox
          args={[1.65, 1.05, 0.09]}
          radius={0.1}
          smoothness={4}
        >
          <meshPhysicalMaterial
            color="#F9FCF8"
            transparent
            opacity={0.85}
            roughness={0.22}
            metalness={0.05}
            clearcoat={1}
          />
        </RoundedBox>

        <mesh position={[-0.45, 0.3, 0.055]}>
          <boxGeometry args={[0.42, 0.045, 0.015]} />
          <meshBasicMaterial color="#C17B55" />
        </mesh>

        {[0, 1, 2, 3].map((item) => (
          <mesh
            key={item}
            position={[-0.43 + item * 0.27, -0.12, 0.06]}
          >
            <boxGeometry args={[0.13, 0.22 + item * 0.1, 0.025]} />
            <meshBasicMaterial
              color={item === 3 ? "#C17B55" : "#397E73"}
            />
          </mesh>
        ))}

        <mesh position={[0.35, 0.28, 0.06]}>
          <circleGeometry args={[0.11, 32]} />
          <meshBasicMaterial color="#397E73" />
        </mesh>
      </group>
    </Float>
  );
}

function Scene() {
  return (
    <>
      <PerspectiveCamera makeDefault position={[0, 0, 9]} fov={42} />

      <ambientLight intensity={1.5} />
      <directionalLight position={[4, 5, 5]} intensity={2.2} />
      <pointLight position={[-4, -2, 3]} color="#C17B55" intensity={3} />
      <pointLight position={[3, 2, -2]} color="#397E73" intensity={2} />

      <CentralCore />
      <OrbitalRings />
      <DataBars />

      <FloatingPanel
        position={[-2.45, 1.25, 0.5]}
        rotation={[0.05, 0.15, -0.12]}
      />

      <FloatingPanel
        position={[2.35, -0.85, 0.7]}
        rotation={[0.05, -0.15, 0.12]}
      />

      <Sparkles
        count={65}
        scale={7}
        size={2}
        speed={0.25}
        color="#B68C68"
        opacity={0.55}
      />
    </>
  );
}

export default function IntelligenceScene() {
  return (
    <div className="h-full w-full">
      <Canvas
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true }}
        camera={{ position: [0, 0, 9], fov: 42 }}
      >
        <Scene />
      </Canvas>
    </div>
  );
}