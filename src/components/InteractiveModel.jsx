
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { KTX2Loader } from 'three-stdlib';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { createPS1Material } from '../shaders/ps1/ps1Material';
import { useGameStore } from '../store/useGameStore';
import { AtariArcadeScreen } from './AtariArcadeScreen';
import { createArcadeMaterial } from '../shaders/arcade/arcadeMaterial';

function isArcadeMonitorMaterialMesh(child) {
  if (!child?.isMesh) return false;
  const matName = (child.material?.name || '').toLowerCase();
  return matName.includes('monitorarcade');
}

export function InteractiveModel({ item, onSelect }) {
  const gl = useThree((state) => state.gl);
  const graphicsQuality = useGameStore((state) => state.settings.graphicsQuality);
  const isPlaying = useGameStore((state) => state.isPlaying);
  const activeInteractable = useGameStore((state) => state.activeInteractable);
  const [hovered, setHovered] = useState(false);

  const isArcade = item.id === 'minigame';
  const isArcadeActive = isPlaying && activeInteractable === 'minigame';
  const arcadeScreenRef = useRef(null);

  if (isArcade && !arcadeScreenRef.current) {
    arcadeScreenRef.current = new AtariArcadeScreen();
  }

  useEffect(() => {
    return () => {
      if (arcadeScreenRef.current) {
        arcadeScreenRef.current.dispose();
        arcadeScreenRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!isArcade || !isArcadeActive) return;

    const onUp = () => arcadeScreenRef.current?.moveUp();
    const onDown = () => arcadeScreenRef.current?.moveDown();
    const onFire = () => arcadeScreenRef.current?.triggerAction();

    const onDirection = (e) => {
      const { direction, pressed } = e.detail || {};
      arcadeScreenRef.current?.setDirection(direction, pressed);
    };

    window.addEventListener('arcade:up', onUp);
    window.addEventListener('arcade:down', onDown);
    window.addEventListener('arcade:fire', onFire);
    window.addEventListener('arcade:direction', onDirection);

    return () => {
      window.removeEventListener('arcade:up', onUp);
      window.removeEventListener('arcade:down', onDown);
      window.removeEventListener('arcade:fire', onFire);
      window.removeEventListener('arcade:direction', onDirection);
      arcadeScreenRef.current?.releaseDirections();
    };
  }, [isArcade, isArcadeActive]);

  useFrame((_, delta) => {
    if (isArcade && arcadeScreenRef.current) {
      arcadeScreenRef.current.update(delta);
    }
  });

  const { scene } = useGLTF(item.modelPath, true, true, (loader) => {
    loader.setMeshoptDecoder(MeshoptDecoder);
    const ktx2Loader = new KTX2Loader();
    ktx2Loader.setTranscoderPath(`${import.meta.env.BASE_URL}basis/`);
    ktx2Loader.detectSupport(gl);
    loader.setKTX2Loader(ktx2Loader);
  });

  const clonedScene = useMemo(() => {
    const clone = scene.clone(true);
    const res =
      graphicsQuality === 'low'
        ? new THREE.Vector2(200.0, 200.0)
        : new THREE.Vector2(340.0, 340.0);

    clone.traverse((child) => {
      if (child.isMesh) {
        if (isArcade && isArcadeMonitorMaterialMesh(child) && arcadeScreenRef.current) {
          const geometry = child.geometry.clone();

          console.log('MONITOR POSITIONS:', Array.from(geometry.attributes.position.array));
          console.log('MONITOR INDEX:', geometry.index ? Array.from(geometry.index.array) : null);

          geometry.setAttribute(
            'uv',
            new THREE.Float32BufferAttribute([
              1, 1,
              1, 1,
              0, 1,
              0, 0,
              0, 0,
              1, 0,
            ], 2)
          );

          child.geometry = geometry;
          child.material = createArcadeMaterial(arcadeScreenRef.current.texture);
          return;
        }

        const mat = child.material;

        if (mat?.map) {
          mat.map.generateMipmaps = false;
          mat.map.minFilter = THREE.NearestFilter;
          mat.map.magFilter = THREE.NearestFilter;
          mat.map.needsUpdate = true;
        }

        const hasTex = mat?.map ? 1.0 : 0.0;
        const baseColor = mat?.color
          ? new THREE.Color(mat.color.r, mat.color.g, mat.color.b)
          : new THREE.Color(0.8, 0.8, 0.8);

        if (hovered) {
          baseColor.offsetHSL(0, 0.15, 0.12);
        }

        child.material = createPS1Material({
          uTexture: mat?.map || new THREE.Texture(),
          uHasTexture: hasTex,
          uColor: baseColor,
          uResolution: res,
        });
      }
    });

    return clone;
  }, [scene, graphicsQuality, hovered, isArcade]);

  return (
    <group
      name={`interactable_${item.id}`}
      position={item.position}
      rotation={item.rotation}
      scale={item.scale}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(item);
      }}
    >
      <primitive object={clonedScene} />
    </group>
  );
}
