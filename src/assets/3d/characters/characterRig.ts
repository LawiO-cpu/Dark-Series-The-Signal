import * as THREE from 'three';
import type { YearKey } from '../../../types/game';
import type { NoirMaterialLibrary } from '../materials/noirMaterials';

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

export interface CharacterRig3D {
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  headGroup: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  scarfSeg1: THREE.Group;
  scarfSeg2: THREE.Group;
  flashlightProp: THREE.Group;
  flashlightBeamOrigin: THREE.Object3D;
  radioProp: THREE.Group;
  evidenceProp: THREE.Group;
  cameraProp: THREE.Group;
  notebookProp: THREE.Group;
  cassetteProp: THREE.Group;
  compassProp: THREE.Group;
  headAnchorWorld: THREE.Object3D;
  contactShadow: THREE.Mesh;
  materialsToDispose: THREE.Material[];
  geometriesToDispose: THREE.BufferGeometry[];
}

export interface CharacterBodyProportions {
  heightScale: number;
  chestWidthScale: number;
  shortJacket: boolean;
}

export function getCharacterBodyProportions(id: CharacterArchetypeId): CharacterBodyProportions {
  switch (id) {
    case 'voss':
      return { heightScale: 1.05, chestWidthScale: 1.1, shortJacket: false };
    case 'emil':
      return { heightScale: 1.01, chestWidthScale: 1.06, shortJacket: false };
    case 'lukas':
      return { heightScale: 1.02, chestWidthScale: 0.99, shortJacket: false };
    case 'jonas':
      return { heightScale: 1.03, chestWidthScale: 1.14, shortJacket: false };
    case 'operator':
      return { heightScale: 1.02, chestWidthScale: 1.02, shortJacket: false };
    case 'maren':
      return { heightScale: 0.96, chestWidthScale: 0.97, shortJacket: false };
    case 'hannah':
      return { heightScale: 0.95, chestWidthScale: 0.94, shortJacket: true };
    case 'daniel':
      return { heightScale: 0.87, chestWidthScale: 0.92, shortJacket: true };
    case 'investigator':
    default:
      return { heightScale: 1.0, chestWidthScale: 1.05, shortJacket: false };
  }
}

function getCoatHex(id: CharacterArchetypeId, year: YearKey): number {
  switch (id) {
    case 'voss':
      return year === 1953 ? 0x222c34 : 0x16212e;
    case 'maren':
      return year === 2019 ? 0x25303d : year === 1953 ? 0x26383b : 0x1d2e36;
    case 'emil':
      return 0x2d2117;
    case 'hannah':
      return 0x352536;
    case 'lukas':
      return 0x1b2733;
    case 'jonas':
      return 0x1e252c;
    case 'daniel':
      return 0x2b3b32;
    case 'operator':
      return 0x132b31;
    case 'investigator':
    default:
      return year === 1920 ? 0x272017 : year === 1953 ? 0x1a282c : year === 2019 ? 0x18212e : 0x1a2838;
  }
}

function getHairHex(id: CharacterArchetypeId, year: YearKey): number {
  switch (id) {
    case 'voss':
      return year === 1953 ? 0x2a2d34 : 0x4c5460;
    case 'maren':
      return year === 2019 ? 0x727882 : 0x3a2a24;
    case 'emil':
      return 0x3e322a;
    case 'hannah':
      return 0x291a20;
    case 'daniel':
      return 0x2e231c;
    case 'lukas':
      return 0x362b22;
    case 'jonas':
      return 0x252a30;
    case 'operator':
      return 0x17242b;
    default:
      return 0x1b1a1e;
  }
}

function getHeightScale(id: CharacterArchetypeId): number {
  return getCharacterBodyProportions(id).heightScale;
}

/**
 * Builds an articulated, multi-part faceted low-poly 3D character rig with
 * canonical era/character proportions, distinctive outerwear (aprons, coats,
 * jackets, badges, scarves), sculpted headwear/hair/glasses, articulated limbs,
 * held props, and grounded contact shadow.
 */
export function buildCharacterRig3D(
  archetype: CharacterArchetypeId,
  year: YearKey,
  mats: NoirMaterialLibrary,
  contactShadowTex: THREE.Texture,
  options: { isEcho?: boolean; castShadow?: boolean } = {}
): CharacterRig3D {
  const isEcho = options.isEcho ?? archetype === 'operator';
  const castShadow = options.castShadow ?? true;
  const materialsToDispose: THREE.Material[] = [];
  const geometriesToDispose: THREE.BufferGeometry[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometriesToDispose.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materialsToDispose.push(m);
    return m;
  };

  const coatMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: getCoatHex(archetype, year),
      roughness: 0.86,
      metalness: 0.06,
      flatShading: true,
      transparent: isEcho,
      opacity: isEcho ? 0.72 : 1,
      emissive: isEcho ? 0x2a666b : 0x000000,
      emissiveIntensity: isEcho ? 0.35 : 0,
    })
  );

  const trousersMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: archetype === 'voss' ? 0x101822 : archetype === 'emil' ? 0x1a1511 : 0x121923,
      roughness: 0.84,
      metalness: 0.05,
      flatShading: true,
      transparent: isEcho,
      opacity: isEcho ? 0.7 : 1,
    })
  );

  const sleeveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: archetype === 'emil' ? 0x8d8374 : getCoatHex(archetype, year),
      roughness: 0.82,
      metalness: 0.08,
      flatShading: true,
      transparent: isEcho,
      opacity: isEcho ? 0.72 : 1,
    })
  );

  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: getHairHex(archetype, year),
      roughness: 0.88,
      metalness: 0.02,
      flatShading: true,
      transparent: isEcho,
      opacity: isEcho ? 0.82 : 1,
    })
  );

  const heightMult = getHeightScale(archetype);

  const root = new THREE.Group();
  root.scale.setScalar(heightMult);

  // Ground contact shadow
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: isEcho ? 0.45 : 0.75,
      depthWrite: false,
    })
  );
  const contactShadow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.04, 0.52)), shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.012;
  root.add(contactShadow);

  // Pelvis pivot sits at hip height (y = 0.72m)
  const pelvis = new THREE.Group();
  pelvis.position.y = 0.72;
  root.add(pelvis);

  const pelvisMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.145, 0.16, 0.14, 6)), trousersMat);
  pelvisMesh.castShadow = castShadow;
  pelvisMesh.receiveShadow = true;
  pelvis.add(pelvisMesh);

  // Legs: Hip -> Thigh -> Knee -> Shin -> Boot
  const makeLeg = (xOffset: number) => {
    const hip = new THREE.Group();
    hip.position.set(xOffset, -0.02, 0);
    pelvis.add(hip);

    const thigh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.064, 0.052, 0.34, 6)), trousersMat);
    thigh.position.y = -0.17;
    thigh.castShadow = castShadow;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.34;
    hip.add(knee);

    const shin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.052, 0.042, 0.31, 6)), trousersMat);
    shin.position.y = -0.155;
    shin.castShadow = castShadow;
    knee.add(shin);

    const bootCuff = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.052, 0.05, 0.045, 6)), mats.leather);
    bootCuff.position.set(0, -0.285, 0);
    bootCuff.castShadow = castShadow;
    knee.add(bootCuff);

    const boot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.092, 0.068, 0.17)), mats.leather);
    boot.position.set(0, -0.322, 0.032);
    boot.castShadow = castShadow;
    knee.add(boot);

    const toeCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.082, 0.048, 0.065)), mats.leather);
    toeCap.position.set(0, -0.332, 0.125);
    knee.add(toeCap);

    return { hip, knee };
  };

  const leftLeg = makeLeg(-0.088);
  const rightLeg = makeLeg(0.088);

  // Torso pivots up from pelvis
  const torso = new THREE.Group();
  torso.position.y = 0.06;
  pelvis.add(torso);

  const proportions = getCharacterBodyProportions(archetype);
  const chestWidthScale = proportions.chestWidthScale;
  const chestGeo = trackGeo(new THREE.CylinderGeometry(0.185, 0.145, 0.42, 6));
  const chestMesh = new THREE.Mesh(chestGeo, coatMat);
  chestMesh.scale.set(chestWidthScale, 1, 0.72);
  chestMesh.position.y = 0.22;
  chestMesh.castShadow = castShadow;
  chestMesh.receiveShadow = true;
  torso.add(chestMesh);

  // Longer trench coat for Investigator, Voss, Maren, Lukas, Jonas, Operator; shorter jacket for Daniel/Hannah
  const isShortJacket = proportions.shortJacket;
  const coatSkirtGeo = trackGeo(
    new THREE.CylinderGeometry(0.155, isShortJacket ? 0.185 : 0.225, isShortJacket ? 0.18 : 0.34, 6, 1, true)
  );
  const coatSkirt = new THREE.Mesh(coatSkirtGeo, coatMat);
  coatSkirt.scale.set(chestWidthScale, 1, 0.74);
  coatSkirt.position.y = isShortJacket ? 0.01 : -0.05;
  coatSkirt.castShadow = castShadow;
  torso.add(coatSkirt);

  // Coat collar lapels
  const lapelGeo = trackGeo(new THREE.BoxGeometry(0.07, 0.15, 0.03));
  const leftLapel = new THREE.Mesh(lapelGeo, mats.paintedSteelDark);
  leftLapel.position.set(-0.055, 0.36, 0.11);
  leftLapel.rotation.z = -0.35;
  torso.add(leftLapel);

  const rightLapel = new THREE.Mesh(lapelGeo, mats.paintedSteelDark);
  rightLapel.position.set(0.055, 0.36, 0.11);
  rightLapel.rotation.z = 0.35;
  torso.add(rightLapel);

  // Archetype torso storytelling details
  if (archetype === 'investigator') {
    const belt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.156, 0.156, 0.04, 6)), mats.leather);
    belt.scale.set(1.08, 1, 0.74);
    belt.position.y = 0.04;
    torso.add(belt);

    const strap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.03, 0.45, 0.025)), mats.leather);
    strap.position.set(0, 0.22, 0.115);
    strap.rotation.z = 0.65;
    torso.add(strap);

    const satchel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.13, 0.16, 0.07)), mats.leather);
    satchel.position.set(-0.18, 0.02, -0.02);
    satchel.castShadow = castShadow;
    torso.add(satchel);

    const packLight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.026, 0.026, 0.015)), mats.radioCyanGlow);
    packLight.position.set(-0.19, 0.04, 0.02);
    torso.add(packLight);
  } else if (archetype === 'voss') {
    const badge = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.026, 0.022, 0.014, 5)), mats.brass);
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0.082, 0.31, 0.12);
    torso.add(badge);

    const belt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.045, 6)), mats.leather);
    belt.scale.set(1.08, 1, 0.74);
    belt.position.y = 0.04;
    torso.add(belt);
  } else if (archetype === 'emil') {
    // 1920 Workshop Leather Apron & Pocket Watch Chain
    const apron = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.56, 0.03)), mats.leather);
    apron.position.set(0, 0.07, 0.12);
    apron.castShadow = castShadow;
    torso.add(apron);

    const chain = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.065, 0.006, 4, 8, Math.PI)), mats.brass);
    chain.rotation.z = Math.PI;
    chain.position.set(0.02, 0.16, 0.14);
    torso.add(chain);
  } else if (archetype === 'maren') {
    // Brass diamond locket & archival coat scarf
    const locket = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.024, 0)), mats.brass);
    locket.position.set(0, 0.33, 0.128);
    torso.add(locket);

    const satchel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.15, 0.055)), mats.leather);
    satchel.position.set(0.17, 0.03, -0.02);
    torso.add(satchel);
  } else if (archetype === 'hannah') {
    // Arcade token pouch & brass lanyard pin
    const badge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.042, 0.028, 0.014)), mats.eraAccent);
    badge.position.set(-0.075, 0.31, 0.12);
    torso.add(badge);

    const pouch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.11, 0.05)), mats.leather);
    pouch.position.set(-0.16, 0.05, 0.02);
    torso.add(pouch);
  } else if (archetype === 'daniel') {
    // Small shoulder backpack
    const pack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 0.28, 0.11)), mats.paintedSteelDark);
    pack.position.set(0, 0.22, -0.14);
    pack.castShadow = castShadow;
    torso.add(pack);
  } else if (archetype === 'lukas') {
    // 1953 Surveyor utility harness + slung cylindrical blueprint tube + brass plumb bob
    const harness = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.035, 0.44, 0.03)), mats.leather);
    harness.position.set(0, 0.22, 0.115);
    harness.rotation.z = -0.55;
    torso.add(harness);

    const blueprintTube = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.044, 0.044, 0.56, 7)), mats.paper);
    blueprintTube.position.set(-0.04, 0.22, -0.15);
    blueprintTube.rotation.z = -0.58;
    blueprintTube.castShadow = castShadow;
    torso.add(blueprintTube);

    const plumbBob = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.022, 0.048, 5)), mats.brass);
    plumbBob.rotation.x = Math.PI;
    plumbBob.position.set(0.12, 0.08, 0.1);
    torso.add(plumbBob);
  } else if (archetype === 'jonas') {
    // Heavy storm parka high collar & utility waist lamp pack
    const collarCowl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.145, 0.175, 0.12, 7, 1, true)), coatMat);
    collarCowl.position.set(0, 0.43, -0.01);
    torso.add(collarCowl);

    const belt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.165, 0.165, 0.045, 6)), mats.leather);
    belt.scale.set(chestWidthScale, 1, 0.74);
    belt.position.y = 0.04;
    torso.add(belt);

    const pocketLamp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.075, 0.11, 0.06)), mats.rustedMetal);
    pocketLamp.position.set(0.17, 0.04, 0.04);
    torso.add(pocketLamp);
  } else if (archetype === 'operator') {
    // Translucent temporal carrier arc + chest telemetry node
    const chestNode = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.032, 0)), mats.temporalCorruption);
    chestNode.position.set(0, 0.28, 0.126);
    torso.add(chestNode);
  }

  // Flowing two-segment scarf
  const scarfSeg1 = new THREE.Group();
  scarfSeg1.position.set(0, 0.43, -0.04);
  torso.add(scarfSeg1);

  const scarfSeg2 = new THREE.Group();
  scarfSeg2.position.set(0, -0.06, -0.15);
  scarfSeg1.add(scarfSeg2);

  if (archetype === 'investigator' || archetype === 'daniel' || archetype === 'hannah' || archetype === 'maren') {
    const scarfMat = archetype === 'maren' ? mats.eraAccent : mats.fabricScarf;
    const scarfCollar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.115, 0.135, 0.07, 6)), scarfMat);
    scarfCollar.position.set(0, 0.435, 0);
    torso.add(scarfCollar);

    const tail1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.085, 0.045, 0.18)), scarfMat);
    tail1.position.set(0, -0.025, -0.09);
    tail1.rotation.x = 0.28;
    scarfSeg1.add(tail1);

    const tail2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.072, 0.035, 0.16)), scarfMat);
    tail2.position.set(0, -0.02, -0.08);
    tail2.rotation.x = 0.35;
    scarfSeg2.add(tail2);
  }

  // Head group with neck, faceted cranium, nose bridge, hair & distinct accessories
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.47, 0);
  torso.add(headGroup);

  const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.048, 0.055, 0.08, 6)), mats.skinNoir);
  neck.position.y = 0.03;
  headGroup.add(neck);

  const skull = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.118, 0)), mats.skinNoir);
  skull.scale.set(0.88, 1.08, 0.94);
  skull.position.y = 0.14;
  skull.castShadow = castShadow;
  headGroup.add(skull);

  const nose = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.022, 0.055, 4)), mats.skinNoir);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, 0.135, 0.112);
  headGroup.add(nose);

  const hairCap = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.122, 0)), hairMat);
  hairCap.scale.set(archetype === 'maren' || archetype === 'hannah' ? 1.02 : 0.92, 0.78, 0.98);
  hairCap.position.set(0, 0.19, -0.015);
  hairCap.castShadow = castShadow;
  headGroup.add(hairCap);

  if (archetype === 'maren' || archetype === 'hannah') {
    // Low-poly side hair drape
    const backHair = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.19, 0.16, 0.11)), hairMat);
    backHair.position.set(0, 0.11, -0.065);
    headGroup.add(backHair);
  }

  if (archetype === 'emil') {
    // 1920 Spectacles + faceted beard
    const beard = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.075, 0.12, 5)), hairMat);
    beard.rotation.x = Math.PI;
    beard.position.set(0, 0.07, 0.055);
    headGroup.add(beard);

    const specGeo = trackGeo(new THREE.TorusGeometry(0.025, 0.004, 4, 8));
    const lSpec = new THREE.Mesh(specGeo, mats.brass);
    lSpec.position.set(-0.036, 0.155, 0.105);
    headGroup.add(lSpec);
    const rSpec = new THREE.Mesh(specGeo, mats.brass);
    rSpec.position.set(0.036, 0.155, 0.105);
    headGroup.add(rSpec);
  } else if (archetype === 'maren') {
    // Thin glasses bridge
    const specGeo = trackGeo(new THREE.TorusGeometry(0.024, 0.0035, 4, 8));
    const lSpec = new THREE.Mesh(specGeo, mats.brass);
    lSpec.position.set(-0.036, 0.155, 0.104);
    headGroup.add(lSpec);
    const rSpec = new THREE.Mesh(specGeo, mats.brass);
    rSpec.position.set(0.036, 0.155, 0.104);
    headGroup.add(rSpec);
  }

  if (archetype === 'investigator' || archetype === 'operator' || archetype === 'daniel') {
    const bandMat = archetype === 'operator' ? mats.radioCyanGlow : mats.brass;
    const band = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.118, 0.013, 5, 10, Math.PI)), bandMat);
    band.rotation.y = Math.PI / 2;
    band.position.y = 0.16;
    headGroup.add(band);

    const earCupGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.025, 6));
    const leftEar = new THREE.Mesh(earCupGeo, bandMat);
    leftEar.rotation.z = Math.PI / 2;
    leftEar.position.set(-0.115, 0.14, 0);
    headGroup.add(leftEar);

    const rightEar = new THREE.Mesh(earCupGeo, bandMat);
    rightEar.rotation.z = Math.PI / 2;
    rightEar.position.set(0.115, 0.14, 0);
    headGroup.add(rightEar);

    if (archetype === 'operator') {
      // Glowing cyan/amber frequency visor strip
      const visor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.036, 0.04)), mats.radioCyanGlow);
      visor.position.set(0, 0.155, 0.1);
      headGroup.add(visor);
    }
  } else if (archetype === 'voss' && year !== 1953) {
    // 1986 County police peaked cap
    const crown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.13, 0.11, 0.075, 7)), mats.paintedSteelCruiser);
    crown.position.set(0, 0.245, 0);
    crown.castShadow = castShadow;
    headGroup.add(crown);

    const visor = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.125, 0.125, 0.015, 7, 1, false, -0.8, 1.6)),
      mats.leather
    );
    visor.position.set(0, 0.21, 0.035);
    visor.rotation.x = 0.16;
    headGroup.add(visor);

    const capBadge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.025, 0.032, 0.014)), mats.brass);
    capBadge.position.set(0, 0.25, 0.118);
    headGroup.add(capBadge);
  } else if (archetype === 'voss' && year === 1953) {
    // 1953 Clinical Investigator brimmed fedora
    const brim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.015, 8)), mats.leather);
    brim.position.set(0, 0.225, 0.01);
    headGroup.add(brim);
    const hatCrown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.115, 0.08, 7)), coatMat);
    hatCrown.position.set(0, 0.265, 0);
    headGroup.add(hatCrown);
  } else if (archetype === 'lukas') {
    // Surveyor cloth cap & visor
    const cap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.115, 0.122, 0.065, 7)), coatMat);
    cap.position.set(0, 0.23, 0);
    headGroup.add(cap);
    const brim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.016, 0.09)), mats.leather);
    brim.position.set(0, 0.205, 0.095);
    brim.rotation.x = 0.12;
    headGroup.add(brim);
  } else if (archetype === 'jonas') {
    // Dropped storm hood frame + weathered brow
    const hoodShell = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.138, 0.155, 0.19, 7, 1, true, -2.1, 4.2)), coatMat);
    hoodShell.position.set(0, 0.16, -0.02);
    headGroup.add(hoodShell);
  }

  const headAnchorWorld = new THREE.Object3D();
  headAnchorWorld.position.set(0, 0.38, 0);
  headGroup.add(headAnchorWorld);

  // Arms: Shoulder -> UpperArm -> Elbow -> Forearm -> Hand
  const makeArm = (xOffset: number, isVossWatchArm = false) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(xOffset, 0.39, 0);
    torso.add(shoulder);

    const upper = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.052, 0.044, 0.24, 6)), sleeveMat);
    upper.position.y = -0.11;
    upper.castShadow = castShadow;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.23;
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.044, 0.035, 0.22, 6)), sleeveMat);
    forearm.position.y = -0.1;
    forearm.castShadow = castShadow;
    elbow.add(forearm);

    const cuff = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.04, 0.034, 6)), mats.paintedSteelDark);
    cuff.position.y = -0.195;
    elbow.add(cuff);

    const hand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.054, 0.064, 0.042)), mats.skinNoir);
    hand.position.set(0, -0.232, 0.004);
    elbow.add(hand);

    const thumb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.022, 0.032, 0.022)), mats.skinNoir);
    thumb.position.set(xOffset < 0 ? 0.028 : -0.028, -0.222, 0.02);
    thumb.rotation.z = xOffset < 0 ? -0.35 : 0.35;
    elbow.add(thumb);

    if (isVossWatchArm) {
      const watch = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.022, 6)), mats.brass);
      watch.position.y = -0.175;
      elbow.add(watch);
    }

    return { shoulder, elbow };
  };

  const leftArm = makeArm(-0.225, archetype === 'voss');
  const rightArm = makeArm(0.225, false);

  // Right-hand brass flashlight prop
  const flashlightProp = new THREE.Group();
  flashlightProp.position.set(0, -0.225, 0.02);
  flashlightProp.rotation.x = Math.PI / 2;
  rightArm.elbow.add(flashlightProp);

  const torchBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.02, 0.14, 6)), mats.brass);
  torchBody.position.y = 0.03;
  flashlightProp.add(torchBody);

  const torchHead = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.024, 0.05, 6)), mats.brass);
  torchHead.position.y = 0.11;
  flashlightProp.add(torchHead);

  const torchLens = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.031, 6)), mats.headlightGlow);
  torchLens.rotation.x = -Math.PI / 2;
  torchLens.position.y = 0.136;
  flashlightProp.add(torchLens);

  const flashlightBeamOrigin = new THREE.Object3D();
  flashlightBeamOrigin.position.set(0, 0.15, 0);
  flashlightProp.add(flashlightBeamOrigin);

  // Right-hand handheld Pocket Radio prop
  const radioProp = new THREE.Group();
  radioProp.position.set(0, -0.22, 0.03);
  radioProp.visible = false;
  rightArm.elbow.add(radioProp);

  const radioBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.13, 0.045)), mats.analogueElectronics);
  radioProp.add(radioBody);

  const radioDial = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.055, 0.032)), mats.radioCyanGlow);
  radioDial.position.set(0, 0.028, 0.024);
  radioProp.add(radioDial);

  const radioAntenna = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.004, 0.006, 0.22, 4)), mats.brass);
  radioAntenna.position.set(0.028, 0.16, 0);
  radioProp.add(radioAntenna);

  // Right-hand Manila Evidence Folio / Document Prop (shown during present_evidence beats)
  const evidenceProp = new THREE.Group();
  evidenceProp.position.set(0, -0.22, 0.04);
  evidenceProp.rotation.x = -0.35;
  evidenceProp.visible = false;
  rightArm.elbow.add(evidenceProp);

  const folioMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.18, 0.022)), mats.paper);
  evidenceProp.add(folioMesh);
  const folioSeal = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.045, 0.032, 0.026)), mats.brass);
  folioSeal.position.set(0.02, -0.02, 0.004);
  evidenceProp.add(folioSeal);

  // Right-hand 1986 SLR Field Camera prop
  const cameraProp = new THREE.Group();
  cameraProp.position.set(-0.02, -0.22, 0.05);
  cameraProp.visible = false;
  rightArm.elbow.add(cameraProp);

  const camBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.068, 0.042)), mats.leather);
  cameraProp.add(camBody);
  const camTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.112, 0.018, 0.044)), mats.paintedSteelBike);
  camTop.position.y = 0.036;
  cameraProp.add(camTop);
  const camLens = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.03, 0.055, 8)), mats.brass);
  camLens.rotation.x = Math.PI / 2;
  camLens.position.set(0, -0.002, 0.045);
  cameraProp.add(camLens);

  // Right-hand Investigation Field Notebook prop
  const notebookProp = new THREE.Group();
  notebookProp.position.set(-0.02, -0.22, 0.04);
  notebookProp.rotation.x = -0.45;
  notebookProp.visible = false;
  rightArm.elbow.add(notebookProp);

  const nbCover = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.15, 0.19, 0.016)), mats.leather);
  notebookProp.add(nbCover);
  const nbPage = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.135, 0.17, 0.018)), mats.paper);
  nbPage.position.z = 0.005;
  notebookProp.add(nbPage);
  const nbPen = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.006, 0.005, 0.14, 5)), mats.brass);
  nbPen.rotation.z = 0.35;
  nbPen.position.set(0.02, 0.01, 0.018);
  notebookProp.add(nbPen);

  // Right-hand Portable Cassette Recorder prop
  const cassetteProp = new THREE.Group();
  cassetteProp.position.set(0, -0.22, 0.04);
  cassetteProp.visible = false;
  rightArm.elbow.add(cassetteProp);

  const casBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.14, 0.04)), mats.analogueElectronics);
  cassetteProp.add(casBody);
  const casWin = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.07, 0.042)), mats.paper);
  casWin.position.set(0, 0.02, 0.022);
  cassetteProp.add(casWin);

  // Right-hand Brass Pocket Compass prop
  const compassProp = new THREE.Group();
  compassProp.position.set(0, -0.22, 0.04);
  compassProp.visible = false;
  rightArm.elbow.add(compassProp);

  const compRing = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 0.02, 10)), mats.brass);
  compRing.rotation.x = Math.PI / 2;
  compassProp.add(compRing);
  const compDial = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.042, 10)), mats.paper);
  compDial.position.z = 0.011;
  compassProp.add(compDial);
  const compNeedle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.008, 0.058, 0.006)), mats.radioCyanGlow);
  compNeedle.position.z = 0.014;
  compNeedle.rotation.z = 0.35;
  compassProp.add(compNeedle);

  return {
    root,
    pelvis,
    torso,
    headGroup,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    scarfSeg1,
    scarfSeg2,
    flashlightProp,
    flashlightBeamOrigin,
    radioProp,
    evidenceProp,
    cameraProp,
    notebookProp,
    cassetteProp,
    compassProp,
    headAnchorWorld,
    contactShadow,
    materialsToDispose,
    geometriesToDispose,
  };
}
