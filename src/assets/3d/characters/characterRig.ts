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
  headAnchorWorld: THREE.Object3D;
  contactShadow: THREE.Mesh;
  materialsToDispose: THREE.Material[];
  geometriesToDispose: THREE.BufferGeometry[];
}

function getCoatHex(id: CharacterArchetypeId, year: YearKey): number {
  switch (id) {
    case 'voss':
      return 0x16212e;
    case 'maren':
      return 0x1d2e36;
    case 'emil':
      return 0x261d15;
    case 'hannah':
      return 0x2a232e;
    case 'lukas':
      return 0x1b2733;
    case 'jonas':
      return 0x1e252c;
    case 'daniel':
      return 0x29322c;
    case 'operator':
      return 0x132b31;
    case 'investigator':
    default:
      return year === 1920 ? 0x272017 : year === 1953 ? 0x1a282c : 0x1a2838;
  }
}

/**
 * Builds an articulated, multi-part faceted low-poly 3D character rig with
 * distinct coat, collar lapels, scarf/badge, head & hair/cap silhouette,
 * articulated knees & elbows, props, and grounded contact shadow.
 */
export function buildCharacterRig3D(
  archetype: CharacterArchetypeId,
  year: YearKey,
  mats: NoirMaterialLibrary,
  contactShadowTex: THREE.Texture,
  options: { isEcho?: boolean; castShadow?: boolean } = {}
): CharacterRig3D {
  const isEcho = options.isEcho ?? false;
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
      color: archetype === 'voss' ? 0x101822 : 0x121923,
      roughness: 0.84,
      metalness: 0.05,
      flatShading: true,
      transparent: isEcho,
      opacity: isEcho ? 0.7 : 1,
    })
  );

  const sleeveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: getCoatHex(archetype, year),
      roughness: 0.82,
      metalness: 0.08,
      flatShading: true,
      transparent: isEcho,
      opacity: isEcho ? 0.72 : 1,
    })
  );

  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: archetype === 'voss' ? 0x3b424c : archetype === 'maren' ? 0x3a2a24 : 0x1b1a1e,
      roughness: 0.88,
      metalness: 0.02,
      flatShading: true,
    })
  );

  const heightMult = archetype === 'voss' ? 1.05 : archetype === 'emil' ? 1.01 : 1.0;

  const root = new THREE.Group();
  root.scale.setScalar(heightMult);

  // Ground contact shadow
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    })
  );
  const contactShadow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.92, 0.44)), shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.014;
  root.add(contactShadow);

  // Pelvis pivot sits at hip height (y = 0.72m)
  const pelvis = new THREE.Group();
  pelvis.position.y = 0.72;
  root.add(pelvis);

  const pelvisMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.145, 0.16, 0.14, 6)), trousersMat);
  pelvisMesh.castShadow = castShadow;
  pelvisMesh.receiveShadow = true;
  pelvis.add(pelvisMesh);

  // Legs: Hip (y=0 in pelvis) -> Thigh (0.34m) -> Knee -> Shin (0.32m) -> Boot (0.06m high)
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

    const boot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.095, 0.075, 0.19)), mats.leather);
    boot.position.set(0, -0.32, 0.045);
    boot.castShadow = castShadow;
    knee.add(boot);

    return { hip, knee };
  };

  const leftLeg = makeLeg(-0.088);
  const rightLeg = makeLeg(0.088);

  // Torso pivots up from pelvis
  const torso = new THREE.Group();
  torso.position.y = 0.06;
  pelvis.add(torso);

  // Angular trench coat chest & flared lower skirt
  const chestGeo = trackGeo(new THREE.CylinderGeometry(0.185, 0.145, 0.42, 6));
  const chestMesh = new THREE.Mesh(chestGeo, coatMat);
  chestMesh.scale.set(1.08, 1, 0.72);
  chestMesh.position.y = 0.22;
  chestMesh.castShadow = castShadow;
  chestMesh.receiveShadow = true;
  torso.add(chestMesh);

  const coatSkirtGeo = trackGeo(new THREE.CylinderGeometry(0.155, 0.225, 0.34, 6, 1, true));
  const coatSkirt = new THREE.Mesh(coatSkirtGeo, coatMat);
  coatSkirt.scale.set(1.06, 1, 0.74);
  coatSkirt.position.y = -0.05;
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
    // Belt + crossbody leather cassette satchel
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
    // Brass patrol badge + Sam Browne belt
    const badge = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.026, 0.022, 0.014, 5)), mats.brass);
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0.082, 0.31, 0.12);
    torso.add(badge);

    const belt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.045, 6)), mats.leather);
    belt.scale.set(1.08, 1, 0.74);
    belt.position.y = 0.04;
    torso.add(belt);
  }

  // Flowing two-segment scarf (Investigator / Daniel / Hannah)
  const scarfSeg1 = new THREE.Group();
  scarfSeg1.position.set(0, 0.43, -0.04);
  torso.add(scarfSeg1);

  const scarfSeg2 = new THREE.Group();
  scarfSeg2.position.set(0, -0.06, -0.15);
  scarfSeg1.add(scarfSeg2);

  if (archetype === 'investigator' || archetype === 'daniel' || archetype === 'hannah') {
    const scarfCollar = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.115, 0.135, 0.07, 6)),
      mats.fabricScarf
    );
    scarfCollar.position.set(0, 0.435, 0);
    torso.add(scarfCollar);

    const tail1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.085, 0.045, 0.18)), mats.fabricScarf);
    tail1.position.set(0, -0.025, -0.09);
    tail1.rotation.x = 0.28;
    scarfSeg1.add(tail1);

    const tail2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.072, 0.035, 0.16)), mats.fabricScarf);
    tail2.position.set(0, -0.02, -0.08);
    tail2.rotation.x = 0.35;
    scarfSeg2.add(tail2);
  }

  // Head group with neck, faceted chin/cranium, nose bridge, and headwear
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.47, 0);
  torso.add(headGroup);

  const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.048, 0.055, 0.08, 6)), mats.skinNoir);
  neck.position.y = 0.03;
  headGroup.add(neck);

  // Stylized low-poly head (slight elongated diamond cranium + jaw)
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
  hairCap.scale.set(0.92, 0.78, 0.98);
  hairCap.position.set(0, 0.19, -0.015);
  hairCap.castShadow = castShadow;
  headGroup.add(hairCap);

  if (archetype === 'investigator' || archetype === 'operator' || archetype === 'daniel') {
    // 1986 Walkman-style amber/steel headphones
    const band = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.118, 0.013, 5, 10, Math.PI)), mats.brass);
    band.rotation.y = Math.PI / 2;
    band.position.y = 0.16;
    headGroup.add(band);

    const earCupGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.025, 6));
    const leftEar = new THREE.Mesh(earCupGeo, mats.brass);
    leftEar.rotation.z = Math.PI / 2;
    leftEar.position.set(-0.115, 0.14, 0);
    headGroup.add(leftEar);

    const rightEar = new THREE.Mesh(earCupGeo, mats.brass);
    rightEar.rotation.z = Math.PI / 2;
    rightEar.position.set(0.115, 0.14, 0);
    headGroup.add(rightEar);
  } else if (archetype === 'voss') {
    // County police peaked cap
    const crown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.13, 0.11, 0.075, 7)), mats.paintedSteelCruiser);
    crown.position.set(0, 0.245, 0);
    crown.castShadow = castShadow;
    headGroup.add(crown);

    const visor = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.125, 0.125, 0.015, 7, 1, false, -0.8, 1.6)), mats.leather);
    visor.position.set(0, 0.21, 0.035);
    visor.rotation.x = 0.16;
    headGroup.add(visor);

    const capBadge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.025, 0.032, 0.014)), mats.brass);
    capBadge.position.set(0, 0.25, 0.118);
    headGroup.add(capBadge);
  }

  const headAnchorWorld = new THREE.Object3D();
  headAnchorWorld.position.set(0, 0.38, 0);
  headGroup.add(headAnchorWorld);

  // Arms: Shoulder -> UpperArm (0.24m) -> Elbow -> Forearm (0.22m) -> Hand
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

    const hand = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.038, 0)), mats.skinNoir);
    hand.position.y = -0.22;
    elbow.add(hand);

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

  // Right-hand handheld Pocket Radio prop (shown when pose === 'radio' or 'pickup')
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
    headAnchorWorld,
    contactShadow,
    materialsToDispose,
    geometriesToDispose,
  };
}
