import * as THREE from 'three';
import { deterministicRand } from '../../../logic/atmosphereDirector';
import type { NoirMaterialLibrary } from '../materials/noirMaterials';
import type { SceneBuilderTracker } from './roomProps3D';

export interface AnimatedWireSpan {
  line: THREE.Line;
  basePositions: Float32Array;
  phase: number;
  amplitude: number;
}

export function buildAnimatedWireSpan3D(
  a: THREE.Vector3,
  b: THREE.Vector3,
  sag: number,
  mat: THREE.LineBasicMaterial,
  phase = 0,
  amplitude = 0.045
): { line: THREE.Line; geo: THREE.BufferGeometry; span: AnimatedWireSpan } {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const p = new THREE.Vector3().lerpVectors(a, b, t);
    p.y -= Math.sin(t * Math.PI) * sag;
    pts.push(p);
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const basePositions = new Float32Array(posAttr.array as Float32Array);
  const line = new THREE.Line(geo, mat);
  return {
    line,
    geo,
    span: {
      line,
      basePositions,
      phase,
      amplitude,
    },
  };
}

export function updateAnimatedWireSpans3D(
  spans: AnimatedWireSpan[],
  timeSec: number,
  windBoost: number,
  reducedMotion: boolean
): void {
  if (reducedMotion || spans.length === 0) return;
  for (let s = 0; s < spans.length; s++) {
    const sp = spans[s];
    const attr = sp.line.geometry.attributes.position as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const count = attr.count;
    for (let i = 1; i < count - 1; i++) {
      const t = i / (count - 1);
      const env = Math.sin(t * Math.PI);
      const gust = Math.sin(timeSec * 2.1 + sp.phase + t * 2.4);
      const hum = Math.cos(timeSec * 7.5 + sp.phase) * 0.18;
      arr[i * 3 + 1] = sp.basePositions[i * 3 + 1] + env * (gust * sp.amplitude * windBoost + hum * 0.012);
      arr[i * 3 + 2] = sp.basePositions[i * 3 + 2] + env * Math.cos(timeSec * 1.45 + sp.phase) * sp.amplitude * 1.3 * windBoost;
    }
    attr.needsUpdate = true;
  }
}

export interface DistantVehiclePassState {
  active: boolean;
  x: number;
  direction: 1 | -1;
}

/**
 * Deterministic ambient schedule for distant highway vehicles passing beyond the ridge.
 * Non-blocking atmospheric detail; stationary/hidden when reducedMotion is enabled.
 */
export function computeVehiclePassState(
  timeSec: number,
  seed = 1986,
  cycleSec = 26
): DistantVehiclePassState {
  const cycleIndex = Math.floor(timeSec / cycleSec);
  const localT = timeSec - cycleIndex * cycleSec;
  const roll = deterministicRand(seed, cycleIndex);
  // Active for 7.5 seconds every cycle (skip occasional cycles naturally)
  if (roll < 0.22 || localT > 7.5) {
    return { active: false, x: -24, direction: 1 };
  }
  const direction: 1 | -1 = deterministicRand(seed + 17, cycleIndex) > 0.45 ? 1 : -1;
  const progress = Math.max(0, Math.min(1, localT / 7.5));
  const x = direction === 1 ? -19 + progress * 38 : 19 - progress * 38;
  return { active: true, x, direction };
}

export interface DistantVehicleHandle {
  group: THREE.Group;
  update: (timeSec: number, reducedMotion: boolean) => void;
}

export function buildDistantVehicle3D(
  tr: SceneBuilderTracker,
  mats: NoirMaterialLibrary,
  zDepth = -10.8,
  seed = 1986
): DistantVehicleHandle {
  const group = new THREE.Group();
  group.position.set(-22, 1.35, zDepth);
  group.visible = false;

  const body = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.55, 0.46, 0.72)), mats.paintedSteelDark);
  body.position.y = 0.24;
  group.add(body);

  const cabin = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.84, 0.34, 0.64)), mats.paintedSteelDark);
  cabin.position.set(-0.08, 0.56, 0);
  group.add(cabin);

  const headMat = tr.mat(new THREE.MeshBasicMaterial({ color: 0xffe4a3 }));
  const headL = new THREE.Mesh(tr.geo(new THREE.SphereGeometry(0.06, 5, 4)), headMat);
  headL.position.set(0.78, 0.24, -0.2);
  group.add(headL);
  const headR = new THREE.Mesh(tr.geo(new THREE.SphereGeometry(0.06, 5, 4)), headMat);
  headR.position.set(0.78, 0.24, 0.2);
  group.add(headR);

  const beamMat = tr.mat(
    new THREE.MeshBasicMaterial({
      color: 0xffe4a3,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const beam = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.65, 3.6, 8, 1, true)), beamMat);
  beam.rotation.z = Math.PI / 2;
  beam.position.set(2.55, 0.22, 0);
  group.add(beam);

  const tailMat = tr.mat(new THREE.MeshBasicMaterial({ color: 0xd95645 }));
  const tail = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.05, 0.08, 0.48)), tailMat);
  tail.position.set(-0.78, 0.24, 0);
  group.add(tail);

  return {
    group,
    update: (timeSec, reducedMotion) => {
      if (reducedMotion) {
        group.visible = false;
        return;
      }
      const st = computeVehiclePassState(timeSec, seed);
      group.visible = st.active;
      if (st.active) {
        group.position.x = st.x;
        group.scale.x = st.direction;
        group.position.y = 1.35 + Math.sin(timeSec * 8) * 0.012;
      }
    },
  };
}

export interface AnimatedCurtainHandle {
  group: THREE.Group;
  leftPanel: THREE.Mesh;
  rightPanel: THREE.Mesh;
  update: (timeSec: number, reducedMotion: boolean, gustFactor?: number) => void;
}

export function buildAnimatedCurtainPair3D(
  tr: SceneBuilderTracker,
  mats: NoirMaterialLibrary,
  spanWidth: number,
  height: number
): AnimatedCurtainHandle {
  const group = new THREE.Group();
  const clothMat = tr.mat(
    new THREE.MeshStandardMaterial({
      color: 0x7b8c96,
      roughness: 0.9,
      metalness: 0.02,
      transparent: true,
      opacity: 0.72,
      flatShading: true,
    })
  );
  const panelGeo = tr.geo(new THREE.BoxGeometry(spanWidth * 0.24, height, 0.05));
  // Shift pivot near top rod
  panelGeo.translate(0, -height / 2, 0);

  const leftPanel = new THREE.Mesh(panelGeo, clothMat);
  leftPanel.position.set(-spanWidth * 0.39, height / 2, 0.12);
  group.add(leftPanel);

  const rightPanel = new THREE.Mesh(panelGeo, clothMat);
  rightPanel.position.set(spanWidth * 0.39, height / 2, 0.12);
  group.add(rightPanel);

  const rod = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.022, 0.022, spanWidth + 0.35, 6)), mats.brass);
  rod.rotation.z = Math.PI / 2;
  rod.position.set(0, height / 2 + 0.04, 0.12);
  group.add(rod);

  return {
    group,
    leftPanel,
    rightPanel,
    update: (timeSec, reducedMotion, gustFactor = 1) => {
      if (reducedMotion) {
        leftPanel.rotation.x = 0.02;
        rightPanel.rotation.x = 0.02;
        return;
      }
      leftPanel.rotation.x = 0.06 + Math.sin(timeSec * 1.35) * 0.055 * gustFactor;
      leftPanel.rotation.z = Math.cos(timeSec * 0.95) * 0.03 * gustFactor;
      rightPanel.rotation.x = 0.06 + Math.sin(timeSec * 1.35 + 1.1) * 0.055 * gustFactor;
      rightPanel.rotation.z = -Math.cos(timeSec * 0.95 + 0.8) * 0.03 * gustFactor;
    },
  };
}

export type StorytellingPropKind =
  | 'milestone_rt14'
  | 'lost_ribbon'
  | 'culvert_pipe'
  | 'mug_and_calendar'
  | 'soda_crates'
  | 'survey_stake';

/**
 * Pure environmental storytelling details (explicitly non-interactive & unflagged so they
 * deepen Blackwood's lived-in history without cluttering hotspot markers).
 */
export function buildStorytellingDetail3D(
  tr: SceneBuilderTracker,
  mats: NoirMaterialLibrary,
  kind: StorytellingPropKind
): { group: THREE.Group; swayTarget?: THREE.Object3D } {
  const g = new THREE.Group();

  if (kind === 'milestone_rt14') {
    const post = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.18, 0.62, 0.14)), mats.weatheredConcrete);
    post.position.y = 0.31;
    g.add(post);
    const reflector = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.08, 0.14, 0.02)), mats.brass);
    reflector.position.set(0, 0.44, 0.08);
    g.add(reflector);
    return { group: g };
  }

  if (kind === 'lost_ribbon') {
    const twig = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.02, 0.03, 0.48, 5)), mats.pineBark);
    twig.rotation.z = -0.35;
    g.add(twig);
    const ribbonGeo = tr.geo(new THREE.PlaneGeometry(0.06, 0.28));
    ribbonGeo.translate(0, -0.14, 0);
    const ribbonMat = tr.mat(
      new THREE.MeshBasicMaterial({ color: 0xeab867, side: THREE.DoubleSide })
    );
    const ribbon = new THREE.Mesh(ribbonGeo, ribbonMat);
    ribbon.position.set(0.12, 0.12, 0.03);
    g.add(ribbon);
    return { group: g, swayTarget: ribbon };
  }

  if (kind === 'culvert_pipe') {
    const pipe = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.28, 0.28, 0.85, 8, 1, true)), mats.rustedMetal);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.y = 0.18;
    g.add(pipe);
    return { group: g };
  }

  if (kind === 'mug_and_calendar') {
    const mug = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.055, 0.05, 0.11, 7)), mats.paper);
    mug.position.set(0, 0.055, 0);
    g.add(mug);
    const cal = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.2, 0.02, 0.22)), mats.paper);
    cal.position.set(0.24, 0.01, 0.04);
    cal.rotation.y = 0.18;
    g.add(cal);
    return { group: g };
  }

  if (kind === 'soda_crates') {
    const crate = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.46, 0.28, 0.34)), mats.oldTimber);
    crate.position.y = 0.14;
    g.add(crate);
    for (let i = -1; i <= 1; i += 2) {
      const bottle = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.03, 0.035, 0.18, 6)), mats.glass);
      bottle.position.set(i * 0.1, 0.35, 0);
      g.add(bottle);
    }
    return { group: g };
  }

  // 'survey_stake'
  const stake = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.08, 0.55, 0.06)), mats.warmTimber);
  stake.position.y = 0.26;
  stake.rotation.z = 0.12;
  g.add(stake);
  const tag = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.11, 0.08, 0.02)), mats.brass);
  tag.position.set(0.03, 0.44, 0.035);
  g.add(tag);
  return { group: g };
}

export interface PuddleRippleState {
  scale: number;
  opacity: number;
}

/**
 * Pure deterministic expanding rain-ripple curve for wet-asphalt puddles.
 */
export function computePuddleRippleState(
  timeSec: number,
  seed = 0,
  cycleSec = 2.4
): PuddleRippleState {
  const phase = ((timeSec + seed * 0.67) % cycleSec + cycleSec) % cycleSec;
  const p = phase / cycleSec;
  return {
    scale: 0.25 + p * 0.95,
    opacity: Math.max(0, (1 - p) * (1 - p) * 0.42),
  };
}

export interface PuddleRippleHandle {
  group: THREE.Group;
  update: (timeSec: number, reducedMotion: boolean) => void;
}

/**
 * Low-poly concentric puddle ripples responding to rainfall & sodium glow.
 */
export function buildPuddleRipple3D(
  tr: SceneBuilderTracker,
  radius = 0.68,
  tintHex = 0x9ee0d8,
  seed = 1
): PuddleRippleHandle {
  const group = new THREE.Group();
  const puddleMat = tr.mat(
    new THREE.MeshStandardMaterial({
      color: 0x0b1620,
      roughness: 0.08,
      metalness: 0.65,
      transparent: true,
      opacity: 0.68,
    })
  );
  const puddleDisc = new THREE.Mesh(tr.geo(new THREE.CircleGeometry(radius, 12)), puddleMat);
  puddleDisc.rotation.x = -Math.PI / 2;
  puddleDisc.position.y = 0.012;
  group.add(puddleDisc);

  const rings: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; offset: number }[] = [];
  for (let i = 0; i < 2; i++) {
    const rMat = tr.mat(
      new THREE.MeshBasicMaterial({
        color: tintHex,
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
      })
    );
    const ring = new THREE.Mesh(
      tr.geo(new THREE.RingGeometry(radius * 0.45, radius * 0.51, 14)),
      rMat
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.016;
    group.add(ring);
    rings.push({ mesh: ring, mat: rMat, offset: seed + i * 1.18 });
  }

  return {
    group,
    update: (timeSec, reducedMotion) => {
      for (const r of rings) {
        if (reducedMotion) {
          r.mesh.scale.setScalar(0.65);
          r.mat.opacity = 0.14;
        } else {
          const st = computePuddleRippleState(timeSec, r.offset);
          r.mesh.scale.setScalar(st.scale);
          r.mat.opacity = st.opacity;
        }
      }
    },
  };
}

export interface AmbientDustHandle {
  points: THREE.Points;
  update: (timeSec: number, reducedMotion: boolean) => void;
}

/**
 * Restrained drifting interior dust motes illuminated by lamp cones.
 */
export function buildAmbientDustDrift3D(
  tr: SceneBuilderTracker,
  count = 24,
  spreadX = 7.5,
  spreadY = 3.2,
  spreadZ = 4.5,
  tintHex = 0xf4cf8b
): AmbientDustHandle {
  const safeCount = Math.max(4, Math.min(64, count));
  const positions = new Float32Array(safeCount * 3);
  const baseY = new Float32Array(safeCount);
  const phases = new Float32Array(safeCount);

  for (let i = 0; i < safeCount; i++) {
    const rx = (deterministicRand(91, i) - 0.5) * spreadX;
    const ry = 0.35 + deterministicRand(92, i) * spreadY;
    const rz = (deterministicRand(93, i) - 0.5) * spreadZ;
    positions[i * 3] = rx;
    positions[i * 3 + 1] = ry;
    positions[i * 3 + 2] = rz;
    baseY[i] = ry;
    phases[i] = deterministicRand(94, i) * Math.PI * 2;
  }

  const geo = tr.geo(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = tr.mat(
    new THREE.PointsMaterial({
      color: tintHex,
      size: 0.055,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    })
  );
  const points = new THREE.Points(geo, mat);

  return {
    points,
    update: (timeSec, reducedMotion) => {
      if (reducedMotion) return;
      const attr = geo.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < safeCount; i++) {
        const ph = phases[i];
        arr[i * 3 + 1] = baseY[i] + Math.sin(timeSec * 0.48 + ph) * 0.14;
      }
      attr.needsUpdate = true;
    },
  };
}

export interface MachineryDialHandle {
  group: THREE.Group;
  update: (timeSec: number, reducedMotion: boolean, humIntensity?: number) => void;
}

/**
 * Subtle oscillating analog needle / relay rotor for substation & archive equipment.
 */
export function buildAnimatedMachineryDial3D(
  tr: SceneBuilderTracker,
  mats: NoirMaterialLibrary,
  radius = 0.18
): MachineryDialHandle {
  const group = new THREE.Group();
  const housing = new THREE.Mesh(
    tr.geo(new THREE.CylinderGeometry(radius, radius, 0.06, 10)),
    mats.paintedSteelDark
  );
  housing.rotation.x = Math.PI / 2;
  group.add(housing);

  const faceMat = tr.mat(new THREE.MeshBasicMaterial({ color: 0xe6d4ad }));
  const face = new THREE.Mesh(tr.geo(new THREE.CircleGeometry(radius * 0.82, 10)), faceMat);
  face.position.z = 0.032;
  group.add(face);

  const needleGeo = tr.geo(new THREE.BoxGeometry(0.015, radius * 0.72, 0.01));
  needleGeo.translate(0, radius * 0.28, 0);
  const needle = new THREE.Mesh(
    needleGeo,
    tr.mat(new THREE.MeshBasicMaterial({ color: 0x9e3226 }))
  );
  needle.position.z = 0.038;
  group.add(needle);

  return {
    group,
    update: (timeSec, reducedMotion, humIntensity = 1) => {
      if (reducedMotion) {
        needle.rotation.z = -0.35;
        return;
      }
      needle.rotation.z =
        -0.4 + Math.sin(timeSec * 3.1) * 0.22 * humIntensity + Math.cos(timeSec * 11.4) * 0.04;
    },
  };
}

