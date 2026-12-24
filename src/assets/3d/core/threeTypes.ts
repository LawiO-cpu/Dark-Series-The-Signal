import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';

/**
 * Strongly typed uniform map for the combined AAA cinematic finishing shader.
 * Satisfies `@types/three` `THREE.IUniform<T>` without untyped dictionary casts.
 */
export interface AAACinematicsUniforms extends Record<string, THREE.IUniform<unknown>> {
  tDiffuse: THREE.IUniform<THREE.Texture | null>;
  uContrast: THREE.IUniform<number>;
  uSaturation: THREE.IUniform<number>;
  uLift: THREE.IUniform<THREE.Vector3>;
  uGamma: THREE.IUniform<THREE.Vector3>;
  uGain: THREE.IUniform<THREE.Vector3>;
  uVignette: THREE.IUniform<number>;
  uGrain: THREE.IUniform<number>;
  uVelocity: THREE.IUniform<THREE.Vector2>;
  uChromatic: THREE.IUniform<number>;
  uTime: THREE.IUniform<number>;
}

/**
 * Typed ShaderMaterial preserving exact uniform value types at compile time.
 */
export type TypedShaderMaterial<TUniforms extends Record<string, THREE.IUniform<unknown>>> =
  THREE.ShaderMaterial & { uniforms: TUniforms };

export function createTypedShaderMaterial<TUniforms extends Record<string, THREE.IUniform<unknown>>>(
  params: Omit<THREE.ShaderMaterialParameters, 'uniforms'> & { uniforms: TUniforms }
): TypedShaderMaterial<TUniforms> {
  return new THREE.ShaderMaterial(params) as TypedShaderMaterial<TUniforms>;
}

/**
 * Deduplicated typed GPU resource collector.
 * Prevents double-disposal of shared geometries, materials, and textures.
 */
export class TypedDisposableRegistry {
  readonly geometries = new Set<THREE.BufferGeometry>();
  readonly materials = new Set<THREE.Material>();
  readonly textures = new Set<THREE.Texture>();
  private readonly callbacks: Array<() => void> = [];

  geo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.add(g);
    return g;
  }

  mat<T extends THREE.Material>(m: T): T {
    this.materials.add(m);
    return m;
  }

  tex<T extends THREE.Texture>(t: T): T {
    this.textures.add(t);
    return t;
  }

  onDispose(fn: () => void): void {
    this.callbacks.push(fn);
  }

  dispose(): void {
    for (let i = this.callbacks.length - 1; i >= 0; i -= 1) {
      this.callbacks[i]();
    }
    this.callbacks.length = 0;
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
    this.geometries.clear();
    this.materials.clear();
    this.textures.clear();
  }
}

export interface TransformGeometryEntry {
  geometry: THREE.BufferGeometry;
  matrix: THREE.Matrix4;
  /** Disposes `geometry` after cloning/normalizing (default true). */
  disposeSource?: boolean;
}

/**
 * Safely transforms and merges compatible static geometries into a single draw call
 * using Three.js `BufferGeometryUtils.mergeGeometries`.
 * Normalizes indexed vs non-indexed buffers and guarantees matching attributes
 * (`position`, `normal`, `uv`) so merges succeed deterministically.
 */
export function mergeGeometriesByTransform(
  entries: TransformGeometryEntry[]
): THREE.BufferGeometry | null {
  if (entries.length === 0) return null;

  const prepared: THREE.BufferGeometry[] = [];
  for (const entry of entries) {
    const src = entry.geometry;
    const g = src.index ? src.toNonIndexed() : src.clone();
    g.applyMatrix4(entry.matrix);

    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    // Strip optional mismatched attributes (e.g. color/tangent) before merging
    for (const attrName of Object.keys(g.attributes)) {
      if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
        g.deleteAttribute(attrName);
      }
    }
    // Ensure `uv` exists if any sibling has it
    if (!g.getAttribute('uv')) {
      const count = g.getAttribute('position').count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }

    prepared.push(g);
    if (entry.disposeSource !== false) {
      src.dispose();
    }
  }

  const merged = mergeGeometries(prepared, false);
  for (const g of prepared) g.dispose();
  if (!merged) return null;
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

let rectAreaLightInitialized = false;

/**
 * Initializes `RectAreaLightUniformsLib` once for physically accurate rectangular
 * area lighting (e.g., arcade CRT glow, lit doorway slivers, fluorescent strips).
 */
export function ensureRectAreaLightInit(): void {
  if (rectAreaLightInitialized) return;
  try {
    RectAreaLightUniformsLib.init();
    rectAreaLightInitialized = true;
  } catch {
    // Safe no-op in headless/restricted contexts
  }
}

export function createPracticalRectLight(params: {
  color: THREE.ColorRepresentation;
  intensity: number;
  width: number;
  height: number;
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
  name?: string;
}): THREE.RectAreaLight {
  ensureRectAreaLightInit();
  const light = new THREE.RectAreaLight(params.color, params.intensity, params.width, params.height);
  light.position.copy(params.position);
  light.lookAt(params.lookAt);
  if (params.name) light.name = params.name;
  return light;
}

export interface LocalReflectionProbe {
  texture: THREE.Texture;
  dispose: () => void;
}

/**
 * Captures one static localized `CubeCamera` reflection probe and converts it
 * through `PMREMGenerator.fromCubemap` for scene-accurate wet asphalt, cruiser
 * clearcoat, and glass reflections. Zero per-frame cost after initial capture.
 */
export function captureLocalReflectionProbe(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  position: THREE.Vector3,
  options?: {
    resolution?: number;
    near?: number;
    far?: number;
    exclude?: THREE.Object3D[];
  }
): LocalReflectionProbe | null {
  const resolution = options?.resolution ?? 128;
  const near = options?.near ?? 0.25;
  const far = options?.far ?? 90;
  const exclude = options?.exclude ?? [];

  let cubeRt: THREE.WebGLCubeRenderTarget | null = null;
  let pmrem: THREE.PMREMGenerator | null = null;
  let pmremRt: THREE.WebGLRenderTarget | null = null;
  const hidden: Array<{ obj: THREE.Object3D; prev: boolean }> = [];

  try {
    for (const obj of exclude) {
      hidden.push({ obj, prev: obj.visible });
      obj.visible = false;
    }

    cubeRt = new THREE.WebGLCubeRenderTarget(resolution, {
      type: THREE.HalfFloatType,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
    });
    const cubeCam = new THREE.CubeCamera(near, far, cubeRt);
    cubeCam.position.copy(position);
    cubeCam.update(renderer, scene);

    pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileCubemapShader();
    pmremRt = pmrem.fromCubemap(cubeRt.texture);
    cubeRt.dispose();
    cubeRt = null;
    pmrem.dispose();
    pmrem = null;

    const finalRt = pmremRt;
    return {
      texture: finalRt.texture,
      dispose: () => {
        finalRt.dispose();
      },
    };
  } catch {
    cubeRt?.dispose();
    pmrem?.dispose();
    pmremRt?.dispose();
    return null;
  } finally {
    for (const entry of hidden) {
      entry.obj.visible = entry.prev;
    }
  }
}
