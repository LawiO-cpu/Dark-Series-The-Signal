import type { YearKey } from '../../types/game';
import type { ScenePropStates } from '../visuals/SceneAtmosphere';

export interface Episode25DWorldProps {
  episodeId: string;
  roomId: string;
  year: YearKey;
  scrollT: number;
  flashlightOn: boolean;
  aimWorld: { x: number; y: number };
  inspectedIds: string[];
  propStates: ScenePropStates;
  radioNear866?: boolean;
  reducedMotion?: boolean;
}

function isBeamNear(
  flashlightOn: boolean,
  aimWorld: { x: number; y: number },
  tx: number,
  ty: number,
  radius = 18
) {
  return flashlightOn && Math.hypot(aimWorld.x - tx, aimWorld.y - ty) <= radius;
}

function WorldGrainAndRim({ year }: { year: YearKey }) {
  const topTint =
    year === 1920
      ? 'rgba(229, 169, 85, 0.08)'
      : year === 1953
      ? 'rgba(108, 184, 180, 0.07)'
      : year === 2019
      ? 'rgba(124, 181, 217, 0.07)'
      : 'rgba(234, 184, 103, 0.06)';
  return (
    <>
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(ellipse 75% 58% at 50% 42%, ${topTint} 0%, transparent 72%)`,
        }}
      />
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 1px, transparent 1px, transparent 3px)',
        }}
      />
    </>
  );
}

/**
 * Bespoke layered 2.5D Analog Temporal Noir environments for S1 E2 through S3 E5,
 * matching canonical room layouts, floor materials, parallax depths, and hotspot anchors.
 */
export function Episode25DWorlds({
  episodeId,
  roomId,
  year,
  scrollT,
  flashlightOn,
  aimWorld,
  inspectedIds,
  propStates,
  radioNear866 = false,
  reducedMotion = false,
}: Episode25DWorldProps) {
  const farParallaxPx = reducedMotion ? 0 : (scrollT - 0.5) * 40;
  const midParallaxPx = reducedMotion ? 0 : (scrollT - 0.5) * 16;
  const lampDimmed = Boolean(propStates.lampDimmed);
  const tvActive = propStates.tvActive ?? true;
  const windowWiped = Boolean(propStates.windowWiped);

  // ---------------- S1 E2: LIND HOUSE · DANIEL'S ROOM (1986) ----------------
  if (episodeId === 's1e2') {
    const isDesk = roomId !== 'window';
    const glassBeam = isBeamNear(flashlightOn, aimWorld, 75, 52, 18);
    const glassInspected = inspectedIds.includes('hs_s1e2_glass');

    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden bg-[#080c12]">
        <div
          className="absolute inset-0"
          style={{
            background: isDesk
              ? 'linear-gradient(180deg, #0d141d 0%, #141c26 52%, #0a0e14 100%)'
              : 'linear-gradient(180deg, #071019 0%, #0e1c27 54%, #080d12 100%)',
          }}
        />
        <WorldGrainAndRim year={year} />

        {/* Far Layer: Night Pine Ridge visible through corridor/window */}
        <div
          className="absolute inset-0 will-change-transform"
          style={{ transform: `translate3d(${farParallaxPx.toFixed(1)}px, 0, 0)` }}
        >
          {!isDesk && (
            <svg viewBox="0 0 1400 720" preserveAspectRatio="none" className="h-full w-full">
              <circle cx="1010" cy="145" r="34" fill="#d8ebfa" opacity="0.22" />
              <path d="M560 440 L740 315 L910 385 L1085 280 L1260 390 L1400 350 L1400 560 L560 560 Z" fill="#09151d" />
              {/* Distant mast amber blink */}
              <line x1="1120" y1="150" x2="1120" y2="335" stroke="#283d4a" strokeWidth="2.5" />
              <circle cx="1120" cy="148" r="4" fill="#eab867" opacity="0.82" />
            </svg>
          )}
        </div>

        {/* Midground Architecture: Cedar Wainscot, Desk, Window & Evidence Board */}
        <div
          className="absolute inset-0 will-change-transform"
          style={{ transform: `translate3d(${midParallaxPx.toFixed(1)}px, 0, 0)` }}
        >
          {isDesk ? (
            <svg viewBox="0 0 1400 720" preserveAspectRatio="none" className="h-full w-full">
              {/* Slatted 1986 bedroom paneling */}
              <rect x="0" y="0" width="1400" height="495" fill="#131922" />
              {Array.from({ length: 28 }).map((_, i) => (
                <line key={i} x1={i * 52} y1="0" x2={i * 52} y2="495" stroke="#0b1016" strokeWidth="2" />
              ))}
              {/* Hallway doorway left */}
              <rect x="52" y="130" width="138" height="365" fill="#080b10" stroke="#293442" strokeWidth="4" />
              {/* Warm amber desk lamp pool */}
              <ellipse
                cx="510"
                cy="355"
                rx="320"
                ry="210"
                fill="#eab867"
                opacity={lampDimmed ? 0.08 : 0.22}
              />
              {/* Wide Oak Radio Desk */}
              <polygon points="240,382 1110,382 1145,412 205,412" fill="#2c2219" stroke="#524030" strokeWidth="2" />
              <rect x="220" y="412" width="910" height="22" fill="#1e1711" />
              <rect x="255" y="434" width="38" height="126" fill="#16110d" />
              <rect x="1065" y="434" width="38" height="126" fill="#16110d" />
              {/* Margin Subtraction Pad (hs_s1e2_math at x:28, y:44) */}
              <g transform="translate(330, 290)">
                <rect x="0" y="0" width="122" height="90" fill="#d9ceb5" stroke="#7d7158" strokeWidth="1.5" />
                <line x1="14" y1="22" x2="108" y2="22" stroke="#8aa3b8" strokeWidth="1" />
                <line x1="14" y1="42" x2="108" y2="42" stroke="#8aa3b8" strokeWidth="1" />
                <text x="61" y="38" textAnchor="middle" fill="#1d222b" fontSize="13" fontFamily="monospace" fontWeight="700">
                  1986-33=1953
                </text>
                <text x="61" y="64" textAnchor="middle" fill="#8f362d" fontSize="11" fontFamily="monospace">
                  02:12 · LOOP
                </text>
              </g>
              {/* Oscilloscope & Portable CRT */}
              <rect x="520" y="255" width="170" height="126" rx="4" fill="#1c2632" stroke="#47596d" strokeWidth="2" />
              <rect x="536" y="272" width="102" height="72" rx="2" fill={tvActive ? '#0b2621' : '#080c10'} stroke="#5ba4a4" strokeWidth="1.5" />
              {tvActive && (
                <path
                  d="M540 308 Q558 282 576 308 T612 308 T635 308"
                  fill="none"
                  stroke={radioNear866 ? '#fde4b2' : '#70d6d1'}
                  strokeWidth="2.2"
                />
              )}
              {/* Banker Lamp */}
              <path d="M475 235 L525 235 L515 208 L485 208 Z" fill="#1d4d3e" stroke="#eab867" strokeWidth="1.4" />
              <rect x="497" y="235" width="6" height="145" fill="#705832" />
              {/* Labeled Ferric Cassette "FOR AFTER 02:12" (hs_s1e2_cassette at x:62, y:62) */}
              <g transform="translate(808, 342)">
                <rect x="0" y="0" width="110" height="62" rx="3" fill="#141a22" stroke="#d99b43" strokeWidth="1.5" />
                <rect x="12" y="10" width="86" height="22" fill="#e4d6ba" />
                <text x="55" y="24" textAnchor="middle" fill="#1a1712" fontSize="8.5" fontFamily="monospace" fontWeight="700">
                  FOR AFTER 02:12
                </text>
                <circle cx="34" cy="46" r="7" fill="#090c10" stroke="#7d8f9e" strokeWidth="1.2" />
                <circle cx="76" cy="46" r="7" fill="#090c10" stroke="#7d8f9e" strokeWidth="1.2" />
              </g>
            </svg>
          ) : (
            <svg viewBox="0 0 1400 720" preserveAspectRatio="none" className="h-full w-full">
              <rect x="0" y="0" width="1400" height="495" fill="#111821" />
              {/* Blackwood Ridge Corkboard (hs_s1e2_map at x:48, y:36) */}
              <rect x="455" y="105" width="380" height="220" fill="#2c2218" stroke="#69533d" strokeWidth="6" />
              <rect x="485" y="128" width="320" height="174" fill="#d3c5a6" opacity="0.88" />
              <path d="M510 250 Q595 170 675 215 T785 160" fill="none" stroke="#425855" strokeWidth="2.4" />
              <line x1="540" y1="225" x2="645" y2="178" stroke="#b94b3e" strokeWidth="1.8" />
              <line x1="645" y1="178" x2="740" y2="235" stroke="#b94b3e" strokeWidth="1.8" />
              <circle cx="540" cy="225" r="5" fill="#eab867" />
              <circle cx="645" cy="178" r="5" fill="#c75a4a" />
              <circle cx="740" cy="235" r="5" fill="#5ba4a4" />

              {/* Fogged Bedroom Window Frame (hs_s1e2_glass at x:75, y:52) */}
              <rect x="910" y="95" width="315" height="310" fill="rgba(16, 36, 48, 0.42)" stroke="#3e4b59" strokeWidth="8" />
              <line x1="1068" y1="95" x2="1068" y2="405" stroke="#3e4b59" strokeWidth="5" />
              <line x1="910" y1="250" x2="1225" y2="250" stroke="#3e4b59" strokeWidth="5" />
              {/* Window condensation sheen */}
              <rect
                x="918"
                y="103"
                width="299"
                height="294"
                fill="#7ea3b0"
                opacity={windowWiped ? 0.08 : 0.22}
              />
              {/* Warm Condensation Handprint & Note revealed crisply by Flashlight */}
              <g opacity={glassBeam ? 0.96 : glassInspected ? 0.42 : 0.08}>
                <ellipse cx="1040" cy="312" rx="14" ry="22" fill="#9ff3ea" opacity="0.45" />
                <text x="1068" y="362" textAnchor="middle" fill="#aef7ef" fontSize="14" fontFamily="monospace" fontWeight="700">
                  STAY UNDER 87.0
                </text>
              </g>
            </svg>
          )}
        </div>

        {/* Hardwood Oak Floor Plane & Warm Reflections */}
        <div className="absolute inset-x-0 bottom-0 h-[36%]">
          <div
            className="absolute inset-0"
            style={{
              background: 'linear-gradient(180deg, #1b1510 0%, #130f0b 55%, #090705 100%)',
            }}
          />
          <div
            className="absolute inset-0 opacity-30"
            style={{
              backgroundImage:
                'repeating-linear-gradient(90deg, rgba(0,0,0,0.45) 0px, rgba(0,0,0,0.45) 2px, transparent 2px, transparent 68px)',
            }}
          />
          <div
            className="absolute left-[26%] top-[18%] h-14 w-[38%] rounded-full blur-xl"
            style={{ background: isDesk ? 'rgba(234, 184, 103, 0.16)' : 'rgba(124, 181, 217, 0.14)' }}
          />
        </div>
      </div>
    );
  }

  // ---------------- S1 E3: BLACKWOOD SHED (1986) ----------------
  if (episodeId === 's1e3') {
    const isDoor = roomId !== 'rafters';
    const scratchBeam = isBeamNear(flashlightOn, aimWorld, 48, 28, 19);
    const scratchDone = inspectedIds.includes('hs_s1e3_scratch');

    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden bg-[#060b0f]">
        <div
          className="absolute inset-0"
          style={{
            background: isDoor
              ? 'linear-gradient(180deg, #071016 0%, #0d1c20 58%, #070b0d 100%)'
              : 'linear-gradient(180deg, #090c0e 0%, #14191c 56%, #090c0e 100%)',
          }}
        />
        <WorldGrainAndRim year={year} />

        <div
          className="absolute inset-0 will-change-transform"
          style={{ transform: `translate3d(${farParallaxPx.toFixed(1)}px, 0, 0)` }}
        >
          {isDoor && (
            <svg viewBox="0 0 1400 720" preserveAspectRatio="none" className="h-full w-full">
              <path d="M0 390 Q240 310 580 360 T1180 320 T1400 360 L1400 540 L0 540 Z" fill="#081417" />
              {[80, 190, 1140, 1265, 1345].map((px) => (
                <polygon
                  key={px}
                  points={`${px},110 ${px - 46},390 ${px + 46},390`}
                  fill="#0a181b"
                />
              ))}
            </svg>
          )}
        </div>

        <div
          className="absolute inset-0 will-change-transform"
          style={{ transform: `translate3d(${midParallaxPx.toFixed(1)}px, 0, 0)` }}
        >
          {isDoor ? (
            <svg viewBox="0 0 1400 720" preserveAspectRatio="none" className="h-full w-full">
              {/* Weathered Corrugated Tin & Cedar Shed Facade */}
              <polygon points="320,165 700,95 1080,165 1080,520 320,520" fill="#181b1e" stroke="#2f3940" strokeWidth="3" />
              {Array.from({ length: 18 }).map((_, i) => (
                <line key={i} x1={345 + i * 42} y1="168" x2={345 + i * 42} y2="520" stroke="#101417" strokeWidth="3" />
              ))}
              {/* Heavy Iron Door + Three-Symbol Padlock */}
              <rect x="615" y="235" width="170" height="285" fill="#11161c" stroke="#3b4856" strokeWidth="3" />
              <circle cx="755" cy="378" r="14" fill="#232c36" stroke="#eab867" strokeWidth="2" />
              <text x="700" y="295" textAnchor="middle" fill="#eab867" fontSize="14" fontFamily="monospace" opacity="0.72">
                △ · ∞ · ◈
              </text>
              {/* Beam Carving Hotspot (hs_s1e3_carving at x:32, y:38) */}
              <g transform="translate(390, 210)">
                <rect x="0" y="0" width="90" height="150" fill="#2b2118" stroke="#473728" strokeWidth="2" />
                <text x="45" y="62" textAnchor="middle" fill="#e6c48a" fontSize="22" fontFamily="monospace">△</text>
                <text x="45" y="102" textAnchor="middle" fill="#70c7c4" fontSize="22" fontFamily="monospace">∞</text>
              </g>
              {/* Lantern */}
              <circle cx="575" cy="242" r="6" fill="#ffe19e" />
              <ellipse cx="575" cy="290" rx="115" ry="95" fill="#eab867" opacity="0.18" />
            </svg>
          ) : (
            <svg viewBox="0 0 1400 720" preserveAspectRatio="none" className="h-full w-full">
              {/* Slanted Interior Rafters & Tin Roof */}
              <polygon points="0,0 1400,0 1400,520 0,520" fill="#101518" />
              <polygon points="100,190 700,45 1300,190 1300,218 700,74 100,218" fill="#261e16" stroke="#473828" strokeWidth="2" />
              {/* Flashlight-revealed Chalk Rafter Order Check (hs_s1e3_scratch at x:48, y:28) */}
              <g opacity={scratchBeam ? 0.96 : scratchDone ? 0.42 : 0.08}>
                <text x="670" y="165" textAnchor="middle" fill="#9ff3ea" fontSize="18" fontFamily="monospace" fontWeight="700">
                  ORDER: △ · ∞ · ◈
                </text>
              </g>
              {/* Rear Workbench & Silk-Insulated Copper Wire Spool (hs_s1e3_spool at x:68, y:64) */}
              <rect x="260" y="400" width="880" height="24" fill="#261e17" />
              <g transform="translate(915, 345)">
                <rect x="0" y="0" width="66" height="54" rx="4" fill="#7c4b27" stroke="#d99b43" strokeWidth="1.5" />
                <line x1="6" y1="12" x2="60" y2="12" stroke="#eab867" strokeWidth="2" />
                <line x1="6" y1="24" x2="60" y2="24" stroke="#eab867" strokeWidth="2" />
                <line x1="6" y1="36" x2="60" y2="36" stroke="#eab867" strokeWidth="2" />
              </g>
            </svg>
          )}
        </div>

        <div
          className="absolute inset-x-0 bottom-0 h-[35%]"
          style={{
            background: isDoor
              ? 'linear-gradient(180deg, #131b19 0%, #0d1213 55%, #07090b 100%)'
              : 'linear-gradient(180deg, #181410 0%, #100e0c 58%, #070809 100%)',
          }}
        />
      </div>
    );
  }

  // ---------------- S1 E4: SUBSTATION BASEMENT (1986) ----------------
  if (episodeId === 's1e4') {
    const isPanel = roomId !== 'meters';
    const passBeam = isBeamNear(flashlightOn, aimWorld, 50, 74, 19);
    const passDone = inspectedIds.includes('hs_s1e4_pass');

    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden bg-[#080c11]">
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(180deg, #0b1117 0%, #131b22 55%, #080b0f 100%)',
          }}
        />
        <WorldGrainAndRim year={year} />

        <div
          className="absolute inset-0 will-change-transform"
          style={{ transform: `translate3d(${midParallaxPx.toFixed(1)}px, 0, 0)` }}
        >
          <svg viewBox="0 0 1400 720" preserveAspectRatio="none" className="h-full w-full">
            {/* Concrete & Steel Substation Conduit Ribs */}
            <rect x="0" y="0" width="1400" height="500" fill="#121820" />
            {[160, 460, 760, 1060].map((px) => (
              <rect key={px} x={px} y="0" width="24" height="500" fill="#1a222d" />
            ))}
            {/* Overhead Sodium Cage Fixtures */}
            <ellipse cx="420" cy="180" rx="220" ry="130" fill="#eab867" opacity={lampDimmed ? 0.08 : 0.2} />
            <ellipse cx="980" cy="180" rx="220" ry="130" fill="#eab867" opacity={lampDimmed ? 0.08 : 0.2} />

            {isPanel ? (
              <>
                {/* Three High-Voltage Breaker Bays */}
                {[290, 560, 830].map((bx, idx) => (
                  <g key={bx}>
                    <rect x={bx} y="155" width="190" height="325" fill="#19212a" stroke="#364657" strokeWidth="2.5" />
                    <rect x={bx + 24} y="185" width="142" height="54" fill="#0c1218" stroke="#4d6073" strokeWidth="1.5" />
                    <circle cx={bx + 95} cy="212" r="14" fill="#09181b" stroke="#eab867" strokeWidth="1.5" />
                    <text x={bx + 95} y="216" textAnchor="middle" fill="#eab867" fontSize="10" fontFamily="monospace">
                      {idx === 0 ? 'B-01' : idx === 1 ? 'B-02' : 'B-03'}
                    </text>
                  </g>
                ))}
                {/* Brass Balance Rating Spec Plate (hs_s1e4_plate at x:68, y:44) */}
                <rect x="920" y="295" width="120" height="62" fill="#8b6630" stroke="#eab867" strokeWidth="2" />
                <text x="980" y="324" textAnchor="middle" fill="#1c1408" fontSize="11" fontFamily="monospace" fontWeight="700">
                  LOAD 11·11·11
                </text>
                {/* Dropped Pass #33 Lanyard on wet floor (hs_s1e4_pass at x:50, y:74) */}
                <g opacity={passBeam || passDone ? 0.96 : 0.22}>
                  <path d="M675 535 Q705 552 732 544" fill="none" stroke="#eab867" strokeWidth="3" />
                  <rect x="688" y="544" width="32" height="20" rx="2" fill="#e5d7b8" stroke="#70c7c4" strokeWidth="1.5" />
                </g>
              </>
            ) : (
              <>
                {/* Oscillograph Strip-Chart Desk (hs_s1e4_chart at x:34, y:52) */}
                <rect x="260" y="335" width="520" height="165" fill="#1c242e" stroke="#3c4c5d" strokeWidth="2" />
                <rect x="330" y="275" width="180" height="65" fill="#d9ceb5" stroke="#6c5f48" strokeWidth="1.5" />
                <polyline
                  points="345,308 380,308 395,288 410,326 428,308 495,308"
                  fill="none"
                  stroke="#c75a4a"
                  strokeWidth="2.2"
                />
              </>
            )}
          </svg>
        </div>

        {/* Wet Concrete Basement Floor + Puddle Specular */}
        <div
          className="absolute inset-x-0 bottom-0 h-[34%]"
          style={{
            background: 'linear-gradient(180deg, #161d24 0%, #0f151b 52%, #070a0e 100%)',
          }}
        >
          <div className="absolute left-[22%] top-[28%] h-10 w-[34%] rounded-full bg-[#eab867]/12 blur-md" />
          <div className="absolute left-[58%] top-[42%] h-8 w-[24%] rounded-full bg-[#70c7c4]/10 blur-md" />
        </div>
      </div>
    );
  }

  // ---------------- S1 E5 & S2 E3 & S2 E5: TUNNEL 04 / NULL ROOM ----------------
  if (episodeId === 's1e5' || episodeId === 's2e3' || episodeId === 's2e5') {
    const isNullRoom = episodeId === 's2e5';
    const is1953 = year === 1953;
    const isBulkhead = roomId === 'bulkhead' || episodeId === 's2e3';
    const chalkBeam = isBeamNear(flashlightOn, aimWorld, 75, 38, 20) || isBeamNear(flashlightOn, aimWorld, 52, 72, 20);

    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden bg-[#05080b]">
        <div
          className="absolute inset-0"
          style={{
            background: isNullRoom
              ? 'radial-gradient(circle at 50% 44%, #141c24 0%, #080c12 58%, #040508 100%)'
              : is1953
              ? 'linear-gradient(180deg, #091315 0%, #102022 55%, #070d0e 100%)'
              : 'linear-gradient(180deg, #070c11 0%, #101822 56%, #06090e 100%)',
          }}
        />
        <WorldGrainAndRim year={year} />

        <div
          className="absolute inset-0 will-change-transform"
          style={{ transform: `translate3d(${midParallaxPx.toFixed(1)}px, 0, 0)` }}
        >
          <svg viewBox="0 0 1400 720" preserveAspectRatio="none" className="h-full w-full">
            {isNullRoom ? (
              <>
                {/* Concentric Standing-Wave Seam Rings */}
                <circle cx="700" cy="300" r="245" fill="none" stroke="#70c7c4" strokeOpacity="0.18" strokeWidth="1.5" strokeDasharray="8 10" />
                <circle cx="700" cy="300" r="165" fill="none" stroke="#eab867" strokeOpacity="0.22" strokeWidth="1.5" />
                <circle cx="700" cy="300" r="90" fill="none" stroke="#9ee0d8" strokeOpacity="0.28" strokeWidth="1.2" />
                {/* Reverse Tape Reel (hs_s2e5_reel at x:52, y:54) */}
                <circle cx="728" cy="375" r="24" fill="#18212b" stroke="#eab867" strokeWidth="2" />
                <circle cx="728" cy="375" r="7" fill="#070a0f" />
                {/* Warm Brass Bicycle Bell on chair/floor (hs_s2e5_bell at x:27, y:64) */}
                <circle cx="380" cy="455" r="14" fill="#d99b43" stroke="#f7dfad" strokeWidth="1.5" />
                {/* Flashlight Wall Tally of 33 pairs (hs_s2e5_chalk at x:75, y:38) */}
                <g opacity={chalkBeam || inspectedIds.includes('hs_s2e5_chalk') ? 0.94 : 0.12}>
                  <text x="1045" y="265" textAnchor="middle" fill="#9ff3ea" fontSize="15" fontFamily="monospace" fontWeight="700">
                    |||| |||| · 33 PAIRS
                  </text>
                </g>
              </>
            ) : (
              <>
                {/* Barrel-Vaulted Tunnel Ribs receding in perspective */}
                {[0, 1, 2, 3, 4].map((step) => {
                  const inset = step * 95;
                  return (
                    <path
                      key={step}
                      d={`M${110 + inset} 530 L${110 + inset} ${210 + step * 18} Q700 ${50 + step * 35} ${1290 - inset} ${210 + step * 18} L${1290 - inset} 530`}
                      fill="none"
                      stroke={is1953 ? '#2c4a4b' : '#253342'}
                      strokeWidth={10 - step * 1.4}
                      opacity={0.75 - step * 0.1}
                    />
                  );
                })}
                {isBulkhead ? (
                  <>
                    {/* Massive Circular 02:12 Iron Bulkhead Hatch */}
                    <circle cx="950" cy="325" r="148" fill="#171f27" stroke="#4c5c6e" strokeWidth="6" />
                    <circle cx="950" cy="325" r="118" fill="#0f151b" stroke="#d99b43" strokeOpacity="0.45" strokeWidth="2" />
                    {/* Three Brass Plaques (s2e3 hs_s2e3_plaques) / Emblems */}
                    <rect x="615" y="232" width="125" height="36" fill="#2c2418" stroke="#eab867" strokeWidth="1.5" />
                    <text x="677" y="255" textAnchor="middle" fill="#f7dfad" fontSize="12" fontFamily="monospace" fontWeight="700">
                      {episodeId === 's2e3' ? '1953 · 1986 · 2019' : '△ · ∞ · ◈'}
                    </text>
                    {/* Narrow-gauge steel rail stub (hs_s1e5_stub at x:52, y:72) */}
                    <polygon points="560,545 640,485 830,485 890,545" fill="#182028" />
                    <line x1="620" y1="538" x2="725" y2="490" stroke="#7d8f9e" strokeWidth="4" />
                    <line x1="790" y1="538" x2="755" y2="490" stroke="#7d8f9e" strokeWidth="4" />
                  </>
                ) : (
                  /* Steel 3-Digit Service Locker (s1e5 arch) */
                  <g transform="translate(360, 225)">
                    <rect x="0" y="0" width="140" height="270" fill="#1d2732" stroke="#4a5b6d" strokeWidth="2.5" />
                    <rect x="26" y="42" width="88" height="34" fill="#0b1117" stroke="#70c7c4" strokeWidth="1.4" />
                    <text x="70" y="64" textAnchor="middle" fill="#eab867" fontSize="15" fontFamily="monospace" fontWeight="700">
                      2 · 1 · 2
                    </text>
                  </g>
                )}
              </>
            )}
          </svg>
        </div>

        {/* Wet Stone Tunnel Floor */}
        <div
          className="absolute inset-x-0 bottom-0 h-[34%]"
          style={{
            background: isNullRoom
              ? 'linear-gradient(180deg, #10151c 0%, #090c11 60%, #040507 100%)'
              : 'linear-gradient(180deg, #11191e 0%, #0a1014 60%, #05080a 100%)',
          }}
        />
      </div>
    );
  }

  // ---------------- S2 E1: ORBIT ARCADE (1986) ----------------
  if (episodeId === 's2e1') {
    const isFloor = roomId !== 'counter';
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden bg-[#06090f]">
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(180deg, #080d16 0%, #101926 56%, #070a10 100%)',
          }}
        />
        <WorldGrainAndRim year={year} />
        <div
          className="absolute inset-0 will-change-transform"
          style={{ transform: `translate3d(${midParallaxPx.toFixed(1)}px, 0, 0)` }}
        >
          <svg viewBox="0 0 1400 720" preserveAspectRatio="none" className="h-full w-full">
            <rect x="0" y="0" width="1400" height="500" fill="#0d131d" />
            {isFloor ? (
              <>
                {/* Row of 1986 Orbit Arcade Cabinets */}
                {[240, 480, 820, 1050].map((cx, i) => (
                  <g key={cx} transform={`translate(${cx}, 165)`}>
                    <path d="M12 0 L132 0 L146 95 L146 330 L0 330 L0 95 Z" fill="#17202d" stroke="#2d3c4f" strokeWidth="2" />
                    <rect x="18" y="18" width="108" height="32" fill="#1b140b" stroke="#eab867" strokeWidth="1.2" />
                    <rect
                      x="22"
                      y="72"
                      width="100"
                      height="84"
                      rx="4"
                      fill={i === 1 ? '#091f22' : '#08151d'}
                      stroke={i === 2 ? '#eab867' : '#5ba4a4'}
                      strokeWidth="1.6"
                    />
                    {i === 2 && (
                      <text x="72" y="118" textAnchor="middle" fill="#f7dfad" fontSize="13" fontFamily="monospace" fontWeight="700">
                        02:12 · 333
                      </text>
                    )}
                  </g>
                ))}
                {/* Exposed Rear Conduit Board on Cabinet 06 (hs_s2e1_pcb at x:38, y:52) */}
                <rect x="502" y="295" width="96" height="105" fill="#0c261d" stroke="#eab867" strokeWidth="1.8" />
                <line x1="510" y1="348" x2="590" y2="348" stroke="#70d6d1" strokeWidth="3" />
              </>
            ) : (
              <>
                {/* Prize Counter & Rain-Streaked Arcade Glass */}
                <rect x="210" y="95" width="420" height="230" fill="#0c1821" stroke="#304152" strokeWidth="6" />
                <rect x="340" y="315" width="720" height="185" fill="#1b222c" stroke="#475666" strokeWidth="2.5" />
                <rect x="665" y="485" width="145" height="62" fill="#12171d" stroke="#eab867" strokeWidth="1.6" />
              </>
            )}
          </svg>
        </div>
        {/* Checkered Arcade Linoleum with Subdued CRT Reflections */}
        <div
          className="absolute inset-x-0 bottom-0 h-[34%]"
          style={{
            background: 'linear-gradient(180deg, #121822 0%, #0b1018 58%, #06080c 100%)',
          }}
        >
          <div className="absolute left-[34%] top-[24%] h-10 w-[26%] rounded-full bg-[#70c7c4]/14 blur-md" />
          <div className="absolute left-[62%] top-[26%] h-10 w-[22%] rounded-full bg-[#eab867]/14 blur-md" />
        </div>
      </div>
    );
  }

  // ---------------- S2 E2: KELLER HOUSE STUDY (2019) ----------------
  if (episodeId === 's2e2') {
    const isWall = roomId !== 'hearth';
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden bg-[#070b11]">
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(180deg, #0b131e 0%, #121e2b 58%, #090e15 100%)',
          }}
        />
        <WorldGrainAndRim year={year} />
        <div
          className="absolute inset-0 will-change-transform"
          style={{ transform: `translate3d(${midParallaxPx.toFixed(1)}px, 0, 0)` }}
        >
          <svg viewBox="0 0 1400 720" preserveAspectRatio="none" className="h-full w-full">
            <rect x="0" y="0" width="1400" height="500" fill="#121a24" />
            {isWall ? (
              <>
                {/* Large Evidence Wall + Four Chronological Cards (hs_s2e2_cards) */}
                <rect x="330" y="95" width="560" height="295" fill="#1c222b" stroke="#455568" strokeWidth="4" />
                {[
                  { x: 375, y: 150, lbl: '1920' },
                  { x: 495, y: 195, lbl: '1953' },
                  { x: 635, y: 145, lbl: '1986' },
                  { x: 755, y: 205, lbl: '2019' },
                ].map((c) => (
                  <g key={c.lbl} transform={`translate(${c.x}, ${c.y})`}>
                    <rect x="0" y="0" width="76" height="56" fill="#d9d1c0" stroke="#2c3540" strokeWidth="1.5" />
                    <text x="38" y="34" textAnchor="middle" fill="#182028" fontSize="13" fontFamily="monospace" fontWeight="700">
                      {c.lbl}
                    </text>
                  </g>
                ))}
                <polyline
                  points="413,178 533,223 673,173 793,233"
                  fill="none"
                  stroke="#c75a4a"
                  strokeWidth="2.4"
                />
              </>
            ) : (
              <>
                {/* Cold Dark-Stone Fireplace Hearth + Unmailed Postcard (hs_s2e2_diary) */}
                <rect x="640" y="160" width="440" height="340" fill="#1b222c" stroke="#394656" strokeWidth="3" />
                <rect x="745" y="295" width="230" height="205" fill="#090c10" stroke="#2e3845" strokeWidth="3" />
                <rect x="935" y="425" width="95" height="58" fill="#dfd5c1" stroke="#85785c" strokeWidth="1.5" />
              </>
            )}
          </svg>
        </div>
        <div
          className="absolute inset-x-0 bottom-0 h-[34%]"
          style={{
            background: 'linear-gradient(180deg, #161d26 0%, #0e131a 60%, #070a0e 100%)',
          }}
        />
      </div>
    );
  }

  // ---------------- S2 E4 & S3 E3: MUNICIPAL ARCHIVE / CLINICAL VAULT (1953) ----------------
  if (episodeId === 's2e4' || episodeId === 's3e3') {
    const isClinical = episodeId === 's3e3';
    const isTable = roomId !== 'stacks';
    const sealBeam = isBeamNear(flashlightOn, aimWorld, 22, 68, 20);

    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden bg-[#070d0f]">
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(180deg, #0a1416 0%, #122124 58%, #080f11 100%)',
          }}
        />
        <WorldGrainAndRim year={year} />
        <div
          className="absolute inset-0 will-change-transform"
          style={{ transform: `translate3d(${midParallaxPx.toFixed(1)}px, 0, 0)` }}
        >
          <svg viewBox="0 0 1400 720" preserveAspectRatio="none" className="h-full w-full">
            <rect x="0" y="0" width="1400" height="500" fill="#101b1d" />
            {isClinical ? (
              <>
                {/* Clinical Tiled Wainscot + Illuminated X-Ray Lightbox (hs_s3e3_xray at x:42, y:44) */}
                <rect x="440" y="135" width="300" height="195" fill="#102b30" stroke="#70c7c4" strokeWidth="4" />
                <ellipse cx="590" cy="232" rx="75" ry="62" fill="#9ee0d8" opacity="0.22" />
                <path d="M555 215 Q590 185 625 215 Q620 265 590 272 Q560 265 555 215 Z" fill="none" stroke="#d5f7f3" strokeWidth="2.5" />
                {/* Exam Desk & Property Envelope #33 (hs_s3e3_envelope at x:70, y:58) */}
                <rect x="250" y="370" width="880" height="130" fill="#1c2528" stroke="#3b4c52" strokeWidth="2.5" />
                <rect x="920" y="325" width="120" height="72" fill="#d1bc8e" stroke="#75623d" strokeWidth="1.5" />
                {/* Flashlight-revealed Blue Grease-Pencil Ledger Margin (hs_s3e3_seal at x:22, y:68) */}
                <g opacity={sealBeam || inspectedIds.includes('hs_s3e3_seal') ? 0.95 : 0.14}>
                  <rect x="255" y="420" width="110" height="46" fill="#0d1b20" stroke="#7cb5d9" strokeWidth="1.5" />
                  <text x="310" y="447" textAnchor="middle" fill="#99d6ff" fontSize="11" fontFamily="monospace" fontWeight="700">
                    SUBJECT 33
                  </text>
                </g>
              </>
            ) : isTable ? (
              <>
                {/* Glass Light Table with Two Silver-Gelatin Contact Prints (hs_s2e4_frame_a) */}
                <rect x="290" y="330" width="520" height="170" fill="#1b2426" stroke="#3b4e52" strokeWidth="2.5" />
                <rect x="360" y="255" width="240" height="82" fill="#17383a" stroke="#70c7c4" strokeWidth="2.5" />
                <rect x="382" y="268" width="84" height="56" fill="#cbd5dc" opacity="0.82" />
                <rect x="492" y="268" width="84" height="56" fill="#cbd5dc" opacity="0.82" />
              </>
            ) : (
              <>
                {/* Rolling Olive-Steel Restricted Stacks + Drawer 1953-B (hs_s2e4_drawer) */}
                {[220, 480, 760, 1020].map((sx) => (
                  <rect key={sx} x={sx} y="105" width="210" height="395" fill="#152022" stroke="#2f4346" strokeWidth="2" />
                ))}
                <rect x="870" y="305" width="160" height="62" fill="#203134" stroke="#eab867" strokeWidth="2" />
                <text x="950" y="340" textAnchor="middle" fill="#f7dfad" fontSize="13" fontFamily="monospace" fontWeight="700">
                  1953 - B
                </text>
              </>
            )}
          </svg>
        </div>
        <div
          className="absolute inset-x-0 bottom-0 h-[34%]"
          style={{
            background: 'linear-gradient(180deg, #131c1e 0%, #0b1113 60%, #050809 100%)',
          }}
        />
      </div>
    );
  }

  // ---------------- S3 E4: OPERATOR RELAY BUNKER (2019) ----------------
  if (episodeId === 's3e4') {
    const counterBeam = isBeamNear(flashlightOn, aimWorld, 76, 34, 20);
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden bg-[#060a11]">
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(180deg, #09111c 0%, #101c2b 58%, #070b12 100%)',
          }}
        />
        <WorldGrainAndRim year={year} />
        <div
          className="absolute inset-0 will-change-transform"
          style={{ transform: `translate3d(${midParallaxPx.toFixed(1)}px, 0, 0)` }}
        >
          <svg viewBox="0 0 1400 720" preserveAspectRatio="none" className="h-full w-full">
            {/* Concrete Bunker Ribs + Modern Server Racks */}
            <rect x="0" y="0" width="1400" height="500" fill="#101824" />
            {[160, 1100].map((rx) => (
              <rect key={rx} x={rx} y="100" width="170" height="400" fill="#0b111a" stroke="#2c3e55" strokeWidth="2" />
            ))}
            {/* Broadcast Console Desk & Spectrogram Printout (hs_s3e4_voice at x:52, y:46) */}
            <rect x="420" y="315" width="560" height="185" fill="#16202e" stroke="#425874" strokeWidth="2.5" />
            <rect x="595" y="210" width="210" height="105" fill="#081522" stroke="#7cb5d9" strokeWidth="2" />
            <polyline points="615,265 655,235 695,282 735,230 785,265" fill="none" stroke="#8ad2ff" strokeWidth="2.2" />
            {/* Swivel Chair Armrest (hs_s3e4_chair at x:26, y:66) */}
            <rect x="330" y="365" width="76" height="125" rx="8" fill="#1b2430" stroke="#53667d" strokeWidth="2" />
            {/* Mechanical Cycle Odometer tucked in rack recess (hs_s3e4_counter at x:76, y:34) */}
            <g opacity={counterBeam || inspectedIds.includes('hs_s3e4_counter') ? 0.96 : 0.14}>
              <rect x="995" y="195" width="130" height="52" fill="#09131c" stroke="#eab867" strokeWidth="1.8" />
              <text x="1060" y="226" textAnchor="middle" fill="#f7dfad" fontSize="14" fontFamily="monospace" fontWeight="700">
                CYCLE: 033
              </text>
            </g>
          </svg>
        </div>
        <div
          className="absolute inset-x-0 bottom-0 h-[34%]"
          style={{
            background: 'linear-gradient(180deg, #131b26 0%, #0b1018 60%, #06080c 100%)',
          }}
        />
      </div>
    );
  }

  // ---------------- S3 E1, S3 E2, S3 E5: 1920 OLD MILL / MAST / ORIGIN CHAMBER ----------------
  const isMast = episodeId === 's3e2';
  const isOrigin = episodeId === 's3e5';
  const flashlight1920Beam =
    isBeamNear(flashlightOn, aimWorld, 24, 66, 20) || isBeamNear(flashlightOn, aimWorld, 24, 58, 20);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden bg-[#0c0906]">
      <div
        className="absolute inset-0"
        style={{
          background: isMast
            ? 'linear-gradient(180deg, #110e0a 0%, #241b12 56%, #0c0906 100%)'
            : isOrigin
            ? 'linear-gradient(180deg, #0d0a07 0%, #1d160e 58%, #090705 100%)'
            : 'linear-gradient(180deg, #130e09 0%, #231910 56%, #0d0906 100%)',
        }}
      />
      <WorldGrainAndRim year={year} />

      <div
        className="absolute inset-0 will-change-transform"
        style={{ transform: `translate3d(${farParallaxPx.toFixed(1)}px, 0, 0)` }}
      >
        {isMast && (
          <svg viewBox="0 0 1400 720" preserveAspectRatio="none" className="h-full w-full">
            <path d="M0 430 Q350 320 720 390 T1400 350 L1400 580 L0 580 Z" fill="#17120c" />
          </svg>
        )}
      </div>

      <div
        className="absolute inset-0 will-change-transform"
        style={{ transform: `translate3d(${midParallaxPx.toFixed(1)}px, 0, 0)` }}
      >
        <svg viewBox="0 0 1400 720" preserveAspectRatio="none" className="h-full w-full">
          {isMast ? (
            <>
              {/* 1920 Steel & Timber Broadcast Mast + Guy-Wires */}
              <polygon points="700,35 580,505 820,505" fill="none" stroke="#967449" strokeWidth="4" />
              <line x1="700" y1="80" x2="180" y2="510" stroke="#c79556" strokeWidth="1.8" strokeOpacity="0.6" />
              <line x1="700" y1="80" x2="1220" y2="510" stroke="#c79556" strokeWidth="1.8" strokeOpacity="0.6" />
              {/* Wax Cylinder Horn (hs_s3e2_wax at x:46, y:50) */}
              <polygon points="590,320 670,295 670,355 590,338" fill="#c99546" stroke="#f7dfad" strokeWidth="1.5" />
              {/* Sparking Copper Arrestor (hs_s3e2_arrestor at x:72, y:34) */}
              <circle cx="1008" cy="245" r="18" fill="#70c7c4" opacity="0.24" />
              <circle cx="1008" cy="245" r="6" fill="#e5a955" />
              {/* Guy-Wire Brass Tag (hs_s3e2_tag at x:24, y:66) */}
              <rect
                x="315"
                y="465"
                width="42"
                height="24"
                fill="#c99546"
                opacity={flashlight1920Beam || inspectedIds.includes('hs_s3e2_tag') ? 0.96 : 0.25}
              />
            </>
          ) : isOrigin ? (
            <>
              {/* Limestone Bedrock Cavern + Suspended Copper Standing-Wave Coil (hs_s3e5_coil at x:50, y:48) */}
              <ellipse cx="700" cy="300" rx="190" ry="190" fill="none" stroke="#e5a955" strokeOpacity="0.25" strokeWidth="2" />
              <ellipse cx="700" cy="300" rx="130" ry="130" fill="none" stroke="#70c7c4" strokeOpacity="0.32" strokeWidth="2" />
              <polygon points="700,200 765,300 700,400 635,300" fill="rgba(229, 169, 85, 0.22)" stroke="#fde4b2" strokeWidth="2.5" />
              {/* Master Knife-Switch (hs_s3e5_switch at x:75, y:62) */}
              <rect x="1020" y="395" width="76" height="82" fill="#2c1f12" stroke="#e5a955" strokeWidth="2" />
              <line x1="1058" y1="448" x2="1086" y2="408" stroke="#fde4b2" strokeWidth="4" />
              {/* Flashlight-revealed Oak Initials (hs_s3e5_initials at x:24, y:58) */}
              <g opacity={flashlight1920Beam || inspectedIds.includes('hs_s3e5_initials') ? 0.95 : 0.14}>
                <text x="336" y="408" textAnchor="middle" fill="#fde4b2" fontSize="14" fontFamily="serif" fontWeight="700">
                  1920 · 1953 · 1986 · 2019
                </text>
              </g>
            </>
          ) : (
            <>
              {/* 1920 Old Mill Cedar Timbers & Copper Coil Workbench (s3e1) */}
              {[180, 1180].map((tx) => (
                <rect key={tx} x={tx} y="0" width="44" height="500" fill="#241910" stroke="#453220" strokeWidth="2" />
              ))}
              <rect x="330" y="340" width="740" height="160" fill="#2a1d12" stroke="#573f27" strokeWidth="2.5" />
              {/* Silk-Wound Copper Coil */}
              <rect x="615" y="215" width="120" height="125" rx="6" fill="#7c4b23" stroke="#e5a955" strokeWidth="2" />
              <ellipse cx="675" cy="245" rx="145" ry="95" fill="#e5a955" opacity={lampDimmed ? 0.08 : 0.18} />
              {/* Rosin Ledger (hs_s3e1_ledger at x:34, y:52) */}
              <rect x="430" y="305" width="95" height="62" fill="#dccaa6" stroke="#755f3d" strokeWidth="1.5" />
              <text x="477" y="342" textAnchor="middle" fill="#23190f" fontSize="13" fontFamily="serif" fontWeight="700">
                3 · 6 · 9
              </text>
              {/* Music Box (hs_s3e1_locket at x:70, y:44) */}
              <rect x="945" y="285" width="68" height="48" fill="#5e3e1f" stroke="#fde4b2" strokeWidth="1.6" />
            </>
          )}
        </svg>
      </div>

      {/* 1920 Floor Plane */}
      <div
        className="absolute inset-x-0 bottom-0 h-[34%]"
        style={{
          background: isOrigin
            ? 'linear-gradient(180deg, #16110c 0%, #0d0a07 60%, #060403 100%)'
            : 'linear-gradient(180deg, #1e160f 0%, #130e09 60%, #080604 100%)',
        }}
      />
    </div>
  );
}
