import type { YearKey } from '../../../types/game';
import type { CharacterArchetypeId } from './characterRig';

export type CharacterHairStyleId =
  | 'slicked_part'
  | 'police_crop'
  | 'swept_temples'
  | 'bob_chignon'
  | 'receding_beard'
  | 'layered_bob'
  | 'tousled_youth'
  | 'surveyor_crop'
  | 'storm_crop'
  | 'spectral_swept';

export type CharacterHeadwearId =
  | 'headphones'
  | 'police_cap'
  | 'fedora'
  | 'hairpin'
  | 'pince_nez'
  | 'surveyor_cap'
  | 'storm_hood'
  | 'spectral_visor'
  | 'none';

export type CharacterFacialHairId =
  | 'none'
  | 'stubble'
  | 'weathered_stubble'
  | 'trimmed_mustache'
  | 'full_beard';

export interface CharacterExpressionTendency {
  /** Resting vertical brow bias (meters; negative = subtly stern/guarded). */
  browRestBias: number;
  /** Resting lower-lid tension (0..0.28). */
  squintRestBias: number;
  /** Resting lip corner bias (-0.25..0.15). */
  mouthRestCurve: number;
  /** Character-specific blink cadence multiplier. */
  blinkRateScale: number;
}

export type CharacterFacialBuild = {
  /** Relative cranium & jaw width multiplier (0.85..1.15). */
  jawWidth: number;
  /** Jaw vertical taper / chin sharpness (0.8..1.2). */
  jawHeight: number;
  /** Cheekbone prominence along X/Z for sculptural side-lighting catch. */
  cheekboneProminence: number;
  /** Nose bridge projection & length multiplier. */
  noseLength: number;
  noseWidth: number;
  /** Individual brow bar thickness. */
  browThickness: number;
  /** Neutral brow angle bias (radians, positive = stern/inward slant). */
  browSlantBias: number;
  /** v1.54.1 — Individual facial identity controls (Faces of Blackwood). */
  faceWidth: number;
  chinWidth: number;
  chinProjection: number;
  foreheadHeight: number;
  eyeSpacing: number;
  eyeSize: number;
  eyeDepth: number;
  /** -0.35 upturned .. 0 straight .. +0.45 aquiline bridge bump. */
  noseBridgeCurve: number;
  nostrilFlare: number;
  lipFullness: number;
  mouthWidth: number;
  earScale: number;
  /** Front scalp hairline height above head center (meters, 0.046..0.072). */
  hairlineHeight: number;
  /** Temple M-shaped recession (0 = straight/low, 1 = pronounced mature temples). */
  hairlineRecession: number;
  facialHair: CharacterFacialHairId;
  /** Subtle organic left/right asymmetry (-1..1). */
  asymmetry: number;
  /** Nasolabial & glabella age modeling strength (0..1). */
  ageWrinkleDepth: number;
  expressionTendency: CharacterExpressionTendency;
};

export type CharacterAgeClass = 'youth' | 'adult' | 'mature' | 'elder';
export type CharacterPhysiqueClass = 'slender' | 'average' | 'broad' | 'heavy';

/**
 * Adjustable anatomical proportion controls (v1.54.0 — Sculptural Foundation).
 * Consumed by `skinnedCharacterBuilder.ts` so silhouettes, cross-sections,
 * trapezius slope, and stance vary coherently without altering collision bounds.
 */
export interface CharacterProportionProfile {
  age: CharacterAgeClass;
  physique: CharacterPhysiqueClass;
  /** Subtle limb fullness/taper modifier (0.88..1.12); preserves sole grounding at y=0.00m. */
  limbLength: number;
  /** Resting torso forward lean bias (radians, 0 = upright, positive = subtle forward lean). */
  postureForwardLean: number;
  /** Trapezius-to-deltoid slope multiplier (0.82 = square/broad, 1.2 = natural sloping). */
  shoulderSlope: number;
  /** Subtle resting pelvis tilt bias (radians). */
  pelvisTilt: number;
}

export interface CharacterEraVariant {
  coatHex: number;
  coatSheenHex: number;
  coatAccentHex?: number;
  sleeveHex?: number;
  hairHex: number;
  skinHex: number;
  skinUndertoneHex: number;
  headwear: CharacterHeadwearId;
  hairStyle: CharacterHairStyleId;
  garmentWear: number;
  eraNote: string;
  proportions?: Partial<CharacterProportionProfile>;
  faceOverrides?: Partial<CharacterFacialBuild>;
}

export interface CharacterArtSpec {
  id: CharacterArchetypeId;
  displayName: string;
  archetypeRole: string;
  silhouetteNote: string;
  heightScale: number;
  chestWidthScale: number;
  shoulderWidthScale: number;
  hipWidthScale: number;
  waistTaperScale: number;
  headScale: number;
  shortJacket: boolean;
  hasScarf: boolean;
  scarfHex: number;
  trousersHex: number;
  leatherHex: number;
  bootSoleHex: number;
  eyeIrisHex: number;
  eyeScleraHex: number;
  lipHex: number;
  metalAccentHex: number;
  coatHex: number;
  coatSheenHex: number;
  sleeveHex: number;
  hairHex: number;
  skinHex: number;
  skinUndertoneHex: number;
  hairStyle: CharacterHairStyleId;
  headwear: CharacterHeadwearId;
  /** 0..1 darkening/dampness gradient factor toward lower coat hem. */
  garmentWear: number;
  face: CharacterFacialBuild;
  signatureAccessories: string[];
  postureNote: string;
  defaultEmotion:
    | 'neutral'
    | 'suspicion'
    | 'concern'
    | 'fear'
    | 'curiosity'
    | 'recognition'
    | 'grief'
    | 'determination'
    | 'temporal_disorientation';
  proportions?: CharacterProportionProfile;
  eraOverrides?: Partial<Record<YearKey, Partial<CharacterEraVariant>>>;
}

/**
 * Canonical Character Art Bible (v1.49.0 — Character Renaissance).
 * Single source of truth for proportions, sculpted facial structure,
 * period clothing palette, skin/hair calibration, weathering, and era continuity
 * across all 9 canonical characters in DARK SERIES: SIGNAL 1986.
 */
export const CHARACTER_ART_BIBLE: Record<CharacterArchetypeId, CharacterArtSpec> = {
  investigator: {
    id: 'investigator',
    displayName: 'The Investigator',
    archetypeRole: 'Field Signal Analyst',
    silhouetteNote: 'Tall tailored trench coat with high collar, cross-body leather satchel, scarf tail, brass headphones.',
    heightScale: 1.0,
    chestWidthScale: 1.05,
    shoulderWidthScale: 1.04,
    hipWidthScale: 1.0,
    waistTaperScale: 0.9,
    headScale: 1.0,
    shortJacket: false,
    hasScarf: true,
    scarfHex: 0x2c4857,
    trousersHex: 0x121a24,
    leatherHex: 0x3b2a1e,
    bootSoleHex: 0x0b0e12,
    eyeIrisHex: 0x22303c,
    eyeScleraHex: 0xd9d2c5,
    lipHex: 0x9b6f61,
    metalAccentHex: 0xc29e5a,
    coatHex: 0x1b2b3b,
    coatSheenHex: 0x52728f,
    sleeveHex: 0x1b2b3b,
    hairHex: 0x1c1a1f,
    skinHex: 0xc49f86,
    skinUndertoneHex: 0x9c6d5a,
    hairStyle: 'slicked_part',
    headwear: 'headphones',
    garmentWear: 0.36,
    face: {
      jawWidth: 0.98,
      jawHeight: 1.03,
      cheekboneProminence: 1.12,
      noseLength: 1.05,
      noseWidth: 0.94,
      browThickness: 0.96,
      browSlantBias: 0.05,
      faceWidth: 0.98,
      chinWidth: 0.94,
      chinProjection: 1.08,
      foreheadHeight: 1.03,
      eyeSpacing: 1.02,
      eyeSize: 0.92,
      eyeDepth: 1.08,
      noseBridgeCurve: 0.1,
      nostrilFlare: 0.96,
      lipFullness: 0.9,
      mouthWidth: 1.0,
      earScale: 0.98,
      hairlineHeight: 0.055,
      hairlineRecession: 0.22,
      facialHair: 'stubble',
      asymmetry: 0.35,
      ageWrinkleDepth: 0.38,
      expressionTendency: {
        browRestBias: -0.001,
        squintRestBias: 0.08,
        mouthRestCurve: -0.06,
        blinkRateScale: 0.92,
      },
    },
    signatureAccessories: ['brass_headphones', 'leather_satchel', 'crossbody_strap', 'cyan_telemetry_pip', 'double_breasted_trench', 'knit_scarf'],
    postureNote: 'Alert slight forward lean, grounded stance, watchful gaze.',
    defaultEmotion: 'determination',
    eraOverrides: {
      1920: {
        coatHex: 0x2d241a,
        coatSheenHex: 0x736049,
        sleeveHex: 0x2d241a,
        garmentWear: 0.44,
        eraNote: 'Waxed sepia field macintosh adapted for 1920 lantern rain.',
      },
      1953: {
        coatHex: 0x1d2b30,
        coatSheenHex: 0x56747d,
        sleeveHex: 0x1d2b30,
        garmentWear: 0.38,
        eraNote: 'Muted slate wool trench blending into mid-century archives.',
      },
      2019: {
        coatHex: 0x192331,
        coatSheenHex: 0x4d6b85,
        sleeveHex: 0x192331,
        garmentWear: 0.3,
        eraNote: 'Storm-weathered midnight wool coat with crisp rim contrast.',
      },
    },
  },
  voss: {
    id: 'voss',
    displayName: 'Inspector H. Voss',
    archetypeRole: 'County Investigator (1986) / Clinical Inspector (1953)',
    silhouetteNote: 'Broad-shouldered belted police trench with peaked cap, badge, epaulettes, and brass wristwatch.',
    heightScale: 1.05,
    chestWidthScale: 1.11,
    shoulderWidthScale: 1.09,
    hipWidthScale: 1.03,
    waistTaperScale: 0.95,
    headScale: 0.99,
    shortJacket: false,
    hasScarf: false,
    scarfHex: 0x2a3540,
    trousersHex: 0x101720,
    leatherHex: 0x261d17,
    bootSoleHex: 0x0a0c10,
    eyeIrisHex: 0x2e3b46,
    eyeScleraHex: 0xd4cdc0,
    lipHex: 0x8f6659,
    metalAccentHex: 0xcfa95c,
    coatHex: 0x172433,
    coatSheenHex: 0x466684,
    sleeveHex: 0x172433,
    hairHex: 0x56606d,
    skinHex: 0xba937a,
    skinUndertoneHex: 0x8d5e4d,
    hairStyle: 'police_crop',
    headwear: 'police_cap',
    garmentWear: 0.4,
    face: {
      jawWidth: 1.12,
      jawHeight: 1.06,
      cheekboneProminence: 1.06,
      noseLength: 1.08,
      noseWidth: 1.08,
      browThickness: 1.22,
      browSlantBias: 0.1,
      faceWidth: 1.06,
      chinWidth: 1.16,
      chinProjection: 1.12,
      foreheadHeight: 1.06,
      eyeSpacing: 1.04,
      eyeSize: 0.86,
      eyeDepth: 1.22,
      noseBridgeCurve: 0.34,
      nostrilFlare: 1.12,
      lipFullness: 0.8,
      mouthWidth: 1.06,
      earScale: 1.06,
      hairlineHeight: 0.062,
      hairlineRecession: 0.65,
      facialHair: 'weathered_stubble',
      asymmetry: -0.55,
      ageWrinkleDepth: 0.72,
      expressionTendency: {
        browRestBias: -0.003,
        squintRestBias: 0.18,
        mouthRestCurve: -0.14,
        blinkRateScale: 0.82,
      },
    },
    signatureAccessories: ['peaked_police_cap', 'brass_badge', 'shoulder_epaulettes', 'heavy_belt', 'wristwatch'],
    postureNote: 'Upright guarded weight on heels, checking wristwatch periodically.',
    defaultEmotion: 'suspicion',
    eraOverrides: {
      1953: {
        coatHex: 0x253038,
        coatSheenHex: 0x67727d,
        sleeveHex: 0x253038,
        hairHex: 0x2b2f36,
        skinHex: 0xc29c83,
        headwear: 'fedora',
        hairStyle: 'swept_temples',
        garmentWear: 0.3,
        eraNote: 'Younger 1953 Voss with darker temples and brimmed clinical fedora.',
        faceOverrides: {
          hairlineHeight: 0.052,
          hairlineRecession: 0.25,
          facialHair: 'none',
          ageWrinkleDepth: 0.28,
          cheekboneProminence: 1.08,
        },
      },
    },
  },
  maren: {
    id: 'maren',
    displayName: 'Dr. Maren Halvorsen',
    archetypeRole: 'Archivist & Temporal Researcher',
    silhouetteNote: 'Structured teal-slate wool coat, burgundy scarf, brass wire spectacles, hairpin bob, folio satchel.',
    heightScale: 0.96,
    chestWidthScale: 0.95,
    shoulderWidthScale: 0.94,
    hipWidthScale: 1.01,
    waistTaperScale: 0.84,
    headScale: 1.02,
    shortJacket: false,
    hasScarf: true,
    scarfHex: 0x82303c,
    trousersHex: 0x161c24,
    leatherHex: 0x452d20,
    bootSoleHex: 0x0c0e11,
    eyeIrisHex: 0x3b5361,
    eyeScleraHex: 0xdcd5c9,
    lipHex: 0x995f5b,
    metalAccentHex: 0xcba65d,
    coatHex: 0x1e323a,
    coatSheenHex: 0x56808a,
    sleeveHex: 0x1e323a,
    hairHex: 0x3c2b24,
    skinHex: 0xcca891,
    skinUndertoneHex: 0xa47463,
    hairStyle: 'bob_chignon',
    headwear: 'hairpin',
    garmentWear: 0.28,
    face: {
      jawWidth: 0.89,
      jawHeight: 0.96,
      cheekboneProminence: 1.18,
      noseLength: 0.98,
      noseWidth: 0.85,
      browThickness: 0.8,
      browSlantBias: 0.02,
      faceWidth: 0.93,
      chinWidth: 0.78,
      chinProjection: 0.98,
      foreheadHeight: 1.04,
      eyeSpacing: 1.06,
      eyeSize: 0.96,
      eyeDepth: 0.96,
      noseBridgeCurve: -0.06,
      nostrilFlare: 0.88,
      lipFullness: 1.02,
      mouthWidth: 0.94,
      earScale: 0.92,
      hairlineHeight: 0.052,
      hairlineRecession: 0.08,
      facialHair: 'none',
      asymmetry: 0.25,
      ageWrinkleDepth: 0.32,
      expressionTendency: {
        browRestBias: 0.001,
        squintRestBias: 0.04,
        mouthRestCurve: 0.02,
        blinkRateScale: 1.0,
      },
    },
    signatureAccessories: ['wire_spectacles', 'brass_locket', 'hairpin_chignon', 'folio_satchel', 'burgundy_scarf'],
    postureNote: 'Poised attentive lean with subtle head tilt when analyzing clues.',
    defaultEmotion: 'curiosity',
    eraOverrides: {
      1953: {
        coatHex: 0x263c40,
        coatSheenHex: 0x5c848c,
        sleeveHex: 0x263c40,
        hairHex: 0x35251e,
        skinHex: 0xd1af98,
        eraNote: 'Younger 1953 archival scholar in deep petrol wool.',
        faceOverrides: {
          ageWrinkleDepth: 0.14,
          lipFullness: 1.08,
        },
      },
      2019: {
        coatHex: 0x26313f,
        coatSheenHex: 0x5d728a,
        sleeveHex: 0x26313f,
        hairHex: 0x7b828d,
        skinHex: 0xbe9a84,
        skinUndertoneHex: 0x916758,
        garmentWear: 0.34,
        eraNote: 'Silver-streaked 2019 elder Maren carrying decades of records.',
        faceOverrides: {
          ageWrinkleDepth: 0.88,
          cheekboneProminence: 1.24,
          eyeDepth: 1.18,
          expressionTendency: {
            browRestBias: 0.002,
            squintRestBias: 0.12,
            mouthRestCurve: -0.08,
            blinkRateScale: 0.9,
          },
        },
      },
    },
  },
  emil: {
    id: 'emil',
    displayName: 'Emil Halvorsen',
    archetypeRole: '1920 Horologist & Workshop Keeper',
    silhouetteNote: 'Leather artisan apron over cream shirt sleeves, waistcoat coat, pince-nez glasses, sculpted beard.',
    heightScale: 1.01,
    chestWidthScale: 1.08,
    shoulderWidthScale: 1.04,
    hipWidthScale: 1.04,
    waistTaperScale: 0.98,
    headScale: 1.01,
    shortJacket: false,
    hasScarf: false,
    scarfHex: 0x453528,
    trousersHex: 0x1b1611,
    leatherHex: 0x462d1c,
    bootSoleHex: 0x0f0c0a,
    eyeIrisHex: 0x3a3228,
    eyeScleraHex: 0xd4cbc0,
    lipHex: 0x916658,
    metalAccentHex: 0xd6ad58,
    coatHex: 0x332418,
    coatSheenHex: 0x7f6246,
    sleeveHex: 0x968b7a,
    hairHex: 0x473a31,
    skinHex: 0xc2987e,
    skinUndertoneHex: 0x946450,
    hairStyle: 'receding_beard',
    headwear: 'pince_nez',
    garmentWear: 0.45,
    face: {
      jawWidth: 1.05,
      jawHeight: 1.03,
      cheekboneProminence: 1.06,
      noseLength: 1.12,
      noseWidth: 1.04,
      browThickness: 1.18,
      browSlantBias: 0.06,
      faceWidth: 1.04,
      chinWidth: 1.08,
      chinProjection: 1.02,
      foreheadHeight: 1.08,
      eyeSpacing: 1.0,
      eyeSize: 0.88,
      eyeDepth: 1.18,
      noseBridgeCurve: 0.28,
      nostrilFlare: 1.08,
      lipFullness: 0.84,
      mouthWidth: 0.98,
      earScale: 1.08,
      hairlineHeight: 0.066,
      hairlineRecession: 0.82,
      facialHair: 'full_beard',
      asymmetry: 0.48,
      ageWrinkleDepth: 0.68,
      expressionTendency: {
        browRestBias: 0.002,
        squintRestBias: 0.14,
        mouthRestCurve: -0.1,
        blinkRateScale: 0.95,
      },
    },
    signatureAccessories: ['leather_apron', 'pocket_watch_chain', 'brass_pince_nez', 'sculpted_beard_mustache', 'rolled_shirt_sleeves'],
    postureNote: 'Craftsman forward stoop, deliberate measured hand gestures.',
    defaultEmotion: 'concern',
  },
  hannah: {
    id: 'hannah',
    displayName: 'Hannah',
    archetypeRole: '1986 Arcade Witness',
    silhouetteNote: 'Cropped plum bomber jacket, angled layered bob, lilac scarf, enamel pin, token belt pouch.',
    heightScale: 0.95,
    chestWidthScale: 0.93,
    shoulderWidthScale: 0.93,
    hipWidthScale: 0.99,
    waistTaperScale: 0.85,
    headScale: 1.03,
    shortJacket: true,
    hasScarf: true,
    scarfHex: 0x5c3e68,
    trousersHex: 0x1d1b28,
    leatherHex: 0x332229,
    bootSoleHex: 0x0d0c11,
    eyeIrisHex: 0x2e2433,
    eyeScleraHex: 0xdfd8cd,
    lipHex: 0xa26668,
    metalAccentHex: 0xd0a25e,
    coatHex: 0x3c273d,
    coatSheenHex: 0x875878,
    sleeveHex: 0x3c273d,
    hairHex: 0x2b1b22,
    skinHex: 0xcfa993,
    skinUndertoneHex: 0xa67365,
    hairStyle: 'layered_bob',
    headwear: 'none',
    garmentWear: 0.22,
    face: {
      jawWidth: 0.91,
      jawHeight: 0.91,
      cheekboneProminence: 1.06,
      noseLength: 0.92,
      noseWidth: 0.86,
      browThickness: 0.82,
      browSlantBias: -0.02,
      faceWidth: 0.96,
      chinWidth: 0.82,
      chinProjection: 0.92,
      foreheadHeight: 0.98,
      eyeSpacing: 1.08,
      eyeSize: 1.02,
      eyeDepth: 0.9,
      noseBridgeCurve: -0.22,
      nostrilFlare: 0.9,
      lipFullness: 1.12,
      mouthWidth: 0.96,
      earScale: 0.9,
      hairlineHeight: 0.048,
      hairlineRecession: 0.04,
      facialHair: 'none',
      asymmetry: -0.2,
      ageWrinkleDepth: 0.1,
      expressionTendency: {
        browRestBias: 0.001,
        squintRestBias: 0.0,
        mouthRestCurve: 0.04,
        blinkRateScale: 1.1,
      },
    },
    signatureAccessories: ['cropped_jacket', 'arcade_token_pouch', 'enamel_pin', 'layered_bangs', 'lilac_scarf'],
    postureNote: 'Energetic counter-lean posture, quicker head turns & gestures.',
    defaultEmotion: 'curiosity',
  },
  daniel: {
    id: 'daniel',
    displayName: 'Daniel',
    archetypeRole: 'Missing Youth (1986)',
    silhouetteNote: 'Compact field parka, tousled hair, ochre scarf, brass headphones, structured youth backpack.',
    heightScale: 0.87,
    chestWidthScale: 0.92,
    shoulderWidthScale: 0.91,
    hipWidthScale: 0.94,
    waistTaperScale: 0.89,
    headScale: 1.08,
    shortJacket: true,
    hasScarf: true,
    scarfHex: 0x997038,
    trousersHex: 0x1b222d,
    leatherHex: 0x38281c,
    bootSoleHex: 0x0c0e11,
    eyeIrisHex: 0x2b362b,
    eyeScleraHex: 0xe0dad0,
    lipHex: 0xa47466,
    metalAccentHex: 0xc49c54,
    coatHex: 0x2c4036,
    coatSheenHex: 0x587c67,
    sleeveHex: 0x2c4036,
    hairHex: 0x32251d,
    skinHex: 0xd1ad95,
    skinUndertoneHex: 0xa97a66,
    hairStyle: 'tousled_youth',
    headwear: 'headphones',
    garmentWear: 0.34,
    face: {
      jawWidth: 0.87,
      jawHeight: 0.88,
      cheekboneProminence: 0.96,
      noseLength: 0.88,
      noseWidth: 0.88,
      browThickness: 0.8,
      browSlantBias: -0.04,
      faceWidth: 0.95,
      chinWidth: 0.8,
      chinProjection: 0.9,
      foreheadHeight: 0.95,
      eyeSpacing: 1.05,
      eyeSize: 1.04,
      eyeDepth: 0.86,
      noseBridgeCurve: -0.15,
      nostrilFlare: 0.92,
      lipFullness: 1.04,
      mouthWidth: 0.92,
      earScale: 1.02,
      hairlineHeight: 0.047,
      hairlineRecession: 0.02,
      facialHair: 'none',
      asymmetry: 0.18,
      ageWrinkleDepth: 0.05,
      expressionTendency: {
        browRestBias: 0.003,
        squintRestBias: 0.0,
        mouthRestCurve: -0.08,
        blinkRateScale: 1.18,
      },
    },
    signatureAccessories: ['youth_backpack', 'brass_headphones', 'ochre_scarf', 'short_parka'],
    postureNote: 'Slightly guarded shoulders, restless shifting weight.',
    defaultEmotion: 'fear',
  },
  lukas: {
    id: 'lukas',
    displayName: 'Lukas',
    archetypeRole: '1953 Tunnel Surveyor',
    silhouetteNote: 'Slender belted coat, surveyor field cap, leather harness, blueprint tube, brass plumb bob.',
    heightScale: 1.02,
    chestWidthScale: 0.99,
    shoulderWidthScale: 1.01,
    hipWidthScale: 0.98,
    waistTaperScale: 0.9,
    headScale: 0.99,
    shortJacket: false,
    hasScarf: false,
    scarfHex: 0x2b3a47,
    trousersHex: 0x1a1f27,
    leatherHex: 0x3f2c1f,
    bootSoleHex: 0x0b0d10,
    eyeIrisHex: 0x2a353e,
    eyeScleraHex: 0xd6cfc3,
    lipHex: 0x956b5d,
    metalAccentHex: 0xcba65d,
    coatHex: 0x1e2c3a,
    coatSheenHex: 0x526b80,
    sleeveHex: 0x1e2c3a,
    hairHex: 0x392d24,
    skinHex: 0xc29b82,
    skinUndertoneHex: 0x966756,
    hairStyle: 'surveyor_crop',
    headwear: 'surveyor_cap',
    garmentWear: 0.48,
    face: {
      jawWidth: 0.95,
      jawHeight: 1.03,
      cheekboneProminence: 1.08,
      noseLength: 1.04,
      noseWidth: 0.93,
      browThickness: 0.94,
      browSlantBias: 0.05,
      faceWidth: 0.94,
      chinWidth: 0.9,
      chinProjection: 1.04,
      foreheadHeight: 1.02,
      eyeSpacing: 0.98,
      eyeSize: 0.9,
      eyeDepth: 1.06,
      noseBridgeCurve: 0.16,
      nostrilFlare: 0.96,
      lipFullness: 0.88,
      mouthWidth: 0.96,
      earScale: 1.0,
      hairlineHeight: 0.054,
      hairlineRecession: 0.3,
      facialHair: 'trimmed_mustache',
      asymmetry: -0.32,
      ageWrinkleDepth: 0.34,
      expressionTendency: {
        browRestBias: 0.0,
        squintRestBias: 0.06,
        mouthRestCurve: -0.05,
        blinkRateScale: 0.98,
      },
    },
    signatureAccessories: ['surveyor_cap', 'blueprint_tube', 'brass_plumb_bob', 'diagonal_harness'],
    postureNote: 'Measured cautious stance, eyes scanning walls and floor grades.',
    defaultEmotion: 'concern',
  },
  jonas: {
    id: 'jonas',
    displayName: 'Jonas',
    archetypeRole: 'Storm Substation Watchman',
    silhouetteNote: 'Heavy broad storm parka with fur-trimmed cowl hood, utility belt lamp, weathered boots.',
    heightScale: 1.03,
    chestWidthScale: 1.15,
    shoulderWidthScale: 1.13,
    hipWidthScale: 1.06,
    waistTaperScale: 0.97,
    headScale: 0.98,
    shortJacket: false,
    hasScarf: false,
    scarfHex: 0x283036,
    trousersHex: 0x14181d,
    leatherHex: 0x2e231c,
    bootSoleHex: 0x0a0b0e,
    eyeIrisHex: 0x293238,
    eyeScleraHex: 0xd0c9bc,
    lipHex: 0x8a6155,
    metalAccentHex: 0xb38a52,
    coatHex: 0x212931,
    coatSheenHex: 0x526170,
    sleeveHex: 0x212931,
    hairHex: 0x292d33,
    skinHex: 0xb58d75,
    skinUndertoneHex: 0x845949,
    hairStyle: 'storm_crop',
    headwear: 'storm_hood',
    garmentWear: 0.56,
    face: {
      jawWidth: 1.14,
      jawHeight: 1.04,
      cheekboneProminence: 1.02,
      noseLength: 1.06,
      noseWidth: 1.14,
      browThickness: 1.28,
      browSlantBias: 0.12,
      faceWidth: 1.1,
      chinWidth: 1.18,
      chinProjection: 1.08,
      foreheadHeight: 0.96,
      eyeSpacing: 1.02,
      eyeSize: 0.84,
      eyeDepth: 1.24,
      noseBridgeCurve: 0.22,
      nostrilFlare: 1.22,
      lipFullness: 0.82,
      mouthWidth: 1.08,
      earScale: 1.06,
      hairlineHeight: 0.058,
      hairlineRecession: 0.48,
      facialHair: 'weathered_stubble',
      asymmetry: 0.62,
      ageWrinkleDepth: 0.66,
      expressionTendency: {
        browRestBias: -0.0035,
        squintRestBias: 0.22,
        mouthRestCurve: -0.16,
        blinkRateScale: 0.78,
      },
    },
    signatureAccessories: ['storm_hood', 'high_cowl', 'utility_lamp_pack', 'heavy_leather_belt'],
    postureNote: 'Planted heavy silhouette bracing against wind and rain.',
    defaultEmotion: 'suspicion',
  },
  operator: {
    id: 'operator',
    displayName: 'The Operator',
    archetypeRole: 'Temporal Echo Manifestation',
    silhouetteNote: 'Translucent cyan-edged long coat, swept spectral hair, luminous carrier visor, chest telemetry ring.',
    heightScale: 1.02,
    chestWidthScale: 1.01,
    shoulderWidthScale: 1.02,
    hipWidthScale: 0.96,
    waistTaperScale: 0.87,
    headScale: 1.0,
    shortJacket: false,
    hasScarf: false,
    scarfHex: 0x245e66,
    trousersHex: 0x0e2228,
    leatherHex: 0x162f36,
    bootSoleHex: 0x0a171c,
    eyeIrisHex: 0x0d3640,
    eyeScleraHex: 0xaef6fb,
    lipHex: 0x628b94,
    metalAccentHex: 0x69dce2,
    coatHex: 0x14323a,
    coatSheenHex: 0x58dbe2,
    sleeveHex: 0x14323a,
    hairHex: 0x182b33,
    skinHex: 0x9bbec4,
    skinUndertoneHex: 0x4c8590,
    hairStyle: 'spectral_swept',
    headwear: 'spectral_visor',
    garmentWear: 0.16,
    face: {
      jawWidth: 0.93,
      jawHeight: 1.04,
      cheekboneProminence: 1.22,
      noseLength: 1.05,
      noseWidth: 0.84,
      browThickness: 0.88,
      browSlantBias: 0.0,
      faceWidth: 0.92,
      chinWidth: 0.84,
      chinProjection: 1.06,
      foreheadHeight: 1.08,
      eyeSpacing: 1.08,
      eyeSize: 0.92,
      eyeDepth: 1.14,
      noseBridgeCurve: 0.04,
      nostrilFlare: 0.84,
      lipFullness: 0.78,
      mouthWidth: 0.94,
      earScale: 0.96,
      hairlineHeight: 0.058,
      hairlineRecession: 0.18,
      facialHair: 'none',
      asymmetry: 0.0,
      ageWrinkleDepth: 0.22,
      expressionTendency: {
        browRestBias: 0.0,
        squintRestBias: 0.0,
        mouthRestCurve: 0.0,
        blinkRateScale: 0.45,
      },
    },
    signatureAccessories: ['cyan_visor', 'spectral_headphones', 'telemetry_chest_node', 'halo_ring'],
    postureNote: 'Unnaturally still floating poise with slow phase-drift coat flare.',
    defaultEmotion: 'temporal_disorientation',
  },
};

export interface ResolvedCharacterArtSpec extends CharacterArtSpec {
  year: YearKey;
  eraNote: string;
  proportions: CharacterProportionProfile;
}

const DEFAULT_PROPORTIONS_BY_ID: Record<CharacterArchetypeId, CharacterProportionProfile> = {
  investigator: {
    age: 'adult',
    physique: 'average',
    limbLength: 1.02,
    postureForwardLean: 0.035,
    shoulderSlope: 0.98,
    pelvisTilt: 0.015,
  },
  voss: {
    age: 'mature',
    physique: 'broad',
    limbLength: 1.0,
    postureForwardLean: 0.012,
    shoulderSlope: 0.88,
    pelvisTilt: 0.0,
  },
  maren: {
    age: 'adult',
    physique: 'slender',
    limbLength: 1.01,
    postureForwardLean: 0.025,
    shoulderSlope: 1.08,
    pelvisTilt: 0.02,
  },
  emil: {
    age: 'mature',
    physique: 'broad',
    limbLength: 0.98,
    postureForwardLean: 0.05,
    shoulderSlope: 1.04,
    pelvisTilt: 0.01,
  },
  hannah: {
    age: 'youth',
    physique: 'slender',
    limbLength: 1.0,
    postureForwardLean: 0.02,
    shoulderSlope: 1.1,
    pelvisTilt: 0.02,
  },
  daniel: {
    age: 'youth',
    physique: 'slender',
    limbLength: 0.95,
    postureForwardLean: 0.04,
    shoulderSlope: 1.12,
    pelvisTilt: 0.015,
  },
  lukas: {
    age: 'adult',
    physique: 'average',
    limbLength: 1.03,
    postureForwardLean: 0.02,
    shoulderSlope: 1.0,
    pelvisTilt: 0.01,
  },
  jonas: {
    age: 'mature',
    physique: 'heavy',
    limbLength: 0.97,
    postureForwardLean: 0.03,
    shoulderSlope: 0.85,
    pelvisTilt: 0.0,
  },
  operator: {
    age: 'adult',
    physique: 'slender',
    limbLength: 1.04,
    postureForwardLean: -0.01,
    shoulderSlope: 1.02,
    pelvisTilt: 0.0,
  },
};

const ERA_PROPORTION_OVERRIDES: Partial<Record<CharacterArchetypeId, Partial<Record<YearKey, Partial<CharacterProportionProfile>>>>> = {
  voss: {
    1953: { age: 'adult', physique: 'average', shoulderSlope: 0.94, postureForwardLean: 0.02 },
  },
  maren: {
    1953: { age: 'youth', postureForwardLean: 0.015 },
    2019: { age: 'elder', postureForwardLean: 0.055, shoulderSlope: 1.14 },
  },
};

/**
 * Resolves a character's clamped, non-mutating anatomical proportion profile
 * combining canonical archetype defaults, era aging overrides, and optional runtime overrides.
 */
export function resolveCharacterProportions(
  id: CharacterArchetypeId,
  year: YearKey,
  overrides?: Partial<CharacterProportionProfile>
): CharacterProportionProfile {
  const base = CHARACTER_ART_BIBLE[id]?.proportions ?? DEFAULT_PROPORTIONS_BY_ID[id] ?? DEFAULT_PROPORTIONS_BY_ID.investigator;
  const eraOv = CHARACTER_ART_BIBLE[id]?.eraOverrides?.[year]?.proportions ?? ERA_PROPORTION_OVERRIDES[id]?.[year];
  const merged: CharacterProportionProfile = {
    age: overrides?.age ?? eraOv?.age ?? base.age,
    physique: overrides?.physique ?? eraOv?.physique ?? base.physique,
    limbLength: Math.min(1.12, Math.max(0.88, overrides?.limbLength ?? eraOv?.limbLength ?? base.limbLength)),
    postureForwardLean: Math.min(0.14, Math.max(-0.08, overrides?.postureForwardLean ?? eraOv?.postureForwardLean ?? base.postureForwardLean)),
    shoulderSlope: Math.min(1.25, Math.max(0.8, overrides?.shoulderSlope ?? eraOv?.shoulderSlope ?? base.shoulderSlope)),
    pelvisTilt: Math.min(0.08, Math.max(-0.08, overrides?.pelvisTilt ?? eraOv?.pelvisTilt ?? base.pelvisTilt)),
  };
  return merged;
}

/**
 * Resolves a character's era-aware facial anatomy build (non-mutating).
 */
export function resolveCharacterFace(
  id: CharacterArchetypeId,
  year: YearKey
): CharacterFacialBuild {
  const base = CHARACTER_ART_BIBLE[id]?.face ?? CHARACTER_ART_BIBLE.investigator.face;
  const ov = CHARACTER_ART_BIBLE[id]?.eraOverrides?.[year]?.faceOverrides;
  if (!ov) return { ...base, expressionTendency: { ...base.expressionTendency } };
  return {
    ...base,
    ...ov,
    expressionTendency: {
      ...base.expressionTendency,
      ...(ov.expressionTendency ?? {}),
    },
  };
}

/**
 * Resolves a character's complete era-specific visual specification.
 * Preserves canonical identity while reflecting period attire & aging (e.g. Voss 1953 vs 1986, Maren 1953/1986/2019).
 */
export function resolveCharacterArtSpec(
  id: CharacterArchetypeId,
  year: YearKey,
  proportionOverrides?: Partial<CharacterProportionProfile>
): ResolvedCharacterArtSpec {
  const base = CHARACTER_ART_BIBLE[id] ?? CHARACTER_ART_BIBLE.investigator;
  const ov = base.eraOverrides?.[year];
  const proportions = resolveCharacterProportions(id, year, proportionOverrides);
  const face = resolveCharacterFace(id, year);
  if (!ov) {
    return { ...base, face, year, eraNote: 'Canonical baseline appearance.', proportions };
  }
  return {
    ...base,
    face,
    coatHex: ov.coatHex ?? base.coatHex,
    coatSheenHex: ov.coatSheenHex ?? base.coatSheenHex,
    sleeveHex: ov.sleeveHex ?? base.sleeveHex,
    hairHex: ov.hairHex ?? base.hairHex,
    skinHex: ov.skinHex ?? base.skinHex,
    skinUndertoneHex: ov.skinUndertoneHex ?? base.skinUndertoneHex,
    headwear: ov.headwear ?? base.headwear,
    hairStyle: ov.hairStyle ?? base.hairStyle,
    garmentWear: ov.garmentWear ?? base.garmentWear,
    year,
    eraNote: ov.eraNote ?? 'Canonical era variant.',
    proportions,
  };
}
