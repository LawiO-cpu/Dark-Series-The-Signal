import type {
  AmbientPropCategory,
  AmbientPropKind,
  LocationArchetype,
  PsychologicalEventKind,
  TimelineEraKey,
  YearKey,
} from '../types/game';

export interface EraTreatment {
  year: TimelineEraKey;
  label: string;
  descriptor: string;
  lightingTone: string;
  accentHex: string;
  secondaryHex: string;
  fogRgb: string;
  dustRgb: string;
  rainRgb: string;
  cssFilter: string;
  vignetteTint: string;
}

export const ERA_TREATMENTS: Record<TimelineEraKey, EraTreatment> = {
  1920: {
    year: 1920,
    label: '1920 · COPPER & CANDLELIGHT',
    descriptor: 'Wax tapers, wound copper coils, hand-milled cedar, antique sepia warmth',
    lightingTone: 'Candlelight & early tungsten filament',
    accentHex: '#e5a955',
    secondaryHex: '#b37a42',
    fogRgb: '206, 158, 96',
    dustRgb: '247, 212, 148',
    rainRgb: '196, 178, 150',
    cssFilter: 'sepia(0.18) saturate(0.92) contrast(1.04) brightness(0.97)',
    vignetteTint: 'rgba(26, 16, 6, 0.44)',
  },
  1953: {
    year: 1953,
    label: '1953 · INDUSTRIAL SURVEY',
    descriptor: 'Bakelite switches, survey teal concrete, sodium lamps, damp quarry mist',
    lightingTone: 'Subdued warm relay lamps & steel cool shadow',
    accentHex: '#6cb8b4',
    secondaryHex: '#d4a35d',
    fogRgb: '126, 176, 180',
    dustRgb: '196, 224, 222',
    rainRgb: '164, 198, 202',
    cssFilter: 'saturate(0.84) contrast(1.05) hue-rotate(-4deg)',
    vignetteTint: 'rgba(8, 20, 22, 0.42)',
  },
  1986: {
    year: 1986,
    label: '1986 · ANALOG NIGHTFALL',
    descriptor: 'Rain-slick asphalt, CRT phosphor glow, sodium streetlamps, ferric tape hiss',
    lightingTone: 'Tungsten amber & nocturnal wet slate',
    accentHex: '#e8ac4e',
    secondaryHex: '#70c7c4',
    fogRgb: '146, 166, 188',
    dustRgb: '247, 223, 173',
    rainRgb: '186, 208, 228',
    cssFilter: 'contrast(1.04) saturate(1.02)',
    vignetteTint: 'rgba(7, 10, 16, 0.42)',
  },
  2019: {
    year: 2019,
    label: '2019 · COLD DIGITAL INFRASTRUCTURE',
    descriptor: 'LED worklights, brushed steel relays, glass condensation, quiet concrete',
    lightingTone: 'Crisp steel-blue digital cold',
    accentHex: '#7cb5d9',
    secondaryHex: '#70c7c4',
    fogRgb: '120, 156, 196',
    dustRgb: '184, 212, 240',
    rainRgb: '168, 198, 226',
    cssFilter: 'saturate(0.88) contrast(1.06) brightness(0.98) hue-rotate(5deg)',
    vignetteTint: 'rgba(6, 12, 22, 0.46)',
  },
  2052: {
    year: 2052,
    label: '2052 · UNSTABLE ECHO HORIZON',
    descriptor: 'Abandoned concrete shells, rusted masts, drifting ash, fractured carrier energy',
    lightingTone: 'Fractured pale cyan & oxidized crimson static',
    accentHex: '#e27463',
    secondaryHex: '#84d9d5',
    fogRgb: '154, 134, 136',
    dustRgb: '226, 170, 152',
    rainRgb: '176, 162, 168',
    cssFilter: 'saturate(0.55) contrast(1.18) brightness(0.88) sepia(0.14)',
    vignetteTint: 'rgba(28, 10, 10, 0.56)',
  },
};

export interface EnvironmentProfile {
  archetype: LocationArchetype;
  era: TimelineEraKey;
  titleTag: string;
  atmosphereSubtitle: string;
  continuityNote?: string;
  fogDensity: number; // 0..1
  fogSpeed: number; // px/sec factor
  fogColorRgb: string;
  volumetricShafts: boolean;
  shaftColorRgba: string;
  rainIntensity: number; // 0..1
  rainAngle: number; // negative leans left
  thunderEnabled: boolean;
  thunderChancePerSec: number;
  windowCondensation: boolean;
  branchSway: boolean;
  curtainSway: boolean;
  dustDensity: number; // 0..1
  dustColorRgb: string;
  fluorescentFlicker: boolean;
  candleFlicker: boolean;
  waterDrips: number; // 0..6 drip streams
  steamPlumes: number; // 0..5 plumes
  electricalSparks: boolean;
  hazardBeacon: boolean;
  tvMalfunction: boolean;
  diegeticClock: boolean;
  clockPosition?: { x: number; y: number };
  spinningMachinery: 'none' | 'vent' | 'turbine' | 'coil';
  spatialAnomalyRings: boolean;
  distantSilhouette: boolean;
  arcadeGlow: boolean;
  lampTintRgba: string;
  audioTensionBase: number; // 0..1
}

export interface AmbientPropDef {
  id: string;
  episodeId: string;
  roomId?: string;
  kind: AmbientPropKind;
  category: AmbientPropCategory;
  label: string;
  x: number;
  y: number;
  title: string;
  note: string;
  alternateNote?: string;
  toggleKey?: 'lampDimmed' | 'tvActive' | 'radioHum' | 'windowWiped' | 'cabinetPeek';
  eraEchoNote?: string;
  caption: string;
}

export interface PsychologicalEventDef {
  kind: PsychologicalEventKind;
  label: string;
  durationMs: number;
  subtitle: string;
  audioCaption: string;
  archetypes: LocationArchetype[];
  minParadox?: number;
}

const ARCHETYPE_DEFAULTS: Record<
  LocationArchetype,
  Omit<EnvironmentProfile, 'era' | 'titleTag' | 'atmosphereSubtitle' | 'continuityNote' | 'fogColorRgb' | 'dustColorRgb'>
> = {
  forest: {
    archetype: 'forest',
    fogDensity: 0.78,
    fogSpeed: 16,
    volumetricShafts: true,
    shaftColorRgba: '186, 208, 224, 0.055',
    rainIntensity: 0.86,
    rainAngle: -0.24,
    thunderEnabled: true,
    thunderChancePerSec: 0.055,
    windowCondensation: false,
    branchSway: true,
    curtainSway: false,
    dustDensity: 0.35,
    fluorescentFlicker: false,
    candleFlicker: false,
    waterDrips: 0,
    steamPlumes: 0,
    electricalSparks: false,
    hazardBeacon: false,
    tvMalfunction: false,
    diegeticClock: false,
    spinningMachinery: 'none',
    spatialAnomalyRings: false,
    distantSilhouette: true,
    arcadeGlow: false,
    lampTintRgba: '234, 184, 103, 0.06',
    audioTensionBase: 0.28,
  },
  bunker: {
    archetype: 'bunker',
    fogDensity: 0.34,
    fogSpeed: 8,
    volumetricShafts: true,
    shaftColorRgba: '132, 196, 194, 0.05',
    rainIntensity: 0,
    rainAngle: 0,
    thunderEnabled: false,
    thunderChancePerSec: 0,
    windowCondensation: false,
    branchSway: false,
    curtainSway: false,
    dustDensity: 0.62,
    fluorescentFlicker: true,
    candleFlicker: false,
    waterDrips: 3,
    steamPlumes: 1,
    electricalSparks: true,
    hazardBeacon: false,
    tvMalfunction: true,
    diegeticClock: true,
    clockPosition: { x: 0.84, y: 0.21 },
    spinningMachinery: 'vent',
    spatialAnomalyRings: false,
    distantSilhouette: false,
    arcadeGlow: false,
    lampTintRgba: '112, 199, 196, 0.06',
    audioTensionBase: 0.42,
  },
  residential: {
    archetype: 'residential',
    fogDensity: 0.16,
    fogSpeed: 5,
    volumetricShafts: true,
    shaftColorRgba: '247, 212, 148, 0.065',
    rainIntensity: 0.28,
    rainAngle: -0.18,
    thunderEnabled: true,
    thunderChancePerSec: 0.025,
    windowCondensation: true,
    branchSway: false,
    curtainSway: true,
    dustDensity: 0.58,
    fluorescentFlicker: false,
    candleFlicker: false,
    waterDrips: 0,
    steamPlumes: 0,
    electricalSparks: false,
    hazardBeacon: false,
    tvMalfunction: true,
    diegeticClock: true,
    clockPosition: { x: 0.16, y: 0.22 },
    spinningMachinery: 'none',
    spatialAnomalyRings: false,
    distantSilhouette: false,
    arcadeGlow: false,
    lampTintRgba: '245, 194, 114, 0.09',
    audioTensionBase: 0.16,
  },
  powerplant: {
    archetype: 'powerplant',
    fogDensity: 0.46,
    fogSpeed: 12,
    volumetricShafts: true,
    shaftColorRgba: '234, 174, 88, 0.06',
    rainIntensity: 0.35,
    rainAngle: -0.2,
    thunderEnabled: true,
    thunderChancePerSec: 0.035,
    windowCondensation: false,
    branchSway: false,
    curtainSway: false,
    dustDensity: 0.52,
    fluorescentFlicker: true,
    candleFlicker: false,
    waterDrips: 1,
    steamPlumes: 4,
    electricalSparks: true,
    hazardBeacon: true,
    tvMalfunction: false,
    diegeticClock: false,
    spinningMachinery: 'turbine',
    spatialAnomalyRings: false,
    distantSilhouette: false,
    arcadeGlow: false,
    lampTintRgba: '232, 162, 74, 0.08',
    audioTensionBase: 0.45,
  },
  cave: {
    archetype: 'cave',
    fogDensity: 0.68,
    fogSpeed: 10,
    volumetricShafts: true,
    shaftColorRgba: '112, 199, 196, 0.075',
    rainIntensity: 0,
    rainAngle: 0,
    thunderEnabled: false,
    thunderChancePerSec: 0,
    windowCondensation: false,
    branchSway: false,
    curtainSway: false,
    dustDensity: 0.82,
    fluorescentFlicker: false,
    candleFlicker: false,
    waterDrips: 5,
    steamPlumes: 2,
    electricalSparks: true,
    hazardBeacon: false,
    tvMalfunction: false,
    diegeticClock: false,
    spinningMachinery: 'coil',
    spatialAnomalyRings: true,
    distantSilhouette: true,
    arcadeGlow: false,
    lampTintRgba: '91, 164, 164, 0.085',
    audioTensionBase: 0.62,
  },
  hq: {
    archetype: 'hq',
    fogDensity: 0.12,
    fogSpeed: 4,
    volumetricShafts: true,
    shaftColorRgba: '234, 184, 103, 0.055',
    rainIntensity: 0,
    rainAngle: 0,
    thunderEnabled: false,
    thunderChancePerSec: 0,
    windowCondensation: false,
    branchSway: false,
    curtainSway: false,
    dustDensity: 0.45,
    fluorescentFlicker: false,
    candleFlicker: false,
    waterDrips: 0,
    steamPlumes: 0,
    electricalSparks: false,
    hazardBeacon: false,
    tvMalfunction: false,
    diegeticClock: true,
    clockPosition: { x: 0.88, y: 0.16 },
    spinningMachinery: 'none',
    spatialAnomalyRings: false,
    distantSilhouette: false,
    arcadeGlow: false,
    lampTintRgba: '234, 184, 103, 0.07',
    audioTensionBase: 0.12,
  },
  arcade: {
    archetype: 'arcade',
    fogDensity: 0.22,
    fogSpeed: 6,
    volumetricShafts: false,
    shaftColorRgba: '232, 172, 78, 0.05',
    rainIntensity: 0,
    rainAngle: 0,
    thunderEnabled: false,
    thunderChancePerSec: 0,
    windowCondensation: true,
    branchSway: false,
    curtainSway: false,
    dustDensity: 0.64,
    fluorescentFlicker: true,
    candleFlicker: false,
    waterDrips: 0,
    steamPlumes: 0,
    electricalSparks: false,
    hazardBeacon: false,
    tvMalfunction: true,
    diegeticClock: false,
    spinningMachinery: 'none',
    spatialAnomalyRings: false,
    distantSilhouette: false,
    arcadeGlow: true,
    lampTintRgba: '232, 172, 78, 0.085',
    audioTensionBase: 0.22,
  },
};

export function resolveEpisodeArchetype(episodeId: string, locationId: string): LocationArchetype {
  switch (episodeId) {
    case 's1e1':
    case 's1e3':
    case 's3e2':
      return 'forest';
    case 's1e2':
    case 's2e2':
      return 'residential';
    case 's1e4':
    case 's3e1':
      return 'powerplant';
    case 's1e5':
    case 's2e3':
    case 's2e5':
    case 's3e5':
      return 'cave';
    case 's2e1':
      return 'arcade';
    case 's2e4':
    case 's3e3':
    case 's3e4':
      return 'bunker';
    default:
      if (locationId === 'orbit_arcade') return 'arcade';
      if (locationId === 'power_station' || locationId === 'old_mill') return 'powerplant';
      if (locationId === 'tunnel_04') return 'cave';
      if (locationId === 'daniels_house' || locationId === 'keller_house') return 'residential';
      if (locationId === 'relay_bunker' || locationId === 'municipal_archive') return 'bunker';
      return 'forest';
  }
}

const EPISODE_ATMOSPHERE_META: Record<
  string,
  { titleTag: string; subtitle: string; continuityNote?: string }
> = {
  s1e1: {
    titleTag: 'BLACKWOOD FOREST · EXTERIOR',
    subtitle: 'Heavy rain, low river mist & sodium glare along Route 14',
  },
  s1e2: {
    titleTag: 'RESIDENTIAL INTERIOR · 1986',
    subtitle: 'Warm desk lamp, rain-streaked glass & ticking hallway clock',
  },
  s1e3: {
    titleTag: 'FOREST CLEARING · SHED',
    subtitle: 'Swaying wet cedar, pine fog & faint carrier hum inside corrugated tin',
    continuityNote: 'Built over the 1920 Old Mill north foundation',
  },
  s1e4: {
    titleTag: 'SUBSTATION · HIGH VOLTAGE',
    subtitle: 'Venting steam, sodium floodlights & 60 Hz transformer arcs',
  },
  s1e5: {
    titleTag: 'SUBTERRANEAN PASSAGE · TUNNEL 04',
    subtitle: 'Seeping groundwater, drifting prism dust & harmonic air pressure',
    continuityNote: 'Sealed excavation drift — active across 1953 & 1986',
  },
  s2e1: {
    titleTag: 'ORBIT ARCADE · AFTER HOURS',
    subtitle: 'Idle CRT phosphor glow, glass rain & low cabinet ballast hum',
  },
  s2e2: {
    titleTag: 'RESIDENTIAL INTERIOR · 2019',
    subtitle: 'Cold LED quiet, wet skylight condensation & unanswered landline',
    continuityNote: '33 YEARS LATER · Same valley, contemporary electrical grid',
  },
  s2e3: {
    titleTag: 'SURVEY DRIFT · TUNNEL 04 (1953)',
    subtitle: 'Freshly blasted rock, quarry mist & survey cable resonance',
    continuityNote: '33 YEARS EARLIER · Same corridor before the 1986 concrete seal',
  },
  s2e4: {
    titleTag: 'MUNICIPAL ARCHIVE · SUB-LEVEL',
    subtitle: 'Flickering fluorescent tubes, steel cabinets & damp concrete air',
  },
  s2e5: {
    titleTag: 'THE NULL ROOM · TEMPORAL SEAM',
    subtitle: 'Suspended dust particles, distorted reflections & dead-band stillness',
    continuityNote: 'Zero-drift pocket shared by all four Blackwood eras',
  },
  s3e1: {
    titleTag: 'OLD BLACKWOOD MILL · WORKSHOP',
    subtitle: 'Candlelight flicker, copper coil ozone & damp timber mist',
    continuityNote: '66 YEARS EARLIER · Predecessor to the 1986 pine shed & mast',
  },
  s3e2: {
    titleTag: 'RIDGE BROADCAST MAST · 1920',
    subtitle: 'High-altitude fog, gusting pine boughs & singing copper guy-wires',
    continuityNote: 'First Blackwood antenna — standing where the 1986 relay rises',
  },
  s3e3: {
    titleTag: 'CLINICAL VAULT · ARCHIVE ANNEX',
    subtitle: 'Unstable overhead tubes, turning vent blades & slow pipe drips',
    continuityNote: 'Adjacent lower chamber to the 1953 Municipal Archive',
  },
  s3e4: {
    titleTag: 'UNDERGROUND RELAY BUNKER · 2019',
    subtitle: 'Cooled server racks, ventilation draft & flickering status monitors',
    continuityNote: 'Modernized shell wrapping the 1953 concrete vault',
  },
  s3e5: {
    titleTag: 'THE ORIGIN CHAMBER · 1920',
    subtitle: 'Golden brass candle glow, water ripples & concentric seam harmonics',
    continuityNote: 'Root anchor beneath the mill — where 02:12 first folded',
  },
};

export function getEnvironmentProfile(
  episodeId: string,
  locationId: string,
  year: YearKey,
  roomId?: string,
  echoEraOverride?: TimelineEraKey | null
): EnvironmentProfile {
  const archetype = resolveEpisodeArchetype(episodeId, locationId);
  const era: TimelineEraKey = echoEraOverride ?? year;
  const eraTreat = ERA_TREATMENTS[era];
  const base = ARCHETYPE_DEFAULTS[archetype];
  const meta = EPISODE_ATMOSPHERE_META[episodeId] ?? {
    titleTag: `${archetype.toUpperCase()} · ${era}`,
    subtitle: eraTreat.descriptor,
  };

  const profile: EnvironmentProfile = {
    ...base,
    era,
    titleTag: meta.titleTag,
    atmosphereSubtitle: meta.subtitle,
    continuityNote: meta.continuityNote,
    fogColorRgb: eraTreat.fogRgb,
    dustColorRgb: eraTreat.dustRgb,
  };

  // Timeline-specific refinements while preserving location identity
  if (era === 1920) {
    profile.candleFlicker = true;
    profile.fluorescentFlicker = false;
    profile.tvMalfunction = false;
    profile.hazardBeacon = false;
    profile.shaftColorRgba = '238, 186, 108, 0.075';
    profile.lampTintRgba = '229, 169, 85, 0.1';
    if (episodeId === 's3e1') {
      profile.rainIntensity = 0.14;
      profile.steamPlumes = 2;
      profile.spinningMachinery = 'coil';
      profile.electricalSparks = true;
      profile.waterDrips = 1;
    }
    if (episodeId === 's3e5') {
      profile.candleFlicker = true;
      profile.spatialAnomalyRings = true;
      profile.waterDrips = 4;
      profile.dustDensity = 0.92;
    }
  } else if (era === 1953) {
    profile.shaftColorRgba = '126, 188, 190, 0.065';
    if (archetype === 'bunker') {
      profile.fogDensity = 0.42;
      profile.waterDrips = 4;
    }
    if (episodeId === 's2e5') {
      profile.spatialAnomalyRings = true;
      profile.fogDensity = 0.8;
      profile.dustDensity = 0.95;
      profile.audioTensionBase = 0.76;
    }
  } else if (era === 2019) {
    profile.shaftColorRgba = '124, 181, 217, 0.055';
    profile.lampTintRgba = '124, 181, 217, 0.07';
    if (episodeId === 's2e2') {
      profile.rainIntensity = 0.34;
      profile.windowCondensation = true;
      profile.curtainSway = true;
    }
    if (episodeId === 's3e4') {
      profile.hazardBeacon = true;
      profile.fluorescentFlicker = true;
      profile.electricalSparks = true;
    }
  } else if (era === 2052) {
    profile.fogDensity = Math.min(1, profile.fogDensity + 0.25);
    profile.dustDensity = 0.95;
    profile.spatialAnomalyRings = true;
    profile.electricalSparks = true;
    profile.fluorescentFlicker = true;
    profile.shaftColorRgba = '226, 116, 99, 0.075';
    profile.lampTintRgba = '132, 217, 213, 0.08';
    profile.audioTensionBase = 0.82;
  }

  // Subtle sub-room variation so moving between rooms feels tangibly different
  if (roomId) {
    const lower = roomId.toLowerCase();
    if (lower.includes('interior') || lower.includes('desk') || lower.includes('loft') || lower.includes('room') || lower.includes('cabin') || lower.includes('office')) {
      profile.rainIntensity = Math.min(profile.rainIntensity, 0.16);
      profile.branchSway = false;
      profile.fogDensity = Math.max(0.12, profile.fogDensity * 0.55);
      profile.dustDensity = Math.min(0.9, profile.dustDensity + 0.15);
    } else if (lower.includes('yard') || lower.includes('road') || lower.includes('ridge') || lower.includes('exterior') || lower.includes('gate') || lower.includes('porch')) {
      profile.fogDensity = Math.min(0.92, profile.fogDensity + 0.12);
      if (era === 1986 || era === 2019) {
        profile.rainIntensity = Math.max(profile.rainIntensity, 0.6);
      }
    } else if (lower.includes('vault') || lower.includes('tunnel') || lower.includes('shaft') || lower.includes('core') || lower.includes('lower')) {
      profile.waterDrips = Math.max(profile.waterDrips, 3);
      profile.rainIntensity = 0;
      profile.branchSway = false;
    }
  }

  return profile;
}

/**
 * Curated interactive environmental objects (non-duplicate storytelling, equipment,
 * and decorative props) subtly placed across the 15 episodes.
 */
export const SCENE_AMBIENT_PROPS: AmbientPropDef[] = [
  // S1E1 — River Road (1986)
  {
    id: 'prop_s1e1_radio',
    episodeId: 's1e1',
    kind: 'radio',
    category: 'EQUIPMENT',
    label: 'Roadside callbox',
    x: 14,
    y: 74,
    title: 'Emergency Callbox · Line Dead',
    note: 'Rusted aluminum housing bolted to a wet milepost. Lifting the receiver yields steady 60 Hz hum and two faint metronome clicks before fading back into rain.',
    alternateNote: 'Receiver clicked silent. Only rain tapping against the metal hood remains.',
    toggleKey: 'radioHum',
    caption: 'Dead phone line clicks, carrying faint carrier hum',
  },
  {
    id: 'prop_s1e1_paper',
    episodeId: 's1e1',
    kind: 'newspaper',
    category: 'STORYTELLING',
    label: 'Wet Gazette',
    x: 84,
    y: 77,
    title: 'Blackwood County Gazette · Nov 1986',
    note: 'A soaked broadsheet pinned under ditch gravel. The headline reads: "AUTUMN SUBSTATION LOAD TESTS SCHEDULED PAST MIDNIGHT — RESIDENTS REPORT TV INTERFERENCE."',
    caption: 'Damp newsprint rustles in the roadside wind',
  },

  // S1E2 — Daniel's House (1986)
  {
    id: 'prop_s1e2_lamp',
    episodeId: 's1e2',
    kind: 'lightswitch',
    category: 'EQUIPMENT',
    label: 'Hall switch',
    x: 9,
    y: 48,
    title: 'Bakelite Wall Switch',
    note: 'A warm brass-screw toggle. Dropping the overhead fixture lets the desk lamp and wet amber streetlight wash across Daniel’s bedroom desk.',
    alternateNote: 'Overhead filament clicks back on with a soft tungsten buzz.',
    toggleKey: 'lampDimmed',
    caption: 'Wall light switch clicks softly',
  },
  {
    id: 'prop_s1e2_window',
    episodeId: 's1e2',
    kind: 'window',
    category: 'DECORATIVE',
    label: 'Rainy pane',
    x: 88,
    y: 34,
    title: 'Fogged Bedroom Window',
    note: 'You sweep a sleeve across the cool condensation. Beyond the maple hedge, the Blackwood treeline stands pitch black except for a distant amber mast blink.',
    alternateNote: 'Fine moisture beads begin gathering back across the chilled glass.',
    toggleKey: 'windowWiped',
    caption: 'Sleeve squeaks gently across wet window glass',
  },
  {
    id: 'prop_s1e2_clock',
    episodeId: 's1e2',
    kind: 'clock',
    category: 'STORYTELLING',
    label: 'Wall clock',
    x: 16,
    y: 24,
    title: 'Kitchen Quartz Clock',
    note: 'An octagonal walnut-trim clock with a trembling brass second hand. It runs four seconds slow—paused once in 1986 when the neighborhood fuse tripped at 02:12.',
    caption: 'Steady quartz tick echoes in the quiet hallway',
  },
  {
    id: 'prop_s1e2_tv',
    episodeId: 's1e2',
    kind: 'tv',
    category: 'EQUIPMENT',
    label: 'Portable CRT',
    x: 79,
    y: 66,
    title: '13-Inch Portable Television',
    note: 'The rotary dial snaps into off-air snow between UHF channels 32 and 34. Phosphor hiss warms the corner of the room.',
    alternateNote: 'The CRT collapses to a pinpoint white dot and fades dark.',
    toggleKey: 'tvActive',
    caption: 'CRT power button snaps; faint static snow swells',
  },

  // S1E3 — Blackwood Shed (1986)
  {
    id: 'prop_s1e3_drawer',
    episodeId: 's1e3',
    kind: 'drawer',
    category: 'STORYTELLING',
    label: 'Tool drawer',
    x: 18,
    y: 72,
    title: 'Cedar Workbench Drawer',
    note: 'Smells of solder rosin, cedar shavings, and wet canvas. Inside lie three bent copper lugs stamped "1920 — B.M."—older than the shed around them.',
    caption: 'Wooden drawer scrapes against damp runners',
  },
  {
    id: 'prop_s1e3_photo',
    episodeId: 's1e3',
    kind: 'photo',
    category: 'STORYTELLING',
    label: 'Pinned snapshot',
    x: 84,
    y: 42,
    title: 'Curled Polaroid · Summer 1985',
    note: 'Daniel and Lukas squinting beside Orbit Arcade’s front glass. Over their shoulder inside the dim window, the ninth cabinet frame is visibly empty.',
    caption: 'Dry paper curls as you brush the corner',
  },

  // S1E4 — Power Station (1986)
  {
    id: 'prop_s1e4_panel',
    episodeId: 's1e4',
    kind: 'panel',
    category: 'EQUIPMENT',
    label: 'Breaker box',
    x: 12,
    y: 52,
    title: 'Auxiliary Lighting Panel',
    note: 'Heavy enameled steel door warm to the touch. Stepping down the auxiliary rail dims the overhead sodium glare so indicator needles read cleaner.',
    alternateNote: 'Auxiliary floodlights surge back with a heavy contactor clunk.',
    toggleKey: 'lampDimmed',
    caption: 'Industrial breaker clunks heavily into detent',
  },
  {
    id: 'prop_s1e4_cabinet',
    episodeId: 's1e4',
    kind: 'cabinet',
    category: 'DECORATIVE',
    label: 'Safety locker',
    x: 88,
    y: 60,
    title: 'Padlocked PPE Locker',
    note: 'Chalk tally marks line the inside vent louvers: 02:12 · 02:12 · 02:12. Someone on night shift logged three identical surges in a single week.',
    caption: 'Padlock clinks softly against steel locker',
  },

  // S1E5 — Tunnel 04 (1986)
  {
    id: 'prop_s1e5_panel',
    episodeId: 's1e5',
    kind: 'panel',
    category: 'EQUIPMENT',
    label: 'Bulkhead lamp',
    x: 14,
    y: 36,
    title: 'Caged Bulkhead Sconce',
    note: 'Wire-guarded glass dripping with mineral condensation. Flicking the rotary switch softens the glare, exposing faint phosphor dust drifting off the concrete seam.',
    alternateNote: 'Bulkhead cage flickers back to a damp amber glow.',
    toggleKey: 'lampDimmed',
    caption: 'Rotary bulkhead switch snaps; echo carries down-tunnel',
  },
  {
    id: 'prop_s1e5_belonging',
    episodeId: 's1e5',
    kind: 'belonging',
    category: 'STORYTELLING',
    label: 'Survey ribbon',
    x: 86,
    y: 74,
    title: 'Faded Teal Survey Ribbon',
    note: 'Knotted to a rock bolt beneath limestone stalactites. The cotton weave matches 1953 municipal survey tape—yet the knot looks freshly tightened.',
    caption: 'Damp fabric brushes softly against wet stone',
  },

  // S2E1 — Orbit Arcade (1986)
  {
    id: 'prop_s2e1_tv',
    episodeId: 's2e1',
    kind: 'tv',
    category: 'EQUIPMENT',
    label: 'Counter monitor',
    x: 15,
    y: 54,
    title: 'Service Counter Test Monitor',
    note: 'A monochrome security display aimed at the back corridor. Between static bars, you catch the silhouette of an unplugged ninth cabinet beside the fuse door.',
    alternateNote: 'Security monitor drops to dark tinted glass.',
    toggleKey: 'tvActive',
    caption: 'Service monitor tubes hum softly to life',
  },
  {
    id: 'prop_s2e1_belonging',
    episodeId: 's2e1',
    kind: 'belonging',
    category: 'STORYTELLING',
    label: 'Token cup',
    x: 85,
    y: 72,
    title: 'Cracked Wax Paper Token Cup',
    note: 'Two brass Orbit tokens left at the bottom beside a folded receipt dated November 6, 1986—timestamped 02:04 AM, though the arcade closed at eleven.',
    caption: 'Brass arcade tokens clink inside paper cup',
  },

  // S2E2 — Keller House (2019)
  {
    id: 'prop_s2e2_window',
    episodeId: 's2e2',
    kind: 'window',
    category: 'DECORATIVE',
    label: 'Skylight glass',
    x: 86,
    y: 28,
    title: 'Double-Glazed Rain Window',
    note: 'Clearing the interior mist reveals a 2019 Blackwood ridge lined with cell repeaters—built right along the sightline of the 1986 mast.',
    alternateNote: 'Cool valley air mists the lower sash once more.',
    toggleKey: 'windowWiped',
    caption: 'Condensation clears across double-glazed glass',
  },
  {
    id: 'prop_s2e2_photo',
    episodeId: 's2e2',
    kind: 'photo',
    category: 'STORYTELLING',
    label: 'Framed print',
    x: 14,
    y: 64,
    title: 'Silver-Framed Family Photograph',
    note: 'Maren Keller standing beside the old creek bridge in 1987. Someone carefully taped over the background milepost where the broadcast shed once stood.',
    eraEchoNote: 'After crossing the seam, the tape corner seems freshly lifted.',
    caption: 'Glass frame clicks lightly against plaster wall',
  },
  {
    id: 'prop_s2e2_clock',
    episodeId: 's2e2',
    kind: 'clock',
    category: 'DECORATIVE',
    label: 'Wall dial',
    x: 16,
    y: 24,
    title: 'Minimalist Brushed-Steel Clock',
    note: 'A radio-synced clock that refuses to lock onto the regional time tower after midnight. Every thirty-three minutes, the sweep hand hesitates by a beat.',
    caption: 'Soft brushed-steel stepper motor clicks',
  },

  // S2E3 — Tunnel 04 (1953)
  {
    id: 'prop_s2e3_radio',
    episodeId: 's2e3',
    kind: 'radio',
    category: 'EQUIPMENT',
    label: 'Field transceiver',
    x: 15,
    y: 74,
    title: '1953 Valve Field Set',
    note: 'Heavy olive enamel and cloth-braided leads. Its dial stops at 88 MHz, yet a warm carrier whistles just beneath the band floor at 86.6.',
    alternateNote: 'Vacuum tubes cool with tiny metallic pings.',
    toggleKey: 'radioHum',
    caption: 'Vacuum tube transceiver warms with faint whistle',
  },
  {
    id: 'prop_s2e3_belonging',
    episodeId: 's2e3',
    kind: 'belonging',
    category: 'STORYTELLING',
    label: 'Chalk drift mark',
    x: 84,
    y: 44,
    title: 'Fresh White Quarry Chalk',
    note: '"DRIFT 04 — DO NOT BLAST PAST 33m." Still powdery to the fingertip—the same wall that will be sealed in poured concrete thirty-three years from now.',
    caption: 'Dry chalk dust rubs off on your glove',
  },

  // S2E4 — Municipal Archive (1953)
  {
    id: 'prop_s2e4_drawer',
    episodeId: 's2e4',
    kind: 'drawer',
    category: 'STORYTELLING',
    label: 'Index drawer',
    x: 13,
    y: 66,
    title: 'Card Index · "BLACKWOOD — B"',
    note: 'Typed linen cards smell of cedar oil and ink. Between "BRIDGE, CREEK" and "BYLAWS," three cards were torn cleanly along the brass rod holes.',
    caption: 'Steel index tray glides on dry bearings',
  },
  {
    id: 'prop_s2e4_lamp',
    episodeId: 's2e4',
    kind: 'lightswitch',
    category: 'EQUIPMENT',
    label: 'Tube ballast',
    x: 87,
    y: 38,
    title: 'Fluorescent Row Switch',
    note: 'Clicking off the failing tube quiets its sharp 60 Hz buzz and drops the stacks into focused banker-lamp amber.',
    alternateNote: 'The overhead fluorescent flickers twice, then settles into steady cool light.',
    toggleKey: 'lampDimmed',
    caption: 'Fluorescent starter pings twice in the rafters',
  },

  // S2E5 — The Null Room (1953)
  {
    id: 'prop_s2e5_cassette',
    episodeId: 's2e5',
    kind: 'cassette',
    category: 'STORYTELLING',
    label: 'Unspooled tape',
    x: 16,
    y: 72,
    title: 'Loop of Brown Magnetic Ribbon',
    note: 'Ferric oxide tape does not belong in 1953. Yet a three-foot loop drifts effortlessly around an iron anchor ring, humming when your hand draws close.',
    caption: 'Thin tape ribbon rustles like dry leaves',
  },
  {
    id: 'prop_s2e5_clock',
    episodeId: 's2e5',
    kind: 'clock',
    category: 'STORYTELLING',
    label: 'Pocket watch',
    x: 84,
    y: 58,
    title: 'Stopped Brass Case Watch',
    note: 'Glass cracked straight through the two. Holding it upright makes the balance wheel twitch backward once before locking again at 02:12.',
    caption: 'Single reversed watch tick hangs in the stillness',
  },

  // S3E1 — Old Mill (1920)
  {
    id: 'prop_s3e1_lamp',
    episodeId: 's3e1',
    kind: 'lightswitch',
    category: 'EQUIPMENT',
    label: 'Lantern shutter',
    x: 12,
    y: 44,
    title: 'Brass Oil Lantern Hood',
    note: 'Lowering the tin shade mellows the mill workshop to warm ember glow, making stray blue corona along the wound coil easier to read.',
    alternateNote: 'Raising the hood spills warm paraffin light across the workbench.',
    toggleKey: 'lampDimmed',
    caption: 'Tin lantern shutter slides with a soft metallic rasp',
  },
  {
    id: 'prop_s3e1_newspaper',
    episodeId: 's3e1',
    kind: 'newspaper',
    category: 'STORYTELLING',
    label: '1920 almanac',
    x: 86,
    y: 72,
    title: 'Almanac · Autumn 1920',
    note: 'Pencil margins track lunar tides alongside copper wire gauge. On November 7, a neat ink circle surrounds "02:12 — FIRST RESONANCE TEST."',
    caption: 'Thick rag-paper pages rustle warmly',
  },

  // S3E2 — Broadcast Mast (1920)
  {
    id: 'prop_s3e2_belonging',
    episodeId: 's3e2',
    kind: 'belonging',
    category: 'STORYTELLING',
    label: 'Guy-wire',
    x: 15,
    y: 52,
    title: 'Tensioned Copper Guy-Wire',
    note: 'Resting two fingers against the braided wire reveals a low musical hum—even when the mountain wind pauses between gusts.',
    caption: 'Braided copper wire sings softly in the mist',
  },
  {
    id: 'prop_s3e2_cabinet',
    episodeId: 's3e2',
    kind: 'cabinet',
    category: 'DECORATIVE',
    label: 'Waxed crate',
    x: 84,
    y: 74,
    title: 'Tarred Instrument Crate',
    note: 'Stenciled "HALVORSEN WORKS · 1920". Inside sits straw packing and an invoice for four porcelain insulators too large for any ordinary wireless set.',
    caption: 'Damp crate lid creaks lightly',
  },

  // S3E3 — Clinical Vault (1953)
  {
    id: 'prop_s3e3_tv',
    episodeId: 's3e3',
    kind: 'tv',
    category: 'EQUIPMENT',
    label: 'CRT scope',
    x: 86,
    y: 52,
    title: 'Green-Phosphor Trace Scope',
    note: 'Powering the bench unit draws two nearly identical sine waves drifting in and out of phase—labeled simply "SUBJECT A" and "ECHO A."',
    alternateNote: 'Phosphor line folds inward and dims.',
    toggleKey: 'tvActive',
    caption: 'Bench oscilloscope clicks on with soft whistle',
  },
  {
    id: 'prop_s3e3_drawer',
    episodeId: 's3e3',
    kind: 'drawer',
    category: 'STORYTELLING',
    label: 'Glass tray',
    x: 14,
    y: 70,
    title: 'Enameled Specimen Drawer',
    note: 'Empty glass vials and a brass tuning fork etched "86.6". When nudged, the fork rings longer than steel should.',
    caption: 'Glass vials clink beside a faint metallic ring',
  },

  // S3E4 — Relay Bunker (2019)
  {
    id: 'prop_s3e4_panel',
    episodeId: 's3e4',
    kind: 'panel',
    category: 'EQUIPMENT',
    label: 'Rack dimmer',
    x: 13,
    y: 44,
    title: 'Worklight Maintenance Switch',
    note: 'Dropping the overhead LED array highlights the buried 1953 concrete ribs still framing the modern steel server racks.',
    alternateNote: 'Cold maintenance LEDs hum back to full brightness.',
    toggleKey: 'lampDimmed',
    caption: 'Digital relay clicks; LED banks shift softly',
  },
  {
    id: 'prop_s3e4_cabinet',
    episodeId: 's3e4',
    kind: 'cabinet',
    category: 'STORYTELLING',
    label: 'Patch bay',
    x: 87,
    y: 68,
    title: 'Legacy Coax Patch Bay',
    note: 'Labeled "DO NOT TERMINATE — ROUTE 1986/1953". The brass jack housing is warm despite zero logged grid draw.',
    caption: 'Braided coax shield taps softly against steel',
  },

  // S3E5 — Origin Chamber (1920)
  {
    id: 'prop_s3e5_belonging',
    episodeId: 's3e5',
    kind: 'belonging',
    category: 'STORYTELLING',
    label: 'Carved stone',
    x: 15,
    y: 72,
    title: 'Limestone Foundation Mark',
    note: 'Three crisp geometric notches—triangle, infinity, diamond—chiseled into damp bedrock beside a puddle that ripples in steady 3/4 time.',
    caption: 'Single drop echoes across the stone chamber',
  },
  {
    id: 'prop_s3e5_radio',
    episodeId: 's3e5',
    kind: 'radio',
    category: 'EQUIPMENT',
    label: 'Brass horn',
    x: 85,
    y: 50,
    title: 'Early Acoustic Resonator Horn',
    note: 'Leaning toward the flared brass bell, you hear a layered hush: wet 1986 tires on asphalt, 1953 relay clicks, and 2019 ventilation air braided into one breath.',
    alternateNote: 'The brass bell settles back to damp chamber silence.',
    toggleKey: 'radioHum',
    caption: 'Brass horn resonates with distant braided ambience',
  },
];

export function getAmbientPropsForEpisode(episodeId: string, roomId?: string): AmbientPropDef[] {
  return SCENE_AMBIENT_PROPS.filter(
    (p) => p.episodeId === episodeId && (!p.roomId || !roomId || p.roomId === roomId)
  );
}

/**
 * Rare, restrained psychological environmental anomalies.
 * Never disruptive, never repetitive jumpscares, never shown during puzzles/dialogue.
 */
export const PSYCHOLOGICAL_EVENTS: PsychologicalEventDef[] = [
  {
    kind: 'clock_impossible',
    label: 'TEMPORAL DRIFT',
    durationMs: 5200,
    subtitle: 'The wall clock slips past twelve and holds briefly on an impossible hour—02:12 · 33:33.',
    audioCaption: 'Clock ticks twice backward, then resumes normally',
    archetypes: ['residential', 'bunker', 'hq'],
  },
  {
    kind: 'tv_ghost',
    label: 'UNPOWERED CRT',
    durationMs: 4800,
    subtitle: 'A dark screen briefly glows with fine pale snow—even though its power cord hangs slack.',
    audioCaption: 'Soft unpowered CRT static blooms and fades',
    archetypes: ['residential', 'bunker', 'arcade'],
  },
  {
    kind: 'radio_cross_decade',
    label: 'CARRIER BLEED · 86.6 FM',
    durationMs: 5400,
    subtitle: 'Through the static, a voice from another decade reads a weather forecast for a storm that already passed.',
    audioCaption: 'Distant analog broadcast whispers beneath room tone',
    archetypes: ['forest', 'residential', 'bunker', 'powerplant', 'cave', 'arcade'],
  },
  {
    kind: 'photo_shift',
    label: 'MEMORY ECHO',
    durationMs: 4600,
    subtitle: 'In the corner of your eye, a detail in the room looks arranged the way it will be thirty-three years later.',
    audioCaption: 'Quiet low-frequency harmonic sigh',
    archetypes: ['residential', 'bunker', 'arcade'],
  },
  {
    kind: 'silhouette_vanish',
    label: 'DISTANT FIGURE',
    durationMs: 6200,
    subtitle: 'A tall silhouette stands motionless beyond the mist. Draw closer and only wet pine remains.',
    audioCaption: 'Single distant footstep on wet gravel stops abruptly',
    archetypes: ['forest', 'cave'],
  },
  {
    kind: 'era_bleed_2052',
    label: 'TIMELINE REFLECTION · 2052',
    durationMs: 4200,
    subtitle: 'For three heartbeats, the lighting cools and fractures—an echo of this exact room left abandoned in 2052.',
    audioCaption: 'Deep seam resonance drifts past like a far-off train',
    archetypes: ['forest', 'bunker', 'residential', 'powerplant', 'cave', 'arcade'],
    minParadox: 15,
  },
  {
    kind: 'lamp_dim',
    label: 'VOLTAGE DROP',
    durationMs: 4000,
    subtitle: 'The nearest fixture dips to a quiet ember immediately as the room goes dead still.',
    audioCaption: 'Filament hum drops a half-step, then steadies',
    archetypes: ['residential', 'bunker', 'powerplant', 'arcade'],
  },
  {
    kind: 'voice_echo',
    label: 'FAMILIAR PHRASE',
    durationMs: 5200,
    subtitle: 'A faint half-remembered echo drifts across the air: "Meet me before 02:12—do not answer the second ring."',
    audioCaption: 'Soft whispered echo dissolves into ambient rain',
    archetypes: ['forest', 'cave', 'bunker', 'powerplant', 'residential'],
  },
];

export function pickPsychologicalEvent(
  archetype: LocationArchetype,
  paradox: number,
  lastKind?: PsychologicalEventKind | null
): PsychologicalEventDef {
  const pool = PSYCHOLOGICAL_EVENTS.filter(
    (ev) =>
      ev.archetypes.includes(archetype) &&
      (ev.minParadox === undefined || paradox >= ev.minParadox) &&
      ev.kind !== lastKind
  );
  const safePool = pool.length > 0 ? pool : PSYCHOLOGICAL_EVENTS;
  return safePool[Math.floor(Math.random() * safePool.length)];
}

export const RELEASE_VERSION = 'v1.33.0';
export const RELEASE_CODENAME = 'Psychological Immersion · The Observer Effect';
