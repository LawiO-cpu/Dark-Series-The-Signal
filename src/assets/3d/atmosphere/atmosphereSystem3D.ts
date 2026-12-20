import * as THREE from 'three';
import type { GraphicsPreset, YearKey } from '../../../types/game';
import {
  createSeededRng,
  getEraAtmospherePalette,
  type PainterlyBackdropSet,
} from '../../atmosphere/painterlyBackdrops';
import type { NoirMaterialLibrary } from '../materials/noirMaterials';
import {
  buildFrequencyMotif3D,
  ERA_VISUAL_CONDITIONS,
  type TemporalMorphState,
} from '../environments/temporalMorph3D';

export interface AtmosphereSystemConfig {
  seed: number;
  year: YearKey;
  graphicsPreset: GraphicsPreset;
  isExterior: boolean;
  hasRain: boolean;
  hasDust: boolean;
  hasDrips: boolean;
  hasSparks: boolean;
  hasMist: boolean;
  baseAnomalyLevel: number; // 0..1 persistent temporal seam (e.g. s2e5, s3e5)
  anomalyCenter: THREE.Vector3;
  sparkOrigin?: THREE.Vector3;
}

export interface AtmosphereSystem3DHandle {
  group: THREE.Group;
  update: (params: {
    timeSec: number;
    dt: number;
    anomalyIntensity: number;
    radioNear866: boolean;
    carrierResonanceActive: boolean;
    reducedMotion: boolean;
    flashSensitivity: boolean;
    thunderPulse: number;
    temporalMorph?: TemporalMorphState;
  }) => void;
  dispose: () => void;
}

const _dummy = new THREE.Object3D();

/**
 * Shared 3D weather, painterly horizon backdrop, volumetric mist, dust motes,
 * electrical spark bursts, groundwater drips, and geometric temporal corruption engine.
 */
export function buildAtmosphereSystem3D(
  config: AtmosphereSystemConfig,
  mats: NoirMaterialLibrary,
  backdrops: PainterlyBackdropSet
): AtmosphereSystem3DHandle {
  const {
    seed,
    year,
    graphicsPreset,
    isExterior,
    hasRain,
    hasDust,
    hasDrips,
    hasSparks,
    hasMist,
    baseAnomalyLevel,
    anomalyCenter,
    sparkOrigin,
  } = config;

  const rand = createSeededRng(seed);
  const pal = getEraAtmospherePalette(year);
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const texMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    texMats.push(m);
    return m;
  };

  // 1. Painterly Sky & Ridge Backdrops (always behind scene windows or exterior horizons)
  const skyMat = trackMat(new THREE.MeshBasicMaterial({ map: backdrops.skyTexture, depthWrite: false, fog: false }));
  const skyPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(72, 26)), skyMat);
  skyPlane.position.set(0, 7.2, isExterior ? -23.5 : -14.5);
  group.add(skyPlane);

  if (isExterior) {
    const farMat = trackMat(
      new THREE.MeshBasicMaterial({ map: backdrops.farRidgeTexture, transparent: true, depthWrite: false, fog: false })
    );
    const farPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(62, 14)), farMat);
    farPlane.position.set(0, 3.4, -18.0);
    group.add(farPlane);

    const midMat = trackMat(
      new THREE.MeshBasicMaterial({ map: backdrops.midRidgeTexture, transparent: true, depthWrite: false, fog: true })
    );
    const midPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(54, 11.5)), midMat);
    midPlane.position.set(0, 2.55, -13.0);
    group.add(midPlane);
  }

  // 2. Drifting Mist Planes (depth-layered atmospheric haze, softened for crisp silhouettes)
  const mistPlanes: { mesh: THREE.Mesh; speed: number; baseX: number; phase: number }[] = [];
  if (hasMist) {
    const baseOpacity = isExterior
      ? graphicsPreset === 'cinematic' ? 0.34 : graphicsPreset === 'balanced' ? 0.3 : 0.24
      : graphicsPreset === 'cinematic' ? 0.2 : 0.16;
    const count = graphicsPreset === 'performance' ? (isExterior ? 3 : 1) : (isExterior ? 4 : 2);
    for (let i = 0; i < count; i++) {
      const depthFade = 1 - i * 0.14;
      const mistMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: backdrops.mistTexture,
          transparent: true,
          opacity: Math.max(0.08, baseOpacity * depthFade),
          depthWrite: false,
          fog: true,
        })
      );
      const mMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(15 + i * 1.6, 2.35 + i * 0.25)), mistMat);
      const bx = -7.2 + i * 5.0;
      mMesh.position.set(bx, 0.78 + (i % 2) * 0.32, isExterior ? -3.4 - i * 1.5 : -1.9 - i * 0.7);
      group.add(mMesh);
      mistPlanes.push({ mesh: mMesh, speed: 0.12 + i * 0.035, baseX: bx, phase: i * 1.7 });
    }
  }

  // 3. Instanced Rain Streaks
  let rainMesh: THREE.InstancedMesh | null = null;
  let rainCount = 0;
  let rainSeeds = new Float32Array(0);
  if (hasRain) {
    rainCount = graphicsPreset === 'cinematic' ? 320 : graphicsPreset === 'balanced' ? 190 : 90;
    const rainGeo = trackGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.42, 3));
    const rainMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: year === 1920 ? 0xc4b296 : year === 2019 ? 0xa8c6e2 : 0x99b8c9,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      })
    );
    rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
    rainMesh.frustumCulled = false;
    rainSeeds = new Float32Array(rainCount * 4);
    for (let i = 0; i < rainCount; i++) {
      rainSeeds[i * 4 + 0] = (rand() - 0.5) * 30;
      rainSeeds[i * 4 + 1] = rand() * 8;
      rainSeeds[i * 4 + 2] = -4.5 + rand() * 7.5;
      rainSeeds[i * 4 + 3] = 7.2 + rand() * 4.2;
    }
    group.add(rainMesh);
  }

  // 3b. Instanced Ground Rain Ripple Rings (wet exterior surfaces only)
  let rippleMesh: THREE.InstancedMesh | null = null;
  let rippleCount = 0;
  let rippleSeeds = new Float32Array(0);
  if (hasRain && isExterior) {
    rippleCount = graphicsPreset === 'cinematic' ? 28 : graphicsPreset === 'balanced' ? 16 : 8;
    const rippleGeo = trackGeo(new THREE.RingGeometry(0.14, 0.21, 14));
    rippleGeo.rotateX(-Math.PI / 2);
    const rippleMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: year === 1920 ? 0xd9c39f : year === 2019 ? 0xaed0ea : 0x9ec8d8,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      })
    );
    rippleMesh = new THREE.InstancedMesh(rippleGeo, rippleMat, rippleCount);
    rippleMesh.frustumCulled = false;
    rippleSeeds = new Float32Array(rippleCount * 4);
    for (let i = 0; i < rippleCount; i++) {
      rippleSeeds[i * 4 + 0] = (rand() - 0.5) * 20;
      rippleSeeds[i * 4 + 1] = -1.6 + rand() * 3.4;
      rippleSeeds[i * 4 + 2] = rand(); // phase offset
      rippleSeeds[i * 4 + 3] = 0.65 + rand() * 0.55; // ripple speed
    }
    group.add(rippleMesh);
  }

  // 4. Floating Dust Motes (atmospheric light-shaft specks)
  let dustMesh: THREE.InstancedMesh | null = null;
  let dustCount = 0;
  let dustSeeds = new Float32Array(0);
  if (hasDust) {
    dustCount = graphicsPreset === 'cinematic' ? 140 : graphicsPreset === 'balanced' ? 85 : 42;
    const dustGeo = trackGeo(new THREE.OctahedronGeometry(0.022, 0));
    const dustMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: year === 1920 ? 0xf7d494 : year === 2019 ? 0xb8d4f0 : 0xdbe6ea,
        transparent: true,
        opacity: graphicsPreset === 'cinematic' ? 0.42 : 0.34,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, dustCount);
    dustMesh.frustumCulled = false;
    dustSeeds = new Float32Array(dustCount * 4);
    for (let i = 0; i < dustCount; i++) {
      dustSeeds[i * 4 + 0] = (rand() - 0.5) * 24;
      dustSeeds[i * 4 + 1] = 0.25 + rand() * 3.8;
      dustSeeds[i * 4 + 2] = -2.4 + rand() * 4.6;
      dustSeeds[i * 4 + 3] = rand() * Math.PI * 2;
    }
    group.add(dustMesh);
  }

  // 5. Groundwater Drips (underground vaults & tunnel)
  let dripMesh: THREE.InstancedMesh | null = null;
  let dripCount = 0;
  let dripSeeds = new Float32Array(0);
  if (hasDrips) {
    dripCount = graphicsPreset === 'performance' ? 6 : 14;
    const dripGeo = trackGeo(new THREE.CylinderGeometry(0.008, 0.014, 0.14, 4));
    const dripMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x8bc9c6,
        transparent: true,
        opacity: 0.55,
      })
    );
    dripMesh = new THREE.InstancedMesh(dripGeo, dripMat, dripCount);
    dripMesh.frustumCulled = false;
    dripSeeds = new Float32Array(dripCount * 4);
    for (let i = 0; i < dripCount; i++) {
      dripSeeds[i * 4 + 0] = (rand() - 0.5) * 22;
      dripSeeds[i * 4 + 1] = rand() * 4.2;
      dripSeeds[i * 4 + 2] = -2.0 + rand() * 3.8;
      dripSeeds[i * 4 + 3] = 3.2 + rand() * 2.4;
    }
    group.add(dripMesh);
  }

  // 6. Electrical Spark Particles (substations, copper coils, bunkers)
  let sparkMesh: THREE.InstancedMesh | null = null;
  let sparkLight: THREE.PointLight | null = null;
  let sparkCount = 0;
  let sparkSeeds = new Float32Array(0);
  const spCenter = sparkOrigin ?? new THREE.Vector3(0, 1.4, -0.8);
  if (hasSparks) {
    sparkCount = 12;
    const sparkGeo = trackGeo(new THREE.BoxGeometry(0.03, 0.03, 0.03));
    const sparkMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffdf9a }));
    sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount);
    sparkMesh.frustumCulled = false;
    sparkSeeds = new Float32Array(sparkCount * 3);
    for (let i = 0; i < sparkCount; i++) {
      sparkSeeds[i * 3 + 0] = (rand() - 0.5) * 1.4;
      sparkSeeds[i * 3 + 1] = (rand() - 0.2) * 1.2;
      sparkSeeds[i * 3 + 2] = rand() * Math.PI * 2;
    }
    group.add(sparkMesh);

    sparkLight = new THREE.PointLight(0xffe099, 0, 5.5, 2);
    sparkLight.position.copy(spCenter);
    group.add(sparkLight);
  }

  // 7. Signature 86.6 MHz Low-Poly Temporal Noir Frequency Motif
  const anomalyGroup = new THREE.Group();
  anomalyGroup.position.copy(anomalyCenter);
  anomalyGroup.visible = baseAnomalyLevel > 0.05;
  group.add(anomalyGroup);

  const frequencyMotif = buildFrequencyMotif3D(pal.anomalyHex, 0.95);
  anomalyGroup.add(frequencyMotif.group);

  const _srcColor = new THREE.Color();
  const _dstColor = new THREE.Color();

  return {
    group,
    update: (params) => {
      const {
        timeSec,
        dt,
        anomalyIntensity,
        radioNear866,
        carrierResonanceActive,
        reducedMotion,
        flashSensitivity,
        thunderPulse,
      } = params;
      // Restrained cohesive wind gust shared across mist, rain slant & dust drift
      const windGust = reducedMotion
        ? 0
        : Math.sin(timeSec * 0.42) * 0.28 + Math.sin(timeSec * 0.91) * 0.12;

      if (!reducedMotion) {
        for (let i = 0; i < mistPlanes.length; i++) {
          const m = mistPlanes[i];
          m.mesh.position.x = m.baseX + Math.sin(timeSec * m.speed + m.phase) * 1.9 + windGust * 0.65;
        }
      }

      if (rainMesh) {
        const rainTilt = -0.14 - windGust * 0.12;
        for (let i = 0; i < rainCount; i++) {
          const idx = i * 4;
          if (!reducedMotion) {
            rainSeeds[idx + 1] -= rainSeeds[idx + 3] * dt;
            if (rainSeeds[idx + 1] < 0) rainSeeds[idx + 1] = 8.0;
          }
          _dummy.position.set(rainSeeds[idx], rainSeeds[idx + 1], rainSeeds[idx + 2]);
          _dummy.rotation.set(0, 0, rainTilt);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          rainMesh.setMatrixAt(i, _dummy.matrix);
        }
        rainMesh.instanceMatrix.needsUpdate = true;
      }

      if (rippleMesh) {
        for (let i = 0; i < rippleCount; i++) {
          const idx = i * 4;
          const phase = reducedMotion ? rippleSeeds[idx + 2] : (timeSec * rippleSeeds[idx + 3] + rippleSeeds[idx + 2]) % 1;
          const s = 0.28 + phase * 1.45;
          _dummy.position.set(rippleSeeds[idx], 0.056, rippleSeeds[idx + 1]);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(s, 1, s * 0.72);
          _dummy.updateMatrix();
          rippleMesh.setMatrixAt(i, _dummy.matrix);
        }
        rippleMesh.instanceMatrix.needsUpdate = true;
      }

      if (dustMesh) {
        for (let i = 0; i < dustCount; i++) {
          const idx = i * 4;
          const ph = dustSeeds[idx + 3];
          const px = dustSeeds[idx] + (reducedMotion ? 0 : Math.sin(timeSec * 0.35 + ph) * 0.25 + windGust * 0.22);
          const py = dustSeeds[idx + 1] + (reducedMotion ? 0 : Math.cos(timeSec * 0.45 + ph) * 0.14);
          _dummy.position.set(px, py, dustSeeds[idx + 2]);
          _dummy.rotation.set(0, ph + (reducedMotion ? 0 : timeSec * 0.4), 0);
          _dummy.scale.setScalar(0.85 + Math.sin(timeSec + ph) * 0.2);
          _dummy.updateMatrix();
          dustMesh.setMatrixAt(i, _dummy.matrix);
        }
        dustMesh.instanceMatrix.needsUpdate = true;
      }

      if (dripMesh) {
        for (let i = 0; i < dripCount; i++) {
          const idx = i * 4;
          if (!reducedMotion) {
            dripSeeds[idx + 1] -= dripSeeds[idx + 3] * dt;
            if (dripSeeds[idx + 1] < 0) dripSeeds[idx + 1] = 4.1;
          }
          _dummy.position.set(dripSeeds[idx], dripSeeds[idx + 1], dripSeeds[idx + 2]);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          dripMesh.setMatrixAt(i, _dummy.matrix);
        }
        dripMesh.instanceMatrix.needsUpdate = true;
      }

      if (sparkMesh && sparkLight) {
        const burst = !reducedMotion && Math.sin(timeSec * 2.3) > 0.72;
        const intense = burst || carrierResonanceActive;
        sparkLight.intensity = intense && !flashSensitivity ? 3.4 + thunderPulse * 3 : intense ? 1.4 : 0.25;
        for (let i = 0; i < sparkCount; i++) {
          const idx = i * 3;
          const life = (timeSec * 2.4 + sparkSeeds[idx + 2]) % 1;
          const activeScale = intense && life < 0.42 ? 1 - life * 2 : 0.001;
          _dummy.position.set(
            spCenter.x + sparkSeeds[idx] * life,
            spCenter.y + sparkSeeds[idx + 1] * life - life * life * 0.6,
            spCenter.z
          );
          _dummy.rotation.set(life * 4, life * 3, 0);
          _dummy.scale.setScalar(activeScale);
          _dummy.updateMatrix();
          sparkMesh.setMatrixAt(i, _dummy.matrix);
        }
        sparkMesh.instanceMatrix.needsUpdate = true;
      }

      const effAnomaly = Math.max(baseAnomalyLevel, anomalyIntensity);
      const tm = params.temporalMorph;
      if (tm && tm.morphWeight > 0.01) {
        const dstCond = ERA_VISUAL_CONDITIONS[tm.targetEra];
        _srcColor.setHex(0xffffff);
        _dstColor.setHex(
          dstCond.era === 1920
            ? 0xf3d7b3
            : dstCond.era === 1953
            ? 0xbce3e1
            : dstCond.era === 2019
            ? 0xb9d7f5
            : dstCond.era === 2052
            ? 0xe2a8a0
            : 0xffffff
        );
        skyMat.color.copy(_srcColor).lerp(_dstColor, tm.morphWeight);
      } else {
        skyMat.color.setHex(0xffffff);
      }

      const motifStrength = Math.max(
        effAnomaly,
        radioNear866 ? 0.55 : 0,
        carrierResonanceActive ? 0.85 : 0,
        tm?.carrierWaveStrength ?? 0
      );
      const showAnomaly = motifStrength > 0.05;
      anomalyGroup.visible = showAnomaly;
      if (showAnomaly) {
        const targetAccent = tm ? ERA_VISUAL_CONDITIONS[tm.targetEra].lampHex : pal.anomalyHex;
        frequencyMotif.update({
          timeSec,
          dt,
          strength: motifStrength,
          displacementAmp: tm?.displacementAmplitude ?? (reducedMotion || flashSensitivity ? 0 : 0.06),
          echoVisibility: tm?.echoVisibility ?? motifStrength * 0.65,
          accentHex: targetAccent,
          reducedMotion,
          flashSensitivity,
          secondCycleActive: tm?.secondCycleActive,
        });
      }
    },
    dispose: () => {
      frequencyMotif.dispose();
      geos.forEach((g) => g.dispose());
      texMats.forEach((m) => m.dispose());
    },
  };
}
