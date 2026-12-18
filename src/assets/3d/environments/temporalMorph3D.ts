import * as THREE from 'three';
import type { PsychologicalEventKind, TimelineEraKey } from '../../../types/game';
import { SceneBuilderTracker } from './roomProps3D';

export interface EraVisualConditions {
  era: TimelineEraKey;
  label: string;
  shortEraTag: string;
  ambientTintHex: number;
  lampHex: number;
  lampIntensityMult: number;
  fogHex: number;
  foliageScale: number;
  foliageHexDark: number;
  foliageHexMid: number;
  roadHex: number;
  roadRoughness: number;
  steelHex: number;
  rustHex: number;
  timberHex: number;
  concreteHex: number;
  passageGlowOpacity: number;
  weatherRainMult: number;
  constructionLabel: string;
  fieldComparisonNote: string;
}

export const ERA_VISUAL_CONDITIONS: Record<TimelineEraKey, EraVisualConditions> = {
  1920: {
    era: 1920,
    label: '1920 · Copper & Timber Origin',
    shortEraTag: '1920 ORIGIN',
    ambientTintHex: 0x3b2c1d,
    lampHex: 0xe8ac4e,
    lampIntensityMult: 0.94,
    fogHex: 0x1e160f,
    foliageScale: 0.78,
    foliageHexDark: 0x1b261d,
    foliageHexMid: 0x263525,
    roadHex: 0x2b231b,
    roadRoughness: 0.88,
    steelHex: 0x38342e,
    rustHex: 0x5c3c2a,
    timberHex: 0x5c3e28,
    concreteHex: 0x453b31,
    passageGlowOpacity: 0.25,
    weatherRainMult: 0.35,
    constructionLabel: 'Unpaved survey tracks, oiled cedar framing, early copper coils',
    fieldComparisonNote:
      'Optional Field Observation: In 1920 the hillside relies on hand-milled cedar braces and bare copper wire before concrete reinforcement.',
  },
  1953: {
    era: 1953,
    label: '1953 · Survey & Concrete Pour',
    shortEraTag: '1953 SURVEY',
    ambientTintHex: 0x1a3034,
    lampHex: 0x80d1ce,
    lampIntensityMult: 0.98,
    fogHex: 0x102124,
    foliageScale: 0.86,
    foliageHexDark: 0x152c2b,
    foliageHexMid: 0x1e3c38,
    roadHex: 0x2a3338,
    roadRoughness: 0.82,
    steelHex: 0x36494e,
    rustHex: 0x4d3a30,
    timberHex: 0x4b3b2c,
    concreteHex: 0x3a4a4d,
    passageGlowOpacity: 0.55,
    weatherRainMult: 0.65,
    constructionLabel: 'Freshly poured survey concrete, wooden mile stakes, open drift ribs',
    fieldComparisonNote:
      'Optional Field Observation: 1953 marks the original municipal excavation—clean concrete ribs, painted survey stakes, and unsealed tunnel arches.',
  },
  1986: {
    era: 1986,
    label: '1986 · Wet Asphalt & Sodium Night',
    shortEraTag: '1986 NIGHT',
    ambientTintHex: 0x121c29,
    lampHex: 0xf4c06c,
    lampIntensityMult: 1.0,
    fogHex: 0x0b121c,
    foliageScale: 1.0,
    foliageHexDark: 0x122624,
    foliageHexMid: 0x19332e,
    roadHex: 0x181f28,
    roadRoughness: 0.44,
    steelHex: 0x303b48,
    rustHex: 0x52362a,
    timberHex: 0x38281d,
    concreteHex: 0x3a424c,
    passageGlowOpacity: 0.32,
    weatherRainMult: 1.0,
    constructionLabel: 'Rain-slick asphalt, oxidized iron guardrails, active analog telemetry',
    fieldComparisonNote:
      'Optional Field Observation: Thirty-three years after 1953, pine canopy overhangs the shoulder and ironwork carries three decades of river mist rust.',
  },
  2019: {
    era: 2019,
    label: '2019 · Cold LED Infrastructure',
    shortEraTag: '2019 MODERN',
    ambientTintHex: 0x132236,
    lampHex: 0x9ac6eb,
    lampIntensityMult: 1.06,
    fogHex: 0x0c1624,
    foliageScale: 1.12,
    foliageHexDark: 0x102226,
    foliageHexMid: 0x173138,
    roadHex: 0x1c2430,
    roadRoughness: 0.56,
    steelHex: 0x425166,
    rustHex: 0x4f3c37,
    timberHex: 0x453b36,
    concreteHex: 0x3c4857,
    passageGlowOpacity: 0.4,
    weatherRainMult: 0.72,
    constructionLabel: 'Brushed galvanized enclosures, dense pine growth, silent relay racks',
    fieldComparisonNote:
      'Optional Field Observation: Contemporary steel housings sit directly over the 1953 concrete anchors while pines encroach closer to the perimeter.',
  },
  2052: {
    era: 2052,
    label: '2052 · Abandoned Seam Horizon',
    shortEraTag: '2052 ECHO',
    ambientTintHex: 0x29171a,
    lampHex: 0xe27b68,
    lampIntensityMult: 0.76,
    fogHex: 0x171014,
    foliageScale: 1.24,
    foliageHexDark: 0x1b2321,
    foliageHexMid: 0x252d2a,
    roadHex: 0x211b1e,
    roadRoughness: 0.9,
    steelHex: 0x3d3336,
    rustHex: 0x733c30,
    timberHex: 0x302624,
    concreteHex: 0x373034,
    passageGlowOpacity: 0.88,
    weatherRainMult: 0.45,
    constructionLabel: 'Fractured concrete edges, heavy oxidation, overgrown wild brush, dim crimson static',
    fieldComparisonNote:
      'Optional Field Observation: An unanchored 2052 echo—asphalt cracked by roots, steel eaten by rust, and the 86.6 MHz seam exposed in mid-air.',
  },
};

export interface LocationTemporalSpec {
  locationId: string;
  anchorLabel: string;
  supportedEras: TimelineEraKey[];
  defaultEchoEra: TimelineEraKey;
  structuralNotesByEra: Partial<Record<TimelineEraKey, string>>;
}

export const TEMPORAL_LOCATION_PROFILES: Record<string, LocationTemporalSpec> = {
  river_road: {
    locationId: 'river_road',
    anchorLabel: 'Route 14 Culvert & Substation Fence',
    supportedEras: [1953, 1986, 2052],
    defaultEchoEra: 1953,
    structuralNotesByEra: {
      1953: 'Gravel survey roadbed, crisp cedar survey stakes, sparse saplings along the ridge.',
      1986: 'Rain-slick asphalt shoulder, rusted steel guardrail, dense wet pine treeline.',
      2052: 'Collapsed guardrail bay, cracked asphalt apron, encroaching dead-pine brush & fractured puddle sheen.',
    },
  },
  daniels_house: {
    locationId: 'daniels_house',
    anchorLabel: 'Lind House Structural Timber',
    supportedEras: [1986, 2019, 2052],
    defaultEchoEra: 2019,
    structuralNotesByEra: {
      1986: 'Warm tungsten desk lamp, active CRT static, chalk route marks by the bedroom map.',
      2019: 'Cold stripped study outline, dust-muted floorboards, ghosted furniture silhouette.',
      2052: 'Warped timber joists, dead phosphor glass, seam lines cutting across the corkboard wall.',
    },
  },
  blackwood_shed: {
    locationId: 'blackwood_shed',
    anchorLabel: '1920 North Mill Foundation Anchors',
    supportedEras: [1920, 1986, 2052],
    defaultEchoEra: 1920,
    structuralNotesByEra: {
      1920: 'Hand-hewn mill stone footings and fresh copper wire reels before corrugated tin siding.',
      1986: 'Rusted tin utility shed resting directly over the older cedar crossbeams.',
      2052: 'Corroded steel roof sheeting parted along the carrier axis, wild moss over beams.',
    },
  },
  power_station: {
    locationId: 'power_station',
    anchorLabel: 'Transformer Vault Footings',
    supportedEras: [1953, 1986, 2052],
    defaultEchoEra: 1953,
    structuralNotesByEra: {
      1953: 'Fresh olive switchgear cabinets, clean ceramic busbars, dry quarry concrete.',
      1986: 'Oil-stained switchgear steel, humming auxiliary breakers, damp iron grating.',
      2052: 'Dead busbars coated in salt oxidation, silent turbine shadow, violet arc residue.',
    },
  },
  tunnel_04: {
    locationId: 'tunnel_04',
    anchorLabel: 'Limestone Drift & Bulkhead Ring',
    supportedEras: [1953, 1986, 2052],
    defaultEchoEra: 1953,
    structuralNotesByEra: {
      1953: 'Open blasted rock corridor with raw survey chalk lines—no poured concrete seal yet.',
      1986: 'Reinforced concrete wall and bolted circular bulkhead sealing off the 33-meter drift.',
      2052: 'Cracked seal seam outlining a phantom archway directly through solid concrete.',
    },
  },
  orbit_arcade: {
    locationId: 'orbit_arcade',
    anchorLabel: 'Brick Wall & Tile Floor Grid',
    supportedEras: [1986, 2019, 2052],
    defaultEchoEra: 2019,
    structuralNotesByEra: {
      1986: 'Amber marquee glow, active CRT bezels, brass token counter over clean tile.',
      2019: 'Sheeted cabinet carcasses, dimmed ballast tubes, faint floor outline where Cabinet 09 sat.',
      2052: 'Shattered glass counter, oxidized grate, disembodied 86.6 MHz reflection across the tiles.',
    },
  },
  keller_house: {
    locationId: 'keller_house',
    anchorLabel: 'Stone Hearth & Study Plaster',
    supportedEras: [1986, 2019, 2052],
    defaultEchoEra: 1986,
    structuralNotesByEra: {
      1986: 'Warm brass lamp, crisp framed photographs, uncracked hearth plaster.',
      2019: 'Cool brushed-steel fixtures, quiet raindrops on double-glazed panes.',
      2052: 'Peeling plaster revealing 1986 wallpaper layers and ghosted chair arrangements.',
    },
  },
  municipal_archive: {
    locationId: 'municipal_archive',
    anchorLabel: 'Vault Concrete Columns',
    supportedEras: [1953, 1986, 2019],
    defaultEchoEra: 1986,
    structuralNotesByEra: {
      1953: 'Freshly painted teal concrete bays, crisp brass-rodded card index trays.',
      1986: 'Padlocked Restricted Stack 1953-B, yellowing paper trays, humming tube ballasts.',
      2019: 'Stripped archive racks, cold LED inspection strips, oxidized cabinet hinges.',
    },
  },
  old_mill: {
    locationId: 'old_mill',
    anchorLabel: 'Mill Axle & Ridge Foundation',
    supportedEras: [1920, 1986, 2052],
    defaultEchoEra: 1986,
    structuralNotesByEra: {
      1920: 'Oiled oak mill beams, glowing copper wound coils, brass oil lanterns.',
      1986: 'Weather-scarred stone footings where only the steel mast anchor still rises.',
      2052: 'Shattered timber spokes suspended beside rotating geometric carrier rings.',
    },
  },
  relay_bunker: {
    locationId: 'relay_bunker',
    anchorLabel: '1953 Ribbed Concrete Shell',
    supportedEras: [1953, 2019, 2052],
    defaultEchoEra: 1953,
    structuralNotesByEra: {
      1953: 'Bare concrete acoustic bunker before digital server racks were bolted into the ribs.',
      2019: 'Server cabinets, cold LED strips, coaxial patch bay bridging legacy copper.',
      2052: 'Silent dark racks pierced by floating carrier wave triangles.',
    },
  },
};

export interface TemporalMorphStateInput {
  locationId: string;
  nativeEra: TimelineEraKey;
  targetEraOverride: TimelineEraKey | null;
  activeAnomalyKind?: PsychologicalEventKind | null;
  anomalyIntensity: number;
  radioNear866: boolean;
  carrierResonanceActive: boolean;
  currentWeight: number;
  dt: number;
  cycleCount?: number;
  reducedMotion: boolean;
  flashSensitivity: boolean;
}

export interface TemporalMorphState {
  sourceEra: TimelineEraKey;
  targetEra: TimelineEraKey;
  morphWeight: number; // 0 = pure nativeEra, 1 = targetEra
  carrierWaveStrength: number; // 0..1
  displacementAmplitude: number; // 0 when reducedMotion or flashSensitivity
  echoVisibility: number; // 0..1
  shadowAngleShift: number; // subtle directional shift across eras / 2nd cycle
  secondCycleActive: boolean;
  isAccessibleStatic: boolean;
}

export function resolveLocationTemporalSpec(locationId: string, nativeEra: TimelineEraKey): LocationTemporalSpec {
  const existing = TEMPORAL_LOCATION_PROFILES[locationId];
  if (existing) return existing;
  return {
    locationId,
    anchorLabel: 'Blackwood Structural Anchor',
    supportedEras: [nativeEra, 1986, 2052],
    defaultEchoEra: nativeEra === 1986 ? 1953 : 1986,
    structuralNotesByEra: {},
  };
}

/**
 * Pure deterministic temporal world morphing solver.
 * Smoothly blends between canonical historical states without resetting coordinates,
 * collisions, or navigation anchors, and respects reducedMotion/flashSensitivity.
 */
export function computeTemporalMorphState(input: TemporalMorphStateInput): TemporalMorphState {
  const {
    locationId,
    nativeEra,
    targetEraOverride,
    activeAnomalyKind = null,
    anomalyIntensity,
    radioNear866,
    carrierResonanceActive,
    currentWeight,
    dt,
    cycleCount = 1,
    reducedMotion,
    flashSensitivity,
  } = input;

  const spec = resolveLocationTemporalSpec(locationId, nativeEra);
  const secondCycleActive = cycleCount > 1;
  const isAccessibleStatic = reducedMotion || flashSensitivity;

  let desiredEra: TimelineEraKey = nativeEra;
  let desiredWeight = 0;

  if (targetEraOverride && targetEraOverride !== nativeEra) {
    desiredEra = targetEraOverride;
    desiredWeight = 1;
  } else if (activeAnomalyKind === 'era_bleed_2052') {
    desiredEra = 2052;
    desiredWeight = Math.max(0.55, Math.min(1, anomalyIntensity || 0.85));
  } else if (
    activeAnomalyKind === 'photo_shift' ||
    activeAnomalyKind === 'silhouette_vanish' ||
    activeAnomalyKind === 'radio_cross_decade'
  ) {
    desiredEra = spec.defaultEchoEra;
    desiredWeight = Math.max(0.32, Math.min(0.85, anomalyIntensity * 0.85));
  } else if (carrierResonanceActive) {
    desiredEra = spec.defaultEchoEra;
    desiredWeight = 0.42;
  } else if (radioNear866) {
    desiredEra = spec.defaultEchoEra;
    desiredWeight = 0.24;
  } else if (secondCycleActive) {
    // Subtle 2nd cycle progression nuance without overriding canonical appearance
    desiredEra = spec.defaultEchoEra;
    desiredWeight = 0.08;
  }

  const nextWeight = isAccessibleStatic
    ? desiredWeight
    : THREE.MathUtils.damp(currentWeight, desiredWeight, 3.2, Math.max(0.001, Math.min(0.05, dt)));

  const carrierWaveStrength = THREE.MathUtils.clamp(
    Math.max(
      radioNear866 ? 0.52 : 0,
      carrierResonanceActive ? 0.88 : 0,
      anomalyIntensity * 0.9,
      nextWeight * 0.72,
      secondCycleActive ? 0.16 : 0
    ),
    0,
    1
  );

  const displacementAmplitude = isAccessibleStatic
    ? 0
    : THREE.MathUtils.clamp(carrierWaveStrength * 0.11, 0, 0.12);

  const echoVisibility = THREE.MathUtils.clamp(
    Math.max(nextWeight, carrierResonanceActive ? 0.6 : 0, radioNear866 ? 0.35 : 0),
    0,
    1
  );

  const shadowAngleShift =
    (desiredEra === 1920 ? -0.35 : desiredEra === 1953 ? -0.18 : desiredEra === 2019 ? 0.22 : desiredEra === 2052 ? 0.42 : 0) *
      nextWeight +
    (secondCycleActive ? 0.12 : 0);

  return {
    sourceEra: nativeEra,
    targetEra: desiredEra,
    morphWeight: THREE.MathUtils.clamp(nextWeight, 0, 1),
    carrierWaveStrength,
    displacementAmplitude,
    echoVisibility,
    shadowAngleShift,
    secondCycleActive,
    isAccessibleStatic,
  };
}

export interface FrequencyMotif3DHandle {
  group: THREE.Group;
  update: (params: {
    timeSec: number;
    dt: number;
    strength: number;
    displacementAmp: number;
    echoVisibility: number;
    accentHex?: number;
    reducedMotion: boolean;
    flashSensitivity: boolean;
    secondCycleActive?: boolean;
  }) => void;
  dispose: () => void;
}

/**
 * Original 86.6 MHz Low-Poly Temporal Noir geometric motif:
 * - Expanding circular carrier wave rings
 * - Triangular mesh displacement plane via onBeforeCompile (static when reducedMotion)
 * - Duplicated translucent ghost polyhedron
 * - Fractured mirror/ground triangular reflection shards
 * - Counter-rotating wireframe interference lattice
 */
export function buildFrequencyMotif3D(
  baseAccentHex = 0x70d6d1,
  scale = 1
): FrequencyMotif3DHandle {
  const tr = new SceneBuilderTracker();
  const group = new THREE.Group();
  group.scale.setScalar(scale);
  group.visible = false;

  // 1. Expanding Circular Carrier Wave Rings
  const rings: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phaseOffset: number }[] = [];
  for (let i = 0; i < 3; i++) {
    const rMat = tr.mat(
      new THREE.MeshBasicMaterial({
        color: i === 1 ? 0x9b7ee0 : baseAccentHex,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const rGeo = tr.geo(new THREE.RingGeometry(0.46, 0.495, 32));
    const rMesh = new THREE.Mesh(rGeo, rMat);
    rMesh.position.set(0, 0, -0.08 * i);
    group.add(rMesh);
    rings.push({ mesh: rMesh, mat: rMat, phaseOffset: i / 3 });
  }

  // 2. Triangular Mesh Displacement Field (onBeforeCompile flat-shaded geometric wave)
  const waveUniforms = {
    uTime: { value: 0 },
    uAmp: { value: 0 },
  };
  const dispMat = tr.mat(
    new THREE.MeshStandardMaterial({
      color: baseAccentHex,
      emissive: baseAccentHex,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.65,
      flatShading: true,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  dispMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waveUniforms.uTime;
    shader.uniforms.uAmp = waveUniforms.uAmp;
    shader.vertexShader =
      `uniform float uTime;\nuniform float uAmp;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float radial = length(position.xy);
        transformed.z += sin(radial * 4.5 - uTime * 2.4) * cos(position.x * 3.1 + uTime * 1.4) * uAmp;`
      );
  };
  const dispPlane = new THREE.Mesh(tr.geo(new THREE.PlaneGeometry(2.6, 1.85, 8, 5)), dispMat);
  dispPlane.position.set(0, 0, -0.15);
  group.add(dispPlane);

  // 3. Duplicated Translucent Ghost Geometry (offset twin polyhedron)
  const ghostMat = tr.mat(
    new THREE.MeshStandardMaterial({
      color: 0x9b7ee0,
      emissive: 0x70d6d1,
      emissiveIntensity: 0.4,
      roughness: 0.2,
      metalness: 0.7,
      flatShading: true,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    })
  );
  const ghostGeo = tr.geo(new THREE.OctahedronGeometry(0.46, 0));
  const ghostA = new THREE.Mesh(ghostGeo, ghostMat);
  const ghostB = new THREE.Mesh(ghostGeo, ghostMat);
  ghostB.scale.setScalar(0.86);
  group.add(ghostA);
  group.add(ghostB);

  // 4. Wireframe Interference Lattice
  const wireMat = tr.mat(
    new THREE.LineBasicMaterial({
      color: baseAccentHex,
      transparent: true,
      opacity: 0.48,
    })
  );
  const wireA = new THREE.LineSegments(
    tr.geo(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(0.95, 0))),
    wireMat
  );
  group.add(wireA);

  // 5. Fractured Ground Reflection Shards
  const shardMat = tr.mat(
    new THREE.MeshBasicMaterial({
      color: 0xeab867,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const shardTriGeo = tr.geo(new THREE.CircleGeometry(0.26, 3));
  const fracturedShards: { mesh: THREE.Mesh; baseX: number; baseZ: number; phase: number }[] = [];
  for (let i = 0; i < 5; i++) {
    const sh = new THREE.Mesh(shardTriGeo, shardMat);
    const angle = (i / 5) * Math.PI * 2;
    const bx = Math.cos(angle) * 0.95;
    const bz = Math.sin(angle) * 0.55;
    sh.rotation.x = -Math.PI / 2 + (i % 2 === 0 ? 0.14 : -0.14);
    sh.rotation.z = angle;
    sh.position.set(bx, -1.42, bz);
    group.add(sh);
    fracturedShards.push({ mesh: sh, baseX: bx, baseZ: bz, phase: i * 1.1 });
  }

  return {
    group,
    update: ({
      timeSec,
      dt,
      strength,
      displacementAmp,
      echoVisibility,
      accentHex,
      reducedMotion,
      flashSensitivity,
      secondCycleActive = false,
    }) => {
      const active = strength > 0.04;
      group.visible = active;
      if (!active) return;

      const staticMode = reducedMotion || flashSensitivity;
      waveUniforms.uTime.value = staticMode ? 0 : timeSec;
      waveUniforms.uAmp.value = staticMode ? 0 : displacementAmp;

      if (accentHex !== undefined) {
        dispMat.color.setHex(accentHex);
        dispMat.emissive.setHex(accentHex);
        wireMat.color.setHex(secondCycleActive ? 0x9b7ee0 : accentHex);
      }

      dispMat.opacity = Math.min(0.32, strength * 0.28);
      wireMat.opacity = Math.min(0.64, 0.18 + strength * 0.45);
      ghostMat.opacity = Math.min(0.38, echoVisibility * 0.34);
      shardMat.opacity = Math.min(0.45, strength * 0.38);

      for (let i = 0; i < rings.length; i++) {
        const r = rings[i];
        const phase = staticMode ? (0.35 + i * 0.22) % 1 : (timeSec * 0.28 + r.phaseOffset) % 1;
        const ringScale = 0.65 + phase * 2.15;
        r.mesh.scale.setScalar(ringScale);
        r.mat.opacity = Math.max(0.02, (1 - phase) * strength * 0.52);
      }

      const drift = staticMode ? 0.18 : Math.sin(timeSec * 1.1) * 0.26 * echoVisibility;
      ghostA.position.set(-drift, 0.06, 0.08);
      ghostB.position.set(drift, -0.05, -0.14);

      if (!staticMode) {
        wireA.rotation.y += dt * (0.28 + strength * 0.45);
        wireA.rotation.z += dt * 0.14;
        ghostA.rotation.y -= dt * 0.42;
        ghostB.rotation.y += dt * 0.5;
      }

      for (let i = 0; i < fracturedShards.length; i++) {
        const fs = fracturedShards[i];
        const lift = staticMode ? 0 : Math.sin(timeSec * 1.4 + fs.phase) * 0.06 * strength;
        fs.mesh.position.set(fs.baseX, -1.4 + lift, fs.baseZ);
        if (!staticMode) {
          fs.mesh.rotation.z += dt * 0.25 * (i % 2 === 0 ? 1 : -1);
        }
      }
    },
    dispose: () => {
      tr.dispose();
    },
  };
}

const _colA = new THREE.Color();
const _colB = new THREE.Color();

/**
 * Smoothly blends standard NoirMaterialLibrary surface properties toward target historical
 * era conditions in real time while maintaining flat-shaded Low-Poly Temporal Noir cohesion.
 */
export function applyMaterialMorphBlend(
  mats: {
    wetAsphalt: THREE.MeshStandardMaterial;
    weatheredConcrete: THREE.MeshStandardMaterial;
    rustedMetal: THREE.MeshStandardMaterial;
    paintedSteelDark: THREE.MeshStandardMaterial;
    oldTimber: THREE.MeshStandardMaterial;
    warmTimber: THREE.MeshStandardMaterial;
    pineFoliageDark: THREE.MeshStandardMaterial;
    pineFoliageMid: THREE.MeshStandardMaterial;
    grass: THREE.MeshStandardMaterial;
    sodiumBulb: THREE.MeshBasicMaterial;
    eraAccent: THREE.MeshStandardMaterial;
  },
  sourceEra: TimelineEraKey,
  targetEra: TimelineEraKey,
  weight: number
): void {
  const src = ERA_VISUAL_CONDITIONS[sourceEra];
  const dst = ERA_VISUAL_CONDITIONS[targetEra];
  const w = THREE.MathUtils.clamp(weight, 0, 1);

  _colA.setHex(src.foliageHexDark);
  _colB.setHex(dst.foliageHexDark);
  mats.pineFoliageDark.color.copy(_colA).lerp(_colB, w);

  _colA.setHex(src.foliageHexMid);
  _colB.setHex(dst.foliageHexMid);
  mats.pineFoliageMid.color.copy(_colA).lerp(_colB, w);

  mats.wetAsphalt.roughness = THREE.MathUtils.lerp(src.roadRoughness, dst.roadRoughness, w);
  _colA.setHex(0xffffff);
  _colB.setHex(dst.era === 1953 ? 0xcad9da : dst.era === 2052 ? 0xc9b4b4 : 0xffffff);
  mats.wetAsphalt.color.copy(_colA).lerp(_colB, w);

  _colA.setHex(0xffffff);
  _colB.setHex(dst.era === 1920 ? 0xdecbb4 : dst.era === 1953 ? 0xcbe0df : dst.era === 2052 ? 0xc2b0b4 : 0xd0ddec);
  mats.weatheredConcrete.color.copy(_colA).lerp(_colB, w);

  _colA.setHex(0xffffff);
  _colB.setHex(dst.era === 2052 ? 0xd99e8f : dst.era === 1953 ? 0xd6e1e2 : 0xffffff);
  mats.paintedSteelDark.color.copy(_colA).lerp(_colB, w);

  _colA.setHex(src.lampHex);
  _colB.setHex(dst.lampHex);
  mats.sodiumBulb.color.copy(_colA).lerp(_colB, w);
  mats.eraAccent.color.copy(_colA).lerp(_colB, w);

  // Vegetation slight drying / overgrowth shift
  _colA.setHex(0xffffff);
  _colB.setHex(dst.era === 2052 ? 0xa3a18f : dst.era === 1920 ? 0xdac8a6 : 0xffffff);
  mats.grass.color.copy(_colA).lerp(_colB, w);
}
