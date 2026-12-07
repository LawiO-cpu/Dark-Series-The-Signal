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
    // Particles
    for (const p of particles) {
      const a = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      if (p.char) {
        ctx.font = 'bold 13px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(p.char, p.x, p.y);
      } else {
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      ctx.restore();
    }

    // Floating score popups
    for (const pop of popups) {
      const a = Math.max(0, Math.min(1, pop.life / pop.maxLife));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = pop.big ? 'bold 15px monospace' : 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(7,9,13,0.8)';
      ctx.fillText(pop.text, pop.x + 1, pop.y + 1);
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

    // Subtle radar contour rings background
    ctx.save();
    ctx.strokeStyle = 'rgba(91, 164, 164, 0.065)';
    ctx.lineWidth = 1;
    for (let r = 80; r <= 420; r += 85) {
      ctx.beginPath();
      ctx.arc(W / 2, H / 2 + 12, r, 0, Math.PI * 2);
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

    // Maze cells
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
          ctx.fillStyle = `rgba(34, 46, 61, ${alpha})`;
          ctx.fillRect(rx + 1, ry + 1, cell - 2, cell - 2);
          if (alpha > 0.35) {
            ctx.fillStyle = `rgba(88, 114, 140, ${alpha * 0.25})`;
            ctx.fillRect(rx + 1, ry + 1, cell - 2, 2);
          }
        } else {
          ctx.fillStyle = `rgba(11, 16, 23, ${Math.max(0.2, alpha)})`;
          ctx.fillRect(rx, ry, cell, cell);
          // Visited breadcrumb dot
          if (attractT === undefined && visited.has(`${x},${y}`) && !(x === px && y === py)) {
            ctx.fillStyle = `rgba(217, 155, 67, ${Math.min(0.32, alpha * 0.45)})`;
            ctx.beginPath();
            ctx.arc(rx + cell / 2, ry + cell / 2, Math.max(1.5, cell * 0.07), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    // Subtle lantern halo around player
    const pcx = ox + vpx * cell + cell / 2;
    const pcy = oy + vpy * cell + cell / 2;
    if (attractT === undefined) {
      const grad = ctx.createRadialGradient(pcx, pcy, cell * 0.2, pcx, pcy, cell * (isFog ? 3.8 : 2.6));
      grad.addColorStop(0, 'rgba(244, 207, 139, 0.16)');
      grad.addColorStop(1, 'rgba(244, 207, 139, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(ox, oy, cols * cell, rows * cell);
    }

    // Expanding sonar wave ring
    if (sonarRing > 0 && sonarRing < 1 && attractT === undefined) {
      const maxR = Math.hypot(cols * cell, rows * cell) * 0.72;
      ctx.save();
      ctx.strokeStyle = `rgba(158, 224, 216, ${(1 - sonarRing) * 0.65})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(pcx, pcy, sonarRing * maxR, 0, Math.PI * 2);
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
    const exitPulse = 0.7 + 0.3 * Math.sin(t * 4.5);
    ctx.fillStyle = `rgba(91, 164, 164, ${0.22 * exitPulse})`;
    ctx.fillRect(ex + 2, ey + 2, cell - 4, cell - 4);
    ctx.strokeStyle = TEAL_HI;
    ctx.lineWidth = 2;
    ctx.strokeRect(ex + 4, ey + 4, cell - 8, cell - 8);
    ctx.fillStyle = TEAL_HI;
    ctx.font = `bold ${Math.max(9, Math.floor(cell * 0.26))}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', ex + cell / 2, ey + cell / 2 + 4);

    // Frequency shards
    for (const sh of shards) {
      if (sh.taken) continue;
      const d = Math.hypot(sh.x - vpx, sh.y - vpy);
      if (attractT === undefined && isFog && d > visRadius + 0.5) continue;
      const sx = ox + sh.x * cell + cell / 2;
      const sy = oy + sh.y * cell + cell / 2;
      const bob = Math.sin(t * 5 + sh.x + sh.y) * 2;
      ctx.save();
      ctx.translate(sx, sy + bob);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = AMBER_HI;
      const r = Math.max(4, cell * 0.16);
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.restore();
    }

    // Chaser (Stages 6 & 7)
    if (chaser && attractT === undefined) {
      const chx = ox + vcx * cell + cell / 2;
      const chy = oy + vcy * cell + cell / 2;
      const dist = Math.hypot(chaser.x - px, chaser.y - py);
      if (dist <= 3.6) {
        const danger = (1 - dist / 3.8) * (0.14 + 0.1 * Math.sin(t * 9));
        ctx.fillStyle = `rgba(199, 90, 74, ${danger})`;
        ctx.fillRect(0, 0, W, H);
      }
      ctx.fillStyle = 'rgba(199, 90, 74, 0.28)';
      ctx.beginPath();
      ctx.arc(chx, chy, cell * 0.44, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = RUST;
      ctx.beginPath();
      ctx.arc(chx, chy, cell * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player beacon
    ctx.fillStyle = AMBER_HI;
    ctx.beginPath();
    ctx.arc(pcx, pcy, cell * 0.29, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = BG;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pcx, pcy, cell * 0.13, 0, Math.PI * 2);
    ctx.stroke();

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

  // Deterministic pine silhouettes for atmospheric scrolling ridge
  const pines = Array.from({ length: 24 }, (_, i) => ({
    x: i * 68,
    h: 58 + ((i * 37) % 62),
    w: 28 + ((i * 19) % 20),
  }));

  const addScore = (pts: number) => {
    score += pts;
    score += juice.checkAnomaly(score);
  };

  const executeJump = () => {
    vy = -665;
    coyoteTimer = 0;
    jumpBuffer = 0;
    ducking = false;
    soundEngine.playArcadeBlip(520, 0.06);
    juice.spawnBurst(154, groundY - 2, MUTED, 6, 95);
  };

  const drawScene = (ctx: CanvasRenderingContext2D, attractT?: number) => {
    const t = attractT ?? elapsed;
    const distOffset = t * (attractT !== undefined ? 180 : speed);

    // Night sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, '#05070c');
    sky.addColorStop(0.65, '#0b111b');
    sky.addColorStop(1, '#151c24');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Subtle moon / fog glow & distant radio tower
    const towerX = 720 - ((distOffset * 0.05) % 960);
    const tx = towerX < -80 ? towerX + 1040 : towerX;
    ctx.strokeStyle = 'rgba(102, 114, 130, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(tx - 16, groundY - 35);
    ctx.lineTo(tx, 128);
    ctx.lineTo(tx + 16, groundY - 35);
    ctx.stroke();
    const blink = Math.sin(t * 4) > 0.2;
    ctx.fillStyle = blink ? RUST : 'rgba(199,90,74,0.25)';
    ctx.beginPath();
    ctx.arc(tx, 126, blink ? 3.5 : 2, 0, Math.PI * 2);
    ctx.fill();

    // Far parallax low-poly pine ridge
    ctx.fillStyle = '#0c131d';
    for (const p of pines) {
      const px = ((p.x - distOffset * 0.22) % (pines.length * 68) + pines.length * 68) % (pines.length * 68) - 80;
      ctx.beginPath();
      ctx.moveTo(px, groundY);
      ctx.lineTo(px + p.w / 2, groundY - p.h);
      ctx.lineTo(px + p.w, groundY);
      ctx.closePath();
      ctx.fill();
    }

    // Scrolling sodium highway lamps with warm pools
    const lampSpacing = 280;
    const lampShift = (distOffset * 0.55) % lampSpacing;
    for (let lx = -lampShift + 80; lx < W + 120; lx += lampSpacing) {
      ctx.strokeStyle = 'rgba(54, 68, 86, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(lx, groundY);
      ctx.lineTo(lx, 232);
      ctx.lineTo(lx + 18, 232);
      ctx.stroke();

      const flicker = 0.85 + 0.15 * Math.sin(t * 17 + lx);
      const cone = ctx.createRadialGradient(lx + 18, 234, 2, lx + 18, 320, 115);
      cone.addColorStop(0, `rgba(217, 155, 67, ${0.22 * flicker})`);
      cone.addColorStop(1, 'rgba(217, 155, 67, 0)');
      ctx.fillStyle = cone;
      ctx.fillRect(lx - 95, 225, 220, groundY - 225);

      ctx.fillStyle = AMBER_HI;
      ctx.fillRect(lx + 14, 231, 9, 3);
    }

    // Highway ground deck & rushing dashes
    ctx.fillStyle = '#070a0f';
    ctx.fillRect(0, groundY, W, H - groundY);
    ctx.strokeStyle = 'rgba(217, 155, 67, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(W, groundY);
    ctx.stroke();

    ctx.fillStyle = 'rgba(102, 114, 130, 0.32)';
    const dashShift = distOffset % 72;
    for (let dx = -dashShift; dx < W + 72; dx += 72) {
      ctx.fillRect(dx, groundY + 28, 34, 3);
    }

    // HUD hint strip
    ctx.font = '11px monospace';
    ctx.fillStyle = MUTED;
    ctx.textAlign = 'left';
    ctx.fillText('BLACKWOOD HIGHWAY · 86.6 FM', 28, 28);
    ctx.textAlign = 'right';
    ctx.fillText('UP/TAP: JUMP · DOWN: DUCK / SLAM', W - 28, 28);

    // Collectible frequency shards
    for (const pk of pickups) {
      if (pk.taken) continue;
      const bob = Math.sin(t * 7 + pk.x * 0.04) * 3;
      ctx.save();
      ctx.translate(pk.x, pk.y + bob);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = 'rgba(244, 207, 139, 0.25)';
      ctx.fillRect(-10, -10, 20, 20);
      ctx.fillStyle = AMBER_HI;
      ctx.fillRect(-6, -6, 12, 12);
      ctx.restore();
    }

    // Distinct silhouetted hazards
    for (const hz of hazards) {
      if (hz.kind === 'wire') {
        const wy = groundY - 82;
        ctx.fillStyle = '#1b2430';
        ctx.fillRect(hz.x, wy, hz.w, 26);
        ctx.strokeStyle = RUST;
        ctx.lineWidth = 2;
        ctx.strokeRect(hz.x, wy, hz.w, 26);
        // Hazard chevrons & spark arcs
        ctx.fillStyle = RUST;
        for (let sx = hz.x + 6; sx < hz.x + hz.w - 6; sx += 14) {
          ctx.fillRect(sx, wy + 10, 7, 6);
        }
        ctx.strokeStyle = 'rgba(199,90,74,0.4)';
        ctx.beginPath();
        ctx.moveTo(hz.x + hz.w / 2, 0);
        ctx.lineTo(hz.x + hz.w / 2, wy);
        ctx.stroke();
      } else if (hz.kind === 'barrier') {
        const by = groundY - hz.h;
        ctx.fillStyle = '#201818';
        ctx.fillRect(hz.x, by, hz.w, hz.h);
        ctx.fillStyle = RUST;
        ctx.fillRect(hz.x, by + 5, hz.w, 8);
        ctx.fillRect(hz.x, by + 20, hz.w, 6);
        ctx.fillStyle = AMBER_HI;
        ctx.fillRect(hz.x + 4, by - 4, 6, 4);
        ctx.fillRect(hz.x + hz.w - 10, by - 4, 6, 4);
      } else {
        // Low-poly pylon
        const by = groundY - hz.h;
        ctx.fillStyle = RUST;
        ctx.beginPath();
        ctx.moveTo(hz.x, groundY);
        ctx.lineTo(hz.x + hz.w * 0.34, by);
        ctx.lineTo(hz.x + hz.w * 0.66, by);
        ctx.lineTo(hz.x + hz.w, groundY);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = AMBER_HI;
        ctx.fillRect(hz.x + hz.w * 0.28, by + 10, hz.w * 0.44, 5);
      }
    }

    // Runner silhouette + phosphor trail
    const runnerY = attractT !== undefined ? groundY - Math.abs(Math.sin(t * 2.2)) * 22 : py;
    const ph = attractT !== undefined ? 52 : ducking && py >= groundY - 2 ? 28 : 54;
    for (let i = 0; i < trail.length; i++) {
      const tr = trail[i];
      const a = ((i + 1) / (trail.length + 1)) * 0.24;
      ctx.fillStyle = `rgba(91, 164, 164, ${a})`;
      ctx.fillRect(tr.x - (trail.length - i) * 7, tr.y - tr.h, 24, tr.h);
    }

    const rx = 142;
    const lean = py < groundY - 4 ? 0.14 : ducking ? 0.2 : 0.08;
    ctx.save();
    ctx.translate(rx + 12, runnerY);
    ctx.rotate(lean);
    // Cloak/body
    ctx.fillStyle = INK;
    ctx.fillRect(-12, -ph, 24, ph);
    // Amber scarf / visor accent
    ctx.fillStyle = AMBER_HI;
    ctx.fillRect(-8, -ph + 6, 18, 5);
    // Running foot accent
    const stride = Math.sin(t * 18) * 6;
    ctx.fillStyle = TEAL_HI;
    ctx.fillRect(-9 + stride, -5, 8, 5);
    ctx.restore();

    juice.drawOverlay(ctx);
  };

  return {
    update(dt, input) {
      elapsed += dt;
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
        if (wasAirborne && vy > 680) {
          juice.spawnBurst(154, groundY - 2, AMBER, 8, 130);
          soundEngine.playArcadeBlip(160, 0.04);
        }
        py = groundY;
        vy = 0;
      }

      const ph = ducking && py >= groundY - 2 ? 28 : 54;
      trail.push({ x: 142, y: py, h: ph });
      if (trail.length > 5) trail.shift();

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
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);

    // Subtle era carrier grid
    ctx.strokeStyle = 'rgba(38, 52, 70, 0.22)';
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

    // Bricks
    for (const br of bricks) {
      if (br.hp <= 0) continue;
      ctx.fillStyle = br.color;
      ctx.fillRect(br.x, br.y, br.w, br.h);
      // Top bevel highlight
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(br.x, br.y, br.w, 3);
      if (br.maxHp === 2) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(br.x + 1, br.y + 1, br.w - 2, br.h - 2);
        if (br.hp === 1) {
          // Visible crack lines
          ctx.strokeStyle = BG;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(br.x + br.w * 0.28, br.y + 2);
          ctx.lineTo(br.x + br.w * 0.45, br.y + br.h * 0.52);
          ctx.lineTo(br.x + br.w * 0.36, br.y + br.h - 2);
          ctx.moveTo(br.x + br.w * 0.68, br.y + 2);
          ctx.lineTo(br.x + br.w * 0.56, br.y + br.h * 0.68);
          ctx.stroke();
        }
      }
    }

    // Falling power-up capsules
    for (const p of powerUps) {
      const col = POWER_COLOR[p.kind];
      ctx.fillStyle = '#0c131d';
      ctx.fillRect(p.x - 14, p.y - 10, 28, 20);
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x - 14, p.y - 10, 28, 20);
      ctx.fillStyle = col;
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(p.kind, p.x, p.y + 4);
    }

    // Shield safety floor bar
    if (shieldActive) {
      ctx.fillStyle = 'rgba(107, 196, 151, 0.55)';
      ctx.fillRect(16, 520, W - 32, 4);
    }

    // Paddle
    const pw = paddleWidth();
    const px = attractT !== undefined ? W / 2 + Math.sin(t * 1.4) * 200 : paddleX;
    ctx.fillStyle = wideTimer > 0 ? AMBER_HI : INK;
    ctx.fillRect(px - pw / 2, 488, pw, 13);
    ctx.fillStyle = TEAL;
    ctx.fillRect(px - pw / 2 + 6, 488, pw - 12, 3);

    // Balls + phosphor trails
    if (attractT !== undefined) {
      const bx = W / 2 + Math.sin(t * 2.1) * 250;
      const by = 320 + Math.cos(t * 3.1) * 110;
      ctx.fillStyle = 'rgba(244,207,139,0.22)';
      ctx.beginPath();
      ctx.arc(bx - 12, by - 6, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = AMBER_HI;
      ctx.beginPath();
      ctx.arc(bx, by, 8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      for (const b of balls) {
        for (let i = 0; i < b.trail.length; i++) {
          const tr = b.trail[i];
          const a = ((i + 1) / (b.trail.length + 1)) * 0.3;
          ctx.fillStyle = slowTimer > 0 ? `rgba(138,180,248,${a})` : `rgba(244,207,139,${a})`;
          ctx.beginPath();
          ctx.arc(tr.x, tr.y, 4 + i * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = slowTimer > 0 ? '#b7d4ff' : AMBER_HI;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    juice.drawOverlay(ctx);
  };

  return {
    update(dt, input) {
      elapsed += dt;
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

/* ---------- 03 · PARADOX PONG ---------- */
function createPongEngine(): ArcadeEngineInstance {
  const juice = createJuiceSystem();
  let py = H / 2;
  let prevPy = H / 2;
  let ay = H / 2;
  let bx = W / 2;
  let by = H / 2;
  let vx = 390;
  let vy = 150;
  let spin = 0;
  let serveDelay = 0.45;
  let serveDir = 1;
  let pScore = 0;
  let aScore = 0;
  let rally = 0;
  let score = 0;
  let elapsed = 0;
  let gameOver: ArcadeHudSnapshot['gameOver'];
  const trail: { x: number; y: number }[] = [];

  const addScore = (pts: number) => {
    score += pts;
    score += juice.checkAnomaly(score);
  };

  const resetServe = (dir: number) => {
    bx = W / 2;
    by = H / 2;
    serveDir = dir;
    serveDelay = 0.48;
    vx = dir * 395;
    vy = (Math.random() - 0.5) * 260;
    spin = 0;
    rally = 0;
    trail.length = 0;
  };

  const drawScene = (ctx: CanvasRenderingContext2D, attractT?: number) => {
    const t = attractT ?? elapsed;
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);

    // Subtle rally heat glow in center court
    const heat = Math.min(1, rally / 8);
    if (heat > 0.1) {
      const grad = ctx.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, 260);
      grad.addColorStop(0, `rgba(217, 155, 67, ${heat * 0.14})`);
      grad.addColorStop(1, 'rgba(217, 155, 67, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    // Court markings
    ctx.strokeStyle = 'rgba(34, 48, 66, 0.9)';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, W - 40, H - 40);
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, 72, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#263446';
    ctx.setLineDash([8, 10]);
    ctx.beginPath();
    ctx.moveTo(W / 2, 20);
    ctx.lineTo(W / 2, H - 20);
    ctx.stroke();
    ctx.setLineDash([]);

    // Scores & labels
    ctx.font = 'bold 46px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(230,234,239,0.22)';
    ctx.fillText(String(pScore), W / 2 - 96, 86);
    ctx.fillText(String(aScore), W / 2 + 96, 86);

    ctx.font = '11px monospace';
    ctx.fillStyle = MUTED;
    ctx.fillText('YOU · 1986', W / 2 - 96, 108);
    ctx.fillText('P2 · 2019', W / 2 + 96, 108);

    const speedMult = (Math.hypot(vx, vy) / 410).toFixed(1);
    ctx.fillStyle = heat > 0.4 ? AMBER_HI : TEAL;
    ctx.fillText(`RALLY ${rally} · ${speedMult}× SPD`, W / 2, H - 30);

    // Paddles
    const drawPy = attractT !== undefined ? H / 2 + Math.sin(t * 2.1) * 120 : py;
    const drawAy = attractT !== undefined ? H / 2 + Math.sin(t * 2.1 + 0.5) * 120 : ay;
    ctx.fillStyle = INK;
    ctx.fillRect(46, drawPy - 50, 12, 100);
    ctx.fillStyle = AMBER_HI;
    ctx.fillRect(55, drawPy - 44, 3, 88);

    ctx.fillStyle = TEAL;
    ctx.fillRect(W - 58, drawAy - 50, 12, 100);
    ctx.fillStyle = TEAL_HI;
    ctx.fillRect(W - 58, drawAy - 44, 3, 88);

    // Ball & phosphor trail
    if (attractT !== undefined) {
      const abx = W / 2 + Math.sin(t * 2.6) * 340;
      const aby = H / 2 + Math.cos(t * 3.7) * 140;
      ctx.fillStyle = AMBER_HI;
      ctx.beginPath();
      ctx.arc(abx, aby, 8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      for (let i = 0; i < trail.length; i++) {
        const tr = trail[i];
        const a = ((i + 1) / (trail.length + 1)) * 0.34;
        ctx.fillStyle = heat > 0.5 ? `rgba(244,207,139,${a})` : `rgba(158,224,216,${a})`;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, 4 + i * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = heat > 0.6 ? '#fff2cf' : AMBER_HI;
      ctx.beginPath();
      ctx.arc(bx, by, 8, 0, Math.PI * 2);
      ctx.fill();

      // Serve indicator arrow during brief pause
      if (serveDelay > 0) {
        ctx.strokeStyle = AMBER_HI;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx + serveDir * 14, by);
        ctx.lineTo(bx + serveDir * 36, by);
        ctx.stroke();
        ctx.font = 'bold 11px monospace';
        ctx.fillStyle = AMBER_HI;
        ctx.fillText('SERVE', W / 2, H / 2 - 22);
      }
    }

    juice.drawOverlay(ctx);
  };

  return {
    update(dt, input) {
      elapsed += dt;
      if (juice.tick(dt)) return;
      if (gameOver) return;

      prevPy = py;
      if (input.up) py -= 520 * dt;
      if (input.down) py += 520 * dt;
      if (input.mouseY !== null) py = input.mouseY;
      py = Math.max(72, Math.min(H - 72, py));
      const paddleVel = (py - prevPy) / Math.max(0.008, dt);

      // Balanced AI ("P2 · 2019")
      const target = vx > 0 ? by + Math.sin(elapsed * 2.2) * 18 : H / 2;
      const aiSpd = 325 + pScore * 16;
      if (ay < target - 10) ay += aiSpd * dt;
      if (ay > target + 10) ay -= aiSpd * dt;
      ay = Math.max(72, Math.min(H - 72, ay));

      if (serveDelay > 0) {
        serveDelay = Math.max(0, serveDelay - dt);
        return;
      }

      trail.push({ x: bx, y: by });
      if (trail.length > 8) trail.shift();

      vy += spin * dt;
      bx += vx * dt;
      by += vy * dt;

      if (by < 28) {
        by = 28;
        vy = Math.abs(vy);
        soundEngine.playArcadeBlip(300, 0.03);
        juice.spawnBurst(bx, 24, MUTED, 5, 90);
      }
      if (by > H - 28) {
        by = H - 28;
        vy = -Math.abs(vy);
        soundEngine.playArcadeBlip(300, 0.03);
        juice.spawnBurst(bx, H - 24, MUTED, 5, 90);
      }

      // Player paddle hit
      if (bx < 66 && bx > 42 && vx < 0 && Math.abs(by - py) < 58) {
        bx = 66;
        vx = Math.min(760, Math.abs(vx) * 1.07);
        const rel = (by - py) / 52;
        vy = rel * 360 + paddleVel * 0.14;
        spin = Math.max(-180, Math.min(180, paddleVel * 0.25));
        rally += 1;
        const pts = 18 + rally * 4;
        addScore(pts);
        soundEngine.playArcadeBlip(480 + rally * 28, 0.045);
        juice.spawnBurst(62, by, AMBER_HI, rally >= 5 ? 12 : 7, 160);
        if (rally >= 5) {
          juice.freeze(0.025);
          juice.spawnPopup(110, by - 14, `RALLY ×${rally}`, AMBER_HI);
        }
      }

      // AI paddle hit
      if (bx > W - 66 && bx < W - 42 && vx > 0 && Math.abs(by - ay) < 58) {
        bx = W - 66;
        vx = -Math.min(760, Math.abs(vx) * 1.06);
        vy = ((by - ay) / 52) * 350;
        spin *= 0.4;
        soundEngine.playArcadeBlip(390, 0.04);
        juice.spawnBurst(W - 62, by, TEAL_HI, 7, 150);
      }

      if (bx < 0) {
        aScore += 1;
        soundEngine.playError('Echo scored');
        juice.flash(RUST, 0.2);
        if (aScore >= 5) {
          gameOver = {
            title: 'ECHO WINS',
            subtitle: `Match ended ${pScore}–${aScore}. Score ${score}.`,
          };
        } else {
          resetServe(1);
        }
      }

      if (bx > W) {
        pScore += 1;
        addScore(110);
        soundEngine.playArcadeChord([440, 554.37, 659.25]);
        juice.flash(AMBER_HI, 0.14);
        juice.spawnPopup(W - 140, by, '+110 POINT', AMBER_HI, true);
        if (pScore >= 5) {
          gameOver = {
            title: 'PARADOX WON',
            subtitle: `You defeated Player 2 · ${pScore}–${aScore}. Score ${score}.`,
            won: true,
          };
        } else {
          resetServe(-1);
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

    // Board frame & faint dot grid
    ctx.fillStyle = '#090d14';
    ctx.fillRect(ox, oy, cols * cell, rows * cell);
    ctx.strokeStyle = '#243142';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(ox, oy, cols * cell, rows * cell);

    ctx.fillStyle = 'rgba(102, 114, 130, 0.14)';
    for (let r = 1; r < rows; r++) {
      for (let c = 1; c < cols; c++) {
        ctx.fillRect(ox + c * cell - 1, oy + r * cell - 1, 2, 2);
      }
    }

    // Standard pulsing era food node
    const fCol = eraColors[eraIdx];
    const fcx = ox + food.x * cell + cell / 2;
    const fcy = oy + food.y * cell + cell / 2;
    const pulse = 0.78 + 0.22 * Math.sin(t * 6);
    ctx.fillStyle = `rgba(217, 155, 67, ${0.2 * pulse})`;
    ctx.beginPath();
    ctx.arc(fcx, fcy, cell * 0.56, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = fCol;
    ctx.fillRect(ox + food.x * cell + 3, oy + food.y * cell + 3, cell - 6, cell - 6);
    ctx.fillStyle = BG;
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(eras[eraIdx].slice(2), fcx, fcy + 3);

    // Timed golden 86.6 bonus shard
    if (bonusShard && attractT === undefined) {
      const bcx = ox + bonusShard.x * cell + cell / 2;
      const bcy = oy + bonusShard.y * cell + cell / 2;
      const ratio = bonusShard.timer / bonusShard.max;
      ctx.strokeStyle = TEAL_HI;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bcx, bcy, cell * 0.62, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.stroke();
      ctx.save();
      ctx.translate(bcx, bcy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = AMBER_HI;
      ctx.fillRect(-7, -7, 14, 14);
      ctx.restore();
    }

    // Snake body with smooth fading phosphor tail
    const list =
      attractT !== undefined
        ? Array.from({ length: 8 }, (_, i) => ({
            x: 15 + Math.round(Math.cos(t * 1.4 - i * 0.35) * 7),
            y: 8 + Math.round(Math.sin(t * 2.1 - i * 0.35) * 4),
          }))
        : snake;

    list.forEach((s, i) => {
      const fade = Math.max(0.38, 1 - (i / Math.max(10, list.length)) * 0.6);
      const pad = i === 0 ? 1 : 2.5;
      ctx.fillStyle = i === 0 ? AMBER_HI : `rgba(158, 224, 216, ${fade})`;
      ctx.fillRect(ox + s.x * cell + pad, oy + s.y * cell + pad, cell - pad * 2, cell - pad * 2);
      if (i === 0) {
        // Directional head eyes
        ctx.fillStyle = BG;
        const hx = ox + s.x * cell + cell / 2;
        const hy = oy + s.y * cell + cell / 2;
        const ex = dir.x * 5;
        const ey = dir.y * 5;
        ctx.fillRect(hx + ex - 2 + dir.y * 4, hy + ey - 2 + dir.x * 4, 3, 3);
        ctx.fillRect(hx + ex - 2 - dir.y * 4, hy + ey - 2 - dir.x * 4, 3, 3);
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
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#050a0f');
    bgGrad.addColorStop(1, '#081219');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Floating frequency dust motes
    for (const d of dust) {
      const dx = (d.x + t * d.spd) % W;
      const dy = d.y + Math.sin(t * 0.8 + d.x * 0.02) * 14;
      ctx.fillStyle = 'rgba(158, 224, 216, 0.16)';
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

    // Dual-harmonic soothing oscilloscope waves
    const baseY = 232;
    ctx.strokeStyle = 'rgba(91, 164, 164, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = 60; x <= W - 60; x += 6) {
      const n = (x - 60) / (W - 120);
      const y = baseY + Math.sin(n * 14 + t * 1.4) * 26 + Math.cos(n * 7 - t * 0.9) * 12;
      if (x === 60) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.strokeStyle = inCore ? AMBER_HI : inBand ? TEAL_HI : 'rgba(91, 164, 164, 0.6)';
    ctx.lineWidth = inCore ? 2.6 : 2;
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

    // Ripple ring on lock-in
    if (ripple > 0 && attractT === undefined) {
      const rcx = 80 + drawTarget * (W - 160);
      ctx.strokeStyle = `rgba(244, 207, 139, ${(1 - ripple) * 0.7})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rcx, baseY, 18 + ripple * 170, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Whisper text
    ctx.textAlign = 'center';
    ctx.fillStyle = inCore ? AMBER_HI : INK;
    ctx.font = 'italic 19px Georgia, serif';
    ctx.fillText(whisper, W / 2, 114);

    // Tuning track bar
    const trackX = 80;
    const trackW = W - 160;
    const trackY = 368;
    ctx.fillStyle = '#0d151e';
    ctx.fillRect(trackX, trackY, trackW, 24);
    ctx.strokeStyle = '#253646';
    ctx.lineWidth = 1;
    ctx.strokeRect(trackX, trackY, trackW, 24);

    // Tick scale
    ctx.fillStyle = 'rgba(102, 114, 130, 0.35)';
    for (let i = 0; i <= 20; i++) {
      const tx = trackX + (trackW * i) / 20;
      ctx.fillRect(tx, trackY + 28, 1, i % 5 === 0 ? 8 : 4);
    }

    // Target outer band
    const bandW = trackW * 0.17;
    const bandX = trackX + drawTarget * trackW - bandW / 2;
    ctx.fillStyle = inBand ? 'rgba(91, 164, 164, 0.38)' : 'rgba(91, 164, 164, 0.2)';
    ctx.fillRect(bandX, trackY, bandW, 24);

    // Sweet-spot inner core (×2 LOCK)
    const coreW = trackW * 0.064;
    const coreX = trackX + drawTarget * trackW - coreW / 2;
    ctx.fillStyle = inCore ? 'rgba(244, 207, 139, 0.55)' : 'rgba(217, 155, 67, 0.25)';
    ctx.fillRect(coreX, trackY, coreW, 24);

    // Player tuning needle
    const nx = trackX + drawNeedle * trackW;
    ctx.fillStyle = inCore ? '#fff2cf' : AMBER_HI;
    ctx.fillRect(nx - 2.5, trackY - 14, 5, 52);

    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = inCore ? AMBER_HI : TEAL_HI;
    const freqLabel = (80 + drawNeedle * 13.2).toFixed(1);
    ctx.fillText(
      `${freqLabel} FM${inCore ? ' · ×2 CORE LOCK' : inBand ? ' · TUNING…' : ''}`,
      W / 2,
      trackY - 24
    );

    // Lock meter
    ctx.fillStyle = '#0d151e';
    ctx.fillRect(W / 2 - 150, 444, 300, 10);
    ctx.fillStyle = inCore ? AMBER_HI : TEAL_HI;
    ctx.fillRect(W / 2 - 150, 444, 300 * Math.max(0, Math.min(1, lock)), 10);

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
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);

    // Scrolling static starfield matrix
    ctx.font = '11px monospace';
    ctx.textAlign = 'center';
    for (const st of stars) {
      const sy = (st.y + t * st.spd) % (H - 60);
      ctx.fillStyle = 'rgba(102, 114, 130, 0.28)';
      ctx.fillText(st.char, st.x, sy + 24);
    }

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

    // Collectible ASCII power-up drops
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    for (const dr of drops) {
      ctx.fillStyle = dr.kind === 'RAPID' ? TEAL_HI : EMERALD;
      ctx.fillText(dr.kind === 'RAPID' ? '[+RAPID]' : '[+SHIELD]', dr.x, dr.y);
    }

    // Bolts
    ctx.fillStyle = rapidTimer > 0 ? TEAL_HI : AMBER_HI;
    ctx.font = 'bold 15px monospace';
    for (const b of bolts) {
      ctx.fillText('│', b.x, b.y);
      ctx.fillStyle = 'rgba(244, 207, 139, 0.28)';
      ctx.fillText(':', b.x, b.y + 12);
      ctx.fillStyle = rapidTimer > 0 ? TEAL_HI : AMBER_HI;
    }

    // Enemies
    const demoEnemies: Enemy[] =
      attractT !== undefined
        ? [
            { x: 260 + Math.sin(t) * 40, baseX: 260, y: 140, hp: 1, maxHp: 1, spd: 0, phase: 0, kind: 'static', hitFlash: 0 },
            { x: 480 + Math.cos(t * 1.4) * 60, baseX: 480, y: 195, hp: 2, maxHp: 2, spd: 0, phase: 0, kind: 'noise', hitFlash: 0 },
            { x: 700 + Math.sin(t * 1.8) * 50, baseX: 700, y: 150, hp: 1, maxHp: 1, spd: 0, phase: 0, kind: 'drift', hitFlash: 0 },
          ]
        : enemies;

    for (const en of demoEnemies) {
      ctx.font = en.kind === 'boss' ? 'bold 18px monospace' : 'bold 15px monospace';
      if (en.hitFlash > 0) {
        ctx.fillStyle = '#ffffff';
      } else if (en.kind === 'boss') {
        ctx.fillStyle = AMBER_HI;
      } else if (en.kind === 'drift') {
        ctx.fillStyle = TEAL_HI;
      } else if (en.kind === 'noise') {
        ctx.fillStyle = en.hp === 1 ? '#e89d6b' : AMBER;
      } else {
        ctx.fillStyle = RUST;
      }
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
      ctx.fillText(glyph, en.x, en.y);

      if (en.kind === 'boss') {
        const bw = 110;
        ctx.fillStyle = '#1b222c';
        ctx.fillRect(en.x - bw / 2, en.y - 26, bw, 6);
        ctx.fillStyle = RUST;
        ctx.fillRect(en.x - bw / 2, en.y - 26, bw * (en.hp / en.maxHp), 6);
      }
    }

    // Horizon line & ASCII relay dish turret
    ctx.strokeStyle = 'rgba(91, 164, 164, 0.25)';
    ctx.beginPath();
    ctx.moveTo(0, 508);
    ctx.lineTo(W, 508);
    ctx.stroke();

    const tx = attractT !== undefined ? W / 2 + Math.sin(t * 1.5) * 200 : turretX;
    if (muzzleFlash > 0 && attractT === undefined) {
      ctx.fillStyle = 'rgba(244, 207, 139, 0.65)';
      ctx.beginPath();
      ctx.arc(tx, 466, rapidTimer > 0 ? 18 : 11, 0, Math.PI * 2);
      ctx.fill();
    }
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
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);

    // Concentric radar backdrop rings
    ctx.strokeStyle = reverseMode
      ? 'rgba(158, 224, 216, 0.09)'
      : 'rgba(217, 155, 67, 0.065)';
    ctx.lineWidth = 1;
    for (let r = 70; r <= 340; r += 70) {
      ctx.beginPath();
      ctx.arc(W / 2, H / 2 + 12, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Center compass badge
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = reverseMode ? TEAL_HI : MUTED;
    ctx.fillText(reverseMode ? '⟲ REV' : '86.6', W / 2, H / 2 + 14);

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

    const demoLit = attractT !== undefined ? Math.floor(t * 1.4) % 4 : -1;

    glyphs.forEach((g, idx) => {
      const lit = attractT !== undefined ? demoLit === idx : activeFlash === idx && flashTimer > 0;
      const cardW = 310;
      const cardH = 132;
      ctx.fillStyle = lit ? (reverseMode ? '#0f2429' : '#21180b') : '#0b1017';
      ctx.fillRect(g.x - cardW / 2, g.y - cardH / 2, cardW, cardH);
      ctx.strokeStyle = lit ? g.color : '#222d3d';
      ctx.lineWidth = lit ? 3 : 1.5;
      ctx.strokeRect(g.x - cardW / 2, g.y - cardH / 2, cardW, cardH);

      if (lit) {
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(g.x - cardW / 2 + 4, g.y - cardH / 2 + 4, cardW - 8, 12);
      }

      ctx.fillStyle = lit ? g.color : '#47566a';
      ctx.font = 'bold 26px monospace';
      ctx.fillText(g.glyph, g.x, g.y - 16);

      ctx.fillStyle = lit ? '#ffffff' : INK;
      ctx.font = 'bold 22px monospace';
      ctx.fillText(g.label, g.x, g.y + 18);

      ctx.fillStyle = lit ? g.color : MUTED;
      ctx.font = '11px monospace';
      ctx.fillText(g.sub, g.x, g.y + 42);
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
  }
}
