import type {
  CharacterEmotionalState,
  CharacterMetricDelta,
  ConversationApproach,
  MemoryTag,
  StatementVeracity,
  YearKey,
} from '../types/game';

export interface CharacterBehavioralProfile {
  personId: string;
  archetype: string;
  occupation: string;
  speechPattern: string;
  personality: string;
  motivations: string[];
  vulnerabilities: string[];
  fears: string[];
  moralBoundaries: string[];
  willingToDisclose: string[];
  activelyProtects: string[];
  confrontationStyle: string;
  hiddenObjective: string;
  hiddenObjectiveTheoryId?: string;
  confirmedFamilyTies: { label: string; secretTheoryId?: string }[];
  locationsByYear: Partial<Record<YearKey, string>>;
  unresolvedQuestions: string[];
  /** Strict temporal knowledge boundaries: prevents accidental cross-era leakage */
  seamTraveler: boolean;
  maxKnownYearByAppearance: Partial<Record<YearKey, YearKey>>;
  initialMetrics: {
    trust: number;
    suspicion: number;
    hostility: number;
    attachment: number;
    fear: number;
    cooperation: number;
    loyalty: number;
    emotion: CharacterEmotionalState;
  };
  initialConcealedIds: string[];
  disclosures: Record<string, { label: string; detail: string }>;
  silenceReply: string;
  earlyExitReply: string;
  secondCycleEcho: string;
}

export interface CharacterPropagationRule {
  sourcePersonId: string;
  targetPersonId: string;
  triggerTags: MemoryTag[];
  delta: CharacterMetricDelta;
  note: string;
  relationType: 'family' | 'friendship' | 'rivalry' | 'professional' | 'secret_alliance' | 'shared_history';
}

export interface WitnessStatementDef {
  id: string;
  personId: string;
  episodeId: string;
  episodeCode: string;
  year: YearKey;
  quote: string;
  veracity: StatementVeracity;
  /** Evidence node OR inventory item ID that objectively contradicts this statement */
  contradictsEvidenceId?: string;
  contradictionTitle?: string;
  contradictionExplanation?: string;
  followUpQuestion?: string;
  followUpReply?: string;
  followUpEmotion?: CharacterEmotionalState;
  followUpDelta?: CharacterMetricDelta;
  disclosesId?: string;
  veracityNote: string;
}

export interface EvidenceReactionDef {
  personId: string;
  /** Matches EvidenceNode.id, InventoryItem.id, or CassetteTape.id */
  targetId: string;
  minYear?: YearKey;
  reply: string;
  summary: string;
  emotion: CharacterEmotionalState;
  delta: CharacterMetricDelta;
  memoryTag: MemoryTag;
  disclosesId?: string;
  unlocksContradictionId?: string;
  consequenceNote?: string;
  isAnachronismForYounger?: boolean;
  youngerYearMax?: YearKey;
  youngerReply?: string;
}

export interface OptionalConversationDef {
  id: string;
  episodeId: string;
  episodeCode: string;
  year: YearKey;
  personId: string;
  category:
    | 'personal'
    | 'past'
    | 'warning'
    | 'evidence_reflection'
    | 'help_request'
    | 'confession'
    | 'disagreement'
    | 'about_other'
    | 'second_cycle';
  approach: ConversationApproach;
  label: string;
  prompt: string;
  reply: string;
  emotion: CharacterEmotionalState;
  delta: CharacterMetricDelta;
  memoryTag: MemoryTag;
  aboutPersonId?: string;
  disclosesId?: string;
  requiresEvidenceId?: string;
  requiresMinTrust?: number;
  requiresMaxHostility?: number;
  requiresMaxSuspicion?: number;
  requiresSecondCycle?: boolean;
  requiresMemoryTag?: MemoryTag;
  createsPromise?: {
    id: string;
    summary: string;
    fulfilledByChoiceIds?: string[];
    brokenByChoiceIds?: string[];
  };
  missedHint: string;
  consequenceNote?: string;
}

export const CHARACTER_PROFILES: Record<string, CharacterBehavioralProfile> = {
  daniel: {
    personId: 'daniel',
    archetype: 'Displaced Witness & Loyal Brother',
    occupation: 'Amateur radio builder (1986) · Quiet archivist-in-hiding (1953)',
    speechPattern: 'Measured, radio-literate phrasing; counts frequencies and intervals when frightened.',
    personality: 'Protective, observant, quietly stubborn about carrying burdens alone.',
    motivations: [
      'Keep you out of harm while leaving enough clues to find the truth.',
      'Understand why 86.6 FM answered before he tuned it.',
    ],
    vulnerabilities: [
      'Deep guilt over vanishing without telling you goodbye.',
      'Fear of being forgotten or replaced by an older iteration.',
    ],
    fears: ['Trapping you in the 33-year cycle', 'Losing the sound of home'],
    moralBoundaries: ['Refuses to sacrifice innocent townsfolk to break the loop'],
    willingToDisclose: ['Radio tuning markings', 'Bicycle route along River Road'],
    activelyProtects: ['How long he actually survived beneath Blackwood after 1953'],
    confrontationStyle: 'Softens under empathy, retreats into static and brevity if accused angrily.',
    hiddenObjective: 'Ensure the ferric cassette exists in 1986 so your search starts before Voss seals the tunnel.',
    hiddenObjectiveTheoryId: 'theory_daniel_loop',
    confirmedFamilyTies: [
      { label: 'Younger brother to the Investigator (shared home in Blackwood, 1986)' },
      { label: 'Crossed paths with Maren Keller across the 1953 survey drift', secretTheoryId: 'theory_daniel_loop' },
    ],
    locationsByYear: {
      1986: 'Last seen at River Road Mile 4 · Blackwood Shed',
      1953: 'Tunnel 04 · The Null Room',
    },
    unresolvedQuestions: [
      'Why was his bicycle left upright with zero skid marks?',
      'How did a 1986 cassette shell contain 33-year-old magnetic decay?',
    ],
    seamTraveler: true,
    maxKnownYearByAppearance: { 1986: 1986, 1953: 1986 },
    initialMetrics: {
      trust: 72,
      suspicion: 18,
      hostility: 8,
      attachment: 84,
      fear: 54,
      cooperation: 70,
      loyalty: 82,
      emotion: 'anxious',
    },
    initialConcealedIds: ['daniel_1953_arrival', 'daniel_tape_authorship'],
    disclosures: {
      daniel_1953_arrival: {
        label: 'Admitted stepping through Tunnel 04',
        detail: 'Confirmed he entered the service passage during the 02:12 drop and emerged into damp 1953 air.',
      },
      daniel_tape_authorship: {
        label: 'Acknowledged recording "FOR AFTER 02:12"',
        detail: 'Left the aged ferric warning cassette years later after memorizing the carrier phase.',
      },
      daniel_headlights: {
        label: 'Recalled approaching headlights on River Road',
        detail: 'Said a familiar sedan slowed near Mile 4 three minutes before the brownout hit.',
      },
    },
    silenceReply: 'Rain fills the carrier line for three full seconds. "...Still there? Good. Don’t hang up just yet."',
    earlyExitReply: 'The tape hiss swells between you. "Okay. Check the room first—I’ll keep the channel open."',
    secondCycleEcho: 'He hesitates mid-sentence: "Wait—you already knew the count was thirty-three before I said it, didn’t you?"',
  },

  maren: {
    personId: 'maren',
    archetype: 'Guarded Keeper of Restricted Records',
    occupation: 'Municipal Archivist · Former Substation Survey Clerk',
    speechPattern: 'Precise, understated, legalistic when cornered; pauses before answering dates.',
    personality: 'Composed, pragmatic, deeply protective of continuity and wary of reckless interference.',
    motivations: [
      'Prevent another uncontrolled collapse inside Tunnel 04.',
      'Control who sees the restricted 1953 utility payrolls and excavation negatives.',
    ],
    vulnerabilities: [
      'Exhaustion from watching the same autumn repeat across three decades.',
      'Residual guilt over withholding the truth from Daniel’s family.',
    ],
    fears: ['Erasing people born inside the loop', 'Inspector Voss blasting the lower drift'],
    moralBoundaries: ['Will conceal records to prevent panic, but will not let someone walk blind into a lethal surge'],
    willingToDisclose: ['Public power outage logs', 'Standard municipal zoning maps'],
    activelyProtects: ['Her unaged presence in the 1953 excavation photos', 'Her private basement thread wall'],
    confrontationStyle: 'Stiffens immediately when bluffed; respects documented proof, especially paired dates.',
    hiddenObjective: 'Guide the Investigator past the dangerous early seams until the Origin Coil in 1920 can be evaluated safely.',
    hiddenObjectiveTheoryId: 'theory_maren_identity',
    confirmedFamilyTies: [
      { label: 'Long-time neighbor to the Lind household on Maple Lane (1986)' },
      { label: 'Same woman photographed at the 1953 Tunnel 04 portal', secretTheoryId: 'theory_maren_identity' },
    ],
    locationsByYear: {
      1953: 'Blackwood Municipal Archive (Sub-level)',
      1986: 'Daniel’s House porch · Tunnel 04 threshold',
      2019: 'Keller House study',
    },
    unresolvedQuestions: [
      'Why does she carry keys to the municipal sub-archive across multiple eras?',
      'Which pages were removed from the November 1953 utility ledger?',
    ],
    seamTraveler: true,
    maxKnownYearByAppearance: { 1953: 1986, 1986: 2019, 2019: 2019 },
    initialMetrics: {
      trust: 50,
      suspicion: 42,
      hostility: 14,
      attachment: 44,
      fear: 32,
      cooperation: 52,
      loyalty: 48,
      emotion: 'calm',
    },
    initialConcealedIds: ['maren_1953_ledger', 'maren_collarbone_scar'],
    disclosures: {
      maren_1953_ledger: {
        label: 'Confirmed sealing the 1953 substation ledger',
        detail: 'Admitted pulling three payroll sheets so the county surveyor would halt digging at 33 meters.',
      },
      maren_collarbone_scar: {
        label: 'Acknowledged crossing between 1953 and 1986',
        detail: 'Stopped denying the contact prints once confronted with both municipal date stamps.',
      },
      maren_voss_warning: {
        label: 'Shared context on Inspector Voss’s 1953-B drawer',
        detail: 'Revealed Voss closed Daniel’s report quickly out of grief, not corruption.',
      },
    },
    silenceReply: 'Maren folds her hands over the brass clasp of her satchel. "Silence usually means you noticed the date doesn’t fit."',
    earlyExitReply: 'She nods once, already stepping back toward the filing stacks. "Bring paper, not rumors, next time."',
    secondCycleEcho: 'Her gaze lingers on your lapel. "You ask the second-night questions on the first night. How many loops is this?"',
  },

  voss: {
    personId: 'voss',
    archetype: 'Burnt-Out Skeptic Haunted by 1953',
    occupation: 'County Police Inspector',
    speechPattern: 'Clipped procedural cadence; leans on case numbers and jurisdiction to keep grief at arm’s length.',
    personality: 'Skeptical, gruff, stubborn, fiercely defensive when his integrity is questioned—yet quietly haunted.',
    motivations: [
      'Keep civilians off River Road and out of the sealed tunnel.',
      'Avoid reopening the cold pain of the 1953 disappearance.',
    ],
    vulnerabilities: [
      'Grief over his younger sister vanishing near the substation in 1953.',
      'Secret doubt that his fast "runaway" classification failed Daniel.',
    ],
    fears: ['Another empty winter search party', 'Finding proof that the tunnel took his sister too'],
    moralBoundaries: ['Dislikes cover-ups from superiors, despises vigilante endangerment'],
    willingToDisclose: ['Road closure time', 'Official substation call log'],
    activelyProtects: ['Locked drawer 1953-B', 'His personal connection to the 1953 file'],
    confrontationStyle: 'Becomes hostile if insulted or threatened; yields ground only to calm empathy or hard timestamps.',
    hiddenObjective: 'Seal Tunnel 04 permanently before the November brownout claims another teenager.',
    hiddenObjectiveTheoryId: 'theory_33_cycle',
    confirmedFamilyTies: [
      { label: 'Older brother to a missing girl logged in file 1953-B', secretTheoryId: 'theory_33_cycle' },
      { label: 'Decades-long strained municipal overlap with Maren Keller' },
    ],
    locationsByYear: {
      1953: 'County Patrol Precinct · Clinical Vault Corridor',
      1986: 'River Road Mile 4 checkpoint',
      2019: 'Retired case archives (referenced in relay bunker logs)',
    },
    unresolvedQuestions: [
      'Why was Daniel classified as a runaway within four hours?',
      'What sits inside Voss’s locked drawer labeled 1953-B?',
    ],
    seamTraveler: false,
    maxKnownYearByAppearance: { 1986: 1986, 2019: 2019 },
    initialMetrics: {
      trust: 40,
      suspicion: 56,
      hostility: 28,
      attachment: 20,
      fear: 34,
      cooperation: 38,
      loyalty: 36,
      emotion: 'defensive',
    },
    initialConcealedIds: ['voss_drawer_1953b', 'voss_sister_loss'],
    disclosures: {
      voss_drawer_1953b: {
        label: 'Admitted keeping duplicate substation dips in 1953-B',
        detail: 'Quietly confirmed the 02:12 grid drop matched an unclosed November 1953 incident report.',
      },
      voss_sister_loss: {
        label: 'Mentioned his sister disappearing in 1953',
        detail: 'Lowered his guard enough to admit he pushes teenagers away from the ridge because of 1953.',
      },
      voss_patrol_clearance: {
        label: 'Gave informal River Road warning',
        detail: 'Told you county deputies rotate off the substation fence between 01:45 and 02:20.',
      },
    },
    silenceReply: 'Voss taps rain off his clipboard. "Not talking won’t stop me writing you a citation for crossing the tape."',
    earlyExitReply: 'He pulls up his collar against the sleet. "Go home. Keep the flashlight off near the substation."',
    secondCycleEcho: 'He narrows his eyes behind wet glasses. "I haven’t even said the drawer number out loud yet."',
  },

  hannah: {
    personId: 'hannah',
    archetype: 'Perceptive Confidante & Night-Shift Witness',
    occupation: 'Orbit Arcade Night Attendant',
    speechPattern: 'Warm, quick, grounded in 1986 arcade slang, ballast buzzes, and concrete sensory details.',
    personality: 'Sharp-eyed, loyal to friends, nervous around police authority, surprisingly brave once trusted.',
    motivations: [
      'Help bring Daniel home safely.',
      'Keep Orbit Arcade out of police padlock trouble while keeping her quiet promise about the notebook.',
    ],
    vulnerabilities: [
      'Worries she missed her chance to stop Daniel walking out into the rain at midnight.',
    ],
    fears: ['The unplugged ninth cabinet turning on alone', 'Getting pulled into something older than Blackwood'],
    moralBoundaries: ['Never betrays Daniel’s confidence to someone acting hostile or deceptive'],
    willingToDisclose: ['Daniel’s last token purchase', 'Power brownout timing on Cabinet 06'],
    activelyProtects: ['Who asked her to hide Daniel’s notebook behind the prize counter'],
    confrontationStyle: 'Clams up if interrogated like a suspect; opens up readily to honesty and reassurance.',
    hiddenObjective: 'Wait until the exact November night the older visitor described before handing over what she saw.',
    confirmedFamilyTies: [
      { label: 'Close after-school friend of Daniel Lind at Orbit Arcade (1986)' },
    ],
    locationsByYear: {
      1986: 'Orbit Arcade service counter',
    },
    unresolvedQuestions: [
      'Who visited the arcade days before November 6 asking her to watch for you?',
      'Why does Cabinet 06 route down into utility conduit?',
    ],
    seamTraveler: false,
    maxKnownYearByAppearance: { 1986: 1986 },
    initialMetrics: {
      trust: 62,
      suspicion: 24,
      hostility: 8,
      attachment: 55,
      fear: 36,
      cooperation: 66,
      loyalty: 64,
      emotion: 'anxious',
    },
    initialConcealedIds: ['hannah_older_visitor', 'hannah_cab09_hum'],
    disclosures: {
      hannah_older_visitor: {
        label: 'Described the older visitor from October',
        detail: 'Someone with your exact coat and voice dropped off two brass tokens and told her to wait for November.',
      },
      hannah_cab09_hum: {
        label: 'Shared Cabinet 09 late-night flicker notes',
        detail: 'Even unplugged, the ninth frame sometimes rolls wet headlights across its glass at 02:09.',
      },
    },
    silenceReply: 'Hannah rests her elbows on the laminate counter. "You’re making the same face Daniel made before he ran out."',
    earlyExitReply: '"Take a minute by the cabinets if you need to clear your head. I’m here till lockup."',
    secondCycleEcho: 'She blinks twice, half-smiling. "Funny—could’ve sworn you already asked me about the third token."',
  },

  emil: {
    personId: 'emil',
    archetype: 'Obsessive 1920 Inventor Driven by Grief',
    occupation: 'Clockmaker & Experimental Electrical Theorist',
    speechPattern: 'Formal, tactile, poetic about brass, copper tension, pendulums, and harmonic resonance.',
    personality: 'Brilliant, grief-stricken, earnest, dangerously willing to pull one more lever to hear his child again.',
    motivations: [
      'Prove the wire beneath Blackwood Mill can bridge past silence.',
      'Reach the voice he believes answered him at 02:12.',
    ],
    vulnerabilities: [
      'Unresolved bereavement after losing his child before 1920.',
      'Horror if forced to face that his coil harmed future generations instead of reaching the dead.',
    ],
    fears: ['Complete silence returning to the workshop', 'Realizing his invention trapped innocent lives'],
    moralBoundaries: ['Will dismantle his life’s work ONLY if genuinely convinced the voice is not his child'],
    willingToDisclose: ['Copper winding ratios', 'Iron-vein geology beneath the mill'],
    activelyProtects: ['His private ledger confession about closing the switch early'],
    confrontationStyle: 'Argues philosophically when challenged; deeply shaken by compassionate truth or physical future artifacts.',
    hiddenObjective: 'Keep the prototype coil energized through the November equinox alignment.',
    hiddenObjectiveTheoryId: 'theory_origin_coil',
    confirmedFamilyTies: [
      { label: 'Grieving father; founded Halvorsen-Vance precision clockworks beside Blackwood Mill (1920)' },
    ],
    locationsByYear: {
      1920: 'Old Blackwood Mill · Ridge Broadcast Mast · Origin Chamber',
      1953: 'Surviving patent schematics archived beneath Town Hall',
    },
    unresolvedQuestions: [
      'What really answered Emil’s wire before the battery circuit closed?',
      'Can the copper spool be unspooled cleanly at a zero-crossing?',
    ],
    seamTraveler: false,
    maxKnownYearByAppearance: { 1920: 1920, 1953: 1953 },
    initialMetrics: {
      trust: 48,
      suspicion: 34,
      hostility: 12,
      attachment: 36,
      fear: 42,
      cooperation: 50,
      loyalty: 42,
      emotion: 'grieving',
    },
    initialConcealedIds: ['emil_battery_open', 'emil_grief_motive'],
    disclosures: {
      emil_battery_open: {
        label: 'Confessed the wire sang with the battery unhooked',
        detail: 'Admitted he logged the anomaly privately because investors would have torn the mill down.',
      },
      emil_grief_motive: {
        label: 'Opened up about building the coil for his lost child',
        detail: 'Acknowledged he wanted so badly to hear a familiar voice that he ignored the 33-year harmonic.',
      },
    },
    silenceReply: 'Emil listens to the brass pendulum behind him. "Even silence keeps a tempo, if you wind the spring tight enough."',
    earlyExitReply: 'He adjusts his spectacles over the copper ledger. "Walk the floor, friend. Brass cools slowly."',
    secondCycleEcho: 'He steadies a trembling hand on the coil frame. "Odd... your footsteps match the cadence I dreamed last Tuesday."',
  },

  operator: {
    personId: 'operator',
    archetype: 'Detached Temporal Strategist (Mirror Self)',
    occupation: 'Unidentified Broadcaster on 86.6 FM',
    speechPattern: 'Clipped, telegraphic, calm under crisis, speaking like someone reading off a checklist memorized by pain.',
    personality: 'Calculating, unsentimental on the surface, masking profound fatigue and reluctant self-preservation.',
    motivations: [
      'Prevent fatal timeline shear during the 02:12 alignments.',
      'Steer you through the exact sequence that keeps Daniel alive across the fold.',
    ],
    vulnerabilities: [
      'Remembers every failed iteration where brute force broke everything.',
      'Knows every flaw in your own reasoning because they are yours.',
    ],
    fears: ['A hasty collapse that erases both Daniel and the warning itself'],
    moralBoundaries: ['Withholds hard truths until you can carry them, yet stops short of locking your final choice'],
    willingToDisclose: ['Exact carrier codes', 'Substation safety windows'],
    activelyProtects: ['Their true voiceprint identity until S3 E4'],
    confrontationStyle: 'Unfazed by threats; drops the clinical mask only when presented with proof of identity or high paradox insight.',
    hiddenObjective: 'Preserve the 86.6 FM bridge long enough for one version of you to choose cleanly in the Origin Chamber.',
    hiddenObjectiveTheoryId: 'theory_self_operator',
    confirmedFamilyTies: [
      { label: 'Spectral voiceprint matches the Investigator (older 2019 iteration)', secretTheoryId: 'theory_self_operator' },
    ],
    locationsByYear: {
      1920: 'Echo through Emil’s copper wire',
      1953: 'Tunnel 04 survey transceiver',
      1986: '86.6 FM dead-band carrier',
      2019: 'Underground Relay Bunker',
    },
    unresolvedQuestions: [
      'Why does the Operator already know which locker you opened?',
      'Are they guiding you to break the loop—or preserve it?',
    ],
    seamTraveler: true,
    maxKnownYearByAppearance: { 1920: 2019, 1953: 2019, 1986: 2019, 2019: 2019 },
    initialMetrics: {
      trust: 36,
      suspicion: 48,
      hostility: 18,
      attachment: 46,
      fear: 26,
      cooperation: 56,
      loyalty: 54,
      emotion: 'determined',
    },
    initialConcealedIds: ['operator_2019_origin', 'operator_prior_failures'],
    disclosures: {
      operator_2019_origin: {
        label: 'Confirmed transmitting from the 2019 relay bunker',
        detail: 'Stopped disguising the room-tone echo once challenged on transmission delay.',
      },
      operator_prior_failures: {
        label: 'Admitted earlier runs ended badly',
        detail: 'Confessed they sound cold only because panicking never brought Daniel back.',
      },
    },
    silenceReply: 'A long sigh blurs into carrier static. "Still stubborn when you don’t like the odds. I remember."',
    earlyExitReply: 'Click. Two soft pulses on 86.6 FM: "Channel stays open when you’re ready."',
    secondCycleEcho: 'The voice softens a fraction of a pitch: "Welcome back. Let’s see if you break what I couldn’t."',
  },
};

/** Controlled, narratively authored character-to-character propagation rules */
export const CHARACTER_PROPAGATION_RULES: CharacterPropagationRule[] = [
  {
    sourcePersonId: 'daniel',
    targetPersonId: 'hannah',
    triggerTags: ['helped', 'protected', 'kept_promise'],
    delta: { trust: 5, cooperation: 4, attachment: 3 },
    note: 'Word of how steadily you fought for Daniel softens Hannah’s caution.',
    relationType: 'friendship',
  },
  {
    sourcePersonId: 'daniel',
    targetPersonId: 'hannah',
    triggerTags: ['accused', 'threatened', 'broke_promise'],
    delta: { trust: -6, suspicion: 7, cooperation: -4 },
    note: 'Hannah hears the harshness in how you speak about Daniel and pulls back.',
    relationType: 'friendship',
  },
  {
    sourcePersonId: 'maren',
    targetPersonId: 'voss',
    triggerTags: ['accused', 'discovered_secret'],
    delta: { suspicion: 5, hostility: 3 },
    note: 'Pressing Maren on municipal records ripples straight to Voss’s desk.',
    relationType: 'professional',
  },
  {
    sourcePersonId: 'voss',
    targetPersonId: 'maren',
    triggerTags: ['helped', 'protected'],
    delta: { suspicion: 4, trust: -2 },
    note: 'Maren stays watchful whenever you align closely with county police.',
    relationType: 'rivalry',
  },
  {
    sourcePersonId: 'voss',
    targetPersonId: 'maren',
    triggerTags: ['revealed_evidence'],
    delta: { trust: 4, cooperation: 3 },
    note: 'Showing calm, documented evidence rather than rumors earns Maren’s quiet respect.',
    relationType: 'shared_history',
  },
  {
    sourcePersonId: 'emil',
    targetPersonId: 'operator',
    triggerTags: ['helped', 'protected', 'revealed_evidence'],
    delta: { trust: 5, attachment: 4, suspicion: -4 },
    note: 'Treating Emil with compassion shifts the tone of the 86.6 FM carrier itself.',
    relationType: 'shared_history',
  },
  {
    sourcePersonId: 'maren',
    targetPersonId: 'daniel',
    triggerTags: ['kept_promise', 'protected'],
    delta: { trust: 5, loyalty: 4, fear: -4 },
    note: 'Protecting Maren’s records reassures Daniel across the 1953 drift.',
    relationType: 'secret_alliance',
  },
];

/** Authored witness statements & structured contradictions across all 3 seasons */
export const WITNESS_STATEMENTS: WitnessStatementDef[] = [
  {
    id: 'stmt_voss_runaway',
    personId: 'voss',
    episodeId: 's1e1',
    episodeCode: 'S1 E1',
    year: 1986,
    quote: 'Kid rode off toward the highway on his own. No struggle, no skid, nothing electrical out here tonight.',
    veracity: 'partial_truth',
    contradictsEvidenceId: 'ev_power_surge',
    contradictionTitle: 'Unlogged 02:12 Grid Drop',
    contradictionExplanation: 'Substation telemetry confirms a 33 megawatt-second collapse at 02:12 mirroring November 1953—directly contradicting Voss’s claim that nothing electrical occurred.',
    followUpQuestion: 'Challenge Voss with the 02:12 substation drop printout',
    followUpReply: 'Voss stares at the ink trace a long moment before folding it shut. "...Fine. Dispatch told us to stop logging the spikes after ’53. It isn’t a power fault—I just didn’t want another kid walking into it."',
    followUpEmotion: 'grieving',
    followUpDelta: { suspicion: -6, trust: 5, cooperation: 8, hostility: -4 },
    disclosesId: 'voss_drawer_1953b',
    veracityNote: 'Omitted the substation anomaly intentionally to deter civilian searches (note: brusque tone alone was not proof).',
  },
  {
    id: 'stmt_voss_mile4_empty',
    personId: 'voss',
    episodeId: 's1e1',
    episodeCode: 'S1 E1',
    year: 1986,
    quote: 'Route 14 was dead empty past two in the morning. Not a single car passed Mile 4.',
    veracity: 'misremembered',
    contradictsEvidenceId: 'ev_cab09_dashreel',
    contradictionTitle: 'Cabinet 09 Headlights at 02:09',
    contradictionExplanation: 'The recovered 02:09 dash-tape captures sedan headlights slowing near Mile 4 three minutes before the drop, with Daniel recognizing the car.',
    followUpQuestion: 'Play the 02:09 dash-tape intercept from Cabinet 09',
    followUpReply: 'The color drains from Voss’s knuckles. "That engine knock... that’s the old municipal station wagon. Either someone borrowed it or my patrol log missed three minutes."',
    followUpEmotion: 'confused',
    followUpDelta: { trust: 6, suspicion: -4, fear: 8 },
    veracityNote: 'Witness relied on an incomplete patrol sheet; inaccurate memory rather than malice.',
  },
  {
    id: 'stmt_maren_1953_clerk',
    personId: 'maren',
    episodeId: 's1e2',
    episodeCode: 'S1 E2',
    year: 1986,
    quote: 'I only inherited the town archive in the late seventies. Everything from the 1953 excavation was sealed before my time.',
    veracity: 'deliberate_lie',
    contradictsEvidenceId: 'ev_maren_photo',
    contradictionTitle: 'Unaged 1953 / 1986 Contact Prints',
    contradictionExplanation: 'Original silver-gelatin negatives show Maren Keller at the Tunnel 04 archway in both 1953 and 1986 with the exact same collarbone scar.',
    followUpQuestion: 'Place the 1953 and 1986 contact prints side by side',
    followUpReply: 'Maren does not flinch or raise her voice. Slowly she touches the cracked brass locket at her collar. "Then you’ve crossed already. Yes—I pulled the pages myself so they would stop digging at thirty-three meters."',
    followUpEmotion: 'defensive',
    followUpDelta: { suspicion: 4, trust: 7, cooperation: 10, fear: 6 },
    disclosesId: 'maren_collarbone_scar',
    veracityNote: 'Deliberate concealment intended to protect the 1953 excavation seal.',
  },
  {
    id: 'stmt_maren_records_intact',
    personId: 'maren',
    episodeId: 's1e5',
    episodeCode: 'S1 E5',
    year: 1986,
    quote: 'Tunnel 04 was just an abandoned drainage bore. Nobody ever logged personal property inside locker four.',
    veracity: 'misleading',
    contradictsEvidenceId: 'ev_tunnel_log',
    contradictionTitle: 'Daniel’s Wristwatch & 1953 Stub',
    contradictionExplanation: 'Service Locker #4 (code 212) held Daniel’s stopped wristwatch alongside a November 7, 1953 Blackwood train stub.',
    followUpQuestion: 'Show Maren the 1953 train stub found inside Locker #4',
    followUpReply: 'Her posture drops half an inch. "Technically no one logged it in the public ledger. I hid the locker key because the ink wasn’t dried on our side yet."',
    followUpEmotion: 'anxious',
    followUpDelta: { trust: 4, cooperation: 6, suspicion: -3 },
    disclosesId: 'maren_1953_ledger',
    veracityNote: 'Technically phrased to deflect without openly denying private storage.',
  },
  {
    id: 'stmt_hannah_just_tokens',
    personId: 'hannah',
    episodeId: 's2e1',
    episodeCode: 'S2 E1',
    year: 1986,
    quote: 'Honestly, Cabinet 06 is just an old board with bad grounding—nobody’s touched the high-score chip since last spring.',
    veracity: 'hearsay',
    contradictsEvidenceId: 'ev_arcade_pcb',
    contradictionTitle: '2019 Player-Two Conduit Bridge',
    contradictionExplanation: 'Inspection reveals Cabinet 06 hard-wired straight into the tunnel conduit with Player 2 score timestamps dated November 2019.',
    followUpQuestion: 'Show Hannah the 2019 high-score readout from Cabinet 06',
    followUpReply: 'Hannah peeks around the bezel and lets out a shaky laugh. "Okay, wow—the repair guy swore it was just damp wiring. No wonder the quarters come out warm."',
    followUpEmotion: 'fearful',
    followUpDelta: { trust: 6, cooperation: 8, fear: 8 },
    disclosesId: 'hannah_cab09_hum',
    veracityNote: 'Repeated an inaccurate explanation given to her by the arcade technician (hearsay, not deception).',
  },
  {
    id: 'stmt_daniel_heard_tape',
    personId: 'daniel',
    episodeId: 's1e3',
    episodeCode: 'S1 E3',
    year: 1986,
    quote: 'I think some old engineer recorded that 1953 cassette before we were even born—it just sounded weirdly familiar.',
    veracity: 'temporal_drift',
    contradictsEvidenceId: 'ev_null_memory',
    contradictionTitle: 'Bootstrap Voice Recording',
    contradictionExplanation: 'Daniel’s own 1953 testimony confirms he grew older beneath Blackwood and recorded the warning cassette himself.',
    followUpQuestion: 'Remind Daniel gently whose cadence sits on Side A',
    followUpReply: 'For a moment he only breathes. "...I didn’t know when I was sixteen. I didn’t believe it until my own voice dropped low enough to match the tape."',
    followUpEmotion: 'relieved',
    followUpDelta: { trust: 8, attachment: 8, fear: -6 },
    disclosesId: 'daniel_tape_authorship',
    veracityNote: 'Inaccurate knowledge caused by temporal separation—younger Daniel genuinely did not know yet.',
  },
  {
    id: 'stmt_emil_battery_test',
    personId: 'emil',
    episodeId: 's3e1',
    episodeCode: 'S3 E1',
    year: 1920,
    quote: 'The tone sounded only once I completed the copper circuit with six wet-cell batteries at midnight.',
    veracity: 'partial_truth',
    contradictsEvidenceId: 'ev_emil_coil',
    contradictionTitle: 'Unpowered Wire Resonance',
    contradictionExplanation: 'Emil’s own private prototype ledger reads: "The wire answered at 02:12 before the battery switch was closed."',
    followUpQuestion: 'Read back Emil’s own ledger note about the open switch',
    followUpReply: 'Emil closes his eyes, gripping the workbench edge. "If the guild saw I had heard a voice without current, they would have locked my workshop—and called it a father’s madness."',
    followUpEmotion: 'grieving',
    followUpDelta: { trust: 7, cooperation: 9, fear: -4, suspicion: -5 },
    disclosesId: 'emil_battery_open',
    veracityNote: 'Withheld the unpowered start out of fear of ridicule and grief.',
  },
  {
    id: 'stmt_operator_outsider',
    personId: 'operator',
    episodeId: 's1e4',
    episodeCode: 'S1 E4',
    year: 1986,
    quote: 'Treat me as an external relay monitor. Who holds the microphone changes nothing about the voltage.',
    veracity: 'misleading',
    contradictsEvidenceId: 'ev_operator_voice',
    contradictionTitle: 'Matching Spectral Voiceprint',
    contradictionExplanation: '2019 bunker spectral analysis matches The Operator’s breathing cadence and harmonics to your own voice.',
    followUpQuestion: 'Play the matched spectral voiceprint back over 86.6 FM',
    followUpReply: 'Long quiet. When the voice returns, the clipped cadence is gone. "If I’d told you on River Road that you were talking to yourself, would you have kept walking?"',
    followUpEmotion: 'relieved',
    followUpDelta: { trust: 10, attachment: 9, suspicion: -10, cooperation: 8 },
    disclosesId: 'operator_2019_origin',
    veracityNote: 'Intentionally omitted identity to prevent premature psychological shock.',
  },
];

/** Authored Evidence / Inventory / Cassette presentation reactions */
export const EVIDENCE_REACTIONS: EvidenceReactionDef[] = [
  // Voss
  {
    personId: 'voss',
    targetId: 'ev_power_surge',
    reply: 'Voss checks the oscilloscope margin date twice. "Where’d you pull this? Substation swore the ’86 trace was locked inside town hall."',
    summary: 'Presented 02:12 Grid Drop trace to Voss',
    emotion: 'anxious',
    delta: { trust: 5, cooperation: 7, suspicion: -4 },
    memoryTag: 'revealed_evidence',
    disclosesId: 'voss_drawer_1953b',
    unlocksContradictionId: 'stmt_voss_runaway',
    consequenceNote: 'Voss saw the mirrored 1953/1986 substation dips and stopped dismissing the case outright.',
  },
  {
    personId: 'voss',
    targetId: 'ev_bike_bell',
    reply: 'He exhales through his nose. "I saw the bike myself. No skid marks doesn’t prove foul play—just proves he got off cleanly."',
    summary: 'Discussed River Road bicycle state with Voss',
    emotion: 'defensive',
    delta: { trust: 2, suspicion: 0 },
    memoryTag: 'revealed_evidence',
  },
  {
    personId: 'voss',
    targetId: 'ev_cab09_dashreel',
    reply: 'Voss stops writing mid-line as the headlights audio plays. "...Freeze that. That’s Mile 4 at two-oh-nine. Nobody cleared a sedan down my road."',
    summary: 'Played Cabinet 09 dash-tape for Voss',
    emotion: 'confused',
    delta: { trust: 7, cooperation: 8, fear: 6, suspicion: -5 },
    memoryTag: 'revealed_evidence',
    unlocksContradictionId: 'stmt_voss_mile4_empty',
    consequenceNote: 'The 02:09 dash-tape forced Voss to doubt his own patrol timeline.',
  },
  {
    personId: 'voss',
    targetId: 'ev_subject_33',
    reply: 'Voss’s thumb presses white against the folder rim. "Composite filling in 1953? Either the clinic faked the stamp or somebody pulled an ugly joke on me."',
    summary: 'Showed Subject 33 dossier to Voss',
    emotion: 'fearful',
    delta: { suspicion: 4, fear: 8, trust: 3 },
    memoryTag: 'revealed_evidence',
    isAnachronismForYounger: true,
    youngerYearMax: 1986,
    youngerReply: 'Voss frowns hard at the clinic sheet. "Where did a civilian get a sealed 1953 intake card? My sister’s file went missing the same week."',
  },
  {
    personId: 'voss',
    targetId: 'item_tape_a',
    reply: 'He plays three seconds of the static, then clicks stop. "Sounds like a prank caller counting backward. Keep it out of my evidence bag until you’ve got a name."',
    summary: 'Played Cassette A snippet for Voss',
    emotion: 'defensive',
    delta: { suspicion: 3, trust: -1 },
    memoryTag: 'revealed_evidence',
  },
  {
    personId: 'voss',
    targetId: 'ev_tunnel_log',
    reply: 'Voss turns the damp rail stub over beneath his flashlight. "November 7, 1953... ink’s still blue. You found the inner drawer in Locker #4, didn’t you?"',
    summary: 'Showed Tunnel 04 rail stub to Voss',
    emotion: 'anxious',
    delta: { trust: 5, cooperation: 6, fear: 4 },
    memoryTag: 'revealed_evidence',
    disclosesId: 'voss_patrol_clearance',
  },
  {
    personId: 'voss',
    targetId: 'item_photo_pair',
    reply: 'He holds the 1953 negative up to the cruiser dome lamp, staring at the woman beside the tripod. "...Maren told county clerk offices she moved to Blackwood in eighty-four. Either she’s lying, or the years aren’t moving straight."',
    summary: 'Showed uncropped 1953/1986 plates to Voss',
    emotion: 'confused',
    delta: { trust: 5, suspicion: 2, fear: 5 },
    memoryTag: 'revealed_evidence',
  },

  // Maren
  {
    personId: 'maren',
    targetId: 'ev_maren_photo',
    reply: 'Maren sets down her fountain pen carefully. "Two cameras, thirty-three years, one scar. I wondered which episode of autumn you’d bring these out."',
    summary: 'Confronted Maren with dual 1953/1986 photo',
    emotion: 'defensive',
    delta: { trust: 6, cooperation: 10, suspicion: 3, fear: 5 },
    memoryTag: 'discovered_secret',
    disclosesId: 'maren_collarbone_scar',
    unlocksContradictionId: 'stmt_maren_1953_clerk',
    consequenceNote: 'Maren stopped hiding her presence at the 1953 Tunnel 04 excavation.',
  },
  {
    personId: 'maren',
    targetId: 'item_photo_pair',
    reply: 'She inspects the unretouched silver-gelatin edges. "You kept the original negatives safe. Thank you—if Voss had burned them, we’d lose the only proof of the seam’s offset."',
    summary: 'Handed original archive negatives to Maren',
    emotion: 'relieved',
    delta: { trust: 8, loyalty: 6, cooperation: 8, suspicion: -6 },
    memoryTag: 'revealed_evidence',
    disclosesId: 'maren_collarbone_scar',
    unlocksContradictionId: 'stmt_maren_1953_clerk',
  },
  {
    personId: 'maren',
    targetId: 'ev_tunnel_log',
    reply: 'She glances at the November 7, 1953 stamp and whispers: "So locker four finally opened for you. Keep the watch dry—the spring still remembers 02:12."',
    summary: 'Showed Tunnel 04 watch & train stub to Maren',
    emotion: 'anxious',
    delta: { trust: 5, cooperation: 6, suspicion: -3 },
    memoryTag: 'revealed_evidence',
    disclosesId: 'maren_1953_ledger',
    unlocksContradictionId: 'stmt_maren_records_intact',
  },
  {
    personId: 'maren',
    targetId: 'ev_family_wall',
    reply: 'She studies your sketch of the 2019 red-thread wall. "A closed Möbius figure... I haven’t hung that yarn yet in this decade, have I?"',
    summary: 'Referenced the 2019 Keller House wall to Maren',
    emotion: 'confused',
    delta: { trust: 4, fear: 6, suspicion: 2 },
    memoryTag: 'revealed_evidence',
    isAnachronismForYounger: true,
    youngerYearMax: 1953,
    youngerReply: '1953 Maren blinks slowly at the diagram. "2019? That’s sixty-six years ahead of this room. Please—don’t tell me how old the valley feels by then."',
  },
  {
    personId: 'maren',
    targetId: 'ev_1953_tape',
    reply: '"Ferric oxide aging three decades faster than its styrene case," Maren murmurs. "That happens only when magnetic stock crosses the iron vein."',
    summary: 'Showed aged ferric cassette to Maren',
    emotion: 'determined',
    delta: { trust: 5, cooperation: 5, suspicion: -4 },
    memoryTag: 'revealed_evidence',
  },
  {
    personId: 'maren',
    targetId: 'ev_subject_33',
    reply: 'Maren traces the blue grease-pencil ward number with quiet steadiness. "They wanted to send a frightened boy in a 1986 parka three counties south to an asylum. Forging his release under Paper Shield was the only honest thing I did that week."',
    summary: 'Discussed Subject 33 intake records with Maren',
    emotion: 'grieving',
    delta: { trust: 6, attachment: 5, cooperation: 6 },
    memoryTag: 'revealed_evidence',
    disclosesId: 'maren_1953_ledger',
  },

  // Hannah
  {
    personId: 'hannah',
    targetId: 'item_token',
    reply: 'Hannah spins the notched brass token across her knuckles. "Yep—the infinity rim. Daniel bought three of these right before the brownout hit."',
    summary: 'Showed notched Orbit brass token to Hannah',
    emotion: 'relieved',
    delta: { trust: 6, attachment: 4, cooperation: 6 },
    memoryTag: 'revealed_evidence',
    disclosesId: 'hannah_older_visitor',
  },
  {
    personId: 'hannah',
    targetId: 'ev_arcade_pcb',
    reply: '"Player Two... November 2019?" Hannah leans back from the counter. "I told the manager Cabinet 06 gave me static shocks through the coin door."',
    summary: 'Showed Cabinet 06 conduit bridge to Hannah',
    emotion: 'fearful',
    delta: { trust: 6, fear: 7, cooperation: 7 },
    memoryTag: 'revealed_evidence',
    disclosesId: 'hannah_cab09_hum',
    unlocksContradictionId: 'stmt_hannah_just_tokens',
  },
  {
    personId: 'hannah',
    targetId: 'ev_cab09_dashreel',
    reply: 'Hannah covers her mouth as the bicycle bell echoes off the counter speaker. "That’s the exact sound the unplugged ninth cabinet plays at two in the morning!"',
    summary: 'Played Cabinet 09 dash-tape for Hannah',
    emotion: 'anxious',
    delta: { trust: 7, attachment: 5, fear: 6 },
    memoryTag: 'revealed_evidence',
    disclosesId: 'hannah_cab09_hum',
  },
  {
    personId: 'hannah',
    targetId: 'ev_866_signal',
    reply: 'Hannah leans over the tiny receiver speaker, eyes widening. "That three-beat tone... Cabinet 06 plays that exact chord right before the screen resets at two in the morning."',
    summary: 'Played 86.6 FM carrier tone for Hannah',
    emotion: 'anxious',
    delta: { trust: 5, cooperation: 5, fear: 3 },
    memoryTag: 'revealed_evidence',
  },

  // Daniel
  {
    personId: 'daniel',
    targetId: 'ev_1953_tape',
    reply: 'Daniel stares at his own handwriting across the label. "I haven’t recorded Side B yet... wait. You’re carrying a version I haven’t grown up to make."',
    summary: 'Played aged cassette label for Daniel',
    emotion: 'confused',
    delta: { trust: 6, attachment: 6, fear: 4 },
    memoryTag: 'revealed_evidence',
  },
  {
    personId: 'daniel',
    targetId: 'ev_null_memory',
    reply: 'His voice drops to a whisper. "I kept telling myself I’d find a bus back to ’86. By the time I knew I couldn’t, leaving the tape was the only way to keep talking to you."',
    summary: 'Shared Null Sequence memory with Daniel',
    emotion: 'relieved',
    delta: { trust: 9, attachment: 10, fear: -8 },
    memoryTag: 'protected',
    disclosesId: 'daniel_tape_authorship',
    unlocksContradictionId: 'stmt_daniel_heard_tape',
  },
  {
    personId: 'daniel',
    targetId: 'ev_cab09_dashreel',
    reply: '"Mile 4..." Daniel swallows hard. "I remember the high beams cutting through the pine fog. I thought it was you coming to pick me up—then the air tasted like copper."',
    summary: 'Played River Road dash-tape for Daniel',
    emotion: 'anxious',
    delta: { trust: 6, attachment: 5, fear: 5 },
    memoryTag: 'revealed_evidence',
    disclosesId: 'daniel_headlights',
  },
  {
    personId: 'daniel',
    targetId: 'item_radio',
    reply: 'A tiny genuine smile breaks through the static. "You kept my compass-needle notch at 86.6. Good—the dial drifts low in the rain."',
    summary: 'Showed Daniel’s notched field radio',
    emotion: 'relieved',
    delta: { trust: 6, attachment: 7, fear: -5 },
    memoryTag: 'helped',
  },
  {
    personId: 'daniel',
    targetId: 'item_token',
    reply: 'Daniel catches his breath at the sight of the notched coin. "Hannah gave me three of those for luck on November 6. Tell her I still owe her two quarters for the jukebox."',
    summary: 'Showed notched Orbit token to Daniel',
    emotion: 'relieved',
    delta: { trust: 6, attachment: 8, fear: -4 },
    memoryTag: 'helped',
  },
  {
    personId: 'daniel',
    targetId: 'ev_subject_33',
    reply: 'Daniel grimaces faintly at the mention of Ward Four. "Dr. Lindqvist kept tapping my left molar with a steel mirror asking where a kid in 1953 got white filling paste. Maren got me out before sunrise."',
    summary: 'Discussed Clinic Subject 33 intake with Daniel',
    emotion: 'grieving',
    delta: { trust: 5, attachment: 6 },
    memoryTag: 'revealed_evidence',
    disclosesId: 'daniel_1953_arrival',
  },

  // Emil
  {
    personId: 'emil',
    targetId: 'ev_emil_coil',
    reply: 'Emil runs calloused fingertips over the ledger date. "Yes—the wire spoke without current. Tell me honestly: did it speak from heaven, or from your century?"',
    summary: 'Showed 1920 prototype coil notes to Emil',
    emotion: 'grieving',
    delta: { trust: 7, cooperation: 8, suspicion: -5 },
    memoryTag: 'revealed_evidence',
    disclosesId: 'emil_battery_open',
    unlocksContradictionId: 'stmt_emil_battery_test',
  },
  {
    personId: 'emil',
    targetId: 'item_emil_spool',
    reply: '"Silk-wound copper... still warm." He steps back a pace. "You wound it to match the zero-crossing. Then you truly can unwind what I began."',
    summary: 'Presented Resonance Spool to Emil',
    emotion: 'determined',
    delta: { trust: 8, loyalty: 6, cooperation: 9 },
    memoryTag: 'revealed_evidence',
  },
  {
    personId: 'emil',
    targetId: 'item_radio',
    reply: 'Emil examines the molded 1986 plastic and tiny dial glass in hushed awe. "Sixty-six years hence... no vacuum bulb larger than a pea. My God—the wire really did bridge across decades, not the grave."',
    summary: 'Showed 1986 field radio to 1920 Emil',
    emotion: 'confused',
    delta: { trust: 6, fear: 7, cooperation: 7 },
    memoryTag: 'revealed_evidence',
    disclosesId: 'emil_grief_motive',
    isAnachronismForYounger: true,
    youngerYearMax: 1920,
    youngerReply: 'Emil turns the 1986 radio under candlelight, breath catching. "This casing isn’t bakelite or wood. If a pocket instrument from 1986 answered my coil, then my child never spoke through that wire at all..."',
    consequenceNote: 'Seeing 1986 hardware forced 1920 Emil to confront the real source of the 02:12 voice.',
  },

  // The Operator
  {
    personId: 'operator',
    targetId: 'ev_operator_voice',
    reply: 'The carrier clicks quiet for four heartbeats. "...Clean spectral overlay. You always did trust waveforms faster than people."',
    summary: 'Played Operator voiceprint back over 86.6 FM',
    emotion: 'relieved',
    delta: { trust: 10, attachment: 10, suspicion: -10, cooperation: 8 },
    memoryTag: 'discovered_secret',
    disclosesId: 'operator_2019_origin',
    unlocksContradictionId: 'stmt_operator_outsider',
    consequenceNote: 'The Operator acknowledged the spectral match and dropped their clinical mask.',
  },
  {
    personId: 'operator',
    targetId: 'ev_866_signal',
    reply: '"1.4 seconds ahead of the surge. That lead time is the only margin keeping you clear of the breakers."',
    summary: 'Analyzed 86.6 FM lead time with The Operator',
    emotion: 'determined',
    delta: { trust: 4, cooperation: 4 },
    memoryTag: 'revealed_evidence',
  },
  {
    personId: 'operator',
    targetId: 'ev_emil_coil',
    reply: '"Do not hate Emil when you meet him. Grief built the door; stubbornness kept it propped open."',
    summary: 'Referenced Emil’s 1920 coil to The Operator',
    emotion: 'grieving',
    delta: { trust: 6, attachment: 6, hostility: -4 },
    memoryTag: 'revealed_evidence',
    disclosesId: 'operator_prior_failures',
  },
];

/** Optional & Second Cycle conversations spanning all 3 seasons (never block main progression!) */
export const OPTIONAL_CONVERSATIONS: OptionalConversationDef[] = [
  {
    id: 'opt_s1e1_voss_sister',
    episodeId: 's1e1',
    episodeCode: 'S1 E1',
    year: 1986,
    personId: 'voss',
    category: 'personal',
    approach: 'reassure',
    label: 'Ask quietly why tonight hits him so hard',
    prompt: 'You didn’t drive out here in sleet just to file a runaway sheet. Who went missing out here before Daniel?',
    reply: 'Voss stares past the flashing amber bar toward the treeline. "Long before you were born. November ’53. Go home before you learn what a thirty-year cold case tastes like."',
    emotion: 'grieving',
    delta: { trust: 7, hostility: -6, attachment: 5, suspicion: -4 },
    memoryTag: 'helped',
    disclosesId: 'voss_sister_loss',
    missedHint: 'A quiet personal moment with Inspector Voss on River Road passed unasked.',
    consequenceNote: 'Voss opened up about losing someone near the ridge in 1953.',
  },
  {
    id: 'opt_s1e1_voss_promise',
    episodeId: 's1e1',
    episodeCode: 'S1 E1',
    year: 1986,
    personId: 'voss',
    category: 'warning',
    approach: 'negotiate',
    label: 'Promise to share what you find on 86.6 FM',
    prompt: 'If I find real proof Daniel didn’t run away, I’ll bring it straight to you before taking risks alone.',
    reply: 'He grunts, tucking his pen behind the clipboard clip. "Fair enough. Keep your word and I’ll keep the deputies off your neck after midnight."',
    emotion: 'calm',
    delta: { trust: 6, cooperation: 8, suspicion: -5 },
    memoryTag: 'helped',
    disclosesId: 'voss_patrol_clearance',
    createsPromise: {
      id: 'prom_voss_share',
      summary: 'Promised Inspector Voss you would share verified evidence instead of hiding it.',
      fulfilledByChoiceIds: ['c_s1e4_log', 'c_s3e3_voss'],
      brokenByChoiceIds: ['c_s3e3_seal'],
    },
    missedHint: 'An opportunity to strike an informal truce with Inspector Voss closed after S1 E1.',
    consequenceNote: 'Made a promise to Inspector Voss to share verified findings.',
  },
  {
    id: 'opt_s1e2_maren_voss',
    episodeId: 's1e2',
    episodeCode: 'S1 E2',
    year: 1986,
    personId: 'maren',
    category: 'about_other',
    approach: 'ask',
    label: 'Ask about her history with Inspector Voss',
    prompt: 'Voss froze the minute I mentioned the 1953 power logs. What’s between the two of you?',
    reply: '"Grief makes cautious men sound cruel," Maren says softly. "He thinks sealing a room protects it. I know a sealed room only holds pressure longer."',
    emotion: 'calm',
    delta: { trust: 4, cooperation: 4, suspicion: -2 },
    memoryTag: 'supported_other',
    aboutPersonId: 'voss',
    disclosesId: 'maren_voss_warning',
    missedHint: 'Maren’s perspective on Inspector Voss went unexplored at Daniel’s house.',
  },
  {
    id: 'opt_s1e2_maren_promise',
    episodeId: 's1e2',
    episodeCode: 'S1 E2',
    year: 1986,
    personId: 'maren',
    category: 'help_request',
    approach: 'negotiate',
    label: 'Promise to protect the archive blueprints from destruction',
    prompt: 'Whatever is inside those municipal blueprints, I won’t let them be burned or buried.',
    reply: 'Maren studies your eyes for a beat. "Good. The valley forgets quickly once paper turns to ash. Remember you said that."',
    emotion: 'determined',
    delta: { trust: 7, loyalty: 6, cooperation: 6 },
    memoryTag: 'protected',
    createsPromise: {
      id: 'prom_maren_archive',
      summary: 'Promised Maren Keller you would protect restricted Blackwood archive records.',
      fulfilledByChoiceIds: ['c_s2e2_burn', 'c_s2e4_ally'],
      brokenByChoiceIds: ['c_s2e4_keep'],
    },
    missedHint: 'A promise to safeguard Maren’s archive records remained unspoken.',
    consequenceNote: 'Promised Maren you would protect the restricted archive records.',
  },
  {
    id: 'opt_s1e3_daniel_promise',
    episodeId: 's1e3',
    episodeCode: 'S1 E3',
    year: 1986,
    personId: 'daniel',
    category: 'personal',
    approach: 'reassure',
    label: 'Promise you won’t leave him behind across the seam',
    prompt: 'Whatever year you’re transmitting from, I’m not stopping until we get you back.',
    reply: 'A faint catch trembles across the tape loop. "Don’t break yourself trying... but yeah. Leave the porch light on."',
    emotion: 'relieved',
    delta: { trust: 8, attachment: 10, fear: -8, loyalty: 8 },
    memoryTag: 'protected',
    createsPromise: {
      id: 'prom_daniel_home',
      summary: 'Promised Daniel you would never abandon him across the 33-year seam.',
    },
    missedHint: 'A personal reassurance to Daniel during the shed broadcast went unsaid.',
    consequenceNote: 'Promised Daniel you would bring him home.',
  },
  {
    id: 'opt_s1e4_operator_doubt',
    episodeId: 's1e4',
    episodeCode: 'S1 E4',
    year: 1986,
    personId: 'operator',
    category: 'disagreement',
    approach: 'doubt',
    label: 'Question why the Operator sounds so detached',
    prompt: 'You talk about my brother like a voltage reading. Why should I trust a voice that won’t give a name?',
    reply: 'Static swells before the reply snaps crisp: "Because names make people hesitate at the breaker panel. Doubt me all you want—just check the phase before you throw the lever."',
    emotion: 'defensive',
    delta: { suspicion: 4, trust: 3, cooperation: 4 },
    memoryTag: 'accused',
    missedHint: 'An early challenge to The Operator’s anonymity went unvoiced at the substation.',
  },
  {
    id: 'opt_s1e5_maren_warning',
    episodeId: 's1e5',
    episodeCode: 'S1 E5',
    year: 1986,
    personId: 'maren',
    category: 'warning',
    approach: 'investigate',
    label: 'Ask what crossing Tunnel 04 actually feels like',
    prompt: 'Before I step past the iron gate—what happens to your memory on the other side?',
    reply: '"Your ears pop like diving under cold river water," Maren warns quietly. "And for an hour, you’ll forget which century owns the coat on your back. Write dates down."',
    emotion: 'anxious',
    delta: { trust: 5, attachment: 4, fear: -4 },
    memoryTag: 'helped',
    requiresMinTrust: 48,
    missedHint: 'Maren’s quiet warning about memory drift in Tunnel 04 passed unasked.',
  },
  {
    id: 'opt_s2e1_hannah_visitor',
    episodeId: 's2e1',
    episodeCode: 'S2 E1',
    year: 1986,
    personId: 'hannah',
    category: 'confession',
    approach: 'reassure',
    label: 'Reassure Hannah she isn’t in trouble about the notebook',
    prompt: 'You kept Daniel’s things safe when nobody else was listening. Who asked you to wait until November?',
    reply: 'Hannah glances toward the darkened front glass. "I swear I’m not crazy—they looked like you, just... tired, with gray at the temples. Paid in brass tokens and vanished into the rain."',
    emotion: 'relieved',
    delta: { trust: 8, loyalty: 7, fear: -6 },
    memoryTag: 'helped',
    requiresMaxHostility: 35,
    disclosesId: 'hannah_older_visitor',
    missedHint: 'Hannah kept her encounter with the older October visitor to herself.',
    consequenceNote: 'Hannah confided that an older version of you asked her to hold Daniel’s notebook.',
  },
  {
    id: 'opt_s2e2_maren_2019',
    episodeId: 's2e2',
    episodeCode: 'S2 E2',
    year: 2019,
    personId: 'maren',
    category: 'past',
    approach: 'ask',
    label: 'Ask whether 2019 Maren remembers 1986 River Road',
    prompt: 'For me, Daniel’s house was yesterday. How long have you been carrying that night?',
    reply: '2019 Maren rests a hand on the rain-cold desk. "Thirty-three winters. And yet every time you walk through my door, you still smell like November pine."',
    emotion: 'grieving',
    delta: { trust: 6, attachment: 8, hostility: -4 },
    memoryTag: 'helped',
    missedHint: 'A quiet reflection on thirty-three passing years with 2019 Maren went unspoken.',
  },
  {
    id: 'opt_s2e4_maren_temporal_check',
    episodeId: 's2e4',
    episodeCode: 'S2 E4',
    year: 1953,
    personId: 'maren',
    category: 'evidence_reflection',
    approach: 'challenge',
    label: 'Check whether 1953 Maren recognizes you before 1986',
    prompt: 'Stop and think—is this your first time meeting me, or have we already argued at Daniel’s house?',
    reply: 'She pauses with the archive drawer halfway open. "For me? Not yet... and somehow already. The seam leaves grease marks where the future touches the ink."',
    emotion: 'confused',
    delta: { trust: 5, suspicion: -3, fear: 4 },
    memoryTag: 'revealed_evidence',
    missedHint: 'A cross-era memory check with 1953 Maren inside the archive was bypassed.',
  },
  {
    id: 'opt_s2e5_daniel_growing_up',
    episodeId: 's2e5',
    episodeCode: 'S2 E5',
    year: 1953,
    personId: 'daniel',
    category: 'confession',
    approach: 'reassure',
    label: 'Ask what Daniel missed most after 1953',
    prompt: 'Forget the frequencies for one second. What was it like waking up in the wrong decade?',
    reply: '"Quiet," Daniel admits softly. "The songs on the radio weren’t written yet. Orbit Arcade was a hardware store. I kept tuning below 88 FM just hoping to catch our street again."',
    emotion: 'grieving',
    delta: { attachment: 10, trust: 7, fear: -6 },
    memoryTag: 'protected',
    disclosesId: 'daniel_1953_arrival',
    missedHint: 'A deeply personal conversation with Daniel inside the Null Room was missed.',
  },
  {
    id: 'opt_s3e1_emil_child',
    episodeId: 's3e1',
    episodeCode: 'S3 E1',
    year: 1920,
    personId: 'emil',
    category: 'personal',
    approach: 'reassure',
    label: 'Acknowledge the grief behind the copper coil',
    prompt: 'You didn’t wind all this silk wire for a patent medal. Who were you hoping would answer at 02:12?',
    reply: 'Candlelight trembles across Emil’s glasses. "My daughter Clara. Fever took her in February. When the copper hummed, I thought—even for one second—perhaps the air keeps every laugh."',
    emotion: 'grieving',
    delta: { trust: 9, attachment: 8, cooperation: 8, hostility: -6 },
    memoryTag: 'helped',
    disclosesId: 'emil_grief_motive',
    missedHint: 'Emil’s personal grief behind the 1920 coil stayed locked behind polite technical talk.',
    consequenceNote: 'Emil opened up about building the coil hoping to hear his daughter Clara.',
  },
  {
    id: 'opt_s3e4_operator_regret',
    episodeId: 's3e4',
    episodeCode: 'S3 E4',
    year: 2019,
    personId: 'operator',
    category: 'confession',
    approach: 'confront',
    label: 'Ask what happened the first time they tried to break the coil',
    prompt: 'You keep warning me to check the phase. What went wrong on the run before mine?',
    reply: '"I pulled the spool early," the Operator says quietly. "The relay bunker went dark—and nobody in Blackwood remembered Daniel had ever existed, including me."',
    emotion: 'fearful',
    delta: { trust: 8, attachment: 7, suspicion: -6 },
    memoryTag: 'revealed_evidence',
    disclosesId: 'operator_prior_failures',
    missedHint: 'The Operator’s account of an earlier failed collapse remained unheard.',
    consequenceNote: 'The Operator confessed why prior brute-force attempts erased memories of Daniel.',
  },
  {
    id: 'opt_s2e3_operator_triad',
    episodeId: 's2e3',
    episodeCode: 'S2 E3',
    year: 1953,
    personId: 'operator',
    category: 'warning',
    approach: 'investigate',
    label: 'Ask why the tri-junction hums loudest at 1953',
    prompt: 'Every pipe in this vault vibrates to 86.6 FM before the radio age even reached town. Who wired this door?',
    reply: '"Halvorsen anchored the hinges in fifty-three, using Emil’s measurements from twenty," the Operator answers evenly. "He never opened the gate alone—he only marked which three years could stand upright."',
    emotion: 'determined',
    delta: { trust: 4, cooperation: 5 },
    memoryTag: 'revealed_evidence',
    missedHint: 'A quiet technical exchange with The Operator inside the 1953 tri-junction went unasked.',
  },
  {
    id: 'opt_s3e2_emil_lighthouse',
    episodeId: 's3e2',
    episodeCode: 'S3 E2',
    year: 1920,
    personId: 'emil',
    category: 'personal',
    approach: 'reassure',
    label: 'Ask what Blackwood Ridge looked like before the tower stood',
    prompt: 'Before all this copper and iron cable—did you and Clara walk up this ridge together?',
    reply: 'Emil looks out over the dark pine canopy. "Every October before the frost. She used to count how many chimney smokes climbed from town. Now all I count are dead frequencies."',
    emotion: 'grieving',
    delta: { trust: 6, attachment: 6, hostility: -4 },
    memoryTag: 'helped',
    disclosesId: 'emil_grief_motive',
    missedHint: 'A quiet memory of the ridge before the 1920 tower went unasked with Emil.',
  },
  {
    id: 'opt_s3e3_voss_shift',
    episodeId: 's3e3',
    episodeCode: 'S3 E3',
    year: 1953,
    personId: 'voss',
    category: 'past',
    approach: 'reassure',
    label: 'Ask how long Patrolman Voss has walked this November beat',
    prompt: 'You don’t carry yourself like a clerk looking to lock people away. Why stay down in the clinic basement tonight?',
    reply: 'Young Voss exhales slowly into the cool cellar air. "Because last week a scarf turned up by the substation fence—and my captain told me not to write my sister’s name in ink. I’m not letting another kid disappear off paper."',
    emotion: 'grieving',
    delta: { trust: 8, attachment: 5, hostility: -6, suspicion: -4 },
    memoryTag: 'helped',
    disclosesId: 'voss_sister_loss',
    missedHint: 'Young Patrolman Voss’s private reason for guarding the 1953 clinic corridor passed unasked.',
    consequenceNote: 'Learned why young 1953 Voss refused to sign Daniel off into anonymity.',
  },
  // Second Cycle exclusive hidden echoes (unlocked when cycleCount >= 2 or an ending has been seen)
  {
    id: 'opt_sc_voss_echo',
    episodeId: 's1e1',
    episodeCode: 'S1 E1',
    year: 1986,
    personId: 'voss',
    category: 'second_cycle',
    approach: 'challenge',
    label: '[Second Cycle] Mention drawer 1953-B before Voss does',
    prompt: 'We can skip the runaway lecture, Inspector. Check drawer 1953-B—the dip at 02:12 matches your sister’s file.',
    reply: 'Rain seems to freeze around the squad car. Voss takes a full step back. "Nobody outside my office knows that label. Who sent you down River Road?"',
    emotion: 'confused',
    delta: { trust: 6, fear: 6, cooperation: 10 },
    memoryTag: 'discovered_secret',
    requiresSecondCycle: true,
    disclosesId: 'voss_drawer_1953b',
    missedHint: 'A Second Cycle echo line with Inspector Voss passed unplayed.',
    consequenceNote: 'Second Cycle echo: caught Voss off guard with knowledge of drawer 1953-B.',
  },
  {
    id: 'opt_sc_maren_echo',
    episodeId: 's1e2',
    episodeCode: 'S1 E2',
    year: 1986,
    personId: 'maren',
    category: 'second_cycle',
    approach: 'investigate',
    label: '[Second Cycle] Speak directly to the 33-year seam',
    prompt: 'I’ve already stood inside the Origin Chamber, Maren. We don’t have to pretend this is the first loop.',
    reply: 'Maren exhales a laugh mixed with quiet disbelief. "Then the spool remembered after all. Very well—I’ll stop treating you like a stranger."',
    emotion: 'relieved',
    delta: { trust: 10, cooperation: 10, suspicion: -10 },
    memoryTag: 'discovered_secret',
    requiresSecondCycle: true,
    disclosesId: 'maren_1953_ledger',
    missedHint: 'A Second Cycle recognition line with Maren passed unplayed.',
    consequenceNote: 'Second Cycle echo: Maren recognized your familiarity with the Origin Chamber.',
  },
  {
    id: 'opt_sc_hannah_echo',
    episodeId: 's2e1',
    episodeCode: 'S2 E1',
    year: 1986,
    personId: 'hannah',
    category: 'second_cycle',
    approach: 'reassure',
    label: '[Second Cycle] Name the exact two tokens left in October',
    prompt: 'You don’t have to guess who walked into Orbit in October, Hannah. Two infinity-rim tokens and a soaked wool cuff—it was me, warning you to keep the lights on.',
    reply: 'Hannah stops mid-wipe across the glass counter. Slowly she pulls both stamped tokens from behind the register. "Then we aren’t stuck after all... tell me you already found him."',
    emotion: 'relieved',
    delta: { trust: 10, attachment: 8, loyalty: 9, fear: -6 },
    memoryTag: 'discovered_secret',
    requiresSecondCycle: true,
    disclosesId: 'hannah_older_visitor',
    missedHint: 'A Second Cycle recognition exchange with Hannah passed unplayed.',
    consequenceNote: 'Second Cycle echo: Hannah recognized the exact October visitor promise.',
  },
  {
    id: 'opt_sc_daniel_echo',
    episodeId: 's2e5',
    episodeCode: 'S2 E5',
    year: 1953,
    personId: 'daniel',
    category: 'second_cycle',
    approach: 'reassure',
    label: '[Second Cycle] Finish Daniel’s backward bell count before he speaks',
    prompt: 'Thirty-three notches along the cellar chalk line, Hannah’s brass tokens, and Side A taped beneath the radio desk—I followed every single one back to you.',
    reply: 'A rare, unburdened grin breaks across Daniel’s face in the sodium hush. "Every single clue worked, didn’t it? Go steady in 1920—I’ll keep the bicycle bell bright till you call."',
    emotion: 'relieved',
    delta: { trust: 10, attachment: 12, fear: -10, loyalty: 10 },
    memoryTag: 'protected',
    requiresSecondCycle: true,
    disclosesId: 'daniel_tape_authorship',
    missedHint: 'A Second Cycle reassurance with Daniel in the Null Room passed unplayed.',
    consequenceNote: 'Second Cycle echo: Daniel saw his years of breadcrumbs finally close clean.',
  },
  {
    id: 'opt_sc_emil_echo',
    episodeId: 's3e1',
    episodeCode: 'S3 E1',
    year: 1920,
    personId: 'emil',
    category: 'second_cycle',
    approach: 'reassure',
    label: '[Second Cycle] Tell Emil gently about Clara’s memory',
    prompt: 'Breaking the coil won’t erase Clara, Emil. Even without current, the love that built it stays real.',
    reply: 'Tears catch the candle glow along his cheeks. "How could a stranger from another century speak the exact words I wrote in the back of my hymnal?"',
    emotion: 'relieved',
    delta: { trust: 12, attachment: 10, loyalty: 10, fear: -8 },
    memoryTag: 'helped',
    requiresSecondCycle: true,
    disclosesId: 'emil_grief_motive',
    missedHint: 'A Second Cycle comfort line with Emil passed unplayed.',
    consequenceNote: 'Second Cycle echo: gave Emil quiet peace before the Origin alignment.',
  },
  {
    id: 'opt_sc_operator_echo',
    episodeId: 's3e4',
    episodeCode: 'S3 E4',
    year: 2019,
    personId: 'operator',
    category: 'second_cycle',
    approach: 'challenge',
    label: '[Second Cycle] Acknowledge the previous cycle from the bunker door',
    prompt: 'I remember sitting in that chair before, watching the red bulb hum. We’re not repeating the hesitation this time.',
    reply: 'The Operator steps completely back from the console and turns the brass lamp straight toward your hands. "Then take the chair cleanly. No more half-measures at 02:12."',
    emotion: 'determined',
    delta: { trust: 10, cooperation: 12, suspicion: -10 },
    memoryTag: 'discovered_secret',
    requiresSecondCycle: true,
    disclosesId: 'operator_2019_origin',
    missedHint: 'A Second Cycle exchange with The Operator in the 2019 bunker passed unplayed.',
    consequenceNote: 'Second Cycle echo: stepped into the 2019 relay room with full cycle foresight.',
  },
];

export const EMOTION_META: Record<
  CharacterEmotionalState,
  { label: string; color: string; bgTint: string; rimHex: string }
> = {
  calm: {
    label: 'Calm',
    color: 'text-[#cbd5e1]',
    bgTint: 'from-[#141c27]/70 via-transparent to-transparent',
    rimHex: '#94a3b8',
  },
  anxious: {
    label: 'Anxious',
    color: 'text-[#f4cf8b]',
    bgTint: 'from-[#281e0e]/75 via-transparent to-transparent',
    rimHex: '#eab867',
  },
  defensive: {
    label: 'Defensive',
    color: 'text-[#e8b48e]',
    bgTint: 'from-[#291a12]/75 via-transparent to-transparent',
    rimHex: '#d98a54',
  },
  grieving: {
    label: 'Grieving',
    color: 'text-[#9ec5e6]',
    bgTint: 'from-[#101c2c]/80 via-transparent to-transparent',
    rimHex: '#7cb5d9',
  },
  confused: {
    label: 'Confused',
    color: 'text-[#9ee0d8]',
    bgTint: 'from-[#0d2224]/75 via-transparent to-transparent',
    rimHex: '#70c7c4',
  },
  angry: {
    label: 'Angry',
    color: 'text-[#f29688]',
    bgTint: 'from-[#2d1210]/82 via-transparent to-transparent',
    rimHex: '#e27463',
  },
  relieved: {
    label: 'Relieved',
    color: 'text-[#8ad9a7]',
    bgTint: 'from-[#0e2418]/75 via-transparent to-transparent',
    rimHex: '#77c294',
  },
  fearful: {
    label: 'Fearful',
    color: 'text-[#f0b984]',
    bgTint: 'from-[#261611]/80 via-transparent to-transparent',
    rimHex: '#d97b54',
  },
  determined: {
    label: 'Determined',
    color: 'text-[#f7dfad]',
    bgTint: 'from-[#241b0c]/75 via-transparent to-transparent',
    rimHex: '#e8ac4e',
  },
};

export const APPROACH_META: Record<
  ConversationApproach,
  { label: string; cls: string }
> = {
  ask: { label: 'ASK', cls: 'border-[#334155] text-[#cbd5e1]' },
  investigate: { label: 'INVESTIGATE', cls: 'border-[#3c6e71] text-[#9ee0d8]' },
  reassure: { label: 'REASSURE', cls: 'border-[#3d6b4f] text-[#9be0b5]' },
  confront: { label: 'CONFRONT', cls: 'border-[#8f4438] text-[#f5a79a]' },
  challenge: { label: 'CHALLENGE', cls: 'border-[#9c6731] text-[#f7cf80]' },
  negotiate: { label: 'NEGOTIATE', cls: 'border-[#7a6434] text-[#f7dfad]' },
  reveal_evidence: { label: 'EVIDENCE', cls: 'border-[#d99b43]/80 text-[#f7cf80]' },
  withhold: { label: 'WITHHOLD', cls: 'border-[#475569] text-[#a9b4c2]' },
  doubt: { label: 'DOUBT', cls: 'border-[#5a4f70] text-[#d2c6eb]' },
  silent: { label: 'SILENCE', cls: 'border-[#334155] text-[#9fb0c2]' },
  end: { label: 'STEP BACK', cls: 'border-[#2c3849] text-[#939fae]' },
};
