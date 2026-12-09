import type { CassetteTape, GameState, StatDelta, YearKey } from '../types/game';
import { EPISODES } from './episodes';
import { ENDINGS } from './world';

/* ==========================================================================
 * 1. ALWAYS-ON POCKET RADIO TUNER STATIONS (86.0 – 90.0 FM)
 * ========================================================================== */
export interface RadioStationDef {
  id: string;
  freq: number; // 86.0..90.0 (1 decimal)
  era: YearKey | 'ALL';
  tag: 'WEATHER' | 'MORSE' | 'WHISPER' | 'ARCADE' | 'NUMBERS' | 'BLEED-THROUGH';
  title: string;
  carrierHz: number;
  morsePattern?: string;
  transcript: string;
  subNote: string;
  minParadox?: number;
  terminalCmd?: string;
  rewardStat?: StatDelta;
}

export const POCKET_RADIO_STATIONS: RadioStationDef[] = [
  {
    id: 'st_862_weather',
    freq: 86.2,
    era: 1986,
    tag: 'WEATHER',
    title: 'Blackwood Valley Forestry Bulletin',
    carrierHz: 520,
    transcript:
      '"...freezing rain over River Road until 04:00. Municipal crews report unexplained voltage dip across Substation B at 02:12. Do not touch downed copper lines..."',
    subNote: 'Automated 1986 loop. The timestamp on the chime skips from 02:11 straight to 02:12 twice.',
    rewardStat: { evidence: 1 },
  },
  {
    id: 'st_866_carrier',
    freq: 86.6,
    era: 'ALL',
    tag: 'WHISPER',
    title: 'Primary Dead-Band Carrier',
    carrierHz: 866,
    transcript:
      '"Hold the line. If you found the bicycle standing upright, you are already eleven minutes behind the seam. Subtract thirty-three."',
    subNote: 'The resonant fundamental of Blackwood’s iron vein. Every 33 years it plays itself back.',
    rewardStat: { paradox: 1 },
  },
  {
    id: 'st_871_morse',
    freq: 87.1,
    era: 1953,
    tag: 'MORSE',
    title: 'Excavation Survey Beacon (Morse)',
    carrierHz: 740,
    morsePattern: '...-- ...--',
    transcript:
      'Decoded keying: "3 3 // HATCH WARM // DO NOT SEAL WITH SUBJECT INSIDE // RUN MORSE 33"',
    subNote: '1953 field keyer buried under the substation retaining wall.',
    terminalCmd: 'morse 33',
    rewardStat: { evidence: 2 },
  },
  {
    id: 'st_875_emil',
    freq: 87.5,
    era: 1920,
    tag: 'WHISPER',
    title: 'Old Mill Spark-Gap Leak',
    carrierHz: 440,
    transcript:
      '"[crackling oil lamp] ...November seventh, nineteen-twenty. The copper drum answers before I close the knife switch. God help me, it uses my name..."',
    subNote: 'Emil Vance’s unlogged rehearsal cylinder, echoed across wet cedar and iron.',
    terminalCmd: 'echo 1920',
    rewardStat: { evidence: 2, trust: 1 },
  },
  {
    id: 'st_880_arcade',
    freq: 88.0,
    era: 1986,
    tag: 'ARCADE',
    title: 'Orbit Arcade Cabinet 06 Spillover',
    carrierHz: 660,
    transcript:
      '"[faint 8-bit arpeggio + coin clink] Hannah? If anyone hits the high-score ceiling on Null Runner, Signal Fisher, or Blackwood Maze, pull the ROM dump on SignalOS."',
    subNote: 'Unshielded CRT flyback leaking down the alley behind Orbit Arcade.',
    rewardStat: { trust: 1 },
  },
  {
    id: 'st_884_numbers',
    freq: 88.4,
    era: 1953,
    tag: 'NUMBERS',
    title: 'Ward C Calibration Readout',
    carrierHz: 600,
    transcript:
      '"Three... six... nine... sum eighteen. Patient pulse fifty-four. Polymer tooth filling confirmed non-standard. File logged under VAULT 04."',
    subNote: 'Cold-war municipal clinic telemetry transmitted on bare copper.',
    terminalCmd: 'vault 04',
    rewardStat: { evidence: 2, paradox: 1 },
  },
  {
    id: 'st_889_hannah',
    freq: 88.9,
    era: 'ALL',
    tag: 'WHISPER',
    title: 'Late-Shift Payphone Bleed',
    carrierHz: 580,
    transcript:
      '"[rain on glass] Daniel dropped a quarter in the booth by the bridge and swore the dial tone sounded like his sister calling from thirty years ahead."',
    subNote: 'Cross-talk between the county trunk line and the dead band.',
    rewardStat: { trust: 2 },
  },
  {
    id: 'st_893_relay',
    freq: 89.3,
    era: 2019,
    tag: 'NUMBERS',
    title: 'Relay Bunker 2019 Heartbeat',
    carrierHz: 330,
    morsePattern: '-.-. --- .-. .',
    transcript:
      '"[low server fan] Automated parity check: 1920 + 33 = 1953 + 33 = 1986 + 33 = 2019. Zero-beat window opens once per cycle at 02:12."',
    subNote: 'Digital carrier masquerading as white noise.',
    rewardStat: { evidence: 1, paradox: 1 },
  },
  {
    id: 'st_896_bleed',
    freq: 89.6,
    era: 'ALL',
    tag: 'BLEED-THROUGH',
    title: 'Paradox Bleed · Locker 14',
    carrierHz: 912,
    minParadox: 28,
    transcript:
      '"[overlapping dual voice] Wait — if you seal the dossier without naming The Operator, nobody dies... and nobody remembers why the clock stopped at 02:12."',
    subNote: 'Only audible when Paradox ≥ 28. Points faintly toward the hidden Unwitnessed ending.',
    rewardStat: { paradox: 2, evidence: 2 },
  },
  {
    id: 'st_899_mirror',
    freq: 89.9,
    era: 'ALL',
    tag: 'BLEED-THROUGH',
    title: 'Paradox Bleed · Twin Frequency',
    carrierHz: 990,
    minParadox: 28,
    transcript:
      '"[your own breathing, pitched down a fifth] Don’t trust the first version of my voice you heard on River Road. Play the cassettes backward."',
    subNote: 'Only audible when Paradox ≥ 28. Mirror harmonic of 86.6 FM (+3.3 MHz).',
    terminalCmd: 'backmask',
    rewardStat: { paradox: 2, evidence: 2 },
  },
];

/* ==========================================================================
 * 2. CASSETTE REVERSE & 0.5× SLOW BACK-MASKED DISCOVERIES
 * ========================================================================== */
export interface CassetteReverseSecret {
  tapeId: string;
  requiresMode: 'reverse' | 'slow' | 'either';
  label: string;
  revealedLines: string[];
  terminalCmd?: string;
  insightNote: string;
  rewardStat: StatDelta;
}

export const CASSETTE_REVERSE_SECRETS: Record<string, CassetteReverseSecret> = {
  tape_river: {
    tapeId: 'tape_river',
    requiresMode: 'reverse',
    label: 'BACK-MASKED SUB-TRACK · 1953 BLEED',
    revealedLines: [
      '[REV 00:08] "...enil eht dloh..." → "HOLD THE LINE — DON’T NAME ME YET."',
      '[REV 00:15] Beneath the wet gravel footsteps, a second pair walks in reverse time toward the bicycle.',
      '[REV 00:22] Quiet voice print matches Inspector Voss — thirty-three years younger.',
    ],
    terminalCmd: 'backmask',
    insightNote: 'Someone walked backward out of the rain before Daniel left the bike.',
    rewardStat: { evidence: 2, paradox: 2 },
  },
  tape_daniel_a: {
    tapeId: 'tape_daniel_a',
    requiresMode: 'slow',
    label: '0.5× HALF-SPEED CARRIER LAYER',
    revealedLines: [
      '[0.5× 00:11] The high-pitched hiss between Daniel’s sentences stretches into spoken digits: "1 - 9 - 5 - 3".',
      '[0.5× 00:24] Daniel whispers away from the mic: "Tell Maren the locket crack happened in my hands, not hers."',
    ],
    insightNote: 'Daniel knew Maren had already crossed the seam once.',
    rewardStat: { trust: 2, evidence: 2 },
  },
  tape_null_echo: {
    tapeId: 'tape_null_echo',
    requiresMode: 'either',
    label: 'PHASE-INVERTED ZERO-BEAT MESSAGE',
    revealedLines: [
      '[INV 00:06] Two recordings of the same breath cancel into silence — leaving one clear phrase behind.',
      '[INV 00:17] "Terminal command unlocked: ZERO BEAT. Run it before stepping into the Origin Chamber."',
    ],
    terminalCmd: 'zero beat',
    insightNote: 'The Null Room is where forward and backward recordings pass through each other.',
    rewardStat: { paradox: 2, evidence: 3 },
  },
  tape_1920_wax: {
    tapeId: 'tape_1920_wax',
    requiresMode: 'slow',
    label: '0.5× WAX GROOVE SECOND HARMONIC',
    revealedLines: [
      '[0.5× 00:09] Under Emil’s 1920 spark-gap hum, an unmistakable 1986 arcade chime echoes from Cabinet 06.',
      '[0.5× 00:19] Emil mutters: "Whoever built the brass box six decades hence — forgive my curiosity."',
    ],
    insightNote: 'Emil heard Blackwood’s 1986 noise leak backward into his first mill test.',
    rewardStat: { evidence: 2, trust: 1 },
  },
  tape_2019_relay: {
    tapeId: 'tape_2019_relay',
    requiresMode: 'reverse',
    label: 'BACK-MASKED OPERATOR CONFESSION',
    revealedLines: [
      '[REV 00:07] Stripped of vocoder modulation, the Operator’s cadence mirrors your exact opening log.',
      '[REV 00:18] "Every cycle I leave one extra breadcrumb hoping you’re braver than I was."',
    ],
    insightNote: 'The Operator isn’t trapping you in the loop — they are trying to hand you the scissors.',
    rewardStat: { trust: 3, paradox: 2 },
  },
};

/* ==========================================================================
 * 3. PERSONAL "MISSING 02:12" MEMORY TAPES (1 PER CAST MEMBER)
 * ========================================================================== */
export interface PersonalTapeItem {
  personId: string;
  personName: string;
  unlockEpisodeIndex: number;
  minAffinity?: number;
  tape: CassetteTape;
}

export const PERSONAL_MEMORY_TAPES: PersonalTapeItem[] = [
  {
    personId: 'daniel',
    personName: 'Daniel Lind',
    unlockEpisodeIndex: 1,
    tape: {
      id: 'ptape_daniel_birthday',
      title: 'Tape #00 · Rain on the Porch (Oct 1986)',
      durationSec: 22,
      label: 'PERSONAL · DANIEL',
      transcript: [
        '[00:00] [muffled laugh, cardboard box tearing open]',
        '[00:05] DANIEL: "You bought me a busted dead-band radio for my eighteenth? That’s either the worst or best gift ever."',
        '[00:12] [warm crackle of turning dial — stops right at 86.6]',
        '[00:17] DANIEL: "Promise me something stupid: if I ever wander off chasing static, don’t leave my bike in the ditch."',
      ],
    },
  },
  {
    personId: 'hannah',
    personName: 'Hannah Mercer',
    unlockEpisodeIndex: 4,
    tape: {
      id: 'ptape_hannah_closing',
      title: 'Closing Shift · Quarter on the Glass',
      durationSec: 22,
      label: 'PERSONAL · HANNAH',
      transcript: [
        '[00:00] [neon ballast hum powering down one row at a time]',
        '[00:06] HANNAH: "Two AM and the boss thinks I stay late to mop. Really it’s the only quiet room in Blackwood."',
        '[00:13] [single brass token spinning to rest on plywood]',
        '[00:18] HANNAH: "Daniel taught me how to beat stage three without looking. I kept his initials on Cabinet 06 anyway."',
      ],
    },
  },
  {
    personId: 'maren',
    personName: 'Maren Keller',
    unlockEpisodeIndex: 6,
    tape: {
      id: 'ptape_maren_locket',
      title: 'Unsent Draft · The Cracked Locket',
      durationSec: 24,
      label: 'PERSONAL · MAREN',
      transcript: [
        '[00:00] [rain tapping hard against spectacles and umbrella]',
        '[00:06] MAREN: "People ask why I never left Blackwood after fifty-three. How do you move away from a week nobody else remembers?"',
        '[00:14] [soft metallic snap of a brass clasp]',
        '[00:19] MAREN: "I dropped this running out of Tunnel 04. If you stop the signal cleanly... I think I finally get to grow old."',
      ],
    },
  },
  {
    personId: 'voss',
    personName: 'Inspector H. Voss',
    unlockEpisodeIndex: 8,
    tape: {
      id: 'ptape_voss_dictation',
      title: 'Off-Record Dictation · Drawer #3',
      durationSec: 24,
      label: 'PERSONAL · VOSS',
      transcript: [
        '[00:00] [match strike, slow exhale, rain on precinct roof]',
        '[00:07] VOSS: "I spent twenty-six years signing municipal cover sheets calling it transformer drift and runaway kids."',
        '[00:14] VOSS: "Not because they paid me. Because I went down Tunnel 04 once in seventy-nine and saw my own retirement badge rusting on the rails."',
        '[00:20] [tape deck clicked off mid-sentence]',
      ],
    },
  },
  {
    personId: 'emil',
    personName: 'Emil Vance',
    unlockEpisodeIndex: 10,
    tape: {
      id: 'ptape_emil_apology',
      title: 'Wax Cylinder IV · Letter to the Future',
      durationSec: 24,
      label: 'PERSONAL · EMIL',
      transcript: [
        '[00:00] [slow waterwheel creak beneath Blackwood Mill, Nov 1920]',
        '[00:06] EMIL: "I only wanted to hear my daughter’s voice again across the storm. Grief makes terrible engineers."',
        '[00:14] EMIL: "When the iron hill answered in voices not yet born, I locked the key in lead and prayed nobody would dig."',
        '[00:20] EMIL: "If you are listening now, you dug. Be gentler with time than I was."',
      ],
    },
  },
];

/* ==========================================================================
 * 4. UNRELIABLE TOWN RECORD (OFFICIAL CLIPPINGS VS HANDWRITTEN MARGIN NOTES)
 * ========================================================================== */
export interface TownClippingDef {
  id: string;
  year: YearKey;
  source: string;
  headline: string;
  officialCopy: string;
  marginAuthor: string;
  marginNote: string;
  redactedLabel: string;
  redactedText: string;
  redactedStamp: string;
  unlockEpisodeIndex: number;
}

export const INVESTIGATOR_TAG_META: Record<
  'TRUST' | 'SUSPECT' | 'LOOPED' | 'VERIFY',
  { label: string; activeCls: string; badgeCls: string; dotCls: string }
> = {
  TRUST: {
    label: 'TRUST',
    activeCls: 'border-[#6bc497] bg-[#0c2118] text-[#98e3bd]',
    badgeCls: 'border-[#6bc497]/65 bg-[#0a1b13] text-[#8fdcb5]',
    dotCls: 'bg-[#6bc497]',
  },
  SUSPECT: {
    label: 'SUSPECT',
    activeCls: 'border-[#c75a4a] bg-[#240e0c] text-[#f4a599]',
    badgeCls: 'border-[#c75a4a]/65 bg-[#1e0b09] text-[#f09d90]',
    dotCls: 'bg-[#e07b6b]',
  },
  LOOPED: {
    label: 'LOOPED',
    activeCls: 'border-[#5ba4a4] bg-[#0b1f23] text-[#9ee0d8]',
    badgeCls: 'border-[#5ba4a4]/65 bg-[#09191d] text-[#94dad2]',
    dotCls: 'bg-[#70d6d1]',
  },
  VERIFY: {
    label: 'VERIFY',
    activeCls: 'border-[#d99b43] bg-[#211809] text-[#f7dfad]',
    badgeCls: 'border-[#d99b43]/65 bg-[#1a1308] text-[#f0c87d]',
    dotCls: 'bg-[#eab867]',
  },
};

export const INVESTIGATOR_TAG_ORDER: ('TRUST' | 'SUSPECT' | 'LOOPED' | 'VERIFY')[] = [
  'TRUST',
  'SUSPECT',
  'LOOPED',
  'VERIFY',
];

export function isLateNightSignalWindow(now: Date = new Date()): boolean {
  const h = now.getHours();
  const m = now.getMinutes();
  return h === 2 && m >= 0 && m <= 20;
}

export const LATE_NIGHT_TRANSMISSION = {
  code: 'REAL-TIME SEAM · 02:12 LOCAL',
  title: 'Dead-Band Midnight Open',
  body: '“You are awake at the real seam. The ridge answers louder after two in the morning — keep the porch light off until sunrise.”',
  subNote: 'Rare local-clock bleed detected between 02:00 and 02:20 AM.',
};

export const TOWN_RECORD_CLIPPINGS: TownClippingDef[] = [
  {
    id: 'clip_1920_fire',
    year: 1920,
    source: 'BLACKWOOD CHRONICLE · NOV 12, 1920',
    headline: 'Mill Generator Retired After Minor Flood',
    officialCopy:
      'County surveyors report the experimental water-driven alternator beneath Old Blackwood Mill was dismantled Tuesday following seasonal river rise. Engineer E. Vance departed south for personal employment.',
    marginAuthor: 'M. Keller (pencil, 1986)',
    marginNote:
      'No flood gauge exceeded 2 ft that week. The "dismantled" coil sits encased in 400 lbs of poured lead right where he left it.',
    redactedLabel: 'CENSORED LINE · SURVEYOR ANNEX B',
    redactedText:
      'Three iron telegraph relays rang simultaneously at 02:12 AM without battery current, spelling the numeral 1986 across fresh wax tape.',
    redactedStamp: '1920 WAX TAPE · PREMATURE TIMESTAMP',
    unlockEpisodeIndex: 0,
  },
  {
    id: 'clip_1986_dispatch',
    year: 1986,
    source: 'COUNTY SHERIFF DISPATCH TAPE #11-07 · 1986',
    headline: 'Routine Transformer Arc Logged on River Road',
    officialCopy:
      'Patrol unit 04 responded to caller report of blue sky-glow above Blackwood ridge at 02:14 AM. Line crew advised wet pine branch across feeder wire. Incident closed without witness statements.',
    marginAuthor: 'Insp. H. Voss (black grease pencil)',
    marginNote:
      'Do not release tape copy to the Lind family. Hold original inside Drawer 1953-B.',
    redactedLabel: 'SUPPRESSED CALLER TRANSCRIPT · 02:11:48',
    redactedText:
      'Caller gave the surname "Lind" and predicted Daniel’s abandoned bicycle on River Road ninety seconds before patrol arrived — from a disconnected payphone.',
    redactedStamp: 'DISPATCH 02:11 · CALLER UNKNOWN',
    unlockEpisodeIndex: 0,
  },
  {
    id: 'clip_1986_runaway',
    year: 1986,
    source: 'BLACKWOOD GAZETTE · NOV 09, 1986',
    headline: 'Teen Reported Missing After Late Storm',
    officialCopy:
      'Police state local senior Daniel Lind likely left town voluntarily following Thursday’s windstorm. A bicycle found along River Road showed no signs of foul play.',
    marginAuthor: 'H. Mercer (sharpie, tape case)',
    marginNote:
      'Nobody who runs away leaves their jacket zipper broken in 30-degree rain and stands their bicycle perfectly upright in gravel.',
    redactedLabel: 'PULLED PARAGRAPH · TYPESETTER PROOF',
    redactedText:
      'The bike’s dynamo filament tested warm to the touch forty minutes after rain ceased, despite zero footprints leaving the northbound gravel shoulder.',
    redactedStamp: 'PROOF CUT AT VOSS REQUEST',
    unlockEpisodeIndex: 1,
  },
  {
    id: 'clip_1953_subsidence',
    year: 1953,
    source: 'MUNICIPAL WORKS NOTICE #44-B · NOV 1953',
    headline: 'Substation Trench Sealed Due to Damp Air',
    officialCopy:
      'Utility service Tunnel 04 below Substation B has been fitted with a bolted bulkhead solely to prevent winter condensation from contacting high-voltage switching gear.',
    marginAuthor: 'Insp. H. Voss (red ink, 1979)',
    marginNote:
      'Condensation does not bolt an iron hatch from the INSIDE, nor does it heat steel rails to 78°F in November snow.',
    redactedLabel: 'BLACKED-OUT FOREMAN ADDENDUM',
    redactedText:
      'Crew member #3 recovered a plastic battery cassette housing stamped "SONY — MADE IN JAPAN" wedged under the 1953 poured footing. Item confiscated by Keller.',
    redactedStamp: 'EXHIBIT 53-C · ANACHRONISM',
    unlockEpisodeIndex: 3,
  },
  {
    id: 'clip_1953_patient',
    year: 1953,
    source: 'COUNTY CLINIC LEDGER · NOV 08, 1953',
    headline: 'Transient Youth Discharged Without Name',
    officialCopy:
      'Unidentified male approx. 18 yrs treated for mild disorientation and tinnitus near rail siding. Claimed to be searching for an electronic "cassette". Discharged to county bus Monday morning.',
    marginAuthor: 'M. Keller (ink, 1986)',
    marginNote:
      'There was NO county bus on Nov 9 — the bridge washed out. The dental x-ray envelope was torn out of the binding. I kept the copy.',
    redactedLabel: 'INK-BLOTTED SIGN-OUT LINE',
    redactedText:
      'Foster release co-signed by M. Keller under notary seal; patient placed in boarding care of E. Vance (retired watchmaker). Wristwatch retained in envelope #212 — stopped permanently at 02:12.',
    redactedStamp: 'CUSTODY TRANSFER · KELLER / VANCE',
    unlockEpisodeIndex: 7,
  },
  {
    id: 'clip_2019_decom',
    year: 2019,
    source: 'REGIONAL GRID ARCHIVE · OCT 2019',
    headline: 'Legacy Acoustic Relay Decommissioned',
    officialCopy:
      'Relay Bunker 04 beneath the former Orbit Arcade lot has been certified radio-silent ahead of municipal rezoning. Zero unauthorized carrier activity detected below 88 MHz.',
    marginAuthor: 'Unknown (your handwriting?)',
    marginNote:
      'They measured at noon. Come back at 02:12 and tune down to 86.6.',
    redactedLabel: 'EXCISED TECHNICIAN FOOTER',
    redactedText:
      'Voiceprint on residual loop tape matched no living town resident except the individual who signed the 1986 missing-person complaint — aged thirty-three years.',
    redactedStamp: 'LOOP ECHO · BIOMETRIC MATCH',
    unlockEpisodeIndex: 10,
  },
];

/* ==========================================================================
 * 5. CROSS-ERA CAUSAL ECHOES (EARLIER CHOICE PHYSICALLY ALTERS LATER SCENE)
 * ========================================================================== */
export interface CausalEchoDef {
  id: string;
  triggerChoiceId: string;
  triggerEpisodeCode: string;
  targetEpisodeId: string;
  fromYear: YearKey;
  toYear: YearKey;
  title: string;
  objectLabel: string;
  description: string;
  rewardStat: StatDelta;
}

export const CAUSAL_ECHOES: CausalEchoDef[] = [
  {
    id: 'echo_chalk_mark',
    triggerChoiceId: 'c_s1e3_beacon',
    triggerEpisodeCode: 'S1 E3',
    targetEpisodeId: 's2e3',
    fromYear: 1986,
    toYear: 1953,
    title: 'Fresh Chalk Inside a Sealed Door',
    objectLabel: 'Chalk Tally Echo',
    description:
      'The chalk mark you left beside Daniel’s on the 1986 shed hasp appears here in 1953 — scraped into wet primer thirty-three years before you drew it, still faintly warm to the touch.',
    rewardStat: { paradox: 2, evidence: 2 },
  },
  {
    id: 'echo_grid_surge',
    triggerChoiceId: 'c_s1e4_surge',
    triggerEpisodeCode: 'S1 E4',
    targetEpisodeId: 's2e1',
    fromYear: 1986,
    toYear: 1986,
    title: 'Fused Arcade Coin Meter',
    objectLabel: '33-Unit Surge Burn',
    description:
      'Because you drove the 33-unit surge straight down Tunnel 04, Cabinet 06’s brass coin counter fused open at exactly 0212 credits — exposing a glowing conduit trace toward 2019.',
    rewardStat: { evidence: 2, paradox: 1 },
  },
  {
    id: 'echo_watch_backward',
    triggerChoiceId: 'c_s1e5_watch',
    triggerEpisodeCode: 'S1 E5',
    targetEpisodeId: 's2e5',
    fromYear: 1986,
    toYear: 1986,
    title: 'Mainspring Running Counter-Clockwise',
    objectLabel: 'Reversed Wristwatch',
    description:
      'Winding Daniel’s stopped wristwatch backward left a quiet counter-beat inside the Null Room. Every second hand sweeps left, steadying your breathing against the static.',
    rewardStat: { trust: 2, fear: -3 },
  },
  {
    id: 'echo_rom_wipe',
    triggerChoiceId: 'c_s2e1_erase',
    triggerEpisodeCode: 'S2 E1',
    targetEpisodeId: 's3e4',
    fromYear: 1986,
    toYear: 2019,
    title: 'Blank Slot on the 2019 Parity Log',
    objectLabel: 'Scrubbed Initials',
    description:
      'Inside the 2019 relay bunker, line #06 of the operator roster reads [ERASED 1986] — right where your own arcade initials used to live. The loop actually noticed you.',
    rewardStat: { evidence: 2, trust: 2 },
  },
  {
    id: 'echo_iron_wedge',
    triggerChoiceId: 'c_s2e3_wedge',
    triggerEpisodeCode: 'S2 E3',
    targetEpisodeId: 's3e5',
    fromYear: 1953,
    toYear: 1986,
    title: 'Rusted Iron Bolt in the Bulkhead Hinge',
    objectLabel: 'Wedged 1953 Bolt',
    description:
      'The steel bolt you jammed into the 1953 iron door is still pinned inside the Origin Chamber frame — heavily oxidized by thirty-three winters, keeping the seam open just wide enough for a clear voice.',
    rewardStat: { trust: 3, paradox: 2 },
  },
  {
    id: 'echo_coil_dampen',
    triggerChoiceId: 'c_s3e1_dampen',
    triggerEpisodeCode: 'S3 E1',
    targetEpisodeId: 's3e3',
    fromYear: 1920,
    toYear: 1953,
    title: 'Quiet Copper Ring in the 1953 Vault',
    objectLabel: 'Dampened 1920 Coil',
    description:
      'Dampening Emil’s 1920 coil toned down the 1953 acoustic vault hum by six decibels. The clinic glass cylinder no longer hairline-cracks when the chime strikes.',
    rewardStat: { trust: 2, fear: -4, evidence: 1 },
  },
];

/* ==========================================================================
 * 6. FLASHLIGHT HIDDEN-INK / UV LAMP DECALS (VISIBLE ONLY INSIDE BEAM)
 * ========================================================================== */
export interface HiddenInkDecal {
  x: number; // % in 0..100
  y: number; // % in 0..100
  glyph: string;
  caption: string;
}

export const HIDDEN_INK_DECALS: Record<string, HiddenInkDecal[]> = {
  s1e1: [
    { x: 24, y: 74, glyph: '02:12', caption: 'wet chalk' },
    { x: 68, y: 66, glyph: '86.6 ↑', caption: 'phosphor arrow' },
  ],
  s1e2: [
    { x: 74, y: 34, glyph: '−33 = 1953', caption: 'lamp-warmed ink' },
    { x: 28, y: 58, glyph: '////|', caption: 'window condensation' },
  ],
  s1e3: [
    { x: 41, y: 52, glyph: '△ · ○ · ⬡', caption: 'iron oxide mark' },
    { x: 66, y: 36, glyph: '1920', caption: 'rivet stamp' },
  ],
  s1e4: [
    { x: 48, y: 42, glyph: '11 · 11 · 11', caption: 'grease pencil' },
    { x: 24, y: 72, glyph: '→ T-04', caption: 'floor stencil' },
  ],
  s1e5: [
    { x: 58, y: 48, glyph: 'OPEN 02:12', caption: 'soot scratch' },
    { x: 32, y: 76, glyph: '1953 RAIL', caption: 'cold weld' },
  ],
  s2e1: [
    { x: 50, y: 52, glyph: 'CAB-06', caption: 'uv repair tag' },
    { x: 76, y: 64, glyph: '88.0 FM', caption: 'scratched bezel' },
  ],
  s2e2: [
    { x: 42, y: 36, glyph: 'WHO FIRST?', caption: 'invisible ink' },
    { x: 68, y: 68, glyph: '33 YR LOOP', caption: 'desk etching' },
  ],
  s2e3: [
    { x: 56, y: 42, glyph: '1920→1953→1986', caption: 'lead crayon' },
  ],
  s2e4: [
    { x: 48, y: 74, glyph: 'SAME SCAR', caption: 'loupe grease' },
  ],
  s2e5: [
    { x: 60, y: 44, glyph: 'ZERO BEAT', caption: 'suspended dust' },
  ],
  s3e1: [
    { x: 34, y: 54, glyph: '3 : 6 : 9', caption: 'chalked beam' },
  ],
  s3e2: [
    { x: 64, y: 30, glyph: '86.60 MHz', caption: 'copper tag' },
  ],
  s3e3: [
    { x: 48, y: 50, glyph: 'SUBJ #33', caption: 'etched glass' },
  ],
  s3e4: [
    { x: 48, y: 40, glyph: 'IT IS YOU', caption: 'monitor burn-in' },
  ],
  s3e5: [
    { x: 60, y: 38, glyph: 'HOLD / CUT', caption: 'brass engraving' },
  ],
};

/* ==========================================================================
 * 7. PLAYABLE "FALSE TRAIL" WORKING HYPOTHESES (DEDUCTION REVISION)
 * ========================================================================== */
export interface FalseTrailDef {
  id: string;
  title: string;
  statement: string;
  seductiveReason: string;
  debunkedByEvidenceId: string;
  debunkedText: string;
  rewardStat: StatDelta;
}

export const FALSE_TRAIL_HYPOTHESES: FalseTrailDef[] = [
  {
    id: 'ft_runaway_prank',
    title: 'Working Hypothesis: Pirate Radio Prank',
    statement: 'Daniel staged his disappearance using a modified FM kit from Orbit Arcade to skip town.',
    seductiveReason: 'Explains the upright bike, missing cash, and modified handheld receiver on River Road.',
    debunkedByEvidenceId: 'ev_1953_tape',
    debunkedText:
      'Overturned — West German 1985 cassette plastic cannot be faked with 33 years of magnetic oxide decay and a 1953 transformer hum.',
    rewardStat: { evidence: 2, trust: 1 },
  },
  {
    id: 'ft_maren_relative',
    title: 'Working Hypothesis: Maren’s Older Sister',
    statement: 'The woman in the 1953 power-site photograph is Maren Keller’s mother or aunt, not Maren herself.',
    seductiveReason: 'Preserves ordinary linear time and matches family resemblance across Blackwood records.',
    debunkedByEvidenceId: 'ev_maren_photo',
    debunkedText:
      'Overturned — Dual-plate comparison confirms the identical collarbone scar and cracked brass locket thirty-three years apart.',
    rewardStat: { evidence: 2, trust: 2 },
  },
  {
    id: 'ft_cold_war_station',
    title: 'Working Hypothesis: Cold-War Numbers Station',
    statement: 'The Operator on 86.6 FM is an automated federal relay left running inside Substation B since 1953.',
    seductiveReason: 'Fits the sealed bulkhead, numeric sequences, and Inspector Voss’s reluctant cover sheets.',
    debunkedByEvidenceId: 'ev_operator_voice',
    debunkedText:
      'Overturned — Spectral voiceprint isolates your own cadence answering questions before you asked them.',
    rewardStat: { evidence: 3, paradox: 1 },
  },
];

/* ==========================================================================
 * 8. LIVE CONTRADICTION CONFRONTATIONS (INTERROGATION BEATS)
 * ========================================================================== */
export interface ConfrontationDef {
  contradictionId: string;
  personId: string;
  speaker: string;
  openingLine: string;
  prompt: string;
  options: {
    id: string;
    label: string;
    correct: boolean;
    reply: string;
  }[];
  admissionNote: string;
  rewardStat: StatDelta;
  relationBonus: number;
}

export const CONTRADICTION_CONFRONTATIONS: Record<string, ConfrontationDef> = {
  contra_tape_age: {
    contradictionId: 'contra_tape_age',
    personId: 'hannah',
    speaker: 'Hannah Mercer',
    openingLine: '"Okay, maybe Daniel dubbed an old library reel onto a blank tape. Kids do that at the arcade all the time."',
    prompt: 'Which physical proof forces Hannah to drop the dubbing explanation?',
    options: [
      {
        id: 'opt_shell',
        label: 'Point to the 1985 West German shell mold paired with 33-year oxide decay',
        correct: true,
        reply: '"...Wait. You can’t dub rust onto brand-new ferric ribbon. That tape sat under wood for thirty years after 1985. Oh god, where is he?"',
      },
      {
        id: 'opt_handwriting',
        label: 'Argue the label handwriting looks rushed',
        correct: false,
        reply: '"Daniel always wrote like he was catching a bus. Give me something real, not neatness."',
      },
    ],
    admissionNote: 'Hannah admits she heard the same 53 Hz transformer hum leaking behind Cabinet 06 on Thursday night.',
    rewardStat: { trust: 3, evidence: 2 },
    relationBonus: 8,
  },
  contra_maren_age: {
    contradictionId: 'contra_maren_age',
    personId: 'maren',
    speaker: 'Maren Keller',
    openingLine: '"Small towns share faces. You’re looking at a grainy 1953 survey print and seeing ghosts because you miss Daniel."',
    prompt: 'Present the exact detail that breaks Maren’s cover:',
    options: [
      {
        id: 'opt_coat',
        label: 'Say she is wearing the same style of winter wool coat',
        correct: false,
        reply: '"Half the county bought that coat from the mill commissary. Try again before I close this drawer."',
      },
      {
        id: 'opt_scar_locket',
        label: 'Match the collarbone scar and identical hairline crack on her brass locket',
        correct: true,
        reply: '"[long silence] ...I walked down Tunnel 04 in autumn 1986 looking for the source of the hum. I came out smelling coal smoke in 1953. I only stayed six days — long enough for that shutter to click."',
      },
    ],
    admissionNote: 'Maren drops her deflection and confirms Tunnel 04 carried her intact across 33 years.',
    rewardStat: { trust: 4, evidence: 3 },
    relationBonus: 10,
  },
  contra_subject_33: {
    contradictionId: 'contra_subject_33',
    personId: 'voss',
    speaker: 'Inspector H. Voss',
    openingLine: '"Subject 33 was a drifter with heatstroke and bad memory. Case closed in fifty-three. Put the folder back."',
    prompt: 'Confront Inspector Voss with the impossible clinic record:',
    options: [
      {
        id: 'opt_resin',
        label: 'Slide across the 1953 dental x-ray showing 1979 composite polymer resin',
        correct: true,
        reply: '"[sets pen down slowly] ...I tore that x-ray out in seventy-nine so my captain wouldn’t ask questions. It was a boy in a parka asking for you by name."',
      },
      {
        id: 'opt_signature',
        label: 'Question whether the clerk signed the wrong month',
        correct: false,
        reply: '"A clerical typo wouldn’t make me lose twenty years of sleep. Look closer at what’s inside the film."',
      },
    ],
    admissionNote: 'Voss confesses he buried Subject 33’s x-ray out of fear — not corruption.',
    rewardStat: { trust: 5, evidence: 3 },
    relationBonus: 12,
  },
  contra_operator_voice: {
    contradictionId: 'contra_operator_voice',
    personId: 'operator',
    speaker: 'The Operator',
    openingLine: '"[static] An echo doesn’t need an author. You already used the locker code. Does it matter who spoke it first?"',
    prompt: 'Challenge The Operator’s circular logic:',
    options: [
      {
        id: 'opt_voiceprint',
        label: 'Play back the matched formant voiceprint from your own opening transmission',
        correct: true,
        reply: '"[the static clears completely] ...Good. You stopped waiting for a stranger to save him. Then you already know what it costs to break the sentence mid-breath."',
      },
      {
        id: 'opt_equipment',
        label: 'Accuse them of splicing Emil’s 1920 wax cylinder',
        correct: false,
        reply: '"Emil never knew the number of Locker #4. Listen to how I pause before the word Daniel."',
      },
    ],
    admissionNote: 'The Operator drops all vocoder distortion, acknowledging you as their earlier self.',
    rewardStat: { trust: 4, paradox: 3, evidence: 3 },
    relationBonus: 10,
  },
};

/* ==========================================================================
 * 9. NEW GAME+ ("SECOND CYCLE") GHOST NOTES FROM PREVIOUS TIMELINE SELF
 * ========================================================================== */
export const SECOND_CYCLE_GHOST_NOTES: Record<string, string> = {
  s1e1: 'Leave a copy with Maren or key your name — The Operator repeats whichever phrase you start with.',
  s1e2: 'Play "FOR AFTER 02:12" at 0.5× speed inside the cassette deck. I missed the hidden whisper last cycle.',
  s1e3: 'Leave a chalk mark of your own on the iron hasp — check the 1953 bulkhead later.',
  s1e4: 'Confirm your theories on the Case File board before the finale; "Zero-Beat" won’t open blind.',
  s1e5: 'Wind Daniel’s wristwatch backward before crossing to calm the Null Room later.',
  s2e1: 'Tune the Pocket Radio to 88.0 FM — and remember Orbit Arcade cabinets leak SignalOS ROM keys.',
  s2e2: 'Test Maren’s contradiction face-to-face in the Case File Contradictions tab before deciding.',
  s2e3: 'Wedge the iron door open with the bolt — it holds the hinge open thirty-three years later.',
  s2e4: 'Don’t forget the Town Record clippings inside Case File → Archive for the margins Voss left.',
  s2e5: 'Invert the Null Room cassette for the terminal command ZERO BEAT.',
  s3e1: 'Dampening Emil’s 1920 coil softens the acoustic vault hum in 1953.',
  s3e2: 'Hold the ridge carrier steady through the sleet—compare the copper guy-wire tag under UV to spot 86.60 MHz.',
  s3e3: 'Confront Voss with the 1979 resin x-ray — he wants someone to know.',
  s3e4: 'Scrub the 2019 relay tape in REVERSE before entering the Origin Chamber.',
  s3e5: 'Two paths hide behind preparation: confirm all key theories for TRUE ORIGIN, or bury the file clean for UNWITNESSED.',
};

/* ==========================================================================
 * 10. OPERATOR SYMMETRY (MIRRORS PLAYER'S EXACT SEASON 1 CHOICES)
 * ========================================================================== */
export function getOperatorSymmetryLine(state: GameState): string | null {
  const s1e1 = state.episodeDecisions.s1e1;
  const s1e5 = state.episodeDecisions.s1e5;
  if (!s1e1) return null;
  if (s1e1 === 'c_s1e1_answer') {
    return 'Earlier in 1986 you keyed the mic and spoke your own name into 86.6 FM. The Operator echoes that exact vowel inflection right before the carrier drops.';
  }
  if (s1e1 === 'c_s1e1_maren') {
    return 'Just as you handed Maren a backup tape on River Road, the Operator pauses twice to verify "a second copy is out of the rain."';
  }
  if (s1e5 === 'c_s1e5_watch') {
    return 'Right behind the Operator’s breathing you hear a watch ticking counter-clockwise — the exact wristwatch you wound backward in Tunnel 04.';
  }
  return 'The Operator carries the radio straight under their coat the same quiet way you carried it home from River Road on night one.';
}

/* ==========================================================================
 * 11. HIGH-PARADOX (>= 28) STATIC ECHO WHISPERS (RISK/REWARD HINT)
 * ========================================================================== */
export const PARADOX_STATIC_WHISPERS: Record<string, string> = {
  s1e1: 'Bleed-through 86.6: Drop below commercial 88.0 FM until the needle settles at eighty-six point six.',
  s1e2: 'Bleed-through 1953: Subtract one 33-year cycle from 1986 — the four digits unlatch the steel box.',
  s1e3: 'Bleed-through Shed: Count the markings in the order Daniel touched cold iron — lamp reveals the third.',
  s1e4: 'Bleed-through Grid: Equal load across all three coils sums straight to thirty-three.',
  s1e5: 'Bleed-through Locker: Match the tunnel station digits left on the damp blackout board.',
  s2e1: 'Bleed-through Arcade: Trace unbroken copper from the left edge straight through pin 86.6 to the right outlet.',
  s2e2: 'Bleed-through Wall: Pin the four dates in strict +33-year progression from 1920 to 2019.',
  s2e3: 'Bleed-through Door: Anchor the three active seams — excavation (1953), signal night (1986), and relay (2019) — in rising order.',
  s2e4: 'Bleed-through Plates: Drag the loupe across the seam — eyes, collarbone scar, and cracked brass locket clasp.',
  s2e5: 'Bleed-through Null: Balance opposing amplitudes until the overlapping trace flattens cleanly.',
  s3e1: 'Bleed-through Mill: Emil’s ratio is written on every blueprint — three, six, nine.',
  s3e2: 'Bleed-through Tower: Lock pitch onto the steady middle carrier before the static rebounds.',
  s3e3: 'Bleed-through Vault: Modern composite dental resin cannot predate 1979.',
  s3e4: 'Bleed-through Bunker: Match the three resonant markers to your own voiceprint cadence.',
  s3e5: 'Bleed-through Origin: Align all four era rings on 02:12 — every path opens from balance.',
};

/* ==========================================================================
 * 12. ENDING BREAKDOWN ("WHY THIS ENDING?" + SPOILER-SAFE FORK NUDGES)
 * ========================================================================== */
export interface EndingPivotItem {
  label: string;
  detail: string;
}

export function computeEndingBreakdown(
  state: GameState,
  endingId: string
): {
  pivots: EndingPivotItem[];
  lockedHints: { code: string; titleHint: string; nudge: string }[];
} {
  const pivots: EndingPivotItem[] = [];

  const finalChoiceId = state.episodeDecisions.s3e5;
  const finaleEp = EPISODES[EPISODES.length - 1];
  const finalChoice = finaleEp?.choices.find((c) => c.id === finalChoiceId);
  if (finalChoice) {
    pivots.push({
      label: 'FINAL TRANSMISSION CHOICE',
      detail: `In S3 E5 you chose "${finalChoice.title}" (${finalChoice.routeLean} alignment).`,
    });
  }

  const keyEpIds = ['s1e1', 's1e5', 's2e4', 's3e4'];
  for (const eid of keyEpIds) {
    const cid = state.episodeDecisions[eid];
    if (!cid) continue;
    const ep = EPISODES.find((e) => e.id === eid);
    const ch = ep?.choices.find((c) => c.id === cid);
    if (ep && ch && pivots.length < 3) {
      pivots.push({
        label: `${ep.code} · ${ep.year}`,
        detail: `${ch.title} — leaned ${ch.routeLean}.`,
      });
    }
  }

  pivots.push({
    label: 'INVESTIGATION PROFILE',
    detail: `Trust ${state.stats.trust} · Paradox ${state.stats.paradox} · ${state.confirmedTheories.length} theories confirmed · ${(state.tunedFrequencies ?? []).length} radio channels logged · ${(state.resolvedConfrontations ?? []).length} confrontations won.`,
  });

  const lockedHints = ENDINGS.filter(
    (e) => e.id !== endingId && !state.unlockedEndings.includes(e.id)
  )
    .slice(0, 3)
    .map((e) => ({
      code: e.code,
      titleHint: e.tag,
      nudge: e.hint,
    }));

  return { pivots, lockedHints };
}
