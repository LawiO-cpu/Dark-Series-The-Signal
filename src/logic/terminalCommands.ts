import { ARCADE_MYSTERY_SECRETS } from '../data/benchmarkEnrichments';
import {
  DIFFICULTY_META,
  WARDEN_PROTOCOL_LOG,
  getPuzzleStageCount,
  getPuzzleTier,
} from '../data/puzzleLore';
import {
  CLASSIFIED_ARCHIVE_RECORDS,
  CLEARANCE_META,
  NETWORK_NODES,
  RECOVERY_CASES,
  SCANNER_FREQUENCIES,
  SIGNAL_OS_APPS,
  SIGNAL_OS_FILES,
  VFS_DIRECTORIES,
} from '../data/signalOsData';
import { PEOPLE } from '../data/world';
import {
  computeClearanceLevel,
  getSignalOsState,
  getTemporalLogEntries,
  getVisibleFiles,
  getVisibleNetworkNodes,
  hasClearance,
  resolveDirectoryPath,
  validateFictionalAuthCode,
} from './signalOsEngine';
import type {
  EpisodeDef,
  GameState,
  PuzzleDifficulty,
  RouteId,
  SignalOsAppId,
} from '../types/game';

export interface TerminalCommandInput {
  raw: string;
  state: GameState;
  episode: EpisodeDef;
  routeId: RouteId;
  puzzleDifficulty: PuzzleDifficulty;
  cwd?: string;
}

export interface TerminalCommandResult {
  reply: string;
  action?: 'clear' | 'exit' | 'unlock_arcade' | 'open_app';
  openAppId?: SignalOsAppId;
  newCwd?: string;
  grantAuthCode?: string;
  unlockSecretId?: string;
  scanNodeId?: string;
  sound?: 'pulse' | 'carrier' | 'discovery' | 'error';
  discoveryLabel?: string;
}

const CORE_TERMINAL_WORDS = [
  'help',
  'clear',
  'status',
  'ls',
  'ls -a',
  'cd',
  'pwd',
  'cat',
  'read',
  'open',
  'search',
  'whoami',
  'users',
  'connect',
  'signal',
  'scan',
  'decrypt',
  'recover',
  'verify',
  'timeline',
  'trace',
  'archive',
  'protocol',
  'log',
  'decode',
  'years',
  'dossier',
  'freq 86.6',
  'auth',
  'cabinet 06',
  'ghost',
  'unlock arcade',
  'logout',
  'exit',
];

/** Deterministic Tab autocomplete & suggestion helper for Terminal 2.0 */
export function getTerminalAutocomplete(
  raw: string,
  state: GameState,
  cwd = '/SIGNAL_OS'
): string[] {
  const low = raw.toLowerCase();
  const trimmed = low.trimStart();
  if (!trimmed) return ['help', 'ls', 'status', 'whoami', 'trace', 'scan'];

  if (trimmed.startsWith('cd ')) {
    const part = trimmed.slice(3).trim();
    return VFS_DIRECTORIES.map((d) => d.replace('/SIGNAL_OS/', '').replace('/SIGNAL_OS', '/'))
      .filter((d) => d.toLowerCase().startsWith(part))
      .map((d) => `cd ${d}`);
  }
  if (trimmed.startsWith('read ') || trimmed.startsWith('cat ')) {
    const verb = trimmed.startsWith('read ') ? 'read' : 'cat';
    const part = trimmed.slice(verb.length + 1).trim();
    const vfsMatches = getVisibleFiles(state, {
      dir: cwd === '/SIGNAL_OS' ? 'ALL' : (cwd as typeof VFS_DIRECTORIES[number]),
      showHidden: cwd === '/SIGNAL_OS/.ECHO_000',
    })
      .map((x) => x.file.name)
      .filter((n) => n.toLowerCase().startsWith(part));
    const legacy = ['carrier_866.log', 'iron_vein.map', 'warden_protocol.txt', 'clue_fragment.enc'].filter(
      (n) => n.startsWith(part)
    );
    return Array.from(new Set([...vfsMatches, ...legacy])).slice(0, 8).map((f) => `${verb} ${f}`);
  }
  if (trimmed.startsWith('open ')) {
    const part = trimmed.slice(5).trim();
    return SIGNAL_OS_APPS.map((a) => a.id)
      .filter((id) => id.startsWith(part))
      .map((id) => `open ${id}`);
  }
  if (trimmed.startsWith('connect ')) {
    const part = trimmed.slice(8).trim();
    return getVisibleNetworkNodes(state)
      .map((x) => x.node.code.toLowerCase())
      .filter((c) => c.startsWith(part))
      .map((c) => `connect ${c}`);
  }

  const secretCmds = ARCADE_MYSTERY_SECRETS.filter((s) =>
    state.unlockedArcadeSecrets.includes(s.id)
  ).map((s) => s.terminalCmd);

  return Array.from(new Set([...CORE_TERMINAL_WORDS, ...secretCmds]))
    .filter((w) => w.startsWith(trimmed))
    .slice(0, 8);
}

export function evaluateTerminalCommand({
  raw,
  state,
  episode,
  routeId,
  puzzleDifficulty,
  cwd: inputCwd,
}: TerminalCommandInput): TerminalCommandResult {
  const os = getSignalOsState(state);
  const cwd = inputCwd ?? os.cwd ?? '/SIGNAL_OS';
  const clearance = computeClearanceLevel(state);
  const cleanRaw = raw.trim();
  const cmd = cleanRaw.toLowerCase();

  // Command aliases
  if (cmd === 'cls' || cmd === 'clear') {
    return { reply: 'SIGNAL_OS // BUFFER CLEARED', action: 'clear' };
  }
  if (cmd === 'exit' || cmd === 'quit' || cmd === 'close' || cmd === 'q' || cmd === 'logout') {
    return { reply: 'SESSION CLOSED // RETURNING TO FIELD VIEW', action: 'exit' };
  }

  const unlockedSecretsList = ARCADE_MYSTERY_SECRETS.filter((s) =>
    state.unlockedArcadeSecrets.includes(s.id)
  );
  const matchedSecret = ARCADE_MYSTERY_SECRETS.find((s) => s.terminalCmd === cmd);

  if (cmd === 'help' || cmd === '?' || cmd === 'man') {
    const secretHelp =
      unlockedSecretsList.length > 0
        ? `\nUNLOCKED ARCADE INTERCEPTS: ${unlockedSecretsList.map((s) => s.terminalCmd).join(' | ')}`
        : '';
    const radioCmds = [
      (state.tunedFrequencies ?? []).includes('st_871_morse') ? 'morse 33' : null,
      (state.tunedFrequencies ?? []).includes('st_875_emil') ? 'echo 1920' : null,
      (state.tunedFrequencies ?? []).includes('st_884_numbers') ? 'vault 04' : null,
      (state.reversedTapes ?? []).includes('tape_river') ||
      (state.tunedFrequencies ?? []).includes('st_899_mirror')
        ? 'backmask'
        : null,
      (state.reversedTapes ?? []).includes('tape_null_echo') ? 'zero beat' : null,
    ].filter(Boolean) as string[];
    const radioHelp =
      radioCmds.length > 0 ? `\nRADIO / TAPE INTERCEPTS: ${radioCmds.join(' | ')}` : '';
    return {
      reply:
        'COMMANDS: help | clear | status | ls [-a] | cd <dir> | pwd | cat/read <file> | open <app> | search <term> | whoami | users | auth <code> | connect <node> | signal [freq] | scan | decrypt | recover | verify | timeline | trace | archive | protocol | log | decode | years | dossier | freq 86.6 | unlock arcade | logout | exit\n' +
        'TIP: Press Tab to autocomplete · Up/Down arrows for history · All actions run inside simulated offline SignalOS.' +
        secretHelp +
        radioHelp,
    };
  }

  if (matchedSecret) {
    if (state.unlockedArcadeSecrets.includes(matchedSecret.id)) {
      return {
        reply: matchedSecret.terminalReply,
        sound: 'discovery',
        discoveryLabel: matchedSecret.title,
      };
    }
    return {
      reply: `[ENCRYPTED // CABINET ROM LOCKED]\nReach ${matchedSecret.threshold}+ on ${matchedSecret.gameLabel} inside Orbit Arcade to dump this sub-carrier key.`,
    };
  }

  if (cmd === 'pwd') {
    return { reply: cwd };
  }

  if (cmd === 'whoami') {
    const handle = (state.playerName || 'INVESTIGATOR').toUpperCase();
    const meta = CLEARANCE_META[clearance];
    return {
      reply:
        `USER: ${handle} // ROLE: ${meta.label.toUpperCase()} (${meta.code})\n` +
        `WORKSTATION: BLACKWOOD-TERM-04 (${episode.year}) · ROUTE: ${routeId}\n` +
        `ACCESS SCOPE: ${meta.desc}\n` +
        `NEXT TIER: ${meta.rank < 5 ? CLEARANCE_META[(['guest', 'research', 'investigator', 'operator', 'admin', 'classified'] as const)[meta.rank + 1]].unlockHint : 'MAXIMUM CLEARANCE GRANTED'}`,
    };
  }

  if (cmd === 'users') {
    return {
      reply:
        'REGISTERED LOCAL HANDLES (BLACKWOOD-TERM-04):\n' +
        '  0001  mkeller           LVL-3  [LAST: 1986-11-06 21:18]\n' +
        '  0002  hvoss             LVL-2  [LAST: 1986-11-06 22:47]\n' +
        '  0003  hmercer           LVL-2  [LAST: 1986-11-05 01:09]\n' +
        '  0004  dlind             LVL-0  [LAST: 1986-11-04 16:30]\n' +
        '  0009  operator          LVL-5  [LAST: 2019-11-06 02:12 !!]\n' +
        '  0000  investigator_old  LVL-4  [LAST: 1953-11-07 02:12 !!]',
    };
  }

  if (cmd.startsWith('auth ')) {
    const token = cleanRaw.slice(5).trim();
    const check = validateFictionalAuthCode(token);
    if (!check.ok || !check.grants) {
      return {
        sound: 'error',
        reply: `AUTH REJECTED: "${token}" is not a recognized station token.\nInspect /SIGNAL_OS/SYSTEM/README_SHIFT.txt or research logs for fictional in-world shift codes.`,
      };
    }
    return {
      sound: 'discovery',
      grantAuthCode: check.normalized,
      discoveryLabel: `Clearance verified: ${CLEARANCE_META[check.grants].label}`,
      reply:
        `[CLEARANCE VERIFIED // ${check.label?.toUpperCase()}]\n` +
        `TOKEN ACCEPTED: ${check.normalized} → MINIMUM LEVEL: ${CLEARANCE_META[check.grants].label.toUpperCase()} (${CLEARANCE_META[check.grants].code}).`,
    };
  }

  if (cmd === 'cd' || cmd.startsWith('cd ')) {
    const arg = cleanRaw.slice(2).trim();
    const target = resolveDirectoryPath(cwd, arg);
    if (!target) {
      return {
        sound: 'error',
        reply: `DIRECTORY NOT FOUND: "${arg}". Run "ls" at /SIGNAL_OS to see folders.`,
      };
    }
    return { newCwd: target, reply: `CWD → ${target}` };
  }

  if (cmd === 'ls' || cmd === 'dir' || cmd === 'ls -a' || cmd === 'ls -la') {
    const showHidden = cmd.includes('-a');
    if (cwd === '/SIGNAL_OS') {
      const dirs = VFS_DIRECTORIES.filter((d) => d !== '/SIGNAL_OS' && (showHidden || !d.includes('/.')));
      const legacyFiles = [
        'carrier_866.log',
        'iron_vein.map',
        'warden_protocol.txt',
        'clue_fragment.enc',
        ...(episode.cassette ? ['cassette_index.txt'] : []),
        ...(episode.season === 3 ? ['origin_axis.key'] : []),
      ];
      return {
        reply:
          `DIRECTORY /SIGNAL_OS (${episode.year} · ${episode.locationLabel.toUpperCase()}):\n` +
          dirs.map((d) => `  [DIR]  ${d.replace('/SIGNAL_OS/', '')}/`).join('\n') +
          '\nLOCAL FIELD BUFFERS:\n' +
          legacyFiles.map((f) => `  - ${f}`).join('\n') +
          '\nUse "cd <folder>", "ls -a" (hidden), or "cat/read <filename>".',
      };
    }
    const items = getVisibleFiles(state, {
      dir: cwd as typeof VFS_DIRECTORIES[number],
      showHidden: showHidden || cwd === '/SIGNAL_OS/.ECHO_000',
    });
    if (items.length === 0) {
      return {
        reply: `DIRECTORY ${cwd}: (empty — recover or progress further to populate)`,
      };
    }
    return {
      reply:
        `DIRECTORY ${cwd} (${items.length} file${items.length === 1 ? '' : 's'}):\n` +
        items
          .map(
            ({ file, locked }) =>
              `  ${locked ? '[LOCKED]' : `[${file.ext.padEnd(3, ' ')}]   `} ${file.name}  (${file.sizeKb}K · ${file.year})`
          )
          .join('\n') +
        '\nUse "read <filename>" or "cd .." to return.',
    };
  }

  if (cmd.startsWith('cat ') || cmd.startsWith('read ')) {
    const target = cleanRaw.slice(cmd.startsWith('cat ') ? 4 : 5).trim();
    const lowTarget = target.toLowerCase();

    // Preserve all canonical legacy virtual field files for 100% backward compatibility
    if (lowTarget === 'carrier_866.log') {
      return {
        reply: `[carrier_866.log]\nFREQ: ${episode.frequencyCode} · ERA: ${episode.year}\nLOCATION: ${episode.locationLabel}\nECHO: "${episode.echoText}"`,
      };
    }
    if (lowTarget === 'iron_vein.map') {
      return {
        reply: `[iron_vein.map]\nPRIMARY FAULT AXIS: OLD MILL (1920) → SUBSTATION (1953) → TUNNEL 04 (1986) → RELAY BUNKER (2019)\nACTIVE NODES CHARTED: ${state.unlockedLocations.length}/10`,
      };
    }
    if (lowTarget === 'warden_protocol.txt') {
      return {
        reply: `[${WARDEN_PROTOCOL_LOG.code}]\n${WARDEN_PROTOCOL_LOG.title.toUpperCase()}\n${WARDEN_PROTOCOL_LOG.author}\n\n${WARDEN_PROTOCOL_LOG.body}`,
      };
    }
    if (lowTarget === 'clue_fragment.enc') {
      const clues = state.puzzleState[episode.puzzle.id]?.discoveredClues ?? [];
      return {
        reply:
          `[clue_fragment.enc // ${episode.puzzle.title.toUpperCase()}]\n` +
          (clues.length > 0
            ? clues.map((c, i) => `  0${i + 1}. ${c}`).join('\n')
            : '  No field clues attached yet. Inspect scene hotspots or run "decode".'),
      };
    }
    if (lowTarget === 'cassette_index.txt') {
      return {
        reply: episode.cassette
          ? `[cassette_index.txt]\nTAPE: ${episode.cassette.label} — ${episode.cassette.title}\nOPENING LINE: ${episode.cassette.transcript[0] ?? '---'}`
          : 'No magnetic cassette registered in this room.',
      };
    }
    if (lowTarget === 'origin_axis.key' && episode.season === 3) {
      return {
        reply: '[origin_axis.key]\nCOIL RATIO 3 : 6 : 9 · SUM 18 · LOOP PERIOD +33 YRS · CARRIER 86.60 MHz',
      };
    }

    // Search SignalOS 2.0 Virtual File System
    const allVisible = getVisibleFiles(state, { dir: 'ALL', showHidden: true });
    const match = allVisible.find(
      (x) =>
        x.file.name.toLowerCase() === lowTarget ||
        `${x.file.dir}/${x.file.name}`.toLowerCase() === lowTarget
    );
    if (match) {
      if (match.locked) {
        const req = CLEARANCE_META[match.file.clearance];
        return {
          sound: 'error',
          reply: `[ACCESS DENIED // REQUIRES ${req.label.toUpperCase()} (${req.code})]\nHint: ${req.unlockHint}`,
        };
      }
      const conflict = match.file.conflictingTimestamp
        ? `\n!! TIMESTAMP CONFLICT: ${match.file.conflictingTimestamp}`
        : '';
      return {
        reply: `[${match.file.dir}/${match.file.name} · ${match.file.modified} · ${match.file.author}]${conflict}\n\n${match.file.content}`,
      };
    }

    return {
      sound: 'error',
      reply: `FILE NOT FOUND: "${target}". Type "ls" to view available files or "search <word>".`,
    };
  }

  if (cmd.startsWith('open ')) {
    const arg = cmd.slice(5).trim();
    const app = SIGNAL_OS_APPS.find(
      (a) =>
        a.id === arg ||
        a.shortLabel.toLowerCase() === arg ||
        a.title.toLowerCase().includes(arg)
    );
    if (!app) {
      return {
        sound: 'error',
        reply: `UNKNOWN APPLICATION "${arg}". Available: ${SIGNAL_OS_APPS.map((a) => a.id).join(', ')}`,
      };
    }
    return {
      action: 'open_app',
      openAppId: app.id,
      reply: `LAUNCHING ${app.title.toUpperCase()}...`,
    };
  }

  if (cmd.startsWith('search ')) {
    const term = cleanRaw.slice(7).trim();
    if (!term) return { reply: 'Usage: search <keyword> (e.g. "search 1953" or "search cabinet")' };
    const hits = getVisibleFiles(state, { dir: 'ALL', query: term, showHidden: true });
    const archHits = CLASSIFIED_ARCHIVE_RECORDS.filter(
      (r) =>
        hasClearance(clearance, r.clearance) &&
        `${r.code} ${r.title} ${r.summary}`.toLowerCase().includes(term.toLowerCase())
    );
    if (hits.length === 0 && archHits.length === 0) {
      return { reply: `SEARCH "${term}": 0 matching accessible records.` };
    }
    const lines = [
      `SEARCH RESULTS FOR "${term}":`,
      ...hits.slice(0, 6).map((h) => `  [FILE] ${h.file.dir}/${h.file.name}${h.locked ? ' (LOCKED)' : ''}`),
      ...archHits.slice(0, 4).map((a) => `  [ARC]  ${a.code} — ${a.title} (${a.year})`),
    ];
    return { reply: lines.join('\n') };
  }

  if (cmd === 'connect' || cmd.startsWith('connect ')) {
    const arg = cmd.slice(7).trim();
    const nodes = getVisibleNetworkNodes(state);
    if (!arg) {
      return {
        reply:
          'VISIBLE MESH NODES:\n' +
          nodes
            .map(
              ({ node, locked, scanned }) =>
                `  ${node.code.padEnd(9, ' ')} ${node.ip.padEnd(11, ' ')} ${node.name} [${locked ? 'LOCKED' : scanned ? 'SCANNED' : node.status}]`
            )
            .join('\n') +
          '\nUse "connect <code|name>" to ping a simulated node.',
      };
    }
    const hit = nodes.find(
      (n) =>
        n.node.code.toLowerCase() === arg ||
        n.node.id.toLowerCase() === arg ||
        n.node.ip === arg ||
        n.node.name.toLowerCase().includes(arg)
    );
    if (!hit) {
      return { sound: 'error', reply: `NODE "${arg}" UNREACHABLE. Run "connect" to list active nodes.` };
    }
    if (hit.locked) {
      const req = CLEARANCE_META[hit.node.clearance];
      return {
        sound: 'error',
        reply: `[HANDSHAKE REFUSED // ${hit.node.code}]\nRequires ${req.label} (${req.code}). ${req.unlockHint}`,
      };
    }
    return {
      sound: hit.node.status === 'PHANTOM' ? 'carrier' : 'pulse',
      scanNodeId: hit.node.id,
      reply:
        `CONNECTED → ${hit.node.code} // ${hit.node.name.toUpperCase()} (${hit.node.ip})\n` +
        `LOCATION: ${hit.node.location} · CLOCK: ${hit.node.yearStamp}\n` +
        (hit.node.impossibleStamp ? `!! ANOMALY: ${hit.node.impossibleStamp}\n` : '') +
        hit.node.scanLog.map((l) => `  > ${l}`).join('\n'),
    };
  }

  if (cmd === 'signal' || cmd.startsWith('signal ')) {
    const arg = cmd.slice(6).trim();
    if (!arg) {
      return {
        reply:
          'MONITORED FREQUENCIES (85.0–92.0 FM):\n' +
          SCANNER_FREQUENCIES.filter(
            (s) => s.minEpisodeIndex === undefined || Math.max(state.currentEpisodeIndex, state.highestEpisodeIndex) >= s.minEpisodeIndex
          )
            .map((s) => `  ${s.freq.toFixed(1)} FM  [${s.classification.padEnd(11, ' ')}]  ${s.label}`)
            .join('\n') +
          '\nUse "signal 86.6" or "open scanner".',
      };
    }
    const f = parseFloat(arg);
    const hit = SCANNER_FREQUENCIES.find((s) => Math.abs(s.freq - f) < 0.08);
    if (!hit) {
      return { reply: `${isNaN(f) ? arg : `${f.toFixed(1)} FM`}: White noise only. Try 86.6, 87.1, or 88.0.` };
    }
    const msg = hit.byEra[episode.year] ?? hit.defaultTransmission;
    return {
      sound: 'carrier',
      reply: `[LOCKED ${hit.freq.toFixed(1)} FM // ${hit.label} · ${hit.classification}]\n${msg}`,
    };
  }

  if (cmd === 'decrypt') {
    const redacted = SIGNAL_OS_FILES.filter((f) => f.redacted);
    return {
      reply:
        'DECRYPTION / REDACTION STATUS:\n' +
        redacted
          .map((f) => {
            const unlocked = hasClearance(clearance, f.clearance);
            return `  - ${f.name}: ${unlocked ? 'READABLE (view unredacted note in File Explorer)' : `SEALED (${CLEARANCE_META[f.clearance].code})`}`;
          })
          .join('\n') +
        '\nUse "auth <token>" when you recover a station key inside documents.',
    };
  }

  if (cmd === 'recover') {
    const rem = RECOVERY_CASES.filter((c) => !os.recoveredFileIds.includes(c.id));
    return {
      action: 'open_app',
      openAppId: 'recovery',
      reply:
        `RECOVERY QUEUE: ${os.recoveredFileIds.length}/${RECOVERY_CASES.length} RESTORED.\n` +
        (rem.length > 0
          ? rem.map((r) => `  [DAMAGED] ${r.sector} — ${r.title}`).join('\n')
          : '  ALL KNOWN SECTORS RECONSTRUCTED.') +
        '\nOpening File Recovery Utility...',
    };
  }

  if (cmd === 'verify') {
    const conflicts = getTemporalLogEntries(state).filter((r) => r.reliability === 'CONFLICTING' || r.reliability === 'ANOMALY');
    return {
      sound: 'pulse',
      reply:
        `INTEGRITY CHECK // SIGNAL_OS v2.0\n` +
        `  CLEARANCE: ${CLEARANCE_META[clearance].label.toUpperCase()} (${CLEARANCE_META[clearance].code})\n` +
        `  EVIDENCE COLLECTED: ${state.discoveredEvidence.length} · THEORIES CONFIRMED: ${state.confirmedTheories.length}\n` +
        `  RECOVERED SECTORS: ${os.recoveredFileIds.length}/${RECOVERY_CASES.length} · SCANNED NODES: ${os.scannedNodes.length}/${NETWORK_NODES.length}\n` +
        `  OPEN TEMPORAL DISCREPANCIES: ${conflicts.length}\n` +
        `  SAVE INTEGRITY: VERIFIED (OFFLINE LOCAL STORE OK)`,
    };
  }

  if (cmd === 'timeline') {
    const rows = getTemporalLogEntries(state);
    return {
      reply:
        `TEMPORAL LOGBOOK (${rows.length} DISCOVERED ENTRIES):\n` +
        rows
          .slice(0, 8)
          .map((r) => `  [${r.year}] ${r.title} (${r.reliability})`)
          .join('\n') +
        (rows.length > 8 ? `\n  ... +${rows.length - 8} more (run "open timelog").` : ''),
    };
  }

  if (cmd === 'archive') {
    const visible = CLASSIFIED_ARCHIVE_RECORDS.filter((r) => hasClearance(clearance, r.clearance));
    return {
      reply:
        `CLASSIFIED ARCHIVE INDEX (${visible.length}/${CLASSIFIED_ARCHIVE_RECORDS.length} ACCESSIBLE):\n` +
        visible
          .slice(0, 8)
          .map((r) => `  ${r.code}  [${r.year}]  ${r.title}`)
          .join('\n') +
        '\nRun "open archives" for full redactions & Caseboard pinning.',
    };
  }

  // Hidden Easter Egg commands
  if (cmd === 'cabinet 06' || cmd === 'cab06') {
    return {
      sound: 'discovery',
      unlockSecretId: 'cab06_diag',
      discoveryLabel: 'Cabinet 06 Fuse Telemetry',
      reply:
        '[EASTER EGG // ORBIT ARCADE CONDUIT B4 DIAGNOSTIC]\n' +
        '  CAB-06 OSCILLATOR: 86.6002 MHz (STAMP: "E.V. 1920")\n' +
        '  CAB-09 WALL MAINS: 0.0V (UNPLUGGED)\n' +
        '  CAB-09 CRT HEATER: 4.8V (INDUCED FROM TUNNEL 04)\n' +
        '  NOTE: "Whoever keeps leaving high scores as EMIL.V—the shop was locked at midnight."',
    };
  }

  if (cmd === 'ghost' || cmd === 'ghost 000') {
    return {
      sound: 'carrier',
      unlockSecretId: 'ghost_ping',
      scanNodeId: 'node_ghost',
      discoveryLabel: 'Ghost Node 000 Handshake',
      reply:
        '[PHANTOM HANDSHAKE // NODE 00.00.00.00 · 2052-11-06 23:33]\n' +
        '"We thought no one answered in 1986. Check the Ghost Network Map — Node 000 is now visible."\n' +
        'KNOWN PERSONNEL SIGNATURES DETECTED: ' +
        PEOPLE.filter((p) => state.unlockedPeople.includes(p.id))
          .map((p) => p.initials)
          .join(' · '),
    };
  }

  if (cmd === 'protocol') {
    const diffMeta = DIFFICULTY_META[puzzleDifficulty];
    const tier = getPuzzleTier(episode.index);
    const stages = getPuzzleStageCount(episode.puzzle.type, puzzleDifficulty);
    return {
      reply:
        `WARDEN PROTOCOL STATUS // ${episode.code}\n` +
        `  ACTIVE MODE: ${diffMeta.label.toUpperCase()} (${diffMeta.code})\n` +
        `  SECTOR TIER: TIER ${tier.roman} — ${tier.label} [${tier.protocolName}]\n` +
        `  ACTIVE LOCK: ${episode.puzzle.title.toUpperCase()} (${stages} STAGE${stages === 1 ? '' : 'S'})\n` +
        `  PARADOX FEEDBACK: ${diffMeta.paradoxPenalty > 0 ? `+${diffMeta.paradoxPenalty} PER FAILED ATTEMPT` : 'DAMPENED (0)'}\n` +
        `  BONUS EVIDENCE: ${diffMeta.bonusEvidence > 0 ? `+${diffMeta.bonusEvidence} + ENCRYPTED INTERCEPT` : 'STANDARD'}\n` +
        `  NOTE: ${tier.loreNote}`,
    };
  }

  if (cmd === 'trace') {
    const doneHs = (state.inspectedHotspots[episode.id] ?? []).length;
    const missingHs = Math.max(0, episode.hotspots.length - doneHs);
    const solved = !!state.puzzleState[episode.puzzle.id]?.solved;
    return {
      sound: 'pulse',
      reply:
        `TRACING ${episode.code} (${episode.locationLabel.toUpperCase()} · ${episode.year})...\n` +
        `  SCENE CLUES: ${doneHs}/${episode.hotspots.length} (${missingHs === 0 ? 'ALL LOGGED' : `${missingHs} REMAINING`})\n` +
        `  OBSTACLE [${episode.puzzle.title}]: ${solved ? 'CLEARED' : 'LOCKED'}\n` +
        `  CASE FILE LINKS: ${state.discoveredLinks.length} CONFIRMED · THEORIES: ${state.confirmedTheories.length}`,
    };
  }

  if (cmd === 'status') {
    return {
      reply:
        episode.terminalLogs?.status ??
        `NODE: ${episode.locationId.toUpperCase()}-${episode.year} // CARRIER: ${episode.frequencyCode} // CLEARANCE: ${CLEARANCE_META[clearance].code} // ROUTE: ${routeId}`,
    };
  }

  if (cmd === 'scan') {
    return {
      reply:
        episode.terminalLogs?.scan ??
        `SCANNING ${episode.year} IRON VEIN...\nACTIVE OBSTACLE: ${episode.puzzle.title.toUpperCase()}\nCLUE: ${episode.puzzle.hints[0]}`,
    };
  }

  if (cmd === 'log') {
    return {
      reply:
        episode.terminalLogs?.log ??
        `EPISODE ${episode.code} · ${state.discoveries.length} FIELD NOTES · ${state.discoveredLinks.length} LINKS CONFIRMED.`,
    };
  }

  if (cmd === 'decode') {
    return {
      reply: episode.terminalLogs?.decode ?? `HINT: ${episode.puzzle.hints[1]}`,
    };
  }

  if (cmd === 'years') {
    return {
      reply: 'RECURRENCE AXIS (+33 YRS): 1920 [MILL] ↔ 1953 [EXCAVATION] ↔ 1986 [SIGNAL] ↔ 2019 [RELAY]',
    };
  }

  if (cmd === 'dossier') {
    const label = (state.playerName || 'INVESTIGATOR').toUpperCase();
    return {
      reply: `INVESTIGATOR: ${label} // CLEARANCE ${CLEARANCE_META[clearance].code} // TRUST ${state.stats.trust} // FEAR ${state.stats.fear} // EVIDENCE ${state.stats.evidence} // PARADOX ${state.stats.paradox}`,
    };
  }

  if (cmd === 'freq 86.6' || cmd === '86.6') {
    return {
      sound: 'carrier',
      reply: 'CARRIER LOCKED AT 86.60 MHz. ECHO DELAY: -33 YEARS. "HOLD THE LINE, DANIEL."',
    };
  }

  if (cmd === 'morse 33') {
    return {
      sound: 'discovery',
      discoveryLabel: '1953 Survey Keyer Dump',
      reply:
        '[INTERCEPT // 87.1 FM · NOV 1953]\n"BULKHEAD 04 REMAINS 78°F AT MIDNIGHT. WATCHMAN ORDERED TO STOP LOGGING KNOCKING FROM THE NORTH SIDE. SIGNED — FOREMAN K."',
    };
  }

  if (cmd === 'echo 1920') {
    return {
      sound: 'discovery',
      discoveryLabel: 'Old Mill Spark-Gap Cylinder',
      reply:
        '[INTERCEPT // 87.5 FM · NOV 07, 1920]\n"COIL RATIO 3:6:9 EXCEEDED 40 WATTS WITHOUT BATTERY. THREE YEARS ECHOED BACK: 1953, 1986, 2019. SEALING ROOM AT DAWN. — E. VANCE"',
    };
  }

  if (cmd === 'vault 04') {
    return {
      sound: 'discovery',
      discoveryLabel: 'Ward C Dental File #33',
      reply:
        '[INTERCEPT // 88.4 FM · COUNTY CLINIC 1953]\n"SUBJECT #33 MOLAR FILLING: SYNTHETIC POLYMER COMPOSITE (EST. 1979+). ENVELOPE REMOVED BY INSP. H. VOSS, 1979-11-04."',
    };
  }

  if (cmd === 'backmask') {
    return {
      sound: 'discovery',
      discoveryLabel: 'Reversed Sub-Carrier Log',
      reply:
        '[INTERCEPT // PHASE-INVERTED TAPE TRACK]\n"SECOND FOOTSTEPS ON RIVER ROAD MOVED BACKWARD IN TIME. CHECK 0.5× SLOW SPEED ON DANIEL’S TAPE AND REVERSE ON THE 2019 RELAY."',
    };
  }

  if (cmd === 'zero beat') {
    return {
      sound: 'carrier',
      grantAuthCode: 'ZERO-BEAT',
      discoveryLabel: 'Zero-Beat Null Calibration',
      reply:
        '[ORIGIN PROTOCOL // ZERO-BEAT ALIGNMENT]\nWHEN TWO OPPOSING 86.6 MHz CARRIERS MEET AT EXACTLY 02:12, PHASE DIFFERENCE = 180°. ADMIN CLEARANCE TOKEN APPLIED (ZERO-BEAT).',
    };
  }

  if (cmd === 'unlock arcade') {
    return {
      action: 'unlock_arcade',
      reply: 'ORBIT ARCADE FREE-PLAY OVERRIDE ENABLED. ALL 8 CABINETS ACCESSIBLE.',
    };
  }

  const suggestion = getTerminalAutocomplete(cmd.slice(0, 3), state, cwd)[0];
  return {
    sound: 'error',
    reply:
      `UNKNOWN COMMAND "${raw}". Type "help" or "ls" for available commands.` +
      (suggestion ? ` Did you mean "${suggestion}"?` : ''),
  };
}
