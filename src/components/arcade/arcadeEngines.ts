import type { ArcadeGameId } from '../../types/game';
import { soundEngine } from '../../audio/soundEngine';

export interface ArcadeAnomalyEvent {
  seq: number;
  milestone: number;
  code: string;
  text: string;
}

export interface ArcadeHudSnapshot {
  score: number;
  round: number;
  combo: number;
  modifier: string;
  driveFragments?: number;
  anomalyEvent?: ArcadeAnomalyEvent;
  gameOver?: { title: string; subtitle: string; won?: boolean; stageReached?: number };
}

export interface ArcadeInputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  action: boolean;
  mouseX: number | null; // 0..960
  mouseY: number | null; // 0..540
}

export interface ArcadeEngineInstance {
  update: (dt: number, input: ArcadeInputState) => void;
  draw: (ctx: CanvasRenderingContext2D) => void;
  drawAttract?: (ctx: CanvasRenderingContext2D, t: number) => void;
  onKeyPress: (key: 'left' | 'right' | 'up' | 'down' | 'action') => void;
  onCanvasClick: (x: number, y: number) => void;
  getHud: () => ArcadeHudSnapshot;
}

const W = 960;
const H = 540;
const BG = '#07090d';
const INK = '#e6eaef';
const MUTED = '#667282';
const AMBER = '#d99b43';
const AMBER_HI = '#f4cf8b';
const TEAL = '#5ba4a4';
const TEAL_HI = '#9ee0d8';
const RUST = '#c75a4a';
const EMERALD = '#6bc497';

const isReducedMotion = () =>
  typeof document !== 'undefined' && document.documentElement.dataset.reducedMotion === 'true';

/* ---------- Shared Arcade "Juice" + 86.6 FM Anomaly Bleed System ---------- */
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  char?: string;
}

interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  big?: boolean;
}

const ANOMALY_MILESTONES: { score: number; code: string; text: string }[] = [
  {
    score: 212,
    code: '02:12 · 86.6 FM BLEED',
    text: 'CABINET 06 SYNC — "DANIEL LEFT A THIRD TOKEN WARM."',
  },
  {
    score: 330,
    code: '33-YR CYCLE · 86.6 FM',
    text: 'EPROM ECHO — "SUBSTATION VAULT B CORRIDOR DETECTED."',
  },
  {
    score: 866,
    code: 'CARRIER LOCK · 86.6 FM',
    text: 'P2 · 2019 — "GRIEF IS A STANDING WAVE. KEEP LISTENING."',
  },
];

function createJuiceSystem() {
  const particles: Particle[] = [];
  const popups: FloatingPopup[] = [];
  let hitStop = 0;
  let flashAlpha = 0;
  let flashColor = AMBER;
  let anomalyTimer = 0;
  let anomalySeq = 0;
  let activeAnomaly: ArcadeAnomalyEvent | undefined;
  const crossed = new Set<number>();

  const spawnBurst = (
    x: number,
    y: number,
    color: string,
    count = 10,
    speed = 160,
    chars?: string[]
  ) => {
    const cap = isReducedMotion() ? Math.min(4, count) : count;
    for (let i = 0; i < cap; i++) {
      if (particles.length >= 150) particles.shift();
      const ang = (Math.PI * 2 * i) / cap + (Math.random() - 0.5) * 0.6;
      const spd = speed * (0.45 + Math.random() * 0.75);
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.32 + Math.random() * 0.28,
        maxLife: 0.6,
        size: 2 + Math.random() * 3,
        color,
        char: chars ? chars[i % chars.length] : undefined,
      });
    }
  };

  const spawnPopup = (x: number, y: number, text: string, color = AMBER_HI, big = false) => {
    if (popups.length >= 16) popups.shift();
    popups.push({
      x: Math.max(70, Math.min(W - 70, x)),
      y: Math.max(40, Math.min(H - 30, y)),
      text,
      color,
      life: big ? 1.1 : 0.78,
      maxLife: big ? 1.1 : 0.78,
      big,
    });
  };

  const freeze = (sec = 0.032) => {
    if (isReducedMotion()) return;
    hitStop = Math.max(hitStop, sec);
  };

  const flash = (color: string, alpha = 0.16) => {
    if (isReducedMotion()) return;
    flashColor = color;
    flashAlpha = Math.max(flashAlpha, alpha);
  };

  /** Checks canon milestones (212 / 330 / 866) once per run; returns bonus points (+33) if triggered. */
  const checkAnomaly = (score: number): number => {
    for (const m of ANOMALY_MILESTONES) {
      if (score >= m.score && !crossed.has(m.score)) {
        crossed.add(m.score);
        anomalySeq += 1;
        activeAnomaly = {
          seq: anomalySeq,
          milestone: m.score,
          code: m.code,
          text: m.text,
        };
        anomalyTimer = isReducedMotion() ? 1.0 : 1.45;
        flash(TEAL_HI, 0.2);
        soundEngine.playArcadeAnomaly();
        spawnPopup(W / 2, 108, '+33 CARRIER BONUS', TEAL_HI, true);
        return 33;
      }
    }
    return 0;
  };

  /** Updates FX. Returns true while frozen in hit-stop. */
  const tick = (dt: number): boolean => {
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 0.9);
    if (anomalyTimer > 0) anomalyTimer = Math.max(0, anomalyTimer - dt);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    }

    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.life -= dt;
      if (pop.life <= 0) {
        popups.splice(i, 1);
        continue;
      }
      pop.y -= 36 * dt;
    }

    if (hitStop > 0) {
      hitStop = Math.max(0, hitStop - dt);
      return true;
    }
    return false;
  };

  const drawOverlay = (ctx: CanvasRenderingContext2D) => {
    const reduced = isReducedMotion();
    // Particles with subtle CRT phosphor bloom
    for (const p of particles) {
      const a = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      if (!reduced && p.size >= 3) {
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 7;
      }
      if (p.char) {
        ctx.font = 'bold 13px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(p.char, p.x, p.y);
      } else {
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      ctx.restore();
    }

    // Floating score popups with phosphor halo
    for (const pop of popups) {
      const a = Math.max(0, Math.min(1, pop.life / pop.maxLife));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = pop.big ? 'bold 15px monospace' : 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(7,9,13,0.85)';
      ctx.fillText(pop.text, pop.x + 1, pop.y + 1);
      if (!reduced) {
        ctx.shadowColor = pop.color;
        ctx.shadowBlur = pop.big ? 12 : 7;
      }
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    // Subtle impact screen flash
    if (flashAlpha > 0.005) {
      ctx.save();
      ctx.globalAlpha = flashAlpha;
      ctx.fillStyle = flashColor;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    // 86.6 FM Cabinet 06 anomaly glitch strip
    if (anomalyTimer > 0 && activeAnomaly) {
      const ratio = Math.min(1, anomalyTimer / 0.35);
      const jitter = isReducedMotion() ? 0 : (Math.random() - 0.5) * 6;
      ctx.save();
      ctx.globalAlpha = ratio * 0.94;
      if (!isReducedMotion()) {
        for (let i = 0; i < 4; i++) {
          const gy = Math.random() * H;
          ctx.fillStyle = i % 2 === 0 ? 'rgba(91,164,164,0.16)' : 'rgba(217,155,67,0.12)';
          ctx.fillRect(0, gy, W, 2 + Math.random() * 4);
        }
      }
      const bx = W / 2 - 285 + jitter;
      const by = 44;
      ctx.fillStyle = 'rgba(6, 15, 19, 0.92)';
      ctx.fillRect(bx, by, 570, 42);
      ctx.strokeStyle = TEAL_HI;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, by, 570, 42);
      ctx.fillStyle = AMBER_HI;
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${activeAnomaly.code} · +33 BONUS`, W / 2 + jitter, by + 16);
      ctx.fillStyle = TEAL_HI;
      ctx.font = '11px monospace';
      ctx.fillText(activeAnomaly.text, W / 2 + jitter, by + 32);
      ctx.restore();
    }
  };

  return {
    spawnBurst,
    spawnPopup,
    freeze,
    flash,
    checkAnomaly,
    tick,
    drawOverlay,
    getAnomaly: () => activeAnomaly,
  };
}

/* ---------- Utility: Procedural odd-dimension maze generator ---------- */
function generateMaze(cols: number, rows: number): number[][] {
  const grid = Array.from({ length: rows }, () => Array(cols).fill(1));
  const dirs = [
    [0, -2],
    [2, 0],
    [0, 2],
    [-2, 0],
  ];
  const carve = (cx: number, cy: number) => {
    grid[cy][cx] = 0;
    const shuffled = [...dirs].sort(() => Math.random() - 0.5);
    for (const [dx, dy] of shuffled) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx > 0 && nx < cols - 1 && ny > 0 && ny < rows - 1 && grid[ny][nx] === 1) {
        grid[cy + dy / 2][cx + dx / 2] = 0;
        carve(nx, ny);
      }
    }
  };
  carve(1, 1);
  for (let i = 0; i < Math.floor((cols * rows) / 26); i++) {
    const rx = 1 + Math.floor(Math.random() * (cols - 2));
    const ry = 1 + Math.floor(Math.random() * (rows - 2));
    if (grid[ry][rx] === 1) grid[ry][rx] = 0;
  }
  grid[1][1] = 0;
  grid[rows - 2][cols - 2] = 0;
  return grid;
}

/* ---------- 00 · FLAGSHIP: BLACKWOOD MAZE (7 STAGES) ---------- */
function createMazeEngine(): ArcadeEngineInstance {
  const STAGE_MODS = [
    'CLEAR NIGHT',
    'PINE FOG',
    'FALSE COMPASS',
    'SONAR PULSE',
    'SHIFTING WALLS',
    'ECHO TRAIL',
    'FINAL PURSUIT',
  ];
  const juice = createJuiceSystem();
  let stage = 1;
  let score = 0;
  let cols = 15;
  let rows = 9;
  let grid = generateMaze(cols, rows);
  let px = 1;
  let py = 1;
  let vpx = 1;
  let vpy = 1;
  let pulseTimer = 0;
  let sonarRing = 0; // 0..1 expansion animation
  let shiftTimer = 0;
  let chaserTimer = 0;
  let heartTimer = 0;
  let stageElapsed = 0;
  let stageBanner = 1.6;
  let elapsed = 0;
  let chaser: { x: number; y: number } | null = null;
  let vcx = 1;
  let vcy = 1;
  let visited = new Set<string>();
  let shards: { x: number; y: number; taken: boolean }[] = [];
  let gameOver: ArcadeHudSnapshot['gameOver'];
  let moveCooldown = 0;
  let facingX = 1;
  let facingY = 0;

  const cellMetrics = () => {
    const cell = Math.min(Math.floor(860 / cols), Math.floor(445 / rows));
    const ox = Math.floor((W - cols * cell) / 2);
    const oy = Math.floor((H - rows * cell) / 2) + 12;
    return { cell, ox, oy };
  };

  const addScore = (pts: number) => {
    score += pts;
    score += juice.checkAnomaly(score);
  };

  const setupStage = (s: number) => {
    stage = s;
    cols = s <= 2 ? 15 : s <= 4 ? 19 : 21;
    rows = s <= 2 ? 9 : s <= 4 ? 11 : 13;
    grid = generateMaze(cols, rows);
    px = 1;
    py = 1;
    vpx = 1;
    vpy = 1;
    visited = new Set(['1,1']);
    pulseTimer = 2.0;
    sonarRing = 0.01;
    shiftTimer = 0;
    chaserTimer = 0;
    heartTimer = 0;
    stageElapsed = 0;
    stageBanner = 1.6;
    chaser = s >= 6 ? { x: cols - 2, y: 1 } : null;
    if (chaser) {
      grid[chaser.y][chaser.x] = 0;
      vcx = chaser.x;
      vcy = chaser.y;
    }
    shards = [];
    for (let i = 0; i < 3 + s; i++) {
      let tries = 0;
      while (tries < 60) {
        const sx = 1 + Math.floor(Math.random() * (cols - 2));
        const sy = 1 + Math.floor(Math.random() * (rows - 2));
        if (grid[sy][sx] === 0 && !(sx === 1 && sy === 1) && !(sx === cols - 2 && sy === rows - 2)) {
          if (!shards.some((sh) => sh.x === sx && sh.y === sy)) {
            shards.push({ x: sx, y: sy, taken: false });
            break;
          }
        }
        tries++;
      }
    }
  };

  setupStage(1);

  const tryMove = (dx: number, dy: number) => {
    if (gameOver) return;
    const nx = px + dx;
    const ny = py + dy;
    if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) return;
    if (grid[ny][nx] === 0) {
      px = nx;
      py = ny;
      facingX = dx;
      facingY = dy;
      visited.add(`${px},${py}`);
      soundEngine.playArcadeBlip(320 + stage * 30, 0.028);
      const { cell, ox, oy } = cellMetrics();
      const cx = ox + px * cell + cell / 2;
      const cy = oy + py * cell + cell / 2;

      for (const sh of shards) {
        if (!sh.taken && sh.x === px && sh.y === py) {
          sh.taken = true;
          addScore(45);
          soundEngine.playArcadeBlip(780, 0.065);
          juice.spawnBurst(cx, cy, AMBER_HI, 11, 130);
          juice.spawnPopup(cx, cy - 10, '+45', AMBER_HI);
        }
      }

      if (px === cols - 2 && py === rows - 2) {
        const timeBonus = Math.max(0, Math.round(140 - stageElapsed * 3.5));
        const stageBonus = 150 + stage * 40;
        addScore(stageBonus + timeBonus);
        juice.spawnBurst(cx, cy, TEAL_HI, 18, 190);
        juice.flash(TEAL_HI, 0.14);
        soundEngine.playArcadeChord([329.63, 440, 554.37, 659.25]);
        if (stage >= 7) {
          soundEngine.playPuzzleSolved('Blackwood Maze cleared — all 7 stages complete');
          gameOver = {
            title: 'BLACKWOOD CLEARED',
            subtitle: `All 7 temporal stages survived. Final score ${score}.`,
            won: true,
            stageReached: 7,
          };
        } else {
          juice.spawnPopup(
            W / 2,
            H / 2 - 20,
            `STAGE ${stage} CLEAR · +${stageBonus + timeBonus}`,
            TEAL_HI,
            true
          );
          setupStage(stage + 1);
        }
      }
    } else {
      soundEngine.playArcadeBlip(125, 0.025);
    }
  };

  const triggerSonar = () => {
    if (gameOver) return;
    pulseTimer = 2.1;
    sonarRing = 0.01;
    soundEngine.playPulse();
  };

  const drawScene = (ctx: CanvasRenderingContext2D, attractT?: number) => {
    const t = attractT ?? elapsed;
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);

    // Subtle radar contour rings & compass ticks background
    const reduced = isReducedMotion();
    ctx.save();
    ctx.strokeStyle = 'rgba(91, 164, 164, 0.08)';
    ctx.lineWidth = 1;
    for (let r = 80; r <= 420; r += 85) {
      ctx.beginPath();
      ctx.arc(W / 2, H / 2 + 12, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(217, 155, 67, 0.1)';
    for (let a = 0; a < 12; a++) {
      const ang = (a * Math.PI) / 6 + (reduced ? 0 : t * 0.04);
      ctx.beginPath();
      ctx.moveTo(W / 2 + Math.cos(ang) * 320, H / 2 + 12 + Math.sin(ang) * 320);
      ctx.lineTo(W / 2 + Math.cos(ang) * 336, H / 2 + 12 + Math.sin(ang) * 336);
      ctx.stroke();
    }
    ctx.restore();

    const { cell, ox, oy } = cellMetrics();
    const isFog = stage === 2 || stage === 4 || stage >= 6;
    const visRadius = stage === 4 ? (pulseTimer > 0 ? 18 : 2.3) : pulseTimer > 0 ? 8.5 : 3.2;

    // Header bar
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = AMBER;
    ctx.fillText(`STAGE 0${stage}/07 · ${STAGE_MODS[stage - 1]}`, ox, 26);

    // Stage 3 false compass warning / indicator
    if (stage === 3 && attractT === undefined) {
      const fakeAng = Math.sin(t * 2.4) * Math.PI;
      ctx.fillStyle = RUST;
      ctx.font = '11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        `COMPASS DRIFT ${Math.round(((fakeAng * 180) / Math.PI + 360) % 360)}° · USE SONAR`,
        W / 2,
        26
      );
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = MUTED;
    ctx.font = '11px monospace';
    const takenCount = shards.filter((s) => s.taken).length;
    ctx.fillText(`SHARDS ${takenCount}/${shards.length} · SPACE/TAP: SONAR`, ox + cols * cell, 26);

    // Outer tactical maze bezel
    ctx.strokeStyle = 'rgba(58, 78, 102, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox - 4, oy - 4, cols * cell + 8, rows * cell + 8);

    // Maze cells with blueprint bevels
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const d = Math.hypot(x - vpx, y - vpy);
        let alpha = 1;
        if (attractT === undefined && isFog) {
          if (d > visRadius) alpha = visited.has(`${x},${y}`) ? 0.17 : 0.06;
          else alpha = Math.max(0.28, 1 - (d / visRadius) * 0.58);
        }
        const rx = ox + x * cell;
        const ry = oy + y * cell;

        if (grid[y][x] === 1) {
          ctx.fillStyle = `rgba(30, 42, 56, ${alpha})`;
          ctx.fillRect(rx + 1, ry + 1, cell - 2, cell - 2);
          if (alpha > 0.25) {
            ctx.fillStyle = `rgba(98, 130, 162, ${(alpha * 0.26).toFixed(3)})`;
            ctx.fillRect(rx + 1, ry + 1, cell - 2, 2);
            ctx.strokeStyle = `rgba(14, 21, 30, ${(alpha * 0.7).toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.strokeRect(rx + 4, ry + 4, cell - 8, cell - 8);
          }
        } else {
          ctx.fillStyle = `rgba(10, 15, 22, ${Math.max(0.2, alpha)})`;
          ctx.fillRect(rx, ry, cell, cell);
          // Visited breadcrumb dot
          if (attractT === undefined && visited.has(`${x},${y}`) && !(x === px && y === py)) {
            ctx.fillStyle = `rgba(217, 155, 67, ${Math.min(0.38, alpha * 0.5)})`;
            ctx.beginPath();
            ctx.arc(rx + cell / 2, ry + cell / 2, Math.max(1.5, cell * 0.075), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    // Directional flashlight beam cone + ambient lantern halo around player
    const pcx = ox + vpx * cell + cell / 2;
    const pcy = oy + vpy * cell + cell / 2;
    if (attractT === undefined) {
      const grad = ctx.createRadialGradient(pcx, pcy, cell * 0.2, pcx, pcy, cell * (isFog ? 4.0 : 2.8));
      grad.addColorStop(0, 'rgba(244, 207, 139, 0.2)');
      grad.addColorStop(1, 'rgba(244, 207, 139, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(ox, oy, cols * cell, rows * cell);

      const dirAng = Math.atan2(facingY, facingX);
      const coneLen = cell * (isFog ? 4.4 : 3.1);
      const coneGrad = ctx.createRadialGradient(pcx, pcy, 4, pcx, pcy, coneLen);
      coneGrad.addColorStop(0, 'rgba(255, 232, 182, 0.22)');
      coneGrad.addColorStop(1, 'rgba(244, 207, 139, 0)');
      ctx.save();
      ctx.beginPath();
      ctx.rect(ox, oy, cols * cell, rows * cell);
      ctx.clip();
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(pcx, pcy);
      ctx.arc(pcx, pcy, coneLen, dirAng - 0.38, dirAng + 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Expanding sonar wave ring (dual concentric rings)
    if (sonarRing > 0 && sonarRing < 1 && attractT === undefined) {
      const maxR = Math.hypot(cols * cell, rows * cell) * 0.72;
      ctx.save();
      ctx.strokeStyle = `rgba(158, 224, 216, ${(1 - sonarRing) * 0.7})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(pcx, pcy, sonarRing * maxR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(244, 207, 139, ${(1 - sonarRing) * 0.35})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(pcx, pcy, Math.max(4, (sonarRing - 0.12) * maxR), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Stage 3 false phantom exit beacon (only visible when sonar isn't actively clarifying)
    if (stage === 3 && attractT === undefined && pulseTimer <= 0.2) {
      const fx = ox + (cols - 2) * cell + cell / 2;
      const fy = oy + 1 * cell + cell / 2;
      const pulse = 0.25 + 0.2 * Math.sin(t * 7);
      ctx.strokeStyle = `rgba(217, 155, 67, ${pulse})`;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(fx - cell * 0.28, fy - cell * 0.28, cell * 0.56, cell * 0.56);
    }

    // Real Exit Relay
    const ex = ox + (cols - 2) * cell;
    const ey = oy + (rows - 2) * cell;
    const exitPulse = reduced ? 0.85 : 0.7 + 0.3 * Math.sin(t * 4.5);
    ctx.fillStyle = `rgba(91, 164, 164, ${(0.26 * exitPulse).toFixed(3)})`;
    ctx.fillRect(ex + 2, ey + 2, cell - 4, cell - 4);
    ctx.strokeStyle = TEAL_HI;
    ctx.lineWidth = 2;
    ctx.strokeRect(ex + 4, ey + 4, cell - 8, cell - 8);
    ctx.fillStyle = TEAL_HI;
    ctx.font = `bold ${Math.max(9, Math.floor(cell * 0.26))}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', ex + cell / 2, ey + cell / 2 + 4);

    // Frequency shards with rotating chamfer outer reticle
    for (const sh of shards) {
      if (sh.taken) continue;
      const d = Math.hypot(sh.x - vpx, sh.y - vpy);
      if (attractT === undefined && isFog && d > visRadius + 0.5) continue;
      const sx = ox + sh.x * cell + cell / 2;
      const sy = oy + sh.y * cell + cell / 2;
      const bob = reduced ? 0 : Math.sin(t * 5 + sh.x + sh.y) * 2;
      const r = Math.max(4, cell * 0.16);
      ctx.save();
      ctx.translate(sx, sy + bob);
      ctx.strokeStyle = 'rgba(158, 224, 216, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.rotate(reduced ? Math.PI / 4 : t * 2.2);
      ctx.strokeRect(-r * 1.4, -r * 1.4, r * 2.8, r * 2.8);
      ctx.rotate(-t * 2.2 + Math.PI / 4);
      ctx.fillStyle = AMBER_HI;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-r * 0.35, -r * 0.35, r * 0.7, r * 0.7);
      ctx.restore();
    }

    // Chaser (Stages 6 & 7) with pulsing dread rings & core slit
    if (chaser && attractT === undefined) {
      const chx = ox + vcx * cell + cell / 2;
      const chy = oy + vcy * cell + cell / 2;
      const dist = Math.hypot(chaser.x - px, chaser.y - py);
      if (dist <= 3.6) {
        const danger = (1 - dist / 3.8) * (reduced ? 0.16 : 0.14 + 0.1 * Math.sin(t * 9));
        ctx.fillStyle = `rgba(199, 90, 74, ${danger})`;
        ctx.fillRect(0, 0, W, H);
      }
      const chPulse = reduced ? 1 : 0.88 + 0.14 * Math.sin(t * 8);
      ctx.strokeStyle = 'rgba(199, 90, 74, 0.5)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(chx, chy, cell * 0.48 * chPulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(199, 90, 74, 0.3)';
      ctx.beginPath();
      ctx.arc(chx, chy, cell * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = RUST;
      ctx.beginPath();
      ctx.arc(chx, chy, cell * 0.27, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd0c7';
      ctx.fillRect(chx - cell * 0.12, chy - 1.5, cell * 0.24, 3);
    }

    // Player beacon with directional pointer
    ctx.fillStyle = 'rgba(244, 207, 139, 0.22)';
    ctx.beginPath();
    ctx.arc(pcx, pcy, cell * 0.39, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = AMBER_HI;
    ctx.beginPath();
    ctx.arc(pcx, pcy, cell * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = BG;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pcx, pcy, cell * 0.13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(pcx + facingX * cell * 0.19, pcy + facingY * cell * 0.19, Math.max(2, cell * 0.06), 0, Math.PI * 2);
    ctx.fill();

    // Attract-mode rotating radar sweep
    if (attractT !== undefined) {
      const ang = attractT * 0.9;
      ctx.save();
      ctx.translate(W / 2, H / 2 + 12);
      ctx.rotate(ang);
      ctx.fillStyle = 'rgba(217, 155, 67, 0.08)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 420, -0.22, 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(244, 207, 139, 0.32)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(420, 0);
      ctx.stroke();
      ctx.restore();
    }

    // Stage transition toast banner
    if (stageBanner > 0 && attractT === undefined) {
      const a = Math.min(1, stageBanner * 1.4);
      ctx.save();
      ctx.globalAlpha = a * 0.9;
      ctx.fillStyle = 'rgba(7, 9, 13, 0.85)';
      ctx.fillRect(W / 2 - 175, H - 54, 350, 30);
      ctx.strokeStyle = AMBER;
      ctx.lineWidth = 1;
      ctx.strokeRect(W / 2 - 175, H - 54, 350, 30);
      ctx.fillStyle = AMBER_HI;
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`STAGE 0${stage} · ${STAGE_MODS[stage - 1]}`, W / 2, H - 35);
      ctx.restore();
    }

    juice.drawOverlay(ctx);
  };

  return {
    update(dt, input) {
      elapsed += dt;
      if (juice.tick(dt)) return;
      if (gameOver) return;
      stageElapsed += dt;
      if (stageBanner > 0) stageBanner = Math.max(0, stageBanner - dt);
      if (pulseTimer > 0) pulseTimer = Math.max(0, pulseTimer - dt);
      if (sonarRing > 0) {
        sonarRing += dt * 1.15;
        if (sonarRing >= 1) sonarRing = 0;
      }

      // Smooth visual interpolation
      const lerp = 1 - Math.exp(-22 * dt);
      vpx += (px - vpx) * lerp;
      vpy += (py - vpy) * lerp;
      if (chaser) {
        vcx += (chaser.x - vcx) * (1 - Math.exp(-12 * dt));
        vcy += (chaser.y - vcy) * (1 - Math.exp(-12 * dt));
      }

      moveCooldown -= dt;
      if (moveCooldown <= 0) {
        if (input.left) {
          tryMove(-1, 0);
          moveCooldown = 0.135;
        } else if (input.right) {
          tryMove(1, 0);
          moveCooldown = 0.135;
        } else if (input.up) {
          tryMove(0, -1);
          moveCooldown = 0.135;
        } else if (input.down) {
          tryMove(0, 1);
          moveCooldown = 0.135;
        }
      }

      if (stage >= 5) {
        shiftTimer += dt;
        if (shiftTimer > 4.2) {
          shiftTimer = 0;
          const rx = 2 + Math.floor(Math.random() * (cols - 4));
          const ry = 2 + Math.floor(Math.random() * (rows - 4));
          if (!(rx === px && ry === py) && !(rx === cols - 2 && ry === rows - 2)) {
            if (!chaser || !(rx === chaser.x && ry === chaser.y)) {
              grid[ry][rx] = grid[ry][rx] === 1 ? 0 : 1;
            }
          }
        }
      }

      if (chaser) {
        const dist = Math.hypot(chaser.x - px, chaser.y - py);
        if (dist <= 3.6) {
          heartTimer += dt;
          const interval = Math.max(0.45, dist * 0.24);
          if (heartTimer >= interval) {
            heartTimer = 0;
            soundEngine.playArcadeHeartbeat();
          }
        }
        chaserTimer += dt;
        const stepEvery = stage === 7 ? 0.56 : 0.72;
        if (chaserTimer >= stepEvery) {
          chaserTimer = 0;
          const options = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]
            .map(([dx, dy]) => ({ x: chaser!.x + dx, y: chaser!.y + dy }))
            .filter(
              (p) => p.x > 0 && p.x < cols - 1 && p.y > 0 && p.y < rows - 1 && grid[p.y][p.x] === 0
            )
            .sort((a, b) => Math.hypot(a.x - px, a.y - py) - Math.hypot(b.x - px, b.y - py));
          if (options[0]) {
            chaser = options[0];
          }
          if (chaser.x === px && chaser.y === py) {
            soundEngine.playArcadeExplosion();
            juice.flash(RUST, 0.35);
            gameOver = {
              title: 'ECHO CAUGHT YOU',
              subtitle: `Reached Stage ${stage}/7 with ${score} points.`,
              won: false,
              stageReached: stage,
            };
          }
        }
      }
    },
    onKeyPress(key) {
      if (key === 'action') {
        triggerSonar();
        return;
      }
      if (key === 'left') tryMove(-1, 0);
      if (key === 'right') tryMove(1, 0);
      if (key === 'up') tryMove(0, -1);
      if (key === 'down') tryMove(0, 1);
      moveCooldown = 0.145;
    },
    onCanvasClick() {
      triggerSonar();
    },
    draw(ctx) {
      drawScene(ctx);
    },
    drawAttract(ctx, t) {
      drawScene(ctx, t);
    },
    getHud() {
      return {
        score,
        round: stage,
        combo: 1 + shards.filter((s) => s.taken).length,
        modifier: STAGE_MODS[stage - 1],
        anomalyEvent: juice.getAnomaly(),
        gameOver,
      };
    },
  };
}

/* ---------- 01 · SIGNAL RUNNER ---------- */
function createRunnerEngine(): ArcadeEngineInstance {
  const juice = createJuiceSystem();
  const groundY = 420;
  let py = groundY;
  let vy = 0;
  let ducking = false;
  let coyoteTimer = 0;
  let jumpBuffer = 0;
  let speed = 345;
  let score = 0;
  let combo = 1;
  let elapsed = 0;
  let spawnTimer = 0.9;
  let shardTimer = 0.6;
  let landSquash = 0;
  let dustTimer = 0;
  let gameOver: ArcadeHudSnapshot['gameOver'];
  const trail: { x: number; y: number; h: number }[] = [];
  const hazards: {
    x: number;
    w: number;
    h: number;
    kind: 'pylon' | 'barrier' | 'wire';
    cleared: boolean;
  }[] = [];
  const pickups: { x: number; y: number; taken: boolean }[] = [];
  const dustPuffs: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    life: number;
    max: number;
    color: string;
  }[] = [];

  // Deterministic multi-layer parallax elements
  const farPines = Array.from({ length: 28 }, (_, i) => ({
    x: i * 54,
    h: 52 + ((i * 37) % 58),
    w: 26 + ((i * 19) % 18),
  }));
  const midPines = Array.from({ length: 20 }, (_, i) => ({
    x: i * 78 + 18,
    h: 82 + ((i * 43) % 72),
    w: 36 + ((i * 23) % 20),
  }));
  const rainDrops = Array.from({ length: 42 }, (_, i) => ({
    x: (i * 89) % W,
    y: (i * 59) % groundY,
    len: 10 + (i % 4) * 5,
    spd: 430 + (i % 5) * 65,
  }));
  const mistBands = Array.from({ length: 6 }, (_, i) => ({
    x: i * 210,
    y: groundY - 12 - (i % 3) * 14,
    w: 170 + (i % 3) * 60,
    h: 18 + (i % 2) * 8,
  }));

  const spawnDust = (x: number, y: number, count: number, color: string, vxBias = -120) => {
    if (isReducedMotion()) return;
    for (let i = 0; i < count; i++) {
      if (dustPuffs.length >= 48) dustPuffs.shift();
      const max = 0.24 + Math.random() * 0.22;
      dustPuffs.push({
        x,
        y,
        vx: vxBias + (Math.random() - 0.5) * 90,
        vy: -18 - Math.random() * 68,
        r: 2 + Math.random() * 2.5,
        life: max,
        max,
        color,
      });
    }
  };

  const addScore = (pts: number) => {
    score += pts;
    score += juice.checkAnomaly(score);
  };

  const executeJump = () => {
    vy = -665;
    coyoteTimer = 0;
    jumpBuffer = 0;
    ducking = false;
    landSquash = -0.32;
    soundEngine.playArcadeBlip(520, 0.06);
    juice.spawnBurst(154, groundY - 2, MUTED, 6, 95);
    spawnDust(148, groundY - 2, 6, TEAL_HI, -150);
  };

  const drawPineSilhouette = (
    ctx: CanvasRenderingContext2D,
    px: number,
    baseY: number,
    w: number,
    h: number,
    color: string
  ) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(px, baseY);
    ctx.lineTo(px + w * 0.24, baseY - h * 0.44);
    ctx.lineTo(px + w * 0.14, baseY - h * 0.44);
    ctx.lineTo(px + w * 0.36, baseY - h * 0.76);
    ctx.lineTo(px + w * 0.26, baseY - h * 0.76);
    ctx.lineTo(px + w * 0.5, baseY - h);
    ctx.lineTo(px + w * 0.74, baseY - h * 0.76);
    ctx.lineTo(px + w * 0.64, baseY - h * 0.76);
    ctx.lineTo(px + w * 0.86, baseY - h * 0.44);
    ctx.lineTo(px + w * 0.76, baseY - h * 0.44);
    ctx.lineTo(px + w, baseY);
    ctx.closePath();
    ctx.fill();
  };

  const drawScene = (ctx: CanvasRenderingContext2D, attractT?: number) => {
    const t = attractT ?? elapsed;
    const reduced = isReducedMotion();
    const curSpeed = attractT !== undefined ? 240 : speed;
    const distOffset = t * curSpeed;
    const speedRatio = Math.max(0, Math.min(1, (curSpeed - 340) / 300));

    // 1. Stormy Blackwood sky gradient & distant moon
    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, '#04070e');
    sky.addColorStop(0.58, '#0a121f');
    sky.addColorStop(1, '#14202e');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Subtle periodic horizon lightning glow at higher speeds
    if (!reduced) {
      const stormCycle = Math.sin(t * 0.73) * Math.sin(t * 2.11 + 1.2);
      if (stormCycle > 0.92) {
        const flashAlpha = (stormCycle - 0.92) * 1.4;
        ctx.fillStyle = `rgba(195, 226, 245, ${flashAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, W, groundY);
      }
    }

    // Pale mist-ringed moon
    const moonX = 186 - ((distOffset * 0.012) % 60);
    const moonY = 88;
    const moonHalo = ctx.createRadialGradient(moonX, moonY, 6, moonX, moonY, 82);
    moonHalo.addColorStop(0, 'rgba(232, 242, 250, 0.3)');
    moonHalo.addColorStop(0.42, 'rgba(91, 164, 164, 0.08)');
    moonHalo.addColorStop(1, 'rgba(91, 164, 164, 0)');
    ctx.fillStyle = moonHalo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 82, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(236, 244, 252, 0.78)';
    ctx.beginPath();
    ctx.arc(moonX, moonY, 12, 0, Math.PI * 2);
    ctx.fill();

    // 2. Distant Blackwood mountain ridge (0.08x)
    ctx.fillStyle = '#070d16';
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    for (let rx = 0; rx <= W + 24; rx += 24) {
      const worldX = rx + distOffset * 0.08;
      const ridgeH =
        78 +
        Math.sin(worldX * 0.008) * 34 +
        Math.cos(worldX * 0.021) * 18 +
        Math.sin(worldX * 0.047) * 8;
      ctx.lineTo(rx, groundY - ridgeH);
    }
    ctx.lineTo(W, groundY);
    ctx.closePath();
    ctx.fill();

    // Distant lattice 86.6 FM Radio Tower + carrier broadcast arcs
    const towerX = 740 - ((distOffset * 0.06) % 1040);
    const tx = towerX < -100 ? towerX + 1040 : towerX;
    ctx.strokeStyle = 'rgba(102, 114, 130, 0.36)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(tx - 20, groundY - 24);
    ctx.lineTo(tx, 112);
    ctx.lineTo(tx + 20, groundY - 24);
    ctx.moveTo(tx - 13, 250);
    ctx.lineTo(tx + 13, 250);
    ctx.moveTo(tx - 9, 195);
    ctx.lineTo(tx + 9, 195);
    ctx.moveTo(tx - 5, 150);
    ctx.lineTo(tx + 5, 150);
    ctx.stroke();

    const blink = Math.sin(t * 4) > 0.15;
    if (blink) {
      ctx.fillStyle = 'rgba(199, 90, 74, 0.28)';
      ctx.beginPath();
      ctx.arc(tx, 110, 14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = blink ? RUST : 'rgba(199, 90, 74, 0.3)';
    ctx.beginPath();
    ctx.arc(tx, 110, blink ? 3.5 : 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Expanding subtle broadcast wave arcs from tower beacon
    if (!reduced) {
      for (let w = 0; w < 2; w++) {
        const waveProg = (t * 0.65 + w * 0.5) % 1;
        ctx.strokeStyle = `rgba(158, 224, 216, ${(1 - waveProg) * 0.18})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(tx, 110, 10 + waveProg * 44, -Math.PI * 0.78, -Math.PI * 0.22);
        ctx.stroke();
      }
    }

    // 3. Dual pine forest parallax (0.18x far + 0.36x mid)
    const farSpan = farPines.length * 54;
    for (const p of farPines) {
      const px = ((p.x - distOffset * 0.18) % farSpan + farSpan) % farSpan - 70;
      drawPineSilhouette(ctx, px, groundY, p.w, p.h, '#09111b');
    }
    const midSpan = midPines.length * 78;
    for (const p of midPines) {
      const px = ((p.x - distOffset * 0.36) % midSpan + midSpan) % midSpan - 90;
      drawPineSilhouette(ctx, px, groundY, p.w, p.h, '#0d1724');
    }

    // Drifting ground mist ribbons above asphalt (0.5x)
    const mistSpan = 1260;
    for (const m of mistBands) {
      const mx = ((m.x - distOffset * 0.5) % mistSpan + mistSpan) % mistSpan - 200;
      ctx.fillStyle = 'rgba(91, 164, 164, 0.055)';
      ctx.beginPath();
      ctx.ellipse(mx + m.w / 2, m.y, m.w / 2, m.h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Scrolling sodium highway lamps + volumetric light pools + wet-asphalt reflection preview
    const lampSpacing = 280;
    const lampShift = (distOffset * 0.55) % lampSpacing;
    const lampXs: number[] = [];
    for (let lx = -lampShift + 80; lx < W + 120; lx += lampSpacing) {
      lampXs.push(lx);
      ctx.strokeStyle = 'rgba(64, 80, 100, 0.7)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(lx, groundY);
      ctx.lineTo(lx, 224);
      ctx.quadraticCurveTo(lx, 214, lx + 16, 214);
      ctx.lineTo(lx + 24, 214);
      ctx.stroke();

      const flicker = reduced ? 0.92 : 0.86 + 0.14 * Math.sin(t * 17 + lx);
      const cone = ctx.createRadialGradient(lx + 20, 222, 4, lx + 20, 340, 150);
      cone.addColorStop(0, `rgba(244, 207, 139, ${0.24 * flicker})`);
      cone.addColorStop(0.55, `rgba(217, 155, 67, ${0.09 * flicker})`);
      cone.addColorStop(1, 'rgba(217, 155, 67, 0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(lx + 12, 216);
      ctx.lineTo(lx - 78, groundY);
      ctx.lineTo(lx + 118, groundY);
      ctx.lineTo(lx + 28, 216);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = AMBER_HI;
      ctx.fillRect(lx + 15, 213, 11, 4);
    }

    // 5. Wet-asphalt highway deck + specular reflections + Live Combo Horizon Waveform
    const roadGrad = ctx.createLinearGradient(0, groundY, 0, H);
    roadGrad.addColorStop(0, '#090e16');
    roadGrad.addColorStop(0.45, '#06090f');
    roadGrad.addColorStop(1, '#04060a');
    ctx.fillStyle = roadGrad;
    ctx.fillRect(0, groundY, W, H - groundY);

    // Inverted sodium lamp pools shimmer on wet asphalt
    for (const lx of lampXs) {
      const sheen = ctx.createRadialGradient(lx + 20, groundY + 34, 4, lx + 20, groundY + 34, 92);
      sheen.addColorStop(0, 'rgba(217, 155, 67, 0.14)');
      sheen.addColorStop(1, 'rgba(217, 155, 67, 0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(lx - 75, groundY, 190, 82);
    }

    // Highway center dashes
    ctx.fillStyle = 'rgba(130, 148, 170, 0.34)';
    const dashShift = distOffset % 72;
    for (let dx = -dashShift; dx < W + 72; dx += 72) {
      ctx.fillRect(dx, groundY + 30, 36, 3);
    }

    // Live 86.6 FM oscilloscope horizon rail along groundY (scales gently with combo)
    const waveAmp = reduced ? 1.5 : 1.4 + Math.min(5.2, (combo - 1) * 0.72);
    ctx.strokeStyle = combo >= 4 ? 'rgba(158, 224, 216, 0.75)' : 'rgba(217, 155, 67, 0.68)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let wx = 0; wx <= W; wx += 12) {
      const wy =
        groundY +
        Math.sin(wx * 0.04 + t * (4 + combo * 0.8)) *
          waveAmp *
          (0.45 + 0.55 * Math.sin(wx * 0.013 - t * 2));
      if (wx === 0) ctx.moveTo(wx, wy);
      else ctx.lineTo(wx, wy);
    }
    ctx.stroke();

    // Subtle crisp asphalt base rim
    ctx.fillStyle = 'rgba(244, 207, 139, 0.18)';
    ctx.fillRect(0, groundY, W, 1.5);

    // HUD hint strip
    ctx.font = '11px monospace';
    ctx.fillStyle = MUTED;
    ctx.textAlign = 'left';
    ctx.fillText('BLACKWOOD HIGHWAY · 86.6 FM', 28, 28);
    ctx.textAlign = 'right';
    ctx.fillText('UP/TAP: JUMP · DOWN: SLIDE / SLAM', W - 28, 28);

    // 6. Collectible 86.6 FM frequency shards + wet asphalt reflection
    for (const pk of pickups) {
      if (pk.taken) continue;
      const bob = reduced ? 0 : Math.sin(t * 7 + pk.x * 0.04) * 3.5;
      const pyShard = pk.y + bob;

      // Wet reflection under groundY
      ctx.fillStyle = 'rgba(244, 207, 139, 0.1)';
      ctx.beginPath();
      ctx.ellipse(pk.x, groundY + 14 + (groundY - pyShard) * 0.15, 11, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Pulsing resonance halo ring
      const ringProg = (t * 1.8 + pk.x * 0.01) % 1;
      ctx.strokeStyle = `rgba(158, 224, 216, ${((1 - ringProg) * 0.42).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(pk.x, pyShard, 9 + ringProg * 14, 0, Math.PI * 2);
      ctx.stroke();

      // Soft warm bloom
      const bloom = ctx.createRadialGradient(pk.x, pyShard, 2, pk.x, pyShard, 20);
      bloom.addColorStop(0, 'rgba(244, 207, 139, 0.42)');
      bloom.addColorStop(1, 'rgba(244, 207, 139, 0)');
      ctx.fillStyle = bloom;
      ctx.beginPath();
      ctx.arc(pk.x, pyShard, 20, 0, Math.PI * 2);
      ctx.fill();

      // Faceted crystalline cassette/prism
      ctx.save();
      ctx.translate(pk.x, pyShard);
      ctx.rotate(Math.PI / 4 + (reduced ? 0 : Math.sin(t * 3 + pk.x * 0.02) * 0.12));
      ctx.fillStyle = AMBER_HI;
      ctx.fillRect(-7, -7, 14, 14);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-7, -7, 14, 14);
      ctx.fillStyle = TEAL_HI;
      ctx.fillRect(-3, -3, 6, 6);
      ctx.restore();
    }

    // 7. Grounded Blackwood hazards (utility wire arcs, sawhorse barrier, flare pylon)
    for (const hz of hazards) {
      if (hz.kind === 'wire') {
        const wy = groundY - 82;
        // Grounded roadside timber utility poles framing the energized arc
        ctx.fillStyle = '#18212c';
        ctx.fillRect(hz.x - 4, 0, 6, groundY);
        ctx.fillRect(hz.x + hz.w - 2, 0, 6, groundY);
        ctx.fillStyle = '#2d3b4d';
        ctx.fillRect(hz.x - 7, wy - 6, hz.w + 14, 4);

        // Energized live overhead arc box (matches exact hitbox wy..wy+26)
        ctx.fillStyle = 'rgba(199, 90, 74, 0.14)';
        ctx.fillRect(hz.x, wy, hz.w, 26);
        ctx.strokeStyle = RUST;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(hz.x, wy, hz.w, 26);

        // Dual crackling high-voltage filaments inside box
        ctx.save();
        ctx.lineCap = 'round';
        for (let line = 0; line < 2; line++) {
          const ly = wy + (line === 0 ? 8 : 18);
          ctx.strokeStyle = line === 0 ? 'rgba(244, 207, 139, 0.85)' : 'rgba(255, 136, 118, 0.9)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(hz.x + 2, ly);
          for (let sx = hz.x + 12; sx < hz.x + hz.w - 4; sx += 11) {
            const jit = reduced ? 0 : Math.sin(t * 48 + sx * 0.9 + line * 4) * 5;
            ctx.lineTo(sx, ly + jit);
          }
          ctx.lineTo(hz.x + hz.w - 2, ly);
          ctx.stroke();
        }
        ctx.restore();
      } else if (hz.kind === 'barrier') {
        const by = groundY - hz.h;
        // Ground shadow + wet red beacon shimmer
        ctx.fillStyle = 'rgba(199, 90, 74, 0.15)';
        ctx.fillRect(hz.x - 6, groundY + 2, hz.w + 12, 16);

        // Sawhorse legs
        ctx.fillStyle = '#121820';
        ctx.fillRect(hz.x + 3, by + 10, 5, hz.h - 10);
        ctx.fillRect(hz.x + hz.w - 8, by + 10, 5, hz.h - 10);

        // Striped steel barricade planks
        ctx.fillStyle = '#24181a';
        ctx.fillRect(hz.x, by, hz.w, 13);
        ctx.fillRect(hz.x + 2, by + 18, hz.w - 4, 9);
        ctx.fillStyle = RUST;
        for (let sx = hz.x + 2; sx < hz.x + hz.w - 4; sx += 12) {
          ctx.fillRect(sx, by + 2, 6, 9);
        }
        ctx.fillStyle = AMBER;
        ctx.fillRect(hz.x + 4, by + 20, hz.w - 8, 4);

        // Dual blinking amber beacons with glow
        const blinkB = reduced ? 0.9 : 0.45 + 0.55 * Math.abs(Math.sin(t * 7 + hz.x * 0.02));
        for (const bx of [hz.x + 7, hz.x + hz.w - 7]) {
          ctx.fillStyle = `rgba(244, 207, 139, ${(blinkB * 0.35).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(bx, by - 3, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `rgba(255, 224, 160, ${blinkB.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(bx, by - 3, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Emergency road flare / striped cone pylon
        const by = groundY - hz.h;
        ctx.fillStyle = 'rgba(232, 121, 102, 0.16)';
        ctx.beginPath();
        ctx.ellipse(hz.x + hz.w / 2, groundY + 10, hz.w * 0.7, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        // Cone base plate
        ctx.fillStyle = '#1d2530';
        ctx.fillRect(hz.x - 2, groundY - 4, hz.w + 4, 4);
        ctx.fillStyle = RUST;
        ctx.beginPath();
        ctx.moveTo(hz.x + 1, groundY - 4);
        ctx.lineTo(hz.x + hz.w * 0.34, by + 4);
        ctx.lineTo(hz.x + hz.w * 0.66, by + 4);
        ctx.lineTo(hz.x + hz.w - 1, groundY - 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = AMBER_HI;
        ctx.fillRect(hz.x + hz.w * 0.27, by + 14, hz.w * 0.46, 5);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(hz.x + hz.w * 0.31, by + 25, hz.w * 0.38, 3);

        // Flickering flare ember at tip
        const flickerTip = reduced ? 1 : 0.75 + 0.25 * Math.sin(t * 26 + hz.x);
        ctx.fillStyle = `rgba(255, 196, 128, ${(0.36 * flickerTip).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(hz.x + hz.w / 2, by + 3, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff0cc';
        ctx.beginPath();
        ctx.arc(hz.x + hz.w / 2, by + 3, 3.2 * flickerTip, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Dust & asphalt slide spark particles
    for (const dp of dustPuffs) {
      const a = Math.max(0, dp.life / dp.max);
      ctx.fillStyle = dp.color;
      ctx.globalAlpha = a * 0.75;
      ctx.beginPath();
      ctx.arc(dp.x, dp.y, dp.r * (0.5 + a * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 8. Articulated Runner Silhouette + Scarf Ribbon + Wet Reflection
    const runnerY = attractT !== undefined ? groundY - Math.abs(Math.sin(t * 2.2)) * 22 : py;
    const isSliding = attractT === undefined && ducking && runnerY >= groundY - 2;
    const ph = attractT !== undefined ? 52 : isSliding ? 28 : 54;
    const rx = 154;

    // Wet asphalt silhouette reflection beneath runner
    const airFactor = Math.max(0.2, 1 - (groundY - runnerY) / 140);
    ctx.fillStyle = `rgba(91, 164, 164, ${(0.14 * airFactor).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(rx, groundY + 12, isSliding ? 22 : 14 * airFactor, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Smooth tapered cyan-amber afterimage ribbon trail
    if (trail.length > 1) {
      for (let i = 0; i < trail.length; i++) {
        const tr = trail[i];
        const frac = (i + 1) / (trail.length + 1);
        const txPos = rx - (trail.length - i) * 10;
        ctx.fillStyle = `rgba(91, 164, 164, ${(frac * 0.2).toFixed(3)})`;
        ctx.fillRect(txPos - 8, tr.y - tr.h * 0.85, 16, tr.h * 0.78);
      }
    }

    // Ground contact shadow
    ctx.fillStyle = `rgba(0, 0, 0, ${(0.62 * airFactor).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(rx, groundY + 1, (isSliding ? 22 : 15) * airFactor, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Flowing scarf tail ribbon
    const neckY = runnerY - (isSliding ? 18 : ph - 14);
    const neckX = rx - (isSliding ? 4 : 6);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = combo >= 4 ? TEAL_HI : AMBER_HI;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(neckX, neckY);
    for (let s = 1; s <= 4; s++) {
      const wave = reduced ? s * 1.4 : Math.sin(t * (12 + speedRatio * 8) - s * 1.1) * (2.5 + s * 1.1);
      ctx.lineTo(neckX - s * 8.5, neckY + wave + s * 1.2);
    }
    ctx.stroke();
    ctx.restore();

    // Articulated runner body with squash-and-stretch
    const sq = reduced ? 0 : landSquash;
    const scaleY = 1 - sq * 0.24;
    const scaleX = 1 + sq * 0.2;
    const runPhase = t * (14 + speedRatio * 9);
    const airborne = runnerY < groundY - 4;

    ctx.save();
    ctx.translate(rx, runnerY);
    ctx.scale(scaleX, scaleY);

    if (isSliding) {
      // Aerodynamic crouch-slide pose
      ctx.fillStyle = '#0e151f';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      // Extended front boot
      ctx.beginPath();
      ctx.moveTo(-14, -6);
      ctx.lineTo(19, -5);
      ctx.lineTo(22, -1);
      ctx.lineTo(-10, -1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Swept trenchcoat torso
      ctx.beginPath();
      ctx.moveTo(-16, -8);
      ctx.lineTo(-4, -22);
      ctx.lineTo(14, -14);
      ctx.lineTo(4, -5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Hooded head + amber visor
      ctx.beginPath();
      ctx.arc(8, -22, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = AMBER_HI;
      ctx.fillRect(8, -24, 6, 3);
    } else {
      const lean = airborne ? (vy < 0 ? -0.1 : 0.14) : 0.14 + speedRatio * 0.08;
      ctx.rotate(lean);
      const legA = airborne ? 0.55 : Math.sin(runPhase) * 0.65;
      const legB = airborne ? -0.45 : -Math.sin(runPhase) * 0.65;

      // Back leg
      ctx.strokeStyle = '#6f8299';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-2, -20);
      ctx.lineTo(-2 + Math.sin(legB) * 14, -4);
      ctx.stroke();

      // Front leg
      ctx.strokeStyle = INK;
      ctx.beginPath();
      ctx.moveTo(2, -20);
      ctx.lineTo(2 + Math.sin(legA) * 14, -3);
      ctx.stroke();

      // Trenchcoat / courier torso
      ctx.fillStyle = '#111924';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-11, -15);
      ctx.lineTo(-8, -42);
      ctx.lineTo(8, -42);
      ctx.lineTo(10, -21);
      ctx.lineTo(-2, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Transceiver pack + whip antenna on back
      ctx.fillStyle = '#202c3c';
      ctx.fillRect(-13, -39, 5, 13);
      ctx.strokeStyle = TEAL_HI;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-11, -39);
      ctx.lineTo(-14, -52);
      ctx.stroke();

      // Swinging forward arm
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(2, -37);
      ctx.lineTo(4 + Math.cos(runPhase) * 10, -24);
      ctx.stroke();

      // Hooded head + crisp visor beam slit
      ctx.fillStyle = '#101822';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(1, -47, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = AMBER_HI;
      ctx.fillRect(2, -49, 7, 3);
    }
    ctx.restore();

    // 9. Atmospheric rainfall + high-speed edge streaks + foreground guardrail posts (1.38x)
    ctx.save();
    ctx.strokeStyle = `rgba(176, 208, 228, ${(0.12 + speedRatio * 0.14).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    const rainTime = reduced ? 0 : t;
    const dropLimit = reduced ? 16 : rainDrops.length;
    for (let i = 0; i < dropLimit; i++) {
      const r = rainDrops[i];
      const ry = (r.y + rainTime * r.spd) % groundY;
      const rxDrop = ((r.x - rainTime * (150 + curSpeed * 0.45)) % W + W) % W;
      ctx.moveTo(rxDrop, ry);
      ctx.lineTo(rxDrop - 5, ry + r.len);
    }
    ctx.stroke();

    // Speed wind streaks above 460 px/s
    if (!reduced && curSpeed >= 460) {
      const streakAlpha = Math.min(0.24, (curSpeed - 460) / 700);
      ctx.strokeStyle = `rgba(158, 224, 216, ${streakAlpha.toFixed(3)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const sy = 56 + ((i * 61) % (groundY - 90));
        const sx = W - ((t * (720 + i * 90) + i * 190) % (W + 180));
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 48 + i * 6, sy);
      }
      ctx.stroke();
    }
    ctx.restore();

    // Fast foreground roadside marker posts at bottom edge (1.38x parallax)
    const fgSpacing = 320;
    const fgShift = (distOffset * 1.38) % fgSpacing;
    ctx.fillStyle = 'rgba(10, 15, 22, 0.78)';
    for (let fx = -fgShift; fx < W + 40; fx += fgSpacing) {
      ctx.fillRect(fx, H - 56, 7, 56);
      ctx.fillStyle = 'rgba(217, 155, 67, 0.35)';
      ctx.fillRect(fx + 1, H - 46, 5, 6);
      ctx.fillStyle = 'rgba(10, 15, 22, 0.78)';
    }

    juice.drawOverlay(ctx);
  };

  return {
    update(dt, input) {
      elapsed += dt;
      if (landSquash !== 0) {
        landSquash *= Math.exp(-dt * 12);
        if (Math.abs(landSquash) < 0.01) landSquash = 0;
      }
      for (let i = dustPuffs.length - 1; i >= 0; i--) {
        const dp = dustPuffs[i];
        dp.x += dp.vx * dt;
        dp.y += dp.vy * dt;
        dp.life -= dt;
        if (dp.life <= 0) dustPuffs.splice(i, 1);
      }

      if (juice.tick(dt)) return;
      if (gameOver) return;

      speed = Math.min(640, speed + dt * 11.5);
      addScore(Math.floor(dt * 12));
      const grounded = py >= groundY - 0.5;
      if (grounded) coyoteTimer = 0.1;
      else coyoteTimer = Math.max(0, coyoteTimer - dt);

      if (jumpBuffer > 0) jumpBuffer = Math.max(0, jumpBuffer - dt);

      ducking = input.down;
      // Fast-fall quick-drop slam when pressing Down mid-air
      if (input.down && !grounded && vy < 760) {
        vy = 840;
      }

      if ((input.up || input.action) && coyoteTimer > 0) {
        executeJump();
      } else if (jumpBuffer > 0 && coyoteTimer > 0) {
        executeJump();
      }

      const wasAirborne = py < groundY - 6;
      vy += 1760 * dt;
      py += vy * dt;
      if (py >= groundY) {
        if (wasAirborne) {
          landSquash = Math.min(0.95, Math.max(0.35, vy / 850));
          spawnDust(154, groundY - 2, vy > 680 ? 8 : 4, vy > 680 ? AMBER_HI : MUTED, -110);
        }
        if (wasAirborne && vy > 680) {
          juice.spawnBurst(154, groundY - 2, AMBER, 8, 130);
          soundEngine.playArcadeBlip(160, 0.04);
        }
        py = groundY;
        vy = 0;
      }

      // Slide asphalt sparks / run footstep dust
      if (py >= groundY - 1) {
        dustTimer -= dt;
        if (dustTimer <= 0) {
          if (ducking) {
            spawnDust(142, groundY - 2, 2, AMBER_HI, -190);
            dustTimer = 0.045;
          } else {
            spawnDust(146, groundY - 1, 1, MUTED, -135);
            dustTimer = 0.14;
          }
        }
      }

      const ph = ducking && py >= groundY - 2 ? 28 : 54;
      trail.push({ x: 142, y: py, h: ph });
      if (trail.length > 6) trail.shift();

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        const roll = Math.random();
        const kind: 'pylon' | 'barrier' | 'wire' =
          roll > 0.66 ? 'wire' : roll > 0.34 ? 'barrier' : 'pylon';
        hazards.push({
          x: W + 40,
          w: kind === 'wire' ? 76 : kind === 'barrier' ? 40 : 30,
          h: kind === 'wire' ? 26 : kind === 'barrier' ? 44 : 48,
          kind,
          cleared: false,
        });
        spawnTimer = Math.max(0.64, 1.38 - (speed - 345) / 620) + Math.random() * 0.36;
      }

      shardTimer -= dt;
      if (shardTimer <= 0) {
        const arc = Math.random() > 0.45;
        pickups.push({
          x: W + 36,
          y: arc ? groundY - 112 : groundY - 38,
          taken: false,
        });
        shardTimer = 1.05 + Math.random() * 0.7;
      }

      const px1 = 144;
      const px2 = 164;
      const py1 = py - ph;
      const py2 = py;

      for (const hz of hazards) {
        hz.x -= speed * dt;
        const hx1 = hz.x + 3;
        const hx2 = hz.x + hz.w - 3;
        const hy1 = hz.kind === 'wire' ? groundY - 82 : groundY - hz.h;
        const hy2 = hz.kind === 'wire' ? groundY - 56 : groundY;
        if (px2 > hx1 && px1 < hx2 && py2 > hy1 && py1 < hy2) {
          soundEngine.playArcadeExplosion();
          juice.spawnBurst(154, py - ph / 2, RUST, 18, 210);
          juice.flash(RUST, 0.32);
          gameOver = {
            title: 'SIGNAL INTERRUPTED',
            subtitle: `Covered the Blackwood highway for ${score} pts.`,
          };
          return;
        }
        // Near-miss bonus once cleared
        if (!hz.cleared && hx2 < px1) {
          hz.cleared = true;
          const clearance = hz.kind === 'wire' ? py1 - hy2 : hy1 - py2;
          if (clearance >= 0 && clearance <= 30) {
            combo = Math.min(8, combo + 1);
            addScore(35);
            soundEngine.playArcadeBlip(920, 0.05);
            juice.spawnPopup(176, py1 - 12, '+35 CLOSE', TEAL_HI);
          }
        }
      }

      for (const pk of pickups) {
        pk.x -= speed * dt;
        if (!pk.taken && Math.abs(pk.x - 154) < 26 && Math.abs(pk.y - (py - ph / 2)) < 32) {
          pk.taken = true;
          combo = Math.min(8, combo + 1);
          const pts = 25 * Math.min(4, Math.ceil(combo / 2));
          addScore(pts);
          soundEngine.playArcadeBlip(820, 0.055);
          juice.spawnBurst(pk.x, pk.y, AMBER_HI, 10, 140);
          juice.spawnPopup(pk.x, pk.y - 12, `+${pts}`, AMBER_HI);
        }
      }

      while (hazards.length && hazards[0].x < -120) hazards.shift();
      while (pickups.length && pickups[0].x < -80) pickups.shift();
    },
    onKeyPress(key) {
      if (key === 'up' || key === 'action') {
        if (coyoteTimer > 0) executeJump();
        else jumpBuffer = 0.13;
      }
      if (key === 'down' && py < groundY - 6) {
        vy = 840;
      }
    },
    onCanvasClick() {
      if (coyoteTimer > 0) executeJump();
      else jumpBuffer = 0.13;
    },
    draw(ctx) {
      drawScene(ctx);
    },
    drawAttract(ctx, t) {
      drawScene(ctx, t);
    },
    getHud() {
      return {
        score,
        round: Math.max(1, Math.floor((speed - 310) / 55) + 1),
        combo,
        modifier: `${Math.round(speed)} PX/S`,
        anomalyEvent: juice.getAnomaly(),
        gameOver,
      };
    },
  };
}

/* ---------- 02 · BLACKWOOD BREAKOUT ---------- */
function createBreakoutEngine(): ArcadeEngineInstance {
  const juice = createJuiceSystem();
  let score = 0;
  let round = 1;
  let lives = 3;
  let combo = 1;
  let paddleX = W / 2;
  let wideTimer = 0;
  let slowTimer = 0;
  let shieldActive = false;
  let paddleHitFlash = 0;
  let elapsed = 0;
  let gameOver: ArcadeHudSnapshot['gameOver'];

  interface Ball {
    x: number;
    y: number;
    vx: number;
    vy: number;
    stuck: boolean;
    trail: { x: number; y: number }[];
  }
  interface Brick {
    x: number;
    y: number;
    w: number;
    h: number;
    hp: number;
    maxHp: number;
    color: string;
  }
  type PowerKind = 'W' | 'M' | 'S' | '+';
  interface PowerUp {
    x: number;
    y: number;
    kind: PowerKind;
  }

  let balls: Ball[] = [];
  let bricks: Brick[] = [];
  const powerUps: PowerUp[] = [];

  const paddleWidth = () => (wideTimer > 0 ? 186 : 128);

  const addScore = (pts: number) => {
    score += pts;
    score += juice.checkAnomaly(score);
  };

  const resetBall = () => {
    balls = [
      {
        x: paddleX,
        y: 472,
        vx: (Math.random() > 0.5 ? 1 : -1) * (245 + round * 14),
        vy: -(345 + round * 20),
        stuck: true,
        trail: [],
      },
    ];
  };

  const buildWall = () => {
    bricks = [];
    const cols = 10;
    const rows = Math.min(6, 4 + Math.floor(round / 2));
    const bw = 78;
    const bh = 22;
    const gap = 8;
    const startX = (W - (cols * bw + (cols - 1) * gap)) / 2;
    const colors = [RUST, AMBER, AMBER_HI, TEAL, TEAL_HI, '#8ab4f8'];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const armored = round >= 2 && r === 0 && (c % 2 === 0 || round >= 3);
        bricks.push({
          x: startX + c * (bw + gap),
          y: 66 + r * (bh + gap),
          w: bw,
          h: bh,
          hp: armored ? 2 : 1,
          maxHp: armored ? 2 : 1,
          color: colors[r % colors.length],
        });
      }
    }
  };

  buildWall();
  resetBall();

  const launchStuck = () => {
    for (const b of balls) {
      if (b.stuck) {
        b.stuck = false;
        soundEngine.playArcadeBlip(560, 0.06);
      }
    }
  };

  const maybeDropPower = (x: number, y: number) => {
    if (powerUps.length >= 4 || Math.random() > 0.24) return;
    const kinds: PowerKind[] = ['W', 'M', 'S', '+'];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    powerUps.push({ x, y, kind });
  };

  const POWER_COLOR: Record<PowerKind, string> = {
    W: AMBER_HI,
    M: TEAL_HI,
    S: '#8ab4f8',
    '+': EMERALD,
  };

  const drawScene = (ctx: CanvasRenderingContext2D, attractT?: number) => {
    const t = attractT ?? elapsed;
    const reduced = isReducedMotion();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);

    // Subtle 4-era strata horizon backdrop + grid
    ctx.strokeStyle = 'rgba(38, 52, 70, 0.2)';
    ctx.lineWidth = 1;
    for (let gx = 48; gx < W; gx += 64) {
      ctx.beginPath();
      ctx.moveTo(gx, 46);
      ctx.lineTo(gx, H);
      ctx.stroke();
    }
    for (let gy = 54; gy < H; gy += 54) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(W, gy);
      ctx.stroke();
    }

    // Framing reactor containment walls
    ctx.strokeStyle = 'rgba(91, 164, 164, 0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(8, 46, W - 16, H - 52);

    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = 'rgba(102, 114, 130, 0.22)';
    ctx.textAlign = 'left';
    ['1920', '1953', '1986', '2019'].forEach((yr, idx) => {
      ctx.fillText(yr, 18, 82 + idx * 30);
    });

    // Header
    ctx.font = '11px monospace';
    ctx.fillStyle = MUTED;
    ctx.textAlign = 'left';
    ctx.fillText(`LIVES ${'■'.repeat(Math.max(0, lives))}${'□'.repeat(Math.max(0, 3 - lives))}`, 26, 28);

    // Active power-up timers
    const badges: string[] = [];
    if (wideTimer > 0) badges.push(`WIDE ${Math.ceil(wideTimer)}s`);
    if (slowTimer > 0) badges.push(`SLOW ${Math.ceil(slowTimer)}s`);
    if (shieldActive) badges.push('SHIELD ON');
    if (balls.length > 1) badges.push(`${balls.length}× BALL`);
    if (badges.length) {
      ctx.textAlign = 'center';
      ctx.fillStyle = TEAL_HI;
      ctx.fillText(badges.join(' · '), W / 2, 28);
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = MUTED;
    ctx.fillText(
      balls.some((b) => b.stuck) ? 'SPACE / TAP TO LAUNCH' : `ROUND 0${round}`,
      W - 26,
      28
    );

    // Bricks with recessed circuitry trim & glowing impact cracks
    for (const br of bricks) {
      if (br.hp <= 0) continue;
      ctx.fillStyle = br.color;
      ctx.fillRect(br.x, br.y, br.w, br.h);
      // Top bevel highlight + lower shadow edge
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(br.x, br.y, br.w, 3);
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fillRect(br.x, br.y + br.h - 3, br.w, 3);
      // Subtle recessed interior window
      ctx.strokeStyle = 'rgba(7, 9, 13, 0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(br.x + 5, br.y + 5, br.w - 10, br.h - 10);

      if (br.maxHp === 2) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(br.x + 1, br.y + 1, br.w - 2, br.h - 2);
        if (br.hp === 1) {
          // Visible glowing core seam & crack lines
          ctx.strokeStyle = AMBER_HI;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(br.x + br.w * 0.28, br.y + 2);
          ctx.lineTo(br.x + br.w * 0.45, br.y + br.h * 0.52);
          ctx.lineTo(br.x + br.w * 0.36, br.y + br.h - 2);
          ctx.moveTo(br.x + br.w * 0.68, br.y + 2);
          ctx.lineTo(br.x + br.w * 0.56, br.y + br.h * 0.68);
          ctx.stroke();
          ctx.strokeStyle = BG;
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }
    }

    // Falling glowing power-up capsules
    for (const p of powerUps) {
      const col = POWER_COLOR[p.kind];
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0c131d';
      ctx.beginPath();
      ctx.roundRect(p.x - 15, p.y - 10, 30, 20, 6);
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(p.kind, p.x, p.y + 4);
    }

    // Shield safety floor bar with harmonic pulse
    if (shieldActive) {
      const sp = reduced ? 0.55 : 0.45 + 0.22 * Math.sin(t * 7);
      ctx.fillStyle = `rgba(107, 196, 151, ${sp.toFixed(3)})`;
      ctx.fillRect(16, 520, W - 32, 4);
      ctx.fillStyle = '#c8f7de';
      ctx.fillRect(16, 520, W - 32, 1.5);
    }

    // Energized Induction Paddle
    const pw = paddleWidth();
    const px = attractT !== undefined ? W / 2 + Math.sin(t * 1.4) * 200 : paddleX;
    const flash = attractT !== undefined ? 0 : paddleHitFlash / 0.24;
    const aura = ctx.createRadialGradient(px, 494, 8, px, 494, pw * 0.65);
    aura.addColorStop(0, `rgba(158, 224, 216, ${(0.14 + flash * 0.36).toFixed(3)})`);
    aura.addColorStop(1, 'rgba(158, 224, 216, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(px - pw * 0.7, 472, pw * 1.4, 44);

    ctx.fillStyle = flash > 0.35 ? '#ffffff' : wideTimer > 0 ? AMBER_HI : INK;
    ctx.beginPath();
    ctx.roundRect(px - pw / 2, 488, pw, 13, 3);
    ctx.fill();
    ctx.fillStyle = flash > 0.2 ? AMBER_HI : TEAL;
    ctx.fillRect(px - pw / 2 + 6, 488, pw - 12, 3);
    // Capacitive end-nodes
    ctx.fillStyle = AMBER_HI;
    ctx.fillRect(px - pw / 2, 487, 5, 15);
    ctx.fillRect(px + pw / 2 - 5, 487, 5, 15);

    // Balls + glowing corona + phosphor trails
    if (attractT !== undefined) {
      const bx = W / 2 + Math.sin(t * 2.1) * 250;
      const by = 320 + Math.cos(t * 3.1) * 110;
      ctx.fillStyle = 'rgba(244,207,139,0.22)';
      ctx.beginPath();
      ctx.arc(bx - 12, by - 6, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(244, 207, 139, 0.28)';
      ctx.beginPath();
      ctx.arc(bx, by, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = AMBER_HI;
      ctx.beginPath();
      ctx.arc(bx, by, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(bx, by, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      for (const b of balls) {
        for (let i = 0; i < b.trail.length; i++) {
          const tr = b.trail[i];
          const a = ((i + 1) / (b.trail.length + 1)) * 0.34;
          ctx.fillStyle = slowTimer > 0 ? `rgba(138,180,248,${a})` : `rgba(244,207,139,${a})`;
          ctx.beginPath();
          ctx.arc(tr.x, tr.y, 4 + i * 0.55, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = slowTimer > 0 ? 'rgba(183, 212, 255, 0.28)' : 'rgba(244, 207, 139, 0.32)';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = slowTimer > 0 ? '#b7d4ff' : AMBER_HI;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    juice.drawOverlay(ctx);
  };

  return {
    update(dt, input) {
      elapsed += dt;
      if (paddleHitFlash > 0) paddleHitFlash = Math.max(0, paddleHitFlash - dt);
      if (juice.tick(dt)) return;
      if (gameOver) return;

      if (wideTimer > 0) wideTimer = Math.max(0, wideTimer - dt);
      if (slowTimer > 0) slowTimer = Math.max(0, slowTimer - dt);

      const pw = paddleWidth();
      if (input.left) paddleX -= 610 * dt;
      if (input.right) paddleX += 610 * dt;
      if (input.mouseX !== null) paddleX = input.mouseX;
      paddleX = Math.max(pw / 2 + 12, Math.min(W - pw / 2 - 12, paddleX));

      const speedScale = slowTimer > 0 ? 0.68 : 1;

      // Update power-ups
      for (let i = powerUps.length - 1; i >= 0; i--) {
        const p = powerUps[i];
        p.y += 175 * dt;
        if (p.y >= 476 && p.y <= 508 && Math.abs(p.x - paddleX) <= pw / 2 + 14) {
          soundEngine.playArcadePowerup();
          addScore(30);
          juice.spawnBurst(p.x, 488, POWER_COLOR[p.kind], 12, 150);
          if (p.kind === 'W') {
            wideTimer = 10;
            juice.spawnPopup(p.x, 466, 'WIDE PADDLE', AMBER_HI);
          } else if (p.kind === 'S') {
            slowTimer = 8;
            juice.spawnPopup(p.x, 466, 'SLOW CARRIER', '#8ab4f8');
          } else if (p.kind === '+') {
            shieldActive = true;
            juice.spawnPopup(p.x, 466, 'SHIELD ARMED', EMERALD);
          } else if (p.kind === 'M') {
            juice.spawnPopup(p.x, 466, 'MULTI-BALL!', TEAL_HI);
            const src = balls[0];
            if (src && balls.length < 3) {
              src.stuck = false;
              balls.push({
                x: src.x,
                y: src.y,
                vx: -src.vx * 0.95 + 50,
                vy: -Math.abs(src.vy),
                stuck: false,
                trail: [],
              });
            }
          }
          powerUps.splice(i, 1);
          continue;
        }
        if (p.y > H + 20) powerUps.splice(i, 1);
      }

      // Update balls
      for (let bi = balls.length - 1; bi >= 0; bi--) {
        const b = balls[bi];
        if (b.stuck) {
          b.x = paddleX;
          b.y = 472;
          continue;
        }
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 6) b.trail.shift();

        b.x += b.vx * speedScale * dt;
        b.y += b.vy * speedScale * dt;

        if (b.x < 10) {
          b.x = 10;
          b.vx = Math.abs(b.vx);
          soundEngine.playArcadeBlip(320, 0.03);
        }
        if (b.x > W - 10) {
          b.x = W - 10;
          b.vx = -Math.abs(b.vx);
          soundEngine.playArcadeBlip(320, 0.03);
        }
        if (b.y < 48) {
          b.y = 48;
          b.vy = Math.abs(b.vy);
          soundEngine.playArcadeBlip(380, 0.03);
        }

        // Paddle collision
        if (b.y > 478 && b.y < 502 && b.vy > 0 && Math.abs(b.x - paddleX) < pw / 2 + 8) {
          const offset = (b.x - paddleX) / (pw / 2);
          b.vx = offset * 440;
          b.vy = -Math.abs(b.vy);
          combo = 1;
          paddleHitFlash = 0.24;
          soundEngine.playArcadeBlip(460, 0.045);
          juice.spawnBurst(b.x, 486, TEAL_HI, 6, 110);
        }

        // Shield bar catch
        if (shieldActive && b.y > 512 && b.vy > 0) {
          shieldActive = false;
          b.y = 510;
          b.vy = -Math.abs(b.vy);
          soundEngine.playArcadeChord([392, 523.25]);
          juice.spawnBurst(b.x, 518, EMERALD, 14, 160);
          juice.spawnPopup(b.x, 496, 'SHIELD SAVE', EMERALD);
        }

        // Brick collision with accurate X vs Y normal
        for (const br of bricks) {
          if (br.hp <= 0) continue;
          const closestX = Math.max(br.x, Math.min(b.x, br.x + br.w));
          const closestY = Math.max(br.y, Math.min(b.y, br.y + br.h));
          const dx = b.x - closestX;
          const dy = b.y - closestY;
          if (dx * dx + dy * dy <= 64) {
            if (Math.abs(dx) > Math.abs(dy)) b.vx *= -1;
            else b.vy *= -1;
            br.hp -= 1;
            const bCx = br.x + br.w / 2;
            const bCy = br.y + br.h / 2;
            if (br.hp <= 0) {
              const pts = (br.maxHp === 2 ? 24 : 12) * Math.min(5, combo);
              addScore(pts);
              combo = Math.min(8, combo + 1);
              soundEngine.playArcadeBlip(520 + combo * 45, 0.045);
              juice.spawnBurst(bCx, bCy, br.color, br.maxHp === 2 ? 14 : 9, 160);
              if (br.maxHp === 2) {
                juice.freeze(0.028);
                juice.spawnPopup(bCx, bCy, `+${pts}`, AMBER_HI);
              }
              maybeDropPower(bCx, bCy);
            } else {
              addScore(8);
              soundEngine.playArcadeBlip(290, 0.04);
              juice.spawnBurst(bCx, bCy, INK, 5, 95);
            }
            break;
          }
        }

        if (b.y > H + 18) {
          balls.splice(bi, 1);
        }
      }

      if (balls.length === 0) {
        lives -= 1;
        combo = 1;
        soundEngine.playError('Ball lost');
        juice.flash(RUST, 0.22);
        if (lives <= 0) {
          gameOver = {
            title: 'WALL HELD',
            subtitle: `Cleared to round ${round} with ${score} pts.`,
          };
        } else {
          resetBall();
        }
      }

      if (bricks.every((br) => br.hp <= 0)) {
        round += 1;
        addScore(150);
        soundEngine.playArcadeChord([392, 493.88, 587.33, 783.99]);
        juice.flash(AMBER_HI, 0.16);
        juice.spawnPopup(W / 2, H / 2, `ROUND 0${round} · +150`, AMBER_HI, true);
        buildWall();
        resetBall();
      }
    },
    onKeyPress(key) {
      if (key === 'action' || key === 'up') launchStuck();
    },
    onCanvasClick() {
      launchStuck();
    },
    draw(ctx) {
      drawScene(ctx);
    },
    drawAttract(ctx, t) {
      drawScene(ctx, t);
    },
    getHud() {
      return {
        score,
        round,
        combo,
        modifier:
          wideTimer > 0
            ? 'WIDE BAR'
            : slowTimer > 0
            ? 'SLOW'
            : balls.length > 1
            ? `${balls.length}× MULTI`
            : `${lives} LIVES`,
        anomalyEvent: juice.getAnomaly(),
        gameOver,
      };
    },
  };
}

/* ---------- 03 · PARADOX PONG (TOP-TO-BOTTOM LIGHTNING DUEL) ---------- */
function createPongEngine(): ArcadeEngineInstance {
  const juice = createJuiceSystem();

  // Vertical court bounds flanked by side telemetry columns
  const COURT_L = 152;
  const COURT_R = 808;
  const COURT_T = 20;
  const COURT_B = 520;
  const COURT_W = COURT_R - COURT_L;
  const COURT_H = COURT_B - COURT_T;
  const COURT_CX = (COURT_L + COURT_R) / 2;
  const COURT_CY = (COURT_T + COURT_B) / 2;

  const AI_Y = 52;
  const PLAYER_Y = 488;
  const AI_PAD_W = 128;
  const PLAYER_PAD_W = 138;
  const PAD_H = 12;
  const WIN_SCORE = 5;

  interface ArcPt {
    x: number;
    y: number;
  }

  interface PaddleArc {
    pts: ArcPt[];
    branch?: ArcPt[];
    color: string;
    life: number;
    maxLife: number;
    width: number;
  }

  interface WallFlash {
    side: 'left' | 'right';
    y: number;
    railPts: ArcPt[];
    inwardPts: ArcPt[];
    forkPts: ArcPt[];
    color: string;
    life: number;
    maxLife: number;
  }

  interface ThunderPulse {
    x: number;
    y: number;
    color: string;
    rgba: string;
    wonPoint: boolean;
    life: number;
    maxLife: number;
    goalBolt: ArcPt[];
    strikeForks: ArcPt[][];
  }

  let px = COURT_CX;
  let prevPx = COURT_CX;
  let ax = COURT_CX;
  let bx = COURT_CX;
  let by = COURT_CY;
  let vx = 115;
  let vy = -295;
  let spin = 0;
  let serveDelay = 0.56;
  let serveDir = -1; // -1 = up toward P2 · 2019, +1 = down toward Player · 1986
  let pScore = 0;
  let aScore = 0;
  let rally = 0;
  let score = 0;
  let elapsed = 0;
  let boltSeed = 1;
  let boltJitterTimer = 0;
  let playerFlash = 0;
  let aiFlash = 0;
  let rumbleTimer = 0;
  let gameOver: ArcadeHudSnapshot['gameOver'];

  const trail: { x: number; y: number }[] = [];
  const paddleArcs: PaddleArc[] = [];
  const wallFlashes: WallFlash[] = [];
  const thunderPulses: ThunderPulse[] = [];

  // Deterministic lightweight hash so bolt vertices snap cleanly on fixed cadence
  const hash = (n: number) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  };

  const makeJaggedLine = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    segs: number,
    amp: number,
    seed: number
  ): ArcPt[] => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / len;
    const ny = dx / len;
    const pts: ArcPt[] = [{ x: x1, y: y1 }];
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const envelope = Math.sin(t * Math.PI);
      const jitter = (hash(seed + i * 19.37) * 2 - 1) * amp * (0.45 + envelope * 0.55);
      pts.push({
        x: x1 + dx * t + nx * jitter,
        y: y1 + dy * t + ny * jitter,
      });
    }
    pts.push({ x: x2, y: y2 });
    return pts;
  };

  const strokePolyline = (ctx: CanvasRenderingContext2D, pts: ArcPt[]) => {
    if (pts.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.stroke();
  };

  const spawnPaddleCrackle = (
    cx: number,
    cy: number,
    padCenterX: number,
    padW: number,
    normalY: number,
    color: string,
    intensity: number
  ) => {
    const reduced = isReducedMotion();
    const padLeft = padCenterX - padW / 2;
    const padRight = padCenterX + padW / 2;
    const baseSeed = elapsed * 97 + rally * 13;

    // 1) Lateral high-voltage arcs crawling along the paddle induction rail
    const railArcs = reduced ? 2 : 4;
    for (let i = 0; i < railArcs; i++) {
      const toRight = i % 2 === 0;
      const targetX = toRight
        ? Math.min(padRight, cx + 22 + Math.random() * (padW * 0.55))
        : Math.max(padLeft, cx - 22 - Math.random() * (padW * 0.55));
      const pts = makeJaggedLine(
        cx,
        cy,
        targetX,
        cy + normalY * (3 + Math.random() * 7),
        5,
        reduced ? 4 : 9 + Math.min(6, intensity),
        baseSeed + i * 31
      );
      paddleArcs.push({
        pts,
        color,
        life: 0.22 + Math.random() * 0.08,
        maxLife: 0.28,
        width: 2.2,
      });
    }

    // 2) Outward rebound electric crackle filaments bursting into the court
    const burstCount = reduced ? 2 : Math.min(6, 3 + Math.floor(intensity / 2));
    for (let i = 0; i < burstCount; i++) {
      const spread = (Math.random() - 0.5) * 1.95;
      const len = 30 + Math.random() * (28 + Math.min(34, intensity * 5));
      const ex = cx + Math.sin(spread) * len;
      const ey = cy + normalY * Math.cos(spread * 0.65) * len;
      const pts = makeJaggedLine(cx, cy, ex, ey, 5, reduced ? 4 : 11, baseSeed + 140 + i * 43);
      let branch: ArcPt[] | undefined;
      if (!reduced && pts.length > 3) {
        const mid = pts[2];
        const bAng = spread + (Math.random() > 0.5 ? 0.7 : -0.7);
        const bLen = len * 0.48;
        branch = makeJaggedLine(
          mid.x,
          mid.y,
          mid.x + Math.sin(bAng) * bLen,
          mid.y + normalY * Math.cos(bAng * 0.6) * bLen,
          3,
          6,
          baseSeed + 310 + i * 29
        );
      }
      paddleArcs.push({
        pts,
        branch,
        color,
        life: 0.19 + Math.random() * 0.1,
        maxLife: 0.27,
        width: 1.9,
      });
    }
    if (paddleArcs.length > 36) paddleArcs.splice(0, paddleArcs.length - 36);
  };

  const spawnWallFlash = (side: 'left' | 'right', y: number, color: string) => {
    const reduced = isReducedMotion();
    const wx = side === 'left' ? COURT_L : COURT_R;
    const inward = side === 'left' ? 1 : -1;
    const s = elapsed * 131 + y;
    const railSpan = reduced ? 42 : 76;
    const railPts = makeJaggedLine(
      wx,
      Math.max(COURT_T + 8, y - railSpan),
      wx,
      Math.min(COURT_B - 8, y + railSpan),
      reduced ? 4 : 8,
      reduced ? 4 : 11,
      s
    );
    const reach = reduced ? 32 : 58 + Math.random() * 24;
    const tilt = (Math.random() - 0.5) * 44;
    const inwardPts = makeJaggedLine(wx, y, wx + inward * reach, y + tilt, 5, reduced ? 5 : 13, s + 55);
    const forkBase = inwardPts[Math.min(2, inwardPts.length - 1)];
    const forkPts = makeJaggedLine(
      forkBase.x,
      forkBase.y,
      forkBase.x + inward * (reach * 0.52),
      forkBase.y - tilt * 0.85 + (Math.random() > 0.5 ? 24 : -24),
      3,
      8,
      s + 119
    );

    wallFlashes.push({
      side,
      y,
      railPts,
      inwardPts,
      forkPts,
      color,
      life: 0.27,
      maxLife: 0.27,
    });
    if (wallFlashes.length > 10) wallFlashes.shift();
  };

  const spawnThunderPulse = (x: number, y: number, wonPoint: boolean) => {
    const reduced = isReducedMotion();
    const color = wonPoint ? AMBER_HI : RUST;
    const rgba = wonPoint ? '244, 207, 139' : '199, 90, 74';
    const s = elapsed * 211 + pScore * 17 + aScore * 23;
    const clampedX = Math.max(COURT_L + 24, Math.min(COURT_R - 24, x));
    const goalBolt = makeJaggedLine(
      COURT_L,
      y,
      COURT_R,
      y,
      reduced ? 8 : 16,
      reduced ? 5 : 14,
      s
    );
    const dirY = wonPoint ? 1 : -1;
    const strikeForks: ArcPt[][] = [];
    const forkCount = reduced ? 1 : 3;
    for (let i = 0; i < forkCount; i++) {
      const spreadX = (i - (forkCount - 1) / 2) * 115 + (Math.random() - 0.5) * 40;
      const depth = reduced ? 90 : 145 + Math.random() * 95;
      strikeForks.push(
        makeJaggedLine(
          clampedX,
          y,
          Math.max(COURT_L + 16, Math.min(COURT_R - 16, clampedX + spreadX)),
          y + dirY * depth,
          7,
          reduced ? 6 : 18,
          s + 71 * (i + 1)
        )
      );
    }

    thunderPulses.push({
      x: clampedX,
      y,
      color,
      rgba,
      wonPoint,
      life: 0.72,
      maxLife: 0.72,
      goalBolt,
      strikeForks,
    });
    if (!reduced) rumbleTimer = 0.28;
  };

  const drawLightningBoltBall = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    dirX: number,
    dirY: number,
    heat: number,
    seed: number,
    reduced: boolean
  ) => {
    const mag = Math.max(0.001, Math.hypot(dirX, dirY));
    const fx = dirX / mag;
    const fy = dirY / mag;
    const nx = -fy;
    const ny = fx;

    const boltLen = 42 + heat * 18;
    const half = boltLen * 0.5;
    const tailX = x - fx * half;
    const tailY = y - fy * half;
    const tipX = x + fx * half;
    const tipY = y + fy * half;

    // Classic stylized lightning strike spine (crisp alternating zig-zag)
    const segs = 6;
    const pts: ArcPt[] = [{ x: tailX, y: tailY }];
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const sign = i % 2 === 0 ? 1 : -1;
      const jitter = reduced ? 0.8 : 0.62 + hash(seed + i * 23.1) * 0.75;
      const amp = (8.5 + heat * 3.8) * Math.sin(t * Math.PI * 0.92 + 0.15) * jitter;
      pts.push({
        x: tailX + fx * boltLen * t + nx * sign * amp,
        y: tailY + fy * boltLen * t + ny * sign * amp,
      });
    }
    pts.push({ x: tipX, y: tipY });

    // Primary color shifts from icy 86.6 teal to charged amber-gold as rally escalates
    const glowRgba = heat > 0.45 ? '244, 207, 139' : '158, 224, 216';
    const sheathColor = heat > 0.45 ? AMBER_HI : TEAL_HI;
    const rimColor = heat > 0.65 ? '#fff2cf' : sheathColor;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'miter';

    // 1) Soft plasma corona around bolt center
    const coronaR = 30 + heat * 16;
    const corona = ctx.createRadialGradient(x, y, 2, x, y, coronaR);
    corona.addColorStop(0, `rgba(255, 255, 255, ${0.32 + heat * 0.15})`);
    corona.addColorStop(0.4, `rgba(${glowRgba}, ${0.24 + heat * 0.14})`);
    corona.addColorStop(1, `rgba(${glowRgba}, 0)`);
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(x, y, coronaR, 0, Math.PI * 2);
    ctx.fill();

    // 2) Wide outer glow stroke
    ctx.strokeStyle = `rgba(${glowRgba}, 0.28)`;
    ctx.lineWidth = 11 + heat * 3;
    strokePolyline(ctx, pts);

    // 3) Electric ionized sheath
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 4.6 + heat * 1.2;
    strokePolyline(ctx, pts);

    // 4) Razor-bright incandescent white bolt core
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.1;
    strokePolyline(ctx, pts);

    // 5) Small crackling side forks sprouting off the bolt body
    if (!reduced) {
      const f1Idx = 2;
      const f1 = pts[f1Idx];
      const f1Side = hash(seed + 77) > 0.5 ? 1 : -1;
      const f1Pts: ArcPt[] = [
        f1,
        { x: f1.x + nx * f1Side * 9 - fx * 3, y: f1.y + ny * f1Side * 9 - fy * 3 },
        { x: f1.x + nx * f1Side * 15 + fx * 5, y: f1.y + ny * f1Side * 15 + fy * 5 },
      ];
      ctx.strokeStyle = sheathColor;
      ctx.lineWidth = 2.2;
      strokePolyline(ctx, f1Pts);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      strokePolyline(ctx, f1Pts);

      if (heat > 0.25 || hash(seed + 91) > 0.45) {
        const f2 = pts[4];
        const f2Side = -f1Side;
        const f2Pts: ArcPt[] = [
          f2,
          { x: f2.x + nx * f2Side * 8 + fx * 2, y: f2.y + ny * f2Side * 8 + fy * 2 },
          { x: f2.x + nx * f2Side * 13 + fx * 8, y: f2.y + ny * f2Side * 13 + fy * 8 },
        ];
        ctx.strokeStyle = sheathColor;
        ctx.lineWidth = 1.8;
        strokePolyline(ctx, f2Pts);
      }
    }

    // 6) Charged spear-tip spark
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 3.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  };

  const addScore = (pts: number) => {
    score += pts;
    score += juice.checkAnomaly(score);
  };

  const resetServe = (dir: number) => {
    bx = COURT_CX;
    by = COURT_CY;
    serveDir = dir;
    serveDelay = 0.56;
    vy = dir * 295;
    vx = (Math.random() - 0.5) * 230;
    if (Math.abs(vx) < 60) vx = (Math.random() > 0.5 ? 1 : -1) * 85;
    spin = 0;
    rally = 0;
    trail.length = 0;
  };

  const drawScene = (ctx: CanvasRenderingContext2D, attractT?: number) => {
    const t = attractT ?? elapsed;
    const reduced = isReducedMotion();
    const heat = attractT !== undefined ? 0.35 + Math.sin(t * 1.4) * 0.25 : Math.min(1, rally / 8);

    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);

    // Subtle micro-rumble during thunder point discharge
    ctx.save();
    if (!reduced && rumbleTimer > 0 && attractT === undefined) {
      const mag = (rumbleTimer / 0.28) * 5;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    // Dark recessed court interior
    const courtBg = ctx.createLinearGradient(0, COURT_T, 0, COURT_B);
    courtBg.addColorStop(0, '#091018');
    courtBg.addColorStop(0.5, '#070a10');
    courtBg.addColorStop(1, '#100d09');
    ctx.fillStyle = courtBg;
    ctx.fillRect(COURT_L, COURT_T, COURT_W, COURT_H);

    // Subtle vertical storm-voltage grid inside court
    ctx.strokeStyle = 'rgba(38, 52, 70, 0.22)';
    ctx.lineWidth = 1;
    for (let gx = COURT_L + 82; gx < COURT_R; gx += 82) {
      ctx.beginPath();
      ctx.moveTo(gx, COURT_T);
      ctx.lineTo(gx, COURT_B);
      ctx.stroke();
    }

    // Center court rally heat corona
    if (heat > 0.08) {
      const rg = ctx.createRadialGradient(COURT_CX, COURT_CY, 12, COURT_CX, COURT_CY, 250);
      rg.addColorStop(0, heat > 0.45 ? `rgba(217, 155, 67, ${heat * 0.14})` : `rgba(91, 164, 164, ${heat * 0.12})`);
      rg.addColorStop(1, 'rgba(7, 9, 13, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(COURT_L, COURT_T, COURT_W, COURT_H);
    }

    // Thunder pulses: atmospheric glow burst & expanding concentric shockwave rings
    for (const tp of thunderPulses) {
      const prog = 1 - tp.life / tp.maxLife; // 0 -> 1
      const fade = Math.max(0, tp.life / tp.maxLife);
      // Double-flicker storm return stroke (smooth single decay under reduced motion)
      const flicker = reduced
        ? fade * 0.45
        : fade * (prog < 0.09 ? 1 : prog > 0.16 && prog < 0.25 ? 0.78 : 0.42);

      // Ambient glow wash across the court
      const wash = ctx.createRadialGradient(tp.x, tp.y, 12, tp.x, tp.y, 520 * (0.55 + prog * 0.65));
      wash.addColorStop(0, `rgba(255, 255, 255, ${flicker * 0.34})`);
      wash.addColorStop(0.28, `rgba(${tp.rgba}, ${flicker * 0.32})`);
      wash.addColorStop(1, `rgba(${tp.rgba}, 0)`);
      ctx.fillStyle = wash;
      ctx.fillRect(COURT_L, COURT_T, COURT_W, COURT_H);

      // Whole-canvas subtle thunder glow pulse
      ctx.fillStyle = `rgba(${tp.rgba}, ${flicker * 0.11})`;
      ctx.fillRect(0, 0, W, H);

      // 3 staggered concentric voltage shockwave rings clipped to court
      ctx.save();
      ctx.beginPath();
      ctx.rect(COURT_L, COURT_T, COURT_W, COURT_H);
      ctx.clip();
      for (let rIdx = 0; rIdx < 3; rIdx++) {
        const rp = prog - rIdx * 0.11;
        if (rp <= 0 || rp >= 1) continue;
        const rad = 22 + rp * 480;
        const ra = (1 - rp) * (rIdx === 0 ? 0.78 : 0.45);
        ctx.strokeStyle = rIdx === 0 ? `rgba(255,255,255,${ra})` : `rgba(${tp.rgba},${ra})`;
        ctx.lineWidth = Math.max(1, (1 - rp) * (rIdx === 0 ? 4.5 : 2.5));
        ctx.beginPath();
        ctx.arc(tp.x, tp.y, rad, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Goal-line jagged discharge bolt + ground-strike forks
      if (fade > 0.25) {
        const boltAlpha = Math.min(1, (fade - 0.25) * 1.45) * (reduced ? 0.7 : prog > 0.16 && prog < 0.25 ? 1 : 0.85);
        ctx.lineCap = 'round';
        ctx.strokeStyle = `rgba(${tp.rgba}, ${boltAlpha * 0.55})`;
        ctx.lineWidth = 9;
        strokePolyline(ctx, tp.goalBolt);
        ctx.strokeStyle = `rgba(255, 255, 255, ${boltAlpha})`;
        ctx.lineWidth = 2.6;
        strokePolyline(ctx, tp.goalBolt);

        for (const fk of tp.strikeForks) {
          ctx.strokeStyle = `rgba(${tp.rgba}, ${boltAlpha * 0.65})`;
          ctx.lineWidth = 5;
          strokePolyline(ctx, fk);
          ctx.strokeStyle = `rgba(255, 255, 255, ${boltAlpha * 0.92})`;
          ctx.lineWidth = 1.6;
          strokePolyline(ctx, fk);
        }
      }
      ctx.restore();
    }

    // Center horizontal 02:12 seam line & phase ring
    ctx.strokeStyle = 'rgba(38, 52, 70, 0.9)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(COURT_CX, COURT_CY, 54, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = heat > 0.45 ? 'rgba(217, 155, 67, 0.42)' : 'rgba(91, 164, 164, 0.36)';
    ctx.setLineDash([8, 10]);
    ctx.beginPath();
    ctx.moveTo(COURT_L, COURT_CY);
    ctx.lineTo(COURT_R, COURT_CY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Top & bottom goal discharge thresholds
    ctx.strokeStyle = 'rgba(91, 164, 164, 0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(COURT_L, COURT_T);
    ctx.lineTo(COURT_R, COURT_T);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(217, 155, 67, 0.42)';
    ctx.beginPath();
    ctx.moveTo(COURT_L, COURT_B);
    ctx.lineTo(COURT_R, COURT_B);
    ctx.stroke();

    // Conductive left & right copper-steel bounce rails with insulator notches
    ctx.strokeStyle = '#33465d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(COURT_L, COURT_T);
    ctx.lineTo(COURT_L, COURT_B);
    ctx.moveTo(COURT_R, COURT_T);
    ctx.lineTo(COURT_R, COURT_B);
    ctx.stroke();

    ctx.fillStyle = '#475c74';
    for (let ny = COURT_T + 42; ny < COURT_B; ny += 52) {
      ctx.fillRect(COURT_L - 4, ny - 2, 4, 4);
      ctx.fillRect(COURT_R, ny - 2, 4, 4);
    }

    // Watermark court labels (subtle inside each half)
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = 'rgba(91, 164, 164, 0.34)';
    ctx.fillText('▲  P2 · 2019 RELAY  ▲', COURT_CX, COURT_T + 15);
    ctx.fillStyle = 'rgba(217, 155, 67, 0.36)';
    ctx.fillText('▼  YOU · 1986 COIL  ▼', COURT_CX, COURT_B - 6);
    ctx.restore();

    // Wall collision zig-zag impact flashes
    for (const wf of wallFlashes) {
      const a = Math.max(0, wf.life / wf.maxLife);
      const wx = wf.side === 'left' ? COURT_L : COURT_R;
      const rgba = wf.color === AMBER_HI ? '244, 207, 139' : '158, 224, 216';

      // Local glowing bloom along rail impact point
      const bloom = ctx.createRadialGradient(wx, wf.y, 2, wx, wf.y, 64);
      bloom.addColorStop(0, `rgba(255, 255, 255, ${a * 0.72})`);
      bloom.addColorStop(0.35, `rgba(${rgba}, ${a * 0.45})`);
      bloom.addColorStop(1, `rgba(${rgba}, 0)`);
      ctx.fillStyle = bloom;
      ctx.beginPath();
      ctx.arc(wx, wf.y, 64, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'miter';

      // Vertical zig-zag discharge running along wall rail
      ctx.strokeStyle = `rgba(${rgba}, ${a * 0.5})`;
      ctx.lineWidth = 7.5;
      strokePolyline(ctx, wf.railPts);
      ctx.strokeStyle = `rgba(255, 255, 255, ${a})`;
      ctx.lineWidth = 2.1;
      strokePolyline(ctx, wf.railPts);

      // Inward forked zig-zag lightning spike
      ctx.strokeStyle = `rgba(${rgba}, ${a * 0.65})`;
      ctx.lineWidth = 5.5;
      strokePolyline(ctx, wf.inwardPts);
      ctx.strokeStyle = `rgba(255, 255, 255, ${a})`;
      ctx.lineWidth = 2;
      strokePolyline(ctx, wf.inwardPts);

      ctx.strokeStyle = `rgba(${rgba}, ${a * 0.6})`;
      ctx.lineWidth = 3;
      strokePolyline(ctx, wf.forkPts);
      ctx.strokeStyle = `rgba(255, 255, 255, ${a * 0.9})`;
      ctx.lineWidth = 1.2;
      strokePolyline(ctx, wf.forkPts);
      ctx.restore();
    }

    // Horizontal Paddles (Top = AI 2019, Bottom = Player 1986)
    const drawAiX =
      attractT !== undefined
        ? COURT_CX + Math.sin(t * 2.05 + 0.35) * 210
        : ax;
    const drawPlayerX =
      attractT !== undefined
        ? COURT_CX + Math.sin(t * 2.05) * 210
        : px;

    const drawInductionPaddle = (
      cx: number,
      cy: number,
      pw: number,
      bodyColor: string,
      edgeColor: string,
      glowRgba: string,
      isBottom: boolean,
      flashAmt: number
    ) => {
      const left = cx - pw / 2;
      const top = cy - PAD_H / 2;

      // Ambient induction aura
      const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, pw * 0.66);
      aura.addColorStop(0, `rgba(${glowRgba}, ${0.14 + flashAmt * 0.5})`);
      aura.addColorStop(1, `rgba(${glowRgba}, 0)`);
      ctx.fillStyle = aura;
      ctx.fillRect(left - 24, top - 22, pw + 48, PAD_H + 44);

      // Main rail body
      ctx.fillStyle = flashAmt > 0.25 ? '#ffffff' : bodyColor;
      ctx.fillRect(left, top, pw, PAD_H);

      // Charged striking face edge
      ctx.fillStyle = flashAmt > 0.08 ? '#ffffff' : edgeColor;
      ctx.fillRect(left + 4, isBottom ? top : top + PAD_H - 3, pw - 8, 3);

      // Charged capacitor end-nodes
      ctx.fillStyle = edgeColor;
      ctx.fillRect(left - 2, top - 2, 6, PAD_H + 4);
      ctx.fillRect(left + pw - 4, top - 2, 6, PAD_H + 4);
    };

    drawInductionPaddle(
      drawAiX,
      AI_Y,
      AI_PAD_W,
      TEAL,
      TEAL_HI,
      '158, 224, 216',
      false,
      aiFlash / 0.24
    );
    drawInductionPaddle(
      drawPlayerX,
      PLAYER_Y,
      PLAYER_PAD_W,
      INK,
      AMBER_HI,
      '244, 207, 139',
      true,
      playerFlash / 0.24
    );

    // Paddle hit electric crackle arc filaments
    for (const arc of paddleArcs) {
      const a = Math.max(0, arc.life / arc.maxLife);
      const rgba = arc.color === AMBER_HI ? '244, 207, 139' : '158, 224, 216';
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = `rgba(${rgba}, ${a * 0.55})`;
      ctx.lineWidth = arc.width * 2.8;
      strokePolyline(ctx, arc.pts);
      ctx.strokeStyle = `rgba(255, 255, 255, ${a})`;
      ctx.lineWidth = Math.max(1, arc.width * 0.72);
      strokePolyline(ctx, arc.pts);
      if (arc.branch) {
        ctx.strokeStyle = `rgba(${rgba}, ${a * 0.5})`;
        ctx.lineWidth = 2.6;
        strokePolyline(ctx, arc.branch);
        ctx.strokeStyle = `rgba(255, 255, 255, ${a * 0.85})`;
        ctx.lineWidth = 1;
        strokePolyline(ctx, arc.branch);
      }
      ctx.restore();
    }

    // Lightning Bolt Ball + Electric Ghost Trail
    if (attractT !== undefined) {
      const phase = t * 2.35;
      const abx = COURT_CX + Math.sin(phase * 1.15) * 235;
      const aby = COURT_CY + Math.cos(phase * 1.7) * 188;
      const avx = Math.cos(phase * 1.15) * 235 * 1.15;
      const avy = -Math.sin(phase * 1.7) * 188 * 1.7;
      // Subtle attract trail
      ctx.save();
      ctx.strokeStyle = 'rgba(158, 224, 216, 0.3)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 5; i >= 0; i--) {
        const pt = phase - i * 0.06;
        const tx = COURT_CX + Math.sin(pt * 1.15) * 235;
        const ty = COURT_CY + Math.cos(pt * 1.7) * 188;
        if (i === 5) ctx.moveTo(tx, ty);
        else ctx.lineTo(tx, ty);
      }
      ctx.stroke();
      ctx.restore();
      drawLightningBoltBall(
        ctx,
        abx,
        aby,
        avx,
        avy,
        heat,
        Math.floor(t * 22),
        reduced
      );
    } else {
      // Jagged electric afterimage trail connecting recent positions
      if (trail.length > 1) {
        const rgba = heat > 0.45 ? '244, 207, 139' : '158, 224, 216';
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 1; i < trail.length; i++) {
          const p0 = trail[i - 1];
          const p1 = trail[i];
          const frac = i / trail.length;
          const jitterX = reduced ? 0 : (hash(boltSeed + i * 17.3) - 0.5) * 10 * frac;
          const midX = (p0.x + p1.x) * 0.5 + jitterX;
          const midY = (p0.y + p1.y) * 0.5;
          ctx.strokeStyle = `rgba(${rgba}, ${frac * 0.42})`;
          ctx.lineWidth = 1.2 + frac * 3.2;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(midX, midY);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      drawLightningBoltBall(
        ctx,
        bx,
        by,
        serveDelay > 0 ? 0 : vx,
        serveDelay > 0 ? serveDir : vy,
        heat,
        boltSeed,
        reduced
      );

      // Serve charging indicator arrow pointing vertically toward receiver
      if (serveDelay > 0) {
        const pulse = 0.65 + Math.sin(elapsed * 22) * 0.35;
        const arrowColor = serveDir > 0 ? AMBER_HI : TEAL_HI;
        const aStart = by + serveDir * 30;
        const aEnd = by + serveDir * 60;
        ctx.save();
        ctx.strokeStyle = arrowColor;
        ctx.fillStyle = arrowColor;
        ctx.globalAlpha = pulse;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(bx, aStart);
        ctx.lineTo(bx, aEnd);
        ctx.moveTo(bx - 7, aEnd - serveDir * 8);
        ctx.lineTo(bx, aEnd);
        ctx.lineTo(bx + 7, aEnd - serveDir * 8);
        ctx.stroke();

        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(
          serveDir > 0 ? 'CHARGING ↓' : 'CHARGING ↑',
          COURT_CX,
          COURT_CY - serveDir * 38
        );
        ctx.restore();
      }
    }

    // Left flanking telemetry column — P2 (top) & YOU (bottom) scores + 5 voltage pips
    ctx.save();
    ctx.textAlign = 'center';
    const leftCx = COURT_L / 2;

    // P2 · 2019 readout (top)
    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = TEAL_HI;
    ctx.fillText('P2 · 2019', leftCx, 62);
    ctx.font = 'bold 50px monospace';
    ctx.fillStyle = aScore > pScore ? TEAL_HI : 'rgba(158, 224, 216, 0.72)';
    ctx.fillText(String(aScore), leftCx, 114);
    for (let i = 0; i < WIN_SCORE; i++) {
      const pipX = leftCx - ((WIN_SCORE - 1) * 16) / 2 + i * 16;
      ctx.fillStyle = i < aScore ? TEAL_HI : '#1c2836';
      ctx.fillRect(pipX - 4, 128, 8, 8);
    }

    // Mid divider
    ctx.strokeStyle = '#1e2a38';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(28, COURT_CY);
    ctx.lineTo(COURT_L - 28, COURT_CY);
    ctx.stroke();
    ctx.font = '10px monospace';
    ctx.fillStyle = MUTED;
    ctx.fillText('FIRST TO 5', leftCx, COURT_CY - 8);
    ctx.fillText('02:12 SEAM', leftCx, COURT_CY + 16);

    // YOU · 1986 readout (bottom)
    for (let i = 0; i < WIN_SCORE; i++) {
      const pipX = leftCx - ((WIN_SCORE - 1) * 16) / 2 + i * 16;
      ctx.fillStyle = i < pScore ? AMBER_HI : '#24201a';
      ctx.fillRect(pipX - 4, H - 140, 8, 8);
    }
    ctx.font = 'bold 50px monospace';
    ctx.fillStyle = pScore >= aScore ? AMBER_HI : 'rgba(244, 207, 139, 0.72)';
    ctx.fillText(String(pScore), leftCx, H - 76);
    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = AMBER_HI;
    ctx.fillText('YOU · 1986', leftCx, H - 52);

    // Right flanking telemetry column — Voltage gauge, Rally & Speed
    const rightCx = COURT_R + (W - COURT_R) / 2;
    const speedMult = (Math.hypot(vx, vy) / 315).toFixed(1);

    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = MUTED;
    ctx.fillText('COIL CHARGE', rightCx, 72);

    const barH = 190;
    const barW = 14;
    const barX = rightCx - barW / 2;
    const barY = 88;
    ctx.fillStyle = '#0d141d';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.strokeStyle = '#263446';
    ctx.strokeRect(barX, barY, barW, barH);

    const fillH = Math.max(8, Math.round(barH * Math.max(0.08, heat)));
    const barGrad = ctx.createLinearGradient(0, barY + barH, 0, barY);
    barGrad.addColorStop(0, TEAL);
    barGrad.addColorStop(0.55, TEAL_HI);
    barGrad.addColorStop(1, AMBER_HI);
    ctx.fillStyle = barGrad;
    ctx.fillRect(barX + 2, barY + barH - fillH + 1, barW - 4, fillH - 2);

    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = heat > 0.45 ? AMBER_HI : TEAL_HI;
    ctx.fillText(`${Math.round(86 + heat * 244)} kV`, rightCx, barY + barH + 22);

    ctx.font = '10px monospace';
    ctx.fillStyle = MUTED;
    ctx.fillText('RALLY', rightCx, 360);
    ctx.font = 'bold 28px monospace';
    ctx.fillStyle = heat > 0.45 ? AMBER_HI : INK;
    ctx.fillText(String(rally), rightCx, 390);

    ctx.font = '10px monospace';
    ctx.fillStyle = MUTED;
    ctx.fillText('VELOCITY', rightCx, 430);
    ctx.font = 'bold 16px monospace';
    ctx.fillStyle = TEAL_HI;
    ctx.fillText(`${speedMult}×`, rightCx, 452);

    ctx.font = '10px monospace';
    ctx.fillStyle = 'rgba(102, 114, 130, 0.78)';
    ctx.fillText('◀ A/D · DRAG ▶', rightCx, H - 36);
    ctx.restore();

    ctx.restore(); // end rumble transform

    juice.drawOverlay(ctx);
  };

  return {
    update(dt, input) {
      elapsed += dt;
      // Decay visual electric effects even during brief hit-stop frames
      if (playerFlash > 0) playerFlash = Math.max(0, playerFlash - dt);
      if (aiFlash > 0) aiFlash = Math.max(0, aiFlash - dt);
      if (rumbleTimer > 0) rumbleTimer = Math.max(0, rumbleTimer - dt);
      for (let i = paddleArcs.length - 1; i >= 0; i--) {
        paddleArcs[i].life -= dt;
        if (paddleArcs[i].life <= 0) paddleArcs.splice(i, 1);
      }
      for (let i = wallFlashes.length - 1; i >= 0; i--) {
        wallFlashes[i].life -= dt;
        if (wallFlashes[i].life <= 0) wallFlashes.splice(i, 1);
      }
      for (let i = thunderPulses.length - 1; i >= 0; i--) {
        thunderPulses[i].life -= dt;
        if (thunderPulses[i].life <= 0) thunderPulses.splice(i, 1);
      }

      // Snap lightning bolt geometry every ~32ms for crisp electric crackle
      boltJitterTimer += dt;
      if (boltJitterTimer >= 0.032) {
        boltJitterTimer = 0;
        boltSeed += 1;
      }

      if (juice.tick(dt)) return;
      if (gameOver) return;

      // Bottom player paddle (horizontal movement)
      const pMin = COURT_L + PLAYER_PAD_W / 2 + 4;
      const pMax = COURT_R - PLAYER_PAD_W / 2 - 4;
      prevPx = px;
      if (input.left) px -= 610 * dt;
      if (input.right) px += 610 * dt;
      if (input.mouseX !== null) {
        px = input.mouseX;
      }
      px = Math.max(pMin, Math.min(pMax, px));
      const paddleVel = (px - prevPx) / Math.max(0.008, dt);

      // Top AI paddle ("P2 · 2019")
      const aMin = COURT_L + AI_PAD_W / 2 + 4;
      const aMax = COURT_R - AI_PAD_W / 2 - 4;
      const target = vy < 0 ? bx + Math.sin(elapsed * 2.35) * 26 : COURT_CX;
      const aiSpd = 315 + pScore * 22;
      if (ax < target - 10) ax += aiSpd * dt;
      if (ax > target + 10) ax -= aiSpd * dt;
      ax = Math.max(aMin, Math.min(aMax, ax));

      if (serveDelay > 0) {
        serveDelay = Math.max(0, serveDelay - dt);
        return;
      }

      trail.push({ x: bx, y: by });
      if (trail.length > 9) trail.shift();

      vx += spin * dt;
      vx = Math.max(-490, Math.min(490, vx));
      bx += vx * dt;
      by += vy * dt;

      const heatColor = rally >= 4 ? AMBER_HI : TEAL_HI;

      // Left / Right wall collisions -> Zig-zag lightning impact flash + zap SFX
      if (bx < COURT_L + 10) {
        bx = COURT_L + 10;
        vx = Math.abs(vx);
        soundEngine.playArcadeZap();
        spawnWallFlash('left', by, heatColor);
        juice.spawnBurst(COURT_L + 6, by, heatColor, 7, 150);
      }
      if (bx > COURT_R - 10) {
        bx = COURT_R - 10;
        vx = -Math.abs(vx);
        soundEngine.playArcadeZap();
        spawnWallFlash('right', by, heatColor);
        juice.spawnBurst(COURT_R - 6, by, heatColor, 7, 150);
      }

      // Bottom Player paddle hit -> Electric crackle filaments + crackle SFX
      if (
        by > PLAYER_Y - PAD_H / 2 - 12 &&
        by < PLAYER_Y + PAD_H / 2 + 6 &&
        vy > 0 &&
        Math.abs(bx - px) < PLAYER_PAD_W / 2 + 12
      ) {
        by = PLAYER_Y - PAD_H / 2 - 12;
        vy = -Math.min(600, Math.abs(vy) * 1.065);
        const rel = (bx - px) / (PLAYER_PAD_W / 2);
        vx = Math.max(-460, Math.min(460, rel * 360 + paddleVel * 0.16));
        spin = Math.max(-170, Math.min(170, paddleVel * 0.22));
        rally += 1;
        playerFlash = 0.24;
        const pts = 18 + rally * 4;
        addScore(pts);
        soundEngine.playArcadeCrackle(rally);
        spawnPaddleCrackle(bx, PLAYER_Y - PAD_H / 2, px, PLAYER_PAD_W, -1, AMBER_HI, rally);
        juice.spawnBurst(bx, PLAYER_Y - 6, AMBER_HI, rally >= 4 ? 14 : 9, 195);
        if (rally >= 4) {
          juice.freeze(0.026);
          juice.spawnPopup(
            Math.max(COURT_L + 60, Math.min(COURT_R - 60, bx)),
            PLAYER_Y - 30,
            `ARC ×${rally}`,
            AMBER_HI
          );
        }
      }

      // Top AI paddle hit -> Electric crackle filaments + crackle SFX
      if (
        by < AI_Y + PAD_H / 2 + 12 &&
        by > AI_Y - PAD_H / 2 - 6 &&
        vy < 0 &&
        Math.abs(bx - ax) < AI_PAD_W / 2 + 12
      ) {
        by = AI_Y + PAD_H / 2 + 12;
        vy = Math.min(600, Math.abs(vy) * 1.055);
        const rel = (bx - ax) / (AI_PAD_W / 2);
        vx = Math.max(-450, Math.min(450, rel * 350));
        spin *= 0.35;
        aiFlash = 0.24;
        soundEngine.playArcadeCrackle(Math.max(1, rally - 1));
        spawnPaddleCrackle(bx, AI_Y + PAD_H / 2, ax, AI_PAD_W, 1, TEAL_HI, Math.max(1, rally));
        juice.spawnBurst(bx, AI_Y + 6, TEAL_HI, 9, 175);
      }

      // Point scored against player (bottom breach) -> Thunder pulse + rumble
      if (by > COURT_B + 12) {
        aScore += 1;
        soundEngine.playArcadeThunder(false);
        spawnThunderPulse(bx, COURT_B, false);
        juice.spawnBurst(
          Math.max(COURT_L + 20, Math.min(COURT_R - 20, bx)),
          COURT_B - 4,
          RUST,
          18,
          260
        );
        juice.spawnPopup(COURT_CX, COURT_B - 58, 'ECHO SURGE', RUST, true);
        if (aScore >= WIN_SCORE) {
          gameOver = {
            title: 'ECHO WINS',
            subtitle: `Match ended ${pScore}–${aScore}. Score ${score}.`,
          };
        } else {
          resetServe(-1);
        }
      }

      // Point scored by player (top breach) -> Thunder pulse + glow burst
      if (by < COURT_T - 12) {
        pScore += 1;
        addScore(110);
        soundEngine.playArcadeThunder(true);
        spawnThunderPulse(bx, COURT_T, true);
        juice.spawnBurst(
          Math.max(COURT_L + 20, Math.min(COURT_R - 20, bx)),
          COURT_T + 4,
          AMBER_HI,
          20,
          280
        );
        juice.spawnPopup(COURT_CX, COURT_T + 72, '+110 THUNDER POINT', AMBER_HI, true);
        if (pScore >= WIN_SCORE) {
          gameOver = {
            title: 'PARADOX WON',
            subtitle: `You defeated Player 2 · ${pScore}–${aScore}. Score ${score}.`,
            won: true,
          };
        } else {
          resetServe(1);
        }
      }
    },
    onKeyPress() {},
    onCanvasClick() {},
    draw(ctx) {
      drawScene(ctx);
    },
    drawAttract(ctx, t) {
      drawScene(ctx, t);
    },
    getHud() {
      return {
        score,
        round: pScore + aScore + 1,
        combo: Math.max(1, rally),
        modifier: `${pScore} : ${aScore}`,
        anomalyEvent: juice.getAnomaly(),
        gameOver,
      };
    },
  };
}

/* ---------- 04 · TEMPORAL SNAKE ---------- */
function createSnakeEngine(): ArcadeEngineInstance {
  const juice = createJuiceSystem();
  const cols = 30;
  const rows = 16;
  const cell = 28;
  const ox = (W - cols * cell) / 2;
  const oy = (H - rows * cell) / 2 + 10;
  const eras = ['1920', '1953', '1986', '2019'];
  const eraColors = ['#c9a96e', '#7cc2be', AMBER_HI, '#8ab4f8'];
  let eraIdx = 2;
  const snake = [
    { x: 10, y: 8 },
    { x: 9, y: 8 },
    { x: 8, y: 8 },
  ];
  let dir = { x: 1, y: 0 };
  const dirQueue: { x: number; y: number }[] = [];
  let food = { x: 20, y: 8 };
  let bonusShard: { x: number; y: number; timer: number; max: number } | null = null;
  let foodCount = 0;
  let timer = 0;
  let elapsed = 0;
  let score = 0;
  let gameOver: ArcadeHudSnapshot['gameOver'];

  const addScore = (pts: number) => {
    score += pts;
    score += juice.checkAnomaly(score);
  };

  const randomFreeCell = () => {
    for (let t = 0; t < 120; t++) {
      const fx = Math.floor(Math.random() * cols);
      const fy = Math.floor(Math.random() * rows);
      if (
        !snake.some((s) => s.x === fx && s.y === fy) &&
        !(food.x === fx && food.y === fy) &&
        !(bonusShard && bonusShard.x === fx && bonusShard.y === fy)
      ) {
        return { x: fx, y: fy };
      }
    }
    return { x: 1, y: 1 };
  };

  const queueDir = (nx: number, ny: number) => {
    const ref = dirQueue.length > 0 ? dirQueue[dirQueue.length - 1] : dir;
    if (ref.x === nx && ref.y === ny) return;
    if (ref.x === -nx && ref.y === -ny) return; // Prevent instant 180 reversal
    if (dirQueue.length < 2) {
      dirQueue.push({ x: nx, y: ny });
    }
  };

  const drawScene = (ctx: CanvasRenderingContext2D, attractT?: number) => {
    const t = attractT ?? elapsed;
    const reduced = isReducedMotion();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);

    // Header
    ctx.font = '11px monospace';
    ctx.fillStyle = eraColors[eraIdx];
    ctx.textAlign = 'left';
    ctx.fillText(`ERA CARRIER · ${eras[eraIdx]}`, ox, 26);
    ctx.textAlign = 'right';
    ctx.fillStyle = MUTED;
    ctx.fillText(`LENGTH ${snake.length} · SWIPE OR ARROWS`, ox + cols * cell, 26);

    // Board frame, era watermark & glowing perimeter
    ctx.fillStyle = '#080c13';
    ctx.fillRect(ox, oy, cols * cell, rows * cell);
    ctx.strokeStyle = eraColors[eraIdx];
    ctx.globalAlpha = 0.32;
    ctx.lineWidth = 2;
    ctx.strokeRect(ox, oy, cols * cell, rows * cell);
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.font = 'bold 124px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = eraColors[eraIdx];
    ctx.globalAlpha = 0.055;
    ctx.fillText(eras[eraIdx], ox + (cols * cell) / 2, oy + (rows * cell) / 2);
    ctx.restore();

    ctx.fillStyle = 'rgba(102, 114, 130, 0.14)';
    for (let r = 1; r < rows; r++) {
      for (let c = 1; c < cols; c++) {
        ctx.fillRect(ox + c * cell - 1, oy + r * cell - 1, 2, 2);
      }
    }

    // Standard pulsing era food node with orbiting reticle brackets
    const fCol = eraColors[eraIdx];
    const fcx = ox + food.x * cell + cell / 2;
    const fcy = oy + food.y * cell + cell / 2;
    const pulse = reduced ? 0.9 : 0.78 + 0.22 * Math.sin(t * 6);
    ctx.fillStyle = `rgba(217, 155, 67, ${(0.24 * pulse).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(fcx, fcy, cell * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = fCol;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(fcx, fcy, cell * 0.48, reduced ? 0 : t * 2, (reduced ? 0 : t * 2) + Math.PI * 1.4);
    ctx.stroke();

    ctx.fillStyle = fCol;
    ctx.beginPath();
    ctx.roundRect(ox + food.x * cell + 3, oy + food.y * cell + 3, cell - 6, cell - 6, 5);
    ctx.fill();
    ctx.fillStyle = BG;
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(eras[eraIdx].slice(2), fcx, fcy + 3);

    // Timed golden 86.6 bonus shard
    if (bonusShard && attractT === undefined) {
      const bcx = ox + bonusShard.x * cell + cell / 2;
      const bcy = oy + bonusShard.y * cell + cell / 2;
      const ratio = bonusShard.timer / bonusShard.max;
      ctx.fillStyle = 'rgba(244, 207, 139, 0.2)';
      ctx.beginPath();
      ctx.arc(bcx, bcy, cell * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = TEAL_HI;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(bcx, bcy, cell * 0.64, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.stroke();
      ctx.save();
      ctx.translate(bcx, bcy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = AMBER_HI;
      ctx.fillRect(-7, -7, 14, 14);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-2.5, -2.5, 5, 5);
      ctx.restore();
    }

    // Connected cyber-serpent body with spine trace & sensor head
    const list =
      attractT !== undefined
        ? Array.from({ length: 8 }, (_, i) => ({
            x: 15 + Math.round(Math.cos(t * 1.4 - i * 0.35) * 7),
            y: 8 + Math.round(Math.sin(t * 2.1 - i * 0.35) * 4),
          }))
        : snake;

    // Spine bridges connecting adjacent cells
    for (let i = 0; i < list.length - 1; i++) {
      const a = list[i];
      const b = list[i + 1];
      if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) !== 1) continue;
      const fade = Math.max(0.35, 1 - (i / Math.max(10, list.length)) * 0.6);
      const ax = ox + a.x * cell + cell / 2;
      const ay = oy + a.y * cell + cell / 2;
      const bx = ox + b.x * cell + cell / 2;
      const by = oy + b.y * cell + cell / 2;
      ctx.strokeStyle = `rgba(91, 164, 164, ${(fade * 0.72).toFixed(3)})`;
      ctx.lineWidth = cell - 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }

    list.forEach((s, i) => {
      const fade = Math.max(0.38, 1 - (i / Math.max(10, list.length)) * 0.6);
      const cx = ox + s.x * cell + cell / 2;
      const cy = oy + s.y * cell + cell / 2;
      const pad = i === 0 ? 1.5 : 3;
      ctx.fillStyle = i === 0 ? AMBER_HI : `rgba(158, 224, 216, ${fade})`;
      ctx.beginPath();
      ctx.roundRect(ox + s.x * cell + pad, oy + s.y * cell + pad, cell - pad * 2, cell - pad * 2, i === 0 ? 6 : 4);
      ctx.fill();
      if (i > 0 && i % 2 === 0) {
        ctx.fillStyle = eraColors[eraIdx];
        ctx.globalAlpha = fade * 0.85;
        ctx.beginPath();
        ctx.arc(cx, cy, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      if (i === 0) {
        // Head glow + directional visor eyes + sensor arc
        const headAng = Math.atan2(dir.y, dir.x);
        ctx.strokeStyle = 'rgba(244, 207, 139, 0.35)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(cx + dir.x * 4, cy + dir.y * 4, cell * 0.64, headAng - 0.55, headAng + 0.55);
        ctx.stroke();

        ctx.fillStyle = BG;
        const ex = dir.x * 5;
        const ey = dir.y * 5;
        ctx.fillRect(cx + ex - 2 + dir.y * 4, cy + ey - 2 + dir.x * 4, 3.5, 3.5);
        ctx.fillRect(cx + ex - 2 - dir.y * 4, cy + ey - 2 - dir.x * 4, 3.5, 3.5);
      }
    });

    juice.drawOverlay(ctx);
  };

  return {
    update(dt) {
      elapsed += dt;
      if (juice.tick(dt)) return;
      if (gameOver) return;

      if (bonusShard) {
        bonusShard.timer -= dt;
        if (bonusShard.timer <= 0) bonusShard = null;
      }

      const step = Math.max(0.068, 0.132 - Math.floor(score / 110) * 0.008);
      timer += dt;
      if (timer < step) return;
      timer = 0;

      if (dirQueue.length > 0) {
        dir = dirQueue.shift()!;
      }

      const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
      if (
        head.x < 0 ||
        head.x >= cols ||
        head.y < 0 ||
        head.y >= rows ||
        snake.some((s) => s.x === head.x && s.y === head.y)
      ) {
        soundEngine.playArcadeExplosion();
        juice.spawnBurst(
          ox + snake[0].x * cell + cell / 2,
          oy + snake[0].y * cell + cell / 2,
          RUST,
          16,
          180
        );
        juice.flash(RUST, 0.28);
        gameOver = {
          title: 'LOOP COLLISION',
          subtitle: `Timeline length reached ${snake.length}. Score ${score}.`,
        };
        return;
      }

      snake.unshift(head);
      const hcx = ox + head.x * cell + cell / 2;
      const hcy = oy + head.y * cell + cell / 2;

      if (bonusShard && head.x === bonusShard.x && head.y === bonusShard.y) {
        addScore(120);
        soundEngine.playArcadePowerup();
        juice.spawnBurst(hcx, hcy, AMBER_HI, 16, 175);
        juice.spawnPopup(hcx, hcy - 12, '+120 · 86.6', AMBER_HI, true);
        bonusShard = null;
      }

      if (head.x === food.x && head.y === food.y) {
        addScore(35);
        foodCount += 1;
        eraIdx = (eraIdx + 1) % eras.length;
        soundEngine.playArcadeBlip(560 + eraIdx * 85, 0.055);
        juice.spawnBurst(hcx, hcy, eraColors[eraIdx], 10, 140);
        juice.spawnPopup(hcx, hcy - 10, `+35 ${eras[eraIdx]}`, eraColors[eraIdx]);
        food = randomFreeCell();
        if (foodCount % 4 === 0 && !bonusShard) {
          const pos = randomFreeCell();
          bonusShard = { x: pos.x, y: pos.y, timer: 6.5, max: 6.5 };
        }
      } else {
        snake.pop();
      }
    },
    onKeyPress(key) {
      if (key === 'up') queueDir(0, -1);
      if (key === 'down') queueDir(0, 1);
      if (key === 'left') queueDir(-1, 0);
      if (key === 'right') queueDir(1, 0);
    },
    onCanvasClick() {},
    draw(ctx) {
      drawScene(ctx);
    },
    drawAttract(ctx, t) {
      drawScene(ctx, t);
    },
    getHud() {
      return {
        score,
        round: Math.max(1, Math.floor(snake.length / 4)),
        combo: Math.max(1, Math.floor((snake.length - 2) / 2)),
        modifier: bonusShard ? '86.6 SHARD' : eras[eraIdx],
        anomalyEvent: juice.getAnomaly(),
        gameOver,
      };
    },
  };
}

/* ---------- 05 · SIGNAL FISHER (RELAX MODE — ZERO FAIL STATE) ---------- */
function createFisherEngine(): ArcadeEngineInstance {
  const juice = createJuiceSystem();
  let needle = 0.5;
  let target = 0.52;
  let targetPhase = 0;
  let lock = 0;
  let score = 0;
  let streak = 0;
  let catches = 0;
  let elapsed = 0;
  let ripple = 0;
  let whisper = 'Drift inside the warm band — no failure state.';
  const whispers = [
    '"Don’t trust the second knock at 02:12."',
    '"The brass wire remembers every hand."',
    '"86.6 FM — clear air beneath the quarry pines."',
    '"Three voices on one brown iron tape."',
    '"Hannah left the third brass token warming."',
    '"Emil wound the coil for grief, not time."',
    '"Every thirty-three years the ridge answers."',
    '"Hold the carrier steady. You are almost home."',
  ];

  const dust = Array.from({ length: 28 }, (_, i) => ({
    x: ((i * 97) % 900) + 30,
    y: ((i * 53) % 420) + 60,
    r: 1 + (i % 3) * 0.7,
    spd: 8 + (i % 5) * 4,
  }));

  const addScore = (pts: number) => {
    score += pts;
    score += juice.checkAnomaly(score);
  };

  const drawScene = (ctx: CanvasRenderingContext2D, attractT?: number) => {
    const t = attractT ?? elapsed;
    const reduced = isReducedMotion();
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#050a0f');
    bgGrad.addColorStop(0.6, '#071118');
    bgGrad.addColorStop(1, '#09161e');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle CRT oscilloscope graticule
    ctx.strokeStyle = 'rgba(91, 164, 164, 0.085)';
    ctx.lineWidth = 1;
    for (let gx = 80; gx <= W - 80; gx += (W - 160) / 8) {
      ctx.beginPath();
      ctx.moveTo(gx, 142);
      ctx.lineTo(gx, 336);
      ctx.stroke();
    }
    for (const gy of [168, 232, 296]) {
      ctx.beginPath();
      ctx.moveTo(60, gy);
      ctx.lineTo(W - 60, gy);
      ctx.stroke();
    }

    // Floating frequency dust motes
    for (const d of dust) {
      const dx = (d.x + t * d.spd) % W;
      const dy = d.y + (reduced ? 0 : Math.sin(t * 0.8 + d.x * 0.02) * 14);
      ctx.fillStyle = 'rgba(158, 224, 216, 0.2)';
      ctx.beginPath();
      ctx.arc(dx, dy, d.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Header
    ctx.font = '11px monospace';
    ctx.fillStyle = TEAL;
    ctx.textAlign = 'left';
    ctx.fillText('RELAX MODE · DEAD-BAND CARRIER DRIFT', 32, 30);
    ctx.textAlign = 'right';
    ctx.fillStyle = MUTED;
    ctx.fillText(`STREAK ×${Math.max(1, streak)} · LOCKED ${catches}`, W - 32, 30);

    const drawTarget = attractT !== undefined ? 0.5 + Math.sin(t * 0.6) * 0.25 : target;
    const drawNeedle = attractT !== undefined ? 0.5 + Math.sin(t * 0.52) * 0.2 : needle;
    const dist = Math.abs(drawNeedle - drawTarget);
    const inCore = dist < 0.032;
    const inBand = dist < 0.085;
    const targetPx = 80 + drawTarget * (W - 160);

    // Resonant Carrier Bridge Aura when inside band or core
    const baseY = 232;
    if (inBand) {
      const bridgeGrad = ctx.createRadialGradient(targetPx, baseY, 8, targetPx, baseY, inCore ? 145 : 95);
      bridgeGrad.addColorStop(0, inCore ? 'rgba(244, 207, 139, 0.22)' : 'rgba(158, 224, 216, 0.14)');
      bridgeGrad.addColorStop(1, 'rgba(91, 164, 164, 0)');
      ctx.fillStyle = bridgeGrad;
      ctx.beginPath();
      ctx.arc(targetPx, baseY, inCore ? 145 : 95, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = inCore ? 'rgba(244, 207, 139, 0.28)' : 'rgba(158, 224, 216, 0.18)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(targetPx, baseY + 12);
      ctx.lineTo(targetPx, 368);
      ctx.stroke();
    }

    // Dual-harmonic soothing oscilloscope waves + subtle lower water reflection
    ctx.strokeStyle = 'rgba(91, 164, 164, 0.26)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = 60; x <= W - 60; x += 6) {
      const n = (x - 60) / (W - 120);
      const y = baseY + Math.sin(n * 14 + t * 1.4) * 26 + Math.cos(n * 7 - t * 0.9) * 12;
      if (x === 60) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Subtle waterline horizon reflection echo below baseY
    ctx.strokeStyle = inCore ? 'rgba(244, 207, 139, 0.14)' : 'rgba(91, 164, 164, 0.12)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let x = 60; x <= W - 60; x += 8) {
      const n = (x - 60) / (W - 120);
      const env = Math.exp(-Math.pow((n - drawTarget) * 7.5, 2));
      const amp = 8 + env * 22;
      const y = 308 - Math.sin(n * 24 + t * 2.8) * amp * Math.cos(n * 5 - t) * 0.45;
      if (x === 60) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Primary luminous carrier waveform
    ctx.strokeStyle = inCore ? 'rgba(244, 207, 139, 0.25)' : 'rgba(158, 224, 216, 0.18)';
    ctx.lineWidth = inCore ? 7 : 5;
    ctx.beginPath();
    for (let x = 60; x <= W - 60; x += 5) {
      const n = (x - 60) / (W - 120);
      const env = Math.exp(-Math.pow((n - drawTarget) * 7.5, 2));
      const amp = 12 + env * (inCore ? 66 : inBand ? 52 : 34);
      const y = baseY + Math.sin(n * 24 + t * 2.8) * amp * Math.cos(n * 5 - t);
      if (x === 60) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.strokeStyle = inCore ? AMBER_HI : inBand ? TEAL_HI : 'rgba(91, 164, 164, 0.7)';
    ctx.lineWidth = inCore ? 2.6 : 2;
    ctx.stroke();

    // Pulsing carrier lock node on waveform
    ctx.fillStyle = inCore ? AMBER_HI : TEAL_HI;
    ctx.beginPath();
    ctx.arc(targetPx, baseY, inCore ? 5.5 : 4, 0, Math.PI * 2);
    ctx.fill();

    // Ripple ring on lock-in
    if (ripple > 0 && attractT === undefined) {
      ctx.strokeStyle = `rgba(244, 207, 139, ${(1 - ripple) * 0.7})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(targetPx, baseY, 18 + ripple * 170, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Whisper text
    ctx.textAlign = 'center';
    ctx.fillStyle = inCore ? AMBER_HI : INK;
    ctx.font = 'italic 19px Georgia, serif';
    ctx.fillText(whisper, W / 2, 114);

    // Analog Radio Glass Tuning Dial Bar
    const trackX = 80;
    const trackW = W - 160;
    const trackY = 368;
    ctx.fillStyle = '#0c141d';
    ctx.beginPath();
    ctx.roundRect(trackX, trackY, trackW, 24, 4);
    ctx.fill();
    ctx.strokeStyle = inCore ? 'rgba(244, 207, 139, 0.5)' : '#253646';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // Subtle glass sheen across dial
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fillRect(trackX + 4, trackY + 2, trackW - 8, 6);

    // Tick scale & frequency numerals
    ctx.fillStyle = 'rgba(102, 114, 130, 0.42)';
    ctx.font = '9px monospace';
    ctx.textAlign = 'center';
    for (let i = 0; i <= 20; i++) {
      const tx = trackX + (trackW * i) / 20;
      ctx.fillRect(tx, trackY + 28, 1, i % 5 === 0 ? 8 : 4);
      if (i % 5 === 0) {
        ctx.fillText((80 + (i / 20) * 13.2).toFixed(1), tx, trackY + 48);
      }
    }

    // Target outer band
    const bandW = trackW * 0.17;
    const bandX = trackX + drawTarget * trackW - bandW / 2;
    ctx.fillStyle = inBand ? 'rgba(91, 164, 164, 0.4)' : 'rgba(91, 164, 164, 0.2)';
    ctx.fillRect(bandX, trackY + 1, bandW, 22);

    // Sweet-spot inner core (×2 LOCK)
    const coreW = trackW * 0.064;
    const coreX = trackX + drawTarget * trackW - coreW / 2;
    ctx.fillStyle = inCore ? 'rgba(244, 207, 139, 0.58)' : 'rgba(217, 155, 67, 0.28)';
    ctx.fillRect(coreX, trackY + 1, coreW, 22);

    // Glowing glass player tuning needle
    const nx = trackX + drawNeedle * trackW;
    ctx.fillStyle = inCore ? 'rgba(255, 242, 207, 0.26)' : 'rgba(244, 207, 139, 0.16)';
    ctx.fillRect(nx - 6, trackY - 12, 12, 48);
    ctx.fillStyle = inCore ? '#fff2cf' : AMBER_HI;
    ctx.beginPath();
    ctx.roundRect(nx - 2.5, trackY - 14, 5, 52, 2);
    ctx.fill();

    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = inCore ? AMBER_HI : TEAL_HI;
    const freqLabel = (80 + drawNeedle * 13.2).toFixed(1);
    ctx.fillText(
      `${freqLabel} FM${inCore ? ' · ×2 CORE LOCK' : inBand ? ' · TUNING…' : ''}`,
      W / 2,
      trackY - 24
    );

    // Lock meter with inner sheen
    ctx.fillStyle = '#0d151e';
    ctx.beginPath();
    ctx.roundRect(W / 2 - 150, 444, 300, 10, 4);
    ctx.fill();
    ctx.fillStyle = inCore ? AMBER_HI : TEAL_HI;
    const fillW = 300 * Math.max(0, Math.min(1, lock));
    if (fillW > 2) {
      ctx.beginPath();
      ctx.roundRect(W / 2 - 150, 444, fillW, 10, 4);
      ctx.fill();
    }

    ctx.fillStyle = MUTED;
    ctx.font = '11px monospace';
    ctx.fillText('DRAG, MOUSE, OR LEFT/RIGHT TO FOLLOW THE CARRIER', W / 2, 478);

    juice.drawOverlay(ctx);
  };

  return {
    update(dt, input) {
      elapsed += dt;
      if (juice.tick(dt)) return;
      if (ripple > 0) {
        ripple += dt * 0.9;
        if (ripple >= 1) ripple = 0;
      }

      targetPhase += dt * 0.62;
      target = 0.5 + Math.sin(targetPhase) * 0.29 + Math.sin(targetPhase * 2.17) * 0.085;
      target = Math.max(0.11, Math.min(0.89, target));

      if (input.left) needle -= 0.48 * dt;
      if (input.right) needle += 0.48 * dt;
      if (input.mouseX !== null) needle = (input.mouseX - 80) / (W - 160);
      needle = Math.max(0.03, Math.min(0.97, needle));

      const dist = Math.abs(needle - target);
      if (dist < 0.032) {
        lock += dt * 0.88; // Sweet spot 2× lock rate
      } else if (dist < 0.085) {
        lock += dt * 0.52;
      } else {
        lock = Math.max(0, lock - dt * 0.24);
        if (dist > 0.18 && lock === 0) streak = 0;
      }

      if (lock >= 1) {
        lock = 0;
        catches += 1;
        streak = Math.min(8, streak + 1);
        const bonus = dist < 0.032 ? 95 : 65;
        const pts = bonus + (streak - 1) * 10;
        addScore(pts);
        whisper = whispers[catches % whispers.length];
        ripple = 0.01;
        soundEngine.playArcadeChord([329.63, 392.0, 493.88, 659.25]);
        const cx = 80 + target * (W - 160);
        juice.spawnBurst(cx, 232, dist < 0.032 ? AMBER_HI : TEAL_HI, 14, 130);
        juice.spawnPopup(
          cx,
          208,
          dist < 0.032 ? `+${pts} CORE LOCK` : `+${pts} CAPTURED`,
          AMBER_HI,
          true
        );
      }
    },
    onKeyPress() {},
    onCanvasClick() {},
    draw(ctx) {
      drawScene(ctx);
    },
    drawAttract(ctx, t) {
      drawScene(ctx, t);
    },
    getHud() {
      return {
        score,
        round: catches + 1,
        combo: Math.max(1, streak),
        modifier: 'RELAX',
        anomalyEvent: juice.getAnomaly(),
      };
    },
  };
}

/* ---------- 07 · FREQUENCY DEFENDER (ASCII SHOOTER) ---------- */
function createDefenderEngine(): ArcadeEngineInstance {
  const juice = createJuiceSystem();
  let turretX = W / 2;
  let score = 0;
  let wave = 1;
  let kills = 0;
  let shield = 4;
  let combo = 1;
  let comboTimer = 0;
  let rapidTimer = 0;
  let muzzleFlash = 0;
  let shootCd = 0;
  let spawnTimer = 0.7;
  let bossSpawnedForWave = 0;
  let elapsed = 0;
  let gameOver: ArcadeHudSnapshot['gameOver'];

  interface Bolt {
    x: number;
    y: number;
  }
  type EnemyKind = 'static' | 'drift' | 'noise' | 'boss';
  interface Enemy {
    x: number;
    baseX: number;
    y: number;
    hp: number;
    maxHp: number;
    spd: number;
    phase: number;
    kind: EnemyKind;
    hitFlash: number;
  }
  interface Drop {
    x: number;
    y: number;
    kind: 'RAPID' | 'SHIELD';
  }

  const bolts: Bolt[] = [];
  const enemies: Enemy[] = [];
  const drops: Drop[] = [];

  const stars = Array.from({ length: 42 }, (_, i) => ({
    x: (i * 113) % W,
    y: (i * 67) % (H - 80),
    char: i % 5 === 0 ? '+' : i % 3 === 0 ? '·' : '.',
    spd: 14 + (i % 4) * 9,
  }));

  const addScore = (pts: number) => {
    score += pts;
    score += juice.checkAnomaly(score);
  };

  const fire = () => {
    if (shootCd > 0 || gameOver) return;
    if (rapidTimer > 0) {
      bolts.push({ x: turretX - 11, y: 468 }, { x: turretX + 11, y: 468 });
      shootCd = 0.115;
      soundEngine.playArcadeBlip(980, 0.028);
    } else {
      bolts.push({ x: turretX, y: 468 });
      shootCd = 0.19;
      soundEngine.playArcadeBlip(860, 0.032);
    }
    muzzleFlash = 0.06;
  };

  const drawScene = (ctx: CanvasRenderingContext2D, attractT?: number) => {
    const t = attractT ?? elapsed;
    const reduced = isReducedMotion();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);

    // Subtle radar horizon skyline & parallax static starfield matrix
    ctx.fillStyle = '#0a1019';
    ctx.beginPath();
    ctx.moveTo(0, 508);
    for (let rx = 0; rx <= W; rx += 48) {
      const h = 18 + Math.abs(Math.sin(rx * 0.025)) * 28;
      ctx.lineTo(rx, 508 - h);
    }
    ctx.lineTo(W, 508);
    ctx.closePath();
    ctx.fill();

    ctx.font = '11px monospace';
    ctx.textAlign = 'center';
    stars.forEach((st, idx) => {
      const sy = (st.y + (reduced ? 0 : t * st.spd)) % (H - 60);
      ctx.fillStyle =
        idx % 7 === 0
          ? 'rgba(158, 224, 216, 0.34)'
          : idx % 5 === 0
          ? 'rgba(244, 207, 139, 0.28)'
          : 'rgba(102, 114, 130, 0.28)';
      ctx.fillText(st.char, st.x, sy + 24);
    });

    // Header
    ctx.textAlign = 'left';
    ctx.fillStyle = shield <= 1 ? RUST : TEAL_HI;
    ctx.font = 'bold 12px monospace';
    ctx.fillText(`SHIELD [${'█'.repeat(Math.max(0, shield))}${'░'.repeat(Math.max(0, 5 - shield))}]`, 24, 28);

    // Decaying combo multiplier bar
    if (combo > 1 && attractT === undefined) {
      ctx.textAlign = 'center';
      ctx.fillStyle = AMBER_HI;
      ctx.fillText(`MULTIPLIER ×${combo}`, W / 2, 24);
      ctx.fillStyle = '#141d28';
      ctx.fillRect(W / 2 - 60, 30, 120, 4);
      ctx.fillStyle = AMBER_HI;
      ctx.fillRect(W / 2 - 60, 30, 120 * Math.max(0, Math.min(1, comboTimer / 3.4)), 4);
    } else if (rapidTimer > 0 && attractT === undefined) {
      ctx.textAlign = 'center';
      ctx.fillStyle = TEAL_HI;
      ctx.fillText(`OVERCLOCK ${Math.ceil(rapidTimer)}s`, W / 2, 26);
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = MUTED;
    ctx.font = '11px monospace';
    ctx.fillText(`WAVE 0${wave} · HOLD ACTION OR DRAG`, W - 24, 28);

    // Collectible ASCII power-up drops with halo
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    for (const dr of drops) {
      const col = dr.kind === 'RAPID' ? TEAL_HI : EMERALD;
      ctx.fillStyle = dr.kind === 'RAPID' ? 'rgba(158, 224, 216, 0.16)' : 'rgba(107, 196, 151, 0.16)';
      ctx.beginPath();
      ctx.arc(dr.x, dr.y - 4, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col;
      ctx.fillText(dr.kind === 'RAPID' ? '[+RAPID]' : '[+SHIELD]', dr.x, dr.y);
    }

    // Luminous twin-rail laser bolts
    for (const b of bolts) {
      const boltCol = rapidTimer > 0 ? TEAL_HI : AMBER_HI;
      ctx.fillStyle = rapidTimer > 0 ? 'rgba(158, 224, 216, 0.28)' : 'rgba(244, 207, 139, 0.28)';
      ctx.fillRect(b.x - 4, b.y - 16, 8, 26);
      ctx.fillStyle = boltCol;
      ctx.fillRect(b.x - 1.5, b.y - 16, 3, 20);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(b.x - 0.7, b.y - 16, 1.4, 14);
    }

    // Framed Holographic Invaders & Bosses
    const demoEnemies: Enemy[] =
      attractT !== undefined
        ? [
            { x: 260 + Math.sin(t) * 40, baseX: 260, y: 140, hp: 1, maxHp: 1, spd: 0, phase: 0, kind: 'static', hitFlash: 0 },
            { x: 480 + Math.cos(t * 1.4) * 60, baseX: 480, y: 195, hp: 2, maxHp: 2, spd: 0, phase: 0, kind: 'noise', hitFlash: 0 },
            { x: 700 + Math.sin(t * 1.8) * 50, baseX: 700, y: 150, hp: 1, maxHp: 1, spd: 0, phase: 0, kind: 'drift', hitFlash: 0 },
          ]
        : enemies;

    for (const en of demoEnemies) {
      const col =
        en.hitFlash > 0
          ? '#ffffff'
          : en.kind === 'boss'
          ? AMBER_HI
          : en.kind === 'drift'
          ? TEAL_HI
          : en.kind === 'noise'
          ? en.hp === 1
            ? '#e89d6b'
            : AMBER
          : RUST;

      const boxW = en.kind === 'boss' ? 132 : 96;
      const boxH = en.kind === 'boss' ? 30 : 24;
      ctx.fillStyle =
        en.kind === 'boss'
          ? 'rgba(244, 207, 139, 0.1)'
          : en.kind === 'drift'
          ? 'rgba(158, 224, 216, 0.08)'
          : 'rgba(199, 90, 74, 0.08)';
      ctx.fillRect(en.x - boxW / 2, en.y - boxH + 4, boxW, boxH);

      // Sleek corner hologram reticle ticks
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.2;
      const lx = en.x - boxW / 2;
      const rx = en.x + boxW / 2;
      const ty = en.y - boxH + 4;
      const by = en.y + 4;
      ctx.beginPath();
      ctx.moveTo(lx, ty + 6);
      ctx.lineTo(lx, ty);
      ctx.lineTo(lx + 7, ty);
      ctx.moveTo(rx - 7, ty);
      ctx.lineTo(rx, ty);
      ctx.lineTo(rx, ty + 6);
      ctx.moveTo(lx, by - 6);
      ctx.lineTo(lx, by);
      ctx.lineTo(lx + 7, by);
      ctx.moveTo(rx - 7, by);
      ctx.lineTo(rx, by);
      ctx.lineTo(rx, by - 6);
      ctx.stroke();

      ctx.font = en.kind === 'boss' ? 'bold 18px monospace' : 'bold 15px monospace';
      ctx.fillStyle = col;
      const glyph =
        en.kind === 'boss'
          ? '[==02:12==]'
          : en.kind === 'drift'
          ? '{∞DRIFT∞}'
          : en.kind === 'noise'
          ? en.hp === 1
            ? '<:NOISE:>'
            : '<#NOISE#>'
          : '[▓STATIC▓]';
      ctx.fillText(glyph, en.x, en.y - 2);

      if (en.kind === 'boss') {
        const bw = 110;
        ctx.fillStyle = '#1b222c';
        ctx.fillRect(en.x - bw / 2, en.y - 32, bw, 6);
        ctx.fillStyle = RUST;
        ctx.fillRect(en.x - bw / 2, en.y - 32, bw * (en.hp / en.maxHp), 6);
      }
    }

    // Ground defense shield grid line + articulated relay dish turret
    const shieldBarCol = shield <= 1 ? 'rgba(199, 90, 74, 0.5)' : 'rgba(91, 164, 164, 0.45)';
    ctx.strokeStyle = shieldBarCol;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 508);
    ctx.lineTo(W, 508);
    ctx.stroke();

    const tx = attractT !== undefined ? W / 2 + Math.sin(t * 1.5) * 200 : turretX;
    // Faint vertical laser aiming trace
    ctx.strokeStyle = rapidTimer > 0 ? 'rgba(158, 224, 216, 0.14)' : 'rgba(244, 207, 139, 0.1)';
    ctx.setLineDash([4, 8]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(tx, 468);
    ctx.lineTo(tx, 80);
    ctx.stroke();
    ctx.setLineDash([]);

    if (muzzleFlash > 0 && attractT === undefined) {
      ctx.fillStyle = 'rgba(244, 207, 139, 0.72)';
      ctx.beginPath();
      ctx.arc(tx, 466, rapidTimer > 0 ? 19 : 12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = rapidTimer > 0 ? 'rgba(158, 224, 216, 0.4)' : 'rgba(217, 155, 67, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(tx, 488, 24, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.fillStyle = rapidTimer > 0 ? TEAL_HI : INK;
    ctx.font = 'bold 15px monospace';
    ctx.fillText('/▲\\', tx, 488);
    ctx.fillStyle = AMBER;
    ctx.fillText('[═╬═]', tx, 504);

    juice.drawOverlay(ctx);
  };

  return {
    update(dt, input) {
      elapsed += dt;
      if (juice.tick(dt)) return;
      if (gameOver) return;

      if (rapidTimer > 0) rapidTimer = Math.max(0, rapidTimer - dt);
      if (muzzleFlash > 0) muzzleFlash = Math.max(0, muzzleFlash - dt);
      if (combo > 1) {
        comboTimer -= dt;
        if (comboTimer <= 0) combo = 1;
      }

      if (input.left) turretX -= 500 * dt;
      if (input.right) turretX += 500 * dt;
      if (input.mouseX !== null) turretX = input.mouseX;
      turretX = Math.max(46, Math.min(W - 46, turretX));

      shootCd = Math.max(0, shootCd - dt);
      if (input.action || input.up) fire();

      // Mini-boss every 3rd wave
      if (wave % 3 === 0 && bossSpawnedForWave !== wave) {
        bossSpawnedForWave = wave;
        enemies.push({
          x: W / 2,
          baseX: W / 2,
          y: 66,
          hp: 5 + Math.floor(wave / 3),
          maxHp: 5 + Math.floor(wave / 3),
          spd: 28 + wave * 2,
          phase: 0,
          kind: 'boss',
          hitFlash: 0,
        });
        juice.spawnPopup(W / 2, 118, 'WARNING · 02:12 INTERFERENCE', RUST, true);
      }

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        const roll = Math.random();
        const kind: EnemyKind =
          wave >= 2 && roll > 0.72 ? 'noise' : roll > 0.44 ? 'drift' : 'static';
        const bx = 92 + Math.random() * (W - 184);
        enemies.push({
          x: bx,
          baseX: bx,
          y: 44,
          hp: kind === 'noise' ? 2 : 1,
          maxHp: kind === 'noise' ? 2 : 1,
          spd: (kind === 'noise' ? 46 : kind === 'drift' ? 68 : 60) + wave * 9,
          phase: Math.random() * Math.PI * 2,
          kind,
          hitFlash: 0,
        });
        spawnTimer = Math.max(0.38, 1.12 - wave * 0.085);
      }

      // Bolts movement
      for (let bi = bolts.length - 1; bi >= 0; bi--) {
        bolts[bi].y -= 670 * dt;
        if (bolts[bi].y < 20) {
          bolts.splice(bi, 1);
          combo = Math.max(1, combo - 1);
        }
      }

      // Drops pickup
      for (let di = drops.length - 1; di >= 0; di--) {
        const dr = drops[di];
        dr.y += 145 * dt;
        if (Math.abs(dr.x - turretX) < 42 && dr.y > 462 && dr.y < 512) {
          soundEngine.playArcadePowerup();
          if (dr.kind === 'RAPID') {
            rapidTimer = 7.5;
            juice.spawnPopup(dr.x, 456, 'OVERCLOCK 7s', TEAL_HI);
          } else {
            shield = Math.min(5, shield + 1);
            juice.spawnPopup(dr.x, 456, '+1 SHIELD', EMERALD);
          }
          drops.splice(di, 1);
          continue;
        }
        if (dr.y > H + 15) drops.splice(di, 1);
      }

      // Enemies update & collision
      for (let ei = enemies.length - 1; ei >= 0; ei--) {
        const en = enemies[ei];
        if (en.hitFlash > 0) en.hitFlash = Math.max(0, en.hitFlash - dt);
        en.y += en.spd * dt;
        if (en.kind === 'drift') {
          en.x = Math.max(70, Math.min(W - 70, en.baseX + Math.sin(elapsed * 3.8 + en.phase) * 78));
        } else if (en.kind === 'boss') {
          en.x = W / 2 + Math.sin(elapsed * 1.5) * 280;
        }

        const hitW = en.kind === 'boss' ? 68 : 48;
        let destroyed = false;
        for (let bi = bolts.length - 1; bi >= 0; bi--) {
          const b = bolts[bi];
          if (Math.abs(b.x - en.x) < hitW && Math.abs(b.y - en.y) < 18) {
            bolts.splice(bi, 1);
            en.hp -= 1;
            en.hitFlash = 0.08;
            if (en.hp <= 0) {
              destroyed = true;
              kills += 1;
              combo = Math.min(6, combo + 1);
              comboTimer = 3.4;
              const base =
                en.kind === 'boss'
                  ? 220
                  : en.kind === 'noise'
                  ? 55
                  : en.kind === 'drift'
                  ? 35
                  : 25;
              const pts = base * Math.min(3, Math.ceil(combo / 2));
              addScore(pts);
              if (en.kind === 'boss') {
                soundEngine.playArcadeChord([329.63, 440, 554.37, 659.25]);
                juice.freeze(0.045);
                juice.flash(AMBER_HI, 0.2);
                juice.spawnBurst(en.x, en.y, AMBER_HI, 22, 220, ['#', '*', '=', '░']);
                juice.spawnPopup(en.x, en.y - 12, `+${pts} BOSS CLEAR`, AMBER_HI, true);
                drops.push({ x: en.x, y: en.y, kind: 'RAPID' });
              } else {
                soundEngine.playArcadeBlip(240 + combo * 40, 0.05);
                juice.spawnBurst(
                  en.x,
                  en.y,
                  en.kind === 'drift' ? TEAL_HI : en.kind === 'noise' ? AMBER : RUST,
                  9,
                  150,
                  ['#', '░', '*', ':']
                );
                if (en.kind !== 'static') {
                  juice.spawnPopup(en.x, en.y - 10, `+${pts}`, AMBER_HI);
                }
                if (drops.length < 2 && Math.random() < 0.14) {
                  drops.push({
                    x: en.x,
                    y: en.y,
                    kind: shield < 4 && Math.random() < 0.45 ? 'SHIELD' : 'RAPID',
                  });
                }
              }
              wave = Math.max(1, Math.floor(kills / 7) + 1);
              break;
            } else {
              soundEngine.playArcadeBlip(420, 0.03);
              juice.spawnBurst(b.x, b.y, INK, 4, 90);
            }
          }
        }
        if (destroyed) {
          enemies.splice(ei, 1);
          continue;
        }

        if (en.y > 476) {
          enemies.splice(ei, 1);
          shield -= en.kind === 'boss' ? 2 : 1;
          combo = 1;
          soundEngine.playArcadeExplosion();
          juice.flash(RUST, 0.28);
          if (shield <= 0) {
            gameOver = {
              title: 'RECEIVER OVERLOADED',
              subtitle: `Defended to wave ${wave} with ${score} pts.`,
            };
            return;
          }
        }
      }
    },
    onKeyPress(key) {
      if (key === 'action' || key === 'up') fire();
    },
    onCanvasClick(x) {
      turretX = Math.max(46, Math.min(W - 46, x));
      fire();
    },
    draw(ctx) {
      drawScene(ctx);
    },
    drawAttract(ctx, t) {
      drawScene(ctx, t);
    },
    getHud() {
      return {
        score,
        round: wave,
        combo,
        modifier: rapidTimer > 0 ? 'OVERCLOCK' : `SHIELD ${Math.max(0, shield)}`,
        anomalyEvent: juice.getAnomaly(),
        gameOver,
      };
    },
  };
}

/* ---------- 08 · NULL ROOM (ASCII MEMORY) ---------- */
function createNullAsciiEngine(): ArcadeEngineInstance {
  const juice = createJuiceSystem();
  const glyphs = [
    { label: '[1920]', sub: 'COIL · ←', glyph: '◈', freq: 392, x: 260, y: 186, color: '#c9a96e' },
    { label: '[1953]', sub: 'VAULT · ↑', glyph: '▣', freq: 493.88, x: 700, y: 186, color: TEAL_HI },
    { label: '[1986]', sub: 'TOWER · ↓', glyph: '△', freq: 587.33, x: 260, y: 374, color: AMBER_HI },
    { label: '[2019]', sub: 'BUNKER · →', glyph: '◎', freq: 659.25, x: 700, y: 374, color: '#8ab4f8' },
  ];
  const seq: number[] = [];
  let showing = true;
  let showIdx = 0;
  let showTimer = 0.55;
  let activeFlash = -1;
  let flashTimer = 0;
  let inputIdx = 0;
  let round = 1;
  let reverseMode = false;
  let score = 0;
  let elapsed = 0;
  let gameOver: ArcadeHudSnapshot['gameOver'];
  const ripples: { x: number; y: number; r: number; color: string }[] = [];

  const addScore = (pts: number) => {
    score += pts;
    score += juice.checkAnomaly(score);
  };

  const triggerGlyph = (idx: number, dur = 0.36) => {
    activeFlash = idx;
    flashTimer = dur;
    const g = glyphs[idx];
    soundEngine.playArcadeBlip(g.freq, Math.min(0.18, dur * 0.5));
    ripples.push({ x: g.x, y: g.y, r: 0.01, color: g.color });
  };

  const pushNext = () => {
    seq.push(Math.floor(Math.random() * 4));
    round = seq.length;
    reverseMode = round >= 4 && round % 3 === 1;
    showing = true;
    showIdx = 0;
    showTimer = reverseMode ? 0.85 : 0.45;
    inputIdx = 0;
  };
  pushNext();

  const submit = (idx: number) => {
    if (showing || gameOver) return;
    triggerGlyph(idx, 0.25);
    const expectedIdx = reverseMode ? seq.length - 1 - inputIdx : inputIdx;
    if (seq[expectedIdx] === idx) {
      inputIdx += 1;
      const stepPts = reverseMode ? 35 : 20;
      addScore(stepPts);
      const g = glyphs[idx];
      juice.spawnBurst(g.x, g.y, g.color, 8, 120);
      if (inputIdx >= seq.length) {
        const roundBonus = (reverseMode ? 110 : 55) + round * 10;
        addScore(roundBonus);
        soundEngine.playArcadeChord(
          reverseMode ? [392, 493.88, 587.33, 783.99] : [329.63, 440, 587.33]
        );
        juice.spawnPopup(
          W / 2,
          H / 2,
          reverseMode ? `REVERSE CLEAR · +${roundBonus}` : `ECHO MATCHED · +${roundBonus}`,
          reverseMode ? TEAL_HI : AMBER_HI,
          true
        );
        pushNext();
      }
    } else {
      soundEngine.playError('Sequence mismatch');
      juice.flash(RUST, 0.3);
      gameOver = {
        title: 'MEMORY DRIFT',
        subtitle: `Held ${round - 1} round(s) in the Null Room. Score ${score}.`,
      };
    }
  };

  const drawScene = (ctx: CanvasRenderingContext2D, attractT?: number) => {
    const t = attractT ?? elapsed;
    const reduced = isReducedMotion();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);

    // Concentric radar backdrop rings & temporal axis
    ctx.strokeStyle = reverseMode
      ? 'rgba(158, 224, 216, 0.1)'
      : 'rgba(217, 155, 67, 0.075)';
    ctx.lineWidth = 1;
    for (let r = 70; r <= 340; r += 70) {
      ctx.beginPath();
      ctx.arc(W / 2, H / 2 + 12, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    const demoLit = attractT !== undefined ? Math.floor(t * 1.4) % 4 : -1;

    // Conduit energy lines linking quadrants to central 86.6 node
    glyphs.forEach((g, idx) => {
      const lit = attractT !== undefined ? demoLit === idx : activeFlash === idx && flashTimer > 0;
      ctx.strokeStyle = lit ? g.color : 'rgba(38, 52, 70, 0.45)';
      ctx.lineWidth = lit ? 2.5 : 1.2;
      ctx.beginPath();
      ctx.moveTo(g.x, g.y);
      ctx.lineTo(W / 2, H / 2 + 12);
      ctx.stroke();
    });

    // Center compass badge & pulsing node frame
    ctx.fillStyle = '#090e16';
    ctx.beginPath();
    ctx.arc(W / 2, H / 2 + 12, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = reverseMode ? TEAL_HI : '#33465c';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = reverseMode ? TEAL_HI : MUTED;
    ctx.fillText(reverseMode ? '⟲ REV' : '86.6', W / 2, H / 2 + 16);

    // Status header banner
    ctx.font = 'bold 13px monospace';
    if (reverseMode && attractT === undefined) {
      ctx.fillStyle = TEAL_HI;
      ctx.fillText(
        showing
          ? `⟲ REVERSE ECHO · ROUND 0${round} — WATCH CLOSELY`
          : `⟲ REVERSE ECHO · REPEAT BACKWARD (×2 SCORE)`,
        W / 2,
        42
      );
    } else {
      ctx.fillStyle = showing ? AMBER_HI : TEAL_HI;
      ctx.fillText(
        attractT !== undefined
          ? 'NULL ROOM · FOUR-ERA HARMONIC MEMORY'
          : showing
          ? `WATCH THE TRANSMISSION · ROUND 0${round}`
          : 'REPEAT THE SEQUENCE · CLICK OR USE ARROWS',
        W / 2,
        42
      );
    }

    // Step progress pips
    if (attractT === undefined) {
      const pipGap = 16;
      const startX = W / 2 - ((seq.length - 1) * pipGap) / 2;
      for (let i = 0; i < seq.length; i++) {
        const done = !showing && i < inputIdx;
        const active = showing && i === showIdx - 1 && flashTimer > 0;
        ctx.fillStyle = done
          ? reverseMode
            ? TEAL_HI
            : AMBER_HI
          : active
          ? INK
          : '#233040';
        ctx.beginPath();
        ctx.arc(startX + i * pipGap, 64, done || active ? 4.5 : 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Expanding ripples
    for (const rp of ripples) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, (1 - rp.r) * 0.55);
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, 40 + rp.r * 130, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    glyphs.forEach((g, idx) => {
      const lit = attractT !== undefined ? demoLit === idx : activeFlash === idx && flashTimer > 0;
      const cardW = 310;
      const cardH = 132;
      const cx0 = g.x - cardW / 2;
      const cy0 = g.y - cardH / 2;

      if (lit) {
        const cardGlow = ctx.createRadialGradient(g.x, g.y, 12, g.x, g.y, cardW * 0.6);
        cardGlow.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
        cardGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = cardGlow;
        ctx.fillRect(cx0 - 20, cy0 - 20, cardW + 40, cardH + 40);
      }

      ctx.fillStyle = lit ? (reverseMode ? '#0f2429' : '#21180b') : '#0b1017';
      ctx.beginPath();
      ctx.roundRect(cx0, cy0, cardW, cardH, 6);
      ctx.fill();
      ctx.strokeStyle = lit ? g.color : '#222d3d';
      ctx.lineWidth = lit ? 3 : 1.5;
      ctx.stroke();

      // Corner reticle ticks
      ctx.strokeStyle = lit ? '#ffffff' : g.color;
      ctx.globalAlpha = lit ? 0.85 : 0.25;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx0 + 10, cy0 + 18);
      ctx.lineTo(cx0 + 10, cy0 + 10);
      ctx.lineTo(cx0 + 18, cy0 + 10);
      ctx.moveTo(cx0 + cardW - 18, cy0 + 10);
      ctx.lineTo(cx0 + cardW - 10, cy0 + 10);
      ctx.lineTo(cx0 + cardW - 10, cy0 + 18);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Live harmonic mini-oscilloscope trace along bottom of card
      ctx.strokeStyle = g.color;
      ctx.globalAlpha = lit ? 0.85 : 0.22;
      ctx.lineWidth = lit ? 1.8 : 1;
      ctx.beginPath();
      const waveAmp = lit ? 9 : reduced ? 2 : 3;
      for (let wx = cx0 + 24; wx <= cx0 + cardW - 24; wx += 6) {
        const wy = cy0 + cardH - 12 + Math.sin(wx * 0.08 + t * (lit ? 14 : 3) + idx) * waveAmp;
        if (wx === cx0 + 24) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.fillStyle = lit ? g.color : '#47566a';
      ctx.font = 'bold 26px monospace';
      ctx.fillText(g.glyph, g.x, g.y - 16);

      ctx.fillStyle = lit ? '#ffffff' : INK;
      ctx.font = 'bold 22px monospace';
      ctx.fillText(g.label, g.x, g.y + 18);

      ctx.fillStyle = lit ? g.color : MUTED;
      ctx.font = '11px monospace';
      ctx.fillText(g.sub, g.x, g.y + 39);
    });

    juice.drawOverlay(ctx);
  };

  return {
    update(dt) {
      elapsed += dt;
      if (juice.tick(dt)) return;
      if (flashTimer > 0) flashTimer = Math.max(0, flashTimer - dt);
      for (let i = ripples.length - 1; i >= 0; i--) {
        ripples[i].r += dt * 1.7;
        if (ripples[i].r >= 1) ripples.splice(i, 1);
      }
      if (gameOver) return;

      if (showing) {
        showTimer -= dt;
        if (showTimer <= 0) {
          if (showIdx < seq.length) {
            triggerGlyph(seq[showIdx], 0.36);
            showIdx += 1;
            showTimer = Math.max(0.36, 0.62 - round * 0.02);
          } else {
            showing = false;
            activeFlash = -1;
          }
        }
      }
    },
    onKeyPress(key) {
      if (key === 'left') submit(0);
      if (key === 'up') submit(1);
      if (key === 'down') submit(2);
      if (key === 'right') submit(3);
    },
    onCanvasClick(x, y) {
      if (y < 280 && x < 480) submit(0);
      else if (y < 280 && x >= 480) submit(1);
      else if (y >= 280 && x < 480) submit(2);
      else submit(3);
    },
    draw(ctx) {
      drawScene(ctx);
    },
    drawAttract(ctx, t) {
      drawScene(ctx, t);
    },
    getHud() {
      return {
        score,
        round,
        combo: reverseMode ? 2 : 1,
        modifier: reverseMode ? 'REV ECHO ×2' : showing ? 'LISTEN' : 'REPEAT',
        anomalyEvent: juice.getAnomaly(),
        gameOver,
      };
    },
  };
}

/* ===================== 9. CABINET 09 · BLACKWOOD MIDNIGHT DRIVE ===================== */
function createDriveEngine(): ArcadeEngineInstance {
  const juice = createJuiceSystem();

  const HORIZON_Y = 204;
  const ROAD_BOTTOM_Y = 486;
  const ROAD_H = ROAD_BOTTOM_Y - HORIZON_Y;

  type ObsKind = 'pine' | 'barricade' | 'deer' | 'rift';
  interface RoadEntity {
    id: number;
    kind: ObsKind | 'fragment';
    lane: number; // -0.82 .. 0.82
    z: number; // 0.02 (horizon) .. 1.08 (past camera)
    width: number; // normalized fraction of half-road
    phase: number;
    collected?: boolean;
    hit?: boolean;
  }

  interface PineProp {
    side: -1 | 1;
    offset: number; // 1.18 .. 2.75 times half-road
    z: number;
    heightScale: number;
    tint: number;
  }

  const INTERCEPTS: { code: string; line: string }[] = [
    { code: '86.6 FM · 02:05', line: 'DANIEL: "River Road lamps just went amber—someone is coming down the ridge."' },
    { code: '86.6 FM · 02:06', line: 'DISPATCH: "Unit 4, storm pine reported past Mile 2. Watch your speed."' },
    { code: '86.6 FM · 02:07', line: 'MAREN: "Do not brake when the dashboard clock slips backward."' },
    { code: '86.6 FM · 02:08', line: 'INSP. VOSS: "Bicycle tracks end clean in wet gravel... wait, kill the high beams."' },
    { code: '86.6 FM · 02:09', line: 'DANIEL: "Wait—I know those headlights. Why are you driving my dad’s coupe?"' },
    { code: '86.6 FM · 02:10', line: 'P2 · 2019: "Five reels intact. Dash-tape logged to the Case File."' },
    { code: '86.6 FM · 02:11', line: 'OPERATOR: "Grid drop in sixty seconds. Hold the centerline through Tunnel 04."' },
    { code: '86.6 FM · 02:12', line: 'CARRIER: "△ · ∞ · ◈ — standing wave aligned across thirty-three years."' },
  ];

  const pines: PineProp[] = [];
  for (let i = 0; i < 34; i++) {
    const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
    pines.push({
      side,
      offset: 1.16 + ((i * 37) % 100) / 72,
      z: (i / 34) + 0.02,
      heightScale: 0.78 + ((i * 53) % 100) / 170,
      tint: (i * 19) % 3,
    });
  }

  const rainSeeds = Array.from({ length: 48 }, (_, i) => ({
    x: ((i * 97) % 960),
    y: ((i * 61) % ROAD_BOTTOM_Y),
    len: 14 + (i % 4) * 6,
    spd: 520 + (i % 5) * 80,
  }));

  let nextId = 1;
  const entities: RoadEntity[] = [];

  let playerX = 0; // -0.78 .. 0.78
  let playerVx = 0;
  let steerLean = 0;
  let shields = 3;
  let invuln = 0;
  let score = 0;
  let distance = 0; // miles proxy
  let scrollPhase = 0;
  let combo = 1;
  let round = 1;
  let fragments = 0;
  let elapsed = 0;

  let roadCurve = 0;
  let targetCurve = 0;
  let curveTimer = 2.6;

  let spawnObsTimer = 1.05;
  let spawnFragTimer = 1.45;
  let lightningAlpha = 0;
  let lightningTimer = 6.5;

  let boostCharge = 0.65; // 0..1
  let boostTimer = 0; // > 0 while High-Beam Boost is active
  let interceptBanner: { code: string; line: string; timer: number; gold?: boolean } | null = null;
  let evidenceAnnounced = false;
  let gameOver: ArcadeHudSnapshot['gameOver'] = undefined;

  const projectRoad = (z: number, curveVal: number) => {
    const p = Math.pow(Math.max(0.005, z), 1.62);
    const y = HORIZON_Y + p * ROAD_H;
    const halfW = 18 + p * 348;
    const bend = curveVal * Math.pow(1 - p, 2) * 210;
    const cx = W / 2 + bend - playerX * p * 54;
    return { y, halfW, cx, p };
  };

  const triggerBoost = () => {
    if (gameOver || boostTimer > 0) return;
    if (boostCharge < 0.35) {
      soundEngine.playArcadeBlip(210, 0.05);
      return;
    }
    boostTimer = 2.55;
    boostCharge = Math.max(0, boostCharge - 0.55);
    soundEngine.playArcadePowerup();
    juice.flash(AMBER_HI, 0.14);
    juice.spawnPopup(W / 2, 372, 'HIGH-BEAM BOOST · MAGNET ON', AMBER_HI, true);
  };

  const spawnObstacle = () => {
    const roll = Math.random();
    let kind: ObsKind = 'pine';
    let width = 0.28;
    if (roll < 0.32) {
      kind = 'pine';
      width = 0.3;
    } else if (roll < 0.6) {
      kind = 'barricade';
      width = 0.26;
    } else if (roll < 0.82) {
      kind = 'deer';
      width = 0.21;
    } else {
      kind = 'rift';
      width = 0.22;
    }
    const lanes = [-0.56, -0.18, 0.18, 0.56];
    let lane = lanes[Math.floor(Math.random() * lanes.length)] + (Math.random() - 0.5) * 0.12;
    lane = Math.max(-0.68, Math.min(0.68, lane));

    // Avoid spawning completely walling off close obstacles
    const nearObs = entities.filter((e) => e.kind !== 'fragment' && e.z < 0.22);
    if (nearObs.some((e) => Math.abs(e.lane - lane) < 0.32)) {
      lane = lane > 0 ? -0.48 : 0.48;
    }

    entities.push({
      id: nextId++,
      kind,
      lane,
      z: 0.015,
      width,
      phase: Math.random() * Math.PI * 2,
    });
  };

  const spawnFragment = () => {
    // Pick a lane clear of immediate obstacles
    const candidates = [-0.58, -0.26, 0, 0.26, 0.58];
    const farObs = entities.filter((e) => e.kind !== 'fragment' && e.z < 0.24);
    const safe = candidates.filter((c) => farObs.every((o) => Math.abs(o.lane - c) > 0.3));
    const lane = (safe.length > 0 ? safe : candidates)[Math.floor(Math.random() * (safe.length || candidates.length))];
    entities.push({
      id: nextId++,
      kind: 'fragment',
      lane,
      z: 0.015,
      width: 0.18,
      phase: Math.random() * Math.PI * 2,
    });
  };

  const drawPineTree = (
    ctx: CanvasRenderingContext2D,
    x: number,
    baseY: number,
    h: number,
    side: -1 | 1,
    tint: number,
    headlightGlow: number
  ) => {
    const w = h * 0.44;
    // Trunk
    ctx.fillStyle = '#070a0f';
    ctx.fillRect(x - w * 0.08, baseY - h * 0.18, w * 0.16, h * 0.2);

    // 3 low-poly pine tiers
    const bodyColor = tint === 0 ? '#091119' : tint === 1 ? '#0b151e' : '#081016';
    ctx.fillStyle = bodyColor;
    for (let t = 0; t < 3; t++) {
      const ty = baseY - h * (0.16 + t * 0.24);
      const topY = ty - h * (0.42 - t * 0.06);
      const tw = w * (1 - t * 0.22);
      ctx.beginPath();
      ctx.moveTo(x, topY);
      ctx.lineTo(x - tw * 0.52, ty);
      ctx.lineTo(x + tw * 0.52, ty);
      ctx.closePath();
      ctx.fill();

      // Subtle warm amber rim edge facing the road headlights
      if (headlightGlow > 0.04) {
        ctx.strokeStyle = `rgba(244, 207, 139, ${Math.min(0.45, headlightGlow * 0.42).toFixed(3)})`;
        ctx.lineWidth = Math.max(1, h * 0.014);
        ctx.beginPath();
        ctx.moveTo(x, topY);
        ctx.lineTo(x - side * tw * 0.5, ty);
        ctx.stroke();
      }
    }
  };

  const drawEntity = (
    ctx: CanvasRenderingContext2D,
    ent: RoadEntity,
    curveVal: number,
    tNow: number,
    boostActive: boolean
  ) => {
    const { y, halfW, cx, p } = projectRoad(ent.z, curveVal);
    const sx = cx + ent.lane * halfW;
    const scale = 0.14 + p * 0.96;
    const fogAlpha = Math.max(0.18, Math.min(1, p * 2.1 + (boostActive ? 0.35 : 0)));

    ctx.save();
    ctx.globalAlpha = fogAlpha;

    if (ent.kind === 'fragment') {
      const hover = Math.sin(tNow * 5 + ent.phase) * 9 * scale;
      const fy = y - 24 * scale + hover;
      const r = 15 * scale;

      // Ground glow pool
      ctx.fillStyle = 'rgba(112, 199, 196, 0.28)';
      ctx.beginPath();
      ctx.ellipse(sx, y + 1, r * 1.4, r * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();

      // Expanding signal ring
      const pulse = (tNow * 1.9 + ent.phase) % 1;
      ctx.strokeStyle = `rgba(158, 224, 216, ${(1 - pulse) * 0.7})`;
      ctx.lineWidth = Math.max(1, 2 * scale);
      ctx.beginPath();
      ctx.arc(sx, fy, r * (1.05 + pulse * 0.9), 0, Math.PI * 2);
      ctx.stroke();

      // Glowing amber-teal cassette reel diamond
      const g = ctx.createRadialGradient(sx, fy, 1, sx, fy, r * 1.45);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, '#9ee0d8');
      g.addColorStop(0.75, '#d99b43');
      g.addColorStop(1, 'rgba(217, 155, 67, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, fy, r * 1.45, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0c1820';
      ctx.strokeStyle = '#f7dfad';
      ctx.lineWidth = Math.max(1.2, 2.2 * scale);
      ctx.beginPath();
      ctx.moveTo(sx, fy - r);
      ctx.lineTo(sx + r * 0.92, fy);
      ctx.lineTo(sx, fy + r);
      ctx.lineTo(sx - r * 0.92, fy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (scale > 0.38) {
        ctx.fillStyle = '#9ee0d8';
        ctx.font = `bold ${Math.max(8, Math.round(9 * scale))}px monospace`;
        ctx.textAlign = 'center';
        ctx.fillText('86.6', sx, fy + 3 * scale);
      }
      ctx.restore();
      return;
    }

    if (ent.kind === 'pine') {
      const logW = ent.width * halfW * 1.85;
      const logH = Math.max(4, 22 * scale);
      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.58)';
      ctx.fillRect(sx - logW * 0.52, y - logH * 0.15, logW * 1.04, logH * 0.45);
      // Fallen trunk
      ctx.fillStyle = '#2c2015';
      ctx.strokeStyle = '#8b6844';
      ctx.lineWidth = Math.max(1, 1.8 * scale);
      ctx.beginPath();
      ctx.roundRect(sx - logW / 2, y - logH, logW, logH, Math.max(2, 6 * scale));
      ctx.fill();
      ctx.stroke();
      // Top bark highlight from headlights
      ctx.fillStyle = 'rgba(244, 207, 139, 0.28)';
      ctx.fillRect(sx - logW * 0.44, y - logH + 1, logW * 0.88, Math.max(1.5, logH * 0.24));
      // Broken jagged branches
      ctx.strokeStyle = '#3b2c1d';
      ctx.lineWidth = Math.max(1, 3.2 * scale);
      ctx.beginPath();
      ctx.moveTo(sx - logW * 0.22, y - logH * 0.8);
      ctx.lineTo(sx - logW * 0.36, y - logH * 1.65);
      ctx.moveTo(sx + logW * 0.18, y - logH * 0.75);
      ctx.lineTo(sx + logW * 0.34, y - logH * 1.5);
      ctx.stroke();
      // Amber splinter ring end
      ctx.fillStyle = '#b98b54';
      ctx.beginPath();
      ctx.ellipse(sx + logW * 0.48, y - logH * 0.5, Math.max(2, 5 * scale), logH * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (ent.kind === 'barricade') {
      const bw = ent.width * halfW * 1.75;
      const bh = Math.max(6, 36 * scale);
      // Sawhorse legs
      ctx.strokeStyle = '#5a6675';
      ctx.lineWidth = Math.max(1.2, 3.2 * scale);
      ctx.beginPath();
      ctx.moveTo(sx - bw * 0.38, y);
      ctx.lineTo(sx - bw * 0.28, y - bh);
      ctx.moveTo(sx + bw * 0.38, y);
      ctx.lineTo(sx + bw * 0.28, y - bh);
      ctx.stroke();
      // Main striped board
      const boardY = y - bh * 0.84;
      const boardH = bh * 0.38;
      ctx.fillStyle = '#181c22';
      ctx.fillRect(sx - bw / 2, boardY, bw, boardH);
      // Amber hazard stripes
      ctx.fillStyle = '#e8ac4e';
      const stripes = 5;
      const sw = bw / stripes;
      for (let i = 0; i < stripes; i += 2) {
        ctx.fillRect(sx - bw / 2 + i * sw, boardY, sw * 0.78, boardH);
      }
      ctx.strokeStyle = '#f4cf8b';
      ctx.lineWidth = Math.max(0.8, 1.3 * scale);
      ctx.strokeRect(sx - bw / 2, boardY, bw, boardH);
      // Blinking crimson hazard lamp on top
      const blinkOn = Math.sin(tNow * 9 + ent.phase) > -0.15;
      const lampR = Math.max(2, 5.2 * scale);
      if (blinkOn) {
        ctx.fillStyle = 'rgba(232, 92, 74, 0.42)';
        ctx.beginPath();
        ctx.arc(sx, boardY - lampR * 0.9, lampR * 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = blinkOn ? '#ff6d59' : '#5e1d16';
      ctx.beginPath();
      ctx.arc(sx, boardY - lampR * 0.9, lampR, 0, Math.PI * 2);
      ctx.fill();
    } else if (ent.kind === 'deer') {
      const dh = Math.max(10, 56 * scale);
      const dw = dh * 0.72;
      // Subtle amber rimmed silhouette of a standing Blackwood stag
      ctx.fillStyle = '#161412';
      ctx.strokeStyle = `rgba(244, 207, 139, ${0.35 + (boostActive ? 0.35 : 0)})`;
      ctx.lineWidth = Math.max(0.9, 1.5 * scale);
      // Legs
      ctx.beginPath();
      ctx.moveTo(sx - dw * 0.3, y);
      ctx.lineTo(sx - dw * 0.24, y - dh * 0.45);
      ctx.moveTo(sx + dw * 0.28, y);
      ctx.lineTo(sx + dw * 0.2, y - dh * 0.45);
      ctx.stroke();
      // Body
      ctx.beginPath();
      ctx.ellipse(sx, y - dh * 0.5, dw * 0.42, dh * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Neck & head facing driver
      ctx.beginPath();
      ctx.moveTo(sx - dw * 0.1, y - dh * 0.56);
      ctx.lineTo(sx, y - dh * 0.84);
      ctx.lineTo(sx + dw * 0.12, y - dh * 0.56);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(sx, y - dh * 0.82, dw * 0.16, dh * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Antlers
      ctx.beginPath();
      ctx.moveTo(sx - dw * 0.08, y - dh * 0.9);
      ctx.lineTo(sx - dw * 0.28, y - dh * 1.12);
      ctx.moveTo(sx - dw * 0.2, y - dh * 1.03);
      ctx.lineTo(sx - dw * 0.14, y - dh * 1.14);
      ctx.moveTo(sx + dw * 0.08, y - dh * 0.9);
      ctx.lineTo(sx + dw * 0.28, y - dh * 1.12);
      ctx.moveTo(sx + dw * 0.2, y - dh * 1.03);
      ctx.lineTo(sx + dw * 0.14, y - dh * 1.14);
      ctx.stroke();
      // Glowing headlight eye-shine!
      const eyeR = Math.max(1.4, 2.6 * scale);
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath();
      ctx.arc(sx - dw * 0.06, y - dh * 0.82, eyeR, 0, Math.PI * 2);
      ctx.arc(sx + dw * 0.06, y - dh * 0.82, eyeR, 0, Math.PI * 2);
      ctx.fill();
    } else if (ent.kind === 'rift') {
      const rw = ent.width * halfW * 1.35;
      const rh = Math.max(12, 68 * scale);
      // Glowing 02:12 temporal static column
      const rg = ctx.createRadialGradient(sx, y - rh * 0.5, 2, sx, y - rh * 0.5, rw);
      rg.addColorStop(0, 'rgba(218, 252, 248, 0.85)');
      rg.addColorStop(0.45, 'rgba(199, 90, 74, 0.55)');
      rg.addColorStop(1, 'rgba(91, 164, 164, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.ellipse(sx, y - rh * 0.5, rw * 0.9, rh * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crackling zigzag tear
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.2, 2.4 * scale);
      ctx.beginPath();
      ctx.moveTo(sx, y - rh * 1.02);
      for (let s = 1; s <= 5; s++) {
        const sy = y - rh * (1.02 - s * 0.2);
        const jit = Math.sin(tNow * 24 + s * 3.1 + ent.phase) * rw * 0.34;
        ctx.lineTo(sx + (s === 5 ? 0 : jit), sy);
      }
      ctx.stroke();

      if (scale > 0.42) {
        ctx.fillStyle = '#ffd0c7';
        ctx.font = `bold ${Math.max(8, Math.round(9 * scale))}px monospace`;
        ctx.textAlign = 'center';
        ctx.fillText('02:12', sx, y - rh * 1.08);
      }
    }

    ctx.restore();
  };

  const drawPlayerCar = (ctx: CanvasRenderingContext2D, tNow: number, boostActive: boolean, attract: boolean) => {
    const { cx, halfW } = projectRoad(0.87, roadCurve);
    const carX = cx + playerX * halfW * 0.88;
    const bounce = isReducedMotion() ? 0 : Math.sin(tNow * (boostActive ? 34 : 22)) * 1.2;
    const carY = 434 + bounce;

    // Headlight volumetric cones cast onto wet River Road ahead
    ctx.save();
    const beamLen = boostActive ? 255 : 178;
    const beamSpread = boostActive ? 172 : 108;
    const beamAlpha = boostActive ? 0.36 : 0.21;
    const leftLampX = carX - 38;
    const rightLampX = carX + 38;
    const aimX = carX + roadCurve * 78 + steerLean * 46;

    const coneGrad = ctx.createLinearGradient(carX, carY - 26, aimX, carY - beamLen);
    coneGrad.addColorStop(0, `rgba(255, 224, 146, ${beamAlpha})`);
    coneGrad.addColorStop(0.55, `rgba(234, 184, 103, ${(beamAlpha * 0.42).toFixed(3)})`);
    coneGrad.addColorStop(1, 'rgba(234, 184, 103, 0)');
    ctx.fillStyle = coneGrad;

    ctx.beginPath();
    ctx.moveTo(leftLampX - 6, carY - 24);
    ctx.lineTo(aimX - beamSpread, carY - beamLen);
    ctx.lineTo(aimX + beamSpread * 0.2, carY - beamLen);
    ctx.lineTo(leftLampX + 10, carY - 24);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(rightLampX - 10, carY - 24);
    ctx.lineTo(aimX - beamSpread * 0.2, carY - beamLen);
    ctx.lineTo(aimX + beamSpread, carY - beamLen);
    ctx.lineTo(rightLampX + 6, carY - 24);
    ctx.closePath();
    ctx.fill();

    if (boostActive) {
      // Subtle teal 86.6 magnet arc around hood
      ctx.strokeStyle = 'rgba(158, 224, 216, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(carX, carY - 24, 96 + Math.sin(tNow * 18) * 6, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.restore();

    // Invulnerability blink after crash
    if (!attract && invuln > 0 && Math.floor(invuln * 16) % 2 === 0) return;

    ctx.save();
    ctx.translate(carX, carY);
    ctx.rotate(steerLean * 0.085);

    // Ground under-shadow + wet crimson taillight reflection on asphalt
    ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
    ctx.beginPath();
    ctx.ellipse(0, 29, 64, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(220, 66, 52, 0.24)';
    ctx.fillRect(-52, 24, 28, 12);
    ctx.fillRect(24, 24, 28, 12);

    // Wide 1986 rear tires
    ctx.fillStyle = '#07090d';
    ctx.fillRect(-54, 10, 16, 21);
    ctx.fillRect(38, 10, 16, 21);

    // Lower boxy steel bumper
    ctx.fillStyle = '#18202c';
    ctx.strokeStyle = '#38465a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-58, 8, 116, 15, 3);
    ctx.fill();
    ctx.stroke();

    // Main rear deck & fenders (slate-charcoal 1986 coupe)
    const bodyGrad = ctx.createLinearGradient(0, -18, 0, 14);
    bodyGrad.addColorStop(0, '#273242');
    bodyGrad.addColorStop(0.55, '#19212e');
    bodyGrad.addColorStop(1, '#101620');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#566982';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-56, 10);
    ctx.lineTo(-52, -12);
    ctx.lineTo(52, -12);
    ctx.lineTo(56, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cabin greenhouse / angled rear pillars
    ctx.fillStyle = '#141c27';
    ctx.strokeStyle = '#4b5d74';
    ctx.beginPath();
    ctx.moveTo(-42, -12);
    ctx.lineTo(-31, -34);
    ctx.lineTo(31, -34);
    ctx.lineTo(42, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Reflective tinted rear windshield
    const glassGrad = ctx.createLinearGradient(0, -32, 0, -13);
    glassGrad.addColorStop(0, '#2a3e54');
    glassGrad.addColorStop(1, '#0b121b');
    ctx.fillStyle = glassGrad;
    ctx.beginPath();
    ctx.moveTo(-36, -14);
    ctx.lineTo(-27, -30);
    ctx.lineTo(27, -30);
    ctx.lineTo(36, -14);
    ctx.closePath();
    ctx.fill();
    // Defroster amber lines
    ctx.strokeStyle = 'rgba(234, 184, 103, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-29, -24);
    ctx.lineTo(29, -24);
    ctx.moveTo(-32, -19);
    ctx.lineTo(32, -19);
    ctx.stroke();

    // Subtle whip radio antenna on left rear fender (tuned to 86.6 FM)
    ctx.strokeStyle = '#8fa3ba';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-46, -12);
    ctx.lineTo(-52 - steerLean * 12, -52);
    ctx.stroke();
    ctx.fillStyle = boostActive ? '#9ee0d8' : '#f4cf8b';
    ctx.beginPath();
    ctx.arc(-52 - steerLean * 12, -52, 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Twin glowing crimson 1986 taillight clusters
    ctx.fillStyle = 'rgba(255, 86, 68, 0.36)';
    ctx.fillRect(-54, -9, 32, 16);
    ctx.fillRect(22, -9, 32, 16);

    ctx.fillStyle = '#e84938';
    ctx.fillRect(-50, -6, 24, 9);
    ctx.fillRect(26, -6, 24, 9);
    ctx.fillStyle = '#ffb19c';
    ctx.fillRect(-46, -4, 10, 4);
    ctx.fillRect(36, -4, 10, 4);
    // Amber outer corner blinkers
    ctx.fillStyle = '#f0b254';
    ctx.fillRect(-50, -6, 5, 9);
    ctx.fillRect(45, -6, 5, 9);

    // Center illuminated Blackwood license plate
    ctx.fillStyle = '#1b1d17';
    ctx.strokeStyle = '#d99b43';
    ctx.lineWidth = 1;
    ctx.fillRect(-15, -5, 30, 11);
    ctx.strokeRect(-15, -5, 30, 11);
    ctx.fillStyle = '#f7dfad';
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('BLK-86', 0, 3);

    // Chrome exhaust tips
    ctx.fillStyle = '#6f8299';
    ctx.fillRect(-34, 21, 7, 4);
    ctx.fillRect(27, 21, 7, 4);

    ctx.restore();
  };

  const drawDashboard = (ctx: CanvasRenderingContext2D, speedMph: number, clockMin: number, boostActive: boolean) => {
    const dy = ROAD_BOTTOM_Y;
    ctx.fillStyle = '#070a10';
    ctx.fillRect(0, dy, W, H - dy);
    ctx.strokeStyle = '#2c394b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, dy + 1);
    ctx.lineTo(W, dy + 1);
    ctx.stroke();

    // Subtle woodgrain/amber top trim pinstripe
    ctx.fillStyle = 'rgba(217, 155, 67, 0.25)';
    ctx.fillRect(0, dy + 2, W, 2);

    const hh = '02';
    const mm = String(Math.min(12, Math.floor(clockMin))).padStart(2, '0');
    const ss = String(Math.floor((clockMin % 1) * 60)).padStart(2, '0');

    // 1. Digital 1986 Dash Clock
    ctx.fillStyle = '#0c121b';
    ctx.strokeStyle = '#243040';
    ctx.lineWidth = 1;
    ctx.fillRect(18, dy + 10, 166, 34);
    ctx.strokeRect(18, dy + 10, 166, 34);
    ctx.fillStyle = '#7c8a9b';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('NOV 07 · 1986', 28, dy + 22);
    ctx.fillStyle = clockMin >= 11 ? '#ff8b78' : '#f4cf8b';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(`${hh}:${mm}:${ss} AM`, 28, dy + 38);

    // 2. Speedometer
    ctx.fillStyle = '#0c121b';
    ctx.fillRect(198, dy + 10, 156, 34);
    ctx.strokeRect(198, dy + 10, 156, 34);
    ctx.fillStyle = '#7c8a9b';
    ctx.font = 'bold 9px monospace';
    ctx.fillText(`RIVER RD · MI ${distance.toFixed(1)}`, 208, dy + 22);
    ctx.fillStyle = boostActive ? '#9ee0d8' : '#e6eaef';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(`${Math.round(speedMph)} MPH`, 208, dy + 38);
    // Mini speed ticks
    const bars = Math.min(8, Math.max(1, Math.round(((speedMph - 35) / 65) * 8)));
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i < bars ? (i >= 6 ? '#e8ac4e' : '#70c7c4') : '#1c2633';
      ctx.fillRect(286 + i * 7, dy + 26, 5, 11);
    }

    // 3. 86.6 FM Radio Fragments & Optional Evidence Progress
    ctx.fillStyle = '#0c121b';
    ctx.strokeStyle = fragments >= 5 ? '#5ba4a4' : '#243040';
    ctx.fillRect(368, dy + 10, 224, 34);
    ctx.strokeRect(368, dy + 10, 224, 34);
    ctx.fillStyle = fragments >= 5 ? '#9ee0d8' : '#d99b43';
    ctx.font = 'bold 9px monospace';
    ctx.fillText(
      fragments >= 5 ? '86.6 FM · DASH-TAPE LOGGED ✓' : `86.6 FM REELS (${fragments}/5 FOR EVIDENCE)`,
      378,
      dy + 22
    );
    for (let i = 0; i < 5; i++) {
      const lit = i < fragments;
      ctx.fillStyle = lit ? '#70c7c4' : '#1b2430';
      ctx.fillRect(378 + i * 28, dy + 27, 23, 10);
      if (lit) {
        ctx.fillStyle = '#d7faf6';
        ctx.fillRect(378 + i * 28, dy + 27, 23, 3);
      }
    }
    ctx.fillStyle = '#f4cf8b';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`×${fragments}`, 582, dy + 37);

    // 4. High-Beam Boost Capacitor
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0c121b';
    ctx.strokeStyle = boostActive ? '#eab867' : '#243040';
    ctx.fillRect(606, dy + 10, 190, 34);
    ctx.strokeRect(606, dy + 10, 190, 34);
    ctx.fillStyle = boostActive ? '#fce3b2' : boostCharge >= 0.35 ? '#d99b43' : '#7c8a9b';
    ctx.font = 'bold 9px monospace';
    ctx.fillText(
      boostActive ? 'HIGH-BEAM ACTIVE' : boostCharge >= 0.35 ? 'HIGH-BEAM [SPACE]' : 'CHARGING COIL...',
      616,
      dy + 22
    );
    ctx.fillStyle = '#18212d';
    ctx.fillRect(616, dy + 28, 170, 9);
    const fillRatio = boostActive ? Math.max(0, boostTimer / 2.55) : boostCharge;
    ctx.fillStyle = boostActive ? '#f7dfad' : boostCharge >= 0.35 ? '#d99b43' : '#4a5a6e';
    ctx.fillRect(616, dy + 28, Math.round(170 * fillRatio), 9);

    // 5. Chassis Shields
    ctx.fillStyle = '#0c121b';
    ctx.strokeStyle = shields <= 1 ? '#c75a4a' : '#243040';
    ctx.fillRect(810, dy + 10, 132, 34);
    ctx.strokeRect(810, dy + 10, 132, 34);
    ctx.fillStyle = '#7c8a9b';
    ctx.font = 'bold 9px monospace';
    ctx.fillText('CHASSIS', 820, dy + 22);
    for (let i = 0; i < 3; i++) {
      const ok = i < shields;
      ctx.fillStyle = ok ? (shields === 1 ? '#e86858' : '#6bc497') : '#1c232d';
      ctx.beginPath();
      ctx.roundRect(820 + i * 36, dy + 27, 29, 10, 2);
      ctx.fill();
    }
  };

  const drawScene = (ctx: CanvasRenderingContext2D, attractT?: number) => {
    const tNow = attractT ?? elapsed;
    const isAttract = attractT !== undefined;
    const curveVal = isAttract ? Math.sin(tNow * 0.55) * 0.55 : roadCurve;
    const scroll = isAttract ? tNow * 3.8 : scrollPhase;
    const boostActive = !isAttract && boostTimer > 0;
    const speedMph = isAttract ? 62 : Math.min(96, 48 + round * 5.5 + (boostActive ? 18 : 0));
    const clockMin = isAttract ? 4.4 + (tNow % 7) : 4 + Math.min(8.98, distance * 1.15);

    // 1. Nocturnal Blackwood Sky Gradient
    const sky = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 18);
    sky.addColorStop(0, '#04070d');
    sky.addColorStop(0.55, '#09121e');
    sky.addColorStop(1, boostActive ? '#1b2732' : '#101d28');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, HORIZON_Y + 6);

    // Distant sheet lightning glow
    if (!isAttract && lightningAlpha > 0.01) {
      ctx.fillStyle = `rgba(205, 232, 248, ${(lightningAlpha * 0.35).toFixed(3)})`;
      ctx.fillRect(0, 0, W, HORIZON_Y + 4);
    }

    // Pale fog-wrapped moon halo
    const moonX = W * 0.22 - curveVal * 34;
    const moonG = ctx.createRadialGradient(moonX, 72, 6, moonX, 72, 72);
    moonG.addColorStop(0, 'rgba(235, 242, 250, 0.34)');
    moonG.addColorStop(0.35, 'rgba(140, 180, 200, 0.1)');
    moonG.addColorStop(1, 'rgba(140, 180, 200, 0)');
    ctx.fillStyle = moonG;
    ctx.beginPath();
    ctx.arc(moonX, 72, 72, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(236, 243, 250, 0.65)';
    ctx.beginPath();
    ctx.arc(moonX, 72, 11, 0, Math.PI * 2);
    ctx.fill();

    // Distant Blackwood Radio Tower (86.6 FM) with blinking red beacon
    const towerX = W * 0.69 - curveVal * 52;
    ctx.strokeStyle = '#1b2938';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(towerX - 14, HORIZON_Y);
    ctx.lineTo(towerX, 94);
    ctx.lineTo(towerX + 14, HORIZON_Y);
    ctx.moveTo(towerX - 9, 166);
    ctx.lineTo(towerX + 9, 166);
    ctx.moveTo(towerX - 5, 134);
    ctx.lineTo(towerX + 5, 134);
    ctx.stroke();
    const beaconOn = Math.sin(tNow * 3.1) > -0.1;
    if (beaconOn) {
      ctx.fillStyle = 'rgba(235, 86, 68, 0.38)';
      ctx.beginPath();
      ctx.arc(towerX, 93, 14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = beaconOn ? '#ff6a56' : '#4a1b16';
    ctx.beginPath();
    ctx.arc(towerX, 93, 3, 0, Math.PI * 2);
    ctx.fill();

    // Distant jagged ridge treeline silhouette
    ctx.fillStyle = '#060c14';
    ctx.beginPath();
    ctx.moveTo(0, HORIZON_Y + 2);
    for (let rx = 0; rx <= W + 24; rx += 24) {
      const peak =
        Math.sin((rx + curveVal * 65) * 0.017) * 14 +
        Math.cos((rx + curveVal * 65) * 0.043) * 9 +
        ((rx * 13) % 11);
      ctx.lineTo(rx, HORIZON_Y - 12 - Math.abs(peak));
    }
    ctx.lineTo(W, HORIZON_Y + 2);
    ctx.closePath();
    ctx.fill();

    // 2. Pseudo-3D Curved Forest Floor & Wet River Road Asphalt
    const SLICES = 38;
    for (let i = 0; i < SLICES; i++) {
      const z0 = (i + 0.05) / SLICES;
      const z1 = (i + 1.05) / SLICES;
      const a = projectRoad(z0, curveVal);
      const b = projectRoad(z1, curveVal);
      const stripeIdx = Math.floor(scroll * 3.5 + (1 / Math.max(0.06, z0)) * 0.55);
      const alt = stripeIdx % 2 === 0;

      // Dark damp forest verge
      ctx.fillStyle = alt ? '#070e15' : '#050b11';
      ctx.fillRect(0, a.y, W, Math.ceil(b.y - a.y) + 1);

      // Gravel road shoulder
      ctx.fillStyle = alt ? '#141a22' : '#10151d';
      ctx.beginPath();
      ctx.moveTo(a.cx - a.halfW * 1.12, a.y);
      ctx.lineTo(a.cx + a.halfW * 1.12, a.y);
      ctx.lineTo(b.cx + b.halfW * 1.12, b.y + 1);
      ctx.lineTo(b.cx - b.halfW * 1.12, b.y + 1);
      ctx.closePath();
      ctx.fill();

      // Wet dark asphalt road surface
      const roadLit = Math.min(1, b.p * (boostActive ? 1.4 : 1.0));
      const baseR = Math.round(13 + roadLit * (alt ? 11 : 7));
      const baseG = Math.round(17 + roadLit * (alt ? 14 : 10));
      const baseB = Math.round(24 + roadLit * (alt ? 18 : 13));
      ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
      ctx.beginPath();
      ctx.moveTo(a.cx - a.halfW, a.y);
      ctx.lineTo(a.cx + a.halfW, a.y);
      ctx.lineTo(b.cx + b.halfW, b.y + 1);
      ctx.lineTo(b.cx - b.halfW, b.y + 1);
      ctx.closePath();
      ctx.fill();

      // White painted shoulder edge lines
      const edgeW0 = Math.max(1, a.halfW * 0.03);
      const edgeW1 = Math.max(1.5, b.halfW * 0.03);
      ctx.fillStyle = `rgba(190, 210, 228, ${(0.08 + b.p * 0.48).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(a.cx - a.halfW * 0.94, a.y);
      ctx.lineTo(a.cx - a.halfW * 0.94 + edgeW0, a.y);
      ctx.lineTo(b.cx - b.halfW * 0.94 + edgeW1, b.y + 1);
      ctx.lineTo(b.cx - b.halfW * 0.94, b.y + 1);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(a.cx + a.halfW * 0.94 - edgeW0, a.y);
      ctx.lineTo(a.cx + a.halfW * 0.94, a.y);
      ctx.lineTo(b.cx + b.halfW * 0.94, b.y + 1);
      ctx.lineTo(b.cx + b.halfW * 0.94 - edgeW1, b.y + 1);
      ctx.closePath();
      ctx.fill();

      // Dashed amber centerline + reflective cat's-eyes
      if (alt) {
        const cw0 = Math.max(1, a.halfW * 0.024);
        const cw1 = Math.max(1.5, b.halfW * 0.024);
        ctx.fillStyle = `rgba(232, 172, 78, ${(0.12 + b.p * 0.68).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(a.cx - cw0, a.y);
        ctx.lineTo(a.cx + cw0, a.y);
        ctx.lineTo(b.cx + cw1, b.y + 1);
        ctx.lineTo(b.cx - cw1, b.y + 1);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Horizon pine mist bank + wet moon reflection sheen on dark asphalt
    const fogGrad = ctx.createLinearGradient(0, HORIZON_Y - 26, 0, HORIZON_Y + 95);
    fogGrad.addColorStop(0, 'rgba(16, 29, 40, 0)');
    fogGrad.addColorStop(0.32, boostActive ? 'rgba(28, 44, 54, 0.65)' : 'rgba(15, 27, 38, 0.88)');
    fogGrad.addColorStop(1, 'rgba(15, 27, 38, 0)');
    ctx.fillStyle = fogGrad;
    ctx.fillRect(0, HORIZON_Y - 26, W, 121);

    const moonRefGrad = ctx.createLinearGradient(0, HORIZON_Y + 8, 0, ROAD_BOTTOM_Y - 110);
    moonRefGrad.addColorStop(0, 'rgba(158, 224, 216, 0.08)');
    moonRefGrad.addColorStop(1, 'rgba(158, 224, 216, 0)');
    ctx.fillStyle = moonRefGrad;
    const midRoad = projectRoad(0.28, curveVal);
    ctx.beginPath();
    ctx.moveTo(W * 0.5 - 24, HORIZON_Y + 6);
    ctx.lineTo(W * 0.5 + 24, HORIZON_Y + 6);
    ctx.lineTo(midRoad.cx + 90, ROAD_BOTTOM_Y - 110);
    ctx.lineTo(midRoad.cx - 90, ROAD_BOTTOM_Y - 110);
    ctx.closePath();
    ctx.fill();

    // 3. Sort and draw roadside pine trees + road entities back-to-front
    type RenderItem = { z: number; draw: () => void };
    const queue: RenderItem[] = [];

    for (const p of pines) {
      const pz = isAttract ? ((p.z + tNow * 0.42) % 1) : p.z;
      if (pz < 0.02 || pz > 1.04) continue;
      queue.push({
        z: pz,
        draw: () => {
          const proj = projectRoad(pz, curveVal);
          const tx = proj.cx + p.side * proj.halfW * p.offset;
          const th = (28 + proj.p * 235) * p.heightScale;
          const glow = Math.max(0, proj.p * 1.15 - 0.12) * (boostActive ? 1.35 : 0.85);
          drawPineTree(ctx, tx, proj.y + 4, th, p.side, p.tint, glow);
        },
      });
    }

    if (isAttract) {
      const demoFrag: RoadEntity = {
        id: 0,
        kind: 'fragment',
        lane: Math.sin(tNow * 0.9) * 0.25,
        z: (tNow * 0.34) % 0.88 + 0.06,
        width: 0.18,
        phase: 0.4,
      };
      const demoBar: RoadEntity = {
        id: -1,
        kind: 'barricade',
        lane: -0.45,
        z: ((tNow * 0.34 + 0.48) % 0.88) + 0.06,
        width: 0.26,
        phase: 1.2,
      };
      queue.push({ z: demoFrag.z, draw: () => drawEntity(ctx, demoFrag, curveVal, tNow, false) });
      queue.push({ z: demoBar.z, draw: () => drawEntity(ctx, demoBar, curveVal, tNow, false) });
    } else {
      for (const ent of entities) {
        if (ent.collected) continue;
        queue.push({ z: ent.z, draw: () => drawEntity(ctx, ent, curveVal, tNow, boostActive) });
      }
    }

    queue.sort((a, b) => a.z - b.z);
    for (const item of queue) item.draw();

    // 4. Player 1986 Coupe + Volumetric Headlight Cones
    const savedPlayerX = playerX;
    if (isAttract) {
      playerX = Math.sin(tNow * 0.75) * 0.24;
      roadCurve = curveVal;
    }
    drawPlayerCar(ctx, tNow, boostActive, isAttract);
    if (isAttract) playerX = savedPlayerX;

    // 5. Diagonal Midnight Drizzle on Windshield
    ctx.save();
    ctx.strokeStyle = 'rgba(182, 212, 232, 0.17)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const drift = isReducedMotion() ? 0 : tNow;
    for (const r of rainSeeds) {
      const ry = (r.y + drift * r.spd) % ROAD_BOTTOM_Y;
      const rx = ((r.x - drift * 95 - curveVal * 40) % W + W) % W;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 4, ry + r.len);
    }
    ctx.stroke();
    ctx.restore();

    // 6. Top Subtle HUD Vignette + Live Narrative Radio Intercept Strip
    const vig = ctx.createRadialGradient(W / 2, 270, 210, W / 2, 270, 560);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(3,5,9,0.58)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, ROAD_BOTTOM_Y);

    if (!isAttract && interceptBanner && interceptBanner.timer > 0) {
      const a = Math.min(1, interceptBanner.timer * 1.4);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = interceptBanner.gold ? 'rgba(20, 32, 34, 0.9)' : 'rgba(9, 14, 21, 0.86)';
      ctx.strokeStyle = interceptBanner.gold ? '#9ee0d8' : '#d99b43';
      ctx.lineWidth = 1.4;
      ctx.fillRect(112, 16, W - 224, 44);
      ctx.strokeRect(112, 16, W - 224, 44);
      ctx.fillStyle = interceptBanner.gold ? '#9ee0d8' : '#f4cf8b';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(interceptBanner.code, W / 2, 31);
      ctx.fillStyle = '#eef4fa';
      ctx.font = '12px monospace';
      ctx.fillText(interceptBanner.line, W / 2, 49);
      ctx.restore();
    } else if (!isAttract && elapsed < 4.5) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - elapsed / 4.5);
      ctx.fillStyle = '#f4cf8b';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('CABINET 09 · RIVER ROAD · COLLECT 5 RADIO FRAGMENTS TO UNSEAL HIDDEN EVIDENCE', W / 2, 30);
      ctx.restore();
    }

    // 7. Analog 1986 Dashboard Strip
    drawDashboard(ctx, speedMph, clockMin, boostActive);

    if (!isAttract) juice.drawOverlay(ctx);
  };

  return {
    update(dt, input) {
      elapsed += dt;
      if (juice.tick(dt)) return;
      if (gameOver) return;

      if (invuln > 0) invuln = Math.max(0, invuln - dt);
      if (interceptBanner) {
        interceptBanner.timer -= dt;
        if (interceptBanner.timer <= 0) interceptBanner = null;
      }

      // Dynamic High-Beam Boost state
      const boostActive = boostTimer > 0;
      if (boostTimer > 0) {
        boostTimer = Math.max(0, boostTimer - dt);
      } else {
        boostCharge = Math.min(1, boostCharge + dt * 0.085);
      }

      // Progressive speed & round escalation
      round = 1 + Math.floor(score / 180);
      const speedZ = Math.min(1.02, 0.44 + (round - 1) * 0.055 + (boostActive ? 0.16 : 0));
      scrollPhase += dt * speedZ * 6.8;
      distance += dt * speedZ * 0.24;
      score += dt * (boostActive ? 16 : 9);

      // Gentle winding road curves
      curveTimer -= dt;
      if (curveTimer <= 0) {
        curveTimer = 2.8 + Math.random() * 2.8;
        const mag = Math.min(0.85, 0.35 + round * 0.07);
        targetCurve = (Math.random() < 0.22 ? 0 : (Math.random() * 2 - 1) * mag);
      }
      roadCurve += (targetCurve - roadCurve) * Math.min(1, dt * 1.15);

      // Distant sheet lightning (disabled under reduced motion)
      if (!isReducedMotion()) {
        lightningTimer -= dt;
        if (lightningTimer <= 0) {
          lightningTimer = 7.5 + Math.random() * 7;
          lightningAlpha = 0.85;
        }
        if (lightningAlpha > 0) lightningAlpha = Math.max(0, lightningAlpha - dt * 2.8);
      }

      // Responsive steering (keyboard OR mouse/touch drag)
      const prevX = playerX;
      if (input.left || input.right) {
        const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        playerVx += dir * dt * 8.6;
        playerVx = Math.max(-1.65, Math.min(1.65, playerVx));
        playerX += playerVx * dt;
      } else if (input.mouseX !== null) {
        const targetLane = ((input.mouseX / W) * 2 - 1) * 1.12;
        const clamped = Math.max(-0.76, Math.min(0.76, targetLane));
        playerX += (clamped - playerX) * Math.min(1, dt * 10.5);
        playerVx *= 0.8;
      } else {
        playerVx *= Math.pow(0.06, dt);
        playerX += playerVx * dt;
      }
      // Subtle centrifugal drift on steep curves
      playerX -= roadCurve * dt * 0.16 * speedZ;
      playerX = Math.max(-0.76, Math.min(0.76, playerX));

      const rawLean = (playerX - prevX) / Math.max(0.008, dt);
      steerLean += (Math.max(-1, Math.min(1, rawLean * 0.72)) - steerLean) * Math.min(1, dt * 10);

      // Advance roadside pines
      for (const p of pines) {
        p.z += dt * speedZ * (0.52 + p.z * 0.92);
        if (p.z > 1.05) {
          p.z = 0.02 + Math.random() * 0.04;
          p.offset = 1.16 + Math.random() * 1.35;
        }
      }

      // Spawn obstacles & glowing 86.6 FM radio fragments
      spawnObsTimer -= dt;
      if (spawnObsTimer <= 0) {
        spawnObstacle();
        spawnObsTimer = Math.max(0.48, 1.18 - round * 0.075) * (0.82 + Math.random() * 0.36);
      }
      spawnFragTimer -= dt;
      if (spawnFragTimer <= 0) {
        spawnFragment();
        spawnFragTimer = 1.55 + Math.random() * 0.85;
      }

      // Move entities & check collisions near player z (~0.84..0.95)
      for (let i = entities.length - 1; i >= 0; i--) {
        const e = entities[i];
        e.z += dt * speedZ * (0.5 + e.z * 0.88);

        // High-beam magnetic pull toward car for radio fragments
        if (e.kind === 'fragment' && boostActive && e.z > 0.36 && e.z < 0.95) {
          e.lane += (playerX - e.lane) * Math.min(1, dt * 4.8);
        }

        if (e.z >= 0.81 && e.z <= 0.94) {
          const dist = Math.abs(e.lane - playerX);
          if (e.kind === 'fragment' && !e.collected && dist < (boostActive ? 0.34 : 0.24)) {
            e.collected = true;
            fragments += 1;
            combo = Math.min(8, combo + 1);
            boostCharge = Math.min(1, boostCharge + 0.26);
            const pts = 42 + combo * 10;
            score += pts;
            const bonus = juice.checkAnomaly(Math.floor(score));
            score += bonus;

            const proj = projectRoad(e.z, roadCurve);
            const sx = proj.cx + e.lane * proj.halfW;
            soundEngine.playArcadeChord(fragments === 5 ? [523.25, 659.25, 783.99, 1046.5] : [440 + combo * 28, 659.25 + combo * 30]);
            juice.spawnBurst(sx, proj.y - 18, TEAL_HI, 14, 175, ['8', '6', '◈', '∞']);
            juice.spawnPopup(sx, proj.y - 42, `+${pts} · REEL #${fragments}`, TEAL_HI, fragments === 5);

            if (fragments >= 5 && !evidenceAnnounced) {
              evidenceAnnounced = true;
              interceptBanner = {
                code: '★ HIDDEN EVIDENCE UNSEALED · CASE FILE',
                line: 'RIVER ROAD DASH-TAPE · 02:09 — "WAIT, I KNOW THOSE HEADLIGHTS."',
                timer: 4.4,
                gold: true,
              };
            } else {
              const clip = INTERCEPTS[(fragments - 1) % INTERCEPTS.length];
              interceptBanner = { code: clip.code, line: clip.line, timer: 3.3 };
            }
          } else if (e.kind !== 'fragment' && !e.hit && invuln <= 0 && dist < e.width * 0.72 + 0.08) {
            e.hit = true;
            shields -= 1;
            combo = 1;
            invuln = 1.45;
            boostTimer = 0;
            const proj = projectRoad(e.z, roadCurve);
            const sx = proj.cx + e.lane * proj.halfW;
            juice.freeze(0.055);
            juice.flash(RUST, 0.28);
            juice.spawnBurst(sx, proj.y - 14, e.kind === 'rift' ? TEAL_HI : RUST, 18, 220);
            juice.spawnPopup(sx, proj.y - 44, e.kind === 'rift' ? 'STATIC IMPACT!' : 'CHASSIS HIT!', '#ff9485', true);
            if (e.kind === 'rift') soundEngine.playArcadeCrackle();
            else soundEngine.playArcadeExplosion();

            if (shields <= 0) {
              const finalScore = Math.floor(score);
              soundEngine.playArcadeThunder(false);
              gameOver = {
                title: fragments >= 5 ? 'MILE 4 INTERCEPT SAVED' : 'ENGINE STALLED AT 02:12',
                subtitle:
                  fragments >= 5
                    ? `Recovered ${fragments} radio fragments (${distance.toFixed(1)} mi). Dash-Tape · 02:09 logged to your Case File.`
                    : `Recovered ${fragments}/5 radio fragments over ${distance.toFixed(1)} mi (Score ${finalScore}). Grab 5 reels or 330+ pts to unseal the Dash-Tape.`,
                won: fragments >= 5 || finalScore >= 330,
              };
            }
          }
        }

        if (e.z > 1.08 || e.collected) {
          entities.splice(i, 1);
        }
      }

      const anomBonus = juice.checkAnomaly(Math.floor(score));
      if (anomBonus > 0) score += anomBonus;
    },
    onKeyPress(key) {
      if (key === 'action' || key === 'up') {
        triggerBoost();
      }
    },
    onCanvasClick() {
      triggerBoost();
    },
    draw(ctx) {
      drawScene(ctx);
    },
    drawAttract(ctx, t) {
      drawScene(ctx, t);
    },
    getHud() {
      return {
        score: Math.floor(score),
        round,
        combo,
        driveFragments: fragments,
        modifier:
          boostTimer > 0
            ? 'HIGH-BEAM'
            : fragments >= 5
            ? `TAPE ★ (${fragments})`
            : `REELS ${fragments}/5`,
        anomalyEvent: juice.getAnomaly(),
        gameOver,
      };
    },
  };
}

export function createArcadeEngine(id: ArcadeGameId): ArcadeEngineInstance {
  switch (id) {
    case 'maze':
      return createMazeEngine();
    case 'runner':
      return createRunnerEngine();
    case 'breakout':
      return createBreakoutEngine();
    case 'pong':
      return createPongEngine();
    case 'snake':
      return createSnakeEngine();
    case 'fisher':
      return createFisherEngine();
    case 'defender':
      return createDefenderEngine();
    case 'nullascii':
      return createNullAsciiEngine();
    case 'drive':
      return createDriveEngine();
  }
}
