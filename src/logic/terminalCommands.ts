import { ARCADE_MYSTERY_SECRETS } from '../data/benchmarkEnrichments';
import {
  DIFFICULTY_META,
  WARDEN_PROTOCOL_LOG,
  getPuzzleStageCount,
  getPuzzleTier,
} from '../data/puzzleLore';
import type { EpisodeDef, GameState, PuzzleDifficulty, RouteId } from '../types/game';

export interface TerminalCommandInput {
  raw: string;
  state: GameState;
  episode: EpisodeDef;
  routeId: RouteId;
  puzzleDifficulty: PuzzleDifficulty;
}

export interface TerminalCommandResult {
  reply: string;
  action?: 'clear' | 'exit' | 'unlock_arcade';
  sound?: 'pulse' | 'carrier' | 'discovery';
  discoveryLabel?: string;
}

export function evaluateTerminalCommand({
  raw,
  state,
  episode,
  routeId,
  puzzleDifficulty,
}: TerminalCommandInput): TerminalCommandResult {
  const cmd = raw.toLowerCase().trim();

  if (cmd === 'clear') {
    return { reply: 'SIGNAL_OS // BUFFER CLEARED', action: 'clear' };
  }
  if (cmd === 'exit' || cmd === 'quit' || cmd === 'close' || cmd === 'q') {
    return { reply: '', action: 'exit' };
  }

  const unlockedSecretsList = ARCADE_MYSTERY_SECRETS.filter((s) =>
    state.unlockedArcadeSecrets.includes(s.id)
  );
  const matchedSecret = ARCADE_MYSTERY_SECRETS.find((s) => s.terminalCmd === cmd);

  if (cmd === 'help') {
    const secretHelp =
      unlockedSecretsList.length > 0
        ? `\nUNLOCKED ARCADE INTERCEPTS: ${unlockedSecretsList.map((s) => s.terminalCmd).join(' | ')}`
        : '';
    const radioCmds = [
      (state.tunedFrequencies ?? []).includes('st_871_morse') ? 'morse 33' : null,
      (state.tunedFrequencies ?? []).includes('st_875_emil') ? 'echo 1920' : null,
      (state.tunedFrequencies ?? []).includes('st_884_numbers') ? 'vault 04' : null,
      (state.reversedTapes ?? []).includes('tape_river') || (state.tunedFrequencies ?? []).includes('st_899_mirror') ? 'backmask' : null,
      (state.reversedTapes ?? []).includes('tape_null_echo') ? 'zero beat' : null,
    ].filter(Boolean) as string[];
    const radioHelp =
      radioCmds.length > 0 ? `\nRADIO / TAPE INTERCEPTS: ${radioCmds.join(' | ')}` : '';
    return {
      reply:
        'COMMANDS: help | ls | cat <file> | protocol | trace | status | scan | log | decode | years | dossier | freq 86.6 | unlock arcade | clear | exit' +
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

  if (cmd === 'ls' || cmd === 'dir') {
    const files = [
      'carrier_866.log',
      'iron_vein.map',
      'warden_protocol.txt',
      'clue_fragment.enc',
      ...(episode.cassette ? ['cassette_index.txt'] : []),
      ...(episode.season === 3 ? ['origin_axis.key'] : []),
    ];
    return {
      reply:
        `DIRECTORY /BLACKWOOD/${episode.year}/${episode.locationId.toUpperCase()}:\n` +
        files.map((f) => `  - ${f}`).join('\n') +
        '\nUse "cat <filename>" to inspect.',
    };
  }

  if (cmd.startsWith('cat ')) {
    const target = cmd.slice(4).trim();
    if (target === 'carrier_866.log') {
      return {
        reply: `[carrier_866.log]\nFREQ: ${episode.frequencyCode} · ERA: ${episode.year}\nLOCATION: ${episode.locationLabel}\nECHO: "${episode.echoText}"`,
      };
    }
    if (target === 'iron_vein.map') {
      return {
        reply: `[iron_vein.map]\nPRIMARY FAULT AXIS: OLD MILL (1920) → SUBSTATION (1953) → TUNNEL 04 (1986) → RELAY BUNKER (2019)\nACTIVE NODES CHARTED: ${state.unlockedLocations.length}/10`,
      };
    }
    if (target === 'warden_protocol.txt') {
      return {
        reply: `[${WARDEN_PROTOCOL_LOG.code}]\n${WARDEN_PROTOCOL_LOG.title.toUpperCase()}\n${WARDEN_PROTOCOL_LOG.author}\n\n${WARDEN_PROTOCOL_LOG.body}`,
      };
    }
    if (target === 'clue_fragment.enc') {
      const clues = state.puzzleState[episode.puzzle.id]?.discoveredClues ?? [];
      return {
        reply:
          `[clue_fragment.enc // ${episode.puzzle.title.toUpperCase()}]\n` +
          (clues.length > 0
            ? clues.map((c, i) => `  0${i + 1}. ${c}`).join('\n')
            : '  No field clues attached yet. Inspect scene hotspots or run "decode".'),
      };
    }
    if (target === 'cassette_index.txt') {
      return {
        reply: episode.cassette
          ? `[cassette_index.txt]\nTAPE: ${episode.cassette.label} — ${episode.cassette.title}\nOPENING LINE: ${episode.cassette.transcript[0] ?? '---'}`
          : 'No magnetic cassette registered in this room.',
      };
    }
    if (target === 'origin_axis.key' && episode.season === 3) {
      return {
        reply: '[origin_axis.key]\nCOIL RATIO 3 : 6 : 9 · SUM 18 · LOOP PERIOD +33 YRS · CARRIER 86.60 MHz',
      };
    }
    return {
      reply: `FILE NOT FOUND: "${target}". Type "ls" to view available files.`,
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
        `NODE: ${episode.locationId.toUpperCase()}-${episode.year} // CARRIER: ${episode.frequencyCode} // ROUTE: ${routeId}`,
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
      reply: `INVESTIGATOR: ${label} // TRUST ${state.stats.trust} // FEAR ${state.stats.fear} // EVIDENCE ${state.stats.evidence} // PARADOX ${state.stats.paradox}`,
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
      discoveryLabel: 'Zero-Beat Null Calibration',
      reply:
        '[ORIGIN PROTOCOL // ZERO-BEAT ALIGNMENT]\nWHEN TWO OPPOSING 86.6 MHz CARRIERS MEET AT EXACTLY 02:12, PHASE DIFFERENCE = 180°. CONFIRM ALL KEY THEORIES IN YOUR CASE FILE TO UNSEAL TRUE ORIGIN.',
    };
  }

  if (cmd === 'unlock arcade') {
    return {
      action: 'unlock_arcade',
      reply: 'ORBIT ARCADE FREE-PLAY OVERRIDE ENABLED. ALL 8 CABINETS ACCESSIBLE.',
    };
  }

  return {
    reply: `UNKNOWN COMMAND "${raw}". Type "help" or "ls" for available commands.`,
  };
}
