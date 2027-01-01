import type { VerificationStatus } from './types';

export interface StateCodeEntry {
  readonly code: string;
  readonly name: string;
  readonly rocNote?: string;
  readonly status: VerificationStatus;
  readonly currentEquivalent?: string;
  readonly sourceNote: string;
  /** Traceable domain/portal URL for the source reference used (not an unverified deep link). */
  readonly sourceUrl?: string;
  /** True when the entry has not yet been bulk-verified against an official data.gov.in MCA CSV dump. */
  readonly needsMcaVerification: boolean;
}

export interface CompanyTypeEntry {
  readonly code: string;
  readonly label: string;
  readonly status: VerificationStatus;
  readonly sourceNote: string;
  /** Traceable domain/portal URL for the source reference used (not an unverified deep link). */
  readonly sourceUrl?: string;
  /** True when the entry has not yet been bulk-verified against an official data.gov.in MCA CSV dump. */
  readonly needsMcaVerification: boolean;
}

export interface CodeHint {
  readonly suggestedCode: string;
  readonly reason: string;
}

/**
 * Primary portals for future official cross-verification of the lookup tables below.
 * - MCA Master Data portal: https://www.mca.gov.in
 * - Open Government Data (bulk Company/LLP Master Data dumps): https://data.gov.in
 */
export const OFFICIAL_REFERENCE_URLS = {
  mcaPortal: 'https://www.mca.gov.in',
  dataGovIn: 'https://data.gov.in',
} as const;

/**
 * CIN state / RoC jurisdiction codes (characters 7–8, 1-based).
 *
 * Provenance note:
 * MCA does not publish a standalone JSON/API schema for CIN state codes.
 * All entries below remain flagged `needsMcaVerification: true` until cross-checked
 * against an official `data.gov.in` Company Master Data CSV dump:
 * - `confirmed`: Corroborated directly with live registered CIN records on public corporate registries.
 * - `historical`: Legacy MCA codes retained on existing incorporations (with newer equivalent noted).
 * - `documented`: Standard Indian state/UT codes consistently listed across MCA-derived guides.
 * - `provisional`: Post-2019 UT code without a directly observed live indexed CIN record yet.
 *
 * Uncorroborated aliases seen on some blogs (e.g., AD, BH, CG, DC, ME, MI, MR, UW, WR) are
 * intentionally excluded from the accepted map; common GST/TIN/plate mix-ups appear in STATE_CODE_HINTS.
 */
const STATE_CODE_ENTRIES: readonly StateCodeEntry[] = [
  {
    code: 'AN',
    name: 'Andaman and Nicobar Islands',
    status: 'documented',
    sourceNote: 'Standard UT code listed in MCA-derived state-code references (ddvat.gov.in, cspratik.com).',
    sourceUrl: 'https://ddvat.gov.in',
    needsMcaVerification: true,
  },
  {
    code: 'AP',
    name: 'Andhra Pradesh',
    status: 'documented',
    sourceNote: 'Standard state code; also retained on pre-2014 undivided AP entities.',
    sourceUrl: 'https://cspratik.com',
    needsMcaVerification: true,
  },
  {
    code: 'AR',
    name: 'Arunachal Pradesh',
    status: 'documented',
    sourceNote: 'Standard state code listed in MCA-derived state-code references (ddvat.gov.in, cspratik.com).',
    sourceUrl: 'https://ddvat.gov.in',
    needsMcaVerification: true,
  },
  {
    code: 'AS',
    name: 'Assam',
    status: 'documented',
    sourceNote: 'Standard state code listed in MCA-derived state-code references (ddvat.gov.in, cspratik.com).',
    sourceUrl: 'https://ddvat.gov.in',
    needsMcaVerification: true,
  },
  {
    code: 'BR',
    name: 'Bihar',
    rocNote: 'RoC Patna',
    status: 'documented',
    sourceNote: 'Standard MCA state code (distinct from BH used in Bharat-series vehicle plates).',
    sourceUrl: 'https://cspratik.com',
    needsMcaVerification: true,
  },
  {
    code: 'CH',
    name: 'Chandigarh',
    rocNote: 'RoC Chandigarh',
    status: 'documented',
    sourceNote: 'Standard UT code listed in MCA-derived state-code references (ddvat.gov.in, cspratik.com).',
    sourceUrl: 'https://ddvat.gov.in',
    needsMcaVerification: true,
  },
  {
    code: 'CT',
    name: 'Chhattisgarh',
    rocNote: 'RoC Bilaspur',
    status: 'confirmed',
    sourceNote: 'Corroborated by live CIN U62010CT2024PTC017102 (Chhattisgarh uses CT, not GST/ISO CG).',
    sourceUrl: 'https://mymonkmindset.com',
    needsMcaVerification: true,
  },
  {
    code: 'DD',
    name: 'Daman and Diu',
    rocNote: 'RoC Ahmedabad',
    status: 'confirmed',
    sourceNote: 'Corroborated by live CIN U67120DD1992PTC004770 (tracxn.com).',
    sourceUrl: 'https://tracxn.com',
    needsMcaVerification: true,
  },
  {
    code: 'DL',
    name: 'Delhi',
    rocNote: 'RoC Delhi',
    status: 'confirmed',
    sourceNote: 'Corroborated by live CIN U74900DL2015PTC282029 (cspratik.com).',
    sourceUrl: 'https://cspratik.com',
    needsMcaVerification: true,
  },
  {
    code: 'DN',
    name: 'Dadra and Nagar Haveli',
    rocNote: 'RoC Ahmedabad',
    status: 'confirmed',
    sourceNote: 'Corroborated by live CIN U47912DN2024PTC005818 (mycorporateinfo.com).',
    sourceUrl: 'https://mycorporateinfo.com',
    needsMcaVerification: true,
  },
  {
    code: 'GA',
    name: 'Goa',
    status: 'documented',
    sourceNote: 'Standard state code listed in MCA-derived state-code references (ddvat.gov.in, cspratik.com).',
    sourceUrl: 'https://ddvat.gov.in',
    needsMcaVerification: true,
  },
  {
    code: 'GJ',
    name: 'Gujarat',
    rocNote: 'RoC Ahmedabad',
    status: 'documented',
    sourceNote: 'Standard state code listed in MCA-derived state-code references (ddvat.gov.in, cspratik.com).',
    sourceUrl: 'https://ddvat.gov.in',
    needsMcaVerification: true,
  },
  {
    code: 'HP',
    name: 'Himachal Pradesh',
    status: 'documented',
    sourceNote: 'Standard state code listed in MCA-derived state-code references (ddvat.gov.in, cspratik.com).',
    sourceUrl: 'https://ddvat.gov.in',
    needsMcaVerification: true,
  },
  {
    code: 'HR',
    name: 'Haryana',
    rocNote: 'RoC Delhi & Haryana',
    status: 'confirmed',
    sourceNote: 'Corroborated by live CIN U74999HR2017PTC069286 (zaubacorp.com).',
    sourceUrl: 'https://www.zaubacorp.com',
    needsMcaVerification: true,
  },
  {
    code: 'JH',
    name: 'Jharkhand',
    rocNote: 'RoC Jharkhand',
    status: 'documented',
    sourceNote: 'Standard state code listed in MCA-derived state-code references (cspratik.com).',
    sourceUrl: 'https://cspratik.com',
    needsMcaVerification: true,
  },
  {
    code: 'JK',
    name: 'Jammu and Kashmir',
    rocNote: 'RoC Jammu',
    status: 'documented',
    sourceNote: 'Standard state/UT code listed in MCA-derived state-code references (ddvat.gov.in, cspratik.com).',
    sourceUrl: 'https://ddvat.gov.in',
    needsMcaVerification: true,
  },
  {
    code: 'KA',
    name: 'Karnataka',
    rocNote: 'RoC Bangalore',
    status: 'documented',
    sourceNote: 'Standard state code listed in MCA-derived state-code references (ddvat.gov.in, cspratik.com).',
    sourceUrl: 'https://ddvat.gov.in',
    needsMcaVerification: true,
  },
  {
    code: 'KL',
    name: 'Kerala',
    rocNote: 'RoC Ernakulam',
    status: 'confirmed',
    sourceNote: 'Corroborated by live CIN U63090KL1983PTC003733 (indiansalahkar.com).',
    sourceUrl: 'https://indiansalahkar.com',
    needsMcaVerification: true,
  },
  {
    code: 'LA',
    name: 'Ladakh',
    rocNote: 'RoC Jammu / Ladakh',
    status: 'provisional',
    sourceNote: 'Post-2019 UT code cited by incorpx.io; no live indexed CIN record verified yet.',
    sourceUrl: 'https://incorpx.io',
    needsMcaVerification: true,
  },
  {
    code: 'LD',
    name: 'Lakshadweep',
    status: 'documented',
    sourceNote: 'Standard UT code listed in MCA-derived state-code references (ddvat.gov.in).',
    sourceUrl: 'https://ddvat.gov.in',
    needsMcaVerification: true,
  },
  {
    code: 'MH',
    name: 'Maharashtra',
    rocNote: 'RoC Mumbai',
    status: 'confirmed',
    sourceNote: 'Corroborated by live CINs L17110MH1973PLC019786 and L99999MH1863PLC000002 (zaubacorp.com).',
    sourceUrl: 'https://www.zaubacorp.com',
    needsMcaVerification: true,
  },
  {
    code: 'ML',
    name: 'Meghalaya',
    rocNote: 'RoC Shillong',
    status: 'confirmed',
    sourceNote: 'Corroborated by live CIN U26942ML2003PLC007125 (mycorporateinfo.com).',
    sourceUrl: 'https://mycorporateinfo.com',
    needsMcaVerification: true,
  },
  {
    code: 'MN',
    name: 'Manipur',
    rocNote: 'RoC Shillong',
    status: 'documented',
    sourceNote: 'Standard state code listed in MCA-derived state-code references (ddvat.gov.in, cspratik.com).',
    sourceUrl: 'https://ddvat.gov.in',
    needsMcaVerification: true,
  },
  {
    code: 'MP',
    name: 'Madhya Pradesh',
    rocNote: 'RoC Gwalior',
    status: 'documented',
    sourceNote: 'Standard state code listed in MCA-derived state-code references (ddvat.gov.in, cspratik.com).',
    sourceUrl: 'https://ddvat.gov.in',
    needsMcaVerification: true,
  },
  {
    code: 'MZ',
    name: 'Mizoram',
    rocNote: 'RoC Shillong',
    status: 'confirmed',
    sourceNote: 'Corroborated by live CIN U74999MZ2017PTC013308 (thecompanycheck.com).',
    sourceUrl: 'https://www.thecompanycheck.com',
    needsMcaVerification: true,
  },
  {
    code: 'NL',
    name: 'Nagaland',
    rocNote: 'RoC Shillong',
    status: 'documented',
    sourceNote: 'Standard state code listed in MCA-derived state-code references (ddvat.gov.in, cspratik.com).',
    sourceUrl: 'https://ddvat.gov.in',
    needsMcaVerification: true,
  },
  {
    code: 'OD',
    name: 'Odisha',
    rocNote: 'RoC Cuttack',
    status: 'documented',
    sourceNote: 'Updated Odisha code documented alongside legacy OR (falconebiz.com, companysregistration.com).',
    sourceUrl: 'https://falconebiz.com',
    needsMcaVerification: true,
  },
  {
    code: 'OR',
    name: 'Odisha (Legacy: Orissa)',
    rocNote: 'RoC Cuttack',
    status: 'historical',
    currentEquivalent: 'OD',
    sourceNote: 'Legacy code retained on older Odisha incorporations prior to OD standardization (falconebiz.com).',
    sourceUrl: 'https://falconebiz.com',
    needsMcaVerification: true,
  },
  {
    code: 'PB',
    name: 'Punjab',
    rocNote: 'RoC Chandigarh',
    status: 'documented',
    sourceNote: 'Standard MCA state code for Punjab (PN is RoC Pune, Maharashtra).',
    sourceUrl: 'https://cspratik.com',
    needsMcaVerification: true,
  },
  {
    code: 'PN',
    name: 'Maharashtra',
    rocNote: 'RoC Pune',
    status: 'confirmed',
    sourceNote: 'Corroborated by live CINs U67190PN2021PTC206097 (zaubacorp.com) and U45209PN2019PTC185368 (tracxn.com).',
    sourceUrl: 'https://www.zaubacorp.com',
    needsMcaVerification: true,
  },
  {
    code: 'PY',
    name: 'Puducherry',
    status: 'documented',
    sourceNote: 'Standard UT code listed in MCA-derived state-code references (ddvat.gov.in).',
    sourceUrl: 'https://ddvat.gov.in',
    needsMcaVerification: true,
  },
  {
    code: 'RJ',
    name: 'Rajasthan',
    rocNote: 'RoC Jaipur',
    status: 'confirmed',
    sourceNote: 'Corroborated by live CIN U74999RJ1857PLC000649 (zaubacorp.com).',
    sourceUrl: 'https://www.zaubacorp.com',
    needsMcaVerification: true,
  },
  {
    code: 'SK',
    name: 'Sikkim',
    status: 'documented',
    sourceNote: 'Standard state code listed in MCA-derived state-code references (ddvat.gov.in).',
    sourceUrl: 'https://ddvat.gov.in',
    needsMcaVerification: true,
  },
  {
    code: 'TG',
    name: 'Telangana',
    rocNote: 'RoC Hyderabad',
    status: 'historical',
    currentEquivalent: 'TS',
    sourceNote: 'Legacy/alternate Telangana code documented alongside TS (companysregistration.com, falconebiz.com).',
    sourceUrl: 'https://companysregistration.com',
    needsMcaVerification: true,
  },
  {
    code: 'TN',
    name: 'Tamil Nadu',
    rocNote: 'RoC Chennai',
    status: 'documented',
    sourceNote: 'Standard MCA state code for Tamil Nadu (TZ is RoC Coimbatore).',
    sourceUrl: 'https://companysregistration.com',
    needsMcaVerification: true,
  },
  {
    code: 'TR',
    name: 'Tripura',
    rocNote: 'RoC Shillong',
    status: 'documented',
    sourceNote: 'Standard state code listed in MCA-derived state-code references (ddvat.gov.in).',
    sourceUrl: 'https://ddvat.gov.in',
    needsMcaVerification: true,
  },
  {
    code: 'TS',
    name: 'Telangana',
    rocNote: 'RoC Hyderabad',
    status: 'documented',
    sourceNote: 'Updated Telangana code documented alongside legacy TG (companysregistration.com, falconebiz.com).',
    sourceUrl: 'https://companysregistration.com',
    needsMcaVerification: true,
  },
  {
    code: 'TZ',
    name: 'Tamil Nadu',
    rocNote: 'RoC Coimbatore',
    status: 'confirmed',
    sourceNote: 'Corroborated by live CIN U74940TZ1999PTC009000 (zaubacorp.com).',
    sourceUrl: 'https://www.zaubacorp.com',
    needsMcaVerification: true,
  },
  {
    code: 'UP',
    name: 'Uttar Pradesh',
    rocNote: 'RoC Kanpur',
    status: 'documented',
    sourceNote: 'Standard state code listed in MCA-derived state-code references (ddvat.gov.in, cspratik.com).',
    sourceUrl: 'https://ddvat.gov.in',
    needsMcaVerification: true,
  },
  {
    code: 'UR',
    name: 'Uttarakhand (Legacy)',
    rocNote: 'RoC Uttarakhand',
    status: 'historical',
    currentEquivalent: 'UT',
    sourceNote: 'Legacy code retained on older Uttarakhand incorporations prior to UT standardization (falconebiz.com).',
    sourceUrl: 'https://falconebiz.com',
    needsMcaVerification: true,
  },
  {
    code: 'UT',
    name: 'Uttarakhand',
    rocNote: 'RoC Uttarakhand',
    status: 'documented',
    sourceNote: 'Updated Uttarakhand code documented alongside legacy UR (falconebiz.com, companysregistration.com).',
    sourceUrl: 'https://falconebiz.com',
    needsMcaVerification: true,
  },
  {
    code: 'WB',
    name: 'West Bengal',
    rocNote: 'RoC Kolkata',
    status: 'documented',
    sourceNote: 'Standard state code listed in MCA-derived state-code references (ddvat.gov.in, cspratik.com).',
    sourceUrl: 'https://ddvat.gov.in',
    needsMcaVerification: true,
  },
];

export const STATE_CODES: ReadonlyMap<string, StateCodeEntry> = new Map(
  STATE_CODE_ENTRIES.map((entry) => [entry.code, entry]),
);

/**
 * Helpful correction hints for commonly confused non-CIN state abbreviations.
 * These are NOT treated as valid codes in STATE_CODES.
 */
export const STATE_CODE_HINTS: ReadonlyMap<string, CodeHint> = new Map([
  [
    'CG',
    {
      suggestedCode: 'CT',
      reason: 'CG is commonly used for GST/ISO/vehicle plates; Chhattisgarh uses CT in MCA CINs.',
    },
  ],
  [
    'BH',
    {
      suggestedCode: 'BR',
      reason: 'Bihar uses BR in MCA CINs (BH is associated with Bharat-series vehicle plates).',
    },
  ],
  [
    'ME',
    {
      suggestedCode: 'ML',
      reason: 'Meghalaya uses ML in MCA CINs.',
    },
  ],
  [
    'MI',
    {
      suggestedCode: 'MZ',
      reason: 'Mizoram uses MZ in MCA CINs.',
    },
  ],
  [
    'UK',
    {
      suggestedCode: 'UT',
      reason: 'Uttarakhand uses UT (or legacy UR) in MCA CINs, not UK.',
    },
  ],
]);

/**
 * CIN company type / classification codes (characters 13–15, 1-based).
 *
 * All entries remain flagged `needsMcaVerification: true` until cross-checked
 * against an official `data.gov.in` Company Master Data CSV dump:
 * - `confirmed`: Core MCA codes corroborated across live CINs and corporate-law references.
 * - `documented`: Rare/legacy codes consistently cited in secondary references without a
 *   directly retrieved live CIN record here; accepted with an informational note to verify on MCA.
 *
 * Uncorroborated codes mentioned sporadically (e.g., GAC, NDH, PLN) are intentionally excluded.
 */
const COMPANY_TYPE_ENTRIES: readonly CompanyTypeEntry[] = [
  {
    code: 'PTC',
    label: 'Private Limited Company',
    status: 'confirmed',
    sourceNote: 'Core MCA company class; corroborated by live CIN U74900DL2015PTC282029 (cspratik.com).',
    sourceUrl: 'https://cspratik.com',
    needsMcaVerification: true,
  },
  {
    code: 'PLC',
    label: 'Public Limited Company',
    status: 'confirmed',
    sourceNote: 'Core MCA company class; corroborated by live CIN L17110MH1973PLC019786 (zaubacorp.com).',
    sourceUrl: 'https://www.zaubacorp.com',
    needsMcaVerification: true,
  },
  {
    code: 'OPC',
    label: 'One Person Company',
    status: 'confirmed',
    sourceNote: 'MCA class introduced under the Companies Act, 2013 (effective 2014; incorpx.io).',
    sourceUrl: 'https://incorpx.io',
    needsMcaVerification: true,
  },
  {
    code: 'NPL',
    label: 'Not-for-Profit Company (Section 8)',
    status: 'confirmed',
    sourceNote: 'Core MCA class for licensed Section 8 non-profit companies (taxguru.in, incorpx.io).',
    sourceUrl: 'https://taxguru.in',
    needsMcaVerification: true,
  },
  {
    code: 'FTC',
    label: 'Subsidiary of a Foreign Company',
    status: 'confirmed',
    sourceNote: 'Core MCA class for Indian subsidiaries of foreign bodies corporate (taxguru.in).',
    sourceUrl: 'https://taxguru.in',
    needsMcaVerification: true,
  },
  {
    code: 'GOI',
    label: 'Government of India Company',
    status: 'confirmed',
    sourceNote: 'Core MCA class for Central Government-owned companies (taxguru.in, razorpay.com).',
    sourceUrl: 'https://taxguru.in',
    needsMcaVerification: true,
  },
  {
    code: 'SGC',
    label: 'State Government Company',
    status: 'confirmed',
    sourceNote: 'Core MCA class for State Government-owned companies (taxguru.in, razorpay.com).',
    sourceUrl: 'https://taxguru.in',
    needsMcaVerification: true,
  },
  {
    code: 'FLC',
    label: 'Financial Lease Company (Public)',
    status: 'documented',
    sourceNote: 'Rare/legacy code cited in secondary references (taxguru.in, razorpay.com); verify on MCA.',
    sourceUrl: 'https://razorpay.com',
    needsMcaVerification: true,
  },
  {
    code: 'GAP',
    label: 'General Association (Public)',
    status: 'documented',
    sourceNote: 'Rare/legacy guarantee-association code cited in secondary references (taxguru.in, razorpay.com); verify on MCA.',
    sourceUrl: 'https://taxguru.in',
    needsMcaVerification: true,
  },
  {
    code: 'GAT',
    label: 'General Association (Private)',
    status: 'documented',
    sourceNote: 'Rare/legacy guarantee-association code cited in secondary references (taxguru.in, razorpay.com); verify on MCA.',
    sourceUrl: 'https://taxguru.in',
    needsMcaVerification: true,
  },
  {
    code: 'ULL',
    label: 'Public Company with Unlimited Liability',
    status: 'documented',
    sourceNote: 'Rare code cited in secondary references (taxguru.in, capreetiaggarwal.com); verify on MCA.',
    sourceUrl: 'https://taxguru.in',
    needsMcaVerification: true,
  },
  {
    code: 'ULT',
    label: 'Private Company with Unlimited Liability',
    status: 'documented',
    sourceNote: 'Rare code cited in secondary references (taxguru.in, capreetiaggarwal.com); verify on MCA.',
    sourceUrl: 'https://taxguru.in',
    needsMcaVerification: true,
  },
];

export const COMPANY_TYPES: ReadonlyMap<string, CompanyTypeEntry> = new Map(
  COMPANY_TYPE_ENTRIES.map((entry) => [entry.code, entry]),
);

export const LISTING_STATUS_LABELS: Readonly<Record<'L' | 'U', string>> = {
  L: 'Listed',
  U: 'Unlisted',
};
