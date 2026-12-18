import * as THREE from 'three';
import { createPainterlyBackdrops, createSeededRng, getEraAtmospherePalette } from '../../atmosphere/painterlyBackdrops';
import { buildAtmosphereSystem3D } from '../atmosphere/atmosphereSystem3D';
import { buildFacetedPineTree, buildGrassTuft, buildRoadsideRock, type SwayingPineHandle } from '../vegetation/facetedForest';
import {
  buildAnimatedCurtainPair3D,
  buildAnimatedWireSpan3D,
  buildStorytellingDetail3D,
  updateAnimatedWireSpans3D,
  type AnimatedCurtainHandle,
  type AnimatedWireSpan,
} from './livingWorld3D';
import {
  buildBreakerRack3D,
  buildBulkheadDoor3D,
  buildDeskGroup3D,
  buildInstrumentUnit3D,
  buildInteriorShell3D,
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

const _eraLampTmp = new THREE.Color();

function applyWaveAEraMorph(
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
      _eraLampTmp.setHex(baseLampHex).lerp(
        new THREE.Color(ERA_VISUAL_CONDITIONS[morph.targetEra].lampHex),
        morph.morphWeight * 0.68
      );
      lamp.color.lerp(_eraLampTmp, Math.min(1, dt * 6));
    }
  } else if (lamp) {
    _eraLampTmp.setHex(baseLampHex);
    lamp.color.lerp(_eraLampTmp, Math.min(1, dt * 6));
  }
}

/**
 * Wave A: Season 1 Remaining Episodes (S1 E2, S1 E3, S1 E4, S1 E5 — 8 Rooms, 1986 Analog Temporal Noir).
 */
export function buildWaveAScene3D(opts: BuildEpisodeSceneOptions): UnifiedScene3DHandle | null {
  const { episodeId, roomId, year, mats, maxAnisotropy, graphicsPreset, castShadows, puzzleAnchor, exits } = opts;
  if (!['s1e2', 's1e3', 's1e4', 's1e5'].includes(episodeId)) {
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
  let crtMesh: THREE.Mesh | null = null;
  const swayingPines: SwayingPineHandle[] = [];
  const swayingTufts: { group: THREE.Group; phase: number }[] = [];
  const wireSpans: AnimatedWireSpan[] = [];
  let curtains: AnimatedCurtainHandle | null = null;

  // Articulated scene props for S1 E2..E5
  let notebookMesh: THREE.Mesh | null = null;
  let notebookBaseZ = 0;
  let cassetteMesh: THREE.Mesh | null = null;
  let steelBoxMesh: THREE.Mesh | null = null;
  let shedIronDoor: THREE.Mesh | null = null;
  let shedLanternGroup: THREE.Group | null = null;
  let copperSpoolMesh: THREE.Mesh | null = null;
  let breakerRackGroup: THREE.Group | null = null;
  let puzzleRackGroup: THREE.Group | null = null;
  let chartRollMesh: THREE.Mesh | null = null;
  let tunnelPuddle: THREE.Mesh | null = null;
  let bulkheadGroup: THREE.Group | null = null;
  let bulkheadBaseZ = -2.55;

  // =========================================================================
  // S1 E2 — LIND HOUSE · DANIEL'S ROOM ('desk' | 'window')
  // =========================================================================
  if (episodeId === 's1e2') {
    const isDesk = roomId === 'desk';
    const shell = buildInteriorShell3D(tr, mats, {
      floorMat: mats.warmTimber,
      wallMat: mats.oldTimber,
      ribMat: mats.oldTimber,
      castShadows,
      hasWindowOpening: isDesk ? undefined : { x: 2.2, w: 4.2, h: 2.25 },
      exitLeft,
      exitRight,
    });
    root.add(shell);

    if (isDesk) {
      const desk = buildDeskGroup3D(tr, mats, castShadows, { hasLamp: true, lampColor: 0xffe4a3 });
      const deskPos = worldPctTo3D(44, 0.34, roomId);
      desk.position.set(deskPos.x, 0, deskPos.z);
      root.add(desk);

      const scope = buildInstrumentUnit3D(tr, mats, 'oscilloscope', year, castShadows);
      scope.position.set(deskPos.x + 0.25, 0.83, deskPos.z - 0.12);
      root.add(scope);

      // Storytelling detail: mug & calendar on corner of desk
      const mugCal = buildStorytellingDetail3D(tr, mats, 'mug_and_calendar');
      mugCal.group.position.set(deskPos.x + 0.82, 0.83, deskPos.z + 0.18);
      root.add(mugCal.group);

      // Graph notebook (hs_s1e2_math at 28, 44)
      const notePos = worldPctTo3D(28, 0.45, roomId);
      notebookBaseZ = deskPos.z + 0.12;
      const notebook = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.42, 0.04, 0.32)), mats.paper);
      notebook.position.set(notePos.x, 0.85, notebookBaseZ);
      notebook.rotation.y = 0.24;
      root.add(notebook);
      notebookMesh = notebook;
      registerSceneAnchor(root, anchorNodes, 'hs_s1e2_math', 28, 44, roomId, 0.95);

      // Ferric Cassette (hs_s1e2_cassette at 62, 62)
      const casPos = worldPctTo3D(62, 0.62, roomId);
      const cassette = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.28, 0.06, 0.18)), mats.analogueElectronics);
      cassette.position.set(casPos.x, 0.03, casPos.z);
      cassette.rotation.y = -0.35;
      root.add(cassette);
      cassetteMesh = cassette;
      registerSceneAnchor(root, anchorNodes, 'hs_s1e2_cassette', 62, 62, roomId, 0.32);

      // Latch box puzzle (puz_code at 78)
      const puzPos = worldPctTo3D(puzzleAnchor.x, puzzleAnchor.depth, roomId);
      const puzStand = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.65, 0.72, 0.5)), mats.oldTimber);
      puzStand.position.set(puzPos.x, 0.36, puzPos.z - 0.3);
      puzStand.castShadow = castShadows;
      root.add(puzStand);
      const steelBox = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.42, 0.22, 0.3)), mats.paintedSteelDark);
      steelBox.position.set(puzPos.x, 0.83, puzPos.z - 0.3);
      root.add(steelBox);
      steelBoxMesh = steelBox;
      registerPuzzleAnchor(root, anchorNodes, puzzleAnchor.x, puzzleAnchor.depth, roomId, 1.18);

      // Portable CRT corner prop
      const tvPos = worldPctTo3D(79, 0.66, roomId);
      const tvBox = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.55, 0.45, 0.45)), mats.analogueElectronics);
      tvBox.position.set(tvPos.x, 0.225, tvPos.z);
      root.add(tvBox);
      crtMesh = new THREE.Mesh(tr.geo(new THREE.PlaneGeometry(0.42, 0.32)), mats.crtGlow);
      crtMesh.position.set(tvPos.x, 0.24, tvPos.z + 0.23);
      root.add(crtMesh);

      overheadLamp = new THREE.PointLight(0xf6c57a, 15, 16, 1.5);
      overheadLamp.position.set(deskPos.x - 0.8, 2.75, 0.6);
      root.add(overheadLamp);
    } else {
      // 'window': Corkboard Town Map + Condensation Pane + Billowing Curtains
      curtains = buildAnimatedCurtainPair3D(tr, mats, 4.2, 2.25);
      curtains.group.position.set(2.2, 2.38, -3.02);
      root.add(curtains.group);

      const boardPos = worldPctTo3D(48, 0.18, roomId);
      const corkFrame = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(2.6, 1.65, 0.08)), mats.oldTimber);
      corkFrame.position.set(boardPos.x, 1.95, -2.96);
      root.add(corkFrame);
      const mapSheet = new THREE.Mesh(tr.geo(new THREE.PlaneGeometry(2.35, 1.4)), mats.paper);
      mapSheet.position.set(boardPos.x, 1.95, -2.9);
      root.add(mapSheet);
      registerSceneAnchor(root, anchorNodes, 'hs_s1e2_map', 48, 36, roomId, 1.75);

      // Condensation glass hotspot (requires flashlight)
      registerSceneAnchor(root, anchorNodes, 'hs_s1e2_glass', 75, 52, roomId, 1.65);
      beamTargetWorld = { x: 75, y: 52 };
      const glassPos = worldPctTo3D(75, 0.18, roomId);
      beamGlowLight = new THREE.PointLight(0x70d6d1, 0.35, 4.5, 2);
      beamGlowLight.position.set(glassPos.x, 1.85, -2.4);
      root.add(beamGlowLight);

      // Window puzzle relay
      const puzPos = worldPctTo3D(puzzleAnchor.x, puzzleAnchor.depth, roomId);
      const relayBox = buildInstrumentUnit3D(tr, mats, 'oscilloscope', year, castShadows);
      relayBox.position.set(puzPos.x, 0.0, puzPos.z - 0.2);
      root.add(relayBox);
      registerPuzzleAnchor(root, anchorNodes, puzzleAnchor.x, puzzleAnchor.depth, roomId, 0.85);

      overheadLamp = new THREE.PointLight(0x88b4cc, 11, 16, 1.6);
      overheadLamp.position.set(2.2, 2.5, -1.8);
      root.add(overheadLamp);
    }

    const atmo = buildAtmosphereSystem3D(
      {
        seed: 1200 + (isDesk ? 1 : 2),
        year,
        graphicsPreset,
        isExterior: false,
        hasRain: !isDesk,
        hasDust: true,
        hasDrips: false,
        hasSparks: false,
        hasMist: true,
        baseAnomalyLevel: 0,
        anomalyCenter: new THREE.Vector3(0, 2.0, -1.4),
      },
      mats,
      backdrops
    );
    root.add(atmo.group);

    return {
      root,
      backdrops,
      anchorNodes,
      updateEnvironment: (u) => {
        atmo.update(u);
        applyWaveAEraMorph(mats, u.temporalMorph, overheadLamp, isDesk ? 0xffe4a3 : 0x88b4cc, u.dt);
        if (curtains) {
          curtains.update(u.timeSec, u.reducedMotion, 1 + u.anomalyIntensity * 0.65);
        }
        if (notebookMesh) {
          const inspectedNote = u.inspectedIds.includes('hs_s1e2_math');
          notebookMesh.position.z = THREE.MathUtils.damp(
            notebookMesh.position.z,
            notebookBaseZ + (inspectedNote ? 0.14 : 0),
            6,
            u.dt
          );
          notebookMesh.rotation.y = THREE.MathUtils.damp(
            notebookMesh.rotation.y,
            inspectedNote ? 0.04 : 0.24,
            6,
            u.dt
          );
        }
        if (cassetteMesh) {
          const inspectedCass = u.inspectedIds.includes('hs_s1e2_cassette');
          cassetteMesh.position.y = THREE.MathUtils.damp(cassetteMesh.position.y, inspectedCass ? 0.09 : 0.03, 7, u.dt);
          cassetteMesh.rotation.y = THREE.MathUtils.damp(cassetteMesh.rotation.y, inspectedCass ? 0.12 : -0.35, 7, u.dt);
        }
        if (steelBoxMesh) {
          steelBoxMesh.rotation.x = THREE.MathUtils.damp(steelBoxMesh.rotation.x, u.puzzleSolved ? -0.32 : 0, 5, u.dt);
        }
        if (overheadLamp) {
          const targetLamp = u.propStates?.lampDimmed
            ? 5.5
            : !isDesk && u.propStates?.windowWiped
            ? 14.5
            : isDesk
            ? 14.5
            : 11;
          overheadLamp.intensity = THREE.MathUtils.damp(overheadLamp.intensity, targetLamp, 6, u.dt);
        }
        if (crtMesh) {
          crtMesh.visible = Boolean(u.propStates?.tvActive ?? true);
        }
        if (beamGlowLight && beamTargetWorld) {
          const dist = Math.hypot(u.aimWorldX - beamTargetWorld.x, u.aimWorldY - beamTargetWorld.y);
          const baseWiped = u.propStates?.windowWiped ? 0.9 : 0.35;
          beamGlowLight.intensity = u.flashlightOn && dist <= 22 ? 4.2 : baseWiped;
        }
      },
      dispose: () => {
        atmo.dispose();
        backdrops.dispose();
        tr.dispose();
      },
    };
  }

  // =========================================================================
  // S1 E3 — BLACKWOOD FOREST SHED ('door' | 'rafters')
  // =========================================================================
  if (episodeId === 's1e3') {
    const isDoor = roomId === 'door';
    const rand = createSeededRng(isDoor ? 1986031 : 1986032);

    const terrainGeo = tr.geo(new THREE.PlaneGeometry(52, 22, 48, 20));
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, groundHeightAt(pos.getX(i), pos.getZ(i), roomId));
    }
    terrainGeo.computeVertexNormals();
    const terrain = new THREE.Mesh(terrainGeo, mats.mud);
    terrain.position.z = -3.0;
    terrain.receiveShadow = true;
    root.add(terrain);

    // Conifer forest perimeter
    const treeCoords: [number, number, number][] = [
      [-12.5, -4.4, 1.18],
      [-9.2, -3.9, 1.1],
      [-5.5, -4.8, 1.24],
      [6.2, -4.5, 1.22],
      [10.2, -3.8, 1.14],
      [13.0, -4.9, 1.25],
      [-11.2, 2.8, 1.15],
      [11.8, 2.9, 1.18],
    ];
    treeCoords.forEach(([tx, tz, sc], idx) => {
      const tree = buildFacetedPineTree(3100 + idx * 17, sc, mats, castShadows);
      tree.group.position.set(tx, groundHeightAt(tx, tz, roomId) - 0.08, tz);
      root.add(tree.group);
      swayingPines.push(tree);
    });

    for (let i = 0; i < 12; i++) {
      const rx = -11 + rand() * 22;
      const rz = -2.2 + rand() * 4.2;
      if (Math.abs(rx) < 4) continue;
      const tuft = buildGrassTuft(810 + i, 0.9, mats);
      tuft.position.set(rx, groundHeightAt(rx, rz, roomId), rz);
      root.add(tuft);
      swayingTufts.push({ group: tuft, phase: i * 0.7 });
    }

    // Storytelling prop: weathered 1953 survey stake near clearing border
    const stake = buildStorytellingDetail3D(tr, mats, 'survey_stake');
    const stPos = worldPctTo3D(isDoor ? 18 : 22, 0.24, roomId);
    stake.group.position.set(stPos.x, groundHeightAt(stPos.x, stPos.z, roomId), stPos.z);
    root.add(stake.group);

    if (isDoor) {
      // Heavy Timber Shed Facade & Hinged Iron Padlocked Door
      const shed = new THREE.Group();
      shed.position.set(-1.5, 0, -2.1);
      const shedWall = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(6.8, 3.3, 2.8)), mats.oldTimber);
      shedWall.position.y = 1.65;
      shedWall.castShadow = castShadows;
      shedWall.receiveShadow = true;
      shed.add(shedWall);

      const roof = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(4.9, 1.45, 4)), mats.rustedMetal);
      roof.position.y = 3.95;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = castShadows;
      shed.add(roof);

      const doorGeo = tr.geo(new THREE.BoxGeometry(1.35, 2.35, 0.14));
      doorGeo.translate(0.675, 0, 0);
      const ironDoor = new THREE.Mesh(doorGeo, mats.paintedSteelDark);
      ironDoor.position.set(-0.275, 1.18, 1.42);
      shed.add(ironDoor);
      shedIronDoor = ironDoor;

      const brassLock = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.24, 0.3, 0.12)), mats.brass);
      brassLock.position.set(1.195, -0.03, 0.1);
      ironDoor.add(brassLock);

      // Hanging brass storm lantern under eave
      const lanternPivot = new THREE.Group();
      lanternPivot.position.set(-1.1, 2.85, 1.55);
      const chain = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.014, 0.014, 0.38, 4)), mats.brass);
      chain.position.y = -0.19;
      lanternPivot.add(chain);
      const lanBody = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.11, 0.13, 0.28, 6)), mats.brass);
      lanBody.position.y = -0.46;
      lanternPivot.add(lanBody);
      shed.add(lanternPivot);
      shedLanternGroup = lanternPivot;

      root.add(shed);

      // Carved doorframe beam hotspot (32, 38)
      registerSceneAnchor(root, anchorNodes, 'hs_s1e3_carving', 32, 38, roomId, 1.45);

      // 3-wheel symbol lock puzzle box (puz_lock at 78)
      const puzPos = worldPctTo3D(puzzleAnchor.x, puzzleAnchor.depth, roomId);
      const lockPedestal = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.54, 0.95, 0.45)), mats.oldTimber);
      lockPedestal.position.set(puzPos.x, 0.475, puzPos.z);
      lockPedestal.castShadow = castShadows;
      root.add(lockPedestal);
      const brassDrums = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.14, 0.14, 0.28, 8)), mats.brass);
      brassDrums.rotation.z = Math.PI / 2;
      brassDrums.position.set(puzPos.x, 1.06, puzPos.z);
      root.add(brassDrums);
      registerPuzzleAnchor(root, anchorNodes, puzzleAnchor.x, puzzleAnchor.depth, roomId, 1.42);

      overheadLamp = new THREE.PointLight(0xeab867, 13, 15, 1.5);
      overheadLamp.position.set(-1.1, 2.6, -0.3);
      root.add(overheadLamp);
    } else {
      // 'rafters': Shed Eaves, Steel Mast Base, Copper Wire Spool & Rafter Chalk
      const mastPos = worldPctTo3D(50, 0.24, roomId);
      const baseFoot = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.8, 0.32, 1.8)), mats.weatheredConcrete);
      baseFoot.position.set(mastPos.x, 0.16, mastPos.z);
      root.add(baseFoot);
      const mastTower = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.14, 0.42, 5.2, 4)), mats.rustedMetal);
      mastTower.position.set(mastPos.x, 2.75, mastPos.z);
      mastTower.castShadow = castShadows;
      root.add(mastTower);

      // Animated wind-swayed guy wire overhead
      const wireMat = tr.mat(new THREE.LineBasicMaterial({ color: 0x5c6876, transparent: true, opacity: 0.85 }));
      const wSpan = buildAnimatedWireSpan3D(
        new THREE.Vector3(mastPos.x, 4.9, mastPos.z),
        new THREE.Vector3(-8.5, 2.7, -1.65),
        0.32,
        wireMat,
        0.6,
        0.04
      );
      tr.geo(wSpan.geo);
      root.add(wSpan.line);
      wireSpans.push(wSpan.span);

      // Rafter crossbeam & glowing chalk scratch (48, 28, flash=true)
      const crossBeam = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(8.5, 0.26, 0.28)), mats.oldTimber);
      crossBeam.position.set(mastPos.x, 2.45, -1.65);
      root.add(crossBeam);
      registerSceneAnchor(root, anchorNodes, 'hs_s1e3_scratch', 48, 28, roomId, 2.35);
      beamTargetWorld = { x: 48, y: 28 };
      beamGlowLight = new THREE.PointLight(0x70d6d1, 0.35, 5, 2);
      beamGlowLight.position.set(mastPos.x, 2.2, -1.2);
      root.add(beamGlowLight);

      // Copper wire spool (68, 64)
      const spoolPos = worldPctTo3D(68, 0.64, roomId);
      const spool = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.32, 0.32, 0.44, 10)), mats.copperWire);
      spool.position.set(spoolPos.x, 0.22, spoolPos.z);
      spool.castShadow = castShadows;
      root.add(spool);
      copperSpoolMesh = spool;
      registerSceneAnchor(root, anchorNodes, 'hs_s1e3_spool', 68, 64, roomId, 0.62);

      // Puzzle terminal
      const puzPos = worldPctTo3D(puzzleAnchor.x, puzzleAnchor.depth, roomId);
      const rock = buildRoadsideRock(33, 1.3, mats, castShadows);
      rock.position.set(puzPos.x, 0.2, puzPos.z);
      root.add(rock);
      tr.geo(rock.geometry);
      const unit = buildInstrumentUnit3D(tr, mats, 'oscilloscope', year, castShadows);
      unit.position.set(puzPos.x, 0.35, puzPos.z);
      root.add(unit);
      registerPuzzleAnchor(root, anchorNodes, puzzleAnchor.x, puzzleAnchor.depth, roomId, 1.15);

      overheadLamp = new THREE.PointLight(0x70c7c4, 10, 16, 1.6);
      overheadLamp.position.set(2.5, 3.2, -0.5);
      root.add(overheadLamp);
    }

    const atmo = buildAtmosphereSystem3D(
      {
        seed: 1300 + (isDoor ? 1 : 2),
        year,
        graphicsPreset,
        isExterior: true,
        hasRain: true,
        hasDust: false,
        hasDrips: false,
        hasSparks: false,
        hasMist: true,
        baseAnomalyLevel: 0,
        anomalyCenter: new THREE.Vector3(0, 2.2, -1.6),
      },
      mats,
      backdrops
    );
    root.add(atmo.group);

    return {
      root,
      backdrops,
      anchorNodes,
      updateEnvironment: (u) => {
        atmo.update(u);
        applyWaveAEraMorph(mats, u.temporalMorph, overheadLamp, 0x70c7c4, u.dt);
        updateAnimatedWireSpans3D(wireSpans, u.timeSec, 1 + u.anomalyIntensity * 0.5, u.reducedMotion);
        const foliageScale = u.temporalMorph
          ? THREE.MathUtils.lerp(1, ERA_VISUAL_CONDITIONS[u.temporalMorph.targetEra].foliageScale, u.temporalMorph.morphWeight)
          : 1;
        for (let i = 0; i < swayingPines.length; i++) {
          const p = swayingPines[i];
          p.canopyGroup.scale.setScalar(THREE.MathUtils.damp(p.canopyGroup.scale.x, foliageScale, 4.5, u.dt));
          if (!u.reducedMotion) {
            p.canopyGroup.rotation.z = Math.sin(u.timeSec * 0.95 + p.phase) * p.amplitude;
          }
        }
        if (!u.reducedMotion) {
          for (let i = 0; i < swayingTufts.length; i++) {
            const t = swayingTufts[i];
            t.group.rotation.z = Math.sin(u.timeSec * 1.6 + t.phase) * 0.08;
          }
          if (shedLanternGroup) {
            shedLanternGroup.rotation.z = Math.sin(u.timeSec * 1.35) * 0.075;
          }
        }
        if (shedIronDoor) {
          const unlocked = u.puzzleSolved || Boolean(u.propStates?.cabinetPeek);
          shedIronDoor.rotation.y = THREE.MathUtils.damp(shedIronDoor.rotation.y, unlocked ? -1.05 : 0, 5, u.dt);
        }
        if (copperSpoolMesh && !u.reducedMotion) {
          if (u.inspectedIds.includes('hs_s1e3_spool') || u.radioNear866 || u.carrierResonanceActive) {
            copperSpoolMesh.rotation.y += u.dt * 1.3;
          }
        }
        if (beamGlowLight && beamTargetWorld) {
          const dist = Math.hypot(u.aimWorldX - beamTargetWorld.x, u.aimWorldY - beamTargetWorld.y);
          beamGlowLight.intensity = u.flashlightOn && dist <= 22 ? 4.4 : 0.35;
        }
      },
      dispose: () => {
        swayingPines.forEach((p) =>
          p.group.traverse((obj) => {
            if (obj instanceof THREE.Mesh) obj.geometry.dispose();
          })
        );
        swayingTufts.forEach((t) =>
          t.group.traverse((obj) => {
            if (obj instanceof THREE.Mesh) obj.geometry.dispose();
          })
        );
        atmo.dispose();
        backdrops.dispose();
        tr.dispose();
      },
    };
  }

  // =========================================================================
  // S1 E4 — BLACKWOOD POWER SUBSTATION ('panel' | 'meters')
  // =========================================================================
  if (episodeId === 's1e4') {
    const isPanel = roomId === 'panel';
    const shell = buildInteriorShell3D(tr, mats, {
      floorMat: mats.weatheredConcrete,
      wallMat: mats.brick,
      ribMat: mats.paintedSteelDark,
      castShadows,
      exitLeft,
      exitRight,
    });
    root.add(shell);

    if (isPanel) {
      // Transformer rack + breaker cabinet (hs_s1e4_plate @ 68,44 | puz_fuse @ 78)
      const platePos = worldPctTo3D(68, 0.44, roomId);
      const breaker = buildBreakerRack3D(tr, mats, castShadows);
      breaker.position.set(platePos.x, 0, -2.45);
      root.add(breaker);
      breakerRackGroup = breaker;
      registerSceneAnchor(root, anchorNodes, 'hs_s1e4_plate', 68, 44, roomId, 1.48);

      const puzPos = worldPctTo3D(puzzleAnchor.x, puzzleAnchor.depth, roomId);
      const fuseRack = buildBreakerRack3D(tr, mats, castShadows);
      fuseRack.scale.setScalar(0.84);
      fuseRack.position.set(puzPos.x, 0, puzPos.z - 0.35);
      root.add(fuseRack);
      puzzleRackGroup = fuseRack;
      registerPuzzleAnchor(root, anchorNodes, puzzleAnchor.x, puzzleAnchor.depth, roomId, 1.85);

      // Dropped ID pass on wet concrete floor (hs_s1e4_pass @ 50,74, flash=true)
      const passPos = worldPctTo3D(50, 0.74, roomId);
      const lanyard = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.24, 0.025, 0.16)), mats.paper);
      lanyard.position.set(passPos.x, 0.02, passPos.z);
      lanyard.rotation.y = 0.4;
      root.add(lanyard);
      registerSceneAnchor(root, anchorNodes, 'hs_s1e4_pass', 50, 74, roomId, 0.25);

      beamTargetWorld = { x: 50, y: 74 };
      beamGlowLight = new THREE.PointLight(0x70d6d1, 0.3, 4.5, 2);
      beamGlowLight.position.set(passPos.x, 0.55, passPos.z);
      root.add(beamGlowLight);

      overheadLamp = new THREE.PointLight(0xeab867, 16, 18, 1.5);
      overheadLamp.position.set(0, 3.8, -0.4);
      root.add(overheadLamp);
    } else {
      // 'meters': Oscillograph meter bench & strip chart rolls (hs_s1e4_chart @ 34, 52)
      const chartPos = worldPctTo3D(34, 0.52, roomId);
      const bench = buildDeskGroup3D(tr, mats, castShadows, {
        woodMat: mats.paintedSteelDark,
        hasLamp: true,
        lampColor: 0x70d6d1,
      });
      bench.position.set(chartPos.x, 0, chartPos.z - 0.45);
      root.add(bench);

      const mugCal = buildStorytellingDetail3D(tr, mats, 'mug_and_calendar');
      mugCal.group.position.set(chartPos.x + 0.78, 0.83, chartPos.z - 0.28);
      root.add(mugCal.group);

      const unit = buildInstrumentUnit3D(tr, mats, 'oscilloscope', year, castShadows);
      unit.position.set(chartPos.x + 0.35, 0.83, chartPos.z - 0.45);
      root.add(unit);

      const chartRoll = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.11, 0.11, 0.52, 8)), mats.paper);
      chartRoll.rotation.z = Math.PI / 2;
      chartRoll.position.set(chartPos.x - 0.35, 0.89, chartPos.z - 0.3);
      root.add(chartRoll);
      chartRollMesh = chartRoll;
      registerSceneAnchor(root, anchorNodes, 'hs_s1e4_chart', 34, 52, roomId, 1.15);

      const puzPos = worldPctTo3D(puzzleAnchor.x, puzzleAnchor.depth, roomId);
      const puzRack = buildBreakerRack3D(tr, mats, castShadows);
      puzRack.scale.setScalar(0.8);
      puzRack.position.set(puzPos.x, 0, puzPos.z - 0.3);
      root.add(puzRack);
      puzzleRackGroup = puzRack;
      registerPuzzleAnchor(root, anchorNodes, puzzleAnchor.x, puzzleAnchor.depth, roomId, 1.75);

      overheadLamp = new THREE.PointLight(0x70d6d1, 13, 18, 1.5);
      overheadLamp.position.set(0, 3.6, -0.4);
      root.add(overheadLamp);
    }

    const atmo = buildAtmosphereSystem3D(
      {
        seed: 1400 + (isPanel ? 1 : 2),
        year,
        graphicsPreset,
        isExterior: false,
        hasRain: false,
        hasDust: true,
        hasDrips: false,
        hasSparks: true,
        hasMist: true,
        baseAnomalyLevel: 0.12,
        anomalyCenter: new THREE.Vector3(2.2, 2.2, -1.0),
        sparkOrigin: new THREE.Vector3(isPanel ? 4.8 : -4.2, 1.8, -2.0),
      },
      mats,
      backdrops
    );
    root.add(atmo.group);

    return {
      root,
      backdrops,
      anchorNodes,
      updateEnvironment: (u) => {
        atmo.update(u);
        applyWaveAEraMorph(mats, u.temporalMorph, overheadLamp, isPanel ? 0xeab867 : 0x70d6d1, u.dt);
        if (breakerRackGroup) {
          const openPlate = u.inspectedIds.includes('hs_s1e4_plate');
          const dL = breakerRackGroup.getObjectByName('breaker_door_l');
          const dR = breakerRackGroup.getObjectByName('breaker_door_r');
          if (dL) dL.rotation.y = THREE.MathUtils.damp(dL.rotation.y, openPlate ? -0.78 : 0, 5, u.dt);
          if (dR) dR.rotation.y = THREE.MathUtils.damp(dR.rotation.y, openPlate ? 0.85 : 0, 5, u.dt);
        }
        if (puzzleRackGroup) {
          const openFuse = u.puzzleSolved;
          const dL = puzzleRackGroup.getObjectByName('breaker_door_l');
          const dR = puzzleRackGroup.getObjectByName('breaker_door_r');
          if (dL) dL.rotation.y = THREE.MathUtils.damp(dL.rotation.y, openFuse ? -0.82 : 0, 5, u.dt);
          if (dR) dR.rotation.y = THREE.MathUtils.damp(dR.rotation.y, openFuse ? 0.82 : 0, 5, u.dt);
        }
        if (chartRollMesh && !u.reducedMotion) {
          if (u.inspectedIds.includes('hs_s1e4_chart') || u.radioNear866) {
            chartRollMesh.rotation.x += u.dt * 1.4;
          }
        }
        if (overheadLamp) {
          const base = u.propStates?.lampDimmed ? 5.5 : 15;
          const hum = !u.reducedMotion && !u.flashSensitivity ? Math.sin(u.timeSec * 5.2) * 0.45 : 0;
          overheadLamp.intensity = base + hum;
        }
        if (beamGlowLight && beamTargetWorld) {
          const dist = Math.hypot(u.aimWorldX - beamTargetWorld.x, u.aimWorldY - beamTargetWorld.y);
          beamGlowLight.intensity = u.flashlightOn && dist <= 22 ? 4.0 : 0.3;
        }
      },
      dispose: () => {
        atmo.dispose();
        backdrops.dispose();
        tr.dispose();
      },
    };
  }

  // =========================================================================
  // S1 E5 — TUNNEL 04 ('arch' | 'bulkhead')
  // =========================================================================
  const isArch = roomId === 'arch';
  const shell = buildInteriorShell3D(tr, mats, {
    floorMat: mats.weatheredConcrete,
    wallMat: mats.weatheredConcrete,
    ribMat: mats.rustedMetal,
    castShadows,
    archedRibs: true,
    exitLeft,
    exitRight,
  });
  root.add(shell);

  // Steel narrow-gauge rails running length of tunnel
  const railGeo = tr.geo(new THREE.BoxGeometry(32, 0.08, 0.08));
  const railN = new THREE.Mesh(railGeo, mats.rustedMetal);
  railN.position.set(0, 0.04, -0.55);
  root.add(railN);
  const railS = new THREE.Mesh(railGeo, mats.rustedMetal);
  railS.position.set(0, 0.04, 0.65);
  root.add(railS);

  // Groundwater tunnel puddles
  const puddleGeo = tr.geo(new THREE.CircleGeometry(1.4, 12));
  puddleGeo.rotateX(-Math.PI / 2);
  const puddle = new THREE.Mesh(puddleGeo, mats.puddleWater);
  puddle.scale.set(1.6, 1, 0.55);
  puddle.position.set(isArch ? -2.2 : 1.5, 0.015, 0.1);
  root.add(puddle);
  tunnelPuddle = puddle;

  if (isArch) {
    // Pocket watch + tallies (hs_s1e5_watch @ 30,48) + service locker (puz_locker @ 78)
    const watchPos = worldPctTo3D(30, 0.48, roomId);
    const crate = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.92, 0.72, 0.65)), mats.oldTimber);
    crate.position.set(watchPos.x, 0.36, watchPos.z - 0.35);
    crate.castShadow = castShadows;
    root.add(crate);
    const watchMesh = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 8)), mats.brass);
    watchMesh.position.set(watchPos.x, 0.74, watchPos.z - 0.3);
    root.add(watchMesh);
    registerSceneAnchor(root, anchorNodes, 'hs_s1e5_watch', 30, 48, roomId, 0.95);

    const puzPos = worldPctTo3D(puzzleAnchor.x, puzzleAnchor.depth, roomId);
    const locker = buildBreakerRack3D(tr, mats, castShadows);
    locker.scale.set(0.72, 0.9, 0.75);
    locker.position.set(puzPos.x, 0, puzPos.z - 0.35);
    root.add(locker);
    puzzleRackGroup = locker;
    registerPuzzleAnchor(root, anchorNodes, puzzleAnchor.x, puzzleAnchor.depth, roomId, 1.85);
  } else {
    // 'bulkhead': Giant circular bolted 02:12 iron bulkhead door with subtle violet seam glow
    const doorPos = worldPctTo3D(68, 0.36, roomId);
    const bulkhead = buildBulkheadDoor3D(tr, mats, castShadows, true);
    bulkheadBaseZ = -2.55;
    bulkhead.position.set(doorPos.x, 0, bulkheadBaseZ);
    root.add(bulkhead);
    bulkheadGroup = bulkhead;
    registerSceneAnchor(root, anchorNodes, 'hs_s1e5_door', 68, 46, roomId, 1.55);

    // Mud-stained ticket stub (hs_s1e5_stub @ 52,72, flash=true)
    const stubPos = worldPctTo3D(52, 0.72, roomId);
    const stub = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.24, 0.02, 0.14)), mats.paper);
    stub.position.set(stubPos.x, 0.02, stubPos.z);
    stub.rotation.y = -0.25;
    root.add(stub);
    registerSceneAnchor(root, anchorNodes, 'hs_s1e5_stub', 52, 72, roomId, 0.25);

    beamTargetWorld = { x: 52, y: 72 };
    beamGlowLight = new THREE.PointLight(0x9b7ee0, 0.4, 4.5, 2);
    beamGlowLight.position.set(stubPos.x, 0.6, stubPos.z);
    root.add(beamGlowLight);

    const puzPos = worldPctTo3D(puzzleAnchor.x, puzzleAnchor.depth, roomId);
    const lockDial = buildInstrumentUnit3D(tr, mats, 'oscilloscope', year, castShadows);
    lockDial.position.set(puzPos.x, 0, puzPos.z - 0.3);
    root.add(lockDial);
    registerPuzzleAnchor(root, anchorNodes, puzzleAnchor.x, puzzleAnchor.depth, roomId, 0.92);
  }

  overheadLamp = new THREE.PointLight(pal.sodiumHex, 12, 16, 1.5);
  overheadLamp.position.set(isArch ? -1.5 : 3.2, 3.2, -0.8);
  root.add(overheadLamp);

  const atmo = buildAtmosphereSystem3D(
    {
      seed: 1500 + (isArch ? 1 : 2),
      year,
      graphicsPreset,
      isExterior: false,
      hasRain: false,
      hasDust: true,
      hasDrips: true,
      hasSparks: false,
      hasMist: true,
      baseAnomalyLevel: isArch ? 0.15 : 0.38,
      anomalyCenter: new THREE.Vector3(isArch ? 2.5 : 5.0, 1.75, -1.7),
    },
    mats,
    backdrops
  );
  root.add(atmo.group);

  return {
    root,
    backdrops,
    anchorNodes,
    updateEnvironment: (u) => {
      atmo.update(u);
      applyWaveAEraMorph(mats, u.temporalMorph, overheadLamp, pal.sodiumHex, u.dt);
      if (tunnelPuddle && !u.reducedMotion) {
        const dripRipple = Math.sin(u.timeSec * 2.1) * 0.03;
        tunnelPuddle.scale.set(1.6 + dripRipple, 1, 0.55 + dripRipple * 0.5);
      }
      if (puzzleRackGroup) {
        const dL = puzzleRackGroup.getObjectByName('breaker_door_l');
        const dR = puzzleRackGroup.getObjectByName('breaker_door_r');
        if (dL) dL.rotation.y = THREE.MathUtils.damp(dL.rotation.y, u.puzzleSolved ? -0.92 : 0, 5, u.dt);
        if (dR) dR.rotation.y = THREE.MathUtils.damp(dR.rotation.y, u.puzzleSolved ? 0.92 : 0, 5, u.dt);
      }
      if (bulkheadGroup) {
        const wheel = bulkheadGroup.getObjectByName('bulkhead_wheel');
        const morphPassageOpen = (u.temporalMorph?.morphWeight ?? 0) > 0.35 || (u.cycleCount ?? 1) > 1;
        const unlocked = u.puzzleSolved || u.inspectedIds.includes('hs_s1e5_door') || morphPassageOpen;
        if (wheel) {
          wheel.rotation.z = THREE.MathUtils.damp(wheel.rotation.z, unlocked ? Math.PI * 1.45 : 0, 4.5, u.dt);
        }
        bulkheadGroup.position.z = THREE.MathUtils.damp(
          bulkheadGroup.position.z,
          bulkheadBaseZ + (u.puzzleSolved || (u.temporalMorph?.morphWeight ?? 0) > 0.45 ? 0.16 : 0),
          4.5,
          u.dt
        );
      }
      if (overheadLamp) {
        overheadLamp.intensity = u.propStates?.lampDimmed ? 5.0 : 12.5;
      }
      if (beamGlowLight && beamTargetWorld) {
        const dist = Math.hypot(u.aimWorldX - beamTargetWorld.x, u.aimWorldY - beamTargetWorld.y);
        const eraSeam = (u.temporalMorph?.morphWeight ?? 0) * 1.8;
        beamGlowLight.intensity = u.flashlightOn && dist <= 22 ? 4.2 : 0.4 + eraSeam;
      }
    },
    dispose: () => {
      atmo.dispose();
      backdrops.dispose();
      tr.dispose();
    },
  };
}
