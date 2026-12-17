import * as THREE from 'three';
import type { NoirMaterialLibrary } from '../materials/noirMaterials';

export interface ProceduralAsset3D {
  group: THREE.Group;
  dispose: () => void;
}

function makeDisposalTracker() {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  return {
    trackGeo: <T extends THREE.BufferGeometry>(g: T): T => {
      geos.push(g);
      return g;
    },
    trackMat: <T extends THREE.Material>(m: T): T => {
      mats.push(m);
      return m;
    },
    trackTex: <T extends THREE.Texture>(t: T): T => {
      texs.push(t);
      return t;
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}

export interface PocketRadio3DHandle extends ProceduralAsset3D {
  setState: (freq: number, proximity: number, locked: boolean, bleed: boolean) => void;
  tuningKnob: THREE.Mesh;
}

/**
 * Multi-part 1986 Dead-Band Pocket Radio with anodized shell, slotted speaker grille,
 * analog frequency plate, moving dial needle, rotating tuning knob, switch & whip antenna.
 */
export function buildPocketRadio3D(mats: NoirMaterialLibrary): PocketRadio3DHandle {
  const tr = makeDisposalTracker();
  const group = new THREE.Group();

  // Main faceted shell
  const body = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(1.42, 0.92, 0.44)), mats.analogueElectronics);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Protective brass-accent corner bumper rails
  const railGeo = tr.trackGeo(new THREE.BoxGeometry(1.46, 0.06, 0.48));
  const topRail = new THREE.Mesh(railGeo, mats.paintedSteelDark);
  topRail.position.y = 0.46;
  group.add(topRail);
  const botRail = new THREE.Mesh(railGeo, mats.paintedSteelDark);
  botRail.position.y = -0.46;
  group.add(botRail);

  // Recessed speaker face on left side with 6 louvered grille slats
  const speakerWell = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(0.56, 0.66, 0.04)), mats.leather);
  speakerWell.position.set(-0.36, 0, 0.21);
  group.add(speakerWell);

  for (let i = 0; i < 6; i++) {
    const slat = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(0.5, 0.032, 0.03)), mats.paintedSteelDark);
    slat.position.set(-0.36, -0.22 + i * 0.088, 0.232);
    group.add(slat);
  }

  // Painted dial window canvas texture (86 - 86.6 - 88 - 90 FM)
  const dialCanvas = document.createElement('canvas');
  dialCanvas.width = 256;
  dialCanvas.height = 96;
  const ctx = dialCanvas.getContext('2d')!;
  ctx.fillStyle = '#061215';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#385c62';
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, 248, 88);
  ctx.strokeStyle = '#5ba4a4';
  ctx.beginPath();
  ctx.moveTo(22, 56);
  ctx.lineTo(234, 56);
  ctx.stroke();
  ctx.font = 'bold 18px monospace';
  ['86', '87', '88', '89', '90'].forEach((label, idx) => {
    const x = 22 + idx * 53;
    ctx.fillStyle = idx === 0 ? '#eab867' : '#8eb4bc';
    ctx.fillText(label, x - 10, 36);
    ctx.fillRect(x, 46, 2, 18);
  });
  ctx.fillStyle = '#eab867';
  ctx.font = 'bold 12px monospace';
  ctx.fillText('86.6 DEAD BAND', 56, 78);

  const dialTex = tr.trackTex(new THREE.CanvasTexture(dialCanvas));
  dialTex.colorSpace = THREE.SRGBColorSpace;
  const dialFaceMat = tr.trackMat(
    new THREE.MeshBasicMaterial({ map: dialTex })
  );
  const dialFace = new THREE.Mesh(tr.trackGeo(new THREE.PlaneGeometry(0.64, 0.26)), dialFaceMat);
  dialFace.position.set(0.3, 0.2, 0.226);
  group.add(dialFace);

  // Moving amber needle inside window
  const needleMat = tr.trackMat(new THREE.MeshBasicMaterial({ color: 0xeab867 }));
  const needle = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(0.022, 0.22, 0.015)), needleMat);
  needle.position.set(0.08, 0.2, 0.236);
  group.add(needle);

  // Glass window cover
  const windowGlass = new THREE.Mesh(tr.trackGeo(new THREE.PlaneGeometry(0.66, 0.28)), mats.glass);
  windowGlass.position.set(0.3, 0.2, 0.246);
  group.add(windowGlass);

  // Knurled main tuning knob
  const tuningKnob = new THREE.Mesh(tr.trackGeo(new THREE.CylinderGeometry(0.14, 0.15, 0.09, 10)), mats.paintedSteelDark);
  tuningKnob.rotation.x = Math.PI / 2;
  tuningKnob.position.set(0.3, -0.14, 0.25);
  group.add(tuningKnob);

  const knobMarker = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(0.022, 0.09, 0.02)), mats.brass);
  knobMarker.position.set(0, 0.055, 0.045);
  tuningKnob.add(knobMarker);

  // Secondary band toggle switch + brass volume dial
  const volKnob = new THREE.Mesh(tr.trackGeo(new THREE.CylinderGeometry(0.055, 0.06, 0.065, 8)), mats.brass);
  volKnob.rotation.x = Math.PI / 2;
  volKnob.position.set(0.56, -0.18, 0.24);
  group.add(volKnob);

  const toggleSwitch = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(0.036, 0.065, 0.055)), mats.paintedSteelDark);
  toggleSwitch.position.set(0.04, -0.22, 0.24);
  group.add(toggleSwitch);

  // Carrier LED indicator
  const ledMat = tr.trackMat(new THREE.MeshBasicMaterial({ color: 0x70d6d1 }));
  const led = new THREE.Mesh(tr.trackGeo(new THREE.SphereGeometry(0.028, 6, 6)), ledMat);
  led.position.set(0.56, 0.02, 0.232);
  group.add(led);

  // Telescoping chrome whip antenna + tip bead
  const antennaShaft = new THREE.Mesh(tr.trackGeo(new THREE.CylinderGeometry(0.012, 0.022, 0.95, 6)), mats.paintedSteelBike);
  antennaShaft.position.set(0.6, 0.92, -0.12);
  antennaShaft.rotation.z = -0.06;
  group.add(antennaShaft);

  const antennaTip = new THREE.Mesh(tr.trackGeo(new THREE.SphereGeometry(0.028, 6, 6)), mats.brass);
  antennaTip.position.set(0.63, 1.39, -0.12);
  group.add(antennaTip);

  // Top carry handle bracket
  const handleBar = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(0.62, 0.045, 0.07)), mats.leather);
  handleBar.position.set(-0.2, 0.56, 0);
  group.add(handleBar);

  return {
    group,
    tuningKnob,
    setState: (freq: number, proximity: number, locked: boolean, bleed: boolean) => {
      const t = Math.max(0, Math.min(1, (freq - 86.0) / 4.0));
      needle.position.x = 0.02 + t * 0.56;
      tuningKnob.rotation.y = -t * Math.PI * 2.4;
      ledMat.color.setHex(bleed ? 0xe07b6b : locked ? 0x77c294 : proximity > 0.5 ? 0xeab867 : 0x3b636b);
    },
    dispose: tr.dispose,
  };
}

/**
 * Multi-part 1986 Bicycle (Daniel's bike at River Road): diamond frame, spoked wheels,
 * glowing brass headlamp, warm dynamo cylinder, and masking-tape frame strip.
 */
export function buildDanielBicycle3D(
  mats: NoirMaterialLibrary,
  inspected: boolean
): ProceduralAsset3D {
  const tr = makeDisposalTracker();
  const group = new THREE.Group();

  const rubberMat = tr.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x11151a, roughness: 0.88, metalness: 0.06, flatShading: true })
  );
  const tapeMat = tr.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe2d4b4, roughness: 0.85, metalness: 0.02, flatShading: true })
  );

  const buildWheel = (x: number) => {
    const wg = new THREE.Group();
    wg.position.set(x, 0.34, 0);

    const tire = new THREE.Mesh(tr.trackGeo(new THREE.TorusGeometry(0.32, 0.036, 6, 14)), rubberMat);
    tire.castShadow = true;
    wg.add(tire);

    const rim = new THREE.Mesh(tr.trackGeo(new THREE.TorusGeometry(0.285, 0.015, 5, 14)), mats.paintedSteelBike);
    wg.add(rim);

    const hub = new THREE.Mesh(tr.trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.08, 6)), mats.brass);
    hub.rotation.x = Math.PI / 2;
    wg.add(hub);

    const spokeGeo = tr.trackGeo(new THREE.CylinderGeometry(0.005, 0.005, 0.54, 4));
    for (let s = 0; s < 4; s++) {
      const sp = new THREE.Mesh(spokeGeo, mats.paintedSteelDark);
      sp.rotation.z = (s * Math.PI) / 4;
      wg.add(sp);
    }
    return wg;
  };

  group.add(buildWheel(-0.56));
  group.add(buildWheel(0.56));

  const addTube = (p1: [number, number, number], p2: [number, number, number], r = 0.022, mat: THREE.Material = mats.paintedSteelBike) => {
    const v1 = new THREE.Vector3(...p1);
    const v2 = new THREE.Vector3(...p2);
    const len = v1.distanceTo(v2);
    const cyl = new THREE.Mesh(tr.trackGeo(new THREE.CylinderGeometry(r, r, len, 6)), mat);
    cyl.position.copy(v1).add(v2).multiplyScalar(0.5);
    cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v2.clone().sub(v1).normalize());
    cyl.castShadow = true;
    group.add(cyl);
  };

  // Classic frame tubes
  addTube([-0.56, 0.34, 0], [-0.08, 0.34, 0], 0.018); // chainstay
  addTube([-0.56, 0.34, 0], [-0.14, 0.72, 0], 0.017); // seatstay
  addTube([-0.08, 0.34, 0], [-0.16, 0.78, 0], 0.023); // seat tube
  addTube([-0.14, 0.72, 0], [0.38, 0.74, 0], 0.024); // top tube
  addTube([-0.08, 0.34, 0], [0.38, 0.74, 0], 0.024); // down tube
  addTube([0.36, 0.86, 0], [0.42, 0.64, 0], 0.024); // head tube
  addTube([0.42, 0.64, 0], [0.56, 0.34, 0], 0.02); // fork

  // Masking tape tag "8·6·6" wrapped on top tube
  const tape = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(0.24, 0.055, 0.055)), tapeMat);
  tape.position.set(0.14, 0.73, 0);
  group.add(tape);

  // Leather saddle & handlebars
  const saddle = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(0.2, 0.055, 0.11)), mats.leather);
  saddle.position.set(-0.18, 0.84, 0);
  group.add(saddle);

  addTube([0.36, 0.86, 0], [0.33, 0.94, 0], 0.018);
  const handlebar = new THREE.Mesh(tr.trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.44, 6)), mats.paintedSteelDark);
  handlebar.rotation.x = Math.PI / 2;
  handlebar.position.set(0.33, 0.95, 0);
  group.add(handlebar);

  // Rear-wheel warm dynamo coil
  const dynamo = new THREE.Mesh(
    tr.trackGeo(new THREE.CylinderGeometry(0.038, 0.044, 0.12, 6)),
    inspected ? mats.brass : mats.rustedMetal
  );
  dynamo.position.set(-0.43, 0.46, 0.06);
  dynamo.rotation.z = 0.42;
  group.add(dynamo);

  // Glowing front brass headlamp
  const lampHousing = new THREE.Mesh(tr.trackGeo(new THREE.CylinderGeometry(0.05, 0.04, 0.11, 6)), mats.paintedSteelDark);
  lampHousing.rotation.z = -Math.PI / 2;
  lampHousing.position.set(0.45, 0.86, 0);
  group.add(lampHousing);

  const lampLens = new THREE.Mesh(tr.trackGeo(new THREE.CircleGeometry(0.045, 6)), mats.sodiumBulb);
  lampLens.rotation.y = Math.PI / 2;
  lampLens.position.set(0.506, 0.86, 0);
  group.add(lampLens);

  return { group, dispose: tr.dispose };
}

/**
 * Minted brass Orbit Arcade token beside rain-soaked flyer on wet earth.
 */
export function buildArcadeTokenAndFlyer3D(mats: NoirMaterialLibrary): ProceduralAsset3D {
  const tr = makeDisposalTracker();
  const group = new THREE.Group();

  const paperMat = tr.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xcbc0a3, roughness: 0.72, metalness: 0.04, flatShading: true })
  );

  const flyer = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(0.95, 0.025, 0.62)), paperMat);
  flyer.rotation.y = -0.22;
  flyer.rotation.z = 0.04;
  flyer.position.set(-0.18, -0.04, 0.04);
  flyer.receiveShadow = true;
  group.add(flyer);

  const coin = new THREE.Mesh(tr.trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.055, 12)), mats.brass);
  coin.position.set(0.28, 0.02, -0.05);
  coin.rotation.x = 0.12;
  coin.castShadow = true;
  group.add(coin);

  const rim = new THREE.Mesh(tr.trackGeo(new THREE.TorusGeometry(0.27, 0.024, 5, 12)), mats.brass);
  rim.rotation.x = Math.PI / 2 + 0.12;
  rim.position.set(0.28, 0.048, -0.05);
  group.add(rim);

  const notch = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(0.18, 0.03, 0.055)), mats.rustedMetal);
  notch.position.set(0.28, 0.052, -0.05);
  group.add(notch);

  return { group, dispose: tr.dispose };
}

/**
 * Rusted guardrail stub & timber post with glowing phosphor chalk inscription.
 */
export function buildChalkGuardrailStub3D(
  mats: NoirMaterialLibrary,
  litIntensity = 0.85
): ProceduralAsset3D {
  const tr = makeDisposalTracker();
  const group = new THREE.Group();

  const post = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(0.22, 1.05, 0.22)), mats.oldTimber);
  post.position.set(-0.35, 0.45, 0);
  post.castShadow = true;
  group.add(post);

  const beam = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(1.55, 0.34, 0.09)), mats.rustedMetal);
  beam.position.set(0.15, 0.62, 0.13);
  beam.castShadow = true;
  group.add(beam);

  const chalkCanvas = document.createElement('canvas');
  chalkCanvas.width = 256;
  chalkCanvas.height = 64;
  const ctx = chalkCanvas.getContext('2d')!;
  ctx.fillStyle = '#1b222a';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#a4f5ec';
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('02:12 · STAY', 128, 42);

  const chalkTex = tr.trackTex(new THREE.CanvasTexture(chalkCanvas));
  chalkTex.colorSpace = THREE.SRGBColorSpace;
  const chalkMat = tr.trackMat(
    new THREE.MeshBasicMaterial({
      map: chalkTex,
      transparent: true,
      opacity: litIntensity,
    })
  );
  const chalkFace = new THREE.Mesh(tr.trackGeo(new THREE.PlaneGeometry(1.22, 0.24)), chalkMat);
  chalkFace.position.set(0.15, 0.62, 0.18);
  group.add(chalkFace);

  return { group, dispose: tr.dispose };
}

/**
 * 1986 County Patrol Cruiser (Inspector Voss) built from composite low-poly volumes.
 */
export function buildPatrolCruiser3D(
  mats: NoirMaterialLibrary,
  vossShaken = false
): ProceduralAsset3D {
  const tr = makeDisposalTracker();
  const group = new THREE.Group();

  const rubberMat = tr.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x101318, roughness: 0.9, metalness: 0.04, flatShading: true })
  );
  const whiteDoorMat = tr.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xc2ccd6, roughness: 0.45, metalness: 0.35, flatShading: true })
  );
  const amberBarMat = tr.trackMat(new THREE.MeshBasicMaterial({ color: 0xeab867 }));
  const redBarMat = tr.trackMat(new THREE.MeshBasicMaterial({ color: 0xd95f4b }));

  // Lower body chassis
  const lowerBody = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(3.4, 0.62, 1.38)), mats.paintedSteelCruiser);
  lowerBody.position.y = 0.56;
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  group.add(lowerBody);

  // County white side door contrast panel
  const doorPanel = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(1.18, 0.44, 1.4)), whiteDoorMat);
  doorPanel.position.set(0.08, 0.56, 0);
  group.add(doorPanel);

  // Faceted cabin greenhouse
  const cabin = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(1.68, 0.46, 1.18)), mats.paintedSteelCruiser);
  cabin.position.set(-0.18, 1.06, 0);
  cabin.castShadow = true;
  group.add(cabin);

  // Windshield & side windows
  const windshield = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(0.06, 0.38, 1.06)), mats.glass);
  windshield.position.set(0.67, 1.04, 0);
  windshield.rotation.z = -0.34;
  group.add(windshield);

  const sideWin = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(1.36, 0.34, 1.2)), mats.glass);
  sideWin.position.set(-0.18, 1.06, 0);
  group.add(sideWin);

  // Roof lightbar (amber + red)
  const lightBase = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(0.24, 0.08, 0.92)), mats.paintedSteelDark);
  lightBase.position.set(-0.18, 1.33, 0);
  group.add(lightBase);

  const barL = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(0.22, 0.11, 0.38)), amberBarMat);
  barL.position.set(-0.18, 1.37, 0.25);
  group.add(barL);

  const barR = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(0.22, 0.11, 0.38)), redBarMat);
  barR.position.set(-0.18, 1.37, -0.25);
  group.add(barR);

  // Bumpers
  const bumperGeo = tr.trackGeo(new THREE.BoxGeometry(0.14, 0.14, 1.44));
  const fBumper = new THREE.Mesh(bumperGeo, mats.paintedSteelDark);
  fBumper.position.set(1.72, 0.36, 0);
  group.add(fBumper);
  const rBumper = new THREE.Mesh(bumperGeo, mats.paintedSteelDark);
  rBumper.position.set(-1.72, 0.36, 0);
  group.add(rBumper);

  // Headlight bulbs (facing right along road +X)
  const hlGeo = tr.trackGeo(new THREE.BoxGeometry(0.06, 0.14, 0.22));
  const hlL = new THREE.Mesh(hlGeo, vossShaken ? mats.rustedMetal : mats.headlightGlow);
  hlL.position.set(1.71, 0.62, 0.44);
  group.add(hlL);
  const hlR = new THREE.Mesh(hlGeo, vossShaken ? mats.rustedMetal : mats.headlightGlow);
  hlR.position.set(1.71, 0.62, -0.44);
  group.add(hlR);

  // Volumetric faint headlight cones
  if (!vossShaken) {
    const coneMat = tr.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffefc9,
        transparent: true,
        opacity: 0.11,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const coneGeo = tr.trackGeo(new THREE.ConeGeometry(0.95, 4.4, 8, 1, true));
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.rotation.z = Math.PI / 2;
    cone.position.set(3.9, 0.56, 0);
    group.add(cone);
  }

  // Four faceted wheels
  const wheelGeo = tr.trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 10));
  const hubGeo = tr.trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 8));
  const wheelCoords: [number, number][] = [
    [1.08, 0.66],
    [1.08, -0.66],
    [-1.08, 0.66],
    [-1.08, -0.66],
  ];
  wheelCoords.forEach(([wx, wz]) => {
    const w = new THREE.Mesh(wheelGeo, rubberMat);
    w.rotation.x = Math.PI / 2;
    w.position.set(wx, 0.28, wz);
    w.castShadow = true;
    group.add(w);

    const h = new THREE.Mesh(hubGeo, mats.paintedSteelBike);
    h.rotation.x = Math.PI / 2;
    h.position.set(wx, 0.28, wz);
    group.add(h);
  });

  return { group, dispose: tr.dispose };
}
