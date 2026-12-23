import * as THREE from 'three';
import type { GraphicsPreset, YearKey } from '../../../types/game';
import { getEraAtmospherePalette } from '../../atmosphere/painterlyBackdrops';

export type WeatherCondition =
  | 'rain'
  | 'fog'
  | 'storm'
  | 'indoor_dust'
  | 'underground_damp'
  | 'anomaly';

export interface ColorGradeSpec {
  exposure: number;
  contrast: number;
  saturation: number;
  /** Shadow color balance lift (-0.08..+0.08 per RGB channel) */
  lift: [number, number, number];
  /** Midtone color bias (0.85..1.15 per RGB channel) */
  gamma: [number, number, number];
  /** Highlight gain (0.85..1.25 per RGB channel) */
  gain: [number, number, number];
  vignette: number;
  grain: number;
  bloomStrength: number;
  bloomRadius: number;
  bloomThreshold: number;
}

export interface DirectionalRigSpec {
  colorHex: number;
  intensity: number;
  position: [number, number, number];
}

export interface NoirLightingProfile {
  profileId: string;
  episodeId: string;
  roomId: string;
  era: YearKey;
  weather: WeatherCondition;
  isInterior: boolean;
  /** Motivated primary light (moonlight, sodium spill, window key, or overhead vault rig) */
  key: DirectionalRigSpec;
  /** Opposite-side cool or warm bounce fill for shadow detail without flattening contrast */
  fill: DirectionalRigSpec;
  /** Strong edge-defining backlight separating low-poly character & prop silhouettes */
  rim: DirectionalRigSpec;
  hemi: {
    skyHex: number;
    groundHex: number;
    intensity: number;
  };
  ambient: {
    colorHex: number;
    intensity: number;
  };
  fog: {
    colorHex: number;
    density: number;
  };
  envProbe: {
    zenithHex: number;
    horizonHex: number;
    groundHex: number;
    warmBounceHex: number;
    coolBounceHex: number;
    accentHex: number;
    intensity: number;
  };
  shadow: {
    bias: number;
    normalBias: number;
    radius: number;
    frustumHalfW: number;
    frustumHalfH: number;
  };
  grade: ColorGradeSpec;
  /** Subtle motivated face-fill & silhouette edge-separator tuned per room/era/weather (v1.49.0). */
  characterLight?: CharacterLightSpec;
}

export interface CharacterLightSpec {
  fillColorHex: number;
  fillIntensity: number;
  fillDistance: number;
  rimColorHex: number;
  rimIntensity: number;
  rimDistance: number;
}

/**
 * Computes dedicated soft non-shadow-casting character key-fill & rim lighting
 * tailored to room atmosphere so faces stay readable in forests, tunnels, and low-light interiors.
 */
export function resolveCharacterLightSpec(profile: NoirLightingProfile): CharacterLightSpec {
  if (profile.weather === 'anomaly') {
    return {
      fillColorHex: 0xd9c9a8,
      fillIntensity: 1.9,
      fillDistance: 9.5,
      rimColorHex: profile.rim.colorHex,
      rimIntensity: 2.35,
      rimDistance: 7.5,
    };
  }
  if (profile.weather === 'underground_damp') {
    return {
      fillColorHex: 0xf2cda0,
      fillIntensity: 2.25,
      fillDistance: 9.0,
      rimColorHex: 0x74ced1,
      rimIntensity: 1.9,
      rimDistance: 7.2,
    };
  }
  if (profile.weather === 'indoor_dust') {
    return {
      fillColorHex: profile.era === 1920 ? 0xf5d4a0 : 0xebd7bc,
      fillIntensity: 1.65,
      fillDistance: 9.0,
      rimColorHex: profile.rim.colorHex,
      rimIntensity: 1.55,
      rimDistance: 7.0,
    };
  }
  // Rain / fog / storm exteriors (including S1E1 River Road benchmark)
  return {
    fillColorHex: profile.era === 1920 ? 0xecd0a8 : 0xdbe5ee,
    fillIntensity: 1.85,
    fillDistance: 9.8,
    rimColorHex: profile.rim.colorHex,
    rimIntensity: 2.1,
    rimDistance: 7.6,
  };
}

export interface GraphicsRenderSpec {
  preset: GraphicsPreset;
  maxDpr: number;
  allowShadows: boolean;
  shadowMapSize: number;
  allowPostProcessing: boolean;
  allowBloom: boolean;
  allowTransmission: boolean;
  anisotropyCap: number;
  fogScale: number;
  envIntensityScale: number;
  grainEnabled: boolean;
}

/**
 * Shared Graphics Preset matrix supporting Performance, Balanced, and Cinematic modes.
 * Software WebGL uses cost-only reductions while keeping the exact same scene content & lighting.
 */
export function getGraphicsRenderSpec(
  preset: GraphicsPreset,
  isSoftwareGl = false
): GraphicsRenderSpec {
  if (isSoftwareGl) {
    return {
      preset,
      maxDpr: 1,
      allowShadows: false,
      shadowMapSize: 512,
      allowPostProcessing: false,
      allowBloom: false,
      allowTransmission: false,
      anisotropyCap: 2,
      fogScale: 1.0,
      envIntensityScale: 1.0,
      grainEnabled: false,
    };
  }
  if (preset === 'performance') {
    return {
      preset: 'performance',
      maxDpr: 1.25,
      allowShadows: false,
      shadowMapSize: 512,
      allowPostProcessing: false,
      allowBloom: false,
      allowTransmission: false,
      anisotropyCap: 2,
      fogScale: 0.9,
      envIntensityScale: 0.9,
      grainEnabled: false,
    };
  }
  if (preset === 'cinematic') {
    return {
      preset: 'cinematic',
      maxDpr: 2.0,
      allowShadows: true,
      shadowMapSize: 1536, // Sharp without excessive 4096 VRAM bloat
      allowPostProcessing: true,
      allowBloom: true,
      allowTransmission: true,
      anisotropyCap: 8,
      fogScale: 1.04,
      envIntensityScale: 1.08,
      grainEnabled: true,
    };
  }
  // Balanced (default)
  return {
    preset: 'balanced',
    maxDpr: 1.5,
    allowShadows: true,
    shadowMapSize: 1024,
    allowPostProcessing: true,
    allowBloom: true,
    allowTransmission: false, // Skips full extra transmission pass for smooth mobile/laptop fps
    anisotropyCap: 4,
    fogScale: 1.0,
    envIntensityScale: 1.0,
    grainEnabled: false,
  };
}

const INTERIOR_ROOMS = new Set([
  'desk',
  'window',
  'hall',
  'lab',
  'arcade',
  'office',
  'vault',
  'tunnel',
  'bunker',
  'archive',
  'shed',
  'station',
  'ward',
  'console',
  'chamber',
  'control',
  'boiler',
  'observatory',
]);

export function inferRoomWeather(
  episodeId: string,
  roomId: string,
  year: YearKey
): WeatherCondition {
  if (episodeId === 's3e5' || episodeId === 's2e5' || roomId === 'chamber') return 'anomaly';
  if (roomId === 'bend' || roomId === 'treeline') return year === 1920 ? 'fog' : 'rain';
  if (roomId === 'mast') return 'storm';
  if (roomId === 'door' || roomId === 'rafters') return 'fog';
  if (roomId === 'tunnel' || roomId === 'bunker' || roomId === 'vault' || roomId === 'boiler') {
    return 'underground_damp';
  }
  if (INTERIOR_ROOMS.has(roomId)) return 'indoor_dust';
  return 'rain';
}

/**
 * Reusable Cinematic Lighting Director (v1.48.2 — Noir Render Pipeline).
 * Resolves unique motivated Key, Fill, Rim, Hemisphere, Fog, Environment Probe,
 * Shadow & Color Grading specs per (episode, room, era, weather).
 *
 * S1E1 (`bend`, `treeline`) profiles are benchmarked directly against the game's
 * original landscape key art: deep slate-teal night atmosphere, wet asphalt sheen,
 * amber sodium key pools, and cool cyan-steel silhouette rim light.
 */
export function resolveLightingProfile(
  episodeId: string,
  roomId: string,
  year: YearKey,
  weatherOverride?: WeatherCondition
): NoirLightingProfile {
  const pal = getEraAtmospherePalette(year);
  const weather = weatherOverride ?? inferRoomWeather(episodeId, roomId, year);
  const isInterior = weather === 'indoor_dust' || weather === 'underground_damp' || weather === 'anomaly';

  // Era-calibrated base color grade (subtle filmic separation, never crushed black)
  const eraGrade: Record<YearKey, ColorGradeSpec> = {
    1920: {
      exposure: 1.12,
      contrast: 1.07,
      saturation: 0.9,
      lift: [0.014, 0.006, -0.004],
      gamma: [1.03, 1.0, 0.96],
      gain: [1.06, 0.98, 0.88],
      vignette: 0.34,
      grain: 0.026,
      bloomStrength: 0.24,
      bloomRadius: 0.42,
      bloomThreshold: 0.86,
    },
    1953: {
      exposure: 1.14,
      contrast: 1.06,
      saturation: 0.92,
      lift: [-0.006, 0.01, 0.014],
      gamma: [0.97, 1.02, 1.02],
      gain: [0.94, 1.03, 1.04],
      vignette: 0.3,
      grain: 0.02,
      bloomStrength: 0.22,
      bloomRadius: 0.38,
      bloomThreshold: 0.88,
    },
    1986: {
      exposure: 1.16,
      contrast: 1.09,
      saturation: 0.96,
      lift: [-0.008, 0.004, 0.016],
      gamma: [0.99, 1.01, 1.02],
      gain: [1.05, 1.01, 0.96],
      vignette: 0.32,
      grain: 0.018,
      bloomStrength: 0.26,
      bloomRadius: 0.44,
      bloomThreshold: 0.84,
    },
    2019: {
      exposure: 1.15,
      contrast: 1.08,
      saturation: 0.9,
      lift: [-0.008, 0.0, 0.018],
      gamma: [0.96, 1.0, 1.04],
      gain: [0.95, 1.02, 1.08],
      vignette: 0.28,
      grain: 0.012,
      bloomStrength: 0.24,
      bloomRadius: 0.4,
      bloomThreshold: 0.86,
    },
  };

  const baseGrade = eraGrade[year] ?? eraGrade[1986];

  // ---------------------------------------------------------------------------
  // BENCHMARK SHOWCASE: S1 E1 — River Road ('bend' & 'treeline')
  // Directly matched to key_art_landscape_1797657941973.jpg & scene_river_road
  // ---------------------------------------------------------------------------
  if (episodeId === 's1e1' && roomId === 'bend') {
    return {
      profileId: 's1e1:bend:1986:rain',
      episodeId,
      roomId,
      era: year,
      weather,
      isInterior: false,
      // Motivated high moonlight angled slightly behind-left to gleam off wet asphalt facets
      key: { colorHex: 0xb2dceb, intensity: 1.72, position: [10, 13.5, 8.5] },
      // Warm amber bounce representing sodium scatter off the wet road shoulder
      fill: { colorHex: 0xe6aa5a, intensity: 0.62, position: [-11, 5.2, 7.5] },
      // Crisp cyan-steel rim light from valley mist cutting clean silhouettes around coat, bike & cruiser
      rim: { colorHex: 0x7ae6db, intensity: 1.34, position: [-4, 6.4, -10.5] },
      hemi: { skyHex: 0x3f6b7c, groundHex: 0x162226, intensity: 0.92 },
      ambient: { colorHex: 0x172c38, intensity: 0.24 },
      fog: { colorHex: 0x0d1f2a, density: 0.034 },
      envProbe: {
        zenithHex: 0x0b1824,
        horizonHex: 0x284e5e,
        groundHex: 0x0d1418,
        warmBounceHex: 0xf4b961,
        coolBounceHex: 0x7bc2d4,
        accentHex: 0x7ae6db,
        intensity: 0.98,
      },
      shadow: {
        bias: -0.00035,
        normalBias: 0.025,
        radius: 2.8,
        frustumHalfW: 16.5,
        frustumHalfH: 10.5,
      },
      grade: {
        ...baseGrade,
        exposure: 1.24,
        contrast: 1.12,
        bloomStrength: 0.3,
        bloomThreshold: 0.8,
      },
    };
  }

  if (episodeId === 's1e1' && roomId === 'treeline') {
    return {
      profileId: 's1e1:treeline:1986:rain',
      episodeId,
      roomId,
      era: year,
      weather,
      isInterior: false,
      key: { colorHex: 0xa2cde0, intensity: 1.56, position: [-9, 13, 8] },
      // Substation cyan atmospheric fill from east edge
      fill: { colorHex: 0x67c5c7, intensity: 0.64, position: [12, 4.5, 4] },
      // Cool silver-teal rim cutting pine tiers and investigator backpack
      rim: { colorHex: 0x7ae6db, intensity: 1.32, position: [3, 7, -11] },
      hemi: { skyHex: 0x325b69, groundHex: 0x151c19, intensity: 0.88 },
      ambient: { colorHex: 0x14282f, intensity: 0.22 },
      fog: { colorHex: 0x0c1c24, density: 0.039 },
      envProbe: {
        zenithHex: 0x09151d,
        horizonHex: 0x224752,
        groundHex: 0x101412,
        warmBounceHex: 0xebb05f,
        coolBounceHex: 0x74d1d4,
        accentHex: 0x7ae6db,
        intensity: 0.94,
      },
      shadow: {
        bias: -0.00035,
        normalBias: 0.025,
        radius: 2.8,
        frustumHalfW: 16,
        frustumHalfH: 10,
      },
      grade: {
        ...baseGrade,
        exposure: 1.22,
        contrast: 1.11,
        lift: [-0.009, 0.008, 0.014],
        bloomStrength: 0.28,
        bloomThreshold: 0.82,
      },
    };
  }

  // ---------------------------------------------------------------------------
  // SHARED PROFILES ACROSS ALL REMAINING 14 EPISODES & 21 ROOMS
  // ---------------------------------------------------------------------------
  if (weather === 'anomaly') {
    return {
      profileId: `${episodeId}:${roomId}:${year}:anomaly`,
      episodeId,
      roomId,
      era: year,
      weather,
      isInterior: true,
      key: { colorHex: pal.moonHex, intensity: 1.38, position: [6, 10, 7] },
      fill: { colorHex: pal.sodiumHex, intensity: 0.48, position: [-9, 4.5, 6] },
      rim: { colorHex: pal.anomalyHex, intensity: 1.46, position: [0, 5.2, -9] },
      hemi: { skyHex: 0x2a2d44, groundHex: 0x13111c, intensity: 0.76 },
      ambient: { colorHex: 0x191b2a, intensity: 0.22 },
      fog: { colorHex: 0x0d101b, density: 0.042 },
      envProbe: {
        zenithHex: 0x0b0e1c,
        horizonHex: 0x292d4a,
        groundHex: 0x0f0e14,
        warmBounceHex: pal.sodiumHex,
        coolBounceHex: pal.anomalyHex,
        accentHex: 0x9b7ee0,
        intensity: 0.98,
      },
      shadow: {
        bias: -0.0004,
        normalBias: 0.024,
        radius: 2.6,
        frustumHalfW: 15,
        frustumHalfH: 9.5,
      },
      grade: {
        ...baseGrade,
        exposure: Math.max(baseGrade.exposure + 0.05, 1.2),
        contrast: 1.12,
        bloomStrength: 0.3,
        bloomThreshold: 0.8,
      },
    };
  }

  if (weather === 'underground_damp') {
    return {
      profileId: `${episodeId}:${roomId}:${year}:underground_damp`,
      episodeId,
      roomId,
      era: year,
      weather,
      isInterior: true,
      key: { colorHex: pal.sodiumHex, intensity: 1.32, position: [5, 8.5, 6.5] },
      fill: { colorHex: 0x4f929a, intensity: 0.56, position: [-9, 4.0, 5] },
      rim: { colorHex: 0x7ae6db, intensity: 1.32, position: [0, 4.8, -8.5] },
      hemi: { skyHex: 0x24383d, groundHex: 0x121514, intensity: 0.74 },
      ambient: { colorHex: 0x142022, intensity: 0.23 },
      fog: { colorHex: 0x091114, density: 0.044 },
      envProbe: {
        zenithHex: 0x0a1316,
        horizonHex: 0x1d3438,
        groundHex: 0x0d1010,
        warmBounceHex: pal.sodiumHex,
        coolBounceHex: 0x5bb2b0,
        accentHex: 0x7ae6db,
        intensity: 0.94,
      },
      shadow: {
        bias: -0.0004,
        normalBias: 0.024,
        radius: 2.5,
        frustumHalfW: 15,
        frustumHalfH: 9.5,
      },
      grade: {
        ...baseGrade,
        exposure: Math.max(baseGrade.exposure + 0.06, 1.2),
        contrast: 1.11,
        bloomStrength: 0.29,
        bloomThreshold: 0.8,
        vignette: Math.min(0.4, baseGrade.vignette + 0.04),
      },
    };
  }

  if (weather === 'indoor_dust') {
    // Cozy warm practical desk/arcade interior contrasted with cool window exterior spill
    const warmWindowKey = roomId === 'arcade' ? 0x79c9d4 : pal.sodiumHex;
    const fillCol = roomId === 'arcade' ? pal.sodiumHex : pal.moonHex;
    return {
      profileId: `${episodeId}:${roomId}:${year}:indoor_dust`,
      episodeId,
      roomId,
      era: year,
      weather,
      isInterior: true,
      key: { colorHex: warmWindowKey, intensity: 1.44, position: [-7.5, 9.5, 7.5] },
      fill: { colorHex: fillCol, intensity: 0.58, position: [9, 4.8, 6.2] },
      rim: { colorHex: pal.moonHex, intensity: 1.28, position: [1.5, 5.2, -9] },
      hemi: { skyHex: year === 1920 ? 0x4b3b29 : 0x354d58, groundHex: 0x1c1714, intensity: 0.8 },
      ambient: { colorHex: year === 1920 ? 0x261d14 : 0x19232c, intensity: 0.24 },
      fog: { colorHex: pal.fogHex, density: 0.028 },
      envProbe: {
        zenithHex: year === 1920 ? 0x1a130c : 0x101c26,
        horizonHex: year === 1920 ? 0x443220 : 0x28434e,
        groundHex: 0x17120e,
        warmBounceHex: pal.sodiumHex,
        coolBounceHex: pal.moonHex,
        accentHex: pal.anomalyHex,
        intensity: 0.94,
      },
      shadow: {
        bias: -0.00038,
        normalBias: 0.025,
        radius: 2.6,
        frustumHalfW: 15,
        frustumHalfH: 9.5,
      },
      grade: {
        ...baseGrade,
        exposure: Math.max(baseGrade.exposure + 0.04, 1.2),
        contrast: 1.11,
        bloomStrength: 0.28,
        bloomThreshold: 0.81,
      },
    };
  }

  // Storm / Fog / Rain exterior default across remaining rooms ('door', 'rafters', 'mast')
  const stormBoost = weather === 'storm' ? 1.12 : 1.0;
  return {
    profileId: `${episodeId}:${roomId}:${year}:${weather}`,
    episodeId,
    roomId,
    era: year,
    weather,
    isInterior,
    key: { colorHex: pal.moonHex, intensity: 1.56 * stormBoost, position: [10, 13, 8.5] },
    fill: { colorHex: pal.sodiumHex, intensity: 0.5, position: [-10, 4.8, 7] },
    rim: { colorHex: pal.anomalyHex, intensity: 1.32, position: [-2.5, 6.2, -10.5] },
    hemi: { skyHex: 0x345562, groundHex: 0x151d1a, intensity: 0.84 },
    ambient: { colorHex: 0x16252c, intensity: 0.23 },
    fog: { colorHex: pal.fogHex, density: weather === 'fog' ? 0.04 : 0.033 },
    envProbe: {
      zenithHex: 0x0b1620,
      horizonHex: 0x23404c,
      groundHex: 0x101312,
      warmBounceHex: pal.sodiumHex,
      coolBounceHex: pal.moonHex,
      accentHex: pal.anomalyHex,
      intensity: 0.96,
    },
    shadow: {
      bias: -0.00035,
      normalBias: 0.025,
      radius: 2.8,
      frustumHalfW: 16,
      frustumHalfH: 10,
    },
    grade: {
      ...baseGrade,
      exposure: Math.max(baseGrade.exposure + 0.04, 1.22),
      contrast: 1.12,
      bloomStrength: 0.3,
      bloomThreshold: 0.8,
    },
  };
}

/**
 * Generates a custom zero-dependency noir PMREM environment probe tailored to the room's
 * sky, horizon haze, ground bounce, sodium lamp card, and cool moonlight card.
 * Gives wet asphalt, brass, puddles, glass, and cruiser paint believable color-temperature
 * reflections instead of a generic white studio box.
 */
export function createNoirEnvironmentMap(
  renderer: THREE.WebGLRenderer,
  profile: NoirLightingProfile
): { texture: THREE.Texture; dispose: () => void } {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // High-dynamic-range atmospheric sky dome (zenith -> horizon mist -> wet ground bounce -> lunar corona)
  const keyDir = new THREE.Vector3(
    profile.key.position[0],
    profile.key.position[1],
    profile.key.position[2]
  ).normalize();
  const domeGeo = trackGeo(new THREE.SphereGeometry(24, 24, 16));
  const domeMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: {
        uZenith: { value: new THREE.Color(profile.envProbe.zenithHex) },
        uHorizon: { value: new THREE.Color(profile.envProbe.horizonHex).multiplyScalar(1.18) },
        uGround: { value: new THREE.Color(profile.envProbe.groundHex) },
        uKeyDir: { value: keyDir },
        uMoonColor: { value: new THREE.Color(profile.envProbe.coolBounceHex) },
        uWarmBounce: { value: new THREE.Color(profile.envProbe.warmBounceHex) },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        uniform vec3 uKeyDir;
        uniform vec3 uMoonColor;
        uniform vec3 uWarmBounce;
        varying vec3 vDir;
        void main() {
          float h = vDir.y;
          vec3 col = h >= 0.0
            ? mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.68))
            : mix(uHorizon * 0.72, uGround, pow(clamp(-h, 0.0, 1.0), 0.52));

          // Soft Mie horizon scatter band for natural twilight/night reflections on puddles & steel
          float band = exp(-abs(h - 0.04) * 7.5);
          col += mix(uMoonColor, uWarmBounce, 0.28) * band * 0.42;

          // HDR celestial key disc & atmospheric halo (>1.0 radiance feeds crisp specular lobes)
          float sunDot = max(0.0, dot(vDir, uKeyDir));
          float halo = pow(sunDot, 12.0) * 1.15;
          float disc = smoothstep(0.985, 0.996, sunDot) * 6.5;
          col += uMoonColor * (halo + disc);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.BackSide,
    })
  );
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  // Calibrated HDR emissive softbox bounce cards matching motivated key/rim/sodium/cyan lamps
  const addBounceCard = (
    colorHex: number,
    intensity: number,
    w: number,
    h: number,
    pos: [number, number, number],
    lookAt: [number, number, number] = [0, 0, 0]
  ) => {
    const col = new THREE.Color(colorHex).multiplyScalar(intensity);
    const m = trackMat(new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
    const mesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, h)), m);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
  };

  // Overhead skylight strip for smooth clearcoat sheen on cars, asphalt & wet jackets
  addBounceCard(profile.envProbe.coolBounceHex, 2.4, 14, 7, [0, 16, 2]);
  // Primary cool moon/sky specular card
  addBounceCard(profile.envProbe.coolBounceHex, 3.8, 12, 5.5, [7, 8, 6]);
  // Warm sodium practical lamp specular card
  addBounceCard(profile.envProbe.warmBounceHex, 5.2, 6, 4.5, [-8, 5, 4]);
  // Strong silhouette cyan/anomaly back rim card
  addBounceCard(profile.envProbe.accentHex, 2.8, 9, 3.5, [0, 4.8, -10.5]);
  // Secondary amber grazing bounce
  addBounceCard(profile.envProbe.warmBounceHex, 2.6, 6.5, 3, [10, 3.5, -3]);
  // Soft cool wet-ground upward bounce so undersides never go flat black
  addBounceCard(profile.envProbe.horizonHex, 0.9, 18, 18, [0, -10, 0], [0, 0, 0]);

  const rt = pmrem.fromScene(envScene, 0.025);
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
  pmrem.dispose();

  return {
    texture: rt.texture,
    dispose: () => {
      rt.dispose();
    },
  };
}

/**
 * Single-pass calibrated noir color-grading & vignette shader used by EffectComposer
 * for Balanced & Cinematic presets (runs once at the end of the pipeline after bloom).
 */
export function createNoirGradingShader(grade: ColorGradeSpec, grainEnabled: boolean) {
  return {
    uniforms: {
      tDiffuse: { value: null },
      uContrast: { value: grade.contrast },
      uSaturation: { value: grade.saturation },
      uLift: { value: new THREE.Vector3(grade.lift[0], grade.lift[1], grade.lift[2]) },
      uGamma: { value: new THREE.Vector3(grade.gamma[0], grade.gamma[1], grade.gamma[2]) },
      uGain: { value: new THREE.Vector3(grade.gain[0], grade.gain[1], grade.gain[2]) },
      uVignette: { value: grade.vignette },
      uGrain: { value: grainEnabled ? grade.grain : 0.0 },
      uTime: { value: 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform float uContrast;
      uniform float uSaturation;
      uniform vec3 uLift;
      uniform vec3 uGamma;
      uniform vec3 uGain;
      uniform float uVignette;
      uniform float uGrain;
      uniform float uTime;
      varying vec2 vUv;

      float hash12(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }

      void main() {
        vec4 texel = texture2D(tDiffuse, vUv);
        vec3 col = max(vec3(0.0), texel.rgb);

        // Lift / Gamma / Gain filmic balance
        col = col * uGain + uLift * (1.0 - col);
        col = pow(max(col, vec3(0.0)), vec3(1.0) / max(uGamma, vec3(0.5)));

        // Controlled contrast around sRGB mid-grey pivot (runs after OutputPass so HDR rolloff is preserved)
        col = clamp((col - 0.45) * uContrast + 0.45, 0.0, 1.0);

        // Saturation
        float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
        col = mix(vec3(luma), col, uSaturation);

        // Soft optical vignette framing the horizon
        vec2 centered = (vUv - 0.5) * vec2(1.18, 1.05);
        float dist = dot(centered, centered);
        float vig = 1.0 - smoothstep(0.22, 0.95, dist) * uVignette;
        col *= vig;

        // Subtle animated 35mm film grain (zero when reducedMotion or Performance/Balanced)
        if (uGrain > 0.001) {
          float n = (hash12(vUv * 512.0 + fract(uTime * 17.3)) - 0.5) * uGrain;
          col = clamp(col + vec3(n), 0.0, 1.0);
        }

        gl_FragColor = vec4(col, texel.a);
      }
    `,
  };
}

/**
 * Software/fallback Canvas2D grading approximation matching `ColorGradeSpec`
 * so Photo Mode captures remain visually calibrated even when EffectComposer is skipped.
 */
export function buildFallbackCanvasGradeFilter(grade: ColorGradeSpec): {
  cssFilter: string;
  vignetteOpacity: number;
} {
  const c = Math.round(grade.contrast * 100);
  const s = Math.round(grade.saturation * 100);
  const b = Math.round(Math.min(1.25, Math.max(0.8, grade.exposure * 0.92)) * 100);
  return {
    cssFilter: `brightness(${b}%) contrast(${c}%) saturate(${s}%)`,
    vignetteOpacity: grade.vignette * 0.85,
  };
}
