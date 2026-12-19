import * as THREE from 'three';

/**
 * Shared software-WebGL detection regex across all Three.js viewports.
 * Matches headless/virtualized renderers (SwiftShader, llvmpipe, softpipe, Mesa offscreen, WARP).
 */
export const SOFTWARE_WEBGL_REGEX = /SwiftShader|llvmpipe|softpipe|Software|Basic Render|mesa offscreen/i;

/**
 * Detect whether an existing WebGL context runs on a software rasterizer.
 * Used exclusively to cap pixel ratio / shadows / antialiasing cost — never to alter scene content.
 */
export function isSoftwareWebGLContext(
  gl: WebGLRenderingContext | WebGL2RenderingContext
): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const unmasked = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? '');
      if (unmasked) return SOFTWARE_WEBGL_REGEX.test(unmasked);
    }
    return SOFTWARE_WEBGL_REGEX.test(String(gl.getParameter(gl.RENDERER) ?? ''));
  } catch {
    return false;
  }
}

/**
 * Probe WebGL renderer capabilities with an ephemeral canvas and immediately release
 * the probe context via WEBGL_lose_context so browsers never hit context limits.
 */
export function isSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return false;
    const isSw = isSoftwareWebGLContext(gl);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return isSw;
  } catch {
    return false;
  }
}

/**
 * Attach webglcontextlost / webglcontextrestored handlers consistently and return a cleanup callback.
 */
export function attachWebGLContextHandlers(
  canvas: HTMLCanvasElement,
  handlers: {
    onLost: (event: Event) => void;
    onRestored?: () => void;
  }
): () => void {
  const handleLost = (e: Event) => {
    e.preventDefault();
    handlers.onLost(e);
  };
  const handleRestored = () => {
    handlers.onRestored?.();
  };
  canvas.addEventListener('webglcontextlost', handleLost);
  canvas.addEventListener('webglcontextrestored', handleRestored);
  return () => {
    canvas.removeEventListener('webglcontextlost', handleLost);
    canvas.removeEventListener('webglcontextrestored', handleRestored);
  };
}

/**
 * Safely dispose unique BufferGeometries, Materials, and embedded material texture maps
 * beneath any Object3D tree (idempotent, guards shared references via Set deduplication).
 */
export function disposeThreeObjectTree(root: THREE.Object3D | null | undefined): void {
  if (!root) return;
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && typeof mesh.geometry.dispose === 'function') {
      geometries.add(mesh.geometry);
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      for (const m of mat) {
        if (m) materials.add(m);
      }
    } else if (mat) {
      materials.add(mat);
    }
  });

  for (const mat of materials) {
    for (const value of Object.values(mat)) {
      if (value instanceof THREE.Texture) {
        textures.add(value);
      }
    }
    mat.dispose();
  }
  for (const tex of textures) tex.dispose();
  for (const geo of geometries) geo.dispose();
}
