import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GraphicsPreset, YearKey } from '../../types/game';
import { isSoftwareWebGL } from '../../utils/webglLifecycle';
import {
  createNoirEnvironmentMap,
  getGraphicsRenderSpec,
  resolveLightingProfile,
} from '../../assets/3d/lighting/lightingDirector3D';
import { createAAAPostPipeline, type AAAPostPipeline } from '../../assets/3d/lighting/aaaPostPipeline';
import { createNoirMaterialLibrary } from '../../assets/3d/materials/noirMaterials';
import { buildCharacterRig3D } from '../../assets/3d/characters/characterRig';
import { buildDanielBicycle3D } from '../../assets/3d/equipment/investigationEquipment3D';
import {
  createGroundLightPoolMaterial,
  createIrregularPuddleGeometry,
  createVolumetricShaftMaterial,
} from '../../assets/3d/geometry/chamferedGeometry';
import { buildPuddleRipple3D } from '../../assets/3d/environments/livingWorld3D';
import { SceneBuilderTracker } from '../../assets/3d/environments/roomProps3D';

export interface RealtimeMenuThemeSpec {
  id: 's1' | 's2' | 's3' | 'cycle2';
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
  secondaryHex: number;
  accentHex: number;
  beaconHex: number;
  anomalyHex: number;
  exposure: number;
  showIndustrial: boolean;
  showMonoliths: boolean;
  showTriangleMotif: boolean;
  showValleyRings: boolean;
}

export interface BlackwoodRealtime3DProps {
  spec: RealtimeMenuThemeSpec;
  graphicsPreset: GraphicsPreset;
  reducedMotion: boolean;
  flashSensitivity: boolean;
  signalLocked: boolean;
  onReady: () => void;
  onFallback: () => void;
}

// Module-scope scratch math helpers (zero GC inside animation tick)
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _flashWorldDir = new THREE.Vector3();
const _flashWorldPos = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();
const _up = new THREE.Vector3(0, 1, 0);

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
    g.addColorStop(0, 'rgba(180,214,232,0.24)');
    g.addColorStop(0.45, 'rgba(116,162,188,0.12)');
    g.addColorStop(1, 'rgba(30,52,72,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 96);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/** Atmospheric twilight sky dome with soft valley scattering (no flat grey moon disc). */
function createAtmosphericSkyDome(spec: RealtimeMenuThemeSpec): THREE.Mesh {
  const geo = new THREE.SphereGeometry(92, 20, 14);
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
        float valleyBand = exp(-pow((vDir.y - 0.08) * 6.0, 2.0)) * 0.24;
        col += uGlow * valleyBand;
        float mDot = max(0.0, dot(normalize(vDir), uMoonDir));
        col += uGlow * (pow(mDot, 6.0) * 0.26 + pow(mDot, 48.0) * 0.24);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  return new THREE.Mesh(geo, mat);
}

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

function buildFacetedRoadRibbon(
  curve: THREE.CatmullRomCurve3,
  width: number,
  segments: number,
  seed = 1986
): { roadGeo: THREE.BufferGeometry; linesGeo: THREE.BufferGeometry } {
  const across = 5;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const linePos: number[] = [];
  const lineIdx: number[] = [];

  let s = seed;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const right = new THREE.Vector3();

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const pt = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    right.crossVectors(tangent, _up).normalize();
    const w = width * (1 - t * 0.14);

    for (let j = 0; j <= across; j++) {
      const f = j / across - 0.5;
      const crown = (1 - Math.abs(f * 2)) * 0.05;
      const jitterY = j > 0 && j < across ? (rand() - 0.5) * 0.028 : 0;
      positions.push(pt.x + right.x * (f * w), pt.y + crown + jitterY, pt.z + right.z * (f * w));
      uvs.push(j / across, t * 14);
    }

    const inner = 0.455 * w;
    const outer = 0.485 * w;
    // Left + right shoulder lines packed into a single merged draw call
    linePos.push(
      pt.x - right.x * outer, pt.y + 0.04, pt.z - right.z * outer,
      pt.x - right.x * inner, pt.y + 0.04, pt.z - right.z * inner,
      pt.x + right.x * inner, pt.y + 0.04, pt.z + right.z * inner,
      pt.x + right.x * outer, pt.y + 0.04, pt.z + right.z * outer
    );

    if (i < segments) {
      for (let j = 0; j < across; j++) {
        const a = i * (across + 1) + j;
        indices.push(a, a + across + 1, a + 1, a + 1, a + across + 1, a + across + 2);
      }
      const li = i * 4;
      lineIdx.push(li, li + 4, li + 1, li + 1, li + 4, li + 5);
      lineIdx.push(li + 2, li + 6, li + 3, li + 3, li + 6, li + 7);
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  roadGeo.setIndex(indices);
  const nonIndexedRoad = roadGeo.toNonIndexed();
  roadGeo.dispose();
  nonIndexedRoad.computeVertexNormals();

  const linesGeo = new THREE.BufferGeometry();
  linesGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePos, 3));
  linesGeo.setIndex(lineIdx);
  linesGeo.computeVertexNormals();

  return { roadGeo: nonIndexedRoad, linesGeo };
}

function buildValleyTerrain(
  curve: THREE.CatmullRomCurve3,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  seed = 42
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(118, 86, 28, 24);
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

    const tApprox = Math.max(0, Math.min(1, (12.5 - z) / 51.5));
    const roadX = curve.getPointAt(tApprox).x;
    const dist = Math.abs(x - roadX);

    let y = -0.05;
    if (dist > 3.6) {
      const slope = Math.min(1.0, (dist - 3.6) / 30);
      y =
        Math.pow(slope, 1.38) * 14.5 +
        Math.sin(x * 0.14 + z * 0.08) * 1.45 +
        Math.cos(z * 0.16 - x * 0.07) * 0.9 +
        (rand() - 0.5) * 0.45;
    }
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

/** Merges multiple geometries into one single draw call, safely disposing inputs. */
function mergeAndDispose(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed = parts.map((g) => {
    const out = g.index ? g.toNonIndexed() : g;
    if (out !== g) g.dispose();
    if (!out.getAttribute('normal')) out.computeVertexNormals();
    // Normalize UV presence across all parts so mergeGeometries never fails
    if (out.getAttribute('uv')) out.deleteAttribute('uv');
    return out;
  });
  const merged = mergeGeometries(nonIndexed, false);
  nonIndexed.forEach((g) => g.dispose());
  if (!merged) {
    throw new Error('Failed to merge procedural geometries');
  }
  return merged;
}

/** Tapered steel lattice radio tower merged into ONLY 2 strut meshes + 1 beacon mesh. */
function buildMergedLatticeRadioTower(
  steelMat: THREE.Material,
  darkSteelMat: THREE.Material,
  beaconHex: number,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
): { group: THREE.Group; beaconLight: THREE.PointLight } {
  const group = new THREE.Group();
  const totalH = 22.5;
  const baseHalf = 2.15;
  const topHalf = 0.28;
  const bays = 7;

  const legPosAt = (frac: number, sx: number, sz: number) => {
    const half = baseHalf + (topHalf - baseHalf) * Math.pow(frac, 0.85);
    return new THREE.Vector3(sx * half, frac * totalH, sz * half);
  };

  const primaryParts: THREE.BufferGeometry[] = [];
  const secondaryParts: THREE.BufferGeometry[] = [];
  const q = new THREE.Quaternion();
  const m4 = new THREE.Matrix4();
  const dir = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);

  const pushStrut = (target: THREE.BufferGeometry[], a: THREE.Vector3, b: THREE.Vector3, radius: number) => {
    dir.subVectors(b, a);
    const len = dir.length();
    if (len < 0.01) return;
    const g = new THREE.CylinderGeometry(radius, radius, len, 4);
    mid.copy(a).addScaledVector(dir, 0.5);
    q.setFromUnitVectors(_up, dir.normalize());
    m4.compose(mid, q, one);
    g.applyMatrix4(m4);
    target.push(g);
  };

  const corners: Array<[number, number]> = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  corners.forEach(([sx, sz]) => {
    pushStrut(primaryParts, legPosAt(0, sx, sz), legPosAt(1, sx, sz), 0.11);
  });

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
      pushStrut(primaryParts, p10, p11, 0.055);
      pushStrut(secondaryParts, p00, p11, 0.042);
      pushStrut(secondaryParts, p01, p10, 0.042);
    }
  }

  // Relay dish & top spire packed into primary steel mesh
  const dishGeo = new THREE.CylinderGeometry(0.55, 0.16, 0.3, 8);
  dishGeo.rotateZ(Math.PI / 2);
  dishGeo.translate(0.92, totalH * 0.68, 0.2);
  primaryParts.push(dishGeo);

  const spireGeo = new THREE.CylinderGeometry(0.035, 0.08, 3.2, 6);
  spireGeo.translate(0, totalH + 1.6, 0);
  primaryParts.push(spireGeo);

  // Side sector panel antennas packed into dark steel mesh
  [-0.58, 0.58].forEach((px, idx) => {
    const p = new THREE.BoxGeometry(0.18, 1.85, 0.42);
    p.translate(px, totalH * (0.82 - idx * 0.07), idx === 0 ? 0.35 : -0.35);
    secondaryParts.push(p);
  });

  group.add(new THREE.Mesh(trackGeo(mergeAndDispose(primaryParts)), steelMat));
  group.add(new THREE.Mesh(trackGeo(mergeAndDispose(secondaryParts)), darkSteelMat));

  const beaconGeo = trackGeo(new THREE.SphereGeometry(0.22, 8, 8));
  const beaconMat = trackMat(new THREE.MeshBasicMaterial({ color: beaconHex }));
  const beacon = new THREE.Mesh(beaconGeo, beaconMat);
  beacon.position.y = totalH + 3.28;
  group.add(beacon);

  const beaconLight = new THREE.PointLight(beaconHex, 7.5, 18, 1.6);
  beaconLight.position.y = totalH + 3.28;
  group.add(beaconLight);

  return { group, beaconLight };
}

/** Curved rusted highway guardrail merged into ONLY 2 draw calls (posts + rails). */
function buildMergedGuardrail(
  curve: THREE.CatmullRomCurve3,
  railMat: THREE.Material,
  postMat: THREE.Material,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const group = new THREE.Group();
  const right = new THREE.Vector3();
  const posts = 13;
  const pts: THREE.Vector3[] = [];
  const postParts: THREE.BufferGeometry[] = [];
  const railParts: THREE.BufferGeometry[] = [];
  const tmpObj = new THREE.Object3D();

  for (let i = 0; i <= posts; i++) {
    const t = 0.06 + (i / posts) * 0.52;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    right.crossVectors(tan, _up).normalize();
    const wx = p.x - right.x * 2.55;
    const wz = p.z - right.z * 2.55;
    pts.push(new THREE.Vector3(wx, 0.72, wz));

    const postGeo = new THREE.BoxGeometry(0.14, 0.92, 0.14);
    tmpObj.position.set(wx, 0.44, wz);
    tmpObj.rotation.set(0, Math.atan2(tan.x, tan.z), 0);
    tmpObj.scale.set(1, 1, 1);
    tmpObj.updateMatrix();
    postGeo.applyMatrix4(tmpObj.matrix);
    postParts.push(postGeo);
  }

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const len = a.distanceTo(b) + 0.08;
    const g = new THREE.BoxGeometry(0.1, 0.28, len);
    tmpObj.position.copy(a).lerp(b, 0.5);
    tmpObj.lookAt(b);
    tmpObj.scale.set(1, 1, 1);
    tmpObj.updateMatrix();
    g.applyMatrix4(tmpObj.matrix);
    railParts.push(g);
  }

  const postsMesh = new THREE.Mesh(trackGeo(mergeAndDispose(postParts)), postMat);
  postsMesh.receiveShadow = true;
  const railsMesh = new THREE.Mesh(trackGeo(mergeAndDispose(railParts)), railMat);
  railsMesh.receiveShadow = true;
  group.add(postsMesh, railsMesh);
  return group;
}

/**
 * Lazy-Loaded Optimized Real-Time 3D Blackwood Scene (Cinematic Mode Only)
 * - Uses THREE.InstancedMesh for entire pine forest, rocks & grass (~5 draw calls vs ~600!)
 * - Merges steel lattice tower struts (2 draw calls vs 88) & guardrail (2 vs 27)
 * - 5 focused lights (down from 9), tight shadow bounds, visibility + idle pause
 */
export function BlackwoodRealtime3D({
  spec,
  graphicsPreset,
  reducedMotion,
  flashSensitivity,
  signalLocked,
  onReady,
  onFallback,
}: BlackwoodRealtime3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const signalLockedRef = useRef(signalLocked);
  signalLockedRef.current = signalLocked;
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;
  const flashSafeRef = useRef(flashSensitivity);
  flashSafeRef.current = flashSensitivity;
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const onFallbackRef = useRef(onFallback);
  onFallbackRef.current = onFallback;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let disposed = false;
    let rafId = 0;
    let softTimerId: number | null = null;
    let isTabHidden = typeof document !== 'undefined' ? document.hidden : false;
    let lastActivityMs = performance.now();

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
      const renderSpec = getGraphicsRenderSpec(graphicsPreset, softGl);
      const isCinematic = renderSpec.preset === 'cinematic';
      const width = Math.max(320, host.clientWidth || window.innerWidth || 1280);
      const height = Math.max(240, host.clientHeight || window.innerHeight || 720);

      renderer = new THREE.WebGLRenderer({
        antialias: !softGl,
        alpha: false,
        powerPreference: softGl ? 'default' : 'high-performance',
      });
      renderer.setPixelRatio(
        Math.min(window.devicePixelRatio || 1, isCinematic ? 1.75 : softGl ? 1.0 : 1.25)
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
        onFallbackRef.current();
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(spec.skyHorizon);
      scene.fog = new THREE.FogExp2(spec.fogHex, spec.fogDensity);

      const camera = new THREE.PerspectiveCamera(42, width / height, 0.3, 140);
      const baseCamPos = new THREE.Vector3();
      const baseLookAt = new THREE.Vector3();

      const updateCameraFraming = (w: number, h: number) => {
        const aspect = w / Math.max(1, h);
        if (aspect < 0.85) {
          camera.fov = 50;
          baseCamPos.set(1.25, 1.95, 9.8);
          baseLookAt.set(2.4, 3.8, -14.0);
        } else if (h < 460 && w > h) {
          camera.fov = 44;
          baseCamPos.set(-1.35, 1.78, 8.8);
          baseLookAt.set(2.55, 2.0, -11.5);
        } else if (aspect >= 2.05) {
          camera.fov = 40;
          baseCamPos.set(-1.25, 1.92, 9.1);
          baseLookAt.set(2.5, 2.05, -13.5);
        } else {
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

      // Sky dome + subtle stars + clouds (merged/instanced)
      const skyDome = createAtmosphericSkyDome(spec);
      trackGeo(skyDome.geometry);
      trackMat(skyDome.material as THREE.Material);
      scene.add(skyDome);

      let sSeed = 1986;
      const rand = () => {
        sSeed = (sSeed * 1664525 + 1013904223) >>> 0;
        return sSeed / 4294967296;
      };

      const starCount = softGl ? 40 : 85;
      const starPositions = new Float32Array(starCount * 3);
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
      scene.add(
        new THREE.Points(
          starGeo,
          trackMat(new THREE.PointsMaterial({ color: 0xdcebf7, size: 0.42, transparent: true, opacity: 0.5, fog: false }))
        )
      );

      // Instanced sculpted low-poly clouds (1 draw call)
      const cloudMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: spec.id === 's2' ? 0x3b3d47 : 0x263f54,
          roughness: 0.95,
          metalness: 0.0,
          flatShading: true,
          transparent: true,
          opacity: 0.68,
          fog: false,
        })
      );
      const cloudSpecs = [
        { x: -16, y: 15.5, z: -48, sx: 6.5, sy: 1.4, sz: 3.2 },
        { x: 18, y: 17.0, z: -50, sx: 7.2, sy: 1.5, sz: 3.4 },
        { x: 3, y: 18.8, z: -54, sx: 5.8, sy: 1.15, sz: 2.8 },
      ];
      const cloudsMesh = new THREE.InstancedMesh(trackGeo(new THREE.DodecahedronGeometry(1.0, 0)), cloudMat, cloudSpecs.length);
      cloudSpecs.forEach((cs, i) => {
        _dummy.position.set(cs.x, cs.y, cs.z);
        _dummy.rotation.set(0, i * 0.6, 0);
        _dummy.scale.set(cs.sx, cs.sy, cs.sz);
        _dummy.updateMatrix();
        cloudsMesh.setMatrixAt(i, _dummy.matrix);
      });
      cloudsMesh.instanceMatrix.needsUpdate = true;
      cloudsMesh.frustumCulled = false;
      scene.add(cloudsMesh);

      // Shared Noir Lighting Director & IBL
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

      // Focused 5-light cinematic rig (down from 9 dynamic lights)
      scene.add(new THREE.HemisphereLight(spec.hemiSkyHex, spec.hemiGroundHex, 1.32));

      const moonLight = new THREE.DirectionalLight(spec.keyHex, 2.05);
      moonLight.position.set(9, 15, -18);
      if (renderer.shadowMap.enabled) {
        moonLight.castShadow = true;
        moonLight.shadow.mapSize.set(isCinematic ? 1024 : 512, isCinematic ? 1024 : 512);
        moonLight.shadow.camera.near = 2;
        moonLight.shadow.camera.far = 36;
        moonLight.shadow.camera.left = -10;
        moonLight.shadow.camera.right = 12;
        moonLight.shadow.camera.top = 10;
        moonLight.shadow.camera.bottom = -10;
        moonLight.shadow.bias = -0.0005;
        moonLight.shadow.normalBias = 0.025;
      }
      scene.add(moonLight);

      const mats = createNoirMaterialLibrary(spec.era, isCinematic ? 4 : 2, {
        allowTransmission: false,
        envIntensityScale: 1.25,
      });

      const valleyMat = trackMat(mats.grass.clone());
      valleyMat.color.setHex(spec.groundHex);
      valleyMat.roughness = 0.9;
      valleyMat.envMapIntensity = 0.72;

      const roadCurve = buildWindingRoadCurve();
      const valleyMesh = new THREE.Mesh(buildValleyTerrain(roadCurve, trackGeo), valleyMat);
      valleyMesh.receiveShadow = true;
      scene.add(valleyMesh);

      const { roadGeo, linesGeo } = buildFacetedRoadRibbon(roadCurve, 4.9, 32);
      trackGeo(roadGeo);
      trackGeo(linesGeo);
      const wetRoadMat = trackMat(mats.wetAsphalt.clone());
      wetRoadMat.color.setHex(spec.id === 's2' ? 0x26313d : 0x233344);
      wetRoadMat.roughness = 0.32;
      wetRoadMat.metalness = 0.22;
      wetRoadMat.envMapIntensity = 1.45;
      const roadMesh = new THREE.Mesh(roadGeo, wetRoadMat);
      roadMesh.receiveShadow = true;
      scene.add(roadMesh);
      scene.add(
        new THREE.Mesh(
          linesGeo,
          trackMat(new THREE.MeshStandardMaterial({ color: 0xb2c0ce, roughness: 0.56, metalness: 0.08, transparent: true, opacity: 0.62 }))
        )
      );

      // Merged curved guardrail using normal/roughness-mapped rusted metal & weathered timber (2 draw calls)
      const railMetalMat = trackMat(mats.rustedMetal.clone());
      railMetalMat.color.setHex(0x7c5844);
      const railPostMat = trackMat(mats.oldTimber.clone());
      railPostMat.color.setHex(0x4a3d33);
      scene.add(buildMergedGuardrail(roadCurve, railMetalMat, railPostMat, trackGeo));

      // Shared AAA HDR Post-Processing Pipeline (HalfFloat HDR + MSAA + selective bloom + ACES + SMAA + subtle grain/vignette)
      const postPipeline: AAAPostPipeline = createAAAPostPipeline(renderer, scene, camera, {
        width,
        height,
        grade: baseProfile.grade,
        renderSpec,
        reducedMotion: reducedMotionRef.current,
        flashSensitivity: flashSafeRef.current,
      });

      // INSTANCED multi-tiered pine forest (5 draw calls total for ~90 trees vs ~550!)
      const pineTransforms: Array<{ x: number; y: number; z: number; scale: number; rotY: number; tint: number }> = [];
      const addPineData = (x: number, z: number, scale: number) => {
        const tApprox = Math.max(0, Math.min(1, (12.5 - z) / 51.5));
        const roadX = roadCurve.getPointAt(tApprox).x;
        const dist = Math.abs(x - roadX);
        if (dist < 3.65) return;
        const slope = Math.min(1.0, Math.max(0, (dist - 3.6) / 30));
        let y = Math.pow(slope, 1.38) * 14.5 + Math.sin(x * 0.14 + z * 0.08) * 1.45 - 0.35;
        if (z < -30) {
          const farT = Math.min(1, (-30 - z) / 28);
          y += farT * farT * (11 + Math.sin(x * 0.11) * 3.8);
        }
        pineTransforms.push({ x, y: Math.max(-0.2, y), z, scale, rotY: rand() * Math.PI * 2, tint: 0.85 + rand() * 0.3 });
      };
      [
        [-4.2, 5.2, 1.35],
        [-5.8, 2.0, 1.55],
        [-3.9, -1.6, 1.25],
        [4.8, 4.6, 1.45],
        [6.6, 1.2, 1.6],
        [6.2, -3.5, 1.4],
      ].forEach(([x, z, sc]) => addPineData(x, z, sc));

      const forestTotal = softGl ? 46 : 86;
      for (let i = 0; i < forestTotal; i++) {
        const z = 4 - Math.pow(rand(), 0.78) * 44;
        const side = i % 2 === 0 ? -1 : 1;
        const tApprox = Math.max(0, Math.min(1, (12.5 - z) / 51.5));
        const roadX = roadCurve.getPointAt(tApprox).x;
        const spread = 4.2 + Math.pow(rand(), 0.9) * (z < -20 ? 28 : 19);
        addPineData(roadX + side * spread, z, 0.85 + rand() * 0.9 + (z < -24 ? 0.35 : 0));
      }

      const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.18, 1.6, 6));
      trunkGeo.translate(0, 0.8, 0);
      const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2c22, roughness: 0.92, metalness: 0.04, flatShading: true }));
      const canopyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x203f38, roughness: 0.86, metalness: 0.04, flatShading: true }));

      const instTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, pineTransforms.length);
      const tierSpecs = [
        { r: 1.45, h: 1.9, y: 1.85 },
        { r: 1.15, h: 1.75, y: 2.95 },
        { r: 0.82, h: 1.6, y: 3.95 },
      ];
      const instTiers = tierSpecs.map((ts) => {
        const g = trackGeo(new THREE.ConeGeometry(ts.r, ts.h, 7));
        g.translate(0, ts.y, 0);
        return new THREE.InstancedMesh(g, canopyMat, pineTransforms.length);
      });

      pineTransforms.forEach((p, idx) => {
        _dummy.position.set(p.x, p.y, p.z);
        _dummy.rotation.set(0, p.rotY, 0);
        _dummy.scale.set(p.scale * (0.94 + (idx % 3) * 0.06), p.scale, p.scale * (0.94 + (idx % 3) * 0.06));
        _dummy.updateMatrix();
        instTrunks.setMatrixAt(idx, _dummy.matrix);
        _tmpColor.setHex(0x1f3d37).multiplyScalar(p.tint);
        instTiers.forEach((mesh, ti) => {
          mesh.setMatrixAt(idx, _dummy.matrix);
          mesh.setColorAt(idx, ti === 2 ? _tmpColor.clone().offsetHSL(0, 0, 0.04) : _tmpColor);
        });
      });
      instTrunks.instanceMatrix.needsUpdate = true;
      instTrunks.computeBoundingSphere();
      scene.add(instTrunks);
      instTiers.forEach((mesh) => {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        mesh.computeBoundingSphere();
        scene.add(mesh);
      });

      // Merged tapered steel lattice radio tower (3 draw calls total vs 93!)
      const tower = buildMergedLatticeRadioTower(
        trackMat(new THREE.MeshStandardMaterial({ color: spec.id === 's2' ? 0x454c57 : 0x42576b, roughness: 0.48, metalness: 0.65, flatShading: true })),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x263440, roughness: 0.6, metalness: 0.55, flatShading: true })),
        spec.beaconHex,
        trackGeo,
        trackMat
      );
      tower.group.position.set(9.4, 2.2, -31.5);
      tower.group.rotation.y = -0.35;
      scene.add(tower.group);

      // Subtle valley rings & optional era landmarks
      const valleyRings: THREE.Mesh[] = [];
      if (spec.showValleyRings) {
        [3.1, 4.4, 5.8].forEach((r, i) => {
          const ringMat = trackMat(
            new THREE.MeshBasicMaterial({
              color: i === 1 ? spec.accentHex : spec.anomalyHex,
              transparent: true,
              opacity: 0.24 - i * 0.04,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          );
          const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(r, 0.032, 6, 48)), ringMat);
          ring.rotation.x = Math.PI / 2 - 0.14;
          ring.position.set(9.4, 21.5 + i * 0.28, -31.5);
          scene.add(ring);
          valleyRings.push(ring);
        });
      }

      let motifGroup: THREE.Group | null = null;
      if (spec.showTriangleMotif) {
        motifGroup = new THREE.Group();
        motifGroup.position.set(9.4, 26.8, -31.5);
        const mMat = trackMat(new THREE.MeshBasicMaterial({ color: spec.accentHex, transparent: true, opacity: 0.78 }));
        const mRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.75, 0.06, 6, 36)), mMat);
        const mTri = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.65, 0.06, 6, 3)), mMat);
        mTri.rotation.z = Math.PI / 2;
        motifGroup.add(mRing, mTri);
        scene.add(motifGroup);
      }

      if (spec.showIndustrial) {
        const indMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b444e, roughness: 0.78, metalness: 0.42, flatShading: true }));
        const shed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 2.3, 2.6)), indMat);
        shed.position.set(-2.4, 1.15, -14.5);
        scene.add(shed);
      }

      if (spec.showMonoliths) {
        const monoMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x101d28, roughness: 0.25, metalness: 0.8, flatShading: true }));
        [{ x: 1.5, z: -26, h: 7.4 }, { x: 12.2, z: -25, h: 6.2 }].forEach((mp) => {
          const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, mp.h, 0.52)), monoMat);
          m.position.set(mp.x, mp.h * 0.5, mp.z);
          scene.add(m);
        });
      }

      // Instanced roadside rocks & grass tufts (2 draw calls total vs 18!)
      const rockSpots = [[-2.2, 6.2, 1.2], [3.3, 5.4, 1.1], [4.1, 2.2, 1.5], [-2.6, 1.8, 0.95]];
      const instRocks = new THREE.InstancedMesh(
        trackGeo(new THREE.DodecahedronGeometry(0.36, 0)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x3d4c54, roughness: 0.9, metalness: 0.08, flatShading: true })),
        rockSpots.length
      );
      rockSpots.forEach(([rx, rz, sc], i) => {
        _dummy.position.set(rx, 0.14 * sc, rz);
        _dummy.rotation.set(i * 0.4, i * 1.1, 0);
        _dummy.scale.set(sc * 1.2, sc * 0.72, sc);
        _dummy.updateMatrix();
        instRocks.setMatrixAt(i, _dummy.matrix);
      });
      instRocks.instanceMatrix.needsUpdate = true;
      instRocks.computeBoundingSphere();
      scene.add(instRocks);

      // Vintage bicycle leaning against guardrail + subtle warm dynamo lamp
      const bicycle = buildDanielBicycle3D(mats, false);
      bicycle.group.position.set(-1.35, 0.03, 3.25);
      bicycle.group.rotation.set(-0.14, 0.46, 0.06);
      bicycle.group.scale.setScalar(0.92);
      scene.add(bicycle.group);

      const bikeLampLight = new THREE.PointLight(0xffb85c, 4.0, 6.0, 1.7);
      bikeLampLight.position.set(-0.82, 0.95, 2.95);
      scene.add(bikeLampLight);

      const bikePool = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(3.2, 3.2)),
        trackMat(createGroundLightPoolMaterial(0xffb85c, 0.24))
      );
      bikePool.rotation.x = -Math.PI / 2;
      bikePool.position.set(-0.75, 0.04, 2.75);
      scene.add(bikePool);

      // Organic wet puddles with animated raindrop ripples
      const puddleHandles: Array<ReturnType<typeof buildPuddleRipple3D>> = [];
      [
        { x: 1.65, z: 4.5, r: 0.72, seed: 1 },
        { x: 2.55, z: 0.8, r: 0.95, seed: 2 },
        { x: 0.85, z: -0.9, r: 0.65, seed: 3 },
      ].forEach((pd) => {
        const pMesh = new THREE.Mesh(
          trackGeo(createIrregularPuddleGeometry(pd.seed * 31, pd.r, pd.r * 0.72)),
          trackMat(new THREE.MeshStandardMaterial({ color: 0x10202b, roughness: 0.06, metalness: 0.52, transparent: true, opacity: 0.76 }))
        );
        pMesh.position.set(pd.x, 0.036, pd.z);
        pMesh.receiveShadow = true;
        scene.add(pMesh);

        const ripple = buildPuddleRipple3D(tracker, pd.r * 0.82, spec.secondaryHex, pd.seed);
        ripple.group.position.set(pd.x, 0.04, pd.z);
        scene.add(ripple.group);
        puddleHandles.push(ripple);
      });

      // Upgraded Investigator Showcase (three-quarter profile, unobstructed!)
      const shadowTex = trackTex(createContactShadowTexture());
      const rig = buildCharacterRig3D('investigator', spec.era, mats, shadowTex, {
        quality: softGl ? 'performance' : 'balanced',
        castShadow: renderer.shadowMap.enabled,
      });
      rig.root.position.set(1.05, 0.03, 2.35);
      rig.root.rotation.y = 1.92;
      rig.flashlightProp.visible = true;
      rig.radioProp.visible = true;
      rig.rightShoulder.rotation.set(-0.78, 0.08, -0.05);
      rig.rightElbow.rotation.set(-0.34, 0, 0);
      rig.leftShoulder.rotation.set(-0.98, -0.22, 0.14);
      rig.leftElbow.rotation.set(-1.12, 0, 0);
      scene.add(rig.root);

      const torchSpot = new THREE.SpotLight(0xffcf82, 18.0, 15.0, Math.PI * 0.21, 0.76, 1.45);
      scene.add(torchSpot, torchSpot.target);

      const beamGeo = trackGeo(new THREE.CylinderGeometry(0.06, 1.38, 6.4, 18, 1, true));
      beamGeo.translate(0, -3.2, 0);
      beamGeo.rotateX(Math.PI / 2);
      const beamMat = trackMat(createVolumetricShaftMaterial(0xffd082, 0.14));
      rig.flashlightBeamOrigin.add(new THREE.Mesh(beamGeo, beamMat));

      const flashPool = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(4.2, 3.2)),
        trackMat(createGroundLightPoolMaterial(0xffc36c, 0.34))
      );
      flashPool.rotation.x = -Math.PI / 2;
      flashPool.position.set(2.95, 0.045, 0.9);
      scene.add(flashPool);

      // Gentle drifting valley mist wisps (reduced count to 6 lightweight sprites)
      const mistTex = trackTex(createMistWispTexture());
      const mistSprites: Array<{ sp: THREE.Sprite; baseX: number; speed: number; phase: number }> = [];
      for (let i = 0; i < 6; i++) {
        const sp = new THREE.Sprite(
          trackMat(new THREE.SpriteMaterial({ map: mistTex, color: spec.moonScatterHex, transparent: true, opacity: 0.24, depthWrite: false }))
        );
        const bx = -10 + i * 5.2;
        sp.position.set(bx, 2.0 + (i % 3) * 1.1, -10 - (i % 3) * 8.5);
        sp.scale.set(17 + (i % 2) * 5, 4.8 + (i % 2) * 1.5, 1);
        scene.add(sp);
        mistSprites.push({ sp, baseX: bx, speed: 0.09 + (i % 3) * 0.04, phase: i * 1.3 });
      }

      const pointerTarget = { x: 0, y: 0 };
      const pointerCurrent = { x: 0, y: 0 };
      let pausedForIdle = false;

      const markActive = () => {
        lastActivityMs = performance.now();
        if (pausedForIdle && !isTabHidden && !reducedMotionRef.current && !disposed) {
          pausedForIdle = false;
          lastTs = performance.now();
          scheduleNext();
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        markActive();
        if (reducedMotionRef.current) return;
        pointerTarget.x = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
        pointerTarget.y = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      };
      const onKeyWake = () => markActive();
      const onVisibility = () => {
        isTabHidden = document.hidden;
        if (!isTabHidden && !disposed && !reducedMotionRef.current) {
          markActive();
        }
      };
      const onResize = () => {
        if (!renderer || !host || disposed) return;
        const nw = Math.max(320, host.clientWidth || window.innerWidth || 1280);
        const nh = Math.max(240, host.clientHeight || window.innerHeight || 720);
        renderer.setSize(nw, nh, false);
        updateCameraFraming(nw, nh);
        postPipeline.resize(nw, nh);
      };

      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('keydown', onKeyWake, { passive: true });
      document.addEventListener('visibilitychange', onVisibility);
      window.addEventListener('resize', onResize);

      // Sync SpotLight before compile
      rig.root.updateMatrixWorld(true);
      rig.flashlightBeamOrigin.getWorldPosition(_flashWorldPos);
      rig.flashlightBeamOrigin.getWorldDirection(_flashWorldDir);
      torchSpot.position.copy(_flashWorldPos);
      torchSpot.target.position.copy(_flashWorldPos).addScaledVector(_flashWorldDir, 6.2);
      torchSpot.target.position.y = 0.05;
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
      let prevCamX = camera.position.x;
      let prevCamY = camera.position.y;

      const afterDraw = (cb: () => void) => {
        const gl = renderer?.getContext() as WebGL2RenderingContext | undefined;
        if (!gl || typeof gl.fenceSync !== 'function') {
          softTimerId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.ALREADY_SIGNALED;
          if (status === gl.UNSIGNALED) {
            softTimerId = window.setTimeout(poll, 6);
          } else {
            if (sync) gl.deleteSync(sync);
            softTimerId = window.setTimeout(cb, 80);
          }
        };
        softTimerId = window.setTimeout(poll, 6);
      };

      const scheduleNext = () => {
        if (disposed || isTabHidden || reducedMotionRef.current || pausedForIdle) return;
        if (softGl) {
          afterDraw(() => {
            if (!disposed) drawFrame(performance.now());
          });
        } else {
          rafId = window.requestAnimationFrame(drawFrame);
        }
      };

      const drawFrame = (ts: number) => {
        if (disposed || !renderer) return;
        if (isTabHidden) return;
        if (!reducedMotionRef.current && ts - lastActivityMs > 45_000) {
          pausedForIdle = true;
          return;
        }

        const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
        lastTs = ts;
        const isReduced = reducedMotionRef.current;
        const isFlashSafe = flashSafeRef.current;
        const locked = signalLockedRef.current;
        if (!isReduced) elapsed += dt;

        pointerCurrent.x += (pointerTarget.x - pointerCurrent.x) * (isReduced ? 1 : 0.035);
        pointerCurrent.y += (pointerTarget.y - pointerCurrent.y) * (isReduced ? 1 : 0.035);
        _targetCamPos.set(
          baseCamPos.x + (isReduced ? 0 : Math.sin(elapsed * 0.2) * 0.14) + pointerCurrent.x * 0.28,
          baseCamPos.y + (isReduced ? 0 : Math.sin(elapsed * 0.15) * 0.05) - pointerCurrent.y * 0.12,
          baseCamPos.z
        );
        camera.position.copy(_targetCamPos);
        _targetLookAt.set(baseLookAt.x + pointerCurrent.x * 0.18, baseLookAt.y, baseLookAt.z);
        camera.lookAt(_targetLookAt);

        const breath = isReduced ? 0 : Math.sin(elapsed * 1.4);
        rig.torso.scale.set(1, 1 + breath * 0.014, 1 + breath * 0.01);
        rig.pelvis.position.x = isReduced ? 0 : Math.sin(elapsed * 0.45) * 0.016;
        rig.headGroup.rotation.y = isReduced ? 0.14 : 0.12 + Math.sin(elapsed * 0.38) * 0.12;
        rig.scarfSeg1.rotation.z = isReduced ? 0.14 : 0.14 + Math.sin(elapsed * 2.1) * 0.08;
        rig.scarfSeg2.rotation.z = isReduced ? 0.18 : 0.18 + Math.sin(elapsed * 2.1 - 0.65) * 0.11;

        rig.root.updateMatrixWorld(true);
        rig.flashlightBeamOrigin.getWorldPosition(_flashWorldPos);
        rig.flashlightBeamOrigin.getWorldDirection(_flashWorldDir);
        torchSpot.position.copy(_flashWorldPos);
        torchSpot.target.position.copy(_flashWorldPos).addScaledVector(_flashWorldDir, 6.2);
        torchSpot.target.position.y = 0.05;
        torchSpot.target.updateMatrixWorld();
        flashPool.position.set(
          torchSpot.target.position.x * 0.72 + _flashWorldPos.x * 0.28,
          0.045,
          torchSpot.target.position.z * 0.72 + _flashWorldPos.z * 0.28
        );
        beamMat.uniforms.uOpacity.value = locked ? 0.18 : 0.135;

        const pulse = isReduced
          ? 0.7
          : isFlashSafe
          ? 0.68 + Math.sin(elapsed * 1.1) * 0.14
          : 0.48 + Math.pow(0.5 + 0.5 * Math.sin(elapsed * 2.2), 2) * (locked ? 0.75 : 0.48);
        tower.beaconLight.intensity = pulse * 10;

        if (motifGroup) motifGroup.rotation.y = isReduced ? 0 : Math.sin(elapsed * 0.3) * 0.16;
        valleyRings.forEach((ring, i) => {
          const mat = ring.material as THREE.MeshBasicMaterial;
          mat.opacity = (locked ? 0.36 : 0.22) * (0.55 + 0.45 * (0.5 + 0.5 * Math.sin(elapsed * (0.9 + i * 0.25) - i * 0.8)));
        });

        if (!isReduced) {
          for (let i = 0; i < puddleHandles.length; i++) {
            puddleHandles[i].update(elapsed, isReduced);
          }
          for (let i = 0; i < mistSprites.length; i++) {
            const m = mistSprites[i];
            m.sp.position.x = m.baseX + Math.sin(elapsed * m.speed + m.phase) * 2.6;
          }
        }

        const velX = isReduced ? 0 : (camera.position.x - prevCamX) * 0.035;
        const velY = isReduced ? 0 : -(camera.position.y - prevCamY) * 0.025;
        prevCamX = camera.position.x;
        prevCamY = camera.position.y;
        postPipeline.updateFrame({
          timeSec: isReduced ? 0 : elapsed,
          velocityX: velX,
          velocityY: velY,
          grade: baseProfile.grade,
          reducedMotion: isReduced,
          flashSensitivity: isFlashSafe,
          anomalyIntensity: spec.id === 's3' ? 0.35 : spec.id === 'cycle2' ? 0.18 : 0.0,
        });
        postPipeline.render();
        scheduleNext();
      };

      drawFrame(performance.now());
      onReadyRef.current();

      return () => {
        disposed = true;
        window.cancelAnimationFrame(rafId);
        if (softTimerId !== null) window.clearTimeout(softTimerId);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('keydown', onKeyWake);
        document.removeEventListener('visibilitychange', onVisibility);
        window.removeEventListener('resize', onResize);
        renderer?.domElement.removeEventListener('webglcontextlost', handleContextLost);
        rig.geometriesToDispose.forEach((g) => g.dispose());
        rig.materialsToDispose.forEach((m) => m.dispose());
        bicycle.dispose();
        tracker.dispose();
        mats.dispose();
        postPipeline.dispose();
        envResult.dispose();
        disposableGeos.forEach((g) => g.dispose());
        disposableMats.forEach((m) => m.dispose());
        disposableTex.forEach((t) => t.dispose());
        renderer?.dispose();
      };
    } catch {
      onFallbackRef.current();
      renderer?.dispose();
      return undefined;
    }
  }, [spec, graphicsPreset, reducedMotion]);

  return <div ref={hostRef} className="absolute inset-0" aria-hidden="true" />;
}
