import type { Jurisdiction } from '@/core/domain/types';

export interface JurisdictionMeta {
  code: Jurisdiction;
  nameEn: string;
  nameHi: string;
  targetSlaHours: number;
  scopeEn: string;
  scopeHi: string;
  isAdvisory: true;
}

export const JURISDICTION_SLA_MAP: Record<Jurisdiction, JurisdictionMeta> = {
  NDMC: {
    code: 'NDMC',
    nameEn: 'New Delhi Municipal Council',
    nameHi: 'नई दिल्ली नगरपालिका परिषद',
    targetSlaHours: 24,
    scopeEn: "Civic roads, lighting, and sanitation in Lutyens' Delhi.",
    scopeHi: 'लुटियंस दिल्ली की सड़कें, स्ट्रीटलाइट और स्वच्छता सेवाएं।',
    isAdvisory: true,
  },
  MCD: {
    code: 'MCD',
    nameEn: 'Municipal Corporation of Delhi',
    nameHi: 'दिल्ली नगर निगम',
    targetSlaHours: 48,
    scopeEn: 'Sanitation, local lanes, streetlights, and roadside drains.',
    scopeHi: 'सफाई, स्थानीय सड़कें, स्ट्रीटलाइट और नालियों का रखरखाव।',
    isAdvisory: true,
  },
  PWD: {
    code: 'PWD',
    nameEn: 'Public Works Department',
    nameHi: 'लोक निर्माण विभाग',
    targetSlaHours: 48,
    scopeEn: 'Arterial roads, flyovers, footpaths, and major stormwater drains.',
    scopeHi: 'प्रमुख सड़कें, फ्लाईओवर, फुटपाथ और बड़े नाले।',
    isAdvisory: true,
  },
  DJB: {
    code: 'DJB',
    nameEn: 'Delhi Jal Board',
    nameHi: 'दिल्ली जल बोर्ड',
    targetSlaHours: 24,
    scopeEn: 'Potable water supply pipelines, leakages, and sewer lines.',
    scopeHi: 'पेयजल पाइपलाइन, पानी रिसाव और सीवर व्यवस्था।',
    isAdvisory: true,
  },
  DDA: {
    code: 'DDA',
    nameEn: 'Delhi Development Authority',
    nameHi: 'दिल्ली विकास प्राधिकरण',
    targetSlaHours: 72,
    scopeEn: 'DDA sector infrastructure, parks, and housing estates.',
    scopeHi: 'डीडीए सेक्टर बुनियादी ढांचा, पार्क और आवासीय परिसर।',
    isAdvisory: true,
  },
  'Noida Authority': {
    code: 'Noida Authority',
    nameEn: 'Noida Authority',
    nameHi: 'नोएडा प्राधिकरण',
    targetSlaHours: 48,
    scopeEn: 'Noida sector roads, water supply, lighting, and sanitation.',
    scopeHi: 'नोएडा सेक्टर सड़कें, जल आपूर्ति, लाइटिंग और सफाई।',
    isAdvisory: true,
  },
  GMDA: {
    code: 'GMDA',
    nameEn: 'Gurugram Metropolitan Development Authority',
    nameHi: 'गुरुग्राम महानगर विकास प्राधिकरण',
    targetSlaHours: 48,
    scopeEn: 'Gurugram master roads, water pipelines, and drainage network.',
    scopeHi: 'गुरुग्राम मुख्य सड़कें, जल पाइपलाइन और जल निकासी नेटवर्क।',
    isAdvisory: true,
  },
};

export function getJurisdictionRoutingHint(
  jurisdiction: Jurisdiction,
): JurisdictionMeta {
  return JURISDICTION_SLA_MAP[jurisdiction];
}

export function formatSlaWindow(
  hours: number,
  locale: 'en' | 'hi' = 'en',
): string {
  const safeHours = Math.max(1, Math.round(hours));
  if (safeHours >= 24 && safeHours % 24 === 0) {
    const days = safeHours / 24;
    if (locale === 'hi') {
      return `${safeHours} घंटे (${days} दिन)`;
    }
    return `${safeHours}h (${days}d)`;
  }
  return locale === 'hi' ? `${safeHours} घंटे` : `${safeHours}h`;
}
