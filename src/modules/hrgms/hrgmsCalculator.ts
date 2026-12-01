/**
 * HRGMS — Kalkulator Perbandingan Ar-Rahnu
 *
 * Enjin pengiraan ini adalah padanan tepat (bit-for-bit pada logik) bagi
 * kalkulator di https://www.hargaemas.my/ar-rahnu/calculator supaya
 * "cara pengiraan" adalah sama:
 *
 *   1. Setiap item emas dinilai menggunakan PURATA HARGA institusi yang
 *      DIPILIH sahaja (bukan harga institusi itu sendiri).
 *   2. Bagi setiap institusi, nilai emas dikira semula menggunakan harga
 *      institusi tersebut; jika institusi tiada harga bagi karat itu,
 *      harga purata SEMUA institusi dalam senarai digunakan sebagai ganti.
 *   3. Margin (Tier 1 / Tier 2) dipilih secara AUTOMATIK — Tier 2 hanya
 *      digunakan apabila margin Tier 2 lebih tinggi DAN jumlah Tier 2
 *      jatuh di dalam julat had pinjaman Tier 2.
 *   4. Had pinjaman individu dihormati apabila ia nombor sebenar >= RM10,000.
 *   5. Upah simpan dikira sebagai (jumlah pinjaman ÷ 100) × kadar upah
 *      sebulan — asasnya ialah JUMLAH PINJAMAN, bukan nilai marhun.
 *   6. Senarai keputusan diisih menurun mengikut jumlah pinjaman.
 *
 * Dua perbezaan yang disengajakan daripada laman rujukan, dan sebabnya:
 *   - Pembundaran wang menggunakan `roundMoney` (bundar separuh jauh dari
 *     sifar, tepat pada 2 tempat perpuluhan) dan bukan `toFixed(2)`. Ralat
 *     perwakilan binari `toFixed` bukan satu ciri yang perlu ditiru.
 *   - Logo institusi pihak ketiga tidak dihotlink; jubin inisial digunakan
 *     seperti fallback laman rujukan sendiri. Logo tidak mempengaruhi
 *     sebarang pengiraan.
 *
 * Rujukan silang: `hrgmsData.ts` menyimpan data institusi yang boleh
 * disunting pengguna (sumber harga). Modul ini menyimpan metadata kadar
 * mentah seperti yang diterbitkan oleh kalkulator rujukan, dan
 * menggabungkan kedua-duanya melalui `mergeHrgmsCalculatorInstitutions`.
 */

import { roundMoney } from '../../lib/money';
import {
  HRGMS_DEFAULT_PURITY,
  HRGMS_PURITIES,
  type HrgmsInstitution,
  type HrgmsPurity
} from './hrgmsData';

const HRGMS_CALCULATOR_PURITIES: HrgmsPurity[] = ['999'];

// ---------------------------------------------------------------------------
// Jenis
// ---------------------------------------------------------------------------

/**
 * Institusi sebagaimana yang difahami oleh enjin kalkulator rujukan.
 * Semua medan kadar disimpan sebagai teks mentah kerana algoritma rujukan
 * memang menghuraikan teks ("65-70%", "~0.65-0.75", "RM2,001-RM5,000", ...).
 */
export type HrgmsCalculatorInstitution = {
  id: string;
  name: string;
  slug: string;
  category: string;
  marginTier1Pct: string;
  marginTier2Pct: string;
  loanTenureTier1Months: string;
  loanTenureTier2Months: string;
  maxLoanTier1: string;
  maxLoanTier2: string;
  maxLoanTier3: string;
  maxLoanIndividual: string;
  storageFeeTier1: string;
  storageFeeTier2: string;
  /** Harga marhun RM/gram bagi setiap ketulenan. Ketiadaan = tiada data. */
  prices: Partial<Record<HrgmsPurity, number>>;
  /**
   * ID rekod stor HRGMS yang menjadi sumber harga institusi ini.
   * `null` apabila institusi hanya wujud dalam set data rujukan.
   */
  storeId: string | null;
};

export type HrgmsCalculatorItem = {
  id: string;
  karat: HrgmsPurity;
  weight: number;
};

export type HrgmsCalculatorResult = {
  institutionId: string;
  institutionName: string;
  slug: string;
  category: string;
  storeId: string | null;
  goldValue: number;
  loanAmount: number;
  storageFeeMonthly: number;
  loanTenure: number | null;
  tenureLabel: string;
  tier: 1 | 2;
  marginPercent: number;
  marginTier1Percent: number;
  marginTier2Percent: number;
  pricePerGram: number;
  usedAveragePrice: boolean;
  maxLoanTier1: string;
  maxLoanTier2: string;
  maxLoanTier3: string;
  maxLoanIndividual: string;
};

export type HrgmsCalculatorComparison = {
  itemCount: number;
  totalWeight: number;
  totalGoldValue: number;
  selectedCount: number;
  results: HrgmsCalculatorResult[];
};

// ---------------------------------------------------------------------------
// Penghurai teks kadar (padanan tepat fungsi rujukan)
// ---------------------------------------------------------------------------

const isMissingRate = (value: unknown): boolean =>
  value === null || value === undefined || value === '' || value === 'N/A';

/** ($) Peratus margin → pecahan. "65-70%" → 0.65 · "Up to 80%" → 0.8 · "~70%" → 0.7 */
export const parseHrgmsMarginFraction = (value: unknown): number => {
  if (isMissingRate(value)) return 0;
  const text = String(value)
    .replace('%', '')
    .replace('Up to ', '')
    .replace('~', '')
    .trim();
  const numeric = Number.parseFloat(text);
  return Number.isNaN(numeric) ? 0 : numeric / 100;
};

/**
 * (I) Had amaun RM → nombor. Mengambil kumpulan digit TERAKHIR dalam teks,
 * jadi "RM75,000/day; RM300,000 (full scheme)" → 300000 dan bukannya 75000.
 * Kembalikan Infinity apabila tiada nombor atau nombornya sifar.
 */
export const parseHrgmsMaxAmount = (value: unknown): number => {
  if (isMissingRate(value)) return Number.POSITIVE_INFINITY;
  const text = String(value);
  const matches = text.match(/[\d,]+/g);
  if (matches && matches.length > 0) {
    const numeric = Number.parseFloat(matches[matches.length - 1].replace(/,/g, ''));
    return numeric || Number.POSITIVE_INFINITY;
  }
  const fallback = Number.parseFloat(text.replace('RM', '').replace(/,/g, '').trim());
  return fallback || Number.POSITIVE_INFINITY;
};

/** (N) Julat amaun RM "RM2,001-RM5,000" → { min, max }. */
export const parseHrgmsAmountRange = (value: unknown): { min: number; max: number } => {
  if (isMissingRate(value)) return { min: 0, max: Number.POSITIVE_INFINITY };
  const matches = String(value).match(/RM?\s*([\d,]+)\s*-\s*RM?\s*([\d,]+)/i);
  if (matches) {
    const min = Number.parseFloat(matches[1].replace(/,/g, '')) || 0;
    const max = Number.parseFloat(matches[2].replace(/,/g, '')) || Number.POSITIVE_INFINITY;
    return { min, max };
  }
  return { min: 0, max: parseHrgmsMaxAmount(value) };
};

/**
 * (q) Kadar upah simpan per RM100 → nombor.
 * Nota: julat seperti "0.65-0.75" menghasilkan 0.65 kerana `parseFloat`
 * berhenti pada sempang — kelakuan laman rujukan yang dikekalkan.
 */
export const parseHrgmsStorageFeeRate = (value: unknown): number => {
  if (isMissingRate(value)) return 0;
  const numeric = Number.parseFloat(String(value).replace('~', '').trim());
  return numeric || 0;
};

/**
 * Tempoh pinjaman → bilangan bulan untuk paparan.
 *
 * Nota penting: laman rujukan memaparkan rentetan tempoh mentah dalam kad
 * keputusan (contoh "6+6", "up to 12", "N/A"), tanpa menukarnya kepada nombor.
 * Di sini kita mengekalkan rentetan mentah itu melalui `tenureLabel`, dan
 * hanya menggunakan `loanTenure` apabila julatnya BULAT — iaitu tiada sambungan,
 * pembaharuan, atau julat berganda. Ini mengelakkan "6+6" menjadi 66 dan
 * "6 (extendable to 12)" menjadi 612.
 */
export const parseHrgmsTenureMonths = (value: unknown): number | null => {
  if (isMissingRate(value)) return null;
  const text = String(value).trim();
  if (/\+/.test(text)) return null;
  if (/\(/.test(text)) return null;
  if (/-/.test(text)) return null;
  const match = text.match(/^~?\s*(\d+)\s*(?:bulan|months?)?$/i);
  if (!match) return null;
  const numeric = Number.parseInt(match[1], 10);
  return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
};

// ---------------------------------------------------------------------------
// Enjin pengiraan (padanan tepat fungsi rujukan j(), K())
// ---------------------------------------------------------------------------

/**
 * (D) Had individu "ketat" — tidak wujud, "N/A", atau kurang daripada
 * RM10,000. Had sebegini diabaikan semasa mengira pinjaman.
 */
export const isHrgmsIndividualCapTight = (institution: HrgmsCalculatorInstitution): boolean => {
  if (!institution.maxLoanIndividual || institution.maxLoanIndividual === 'N/A') return true;
  return parseHrgmsMaxAmount(institution.maxLoanIndividual) < 10000;
};

/** Kewujudan Tier 2 ditentukan oleh margin Tier 2, bukan oleh had pinjaman. */
const hasHrgmsTier2Margin = (institution: HrgmsCalculatorInstitution): boolean =>
  Boolean(institution.marginTier2Pct) && parseHrgmsMarginFraction(institution.marginTier2Pct) > 0;

/**
 * (j) Pilih tier secara automatik dan kira amaun pinjaman.
 * Tier 2 hanya dipilih apabila amaun Tier 2 berada di dalam julat
 * `maxLoanTier2` DAN lebih tinggi daripada amaun Tier 1.
 */
export const resolveHrgmsAutoTier = (
  goldValue: unknown,
  institution: HrgmsCalculatorInstitution
): { amount: number; tier: 1 | 2; marginFraction: number } => {
  const value = Number(goldValue) || 0;
  const tier1Margin = parseHrgmsMarginFraction(institution.marginTier1Pct);
  const tier2Margin = hasHrgmsTier2Margin(institution)
    ? parseHrgmsMarginFraction(institution.marginTier2Pct)
    : null;

  const tier1Amount = value * tier1Margin;
  const tier2Amount = tier2Margin !== null ? value * tier2Margin : 0;

  let tier: 1 | 2 = 1;
  let marginFraction = tier1Margin;
  let amount = tier1Amount;

  if (tier2Margin !== null && institution.maxLoanTier2) {
    const range = parseHrgmsAmountRange(institution.maxLoanTier2);
    if (tier2Amount >= range.min && tier2Amount <= range.max && tier2Amount > tier1Amount) {
      tier = 2;
      marginFraction = tier2Margin;
      amount = tier2Amount;
    }
  }

  if (institution.maxLoanIndividual && !isHrgmsIndividualCapTight(institution)) {
    const cap = parseHrgmsMaxAmount(institution.maxLoanIndividual);
    if (cap >= 10000) amount = Math.min(amount, cap);
  }

  return { amount: roundMoney(amount), tier, marginFraction };
};

/**
 * (K) Upah simpan SEBULAN.
 * Asas = jumlah pinjaman (bukan nilai marhun): (pinjaman ÷ 100) × kadar.
 * Ia sengaja BUKAN peratusan daripada hutang — upah ini adalah sewa
 * penyimpanan marhun, selaras dengan keperluan Shariah.
 */
export const estimateHrgmsMonthlyStorageFee = (
  loanAmount: unknown,
  institution: HrgmsCalculatorInstitution,
  tier: 1 | 2
): number => {
  const amount = Number(loanAmount) || 0;
  const rate = parseHrgmsStorageFeeRate(tier === 1 ? institution.storageFeeTier1 : institution.storageFeeTier2);
  if (amount <= 0 || rate <= 0) return 0;
  return roundMoney((amount / 100) * rate);
};

const findHrgmsPrice = (
  institution: HrgmsCalculatorInstitution,
  karat: HrgmsPurity
): number => {
  const price = institution.prices?.[karat];
  return Number.isFinite(price) && (price as number) > 0 ? (price as number) : 0;
};

const averageHrgmsPrice = (
  institutions: HrgmsCalculatorInstitution[],
  karat: HrgmsPurity
): number => {
  let total = 0;
  let count = 0;
  institutions.forEach(institution => {
    const price = findHrgmsPrice(institution, karat);
    if (price > 0) {
      total += price;
      count += 1;
    }
  });
  return count > 0 ? total / count : 0;
};

/**
 * Laksanakan keseluruhan aliran pengiraan perbandingan.
 *
 * `institutions` ialah senarai penuh institusi yang dikenali (digunakan
 * untuk purata ganti), manakala `selectedIds` ialah institusi yang
 * dibandingkan oleh pengguna.
 */
export const buildHrgmsCalculatorComparison = (options: {
  institutions: HrgmsCalculatorInstitution[];
  selectedIds: string[];
  items: HrgmsCalculatorItem[];
}): HrgmsCalculatorComparison => {
  const universe = Array.isArray(options.institutions) ? options.institutions : [];
  const items = Array.isArray(options.items) ? options.items : [];
  const requestedIds = Array.isArray(options.selectedIds) ? options.selectedIds : [];
  const byId = new Map(universe.map(institution => [institution.id, institution]));
  const selectedIds = requestedIds.filter(id => byId.has(id));

  // Langkah 1 — nilai setiap item menggunakan purata harga institusi terpilih.
  const pricedItems: { karat: HrgmsPurity; weight: number }[] = [];
  let totalGoldValue = 0;
  items.forEach(item => {
    const weight = Number(item.weight) || 0;
    const karat = HRGMS_CALCULATOR_PURITIES.includes(item.karat) ? item.karat : HRGMS_DEFAULT_PURITY;
    const averagePrice = averageHrgmsPrice(
      selectedIds.map(id => byId.get(id)).filter((entry): entry is HrgmsCalculatorInstitution => Boolean(entry)),
      karat
    );
    totalGoldValue += weight * averagePrice;
    pricedItems.push({ karat, weight });
  });

  // Langkah 2 — kira semula nilai emas bagi setiap institusi terpilih.
  const results = selectedIds
    .map(id => {
      const institution = byId.get(id);
      if (!institution) return null;

      let goldValue = 0;
      let usesAverage = false;
      pricedItems.forEach(item => {
        const ownPrice = findHrgmsPrice(institution, item.karat);
        if (ownPrice > 0) {
          goldValue += item.weight * ownPrice;
          return;
        }
        const fallback = averageHrgmsPrice(universe, HRGMS_DEFAULT_PURITY);
        if (fallback > 0) usesAverage = true;
        goldValue += item.weight * fallback;
      });

      const resolved = resolveHrgmsAutoTier(goldValue, institution);
      const tenureRaw =
        resolved.tier === 1 ? institution.loanTenureTier1Months : institution.loanTenureTier2Months;
      const tenureNumber = parseHrgmsTenureMonths(tenureRaw);
      const result: HrgmsCalculatorResult = {
        institutionId: institution.id,
        institutionName: institution.name,
        slug: institution.slug,
        category: institution.category,
        storeId: institution.storeId || null,
        goldValue: roundMoney(goldValue),
        loanAmount: resolved.amount,
        storageFeeMonthly: estimateHrgmsMonthlyStorageFee(resolved.amount, institution, resolved.tier),
        loanTenure: tenureNumber,
        tenureLabel: (tenureRaw || 'N/A').toString(),
        tier: resolved.tier,
        marginPercent: roundMoney(resolved.marginFraction * 100),
        marginTier1Percent: roundMoney(parseHrgmsMarginFraction(institution.marginTier1Pct) * 100),
        marginTier2Percent: roundMoney(parseHrgmsMarginFraction(institution.marginTier2Pct) * 100),
        pricePerGram: 0,
        usedAveragePrice: usesAverage,
        maxLoanTier1: institution.maxLoanTier1,
        maxLoanTier2: institution.maxLoanTier2,
        maxLoanTier3: institution.maxLoanTier3,
        maxLoanIndividual: institution.maxLoanIndividual
      };
      return result;
    })
    .filter((result): result is HrgmsCalculatorResult => result !== null)
    .sort((left, right) => right.loanAmount - left.loanAmount);

  const totalWeight = roundMoney(items.reduce((total, item) => total + (Number(item.weight) || 0), 0));

  return {
    itemCount: items.length,
    totalWeight,
    totalGoldValue: roundMoney(totalGoldValue),
    selectedCount: selectedIds.length,
    results: results.map(result => ({
      ...result,
      pricePerGram: totalWeight > 0 ? roundMoney(result.goldValue / totalWeight) : 0
    }))
  };
};

// ---------------------------------------------------------------------------
// Set data kalkulator (25 institusi seperti yang diterbitkan laman rujukan)
// ---------------------------------------------------------------------------

export const HRGMS_CALCULATOR_REFERENCE_ROWS: Omit<HrgmsCalculatorInstitution, 'storeId'>[] = [
  {
    id: 'ARFELDA',
    name: 'Ar-Rahn Felda',
    slug: 'ar-rahn-felda',
    category: 'Agensi Kerajaan',
    marginTier1Pct: '65-70%',
    marginTier2Pct: 'N/A',
    loanTenureTier1Months: '6',
    loanTenureTier2Months: '6+3',
    maxLoanTier1: 'RM10,000-RM20,000 (txn est)',
    maxLoanTier2: 'N/A',
    maxLoanTier3: 'N/A',
    maxLoanIndividual: 'N/A',
    storageFeeTier1: '~0.65-0.75',
    storageFeeTier2: '~0.65-0.75',
    prices: {}
  },
  {
    id: 'PKB',
    name: 'Ar-Rahn Kelantan',
    slug: 'ar-rahn-kelantan',
    category: 'Agensi Negeri',
    marginTier1Pct: '~70%',
    marginTier2Pct: 'N/A',
    loanTenureTier1Months: '6',
    loanTenureTier2Months: '~9',
    maxLoanTier1: 'RM20,000-RM30,000 (txn est)',
    maxLoanTier2: 'N/A',
    maxLoanTier3: 'N/A',
    maxLoanIndividual: 'N/A',
    storageFeeTier1: '~0.75',
    storageFeeTier2: '~0.75',
    prices: { '750': 383, '835': 426.4, '875': 459.59, '916': 467.76, '950': 485.13, '999': 510.66 }
  },
  {
    id: 'ARAGRO',
    name: 'Ar-Rahnu Agrobank',
    slug: 'ar-rahnu-agrobank',
    category: 'Bank',
    marginTier1Pct: '60%',
    marginTier2Pct: '80%',
    loanTenureTier1Months: '6',
    loanTenureTier2Months: '36',
    maxLoanTier1: 'RM100-RM2,000',
    maxLoanTier2: 'RM2,001-RM5,000',
    maxLoanTier3: 'RM5,001-RM300,000',
    maxLoanIndividual: 'RM300,000',
    storageFeeTier1: '0.55',
    storageFeeTier2: '0.65',
    prices: {}
  },
  {
    id: 'ARBIMB',
    name: 'Ar-Rahnu Bank Islam',
    slug: 'ar-rahnu-bank-islam',
    category: 'Bank',
    marginTier1Pct: '80%',
    marginTier2Pct: '80%',
    loanTenureTier1Months: '6',
    loanTenureTier2Months: '18',
    maxLoanTier1: 'RM0-RM500',
    maxLoanTier2: 'RM501-RM2,500',
    maxLoanTier3: 'RM2,501-RM250,000',
    maxLoanIndividual: 'RM250,000',
    storageFeeTier1: '0.6',
    storageFeeTier2: '0.7',
    prices: {}
  },
  {
    id: 'MUAMALAT',
    name: 'Ar-Rahnu Bank Muamalat',
    slug: 'ar-rahnu-bank-muamalat',
    category: 'Bank',
    marginTier1Pct: 'Up to 80%',
    marginTier2Pct: 'N/A',
    loanTenureTier1Months: '6',
    loanTenureTier2Months: '18 (total)',
    maxLoanTier1: 'RM500,000 per customer',
    maxLoanTier2: 'N/A',
    maxLoanTier3: 'N/A',
    maxLoanIndividual: 'RM500,000',
    storageFeeTier1: '~0.75',
    storageFeeTier2: '~0.75',
    prices: { '750': 417.22, '835': 464.51, '875': 486.76, '916': 509.57, '950': 528.48, '999': 555.74 }
  },
  {
    id: 'ARBRX',
    name: 'Ar-Rahnu Bank Rakyat',
    slug: 'ar-rahnu-bank-rakyat',
    category: 'Bank',
    marginTier1Pct: 'Up to 80%',
    marginTier2Pct: '80%',
    loanTenureTier1Months: '6',
    loanTenureTier2Months: '18',
    maxLoanTier1: 'RM350,000 (per day cap)',
    maxLoanTier2: 'N/A',
    maxLoanTier3: 'N/A',
    maxLoanIndividual: 'N/A',
    storageFeeTier1: '0.60-0.85',
    storageFeeTier2: '0.60-0.85',
    prices: {}
  },
  {
    id: 'ARBIRO',
    name: 'Ar-Rahnu Biro Gadaian',
    slug: 'ar-rahnu-biro-gadaian',
    category: 'Kedai Pajak Gadai',
    marginTier1Pct: '80%',
    marginTier2Pct: '80%',
    loanTenureTier1Months: '6',
    loanTenureTier2Months: '6 (extendable to 12)',
    maxLoanTier1: 'N/A',
    maxLoanTier2: 'N/A',
    maxLoanTier3: 'N/A',
    maxLoanIndividual: 'N/A',
    storageFeeTier1: 'N/A',
    storageFeeTier2: 'N/A',
    prices: {}
  },
  {
    id: 'CAHAYA',
    name: 'Ar-Rahnu Cahaya',
    slug: 'ar-rahnu-cahaya',
    category: 'Syarikat Swasta',
    marginTier1Pct: '~80%',
    marginTier2Pct: 'N/A',
    loanTenureTier1Months: '6',
    loanTenureTier2Months: 'renewable',
    maxLoanTier1: 'N/A',
    maxLoanTier2: 'N/A',
    maxLoanTier3: 'N/A',
    maxLoanIndividual: 'N/A',
    storageFeeTier1: '1.25',
    storageFeeTier2: '1.25',
    prices: { '750': 30, '835': 100, '875': 55, '916': 10, '950': 6.5, '999': 3 }
  },
  {
    id: 'ARCIMB',
    name: 'Ar-Rahnu CIMB Islamic',
    slug: 'ar-rahnu-cimb-islamic',
    category: 'Bank',
    marginTier1Pct: '~70%',
    marginTier2Pct: 'N/A',
    loanTenureTier1Months: '6',
    loanTenureTier2Months: '9-12',
    maxLoanTier1: 'N/A',
    maxLoanTier2: 'N/A',
    maxLoanTier3: 'N/A',
    maxLoanIndividual: 'N/A',
    storageFeeTier1: '~0.75',
    storageFeeTier2: '~0.75',
    prices: {}
  },
  {
    id: 'ARCOOP',
    name: 'Ar-Rahnu Co-opbank Pertama',
    slug: 'ar-rahnu-co-opbank-pertama',
    category: 'Bank',
    marginTier1Pct: '~70%',
    marginTier2Pct: '~80%',
    loanTenureTier1Months: '6',
    loanTenureTier2Months: '6+6',
    maxLoanTier1: 'RM50,000/day',
    maxLoanTier2: 'N/A',
    maxLoanTier3: 'N/A',
    maxLoanIndividual: 'N/A',
    storageFeeTier1: '~0.75',
    storageFeeTier2: '~0.85',
    prices: { '750': 417, '835': 417, '875': 486, '916': 509, '950': 528, '999': 556 }
  },
  {
    id: 'KSKMAS',
    name: 'Ar-Rahnu Emas (KSKMAS)',
    slug: 'ar-rahnu-emas-kskmas',
    category: 'Koperasi',
    marginTier1Pct: '70%',
    marginTier2Pct: 'N/A',
    loanTenureTier1Months: '6',
    loanTenureTier2Months: '10 (6+4)',
    maxLoanTier1: 'RM20,000/day; RM50,000 total',
    maxLoanTier2: 'N/A',
    maxLoanTier3: 'N/A',
    maxLoanIndividual: 'N/A',
    storageFeeTier1: '0.7',
    storageFeeTier2: '0.7',
    prices: {}
  },
  {
    id: 'AREXPRESS',
    name: 'Ar-Rahnu Express',
    slug: 'ar-rahnu-express',
    category: 'Kedai Pajak Gadai',
    marginTier1Pct: '75%',
    marginTier2Pct: 'N/A',
    loanTenureTier1Months: '6',
    loanTenureTier2Months: '9 (with extension)',
    maxLoanTier1: 'N/A',
    maxLoanTier2: 'N/A',
    maxLoanTier3: 'N/A',
    maxLoanIndividual: 'N/A',
    storageFeeTier1: '1',
    storageFeeTier2: '1',
    prices: {}
  },
  {
    id: 'KOPETRO',
    name: 'Ar-Rahnu KITA (KOPETRO)',
    slug: 'ar-rahnu-kita-kopetro',
    category: 'Koperasi',
    marginTier1Pct: '80%',
    marginTier2Pct: '80%',
    loanTenureTier1Months: '18',
    loanTenureTier2Months: '18',
    maxLoanTier1: 'RM150,000 (std)',
    maxLoanTier2: 'N/A',
    maxLoanTier3: 'RM300,000 (Prestij biz)',
    maxLoanIndividual: 'N/A',
    storageFeeTier1: '1',
    storageFeeTier2: '0.92',
    prices: { '750': 393.27, '835': 437.84, '875': 471.92, '916': 480.31, '950': 498.14, '999': 524.36 }
  },
  {
    id: 'ARKT',
    name: 'Ar-Rahnu Koperasi Tentera (KT)',
    slug: 'ar-rahnu-koperasi-tentera-kt',
    category: 'Koperasi',
    marginTier1Pct: '65%',
    marginTier2Pct: '70%',
    loanTenureTier1Months: '6',
    loanTenureTier2Months: '6 (extendable to 12)',
    maxLoanTier1: 'RM800/day; RM5,000 (small scheme)',
    maxLoanTier2: 'RM75,000/day; RM300,000 (full scheme)',
    maxLoanTier3: 'N/A',
    maxLoanIndividual: 'N/A',
    storageFeeTier1: '0.55',
    storageFeeTier2: '0.79',
    prices: {}
  },
  {
    id: 'KOPONAS',
    name: 'Ar-Rahnu KOPONAS',
    slug: 'ar-rahnu-koponas',
    category: 'Koperasi',
    marginTier1Pct: '80%',
    marginTier2Pct: 'N/A',
    loanTenureTier1Months: '12',
    loanTenureTier2Months: 'N/A',
    maxLoanTier1: 'RM50,000/day; RM250,000 total',
    maxLoanTier2: 'N/A',
    maxLoanTier3: 'N/A',
    maxLoanIndividual: 'N/A',
    storageFeeTier1: '1',
    storageFeeTier2: '1',
    prices: {}
  },
  {
    id: 'MAIDAM',
    name: 'Ar-Rahnu MAIDAM',
    slug: 'ar-rahnu-maidam',
    category: 'Agensi Negeri',
    marginTier1Pct: 'Up to 80%',
    marginTier2Pct: 'Up to 80%',
    loanTenureTier1Months: '12',
    loanTenureTier2Months: '12',
    maxLoanTier1: 'RM30,000 (standard)',
    maxLoanTier2: 'N/A',
    maxLoanTier3: 'RM100,000 (Eksklusif)',
    maxLoanIndividual: 'N/A',
    storageFeeTier1: '1',
    storageFeeTier2: '1',
    prices: { '750': 407.86, '835': 454.08, '875': 475.83, '916': 498.51, '950': 516.62, '999': 543.81 }
  },
  {
    id: 'KPDRM',
    name: 'Ar-Rahnu Polis (KPDRM)',
    slug: 'ar-rahnu-polis-kpdrm',
    category: 'Koperasi',
    marginTier1Pct: '80%',
    marginTier2Pct: 'N/A',
    loanTenureTier1Months: '18',
    loanTenureTier2Months: 'N/A',
    maxLoanTier1: 'N/A',
    maxLoanTier2: 'N/A',
    maxLoanTier3: 'N/A',
    maxLoanIndividual: 'RM300,000 cumulative',
    storageFeeTier1: 'N/A',
    storageFeeTier2: 'N/A',
    prices: {}
  },
  {
    id: 'ARPOS',
    name: 'Ar-Rahnu Pos',
    slug: 'ar-rahnu-pos',
    category: 'Syarikat Swasta',
    marginTier1Pct: 'Up to 75%',
    marginTier2Pct: 'N/A',
    loanTenureTier1Months: '6',
    loanTenureTier2Months: '9',
    maxLoanTier1: 'RM250,000 per person',
    maxLoanTier2: 'N/A',
    maxLoanTier3: 'N/A',
    maxLoanIndividual: 'RM250,000',
    storageFeeTier1: '~0.75',
    storageFeeTier2: '~0.75',
    prices: { '750': 386.16, '835': 427.23, '875': 447.53, '916': 463.11, '950': 489.07, '999': 514.57 }
  },
  {
    id: 'ARPG',
    name: 'Ar-Rahnu Public Gold',
    slug: 'ar-rahnu-public-gold',
    category: 'Dealer Emas',
    marginTier1Pct: 'Up to 80%',
    marginTier2Pct: 'N/A',
    loanTenureTier1Months: '6',
    loanTenureTier2Months: '12 (via partners)',
    maxLoanTier1: 'RM50,000 (guide)',
    maxLoanTier2: 'N/A',
    maxLoanTier3: 'N/A',
    maxLoanIndividual: 'N/A',
    storageFeeTier1: '~0.75',
    storageFeeTier2: '~0.75',
    prices: {}
  },
  {
    id: 'ARRHB',
    name: 'Ar-Rahnu RHB Islamic',
    slug: 'ar-rahnu-rhb-islamic',
    category: 'Bank',
    marginTier1Pct: '~70%',
    marginTier2Pct: 'N/A',
    loanTenureTier1Months: '6',
    loanTenureTier2Months: '12 (~extensions)',
    maxLoanTier1: '~RM50,000 per txn (est)',
    maxLoanTier2: 'N/A',
    maxLoanTier3: 'N/A',
    maxLoanIndividual: 'N/A',
    storageFeeTier1: '~0.65-0.80',
    storageFeeTier2: '~0.65-0.80',
    prices: {}
  },
  {
    id: 'ARSAHABAT',
    name: 'Ar-Rahnu Sahabat',
    slug: 'ar-rahnu-sahabat',
    category: 'Koperasi',
    marginTier1Pct: '60-65%',
    marginTier2Pct: '80%',
    loanTenureTier1Months: '6',
    loanTenureTier2Months: 'up to 12',
    maxLoanTier1: 'RM50,000 (non-member est)',
    maxLoanTier2: 'N/A',
    maxLoanTier3: 'RM150,000 (member)',
    maxLoanIndividual: 'N/A',
    storageFeeTier1: '0.65-0.75',
    storageFeeTier2: '0.75-0.85',
    prices: {}
  },
  {
    id: 'TEKUN',
    name: 'Ar-Rahnu TEKUN',
    slug: 'ar-rahnu-tekun',
    category: 'Agensi Kerajaan',
    marginTier1Pct: '70%',
    marginTier2Pct: '80%',
    loanTenureTier1Months: '6',
    loanTenureTier2Months: '18',
    maxLoanTier1: 'RM30,000/day (std)',
    maxLoanTier2: 'RM50,000/day (Mikro/Biz)',
    maxLoanTier3: 'N/A',
    maxLoanIndividual: 'N/A',
    storageFeeTier1: '0.5',
    storageFeeTier2: '0.75-0.85',
    prices: { '750': 378.99, '835': 421.1, '875': 442.16, '916': 463.22, '950': 480.06, '999': 505.33 }
  },
  {
    id: 'ARX',
    name: "Ar-Rahnu X'Change",
    slug: 'ar-rahnu-xchange',
    category: 'Syarikat Swasta',
    marginTier1Pct: '65%',
    marginTier2Pct: '80%',
    loanTenureTier1Months: '6',
    loanTenureTier2Months: '9 (with one renewal)',
    maxLoanTier1: 'RM10,000/day up to RM50,000 per txn (basic)',
    maxLoanTier2: 'N/A',
    maxLoanTier3: 'RM100,000/day (Az-Zahab)',
    maxLoanIndividual: 'N/A',
    storageFeeTier1: '0.65-0.75',
    storageFeeTier2: '0.75-0.85',
    prices: { '750': 407.86, '835': 453.18, '875': 475.84, '916': 498.49, '950': 516.62, '999': 543.81 }
  },
  {
    id: 'ARY',
    name: 'Ar-Rahnu YaPEIM',
    slug: 'ar-rahnu-yapeim',
    category: 'Yayasan',
    marginTier1Pct: '70%',
    marginTier2Pct: '80%',
    loanTenureTier1Months: '6',
    loanTenureTier2Months: 'up to 10',
    maxLoanTier1: 'RM25,000 (Prestij)',
    maxLoanTier2: 'RM75,000 (Prestij agg)',
    maxLoanTier3: 'RM75,000 (Bisnes txn)',
    maxLoanIndividual: 'RM150,000 (Bisnes agg)',
    storageFeeTier1: '0.9',
    storageFeeTier2: '1',
    prices: { '750': 393, '835': 437, '875': 458, '916': 479, '950': 497, '999': 523 }
  },
  {
    id: 'KOBANAS',
    name: 'KOBANAS Ar-Rahnu',
    slug: 'kobanas-ar-rahnu',
    category: 'Koperasi',
    marginTier1Pct: '~75%',
    marginTier2Pct: 'N/A',
    loanTenureTier1Months: '6',
    loanTenureTier2Months: '6+6',
    maxLoanTier1: 'RM50,000/day',
    maxLoanTier2: 'N/A',
    maxLoanTier3: 'N/A',
    maxLoanIndividual: 'N/A',
    storageFeeTier1: '~0.75',
    storageFeeTier2: '~0.75',
    prices: {}
  }
];

/**
 * Institusi rujukan sedia untuk digunakan. `HRGMS_CALCULATOR_REFERENCE_ROWS`
 * tidak menyimpan `storeId` kerana ia hanya bermakna selepas digabungkan
 * dengan stor HRGMS.
 */
export const HRGMS_CALCULATOR_INSTITUTIONS: HrgmsCalculatorInstitution[] =
  HRGMS_CALCULATOR_REFERENCE_ROWS.map(reference => ({ ...reference, storeId: null }));

// ---------------------------------------------------------------------------
// Gabungan dengan stor HRGMS (sumber harga sebenar aplikasi)
// ---------------------------------------------------------------------------

/**
 * Padanan institusi kalkulator rujukan → id institusi dalam stor HRGMS.
 * Kebanyakan institusi dipadankan secara automatik melalui slug, kemudian
 * nama. Hanya dua memerlukan pemetaan eksplisit kerana slug dan nama kedua
 * pihak berbeza sama sekali.
 */
const HRGMS_CALCULATOR_STORE_ID_OVERRIDES: Record<string, string> = {
  KOPETRO: 'hrgms-kopetro',
  ARKT: 'hrgms-tentera'
};

const normalizeHrgmsKey = (value: unknown): string =>
  String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

const toCalculatorInstitutionFromStore = (institution: HrgmsInstitution): HrgmsCalculatorInstitution => ({
  id: institution.id,
  name: institution.name,
  slug: institution.slug || institution.id,
  category: institution.category || 'Belum Dikategorikan',
  marginTier1Pct: `${Number(institution.margins?.tier1) || 0}%`,
  marginTier2Pct: `${Number(institution.margins?.tier2) || 0}%`,
  loanTenureTier1Months: String(Number(institution.terms?.tier1) || 0),
  loanTenureTier2Months: String(Number(institution.terms?.tier2) || 0),
  maxLoanTier1: institution.loanLimits?.tier1 || 'N/A',
  maxLoanTier2: institution.loanLimits?.tier2 || 'N/A',
  maxLoanTier3: institution.loanLimits?.tier3 || 'N/A',
  maxLoanIndividual: institution.loanLimits?.individual || 'N/A',
  storageFeeTier1: String(Number(institution.ujrahRates?.tier1) || 0),
  storageFeeTier2: String(Number(institution.ujrahRates?.tier2) || 0),
  prices: { ...(institution.prices || {}) },
  storeId: institution.id
});

const findStoreMatch = (
  reference: Omit<HrgmsCalculatorInstitution, 'storeId'>,
  storeInstitutions: HrgmsInstitution[]
): HrgmsInstitution | null => {
  const overrideId = HRGMS_CALCULATOR_STORE_ID_OVERRIDES[reference.id];
  if (overrideId) {
    const byId = storeInstitutions.find(institution => institution.id === overrideId);
    if (byId) return byId;
  }
  const targetSlug = normalizeHrgmsKey(reference.slug);
  const bySlug = storeInstitutions.find(institution => normalizeHrgmsKey(institution.slug) === targetSlug);
  if (bySlug) return bySlug;
  const targetName = normalizeHrgmsKey(reference.name);
  return storeInstitutions.find(institution => normalizeHrgmsKey(institution.name) === targetName) || null;
};

/**
 * Gabungkan peta harga per ketulenan. Harga stor diutamakan kerana ia
 * sumber sebenar aplikasi; harga rujukan mengisi ketulenan yang tiada
 * dalam stor supaya tiada data hilang.
 */
const mergeHrgmsPriceMaps = (
  storePrices: Partial<Record<HrgmsPurity, number>> | undefined,
  referencePrices: Partial<Record<HrgmsPurity, number>> | undefined
): Partial<Record<HrgmsPurity, number>> => {
  const result: Partial<Record<HrgmsPurity, number>> = {};
  HRGMS_CALCULATOR_PURITIES.forEach(purity => {
    const storePrice = Number(storePrices?.[purity]);
    const referencePrice = Number(referencePrices?.[purity]);
    const price = storePrice > 0 ? storePrice : referencePrice > 0 ? referencePrice : 0;
    if (price > 0) result[purity] = price;
  });
  return result;
};

/**
 * Gabungkan metadata kadar kalkulator rujukan dengan harga daripada stor
 * HRGMS. Harga stor diutamakan kerana ia adalah sumber sebenar aplikasi
 * yang boleh diaudit dan disunting; harga rujukan hanya digunakan sebagai
 * ganti apabila stor tiada harga bagi institusi tersebut.
 *
 * Institusi stor yang tidak disenaraikan kalkulator rujukan (contoh kedai
 * pajak gadai berlesen) tetap disertakan supaya data pengguna tidak
 * hilang daripada perbandingan.
 */
export const mergeHrgmsCalculatorInstitutions = (
  institutions: HrgmsInstitution[]
): HrgmsCalculatorInstitution[] => {
  const store = (Array.isArray(institutions) ? institutions : []).filter(
    institution => !institution.deletedAt
  );
  const claimed = new Set<string>();

  const merged = HRGMS_CALCULATOR_REFERENCE_ROWS.map(reference => {
    const match = findStoreMatch(reference, store);
    if (!match) return { ...reference, prices: { ...reference.prices }, storeId: null };
    claimed.add(match.id);
    return {
      ...reference,
      category: match.category || reference.category,
      prices: mergeHrgmsPriceMaps(match.prices, reference.prices),
      storeId: match.id
    };
  });

  store.forEach(institution => {
    if (claimed.has(institution.id)) return;
    merged.push(toCalculatorInstitutionFromStore(institution));
  });

  return merged;
};
