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

import {
  WORLD_X_MAX_PCT,
  WORLD_X_MIN_PCT,
  WORLD_X_SCALE,
  WORLD_Z_DEPTH,
  groundHeightAt,
  threeDToWorldPct,
  worldPctTo3D,
} from './worldCoords3D';
import {
  buildAnimatedWireSpan3D,
  buildDistantVehicle3D,
  buildStorytellingDetail3D,
  updateAnimatedWireSpans3D,
  type AnimatedWireSpan,
  type DistantVehicleHandle,
} from './livingWorld3D';
import { SceneBuilderTracker } from './roomProps3D';
import {
  applyMaterialMorphBlend,
  buildFrequencyMotif3D,
  ERA_VISUAL_CONDITIONS,
  type TemporalMorphState,
} from './temporalMorph3D';
import {
  createBeveledBoxGeometry,
  createContactShadowPlane,
  createGroundLightPoolMaterial,
  createIrregularPuddleGeometry,
  createVolumetricShaftMaterial,
} from '../geometry/chamferedGeometry';

export {
  WORLD_X_MAX_PCT,
  WORLD_X_MIN_PCT,
  WORLD_X_SCALE,
  WORLD_Z_DEPTH,
  groundHeightAt,
  threeDToWorldPct,
  worldPctTo3D,
};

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
    inspectedIds?: string[];
    temporalMorph?: TemporalMorphState;
    cycleCount?: number;
    activeAnomalyKind?: string | null;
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
  const wireSpans: AnimatedWireSpan[] = [];
  const grassTufts: { group: THREE.Group; phase: number }[] = [];
  const livingTracker = new SceneBuilderTracker();
  const anchorNodes: Record<string, THREE.Object3D> = {};

  let cruiserGroup: THREE.Group | null = null;
  let cruiserHeadlightLight: THREE.SpotLight | null = null;
  let distantVehicle: DistantVehicleHandle | null = null;
  let bikeGroup: THREE.Group | null = null;
  let receiverWhip: THREE.Mesh | null = null;
  let treelinePuzBox: THREE.Mesh | null = null;
  let ribbonSway: { obj: THREE.Object3D; phase: number } | null = null;
  let sodiumLight: THREE.PointLight | null = null;
  let sodiumCone: THREE.Mesh | null = null;
  let substationLight: THREE.PointLight | null = null;
  let ditchRadioHandle: PocketRadio3DHandle | null = null;
  let ditchRadioPool: THREE.Mesh | null = null;
  let ditchRadioLight: THREE.PointLight | null = null;
  let tokenGroup: THREE.Group | null = null;
  let chalkGlowLight: THREE.PointLight | null = null;

  if (isBend) {
    // Distant slate river shimmer along far left valley (matches River Road key art benchmark)
    const riverGeo = trackGeo(new THREE.PlaneGeometry(18, 4.2, 16, 4));
    riverGeo.rotateX(-Math.PI / 2);
    const riverPos = riverGeo.attributes.position;
    for (let i = 0; i < riverPos.count; i++) {
      riverPos.setY(i, Math.sin(riverPos.getX(i) * 0.7 + riverPos.getZ(i) * 1.1) * 0.015);
    }
    riverGeo.computeVertexNormals();
    const riverMesh = new THREE.Mesh(riverGeo, mats.puddleWater);
    riverMesh.position.set(-10.5, -0.06, -9.2);
    root.add(riverMesh);
    puddleMeshes.push(riverMesh);

    // Wet Asphalt Road with subtle faceted micro-undulation so planes catch alternating sodium & moon highlights
    const roadGeo = trackGeo(new THREE.PlaneGeometry(52, 2.75, 44, 5));
    roadGeo.rotateX(-Math.PI / 2);
    const rPos = roadGeo.attributes.position;
    for (let i = 0; i < rPos.count; i++) {
      const rx = rPos.getX(i);
      const rz = rPos.getZ(i);
      const micro = Math.sin(rx * 1.37 + rz * 2.13) * 0.012 + Math.cos(rx * 0.81 - rz * 1.67) * 0.009;
      rPos.setY(i, micro);
    }
    roadGeo.computeVertexNormals();
    const road = new THREE.Mesh(roadGeo, mats.wetAsphalt);
    road.position.set(0, 0.032, 1.0);
    road.receiveShadow = true;
    root.add(road);

    // Center dashed muted yellow highway stripes (polygonOffset avoids Z-fighting)
    const stripeMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xa2834b,
        transparent: true,
        opacity: 0.48,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const stripeGeo = trackGeo(new THREE.PlaneGeometry(1.18, 0.078));
    stripeGeo.rotateX(-Math.PI / 2);
    for (let sx = -18; sx <= 18; sx += 3.1) {
      const st = new THREE.Mesh(stripeGeo, stripeMat);
      st.position.set(sx, 0.044, 1.02);
      root.add(st);
    }

    // Gravel shoulder beside guardrail
    const shoulderGeo = trackGeo(new THREE.PlaneGeometry(52, 2.05, 32, 2));
    shoulderGeo.rotateX(-Math.PI / 2);
    const shoulder = new THREE.Mesh(shoulderGeo, mats.gravel);
    shoulder.position.set(0, 0.046, -1.25);
    shoulder.receiveShadow = true;
    root.add(shoulder);

    // Irregular organic rain puddles along bend asphalt & shoulder (animated ripple normals!)
    const puddleSpecs: [number, number, number, number, number][] = [
      [-6.8, 0.88, 1.85, 0.72, 101],
      [-0.4, 1.25, 2.35, 0.82, 202],
      [3.35, 0.48, 2.55, 0.9, 303],
      [7.4, 1.05, 1.65, 0.65, 404],
    ];
    puddleSpecs.forEach(([px, pz, rx, rz, pSeed]) => {
      const pGeo = trackGeo(createIrregularPuddleGeometry(pSeed, rx, rz, 20));
      const puddle = new THREE.Mesh(pGeo, mats.puddleWater);
      puddle.position.set(px, 0.052, pz);
      puddle.receiveShadow = true;
      root.add(puddle);
      puddleMeshes.push(puddle);
    });

    // Guardrail span behind shoulder (z = -2.28) with chamfered beams & amber reflector tabs to catch sodium rim light
    const guardrailGroup = new THREE.Group();
    const postGeo = trackGeo(createBeveledBoxGeometry(0.12, 0.74, 0.12, 0.015, 1));
    const railSpan = trackGeo(createBeveledBoxGeometry(2.65, 0.22, 0.075, 0.016, 1));
    const reflectorGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.11, 0.025));
    const reflectorMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xeab867 }));
    const bracketGeo = trackGeo(createBeveledBoxGeometry(0.16, 0.19, 0.055, 0.008, 1));
    for (let gx = -12; gx <= 12; gx += 2.6) {
      const post = new THREE.Mesh(postGeo, mats.oldTimber);
      post.position.set(gx, 0.37, -2.28);
      post.castShadow = castShadows;
      post.receiveShadow = true;
      guardrailGroup.add(post);

      const bracket = new THREE.Mesh(bracketGeo, mats.paintedSteelDark);
      bracket.position.set(gx, 0.48, -2.22);
      guardrailGroup.add(bracket);

      // Subtle reflective delineator tabs every other post to guide eye along the bend toward the treeline exit
      if (Math.round((gx + 12) / 2.6) % 2 === 1) {
        const refl = new THREE.Mesh(reflectorGeo, reflectorMat);
        refl.position.set(gx, 0.62, -2.18);
        guardrailGroup.add(refl);
      }

      if (gx < 11) {
        const span = new THREE.Mesh(railSpan, mats.rustedMetal);
        span.position.set(gx + 1.3, 0.48, -2.21);
        span.castShadow = castShadows;
        span.receiveShadow = true;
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

        // Soft Fresnel-faded volumetric light shaft cone + warm road bounce pool
        const coneMat = trackMat(createVolumetricShaftMaterial(pal.sodiumHex, 0.18));
        sodiumCone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.85, 4.55, 20, 1, true)), coneMat);
        sodiumCone.position.set(0, 2.22, 1.42);
        pg.add(sodiumCone);

        const poolGeo = trackGeo(new THREE.PlaneGeometry(6.8, 4.2));
        poolGeo.rotateX(-Math.PI / 2);
        const poolMat = trackMat(createGroundLightPoolMaterial(pal.sodiumHex, 0.24));
        const sodiumPool = new THREE.Mesh(poolGeo, poolMat);
        sodiumPool.position.set(pos3.x, pos3.y + 0.06, pos3.z + 0.95);
        root.add(sodiumPool);

        sodiumLight = new THREE.PointLight(pal.sodiumHex, 18, 15, 1.55);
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

    const addWireSpan = (a: THREE.Vector3, b: THREE.Vector3, sag: number, phase: number) => {
      const lineMat = trackMat(new THREE.LineBasicMaterial({ color: 0x263544, transparent: true, opacity: 0.78 }));
      const { line, geo, span } = buildAnimatedWireSpan3D(a, b, sag, lineMat, phase, 0.055);
      trackGeo(geo);
      root.add(line);
      wireLines.push(line);
      wireSpans.push(span);
    };
    addWireSpan(poleWestOff, poleWestTop, 0.38, 0.0);
    addWireSpan(poleWestTop, poleSodiumTop, 0.52, 1.3);
    addWireSpan(poleSodiumTop, poleEastOff, 0.45, 2.4);

    // Subtle distant Route 14 vehicle passing along far ridge road (non-blocking)
    distantVehicle = buildDistantVehicle3D(livingTracker, mats, -9.8, 198611);
    root.add(distantVehicle.group);

    // Subtle environmental storytelling: County Milepost "RT 14" & drainage culvert pipe
    const milePos = worldPctTo3D(14, 0.19, roomId);
    const milestone = buildStorytellingDetail3D(livingTracker, mats, 'milestone_rt14');
    milestone.group.position.set(milePos.x, milePos.y, milePos.z - 0.1);
    root.add(milestone.group);

    const culvPos = worldPctTo3D(67, 0.88, roomId);
    const culvert = buildStorytellingDetail3D(livingTracker, mats, 'culvert_pipe');
    culvert.group.position.set(culvPos.x, culvPos.y - 0.04, culvPos.z);
    culvert.group.rotation.y = 0.28;
    root.add(culvert.group);

    // Hotspot Props in Bend: Daniel's Bicycle (x:34, depth:0.62) & Field Radio (x:64, depth:0.72)
    const bikePos = worldPctTo3D(34, 0.62, roomId);
    const bikeAsset = buildDanielBicycle3D(mats, inspectedBike);
    bikeAsset.group.position.set(bikePos.x, bikePos.y + 0.02, bikePos.z);
    bikeAsset.group.rotation.y = -0.34;
    bikeAsset.group.scale.setScalar(1.08);
    root.add(bikeAsset.group);
    disposableAssets.push(bikeAsset);
    bikeGroup = bikeAsset.group;

    const bikeContact = createContactShadowPlane(0.88, 0.42, backdrops.contactShadowTexture, 0.48);
    trackGeo(bikeContact.geometry);
    trackMat(bikeContact.material);
    bikeContact.mesh.position.set(bikePos.x, bikePos.y + 0.036, bikePos.z);
    root.add(bikeContact.mesh);

    // Warm bicycle headlamp ground spill decal (guides eye immediately from spawn toward Daniel's bike)
    const bikePoolGeo = trackGeo(new THREE.PlaneGeometry(3.3, 2.2));
    bikePoolGeo.rotateX(-Math.PI / 2);
    const bikePoolMat = trackMat(createGroundLightPoolMaterial(0xffd07a, 0.34));
    const bikePool = new THREE.Mesh(bikePoolGeo, bikePoolMat);
    bikePool.position.set(bikePos.x + 0.72, bikePos.y + 0.048, bikePos.z + 0.24);
    root.add(bikePool);

    const bikeAnchor = new THREE.Object3D();
    bikeAnchor.position.set(bikePos.x, bikePos.y + 0.65, bikePos.z);
    root.add(bikeAnchor);
    anchorNodes['hs_s1e1_bike'] = bikeAnchor;

    const radioPos = worldPctTo3D(64, 0.72, roomId);
    ditchRadioHandle = buildPocketRadio3D(mats);
    ditchRadioHandle.group.position.set(radioPos.x, radioPos.y + 0.14, radioPos.z);
    ditchRadioHandle.group.rotation.set(-0.28, 0.42, 0.22);
    ditchRadioHandle.group.scale.setScalar(0.34);
    ditchRadioHandle.setState(86.6, 0.92, true, false);
    root.add(ditchRadioHandle.group);
    disposableAssets.push(ditchRadioHandle);

    // Subtle cyan backlit dial spill in the ditch so the modified radio reads naturally before pickup
    const radioPoolGeo = trackGeo(new THREE.PlaneGeometry(1.7, 1.25));
    radioPoolGeo.rotateX(-Math.PI / 2);
    const radioPoolMat = trackMat(createGroundLightPoolMaterial(0x7ae6db, 0.26));
    ditchRadioPool = new THREE.Mesh(radioPoolGeo, radioPoolMat);
    ditchRadioPool.position.set(radioPos.x, radioPos.y + 0.046, radioPos.z + 0.04);
    root.add(ditchRadioPool);

    ditchRadioLight = new THREE.PointLight(0x7ae6db, 2.2, 4.2, 1.8);
    ditchRadioLight.position.set(radioPos.x, radioPos.y + 0.42, radioPos.z + 0.18);
    root.add(ditchRadioLight);

    const radioContact = createContactShadowPlane(0.32, 0.24, backdrops.contactShadowTexture, 0.44);
    trackGeo(radioContact.geometry);
    trackMat(radioContact.material);
    radioContact.mesh.position.set(radioPos.x, radioPos.y + 0.038, radioPos.z);
    root.add(radioContact.mesh);

    const radioAnchor = new THREE.Object3D();
    radioAnchor.position.set(radioPos.x, radioPos.y + 0.36, radioPos.z);
    root.add(radioAnchor);
    anchorNodes['hs_s1e1_radio'] = radioAnchor;

    // Composite weathered timber trailhead lantern landmark linking organically to Pine Treeline exit
    const bendExitPos = worldPctTo3D(91.5, 0.32, roomId);
    const exitLandmark = new THREE.Group();
    exitLandmark.name = 'bend_exit_lantern_post';
    exitLandmark.position.set(bendExitPos.x, bendExitPos.y, bendExitPos.z - 0.18);

    const exitPost = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.11, 1.92, 0.11, 0.014, 1)),
      mats.oldTimber
    );
    exitPost.position.set(0, 0.96, 0);
    exitPost.castShadow = castShadows;
    exitPost.receiveShadow = true;
    exitLandmark.add(exitPost);

    const exitArm = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.56, 0.08, 0.08, 0.01, 1)),
      mats.oldTimber
    );
    exitArm.position.set(-0.22, 1.82, 0.03);
    exitArm.castShadow = castShadows;
    exitLandmark.add(exitArm);

    const exitBrace = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.32, 0.055, 0.055, 0.008, 1)),
      mats.oldTimber
    );
    exitBrace.position.set(-0.14, 1.66, 0.03);
    exitBrace.rotation.z = 0.72;
    exitLandmark.add(exitBrace);

    const exitCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.115, 0.085, 6)), mats.paintedSteelDark);
    exitCap.position.set(-0.42, 1.73, 0.03);
    exitLandmark.add(exitCap);

    const exitLampGlass = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.062, 0.055, 0.14, 6)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0xffd584 }))
    );
    exitLampGlass.position.set(-0.42, 1.63, 0.03);
    exitLandmark.add(exitLampGlass);

    const exitCageBase = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.072, 0.065, 0.032, 6)),
      mats.paintedSteelDark
    );
    exitCageBase.position.set(-0.42, 1.55, 0.03);
    exitLandmark.add(exitCageBase);

    root.add(exitLandmark);

    const exitPoolGeo = trackGeo(new THREE.PlaneGeometry(2.6, 2.2));
    exitPoolGeo.rotateX(-Math.PI / 2);
    const exitPoolMat = trackMat(createGroundLightPoolMaterial(0xffcb72, 0.24));
    const exitPool = new THREE.Mesh(exitPoolGeo, exitPoolMat);
    exitPool.position.set(bendExitPos.x - 0.36, bendExitPos.y + 0.045, bendExitPos.z - 0.1);
    root.add(exitPool);

    const exitLampLight = new THREE.PointLight(0xffcb72, 4.0, 7.2, 1.75);
    exitLampLight.position.set(bendExitPos.x - 0.42, bendExitPos.y + 1.64, bendExitPos.z + 0.05);
    root.add(exitLampLight);

    // County Patrol Cruiser parked on shoulder behind Inspector Voss (x:39, depth:0.16)
    const cruiserAsset = buildPatrolCruiser3D(mats, false);
    const cPos = worldPctTo3D(39, 0.14, roomId);
    cruiserAsset.group.position.set(cPos.x, cPos.y + 0.02, cPos.z);
    cruiserAsset.group.rotation.y = -0.14;
    root.add(cruiserAsset.group);
    disposableAssets.push(cruiserAsset);
    cruiserGroup = cruiserAsset.group;

    const cruiserContact = createContactShadowPlane(2.35, 1.05, backdrops.contactShadowTexture, 0.56);
    trackGeo(cruiserContact.geometry);
    trackMat(cruiserContact.material);
    cruiserContact.mesh.position.set(cPos.x, cPos.y + 0.052, cPos.z);
    cruiserContact.mesh.rotation.y = -0.14;
    root.add(cruiserContact.mesh);

    cruiserHeadlightLight = new THREE.SpotLight(0xfff0cc, 9.5, 11.5, 0.48, 0.65, 1.5);
    cruiserHeadlightLight.position.set(cPos.x + 1.4, cPos.y + 0.75, cPos.z + 0.1);
    cruiserHeadlightLight.target.position.set(cPos.x + 6.5, cPos.y + 0.1, cPos.z + 0.6);
    root.add(cruiserHeadlightLight);
    root.add(cruiserHeadlightLight.target);

    const cruiserAnchor = new THREE.Object3D();
    cruiserAnchor.position.set(cPos.x + 1.5, cPos.y + 0.95, cPos.z);
    root.add(cruiserAnchor);
    anchorNodes['prop_amb_s1e1_headlights'] = cruiserAnchor;

    // Puzzle Receiver Field Box on beveled wooden crate (x:78, depth:0.46)
    const puzPos = worldPctTo3D(78, 0.46, roomId);
    const puzBox = new THREE.Group();
    puzBox.position.set(puzPos.x, puzPos.y + 0.02, puzPos.z);
    const crate = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.68, 0.56, 0.48, 0.022, 1)),
      mats.oldTimber
    );
    crate.position.y = 0.28;
    crate.castShadow = castShadows;
    crate.receiveShadow = true;
    puzBox.add(crate);

    const receiverUnit = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.54, 0.34, 0.36, 0.02, 1)),
      mats.analogueElectronics
    );
    receiverUnit.position.y = 0.73;
    receiverUnit.castShadow = castShadows;
    puzBox.add(receiverUnit);

    const crtFace = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.28, 0.18)), mats.radioCyanGlow);
    crtFace.position.set(-0.08, 0.75, 0.186);
    puzBox.add(crtFace);

    const whip = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.008, 0.012, 0.68, 5)), mats.brass);
    whip.position.set(0.2, 1.05, -0.05);
    puzBox.add(whip);
    receiverWhip = whip;
    root.add(puzBox);

    const crateContact = createContactShadowPlane(0.52, 0.38, backdrops.contactShadowTexture, 0.46);
    trackGeo(crateContact.geometry);
    trackMat(crateContact.material);
    crateContact.mesh.position.set(puzPos.x, puzPos.y + 0.036, puzPos.z);
    root.add(crateContact.mesh);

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

    const rockContact = createContactShadowPlane(0.56, 0.42, backdrops.contactShadowTexture, 0.42);
    trackGeo(rockContact.geometry);
    trackMat(rockContact.material);
    rockContact.mesh.position.set(rockPos.x, rockPos.y + 0.035, rockPos.z);
    root.add(rockContact.mesh);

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

    const puddle1 = new THREE.Mesh(trackGeo(createIrregularPuddleGeometry(707, 1.65, 0.72, 18)), mats.puddleWater);
    puddle1.position.set(-4.2, 0.036, 0.45);
    puddle1.receiveShadow = true;
    root.add(puddle1);
    puddleMeshes.push(puddle1);

    // Felled cedar stump near x:40
    const stumpPos = worldPctTo3D(40, 0.26, roomId);
    const stump = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.44, 0.56, 7)), mats.pineBark);
    stump.position.set(stumpPos.x, stumpPos.y + 0.25, stumpPos.z);
    stump.castShadow = castShadows;
    stump.receiveShadow = true;
    root.add(stump);
    const stumpContact = createContactShadowPlane(0.86, 0.72, backdrops.contactShadowTexture, 0.46);
    trackGeo(stumpContact.geometry);
    trackMat(stumpContact.material);
    stumpContact.mesh.position.set(stumpPos.x, stumpPos.y + 0.025, stumpPos.z);
    root.add(stumpContact.mesh);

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

    const signBoard = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(1.15, 0.26, 0.075, 0.014, 1)),
      mats.oldTimber
    );
    signBoard.position.set(signPos.x + 0.22, signPos.y + 1.55, signPos.z - 0.14);
    signBoard.rotation.z = -0.05;
    root.add(signBoard);

    // Warm trailhead marker lantern cage & ground spill on signpost (diegetic exit landmark)
    const lanternCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.115, 0.09, 6)), mats.paintedSteelDark);
    lanternCap.position.set(signPos.x, signPos.y + 1.98, signPos.z - 0.2);
    root.add(lanternCap);
    const lanternGlass = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.065, 0.06, 0.14, 6)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0xffd584 }))
    );
    lanternGlass.position.set(signPos.x, signPos.y + 1.89, signPos.z - 0.2);
    root.add(lanternGlass);
    const lanternBase = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.072, 0.065, 0.032, 6)),
      mats.paintedSteelDark
    );
    lanternBase.position.set(signPos.x, signPos.y + 1.81, signPos.z - 0.2);
    root.add(lanternBase);
    const signPoolGeo = trackGeo(new THREE.PlaneGeometry(2.5, 2.0));
    signPoolGeo.rotateX(-Math.PI / 2);
    const signPoolMat = trackMat(createGroundLightPoolMaterial(0xffcb72, 0.22));
    const signPool = new THREE.Mesh(signPoolGeo, signPoolMat);
    signPool.position.set(signPos.x, signPos.y + 0.035, signPos.z - 0.12);
    root.add(signPool);
    const lanternLight = new THREE.PointLight(0xffcb72, 4.4, 7.6, 1.75);
    lanternLight.position.set(signPos.x, signPos.y + 1.88, signPos.z - 0.12);
    root.add(lanternLight);

    // Treeline Puzzle Receiver Box (x:84, depth:0.48)
    const puzPos = worldPctTo3D(84, 0.48, roomId);
    const puzMesh = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.56, 0.48, 0.4, 0.022, 1)),
      mats.analogueElectronics
    );
    puzMesh.position.set(puzPos.x, puzPos.y + 0.24, puzPos.z);
    puzMesh.castShadow = castShadows;
    root.add(puzMesh);
    const treelinePuzContact = createContactShadowPlane(0.68, 0.52, backdrops.contactShadowTexture, 0.46);
    trackGeo(treelinePuzContact.geometry);
    trackMat(treelinePuzContact.material);
    treelinePuzContact.mesh.position.set(puzPos.x, puzPos.y + 0.025, puzPos.z);
    root.add(treelinePuzContact.mesh);
    treelinePuzBox = puzMesh;
    const puzzleAnchor = new THREE.Object3D();
    puzzleAnchor.position.set(puzPos.x, puzPos.y + 0.95, puzPos.z);
    root.add(puzzleAnchor);
    anchorNodes['puzzle_terminal'] = puzzleAnchor;

    // Treeline storytelling details: Fluttering yellow ribbon snagged on cedar & 1953 survey stake
    const ribPos = worldPctTo3D(24, 0.28, roomId);
    const ribbonDetail = buildStorytellingDetail3D(livingTracker, mats, 'lost_ribbon');
    ribbonDetail.group.position.set(ribPos.x, ribPos.y + 1.05, ribPos.z - 0.8);
    root.add(ribbonDetail.group);
    if (ribbonDetail.swayTarget) {
      ribbonSway = { obj: ribbonDetail.swayTarget, phase: 0.7 };
    }

    const stakePos = worldPctTo3D(64, 0.24, roomId);
    const stakeDetail = buildStorytellingDetail3D(livingTracker, mats, 'survey_stake');
    stakeDetail.group.position.set(stakePos.x, stakePos.y, stakePos.z - 0.35);
    root.add(stakeDetail.group);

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
    grassTufts.push({ group: tuft, phase: rand() * Math.PI * 2 });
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

  // 4b. Instanced Wet-Ground Rain Ripple Rings across road & treeline puddles
  const rippleCount = graphicsPreset === 'cinematic' ? 28 : graphicsPreset === 'balanced' ? 16 : 8;
  const rippleGeo = trackGeo(new THREE.RingGeometry(0.12, 0.18, 14));
  rippleGeo.rotateX(-Math.PI / 2);
  const rippleMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xa4cbdc,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    })
  );
  const rippleMesh = new THREE.InstancedMesh(rippleGeo, rippleMat, rippleCount);
  rippleMesh.frustumCulled = false;
  const rippleSeeds = new Float32Array(rippleCount * 4);
  for (let i = 0; i < rippleCount; i++) {
    rippleSeeds[i * 4 + 0] = (rand() - 0.5) * 18;
    rippleSeeds[i * 4 + 1] = -0.3 + rand() * 2.1;
    rippleSeeds[i * 4 + 2] = rand();
    rippleSeeds[i * 4 + 3] = 0.6 + rand() * 0.55;
  }
  root.add(rippleMesh);

  // 5. 86.6 MHz Signature Geometric Motif + Temporal Echoes Showcase (1953 / 1986 / 2052)
  const anomalyGroup = new THREE.Group();
  const anomBasePos = worldPctTo3D(isBend ? 62 : 82, 0.25, roomId);
  anomalyGroup.position.set(anomBasePos.x, anomBasePos.y + 1.9, anomBasePos.z);
  anomalyGroup.visible = false;
  root.add(anomalyGroup);

  const frequencyMotif = buildFrequencyMotif3D(pal.anomalyHex, 1.05);
  anomalyGroup.add(frequencyMotif.group);

  // Kept for RiverRoadScene3DHandle backwards-compatibility
  const anomalyShards: THREE.Mesh[] = [];
  const wireRingGeo = trackGeo(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(0.45, 0)));
  const wireRingMat = trackMat(new THREE.LineBasicMaterial({ color: pal.anomalyHex, transparent: true, opacity: 0.2 }));
  const anomalyWireframe = new THREE.LineSegments(wireRingGeo, wireRingMat);
  anomalyGroup.add(anomalyWireframe);

  // 5b. Cross-Era Showcase Anchored Construction/Decay Layers (1953 Survey vs 2052 Echo Decay)
  const eraSurvey1953Group = new THREE.Group();
  eraSurvey1953Group.visible = false;
  root.add(eraSurvey1953Group);
  for (let sx = -9; sx <= 9; sx += 4.5) {
    const stake = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.68, 0.08)), mats.warmTimber);
    stake.position.set(sx, 0.34, -2.02);
    stake.rotation.z = (sx % 2) * 0.06;
    eraSurvey1953Group.add(stake);
    const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.09, 0.1)), mats.eraAccent);
    band.position.set(sx, 0.56, -2.02);
    eraSurvey1953Group.add(band);
  }
  const surveyTimberBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(19, 0.08, 0.08)), mats.warmTimber);
  surveyTimberBar.position.set(0, 0.52, -2.02);
  eraSurvey1953Group.add(surveyTimberBar);

  const eraDecay2052Group = new THREE.Group();
  eraDecay2052Group.visible = false;
  root.add(eraDecay2052Group);
  for (let dx = -8; dx <= 8; dx += 4.0) {
    const shard = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.24, 0.72, 4)), mats.rustedMetal);
    shard.position.set(dx, 0.36, -2.18);
    shard.rotation.z = (dx > 0 ? -1 : 1) * 0.24;
    eraDecay2052Group.add(shard);
    const brush = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.32, 0)), mats.pineFoliageDark);
    brush.position.set(dx + 0.6, 0.22, -1.85);
    brush.scale.set(1.2, 0.7, 1.0);
    eraDecay2052Group.add(brush);
  }

  // 5c. Cyclical Temporal Ghost Echo (faint repeating 1986 bicycle silhouette)
  const ghostMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x70d6d1,
      transparent: true,
      opacity: 0.24,
      wireframe: true,
      depthWrite: false,
    })
  );
  const ghostBicycleEcho = new THREE.Group();
  ghostBicycleEcho.visible = false;
  const gWheelGeo = trackGeo(new THREE.TorusGeometry(0.28, 0.025, 5, 10));
  const gwL = new THREE.Mesh(gWheelGeo, ghostMat);
  gwL.position.set(-0.42, 0.28, 0);
  const gwR = new THREE.Mesh(gWheelGeo, ghostMat);
  gwR.position.set(0.42, 0.28, 0);
  const gFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.85, 0.06, 0.04)), ghostMat);
  gFrame.position.set(0, 0.45, 0);
  ghostBicycleEcho.add(gwL, gwR, gFrame);
  ghostBicycleEcho.position.set(-2.5, 0.04, -0.55);
  root.add(ghostBicycleEcho);

  // 5d. Independent Shadow Silhouette (moves subtly out of sync during anomalies / Second Cycle)
  const shadowEchoMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x05080f,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    })
  );
  const independentShadow = new THREE.Group();
  independentShadow.visible = false;
  const shBody = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.24, 1.35, 5)), shadowEchoMat);
  shBody.position.y = 0.68;
  const shHead = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.14, 0)), shadowEchoMat);
  shHead.position.y = 1.48;
  independentShadow.add(shBody, shHead);
  independentShadow.position.set(isBend ? -4.5 : 3.4, 0.04, -2.55);
  root.add(independentShadow);

  const _colorLerpA = new THREE.Color();
  const _colorLerpB = new THREE.Color();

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
      inspectedIds = [],
      temporalMorph,
      cycleCount = 1,
      activeAnomalyKind = null,
    }) => {
      const windBoost = carrierResonanceActive ? 1.55 : 1 + Math.max(0, thunderPulse) * 0.5;
      if (!reducedMotion) {
        mats.updateWaterRipples?.(timeSec, windBoost);
      }
      const morphWeight = temporalMorph?.morphWeight ?? 0;
      const targetEra = temporalMorph?.targetEra ?? 1986;
      const foliageEraScale = temporalMorph
        ? THREE.MathUtils.lerp(1, ERA_VISUAL_CONDITIONS[targetEra].foliageScale, morphWeight)
        : 1;

      if (temporalMorph && morphWeight > 0.01) {
        applyMaterialMorphBlend(mats, temporalMorph.sourceEra, temporalMorph.targetEra, morphWeight);
      }

      // Morph era-specific structural layers cleanly around invariant world anchors
      eraSurvey1953Group.visible = targetEra === 1953 && morphWeight > 0.14;
      if (eraSurvey1953Group.visible) {
        eraSurvey1953Group.position.y = -0.35 * (1 - morphWeight);
      }
      eraDecay2052Group.visible = targetEra === 2052 && morphWeight > 0.14;
      if (eraDecay2052Group.visible) {
        eraDecay2052Group.position.y = -0.25 * (1 - morphWeight);
      }

      // Cyclical ghost bicycle echo along bend shoulder
      const showGhostEcho = (temporalMorph?.echoVisibility ?? 0) > 0.25 || radioNear866 || carrierResonanceActive;
      ghostBicycleEcho.visible = showGhostEcho && isBend;
      if (ghostBicycleEcho.visible) {
        const cycleProgress = reducedMotion ? 0.45 : (timeSec * 0.22) % 1;
        ghostBicycleEcho.position.x = THREE.MathUtils.lerp(-6.2, 4.8, cycleProgress);
        ghostMat.opacity = Math.min(0.32, (temporalMorph?.echoVisibility ?? 0.35) * 0.35);
      }

      // Independent shadow silhouette (drifts softly along treeline/culvert during anomalies or 2nd Cycle)
      const showIndepShadow =
        activeAnomalyKind === 'silhouette_vanish' ||
        (temporalMorph?.echoVisibility ?? 0) > 0.34 ||
        cycleCount > 1;
      independentShadow.visible = showIndepShadow;
      if (independentShadow.visible) {
        const drift = reducedMotion ? 0 : Math.sin(timeSec * 0.55) * 1.4;
        independentShadow.position.x = (isBend ? -4.2 : 3.4) + drift;
        independentShadow.rotation.y = (temporalMorph?.shadowAngleShift ?? 0.12) * 1.5;
        shadowEchoMat.opacity = activeAnomalyKind === 'silhouette_vanish' ? 0.65 : cycleCount > 1 ? 0.26 : 0.42;
      }

      // Sway conifers (with era foliage scale morphing), grass tufts, wires & ribbon
      for (let i = 0; i < swayingPines.length; i++) {
        const p = swayingPines[i];
        p.canopyGroup.scale.setScalar(foliageEraScale);
        if (!reducedMotion) {
          p.canopyGroup.rotation.z = Math.sin(timeSec * 0.95 + p.phase) * p.amplitude * windBoost;
          p.canopyGroup.rotation.x = Math.cos(timeSec * 0.72 + p.phase) * p.amplitude * 0.55;
        }
      }
      const windGust = reducedMotion
        ? 0
        : Math.sin(timeSec * 0.42) * 0.28 + Math.sin(timeSec * 0.91) * 0.12;
      if (!reducedMotion) {
        for (let i = 0; i < grassTufts.length; i++) {
          const gt = grassTufts[i];
          gt.group.rotation.z = Math.sin(timeSec * 1.9 + gt.phase) * 0.09 * windBoost;
        }
        updateAnimatedWireSpans3D(wireSpans, timeSec, windBoost, false);
        if (ribbonSway) {
          ribbonSway.obj.rotation.z = 0.14 + Math.sin(timeSec * 2.6 + ribbonSway.phase) * 0.22;
        }
        for (let i = 0; i < mistPlanes.length; i++) {
          const m = mistPlanes[i];
          m.mesh.position.x = m.baseX + Math.sin(timeSec * m.speed + m.phase) * 2.1 + windGust * 0.65;
        }
      }

      if (distantVehicle) {
        distantVehicle.update(timeSec, reducedMotion);
      }

      // Rain update (moderated by era weather density & cohesive wind slant)
      const rainScale = temporalMorph
        ? THREE.MathUtils.lerp(1, ERA_VISUAL_CONDITIONS[targetEra].weatherRainMult, morphWeight)
        : 1;
      const rainTilt = -0.14 - windGust * 0.11;
      for (let i = 0; i < rainCount; i++) {
        const idx = i * 4;
        if (!reducedMotion) {
          rainSeeds[idx + 1] -= rainSeeds[idx + 3] * dt;
          if (rainSeeds[idx + 1] < 0) {
            rainSeeds[idx + 1] = 8.5;
          }
        }
        _dummy.position.set(rainSeeds[idx], rainSeeds[idx + 1], rainSeeds[idx + 2]);
        _dummy.rotation.set(0, 0, rainTilt);
        _dummy.scale.set(1, rainScale, 1);
        _dummy.updateMatrix();
        rainMesh.setMatrixAt(i, _dummy.matrix);
      }
      rainMesh.instanceMatrix.needsUpdate = true;

      // Ground rain ripple rings across wet asphalt / puddle surface
      for (let i = 0; i < rippleCount; i++) {
        const idx = i * 4;
        const phase = reducedMotion ? rippleSeeds[idx + 2] : (timeSec * rippleSeeds[idx + 3] + rippleSeeds[idx + 2]) % 1;
        const rs = (0.28 + phase * 1.45) * Math.max(0.5, Math.min(1.2, rainScale));
        _dummy.position.set(rippleSeeds[idx], isBend ? 0.056 : 0.038, rippleSeeds[idx + 1]);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(rs, 1, rs * 0.72);
        _dummy.updateMatrix();
        rippleMesh.setMatrixAt(i, _dummy.matrix);
      }
      rippleMesh.instanceMatrix.needsUpdate = true;

      // Physical interactive persistence & state transitions
      if (bikeGroup) {
        const bikeChecked = inspectedBike || inspectedIds.includes('hs_s1e1_bike');
        const targetRotZ = bikeChecked ? 0.03 : 0.12;
        bikeGroup.rotation.z = THREE.MathUtils.damp(bikeGroup.rotation.z, targetRotZ, 7, dt);
      }
      if (receiverWhip) {
        const targetWhipY = puzzleSolved || radioNear866 ? 1.32 : 1.05;
        receiverWhip.position.y = THREE.MathUtils.damp(receiverWhip.position.y, targetWhipY, 6, dt);
      }
      if (treelinePuzBox && !reducedMotion) {
        treelinePuzBox.rotation.y = THREE.MathUtils.damp(treelinePuzBox.rotation.y, puzzleSolved ? 0.14 : 0, 6, dt);
      }

      // Dynamic interactive world state visibility
      if (ditchRadioHandle) {
        ditchRadioHandle.group.visible = !hasRadio;
      }
      if (ditchRadioPool) {
        ditchRadioPool.visible = !hasRadio;
      }
      if (ditchRadioLight) {
        ditchRadioLight.intensity = hasRadio
          ? 0
          : reducedMotion || flashSensitivity
          ? 2.1
          : 1.9 + Math.sin(timeSec * 3.1) * 0.35;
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
        const idlePulse = reducedMotion || flashSensitivity ? 1 : 0.96 + Math.sin(timeSec * 3.2) * 0.04;
        cruiserHeadlightLight.intensity = cruiserVisible ? (vossShaken ? 2.5 : 10.5) * idlePulse : 0;
      }

      // Sodium lamp reacts subtly to 86.6 MHz carrier, lightning & target era hue
      if (sodiumLight) {
        const resonanceDip =
          radioNear866 || carrierResonanceActive
            ? flashSensitivity
              ? 0.72
              : 0.45 + Math.sin(timeSec * 9.5) * 0.35
            : 1.0;
        const solvedDim = puzzleSolved ? 0.68 : 1.0;
        const eraMult = temporalMorph
          ? THREE.MathUtils.lerp(1, ERA_VISUAL_CONDITIONS[targetEra].lampIntensityMult, morphWeight)
          : 1;
        sodiumLight.intensity = 14.5 * resonanceDip * solvedDim * eraMult + thunderPulse * 6;
        if (temporalMorph && morphWeight > 0.02) {
          _colorLerpA.setHex(0xffc97a);
          _colorLerpB.setHex(ERA_VISUAL_CONDITIONS[targetEra].lampHex);
          sodiumLight.color.copy(_colorLerpA).lerp(_colorLerpB, morphWeight);
        } else {
          sodiumLight.color.setHex(0xffc97a);
        }
      }
      if (sodiumCone) {
        const coneMat = sodiumCone.material as THREE.ShaderMaterial;
        if (coneMat.uniforms?.uOpacity) {
          coneMat.uniforms.uOpacity.value = radioNear866 ? 0.24 : puzzleSolved ? 0.11 : 0.18;
          if (temporalMorph && morphWeight > 0.02 && coneMat.uniforms.uColor) {
            _colorLerpA.setHex(0xffcb78);
            _colorLerpB.setHex(ERA_VISUAL_CONDITIONS[targetEra].lampHex);
            coneMat.uniforms.uColor.value.copy(_colorLerpA).lerp(_colorLerpB, morphWeight);
          }
        }
      }
      if (substationLight && !reducedMotion && !flashSensitivity) {
        substationLight.intensity = 8.2 + Math.sin(timeSec * 4.4) * 1.1;
      }

      // Phosphor chalk trace reacts directly when flashlight shines near guardrail stub
      if (chalkGlowLight && !isBend) {
        const dist = Math.hypot(aimWorldX - 78, aimWorldY - 44);
        chalkGlowLight.intensity = flashlightOn && dist <= 22 ? 4.4 : 0.62;
      }

      // 86.6 MHz Signature Geometric Anomaly & Carrier Wave Motif
      const motifStrength = Math.max(
        anomalyIntensity,
        radioNear866 ? 0.55 : 0,
        carrierResonanceActive ? 0.85 : 0,
        temporalMorph?.carrierWaveStrength ?? 0
      );
      const showAnomaly = motifStrength > 0.05;
      anomalyGroup.visible = showAnomaly;
      if (showAnomaly) {
        frequencyMotif.update({
          timeSec,
          dt,
          strength: motifStrength,
          displacementAmp: temporalMorph?.displacementAmplitude ?? (reducedMotion || flashSensitivity ? 0 : 0.07),
          echoVisibility: temporalMorph?.echoVisibility ?? motifStrength * 0.7,
          accentHex: temporalMorph ? ERA_VISUAL_CONDITIONS[targetEra].lampHex : pal.anomalyHex,
          reducedMotion,
          flashSensitivity,
          secondCycleActive: cycleCount > 1 || temporalMorph?.secondCycleActive,
        });
      }
    },
    dispose: () => {
      frequencyMotif.dispose();
      backdrops.dispose();
      livingTracker.dispose();
      disposableAssets.forEach((a) => a.dispose());
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
    },
  };
}
