export interface CoarseGeoHub {
  countryCode: string;
  countryName: string;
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

export function getCountryName(code: string): string {
  const upper = code.trim().toUpperCase();
  return COUNTRY_NAMES[upper] || upper || 'Unknown Region';
}

export function roundCoarseCoord(value: number): number {
  return Math.round(value * 10) / 10;
}

export const TIMEZONE_GEO_HUBS: Record<string, CoarseGeoHub> = {
  'America/New_York': { countryCode: 'US', countryName: 'United States', city: 'New York', lat: 40.7, lng: -74.0 },
  'America/Detroit': { countryCode: 'US', countryName: 'United States', city: 'Detroit', lat: 42.3, lng: -83.0 },
  'America/Chicago': { countryCode: 'US', countryName: 'United States', city: 'Chicago', lat: 41.9, lng: -87.6 },
  'America/Denver': { countryCode: 'US', countryName: 'United States', city: 'Denver', lat: 39.7, lng: -105.0 },
  'America/Phoenix': { countryCode: 'US', countryName: 'United States', city: 'Phoenix', lat: 33.4, lng: -112.1 },
  'America/Los_Angeles': { countryCode: 'US', countryName: 'United States', city: 'Los Angeles', lat: 34.1, lng: -118.2 },
  'America/Anchorage': { countryCode: 'US', countryName: 'United States', city: 'Anchorage', lat: 61.2, lng: -149.9 },
  'Pacific/Honolulu': { countryCode: 'US', countryName: 'United States', city: 'Honolulu', lat: 21.3, lng: -157.9 },
  'America/Toronto': { countryCode: 'CA', countryName: 'Canada', city: 'Toronto', lat: 43.7, lng: -79.4 },
  'America/Montreal': { countryCode: 'CA', countryName: 'Canada', city: 'Montreal', lat: 45.5, lng: -73.6 },
  'America/Vancouver': { countryCode: 'CA', countryName: 'Canada', city: 'Vancouver', lat: 49.3, lng: -123.1 },
  'America/Mexico_City': { countryCode: 'MX', countryName: 'Mexico', city: 'Mexico City', lat: 19.4, lng: -99.1 },
  'America/Bogota': { countryCode: 'CO', countryName: 'Colombia', city: 'Bogota', lat: 4.7, lng: -74.1 },
  'America/Lima': { countryCode: 'PE', countryName: 'Peru', city: 'Lima', lat: -12.0, lng: -77.0 },
  'America/Santiago': { countryCode: 'CL', countryName: 'Chile', city: 'Santiago', lat: -33.4, lng: -70.7 },
  'America/Sao_Paulo': { countryCode: 'BR', countryName: 'Brazil', city: 'Sao Paulo', lat: -23.6, lng: -46.6 },
  'America/Argentina/Buenos_Aires': { countryCode: 'AR', countryName: 'Argentina', city: 'Buenos Aires', lat: -34.6, lng: -58.4 },
  'America/Buenos_Aires': { countryCode: 'AR', countryName: 'Argentina', city: 'Buenos Aires', lat: -34.6, lng: -58.4 },
  'Atlantic/Reykjavik': { countryCode: 'IS', countryName: 'Iceland', city: 'Reykjavik', lat: 64.1, lng: -21.9 },
  'Europe/London': { countryCode: 'GB', countryName: 'United Kingdom', city: 'London', lat: 51.5, lng: -0.1 },
  'Europe/Dublin': { countryCode: 'IE', countryName: 'Ireland', city: 'Dublin', lat: 53.3, lng: -6.3 },
  'Europe/Lisbon': { countryCode: 'PT', countryName: 'Portugal', city: 'Lisbon', lat: 38.7, lng: -9.1 },
  'Europe/Madrid': { countryCode: 'ES', countryName: 'Spain', city: 'Madrid', lat: 40.4, lng: -3.7 },
  'Europe/Paris': { countryCode: 'FR', countryName: 'France', city: 'Paris', lat: 48.9, lng: 2.4 },
  'Europe/Brussels': { countryCode: 'BE', countryName: 'Belgium', city: 'Brussels', lat: 50.8, lng: 4.4 },
  'Europe/Amsterdam': { countryCode: 'NL', countryName: 'Netherlands', city: 'Amsterdam', lat: 52.4, lng: 4.9 },
  'Europe/Berlin': { countryCode: 'DE', countryName: 'Germany', city: 'Berlin', lat: 52.5, lng: 13.4 },
  'Europe/Zurich': { countryCode: 'CH', countryName: 'Switzerland', city: 'Zurich', lat: 47.4, lng: 8.5 },
  'Europe/Vienna': { countryCode: 'AT', countryName: 'Austria', city: 'Vienna', lat: 48.2, lng: 16.4 },
  'Europe/Rome': { countryCode: 'IT', countryName: 'Italy', city: 'Rome', lat: 41.9, lng: 12.5 },
  'Europe/Copenhagen': { countryCode: 'DK', countryName: 'Denmark', city: 'Copenhagen', lat: 55.7, lng: 12.6 },
  'Europe/Oslo': { countryCode: 'NO', countryName: 'Norway', city: 'Oslo', lat: 59.9, lng: 10.8 },
  'Europe/Stockholm': { countryCode: 'SE', countryName: 'Sweden', city: 'Stockholm', lat: 59.3, lng: 18.1 },
  'Europe/Helsinki': { countryCode: 'FI', countryName: 'Finland', city: 'Helsinki', lat: 60.2, lng: 24.9 },
  'Europe/Warsaw': { countryCode: 'PL', countryName: 'Poland', city: 'Warsaw', lat: 52.2, lng: 21.0 },
  'Europe/Prague': { countryCode: 'CZ', countryName: 'Czechia', city: 'Prague', lat: 50.1, lng: 14.4 },
  'Europe/Budapest': { countryCode: 'HU', countryName: 'Hungary', city: 'Budapest', lat: 47.5, lng: 19.0 },
  'Europe/Bucharest': { countryCode: 'RO', countryName: 'Romania', city: 'Bucharest', lat: 44.4, lng: 26.1 },
  'Europe/Athens': { countryCode: 'GR', countryName: 'Greece', city: 'Athens', lat: 38.0, lng: 23.7 },
  'Europe/Istanbul': { countryCode: 'TR', countryName: 'Turkey', city: 'Istanbul', lat: 41.0, lng: 29.0 },
  'Europe/Kyiv': { countryCode: 'UA', countryName: 'Ukraine', city: 'Kyiv', lat: 50.5, lng: 30.5 },
  'Europe/Kiev': { countryCode: 'UA', countryName: 'Ukraine', city: 'Kyiv', lat: 50.5, lng: 30.5 },
  'Europe/Moscow': { countryCode: 'RU', countryName: 'Russia', city: 'Moscow', lat: 55.8, lng: 37.6 },
  'Africa/Casablanca': { countryCode: 'MA', countryName: 'Morocco', city: 'Casablanca', lat: 33.6, lng: -7.6 },
  'Africa/Accra': { countryCode: 'GH', countryName: 'Ghana', city: 'Accra', lat: 5.6, lng: -0.2 },
  'Africa/Lagos': { countryCode: 'NG', countryName: 'Nigeria', city: 'Lagos', lat: 6.5, lng: 3.4 },
  'Africa/Cairo': { countryCode: 'EG', countryName: 'Egypt', city: 'Cairo', lat: 30.0, lng: 31.2 },
  'Africa/Nairobi': { countryCode: 'KE', countryName: 'Kenya', city: 'Nairobi', lat: -1.3, lng: 36.8 },
  'Africa/Johannesburg': { countryCode: 'ZA', countryName: 'South Africa', city: 'Johannesburg', lat: -26.2, lng: 28.0 },
  'Asia/Jerusalem': { countryCode: 'IL', countryName: 'Israel', city: 'Tel Aviv', lat: 32.1, lng: 34.8 },
  'Asia/Riyadh': { countryCode: 'SA', countryName: 'Saudi Arabia', city: 'Riyadh', lat: 24.7, lng: 46.7 },
  'Asia/Dubai': { countryCode: 'AE', countryName: 'United Arab Emirates', city: 'Dubai', lat: 25.2, lng: 55.3 },
  'Asia/Karachi': { countryCode: 'PK', countryName: 'Pakistan', city: 'Karachi', lat: 24.9, lng: 67.0 },
  'Asia/Kolkata': { countryCode: 'IN', countryName: 'India', city: 'Mumbai', lat: 19.1, lng: 72.9 },
  'Asia/Calcutta': { countryCode: 'IN', countryName: 'India', city: 'Kolkata', lat: 22.6, lng: 88.4 },
  'Asia/Bangkok': { countryCode: 'TH', countryName: 'Thailand', city: 'Bangkok', lat: 13.8, lng: 100.5 },
  'Asia/Ho_Chi_Minh': { countryCode: 'VN', countryName: 'Vietnam', city: 'Ho Chi Minh City', lat: 10.8, lng: 106.7 },
  'Asia/Jakarta': { countryCode: 'ID', countryName: 'Indonesia', city: 'Jakarta', lat: -6.2, lng: 106.8 },
  'Asia/Singapore': { countryCode: 'SG', countryName: 'Singapore', city: 'Singapore', lat: 1.4, lng: 103.8 },
  'Asia/Kuala_Lumpur': { countryCode: 'MY', countryName: 'Malaysia', city: 'Kuala Lumpur', lat: 3.1, lng: 101.7 },
  'Asia/Manila': { countryCode: 'PH', countryName: 'Philippines', city: 'Manila', lat: 14.6, lng: 121.0 },
  'Asia/Hong_Kong': { countryCode: 'HK', countryName: 'Hong Kong', city: 'Hong Kong', lat: 22.3, lng: 114.2 },
  'Asia/Taipei': { countryCode: 'TW', countryName: 'Taiwan', city: 'Taipei', lat: 25.0, lng: 121.6 },
  'Asia/Shanghai': { countryCode: 'CN', countryName: 'China', city: 'Shanghai', lat: 31.2, lng: 121.5 },
  'Asia/Seoul': { countryCode: 'KR', countryName: 'South Korea', city: 'Seoul', lat: 37.6, lng: 127.0 },
  'Asia/Tokyo': { countryCode: 'JP', countryName: 'Japan', city: 'Tokyo', lat: 35.7, lng: 139.7 },
  'Australia/Perth': { countryCode: 'AU', countryName: 'Australia', city: 'Perth', lat: -32.0, lng: 115.9 },
  'Australia/Sydney': { countryCode: 'AU', countryName: 'Australia', city: 'Sydney', lat: -33.9, lng: 151.2 },
  'Australia/Melbourne': { countryCode: 'AU', countryName: 'Australia', city: 'Melbourne', lat: -37.8, lng: 145.0 },
  'Australia/Brisbane': { countryCode: 'AU', countryName: 'Australia', city: 'Brisbane', lat: -27.5, lng: 153.0 },
  'Pacific/Auckland': { countryCode: 'NZ', countryName: 'New Zealand', city: 'Auckland', lat: -36.8, lng: 174.8 },
};

export function resolveTimezoneHub(timeZone: string | undefined | null): CoarseGeoHub | null {
  if (!timeZone || typeof timeZone !== 'string') return null;
  const clean = timeZone.trim().slice(0, 64);
  if (TIMEZONE_GEO_HUBS[clean]) {
    return TIMEZONE_GEO_HUBS[clean];
  }
  // Rough continent fallback for uncommon IANA zones so signals still plot sensibly
  const prefix = clean.split('/')[0];
  if (prefix === 'Europe') {
    return { countryCode: 'EU', countryName: 'Europe', city: clean.split('/')[1]?.replace(/_/g, ' ') || 'Central Relay', lat: 50.1, lng: 8.7 };
  }
  if (prefix === 'America') {
    return { countryCode: 'US', countryName: 'Americas', city: clean.split('/')[1]?.replace(/_/g, ' ') || 'Americas Relay', lat: 39.8, lng: -98.6 };
  }
  if (prefix === 'Asia') {
    return { countryCode: 'SG', countryName: 'Asia', city: clean.split('/')[1]?.replace(/_/g, ' ') || 'Asia Relay', lat: 22.3, lng: 114.2 };
  }
  if (prefix === 'Africa') {
    return { countryCode: 'ZA', countryName: 'Africa', city: clean.split('/')[1]?.replace(/_/g, ' ') || 'Africa Relay', lat: 1.3, lng: 17.6 };
  }
  if (prefix === 'Australia' || prefix === 'Pacific') {
    return { countryCode: 'AU', countryName: 'Oceania', city: clean.split('/')[1]?.replace(/_/g, ' ') || 'Pacific Relay', lat: -33.9, lng: 151.2 };
  }
  return null;
}
