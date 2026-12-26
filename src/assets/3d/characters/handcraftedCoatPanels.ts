import * as THREE from 'three';
import type { GraphicsPreset } from '../../../types/game';
import type {
  CharacterGarmentPatternId,
  ResolvedCharacterArtSpec,
} from './characterArtBible';
import type { HumanV4Materials } from './handcraftedHumanCore';
import type { CharacterRig3D } from './characterRig';

/**
 * Project HUMAN — Genuine Paneled Trench Coat Architecture (v4 Prototype)
 *
 * Replaces the single closed circular loft (`buildTailoredCoatSkirtGeometry`) with
 * genuine separate thickness-extruded SkinnedMesh garment panels bound directly
 * to the canonical 17-bone skeleton:
 *   - `coat_panel_front_left`  (left front overlap flap + inner lining + edge thickness)
 *   - `coat_panel_front_right` (right front overlapping closure + inner lining + thickness)
 *   - `coat_panel_rear_left`   (rear left panel stopping cleanly at real center kick-vent)
 *   - `coat_panel_rear_right`  (rear right panel forming genuine open rear center vent)
 *
 * Crucially, left panels are weighted heavily to `left_hip` and right panels heavily
 * to `right_hip` (NOT identical dual weights!), allowing independent stride parting
 * and crouch articulation with zero expensive cloth physics simulation.
 */

export interface CoatPanelBones {
  pelvis: number;
  spine: number;
  chest: number;
  leftHip: number;
  rightHip: number;
}

interface ThickArcPanelSpec {
  name: string;
  /** Start/end azimuth around +Y in radians (`0` = +Z front, `±PI` = -Z rear). */
  thetaStart: number;
  thetaEnd: number;
  /** Height rings from waist anchor (y=0.775) down to trench hem (y=0.335). */
  rings: Array<{
    y: number;
    rx: number;
    rz: number;
    /** Subtle radial push-out for overlapping front placket step or rear vent flare. */
    radialPush?: (u: number) => number;
    /** Hip vs pelvis skin weights for THIS specific panel. */
    weights: Array<[number, number]>;
  }>;
  thickness: number;
  segU: number;
}

/**
 * Builds an indexed, closed thickness-extruded curved garment panel with separate
 * material groups: group 0 = outer wool face + edge seam thickness, group 1 = inner lining face.
 * Consistently outward-oriented CCW normals on outer face, inward on lining, proper rim normals.
 */
function buildThickCoatPanelGeometry(spec: ThickArcPanelSpec): THREE.BufferGeometry {
  const { thetaStart, thetaEnd, rings, thickness, segU } = spec;
  const segV = rings.length - 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  const outerIndices: number[] = [];
  const innerIndices: number[] = [];

  const pushVert = (
    x: number,
    y: number,
    z: number,
    u: number,
    v: number,
    rawWeights: Array<[number, number]>
  ): number => {
    const idx = positions.length / 3;
    positions.push(x, y, z);
    uvs.push(u, v);

    // Normalize up to 4 bone influences summing cleanly to 1.0
    const sorted = [...rawWeights].sort((a, b) => b[1] - a[1]).slice(0, 4);
    let sum = 0;
    for (const [, w] of sorted) sum += w;
    const inv = sum > 1e-6 ? 1 / sum : 1;
    const si = [0, 0, 0, 0];
    const sw = [0, 0, 0, 0];
    for (let i = 0; i < sorted.length; i++) {
      si[i] = sorted[i][0];
      sw[i] = sorted[i][1] * inv;
    }
    skinIndices.push(...si);
    skinWeights.push(...sw);
    return idx;
  };

  const evalRing = (ir: number, iu: number, radialOffset: number) => {
    const ring = rings[ir];
    const u = iu / segU;
    const th = thetaStart + (thetaEnd - thetaStart) * u;
    const push = ring.radialPush ? ring.radialPush(u) : 0;
    const sinT = Math.sin(th);
    const cosT = Math.cos(th);
    // Subtle tailored box-pleat drape ripples down the wool skirt
    const drape = Math.sin(th * 5.0 + ir * 0.22) * 0.0022 * (ir / segV);
    const rx = ring.rx + push + radialOffset + drape;
    const rz = ring.rz + push + radialOffset + drape;
    return { x: sinT * rx, y: ring.y, z: cosT * rz, u, v: ir / segV, weights: ring.weights };
  };

  const stride = segU + 1;
  const outerBase = 0;
  for (let ir = 0; ir <= segV; ir++) {
    for (let iu = 0; iu <= segU; iu++) {
      const pt = evalRing(ir, iu, 0);
      pushVert(pt.x, pt.y, pt.z, pt.u, pt.v, pt.weights);
    }
  }

  const innerBase = positions.length / 3;
  for (let ir = 0; ir <= segV; ir++) {
    for (let iu = 0; iu <= segU; iu++) {
      const pt = evalRing(ir, iu, -thickness);
      pushVert(pt.x, pt.y, pt.z, pt.u, pt.v, pt.weights);
    }
  }

  // Flip sign check so outer triangles always face radially away from center regardless of arc direction
  const windingPositive = thetaEnd > thetaStart;
  for (let ir = 0; ir < segV; ir++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = outerBase + ir * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      if (windingPositive) {
        // As theta increases (+X), as ir decreases (y goes DOWN), so swap vertical for outward +Z normal
        outerIndices.push(a, c, b, b, c, d);
      } else {
        outerIndices.push(a, b, c, b, d, c);
      }

      const ia = innerBase + ir * stride + iu;
      const ib = ia + 1;
      const ic = ia + stride;
      const id = ic + 1;
      if (windingPositive) {
        innerIndices.push(ia, ib, ic, ib, id, ic);
      } else {
        innerIndices.push(ia, ic, ib, ib, ic, id);
      }
    }
  }

  // Closed edge thickness rims (left vertical edge, right vertical edge, bottom hem edge, top waist edge)
  const addQuad = (
    target: number[],
    oA: [number, number],
    oB: [number, number],
    flip: boolean
  ) => {
    const pA = evalRing(oA[0], oA[1], 0);
    const pB = evalRing(oB[0], oB[1], 0);
    const iA = evalRing(oA[0], oA[1], -thickness);
    const iB = evalRing(oB[0], oB[1], -thickness);
    const a = pushVert(pA.x, pA.y, pA.z, 0, oA[0] / segV, pA.weights);
    const b = pushVert(pB.x, pB.y, pB.z, 0, oB[0] / segV, pB.weights);
    const c = pushVert(iA.x, iA.y, iA.z, 1, oA[0] / segV, iA.weights);
    const d = pushVert(iB.x, iB.y, iB.z, 1, oB[0] / segV, iB.weights);
    if (flip) {
      target.push(a, c, b, b, c, d);
    } else {
      target.push(a, b, c, b, d, c);
    }
  };

  for (let ir = 0; ir < segV; ir++) {
    // Vertical edge u=0 (leading hem seam)
    addQuad(outerIndices, [ir, 0], [ir + 1, 0], !windingPositive);
    // Vertical edge u=segU (trailing hem seam)
    addQuad(outerIndices, [ir, segU], [ir + 1, segU], windingPositive);
  }
  for (let iu = 0; iu < segU; iu++) {
    // Bottom trench hem thickness rim (clearly visible in low-angle & walk cycle)
    addQuad(outerIndices, [segV, iu], [segV, iu + 1], windingPositive);
    // Top waist seam cap
    addQuad(outerIndices, [0, iu], [0, iu + 1], !windingPositive);
  }

  const allIndices = [...outerIndices, ...innerIndices];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(allIndices);
  geo.addGroup(0, outerIndices.length, 0);
  geo.addGroup(outerIndices.length, innerIndices.length, 1);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

export interface PaneledCoatHandle {
  meshes: THREE.SkinnedMesh[];
  geometriesToDispose: THREE.BufferGeometry[];
  panelFrontLeft: THREE.SkinnedMesh;
  panelFrontRight: THREE.SkinnedMesh;
  panelRearLeft: THREE.SkinnedMesh;
  panelRearRight: THREE.SkinnedMesh;
  ventUnderlay: THREE.SkinnedMesh;
  /** Lightweight secondary panel sway derived from leg hip angles (zero cloth sim). */
  updateForRigPose: (rig: CharacterRig3D) => void;
}

/**
 * Constructs the 4 genuine thickness-extruded trench coat panels + recessed inner
 * rear vent underlay flap and binds them directly to the canonical 17-bone skeleton.
 */
export function buildPaneledTrenchCoatSkinnedMeshes(params: {
  rootGroup: THREE.Group;
  skeleton: THREE.Skeleton;
  bones: CoatPanelBones;
  materials: HumanV4Materials;
  waistScale: number;
  hipScale: number;
  garmentPattern?: CharacterGarmentPatternId;
  shortJacket?: boolean;
  quality: GraphicsPreset;
  castShadow: boolean;
}): PaneledCoatHandle {
  const {
    rootGroup,
    skeleton,
    bones: b,
    materials,
    waistScale,
    hipScale,
    garmentPattern = 'trench_double_breasted',
    shortJacket = false,
    quality,
    castShadow,
  } = params;
  const segU = quality === 'performance' ? 7 : quality === 'cinematic' ? 14 : 10;
  const matPair = [materials.woolCoatMat, materials.woolInnerMat];
  const geometriesToDispose: THREE.BufferGeometry[] = [];
  const meshes: THREE.SkinnedMesh[] = [];

  const registerPanel = (geo: THREE.BufferGeometry, name: string): THREE.SkinnedMesh => {
    geometriesToDispose.push(geo);
    const mesh = new THREE.SkinnedMesh(geo, matPair);
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.bind(skeleton);
    rootGroup.add(mesh);
    meshes.push(mesh);
    return mesh;
  };

  // Garment-calibrated hem height: cropped jackets (bomber/youth parka), mid-thigh field coats, or knee-length coats
  const isMidCoat = garmentPattern === 'utility_jacket' || (garmentPattern === 'parka' && !shortJacket);
  const yBottom = shortJacket ? 0.56 : isMidCoat ? 0.45 : 0.34;
  const yMid1 = THREE.MathUtils.lerp(0.775, yBottom, 0.22);
  const yMid2 = THREE.MathUtils.lerp(0.775, yBottom, 0.48);
  const yMid3 = THREE.MathUtils.lerp(0.775, yBottom, 0.74);

  const hemFlare = shortJacket ? 0.94 : isMidCoat ? 0.98 : 1.0;
  // Lean angular waist-to-hem coat silhouette (noticeably trimmer than cylindrical loft)
  const rxW = 0.149 * waistScale;
  const rzW = 0.106;
  const rxH = 0.168 * hipScale * (shortJacket ? 0.97 : 1.0);
  const rzH = 0.123 * (shortJacket ? 0.97 : 1.0);
  const rxHem = 0.198 * hipScale * hemFlare;
  const rzHem = 0.148 * hemFlare;
  const isOverlapping =
    garmentPattern === 'trench_double_breasted' || garmentPattern === 'wool_overcoat';
  const overlapPush = isOverlapping ? 1 : 0.3;

  const makeSideRings = (hipBone: number, isFrontOverlap: boolean): ThickArcPanelSpec['rings'] => [
    {
      y: 0.775,
      rx: rxW,
      rz: rzW,
      radialPush: isFrontOverlap ? () => 0.004 * overlapPush : undefined,
      weights: [[b.spine, 0.25], [b.pelvis, 0.75]],
    },
    {
      y: yMid1,
      rx: rxH * 0.96,
      rz: rzH * 0.96,
      radialPush: isFrontOverlap ? (u) => (1 - u) * 0.0085 * overlapPush : undefined,
      weights: [[b.pelvis, 0.78], [hipBone, 0.22]],
    },
    {
      y: yMid2,
      rx: rxH * 1.03,
      rz: rzH * 1.03,
      radialPush: isFrontOverlap ? (u) => (1 - u) * 0.011 * overlapPush : undefined,
      weights: [[b.pelvis, 0.44], [hipBone, 0.56]],
    },
    {
      y: yMid3,
      rx: rxHem * 0.94,
      rz: rzHem * 0.94,
      radialPush: isFrontOverlap ? (u) => (1 - u) * 0.012 * overlapPush : undefined,
      weights: [[b.pelvis, shortJacket ? 0.36 : 0.18], [hipBone, shortJacket ? 0.64 : 0.82]],
    },
    {
      y: yBottom,
      rx: rxHem,
      rz: rzHem,
      radialPush: isFrontOverlap ? (u) => (1 - u) * 0.013 * overlapPush : undefined,
      weights: [[b.pelvis, shortJacket ? 0.28 : 0.08], [hipBone, shortJacket ? 0.72 : 0.92]],
    },
  ];

  // Note: theta=0 is front (+Z), +theta is character's LEFT (+X), -theta is character's RIGHT (-X), ±PI is rear (-Z).
  // LEFT FRONT PANEL (under-flap of double-breasted overlap, swings strictly with left leg!)
  const frontLeftGeo = buildThickCoatPanelGeometry({
    name: 'coat_panel_front_left',
    thetaStart: isOverlapping ? -0.14 : -0.04,
    thetaEnd: 1.48,
    rings: makeSideRings(b.leftHip, false),
    thickness: 0.0085,
    segU,
  });
  const panelFrontLeft = registerPanel(frontLeftGeo, 'coat_panel_front_left');

  // RIGHT FRONT PANEL (outer overlapping closure, swings strictly with right leg!)
  const frontRightGeo = buildThickCoatPanelGeometry({
    name: 'coat_panel_front_right',
    thetaStart: -1.48,
    thetaEnd: isOverlapping ? 0.22 : 0.04,
    rings: makeSideRings(b.rightHip, true),
    thickness: 0.009,
    segU,
  });
  const panelFrontRight = registerPanel(frontRightGeo, 'coat_panel_front_right');

  // REAR LEFT PANEL (stops sharply at theta = PI - 0.055 for GENUINE OPEN CENTER KICK-VENT!)
  const ventGap = shortJacket ? 0.025 : 0.055;
  const rearLeftGeo = buildThickCoatPanelGeometry({
    name: 'coat_panel_rear_left',
    thetaStart: 1.45,
    thetaEnd: Math.PI - ventGap,
    rings: [
      { y: 0.775, rx: rxW, rz: rzW, weights: [[b.spine, 0.25], [b.pelvis, 0.75]] },
      { y: yMid1, rx: rxH * 0.97, rz: rzH * 0.98, weights: [[b.pelvis, 0.78], [b.leftHip, 0.22]] },
      { y: yMid2, rx: rxH * 1.03, rz: rzH * 1.05, weights: [[b.pelvis, 0.42], [b.leftHip, 0.58]] },
      { y: yMid3, rx: rxHem * 0.94, rz: rzHem * 0.96, weights: [[b.pelvis, shortJacket ? 0.36 : 0.16], [b.leftHip, shortJacket ? 0.64 : 0.84]] },
      { y: yBottom, rx: rxHem, rz: rzHem * 1.02, weights: [[b.pelvis, shortJacket ? 0.28 : 0.06], [b.leftHip, shortJacket ? 0.72 : 0.94]] },
    ],
    thickness: 0.0085,
    segU,
  });
  const panelRearLeft = registerPanel(rearLeftGeo, 'coat_panel_rear_left');

  // REAR RIGHT PANEL (stops sharply at theta = -PI + 0.055 for GENUINE OPEN CENTER KICK-VENT!)
  const rearRightGeo = buildThickCoatPanelGeometry({
    name: 'coat_panel_rear_right',
    thetaStart: -Math.PI + ventGap,
    thetaEnd: -1.45,
    rings: [
      { y: 0.775, rx: rxW, rz: rzW, weights: [[b.spine, 0.25], [b.pelvis, 0.75]] },
      { y: yMid1, rx: rxH * 0.97, rz: rzH * 0.98, weights: [[b.pelvis, 0.78], [b.rightHip, 0.22]] },
      { y: yMid2, rx: rxH * 1.03, rz: rzH * 1.05, weights: [[b.pelvis, 0.42], [b.rightHip, 0.58]] },
      { y: yMid3, rx: rxHem * 0.94, rz: rzHem * 0.96, weights: [[b.pelvis, shortJacket ? 0.36 : 0.16], [b.rightHip, shortJacket ? 0.64 : 0.84]] },
      { y: yBottom, rx: rxHem, rz: rzHem * 1.02, weights: [[b.pelvis, shortJacket ? 0.28 : 0.06], [b.rightHip, shortJacket ? 0.72 : 0.94]] },
    ],
    thickness: 0.0085,
    segU,
  });
  const panelRearRight = registerPanel(rearRightGeo, 'coat_panel_rear_right');

  // Recessed inner dark vent underlay panel sealing only the upper hip inside the rear kick-vent
  const ventUnderGeo = buildThickCoatPanelGeometry({
    name: 'coat_rear_vent_underlay',
    thetaStart: Math.PI - 0.16,
    thetaEnd: Math.PI + 0.16,
    rings: [
      { y: 0.775, rx: rxW - 0.012, rz: rzW - 0.012, weights: [[b.pelvis, 1.0]] },
      { y: THREE.MathUtils.lerp(0.775, yBottom, 0.45), rx: rxH - 0.012, rz: rzH - 0.01, weights: [[b.pelvis, 0.82], [b.leftHip, 0.09], [b.rightHip, 0.09]] },
      { y: THREE.MathUtils.lerp(0.775, yBottom, 0.82), rx: rxHem * 0.86, rz: rzHem * 0.84, weights: [[b.pelvis, 0.5], [b.leftHip, 0.25], [b.rightHip, 0.25]] },
    ],
    thickness: 0.005,
    segU: 4,
  });
  const ventUnderlay = registerPanel(ventUnderGeo, 'coat_rear_vent_underlay');

  // Controlled secondary motion hook: gently parts left/right panels during walk stride / crouch
  const updateForRigPose = (rig: CharacterRig3D) => {
    const strideDiff = rig.leftHip.rotation.x - rig.rightHip.rotation.x;
    const avgBend = Math.max(0, (Math.abs(rig.leftHip.rotation.x) + Math.abs(rig.rightHip.rotation.x)) * 0.5);
    const flare = THREE.MathUtils.clamp(avgBend * 0.08, 0, 0.085);

    panelFrontLeft.rotation.set(THREE.MathUtils.clamp(rig.leftHip.rotation.x * 0.055 - flare * 0.4, -0.06, 0.06), 0, -flare * 0.16);
    panelFrontRight.rotation.set(THREE.MathUtils.clamp(rig.rightHip.rotation.x * 0.055 - flare * 0.4, -0.06, 0.06), 0, flare * 0.16);
    panelRearLeft.rotation.set(THREE.MathUtils.clamp(rig.leftHip.rotation.x * 0.045 + flare * 0.5, -0.05, 0.07), -strideDiff * 0.025, 0);
    panelRearRight.rotation.set(THREE.MathUtils.clamp(rig.rightHip.rotation.x * 0.045 + flare * 0.5, -0.05, 0.07), -strideDiff * 0.025, 0);
  };

  return {
    meshes,
    geometriesToDispose,
    panelFrontLeft,
    panelFrontRight,
    panelRearLeft,
    panelRearRight,
    ventUnderlay,
    updateForRigPose,
  };
}

/**
 * Adds structured upper trench-coat tailoring to `torso` for Investigator 1986 Version B:
 *   - Fitted raised collar stand & turned-down collar leaf
 *   - Crisp beveled notched lapels framing lean shirt collar & narrow dark tie
 *   - Double-breasted storm yoke cape across upper back
 *   - Right-shoulder gun flap overlay
 *   - Fitted elliptical leather/wool belt with brass buckle & stitched loops
 *   - Angled welt pockets & low-profile matte buttons (no bulky primitive slabs)
 *   - Lean sculpted scarf drape seated snugly inside the neckline
 */
export function buildPaneledTrenchCoatUpperAndDetails(params: {
  spec: ResolvedCharacterArtSpec;
  torso: THREE.Group;
  materials: HumanV4Materials;
  brassMat: THREE.Material;
  scarfMat?: THREE.Material;
  cyanGlowMat?: THREE.Material;
  quality: GraphicsPreset;
  castShadow: boolean;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
}): void {
  const { spec, torso, materials, brassMat, scarfMat, cyanGlowMat, quality, castShadow, trackGeo } = params;
  const pattern: CharacterGarmentPatternId = spec.garmentPattern ?? 'trench_double_breasted';
  const group = new THREE.Group();
  group.name = 'wardrobe_outer_coat';
  group.userData.pattern = pattern;
  torso.add(group);

  const collarSegs = quality === 'performance' ? 14 : 22;
  const wScale = spec.waistTaperScale ?? 0.9;
  const rzB = 0.113;

  // Helper: raised collar stand hugging nape cleanly
  const addCollarStand = (height = 0.052, mat: THREE.Material = materials.woolLapelMat) => {
    const collarStand = new THREE.Mesh(
      trackGeo(
        new THREE.CylinderGeometry(0.082, 0.095, height, collarSegs, 1, false, Math.PI * 0.28, Math.PI * 1.44)
      ),
      mat
    );
    collarStand.position.set(0, 0.448 + (height - 0.052) * 0.4, -0.008);
    collarStand.rotation.y = Math.PI;
    collarStand.castShadow = castShadow;
    group.add(collarStand);

    const collarInner = new THREE.Mesh(
      trackGeo(
        new THREE.CylinderGeometry(0.075, 0.086, height * 0.92, collarSegs, 1, true, Math.PI * 0.28, Math.PI * 1.44)
      ),
      materials.woolInnerMat
    );
    collarInner.position.set(0, 0.448 + (height - 0.052) * 0.4, -0.008);
    collarInner.rotation.y = Math.PI;
    group.add(collarInner);
  };

  // Helper: fitted sculpted belt
  const addWaistBelt = (mat: THREE.Material, buckleMat: THREE.Material = brassMat, thick = 0.0115) => {
    const beltPts: THREE.Vector3[] = [];
    const rxB = 0.151 * wScale;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      beltPts.push(new THREE.Vector3(Math.sin(a) * rxB, 0.0, Math.cos(a) * rzB));
    }
    const belt = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(beltPts, true), 28, thick, 6, true)),
      mat
    );
    belt.scale.set(1, 1.35, 1);
    belt.position.set(0, -0.005, 0.002);
    belt.castShadow = castShadow;
    group.add(belt);

    const buckle = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.016, 0.0028, 6, 4)), buckleMat);
    buckle.rotation.z = Math.PI / 4;
    buckle.position.set(0.008, -0.005, rzB + 0.008);
    group.add(buckle);
  };

  // Helper: lean folded knit scarf drape for characters with hasScarf
  const addTailoredScarf = () => {
    if (!spec.hasScarf || pattern === 'trench_double_breasted') return;
    const mat = scarfMat ?? materials.woolInnerMat;
    const wrap = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.088, 0.019, 8, 18)), mat);
    wrap.rotation.x = Math.PI / 2;
    wrap.scale.set(1.04, 0.94, 1.05);
    wrap.position.set(0, 0.442, -0.004);
    wrap.castShadow = castShadow;
    group.add(wrap);

    const tail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.145, 0.011)), mat);
    tail.position.set(0.03, 0.34, 0.126);
    tail.rotation.set(-0.14, 0.12, -0.05);
    tail.castShadow = castShadow;
    group.add(tail);
  };

  // Non-trench bespoke pattern tailoring
  if (pattern === 'police_uniform') {
    addCollarStand(0.05, materials.woolLapelMat);
    // Crisp shirt V & narrow police tie
    const shirtV = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.052, 0.155, 6)), materials.shirtMat);
    shirtV.scale.set(1.0, 1.0, 0.36);
    shirtV.rotation.x = Math.PI;
    shirtV.position.set(0, 0.382, 0.106);
    group.add(shirtV);
    const tie = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.016, 0.122, 0.008)), materials.tieMat);
    tie.position.set(0, 0.372, 0.118);
    group.add(tie);
    // Epaulets
    [-1, 1].forEach((side) => {
      const ep = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.092, 0.009, 0.034)), materials.woolLapelMat);
      ep.position.set(side * 0.124, 0.412, 0);
      ep.rotation.z = side * -0.18;
      group.add(ep);
      const epBtn = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0055, 0.0055, 0.005, 8)), brassMat);
      epBtn.position.set(side * 0.088, 0.42, 0);
      group.add(epBtn);
      // Chest uniform pockets
      const pkt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.068, 0.062, 0.008)), materials.woolLapelMat);
      pkt.position.set(side * 0.072, 0.255, 0.116);
      pkt.rotation.y = side * 0.16;
      group.add(pkt);
      const flap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.072, 0.018, 0.011)), materials.woolInnerMat);
      flap.position.set(side * 0.072, 0.28, 0.119);
      flap.rotation.y = side * 0.16;
      group.add(flap);
    });
    // Brass police badge shield
    const badge = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.017, 0.012, 0.006, 6)), brassMat);
    badge.rotation.x = Math.PI / 2;
    badge.position.set(-0.072, 0.308, 0.124);
    group.add(badge);
    // Center uniform button placket
    const placket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.012, 0.29, 0.007)), materials.woolInnerMat);
    placket.position.set(0, 0.155, 0.121);
    group.add(placket);
    [0.24, 0.165, 0.09].forEach((by) => {
      const btn = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0068, 0.0068, 0.005, 10)), brassMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(0, by, 0.125);
      group.add(btn);
    });
    addWaistBelt(materials.leatherMat, brassMat, 0.0135);
    return;
  }

  if (pattern === 'wool_overcoat') {
    addCollarStand(0.056, materials.woolLapelMat);
    [-1, 1].forEach((side) => {
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.lineTo(side * 0.05, 0.025);
      shape.lineTo(side * 0.06, 0.098);
      shape.lineTo(side * 0.04, 0.128);
      shape.lineTo(side * 0.018, 0.172);
      shape.lineTo(-side * 0.005, 0.14);
      shape.lineTo(0, 0);
      const lapel = new THREE.Mesh(
        trackGeo(new THREE.ExtrudeGeometry(shape, { depth: 0.007, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.0018, bevelSegments: 2 })),
        materials.woolLapelMat
      );
      lapel.position.set(side * 0.018, 0.24, 0.12);
      lapel.rotation.set(-0.08, side * 0.24, side * -0.04);
      lapel.castShadow = castShadow;
      group.add(lapel);
      const welt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.082, 0.015, 0.01)), materials.woolLapelMat);
      welt.position.set(side * 0.11, -0.09, 0.104);
      welt.rotation.set(-0.06, side * 0.4, side * 0.12);
      group.add(welt);
    });
    [0.21, 0.125, 0.04].forEach((by) => {
      const btn = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0075, 0.0075, 0.005, 10)), materials.buttonMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(0.026, by, 0.122);
      group.add(btn);
    });
    addWaistBelt(materials.woolLapelMat, brassMat, 0.0095);
    addTailoredScarf();
    return;
  }

  if (pattern === 'bomber_jacket') {
    addCollarStand(0.044, materials.woolInnerMat);
    const zip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.007, 0.36, 0.008)), brassMat);
    zip.position.set(0, 0.18, 0.121);
    group.add(zip);
    // Ribbed waist hem band
    const ribPts: THREE.Vector3[] = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      ribPts.push(new THREE.Vector3(Math.sin(a) * (0.149 * wScale), 0, Math.cos(a) * rzB));
    }
    const rib = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribPts, true), 26, 0.014, 6, true)),
      materials.woolInnerMat
    );
    rib.position.set(0, -0.008, 0.002);
    group.add(rib);
    [-1, 1].forEach((side) => {
      const welt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.078, 0.016, 0.01)), materials.woolLapelMat);
      welt.position.set(side * 0.095, 0.075, 0.106);
      welt.rotation.set(-0.08, side * 0.34, side * 0.45);
      group.add(welt);
    });
    addTailoredScarf();
    return;
  }

  if (pattern === 'parka') {
    addCollarStand(0.068, materials.woolLapelMat);
    const placket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.026, 0.36, 0.01)), materials.woolLapelMat);
    placket.position.set(0, 0.18, 0.122);
    group.add(placket);
    [0.31, 0.23, 0.15, 0.07].forEach((by) => {
      const snap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0055, 0.0055, 0.005, 8)), brassMat);
      snap.rotation.x = Math.PI / 2;
      snap.position.set(0.004, by, 0.128);
      group.add(snap);
    });
    [-1, 1].forEach((side) => {
      const chestPkt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.068, 0.056, 0.01)), materials.woolLapelMat);
      chestPkt.position.set(side * 0.076, 0.25, 0.114);
      chestPkt.rotation.y = side * 0.18;
      group.add(chestPkt);
      const lowFlap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.088, 0.022, 0.012)), materials.woolInnerMat);
      lowFlap.position.set(side * 0.095, 0.04, 0.114);
      lowFlap.rotation.y = side * 0.26;
      group.add(lowFlap);
    });
    addTailoredScarf();
    return;
  }

  if (pattern === 'artisan_apron_waistcoat') {
    addCollarStand(0.044, materials.shirtMat);
    const shirtV = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.06, 0.17, 6)), materials.shirtMat);
    shirtV.scale.set(1.0, 1.0, 0.36);
    shirtV.rotation.x = Math.PI;
    shirtV.position.set(0, 0.37, 0.106);
    group.add(shirtV);
    // Leather apron bib & crossed straps
    const bib = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.175, 0.29, 0.012)), materials.leatherMat);
    bib.position.set(0, 0.135, 0.118);
    bib.castShadow = castShadow;
    group.add(bib);
    [-1, 1].forEach((side) => {
      const strap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.024, 0.19, 0.01)), materials.leatherMat);
      strap.position.set(side * 0.076, 0.355, 0.095);
      strap.rotation.set(-0.22, 0, side * 0.1);
      group.add(strap);
      const toolPkt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.066, 0.074, 0.012)), materials.woolInnerMat);
      toolPkt.position.set(side * 0.056, 0.05, 0.128);
      group.add(toolPkt);
    });
    addWaistBelt(materials.leatherMat, brassMat, 0.01);
    return;
  }

  if (pattern === 'utility_jacket') {
    addCollarStand(0.048, materials.woolLapelMat);
    const placket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.018, 0.32, 0.008)), materials.woolInnerMat);
    placket.position.set(0, 0.165, 0.121);
    group.add(placket);
    [-1, 1].forEach((side) => {
      [0.255, 0.06].forEach((py) => {
        const pkt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.074, 0.068, 0.012)), materials.woolLapelMat);
        pkt.position.set(side * 0.08, py, 0.114);
        pkt.rotation.y = side * 0.22;
        group.add(pkt);
        const snap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.005, 0.005, 0.005, 8)), brassMat);
        snap.rotation.x = Math.PI / 2;
        snap.position.set(side * 0.08, py + 0.022, 0.122);
        group.add(snap);
      });
    });
    addWaistBelt(materials.leatherMat, brassMat, 0.011);
    return;
  }

  if (pattern === 'spectral_coat') {
    addCollarStand(0.076, materials.woolLapelMat);
    const accentMat = cyanGlowMat ?? brassMat;
    // Sleek minimal vertical echo seam across chest
    const seam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.008, 0.32, 0.007)), accentMat);
    seam.position.set(0, 0.18, 0.123);
    group.add(seam);
    [-1, 1].forEach((side) => {
      const collarEdge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.01, 0.16, 0.009)), accentMat);
      collarEdge.position.set(side * 0.056, 0.34, 0.112);
      collarEdge.rotation.set(-0.08, side * 0.24, side * -0.26);
      group.add(collarEdge);
    });
    addWaistBelt(materials.woolInnerMat, accentMat, 0.0095);
    return;
  }

  // 1. Crisp shirt collar V-insert & narrow matte tie recessed inside upper lapel opening
  const shirtV = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.056, 0.165, 6)),
    materials.shirtMat
  );
  shirtV.scale.set(1.0, 1.0, 0.38);
  shirtV.rotation.x = Math.PI;
  shirtV.position.set(0, 0.375, 0.106);
  group.add(shirtV);

  const tieGeo = trackGeo(new THREE.BoxGeometry(0.017, 0.125, 0.008));
  const tie = new THREE.Mesh(tieGeo, materials.tieMat);
  tie.position.set(0, 0.365, 0.119);
  tie.rotation.x = -0.05;
  group.add(tie);

  // Subtle knot
  const knot = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.019, 0.022, 0.012)),
    materials.tieMat
  );
  knot.position.set(0, 0.422, 0.115);
  group.add(knot);

  // 2. Raised structured trench collar stand hugging nape cleanly
  const collarStand = new THREE.Mesh(
    trackGeo(
      new THREE.CylinderGeometry(0.082, 0.095, 0.052, collarSegs, 1, false, Math.PI * 0.28, Math.PI * 1.44)
    ),
    materials.woolLapelMat
  );
  collarStand.position.set(0, 0.448, -0.008);
  collarStand.rotation.y = Math.PI;
  collarStand.castShadow = castShadow;
  group.add(collarStand);

  // Inner dark collar stand lining face
  const collarInner = new THREE.Mesh(
    trackGeo(
      new THREE.CylinderGeometry(0.075, 0.086, 0.048, collarSegs, 1, true, Math.PI * 0.28, Math.PI * 1.44)
    ),
    materials.woolInnerMat
  );
  collarInner.position.set(0, 0.448, -0.008);
  collarInner.rotation.y = Math.PI;
  group.add(collarInner);

  // 3. Turned-down notched lapels hugging lean chest plane (left & right mirrored cleanly)
  const buildLapel = (side: -1 | 1) => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(side * 0.052, 0.02);
    shape.lineTo(side * 0.064, 0.092);
    shape.lineTo(side * 0.042, 0.118);
    shape.lineTo(side * 0.054, 0.136);
    shape.lineTo(side * 0.016, 0.175);
    shape.lineTo(-side * 0.006, 0.145);
    shape.lineTo(0, 0);

    const lapelGeo = trackGeo(
      new THREE.ExtrudeGeometry(shape, {
        depth: 0.007,
        bevelEnabled: true,
        bevelThickness: 0.0022,
        bevelSize: 0.002,
        bevelSegments: 2,
      })
    );
    const lapel = new THREE.Mesh(lapelGeo, materials.woolLapelMat);
    lapel.position.set(side * 0.016, 0.245, 0.122);
    lapel.rotation.set(-0.08, side * 0.26, side * -0.04);
    lapel.castShadow = castShadow;
    group.add(lapel);
  };
  buildLapel(-1);
  buildLapel(1);

  // 4. Right-shoulder storm flap (gun patch) — iconic noir trench silhouette
  const gunFlapShape = new THREE.Shape();
  gunFlapShape.moveTo(0, 0);
  gunFlapShape.lineTo(0.115, 0.016);
  gunFlapShape.lineTo(0.128, 0.118);
  gunFlapShape.lineTo(0.012, 0.128);
  gunFlapShape.closePath();
  const gunFlapGeo = trackGeo(
    new THREE.ExtrudeGeometry(gunFlapShape, {
      depth: 0.0065,
      bevelEnabled: true,
      bevelThickness: 0.0018,
      bevelSize: 0.0018,
      bevelSegments: 1,
    })
  );
  const gunFlap = new THREE.Mesh(gunFlapGeo, materials.woolLapelMat);
  gunFlap.position.set(0.044, 0.285, 0.119);
  gunFlap.rotation.set(-0.1, 0.16, 0.02);
  gunFlap.castShadow = castShadow;
  group.add(gunFlap);

  // 5. Rear storm yoke cape draped neatly across shoulder blades
  const yokeCurve = new THREE.CylinderGeometry(0.168, 0.184, 0.112, collarSegs, 1, false, -Math.PI * 0.42, Math.PI * 0.84);
  const yoke = new THREE.Mesh(trackGeo(yokeCurve), materials.woolLapelMat);
  yoke.scale.set(1.0, 1.0, 0.72);
  yoke.rotation.y = Math.PI;
  yoke.position.set(0, 0.34, -0.004);
  yoke.castShadow = castShadow;
  group.add(yoke);

  // 6. Subtle shoulder epaulets (restrained width so shoulders stay lean & human)
  [-1, 1].forEach((side) => {
    const ep = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.095, 0.009, 0.032)),
      materials.woolLapelMat
    );
    ep.position.set(side * 0.124, 0.41, 0);
    ep.rotation.z = side * -0.18;
    ep.castShadow = castShadow;
    group.add(ep);
    const epBtn = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.005, 0.005, 0.005, 8)), materials.buttonMat);
    epBtn.position.set(side * 0.088, 0.419, 0);
    group.add(epBtn);
  });

  // 7. Double-breasted overlapping button matrix (low-profile matte horn buttons)
  const btnGeo = trackGeo(new THREE.CylinderGeometry(0.0072, 0.0072, 0.005, 10));
  btnGeo.rotateX(Math.PI / 2);
  const btnRows = [0.22, 0.14, 0.055];
  btnRows.forEach((by) => {
    [-0.044, 0.044].forEach((bx) => {
      const btn = new THREE.Mesh(btnGeo, materials.buttonMat);
      btn.position.set(bx, by, 0.119 + (by > 0.1 ? 0.008 : 0.002));
      group.add(btn);
    });
  });

  // 8. Fitted waist belt with stitched loops & compact brass buckle
  const beltPts: THREE.Vector3[] = [];
  const rxB = 0.151 * wScale;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    beltPts.push(new THREE.Vector3(Math.sin(a) * rxB, 0.0, Math.cos(a) * rzB));
  }
  const beltCurve = new THREE.CatmullRomCurve3(beltPts, true);
  const beltGeo = trackGeo(new THREE.TubeGeometry(beltCurve, 28, 0.0115, 6, true));
  const belt = new THREE.Mesh(beltGeo, materials.woolLapelMat);
  belt.scale.set(1, 1.35, 1);
  belt.position.set(0, -0.005, 0.002);
  belt.castShadow = castShadow;
  group.add(belt);

  // Brass buckle frame
  const buckle = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.016, 0.0028, 6, 4)),
    brassMat
  );
  buckle.rotation.z = Math.PI / 4;
  buckle.position.set(0.008, -0.005, rzB + 0.008);
  group.add(buckle);

  // 9. Angled tailored welt pockets seated cleanly along hip panels
  [-1, 1].forEach((side) => {
    const welt = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.088, 0.016, 0.01)),
      materials.woolLapelMat
    );
    welt.position.set(side * 0.114, -0.095, 0.104);
    welt.rotation.set(-0.08, side * 0.42, side * 0.16);
    group.add(welt);
  });

  // 10. Clean tailored vertical storm-seam placket down the front closure overlap
  const placket = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.007, 0.255, 0.006)),
    materials.woolInnerMat
  );
  placket.position.set(0.022, 0.115, 0.123);
  group.add(placket);
}
