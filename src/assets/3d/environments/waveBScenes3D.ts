import * as THREE from 'three';
import { createPainterlyBackdrops, getEraAtmospherePalette } from '../../atmosphere/painterlyBackdrops';
import { buildAtmosphereSystem3D } from '../atmosphere/atmosphereSystem3D';
import {
  buildAnimatedCurtainPair3D,
  buildStorytellingDetail3D,
  type AnimatedCurtainHandle,
} from './livingWorld3D';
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
import {
  applyMaterialMorphBlend,
  ERA_VISUAL_CONDITIONS,
  type TemporalMorphState,
} from './temporalMorph3D';
import type { NoirMaterialLibrary } from '../materials/noirMaterials';

const _waveBLampTmp = new THREE.Color();

function applyWaveBEraMorph(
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
      _waveBLampTmp.setHex(baseLampHex).lerp(
        new THREE.Color(ERA_VISUAL_CONDITIONS[morph.targetEra].lampHex),
        morph.morphWeight * 0.68
      );
      lamp.color.lerp(_waveBLampTmp, Math.min(1, dt * 6));
    }
  } else if (lamp) {
    _waveBLampTmp.setHex(baseLampHex);
    lamp.color.lerp(_waveBLampTmp, Math.min(1, dt * 6));
  }
}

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

  // Living Blackwood & Physical Interaction references
  let curtains: AnimatedCurtainHandle | null = null;
  let cab06Group: THREE.Group | null = null;
  let cab09Group: THREE.Group | null = null;
  let cab09GhostWire: THREE.LineSegments | null = null;
  let floorGrateMesh: THREE.Mesh | null = null;
  let grateBaseX = 0;
  let hearthGroup: THREE.Group | null = null;
  let hearthGlowLight: THREE.PointLight | null = null;
  let oilLanternBody: THREE.Mesh | null = null;
  let oilLanternLight: THREE.PointLight | null = null;
  let vaultDoorGroup: THREE.Group | null = null;
  let lightboxGlow: THREE.PointLight | null = null;
  let archiveDrawerBox: THREE.Mesh | null = null;
  let archiveDrawerBaseZ = -2.18;
  let nullReelUnit: THREE.Group | null = null;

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
      // Storytelling detail: soda crates along left brick wall
      const crates = buildStorytellingDetail3D(tr, mats, 'soda_crates');
      const cratePos = worldPctTo3D(16, 0.28, roomId);
      crates.group.position.set(cratePos.x, 0, -2.55);
      root.add(crates.group);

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
      cab06Group = cab06;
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

      const crates = buildStorytellingDetail3D(tr, mats, 'soda_crates');
      crates.group.position.set(cntPos.x + 2.45, 0, -2.4);
      root.add(crates.group);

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
      grateBaseX = gratePos.x;
      grate.position.set(gratePos.x, 0.02, gratePos.z);
      root.add(grate);
      floorGrateMesh = grate;
      registerSceneAnchor(root, anchorNodes, 'hs_s2e1_grate', 52, 72, roomId, 0.3);

      const puzPos = worldPctTo3D(puzzleAnchor.x, puzzleAnchor.depth, roomId);
      const cab09 = buildInstrumentUnit3D(tr, mats, 'arcade_cab', year, castShadows);
      cab09.position.set(puzPos.x, 0, puzPos.z - 0.5);
      root.add(cab09);
      cab09Group = cab09;
      // Cabinet 09 ghost echo wireframe overlay (surfaces during 86.6 MHz resonance, Era Compare, or Second Cycle)
      const ghostBox = tr.geo(new THREE.BoxGeometry(0.96, 1.88, 0.86));
      const ghostEdges = tr.geo(new THREE.EdgesGeometry(ghostBox));
      const ghostLineMat = tr.mat(
        new THREE.LineBasicMaterial({
          color: 0x70d6d1,
          transparent: true,
          opacity: 0.42,
        })
      );
      cab09GhostWire = new THREE.LineSegments(ghostEdges, ghostLineMat);
      cab09GhostWire.position.set(puzPos.x - 0.14, 0.96, puzPos.z - 0.44);
      cab09GhostWire.visible = false;
      root.add(cab09GhostWire);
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
        applyWaveBEraMorph(mats, u.temporalMorph, overheadLamp, 0xeab867, u.dt);
        if (crtMonitor) crtMonitor.visible = Boolean(u.propStates?.tvActive ?? true);
        if (cab06Group) {
          cab06Group.rotation.y = THREE.MathUtils.damp(cab06Group.rotation.y, u.puzzleSolved ? -0.24 : 0, 5, u.dt);
        }
        if (cab09Group) {
          const scr = cab09Group.getObjectByName('arcade_screen');
          if (scr) {
            scr.visible = Boolean(u.propStates?.tvActive ?? true);
          }
          cab09Group.rotation.y = THREE.MathUtils.damp(cab09Group.rotation.y, u.puzzleSolved ? -0.18 : 0, 5, u.dt);
        }
        if (cab09GhostWire) {
          const showGhost =
            (u.temporalMorph?.morphWeight ?? 0) > 0.22 ||
            u.radioNear866 ||
            u.carrierResonanceActive ||
            (u.cycleCount ?? 1) > 1;
          cab09GhostWire.visible = showGhost;
          if (showGhost && !u.reducedMotion) {
            cab09GhostWire.rotation.y = Math.sin(u.timeSec * 1.4) * 0.05;
          }
        }
        if (floorGrateMesh && !u.reducedMotion) {
          const rattle = u.inspectedIds.includes('hs_s2e1_grate') || u.radioNear866 ? 0.012 : 0.003;
          floorGrateMesh.position.x = grateBaseX + Math.sin(u.timeSec * 14) * rattle;
        }
        if (overheadLamp) {
          const base = u.propStates?.lampDimmed ? 6 : 13;
          const hum = !u.reducedMotion && !u.flashSensitivity ? Math.sin(u.timeSec * 4.5) * 0.35 : 0;
          overheadLamp.intensity = base + hum;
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
      // Gently billowing rain-draft curtains across study window
      curtains = buildAnimatedCurtainPair3D(tr, mats, 3.4, 2.0);
      curtains.group.position.set(4.5, 2.25, -3.02);
      root.add(curtains.group);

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
      const mugCal = buildStorytellingDetail3D(tr, mats, 'mug_and_calendar');
      mugCal.group.position.set(puzPos.x + 0.72, 0.83, puzPos.z - 0.18);
      root.add(mugCal.group);
      registerPuzzleAnchor(root, anchorNodes, puzzleAnchor.x, puzzleAnchor.depth, roomId, 1.25);
    } else {
      // 'hearth': Stone fireplace + charred diary postcard (hs_s2e2_diary @ 70,62)
      const hPos = worldPctTo3D(55, 0.25, roomId);
      const hearth = buildStoneHearth3D(tr, mats, castShadows);
      hearth.position.set(hPos.x, 0, -2.5);
      root.add(hearth);
      hearthGroup = hearth;

      hearthGlowLight = new THREE.PointLight(0xe57a3a, 2.2, 7.5, 1.7);
      hearthGlowLight.position.set(hPos.x, 0.55, -1.9);
      root.add(hearthGlowLight);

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
      const mugCal = buildStorytellingDetail3D(tr, mats, 'mug_and_calendar');
      mugCal.group.position.set(puzPos.x + 0.58, 0.72, puzPos.z - 0.14);
      root.add(mugCal.group);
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
        applyWaveBEraMorph(mats, u.temporalMorph, overheadLamp, 0x8ab4f8, u.dt);
        if (curtains) {
          curtains.update(u.timeSec, u.reducedMotion, 0.85 + u.anomalyIntensity * 0.5);
        }
        if (hearthGroup && hearthGlowLight) {
          const lit = u.inspectedIds.includes('hs_s2e2_diary') || u.puzzleSolved;
          const embers = hearthGroup.getObjectByName('hearth_embers') as THREE.Mesh | undefined;
          const pulse = u.reducedMotion || u.flashSensitivity ? 1 : 0.85 + Math.sin(u.timeSec * 3.8) * 0.18;
          hearthGlowLight.intensity = THREE.MathUtils.damp(
            hearthGlowLight.intensity,
            (lit ? 6.8 : 2.2) * pulse,
            5,
            u.dt
          );
          if (embers && embers.material instanceof THREE.MeshBasicMaterial) {
            embers.material.opacity = lit ? 0.78 : 0.36;
          }
        }
        if (overheadLamp) {
          const targetLamp = u.propStates?.lampDimmed
            ? 5.5
            : isWall && u.propStates?.windowWiped
            ? 14.5
            : 12.5;
          overheadLamp.intensity = THREE.MathUtils.damp(overheadLamp.intensity, targetLamp, 6, u.dt);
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

    const stake = buildStorytellingDetail3D(tr, mats, 'survey_stake');
    const stakePos = worldPctTo3D(14, 0.32, roomId);
    stake.group.position.set(stakePos.x, 0, -1.85);
    root.add(stake.group);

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
    oilLanternBody = lanternBody;
    const lanLight = new THREE.PointLight(0xf6c370, 9.5, 10, 1.6);
    lanLight.position.set(lanPos.x, 0.85, lanPos.z);
    root.add(lanLight);
    oilLanternLight = lanLight;
    registerSceneAnchor(root, anchorNodes, 'hs_s2e3_lantern', 26, 66, roomId, 0.72);

    // Rotary Vault Door Dial (puz_door_time @ 82)
    const puzPos = worldPctTo3D(puzzleAnchor.x, puzzleAnchor.depth, roomId);
    const vaultDoor = buildBulkheadDoor3D(tr, mats, castShadows, false);
    vaultDoor.position.set(puzPos.x, 0, -2.35);
    root.add(vaultDoor);
    vaultDoorGroup = vaultDoor;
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
        applyWaveBEraMorph(mats, u.temporalMorph, null, pal.moonHex, u.dt);
        if (oilLanternLight) {
          const boost = u.inspectedIds.includes('hs_s2e3_lantern') ? 12.2 : 9.5;
          const flicker = u.reducedMotion || u.flashSensitivity ? 0 : Math.sin(u.timeSec * 4.9) * 0.75;
          oilLanternLight.intensity = boost + flicker;
        }
        if (oilLanternBody && !u.reducedMotion) {
          oilLanternBody.rotation.z = Math.sin(u.timeSec * 1.1) * 0.03;
        }
        if (vaultDoorGroup) {
          const wheel = vaultDoorGroup.getObjectByName('bulkhead_wheel');
          const active =
            u.puzzleSolved ||
            u.radioNear866 ||
            Boolean(u.propStates?.radioHum) ||
            (u.temporalMorph?.morphWeight ?? 0) > 0.35 ||
            (u.cycleCount ?? 1) > 1;
          if (wheel) {
            wheel.rotation.z = THREE.MathUtils.damp(wheel.rotation.z, active ? Math.PI * 1.3 : 0, 4.5, u.dt);
          }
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
      const mugCal = buildStorytellingDetail3D(tr, mats, 'mug_and_calendar');
      mugCal.group.position.set(tabPos.x - 0.88, 0.83, tabPos.z - 0.14);
      root.add(mugCal.group);

      const lightbox = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.55, 0.08, 0.85)), mats.glass);
      lightbox.position.set(tabPos.x, 0.87, tabPos.z - 0.3);
      root.add(lightbox);
      const boxGlow = new THREE.PointLight(0xb2e8e4, 7.5, 6.5, 1.6);
      boxGlow.position.set(tabPos.x, 1.25, tabPos.z - 0.3);
      root.add(boxGlow);
      lightboxGlow = boxGlow;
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
      const drawerPos = worldPctTo3D(68, 0.26, roomId);
      archiveDrawerBaseZ = -2.18;
      const drawerBox = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.42, 0.36, 0.56)), mats.paper);
      drawerBox.position.set(drawerPos.x, 1.26, archiveDrawerBaseZ);
      root.add(drawerBox);
      archiveDrawerBox = drawerBox;
      registerSceneAnchor(root, anchorNodes, 'hs_s2e4_drawer', 68, 52, roomId, 1.15);

      const puzPos = worldPctTo3D(puzzleAnchor.x, puzzleAnchor.depth, roomId);
      const unit = buildInstrumentUnit3D(tr, mats, 'oscilloscope', year, castShadows);
      unit.position.set(puzPos.x, 0, puzPos.z - 0.25);
      root.add(unit);
      const mugCal = buildStorytellingDetail3D(tr, mats, 'mug_and_calendar');
      mugCal.group.position.set(puzPos.x - 0.55, 0.0, puzPos.z + 0.15);
      root.add(mugCal.group);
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
        applyWaveBEraMorph(mats, u.temporalMorph, overheadLamp, 0x9bd2cf, u.dt);
        if (lightboxGlow) {
          const lit = u.inspectedIds.includes('hs_s2e4_frame_a') || u.puzzleSolved;
          lightboxGlow.intensity = THREE.MathUtils.damp(lightboxGlow.intensity, lit ? 12.0 : 7.5, 5, u.dt);
        }
        if (archiveDrawerBox) {
          const pulled = u.inspectedIds.includes('hs_s2e4_drawer') || u.puzzleSolved;
          archiveDrawerBox.position.z = THREE.MathUtils.damp(
            archiveDrawerBox.position.z,
            archiveDrawerBaseZ + (pulled ? 0.28 : 0),
            6,
            u.dt
          );
        }
        if (overheadLamp) {
          overheadLamp.intensity = THREE.MathUtils.damp(
            overheadLamp.intensity,
            u.propStates?.lampDimmed ? 5.5 : 14,
            6,
            u.dt
          );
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
  nullReelUnit = reelUnit;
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
      applyWaveBEraMorph(mats, u.temporalMorph, violetLight, 0x9b7ee0, u.dt);
      if (bellGroup && !u.reducedMotion) {
        const tollAmp = u.inspectedIds.includes('hs_s2e5_bell') || u.radioNear866 ? 0.14 : 0.06;
        bellGroup.rotation.z = Math.sin(u.timeSec * 0.9) * tollAmp;
      }
      if (nullReelUnit && !u.reducedMotion) {
        const reelSpeed = u.inspectedIds.includes('hs_s2e5_reel') || u.radioNear866 ? -2.1 : -0.75;
        const lReel = nullReelUnit.getObjectByName('reel_l');
        const rReel = nullReelUnit.getObjectByName('reel_r');
        if (lReel) lReel.rotation.y += u.dt * reelSpeed;
        if (rReel) rReel.rotation.y += u.dt * reelSpeed;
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
