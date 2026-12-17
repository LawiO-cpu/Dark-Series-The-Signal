import * as THREE from 'three';
import { createPainterlyBackdrops, getEraAtmospherePalette } from '../../atmosphere/painterlyBackdrops';
import { buildAtmosphereSystem3D } from '../atmosphere/atmosphereSystem3D';
import {
  buildArchiveShelving3D,
  buildBulkheadDoor3D,
  buildDeskGroup3D,
  buildInstrumentUnit3D,
  buildInteriorShell3D,
  buildStoneHearth3D,
  SceneBuilderTracker,
} from './roomProps3D';
import {
  registerPuzzleAnchor,
  registerSceneAnchor,
  type BuildEpisodeSceneOptions,
  type UnifiedScene3DHandle,
} from './episodeScenes3D';
import { worldPctTo3D } from './worldCoords3D';

/**
 * Wave B: Season 2 Episodes (S2 E1, S2 E2, S2 E3, S2 E4, S2 E5 — 8 Rooms).
 */
export function buildWaveBScene3D(opts: BuildEpisodeSceneOptions): UnifiedScene3DHandle | null {
  const { episodeId, roomId, year, mats, maxAnisotropy, graphicsPreset, castShadows, puzzleAnchor, exits } = opts;
  if (!['s2e1', 's2e2', 's2e3', 's2e4', 's2e5'].includes(episodeId)) {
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
  let crtMonitor: THREE.Mesh | null = null;
  let bellGroup: THREE.Group | null = null;
  let nullRings: THREE.Mesh[] = [];

  // =========================================================================
  // S2 E1 — ORBIT ARCADE ('floor' | 'counter') · 1986
  // =========================================================================
  if (episodeId === 's2e1') {
    const isFloor = roomId === 'floor';
    const shell = buildInteriorShell3D(tr, mats, {
      floorMat: mats.ceramicTile,
      wallMat: mats.brick,
      ribMat: mats.paintedSteelDark,
      castShadows,
      exitLeft,
      exitRight,
    });
    root.add(shell);

    if (isFloor) {
      // Row of Orbit Arcade CRT Cabinets
      [26, 38, 52, 64].forEach((cx, idx) => {
        const cPos = worldPctTo3D(cx, 0.25, roomId);
        const cab = buildInstrumentUnit3D(tr, mats, 'arcade_cab', year, castShadows);
        cab.position.set(cPos.x, 0, -2.25);
        if (idx === 1) cab.rotation.y = 0.28; // Open rear PCB angle
        root.add(cab);
      });
      registerSceneAnchor(root, anchorNodes, 'hs_s2e1_pcb', 38, 52, roomId, 1.05);
      registerSceneAnchor(root, anchorNodes, 'hs_s2e1_scores', 64, 40, roomId, 1.45);

      const puzPos = worldPctTo3D(puzzleAnchor.x, puzzleAnchor.depth, roomId);
      const cab06 = buildInstrumentUnit3D(tr, mats, 'arcade_cab', year, castShadows);
      cab06.position.set(puzPos.x, 0, puzPos.z - 0.55);
      root.add(cab06);
      registerPuzzleAnchor(root, anchorNodes, puzzleAnchor.x, puzzleAnchor.depth, roomId, 1.85);

      overheadLamp = new THREE.PointLight(0xeab867, 13, 18, 1.5);
      overheadLamp.position.set(-1.5, 3.2, 0.4);
      root.add(overheadLamp);
      const neonFill = new THREE.PointLight(0x70d6d1, 8.5, 16, 1.6);
      neonFill.position.set(3.5, 2.2, -0.5);
      root.add(neonFill);
    } else {
      // 'counter': Glass prize counter & floor telegraph grate (hs_s2e1_grate @ 52,72)
      const cntPos = worldPctTo3D(54, 0.34, roomId);
      const counterBase = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(4.2, 0.92, 0.92)), mats.paintedSteelDark);
      counterBase.position.set(cntPos.x, 0.46, -1.55);
      counterBase.castShadow = castShadows;
      root.add(counterBase);
      const glassTop = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(4.1, 0.35, 0.85)), mats.glass);
      glassTop.position.set(cntPos.x, 1.1, -1.55);
      root.add(glassTop);

      // Service counter CRT monitor
      const tvUnit = buildInstrumentUnit3D(tr, mats, 'oscilloscope', year, castShadows);
      tvUnit.position.set(cntPos.x - 1.45, 1.28, -1.55);
      root.add(tvUnit);
      crtMonitor = new THREE.Mesh(tr.geo(new THREE.PlaneGeometry(0.32, 0.24)), mats.crtGlow);
      crtMonitor.position.set(cntPos.x - 1.55, 1.54, -1.26);
      root.add(crtMonitor);

      // Floor ventilation grate (52, 72)
      const gratePos = worldPctTo3D(52, 0.72, roomId);
      const grate = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.95, 0.04, 0.68)), mats.rustedMetal);
      grate.position.set(gratePos.x, 0.02, gratePos.z);
      root.add(grate);
      registerSceneAnchor(root, anchorNodes, 'hs_s2e1_grate', 52, 72, roomId, 0.3);

      const puzPos = worldPctTo3D(puzzleAnchor.x, puzzleAnchor.depth, roomId);
      const cab09 = buildInstrumentUnit3D(tr, mats, 'arcade_cab', year, castShadows);
      cab09.position.set(puzPos.x, 0, puzPos.z - 0.5);
      root.add(cab09);
      registerPuzzleAnchor(root, anchorNodes, puzzleAnchor.x, puzzleAnchor.depth, roomId, 1.85);

      overheadLamp = new THREE.PointLight(0xeab867, 13, 16, 1.5);
      overheadLamp.position.set(0, 3.0, 0.2);
      root.add(overheadLamp);
    }

    const atmo = buildAtmosphereSystem3D(
      {
        seed: 2100 + (isFloor ? 1 : 2),
        year,
        graphicsPreset,
        isExterior: false,
        hasRain: false,
        hasDust: true,
        hasDrips: false,
        hasSparks: false,
        hasMist: false,
        baseAnomalyLevel: 0.08,
        anomalyCenter: new THREE.Vector3(2.8, 1.9, -1.6),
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
        if (crtMonitor) crtMonitor.visible = Boolean(u.propStates?.tvActive ?? true);
        if (overheadLamp) overheadLamp.intensity = u.propStates?.lampDimmed ? 6 : 13;
      },
      dispose: () => {
        atmo.dispose();
        backdrops.dispose();
        tr.dispose();
      },
    };
  }

  // =========================================================================
  // S2 E2 — KELLER HOUSE STUDY ('wall' | 'hearth') · 2019
  // =========================================================================
  if (episodeId === 's2e2') {
    const isWall = roomId === 'wall';
    const shell = buildInteriorShell3D(tr, mats, {
      floorMat: mats.warmTimber,
      wallMat: mats.weatheredConcrete,
      ribMat: mats.paintedSteelDark,
      castShadows,
      hasWindowOpening: isWall ? { x: 4.5, w: 3.4, h: 2.0 } : undefined,
      exitLeft,
      exitRight,
    });
    root.add(shell);

    if (isWall) {
      // Red-string family evidence board (hs_s2e2_cards @ 42,44 | puz_family_wall @ 78)
      const boardPos = worldPctTo3D(42, 0.2, roomId);
      const boardFrame = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(3.4, 1.85, 0.08)), mats.warmTimber);
      boardFrame.position.set(boardPos.x, 1.95, -2.95);
      root.add(boardFrame);
      for (let i = -2; i <= 2; i++) {
        const card = new THREE.Mesh(tr.geo(new THREE.PlaneGeometry(0.42, 0.52)), mats.paper);
        card.position.set(boardPos.x + i * 0.62, 1.95 + (i % 2) * 0.24, -2.89);
        root.add(card);
      }
      registerSceneAnchor(root, anchorNodes, 'hs_s2e2_cards', 42, 44, roomId, 1.75);

      const puzPos = worldPctTo3D(puzzleAnchor.x, puzzleAnchor.depth, roomId);
      const desk = buildDeskGroup3D(tr, mats, castShadows, { hasLamp: true, lampColor: 0xc2d9ff });
      desk.position.set(puzPos.x, 0, puzPos.z - 0.35);
      root.add(desk);
      registerPuzzleAnchor(root, anchorNodes, puzzleAnchor.x, puzzleAnchor.depth, roomId, 1.25);
    } else {
      // 'hearth': Stone fireplace + charred diary postcard (hs_s2e2_diary @ 70,62)
      const hPos = worldPctTo3D(55, 0.25, roomId);
      const hearth = buildStoneHearth3D(tr, mats, castShadows);
      hearth.position.set(hPos.x, 0, -2.5);
      root.add(hearth);

      const diaryPos = worldPctTo3D(70, 0.62, roomId);
      const diary = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.34, 0.04, 0.25)), mats.paper);
      diary.position.set(diaryPos.x, 0.02, diaryPos.z);
      diary.rotation.y = 0.42;
      root.add(diary);
      registerSceneAnchor(root, anchorNodes, 'hs_s2e2_diary', 70, 62, roomId, 0.32);

      const puzPos = worldPctTo3D(puzzleAnchor.x, puzzleAnchor.depth, roomId);
      const table = buildDeskGroup3D(tr, mats, castShadows, { hasLamp: true, lampColor: 0x95b6e2 });
      table.scale.setScalar(0.85);
      table.position.set(puzPos.x, 0, puzPos.z - 0.3);
      root.add(table);
      registerPuzzleAnchor(root, anchorNodes, puzzleAnchor.x, puzzleAnchor.depth, roomId, 1.22);
    }

    overheadLamp = new THREE.PointLight(0x8ab4f8, 12.5, 18, 1.5);
    overheadLamp.position.set(0, 3.2, 0.4);
    root.add(overheadLamp);

    const atmo = buildAtmosphereSystem3D(
      {
        seed: 2200 + (isWall ? 1 : 2),
        year,
        graphicsPreset,
        isExterior: false,
        hasRain: isWall,
        hasDust: true,
        hasDrips: false,
        hasSparks: false,
        hasMist: false,
        baseAnomalyLevel: 0,
        anomalyCenter: new THREE.Vector3(0, 2.0, -1.2),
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
        if (overheadLamp) overheadLamp.intensity = u.propStates?.lampDimmed ? 5.5 : 12.5;
      },
      dispose: () => {
        atmo.dispose();
        backdrops.dispose();
        tr.dispose();
      },
    };
  }

  // =========================================================================
  // S2 E3 — TUNNEL 04 SURVEY DRIFT ('junction') · 1953
  // =========================================================================
  if (episodeId === 's2e3') {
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

    // Brass survey plaques (hs_s2e3_plaques @ 48,38)
    const plqPos = worldPctTo3D(48, 0.25, roomId);
    const plaqueFrame = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.15, 0.62, 0.08)), mats.brass);
    plaqueFrame.position.set(plqPos.x, 1.85, -2.85);
    root.add(plaqueFrame);
    registerSceneAnchor(root, anchorNodes, 'hs_s2e3_plaques', 48, 38, roomId, 1.85);

    // 1953 Brass Oil Lantern (hs_s2e3_lantern @ 26,66)
    const lanPos = worldPctTo3D(26, 0.66, roomId);
    const crate = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.65, 0.45, 0.52)), mats.oldTimber);
    crate.position.set(lanPos.x, 0.225, lanPos.z);
    crate.castShadow = castShadows;
    root.add(crate);
    const lanternBody = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.11, 0.14, 0.34, 6)), mats.brass);
    lanternBody.position.set(lanPos.x, 0.62, lanPos.z);
    root.add(lanternBody);
    const lanLight = new THREE.PointLight(0xf6c370, 9.5, 10, 1.6);
    lanLight.position.set(lanPos.x, 0.85, lanPos.z);
    root.add(lanLight);
    registerSceneAnchor(root, anchorNodes, 'hs_s2e3_lantern', 26, 66, roomId, 0.72);

    // Rotary Vault Door Dial (puz_door_time @ 82)
    const puzPos = worldPctTo3D(puzzleAnchor.x, puzzleAnchor.depth, roomId);
    const vaultDoor = buildBulkheadDoor3D(tr, mats, castShadows, false);
    vaultDoor.position.set(puzPos.x, 0, -2.35);
    root.add(vaultDoor);
    registerPuzzleAnchor(root, anchorNodes, puzzleAnchor.x, puzzleAnchor.depth, roomId, 1.65);

    const tealFill = new THREE.PointLight(pal.moonHex, 10, 18, 1.5);
    tealFill.position.set(0, 3.4, -0.5);
    root.add(tealFill);

    const atmo = buildAtmosphereSystem3D(
      {
        seed: 2300,
        year,
        graphicsPreset,
        isExterior: false,
        hasRain: false,
        hasDust: true,
        hasDrips: true,
        hasSparks: false,
        hasMist: true,
        baseAnomalyLevel: 0.22,
        anomalyCenter: new THREE.Vector3(1.4, 1.9, -1.5),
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
      },
      dispose: () => {
        atmo.dispose();
        backdrops.dispose();
        tr.dispose();
      },
    };
  }

  // =========================================================================
  // S2 E4 — MUNICIPAL ARCHIVE ('table' | 'stacks') · 1953
  // =========================================================================
  if (episodeId === 's2e4') {
    const isTable = roomId === 'table';
    const shell = buildInteriorShell3D(tr, mats, {
      floorMat: mats.ceramicTile,
      wallMat: mats.weatheredConcrete,
      ribMat: mats.paintedSteelDark,
      castShadows,
      exitLeft,
      exitRight,
    });
    root.add(shell);

    if (isTable) {
      // Backlit Photographic Light Table (hs_s2e4_frame_a @ 34,48 | puz_photo @ 78)
      const tabPos = worldPctTo3D(34, 0.48, roomId);
      const table = buildDeskGroup3D(tr, mats, castShadows, { woodMat: mats.paintedSteelDark });
      table.position.set(tabPos.x, 0, tabPos.z - 0.3);
      root.add(table);
      const lightbox = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.55, 0.08, 0.85)), mats.glass);
      lightbox.position.set(tabPos.x, 0.87, tabPos.z - 0.3);
      root.add(lightbox);
      const boxGlow = new THREE.PointLight(0xb2e8e4, 7.5, 6.5, 1.6);
      boxGlow.position.set(tabPos.x, 1.25, tabPos.z - 0.3);
      root.add(boxGlow);
      registerSceneAnchor(root, anchorNodes, 'hs_s2e4_frame_a', 34, 48, roomId, 1.15);

      const puzPos = worldPctTo3D(puzzleAnchor.x, puzzleAnchor.depth, roomId);
      const compUnit = buildInstrumentUnit3D(tr, mats, 'xray_box', year, castShadows);
      compUnit.position.set(puzPos.x, 0.25, puzPos.z - 0.35);
      root.add(compUnit);
      registerPuzzleAnchor(root, anchorNodes, puzzleAnchor.x, puzzleAnchor.depth, roomId, 1.35);
    } else {
      // 'stacks': Steel archive shelves & restricted file drawer (hs_s2e4_drawer @ 68,52)
      [26, 48, 68].forEach((sx) => {
        const sPos = worldPctTo3D(sx, 0.26, roomId);
        const rack = buildArchiveShelving3D(tr, mats, castShadows);
        rack.position.set(sPos.x, 0, -2.2);
        root.add(rack);
      });
      registerSceneAnchor(root, anchorNodes, 'hs_s2e4_drawer', 68, 52, roomId, 1.15);

      const puzPos = worldPctTo3D(puzzleAnchor.x, puzzleAnchor.depth, roomId);
      const unit = buildInstrumentUnit3D(tr, mats, 'oscilloscope', year, castShadows);
      unit.position.set(puzPos.x, 0, puzPos.z - 0.25);
      root.add(unit);
      registerPuzzleAnchor(root, anchorNodes, puzzleAnchor.x, puzzleAnchor.depth, roomId, 0.95);
    }

    overheadLamp = new THREE.PointLight(0x9bd2cf, 14, 18, 1.5);
    overheadLamp.position.set(0, 3.4, -0.3);
    root.add(overheadLamp);

    const atmo = buildAtmosphereSystem3D(
      {
        seed: 2400 + (isTable ? 1 : 2),
        year,
        graphicsPreset,
        isExterior: false,
        hasRain: false,
        hasDust: true,
        hasDrips: false,
        hasSparks: false,
        hasMist: false,
        baseAnomalyLevel: 0.05,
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
        if (overheadLamp) overheadLamp.intensity = u.propStates?.lampDimmed ? 5.5 : 14;
      },
      dispose: () => {
        atmo.dispose();
        backdrops.dispose();
        tr.dispose();
      },
    };
  }

  // =========================================================================
  // S2 E5 — THE NULL ROOM ('center') · 1953 TEMPORAL SEAM
  // =========================================================================
  const floorGeo = tr.geo(new THREE.CylinderGeometry(11.5, 11.8, 0.36, 12));
  const floor = new THREE.Mesh(floorGeo, mats.weatheredConcrete);
  floor.position.set(0, -0.18, -0.2);
  floor.receiveShadow = true;
  root.add(floor);

  // Fractured floating geometric monolith pillars (Temporal Corruption aesthetic)
  nullRings = [];
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 1.15 - Math.PI * 0.57;
    const rad = 7.4;
    const pillar = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.68, 4.6, 0.68)), mats.weatheredConcrete);
    pillar.position.set(Math.sin(angle) * rad, 2.2, -Math.cos(angle) * 2.2 - 1.2);
    pillar.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.09;
    pillar.castShadow = castShadows;
    root.add(pillar);

    const shard = new THREE.Mesh(tr.geo(new THREE.OctahedronGeometry(0.28, 0)), mats.temporalCorruption);
    shard.position.set(pillar.position.x, 4.85, pillar.position.z);
    root.add(shard);
    nullRings.push(shard);
  }

  // Suspended Warm Brass Bell (hs_s2e5_bell @ 27,64)
  const bellPos = worldPctTo3D(27, 0.64, roomId);
  bellGroup = new THREE.Group();
  bellGroup.position.set(bellPos.x, 1.35, bellPos.z);
  const bellCone = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.28, 0.38, 8, 1, true)), mats.brass);
  bellGroup.add(bellCone);
  const bellCord = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.015, 0.015, 3.2, 4)), mats.brass);
  bellCord.position.y = 1.65;
  bellGroup.add(bellCord);
  root.add(bellGroup);
  registerSceneAnchor(root, anchorNodes, 'hs_s2e5_bell', 27, 64, roomId, 1.35);

  // Reverse Magnetic Tape Reel Console (hs_s2e5_reel @ 52,54)
  const reelPos = worldPctTo3D(52, 0.54, roomId);
  const reelUnit = buildInstrumentUnit3D(tr, mats, 'tape_reel', year, castShadows);
  reelUnit.position.set(reelPos.x, 0, reelPos.z - 0.35);
  root.add(reelUnit);
  registerSceneAnchor(root, anchorNodes, 'hs_s2e5_reel', 52, 54, roomId, 0.92);

  // Beam-revealed Chalk Tally Slab (hs_s2e5_chalk @ 75,38, flash=true)
  const chalkPos = worldPctTo3D(75, 0.38, roomId);
  const chalkSlab = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.15, 1.75, 0.22)), mats.weatheredConcrete);
  chalkSlab.position.set(chalkPos.x, 1.15, -2.05);
  root.add(chalkSlab);
  registerSceneAnchor(root, anchorNodes, 'hs_s2e5_chalk', 75, 38, roomId, 1.55);

  beamTargetWorld = { x: 75, y: 38 };
  beamGlowLight = new THREE.PointLight(0x9b7ee0, 0.45, 5, 2);
  beamGlowLight.position.set(chalkPos.x, 1.4, -1.6);
  root.add(beamGlowLight);

  // Null Room Puzzle Console (puz_null @ 82)
  const puzPos = worldPctTo3D(puzzleAnchor.x, puzzleAnchor.depth, roomId);
  const puzUnit = buildInstrumentUnit3D(tr, mats, 'oscilloscope', year, castShadows);
  puzUnit.position.set(puzPos.x, 0, puzPos.z - 0.25);
  root.add(puzUnit);
  registerPuzzleAnchor(root, anchorNodes, puzzleAnchor.x, puzzleAnchor.depth, roomId, 0.95);

  const violetLight = new THREE.PointLight(0x9b7ee0, 11, 20, 1.5);
  violetLight.position.set(0, 3.6, -0.8);
  root.add(violetLight);

  const atmo = buildAtmosphereSystem3D(
    {
      seed: 2500,
      year,
      graphicsPreset,
      isExterior: false,
      hasRain: false,
      hasDust: true,
      hasDrips: true,
      hasSparks: false,
      hasMist: true,
      baseAnomalyLevel: 0.78,
      anomalyCenter: new THREE.Vector3(0, 2.35, -1.4),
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
      if (bellGroup && !u.reducedMotion) {
        bellGroup.rotation.z = Math.sin(u.timeSec * 0.9) * 0.06;
      }
      if (!u.reducedMotion) {
        nullRings.forEach((sh, i) => {
          sh.rotation.y += u.dt * (0.4 + i * 0.08);
        });
      }
      if (beamGlowLight && beamTargetWorld) {
        const dist = Math.hypot(u.aimWorldX - beamTargetWorld.x, u.aimWorldY - beamTargetWorld.y);
        beamGlowLight.intensity = u.flashlightOn && dist <= 22 ? 4.6 : 0.45;
      }
    },
    dispose: () => {
      atmo.dispose();
      backdrops.dispose();
      tr.dispose();
    },
  };
}
