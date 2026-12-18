import * as THREE from 'three';
import { createPainterlyBackdrops, createSeededRng, getEraAtmospherePalette } from '../../atmosphere/painterlyBackdrops';
import { buildAtmosphereSystem3D } from '../atmosphere/atmosphereSystem3D';
import { buildFacetedPineTree, type SwayingPineHandle } from '../vegetation/facetedForest';
import {
  buildAnimatedWireSpan3D,
  buildStorytellingDetail3D,
  updateAnimatedWireSpans3D,
  type AnimatedWireSpan,
} from './livingWorld3D';
import {
  buildArchiveShelving3D,
  buildCopperCoilBench3D,
  buildDeskGroup3D,
  buildInstrumentUnit3D,
  buildInteriorShell3D,
  buildOriginGyroscope3D,
  SceneBuilderTracker,
} from './roomProps3D';
import {
  registerPuzzleAnchor,
  registerSceneAnchor,
  type BuildEpisodeSceneOptions,
  type UnifiedScene3DHandle,
} from './episodeScenes3D';
import { groundHeightAt, worldPctTo3D } from './worldCoords3D';
import {
  applyMaterialMorphBlend,
  ERA_VISUAL_CONDITIONS,
  type TemporalMorphState,
} from './temporalMorph3D';
import type { NoirMaterialLibrary } from '../materials/noirMaterials';

const _waveCLampTmp = new THREE.Color();

function applyWaveCEraMorph(
  mats: NoirMaterialLibrary,
  morph: TemporalMorphState | undefined,
  lamp: THREE.PointLight | null,
  baseLampHex: number,
  dt: number
): void {
  if (!morph) return;
  if (morph.morphWeight > 0.01) {
    applyMaterialMorphBlend(mats, morph.sourceEra, morph.targetEra, morph.morphWeight);
    if (lamp) {
      _waveCLampTmp.setHex(baseLampHex).lerp(
        new THREE.Color(ERA_VISUAL_CONDITIONS[morph.targetEra].lampHex),
        morph.morphWeight * 0.68
      );
      lamp.color.lerp(_waveCLampTmp, Math.min(1, dt * 6));
    }
  } else if (lamp) {
    _waveCLampTmp.setHex(baseLampHex);
    lamp.color.lerp(_waveCLampTmp, Math.min(1, dt * 6));
  }
}

/**
 * Wave C: Season 3 Episodes (S3 E1, S3 E2, S3 E3, S3 E4, S3 E5 — 5 Rooms, 1920/1953/2019/Origin).
 */
export function buildWaveCScene3D(opts: BuildEpisodeSceneOptions): UnifiedScene3DHandle | null {
  const { episodeId, roomId, year, mats, maxAnisotropy, graphicsPreset, castShadows, puzzleAnchor, exits } = opts;
  if (!['s3e1', 's3e2', 's3e3', 's3e4', 's3e5'].includes(episodeId)) {
    return null;
  }

  const pal = getEraAtmospherePalette(year);
  const backdrops = createPainterlyBackdrops(year, maxAnisotropy);
  const tr = new SceneBuilderTracker();
  const root = new THREE.Group();
  const anchorNodes: Record<string, THREE.Object3D> = {};
  const exitLeft = exits.some((e) => e.side === 'left');
  const exitRight = exits.some((e) => e.side === 'right');

  let beamGlowLight: THREE.PointLight | null = null;
  let beamTargetWorld: { x: number; y: number } | null = null;
  let overheadLamp: THREE.PointLight | null = null;
  let arrestorSparkLight: THREE.PointLight | null = null;
  let coilBobbin: THREE.Mesh | null = null;
  let gyroscope: ReturnType<typeof buildOriginGyroscope3D> | null = null;
  let coreLight: THREE.PointLight | null = null;
  let onAirBulbMat: THREE.MeshBasicMaterial | null = null;
  const swayingPines: SwayingPineHandle[] = [];
  const wireSpans: AnimatedWireSpan[] = [];

  // Living Blackwood & Physical Interaction references
  let millWheel: THREE.Mesh | null = null;
  let millAxle: THREE.Mesh | null = null;
  let waxHornMesh: THREE.Mesh | null = null;
  let mastDecoderUnit: THREE.Group | null = null;
  let clinicalEnvelope: THREE.Mesh | null = null;
  let clinicalEnvelopeBaseZ = 0;
  let clinicalXrayUnit: THREE.Group | null = null;
  let clinicalScopeUnit: THREE.Group | null = null;
  let bunkerChairGroup: THREE.Group | null = null;
  let bunkerMeterRack: THREE.Group | null = null;
  let masterSwitchBlade: THREE.Mesh | null = null;
  let originFloorSeal: THREE.Mesh | null = null;

  // =========================================================================
  // S3 E1 — OLD MILL LABORATORY · 1920 ('bench')
  // =========================================================================
  if (episodeId === 's3e1') {
    const shell = buildInteriorShell3D(tr, mats, {
      floorMat: mats.oldTimber,
      wallMat: mats.oldTimber,
      ribMat: mats.warmTimber,
      castShadows,
      exitLeft,
      exitRight,
    });
    root.add(shell);

    // Mill waterwheel axle & spoked gear wheel against left wall
    const axle = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.18, 0.18, 3.2, 8)), mats.rustedMetal);
    axle.rotation.x = Math.PI / 2;
    axle.position.set(-10.2, 2.1, -1.6);
    root.add(axle);
    millAxle = axle;
    const wheel = new THREE.Mesh(tr.geo(new THREE.TorusGeometry(1.45, 0.12, 6, 12)), mats.warmTimber);
    wheel.position.set(-10.2, 2.1, -2.55);
    root.add(wheel);
    millWheel = wheel;

    // Central Copper Coil Workbench
    const benchPos = worldPctTo3D(45, 0.36, roomId);
    const coilBench = buildCopperCoilBench3D(tr, mats, castShadows);
    coilBench.position.set(benchPos.x, 0, -1.35);
    root.add(coilBench);

    // Glass Leyden jars flanking coil
    [-0.95, 0.95].forEach((ox) => {
      const jar = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.12, 0.12, 0.34, 7)), mats.glass);
      jar.position.set(benchPos.x + ox, 0.98, -1.35);
      root.add(jar);
      const cap = new THREE.Mesh(tr.geo(new THREE.SphereGeometry(0.05, 6, 5)), mats.brass);
      cap.position.set(benchPos.x + ox, 1.18, -1.35);
      root.add(cap);
    });

    // Emil's Rosin Ledger (34, 52)
    const ledPos = worldPctTo3D(34, 0.45, roomId);
    const ledger = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.46, 0.06, 0.34)), mats.paper);
    ledger.position.set(ledPos.x, 0.86, -1.15);
    ledger.rotation.y = 0.2;
    root.add(ledger);
    registerSceneAnchor(root, anchorNodes, 'hs_s3e1_ledger', 34, 52, roomId, 1.05);

    // Child's Silver Music Box (70, 44) + 1920 almanac/mug storytelling prop
    const boxPos = worldPctTo3D(70, 0.45, roomId);
    const smallSideTable = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.8, 0.72, 0.65)), mats.oldTimber);
    smallSideTable.position.set(boxPos.x, 0.36, -1.55);
    smallSideTable.castShadow = castShadows;
    root.add(smallSideTable);
    const musicCyl = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.09, 0.09, 0.18, 8)), mats.brass);
    musicCyl.rotation.z = Math.PI / 2;
    musicCyl.position.set(boxPos.x, 0.81, -1.52);
    root.add(musicCyl);
    const mugCal = buildStorytellingDetail3D(tr, mats, 'mug_and_calendar');
    mugCal.group.position.set(boxPos.x + 0.16, 0.72, -1.34);
    root.add(mugCal.group);
    registerSceneAnchor(root, anchorNodes, 'hs_s3e1_locket', 70, 44, roomId, 1.02);

    // Harmonic 3-dial calibration pedestal (puz_coil @ 82)
    const puzPos = worldPctTo3D(puzzleAnchor.x, puzzleAnchor.depth, roomId);
    const puzDesk = buildDeskGroup3D(tr, mats, castShadows, { woodMat: mats.oldTimber, hasLamp: false });
    puzDesk.scale.set(0.62, 0.92, 0.7);
    puzDesk.position.set(puzPos.x, 0, puzPos.z - 0.35);
    root.add(puzDesk);
    coilBobbin = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.18, 0.18, 0.44, 10)), mats.copperWire);
    coilBobbin.position.set(puzPos.x, 0.98, puzPos.z - 0.35);
    root.add(coilBobbin);
    registerPuzzleAnchor(root, anchorNodes, puzzleAnchor.x, puzzleAnchor.depth, roomId, 1.48);

    overheadLamp = new THREE.PointLight(0xe5a955, 14, 18, 1.5);
    overheadLamp.position.set(benchPos.x, 2.75, -0.4);
    root.add(overheadLamp);
  }

  // =========================================================================
  // S3 E2 — BROADCAST MAST PLATFORM · 1920 ('mast' EXTERIOR)
  // =========================================================================
  if (episodeId === 's3e2') {
    const rng = createSeededRng(192002);

    // Timber rooftop catwalk platform over the dark pine ridge
    const deck = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(30, 0.24, 5.2)), mats.oldTimber);
    deck.position.set(0, -0.08, -0.2);
    deck.receiveShadow = true;
    root.add(deck);

    // Timber plank ribs & rear safety railing
    for (let px = -13.5; px <= 13.5; px += 2.25) {
      const post = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.14, 1.08, 0.14)), mats.warmTimber);
      post.position.set(px, 0.56, -2.55);
      post.castShadow = castShadows;
      root.add(post);
    }
    const topRail = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(27.5, 0.1, 0.14)), mats.warmTimber);
    topRail.position.set(0, 1.08, -2.55);
    root.add(topRail);

    // Distant ridge conifers dropping below platform horizon
    [-11.5, -7.2, -3.4, 2.6, 6.8, 11.2].forEach((tx, idx) => {
      const tz = -5.4 - (idx % 2) * 2.2;
      const pine = buildFacetedPineTree(1920 + idx * 17, 1.15 + rng() * 0.35, mats, false);
      pine.group.position.set(tx, groundHeightAt(tx, tz, 'mast') - 1.2, tz);
      root.add(pine.group);
      swayingPines.push(pine);
    });

    // Towering Riveted Brass/Iron Mast + Animated Guy Wires
    const mastX = 1.6;
    const mastTower = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.08, 0.34, 8.8, 4)), mats.rustedMetal);
    mastTower.position.set(mastX, 4.4, -2.1);
    mastTower.castShadow = castShadows;
    root.add(mastTower);
    for (let h = 1.8; h <= 6.2; h += 1.6) {
      const crossArm = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.4 - h * 0.1, 0.08, 0.08)), mats.brass);
      crossArm.position.set(mastX, h, -2.1);
      root.add(crossArm);
    }

    // Wind-oscillated copper guy-wires down to turnbuckle posts
    const guyMat = tr.mat(new THREE.LineBasicMaterial({ color: 0xc47e4e, transparent: true, opacity: 0.9 }));
    [-7.3, 6.8].forEach((gx, idx) => {
      const gSpan = buildAnimatedWireSpan3D(
        new THREE.Vector3(mastX, 5.1, -2.1),
        new THREE.Vector3(gx, 0.3, -1.1),
        0.18,
        guyMat,
        idx * 1.4,
        0.045
      );
      tr.geo(gSpan.geo);
      root.add(gSpan.line);
      wireSpans.push(gSpan.span);
    });

    // Acoustic Wax-Cylinder Horn Recorder (46, 50)
    const waxPos = worldPctTo3D(46, 0.48, roomId);
    const tripod = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.08, 0.28, 0.96, 6)), mats.oldTimber);
    tripod.position.set(waxPos.x, 0.5, waxPos.z - 0.5);
    root.add(tripod);
    const horn = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.32, 0.62, 8, 1, true)), mats.brass);
    horn.rotation.z = -Math.PI / 2.2;
    horn.position.set(waxPos.x + 0.18, 1.08, waxPos.z - 0.5);
    root.add(horn);
    waxHornMesh = horn;
    registerSceneAnchor(root, anchorNodes, 'hs_s3e2_wax', 46, 50, roomId, 1.15);

    // Sparking Porcelain Lightning Arrestor (72, 34)
    const arrPos = worldPctTo3D(72, 0.34, roomId);
    const arrestorPost = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.32, 1.65, 0.32)), mats.paintedSteelDark);
    arrestorPost.position.set(arrPos.x, 0.85, -1.9);
    root.add(arrestorPost);
    const insulator = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.14, 0.18, 0.42, 7)), mats.glass);
    insulator.position.set(arrPos.x, 1.88, -1.9);
    root.add(insulator);
    arrestorSparkLight = new THREE.PointLight(0x9be7ff, 4, 8, 1.7);
    arrestorSparkLight.position.set(arrPos.x, 2.15, -1.75);
    root.add(arrestorSparkLight);
    registerSceneAnchor(root, anchorNodes, 'hs_s3e2_arrestor', 72, 34, roomId, 1.85);

    // Guy-Wire Brass Tag (24, 66 · Flashlight required)
    const tagPos = worldPctTo3D(24, 0.64, roomId);
    const turnbuckle = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.24, 0.45, 0.24)), mats.brass);
    turnbuckle.position.set(tagPos.x, 0.28, tagPos.z);
    root.add(turnbuckle);
    registerSceneAnchor(root, anchorNodes, 'hs_s3e2_tag', 24, 66, roomId, 0.48);
    beamTargetWorld = { x: 24, y: 66 };
    beamGlowLight = new THREE.PointLight(0xf6cf7c, 0, 5.5, 1.7);
    beamGlowLight.position.set(tagPos.x, 0.55, tagPos.z + 0.3);
    root.add(beamGlowLight);

    // First Voice Decoder Terminal (puz_voice @ 82)
    const puzPos = worldPctTo3D(puzzleAnchor.x, puzzleAnchor.depth, roomId);
    const decUnit = buildInstrumentUnit3D(tr, mats, 'tape_reel', year, castShadows);
    decUnit.position.set(puzPos.x, 0.65, puzPos.z - 0.35);
    root.add(decUnit);
    mastDecoderUnit = decUnit;
    const decStand = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.9, 0.65, 0.6)), mats.oldTimber);
    decStand.position.set(puzPos.x, 0.33, puzPos.z - 0.35);
    root.add(decStand);
    registerPuzzleAnchor(root, anchorNodes, puzzleAnchor.x, puzzleAnchor.depth, roomId, 1.45);

    overheadLamp = new THREE.PointLight(0xe5a955, 11, 16, 1.5);
    overheadLamp.position.set(waxPos.x, 2.25, -0.4);
    root.add(overheadLamp);
  }

  // =========================================================================
  // S3 E3 — CLINICAL VAULT · 1953 ('desk')
  // =========================================================================
  if (episodeId === 's3e3') {
    const shell = buildInteriorShell3D(tr, mats, {
      floorMat: mats.ceramicTile,
      wallMat: mats.weatheredConcrete,
      ribMat: mats.paintedSteelDark,
      castShadows,
      exitLeft,
      exitRight,
    });
    root.add(shell);

    // Archive file cabinets along rear walls
    [-8.5, 9.2].forEach((sx) => {
      const rack = buildArchiveShelving3D(tr, mats, castShadows);
      rack.position.set(sx, 0, -2.5);
      root.add(rack);
    });

    // Clinical Exam Desk + Dental X-Ray Lightbox (42, 44)
    const deskPos = worldPctTo3D(45, 0.36, roomId);
    const desk = buildDeskGroup3D(tr, mats, castShadows, {
      woodMat: mats.paintedSteelDark,
      hasLamp: true,
      lampColor: 0x9de4df,
    });
    desk.position.set(deskPos.x, 0, -1.3);
    root.add(desk);
    const mugCal = buildStorytellingDetail3D(tr, mats, 'mug_and_calendar');
    mugCal.group.position.set(deskPos.x + 0.78, 0.83, -1.05);
    root.add(mugCal.group);

    const xrayPos = worldPctTo3D(42, 0.44, roomId);
    const xray = buildInstrumentUnit3D(tr, mats, 'xray_box', year, castShadows);
    xray.position.set(xrayPos.x, 0.84, -1.55);
    root.add(xray);
    clinicalXrayUnit = xray;
    registerSceneAnchor(root, anchorNodes, 'hs_s3e3_xray', 42, 44, roomId, 1.38);

    // Property Envelope #33 (70, 58)
    const envPos = worldPctTo3D(70, 0.56, roomId);
    clinicalEnvelopeBaseZ = envPos.z - 0.5;
    const trayTable = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.92, 0.72, 0.68)), mats.paintedSteelDark);
    trayTable.position.set(envPos.x, 0.36, clinicalEnvelopeBaseZ);
    trayTable.castShadow = castShadows;
    root.add(trayTable);
    const envelope = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.36, 0.04, 0.28)), mats.paper);
    envelope.position.set(envPos.x, 0.74, clinicalEnvelopeBaseZ);
    envelope.rotation.y = -0.18;
    root.add(envelope);
    clinicalEnvelope = envelope;
    registerSceneAnchor(root, anchorNodes, 'hs_s3e3_envelope', 70, 58, roomId, 0.96);

    // Wax Ledger Margin (22, 68 · Flashlight required)
    const sealPos = worldPctTo3D(22, 0.68, roomId);
    const crate = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.75, 0.52, 0.58)), mats.paintedSteelDark);
    crate.position.set(sealPos.x, 0.26, sealPos.z);
    root.add(crate);
    const folderFlap = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.4, 0.04, 0.3)), mats.paper);
    folderFlap.position.set(sealPos.x, 0.54, sealPos.z);
    root.add(folderFlap);
    registerSceneAnchor(root, anchorNodes, 'hs_s3e3_seal', 22, 68, roomId, 0.72);
    beamTargetWorld = { x: 22, y: 68 };
    beamGlowLight = new THREE.PointLight(0x70c7c4, 0, 5.5, 1.7);
    beamGlowLight.position.set(sealPos.x, 0.9, sealPos.z + 0.3);
    root.add(beamGlowLight);

    // Subject 33 Record Comparator (puz_subject @ 82)
    const puzPos = worldPctTo3D(puzzleAnchor.x, puzzleAnchor.depth, roomId);
    const cmpStand = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.86, 0.85, 0.65)), mats.paintedSteelDark);
    cmpStand.position.set(puzPos.x, 0.425, puzPos.z - 0.35);
    root.add(cmpStand);
    const scope = buildInstrumentUnit3D(tr, mats, 'oscilloscope', year, castShadows);
    scope.position.set(puzPos.x, 0.85, puzPos.z - 0.35);
    root.add(scope);
    clinicalScopeUnit = scope;
    registerPuzzleAnchor(root, anchorNodes, puzzleAnchor.x, puzzleAnchor.depth, roomId, 1.38);

    overheadLamp = new THREE.PointLight(0x70c7c4, 14, 18, 1.5);
    overheadLamp.position.set(deskPos.x, 3.0, -0.3);
    root.add(overheadLamp);
  }

  // =========================================================================
  // S3 E4 — OPERATOR RELAY BUNKER · 2019 ('console')
  // =========================================================================
  if (episodeId === 's3e4') {
    const shell = buildInteriorShell3D(tr, mats, {
      floorMat: mats.weatheredConcrete,
      wallMat: mats.weatheredConcrete,
      ribMat: mats.paintedSteelDark,
      castShadows,
      archedRibs: true,
      exitLeft,
      exitRight,
    });
    root.add(shell);

    // Dual-CRT Broadcast Console (hs_s3e4_voice @ 52, 46)
    const conPos = worldPctTo3D(52, 0.34, roomId);
    const consoleUnit = buildInstrumentUnit3D(tr, mats, 'console', year, castShadows);
    consoleUnit.position.set(conPos.x, 0, -1.65);
    root.add(consoleUnit);

    // Broadcast Microphone + Steaming Mug + Spectrogram Sheet on console lip
    const micArm = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.015, 0.02, 0.45, 5)), mats.brass);
    micArm.position.set(conPos.x - 0.25, 1.12, -1.22);
    micArm.rotation.z = -0.35;
    root.add(micArm);
    const specSheet = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.45, 0.03, 0.32)), mats.paper);
    specSheet.position.set(conPos.x + 0.15, 0.94, -1.25);
    root.add(specSheet);
    const mugCal = buildStorytellingDetail3D(tr, mats, 'mug_and_calendar');
    mugCal.group.position.set(conPos.x + 0.72, 0.92, -1.25);
    root.add(mugCal.group);
    registerSceneAnchor(root, anchorNodes, 'hs_s3e4_voice', 52, 46, roomId, 1.38);

    // Red ON AIR warning lamp mounted above console
    onAirBulbMat = tr.mat(new THREE.MeshBasicMaterial({ color: 0xe25b5b }));
    const onAirLamp = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.55, 0.18, 0.14)), onAirBulbMat);
    onAirLamp.position.set(conPos.x, 2.38, -2.8);
    root.add(onAirLamp);

    // Worn Leather Armchair (26, 66) — pivots cleanly on pedestal
    const chairPos = worldPctTo3D(26, 0.66, roomId);
    const chairGroup = new THREE.Group();
    chairGroup.position.set(chairPos.x, 0, chairPos.z);
    const seat = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.74, 0.16, 0.68)), mats.leather);
    seat.position.set(0, 0.46, 0);
    seat.castShadow = castShadows;
    chairGroup.add(seat);
    const back = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.74, 0.68, 0.16)), mats.leather);
    back.position.set(0, 0.84, -0.26);
    back.rotation.x = -0.14;
    chairGroup.add(back);
    const ped = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.06, 0.26, 0.42, 6)), mats.paintedSteelDark);
    ped.position.set(0, 0.21, 0);
    chairGroup.add(ped);
    root.add(chairGroup);
    bunkerChairGroup = chairGroup;
    registerSceneAnchor(root, anchorNodes, 'hs_s3e4_chair', 26, 66, roomId, 0.88);

    // Hidden Mechanical Cycle Odometer under upper-right console lip (76, 34 · Flashlight)
    const cntPos = worldPctTo3D(76, 0.34, roomId);
    const meterRack = buildInstrumentUnit3D(tr, mats, 'tape_reel', year, castShadows);
    meterRack.position.set(cntPos.x, 0.9, -1.9);
    root.add(meterRack);
    bunkerMeterRack = meterRack;
    const rackBase = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.15, 0.9, 0.62)), mats.paintedSteelDark);
    rackBase.position.set(cntPos.x, 0.45, -1.9);
    root.add(rackBase);
    registerSceneAnchor(root, anchorNodes, 'hs_s3e4_counter', 76, 34, roomId, 1.48);
    beamTargetWorld = { x: 76, y: 34 };
    beamGlowLight = new THREE.PointLight(0x7cb5d9, 0, 5.5, 1.7);
    beamGlowLight.position.set(cntPos.x, 1.4, -1.45);
    root.add(beamGlowLight);

    // Operator Handshake Terminal (puz_operator @ 82)
    const puzPos = worldPctTo3D(puzzleAnchor.x, puzzleAnchor.depth, roomId);
    const hsStand = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.85, 0.88, 0.6)), mats.paintedSteelDark);
    hsStand.position.set(puzPos.x, 0.44, puzPos.z - 0.35);
    root.add(hsStand);
    const hsScope = buildInstrumentUnit3D(tr, mats, 'oscilloscope', year, castShadows);
    hsScope.position.set(puzPos.x, 0.88, puzPos.z - 0.35);
    root.add(hsScope);
    registerPuzzleAnchor(root, anchorNodes, puzzleAnchor.x, puzzleAnchor.depth, roomId, 1.38);

    overheadLamp = new THREE.PointLight(0x7cb5d9, 13, 18, 1.5);
    overheadLamp.position.set(conPos.x, 3.1, -0.4);
    root.add(overheadLamp);
  }

  // =========================================================================
  // S3 E5 — THE ORIGIN CHAMBER · 02:12 · ALL YEARS ('axis' FINALE)
  // =========================================================================
  if (episodeId === 's3e5') {
    // Interleaved 1920 timber rafters + 1953/2019 concrete ribs
    const shell = buildInteriorShell3D(tr, mats, {
      floorMat: mats.weatheredConcrete,
      wallMat: mats.weatheredConcrete,
      ribMat: mats.oldTimber,
      castShadows,
      archedRibs: true,
      exitLeft,
      exitRight,
    });
    root.add(shell);

    // Floor temporal seal ring beneath center plinth
    const floorSeal = new THREE.Mesh(tr.geo(new THREE.TorusGeometry(2.65, 0.04, 5, 24)), mats.temporalCorruption);
    floorSeal.rotation.x = Math.PI / 2;
    floorSeal.position.set(0, 0.025, -0.35);
    root.add(floorSeal);
    originFloorSeal = floorSeal;

    // Flagship Centerpiece: 3-Ring Counter-Rotating Origin Brass Gyroscope
    gyroscope = buildOriginGyroscope3D(tr, mats, castShadows);
    gyroscope.group.position.set(0, 0, -0.45);
    root.add(gyroscope.group);
    registerSceneAnchor(root, anchorNodes, 'hs_s3e5_coil', 50, 48, roomId, 2.05);

    coreLight = new THREE.PointLight(0x9b6dff, 14, 18, 1.4);
    coreLight.position.set(0, 2.05, -0.3);
    root.add(coreLight);

    // Brass Master Knife-Switch Pedestal (75, 62)
    const swPos = worldPctTo3D(75, 0.6, roomId);
    const swPed = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.56, 0.88, 0.52)), mats.oldTimber);
    swPed.position.set(swPos.x, 0.44, swPos.z);
    swPed.castShadow = castShadows;
    root.add(swPed);
    const bladeGeo = tr.geo(new THREE.BoxGeometry(0.08, 0.44, 0.08));
    bladeGeo.translate(0, 0.22, 0);
    const blade = new THREE.Mesh(bladeGeo, mats.brass);
    blade.position.set(swPos.x, 0.88, swPos.z);
    blade.rotation.z = 0.42;
    root.add(blade);
    masterSwitchBlade = blade;
    registerSceneAnchor(root, anchorNodes, 'hs_s3e5_switch', 75, 62, roomId, 1.25);

    // Carved Oak Witness Bench (24, 58 · Flashlight required)
    const initPos = worldPctTo3D(24, 0.58, roomId);
    const oakBench = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.75, 0.48, 0.58)), mats.warmTimber);
    oakBench.position.set(initPos.x, 0.24, initPos.z);
    oakBench.castShadow = castShadows;
    root.add(oakBench);
    registerSceneAnchor(root, anchorNodes, 'hs_s3e5_initials', 24, 58, roomId, 0.68);
    beamTargetWorld = { x: 24, y: 58 };
    beamGlowLight = new THREE.PointLight(0xe5a955, 0, 5.5, 1.7);
    beamGlowLight.position.set(initPos.x, 0.72, initPos.z + 0.35);
    root.add(beamGlowLight);

    // 4-Year Origin Synchronization Pedestal (puz_origin @ 82)
    const puzPos = worldPctTo3D(puzzleAnchor.x, puzzleAnchor.depth, roomId);
    const syncConsole = buildInstrumentUnit3D(tr, mats, 'console', year, castShadows);
    syncConsole.scale.set(0.68, 0.95, 0.78);
    syncConsole.position.set(puzPos.x, 0, puzPos.z - 0.35);
    root.add(syncConsole);
    registerPuzzleAnchor(root, anchorNodes, puzzleAnchor.x, puzzleAnchor.depth, roomId, 1.48);

    overheadLamp = new THREE.PointLight(pal.sodiumHex, 10, 18, 1.5);
    overheadLamp.position.set(-2.5, 3.6, 0.6);
    root.add(overheadLamp);
  }

  // Atmosphere System
  const isExterior = episodeId === 's3e2';
  const atmo = buildAtmosphereSystem3D(
    {
      seed: episodeId.charCodeAt(3) * 192 + roomId.length * 17,
      year,
      graphicsPreset,
      isExterior,
      hasRain: isExterior,
      hasDust: !isExterior,
      hasDrips: episodeId === 's3e5',
      hasSparks: episodeId === 's3e1' || episodeId === 's3e2' || episodeId === 's3e4',
      hasMist: true,
      baseAnomalyLevel: episodeId === 's3e5' ? 0.55 : episodeId === 's3e4' ? 0.25 : 0.08,
      anomalyCenter: new THREE.Vector3(0, 1.95, -0.45),
    },
    mats,
    backdrops
  );
  root.add(atmo.group);

  return {
    root,
    backdrops,
    anchorNodes,
    // Dual NPC presence for Series Finale 2-beat dialogue (Emil left-center + Operator across gyroscope)
    secondaryNpcAnchor: episodeId === 's3e5' ? { x: 70, depth: 0.42, speakerId: 'operator' } : null,
    cameraHint: episodeId === 's3e5' ? { fov: 42, camY: 2.25, zDist: 10.6, lookY: 1.55 } : undefined,
    updateEnvironment: (u) => {
      atmo.update(u);
      const baseLampHex =
        episodeId === 's3e1' || episodeId === 's3e2'
          ? 0xe5a955
          : episodeId === 's3e3'
          ? 0x70c7c4
          : episodeId === 's3e4'
          ? 0x7cb5d9
          : pal.sodiumHex;
      applyWaveCEraMorph(mats, u.temporalMorph, overheadLamp, baseLampHex, u.dt);
      updateAnimatedWireSpans3D(wireSpans, u.timeSec, 1.15 + u.anomalyIntensity * 0.7, u.reducedMotion);

      const foliageScale = u.temporalMorph
        ? THREE.MathUtils.lerp(1, ERA_VISUAL_CONDITIONS[u.temporalMorph.targetEra].foliageScale, u.temporalMorph.morphWeight)
        : 1;
      for (let i = 0; i < swayingPines.length; i++) {
        const p = swayingPines[i];
        p.canopyGroup.scale.setScalar(THREE.MathUtils.damp(p.canopyGroup.scale.x, foliageScale, 4.5, u.dt));
        if (!u.reducedMotion) {
          p.canopyGroup.rotation.z = Math.sin(u.timeSec * 0.95 + p.phase) * p.amplitude * 1.4;
        }
      }

      if (!u.reducedMotion) {
        if (millWheel && millAxle) {
          const morphMult = 1 + (u.temporalMorph?.morphWeight ?? 0) * 0.55;
          millWheel.rotation.z -= u.dt * 0.42 * morphMult;
          millAxle.rotation.y -= u.dt * 0.42 * morphMult;
        }

        if (coilBobbin && (u.radioNear866 || u.carrierResonanceActive || u.inspectedIds.includes('hs_s3e1_ledger'))) {
          coilBobbin.rotation.y += u.dt * 1.8;
        }

        if (waxHornMesh && (u.inspectedIds.includes('hs_s3e2_wax') || u.radioNear866)) {
          waxHornMesh.rotation.x = Math.sin(u.timeSec * 12) * 0.025;
        }

        if (mastDecoderUnit && (u.puzzleSolved || u.radioNear866)) {
          const lReel = mastDecoderUnit.getObjectByName('reel_l');
          const rReel = mastDecoderUnit.getObjectByName('reel_r');
          if (lReel) lReel.rotation.y += u.dt * 1.9;
          if (rReel) rReel.rotation.y += u.dt * 1.9;
        }

        if (bunkerMeterRack) {
          const speed = u.inspectedIds.includes('hs_s3e4_counter') || u.radioNear866 ? 2.2 : 0.65;
          const lReel = bunkerMeterRack.getObjectByName('reel_l');
          const rReel = bunkerMeterRack.getObjectByName('reel_r');
          if (lReel) lReel.rotation.y += u.dt * speed;
          if (rReel) rReel.rotation.y += u.dt * speed;
        }

        if (gyroscope) {
          const cycleBoost = (u.cycleCount ?? 1) > 1 ? 0.25 : 0;
          const speed = (u.puzzleSolved ? 0.55 : 1.0 + u.anomalyIntensity * 1.1) + cycleBoost;
          gyroscope.ringA.rotation.y += u.dt * 0.48 * speed;
          gyroscope.ringB.rotation.x += u.dt * 0.72 * speed;
          gyroscope.ringB.rotation.z += u.dt * 0.34 * speed;
          gyroscope.ringC.rotation.y -= u.dt * 0.95 * speed;
          gyroscope.core.rotation.y += u.dt * 1.4;
          gyroscope.core.rotation.x = Math.sin(u.timeSec * 1.5) * 0.35;
        }

        if (originFloorSeal && (u.puzzleSolved || u.carrierResonanceActive || (u.cycleCount ?? 1) > 1)) {
          originFloorSeal.rotation.z += u.dt * 0.35;
        }
      }

      if (clinicalEnvelope) {
        const pulled = u.inspectedIds.includes('hs_s3e3_envelope');
        clinicalEnvelope.position.z = THREE.MathUtils.damp(
          clinicalEnvelope.position.z,
          clinicalEnvelopeBaseZ + (pulled ? 0.16 : 0),
          6,
          u.dt
        );
      }

      if (clinicalXrayUnit) {
        const scr = clinicalXrayUnit.getObjectByName('xray_screen') as THREE.Mesh | undefined;
        if (scr && scr.material instanceof THREE.MeshBasicMaterial && !u.flashSensitivity && !u.reducedMotion) {
          const pulse = Math.sin(u.timeSec * 7.2) > 0.92 ? 0xa3d8d6 : 0xc2e6e4;
          scr.material.color.setHex(pulse);
        }
      }

      if (clinicalScopeUnit) {
        clinicalScopeUnit.visible = true;
        clinicalScopeUnit.rotation.y = THREE.MathUtils.damp(
          clinicalScopeUnit.rotation.y,
          u.propStates?.tvActive === false ? -0.06 : 0,
          5,
          u.dt
        );
      }

      if (bunkerChairGroup) {
        const turned = u.inspectedIds.includes('hs_s3e4_chair');
        bunkerChairGroup.rotation.y = THREE.MathUtils.damp(bunkerChairGroup.rotation.y, turned ? 0.36 : 0, 5, u.dt);
      }

      if (masterSwitchBlade) {
        const thrown = u.inspectedIds.includes('hs_s3e5_switch') || u.puzzleSolved;
        masterSwitchBlade.rotation.z = THREE.MathUtils.damp(masterSwitchBlade.rotation.z, thrown ? -0.58 : 0.42, 6, u.dt);
      }

      if (coreLight) {
        const targetColor = u.puzzleSolved || u.carrierResonanceActive ? 0xf6c57a : 0x9b6dff;
        coreLight.color.setHex(targetColor);
        const pulse = u.reducedMotion ? 1 : 0.88 + Math.sin(u.timeSec * 3.1) * 0.16;
        coreLight.intensity = (11 + u.anomalyIntensity * 6) * pulse;
      }

      if (arrestorSparkLight && !u.flashSensitivity) {
        const arc = Math.sin(u.timeSec * 2.1);
        arrestorSparkLight.intensity = arc > 0.88 ? 16 : 2.2;
      }

      if (onAirBulbMat) {
        const glow = u.reducedMotion ? 0xe25b5b : Math.sin(u.timeSec * 2.2) > 0 ? 0xff6b6b : 0xb03a3a;
        onAirBulbMat.color.setHex(glow);
      }

      if (overheadLamp) {
        const defaultBase = episodeId === 's3e2' ? 11 : episodeId === 's3e5' ? 10 : 14;
        const base = u.propStates?.lampDimmed ? defaultBase * 0.42 : defaultBase;
        const flicker = !u.reducedMotion && !u.flashSensitivity ? Math.sin(u.timeSec * 6.4) * 0.45 : 0;
        overheadLamp.intensity = base + flicker;
      }

      if (beamGlowLight && beamTargetWorld) {
        const dist = Math.hypot(u.aimWorldX - beamTargetWorld.x, u.aimWorldY - beamTargetWorld.y);
        const lit = u.flashlightOn && dist < 24;
        beamGlowLight.intensity = THREE.MathUtils.damp(beamGlowLight.intensity, lit ? 9.5 : 0, 8, u.dt);
      }
    },
    dispose: () => {
      swayingPines.forEach((p) =>
        p.group.traverse((obj) => {
          if (obj instanceof THREE.Mesh) obj.geometry.dispose();
        })
      );
      atmo.dispose();
      backdrops.dispose();
      tr.dispose();
    },
  };
}
