import type { TimelineEraKey } from '../types/game';

export type FieldReflectionTrigger =
  | 'arrival'
  | 'discovery'
  | 'radio_resonance'
  | 'quiet_pause'
  | 'second_cycle';

export interface FieldReflectionNote {
  id: string;
  triggerKind: FieldReflectionTrigger;
  label: 'OPTIONAL FIELD REFLECTION · NON-CANONICAL';
  promptHeading: string;
  text: string;
}

export const FIELD_REFLECTION_CANON_NOTICE = 'OPTIONAL FIELD REFLECTION · NON-CANONICAL' as const;

export const JOURNAL_REFLECTION_PROMPTS: Record<string, string> = {
  s1e1: 'Notice how the ditch radio and bicycle marks sit in relation to the substation shoulder.',
  s1e2: 'Compare Daniel’s ceiling notebook equations with the street angle outside his window.',
  s1e3: 'Observe how the copper spool and rafter tally sit over an older foundation line.',
  s1e4: 'Track how the breaker load drops match the frequency spike rather than town consumption.',
  s1e5: 'Consider what the bolted bulkhead hides—and why 02:12 appears in fresh chalk.',
  s2e1: 'Watch Cabinet 09’s reflection on the arcade tiles versus the row beside it.',
  s2e2: 'Follow how Maren mapped dates across decades before the study hearth was lit.',
  s2e3: 'Notice the fresh 1953 concrete ribs matching the exact Tunnel 04 span from 1986.',
  s2e4: 'Compare the photographic plates on the light table against Restricted Stack 1953-B.',
  s2e5: 'Listen to the tolling bell versus the reverse tape loop—same geometry, opposite drift.',
  s3e1: 'Study how Emil’s copper bench anchors the same axis later encased in steel.',
  s3e2: 'Look past the wooden catwalk to the pine horizon below the mast.',
  s3e3: 'Note the pencil corrections along X-ray lightbox #33 and the sealed wax tray.',
  s3e4: 'Watch the telemetry lamp pulse beside the operator chair before touching the console.',
  s3e5: 'Stand between the gyroscope rings and note which century’s ribs line up overhead.',
};

const EPISODE_ARRIVAL_REFLECTIONS: Record<string, string> = {
  s1e1: 'Wet pine resin and ozone from the substation wires—the air around Route 14 feels heavier than the storm alone explains.',
  s1e2: 'Everything on Daniel’s desk was left mid-thought. Even the street lamp outside throws shadows that look measured rather than stray.',
  s1e3: 'This tin shed rests on stone footings far older than the county utility plates nailed to the rafters.',
  s1e4: 'The concrete hums through my boot soles before any meter needle moves. Whatever runs beneath town draws straight through here.',
  s1e5: 'Water drips along the bolted seal in steady intervals—almost keeping pace with the dead-band static.',
  s2e1: 'Neon buzz hides the cabinet hum at first, until you stand near Cabinet 09 and feel the glass tremble.',
  s2e2: 'Maren kept every strand taut across the study wall, as if loosening one thread would let the house forget.',
  s2e3: 'Thirty-three years earlier and the same arch ribs already hold that faint violet dust along the mortar.',
  s2e4: 'Cool light off the archive glass makes every photograph look older and newer at the same second.',
  s2e5: 'Silence in the Null Room doesn’t feel empty; it feels like a tape deck paused halfway between tracks.',
  s3e1: 'Warm kerosene and hot copper fill the loft—every coil here looks hand-wound to catch something no 1920 textbook named.',
  s3e2: 'Up on the ridge deck, wind combs through the guy wires like a bow pulled across bass strings.',
  s3e3: 'Clean steel and antiseptic hide nothing once you check the wax seals in the drawer.',
  s3e4: 'The console warmth lingers long after anyone sat in that armchair.',
  s3e5: 'All four decades converge on the same brass axis overhead. Nothing in Blackwood was ever built at random.',
};

const DISCOVERY_REFLECTIONS_BY_ERA: Record<TimelineEraKey, string[]> = {
  1920: [
    'Raw copper and hand-cut cedar—every connection here was improvised by feel and notebook math.',
    'Before municipal steel or concrete, somebody already drew the exact same frequency triangle in rosin and ink.',
  ],
  1953: [
    'Survey paint and fresh concrete make the project look official, yet the margins in these logs read like warnings.',
    'Every anchor bolt in this room lines up with blueprints from thirty-three years in the future.',
  ],
  1986: [
    'Another physical trace left out in the rain—ordinary county hardware carrying a pattern it was never rated for.',
    'Looking closer at the wear marks, it isn’t vandalism or storm damage. Someone stood right here keeping time.',
  ],
  2019: [
    'Modern housings sit cleanly over century-old drill holes, as if nobody ever tore out the core—just plated over it.',
    'Quiet LEDs mask the older analogue carrier, until the seam bleeds right through the metal.',
  ],
  2052: [
    'Rust and fractured concrete expose the same carrier geometry underneath everything Blackwood tried to seal.',
    'Even when the grid is dead, the air along this axis remembers the 86.6 MHz beat.',
  ],
};

export function getInvestigatorFieldReflection(params: {
  episodeId: string;
  year: TimelineEraKey;
  locationId: string;
  triggerKind: FieldReflectionTrigger;
  hotspotId?: string | null;
  tensionLevel?: number;
  cycleCount?: number;
  inspectedCount?: number;
}): FieldReflectionNote {
  const {
    episodeId,
    year,
    triggerKind,
    hotspotId = null,
    tensionLevel = 0,
    cycleCount = 1,
    inspectedCount = 0,
  } = params;

  const heading = JOURNAL_REFLECTION_PROMPTS[episodeId] ?? 'Field Observation Note';

  if (triggerKind === 'second_cycle' || (cycleCount > 1 && triggerKind === 'arrival')) {
    return {
      id: `refl_${episodeId}_cycle_${cycleCount}`,
      triggerKind: 'second_cycle',
      label: FIELD_REFLECTION_CANON_NOTICE,
      promptHeading: heading,
      text: 'The room’s geometry feels unsettlingly familiar—as if the floorboards remember where I stood before this loop began.',
    };
  }

  if (triggerKind === 'radio_resonance') {
    return {
      id: `refl_${episodeId}_866`,
      triggerKind: 'radio_resonance',
      label: FIELD_REFLECTION_CANON_NOTICE,
      promptHeading: heading,
      text: 'At 86.6 MHz the background static stops drifting and locks onto the room itself—the air rings around fixed anchor points.',
    };
  }

  if (triggerKind === 'discovery') {
    const pool = DISCOVERY_REFLECTIONS_BY_ERA[year] ?? DISCOVERY_REFLECTIONS_BY_ERA[1986];
    const seed = (hotspotId ? hotspotId.length : 0) + inspectedCount;
    return {
      id: `refl_${episodeId}_disc_${hotspotId ?? inspectedCount}`,
      triggerKind: 'discovery',
      label: FIELD_REFLECTION_CANON_NOTICE,
      promptHeading: heading,
      text: pool[seed % pool.length],
    };
  }

  if (triggerKind === 'quiet_pause') {
    const tenseText =
      tensionLevel >= 2
        ? 'Heart rate up slightly in the dark—best to sweep the brass beam along the floor edges before stepping further.'
        : 'Stepping still for a moment lets the room’s hum separate from the rain outside. Every detail here earns a second look.';
    return {
      id: `refl_${episodeId}_pause_${tensionLevel}`,
      triggerKind: 'quiet_pause',
      label: FIELD_REFLECTION_CANON_NOTICE,
      promptHeading: heading,
      text: tenseText,
    };
  }

  return {
    id: `refl_${episodeId}_arrival`,
    triggerKind: 'arrival',
    label: FIELD_REFLECTION_CANON_NOTICE,
    promptHeading: heading,
    text: EPISODE_ARRIVAL_REFLECTIONS[episodeId] ?? 'Damp air, low amber light, and a signal needle that refuses to settle.',
  };
}
