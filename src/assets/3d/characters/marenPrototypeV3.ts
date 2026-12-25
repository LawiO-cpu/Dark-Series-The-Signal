import * as THREE from 'three';
import type { GraphicsPreset } from '../../../types/game';
import type { NoirMaterialLibrary } from '../materials/noirMaterials';
import type { CharacterPbrMaterials } from '../materials/characterMaterials3D';
import type { CharacterFacialBuild, ResolvedCharacterArtSpec } from './characterArtBible';
import { CHARACTER_MORPH_TARGET_NAMES, computeHeadSurfacePoint } from './stylizedCharacterGeometry';
import { createBeveledBoxGeometry } from '../geometry/chamferedGeometry';

function smooth01(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0 || 1e-6)));
  return t * t * (3 - 2 * t);
}

function gauss2(x: number, y: number, cx: number, cy: number, rx: number, ry: number): number {
  const dx = (x - cx) / rx;
  const dy = (y - cy) / ry;
  return Math.exp(-(dx * dx + dy * dy));
}

function gauss3(
  x: number,
  y: number,
  z: number,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number
): number {
  const dx = (x - cx) / rx;
  const dy = (y - cy) / ry;
  const dz = (z - cz) / rz;
  return Math.exp(-(dx * dx + dy * dy + dz * dz));
}

/**
 * Shared local-space facial landmark coordinates for Dr. Maren Halvorsen v3 (`renaissance_v3`).
 * Eyes, eyelids, eyebrows, lips, and delicate wire spectacles all reference these exact values
 * so zero parts float or clip into the indexed facial surface mesh.
 */
export const MAREN_V3_LANDMARKS = {
  /** Center of head cranium in `headGroup` local meters. */
  centerY: 0.148,
  /** Eye socket center Y. */
  eyeY: 0.152,
  /** Eye socket center X magnitude. */
  eyeX: 0.0325,
  /** Eyeball sphere Z center (recessed behind orbital rim, clearly readable). */
  eyeZ: 0.092,
  /** Eyebrow resting Y. */
  browY: 0.178,
  /** Nasal bridge Z right between spectacles lenses. */
  noseBridgeZ: 0.1145,
  noseBridgeY: 0.154,
  /** Mouth oral parting center Y. */
  mouthY: 0.088,
  /** Mouth front surface Z (matches measured indexed head vertex Z = 0.1155m). */
  mouthZ: 0.1155,
  /** Ear base X & Y. */
  earX: 0.084,
  earY: 0.141,
} as const;

export interface MarenV3Materials {
  matteWoolCoat: THREE.MeshPhysicalMaterial;
  matteWoolTrim: THREE.MeshPhysicalMaterial;
  matteHair: THREE.MeshPhysicalMaterial;
  matteHairAccent: THREE.MeshPhysicalMaterial;
  matteScarf: THREE.MeshPhysicalMaterial;
  innerBlouse: THREE.MeshPhysicalMaterial;
  lipMat: THREE.MeshStandardMaterial;
  thinBrass: THREE.MeshStandardMaterial;
  clearLens: THREE.MeshPhysicalMaterial;
  materialsToDispose: THREE.Material[];
}

/**
 * Calibrated matte-first material palette for Maren v3.
 * Eliminates the glossy plastic specular glare on hair, wool coat, and knitwear while
 * keeping crisp metallic accents on brass wire spectacles, hairpin, and locket.
 */
export function createMarenV3Materials(
  spec: ResolvedCharacterArtSpec,
  baseMats: CharacterPbrMaterials,
  isEcho: boolean
): MarenV3Materials {
  const materialsToDispose: THREE.Material[] = [];
  const track = <T extends THREE.Material>(m: T): T => {
    materialsToDispose.push(m);
    return m;
  };

  const coatColor = new THREE.Color(spec.coatHex);
  const coatTrimColor = coatColor.clone().multiplyScalar(0.76);
  const hairColor = new THREE.Color(spec.hairHex);
  const hairHighlight = hairColor.clone().lerp(new THREE.Color(0x5c463a), 0.24);
  const scarfColor = new THREE.Color(spec.scarfHex);
  const blouseColor = new THREE.Color(0xd2c8ba).lerp(coatColor, 0.12);

  const matteWoolCoat = track(
    new THREE.MeshPhysicalMaterial({
      color: coatColor,
      map: baseMats.coatMat.map,
      normalMap: baseMats.coatMat.normalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.91,
      metalness: 0.0,
      clearcoat: 0.0,
      sheen: 0.34,
      sheenRoughness: 0.84,
      sheenColor: new THREE.Color(spec.coatSheenHex).multiplyScalar(0.65),
      transparent: isEcho,
      opacity: isEcho ? 0.62 : 1.0,
      side: THREE.DoubleSide,
    })
  );

  const matteWoolTrim = track(
    new THREE.MeshPhysicalMaterial({
      color: coatTrimColor,
      map: baseMats.coatMat.map,
      normalMap: baseMats.coatMat.normalMap,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughness: 0.94,
      metalness: 0.0,
      clearcoat: 0.0,
      sheen: 0.28,
      sheenRoughness: 0.86,
      sheenColor: new THREE.Color(spec.coatSheenHex).multiplyScalar(0.55),
      transparent: isEcho,
      opacity: isEcho ? 0.62 : 1.0,
      side: THREE.DoubleSide,
    })
  );

  const matteHair = track(
    new THREE.MeshPhysicalMaterial({
      color: hairColor,
      normalMap: baseMats.hairMat.normalMap,
      normalScale: new THREE.Vector2(0.36, 0.18),
      roughness: 0.72,
      metalness: 0.0,
      clearcoat: 0.0,
      sheen: 0.26,
      sheenRoughness: 0.62,
      sheenColor: new THREE.Color(0x8e6b58),
      transparent: isEcho,
      opacity: isEcho ? 0.65 : 1.0,
      side: THREE.DoubleSide,
    })
  );

  const matteHairAccent = track(
    new THREE.MeshPhysicalMaterial({
      color: hairHighlight,
      normalMap: baseMats.hairMat.normalMap,
      normalScale: new THREE.Vector2(0.4, 0.2),
      roughness: 0.68,
      metalness: 0.0,
      clearcoat: 0.0,
      sheen: 0.3,
      sheenRoughness: 0.58,
      sheenColor: new THREE.Color(0x9b7a66),
      transparent: isEcho,
      opacity: isEcho ? 0.65 : 1.0,
      side: THREE.DoubleSide,
    })
  );

  const matteScarf = track(
    new THREE.MeshPhysicalMaterial({
      color: scarfColor,
      map: baseMats.scarfMat.map,
      normalMap: baseMats.scarfMat.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.95,
      metalness: 0.0,
      clearcoat: 0.0,
      sheen: 0.42,
      sheenRoughness: 0.85,
      sheenColor: scarfColor.clone().lerp(new THREE.Color(0xd99ca4), 0.36),
      transparent: isEcho,
      opacity: isEcho ? 0.65 : 1.0,
      side: THREE.DoubleSide,
    })
  );

  const innerBlouse = track(
    new THREE.MeshPhysicalMaterial({
      color: blouseColor,
      roughness: 0.88,
      metalness: 0.0,
      clearcoat: 0.0,
      sheen: 0.28,
      sheenRoughness: 0.82,
      sheenColor: new THREE.Color(0xf0e9de),
      transparent: isEcho,
      opacity: isEcho ? 0.62 : 1.0,
      side: THREE.DoubleSide,
    })
  );

  const lipMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(spec.lipHex).lerp(new THREE.Color(0xa65c58), 0.28),
      roughness: 0.58,
      metalness: 0.0,
      transparent: isEcho,
      opacity: isEcho ? 0.62 : 1.0,
    })
  );

  const thinBrass = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(spec.metalAccentHex),
      roughness: 0.3,
      metalness: 0.84,
      transparent: isEcho,
      opacity: isEcho ? 0.65 : 1.0,
    })
  );

  const clearLens = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xdce8ee,
      roughness: 0.08,
      metalness: 0.0,
      transparent: true,
      opacity: isEcho ? 0.14 : 0.24,
      depthWrite: false,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      side: THREE.DoubleSide,
    })
  );

  return {
    matteWoolCoat,
    matteWoolTrim,
    matteHair,
    matteHairAccent,
    matteScarf,
    innerBlouse,
    lipMat,
    thinBrass,
    clearLens,
    materialsToDispose,
  };
}

/**
 * Evaluates a point on Maren's connected cylindrical-grid facial surface.
 * Integrates cranium, temples, brow ridge, concave orbital sockets, zygomatic cheekbones,
 * full continuous nasal bridge/dorsum/tip/alar wings, philtrum, neutral composed upper/lower lips,
 * recessed oral parting groove, chin, mandible taper, and smooth occipital/submental curve
 * directly into ONE connected indexed mesh — eliminating separate floating nose/chin primitives.
 */
function sampleMarenHeadVertex(
  theta: number, // 0 = +Z face center, +PI/2 = +X right cheek, +-PI = -Z occiput
  v: number, // 0 = neck base (bottom), 1 = cranial crown pole (top)
  face: CharacterFacialBuild
): [number, number, number] {
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  const absT = Math.abs(theta);
  const frontMask = smooth01(1.38, 0.0, absT); // 1 at face center, 0 past ears

  // Non-uniform vertical coordinate mapping anatomical landmarks directly to rows
  const yMin = 0.012; // overlaps smoothly into upper neck / blouse collar
  const yMax = 0.278; // crown apex
  const y = yMin + (yMax - yMin) * v;

  // Base horizontal radii profile from neck → chin → cheek → cranium → crown
  const lowerT = smooth01(0.0, 0.18, v);
  const jawOut = smooth01(0.08, 0.42, v);
  const crownClose = smooth01(0.68, 1.0, v);
  const crownCap = Math.sqrt(Math.max(0.0, 1.0 - crownClose * crownClose));

  // Head width profile (refined oval feminine skull, narrower mandible than cheekbones)
  const jawW = 0.052 + jawOut * 0.032; // widens smoothly from chin to cheekbones
  const neckW = 0.045;
  const rxBase = THREE.MathUtils.lerp(neckW, jawW, lowerT) * crownCap * (face.faceWidth ?? 0.93) / 0.93;

  // Head depth profile (neck cylinder → projecting chin/face → occipital skull fullness)
  const skullDepth = 0.098;
  const neckD = 0.048;
  let rzBase = THREE.MathUtils.lerp(neckD, skullDepth, smooth01(0.02, 0.22, v)) * crownCap;

  // Extra narrowing right at submental throat under chin (v ≈ 0.06..0.16)
  const throatCarve = gauss2(cosT, v, 1.0, 0.10, 0.85, 0.065) * frontMask;

  // Occipital curve behind ears (z < 0)
  const occiput = smooth01(-0.1, -0.95, cosT) * smooth01(0.22, 0.56, v) * smooth01(0.95, 0.62, v);
  rzBase += occiput * 0.018;

  // Base elliptical position before sculpting features
  let x = sinT * rxBase;
  let z = cosT * rzBase;

  // Subtle flat-oval cranium parietal fullness behind temples
  const parietal = gauss3(Math.abs(sinT), v, cosT, 0.85, 0.68, -0.35, 0.35, 0.18, 0.55);
  x += Math.sign(sinT) * parietal * 0.005;

  // Slight temple hollow beside upper forehead
  const templeHollow = gauss2(Math.abs(theta), v, 0.92, 0.64, 0.26, 0.12);
  x -= Math.sign(sinT) * templeHollow * 0.0045;

  // ── Jawline & Chin ──
  // Subtle rounded-oval chin apex projecting forward below lower lip
  const chinProj = gauss2(theta, v, 0.0, 0.215, 0.28, 0.048);
  z += chinProj * 0.0155;
  // Slightly flatten front mandible underside for crisp jaw silhouette
  z -= throatCarve * 0.024;
  // Taper cheeks softly down toward chin (avoid boxy balloon jaw)
  const lowerTaper = smooth01(0.42, 0.15, v) * smooth01(0.15, 0.85, absT);
  x *= 1.0 - lowerTaper * 0.12;

  // Gentle defined gonial jaw angle at sides
  const gonion = gauss2(absT, v, 1.05, 0.27, 0.28, 0.065);
  x += Math.sign(sinT) * gonion * 0.0035;

  // ── Zygomatic Cheekbones ──
  const cheek = gauss2(absT, v, 0.62, 0.445, 0.27, 0.072);
  z += cheek * 0.0105 * (face.cheekboneProminence ?? 1.18) / 1.18;
  x += Math.sign(sinT) * cheek * 0.0072;

  // Very subtle soft cheek fullness (nasolabial plane smooth, zero puffy mannequin cheeks)
  const malar = gauss2(absT, v, 0.44, 0.36, 0.26, 0.08);
  z += malar * 0.0038;

  // ── Forehead & Supraorbital Brow Ridge ──
  const browRidge = gauss2(absT, v, 0.28, 0.618, 0.38, 0.036) * frontMask;
  z += browRidge * 0.0085;
  const glabella = gauss2(theta, v, 0.0, 0.605, 0.14, 0.028);
  z += glabella * 0.0055;
  const foreheadCurve = smooth01(0.60, 0.84, v) * frontMask;
  z += foreheadCurve * 0.0062;

  // ── Recessed Concave Orbital Eye Sockets ──
  const eyeCenterTheta = 0.355;
  const eyeCenterV = 0.528;
  const eyeSocket = gauss2(absT, v, eyeCenterTheta, eyeCenterV, 0.20, 0.056);
  z -= eyeSocket * 0.0155;
  // Subtle lower orbital rim (tear-trough transition into cheekbone)
  const infraOrb = gauss2(absT, v, eyeCenterTheta, eyeCenterV - 0.052, 0.19, 0.02);
  z += infraOrb * 0.0032;

  // ── Integrated Nasal Bridge, Dorsum, Tip & Alar Nostril Wings ──
  // Continuous mesh sculpting — NO floating primitive nose!
  const noseLen = face.noseLength ?? 0.98;
  const noseW = face.noseWidth ?? 0.85;
  const nasionDip = gauss2(theta, v, 0.0, 0.562, 0.095, 0.026);
  z -= nasionDip * 0.0038;

  // Smoothly rising dorsal bridge from nasion (v=0.565) to tip (v=0.415)
  const bridgeVert = smooth01(0.585, 0.425, v) * smooth01(0.378, 0.42, v);
  const bridgeWidth = THREE.MathUtils.lerp(0.088, 0.115, smooth01(0.56, 0.42, v)) * (0.94 + noseW * 0.12);
  const bridgeMask = Math.exp(-(theta * theta) / (bridgeWidth * bridgeWidth));
  // Subtle refined dorsal curve (slightly straight/delicate for Maren)
  const bridgeProfile = smooth01(0.58, 0.425, v);
  const bridgeProj = (0.0065 + bridgeProfile * 0.0175 * noseLen) * bridgeMask * bridgeVert;
  z += bridgeProj;

  // Cartilaginous rounded nasal tip
  const noseTip = gauss2(theta, v, 0.0, 0.412, 0.095 * noseW + 0.012, 0.025);
  z += noseTip * 0.0085;
  // Soft underside of columella returning sharply to philtrum
  const subNasal = gauss2(theta, v, 0.0, 0.376, 0.115, 0.015);
  z -= subNasal * 0.0055;

  // Alar nostril wings flanking the tip
  const alarWing = gauss2(absT, v, 0.145 * noseW + 0.015, 0.398, 0.068, 0.022);
  z += alarWing * 0.0078;
  x += Math.sign(sinT) * alarWing * 0.0046;

  // Tiny recessed nostril openings tucked underneath wings
  const nostril = gauss2(absT, v, 0.098 * noseW + 0.01, 0.384, 0.038, 0.011);
  z -= nostril * 0.0038;

  // ── Philtrum Dimple ──
  const philtrum = gauss2(theta, v, 0.0, 0.342, 0.048, 0.024);
  z -= philtrum * 0.0032;

  // ── Neutral Composed Upper & Lower Lips + Oral Parting Groove (ZERO default smile!) ──
  const mouthW = 0.255 * (face.mouthWidth ?? 0.94);
  const mouthSpan = smooth01(mouthW, mouthW * 0.18, absT);
  const lipFull = face.lipFullness ?? 1.02;

  // Slight soft muzzle convexity beneath mouth so lips rest organically on curved teeth cylinder
  const muzzle = gauss2(theta, v, 0.0, 0.30, 0.34, 0.072);
  z += muzzle * 0.007;

  // Upper lip ridge with delicate Cupid's bow notch at center
  const cupidDip = 1.0 - 0.18 * Math.exp(-(theta * theta) / (0.048 * 0.048));
  const upperLip = Math.exp(-Math.pow((v - 0.304) / 0.0145, 2)) * mouthSpan * cupidDip;
  z += upperLip * 0.0068 * lipFull;

  // Recessed dark oral parting groove — horizontal and neutral composed (no upward smile!)
  const parting = Math.exp(-Math.pow((v - 0.286) / 0.0068, 2)) * smooth01(mouthW * 0.94, mouthW * 0.1, absT);
  z -= parting * 0.0062;

  // Subtle corner modiolus dimples (neutral calm poise)
  const cornerDimple = gauss2(absT, v, mouthW * 0.92, 0.286, 0.042, 0.014);
  z -= cornerDimple * 0.0028;

  // Fuller rounded lower lip cushion
  const lowerLip = Math.exp(-Math.pow((v - 0.268) / 0.017, 2)) * smooth01(mouthW * 0.88, mouthW * 0.15, absT);
  z += lowerLip * 0.0076 * lipFull;

  // Labiomental sulcus (soft hollow between lower lip and chin)
  const mentolabial = gauss2(theta, v, 0.0, 0.244, 0.19, 0.016);
  z -= mentolabial * 0.0044;

  // Subtle organic human asymmetry (restrained, authentic)
  const asym = face.asymmetry ?? 0.25;
  const sideAsym = Math.sin(v * Math.PI * 1.6) * asym * 0.0008;
  x += sideAsym;

  // Keep neck base cleanly centered and rounded for seamless overlap with turtleneck / blouse
  const neckBlend = smooth01(0.11, 0.0, v);
  if (neckBlend > 0) {
    const nx = sinT * 0.046 * (face.neckWidth ?? 0.88) / 0.88;
    const nz = cosT * 0.049 - 0.008;
    x = THREE.MathUtils.lerp(x, nx, neckBlend);
    z = THREE.MathUtils.lerp(z, nz, neckBlend);
  }

  return [x, y, z];
}

/**
 * Generates Dr. Maren Halvorsen's connected cylindrical-grid indexed facial topology mesh
 * with all 10 canonical GPU morph targets (`CHARACTER_MORPH_TARGET_NAMES` order) and
 * smooth recomputed vertex normals.
 */
export function createMarenIndexedHeadGeometry(
  face: CharacterFacialBuild,
  quality: GraphicsPreset
): THREE.BufferGeometry {
  const angSegs = quality === 'performance' ? 28 : quality === 'cinematic' ? 56 : 44;
  const rowSegs = quality === 'performance' ? 22 : quality === 'cinematic' ? 40 : 32;

  // Non-uniform front-biased angular distribution (concentrates quads on nose, eyes & lips!)
  const thetas: number[] = [];
  for (let i = 0; i <= angSegs; i++) {
    const t = i / angSegs; // 0..1
    const s = t * 2 - 1; // -1..1
    // Cubic bias puts ~60% of vertices across the front facial hemisphere
    const biased = Math.sign(s) * Math.pow(Math.abs(s), 1.38);
    thetas.push(biased * Math.PI);
  }

  // Non-uniform vertical distribution clustering extra rings through eyes, nose, lips & chin
  const vs: number[] = [];
  for (let j = 0; j <= rowSegs; j++) {
    const t = j / rowSegs;
    let v = t;
    // Gently pull rows slightly toward facial feature band [0.22..0.60]
    const bandPull = 0.055 * Math.sin(t * Math.PI * 2);
    if (t > 0.08 && t < 0.92) {
      v = THREE.MathUtils.clamp(t - bandPull * (t > 0.42 ? 0.45 : -0.35), 0, 1);
    }
    vs.push(v);
  }
  vs[0] = 0;
  vs[rowSegs] = 1;
  // Ensure strictly monotonic ascending v
  for (let j = 1; j < rowSegs; j++) {
    if (vs[j] <= vs[j - 1]) vs[j] = vs[j - 1] + 0.002;
  }

  const stride = angSegs + 1;
  const vertCount = stride * (rowSegs + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  // Build morph arrays matching exact canonical order
  const morphMap: Record<(typeof CHARACTER_MORPH_TARGET_NAMES)[number], Float32Array> = {
    brow_raise: new Float32Array(vertCount * 3),
    brow_furrow: new Float32Array(vertCount * 3),
    cheek_squint: new Float32Array(vertCount * 3),
    jaw_open: new Float32Array(vertCount * 3),
    mouth_frown: new Float32Array(vertCount * 3),
    mouth_smile: new Float32Array(vertCount * 3),
    brow_concern: new Float32Array(vertCount * 3),
    lid_close: new Float32Array(vertCount * 3),
    nose_sneer: new Float32Array(vertCount * 3),
    lip_press: new Float32Array(vertCount * 3),
  };

  for (let j = 0; j <= rowSegs; j++) {
    const v = vs[j];
    for (let i = 0; i <= angSegs; i++) {
      const idx = j * stride + i;
      const theta = thetas[i];
      const [x, y, z] = sampleMarenHeadVertex(theta, v, face);

      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      uvs[idx * 2] = (theta + Math.PI) / (Math.PI * 2);
      uvs[idx * 2 + 1] = v;

      // Author GPU morph target deltas directly on connected facial topology
      const absT = Math.abs(theta);
      const front = smooth01(1.15, 0.0, absT);
      const o = idx * 3;

      // brow_raise
      const browArchW = gauss2(absT, v, 0.30, 0.625, 0.25, 0.048) * front;
      morphMap.brow_raise[o + 1] = browArchW * 0.011;
      morphMap.brow_raise[o + 2] = browArchW * 0.002;

      // brow_furrow
      const innerBrowW = gauss2(absT, v, 0.16, 0.612, 0.18, 0.042) * front;
      morphMap.brow_furrow[o] = -Math.sign(theta) * innerBrowW * 0.004;
      morphMap.brow_furrow[o + 1] = -innerBrowW * 0.0085;
      morphMap.brow_furrow[o + 2] = innerBrowW * 0.0028;

      // cheek_squint
      const cheekW = gauss2(absT, v, 0.45, 0.435, 0.24, 0.068) * front;
      morphMap.cheek_squint[o + 1] = cheekW * 0.0072;
      morphMap.cheek_squint[o + 2] = cheekW * 0.0034;

      // jaw_open
      const jawDropW = smooth01(0.30, 0.15, v) * smooth01(1.2, 0.0, absT);
      morphMap.jaw_open[o + 1] = -jawDropW * 0.017;
      morphMap.jaw_open[o + 2] = -jawDropW * 0.0048;

      // mouth_frown
      const cornerW = gauss2(absT, v, 0.22, 0.285, 0.14, 0.036) * front;
      morphMap.mouth_frown[o + 1] = -cornerW * 0.0068;
      morphMap.mouth_frown[o + 2] = -cornerW * 0.0014;

      // mouth_smile
      morphMap.mouth_smile[o] = Math.sign(theta) * cornerW * 0.0042;
      morphMap.mouth_smile[o + 1] = cornerW * 0.0064;
      morphMap.mouth_smile[o + 2] = cornerW * 0.002;

      // brow_concern
      const concernIn = gauss2(absT, v, 0.14, 0.618, 0.15, 0.038) * front;
      const concernOut = gauss2(absT, v, 0.42, 0.615, 0.18, 0.038) * front;
      morphMap.brow_concern[o + 1] = concernIn * 0.009 - concernOut * 0.0038;

      // lid_close
      const lidW = gauss2(absT, v, 0.355, 0.556, 0.14, 0.025) * front;
      morphMap.lid_close[o + 1] = -lidW * 0.006;
      morphMap.lid_close[o + 2] = lidW * 0.0022;

      // nose_sneer
      const sneerW = gauss2(absT, v, 0.16, 0.42, 0.10, 0.032) * front;
      morphMap.nose_sneer[o + 1] = sneerW * 0.0052;
      morphMap.nose_sneer[o + 2] = sneerW * 0.0022;

      // lip_press
      const lipU = gauss2(absT, v, 0.0, 0.304, 0.24, 0.022) * front;
      const lipL = gauss2(absT, v, 0.0, 0.268, 0.24, 0.022) * front;
      morphMap.lip_press[o + 1] = -lipU * 0.0028 + lipL * 0.0028;
      morphMap.lip_press[o + 2] = -(lipU + lipL) * 0.0022;
    }
  }

  // Ensure crown apex seam sits exactly on center axis (0, yMax, 0) with closed pole
  const crownOffset = rowSegs * stride;
  for (let i = 0; i <= angSegs; i++) {
    const idx = crownOffset + i;
    positions[idx * 3] = 0;
    positions[idx * 3 + 1] = 0.278;
    positions[idx * 3 + 2] = 0;
  }

  const indices: number[] = [];
  for (let j = 0; j < rowSegs; j++) {
    for (let i = 0; i < angSegs; i++) {
      const a = j * stride + i;
      const b = a + 1;
      const c = (j + 1) * stride + i;
      const d = c + 1;
      // Outward-facing CCW winding around +Y with theta increasing from -PI to +PI via +Z
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  geo.morphAttributes.position = CHARACTER_MORPH_TARGET_NAMES.map((name) => {
    const attr = new THREE.Float32BufferAttribute(morphMap[name], 3);
    attr.name = name;
    return attr;
  });

  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a delicate horizontal tinted lip-surface patch hugging Maren's integrated
 * lips & oral parting line so her calm neutral mouth reads clearly at character studio distance
 * without protruding like a separate cartoon tube.
 */
export function createMarenIntegratedLipGeometry(
  face: CharacterFacialBuild,
  quality: GraphicsPreset
): THREE.BufferGeometry {
  const segsU = quality === 'performance' ? 14 : 22;
  const segsV = 6;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const mouthW = 0.235 * (face.mouthWidth ?? 0.94);
  const vMin = 0.256;
  const vMax = 0.314;

  for (let j = 0; j <= segsV; j++) {
    const tv = j / segsV;
    const v = THREE.MathUtils.lerp(vMin, vMax, tv);
    for (let i = 0; i <= segsU; i++) {
      const tu = i / segsU;
      const theta = THREE.MathUtils.lerp(-mouthW, mouthW, tu);
      const [x, y, z] = sampleMarenHeadVertex(theta, v, face);
      // Taper offset smoothly to 0 at edges so lips fade cleanly into cheek skin
      const edgeFade = smooth01(0.0, 0.22, tu) * smooth01(1.0, 0.78, tu) * smooth01(0.0, 0.22, tv) * smooth01(1.0, 0.78, tv);
      const cupidMask = Math.exp(-Math.pow(tu - 0.5, 2) / 0.015);
      const upperDip = tv > 0.75 ? -cupidMask * 0.0014 : 0;
      positions.push(
        x,
        y - MAREN_V3_LANDMARKS.mouthY + upperDip,
        z - MAREN_V3_LANDMARKS.mouthZ + 0.0009 + edgeFade * 0.0012
      );
      uvs.push(tu, tv);
    }
  }

  const stride = segsU + 1;
  for (let j = 0; j < segsV; j++) {
    for (let i = 0; i < segsU; i++) {
      const a = j * stride + i;
      const b = a + 1;
      const c = (j + 1) * stride + i;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a delicate dark recessed oral parting crease nested cleanly inside Maren's lips.
 */
export function createMarenOralCreaseGeometry(
  face: CharacterFacialBuild,
  quality: GraphicsPreset
): THREE.BufferGeometry {
  const segs = quality === 'performance' ? 12 : 20;
  const mouthW = 0.205 * (face.mouthWidth ?? 0.94);
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segs; i++) {
    const tu = i / segs;
    const theta = THREE.MathUtils.lerp(-mouthW, mouthW, tu);
    const [x, y, z] = sampleMarenHeadVertex(theta, 0.286, face);
    // Neutral composed gentle arch — zero smile upturn
    const neutralDip = Math.cos((tu - 0.5) * Math.PI) * 0.0004 - Math.pow((tu - 0.5) * 2, 2) * 0.0006;
    pts.push(new THREE.Vector3(x, y - MAREN_V3_LANDMARKS.mouthY + neutralDip, z - MAREN_V3_LANDMARKS.mouthZ + 0.0018));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, segs, 0.00155, 6, false);
}

/**
 * Lofted curved tapered ribbon lock built along a `CatmullRomCurve3` with a soft lenticular
 * cross-section (thicker center spine, feather-tapered side edges, tapered root & tip).
 */
function buildTaperedHairRibbonGeometry(
  controlPoints: Array<[number, number, number]>,
  options: {
    width: number;
    thickness: number;
    tubularSegs: number;
    radialSegs?: number;
    taperStart?: number;
    taperEnd?: number;
  }
): THREE.BufferGeometry {
  const pts = controlPoints.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
  const segs = options.tubularSegs;
  const rad = options.radialSegs ?? 6;
  const tStart = options.taperStart ?? 0.38;
  const tEnd = options.taperEnd ?? 0.14;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const upRef = new THREE.Vector3(0, 1, 0);
  const altRef = new THREE.Vector3(0, 0, 1);

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();

    // Orient ribbon flat face radially outward from skull center (0, 0.008, -0.008)
    const radialOut = new THREE.Vector3(p.x, p.y - 0.008, p.z + 0.008);
    if (radialOut.lengthSq() < 1e-6) radialOut.copy(altRef);
    radialOut.normalize();

    const side = new THREE.Vector3().crossVectors(tangent, radialOut);
    if (side.lengthSq() < 1e-6) side.crossVectors(tangent, upRef);
    side.normalize();
    const out = new THREE.Vector3().crossVectors(side, tangent).normalize();

    // Smooth lenticular width & thickness envelope along strand length
    const envelopeStart = smooth01(0.0, 0.16, t) * (1 - tStart) + tStart;
    const envelopeEnd = smooth01(1.0, 0.72, t) * (1 - tEnd) + tEnd;
    const bell = Math.min(envelopeStart, envelopeEnd);
    const w = options.width * bell * 0.5;
    const h = options.thickness * bell * 0.5;

    for (let j = 0; j <= rad; j++) {
      const ang = (j / rad) * Math.PI * 2;
      const sx = Math.cos(ang) * w;
      const sy = Math.sin(ang) * h;
      positions.push(
        p.x + side.x * sx + out.x * sy,
        p.y + side.y * sx + out.y * sy,
        p.z + side.z * sx + out.z * sy
      );
      uvs.push(j / rad, t);
    }
  }

  const stride = rad + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < rad; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, c, d, a, d, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates Maren's recessed dark matte scalp shell strictly inside her layered hair ribbons
 * while clearing her sculpted forehead surface by >= +6mm (zero forehead clipping or z-fighting).
 */
function buildMarenScalpFoundationGeometry(
  face: CharacterFacialBuild,
  quality: GraphicsPreset
): THREE.BufferGeometry {
  const angSegs = quality === 'performance' ? 20 : 32;
  const latSegs = quality === 'performance' ? 12 : 18;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Reference forehead clearance point required by QA checks
  const refForehead = computeHeadSurfacePoint(0, 0.55, 0.835, face);
  const minFrontZ = refForehead[2] + 0.011; // strictly >= +11mm forward clearance

  for (let j = 0; j <= latSegs; j++) {
    const vLat = j / latSegs; // 0 = lower hairline edge, 1 = crown apex
    for (let i = 0; i <= angSegs; i++) {
      const u = i / angSegs;
      const theta = THREE.MathUtils.lerp(-Math.PI, Math.PI, u);
      const absT = Math.abs(theta);
      const front = smooth01(1.35, 0.0, absT);

      // High off-center parted hairline clearing brows & temples cleanly; deep nape on back
      const partOffset = Math.exp(-Math.pow(theta + 0.24, 2) / 0.06) * 0.05;
      const frontHairlineV = 0.74 + partOffset;
      const templeHairlineV = 0.71;
      const backHairlineV = 0.26;
      const hairlineV =
        absT < 1.08
          ? THREE.MathUtils.lerp(frontHairlineV, templeHairlineV, smooth01(0.0, 1.08, absT))
          : THREE.MathUtils.lerp(templeHairlineV, backHairlineV, smooth01(1.08, Math.PI * 0.72, absT));

      const v = THREE.MathUtils.lerp(hairlineV, 1.0, vLat);
      const [hx, hy, hz] = sampleMarenHeadVertex(theta, v, face);

      // Convert from headGroup space to hairSwayGroup local space (offset y = 0.148, z = 0.004)
      let x = hx * 1.06;
      let y = hy - MAREN_V3_LANDMARKS.centerY + 0.004 + vLat * 0.005;
      let z = hz - 0.004;

      const outLen = Math.hypot(x, y, z) || 1;
      const inflate = 0.0085 + 0.004 * (1 - front * 0.4);
      x += (x / outLen) * inflate;
      y += (y / outLen) * inflate;
      z += (z / outLen) * inflate;

      // Guarantee front crown scalp cleanly clears forehead reference point in hairSwayGroup space
      if (absT < 0.42 && vLat < 0.35) {
        const minLocalZ = minFrontZ - 0.004 - absT * 0.035;
        if (z < minLocalZ && v < 0.82) z = minLocalZ;
      }

      positions.push(x, y, z);
      uvs.push(u, vLat);
    }
  }

  const stride = angSegs + 1;
  for (let j = 0; j < latSegs; j++) {
    for (let i = 0; i < angSegs; i++) {
      const a = j * stride + i;
      const b = a + 1;
      const c = (j + 1) * stride + i;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds Maren's layered sculptural hair mass from 24 curved, tapered `CatmullRomCurve3`
 * hair lock ribbons flowing from an off-center left part into cheek-framing bob curtains,
 * rear occipital sweeps, and a firmly seated twisted rear chignon bun with brass hairpin.
 *
 * Notice: Hairpin is placed strictly inside the REAR bun (z < -0.115), NEVER near the forehead.
 */
export function buildMarenSculpturalHairGroup(params: {
  hairSwayGroup: THREE.Group;
  face: CharacterFacialBuild;
  v3Mats: MarenV3Materials;
  quality: GraphicsPreset;
  castShadow: boolean;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
}): void {
  const { hairSwayGroup, face, v3Mats, quality, castShadow, trackGeo } = params;
  const segs = quality === 'performance' ? 10 : quality === 'cinematic' ? 18 : 14;
  const radSegs = quality === 'performance' ? 5 : 7;

  // 1. Recessed matte scalp foundation shell (strictly clears forehead surface)
  const scalp = new THREE.Mesh(
    trackGeo(buildMarenScalpFoundationGeometry(face, quality)),
    v3Mats.matteHair
  );
  scalp.name = 'maren_scalp_shell';
  scalp.castShadow = castShadow;
  scalp.receiveShadow = true;
  hairSwayGroup.add(scalp);

  const addRibbon = (
    name: string,
    pts: Array<[number, number, number]>,
    width: number,
    thickness: number,
    accent = false
  ) => {
    const geo = trackGeo(
      buildTaperedHairRibbonGeometry(pts, {
        width,
        thickness,
        tubularSegs: segs,
        radialSegs: radSegs,
        taperStart: 0.45,
        taperEnd: 0.16,
      })
    );
    const mesh = new THREE.Mesh(geo, accent ? v3Mats.matteHairAccent : v3Mats.matteHair);
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    hairSwayGroup.add(mesh);
  };

  // Off-center left side part anchor (local to hairSwayGroup centered at y=0.148, z=0.004)
  // 2. Swept front curtain bangs parting cleanly wide past temples (zero brow/spectacle occlusion!)
  addRibbon(
    'maren_lock_front_right_1',
    [
      [-0.02, 0.132, 0.048],
      [0.024, 0.126, 0.072],
      [0.076, 0.098, 0.064],
      [0.106, 0.042, 0.036],
      [0.106, -0.028, 0.016],
    ],
    0.038,
    0.016,
    true
  );
  addRibbon(
    'maren_lock_front_right_2',
    [
      [-0.01, 0.136, 0.032],
      [0.044, 0.128, 0.058],
      [0.092, 0.09, 0.048],
      [0.108, 0.022, 0.024],
      [0.106, -0.042, 0.004],
    ],
    0.038,
    0.015,
    false
  );
  addRibbon(
    'maren_lock_front_left_1',
    [
      [-0.024, 0.132, 0.046],
      [-0.06, 0.124, 0.066],
      [-0.094, 0.094, 0.056],
      [-0.106, 0.034, 0.03],
      [-0.104, -0.034, 0.012],
    ],
    0.036,
    0.016,
    true
  );
  addRibbon(
    'maren_lock_front_left_2',
    [
      [-0.024, 0.136, 0.024],
      [-0.072, 0.122, 0.046],
      [-0.1, 0.076, 0.034],
      [-0.108, 0.01, 0.014],
      [-0.104, -0.05, -0.006],
    ],
    0.04,
    0.015,
    false
  );

  // 3. Soft wispy cheek-framing side locks draping cleanly beside temples & jawline
  [-1, 1].forEach((s) => {
    addRibbon(
      `maren_lock_cheek_${s < 0 ? 'l' : 'r'}`,
      [
        [s * 0.088, 0.078, 0.03],
        [s * 0.099, 0.032, 0.026],
        [s * 0.098, -0.024, 0.022],
        [s * 0.088, -0.068, 0.01],
        [s * 0.074, -0.092, -0.008],
      ],
      0.032,
      0.013,
      true
    );
    addRibbon(
      `maren_lock_temple_sweep_${s < 0 ? 'l' : 'r'}`,
      [
        [s * 0.066, 0.114, 0.004],
        [s * 0.099, 0.078, -0.01],
        [s * 0.102, 0.02, -0.04],
        [s * 0.084, -0.022, -0.078],
        [s * 0.036, -0.018, -0.108],
      ],
      0.048,
      0.016,
      false
    );
  });

  // 4. Layered crown / parietal sweeping strands running back toward chignon
  const crownOffsets = [-0.052, -0.022, 0.008, 0.038, 0.066];
  crownOffsets.forEach((ox, idx) => {
    const spread = ox * 1.18;
    addRibbon(
      `maren_lock_crown_${idx}`,
      [
        [ox * 0.65, 0.132, 0.036 - Math.abs(ox) * 0.3],
        [ox * 0.95, 0.132, -0.018],
        [spread, 0.104, -0.076],
        [ox * 0.72, 0.048, -0.108],
        [ox * 0.28, -0.006, -0.114],
      ],
      0.042,
      0.017,
      idx % 2 === 0
    );
  });

  // 5. Rear occipital sweep layers framing lower nape cleanly
  const napeAngles = [-0.078, -0.05, -0.022, 0.01, 0.042, 0.072];
  napeAngles.forEach((nx, idx) => {
    addRibbon(
      `maren_lock_nape_${idx}`,
      [
        [nx * 1.12, 0.064, -0.072],
        [nx * 1.05, 0.01, -0.098],
        [nx * 0.85, -0.048, -0.096],
        [nx * 0.56, -0.088, -0.084],
      ],
      0.042,
      0.016,
      idx % 3 === 1
    );
  });

  // 6. Sculpted twisted chignon bun firmly seated at the BACK of the skull (z = -0.128)
  const bunTwist1Pts: Array<[number, number, number]> = [];
  const bunTwist2Pts: Array<[number, number, number]> = [];
  const twistSteps = 14;
  for (let i = 0; i <= twistSteps; i++) {
    const a = (i / twistSteps) * Math.PI * 2.15;
    const r = 0.032 + 0.014 * Math.sin((i / twistSteps) * Math.PI);
    bunTwist1Pts.push([
      Math.cos(a) * r * 1.08,
      -0.01 + Math.sin(a) * r * 0.92,
      -0.124 + Math.sin(a * 2) * 0.008 - 0.014 * Math.sin((i / twistSteps) * Math.PI),
    ]);
    const a2 = a + Math.PI * 0.85;
    bunTwist2Pts.push([
      Math.cos(a2) * r * 0.82,
      -0.01 + Math.sin(a2) * r * 0.72,
      -0.132 - Math.cos(a2) * 0.006,
    ]);
  }
  addRibbon('maren_chignon_coil_outer', bunTwist1Pts, 0.034, 0.022, false);
  addRibbon('maren_chignon_coil_inner', bunTwist2Pts, 0.028, 0.019, true);

  // Subtle brass hairpin strictly anchored INSIDE the rear chignon bun (z ≈ -0.134)
  const pinShaft = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0024, 0.0032, 0.118, 8)),
    v3Mats.thinBrass
  );
  pinShaft.name = 'maren_rear_hairpin';
  pinShaft.position.set(0.004, -0.008, -0.136);
  pinShaft.rotation.set(0.08, 0.12, 0.72);
  hairSwayGroup.add(pinShaft);

  const pinFinial = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.0072, 10, 8)),
    v3Mats.thinBrass
  );
  pinFinial.name = 'maren_rear_hairpin_finial';
  pinFinial.position.set(-0.035, 0.035, -0.141);
  hairSwayGroup.add(pinFinial);
}

/**
 * Helper building a curved, extruded-thickness wool coat panel lofted over cylindrical angle range.
 */
function buildCurvedCoatPanelGeometry(params: {
  thetaStart: number;
  thetaEnd: number;
  yTop: number;
  yBot: number;
  rxTop: number;
  rzTop: number;
  rxWaist: number;
  rzWaist: number;
  rxBot: number;
  rzBot: number;
  thickness: number;
  angSegs: number;
  rowSegs: number;
  drapeAmp?: number;
}): THREE.BufferGeometry {
  const {
    thetaStart,
    thetaEnd,
    yTop,
    yBot,
    rxTop,
    rzTop,
    rxWaist,
    rzWaist,
    rxBot,
    rzBot,
    thickness,
    angSegs,
    rowSegs,
    drapeAmp = 0.0055,
  } = params;

  const evalShell = (tAng: number, tRow: number, isOuter: boolean): [number, number, number] => {
    const theta = THREE.MathUtils.lerp(thetaStart, thetaEnd, tAng);
    const y = THREE.MathUtils.lerp(yTop, yBot, tRow);

    // Waist cinch at tRow ≈ 0.36, natural A-line swing below hips (never rigid inverted cone!)
    let rx: number;
    let rz: number;
    if (tRow < 0.36) {
      const u = tRow / 0.36;
      const e = smooth01(0, 1, u);
      rx = THREE.MathUtils.lerp(rxTop, rxWaist, e);
      rz = THREE.MathUtils.lerp(rzTop, rzWaist, e);
    } else {
      const u = (tRow - 0.36) / 0.64;
      const e = Math.pow(u, 0.85);
      rx = THREE.MathUtils.lerp(rxWaist, rxBot, e);
      rz = THREE.MathUtils.lerp(rzWaist, rzBot, e);
    }

    // Subtle vertical wool drape folds increasing gently toward hem
    const fold = Math.sin(theta * 5.0 + 0.4) * drapeAmp * smooth01(0.28, 1.0, tRow);
    const offset = isOuter ? 0 : -thickness;
    const x = Math.sin(theta) * (rx + fold + offset);
    const z = Math.cos(theta) * (rz + fold * 0.85 + offset);
    return [x, y, z];
  };

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const stride = angSegs + 1;
  const ringCount = rowSegs + 1;
  const outerBase = 0;
  const innerBase = stride * ringCount;

  // Outer vertices
  for (let j = 0; j <= rowSegs; j++) {
    const tv = j / rowSegs;
    for (let i = 0; i <= angSegs; i++) {
      const tu = i / angSegs;
      const [x, y, z] = evalShell(tu, tv, true);
      positions.push(x, y, z);
      uvs.push(tu, tv);
    }
  }
  // Inner vertices
  for (let j = 0; j <= rowSegs; j++) {
    const tv = j / rowSegs;
    for (let i = 0; i <= angSegs; i++) {
      const tu = i / angSegs;
      const [x, y, z] = evalShell(tu, tv, false);
      positions.push(x, y, z);
      uvs.push(tu, tv);
    }
  }

  for (let j = 0; j < rowSegs; j++) {
    for (let i = 0; i < angSegs; i++) {
      const a = outerBase + j * stride + i;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, d, a, d, b);

      const ia = innerBase + j * stride + i;
      const ib = ia + 1;
      const ic = ia + stride;
      const id = ic + 1;
      indices.push(ia, id, ic, ia, ib, id);
    }
  }

  // Cap left & right vertical seams so real front opening displays thick wool fabric edge
  for (let j = 0; j < rowSegs; j++) {
    const lO1 = outerBase + j * stride;
    const lO2 = lO1 + stride;
    const lI1 = innerBase + j * stride;
    const lI2 = lI1 + stride;
    indices.push(lO1, lI1, lI2, lO1, lI2, lO2);

    const rO1 = outerBase + j * stride + angSegs;
    const rO2 = rO1 + stride;
    const rI1 = innerBase + j * stride + angSegs;
    const rI2 = rI1 + stride;
    indices.push(rO1, rO2, rI2, rO1, rI2, rI1);
  }

  // Cap turned-under bottom hem edge
  for (let i = 0; i < angSegs; i++) {
    const bO1 = outerBase + rowSegs * stride + i;
    const bO2 = bO1 + 1;
    const bI1 = innerBase + rowSegs * stride + i;
    const bI2 = bI1 + 1;
    indices.push(bO1, bI1, bI2, bO1, bI2, bO2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds Maren's separate wearable garment layers:
 * 1. `maren_inner_blouse` — cream knit turtleneck & fitted chest bodice visible inside coat opening.
 * 2. `wardrobe_outer_coat` — curved left/right wool front panels with real opening, rear panel
 *    with kick-vent split, softly folded collar/notched lapels hugging chest, waist belt, horn/brass
 *    buttons, angled welt pocket flaps, and cross-body leather folio satchel.
 * 3. `maren_folded_scarf` — continuous spline-lofted flat folded burgundy cloth ribbon scarf with
 *    overlap tuck and asymmetric fringed draped tail (zero torus donut!).
 */
export function buildMarenStructuredWardrobeGroup(params: {
  spec: ResolvedCharacterArtSpec;
  torso: THREE.Group;
  coatHem: THREE.Group;
  v3Mats: MarenV3Materials;
  baseMats: CharacterPbrMaterials;
  mats: NoirMaterialLibrary;
  quality: GraphicsPreset;
  castShadow: boolean;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
}): void {
  const { spec, torso, coatHem, v3Mats, baseMats, quality, castShadow, trackGeo } = params;
  const angSegs = quality === 'performance' ? 10 : quality === 'cinematic' ? 18 : 14;
  const rowSegs = quality === 'performance' ? 10 : quality === 'cinematic' ? 16 : 12;
  const chestW = spec.chestWidthScale;
  const waistW = spec.waistTaperScale;
  const hipW = spec.hipWidthScale;

  // ── 1. Separate Inner Knit Turtleneck Blouse (remains visible when outer coat is hidden!) ──
  const innerBlouseGroup = new THREE.Group();
  innerBlouseGroup.name = 'maren_inner_blouse';
  torso.add(innerBlouseGroup);

  const turtleneck = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.056, 0.068, 0.088, Math.max(16, angSegs + 4))),
    v3Mats.innerBlouse
  );
  turtleneck.position.set(0, 0.456, -0.004);
  turtleneck.castShadow = castShadow;
  innerBlouseGroup.add(turtleneck);

  const innerBodice = new THREE.Mesh(
    trackGeo(
      new THREE.CylinderGeometry(
        0.132 * chestW,
        0.118 * waistW,
        0.38,
        Math.max(16, angSegs + 4)
      )
    ),
    v3Mats.innerBlouse
  );
  innerBodice.scale.set(1.0, 1.0, 0.72);
  innerBodice.position.set(0, 0.24, 0.012);
  innerBodice.castShadow = castShadow;
  innerBlouseGroup.add(innerBodice);

  // Subtle brass locket resting over the cream turtleneck bodice
  const locketChainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.046, 0.445, 0.032),
    new THREE.Vector3(-0.022, 0.372, 0.098),
    new THREE.Vector3(0, 0.338, 0.111),
    new THREE.Vector3(0.022, 0.372, 0.098),
    new THREE.Vector3(0.046, 0.445, 0.032),
  ]);
  const locketChain = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(locketChainCurve, 18, 0.0022, 6, false)),
    v3Mats.thinBrass
  );
  innerBlouseGroup.add(locketChain);

  const locket = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.006, 14)),
    v3Mats.thinBrass
  );
  locket.rotation.x = Math.PI / 2 - 0.15;
  locket.position.set(0, 0.332, 0.112);
  innerBlouseGroup.add(locket);

  // ── 2. Structured Separate Wool Coat Panels (`wardrobe_outer_coat`) ──
  const coatGroup = new THREE.Group();
  coatGroup.name = 'wardrobe_outer_coat';
  torso.add(coatGroup);

  // Note: panel coords sit inside `torso` (y=0 at waist, y=0.42 shoulders, y=-0.34 knee-length hem)
  const panelOpts = {
    yTop: 0.416,
    yBot: 0.015,
    rxTop: 0.168 * chestW,
    rzTop: 0.116,
    rxWaist: 0.148 * waistW,
    rzWaist: 0.104,
    rxBot: 0.166 * hipW,
    rzBot: 0.116,
    thickness: 0.012,
    angSegs,
    rowSegs,
    drapeAmp: 0.0038,
  };

  // Upper Left & Right Front Panels with a genuine vertical center opening revealing blouse
  const leftUpperFront = new THREE.Mesh(
    trackGeo(
      buildCurvedCoatPanelGeometry({
        ...panelOpts,
        thetaStart: -Math.PI * 0.62,
        thetaEnd: -0.24,
      })
    ),
    v3Mats.matteWoolCoat
  );
  leftUpperFront.name = 'coat_panel_left_front';
  leftUpperFront.castShadow = castShadow;
  leftUpperFront.receiveShadow = true;
  coatGroup.add(leftUpperFront);

  const rightUpperFront = new THREE.Mesh(
    trackGeo(
      buildCurvedCoatPanelGeometry({
        ...panelOpts,
        thetaStart: 0.24,
        thetaEnd: Math.PI * 0.62,
      })
    ),
    v3Mats.matteWoolCoat
  );
  rightUpperFront.name = 'coat_panel_right_front';
  rightUpperFront.castShadow = castShadow;
  rightUpperFront.receiveShadow = true;
  coatGroup.add(rightUpperFront);

  // Lower Coat Skirt Panels attached to `coatHem` (so walking sways hem smoothly!)
  const skirtPanelOpts = {
    yTop: 0.006,
    yBot: -0.345,
    rxTop: 0.162 * hipW,
    rzTop: 0.114,
    rxWaist: 0.172 * hipW,
    rzWaist: 0.122,
    rxBot: 0.198 * hipW,
    rzBot: 0.142,
    thickness: 0.012,
    angSegs,
    rowSegs: Math.max(8, Math.round(rowSegs * 0.85)),
    drapeAmp: 0.0062,
  };

  const leftSkirt = new THREE.Mesh(
    trackGeo(
      buildCurvedCoatPanelGeometry({
        ...skirtPanelOpts,
        thetaStart: -Math.PI * 0.94,
        thetaEnd: -0.18,
      })
    ),
    v3Mats.matteWoolCoat
  );
  leftSkirt.name = 'coat_skirt_left';
  leftSkirt.castShadow = castShadow;
  leftSkirt.receiveShadow = true;
  coatHem.add(leftSkirt);

  const rightSkirt = new THREE.Mesh(
    trackGeo(
      buildCurvedCoatPanelGeometry({
        ...skirtPanelOpts,
        thetaStart: 0.18,
        thetaEnd: Math.PI * 0.94,
      })
    ),
    v3Mats.matteWoolCoat
  );
  rightSkirt.name = 'coat_skirt_right';
  rightSkirt.castShadow = castShadow;
  rightSkirt.receiveShadow = true;
  coatHem.add(rightSkirt);

  // Curved tailored upper back yoke panel
  const upperBack = new THREE.Mesh(
    trackGeo(
      buildCurvedCoatPanelGeometry({
        ...panelOpts,
        thetaStart: Math.PI * 0.58,
        thetaEnd: Math.PI * 1.42,
        drapeAmp: 0.0032,
      })
    ),
    v3Mats.matteWoolCoat
  );
  upperBack.name = 'coat_panel_back';
  upperBack.castShadow = castShadow;
  upperBack.receiveShadow = true;
  coatGroup.add(upperBack);

  // Rolled curved collar band hugging back & sides of neck cleanly (zero boxy cylinder!)
  const collarCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.072, 0.415, 0.068),
    new THREE.Vector3(-0.098, 0.436, 0.015),
    new THREE.Vector3(-0.068, 0.452, -0.068),
    new THREE.Vector3(0.0, 0.458, -0.088),
    new THREE.Vector3(0.068, 0.452, -0.068),
    new THREE.Vector3(0.098, 0.436, 0.015),
    new THREE.Vector3(0.072, 0.415, 0.068),
  ]);
  const collarLeaf = new THREE.Mesh(
    trackGeo(
      buildTaperedHairRibbonGeometry(
        collarCurve.getPoints(16).map((p) => [p.x, p.y, p.z]),
        {
          width: 0.056,
          thickness: 0.015,
          tubularSegs: 18,
          radialSegs: 8,
          taperStart: 0.55,
          taperEnd: 0.55,
        }
      )
    ),
    v3Mats.matteWoolTrim
  );
  collarLeaf.name = 'coat_rolled_collar';
  collarLeaf.castShadow = castShadow;
  coatGroup.add(collarLeaf);

  // Softly folded notched lapels lying flush down left/right front chest opening
  [-1, 1].forEach((s) => {
    const lapelPts: Array<[number, number, number]> = [
      [s * 0.064, 0.418, 0.076],
      [s * 0.076, 0.362, 0.11],
      [s * 0.062, 0.285, 0.119],
      [s * 0.044, 0.195, 0.116],
      [s * 0.036, 0.105, 0.11],
    ];
    const lapel = new THREE.Mesh(
      trackGeo(
        buildTaperedHairRibbonGeometry(lapelPts, {
          width: 0.046,
          thickness: 0.012,
          tubularSegs: 12,
          radialSegs: 6,
          taperStart: 0.72,
          taperEnd: 0.48,
        })
      ),
      v3Mats.matteWoolTrim
    );
    lapel.name = `coat_lapel_${s < 0 ? 'left' : 'right'}`;
    lapel.castShadow = castShadow;
    coatGroup.add(lapel);
  });

  // Double-breasted antique brass coat buttons seated flush along inner panel edges
  const btnGeo = trackGeo(new THREE.CylinderGeometry(0.0085, 0.0085, 0.006, 10));
  btnGeo.rotateX(Math.PI / 2);
  [0.24, 0.16, 0.085].forEach((by) => {
    [-0.048, 0.048].forEach((bx) => {
      const btn = new THREE.Mesh(btnGeo, v3Mats.thinBrass);
      btn.position.set(bx, by, 0.116);
      coatGroup.add(btn);
    });
  });

  // Angled welt pocket flaps curving along hip front
  [-1, 1].forEach((s) => {
    const flap = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.076, 0.022, 0.012, 0.004, 1)),
      v3Mats.matteWoolTrim
    );
    flap.position.set(s * 0.112 * hipW, -0.055, 0.11);
    flap.rotation.set(0.08, s * 0.34, s * -0.1);
    coatHem.add(flap);
  });

  // Tailored waist belt with brass buckle
  const belt = new THREE.Mesh(
    trackGeo(
      new THREE.CylinderGeometry(0.152 * waistW, 0.156 * waistW, 0.036, Math.max(16, angSegs + 4), 1, true)
    ),
    baseMats.leatherMat
  );
  belt.scale.set(1.0, 1.0, 0.72);
  belt.position.set(0, 0.042, 0.002);
  coatGroup.add(belt);

  const beltBuckle = new THREE.Mesh(
    trackGeo(createBeveledBoxGeometry(0.042, 0.038, 0.014, 0.003, 1)),
    v3Mats.thinBrass
  );
  beltBuckle.position.set(0, 0.042, 0.116);
  coatGroup.add(beltBuckle);

  // Archivist leather folio satchel with curved cross-body strap hugging shoulder & chest
  const strapPts: Array<[number, number, number]> = [
    [-0.105, 0.41, 0.046],
    [-0.072, 0.335, 0.122],
    [0.01, 0.225, 0.128],
    [0.108, 0.115, 0.116],
    [0.172, 0.038, 0.042],
    [0.168, 0.042, -0.068],
    [0.068, 0.16, -0.12],
    [-0.052, 0.325, -0.118],
    [-0.108, 0.412, -0.028],
  ];
  const strap = new THREE.Mesh(
    trackGeo(
      buildTaperedHairRibbonGeometry(strapPts, {
        width: 0.024,
        thickness: 0.007,
        tubularSegs: 28,
        radialSegs: 6,
        taperStart: 0.96,
        taperEnd: 0.96,
      })
    ),
    baseMats.leatherMat
  );
  strap.name = 'maren_satchel_strap';
  strap.castShadow = castShadow;
  coatGroup.add(strap);

  const satchel = new THREE.Mesh(
    trackGeo(createBeveledBoxGeometry(0.118, 0.152, 0.052, 0.012, 2)),
    baseMats.leatherMat
  );
  satchel.name = 'maren_folio_satchel';
  satchel.position.set(0.184, -0.015, -0.014);
  satchel.rotation.z = -0.06;
  satchel.castShadow = castShadow;
  coatGroup.add(satchel);

  const satchelFlap = new THREE.Mesh(
    trackGeo(createBeveledBoxGeometry(0.122, 0.068, 0.056, 0.009, 2)),
    baseMats.leatherMat
  );
  satchelFlap.position.set(0.186, 0.028, -0.012);
  satchelFlap.rotation.z = -0.06;
  coatGroup.add(satchelFlap);

  const satchelClasp = new THREE.Mesh(
    trackGeo(createBeveledBoxGeometry(0.022, 0.018, 0.012, 0.003, 1)),
    v3Mats.thinBrass
  );
  satchelClasp.position.set(0.186, -0.004, 0.018);
  coatGroup.add(satchelClasp);

  // ── 3. Separate Continuous Folded Cloth Scarf (`maren_folded_scarf`) ──
  const scarfGroup = new THREE.Group();
  scarfGroup.name = 'maren_folded_scarf';
  torso.add(scarfGroup);

  // Helical overlapping wrap around neck — natural folded cloth, zero torus donut!
  const scarfWrapPts: Array<[number, number, number]> = [
    [-0.088, 0.436, 0.062],
    [-0.106, 0.448, -0.012],
    [-0.066, 0.458, -0.084],
    [0.012, 0.46, -0.094],
    [0.086, 0.45, -0.054],
    [0.104, 0.44, 0.022],
    [0.052, 0.424, 0.092],
    [-0.022, 0.416, 0.104],
    [-0.064, 0.398, 0.092],
  ];
  const scarfWrap = new THREE.Mesh(
    trackGeo(
      buildTaperedHairRibbonGeometry(scarfWrapPts, {
        width: 0.068,
        thickness: 0.022,
        tubularSegs: 26,
        radialSegs: 8,
        taperStart: 0.85,
        taperEnd: 0.92,
      })
    ),
    v3Mats.matteScarf
  );
  scarfWrap.name = 'maren_scarf_wrap';
  scarfWrap.castShadow = castShadow;
  scarfWrap.receiveShadow = true;
  scarfGroup.add(scarfWrap);

  // Asymmetric draped front tail resting organically over upper chest lapel
  const scarfTailPts: Array<[number, number, number]> = [
    [-0.044, 0.412, 0.104],
    [-0.042, 0.352, 0.122],
    [-0.028, 0.282, 0.128],
    [-0.012, 0.214, 0.126],
  ];
  const scarfTail = new THREE.Mesh(
    trackGeo(
      buildTaperedHairRibbonGeometry(scarfTailPts, {
        width: 0.064,
        thickness: 0.012,
        tubularSegs: 14,
        radialSegs: 6,
        taperStart: 0.92,
        taperEnd: 1.04,
      })
    ),
    v3Mats.matteScarf
  );
  scarfTail.name = 'maren_scarf_tail';
  scarfTail.castShadow = castShadow;
  scarfGroup.add(scarfTail);

  // Delicate tassel fringe at the end of the front draped scarf tail
  const fringeGeo = trackGeo(new THREE.CylinderGeometry(0.0022, 0.0018, 0.028, 4));
  [-0.024, -0.012, 0.0, 0.012, 0.024].forEach((fx, i) => {
    const f = new THREE.Mesh(fringeGeo, v3Mats.matteScarf);
    f.position.set(-0.012 + fx * 0.95, 0.198 - Math.abs(i - 2) * 0.002, 0.126);
    f.rotation.z = (i - 2) * 0.06;
    scarfGroup.add(f);
  });
}

/**
 * Builds Maren's refined delicate antique-brass wire spectacles seated directly on her
 * integrated nasal bridge with curved saddle bridge, nose pads, and temple arms sweeping
 * cleanly back toward her ears. Wrapped in `cast_headwear_pince_nez` for studio toggle parity.
 */
export function buildMarenWireSpectacles(params: {
  headGroup: THREE.Group;
  v3Mats: MarenV3Materials;
  quality: GraphicsPreset;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
}): void {
  const { headGroup, v3Mats, quality, trackGeo } = params;
  const specGroup = new THREE.Group();
  specGroup.name = 'cast_headwear_pince_nez';
  headGroup.add(specGroup);

  const eyeX = MAREN_V3_LANDMARKS.eyeX;
  const eyeY = MAREN_V3_LANDMARKS.eyeY;
  const lensZ = 0.114;
  const rimSegs = quality === 'performance' ? 16 : 24;
  const rx = 0.0225;
  const ry = 0.0185;

  const lensShape = new THREE.Shape();
  lensShape.absellipse(0, 0, rx - 0.0015, ry - 0.0015, 0, Math.PI * 2, false, 0);
  const lensGeo = trackGeo(new THREE.ShapeGeometry(lensShape, rimSegs));

  const rimCurvePts = (side: -1 | 1): THREE.Vector3[] => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= rimSegs; i++) {
      const a = (i / rimSegs) * Math.PI * 2;
      const lx = Math.cos(a) * rx;
      const ly = Math.sin(a) * ry;
      // Gently wrap outer rim backward around orbital bone
      const wrapZ = -Math.pow(Math.max(0, side * lx) / rx, 2) * 0.005;
      pts.push(new THREE.Vector3(side * eyeX + lx, eyeY + ly, lensZ + wrapZ));
    }
    return pts;
  };

  [-1, 1].forEach((side) => {
    const s = side as -1 | 1;
    const rimCurve = new THREE.CatmullRomCurve3(rimCurvePts(s), true);
    const rim = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(rimCurve, rimSegs, 0.0015, 6, true)),
      v3Mats.thinBrass
    );
    specGroup.add(rim);

    const lens = new THREE.Mesh(lensGeo, v3Mats.clearLens);
    lens.position.set(s * eyeX, eyeY, lensZ - 0.0012);
    lens.rotation.y = s * -0.1;
    specGroup.add(lens);

    // Subtle nose pad resting lightly against upper alar slope
    const pad = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.0024, 6, 6)),
      v3Mats.thinBrass
    );
    pad.scale.set(0.6, 1.4, 0.7);
    pad.position.set(s * 0.0115, eyeY - 0.0025, lensZ - 0.0055);
    specGroup.add(pad);

    // Curved delicate temple arm sweeping cleanly back over ear
    const templeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * (eyeX + rx), eyeY + 0.004, lensZ - 0.005),
      new THREE.Vector3(s * 0.072, eyeY + 0.006, 0.075),
      new THREE.Vector3(s * 0.089, eyeY + 0.005, 0.016),
      new THREE.Vector3(s * 0.088, eyeY - 0.002, -0.016),
      new THREE.Vector3(s * 0.084, eyeY - 0.016, -0.028),
    ]);
    const temple = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(templeCurve, 12, 0.0012, 5, false)),
      v3Mats.thinBrass
    );
    specGroup.add(temple);
  });

  // Curved saddle bridge arching neatly over Maren's integrated nasal bridge
  const bridgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.011, eyeY + 0.002, lensZ),
    new THREE.Vector3(-0.0055, eyeY + 0.0065, lensZ + 0.003),
    new THREE.Vector3(0.0, eyeY + 0.0072, lensZ + 0.0035),
    new THREE.Vector3(0.0055, eyeY + 0.0065, lensZ + 0.003),
    new THREE.Vector3(0.011, eyeY + 0.002, lensZ),
  ]);
  const bridge = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(bridgeCurve, 10, 0.0014, 6, false)),
    v3Mats.thinBrass
  );
  specGroup.add(bridge);
}
