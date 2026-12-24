import * as THREE from 'three';
import { createSeededRng } from '../../atmosphere/painterlyBackdrops';
import type { NoirMaterialLibrary } from '../materials/noirMaterials';
import { mergeGeometriesByTransform, type TransformGeometryEntry } from '../core/threeTypes';

export interface SwayingPineHandle {
  group: THREE.Group;
  canopyGroup: THREE.Group;
  phase: number;
  amplitude: number;
}

const _tmpMatrix = new THREE.Matrix4();
const _tmpPos = new THREE.Vector3();
const _tmpEuler = new THREE.Euler();
const _tmpQuat = new THREE.Quaternion();
const _tmpScale = new THREE.Vector3(1, 1, 1);

/**
 * Builds an asymmetrical faceted low-poly conifer with a slightly crooked trunk,
 * root buttress, deadwood stubs, and 4-5 overlapping, subtly tilted bough tiers.
 * Static sub-parts are merged per material (2-3 draw calls total per tree instead of 8-10).
 */
export function buildFacetedPineTree(
  seed: number,
  heightScale: number,
  mats: NoirMaterialLibrary,
  castShadow = true
): SwayingPineHandle {
  const rand = createSeededRng(seed);
  const group = new THREE.Group();
  const canopyGroup = new THREE.Group();

  const tierCount = 4 + (seed % 2);
  const totalHeight = (3.4 + rand() * 1.45) * heightScale;
  const trunkH = totalHeight * 0.42;
  const trunkBottomR = (0.14 + rand() * 0.05) * heightScale;
  const trunkTopR = trunkBottomR * 0.56;

  // Merge trunk, exposed root buttresses, and deadwood stubs into 1 bark draw call
  const barkParts: TransformGeometryEntry[] = [];

  const trunkGeo = new THREE.CylinderGeometry(trunkTopR, trunkBottomR, trunkH, 6, 1);
  _tmpPos.set(0, trunkH * 0.5, 0);
  _tmpEuler.set(0, rand() * Math.PI, (rand() - 0.5) * 0.05);
  _tmpQuat.setFromEuler(_tmpEuler);
  _tmpMatrix.compose(_tmpPos, _tmpQuat, _tmpScale);
  barkParts.push({ geometry: trunkGeo, matrix: _tmpMatrix.clone() });

  const rootGeo = new THREE.ConeGeometry(trunkBottomR * 1.72, 0.26 * heightScale, 5);
  _tmpPos.set(0, 0.12 * heightScale, 0);
  _tmpEuler.set(0, rand() * Math.PI, 0);
  _tmpQuat.setFromEuler(_tmpEuler);
  _tmpMatrix.compose(_tmpPos, _tmpQuat, _tmpScale);
  barkParts.push({ geometry: rootGeo, matrix: _tmpMatrix.clone() });

  // Exposed lower deadwood stub branches break the straight cylinder silhouette
  const stubCount = 1 + (seed % 2);
  for (let s = 0; s < stubCount; s++) {
    const stubH = (0.28 + rand() * 0.22) * heightScale;
    const stubGeo = new THREE.CylinderGeometry(0.012 * heightScale, 0.032 * heightScale, stubH, 4);
    const ang = rand() * Math.PI * 2;
    const sy = trunkH * (0.36 + s * 0.2 + rand() * 0.08);
    _tmpPos.set(
      Math.cos(ang) * trunkBottomR * 0.9,
      sy,
      Math.sin(ang) * trunkBottomR * 0.9
    );
    _tmpEuler.set(0, ang, (rand() > 0.5 ? 1 : -1) * (0.85 + rand() * 0.28));
    _tmpQuat.setFromEuler(_tmpEuler);
    _tmpMatrix.compose(_tmpPos, _tmpQuat, _tmpScale);
    barkParts.push({ geometry: stubGeo, matrix: _tmpMatrix.clone() });
  }

  const mergedBark = mergeGeometriesByTransform(barkParts);
  if (mergedBark) {
    const barkMesh = new THREE.Mesh(mergedBark, mats.pineBark);
    barkMesh.castShadow = castShadow;
    barkMesh.receiveShadow = true;
    group.add(barkMesh);
  }

  canopyGroup.position.y = trunkH * 0.72;
  group.add(canopyGroup);

  const foliageMat = rand() > 0.45 ? mats.pineFoliageDark : mats.pineFoliageMid;
  const darkFoliageParts: TransformGeometryEntry[] = [];
  const midFoliageParts: TransformGeometryEntry[] = [];
  let currentY = 0;

  for (let i = 0; i < tierCount; i++) {
    const t = i / Math.max(1, tierCount - 1);
    const tierRadius = (1.2 - t * 0.62 + (rand() - 0.5) * 0.14) * heightScale;
    const tierH = (1.16 - t * 0.24 + rand() * 0.2) * heightScale;
    const radialSides = 6 + ((seed + i) % 2);
    const coneGeo = new THREE.ConeGeometry(tierRadius, tierH, radialSides, 1);

    // Slight organic vertex asymmetry without breaking crisp low-poly planes
    const pos = coneGeo.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const py = pos.getY(v);
      if (py < 0) {
        const j = 1 + (rand() - 0.5) * 0.16;
        pos.setX(v, pos.getX(v) * j);
        pos.setZ(v, pos.getZ(v) * j);
        pos.setY(v, py + (rand() - 0.5) * 0.06 * heightScale);
      }
    }
    coneGeo.computeVertexNormals();

    _tmpPos.set(
      (rand() - 0.5) * 0.08 * heightScale,
      currentY + tierH * 0.38,
      (rand() - 0.5) * 0.08 * heightScale
    );
    _tmpEuler.set(
      (rand() - 0.5) * 0.06,
      rand() * Math.PI * 2,
      (rand() - 0.5) * 0.07
    );
    _tmpQuat.setFromEuler(_tmpEuler);
    _tmpMatrix.compose(_tmpPos, _tmpQuat, _tmpScale);

    // Base-to-crown tonal layering: darker lower shade, brighter upper tiers catching moonlight
    const tierMat = i >= tierCount - 2 ? mats.pineFoliageMid : i % 2 === 0 ? foliageMat : mats.pineFoliageDark;
    const entry: TransformGeometryEntry = { geometry: coneGeo, matrix: _tmpMatrix.clone() };
    if (tierMat === mats.pineFoliageMid) {
      midFoliageParts.push(entry);
    } else {
      darkFoliageParts.push(entry);
    }

    currentY += tierH * 0.56;
  }

  const mergedDark = mergeGeometriesByTransform(darkFoliageParts);
  if (mergedDark) {
    const darkMesh = new THREE.Mesh(mergedDark, mats.pineFoliageDark);
    darkMesh.castShadow = castShadow;
    darkMesh.receiveShadow = true;
    canopyGroup.add(darkMesh);
  }
  const mergedMid = mergeGeometriesByTransform(midFoliageParts);
  if (mergedMid) {
    const midMesh = new THREE.Mesh(mergedMid, mats.pineFoliageMid);
    midMesh.castShadow = castShadow;
    midMesh.receiveShadow = true;
    canopyGroup.add(midMesh);
  }

  return {
    group,
    canopyGroup,
    phase: rand() * Math.PI * 2,
    amplitude: 0.012 + rand() * 0.016,
  };
}

/**
 * Faceted roadside boulder with deterministic vertex jitter and subtle flanking stone chip.
 */
export function buildRoadsideRock(
  seed: number,
  scale: number,
  mats: NoirMaterialLibrary,
  castShadow = true
): THREE.Mesh {
  const rand = createSeededRng(seed);
  const geo = new THREE.DodecahedronGeometry(0.32 * scale, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setX(i, pos.getX(i) * (0.85 + rand() * 0.35));
    pos.setY(i, pos.getY(i) * (0.62 + rand() * 0.32));
    pos.setZ(i, pos.getZ(i) * (0.85 + rand() * 0.35));
  }
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mats.weatheredConcrete);
  mesh.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.3);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;

  const chipGeo = new THREE.DodecahedronGeometry(0.14 * scale, 0);
  const chip = new THREE.Mesh(chipGeo, mats.gravel);
  chip.position.set(0.24 * scale, -0.06 * scale, 0.14 * scale);
  chip.rotation.set(rand() * 0.8, rand() * Math.PI, rand() * 0.5);
  chip.receiveShadow = true;
  mesh.add(chip);

  return mesh;
}

/**
 * Low-poly ditch grass cluster (3-5 crisp angular blades).
 */
export function buildGrassTuft(
  seed: number,
  scale: number,
  mats: NoirMaterialLibrary
): THREE.Group {
  const rand = createSeededRng(seed);
  const group = new THREE.Group();
  const count = 3 + (seed % 3);

  for (let i = 0; i < count; i++) {
    const h = (0.18 + rand() * 0.22) * scale;
    const bladeGeo = new THREE.ConeGeometry(0.032 * scale, h, 3);
    const blade = new THREE.Mesh(bladeGeo, mats.grass);
    const angle = (i / count) * Math.PI * 2 + rand() * 0.5;
    blade.position.set(Math.cos(angle) * 0.05 * scale, h * 0.42, Math.sin(angle) * 0.05 * scale);
    blade.rotation.z = (rand() - 0.5) * 0.45;
    blade.rotation.x = (rand() - 0.5) * 0.45;
    blade.rotation.y = rand() * Math.PI;
    blade.receiveShadow = true;
    group.add(blade);
  }
  return group;
}
