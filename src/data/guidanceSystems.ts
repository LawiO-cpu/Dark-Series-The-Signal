import {
  EXTRA_DIALOGUE_OPTIONS,
  ITEM_HOTSPOT_INTERACTIONS,
  type ItemHotspotReaction,
} from './benchmarkEnrichments';
import { CONTRADICTION_CONFRONTATIONS } from './immersiveSystems';
import {
  CONTRADICTIONS,
  EVIDENCE_LINKS,
  EVIDENCE_NODES,
  MAP_LOCATIONS,
  THEORIES,
} from './world';
import type {
  ContradictionDef,
  EpisodeDef,
  EvidenceLink,
  EvidenceNode,
  GameState,
  TheoryDef,
  YearKey,
} from '../types/game';
import type { CaseFileTab } from '../components/panels/CaseFilePanel';

export interface ItemInspectionSecret {
  itemId: string;
  actionLabel: string;
  reverseTitle: string;
  reverseText: string;
  clueStamp: string;
  quickAction?: 'radio' | 'cassette' | 'terminal' | 'arcade';
  quickActionLabel?: string;
}

export interface MapAnomalyScan {
  key: string; // `${locationId}:${year}`
  code: string;
  heading: string;
  reading: string;
  stamp: string;
  quickAction?: 'radio' | 'terminal';
  quickActionLabel?: string;
}

export interface TheoryPuzzleInsight {
  theoryId: string;
  label: string;
  insight: string;
  episodeIds: string[];
}

export const MAP_YEARS: YearKey[] = [1920, 1953, 1986, 2019];

/**
 * Tactile "Turn Over / Inspect Closely" secrets for every recovered inventory item.
 * Rewards players for actually examining objects inside their detective kit.
 */
export const ITEM_INSPECTIONS: Record<string, ItemInspectionSecret> = {
  item_radio: {
    itemId: 'item_radio',
    actionLabel: 'Pop Battery Hatch',
    reverseTitle: 'Etched Chassis Plate · SN-53-0212',
    reverseText:
      'Taped inside the battery compartment is a slip of onionskin paper from Daniel: "Do not stop at commercial FM. Hold the needle steady below 88 MHz after every episode — the iron vein bleeds new carriers into the dead band."',
    clueStamp: 'BAND: 86.6 FM · CHECK DEAD-BAND RADIO',
    quickAction: 'radio',
    quickActionLabel: 'Open Pocket Radio',
  },
  item_flashlight: {
    itemId: 'item_flashlight',
    actionLabel: 'Tilt Glass Lens',
    reverseTitle: 'Violet Phosphor Filter Ring',
    reverseText:
      'Inside the brass bezel sits a hand-cut 1953 survey lens tinted faint violet. Sweeping the beam slowly across shadowed walls wakes chalk tallies and surveyor ink invisible to sodium streetlights.',
    clueStamp: 'OPTIC: UV SPILL · PRESS [F] IN SCENE',
  },
  item_tape_a: {
    itemId: 'item_tape_a',
    actionLabel: 'Flip J-Card Spine',
    reverseTitle: 'Margin Penciling (Side B)',
    reverseText:
      'Under the folded cardboard insert someone scored "02:12 · REVERSE SPOOL" in shaky graphite. Ferric oxide has rubbed dark on the take-up reel — the message was spliced backward to survive thirty-three damp winters.',
    clueStamp: 'DECK: TRY REVERSE PLAYBACK ON CASSETTES',
    quickAction: 'cassette',
    quickActionLabel: 'Load in Cassette Deck',
  },
  item_token: {
    itemId: 'item_token',
    actionLabel: 'Inspect Rim Notch',
    reverseTitle: 'Mill Foundry Hallmark · 1920',
    reverseText:
      'Three triangular punch marks sit along the infinity groove — the same die pattern Emil Vance used on copper shims at Blackwood Mill. Cabinet 06 accepts it without dropping it into the coin box.',
    clueStamp: 'ALLOY: CU-ZN 1920 · CABINET 06 ACCESS',
    quickAction: 'arcade',
    quickActionLabel: 'Enter Orbit Arcade',
  },
  item_shed_key: {
    itemId: 'item_shed_key',
    actionLabel: 'Check Reverse Bow',
    reverseTitle: 'Halvorsen Load Stamp',
    reverseText:
      'Acid-etched on the cold iron underside are three equal ticks flanking a triangle: "11 | 11 | 11 = 33 MW · ZERO DRIFT." Whoever locked the shed also balanced the substation breakers.',
    clueStamp: 'KEYING: SUBSTATION BUS · 11 / 11 / 11',
  },
  item_tunnel_badge: {
    itemId: 'item_tunnel_badge',
    actionLabel: 'Read Laminate Backing',
    reverseTitle: 'Countersigned Clearance #33',
    reverseText:
      'Beneath the yellowed plastic seal is a faint carbon transfer: "AUTH 3314 · 11-07 · QUERY PERMITTED ON SIGNAL_OS." The clerk’s initials look hurried, as if typed during a brownout.',
    clueStamp: 'CLEARANCE: #3314 · SIGNAL_OS ACCESS',
    quickAction: 'terminal',
    quickActionLabel: 'Open SignalOS Terminal',
  },
  item_photo_pair: {
    itemId: 'item_photo_pair',
    actionLabel: 'Hold Negatives to Light',
    reverseTitle: 'Darkroom Grease-Pencil Date',
    reverseText:
      'Overlapping the two contact prints aligns the Tunnel 04 keystone to the millimeter. On the reverse of the 1953 plate, Maren wrote a single note: "Left the ledger open before I walked back through."',
    clueStamp: 'COMPARE: 1953 & 1986 ARCHWAY PLATES',
  },
  item_emil_spool: {
    itemId: 'item_emil_spool',
    actionLabel: 'Inspect Core Bobbin',
    reverseTitle: 'Wax-Sealed Winding Count',
    reverseText:
      'Printed along the mahogany spindle in indigo ink: "330 TURNS SILK WIRE · GROUNDED TO IRON VEIN · 33.0 kHz." When held beside your watch at quiet moments, the loose wire end vibrates at a steady pulse.',
    clueStamp: 'CORE: 330 TURNS · 33.0 kHz ZERO-CROSS',
    quickAction: 'radio',
    quickActionLabel: 'Listen on Pocket Radio',
  },
};

/**
 * Bespoke cross-era anomaly scans for all 13 `anomaly: true` location variants on the Blackwood Map.
 * Rewards flipping the 1920 / 1953 / 1986 / 2019 year switcher and surveying unlocked coordinates.
 */
export const MAP_ANOMALY_SCANS: Record<string, MapAnomalyScan> = {
  'river_road:1986': {
    key: 'river_road:1986',
    code: 'ANOM-86-RR',
    heading: 'Residual Standing Wave on Asphalt',
    reading:
      'Sodium lamps buzz 14 Hz flat along a six-meter radius around the bike’s kickstand marks. Wet pine needles align radially like iron filings pointing northeast toward the substation ridge.',
    stamp: 'BEARING: 042° NE · CARRIER 86.6 FM',
    quickAction: 'radio',
    quickActionLabel: 'Check Pocket Radio',
  },
  'orbit_arcade:1986': {
    key: 'orbit_arcade:1986',
    code: 'ANOM-86-OA',
    heading: 'Unplugged Flyback Resonance',
    reading:
      'Cabinet 06 leaks phosphor hiss despite a coiled power cord. Comparing 1953’s Telegraph Depot map shows the old switchboard grounding rod drops straight through the concrete under the coin door.',
    stamp: 'CROSS-ERA MATCH: 1953 TELEGRAPH GROUND',
  },
  'power_station:1953': {
    key: 'power_station:1953',
    code: 'ANOM-53-PS',
    heading: 'Excavation Compass Deflection',
    reading:
      'Survey notes mark a 33-degree needle swing directly over Turbine Pad B. Engineers dismissed it as magnetite ore, but the shaft intersects a buried 1920 drainage conduit running toward Tunnel 04.',
    stamp: 'DEFLECTION: 33° · CONDUIT TO TUNNEL 04',
  },
  'power_station:1986': {
    key: 'power_station:1986',
    code: 'ANOM-86-PS',
    heading: 'Recurring 02:12 Grid Dip',
    reading:
      'Substation strip charts show identical brownout troughs spaced thirty-three years to the night — each drawing 33 MW down into the earth return rather than out to town feeders.',
    stamp: 'LOAD SINK: 33 MW · EARTH RETURN',
  },
  'tunnel_04:1920': {
    key: 'tunnel_04:1920',
    code: 'ANOM-20-T4',
    heading: 'Acoustic Echo Inversion',
    reading:
      'Even as a raw limestone bore, lantern clinks return a fraction of a second early from the north face. Copper moisture streaks the ceiling directly beneath Emil Vance’s hillside mast.',
    stamp: 'ORIGIN SEAM: FIRST ECHO 1920',
  },
  'tunnel_04:1953': {
    key: 'tunnel_04:1953',
    code: 'ANOM-53-T4',
    heading: 'Thermal Seam Behind Welded Door',
    reading:
      'Frost refuses to settle on the relief digits "02:12". Air sampling logs filed under Site B note ozone and rain-soaked nylon — a fiber not sold in county stores in 1953.',
    stamp: 'SEALED: 1953-11-08 · OZONE SPIKE',
  },
  'tunnel_04:1986': {
    key: 'tunnel_04:1986',
    code: 'ANOM-86-T4',
    heading: 'Dual-Era Radio Bleed',
    reading:
      'Walking forty paces inward drops broadcast AM completely while raising a crisp two-way hum. Your pocket receiver picks up both 1953 telegraph ticks and a modern digital carrier hiss.',
    stamp: 'NODE: BIDIRECTIONAL PASSAGE',
    quickAction: 'radio',
    quickActionLabel: 'Tune Pocket Radio',
  },
  'tunnel_04:2019': {
    key: 'tunnel_04:2019',
    code: 'ANOM-19-T4',
    heading: 'Hairline Bulkhead Fracture',
    reading:
      'The concrete plug poured in 1987 sheared cleanly along a vertical plane without rebar bending. Dry 1986 autumn leaves sit inside the crack beside fresh condensation.',
    stamp: 'BREACH WIDTH: 48 CM · OPEN SEAM',
  },
  'keller_house:2019': {
    key: 'keller_house:2019',
    code: 'ANOM-19-KH',
    heading: 'Four-Era Thread Convergence',
    reading:
      'Infrared residue on the peeling wallpaper outlines pinholes moved over three decades. Every thread converges on three nodes: Old Mill (1920), Tunnel 04 (1953/1986), and the Ridge Bunker (2019).',
    stamp: 'AXIS: MILL → TUNNEL → BUNKER',
  },
  'municipal_archive:1953': {
    key: 'municipal_archive:1953',
    code: 'ANOM-53-MA',
    heading: 'Misfiled Carbon Ledger',
    reading:
      'Shelf 1953-B carries faint magnetic fogging across silver-gelatin envelopes. File "Subject 33" was stamped received three hours before the ambulance call was logged.',
    stamp: 'VAULT: 1953-B · TIMESTAMP DRIFT −3H',
    quickAction: 'terminal',
    quickActionLabel: 'Query SignalOS',
  },
  'old_mill:1920': {
    key: 'old_mill:1920',
    code: 'ANOM-20-OM',
    heading: 'Primary Copper Harmonic',
    reading:
      'Lightning rods lashed to Emil’s pine mast discharge downward on clear November nights. Soil assays register the strongest 33.0 kHz ground ripple anywhere in Blackwood.',
    stamp: 'PEAK: 33.0 kHz · PRIMARY ANCHOR',
  },
  'old_mill:2019': {
    key: 'old_mill:2019',
    code: 'ANOM-19-OM',
    heading: 'Four-Year Acoustic Overlap',
    reading:
      'Stone footings act like an open parabolic dish. Recorders placed at the center capture a 1920 music box, 1953 turbines, 1986 bicycle spokes, and 2019 tape hiss on a single mono track.',
    stamp: 'SUPERPOSITION: ALL 4 ERAS ACTIVE',
  },
  'relay_bunker:2019': {
    key: 'relay_bunker:2019',
    code: 'ANOM-19-RB',
    heading: 'Endless Tape Feedback Loop',
    reading:
      'Solar cells have failed twice since 2014, yet the transmitter continues feeding 86.6 FM into the ridge vein via inductive trickle from below. The loop ends only when the source coil relaxes.',
    stamp: 'TX: SELF-SUSTAINING · 86.6 FM',
    quickAction: 'terminal',
    quickActionLabel: 'Query SignalOS',
  },
};

/**
 * Tangible deduction payoffs inside StoryPanel's PuzzleWorkbench when the player confirms a theory in Case File.
 */
export const THEORY_PUZZLE_INSIGHTS: TheoryPuzzleInsight[] = [
  {
    theoryId: 'theory_33_cycle',
    label: 'The 33-Year Resonance',
    insight: 'Every seam anchors to multiples of 33 and the 02:12 power trough — subtract or balance by 33 across eras.',
    episodeIds: ['s1e2', 's1e4', 's1e5', 's2e1', 's2e3'],
  },
  {
    theoryId: 'theory_daniel_loop',
    label: 'Daniel Crossed Into 1953',
    insight: 'Cassette A aged thirty-three years after crossing backward — match 1986 recordings against 1953 registry slots.',
    episodeIds: ['s2e1', 's2e3', 's2e4', 's2e5'],
  },
  {
    theoryId: 'theory_maren_identity',
    label: 'The Archivist Walks Both Years',
    insight: 'Maren appears identical in both 1953 and 1986 plates — treat dual-dated archive entries as one continuous sequence.',
    episodeIds: ['s2e2', 's2e4', 's3e2', 's3e3'],
  },
  {
    theoryId: 'theory_origin_coil',
    label: 'Emil’s First Harmonic (1920)',
    insight: 'The 1920 coil, 1953 substation, and 1986 mast share one iron-vein ground — tune to the 1920 baseline harmonic.',
    episodeIds: ['s3e1', 's3e2', 's3e4', 's3e5'],
  },
  {
    theoryId: 'theory_self_operator',
    label: 'The Signal Was Always You',
    insight: 'The 2019 transmission mirrors your own actions forward — check symmetrical values across 1986 and 2019.',
    episodeIds: ['s3e4', 's3e5'],
  },
];

export interface UnscannedMapAnomaly {
  key: string;
  locId: string;
  locName: string;
  year: YearKey;
  label: string;
}

export interface ActionableGuidance {
  readyLinks: EvidenceLink[];
  readyTheories: TheoryDef[];
  openContradictions: ContradictionDef[];
  readyConfrontations: string[];
  caseCount: number;
  casePreferredTab: CaseFileTab;
  unscannedAnomalies: UnscannedMapAnomaly[];
  mapCount: number;
  usableItemReactions: ItemHotspotReaction[];
  usableDialogueItemIds: string[];
  uninspectedOwnedItems: string[];
  activeInSceneItemCount: number;
  itemsCount: number;
}

export function getMapAnomalyKey(locId: string, year: YearKey): string {
  return `${locId}:${year}`;
}

export function getUsableDialogueItemIdsForEpisode(
  state: GameState,
  episode: EpisodeDef
): string[] {
  const nodes = episode.dialogue ?? [];
  if (nodes.length === 0 || state.dialogueDone[episode.id]) return [];
  const startStep = state.dialogueIndexByEpisode[episode.id] ?? 0;
  const found = new Set<string>();
  for (let i = startStep; i < nodes.length; i += 1) {
    const baseOpts = nodes[i]?.options ?? [];
    const extraOpts = EXTRA_DIALOGUE_OPTIONS[`${episode.id}:${i}`] ?? [];
    for (const opt of [...baseOpts, ...extraOpts]) {
      if (opt.requiresItemId && state.inventory.includes(opt.requiresItemId)) {
        found.add(opt.requiresItemId);
      }
    }
  }
  return Array.from(found);
}

export function computeActionableGuidance(
  state: GameState,
  episode: EpisodeDef
): ActionableGuidance {
  const discoveredEv = new Set(state.discoveredEvidence);
  const discoveredLk = new Set(state.discoveredLinks);
  const confirmedTh = new Set(state.confirmedTheories);
  const resolvedConf = new Set(state.resolvedConfrontations);
  const scannedSet = new Set(state.scannedMapAnomalies ?? []);
  const inspectedSet = new Set(state.inspectedItems ?? []);
  const unlockedLocs = new Set(state.unlockedLocations);
  const usedIx = new Set(state.itemInteractionsFound);
  const ownedItems = new Set(state.inventory);

  // 1. Case File: unlinked ready pairs, ready theories, open contradictions & confrontable contradictions
  const readyLinks = EVIDENCE_LINKS.filter(
    (lk) => discoveredEv.has(lk.from) && discoveredEv.has(lk.to) && !discoveredLk.has(lk.id)
  );

  const readyTheories = THEORIES.filter(
    (th) =>
      !confirmedTh.has(th.id) &&
      th.requiredEvidence.every((eid) => discoveredEv.has(eid)) &&
      th.requiredLinks.every((lid) => discoveredLk.has(lid))
  );

  const openContradictions = CONTRADICTIONS.filter(
    (c) => discoveredEv.has(c.triggerEvidenceId) && !confirmedTh.has(c.resolvedByTheoryId)
  );

  const readyConfrontations = openContradictions
    .filter((c) => Boolean(CONTRADICTION_CONFRONTATIONS[c.id]) && !resolvedConf.has(c.id))
    .map((c) => c.id);

  const caseCount = readyLinks.length + readyTheories.length + readyConfrontations.length;
  const casePreferredTab: CaseFileTab =
    readyTheories.length > 0
      ? 'theories'
      : readyLinks.length > 0
      ? 'board'
      : readyConfrontations.length > 0 || openContradictions.length > 0
      ? 'contradictions'
      : 'board';

  // 2. Blackwood Map: unscanned anomalies across unlocked locations in all 4 eras
  const unscannedAnomalies: UnscannedMapAnomaly[] = [];
  for (const loc of MAP_LOCATIONS) {
    if (!unlockedLocs.has(loc.id)) continue;
    for (const yr of MAP_YEARS) {
      const v = loc.variants[yr];
      if (!v.anomaly) continue;
      const key = getMapAnomalyKey(loc.id, yr);
      if (!scannedSet.has(key)) {
        unscannedAnomalies.push({
          key,
          locId: loc.id,
          locName: loc.name,
          year: yr,
          label: v.label,
        });
      }
    }
  }
  const mapCount = unscannedAnomalies.length;

  // 3. Inventory: usable item reactions in current episode, dialogue item presentations, uninspected reverse sides
  const usableItemReactions = ITEM_HOTSPOT_INTERACTIONS.filter(
    (ix) =>
      ix.episodeId === episode.id &&
      ownedItems.has(ix.itemId) &&
      !usedIx.has(ix.id)
  );

  const usableDialogueItemIds = getUsableDialogueItemIdsForEpisode(state, episode);

  const uninspectedOwnedItems = state.inventory.filter(
    (id) => Boolean(ITEM_INSPECTIONS[id]) && !inspectedSet.has(id)
  );

  const activeSceneItemSet = new Set<string>([
    ...usableItemReactions.map((r) => r.itemId),
    ...usableDialogueItemIds,
  ]);
  const activeInSceneItemCount = activeSceneItemSet.size;

  const badgeItemSet = new Set<string>([
    ...usableItemReactions.map((r) => r.itemId),
    ...usableDialogueItemIds,
    ...uninspectedOwnedItems,
  ]);
  const itemsCount = badgeItemSet.size;

  return {
    readyLinks,
    readyTheories,
    openContradictions,
    readyConfrontations,
    caseCount,
    casePreferredTab,
    unscannedAnomalies,
    mapCount,
    usableItemReactions,
    usableDialogueItemIds,
    uninspectedOwnedItems,
    activeInSceneItemCount,
    itemsCount,
  };
}

export function getEvidenceLinkHook(
  state: GameState,
  evidenceId?: string
): { link: EvidenceLink; partner: EvidenceNode } | null {
  if (!evidenceId) return null;
  const discoveredEv = new Set(state.discoveredEvidence);
  const discoveredLk = new Set(state.discoveredLinks);
  for (const lk of EVIDENCE_LINKS) {
    if (discoveredLk.has(lk.id)) continue;
    if (lk.from === evidenceId && discoveredEv.has(lk.to)) {
      const partner = EVIDENCE_NODES.find((e) => e.id === lk.to);
      if (partner) return { link: lk, partner };
    }
    if (lk.to === evidenceId && discoveredEv.has(lk.from)) {
      const partner = EVIDENCE_NODES.find((e) => e.id === lk.from);
      if (partner) return { link: lk, partner };
    }
  }
  return null;
}

export function getTotalMapAnomalyCount(): number {
  let count = 0;
  for (const loc of MAP_LOCATIONS) {
    for (const yr of MAP_YEARS) {
      if (loc.variants[yr].anomaly) count += 1;
    }
  }
  return count;
}

export function getConfirmedInsightsForEpisode(
  state: GameState,
  episodeId: string
): TheoryPuzzleInsight[] {
  const confirmed = new Set(state.confirmedTheories);
  return THEORY_PUZZLE_INSIGHTS.filter(
    (tip) => confirmed.has(tip.theoryId) && tip.episodeIds.includes(episodeId)
  );
}
