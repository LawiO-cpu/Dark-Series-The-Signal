import * as THREE from 'three';
import type { GraphicsPreset, YearKey } from '../../../types/game';
import type { NoirMaterialLibrary } from '../materials/noirMaterials';
import { createBeveledBoxGeometry } from '../geometry/chamferedGeometry';
import {
  CHARACTER_ART_BIBLE,
  resolveCharacterArtSpec,
  type CharacterHairStyleId,
  type CharacterHeadwearId,
} from './characterArtBible';
import { createCharacterPbrMaterials } from '../materials/characterMaterials3D';

export type CharacterArchetypeId =
  | 'investigator'
  | 'voss'
  | 'maren'
  | 'emil'
  | 'hannah'
  | 'daniel'
  | 'lukas'
  | 'jonas'
  | 'operator';

export type RigPropSocketId =
  | 'flashlight'
  | 'radio'
  | 'evidence'
  | 'camera'
  | 'notebook'
  | 'cassette'
  | 'compass'
  | 'tool';

export interface CharacterRig3D {
  archetype: CharacterArchetypeId;
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  coatHem: THREE.Group;
  headGroup: THREE.Group;
  leftEye: THREE.Group;
  rightEye: THREE.Group;
  /** Independent eyebrow pivots & eyelid shutters for restrained Character Renaissance expressions. */
  leftBrow: THREE.Group;
  rightBrow: THREE.Group;
  leftEyelid: THREE.Mesh;
  rightEyelid: THREE.Mesh;
  mouthLine: THREE.Mesh;
  hairSwayGroup: THREE.Group;
  baseBrowY: number;
  baseBrowTilt: number;
  baseMouthY: number;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHandSocket: THREE.Group;
  rightHandSocket: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  leftAnkle: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  rightAnkle: THREE.Group;
  scarfSeg1: THREE.Group;
  scarfSeg2: THREE.Group;
  flashlightProp: THREE.Group;
  flashlightBeamOrigin: THREE.Object3D;
  flashlightLensMat: THREE.MeshStandardMaterial;
  radioProp: THREE.Group;
  evidenceProp: THREE.Group;
  cameraProp: THREE.Group;
  notebookProp: THREE.Group;
  cassetteProp: THREE.Group;
  compassProp: THREE.Group;
  toolProp: THREE.Group;
  propSockets: Record<RigPropSocketId, THREE.Object3D>;
  /** Exact vertical hip-to-sole metrics in local rig meters for foot-plant grounding. */
  hipOffsetY: number;
  thighLength: number;
  shinLength: number;
  ankleToSole: number;
  bodyScale: number;
  headAnchorWorld: THREE.Object3D;
  contactShadow: THREE.Mesh;
  materialsToDispose: THREE.Material[];
  geometriesToDispose: THREE.BufferGeometry[];
}

export interface CharacterBodyProportions {
  heightScale: number;
  chestWidthScale: number;
  shoulderWidthScale: number;
  hipWidthScale: number;
  headScale: number;
  shortJacket: boolean;
}

export function getCharacterBodyProportions(id: CharacterArchetypeId): CharacterBodyProportions {
  const spec = CHARACTER_ART_BIBLE[id] ?? CHARACTER_ART_BIBLE.investigator;
  return {
    heightScale: spec.heightScale,
    chestWidthScale: spec.chestWidthScale,
    shoulderWidthScale: spec.shoulderWidthScale,
    hipWidthScale: spec.hipWidthScale,
    headScale: spec.headScale,
    shortJacket: spec.shortJacket,
  };
}

const THIGH_LENGTH = 0.34;
const SHIN_LENGTH = 0.31;
const ANKLE_TO_SOLE = 0.05;
const HIP_OFFSET_Y = -0.02;

/**
 * Builds an articulated, sculpted faceted Low-Poly Temporal Noir 3D character rig
 * (v1.49.0 — Character Renaissance) driven by the canonical Character Art Bible &
 * shared procedural character PBR material library:
 * - Distinct human anatomy, cheekbones, jaw taper, nose bridge/tip, cupped ears & neck collar
 * - Recessed orbital sockets, catchlight eyes, blinking eyelid shutters & independent brows
 * - Stylized multi-strand low-poly hairstyles & period headwear per archetype & era variant
 * - Layered period coats, high collar stand, double lapels, pockets, belt loops, cuff tabs,
 *   trouser creases & welted laced boots while keeping `flatShading` noir craftsmanship
 * - Quality tiers (`performance` / `balanced` / `cinematic`) scaling micro-detail & PBR maps
 */
export function buildCharacterRig3D(
  archetype: CharacterArchetypeId,
  year: YearKey,
  mats: NoirMaterialLibrary,
  contactShadowTex: THREE.Texture,
  options: { isEcho?: boolean; castShadow?: boolean; quality?: GraphicsPreset } = {}
): CharacterRig3D {
  const isEcho = options.isEcho ?? archetype === 'operator';
  const castShadow = options.castShadow ?? true;
  const quality: GraphicsPreset = options.quality ?? 'balanced';
  const isHighDetail = quality !== 'performance';

  const spec = resolveCharacterArtSpec(archetype, year);
  const charMats = createCharacterPbrMaterials(spec, { isEcho, quality });
  const {
    coatMat,
    coatAccentMat,
    trousersMat,
    sleeveMat,
    scarfMat,
    hairMat,
    skinMat,
    skinShadowMat,
    lipMat,
    leatherMat,
    soleMat,
    scleraMat,
    irisMat,
    catchlightMat,
    eyelidMat,
  } = charMats;

  const materialsToDispose: THREE.Material[] = [...charMats.materialsToDispose];
  const geometriesToDispose: THREE.BufferGeometry[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometriesToDispose.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materialsToDispose.push(m);
    return m;
  };

  const heightMult = spec.heightScale;
  const chestWidthScale = spec.chestWidthScale;
  const shoulderScale = spec.shoulderWidthScale;
  const hipScale = spec.hipWidthScale;
  const waistScale = spec.waistTaperScale;

  const root = new THREE.Group();
  root.name = `character_rig_${archetype}`;
  root.scale.setScalar(heightMult);

  // Softened radial AO ground contact shadow
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: isEcho ? 0.42 : 0.76,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const contactShadow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.08, 0.58)), shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.012;
  root.add(contactShadow);

  // Pelvis pivot sits exactly at standing hip height (0.72m -> sole bottom at 0.00m)
  const pelvis = new THREE.Group();
  pelvis.name = 'pelvis';
  pelvis.position.y = 0.72;
  root.add(pelvis);

  const pelvisMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.14 * hipScale * waistScale, 0.16 * hipScale, 0.145, 8)),
    trousersMat
  );
  pelvisMesh.scale.set(1, 1, 0.74);
  pelvisMesh.castShadow = castShadow;
  pelvisMesh.receiveShadow = true;
  pelvis.add(pelvisMesh);

  // Legs: Hip -> Tapered Thigh -> Knee Dart -> Shin -> Trouser Cuff -> Ankle -> Welted Laced Boot
  const makeLeg = (side: 'left' | 'right', xOffset: number) => {
    const hip = new THREE.Group();
    hip.name = `${side}_hip`;
    hip.position.set(xOffset * hipScale, HIP_OFFSET_Y, 0);
    pelvis.add(hip);

    const thigh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.068, 0.052, THIGH_LENGTH, 8)),
      trousersMat
    );
    thigh.position.y = -THIGH_LENGTH * 0.5;
    thigh.castShadow = castShadow;
    thigh.receiveShadow = true;
    hip.add(thigh);

    // Subtle front trouser crease for vertical noir silhouette readability
    if (isHighDetail) {
      const crease = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.018, THIGH_LENGTH * 0.78, 0.016, 0.004, 1)),
        coatAccentMat
      );
      crease.position.set(0, -THIGH_LENGTH * 0.46, 0.054);
      hip.add(crease);
    }

    // Beveled knee cap
    const kneeCap = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.09, 0.072, 0.048, 0.012, 1)),
      trousersMat
    );
    kneeCap.position.set(0, -THIGH_LENGTH + 0.008, 0.026);
    hip.add(kneeCap);

    const knee = new THREE.Group();
    knee.name = `${side}_knee`;
    knee.position.y = -THIGH_LENGTH;
    hip.add(knee);

    const shin = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.053, 0.042, SHIN_LENGTH, 8)),
      trousersMat
    );
    shin.position.y = -SHIN_LENGTH * 0.5;
    shin.castShadow = castShadow;
    shin.receiveShadow = true;
    knee.add(shin);

    // Turned trouser hem cuff over boot top
    const hemCuff = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.05, 0.048, 0.036, 8)),
      trousersMat
    );
    hemCuff.position.y = -SHIN_LENGTH + 0.022;
    knee.add(hemCuff);

    const ankle = new THREE.Group();
    ankle.name = `${side}_ankle`;
    ankle.position.y = -SHIN_LENGTH;
    knee.add(ankle);

    const bootCuff = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.052, 0.049, 0.05, 8)),
      leatherMat
    );
    bootCuff.name = 'bootCuff';
    bootCuff.position.set(0, 0.012, 0);
    bootCuff.castShadow = castShadow;
    ankle.add(bootCuff);

    const boot = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.095, 0.058, 0.168, 0.014, 1)),
      leatherMat
    );
    boot.position.set(0, -0.012, 0.036);
    boot.castShadow = castShadow;
    boot.receiveShadow = true;
    ankle.add(boot);

    // Boot lace vamp ridge
    if (isHighDetail) {
      const laceVamp = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.046, 0.018, 0.072, 0.004, 1)),
        soleMat
      );
      laceVamp.position.set(0, 0.02, 0.068);
      laceVamp.rotation.x = 0.24;
      ankle.add(laceVamp);
    }

    const toeCap = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.086, 0.044, 0.076, 0.012, 1)),
      leatherMat
    );
    toeCap.name = 'toeCap';
    toeCap.position.set(0, -0.019, 0.126);
    toeCap.castShadow = castShadow;
    ankle.add(toeCap);

    // Subtle leather welt rim separating upper boot from dark sole
    if (isHighDetail) {
      const welt = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.102, 0.009, 0.232, 0.003, 1)),
        mats.brass
      );
      welt.position.set(0, -0.034, 0.056);
      ankle.add(welt);
    }

    const bootSole = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.099, 0.016, 0.232, 0.004, 1)),
      soleMat
    );
    bootSole.position.set(0, -0.042, 0.056);
    bootSole.receiveShadow = true;
    ankle.add(bootSole);

    const bootHeel = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.088, 0.019, 0.068, 0.004, 1)),
      soleMat
    );
    bootHeel.position.set(0, -0.041, -0.025);
    ankle.add(bootHeel);

    return { hip, knee, ankle };
  };

  const leftLeg = makeLeg('left', -0.088);
  const rightLeg = makeLeg('right', 0.088);

  // Torso pivots up from pelvis with tailored waist cinch & broadened clavicle yoke
  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.y = 0.06;
  pelvis.add(torso);

  const lowerChest = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.155 * waistScale, 0.148 * hipScale, 0.19, 8)),
    coatMat
  );
  lowerChest.scale.set(chestWidthScale, 1, 0.72);
  lowerChest.position.y = 0.095;
  lowerChest.castShadow = castShadow;
  lowerChest.receiveShadow = true;
  torso.add(lowerChest);

  const upperChest = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.19 * shoulderScale, 0.155 * waistScale, 0.25, 8)),
    coatMat
  );
  upperChest.scale.set(chestWidthScale, 1, 0.73);
  upperChest.position.y = 0.305;
  upperChest.castShadow = castShadow;
  upperChest.receiveShadow = true;
  torso.add(upperChest);

  // Sculpted beveled shoulder yoke / rain flap for strong noir trench silhouette
  const yoke = new THREE.Mesh(
    trackGeo(createBeveledBoxGeometry(0.4 * shoulderScale, 0.088, 0.218, 0.022, 1)),
    coatMat
  );
  yoke.position.set(0, 0.388, -0.006);
  yoke.castShadow = castShadow;
  yoke.receiveShadow = true;
  torso.add(yoke);

  // High turned tailored collar stand wrapping behind neck
  const collarStand = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.118, 0.132, 0.068, 8, 1, true, Math.PI * 0.45, Math.PI * 1.1)),
    coatAccentMat
  );
  collarStand.position.set(0, 0.448, -0.008);
  collarStand.rotation.y = Math.PI;
  torso.add(collarStand);

  // Storm flap / rear yoke cape detail on long coats
  const isShortJacket = spec.shortJacket;
  if (!isShortJacket && isHighDetail) {
    const stormFlap = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.32 * shoulderScale, 0.14, 0.024, 0.008, 1)),
      coatAccentMat
    );
    stormFlap.position.set(0, 0.33, -0.122);
    stormFlap.rotation.x = 0.08;
    torso.add(stormFlap);
  }

  // Articulated Coat Hem / Skirt with lower weather-darkened border trim
  const coatHem = new THREE.Group();
  coatHem.name = 'coat_hem';
  coatHem.position.set(0, 0.04, 0);
  torso.add(coatHem);

  const skirtH = isShortJacket ? 0.165 : 0.35;
  const coatSkirt = new THREE.Mesh(
    trackGeo(
      new THREE.CylinderGeometry(0.156 * waistScale, isShortJacket ? 0.186 : 0.236, skirtH, 9, 1, true)
    ),
    coatMat
  );
  coatSkirt.scale.set(chestWidthScale, 1, 0.77);
  coatSkirt.position.y = -skirtH * 0.5 + 0.02;
  coatSkirt.castShadow = castShadow;
  coatSkirt.receiveShadow = true;
  coatHem.add(coatSkirt);

  // Subtle damp/weathered lower hem band adds visual grounding and garment weight
  if (isHighDetail) {
    const hemTrim = new THREE.Mesh(
      trackGeo(
        new THREE.CylinderGeometry(
          isShortJacket ? 0.182 : 0.228,
          isShortJacket ? 0.19 : 0.24,
          0.036,
          9,
          1,
          true
        )
      ),
      coatAccentMat
    );
    hemTrim.scale.set(chestWidthScale, 1, 0.77);
    hemTrim.position.y = -skirtH + 0.036;
    coatHem.add(hemTrim);
  }

  // Inner vent lining & side welt pockets with flaps
  if (!isShortJacket) {
    const coatVent = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.06, 0.24, 0.026, 0.006, 1)),
      coatAccentMat
    );
    coatVent.position.set(0, -0.185, -0.145);
    coatHem.add(coatVent);
  }

  if (isHighDetail) {
    const pocketGeo = trackGeo(createBeveledBoxGeometry(0.088, 0.028, 0.022, 0.005, 1));
    const pocketL = new THREE.Mesh(pocketGeo, coatAccentMat);
    pocketL.position.set(-0.112 * chestWidthScale, -0.065, 0.114);
    pocketL.rotation.set(0.06, -0.32, 0.06);
    coatHem.add(pocketL);

    const pocketR = new THREE.Mesh(pocketGeo, coatAccentMat);
    pocketR.position.set(0.112 * chestWidthScale, -0.065, 0.114);
    pocketR.rotation.set(0.06, 0.32, -0.06);
    coatHem.add(pocketR);
  }

  // Double-layer beveled lapels & button placket
  const lapelGeo = trackGeo(createBeveledBoxGeometry(0.076, 0.162, 0.032, 0.008, 1));
  const leftLapel = new THREE.Mesh(lapelGeo, coatAccentMat);
  leftLapel.position.set(-0.06, 0.355, 0.11);
  leftLapel.rotation.set(-0.08, 0.2, -0.35);
  leftLapel.castShadow = castShadow;
  torso.add(leftLapel);

  const rightLapel = new THREE.Mesh(lapelGeo, coatAccentMat);
  rightLapel.position.set(0.06, 0.355, 0.11);
  rightLapel.rotation.set(-0.08, -0.2, 0.35);
  rightLapel.castShadow = castShadow;
  torso.add(rightLapel);

  // Subtle notched inner shirt/necktie V-insert
  const shirtV = new THREE.Mesh(
    trackGeo(createBeveledBoxGeometry(0.068, 0.145, 0.018, 0.004, 1)),
    mats.paper
  );
  shirtV.position.set(0, 0.37, 0.098);
  torso.add(shirtV);

  const tieMat = archetype === 'voss' ? coatAccentMat : scarfMat;
  const tie = new THREE.Mesh(
    trackGeo(createBeveledBoxGeometry(0.024, 0.145, 0.022, 0.004, 1)),
    tieMat
  );
  tie.position.set(0, 0.358, 0.108);
  torso.add(tie);

  const buttonGeo = trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.009, 6));
  buttonGeo.rotateX(Math.PI / 2);
  const btnMat = archetype === 'voss' || archetype === 'emil' ? mats.brass : coatAccentMat;
  for (let i = 0; i < 3; i++) {
    const by = 0.24 - i * 0.07;
    const btnL = new THREE.Mesh(buttonGeo, btnMat);
    btnL.position.set(-0.034, by, 0.128);
    torso.add(btnL);
    if (!isShortJacket) {
      const btnR = new THREE.Mesh(buttonGeo, btnMat);
      btnR.position.set(0.034, by, 0.128);
      torso.add(btnR);
    }
  }

  // Shared helper for belted waist + loops + brass keeper
  const addBeltedWaist = (widthBoost = 1.02, beltHeight = 0.044) => {
    const belt = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.16 * waistScale, 0.16 * waistScale, beltHeight, 8)),
      leatherMat
    );
    belt.scale.set(chestWidthScale * widthBoost, 1, 0.77);
    belt.position.y = 0.042;
    torso.add(belt);

    const buckle = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.05, 0.04, 0.018, 0.004, 1)),
      mats.brass
    );
    buckle.position.set(0, 0.042, 0.126);
    torso.add(buckle);

    if (isHighDetail) {
      const loopGeo = trackGeo(createBeveledBoxGeometry(0.014, beltHeight + 0.014, 0.018, 0.003, 1));
      [-0.095, 0.095].forEach((lx) => {
        const loop = new THREE.Mesh(loopGeo, coatAccentMat);
        loop.position.set(lx * chestWidthScale, 0.042, 0.116);
        torso.add(loop);
      });
    }
  };

  // Canonical archetype storytelling accessories
  if (archetype === 'investigator') {
    addBeltedWaist(1.03, 0.044);

    const strap = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.034, 0.46, 0.026, 0.005, 1)),
      leatherMat
    );
    strap.position.set(0, 0.22, 0.12);
    strap.rotation.z = 0.64;
    torso.add(strap);

    const satchel = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.138, 0.168, 0.078, 0.014, 1)),
      leatherMat
    );
    satchel.position.set(-0.19, 0.02, -0.02);
    satchel.castShadow = castShadow;
    torso.add(satchel);

    const satchelFlap = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.142, 0.072, 0.084, 0.01, 1)),
      leatherMat
    );
    satchelFlap.position.set(-0.19, 0.068, -0.018);
    torso.add(satchelFlap);

    const satchelClasp = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.026, 0.022, 0.014, 0.003, 1)),
      mats.brass
    );
    satchelClasp.position.set(-0.19, 0.038, 0.026);
    torso.add(satchelClasp);

    const packLight = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.022, 0.022, 0.014, 0.004, 1)),
      mats.radioCyanGlow
    );
    packLight.position.set(-0.155, 0.065, 0.026);
    torso.add(packLight);

    if (isHighDetail) {
      // Brass shoulder strap buckle + subtle braided headphone lead linking ear cup toward satchel
      const strapBuckle = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.044, 0.022, 0.014, 0.003, 1)),
        mats.brass
      );
      strapBuckle.position.set(0.062, 0.304, 0.132);
      strapBuckle.rotation.z = 0.64;
      torso.add(strapBuckle);

      const cord = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.38, 5)),
        leatherMat
      );
      cord.position.set(-0.125, 0.25, 0.082);
      cord.rotation.z = -0.22;
      torso.add(cord);

      const rivetGeo = trackGeo(new THREE.BoxGeometry(0.012, 0.012, 0.008));
      [
        [-0.244, -0.045, 0.021],
        [-0.136, -0.045, 0.021],
      ].forEach(([rx, ry, rz]) => {
        const rivet = new THREE.Mesh(rivetGeo, mats.brass);
        rivet.position.set(rx, ry, rz);
        torso.add(rivet);
      });
    }
  } else if (archetype === 'voss') {
    const badge = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.03, 0.023, 0.016, 7)),
      mats.brass
    );
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0.088, 0.312, 0.128);
    torso.add(badge);

    const epGeo = trackGeo(createBeveledBoxGeometry(0.094, 0.022, 0.052, 0.006, 1));
    const epL = new THREE.Mesh(epGeo, coatAccentMat);
    epL.position.set(-0.17, 0.428, 0);
    epL.rotation.z = 0.08;
    torso.add(epL);
    const epR = new THREE.Mesh(epGeo, coatAccentMat);
    epR.position.set(0.17, 0.428, 0);
    epR.rotation.z = -0.08;
    torso.add(epR);

    if (isHighDetail) {
      const epBtnGeo = trackGeo(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 6));
      const epBtnL = new THREE.Mesh(epBtnGeo, mats.brass);
      epBtnL.position.set(-0.138, 0.438, 0);
      torso.add(epBtnL);
      const epBtnR = new THREE.Mesh(epBtnGeo, mats.brass);
      epBtnR.position.set(0.138, 0.438, 0);
      torso.add(epBtnR);
    }

    addBeltedWaist(1.03, 0.048);

    // Side leather radio/utility holster + shoulder lapel mic on Voss's 1986 belt/trench
    if (year !== 1953) {
      const holster = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.068, 0.118, 0.06, 0.01, 1)),
        leatherMat
      );
      holster.position.set(0.188, -0.01, 0.018);
      torso.add(holster);

      if (isHighDetail) {
        const shoulderMic = new THREE.Mesh(
          trackGeo(createBeveledBoxGeometry(0.036, 0.056, 0.026, 0.006, 1)),
          mats.analogueElectronics
        );
        shoulderMic.position.set(-0.112, 0.365, 0.126);
        shoulderMic.rotation.z = 0.16;
        torso.add(shoulderMic);

        const micLed = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.009, 0.009, 0.006)),
          mats.radioCyanGlow
        );
        micLed.position.set(-0.104, 0.382, 0.14);
        torso.add(micLed);
      }
    }
    if (isHighDetail) {
      // Inner brass star boss adds crisp highlight depth on Voss's shield badge
      const badgeStar = new THREE.Mesh(
        trackGeo(new THREE.OctahedronGeometry(0.012, 0)),
        mats.brass
      );
      badgeStar.position.set(0.088, 0.312, 0.14);
      torso.add(badgeStar);
    }
  } else if (archetype === 'emil') {
    const apron = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.252, 0.565, 0.032, 0.008, 1)),
      leatherMat
    );
    apron.position.set(0, 0.07, 0.125);
    apron.castShadow = castShadow;
    torso.add(apron);

    const apronPocket = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.15, 0.098, 0.024, 0.006, 1)),
      leatherMat
    );
    apronPocket.position.set(0, 0.142, 0.144);
    torso.add(apronPocket);

    const chain = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.07, 0.007, 5, 10, Math.PI)),
      mats.brass
    );
    chain.rotation.z = Math.PI;
    chain.position.set(0.015, 0.172, 0.148);
    torso.add(chain);

    if (isHighDetail) {
      const pencil = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.007, 0.007, 0.095, 5)),
        mats.brass
      );
      pencil.position.set(-0.044, 0.19, 0.148);
      pencil.rotation.z = 0.14;
      torso.add(pencil);
    }
  } else if (archetype === 'maren') {
    const locket = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.025, 0)), mats.brass);
    locket.position.set(0, 0.326, 0.132);
    torso.add(locket);

    const satchel = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.128, 0.158, 0.064, 0.012, 1)),
      leatherMat
    );
    satchel.position.set(0.178, 0.03, -0.02);
    satchel.castShadow = castShadow;
    torso.add(satchel);

    if (isHighDetail) {
      const folioClasp = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.026, 0.02, 0.014, 0.003, 1)),
        mats.brass
      );
      folioClasp.position.set(0.178, 0.055, 0.018);
      torso.add(folioClasp);
    }
  } else if (archetype === 'hannah') {
    const badge = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.046, 0.03, 0.014, 0.004, 1)),
      mats.eraAccent
    );
    badge.position.set(-0.078, 0.31, 0.124);
    torso.add(badge);

    if (isHighDetail) {
      const lanyard = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.005, 0.005, 0.14, 4)),
        mats.brass
      );
      lanyard.position.set(-0.072, 0.37, 0.118);
      lanyard.rotation.z = -0.18;
      torso.add(lanyard);
    }

    const pouch = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.096, 0.118, 0.056, 0.01, 1)),
      leatherMat
    );
    pouch.position.set(-0.162, 0.05, 0.02);
    pouch.castShadow = castShadow;
    torso.add(pouch);
  } else if (archetype === 'daniel') {
    const pack = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.215, 0.296, 0.126, 0.018, 1)),
      mats.paintedSteelDark
    );
    pack.position.set(0, 0.22, -0.146);
    pack.castShadow = castShadow;
    torso.add(pack);

    const packPocket = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.154, 0.114, 0.044, 0.01, 1)),
      mats.eraAccent
    );
    packPocket.position.set(0, 0.15, -0.208);
    torso.add(packPocket);

    if (isHighDetail) {
      const packStrapGeo = trackGeo(createBeveledBoxGeometry(0.032, 0.24, 0.022, 0.004, 1));
      [-0.088, 0.088].forEach((sx) => {
        const ps = new THREE.Mesh(packStrapGeo, leatherMat);
        ps.position.set(sx, 0.28, 0.11);
        torso.add(ps);
      });
    }
  } else if (archetype === 'lukas') {
    const harness = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.038, 0.45, 0.028, 0.006, 1)),
      leatherMat
    );
    harness.position.set(0, 0.22, 0.12);
    harness.rotation.z = -0.55;
    torso.add(harness);

    const blueprintTube = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.57, 8)),
      mats.paper
    );
    blueprintTube.position.set(-0.04, 0.22, -0.156);
    blueprintTube.rotation.z = -0.58;
    blueprintTube.castShadow = castShadow;
    torso.add(blueprintTube);

    const capTop = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.049, 0.049, 0.032, 8)),
      mats.brass
    );
    capTop.position.set(0.112, 0.455, -0.156);
    capTop.rotation.z = -0.58;
    torso.add(capTop);

    const plumbBob = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.022, 0.05, 6)), mats.brass);
    plumbBob.rotation.x = Math.PI;
    plumbBob.position.set(0.128, 0.08, 0.108);
    torso.add(plumbBob);
  } else if (archetype === 'jonas') {
    const collarCowl = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.148, 0.184, 0.132, 8, 1, true)),
      coatAccentMat
    );
    collarCowl.position.set(0, 0.432, -0.01);
    torso.add(collarCowl);

    addBeltedWaist(1.01, 0.048);

    const pocketLamp = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.08, 0.115, 0.068, 0.01, 1)),
      mats.rustedMetal
    );
    pocketLamp.position.set(0.178, 0.04, 0.04);
    pocketLamp.castShadow = castShadow;
    torso.add(pocketLamp);
  } else if (archetype === 'operator') {
    const chestNode = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(0.034, 0)),
      mats.temporalCorruption
    );
    chestNode.position.set(0, 0.28, 0.13);
    torso.add(chestNode);

    const haloRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.058, 0.0065, 5, 12)),
      mats.radioCyanGlow
    );
    haloRing.position.set(0, 0.28, 0.128);
    torso.add(haloRing);
  }

  // Flowing two-segment ribbed knit scarf
  const scarfSeg1 = new THREE.Group();
  scarfSeg1.name = 'scarf_seg_1';
  scarfSeg1.position.set(0, 0.438, -0.046);
  torso.add(scarfSeg1);

  const scarfSeg2 = new THREE.Group();
  scarfSeg2.name = 'scarf_seg_2';
  scarfSeg2.position.set(0, -0.056, -0.152);
  scarfSeg1.add(scarfSeg2);

  if (spec.hasScarf) {
    const scarfCollar = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.122, 0.142, 0.078, 9)),
      scarfMat
    );
    scarfCollar.position.set(0, 0.438, 0);
    scarfCollar.castShadow = castShadow;
    torso.add(scarfCollar);

    const frontTail = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.082, 0.22, 0.028, 0.007, 1)),
      scarfMat
    );
    frontTail.position.set(0.042, 0.308, 0.122);
    frontTail.rotation.set(-0.08, 0.12, -0.08);
    torso.add(frontTail);

    const tail1 = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.09, 0.042, 0.188, 0.008, 1)),
      scarfMat
    );
    tail1.position.set(0, -0.024, -0.092);
    tail1.rotation.x = 0.28;
    tail1.castShadow = castShadow;
    scarfSeg1.add(tail1);

    const tail2 = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.076, 0.034, 0.168, 0.007, 1)),
      scarfMat
    );
    tail2.position.set(0, -0.018, -0.084);
    tail2.rotation.x = 0.35;
    scarfSeg2.add(tail2);
  }

  // ============================================================================
  // Sculpted Low-Poly Head, Anatomy, Orbit Sockets, Catchlight Eyes, Brows & Hair
  // ============================================================================
  const f = spec.face;
  const headGroup = new THREE.Group();
  headGroup.name = 'head_group';
  headGroup.position.set(0, 0.47, 0);
  headGroup.scale.setScalar(spec.headScale);
  torso.add(headGroup);

  const neck = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.048, 0.058, 0.09, 8)),
    skinShadowMat
  );
  neck.position.y = 0.03;
  headGroup.add(neck);

  // Cranium + tapered faceted jaw + chin wedge
  const skull = new THREE.Mesh(
    trackGeo(new THREE.DodecahedronGeometry(0.118, 0)),
    skinMat
  );
  skull.scale.set(0.89 * f.jawWidth, 1.07, 0.94);
  skull.position.y = 0.148;
  skull.castShadow = castShadow;
  headGroup.add(skull);

  const jaw = new THREE.Mesh(
    trackGeo(createBeveledBoxGeometry(0.116 * f.jawWidth, 0.072 * f.jawHeight, 0.112, 0.018, 1)),
    skinMat
  );
  jaw.position.set(0, 0.084, 0.022);
  headGroup.add(jaw);

  // Subtle sculpted chin plane catches rim light cleanly
  const chin = new THREE.Mesh(
    trackGeo(createBeveledBoxGeometry(0.058 * f.jawWidth, 0.032, 0.048, 0.01, 1)),
    skinMat
  );
  chin.position.set(0, 0.058, 0.062);
  headGroup.add(chin);

  // Sculpted cheekbones for recognizable angular noir silhouettes
  const cheekGeo = trackGeo(createBeveledBoxGeometry(0.048, 0.036, 0.044, 0.012, 1));
  const lCheek = new THREE.Mesh(cheekGeo, skinMat);
  lCheek.position.set(-0.064 * f.jawWidth * f.cheekboneProminence, 0.124, 0.074);
  lCheek.rotation.y = -0.35;
  headGroup.add(lCheek);

  const rCheek = new THREE.Mesh(cheekGeo, skinMat);
  rCheek.position.set(0.064 * f.jawWidth * f.cheekboneProminence, 0.124, 0.074);
  rCheek.rotation.y = 0.35;
  headGroup.add(rCheek);

  // Subtle orbital socket shadow planes (baked low-poly AO under brows — never pitch black)
  const orbitGeo = trackGeo(new THREE.BoxGeometry(0.042, 0.028, 0.016));
  const lOrbit = new THREE.Mesh(orbitGeo, skinShadowMat);
  lOrbit.position.set(-0.034, 0.15, 0.089);
  headGroup.add(lOrbit);
  const rOrbit = new THREE.Mesh(orbitGeo, skinShadowMat);
  rOrbit.position.set(0.034, 0.15, 0.089);
  headGroup.add(rOrbit);

  // Sculpted Nose (bridge + tip pyramid)
  const noseBridge = new THREE.Mesh(
    trackGeo(createBeveledBoxGeometry(0.022 * f.noseWidth, 0.044 * f.noseLength, 0.03, 0.005, 1)),
    skinMat
  );
  noseBridge.position.set(0, 0.141, 0.104);
  noseBridge.rotation.x = -0.22;
  headGroup.add(noseBridge);

  const noseTip = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.021 * f.noseWidth, 0.04 * f.noseLength, 4)),
    skinMat
  );
  noseTip.rotation.x = Math.PI * 0.44;
  noseTip.position.set(0, 0.121, 0.119);
  headGroup.add(noseTip);

  // Sculpted chin bevel & subtle lower jawline plane for cleaner dialogue side-lighting
  if (isHighDetail) {
    const chinBevel = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.068 * f.jawWidth, 0.032 * f.jawHeight, 0.052, 0.01, 1)),
      skinMat
    );
    chinBevel.position.set(0, 0.056, 0.068);
    headGroup.add(chinBevel);

    const browRidge = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.122 * f.jawWidth, 0.018, 0.036, 0.006, 1)),
      skinShadowMat
    );
    browRidge.position.set(0, 0.168, 0.09);
    headGroup.add(browRidge);
  }

  // Restrained beveled mouth line for expression & talking modulation
  const baseMouthY = 0.089;
  const mouthLine = new THREE.Mesh(
    trackGeo(createBeveledBoxGeometry(0.048, 0.011, 0.014, 0.003, 1)),
    lipMat
  );
  mouthLine.name = 'mouth_line';
  mouthLine.position.set(0, baseMouthY, 0.092);
  headGroup.add(mouthLine);

  // Cupped two-part ears
  const earOuterGeo = trackGeo(createBeveledBoxGeometry(0.02, 0.046, 0.034, 0.006, 1));
  const earInnerGeo = trackGeo(new THREE.BoxGeometry(0.01, 0.026, 0.018));
  [-1, 1].forEach((s) => {
    const ear = new THREE.Mesh(earOuterGeo, skinMat);
    ear.position.set(s * 0.099 * f.jawWidth, 0.136, -0.006);
    headGroup.add(ear);
    if (isHighDetail) {
      const earIn = new THREE.Mesh(earInnerGeo, skinShadowMat);
      earIn.position.set(s * 0.106 * f.jawWidth, 0.136, -0.002);
      headGroup.add(earIn);
    }
  });

  // Independent sculpted Eyebrows (animated per emotion!)
  const baseBrowY = 0.173;
  const baseBrowTilt = f.browSlantBias;
  const makeBrow = (xPos: number, side: 'left' | 'right') => {
    const browPivot = new THREE.Group();
    browPivot.name = `${side}_brow`;
    browPivot.position.set(xPos, baseBrowY, 0.101);
    browPivot.rotation.z = side === 'left' ? -baseBrowTilt : baseBrowTilt;
    headGroup.add(browPivot);

    const bar = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.042, 0.0125 * f.browThickness, 0.022, 0.003, 1)),
      hairMat
    );
    browPivot.add(bar);
    return browPivot;
  };
  const leftBrow = makeBrow(-0.035, 'left');
  const rightBrow = makeBrow(0.035, 'right');

  // Articulated Eyes with catchlights & animated blinking eyelids
  const makeEye = (xPos: number, side: 'left' | 'right') => {
    const eyePivot = new THREE.Group();
    eyePivot.name = `${side}_eye`;
    eyePivot.position.set(xPos, 0.15, 0.095);
    headGroup.add(eyePivot);

    const sclera = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.03, 0.017, 0.012)), scleraMat);
    eyePivot.add(sclera);

    const iris = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.014, 0.014, 0.007)), irisMat);
    iris.position.z = 0.005;
    eyePivot.add(iris);

    // Tiny subtle catchlight dot gives life to eyes in nocturnal scenes
    const catchlight = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.0045, 0.0045, 0.003)),
      catchlightMat
    );
    catchlight.position.set(0.0035, 0.0035, 0.009);
    eyePivot.add(catchlight);

    // Upper eyelid shutter attached to headGroup so it closes downward cleanly during blinks
    const eyelid = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.033, 0.02, 0.018, 0.003, 1)),
      eyelidMat
    );
    eyelid.name = `${side}_eyelid`;
    eyelid.position.set(xPos, 0.16, 0.097);
    eyelid.scale.y = 0.08;
    headGroup.add(eyelid);

    return { eyePivot, eyelid };
  };
  const leftEyeBuild = makeEye(-0.034, 'left');
  const rightEyeBuild = makeEye(0.034, 'right');

  // Stylized multi-strand Low-Poly Hair silhouettes + hair secondary-sway group
  const hairSwayGroup = new THREE.Group();
  hairSwayGroup.name = 'hair_sway_group';
  hairSwayGroup.position.set(0, 0.194, -0.012);
  headGroup.add(hairSwayGroup);

  const hairCap = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.123, 0)), hairMat);
  hairCap.scale.set(
    spec.hairStyle === 'bob_chignon' || spec.hairStyle === 'layered_bob' ? 1.05 : 0.95,
    0.78,
    0.99
  );
  hairCap.castShadow = castShadow;
  hairSwayGroup.add(hairCap);

  const addHairStyleDetails = (style: CharacterHairStyleId) => {
    if (style === 'slicked_part') {
      const wave = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.118, 0.044, 0.082, 0.012, 1)),
        hairMat
      );
      wave.position.set(0.024, 0.056, 0.068);
      wave.rotation.set(0.16, -0.18, -0.14);
      hairSwayGroup.add(wave);

      const nape = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.148, 0.085, 0.078, 0.014, 1)),
        hairMat
      );
      nape.position.set(0, -0.048, -0.068);
      hairSwayGroup.add(nape);
    } else if (style === 'police_crop' || style === 'swept_temples' || style === 'surveyor_crop') {
      const templeGeo = trackGeo(createBeveledBoxGeometry(0.034, 0.062, 0.058, 0.008, 1));
      const tL = new THREE.Mesh(templeGeo, hairMat);
      tL.position.set(-0.095, -0.032, 0.01);
      hairSwayGroup.add(tL);
      const tR = new THREE.Mesh(templeGeo, hairMat);
      tR.position.set(0.095, -0.032, 0.01);
      hairSwayGroup.add(tR);
      if (style === 'swept_temples') {
        const sweep = new THREE.Mesh(
          trackGeo(createBeveledBoxGeometry(0.12, 0.036, 0.064, 0.01, 1)),
          hairMat
        );
        sweep.position.set(-0.01, 0.05, 0.06);
        sweep.rotation.z = 0.14;
        hairSwayGroup.add(sweep);
      }
    } else if (style === 'bob_chignon' || style === 'layered_bob') {
      const backHair = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.198, 0.168, 0.114, 0.022, 1)),
        hairMat
      );
      backHair.position.set(0, -0.082, -0.06);
      backHair.castShadow = castShadow;
      hairSwayGroup.add(backHair);

      const sideLockGeo = trackGeo(createBeveledBoxGeometry(0.044, 0.122, 0.058, 0.01, 1));
      const lLock = new THREE.Mesh(sideLockGeo, hairMat);
      lLock.position.set(-0.098, -0.072, 0.026);
      lLock.rotation.z = -0.08;
      hairSwayGroup.add(lLock);
      const rLock = new THREE.Mesh(sideLockGeo, hairMat);
      rLock.position.set(0.098, -0.072, 0.026);
      rLock.rotation.z = 0.08;
      hairSwayGroup.add(rLock);

      if (style === 'bob_chignon') {
        const bun = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.058, 0)), hairMat);
        bun.position.set(0, -0.05, -0.125);
        hairSwayGroup.add(bun);
        const pin = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.004, 0.004, 0.135, 5)),
          mats.brass
        );
        pin.position.set(0.01, -0.045, -0.128);
        pin.rotation.z = 0.65;
        hairSwayGroup.add(pin);
      } else {
        const bangs = new THREE.Mesh(
          trackGeo(createBeveledBoxGeometry(0.14, 0.048, 0.052, 0.01, 1)),
          hairMat
        );
        bangs.position.set(0.018, 0.025, 0.086);
        bangs.rotation.z = -0.16;
        hairSwayGroup.add(bangs);
      }
    } else if (style === 'tousled_youth') {
      const tuftGeo = trackGeo(new THREE.ConeGeometry(0.042, 0.09, 5));
      [
        [-0.045, 0.085, 0.045, 0.35, 0.42],
        [0.032, 0.09, 0.052, 0.4, -0.32],
        [0.0, 0.092, -0.02, -0.25, 0.1],
      ].forEach(([tx, ty, tz, rx, rz]) => {
        const tuft = new THREE.Mesh(tuftGeo, hairMat);
        tuft.position.set(tx, ty, tz);
        tuft.rotation.set(rx, 0, rz);
        hairSwayGroup.add(tuft);
      });
    } else if (style === 'receding_beard') {
      // Sculpted beard, jaw whiskers & mustache
      const beard = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.08, 0.132, 6)), hairMat);
      beard.rotation.x = Math.PI;
      beard.position.set(0, 0.064, 0.06);
      headGroup.add(beard);

      const stache = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.092, 0.024, 0.03, 0.005, 1)),
        hairMat
      );
      stache.position.set(0, 0.106, 0.106);
      headGroup.add(stache);
    } else if (style === 'spectral_swept') {
      const sweep = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.142, 0.046, 0.125, 0.012, 1)),
        hairMat
      );
      sweep.position.set(0, 0.052, -0.012);
      sweep.rotation.x = -0.2;
      hairSwayGroup.add(sweep);
    }
  };
  addHairStyleDetails(spec.hairStyle);

  // Period Headwear & Optical Accessories
  const addHeadwear = (hw: CharacterHeadwearId) => {
    if (hw === 'pince_nez' || hw === 'hairpin') {
      const r = hw === 'pince_nez' ? 0.025 : 0.024;
      const specGeo = trackGeo(new THREE.TorusGeometry(r, 0.0038, 5, 10));
      const lensGeo = trackGeo(new THREE.CircleGeometry(r - 0.003, 10));
      [-0.036, 0.036].forEach((sx) => {
        const rim = new THREE.Mesh(specGeo, mats.brass);
        rim.position.set(sx, 0.152, 0.109);
        headGroup.add(rim);
        const lens = new THREE.Mesh(lensGeo, mats.glass);
        lens.position.set(sx, 0.152, 0.108);
        headGroup.add(lens);
      });
      const bridge = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.024, 0.005, 0.006, 0.001, 1)),
        mats.brass
      );
      bridge.position.set(0, 0.154, 0.111);
      headGroup.add(bridge);
    } else if (hw === 'headphones' || hw === 'spectral_visor') {
      const bandMat = hw === 'spectral_visor' ? mats.radioCyanGlow : mats.brass;
      const band = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.121, 0.013, 6, 12, Math.PI)),
        bandMat
      );
      band.rotation.y = Math.PI / 2;
      band.position.y = 0.16;
      headGroup.add(band);

      const earCupGeo = trackGeo(new THREE.CylinderGeometry(0.038, 0.038, 0.028, 8));
      [-0.118, 0.118].forEach((ex) => {
        const cup = new THREE.Mesh(earCupGeo, bandMat);
        cup.rotation.z = Math.PI / 2;
        cup.position.set(ex, 0.14, 0);
        headGroup.add(cup);
      });

      if (hw === 'spectral_visor') {
        const visor = new THREE.Mesh(
          trackGeo(createBeveledBoxGeometry(0.166, 0.038, 0.036, 0.006, 1)),
          mats.radioCyanGlow
        );
        visor.position.set(0, 0.152, 0.1);
        headGroup.add(visor);
      }
    } else if (hw === 'police_cap') {
      const crown = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.136, 0.112, 0.08, 9)),
        mats.paintedSteelCruiser
      );
      crown.position.set(0, 0.246, 0);
      crown.castShadow = castShadow;
      headGroup.add(crown);

      const capBand = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.116, 0.116, 0.018, 9)),
        leatherMat
      );
      capBand.position.set(0, 0.214, 0);
      headGroup.add(capBand);

      const piping = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.116, 0.004, 4, 10, Math.PI)),
        mats.brass
      );
      piping.rotation.set(0.32, 0, 0);
      piping.position.set(0, 0.222, 0.014);
      headGroup.add(piping);

      const visor = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.132, 0.132, 0.016, 9, 1, false, -0.82, 1.64)),
        leatherMat
      );
      visor.position.set(0, 0.208, 0.04);
      visor.rotation.x = 0.16;
      headGroup.add(visor);

      const capBadge = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.028, 0.036, 0.015, 0.004, 1)),
        mats.brass
      );
      capBadge.position.set(0, 0.254, 0.122);
      headGroup.add(capBadge);
    } else if (hw === 'fedora') {
      const brim = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.188, 0.188, 0.015, 11)),
        leatherMat
      );
      brim.position.set(0, 0.225, 0.01);
      brim.castShadow = castShadow;
      headGroup.add(brim);

      const hatCrown = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.104, 0.118, 0.084, 8)),
        coatMat
      );
      hatCrown.position.set(0, 0.266, 0);
      hatCrown.castShadow = castShadow;
      headGroup.add(hatCrown);

      const hatBand = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 0.016, 8)),
        mats.brass
      );
      hatBand.position.set(0, 0.236, 0);
      headGroup.add(hatBand);
    } else if (hw === 'surveyor_cap') {
      const cap = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.118, 0.126, 0.07, 8)),
        coatMat
      );
      cap.position.set(0, 0.23, 0);
      cap.castShadow = castShadow;
      headGroup.add(cap);
      const brim = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.164, 0.018, 0.098, 0.005, 1)),
        leatherMat
      );
      brim.position.set(0, 0.205, 0.098);
      brim.rotation.x = 0.12;
      headGroup.add(brim);
    } else if (hw === 'storm_hood') {
      const hoodShell = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.144, 0.162, 0.2, 8, 1, true, -2.1, 4.2)),
        coatMat
      );
      hoodShell.position.set(0, 0.162, -0.02);
      hoodShell.castShadow = castShadow;
      headGroup.add(hoodShell);

      if (isHighDetail) {
        const trim = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(0.136, 0.016, 5, 10, Math.PI * 1.15)),
          coatAccentMat
        );
        trim.position.set(0, 0.165, 0.056);
        trim.rotation.set(0.25, 0, -Math.PI * 0.075);
        headGroup.add(trim);
      }
    }
  };
  addHeadwear(spec.headwear);

  const headAnchorWorld = new THREE.Object3D();
  headAnchorWorld.position.set(0, 0.4, 0);
  headGroup.add(headAnchorWorld);

  // ============================================================================
  // Arms: Beveled Shoulder Seam Cap -> UpperArm -> Elbow -> Forearm -> Cuff Tab -> Hand
  // ============================================================================
  const makeArm = (side: 'left' | 'right', xOffset: number, isVossWatchArm = false) => {
    const shoulder = new THREE.Group();
    shoulder.name = `${side}_shoulder`;
    shoulder.position.set(xOffset * shoulderScale, 0.39, 0);
    torso.add(shoulder);

    // Beveled tailored shoulder seam pad eliminates ball-jointed sphere look
    const deltoid = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.092, 0.092, 0.106, 0.022, 1)),
      sleeveMat
    );
    deltoid.position.set(0, -0.014, 0);
    deltoid.castShadow = castShadow;
    shoulder.add(deltoid);

    const upper = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.053, 0.044, 0.242, 8)),
      sleeveMat
    );
    upper.position.y = -0.116;
    upper.castShadow = castShadow;
    upper.receiveShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.name = `${side}_elbow`;
    elbow.position.y = -0.23;
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.045, 0.036, 0.222, 8)),
      sleeveMat
    );
    forearm.position.y = -0.1;
    forearm.castShadow = castShadow;
    forearm.receiveShadow = true;
    elbow.add(forearm);

    const cuff = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.046, 0.042, 0.038, 8)),
      coatAccentMat
    );
    cuff.name = 'cuff';
    cuff.position.y = -0.194;
    elbow.add(cuff);

    if (isHighDetail) {
      const cuffTab = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.022, 0.012, 0.042, 0.003, 1)),
        coatMat
      );
      cuffTab.position.set(xOffset < 0 ? -0.038 : 0.038, -0.192, 0);
      elbow.add(cuffTab);
    }

    const hand = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.056, 0.066, 0.042, 0.01, 1)),
      skinMat
    );
    hand.position.set(0, -0.234, 0.005);
    hand.castShadow = castShadow;
    elbow.add(hand);

    const fingers = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.052, 0.028, 0.034, 0.006, 1)),
      skinMat
    );
    fingers.position.set(0, -0.262, 0.014);
    fingers.rotation.x = 0.28;
    elbow.add(fingers);

    const thumb = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.022, 0.034, 0.022, 0.005, 1)),
      skinMat
    );
    thumb.name = 'thumb';
    thumb.position.set(xOffset < 0 ? 0.029 : -0.029, -0.226, 0.021);
    thumb.rotation.z = xOffset < 0 ? -0.35 : 0.35;
    elbow.add(thumb);

    const handSocket = new THREE.Group();
    handSocket.name = `${side}_hand_socket`;
    handSocket.position.set(0, -0.238, 0.022);
    elbow.add(handSocket);

    if (isVossWatchArm) {
      const watch = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.022, 8)),
        mats.brass
      );
      watch.position.y = -0.174;
      elbow.add(watch);
      const watchFace = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.018, 8)), mats.paper);
      watchFace.position.set(0, -0.174, 0.042);
      elbow.add(watchFace);
    }

    return { shoulder, elbow, handSocket };
  };

  const leftArm = makeArm('left', -0.226, archetype === 'voss');
  const rightArm = makeArm('right', 0.226, false);

  // ============================================================================
  // Refined Socket-Mounted Equipment Props (zero floating / zero clipping)
  // ============================================================================

  const flashlightProp = new THREE.Group();
  flashlightProp.name = 'prop_flashlight';
  flashlightProp.position.set(0, 0.002, 0.012);
  // Default resting orientation aligns torch barrel straight outward along the hand axis
  flashlightProp.rotation.x = Math.PI;
  rightArm.handSocket.add(flashlightProp);

  const torchTail = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.019, 0.022, 0.024, 8)), mats.brass);
  torchTail.position.y = -0.056;
  flashlightProp.add(torchTail);
  const torchSwitch = new THREE.Mesh(
    trackGeo(createBeveledBoxGeometry(0.014, 0.024, 0.012, 0.003, 1)),
    mats.rustedMetal
  );
  torchSwitch.position.set(0, 0.044, -0.024);
  flashlightProp.add(torchSwitch);
  const torchBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.021, 0.132, 10)), mats.brass);
  torchBody.position.y = 0.022;
  flashlightProp.add(torchBody);
  const torchGrip = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.068, 10)), leatherMat);
  torchGrip.position.y = 0.004;
  flashlightProp.add(torchGrip);
  const torchHead = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.024, 0.056, 10)), mats.brass);
  torchHead.position.y = 0.108;
  flashlightProp.add(torchHead);
  const torchBezel = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.039, 0.0055, 6, 12)), mats.brass);
  torchBezel.rotation.x = Math.PI / 2;
  torchBezel.position.y = 0.136;
  flashlightProp.add(torchBezel);
  const flashlightLensMat = new THREE.MeshStandardMaterial({
    color: 0x2f2a20,
    emissive: 0xffe09c,
    emissiveIntensity: 0.0,
    roughness: 0.16,
    metalness: 0.12,
  });
  materialsToDispose.push(flashlightLensMat);
  const torchLens = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.035, 10)), flashlightLensMat);
  torchLens.rotation.x = -Math.PI / 2;
  torchLens.position.y = 0.136;
  flashlightProp.add(torchLens);
  const flashlightBeamOrigin = new THREE.Object3D();
  flashlightBeamOrigin.position.set(0, 0.148, 0);
  flashlightProp.add(flashlightBeamOrigin);

  const radioProp = new THREE.Group();
  radioProp.name = 'prop_radio';
  radioProp.position.set(0, 0.012, 0.018);
  radioProp.visible = false;
  rightArm.handSocket.add(radioProp);

  radioProp.add(
    new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.084, 0.136, 0.048, 0.009, 1)),
      mats.analogueElectronics
    )
  );
  const radioDial = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.058, 0.034)), mats.radioCyanGlow);
  radioDial.position.set(0, 0.032, 0.025);
  radioProp.add(radioDial);
  const radioKnob = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.022, 8)), mats.brass);
  radioKnob.position.set(-0.02, 0.074, 0);
  radioProp.add(radioKnob);
  const radioAntenna = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0038, 0.006, 0.235, 5)), mats.brass);
  radioAntenna.position.set(0.028, 0.168, 0);
  radioProp.add(radioAntenna);

  const evidenceProp = new THREE.Group();
  evidenceProp.name = 'prop_evidence';
  evidenceProp.position.set(0, 0.01, 0.026);
  evidenceProp.rotation.x = -0.32;
  evidenceProp.visible = false;
  rightArm.handSocket.add(evidenceProp);

  evidenceProp.add(
    new THREE.Mesh(trackGeo(createBeveledBoxGeometry(0.148, 0.188, 0.022, 0.005, 1)), mats.paper)
  );
  const folioSeal = new THREE.Mesh(
    trackGeo(createBeveledBoxGeometry(0.046, 0.032, 0.028, 0.004, 1)),
    mats.brass
  );
  folioSeal.position.set(0.02, -0.02, 0.004);
  evidenceProp.add(folioSeal);

  const cameraProp = new THREE.Group();
  cameraProp.name = 'prop_camera';
  cameraProp.position.set(-0.024, 0.012, 0.036);
  cameraProp.visible = false;
  rightArm.handSocket.add(cameraProp);

  cameraProp.add(
    new THREE.Mesh(trackGeo(createBeveledBoxGeometry(0.116, 0.072, 0.046, 0.008, 1)), leatherMat)
  );
  const camTop = new THREE.Mesh(
    trackGeo(createBeveledBoxGeometry(0.118, 0.02, 0.048, 0.005, 1)),
    mats.paintedSteelBike
  );
  camTop.position.y = 0.039;
  cameraProp.add(camTop);
  const camPrism = new THREE.Mesh(
    trackGeo(createBeveledBoxGeometry(0.042, 0.022, 0.038, 0.005, 1)),
    mats.paintedSteelBike
  );
  camPrism.position.set(0, 0.056, 0.002);
  cameraProp.add(camPrism);
  const camLens = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.032, 0.056, 10)), mats.brass);
  camLens.rotation.x = Math.PI / 2;
  camLens.position.set(0, -0.002, 0.046);
  cameraProp.add(camLens);
  const camGlass = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.025, 10)), mats.glass);
  camGlass.position.set(0, -0.002, 0.075);
  cameraProp.add(camGlass);

  const notebookProp = new THREE.Group();
  notebookProp.name = 'prop_notebook';
  notebookProp.position.set(0.03, 0.014, 0.028);
  notebookProp.rotation.x = -0.45;
  notebookProp.visible = false;
  leftArm.handSocket.add(notebookProp);

  notebookProp.add(
    new THREE.Mesh(trackGeo(createBeveledBoxGeometry(0.155, 0.195, 0.018, 0.004, 1)), leatherMat)
  );
  const nbPage = new THREE.Mesh(
    trackGeo(createBeveledBoxGeometry(0.138, 0.175, 0.018, 0.003, 1)),
    mats.paper
  );
  nbPage.position.z = 0.006;
  notebookProp.add(nbPage);
  const nbPen = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.006, 0.005, 0.145, 6)), mats.brass);
  nbPen.rotation.z = 0.35;
  nbPen.position.set(0.02, 0.01, 0.019);
  notebookProp.add(nbPen);

  const cassetteProp = new THREE.Group();
  cassetteProp.name = 'prop_cassette';
  cassetteProp.position.set(0, 0.01, 0.022);
  cassetteProp.visible = false;
  rightArm.handSocket.add(cassetteProp);

  cassetteProp.add(
    new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.114, 0.144, 0.044, 0.008, 1)),
      mats.analogueElectronics
    )
  );
  const casWin = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.072, 0.044)), mats.paper);
  casWin.position.set(0, 0.02, 0.023);
  cassetteProp.add(casWin);
  const casReelGeo = trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.006, 8));
  casReelGeo.rotateX(Math.PI / 2);
  [-0.018, 0.018].forEach((rx) => {
    const reel = new THREE.Mesh(casReelGeo, mats.brass);
    reel.position.set(rx, 0.02, 0.025);
    cassetteProp.add(reel);
  });

  const compassProp = new THREE.Group();
  compassProp.name = 'prop_compass';
  compassProp.position.set(0, 0.01, 0.024);
  compassProp.visible = false;
  rightArm.handSocket.add(compassProp);

  const compRing = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.054, 0.054, 0.022, 12)), mats.brass);
  compRing.rotation.x = Math.PI / 2;
  compassProp.add(compRing);
  const compDial = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.044, 12)), mats.paper);
  compDial.position.z = 0.012;
  compassProp.add(compDial);
  const compNeedle = new THREE.Mesh(
    trackGeo(createBeveledBoxGeometry(0.009, 0.06, 0.007, 0.002, 1)),
    mats.radioCyanGlow
  );
  compNeedle.position.z = 0.015;
  compNeedle.rotation.z = 0.35;
  compassProp.add(compNeedle);

  const toolProp = new THREE.Group();
  toolProp.name = 'prop_tool';
  toolProp.position.set(0, 0.005, 0.014);
  toolProp.rotation.x = Math.PI * 0.42;
  toolProp.visible = false;
  rightArm.handSocket.add(toolProp);

  const toolHandle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.016, 0.014, 0.095, 7)), leatherMat);
  toolHandle.position.y = 0.015;
  toolProp.add(toolHandle);
  const toolShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.007, 0.007, 0.132, 6)), mats.brass);
  toolShaft.position.y = 0.12;
  toolProp.add(toolShaft);
  const toolTip = new THREE.Mesh(
    trackGeo(createBeveledBoxGeometry(0.026, 0.016, 0.012, 0.003, 1)),
    mats.rustedMetal
  );
  toolTip.position.y = 0.188;
  toolProp.add(toolTip);

  const propSockets: Record<RigPropSocketId, THREE.Object3D> = {
    flashlight: rightArm.handSocket,
    radio: rightArm.handSocket,
    evidence: rightArm.handSocket,
    camera: rightArm.handSocket,
    notebook: leftArm.handSocket,
    cassette: rightArm.handSocket,
    compass: rightArm.handSocket,
    tool: rightArm.handSocket,
  };

  return {
    archetype,
    root,
    pelvis,
    torso,
    coatHem,
    headGroup,
    leftEye: leftEyeBuild.eyePivot,
    rightEye: rightEyeBuild.eyePivot,
    leftBrow,
    rightBrow,
    leftEyelid: leftEyeBuild.eyelid,
    rightEyelid: rightEyeBuild.eyelid,
    mouthLine,
    hairSwayGroup,
    baseBrowY,
    baseBrowTilt,
    baseMouthY,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHandSocket: leftArm.handSocket,
    rightHandSocket: rightArm.handSocket,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    leftAnkle: leftLeg.ankle,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    rightAnkle: rightLeg.ankle,
    scarfSeg1,
    scarfSeg2,
    flashlightProp,
    flashlightBeamOrigin,
    flashlightLensMat,
    radioProp,
    evidenceProp,
    cameraProp,
    notebookProp,
    cassetteProp,
    compassProp,
    toolProp,
    propSockets,
    hipOffsetY: HIP_OFFSET_Y,
    thighLength: THIGH_LENGTH,
    shinLength: SHIN_LENGTH,
    ankleToSole: ANKLE_TO_SOLE,
    bodyScale: heightMult,
    headAnchorWorld,
    contactShadow,
    materialsToDispose,
    geometriesToDispose,
  };
}
