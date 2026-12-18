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

function makeSafeCanvasTexture(
  w: number,
  h: number,
  fallbackRgba: [number, number, number, number],
  draw: (ctx: CanvasRenderingContext2D) => void
): THREE.Texture {
  if (typeof document !== 'undefined') {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        draw(ctx);
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
      }
    } catch {
      // Fallback to DataTexture if 2D canvas unavailable
    }
  }
  const data = new Uint8Array(fallbackRgba);
  const dt = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  dt.colorSpace = THREE.SRGBColorSpace;
  dt.needsUpdate = true;
  return dt;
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
  const dialTex = tr.trackTex(
    makeSafeCanvasTexture(256, 96, [6, 18, 21, 255], (ctx) => {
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
    })
  );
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
 * Heavy 1986 Field Brass Flashlight with knurled cylinder body, flared head ring,
 * slide switch, hairline-cracked tungsten lens, and brass lanyard bail.
 */
export function buildFlashlight3D(mats: NoirMaterialLibrary, lit = true): ProceduralAsset3D {
  const tr = makeDisposalTracker();
  const group = new THREE.Group();

  const barrel = new THREE.Mesh(tr.trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 1.08, 10)), mats.paintedSteelDark);
  barrel.rotation.z = Math.PI / 2;
  barrel.castShadow = true;
  group.add(barrel);

  // Knurled grip rings
  const ringGeo = tr.trackGeo(new THREE.CylinderGeometry(0.148, 0.148, 0.045, 10));
  [-0.22, -0.06, 0.1].forEach((x) => {
    const r = new THREE.Mesh(ringGeo, mats.brass);
    r.rotation.z = Math.PI / 2;
    r.position.x = x;
    group.add(r);
  });

  // Flared bezel head & brass collar
  const headNeck = new THREE.Mesh(tr.trackGeo(new THREE.CylinderGeometry(0.24, 0.145, 0.28, 10)), mats.brass);
  headNeck.rotation.z = Math.PI / 2;
  headNeck.position.x = 0.62;
  headNeck.castShadow = true;
  group.add(headNeck);

  const bezel = new THREE.Mesh(tr.trackGeo(new THREE.CylinderGeometry(0.26, 0.25, 0.12, 10)), mats.paintedSteelDark);
  bezel.rotation.z = Math.PI / 2;
  bezel.position.x = 0.78;
  group.add(bezel);

  // Lens disc with subtle UV/tungsten tint
  const lensMat = tr.trackMat(
    new THREE.MeshBasicMaterial({ color: lit ? 0xffe4aa : 0x5c6876 })
  );
  const lens = new THREE.Mesh(tr.trackGeo(new THREE.CircleGeometry(0.22, 10)), lensMat);
  lens.rotation.y = Math.PI / 2;
  lens.position.x = 0.842;
  group.add(lens);

  // Thumb slide switch + tail cap bail
  const switchMount = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(0.18, 0.055, 0.08)), mats.brass);
  switchMount.position.set(0.32, 0.15, 0);
  group.add(switchMount);

  const tailCap = new THREE.Mesh(tr.trackGeo(new THREE.CylinderGeometry(0.15, 0.13, 0.1, 10)), mats.brass);
  tailCap.rotation.z = Math.PI / 2;
  tailCap.position.x = -0.56;
  group.add(tailCap);

  const lanyardLoop = new THREE.Mesh(tr.trackGeo(new THREE.TorusGeometry(0.065, 0.012, 5, 8)), mats.brass);
  lanyardLoop.position.set(-0.63, 0, 0);
  group.add(lanyardLoop);

  return { group, dispose: tr.dispose };
}

/**
 * 1986 Portable Ferric Cassette Field Deck with dual tape window, VU needle meter,
 * five tactile transport keys, and stamped condenser microphone grille.
 */
export function buildCassetteRecorder3D(mats: NoirMaterialLibrary): ProceduralAsset3D {
  const tr = makeDisposalTracker();
  const group = new THREE.Group();

  const chassis = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(1.36, 0.86, 0.34)), mats.analogueElectronics);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  // Top metallic brushed plate
  const facePlate = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(1.26, 0.76, 0.03)), mats.paintedSteelDark);
  facePlate.position.z = 0.175;
  group.add(facePlate);

  // Cassette bay window + C-60 tape hubs
  const bay = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(0.76, 0.44, 0.04)), mats.leather);
  bay.position.set(-0.18, 0.08, 0.19);
  group.add(bay);

  const reelGeo = tr.trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.03, 8));
  [-0.36, 0.0].forEach((rx) => {
    const reel = new THREE.Mesh(reelGeo, mats.brass);
    reel.rotation.x = Math.PI / 2;
    reel.position.set(rx, 0.09, 0.21);
    group.add(reel);
  });

  const tapeLabel = new THREE.Mesh(tr.trackGeo(new THREE.PlaneGeometry(0.62, 0.12)), mats.paper);
  tapeLabel.position.set(-0.18, 0.22, 0.215);
  group.add(tapeLabel);

  // Analog VU Meter window on right
  const vuTex = tr.trackTex(
    makeSafeCanvasTexture(128, 64, [217, 155, 67, 255], (ctx) => {
      ctx.fillStyle = '#18140d';
      ctx.fillRect(0, 0, 128, 64);
      ctx.strokeStyle = '#eab867';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(64, 58, 40, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.strokeStyle = '#d95f4b';
      ctx.beginPath();
      ctx.moveTo(64, 56);
      ctx.lineTo(86, 22);
      ctx.stroke();
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 11px monospace';
      ctx.fillText('VU dB', 46, 52);
    })
  );
  const vuMat = tr.trackMat(new THREE.MeshBasicMaterial({ map: vuTex }));
  const vuFace = new THREE.Mesh(tr.trackGeo(new THREE.PlaneGeometry(0.28, 0.16)), vuMat);
  vuFace.position.set(0.42, 0.18, 0.196);
  group.add(vuFace);

  // 5 mechanical piano transport keys (REC red, PLAY, REW, FF, STOP)
  const recKeyMat = tr.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xb84032, roughness: 0.55, metalness: 0.1, flatShading: true })
  );
  for (let i = 0; i < 5; i++) {
    const key = new THREE.Mesh(
      tr.trackGeo(new THREE.BoxGeometry(0.11, 0.14, 0.08)),
      i === 0 ? recKeyMat : mats.paintedSteelBike
    );
    key.position.set(-0.44 + i * 0.13, -0.28, 0.21);
    group.add(key);
  }

  // Condenser mic speaker slots
  const micGrille = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(0.28, 0.28, 0.04)), mats.rustedMetal);
  micGrille.position.set(0.42, -0.14, 0.19);
  group.add(micGrille);

  return { group, dispose: tr.dispose };
}

/**
 * Period 1986 35mm SLR Field Camera with pentaprism housing, multi-ring faceted telephoto lens,
 * film advance lever, shutter release, and leatherette grip.
 */
export function buildFieldCamera3D(mats: NoirMaterialLibrary): ProceduralAsset3D {
  const tr = makeDisposalTracker();
  const group = new THREE.Group();

  const body = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(1.18, 0.64, 0.4)), mats.leather);
  body.castShadow = true;
  group.add(body);

  // Brushed chrome top plate & baseplate
  const topDeck = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(1.2, 0.12, 0.42)), mats.paintedSteelBike);
  topDeck.position.y = 0.31;
  group.add(topDeck);

  // Faceted Pentaprism viewfinder hump
  const prism = new THREE.Mesh(tr.trackGeo(new THREE.CylinderGeometry(0.16, 0.24, 0.24, 4)), mats.paintedSteelBike);
  prism.rotation.y = Math.PI / 4;
  prism.position.set(0, 0.46, -0.02);
  group.add(prism);

  const viewfinderGlass = new THREE.Mesh(tr.trackGeo(new THREE.PlaneGeometry(0.16, 0.11)), mats.radioCyanGlow);
  viewfinderGlass.position.set(0, 0.44, -0.16);
  viewfinderGlass.rotation.y = Math.PI;
  group.add(viewfinderGlass);

  // Multi-ring telephoto lens assembly
  const mountRing = new THREE.Mesh(tr.trackGeo(new THREE.CylinderGeometry(0.27, 0.27, 0.12, 12)), mats.paintedSteelBike);
  mountRing.rotation.x = Math.PI / 2;
  mountRing.position.set(0.02, -0.02, 0.24);
  group.add(mountRing);

  const focusBarrel = new THREE.Mesh(tr.trackGeo(new THREE.CylinderGeometry(0.25, 0.26, 0.36, 12)), mats.paintedSteelDark);
  focusBarrel.rotation.x = Math.PI / 2;
  focusBarrel.position.set(0.02, -0.02, 0.44);
  focusBarrel.castShadow = true;
  group.add(focusBarrel);

  const brassRing = new THREE.Mesh(tr.trackGeo(new THREE.CylinderGeometry(0.256, 0.256, 0.045, 12)), mats.brass);
  brassRing.rotation.x = Math.PI / 2;
  brassRing.position.set(0.02, -0.02, 0.56);
  group.add(brassRing);

  const glassMat = tr.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e4a56,
      roughness: 0.12,
      metalness: 0.72,
      flatShading: true,
    })
  );
  const frontGlass = new THREE.Mesh(tr.trackGeo(new THREE.CircleGeometry(0.21, 12)), glassMat);
  frontGlass.position.set(0.02, -0.02, 0.625);
  group.add(frontGlass);

  // Shutter button, rewind crank & advance lever
  const shutterBtn = new THREE.Mesh(tr.trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.07, 8)), mats.brass);
  shutterBtn.position.set(-0.36, 0.39, 0.06);
  group.add(shutterBtn);

  const rewindDial = new THREE.Mesh(tr.trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.08, 8)), mats.paintedSteelDark);
  rewindDial.position.set(0.42, 0.4, 0.02);
  group.add(rewindDial);

  return { group, dispose: tr.dispose };
}

/**
 * Stitched leather Investigation Field Notebook opened flat with ruled sketches & brass pen.
 */
export function buildFieldNotebook3D(mats: NoirMaterialLibrary): ProceduralAsset3D {
  const tr = makeDisposalTracker();
  const group = new THREE.Group();

  // Left & right leather covers slightly angled open
  const coverL = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(0.64, 0.04, 0.92)), mats.leather);
  coverL.position.set(-0.34, 0, 0);
  coverL.rotation.z = -0.08;
  coverL.castShadow = true;
  group.add(coverL);

  const coverR = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(0.64, 0.04, 0.92)), mats.leather);
  coverR.position.set(0.34, 0, 0);
  coverR.rotation.z = 0.08;
  coverR.castShadow = true;
  group.add(coverR);

  const spine = new THREE.Mesh(tr.trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.92, 6)), mats.paintedSteelDark);
  spine.rotation.x = Math.PI / 2;
  group.add(spine);

  const pageTex = tr.trackTex(
    makeSafeCanvasTexture(256, 256, [224, 212, 186, 255], (ctx) => {
      ctx.fillStyle = '#dfd3b8';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#9aa8b6';
      ctx.lineWidth = 1;
      for (let y = 26; y < 240; y += 22) {
        ctx.beginPath();
        ctx.moveTo(14, y);
        ctx.lineTo(242, y);
        ctx.stroke();
      }
      ctx.strokeStyle = '#2a3340';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(128, 70);
      ctx.lineTo(74, 160);
      ctx.lineTo(182, 160);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#8b3e2f';
      ctx.font = 'bold 20px monospace';
      ctx.fillText('86.6 MHz // 02:12', 24, 46);
    })
  );
  const pageMat = tr.trackMat(
    new THREE.MeshStandardMaterial({ map: pageTex, roughness: 0.9, metalness: 0.02, flatShading: true })
  );

  const pageL = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(0.58, 0.035, 0.84)), mats.paper);
  pageL.position.set(-0.32, 0.035, 0);
  pageL.rotation.z = -0.08;
  group.add(pageL);

  const pageR = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(0.58, 0.035, 0.84)), pageMat);
  pageR.position.set(0.32, 0.035, 0);
  pageR.rotation.z = 0.08;
  group.add(pageR);

  // Brass pen resting across crease
  const pen = new THREE.Mesh(tr.trackGeo(new THREE.CylinderGeometry(0.022, 0.018, 0.72, 6)), mats.brass);
  pen.rotation.x = Math.PI / 2;
  pen.rotation.z = -0.22;
  pen.position.set(0.04, 0.07, 0.06);
  group.add(pen);

  return { group, dispose: tr.dispose };
}

/**
 * Hinged Brass Field Compass whose needle deflects subtly toward the iron-vein ridge (NE-04).
 */
export function buildCompass3D(mats: NoirMaterialLibrary, bearingRad = 0.68): ProceduralAsset3D {
  const tr = makeDisposalTracker();
  const group = new THREE.Group();

  const housing = new THREE.Mesh(tr.trackGeo(new THREE.CylinderGeometry(0.46, 0.48, 0.14, 14)), mats.brass);
  housing.castShadow = true;
  group.add(housing);

  const dialTex = tr.trackTex(
    makeSafeCanvasTexture(256, 256, [220, 210, 185, 255], (ctx) => {
      ctx.fillStyle = '#0e171c';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#d99b43';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(128, 128, 110, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#eab867';
      ctx.font = 'bold 28px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('N', 128, 44);
      ctx.fillText('S', 128, 232);
      ctx.fillText('E', 222, 138);
      ctx.fillText('W', 34, 138);
    })
  );
  const dialMat = tr.trackMat(new THREE.MeshBasicMaterial({ map: dialTex }));
  const dial = new THREE.Mesh(tr.trackGeo(new THREE.CircleGeometry(0.41, 14)), dialMat);
  dial.rotation.x = -Math.PI / 2;
  dial.position.y = 0.072;
  group.add(dial);

  // Magnetic needle group angled toward anomalous bearing
  const needleGroup = new THREE.Group();
  needleGroup.position.y = 0.09;
  needleGroup.rotation.y = bearingRad;
  group.add(needleGroup);

  const northMat = tr.trackMat(new THREE.MeshBasicMaterial({ color: 0xd95f4b }));
  const southMat = tr.trackMat(new THREE.MeshBasicMaterial({ color: 0xcbd5e1 }));
  const tipN = new THREE.Mesh(tr.trackGeo(new THREE.ConeGeometry(0.055, 0.3, 4)), northMat);
  tipN.rotation.x = -Math.PI / 2;
  tipN.position.z = -0.15;
  needleGroup.add(tipN);

  const tipS = new THREE.Mesh(tr.trackGeo(new THREE.ConeGeometry(0.055, 0.28, 4)), southMat);
  tipS.rotation.x = Math.PI / 2;
  tipS.position.z = 0.14;
  needleGroup.add(tipS);

  // Hinged open lid
  const lid = new THREE.Mesh(tr.trackGeo(new THREE.CylinderGeometry(0.45, 0.45, 0.05, 14)), mats.brass);
  lid.position.set(0, 0.46, -0.45);
  lid.rotation.x = Math.PI * 0.42;
  group.add(lid);

  return { group, dispose: tr.dispose };
}

/**
 * 1953 Cast Iron Tri-Mark Key stamped with △ · ∞ · ◈ bow pattern.
 */
export function buildTriMarkKey3D(mats: NoirMaterialLibrary): ProceduralAsset3D {
  const tr = makeDisposalTracker();
  const group = new THREE.Group();

  const bow = new THREE.Mesh(tr.trackGeo(new THREE.TorusGeometry(0.26, 0.055, 6, 10)), mats.rustedMetal);
  bow.position.x = -0.44;
  bow.castShadow = true;
  group.add(bow);

  const seal = new THREE.Mesh(tr.trackGeo(new THREE.OctahedronGeometry(0.14, 0)), mats.brass);
  seal.position.x = -0.44;
  group.add(seal);

  const shaft = new THREE.Mesh(tr.trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.92, 6)), mats.paintedSteelDark);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.x = 0.2;
  shaft.castShadow = true;
  group.add(shaft);

  [0.42, 0.56].forEach((tx, idx) => {
    const tooth = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(0.08, idx === 0 ? 0.22 : 0.16, 0.045)), mats.paintedSteelDark);
    tooth.position.set(tx, -0.11, 0);
    group.add(tooth);
  });

  return { group, dispose: tr.dispose };
}

/**
 * 1953/1986 Laminated Substation Pass #33 with brass lanyard clip & monochrome portrait badge.
 */
export function buildSubstationPass3D(mats: NoirMaterialLibrary): ProceduralAsset3D {
  const tr = makeDisposalTracker();
  const group = new THREE.Group();

  const passTex = tr.trackTex(
    makeSafeCanvasTexture(256, 160, [215, 206, 186, 255], (ctx) => {
      ctx.fillStyle = '#d8cfb8';
      ctx.fillRect(0, 0, 256, 160);
      ctx.fillStyle = '#182430';
      ctx.fillRect(0, 0, 256, 36);
      ctx.fillStyle = '#eab867';
      ctx.font = 'bold 16px monospace';
      ctx.fillText('BLACKWOOD SUBSTATION #33', 14, 24);
      ctx.fillStyle = '#33404f';
      ctx.fillRect(16, 50, 64, 82);
      ctx.fillStyle = '#1a2029';
      ctx.font = 'bold 14px monospace';
      ctx.fillText('CLEARANCE: TUNNEL 04', 94, 72);
      ctx.fillText('AUTH: 1953 // 1986', 94, 98);
      ctx.fillStyle = '#9b362b';
      ctx.fillText('OVERPRINT DETECTED', 94, 126);
    })
  );
  const faceMat = tr.trackMat(
    new THREE.MeshStandardMaterial({ map: passTex, roughness: 0.4, metalness: 0.1, flatShading: true })
  );

  const card = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(1.18, 0.76, 0.03)), faceMat);
  card.castShadow = true;
  group.add(card);

  const clip = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(0.18, 0.14, 0.07)), mats.brass);
  clip.position.set(0, 0.43, 0);
  group.add(clip);

  return { group, dispose: tr.dispose };
}

/**
 * 1920 Emil Vance Silk-Insulated Copper Resonance Spool around turned timber bobbin.
 */
export function buildEmilSpool3D(mats: NoirMaterialLibrary): ProceduralAsset3D {
  const tr = makeDisposalTracker();
  const group = new THREE.Group();

  const flangeTop = new THREE.Mesh(tr.trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 12)), mats.oldTimber);
  flangeTop.position.y = 0.38;
  group.add(flangeTop);

  const flangeBot = new THREE.Mesh(tr.trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 12)), mats.oldTimber);
  flangeBot.position.y = -0.38;
  group.add(flangeBot);

  const copperMat = tr.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xb86d3b, roughness: 0.42, metalness: 0.72, flatShading: true })
  );
  const coil = new THREE.Mesh(tr.trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.68, 12)), copperMat);
  coil.castShadow = true;
  group.add(coil);

  const corePin = new THREE.Mesh(tr.trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.96, 8)), mats.brass);
  group.add(corePin);

  const lug = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(0.12, 0.1, 0.12)), mats.brass);
  lug.position.set(0.36, 0.24, 0);
  group.add(lug);

  return { group, dispose: tr.dispose };
}

/**
 * Twin 1953 / 1986 Silver-Gelatin Archive Negatives clipped side-by-side on a light tray.
 */
export function buildArchiveNegatives3D(mats: NoirMaterialLibrary): ProceduralAsset3D {
  const tr = makeDisposalTracker();
  const group = new THREE.Group();

  const tray = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(1.36, 0.06, 0.9)), mats.paintedSteelDark);
  tray.position.y = -0.05;
  group.add(tray);

  const plateA = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(0.54, 0.02, 0.72)), mats.paper);
  plateA.position.set(-0.28, 0.0, 0);
  plateA.rotation.y = -0.05;
  group.add(plateA);

  const plateB = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(0.54, 0.02, 0.72)), mats.paper);
  plateB.position.set(0.28, 0.02, 0.02);
  plateB.rotation.y = 0.06;
  group.add(plateB);

  const clip = new THREE.Mesh(tr.trackGeo(new THREE.BoxGeometry(0.16, 0.08, 0.12)), mats.brass);
  clip.position.set(0.02, 0.05, -0.34);
  group.add(clip);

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

  const chalkTex = tr.trackTex(
    makeSafeCanvasTexture(256, 64, [27, 34, 42, 255], (ctx) => {
      ctx.fillStyle = '#1b222a';
      ctx.fillRect(0, 0, 256, 64);
      ctx.fillStyle = '#a4f5ec';
      ctx.font = 'bold 26px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('02:12 · STAY', 128, 42);
    })
  );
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
