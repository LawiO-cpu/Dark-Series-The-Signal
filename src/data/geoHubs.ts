export interface CoarseGeoHub {
  countryCode: string;
  countryName: string;
  region?: string;
  macroRegion?: string;
  city: string;
  lat: number;
  lng: number;
}

export const COUNTRY_NAMES: Record<string, string> = {
  AE: 'United Arab Emirates',
  AR: 'Argentina',
  AT: 'Austria',
  AU: 'Australia',
  BE: 'Belgium',
  BG: 'Bulgaria',
  BR: 'Brazil',
  CA: 'Canada',
  CH: 'Switzerland',
  CL: 'Chile',
  CN: 'China',
  CO: 'Colombia',
  CZ: 'Czechia',
  DE: 'Germany',
  DK: 'Denmark',
  EG: 'Egypt',
  ES: 'Spain',
  FI: 'Finland',
  FR: 'France',
  GB: 'United Kingdom',
  GH: 'Ghana',
  GR: 'Greece',
  HK: 'Hong Kong',
  HR: 'Croatia',
  HU: 'Hungary',
  ID: 'Indonesia',
  IE: 'Ireland',
  IL: 'Israel',
  IN: 'India',
  IS: 'Iceland',
  IT: 'Italy',
  JP: 'Japan',
  KE: 'Kenya',
  KR: 'South Korea',
  LT: 'Lithuania',
  MA: 'Morocco',
  MX: 'Mexico',
  MY: 'Malaysia',
  NG: 'Nigeria',
  NL: 'Netherlands',
  NO: 'Norway',
  NZ: 'New Zealand',
  PE: 'Peru',
  PH: 'Philippines',
  PK: 'Pakistan',
  PL: 'Poland',
  PT: 'Portugal',
  RO: 'Romania',
  RS: 'Serbia',
  RU: 'Russia',
  SA: 'Saudi Arabia',
  SE: 'Sweden',
  SG: 'Singapore',
  TH: 'Thailand',
  TR: 'Turkey',
  TW: 'Taiwan',
  UA: 'Ukraine',
  US: 'United States',
  VN: 'Vietnam',
  ZA: 'South Africa',
};

const MACRO_REGION_BY_COUNTRY: Record<string, string> = {
  US: 'North America',
  CA: 'North America',
  MX: 'Latin America',
  CO: 'Latin America',
  PE: 'Latin America',
  CL: 'Latin America',
  BR: 'Latin America',
  AR: 'Latin America',
  IS: 'Europe',
  GB: 'Europe',
  IE: 'Europe',
  PT: 'Europe',
  ES: 'Europe',
  FR: 'Europe',
  BE: 'Europe',
  NL: 'Europe',
  DE: 'Europe',
  CH: 'Europe',
  AT: 'Europe',
  IT: 'Europe',
  DK: 'Europe',
  NO: 'Europe',
  SE: 'Europe',
  FI: 'Europe',
  PL: 'Europe',
  CZ: 'Europe',
  HU: 'Europe',
  RO: 'Europe',
  RS: 'Europe',
  GR: 'Europe',
  HR: 'Europe',
  BG: 'Europe',
  LT: 'Europe',
  UA: 'Europe',
  RU: 'Europe',
  TR: 'Europe',
  EU: 'Europe',
  MA: 'Africa',
  GH: 'Africa',
  NG: 'Africa',
  EG: 'Africa',
  KE: 'Africa',
  ZA: 'Africa',
  TZ: 'Africa',
  UG: 'Africa',
  ET: 'Africa',
  RW: 'Africa',
  IL: 'Middle East',
  SA: 'Middle East',
  AE: 'Middle East',
  QA: 'Middle East',
  PK: 'Asia-Pacific',
  IN: 'Asia-Pacific',
  TH: 'Asia-Pacific',
  VN: 'Asia-Pacific',
  ID: 'Asia-Pacific',
  SG: 'Asia-Pacific',
  MY: 'Asia-Pacific',
  PH: 'Asia-Pacific',
  HK: 'Asia-Pacific',
  TW: 'Asia-Pacific',
  CN: 'Asia-Pacific',
  KR: 'Asia-Pacific',
  JP: 'Asia-Pacific',
  AU: 'Oceania',
  NZ: 'Oceania',
};

const US_STATE_NAMES: Record<string, string> = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California',
  CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida',
  GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana',
  IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine',
  MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi',
  MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire',
  NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota',
  OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island',
  SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah',
  VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin',
  WY: 'Wyoming',
};

const CA_PROVINCE_NAMES: Record<string, string> = {
  AB: 'Alberta',
  BC: 'British Columbia',
  MB: 'Manitoba',
  NB: 'New Brunswick',
  NL: 'Newfoundland & Labrador',
  NS: 'Nova Scotia',
  ON: 'Ontario',
  PE: 'Prince Edward Island',
  QC: 'Quebec',
  SK: 'Saskatchewan',
};

const AU_STATE_NAMES: Record<string, string> = {
  ACT: 'Australian Capital Territory',
  NSW: 'New South Wales',
  NT: 'Northern Territory',
  QLD: 'Queensland',
  SA: 'South Australia',
  TAS: 'Tasmania',
  VIC: 'Victoria',
  WA: 'Western Australia',
};

const GB_SUBDIVISION_NAMES: Record<string, string> = {
  ENG: 'England',
  SCT: 'Scotland',
  WLS: 'Wales',
  NIR: 'Northern Ireland',
};

export function getCountryName(code: string): string {
  const upper = code.trim().toUpperCase();
  return COUNTRY_NAMES[upper] || upper || 'Unknown Region';
}

export function getMacroRegion(countryCode: string): string {
  const upper = (countryCode || '').trim().toUpperCase();
  return MACRO_REGION_BY_COUNTRY[upper] || 'Global';
}

export function roundCoarseCoord(value: number): number {
  return Math.round(value * 10) / 10;
}

const EXTRA_CITY_REGION_MAP: Record<string, string> = {
  'san francisco|us': 'California',
  'san diego|us': 'California',
  'san jose|us': 'California',
  'sacramento|us': 'California',
  'oakland|us': 'California',
  'seattle|us': 'Washington',
  'austin|us': 'Texas',
  'dallas|us': 'Texas',
  'houston|us': 'Texas',
  'san antonio|us': 'Texas',
  'miami|us': 'Florida',
  'orlando|us': 'Florida',
  'tampa|us': 'Florida',
  'atlanta|us': 'Georgia',
  'boston|us': 'Massachusetts',
  'philadelphia|us': 'Pennsylvania',
  'las vegas|us': 'Nevada',
  'portland|us': 'Oregon',
  'minneapolis|us': 'Minnesota',
  'charlotte|us': 'North Carolina',
  'washington|us': 'District of Columbia',
  'ottawa|ca': 'Ontario',
  'calgary|ca': 'Alberta',
  'edmonton|ca': 'Alberta',
  'manchester|gb': 'England',
  'birmingham|gb': 'England',
  'leeds|gb': 'England',
  'liverpool|gb': 'England',
  'edinburgh|gb': 'Scotland',
  'glasgow|gb': 'Scotland',
  'munich|de': 'Bavaria',
  'hamburg|de': 'Hamburg',
  'frankfurt|de': 'Hesse',
  'cologne|de': 'North Rhine-Westphalia',
  'mombasa|ke': 'Mombasa',
  'kisumu|ke': 'Kisumu',
  'nakuru|ke': 'Nakuru',
  'eldoret|ke': 'Uasin Gishu',
  'abuja|ng': 'FCT',
  'cape town|za': 'Western Cape',
  'durban|za': 'KwaZulu-Natal',
  'delhi|in': 'Delhi',
  'new delhi|in': 'Delhi',
  'bengaluru|in': 'Karnataka',
  'bangalore|in': 'Karnataka',
  'hyderabad|in': 'Telangana',
  'chennai|in': 'Tamil Nadu',
  'osaka|jp': 'Osaka',
  'kyoto|jp': 'Kyoto',
  'busan|kr': 'Busan',
};

let cachedHubCityRegionMap: Map<string, string> | null = null;

export function inferRegionFromCity(
  city: string | undefined | null,
  countryCode?: string | null,
): string | undefined {
  const cleanCity = (city || '').trim().toLowerCase();
  if (!cleanCity) return undefined;
  const cc = (countryCode || '').trim().toLowerCase();

  if (!cachedHubCityRegionMap) {
    cachedHubCityRegionMap = new Map<string, string>(Object.entries(EXTRA_CITY_REGION_MAP));
    for (const hub of Object.values(TIMEZONE_GEO_HUBS)) {
      if (hub.city && hub.region) {
        const keyCc = `${hub.city.toLowerCase()}|${hub.countryCode.toLowerCase()}`;
        if (!cachedHubCityRegionMap.has(keyCc)) {
          cachedHubCityRegionMap.set(keyCc, hub.region);
        }
        if (!cachedHubCityRegionMap.has(hub.city.toLowerCase())) {
          cachedHubCityRegionMap.set(hub.city.toLowerCase(), hub.region);
        }
      }
    }
  }

  if (cc) {
    const exact = cachedHubCityRegionMap.get(`${cleanCity}|${cc}`);
    if (exact) return exact;
  }
  return cachedHubCityRegionMap.get(cleanCity);
}

export function resolveReadableRegion(
  rawRegion: unknown,
  countryCode: string,
  fallbackRegion?: string,
  city?: string,
): string {
  const cc = (countryCode || '').trim().toUpperCase();
  const raw =
    typeof rawRegion === 'string'
      ? rawRegion.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 48)
      : '';

  if (raw && !/^\d+$/.test(raw)) {
    const upper = raw.toUpperCase();
    if (cc === 'US' && US_STATE_NAMES[upper]) return US_STATE_NAMES[upper];
    if (cc === 'CA' && CA_PROVINCE_NAMES[upper]) return CA_PROVINCE_NAMES[upper];
    if (cc === 'AU' && AU_STATE_NAMES[upper]) return AU_STATE_NAMES[upper];
    if (cc === 'GB' && GB_SUBDIVISION_NAMES[upper]) return GB_SUBDIVISION_NAMES[upper];
    if (raw.length > 2) return raw;
    if (fallbackRegion) return fallbackRegion;
    return raw;
  }

  if (fallbackRegion) return fallbackRegion;
  const inferred = inferRegionFromCity(city, cc);
  if (inferred) return inferred;
  if (city && city !== getCountryName(cc)) return city;
  return getMacroRegion(cc);
}

export function formatRegionKey(geo: {
  region?: string;
  countryCode?: string;
  countryName?: string;
  city?: string;
}): string {
  const cc = (geo.countryCode || '').trim().toUpperCase();
  const cleanRegion = (geo.region || '').trim();
  if (cleanRegion && cc) {
    return `${cleanRegion}, ${cc}`;
  }
  if (cleanRegion) return cleanRegion;
  if (geo.city && cc) return `${geo.city}, ${cc}`;
  return geo.countryName || (cc ? getCountryName(cc) : 'Unknown Region');
}

export function formatGeoLocationLine(geo: Partial<CoarseGeoHub> | null | undefined): string {
  if (!geo) return 'Unknown Region';
  const parts: string[] = [];
  if (geo.city) parts.push(geo.city);
  if (geo.region && geo.region.toLowerCase() !== (geo.city || '').toLowerCase()) {
    parts.push(geo.region);
  }
  if (geo.countryCode) parts.push(geo.countryCode);
  return parts.join(', ') || geo.countryName || 'Unknown Region';
}

export const TIMEZONE_GEO_HUBS: Record<string, CoarseGeoHub> = {
  'America/New_York': { countryCode: 'US', countryName: 'United States', region: 'New York', macroRegion: 'North America', city: 'New York', lat: 40.7, lng: -74.0 },
  'America/Detroit': { countryCode: 'US', countryName: 'United States', region: 'Michigan', macroRegion: 'North America', city: 'Detroit', lat: 42.3, lng: -83.0 },
  'America/Chicago': { countryCode: 'US', countryName: 'United States', region: 'Illinois', macroRegion: 'North America', city: 'Chicago', lat: 41.9, lng: -87.6 },
  'America/Denver': { countryCode: 'US', countryName: 'United States', region: 'Colorado', macroRegion: 'North America', city: 'Denver', lat: 39.7, lng: -105.0 },
  'America/Phoenix': { countryCode: 'US', countryName: 'United States', region: 'Arizona', macroRegion: 'North America', city: 'Phoenix', lat: 33.4, lng: -112.1 },
  'America/Los_Angeles': { countryCode: 'US', countryName: 'United States', region: 'California', macroRegion: 'North America', city: 'Los Angeles', lat: 34.1, lng: -118.2 },
  'America/Anchorage': { countryCode: 'US', countryName: 'United States', region: 'Alaska', macroRegion: 'North America', city: 'Anchorage', lat: 61.2, lng: -149.9 },
  'Pacific/Honolulu': { countryCode: 'US', countryName: 'United States', region: 'Hawaii', macroRegion: 'North America', city: 'Honolulu', lat: 21.3, lng: -157.9 },
  'America/Toronto': { countryCode: 'CA', countryName: 'Canada', region: 'Ontario', macroRegion: 'North America', city: 'Toronto', lat: 43.7, lng: -79.4 },
  'America/Montreal': { countryCode: 'CA', countryName: 'Canada', region: 'Quebec', macroRegion: 'North America', city: 'Montreal', lat: 45.5, lng: -73.6 },
  'America/Vancouver': { countryCode: 'CA', countryName: 'Canada', region: 'British Columbia', macroRegion: 'North America', city: 'Vancouver', lat: 49.3, lng: -123.1 },
  'America/Mexico_City': { countryCode: 'MX', countryName: 'Mexico', region: 'CDMX', macroRegion: 'Latin America', city: 'Mexico City', lat: 19.4, lng: -99.1 },
  'America/Bogota': { countryCode: 'CO', countryName: 'Colombia', region: 'Bogota D.C.', macroRegion: 'Latin America', city: 'Bogota', lat: 4.7, lng: -74.1 },
  'America/Lima': { countryCode: 'PE', countryName: 'Peru', region: 'Lima', macroRegion: 'Latin America', city: 'Lima', lat: -12.0, lng: -77.0 },
  'America/Santiago': { countryCode: 'CL', countryName: 'Chile', region: 'Santiago Metro', macroRegion: 'Latin America', city: 'Santiago', lat: -33.4, lng: -70.7 },
  'America/Sao_Paulo': { countryCode: 'BR', countryName: 'Brazil', region: 'Sao Paulo', macroRegion: 'Latin America', city: 'Sao Paulo', lat: -23.6, lng: -46.6 },
  'America/Argentina/Buenos_Aires': { countryCode: 'AR', countryName: 'Argentina', region: 'Buenos Aires', macroRegion: 'Latin America', city: 'Buenos Aires', lat: -34.6, lng: -58.4 },
  'America/Buenos_Aires': { countryCode: 'AR', countryName: 'Argentina', region: 'Buenos Aires', macroRegion: 'Latin America', city: 'Buenos Aires', lat: -34.6, lng: -58.4 },
  'Atlantic/Reykjavik': { countryCode: 'IS', countryName: 'Iceland', region: 'Capital Region', macroRegion: 'Europe', city: 'Reykjavik', lat: 64.1, lng: -21.9 },
  'Europe/London': { countryCode: 'GB', countryName: 'United Kingdom', region: 'England', macroRegion: 'Europe', city: 'London', lat: 51.5, lng: -0.1 },
  'Europe/Dublin': { countryCode: 'IE', countryName: 'Ireland', region: 'Leinster', macroRegion: 'Europe', city: 'Dublin', lat: 53.3, lng: -6.3 },
  'Europe/Lisbon': { countryCode: 'PT', countryName: 'Portugal', region: 'Lisbon', macroRegion: 'Europe', city: 'Lisbon', lat: 38.7, lng: -9.1 },
  'Europe/Madrid': { countryCode: 'ES', countryName: 'Spain', region: 'Madrid', macroRegion: 'Europe', city: 'Madrid', lat: 40.4, lng: -3.7 },
  'Europe/Paris': { countryCode: 'FR', countryName: 'France', region: 'Ile-de-France', macroRegion: 'Europe', city: 'Paris', lat: 48.9, lng: 2.4 },
  'Europe/Brussels': { countryCode: 'BE', countryName: 'Belgium', region: 'Brussels', macroRegion: 'Europe', city: 'Brussels', lat: 50.8, lng: 4.4 },
  'Europe/Amsterdam': { countryCode: 'NL', countryName: 'Netherlands', region: 'North Holland', macroRegion: 'Europe', city: 'Amsterdam', lat: 52.4, lng: 4.9 },
  'Europe/Berlin': { countryCode: 'DE', countryName: 'Germany', region: 'Berlin', macroRegion: 'Europe', city: 'Berlin', lat: 52.5, lng: 13.4 },
  'Europe/Zurich': { countryCode: 'CH', countryName: 'Switzerland', region: 'Zurich', macroRegion: 'Europe', city: 'Zurich', lat: 47.4, lng: 8.5 },
  'Europe/Vienna': { countryCode: 'AT', countryName: 'Austria', region: 'Vienna', macroRegion: 'Europe', city: 'Vienna', lat: 48.2, lng: 16.4 },
  'Europe/Rome': { countryCode: 'IT', countryName: 'Italy', region: 'Lazio', macroRegion: 'Europe', city: 'Rome', lat: 41.9, lng: 12.5 },
  'Europe/Copenhagen': { countryCode: 'DK', countryName: 'Denmark', region: 'Capital Region', macroRegion: 'Europe', city: 'Copenhagen', lat: 55.7, lng: 12.6 },
  'Europe/Oslo': { countryCode: 'NO', countryName: 'Norway', region: 'Oslo', macroRegion: 'Europe', city: 'Oslo', lat: 59.9, lng: 10.8 },
  'Europe/Stockholm': { countryCode: 'SE', countryName: 'Sweden', region: 'Stockholm', macroRegion: 'Europe', city: 'Stockholm', lat: 59.3, lng: 18.1 },
  'Europe/Helsinki': { countryCode: 'FI', countryName: 'Finland', region: 'Uusimaa', macroRegion: 'Europe', city: 'Helsinki', lat: 60.2, lng: 24.9 },
  'Europe/Warsaw': { countryCode: 'PL', countryName: 'Poland', region: 'Masovia', macroRegion: 'Europe', city: 'Warsaw', lat: 52.2, lng: 21.0 },
  'Europe/Prague': { countryCode: 'CZ', countryName: 'Czechia', region: 'Prague', macroRegion: 'Europe', city: 'Prague', lat: 50.1, lng: 14.4 },
  'Europe/Budapest': { countryCode: 'HU', countryName: 'Hungary', region: 'Budapest', macroRegion: 'Europe', city: 'Budapest', lat: 47.5, lng: 19.0 },
  'Europe/Bucharest': { countryCode: 'RO', countryName: 'Romania', region: 'Bucharest', macroRegion: 'Europe', city: 'Bucharest', lat: 44.4, lng: 26.1 },
  'Europe/Athens': { countryCode: 'GR', countryName: 'Greece', region: 'Attica', macroRegion: 'Europe', city: 'Athens', lat: 38.0, lng: 23.7 },
  'Europe/Istanbul': { countryCode: 'TR', countryName: 'Turkey', region: 'Istanbul', macroRegion: 'Europe', city: 'Istanbul', lat: 41.0, lng: 29.0 },
  'Europe/Kyiv': { countryCode: 'UA', countryName: 'Ukraine', region: 'Kyiv', macroRegion: 'Europe', city: 'Kyiv', lat: 50.5, lng: 30.5 },
  'Europe/Kiev': { countryCode: 'UA', countryName: 'Ukraine', region: 'Kyiv', macroRegion: 'Europe', city: 'Kyiv', lat: 50.5, lng: 30.5 },
  'Europe/Moscow': { countryCode: 'RU', countryName: 'Russia', region: 'Moscow', macroRegion: 'Europe', city: 'Moscow', lat: 55.8, lng: 37.6 },
  'Africa/Casablanca': { countryCode: 'MA', countryName: 'Morocco', region: 'Casablanca-Settat', macroRegion: 'Africa', city: 'Casablanca', lat: 33.6, lng: -7.6 },
  'Africa/Accra': { countryCode: 'GH', countryName: 'Ghana', region: 'Greater Accra', macroRegion: 'Africa', city: 'Accra', lat: 5.6, lng: -0.2 },
  'Africa/Lagos': { countryCode: 'NG', countryName: 'Nigeria', region: 'Lagos State', macroRegion: 'Africa', city: 'Lagos', lat: 6.5, lng: 3.4 },
  'Africa/Cairo': { countryCode: 'EG', countryName: 'Egypt', region: 'Cairo', macroRegion: 'Africa', city: 'Cairo', lat: 30.0, lng: 31.2 },
  'Africa/Nairobi': { countryCode: 'KE', countryName: 'Kenya', region: 'Nairobi Area', macroRegion: 'Africa', city: 'Nairobi', lat: -1.3, lng: 36.8 },
  'Africa/Johannesburg': { countryCode: 'ZA', countryName: 'South Africa', region: 'Gauteng', macroRegion: 'Africa', city: 'Johannesburg', lat: -26.2, lng: 28.0 },
  'Asia/Jerusalem': { countryCode: 'IL', countryName: 'Israel', region: 'Tel Aviv District', macroRegion: 'Middle East', city: 'Tel Aviv', lat: 32.1, lng: 34.8 },
  'Asia/Riyadh': { countryCode: 'SA', countryName: 'Saudi Arabia', region: 'Riyadh Province', macroRegion: 'Middle East', city: 'Riyadh', lat: 24.7, lng: 46.7 },
  'Asia/Dubai': { countryCode: 'AE', countryName: 'United Arab Emirates', region: 'Dubai', macroRegion: 'Middle East', city: 'Dubai', lat: 25.2, lng: 55.3 },
  'Asia/Karachi': { countryCode: 'PK', countryName: 'Pakistan', region: 'Sindh', macroRegion: 'Asia-Pacific', city: 'Karachi', lat: 24.9, lng: 67.0 },
  'Asia/Kolkata': { countryCode: 'IN', countryName: 'India', region: 'Maharashtra', macroRegion: 'Asia-Pacific', city: 'Mumbai', lat: 19.1, lng: 72.9 },
  'Asia/Calcutta': { countryCode: 'IN', countryName: 'India', region: 'West Bengal', macroRegion: 'Asia-Pacific', city: 'Kolkata', lat: 22.6, lng: 88.4 },
  'Asia/Bangkok': { countryCode: 'TH', countryName: 'Thailand', region: 'Bangkok', macroRegion: 'Asia-Pacific', city: 'Bangkok', lat: 13.8, lng: 100.5 },
  'Asia/Ho_Chi_Minh': { countryCode: 'VN', countryName: 'Vietnam', region: 'Ho Chi Minh', macroRegion: 'Asia-Pacific', city: 'Ho Chi Minh City', lat: 10.8, lng: 106.7 },
  'Asia/Jakarta': { countryCode: 'ID', countryName: 'Indonesia', region: 'Jakarta', macroRegion: 'Asia-Pacific', city: 'Jakarta', lat: -6.2, lng: 106.8 },
  'Asia/Singapore': { countryCode: 'SG', countryName: 'Singapore', region: 'Central Singapore', macroRegion: 'Asia-Pacific', city: 'Singapore', lat: 1.4, lng: 103.8 },
  'Asia/Kuala_Lumpur': { countryCode: 'MY', countryName: 'Malaysia', region: 'Kuala Lumpur', macroRegion: 'Asia-Pacific', city: 'Kuala Lumpur', lat: 3.1, lng: 101.7 },
  'Asia/Manila': { countryCode: 'PH', countryName: 'Philippines', region: 'Metro Manila', macroRegion: 'Asia-Pacific', city: 'Manila', lat: 14.6, lng: 121.0 },
  'Asia/Hong_Kong': { countryCode: 'HK', countryName: 'Hong Kong', region: 'Hong Kong', macroRegion: 'Asia-Pacific', city: 'Hong Kong', lat: 22.3, lng: 114.2 },
  'Asia/Taipei': { countryCode: 'TW', countryName: 'Taiwan', region: 'Taipei', macroRegion: 'Asia-Pacific', city: 'Taipei', lat: 25.0, lng: 121.6 },
  'Asia/Shanghai': { countryCode: 'CN', countryName: 'China', region: 'Shanghai', macroRegion: 'Asia-Pacific', city: 'Shanghai', lat: 31.2, lng: 121.5 },
  'Asia/Seoul': { countryCode: 'KR', countryName: 'South Korea', region: 'Seoul', macroRegion: 'Asia-Pacific', city: 'Seoul', lat: 37.6, lng: 127.0 },
  'Asia/Tokyo': { countryCode: 'JP', countryName: 'Japan', region: 'Tokyo', macroRegion: 'Asia-Pacific', city: 'Tokyo', lat: 35.7, lng: 139.7 },
  'Australia/Perth': { countryCode: 'AU', countryName: 'Australia', region: 'Western Australia', macroRegion: 'Oceania', city: 'Perth', lat: -32.0, lng: 115.9 },
  'Australia/Sydney': { countryCode: 'AU', countryName: 'Australia', region: 'New South Wales', macroRegion: 'Oceania', city: 'Sydney', lat: -33.9, lng: 151.2 },
  'Australia/Melbourne': { countryCode: 'AU', countryName: 'Australia', region: 'Victoria', macroRegion: 'Oceania', city: 'Melbourne', lat: -37.8, lng: 145.0 },
  'Australia/Brisbane': { countryCode: 'AU', countryName: 'Australia', region: 'Queensland', macroRegion: 'Oceania', city: 'Brisbane', lat: -27.5, lng: 153.0 },
  'Pacific/Auckland': { countryCode: 'NZ', countryName: 'New Zealand', region: 'Auckland', macroRegion: 'Oceania', city: 'Auckland', lat: -36.8, lng: 174.8 },
};

export function resolveTimezoneHub(timeZone: string | undefined | null): CoarseGeoHub | null {
  if (!timeZone || typeof timeZone !== 'string') return null;
  const clean = timeZone.trim().slice(0, 64);
  if (TIMEZONE_GEO_HUBS[clean]) {
    return TIMEZONE_GEO_HUBS[clean];
  }
  const cityPart = clean.split('/')[1]?.replace(/_/g, ' ') || '';
  const prefix = clean.split('/')[0];
  if (prefix === 'Europe') {
    return { countryCode: 'EU', countryName: 'Europe', region: cityPart || 'Europe', macroRegion: 'Europe', city: cityPart || 'Central Relay', lat: 50.1, lng: 8.7 };
  }
  if (prefix === 'America') {
    return { countryCode: 'US', countryName: 'Americas', region: cityPart || 'Americas', macroRegion: 'North America', city: cityPart || 'Americas Relay', lat: 39.8, lng: -98.6 };
  }
  if (prefix === 'Asia') {
    return { countryCode: 'SG', countryName: 'Asia', region: cityPart || 'Asia-Pacific', macroRegion: 'Asia-Pacific', city: cityPart || 'Asia Relay', lat: 22.3, lng: 114.2 };
  }
  if (prefix === 'Africa') {
    return { countryCode: 'ZA', countryName: 'Africa', region: cityPart || 'Africa', macroRegion: 'Africa', city: cityPart || 'Africa Relay', lat: 1.3, lng: 17.6 };
  }
  if (prefix === 'Australia' || prefix === 'Pacific') {
    return { countryCode: 'AU', countryName: 'Oceania', region: cityPart || 'Oceania', macroRegion: 'Oceania', city: cityPart || 'Pacific Relay', lat: -33.9, lng: 151.2 };
  }
  return null;
}
