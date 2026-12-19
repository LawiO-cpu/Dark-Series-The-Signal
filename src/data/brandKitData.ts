import { EPISODES } from './episodes';
import { APP_VERSION } from '../config/appRelease';
import { SEASON_VISUAL_IDENTITY } from '../logic/shareStudioEngine';
import type { YearKey } from '../types/game';

export type BrandArtClassification =
  | 'concept_key_art'
  | 'in_game_visual_asset'
  | 'brand_vector'
  | 'platform_icon'
  | 'gameplay_screenshot_capture';

export interface BrandLogoSpec {
  id: 'primary' | 'wordmark' | 'monochrome' | 'emblem';
  label: string;
  usage: string;
  svgPath: string;
  width: number;
  height: number;
  transparentSafe: boolean;
  recommendedMinPx: number;
  notes: string;
}

export const BRAND_LOGOS: BrandLogoSpec[] = [
  {
    id: 'primary',
    label: 'Primary Lockup',
    usage: 'Key art, press headers, trailers, storefront hero banners',
    svgPath: '/brand/logo-primary.svg',
    width: 1200,
    height: 320,
    transparentSafe: true,
    recommendedMinPx: 260,
    notes: 'Full emblem + Cormorant Garamond wordmark + 86.6 FM divider rule. Maintain 1× emblem-radius clear space.',
  },
  {
    id: 'wordmark',
    label: 'Secondary Wordmark',
    usage: 'Horizontal headers, episode cards, credits, web navigation',
    svgPath: '/brand/logo-wordmark.svg',
    width: 960,
    height: 180,
    transparentSafe: true,
    recommendedMinPx: 220,
    notes: 'Centered typographic lockup with faceted triangle ornament for wide or tight vertical layouts.',
  },
  {
    id: 'monochrome',
    label: 'Monochrome Print Mark',
    usage: 'Merchandise, festival programs, embossed overlays, watermarks',
    svgPath: '/brand/logo-monochrome.svg',
    width: 1200,
    height: 320,
    transparentSafe: true,
    recommendedMinPx: 220,
    notes: 'Single-channel #F8FAFC stroke and text build. Never apply drop shadows or chromatic glow.',
  },
  {
    id: 'emblem',
    label: 'App Icon / Emblem',
    usage: 'Favicon, PWA icon, social avatars, watermark stamp',
    svgPath: '/brand/logo-emblem.svg',
    width: 512,
    height: 512,
    transparentSafe: true,
    recommendedMinPx: 32,
    notes: 'Hexagonal low-poly bezel framing the 86.6 FM standing-wave oscillation and tri-mark geometry.',
  },
];

export interface BrandColorToken {
  id: string;
  name: string;
  hex: string;
  rgb: string;
  role: string;
  eraNote: string;
}

export const BRAND_PALETTE: BrandColorToken[] = [
  { id: 'midnight', name: 'Midnight Signal', hex: '#05080d', rgb: '5, 8, 13', role: 'Primary canvas ground', eraNote: 'All eras' },
  { id: 'deep_slate', name: 'Blackwood Slate', hex: '#0c1421', rgb: '12, 20, 33', role: 'Elevated panel surface', eraNote: '1986 / 2019' },
  { id: 'pine', name: 'Wet Pine Forest', hex: '#142c2f', rgb: '20, 44, 47', role: 'Environmental midtone', eraNote: 'Season 1 & 2' },
  { id: 'amber', name: 'Sodium Amber', hex: '#e8aa4f', rgb: '232, 170, 79', role: 'Primary accent & 86.6 FM glow', eraNote: '1986 Streetlights' },
  { id: 'cyan', name: 'Sea-Glass Cyan', hex: '#6bc4be', rgb: '107, 196, 190', role: 'Secondary accent & temporal seam', eraNote: '1953 / Resonance' },
  { id: 'copper', name: 'Origin Copper', hex: '#d9985a', rgb: '217, 152, 90', role: 'Machinery & coil accent', eraNote: '1920 Origin' },
  { id: 'steel', name: 'Relay Steel Blue', hex: '#8db9e6', rgb: '141, 185, 230', role: 'Cold archival highlight', eraNote: '2019 Relay' },
  { id: 'chalk', name: 'Chalk Mist', hex: '#f8fafc', rgb: '248, 250, 252', role: 'High-contrast headline ink', eraNote: 'All eras' },
];

export interface BrandTypeSpec {
  role: string;
  family: string;
  weights: string;
  tracking: string;
  usage: string;
  sample: string;
}

export const BRAND_TYPOGRAPHY: BrandTypeSpec[] = [
  {
    role: 'Display Serif',
    family: 'Cormorant Garamond',
    weights: '500 / 600 / 700',
    tracking: '+0.04em to +0.16em (uppercase marks)',
    usage: 'Game logo, episode cover titles, season posters, key art headlines',
    sample: 'Every signal has already happened.',
  },
  {
    role: 'Narrative & UI Sans',
    family: 'DM Sans',
    weights: '400 / 500 / 600',
    tracking: '0em (default)',
    usage: 'Social captions, press descriptions, body copy, controls',
    sample: 'Investigate Blackwood County across 1920, 1953, 1986, and 2019.',
  },
  {
    role: 'Technical Mono',
    family: 'IBM Plex Mono',
    weights: '400 / 500 / 600',
    tracking: '+0.12em to +0.28em (labels)',
    usage: 'Timestamps (02:12), frequencies (86.6 FM), episode codes, asset tags',
    sample: 'S1 E1 · 86.6 FM · 23:41 · NOV 06, 1986',
  },
  {
    role: 'Accessibility Sans',
    family: 'Atkinson Hyperlegible',
    weights: '400 / 700',
    tracking: '+0.01em',
    usage: 'Optional high-legibility gameplay reading mode & caption blocks',
    sample: 'High-contrast, reduced-ambiguity character forms for sustained reading.',
  },
];

export interface BrandIconSpec {
  id: string;
  name: string;
  meaning: string;
  motif: 'rings' | 'triangles' | 'coil' | 'wave' | 'diamond' | 'pin';
  svgPaths: string;
}

export const BRAND_ICONOGRAPHY: BrandIconSpec[] = [
  {
    id: 'wave_866',
    name: '86.6 FM Standing Wave',
    meaning: 'Core frequency signature of the dead-band receiver.',
    motif: 'wave',
    svgPaths: '<path d="M4 12 C7 12, 8 8, 10 8 C12 8, 12 16, 14 16 C16 16, 17 5, 19 5 C21 5, 22 19, 24 19 C26 19, 27 12, 30 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>',
  },
  {
    id: 'tri_mark',
    name: 'Faceted Tri-Mark',
    meaning: 'The three intersecting iron-vein eras (1920 · 1953 · 1986/2019).',
    motif: 'triangles',
    svgPaths: '<polygon points="17,4 29,26 5,26" stroke="currentColor" stroke-width="2" fill="none"/><line x1="17" y1="4" x2="17" y2="26" stroke="currentColor" stroke-width="1" stroke-opacity="0.5"/>',
  },
  {
    id: 'resonance_ring',
    name: 'Resonance Ring',
    meaning: 'Season 1 broadcast anomaly and radio triangulation radius.',
    motif: 'rings',
    svgPaths: '<circle cx="17" cy="16" r="10" stroke="currentColor" stroke-width="1.8" fill="none"/><circle cx="17" cy="16" r="5" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 3" fill="none"/><circle cx="17" cy="16" r="2" fill="currentColor"/>',
  },
  {
    id: 'copper_coil',
    name: 'Origin Coil',
    meaning: 'Season 3 subterranean brass coil and temporal feedback.',
    motif: 'coil',
    svgPaths: '<ellipse cx="17" cy="9" rx="9" ry="3.5" stroke="currentColor" stroke-width="1.6" fill="none"/><ellipse cx="17" cy="16" rx="9" ry="3.5" stroke="currentColor" stroke-width="1.6" fill="none"/><ellipse cx="17" cy="23" rx="9" ry="3.5" stroke="currentColor" stroke-width="1.6" fill="none"/>',
  },
  {
    id: 'fracture_diamond',
    name: 'Fracture Plane',
    meaning: 'Low-poly temporal distortion / 02:12 seam event.',
    motif: 'diamond',
    svgPaths: '<polygon points="17,3 29,16 17,29 5,16" stroke="currentColor" stroke-width="1.8" fill="none"/><polygon points="17,9 23,16 17,23 11,16" stroke="currentColor" stroke-width="1.2" stroke-opacity="0.65" fill="none"/>',
  },
  {
    id: 'field_pin',
    name: 'Archive Pin',
    meaning: 'Cataloged Blackwood location or field photo marker.',
    motif: 'pin',
    svgPaths: '<path d="M17 4 C12 4, 8 8, 8 13 C8 19, 17 28, 17 28 C17 28, 26 19, 26 13 C26 8, 22 4, 17 4 Z" stroke="currentColor" stroke-width="1.8" fill="none"/><circle cx="17" cy="13" r="3" fill="currentColor"/>',
  },
];

export interface OfficialKeyArtSpec {
  id: 'landscape' | 'portrait' | 'square' | 'temporal_coil';
  label: string;
  aspectLabel: string;
  recommendedSize: string;
  filePath: string;
  textFree: boolean;
  classification: BrandArtClassification;
  caption: string;
  altText: string;
}

export const OFFICIAL_KEY_ART: OfficialKeyArtSpec[] = [
  {
    id: 'landscape',
    label: 'Key Art — River Road (Landscape)',
    aspectLabel: '16:9',
    recommendedSize: '1920 × 1080 / 1200 × 675',
    filePath: 'src/assets/images/key_art_landscape_1797657941973.jpg',
    textFree: true,
    classification: 'concept_key_art',
    caption: 'Wet asphalt, an upright bicycle, and a faint ring above the Blackwood pines.',
    altText: 'Low-poly 3D noir landscape showing an investigator with flashlight on a rainy forest road beside a bicycle and distant glowing ring above pine trees.',
  },
  {
    id: 'portrait',
    label: 'Key Art — Broadcast Ridge (Portrait)',
    aspectLabel: '3:4',
    recommendedSize: '1080 × 1440 / 1080 × 1350',
    filePath: 'src/assets/images/key_art_portrait_1797657943182.jpg',
    textFree: true,
    classification: 'concept_key_art',
    caption: 'A lone listener beneath the ridge mast when the dial settles below 87.0 FM.',
    altText: 'Low-poly 3D portrait poster of a radio mast rising above dark pine trees with a lone investigator facing a glowing copper-amber geometric triangle anomaly.',
  },
  {
    id: 'square',
    label: 'Key Art — Dead-Band Receiver (Square)',
    aspectLabel: '1:1',
    recommendedSize: '1080 × 1080',
    filePath: 'src/assets/images/key_art_square_1797657943329.jpg',
    textFree: true,
    classification: 'concept_key_art',
    caption: 'Modified 1986 analog receiver locked on 86.6 FM.',
    altText: 'Square low-poly 3D still life of a vintage 1986 analog field radio glowing amber on wet slate inside a faceted brass and cyan geometric frame.',
  },
  {
    id: 'temporal_coil',
    label: 'Key Art — Subterranean Coil (Wide)',
    aspectLabel: '16:9',
    recommendedSize: '1920 × 1080',
    filePath: 'src/assets/images/key_art_temporal_coil_1797657943396.jpg',
    textFree: true,
    classification: 'concept_key_art',
    caption: 'Two eras occupying one concrete tunnel beneath Blackwood County.',
    altText: 'Wide low-poly 3D scene inside a subterranean tunnel where a 1920 copper coil meets 1986 relay racks under cyan mist and amber caged lighting.',
  },
];

export interface EpisodeCoverSpec {
  episodeId: string;
  season: 1 | 2 | 3;
  code: string;
  title: string;
  year: YearKey;
  locationLabel: string;
  frequencyCode: string;
  artKey: 'key_landscape' | 'key_portrait' | 'key_square' | 'key_coil' | 'river_road' | 'daniels_room' | 'forest_tower' | 'orbit_arcade' | 'temporal_chamber' | 'cover_signal';
  spoilerSafeTagline: string;
  motif: 'rings' | 'triangles' | 'coil';
  accent: string;
  secondary: string;
}

const EPISODE_COVER_TAGLINES: Record<string, { tagline: string; artKey: EpisodeCoverSpec['artKey'] }> = {
  s1e1: { tagline: 'An upright bicycle and a carrier wave that shouldn’t exist.', artKey: 'key_landscape' },
  s1e2: { tagline: 'What was left spinning beside an empty bed before dawn.', artKey: 'daniels_room' },
  s1e3: { tagline: 'Three quiet marks cut into cold iron past the treeline.', artKey: 'key_portrait' },
  s1e4: { tagline: 'Below the transformers, the hum runs faster than sixty hertz.', artKey: 'forest_tower' },
  s1e5: { tagline: 'Every cable in Blackwood angles toward the fourth service corridor.', artKey: 'temporal_chamber' },
  s2e1: { tagline: 'A brass token spent behind the corner cabinet after closing.', artKey: 'orbit_arcade' },
  s2e2: { tagline: 'Pinning decades to corkboard until the lines cross themselves.', artKey: 'daniels_room' },
  s2e3: { tagline: 'One clock face in 1953 holding the same minute as 1986.', artKey: 'key_coil' },
  s2e4: { tagline: 'Archival film remembers people who haven’t arrived yet.', artKey: 'cover_signal' },
  s2e5: { tagline: 'Zero megahertz. A room that belongs to no calendar year.', artKey: 'temporal_chamber' },
  s3e1: { tagline: 'Copper windings and handwritten margins by millwater light.', artKey: 'key_coil' },
  s3e2: { tagline: 'Before the town named the frequency, the ridge already spoke.', artKey: 'key_portrait' },
  s3e3: { tagline: 'Filed under clinical silence inside a concrete vault.', artKey: 'temporal_chamber' },
  s3e4: { tagline: 'Someone kept the relay warm long after the last shift ended.', artKey: 'key_square' },
  s3e5: { tagline: 'Before the first hum settles across Blackwood County.', artKey: 'key_coil' },
};

export const EPISODE_COVERS: EpisodeCoverSpec[] = EPISODES.map((ep) => {
  const idn = SEASON_VISUAL_IDENTITY[ep.season];
  const meta = EPISODE_COVER_TAGLINES[ep.id] ?? {
    tagline: `Transmission logged at ${ep.frequencyCode}.`,
    artKey: 'key_landscape' as const,
  };
  return {
    episodeId: ep.id,
    season: ep.season,
    code: ep.code,
    title: ep.title,
    year: ep.year,
    locationLabel: ep.locationLabel,
    frequencyCode: ep.frequencyCode,
    artKey: meta.artKey,
    spoilerSafeTagline: meta.tagline,
    motif: idn.motif,
    accent: idn.accent,
    secondary: idn.secondary,
  };
});

export interface SeasonPosterSpec {
  season: 1 | 2 | 3;
  code: string;
  title: string;
  yearsLabel: string;
  tagline: string;
  episodeRange: string;
  artKey: EpisodeCoverSpec['artKey'];
  accent: string;
  secondary: string;
  motif: 'rings' | 'triangles' | 'coil';
}

export const SEASON_POSTERS: SeasonPosterSpec[] = [
  {
    season: 1,
    code: 'SEASON 01',
    title: 'THE SIGNAL',
    yearsLabel: '1986',
    tagline: 'A boy disappears off River Road. His radio keeps broadcasting.',
    episodeRange: 'S1 E1 — S1 E5',
    artKey: 'key_landscape',
    accent: SEASON_VISUAL_IDENTITY[1].accent,
    secondary: SEASON_VISUAL_IDENTITY[1].secondary,
    motif: SEASON_VISUAL_IDENTITY[1].motif,
  },
  {
    season: 2,
    code: 'SEASON 02',
    title: 'THE LOOP',
    yearsLabel: '1953 / 1986 / 2019',
    tagline: 'Every door in Blackwood opens onto the same minute.',
    episodeRange: 'S2 E1 — S2 E5',
    artKey: 'key_portrait',
    accent: SEASON_VISUAL_IDENTITY[2].accent,
    secondary: SEASON_VISUAL_IDENTITY[2].secondary,
    motif: SEASON_VISUAL_IDENTITY[2].motif,
  },
  {
    season: 3,
    code: 'SEASON 03',
    title: 'THE ORIGIN',
    yearsLabel: '1920 — 2019',
    tagline: 'Follow the hum back to the copper coil that heard it first.',
    episodeRange: 'S3 E1 — S3 E5',
    artKey: 'key_coil',
    accent: SEASON_VISUAL_IDENTITY[3].accent,
    secondary: SEASON_VISUAL_IDENTITY[3].secondary,
    motif: SEASON_VISUAL_IDENTITY[3].motif,
  },
];

export type SocialTemplateCategory =
  | 'game_intro'
  | 'character_reveal'
  | 'episode_spotlight'
  | 'location_reveal'
  | 'timeline_comparison'
  | 'dev_update'
  | 'gameplay_screenshot'
  | 'visual_overhaul'
  | 'mystery_teaser'
  | 'puzzle_teaser'
  | 'soundtrack_announce'
  | 'orbit_arcade'
  | 'release_countdown'
  | 'demo_announce'
  | 'patch_notes';

export interface SocialTemplateSpec {
  id: SocialTemplateCategory;
  label: string;
  eyebrow: string;
  headline: string;
  subline: string;
  stamp: string;
  defaultFormatId: 'square_1080' | 'portrait_1080x1350' | 'story_1080x1920' | 'landscape_1200x675' | 'og_1200x630';
  artKey: EpisodeCoverSpec['artKey'];
  accent: string;
  secondary: string;
  classification: BrandArtClassification;
  caption: string;
}

export const SOCIAL_CREATIVE_TEMPLATES: SocialTemplateSpec[] = [
  {
    id: 'game_intro',
    label: 'Game Introduction',
    eyebrow: 'DARK SERIES · SIGNAL 1986',
    headline: 'Every signal has already happened.',
    subline: 'An interactive low-poly temporal noir mystery set across 1920, 1953, 1986, and 2019.',
    stamp: '86.6 FM',
    defaultFormatId: 'landscape_1200x675',
    artKey: 'key_landscape',
    accent: '#e8aa4f',
    secondary: '#6bc4be',
    classification: 'concept_key_art',
    caption: 'A bicycle stands upright beside River Road. The dynamo is still warm. A field radio in the ditch is repeating three quiet tones on 86.6 FM. Welcome to Blackwood County. #Signal1986 #IndieGame #LowPoly',
  },
  {
    id: 'character_reveal',
    label: 'Character Reveal',
    eyebrow: 'PERSONNEL ARCHIVE · 1986',
    headline: 'Who still watches River Road?',
    subline: 'Six figures linked by one frequency, one missing night, and four decades of silence.',
    stamp: 'DOSSIER',
    defaultFormatId: 'portrait_1080x1350',
    artKey: 'key_portrait',
    accent: '#6bc4be',
    secondary: '#e8aa4f',
    classification: 'concept_key_art',
    caption: 'Everyone in Blackwood remembers a different version of November 6, 1986. Check their testimonies carefully — even silence leaves a timestamp. #Signal1986 #CharacterArt #InteractiveFiction',
  },
  {
    id: 'episode_spotlight',
    label: 'Episode Spotlight',
    eyebrow: 'SEASON 01 · EPISODE 01',
    headline: 'The Dead Frequency',
    subline: 'Guardrail bend, wet pines, and a chalk warning visible only by brass flashlight.',
    stamp: 'S1 E1',
    defaultFormatId: 'square_1080',
    artKey: 'river_road',
    accent: '#e8aa4f',
    secondary: '#6bc4be',
    classification: 'in_game_visual_asset',
    caption: 'S1 E1 — The Dead Frequency. Sweep the pines at 23:41 and inspect the notched receiver resting below 87.0 FM. What stays behind when someone disappears without skid marks? #Signal1986 #MysteryGame',
  },
  {
    id: 'location_reveal',
    label: 'Location Reveal',
    eyebrow: 'BLACKWOOD ATLAS · SECTOR 04',
    headline: 'Orbit Arcade · Back Floor',
    subline: 'Phosphor glow after closing, notched brass tokens, and a cabinet that shouldn’t keep score.',
    stamp: '90.4 FM',
    defaultFormatId: 'landscape_1200x675',
    artKey: 'orbit_arcade',
    accent: '#6bc4be',
    secondary: '#e8aa4f',
    classification: 'in_game_visual_asset',
    caption: 'Beyond River Road sits Orbit Arcade — still humming at 02:12 AM long after the last player went home. #Signal1986 #GameEnvironment #LowPoly',
  },
  {
    id: 'timeline_comparison',
    label: 'Timeline Comparison',
    eyebrow: '1920 · 1953 · 1986 · 2019',
    headline: 'One place. Four eras.',
    subline: 'Shared structural anchors reveal how Blackwood ages, shifts, and remembers across a century.',
    stamp: '02:12 AM',
    defaultFormatId: 'landscape_1200x675',
    artKey: 'key_coil',
    accent: '#d9985a',
    secondary: '#8db9e6',
    classification: 'concept_key_art',
    caption: 'Stand in the same Blackwood corridor across 1920, 1953, 1986, and 2019. Different walls, different light — the same hum underneath. #Signal1986 #TimeTravel #IndieDev',
  },
  {
    id: 'dev_update',
    label: 'Development Update',
    eyebrow: 'FIELD DISPATCH · DEV LOG',
    headline: 'Building Low-Poly Temporal Noir',
    subline: 'Shared materials, atmospheric depth, physical investigation tools, and temporal world morphing.',
    stamp: 'DEV LOG',
    defaultFormatId: 'landscape_1200x675',
    artKey: 'key_square',
    accent: '#e8aa4f',
    secondary: '#6bc4be',
    classification: 'concept_key_art',
    caption: 'Behind the scenes on DARK SERIES: SIGNAL 1986 — refining our low-poly lighting pipeline so sodium amber, wet pine mist, and geometric anomalies all share one cohesive visual grammar. #IndieDev #GameDev',
  },
  {
    id: 'gameplay_screenshot',
    label: 'Gameplay Screenshot Frame',
    eyebrow: 'IN-ENGINE CAPTURE · NOIR FRAME',
    headline: 'Inside Blackwood County',
    subline: 'Replace this frame with a live Photo Mode capture from your active Three.js scene.',
    stamp: 'GAMEPLAY',
    defaultFormatId: 'landscape_1200x675',
    artKey: 'river_road',
    accent: '#e8aa4f',
    secondary: '#6bc4be',
    classification: 'gameplay_screenshot_capture',
    caption: 'Captured directly in-game via Director’s Lens Photo Mode. Every shadow and beam of light comes straight from the live Blackwood scene. #Signal1986 #ScreenshotSaturday #IndieGame',
  },
  {
    id: 'visual_overhaul',
    label: 'Visual Overhaul Comparison',
    eyebrow: 'ART DIRECTION · LOW-POLY NOIR',
    headline: 'Depth, mist, and faceted light.',
    subline: 'Upgrading flat investigative backdrops into living low-poly 3D environments with dynamic weather.',
    stamp: 'BEFORE / AFTER',
    defaultFormatId: 'landscape_1200x675',
    artKey: 'temporal_chamber',
    accent: '#6bc4be',
    secondary: '#e8aa4f',
    classification: 'in_game_visual_asset',
    caption: 'Keeping the faceted low-poly identity intact while pushing atmospheric scattering, sodium-lamp falloff, and era-specific material weathering further. #GameArt #IndieDev #Signal1986',
  },
  {
    id: 'mystery_teaser',
    label: 'Mystery Teaser',
    eyebrow: 'INTERCEPTED AT 02:12 AM',
    headline: 'Why was the bicycle still warm?',
    subline: 'No skid marks. No dropped bag. Just masking tape reading: 8 · 6 · 6.',
    stamp: '02:12',
    defaultFormatId: 'story_1080x1920',
    artKey: 'key_portrait',
    accent: '#e8aa4f',
    secondary: '#6bc4be',
    classification: 'concept_key_art',
    caption: 'Stop scrolling. Look closely at the frequency dial. Someone filed a notch directly below 87.0 FM — and the tape left in the ditch mentions 02:12. What happened on River Road? #Signal1986 #Mystery',
  },
  {
    id: 'puzzle_teaser',
    label: 'Puzzle Teaser',
    eyebrow: 'DEAD-BAND CHALLENGE · 01',
    headline: 'Read the notch. Tune the dial.',
    subline: 'Can you decode a three-part analog warning using only masking tape and a flashlight beam?',
    stamp: 'CLUE #01',
    defaultFormatId: 'square_1080',
    artKey: 'key_square',
    accent: '#e8aa4f',
    secondary: '#6bc4be',
    classification: 'concept_key_art',
    caption: 'Clue 1: Tape on the brake cable reads 8 · 6 · 6. Clue 2: Phosphorus chalk on the guardrail reads 02:12. Clue 3: Stay off the commercial band. Where would you tune first? #Signal1986 #PuzzleGame',
  },
  {
    id: 'soundtrack_announce',
    label: 'Soundtrack Announcement',
    eyebrow: 'AUDIO ARCHIVE · WEB AUDIO SYNTH',
    headline: 'Tones beneath sixty hertz.',
    subline: 'Rain on pine needles, cassette hiss, radio carrier drones, and period-inspired analog ambience.',
    stamp: 'SIDE A',
    defaultFormatId: 'square_1080',
    artKey: 'key_square',
    accent: '#d9985a',
    secondary: '#6bc4be',
    classification: 'concept_key_art',
    caption: 'Every hiss, click, and distant transformer drone in SIGNAL 1986 is built around 1986 analog tape textures and subtle radio acoustics. Put on headphones after dark. #Signal1986 #GameAudio',
  },
  {
    id: 'orbit_arcade',
    label: 'Orbit Arcade Feature',
    eyebrow: 'BONUS CABINETS · 1986',
    headline: 'Nine cabinets. Hidden signals.',
    subline: 'Time Maze, Signal Run, Echo Breaker, Carrier Pong, Coil Viper, River Line, Grid Defender, Null ASCII & Drive.',
    stamp: 'FREE PLAY',
    defaultFormatId: 'portrait_1080x1350',
    artKey: 'orbit_arcade',
    accent: '#6bc4be',
    secondary: '#e8aa4f',
    classification: 'in_game_visual_asset',
    caption: 'Find the brass token beside River Road to unlock nine playable 1986 arcade cabinets — complete with personal high-score share cards and buried signal secrets. #Signal1986 #RetroArcade #IndieGame',
  },
  {
    id: 'release_countdown',
    label: 'Release Countdown',
    eyebrow: 'BROADCAST STANDBY · 86.6 FM',
    headline: 'Standing by for transmission.',
    subline: 'Replace with your confirmed launch window when ready — no placeholder dates printed.',
    stamp: 'STANDBY',
    defaultFormatId: 'story_1080x1920',
    artKey: 'key_portrait',
    accent: '#e8aa4f',
    secondary: '#6bc4be',
    classification: 'concept_key_art',
    caption: 'Signal standby. Insert your confirmed launch countdown here once your release date is locked. #Signal1986 #ComingSoon #IndieGame',
  },
  {
    id: 'demo_announce',
    label: 'Public Demo Announcement',
    eyebrow: 'FIRST TRANSMISSION · PLAYABLE',
    headline: 'Walk River Road yourself.',
    subline: 'Inspect clues, sweep the treeline with your brass lamp, and tune the dead-band receiver.',
    stamp: 'EPISODE 01',
    defaultFormatId: 'og_1200x630',
    artKey: 'key_landscape',
    accent: '#e8aa4f',
    secondary: '#6bc4be',
    classification: 'concept_key_art',
    caption: 'Step onto River Road at 23:41. Bring headphones and check your flashlight twice. Add your approved public link when announcing the demo. #Signal1986 #PlayableDemo #IndieMystery',
  },
  {
    id: 'patch_notes',
    label: 'Patch Notes Card',
    eyebrow: 'ARCHIVE CHANGELOG · UPDATE',
    headline: 'Transmission refined.',
    subline: 'Update summary, visual polish, accessibility options, and Photo Mode / Share Studio improvements.',
    stamp: 'UPDATE',
    defaultFormatId: 'square_1080',
    artKey: 'cover_signal',
    accent: '#8db9e6',
    secondary: '#e8aa4f',
    classification: 'in_game_visual_asset',
    caption: 'A new field update is live for DARK SERIES: SIGNAL 1986. Check the updated visuals, smoother controls, and expanded Share Studio templates. #Signal1986 #PatchNotes #IndieDev',
  },
];

export interface CampaignConcept {
  id: string;
  title: string;
  hook: string;
  audience: string;
  phases: string[];
  recommendedTemplates: SocialTemplateCategory[];
  keyVisual: string;
  samplePost: string;
}

export const CAMPAIGN_CONCEPTS: CampaignConcept[] = [
  {
    id: 'signal_broadcasting',
    title: 'The Signal Is Still Broadcasting',
    hook: 'Launch narrative built around tuning into an anomalous 1986 frequency before anyone explains what it means.',
    audience: 'Mystery fans, analog horror / noir readers, indie narrative players',
    phases: [
      'Tease bare 86.6 FM standing-wave emblem with no title.',
      'Drop text-free River Road key art with only timestamp "23:41 · NOV 06, 1986".',
      'Reveal full primary logo lockup and Game Introduction card.',
    ],
    recommendedTemplates: ['game_intro', 'mystery_teaser', 'soundtrack_announce'],
    keyVisual: 'Key Art — River Road (Landscape) + Dead-Band Receiver (Square)',
    samplePost: 'If your dial drops below 87.0 FM tonight, don’t tune past the three clicks. #Signal1986',
  },
  {
    id: 'what_happened_0212',
    title: 'What Happened at 02:12?',
    hook: 'Interactive clue-drop series inviting players to read chalk marks, masking tape, and receiver notches together.',
    audience: 'Puzzle solvers, ARG enthusiasts, community Discord groups',
    phases: [
      'Post upright bicycle & masking tape clue without context.',
      'Share Puzzle Teaser card asking followers what "8 · 6 · 6" and "02:12" point to.',
      'Follow with playable S1 E1 invitation card.',
    ],
    recommendedTemplates: ['puzzle_teaser', 'mystery_teaser', 'demo_announce'],
    keyVisual: 'Key Art — Broadcast Ridge (Portrait) + Dead-Band Receiver (Square)',
    samplePost: 'No skid marks. No dropped bag. Just chalk on rusted iron: 02:12. What would you check first? #Signal1986',
  },
  {
    id: 'blackwood_across_time',
    title: 'Blackwood Across Time',
    hook: 'Visual showcase spotlighting how the same corridors persist across 1920, 1953, 1986, and 2019.',
    audience: 'Sci-fi fans, worldbuilding fans, visual storytelling communities',
    phases: [
      'Contrast 1920 copper coil imagery against 1986 relay racks.',
      'Post Season 1–3 posters in sequence to visualize the color shift (Amber → Cyan → Copper/Steel).',
      'Spotlight an unlocked in-engine temporal morph capture.',
    ],
    recommendedTemplates: ['timeline_comparison', 'location_reveal', 'visual_overhaul'],
    keyVisual: 'Key Art — Subterranean Coil (Wide) + 3 Season Posters',
    samplePost: 'Four years. One concrete corridor. Listen closely and you can hear the hum underneath every decade. #Signal1986',
  },
  {
    id: 'people_of_blackwood',
    title: 'The People of Blackwood',
    hook: 'Dossier-style portrait reveals highlighting unreliable memory and era-crossing relationships.',
    audience: 'Character-driven adventure & visual novel players',
    phases: [
      'Open with a spoiler-safe County Investigator vignette.',
      'Alternate portrait crops with brief single-line testimony excerpts.',
      'Keep late-game identities sealed behind spoiler-free cards.',
    ],
    recommendedTemplates: ['character_reveal', 'episode_spotlight'],
    keyVisual: 'Character Portraits + Portrait Key Art',
    samplePost: 'In Blackwood, asking the right question matters less than remembering who answered it first. #Signal1986',
  },
  {
    id: 'inside_the_investigation',
    title: 'Inside the Investigation',
    hook: 'Hands-on focus showing tactile tools — brass flashlight, dead-band radio, cassette recorder, SLR camera, and Orbit Arcade.',
    audience: 'Detective/adventure players, retro-tech lovers, arcade fans',
    phases: [
      'Feature one physical tool per week (flashlight reveal, cassette transcript, field camera shot).',
      'Showcase nine playable Orbit Arcade cabinets as an in-world detour.',
      'Invite players to share their own spoiler-free Photo Mode frames.',
    ],
    recommendedTemplates: ['orbit_arcade', 'gameplay_screenshot', 'episode_spotlight'],
    keyVisual: 'Orbit Arcade Scene + Photo Mode Captures',
    samplePost: 'Not every lead sits in a folder. Some stay lit on the corner cabinet behind Orbit Arcade. #Signal1986',
  },
  {
    id: 'building_blackwood',
    title: 'Building Blackwood',
    hook: 'Honest indie dev-log series highlighting the Low-Poly Temporal Noir art direction and technical craft.',
    audience: 'Fellow indie developers, #ScreenshotSaturday, low-poly 3D artists',
    phases: [
      'Publish before/after lighting & atmosphere comparisons.',
      'Share technical breakdowns of shared materials, weather, and WebGL performance.',
      'Close each update with a clean Patch Notes card.',
    ],
    recommendedTemplates: ['dev_update', 'visual_overhaul', 'patch_notes'],
    keyVisual: 'In-Engine Screenshots + Subterranean Coil Concept Art',
    samplePost: 'Keeping geometry deliberately low-poly so mist, sodium falloff, and silhouette carry every scene. #IndieDev #Signal1986',
  },
];

export interface PressKitSpec {
  title: string;
  tagline: string;
  genre: string;
  artStyle: string;
  platforms: string;
  episodes: string;
  endings: string;
  languages: string;
  priceStatus: string;
  releaseDateStatus: string;
  developerPlaceholder: string;
  contactEmailPlaceholder: string;
  websitePlaceholder: string;
  shortDescription: string;
  longDescription: string;
  features: string[];
  accessibility: string[];
  technicalSpecs: string[];
  mediaNote: string;
}

export const PRESS_KIT: PressKitSpec = {
  title: 'DARK SERIES: SIGNAL 1986',
  tagline: 'Every signal has already happened.',
  genre: 'Narrative Mystery Adventure · Exploration · Puzzle · Retro Arcade',
  artStyle: 'Low-Poly Temporal Noir (stylized low-poly 3D geometry with painterly atmospheric depth)',
  platforms: 'Web Browser (Desktop & Mobile responsive) · Progressive Web App capable',
  episodes: '15 canonical episodes across 3 seasons (S1 E1 — S3 E5)',
  endings: '6 canonical endings + Second Cycle replay structure',
  languages: 'English',
  priceStatus: '[DEVELOPER: Insert pricing / distribution model]',
  releaseDateStatus: '[DEVELOPER: Insert confirmed release date or TBA]',
  developerPlaceholder: '[DEVELOPER: Insert studio or creator name]',
  contactEmailPlaceholder: '[DEVELOPER: Insert press / business email]',
  websitePlaceholder: '[DEVELOPER: Insert approved public website URL]',
  shortDescription:
    'A low-poly temporal noir mystery spanning 1920, 1953, 1986, and 2019. Investigate Daniel’s disappearance along River Road using an analog dead-band radio, brass flashlight, cassette recorder, and field camera across 15 episodes and 6 canonical endings.',
  longDescription:
    'DARK SERIES: SIGNAL 1986 is an original episodic mystery adventure rendered in a Low-Poly Temporal Noir aesthetic — combining crisp faceted 3D geometry with painterly atmospheric horizons, sodium-amber lighting, and shifting era palettes. Beginning on River Road at 23:41 on November 6, 1986, investigators uncover a modified field radio locked on 86.6 FM and follow its interference patterns across Blackwood County in 1920, 1953, 1986, and 2019. Physical investigation tools, multi-era puzzles, an in-world desktop terminal (SignalOS), a playable 9-cabinet Orbit Arcade, a 3D spatial Blackwood Atlas, and Photo Mode / Share Studio come together inside one cohesive browser-ready experience.',
  features: [
    '15 structured episodes spanning Season 1 (The Signal), Season 2 (The Loop), and Season 3 (The Origin).',
    '6 canonical endings with spoiler-safe share cards and Second Cycle persistence.',
    'Low-Poly Temporal Noir 3D scenes with era-specific lighting, weather, and temporal world morphing.',
    'Physical investigation equipment: dead-band receiver, flashlight, cassette recorder, field camera, notebook, and compass.',
    'SignalOS in-world terminal, interactive evidence board, and 3D Blackwood Atlas.',
    'Orbit Arcade featuring 9 playable retro cabinets (Time Maze, Signal Run, Echo Breaker, Carrier Pong, Coil Viper, River Line, Grid Defender, Null ASCII, River Road Drive).',
    'Director’s Lens Photo Mode with paused simulation, framing grid, exposure/grading, cinematic crop, and isolated Cinematic Replay Gallery.',
    'Local save persistence, episode checkpoints, save export/import, and optional cloud save support.',
  ],
  accessibility: [
    'Optional Atkinson Hyperlegible reading typography.',
    'Reduced motion and graphics quality preset controls for comfortable viewing and lower-power hardware.',
    'Keyboard shortcuts plus responsive mobile touch layout across narrative and exploration screens.',
    'Adjustable audio controls and full text transcripts for cassette recordings and transmissions.',
    'Spoiler-free sharing defaults that hide ending titles, evidence descriptions, and secret achievements until opted in.',
  ],
  technicalSpecs: [
    'Engine / Stack: React, TypeScript, Vite, Three.js (WebGL), Tailwind CSS, procedural Web Audio',
    'Typography: Cormorant Garamond, DM Sans, IBM Plex Mono, Atkinson Hyperlegible',
    'Export Engine: Client-side HTML5 Canvas PNG export with PNG signature/IHDR verification across 7 formats (up to 3840 × 2160 UHD)',
    'Branding: Original SVG vector logo suite with transparent PNG export support',
    'Dev Gating: Developer Media Studio is restricted behind development builds (import.meta.env.DEV)',
  ],
  mediaNote:
    'Important distinction: Generated key art and stylized promotional posters represent concept/promotional artwork and should always be labeled separately from actual in-engine gameplay screenshots captured via Photo Mode or browser capture.',
};

export interface AssetManifestEntry {
  filename: string;
  path: string;
  category: 'brand_logo' | 'key_art' | 'scene_art' | 'character_portrait' | 'platform_icon';
  dimensions: string;
  intendedUse: string;
  caption: string;
  classification: BrandArtClassification;
  licensingStatus: string;
}

export const ASSET_MANIFEST: AssetManifestEntry[] = [
  // Brand SVG Identity
  { filename: 'logo-primary.svg', path: '/public/brand/logo-primary.svg', category: 'brand_logo', dimensions: '1200×320 (vector)', intendedUse: 'Primary logo lockup & press headers', caption: 'Full DARK SERIES: SIGNAL 1986 lockup.', classification: 'brand_vector', licensingStatus: 'Original project artwork — clear for promotional use' },
  { filename: 'logo-wordmark.svg', path: '/public/brand/logo-wordmark.svg', category: 'brand_logo', dimensions: '960×180 (vector)', intendedUse: 'Secondary horizontal wordmark', caption: 'Centered typographic mark with tri-mark divider.', classification: 'brand_vector', licensingStatus: 'Original project artwork — clear for promotional use' },
  { filename: 'logo-monochrome.svg', path: '/public/brand/logo-monochrome.svg', category: 'brand_logo', dimensions: '1200×320 (vector)', intendedUse: 'Monochrome print & watermark', caption: 'Single-channel #F8FAFC lockup.', classification: 'brand_vector', licensingStatus: 'Original project artwork — clear for promotional use' },
  { filename: 'logo-emblem.svg', path: '/public/brand/logo-emblem.svg', category: 'brand_logo', dimensions: '512×512 (vector)', intendedUse: 'Avatar, app icon, favicon master', caption: 'Hexagonal 86.6 FM standing-wave crest.', classification: 'brand_vector', licensingStatus: 'Original project artwork — clear for promotional use' },
  // Official Key Art (v1.45.0)
  { filename: 'key_art_landscape_1797657941973.jpg', path: '/src/assets/images/key_art_landscape_1797657941973.jpg', category: 'key_art', dimensions: '16:9 raster (text-free)', intendedUse: 'Official landscape key art & hero banner', caption: 'River Road at night — investigator, bicycle, distant ring.', classification: 'concept_key_art', licensingStatus: 'Project-generated promotional key art — label as concept/key art, not gameplay capture' },
  { filename: 'key_art_portrait_1797657943182.jpg', path: '/src/assets/images/key_art_portrait_1797657943182.jpg', category: 'key_art', dimensions: '3:4 raster (text-free)', intendedUse: 'Official vertical poster & Season 2 base', caption: 'Broadcast ridge mast and geometric copper-amber anomaly.', classification: 'concept_key_art', licensingStatus: 'Project-generated promotional key art — label as concept/key art, not gameplay capture' },
  { filename: 'key_art_square_1797657943329.jpg', path: '/src/assets/images/key_art_square_1797657943329.jpg', category: 'key_art', dimensions: '1:1 raster (text-free)', intendedUse: 'Square promo, soundtrack & social profile art', caption: '1986 analog dead-band receiver glowing amber on wet slate.', classification: 'concept_key_art', licensingStatus: 'Project-generated promotional key art — label as concept/key art, not gameplay capture' },
  { filename: 'key_art_temporal_coil_1797657943396.jpg', path: '/src/assets/images/key_art_temporal_coil_1797657943396.jpg', category: 'key_art', dimensions: '16:9 raster (text-free)', intendedUse: 'Season 3 & temporal comparison art', caption: '1920 copper coil intersecting 1986 relay racks underground.', classification: 'concept_key_art', licensingStatus: 'Project-generated promotional key art — label as concept/key art, not gameplay capture' },
  // Bundled In-Game Scene Artwork
  { filename: 'cover_signal_lowpoly_1796638468982.jpg', path: '/src/assets/images/cover_signal_lowpoly_1796638468982.jpg', category: 'scene_art', dimensions: 'raster (bundled)', intendedUse: 'Cover artwork & archival backdrop', caption: 'Low-poly Blackwood cover frame.', classification: 'in_game_visual_asset', licensingStatus: 'Project asset — bundled in-app artwork' },
  { filename: 'scene_river_road_1796638473851.jpg', path: '/src/assets/images/scene_river_road_1796638473851.jpg', category: 'scene_art', dimensions: 'raster (bundled)', intendedUse: 'S1 E1 River Road backdrop & card base', caption: 'River Road bend under sodium streetlights.', classification: 'in_game_visual_asset', licensingStatus: 'Project asset — bundled in-app artwork' },
  { filename: 'scene_daniels_room_1796638475298.jpg', path: '/src/assets/images/scene_daniels_room_1796638475298.jpg', category: 'scene_art', dimensions: 'raster (bundled)', intendedUse: 'S1 E2 & S2 E2 room backdrop', caption: 'Daniel’s bedroom and corkboard clue wall.', classification: 'in_game_visual_asset', licensingStatus: 'Project asset — bundled in-app artwork' },
  { filename: 'scene_forest_tower_1796638481147.jpg', path: '/src/assets/images/scene_forest_tower_1796638481147.jpg', category: 'scene_art', dimensions: 'raster (bundled)', intendedUse: 'S1 E3–E4, S3 E1–E2 ridge backdrop', caption: 'Forest transmission mast in mist.', classification: 'in_game_visual_asset', licensingStatus: 'Project asset — bundled in-app artwork' },
  { filename: 'scene_orbit_arcade_1796638484470.jpg', path: '/src/assets/images/scene_orbit_arcade_1796638484470.jpg', category: 'scene_art', dimensions: 'raster (bundled)', intendedUse: 'S2 E1 & Orbit Arcade feature backdrop', caption: 'Orbit Arcade corner interior after hours.', classification: 'in_game_visual_asset', licensingStatus: 'Project asset — bundled in-app artwork' },
  { filename: 'scene_temporal_chamber_1796638485969.jpg', path: '/src/assets/images/scene_temporal_chamber_1796638485969.jpg', category: 'scene_art', dimensions: 'raster (bundled)', intendedUse: 'Tunnel, Null Room & Vault backdrop', caption: 'Temporal anomaly chamber beneath Blackwood.', classification: 'in_game_visual_asset', licensingStatus: 'Project asset — bundled in-app artwork' },
  // Character Portraits
  { filename: 'portrait_daniel_lind_1796639688434.jpg', path: '/src/assets/images/portrait_daniel_lind_1796639688434.jpg', category: 'character_portrait', dimensions: 'raster (bundled)', intendedUse: 'Character dossier & reveal card', caption: 'Daniel Lind (1986).', classification: 'in_game_visual_asset', licensingStatus: 'Project asset — bundled in-app artwork' },
  { filename: 'portrait_maren_keller_1796639691590.jpg', path: '/src/assets/images/portrait_maren_keller_1796639691590.jpg', category: 'character_portrait', dimensions: 'raster (bundled)', intendedUse: 'Character dossier & reveal card', caption: 'Maren Keller.', classification: 'in_game_visual_asset', licensingStatus: 'Project asset — bundled in-app artwork' },
  { filename: 'portrait_inspector_voss_1796639695584.jpg', path: '/src/assets/images/portrait_inspector_voss_1796639695584.jpg', category: 'character_portrait', dimensions: 'raster (bundled)', intendedUse: 'Character dossier & reveal card', caption: 'Inspector H. Voss.', classification: 'in_game_visual_asset', licensingStatus: 'Project asset — bundled in-app artwork' },
  { filename: 'portrait_hannah_mercer_1796639696663.jpg', path: '/src/assets/images/portrait_hannah_mercer_1796639696663.jpg', category: 'character_portrait', dimensions: 'raster (bundled)', intendedUse: 'Character dossier & reveal card', caption: 'Hannah Mercer.', classification: 'in_game_visual_asset', licensingStatus: 'Project asset — bundled in-app artwork' },
  { filename: 'portrait_emil_vance_1796639700023.jpg', path: '/src/assets/images/portrait_emil_vance_1796639700023.jpg', category: 'character_portrait', dimensions: 'raster (bundled)', intendedUse: 'Character dossier & reveal card', caption: 'Emil Vance (1920).', classification: 'in_game_visual_asset', licensingStatus: 'Project asset — bundled in-app artwork' },
  { filename: 'portrait_the_operator_1796639700615.jpg', path: '/src/assets/images/portrait_the_operator_1796639700615.jpg', category: 'character_portrait', dimensions: 'raster (bundled)', intendedUse: 'Character dossier & reveal card', caption: 'The Operator.', classification: 'in_game_visual_asset', licensingStatus: 'Project asset — bundled in-app artwork' },
  // Platform Icons
  { filename: 'icon.svg', path: '/public/icon.svg', category: 'platform_icon', dimensions: '512×512 (vector)', intendedUse: 'PWA icon & favicon SVG source', caption: '86.6 FM standing-wave icon.', classification: 'brand_vector', licensingStatus: 'Original project artwork' },
  { filename: 'favicon.ico', path: '/public/favicon.ico', category: 'platform_icon', dimensions: 'multi-size ICO', intendedUse: 'Browser tab favicon', caption: 'Signal 1986 favicon.', classification: 'platform_icon', licensingStatus: 'Original project artwork' },
  { filename: 'apple-touch-icon.png', path: '/public/apple-touch-icon.png', category: 'platform_icon', dimensions: '180×180 PNG', intendedUse: 'iOS home screen icon', caption: 'Apple touch icon.', classification: 'platform_icon', licensingStatus: 'Original project artwork' },
  { filename: 'pwa-192x192.png', path: '/public/pwa-192x192.png', category: 'platform_icon', dimensions: '192×192 PNG', intendedUse: 'PWA manifest icon', caption: 'PWA 192px icon.', classification: 'platform_icon', licensingStatus: 'Original project artwork' },
  { filename: 'pwa-512x512.png', path: '/public/pwa-512x512.png', category: 'platform_icon', dimensions: '512×512 PNG', intendedUse: 'PWA manifest icon', caption: 'PWA 512px icon.', classification: 'platform_icon', licensingStatus: 'Original project artwork' },
  { filename: 'pwa-maskable-512x512.png', path: '/public/pwa-maskable-512x512.png', category: 'platform_icon', dimensions: '512×512 PNG', intendedUse: 'Android adaptive maskable icon', caption: 'Maskable PWA icon.', classification: 'platform_icon', licensingStatus: 'Original project artwork' },
  { filename: 'og-card.png', path: '/public/og-card.png', category: 'platform_icon', dimensions: '1200×630 PNG', intendedUse: 'Open Graph social preview card', caption: 'Default social link preview image.', classification: 'platform_icon', licensingStatus: 'Original project artwork' },
];

export function buildPressKitMarkdown(): string {
  const p = PRESS_KIT;
  const lines = [
    `# ${p.title} — Press Kit`,
    `> ${p.tagline}`,
    '',
    '## Fact Sheet',
    `- **Title:** ${p.title}`,
    `- **Developer:** ${p.developerPlaceholder}`,
    `- **Release Date:** ${p.releaseDateStatus}`,
    `- **Pricing:** ${p.priceStatus}`,
    `- **Genre:** ${p.genre}`,
    `- **Art Style:** ${p.artStyle}`,
    `- **Platforms:** ${p.platforms}`,
    `- **Episodes:** ${p.episodes}`,
    `- **Endings:** ${p.endings}`,
    `- **Languages:** ${p.languages}`,
    `- **Website:** ${p.websitePlaceholder}`,
    `- **Press Contact:** ${p.contactEmailPlaceholder}`,
    '',
    '## Short Description',
    p.shortDescription,
    '',
    '## Long Description',
    p.longDescription,
    '',
    '## Key Features',
    ...p.features.map((f) => `- ${f}`),
    '',
    '## Accessibility',
    ...p.accessibility.map((a) => `- ${a}`),
    '',
    '## Confirmed Technical Specifications',
    ...p.technicalSpecs.map((s) => `- ${s}`),
    '',
    '## Visual Media Notice',
    p.mediaNote,
    '',
    '## Brand Assets Included',
    ...BRAND_LOGOS.map((l) => `- **${l.label}** (\`${l.svgPath}\`, ${l.width}×${l.height}) — ${l.usage}`),
    '',
    '## Official Key Art (Concept / Promotional Art — Text-Free)',
    ...OFFICIAL_KEY_ART.map((k) => `- **${k.label}** (\`${k.filePath}\`, ${k.aspectLabel}) — ${k.caption}`),
  ];
  return lines.join('\n');
}

export function buildAssetManifestJson(): string {
  return JSON.stringify(
    {
      brand: 'DARK SERIES: SIGNAL 1986',
      version: APP_VERSION,
      generatedFor: 'Commercial Branding & Social Media Creative Suite',
      trademarkNotice: 'Original creative identity. Not affiliated with any external entertainment franchise.',
      pressKitPlaceholdersRequired: true,
      assets: ASSET_MANIFEST,
    },
    null,
    2
  );
}
