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

export type CharacterFacialBuild = {
  /** Relative cranium & jaw width multiplier (0.85..1.15). */
  jawWidth: number;
  /** Jaw vertical taper / chin sharpness (0.8..1.2). */
  jawHeight: number;
  /** Cheekbone prominence along X/Z for low-poly side-lighting catch. */
  cheekboneProminence: number;
  /** Nose bridge projection & length multiplier. */
  noseLength: number;
  noseWidth: number;
  /** Individual brow bar thickness. */
  browThickness: number;
  /** Neutral brow angle bias (radians, positive = stern/inward slant). */
  browSlantBias: number;
};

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
      jawHeight: 1.02,
      cheekboneProminence: 1.08,
      noseLength: 1.05,
      noseWidth: 0.96,
      browThickness: 1.0,
      browSlantBias: 0.04,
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
      jawWidth: 1.1,
      jawHeight: 1.06,
      cheekboneProminence: 1.05,
      noseLength: 1.08,
      noseWidth: 1.08,
      browThickness: 1.24,
      browSlantBias: 0.1,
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
      jawWidth: 0.9,
      jawHeight: 0.96,
      cheekboneProminence: 1.12,
      noseLength: 0.98,
      noseWidth: 0.88,
      browThickness: 0.84,
      browSlantBias: 0.02,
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
      jawHeight: 1.02,
      cheekboneProminence: 1.06,
      noseLength: 1.12,
      noseWidth: 1.06,
      browThickness: 1.2,
      browSlantBias: 0.06,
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
      jawWidth: 0.92,
      jawHeight: 0.92,
      cheekboneProminence: 1.04,
      noseLength: 0.92,
      noseWidth: 0.88,
      browThickness: 0.86,
      browSlantBias: -0.02,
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
      jawWidth: 0.88,
      jawHeight: 0.88,
      cheekboneProminence: 0.95,
      noseLength: 0.88,
      noseWidth: 0.9,
      browThickness: 0.82,
      browSlantBias: -0.05,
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
      jawHeight: 1.02,
      cheekboneProminence: 1.06,
      noseLength: 1.04,
      noseWidth: 0.94,
      browThickness: 0.96,
      browSlantBias: 0.05,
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
      jawWidth: 1.12,
      jawHeight: 1.04,
      cheekboneProminence: 1.02,
      noseLength: 1.06,
      noseWidth: 1.12,
      browThickness: 1.28,
      browSlantBias: 0.12,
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
      jawWidth: 0.94,
      jawHeight: 1.02,
      cheekboneProminence: 1.14,
      noseLength: 1.04,
      noseWidth: 0.88,
      browThickness: 0.9,
      browSlantBias: 0.0,
    },
    signatureAccessories: ['cyan_visor', 'spectral_headphones', 'telemetry_chest_node', 'halo_ring'],
    postureNote: 'Unnaturally still floating poise with slow phase-drift coat flare.',
    defaultEmotion: 'temporal_disorientation',
  },
};

export interface ResolvedCharacterArtSpec extends CharacterArtSpec {
  year: YearKey;
  eraNote: string;
}

/**
 * Resolves a character's complete era-specific visual specification.
 * Preserves canonical identity while reflecting period attire & aging (e.g. Voss 1953 vs 1986, Maren 1953/1986/2019).
 */
export function resolveCharacterArtSpec(
  id: CharacterArchetypeId,
  year: YearKey
): ResolvedCharacterArtSpec {
  const base = CHARACTER_ART_BIBLE[id] ?? CHARACTER_ART_BIBLE.investigator;
  const ov = base.eraOverrides?.[year];
  if (!ov) {
    return { ...base, year, eraNote: 'Canonical baseline appearance.' };
  }
  return {
    ...base,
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
  };
}
