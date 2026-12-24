import * as THREE from 'three';
import type { YearKey } from '../../../types/game';
import type { NoirMaterialLibrary } from '../materials/noirMaterials';
import type { ProceduralAsset3D } from '../equipment/investigationEquipment3D';
import { createBeveledBoxGeometry } from '../geometry/chamferedGeometry';

import { TypedDisposableRegistry } from '../core/threeTypes';

export class SceneBuilderTracker {
  private readonly registry = new TypedDisposableRegistry();
  readonly assets: ProceduralAsset3D[] = [];

  geo<T extends THREE.BufferGeometry>(g: T): T {
    return this.registry.geo(g);
  }

  mat<T extends THREE.Material>(m: T): T {
    return this.registry.mat(m);
  }

  tex<T extends THREE.Texture>(t: T): T {
    return this.registry.tex(t);
  }

  asset<T extends ProceduralAsset3D>(a: T): T {
    this.assets.push(a);
    return a;
  }

  dispose(): void {
    this.assets.forEach((a) => a.dispose());
    this.assets.length = 0;
    this.registry.dispose();
  }
}

export interface InteriorShellOptions {
  width?: number;
  depth?: number;
  height?: number;
  floorMat: THREE.Material;
  wallMat: THREE.Material;
  ribMat: THREE.Material;
  castShadows: boolean;
  hasWindowOpening?: { x: number; w: number; h: number };
  archedRibs?: boolean;
  exitLeft?: boolean;
  exitRight?: boolean;
}

/**
 * Reusable faceted interior room shell with optional window cutout over exterior sky,
 * overhead ceiling beams/tunnel ribs, and crisp architectural exit doorframes.
 */
export function buildInteriorShell3D(
  tr: SceneBuilderTracker,
  mats: NoirMaterialLibrary,
  opts: InteriorShellOptions
): THREE.Group {
  const {
    width = 34,
    depth = 8.4,
    height = 5.4,
    floorMat,
    wallMat,
    ribMat,
    castShadows,
    hasWindowOpening,
    archedRibs = false,
    exitLeft = false,
    exitRight = false,
  } = opts;

  const group = new THREE.Group();

  // Floor plane
  const floorGeo = tr.geo(new THREE.PlaneGeometry(width, depth, 16, 4));
  floorGeo.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.set(0, 0, -0.4);
  floor.receiveShadow = true;
  group.add(floor);

  const wallZ = -3.15;

  if (hasWindowOpening) {
    const winLeft = hasWindowOpening.x - hasWindowOpening.w / 2;
    const winRight = hasWindowOpening.x + hasWindowOpening.w / 2;
    const leftW = Math.max(2, winLeft + width / 2);
    const rightW = Math.max(2, width / 2 - winRight);

    const lWall = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(leftW, height, 0.28)), wallMat);
    lWall.position.set(-width / 2 + leftW / 2, height / 2, wallZ);
    lWall.receiveShadow = true;
    group.add(lWall);

    const rWall = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(rightW, height, 0.28)), wallMat);
    rWall.position.set(width / 2 - rightW / 2, height / 2, wallZ);
    rWall.receiveShadow = true;
    group.add(rWall);

    // Sill & Header around window
    const botH = 1.25;
    const topH = Math.max(0.6, height - botH - hasWindowOpening.h);
    const botWall = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(hasWindowOpening.w, botH, 0.28)), wallMat);
    botWall.position.set(hasWindowOpening.x, botH / 2, wallZ);
    group.add(botWall);

    const topWall = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(hasWindowOpening.w, topH, 0.28)), wallMat);
    topWall.position.set(hasWindowOpening.x, height - topH / 2, wallZ);
    group.add(topWall);

    // Window frame & mullions + glass pane
    const sill = new THREE.Mesh(tr.geo(createBeveledBoxGeometry(hasWindowOpening.w + 0.24, 0.1, 0.38, 0.018, 1)), ribMat);
    sill.position.set(hasWindowOpening.x, botH, wallZ + 0.04);
    group.add(sill);

    const glassPane = new THREE.Mesh(tr.geo(new THREE.PlaneGeometry(hasWindowOpening.w, hasWindowOpening.h)), mats.glass);
    glassPane.position.set(hasWindowOpening.x, botH + hasWindowOpening.h / 2, wallZ);
    group.add(glassPane);

    const mullionV = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.08, hasWindowOpening.h, 0.14)), ribMat);
    mullionV.position.set(hasWindowOpening.x, botH + hasWindowOpening.h / 2, wallZ + 0.03);
    group.add(mullionV);

    // Subtle brass curtain rod + pleated drapes flanking window (sway softly in drafts)
    const rod = new THREE.Mesh(
      tr.geo(new THREE.CylinderGeometry(0.022, 0.022, hasWindowOpening.w + 0.92, 6)),
      mats.brass
    );
    rod.rotation.z = Math.PI / 2;
    rod.position.set(hasWindowOpening.x, botH + hasWindowOpening.h + 0.14, wallZ + 0.2);
    group.add(rod);

    const curtainH = hasWindowOpening.h + 0.52;
    const curtainMat = tr.mat(
      new THREE.MeshStandardMaterial({
        color: 0x3b4856,
        roughness: 0.92,
        metalness: 0.04,
        side: THREE.DoubleSide,
        flatShading: true,
      })
    );
    const curtainGeo = tr.geo(new THREE.BoxGeometry(0.36, curtainH, 0.06, 2, 5, 1));
    curtainGeo.translate(0, -curtainH * 0.5, 0);
    const curtains: { mesh: THREE.Object3D; phase: number; side: number }[] = [];
    for (const side of [-1, 1]) {
      const cMesh = new THREE.Mesh(curtainGeo, curtainMat);
      cMesh.position.set(
        hasWindowOpening.x + side * (hasWindowOpening.w * 0.5 + 0.12),
        botH + hasWindowOpening.h + 0.12,
        wallZ + 0.24
      );
      cMesh.name = side < 0 ? 'window_curtain_l' : 'window_curtain_r';
      group.add(cMesh);
      curtains.push({ mesh: cMesh, phase: side < 0 ? 0.2 : 1.75, side });
    }
    group.userData.curtainMeshes = curtains;
  } else {
    const backWall = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(width, height, 0.3)), wallMat);
    backWall.position.set(0, height / 2, wallZ);
    backWall.receiveShadow = true;
    group.add(backWall);
  }

  // Baseboard plinth
  const baseBoard = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(width, 0.22, 0.14)), ribMat);
  baseBoard.position.set(0, 0.11, wallZ + 0.18);
  group.add(baseBoard);

  // Structural Columns / Tunnel Vault Ribs
  for (let x = -12.5; x <= 12.5; x += 5) {
    if (hasWindowOpening && Math.abs(x - hasWindowOpening.x) < hasWindowOpening.w * 0.55) continue;
    const pilaster = new THREE.Mesh(tr.geo(createBeveledBoxGeometry(0.32, height, 0.36, 0.025, 1)), ribMat);
    pilaster.position.set(x, height / 2, wallZ + 0.22);
    pilaster.castShadow = castShadows;
    pilaster.receiveShadow = true;
    group.add(pilaster);

    if (archedRibs) {
      const arch = new THREE.Mesh(tr.geo(new THREE.TorusGeometry(3.2, 0.18, 5, 10, Math.PI)), ribMat);
      arch.rotation.y = Math.PI / 2;
      arch.position.set(x, height - 1.6, -0.35);
      group.add(arch);
    } else {
      const beam = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.28, 0.24, depth)), ribMat);
      beam.position.set(x, height - 0.15, -0.4);
      group.add(beam);
    }
  }

  // Optional Portal Doorways on Left / Right edges
  const buildDoorway = (xPos: number) => {
    const frame = new THREE.Group();
    frame.position.set(xPos, 0, -1.65);
    const jambGeo = tr.geo(createBeveledBoxGeometry(0.16, 2.55, 0.32, 0.018, 1));
    const lJamb = new THREE.Mesh(jambGeo, ribMat);
    lJamb.position.set(-0.62, 1.275, 0);
    frame.add(lJamb);
    const rJamb = new THREE.Mesh(jambGeo, ribMat);
    rJamb.position.set(0.62, 1.275, 0);
    frame.add(rJamb);
    const lintel = new THREE.Mesh(tr.geo(createBeveledBoxGeometry(1.44, 0.2, 0.36, 0.022, 1)), ribMat);
    lintel.position.set(0, 2.6, 0);
    frame.add(lintel);

    const ajarPanel = new THREE.Mesh(tr.geo(createBeveledBoxGeometry(1.1, 2.45, 0.08, 0.014, 1)), mats.oldTimber);
    ajarPanel.position.set(xPos < 0 ? -0.15 : 0.15, 1.225, -0.18);
    ajarPanel.rotation.y = xPos < 0 ? 0.32 : -0.32;
    frame.add(ajarPanel);

    // Brass handle & weathered kickplate on ajar door for immediate exit readability
    const handle = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.022, 0.022, 0.1, 6)), mats.brass);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(xPos < 0 ? 0.38 : -0.38, -0.06, 0.06);
    ajarPanel.add(handle);

    const kickPlate = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.98, 0.22, 0.09)), mats.rustedMetal);
    kickPlate.position.set(0, -1.06, 0.01);
    ajarPanel.add(kickPlate);

    // Diegetic warm threshold light spill & ajar corridor sliver (zero extra PointLights)
    const thresholdMat = tr.mat(
      new THREE.MeshBasicMaterial({
        color: 0xf2cb7e,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      })
    );
    const thresholdGeo = tr.geo(new THREE.PlaneGeometry(1.16, 0.36));
    thresholdGeo.rotateX(-Math.PI / 2);
    const threshold = new THREE.Mesh(thresholdGeo, thresholdMat);
    threshold.position.set(0, 0.019, 0.22);
    threshold.name = xPos < 0 ? 'exit_threshold_l' : 'exit_threshold_r';
    frame.add(threshold);

    const thresholdHaloMat = tr.mat(
      new THREE.MeshBasicMaterial({
        color: 0xf2cb7e,
        transparent: true,
        opacity: 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const thresholdHaloGeo = tr.geo(new THREE.PlaneGeometry(1.9, 0.92));
    thresholdHaloGeo.rotateX(-Math.PI / 2);
    const thresholdHalo = new THREE.Mesh(thresholdHaloGeo, thresholdHaloMat);
    thresholdHalo.position.set(0, 0.016, 0.42);
    frame.add(thresholdHalo);

    // Subtle vertical light sliver inside the ajar frame gap
    const sliverMat = tr.mat(
      new THREE.MeshBasicMaterial({
        color: 0xf2cb7e,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      })
    );
    const sliver = new THREE.Mesh(tr.geo(new THREE.PlaneGeometry(0.11, 2.38)), sliverMat);
    sliver.position.set(xPos < 0 ? 0.34 : -0.34, 1.22, -0.05);
    frame.add(sliver);

    const exitSignMat = tr.mat(new THREE.MeshBasicMaterial({ color: 0x7ae6db }));
    const exitSign = new THREE.Mesh(tr.geo(createBeveledBoxGeometry(0.36, 0.11, 0.06, 0.008, 1)), mats.paintedSteelDark);
    exitSign.position.set(0, 2.86, 0.08);
    frame.add(exitSign);
    const exitSignFace = new THREE.Mesh(tr.geo(new THREE.PlaneGeometry(0.28, 0.055)), exitSignMat);
    exitSignFace.position.set(0, 2.86, 0.115);
    frame.add(exitSignFace);

    group.add(frame);
  };

  if (exitLeft) buildDoorway(-12.5);
  if (exitRight) buildDoorway(12.5);

  return group;
}

/**
 * Restrained ambient motion for interior curtains/drapes in window drafts.
 * Zero GC allocations — safe to call every render frame.
 */
export function updateInteriorAmbientMotion(
  root: THREE.Object3D,
  timeSec: number,
  reducedMotion: boolean
): void {
  if (reducedMotion) return;
  root.traverse((obj) => {
    const list = obj.userData?.curtainMeshes as
      | { mesh: THREE.Object3D; phase: number; side: number }[]
      | undefined;
    if (!list) return;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      const gust = Math.sin(timeSec * 0.72 + c.phase) * 0.055 + Math.sin(timeSec * 1.48 + c.phase) * 0.022;
      c.mesh.rotation.x = 0.03 + gust * 0.65;
      c.mesh.rotation.z = c.side * 0.02 + gust * 0.35;
    }
  });
}

/**
 * Multi-part wooden/steel desk + optional banker lamp & chair (7 primitives).
 */
export function buildDeskGroup3D(
  tr: SceneBuilderTracker,
  mats: NoirMaterialLibrary,
  castShadow: boolean,
  options: { woodMat?: THREE.Material; hasLamp?: boolean; lampColor?: number } = {}
): THREE.Group {
  const g = new THREE.Group();
  const topMat = options.woodMat ?? mats.warmTimber;

  const top = new THREE.Mesh(tr.geo(createBeveledBoxGeometry(2.35, 0.1, 1.05, 0.018, 1)), topMat);
  top.position.set(0, 0.78, 0);
  top.castShadow = castShadow;
  top.receiveShadow = true;
  g.add(top);

  const pedGeo = tr.geo(createBeveledBoxGeometry(0.55, 0.74, 0.92, 0.02, 1));
  const pedL = new THREE.Mesh(pedGeo, mats.oldTimber);
  pedL.position.set(-0.82, 0.37, 0);
  pedL.castShadow = castShadow;
  pedL.receiveShadow = true;
  g.add(pedL);

  const pedR = new THREE.Mesh(pedGeo, mats.oldTimber);
  pedR.position.set(0.82, 0.37, 0);
  pedR.castShadow = castShadow;
  pedR.receiveShadow = true;
  g.add(pedR);

  const pullGeo = tr.geo(new THREE.BoxGeometry(0.16, 0.028, 0.035));
  for (const px of [-0.82, 0.82]) {
    for (const py of [0.24, 0.52]) {
      const pull = new THREE.Mesh(pullGeo, mats.brass);
      pull.position.set(px, py, 0.475);
      g.add(pull);
    }
  }

  // Center apron pencil drawer + brass knob & modesty panel for crisp low-poly furniture read
  const centerDrawer = new THREE.Mesh(
    tr.geo(createBeveledBoxGeometry(1.04, 0.14, 0.72, 0.012, 1)),
    mats.oldTimber
  );
  centerDrawer.position.set(0, 0.67, 0.06);
  g.add(centerDrawer);
  const centerKnob = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.022, 0.022, 0.032, 6)), mats.brass);
  centerKnob.rotation.x = Math.PI / 2;
  centerKnob.position.set(0, 0.67, 0.435);
  g.add(centerKnob);

  // Grounded under-desk contact shadow slab keeps furniture anchored on hardwood & concrete
  const deskAoMat = tr.mat(
    new THREE.MeshBasicMaterial({
      color: 0x030508,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    })
  );
  const deskAoGeo = tr.geo(new THREE.PlaneGeometry(2.55, 1.24));
  deskAoGeo.rotateX(-Math.PI / 2);
  const deskAo = new THREE.Mesh(deskAoGeo, deskAoMat);
  deskAo.position.set(0, 0.012, 0.02);
  g.add(deskAo);

  // Storytelling desk clutter: blotter pad, dossier folder stack & ceramic coffee mug
  const blotter = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.92, 0.016, 0.56)), mats.leather);
  blotter.position.set(0.08, 0.836, 0.08);
  g.add(blotter);

  const fileA = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.32, 0.026, 0.42)), mats.paper);
  fileA.position.set(0.72, 0.844, 0.06);
  fileA.rotation.y = -0.14;
  g.add(fileA);
  const fileB = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.3, 0.022, 0.4)), mats.paper);
  fileB.position.set(0.74, 0.868, 0.04);
  fileB.rotation.y = 0.08;
  g.add(fileB);

  const mug = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.048, 0.044, 0.095, 7)), mats.paper);
  mug.position.set(-0.42, 0.878, 0.24);
  g.add(mug);

  if (options.hasLamp) {
    const base = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.11, 0.14, 0.05, 7)), mats.brass);
    base.position.set(-0.78, 0.85, -0.25);
    g.add(base);
    const stem = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.02, 0.025, 0.36, 5)), mats.brass);
    stem.position.set(-0.78, 1.04, -0.25);
    g.add(stem);
    const shade = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.18, 0.14, 6)), mats.eraAccent);
    shade.position.set(-0.72, 1.24, -0.2);
    shade.rotation.z = -0.25;
    g.add(shade);
    const lampHex = options.lampColor ?? 0xffe4a3;
    const bulbMat = tr.mat(new THREE.MeshBasicMaterial({ color: lampHex }));
    const bulb = new THREE.Mesh(tr.geo(new THREE.SphereGeometry(0.045, 6, 5)), bulbMat);
    bulb.position.set(-0.72, 1.18, -0.2);
    g.add(bulb);

    // Subtle tabletop warm glow pool beneath the banker lamp (zero extra PointLights)
    const desktopGlowMat = tr.mat(
      new THREE.MeshBasicMaterial({
        color: lampHex,
        transparent: true,
        opacity: 0.2,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const desktopGlowGeo = tr.geo(new THREE.CircleGeometry(0.62, 14));
    desktopGlowGeo.rotateX(-Math.PI / 2);
    const desktopGlow = new THREE.Mesh(desktopGlowGeo, desktopGlowMat);
    desktopGlow.position.set(-0.62, 0.835, -0.05);
    g.add(desktopGlow);
  }

  return g;
}

/**
 * Analog Cassette / Reel-to-Reel Tape Deck or Oscilloscope Unit (5-7 primitives).
 */
export function buildInstrumentUnit3D(
  tr: SceneBuilderTracker,
  mats: NoirMaterialLibrary,
  kind: 'oscilloscope' | 'tape_reel' | 'arcade_cab' | 'xray_box' | 'console',
  year: YearKey,
  castShadow: boolean
): THREE.Group {
  const g = new THREE.Group();

  if (kind === 'arcade_cab') {
    const body = new THREE.Mesh(tr.geo(createBeveledBoxGeometry(0.86, 1.92, 0.82, 0.028, 1)), mats.paintedSteelDark);
    body.position.y = 0.96;
    body.castShadow = castShadow;
    body.receiveShadow = true;
    g.add(body);

    const sideStripMat = tr.mat(
      new THREE.MeshBasicMaterial({ color: year === 1986 ? 0xeab867 : 0x70d6d1 })
    );
    const marquee = new THREE.Mesh(tr.geo(createBeveledBoxGeometry(0.82, 0.22, 0.1, 0.014, 1)), sideStripMat);
    marquee.position.set(0, 1.76, 0.39);
    g.add(marquee);

    const screen = new THREE.Mesh(tr.geo(new THREE.PlaneGeometry(0.68, 0.52)), mats.crtGlow);
    screen.name = 'arcade_screen';
    screen.position.set(0, 1.32, 0.425);
    screen.rotation.x = -0.22;
    g.add(screen);

    const deck = new THREE.Mesh(tr.geo(createBeveledBoxGeometry(0.86, 0.14, 0.34, 0.018, 1)), mats.analogueElectronics);
    deck.position.set(0, 0.96, 0.46);
    deck.rotation.x = 0.2;
    g.add(deck);

    const stick = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.015, 0.015, 0.11, 5)), mats.brass);
    stick.position.set(-0.18, 1.06, 0.52);
    g.add(stick);

    const ballTopMat = tr.mat(new THREE.MeshBasicMaterial({ color: 0xf2cb7e }));
    const ballTop = new THREE.Mesh(tr.geo(new THREE.SphereGeometry(0.032, 7, 6)), ballTopMat);
    ballTop.position.set(-0.18, 1.125, 0.52);
    g.add(ballTop);

    const btnCyanMat = tr.mat(new THREE.MeshBasicMaterial({ color: 0x7ae6db }));
    [
      [0.06, 1.03, 0.5, btnCyanMat],
      [0.16, 1.045, 0.48, ballTopMat],
      [0.24, 1.02, 0.52, btnCyanMat],
    ].forEach(([bx, by, bz, bm]) => {
      const btn = new THREE.Mesh(
        tr.geo(new THREE.CylinderGeometry(0.024, 0.024, 0.02, 6)),
        bm as THREE.Material
      );
      btn.position.set(bx as number, by as number, bz as number);
      btn.rotation.x = 0.2;
      g.add(btn);
    });

    const coinDoor = new THREE.Mesh(
      tr.geo(createBeveledBoxGeometry(0.38, 0.44, 0.04, 0.008, 1)),
      mats.paintedSteelDark
    );
    coinDoor.position.set(0, 0.52, 0.425);
    g.add(coinDoor);
    const coinSlotMat = tr.mat(new THREE.MeshBasicMaterial({ color: 0xeab867 }));
    [-0.08, 0.08].forEach((cx) => {
      const slot = new THREE.Mesh(tr.geo(new THREE.PlaneGeometry(0.042, 0.065)), coinSlotMat);
      slot.position.set(cx, 0.58, 0.448);
      g.add(slot);
    });

    const cabAoMat = tr.mat(
      new THREE.MeshBasicMaterial({
        color: 0x030508,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      })
    );
    const cabAoGeo = tr.geo(new THREE.PlaneGeometry(1.12, 1.06));
    cabAoGeo.rotateX(-Math.PI / 2);
    const cabAo = new THREE.Mesh(cabAoGeo, cabAoMat);
    cabAo.position.set(0, 0.012, 0.04);
    g.add(cabAo);

    return g;
  }

  if (kind === 'tape_reel') {
    const chassis = new THREE.Mesh(tr.geo(createBeveledBoxGeometry(1.1, 0.72, 0.52, 0.022, 1)), mats.analogueElectronics);
    chassis.position.y = 0.36;
    chassis.castShadow = castShadow;
    chassis.receiveShadow = true;
    g.add(chassis);

    const reelGeo = tr.geo(new THREE.CylinderGeometry(0.18, 0.18, 0.05, 8));
    const lReel = new THREE.Mesh(reelGeo, mats.brass);
    lReel.name = 'reel_l';
    lReel.rotation.x = Math.PI / 2;
    lReel.position.set(-0.26, 0.48, 0.28);
    g.add(lReel);
    const rReel = new THREE.Mesh(reelGeo, mats.brass);
    rReel.name = 'reel_r';
    rReel.rotation.x = Math.PI / 2;
    rReel.position.set(0.26, 0.48, 0.28);
    g.add(rReel);

    const meter = new THREE.Mesh(tr.geo(new THREE.PlaneGeometry(0.32, 0.12)), mats.crtGlow);
    meter.position.set(0, 0.18, 0.265);
    g.add(meter);
    return g;
  }

  if (kind === 'xray_box') {
    const frame = new THREE.Mesh(tr.geo(createBeveledBoxGeometry(1.25, 0.88, 0.16, 0.02, 1)), mats.paintedSteelDark);
    frame.position.y = 0.44;
    frame.castShadow = castShadow;
    g.add(frame);
    const screenMat = tr.mat(new THREE.MeshBasicMaterial({ color: 0xc2e6e4 }));
    const screen = new THREE.Mesh(tr.geo(new THREE.PlaneGeometry(1.08, 0.7)), screenMat);
    screen.name = 'xray_screen';
    screen.position.set(0, 0.44, 0.085);
    g.add(screen);
    const skullSilhouette = new THREE.Mesh(tr.geo(new THREE.DodecahedronGeometry(0.14, 0)), mats.analogueElectronics);
    skullSilhouette.scale.set(0.9, 1.15, 0.12);
    skullSilhouette.position.set(-0.2, 0.46, 0.095);
    g.add(skullSilhouette);
    return g;
  }

  if (kind === 'console') {
    const desk = new THREE.Mesh(tr.geo(createBeveledBoxGeometry(2.6, 0.92, 1.05, 0.03, 1)), mats.paintedSteelDark);
    desk.position.y = 0.46;
    desk.castShadow = castShadow;
    desk.receiveShadow = true;
    g.add(desk);

    const hood = new THREE.Mesh(tr.geo(createBeveledBoxGeometry(2.3, 0.65, 0.65, 0.028, 1)), mats.analogueElectronics);
    hood.position.set(0, 1.22, -0.15);
    hood.castShadow = castShadow;
    g.add(hood);

    const monL = new THREE.Mesh(tr.geo(new THREE.PlaneGeometry(0.76, 0.48)), mats.crtGlow);
    monL.position.set(-0.58, 1.24, 0.185);
    g.add(monL);

    const monR = new THREE.Mesh(tr.geo(new THREE.PlaneGeometry(0.76, 0.48)), mats.crtGlow);
    monR.position.set(0.58, 1.24, 0.185);
    g.add(monR);

    // Status LED bank & toggle row across console edge
    const ledMatA = tr.mat(new THREE.MeshBasicMaterial({ color: 0xeab867 }));
    const ledMatB = tr.mat(new THREE.MeshBasicMaterial({ color: 0x70d6d1 }));
    for (let li = 0; li < 4; li++) {
      const led = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.05, 0.026, 0.02)), li % 2 === 0 ? ledMatA : ledMatB);
      led.position.set(-0.45 + li * 0.3, 0.94, 0.49);
      g.add(led);
    }
    return g;
  }

  // Default: Oscilloscope unit
  const box = new THREE.Mesh(tr.geo(createBeveledBoxGeometry(0.68, 0.48, 0.56, 0.02, 1)), mats.analogueElectronics);
  box.position.y = 0.24;
  box.castShadow = castShadow;
  box.receiveShadow = true;
  g.add(box);
  const crt = new THREE.Mesh(tr.geo(new THREE.PlaneGeometry(0.34, 0.26)), mats.crtGlow);
  crt.position.set(-0.1, 0.26, 0.285);
  g.add(crt);
  const powerLed = new THREE.Mesh(
    tr.geo(new THREE.BoxGeometry(0.035, 0.025, 0.02)),
    tr.mat(new THREE.MeshBasicMaterial({ color: 0xeab867 }))
  );
  powerLed.position.set(-0.24, 0.09, 0.285);
  g.add(powerLed);
  const knobGeo = tr.geo(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 6));
  for (let k = 0; k < 3; k++) {
    const knob = new THREE.Mesh(knobGeo, mats.brass);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(0.2, 0.34 - k * 0.1, 0.295);
    g.add(knob);
  }
  return g;
}

/**
 * Heavy Industrial Electrical Breaker Cabinet / Transformer Rack (8 primitives).
 */
export function buildBreakerRack3D(
  tr: SceneBuilderTracker,
  mats: NoirMaterialLibrary,
  castShadow: boolean
): THREE.Group {
  const g = new THREE.Group();
  const cabinet = new THREE.Mesh(tr.geo(createBeveledBoxGeometry(1.45, 2.35, 0.78, 0.028, 1)), mats.paintedSteelDark);
  cabinet.position.y = 1.175;
  cabinet.castShadow = castShadow;
  cabinet.receiveShadow = true;
  g.add(cabinet);

  const doorLGeo = tr.geo(createBeveledBoxGeometry(0.64, 2.05, 0.06, 0.012, 1));
  doorLGeo.translate(0.32, 0, 0);
  const doorL = new THREE.Mesh(doorLGeo, mats.rustedMetal);
  doorL.name = 'breaker_door_l';
  doorL.position.set(-0.66, 1.18, 0.4);
  g.add(doorL);

  const doorRGeo = tr.geo(createBeveledBoxGeometry(0.64, 2.05, 0.06, 0.012, 1));
  doorRGeo.translate(-0.32, 0, 0);
  const doorR = new THREE.Mesh(doorRGeo, mats.rustedMetal);
  doorR.name = 'breaker_door_r';
  doorR.position.set(0.66, 1.18, 0.4);
  g.add(doorR);

  // Brass Warning Plate swings with right door + recessed louver vents + Ceramic Insulators on top
  const plate = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.38, 0.22, 0.04)), mats.brass);
  plate.position.set(-0.32, 0.3, 0.04);
  doorR.add(plate);

  const louverGeo = tr.geo(new THREE.BoxGeometry(0.42, 0.032, 0.028));
  for (let lv = 0; lv < 3; lv++) {
    const lvL = new THREE.Mesh(louverGeo, mats.paintedSteelDark);
    lvL.position.set(0.32, -0.58 + lv * 0.09, 0.04);
    doorL.add(lvL);
  }
  const ledAmber = new THREE.Mesh(
    tr.geo(new THREE.BoxGeometry(0.045, 0.045, 0.028)),
    tr.mat(new THREE.MeshBasicMaterial({ color: 0xeab867 }))
  );
  ledAmber.position.set(0.26, 0.56, 0.042);
  doorL.add(ledAmber);

  for (let i = -1; i <= 1; i++) {
    const ins = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.06, 0.09, 0.38, 6)), mats.glass);
    ins.position.set(i * 0.42, 2.54, 0);
    g.add(ins);
  }
  return g;
}

/**
 * Steel Archive Shelving / Heavy Timber Worktable / Copper Coil / Origin Gyroscope.
 */
export function buildArchiveShelving3D(
  tr: SceneBuilderTracker,
  mats: NoirMaterialLibrary,
  castShadow: boolean
): THREE.Group {
  const g = new THREE.Group();
  const postGeo = tr.geo(createBeveledBoxGeometry(0.085, 2.6, 0.085, 0.012, 1));
  [
    [-0.95, -0.32],
    [0.95, -0.32],
    [-0.95, 0.32],
    [0.95, 0.32],
  ].forEach(([px, pz]) => {
    const p = new THREE.Mesh(postGeo, mats.paintedSteelDark);
    p.position.set(px, 1.3, pz);
    p.castShadow = castShadow;
    g.add(p);
  });

  const shelfGeo = tr.geo(createBeveledBoxGeometry(1.96, 0.062, 0.72, 0.01, 1));
  const labelGeo = tr.geo(new THREE.BoxGeometry(0.14, 0.055, 0.015));
  let boxIdx = 0;
  for (let y = 0.45; y <= 2.25; y += 0.6) {
    const sh = new THREE.Mesh(shelfGeo, mats.paintedSteelDark);
    sh.position.set(0, y, 0);
    sh.receiveShadow = true;
    g.add(sh);
    // File boxes on shelf with subtle weathering stagger & brass index label plates
    for (let bx = -0.65; bx <= 0.65; bx += 0.44) {
      boxIdx += 1;
      const hVar = 0.34 + ((boxIdx * 17) % 7) * 0.014;
      const tilt = Math.sin(boxIdx * 2.1) * 0.055;
      const zShift = Math.cos(boxIdx * 1.4) * 0.032;
      const box = new THREE.Mesh(
        tr.geo(createBeveledBoxGeometry(0.32, hVar, 0.48, 0.01, 1)),
        mats.paper
      );
      box.position.set(bx, y + hVar * 0.5 + 0.03, 0.02 + zShift);
      box.rotation.y = tilt;
      g.add(box);
      const label = new THREE.Mesh(labelGeo, mats.brass);
      label.position.set(0, 0.03, 0.242);
      box.add(label);
    }
  }
  return g;
}

export function buildStoneHearth3D(
  tr: SceneBuilderTracker,
  mats: NoirMaterialLibrary,
  castShadow: boolean
): THREE.Group {
  const g = new THREE.Group();
  const mantle = new THREE.Mesh(tr.geo(createBeveledBoxGeometry(2.6, 0.22, 0.88, 0.024, 1)), mats.warmTimber);
  mantle.position.set(0, 1.56, 0);
  mantle.castShadow = castShadow;
  mantle.receiveShadow = true;
  g.add(mantle);

  const surround = new THREE.Mesh(tr.geo(createBeveledBoxGeometry(2.35, 1.48, 0.72, 0.028, 1)), mats.brick);
  surround.position.set(0, 0.74, -0.06);
  surround.castShadow = castShadow;
  surround.receiveShadow = true;
  g.add(surround);

  const firebox = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.35, 0.92, 0.56)), mats.leather);
  firebox.position.set(0, 0.46, 0.08);
  g.add(firebox);

  const emberMat = tr.mat(
    new THREE.MeshBasicMaterial({ color: 0x8b3a1f, transparent: true, opacity: 0.42 })
  );
  const embers = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.84, 0.08, 0.3)), emberMat);
  embers.name = 'hearth_embers';
  embers.position.set(0, 0.08, 0.16);
  g.add(embers);

  const chimney = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.65, 2.4, 0.64)), mats.brick);
  chimney.position.set(0, 2.85, -0.1);
  g.add(chimney);
  return g;
}

export function buildCopperCoilBench3D(
  tr: SceneBuilderTracker,
  mats: NoirMaterialLibrary,
  castShadow: boolean
): THREE.Group {
  const g = buildDeskGroup3D(tr, mats, castShadow, { woodMat: mats.oldTimber, hasLamp: true, lampColor: 0xffd085 });

  // Wound Copper Resonance Bobbin
  const bobbin = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.24, 0.24, 0.48, 10)), mats.copperWire);
  bobbin.position.set(0.2, 1.12, 0.04);
  bobbin.castShadow = castShadow;
  g.add(bobbin);

  const topCap = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 8)), mats.oldTimber);
  topCap.position.set(0.2, 1.38, 0.04);
  g.add(topCap);

  const botCap = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 8)), mats.oldTimber);
  botCap.position.set(0.2, 0.86, 0.04);
  g.add(botCap);

  return g;
}

export function buildOriginGyroscope3D(
  tr: SceneBuilderTracker,
  mats: NoirMaterialLibrary,
  castShadow: boolean
): { group: THREE.Group; ringA: THREE.Mesh; ringB: THREE.Mesh; ringC: THREE.Mesh; core: THREE.Mesh } {
  const group = new THREE.Group();

  const plinth = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(1.15, 1.35, 0.38, 8)), mats.weatheredConcrete);
  plinth.position.y = 0.19;
  plinth.receiveShadow = true;
  group.add(plinth);

  const ringA = new THREE.Mesh(tr.geo(new THREE.TorusGeometry(1.28, 0.065, 6, 18)), mats.brass);
  ringA.position.y = 1.95;
  ringA.castShadow = castShadow;
  group.add(ringA);

  const ringB = new THREE.Mesh(tr.geo(new THREE.TorusGeometry(1.02, 0.055, 6, 16)), mats.copperWire);
  ringB.position.y = 1.95;
  ringB.rotation.x = 0.7;
  group.add(ringB);

  const ringC = new THREE.Mesh(tr.geo(new THREE.TorusGeometry(0.74, 0.045, 6, 14)), mats.brass);
  ringC.position.y = 1.95;
  ringC.rotation.y = 0.8;
  group.add(ringC);

  const core = new THREE.Mesh(tr.geo(new THREE.OctahedronGeometry(0.34, 0)), mats.temporalCorruption);
  core.position.y = 1.95;
  group.add(core);

  return { group, ringA, ringB, ringC, core };
}

export function buildBulkheadDoor3D(
  tr: SceneBuilderTracker,
  mats: NoirMaterialLibrary,
  castShadow: boolean,
  withVioletSeam = true
): THREE.Group {
  const g = new THREE.Group();

  const ring = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(1.42, 1.42, 0.28, 10)), mats.rustedMetal);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.52;
  ring.castShadow = castShadow;
  g.add(ring);

  const plate = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(1.22, 1.22, 0.34, 10)), mats.paintedSteelDark);
  plate.rotation.x = Math.PI / 2;
  plate.position.y = 1.52;
  g.add(plate);

  const wheel = new THREE.Mesh(tr.geo(new THREE.TorusGeometry(0.34, 0.045, 6, 10)), mats.brass);
  wheel.name = 'bulkhead_wheel';
  wheel.position.set(0, 1.52, 0.22);
  g.add(wheel);

  if (withVioletSeam) {
    const seam = new THREE.Mesh(tr.geo(new THREE.TorusGeometry(1.26, 0.022, 5, 16)), mats.temporalCorruption);
    seam.position.set(0, 1.52, 0.16);
    g.add(seam);
  }
  return g;
}
