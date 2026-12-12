export interface PhPostalMatch {
    postalCode: string;
    city: string;
    province: string;
    country: 'PH';
    latitude: number;
    longitude: number;
  }
  
  export interface PlaceSearchResult {
    id: string;
    title: string;
    subtitle: string;
    streetAddress: string;
    city: string;
    province: string;
    country: string;
    postalCode: string;
    latitude: number;
    longitude: number;
  }
  
  interface PhPostalEntry {
    city: string;
    province: string;
    lat: number;
    lng: number;
  }
  
  const PH_EXACT_POSTAL_CODES: Record<string, PhPostalEntry> = {
    // Pampanga
    '2000': { city: 'San Fernando', province: 'Pampanga', lat: 15.0487, lng: 120.6922 },
    '2001': { city: 'Bacolor', province: 'Pampanga', lat: 15.0028, lng: 120.6531 },
    '2002': { city: 'Floridablanca', province: 'Pampanga', lat: 14.9746, lng: 120.5256 },
    '2003': { city: 'Guagua', province: 'Pampanga', lat: 14.9667, lng: 120.6333 },
    '2004': { city: 'Lubao', province: 'Pampanga', lat: 14.9381, lng: 120.6003 },
    '2005': { city: 'Sasmuan', province: 'Pampanga', lat: 14.9369, lng: 120.6219 },
    '2006': { city: 'Macabebe', province: 'Pampanga', lat: 14.9097, lng: 120.7161 },
    '2007': { city: 'Masantol', province: 'Pampanga', lat: 14.8967, lng: 120.7064 },
    '2008': { city: 'Porac', province: 'Pampanga', lat: 15.0725, lng: 120.5419 },
    '2009': { city: 'Angeles City', province: 'Pampanga', lat: 15.145, lng: 120.5887 },
    '2010': { city: 'Mabalacat', province: 'Pampanga', lat: 15.2225, lng: 120.5744 },
    '2011': { city: 'Magalang', province: 'Pampanga', lat: 15.2285, lng: 120.6651 },
    '2012': { city: 'Arayat', province: 'Pampanga', lat: 15.1525, lng: 120.7689 },
    '2013': { city: 'Candaba', province: 'Pampanga', lat: 15.0933, lng: 120.8286 },
    '2014': { city: 'San Luis', province: 'Pampanga', lat: 15.0406, lng: 120.7931 },
    '2015': { city: 'San Simon', province: 'Pampanga', lat: 14.9978, lng: 120.7794 },
    '2016': { city: 'Apalit', province: 'Pampanga', lat: 14.9506, lng: 120.7589 },
    '2017': { city: 'Minalin', province: 'Pampanga', lat: 14.9711, lng: 120.6889 },
    '2018': { city: 'Santo Tomas', province: 'Pampanga', lat: 14.9967, lng: 120.7128 },
    '2019': { city: 'Santa Rita', province: 'Pampanga', lat: 14.9975, lng: 120.6139 },
    '2020': { city: 'Santa Ana', province: 'Pampanga', lat: 15.0939, lng: 120.7675 },
    '2021': { city: 'Mexico', province: 'Pampanga', lat: 15.0644, lng: 120.7192 },
    '2022': { city: 'San Fernando (Sindalan)', province: 'Pampanga', lat: 15.0715, lng: 120.6486 },
    '2023': { city: 'Clark Freeport', province: 'Pampanga', lat: 15.1844, lng: 120.5311 },
  
    // Metro Manila & Major Cities
    '1000': { city: 'Manila', province: 'Metro Manila', lat: 14.5995, lng: 120.9842 },
    '1100': { city: 'Quezon City', province: 'Metro Manila', lat: 14.676, lng: 121.0437 },
    '1200': { city: 'Makati', province: 'Metro Manila', lat: 14.5547, lng: 121.0244 },
    '1229': { city: 'Makati (Legazpi Village)', province: 'Metro Manila', lat: 14.5535, lng: 121.0168 },
    '1300': { city: 'Pasay', province: 'Metro Manila', lat: 14.5378, lng: 121.0014 },
    '1400': { city: 'Caloocan', province: 'Metro Manila', lat: 14.6571, lng: 120.984 },
    '1500': { city: 'San Juan', province: 'Metro Manila', lat: 14.6019, lng: 121.0355 },
    '1550': { city: 'Mandaluyong', province: 'Metro Manila', lat: 14.5794, lng: 121.0359 },
    '1600': { city: 'Pasig', province: 'Metro Manila', lat: 14.5764, lng: 121.0851 },
    '1605': { city: 'Pasig (Ortigas Center)', province: 'Metro Manila', lat: 14.5869, lng: 121.0614 },
    '1630': { city: 'Taguig', province: 'Metro Manila', lat: 14.5176, lng: 121.0509 },
    '1634': { city: 'Taguig (Bonifacio Global City)', province: 'Metro Manila', lat: 14.5508, lng: 121.0488 },
    '1700': { city: 'Parañaque', province: 'Metro Manila', lat: 14.4793, lng: 121.0198 },
    '1740': { city: 'Las Piñas', province: 'Metro Manila', lat: 14.4445, lng: 120.9939 },
    '1770': { city: 'Muntinlupa', province: 'Metro Manila', lat: 14.4081, lng: 121.0415 },
    '1781': { city: 'Muntinlupa (Alabang)', province: 'Metro Manila', lat: 14.4216, lng: 121.0351 },
    '1800': { city: 'Marikina', province: 'Metro Manila', lat: 14.6507, lng: 121.1029 },
  
    // Luzon Destinations & Nearby Provinces
    '1870': { city: 'Antipolo', province: 'Rizal', lat: 14.5863, lng: 121.1753 },
    '1900': { city: 'Cainta', province: 'Rizal', lat: 14.5778, lng: 121.1222 },
    '1920': { city: 'Taytay', province: 'Rizal', lat: 14.5586, lng: 121.1322 },
    '2200': { city: 'Olongapo', province: 'Zambales', lat: 14.8386, lng: 120.2842 },
    '2222': { city: 'Subic Bay Freeport Zone', province: 'Zambales', lat: 14.8195, lng: 120.2836 },
    '2300': { city: 'Tarlac City', province: 'Tarlac', lat: 15.4755, lng: 120.5963 },
    '2400': { city: 'Dagupan', province: 'Pangasinan', lat: 16.0433, lng: 120.3333 },
    '2500': { city: 'San Fernando', province: 'La Union', lat: 16.6159, lng: 120.3209 },
    '2514': { city: 'San Juan', province: 'La Union', lat: 16.6716, lng: 120.3408 },
    '2600': { city: 'Baguio', province: 'Benguet', lat: 16.4023, lng: 120.596 },
    '2700': { city: 'Vigan', province: 'Ilocos Sur', lat: 17.5747, lng: 120.3869 },
    '2900': { city: 'Laoag', province: 'Ilocos Norte', lat: 18.1978, lng: 120.5936 },
    '3000': { city: 'Malolos', province: 'Bulacan', lat: 14.8527, lng: 120.816 },
    '3019': { city: 'Marilao', province: 'Bulacan', lat: 14.758, lng: 120.9482 },
    '3020': { city: 'Meycauayan', province: 'Bulacan', lat: 14.7369, lng: 120.9606 },
    '3023': { city: 'San Jose del Monte', province: 'Bulacan', lat: 14.8139, lng: 121.0453 },
    '4024': { city: 'Biñan', province: 'Laguna', lat: 14.3422, lng: 121.0806 },
    '4025': { city: 'Cabuyao', province: 'Laguna', lat: 14.2722, lng: 121.1242 },
    '4026': { city: 'Santa Rosa', province: 'Laguna', lat: 14.3122, lng: 121.1114 },
    '4027': { city: 'Calamba', province: 'Laguna', lat: 14.2117, lng: 121.1653 },
    '4030': { city: 'Los Baños', province: 'Laguna', lat: 14.17, lng: 121.2417 },
    '4100': { city: 'Cavite City', province: 'Cavite', lat: 14.4791, lng: 120.897 },
    '4102': { city: 'Bacoor', province: 'Cavite', lat: 14.4624, lng: 120.9645 },
    '4103': { city: 'Imus', province: 'Cavite', lat: 14.4297, lng: 120.9367 },
    '4114': { city: 'Dasmariñas', province: 'Cavite', lat: 14.3294, lng: 120.9367 },
    '4118': { city: 'Silang', province: 'Cavite', lat: 14.2306, lng: 120.975 },
    '4120': { city: 'Tagaytay', province: 'Cavite', lat: 14.1153, lng: 120.9621 },
    '4200': { city: 'Batangas City', province: 'Batangas', lat: 13.7565, lng: 121.0583 },
    '4217': { city: 'Lipa', province: 'Batangas', lat: 13.9411, lng: 121.1631 },
    '4232': { city: 'Nasugbu', province: 'Batangas', lat: 14.0725, lng: 120.6317 },
    '4400': { city: 'Naga', province: 'Camarines Sur', lat: 13.6218, lng: 123.1948 },
    '4500': { city: 'Legazpi', province: 'Albay', lat: 13.1391, lng: 123.7438 },
  
    // Visayas & Mindanao
    '5000': { city: 'Iloilo City', province: 'Iloilo', lat: 10.7202, lng: 122.5621 },
    '5300': { city: 'Puerto Princesa', province: 'Palawan', lat: 9.7392, lng: 118.7353 },
    '5313': { city: 'El Nido', province: 'Palawan', lat: 11.1955, lng: 119.4074 },
    '5316': { city: 'Coron', province: 'Palawan', lat: 11.9986, lng: 120.2043 },
    '5608': { city: 'Malay (Boracay)', province: 'Aklan', lat: 11.9674, lng: 121.9248 },
    '6000': { city: 'Cebu City', province: 'Cebu', lat: 10.3157, lng: 123.8854 },
    '6014': { city: 'Mandaue', province: 'Cebu', lat: 10.3236, lng: 123.9223 },
    '6015': { city: 'Lapu-Lapu (Mactan)', province: 'Cebu', lat: 10.3103, lng: 123.9494 },
    '6100': { city: 'Bacolod', province: 'Negros Occidental', lat: 10.6765, lng: 122.9509 },
    '6200': { city: 'Dumaguete', province: 'Negros Oriental', lat: 9.3068, lng: 123.3054 },
    '6300': { city: 'Tagbilaran', province: 'Bohol', lat: 9.6496, lng: 123.8548 },
    '6340': { city: 'Panglao', province: 'Bohol', lat: 9.579, lng: 123.7469 },
    '8000': { city: 'Davao City', province: 'Davao del Sur', lat: 7.1907, lng: 125.4553 },
    '8419': { city: 'General Luna (Siargao)', province: 'Surigao del Norte', lat: 9.784, lng: 126.1573 },
    '9000': { city: 'Cagayan de Oro', province: 'Misamis Oriental', lat: 8.4542, lng: 124.6319 },
  };
  
  const PH_RANGE_FALLBACKS: Array<{ min: number; max: number; entry: PhPostalEntry }> = [
    { min: 1000, max: 1018, entry: PH_EXACT_POSTAL_CODES['1000'] },
    { min: 1100, max: 1128, entry: PH_EXACT_POSTAL_CODES['1100'] },
    { min: 1200, max: 1235, entry: PH_EXACT_POSTAL_CODES['1200'] },
    { min: 1300, max: 1309, entry: PH_EXACT_POSTAL_CODES['1300'] },
    { min: 1400, max: 1428, entry: PH_EXACT_POSTAL_CODES['1400'] },
    { min: 1500, max: 1504, entry: PH_EXACT_POSTAL_CODES['1500'] },
    { min: 1550, max: 1556, entry: PH_EXACT_POSTAL_CODES['1550'] },
    { min: 1600, max: 1612, entry: PH_EXACT_POSTAL_CODES['1600'] },
    { min: 1630, max: 1638, entry: PH_EXACT_POSTAL_CODES['1630'] },
    { min: 1700, max: 1720, entry: PH_EXACT_POSTAL_CODES['1700'] },
    { min: 1740, max: 1752, entry: PH_EXACT_POSTAL_CODES['1740'] },
    { min: 1770, max: 1781, entry: PH_EXACT_POSTAL_CODES['1770'] },
    { min: 1800, max: 1820, entry: PH_EXACT_POSTAL_CODES['1800'] },
  ];
  
  export function isFourDigitPostalCode(input: string): boolean {
    return /^\d{4}$/.test(input.trim());
  }
  
  export function lookupPhPostalCode(code: string): PhPostalMatch | null {
    const normalized = code.trim();
    if (!isFourDigitPostalCode(normalized)) return null;
  
    const exact = PH_EXACT_POSTAL_CODES[normalized];
    if (exact) {
      return {
        postalCode: normalized,
        city: exact.city,
        province: exact.province,
        country: 'PH',
        latitude: exact.lat,
        longitude: exact.lng,
      };
    }
  
    const num = Number(normalized);
    const range = PH_RANGE_FALLBACKS.find((r) => num >= r.min && num <= r.max);
    if (range) {
      return {
        postalCode: normalized,
        city: range.entry.city,
        province: range.entry.province,
        country: 'PH',
        latitude: range.entry.lat,
        longitude: range.entry.lng,
      };
    }
  
    return null;
  }
  
  interface PhotonFeature {
    geometry?: {
      coordinates?: [number, number];
    };
    properties?: {
      osm_id?: number;
      name?: string;
      street?: string;
      housenumber?: string;
      district?: string;
      locality?: string;
      city?: string;
      town?: string;
      village?: string;
      county?: string;
      state?: string;
      postcode?: string;
      countrycode?: string;
      country?: string;
    };
  }
  
  interface NominatimResult {
    place_id?: number;
    display_name?: string;
    name?: string;
    lat?: string;
    lon?: string;
    address?: {
      house_number?: string;
      road?: string;
      neighbourhood?: string;
      suburb?: string;
      quarter?: string;
      village?: string;
      town?: string;
      city?: string;
      municipality?: string;
      county?: string;
      state?: string;
      province?: string;
      region?: string;
      postcode?: string;
      country_code?: string;
      country?: string;
    };
  }
  
  function normalizePhotonFeature(feature: PhotonFeature, idx: number): PlaceSearchResult | null {
    const coords = feature.geometry?.coordinates;
    if (!coords || coords.length < 2) return null;
    const [lng, lat] = coords;
    const p = feature.properties ?? {};
  
    const city = p.city || p.town || p.locality || p.county || '';
    const province = p.state || (p.county && p.county !== city ? p.county : '') || '';
    const country = (p.countrycode || 'PH').toUpperCase();
    const streetParts = [
      p.housenumber && p.street ? `${p.housenumber} ${p.street}` : p.street,
      p.district || p.village,
    ].filter(Boolean);
  
    const title = p.name || streetParts[0] || city || 'Selected Location';
    const streetAddress =
      streetParts.length > 0
        ? streetParts.join(', ')
        : p.name && p.name !== city
        ? p.name
        : '';
  
    const subtitle = [streetAddress, city, province, p.postcode]
      .filter((part, i, arr) => Boolean(part) && arr.indexOf(part) === i && part !== title)
      .join(', ');
  
    return {
      id: `photon-${p.osm_id ?? idx}-${lat.toFixed(5)}`,
      title,
      subtitle: subtitle || p.country || 'Philippines',
      streetAddress,
      city,
      province,
      country,
      postalCode: p.postcode || '',
      latitude: Number(lat.toFixed(6)),
      longitude: Number(lng.toFixed(6)),
    };
  }
  
  function normalizeNominatimResult(item: NominatimResult, idx: number): PlaceSearchResult | null {
    const lat = item.lat ? parseFloat(item.lat) : NaN;
    const lng = item.lon ? parseFloat(item.lon) : NaN;
    if (Number.isNaN(lat) || Number.isNaN(lng)) return null;
  
    const addr = item.address ?? {};
    const city = addr.city || addr.town || addr.municipality || '';
    const province = addr.province || addr.state || addr.county || addr.region || '';
    const country = (addr.country_code || 'PH').toUpperCase();
  
    const roadPart = [addr.house_number, addr.road].filter(Boolean).join(' ');
    const barangayPart = addr.quarter || addr.suburb || addr.neighbourhood || addr.village || '';
    const streetParts = [roadPart, barangayPart].filter(Boolean);
    const title = item.name || item.display_name?.split(',')[0]?.trim() || city || 'Selected Location';
    const streetAddress =
      streetParts.length > 0
        ? streetParts.join(', ')
        : item.name && item.name !== city
        ? item.name
        : '';
  
    const subtitle = [streetAddress, city, province, addr.postcode]
      .filter((part, i, arr) => Boolean(part) && arr.indexOf(part) === i && part !== title)
      .join(', ');
  
    return {
      id: `nom-${item.place_id ?? idx}-${lat.toFixed(5)}`,
      title,
      subtitle: subtitle || item.display_name || 'Philippines',
      streetAddress,
      city,
      province,
      country,
      postalCode: addr.postcode || '',
      latitude: Number(lat.toFixed(6)),
      longitude: Number(lng.toFixed(6)),
    };
  }
  
  export async function searchPlaces(
    rawQuery: string,
    signal?: AbortSignal
  ): Promise<PlaceSearchResult[]> {
    const query = rawQuery.trim();
    if (query.length < 2) return [];
  
    // Try Photon first (fast, search-as-you-type friendly, biased toward Central Luzon / Metro Manila)
    try {
      const photonUrl = new URL('https://photon.komoot.io/api/');
      photonUrl.searchParams.set('q', query);
      photonUrl.searchParams.set('limit', '6');
      photonUrl.searchParams.set('lat', '14.85');
      photonUrl.searchParams.set('lon', '120.85');
      photonUrl.searchParams.set('lang', 'en');
  
      const res = await fetch(photonUrl.toString(), { signal });
      if (res.ok) {
        const json = (await res.json()) as { features?: PhotonFeature[] };
        const features = json.features ?? [];
        // Prefer Philippines results first, then global if none
        const phNormalized = features
          .filter((f) => (f.properties?.countrycode || '').toUpperCase() === 'PH')
          .map(normalizePhotonFeature)
          .filter((x): x is PlaceSearchResult => x !== null);
  
        if (phNormalized.length > 0) {
          return phNormalized.slice(0, 5);
        }
  
        const anyNormalized = features
          .map(normalizePhotonFeature)
          .filter((x): x is PlaceSearchResult => x !== null);
  
        if (anyNormalized.length > 0) {
          return anyNormalized.slice(0, 5);
        }
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') throw err;
    }
  
    // Fallback to OpenStreetMap Nominatim (PH-scoped first)
    try {
      const nomUrl = new URL('https://nominatim.openstreetmap.org/search');
      nomUrl.searchParams.set('format', 'jsonv2');
      nomUrl.searchParams.set('addressdetails', '1');
      nomUrl.searchParams.set('limit', '5');
      nomUrl.searchParams.set('countrycodes', 'ph');
      if (isFourDigitPostalCode(query)) {
        nomUrl.searchParams.set('postalcode', query);
      } else {
        nomUrl.searchParams.set('q', query);
      }
  
      const res = await fetch(nomUrl.toString(), {
        signal,
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const items = (await res.json()) as NominatimResult[];
        return items
          .map(normalizeNominatimResult)
          .filter((x): x is PlaceSearchResult => x !== null)
          .slice(0, 5);
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') throw err;
    }
  
    return [];
  }
  