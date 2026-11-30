/**
 * HRGMS — Harga Emas Malaysia System
 * Modul rujukan harga marhun emas & perbandingan Ar-Rahnu Malaysia.
 *
 * Sumber data rujukan: https://www.hargaemas.my/ar-rahnu
 * Data harga disimpan di dalam repositori (seed data) kerana dasar CSP
 * aplikasi menghalang panggilan API pihak ketiga secara langsung
 * (lihat `connect-src` dalam vite.config.ts). Nilai boleh dikemas kini
 * oleh pengguna melalui antara muka HRGMS.
 *
 * Nota Shariah: kadar upah simpan dikira sebagai sewa penyimpanan marhun
 * (nilai marhun ÷ 100 × kadar × bulan) dan TIDAK sekali-kali sebagai
 * peratusan daripada jumlah pembiayaan/hutang.
 */

import { roundMoney } from '../../lib/money';

// ---------------------------------------------------------------------------
// Pemalar
// ---------------------------------------------------------------------------

export const HRGMS_AUDIT_RECORD_TYPE = 'hrgms_institution';
export const HRGMS_SOURCE_URL_BASE = 'https://www.hargaemas.my/ar-rahnu';
export const HRGMS_MAX_MARGIN_PERCENT = 80;
export const HRGMS_MIN_MARGIN_PERCENT = 1;
export const HRGMS_MAX_UJRAH_RATE = 5;
export const HRGMS_MIN_UJRAH_RATE = 0;
export const HRGMS_MIN_TERM_MONTHS = 1;
export const HRGMS_MAX_TERM_MONTHS = 36;
export const HRGMS_MAX_WEIGHT_GRAMS = 100000;

export type HrgmsPurity = '999' | '950' | '916' | '875' | '835' | '750';
export type HrgmsTierKey = 'tier1' | 'tier2' | 'tier3';

export type HrgmsPurityOption = {
  key: HrgmsPurity;
  label: string;
  shortLabel: string;
  karat: string;
  fineness: number;
};

export const HRGMS_PURITY_OPTIONS: HrgmsPurityOption[] = [
  { key: '999', label: '999 (24K)', shortLabel: '999', karat: '24K', fineness: 0.999 },
  { key: '950', label: '950 (23K)', shortLabel: '950', karat: '23K', fineness: 0.95 },
  { key: '916', label: '916 (22K)', shortLabel: '916', karat: '22K', fineness: 0.916 },
  { key: '875', label: '875 (21K)', shortLabel: '875', karat: '21K', fineness: 0.875 },
  { key: '835', label: '835 (20K)', shortLabel: '835', karat: '20K', fineness: 0.835 },
  { key: '750', label: '750 (18K)', shortLabel: '750', karat: '18K', fineness: 0.75 }
];

export const HRGMS_PURITIES: HrgmsPurity[] = HRGMS_PURITY_OPTIONS.map(option => option.key);
export const HRGMS_DEFAULT_PURITY: HrgmsPurity = '916';
export const HRGMS_DEFAULT_TIER: HrgmsTierKey = 'tier1';
export const HRGMS_DEFAULT_TERM_MONTHS = 6;
export const HRGMS_DEFAULT_WEIGHT_GRAMS = 10;

export const HRGMS_TIER_OPTIONS: { key: HrgmsTierKey; label: string; description: string }[] = [
  { key: 'tier1', label: 'Tier 1 (Asas)', description: 'Pakej asas untuk pelanggan baharu atau nilai marhun rendah.' },
  { key: 'tier2', label: 'Tier 2 (Lanjutan)', description: 'Pakej lanjutan untuk pelanggan lama atau nilai marhun tinggi.' },
  { key: 'tier3', label: 'Tier 3 (Premium)', description: 'Pakej premium untuk nilai marhun besar atau pelanggan korporat.' }
];

// ---------------------------------------------------------------------------
// Jenis data
// ---------------------------------------------------------------------------

export type HrgmsLoanLimits = {
  tier1: string;
  tier2: string;
  tier3: string;
  individual: string;
  company: string;
};

export type HrgmsUjrahRates = Record<HrgmsTierKey, number>;
export type HrgmsMarginRates = Record<HrgmsTierKey, number>;
export type HrgmsTermMonths = Record<HrgmsTierKey, number>;

export type HrgmsAdditionalInfo = {
  membershipRequired: boolean;
  acceptsEmbellished: boolean;
  acceptsBullion: boolean;
  malaysianCitizenOnly: boolean;
};

export type HrgmsInstitution = {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  category: string;
  operator: string;
  state: string;
  /** Harga marhun dalam RM per gram bagi setiap ketulenan. Ketiadaan = tidak ditawarkan / tiada data. */
  prices: Partial<Record<HrgmsPurity, number>>;
  margins: HrgmsMarginRates;
  terms: HrgmsTermMonths;
  ujrahRates: HrgmsUjrahRates;
  loanLimits: HrgmsLoanLimits;
  additionalInfo: HrgmsAdditionalInfo;
  notes: string[];
  branchUrl: string;
  officialUrl: string;
  priceUpdatedAt: string;
  tierDataVerified: boolean;
  deletedAt?: string;
  recordType?: string;
  lastAction?: 'CREATE' | 'UPDATE' | 'DELETE';
  createdBy?: { id: string; name: string; email: string };
  createdAt?: string;
  updatedBy?: { id: string; name: string; email: string };
  updatedAt?: string;
  deletedBy?: { id: string; name: string; email: string };
};

export type HrgmsReferenceInstitution = {
  id: string;
  name: string;
  category: string;
  operator: string;
  note: string;
};

export type HrgmsSettings = {
  priceUpdatedAt: string;
  sourceUrl: string;
  defaultPurity: HrgmsPurity;
  defaultTier: HrgmsTierKey;
  defaultWeightGrams: number;
};

export type HrgmsPricePoint = {
  institutionId: string;
  institutionName: string;
  shortName: string;
  price: number;
};

export type HrgmsPriceSummary = {
  purity: HrgmsPurity;
  highest: HrgmsPricePoint | null;
  lowest: HrgmsPricePoint | null;
  average: number;
  count: number;
};

export type HrgmsTierEstimate = {
  tier: HrgmsTierKey;
  tierLabel: string;
  marginPercent: number;
  termMonths: number;
  ujrahRatePerHundred: number;
};

export type HrgmsLoanEstimate = {
  institutionId: string;
  institutionName: string;
  purity: HrgmsPurity;
  purityLabel: string;
  weightGrams: number;
  tier: HrgmsTierKey;
  tierLabel: string;
  pricePerGram: number;
  marhunValue: number;
  marginPercent: number;
  financing: number;
  ujrahRatePerHundred: number;
  termMonths: number;
  ujrah: number;
  totalPayable: number;
  effectiveMonthlyUjrah: number;
  ltvPercent: number;
  available: boolean;
  message: string;
};

export type HrgmsComparisonItem = {
  id: string;
  label: string;
  purity: HrgmsPurity;
  weightGrams: number;
};

export type HrgmsComparisonRow = {
  rank: number;
  institutionId: string;
  institutionName: string;
  shortName: string;
  category: string;
  marhunValue: number;
  financing: number;
  ujrah: number;
  totalPayable: number;
  marginPercent: number;
  termMonths: number;
  ujrahRatePerHundred: number;
  differenceVsBest: number;
  isComplete: boolean;
};

export type HrgmsComparisonSummary = {
  itemCount: number;
  totalWeightGrams: number;
  totalMarhunValue: number;
  institutionCount: number;
  bestFinancing: number;
  rows: HrgmsComparisonRow[];
};

export type HrgmsFilterOptions = {
  search: string;
  category: string;
  state: string;
  purity: HrgmsPurity;
  onlyWithPrice: boolean;
};

// ---------------------------------------------------------------------------
// Lalai
// ---------------------------------------------------------------------------

const HRGMS_FALLBACK_MARGINS: HrgmsMarginRates = { tier1: 65, tier2: 80, tier3: 80 };
const HRGMS_FALLBACK_TERMS: HrgmsTermMonths = { tier1: 6, tier2: 9, tier3: 9 };
const HRGMS_FALLBACK_UJRAH: HrgmsUjrahRates = { tier1: 0.75, tier2: 0.75, tier3: 0.75 };

export const HRGMS_DEFAULT_SETTINGS: HrgmsSettings = {
  priceUpdatedAt: '2025-06-01T00:00:00.000Z',
  sourceUrl: HRGMS_SOURCE_URL_BASE,
  defaultPurity: HRGMS_DEFAULT_PURITY,
  defaultTier: HRGMS_DEFAULT_TIER,
  defaultWeightGrams: HRGMS_DEFAULT_WEIGHT_GRAMS
};

const buildLoanLimits = (
  tier1: string,
  tier2 = '',
  tier3 = '',
  individual = '',
  company = ''
): HrgmsLoanLimits => ({ tier1, tier2, tier3, individual, company });

const buildAdditionalInfo = (
  membershipRequired: boolean,
  acceptsEmbellished: boolean,
  acceptsBullion: boolean,
  malaysianCitizenOnly: boolean
): HrgmsAdditionalInfo => ({ membershipRequired, acceptsEmbellished, acceptsBullion, malaysianCitizenOnly });

// ---------------------------------------------------------------------------
// Set data rujukan (15 institusi berharga) — sumber: jadual direktori hargaemas.my
// ---------------------------------------------------------------------------

export const HRGMS_SEED_INSTITUTIONS: HrgmsInstitution[] = [
  {
    id: 'hrgms-xchange',
    slug: 'ar-rahnu-xchange',
    name: "Ar-Rahnu X'Change",
    shortName: "X'Change",
    category: 'Syarikat Swasta',
    operator: "Ar-Rahnu X'Change Sdn Bhd",
    state: 'Kebangsaan',
    prices: { '999': 543.81, '950': 516.62, '916': 498.49, '875': 475.84, '835': 453.18, '750': 407.86 },
    margins: { tier1: 65, tier2: 80, tier3: 80 },
    terms: { tier1: 6, tier2: 9, tier3: 9 },
    ujrahRates: { tier1: 0.7, tier2: 0.8, tier3: 0.8 },
    loanLimits: buildLoanLimits(
      'RM10,000 sehari sehingga RM50,000 setiap transaksi (asas)',
      'RM50,000 setiap transaksi',
      'RM100,000 sehari (pakej Az-Zahab)',
      'RM50,000',
      'RM100,000'
    ),
    additionalInfo: buildAdditionalInfo(false, true, true, true),
    notes: [
      'Kadar upah simpan berbeza untuk pelanggan baharu (RM0.65–RM0.75) dan pelanggan lama (RM0.75–RM0.85) bagi setiap RM100 nilai marhun sebulan.',
      'Tempoh 9 bulan termasuk satu pembaharuan.'
    ],
    branchUrl: 'https://arrahnuxchange.com.my/web/rangkaian/',
    officialUrl: 'https://arrahnuxchange.com.my',
    priceUpdatedAt: '2025-06-01T00:00:00.000Z',
    tierDataVerified: true
  },
  {
    id: 'hrgms-yapeim',
    slug: 'ar-rahnu-yapeim',
    name: 'Ar-Rahnu YaPEIM',
    shortName: 'YaPEIM',
    category: 'Yayasan',
    operator: 'Yayasan Pembangunan Ekonomi Islam Malaysia (YaPEIM)',
    state: 'Kebangsaan',
    prices: { '999': 523, '950': 497, '916': 479, '875': 458, '835': 437, '750': 393 },
    margins: { tier1: 70, tier2: 80, tier3: 80 },
    terms: { tier1: 6, tier2: 10, tier3: 10 },
    ujrahRates: { tier1: 0.9, tier2: 1, tier3: 1 },
    loanLimits: buildLoanLimits(
      'RM25,000 (pakej Prestij)',
      'RM75,000 (agregat Prestij)',
      'RM75,000 (transaksi bisnes)',
      'RM150,000 (agregat bisnes)',
      'RM150,000'
    ),
    additionalInfo: buildAdditionalInfo(true, true, false, false),
    notes: ['Keahlian diperlukan: bayaran sekali seumur hidup RM10.', 'Jongkong dan syiling emas tidak diterima.'],
    branchUrl: 'https://www.arrahnuyapeim.net/senarai-cawangan',
    officialUrl: 'https://www.arrahnuyapeim.net',
    priceUpdatedAt: '2025-06-01T00:00:00.000Z',
    tierDataVerified: true
  },
  {
    id: 'hrgms-agrobank',
    slug: 'ar-rahnu-agrobank',
    name: 'Ar-Rahnu Agrobank',
    shortName: 'Agrobank',
    category: 'Bank',
    operator: 'Bank Pertanian Malaysia Berhad (Agrobank)',
    state: 'Kebangsaan',
    prices: { '999': 622.79, '950': 592.24, '916': 571.04, '875': 545.48, '835': 520.55, '750': 467.56 },
    margins: { tier1: 60, tier2: 80, tier3: 80 },
    terms: { tier1: 6, tier2: 36, tier3: 36 },
    ujrahRates: { tier1: 0.55, tier2: 0.65, tier3: 0.8 },
    loanLimits: buildLoanLimits(
      'RM100 – RM2,000',
      'RM2,001 – RM5,000',
      'RM5,001 – RM300,000',
      'RM300,000',
      'RM300,000'
    ),
    additionalInfo: buildAdditionalInfo(false, true, true, false),
    notes: ['Kadar upah simpan berbeza mengikut julat nilai pinjaman.', 'Tempoh sehingga 36 bulan ditawarkan untuk pakej lanjutan.'],
    branchUrl: 'https://www.agrobank.com.my/product/ar-rahnu/',
    officialUrl: 'https://www.agrobank.com.my',
    priceUpdatedAt: '2025-06-01T00:00:00.000Z',
    tierDataVerified: true
  },
  {
    id: 'hrgms-pos',
    slug: 'ar-rahnu-pos',
    name: 'Ar-Rahnu Pos',
    shortName: 'Pos',
    category: 'Syarikat Swasta',
    operator: 'Pos Malaysia Berhad',
    state: 'Kebangsaan',
    prices: { '999': 532.72, '950': 506.32, '916': 479.44, '875': 463.32, '835': 442.3, '750': 399.78 },
    margins: { tier1: 75, tier2: 75, tier3: 75 },
    terms: { tier1: 6, tier2: 9, tier3: 9 },
    ujrahRates: { tier1: 0.75, tier2: 0.75, tier3: 0.75 },
    loanLimits: buildLoanLimits('RM250,000 setiap individu', 'RM250,000', 'RM250,000', 'RM250,000', 'RM250,000'),
    additionalInfo: buildAdditionalInfo(false, true, true, true),
    notes: ['Margin tunggal sehingga 75% digunakan untuk semua julat pinjaman.'],
    branchUrl: 'https://posarrahnu-etrade.com.my/online/',
    officialUrl: 'https://posarrahnu-etrade.com.my',
    priceUpdatedAt: '2025-06-01T00:00:00.000Z',
    tierDataVerified: true
  },
  {
    id: 'hrgms-bank-muamalat',
    slug: 'ar-rahnu-bank-muamalat',
    name: 'Ar-Rahnu Bank Muamalat',
    shortName: 'Muamalat',
    category: 'Bank',
    operator: 'Bank Muamalat Malaysia Berhad',
    state: 'Kebangsaan',
    prices: { '999': 537.67, '950': 511.3, '916': 493, '875': 470.93, '835': 449.4, '750': 403.66 },
    margins: { tier1: 80, tier2: 80, tier3: 80 },
    terms: { tier1: 6, tier2: 18, tier3: 18 },
    ujrahRates: { tier1: 0.75, tier2: 0.75, tier3: 0.75 },
    loanLimits: buildLoanLimits('RM500,000 setiap pelanggan', 'RM500,000', 'RM500,000', 'RM500,000', 'RM500,000'),
    additionalInfo: buildAdditionalInfo(false, false, true, false),
    notes: ['Barangan emas bertatahkan batu permata tidak diterima.', 'Akaun Tawarruq diperlukan sebelum transaksi Ar-Rahnu.'],
    branchUrl: 'https://www.muamalat.com.my/personal-banking/financing/ar-rahnu-islamic-pawn-broking-tawarruq/',
    officialUrl: 'https://www.muamalat.com.my',
    priceUpdatedAt: '2025-06-01T00:00:00.000Z',
    tierDataVerified: true
  },
  {
    id: 'hrgms-kelantan',
    slug: 'ar-rahn-kelantan',
    name: 'Ar-Rahn Kelantan',
    shortName: 'Kelantan',
    category: 'Agensi Negeri',
    operator: 'Perbadanan Menteri Besar Kelantan',
    state: 'Kelantan',
    prices: { '999': 510.66, '950': 485.13, '916': 467.76, '875': 459.59, '835': 426.4, '750': 383 },
    margins: { tier1: 70, tier2: 70, tier3: 70 },
    terms: { tier1: 6, tier2: 9, tier3: 9 },
    ujrahRates: { tier1: 0.75, tier2: 0.75, tier3: 0.75 },
    loanLimits: buildLoanLimits('RM20,000 – RM30,000 setiap transaksi', '', '', 'RM30,000', ''),
    additionalInfo: buildAdditionalInfo(false, true, true, true),
    notes: ['Kadar dan tempoh ditentukan oleh pejabat cawangan negeri.'],
    branchUrl: 'http://arrahn.com.my/',
    officialUrl: 'http://arrahn.com.my/',
    priceUpdatedAt: '2025-06-01T00:00:00.000Z',
    tierDataVerified: true
  },
  {
    id: 'hrgms-msgold',
    slug: 'ar-rahnu-msgold',
    name: 'Kedai Pajak Gadai (MSGOLD)',
    shortName: 'MSGOLD',
    category: 'Kedai Pajak Gadai',
    operator: 'MS Gold',
    state: 'Kebangsaan',
    prices: { '999': 615, '916': 565, '835': 509, '750': 482 },
    margins: { ...HRGMS_FALLBACK_MARGINS },
    terms: { ...HRGMS_FALLBACK_TERMS },
    ujrahRates: { ...HRGMS_FALLBACK_UJRAH },
    loanLimits: buildLoanLimits('Tertakluk kepada penilaian cawangan', '', '', '', ''),
    additionalInfo: buildAdditionalInfo(false, true, true, false),
    notes: [
      'Tiada halaman butiran rasmi diterbitkan; data margin, tempoh dan upah menggunakan nilai lalai industri.',
      'Kedai pajak gadai berlesen di bawah Akta Pemegang Pajak Gadai 1972.'
    ],
    branchUrl: 'http://www.nccc.org.my/v2/index.php/pajak-gadai',
    officialUrl: 'http://www.nccc.org.my/v2/index.php/pajak-gadai',
    priceUpdatedAt: '2025-06-01T00:00:00.000Z',
    tierDataVerified: false
  },
  {
    id: 'hrgms-tekun',
    slug: 'ar-rahnu-tekun',
    name: 'Ar-Rahnu Tekun',
    shortName: 'Tekun',
    category: 'Agensi Kerajaan',
    operator: 'Tekun Nasional',
    state: 'Kebangsaan',
    prices: { '999': 505.33, '950': 480.06, '916': 463.22, '875': 442.16, '835': 421.1, '750': 378.99 },
    margins: { ...HRGMS_FALLBACK_MARGINS },
    terms: { ...HRGMS_FALLBACK_TERMS },
    ujrahRates: { ...HRGMS_FALLBACK_UJRAH },
    loanLimits: buildLoanLimits('Tertakluk kepada kelulusan cawangan', '', '', '', ''),
    additionalInfo: buildAdditionalInfo(false, true, true, true),
    notes: ['Tiada halaman butiran rasmi diterbitkan; data margin, tempoh dan upah menggunakan nilai lalai industri.'],
    branchUrl: 'https://www.tekun.gov.my/ms/ar-rahnu-tekun/',
    officialUrl: 'https://www.tekun.gov.my',
    priceUpdatedAt: '2025-06-01T00:00:00.000Z',
    tierDataVerified: false
  },
  {
    id: 'hrgms-cahaya',
    slug: 'ar-rahnu-cahaya',
    name: 'Ar-Rahnu Cahaya',
    shortName: 'Cahaya',
    category: 'Syarikat Swasta',
    operator: 'Ar-Rahnu Cahaya',
    state: 'Kebangsaan',
    prices: { '999': 549, '916': 502, '835': 365, '750': 320 },
    margins: { tier1: 80, tier2: 80, tier3: 80 },
    terms: { tier1: 6, tier2: 12, tier3: 12 },
    ujrahRates: { tier1: 1.25, tier2: 1.25, tier3: 1.25 },
    loanLimits: buildLoanLimits('Tidak dinyatakan secara rasmi', '', '', '', ''),
    additionalInfo: buildAdditionalInfo(false, true, true, false),
    notes: [
      'Harga bagi ketulenan 950 dan 875 tidak diterbitkan oleh pihak institusi.',
      'Had pinjaman maksimum tidak dinyatakan secara rasmi.',
      'Tempoh boleh diperbaharui setiap bulan.'
    ],
    branchUrl: 'https://arcahaya.com/lokasi-cawangan/',
    officialUrl: 'https://arcahaya.com',
    priceUpdatedAt: '2025-06-01T00:00:00.000Z',
    tierDataVerified: true
  },
  {
    id: 'hrgms-kopetro',
    slug: 'ar-rahnu-kopetro',
    name: 'Ar-Rahnu Kita (KOPETRO)',
    shortName: 'KOPETRO',
    category: 'Koperasi',
    operator: 'Koperasi Profesional Malaysia Berhad',
    state: 'Kebangsaan',
    prices: { '999': 524.36, '950': 498.14, '916': 480.31, '875': 471.92, '835': 437.84, '750': 393.27 },
    margins: { ...HRGMS_FALLBACK_MARGINS },
    terms: { ...HRGMS_FALLBACK_TERMS },
    ujrahRates: { ...HRGMS_FALLBACK_UJRAH },
    loanLimits: buildLoanLimits('Tertakluk kepada keahlian koperasi', '', '', '', ''),
    additionalInfo: buildAdditionalInfo(true, true, true, true),
    notes: ['Tiada halaman butiran rasmi diterbitkan; data margin, tempoh dan upah menggunakan nilai lalai industri.'],
    branchUrl: 'https://www.arrahnukita.com.my/contact/',
    officialUrl: 'https://www.arrahnukita.com.my',
    priceUpdatedAt: '2025-06-01T00:00:00.000Z',
    tierDataVerified: false
  },
  {
    id: 'hrgms-maidam',
    slug: 'ar-rahnu-maidam',
    name: 'Ar-Rahnu MAIDAM',
    shortName: 'MAIDAM',
    category: 'Agensi Negeri',
    operator: 'Majlis Agama Islam dan Adat Melayu Terengganu (MAIDAM)',
    state: 'Terengganu',
    prices: { '999': 543.81, '950': 516.62, '916': 498.51, '875': 475.83, '835': 454.08, '750': 407.86 },
    margins: { tier1: 80, tier2: 80, tier3: 80 },
    terms: { tier1: 12, tier2: 12, tier3: 12 },
    ujrahRates: { tier1: 1, tier2: 1, tier3: 1 },
    loanLimits: buildLoanLimits(
      'RM30,000 (pakej standard)',
      'RM30,000 (pakej standard)',
      'RM100,000 (pakej eksklusif)',
      'RM100,000',
      'RM100,000'
    ),
    additionalInfo: buildAdditionalInfo(false, true, true, true),
    notes: ['Tempoh pembiayaan tetap 12 bulan untuk semua pakej.'],
    branchUrl: 'https://maidamproperty.com/web/?page=arrahnu',
    officialUrl: 'https://maidamproperty.com',
    priceUpdatedAt: '2025-06-01T00:00:00.000Z',
    tierDataVerified: true
  },
  {
    id: 'hrgms-sahabat',
    slug: 'ar-rahnu-sahabat',
    name: 'Sahabat Ar-Rahnu',
    shortName: 'Sahabat',
    category: 'Koperasi',
    operator: 'Koperasi Sahabat',
    state: 'Kebangsaan',
    prices: { '999': 503.69, '950': 478.51, '916': 461.38, '835': 420.58, '750': 377.77 },
    margins: { tier1: 65, tier2: 80, tier3: 80 },
    terms: { tier1: 6, tier2: 12, tier3: 12 },
    ujrahRates: { tier1: 0.7, tier2: 0.8, tier3: 0.8 },
    loanLimits: buildLoanLimits('RM50,000 (bukan ahli)', 'RM100,000 (ahli)', 'RM150,000 (ahli)', 'RM150,000', 'RM150,000'),
    additionalInfo: buildAdditionalInfo(true, true, true, true),
    notes: ['Keahlian koperasi diperlukan untuk had pinjaman maksimum.', 'Harga ketulenan 875 tidak diterbitkan.'],
    branchUrl: 'https://www.sahabatarrahnu.com.my',
    officialUrl: 'https://www.sahabatarrahnu.com.my',
    priceUpdatedAt: '2025-06-01T00:00:00.000Z',
    tierDataVerified: true
  },
  {
    id: 'hrgms-tentera',
    slug: 'ar-rahnu-tentera',
    name: 'Ar-Rahnu KT (Raees)',
    shortName: 'KT Raees',
    category: 'Koperasi',
    operator: 'Koperasi Tentera (Raees)',
    state: 'Kebangsaan',
    prices: { '999': 547.32, '950': 519.96, '916': 501.71, '875': 478.91, '835': 456.1, '750': 410.49 },
    margins: { ...HRGMS_FALLBACK_MARGINS },
    terms: { ...HRGMS_FALLBACK_TERMS },
    ujrahRates: { ...HRGMS_FALLBACK_UJRAH },
    loanLimits: buildLoanLimits('Tertakluk kepada keahlian Koperasi Tentera', '', '', '', ''),
    additionalInfo: buildAdditionalInfo(true, true, true, true),
    notes: ['Tiada halaman butiran rasmi diterbitkan; data margin, tempoh dan upah menggunakan nilai lalai industri.'],
    branchUrl: 'https://www.raees.com.my',
    officialUrl: 'https://www.raees.com.my',
    priceUpdatedAt: '2025-06-01T00:00:00.000Z',
    tierDataVerified: false
  },
  {
    id: 'hrgms-emas-kskmas',
    slug: 'ar-rahnu-emas-kskmas',
    name: 'Ar-Rahnu Emas (KSKMAS)',
    shortName: 'KSKMAS',
    category: 'Koperasi',
    operator: 'Koperasi Kakitangan Kerajaan Malaysia Berhad',
    state: 'Kebangsaan',
    prices: { '999': 513, '950': 487.35, '916': 469.91, '875': 461.7, '835': 428.36, '750': 384.75 },
    margins: { tier1: 70, tier2: 70, tier3: 70 },
    terms: { tier1: 6, tier2: 10, tier3: 10 },
    ujrahRates: { tier1: 0.7, tier2: 0.7, tier3: 0.7 },
    loanLimits: buildLoanLimits('RM20,000 sehari; RM50,000 jumlah', 'RM50,000 jumlah', 'RM50,000 jumlah', 'RM50,000', ''),
    additionalInfo: buildAdditionalInfo(false, false, false, true),
    notes: [
      'Barangan bertatahkan batu permata dan jongkong/syiling emas tidak diterima.',
      'Tempoh 10 bulan dicapai melalui 6 bulan asal + 4 bulan pembaharuan.'
    ],
    branchUrl: 'https://arrahnuemas.my',
    officialUrl: 'https://arrahnuemas.my',
    priceUpdatedAt: '2025-06-01T00:00:00.000Z',
    tierDataVerified: true
  },
  {
    id: 'hrgms-koputra',
    slug: 'ar-rahnu-koputra',
    name: 'Ar-Rahnu Koputra',
    shortName: 'Koputra',
    category: 'Koperasi',
    operator: 'Koperasi Putrajaya Berhad',
    state: 'Kebangsaan',
    prices: { '999': 613.1, '950': 582.45, '916': 561.6, '875': 536.46, '835': 511.94, '750': 459.83 },
    margins: { ...HRGMS_FALLBACK_MARGINS },
    terms: { ...HRGMS_FALLBACK_TERMS },
    ujrahRates: { ...HRGMS_FALLBACK_UJRAH },
    loanLimits: buildLoanLimits('Tertakluk kepada keahlian koperasi', '', '', '', ''),
    additionalInfo: buildAdditionalInfo(true, true, true, true),
    notes: ['Tiada halaman butiran rasmi diterbitkan; data margin, tempoh dan upah menggunakan nilai lalai industri.'],
    branchUrl: 'https://www.koputra.com.my',
    officialUrl: 'https://www.koputra.com.my',
    priceUpdatedAt: '2025-06-01T00:00:00.000Z',
    tierDataVerified: false
  }
];

/// Institusi rujukan sahaja (tiada harga diterbitkan) — diambil daripada senarai pemilih kalkulator hargaemas.my.
export const HRGMS_REFERENCE_INSTITUTIONS: HrgmsReferenceInstitution[] = [
  { id: 'ref-felda', name: 'Ar-Rahn Felda', category: 'Agensi Kerajaan', operator: 'Lembaga Kemajuan Tanah Persekutuan (FELDA)', note: 'Rujukan sahaja — tiada harga diterbitkan.' },
  { id: 'ref-bank-islam', name: 'Ar-Rahnu Bank Islam', category: 'Bank', operator: 'Bank Islam Malaysia Berhad', note: 'Rujukan sahaja — tiada harga diterbitkan.' },
  { id: 'ref-bank-rakyat', name: 'Bank Rakyat', category: 'Bank', operator: 'Bank Kerjasama Rakyat Malaysia Berhad', note: 'Rujukan sahaja — tiada harga diterbitkan.' },
  { id: 'ref-biro-gadaian', name: 'Biro Gadaian', category: 'Kedai Pajak Gadai', operator: 'Biro Gadaian', note: 'Rujukan sahaja — tiada harga diterbitkan.' },
  { id: 'ref-cimb-islamic', name: 'CIMB Islamic', category: 'Bank', operator: 'CIMB Islamic Bank Berhad', note: 'Rujukan sahaja — tiada harga diterbitkan.' },
  { id: 'ref-coopbank', name: 'Co-opbank Pertama', category: 'Bank', operator: 'Co-opbank Pertama Malaysia Berhad', note: 'Rujukan sahaja — tiada harga diterbitkan.' },
  { id: 'ref-express', name: 'Express', category: 'Kedai Pajak Gadai', operator: 'Express Pajak Gadai', note: 'Rujukan sahaja — tiada harga diterbitkan.' },
  { id: 'ref-koperasi-tentera', name: 'Koperasi Tentera (KT)', category: 'Koperasi', operator: 'Koperasi Tentera', note: 'Rujukan sahaja — tiada harga diterbitkan.' },
  { id: 'ref-koponas', name: 'KOPONAS', category: 'Koperasi', operator: 'Koperasi Polis Diraja Malaysia', note: 'Rujukan sahaja — tiada harga diterbitkan.' },
  { id: 'ref-kpdrm', name: 'Polis (KPDRM)', category: 'Koperasi', operator: 'Koperasi Polis Diraja Malaysia', note: 'Rujukan sahaja — tiada harga diterbitkan.' },
  { id: 'ref-public-gold', name: 'Public Gold', category: 'Dealer Emas', operator: 'Public Gold Marketing Sdn Bhd', note: 'Dealer emas — bukan skim Ar-Rahnu; rujukan harga sahaja.' },
  { id: 'ref-rhb-islamic', name: 'RHB Islamic', category: 'Bank', operator: 'RHB Islamic Bank Berhad', note: 'Rujukan sahaja — tiada harga diterbitkan.' },
  { id: 'ref-kobanas', name: 'KOBANAS', category: 'Koperasi', operator: 'Koperasi Bank Pertanian', note: 'Rujukan sahaja — tiada harga diterbitkan.' }
];

// ---------------------------------------------------------------------------
// Normalisasi
// ---------------------------------------------------------------------------

const toTrimmedString = (value: unknown, fallback = ''): string =>
  typeof value === 'string' ? value.trim() : fallback;

const toNumberOrZero = (value: unknown): number => {
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric) || numeric < 0) return 0;
  return roundMoney(numeric);
};

const toBoundedNumber = (value: unknown, min: number, max: number, fallback: number): number => {
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  if (numeric < min) return min;
  if (numeric > max) return max;
  return numeric;
};

export const normalizeHrgmsPurity = (value: unknown): HrgmsPurity => {
  const candidate = typeof value === 'string' ? value.trim() : '';
  return HRGMS_PURITIES.includes(candidate as HrgmsPurity) ? (candidate as HrgmsPurity) : HRGMS_DEFAULT_PURITY;
};

export const normalizeHrgmsTier = (value: unknown): HrgmsTierKey => {
  const candidate = typeof value === 'string' ? value.trim() : '';
  return HRGMS_TIER_OPTIONS.some(option => option.key === candidate)
    ? (candidate as HrgmsTierKey)
    : HRGMS_DEFAULT_TIER;
};

export const resolveHrgmsPurityOption = (value: unknown): HrgmsPurityOption =>
  HRGMS_PURITY_OPTIONS.find(option => option.key === normalizeHrgmsPurity(value)) || HRGMS_PURITY_OPTIONS[2];

export const getHrgmsPurityLabel = (value: unknown): string => resolveHrgmsPurityOption(value).label;

export const resolveHrgmsFineness = (value: unknown): number => resolveHrgmsPurityOption(value).fineness;

export const getHrgmsTierLabel = (value: unknown): string =>
  HRGMS_TIER_OPTIONS.find(option => option.key === normalizeHrgmsTier(value))?.label || 'Tier 1 (Asas)';

export const normalizeHrgmsPrices = (value: unknown): Partial<Record<HrgmsPurity, number>> => {
  const source = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const prices: Partial<Record<HrgmsPurity, number>> = {};
  HRGMS_PURITIES.forEach(purity => {
    const price = toNumberOrZero(source[purity]);
    if (price > 0) prices[purity] = price;
  });
  return prices;
};

const normalizeHrgmsTierRecord = (
  value: unknown,
  fallback: Record<HrgmsTierKey, number>,
  min: number,
  max: number,
  decimals: boolean
): Record<HrgmsTierKey, number> => {
  const source = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  return {
    tier1: toBoundedNumber(
      source.tier1,
      min,
      max,
      decimals ? roundMoney(fallback.tier1) : fallback.tier1
    ),
    tier2: toBoundedNumber(
      source.tier2,
      min,
      max,
      decimals ? roundMoney(fallback.tier2) : fallback.tier2
    ),
    tier3: toBoundedNumber(
      source.tier3,
      min,
      max,
      decimals ? roundMoney(fallback.tier3) : fallback.tier3
    )
  };
};

export const normalizeHrgmsInstitution = (value: unknown): HrgmsInstitution => {
  const source = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const name = toTrimmedString(source.name, 'Institusi Tanpa Nama');
  const slug = toTrimmedString(source.slug) || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return {
    id: toTrimmedString(source.id) || `hrgms-${slug || Date.now()}`,
    slug,
    name,
    shortName: toTrimmedString(source.shortName) || name,
    category: toTrimmedString(source.category) || 'Belum Dikategorikan',
    operator: toTrimmedString(source.operator),
    state: toTrimmedString(source.state) || 'Kebangsaan',
    prices: normalizeHrgmsPrices(source.prices),
    margins: normalizeHrgmsTierRecord(
      source.margins,
      HRGMS_FALLBACK_MARGINS,
      HRGMS_MIN_MARGIN_PERCENT,
      HRGMS_MAX_MARGIN_PERCENT,
      false
    ),
    terms: normalizeHrgmsTierRecord(
      source.terms,
      HRGMS_FALLBACK_TERMS,
      HRGMS_MIN_TERM_MONTHS,
      HRGMS_MAX_TERM_MONTHS,
      false
    ),
    ujrahRates: normalizeHrgmsTierRecord(
      source.ujrahRates,
      HRGMS_FALLBACK_UJRAH,
      HRGMS_MIN_UJRAH_RATE,
      HRGMS_MAX_UJRAH_RATE,
      true
    ),
    loanLimits: {
      tier1: toTrimmedString((source.loanLimits as Record<string, unknown>)?.tier1),
      tier2: toTrimmedString((source.loanLimits as Record<string, unknown>)?.tier2),
      tier3: toTrimmedString((source.loanLimits as Record<string, unknown>)?.tier3),
      individual: toTrimmedString((source.loanLimits as Record<string, unknown>)?.individual),
      company: toTrimmedString((source.loanLimits as Record<string, unknown>)?.company)
    },
    additionalInfo: {
      membershipRequired: Boolean((source.additionalInfo as Record<string, unknown>)?.membershipRequired),
      acceptsEmbellished: Boolean((source.additionalInfo as Record<string, unknown>)?.acceptsEmbellished),
      acceptsBullion: Boolean((source.additionalInfo as Record<string, unknown>)?.acceptsBullion),
      malaysianCitizenOnly: Boolean((source.additionalInfo as Record<string, unknown>)?.malaysianCitizenOnly)
    },
    notes: Array.isArray(source.notes)
      ? source.notes.map(note => toTrimmedString(note)).filter(Boolean)
      : [],
    branchUrl: toTrimmedString(source.branchUrl),
    officialUrl: toTrimmedString(source.officialUrl),
    priceUpdatedAt: toTrimmedString(source.priceUpdatedAt, HRGMS_DEFAULT_SETTINGS.priceUpdatedAt),
    tierDataVerified: source.tierDataVerified !== false,
    deletedAt: toTrimmedString(source.deletedAt) || undefined,
    recordType: toTrimmedString(source.recordType) || undefined,
    lastAction: ['CREATE', 'UPDATE', 'DELETE'].includes(String(source.lastAction))
      ? (source.lastAction as 'CREATE' | 'UPDATE' | 'DELETE')
      : undefined,
    createdBy: (source.createdBy as HrgmsInstitution['createdBy']) || undefined,
    createdAt: toTrimmedString(source.createdAt) || undefined,
    updatedBy: (source.updatedBy as HrgmsInstitution['updatedBy']) || undefined,
    updatedAt: toTrimmedString(source.updatedAt) || undefined,
    deletedBy: (source.deletedBy as HrgmsInstitution['deletedBy']) || undefined
  };
};

export const normalizeHrgmsInstitutions = (value: unknown): HrgmsInstitution[] => {
  if (!Array.isArray(value)) return [];
  return value.map(normalizeHrgmsInstitution).filter(institution => Boolean(institution.id));
};

export const normalizeHrgmsSettings = (value: unknown): HrgmsSettings => {
  const source = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  return {
    priceUpdatedAt: toTrimmedString(source.priceUpdatedAt, HRGMS_DEFAULT_SETTINGS.priceUpdatedAt),
    sourceUrl: toTrimmedString(source.sourceUrl, HRGMS_SOURCE_URL_BASE),
    defaultPurity: normalizeHrgmsPurity(source.defaultPurity),
    defaultTier: normalizeHrgmsTier(source.defaultTier),
    defaultWeightGrams: toBoundedNumber(source.defaultWeightGrams, 0.1, HRGMS_MAX_WEIGHT_GRAMS, HRGMS_DEFAULT_WEIGHT_GRAMS)
  };
};

export const createEmptyHrgmsInstitution = (): HrgmsInstitution => ({
  id: '',
  slug: '',
  name: '',
  shortName: '',
  category: 'Koperasi',
  operator: '',
  state: 'Kebangsaan',
  prices: {},
  margins: { ...HRGMS_FALLBACK_MARGINS },
  terms: { ...HRGMS_FALLBACK_TERMS },
  ujrahRates: { ...HRGMS_FALLBACK_UJRAH },
  loanLimits: { tier1: '', tier2: '', tier3: '', individual: '', company: '' },
  additionalInfo: buildAdditionalInfo(false, true, true, false),
  notes: [],
  branchUrl: '',
  officialUrl: '',
  priceUpdatedAt: new Date().toISOString(),
  tierDataVerified: true
});

// ---------------------------------------------------------------------------
// Pemformat
// ---------------------------------------------------------------------------

const HRGMS_MONEY_FORMATTER = new Intl.NumberFormat('ms-MY', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

export const formatHrgmsMoney = (value: unknown): string => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 'RM 0.00';
  return `RM ${HRGMS_MONEY_FORMATTER.format(numeric)}`;
};

export const formatHrgmsNumber = (value: unknown, digits = 2): string => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return '0';
  return new Intl.NumberFormat('ms-MY', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  }).format(numeric);
};

export const formatHrgmsDateTime = (value: unknown): string => {
  const raw = typeof value === 'string' ? value : '';
  if (!raw) return 'Tidak direkod';
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return 'Tidak direkod';
  return `${new Intl.DateTimeFormat('ms-MY', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'Asia/Kuala_Lumpur'
  }).format(date)} MYT`;
};

export const getHrgmsInitials = (value: unknown): string => {
  const name = toTrimmedString(value);
  if (!name) return 'HR';
  const words = name
    .replace(/[^A-Za-z0-9\s'-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'HR';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
};

export const getHrgmsInstitutionLabel = (value: unknown): string =>
  toTrimmedString(value, 'Institusi Tanpa Nama');

export const getHrgmsAuditTrailLabel = (institution?: HrgmsInstitution | null): string => {
  if (!institution) return 'Rekod baharu';
  const action = institution.lastAction === 'CREATE'
    ? 'Rekod dicipta'
    : institution.lastAction === 'DELETE'
      ? 'Rekod dipadam'
      : 'Rekod dikemas kini';
  const actor = institution.updatedBy?.name || institution.createdBy?.name || 'Tidak direkod';
  const stamp = institution.updatedAt || institution.createdAt || '';
  return `${action} oleh ${actor}${stamp ? ` · ${formatHrgmsDateTime(stamp)}` : ''}`;
};

// ---------------------------------------------------------------------------
// Pengiraan tulen
// ---------------------------------------------------------------------------

export const getHrgmsPrice = (institution: HrgmsInstitution | null | undefined, purity: unknown): number => {
  if (!institution) return 0;
  const key = normalizeHrgmsPurity(purity);
  const price = institution.prices?.[key];
  return Number.isFinite(price) ? roundMoney(price) : 0;
};

export const resolveHrgmsTierEstimate = (institution: HrgmsInstitution, tier: unknown): HrgmsTierEstimate => {
  const key = normalizeHrgmsTier(tier);
  const normalized = institution ? institution : createEmptyHrgmsInstitution();
  return {
    tier: key,
    tierLabel: getHrgmsTierLabel(key),
    marginPercent: toBoundedNumber(
      normalized.margins?.[key],
      HRGMS_MIN_MARGIN_PERCENT,
      HRGMS_MAX_MARGIN_PERCENT,
      HRGMS_FALLBACK_MARGINS[key]
    ),
    termMonths: toBoundedNumber(
      normalized.terms?.[key],
      HRGMS_MIN_TERM_MONTHS,
      HRGMS_MAX_TERM_MONTHS,
      HRGMS_FALLBACK_TERMS[key]
    ),
    ujrahRatePerHundred: toBoundedNumber(
      normalized.ujrahRates?.[key],
      HRGMS_MIN_UJRAH_RATE,
      HRGMS_MAX_UJRAH_RATE,
      HRGMS_FALLBACK_UJRAH[key]
    )
  };
};

/** Kira nilai marhun: harga segram × berat. */
export const estimateHrgmsMarhunValue = (pricePerGram: unknown, weightGrams: unknown): number => {
  const price = Number(pricePerGram);
  const weight = Number(weightGrams);
  if (!Number.isFinite(price) || !Number.isFinite(weight) || price <= 0 || weight <= 0) return 0;
  return roundMoney(price * weight);
};

/** Kira anggaran pembiayaan berdasarkan margin institusi. */
export const estimateHrgmsFinancing = (marhunValue: unknown, marginPercent: unknown): number => {
  const value = Number(marhunValue);
  const margin = Number(marginPercent);
  if (!Number.isFinite(value) || value <= 0) return 0;
  const boundedMargin = toBoundedNumber(
    margin,
    HRGMS_MIN_MARGIN_PERCENT,
    HRGMS_MAX_MARGIN_PERCENT,
    HRGMS_FALLBACK_MARGINS.tier1
  );
  return roundMoney((value * boundedMargin) / 100);
};

/**
 * Kira upah simpan (ujrah) sebagai sewa penyimpanan marhun:
 * (nilai marhun ÷ 100) × kadar per RM100 × tempoh bulan.
 * Ia BUKAN peratusan daripada jumlah pembiayaan.
 */
export const estimateHrgmsUjrah = (
  marhunValue: unknown,
  ratePerHundred: unknown,
  termMonths: unknown
): number => {
  const value = Number(marhunValue);
  const rate = Number(ratePerHundred);
  const months = Number(termMonths);
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (!Number.isFinite(rate) || rate < 0) return 0;
  if (!Number.isFinite(months) || months <= 0) return 0;
  return roundMoney((value / 100) * rate * months);
};

export const buildHrgmsLoanEstimate = (options: {
  institution: HrgmsInstitution | null | undefined;
  purity: unknown;
  weightGrams: unknown;
  tier: unknown;
}): HrgmsLoanEstimate => {
  const institution = options.institution || null;
  const purity = normalizeHrgmsPurity(options.purity);
  const weightGrams = toBoundedNumber(options.weightGrams, 0, HRGMS_MAX_WEIGHT_GRAMS, 0);
  const tierEstimate = resolveHrgmsTierEstimate(institution || createEmptyHrgmsInstitution(), options.tier);
  const pricePerGram = getHrgmsPrice(institution, purity);
  const marhunValue = estimateHrgmsMarhunValue(pricePerGram, weightGrams);
  const financing = estimateHrgmsFinancing(marhunValue, tierEstimate.marginPercent);
  const ujrah = estimateHrgmsUjrah(marhunValue, tierEstimate.ujrahRatePerHundred, tierEstimate.termMonths);
  const available = Boolean(institution) && pricePerGram > 0 && weightGrams > 0;
  let message = '';
  if (!institution) {
    message = 'Pilih institusi Ar-Rahnu untuk melihat anggaran.';
  } else if (pricePerGram <= 0) {
    message = `Institusi ini tidak menerbitkan harga bagi ketulenan ${getHrgmsPurityLabel(purity)}.`;
  } else if (weightGrams <= 0) {
    message = 'Sila isi berat emas untuk lihat anggaran.';
  }
  return {
    institutionId: institution?.id || '',
    institutionName: institution?.name || '',
    purity,
    purityLabel: getHrgmsPurityLabel(purity),
    weightGrams,
    tier: tierEstimate.tier,
    tierLabel: tierEstimate.tierLabel,
    pricePerGram,
    marhunValue,
    marginPercent: tierEstimate.marginPercent,
    financing,
    ujrahRatePerHundred: tierEstimate.ujrahRatePerHundred,
    termMonths: tierEstimate.termMonths,
    ujrah,
    totalPayable: roundMoney(financing + ujrah),
    effectiveMonthlyUjrah: tierEstimate.termMonths > 0 ? roundMoney(ujrah / tierEstimate.termMonths) : 0,
    ltvPercent: marhunValue > 0 ? roundMoney((financing / marhunValue) * 100) : 0,
    available,
    message
  };
};

export const buildHrgmsComparison = (options: {
  institutions: HrgmsInstitution[];
  items: HrgmsComparisonItem[];
  tier: unknown;
}): HrgmsComparisonSummary => {
  const items = Array.isArray(options.items)
    ? options.items.filter(item => Number(item.weightGrams) > 0)
    : [];
  const institutions = Array.isArray(options.institutions) ? options.institutions : [];
  const tierKey = normalizeHrgmsTier(options.tier);

  const totalWeightGrams = items.reduce((total, item) => total + (Number(item.weightGrams) || 0), 0);

  const provisional = institutions.map(institution => {
    const tierEstimate = resolveHrgmsTierEstimate(institution, tierKey);
    let marhunValue = 0;
    let pricedItemCount = 0;
    items.forEach(item => {
      const price = getHrgmsPrice(institution, item.purity);
      if (price > 0) pricedItemCount += 1;
      marhunValue += estimateHrgmsMarhunValue(price, item.weightGrams);
    });
    marhunValue = roundMoney(marhunValue);
    const financing = estimateHrgmsFinancing(marhunValue, tierEstimate.marginPercent);
    const ujrah = estimateHrgmsUjrah(marhunValue, tierEstimate.ujrahRatePerHundred, tierEstimate.termMonths);
    return {
      institutionId: institution.id,
      institutionName: institution.name,
      shortName: institution.shortName || institution.name,
      category: institution.category,
      marhunValue,
      financing,
      ujrah,
      totalPayable: roundMoney(financing + ujrah),
      marginPercent: tierEstimate.marginPercent,
      termMonths: tierEstimate.termMonths,
      ujrahRatePerHundred: tierEstimate.ujrahRatePerHundred,
      isComplete: items.length > 0 && pricedItemCount === items.length
    };
  });

  const usable = provisional.filter(row => row.isComplete && row.financing > 0);
  const bestFinancing = usable.reduce((best, row) => (row.financing > best ? row.financing : best), 0);

  const rows: HrgmsComparisonRow[] = provisional
    .slice()
    .sort((left, right) => {
      if (left.isComplete !== right.isComplete) return left.isComplete ? -1 : 1;
      return right.financing - left.financing;
    })
    .map((row, index) => ({
      rank: index + 1,
      ...row,
      differenceVsBest: bestFinancing > 0 ? roundMoney(bestFinancing - row.financing) : 0
    }));

  const totalMarhunValue = roundMoney(
    rows.reduce((total, row) => (row.marhunValue > 0 && row.isComplete ? total + row.marhunValue : total), 0)
  );

  return {
    itemCount: items.length,
    totalWeightGrams: roundMoney(totalWeightGrams),
    totalMarhunValue,
    institutionCount: rows.filter(row => row.isComplete).length,
    bestFinancing,
    rows
  };
};

// ---------------------------------------------------------------------------
// Penapis / isihan / ringkasan
// ---------------------------------------------------------------------------

export const summarizeHrgmsPrices = (
  institutions: HrgmsInstitution[],
  purity: unknown
): HrgmsPriceSummary => {
  const key = normalizeHrgmsPurity(purity);
  const points: HrgmsPricePoint[] = (Array.isArray(institutions) ? institutions : [])
    .filter(institution => !institution.deletedAt)
    .map(institution => ({
      institutionId: institution.id,
      institutionName: institution.name,
      shortName: institution.shortName || institution.name,
      price: getHrgmsPrice(institution, key)
    }))
    .filter(point => point.price > 0);

  if (points.length === 0) {
    return { purity: key, highest: null, lowest: null, average: 0, count: 0 };
  }

  const highest = points.reduce((best, point) => (point.price > best.price ? point : best), points[0]);
  const lowest = points.reduce((best, point) => (point.price < best.price ? point : best), points[0]);
  const average = roundMoney(points.reduce((total, point) => total + point.price, 0) / points.length);
  return { purity: key, highest, lowest, average, count: points.length };
};

export const getHrgmsCategoryOptions = (institutions: HrgmsInstitution[]): string[] => {
  const categories = new Set<string>();
  (Array.isArray(institutions) ? institutions : []).forEach(institution => {
    if (!institution.deletedAt && institution.category) categories.add(institution.category);
  });
  return Array.from(categories).sort((left, right) => left.localeCompare(right, 'ms'));
};

export const getHrgmsStateOptions = (institutions: HrgmsInstitution[]): string[] => {
  const states = new Set<string>();
  (Array.isArray(institutions) ? institutions : []).forEach(institution => {
    if (!institution.deletedAt && institution.state) states.add(institution.state);
  });
  return Array.from(states).sort((left, right) => left.localeCompare(right, 'ms'));
};

export const filterHrgmsInstitutions = (
  institutions: HrgmsInstitution[],
  filters: Partial<HrgmsFilterOptions>
): HrgmsInstitution[] => {
  const search = typeof filters.search === 'string' ? filters.search.trim().toLowerCase() : '';
  const category = typeof filters.category === 'string' ? filters.category : 'Semua';
  const state = typeof filters.state === 'string' ? filters.state : 'Semua';
  const purity = normalizeHrgmsPurity(filters.purity);
  const onlyWithPrice = Boolean(filters.onlyWithPrice);

  return (Array.isArray(institutions) ? institutions : []).filter(institution => {
    if (institution.deletedAt) return false;
    if (category && category !== 'Semua' && institution.category !== category) return false;
    if (state && state !== 'Semua' && institution.state !== state) return false;
    if (onlyWithPrice && getHrgmsPrice(institution, purity) <= 0) return false;
    if (!search) return true;
    const haystack = [
      institution.name,
      institution.shortName,
      institution.operator,
      institution.category,
      institution.state,
      institution.slug
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(search);
  });
};

export const sortHrgmsInstitutionsByPurity = (
  institutions: HrgmsInstitution[],
  purity: unknown,
  direction: 'asc' | 'desc' = 'desc'
): HrgmsInstitution[] => {
  const key = normalizeHrgmsPurity(purity);
  return (Array.isArray(institutions) ? institutions : []).slice().sort((left, right) => {
    const leftPrice = getHrgmsPrice(left, key);
    const rightPrice = getHrgmsPrice(right, key);
    // Institusi tanpa harga sentiasa di bawah.
    if (leftPrice <= 0 && rightPrice <= 0) return left.name.localeCompare(right.name, 'ms');
    if (leftPrice <= 0) return 1;
    if (rightPrice <= 0) return -1;
    const delta = direction === 'asc' ? leftPrice - rightPrice : rightPrice - leftPrice;
    return delta !== 0 ? delta : left.name.localeCompare(right.name, 'ms');
  });
};

export const buildHrgmsSourceUrl = (slug?: string): string =>
  slug ? `${HRGMS_SOURCE_URL_BASE}/${slug}` : HRGMS_SOURCE_URL_BASE;
