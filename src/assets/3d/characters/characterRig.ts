import * as THREE from 'three';
import type { GraphicsPreset, YearKey } from '../../../types/game';
import type { NoirMaterialLibrary } from '../materials/noirMaterials';
import { createBeveledBoxGeometry } from '../geometry/chamferedGeometry';
import {
  CHARACTER_ART_BIBLE,
  resolveCharacterArtSpec,
  type CharacterHairStyleId,
  type CharacterHeadwearId,
  type CharacterProportionProfile,
} from './characterArtBible';
import { createCharacterPbrMaterials } from '../materials/characterMaterials3D';
import {
  createAnatomicalLatheGeometry,
  createDrapedCoatSkirtGeometry,
  createSculptedBootUpperGeometry,
  createSculptedEarGeometry,
  createSculptedEyebrowGeometry,
  createSculptedFacialHairGeometry,
  createSculptedHairCapGeometry,
  createSculptedHeadGeometry,
  createSculptedLipsGeometry,
  createSculptedMouthCreaseGeometry,
  createSculptedNeckTransitionGeometry,
  createSculptedNoseGeometry,
  createSculptedPalmGeometry,
} from './stylizedCharacterGeometry';
import {
  buildArticulatedHandGroup,
  buildFlagshipSkinnedBody,
  FLAGSHIP_SHOULDER_BASE_X,
  SKINNED_BONE_INDEX,
  type ArticulatedHandRig,
  type SkinnedCharacterHandle,
} from './skinnedCharacterBuilder';
import {
  buildHandcraftedAlmondEyes,
  buildHumanV4HairGroup,
  computeHandcraftedHeadLandmarks,
  createHandcraftedEarGeometry,
  createHandcraftedEyebrowGeometry,
  createHandcraftedHeadGeometry,
  createHandcraftedLipPatchGeometry,
  createHandcraftedOralCreaseGeometry,
  createHumanV4Materials,
} from './handcraftedHumanCore';
import {
  buildPaneledTrenchCoatSkinnedMeshes,
  buildPaneledTrenchCoatUpperAndDetails,
} from './handcraftedCoatPanels';
import {
  buildFlagshipHeadwear,
  buildModularWardrobeGarment,
  mergeStaticMeshesByMaterial,
} from './flagshipCharacterMaster';
import {
  buildMarenSculpturalHairGroup,
  buildMarenStructuredWardrobeGroup,
  buildMarenWireSpectacles,
  createMarenIndexedHeadGeometry,
  createMarenIntegratedLipGeometry,
  createMarenOralCreaseGeometry,
  createMarenV3Materials,
  MAREN_V3_LANDMARKS,
} from './marenPrototypeV3';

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
  leftLowerLid?: THREE.Mesh;
  rightLowerLid?: THREE.Mesh;
  mouthLine: THREE.Mesh;
  /** Sculpted mid-poly head mesh carrying GPU facial morph targets on Balanced/Cinematic tiers. */
  headMorphMesh?: THREE.Mesh;
  hairSwayGroup: THREE.Group;
  baseBrowY: number;
  baseBrowTilt: number;
  baseMouthY: number;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  leftWrist?: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  rightWrist?: THREE.Group;
  leftHandSocket: THREE.Group;
  rightHandSocket: THREE.Group;
  /** Articulated 5-digit finger/thumb grip handles on flagship skinned rigs. */
  leftHandGrip?: ArticulatedHandRig;
  rightHandGrip?: ArticulatedHandRig;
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
  /** Indicates whether this rig uses real 17-bone GPU SkinnedMesh deformation or segmented fallback. */
  rigMode: 'skinned_skeleton' | 'segmented_procedural';
  /** Active 17-bone SkinnedMesh skeleton handle on flagship rigs (Investigator & Voss). */
  skinnedHandle?: SkinnedCharacterHandle;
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
 * Builds an articulated, smooth-shaded mid-poly Cinematic Stylized Realism 3D character rig
 * designed to stand convincingly inside Low-Poly Temporal Noir environments:
 * - Sculpted anatomical head (cranium, temples, brow bossing, orbital hollows, cheekbones,
 *   tapered jawline, chin, integrated nose & Cupid's-bow lips) with 5 GPU morph targets on
 *   Balanced & Cinematic quality tiers
 * - Smooth curved eyeballs with radial iris fibers, glossy corneal clearcoat & blinking lids
 * - Anatomical lathe torso, waist taper, clavicle yoke, draped wool coat skirt, and limbs
 * - Contoured rounded leather boots, sculpted palms/fingers/thumbs, and fitted hairstyles
 * - Preserves all canonical joints, equipment sockets, era variants, and silhouette accessories
 * - Quality tiers (`performance` / `balanced` / `cinematic`) scaling vertex density & PBR maps
 */
export function buildCharacterRig3D(
  archetype: CharacterArchetypeId,
  year: YearKey,
  mats: NoirMaterialLibrary,
  contactShadowTex: THREE.Texture,
  options: {
    isEcho?: boolean;
    castShadow?: boolean;
    quality?: GraphicsPreset;
    forceProcedural?: boolean;
    /** Renaissance 2.0 / Project HUMAN prototype switch (`v2` | `v3_maren_prototype` | `human_v4`). */
    characterPrototype?: 'v2' | 'v3_maren_prototype' | 'human_v4';
    proportionOverrides?: Partial<CharacterProportionProfile>;
  } = {}
): CharacterRig3D {
  const isEcho = options.isEcho ?? archetype === 'operator';
  const castShadow = options.castShadow ?? true;
  const quality: GraphicsPreset = options.quality ?? 'balanced';
  const isHighDetail = quality !== 'performance';
  const radialSegs = quality === 'performance' ? 12 : quality === 'cinematic' ? 24 : 18;
  const limbSegs = quality === 'performance' ? 10 : quality === 'cinematic' ? 20 : 14;

  const spec = resolveCharacterArtSpec(archetype, year, options.proportionOverrides);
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
    mouthCreaseMat,
    facialHairMat,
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

  const useSkinnedFlagship = !options.forceProcedural;
  const isMarenV3 =
    useSkinnedFlagship &&
    archetype === 'maren' &&
    options.characterPrototype === 'v3_maren_prototype';
  const isInvestigatorHumanV4 =
    useSkinnedFlagship &&
    options.characterPrototype !== 'v2' &&
    !isMarenV3;
  const humanV4Landmarks = isInvestigatorHumanV4 ? computeHandcraftedHeadLandmarks(spec.face) : null;
  const rigMode: CharacterRig3D['rigMode'] = useSkinnedFlagship
    ? 'skinned_skeleton'
    : 'segmented_procedural';
  const skinnedHandle: SkinnedCharacterHandle | undefined = useSkinnedFlagship
    ? buildFlagshipSkinnedBody(
        spec,
        charMats,
        quality,
        castShadow,
        isInvestigatorHumanV4 ? 'human_v4' : undefined
      )
    : undefined;
  const marenV3Mats = isMarenV3 ? createMarenV3Materials(spec, charMats, isEcho) : null;
  if (marenV3Mats) {
    materialsToDispose.push(...marenV3Mats.materialsToDispose);
  }
  const humanV4Mats = isInvestigatorHumanV4
    ? createHumanV4Materials(spec, charMats, quality, isEcho)
    : null;
  if (humanV4Mats) {
    materialsToDispose.push(...humanV4Mats.materialsToDispose);
  }
  if (skinnedHandle) {
    if (isMarenV3 && marenV3Mats) {
      skinnedHandle.anatomyProfile = 'renaissance_v3';
      // Replace conflicting single-shell coat cone & torso with separate wearable v3 panels + blouse
      for (const sm of skinnedHandle.skinnedMeshes) {
        if (sm.name === 'skinned_torso_shoulders' || sm.name === 'skinned_coat_skirt') {
          sm.visible = false;
        } else if (sm.name === 'skinned_left_arm' || sm.name === 'skinned_right_arm') {
          sm.material = marenV3Mats.matteWoolCoat;
        }
      }
    } else if (isInvestigatorHumanV4 && humanV4Mats) {
      skinnedHandle.anatomyProfile = 'human_v4';
      for (const sm of skinnedHandle.skinnedMeshes) {
        if (
          sm.name === 'skinned_torso_shoulders' ||
          sm.name === 'skinned_left_arm' ||
          sm.name === 'skinned_right_arm'
        ) {
          sm.material = humanV4Mats.woolCoatMat;
        } else if (sm.name === 'skinned_neck') {
          sm.material = humanV4Mats.skinShadowMat;
        }
      }
      // Attach genuine separate thickness-extruded trench coat panels with localized hip weights
      const coatPanels = buildPaneledTrenchCoatSkinnedMeshes({
        rootGroup: skinnedHandle.rootGroup,
        skeleton: skinnedHandle.skeleton,
        bones: {
          pelvis: SKINNED_BONE_INDEX.pelvis,
          spine: SKINNED_BONE_INDEX.spine,
          chest: SKINNED_BONE_INDEX.chest,
          leftHip: SKINNED_BONE_INDEX.left_hip,
          rightHip: SKINNED_BONE_INDEX.right_hip,
        },
        materials: humanV4Mats,
        waistScale: spec.waistTaperScale * 0.89,
        hipScale: spec.hipWidthScale * 0.92,
        garmentPattern: spec.garmentPattern,
        shortJacket: spec.shortJacket,
        quality,
        castShadow,
      });
      skinnedHandle.skinnedMeshes.push(...coatPanels.meshes);
      skinnedHandle.geometriesToDispose.push(...coatPanels.geometriesToDispose);
      for (const g of coatPanels.geometriesToDispose) {
        skinnedHandle.vertexCount += g.attributes.position.count;
        skinnedHandle.triangleCount += g.index
          ? g.index.count / 3
          : g.attributes.position.count / 3;
      }
      const baseSync = skinnedHandle.syncFromRigTransforms;
      skinnedHandle.syncFromRigTransforms = (r: CharacterRig3D) => {
        baseSync(r);
        coatPanels.updateForRigPose(r);
      };
    }
    geometriesToDispose.push(...skinnedHandle.geometriesToDispose);
    materialsToDispose.push(...skinnedHandle.materialsToDispose);
    root.add(skinnedHandle.rootGroup);
  }

  // Pelvis pivot sits exactly at standing hip height (0.72m -> sole bottom at 0.00m)
  const pelvis = new THREE.Group();
  pelvis.name = 'pelvis';
  pelvis.position.y = 0.72;
  root.add(pelvis);

  const pelvisMesh = new THREE.Mesh(
    trackGeo(
      createAnatomicalLatheGeometry(
        [
          [0.01, -0.072],
          [0.145 * hipScale, -0.068],
          [0.162 * hipScale, -0.01],
          [0.155 * hipScale * waistScale, 0.045],
          [0.14 * hipScale * waistScale, 0.072],
          [0.01, 0.074],
        ],
        radialSegs,
        1,
        0.74
      )
    ),
    trousersMat
  );
  pelvisMesh.castShadow = castShadow;
  pelvisMesh.receiveShadow = true;
  if (!useSkinnedFlagship) {
    pelvis.add(pelvisMesh);
  }

  // Legs: Hip -> Anatomical Thigh -> Knee -> Anatomical Shin -> Cuff -> Welted Rounded Boot
  const makeLeg = (side: 'left' | 'right', xOffset: number) => {
    const hip = new THREE.Group();
    hip.name = `${side}_hip`;
    hip.position.set(xOffset * hipScale, HIP_OFFSET_Y, 0);
    pelvis.add(hip);

    const thigh = new THREE.Mesh(
      trackGeo(
        createAnatomicalLatheGeometry(
          [
            [0.046, -THIGH_LENGTH],
            [0.052, -THIGH_LENGTH * 0.72],
            [0.065, -THIGH_LENGTH * 0.34],
            [0.071, -0.025],
            [0.06, 0.01],
          ],
          limbSegs,
          0.98,
          1.05
        )
      ),
      trousersMat
    );
    thigh.castShadow = castShadow;
    thigh.receiveShadow = true;
    if (!useSkinnedFlagship) {
      hip.add(thigh);
    }

    // Subtle tailored trouser front crease
    if (isHighDetail && !useSkinnedFlagship) {
      const crease = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.014, THIGH_LENGTH * 0.76, 0.012, 0.005, 1)),
        coatAccentMat
      );
      crease.position.set(0, -THIGH_LENGTH * 0.46, 0.056);
      hip.add(crease);
    }

    // Smooth rounded knee joint capsule (eliminates hard hinge break on segmented fallback rigs)
    const kneeCap = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.049, limbSegs, Math.max(8, Math.round(limbSegs * 0.6)))),
      trousersMat
    );
    kneeCap.scale.set(0.95, 0.9, 1.05);
    kneeCap.position.set(0, -THIGH_LENGTH + 0.006, 0.006);
    if (!useSkinnedFlagship) {
      hip.add(kneeCap);
    }

    const knee = new THREE.Group();
    knee.name = `${side}_knee`;
    knee.position.y = -THIGH_LENGTH;
    hip.add(knee);

    const shin = new THREE.Mesh(
      trackGeo(
        createAnatomicalLatheGeometry(
          [
            [0.04, -SHIN_LENGTH],
            [0.044, -SHIN_LENGTH * 0.68],
            [0.056, -SHIN_LENGTH * 0.3],
            [0.051, -0.015],
            [0.045, 0.012],
          ],
          limbSegs,
          0.96,
          1.06
        )
      ),
      trousersMat
    );
    shin.castShadow = castShadow;
    shin.receiveShadow = true;
    if (!useSkinnedFlagship) {
      knee.add(shin);
    }

    // Turned trouser hem cuff softly overlapping boot top
    const hemCuff = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.05, 0.049, 0.036, limbSegs)),
      trousersMat
    );
    hemCuff.position.y = -SHIN_LENGTH + 0.022;
    knee.add(hemCuff);

    const ankle = new THREE.Group();
    ankle.name = `${side}_ankle`;
    ankle.position.y = -SHIN_LENGTH;
    knee.add(ankle);

    const footS = spec.proportions.footScale ?? 1.0;
    const bootCuff = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.051, 0.049, 0.052, limbSegs)),
      leatherMat
    );
    bootCuff.name = 'bootCuff';
    bootCuff.position.set(0, 0.012, 0);
    bootCuff.castShadow = castShadow;
    ankle.add(bootCuff);

    // Contoured rounded leather boot upper (heel counter, arched instep, rounded toe box)
    const boot = new THREE.Mesh(
      trackGeo(createSculptedBootUpperGeometry(quality)),
      leatherMat
    );
    boot.scale.set(footS, 1, footS);
    boot.position.set(0, 0, 0);
    boot.castShadow = castShadow;
    boot.receiveShadow = true;
    ankle.add(boot);

    // Boot lace vamp ridge
    if (isHighDetail) {
      const laceVamp = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.04 * footS, 0.015, 0.068 * footS, 0.006, 1)),
        soleMat
      );
      laceVamp.position.set(0, 0.022, 0.066 * footS);
      laceVamp.rotation.x = 0.28;
      ankle.add(laceVamp);
    }

    // Subtle rounded leather toe-cap seam reinforcing boot silhouette
    const toeCap = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.042, limbSegs, Math.max(8, Math.round(limbSegs * 0.55)))),
      leatherMat
    );
    toeCap.name = 'toeCap';
    toeCap.scale.set(1.06 * footS, 0.62, 1.05 * footS);
    toeCap.position.set(0, -0.018, 0.128 * footS);
    toeCap.castShadow = castShadow;
    ankle.add(toeCap);

    // Subtle leather welt rim separating upper boot from dark sole
    if (isHighDetail) {
      const welt = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.098 * footS, 0.008, 0.226 * footS, 0.003, 1)),
        mats.brass
      );
      welt.position.set(0, -0.034, 0.056 * footS);
      ankle.add(welt);
    }

    // Sole bottom strictly flush at y = -0.05m (-0.042 - 0.008 = -0.050)
    const bootSole = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.096 * footS, 0.016, 0.228 * footS, 0.005, 1)),
      soleMat
    );
    bootSole.position.set(0, -0.042, 0.056 * footS);
    bootSole.receiveShadow = true;
    ankle.add(bootSole);

    const bootHeel = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.086 * footS, 0.018, 0.068 * footS, 0.005, 1)),
      soleMat
    );
    bootHeel.position.set(0, -0.041, -0.025 * footS);
    ankle.add(bootHeel);

    return { hip, knee, ankle };
  };

  const leftLeg = makeLeg('left', -0.088);
  const rightLeg = makeLeg('right', 0.088);

  // v1.56.0 Faces, Forms & Fabrics: ALL 9 characters use sculptural_v2 mastering
  const isFlagshipMaster = useSkinnedFlagship;

  // Torso pivots up from pelvis with tailored waist cinch, full ribcage & smooth clavicle slope
  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.y = 0.06;
  pelvis.add(torso);

  const torsoBody = new THREE.Mesh(
    trackGeo(
      createAnatomicalLatheGeometry(
        [
          [0.145 * hipScale, 0.0],
          [0.152 * waistScale, 0.075],
          [0.155 * waistScale, 0.165],
          [0.172 * Math.max(waistScale, shoulderScale * 0.94), 0.275],
          [0.192 * shoulderScale, 0.378],
          [0.165 * shoulderScale, 0.426],
          [0.092, 0.448],
          [0.01, 0.452],
        ],
        radialSegs,
        chestWidthScale,
        0.74
      )
    ),
    coatMat
  );
  torsoBody.castShadow = castShadow;
  torsoBody.receiveShadow = true;
  if (!useSkinnedFlagship) {
    torso.add(torsoBody);
  }

  // Smooth rounded shoulder yoke / rain flap for tailored noir trench drape
  const yoke = new THREE.Mesh(
    trackGeo(createBeveledBoxGeometry(0.39 * shoulderScale, 0.082, 0.214, 0.032, 2)),
    coatMat
  );
  yoke.position.set(0, 0.388, -0.005);
  yoke.castShadow = castShadow;
  yoke.receiveShadow = true;
  if (!useSkinnedFlagship) {
    torso.add(yoke);
  }

  const isShortJacket = spec.shortJacket;
  const coatHem = new THREE.Group();
  coatHem.name = 'coat_hem';
  coatHem.position.set(0, 0.04, 0);
  torso.add(coatHem);

  if (isInvestigatorHumanV4 && humanV4Mats) {
    buildPaneledTrenchCoatUpperAndDetails({
      spec,
      torso,
      materials: humanV4Mats,
      brassMat: mats.brass,
      scarfMat,
      cyanGlowMat: mats.radioCyanGlow,
      quality,
      castShadow,
      trackGeo,
    });
  } else if (isMarenV3 && marenV3Mats) {
    buildMarenStructuredWardrobeGroup({
      spec,
      torso,
      coatHem,
      v3Mats: marenV3Mats,
      baseMats: charMats,
      mats,
      quality,
      castShadow,
      trackGeo,
    });
  } else if (isFlagshipMaster) {
    buildModularWardrobeGarment({
      spec,
      year,
      torso,
      coatHem,
      charMats,
      mats,
      quality,
      castShadow,
      trackGeo,
    });
  } else {
    // High turned tailored collar stand wrapping smoothly behind neck
    const collarStand = new THREE.Mesh(
      trackGeo(
        new THREE.CylinderGeometry(
          useSkinnedFlagship ? 0.088 : 0.116,
          useSkinnedFlagship ? 0.104 : 0.132,
          useSkinnedFlagship ? 0.052 : 0.068,
          radialSegs,
          1,
          true,
          useSkinnedFlagship ? Math.PI * 0.36 : Math.PI * 0.42,
          useSkinnedFlagship ? Math.PI * 1.28 : Math.PI * 1.16
        )
      ),
      coatAccentMat
    );
    collarStand.position.set(0, useSkinnedFlagship ? 0.436 : 0.448, -0.008);
    collarStand.rotation.y = Math.PI;
    torso.add(collarStand);

    // Storm flap / rear yoke cape detail on long coats
    if (!isShortJacket && isHighDetail) {
      const stormFlap = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.315 * shoulderScale, 0.142, 0.024, 0.01, 2)),
        coatAccentMat
      );
      stormFlap.position.set(0, 0.33, -0.122);
      stormFlap.rotation.x = 0.08;
      torso.add(stormFlap);
    }

    const skirtH = isShortJacket ? 0.165 : 0.35;
    const coatSkirt = new THREE.Mesh(
      trackGeo(
        createDrapedCoatSkirtGeometry(
          0.156 * waistScale,
          isShortJacket ? 0.186 : 0.236,
          skirtH,
          chestWidthScale,
          quality
        )
      ),
      coatMat
    );
    coatSkirt.position.y = -skirtH * 0.5 + 0.02;
    coatSkirt.castShadow = castShadow;
    coatSkirt.receiveShadow = true;
    if (!useSkinnedFlagship) {
      coatHem.add(coatSkirt);
    }

    // Subtle damp/weathered lower hem band adds visual grounding and garment weight
    if (isHighDetail) {
      const hemTrim = new THREE.Mesh(
        trackGeo(
          createDrapedCoatSkirtGeometry(
            isShortJacket ? 0.182 : 0.228,
            isShortJacket ? 0.19 : 0.24,
            0.036,
            chestWidthScale,
            quality
          )
        ),
        coatAccentMat
      );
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

    // Double-layer beveled lapels pressed flush along upper chest slope
    const lapelGeo = trackGeo(
      createBeveledBoxGeometry(
        useSkinnedFlagship ? 0.064 : 0.076,
        useSkinnedFlagship ? 0.15 : 0.162,
        useSkinnedFlagship ? 0.016 : 0.032,
        useSkinnedFlagship ? 0.005 : 0.008,
        1
      )
    );
    const leftLapel = new THREE.Mesh(lapelGeo, coatAccentMat);
    leftLapel.position.set(
      useSkinnedFlagship ? -0.054 : -0.06,
      useSkinnedFlagship ? 0.346 : 0.355,
      useSkinnedFlagship ? 0.109 : 0.11
    );
    leftLapel.rotation.set(
      useSkinnedFlagship ? -0.22 : -0.08,
      useSkinnedFlagship ? 0.24 : 0.2,
      useSkinnedFlagship ? -0.34 : -0.35
    );
    leftLapel.castShadow = castShadow;
    torso.add(leftLapel);

    const rightLapel = new THREE.Mesh(lapelGeo, coatAccentMat);
    rightLapel.position.set(
      useSkinnedFlagship ? 0.054 : 0.06,
      useSkinnedFlagship ? 0.346 : 0.355,
      useSkinnedFlagship ? 0.109 : 0.11
    );
    rightLapel.rotation.set(
      useSkinnedFlagship ? -0.22 : -0.08,
      useSkinnedFlagship ? -0.24 : -0.2,
      useSkinnedFlagship ? 0.34 : 0.35
    );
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

      const epGeo = trackGeo(createBeveledBoxGeometry(0.084, 0.018, 0.048, 0.005, 1));
      const epY = useSkinnedFlagship ? 0.402 : 0.428;
      const epX = useSkinnedFlagship ? 0.156 * shoulderScale : 0.17;
      const epTilt = useSkinnedFlagship ? 0.24 : 0.08;
      const epL = new THREE.Mesh(epGeo, coatAccentMat);
      epL.position.set(-epX, epY, 0);
      epL.rotation.z = epTilt;
      torso.add(epL);
      const epR = new THREE.Mesh(epGeo, coatAccentMat);
      epR.position.set(epX, epY, 0);
      epR.rotation.z = -epTilt;
      torso.add(epR);

      if (isHighDetail) {
        const epBtnGeo = trackGeo(new THREE.CylinderGeometry(0.0085, 0.0085, 0.012, 6));
        const epBtnL = new THREE.Mesh(epBtnGeo, mats.brass);
        epBtnL.position.set(-epX + 0.028, epY + 0.012, 0);
        torso.add(epBtnL);
        const epBtnR = new THREE.Mesh(epBtnGeo, mats.brass);
        epBtnR.position.set(epX - 0.028, epY + 0.012, 0);
        torso.add(epBtnR);
      }

      addBeltedWaist(1.03, 0.048);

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

  if (spec.hasScarf && !isMarenV3 && !isInvestigatorHumanV4) {
    const scarfCollar = new THREE.Mesh(
      trackGeo(
        isFlagshipMaster
          ? new THREE.TorusGeometry(0.086, 0.022, 8, 18)
          : new THREE.CylinderGeometry(0.122, 0.142, 0.078, 9)
      ),
      scarfMat
    );
    if (isFlagshipMaster) {
      scarfCollar.rotation.x = Math.PI / 2;
      scarfCollar.scale.set(1.06, 0.96, 1.08);
      scarfCollar.position.set(0, 0.442, -0.004);
    } else {
      scarfCollar.position.set(0, 0.438, 0);
    }
    scarfCollar.castShadow = castShadow;
    torso.add(scarfCollar);

    const frontTail = new THREE.Mesh(
      trackGeo(
        createBeveledBoxGeometry(
          isFlagshipMaster ? 0.056 : 0.072,
          isFlagshipMaster ? 0.155 : 0.195,
          isFlagshipMaster ? 0.012 : 0.018,
          isFlagshipMaster ? 0.004 : 0.006,
          1
        )
      ),
      scarfMat
    );
    frontTail.position.set(
      isFlagshipMaster ? 0.032 : 0.036,
      isFlagshipMaster ? 0.342 : 0.312,
      isFlagshipMaster ? 0.126 : useSkinnedFlagship ? 0.114 : 0.122
    );
    frontTail.rotation.set(
      isFlagshipMaster ? -0.18 : useSkinnedFlagship ? -0.14 : -0.08,
      isFlagshipMaster ? 0.14 : 0.12,
      isFlagshipMaster ? -0.04 : -0.06
    );
    torso.add(frontTail);

    const tail1 = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.082, 0.036, 0.17, 0.007, 1)),
      scarfMat
    );
    tail1.position.set(0, -0.022, -0.088);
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
  // Sculpted Mid-Poly Head, Anatomy, Morph Targets, Iris Eyes, Brows & Hair
  // ============================================================================
  const f = spec.face;
  const headGroup = new THREE.Group();
  headGroup.name = 'head_group';
  headGroup.position.set(0, 0.47, 0);
  headGroup.scale.setScalar(spec.headScale);
  torso.add(headGroup);

  // Smooth anatomical neck transition bridging shoulders into skull base (sternocleidomastoid + throat notch)
  const neck = new THREE.Mesh(
    trackGeo(createSculptedNeckTransitionGeometry(f, quality)),
    skinShadowMat
  );
  neck.castShadow = castShadow;
  neck.receiveShadow = true;
  if (!useSkinnedFlagship) {
    headGroup.add(neck);
  }

  // Sculpted mid-poly human head with 10 GPU morph targets on Balanced & Cinematic
  const headMorphMesh = new THREE.Mesh(
    trackGeo(
      isInvestigatorHumanV4
        ? createHandcraftedHeadGeometry(f, quality)
        : isMarenV3
        ? createMarenIndexedHeadGeometry(f, quality)
        : createSculptedHeadGeometry(f, quality)
    ),
    isInvestigatorHumanV4 && humanV4Mats ? humanV4Mats.skinMat : skinMat
  );
  headMorphMesh.name = 'head_morph_mesh';
  headMorphMesh.castShadow = castShadow;
  headMorphMesh.receiveShadow = true;
  if (quality !== 'performance') {
    headMorphMesh.updateMorphTargets();
  }
  headGroup.add(headMorphMesh);

  // Subtle integrated brow & chin contour accents kept flush to sculpted facial planes
  if (isHighDetail && !useSkinnedFlagship) {
    const chinBevel = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.022, limbSegs, Math.max(8, Math.round(limbSegs * 0.55)))),
      skinMat
    );
    chinBevel.scale.set(1.35 * f.jawWidth * f.chinWidth, 0.72 * f.jawHeight, 0.85 * f.chinProjection);
    chinBevel.position.set(0, 0.056, 0.068);
    headGroup.add(chinBevel);

    const browRidge = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.0085, 0.0085, 0.112 * f.jawWidth, limbSegs)),
      skinShadowMat
    );
    browRidge.rotation.z = Math.PI / 2;
    browRidge.scale.set(1, 0.9, 1.4);
    browRidge.position.set(0, 0.168, 0.092);
    headGroup.add(browRidge);
  }

  // Smooth sculpted nose (skipped on Maren v3 and Project HUMAN v4 where nose is integrated in head mesh!)
  if (!isMarenV3 && !isInvestigatorHumanV4) {
    const nose = new THREE.Mesh(
      trackGeo(createSculptedNoseGeometry(f, quality)),
      skinMat
    );
    nose.name = 'sculpted_nose';
    nose.position.set(0, 0.132, 0.11);
    headGroup.add(nose);
  }

  // Sculpted upper + lower lips with Cupid's bow + recessed dark oral parting crease
  const baseMouthY = isInvestigatorHumanV4 && humanV4Landmarks
    ? humanV4Landmarks.mouthY
    : isMarenV3
    ? MAREN_V3_LANDMARKS.mouthY
    : 0.088;
  const mouthLine = new THREE.Mesh(
    trackGeo(
      isInvestigatorHumanV4
        ? createHandcraftedLipPatchGeometry(f, quality)
        : isMarenV3
        ? createMarenIntegratedLipGeometry(f, quality)
        : createSculptedLipsGeometry(quality, f)
    ),
    isInvestigatorHumanV4 && humanV4Mats
      ? humanV4Mats.lipMat
      : isMarenV3 && marenV3Mats
      ? marenV3Mats.lipMat
      : lipMat
  );
  mouthLine.name = 'mouth_line';
  if (isInvestigatorHumanV4 && humanV4Landmarks) {
    mouthLine.position.set(0, baseMouthY, humanV4Landmarks.mouthZ);
  } else if (isMarenV3) {
    mouthLine.position.set(0, baseMouthY, MAREN_V3_LANDMARKS.mouthZ);
  } else {
    mouthLine.position.set(0, baseMouthY, isFlagshipMaster ? 0.1155 : 0.111);
  }
  headGroup.add(mouthLine);

  const mouthCrease = new THREE.Mesh(
    trackGeo(
      isInvestigatorHumanV4
        ? createHandcraftedOralCreaseGeometry(f, quality)
        : isMarenV3
        ? createMarenOralCreaseGeometry(f, quality)
        : createSculptedMouthCreaseGeometry(quality, f)
    ),
    isInvestigatorHumanV4 && humanV4Mats ? humanV4Mats.mouthCreaseMat : mouthCreaseMat
  );
  mouthCrease.name = 'mouth_crease';
  if (isMarenV3 || isInvestigatorHumanV4) {
    mouthCrease.position.set(0, 0, 0);
  } else {
    mouthCrease.position.set(0, 0.0008, isFlagshipMaster ? 0.0108 : 0.0096);
  }
  mouthLine.add(mouthCrease);

  // Sculpted jaw-hugging facial hair (human_v4 uses painterly stubble in UV texture, keeps 3D mustache/beard for Lukas & Emil)
  const needsSculptedFacialHair =
    f.facialHair !== 'none' &&
    (!isInvestigatorHumanV4 || f.facialHair === 'trimmed_mustache' || f.facialHair === 'full_beard');
  if (needsSculptedFacialHair) {
    const fhGeo = createSculptedFacialHairGeometry(f.facialHair, f, quality);
    if (fhGeo) {
      const fhMesh = new THREE.Mesh(
        trackGeo(fhGeo),
        isInvestigatorHumanV4 && humanV4Mats ? humanV4Mats.hairDarkMat : facialHairMat
      );
      fhMesh.name = 'facial_hair';
      if (f.facialHair === 'trimmed_mustache') {
        fhMesh.position.set(
          0,
          isInvestigatorHumanV4 && humanV4Landmarks ? humanV4Landmarks.mouthY + 0.0155 : 0.104,
          isInvestigatorHumanV4 && humanV4Landmarks ? humanV4Landmarks.mouthZ - 0.002 : 0.111
        );
      } else if (isInvestigatorHumanV4 && humanV4Landmarks && f.facialHair === 'full_beard') {
        fhMesh.position.set(0, humanV4Landmarks.chinY - 0.072, humanV4Landmarks.mouthZ - 0.108);
      }
      headGroup.add(fhMesh);
    }
  }

  // Sculpted outer ears with helix rim, concha hollow, and character ear scale
  const earScale = f.earScale ?? 1;
  const earOuterGeo = trackGeo(
    isInvestigatorHumanV4
      ? createHandcraftedEarGeometry(quality, earScale)
      : createSculptedEarGeometry(quality, earScale)
  );
  const earInnerGeo = trackGeo(
    new THREE.SphereGeometry(0.011 * earScale, Math.max(6, Math.round(limbSegs * 0.5)), Math.max(6, Math.round(limbSegs * 0.5)))
  );
  const earBaseX = isInvestigatorHumanV4 && humanV4Landmarks
    ? humanV4Landmarks.earX
    : isMarenV3
    ? MAREN_V3_LANDMARKS.earX
    : 0.092 * (f.faceWidth ?? 1) * (0.94 + 0.06 * f.jawWidth);
  const earY = isInvestigatorHumanV4 && humanV4Landmarks
    ? humanV4Landmarks.earY
    : isMarenV3
    ? MAREN_V3_LANDMARKS.earY
    : 0.136 + (f.earHeight ?? 0) * 0.012;
  const earMat = isInvestigatorHumanV4 && humanV4Mats ? humanV4Mats.skinShadowMat : skinMat;
  [-1, 1].forEach((s) => {
    const ear = new THREE.Mesh(earOuterGeo, earMat);
    ear.position.set(s * earBaseX, earY, -0.002);
    ear.rotation.z = s * -0.09;
    ear.rotation.y = s * -0.22;
    headGroup.add(ear);
    if (isHighDetail && !isInvestigatorHumanV4) {
      const earIn = new THREE.Mesh(earInnerGeo, skinShadowMat);
      earIn.scale.set(0.4, 1.25, 0.72);
      earIn.position.set(s * (earBaseX + 0.0045 * earScale), earY, 0.002);
      headGroup.add(earIn);
    }
  });

  // Independent tapered arched eyebrows hugging curved supraorbital brow ridge
  const baseBrowY = isInvestigatorHumanV4 && humanV4Landmarks
    ? humanV4Landmarks.browY
    : isMarenV3
    ? MAREN_V3_LANDMARKS.browY
    : 0.174;
  const baseBrowTilt = f.browSlantBias;
  const eyeX = isInvestigatorHumanV4 && humanV4Landmarks
    ? humanV4Landmarks.eyeX
    : isMarenV3
    ? MAREN_V3_LANDMARKS.eyeX
    : 0.0325 * (f.eyeSpacing ?? 1);
  const browMat = isInvestigatorHumanV4 && humanV4Mats
    ? humanV4Mats.hairDarkMat
    : isMarenV3 && marenV3Mats
    ? marenV3Mats.matteHair
    : hairMat;
  const makeBrow = (xPos: number, side: 'left' | 'right') => {
    const browPivot = new THREE.Group();
    browPivot.name = `${side}_brow`;
    browPivot.position.set(
      xPos,
      baseBrowY,
      isInvestigatorHumanV4 ? 0.1045 : isMarenV3 ? 0.1085 : isFlagshipMaster ? 0.116 : 0.112
    );
    browPivot.rotation.z = side === 'left' ? -baseBrowTilt : baseBrowTilt;
    headGroup.add(browPivot);

    const bar = new THREE.Mesh(
      trackGeo(
        isInvestigatorHumanV4
          ? createHandcraftedEyebrowGeometry(f.browThickness, quality, side, f.browArch ?? 0.14)
          : createSculptedEyebrowGeometry(f.browThickness, quality, side, f.browArch ?? 0)
      ),
      browMat
    );
    browPivot.add(bar);
    return browPivot;
  };
  const leftBrow = makeBrow(-eyeX, 'left');
  const rightBrow = makeBrow(eyeX, 'right');

  // Anatomically scaled mature human eyeballs with fitted almond eyelids on Project HUMAN v4
  let leftEyeBuild: { eyePivot: THREE.Group; eyelid: THREE.Mesh; lowerLid: THREE.Mesh };
  let rightEyeBuild: { eyePivot: THREE.Group; eyelid: THREE.Mesh; lowerLid: THREE.Mesh };
  if (isInvestigatorHumanV4 && humanV4Mats) {
    const almondEyes = buildHandcraftedAlmondEyes({
      headGroup,
      spec,
      face: f,
      eyelidMat: humanV4Mats.skinShadowMat,
      lashMat: humanV4Mats.hairDarkMat,
      quality,
      trackGeo,
      trackMat,
    });
    leftEyeBuild = {
      eyePivot: almondEyes.leftEyePivot,
      eyelid: almondEyes.leftEyelid,
      lowerLid: almondEyes.leftLowerLid,
    };
    rightEyeBuild = {
      eyePivot: almondEyes.rightEyePivot,
      eyelid: almondEyes.rightEyelid,
      lowerLid: almondEyes.rightLowerLid,
    };
  } else {
    const eyeSize = f.eyeSize ?? 0.94;
    const eyeY = isMarenV3 ? MAREN_V3_LANDMARKS.eyeY : 0.151;
    const eyeZ = isMarenV3
      ? MAREN_V3_LANDMARKS.eyeZ
      : 0.095 - Math.max(-0.004, Math.min(0.006, ((f.eyeDepth ?? 1) - 1) * 0.012));
    const eyeSegs = quality === 'performance' ? 10 : quality === 'cinematic' ? 18 : 14;
    const scleraR = 0.0132 * eyeSize;
    const scleraGeo = trackGeo(new THREE.SphereGeometry(scleraR, eyeSegs, Math.max(8, Math.round(eyeSegs * 0.75))));
    const irisGeo = trackGeo(new THREE.CircleGeometry(scleraR * 0.52, eyeSegs));
    const catchlightGeo = trackGeo(new THREE.CircleGeometry(scleraR * 0.15, 8));
    const eyelidGeo = trackGeo(
      new THREE.SphereGeometry(scleraR * 1.12, eyeSegs, Math.max(8, Math.round(eyeSegs * 0.6)), 0, Math.PI * 2, 0, Math.PI * 0.55)
    );
    const lowerLidGeo = trackGeo(
      new THREE.SphereGeometry(scleraR * 1.1, eyeSegs, Math.max(6, Math.round(eyeSegs * 0.5)), 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.38)
    );
    const lashLineGeo = trackGeo(new THREE.CapsuleGeometry(0.0012, scleraR * 1.6, 2, 8));
    lashLineGeo.rotateZ(Math.PI / 2);

    const makeEye = (xPos: number, side: 'left' | 'right') => {
      const eyePivot = new THREE.Group();
      eyePivot.name = `${side}_eye`;
      eyePivot.position.set(xPos, eyeY, eyeZ);
      headGroup.add(eyePivot);

      const sclera = new THREE.Mesh(scleraGeo, scleraMat);
      sclera.scale.set(1.08, 0.74, 0.78);
      eyePivot.add(sclera);

      const iris = new THREE.Mesh(irisGeo, irisMat);
      iris.position.z = scleraR * 0.79;
      eyePivot.add(iris);

      // Subtle crisp corneal catchlight dot brings noir eyes to life
      const catchlight = new THREE.Mesh(catchlightGeo, catchlightMat);
      catchlight.position.set(scleraR * 0.18, scleraR * 0.16, scleraR * 0.83);
      eyePivot.add(catchlight);

      // Upper eyelid shutter closing cleanly over corneal front during blink & fatigue droop
      const lidShape = typeof f.eyeLidShape === 'number' ? f.eyeLidShape : 0;
      const lidRestScale = THREE.MathUtils.clamp(0.24 - lidShape * 0.25, 0.16, 0.36);
      const eyelid = new THREE.Mesh(eyelidGeo, eyelidMat);
      eyelid.name = `${side}_eyelid`;
      eyelid.scale.set(1.1, lidRestScale, 0.88);
      eyelid.position.set(xPos, eyeY + 0.008, eyeZ);
      eyelid.rotation.x = 0.18;
      headGroup.add(eyelid);

      // Subtle upper lash line frames mature almond eye opening cleanly
      const lash = new THREE.Mesh(lashLineGeo, browMat);
      lash.position.set(xPos, eyeY + 0.0065, eyeZ + scleraR * 0.78);
      lash.rotation.y = side === 'left' ? -0.18 : 0.18;
      headGroup.add(lash);

      // Lower eyelid rim lifts slightly during cheek_squint / suspicion / smiles
      const lowerLid = new THREE.Mesh(lowerLidGeo, eyelidMat);
      lowerLid.name = `${side}_lower_lid`;
      lowerLid.scale.set(1.08, 0.24, 0.86);
      lowerLid.position.set(xPos, eyeY - 0.007, eyeZ);
      headGroup.add(lowerLid);

      return { eyePivot, eyelid, lowerLid };
    };
    leftEyeBuild = makeEye(-eyeX, 'left');
    rightEyeBuild = makeEye(eyeX, 'right');
  }

  // Sculpted fitted Hair silhouette centered 1:1 on head cranium (0, 0.148, 0.004)
  const hairSwayGroup = new THREE.Group();
  hairSwayGroup.name = 'hair_sway_group';
  hairSwayGroup.position.set(0, 0.148, 0.004);
  headGroup.add(hairSwayGroup);

  if (isInvestigatorHumanV4 && humanV4Mats) {
    buildHumanV4HairGroup({
      hairStyle: spec.hairStyle,
      hairSwayGroup,
      face: f,
      hairMat: humanV4Mats.hairMat,
      hairDarkMat: humanV4Mats.hairDarkMat,
      brassMat: mats.brass,
      quality,
      castShadow,
      trackGeo,
    });
  } else if (isMarenV3 && marenV3Mats) {
    buildMarenSculpturalHairGroup({
      hairSwayGroup,
      face: f,
      v3Mats: marenV3Mats,
      quality,
      castShadow,
      trackGeo,
    });
  } else {
    const hairCap = new THREE.Mesh(
      trackGeo(createSculptedHairCapGeometry(spec.hairStyle, quality, f)),
      hairMat
    );
    hairCap.castShadow = castShadow;
    hairSwayGroup.add(hairCap);
  }

  const addHairStyleDetails = (style: CharacterHairStyleId) => {
    const hairBlobGeo = (r: number) =>
      trackGeo(new THREE.SphereGeometry(r, limbSegs, Math.max(8, Math.round(limbSegs * 0.65))));

    if (style === 'slicked_part') {
      const wave = new THREE.Mesh(hairBlobGeo(0.056), hairMat);
      wave.scale.set(1.22, 0.44, 0.92);
      wave.position.set(0.022, 0.104, 0.066);
      wave.rotation.set(0.18, -0.18, -0.16);
      hairSwayGroup.add(wave);

      const nape = new THREE.Mesh(hairBlobGeo(0.086), hairMat);
      nape.scale.set(0.96, 0.72, 0.56);
      nape.position.set(0, 0.004, -0.082);
      hairSwayGroup.add(nape);
    } else if (style === 'police_crop' || style === 'swept_temples' || style === 'surveyor_crop') {
      const templeGeo = hairBlobGeo(0.036);
      [-0.088, 0.088].forEach((tx) => {
        const t = new THREE.Mesh(templeGeo, hairMat);
        t.scale.set(0.55, 1.15, 1.05);
        t.position.set(tx, 0.012, 0.008);
        hairSwayGroup.add(t);
      });
      if (style === 'swept_temples') {
        const sweep = new THREE.Mesh(hairBlobGeo(0.052), hairMat);
        sweep.scale.set(1.28, 0.42, 0.78);
        sweep.position.set(-0.01, 0.098, 0.056);
        sweep.rotation.z = 0.14;
        hairSwayGroup.add(sweep);
      }
    } else if (style === 'bob_chignon' || style === 'layered_bob') {
      const backHair = new THREE.Mesh(hairBlobGeo(0.108), hairMat);
      backHair.scale.set(0.98, 0.92, 0.68);
      backHair.position.set(0, -0.036, -0.064);
      backHair.castShadow = castShadow;
      hairSwayGroup.add(backHair);

      const sideLockGeo = hairBlobGeo(0.044);
      [-1, 1].forEach((s) => {
        const lock = new THREE.Mesh(sideLockGeo, hairMat);
        lock.scale.set(0.62, 1.55, 0.86);
        lock.position.set(s * 0.096, -0.024, -0.004);
        lock.rotation.z = s * 0.08;
        hairSwayGroup.add(lock);
      });

      if (style === 'bob_chignon') {
        const bun = new THREE.Mesh(hairBlobGeo(0.054), hairMat);
        bun.scale.set(1.06, 0.95, 0.92);
        bun.position.set(0, -0.012, -0.128);
        hairSwayGroup.add(bun);
        const pin = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.004, 0.004, 0.135, 8)),
          mats.brass
        );
        pin.position.set(0.01, -0.008, -0.132);
        pin.rotation.z = 0.65;
        hairSwayGroup.add(pin);
      } else {
        const bangs = new THREE.Mesh(hairBlobGeo(0.06), hairMat);
        bangs.scale.set(1.25, 0.42, 0.6);
        bangs.position.set(0.018, 0.072, 0.082);
        bangs.rotation.z = -0.18;
        hairSwayGroup.add(bangs);
      }
    } else if (style === 'tousled_youth') {
      const tuftGeo = trackGeo(new THREE.SphereGeometry(0.038, limbSegs, Math.max(8, Math.round(limbSegs * 0.6))));
      [
        [-0.045, 0.118, 0.045, 0.35, 0.42, 1.25],
        [0.032, 0.122, 0.052, 0.4, -0.32, 1.3],
        [0.0, 0.126, -0.02, -0.25, 0.1, 1.15],
      ].forEach(([tx, ty, tz, rx, rz, sy]) => {
        const tuft = new THREE.Mesh(tuftGeo, hairMat);
        tuft.scale.set(0.76, sy, 0.85);
        tuft.position.set(tx, ty, tz);
        tuft.rotation.set(rx, 0, rz);
        hairSwayGroup.add(tuft);
      });
    } else if (style === 'receding_beard') {
      // Facial hair is now sculpted anatomically directly against mandible surface via createSculptedFacialHairGeometry
      const nape = new THREE.Mesh(hairBlobGeo(0.082), hairMat);
      nape.scale.set(0.95, 0.68, 0.52);
      nape.position.set(0, 0.002, -0.08);
      hairSwayGroup.add(nape);
    } else if (style === 'spectral_swept') {
      const sweep = new THREE.Mesh(hairBlobGeo(0.072), hairMat);
      sweep.scale.set(1.08, 0.42, 1.06);
      sweep.position.set(0, 0.102, -0.012);
      sweep.rotation.x = -0.2;
      hairSwayGroup.add(sweep);
    }
  };
  if (!isMarenV3 && !isInvestigatorHumanV4) {
    addHairStyleDetails(spec.hairStyle);
  }

  // Smooth Period Headwear & Optical Accessories
  const addHeadwear = (hw: CharacterHeadwearId) => {
    if (isMarenV3 && marenV3Mats && (hw === 'pince_nez' || hw === 'hairpin')) {
      buildMarenWireSpectacles({
        headGroup,
        v3Mats: marenV3Mats,
        quality,
        trackGeo,
      });
      return;
    }
    if (isFlagshipMaster && (hw === 'headphones' || hw === 'police_cap' || hw === 'fedora')) {
      buildFlagshipHeadwear({
        headwear: hw,
        headGroup,
        charMats,
        mats,
        quality,
        castShadow,
        trackGeo,
      });
      return;
    }
    const hatSegs = quality === 'performance' ? 14 : quality === 'cinematic' ? 28 : 22;
    const hwTarget = new THREE.Group();
    hwTarget.name = `cast_headwear_${hw}`;
    if (hw !== 'none') headGroup.add(hwTarget);

    if (hw === 'pince_nez' || hw === 'hairpin') {
      const r = hw === 'pince_nez' ? 0.025 : 0.024;
      const specGeo = trackGeo(new THREE.TorusGeometry(r, 0.0036, 8, 18));
      const lensGeo = trackGeo(new THREE.CircleGeometry(r - 0.0025, 18));
      [-0.036, 0.036].forEach((sx) => {
        const rim = new THREE.Mesh(specGeo, mats.brass);
        rim.position.set(sx, 0.151, 0.111);
        hwTarget.add(rim);
        const lens = new THREE.Mesh(lensGeo, mats.glass);
        lens.position.set(sx, 0.151, 0.11);
        hwTarget.add(lens);
      });
      const bridge = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.024, 0.0048, 0.006, 0.0018, 1)),
        mats.brass
      );
      bridge.position.set(0, 0.153, 0.113);
      hwTarget.add(bridge);
    } else if (hw === 'headphones' || hw === 'spectral_visor') {
      const bandMat = hw === 'spectral_visor' ? mats.radioCyanGlow : mats.brass;
      // Widen and raise headband to clear sculpted hair crown without cutting across forehead wave
      const band = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.122, 0.0095, 10, hatSegs, Math.PI)),
        bandMat
      );
      band.position.set(0, 0.17, 0.0);
      hwTarget.add(band);

      const cushionGeo = trackGeo(new THREE.TorusGeometry(0.028, 0.009, 8, 16));
      const earCupGeo = trackGeo(new THREE.CylinderGeometry(0.031, 0.033, 0.02, 16));
      [-1, 1].forEach((s) => {
        const cup = new THREE.Mesh(earCupGeo, bandMat);
        cup.rotation.z = Math.PI / 2;
        cup.position.set(s * 0.118, 0.144, 0.0);
        hwTarget.add(cup);

        const cushion = new THREE.Mesh(cushionGeo, leatherMat);
        cushion.rotation.y = Math.PI / 2;
        cushion.position.set(s * 0.106, 0.144, 0.0);
        hwTarget.add(cushion);
      });

      if (hw === 'spectral_visor') {
        const visor = new THREE.Mesh(
          trackGeo(createBeveledBoxGeometry(0.166, 0.038, 0.036, 0.008, 2)),
          mats.radioCyanGlow
        );
        visor.position.set(0, 0.152, 0.102);
        hwTarget.add(visor);
      }
    } else if (hw === 'police_cap') {
      const crown = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.138, 0.112, 0.08, hatSegs)),
        mats.paintedSteelCruiser
      );
      crown.position.set(0, 0.246, 0);
      crown.castShadow = castShadow;
      hwTarget.add(crown);

      const capBand = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.115, 0.115, 0.018, hatSegs)),
        leatherMat
      );
      capBand.position.set(0, 0.214, 0);
      hwTarget.add(capBand);

      const piping = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.116, 0.0038, 6, hatSegs, Math.PI)),
        mats.brass
      );
      piping.rotation.set(0.32, 0, 0);
      piping.position.set(0, 0.222, 0.014);
      hwTarget.add(piping);

      const visor = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.134, 0.134, 0.014, hatSegs, 1, false, -0.85, 1.7)),
        leatherMat
      );
      visor.position.set(0, 0.208, 0.04);
      visor.rotation.x = 0.16;
      hwTarget.add(visor);

      const capBadge = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.028, 0.036, 0.014, 0.005, 1)),
        mats.brass
      );
      capBadge.position.set(0, 0.254, 0.123);
      hwTarget.add(capBadge);
    } else if (hw === 'fedora') {
      const brim = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.19, 0.19, 0.014, hatSegs)),
        leatherMat
      );
      brim.position.set(0, 0.226, 0.01);
      brim.castShadow = castShadow;
      hwTarget.add(brim);

      const hatCrown = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.104, 0.118, 0.086, hatSegs)),
        coatMat
      );
      hatCrown.position.set(0, 0.268, 0);
      hatCrown.castShadow = castShadow;
      hwTarget.add(hatCrown);

      const hatBand = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 0.016, hatSegs)),
        mats.brass
      );
      hatBand.position.set(0, 0.237, 0);
      hwTarget.add(hatBand);
    } else if (hw === 'surveyor_cap') {
      const cap = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.118, 0.126, 0.072, hatSegs)),
        coatMat
      );
      cap.position.set(0, 0.23, 0);
      cap.castShadow = castShadow;
      hwTarget.add(cap);
      const brim = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.164, 0.016, 0.098, 0.006, 2)),
        leatherMat
      );
      brim.position.set(0, 0.205, 0.098);
      brim.rotation.x = 0.12;
      hwTarget.add(brim);
    } else if (hw === 'storm_hood') {
      const hoodShell = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.144, 0.162, 0.2, hatSegs, 1, true, -2.1, 4.2)),
        coatMat
      );
      hoodShell.position.set(0, 0.162, -0.02);
      hoodShell.castShadow = castShadow;
      hwTarget.add(hoodShell);

      if (isHighDetail) {
        const trim = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(0.136, 0.015, 8, hatSegs, Math.PI * 1.15)),
          coatAccentMat
        );
        trim.position.set(0, 0.165, 0.056);
        trim.rotation.set(0.25, 0, -Math.PI * 0.075);
        hwTarget.add(trim);
      }
    }
  };
  addHeadwear(spec.headwear);

  const headAnchorWorld = new THREE.Object3D();
  headAnchorWorld.position.set(0, 0.4, 0);
  headGroup.add(headAnchorWorld);

  // ============================================================================
  // Arms: Smooth Deltoid -> Anatomical Sleeves -> Cuff -> Sculpted Palm/Fingers
  // ============================================================================
  const makeArm = (side: 'left' | 'right', xOffset: number, isVossWatchArm = false) => {
    const shoulder = new THREE.Group();
    shoulder.name = `${side}_shoulder`;
    shoulder.position.set(skinnedHandle ? xOffset : xOffset * shoulderScale, 0.39, 0);
    torso.add(shoulder);

    // Smooth anatomical shoulder cap seamlessly blending coat yoke into sleeve
    const deltoid = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.056, limbSegs, Math.max(8, Math.round(limbSegs * 0.65)))),
      sleeveMat
    );
    deltoid.scale.set(0.92, 1.0, 1.02);
    deltoid.position.set(0, -0.014, 0);
    deltoid.castShadow = castShadow;
    if (!useSkinnedFlagship) {
      shoulder.add(deltoid);
    }

    const upper = new THREE.Mesh(
      trackGeo(
        createAnatomicalLatheGeometry(
          [
            [0.042, -0.236],
            [0.045, -0.17],
            [0.051, -0.08],
            [0.053, -0.012],
          ],
          limbSegs
        )
      ),
      sleeveMat
    );
    upper.castShadow = castShadow;
    upper.receiveShadow = true;
    if (!useSkinnedFlagship) {
      shoulder.add(upper);
    }

    const elbow = new THREE.Group();
    elbow.name = `${side}_elbow`;
    elbow.position.y = -0.23;
    shoulder.add(elbow);

    // Subtle elbow joint sphere avoids sharp crease gaps on segmented fallback rigs
    const elbowCap = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.043, limbSegs, Math.max(8, Math.round(limbSegs * 0.55)))),
      sleeveMat
    );
    if (!useSkinnedFlagship) {
      elbow.add(elbowCap);
    }

    const forearm = new THREE.Mesh(
      trackGeo(
        createAnatomicalLatheGeometry(
          [
            [0.034, -0.206],
            [0.038, -0.14],
            [0.044, -0.058],
            [0.042, -0.004],
          ],
          limbSegs
        )
      ),
      sleeveMat
    );
    forearm.castShadow = castShadow;
    forearm.receiveShadow = true;
    if (!useSkinnedFlagship) {
      elbow.add(forearm);
    }

    const cuff = new THREE.Mesh(
      trackGeo(
        new THREE.CylinderGeometry(
          useSkinnedFlagship ? 0.039 : 0.045,
          useSkinnedFlagship ? 0.0375 : 0.041,
          useSkinnedFlagship ? 0.034 : 0.036,
          limbSegs
        )
      ),
      coatAccentMat
    );
    cuff.name = 'cuff';
    if (isFlagshipMaster) {
      // Match flat-oval human wrist cross-section so cuffs sit flush instead of floating like bracelets
      cuff.scale.set(0.88, 1, 1.06);
    }
    cuff.position.y = -0.194;
    elbow.add(cuff);

    if (isHighDetail) {
      const cuffTab = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.015, 0.01, 0.03, 0.003, 1)),
        coatMat
      );
      cuffTab.position.set(xOffset < 0 ? -0.031 : 0.031, -0.192, 0);
      elbow.add(cuffTab);
    }

    // Authoritative wrist pivot aligned 1:1 with `bones.left_wrist` / `bones.right_wrist` at y = -0.205
    const wrist = new THREE.Group();
    wrist.name = `${side}_wrist`;
    wrist.position.set(0, -0.205, 0);
    elbow.add(wrist);

    let handGrip: ArticulatedHandRig | undefined;
    if (useSkinnedFlagship) {
      // Articulated 5-digit stylized realistic hand (palm arch + 4 curled tapered fingers + thumb)
      handGrip = buildArticulatedHandGroup(
        side,
        skinMat,
        quality,
        castShadow,
        trackGeo,
        spec.proportions.handScale ?? 1.0
      );
      handGrip.group.position.set(0, 0.001, 0.003);
      wrist.add(handGrip.group);
    } else {
      // Smooth sculpted palm & tapered rounded fingers/thumb aligned to prop socket (fallback)
      const hand = new THREE.Mesh(
        trackGeo(createSculptedPalmGeometry(quality)),
        skinMat
      );
      hand.position.set(0, -0.027, 0.005);
      hand.castShadow = castShadow;
      wrist.add(hand);

      const fingers = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.025, Math.max(8, Math.round(limbSegs * 0.65)), 8)),
        skinMat
      );
      fingers.scale.set(1.06, 0.72, 0.76);
      fingers.position.set(0, -0.057, 0.015);
      fingers.rotation.x = 0.28;
      wrist.add(fingers);

      const thumb = new THREE.Mesh(
        trackGeo(new THREE.CapsuleGeometry(0.0095, 0.018, 4, 8)),
        skinMat
      );
      thumb.name = 'thumb';
      thumb.position.set(xOffset < 0 ? 0.028 : -0.028, -0.021, 0.021);
      thumb.rotation.z = xOffset < 0 ? -0.35 : 0.35;
      wrist.add(thumb);
    }

    const handSocket = new THREE.Group();
    handSocket.name = `${side}_hand_socket`;
    // Nestled right inside the curled palm center so fingers & thumb wrap around handles/barrels
    handSocket.position.set(0, useSkinnedFlagship ? -0.041 : -0.033, useSkinnedFlagship ? 0.018 : 0.022);
    wrist.add(handSocket);

    if (isVossWatchArm) {
      if (isFlagshipMaster) {
        // Slim oval dark leather wrist strap + low-profile thin brass bezel + recessed face
        const strap = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.0365, 0.0365, 0.013, limbSegs)),
          leatherMat
        );
        strap.scale.set(0.88, 1, 1.07);
        strap.position.y = -0.172;
        elbow.add(strap);

        const bezel = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.014, 0.0145, 0.007, 14)),
          mats.brass
        );
        bezel.rotation.x = Math.PI / 2;
        bezel.position.set(0, -0.172, 0.04);
        elbow.add(bezel);

        const watchFace = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.0115, 14)), mats.paper);
        watchFace.position.set(0, -0.172, 0.0442);
        elbow.add(watchFace);
      } else {
        const watch = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.02, limbSegs)),
          mats.brass
        );
        watch.position.y = -0.172;
        elbow.add(watch);
        const watchFace = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.017, 14)), mats.paper);
        watchFace.position.set(0, -0.172, 0.041);
        elbow.add(watchFace);
      }
    }

    return { shoulder, elbow, wrist, handSocket, handGrip };
  };

  const armBaseX = skinnedHandle
    ? skinnedHandle.bones.right_shoulder.position.x
    : useSkinnedFlagship
    ? FLAGSHIP_SHOULDER_BASE_X
    : 0.226;
  const leftArm = makeArm('left', -armBaseX, archetype === 'voss');
  const rightArm = makeArm('right', armBaseX, false);

  // ============================================================================
  // Refined Socket-Mounted Equipment Props (zero floating / zero clipping)
  // ============================================================================

  const flashlightProp = new THREE.Group();
  flashlightProp.name = 'prop_flashlight';
  // Seated directly at palm grip core so curled fingers & thumb wrap around torchGrip
  flashlightProp.position.set(0, -0.006, 0.005);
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

  if (isFlagshipMaster) {
    // Consolidate static accessory/garment/boot/headwear/hair sub-meshes by material to slash draw calls
    const garment = torso.getObjectByName('wardrobe_outer_coat');
    if (garment) {
      mergeStaticMeshesByMaterial(garment, { trackGeo, castShadow, receiveShadow: true });
    }
    const humanV4Tailoring = torso.getObjectByName('human_v4_coat_tailoring');
    if (humanV4Tailoring) {
      mergeStaticMeshesByMaterial(humanV4Tailoring, { trackGeo, castShadow, receiveShadow: true });
    }
    const innerBlouse = torso.getObjectByName('maren_inner_blouse');
    if (innerBlouse) {
      mergeStaticMeshesByMaterial(innerBlouse, { trackGeo, castShadow, receiveShadow: true });
    }
    const foldedScarf = torso.getObjectByName('maren_folded_scarf');
    if (foldedScarf) {
      mergeStaticMeshesByMaterial(foldedScarf, { trackGeo, castShadow, receiveShadow: true });
    }
    mergeStaticMeshesByMaterial(coatHem, { trackGeo, castShadow, receiveShadow: true });
    mergeStaticMeshesByMaterial(leftLeg.ankle, { trackGeo, castShadow, receiveShadow: true });
    mergeStaticMeshesByMaterial(rightLeg.ankle, { trackGeo, castShadow, receiveShadow: true });
    for (const child of headGroup.children) {
      if (child.name.startsWith('flagship_headwear_') || child.name.startsWith('cast_headwear_')) {
        mergeStaticMeshesByMaterial(child, { trackGeo, castShadow, receiveShadow: true });
      }
    }
    mergeStaticMeshesByMaterial(hairSwayGroup, { trackGeo, castShadow, receiveShadow: true });
    mergeStaticMeshesByMaterial(flashlightProp, {
      trackGeo,
      skipObjects: new Set<THREE.Object3D>([flashlightBeamOrigin]),
      castShadow: false,
      receiveShadow: false,
    });
    // Merge static palm+knuckle & thumb segments (leaving finger pivots animated)
    for (const hand of [leftArm.handGrip, rightArm.handGrip]) {
      if (!hand) continue;
      mergeStaticMeshesByMaterial(hand.group, {
        trackGeo,
        skipObjects: new Set<THREE.Object3D>([
          hand.thumbPivot,
          ...hand.fingers.map((f) => f.basePivot),
        ]),
        castShadow,
        receiveShadow: true,
      });
      mergeStaticMeshesByMaterial(hand.thumbPivot, {
        trackGeo,
        castShadow,
        receiveShadow: true,
      });
    }
    // Merge static outer/inner ears & nose into single draw call per material on headGroup
    const skipHead = new Set<THREE.Object3D>([
      headMorphMesh,
      mouthLine,
      leftBrow,
      rightBrow,
      leftEyeBuild.eyePivot,
      rightEyeBuild.eyePivot,
      leftEyeBuild.eyelid,
      rightEyeBuild.eyelid,
      leftEyeBuild.lowerLid,
      rightEyeBuild.lowerLid,
      hairSwayGroup,
      ...headGroup.children.filter(
        (c) => c.name.startsWith('flagship_headwear_') || c.name.startsWith('cast_headwear_')
      ),
    ]);
    mergeStaticMeshesByMaterial(headGroup, {
      trackGeo,
      skipObjects: skipHead,
      castShadow,
      receiveShadow: true,
    });
  }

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
    leftLowerLid: leftEyeBuild.lowerLid,
    rightLowerLid: rightEyeBuild.lowerLid,
    mouthLine,
    headMorphMesh,
    hairSwayGroup,
    baseBrowY,
    baseBrowTilt,
    baseMouthY,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    leftWrist: leftArm.wrist,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    rightWrist: rightArm.wrist,
    leftHandSocket: leftArm.handSocket,
    rightHandSocket: rightArm.handSocket,
    leftHandGrip: leftArm.handGrip,
    rightHandGrip: rightArm.handGrip,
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
    rigMode,
    skinnedHandle,
    headAnchorWorld,
    contactShadow,
    materialsToDispose,
    geometriesToDispose,
  };
}
