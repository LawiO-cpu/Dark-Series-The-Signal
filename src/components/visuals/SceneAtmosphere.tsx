import { useEffect, useRef, type MutableRefObject } from 'react';
import type {
  AccessibilitySettings,
  PsychologicalEventKind,
  YearKey,
} from '../../types/game';
import {
  ERA_TREATMENTS,
  type EnvironmentProfile,
} from '../../data/environmentConfig';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  layer: number; // 0 = far, 1 = mid, 2 = near
}

interface Drip {
  x: number;
  startY: number;
  floorY: number;
  y: number;
  vy: number;
  wait: number;
  ripple: number;
}

interface GlassDrop {
  x: number;
  y: number;
  r: number;
  speed: number;
  wobble: number;
  trail: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

interface SteamPuff {
  originX: number;
  originY: number;
  x: number;
  y: number;
  r: number;
  alpha: number;
  speed: number;
  phase: number;
}

export interface ScenePropStates {
  lampDimmed?: boolean;
  tvActive?: boolean;
  radioHum?: boolean;
  windowWiped?: boolean;
  cabinetPeek?: boolean;
}

interface SceneAtmosphereProps {
  year: YearKey;
  flashlightOn: boolean;
  beam?: { x: number; y: number };
  beamRefExternal?: MutableRefObject<{ x: number; y: number }>;
  profile?: EnvironmentProfile;
  settings?: Pick<
    AccessibilitySettings,
    | 'graphicsPreset'
    | 'environmentalParticles'
    | 'lightningEffects'
    | 'reducedMotion'
    | 'glitchEffects'
  >;
  paused?: boolean;
  activeAnomaly?: PsychologicalEventKind | null;
  silhouetteDismissed?: boolean;
  propStates?: ScenePropStates;
  onThunderStrike?: () => void;
}

/**
 * Performant Canvas 2D + diegetic layered living environment system.
 * Designed specifically to complement (never obscure) the low-poly 3D SceneArt.
 */
export function SceneAtmosphere({
  year,
  flashlightOn,
  beam = { x: 50, y: 50 },
  beamRefExternal,
  profile,
  settings,
  paused = false,
  activeAnomaly = null,
  silhouetteDismissed = false,
  propStates,
  onThunderStrike,
}: SceneAtmosphereProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const beamRef = useRef(beam);
  const flashRef = useRef(flashlightOn);
  const pausedRef = useRef(paused);
  const anomalyRef = useRef<PsychologicalEventKind | null>(activeAnomaly);
  const silhouetteDismissedRef = useRef(silhouetteDismissed);
  const propStatesRef = useRef<ScenePropStates>(propStates ?? {});
  const thunderCbRef = useRef(onThunderStrike);

  useEffect(() => {
    beamRef.current = beam;
  }, [beam]);

  useEffect(() => {
    flashRef.current = flashlightOn;
  }, [flashlightOn]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    anomalyRef.current = activeAnomaly;
  }, [activeAnomaly]);

  useEffect(() => {
    silhouetteDismissedRef.current = silhouetteDismissed;
  }, [silhouetteDismissed]);

  useEffect(() => {
    propStatesRef.current = propStates ?? {};
  }, [propStates]);

  useEffect(() => {
    thunderCbRef.current = onThunderStrike;
  }, [onThunderStrike]);

  const preset = settings?.graphicsPreset ?? 'balanced';
  const particlesEnabled = settings?.environmentalParticles ?? true;
  const lightningEnabled = settings?.lightningEffects ?? true;
  const reducedProp = settings?.reducedMotion ?? false;
  const glitchEnabled = settings?.glitchEffects ?? true;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const isReduced = () =>
      reducedProp ||
      document.documentElement.dataset.reducedMotion === 'true' ||
      Boolean(mq?.matches);

    const densityScale = !particlesEnabled
      ? 0
      : preset === 'performance'
      ? 0.32
      : preset === 'cinematic'
      ? 1.35
      : 0.92;

    const eraKey = profile?.era ?? year;
    const eraTreat = ERA_TREATMENTS[eraKey];

    const rainIntensity = profile ? profile.rainIntensity : year === 1986 ? 0.65 : 0;
    const rainCount = Math.round(rainIntensity * 90 * densityScale);
    const dustCount = Math.round((profile?.dustDensity ?? 0.45) * 44 * densityScale);
    const fogDensity = profile?.fogDensity ?? 0.35;
    const fogSpeed = profile?.fogSpeed ?? 10;
    const fogRgb = profile?.fogColorRgb ?? eraTreat.fogRgb;
    const dustRgb = profile?.dustColorRgb ?? eraTreat.dustRgb;
    const rainRgb = eraTreat.rainRgb;
    const rainAngle = profile?.rainAngle ?? -0.22;

    const rainDrops: Particle[] = Array.from({ length: rainCount }, (_, i) => {
      const layer = i % 3;
      const speedMul = layer === 0 ? 0.65 : layer === 1 ? 0.95 : 1.32;
      return {
        x: ((i * 97 + 13) % 1000) / 1000,
        y: ((i * 53 + 29) % 1000) / 1000,
        vx: rainAngle * speedMul * 0.68,
        vy: (0.62 + (i % 5) * 0.1) * speedMul,
        size: layer === 0 ? 0.65 : layer === 1 ? 0.95 : 1.3,
        alpha: (layer === 0 ? 0.14 : layer === 1 ? 0.24 : 0.34) + (i % 3) * 0.04,
        phase: i * 0.7,
        layer,
      };
    });

    const dustMotes: Particle[] = Array.from({ length: dustCount }, (_, i) => ({
      x: ((i * 113 + 7) % 1000) / 1000,
      y: ((i * 67 + 41) % 1000) / 1000,
      vx: ((i % 7) - 3) * 0.0042,
      vy:
        eraKey === 1920
          ? -0.014 - (i % 3) * 0.007
          : eraKey === 1953
          ? 0.012 + (i % 3) * 0.005
          : ((i % 5) - 2) * 0.0045,
      size: 0.9 + (i % 4) * 0.55,
      alpha: 0.18 + (i % 4) * 0.09,
      phase: i * 1.15,
      layer: i % 2,
    }));

    // Floating dust motes revealed inside the brass flashlight cone
    const coneMotes: Particle[] = Array.from(
      { length: Math.round(38 * Math.max(0.4, densityScale)) },
      (_, i) => ({
        x: ((i * 131 + 17) % 1000) / 1000,
        y: ((i * 71 + 43) % 1000) / 1000,
        vx: ((i % 5) - 2) * 0.0055,
        vy: ((i % 3) - 1) * 0.0045,
        size: 0.9 + (i % 3) * 0.7,
        alpha: 0.36 + (i % 4) * 0.15,
        phase: i * 1.4,
        layer: 1,
      })
    );

    // Underground water drips
    const dripCount = Math.round((profile?.waterDrips ?? 0) * (preset === 'performance' ? 0.5 : 1));
    const drips: Drip[] = Array.from({ length: dripCount }, (_, i) => ({
      x: 0.14 + ((i * 0.19 + 0.07) % 0.76),
      startY: 0.05 + (i % 3) * 0.04,
      floorY: 0.8 + (i % 3) * 0.05,
      y: 0.05,
      vy: 0,
      wait: 0.8 + i * 1.15,
      ripple: 0,
    }));

    // Window rain condensation droplets
    const glassCount =
      profile?.windowCondensation && particlesEnabled
        ? preset === 'cinematic'
          ? 34
          : preset === 'balanced'
          ? 22
          : 10
        : 0;
    const glassDrops: GlassDrop[] = Array.from({ length: glassCount }, (_, i) => ({
      x: i % 2 === 0 ? 0.02 + ((i * 37) % 24) / 100 : 0.74 + ((i * 41) % 24) / 100,
      y: ((i * 61) % 92) / 100,
      r: 1.1 + (i % 3) * 0.75,
      speed: 0.006 + (i % 5) * 0.0045,
      wobble: i * 1.3,
      trail: 10 + (i % 4) * 9,
    }));

    // Steam plumes
    const steamCount =
      particlesEnabled && (profile?.steamPlumes ?? 0) > 0
        ? Math.round((profile?.steamPlumes ?? 0) * (preset === 'cinematic' ? 5 : 3))
        : 0;
    const steamPuffs: SteamPuff[] = Array.from({ length: steamCount }, (_, i) => {
      const originX = 0.18 + ((i % Math.max(1, profile?.steamPlumes ?? 1)) * 0.22);
      const originY = 0.78 + (i % 2) * 0.08;
      return {
        originX,
        originY,
        x: originX,
        y: originY - ((i * 0.13) % 0.42),
        r: 18 + (i % 4) * 11,
        alpha: 0.045 + (i % 3) * 0.018,
        speed: 0.048 + (i % 3) * 0.016,
        phase: i * 1.7,
      };
    });

    // Occasional electrical sparks
    const sparks: Spark[] = [];
    let nextSparkIn = 4.5 + Math.random() * 6;

    // Gentle non-strobing sheet lightning state
    let lightningAlpha = 0;
    let lightningBoltX = 0.68;
    let lightningCooldown = 9 + Math.random() * 9;

    let raf = 0;
    let last = performance.now();
    let cachedW = 0;
    let cachedH = 0;
    let inView = true;

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver((entries) => {
            const cr = entries[0]?.contentRect;
            if (cr && cr.width >= 2 && cr.height >= 2) {
              cachedW = Math.min(2048, Math.floor(cr.width));
              cachedH = Math.min(1280, Math.floor(cr.height));
            }
          })
        : null;
    ro?.observe(canvas);

    const clear = () => {
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    };

    const stop = () => {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    let cachedVigGrad: CanvasGradient | null = null;
    let cachedVigKey = '';

    const frame = (now: number) => {
      raf = 0;
      if (document.hidden || !inView || isReduced()) {
        if (isReduced()) clear();
        return;
      }

      const dt = pausedRef.current ? 0 : Math.min(0.05, (now - last) / 1000);
      last = now;

      if (cachedW < 2 || cachedH < 2) {
        const rect = canvas.getBoundingClientRect();
        cachedW = Math.min(2048, Math.max(0, Math.floor(rect.width)));
        cachedH = Math.min(1280, Math.max(0, Math.floor(rect.height)));
      }
      const w = cachedW;
      const h = cachedH;
      if (w < 2 || h < 2) return;
      const dpr = Math.min(window.devicePixelRatio || 1, preset === 'cinematic' ? 1.85 : 1.5);
      const targetW = Math.min(2560, Math.max(2, Math.floor(w * dpr)));
      const targetH = Math.min(1440, Math.max(2, Math.floor(h * dpr)));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      if (canvas.width <= 0 || canvas.height <= 0) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const t = now * 0.001;
      const anom = anomalyRef.current;
      const props = propStatesRef.current;

      // 1. Era-aware ambient lamp tint / dim toggle + tungsten filament decay halo
      if (props.lampDimmed || anom === 'lamp_dim') {
        const dimStrength = anom === 'lamp_dim' ? 0.32 + Math.sin(t * 2.1) * 0.04 : 0.28;
        ctx.fillStyle = `rgba(4, 7, 12, ${dimStrength})`;
        ctx.fillRect(0, 0, w, h);
        if (anom === 'lamp_dim') {
          const haloAlpha = 0.09 + 0.05 * Math.sin(t * 1.9);
          const lg = ctx.createRadialGradient(w * 0.5, h * 0.24, 6, w * 0.5, h * 0.24, w * 0.28);
          lg.addColorStop(0, `rgba(217, 155, 67, ${haloAlpha})`);
          lg.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = lg;
          ctx.fillRect(0, 0, w, h * 0.65);
        }
      }

      // 2. Volumetric angular light shafts (matches low-poly aesthetic)
      if (profile?.volumetricShafts && preset !== 'performance') {
        const drift = Math.sin(t * 0.28) * w * 0.025;
        ctx.save();
        for (let s = 0; s < 2; s++) {
          const sx = w * (s === 0 ? 0.24 : 0.68) + drift * (s === 0 ? 1 : -0.7);
          const grad = ctx.createLinearGradient(sx, 0, sx + w * 0.09, h * 0.85);
          grad.addColorStop(0, `rgba(${profile.shaftColorRgba})`);
          grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(sx - w * 0.045, 0);
          ctx.lineTo(sx + w * 0.055, 0);
          ctx.lineTo(sx + w * 0.2, h * 0.88);
          ctx.lineTo(sx - w * 0.02, h * 0.88);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // 3. Location-specific lighting pulses (non-strobing)
      if (profile?.candleFlicker) {
        const warmth = 0.045 + Math.sin(t * 3.2) * 0.012 + Math.sin(t * 7.7) * 0.008;
        const cg = ctx.createRadialGradient(w * 0.5, h * 0.62, 12, w * 0.5, h * 0.62, w * 0.52);
        cg.addColorStop(0, `rgba(242, 180, 88, ${warmth})`);
        cg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = cg;
        ctx.fillRect(0, 0, w, h);
      }

      if (profile?.fluorescentFlicker && !props.lampDimmed) {
        const dip = Math.sin(t * 1.4) * Math.sin(t * 11.3);
        if (dip > 0.89) {
          ctx.fillStyle = 'rgba(182, 232, 230, 0.045)';
          ctx.fillRect(0, 0, w, h * 0.45);
        } else {
          const fg = ctx.createLinearGradient(0, 0, 0, h * 0.34);
          fg.addColorStop(0, 'rgba(162, 214, 216, 0.055)');
          fg.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = fg;
          ctx.fillRect(0, 0, w, h * 0.34);
        }
      }

      if (profile?.hazardBeacon) {
        const pulse = Math.pow(0.5 + 0.5 * Math.sin(t * 1.9), 3) * 0.14;
        const bx = w * 0.82;
        const by = h * 0.18;
        const bg = ctx.createRadialGradient(bx, by, 2, bx, by, w * 0.22);
        bg.addColorStop(0, `rgba(226, 116, 99, ${pulse})`);
        bg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = bg;
        ctx.fillRect(bx - w * 0.24, 0, w * 0.48, h * 0.6);
      }

      if (profile?.arcadeGlow) {
        const pulseA = 0.055 + 0.025 * Math.sin(t * 1.2);
        const pulseB = 0.05 + 0.025 * Math.cos(t * 0.95);
        const ag1 = ctx.createRadialGradient(w * 0.22, h * 0.55, 8, w * 0.22, h * 0.55, w * 0.35);
        ag1.addColorStop(0, `rgba(232, 172, 78, ${pulseA})`);
        ag1.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = ag1;
        ctx.fillRect(0, 0, w, h);

        const ag2 = ctx.createRadialGradient(w * 0.78, h * 0.5, 8, w * 0.78, h * 0.5, w * 0.34);
        ag2.addColorStop(0, `rgba(112, 199, 196, ${pulseB})`);
        ag2.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = ag2;
        ctx.fillRect(0, 0, w, h);
      }

      // 4. Spatial anomaly low-poly concentric rings + crystalline era fracture seams
      if (profile?.spatialAnomalyRings || anom === 'era_bleed_2052') {
        const cx = w * 0.5;
        const cy = h * 0.48;
        ctx.save();
        for (let r = 0; r < 3; r++) {
          const prog = ((t * 0.16 + r * 0.33) % 1);
          const rad = Math.min(w, h) * (0.1 + prog * 0.36);
          const a = Math.sin(prog * Math.PI) * (anom === 'era_bleed_2052' ? 0.22 : 0.09);
          ctx.strokeStyle =
            anom === 'era_bleed_2052'
              ? `rgba(226, 116, 99, ${a})`
              : eraKey === 1920
              ? `rgba(234, 184, 103, ${a})`
              : `rgba(112, 199, 196, ${a})`;
          ctx.lineWidth = anom === 'era_bleed_2052' ? 1.25 : 1;
          ctx.beginPath();
          const sides = 8;
          for (let k = 0; k <= sides; k++) {
            const ang = (k / sides) * Math.PI * 2 + t * 0.08 * (r % 2 === 0 ? 1 : -1);
            const px = cx + Math.cos(ang) * rad;
            const py = cy + Math.sin(ang) * rad * 0.62;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        if (anom === 'era_bleed_2052') {
          const seamAlpha = 0.24 + 0.1 * Math.sin(t * 2.2);
          ctx.strokeStyle = `rgba(234, 184, 103, ${seamAlpha})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(w * 0.34, h * 0.14);
          ctx.lineTo(w * 0.43, h * 0.36);
          ctx.lineTo(w * 0.39, h * 0.54);
          ctx.lineTo(w * 0.49, h * 0.78);
          ctx.stroke();
          ctx.strokeStyle = `rgba(226, 116, 99, ${seamAlpha * 0.85})`;
          ctx.beginPath();
          ctx.moveTo(w * 0.66, h * 0.18);
          ctx.lineTo(w * 0.57, h * 0.41);
          ctx.lineTo(w * 0.61, h * 0.62);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 4b. Cross-decade / Voice Echo dual sine carrier trace
      if (anom === 'radio_cross_decade' || anom === 'voice_echo') {
        ctx.save();
        const bands = [
          { y: h * 0.27, color: '234, 184, 103', phase: 0, amp: 8 },
          { y: h * 0.31, color: '112, 199, 196', phase: 1.7, amp: 6 },
        ];
        for (const b of bands) {
          ctx.strokeStyle = `rgba(${b.color}, 0.26)`;
          ctx.lineWidth = 1.15;
          ctx.beginPath();
          const steps = 36;
          for (let i = 0; i <= steps; i++) {
            const x = (i / steps) * w;
            const env = Math.sin((i / steps) * Math.PI);
            const y = b.y + Math.sin(i * 0.45 - t * 2.4 + b.phase) * b.amp * env;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      // 5. Spinning subtle mechanical silhouettes (vent / turbine / coil)
      if (profile?.spinningMachinery && profile.spinningMachinery !== 'none' && preset !== 'performance') {
        ctx.save();
        if (profile.spinningMachinery === 'vent') {
          const vx = w * 0.13;
          const vy = h * 0.19;
          const vr = Math.min(w, h) * 0.055;
          ctx.translate(vx, vy);
          ctx.strokeStyle = 'rgba(130, 176, 180, 0.18)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(0, 0, vr, 0, Math.PI * 2);
          ctx.stroke();
          ctx.rotate(t * 1.15);
          ctx.fillStyle = 'rgba(112, 199, 196, 0.12)';
          for (let b = 0; b < 4; b++) {
            ctx.rotate(Math.PI / 2);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(vr * 0.85, -vr * 0.22);
            ctx.lineTo(vr * 0.85, vr * 0.12);
            ctx.closePath();
            ctx.fill();
          }
        } else if (profile.spinningMachinery === 'turbine') {
          const tx = w * 0.86;
          const ty = h * 0.3;
          const tr = Math.min(w, h) * 0.068;
          ctx.translate(tx, ty);
          ctx.strokeStyle = 'rgba(232, 172, 78, 0.18)';
          ctx.lineWidth = 1.2;
          ctx.rotate(t * 0.65);
          for (let b = 0; b < 6; b++) {
            ctx.rotate(Math.PI / 3);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(tr, 0);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.arc(0, 0, tr * 0.72, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 6. Diegetic low-poly animated wall clock (shows impossible time on anomaly!)
      if (profile?.diegeticClock && profile.clockPosition) {
        const cx = w * profile.clockPosition.x;
        const cy = h * profile.clockPosition.y;
        const r = Math.max(12, Math.min(18, Math.min(w, h) * 0.048));
        ctx.save();
        ctx.translate(cx, cy);
        ctx.fillStyle = 'rgba(7, 10, 15, 0.58)';
        ctx.strokeStyle =
          anom === 'clock_impossible'
            ? 'rgba(226, 116, 99, 0.68)'
            : 'rgba(232, 172, 78, 0.36)';
        ctx.lineWidth = 1.2;
        // Octagonal low-poly bezel
        ctx.beginPath();
        for (let k = 0; k <= 8; k++) {
          const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.fill();
        ctx.stroke();

        // Hands (canonical 02:12 anchor or anomalous backward spin)
        const secAngle =
          anom === 'clock_impossible'
            ? -t * 3.8
            : (Math.floor(t) / 60) * Math.PI * 2 - Math.PI / 2;
        const minAngle =
          anom === 'clock_impossible'
            ? t * 0.9
            : (12 / 60) * Math.PI * 2 - Math.PI / 2;
        const hourAngle = (2.2 / 12) * Math.PI * 2 - Math.PI / 2;

        ctx.strokeStyle = 'rgba(241, 245, 249, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(hourAngle) * r * 0.48, Math.sin(hourAngle) * r * 0.48);
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(minAngle) * r * 0.68, Math.sin(minAngle) * r * 0.68);
        ctx.stroke();

        ctx.strokeStyle =
          anom === 'clock_impossible'
            ? 'rgba(226, 116, 99, 0.95)'
            : 'rgba(232, 172, 78, 0.85)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(secAngle) * r * 0.74, Math.sin(secAngle) * r * 0.74);
        ctx.stroke();

        if (anom === 'clock_impossible') {
          const pulse = 0.5 + 0.5 * Math.sin(t * 2.0);
          ctx.strokeStyle = `rgba(234, 184, 103, ${0.28 + pulse * 0.25})`;
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          for (let k = 0; k <= 8; k++) {
            const a = (k / 8) * Math.PI * 2 + t * 0.25;
            const px = Math.cos(a) * (r + 5);
            const py = Math.sin(a) * (r + 5);
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();

          ctx.font = '600 9px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = `rgba(255, 198, 186, ${0.42 + pulse * 0.5})`;
          ctx.fillText(pulse > 0.45 ? '33:33' : '02:12', 0, r + 13);
        }
        ctx.restore();
      }

      // 7. Distant eerie silhouette during `silhouette_vanish` psychological event (Fresnel rim + ground mist)
      if (anom === 'silhouette_vanish' && !silhouetteDismissedRef.current) {
        const sx = w * 0.62;
        const sy = h * 0.69;
        const sh = h * 0.23;
        const fade = 0.36 + 0.09 * Math.sin(t * 1.8);
        ctx.save();
        // Ground mist halo
        const aura = ctx.createRadialGradient(sx, sy - sh * 0.35, 4, sx, sy - sh * 0.35, sh * 0.62);
        aura.addColorStop(0, `rgba(112, 199, 196, ${fade * 0.28})`);
        aura.addColorStop(1, 'rgba(6, 10, 15, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.ellipse(sx, sy - sh * 0.2, sh * 0.48, sh * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(6, 10, 15, ${Math.min(0.75, fade + 0.22)})`;
        ctx.strokeStyle = `rgba(112, 199, 196, ${fade * 0.65})`;
        ctx.lineWidth = 1;
        // Faceted coat & shoulder lapels
        ctx.beginPath();
        ctx.moveTo(sx - sh * 0.18, sy);
        ctx.lineTo(sx - sh * 0.14, sy - sh * 0.58);
        ctx.lineTo(sx - sh * 0.1, sy - sh * 0.72);
        ctx.lineTo(sx - sh * 0.04, sy - sh * 0.77);
        ctx.lineTo(sx + sh * 0.04, sy - sh * 0.77);
        ctx.lineTo(sx + sh * 0.1, sy - sh * 0.72);
        ctx.lineTo(sx + sh * 0.14, sy - sh * 0.58);
        ctx.lineTo(sx + sh * 0.18, sy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(sx, sy - sh * 0.87, sh * 0.095, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Subtle atmospheric eye-level gleam
        ctx.fillStyle = `rgba(234, 184, 103, ${fade * 0.7})`;
        ctx.fillRect(sx - sh * 0.032, sy - sh * 0.88, 1.8, 1.4);
        ctx.fillRect(sx + sh * 0.014, sy - sh * 0.88, 1.8, 1.4);
        ctx.restore();
      }

      // 8. Wind-driven low-poly pine branch sway (forest) or soft curtain sway (residential)
      if (profile?.branchSway) {
        const swayL = Math.sin(t * 0.85) * 9 + Math.sin(t * 2.1) * 2.5;
        const swayR = Math.cos(t * 0.78 + 0.8) * 9 + Math.sin(t * 1.9) * 2;
        ctx.save();
        ctx.fillStyle = 'rgba(6, 10, 14, 0.42)';
        // Left faceted pine bough silhouette
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(w * 0.15 + swayL, h * 0.09);
        ctx.lineTo(w * 0.09 + swayL * 0.6, h * 0.14);
        ctx.lineTo(w * 0.18 + swayL * 1.15, h * 0.23);
        ctx.lineTo(w * 0.06 + swayL * 0.5, h * 0.27);
        ctx.lineTo(0, h * 0.34);
        ctx.closePath();
        ctx.fill();

        // Right faceted pine bough silhouette
        ctx.beginPath();
        ctx.moveTo(w, 0);
        ctx.lineTo(w * 0.86 + swayR, h * 0.08);
        ctx.lineTo(w * 0.91 + swayR * 0.6, h * 0.15);
        ctx.lineTo(w * 0.83 + swayR * 1.1, h * 0.24);
        ctx.lineTo(w * 0.94 + swayR * 0.5, h * 0.3);
        ctx.lineTo(w, h * 0.36);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      if (profile?.curtainSway) {
        const billow = Math.sin(t * 0.7) * 8;
        ctx.save();
        const cg = ctx.createLinearGradient(w * 0.86, 0, w, 0);
        cg.addColorStop(0, 'rgba(20, 26, 36, 0)');
        cg.addColorStop(1, 'rgba(180, 198, 218, 0.08)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.moveTo(w, 0);
        ctx.lineTo(w * 0.9, 0);
        ctx.quadraticCurveTo(w * 0.87 + billow, h * 0.42, w * 0.92 + billow * 0.5, h * 0.85);
        ctx.lineTo(w, h * 0.85);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 9. Multi-band drifting ground fog & low mist
      if (fogDensity > 0.05) {
        const layers = preset === 'performance' ? 1 : preset === 'cinematic' ? 3 : 2;
        for (let l = 0; l < layers; l++) {
          const dir = l % 2 === 0 ? 1 : -1;
          const span = w * 1.7;
          const raw = ((t * fogSpeed * (0.65 + l * 0.35) * dir + l * 420) % span + span) % span;
          const mx = raw - w * 0.35;
          const my = h * (0.76 + l * 0.07);
          const alpha = fogDensity * (l === 0 ? 0.085 : 0.06);
          const mg = ctx.createRadialGradient(mx, my, 12, mx, my, w * (0.42 + l * 0.1));
          mg.addColorStop(0, `rgba(${fogRgb}, ${alpha})`);
          mg.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = mg;
          ctx.fillRect(0, h * 0.38, w, h * 0.62);
        }
      }

      // 10. Rising industrial steam plumes
      for (let i = 0; i < steamPuffs.length; i++) {
        const s = steamPuffs[i];
        s.y -= s.speed * dt;
        s.x = s.originX + Math.sin(t * 0.9 + s.phase) * 0.025;
        const heightProg = Math.max(0, Math.min(1, (s.originY - s.y) / 0.45));
        if (heightProg >= 1) {
          s.y = s.originY;
        }
        const px = s.x * w;
        const py = s.y * h;
        const pr = s.r * (0.75 + heightProg * 1.45);
        const pa = s.alpha * Math.sin(heightProg * Math.PI);
        if (pa > 0.002) {
          const sg = ctx.createRadialGradient(px, py, 2, px, py, pr);
          sg.addColorStop(0, `rgba(218, 228, 236, ${pa})`);
          sg.addColorStop(1, 'rgba(218, 228, 236, 0)');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(px, py, pr, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 11. Realistic layered rainfall + faint horizon splash rings
      if (rainDrops.length > 0) {
        for (let i = 0; i < rainDrops.length; i++) {
          const p = rainDrops[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.y > 1.04) {
            p.y = -0.04;
            p.x = (p.x + 0.37) % 1;
          }
          if (p.x < -0.05) p.x = 1.05;
          if (p.x > 1.05) p.x = -0.05;

          const px = p.x * w;
          const py = p.y * h;
          const len = p.layer === 0 ? 10 : p.layer === 1 ? 15 : 22;
          ctx.strokeStyle = `rgba(${rainRgb}, ${p.alpha})`;
          ctx.lineWidth = p.size;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + rainAngle * len, py + len);
          ctx.stroke();

          if (p.layer === 2 && py > h * 0.84 && py < h * 0.87 && preset !== 'performance') {
            ctx.strokeStyle = `rgba(${rainRgb}, 0.16)`;
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.ellipse(px, h * 0.88, 4.5, 1.4, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }

      // 12. Dripping water drops + puddle ripples (underground bunkers / caves)
      for (let i = 0; i < drips.length; i++) {
        const d = drips[i];
        if (d.wait > 0) {
          d.wait -= dt;
        } else {
          d.vy += 1.45 * dt;
          d.y += d.vy * dt;
          if (d.y >= d.floorY) {
            d.y = d.startY;
            d.vy = 0;
            d.wait = 1.9 + ((i * 1.37 + t) % 2.8);
            d.ripple = 1;
          } else {
            const dx = d.x * w;
            const dy = d.y * h;
            ctx.strokeStyle = 'rgba(182, 224, 232, 0.48)';
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.moveTo(dx, dy - 6);
            ctx.lineTo(dx, dy);
            ctx.stroke();
          }
        }
        if (d.ripple > 0) {
          d.ripple = Math.max(0, d.ripple - dt * 1.45);
          const prog = 1 - d.ripple;
          ctx.strokeStyle = `rgba(164, 214, 222, ${d.ripple * 0.34})`;
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.ellipse(d.x * w, d.floorY * h, 3 + prog * 14, 1 + prog * 3.8, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // 13. Subtle electrical sparks (power plant / bunker / cave / 2052 bleed)
      if ((profile?.electricalSparks || anom === 'era_bleed_2052') && particlesEnabled && preset !== 'performance') {
        nextSparkIn -= dt;
        if (nextSparkIn <= 0) {
          nextSparkIn = anom === 'era_bleed_2052' ? 1.8 + Math.random() * 2 : 6.5 + Math.random() * 8;
          const ox = (0.18 + Math.random() * 0.64) * w;
          const oy = (0.16 + Math.random() * 0.34) * h;
          for (let s = 0; s < 6; s++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 28 + Math.random() * 68;
            sparks.push({
              x: ox,
              y: oy,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 14,
              life: 0.25 + Math.random() * 0.3,
              maxLife: 0.55,
            });
          }
        }
        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          sp.vy += 190 * dt;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.life -= dt;
          if (sp.life <= 0) {
            sparks.splice(i, 1);
            continue;
          }
          const a = Math.max(0, sp.life / sp.maxLife);
          ctx.strokeStyle = `rgba(255, 226, 152, ${a * 0.85})`;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(sp.x, sp.y);
          ctx.lineTo(sp.x - sp.vx * 0.035, sp.y - sp.vy * 0.035);
          ctx.stroke();
        }
      }

      // 14. Ambient illuminated dust motes
      for (let i = 0; i < dustMotes.length; i++) {
        const m = dustMotes[i];
        m.x = (m.x + m.vx * dt + Math.sin(t * 0.7 + m.phase) * 0.002 * dt + 1) % 1;
        m.y = (m.y + m.vy * dt + 1) % 1;
        const glow = 0.45 + 0.55 * Math.sin(t * 2.1 + m.phase);
        const mx = m.x * w;
        const my = m.y * h;
        ctx.fillStyle = `rgba(${dustRgb}, ${m.alpha * glow * 0.78})`;
        if (eraKey === 2019) {
          ctx.fillRect(mx, my, m.size, m.size);
        } else {
          ctx.beginPath();
          ctx.arc(mx, my, m.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 15. Window edge rain droplets & condensation (reduced if player wiped window!)
      if (glassDrops.length > 0) {
        const wipeMul = props.windowWiped ? 0.26 : 1;
        for (let i = 0; i < glassDrops.length; i++) {
          const g = glassDrops[i];
          g.y += g.speed * dt * (0.4 + 0.6 * Math.abs(Math.sin(t * 0.6 + g.wobble)));
          if (g.y > 1.03) g.y = -0.03;
          const gx = g.x * w + Math.sin(g.y * 18 + g.wobble) * 1.4;
          const gy = g.y * h;
          ctx.strokeStyle = `rgba(202, 220, 236, ${0.09 * wipeMul})`;
          ctx.lineWidth = g.r * 0.7;
          ctx.beginPath();
          ctx.moveTo(gx, gy - g.trail);
          ctx.lineTo(gx, gy);
          ctx.stroke();

          ctx.fillStyle = `rgba(220, 235, 248, ${0.22 * wipeMul})`;
          ctx.beginPath();
          ctx.arc(gx, gy, g.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 16. Malfunctioning TV / CRT static glow box (interactive toggle or `tv_ghost` anomaly)
      if ((props.tvActive || anom === 'tv_ghost') && glitchEnabled) {
        const bx = w * 0.74;
        const by = h * 0.56;
        const bw = Math.min(82, w * 0.11);
        const bh = bw * 0.72;
        const glow = ctx.createRadialGradient(bx + bw * 0.5, by + bh * 0.5, 4, bx + bw * 0.5, by + bh * 0.5, bw * 1.4);
        glow.addColorStop(0, anom === 'tv_ghost' ? 'rgba(132, 217, 213, 0.22)' : 'rgba(186, 220, 230, 0.16)');
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(bx - bw, by - bh, bw * 3, bh * 3);

        ctx.fillStyle = 'rgba(12, 18, 24, 0.68)';
        ctx.fillRect(bx, by, bw, bh);
        const scanY = by + ((t * 48) % bh);
        ctx.fillStyle = 'rgba(198, 236, 238, 0.24)';
        ctx.fillRect(bx + 2, scanY, bw - 4, 2);
        for (let k = 0; k < 22; k++) {
          const sx = bx + 2 + ((k * 19 + Math.floor(t * 60) * 7) % Math.max(4, bw - 4));
          const sy = by + 2 + ((k * 13 + Math.floor(t * 45) * 11) % Math.max(4, bh - 4));
          ctx.fillStyle = `rgba(218, 240, 244, ${0.2 + (k % 3) * 0.15})`;
          ctx.fillRect(sx, sy, 2, 1.5);
        }
        ctx.strokeStyle = 'rgba(112, 199, 196, 0.45)';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, by, bw, bh);
      }

      // 17. Occasional restrained sheet lightning (capped soft alpha — NO harsh strobing!)
      if (profile?.thunderEnabled && lightningEnabled && !pausedRef.current) {
        lightningCooldown -= dt;
        if (lightningCooldown <= 0 && Math.random() < profile.thunderChancePerSec * dt * 12) {
          lightningAlpha = 0.24; // restrained soft sky illumination
          lightningBoltX = 0.22 + Math.random() * 0.56;
          lightningCooldown = 14 + Math.random() * 16;
          thunderCbRef.current?.();
        }
      }
      if (lightningAlpha > 0.004) {
        const lg = ctx.createRadialGradient(
          w * lightningBoltX,
          h * 0.08,
          6,
          w * lightningBoltX,
          h * 0.25,
          w * 0.62
        );
        lg.addColorStop(0, `rgba(212, 232, 250, ${lightningAlpha})`);
        lg.addColorStop(1, 'rgba(170, 200, 230, 0)');
        ctx.fillStyle = lg;
        ctx.fillRect(0, 0, w, h * 0.72);
        lightningAlpha = Math.max(0, lightningAlpha - dt * 0.72);
      }

      // 18. Golden dust motes illuminated inside the brass flashlight spotlight
      if (flashRef.current) {
        const activeBeam = (beamRefExternal ?? beamRef).current;
        const bx = (activeBeam.x / 100) * w;
        const by = (activeBeam.y / 100) * h;
        const radius = 165;
        for (let i = 0; i < coneMotes.length; i++) {
          const m = coneMotes[i];
          m.x = (m.x + m.vx * dt + 1) % 1;
          m.y = (m.y + m.vy * dt + 1) % 1;
          const mx = m.x * w;
          const my = m.y * h;
          const dist = Math.hypot(mx - bx, my - by);
          if (dist < radius) {
            const falloff = 1 - dist / radius;
            const twinkle = 0.5 + 0.5 * Math.sin(t * 3.1 + m.phase);
            ctx.fillStyle = `rgba(247, 223, 173, ${falloff * m.alpha * twinkle * 0.88})`;
            ctx.beginPath();
            ctx.arc(mx, my, m.size * (0.7 + falloff * 0.5), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // 19. Subtle era vignette frame (cached gradient — rebuilt only on resize or tint change)
      const vigTint = anom === 'era_bleed_2052' ? ERA_TREATMENTS[2052].vignetteTint : eraTreat.vignetteTint;
      const vigKey = `${w}x${h}:${vigTint}`;
      if (!cachedVigGrad || cachedVigKey !== vigKey) {
        cachedVigGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.28, w * 0.5, h * 0.5, Math.max(w, h) * 0.74);
        cachedVigGrad.addColorStop(0, 'rgba(0,0,0,0)');
        cachedVigGrad.addColorStop(1, vigTint);
        cachedVigKey = vigKey;
      }
      ctx.fillStyle = cachedVigGrad;
      ctx.fillRect(0, 0, w, h);

      raf = requestAnimationFrame(frame);
    };

    const sync = () => {
      if (isReduced()) {
        stop();
        clear();
      } else if (document.hidden || !inView) {
        stop();
      } else if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const next = entries[0]?.isIntersecting ?? true;
              if (next !== inView) {
                inView = next;
                sync();
              }
            },
            { rootMargin: '60px' }
          )
        : null;
    io?.observe(canvas);

    const mo = new MutationObserver(sync);
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-reduced-motion', 'data-graphics-preset'],
    });
    document.addEventListener('visibilitychange', sync);
    mq?.addEventListener?.('change', sync);
    sync();

    return () => {
      stop();
      io?.disconnect();
      ro?.disconnect();
      mo.disconnect();
      document.removeEventListener('visibilitychange', sync);
      mq?.removeEventListener?.('change', sync);
    };
  }, [year, profile, preset, particlesEnabled, lightningEnabled, reducedProp, glitchEnabled, beamRefExternal]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
