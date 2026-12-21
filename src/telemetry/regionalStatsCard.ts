import { geoGraticule10, geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import countriesAtlas from 'world-atlas/countries-110m.json';
import { TIMEZONE_GEO_HUBS, getCountryName } from '../data/geoHubs';
import { SHARE_FORMATS, type ShareFormatId, type ShareFormatSpec } from '../logic/shareStudioEngine';

export type RegionalCardFormatId =
  | 'square_1080'
  | 'portrait_1080x1350'
  | 'story_1080x1920'
  | 'landscape_1200x675';

export type RegionalCardGroupBy = 'countries' | 'regions' | 'macroRegions' | 'cities';
export type RegionalCardValueMode = 'percent' | 'counts';
export type RegionalCardLayout = 'map_plus_bars' | 'dispatch_only';

export interface RegionalCardPin {
  label: string;
  countryCode: string;
  lat: number;
  lng: number;
  weight: number;
  isLive?: boolean;
}

export interface RegionalCardSourceData {
  variant: 'owner' | 'community';
  windowLabel: string;
  countries: Record<string, number>;
  regions: Record<string, number>;
  cities: Record<string, number>;
  macroRegions: Record<string, number>;
  totalSignalsOverride?: number;
  countriesCountOverride?: number;
  hubsCountOverride?: number;
  liveCount?: number;
  pins?: RegionalCardPin[];
  shareUrl?: string;
}

export interface RegionalCardRow {
  label: string;
  count: number;
  pct: number;
  isOther?: boolean;
}

export interface RegionalCardViewModel {
  variant: 'owner' | 'community';
  title: string;
  subtitle: string;
  windowLabel: string;
  groupBy: RegionalCardGroupBy;
  groupLabel: string;
  valueMode: RegionalCardValueMode;
  layout: RegionalCardLayout;
  rows: RegionalCardRow[];
  totalSignals: number;
  countriesReached: number;
  hubsActive: number;
  liveCount: number;
  pins: RegionalCardPin[];
  footerNote: string;
  shareUrl: string;
}

export const REGIONAL_CARD_FORMATS: ShareFormatSpec[] = SHARE_FORMATS.filter((f) =>
  (
    [
      'square_1080',
      'portrait_1080x1350',
      'story_1080x1920',
      'landscape_1200x675',
    ] as ShareFormatId[]
  ).includes(f.id),
);

export function getRegionalCardFormat(id: RegionalCardFormatId): ShareFormatSpec {
  return REGIONAL_CARD_FORMATS.find((f) => f.id === id) ?? REGIONAL_CARD_FORMATS[0];
}

const GROUP_LABELS: Record<RegionalCardGroupBy, string> = {
  countries: 'Top Countries',
  regions: 'Top Regions',
  macroRegions: 'Macro-Regions',
  cities: 'Top City Relays',
};

const COUNTRY_NAME_TO_COORDS = (() => {
  const byName = new Map<string, { lat: number; lng: number; code: string }>();
  const byCity = new Map<string, { lat: number; lng: number; code: string }>();
  for (const hub of Object.values(TIMEZONE_GEO_HUBS)) {
    const cn = (hub.countryName || '').trim().toLowerCase();
    const ct = (hub.city || '').trim().toLowerCase();
    if (cn && !byName.has(cn)) {
      byName.set(cn, { lat: hub.lat, lng: hub.lng, code: hub.countryCode });
    }
    if (ct && !byCity.has(ct)) {
      byCity.set(ct, { lat: hub.lat, lng: hub.lng, code: hub.countryCode });
    }
  }
  return { byName, byCity };
})();

/**
 * Derive coarse radar map pins from Owner Console country/city maps when explicit
 * GlobalRelayNode pins are not already provided.
 */
export function resolvePinsFromGeoMaps(
  cities: Record<string, number>,
  countries: Record<string, number>,
  maxPins = 28,
): RegionalCardPin[] {
  const pins: RegionalCardPin[] = [];
  const usedKeys = new Set<string>();

  const cityEntries = Object.entries(cities)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1]);

  for (const [rawCity, count] of cityEntries) {
    if (pins.length >= maxPins) break;
    const cityPart = rawCity.split(',')[0]?.trim() || rawCity.trim();
    const lookup = COUNTRY_NAME_TO_COORDS.byCity.get(cityPart.toLowerCase());
    if (!lookup) continue;
    const key = `${lookup.lat.toFixed(1)},${lookup.lng.toFixed(1)}`;
    if (usedKeys.has(key)) continue;
    usedKeys.add(key);
    pins.push({
      label: cityPart,
      countryCode: lookup.code,
      lat: lookup.lat,
      lng: lookup.lng,
      weight: count,
    });
  }

  const countryEntries = Object.entries(countries)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1]);

  for (const [rawCountry, count] of countryEntries) {
    if (pins.length >= maxPins) break;
    const lower = rawCountry.trim().toLowerCase();
    const lookup =
      COUNTRY_NAME_TO_COORDS.byName.get(lower) ??
      (rawCountry.length === 2
        ? COUNTRY_NAME_TO_COORDS.byName.get(getCountryName(rawCountry.toUpperCase()).toLowerCase())
        : undefined);
    if (!lookup) continue;
    const key = `${lookup.lat.toFixed(1)},${lookup.lng.toFixed(1)}`;
    if (usedKeys.has(key)) continue;
    usedKeys.add(key);
    pins.push({
      label: rawCountry,
      countryCode: lookup.code,
      lat: lookup.lat,
      lng: lookup.lng,
      weight: count,
    });
  }

  return pins;
}

export function buildRegionalCardViewModel(
  source: RegionalCardSourceData,
  options: {
    groupBy: RegionalCardGroupBy;
    valueMode: RegionalCardValueMode;
    layout: RegionalCardLayout;
    maxRows?: number;
    groupTinyIntoOther?: boolean;
  },
): RegionalCardViewModel {
  const maxRows = options.maxRows ?? (options.layout === 'dispatch_only' ? 7 : 5);
  const rawMap =
    options.groupBy === 'countries'
      ? source.countries
      : options.groupBy === 'regions'
      ? source.regions
      : options.groupBy === 'macroRegions'
      ? source.macroRegions
      : source.cities;

  const entries = Object.entries(rawMap)
    .map(([k, v]) => [k.trim(), Number(v) || 0] as const)
    .filter(([k, v]) => k.length > 0 && v > 0)
    .sort((a, b) => b[1] - a[1]);

  const mapTotal = entries.reduce((acc, [, v]) => acc + v, 0);
  const totalSignals =
    typeof source.totalSignalsOverride === 'number' && source.totalSignalsOverride > 0
      ? Math.max(source.totalSignalsOverride, mapTotal)
      : mapTotal;

  let rows: RegionalCardRow[] = [];
  if (entries.length > 0 && mapTotal > 0) {
    const keepEligible = options.groupTinyIntoOther
      ? entries.filter(([, v]) => v > 1)
      : entries;
    const tinyList = options.groupTinyIntoOther ? entries.filter(([, v]) => v <= 1) : [];

    // Only apply tiny grouping when at least 2 meaningful entries remain
    const activeEntries = keepEligible.length >= 2 ? keepEligible : entries;
    const forcedTiny = keepEligible.length >= 2 ? tinyList : [];

    const headLimit =
      activeEntries.length > maxRows || forcedTiny.length > 0 ? Math.max(1, maxRows - 1) : maxRows;
    const head = activeEntries.slice(0, headLimit);
    const tail = [...activeEntries.slice(headLimit), ...forcedTiny];

    rows = head.map(([label, count]) => ({
      label,
      count,
      pct: Math.round((count / mapTotal) * 1000) / 10,
    }));

    if (tail.length > 0) {
      const otherCount = tail.reduce((acc, [, v]) => acc + v, 0);
      if (otherCount > 0) {
        rows.push({
          label: `Other (${tail.length})`,
          count: otherCount,
          pct: Math.round((otherCount / mapTotal) * 1000) / 10,
          isOther: true,
        });
      }
    }
  }

  const countriesReached =
    typeof source.countriesCountOverride === 'number'
      ? source.countriesCountOverride
      : Object.values(source.countries).filter((v) => v > 0).length;

  const hubsActive =
    typeof source.hubsCountOverride === 'number'
      ? source.hubsCountOverride
      : Math.max(
          Object.values(source.cities).filter((v) => v > 0).length,
          Object.values(source.regions).filter((v) => v > 0).length,
          countriesReached,
        );

  const pins =
    source.pins && source.pins.length > 0
      ? source.pins
      : resolvePinsFromGeoMaps(source.cities, source.countries);

  const cleanOrigin =
    source.shareUrl ||
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://signal1986.app');

  return {
    variant: source.variant,
    title: source.variant === 'community' ? 'GLOBAL SIGNAL NETWORK' : 'REGIONAL RELAY DISPATCH',
    subtitle: 'DARK SERIES · SIGNAL 1986 · 86.6 FM',
    windowLabel: source.windowLabel,
    groupBy: options.groupBy,
    groupLabel: GROUP_LABELS[options.groupBy],
    valueMode: options.valueMode,
    layout: options.layout,
    rows,
    totalSignals,
    countriesReached,
    hubsActive,
    liveCount: source.liveCount ?? 0,
    pins,
    footerNote: 'Anonymous coarse regional hubs · No IP or GPS stored',
    shareUrl: cleanOrigin.replace(/\/+$/, ''),
  };
}

export function buildRegionalCardShareUrl(baseUrl: string): string {
  try {
    const u = new URL(baseUrl);
    u.searchParams.set('utm_source', 'social_card');
    u.searchParams.set('utm_medium', 'relay_dispatch');
    return u.toString();
  } catch {
    return baseUrl;
  }
}

export function buildRegionalCardCaption(model: RegionalCardViewModel): string {
  const topNames = model.rows
    .filter((r) => !r.isOther)
    .slice(0, 3)
    .map((r) => (model.valueMode === 'percent' ? `${r.label} (${Math.round(r.pct)}%)` : r.label));

  const scope = model.windowLabel ? ` (${model.windowLabel})` : '';
  const lead =
    model.countriesReached > 0
      ? `86.6 FM reached ${model.countriesReached} ${model.countriesReached === 1 ? 'country' : 'countries'}${
          model.hubsActive > model.countriesReached ? ` across ${model.hubsActive} regional hubs` : ''
        }${scope}.`
      : `DARK Series: Signal 1986 — Global Signal Network${scope}.`;

  const rankLine =
    topNames.length > 0 ? ` Top relays: ${topNames.join(', ')}.` : '';

  const signalLine =
    model.valueMode === 'counts' && model.totalSignals > 0
      ? ` ${model.totalSignals.toLocaleString()} anonymous signals logged.`
      : '';

  const url = buildRegionalCardShareUrl(model.shareUrl);
  return `${lead}${rankLine}${signalLine}\nTune in & trace the frequency: ${url}`;
}

// Cached world-atlas GeoJSON features for fast synchronous canvas renders
let cachedWorldFeatures: GeoJSON.FeatureCollection | null = null;
function getWorldFeatures(): GeoJSON.FeatureCollection {
  if (cachedWorldFeatures) return cachedWorldFeatures;
  const topo = countriesAtlas as unknown as Topology<{ countries: GeometryCollection }>;
  cachedWorldFeatures = feature(topo, topo.objects.countries) as GeoJSON.FeatureCollection;
  return cachedWorldFeatures;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

function drawWorldRadarPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  pins: RegionalCardPin[],
): void {
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 8);
  ctx.fillStyle = '#050910';
  ctx.fill();
  ctx.strokeStyle = '#1e2c3e';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.clip();

  // Subtle radar wash
  const glow = ctx.createRadialGradient(
    x + w * 0.5,
    y + h * 0.48,
    10,
    x + w * 0.5,
    y + h * 0.48,
    Math.max(w, h) * 0.65,
  );
  glow.addColorStop(0, 'rgba(22, 61, 72, 0.32)');
  glow.addColorStop(1, 'rgba(5, 9, 16, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x, y, w, h);

  const world = getWorldFeatures();
  const projection = geoNaturalEarth1().fitExtent(
    [
      [x + 14, y + 14],
      [x + w - 14, y + h - 14],
    ],
    world,
  );
  const pathGen = geoPath(projection, ctx);

  // Graticule
  ctx.beginPath();
  pathGen(geoGraticule10());
  ctx.strokeStyle = 'rgba(63, 108, 122, 0.16)';
  ctx.lineWidth = 0.85;
  ctx.stroke();

  // Landmasses
  ctx.beginPath();
  pathGen(world);
  ctx.fillStyle = '#101a28';
  ctx.fill();
  ctx.strokeStyle = 'rgba(92, 164, 164, 0.42)';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // Project pins
  const projected = pins
    .map((pin) => {
      const pt = projection([pin.lng, pin.lat]);
      if (!pt) return null;
      return { pin, px: pt[0], py: pt[1] };
    })
    .filter((p): p is { pin: RegionalCardPin; px: number; py: number } => p !== null)
    .sort((a, b) => b.pin.weight - a.pin.weight);

  // Curved relay arcs from strongest hub to secondary hubs (top 10)
  if (projected.length > 1) {
    const anchor = projected[0];
    ctx.save();
    ctx.setLineDash([4, 5]);
    for (const target of projected.slice(1, 10)) {
      const midX = (anchor.px + target.px) / 2;
      const dist = Math.hypot(target.px - anchor.px, target.py - anchor.py);
      const lift = Math.min(90, dist * 0.24);
      const midY = (anchor.py + target.py) / 2 - lift;
      ctx.beginPath();
      ctx.moveTo(anchor.px, anchor.py);
      ctx.quadraticCurveTo(midX, midY, target.px, target.py);
      ctx.strokeStyle = target.pin.isLive
        ? 'rgba(92, 225, 212, 0.38)'
        : 'rgba(234, 184, 103, 0.24)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Beacon halos & dots
  const maxWeight = Math.max(1, projected[0]?.pin.weight ?? 1);
  for (let i = projected.length - 1; i >= 0; i -= 1) {
    const { pin, px, py } = projected[i];
    const ratio = Math.sqrt(pin.weight / maxWeight);
    const coreR = 3.2 + ratio * 4.5;
    const haloR = 12 + ratio * 16;
    const isLead = i < 3;
    const rgb = pin.isLive ? '92, 225, 212' : isLead ? '234, 184, 103' : '112, 199, 196';

    const halo = ctx.createRadialGradient(px, py, 0, px, py, haloR);
    halo.addColorStop(0, `rgba(${rgb}, 0.55)`);
    halo.addColorStop(0.5, `rgba(${rgb}, 0.16)`);
    halo.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(px, py, haloR, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(px, py, coreR, 0, Math.PI * 2);
    ctx.fillStyle = pin.isLive ? '#9ff3ea' : isLead ? '#f6d48a' : '#70c7c4';
    ctx.fill();
  }

  // Corner radar coordinate tag
  ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = 'rgba(147, 159, 174, 0.85)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('NATURAL EARTH · COARSE RELAY PROJECTION', x + 16, y + 14);

  ctx.restore();
}

export function renderRegionalStatsCard(
  canvas: HTMLCanvasElement,
  model: RegionalCardViewModel,
  formatId: RegionalCardFormatId,
): void {
  const spec = getRegionalCardFormat(formatId);
  const { width, height } = spec;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const pad = Math.round(spec.safePad);
  const isLandscape = formatId === 'landscape_1200x675';
  const isStory = formatId === 'story_1080x1920';
  const isPortrait = formatId === 'portrait_1080x1350';
  const showMap = model.layout === 'map_plus_bars';

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#070b11');
  bg.addColorStop(0.5, '#0a121d');
  bg.addColorStop(1, '#06090e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Top amber/teal atmosphere glow
  const topGlow = ctx.createRadialGradient(width * 0.18, 0, 20, width * 0.18, 0, width * 0.8);
  topGlow.addColorStop(0, 'rgba(217, 155, 67, 0.16)');
  topGlow.addColorStop(1, 'rgba(217, 155, 67, 0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, width, height);

  const botGlow = ctx.createRadialGradient(width * 0.85, height, 20, width * 0.85, height, width * 0.8);
  botGlow.addColorStop(0, 'rgba(91, 164, 164, 0.16)');
  botGlow.addColorStop(1, 'rgba(91, 164, 164, 0)');
  ctx.fillStyle = botGlow;
  ctx.fillRect(0, 0, width, height);

  // Subtle scanlines
  ctx.fillStyle = 'rgba(255, 255, 255, 0.015)';
  for (let sy = 0; sy < height; sy += 4) {
    ctx.fillRect(0, sy, width, 1);
  }

  // Outer editorial frame
  ctx.strokeStyle = 'rgba(42, 58, 77, 0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, width - 36, height - 36);

  // Top accent bar
  const barGrad = ctx.createLinearGradient(18, 0, width - 18, 0);
  barGrad.addColorStop(0, '#d99b43');
  barGrad.addColorStop(0.55, '#5ce1d4');
  barGrad.addColorStop(1, 'rgba(92, 225, 212, 0.1)');
  ctx.fillStyle = barGrad;
  ctx.fillRect(18, 18, width - 36, 4);

  // Header
  const headerTop = pad + 6;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

  ctx.font = `600 ${isLandscape ? 14 : 18}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillStyle = '#eab867';
  ctx.fillText(model.subtitle, pad, headerTop);

  // Window stamp on right
  const badgeText = model.windowLabel.toUpperCase();
  ctx.font = `700 ${isLandscape ? 13 : 16}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  const badgeW = ctx.measureText(badgeText).width + 24;
  const badgeH = isLandscape ? 28 : 34;
  const badgeX = width - pad - badgeW;
  const badgeY = headerTop - 4;
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 4);
  ctx.fillStyle = 'rgba(13, 30, 35, 0.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(92, 225, 212, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#9ff3ea';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, badgeX + badgeW / 2, badgeY + badgeH / 2 + 1);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `700 ${isLandscape ? 38 : isStory ? 54 : 46}px Georgia, "Times New Roman", serif`;
  ctx.fillStyle = '#f4f7fb';
  const titleY = headerTop + (isLandscape ? 28 : 38);
  ctx.fillText(model.title, pad, titleY);

  const afterTitleY = titleY + (isLandscape ? 50 : isStory ? 74 : 62);

  // Headline KPI Strip
  const kpis: Array<{ label: string; value: string; color: string }> = [
    { label: 'COUNTRIES', value: model.countriesReached.toLocaleString(), color: '#f0f4f8' },
    { label: 'REGIONAL HUBS', value: model.hubsActive.toLocaleString(), color: '#70c7c4' },
    model.valueMode === 'counts'
      ? { label: 'SIGNALS', value: model.totalSignals.toLocaleString(), color: '#eab867' }
      : {
          label: model.liveCount > 0 ? 'LIVE RELAYS' : 'FREQUENCY',
          value: model.liveCount > 0 ? model.liveCount.toLocaleString() : '86.6 FM',
          color: '#eab867',
        },
  ];

  const kpiGap = isLandscape ? 14 : 18;
  const kpiH = isLandscape ? 68 : isStory ? 112 : 90;
  const innerW = width - pad * 2;
  const kpiW = (innerW - kpiGap * (kpis.length - 1)) / kpis.length;

  kpis.forEach((k, idx) => {
    const kx = pad + idx * (kpiW + kpiGap);
    drawRoundedRect(ctx, kx, afterTitleY, kpiW, kpiH, 6);
    ctx.fillStyle = '#0b111a';
    ctx.fill();
    ctx.strokeStyle = '#1e2a3a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = `600 ${isLandscape ? 12 : 15}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillStyle = '#8d9cae';
    ctx.fillText(k.label, kx + 18, afterTitleY + (isLandscape ? 12 : 18));

    ctx.font = `700 ${isLandscape ? 30 : isStory ? 46 : 38}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillStyle = k.color;
    ctx.fillText(k.value, kx + 18, afterTitleY + (isLandscape ? 30 : isStory ? 48 : 40));
  });

  // Content region between KPI strip and footer
  const footerH = isLandscape ? 46 : 74;
  const contentTop = afterTitleY + kpiH + (isLandscape ? 20 : 28);
  const contentBottom = height - pad - footerH;
  const contentH = Math.max(180, contentBottom - contentTop);

  // Reusable bars renderer
  const drawBarsPanel = (bx: number, by: number, bw: number, bh: number) => {
    ctx.save();
    drawRoundedRect(ctx, bx, by, bw, bh, 8);
    ctx.fillStyle = 'rgba(11, 16, 24, 0.92)';
    ctx.fill();
    ctx.strokeStyle = '#1e2937';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const pPadX = isLandscape ? 20 : 26;
    const pPadY = isLandscape ? 18 : 24;
    ctx.font = `700 ${isLandscape ? 14 : 18}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillStyle = '#eab867';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(model.groupLabel.toUpperCase(), bx + pPadX, by + pPadY);

    ctx.textAlign = 'right';
    ctx.font = `600 ${isLandscape ? 12 : 15}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillStyle = '#8d9cae';
    ctx.fillText(
      model.valueMode === 'percent' ? 'SHARE %' : 'SIGNALS · %',
      bx + bw - pPadX,
      by + pPadY + 2,
    );

    const listTop = by + pPadY + (isLandscape ? 32 : 46);
    const availH = bh - (listTop - by) - pPadY;

    if (model.rows.length === 0) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `500 ${isLandscape ? 16 : 20}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.fillStyle = '#7e8da0';
      ctx.fillText('Awaiting regional signal beacons in this window.', bx + bw / 2, listTop + availH / 2);
      ctx.restore();
      return;
    }

    const rowCount = model.rows.length;
    const rowSlot = Math.min(isStory ? 96 : isPortrait ? 78 : 66, availH / Math.max(1, rowCount));
    const maxPct = Math.max(1, ...model.rows.map((r) => r.pct));

    model.rows.forEach((row, idx) => {
      const ry = listTop + idx * rowSlot;
      const valueText =
        model.valueMode === 'percent'
          ? `${row.pct >= 10 || row.pct === 0 ? Math.round(row.pct) : row.pct.toFixed(1)}%`
          : `${row.count.toLocaleString()} · ${Math.round(row.pct)}%`;

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = `600 ${isLandscape ? 15 : 21}px ui-sans-serif, system-ui, -apple-system, sans-serif`;
      const valFont = `700 ${isLandscape ? 14 : 19}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.save();
      ctx.font = valFont;
      const valW = ctx.measureText(valueText).width;
      ctx.restore();

      const labelMaxW = bw - pPadX * 2 - valW - 44;
      ctx.fillStyle = row.isOther ? '#939fae' : '#eef3f8';
      const rankPrefix = row.isOther ? '' : `${idx + 1}. `;
      ctx.fillText(truncateText(ctx, `${rankPrefix}${row.label}`, labelMaxW), bx + pPadX, ry);

      ctx.textAlign = 'right';
      ctx.font = valFont;
      ctx.fillStyle = row.isOther ? '#939fae' : idx === 0 ? '#eab867' : '#70c7c4';
      ctx.fillText(valueText, bx + bw - pPadX, ry + 1);

      const barY = ry + (isLandscape ? 23 : 30);
      const barH = isLandscape ? 8 : 11;
      const barW = bw - pPadX * 2;
      drawRoundedRect(ctx, bx + pPadX, barY, barW, barH, 3);
      ctx.fillStyle = '#131d2b';
      ctx.fill();

      const fillW = Math.max(8, (row.pct / maxPct) * barW);
      drawRoundedRect(ctx, bx + pPadX, barY, fillW, barH, 3);
      const fg = ctx.createLinearGradient(bx + pPadX, 0, bx + pPadX + barW, 0);
      if (row.isOther) {
        fg.addColorStop(0, '#475569');
        fg.addColorStop(1, '#64748b');
      } else if (idx === 0) {
        fg.addColorStop(0, '#b57b28');
        fg.addColorStop(1, '#f4cf8b');
      } else {
        fg.addColorStop(0, '#3a8486');
        fg.addColorStop(1, '#5ce1d4');
      }
      ctx.fillStyle = fg;
      ctx.fill();
    });

    ctx.restore();
  };

  if (showMap && isLandscape) {
    // Side-by-side: map left, ranked bars right
    const gap = 22;
    const mapW = Math.round(innerW * 0.56);
    drawWorldRadarPanel(ctx, pad, contentTop, mapW, contentH, model.pins);
    drawBarsPanel(pad + mapW + gap, contentTop, innerW - mapW - gap, contentH);
  } else if (showMap) {
    // Stacked: map on top, ranked bars below
    const gap = isStory ? 34 : 24;
    const mapH = Math.round(contentH * (isStory ? 0.44 : isPortrait ? 0.46 : 0.48));
    drawWorldRadarPanel(ctx, pad, contentTop, innerW, mapH, model.pins);
    drawBarsPanel(pad, contentTop + mapH + gap, innerW, contentH - mapH - gap);
  } else {
    // Full-bleed ranked dispatch card
    drawBarsPanel(pad, contentTop, innerW, contentH);
  }

  // Footer
  const footerLineY = height - pad - footerH + 10;
  ctx.strokeStyle = 'rgba(36, 49, 66, 0.9)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pad, footerLineY);
  ctx.lineTo(width - pad, footerLineY);
  ctx.stroke();

  const footerTextY = footerLineY + (isLandscape ? 14 : 22);
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.font = `500 ${isLandscape ? 13 : 16}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillStyle = '#8b99ab';
  ctx.fillText(model.footerNote, pad, footerTextY);

  let hostLabel = 'signal1986.app';
  try {
    hostLabel = new URL(model.shareUrl).host;
  } catch {
    hostLabel = model.shareUrl.replace(/^https?:\/\//, '');
  }
  ctx.textAlign = 'right';
  ctx.font = `700 ${isLandscape ? 14 : 18}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillStyle = '#70c7c4';
  ctx.fillText(hostLabel, width - pad, footerTextY - 1);
}

export function buildRegionalCardFilename(
  groupBy: RegionalCardGroupBy,
  formatId: RegionalCardFormatId,
  valueMode: RegionalCardValueMode,
): string {
  const ratio = formatId === 'square_1080' ? '1x1' : formatId === 'portrait_1080x1350' ? '4x5' : formatId === 'story_1080x1920' ? '9x16' : '16x9';
  const dateStamp = new Date().toISOString().slice(0, 10);
  return `signal-1986-relay-${groupBy}-${valueMode}-${ratio}-${dateStamp}.png`;
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    } catch {
      resolve(null);
    }
  });
}

export async function downloadRegionalCardPng(
  canvas: HTMLCanvasElement,
  filename: string,
): Promise<boolean> {
  const blob = await canvasToPngBlob(canvas);
  if (!blob) return false;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export async function shareRegionalCardPng(
  canvas: HTMLCanvasElement,
  filename: string,
  caption: string,
): Promise<{ status: 'shared' | 'downloaded' | 'failed'; message: string }> {
  const blob = await canvasToPngBlob(canvas);
  if (!blob) {
    return { status: 'failed', message: 'Could not encode PNG image from canvas.' };
  }

  try {
    const file = new File([blob], filename, { type: 'image/png' });
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] })
    ) {
      await navigator.share({
        title: 'DARK Series: Signal 1986 — Global Signal Network',
        text: caption,
        files: [file],
      });
      return { status: 'shared', message: 'Shared regional relay card.' };
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { status: 'shared', message: 'Share cancelled.' };
    }
  }

  const ok = await downloadRegionalCardPng(canvas, filename);
  if (ok) {
    try {
      await navigator.clipboard?.writeText(caption);
      return { status: 'downloaded', message: 'PNG downloaded & caption copied.' };
    } catch {
      return { status: 'downloaded', message: 'PNG downloaded.' };
    }
  }
  return { status: 'failed', message: 'Export failed. Please try Download PNG.' };
}
