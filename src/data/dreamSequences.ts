import type { YearKey } from '../types/game';
import type { CharacterArchetypeId } from '../assets/3d/characters/characterRig';

export type DreamArchetypeTheme =
  | 'familiar_room'
  | 'overlapping_stairwell'
  | 'archive_gallery'
  | 'north_ridge_corridor';

export interface DreamPalette {
  bgHex: number;
  fogHex: number;
  fogDensity: number;
  zenithHex: number;
  horizonHex: number;
  groundHex: number;
  keyHex: number;
  fillHex: number;
  rimHex: number;
  portalHex: number;
  fragmentHex: number;
  mirrorTintHex: number;
}

export interface DreamPlatformSpec {
  id: string;
  x: number;
  z: number;
  y: number;
  width: number;
  depth: number;
  /** Displaced offset when room is still fragmented (restoration = 0). Smoothly aligns to (x,y,z) as restoration -> 1. */
  fractureOffset: [number, number, number];
  fractureRotZ: number;
  /** Material tint style. */
  surface: 'concrete' | 'timber' | 'asphalt' | 'tile';
}

export interface DreamFragmentSpec {
  id: string;
  title: string;
  yearTag: string;
  position: [number, number, number];
  /** Optional canonical evidence ID enriching the note when already discovered. */
  linkedEvidenceId?: string;
  linkedEvidenceLabel?: string;
  baseSummary: string;
  evidenceSummary: string;
  audioCaption: string;
}

export interface DreamSymbolSpec {
  id: string;
  kind: 'triring' | 'clock' | 'key' | 'doorway';
  title: string;
  yearTag: string;
  position: [number, number, number];
  clockText?: string;
  summary: string;
  cycleEchoSummary?: string;
}

export interface DreamEchoSpec {
  id: string;
  archetype: CharacterArchetypeId;
  year: YearKey;
  label: string;
  startPos: [number, number];
  endPos: [number, number];
  whisper: string;
  cycleEchoWhisper: string;
}

export interface DreamCharacterEncounterSpec {
  id: string;
  archetype: CharacterArchetypeId;
  year: YearKey;
  displayName: string;
  roleLabel: string;
  position: [number, number];
  facingLeft: boolean;
  expression: 'concern' | 'suspicion' | 'curiosity' | 'recognition' | 'grief' | 'temporal_disorientation';
  greeting: string;
  priorChoiceResponse?: Record<string, string>;
  evidenceLine?: { evidenceId: string; text: string };
  secondCycleLine: string;
}

export interface DreamChoiceOption {
  id: string;
  label: string;
  tone: string;
  journalSummary: string;
  whisperBack: string;
}

export interface DreamSequenceBlueprint {
  sequenceId: string;
  season: 1 | 2 | 3;
  theme: DreamArchetypeTheme;
  era: YearKey;
  title: string;
  shortTitle: string;
  /** Distinguishes authored symbolic dream imagery from canonical case facts. */
  symbolicBadge: string;
  introWhisper: string;
  palette: DreamPalette;
  /** Reliable single-plane collision bounds matched cleanly to visible walkable deck geometry. */
  walkBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  spawnPos: [number, number];
  portalPos: [number, number];
  radioTargetMhz: number;
  radioToleranceMhz: number;
  radioHint: string;
  upwardRain: boolean;
  platforms: DreamPlatformSpec[];
  fragments: DreamFragmentSpec[];
  symbol: DreamSymbolSpec;
  echo: DreamEchoSpec;
  encounter: DreamCharacterEncounterSpec;
  /** Choice offered when awakening the portal (influences later dream encounters). */
  choicePrompt: string;
  choices: DreamChoiceOption[];
}

export const DREAM_BLUEPRINTS: Record<string, DreamSequenceBlueprint> = {
  /* =========================================================================
   * FLAGSHIP BENCHMARK — SEASON 1: THE FAMILIAR ROOM (seq_familiar_room)
   * Surreal fractured corridor, tilted bedroom slab, upward rain window,
   * mirror pool, 23:33 flip-clock monolith, Daniel echo & Maren encounter.
   * ========================================================================= */
  seq_familiar_room: {
    sequenceId: 'seq_familiar_room',
    season: 1,
    theme: 'familiar_room',
    era: 1986,
    title: 'Temporal Dream I — The Familiar Room',
    shortTitle: 'The Familiar Room',
    symbolicBadge: 'SYMBOLIC DREAM · NON-CANONICAL',
    introWhisper:
      'Rain falls upward beyond the fractured hallway. Reconstruct the three scattered memories and tune the receiver to 86.6 MHz to align the room.',
    palette: {
      bgHex: 0x070d16,
      fogHex: 0x0d1b29,
      fogDensity: 0.044,
      zenithHex: 0x060b14,
      horizonHex: 0x1e3a4c,
      groundHex: 0x091017,
      keyHex: 0x99cfe2,
      fillHex: 0xe3a85c,
      rimHex: 0x6ec7c9,
      portalHex: 0xeab867,
      fragmentHex: 0x76d6d2,
      mirrorTintHex: 0x102230,
    },
    walkBounds: { minX: -7.4, maxX: 7.4, minZ: -2.1, maxZ: 2.1 },
    spawnPos: [-5.8, 0.3],
    portalPos: [6.4, 0],
    radioTargetMhz: 86.6,
    radioToleranceMhz: 0.35,
    radioHint: 'Seek the carrier where the Mercer kitchen cassette stalled (86.6 MHz).',
    upwardRain: true,
    platforms: [
      { id: 'slab_entry', x: -5.4, z: 0, y: 0, width: 4.4, depth: 4.6, fractureOffset: [0, 0, 0], fractureRotZ: 0, surface: 'timber' },
      { id: 'slab_corridor', x: -1.3, z: 0, y: 0, width: 3.9, depth: 4.2, fractureOffset: [0, -0.34, 0.2], fractureRotZ: -0.06, surface: 'tile' },
      { id: 'slab_bedroom', x: 2.5, z: 0, y: 0, width: 4.0, depth: 4.6, fractureOffset: [0, 0.28, -0.25], fractureRotZ: 0.055, surface: 'timber' },
      { id: 'slab_portal', x: 6.1, z: 0, y: 0, width: 3.4, depth: 4.6, fractureOffset: [0, -0.18, 0], fractureRotZ: -0.03, surface: 'concrete' },
    ],
    fragments: [
      {
        id: 'fr_switch',
        title: 'Brass Switch Memory',
        yearTag: '1986 ?',
        position: [-3.4, 0.9, -0.9],
        linkedEvidenceId: 'ev_866_signal',
        linkedEvidenceLabel: '86.6 FM Carrier Log',
        baseSummary: 'Your left hand reaches for a brass toggle you have never touched in daylight.',
        evidenceSummary: 'Matches the room where the 86.6 FM carrier bled into an unpowered radio.',
        audioCaption: 'Soft brass toggle click echoes in wet air',
      },
      {
        id: 'fr_clock',
        title: 'Frozen 23:33 Plate',
        yearTag: '1986 / 1953',
        position: [0.3, 1.05, 0.85],
        linkedEvidenceId: 'ev_tunnel_log',
        linkedEvidenceLabel: 'Tunnel 04 Timestamp',
        baseSummary: 'A cracked flip-clock card sits stopped thirty-three minutes before midnight.',
        evidenceSummary: 'The stalled 23:33 mark mirrors the discrepancy on the municipal outage sheet.',
        audioCaption: 'Single flip-clock hesitation reverberates',
      },
      {
        id: 'fr_ring',
        title: 'Payphone Warning Note',
        yearTag: 'PRESENT ?',
        position: [3.6, 0.95, -0.75],
        linkedEvidenceId: 'ev_side_payphone',
        linkedEvidenceLabel: 'Mercer Payphone Trace',
        baseSummary: 'Folded wet paper bears one quiet rule: “Don’t answer the second ring.”',
        evidenceSummary: 'Ties back to the disconnected line warning found beside River Road.',
        audioCaption: 'Distant muted brass bell strikes once',
      },
    ],
    symbol: {
      id: 'sym_clock_2333',
      kind: 'clock',
      title: 'The Halted Flip-Clock',
      yearTag: '23:33',
      position: [-1.1, 0.95, -1.65],
      clockText: '23:33',
      summary: 'A symbolic threshold between pre-lock stillness and the 02:12 seam. Time waits for you to listen.',
      cycleEchoSummary: 'The flip-clock displays faint chalk tallies behind the glass—someone stood here before.',
    },
    echo: {
      id: 'echo_daniel_hall',
      archetype: 'daniel',
      year: 1986,
      label: 'Echo of Daniel',
      startPos: [-2.8, 1.15],
      endPos: [3.4, 1.05],
      whisper: '“Rain always goes up right before the radio wakes up. Follow the amber doorway.”',
      cycleEchoWhisper: '“You walked faster down this hall last time. Did the switch feel warmer?”',
    },
    encounter: {
      id: 'enc_maren_room',
      archetype: 'maren',
      year: 1986,
      displayName: 'Maren (Memory Variant)',
      roleLabel: 'Subconscious Projection · 1986',
      position: [4.4, -0.55],
      facingLeft: true,
      expression: 'curiosity',
      greeting: '“This isn’t Daniel’s house—it’s how your mind stitches the clues together before dawn. Listen before you step through.”',
      evidenceLine: {
        evidenceId: 'ev_866_signal',
        text: '“You already caught the 86.6 spike in waking hours. That’s why the floorboards remember it.”',
      },
      secondCycleLine: '“We keep meeting in this hallway, don’t we? Keep one promise quiet when you wake.”',
    },
    choicePrompt: 'Before waking through the aligned doorway, what impression do you carry forward?',
    choices: [
      {
        id: 'trust_signal',
        label: 'Hold onto the 86.6 signal',
        tone: 'Analytical',
        journalSummary: 'Chose to anchor the dream around the radio carrier rather than fear.',
        whisperBack: '“The noise stays clearer when you measure it instead of running.”',
      },
      {
        id: 'remember_voice',
        label: 'Follow the warning: no second ring',
        tone: 'Cautious',
        journalSummary: 'Held back from answering the phantom ring echoed inside the hallway.',
        whisperBack: '“Restraint keeps doors shut until you know what stands behind them.”',
      },
      {
        id: 'face_mirror',
        label: 'Look directly into the dark glass',
        tone: 'Resolute',
        journalSummary: 'Confronted the inverted reflection of the room without looking away.',
        whisperBack: '“Then remember the shape of your own silhouette when the pines darken.”',
      },
    ],
  },

  /* =========================================================================
   * SEASON 2: OVERLAPPING VOICES (seq_overlapping_voices)
   * ========================================================================= */
  seq_overlapping_voices: {
    sequenceId: 'seq_overlapping_voices',
    season: 2,
    theme: 'overlapping_stairwell',
    era: 1953,
    title: 'Temporal Dream II — Overlapping Voices',
    shortTitle: 'Overlapping Voices',
    symbolicBadge: 'SYMBOLIC DREAM · NON-CANONICAL',
    introWhisper:
      'Two decades share one concrete stairwell. Gather the voice fragments and tune the coil seam to 53.3 MHz.',
    palette: {
      bgHex: 0x060b10,
      fogHex: 0x0e2024,
      fogDensity: 0.048,
      zenithHex: 0x050a0e,
      horizonHex: 0x1b3a3e,
      groundHex: 0x091112,
      keyHex: 0x8cc6c8,
      fillHex: 0xdca560,
      rimHex: 0x69ced0,
      portalHex: 0x70d6d1,
      fragmentHex: 0xeab867,
      mirrorTintHex: 0x0d2124,
    },
    walkBounds: { minX: -7.4, maxX: 7.4, minZ: -2.1, maxZ: 2.1 },
    spawnPos: [-5.8, 0],
    portalPos: [6.4, 0],
    radioTargetMhz: 53.3,
    radioToleranceMhz: 0.35,
    radioHint: 'Bridge the 1953 survey hum near 53.3 MHz.',
    upwardRain: false,
    platforms: [
      { id: 'st_entry', x: -5.3, z: 0, y: 0, width: 4.5, depth: 4.6, fractureOffset: [0, 0, 0], fractureRotZ: 0, surface: 'concrete' },
      { id: 'st_mid_a', x: -1.1, z: 0, y: 0, width: 4.1, depth: 4.4, fractureOffset: [0, 0.32, -0.18], fractureRotZ: 0.05, surface: 'concrete' },
      { id: 'st_mid_b', x: 2.6, z: 0, y: 0, width: 3.9, depth: 4.4, fractureOffset: [0, -0.35, 0.22], fractureRotZ: -0.05, surface: 'tile' },
      { id: 'st_exit', x: 6.1, z: 0, y: 0, width: 3.4, depth: 4.6, fractureOffset: [0, 0.16, 0], fractureRotZ: 0.025, surface: 'concrete' },
    ],
    fragments: [
      {
        id: 'fr_emil_ohm',
        title: 'Emil’s Resistance Reading',
        yearTag: '1953',
        position: [-3.2, 1.0, -0.95],
        linkedEvidenceId: 'ev_emil_coil',
        linkedEvidenceLabel: '1920 Copper Coil',
        baseSummary: 'Pencil marks float off a survey pad quoting coil tension in calm cadence.',
        evidenceSummary: 'Echoes the wound-copper windings recorded beneath the Old Mill bore.',
        audioCaption: 'Quiet pencil scratching blends with distant hum',
      },
      {
        id: 'fr_hannah_call',
        title: 'Hannah’s Stairwell Call',
        yearTag: '1986',
        position: [0.5, 1.05, 0.8],
        linkedEvidenceId: 'ev_1953_tape',
        linkedEvidenceLabel: '1953 Magnetic Reel',
        baseSummary: 'A voice calls downward from thirty-three years above the same landing.',
        evidenceSummary: 'Resembles the stray voice print-through captured on the oxide tape reel.',
        audioCaption: 'Muffled voice calls once across hollow concrete',
      },
      {
        id: 'fr_third_boot',
        title: 'The Third Footstep',
        yearTag: '02:12',
        position: [3.5, 0.9, -0.8],
        baseSummary: 'Between the two overlapping recordings, one unseen boot steps back quietly.',
        evidenceSummary: 'Matches the phantom arrival variance noted inside Corridor 04.',
        audioCaption: 'One crisp boot heel recedes softly',
      },
    ],
    symbol: {
      id: 'sym_triring_stairs',
      kind: 'triring',
      title: 'Three-Ring Resonance Sigil',
      yearTag: '1953 · 1986',
      position: [-0.8, 1.05, -1.65],
      summary: 'Three intersecting bronze rings mark cycles that pass through one bore without meeting.',
      cycleEchoSummary: 'The inner ring turns a fraction faster than your last cycle.',
    },
    echo: {
      id: 'echo_hannah_stairs',
      archetype: 'hannah',
      year: 1986,
      label: 'Echo of Hannah',
      startPos: [-2.6, 1.1],
      endPos: [3.3, 1.1],
      whisper: '“Wait—someone else is breathing on the landing right below the hum.”',
      cycleEchoWhisper: '“The two tapes lined up sooner this time. Listen to the silence in the middle.”',
    },
    encounter: {
      id: 'enc_emil_stairs',
      archetype: 'emil',
      year: 1920,
      displayName: 'Emil (Survey Variant)',
      roleLabel: 'Subconscious Projection · 1920',
      position: [4.35, -0.55],
      facingLeft: true,
      expression: 'concern',
      greeting: '“I buried copper to quiet the seam, never to trap voices inside it. Which century are you listening for?”',
      priorChoiceResponse: {
        trust_signal: '“You brought the radio measure from the hallway. Good—fear blurs the dial.”',
        remember_voice: '“I hear you kept your hand off the second ring. Wise.”',
        face_mirror: '“You already looked at your shadow once. Few look twice.”',
      },
      secondCycleLine: '“You brought the smell of ozone from a later crossing. Don’t rush the stairs.”',
    },
    choicePrompt: 'Whose voice do you separate out of the concrete echo?',
    choices: [
      {
        id: 'hear_emil',
        label: 'Trace Emil’s technical cadence',
        tone: 'Methodical',
        journalSummary: 'Focused on Emil’s calm resistance readings beneath the noise.',
        whisperBack: '“Every loop still obeys its own winding.”',
      },
      {
        id: 'hear_hannah',
        label: 'Anchor to Hannah’s plea',
        tone: 'Empathetic',
        journalSummary: 'Held onto the human voice searching down the dark stairwell.',
        whisperBack: '“Remember who you came looking for.”',
      },
      {
        id: 'hear_silence',
        label: 'Listen to the pause between them',
        tone: 'Observer',
        journalSummary: 'Isolated the third quiet breath standing outside both recordings.',
        whisperBack: '“That stillness belongs to the one watching from the bank.”',
      },
    ],
  },

  /* =========================================================================
   * SEASON 2: OBJECTS OUT OF CENTURY (seq_incompatible_decades)
   * ========================================================================= */
  seq_incompatible_decades: {
    sequenceId: 'seq_incompatible_decades',
    season: 2,
    theme: 'archive_gallery',
    era: 2019,
    title: 'Temporal Dream III — Objects Out of Century',
    shortTitle: 'Objects Out of Century',
    symbolicBadge: 'SYMBOLIC DREAM · NON-CANONICAL',
    introWhisper:
      'Four decades share one floating archive table. Gather the out-of-century artifacts and tune the carrier to 33.0 MHz.',
    palette: {
      bgHex: 0x0a0b12,
      fogHex: 0x181c2c,
      fogDensity: 0.042,
      zenithHex: 0x07080f,
      horizonHex: 0x2c3048,
      groundHex: 0x0d0e16,
      keyHex: 0xbacae0,
      fillHex: 0xe6ad60,
      rimHex: 0x7bc2d4,
      portalHex: 0x9b92e6,
      fragmentHex: 0x70d6d1,
      mirrorTintHex: 0x141626,
    },
    walkBounds: { minX: -7.4, maxX: 7.4, minZ: -2.1, maxZ: 2.1 },
    spawnPos: [-5.8, 0],
    portalPos: [6.4, 0],
    radioTargetMhz: 33.0,
    radioToleranceMhz: 0.35,
    radioHint: 'Align the archive pendulum interval near 33.0 MHz.',
    upwardRain: false,
    platforms: [
      { id: 'ar_west', x: -5.4, z: 0, y: 0, width: 4.4, depth: 4.6, fractureOffset: [0, 0, 0], fractureRotZ: 0, surface: 'tile' },
      { id: 'ar_desk_a', x: -1.3, z: 0, y: 0, width: 4.0, depth: 4.4, fractureOffset: [0, -0.3, -0.2], fractureRotZ: -0.045, surface: 'timber' },
      { id: 'ar_desk_b', x: 2.6, z: 0, y: 0, width: 4.0, depth: 4.4, fractureOffset: [0, 0.3, 0.18], fractureRotZ: 0.045, surface: 'timber' },
      { id: 'ar_east', x: 6.1, z: 0, y: 0, width: 3.4, depth: 4.6, fractureOffset: [0, -0.15, 0], fractureRotZ: -0.02, surface: 'tile' },
    ],
    fragments: [
      {
        id: 'fr_ledger_1920',
        title: 'Wax-Sealed 1920 Ledger',
        yearTag: '1920',
        position: [-3.1, 0.95, -0.8],
        baseSummary: 'Fresh chalk dust dusts the wax crest—matching your own thumbprint ridge.',
        evidenceSummary: 'Links the Old Mill entries across three generations of custodians.',
        audioCaption: 'Heavy paper page settles softly',
      },
      {
        id: 'fr_token_1986',
        title: 'Warm 1986 Arcade Token',
        yearTag: '1986',
        position: [0.4, 1.0, 0.9],
        linkedEvidenceId: 'ev_arcade_pcb',
        linkedEvidenceLabel: 'Orbit Arcade PCB',
        baseSummary: 'Brass stamped at Orbit Arcade rests beside Bakelite relays from 1953.',
        evidenceSummary: 'Connects the modified crystal oscillator directly to the carrier rhythm.',
        audioCaption: 'Tiny brass coin chime fades slowly',
      },
      {
        id: 'fr_disc_2019',
        title: 'Cracked 2019 Optical Disc',
        yearTag: '2019',
        position: [3.4, 0.95, -0.85],
        linkedEvidenceId: 'ev_maren_photo',
        linkedEvidenceLabel: 'Survey Plate #14',
        baseSummary: 'A silver-halide reflection flickers inside the cracked polycarbonate ring.',
        evidenceSummary: 'Echoes the untouched 1953/1986 duplicate plates verified in Photo Lab.',
        audioCaption: 'Faint high harmonic glass tick',
      },
    ],
    symbol: {
      id: 'sym_key_archive',
      kind: 'key',
      title: 'The Four-Era Brass Key',
      yearTag: '1920–2019',
      position: [-0.9, 1.0, -1.65],
      summary: 'A single brass ward shaped to fit locks built decades apart.',
      cycleEchoSummary: 'The bow bears tiny notches marking earlier cycles.',
    },
    echo: {
      id: 'echo_lukas_archive',
      archetype: 'lukas',
      year: 1953,
      label: 'Echo of Lukas',
      startPos: [-2.8, 1.1],
      endPos: [3.1, 1.05],
      whisper: '“Stop cataloging by year. File them by resonance instead.”',
      cycleEchoWhisper: '“The margin line in the ledger is already inked this time.”',
    },
    encounter: {
      id: 'enc_maren_2019',
      archetype: 'maren',
      year: 2019,
      displayName: 'Maren (2019 Variant)',
      roleLabel: 'Subconscious Projection · 2019',
      position: [4.35, -0.55],
      facingLeft: true,
      expression: 'grief',
      greeting: '“Wait until you see how heavy these pages grow after thirty-three years. Which record deserves to survive intact?”',
      priorChoiceResponse: {
        hear_emil: '“You still trust the coil measurements—just like I did in the fifties.”',
        hear_hannah: '“You chose a voice over an equation. Never apologize for that.”',
        hear_silence: '“Then you already know who wrote tomorrow’s margin note.”',
      },
      secondCycleLine: '“My hair turned silver between two dreams, didn’t it? Keep writing anyway.”',
    },
    choicePrompt: 'Which record do you seal beneath the banker’s lamp?',
    choices: [
      {
        id: 'seal_truth',
        label: 'Keep the contradictions side by side',
        tone: 'Honest',
        journalSummary: 'Refused to erase conflicting dates across the four decades.',
        whisperBack: '“Truth survives best when nobody polishes the seam away.”',
      },
      {
        id: 'seal_human',
        label: 'Protect the witnesses’ names',
        tone: 'Protective',
        journalSummary: 'Chose to shield ordinary witnesses from the archive’s weight.',
        whisperBack: '“Remember why the case mattered before the numbers arrived.”',
      },
      {
        id: 'seal_margin',
        label: 'Leave a note for the next cycle',
        tone: 'Foresight',
        journalSummary: 'Signed a quiet margin warning using your own slanted hand.',
        whisperBack: '“Then the tallies on the north ridge make sense at last.”',
      },
    ],
  },

  /* =========================================================================
   * SEASON 3: THE PRIOR CYCLE (seq_prior_cycle_hallway)
   * ========================================================================= */
  seq_prior_cycle_hallway: {
    sequenceId: 'seq_prior_cycle_hallway',
    season: 3,
    theme: 'north_ridge_corridor',
    era: 2019,
    title: 'Temporal Dream IV — The Prior Cycle',
    shortTitle: 'The Prior Cycle',
    symbolicBadge: 'SYMBOLIC DREAM · NON-CANONICAL',
    introWhisper:
      'Thirty yards off River Road, you stand where the watcher stood. Gather the ridge fragments and lock 23.3 MHz.',
    palette: {
      bgHex: 0x05090f,
      fogHex: 0x0d1f28,
      fogDensity: 0.046,
      zenithHex: 0x04080e,
      horizonHex: 0x1b3c46,
      groundHex: 0x081014,
      keyHex: 0x9fd0e0,
      fillHex: 0xe3a85c,
      rimHex: 0x6cd3d8,
      portalHex: 0x70d6d1,
      fragmentHex: 0xeab867,
      mirrorTintHex: 0x0c1e26,
    },
    walkBounds: { minX: -7.4, maxX: 7.4, minZ: -2.1, maxZ: 2.1 },
    spawnPos: [-5.8, 0.2],
    portalPos: [6.4, 0],
    radioTargetMhz: 23.3,
    radioToleranceMhz: 0.35,
    radioHint: 'Match the pre-seam stillness marker (23.3 MHz).',
    upwardRain: true,
    platforms: [
      { id: 'nr_bank', x: -5.3, z: 0, y: 0, width: 4.5, depth: 4.6, fractureOffset: [0, 0, 0], fractureRotZ: 0, surface: 'asphalt' },
      { id: 'nr_road_a', x: -1.1, z: 0, y: 0, width: 4.1, depth: 4.4, fractureOffset: [0, -0.34, 0.2], fractureRotZ: -0.05, surface: 'asphalt' },
      { id: 'nr_road_b', x: 2.6, z: 0, y: 0, width: 4.0, depth: 4.6, fractureOffset: [0, 0.28, -0.22], fractureRotZ: 0.05, surface: 'asphalt' },
      { id: 'nr_ridge', x: 6.1, z: 0, y: 0, width: 3.4, depth: 4.6, fractureOffset: [0, -0.18, 0], fractureRotZ: -0.03, surface: 'concrete' },
    ],
    fragments: [
      {
        id: 'fr_ridge_beam',
        title: 'Inverted Headlamp Beam',
        yearTag: '1986 / 2052',
        position: [-3.1, 0.95, -0.85],
        linkedEvidenceId: 'ev_bike_bell',
        linkedEvidenceLabel: 'Daniel’s Brass Bell',
        baseSummary: 'A narrow amber beam freezes in mid-air above wet asphalt gravel.',
        evidenceSummary: 'Illuminates the exact bend where the brass bicycle bell came to rest.',
        audioCaption: 'Wet pine rain pauses in deep quiet',
      },
      {
        id: 'fr_ridge_tallies',
        title: 'Three Chalk Tallies',
        yearTag: '23:33',
        position: [0.4, 1.0, 0.85],
        linkedEvidenceId: 'ev_subject_33',
        linkedEvidenceLabel: 'Subject 33 Note',
        baseSummary: 'Three quiet strokes mark the passes it took to reach 02:12 awake.',
        evidenceSummary: 'Matches the handwriting pressure on the slip beneath your HQ folder.',
        audioCaption: 'Reversed brass note trails into fog',
      },
      {
        id: 'fr_ridge_gloves',
        title: 'The Unspoken Warning',
        yearTag: 'PRESENT',
        position: [3.5, 0.95, -0.75],
        linkedEvidenceId: 'ev_null_memory',
        linkedEvidenceLabel: 'Null Memory Record',
        baseSummary: 'You finally recognize why the watcher stayed quiet beside the wet pines.',
        evidenceSummary: 'Interfering too early severed the only chain reaching Daniel.',
        audioCaption: 'Soft static resolves into steady rain',
      },
    ],
    symbol: {
      id: 'sym_doorway_0212',
      kind: 'doorway',
      title: 'The River Road Threshold',
      yearTag: '02:12',
      position: [-0.9, 1.05, -1.65],
      clockText: '02:12',
      summary: 'A floating brass doorframe standing open above mirrored asphalt—waking choice ahead.',
      cycleEchoSummary: 'Light spills through the seam exactly as it did on your first night.',
    },
    echo: {
      id: 'echo_voss_1953',
      archetype: 'voss',
      year: 1953,
      label: 'Echo of Voss (1953)',
      startPos: [-2.6, 1.15],
      endPos: [3.2, 1.1],
      whisper: '“Check the shoulder, keep your beam low, and stop pretending ghosts hold watches.”',
      cycleEchoWhisper: '“Even in a younger coat, I knew you wouldn’t close the file.”',
    },
    encounter: {
      id: 'enc_operator_ridge',
      archetype: 'operator',
      year: 2019,
      displayName: 'The Operator',
      roleLabel: 'Temporal Manifestation',
      position: [4.35, -0.55],
      facingLeft: true,
      expression: 'temporal_disorientation',
      greeting: '“Now you know how cold the mist feels from thirty yards back. Step through awake at 02:12.”',
      priorChoiceResponse: {
        seal_truth: '“Contradictions held intact keep the seam legible.”',
        seal_human: '“You remembered the people beneath the dates.”',
        seal_margin: '“And now you recognize your own pen pressure.”',
      },
      secondCycleLine: '“Arrival variance nearly zero. Free will remains yours.”',
    },
    choicePrompt: 'As the mist breaks into waking rain, what stance do you take toward 02:12?',
    choices: [
      {
        id: 'wake_break',
        label: 'Walk forward to break the loop',
        tone: 'Defiant',
        journalSummary: 'Woke resolved to interrupt the repeating sequence at 02:12.',
        whisperBack: '“Then hold the lamp steady when the streetlamps drop.”',
      },
      {
        id: 'wake_witness',
        label: 'Keep watch without forcing fate',
        tone: 'Measured',
        journalSummary: 'Chose patient observation over premature interference.',
        whisperBack: '“Patience kept the trail intact through three cycles.”',
      },
      {
        id: 'wake_accept',
        label: 'Carry the memory, forgive the echo',
        tone: 'Lucid',
        journalSummary: 'Accepted the prior-cycle echo as a quieter version of oneself.',
        whisperBack: '“Go on. River Road is waiting.”',
      },
    ],
  },
};

export function getDreamBlueprint(sequenceId: string): DreamSequenceBlueprint {
  return DREAM_BLUEPRINTS[sequenceId] ?? DREAM_BLUEPRINTS.seq_familiar_room;
}
