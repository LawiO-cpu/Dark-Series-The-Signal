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
  BD: 'Bangladesh',
  BE: 'Belgium',
  BG: 'Bulgaria',
  BH: 'Bahrain',
  BR: 'Brazil',
  BW: 'Botswana',
  CA: 'Canada',
  CH: 'Switzerland',
  CI: 'Ivory Coast',
  CL: 'Chile',
  CM: 'Cameroon',
  CN: 'China',
  CO: 'Colombia',
  CR: 'Costa Rica',
  CY: 'Cyprus',
  CZ: 'Czechia',
  DE: 'Germany',
  DK: 'Denmark',
  DO: 'Dominican Republic',
  DZ: 'Algeria',
  EC: 'Ecuador',
  EE: 'Estonia',
  EG: 'Egypt',
  ES: 'Spain',
  ET: 'Ethiopia',
  FI: 'Finland',
  FR: 'France',
  GB: 'United Kingdom',
  GE: 'Georgia',
  GH: 'Ghana',
  GR: 'Greece',
  HK: 'Hong Kong',
  HR: 'Croatia',
  HU: 'Hungary',
  ID: 'Indonesia',
  IE: 'Ireland',
  IL: 'Israel',
  IN: 'India',
  IQ: 'Iraq',
  IR: 'Iran',
  IS: 'Iceland',
  IT: 'Italy',
  JM: 'Jamaica',
  JO: 'Jordan',
  JP: 'Japan',
  KE: 'Kenya',
  KR: 'South Korea',
  KW: 'Kuwait',
  KZ: 'Kazakhstan',
  LK: 'Sri Lanka',
  LT: 'Lithuania',
  LU: 'Luxembourg',
  LV: 'Latvia',
  MA: 'Morocco',
  MT: 'Malta',
  MU: 'Mauritius',
  MX: 'Mexico',
  MY: 'Malaysia',
  NG: 'Nigeria',
  NL: 'Netherlands',
  NO: 'Norway',
  NP: 'Nepal',
  NZ: 'New Zealand',
  OM: 'Oman',
  PA: 'Panama',
  PE: 'Peru',
  PH: 'Philippines',
  PK: 'Pakistan',
  PL: 'Poland',
  PR: 'Puerto Rico',
  PT: 'Portugal',
  QA: 'Qatar',
  RO: 'Romania',
  RS: 'Serbia',
  RU: 'Russia',
  RW: 'Rwanda',
  SA: 'Saudi Arabia',
  SE: 'Sweden',
  SG: 'Singapore',
  SI: 'Slovenia',
  SK: 'Slovakia',
  SN: 'Senegal',
  TH: 'Thailand',
  TN: 'Tunisia',
  TR: 'Turkey',
  TW: 'Taiwan',
  TZ: 'Tanzania',
  UA: 'Ukraine',
  UG: 'Uganda',
  US: 'United States',
  UY: 'Uruguay',
  UZ: 'Uzbekistan',
  VE: 'Venezuela',
  VN: 'Vietnam',
  ZA: 'South Africa',
  ZM: 'Zambia',
  ZW: 'Zimbabwe',
};

const MACRO_REGION_BY_COUNTRY: Record<string, string> = {
  US: 'North America',
  CA: 'North America',
  MX: 'Latin America',
  CR: 'Latin America',
  PA: 'Latin America',
  DO: 'Latin America',
  PR: 'Latin America',
  JM: 'Latin America',
  CO: 'Latin America',
  EC: 'Latin America',
  VE: 'Latin America',
  PE: 'Latin America',
  CL: 'Latin America',
  BR: 'Latin America',
  UY: 'Latin America',
  AR: 'Latin America',
  IS: 'Europe',
  GB: 'Europe',
  IE: 'Europe',
  PT: 'Europe',
  ES: 'Europe',
  FR: 'Europe',
  BE: 'Europe',
  NL: 'Europe',
  LU: 'Europe',
  DE: 'Europe',
  CH: 'Europe',
  AT: 'Europe',
  IT: 'Europe',
  MT: 'Europe',
  DK: 'Europe',
  NO: 'Europe',
  SE: 'Europe',
  FI: 'Europe',
  EE: 'Europe',
  LV: 'Europe',
  LT: 'Europe',
  PL: 'Europe',
  CZ: 'Europe',
  SK: 'Europe',
  HU: 'Europe',
  SI: 'Europe',
  RO: 'Europe',
  RS: 'Europe',
  GR: 'Europe',
  HR: 'Europe',
  BG: 'Europe',
  CY: 'Europe',
  UA: 'Europe',
  RU: 'Europe',
  TR: 'Europe',
  GE: 'Europe',
  EU: 'Europe',
  MA: 'Africa',
  DZ: 'Africa',
  TN: 'Africa',
  SN: 'Africa',
  CI: 'Africa',
  GH: 'Africa',
  NG: 'Africa',
  CM: 'Africa',
  EG: 'Africa',
  KE: 'Africa',
  ZA: 'Africa',
  TZ: 'Africa',
  UG: 'Africa',
  ET: 'Africa',
  RW: 'Africa',
  ZM: 'Africa',
  ZW: 'Africa',
  BW: 'Africa',
  MU: 'Africa',
  IL: 'Middle East',
  JO: 'Middle East',
  IQ: 'Middle East',
  IR: 'Middle East',
  KW: 'Middle East',
  BH: 'Middle East',
  OM: 'Middle East',
  SA: 'Middle East',
  AE: 'Middle East',
  QA: 'Middle East',
  KZ: 'Asia-Pacific',
  UZ: 'Asia-Pacific',
  PK: 'Asia-Pacific',
  IN: 'Asia-Pacific',
  LK: 'Asia-Pacific',
  BD: 'Asia-Pacific',
  NP: 'Asia-Pacific',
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
  'johannesburg|za': 'Gauteng',
  'pretoria|za': 'Gauteng',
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
  'America/Indiana/Indianapolis': { countryCode: 'US', countryName: 'United States', region: 'Indiana', macroRegion: 'North America', city: 'Indianapolis', lat: 39.8, lng: -86.2 },
  'America/Chicago': { countryCode: 'US', countryName: 'United States', region: 'Illinois', macroRegion: 'North America', city: 'Chicago', lat: 41.9, lng: -87.6 },
  'America/Denver': { countryCode: 'US', countryName: 'United States', region: 'Colorado', macroRegion: 'North America', city: 'Denver', lat: 39.7, lng: -105.0 },
  'America/Boise': { countryCode: 'US', countryName: 'United States', region: 'Idaho', macroRegion: 'North America', city: 'Boise', lat: 43.6, lng: -116.2 },
  'America/Phoenix': { countryCode: 'US', countryName: 'United States', region: 'Arizona', macroRegion: 'North America', city: 'Phoenix', lat: 33.4, lng: -112.1 },
  'America/Los_Angeles': { countryCode: 'US', countryName: 'United States', region: 'California', macroRegion: 'North America', city: 'Los Angeles', lat: 34.1, lng: -118.2 },
  'America/Anchorage': { countryCode: 'US', countryName: 'United States', region: 'Alaska', macroRegion: 'North America', city: 'Anchorage', lat: 61.2, lng: -149.9 },
  'America/Juneau': { countryCode: 'US', countryName: 'United States', region: 'Alaska', macroRegion: 'North America', city: 'Juneau', lat: 58.3, lng: -134.4 },
  'Pacific/Honolulu': { countryCode: 'US', countryName: 'United States', region: 'Hawaii', macroRegion: 'North America', city: 'Honolulu', lat: 21.3, lng: -157.9 },
  'America/Toronto': { countryCode: 'CA', countryName: 'Canada', region: 'Ontario', macroRegion: 'North America', city: 'Toronto', lat: 43.7, lng: -79.4 },
  'America/Montreal': { countryCode: 'CA', countryName: 'Canada', region: 'Quebec', macroRegion: 'North America', city: 'Montreal', lat: 45.5, lng: -73.6 },
  'America/Halifax': { countryCode: 'CA', countryName: 'Canada', region: 'Nova Scotia', macroRegion: 'North America', city: 'Halifax', lat: 44.6, lng: -63.6 },
  'America/St_Johns': { countryCode: 'CA', countryName: 'Canada', region: 'Newfoundland & Labrador', macroRegion: 'North America', city: 'St. Johns', lat: 47.6, lng: -52.7 },
  'America/Winnipeg': { countryCode: 'CA', countryName: 'Canada', region: 'Manitoba', macroRegion: 'North America', city: 'Winnipeg', lat: 49.9, lng: -97.1 },
  'America/Edmonton': { countryCode: 'CA', countryName: 'Canada', region: 'Alberta', macroRegion: 'North America', city: 'Edmonton', lat: 53.5, lng: -113.5 },
  'America/Vancouver': { countryCode: 'CA', countryName: 'Canada', region: 'British Columbia', macroRegion: 'North America', city: 'Vancouver', lat: 49.3, lng: -123.1 },
  'America/Mexico_City': { countryCode: 'MX', countryName: 'Mexico', region: 'CDMX', macroRegion: 'Latin America', city: 'Mexico City', lat: 19.4, lng: -99.1 },
  'America/Costa_Rica': { countryCode: 'CR', countryName: 'Costa Rica', region: 'San Jose', macroRegion: 'Latin America', city: 'San Jose', lat: 9.9, lng: -84.1 },
  'America/Panama': { countryCode: 'PA', countryName: 'Panama', region: 'Panama', macroRegion: 'Latin America', city: 'Panama City', lat: 9.0, lng: -79.5 },
  'America/Santo_Domingo': { countryCode: 'DO', countryName: 'Dominican Republic', region: 'Distrito Nacional', macroRegion: 'Latin America', city: 'Santo Domingo', lat: 18.5, lng: -69.9 },
  'America/Puerto_Rico': { countryCode: 'PR', countryName: 'Puerto Rico', region: 'San Juan', macroRegion: 'Latin America', city: 'San Juan', lat: 18.5, lng: -66.1 },
  'America/Jamaica': { countryCode: 'JM', countryName: 'Jamaica', region: 'Kingston', macroRegion: 'Latin America', city: 'Kingston', lat: 18.0, lng: -76.8 },
  'America/Bogota': { countryCode: 'CO', countryName: 'Colombia', region: 'Bogota D.C.', macroRegion: 'Latin America', city: 'Bogota', lat: 4.7, lng: -74.1 },
  'America/Guayaquil': { countryCode: 'EC', countryName: 'Ecuador', region: 'Guayas', macroRegion: 'Latin America', city: 'Guayaquil', lat: -2.2, lng: -79.9 },
  'America/Caracas': { countryCode: 'VE', countryName: 'Venezuela', region: 'Capital District', macroRegion: 'Latin America', city: 'Caracas', lat: 10.5, lng: -66.9 },
  'America/Lima': { countryCode: 'PE', countryName: 'Peru', region: 'Lima', macroRegion: 'Latin America', city: 'Lima', lat: -12.0, lng: -77.0 },
  'America/Santiago': { countryCode: 'CL', countryName: 'Chile', region: 'Santiago Metro', macroRegion: 'Latin America', city: 'Santiago', lat: -33.4, lng: -70.7 },
  'America/Sao_Paulo': { countryCode: 'BR', countryName: 'Brazil', region: 'Sao Paulo', macroRegion: 'Latin America', city: 'Sao Paulo', lat: -23.6, lng: -46.6 },
  'America/Recife': { countryCode: 'BR', countryName: 'Brazil', region: 'Pernambuco', macroRegion: 'Latin America', city: 'Recife', lat: -8.1, lng: -34.9 },
  'America/Fortaleza': { countryCode: 'BR', countryName: 'Brazil', region: 'Ceara', macroRegion: 'Latin America', city: 'Fortaleza', lat: -3.7, lng: -38.5 },
  'America/Manaus': { countryCode: 'BR', countryName: 'Brazil', region: 'Amazonas', macroRegion: 'Latin America', city: 'Manaus', lat: -3.1, lng: -60.0 },
  'America/Montevideo': { countryCode: 'UY', countryName: 'Uruguay', region: 'Montevideo', macroRegion: 'Latin America', city: 'Montevideo', lat: -34.9, lng: -56.2 },
  'America/Argentina/Buenos_Aires': { countryCode: 'AR', countryName: 'Argentina', region: 'Buenos Aires', macroRegion: 'Latin America', city: 'Buenos Aires', lat: -34.6, lng: -58.4 },
  'America/Buenos_Aires': { countryCode: 'AR', countryName: 'Argentina', region: 'Buenos Aires', macroRegion: 'Latin America', city: 'Buenos Aires', lat: -34.6, lng: -58.4 },
  'Atlantic/Reykjavik': { countryCode: 'IS', countryName: 'Iceland', region: 'Capital Region', macroRegion: 'Europe', city: 'Reykjavik', lat: 64.1, lng: -21.9 },
  'Europe/London': { countryCode: 'GB', countryName: 'United Kingdom', region: 'England', macroRegion: 'Europe', city: 'London', lat: 51.5, lng: -0.1 },
  'Europe/Dublin': { countryCode: 'IE', countryName: 'Ireland', region: 'Leinster', macroRegion: 'Europe', city: 'Dublin', lat: 53.3, lng: -6.3 },
  'Europe/Lisbon': { countryCode: 'PT', countryName: 'Portugal', region: 'Lisbon', macroRegion: 'Europe', city: 'Lisbon', lat: 38.7, lng: -9.1 },
  'Europe/Madrid': { countryCode: 'ES', countryName: 'Spain', region: 'Madrid', macroRegion: 'Europe', city: 'Madrid', lat: 40.4, lng: -3.7 },
  'Europe/Paris': { countryCode: 'FR', countryName: 'France', region: 'Ile-de-France', macroRegion: 'Europe', city: 'Paris', lat: 48.9, lng: 2.4 },
  'Europe/Brussels': { countryCode: 'BE', countryName: 'Belgium', region: 'Brussels', macroRegion: 'Europe', city: 'Brussels', lat: 50.8, lng: 4.4 },
  'Europe/Luxembourg': { countryCode: 'LU', countryName: 'Luxembourg', region: 'Luxembourg', macroRegion: 'Europe', city: 'Luxembourg', lat: 49.6, lng: 6.1 },
  'Europe/Amsterdam': { countryCode: 'NL', countryName: 'Netherlands', region: 'North Holland', macroRegion: 'Europe', city: 'Amsterdam', lat: 52.4, lng: 4.9 },
  'Europe/Berlin': { countryCode: 'DE', countryName: 'Germany', region: 'Berlin', macroRegion: 'Europe', city: 'Berlin', lat: 52.5, lng: 13.4 },
  'Europe/Zurich': { countryCode: 'CH', countryName: 'Switzerland', region: 'Zurich', macroRegion: 'Europe', city: 'Zurich', lat: 47.4, lng: 8.5 },
  'Europe/Vienna': { countryCode: 'AT', countryName: 'Austria', region: 'Vienna', macroRegion: 'Europe', city: 'Vienna', lat: 48.2, lng: 16.4 },
  'Europe/Rome': { countryCode: 'IT', countryName: 'Italy', region: 'Lazio', macroRegion: 'Europe', city: 'Rome', lat: 41.9, lng: 12.5 },
  'Europe/Malta': { countryCode: 'MT', countryName: 'Malta', region: 'Valletta', macroRegion: 'Europe', city: 'Valletta', lat: 35.9, lng: 14.5 },
  'Europe/Copenhagen': { countryCode: 'DK', countryName: 'Denmark', region: 'Capital Region', macroRegion: 'Europe', city: 'Copenhagen', lat: 55.7, lng: 12.6 },
  'Europe/Oslo': { countryCode: 'NO', countryName: 'Norway', region: 'Oslo', macroRegion: 'Europe', city: 'Oslo', lat: 59.9, lng: 10.8 },
  'Europe/Stockholm': { countryCode: 'SE', countryName: 'Sweden', region: 'Stockholm', macroRegion: 'Europe', city: 'Stockholm', lat: 59.3, lng: 18.1 },
  'Europe/Helsinki': { countryCode: 'FI', countryName: 'Finland', region: 'Uusimaa', macroRegion: 'Europe', city: 'Helsinki', lat: 60.2, lng: 24.9 },
  'Europe/Tallinn': { countryCode: 'EE', countryName: 'Estonia', region: 'Harju', macroRegion: 'Europe', city: 'Tallinn', lat: 59.4, lng: 24.8 },
  'Europe/Riga': { countryCode: 'LV', countryName: 'Latvia', region: 'Riga', macroRegion: 'Europe', city: 'Riga', lat: 56.9, lng: 24.1 },
  'Europe/Vilnius': { countryCode: 'LT', countryName: 'Lithuania', region: 'Vilnius', macroRegion: 'Europe', city: 'Vilnius', lat: 54.7, lng: 25.3 },
  'Europe/Warsaw': { countryCode: 'PL', countryName: 'Poland', region: 'Masovia', macroRegion: 'Europe', city: 'Warsaw', lat: 52.2, lng: 21.0 },
  'Europe/Prague': { countryCode: 'CZ', countryName: 'Czechia', region: 'Prague', macroRegion: 'Europe', city: 'Prague', lat: 50.1, lng: 14.4 },
  'Europe/Bratislava': { countryCode: 'SK', countryName: 'Slovakia', region: 'Bratislava', macroRegion: 'Europe', city: 'Bratislava', lat: 48.1, lng: 17.1 },
  'Europe/Budapest': { countryCode: 'HU', countryName: 'Hungary', region: 'Budapest', macroRegion: 'Europe', city: 'Budapest', lat: 47.5, lng: 19.0 },
  'Europe/Ljubljana': { countryCode: 'SI', countryName: 'Slovenia', region: 'Ljubljana', macroRegion: 'Europe', city: 'Ljubljana', lat: 46.1, lng: 14.5 },
  'Europe/Zagreb': { countryCode: 'HR', countryName: 'Croatia', region: 'Zagreb', macroRegion: 'Europe', city: 'Zagreb', lat: 45.8, lng: 16.0 },
  'Europe/Belgrade': { countryCode: 'RS', countryName: 'Serbia', region: 'Belgrade', macroRegion: 'Europe', city: 'Belgrade', lat: 44.8, lng: 20.5 },
  'Europe/Sofia': { countryCode: 'BG', countryName: 'Bulgaria', region: 'Sofia', macroRegion: 'Europe', city: 'Sofia', lat: 42.7, lng: 23.3 },
  'Europe/Bucharest': { countryCode: 'RO', countryName: 'Romania', region: 'Bucharest', macroRegion: 'Europe', city: 'Bucharest', lat: 44.4, lng: 26.1 },
  'Europe/Athens': { countryCode: 'GR', countryName: 'Greece', region: 'Attica', macroRegion: 'Europe', city: 'Athens', lat: 38.0, lng: 23.7 },
  'Europe/Istanbul': { countryCode: 'TR', countryName: 'Turkey', region: 'Istanbul', macroRegion: 'Europe', city: 'Istanbul', lat: 41.0, lng: 29.0 },
  'Europe/Kyiv': { countryCode: 'UA', countryName: 'Ukraine', region: 'Kyiv', macroRegion: 'Europe', city: 'Kyiv', lat: 50.5, lng: 30.5 },
  'Europe/Kiev': { countryCode: 'UA', countryName: 'Ukraine', region: 'Kyiv', macroRegion: 'Europe', city: 'Kyiv', lat: 50.5, lng: 30.5 },
  'Europe/Moscow': { countryCode: 'RU', countryName: 'Russia', region: 'Moscow', macroRegion: 'Europe', city: 'Moscow', lat: 55.8, lng: 37.6 },
  'Asia/Yekaterinburg': { countryCode: 'RU', countryName: 'Russia', region: 'Sverdlovsk', macroRegion: 'Europe', city: 'Yekaterinburg', lat: 56.8, lng: 60.6 },
  'Asia/Novosibirsk': { countryCode: 'RU', countryName: 'Russia', region: 'Novosibirsk', macroRegion: 'Asia-Pacific', city: 'Novosibirsk', lat: 55.0, lng: 82.9 },
  'Asia/Vladivostok': { countryCode: 'RU', countryName: 'Russia', region: 'Primorsky', macroRegion: 'Asia-Pacific', city: 'Vladivostok', lat: 43.1, lng: 131.9 },
  'Asia/Tbilisi': { countryCode: 'GE', countryName: 'Georgia', region: 'Tbilisi', macroRegion: 'Europe', city: 'Tbilisi', lat: 41.7, lng: 44.8 },
  'Asia/Nicosia': { countryCode: 'CY', countryName: 'Cyprus', region: 'Nicosia', macroRegion: 'Europe', city: 'Nicosia', lat: 35.2, lng: 33.4 },
  'Africa/Casablanca': { countryCode: 'MA', countryName: 'Morocco', region: 'Casablanca-Settat', macroRegion: 'Africa', city: 'Casablanca', lat: 33.6, lng: -7.6 },
  'Africa/Algiers': { countryCode: 'DZ', countryName: 'Algeria', region: 'Algiers', macroRegion: 'Africa', city: 'Algiers', lat: 36.8, lng: 3.1 },
  'Africa/Tunis': { countryCode: 'TN', countryName: 'Tunisia', region: 'Tunis', macroRegion: 'Africa', city: 'Tunis', lat: 36.8, lng: 10.2 },
  'Africa/Dakar': { countryCode: 'SN', countryName: 'Senegal', region: 'Dakar', macroRegion: 'Africa', city: 'Dakar', lat: 14.7, lng: -17.5 },
  'Africa/Abidjan': { countryCode: 'CI', countryName: 'Ivory Coast', region: 'Abidjan', macroRegion: 'Africa', city: 'Abidjan', lat: 5.3, lng: -4.0 },
  'Africa/Accra': { countryCode: 'GH', countryName: 'Ghana', region: 'Greater Accra', macroRegion: 'Africa', city: 'Accra', lat: 5.6, lng: -0.2 },
  'Africa/Lagos': { countryCode: 'NG', countryName: 'Nigeria', region: 'Lagos State', macroRegion: 'Africa', city: 'Lagos', lat: 6.5, lng: 3.4 },
  'Africa/Douala': { countryCode: 'CM', countryName: 'Cameroon', region: 'Littoral', macroRegion: 'Africa', city: 'Douala', lat: 4.1, lng: 9.7 },
  'Africa/Cairo': { countryCode: 'EG', countryName: 'Egypt', region: 'Cairo', macroRegion: 'Africa', city: 'Cairo', lat: 30.0, lng: 31.2 },
  'Africa/Addis_Ababa': { countryCode: 'ET', countryName: 'Ethiopia', region: 'Addis Ababa', macroRegion: 'Africa', city: 'Addis Ababa', lat: 9.0, lng: 38.7 },
  'Africa/Nairobi': { countryCode: 'KE', countryName: 'Kenya', region: 'Nairobi Area', macroRegion: 'Africa', city: 'Nairobi', lat: -1.3, lng: 36.8 },
  'Africa/Kampala': { countryCode: 'UG', countryName: 'Uganda', region: 'Central', macroRegion: 'Africa', city: 'Kampala', lat: 0.3, lng: 32.6 },
  'Africa/Kigali': { countryCode: 'RW', countryName: 'Rwanda', region: 'Kigali', macroRegion: 'Africa', city: 'Kigali', lat: -1.9, lng: 30.1 },
  'Africa/Dar_es_Salaam': { countryCode: 'TZ', countryName: 'Tanzania', region: 'Dar es Salaam', macroRegion: 'Africa', city: 'Dar es Salaam', lat: -6.8, lng: 39.3 },
  'Africa/Lusaka': { countryCode: 'ZM', countryName: 'Zambia', region: 'Lusaka', macroRegion: 'Africa', city: 'Lusaka', lat: -15.4, lng: 28.3 },
  'Africa/Harare': { countryCode: 'ZW', countryName: 'Zimbabwe', region: 'Harare', macroRegion: 'Africa', city: 'Harare', lat: -17.8, lng: 31.1 },
  'Africa/Gaborone': { countryCode: 'BW', countryName: 'Botswana', region: 'South-East', macroRegion: 'Africa', city: 'Gaborone', lat: -24.7, lng: 25.9 },
  'Africa/Johannesburg': { countryCode: 'ZA', countryName: 'South Africa', region: 'Gauteng', macroRegion: 'Africa', city: 'Johannesburg', lat: -26.2, lng: 28.0 },
  'Indian/Mauritius': { countryCode: 'MU', countryName: 'Mauritius', region: 'Port Louis', macroRegion: 'Africa', city: 'Port Louis', lat: -20.2, lng: 57.5 },
  'Asia/Jerusalem': { countryCode: 'IL', countryName: 'Israel', region: 'Tel Aviv District', macroRegion: 'Middle East', city: 'Tel Aviv', lat: 32.1, lng: 34.8 },
  'Asia/Amman': { countryCode: 'JO', countryName: 'Jordan', region: 'Amman', macroRegion: 'Middle East', city: 'Amman', lat: 31.9, lng: 35.9 },
  'Asia/Baghdad': { countryCode: 'IQ', countryName: 'Iraq', region: 'Baghdad', macroRegion: 'Middle East', city: 'Baghdad', lat: 33.3, lng: 44.4 },
  'Asia/Tehran': { countryCode: 'IR', countryName: 'Iran', region: 'Tehran', macroRegion: 'Middle East', city: 'Tehran', lat: 35.7, lng: 51.4 },
  'Asia/Kuwait': { countryCode: 'KW', countryName: 'Kuwait', region: 'Al Asimah', macroRegion: 'Middle East', city: 'Kuwait City', lat: 29.4, lng: 48.0 },
  'Asia/Bahrain': { countryCode: 'BH', countryName: 'Bahrain', region: 'Capital', macroRegion: 'Middle East', city: 'Manama', lat: 26.2, lng: 50.6 },
  'Asia/Qatar': { countryCode: 'QA', countryName: 'Qatar', region: 'Doha', macroRegion: 'Middle East', city: 'Doha', lat: 25.3, lng: 51.5 },
  'Asia/Riyadh': { countryCode: 'SA', countryName: 'Saudi Arabia', region: 'Riyadh Province', macroRegion: 'Middle East', city: 'Riyadh', lat: 24.7, lng: 46.7 },
  'Asia/Muscat': { countryCode: 'OM', countryName: 'Oman', region: 'Muscat', macroRegion: 'Middle East', city: 'Muscat', lat: 23.6, lng: 58.4 },
  'Asia/Dubai': { countryCode: 'AE', countryName: 'United Arab Emirates', region: 'Dubai', macroRegion: 'Middle East', city: 'Dubai', lat: 25.2, lng: 55.3 },
  'Asia/Almaty': { countryCode: 'KZ', countryName: 'Kazakhstan', region: 'Almaty', macroRegion: 'Asia-Pacific', city: 'Almaty', lat: 43.2, lng: 76.9 },
  'Asia/Tashkent': { countryCode: 'UZ', countryName: 'Uzbekistan', region: 'Tashkent', macroRegion: 'Asia-Pacific', city: 'Tashkent', lat: 41.3, lng: 69.2 },
  'Asia/Karachi': { countryCode: 'PK', countryName: 'Pakistan', region: 'Sindh', macroRegion: 'Asia-Pacific', city: 'Karachi', lat: 24.9, lng: 67.0 },
  'Asia/Kolkata': { countryCode: 'IN', countryName: 'India', region: 'Maharashtra', macroRegion: 'Asia-Pacific', city: 'Mumbai', lat: 19.1, lng: 72.9 },
  'Asia/Calcutta': { countryCode: 'IN', countryName: 'India', region: 'West Bengal', macroRegion: 'Asia-Pacific', city: 'Kolkata', lat: 22.6, lng: 88.4 },
  'Asia/Colombo': { countryCode: 'LK', countryName: 'Sri Lanka', region: 'Western', macroRegion: 'Asia-Pacific', city: 'Colombo', lat: 6.9, lng: 79.9 },
  'Asia/Dhaka': { countryCode: 'BD', countryName: 'Bangladesh', region: 'Dhaka', macroRegion: 'Asia-Pacific', city: 'Dhaka', lat: 23.8, lng: 90.4 },
  'Asia/Kathmandu': { countryCode: 'NP', countryName: 'Nepal', region: 'Bagmati', macroRegion: 'Asia-Pacific', city: 'Kathmandu', lat: 27.7, lng: 85.3 },
  'Asia/Bangkok': { countryCode: 'TH', countryName: 'Thailand', region: 'Bangkok', macroRegion: 'Asia-Pacific', city: 'Bangkok', lat: 13.8, lng: 100.5 },
  'Asia/Ho_Chi_Minh': { countryCode: 'VN', countryName: 'Vietnam', region: 'Ho Chi Minh', macroRegion: 'Asia-Pacific', city: 'Ho Chi Minh City', lat: 10.8, lng: 106.7 },
  'Asia/Jakarta': { countryCode: 'ID', countryName: 'Indonesia', region: 'Jakarta', macroRegion: 'Asia-Pacific', city: 'Jakarta', lat: -6.2, lng: 106.8 },
  'Asia/Makassar': { countryCode: 'ID', countryName: 'Indonesia', region: 'South Sulawesi', macroRegion: 'Asia-Pacific', city: 'Makassar', lat: -5.1, lng: 119.4 },
  'Asia/Jayapura': { countryCode: 'ID', countryName: 'Indonesia', region: 'Papua', macroRegion: 'Asia-Pacific', city: 'Jayapura', lat: -2.5, lng: 140.7 },
  'Asia/Singapore': { countryCode: 'SG', countryName: 'Singapore', region: 'Central Singapore', macroRegion: 'Asia-Pacific', city: 'Singapore', lat: 1.4, lng: 103.8 },
  'Asia/Kuala_Lumpur': { countryCode: 'MY', countryName: 'Malaysia', region: 'Kuala Lumpur', macroRegion: 'Asia-Pacific', city: 'Kuala Lumpur', lat: 3.1, lng: 101.7 },
  'Asia/Manila': { countryCode: 'PH', countryName: 'Philippines', region: 'Metro Manila', macroRegion: 'Asia-Pacific', city: 'Manila', lat: 14.6, lng: 121.0 },
  'Asia/Hong_Kong': { countryCode: 'HK', countryName: 'Hong Kong', region: 'Hong Kong', macroRegion: 'Asia-Pacific', city: 'Hong Kong', lat: 22.3, lng: 114.2 },
  'Asia/Taipei': { countryCode: 'TW', countryName: 'Taiwan', region: 'Taipei', macroRegion: 'Asia-Pacific', city: 'Taipei', lat: 25.0, lng: 121.6 },
  'Asia/Shanghai': { countryCode: 'CN', countryName: 'China', region: 'Shanghai', macroRegion: 'Asia-Pacific', city: 'Shanghai', lat: 31.2, lng: 121.5 },
  'Asia/Seoul': { countryCode: 'KR', countryName: 'South Korea', region: 'Seoul', macroRegion: 'Asia-Pacific', city: 'Seoul', lat: 37.6, lng: 127.0 },
  'Asia/Tokyo': { countryCode: 'JP', countryName: 'Japan', region: 'Tokyo', macroRegion: 'Asia-Pacific', city: 'Tokyo', lat: 35.7, lng: 139.7 },
  'Australia/Perth': { countryCode: 'AU', countryName: 'Australia', region: 'Western Australia', macroRegion: 'Oceania', city: 'Perth', lat: -32.0, lng: 115.9 },
  'Australia/Darwin': { countryCode: 'AU', countryName: 'Australia', region: 'Northern Territory', macroRegion: 'Oceania', city: 'Darwin', lat: -12.5, lng: 130.8 },
  'Australia/Adelaide': { countryCode: 'AU', countryName: 'Australia', region: 'South Australia', macroRegion: 'Oceania', city: 'Adelaide', lat: -34.9, lng: 138.6 },
  'Australia/Sydney': { countryCode: 'AU', countryName: 'Australia', region: 'New South Wales', macroRegion: 'Oceania', city: 'Sydney', lat: -33.9, lng: 151.2 },
  'Australia/Melbourne': { countryCode: 'AU', countryName: 'Australia', region: 'Victoria', macroRegion: 'Oceania', city: 'Melbourne', lat: -37.8, lng: 145.0 },
  'Australia/Brisbane': { countryCode: 'AU', countryName: 'Australia', region: 'Queensland', macroRegion: 'Oceania', city: 'Brisbane', lat: -27.5, lng: 153.0 },
  'Australia/Hobart': { countryCode: 'AU', countryName: 'Australia', region: 'Tasmania', macroRegion: 'Oceania', city: 'Hobart', lat: -42.9, lng: 147.3 },
  'Pacific/Auckland': { countryCode: 'NZ', countryName: 'New Zealand', region: 'Auckland', macroRegion: 'Oceania', city: 'Auckland', lat: -36.8, lng: 174.8 },
};

const GENERIC_RELAY_COUNTRY_NAMES = new Set([
  'Europe',
  'Americas',
  'Asia',
  'Africa',
  'Oceania',
  'Unknown Region',
  'Unknown',
]);

export function isGenericRelayHub(geo: {
  countryCode?: string;
  countryName?: string;
  city?: string;
} | null | undefined): boolean {
  if (!geo) return true;
  const cc = (geo.countryCode || '').trim().toUpperCase();
  const cName = (geo.countryName || '').trim();
  const city = (geo.city || '').trim();
  if (!cc && !cName && !city) return true;
  if (cc === 'EU') return true;
  if (GENERIC_RELAY_COUNTRY_NAMES.has(cName)) return true;
  if (/relay$/i.test(city)) return true;
  return false;
}

export function resolveTimezoneHub(timeZone: string | undefined | null): CoarseGeoHub | null {
  if (!timeZone || typeof timeZone !== 'string') return null;
  const clean = timeZone.trim().slice(0, 64);
  if (TIMEZONE_GEO_HUBS[clean]) {
    return TIMEZONE_GEO_HUBS[clean];
  }
  // Support case-insensitive match & 3-part IANA aliases (e.g. America/Argentina/Cordoba)
  const parts = clean.split('/');
  const cityPart = (parts[parts.length - 1] || '').replace(/_/g, ' ');
  const prefix = parts[0];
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
