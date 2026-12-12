import * as THREE from 'three';

export const ANOMALY_FULLSCREEN_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * Photosensitivity-safe (< 1 Hz modulation) GLSL shader rendering atmospheric spacetime seams,
 * CRT phosphor scan waves, or observer mist halos behind the 3D octahedron stage.
 */
export const ANOMALY_FIELD_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uMode; // 0: fracture/chronological, 1: crt/carrier, 2: observer shadow, 3: dream vortex
  uniform vec3 uPrimaryColor;
  uniform vec3 uSecondaryColor;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    vec2 centered = vUv - 0.5;
    float dist = length(centered);
    float angle = atan(centered.y, centered.x);

    // Slow non-strobing temporal modulation (< 0.8 Hz)
    float drift = uTime * 0.45;
    float n = noise(vUv * 4.5 + vec2(drift * 0.25, -drift * 0.18));

    vec3 col = vec3(0.0);
    float alpha = 0.0;

    if (uMode < 0.5) {
      // Chronological fracture iris + phase rings
      float ringA = smoothstep(0.025, 0.0, abs(dist - (0.31 + sin(drift + angle * 4.0) * 0.02)));
      float ringB = smoothstep(0.02, 0.0, abs(dist - (0.42 + cos(drift * 0.8 - angle * 3.0) * 0.025)));
      float seam = smoothstep(0.014, 0.0, abs(centered.x * cos(0.45) - centered.y * sin(0.45) + (n - 0.5) * 0.09));
      col = mix(uPrimaryColor, uSecondaryColor, ringB) * (ringA * 0.55 + ringB * 0.38 + seam * 0.42);
      alpha = (ringA * 0.45 + ringB * 0.32 + seam * 0.32 + (0.08 * n)) * uIntensity;
    } else if (uMode < 1.5) {
      // Electronic CRT / radio carrier standing waves (calm sweep)
      float scan = 0.5 + 0.5 * sin(vUv.y * 120.0 - uTime * 2.4);
      float carrier = smoothstep(0.032, 0.0, abs(centered.y - sin(centered.x * 11.0 + uTime * 0.9) * 0.085));
      float carrierSub = smoothstep(0.028, 0.0, abs(centered.y - cos(centered.x * 7.0 - uTime * 0.65) * 0.11));
      col = uPrimaryColor * carrier * 0.65 + uSecondaryColor * carrierSub * 0.48 + uSecondaryColor * (scan * 0.08);
      alpha = (carrier * 0.46 + carrierSub * 0.34 + scan * 0.09) * uIntensity;
    } else if (uMode < 2.5) {
      // Observer shadow aura & mist halo
      float vig = smoothstep(0.18, 0.72, dist);
      float wisp = n * smoothstep(0.6, 0.15, dist);
      col = mix(vec3(0.02, 0.03, 0.05), uSecondaryColor * 0.55, wisp * 0.6);
      alpha = (vig * 0.55 + wisp * 0.25) * uIntensity;
    } else {
      // Temporal Dream vortex mist
      float spiral = 0.5 + 0.5 * sin(dist * 14.0 - drift * 1.4 + angle * 2.0 + n * 2.2);
      float aura = smoothstep(0.68, 0.1, dist) * spiral;
      col = mix(uPrimaryColor, uSecondaryColor, smoothstep(0.15, 0.55, dist));
      alpha = aura * 0.42 * uIntensity;
    }

    // Soft edge fade so frame borders remain clean
    float edgeFade = smoothstep(0.75, 0.22, dist);
    gl_FragColor = vec4(col, clamp(alpha * edgeFade, 0.0, 0.78));
  }
`;

export const GLOBE_ATMOSPHERE_VERTEX = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewPos;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

export const GLOBE_ATMOSPHERE_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  void main() {
    vec3 viewDir = normalize(vViewPos);
    float rim = 1.0 - max(0.0, dot(viewDir, normalize(vNormal)));
    float glow = pow(rim, 2.8);
    gl_FragColor = vec4(uColor, clamp(glow * 0.55, 0.0, 0.65));
  }
`;

export function createAnomalyFieldMaterial(params: {
  mode: number;
  primaryHex: string;
  secondaryHex: string;
  intensity: number;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: ANOMALY_FULLSCREEN_VERTEX,
    fragmentShader: ANOMALY_FIELD_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: params.intensity },
      uMode: { value: params.mode },
      uPrimaryColor: { value: new THREE.Color(params.primaryHex) },
      uSecondaryColor: { value: new THREE.Color(params.secondaryHex) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}
