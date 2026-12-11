# DARK SERIES: SIGNAL 1986

An atmospheric, three-season interactive temporal mystery game about radio carriers at `86.6 MHz`, 33-year time fractures (`1920` · `1953` · `1986` · `2019`), forensic evidence deduction, retro computer forensics, and irreversible choices.

---

## Overview

Set in the quiet logging and substation town of Blackwood across four intersecting timelines, **DARK SERIES: SIGNAL 1986** puts you in the role of an investigator tracing the disappearance of Daniel at `02:12` on November 7, 1986.

### Core Features

- **3 Seasons · 15 Episodes · 6 Canonical Endings:** Branching narrative across *Season 1 (The Signal)*, *Season 2 (The Loop)*, and *Season 3 (The Origin)* with a full replayable Second Cycle (`NG+`) carryover system.
- **Interactive Scene Investigation:** Dual layout modes (*Compact Cockpit* and *Classic Feed*), room-by-room exploration, UV/brass flashlight sweeps (`F`), hotspot radar pulses (`V`), and ambient interactive props.
- **Case File & Deduction Board:** Drag-and-drop evidence board, red-thread causal linking, contradiction confrontations, testable false trails, sealed document de-redaction, and case theories.
- **Analog Forensics Tools:**
  - **Pocket Dead-Band Radio (`R`):** Continuous analog FM tuning (`86.6 FM` and cross-era sub-carriers).
  - **Portable Cassette Deck:** Forward, reverse (`REV`), half-speed (`0.5×`) back-masked sub-tracks, and persistent background mini-player.
  - **Signal_OS Workstation:** Multi-window retro OS featuring File Explorer, Terminal `2.0`, Audio Forensics, Photo Forensics, Signal Scanner, File Recovery, Ghost Network Map, Personnel Database, Temporal Logbook, and **Surveillance Centre** CCTV review.
  - **Orbit Arcade:** Nine playable retro CRT cabinets with progressive secrets tied into the core mystery.
- **Procedural Audio & Accessibility:** Zero-dependency Web Audio synthesizer (ambient weather, carrier hums, mechanical clicks, voice readout captions), High Visibility mode, Reduced Motion, Dyslexia-friendly typography toggle (`Atkinson Hyperlegible`), and three adaptive puzzle difficulty tiers (*Listener*, *Investigator*, *Archivist*).
- **Social Sharing & Operator Analytics:** Episode share cards with deep-link attribution (`?ep=<id>&ref=share`), Global Signal Relay map (`d3-geo` + `world-atlas` coarse city hubs), and an authenticated Owner Telemetry dashboard.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons, `d3-geo` / `topojson-client`
- **Backend / Dev Server:** Express 5 (`server.ts`) serving Vite middleware in development and static assets + telemetry/relay APIs in production
- **Persistence:** Client-side `localStorage` autosave with schema normalization, save export/import, and Second Cycle carryover
- **PWA Support:** `vite-plugin-pwa` offline precaching & web app manifest

---

## Local Development

```bash
# Install dependencies
npm install

# Start development server (Express + Vite on port 3000)
npm run dev

# Run integrity & game-logic verification suites
npm test

# Typecheck
npm run lint

# Build for production
npm run build

# Start production server
npm start
```

Configure optional runtime variables using `.env.example` before deploying.

---

## Intellectual Property & License

```text
Copyright © 2026 Lawi Osino Odera. All Rights Reserved.

DARK SERIES: SIGNAL 1986

This software, including its original source code, narrative, characters,
artwork, visual design, puzzles and associated creative materials, is
proprietary intellectual property.

No part of this project may be copied, reproduced, modified, redistributed,
commercially exploited or republished without prior written permission from
the copyright holder.

Unauthorized redistribution or creation of derivative works is prohibited,
except where expressly permitted by applicable law.

All rights reserved.
```

See [LICENSE](./LICENSE) for the full proprietary license terms.
