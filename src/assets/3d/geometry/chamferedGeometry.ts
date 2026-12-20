import * as THREE from 'three';
import { createSeededRng } from '../../atmosphere/painterlyBackdrops';

/**
 * Shared procedural chamfered / beveled geometry helpers (v1.48.2 — Noir Render Pipeline).
 * Keeps intentional faceted Low-Poly Temporal Noir silhouettes crisp while allowing
 * selective prop edges to catch motivated sodium key and cool moonlight rim highlights.
 */

export function createBeveledBoxGeometry(
  width: number,
  height: number,
  depth: number,
  bevelSize = 0.025,
  bevelSegments = 1
): THREE.BufferGeometry {
  const b = Math.min(bevelSize, width * 0.22, height * 0.22, depth * 0.22);
  if (b <= 0.002) {
    return new THREE.BoxGeometry(width, height, depth);
  }
  const hw = Math.max(0.01, width * 0.5 - b);
  const hh = Math.max(0.01, height * 0.5 - b);

  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  const extrudeDepth = Math.max(0.01, depth - b * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeDepth,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelOffset: 0,
    bevelSegments: Math.max(1, Math.min(2, bevelSegments)),
    curveSegments: 1,
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates an organic multi-lobed rain puddle shape rather than a uniform circle/oval,
 * mapped cleanly to flat horizontal XZ space for realistic sodium/sky sheen reflections.
 */
export function createIrregularPuddleGeometry(
  seed: number,
  radiusX: number,
  radiusZ: number,
  segments = 20
): THREE.BufferGeometry {
  const rand = createSeededRng(seed);
  const shape = new THREE.Shape();
  const lobeA = 2 + Math.floor(rand() * 2);
  const lobeB = 3 + Math.floor(rand() * 3);
  const phaseA = rand() * Math.PI * 2;
  const phaseB = rand() * Math.PI * 2;

  for (let i = 0; i < segments; i++) {
    const t = (i / segments) * Math.PI * 2;
    const wobble =
      1 +
      Math.sin(t * lobeA + phaseA) * 0.16 +
      Math.cos(t * lobeB + phaseB) * 0.11 +
      (rand() - 0.5) * 0.08;
    const px = Math.cos(t) * radiusX * wobble;
    const py = Math.sin(t) * radiusZ * wobble;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  shape.closePath();

  const geo = new THREE.ShapeGeometry(shape, 1);
  geo.rotateX(-Math.PI / 2);

  // Normalize UVs into [0..1] across puddle bounds so ripple normal maps scale evenly
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    uv[i * 2] = (x / Math.max(0.2, radiusX * 2.4)) + 0.5;
    uv[i * 2 + 1] = (z / Math.max(0.2, radiusZ * 2.4)) + 0.5;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a soft feathered radial contact-shadow / ambient-occlusion grounding decal
 * with polygonOffset to prevent coplanar Z-fighting on wet roads or interior floors.
 */
export function createContactShadowPlane(
  radiusX: number,
  radiusZ: number,
  texture: THREE.Texture,
  opacity = 0.46
): { mesh: THREE.Mesh; geometry: THREE.BufferGeometry; material: THREE.Material } {
  const geometry = new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 1;
  return { mesh, geometry, material };
}

/**
 * Generates a smooth soft-edged volumetric light cone material with Fresnel edge
 * attenuation and vertical distance falloff — avoiding harsh low-poly cone seams.
 */
export function createVolumetricShaftMaterial(
  colorHex: number,
  opacity = 0.14
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        // Vertical taper: bright near bulb apex (vUv.y ~ 1), feathered cleanly into mist near ground
        float vert = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.82, vUv.y) * (0.45 + 0.55 * vUv.y);
        // Edge softness: hide silhouette edge seams of the cone geometry
        float facing = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float fresnelSoft = pow(facing, 1.65);
        float alpha = uOpacity * vert * fresnelSoft;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * Soft elliptical ground light-pool decal for practical sodium lamps, bicycle lamps,
 * or console glows — mimics indirect bounced glow without extra expensive lights.
 */
export function createGroundLightPoolMaterial(
  colorHex: number,
  opacity = 0.22
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float d = length((vUv - 0.5) * 2.0);
        float falloff = pow(max(0.0, 1.0 - d), 2.2);
        float alpha = falloff * uOpacity;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}
