import type {
  CharacterEmotionalState,
  CharacterMetricDelta,
  MemoryTag,
  SignalOsAppId,
  SignalOsClearance,
  SignalOsResolvedTheme,
  YearKey,
} from '../types/game';

/* ========================= OS THEMES ========================= */
export interface SignalOsThemeMeta {
  id: SignalOsResolvedTheme;
  name: string;
  eraLabel: string;
  buildTag: string;
  tagline: string;
  accentHex: string;
  accentSoft: string;
  secondaryHex: string;
  bgDesktop: string;
  bgWindow: string;
  bgPanel: string;
  borderHex: string;
  textPrimary: string;
  textMuted: string;
  desktopGridTint: string;
  bootBanner: string;
}

export const SIGNAL_OS_THEMES: Record<SignalOsResolvedTheme, SignalOsThemeMeta> = {
  '1986_classic': {
    id: '1986_classic',
    name: 'SignalOS Classic',
    eraLabel: '1986 ANALOG WORKSTATION',
    buildTag: 'SOS-2.0 / REV 1986.11',
    tagline: 'Amber phosphor relay terminal · Blackwood Municipal Station',
    accentHex: '#eab867',
    accentSoft: 'rgba(234, 184, 103, 0.14)',
    secondaryHex: '#6bc2be',
    bgDesktop: '#080705',
    bgWindow: '#0d0c09',
    bgPanel: '#13110c',
    borderHex: '#33291b',
    textPrimary: '#f5ebd6',
    textMuted: '#a89a82',
    desktopGridTint: 'rgba(234, 184, 103, 0.055)',
    bootBanner: 'BLACKWOOD SIGNAL RESEARCH // ANALOG RELAY KERNEL 1986',
  },
  '2019_archive': {
    id: '2019_archive',
    name: 'SignalOS Archive',
    eraLabel: '2019 DIGITISED REPOSITORY',
    buildTag: 'SOS-2.4 / ARCHIVE-2019',
    tagline: 'Teal monochrome optical vault · Decommissioned Relay Cluster',
    accentHex: '#6ecbc7',
    accentSoft: 'rgba(110, 203, 199, 0.14)',
    secondaryHex: '#eab867',
    bgDesktop: '#05090d',
    bgWindow: '#091017',
    bgPanel: '#0d1620',
    borderHex: '#1f3342',
    textPrimary: '#e4f2f4',
    textMuted: '#88a4b2',
    desktopGridTint: 'rgba(110, 203, 199, 0.055)',
    bootBanner: 'BLACKWOOD DIGITAL ARCHIVE // OPTICAL MIRROR KERNEL 2019',
  },
  '2052_recovery': {
    id: '2052_recovery',
    name: 'SignalOS Recovery',
    eraLabel: '2052 EMERGENCY RECONSTRUCTION',
    buildTag: 'SOS-SAFE / ECHO-2052 [DAMAGED]',
    tagline: 'Fallback seam kernel attempting sector reconstruction',
    accentHex: '#e38d66',
    accentSoft: 'rgba(227, 141, 102, 0.15)',
    secondaryHex: '#94cfcb',
    bgDesktop: '#090606',
    bgWindow: '#120b0a',
    bgPanel: '#19100e',
    borderHex: '#3f2620',
    textPrimary: '#f4e4dc',
    textMuted: '#b09186',
    desktopGridTint: 'rgba(227, 141, 102, 0.06)',
    bootBanner: '!! SAFE-MODE KERNEL 2052 // 33-YEAR CHECKSUM DRIFT DETECTED !!',
  },
};

/* ========================= CLEARANCE LEVELS ========================= */
export const CLEARANCE_ORDER: SignalOsClearance[] = [
  'guest',
  'research',
  'investigator',
  'operator',
  'admin',
  'classified',
];

export const CLEARANCE_META: Record<
  SignalOsClearance,
  { rank: number; label: string; code: string; desc: string; unlockHint: string }
> = {
  guest: {
    rank: 0,
    label: 'Guest',
    code: 'LVL-0',
    desc: 'Public municipal notices, system status, basic signal monitoring.',
    unlockHint: 'Default local console access.',
  },
  research: {
    rank: 1,
    label: 'Research Assistant',
    code: 'LVL-1',
    desc: 'Historical logs, open correspondence, audio & photo inspection tools.',
    unlockHint: 'Discover 2+ evidence clues or reach Episode S1 E2.',
  },
  investigator: {
    rank: 2,
    label: 'Investigator',
    code: 'LVL-2',
    desc: 'Police incident reports, personnel profiles, surveillance archives.',
    unlockHint: 'Discover 5+ clues, reach S1 E4, or enter key 0212-IRON.',
  },
  operator: {
    rank: 3,
    label: 'Operator',
    code: 'LVL-3',
    desc: 'Tunnel 04 telemetry, restricted bunker files, network relay routing.',
    unlockHint: 'Hold Tunnel Badge, confirm 2+ theories, reach S2 E2, or enter key WARDEN-33.',
  },
  admin: {
    rank: 4,
    label: 'Administrator',
    code: 'LVL-4',
    desc: 'Cross-era temporal logs, quarantined cores, hidden Cabinet 06 notes.',
    unlockHint: 'Reach Season 3, unlock an arcade secret, or enter key ZERO-BEAT.',
  },
  classified: {
    rank: 5,
    label: 'Classified // Origin',
    code: 'LVL-5',
    desc: 'Unredacted Origin Coil dossiers, Ghost Node 000, cycle anomalies.',
    unlockHint: 'Confirm 4+ theories, reach S3 E4, unlock an ending, or enter key ORIGIN-1920.',
  },
};

/** Fictional in-world clearance tokens discoverable strictly through gameplay documents */
export const FICTIONAL_AUTH_CODES: Record<
  string,
  { grants: SignalOsClearance; label: string; sourceHint: string }
> = {
  '0212-IRON': {
    grants: 'investigator',
    label: 'Municipal Dispatch Key (1986)',
    sourceHint: 'Referenced in SYSTEM/README_SHIFT.txt',
  },
  'WARDEN-33': {
    grants: 'operator',
    label: 'Warden Protocol Relay Token',
    sourceHint: 'Referenced in RESEARCH/tunnel04_bore.log',
  },
  'ZERO-BEAT': {
    grants: 'admin',
    label: 'Zero-Beat Phase Calibration Key',
    sourceHint: 'Referenced in reversed magnetic cassette intercepts',
  },
  'ORIGIN-1920': {
    grants: 'classified',
    label: 'Old Mill Coil Ledger Seal',
    sourceHint: 'Referenced in Emil Vance 1920 recovery record',
  },
};

/* ========================= APP REGISTRY ========================= */
export interface SignalOsAppDef {
  id: SignalOsAppId;
  title: string;
  shortLabel: string;
  category: 'CORE' | 'FORENSICS' | 'NETWORK' | 'SYSTEM';
  description: string;
  defaultW: number;
  defaultH: number;
  shortcut: string;
}

export const SIGNAL_OS_APPS: SignalOsAppDef[] = [
  {
    id: 'files',
    title: 'File Explorer',
    shortLabel: 'Files',
    category: 'CORE',
    description: 'Browse virtual SIGNAL_OS directories, hidden folders & metadata',
    defaultW: 820,
    defaultH: 520,
    shortcut: 'Alt+1',
  },
  {
    id: 'archives',
    title: 'Classified Archives',
    shortLabel: 'Archives',
    category: 'CORE',
    description: 'Search historical reports, redactions & pin verified evidence',
    defaultW: 800,
    defaultH: 520,
    shortcut: 'Alt+2',
  },
  {
    id: 'messages',
    title: 'GhostMail Relay',
    shortLabel: 'Messages',
    category: 'CORE',
    description: 'Character transmissions, drafts, attachments & dynamic replies',
    defaultW: 820,
    defaultH: 520,
    shortcut: 'Alt+3',
  },
  {
    id: 'terminal',
    title: 'Terminal 2.0',
    shortLabel: 'Terminal',
    category: 'CORE',
    description: 'Interactive command line with autocomplete, aliases & intercepts',
    defaultW: 760,
    defaultH: 480,
    shortcut: 'Alt+4',
  },
  {
    id: 'audio',
    title: 'Audio Forensics Lab',
    shortLabel: 'Audio Lab',
    category: 'FORENSICS',
    description: 'Waveform analysis, reverse playback, band filters & transcripts',
    defaultW: 820,
    defaultH: 530,
    shortcut: 'Alt+5',
  },
  {
    id: 'photo',
    title: 'Photo Forensics Lab',
    shortLabel: 'Photo Lab',
    category: 'FORENSICS',
    description: 'Multi-era comparison, overlay opacity, zoom & anomaly markers',
    defaultW: 860,
    defaultH: 560,
    shortcut: 'Alt+6',
  },
  {
    id: 'scanner',
    title: 'Temporal Signal Scanner',
    shortLabel: 'Scanner',
    category: 'NETWORK',
    description: 'Tune 85.0–92.0 FM spectrum, lock 86.6 FM & record stray echoes',
    defaultW: 780,
    defaultH: 510,
    shortcut: 'Alt+7',
  },
  {
    id: 'network',
    title: 'Ghost Network Map',
    shortLabel: 'Network',
    category: 'NETWORK',
    description: 'Inspect connected Blackwood terminals & mysterious Ghost Nodes',
    defaultW: 840,
    defaultH: 540,
    shortcut: 'Alt+8',
  },
  {
    id: 'recovery',
    title: 'File Recovery Utility',
    shortLabel: 'Recovery',
    category: 'FORENSICS',
    description: 'Reassemble corrupted text, timestamps, parity blocks & frames',
    defaultW: 780,
    defaultH: 520,
    shortcut: 'Alt+9',
  },
  {
    id: 'surveillance',
    title: 'Surveillance Centre',
    shortLabel: 'CCTV',
    category: 'NETWORK',
    description: 'Archived camera feeds, missing-second jumps & frame comparison',
    defaultW: 840,
    defaultH: 540,
    shortcut: 'Alt+0',
  },
  {
    id: 'personnel',
    title: 'Personnel Database',
    shortLabel: 'Personnel',
    category: 'CORE',
    description: 'Searchable character dossiers integrated with relationship memory',
    defaultW: 800,
    defaultH: 520,
    shortcut: 'Alt+P',
  },
  {
    id: 'timelog',
    title: 'Temporal Logbook',
    shortLabel: 'TimeLog',
    category: 'SYSTEM',
    description: 'Cross-reference conflicting dates, sources & 33-year anomalies',
    defaultW: 800,
    defaultH: 520,
    shortcut: 'Alt+T',
  },
  {
    id: 'settings',
    title: 'SignalOS Settings',
    shortLabel: 'Settings',
    category: 'SYSTEM',
    description: 'Era theme, CRT controls, contrast, sound, boot & accessibility',
    defaultW: 640,
    defaultH: 480,
    shortcut: 'Alt+S',
  },
];

/* ========================= VIRTUAL FILE SYSTEM ========================= */
export const VFS_DIRECTORIES = [
  '/SIGNAL_OS',
  '/SIGNAL_OS/SYSTEM',
  '/SIGNAL_OS/USERS',
  '/SIGNAL_OS/ARCHIVES',
  '/SIGNAL_OS/PERSONNEL',
  '/SIGNAL_OS/TRANSMISSIONS',
  '/SIGNAL_OS/RESEARCH',
  '/SIGNAL_OS/SURVEILLANCE',
  '/SIGNAL_OS/TEMPORAL_LOGS',
  '/SIGNAL_OS/CLASSIFIED',
  '/SIGNAL_OS/RECOVERED',
  '/SIGNAL_OS/QUARANTINE',
  '/SIGNAL_OS/.ECHO_000',
] as const;

export type VfsDirectory = (typeof VFS_DIRECTORIES)[number];

export interface VirtualFileDef {
  id: string;
  dir: VfsDirectory;
  name: string;
  ext: 'TXT' | 'LOG' | 'DOC' | 'MEM' | 'IMG' | 'AUD' | 'KEY' | 'DAT';
  category: 'SYSTEM' | 'REPORT' | 'CORRESPONDENCE' | 'RESEARCH' | 'AUDIO' | 'PHOTO' | 'CLASSIFIED' | 'ANOMALY';
  sizeKb: number;
  created: string;
  modified: string;
  author: string;
  year: YearKey | 2052;
  clearance: SignalOsClearance;
  minEpisodeIndex?: number;
  requiresRecoveryId?: string;
  requiresSecondCycle?: boolean;
  requiresArcadeSecret?: boolean;
  hidden?: boolean;
  initiallyDeleted?: boolean;
  redacted?: boolean;
  redactedHint?: string;
  conflictingTimestamp?: string;
  linkedEvidenceId?: string;
  linkedPersonId?: string;
  linkedTimelineId?: string;
  previewImage?: string;
  metadataNote: string;
  content: string;
  unredactedSnippet?: string;
}

export const SIGNAL_OS_FILES: VirtualFileDef[] = [
  // SYSTEM
  {
    id: 'vf_readme_shift',
    dir: '/SIGNAL_OS/SYSTEM',
    name: 'README_SHIFT.txt',
    ext: 'TXT',
    category: 'SYSTEM',
    sizeKb: 4,
    created: '1986-10-14 08:12',
    modified: '1986-11-06 23:05',
    author: 'SYSOP // H. KELLER',
    year: 1986,
    clearance: 'guest',
    metadataNote: 'Local workstation notice. Margin stamp: "Check clock drift before midnight."',
    content:
      'BLACKWOOD MUNICIPAL RELAY WORKSTATION — SHIFT BRIEF\n' +
      '---------------------------------------------------\n' +
      '1. Do not power down Carrier Monitor 86.6 MHz during storm warnings.\n' +
      '2. Clock synchronization drifts +00:00:33 every November. Log discrepancy in TimeLog.\n' +
      '3. Night dispatch officers requiring LVL-2 archive access may authenticate using the fictional station shift token: 0212-IRON.\n' +
      '4. Report any unsolicited messages from node GHOST-000 immediately.\n\n' +
      'DEV NOTE [1986-11-01]: If Cabinet 06 across the street drops coin voltage again, inspect its rear transformer—it shares conduit B4 with this room.',
  },
  {
    id: 'vf_kernel_diag',
    dir: '/SIGNAL_OS/SYSTEM',
    name: 'kernel_checksum.log',
    ext: 'LOG',
    category: 'SYSTEM',
    sizeKb: 12,
    created: '1986-11-06 00:01',
    modified: '1986-11-06 23:41',
    author: 'BOOTROM v2.0',
    year: 1986,
    clearance: 'guest',
    conflictingTimestamp: 'RTC shadow register stamped 2019-11-06 02:12:00',
    metadataNote: 'Hidden sector comment: "WHO TURNED THE COIL ON AT 02:12?"',
    content:
      'BOOT VERIFICATION // BLACKWOOD-TERM-04\n' +
      '  RAM TEST .............. 640K OK\n' +
      '  MAGNETIC TAPE BUS ..... MOUNTED (2 UNITS)\n' +
      '  IRON-VEIN LOOP SENSOR . WARN: STANDING WAVE 86.60 MHz\n' +
      '  SHADOW CLOCK OFFSET ... +12,053 DAYS (33 YEARS)\n' +
      '  STATUS: OPERATING NORMALLY — IGNORE PHANTOM INTERRUPT 0x33.',
  },
  {
    id: 'vf_dev_memo',
    dir: '/SIGNAL_OS/SYSTEM',
    name: 'old_sysop_note.mem',
    ext: 'MEM',
    category: 'SYSTEM',
    sizeKb: 2,
    created: '1985-04-19 17:44',
    modified: '1985-04-19 17:44',
    author: 'A. BRENNER (CONTRACTOR)',
    year: 1986,
    clearance: 'research',
    initiallyDeleted: true,
    metadataNote: 'Recovered from unlinked FAT sector. Easter egg — developer contractor log.',
    content:
      'Before my contract ends: whoever wired Orbit Arcade into the municipal conduit had a sense of humor. ' +
      'Running "cabinet 06" in the terminal pulls a test diagnostic from the arcade basement fuse box. ' +
      'Also stop deleting /SIGNAL_OS/.ECHO_000 — it just comes back the next morning.',
  },

  // USERS
  {
    id: 'vf_user_roster',
    dir: '/SIGNAL_OS/USERS',
    name: 'active_accounts.txt',
    ext: 'TXT',
    category: 'SYSTEM',
    sizeKb: 6,
    created: '1986-09-01 09:00',
    modified: '1986-11-06 23:33',
    author: 'ACCESSCTL',
    year: 1986,
    clearance: 'research',
    conflictingTimestamp: 'Last login for INVESTIGATOR_OLD recorded before workstation manufacture.',
    metadataNote: 'Note the phantom entry with UID 0000.',
    content:
      'UID   HANDLE            ROLE                 CLEARANCE   LAST SEEN\n' +
      '0001  mkeller           Municipal Archivist  LVL-3       1986-11-06 21:18\n' +
      '0002  hvoss             Inspector, BPD       LVL-2       1986-11-06 22:47\n' +
      '0003  hmercer           Signal Tech (Temp)   LVL-2       1986-11-05 01:09\n' +
      '0004  dlind             Youth Volunteer      LVL-0       1986-11-04 16:30\n' +
      '0009  operator          [UNLISTED]           LVL-5       2019-11-06 02:12\n' +
      '0000  investigator_old  [STALE HANDLE]       LVL-4       1953-11-07 02:12',
  },
  {
    id: 'vf_maren_draft',
    dir: '/SIGNAL_OS/USERS',
    name: 'mkeller_notes.txt',
    ext: 'TXT',
    category: 'CORRESPONDENCE',
    sizeKb: 7,
    created: '1986-11-03 22:14',
    modified: '1986-11-06 19:50',
    author: 'Maren Keller',
    year: 1986,
    clearance: 'investigator',
    linkedPersonId: 'maren',
    linkedEvidenceId: 'ev_maren_photo',
    metadataNote: 'Saved locally without archive indexing.',
    content:
      'Personal reminder — do NOT file with Inspector Voss:\n\n' +
      'The November barometric curve matches 1953 to the second decimal. If Daniel walks River Road with that portable tuner tonight, tell him to keep off 86.6 FM.\n' +
      'Missing box from sub-level shelf 4B: the 1953 excavation portrait proof. I thought I sealed it thirty-three years ago.',
  },

  // ARCHIVES
  {
    id: 'vf_missing_daniel',
    dir: '/SIGNAL_OS/ARCHIVES',
    name: 'BPD_86_1106_LIND.doc',
    ext: 'DOC',
    category: 'REPORT',
    sizeKb: 14,
    created: '1986-11-07 03:18',
    modified: '1986-11-07 06:04',
    author: 'Insp. H. Voss',
    year: 1986,
    clearance: 'guest',
    linkedPersonId: 'daniel',
    linkedEvidenceId: 'ev_bike_bell',
    linkedTimelineId: 'tl_1986_vanish',
    metadataNote: 'Case #86-1106. Officer note: "Bicycle bell brass still warm despite 38°F rain."',
    content:
      'BLACKWOOD POLICE DEPARTMENT — MISSING PERSON INITIAL REPORT\n' +
      'CASE ID: BPD-86-1106 · STATUS: OPEN\n' +
      'SUBJECT: Lind, Daniel (Age 17) · LAST SEEN: River Road crossing, ~23:40\n\n' +
      'SUMMARY: Bicycle recovered upright against milepost 4 near culvert. Bent brass bell detached 1.8m east of shoulder. Pocket radio absent from handlebar clip. No vehicle skid marks observed.\n' +
      'DISPATCH NOTE: Watch officer heard brief 86.6 FM static override across patrol handset at 02:12.',
  },
  {
    id: 'vf_gazette_1953',
    dir: '/SIGNAL_OS/ARCHIVES',
    name: 'blackwood_gazette_1953.txt',
    ext: 'TXT',
    category: 'REPORT',
    sizeKb: 11,
    created: '1953-11-09 10:00',
    modified: '1986-03-11 14:22',
    author: 'OCR Archive Scan',
    year: 1953,
    clearance: 'research',
    linkedEvidenceId: 'ev_power_surge',
    linkedTimelineId: 'tl_1953_excavation',
    metadataNote: 'Transcribed from microfilm roll #1953-B, page 3 column 2.',
    content:
      'THE BLACKWOOD GAZETTE — MONDAY, NOVEMBER 9, 1953\n' +
      'HEADLINE: "SUBSTATION BLACKOUT HALTS QUARRY BORE FOR THIRD NIGHT"\n\n' +
      'Residents along Maple Lane reported household lamps flaring bright amber at 2:12 a.m. Saturday before plunging the valley into darkness for ninety seconds. ' +
      'Municipal engineers blamed wet iron-ore seams behind Bulkhead 04.\n' +
      'Separately, County Clinic officials declined comment regarding an unidentified youth admitted overnight from the east timber line.',
  },
  {
    id: 'vf_gazette_1920',
    dir: '/SIGNAL_OS/ARCHIVES',
    name: 'chronicle_1920_mill.txt',
    ext: 'TXT',
    category: 'REPORT',
    sizeKb: 9,
    created: '1920-11-12 09:00',
    modified: '1986-03-11 14:40',
    author: 'OCR Archive Scan',
    year: 1920,
    clearance: 'investigator',
    minEpisodeIndex: 3,
    linkedPersonId: 'emil',
    linkedEvidenceId: 'ev_emil_coil',
    linkedTimelineId: 'tl_1920_coil',
    metadataNote: 'Hand-typed microfilm transcription. Water stain over lower paragraph.',
    content:
      'VALLEY CHRONICLE — NOVEMBER 12, 1920\n' +
      'HEADLINE: "LIGHTNING WITHOUT CLOUDS SEEN ABOVE OLD VANCE MILL"\n\n' +
      'Watchmen near the dry creek bed witnessed pale blue arcs ringing the mill chimney shortly after two o’clock Sunday morning, accompanied by a ringing bell tone audible half a mile downwind. ' +
      'Clockmaker Emil Vance refused visitors at the door, stating his experimental telegraph coil had been dismantled.',
  },
  {
    id: 'vf_clinic_1953',
    dir: '/SIGNAL_OS/ARCHIVES',
    name: 'ward_c_intake_33.doc',
    ext: 'DOC',
    category: 'CLASSIFIED',
    sizeKb: 16,
    created: '1953-11-07 04:55',
    modified: '1979-11-04 20:15',
    author: 'Dr. R. Halvorsen',
    year: 1953,
    clearance: 'operator',
    minEpisodeIndex: 4,
    redacted: true,
    redactedHint: 'Modified 26 years later by Insp. H. Voss. Confirm Subject 33 evidence to verify full line.',
    linkedEvidenceId: 'ev_subject_33',
    linkedTimelineId: 'tl_1953_subject33',
    metadataNote: 'Audit trail shows attachment removed 1979-11-04.',
    content:
      'COUNTY CLINIC — WARD C INTAKE RECORD #0033\n' +
      'ADMITTED: 1953-11-07 04:40 · CONDITION: Exhaustion, ozone burn on left forearm.\n' +
      'PERSONAL EFFECTS: Torn nylon windbreaker [FABRIC UNIDENTIFIED], brass key blank stamped "02:12".\n' +
      'DENTAL NOTE: [██████████████████████████████████████]\n' +
      'REPEATED PHRASE: "Don’t answer the second ring. Eighty-six point six."',
    unredactedSnippet:
      'UNREDACTED LINE: Upper molar restored with synthetic light-cured resin composite (no known 1953 supplier; commercial polymer est. 1979+).',
  },

  // PERSONNEL
  {
    id: 'vf_pers_voss',
    dir: '/SIGNAL_OS/PERSONNEL',
    name: 'VOSS_H_file.doc',
    ext: 'DOC',
    category: 'REPORT',
    sizeKb: 10,
    created: '1978-06-15 11:00',
    modified: '1986-10-20 15:10',
    author: 'Municipal HR',
    year: 1986,
    clearance: 'investigator',
    linkedPersonId: 'voss',
    previewImage: '/src/assets/images/portrait_inspector_voss_1796639695584.jpg',
    metadataNote: '1979 disciplinary review moved to off-site vault.',
    content:
      'NAME: Voss, Heinrich · BADGE: #114 · RANK: Inspector\n' +
      'TENURE: 1972–PRESENT (Blackwood Precinct)\n' +
      'NOTES: Commended for methodical evidence logging. One formal request logged in Nov 1979 to re-open sealed 1953 County Clinic folder #33 (denied by town council).',
  },
  {
    id: 'vf_pers_maren',
    dir: '/SIGNAL_OS/PERSONNEL',
    name: 'KELLER_M_file.doc',
    ext: 'DOC',
    category: 'REPORT',
    sizeKb: 11,
    created: '1974-02-04 09:30',
    modified: '1986-11-01 09:30',
    author: 'Municipal HR',
    year: 1986,
    clearance: 'investigator',
    linkedPersonId: 'maren',
    conflictingTimestamp: 'Library key signature card on file from 1953 matches handwriting 99.1%.',
    previewImage: '/src/assets/images/portrait_maren_keller_1796639691590.jpg',
    metadataNote: 'Birth certificate field left blank during 1974 digitization.',
    content:
      'NAME: Keller, Maren · DEPT: Municipal Records & Sub-Archive\n' +
      'KEY ACCESS: Reading Room, Microfilm Vault, Tunnel 04 Utility Gate\n' +
      'NOTES: Catalogued the entire 1920–1980 utility ledger collection solo. Declined transfer to county headquarters three times.',
  },
  {
    id: 'vf_pers_hannah',
    dir: '/SIGNAL_OS/PERSONNEL',
    name: 'MERCER_H_file.doc',
    ext: 'DOC',
    category: 'REPORT',
    sizeKb: 9,
    created: '1986-05-12 13:20',
    modified: '1986-11-02 18:02',
    author: 'Blackwood Power & Arcade Guild',
    year: 1986,
    clearance: 'research',
    linkedPersonId: 'hannah',
    previewImage: '/src/assets/images/portrait_hannah_mercer_1796639696663.jpg',
    metadataNote: 'Soldered custom oscillator shields for Orbit Arcade cabinets.',
    content:
      'NAME: Mercer, Hannah · ROLE: Part-time Electronics Technician & Radio Enthusiast\n' +
      'EMPLOYER: Orbit Arcade (maintenance) / Temp relay technician\n' +
      'NOTES: Filed two repair tickets complaining that Cabinet 06 and an unplugged cabinet in the rear alcove emit faint 86.6 MHz leakage whenever the substation spikes.',
  },
  {
    id: 'vf_pers_directory_1953',
    dir: '/SIGNAL_OS/PERSONNEL',
    name: 'survey_crew_1953.txt',
    ext: 'TXT',
    category: 'REPORT',
    sizeKb: 8,
    created: '1953-10-01 07:00',
    modified: '1953-11-15 16:40',
    author: 'Foreman K. Lindholm',
    year: 1953,
    clearance: 'operator',
    minEpisodeIndex: 2,
    metadataNote: 'Easter egg: historical excavation roster containing hidden initials.',
    content:
      'TUNNEL 04 DEEP SURVEY ROSTER — AUTUMN 1953\n' +
      '  - K. Lindholm (Foreman) — resigned Nov 14, 1953\n' +
      '  - E. Vance Jr. (Acoustic Wireman) — transferred west\n' +
      '  - R. Halvorsen (Site Physician)\n' +
      '  - O. Richter (Night Watch — reported knocking from sealed north face)\n' +
      '  - [VISITOR PASS #09 — "M.K."] — signed in 01:45, NO SIGN-OUT RECORDED',
  },

  // TRANSMISSIONS
  {
    id: 'vf_tx_866_raw',
    dir: '/SIGNAL_OS/TRANSMISSIONS',
    name: 'carrier_866_nov06.aud',
    ext: 'AUD',
    category: 'AUDIO',
    sizeKb: 48,
    created: '1986-11-06 23:41',
    modified: '1986-11-06 23:41',
    author: 'AUTO-SQUELCH MONITOR',
    year: 1986,
    clearance: 'guest',
    linkedEvidenceId: 'ev_866_signal',
    linkedTimelineId: 'tl_1986_signal',
    metadataNote: 'Open Audio Forensics Lab to scrub or reverse this carrier dump.',
    content:
      '[AUDIO HEADER // 86.60 MHz · MONO · 1986-11-06 23:41:12]\n' +
      'PEAK MODULATION: -3.2 dB · ECHO OFFSET: 02:12 · PHASE: INVERTED\n\n' +
      'AUTO-TRANSCRIPT (PARTIAL):\n' +
      '00:02  [steady rain, metal bicycle chain click]\n' +
      '00:07  "...is anyone on eighty-six six? The trees stopped moving..."\n' +
      '00:14  [low three-tone chime: 330Hz / 660Hz / 990Hz]\n' +
      '00:19  "Hold the line, Daniel. Don’t cross before 02:12."',
  },
  {
    id: 'vf_tx_1953_bulkhead',
    dir: '/SIGNAL_OS/TRANSMISSIONS',
    name: 'bulkhead04_reel.aud',
    ext: 'AUD',
    category: 'AUDIO',
    sizeKb: 64,
    created: '1953-11-07 02:12',
    modified: '1953-11-07 02:15',
    author: 'Survey Recorder #2',
    year: 1953,
    clearance: 'research',
    linkedEvidenceId: 'ev_1953_tape',
    metadataNote: 'Contains 1.8 seconds of voice resonance beneath mechanical hum.',
    content:
      '[AUDIO HEADER // 1953 WIRE-TO-TAPE TRANSFER]\n' +
      'DURATION: 00:44 · SPEED: 7.5 IPS\n\n' +
      'SUMMARY: Three rhythmic knocks from behind four feet of poured concrete. ' +
      'Temperature gauge logged 78°F against surrounding 46°F granite. ' +
      'Recommended action: inspect LOW & VOICE bands inside Audio Forensics Lab.',
  },
  {
    id: 'vf_tx_operator_burst',
    dir: '/SIGNAL_OS/TRANSMISSIONS',
    name: 'unlisted_0212_burst.log',
    ext: 'LOG',
    category: 'ANOMALY',
    sizeKb: 15,
    created: '2019-11-06 02:12',
    modified: '1986-11-06 23:55',
    author: 'UNKNOWN [NODE-033]',
    year: 2019,
    clearance: 'operator',
    minEpisodeIndex: 3,
    conflictingTimestamp: 'Creation date is 33 years AFTER modification date.',
    linkedEvidenceId: 'ev_operator_voice',
    linkedPersonId: 'operator',
    metadataNote: 'Voiceprint matches a slightly older cadence of local relay tests.',
    content:
      'PACKET CAPTURE // CARRIER 86.60 MHz SUB-BAND\n' +
      'ORIGIN: RELAY-2019-BUNKER → DEST: BLACKWOOD-1986\n' +
      'PAYLOAD: "You only remember the loops where you picked up the receiver. Stop blaming Voss for tearing out page 4—ask who left the photo on your desk."',
  },

  // RESEARCH
  {
    id: 'vf_res_tunnel_bore',
    dir: '/SIGNAL_OS/RESEARCH',
    name: 'tunnel04_bore.log',
    ext: 'LOG',
    category: 'RESEARCH',
    sizeKb: 22,
    created: '1953-10-29 14:15',
    modified: '1953-11-08 06:00',
    author: 'Dr. M. Keller / Survey',
    year: 1953,
    clearance: 'investigator',
    linkedEvidenceId: 'ev_tunnel_log',
    metadataNote: 'Contains LVL-3 Warden Protocol relay token.',
    content:
      'GEOMAGNETIC BORE REPORT — TUNNEL 04\n' +
      '-----------------------------------\n' +
      'At depth 42m, compass needles spin continuously toward the Old Mill foundation (bearing 033°). ' +
      'Magnetite concentration forms a natural toroidal cavity resonant at 86.60 MHz.\n' +
      'Three triangular survey notches carved into the basalt arch do NOT match our crew’s chisel profiles—mineral patina estimates age between 33 and 66 years.\n\n' +
      'RELAY OVERRIDE TOKEN (LVL-3 OPERATOR): WARDEN-33',
  },
  {
    id: 'vf_res_tri_marks',
    dir: '/SIGNAL_OS/RESEARCH',
    name: 'tri_knot_geometry.txt',
    ext: 'TXT',
    category: 'RESEARCH',
    sizeKb: 13,
    created: '1986-08-19 20:05',
    modified: '1986-11-05 22:11',
    author: 'Maren Keller',
    year: 1986,
    clearance: 'research',
    linkedEvidenceId: 'ev_tri_marks',
    metadataNote: 'Compare against Orbit Arcade Cabinet 09 hidden glyphs.',
    content:
      'RECURRING TRIANGULAR MARKINGS — FIELD COMPENDIUM\n' +
      '1. Old Mill oak beam (1920): 3 : 6 : 9 copper ratio.\n' +
      '2. Tunnel 04 north arch (1953): interlocking 33-year cycle triangle.\n' +
      '3. River Road culvert post (1986): freshly scored, chalk dust inside groove.\n' +
      'Sum of ratios: 3 + 6 + 9 = 18. Period: 33 solar years (12,053 days).',
  },
  {
    id: 'vf_res_arcade_pcb',
    dir: '/SIGNAL_OS/RESEARCH',
    name: 'cabinet06_pcb_audit.doc',
    ext: 'DOC',
    category: 'RESEARCH',
    sizeKb: 19,
    created: '1986-09-28 01:15',
    modified: '1986-11-04 23:00',
    author: 'Hannah Mercer',
    year: 1986,
    clearance: 'investigator',
    linkedEvidenceId: 'ev_arcade_pcb',
    linkedTimelineId: 'tl_1986_arcade',
    metadataNote: 'References custom crystal oscillator inside Cabinet 06 & unplugged Cabinet 09.',
    content:
      'ORBIT ARCADE HARDWARE AUDIT — CABINET #06 & ALCOVE #09\n' +
      'Stock board expected a 14.318 MHz quartz clock. Installed component is a hand-wound copper canister stamped "V.1920" generating harmonics at 86.60 MHz!\n' +
      'Even with Cabinet 09 physically UNPLUGGED from wall mains, its CRT neck heater glows faintly during high rainstorms—induced directly from the basement conduit.\n' +
      'Hidden terminal diagnostic: run "cabinet 06" for fuse-bus telemetry.',
  },

  // SURVEILLANCE
  {
    id: 'vf_surv_index',
    dir: '/SIGNAL_OS/SURVEILLANCE',
    name: 'cctv_manifest_nov86.log',
    ext: 'LOG',
    category: 'PHOTO',
    sizeKb: 9,
    created: '1986-11-06 00:00',
    modified: '1986-11-07 02:30',
    author: 'BPD TAPE DECK',
    year: 1986,
    clearance: 'research',
    previewImage: '/src/assets/images/scene_river_road_1796638473851.jpg',
    metadataNote: 'Open Surveillance Centre app to inspect missing frames.',
    content:
      'AUTOMATED TAPE SWITCHER MANIFEST\n' +
      '  CAM-01  River Road Gate ........ 14s DROPPED AT 02:11:53\n' +
      '  CAM-02  Tunnel 04 Bulkhead ..... SHADOW APPEARS PRIOR TO ENTRY\n' +
      '  CAM-03  Orbit Arcade Aisle ..... UNPLUGGED CABINET GLOW AT 02:12\n' +
      '  CAM-04  Maple Lane Porch ....... STATIC ECHO (1953 FRAME BLEED)\n' +
      '  CAM-05  Origin Chamber Axis .... [LVL-4 RESTRICTED]',
  },
  {
    id: 'vf_surv_tower_still',
    dir: '/SIGNAL_OS/SURVEILLANCE',
    name: 'tower_still_comparison.img',
    ext: 'IMG',
    category: 'PHOTO',
    sizeKb: 142,
    created: '1986-11-06 23:15',
    modified: '2019-11-06 02:12',
    author: 'Optical Capture Unit',
    year: 1986,
    clearance: 'research',
    previewImage: '/src/assets/images/scene_forest_tower_1796638481147.jpg',
    metadataNote: 'Open inside Photo Forensics Lab for overlay & opacity comparison.',
    content:
      '[STILL FRAME METADATA // FOREST RELAY TOWER]\n' +
      'FILM STOCK: Ilford HP5 400 (pushed +1) · LENS: 50mm f/1.8\n' +
      'ANOMALY FLAG: Upper guide wire silhouette appears intact in 1986 negative AND identical 2019 digital frame despite 1994 storm collapse.',
  },

  // TEMPORAL_LOGS
  {
    id: 'vf_tlog_33yr_matrix',
    dir: '/SIGNAL_OS/TEMPORAL_LOGS',
    name: 'drift_matrix_33.dat',
    ext: 'DAT',
    category: 'RESEARCH',
    sizeKb: 27,
    created: '2019-10-18 02:12',
    modified: '2019-11-06 02:12',
    author: 'RELAY CLUSTER B',
    year: 2019,
    clearance: 'operator',
    minEpisodeIndex: 4,
    linkedTimelineId: 'tl_2019_relay',
    metadataNote: 'Cross-referenced automatically inside Temporal Logbook.',
    content:
      'SOLAR-LUNAR PHASE ALIGNMENT — 33-YEAR SEAM TABLE\n' +
      '  CYCLE 0 : 1920-11-07 02:12 — Old Mill Spark-Gap Ignition\n' +
      '  CYCLE 1 : 1953-11-07 02:12 — Tunnel 04 Excavation Surge\n' +
      '  CYCLE 2 : 1986-11-06 23:41 / 11-07 02:12 — Blackwood Signal\n' +
      '  CYCLE 3 : 2019-11-06 02:12 — Relay Bunker Amplification\n' +
      '  CYCLE 4 : [2052-11-06 ?? : ?? — UNVERIFIED EXTRAPOLATION]',
  },
  {
    id: 'vf_tlog_family_wall',
    dir: '/SIGNAL_OS/TEMPORAL_LOGS',
    name: 'keller_wall_index.doc',
    ext: 'DOC',
    category: 'CLASSIFIED',
    sizeKb: 31,
    created: '2019-08-09 21:00',
    modified: '2019-11-05 23:33',
    author: 'Maren Keller (2019)',
    year: 2019,
    clearance: 'admin',
    minEpisodeIndex: 6,
    linkedEvidenceId: 'ev_family_wall',
    linkedTimelineId: 'tl_2019_wall',
    metadataNote: 'Redacted until Season 2 investigation reaches Keller House.',
    content:
      'THREAD WALL INVENTORY — BASEMENT STUDY (2019)\n' +
      '14 red strings, 6 portrait plates, 1 brass bicycle bell hung over the center pin.\n' +
      'Margin note: "A photograph does not age if the person inside it steps around thirty-three winters."',
  },

  // CLASSIFIED
  {
    id: 'vf_cls_warden_full',
    dir: '/SIGNAL_OS/CLASSIFIED',
    name: 'WARDEN_DIRECTIVE_00.doc',
    ext: 'DOC',
    category: 'CLASSIFIED',
    sizeKb: 42,
    created: '1979-11-04 23:50',
    modified: '1986-11-06 02:12',
    author: 'OFFICE OF ARCHIVAL CONTAINMENT',
    year: 1986,
    clearance: 'admin',
    minEpisodeIndex: 5,
    redacted: true,
    redactedHint: 'Requires LVL-5 Classified clearance or confirmed theory to view unsealed addendum.',
    metadataNote: 'Distribution: 2 carbon copies. Copy #2 reported missing.',
    content:
      'DIRECTIVE 00 // CONTAINMENT OF IRON-VEIN EMISSIONS\n' +
      '1. Never permit dual-carrier broadcast at 86.60 MHz from opposite sides of Bulkhead 04.\n' +
      '2. Confiscate civilian cassettes containing reverse-phase speech.\n' +
      '3. [██████████████████████████████████████████]\n' +
      'Authorization key for phase calibration: ZERO-BEAT.',
    unredactedSnippet:
      'ADDENDUM: If two opposing 86.60 MHz carriers meet 180° out of phase at 02:12 inside the 1920 Origin Chamber, the cavity collapses cleanly—severing all echoes born inside the loop.',
  },
  {
    id: 'vf_cls_origin_seal',
    dir: '/SIGNAL_OS/CLASSIFIED',
    name: 'ORIGIN_COIL_BLUEPRINT.key',
    ext: 'KEY',
    category: 'CLASSIFIED',
    sizeKb: 18,
    created: '1920-11-07 05:10',
    modified: '2019-11-06 02:12',
    author: 'Emil Vance',
    year: 1920,
    clearance: 'classified',
    minEpisodeIndex: 9,
    linkedPersonId: 'emil',
    linkedEvidenceId: 'ev_emil_coil',
    previewImage: '/src/assets/images/scene_temporal_chamber_1796638485969.jpg',
    metadataNote: 'Scanned from brass-bound ledger beneath the mill floorboards.',
    content:
      'ORIGIN COIL SPECIFICATION — NOV 1920\n' +
      'Primary windings: 300 turns · Secondary: 600 turns · Ground tap: 900 turns (Ratio 3:6:9).\n' +
      '"I did not build a doorway to steal anyone’s son. I only wanted to hear a voice one minute before the fever took it. The river stone remembered everything else instead." — E.V.\n' +
      'SEAL TOKEN: ORIGIN-1920',
  },

  // RECOVERED (populated as player completes File Recovery Utility cases!)
  {
    id: 'vf_rec_substation',
    dir: '/SIGNAL_OS/RECOVERED',
    name: 'substation_1953_restored.txt',
    ext: 'TXT',
    category: 'REPORT',
    sizeKb: 11,
    created: '1953-11-07 02:40',
    modified: '1986-11-06 23:45',
    author: 'RESTORED // SECTOR 14A',
    year: 1953,
    clearance: 'guest',
    requiresRecoveryId: 'rec_substation',
    linkedEvidenceId: 'ev_power_surge',
    metadataNote: 'Reassembled inside File Recovery Utility.',
    content:
      '[RECOVERED RECORD — 1953 SUBSTATION BREAKER LOG]\n' +
      '02:10 — Busbar voltage steady at 4,160V.\n' +
      '02:11 — Back-feed detected COMING OUT of dead Tunnel 04 feeder.\n' +
      '02:12 — Arc flash across all three phases. Someone shouted "Daniel!" over the unpowered intercom.\n' +
      '02:14 — Breakers reset. Technician sworn to silence by municipal courier.',
  },
  {
    id: 'vf_rec_voss_draft',
    dir: '/SIGNAL_OS/RECOVERED',
    name: 'voss_1979_unsent.mem',
    ext: 'MEM',
    category: 'CORRESPONDENCE',
    sizeKb: 8,
    created: '1979-11-04 23:10',
    modified: '1986-11-06 23:48',
    author: 'RESTORED // SECTOR 29C',
    year: 1986,
    clearance: 'guest',
    requiresRecoveryId: 'rec_voss_draft',
    linkedPersonId: 'voss',
    metadataNote: 'Authenticity verified; parity decoy fragments discarded.',
    content:
      '[RECOVERED UNSENT LETTER — H. VOSS, NOV 1979]\n' +
      'I tore the dental page out of Ward C file #33 not to protect the council, but because my sister’s missing intake envelope had the exact same handwriting on the margin.\n' +
      'If I hand this to headquarters they will lock the whole basement in concrete before I ever learn where she went.',
  },
  {
    id: 'vf_rec_sync_log',
    dir: '/SIGNAL_OS/RECOVERED',
    name: 'relay_timestamps_fixed.log',
    ext: 'LOG',
    category: 'ANOMALY',
    sizeKb: 14,
    created: '2019-11-06 02:12',
    modified: '1986-11-06 23:50',
    author: 'RESTORED // SECTOR 44F',
    year: 2019,
    clearance: 'guest',
    requiresRecoveryId: 'rec_timestamps',
    linkedEvidenceId: 'ev_null_memory',
    metadataNote: 'Conflicting 33-year timestamps aligned.',
    content:
      '[RECOVERED RELAY SYNC LOG]\n' +
      'Verified 4-node resonance lock across exactly 33-year intervals: 1920 → 1953 → 1986 → 2019.\n' +
      'Every station hears the transmission 0.33 seconds BEFORE its own keyer sends it.',
  },
  {
    id: 'vf_rec_cab06_plate',
    dir: '/SIGNAL_OS/RECOVERED',
    name: 'cabinet06_schematic.img',
    ext: 'IMG',
    category: 'RESEARCH',
    sizeKb: 86,
    created: '1986-09-12 02:12',
    modified: '1986-11-06 23:52',
    author: 'RESTORED // SECTOR 66B',
    year: 1986,
    clearance: 'guest',
    requiresRecoveryId: 'rec_cab06_img',
    linkedEvidenceId: 'ev_arcade_pcb',
    previewImage: '/src/assets/images/scene_orbit_arcade_1796638484470.jpg',
    metadataNote: 'Restored visual schematic tile plate from Orbit Arcade.',
    content:
      '[RECOVERED SCHEMATIC PLATE — ORBIT ARCADE CONDUIT B4]\n' +
      'Confirms copper wire jumper linking Cabinet 06 sound board directly to unplugged Cabinet 09 monitor yoke and underground relay pipe.\n' +
      'Bonus token stamped in corner of plate: ORIGIN-1920.',
  },

  // QUARANTINE
  {
    id: 'vf_quar_future_echo',
    dir: '/SIGNAL_OS/QUARANTINE',
    name: '2052_FRAGMENT_NULL.dat',
    ext: 'DAT',
    category: 'ANOMALY',
    sizeKb: 3,
    created: '2052-11-06 23:33',
    modified: '2052-11-06 23:33',
    author: 'UNKNOWN [GHOST-000]',
    year: 2052,
    clearance: 'research',
    conflictingTimestamp: 'Timestamp lies 66 years beyond 1986 hardware epoch.',
    metadataNote: 'Read-only quarantine block. Checksum valid despite impossible year.',
    content:
      '!! ISOLATED PACKET — CHECKSUM VALID !!\n' +
      'DATE HEADER: 2052-11-06 23:33:00\n\n' +
      '"The pines grew right through the arcade roof, yet the brass bell still sits dry on the counter. ' +
      'If you can read this in 1986, the loop is still open. Look closely at who asks you to leave the tape behind."',
  },
  {
    id: 'vf_quar_arcade_rom',
    dir: '/SIGNAL_OS/QUARANTINE',
    name: 'null_runner_rom_dump.txt',
    ext: 'TXT',
    category: 'ANOMALY',
    sizeKb: 17,
    created: '1986-10-31 02:12',
    modified: '1986-10-31 02:12',
    author: 'CABINET-06 DUMP',
    year: 1986,
    clearance: 'research',
    requiresArcadeSecret: true,
    metadataNote: 'Unlocked via Orbit Arcade secret threshold.',
    content:
      'ROM STRING TABLE EXCERPT (OFFSET 0x0212):\n' +
      '  "EMIL.V ... 001920"\n' +
      '  "MAREN.K .. 001953"\n' +
      '  "DANIEL.L . 001986"\n' +
      '  "HANNAH.M . 002019"\n' +
      '  "DO NOT PLUG CABINET 09 INTO WALL POWER."',
  },

  // HIDDEN DIRECTORY (.ECHO_000)
  {
    id: 'vf_echo_second_cycle',
    dir: '/SIGNAL_OS/.ECHO_000',
    name: 'prior_cycle_footprint.txt',
    ext: 'TXT',
    category: 'ANOMALY',
    sizeKb: 5,
    created: '2052-11-07 02:12',
    modified: '1920-11-07 02:12',
    author: 'INVESTIGATOR (PRIOR CYCLE)',
    year: 2052,
    clearance: 'guest',
    hidden: true,
    requiresSecondCycle: true,
    metadataNote: 'Visible only after completing at least one timeline cycle.',
    content:
      'If you are opening .ECHO_000 again, then we already reached the chamber once.\n' +
      'Notice how Maren pauses half a second longer when you say her name this time—and check GhostMail for the message stamped before your shift began.\n' +
      'You do not have to repeat our first choice.',
  },
  {
    id: 'vf_echo_hidden_note',
    dir: '/SIGNAL_OS/.ECHO_000',
    name: 'mirror_manifest.mem',
    ext: 'MEM',
    category: 'ANOMALY',
    sizeKb: 3,
    created: '1986-11-06 23:33',
    modified: '1986-11-06 23:33',
    author: 'SIGNAL_OS // HIDDEN',
    year: 1986,
    clearance: 'guest',
    hidden: true,
    metadataNote: 'Hidden dot-folder artifact. Safe Easter egg.',
    content:
      'HIDDEN DIRECTORY DETECTED.\n' +
      'Every time the clock strikes 23:33 during a storm, the relay caches three bytes from thirty-three years ahead.\n' +
      'Try running "ghost" in Terminal 2.0 to ping Node 000 directly.',
  },
];

/* ========================= CLASSIFIED ARCHIVES ========================= */
export type ArchiveCategory =
  | 'Missing Persons'
  | 'Experiments'
  | 'Bunker Records'
  | 'Personnel'
  | 'Incidents'
  | 'Temporal Anomalies'
  | 'Power Plant'
  | 'Surveillance'
  | 'Correspondence'
  | 'Newspaper';

export interface ArchiveRecordDef {
  id: string;
  code: string;
  title: string;
  category: ArchiveCategory;
  year: YearKey | 2052;
  dateLabel: string;
  clearance: SignalOsClearance;
  minEpisodeIndex?: number;
  damaged?: boolean;
  redacted?: boolean;
  conflictingDate?: string;
  linkedEvidenceId?: string;
  linkedTimelineId?: string;
  linkedPersonId?: string;
  summary: string;
  body: string;
  unredactedNote?: string;
  whyItMatters: string;
}

export const CLASSIFIED_ARCHIVE_RECORDS: ArchiveRecordDef[] = [
  {
    id: 'ar_missing_daniel',
    code: 'ARC-1986-01',
    title: 'Missing Person Report — Daniel Lind',
    category: 'Missing Persons',
    year: 1986,
    dateLabel: '1986-11-07 · 03:18',
    clearance: 'guest',
    linkedEvidenceId: 'ev_bike_bell',
    linkedTimelineId: 'tl_1986_vanish',
    linkedPersonId: 'daniel',
    summary: 'Bicycle recovered upright at River Road milepost 4; bent brass bell detached on east shoulder.',
    body: 'First responding unit noted an absence of struggle or tire grooves in wet clay. Brass bell casing registered notably warm to touch despite freezing rain. Portable FM receiver missing from handlebar clamp.',
    whyItMatters: 'Establishes exact time window between 23:40 and the 02:12 carrier spike.',
  },
  {
    id: 'ar_exp_1920',
    code: 'ARC-1920-03',
    title: 'Vance Acoustic-Inductive Coil Notes',
    category: 'Experiments',
    year: 1920,
    dateLabel: '1920-11-07 · 02:12',
    clearance: 'research',
    damaged: true,
    linkedEvidenceId: 'ev_emil_coil',
    linkedTimelineId: 'tl_1920_coil',
    linkedPersonId: 'emil',
    summary: 'Hand-wound 3:6:9 copper coil built over dry creek iron vein inside Old Mill.',
    body: 'Marginal ledger calculations describe an attempted one-way acoustic bridge using earth-current resonance. Page bottom scorched by arc discharge; remaining digits read "86.6" and "+33".',
    whyItMatters: 'Traces the 86.6 MHz carrier back sixty-six years before Daniel vanished.',
  },
  {
    id: 'ar_bunker_04',
    code: 'ARC-1953-04',
    title: 'Bulkhead 04 Thermal Anomaly Sheet',
    category: 'Bunker Records',
    year: 1953,
    dateLabel: '1953-11-07 · 02:15',
    clearance: 'research',
    linkedEvidenceId: 'ev_tunnel_log',
    linkedTimelineId: 'tl_1953_excavation',
    summary: 'Concrete bulkhead rose from 46°F to 78°F during ninety-second grid blackout.',
    body: 'Night watchman O. Richter documented three distinct knocks echoing from the sealed north side of Tunnel 04. Excavation crew ordered to pour an additional 18 inches of rebar concrete at dawn.',
    whyItMatters: 'Proves activity behind the tunnel portal decades before the 1986 signal.',
  },
  {
    id: 'ar_power_surge',
    code: 'ARC-1953-07',
    title: 'Substation #2 Reverse-Feed Incident',
    category: 'Power Plant',
    year: 1953,
    dateLabel: '1953-11-07 · 02:12',
    clearance: 'guest',
    linkedEvidenceId: 'ev_power_surge',
    summary: 'Unexplained 4.1 kV back-feed surged OUT of a disconnected quarry feeder.',
    body: 'Analog strip chart spiked past full-scale deflection for exactly 90 seconds. Identical harmonic waveform re-recorded on November 6, 1986 at 23:41.',
    whyItMatters: 'Connects the 1953 and 1986 electrical surges to the same underground fault line.',
  },
  {
    id: 'ar_pers_voss_79',
    code: 'ARC-1979-11',
    title: 'Sealed Request — Insp. H. Voss (1979)',
    category: 'Personnel',
    year: 1986,
    dateLabel: '1979-11-04 · 20:15',
    clearance: 'investigator',
    redacted: true,
    linkedPersonId: 'voss',
    summary: 'Petition to unseal 1953 County Clinic Ward C folder #0033.',
    body: 'Council minutes mark request DENIED without hearing. Vault sign-in sheet confirms Inspector Voss remained inside basement storage room 42 minutes after adjournment.',
    unredactedNote: 'Cross-reference with recovered file voss_1979_unsent.mem: Voss acted to search for his missing sister’s file.',
    whyItMatters: 'Explains why Voss reacts defensively when Ward C intake dates are raised.',
  },
  {
    id: 'ar_clinic_s33',
    code: 'ARC-1953-33',
    title: 'Ward C Unidentified Youth — Subject #33',
    category: 'Incidents',
    year: 1953,
    dateLabel: '1953-11-07 · 04:40',
    clearance: 'operator',
    minEpisodeIndex: 3,
    redacted: true,
    conflictingDate: 'Dental resin dated 1979+ discovered in 1953 examination.',
    linkedEvidenceId: 'ev_subject_33',
    linkedTimelineId: 'tl_1953_subject33',
    summary: 'Unidentified adolescent brought in with ozone burn & modern synthetic windbreaker.',
    body: 'Patient murmured "86.6" repeatedly before disappearing from Ward C before noon transfer. Dental exam slip detached in November 1979.',
    unredactedNote: 'Modern light-cured polymer restoration proves the patient originated at least 26 years after 1953.',
    whyItMatters: 'Hard forensic evidence that a physical body crossed the 33-year seam.',
  },
  {
    id: 'ar_newspaper_86',
    code: 'ARC-1986-09',
    title: 'Blackwood Gazette — Dead Birds on Ridge',
    category: 'Newspaper',
    year: 1986,
    dateLabel: '1986-11-05 · 07:00',
    clearance: 'guest',
    summary: 'Two dozen starlings found disoriented near the old forest relay tower.',
    body: 'County wildlife officer reported burst eardrums consistent with intense low-frequency oscillation. No hunting or chemical contamination found. Same phenomenon occurred in November 1953.',
    whyItMatters: 'Early warning sign preceding every 33-year seam opening.',
  },
  {
    id: 'ar_arcade_06',
    code: 'ARC-1986-06',
    title: 'Orbit Arcade Conduit B4 Permit',
    category: 'Temporal Anomalies',
    year: 1986,
    dateLabel: '1981-03-14 · 11:20',
    clearance: 'investigator',
    linkedEvidenceId: 'ev_arcade_pcb',
    linkedTimelineId: 'tl_1986_arcade',
    summary: 'Municipal lease allowing arcade power tap above old 1953 drainage conduit.',
    body: 'Wiring diagram stamped with unauthorized pencil revision routing Cabinet 06 and rear Alcove 09 to the abandoned iron-vein ground rod.',
    whyItMatters: 'Explains why Orbit Arcade games hide stray carrier symbols and Cabinet 09 flickers unplugged.',
  },
  {
    id: 'ar_surv_missing',
    code: 'ARC-1986-14',
    title: 'River Road Gate Tape Drop Audit',
    category: 'Surveillance',
    year: 1986,
    dateLabel: '1986-11-07 · 02:11',
    clearance: 'investigator',
    conflictingDate: 'Fourteen seconds vanished cleanly without splice marks.',
    summary: 'Municipal gate camera jumps from 02:11:53 straight to 02:12:07.',
    body: 'Magnetic tape shows continuous control-track pulses with zero manual editing. Static frame #409 briefly overlays an older wooden gate removed in 1961.',
    whyItMatters: 'Visual corroboration of an unedited temporal overlap during the blackout.',
  },
  {
    id: 'ar_corr_maren',
    code: 'ARC-1986-19',
    title: 'Unmailed Postcard — "Maple Lane"',
    category: 'Correspondence',
    year: 1986,
    dateLabel: '1953-11-08 / 1986-11-01',
    clearance: 'research',
    conflictingDate: '1953 postage stamp cancelled with 1986 ink roller.',
    linkedEvidenceId: 'ev_maren_photo',
    linkedPersonId: 'maren',
    summary: 'Postcard showing Blackwood Substation addressed to Maren Keller.',
    body: '"Do not give the key to anyone who promises to fix yesterday in one night. Count the rings first." — Unsigned.',
    whyItMatters: 'Links Maren’s 1953 archive keys directly to events unfolding in 1986.',
  },
  {
    id: 'ar_relay_2019',
    code: 'ARC-2019-02',
    title: 'Decommissioned Relay Bunker Log',
    category: 'Bunker Records',
    year: 2019,
    dateLabel: '2019-11-06 · 02:12',
    clearance: 'admin',
    minEpisodeIndex: 6,
    linkedTimelineId: 'tl_2019_relay',
    linkedEvidenceId: 'ev_operator_voice',
    summary: 'Automated backup capturing an outbound transmission aimed backward at 1986.',
    body: 'Diesel generator ran for 19 minutes on zero logged fuel consumption. Carrier output locked at 86.60 MHz, 40 watts, aimed straight down the bore shaft.',
    whyItMatters: 'Shows the 2019 bunker actively maintains the signal loop heard in 1986.',
  },
  {
    id: 'ar_echo_2052',
    code: 'ARC-2052-00',
    title: 'Residual Carrier Fragment [2052]',
    category: 'Temporal Anomalies',
    year: 2052,
    dateLabel: '2052-11-06 · 23:33',
    clearance: 'classified',
    minEpisodeIndex: 10,
    damaged: true,
    conflictingDate: 'Predates hardware storage by -66 years.',
    summary: 'Damaged text packet intercepted from Ghost Node 000.',
    body: '"If both carriers cancel inside the mill at 02:12, this archive never needs to be reconstructed. Remember who waited on the porch."',
    whyItMatters: 'Warns that leaving the loop open echoes far beyond 2019.',
  },
];

/* ========================= MESSAGING / GHOSTMAIL ========================= */
export interface SignalOsMessageReply {
  id: string;
  label: string;
  tone: 'cooperative' | 'skeptical' | 'protective' | 'guarded';
  replyBody: string;
  charResponse: string;
  delta?: CharacterMetricDelta;
  emotion?: CharacterEmotionalState;
  memoryTag?: MemoryTag;
  memorySummary?: string;
}

export interface SignalOsMessageDef {
  id: string;
  fromId: string; // canonical personId or 'anonymous' | 'system'
  fromLabel: string;
  fromAddress: string;
  subject: string;
  timestamp: string;
  year: YearKey | 2052;
  minEpisodeIndex: number;
  requiresSecondCycle?: boolean;
  requiresEvidenceId?: string;
  minTrust?: number;
  tag: 'WARNING' | 'TIP' | 'CLASSIFIED' | 'PERSONAL' | 'ANOMALY' | 'REQUEST';
  attachmentFileId?: string;
  attachmentEvidenceId?: string;
  body: string;
  replies?: SignalOsMessageReply[];
}

export const SIGNAL_OS_MESSAGES: SignalOsMessageDef[] = [
  {
    id: 'msg_sys_welcome',
    fromId: 'system',
    fromLabel: 'SignalOS Daemon',
    fromAddress: 'sysop@blackwood.local',
    subject: 'Workstation Sync Notice // Carrier 86.6 Active',
    timestamp: '1986-11-06 23:33',
    year: 1986,
    minEpisodeIndex: 0,
    tag: 'REQUEST',
    attachmentFileId: 'vf_readme_shift',
    body:
      'Local relay workstation initialized in offline standalone mode.\n\n' +
      'Two reminders for tonight’s shift:\n' +
      '• Review README_SHIFT.txt inside /SIGNAL_OS/SYSTEM for shift clearance credentials.\n' +
      '• Corrupted sectors detected in backup storage—launch File Recovery when time permits.',
  },
  {
    id: 'msg_voss_intake',
    fromId: 'voss',
    fromLabel: 'Inspector H. Voss',
    fromAddress: 'hvoss@bpd.blackwood.local',
    subject: 'Re: River Road report — keep copies inside precinct',
    timestamp: '1986-11-07 00:18',
    year: 1986,
    minEpisodeIndex: 0,
    tag: 'WARNING',
    attachmentFileId: 'vf_missing_daniel',
    body:
      'I uploaded the preliminary River Road report to /ARCHIVES because your console prints cleaner than ours.\n\n' +
      'Do not feed rumors to town reporters about radio voices or 1953 power outages. If you spot a concrete fact on the tape, bring it straight to me.',
    replies: [
      {
        id: 'rep_voss_coop',
        label: 'Promise to share verified facts first',
        tone: 'cooperative',
        replyBody: 'Understood, Inspector. No rumors—anything verified goes straight into your folder.',
        charResponse: 'Good. We’ve had enough ghost stories in this valley already. Check the bell’s timestamp when you get a moment.',
        delta: { trust: 5, cooperation: 5, suspicion: -4 },
        emotion: 'calm',
        memoryTag: 'helped',
        memorySummary: 'Agreed over GhostMail to share verified River Road records.',
      },
      {
        id: 'rep_voss_press',
        label: 'Ask why the 1953 outage came to mind',
        tone: 'skeptical',
        replyBody: 'Funny—you’re the first one to mention 1953 in writing. Was there a similar disappearance?',
        charResponse: 'Because everyone over forty compares every storm blackout to 1953. Stick to Daniel’s bicycle, not dusty microfilm.',
        delta: { suspicion: 5, trust: -2, hostility: 2 },
        emotion: 'defensive',
        memoryTag: 'accused',
        memorySummary: 'Questioned Voss over GhostMail about why he referenced 1953.',
      },
    ],
  },
  {
    id: 'msg_maren_porch',
    fromId: 'maren',
    fromLabel: 'Maren Keller',
    fromAddress: 'mkeller@archive.blackwood.local',
    subject: 'Microfilm roll 1953-B & the bell',
    timestamp: '1986-11-07 00:44',
    year: 1986,
    minEpisodeIndex: 1,
    tag: 'TIP',
    attachmentFileId: 'vf_gazette_1953',
    body:
      'I left the November 1953 Gazette transcription in /ARCHIVES before locking up.\n\n' +
      'Notice the hour the lamps flared on Maple Lane. Then open the Photo Forensics Lab and compare the tower guide wires across eras. Some things in Blackwood refuse to break when they are supposed to.',
    replies: [
      {
        id: 'rep_maren_thank',
        label: 'Thank her & ask what else is in the vault',
        tone: 'cooperative',
        replyBody: 'Thank you, Maren. Are there other 1953 boxes missing from the public shelf?',
        charResponse: 'Only the ones people weren’t ready to explain. Prove you read the dates carefully and I’ll open the lower drawer.',
        delta: { trust: 5, attachment: 3, suspicion: -3 },
        emotion: 'relieved',
        memoryTag: 'helped',
        memorySummary: 'Thanked Maren for pointing toward the 1953 Gazette & tower photo.',
      },
      {
        id: 'rep_maren_guard',
        label: 'Reply tersely — keep your findings private',
        tone: 'guarded',
        replyBody: 'Received. I’ll cross-check the dates myself.',
        charResponse: 'Caution is wise in this town. Just don’t wait past 02:12 to trust someone.',
        delta: { suspicion: 4, cooperation: -2 },
        emotion: 'calm',
        memoryTag: 'concealed_info',
        memorySummary: 'Gave Maren a guarded GhostMail reply.',
      },
    ],
  },
  {
    id: 'msg_hannah_arcade',
    fromId: 'hannah',
    fromLabel: 'Hannah Mercer',
    fromAddress: 'hmercer@orbit.blackwood.local',
    subject: 'Cabinet 06 & the unplugged machine in back',
    timestamp: '1986-11-07 01:06',
    year: 1986,
    minEpisodeIndex: 1,
    tag: 'TIP',
    attachmentFileId: 'vf_res_arcade_pcb',
    body:
      'Hey—I know this sounds wild, but I logged my circuit audit on your server before locking Orbit Arcade.\n\n' +
      'Cabinet 06 has a hand-wound copper crystal stamped "V.1920", and Cabinet 09 flickered on WITHOUT A POWER CORD during the thunderclap. Tune the Temporal Signal Scanner to 88.0 FM when the rain peaks.',
    replies: [
      {
        id: 'rep_hannah_protect',
        label: 'Tell her to stay clear of the basement fuse box',
        tone: 'protective',
        replyBody: 'Don’t open that conduit alone tonight, Hannah. Wait until I verify the voltage.',
        charResponse: 'Appreciate that. I pulled the main breaker label just in case. Shout if you decode the ROM dump!',
        delta: { trust: 6, attachment: 5, fear: -3 },
        emotion: 'relieved',
        memoryTag: 'protected',
        memorySummary: 'Warned Hannah to stay safe around the Orbit Arcade basement conduit.',
      },
      {
        id: 'rep_hannah_probe',
        label: 'Ask for the full schematic immediately',
        tone: 'cooperative',
        replyBody: 'Upload whatever schematic scraps you kept—the recovery utility might stitch the rest.',
        charResponse: 'Sent the damaged scan sectors to your recovery queue. Good luck piecing plate 06 back together.',
        delta: { cooperation: 5, trust: 2 },
        emotion: 'determined',
        memoryTag: 'helped',
        memorySummary: 'Requested Hannah’s damaged Cabinet 06 schematic for recovery.',
      },
    ],
  },
  {
    id: 'msg_anon_tip',
    fromId: 'anonymous',
    fromLabel: 'Unlisted Relay [033]',
    fromAddress: 'null@node033.ghost',
    subject: 'Check Deleted Items & 1979-11-04',
    timestamp: '1986-11-07 01:19',
    year: 1986,
    minEpisodeIndex: 2,
    tag: 'ANOMALY',
    body:
      'Someone told you nothing happened in 1979.\n\n' +
      'Run a File Recovery pass on Sector 29C, then check the timestamp inside Ward C file #0033. ' +
      'Not every lie in Blackwood comes from malice—some come from grief.',
  },
  {
    id: 'msg_daniel_echo',
    fromId: 'daniel',
    fromLabel: 'Daniel Lind [RELAY CACHE]',
    fromAddress: 'dlind@blackwood.local',
    subject: 'Did you hear the second ring?',
    timestamp: '1953-11-07 02:12',
    year: 1953,
    minEpisodeIndex: 2,
    tag: 'ANOMALY',
    attachmentEvidenceId: 'ev_866_signal',
    body:
      'I don’t think this terminal is connected to Maple Lane anymore. The walls smell like wet cedar and someone’s lamp has no switch—just a pull chain.\n\n' +
      'If this lands in your inbox, tell me you found my bell by milepost four. Please don’t turn off 86.6.',
    replies: [
      {
        id: 'rep_daniel_anchor',
        label: 'Transmit reassurance across the carrier',
        tone: 'protective',
        replyBody: 'I found the bell, Daniel. Keep the frequency open—I am coming to pull you out.',
        charResponse: '[DELAYED ECHO // 33s] "...I can hear static humming warm now. I’ll stay near the north arch."',
        delta: { trust: 7, attachment: 7, fear: -6 },
        emotion: 'relieved',
        memoryTag: 'protected',
        memorySummary: 'Sent an anchoring GhostMail echo back to Daniel across the seam.',
      },
    ],
  },
  {
    id: 'msg_voss_confession',
    fromId: 'voss',
    fromLabel: 'Inspector H. Voss',
    fromAddress: 'hvoss@bpd.blackwood.local',
    subject: 'Off the record — Ward C',
    timestamp: '1986-11-07 02:04',
    year: 1986,
    minEpisodeIndex: 4,
    minTrust: 52,
    tag: 'PERSONAL',
    attachmentFileId: 'vf_clinic_1953',
    body:
      'If you’re reading this, you earned more patience from me than most detectives in this county.\n\n' +
      'I kept the 1953 clinic intake locked because I didn’t want another family torn up chasing ghosts the way mine was. Whatever is behind Bulkhead 04, make sure we walk out with proof no councilman can bury.',
    replies: [
      {
        id: 'rep_voss_respect',
        label: 'Acknowledge his honesty',
        tone: 'cooperative',
        replyBody: 'That stays between us until we have the full record, Inspector. We finish it properly.',
        charResponse: 'Fair enough. Watch Maren’s dates—she knows more about that basement than she admits.',
        delta: { trust: 6, loyalty: 6, hostility: -4 },
        emotion: 'determined',
        memoryTag: 'helped',
        memorySummary: 'Respected Voss’s off-the-record disclosure about Ward C.',
      },
    ],
  },
  {
    id: 'msg_operator_2019',
    fromId: 'operator',
    fromLabel: 'The Operator',
    fromAddress: 'operator@relay2019.local',
    subject: 'You are reading this thirty-three years early',
    timestamp: '2019-11-06 02:12',
    year: 2019,
    minEpisodeIndex: 5,
    tag: 'CLASSIFIED',
    attachmentFileId: 'vf_tx_operator_burst',
    body:
      'Do not bother tracing the route table—every hop points back to the room you are already sitting in.\n\n' +
      'Inspect Unknown Node 033 on the Ghost Network Map. When you are ready to calibrate the dual carrier, remember the key from the reversed tape: ZERO-BEAT.',
    replies: [
      {
        id: 'rep_op_challenge',
        label: 'Demand to know who they really are',
        tone: 'skeptical',
        replyBody: 'Stop hiding behind 2019 headers. Why keep the loop running at all?',
        charResponse: 'Compare the voice spectrograph in Audio Lab when you reach the bunker. You already know whose hesitation that is.',
        delta: { suspicion: 3, cooperation: 4 },
        emotion: 'calm',
        memoryTag: 'accused',
        memorySummary: 'Challenged The Operator over GhostMail to reveal their identity.',
      },
      {
        id: 'rep_op_listen',
        label: 'Ask what breaks at 02:12',
        tone: 'cooperative',
        replyBody: 'Tell me plainly: what disappears if the opposing carriers cancel?',
        charResponse: 'Everything born solely from the interference. Including the version of you waiting at the end of the wire.',
        delta: { trust: 4, cooperation: 5 },
        emotion: 'determined',
        memoryTag: 'helped',
        memorySummary: 'Asked The Operator what is lost if the 02:12 loop cancels.',
      },
    ],
  },
  {
    id: 'msg_emil_transcribed',
    fromId: 'emil',
    fromLabel: 'Archive Relay // E. Vance',
    fromAddress: 'mill1920@archive.blackwood.local',
    subject: 'Digitised Ledger Entry — Nov 7, 1920',
    timestamp: '1920-11-07 05:10',
    year: 1920,
    minEpisodeIndex: 8,
    tag: 'CLASSIFIED',
    attachmentFileId: 'vf_cls_origin_seal',
    body:
      '[AUTOMATED OPTICAL TRANSCRIPTION — HANDWRITTEN NOTE]\n\n' +
      'To whoever finds the brass plate beneath the north floorboard: copper ratio 3:6:9 is stable only in silence. ' +
      'Do not mistake an echo for a resurrection. Seal token for the mill ledger: ORIGIN-1920.',
  },
  {
    id: 'msg_second_cycle_ghost',
    fromId: 'anonymous',
    fromLabel: 'INVESTIGATOR_OLD [CYCLE -1]',
    fromAddress: 'self@ghost000.local',
    subject: 'You opened this inbox once before',
    timestamp: '2052-11-06 23:33',
    year: 2052,
    minEpisodeIndex: 0,
    requiresSecondCycle: true,
    tag: 'ANOMALY',
    attachmentFileId: 'vf_echo_second_cycle',
    body:
      'SENT BEFORE SHIFT START // PRIOR CYCLE CHECKSUM MATCHED.\n\n' +
      'You already know the bell sits by milepost four and the tunnel hums at 86.6. ' +
      'Enable hidden folders inside File Explorer (/SIGNAL_OS/.ECHO_000) or type "ghost" in Terminal 2.0. ' +
      'This time, listen to the quiet lines everyone skipped.',
  },
];

/* ========================= AUDIO FORENSICS LAB ========================= */
export type AudioBand = 'all' | 'low' | 'voice' | 'carrier';
export type AudioChannel = 'stereo' | 'left' | 'right';

export interface AudioTrackDef {
  id: string;
  code: string;
  title: string;
  year: YearKey;
  durationSec: number;
  baseHz: number;
  linkedEvidenceId?: string;
  minEpisodeIndex?: number;
  seed: number;
  summary: string;
  normalTranscript: { time: number; text: string }[];
  reversedTranscript: string;
  solution: {
    reverse?: boolean;
    band?: AudioBand;
    channel?: AudioChannel;
    minNoiseReduction?: number;
    speedMax?: number;
  };
  solutionHint: string;
  accessibleClue: string;
  hiddenDiscovery: string;
  markers: { time: number; label: string; anomaly?: boolean }[];
}

export const AUDIO_LAB_TRACKS: AudioTrackDef[] = [
  {
    id: 'aud_river_866',
    code: 'TAPE-86A',
    title: 'River Road Carrier Intercept (86.6 FM)',
    year: 1986,
    durationSec: 28,
    baseHz: 220,
    linkedEvidenceId: 'ev_866_signal',
    seed: 1986,
    summary: 'Daniel’s final transmission recorded through rain static. A faint second voice rides inverted on the track.',
    normalTranscript: [
      { time: 0, text: '[00:00] Heavy rain on gravel · steady 60 Hz powerline hum' },
      { time: 6, text: '[00:06] DANIEL: "Hello? Is anyone on eighty-six point six?"' },
      { time: 13, text: '[00:13] [Warped backward syllables overlapping thunderclap]' },
      { time: 20, text: '[00:20] DANIEL: "My watch just froze at—"' },
      { time: 25, text: '[00:25] [Dead carrier tone · 866 Hz sub-harmonic]' },
    ],
    reversedTranscript:
      '[REVERSED 00:13–00:18]: "—turn back from the culvert, Daniel. Two footsteps already crossed at 02:12."',
    solution: { reverse: true, band: 'voice', minNoiseReduction: 40 },
    solutionHint: 'Enable REVERSE playback, isolate the VOICE band, and raise Noise Reduction to 40%+.',
    accessibleClue: 'Visual check: At 00:13 the waveform envelope flips asymmetrically (reverse speech signature) inside the mid-frequency voice band.',
    hiddenDiscovery: 'Isolated backward warning proving an older voice spoke across Daniel’s 1986 cassette in reverse phase.',
    markers: [
      { time: 6, label: 'Daniel call' },
      { time: 13, label: 'Inverted phase spike', anomaly: true },
      { time: 25, label: 'Carrier drop' },
    ],
  },
  {
    id: 'aud_bulkhead_53',
    code: 'REEL-53B',
    title: 'Tunnel 04 Bulkhead Acoustic Reel',
    year: 1953,
    durationSec: 32,
    baseHz: 110,
    linkedEvidenceId: 'ev_1953_tape',
    seed: 1953,
    summary: 'Survey microphone pressed against poured concrete after midnight blackout.',
    normalTranscript: [
      { time: 0, text: '[00:00] Ventilation fan rumble (dominant low noise)' },
      { time: 9, text: '[00:09] WATCHMAN: "Concrete’s hot as a radiator, sir."' },
      { time: 16, text: '[00:16] [THUD — THUD — THUD from north face]' },
      { time: 24, text: '[00:24] [Ultra-faint metallic chime beneath fan noise]' },
    ],
    reversedTranscript: '[REVERSED]: Three symmetrical impacts — percussion is forward in time, chime decays backward.',
    solution: { band: 'low', minNoiseReduction: 60 },
    solutionHint: 'Select the LOW band and boost Noise Reduction to 60%+ to strip fan hiss.',
    accessibleClue: 'Visual check: Three identical low-band pulse peaks appear at 00:16, spaced exactly 0.33s apart.',
    hiddenDiscovery: 'Confirmed three deliberate knocks + a bicycle-bell harmonic resonating from behind sealed 1953 concrete.',
    markers: [
      { time: 9, label: 'Watchman note' },
      { time: 16, label: 'Three knocks (north)', anomaly: true },
      { time: 24, label: 'Bell harmonic', anomaly: true },
    ],
  },
  {
    id: 'aud_arcade_06',
    code: 'ARC-06C',
    title: 'Orbit Arcade Cabinet 06 Transformer Hum',
    year: 1986,
    durationSec: 24,
    baseHz: 440,
    linkedEvidenceId: 'ev_arcade_pcb',
    seed: 609,
    summary: 'Stereo test probe placed between Cabinet 06 (left) and unplugged Cabinet 09 (right).',
    normalTranscript: [
      { time: 0, text: '[00:00] Left ch: 8-bit attract mode arpeggio' },
      { time: 8, text: '[00:08] Right ch: silent mains — then subtle carrier pulse' },
      { time: 14, text: '[00:14] [Rapid Morse dots buried in high carrier band]' },
      { time: 21, text: '[00:21] [CRT degauss click]' },
    ],
    reversedTranscript: '[REVERSED]: High-band Morse translates forward, not reversed.',
    solution: { channel: 'right', band: 'carrier' },
    solutionHint: 'Isolate the RIGHT channel (unplugged Cabinet 09) and tune to the CARRIER 86.6 band.',
    accessibleClue: 'Visual check: The Right channel holds a crisp digital-like Morse pulse train at 00:14: "· · · — — — · · · / 0212".',
    hiddenDiscovery: 'Unplugged Cabinet 09 receives a live 86.6 MHz induced Morse key reading "0212 — MILL — 1920".',
    markers: [
      { time: 8, label: 'Unplugged surge' },
      { time: 14, label: 'Morse carrier burst', anomaly: true },
    ],
  },
  {
    id: 'aud_mill_1920',
    code: 'CYL-20D',
    title: 'Old Mill Wax Cylinder Transfer',
    year: 1920,
    durationSec: 30,
    baseHz: 165,
    linkedEvidenceId: 'ev_emil_coil',
    minEpisodeIndex: 4,
    seed: 1920,
    summary: 'Emil Vance’s brittle spark-gap recording transferred to magnetic tape in 1974.',
    normalTranscript: [
      { time: 0, text: '[00:00] Heavy needle scratch & fast crank jitter' },
      { time: 7, text: '[00:07] EMIL (hurried): "Ratio three-six-nine—the dial passes forty watts!"' },
      { time: 15, text: '[00:15] [Compressed high-speed whisper — unintelligible at 1.0×]' },
      { time: 24, text: '[00:24] [Glass bulb pop, sudden silence]' },
    ],
    reversedTranscript: '[REVERSED]: Needle crackle only; whisper is forward but recorded at double speed.',
    solution: { speedMax: 0.5, minNoiseReduction: 35 },
    solutionHint: 'Slow playback speed to 0.5× and raise Noise Reduction to 35%+.',
    accessibleClue: 'Visual check: Rapid dense zero-crossings at 00:15 stretch into three legible syllables when halved to 0.5× speed.',
    hiddenDiscovery: 'At 0.5× speed, the 1920 cylinder plays back three years in sequence: "Nineteen-fifty-three... eighty-six... two-thousand-nineteen."',
    markers: [
      { time: 7, label: 'Coil ignition' },
      { time: 15, label: 'Double-speed echo', anomaly: true },
    ],
  },
  {
    id: 'aud_relay_2019',
    code: 'REL-19E',
    title: '2019 Relay Bunker Voiceprint',
    year: 2019,
    durationSec: 26,
    baseHz: 293,
    linkedEvidenceId: 'ev_operator_voice',
    minEpisodeIndex: 6,
    seed: 2019,
    summary: 'Outbound broadcast captured milliseconds before crossing into 1986.',
    normalTranscript: [
      { time: 0, text: '[00:00] Clean digital noise floor · diesel hum' },
      { time: 6, text: '[00:06] OPERATOR: "Meet me at the culvert. Do not answer the second ring."' },
      { time: 15, text: '[00:15] [Dual-channel echo repeating your own breathing cadence]' },
      { time: 22, text: '[00:22] [Relay switch snap · 02:12:00]' },
    ],
    reversedTranscript: '[REVERSED]: "Zero beat cancels the mirror. Run ZERO-BEAT on the terminal."',
    solution: { reverse: true, band: 'carrier' },
    solutionHint: 'Switch to REVERSE playback and isolate the CARRIER 86.6 band.',
    accessibleClue: 'Visual check: A symmetric dual-carrier notch at 00:15 hides the inverted phrase "ZERO BEAT".',
    hiddenDiscovery: 'Confirmed sub-carrier signature linking The Operator’s 2019 console directly to the ZERO-BEAT terminal override.',
    markers: [
      { time: 6, label: 'Outbound line' },
      { time: 15, label: 'Inverted sub-carrier', anomaly: true },
    ],
  },
];

/* ========================= PHOTO FORENSICS LAB ========================= */
export interface PhotoMarkerDef {
  id: string;
  x: number; // % 0..100
  y: number; // % 0..100
  label: string;
  anomalyType: 'REPEAT PERSON' | 'OBJECT SHIFT' | 'TIMESTAMP' | 'ARCHITECTURE' | 'SYMBOL' | 'BACKGROUND FIGURE';
  detail: string;
  linkedEvidenceId?: string;
}

export interface PhotoCaseDef {
  id: string;
  code: string;
  title: string;
  yearA: YearKey;
  yearB: YearKey;
  labelA: string;
  labelB: string;
  srcA: string;
  srcB: string;
  filterA: string;
  filterB: string;
  metaA: { camera: string; timestamp: string; source: string; notes: string };
  metaB: { camera: string; timestamp: string; source: string; notes: string };
  timestampConflict: string;
  markers: PhotoMarkerDef[];
}

export const PHOTO_LAB_CASES: PhotoCaseDef[] = [
  {
    id: 'ph_tower',
    code: 'IMG-01',
    title: 'Blackwood Forest Relay Tower',
    yearA: 1986,
    yearB: 2019,
    labelA: '1986 Film Negative (BPD)',
    labelB: '2019 Digital Survey',
    srcA: '/src/assets/images/scene_forest_tower_1796638481147.jpg',
    srcB: '/src/assets/images/scene_forest_tower_1796638481147.jpg',
    filterA: 'sepia(0.32) contrast(1.08) brightness(0.95)',
    filterB: 'hue-rotate(155deg) saturate(0.75) contrast(1.18) brightness(0.88)',
    metaA: {
      camera: 'Nikon FM2 · Ilford HP5 400',
      timestamp: '1986-11-06 23:15:00',
      source: 'Evidence Bag #14-B',
      notes: 'Heavy fog bank at tree canopy',
    },
    metaB: {
      camera: 'Municipal Optical Drone v3',
      timestamp: '2019-11-06 02:12:00',
      source: 'Archive Mirror /SURVEILLANCE',
      notes: 'EXIF GPS offset by -12m toward creek',
    },
    timestampConflict: 'Upper storm-brace wire matches down to 1986 bend angle despite being officially scrapped in 1994.',
    markers: [
      {
        id: 'pm_tower_wire',
        x: 52,
        y: 26,
        label: 'Unchanged guide-wire kink',
        anomalyType: 'ARCHITECTURE',
        detail: 'Municipal work order #94-18 reported this mast replaced after an ice storm, yet the 2019 capture preserves the exact 1986 fracture angle.',
        linkedEvidenceId: 'ev_power_surge',
      },
      {
        id: 'pm_tower_symbol',
        x: 31,
        y: 72,
        label: 'Tri-knot chalk mark on pine trunk',
        anomalyType: 'SYMBOL',
        detail: 'Identical 3:6:9 interlocking triangle visible beneath moss on both frames.',
        linkedEvidenceId: 'ev_tri_marks',
      },
    ],
  },
  {
    id: 'ph_river_road',
    code: 'IMG-02',
    title: 'River Road Crossing — Milepost 4',
    yearA: 1953,
    yearB: 1986,
    labelA: '1953 Survey Plate',
    labelB: '1986 Crime Scene Still',
    srcA: '/src/assets/images/scene_river_road_1796638473851.jpg',
    srcB: '/src/assets/images/scene_river_road_1796638473851.jpg',
    filterA: 'grayscale(0.88) sepia(0.28) contrast(1.15)',
    filterB: 'saturate(1.05) contrast(1.06)',
    metaA: {
      camera: 'Rolleiflex 6×6 Medium Format',
      timestamp: '1953-11-07 06:40:00',
      source: 'Sub-Archive Drawer 4B',
      notes: 'Taken morning after excavation surge',
    },
    metaB: {
      camera: 'Polaroid SX-70 / BPD',
      timestamp: '1986-11-07 03:22:00',
      source: 'Case BPD-86-1106',
      notes: 'Flash glare along culvert guardrail',
    },
    timestampConflict: 'Date wheel in lower corner of 1953 plate prints "86" double-exposed beside "53".',
    markers: [
      {
        id: 'pm_river_figure',
        x: 74,
        y: 48,
        label: 'Distant coat silhouette in mist',
        anomalyType: 'BACKGROUND FIGURE',
        detail: 'A solitary figure holding a square receiver stands 20m past the culvert in both 1953 and 1986 exposures.',
        linkedEvidenceId: 'ev_operator_voice',
      },
      {
        id: 'pm_river_bell',
        x: 42,
        y: 78,
        label: 'Reflective brass object on shoulder',
        anomalyType: 'OBJECT SHIFT',
        detail: 'Detached bicycle bell matches the exact glint captured near the wooden post 1.8m east of milepost 4.',
        linkedEvidenceId: 'ev_bike_bell',
      },
    ],
  },
  {
    id: 'ph_maren_portrait',
    code: 'IMG-03',
    title: 'Archivist Proof — Maren Keller',
    yearA: 1953,
    yearB: 1986,
    labelA: '1953 Excavation Staff Proof',
    labelB: '1986 Municipal ID Card',
    srcA: '/src/assets/images/portrait_maren_keller_1796639691590.jpg',
    srcB: '/src/assets/images/portrait_maren_keller_1796639691590.jpg',
    filterA: 'grayscale(0.92) sepia(0.35) contrast(1.18) brightness(0.92)',
    filterB: 'contrast(1.04) saturate(1.08)',
    metaA: {
      camera: 'Leica IIIf · Agfa Isopan',
      timestamp: '1953-10-18 11:05:00',
      source: 'Sealed Box 4B (Missing)',
      notes: 'Caption: "M.K. — Archive Liaison"',
    },
    metaB: {
      camera: 'Municipal Badge Booth',
      timestamp: '1986-01-14 09:42:00',
      source: 'HR Personnel File',
      notes: 'Issued without DOB verification',
    },
    timestampConflict: 'Zero measurable facial aging across thirty-three calendar years.',
    markers: [
      {
        id: 'pm_maren_scar',
        x: 54,
        y: 66,
        label: 'Identical collarbone scar geometry',
        anomalyType: 'REPEAT PERSON',
        detail: 'Overlapping the two portraits at 50% opacity aligns facial structure and neckline scar within sub-millimeter tolerance—separated by 33 years.',
        linkedEvidenceId: 'ev_maren_photo',
      },
      {
        id: 'pm_maren_stamp',
        x: 24,
        y: 22,
        label: 'Reverse ink impression: "02:12"',
        anomalyType: 'TIMESTAMP',
        detail: 'Raising contrast reveals faint transfer ink pressed from an adjacent ledger leaf stamped "02:12 · NOV 07".',
      },
    ],
  },
  {
    id: 'ph_arcade_floor',
    code: 'IMG-04',
    title: 'Orbit Arcade — Rear Alcove',
    yearA: 1986,
    yearB: 2019,
    labelA: '1986 Opening Inspection',
    labelB: '2019 Condemned Walkthrough',
    srcA: '/src/assets/images/scene_orbit_arcade_1796638484470.jpg',
    srcB: '/src/assets/images/scene_orbit_arcade_1796638484470.jpg',
    filterA: 'saturate(1.2) contrast(1.05)',
    filterB: 'saturate(0.35) contrast(1.22) brightness(0.76)',
    metaA: {
      camera: 'Canon AE-1 · Kodak 400',
      timestamp: '1986-09-28 21:10:00',
      source: 'Hannah Mercer Repair Log',
      notes: '8 cabinets active; Alcove 09 unpowered',
    },
    metaB: {
      camera: 'Inspector Handheld Digital',
      timestamp: '2019-11-04 16:50:00',
      source: 'Demolition Permit #19-402',
      notes: 'Building disconnected from mains since 2003',
    },
    timestampConflict: 'Unplugged rear CRT screen emits 520nm phosphor glow sixteen years after utility disconnection.',
    markers: [
      {
        id: 'pm_arcade_cab09',
        x: 78,
        y: 54,
        label: 'Phosphor glow on unplugged Cabinet 09',
        anomalyType: 'OBJECT SHIFT',
        detail: 'Brightness boost exposes a faint amber line across the dead screen in 2019 even though main breakers were removed in 2003.',
        linkedEvidenceId: 'ev_arcade_pcb',
      },
      {
        id: 'pm_arcade_chalk',
        x: 26,
        y: 80,
        label: 'Hidden conduit hatch "B4"',
        anomalyType: 'ARCHITECTURE',
        detail: 'Floor tile seam leads straight down into the 1953 iron-vein drainage tunnel.',
      },
    ],
  },
];

/* ========================= TEMPORAL SIGNAL SCANNER ========================= */
export interface ScannerFreqDef {
  id: string;
  freq: number; // 85.0 - 92.0
  label: string;
  classification: 'LOCAL' | 'ECHO -33Y' | 'FUTURE +33Y' | 'RESIDUAL' | 'NULL';
  minEpisodeIndex?: number;
  linkedEvidenceId?: string;
  terminalKey?: string;
  byEra: Partial<Record<YearKey, string>>;
  defaultTransmission: string;
}

export const SCANNER_FREQUENCIES: ScannerFreqDef[] = [
  {
    id: 'sf_854_weather',
    freq: 85.4,
    label: 'Blackwood Valley Weather Beacon',
    classification: 'LOCAL',
    defaultTransmission: '"Automated NOAA repeater: barometric pressure plunging near Blackwood Ridge. Gusts 28 knots. Magnetic compass variation +3.3° east."',
    byEra: {
      1953: '"[Vacuum tube carrier] Storm advisory for quarry operations. Suspend blasting behind Bulkhead 04 until dawn."',
      2019: '"Automated beacon decommissioned 2014... [static] ...why is this loop still reading November 1986?"',
    },
  },
  {
    id: 'sf_866_primary',
    freq: 86.6,
    label: 'PRIMARY SEAM CARRIER — 86.6 FM',
    classification: 'ECHO -33Y',
    linkedEvidenceId: 'ev_866_signal',
    terminalKey: 'freq 86.6',
    defaultTransmission: '"Hold the line, Daniel. Don’t cross before 02:12... [three-tone chime 3:6:9] ...every signal has already happened."',
    byEra: {
      1920: '"[Spark-gap hiss] ...coil at forty watts without battery! Three years answering back!"',
      1953: '"[Concrete echo] Knock three times if you can hear the watchman’s lantern."',
      2019: '"[Clean digital relay] Carrier aligned to 1986-11-06 23:41. Phase lock: 99.4%."',
    },
  },
  {
    id: 'sf_871_morse',
    freq: 87.1,
    label: '1953 Survey Keyer',
    classification: 'ECHO -33Y',
    terminalKey: 'morse 33',
    defaultTransmission: '"· · · — — — · · ·  [DECODED]: BULKHEAD 04 TEMP 78F. STOP LOGGING KNOCKING. — FOREMAN K."',
    byEra: {},
  },
  {
    id: 'sf_875_emil',
    freq: 87.5,
    label: 'Old Mill Harmonic',
    classification: 'ECHO -33Y',
    minEpisodeIndex: 1,
    linkedEvidenceId: 'ev_emil_coil',
    terminalKey: 'echo 1920',
    defaultTransmission: '"[Scratchy cylinder] Ratio three, six, nine. Sum eighteen. Sealing the floorboard before sunrise. — E. Vance."',
    byEra: {},
  },
  {
    id: 'sf_880_arcade',
    freq: 88.0,
    label: 'Orbit Arcade Sub-Carrier (Cab 06/09)',
    classification: 'RESIDUAL',
    linkedEvidenceId: 'ev_arcade_pcb',
    terminalKey: 'cabinet 06',
    defaultTransmission: '"[8-bit arpeggio + coin clink] Unplugged monitor yoke oscillating on Conduit B4. Collect arcade symbols to wake Cabinet 09."',
    byEra: {},
  },
  {
    id: 'sf_884_numbers',
    freq: 88.4,
    label: 'Ward C Numbers Broadcast',
    classification: 'RESIDUAL',
    minEpisodeIndex: 2,
    terminalKey: 'vault 04',
    defaultTransmission: '"[Flat voice] Zero-three-three. One-nine-five-three. One-nine-seven-nine. Page four removed."',
    byEra: {},
  },
  {
    id: 'sf_899_mirror',
    freq: 89.9,
    label: 'Inverted Mirror Channel',
    classification: 'FUTURE +33Y',
    minEpisodeIndex: 3,
    terminalKey: 'backmask',
    defaultTransmission: '"[Phase-inverted relay] Timestamp 2019-11-06 02:12. Stop searching for a thief—look at who left the radio tuned."',
    byEra: {},
  },
  {
    id: 'sf_912_ghost',
    freq: 91.2,
    label: 'Ghost Node 000 Overflow',
    classification: 'NULL',
    minEpisodeIndex: 5,
    terminalKey: 'ghost',
    defaultTransmission: '"[Header: 2052-11-06 23:33] Only snow above the substation now. If you hear zero beat, step back from the switch."',
    byEra: {},
  },
];

/* ========================= VIRTUAL NETWORK TOPOLOGY ========================= */
export interface NetworkNodeDef {
  id: string;
  code: string;
  name: string;
  ip: string; // purely fictional local mesh ID
  location: string;
  status: 'ONLINE' | 'DEGRADED' | 'RESTRICTED' | 'PHANTOM';
  yearStamp: string;
  impossibleStamp?: string;
  clearance: SignalOsClearance;
  minEpisodeIndex?: number;
  requiresSecondCycleOrLate?: boolean;
  x: number; // % in topology SVG
  y: number; // % in topology SVG
  linksTo: string[];
  description: string;
  scanLog: string[];
  attachedFileIds: string[];
  discoveryText?: string;
}

export const NETWORK_NODES: NetworkNodeDef[] = [
  {
    id: 'node_research',
    code: 'BLK-01',
    name: 'Blackwood Research Station',
    ip: '10.86.1.01',
    location: 'Maple Lane Municipal Annex',
    status: 'ONLINE',
    yearStamp: '1986-11-06 23:41',
    clearance: 'guest',
    x: 20,
    y: 44,
    linksTo: ['node_archive', 'node_arcade', 'node_power'],
    description: 'Local console anchor monitoring municipal utility loops and 86.6 MHz background noise.',
    scanLog: [
      'PING 10.86.1.01 — 2ms (LOCAL LOOPBACK)',
      'MOUNTED: /SIGNAL_OS/SYSTEM, /SIGNAL_OS/ARCHIVES',
      'CARRIER SQUELCH: ACTIVE AT 86.60 MHz',
    ],
    attachedFileIds: ['vf_readme_shift', 'vf_kernel_diag'],
  },
  {
    id: 'node_archive',
    code: 'ARC-02',
    name: 'Archive Server',
    ip: '10.86.1.14',
    location: 'Town Hall Sub-Level B',
    status: 'ONLINE',
    yearStamp: '1986-11-06 21:18',
    clearance: 'guest',
    x: 42,
    y: 22,
    linksTo: ['node_research', 'node_bunker', 'node_monitor'],
    description: 'Microfilm OCR index administered by Maren Keller. Holds police & Gazette records.',
    scanLog: [
      'PING 10.86.1.14 — 14ms (OK)',
      'LAST ADMIN SESSION: mkeller (21:18)',
      'WARNING: Drawer 4B index points to unmounted 1953 proof.',
    ],
    attachedFileIds: ['vf_missing_daniel', 'vf_gazette_1953', 'vf_maren_draft'],
  },
  {
    id: 'node_arcade',
    code: 'ORB-06',
    name: 'Orbit Arcade Network',
    ip: '10.86.4.06',
    location: 'Main Street · Conduit B4',
    status: 'DEGRADED',
    yearStamp: '1986-11-07 01:06',
    impossibleStamp: 'Alcove #09 replies despite 0V wall mains.',
    clearance: 'guest',
    x: 22,
    y: 76,
    linksTo: ['node_research', 'node_power'],
    description: 'Unauthorized copper splice linking Cabinet 06 and unplugged Cabinet 09 into Conduit B4.',
    scanLog: [
      'PING 10.86.4.06 — 66ms (INDUCTIVE HUM)',
      'CAB-06 CRYSTAL: 86.60 MHz HARMONIC DETECTED',
      'CAB-09 STATUS: UNPLUGGED — YET RESPONDING TO ICMP ECHO!',
    ],
    attachedFileIds: ['vf_res_arcade_pcb'],
    discoveryText: 'Confirmed Orbit Arcade shares physical copper conduit B4 with the 1953 iron-vein tunnel.',
  },
  {
    id: 'node_power',
    code: 'PWR-04',
    name: 'Power Plant Terminal',
    ip: '10.53.2.04',
    location: 'Substation #2 · Quarry Edge',
    status: 'ONLINE',
    yearStamp: '1986-11-06 23:41',
    impossibleStamp: 'Legacy strip-chart reports 1953-11-07 back-feed echo.',
    clearance: 'research',
    x: 46,
    y: 74,
    linksTo: ['node_research', 'node_arcade', 'node_bunker'],
    description: 'Automated breaker monitor feeding the valley grid and abandoned quarry line.',
    scanLog: [
      'PING 10.53.2.04 — 28ms (OK)',
      'BUSBAR A: 4,160V · HARMONIC DISTORTION +18%',
      'ALERT: Reverse current spike matched 1953-11-07 signature.',
    ],
    attachedFileIds: ['vf_res_tunnel_bore'],
  },
  {
    id: 'node_bunker',
    code: 'BNK-04',
    name: 'Underground Bunker',
    ip: '10.53.4.04',
    location: 'Tunnel 04 · 42m Depth',
    status: 'RESTRICTED',
    yearStamp: '1953-11-07 02:12',
    impossibleStamp: 'Clock locked to November 7, 1953.',
    clearance: 'investigator',
    x: 56,
    y: 48,
    linksTo: ['node_archive', 'node_power', 'node_operator', 'node_033'],
    description: 'Deep acoustic relay seated directly against the sealed north basalt bulkhead.',
    scanLog: [
      'PING 10.53.4.04 — 33ms (ECHO RETURNED BEFORE SEND)',
      'BULKHEAD TEMP: 78.2°F (AMBIENT 46°F)',
      'CLEARANCE CHECK: OPERATOR KEY "WARDEN-33" ACCEPTED.',
    ],
    attachedFileIds: ['vf_tx_1953_bulkhead', 'vf_pers_directory_1953'],
  },
  {
    id: 'node_monitor',
    code: 'TMP-09',
    name: 'Temporal Monitoring Station',
    ip: '10.86.9.33',
    location: 'Forest Relay Tower Ridge',
    status: 'ONLINE',
    yearStamp: '1986-11-06 23:41',
    clearance: 'research',
    x: 70,
    y: 20,
    linksTo: ['node_archive', 'node_operator'],
    description: 'Elevated ridge antenna array measuring geomagnetic resonance & avian drift.',
    scanLog: [
      'PING 10.86.9.33 — 19ms (OK)',
      'COMPASS BEARING TO OLD MILL: 033° MAG',
      'STANDING WAVE PEAK: 02:12:00 LOCAL',
    ],
    attachedFileIds: ['vf_surv_tower_still', 'vf_tlog_33yr_matrix'],
  },
  {
    id: 'node_operator',
    code: 'OPR-19',
    name: 'Operator Workstation',
    ip: '10.19.0.19',
    location: 'Relay Bunker [2019]',
    status: 'RESTRICTED',
    yearStamp: '2019-11-06 02:12',
    impossibleStamp: 'Originates +33 years ahead of 1986 workstation epoch.',
    clearance: 'operator',
    minEpisodeIndex: 3,
    x: 80,
    y: 50,
    linksTo: ['node_bunker', 'node_monitor', 'node_033'],
    description: 'Digitised relay terminal broadcasting instructions backward through the iron vein.',
    scanLog: [
      'PING 10.19.0.19 — -12053d (CAUSAL INVERSION)',
      'ACTIVE USER: operator (LVL-5)',
      'OUTBOUND QUEUE: 1 message addressed to 1986-11-06 23:41.',
    ],
    attachedFileIds: ['vf_tx_operator_burst', 'vf_cls_warden_full'],
    discoveryText: 'Traced outbound 86.6 MHz packets to the 2019 Operator Workstation inside the exact same bunker footprint.',
  },
  {
    id: 'node_033',
    code: 'UNK-033',
    name: 'Unknown Node 033',
    ip: '??.33.33.33',
    location: 'Old Mill Dry Creek [1920]',
    status: 'PHANTOM',
    yearStamp: '1920-11-07 02:12',
    impossibleStamp: 'Analog spark-gap coil has no network adapter.',
    clearance: 'investigator',
    minEpisodeIndex: 2,
    x: 72,
    y: 80,
    linksTo: ['node_bunker', 'node_operator', 'node_ghost'],
    description: 'No digital hardware should exist at these coordinates—yet the coil answers every ping with a 3:6:9 harmonic chime.',
    scanLog: [
      'PING ??.33.33.33 — ANALOG CARRIER ECHO',
      'HARDWARE SIGNATURE: NONE (WOUND COPPER TOROID)',
      'COIL RATIO DETECTED: 3 : 6 : 9',
    ],
    attachedFileIds: ['vf_gazette_1920', 'vf_cls_origin_seal'],
    discoveryText: 'Unknown Node 033 maps directly onto Emil Vance’s 1920 mill foundation.',
  },
  {
    id: 'node_ghost',
    code: 'GHOST-000',
    name: 'Ghost Node 000',
    ip: '00.00.00.00',
    location: '[COORDINATES UNRESOLVABLE · 2052]',
    status: 'PHANTOM',
    yearStamp: '2052-11-06 23:33',
    impossibleStamp: 'Clock frozen permanently at 23:33. Reconnects even when cable is pulled.',
    clearance: 'guest',
    requiresSecondCycleOrLate: true,
    x: 90,
    y: 78,
    linksTo: ['node_033'],
    description: 'Mysterious residual node broadcasting fragmented reconstruction logs from a collapsed future valley.',
    scanLog: [
      'PING 00.00.00.00 — 23:33:00 [CLOCK FROZEN]',
      'PACKET HEADER: "THE BELL IS STILL DRY ON THE COUNTER."',
      'QUARANTINE MIRROR: /SIGNAL_OS/QUARANTINE/2052_FRAGMENT_NULL.dat',
    ],
    attachedFileIds: ['vf_quar_future_echo'],
    discoveryText: 'Logged contact with Ghost Node 000 broadcasting from 2052-11-06 23:33.',
  },
];

/* ========================= CORRUPTED FILE RECOVERY ========================= */
export interface RecoveryCaseDef {
  id: string;
  sector: string;
  title: string;
  outputFilename: string;
  mode: 'reorder' | 'filter' | 'timestamps' | 'tiles';
  year: YearKey;
  linkedEvidenceId?: string;
  description: string;
  hints: [string, string];
  rewardSummary: string;
  // Reorder mode
  fragments?: { id: string; text: string }[];
  correctOrder?: string[];
  // Filter mode (pick valid, exclude corrupted parity decoys)
  filterItems?: { id: string; text: string; valid: boolean; reason: string }[];
  // Timestamps mode (pick correct year for each log row)
  timestampRows?: { id: string; text: string; options: string[]; correct: string }[];
  // Tiles mode (2x3 image tile restoration)
  tileImage?: string;
  tileStartOrder?: number[]; // permutation of [0,1,2,3,4,5]
}

export const RECOVERY_CASES: RecoveryCaseDef[] = [
  {
    id: 'rec_substation',
    sector: 'SECTOR 14A',
    title: '1953 Substation Breaker Memo',
    outputFilename: 'substation_1953_restored.txt',
    mode: 'reorder',
    year: 1953,
    linkedEvidenceId: 'ev_power_surge',
    description: 'Four torn magnetic lines from the night of the 1953 blackout. Reorder them into chronological sequence.',
    hints: [
      'Start with normal steady voltage (02:10) and end after breakers reset (02:14).',
      'Back-feed enters BEFORE the three-phase arc flash hits at 02:12.',
    ],
    rewardSummary: 'Saved restored record to /SIGNAL_OS/RECOVERED/substation_1953_restored.txt.',
    fragments: [
      { id: 'f3', text: '[02:12] Arc flash across all three phases. A voice shouted "Daniel!" over the dead intercom.' },
      { id: 'f1', text: '[02:10] Busbar voltage steady at 4,160V. Rain heavy along quarry rim.' },
      { id: 'f4', text: '[02:14] Breakers reset manually. Shift technician sworn to silence at dawn.' },
      { id: 'f2', text: '[02:11] Unexplained back-feed detected coming OUT of disconnected Tunnel 04 feeder.' },
    ],
    correctOrder: ['f1', 'f2', 'f3', 'f4'],
  },
  {
    id: 'rec_voss_draft',
    sector: 'SECTOR 29C',
    title: 'Voss 1979 Deleted Correspondence',
    outputFilename: 'voss_1979_unsent.mem',
    mode: 'filter',
    year: 1986,
    description: 'Select the 3 authentic prose blocks and exclude the 2 corrupted parity decoys.',
    hints: [
      'Reject lines with impossible checksum noise or anachronistic modern jargon.',
      'Authentic blocks describe Ward C folder #33, Voss’s sister’s envelope, and headquarters.',
    ],
    rewardSummary: 'Saved unsent 1979 letter to /SIGNAL_OS/RECOVERED/voss_1979_unsent.mem.',
    filterItems: [
      { id: 'v1', text: 'I tore the dental page out of Ward C file #33 not to shield the town council,', valid: true, reason: 'Authentic 1979 draft opening.' },
      { id: 'd1', text: 'ERR_PARITY_0xFF // CLOUD_SYNC_BUCKET=NULL // RETRY 9999', valid: false, reason: 'Corrupted phantom buffer noise.' },
      { id: 'v2', text: 'but because my sister’s missing intake envelope bore the exact same margin handwriting.', valid: true, reason: 'Matches 1979 precinct stationery parity.' },
      { id: 'd2', text: 'TEST_PATTERN: THE QUICK BROWN FOX JUMPED OVER 86.6 VOLTS.', valid: false, reason: 'Standard printer calibration decoy line.' },
      { id: 'v3', text: 'If I hand it up the chain, they will pour concrete over the basement before I learn where she went.', valid: true, reason: 'Authentic closing paragraph.' },
    ],
  },
  {
    id: 'rec_timestamps',
    sector: 'SECTOR 44F',
    title: '33-Year Relay Sync Table',
    outputFilename: 'relay_timestamps_fixed.log',
    mode: 'timestamps',
    year: 2019,
    linkedEvidenceId: 'ev_null_memory',
    description: 'Header drift scrambled the years on four major seam events. Assign the true year to each entry.',
    hints: [
      'Every Blackwood seam occurs strictly at +33 year steps: 1920, 1953, 1986, 2019.',
      'Emil’s Mill is 1920; Tunnel 04 Bore is 1953; Daniel’s Signal is 1986; Relay Bunker is 2019.',
    ],
    rewardSummary: 'Saved verified sync table to /SIGNAL_OS/RECOVERED/relay_timestamps_fixed.log.',
    timestampRows: [
      { id: 't1', text: 'Old Mill 3:6:9 copper coil exceeds 40W without battery', options: ['1920', '1953', '1986', '2019'], correct: '1920' },
      { id: 't2', text: 'Tunnel 04 Bulkhead hits 78°F during quarry blackout', options: ['1920', '1953', '1986', '2019'], correct: '1953' },
      { id: 't3', text: 'Daniel Lind’s bicycle bell recovered near milepost 4', options: ['1920', '1953', '1986', '2019'], correct: '1986' },
      { id: 't4', text: 'Decommissioned bunker broadcasts backward at 86.6 MHz', options: ['1920', '1953', '1986', '2019'], correct: '2019' },
    ],
  },
  {
    id: 'rec_cab06_img',
    sector: 'SECTOR 66B',
    title: 'Orbit Arcade Conduit B4 Plate',
    outputFilename: 'cabinet06_schematic.img',
    mode: 'tiles',
    year: 1986,
    linkedEvidenceId: 'ev_arcade_pcb',
    description: 'Click any two damaged scan tiles to swap them until the 2×3 Orbit Arcade plate aligns (tiles 1–6 in reading order).',
    hints: [
      'Top row should read 1 · 2 · 3 left-to-right; bottom row 4 · 5 · 6.',
      'Each tile shows its subtle corner scan index once you enable tile guides or hover.',
    ],
    rewardSummary: 'Restored plate to /SIGNAL_OS/RECOVERED/cabinet06_schematic.img (reveals LVL-5 token ORIGIN-1920!).',
    tileImage: '/src/assets/images/scene_orbit_arcade_1796638484470.jpg',
    tileStartOrder: [2, 0, 1, 5, 3, 4],
  },
];

/* ========================= SURVEILLANCE CENTRE ========================= */
export interface SurveillanceFeedDef {
  id: string;
  camCode: string;
  location: string;
  year: YearKey;
  dateLabel: string;
  durationSec: number;
  src: string;
  altFilter: string;
  clearance: SignalOsClearance;
  linkedEvidenceId?: string;
  anomalyTime: number;
  anomalyLabel: string;
  anomalyType: 'MISSING SECONDS' | 'PRE-ENTRY SHADOW' | 'UNPLUGGED GLOW' | 'ERA BLEED' | 'CONFLICTING REEL';
  anomalyDetail: string;
  events: { time: number; caption: string; isAnomaly?: boolean; jumpedClock?: string }[];
}

export const SURVEILLANCE_FEEDS: SurveillanceFeedDef[] = [
  {
    id: 'cam_river',
    camCode: 'CAM-01',
    location: 'River Road Gate',
    year: 1986,
    dateLabel: '1986-11-07',
    durationSec: 24,
    src: '/src/assets/images/scene_river_road_1796638473851.jpg',
    altFilter: 'grayscale(0.9) contrast(1.22) brightness(0.88)',
    clearance: 'guest',
    linkedEvidenceId: 'ev_bike_bell',
    anomalyTime: 12,
    anomalyLabel: '14-second clean time jump (02:11:53 → 02:12:07)',
    anomalyType: 'MISSING SECONDS',
    anomalyDetail: 'Control-track sync stays unbroken while fourteen seconds disappear cleanly—and the wooden barrier briefly morphs into the 1953 gate.',
    events: [
      { time: 0, caption: '02:11:41 — Empty rain-slicked road. Mist rolling east.' },
      { time: 6, caption: '02:11:47 — Faint amber headlamp bloom near culvert.' },
      { time: 12, caption: '02:12:07 — [!] JUMP: 14 seconds vanished. No splice mark.', isAnomaly: true, jumpedClock: '02:12:07 (+14s)' },
      { time: 18, caption: '02:12:13 — Bicycle visible leaning upright alone.' },
    ],
  },
  {
    id: 'cam_tower',
    camCode: 'CAM-02',
    location: 'Forest Relay Perimeter',
    year: 1986,
    dateLabel: '1986-11-06',
    durationSec: 24,
    src: '/src/assets/images/scene_forest_tower_1796638481147.jpg',
    altFilter: 'grayscale(0.85) hue-rotate(120deg) contrast(1.18)',
    clearance: 'research',
    linkedEvidenceId: 'ev_power_surge',
    anomalyTime: 10,
    anomalyLabel: 'Shadow crosses fence 4s BEFORE figure enters frame',
    anomalyType: 'PRE-ENTRY SHADOW',
    anomalyDetail: 'Ground shadow sweeps left-to-right at 23:41:02; the coat silhouette only walks past the gate post at 23:41:06.',
    events: [
      { time: 0, caption: '23:40:52 — Perimeter floodlamp flickering in wind.' },
      { time: 10, caption: '23:41:02 — [!] Elongated shadow moves with no person present.', isAnomaly: true },
      { time: 14, caption: '23:41:06 — Hooded figure finally enters east gate.' },
      { time: 20, caption: '23:41:12 — Arc flare saturates camera iris.' },
    ],
  },
  {
    id: 'cam_arcade',
    camCode: 'CAM-03',
    location: 'Orbit Arcade Aisle',
    year: 1986,
    dateLabel: '1986-11-07',
    durationSec: 24,
    src: '/src/assets/images/scene_orbit_arcade_1796638484470.jpg',
    altFilter: 'grayscale(0.75) sepia(0.25) contrast(1.2)',
    clearance: 'research',
    linkedEvidenceId: 'ev_arcade_pcb',
    anomalyTime: 15,
    anomalyLabel: 'Unplugged Cabinet 09 lights up at 02:12:00',
    anomalyType: 'UNPLUGGED GLOW',
    anomalyDetail: 'Power cord is clearly coiled on the linoleum floor while the screen illuminates with a triangular carrier waveform for 3.3 seconds.',
    events: [
      { time: 0, caption: '02:11:45 — Store closed. Exit sign only.' },
      { time: 8, caption: '02:11:53 — Dust motes drift sideways toward rear alcove.' },
      { time: 15, caption: '02:12:00 — [!] Unplugged Cabinet 09 flashes amber triangle.', isAnomaly: true },
      { time: 21, caption: '02:12:06 — Screen dark. Coin door clicks once.' },
    ],
  },
  {
    id: 'cam_room',
    camCode: 'CAM-04',
    location: 'Maple Lane Window Echo',
    year: 1986,
    dateLabel: '1986-11-06',
    durationSec: 24,
    src: '/src/assets/images/scene_daniels_room_1796638475298.jpg',
    altFilter: 'sepia(0.45) contrast(1.22) brightness(0.86)',
    clearance: 'investigator',
    linkedEvidenceId: 'ev_1953_tape',
    anomalyTime: 13,
    anomalyLabel: 'Three frames stamped "1953" bleed over tape',
    anomalyType: 'ERA BLEED',
    anomalyDetail: 'Desk lamp angle shifts momentarily and the digital clock displays an oil lantern reflection stamped 1953.',
    events: [
      { time: 0, caption: '23:39:10 — Quiet desk · cassette deck spinning.' },
      { time: 13, caption: '23:39:23 — [!] 1953 frame bleed overlays corner timestamp.', isAnomaly: true, jumpedClock: '1953-11-07 02:12' },
      { time: 19, caption: '23:39:29 — Cassette stops automatically.' },
    ],
  },
  {
    id: 'cam_chamber',
    camCode: 'CAM-05',
    location: 'Origin Chamber Axis',
    year: 2019,
    dateLabel: '2019-11-06',
    durationSec: 24,
    src: '/src/assets/images/scene_temporal_chamber_1796638485969.jpg',
    altFilter: 'hue-rotate(165deg) contrast(1.28) brightness(0.84)',
    clearance: 'operator',
    linkedEvidenceId: 'ev_operator_voice',
    anomalyTime: 16,
    anomalyLabel: 'Identical recording stored under 1920 & 2019 labels',
    anomalyType: 'CONFLICTING REEL',
    anomalyDetail: 'Optical capture registers two opposing waveforms converging inside the copper ring simultaneously at 02:12:00.',
    events: [
      { time: 0, caption: '02:11:44 — Twin copper rings idling low.' },
      { time: 9, caption: '02:11:53 — Dust rises straight upward.' },
      { time: 16, caption: '02:12:00 — [!] Zero-beat convergence arc recorded.', isAnomaly: true },
      { time: 22, caption: '02:12:06 — Recording loops cleanly back to 02:11:44.' },
    ],
  },
];

/* ========================= SYSTEM ANOMALIES ========================= */
export interface SignalOsAnomalyDef {
  id: string;
  code: string;
  title: string;
  detail: string;
  freezeClockAt2333?: boolean;
  spoofUser?: string;
  minParadox?: number;
  yearTag: string;
}

export const SIGNAL_OS_ANOMALIES: SignalOsAnomalyDef[] = [
  {
    id: 'anom_clock_2333',
    code: 'ANOM-2333',
    title: 'RTC Clock Frozen at 23:33',
    detail: 'Hardware clock momentarily locked at 23:33:00 — thirty-three minutes before the November seam.',
    freezeClockAt2333: true,
    yearTag: '1986 / 2019',
  },
  {
    id: 'anom_future_file',
    code: 'ANOM-2052',
    title: 'Future Timestamp Detected',
    detail: 'QUARANTINE/2052_FRAGMENT_NULL.dat refreshed its checksum with a 2052-11-06 write header.',
    yearTag: '2052',
  },
  {
    id: 'anom_presend_msg',
    code: 'ANOM-MAIL',
    title: 'Pre-Sent Packet Echo',
    detail: 'GhostMail relay cached a reply acknowledgment 0.33 seconds before the message was composed.',
    yearTag: '2019',
  },
  {
    id: 'anom_old_user',
    code: 'ANOM-UID0',
    title: 'Phantom Account Flicker',
    detail: 'Session banner briefly reported active UID 0000 (INVESTIGATOR_OLD · last login 1953-11-07).',
    spoofUser: 'INVESTIGATOR_OLD [1953]',
    yearTag: '1953',
  },
  {
    id: 'anom_ghost_ping',
    code: 'ANOM-000',
    title: 'Unsolicited Ghost Node Ping',
    detail: 'Node 00.00.00.00 (Ghost Node 000) returned a clean echo over an unpowered copper line.',
    minParadox: 10,
    yearTag: '2052',
  },
  {
    id: 'anom_deleted_folder',
    code: 'ANOM-ECHO',
    title: 'Deleted Directory Reappeared',
    detail: 'Hidden folder /SIGNAL_OS/.ECHO_000 restored itself immediately after background sweep.',
    yearTag: 'ALL',
  },
  {
    id: 'anom_voice_line',
    code: 'ANOM-866',
    title: 'Buffer Whisper Intercept',
    detail: 'Idle tape monitor printed: "Meet me before 02:12 — do not answer the second ring."',
    yearTag: '1986',
  },
];
