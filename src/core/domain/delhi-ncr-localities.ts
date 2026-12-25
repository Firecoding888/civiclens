export interface DelhiNcrLocality {
  id: string;
  nameEn: string;
  nameHi: string;
  lat: number;
  lng: number;
  zoom: number;
  aliases: readonly string[];
}

export const DELHI_NCR_LOCALITIES: readonly DelhiNcrLocality[] = [
  {
    id: 'connaught-place',
    nameEn: 'Connaught Place / Rajiv Chowk',
    nameHi: 'कनॉट प्लेस / राजीव चौक',
    lat: 28.6328,
    lng: 77.2195,
    zoom: 14.5,
    aliases: ['cp', 'connaught', 'rajiv chowk', 'inner circle', 'ndmc', 'central delhi'],
  },
  {
    id: 'lajpat-nagar',
    nameEn: 'Lajpat Nagar',
    nameHi: 'लाजपत नगर',
    lat: 28.5677,
    lng: 77.2433,
    zoom: 14.2,
    aliases: ['lajpat', 'central market', 'south delhi', 'ring road'],
  },
  {
    id: 'rohini',
    nameEn: 'Rohini',
    nameHi: 'रोहिणी',
    lat: 28.7079,
    lng: 77.1157,
    zoom: 14,
    aliases: ['sector 7', 'rohini sector 7', 'north west delhi'],
  },
  {
    id: 'dwarka',
    nameEn: 'Dwarka',
    nameHi: 'द्वारका',
    lat: 28.5812,
    lng: 77.0574,
    zoom: 14,
    aliases: ['sector 10', 'dwarka sector 10', 'south west delhi'],
  },
  {
    id: 'sector-62-noida',
    nameEn: 'Sector 62 Noida',
    nameHi: 'सेक्टर 62 नोएडा',
    lat: 28.6279,
    lng: 77.3649,
    zoom: 14,
    aliases: ['noida', 'sector 62', 'up', 'electronic city', 'nh24'],
  },
  {
    id: 'gurugram',
    nameEn: 'Gurugram',
    nameHi: 'गुरुग्राम',
    lat: 28.4944,
    lng: 77.0947,
    zoom: 13.8,
    aliases: ['gurgaon', 'dlf', 'dlf phase 3', 'cyber city', 'gmda', 'haryana'],
  },
  {
    id: 'karol-bagh',
    nameEn: 'Karol Bagh',
    nameHi: 'करोल बाग',
    lat: 28.6519,
    lng: 77.1909,
    zoom: 14.2,
    aliases: ['ajmal khan', 'pusa road', 'west delhi'],
  },
  {
    id: 'saket',
    nameEn: 'Saket',
    nameHi: 'साकेत',
    lat: 28.5245,
    lng: 77.2066,
    zoom: 14,
    aliases: ['select citywalk', 'press enclave', 'south delhi'],
  },
  {
    id: 'hauz-khas',
    nameEn: 'Hauz Khas',
    nameHi: 'हौज़ खास',
    lat: 28.5494,
    lng: 77.2001,
    zoom: 14.2,
    aliases: ['hkv', 'green park', 'outer ring road', 'south delhi'],
  },
  {
    id: 'mayur-vihar',
    nameEn: 'Mayur Vihar',
    nameHi: 'मयूर विहार',
    lat: 28.6095,
    lng: 77.2945,
    zoom: 14,
    aliases: ['east delhi', 'phase 1', 'dnd', 'trilokpuri'],
  },
  {
    id: 'india-gate',
    nameEn: 'India Gate',
    nameHi: 'इंडिया गेट',
    lat: 28.6129,
    lng: 77.2295,
    zoom: 14,
    aliases: ['kartavya path', 'rajpath', 'lutyens', 'ndmc'],
  },
  {
    id: 'vasant-kunj',
    nameEn: 'Vasant Kunj',
    nameHi: 'वसंत कुंज',
    lat: 28.5293,
    lng: 77.1526,
    zoom: 13.8,
    aliases: ['nelson mandela', 'mahipalpur', 'south west delhi'],
  },
];

export function searchLocalities(query: string): readonly DelhiNcrLocality[] {
  const normalized = query.trim().toLowerCase();
  if (normalized.length === 0) {
    return DELHI_NCR_LOCALITIES;
  }

  return DELHI_NCR_LOCALITIES.filter((locality) => {
    if (locality.nameEn.toLowerCase().includes(normalized)) {
      return true;
    }
    if (locality.nameHi.toLowerCase().includes(normalized)) {
      return true;
    }
    return locality.aliases.some((alias) =>
      alias.toLowerCase().includes(normalized),
    );
  });
}
