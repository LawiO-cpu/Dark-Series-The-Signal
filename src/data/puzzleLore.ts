import type { PuzzleDifficulty, PuzzleType } from '../types/game';

export interface DifficultyMeta {
  id: PuzzleDifficulty;
  label: string;
  code: string;
  tagline: string;
  summary: string;
  stageRule: string;
  paradoxPenalty: number;
  bonusEvidence: number;
  accent: string;
}

export const DIFFICULTY_META: Record<PuzzleDifficulty, DifficultyMeta> = {
  story: {
    id: 'story',
    label: 'Listener',
    code: 'STORY FOCUS',
    tagline: 'Single-stage locks & clear instrument markings.',
    summary:
      'Safeguards remain bypassed from 1986 surface drift. Direct 1-stage puzzles with generous radio tolerance, labeled plates, and no Paradox penalty on wrong tries.',
    stageRule: '1 stage per puzzle · No Paradox feedback',
    paradoxPenalty: 0,
    bonusEvidence: 0,
    accent: '#77c294',
  },
  standard: {
    id: 'standard',
    label: 'Investigator',
    code: 'STAGED · RECOMMENDED',
    tagline: 'Puzzles escalate naturally across Seasons 1, 2, and 3.',
    summary:
      'Matches the Warden Protocols layered beneath Blackwood: single-stage early leads (S1 E1–E3), cross-coupled 2-stage locks in deeper facilities (S1 E4–S2), and compound harmonic overrides in Season 3.',
    stageRule: '1 → 2 stages escalating by act · Unlabeled forensics',
    paradoxPenalty: 0,
    bonusEvidence: 0,
    accent: '#eab867',
  },
  archivist: {
    id: 'archivist',
    label: 'Archivist',
    code: 'FULL CIPHER PROTOCOL',
    tagline: 'Every lock adds harmonic stages, coupled hardware & Paradox risk.',
    summary:
      'Engages Dr. Halvorsen’s complete 1953 containment locks and the 2019 Paper Shield decoys. Multi-stage puzzles from Episode 1 onward, coupled dials, +2 Paradox feedback per error, +3 bonus Evidence, and encrypted Seam Intercept addenda.',
    stageRule: '2 → 3 stages · +2 Paradox per error · Encrypted lore',
    paradoxPenalty: 2,
    bonusEvidence: 3,
    accent: '#e07b6b',
  },
};

export interface PuzzleTierInfo {
  tier: 1 | 2 | 3;
  roman: 'I' | 'II' | 'III';
  label: string;
  protocolName: string;
  loreNote: string;
}

export function getPuzzleTier(episodeIndex: number): PuzzleTierInfo {
  if (episodeIndex <= 2) {
    return {
      tier: 1,
      roman: 'I',
      label: 'SURFACE DRIFT',
      protocolName: 'Attenuation Layer I',
      loreNote: 'Outer civilian instruments exposed to unshielded 86.6 FM carrier bleed.',
    };
  }
  if (episodeIndex <= 9) {
    return {
      tier: 2,
      roman: 'II',
      label: 'CROSS-ERA COUPLING',
      protocolName: 'Warden Protocol II · Paper Shield',
      loreNote:
        'Installed after the November 1953 substation excavation by Dr. Arthur Halvorsen and Maren Keller to prevent casual tampering.',
    };
  }
  return {
    tier: 3,
    roman: 'III',
    label: 'DEEP VEIN RESONANCE',
    protocolName: 'Warden Protocol III · Origin Seal',
    loreNote:
      'Direct iron-vein harmonics linking Emil Vance’s 1920 workshop to the 2019 Relay Bunker. Requires dual or triple-phase verification.',
  };
}

export function getPuzzleStageCount(type: PuzzleType, difficulty: PuzzleDifficulty): number {
  if (difficulty === 'story') return 1;
  if (difficulty === 'standard') {
    if (type === 'radio' || type === 'code' || type === 'lock') return 1;
    return 2;
  }
  // Archivist mode: every puzzle has >= 2 stages; Season 3 core locks hit 3 stages
  if (type === 'coil' || type === 'operator' || type === 'origin') return 3;
  return 2;
}

export const WARDEN_PROTOCOL_LOG = {
  code: 'DOC #53-W0 · RESTRICTED ADDENDUM',
  title: 'The Warden Protocols (1953–2019)',
  author: 'Dr. Arthur Halvorsen & M. Keller · Blackwood Municipal Utility',
  body: 'Three nights after the November 1953 excavation exposed the iron vein beneath Tunnel 04, Chief Engineer Arthur Halvorsen discovered that ordinary brass switches and radio sets near the fault line could trigger a standing-wave crossing by accident. Together with archivist Maren Keller—and guided by anonymous schematics sliding forward from 2019—they installed three escalating tiers of mechanical, electrical, and archival safeguards: Surface Drift dampers along River Road, Cross-Era coupled locks with forged "Paper Shield" decoy records around the substation and archive, and Deep Vein harmonic seals guarding the 1920 coil.',
};

export interface PuzzleInterceptLore {
  code: string;
  author: string;
  era: string;
  title: string;
  note: string;
  archivistNote: string;
}

export const PUZZLE_INTERCEPTS: Record<PuzzleType, PuzzleInterceptLore> = {
  radio: {
    code: 'INT-01 · 86.60 MHz',
    author: 'A. Halvorsen · Field Calibration Slip',
    era: '1953 / 1986',
    title: 'Why the Dead Band Stays Warm',
    note: 'Ordinary FM receivers stop at 88.0 MHz so civilians never pass 86.6. Yet the iron vein always projects a faint second shadow exactly +3.3 MHz higher—one tenth of the thirty-three-year period.',
    archivistNote:
      'CLEARANCE NOTE: By locking both 86.6 and 89.9 FM, you replicated the dual-receiver trace Halvorsen measured the night his pocket watch stopped seven minutes before a brownout.',
  },
  code: {
    code: 'INT-02 · FERRIC MARGIN',
    author: 'Daniel Lind · Aged Tape Sleeve',
    era: '1953',
    title: 'Second Rewind Stamp',
    note: 'I wrote 1953 inside the fold in case the police threw away the reel. Anyone who only looks back one jump thinks the substation started it.',
    archivistNote:
      'CLEARANCE NOTE: Rewinding one full cycle further to 1920 exposes a faint waterwheel thump beneath the rain—forty years before ferric cassette shells existed.',
  },
  lock: {
    code: 'INT-03 · IRON BOW KEYWAY',
    author: 'Maren Keller · Maintenance Memo',
    era: '1981',
    title: 'The Coupled Shed Mortise',
    note: 'Replaced the ordinary padlock with Halvorsen’s tri-mark cylinder. Drum I drags Drum III through an eccentric brass tooth so frost or curious teenagers cannot stumble onto the sequence.',
    archivistNote:
      'CLEARANCE NOTE: The inner bolt only retracts in reverse recurrence (2019 → 1986 → 1953)—a reminder to whoever holds the key that every clue in Blackwood arrives backward.',
  },
  fuse: {
    code: 'INT-04 · SUBSTATION BUS LOG',
    author: 'Dr. A. Halvorsen · Transformer Vault B',
    era: '1953',
    title: 'Halvorsen’s Bleed Profile',
    note: 'Balancing 11/11/11 keeps town streetlights lit, but it does not bleed the echo out of the bedrock. During a November seam, the third bus must shoulder the excess draw before the hatch seals melt.',
    archivistNote:
      'CLEARANCE NOTE: At the 6/12/15 harmonic ratio, the hum inside Vault B splits into two distinct voices: a child coughing in 1920 snow, and a bicycle bell ringing sixty-six years later.',
  },
  locker: {
    code: 'INT-05 · TUNNEL 04 DISPATCH',
    author: 'Inspector H. Voss · Private Pocket Slip',
    era: '1986',
    title: 'What Voss Locked Away Twice',
    note: 'I put the boy’s wristwatch inside the inner brass box before the state troopers arrived. His hand never came back through that brick arch—just like Clara’s scarf never came back in ’53.',
    archivistNote:
      'CLEARANCE NOTE: Checksum 3314 was stamped by Maren, not Voss. She told him to keep the outer dial set to 02:12 so only someone already chasing the clock would reach the second seal.',
  },
  arcade: {
    code: 'INT-06 · CABINET 06 SCHEMATIC',
    author: 'Hannah Mercer · Back-Room Postcard',
    era: '1985',
    title: 'The Burned Center Capacitor',
    note: 'Repair guy swore someone soldered a jumper straight out of the prize cabinet into the cellar telegraph conduit. He left the center capacitor charred so the high-score board wouldn’t pull power from the tunnel.',
    archivistNote:
      'CLEARANCE NOTE: Pin 86.6 on the lower PCB carries no video signal at all—it triggers a 1953 relay bell whenever a player reaches the second loop of Blackwood Maze.',
  },
  familyWall: {
    code: 'INT-07 · PAPER SHIELD INDEX',
    author: 'Maren Keller · Archive Ledger',
    era: '2019',
    title: 'Forged Dates on the Corkboard',
    note: 'Every decade I slip routine municipal memos—a dismantled payphone, a wet spring flood—between the four real dates. Auditors see ordinary paperwork instead of a thirty-three-year scar.',
    archivistNote:
      'CLEARANCE NOTE: Removing the Paper Shield leaves only four anchors and four names: Vance (1920), Keller (1953), Lind (1986), and the chair nobody wanted to sit in (2019).',
  },
  doorTime: {
    code: 'INT-08 · BULKHEAD PLATE',
    author: 'Dr. A. Halvorsen · Final Journal Entry',
    era: '1954',
    title: 'Half-Cycle Ghost Harmonics',
    note: 'Beware the midpoint years (1936, 2002). The iron vein rings there at half amplitude—never strong enough to open a door, only strong enough to fracture a compass needle or erase a memory.',
    archivistNote:
      'CLEARANCE NOTE: Halvorsen disappeared in October 1954 while testing the reverse-carrier sweep back toward 1920. Only his brass slide rule was recovered on the floor beside Emil’s old millrace.',
  },
  photoCompare: {
    code: 'INT-09 · DARKROOM STRIP',
    author: 'Maren Keller · Unsent Letter',
    era: '1986',
    title: 'Stripping the Grease-Pencil Marks',
    note: 'Voss wanted the negatives burned. I only washed off the red grease-pencil circles around my collarbone and locket. If you find me across both plates, I want it to be because you actually looked.',
    archivistNote:
      'CLEARANCE NOTE: The tiny diamond etched inside the brass locket is not decorative—it is a sliver of magnetized lodestone pulled directly from the 1920 mill wall.',
  },
  nullRoom: {
    code: 'INT-10 · NULL CHAMBER TAPE',
    author: 'Daniel Lind (Older) · Side B Fragment',
    era: '1979',
    title: 'The Order a Person Lives In',
    note: 'Calendars break inside the Null Room. The clinic wall said November 1953, my jacket still smelled like 1986 rain, and my lungs hadn’t caught up with either decade.',
    archivistNote:
      'CLEARANCE NOTE: Daniel waited twenty-six years in the past before buying a blank reel-to-reel splice box—and another seven before Maren slipped him the 1985 ferric shell to transfer his voice onto.',
  },
  coil: {
    code: 'INT-11 · MILL WORKSHOP LEDGER',
    author: 'Emil Vance · Page 66',
    era: '1920',
    title: 'The Second Octave & The 66-Turn Tap',
    note: '3, 6, and 9 woke the wire softly. Doubling onward toward 4, 8, and 12 turned the stone cellar frost-cold in seconds, as though the river had stopped flowing past the wheel.',
    archivistNote:
      'CLEARANCE NOTE: Sixty-six turns on the silk grounding tap bridged two full cycles at once—from November 1920 straight across 1953 to the wet night beside your 1986 car radio.',
  },
  voice: {
    code: 'INT-12 · ACOUSTIC PLATE #01',
    author: 'Emil Vance · Penciled Transcription',
    era: '1920',
    title: 'Static That Refused to Belong',
    note: 'Mixed into the warning were broken halves of later voices—commands from people who never heard my daughter laugh. I scratched away every syllable that sounded like an order and kept the plea.',
    archivistNote:
      'CLEARANCE NOTE: Spectral decay proves the ghost fragments leaked backward from discarded iterations—timelines where a previous investigator hesitated too long at 02:12.',
  },
  subject: {
    code: 'INT-13 · CLINIC DRAWER C',
    author: 'Dr. Ingrid Lindqvist · County Infirmary',
    era: '1953',
    title: 'An Inventory I Could Not Sign',
    note: 'The boy had ordinary pine clay on his boots and a fever from ordinary snow. It was the tiny white filling in his lower molar and the foil-sealed alcohol swab that made me lock the cabinet.',
    archivistNote:
      'CLEARANCE NOTE: Three days after admission, Maren Keller signed the foster release under a notary seal whose ink stamp wouldn’t be purchased by Blackwood Town Hall until 1959.',
  },
  operator: {
    code: 'INT-14 · RELAY CHAIR LOG',
    author: 'The Operator · Iteration Unknown',
    era: '2019',
    title: 'Why I Made You Prove It',
    note: 'Anyone can guess a name printed on a card. Only the person who carried the dead-band radio from River Road all the way down into 1920 knows the cadence of the three digits without looking.',
    archivistNote:
      'CLEARANCE NOTE: "Hold the line, Daniel." You never rehearsed that sentence. You said it because thirty-three years earlier, terrified in the rain, you heard yourself say it first.',
  },
  origin: {
    code: 'INT-15 · ZERO-CROSSING SEAL',
    author: 'Warden Protocol · Final Summary',
    era: '1920 — 2019',
    title: 'The Unborn Cycles (1887 & 2052)',
    note: 'Two faint shadows hover outside the four living years: 1887 and 2052. Neither holds a signal yet. Locking the Origin Chamber keeps the standing wave from spilling into another century.',
    archivistNote:
      'CLEARANCE NOTE: Full Archivist Override recorded. Halvorsen’s final margin line reads: "Grief wound the coil, duty built the locks, and only honesty can lay the wire back down."',
  },
};
