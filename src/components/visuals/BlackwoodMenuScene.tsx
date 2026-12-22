import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { GraphicsPreset, YearKey } from '../../types/game';
import { isSoftwareWebGL } from '../../utils/webglLifecycle';
import {
  createNoirEnvironmentMap,
  resolveLightingProfile,
} from '../../assets/3d/lighting/lightingDirector3D';
import { createNoirMaterialLibrary } from '../../assets/3d/materials/noirMaterials';
import { buildCharacterRig3D } from '../../assets/3d/characters/characterRig';
import {
  buildFacetedPineTree,
  buildGrassTuft,
  buildRoadsideRock,
  type SwayingPineHandle,
} from '../../assets/3d/vegetation/facetedForest';
import { buildDanielBicycle3D } from '../../assets/3d/equipment/investigationEquipment3D';
import {
  createGroundLightPoolMaterial,
  createIrregularPuddleGeometry,
  createVolumetricShaftMaterial,
} from '../../assets/3d/geometry/chamferedGeometry';
import { buildPuddleRipple3D } from '../../assets/3d/environments/livingWorld3D';
import { SceneBuilderTracker } from '../../assets/3d/environments/roomProps3D';
import keyArtLandscape from '../../assets/images/key_art_landscape_1797657941973.jpg';
import keyArtPortrait from '../../assets/images/key_art_portrait_1797657943182.jpg';

export type MenuEnvironmentTheme = 's1' | 's2' | 's3' | 'cycle2';
export type MenuThemePreference = 'auto' | 'classic';

export interface MenuThemeSpec {
  id: MenuEnvironmentTheme;
  label: string;
  era: YearKey;
  skyZenith: number;
  skyMid: number;
  skyHorizon: number;
  moonScatterHex: number;
  fogHex: number;
  fogDensity: number;
  groundHex: number;
  keyHex: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  fillHex: number;
  rimHex: number;
  accentHex: number;
  secondaryHex: number;
  beaconHex: number;
  anomalyHex: number;
  exposure: number;
  rainOpacity: number;
  showIndustrial: boolean;
  showMonoliths: boolean;
  showTriangleMotif: boolean;
  showValleyRings: boolean;
}

/** Pure progress-to-theme resolver (spoiler-safe dynamic main menu environment). */
export function resolveMenuEnvironmentTheme(
  highestEpisodeIndex: number,
  cycleCount = 1,
  preference: MenuThemePreference = 'auto'
): MenuEnvironmentTheme {
  if (preference === 'classic') return 's1';
  if (cycleCount >= 2) return 'cycle2';
  if (highestEpisodeIndex >= 10) return 's3';
  if (highestEpisodeIndex >= 5) return 's2';
  return 's1';
}

export const MENU_THEME_SPECS: Record<MenuEnvironmentTheme, MenuThemeSpec> = {
  s1: {
    id: 's1',
    label: 'River Road · November 1986',
    era: 1986,
    skyZenith: 0x071324,
    skyMid: 0x162b42,
    skyHorizon: 0x2f5169,
    moonScatterHex: 0x9fc9df,
    fogHex: 0x1d3448,
    fogDensity: 0.025,
    groundHex: 0x0d1a21,
    keyHex: 0xb7d6ed,
    hemiSkyHex: 0x5c85a6,
    hemiGroundHex: 0x1a262c,
    fillHex: 0xe3a756,
    rimHex: 0x6ec5c6,
    accentHex: 0xf2c273,
    secondaryHex: 0x70c7c4,
    beaconHex: 0xef6c5b,
    anomalyHex: 0x76d6d2,
    exposure: 1.24,
    rainOpacity: 0.28,
    showIndustrial: false,
    showMonoliths: false,
    showTriangleMotif: false,
    showValleyRings: true,
  },
  s2: {
    id: 's2',
    label: 'Substation Corridor · Loop Drift',
    era: 1986,
    skyZenith: 0x0c1320,
    skyMid: 0x1f2836,
    skyHorizon: 0x423a32,
    moonScatterHex: 0xd9be98,
    fogHex: 0x262932,
    fogDensity: 0.027,
    groundHex: 0x13171d,
    keyHex: 0xe3ca9f,
    hemiSkyHex: 0x7e7970,
    hemiGroundHex: 0x1f1e1b,
    fillHex: 0xe08d47,
    rimHex: 0x62d6ce,
    accentHex: 0xf2b563,
    secondaryHex: 0x5ce1d4,
    beaconHex: 0xf2934b,
    anomalyHex: 0xf2b563,
    exposure: 1.2,
    rainOpacity: 0.22,
    showIndustrial: true,
    showMonoliths: false,
    showTriangleMotif: false,
    showValleyRings: true,
  },
  s3: {
    id: 's3',
    label: 'Origin Horizon · Temporal Fault',
    era: 2019,
    skyZenith: 0x050e1a,
    skyMid: 0x112b3a,
    skyHorizon: 0x255661,
    moonScatterHex: 0x8adbd8,
    fogHex: 0x17343e,
    fogDensity: 0.023,
    groundHex: 0x0b171d,
    keyHex: 0xa6e5df,
    hemiSkyHex: 0x4d8f96,
    hemiGroundHex: 0x111f24,
    fillHex: 0xebb969,
    rimHex: 0x7eeae0,
    accentHex: 0xf7cf80,
    secondaryHex: 0x7ae6db,
    beaconHex: 0x7ae6db,
    anomalyHex: 0xf2c574,
    exposure: 1.26,
    rainOpacity: 0.14,
    showIndustrial: false,
    showMonoliths: true,
    showTriangleMotif: true,
    showValleyRings: false,
  },
  cycle2: {
    id: 'cycle2',
    label: 'Alternate Band · Second Cycle',
    era: 1986,
    skyZenith: 0x0a1322,
    skyMid: 0x212c3c,
    skyHorizon: 0x493b2e,
    moonScatterHex: 0xe6c78c,
    fogHex: 0x232d39,
    fogDensity: 0.024,
    groundHex: 0x10181f,
    keyHex: 0xedd29e,
    hemiSkyHex: 0x6e8599,
    hemiGroundHex: 0x211e18,
    fillHex: 0x62d6ce,
    rimHex: 0xebb969,
    accentHex: 0xf7cf80,
    secondaryHex: 0x7ae6db,
    beaconHex: 0xf7cf80,
    anomalyHex: 0xf7cf80,
    exposure: 1.24,
    rainOpacity: 0.2,
    showIndustrial: true,
    showMonoliths: true,
    showTriangleMotif: true,
    showValleyRings: true,
  },
};

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(48, 48, 6, 48, 48, 44);
    g.addColorStop(0, 'rgba(0,0,0,0.72)');
    g.addColorStop(0.5, 'rgba(0,0,0,0.34)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 96, 96);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createMistWispTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(128, 48, 8, 128, 48, 118);
    g.addColorStop(0, 'rgba(180,214,232,0.22)');
    g.addColorStop(0.45, 'rgba(116,162,188,0.12)');
    g.addColorStop(1, 'rgba(30,52,72,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 96);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function detectWebGLSupport(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Atmospheric twilight sky dome with soft horizon scattering & moonlight glow (no flat grey disc). */
function createAtmosphericSkyDome(spec: MenuThemeSpec): THREE.Mesh {
  const geo = new THREE.SphereGeometry(92, 24, 16);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uZenith: { value: new THREE.Color(spec.skyZenith) },
      uMid: { value: new THREE.Color(spec.skyMid) },
      uHorizon: { value: new THREE.Color(spec.skyHorizon) },
      uGlow: { value: new THREE.Color(spec.moonScatterHex) },
      uMoonDir: { value: new THREE.Vector3(0.32, 0.24, -0.92).normalize() },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uGlow;
      uniform vec3 uMoonDir;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
        col = mix(col, uZenith, smoothstep(0.24, 0.78, h));
        // Soft atmospheric horizon scattering valley glow
        float valleyBand = exp(-pow((vDir.y - 0.08) * 6.0, 2.0)) * 0.22;
        col += uGlow * valleyBand;
        // Restrained moonlit halo (no hard disc edge)
        float mDot = max(0.0, dot(normalize(vDir), uMoonDir));
        float wideScatter = pow(mDot, 6.0) * 0.26;
        float coreHalo = pow(mDot, 48.0) * 0.28;
        col += uGlow * (wideScatter + coreHalo);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  return new THREE.Mesh(geo, mat);
}

/** Smooth winding River Road curve receding gently rightward into the pine valley. */
function buildWindingRoadCurve(): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.9, 0.02, 12.5),
    new THREE.Vector3(0.5, 0.02, 5.2),
    new THREE.Vector3(2.2, 0.02, -2.5),
    new THREE.Vector3(5.0, 0.02, -12.0),
    new THREE.Vector3(8.1, 0.02, -24.5),
    new THREE.Vector3(10.8, 0.02, -39.0),
  ]);
}

/** Builds faceted low-poly road ribbon + white shoulder edge stripes along curve. */
function buildFacetedRoadRibbon(
  curve: THREE.CatmullRomCurve3,
  width: number,
  segments: number,
  seed = 1986
): { roadGeo: THREE.BufferGeometry; leftLineGeo: THREE.BufferGeometry; rightLineGeo: THREE.BufferGeometry } {
  const across = 5;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const lineLPos: number[] = [];
  const lineRPos: number[] = [];
  const lineIdx: number[] = [];

  let s = seed;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const up = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3();

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const pt = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    right.crossVectors(tangent, up).normalize();
    const w = width * (1 - t * 0.14);

    for (let j = 0; j <= across; j++) {
      const f = j / across - 0.5;
      // Subtle low-poly crown + jitter for crisp faceted wet reflections matching key art
      const crown = (1 - Math.abs(f * 2)) * 0.05;
      const jitterY = j > 0 && j < across ? (rand() - 0.5) * 0.028 : 0;
      const px = pt.x + right.x * (f * w);
      const pz = pt.z + right.z * (f * w);
      positions.push(px, pt.y + crown + jitterY, pz);
      uvs.push(j / across, t * 14);
    }

    // Crisp shoulder edge strips
    const inner = 0.455 * w;
    const outer = 0.485 * w;
    lineLPos.push(
      pt.x - right.x * outer, pt.y + 0.04, pt.z - right.z * outer,
      pt.x - right.x * inner, pt.y + 0.04, pt.z - right.z * inner
    );
    lineRPos.push(
      pt.x + right.x * inner, pt.y + 0.04, pt.z + right.z * inner,
      pt.x + right.x * outer, pt.y + 0.04, pt.z + right.z * outer
    );

    if (i < segments) {
      for (let j = 0; j < across; j++) {
        const a = i * (across + 1) + j;
        const b = a + 1;
        const c = a + (across + 1);
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
      const li = i * 2;
      lineIdx.push(li, li + 2, li + 1, li + 1, li + 2, li + 3);
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  roadGeo.setIndex(indices);
  const nonIndexedRoad = roadGeo.toNonIndexed();
  roadGeo.dispose();
  nonIndexedRoad.computeVertexNormals();

  const leftLineGeo = new THREE.BufferGeometry();
  leftLineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineLPos, 3));
  leftLineGeo.setIndex(lineIdx);
  leftLineGeo.computeVertexNormals();

  const rightLineGeo = new THREE.BufferGeometry();
  rightLineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineRPos, 3));
  rightLineGeo.setIndex(lineIdx);
  rightLineGeo.computeVertexNormals();

  return { roadGeo: nonIndexedRoad, leftLineGeo, rightLineGeo };
}

/** Builds a sculptural V-shaped Blackwood valley flanking the winding road. */
function buildValleyTerrain(
  curve: THREE.CatmullRomCurve3,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  seed = 42
): THREE.BufferGeometry {
  const segX = 32;
  const segZ = 28;
  const geo = new THREE.PlaneGeometry(118, 86, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;

  let s = seed;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i) - 18;
    pos.setZ(i, z);

    // Distance to closest approximate curve center X
    const tApprox = Math.max(0, Math.min(1, (12.5 - z) / 51.5));
    const roadX = curve.getPointAt(tApprox).x;
    const dist = Math.abs(x - roadX);

    let y = -0.05;
    if (dist > 3.6) {
      const slope = Math.min(1.0, (dist - 3.6) / 30);
      const ridge =
        Math.pow(slope, 1.38) * 14.5 +
        Math.sin(x * 0.14 + z * 0.08) * 1.45 +
        Math.cos(z * 0.16 - x * 0.07) * 0.9;
      y = ridge + (rand() - 0.5) * 0.45;
    }
    // Gently raise distant valley backdrop behind z = -34
    if (z < -30) {
      const farT = Math.min(1, (-30 - z) / 28);
      y += farT * farT * (11 + Math.sin(x * 0.11) * 3.8);
    }
    pos.setY(i, y);
  }

  const nonIdx = trackGeo(geo.toNonIndexed());
  geo.dispose();
  nonIdx.computeVertexNormals();
  return nonIdx;
}

/** Iconic tapered steel lattice radio tower with 4 corner legs, diagonal X-bracing & antennas. */
function buildLatticeRadioTower(
  steelMat: THREE.Material,
  darkSteelMat: THREE.Material,
  beaconHex: number,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
): { group: THREE.Group; beaconLight: THREE.PointLight; beaconMat: THREE.MeshBasicMaterial } {
  const group = new THREE.Group();
  const totalH = 22.5;
  const baseHalf = 2.15;
  const topHalf = 0.28;
  const bays = 7;

  const legPosAt = (frac: number, sx: number, sz: number) => {
    const half = baseHalf + (topHalf - baseHalf) * Math.pow(frac, 0.85);
    return new THREE.Vector3(sx * half, frac * totalH, sz * half);
  };

  const addStrut = (a: THREE.Vector3, b: THREE.Vector3, radius: number, mat: THREE.Material) => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    if (len < 0.01) return;
    const g = trackGeo(new THREE.CylinderGeometry(radius, radius, len, 4));
    const m = new THREE.Mesh(g, mat);
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    group.add(m);
  };

  const corners: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];

  // 4 tapered corner legs
  corners.forEach(([sx, sz]) => {
    addStrut(legPosAt(0, sx, sz), legPosAt(1, sx, sz), 0.11, steelMat);
  });

  // Bays: horizontal crossbeams + diagonal X-bracing on all 4 faces
  for (let b = 0; b < bays; b++) {
    const f0 = b / bays;
    const f1 = (b + 1) / bays;
    for (let c = 0; c < 4; c++) {
      const [sx0, sz0] = corners[c];
      const [sx1, sz1] = corners[(c + 1) % 4];
      const p00 = legPosAt(f0, sx0, sz0);
      const p01 = legPosAt(f0, sx1, sz1);
      const p10 = legPosAt(f1, sx0, sz0);
      const p11 = legPosAt(f1, sx1, sz1);
      addStrut(p10, p11, 0.055, steelMat);
      addStrut(p00, p11, 0.042, darkSteelMat);
      addStrut(p01, p10, 0.042, darkSteelMat);
    }
  }

  // Relay dish & side sector panel antennas
  const dishGeo = trackGeo(new THREE.CylinderGeometry(0.55, 0.16, 0.3, 8));
  dishGeo.rotateZ(Math.PI / 2);
  const dish = new THREE.Mesh(dishGeo, steelMat);
  dish.position.set(0.92, totalH * 0.68, 0.2);
  group.add(dish);

  const panelGeo = trackGeo(new THREE.BoxGeometry(0.18, 1.85, 0.42));
  [-0.58, 0.58].forEach((px, idx) => {
    const p = new THREE.Mesh(panelGeo, darkSteelMat);
    p.position.set(px, totalH * (0.82 - idx * 0.07), idx === 0 ? 0.35 : -0.35);
    group.add(p);
  });

  // Top spire mast
  const spireGeo = trackGeo(new THREE.CylinderGeometry(0.035, 0.08, 3.2, 6));
  const spire = new THREE.Mesh(spireGeo, steelMat);
  spire.position.y = totalH + 1.6;
  group.add(spire);

  // Subtle aviation beacon light
  const beaconGeo = trackGeo(new THREE.SphereGeometry(0.22, 10, 10));
  const beaconMat = trackMat(new THREE.MeshBasicMaterial({ color: beaconHex }));
  const beacon = new THREE.Mesh(beaconGeo, beaconMat);
  beacon.position.y = totalH + 3.28;
  group.add(beacon);

  const beaconLight = new THREE.PointLight(beaconHex, 7.5, 18, 1.6);
  beaconLight.position.y = totalH + 3.28;
  group.add(beaconLight);

  return { group, beaconLight, beaconMat };
}

/** Curved rusted highway guardrail with timber posts along the left road curve. */
function buildCurvedGuardrail(
  curve: THREE.CatmullRomCurve3,
  railMat: THREE.Material,
  postMat: THREE.Material,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const group = new THREE.Group();
  const up = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3();
  const posts = 13;
  const pts: THREE.Vector3[] = [];

  for (let i = 0; i <= posts; i++) {
    const t = 0.06 + (i / posts) * 0.52;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    right.crossVectors(tan, up).normalize();
    const wx = p.x - right.x * 2.55;
    const wz = p.z - right.z * 2.55;
    pts.push(new THREE.Vector3(wx, 0.72, wz));

    const postGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.92, 0.14));
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(wx, 0.44, wz);
    post.rotation.y = Math.atan2(tan.x, tan.z);
    post.castShadow = true;
    post.receiveShadow = true;
    group.add(post);
  }

  // Horizontal W-beam rail segments
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length() + 0.08;
    const g = trackGeo(new THREE.BoxGeometry(0.1, 0.28, len));
    const seg = new THREE.Mesh(g, railMat);
    seg.position.copy(a).addScaledVector(dir, 0.5);
    seg.lookAt(b);
    seg.castShadow = true;
    seg.receiveShadow = true;
    group.add(seg);
  }

  return group;
}

// Module-scope scratch math helpers for zero-GC animation ticks
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _flashWorldDir = new THREE.Vector3();
const _flashWorldPos = new THREE.Vector3();

export interface BlackwoodMenuSceneProps {
  theme: MenuEnvironmentTheme;
  graphicsPreset?: GraphicsPreset;
  reducedMotion?: boolean;
  flashSensitivity?: boolean;
  /** External boost when the interactive 86.6 FM tuner is locked onto a signal. */
  signalLocked?: boolean;
  className?: string;
}

/**
 * Art-Directed 3D Blackwood Main Menu Environment (v1.53.0 Visual Polish Pass)
 * Directly inspired by original key_art_landscape & key_art_portrait artwork:
 * - Twilight atmospheric sky dome with soft valley scattering (no flat grey moon disc)
 * - Sculptural V-shaped mountain valley & multi-tier faceted pines (`buildFacetedPineTree`)
 * - Winding wet faceted asphalt road, curved rusted guardrail & vintage bicycle with dynamo lamp
 * - True tapered steel lattice radio tower with diagonal X-bracing & subtle beacon pulse
 * - Upgraded Investigator showcase illuminated with real localized SpotLight + Fresnel volumetric shaft
 * - Organic irregular wet puddles with animated raindrop ripples & gentle mist wisps
 * - Automatic original promotional artwork fallback for Performance preset or no-WebGL devices
 */
export function BlackwoodMenuScene({
  theme,
  graphicsPreset = 'balanced',
  reducedMotion = false,
  flashSensitivity = false,
  signalLocked = false,
  className = '',
}: BlackwoodMenuSceneProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [webglReady, setWebglReady] = useState(false);
  const [fallbackActive, setFallbackActive] = useState(false);
  const [isPortrait, setIsPortrait] = useState(
    () => typeof window !== 'undefined' && window.innerHeight > window.innerWidth * 1.05
  );

  const signalLockedRef = useRef(signalLocked);
  signalLockedRef.current = signalLocked;
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;
  const flashSafeRef = useRef(flashSensitivity);
  flashSafeRef.current = flashSensitivity;

  const spec = useMemo(() => MENU_THEME_SPECS[theme] ?? MENU_THEME_SPECS.s1, [theme]);
  const useStaticOnly = graphicsPreset === 'performance';

  useEffect(() => {
    const checkOrient = () => {
      setIsPortrait(window.innerHeight > window.innerWidth * 1.05);
    };
    window.addEventListener('resize', checkOrient);
    return () => window.removeEventListener('resize', checkOrient);
  }, []);

  useEffect(() => {
    if (useStaticOnly || !detectWebGLSupport()) {
      setWebglReady(false);
      setFallbackActive(true);
      return;
    }

    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let disposed = false;
    let rafId = 0;
    let softTimerId: number | null = null;

    const disposableGeos: THREE.BufferGeometry[] = [];
    const disposableMats: THREE.Material[] = [];
    const disposableTex: THREE.Texture[] = [];
    const tracker = new SceneBuilderTracker();

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      disposableGeos.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      disposableMats.push(m);
      return m;
    };
    const trackTex = <T extends THREE.Texture>(t: T): T => {
      disposableTex.push(t);
      return t;
    };

    try {
      const softGl = isSoftwareWebGL();
      const isCinematic = graphicsPreset === 'cinematic' && !softGl;
      const width = Math.max(320, host.clientWidth || window.innerWidth || 1280);
      const height = Math.max(240, host.clientHeight || window.innerHeight || 720);

      renderer = new THREE.WebGLRenderer({
        antialias: !softGl,
        alpha: false,
        powerPreference: softGl ? 'default' : 'high-performance',
      });
      renderer.setPixelRatio(
        Math.min(window.devicePixelRatio || 1, isCinematic ? 2.0 : softGl ? 1.0 : 1.5)
      );
      renderer.setSize(width, height, false);
      renderer.shadowMap.enabled = !softGl;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = spec.exposure;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.domElement.className = 'block h-full w-full pointer-events-none';
      renderer.domElement.setAttribute('aria-hidden', 'true');
      host.innerHTML = '';
      host.appendChild(renderer.domElement);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setFallbackActive(true);
        setWebglReady(false);
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(spec.skyHorizon);
      scene.fog = new THREE.FogExp2(spec.fogHex, spec.fogDensity);

      const camera = new THREE.PerspectiveCamera(42, width / height, 0.3, 140);

      // Viewport-specific cinematic camera framing (NOT simple scaling/cropping)
      const baseCamPos = new THREE.Vector3();
      const baseLookAt = new THREE.Vector3();
      const updateCameraFraming = (w: number, h: number) => {
        const aspect = w / Math.max(1, h);
        if (aspect < 0.85) {
          // Mobile portrait: inspired by key_art_portrait (tower soaring overhead, Investigator centered below)
          camera.fov = 50;
          baseCamPos.set(1.25, 1.95, 9.8);
          baseLookAt.set(2.4, 3.8, -14.0);
        } else if (h < 460 && w > h) {
          // Short mobile landscape (e.g. 844x390)
          camera.fov = 44;
          baseCamPos.set(-1.35, 1.78, 8.8);
          baseLookAt.set(2.55, 2.0, -11.5);
        } else if (aspect >= 2.05) {
          // Short wide desktop viewport (e.g. 1353x558)
          camera.fov = 40;
          baseCamPos.set(-1.25, 1.92, 9.1);
          baseLookAt.set(2.5, 2.05, -13.5);
        } else {
          // Standard desktop / laptop / tablet (e.g. 1366x768, 1920x1080)
          camera.fov = 42;
          baseCamPos.set(-1.05, 1.98, 9.2);
          baseLookAt.set(2.4, 2.1, -13.0);
        }
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
        camera.position.copy(baseCamPos);
        camera.lookAt(baseLookAt);
      };
      updateCameraFraming(width, height);

      // Atmospheric twilight sky dome + subtle starfield
      const skyDome = createAtmosphericSkyDome(spec);
      trackGeo(skyDome.geometry);
      trackMat(skyDome.material as THREE.Material);
      scene.add(skyDome);

      const starCount = softGl ? 45 : 95;
      const starPositions = new Float32Array(starCount * 3);
      let sSeed = 1986;
      const rand = () => {
        sSeed = (sSeed * 1664525 + 1013904223) >>> 0;
        return sSeed / 4294967296;
      };
      for (let i = 0; i < starCount; i++) {
        const theta = (rand() - 0.5) * Math.PI * 1.15;
        const phi = 0.22 + rand() * 0.65;
        const r = 82;
        starPositions[i * 3] = Math.sin(theta) * Math.cos(phi) * r;
        starPositions[i * 3 + 1] = Math.sin(phi) * r;
        starPositions[i * 3 + 2] = -Math.cos(theta) * Math.cos(phi) * r;
      }
      const starGeo = trackGeo(new THREE.BufferGeometry());
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
      const starMat = trackMat(
        new THREE.PointsMaterial({
          color: 0xdcebf7,
          size: 0.42,
          transparent: true,
          opacity: 0.52,
          fog: false,
        })
      );
      scene.add(new THREE.Points(starGeo, starMat));

      // Low-poly sculpted clouds catching moonlight
      const cloudMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: spec.id === 's2' ? 0x3b3d47 : 0x263f54,
          roughness: 0.95,
          metalness: 0.0,
          flatShading: true,
          transparent: true,
          opacity: 0.72,
          fog: false,
        })
      );
      const clouds: Array<{ mesh: THREE.Mesh; baseX: number; speed: number }> = [];
      const cloudSpecs = [
        { x: -16, y: 15.5, z: -48, sx: 6.5, sy: 1.4, sz: 3.2 },
        { x: 18, y: 17.0, z: -50, sx: 7.2, sy: 1.5, sz: 3.4 },
        { x: 3, y: 18.8, z: -54, sx: 5.8, sy: 1.15, sz: 2.8 },
      ];
      cloudSpecs.forEach((cs, idx) => {
        const g = trackGeo(new THREE.DodecahedronGeometry(1.0, 0));
        const m = new THREE.Mesh(g, cloudMat);
        m.position.set(cs.x, cs.y, cs.z);
        m.scale.set(cs.sx, cs.sy, cs.sz);
        scene.add(m);
        clouds.push({ mesh: m, baseX: cs.x, speed: 0.14 + idx * 0.04 });
      });

      // Shared Noir Lighting Director & IBL Environment Map
      const baseProfile = resolveLightingProfile(`menu_${spec.id}`, 'forest', spec.era, 'rain');
      const envResult = createNoirEnvironmentMap(renderer, {
        ...baseProfile,
        envProbe: {
          ...baseProfile.envProbe,
          zenithHex: spec.skyZenith,
          horizonHex: spec.skyHorizon,
          groundHex: spec.groundHex,
          warmBounceHex: spec.accentHex,
          coolBounceHex: spec.secondaryHex,
          accentHex: spec.accentHex,
        },
      });
      scene.environment = envResult.texture;

      // Balanced cinematic lighting (readable forest & coat silhouettes without washing out noir)
      const hemi = new THREE.HemisphereLight(spec.hemiSkyHex, spec.hemiGroundHex, 1.18);
      scene.add(hemi);

      const moonLight = new THREE.DirectionalLight(spec.keyHex, 1.95);
      moonLight.position.set(9, 15, -18);
      if (renderer.shadowMap.enabled) {
        moonLight.castShadow = true;
        moonLight.shadow.mapSize.set(isCinematic ? 2048 : 1024, isCinematic ? 2048 : 1024);
        moonLight.shadow.camera.near = 2;
        moonLight.shadow.camera.far = 42;
        moonLight.shadow.camera.left = -12;
        moonLight.shadow.camera.right = 14;
        moonLight.shadow.camera.top = 12;
        moonLight.shadow.camera.bottom = -12;
        moonLight.shadow.bias = -0.0004;
        moonLight.shadow.normalBias = 0.025;
      }
      scene.add(moonLight);

      // Gentle cool atmospheric fill from camera-left keeping valley trees layered and legible
      const valleyFill = new THREE.DirectionalLight(spec.secondaryHex, 0.72);
      valleyFill.position.set(-10, 8, 8);
      scene.add(valleyFill);

      // Shared procedural PBR noir material library
      const mats = createNoirMaterialLibrary(spec.era, isCinematic ? 8 : 4, {
        allowTransmission: false,
        envIntensityScale: 1.1,
      });

      // Winding River Road curve + faceted wet road + sculpted valley terrain
      const roadCurve = buildWindingRoadCurve();
      const valleyGeo = buildValleyTerrain(roadCurve, trackGeo);
      const valleyMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: spec.groundHex,
          roughness: 0.94,
          metalness: 0.05,
          flatShading: true,
        })
      );
      const valleyMesh = new THREE.Mesh(valleyGeo, valleyMat);
      valleyMesh.receiveShadow = true;
      scene.add(valleyMesh);

      const { roadGeo, leftLineGeo, rightLineGeo } = buildFacetedRoadRibbon(roadCurve, 4.9, 32);
      trackGeo(roadGeo);
      trackGeo(leftLineGeo);
      trackGeo(rightLineGeo);

      const wetRoadMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: spec.id === 's2' ? 0x1b212a : 0x192530,
          roughness: 0.28,
          metalness: 0.28,
          flatShading: true,
        })
      );
      const roadMesh = new THREE.Mesh(roadGeo, wetRoadMat);
      roadMesh.receiveShadow = true;
      scene.add(roadMesh);

      const shoulderLineMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xaab7c4,
          roughness: 0.6,
          metalness: 0.06,
          transparent: true,
          opacity: 0.62,
        })
      );
      scene.add(new THREE.Mesh(leftLineGeo, shoulderLineMat));
      scene.add(new THREE.Mesh(rightLineGeo, shoulderLineMat));

      // Curved rusted highway guardrail along left road shoulder
      const rustedRailMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x614436,
          roughness: 0.72,
          metalness: 0.45,
          flatShading: true,
        })
      );
      const postWoodMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x2e2620,
          roughness: 0.92,
          metalness: 0.05,
          flatShading: true,
        })
      );
      scene.add(buildCurvedGuardrail(roadCurve, rustedRailMat, postWoodMat, trackGeo));

      // Multi-tiered faceted Blackwood pine forest sweeping up BOTH valley walls
      const envPropsGroup = new THREE.Group();
      scene.add(envPropsGroup);
      const swayingPines: SwayingPineHandle[] = [];
      const addPineAt = (x: number, z: number, scale: number, seed: number, castShadow: boolean) => {
        const tApprox = Math.max(0, Math.min(1, (12.5 - z) / 51.5));
        const roadX = roadCurve.getPointAt(tApprox).x;
        const dist = Math.abs(x - roadX);
        if (dist < 3.55) return; // keep winding road cleanly clear
        const slope = Math.min(1.0, Math.max(0, (dist - 3.6) / 30));
        let y = Math.pow(slope, 1.38) * 14.5 + Math.sin(x * 0.14 + z * 0.08) * 1.45 - 0.35;
        if (z < -30) {
          const farT = Math.min(1, (-30 - z) / 28);
          y += farT * farT * (11 + Math.sin(x * 0.11) * 3.8);
        }
        const pine = buildFacetedPineTree(seed, scale, mats, castShadow);
        pine.group.position.set(x, Math.max(-0.2, y), z);
        pine.group.rotation.y = rand() * Math.PI * 2;
        envPropsGroup.add(pine.group);
        swayingPines.push(pine);
      };

      // Foreground hero framing pines on left & right margins
      const heroPineCoords = [
        [-4.2, 5.2, 1.35],
        [-5.8, 2.0, 1.55],
        [-3.9, -1.6, 1.25],
        [4.8, 4.6, 1.45],
        [6.6, 1.2, 1.6],
        [6.2, -3.5, 1.4],
      ];
      heroPineCoords.forEach(([x, z, sc], i) => addPineAt(x, z, sc, 2100 + i * 17, !softGl));

      // Dense layered valley forest (mid-ground + far ridges)
      const forestCount = softGl ? 42 : isCinematic ? 92 : 68;
      for (let i = 0; i < forestCount; i++) {
        const z = 4 - Math.pow(rand(), 0.78) * 44;
        const side = i % 2 === 0 ? -1 : 1;
        const tApprox = Math.max(0, Math.min(1, (12.5 - z) / 51.5));
        const roadX = roadCurve.getPointAt(tApprox).x;
        const spread = 4.2 + Math.pow(rand(), 0.9) * (z < -20 ? 28 : 19);
        const x = roadX + side * spread;
        const scale = 0.85 + rand() * 0.88 + (z < -24 ? 0.35 : 0);
        addPineAt(x, z, scale, 3000 + i * 23, false);
      }

      // Iconic Tapered Lattice Radio Tower soaring above the misty valley
      const towerSteelMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: spec.id === 's2' ? 0x3b414a : 0x3a4d5f,
          roughness: 0.48,
          metalness: 0.65,
          flatShading: true,
        })
      );
      const towerDarkSteelMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x24313d,
          roughness: 0.6,
          metalness: 0.58,
          flatShading: true,
        })
      );
      const tower = buildLatticeRadioTower(
        towerSteelMat,
        towerDarkSteelMat,
        spec.beaconHex,
        trackGeo,
        trackMat
      );
      tower.group.position.set(6.9, 1.5, -28.0);
      tower.group.rotation.y = 0.18;
      scene.add(tower.group);

      // Restrained concentric temporal valley signal rings (key_art_landscape signature!)
      const valleyRings: THREE.Mesh[] = [];
      if (spec.showValleyRings) {
        [
          { r: 4.1, t: 0.05, op: 0.34, y: 17.5 },
          { r: 5.5, t: 0.032, op: 0.24, y: 17.8 },
          { r: 7.0, t: 0.025, op: 0.14, y: 18.1 },
        ].forEach((rs) => {
          const g = trackGeo(new THREE.TorusGeometry(rs.r, rs.t, 6, 48));
          const m = trackMat(
            new THREE.MeshBasicMaterial({
              color: spec.anomalyHex,
              transparent: true,
              opacity: rs.op,
              fog: false,
            })
          );
          const ring = new THREE.Mesh(g, m);
          ring.position.set(6.9, rs.y, -28.0);
          ring.rotation.x = Math.PI * 0.46;
          scene.add(ring);
          valleyRings.push(ring);
        });
      }

      // Season 3 / Cycle 2 subtle triangle-circle motif hovering softly above tower spire
      let motifGroup: THREE.Group | null = null;
      if (spec.showTriangleMotif) {
        motifGroup = new THREE.Group();
        motifGroup.position.set(6.9, 28.4, -28.0);
        const triMat = trackMat(
          new THREE.MeshBasicMaterial({
            color: spec.accentHex,
            transparent: true,
            opacity: 0.72,
            fog: false,
          })
        );
        const circ = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(2.1, 0.09, 6, 36)), triMat);
        motifGroup.add(circ);
        const triPts = [
          new THREE.Vector3(0, 2.55, 0),
          new THREE.Vector3(-2.35, -1.35, 0),
          new THREE.Vector3(2.35, -1.35, 0),
        ];
        for (let i = 0; i < 3; i++) {
          const a = triPts[i];
          const b = triPts[(i + 1) % 3];
          const dir = new THREE.Vector3().subVectors(b, a);
          const bar = new THREE.Mesh(
            trackGeo(new THREE.CylinderGeometry(0.08, 0.08, dir.length(), 4)),
            triMat
          );
          bar.position.copy(a).addScaledVector(dir, 0.5);
          bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
          motifGroup.add(bar);
        }
        scene.add(motifGroup);
      }

      // Season 2 / Cycle 2 Industrial substation silhouette
      if (spec.showIndustrial) {
        const subMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: 0x262b33,
            roughness: 0.72,
            metalness: 0.42,
            flatShading: true,
          })
        );
        const sub = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 2.5, 2.6)), subMat);
        sub.position.set(-2.2, 1.25, -14.8);
        scene.add(sub);
        const sodiumLamp = new THREE.PointLight(0xf2a655, 8.5, 13, 1.6);
        sodiumLamp.position.set(-1.1, 3.0, -13.1);
        scene.add(sodiumLamp);
      }

      // Season 3 subtle monolith spires
      if (spec.showMonoliths) {
        const monoMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: 0x101d28,
            roughness: 0.25,
            metalness: 0.8,
            flatShading: true,
          })
        );
        [
          { x: 1.5, z: -26, h: 7.4 },
          { x: 12.2, z: -25, h: 6.2 },
        ].forEach((mp) => {
          const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, mp.h, 0.52)), monoMat);
          m.position.set(mp.x, mp.h * 0.5, mp.z);
          scene.add(m);
        });
      }

      // Period roadside boulders & grass tufts framing the wet road edge
      [
        [-2.2, 6.2, 1.2],
        [3.3, 5.4, 1.1],
        [4.1, 2.2, 1.5],
        [-2.6, 1.8, 0.95],
      ].forEach(([rx, rz, sc], idx) => {
        const rock = buildRoadsideRock(880 + idx * 11, sc, mats, !softGl);
        rock.position.set(rx, 0.12 * sc, rz);
        envPropsGroup.add(rock);
      });
      for (let i = 0; i < 14; i++) {
        const tuft = buildGrassTuft(950 + i * 7, 0.8 + rand() * 0.45, mats);
        const side = i % 2 === 0 ? -1 : 1;
        tuft.position.set(side * (2.6 + rand() * 0.9), 0.02, 6.8 - i * 1.15);
        envPropsGroup.add(tuft);
      }

      // Period vintage bicycle leaning against rusted guardrail with warm amber dynamo headlight
      const bicycle = buildDanielBicycle3D(mats, false);
      bicycle.group.position.set(-1.35, 0.03, 3.25);
      bicycle.group.rotation.set(-0.14, 0.46, 0.06);
      bicycle.group.scale.setScalar(0.92);
      scene.add(bicycle.group);

      const bikeLampLight = new THREE.PointLight(0xffb85c, 4.2, 6.5, 1.7);
      bikeLampLight.position.set(-0.82, 0.95, 2.95);
      scene.add(bikeLampLight);

      const bikePoolMat = trackMat(createGroundLightPoolMaterial(0xffb85c, 0.24));
      const bikePool = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.2, 3.2)), bikePoolMat);
      bikePool.rotation.x = -Math.PI / 2;
      bikePool.position.set(-0.75, 0.04, 2.75);
      scene.add(bikePool);

      // Organic reflective wet puddles with animated raindrop ripples
      const puddleHandles: Array<ReturnType<typeof buildPuddleRipple3D>> = [];
      [
        { x: 1.65, z: 4.5, r: 0.72, seed: 1 },
        { x: 2.55, z: 0.8, r: 0.95, seed: 2 },
        { x: 0.85, z: -0.9, r: 0.65, seed: 3 },
      ].forEach((pd) => {
        const pGeo = trackGeo(createIrregularPuddleGeometry(pd.seed * 31, pd.r, pd.r * 0.72));
        const pMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: 0x10202b,
            roughness: 0.06,
            metalness: 0.52,
            transparent: true,
            opacity: 0.76,
          })
        );
        const pMesh = new THREE.Mesh(pGeo, pMat);
        pMesh.position.set(pd.x, 0.036, pd.z);
        pMesh.receiveShadow = true;
        scene.add(pMesh);

        const ripple = buildPuddleRipple3D(tracker, pd.r * 0.82, spec.secondaryHex, pd.seed);
        ripple.group.position.set(pd.x, 0.04, pd.z);
        scene.add(ripple.group);
        puddleHandles.push(ripple);
      });

      // Upgraded Investigator Showcase (clear side/three-quarter profile matching key_art_landscape!)
      const shadowTex = trackTex(createContactShadowTexture());
      const rig = buildCharacterRig3D('investigator', spec.era, mats, shadowTex, {
        quality: softGl ? 'performance' : isCinematic ? 'cinematic' : 'balanced',
        castShadow: renderer.shadowMap.enabled,
      });
      rig.root.position.set(1.05, 0.03, 2.35);
      rig.root.rotation.y = 1.92; // Side three-quarter view facing slightly right down River Road toward tower!
      rig.flashlightProp.visible = true;
      rig.radioProp.visible = true;
      // Natural standing posture holding flashlight forward-down & pocket radio slightly raised
      rig.rightShoulder.rotation.set(-0.78, 0.08, -0.05);
      rig.rightElbow.rotation.set(-0.34, 0, 0);
      rig.leftShoulder.rotation.set(-0.98, -0.22, 0.14);
      rig.leftElbow.rotation.set(-1.12, 0, 0);
      scene.add(rig.root);

      // Localized real SpotLight from flashlight affecting actual wet asphalt, road line & puddles!
      const torchSpot = new THREE.SpotLight(0xffcf82, 18.0, 15.0, Math.PI * 0.21, 0.76, 1.45);
      scene.add(torchSpot);
      scene.add(torchSpot.target);

      // Soft Fresnel-attenuated volumetric shader beam (ZERO harsh opaque triangle edges!)
      const beamGeo = trackGeo(new THREE.CylinderGeometry(0.06, 1.38, 6.4, 20, 1, true));
      beamGeo.translate(0, -3.2, 0);
      beamGeo.rotateX(Math.PI / 2);
      const beamMat = trackMat(createVolumetricShaftMaterial(0xffd082, 0.14));
      const beamMesh = new THREE.Mesh(beamGeo, beamMat);
      rig.flashlightBeamOrigin.add(beamMesh);

      // Warm bounced light pool where flashlight strikes the wet asphalt
      const flashPoolMat = trackMat(createGroundLightPoolMaterial(0xffc36c, 0.34));
      const flashPool = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.2, 3.2)), flashPoolMat);
      flashPool.rotation.x = -Math.PI / 2;
      flashPool.position.set(2.95, 0.045, 0.9);
      scene.add(flashPool);

      // Sculpted character rim & subtle face/coat key so silhouette & face stay crisp
      const charFill = new THREE.PointLight(0xdce8f4, 2.6, 6.5, 1.6);
      charFill.position.set(0.35, 1.85, 4.1);
      const charRim = new THREE.PointLight(spec.secondaryHex, 3.8, 7.5, 1.5);
      charRim.position.set(2.85, 2.25, 0.45);
      scene.add(charFill, charRim);

      // Layered drifting valley mist wisps between forest ridges
      const mistTex = trackTex(createMistWispTexture());
      const mistSprites: Array<{ sp: THREE.Sprite; baseX: number; speed: number; phase: number }> = [];
      const mistCount = softGl ? 6 : 12;
      for (let i = 0; i < mistCount; i++) {
        const mat = trackMat(
          new THREE.SpriteMaterial({
            map: mistTex,
            color: spec.moonScatterHex,
            transparent: true,
            opacity: 0.22 + (i % 3) * 0.07,
            depthWrite: false,
          })
        );
        const sp = new THREE.Sprite(mat);
        const bx = -12 + i * 3.1;
        sp.position.set(bx, 1.9 + (i % 3) * 1.15, -8 - (i % 4) * 7.2);
        sp.scale.set(16 + (i % 3) * 4.5, 4.8 + (i % 2) * 1.6, 1);
        scene.add(sp);
        mistSprites.push({ sp, baseX: bx, speed: 0.1 + (i % 3) * 0.05, phase: i * 1.3 });
      }

      // Restrained diagonal falling rain
      const rainCount = softGl ? 80 : isCinematic ? 220 : 150;
      const rainPositions = new Float32Array(rainCount * 6);
      for (let i = 0; i < rainCount; i++) {
        const rx = (rand() - 0.5) * 24;
        const ry = rand() * 14;
        const rz = 9 - rand() * 28;
        const idx = i * 6;
        rainPositions[idx] = rx;
        rainPositions[idx + 1] = ry;
        rainPositions[idx + 2] = rz;
        rainPositions[idx + 3] = rx - 0.05;
        rainPositions[idx + 4] = ry - 0.62;
        rainPositions[idx + 5] = rz;
      }
      const rainGeo = trackGeo(new THREE.BufferGeometry());
      rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
      const rainMat = trackMat(
        new THREE.LineBasicMaterial({
          color: 0xb7d2e8,
          transparent: true,
          opacity: spec.rainOpacity,
        })
      );
      scene.add(new THREE.LineSegments(rainGeo, rainMat));

      // Pointer parallax (subtle & smooth)
      const pointerTarget = { x: 0, y: 0 };
      const pointerCurrent = { x: 0, y: 0 };
      const onPointerMove = (e: PointerEvent) => {
        if (reducedMotionRef.current) return;
        pointerTarget.x = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
        pointerTarget.y = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      };
      window.addEventListener('pointermove', onPointerMove, { passive: true });

      const onResize = () => {
        if (!renderer || !host || disposed) return;
        const nw = Math.max(320, host.clientWidth || window.innerWidth || 1280);
        const nh = Math.max(240, host.clientHeight || window.innerHeight || 720);
        renderer.setSize(nw, nh, false);
        updateCameraFraming(nw, nh);
      };
      window.addEventListener('resize', onResize);

      // Sync flashlight SpotLight world transform once before compile
      rig.root.updateMatrixWorld(true);
      rig.flashlightBeamOrigin.getWorldPosition(_flashWorldPos);
      rig.flashlightBeamOrigin.getWorldDirection(_flashWorldDir);
      torchSpot.position.copy(_flashWorldPos);
      torchSpot.target.position.copy(_flashWorldPos).addScaledVector(_flashWorldDir, 6.5);
      torchSpot.target.position.y = Math.max(0.05, torchSpot.target.position.y);
      torchSpot.target.updateMatrixWorld();

      if (!softGl) {
        try {
          renderer.compile(scene, camera);
        } catch {
          // Ignore on partial drivers
        }
      }

      let elapsed = 0;
      let lastTs = performance.now();

      const drawFrame = (ts: number) => {
        if (disposed || !renderer) return;
        const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
        lastTs = ts;
        const isReduced = reducedMotionRef.current;
        const isFlashSafe = flashSafeRef.current;
        const locked = signalLockedRef.current;
        if (!isReduced) elapsed += dt;

        // Smooth camera parallax + subtle breathing drift
        pointerCurrent.x += (pointerTarget.x - pointerCurrent.x) * (isReduced ? 1 : 0.035);
        pointerCurrent.y += (pointerTarget.y - pointerCurrent.y) * (isReduced ? 1 : 0.035);
        _targetCamPos.set(
          baseCamPos.x + (isReduced ? 0 : Math.sin(elapsed * 0.2) * 0.18) + pointerCurrent.x * 0.34,
          baseCamPos.y + (isReduced ? 0 : Math.sin(elapsed * 0.15) * 0.06) - pointerCurrent.y * 0.14,
          baseCamPos.z
        );
        camera.position.copy(_targetCamPos);
        _targetLookAt.set(baseLookAt.x + pointerCurrent.x * 0.22, baseLookAt.y, baseLookAt.z);
        camera.lookAt(_targetLookAt);

        // Investigator idle breathing, subtle weight shift, scarf sway & occasional glance
        const breath = isReduced ? 0 : Math.sin(elapsed * 1.4);
        rig.torso.scale.set(1, 1 + breath * 0.014, 1 + breath * 0.01);
        rig.pelvis.position.x = isReduced ? 0 : Math.sin(elapsed * 0.45) * 0.018;
        rig.headGroup.rotation.y = isReduced ? 0.14 : 0.12 + Math.sin(elapsed * 0.38) * 0.14;
        rig.headGroup.rotation.x = isReduced ? -0.05 : -0.06 + Math.sin(elapsed * 0.28) * 0.05;
        rig.scarfSeg1.rotation.z = isReduced ? 0.14 : 0.14 + Math.sin(elapsed * 2.1) * 0.09;
        rig.scarfSeg2.rotation.z = isReduced ? 0.18 : 0.18 + Math.sin(elapsed * 2.1 - 0.65) * 0.13;
        rig.rightShoulder.rotation.y = isReduced ? 0.08 : 0.08 + Math.sin(elapsed * 0.5) * 0.06;

        // Keep localized SpotLight & ground bounce pool aligned with real flashlight barrel
        rig.root.updateMatrixWorld(true);
        rig.flashlightBeamOrigin.getWorldPosition(_flashWorldPos);
        rig.flashlightBeamOrigin.getWorldDirection(_flashWorldDir);
        torchSpot.position.copy(_flashWorldPos);
        torchSpot.target.position.copy(_flashWorldPos).addScaledVector(_flashWorldDir, 6.2);
        torchSpot.target.position.y = 0.05;
        torchSpot.target.updateMatrixWorld();
        flashPool.position.set(torchSpot.target.position.x * 0.72 + _flashWorldPos.x * 0.28, 0.045, torchSpot.target.position.z * 0.72 + _flashWorldPos.z * 0.28);
        beamMat.uniforms.uOpacity.value = locked ? 0.18 : 0.135;

        // Restrained tower beacon pulse (respects flashSensitivity)
        const pulse = isReduced
          ? 0.7
          : isFlashSafe
          ? 0.68 + Math.sin(elapsed * 1.1) * 0.14
          : 0.45 + Math.pow(0.5 + 0.5 * Math.sin(elapsed * 2.2), 2) * (locked ? 0.8 : 0.5);
        tower.beaconLight.intensity = pulse * 10;

        if (motifGroup) {
          motifGroup.rotation.y = isReduced ? 0 : Math.sin(elapsed * 0.3) * 0.18;
        }
        valleyRings.forEach((ring, i) => {
          const mat = ring.material as THREE.MeshBasicMaterial;
          const phase = isReduced ? 0.5 : 0.5 + 0.5 * Math.sin(elapsed * (0.9 + i * 0.25) - i * 0.8);
          mat.opacity = (locked ? 0.38 : 0.24) * (0.55 + phase * 0.45);
        });

        // Subtle animated foliage breeze, puddles, clouds, mist & rain
        if (!isReduced) {
          for (let i = 0; i < swayingPines.length; i++) {
            const p = swayingPines[i];
            p.canopyGroup.rotation.z = Math.sin(elapsed * 0.9 + p.phase) * p.amplitude;
          }
          for (let i = 0; i < puddleHandles.length; i++) {
            puddleHandles[i].update(elapsed, isReduced);
          }
          for (let i = 0; i < clouds.length; i++) {
            clouds[i].mesh.position.x = clouds[i].baseX + Math.sin(elapsed * clouds[i].speed) * 2.4;
          }
          for (let i = 0; i < mistSprites.length; i++) {
            const m = mistSprites[i];
            m.sp.position.x = m.baseX + Math.sin(elapsed * m.speed + m.phase) * 2.8;
          }
          const posAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;
          for (let i = 0; i < rainCount; i++) {
            const idx = i * 6;
            const fall = dt * 13.0;
            arr[idx + 1] -= fall;
            arr[idx + 4] -= fall;
            arr[idx] -= dt * 0.9;
            arr[idx + 3] -= dt * 0.9;
            if (arr[idx + 1] < -0.2) {
              arr[idx] = (rand() - 0.5) * 24;
              arr[idx + 1] = 14;
              arr[idx + 3] = arr[idx] - 0.05;
              arr[idx + 4] = 13.38;
            }
          }
          posAttr.needsUpdate = true;
        }

        renderer.render(scene, camera);

        if (isReduced) return;
        if (softGl) {
          softTimerId = window.setTimeout(() => {
            if (!disposed) rafId = window.requestAnimationFrame(drawFrame);
          }, 120);
        } else {
          rafId = window.requestAnimationFrame(drawFrame);
        }
      };

      drawFrame(performance.now());
      setWebglReady(true);
      setFallbackActive(false);

      return () => {
        disposed = true;
        window.cancelAnimationFrame(rafId);
        if (softTimerId !== null) window.clearTimeout(softTimerId);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('resize', onResize);
        renderer?.domElement.removeEventListener('webglcontextlost', handleContextLost);
        const disposedPropGeos = new Set<THREE.BufferGeometry>();
        envPropsGroup.traverse((obj) => {
          if (obj instanceof THREE.Mesh && obj.geometry && !disposedPropGeos.has(obj.geometry)) {
            disposedPropGeos.add(obj.geometry);
            obj.geometry.dispose();
          }
        });
        rig.geometriesToDispose.forEach((g) => g.dispose());
        rig.materialsToDispose.forEach((m) => m.dispose());
        bicycle.dispose();
        tracker.dispose();
        mats.dispose();
        envResult.dispose();
        disposableGeos.forEach((g) => g.dispose());
        disposableMats.forEach((m) => m.dispose());
        disposableTex.forEach((t) => t.dispose());
        renderer?.dispose();
      };
    } catch {
      setFallbackActive(true);
      setWebglReady(false);
      renderer?.dispose();
      return undefined;
    }
  }, [spec, graphicsPreset, useStaticOnly, reducedMotion]);

  const fallbackImg = isPortrait ? keyArtPortrait : keyArtLandscape;

  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden bg-[#0a1624] ${className}`}
      aria-hidden="true"
    >
      {/* Original high-craft promotional key art fallback (instant paint / Performance preset / no-WebGL) */}
      <img
        src={fallbackImg}
        alt=""
        className={`h-full w-full object-cover transition-opacity duration-700 ${
          isPortrait ? 'object-[50%_58%]' : 'object-[65%_50%]'
        } ${webglReady && !fallbackActive ? 'opacity-0' : 'opacity-100'} ${
          reducedMotion ? '' : 'title-living-drift'
        }`}
      />

      {/* Live art-directed 3D Blackwood environment */}
      {!useStaticOnly && !fallbackActive && (
        <div
          ref={hostRef}
          className={`absolute inset-0 transition-opacity duration-700 ${
            webglReady ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}

      {/* Restrained directional scrim keeping left navigation razor-legible while leaving the 3D scene vivid & bright */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#050a12]/82 via-[#060d18]/36 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#050a12]/72 via-transparent to-[#050a12]/38" />
    </div>
  );
}
