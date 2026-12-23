import { useMemo } from 'react';

interface RiverRoadWorldProps {
  roomId: 'bend' | 'treeline' | string;
  scrollT: number;
  flashlightOn: boolean;
  aimWorld: { x: number; y: number };
  inspectedIds: string[];
  hasRadio: boolean;
  hasToken: boolean;
  cruiserVisible: boolean;
  vossShaken?: boolean;
  radioNear866?: boolean;
  carrierResonanceActive?: boolean;
  reducedMotion?: boolean;
  flashSensitivity?: boolean;
}

const TREE_SILHOUETTES_FAR = [
  { x: 4, h: 190, w: 46 },
  { x: 10, h: 225, w: 54 },
  { x: 17, h: 175, w: 44 },
  { x: 24, h: 240, w: 56 },
  { x: 31, h: 205, w: 48 },
  { x: 39, h: 230, w: 52 },
  { x: 47, h: 185, w: 45 },
  { x: 54, h: 245, w: 58 },
  { x: 63, h: 210, w: 50 },
  { x: 71, h: 235, w: 54 },
  { x: 79, h: 195, w: 46 },
  { x: 86, h: 250, w: 60 },
  { x: 94, h: 210, w: 52 },
];

const TREE_SILHOUETTES_MID_BEND = [
  { x: 6, h: 310, w: 72 },
  { x: 15, h: 350, w: 80 },
  { x: 27, h: 295, w: 68 },
  { x: 42, h: 335, w: 76 },
  { x: 72, h: 325, w: 76 },
  { x: 83, h: 360, w: 84 },
  { x: 95, h: 315, w: 72 },
];

const TREE_SILHOUETTES_MID_TREELINE = [
  { x: 5, h: 345, w: 82 },
  { x: 14, h: 385, w: 92 },
  { x: 23, h: 330, w: 78 },
  { x: 34, h: 375, w: 88 },
  { x: 46, h: 340, w: 80 },
  { x: 59, h: 385, w: 90 },
  { x: 69, h: 350, w: 82 },
  { x: 82, h: 325, w: 76 },
  { x: 93, h: 375, w: 88 },
];

function PineTreeSvg({
  heightPx,
  widthPx,
  fill,
  rimFill,
}: {
  heightPx: number;
  widthPx: number;
  fill: string;
  rimFill?: string;
}) {
  return (
    <svg
      width={widthPx}
      height={heightPx}
      viewBox="0 0 100 300"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="block"
    >
      <rect x="46" y="235" width="8" height="65" fill={fill} />
      <polygon
        points="50,6 24,78 40,78 16,144 36,144 8,214 34,214 4,264 96,264 66,214 92,214 64,144 84,144 60,78 76,78"
        fill={fill}
      />
      {rimFill && (
        <polygon
          points="50,6 60,78 52,78 74,144 54,144 84,214 54,214 90,264 50,264"
          fill={rimFill}
          opacity="0.34"
        />
      )}
    </svg>
  );
}

export function RiverRoadWorld({
  roomId,
  scrollT,
  flashlightOn,
  aimWorld,
  inspectedIds,
  hasRadio,
  hasToken,
  cruiserVisible,
  vossShaken = false,
  radioNear866 = false,
  carrierResonanceActive = false,
  reducedMotion = false,
  flashSensitivity = false,
}: RiverRoadWorldProps) {
  const isBend = roomId !== 'treeline';
  const inspectedBike = inspectedIds.includes('hs_s1e1_bike');
  const inspectedChalk = inspectedIds.includes('hs_s1e1_chalk');
  const allowDistortion = !reducedMotion && !flashSensitivity && carrierResonanceActive;

  // Reveal chalk stamp crisply only when brass flashlight beam points near the rusted guardrail post
  const chalkBeamDist = Math.hypot(aimWorld.x - 78, aimWorld.y - 44);
  const chalkLit = flashlightOn && chalkBeamDist <= 18;

  // Parallax shifts for distant ridges vs midground trees
  const farParallaxPx = reducedMotion ? 0 : (scrollT - 0.5) * 44;
  const midParallaxPx = reducedMotion ? 0 : (scrollT - 0.5) * 18;

  const midTrees = useMemo(
    () => (isBend ? TREE_SILHOUETTES_MID_BEND : TREE_SILHOUETTES_MID_TREELINE),
    [isBend]
  );

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden bg-[#060c11] ${
        allowDistortion ? 'brightness-105 contrast-105' : ''
      }`}
    >
      {/* 1. ATMOSPHERIC NOVEMBER NIGHT SKY & DISTANT BLACKWOOD RIDGE */}
      <div
        className="absolute inset-0"
        style={{
          background: isBend
            ? 'linear-gradient(180deg, #071019 0%, #0d1d26 38%, #102429 66%, #070d12 100%)'
            : 'linear-gradient(180deg, #060e15 0%, #0a191f 42%, #0d2122 68%, #060b0f 100%)',
        }}
      />

      {/* Cold November moonlight & distant valley haze */}
      <div
        className="absolute inset-x-0 top-[14%] h-[42%] opacity-70"
        style={{
          background: isBend
            ? 'radial-gradient(ellipse 68% 48% at 60% 58%, rgba(112, 168, 172, 0.16) 0%, rgba(23, 45, 53, 0.14) 55%, transparent 80%)'
            : 'radial-gradient(ellipse 64% 46% at 80% 56%, rgba(112, 199, 196, 0.14) 0%, rgba(18, 38, 41, 0.14) 55%, transparent 80%)',
        }}
      />

      {/* Far Ridges & Distant Pine Silhouettes (slow parallax) */}
      <div
        className="absolute inset-0 will-change-transform"
        style={{ transform: `translate3d(${farParallaxPx.toFixed(1)}px, 0, 0)` }}
      >
        <svg viewBox="0 0 1600 600" preserveAspectRatio="none" className="h-[74%] w-full">
          <path
            d="M0 390 Q240 310 510 365 T1040 330 T1600 355 L1600 600 L0 600 Z"
            fill="#0a161d"
          />
          <path
            d="M0 440 Q320 375 680 420 T1240 390 T1600 415 L1600 600 L0 600 Z"
            fill="#081218"
          />
        </svg>
        <div className="absolute inset-x-0 bottom-[30%] flex items-end">
          {TREE_SILHOUETTES_FAR.map((t, i) => (
            <div
              key={i}
              style={{ left: `${t.x}%` }}
              className="absolute bottom-0 -translate-x-1/2 opacity-80"
            >
              <PineTreeSvg heightPx={t.h} widthPx={t.w} fill="#09151b" />
            </div>
          ))}
        </div>
      </div>

      {/* Valley Fog Bank behind Midground */}
      <div
        className={`absolute inset-x-0 top-[44%] h-[30%] bg-gradient-to-b from-transparent via-[#7fb0b4]/14 to-[#081016]/70 blur-xl ${
          reducedMotion ? '' : 'stage-fog-drift'
        }`}
      />

      {/* 2. MIDGROUND FOREST, OVERHEAD UTILITY LINES & SODIUM STREETLIGHT */}
      <div
        className="absolute inset-0 will-change-transform"
        style={{ transform: `translate3d(${midParallaxPx.toFixed(1)}px, 0, 0)` }}
      >
        {/* Midground Pines */}
        {midTrees.map((t, idx) => (
          <div
            key={idx}
            style={{ left: `${t.x}%`, bottom: '28%' }}
            className="absolute -translate-x-1/2"
          >
            <PineTreeSvg heightPx={t.h} widthPx={t.w} fill="#0b181b" rimFill="#173136" />
          </div>
        ))}

        {/* Overhead 60 Hz Power Poles & Sagging Utility Wires */}
        {isBend ? (
          <svg
            viewBox="0 0 1400 720"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
          >
            {/* Pole West (x ~ 24%) */}
            <rect x="330" y="76" width="14" height="445" fill="#171412" />
            <rect x="302" y="102" width="70" height="8" fill="#1e1916" />
            <circle cx="308" cy="100" r="3" fill="#5b7885" />
            <circle cx="366" cy="100" r="3" fill="#5b7885" />
            {/* County Route 14 Sign on West Pole */}
            <rect x="323" y="346" width="28" height="16" rx="1" fill="#232c36" stroke="#647486" strokeWidth="1" />
            <text x="337" y="357" textAnchor="middle" fill="#cbd5e1" fontSize="6.5" fontFamily="monospace">
              RT 14
            </text>
            {/* Pole East Sodium Lamp (x ~ 62%) */}
            <rect x="862" y="64" width="16" height="460" fill="#181512" />
            <rect x="830" y="92" width="78" height="9" fill="#201b17" />
            <circle cx="836" cy="89" r="3.2" fill="#5b7885" />
            <circle cx="902" cy="89" r="3.2" fill="#5b7885" />
            {/* Swan-neck Sodium Lamp Arm */}
            <path
              d="M866 136 Q842 106 812 126"
              fill="none"
              stroke="#3a454f"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <ellipse cx="808" cy="130" rx="11" ry="5" fill="#28313a" />
            <ellipse
              cx="808"
              cy="132"
              rx="8"
              ry="3.5"
              fill={carrierResonanceActive ? '#ffe8b5' : '#eab867'}
              opacity={carrierResonanceActive ? 0.96 : 0.85}
            />
            {/* Sagging utility cables */}
            <path
              d="M0 118 Q170 156 306 105 M306 105 Q570 165 834 95 M834 95 Q1115 152 1400 112"
              fill="none"
              stroke={carrierResonanceActive ? '#4a6b70' : '#1f2b33'}
              strokeWidth={carrierResonanceActive ? '1.8' : '1.4'}
            />
            <path
              d="M0 128 Q170 168 368 106 M368 106 Q620 176 904 97 M904 97 Q1145 162 1400 124"
              fill="none"
              stroke="#172027"
              strokeWidth="1.2"
            />
          </svg>
        ) : (
          /* Treeline Substation Utility Span in Distance */
          <svg
            viewBox="0 0 1400 720"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
          >
            <rect x="1220" y="130" width="10" height="360" fill="#11171a" />
            <rect x="1194" y="148" width="62" height="6" fill="#182024" />
            <path
              d="M0 115 Q620 185 1196 150 M0 128 Q640 198 1252 152"
              fill="none"
              stroke="#172328"
              strokeWidth="1.2"
            />
            {/* Distant substation amber beacon */}
            <circle
              cx="1264"
              cy="192"
              r={carrierResonanceActive ? 5 : 3.5}
              fill={carrierResonanceActive ? '#9ee0d8' : '#70c7c4'}
              opacity={0.78}
            />
          </svg>
        )}
      </div>

      {/* 3. WALKABLE GROUND PLANE: WET ASPHALT, GRAVEL SHOULDER, DITCH & FOOTPATH */}
      {isBend ? (
        <div className="absolute inset-x-0 bottom-0 h-[38%]">
          {/* Roadside mossy bank & ditch behind guardrail */}
          <div
            className="absolute inset-x-0 top-0 h-[26%]"
            style={{
              background:
                'linear-gradient(180deg, #0b1615 0%, #111b19 60%, #1a211f 100%)',
            }}
          />
          {/* Gravel shoulder */}
          <div
            className="absolute inset-x-0 top-[24%] h-[28%]"
            style={{
              background:
                'linear-gradient(180deg, #1b2226 0%, #20272d 62%, #192028 100%)',
            }}
          />
          {/* Wet November Asphalt */}
          <div
            className="absolute inset-x-0 top-[50%] h-[50%]"
            style={{
              background:
                'linear-gradient(180deg, #121922 0%, #0d131b 45%, #070b10 100%)',
            }}
          />
          {/* Subtle painted road stripe & puddle specular highlights */}
          <div
            className="absolute left-[4%] right-[8%] top-[73%] h-[2px] opacity-35"
            style={{
              background:
                'repeating-linear-gradient(90deg, #a8874a 0px, #a8874a 36px, transparent 36px, transparent 74px)',
            }}
          />
          <div
            className="absolute left-[29%] top-[61%] h-[18px] w-[14%] rounded-full bg-[#eab867]/15 blur-md"
          />
          <div
            className="absolute left-[43%] top-[59%] h-[12px] w-[10%] rounded-full bg-[#c75a4a]/16 blur-md"
          />
          <div
            className="absolute left-[56%] top-[64%] h-[22px] w-[20%] rounded-full bg-[#eab867]/22 blur-md"
          />
          {/* Roadside drainage ditch indentation on East shoulder (for field radio) */}
          <div
            className="absolute left-[60%] top-[34%] h-[16%] w-[11%] rounded-full border-t border-[#213336] bg-[#081012]/90 blur-[1px]"
          />
          {/* Muddy footpath angling off right edge toward Pine Treeline + warm trailhead lantern glow */}
          <div
            className="absolute right-0 top-[36%] h-[24%] w-[16%] -skew-y-3"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(44, 34, 24, 0.72) 45%, rgba(56, 42, 30, 0.92) 100%)',
            }}
          />
          <div
            className="absolute right-[5%] top-[18%] h-24 w-24 rounded-full bg-[#f2cb7e]/14 blur-xl"
          />
        </div>
      ) : (
        /* Pine Treeline Ground: dark pine needle floor & curving muddy path */
        <div className="absolute inset-x-0 bottom-0 h-[38%]">
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, #0a1412 0%, #101916 42%, #080d0c 100%)',
            }}
          />
          <svg viewBox="0 0 1400 280" preserveAspectRatio="none" className="h-full w-full">
            <path
              d="M0 115 Q320 142 680 132 T1400 105 L1400 198 Q1040 192 670 212 T0 192 Z"
              fill="#1d1813"
              opacity="0.9"
            />
            <path
              d="M0 138 Q340 164 680 154 T1400 128 L1400 166 Q1040 164 670 182 T0 166 Z"
              fill="#272018"
              opacity="0.68"
            />
          </svg>
        </div>
      )}

      {/* 4. GALVANIZED STEEL GUARDRAIL & PATROL CRUISER IN FOG (BEND) */}
      {isBend && (
        <>
          {/* Inspector Voss's County Patrol Cruiser emerging through mist */}
          <div
            style={{ left: '43%', top: '53%' }}
            className={`absolute -translate-x-1/2 -translate-y-full transition-all duration-1000 ${
              cruiserVisible ? 'opacity-90 translate-x-0' : 'opacity-0 -translate-x-6'
            }`}
          >
            {/* Twin foggy halogen headlight beams sweeping wet asphalt */}
            <div
              className="pointer-events-none absolute left-[74%] top-[62%] h-24 w-64 -translate-y-1/2 opacity-55 mix-blend-screen"
              style={{
                background:
                  'conic-gradient(from 68deg at 0% 50%, transparent 0deg, rgba(248, 224, 174, 0.34) 16deg, transparent 34deg)',
              }}
            />
            <svg width="210" height="82" viewBox="0 0 210 82" aria-hidden="true">
              {/* Ground shadow */}
              <ellipse cx="105" cy="74" rx="88" ry="7" fill="#030508" opacity="0.88" />
              {/* Boxy 1986 Patrol Sedan Silhouette */}
              <path
                d="M18 54 L26 36 L60 34 L76 18 L138 18 L160 34 L194 38 L198 58 L16 58 Z"
                fill="#111821"
                stroke="#2b3847"
                strokeWidth="1.5"
              />
              {/* Windshield & side glass */}
              <path d="M80 22 L134 22 L152 34 L66 34 Z" fill="#1c2a38" opacity="0.82" />
              {/* Frozen wiper mid-arc if Voss is shaken */}
              <line
                x1="138"
                y1="34"
                x2={vossShaken ? '126' : '150'}
                y2={vossShaken ? '23' : '32'}
                stroke="#7f93a8"
                strokeWidth="1.4"
              />
              {/* Roof patrol bar (amber/dim red marker) */}
              <rect x="92" y="13" width="28" height="5" rx="1" fill="#1e2630" stroke="#3b4959" strokeWidth="1" />
              <rect x="95" y="14" width="8" height="3" fill="#eab867" opacity="0.7" />
              {/* County badge stripe */}
              <rect x="34" y="43" width="154" height="3" fill="#2c3e4f" />
              {/* Headlight & taillight */}
              <circle cx="194" cy="44" r="4" fill="#ffe8b0" />
              <rect x="17" y="42" width="4" height="8" fill="#c75a4a" opacity="0.85" />
              {/* Wheels */}
              <circle cx="54" cy="59" r="12" fill="#070a0e" stroke="#2c3948" strokeWidth="2" />
              <circle cx="54" cy="59" r="5" fill="#4f5f70" />
              <circle cx="156" cy="59" r="12" fill="#070a0e" stroke="#2c3948" strokeWidth="2" />
              <circle cx="156" cy="59" r="5" fill="#4f5f70" />
            </svg>
          </div>

          {/* Galvanized Guardrail along Bend */}
          <div style={{ left: '16%', right: '14%', top: '61%' }} className="absolute h-10">
            <svg viewBox="0 0 1000 56" preserveAspectRatio="none" className="h-full w-full">
              {[70, 210, 350, 490, 630, 770, 910].map((px) => (
                <rect key={px} x={px} y="16" width="8" height="36" fill="#1e2630" />
              ))}
              <rect x="0" y="18" width="1000" height="10" fill="#2f3a46" />
              <rect x="0" y="21" width="1000" height="3" fill="#4d5d6e" opacity="0.7" />
              <rect x="0" y="26" width="1000" height="2" fill="#131920" />
            </svg>
          </div>
        </>
      )}

      {/* 5. SODIUM STREETLIGHT VOLUMETRIC CONE & WET REFLECTION (BEND) */}
      {isBend && (
        <div
          style={{ left: '58%', top: '18%' }}
          className={`pointer-events-none absolute -translate-x-1/2 transition-opacity duration-200 ${
            carrierResonanceActive && !reducedMotion
              ? 'opacity-95 animate-pulse'
              : radioNear866
              ? 'opacity-90'
              : 'opacity-72'
          }`}
        >
          <div
            className="h-[360px] w-[340px]"
            style={{
              background:
                'radial-gradient(ellipse 52% 85% at 50% 8%, rgba(234, 184, 103, 0.34) 0%, rgba(234, 184, 103, 0.14) 48%, transparent 80%)',
            }}
          />
        </div>
      )}

      {/* 6. CANONICAL IN-WORLD PROPS ALIGNED TO HOTSPOTS */}
      {isBend ? (
        <>
          {/* Daniel's Upright Bicycle (hs_s1e1_bike at x:34, y:62) */}
          <div style={{ left: '34%', top: '66%' }} className="absolute -translate-x-1/2 -translate-y-full">
            <svg width="96" height="66" viewBox="0 0 96 66" aria-hidden="true">
              {/* Ground shadow */}
              <ellipse cx="48" cy="60" rx="34" ry="4.5" fill="#030508" opacity="0.88" />
              {/* Warm amber dynamo aura when still warm */}
              <circle cx="24" cy="44" r="9" fill="#eab867" opacity={inspectedBike ? 0.36 : 0.22} />
              {/* Headlamp cone spilling across wet gravel */}
              <polygon points="73,24 96,35 96,58 71,29" fill="#f7dfad" opacity="0.34" />
              {/* Rear & front spoked wheels */}
              <circle cx="24" cy="44" r="15" fill="none" stroke="#647486" strokeWidth="2.4" />
              <line x1="12" y1="35" x2="36" y2="53" stroke="#455566" strokeWidth="0.7" />
              <line x1="12" y1="53" x2="36" y2="35" stroke="#455566" strokeWidth="0.7" />
              <circle cx="24" cy="44" r="2.5" fill="#eab867" />
              <circle cx="72" cy="44" r="15" fill="none" stroke="#647486" strokeWidth="2.4" />
              <line x1="60" y1="35" x2="84" y2="53" stroke="#455566" strokeWidth="0.7" />
              <line x1="60" y1="53" x2="84" y2="35" stroke="#455566" strokeWidth="0.7" />
              <circle cx="72" cy="44" r="2.5" fill="#9fb0c2" />
              {/* Chainring & pedals */}
              <circle cx="44" cy="44" r="5" fill="none" stroke="#748699" strokeWidth="1.2" />
              {/* Frame & handlebars */}
              <path
                d="M24 44 L44 44 L58 24 L36 24 Z M44 44 L36 20 M58 24 L66 15 M72 44 L64 17"
                fill="none"
                stroke="#8597aa"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Saddle */}
              <rect x="30" y="18" width="12" height="3.5" rx="1.5" fill="#2c2420" />
              {/* Handlebar grip & glowing amber headlamp */}
              <line x1="63" y1="15" x2="72" y2="14" stroke="#2c3844" strokeWidth="3" strokeLinecap="round" />
              <circle cx="72" cy="24" r="3.4" fill="#ffe4a1" />
              {/* Masking tape scrap on brake cable ("8 · 6 · 6") */}
              <rect
                x="56"
                y="22"
                width="7"
                height="4"
                rx="0.6"
                transform="rotate(-18 56 22)"
                fill={inspectedBike ? '#f7dfad' : '#d8ccb2'}
                stroke="#8c7b58"
                strokeWidth="0.6"
              />
            </svg>
          </div>

          {/* Modified Dead-Band Field Radio in Ditch (hs_s1e1_radio at x:64) */}
          <div style={{ left: '64%', top: '71%' }} className="absolute -translate-x-1/2 -translate-y-full">
            {!hasRadio ? (
              <div className="relative">
                <div
                  className="pointer-events-none absolute left-1/2 top-1/2 h-14 w-20 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#7ae6db]/22 blur-md"
                />
                <svg width="46" height="44" viewBox="0 0 46 44" aria-hidden="true" className="relative">
                  <ellipse cx="23" cy="39" rx="16" ry="3.5" fill="#030608" opacity="0.86" />
                  {/* Telescopic whip antenna */}
                  <line x1="35" y1="18" x2="41" y2="2" stroke="#98aab9" strokeWidth="1.4" />
                  <circle cx="41" cy="2" r="1.4" fill="#7ae6db" />
                  {/* Brushed metal field radio body */}
                  <rect x="8" y="17" width="29" height="21" rx="2" fill="#27313b" stroke="#536577" strokeWidth="1.2" />
                  {/* Speaker grille */}
                  <rect x="11" y="21" width="12" height="13" fill="#131920" />
                  <line x1="13" y1="24" x2="21" y2="24" stroke="#394756" strokeWidth="1" />
                  <line x1="13" y1="27" x2="21" y2="27" stroke="#394756" strokeWidth="1" />
                  <line x1="13" y1="30" x2="21" y2="30" stroke="#394756" strokeWidth="1" />
                  {/* Backlit 86.6 dial window */}
                  <rect x="25" y="21" width="9" height="5" fill="#173838" stroke="#7ae6db" strokeWidth="0.8" />
                  <circle cx="29.5" cy="31" r="2.4" fill="#f2cb7e" />
                </svg>
              </div>
            ) : (
              /* Muddy indentation left behind once the radio is picked up */
              <svg width="40" height="14" viewBox="0 0 40 14" aria-hidden="true">
                <ellipse cx="20" cy="7" rx="14" ry="4" fill="#0a0f12" stroke="#1d272e" strokeWidth="1" opacity="0.8" />
              </svg>
            )}
          </div>
        </>
      ) : (
        /* Pine Treeline Props: Chalk Post, Substation Sign & Orbit Arcade Brass Token */
        <>
          {/* Rusted Guardrail Post with Torch-Revealed Phosphorus Chalk (hs_s1e1_chalk at x:78, y:44) */}
          <div style={{ left: '78%', top: '58%' }} className="absolute -translate-x-1/2 -translate-y-full">
            <svg width="110" height="86" viewBox="0 0 110 86" aria-hidden="true">
              {/* Guardrail stub post & bent beam */}
              <rect x="44" y="26" width="10" height="56" fill="#262c32" stroke="#3d4650" strokeWidth="1" />
              <rect x="10" y="34" width="90" height="14" rx="1" fill="#323b44" stroke="#4f5c68" strokeWidth="1" />
              <rect x="10" y="38" width="90" height="4" fill="#1b2128" />
              {/* Phosphorus chalk number inscription — invisible until flashlight beam falls across */}
              <g opacity={chalkLit ? 0.96 : inspectedChalk ? 0.35 : 0.04} className="transition-opacity duration-200">
                <text
                  x="55"
                  y="31"
                  textAnchor="middle"
                  fill={chalkLit ? '#9ff3ea' : '#6ea8a4'}
                  fontSize="8.5"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  02:12 · VOSS
                </text>
              </g>
            </svg>
          </div>

          {/* Substation Wooden Trail Signpost at East Ridge (x:88) */}
          <div style={{ left: '89%', top: '65%' }} className="absolute -translate-x-1/2 -translate-y-full">
            <svg width="68" height="92" viewBox="0 0 68 92" aria-hidden="true">
              <ellipse cx="34" cy="87" rx="14" ry="4" fill="#030507" opacity="0.85" />
              <rect x="31" y="22" width="6" height="65" fill="#1f1b18" />
              <polygon points="10,16 56,16 64,25 56,34 10,34" fill="#28231e" stroke="#4a4035" strokeWidth="1" />
              <text x="34" y="28" textAnchor="middle" fill="#a8b5c2" fontSize="6.5" fontFamily="monospace">
                SUBSTATION
              </text>
            </svg>
          </div>

          {/* Brass Token & Warped Flyer Pressed into Mud (hs_s1e1_token at x:52, y:74) */}
          <div style={{ left: '52%', top: '78%' }} className="absolute -translate-x-1/2 -translate-y-full">
            <svg width="46" height="24" viewBox="0 0 46 24" aria-hidden="true">
              {/* Mud puddle & rain-warped Orbit Arcade handbill */}
              <ellipse cx="22" cy="17" rx="18" ry="5" fill="#0a1214" opacity="0.88" />
              <polygon
                points="8,14 27,10 31,18 11,21"
                fill="#c2b494"
                opacity={hasToken ? 0.35 : 0.68}
              />
              {!hasToken && (
                <>
                  <circle cx="32" cy="14" r="5" fill="#eab867" stroke="#996d28" strokeWidth="1" />
                  <circle cx="32" cy="14" r="2.2" fill="none" stroke="#614210" strokeWidth="0.8" />
                </>
              )}
            </svg>
          </div>
        </>
      )}

      {/* 7. DIAGONAL NOVEMBER DRIZZLE OVERLAY */}
      {!reducedMotion && (
        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'repeating-linear-gradient(-16deg, rgba(160, 198, 212, 0.22) 0px, rgba(160, 198, 212, 0.22) 1px, transparent 1px, transparent 22px)',
          }}
        />
      )}
    </div>
  );
}
