"use client";

import { useRef, useMemo, useState, useCallback } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { ShapeType } from "@/lib/hand/types";

interface ShapeProps {
  type: ShapeType;
  opacity: number;
  scale: number;
  spinSpeed: number;
}

function Shape({ type, opacity, scale, spinSpeed }: ShapeProps) {
  const meshRef = useRef<THREE.Mesh>(null);

  useFrame((_, delta) => {
    if (meshRef.current) {
      meshRef.current.rotation.y += delta * spinSpeed;
      meshRef.current.rotation.x += delta * spinSpeed * 0.3;
    }
  });

  const geometry = useMemo(() => {
    switch (type) {
      case "TETRAHEDRON":
        return new THREE.TetrahedronGeometry(0.8, 0);
      case "BOX":
        return new THREE.BoxGeometry(1, 1, 1);
      case "ICOSPHERE":
        return new THREE.IcosahedronGeometry(0.7, 1);
      case "TORUS":
        return new THREE.TorusGeometry(0.5, 0.2, 16, 32);
      case "CONE":
        return new THREE.ConeGeometry(0.6, 1.2, 5);
      default:
        return new THREE.BoxGeometry(1, 1, 1);
    }
  }, [type]);

  if (type === "NONE" || opacity <= 0) return null;

  return (
    <group scale={scale}>
      <mesh ref={meshRef} geometry={geometry}>
        <meshStandardMaterial
          color="#334155"
          transparent
          opacity={opacity}
          metalness={0.2}
          roughness={0.8}
        />
      </mesh>
      <lineSegments>
        <edgesGeometry args={[geometry]} />
        <lineBasicMaterial color="#38bdf8" transparent opacity={opacity * 0.5} />
      </lineSegments>
    </group>
  );
}

interface TransitionState {
  fromShape: ShapeType;
  toShape: ShapeType;
  progress: number;
}

interface AnimatedShapeProps {
  currentShape: ShapeType;
  onTransitionUpdate: (state: TransitionState) => void;
}

function AnimatedShapeController({ currentShape, onTransitionUpdate }: AnimatedShapeProps) {
  const transitionRef = useRef({
    fromShape: "NONE" as ShapeType,
    toShape: currentShape,
    progress: 1,
    startTime: 0,
  });

  const lastShapeRef = useRef(currentShape);

  useFrame(() => {
    let needsUpdate = false;

    if (currentShape !== lastShapeRef.current) {
      transitionRef.current = {
        fromShape: lastShapeRef.current,
        toShape: currentShape,
        progress: 0,
        startTime: performance.now(),
      };
      lastShapeRef.current = currentShape;
      needsUpdate = true;
    }

    if (transitionRef.current.progress < 1) {
      const elapsed = performance.now() - transitionRef.current.startTime;
      const duration = 250;
      transitionRef.current.progress = Math.min(elapsed / duration, 1);
      needsUpdate = true;
    }

    if (needsUpdate) {
      onTransitionUpdate({
        fromShape: transitionRef.current.fromShape,
        toShape: transitionRef.current.toShape,
        progress: transitionRef.current.progress,
      });
    }
  });

  return null;
}

interface ShapeSceneProps {
  currentShape: ShapeType;
  spinSpeed: number;
}

export function ShapeScene({ currentShape, spinSpeed }: ShapeSceneProps) {
  const [transition, setTransition] = useState<TransitionState>({
    fromShape: "NONE",
    toShape: currentShape,
    progress: 1,
  });

  const handleTransitionUpdate = useCallback((state: TransitionState) => {
    setTransition(state);
  }, []);

  const progress = transition.progress;
  const eased = 1 - Math.pow(1 - progress, 3);

  const fromOpacity = 1 - eased;
  const fromScale = 1 - eased * 0.2;
  const toOpacity = eased;
  const toScale = 0.8 + eased * 0.2;

  return (
    <div className="w-full h-full">
      <Canvas camera={{ position: [2.5, 2, 2.5], fov: 45 }} gl={{ antialias: true }}>
        <color attach="background" args={["#0f172a"]} />

        <ambientLight intensity={0.4} />
        <directionalLight position={[5, 5, 5]} intensity={0.6} />
        <directionalLight position={[-3, -3, -3]} intensity={0.2} />

        <AnimatedShapeController
          currentShape={currentShape}
          onTransitionUpdate={handleTransitionUpdate}
        />

        {progress < 1 && transition.fromShape !== "NONE" && (
          <Shape
            type={transition.fromShape}
            opacity={fromOpacity}
            scale={fromScale}
            spinSpeed={spinSpeed}
          />
        )}
        <Shape
          type={transition.toShape}
          opacity={toOpacity}
          scale={toScale}
          spinSpeed={spinSpeed}
        />

        <gridHelper
          args={[6, 12, "#1e293b", "#1e293b"]}
          position={[0, -1.2, 0]}
        />

        <OrbitControls
          enablePan={false}
          enableZoom={false}
          autoRotate={currentShape === "NONE"}
          autoRotateSpeed={0.5}
          minPolarAngle={Math.PI / 4}
          maxPolarAngle={Math.PI / 1.5}
        />
      </Canvas>
    </div>
  );
}
