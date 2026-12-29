import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { KTX2Loader } from 'three-stdlib';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { createPS1Material } from '../shaders/ps1/ps1Material';
import { useGameStore } from '../store/useGameStore';
import { AtariArcadeScreen } from './AtariArcadeScreen';
import { PhoneContactsScreen } from './PhoneContactsScreen';
import { PHONE_CONTACTS } from '../data/contacts';
import { createArcadeMaterial } from '../shaders/arcade/arcadeMaterial';
import { phoneAudio } from '../utils/phoneAudio';

function isArcadeMonitorMaterialMesh(child) {
  if (!child?.isMesh) return false;
  const matName = (child.material?.name || '').toLowerCase();
  return matName.includes('monitorarcade');
}

function isPhoneScreenMaterialMesh(child) {
  if (!child?.isMesh) return false;
  const matName = (child.material?.name || '').toLowerCase();
  return matName.includes('mobilescreen');
}

function remapPhoneScreenUV(geometry, rotateQuarterTurns = 1) {
  const uvAttr = geometry.getAttribute('uv');
  if (!uvAttr) return;

  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;

  for (let i = 0; i < uvAttr.count; i++) {
    const u = uvAttr.getX(i);
    const v = uvAttr.getY(i);
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }

  const spanU = maxU - minU || 1;
  const spanV = maxV - minV || 1;
  const turns = ((rotateQuarterTurns % 4) + 4) % 4;

  for (let i = 0; i < uvAttr.count; i++) {
    let u = (uvAttr.getX(i) - minU) / spanU;
    let v = (uvAttr.getY(i) - minV) / spanV;

    for (let t = 0; t < turns; t++) {
      const nextU = 1 - v;
      const nextV = 1 - u;
      u = nextU;
      v = nextV;
    }

    uvAttr.setXY(i, u, v);
  }

  uvAttr.needsUpdate = true;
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

  const isPhone = item.id === 'contacts';
  const isPhoneActive = isPlaying && activeInteractable === 'contacts';
  const phoneScreenRef = useRef(null);

  if (isArcade && !arcadeScreenRef.current) {
    arcadeScreenRef.current = new AtariArcadeScreen();
  }

  if (isPhone && !phoneScreenRef.current) {
    phoneScreenRef.current = new PhoneContactsScreen(PHONE_CONTACTS);
  }

  useEffect(() => {
    return () => {
      if (arcadeScreenRef.current) {
        arcadeScreenRef.current.dispose();
        arcadeScreenRef.current = null;
      }
      if (phoneScreenRef.current) {
        phoneScreenRef.current.dispose();
        phoneScreenRef.current = null;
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

  useFrame(({ camera }, delta) => {
    if (isArcade && arcadeScreenRef.current) {
      arcadeScreenRef.current.update(delta);
    }
    if (isPhone && phoneScreenRef.current) {
      phoneScreenRef.current.update();
      phoneAudio.syncListener(camera);
    }
  });

  const prevPhoneActiveRef = useRef(false);
  useEffect(() => {
    if (isPhone && isPhoneActive && !prevPhoneActiveRef.current) {
      phoneAudio.playWakeTone(item.position);
    }
    prevPhoneActiveRef.current = isPhone && isPhoneActive;
  }, [isPhone, isPhoneActive, item.position]);

  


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
      if (!child.isMesh) return;

      if (isArcade && isArcadeMonitorMaterialMesh(child) && arcadeScreenRef.current) {
        const geometry = child.geometry.clone();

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

      if (isPhone) {
        if (isPhoneScreenMaterialMesh(child) && phoneScreenRef.current) {
          const geometry = child.geometry.clone();
          remapPhoneScreenUV(geometry, 3); // эквивалент -1 четверти оборота в [0..3]
          child.geometry = geometry;
          child.material = createArcadeMaterial(phoneScreenRef.current.texture);
        }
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
    });

    return clone;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, graphicsQuality, isArcade, isPhone]);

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
  if (isPhone && isPhoneActive) {
    const screen = phoneScreenRef.current;
    screen?.next();
    console.log('PHONE IDX:', screen?.index, 'TEX UUID:', screen?.texture?.uuid);
    phoneAudio.playKeyClick(item.position, screen?.index ?? 0);
    return;
  }
  onSelect(item);
}}
    >
      <primitive object={clonedScene} />
    </group>
  );
}