import * as THREE from 'three';
import type { YearKey } from '../../../types/game';
import type { NoirMaterialLibrary } from '../materials/noirMaterials';
import type { ProceduralAsset3D } from '../equipment/investigationEquipment3D';

export class SceneBuilderTracker {
  geos: THREE.BufferGeometry[] = [];
  mats: THREE.Material[] = [];
  assets: ProceduralAsset3D[] = [];

  geo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  mat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  asset<T extends ProceduralAsset3D>(a: T): T {
    this.assets.push(a);
    return a;
  }

  dispose(): void {
    this.assets.forEach((a) => a.dispose());
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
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
    const sill = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(hasWindowOpening.w + 0.24, 0.1, 0.38)), ribMat);
    sill.position.set(hasWindowOpening.x, botH, wallZ + 0.04);
    group.add(sill);

    const glassPane = new THREE.Mesh(tr.geo(new THREE.PlaneGeometry(hasWindowOpening.w, hasWindowOpening.h)), mats.glass);
    glassPane.position.set(hasWindowOpening.x, botH + hasWindowOpening.h / 2, wallZ);
    group.add(glassPane);

    const mullionV = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.08, hasWindowOpening.h, 0.14)), ribMat);
    mullionV.position.set(hasWindowOpening.x, botH + hasWindowOpening.h / 2, wallZ + 0.03);
    group.add(mullionV);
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
    const pilaster = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.32, height, 0.36)), ribMat);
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
    const jambGeo = tr.geo(new THREE.BoxGeometry(0.16, 2.55, 0.32));
    const lJamb = new THREE.Mesh(jambGeo, ribMat);
    lJamb.position.set(-0.62, 1.275, 0);
    frame.add(lJamb);
    const rJamb = new THREE.Mesh(jambGeo, ribMat);
    rJamb.position.set(0.62, 1.275, 0);
    frame.add(rJamb);
    const lintel = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.44, 0.2, 0.36)), ribMat);
    lintel.position.set(0, 2.6, 0);
    frame.add(lintel);

    const ajarPanel = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.1, 2.45, 0.08)), mats.oldTimber);
    ajarPanel.position.set(xPos < 0 ? -0.15 : 0.15, 1.225, -0.18);
    ajarPanel.rotation.y = xPos < 0 ? 0.32 : -0.32;
    frame.add(ajarPanel);
    group.add(frame);
  };

  if (exitLeft) buildDoorway(-12.5);
  if (exitRight) buildDoorway(12.5);

  return group;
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

  const top = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(2.35, 0.1, 1.05)), topMat);
  top.position.set(0, 0.78, 0);
  top.castShadow = castShadow;
  top.receiveShadow = true;
  g.add(top);

  const pedGeo = tr.geo(new THREE.BoxGeometry(0.55, 0.74, 0.92));
  const pedL = new THREE.Mesh(pedGeo, mats.oldTimber);
  pedL.position.set(-0.82, 0.37, 0);
  pedL.castShadow = castShadow;
  g.add(pedL);

  const pedR = new THREE.Mesh(pedGeo, mats.oldTimber);
  pedR.position.set(0.82, 0.37, 0);
  pedR.castShadow = castShadow;
  g.add(pedR);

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
    const bulbMat = tr.mat(new THREE.MeshBasicMaterial({ color: options.lampColor ?? 0xffe4a3 }));
    const bulb = new THREE.Mesh(tr.geo(new THREE.SphereGeometry(0.045, 6, 5)), bulbMat);
    bulb.position.set(-0.72, 1.18, -0.2);
    g.add(bulb);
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
    const body = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.86, 1.92, 0.82)), mats.paintedSteelDark);
    body.position.y = 0.96;
    body.castShadow = castShadow;
    body.receiveShadow = true;
    g.add(body);

    const sideStripMat = tr.mat(
      new THREE.MeshBasicMaterial({ color: year === 1986 ? 0xeab867 : 0x70d6d1 })
    );
    const marquee = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.82, 0.22, 0.1)), sideStripMat);
    marquee.position.set(0, 1.76, 0.39);
    g.add(marquee);

    const screen = new THREE.Mesh(tr.geo(new THREE.PlaneGeometry(0.68, 0.52)), mats.crtGlow);
    screen.name = 'arcade_screen';
    screen.position.set(0, 1.32, 0.425);
    screen.rotation.x = -0.22;
    g.add(screen);

    const deck = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.86, 0.14, 0.34)), mats.analogueElectronics);
    deck.position.set(0, 0.96, 0.46);
    deck.rotation.x = 0.2;
    g.add(deck);

    const stick = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.015, 0.015, 0.11, 5)), mats.brass);
    stick.position.set(-0.18, 1.06, 0.52);
    g.add(stick);
    return g;
  }

  if (kind === 'tape_reel') {
    const chassis = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.1, 0.72, 0.52)), mats.analogueElectronics);
    chassis.position.y = 0.36;
    chassis.castShadow = castShadow;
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
    const frame = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.25, 0.88, 0.16)), mats.paintedSteelDark);
    frame.position.y = 0.44;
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
    const desk = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(2.6, 0.92, 1.05)), mats.paintedSteelDark);
    desk.position.y = 0.46;
    desk.castShadow = castShadow;
    g.add(desk);

    const hood = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(2.3, 0.65, 0.65)), mats.analogueElectronics);
    hood.position.set(0, 1.22, -0.15);
    g.add(hood);

    const monL = new THREE.Mesh(tr.geo(new THREE.PlaneGeometry(0.76, 0.48)), mats.crtGlow);
    monL.position.set(-0.58, 1.24, 0.185);
    g.add(monL);

    const monR = new THREE.Mesh(tr.geo(new THREE.PlaneGeometry(0.76, 0.48)), mats.crtGlow);
    monR.position.set(0.58, 1.24, 0.185);
    g.add(monR);
    return g;
  }

  // Default: Oscilloscope unit
  const box = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.68, 0.48, 0.56)), mats.analogueElectronics);
  box.position.y = 0.24;
  box.castShadow = castShadow;
  g.add(box);
  const crt = new THREE.Mesh(tr.geo(new THREE.PlaneGeometry(0.34, 0.26)), mats.crtGlow);
  crt.position.set(-0.1, 0.26, 0.285);
  g.add(crt);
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
  const cabinet = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.45, 2.35, 0.78)), mats.paintedSteelDark);
  cabinet.position.y = 1.175;
  cabinet.castShadow = castShadow;
  cabinet.receiveShadow = true;
  g.add(cabinet);

  const doorLGeo = tr.geo(new THREE.BoxGeometry(0.64, 2.05, 0.06));
  doorLGeo.translate(0.32, 0, 0);
  const doorL = new THREE.Mesh(doorLGeo, mats.rustedMetal);
  doorL.name = 'breaker_door_l';
  doorL.position.set(-0.66, 1.18, 0.4);
  g.add(doorL);

  const doorRGeo = tr.geo(new THREE.BoxGeometry(0.64, 2.05, 0.06));
  doorRGeo.translate(-0.32, 0, 0);
  const doorR = new THREE.Mesh(doorRGeo, mats.rustedMetal);
  doorR.name = 'breaker_door_r';
  doorR.position.set(0.66, 1.18, 0.4);
  g.add(doorR);

  // Brass Warning Plate swings with right door + Ceramic Insulators on top
  const plate = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.38, 0.22, 0.04)), mats.brass);
  plate.position.set(-0.32, 0.3, 0.04);
  doorR.add(plate);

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
  const postGeo = tr.geo(new THREE.BoxGeometry(0.08, 2.6, 0.08));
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

  const shelfGeo = tr.geo(new THREE.BoxGeometry(1.96, 0.06, 0.72));
  for (let y = 0.45; y <= 2.25; y += 0.6) {
    const sh = new THREE.Mesh(shelfGeo, mats.paintedSteelDark);
    sh.position.set(0, y, 0);
    sh.receiveShadow = true;
    g.add(sh);
    // File boxes on shelf
    for (let bx = -0.65; bx <= 0.65; bx += 0.44) {
      const box = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.32, 0.36, 0.48)), mats.paper);
      box.position.set(bx, y + 0.21, 0.02);
      g.add(box);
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
  const mantle = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(2.6, 0.22, 0.88)), mats.warmTimber);
  mantle.position.set(0, 1.56, 0);
  mantle.castShadow = castShadow;
  g.add(mantle);

  const surround = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(2.35, 1.48, 0.72)), mats.brick);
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
