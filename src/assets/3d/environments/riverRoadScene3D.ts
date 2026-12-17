import * as THREE from 'three';
import type { YearKey } from '../../../types/game';
import {
  createPainterlyBackdrops,
  createSeededRng,
  getEraAtmospherePalette,
  type PainterlyBackdropSet,
} from '../../atmosphere/painterlyBackdrops';
import type { NoirMaterialLibrary } from '../materials/noirMaterials';
import {
  buildFacetedPineTree,
  buildGrassTuft,
  buildRoadsideRock,
  type SwayingPineHandle,
} from '../vegetation/facetedForest';
import {
  buildArcadeTokenAndFlyer3D,
  buildChalkGuardrailStub3D,
  buildDanielBicycle3D,
  buildPatrolCruiser3D,
  buildPocketRadio3D,
  type PocketRadio3DHandle,
  type ProceduralAsset3D,
} from '../equipment/investigationEquipment3D';

export const WORLD_X_MIN_PCT = 0;
export const WORLD_X_MAX_PCT = 100;
export const WORLD_X_SCALE = 0.28; // xPct 0..100 -> -14m..+14m
export const WORLD_Z_DEPTH = 4.4; // depth 0..1 -> -2.2m..+2.2m

export function worldPctTo3D(xPct: number, depth: number, roomId: string): { x: number; y: number; z: number } {
  const x = (xPct - 50) * WORLD_X_SCALE;
  const z = (depth - 0.5) * WORLD_Z_DEPTH;
  const y = groundHeightAt(x, z, roomId);
  return { x, y, z };
}

export function threeDToWorldPct(x3d: number, z3d: number): { xPct: number; depth: number } {
  const xPct = Math.max(2, Math.min(98, x3d / WORLD_X_SCALE + 50));
  const depth = Math.max(0.08, Math.min(0.95, z3d / WORLD_Z_DEPTH + 0.5));
  return { xPct, depth };
}

/**
 * Deterministic terrain elevation matching road crown, gravel shoulder, shallow
 * roadside drainage ditch, and forest slope behind guardrail.
 */
export function groundHeightAt(x: number, z: number, roomId: string): number {
  const isBend = roomId !== 'treeline';
  if (isBend) {
    // Gentle terrain camber + elevated forest bank north of guardrail (z < -2.35)
    if (z < -2.35) {
      const bank = Math.min(2.2, (-2.35 - z) * 0.24);
      return bank + Math.sin(x * 0.28) * 0.08;
    }
    // Gravel shoulder slightly raised above asphalt drain edge
    if (z < -0.22) {
      return 0.045 + Math.sin(x * 0.4) * 0.008;
    }
    // Wet asphalt slight center crown + foreground ditch dip past z > 2.3
    if (z > 2.35) {
      return -0.22 + Math.cos(x * 0.35) * 0.05;
    }
    return Math.max(0, 0.03 - Math.abs(z - 0.85) * 0.018);
  }

  // Treeline clearing: soft muddy footpath with slightly rising conifer embankment
  if (z < -2.1) {
    return Math.min(2.4, (-2.1 - z) * 0.28) + Math.sin(x * 0.33) * 0.09;
  }
  return Math.sin(x * 0.25 + z * 0.5) * 0.025;
}

export interface RiverRoadScene3DHandle {
  root: THREE.Group;
  backdrops: PainterlyBackdropSet;
  swayingPines: SwayingPineHandle[];
  puddleMeshes: THREE.Mesh[];
  cruiserGroup: THREE.Group | null;
  cruiserHeadlightLight: THREE.SpotLight | null;
  sodiumLight: THREE.PointLight | null;
  sodiumCone: THREE.Mesh | null;
  substationLight: THREE.PointLight | null;
  ditchRadioHandle: PocketRadio3DHandle | null;
  tokenGroup: THREE.Group | null;
  chalkGlowLight: THREE.PointLight | null;
  anomalyGroup: THREE.Group;
  anomalyShards: THREE.Mesh[];
  anomalyWireframe: THREE.LineSegments;
  wireLines: THREE.Line[];
  rainMesh: THREE.InstancedMesh;
  rainCount: number;
  rainSeeds: Float32Array;
  mistPlanes: { mesh: THREE.Mesh; speed: number; baseX: number; phase: number }[];
  anchorNodes: Record<string, THREE.Object3D>;
  updateEnvironment: (params: {
    timeSec: number;
    dt: number;
    roomId: string;
    hasRadio: boolean;
    hasToken: boolean;
    cruiserVisible: boolean;
    vossShaken: boolean;
    flashlightOn: boolean;
    aimWorldX: number;
    aimWorldY: number;
    radioNear866: boolean;
    carrierResonanceActive: boolean;
    anomalyIntensity: number;
    reducedMotion: boolean;
    flashSensitivity: boolean;
    thunderPulse: number;
    puzzleSolved: boolean;
  }) => void;
  dispose: () => void;
}

const _dummy = new THREE.Object3D();

/**
 * Constructs the full Low-Poly Temporal Noir 3D diorama for River Road
 * ('bend' and 'treeline'), combining crisp faceted low-poly foreground/midground
 * assets with atmospheric painted sky/ridge backdrops.
 */
export function buildRiverRoadScene3D(params: {
  roomId: string;
  year: YearKey;
  mats: NoirMaterialLibrary;
  maxAnisotropy: number;
  graphicsPreset: 'performance' | 'balanced' | 'cinematic';
  castShadows: boolean;
  inspectedBike: boolean;
}): RiverRoadScene3DHandle {
  const { roomId, year, mats, maxAnisotropy, graphicsPreset, castShadows, inspectedBike } = params;
  const isBend = roomId !== 'treeline';
  const pal = getEraAtmospherePalette(year);
  const backdrops = createPainterlyBackdrops(year, maxAnisotropy);
  const rand = createSeededRng(isBend ? 19861106 : 19861107);

  const root = new THREE.Group();
  const disposableAssets: ProceduralAsset3D[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  // 1. Painterly Distant Skies, Mountain Ridges, Conifer Haze & Drifting Mist
  const skyMat = trackMat(new THREE.MeshBasicMaterial({ map: backdrops.skyTexture, depthWrite: false, fog: false }));
  const skyPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(76, 28)), skyMat);
  skyPlane.position.set(0, 7.6, -24);
  root.add(skyPlane);

  const farMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: backdrops.farRidgeTexture,
      transparent: true,
      depthWrite: false,
      fog: false,
    })
  );
  const farPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(66, 15)), farMat);
  farPlane.position.set(0, 3.6, -18.5);
  root.add(farPlane);

  const midMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: backdrops.midRidgeTexture,
      transparent: true,
      depthWrite: false,
      fog: true,
    })
  );
  const midPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(58, 12.5)), midMat);
  midPlane.position.set(0, 2.75, -13.2);
  root.add(midPlane);

  // 2. Continuous Sculpted Low-Poly Terrain (extends far outside camera pan)
  const terrainGeo = trackGeo(new THREE.PlaneGeometry(56, 24, 56, 24));
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    pos.setY(i, groundHeightAt(vx, vz, roomId));
  }
  terrainGeo.computeVertexNormals();
  const terrainMesh = new THREE.Mesh(terrainGeo, isBend ? mats.grass : mats.mud);
  terrainMesh.position.z = -3.4;
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);

  const swayingPines: SwayingPineHandle[] = [];
  const puddleMeshes: THREE.Mesh[] = [];
  const wireLines: THREE.Line[] = [];
  const anchorNodes: Record<string, THREE.Object3D> = {};

  let cruiserGroup: THREE.Group | null = null;
  let cruiserHeadlightLight: THREE.SpotLight | null = null;
  let sodiumLight: THREE.PointLight | null = null;
  let sodiumCone: THREE.Mesh | null = null;
  let substationLight: THREE.PointLight | null = null;
  let ditchRadioHandle: PocketRadio3DHandle | null = null;
  let tokenGroup: THREE.Group | null = null;
  let chalkGlowLight: THREE.PointLight | null = null;

  if (isBend) {
    // Wet Asphalt Road + Gravel Shoulder Ribbons
    const roadGeo = trackGeo(new THREE.PlaneGeometry(52, 2.55, 40, 2));
    roadGeo.rotateX(-Math.PI / 2);
    const road = new THREE.Mesh(roadGeo, mats.wetAsphalt);
    road.position.set(0, 0.028, 1.0);
    road.receiveShadow = true;
    root.add(road);

    // Center dashed muted yellow highway stripes
    const stripeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x8f7443, transparent: true, opacity: 0.45 }));
    const stripeGeo = trackGeo(new THREE.PlaneGeometry(1.15, 0.075));
    stripeGeo.rotateX(-Math.PI / 2);
    for (let sx = -18; sx <= 18; sx += 3.1) {
      const st = new THREE.Mesh(stripeGeo, stripeMat);
      st.position.set(sx, 0.036, 1.02);
      root.add(st);
    }

    // Gravel shoulder beside guardrail
    const shoulderGeo = trackGeo(new THREE.PlaneGeometry(52, 2.05, 32, 2));
    shoulderGeo.rotateX(-Math.PI / 2);
    const shoulder = new THREE.Mesh(shoulderGeo, mats.gravel);
    shoulder.position.set(0, 0.046, -1.25);
    shoulder.receiveShadow = true;
    root.add(shoulder);

    // Reflective rain puddles along bend asphalt & shoulder
    const puddleSpecs: [number, number, number, number][] = [
      [-6.8, 0.88, 1.75, 0.68],
      [-0.4, 1.25, 2.2, 0.78],
      [3.35, 0.42, 2.35, 0.84],
      [7.4, 1.05, 1.55, 0.62],
    ];
    puddleSpecs.forEach(([px, pz, rx, rz]) => {
      const pGeo = trackGeo(new THREE.CircleGeometry(1, 14));
      pGeo.rotateX(-Math.PI / 2);
      const puddle = new THREE.Mesh(pGeo, mats.puddleWater);
      puddle.scale.set(rx, 1, rz);
      puddle.position.set(px, 0.042, pz);
      root.add(puddle);
      puddleMeshes.push(puddle);
    });

    // Guardrail span behind shoulder (z = -2.28)
    const guardrailGroup = new THREE.Group();
    const postGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.72, 0.11));
    const railSpan = trackGeo(new THREE.BoxGeometry(2.65, 0.21, 0.06));
    for (let gx = -12; gx <= 12; gx += 2.6) {
      const post = new THREE.Mesh(postGeo, mats.oldTimber);
      post.position.set(gx, 0.36, -2.28);
      post.castShadow = castShadows;
      post.receiveShadow = true;
      guardrailGroup.add(post);

      if (gx < 11) {
        const span = new THREE.Mesh(railSpan, mats.rustedMetal);
        span.position.set(gx + 1.3, 0.48, -2.22);
        span.castShadow = castShadows;
        guardrailGroup.add(span);
      }
    }
    root.add(guardrailGroup);

    // Utility poles (x=24 & x=62) + sagging overhead lines + Sodium Streetlight
    const buildUtilityPole = (xPct: number, depth: number, hasLamp: boolean) => {
      const pos3 = worldPctTo3D(xPct, depth, roomId);
      const pg = new THREE.Group();
      pg.position.set(pos3.x, pos3.y, pos3.z - 0.55);

      const poleH = 6.2;
      const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.145, poleH, 7)), mats.oldTimber);
      pole.position.y = poleH * 0.5;
      pole.castShadow = castShadows;
      pg.add(pole);

      const crossArm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.45, 0.11, 0.11)), mats.oldTimber);
      crossArm.position.set(0, poleH - 0.45, 0);
      pg.add(crossArm);

      // Ceramic glass insulators
      [-0.56, 0, 0.56].forEach((ix) => {
        const ins = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.045, 0.1, 6)), mats.glass);
        ins.position.set(ix, poleH - 0.34, 0);
        pg.add(ins);
      });

      // Route 14 metallic reflector placard
      const placard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.3, 0.03)), mats.paintedSteelBike);
      placard.position.set(0, 1.55, 0.13);
      pg.add(placard);

      if (hasLamp) {
        // Swan-neck sodium arm reaching toward road
        const arm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.035, 1.55, 6)), mats.rustedMetal);
        arm.rotation.x = Math.PI / 2 - 0.25;
        arm.position.set(0, 4.35, 0.7);
        pg.add(arm);

        const hood = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.24, 0.16, 6)), mats.paintedSteelDark);
        hood.position.set(0, 4.52, 1.42);
        pg.add(hood);

        const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.09, 6, 6)), mats.sodiumBulb);
        bulb.position.set(0, 4.44, 1.42);
        pg.add(bulb);

        // Soft volumetric light shaft cone
        const coneMat = trackMat(
          new THREE.MeshBasicMaterial({
            color: pal.sodiumHex,
            transparent: true,
            opacity: 0.085,
            depthWrite: false,
            side: THREE.DoubleSide,
          })
        );
        sodiumCone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.65, 4.45, 12, 1, true)), coneMat);
        sodiumCone.position.set(0, 2.22, 1.42);
        pg.add(sodiumCone);

        sodiumLight = new THREE.PointLight(pal.sodiumHex, 14, 13, 1.7);
        sodiumLight.position.set(pos3.x, pos3.y + 4.25, pos3.z + 0.9);
        root.add(sodiumLight);
      }

      root.add(pg);
      return new THREE.Vector3(pos3.x, pos3.y + poleH - 0.34, pos3.z - 0.55);
    };

    const poleWestTop = buildUtilityPole(24, 0.08, false);
    const poleSodiumTop = buildUtilityPole(62, 0.14, true);
    const poleEastOff = new THREE.Vector3(16.5, 5.9, -2.5);
    const poleWestOff = new THREE.Vector3(-16.5, 5.9, -2.5);

    const addWireSpan = (a: THREE.Vector3, b: THREE.Vector3, sag: number) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        const p = new THREE.Vector3().lerpVectors(a, b, t);
        p.y -= Math.sin(t * Math.PI) * sag;
        pts.push(p);
      }
      const lineGeo = trackGeo(new THREE.BufferGeometry().setFromPoints(pts));
      const lineMat = trackMat(new THREE.LineBasicMaterial({ color: 0x263544, transparent: true, opacity: 0.72 }));
      const line = new THREE.Line(lineGeo, lineMat);
      root.add(line);
      wireLines.push(line);
    };
    addWireSpan(poleWestOff, poleWestTop, 0.38);
    addWireSpan(poleWestTop, poleSodiumTop, 0.52);
    addWireSpan(poleSodiumTop, poleEastOff, 0.45);

    // Hotspot Props in Bend: Daniel's Bicycle (x:34, depth:0.62) & Field Radio (x:64, depth:0.72)
    const bikePos = worldPctTo3D(34, 0.62, roomId);
    const bikeAsset = buildDanielBicycle3D(mats, inspectedBike);
    bikeAsset.group.position.set(bikePos.x, bikePos.y + 0.02, bikePos.z);
    bikeAsset.group.rotation.y = -0.34;
    bikeAsset.group.scale.setScalar(1.08);
    root.add(bikeAsset.group);
    disposableAssets.push(bikeAsset);

    const bikeAnchor = new THREE.Object3D();
    bikeAnchor.position.set(bikePos.x, bikePos.y + 0.65, bikePos.z);
    root.add(bikeAnchor);
    anchorNodes['hs_s1e1_bike'] = bikeAnchor;

    const radioPos = worldPctTo3D(64, 0.72, roomId);
    ditchRadioHandle = buildPocketRadio3D(mats);
    ditchRadioHandle.group.position.set(radioPos.x, radioPos.y + 0.14, radioPos.z);
    ditchRadioHandle.group.rotation.set(-0.28, 0.42, 0.22);
    ditchRadioHandle.group.scale.setScalar(0.32);
    ditchRadioHandle.setState(86.6, 0.92, true, false);
    root.add(ditchRadioHandle.group);
    disposableAssets.push(ditchRadioHandle);

    const radioAnchor = new THREE.Object3D();
    radioAnchor.position.set(radioPos.x, radioPos.y + 0.36, radioPos.z);
    root.add(radioAnchor);
    anchorNodes['hs_s1e1_radio'] = radioAnchor;

    // County Patrol Cruiser parked on shoulder behind Inspector Voss (x:39, depth:0.16)
    const cruiserAsset = buildPatrolCruiser3D(mats, false);
    const cPos = worldPctTo3D(39, 0.14, roomId);
    cruiserAsset.group.position.set(cPos.x, cPos.y + 0.02, cPos.z);
    cruiserAsset.group.rotation.y = -0.14;
    root.add(cruiserAsset.group);
    disposableAssets.push(cruiserAsset);
    cruiserGroup = cruiserAsset.group;

    cruiserHeadlightLight = new THREE.SpotLight(0xfff0cc, 9.5, 11.5, 0.48, 0.65, 1.5);
    cruiserHeadlightLight.position.set(cPos.x + 1.4, cPos.y + 0.75, cPos.z + 0.1);
    cruiserHeadlightLight.target.position.set(cPos.x + 6.5, cPos.y + 0.1, cPos.z + 0.6);
    root.add(cruiserHeadlightLight);
    root.add(cruiserHeadlightLight.target);

    const cruiserAnchor = new THREE.Object3D();
    cruiserAnchor.position.set(cPos.x + 1.5, cPos.y + 0.95, cPos.z);
    root.add(cruiserAnchor);
    anchorNodes['prop_amb_s1e1_headlights'] = cruiserAnchor;

    // Puzzle Receiver Field Box on wooden crate (x:78, depth:0.46)
    const puzPos = worldPctTo3D(78, 0.46, roomId);
    const puzBox = new THREE.Group();
    puzBox.position.set(puzPos.x, puzPos.y + 0.02, puzPos.z);
    const crate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.56, 0.48)), mats.oldTimber);
    crate.position.y = 0.28;
    crate.castShadow = castShadows;
    crate.receiveShadow = true;
    puzBox.add(crate);

    const receiverUnit = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.54, 0.34, 0.36)), mats.analogueElectronics);
    receiverUnit.position.y = 0.73;
    receiverUnit.castShadow = castShadows;
    puzBox.add(receiverUnit);

    const crtFace = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.28, 0.18)), mats.radioCyanGlow);
    crtFace.position.set(-0.08, 0.75, 0.185);
    puzBox.add(crtFace);

    const whip = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.008, 0.012, 0.68, 5)), mats.brass);
    whip.position.set(0.2, 1.22, -0.05);
    puzBox.add(whip);
    root.add(puzBox);

    const puzzleAnchor = new THREE.Object3D();
    puzzleAnchor.position.set(puzPos.x, puzPos.y + 1.35, puzPos.z);
    root.add(puzzleAnchor);
    anchorNodes['puzzle_terminal'] = puzzleAnchor;

    // Faceted drainage boulders + grass along ditch
    const rockPos = worldPctTo3D(71, 0.85, roomId);
    const rock = buildRoadsideRock(42, 1.4, mats, castShadows);
    rock.position.set(rockPos.x, rockPos.y + 0.15, rockPos.z);
    root.add(rock);
    disposableGeos.push(rock.geometry);

    // Layered pine wall along embankment behind guardrail + edge framing
    const pinePlacements: [number, number, number][] = [
      [-14.5, -4.6, 1.22],
      [-12.2, -3.5, 1.04],
      [-10.1, -5.4, 1.3],
      [-8.3, -3.9, 1.08],
      [-5.8, -4.8, 1.18],
      [-3.1, -3.6, 0.96],
      [-0.6, -5.5, 1.28],
      [1.8, -3.8, 1.05],
      [5.4, -4.9, 1.22],
      [8.2, -3.7, 1.12],
      [10.8, -5.1, 1.32],
      [13.4, -3.9, 1.05],
      [15.8, -4.7, 1.24],
      [-11.2, 2.95, 1.22], // subtle foreground left pine
      [11.4, 2.95, 1.18], // subtle foreground right pine
    ];
    pinePlacements.forEach(([px, pz, scale], i) => {
      const tree = buildFacetedPineTree(900 + i * 17, scale, mats, castShadows && pz < 2.5);
      tree.group.position.set(px, groundHeightAt(px, pz, roomId) - 0.08, pz);
      root.add(tree.group);
      swayingPines.push(tree);
    });
  } else {
    // S1 E1 TREELINE: muddy footpath clearing, felled cedar stump, Orbit token + flyer, chalk guardrail stub, substation glare
    const pathGeo = trackGeo(new THREE.PlaneGeometry(46, 3.2, 28, 4));
    pathGeo.rotateX(-Math.PI / 2);
    const pathMesh = new THREE.Mesh(pathGeo, mats.mud);
    pathMesh.position.set(0, 0.02, 0.25);
    pathMesh.receiveShadow = true;
    root.add(pathMesh);

    const puddle1 = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(1.15, 12)), mats.puddleWater);
    puddle1.rotation.x = -Math.PI / 2;
    puddle1.scale.set(1.4, 1, 0.6);
    puddle1.position.set(-4.2, 0.032, 0.45);
    root.add(puddle1);
    puddleMeshes.push(puddle1);

    // Felled cedar stump near x:40
    const stumpPos = worldPctTo3D(40, 0.26, roomId);
    const stump = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.44, 0.56, 7)), mats.pineBark);
    stump.position.set(stumpPos.x, stumpPos.y + 0.25, stumpPos.z);
    stump.castShadow = castShadows;
    root.add(stump);

    // Orbit Arcade Token & Rain-Warped Flyer in mud (hs_s1e1_token at x:52, depth:0.68)
    const tokPos = worldPctTo3D(52, 0.68, roomId);
    const tokenAsset = buildArcadeTokenAndFlyer3D(mats);
    tokenAsset.group.position.set(tokPos.x, tokPos.y + 0.06, tokPos.z);
    tokenAsset.group.scale.setScalar(0.56);
    root.add(tokenAsset.group);
    disposableAssets.push(tokenAsset);
    tokenGroup = tokenAsset.group;

    const tokAnchor = new THREE.Object3D();
    tokAnchor.position.set(tokPos.x, tokPos.y + 0.35, tokPos.z);
    root.add(tokAnchor);
    anchorNodes['hs_s1e1_token'] = tokAnchor;

    // Rusted Guardrail Stub & Phosphor Chalk Trace (hs_s1e1_chalk at x:78, depth:0.2)
    const chalkPos = worldPctTo3D(78, 0.2, roomId);
    const chalkAsset = buildChalkGuardrailStub3D(mats, 0.85);
    chalkAsset.group.position.set(chalkPos.x, chalkPos.y, chalkPos.z - 0.35);
    chalkAsset.group.rotation.y = -0.18;
    root.add(chalkAsset.group);
    disposableAssets.push(chalkAsset);

    chalkGlowLight = new THREE.PointLight(0x70d6d1, 0.5, 4.5, 2);
    chalkGlowLight.position.set(chalkPos.x, chalkPos.y + 0.8, chalkPos.z + 0.5);
    root.add(chalkGlowLight);

    const chalkAnchor = new THREE.Object3D();
    chalkAnchor.position.set(chalkPos.x, chalkPos.y + 0.92, chalkPos.z - 0.2);
    root.add(chalkAnchor);
    anchorNodes['hs_s1e1_chalk'] = chalkAnchor;

    // Wooden Trail Signpost ("SUBSTATION ->" at x:88, depth:0.28)
    const signPos = worldPctTo3D(88, 0.28, roomId);
    const signPost = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 1.85, 0.11)), mats.oldTimber);
    signPost.position.set(signPos.x, signPos.y + 0.92, signPos.z - 0.2);
    signPost.castShadow = castShadows;
    root.add(signPost);

    const signBoard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.26, 0.06)), mats.oldTimber);
    signBoard.position.set(signPos.x + 0.22, signPos.y + 1.55, signPos.z - 0.14);
    signBoard.rotation.z = -0.05;
    root.add(signBoard);

    // Treeline Puzzle Receiver Box (x:84, depth:0.48)
    const puzPos = worldPctTo3D(84, 0.48, roomId);
    const puzMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.48, 0.4)), mats.analogueElectronics);
    puzMesh.position.set(puzPos.x, puzPos.y + 0.24, puzPos.z);
    puzMesh.castShadow = castShadows;
    root.add(puzMesh);
    const puzzleAnchor = new THREE.Object3D();
    puzzleAnchor.position.set(puzPos.x, puzPos.y + 0.95, puzPos.z);
    root.add(puzzleAnchor);
    anchorNodes['puzzle_terminal'] = puzzleAnchor;

    // Cool substation horizon beacon beyond treeline
    const pylon = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.36, 4.5, 4)), mats.paintedSteelDark);
    pylon.position.set(11.5, 2.2, -7.2);
    root.add(pylon);
    substationLight = new THREE.PointLight(0x70d6d1, 8.5, 16, 1.6);
    substationLight.position.set(10.6, 3.4, -4.2);
    root.add(substationLight);

    const pinePlacements: [number, number, number][] = [
      [-13.5, -3.9, 1.15],
      [-10.4, -4.6, 1.28],
      [-7.8, -3.4, 1.06],
      [-5.2, -4.9, 1.24],
      [-2.1, -3.7, 1.08],
      [0.8, -4.8, 1.26],
      [3.9, -3.5, 1.02],
      [6.8, -5.0, 1.3],
      [9.9, -4.2, 1.18],
      [13.2, -4.8, 1.22],
      [-10.5, 2.9, 1.2],
      [-1.2, 3.15, 1.1],
      [11.8, 2.9, 1.22],
    ];
    pinePlacements.forEach(([px, pz, scale], i) => {
      const tree = buildFacetedPineTree(1400 + i * 19, scale, mats, castShadows && pz < 2.5);
      tree.group.position.set(px, groundHeightAt(px, pz, roomId) - 0.08, pz);
      root.add(tree.group);
      swayingPines.push(tree);
    });
  }

  // Roadside grass tufts along ditches
  for (let i = 0; i < 18; i++) {
    const gx = -13 + rand() * 26;
    const gz = rand() > 0.5 ? -2.05 + rand() * 0.45 : 2.15 + rand() * 0.4;
    const tuft = buildGrassTuft(700 + i, 0.8 + rand() * 0.65, mats);
    tuft.position.set(gx, groundHeightAt(gx, gz, roomId), gz);
    root.add(tuft);
  }

  // 3. Drifting atmospheric ground mist ribbons
  const mistMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: backdrops.mistTexture,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    })
  );
  const mistPlanes: { mesh: THREE.Mesh; speed: number; baseX: number; phase: number }[] = [];
  for (let i = 0; i < 4; i++) {
    const mMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(16, 2.8)), mistMat);
    const bx = -9 + i * 6.2;
    mMesh.position.set(bx, 0.95 + (i % 2) * 0.35, -3.6 - i * 1.4);
    root.add(mMesh);
    mistPlanes.push({ mesh: mMesh, speed: 0.14 + i * 0.04, baseX: bx, phase: i * 1.6 });
  }

  // 4. Multi-depth Instanced Rain Streaks
  const rainCount = graphicsPreset === 'cinematic' ? 420 : graphicsPreset === 'balanced' ? 240 : 110;
  const rainGeo = trackGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.44, 3));
  const rainMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x99b8c9,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    })
  );
  const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
  rainMesh.frustumCulled = false;
  const rainSeeds = new Float32Array(rainCount * 4); // x, y, z, speed
  for (let i = 0; i < rainCount; i++) {
    rainSeeds[i * 4 + 0] = (rand() - 0.5) * 32;
    rainSeeds[i * 4 + 1] = rand() * 8.5;
    rainSeeds[i * 4 + 2] = -5.5 + rand() * 8.5;
    rainSeeds[i * 4 + 3] = 7.5 + rand() * 4.5;
  }
  root.add(rainMesh);

  // 5. 86.6 MHz Geometric Temporal Anomaly Crystals & Wireframe Echo Ring
  const anomalyGroup = new THREE.Group();
  const anomBasePos = worldPctTo3D(isBend ? 62 : 82, 0.25, roomId);
  anomalyGroup.position.set(anomBasePos.x, anomBasePos.y + 1.9, anomBasePos.z);
  anomalyGroup.visible = false;
  root.add(anomalyGroup);

  const anomalyShards: THREE.Mesh[] = [];
  const shardGeo = trackGeo(new THREE.OctahedronGeometry(0.18, 0));
  for (let i = 0; i < 6; i++) {
    const sh = new THREE.Mesh(shardGeo, mats.anomalyShard);
    const a = (i / 6) * Math.PI * 2;
    sh.position.set(Math.cos(a) * 0.9, Math.sin(a * 2) * 0.35, Math.sin(a) * 0.5);
    anomalyGroup.add(sh);
    anomalyShards.push(sh);
  }
  const wireRingGeo = trackGeo(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(1.15, 0)));
  const wireRingMat = trackMat(
    new THREE.LineBasicMaterial({ color: pal.anomalyHex, transparent: true, opacity: 0.45 })
  );
  const anomalyWireframe = new THREE.LineSegments(wireRingGeo, wireRingMat);
  anomalyGroup.add(anomalyWireframe);

  return {
    root,
    backdrops,
    swayingPines,
    puddleMeshes,
    cruiserGroup,
    cruiserHeadlightLight,
    sodiumLight,
    sodiumCone,
    substationLight,
    ditchRadioHandle,
    tokenGroup,
    chalkGlowLight,
    anomalyGroup,
    anomalyShards,
    anomalyWireframe,
    wireLines,
    rainMesh,
    rainCount,
    rainSeeds,
    mistPlanes,
    anchorNodes,
    updateEnvironment: ({
      timeSec,
      dt,
      hasRadio,
      hasToken,
      cruiserVisible,
      vossShaken,
      flashlightOn,
      aimWorldX,
      aimWorldY,
      radioNear866,
      carrierResonanceActive,
      anomalyIntensity,
      reducedMotion,
      flashSensitivity,
      thunderPulse,
      puzzleSolved,
    }) => {
      // Sway conifers in cold November breeze
      if (!reducedMotion) {
        for (let i = 0; i < swayingPines.length; i++) {
          const p = swayingPines[i];
          const windBoost = carrierResonanceActive ? 1.55 : 1;
          p.canopyGroup.rotation.z = Math.sin(timeSec * 0.95 + p.phase) * p.amplitude * windBoost;
          p.canopyGroup.rotation.x = Math.cos(timeSec * 0.72 + p.phase) * p.amplitude * 0.55;
        }
        // Subtle mist drift
        for (let i = 0; i < mistPlanes.length; i++) {
          const m = mistPlanes[i];
          m.mesh.position.x = m.baseX + Math.sin(timeSec * m.speed + m.phase) * 2.1;
        }
      }

      // Rain update
      for (let i = 0; i < rainCount; i++) {
        const idx = i * 4;
        if (!reducedMotion) {
          rainSeeds[idx + 1] -= rainSeeds[idx + 3] * dt;
          if (rainSeeds[idx + 1] < 0) {
            rainSeeds[idx + 1] = 8.5;
          }
        }
        _dummy.position.set(rainSeeds[idx], rainSeeds[idx + 1], rainSeeds[idx + 2]);
        _dummy.rotation.set(0, 0, -0.14);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        rainMesh.setMatrixAt(i, _dummy.matrix);
      }
      rainMesh.instanceMatrix.needsUpdate = true;

      // Dynamic interactive world state visibility
      if (ditchRadioHandle) {
        ditchRadioHandle.group.visible = !hasRadio;
      }
      if (tokenGroup) {
        tokenGroup.visible = !hasToken;
        if (!hasToken && !reducedMotion) {
          tokenGroup.rotation.y = Math.sin(timeSec * 0.7) * 0.25;
        }
      }
      if (cruiserGroup) {
        cruiserGroup.visible = cruiserVisible;
      }
      if (cruiserHeadlightLight) {
        cruiserHeadlightLight.intensity = cruiserVisible ? (vossShaken ? 2.5 : 10.5) : 0;
      }

      // Sodium lamp reacts subtly to 86.6 MHz carrier or lightning (respects flashSensitivity!)
      if (sodiumLight) {
        const resonanceDip =
          radioNear866 || carrierResonanceActive
            ? flashSensitivity
              ? 0.72
              : 0.45 + Math.sin(timeSec * 9.5) * 0.35
            : 1.0;
        const solvedDim = puzzleSolved ? 0.68 : 1.0;
        sodiumLight.intensity = 14.5 * resonanceDip * solvedDim + thunderPulse * 6;
      }
      if (sodiumCone) {
        const coneMat = sodiumCone.material as THREE.MeshBasicMaterial;
        coneMat.opacity = radioNear866 ? 0.13 : puzzleSolved ? 0.055 : 0.088;
      }

      // Phosphor chalk trace reacts directly when flashlight shines near guardrail stub
      if (chalkGlowLight && !isBend) {
        const dist = Math.hypot(aimWorldX - 78, aimWorldY - 44);
        chalkGlowLight.intensity = flashlightOn && dist <= 20 ? 3.8 : 0.35;
      }

      // 86.6 MHz geometric temporal anomaly crystallization
      const showAnomaly = anomalyIntensity > 0.05 || radioNear866 || carrierResonanceActive;
      anomalyGroup.visible = showAnomaly;
      if (showAnomaly) {
        const speed = reducedMotion ? 0 : carrierResonanceActive ? 1.45 : 0.7;
        anomalyGroup.rotation.y += dt * speed * 0.4;
        anomalyWireframe.rotation.x += dt * speed * 0.35;
        for (let i = 0; i < anomalyShards.length; i++) {
          const sh = anomalyShards[i];
          const a = (i / anomalyShards.length) * Math.PI * 2 + (reducedMotion ? 0 : timeSec * speed * 0.7);
          const rad = 0.85 + (reducedMotion ? 0 : Math.sin(timeSec * 2 + i) * 0.14);
          sh.position.set(Math.cos(a) * rad, Math.sin(a * 2 + timeSec * speed) * 0.38, Math.sin(a) * 0.55);
          if (!reducedMotion) {
            sh.rotation.y += dt * 1.2;
            sh.rotation.x += dt * 0.8;
          }
        }
      }
    },
    dispose: () => {
      backdrops.dispose();
      disposableAssets.forEach((a) => a.dispose());
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
    },
  };
}
