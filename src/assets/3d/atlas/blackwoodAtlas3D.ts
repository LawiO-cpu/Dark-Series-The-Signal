import * as THREE from 'three';
import type { GraphicsPreset, YearKey } from '../../../types/game';
import type { AtlasLayerFlags, AtlasNodeSummary, AtlasOverview } from '../../../logic/atlasEngine';

export interface BlackwoodAtlas3DHandle {
  root: THREE.Group;
  landmarkPickMeshes: THREE.Mesh[];
  update: (params: {
    overview: AtlasOverview;
    era: YearKey;
    selectedLocId: string;
    layers: AtlasLayerFlags;
    timeSec: number;
    reducedMotion: boolean;
  }) => void;
  dispose: () => void;
}

export function locationToAtlasXZ(xPct: number, yPct: number): { x: number; z: number } {
  return {
    x: ((xPct - 50) / 50) * 5.8,
    z: ((yPct - 50) / 50) * 3.85,
  };
}

/**
 * Deterministic schematic topography heightfield interpolated between canonical Blackwood locations:
 * high magnetite north ridge tapering south toward Blackwood River.
 */
export function computeAtlasTerrainY(wx: number, wz: number): number {
  const northRidge = Math.max(0, -wz + 0.6) * 0.24;
  const eastSpur = Math.max(0, wx - 1.2) * Math.max(0, -wz + 1.8) * 0.08;
  const riverCurveZ = 1.65 - Math.sin(wx * 0.42) * 0.52;
  const riverDist = Math.abs(wz - riverCurveZ);
  const riverCarve = Math.exp(-riverDist * riverDist * 2.2) * 0.48;
  const undulation = Math.sin(wx * 0.72) * Math.cos(wz * 0.85) * 0.12;
  return Math.max(-0.22, northRidge + eastSpur + undulation - riverCarve);
}

interface EraTaggedPart {
  obj: THREE.Object3D;
  eras?: YearKey[];
  unlockedOnly?: boolean;
  lockedOnly?: boolean;
}

interface NodeRig {
  locationId: string;
  group: THREE.Group;
  baseY: number;
  eraParts: EraTaggedPart[];
  selectionRing: THREE.Mesh;
  currentBeacon: THREE.Mesh;
  evidenceDiamond: THREE.Mesh;
  disturbanceOcta: THREE.Mesh;
  encounterCluster: THREE.Group;
  roomMarkerGroup: THREE.Group;
}

interface TreePlacement {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  cluster: 'ridge' | 'mid' | 'river' | 'quarry';
}

const ERA_WATER_HEX: Record<YearKey, number> = {
  1920: 0x2a4552,
  1953: 0x274d59,
  1986: 0x1c3547,
  2019: 0x223b45,
};

const ERA_TERRAIN_TINT: Record<YearKey, number> = {
  1920: 0x2e2a23,
  1953: 0x263237,
  1986: 0x222936,
  2019: 0x202a2a,
};

export function buildBlackwoodAtlas3D(opts: {
  initialEra: YearKey;
  initialOverview: AtlasOverview;
  graphicsPreset?: GraphicsPreset;
  castShadows?: boolean;
}): BlackwoodAtlas3DHandle {
  const {
    initialEra,
    initialOverview,
    graphicsPreset = 'balanced',
    castShadows = false,
  } = opts;

  const root = new THREE.Group();
  root.name = 'BlackwoodAtlasDiorama';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const makeFlatMat = (color: number, roughness = 0.85, metalness = 0.1, emissive = 0x000000, emissiveIntensity = 0) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        emissive,
        emissiveIntensity,
        flatShading: true,
      })
    );

  const mats = {
    roadWet: makeFlatMat(0x232933, 0.58, 0.15),
    chalkMark: makeFlatMat(0xcfd8e3, 0.78, 0.05),
    metalDark: makeFlatMat(0x28323d, 0.45, 0.65),
    metalRust: makeFlatMat(0x5b3c2c, 0.8, 0.42),
    sodiumBulb: trackMat(new THREE.MeshBasicMaterial({ color: 0xf7cf80 })),
    timberWeathered: makeFlatMat(0x4b3b2d, 0.9, 0.04),
    timberDark: makeFlatMat(0x2d2219, 0.88, 0.04),
    concrete: makeFlatMat(0x4d5561, 0.9, 0.08),
    brick: makeFlatMat(0x5f3831, 0.86, 0.06),
    roofSlate: makeFlatMat(0x232b36, 0.82, 0.12),
    brass: makeFlatMat(0xb68b44, 0.38, 0.78),
    copperAged: makeFlatMat(0x6c5442, 0.5, 0.68),
    coatCharcoal: makeFlatMat(0x131820, 0.92, 0.05),
  };

  // Shared Diorama Materials
  const plinthMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0b0f16,
      roughness: 0.9,
      metalness: 0.14,
      flatShading: true,
    })
  );
  const terrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.06,
      flatShading: true,
    })
  );
  const riverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: ERA_WATER_HEX[initialEra],
      roughness: 0.24,
      metalness: 0.35,
      flatShading: true,
      transparent: true,
      opacity: 0.88,
    })
  );
  const pineCanopyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a3029,
      roughness: 0.9,
      metalness: 0.04,
      flatShading: true,
    })
  );
  const shroudedStoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1c2430,
      roughness: 0.94,
      metalness: 0.1,
      flatShading: true,
    })
  );
  const amberAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeab867,
      emissive: 0xd99b43,
      emissiveIntensity: 0.72,
      roughness: 0.4,
      flatShading: true,
    })
  );
  const tealAnomalyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x70d6d1,
      emissive: 0x4ca6a3,
      emissiveIntensity: 0.85,
      roughness: 0.35,
      flatShading: true,
    })
  );
  const indigoNpcMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9b8ee0,
      emissive: 0x5c4ea8,
      emissiveIntensity: 0.48,
      roughness: 0.45,
      flatShading: true,
    })
  );
  const roomPipMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8ad9a7,
      roughness: 0.55,
      flatShading: true,
    })
  );

  // 1. Cartographic Slate Plinth Base
  const plinthGeo = trackGeo(new THREE.BoxGeometry(14.8, 0.55, 10.6));
  const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
  plinthMesh.position.set(0, -0.58, 0);
  plinthMesh.receiveShadow = castShadows;
  root.add(plinthMesh);

  // 2. Sculpted Low-Poly Topographical Valley Terrain (Non-indexed flat-shaded vertex colors)
  const segX = graphicsPreset === 'performance' ? 24 : 36;
  const segZ = graphicsPreset === 'performance' ? 18 : 26;
  const basePlane = new THREE.PlaneGeometry(14.2, 10.0, segX, segZ);
  basePlane.rotateX(-Math.PI / 2);
  const posAttr = basePlane.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    posAttr.setY(i, computeAtlasTerrainY(vx, vz));
  }
  const terrainGeo = trackGeo(basePlane.toNonIndexed());
  basePlane.dispose();
  terrainGeo.computeVertexNormals();

  const tPos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(tPos.count * 3);
  const tmpCol = new THREE.Color();
  const baseCol = new THREE.Color(ERA_TERRAIN_TINT[initialEra]);
  for (let i = 0; i < tPos.count; i++) {
    const y = tPos.getY(i);
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    tmpCol.copy(baseCol);
    if (y > 0.65) {
      tmpCol.offsetHSL(0.01, -0.04, 0.05);
    } else if (y < 0.0) {
      tmpCol.setHex(0x16222c);
    } else {
      const patch = Math.sin(x * 1.4 + z * 1.1) * 0.025;
      tmpCol.offsetHSL(0, 0, patch);
    }
    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = castShadows;
  root.add(terrainMesh);

  // 3. Low-Poly Sinuous Blackwood River Ribbon
  const riverPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const rx = -6.9 + t * 13.8;
    const rz = 1.65 - Math.sin(rx * 0.42) * 0.52;
    riverPts.push(new THREE.Vector3(rx, computeAtlasTerrainY(rx, rz) + 0.14, rz));
  }
  const riverCurve = new THREE.CatmullRomCurve3(riverPts);
  const riverGeo = trackGeo(new THREE.TubeGeometry(riverCurve, 28, 0.24, 5, false));
  riverGeo.scale(1, 0.16, 1.45);
  const riverMesh = new THREE.Mesh(riverGeo, riverMat);
  root.add(riverMesh);

  // 4. Instanced Low-Poly Pine Canopy (Era-responsive logging / clearing / regrowth density)
  const treeCount = graphicsPreset === 'performance' ? 42 : 76;
  const pineGeo = trackGeo(new THREE.ConeGeometry(0.18, 0.62, 5));
  pineGeo.translate(0, 0.31, 0);
  const pineInstanced = new THREE.InstancedMesh(pineGeo, pineCanopyMat, treeCount);
  pineInstanced.castShadow = castShadows;
  const treePlacements: TreePlacement[] = [];
  let seed = 413;
  const nextRand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  let attempts = 0;
  while (treePlacements.length < treeCount && attempts < 600) {
    attempts += 1;
    const tx = (nextRand() - 0.5) * 12.6;
    const tz = (nextRand() - 0.5) * 8.6;
    const rCurveZ = 1.65 - Math.sin(tx * 0.42) * 0.52;
    if (Math.abs(tz - rCurveZ) < 0.65) continue;
    let nearNode = false;
    for (const n of initialOverview.nodes) {
      const p = locationToAtlasXZ(n.x, n.y);
      if (Math.hypot(tx - p.x, tz - p.z) < 0.85) {
        nearNode = true;
        break;
      }
    }
    if (nearNode) continue;

    const cluster: TreePlacement['cluster'] =
      tz < -1.1
        ? tx > 0.2 && tx < 2.2
          ? 'quarry'
          : 'ridge'
        : tz > 1.2
        ? 'river'
        : 'mid';

    treePlacements.push({
      x: tx,
      y: computeAtlasTerrainY(tx, tz),
      z: tz,
      scale: 0.72 + nextRand() * 0.68,
      rotY: nextRand() * Math.PI * 2,
      cluster,
    });
  }
  root.add(pineInstanced);

  // 5. Route & Conduit Edges
  const routeLinesGroup = new THREE.Group();
  root.add(routeLinesGroup);
  const edgeMeshes: Array<{
    key: string;
    mesh: THREE.Mesh;
    mat: THREE.MeshStandardMaterial;
  }> = [];

  for (const edge of initialOverview.edges) {
    const p1 = locationToAtlasXZ(edge.fromX, edge.fromY);
    const p2 = locationToAtlasXZ(edge.toX, edge.toY);
    const midX = (p1.x + p2.x) * 0.5;
    const midZ = (p1.z + p2.z) * 0.5;
    const y1 = computeAtlasTerrainY(p1.x, p1.z) + 0.08;
    const y2 = computeAtlasTerrainY(p2.x, p2.z) + 0.08;
    const ym = Math.max(y1, y2, computeAtlasTerrainY(midX, midZ)) + 0.14;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(p1.x, y1, p1.z),
      new THREE.Vector3(midX, ym, midZ),
      new THREE.Vector3(p2.x, y2, p2.z),
    ]);
    const eGeo = trackGeo(new THREE.TubeGeometry(curve, 12, 0.042, 4, false));
    const eMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: edge.bothUnlocked ? 0xd99b43 : 0x263140,
        emissive: edge.bothUnlocked ? 0x614114 : 0x000000,
        roughness: 0.65,
        flatShading: true,
      })
    );
    const eMesh = new THREE.Mesh(eGeo, eMat);
    routeLinesGroup.add(eMesh);
    edgeMeshes.push({ key: edge.key, mesh: eMesh, mat: eMat });
  }

  // 6. Ten Composite Landmark Miniature Models + Era Morph States + Layer Indicators
  const landmarkPickMeshes: THREE.Mesh[] = [];
  const nodeRigs: NodeRig[] = [];

  const boxGeo = (w: number, h: number, d: number) => trackGeo(new THREE.BoxGeometry(w, h, d));
  const cylGeo = (rt: number, rb: number, h: number, s = 6) =>
    trackGeo(new THREE.CylinderGeometry(rt, rb, h, s));
  const coneGeo = (r: number, h: number, s = 4) => trackGeo(new THREE.ConeGeometry(r, h, s));

  const buildLandmarkParts = (
    locationId: string,
    holder: THREE.Group,
    eraParts: EraTaggedPart[]
  ) => {
    const addPart = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      pos: [number, number, number],
      optsPart: {
        rotY?: number;
        rotZ?: number;
        eras?: YearKey[];
        unlockedOnly?: boolean;
        lockedOnly?: boolean;
      } = {}
    ) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(pos[0], pos[1], pos[2]);
      if (optsPart.rotY) m.rotation.y = optsPart.rotY;
      if (optsPart.rotZ) m.rotation.z = optsPart.rotZ;
      m.castShadow = castShadows;
      holder.add(m);
      eraParts.push({
        obj: m,
        eras: optsPart.eras,
        unlockedOnly: optsPart.unlockedOnly,
        lockedOnly: optsPart.lockedOnly,
      });
      return m;
    };

    // Shrouded monolith when location is locked (strict zero spoilers)
    addPart(cylGeo(0.28, 0.36, 0.44, 6), shroudedStoneMat, [0, 0.22, 0], { lockedOnly: true });

    // Ground plinth for every unlocked location
    addPart(cylGeo(0.42, 0.48, 0.08, 6), mats.roadWet, [0, 0.04, 0], { unlockedOnly: true });

    switch (locationId) {
      case 'river_road': {
        // Road strip + timber posts + 1953/1986 lamp + 1986 guardrail + bicycle glint + 2019 slumped signpost
        addPart(boxGeo(0.84, 0.06, 0.34), mats.roadWet, [0, 0.07, 0], { unlockedOnly: true });
        addPart(boxGeo(0.68, 0.06, 0.05), mats.chalkMark, [0, 0.19, 0.22], {
          unlockedOnly: true,
          eras: [1986, 2019],
        });
        addPart(cylGeo(0.025, 0.03, 0.62, 5), mats.metalDark, [-0.26, 0.35, -0.18], {
          unlockedOnly: true,
          eras: [1953, 1986],
        });
        addPart(boxGeo(0.14, 0.07, 0.09), mats.sodiumBulb, [-0.2, 0.64, -0.18], {
          unlockedOnly: true,
          eras: [1953, 1986],
        });
        addPart(boxGeo(0.08, 0.32, 0.08), mats.timberWeathered, [0.16, 0.2, -0.14], {
          unlockedOnly: true,
          eras: [1920, 2019],
          rotZ: 0.22,
        });
        break;
      }
      case 'daniels_house': {
        // 1920 survey stakes -> 1953 concrete foundation -> 1986 warm pitched house -> 2019 boarded windows
        addPart(boxGeo(0.06, 0.28, 0.06), mats.timberWeathered, [-0.22, 0.18, 0.18], {
          unlockedOnly: true,
          eras: [1920],
        });
        addPart(boxGeo(0.06, 0.28, 0.06), mats.timberWeathered, [0.22, 0.18, -0.18], {
          unlockedOnly: true,
          eras: [1920],
        });
        addPart(boxGeo(0.66, 0.12, 0.56), mats.concrete, [0, 0.12, 0], {
          unlockedOnly: true,
          eras: [1953, 1986, 2019],
        });
        addPart(boxGeo(0.6, 0.38, 0.5), mats.brick, [0, 0.34, 0], {
          unlockedOnly: true,
          eras: [1986, 2019],
        });
        addPart(coneGeo(0.46, 0.28, 4), mats.roofSlate, [0, 0.66, 0], {
          unlockedOnly: true,
          eras: [1986, 2019],
          rotY: Math.PI / 4,
        });
        addPart(boxGeo(0.16, 0.14, 0.03), mats.sodiumBulb, [-0.14, 0.36, 0.26], {
          unlockedOnly: true,
          eras: [1986],
        });
        addPart(boxGeo(0.18, 0.16, 0.04), mats.timberDark, [-0.14, 0.36, 0.26], {
          unlockedOnly: true,
          eras: [2019],
        });
        break;
      }
      case 'orbit_arcade': {
        // 1920 shed -> 1953 telegraph brick depot -> 1986 neon CRT arcade -> 2019 condemned shell
        addPart(boxGeo(0.7, 0.36, 0.52), mats.timberWeathered, [0, 0.24, 0], {
          unlockedOnly: true,
          eras: [1920],
        });
        addPart(boxGeo(0.74, 0.42, 0.56), mats.brick, [0, 0.27, 0], {
          unlockedOnly: true,
          eras: [1953, 1986, 2019],
        });
        addPart(boxGeo(0.64, 0.12, 0.16), amberAccentMat, [0, 0.52, 0.25], {
          unlockedOnly: true,
          eras: [1986],
        });
        addPart(boxGeo(0.56, 0.08, 0.12), mats.metalRust, [0, 0.5, 0.25], {
          unlockedOnly: true,
          eras: [2019],
          rotZ: -0.14,
        });
        addPart(cylGeo(0.03, 0.03, 0.68, 5), mats.metalDark, [0.28, 0.4, -0.2], {
          unlockedOnly: true,
          eras: [1953],
        });
        break;
      }
      case 'blackwood_shed': {
        addPart(boxGeo(0.52, 0.32, 0.44), mats.timberWeathered, [0, 0.22, 0], {
          unlockedOnly: true,
          eras: [1920, 1953, 1986],
        });
        addPart(coneGeo(0.4, 0.22, 4), mats.timberDark, [0, 0.48, 0], {
          unlockedOnly: true,
          eras: [1920, 1953, 1986],
          rotY: Math.PI / 4,
        });
        addPart(boxGeo(0.48, 0.14, 0.4), mats.timberWeathered, [0, 0.13, 0], {
          unlockedOnly: true,
          eras: [2019],
          rotZ: 0.18,
        });
        break;
      }
      case 'power_station': {
        // 1920 quarry rocks -> 1953 derrick frame -> 1986 transformers & towers -> 2019 rusted yard
        addPart(boxGeo(0.5, 0.22, 0.46), mats.concrete, [-0.1, 0.16, 0], {
          unlockedOnly: true,
          eras: [1920],
        });
        addPart(boxGeo(0.68, 0.36, 0.52), mats.concrete, [0, 0.24, 0], {
          unlockedOnly: true,
          eras: [1953, 1986, 2019],
        });
        addPart(cylGeo(0.06, 0.1, 0.68, 5), mats.brass, [-0.18, 0.52, 0], {
          unlockedOnly: true,
          eras: [1953, 1986],
        });
        addPart(cylGeo(0.06, 0.1, 0.64, 5), mats.copperAged, [0.18, 0.5, 0], {
          unlockedOnly: true,
          eras: [1986, 2019],
        });
        addPart(boxGeo(0.18, 0.3, 0.22), mats.metalRust, [0, 0.36, 0.2], {
          unlockedOnly: true,
          eras: [2019],
        });
        break;
      }
      case 'tunnel_04': {
        // Hillside concrete portal + dark archway + 1953/1986 portal lamp + 2019 breach
        addPart(boxGeo(0.72, 0.52, 0.48), mats.concrete, [0, 0.3, -0.05], {
          unlockedOnly: true,
        });
        addPart(boxGeo(0.32, 0.34, 0.14), mats.coatCharcoal, [0, 0.22, 0.18], {
          unlockedOnly: true,
        });
        addPart(boxGeo(0.16, 0.08, 0.08), tealAnomalyMat, [0, 0.48, 0.2], {
          unlockedOnly: true,
          eras: [1953, 1986, 2019],
        });
        break;
      }
      case 'keller_house': {
        addPart(boxGeo(0.56, 0.42, 0.5), mats.concrete, [0, 0.26, 0], {
          unlockedOnly: true,
          eras: [1920],
        });
        addPart(boxGeo(0.6, 0.44, 0.52), mats.brick, [0, 0.28, 0], {
          unlockedOnly: true,
          eras: [1953, 1986, 2019],
        });
        addPart(coneGeo(0.46, 0.28, 4), mats.roofSlate, [0, 0.62, 0], {
          unlockedOnly: true,
          rotY: Math.PI / 4,
        });
        addPart(boxGeo(0.14, 0.14, 0.04), amberAccentMat, [0.14, 0.38, 0.27], {
          unlockedOnly: true,
          eras: [1920, 2019],
        });
        break;
      }
      case 'municipal_archive': {
        addPart(boxGeo(0.78, 0.46, 0.56), mats.concrete, [0, 0.28, 0], {
          unlockedOnly: true,
        });
        addPart(cylGeo(0.05, 0.05, 0.42, 6), mats.chalkMark, [-0.26, 0.26, 0.29], {
          unlockedOnly: true,
          eras: [1953, 1986, 2019],
        });
        addPart(cylGeo(0.05, 0.05, 0.42, 6), mats.chalkMark, [0.26, 0.26, 0.29], {
          unlockedOnly: true,
          eras: [1953, 1986, 2019],
        });
        addPart(boxGeo(0.84, 0.1, 0.62), mats.roofSlate, [0, 0.55, 0], {
          unlockedOnly: true,
        });
        break;
      }
      case 'old_mill': {
        // 1920 Emil mill + waterwheel + copper mast -> 1953 ruins -> 1986 footings -> 2019 Origin chamber
        addPart(boxGeo(0.62, 0.42, 0.48), mats.timberWeathered, [0, 0.26, 0], {
          unlockedOnly: true,
          eras: [1920],
        });
        addPart(cylGeo(0.24, 0.24, 0.08, 8), mats.timberDark, [-0.35, 0.26, 0], {
          unlockedOnly: true,
          eras: [1920],
          rotZ: Math.PI / 2,
        });
        addPart(cylGeo(0.03, 0.05, 0.92, 5), mats.copperAged, [0.22, 0.56, -0.14], {
          unlockedOnly: true,
          eras: [1920, 2019],
        });
        addPart(boxGeo(0.58, 0.16, 0.44), mats.concrete, [0, 0.14, 0], {
          unlockedOnly: true,
          eras: [1953, 1986, 2019],
        });
        break;
      }
      case 'relay_bunker': {
        // 1920 ironstone outcrop -> 1953 steel rebar -> 1986 weather hut -> 2019 relay mast & bunker
        addPart(coneGeo(0.32, 0.34, 5), mats.concrete, [0, 0.22, 0], {
          unlockedOnly: true,
          eras: [1920],
        });
        addPart(boxGeo(0.56, 0.28, 0.48), mats.metalDark, [0, 0.2, 0], {
          unlockedOnly: true,
          eras: [1953, 1986, 2019],
        });
        addPart(cylGeo(0.025, 0.04, 0.85, 5), tealAnomalyMat, [0.16, 0.55, 0], {
          unlockedOnly: true,
          eras: [2019],
        });
        break;
      }
      default: {
        addPart(boxGeo(0.52, 0.36, 0.46), mats.concrete, [0, 0.24, 0], { unlockedOnly: true });
      }
    }
  };

  for (const node of initialOverview.nodes) {
    const xz = locationToAtlasXZ(node.x, node.y);
    const baseY = computeAtlasTerrainY(xz.x, xz.z);
    const group = new THREE.Group();
    group.name = `AtlasNode_${node.locationId}`;
    group.position.set(xz.x, baseY, xz.z);

    const eraParts: EraTaggedPart[] = [];
    buildLandmarkParts(node.locationId, group, eraParts);

    // Pick proxy cylinder for reliable click selection
    const pickGeo = trackGeo(new THREE.CylinderGeometry(0.56, 0.56, 0.95, 8));
    const pickMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
    const pickMesh = new THREE.Mesh(pickGeo, pickMat);
    pickMesh.position.set(0, 0.48, 0);
    pickMesh.userData.locationId = node.locationId;
    group.add(pickMesh);
    landmarkPickMeshes.push(pickMesh);

    // Selection ring on terrain
    const selGeo = trackGeo(new THREE.RingGeometry(0.54, 0.66, 16));
    selGeo.rotateX(-Math.PI / 2);
    const selMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf7dfad,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      })
    );
    const selectionRing = new THREE.Mesh(selGeo, selMat);
    selectionRing.position.set(0, 0.08, 0);
    selectionRing.visible = false;
    group.add(selectionRing);

    // Current investigator ring
    const curGeo = trackGeo(new THREE.RingGeometry(0.42, 0.5, 16));
    curGeo.rotateX(-Math.PI / 2);
    const curMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xd99b43,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      })
    );
    const currentBeacon = new THREE.Mesh(curGeo, curMat);
    currentBeacon.position.set(0, 0.09, 0);
    currentBeacon.visible = false;
    group.add(currentBeacon);

    // Unresolved evidence hovering diamond
    const evGeo = trackGeo(new THREE.OctahedronGeometry(0.14, 0));
    const evidenceDiamond = new THREE.Mesh(evGeo, amberAccentMat);
    evidenceDiamond.position.set(0, 1.05, 0);
    evidenceDiamond.visible = false;
    group.add(evidenceDiamond);

    // Temporal disturbance / anomaly octahedron halo
    const anomGeo = trackGeo(new THREE.OctahedronGeometry(0.18, 0));
    const disturbanceOcta = new THREE.Mesh(anomGeo, tealAnomalyMat);
    disturbanceOcta.position.set(-0.36, 0.94, 0.16);
    disturbanceOcta.visible = false;
    group.add(disturbanceOcta);

    // Encountered NPC pips (up to 3)
    const encounterCluster = new THREE.Group();
    const pipGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.075, 0.22, 6));
    for (let i = 0; i < 3; i++) {
      const pip = new THREE.Mesh(pipGeo, indigoNpcMat);
      pip.position.set(0.42 + i * 0.15, 0.16, 0.26);
      pip.visible = false;
      encounterCluster.add(pip);
    }
    group.add(encounterCluster);

    // Room status pips (up to 3)
    const roomMarkerGroup = new THREE.Group();
    const rPipGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.09, 0.11));
    for (let i = 0; i < 3; i++) {
      const rp = new THREE.Mesh(rPipGeo, roomPipMat);
      rp.position.set(-0.38 + i * 0.16, 0.1, 0.42);
      rp.visible = false;
      roomMarkerGroup.add(rp);
    }
    group.add(roomMarkerGroup);

    root.add(group);
    nodeRigs.push({
      locationId: node.locationId,
      group,
      baseY,
      eraParts,
      selectionRing,
      currentBeacon,
      evidenceDiamond,
      disturbanceOcta,
      encounterCluster,
      roomMarkerGroup,
    });
  }

  // Reusable scratch transforms outside tick
  const _dummy = new THREE.Object3D();

  const applyUpdate = (params: {
    overview: AtlasOverview;
    era: YearKey;
    selectedLocId: string;
    layers: AtlasLayerFlags;
    timeSec: number;
    reducedMotion: boolean;
  }) => {
    const { overview, era, selectedLocId, layers, timeSec, reducedMotion } = params;

    // 1. Era-morph water & forest clearing density
    riverMat.color.setHex(ERA_WATER_HEX[era]);
    if (era === 1920) pineCanopyMat.color.setHex(0x1f3829);
    else if (era === 1953) pineCanopyMat.color.setHex(0x1c312e);
    else if (era === 1986) pineCanopyMat.color.setHex(0x182b27);
    else pineCanopyMat.color.setHex(0x21352b);

    for (let i = 0; i < treeCount; i++) {
      const tp = treePlacements[i];
      if (!tp) {
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        pineInstanced.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      let eraScale = 1;
      if (era === 1953 && tp.cluster === 'quarry') eraScale = 0.01; // 1953 excavation clearing
      else if (era === 1920) eraScale = 1.18;
      else if (era === 2019 && tp.cluster === 'river') eraScale = 1.24; // 2019 pine encroachment
      const s = tp.scale * eraScale;
      _dummy.position.set(tp.x, tp.y, tp.z);
      _dummy.rotation.set(0, tp.rotY, 0);
      _dummy.scale.set(s, s, s);
      _dummy.updateMatrix();
      pineInstanced.setMatrixAt(i, _dummy.matrix);
    }
    pineInstanced.instanceMatrix.needsUpdate = true;

    // 2. Routes Layer
    routeLinesGroup.visible = layers.routes;
    if (layers.routes) {
      for (const em of edgeMeshes) {
        const edgeData = overview.edges.find((e) => e.key === em.key);
        const active = Boolean(edgeData?.bothUnlocked);
        const partial = Boolean(edgeData?.eitherUnlocked);
        em.mat.color.setHex(active ? 0xd99b43 : partial ? 0x45586d : 0x1e2633);
        em.mat.emissive.setHex(active ? 0x543812 : 0x000000);
      }
    }

    // 3. Node Landmarks & Investigation Layers
    const nodeById: Record<string, AtlasNodeSummary> = overview.byId;
    for (const rig of nodeRigs) {
      const data = nodeById[rig.locationId];
      if (!data) continue;

      for (const part of rig.eraParts) {
        if (part.lockedOnly) {
          part.obj.visible = !data.unlocked;
          continue;
        }
        if (part.unlockedOnly && !data.unlocked) {
          part.obj.visible = false;
          continue;
        }
        if (part.eras) {
          part.obj.visible = data.unlocked && part.eras.includes(era);
        } else {
          part.obj.visible = data.unlocked;
        }
      }

      const isSel = rig.locationId === selectedLocId;
      rig.selectionRing.visible = isSel;
      if (isSel && !reducedMotion) {
        const pulse = 1 + Math.sin(timeSec * 3.2) * 0.05;
        rig.selectionRing.scale.set(pulse, pulse, 1);
      } else {
        rig.selectionRing.scale.set(1, 1, 1);
      }

      rig.currentBeacon.visible = data.isCurrent;
      if (data.isCurrent && !reducedMotion) {
        rig.currentBeacon.rotation.z = timeSec * 1.1;
      }

      // Unresolved evidence marker (unlocked only)
      const showEv = data.unlocked && layers.evidence && data.unresolvedEvidenceCount > 0;
      rig.evidenceDiamond.visible = showEv;
      if (showEv) {
        rig.evidenceDiamond.position.y = reducedMotion
          ? 1.05
          : 1.02 + Math.sin(timeSec * 2.5 + rig.group.position.x) * 0.07;
        if (!reducedMotion) rig.evidenceDiamond.rotation.y = timeSec * 1.4;
      }

      // Temporal disturbance marker (unlocked only)
      const showDisturb =
        data.unlocked && layers.disturbances && data.knownDisturbances.length > 0;
      rig.disturbanceOcta.visible = showDisturb;
      if (showDisturb) {
        rig.disturbanceOcta.position.y = reducedMotion
          ? 0.94
          : 0.92 + Math.cos(timeSec * 2.8 + rig.group.position.z) * 0.06;
        if (!reducedMotion) rig.disturbanceOcta.rotation.y = -timeSec * 1.8;
      }

      // Character encounters
      rig.encounterCluster.visible = data.unlocked && layers.encounters;
      if (rig.encounterCluster.visible) {
        const count = Math.min(3, data.encounteredPeople.length);
        rig.encounterCluster.children.forEach((child, idx) => {
          child.visible = idx < count;
        });
      }

      // Visited room pips
      rig.roomMarkerGroup.visible = data.unlocked && layers.rooms;
      if (rig.roomMarkerGroup.visible) {
        const visitedCount = Math.min(
          3,
          data.visitedRooms.filter((r) => r.visited).length
        );
        rig.roomMarkerGroup.children.forEach((child, idx) => {
          child.visible = idx < visitedCount;
        });
      }
    }
  };

  applyUpdate({
    overview: initialOverview,
    era: initialEra,
    selectedLocId: initialOverview.nodes.find((n) => n.isCurrent)?.locationId ?? 'river_road',
    layers: { routes: true, evidence: true, rooms: true, encounters: true, disturbances: true },
    timeSec: 0,
    reducedMotion: true,
  });

  return {
    root,
    landmarkPickMeshes,
    update: applyUpdate,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
