import { soundEngine } from '../audio/soundEngine';
import { computeSpatialAudioMix } from './explorationEngine';
import type { ExplorationSceneDef, SurfaceMaterial } from '../types/exploration';

export function triggerExplorationFootstep(
  surface: SurfaceMaterial,
  playerX: number,
  brisk: boolean
) {
  const pan = Math.max(-0.65, Math.min(0.65, (playerX - 50) / 70));
  soundEngine.playSurfaceFootstep(surface, pan, brisk);
}

export function triggerNearbyEmitterCue(
  scene: ExplorationSceneDef,
  playerX: number,
  playerDepth: number
) {
  const channels = computeSpatialAudioMix(scene, playerX, playerDepth);
  let loudest = channels[0];
  for (const ch of channels) {
    if (!loudest || ch.gain > loudest.gain) loudest = ch;
  }
  if (!loudest || loudest.gain < 0.05) return;

  const hzByKind: Record<ExplorationSceneDef['audioEmitters'][number]['kind'], number> = {
    wire_hum: 120,
    streetlight: 180,
    water_lap: 95,
    rain_canopy: 240,
    machinery: 68,
    arcade_hum: 86.6,
    tube_buzz: 120,
    echo_drone: 86.6,
  };
  soundEngine.playSpatialEmitterBuzz(hzByKind[loudest.kind], loudest.gain, loudest.pan);
}
