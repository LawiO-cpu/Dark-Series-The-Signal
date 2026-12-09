import type {
  ArcadeGameId,
  CassetteTape,
  DialogueOption,
  GameState,
  PuzzleDifficulty,
  YearKey,
} from '../types/game';
import { EPISODES } from './episodes';
import { DIFFICULTY_META } from './puzzleLore';
import { ENDINGS, EVIDENCE_NODES, INVENTORY_ITEMS, PEOPLE, THEORIES } from './world';
import { computeCaseResolution, computeRoute } from '../state/gameReducer';

/* ===================== DIFFICULTY RANK HELPER ===================== */
export const DIFFICULTY_RANK: Record<PuzzleDifficulty, number> = {
  story: 1,
  standard: 2,
  archivist: 3,
};

export function higherDifficulty(
  a?: PuzzleDifficulty,
  b?: PuzzleDifficulty
): PuzzleDifficulty | undefined {
  if (!a) return b;
  if (!b) return a;
  return DIFFICULTY_RANK[a] >= DIFFICULTY_RANK[b] ? a : b;
}

/* ===================== STAT-GATED & PRESENT-EVIDENCE DIALOGUE ===================== */
/**
 * Keyed by `${episodeId}:${dialogueNodeIndex}`.
 * Appends stat-gated, relation-gated, or "Present Evidence / Item" options dynamically
 * so Case File deductions and Inventory tools meaningfully pay off in conversations.
 */
export const EXTRA_DIALOGUE_OPTIONS: Record<string, DialogueOption[]> = {
  's1e1:0': [
    {
      id: 'x_s1e1_bell',
      label: 'Present Daniel’s brass bicycle bell reading (02:12)',
      tag: 'PRESENT EVIDENCE',
      isPresentEvidence: true,
      requiresEvidenceId: 'ev_bike_bell',
      reply:
        'Voss freezes mid-sentence, his flashlight dipping to the mud. “Stopped upright, no skid marks… dammit. We pulled a report just like that out of the 1953 flood folder before county hall sealed it.”',
      statDelta: { evidence: 4, trust: 4 },
      relationDelta: { personId: 'voss', delta: 6 },
      consequence: 'Confronted Inspector Voss with the upright bicycle evidence at River Road.',
    },
    {
      id: 'x_s1e1_radio_voss',
      label: 'Hold up the field receiver locked near 86.6 FM',
      tag: 'PRESENT EVIDENCE',
      isPresentEvidence: true,
      requiresEvidenceId: 'ev_866_signal',
      reply:
        'Voss shifts his collar up against the drizzle and stares at the glowing dial. “That carrier was decommissioned before I made sergeant. Arthur Halvorsen signed the shutdown slip in November 1953.”',
      statDelta: { evidence: 4, paradox: 2 },
      relationDelta: { personId: 'voss', delta: 6 },
    },
  ],
  's1e2:0': [
    {
      id: 'x_s1e2_trust_maren',
      label: 'Press gently: “You already knew what we’d find in Daniel’s desk.”',
      tag: 'TRUST CHECK',
      requiresStat: { stat: 'trust', min: 52 },
      reply:
        'She exhales slowly and sets her glasses beside the cassette. “Not Daniel specifically. Only the interval. Thirty-three years is long enough for a town to forget the hum.”',
      statDelta: { trust: 5, evidence: 3 },
      relationDelta: { personId: 'maren', delta: 10 },
      consequence: 'Earned Maren’s candid admission about the 33-year interval early.',
    },
    {
      id: 'x_s1e2_tape_maren',
      label: 'Play back the 1953 tape hiss for Maren to identify',
      tag: 'PRESENT ITEM',
      isPresentEvidence: true,
      requiresItemId: 'item_tape_a',
      reply:
        'Maren’s hand brushes the speaker grille before she catches herself. “Blue wax pencil on the spine… that’s my calibration reel. Nobody should still be carrying that outside the archive.”',
      statDelta: { evidence: 4, paradox: 2 },
      relationDelta: { personId: 'maren', delta: 8 },
    },
  ],
  's1e4:0': [
    {
      id: 'x_s1e4_paradox_op',
      label: 'Ask straight into the static: “Why does your cadence match mine?”',
      tag: 'PARADOX CHECK',
      requiresStat: { stat: 'paradox', min: 10 },
      reply:
        'A long, dry burst of carrier silence fills the substation. “Because you haven’t stood in the bunker chair yet. Balance the thirty-three units first—ask who wrote the script later.”',
      statDelta: { paradox: 5, evidence: 4 },
      relationDelta: { personId: 'operator', delta: 8 },
      consequence: 'Forced the Operator to hesitate about the cadence of their own voice.',
    },
    {
      id: 'x_s1e4_key_op',
      label: 'Tap Daniel’s brass shed key against the intercom mic',
      tag: 'PRESENT ITEM',
      isPresentEvidence: true,
      requiresItemId: 'item_shed_key',
      reply:
        'The chime echoes twice—once in 1986, and once an octave flatter through cold concrete. “Three marks on the bow,” the Operator murmurs. “Good. Then Halvorsen’s latch already knows your hand.”',
      statDelta: { evidence: 4, paradox: 2 },
      relationDelta: { personId: 'operator', delta: 6 },
    },
  ],
  's2e1:0': [
    {
      id: 'x_s2e1_token_hannah',
      label: 'Show Hannah Daniel’s warm brass Orbit Arcade token',
      tag: 'PRESENT ITEM',
      isPresentEvidence: true,
      requiresItemId: 'item_token',
      reply:
        'Hannah turns the coin beneath the marquee glow. “That’s from the second batch—we stamped those for maintenance techs after the breaker caught fire. Daniel never played without one tucked in his cuff.”',
      statDelta: { evidence: 3, trust: 4 },
      relationDelta: { personId: 'hannah', delta: 9 },
    },
    {
      id: 'x_s2e1_ev_hannah',
      label: 'Show Hannah the tri-mark evidence notes from Blackwood Shed',
      tag: 'PRESENT EVIDENCE',
      isPresentEvidence: true,
      requiresEvidenceId: 'ev_tri_marks',
      reply:
        'She crouches beside the coin door and scrapes away gray dust. The same three glyphs are etched beneath the transformer mount. “The cabinet repairman in ’84 must have been working from Maren’s schematic.”',
      statDelta: { evidence: 5, trust: 4 },
      relationDelta: { personId: 'hannah', delta: 8 },
    },
  ],
  's2e4:0': [
    {
      id: 'x_s2e4_photo_maren',
      label: 'Lay the 1953 & 1986 glass negatives side by side',
      tag: 'PRESENT EVIDENCE',
      isPresentEvidence: true,
      requiresEvidenceId: 'ev_maren_photo',
      reply:
        'The darkroom lamp hums between you. “The scar along the collarbone,” Maren whispers. “You really brought the loupe. Yes. I stood in both photographs—thirty-three years apart, wearing the same winter wool.”',
      statDelta: { evidence: 6, trust: 5, paradox: 3 },
      relationDelta: { personId: 'maren', delta: 12 },
      consequence: 'Confronted Maren with the matching collarbone scar across 1953 and 1986.',
    },
    {
      id: 'x_s2e4_badge_maren',
      label: 'Present the unaged Substation Tunnel 04 pass',
      tag: 'PRESENT ITEM',
      isPresentEvidence: true,
      requiresItemId: 'item_tunnel_badge',
      reply:
        'Maren checks the stamped brass corner. “Halvorsen issued four of these. One stayed in his coat, one went down the culvert, and the ink on yours hasn’t even yellowed.”',
      statDelta: { evidence: 4, trust: 3 },
      relationDelta: { personId: 'maren', delta: 7 },
    },
  ],
  's2e5:0': [
    {
      id: 'x_s2e5_trust_daniel',
      label: 'Steady Daniel: “I kept every recording. You aren’t erased.”',
      tag: 'TRUST CHECK',
      requiresStat: { stat: 'trust', min: 58 },
      reply:
        'The static around Daniel’s shoulders settles into warm amber light. “I was scared the bicycle would be gone by morning. If you remember me in both years, maybe I still have a door home.”',
      statDelta: { trust: 6, fear: -6 },
      relationDelta: { personId: 'daniel', delta: 12 },
    },
    {
      id: 'x_s2e5_tape_daniel',
      label: 'Hold up the twin archival plates to prove 1953 kept him safe',
      tag: 'PRESENT ITEM',
      isPresentEvidence: true,
      requiresItemId: 'item_photo_pair',
      reply:
        'Daniel touches the edge of the negative sleeve gently. “Maren never left me alone in the clinic. Even when I couldn’t explain what a Walkman was, she wrote down every number I remembered.”',
      statDelta: { evidence: 5, trust: 4 },
      relationDelta: { personId: 'daniel', delta: 10 },
    },
  ],
  's3e1:0': [
    {
      id: 'x_s3e1_evidence_emil',
      label: 'Show Emil the 3 : 6 : 9 surge charts from sixty-six years ahead',
      tag: 'EVIDENCE CHECK',
      requiresStat: { stat: 'evidence', min: 45 },
      reply:
        'Emil’s soot-stained fingers tremble over the blue graph paper. “Eighteen turns total… my God, I haven’t even finished winding the third bobbin and your machine already measures my grief.”',
      statDelta: { evidence: 6, paradox: 4 },
      relationDelta: { personId: 'emil', delta: 10 },
      consequence: 'Proved to Emil Vance in 1920 that his coil survived into 1986.',
    },
  ],
  's3e4:0': [
    {
      id: 'x_s3e4_spool_op',
      label: 'Place Emil’s 1920 silk-wrapped spool on the bunker console',
      tag: 'PRESENT ITEM',
      isPresentEvidence: true,
      requiresItemId: 'item_emil_spool',
      reply:
        'Every VU meter pins softly to zero before exhaling warm static. “You brought the first wire all the way to the last room,” the Operator says quietly. “Then whatever happens downstairs is finally yours to decide.”',
      statDelta: { evidence: 6, paradox: 4, trust: 4 },
      relationDelta: { personId: 'operator', delta: 12 },
      consequence: 'Laid Emil’s original 1920 spool directly across the 2019 relay console.',
    },
    {
      id: 'x_s3e4_evidence_op',
      label: 'Recite Halvorsen’s Warden Protocol checksum back to the chair',
      tag: 'EVIDENCE CHECK',
      requiresStat: { stat: 'evidence', min: 55 },
      reply:
        'For the first time across three seasons, the Operator laughs softly through the static. “Paper Shield, 11/11/11, 86.6. Then I really didn’t forget anything on the walk down.”',
      statDelta: { evidence: 5, trust: 4 },
      relationDelta: { personId: 'operator', delta: 9 },
    },
  ],
  's1e3:0': [
    {
      id: 'x_s1e3_tape_daniel',
      label: 'Hold the 1953 cassette hiss close to the iron door latch',
      tag: 'PRESENT ITEM',
      isPresentEvidence: true,
      requiresItemId: 'item_tape_a',
      reply:
        'Daniel gasps softly inside the static. “That hum—that’s the same tape I found in the rafters! Three marks: triangle first, then the loop, then the diamond. Don’t swap the last two.”',
      statDelta: { evidence: 4, trust: 4 },
      relationDelta: { personId: 'daniel', delta: 8 },
    },
  ],
  's1e5:0': [
    {
      id: 'x_s1e5_badge_maren',
      label: 'Show Maren the Substation Tunnel 04 pass from the relay box',
      tag: 'PRESENT ITEM',
      isPresentEvidence: true,
      requiresItemId: 'item_tunnel_badge',
      reply:
        'Maren exhales a plume of mist. “Then the substation already handed you the key. Locker four opens on the exact minute the streetlamps die—drop the leading zero.”',
      statDelta: { evidence: 4, trust: 4 },
      relationDelta: { personId: 'maren', delta: 7 },
    },
  ],
  's2e2:0': [
    {
      id: 'x_s2e2_evidence_maren',
      label: 'Cross-check the 1986 substation power surge against Maren’s yarn pins',
      tag: 'PRESENT EVIDENCE',
      isPresentEvidence: true,
      requiresEvidenceId: 'ev_power_surge',
      reply:
        'A hidden postscript clicks on at the reel tail: “Notice the 33-year spacing on every breaker trip—1920, 1953, 1986, 2019. Pin them in rising order and the circle closes.”',
      statDelta: { evidence: 5, paradox: 3 },
      relationDelta: { personId: 'maren', delta: 6 },
    },
  ],
  's2e3:0': [
    {
      id: 'x_s2e3_wall_op',
      label: 'Cite the closed circle from Maren’s 2019 red-thread study wall',
      tag: 'PRESENT EVIDENCE',
      isPresentEvidence: true,
      requiresEvidenceId: 'ev_family_wall',
      reply:
        'The hum behind the brass door steadies into a pure warm chord. “Good. You saw that it’s a ring, not a staircase. Anchor fifty-three, eighty-six, and nineteen without waking twenty.”',
      statDelta: { evidence: 4, paradox: 4 },
      relationDelta: { personId: 'operator', delta: 8 },
    },
  ],
  's3e2:0': [
    {
      id: 'x_s3e2_coil_emil',
      label: 'Hold up the schematic readings from Emil’s under-mill copper coil',
      tag: 'PRESENT EVIDENCE',
      isPresentEvidence: true,
      requiresEvidenceId: 'ev_emil_coil',
      reply:
        'Emil shields his eyes against the freezing sleet and stares at your margin note. “3 : 6 : 9… then the horn really is picking up my own basement across seventy years of rain.”',
      statDelta: { evidence: 5, trust: 4 },
      relationDelta: { personId: 'emil', delta: 9 },
    },
  ],
  's3e3:0': [
    {
      id: 'x_s3e3_photo_voss',
      label: 'Slide the twin archival plates beneath young Voss’s desk lamp',
      tag: 'PRESENT ITEM',
      isPresentEvidence: true,
      requiresItemId: 'item_photo_pair',
      reply:
        'Patrolman Voss steps back until his heels hit the filing cabinet. “That’s Miss Keller from the town survey—stamped thirty-three years apart without a single new line on her face. Take the file.”',
      statDelta: { evidence: 6, paradox: 4 },
      relationDelta: { personId: 'voss', delta: 10 },
      consequence: 'Showed young Patrolman Voss Maren’s unaged 1953 & 1986 photographs.',
    },
  ],
  's3e5:0': [
    {
      id: 'x_s3e5_spool_emil',
      label: 'Return Emil’s own silk-wrapped spool from sixty-six years downstream',
      tag: 'PRESENT ITEM',
      isPresentEvidence: true,
      requiresItemId: 'item_emil_spool',
      nextIndex: 1,
      reply:
        'Emil cradles the worn copper bobbin in both hands—still warm, its green patina younger than his own grief. “My knot at the flange… then it truly came home. Go ahead—face the microphone.”',
      statDelta: { trust: 8, evidence: 6, paradox: 4 },
      relationDelta: { personId: 'emil', delta: 14 },
      consequence: 'Returned Emil’s 1920 silk-wrapped spool to his hands in the Origin Chamber.',
    },
  ],
  's3e5:1': [
    {
      id: 'x_s3e5_paradox_op',
      label: 'Present Folder #33: “Daniel survived because we refused to forget.”',
      tag: 'PRESENT EVIDENCE',
      isPresentEvidence: true,
      requiresEvidenceId: 'ev_subject_33',
      reply:
        'The oscilloscope inside the Operator’s visor flattens into a single steady horizon line. “Every number checked. Every name kept. Whatever comes after 02:12 belongs to you now.”',
      statDelta: { trust: 8, evidence: 6, fear: -6 },
      relationDelta: { personId: 'operator', delta: 12 },
    },
  ],
};

/* ===================== ITEM-INTERACTIVE HOTSPOT REACTIONS ===================== */
export interface ItemHotspotReaction {
  id: string;
  episodeId: string;
  hotspotId: string;
  itemId: string;
  actionLabel: string;
  title: string;
  text: string;
  statDelta: { evidence?: number; trust?: number; paradox?: number };
  puzzleClue?: string;
}

export const ITEM_HOTSPOT_INTERACTIONS: ItemHotspotReaction[] = [
  {
    id: 'ix_s1e1_radio_bike',
    episodeId: 's1e1',
    hotspotId: 'hs_s1e1_bike',
    itemId: 'item_radio',
    actionLabel: 'Sweep Radio Over Bicycle Frame',
    title: 'Residual 86.6 MHz Magnetization',
    text: 'Holding the field receiver near the steel handlebars spikes the needle hard at 86.6 FM. The iron frame absorbed a strong standing wave seconds before Daniel stepped off.',
    statDelta: { evidence: 3, paradox: 2 },
    puzzleClue: 'Receiver spikes cleanly at 86.6 FM along the steel frame.',
  },
  {
    id: 'ix_s1e2_radio_map',
    episodeId: 's1e2',
    hotspotId: 'hs_s1e2_map',
    itemId: 'item_radio',
    actionLabel: 'Trace Fault Line With Receiver',
    title: 'Sub-Floor Iron Vein Hum',
    text: 'As the antenna crosses Daniel’s penciled line between the Old Mill and Tunnel 04, a low 1953 mains hum buzzes out of the speaker—matching 1953’s 33-year offset.',
    statDelta: { evidence: 3 },
    puzzleClue: '1986 − 33 = 1953 · 1953 − 33 = 1920.',
  },
  {
    id: 'ix_s1e3_token_carving',
    episodeId: 's1e3',
    hotspotId: 'hs_s1e3_carving',
    itemId: 'item_token',
    actionLabel: 'Press Brass Token Into Carving',
    title: 'Matching Mill Stamp Groove',
    text: 'The rim of Daniel’s brass arcade token fits inside the carved triangle’s bevel. Someone used an Orbit maintenance coin as a template to scribe the lock order.',
    statDelta: { evidence: 3, paradox: 1 },
  },
  {
    id: 'ix_s1e4_key_plate',
    episodeId: 's1e4',
    hotspotId: 'hs_s1e4_plate',
    itemId: 'item_shed_key',
    actionLabel: 'Test Tri-Mark Key Against Bus Plate',
    title: 'Halvorsen’s Engraved Inspection Note',
    text: 'Sliding the brass key behind the loose inspection plate pops open a stamped tag: “TOTAL LOAD 33 MW CONSERVED — SHUNT TO BALANCE 11 / 11 / 11.”',
    statDelta: { evidence: 4 },
    puzzleClue: 'Tag behind plate confirms 33 MW conserved across A, B, and C.',
  },
  {
    id: 'ix_s1e5_badge_door',
    episodeId: 's1e5',
    hotspotId: 'hs_s1e5_door',
    itemId: 'item_tunnel_badge',
    actionLabel: 'Hold Tunnel Pass Under Seam Lamp',
    title: 'Micro-Stamped Warden Serial',
    text: 'The amber glow inside Tunnel 04 reveals faint stamped numbers along the badge’s brass rivet: 02:12 · 11-07 · 3314—Arthur Halvorsen’s secondary vault date.',
    statDelta: { evidence: 4, paradox: 2 },
    puzzleClue: 'Badge micro-stamp reads 11-07 / 3314.',
  },
  {
    id: 'ix_s2e1_token_pcb',
    episodeId: 's2e1',
    hotspotId: 'hs_s2e1_pcb',
    itemId: 'item_token',
    actionLabel: 'Bridge Test Pin With Brass Token',
    title: 'Diagnostic 86.6 Pin Flash',
    text: 'Touching the brass token momentarily to the top-center copper pad sparks an amber diagnostic LED labeled “86.6 HARMONIC LOOP — AVOID BURNED CENTER CAP.”',
    statDelta: { evidence: 4 },
  },
  {
    id: 'ix_s2e4_tape_frame',
    episodeId: 's2e4',
    hotspotId: 'hs_s2e4_frame_a',
    itemId: 'item_tape_a',
    actionLabel: 'Compare Cassette Label Ink to Negative',
    title: 'Identical Archivist Grease Pencil',
    text: 'Both the 1953 cassette spine and the darkroom sleeve share Maren Keller’s unmistakable hooked “3” and blue wax pencil grade—discontinued in 1958.',
    statDelta: { evidence: 4, trust: 2 },
  },
  {
    id: 'ix_s3e1_photo_ledger',
    episodeId: 's3e1',
    hotspotId: 'hs_s3e1_ledger',
    itemId: 'item_photo_pair',
    actionLabel: 'Compare Locket in Emil’s Ledger',
    title: 'Heirloom Cross-Era Match',
    text: 'The sketch pressed inside Emil’s 1920 ledger matches the exact cracked brass locket visible on Maren’s collar in the 1953 excavation portrait.',
    statDelta: { evidence: 5, paradox: 2 },
  },
  {
    id: 'ix_s3e5_spool_coil',
    episodeId: 's3e5',
    hotspotId: 'hs_s3e5_coil',
    itemId: 'item_emil_spool',
    actionLabel: 'Align 1920 Spool Beside Primary Winding',
    title: 'Zero-Beat Harmonic Resonance',
    text: 'The loose copper thread hums straight out toward Emil’s frame, hovering a millimeter off the oak bench. All four eras—1920, 1953, 1986, 2019—synchronize to a single heartbeat.',
    statDelta: { evidence: 5, paradox: 4 },
  },
];

/* ===================== REACTIVE PAST-CHOICE CALLBACKS ===================== */
export interface EpisodeCallbackRule {
  episodeId: string;
  choiceId: string;
  fromCode: string;
  text: string;
}

export const EPISODE_CALLBACKS: EpisodeCallbackRule[] = [
  {
    episodeId: 's1e2',
    choiceId: 'c_s1e1_answer',
    fromCode: 'S1 E1',
    text: 'Because you broadcast your own name into 86.6 FM on River Road, faint background static in Daniel’s bedroom still carries the tail syllable of your voice.',
  },
  {
    episodeId: 's1e2',
    choiceId: 'c_s1e1_maren',
    fromCode: 'S1 E1',
    text: 'Because you shared the River Road recording with Maren first, she arrived here with her 1953 calibration notebook already open.',
  },
  {
    episodeId: 's1e3',
    choiceId: 'c_s1e2_copy',
    fromCode: 'S1 E2',
    text: 'Your dubbed backup cassette sits zipped inside your coat pocket—keeping the original safe from the shed’s magnetic drift.',
  },
  {
    episodeId: 's1e5',
    choiceId: 'c_s1e4_surge',
    fromCode: 'S1 E4',
    text: 'Because you drove the full 33-unit surge down Tunnel 04, the brickwork ahead radiates dry autumn heat and smells strongly of ozone.',
  },
  {
    episodeId: 's1e5',
    choiceId: 'c_s1e4_log',
    fromCode: 'S1 E4',
    text: 'Because you stabilized the town grid first, Blackwood’s streetlights stayed on above ground—leaving the tunnel corridor narrower but quieter.',
  },
  {
    episodeId: 's2e1',
    choiceId: 'c_s1e2_hannah',
    fromCode: 'S1 E2',
    text: 'Hannah still keeps the folded note you left her taped beside the Orbit Arcade change dispenser.',
  },
  {
    episodeId: 's2e2',
    choiceId: 'c_s1e5_call',
    fromCode: 'S1 E5',
    text: 'Maren’s ledger has a fresh pencil timestamp at the bottom: she heard your radio call through the seam before you stepped inside.',
  },
  {
    episodeId: 's2e4',
    choiceId: 'c_s2e2_burn',
    fromCode: 'S2 E2',
    text: 'Because you removed Maren’s personal letters from the Evidence Wall, county inspectors left her darkroom files untouched.',
  },
  {
    episodeId: 's2e5',
    choiceId: 'c_s1e5_watch',
    fromCode: 'S1 E5',
    text: 'Because you wound Daniel’s stopped wristwatch backward at the hatch, its second hand ticks steadily counterclockwise inside the Null Room.',
  },
  {
    episodeId: 's3e1',
    choiceId: 'c_s2e5_promise',
    fromCode: 'S2 E5',
    text: 'Your promise to bring Daniel home weighs beside Emil’s unfinished copper coil—every turn of wire now feels personal.',
  },
  {
    episodeId: 's3e3',
    choiceId: 'c_s2e4_ally',
    fromCode: 'S2 E4',
    text: 'Working with Maren paid off: she slipped an index margin note inside the clinic ledger pointing straight to Folder #33.',
  },
  {
    episodeId: 's3e4',
    choiceId: 'c_s3e1_dampen',
    fromCode: 'S3 E1',
    text: 'The wet-wool dampening you wrapped in 1920 left a faint salt crust on the 2019 relay transformer—keeping the carrier unusually steady.',
  },
  {
    episodeId: 's3e5',
    choiceId: 'c_s3e3_voss',
    fromCode: 'S3 E3',
    text: 'The quiet copy you left for young Inspector Voss ensured Blackwood never buried the truth completely, sixty-six years before tonight.',
  },
  {
    episodeId: 's3e5',
    choiceId: 'c_s3e4_arm',
    fromCode: 'S3 E4',
    text: 'Upstairs in 2019, the armed relay transmitter still hums softly through the bedrock, ready to broadcast the instant you choose.',
  },
];

/* ===================== CROSS-ERA CHARACTER IDENTITY WEB ===================== */
export interface CharacterWebEdge {
  id: string;
  from: string;
  to: string;
  label: string;
  secretLabel?: string;
  secretTheoryId?: string;
  kind: 'bond' | 'signal' | 'paradox' | 'identity';
}

export const CHARACTER_WEB_POSITIONS: Record<string, { x: number; y: number; anchorYear: YearKey }> = {
  emil: { x: 16, y: 24, anchorYear: 1920 },
  maren: { x: 40, y: 74, anchorYear: 1953 },
  voss: { x: 64, y: 22, anchorYear: 1986 },
  daniel: { x: 42, y: 30, anchorYear: 1986 },
  hannah: { x: 68, y: 74, anchorYear: 1986 },
  operator: { x: 86, y: 48, anchorYear: 2019 },
};

export const CHARACTER_WEB_EDGES: CharacterWebEdge[] = [
  {
    id: 'w_emil_maren',
    from: 'emil',
    to: 'maren',
    label: 'Silver Locket Lineage',
    secretLabel: 'Heirloom passed across 1920 → 1953 excavation',
    secretTheoryId: 'theory_origin_coil',
    kind: 'bond',
  },
  {
    id: 'w_emil_daniel',
    from: 'emil',
    to: 'daniel',
    label: 'Standing Wave (1920 → 1986)',
    secretLabel: 'First coil opened the 02:12 seam Daniel crossed',
    secretTheoryId: 'theory_33_cycle',
    kind: 'signal',
  },
  {
    id: 'w_daniel_maren',
    from: 'daniel',
    to: 'maren',
    label: 'Missing Boy / Archivist',
    secretLabel: 'Sheltered in 1953 as Clinic Subject #33',
    secretTheoryId: 'theory_daniel_loop',
    kind: 'paradox',
  },
  {
    id: 'w_maren_voss',
    from: 'maren',
    to: 'voss',
    label: 'Sealed 1953 County Ledger',
    secretLabel: 'Same woman in 1953 & 1986 plates (unaged 33 yrs)',
    secretTheoryId: 'theory_maren_identity',
    kind: 'identity',
  },
  {
    id: 'w_daniel_hannah',
    from: 'daniel',
    to: 'hannah',
    label: 'Orbit Arcade Tokens',
    kind: 'bond',
  },
  {
    id: 'w_daniel_voss',
    from: 'daniel',
    to: 'voss',
    label: 'Open Case · Nov 07, 1986',
    kind: 'bond',
  },
  {
    id: 'w_hannah_operator',
    from: 'hannah',
    to: 'operator',
    label: 'Modified Cabinet Trunk Line',
    secretLabel: '86.6 FM piggybacked through Arcade ROM bus',
    secretTheoryId: 'theory_33_cycle',
    kind: 'signal',
  },
  {
    id: 'w_voss_operator',
    from: 'voss',
    to: 'operator',
    label: 'Unlicensed 86.6 FM Voice',
    secretLabel: 'Future echo of the investigator’s own relay chair',
    secretTheoryId: 'theory_self_operator',
    kind: 'identity',
  },
  {
    id: 'w_maren_operator',
    from: 'maren',
    to: 'operator',
    label: 'Warden Schematics (2019 → 1953)',
    secretLabel: 'Bootstrap loop co-designed with Dr. Halvorsen',
    secretTheoryId: 'theory_self_operator',
    kind: 'paradox',
  },
];

/* ===================== REACTIVE CHARACTER EPILOGUE CARDS ===================== */
export interface CharacterEpilogueCard {
  personId: string;
  name: string;
  role: string;
  affinity: number;
  statusTag: string;
  outcome: string;
}

export function computeCharacterEpilogues(
  state: GameState,
  endingId: string
): CharacterEpilogueCard[] {
  const high = (id: string) => (state.relations[id] ?? 50) >= 62;
  const low = (id: string) => (state.relations[id] ?? 50) < 42;
  const chose = (choiceId: string) => Object.values(state.episodeDecisions).includes(choiceId);

  return PEOPLE.map((person) => {
    const aff = state.relations[person.id] ?? person.baseAffinity;
    let statusTag = 'REMEMBERED';
    let outcome = '';

    switch (person.id) {
      case 'daniel':
        if (endingId === 'end_mercy_crossing') {
          statusTag = 'RETURNED · 1986';
          outcome =
            'Wakes beside his bicycle on River Road at 02:13 with warm static on his coat and a cassette bearing your voice tucked inside his pocket.';
        } else if (endingId === 'end_true_origin' || endingId === 'end_quiet_band') {
          statusTag = 'UNBOUND';
          outcome = high('daniel')
            ? 'Rides past Tunnel 04 without stopping—the latch is ordinary rust again. In the morning he pauses at Orbit Arcade, unsure why a brass token makes him smile.'
            : 'Leaves River Road untouched by the seam, though he never quite shakes the dream of an autumn snowstorm behind red brick.';
        } else if (endingId === 'end_open_fracture') {
          statusTag = 'BETWEEN YEARS';
          outcome = 'Walks freely across overlapping streetlights where 1953 snow melts against warm 1986 asphalt.';
        } else {
          statusTag = 'ECHOED · 1953';
          outcome = chose('c_s2e5_promise')
            ? 'Still keeps the promise you made in the Null Room, winding his stopped wristwatch while waiting for the next carrier sweep.'
            : 'Survives inside the 1953 clinical ledger as Subject #33, leaving three chalk marks along every fresh tunnel wall.';
        }
        break;
      case 'maren':
        if (endingId === 'end_quiet_band' || endingId === 'end_true_origin') {
          statusTag = 'ARCHIVED IN PEACE';
          outcome = high('maren')
            ? 'Finally retires the Paper Shield decoys. With the locket cool against her collar, she donates Arthur Halvorsen’s honest schematics to Blackwood Library.'
            : 'Closes the basement archive quietly, locking away the last blue wax pencil without telling another soul what stood beneath the substation.';
        } else if (chose('c_s2e4_ally')) {
          statusTag = 'ALLIED WARDEN';
          outcome = 'Remains your staunchest witness across both eras, preserving the twin negatives side by side in a lead-lined drawer.';
        } else if (low('maren')) {
          statusTag = 'WITHDRAWN';
          outcome = 'Disappears from municipal payroll before winter, leaving only neat blank tabs where the 1953 survey belonged.';
        } else {
          statusTag = 'GUARDING THE VEIN';
          outcome = 'Continues adjusting the Warden Protocol dampers every thirty-three Novembers so no stranger stumbles through unprepared.';
        }
        break;
      case 'voss':
        if (chose('c_s3e3_voss') || high('voss')) {
          statusTag = 'CASE REOPENED';
          outcome =
            'Keeps the unredacted copy of Folder #33 beside his desk lamp. For the first time in thirty years, the Blackwood Police ledger tells the truth about River Road.';
        } else if (endingId === 'end_unwitnessed') {
          statusTag = 'SEALED RECORD';
          outcome = 'Files your completed binder inside Evidence Locker 14—signing the seal himself with a hand that faintly trembles.';
        } else {
          statusTag = 'ON PATROL';
          outcome = 'Still pulls his cruiser onto the shoulder of River Road at 02:12, scanning 86.6 FM to make sure the band stays clear.';
        }
        break;
      case 'hannah':
        if (high('hannah') || chose('c_s1e2_hannah')) {
          statusTag = 'KEEPER OF ORBIT';
          outcome =
            'Keeps the last cabinet powered past midnight with one free credit permanently taped beneath the coin slot—in case Daniel or you ever drop back in.';
        } else if (chose('c_s2e1_erase')) {
          statusTag = 'CLEAN ROM';
          outcome = 'Wonders for years why the top high-score table reset overnight during the November power dip, yet refuses to junk the motherboard.';
        } else {
          statusTag = 'SIGNAL WATCHER';
          outcome = 'Turns the arcade basement into an amateur radio club, listening patiently to autumn weather bands.';
        }
        break;
      case 'emil':
        if (endingId === 'end_true_origin') {
          statusTag = 'CONSOLED · 1920';
          outcome =
            'Sets down his soldering iron before closing the master switch. Grief stays in 1920—but it stays human, answered by a voice that knew how to let go.';
        } else if (endingId === 'end_quiet_band') {
          statusTag = 'UNWOUND';
          outcome = 'Finds sixty-six yards of loose copper resting quietly on the oak bench and finally opens the mill shutters to winter morning light.';
        } else {
          statusTag = 'FIRST BUILDER';
          outcome = high('emil')
            ? 'Inscribes your ratio correction into the margin of his 1920 ledger, thanking an unnamed engineer from sixty-six years downstream.'
            : 'Throws the brass switch through the storm, believing for one brilliant second that iron remembers everyone we lose.';
        }
        break;
      default:
        if (endingId === 'end_eternal_866') {
          statusTag = 'ON THE AIR · 2019';
          outcome =
            'The microphone light clicks amber at 02:11:58. Your fingers rest on the exact warm groove worn into the desk—ready to whisper Daniel’s name again.';
        } else if (endingId === 'end_true_origin' || endingId === 'end_quiet_band') {
          statusTag = 'EMPTY CHAIR';
          outcome = 'Only wind and dry pine needles answer inside the 2019 relay bunker. The transmitter tubes have gone permanently cold.';
        } else {
          statusTag = 'RESIDUAL CARRIER';
          outcome = 'Every third November, amateurs north of Blackwood still swear they hear a polite voice counting thirty-three seconds of silence.';
        }
        break;
    }

    return {
      personId: person.id,
      name: person.name,
      role: person.role,
      affinity: aff,
      statusTag,
      outcome,
    };
  });
}

/* ===================== ARCADE ↔ MYSTERY SECRET LAYER ===================== */
export interface ArcadeMysterySecret {
  id: string;
  gameId: ArcadeGameId;
  gameLabel: string;
  threshold: number;
  title: string;
  terminalCmd: string;
  terminalReply: string;
  loreExcerpt: string;
}

export const ARCADE_MYSTERY_SECRETS: ArcadeMysterySecret[] = [
  {
    id: 'sec_arcade_maze',
    gameId: 'maze',
    gameLabel: 'BLACKWOOD MAZE',
    threshold: 250,
    title: 'ROM Sector 04 · 1920 Sub-Carrier',
    terminalCmd: 'cipher 1920',
    terminalReply:
      '[SECRET INTERCEPT // CABINET ROM-04]\nEMIL VANCE NOTE: "Copper remembers direction. If you walk the culvert backward after 02:12, the hum drops an octave from 89.9 to 86.6."',
    loreExcerpt: 'Unlocks hidden SignalOS command: cipher 1920',
  },
  {
    id: 'sec_arcade_any',
    gameId: 'snake',
    gameLabel: 'TEMPORAL SNAKE / ANY CABINET ≥ 150',
    threshold: 150,
    title: 'Ghost Reel · TAPE Z (02:12 Cabinet Bleed)',
    terminalCmd: 'ghost tape',
    terminalReply:
      '[SECRET INTERCEPT // TAPE Z INDEXED]\nBONUS CASSETTE UNLOCKED IN TAPE ARCHIVE: "TAPE Z — ORBIT BASEMENT BLEED (1984)".\nOpen Cassette Deck inside any episode to play it.',
    loreExcerpt: 'Unlocks bonus Cassette Tape Z inside the Tape Archive & SignalOS command: ghost tape',
  },
  {
    id: 'sec_arcade_defender',
    gameId: 'defender',
    gameLabel: 'FREQ DEFENDER / BREAKOUT / RUNNER ≥ 300',
    threshold: 300,
    title: 'Halvorsen’s Hidden Checksum',
    terminalCmd: 'echo arcade',
    terminalReply:
      '[SECRET INTERCEPT // HALVORSEN CHECKSUM]\n"I disguised the 1984 repeater board inside Hannah’s spare arcade chassis because no county inspector ever unplugs a kids’ coin-op. — A.H."',
    loreExcerpt: 'Unlocks hidden SignalOS command: echo arcade',
  },
];

export const SECRET_ARCADE_CASSETTE: CassetteTape = {
  id: 'tape_arcade_zero',
  label: 'TAPE Z · 1984 (SECRET)',
  title: 'Orbit Basement Bleed',
  durationSec: 26,
  transcript: [
    '[00:00] Low coin-door buzz. A distant 8-bit attract melody slows down by half.',
    '[00:06] ARTHUR HALVORSEN: “Testing the repeater chassis behind Cabinet 06. Hannah thinks it’s a voltage stabilizer.”',
    '[00:13] MAREN KELLER: “And if Daniel drops a brass token in the slot during the ’86 peak?”',
    '[00:19] HALVORSEN: “Then whoever comes looking for him will hear our numbers inside the static. 3… 6… 9… 86.6.”',
    '[00:24] [TAPE CUTS TO CLEAN 86.60 MHz SINE TONE]',
  ],
  puzzleClue: 'Hidden cabinet bleed confirms Halvorsen & Maren hid a repeater inside Orbit Arcade in 1984.',
};

export function evaluateArcadeSecrets(scores: Record<ArcadeGameId, number>, existing: string[]): string[] {
  const maxAny = Math.max(0, ...Object.values(scores));
  const next = new Set(existing);
  if ((scores.maze ?? 0) >= 250) next.add('sec_arcade_maze');
  if (maxAny >= 150) next.add('sec_arcade_any');
  if (Math.max(scores.defender ?? 0, scores.breakout ?? 0, scores.runner ?? 0, scores.nullascii ?? 0) >= 300) {
    next.add('sec_arcade_defender');
  }
  return Array.from(next);
}

/* ===================== EXPORTABLE FINAL CASE DOSSIER ===================== */
export function buildCaseDossierReport(state: GameState, endingId?: string): string {
  const route = computeRoute(state);
  const casePct = computeCaseResolution(state);
  const end = endingId ? ENDINGS.find((e) => e.id === endingId) : undefined;
  const solvedPuzzles = Object.values(state.puzzleState).filter((p) => p.solved && !p.skipped);
  const archivistCount = solvedPuzzles.filter(
    (p) => (p.bestSolvedDifficulty ?? p.solvedDifficulty) === 'archivist'
  ).length;
  const cleanSweeps = solvedPuzzles.filter(
    (p) => p.assistTierUsed === 0 && p.attempts.every((a) => a.includes('✓'))
  ).length;
  const epilogues = end ? computeCharacterEpilogues(state, end.id) : [];

  const lines: string[] = [
    '====================================================================',
    '  DARK SERIES — SIGNAL 1986 // FINAL INVESTIGATOR CASE DOSSIER',
    '====================================================================',
    `Exported:      ${new Date().toLocaleString()}`,
    `Investigator:  ${state.playerName || 'Anonymous'} (Cycle ${Math.max(1, state.cycleCount ?? 1)})`,
    `Dominant Route: ${route.id} — ${route.hint}`,
    `Case Resolved: ${casePct}% (${state.discoveredEvidence.length}/${EVIDENCE_NODES.length} evidence · ${state.discoveredLinks.length} links · ${state.confirmedTheories.length}/${THEORIES.length} theories)`,
    `Stats:         Trust ${state.stats.trust} | Fear ${state.stats.fear} | Evidence ${state.stats.evidence} | Paradox ${state.stats.paradox}`,
    `Endings Found: ${state.unlockedEndings.length} / ${ENDINGS.length}`,
    `Locks Cleared: ${solvedPuzzles.length} / ${EPISODES.length} unskipped (${archivistCount} Archivist · ${cleanSweeps} Clean Sweeps)`,
    `Arcade Secrets: ${state.unlockedArcadeSecrets.length} / ${ARCADE_MYSTERY_SECRETS.length} · Cabinet 09: ${state.arcade?.cabinet09Unlocked ? 'UNLOCKED' : 'SEALED'}`,
    `Observer Effect: ${(state.psychological?.observerCluesFound?.length ?? 0)} / 8 clues`,
    '',
  ];

  if (end) {
    lines.push(
      '--- FINAL TRANSMISSION ---------------------------------------------',
      `${end.code} · ${end.title.toUpperCase()} (${end.tag})`,
      `Carrier State: ${end.signalState}`,
      end.summary,
      '',
      end.epilogue,
      ''
    );
  }

  if (epilogues.length > 0) {
    lines.push('--- CHARACTER EPILOGUES --------------------------------------------');
    epilogues.forEach((ep) => {
      lines.push(`• ${ep.name} (${ep.role}) [${ep.statusTag} · Affinity ${ep.affinity}%]`);
      lines.push(`  ${ep.outcome}`);
    });
    lines.push('');
  }

  lines.push('--- RECORDED TIMELINE DECISIONS ------------------------------------');
  EPISODES.forEach((ep) => {
    const cid = state.episodeDecisions[ep.id];
    const ch = ep.choices.find((c) => c.id === cid);
    const puz = state.puzzleState[ep.puzzle.id];
    const puzDiff = puz?.bestSolvedDifficulty ?? puz?.solvedDifficulty;
    const puzTag = puz?.solved
      ? puz.skipped
        ? 'Lock: Bypassed'
        : `Lock: ${puzDiff ? DIFFICULTY_META[puzDiff].label : 'Solved'}`
      : 'Lock: Pending';
    lines.push(
      `${ep.code} (${ep.year}) ${ep.title} — ${puzTag} | Decision: ${ch ? `${ch.title} [${ch.routeLean}]` : 'Undecided'}`
    );
  });
  lines.push('');

  if (state.confirmedTheories.length > 0) {
    lines.push('--- CONFIRMED THEORIES ---------------------------------------------');
    state.confirmedTheories.forEach((tid) => {
      const t = THEORIES.find((x) => x.id === tid);
      if (t) lines.push(`✓ ${t.title}: ${t.statement}`);
    });
    lines.push('');
  }

  if (state.inventory.length > 0) {
    lines.push('--- FIELD INVENTORY ------------------------------------------------');
    state.inventory.forEach((iid) => {
      const it = INVENTORY_ITEMS.find((x) => x.id === iid);
      if (it) lines.push(`• ${it.name} (${it.yearOrigin}) — ${it.shortDesc}`);
    });
    lines.push('');
  }

  lines.push('--- ORBIT ARCADE HIGH SCORES ---------------------------------------');
  (Object.entries(state.arcade.scores) as [ArcadeGameId, number][]).forEach(([gid, sc]) => {
    lines.push(`  ${gid.toUpperCase().padEnd(11)} : ${String(sc).padStart(6, '0')}`);
  });
  lines.push('');

  if (state.playerNotes.trim()) {
    lines.push('--- INVESTIGATOR SCRATCHPAD NOTES ----------------------------------');
    lines.push(state.playerNotes.trim());
    lines.push('');
  }

  lines.push('====================================================================');
  lines.push('  "Every signal has already happened." — 86.6 FM · Blackwood 02:12');
  lines.push('====================================================================');
  return lines.join('\n');
}
