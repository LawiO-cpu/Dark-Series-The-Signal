import * as THREE from 'three';
import { createPainterlyBackdrops, createSeededRng, getEraAtmospherePalette } from '../../atmosphere/painterlyBackdrops';
import { buildAtmosphereSystem3D } from '../atmosphere/atmosphereSystem3D';
import { buildFacetedPineTree, buildGrassTuft, buildRoadsideRock, type SwayingPineHandle } from '../vegetation/facetedForest';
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

      // Graph notebook (hs_s1e2_math at 28, 44)
      const notePos = worldPctTo3D(28, 0.45, roomId);
      const notebook = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.42, 0.04, 0.32)), mats.paper);
      notebook.position.set(notePos.x, 0.85, deskPos.z + 0.12);
      notebook.rotation.y = 0.24;
      root.add(notebook);
      registerSceneAnchor(root, anchorNodes, 'hs_s1e2_math', 28, 44, roomId, 0.95);

      // Ferric Cassette (hs_s1e2_cassette at 62, 62)
      const casPos = worldPctTo3D(62, 0.62, roomId);
      const cassette = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.28, 0.06, 0.18)), mats.analogueElectronics);
      cassette.position.set(casPos.x, 0.03, casPos.z);
      cassette.rotation.y = -0.35;
      root.add(cassette);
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
      // 'window': Corkboard Town Map + Condensation Pane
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
        if (overheadLamp) {
          overheadLamp.intensity = u.propStates?.lampDimmed ? 5.5 : 14.5;
        }
        if (crtMesh) {
          crtMesh.visible = Boolean(u.propStates?.tvActive ?? true);
        }
        if (beamGlowLight && beamTargetWorld) {
          const dist = Math.hypot(u.aimWorldX - beamTargetWorld.x, u.aimWorldY - beamTargetWorld.y);
          beamGlowLight.intensity = u.flashlightOn && dist <= 22 ? 4.2 : 0.35;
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
    }

    if (isDoor) {
      // Heavy Timber Shed Facade & Iron Padlocked Door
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

      const ironDoor = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.35, 2.35, 0.14)), mats.paintedSteelDark);
      ironDoor.position.set(0.4, 1.18, 1.42);
      shed.add(ironDoor);

      const brassLock = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.24, 0.3, 0.12)), mats.brass);
      brassLock.position.set(0.92, 1.15, 1.52);
      shed.add(brassLock);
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
      registerSceneAnchor(root, anchorNodes, 'hs_s1e3_spool', 68, 64, roomId, 0.62);

      // Puzzle terminal
      const puzPos = worldPctTo3D(puzzleAnchor.x, puzzleAnchor.depth, roomId);
      const rock = buildRoadsideRock(33, 1.3, mats, castShadows);
      rock.position.set(puzPos.x, 0.2, puzPos.z);
      root.add(rock);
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
        if (!u.reducedMotion) {
          for (let i = 0; i < swayingPines.length; i++) {
            const p = swayingPines[i];
            p.canopyGroup.rotation.z = Math.sin(u.timeSec * 0.95 + p.phase) * p.amplitude;
          }
        }
        if (beamGlowLight && beamTargetWorld) {
          const dist = Math.hypot(u.aimWorldX - beamTargetWorld.x, u.aimWorldY - beamTargetWorld.y);
          beamGlowLight.intensity = u.flashlightOn && dist <= 22 ? 4.4 : 0.35;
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
      registerSceneAnchor(root, anchorNodes, 'hs_s1e4_plate', 68, 44, roomId, 1.48);

      const puzPos = worldPctTo3D(puzzleAnchor.x, puzzleAnchor.depth, roomId);
      const fuseRack = buildBreakerRack3D(tr, mats, castShadows);
      fuseRack.scale.setScalar(0.84);
      fuseRack.position.set(puzPos.x, 0, puzPos.z - 0.35);
      root.add(fuseRack);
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

      const unit = buildInstrumentUnit3D(tr, mats, 'oscilloscope', year, castShadows);
      unit.position.set(chartPos.x + 0.35, 0.83, chartPos.z - 0.45);
      root.add(unit);

      const chartRoll = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.11, 0.11, 0.52, 8)), mats.paper);
      chartRoll.rotation.z = Math.PI / 2;
      chartRoll.position.set(chartPos.x - 0.35, 0.89, chartPos.z - 0.3);
      root.add(chartRoll);
      registerSceneAnchor(root, anchorNodes, 'hs_s1e4_chart', 34, 52, roomId, 1.15);

      const puzPos = worldPctTo3D(puzzleAnchor.x, puzzleAnchor.depth, roomId);
      const puzRack = buildBreakerRack3D(tr, mats, castShadows);
      puzRack.scale.setScalar(0.8);
      puzRack.position.set(puzPos.x, 0, puzPos.z - 0.3);
      root.add(puzRack);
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
        if (overheadLamp) {
          overheadLamp.intensity = u.propStates?.lampDimmed ? 5.5 : 15;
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
    registerPuzzleAnchor(root, anchorNodes, puzzleAnchor.x, puzzleAnchor.depth, roomId, 1.85);
  } else {
    // 'bulkhead': Giant circular bolted 02:12 iron bulkhead door with subtle violet seam glow
    const doorPos = worldPctTo3D(68, 0.36, roomId);
    const bulkhead = buildBulkheadDoor3D(tr, mats, castShadows, true);
    bulkhead.position.set(doorPos.x, 0, -2.55);
    root.add(bulkhead);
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
      if (overheadLamp) {
        overheadLamp.intensity = u.propStates?.lampDimmed ? 5.0 : 12.5;
      }
      if (beamGlowLight && beamTargetWorld) {
        const dist = Math.hypot(u.aimWorldX - beamTargetWorld.x, u.aimWorldY - beamTargetWorld.y);
        beamGlowLight.intensity = u.flashlightOn && dist <= 22 ? 4.2 : 0.4;
      }
    },
    dispose: () => {
      atmo.dispose();
      backdrops.dispose();
      tr.dispose();
    },
  };
}
