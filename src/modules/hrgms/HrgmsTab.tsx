/**
 * HRGMS — Harga Emas Malaysia System
 * Tab perbandingan harga marhun emas & anggaran pinjaman Ar-Rahnu Malaysia.
 *
 * Sumber rujukan antara muka: https://www.hargaemas.my/ar-rahnu
 * Semua teks dipaparkan dalam Bahasa Malaysia.
 */

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownUp,
  BadgePercent,
  Building2,
  Calculator,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  ExternalLink,
  Info,
  Layers,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X
} from 'lucide-react';
import {
  HRGMS_DEFAULT_PURITY,
  HRGMS_MAX_MARGIN_PERCENT,
  HRGMS_MIN_MARGIN_PERCENT,
  HRGMS_REFERENCE_INSTITUTIONS,
  HRGMS_TIER_OPTIONS,
  HRGMS_VISIBLE_PURITY_OPTIONS,
  buildHrgmsLoanEstimate,
  buildHrgmsSourceUrl,
  filterHrgmsInstitutions,
  formatHrgmsDateTime,
  formatHrgmsMoney,
  formatHrgmsNumber,
  getHrgmsAuditTrailLabel,
  getHrgmsCategoryOptions,
  getHrgmsInitials,
  getHrgmsPrice,
  getHrgmsPurityLabel,
  getHrgmsStateOptions,
  normalizeHrgmsPurity,
  normalizeHrgmsTier,
  resolveHrgmsTierEstimate,
  sortHrgmsInstitutionsByPurity,
  summarizeHrgmsPrices,
  type HrgmsInstitution,
  type HrgmsPurity,
  type HrgmsSettings,
  type HrgmsTierKey
} from './hrgmsData';
import {
  buildHrgmsCalculatorComparison,
  estimateHrgmsMonthlyStorageFee,
  mergeHrgmsCalculatorInstitutions,
  resolveHrgmsAutoTier,
  type HrgmsCalculatorInstitution,
  type HrgmsCalculatorItem
} from './hrgmsCalculator';

const PAGE_SIZE = 8;

const inputClass =
  'w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none transition-all focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500';
const labelClass = 'text-[11px] font-bold uppercase tracking-wide text-slate-500';

const cardClass =
  'rounded-2xl border border-slate-200 bg-white p-4 shadow-sm';

export type HrgmsTabProps = {
  institutions: HrgmsInstitution[];
  settings: HrgmsSettings;
  canManage: boolean;
  isDark: boolean;
  busy?: boolean;
  onRefresh: () => void | Promise<void>;
  onCreate: () => void;
  onEdit: (institution: HrgmsInstitution) => void;
  onDelete: (institution: HrgmsInstitution) => void;
  onReset: () => void;
};

const resolveExternalUrl = (url: unknown): string => {
  const raw = typeof url === 'string' ? url.trim() : '';
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) return raw;
  return `https://${raw}`;
};

export function HrgmsTab({
  institutions,
  settings,
  canManage,
  isDark,
  busy = false,
  onRefresh,
  onCreate,
  onEdit,
  onDelete,
  onReset
}: HrgmsTabProps) {
  const [purity, setPurity] = useState<HrgmsPurity>(() => normalizeHrgmsPurity(settings?.defaultPurity || HRGMS_DEFAULT_PURITY));
  const [tier, setTier] = useState<HrgmsTierKey>(() => normalizeHrgmsTier(settings?.defaultTier));
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('Semua');
  const [stateFilter, setStateFilter] = useState('Semua');
  const [onlyWithPrice, setOnlyWithPrice] = useState(true);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const [detailInstitutionId, setDetailInstitutionId] = useState<string | null>(null);
  const [calculatorInstitutionId, setCalculatorInstitutionId] = useState<string | null>(null);
  const [calculatorPurity, setCalculatorPurity] = useState<HrgmsPurity>(purity);
  const [calculatorWeight, setCalculatorWeight] = useState<string>(() => String(settings?.defaultWeightGrams || 10));
  const [calculatorTier, setCalculatorTier] = useState<HrgmsTierKey>(tier);

  const [isCompareMode, setIsCompareMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [compareItems, setCompareItems] = useState<HrgmsCalculatorItem[]>([]);

  useEffect(() => {
    setPurity(normalizeHrgmsPurity(settings?.defaultPurity || HRGMS_DEFAULT_PURITY));
    setTier(normalizeHrgmsTier(settings?.defaultTier));
  }, [settings?.defaultPurity, settings?.defaultTier]);

  const activeInstitutions = useMemo(
    () => institutions.filter(institution => !institution.deletedAt),
    [institutions]
  );

    /**
     * Set institusi kalkulator = 25 institusi rujukan digabung dengan harga
     * stor HRGMS. Hanya institusi yang mempunyai padanan stor boleh dipilih
     * daripada jadual harga, jadi ID stor digunakan untuk menandakan pilihan.
     */
    const calculatorUniverse = useMemo(
      () => mergeHrgmsCalculatorInstitutions(activeInstitutions),
      [activeInstitutions]
    );

    const storeSelectableIds = useMemo(
      () => calculatorUniverse.map(entry => entry.storeId).filter((id): id is string => Boolean(id)),
      [calculatorUniverse]
    );

    /** Peta id rekod stor → id institusi kalkulator (untuk checkbox jadual harga). */
    const calculatorIdByStoreId = useMemo(() => {
      const map = new Map<string, string>();
      calculatorUniverse.forEach(entry => {
        if (entry.storeId) map.set(entry.storeId, entry.id);
      });
      return map;
    }, [calculatorUniverse]);

    // Laman rujukan memilih SEMUA institusi secara lalai.
    const [selectionInitialised, setSelectionInitialised] = useState(false);
    useEffect(() => {
      if (selectionInitialised || calculatorUniverse.length === 0) return;
      setSelectedIds(calculatorUniverse.map(entry => entry.id));
      setSelectionInitialised(true);
    }, [selectionInitialised, calculatorUniverse]);

  const categoryOptions = useMemo(() => getHrgmsCategoryOptions(activeInstitutions), [activeInstitutions]);
  const stateOptions = useMemo(() => getHrgmsStateOptions(activeInstitutions), [activeInstitutions]);

  const filtered = useMemo(
    () => filterHrgmsInstitutions(activeInstitutions, {
      search: query,
      category: categoryFilter,
      state: stateFilter,
      purity,
      onlyWithPrice
    }),
    [activeInstitutions, query, categoryFilter, stateFilter, purity, onlyWithPrice]
  );

  const sorted = useMemo(
    () => sortHrgmsInstitutionsByPurity(filtered, purity, sortDirection),
    [filtered, purity, sortDirection]
  );

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = sorted.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const summary = useMemo(() => summarizeHrgmsPrices(activeInstitutions, purity), [activeInstitutions, purity]);

  const detailInstitution = useMemo(
    () => activeInstitutions.find(institution => institution.id === detailInstitutionId) || null,
    [activeInstitutions, detailInstitutionId]
  );
  const calculatorInstitution = useMemo(
    () => activeInstitutions.find(institution => institution.id === calculatorInstitutionId) || null,
    [activeInstitutions, calculatorInstitutionId]
  );

  const detailEstimate = useMemo(
    () => buildHrgmsLoanEstimate({
      institution: detailInstitution,
      purity: calculatorPurity,
      weightGrams: Number(calculatorWeight) || 0,
      tier: calculatorTier
    }),
    [detailInstitution, calculatorPurity, calculatorWeight, calculatorTier]
  );

  const calculatorComparison = useMemo(
    () => buildHrgmsCalculatorComparison({
      institutions: calculatorUniverse,
      selectedIds,
      items: compareItems
    }),
    [calculatorUniverse, selectedIds, compareItems]
  );

  const pricingInstitutionCount = useMemo(
    () => activeInstitutions.filter(institution => getHrgmsPrice(institution, purity) > 0).length,
    [activeInstitutions, purity]
  );

  const tierOptionsFor = (institution: HrgmsInstitution | null) => HRGMS_TIER_OPTIONS.map(option => ({
    ...option,
    estimate: resolveHrgmsTierEstimate(institution || activeInstitutions[0], option.key)
  }));

  const statCards = [
    {
      title: `Harga Tertinggi ${getHrgmsPurityLabel(purity)}`,
      value: summary.highest ? formatHrgmsMoney(summary.highest.price) : '-',
      hint: summary.highest ? summary.highest.institutionName : 'Tiada data',
      icon: <TrendingUp size={18} />,
      tone: 'border-emerald-200 bg-emerald-50 text-emerald-800'
    },
    {
      title: `Harga Terendah ${getHrgmsPurityLabel(purity)}`,
      value: summary.lowest ? formatHrgmsMoney(summary.lowest.price) : '-',
      hint: summary.lowest ? summary.lowest.institutionName : 'Tiada data',
      icon: <TrendingDown size={18} />,
      tone: 'border-amber-200 bg-amber-50 text-amber-900'
    },
    {
      title: `Purata Harga ${getHrgmsPurityLabel(purity)}`,
      value: summary.count > 0 ? formatHrgmsMoney(summary.average) : '-',
      hint: `${summary.count} institusi menawarkan`,
      icon: <Wallet size={18} />,
      tone: 'border-corporate-teal-200 bg-corporate-teal-50/70 text-corporate-teal-800'
    },
    {
      title: 'Institusi Berdaftar',
      value: `${pricingInstitutionCount}/${activeInstitutions.length}`,
      hint: `Harga ${getHrgmsPurityLabel(purity)} diterbitkan · ${HRGMS_REFERENCE_INSTITUTIONS.length} rujukan tambahan`,
      icon: <Building2 size={18} />,
      tone: 'border-slate-200 bg-slate-50 text-slate-700'
    }
  ];

  const toggleInstitution = (institutionId: string) => {
    setSelectionInitialised(true);
    setSelectedIds(previous =>
      previous.includes(institutionId)
        ? previous.filter(id => id !== institutionId)
        : [...previous, institutionId]
    );
  };

  const addCompareItem = () => {
    setCompareItems(previous => [
      ...previous,
      { id: `item-${Date.now()}-${previous.length}`, karat: HRGMS_DEFAULT_PURITY, weight: 0 }
    ]);
  };

  const updateCompareItem = (itemId: string, patch: Partial<Omit<HrgmsCalculatorItem, 'id'>>) => {
    setCompareItems(previous => previous.map(item => (item.id === itemId ? { ...item, ...patch } : item)));
  };

  const removeCompareItem = (itemId: string) => {
    setCompareItems(previous => previous.filter(item => item.id !== itemId));
  };

  const selectAll = () => {
    setSelectionInitialised(true);
    setSelectedIds(calculatorUniverse.map(entry => entry.id));
  };
  const clearSelection = () => {
    setSelectionInitialised(true);
    setSelectedIds([]);
  };

  const mutedText = isDark ? 'text-slate-500' : 'text-slate-600';
  const strongText = isDark ? 'text-slate-800' : 'text-white';

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* HERO */}
      <div className="relative overflow-hidden rounded-3xl border border-corporate-teal-800/40 bg-gradient-to-br from-slate-900 via-corporate-green-950 to-slate-900 p-6 text-white shadow-xl sm:p-8">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-corporate-teal-400/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-96 w-96 rounded-full bg-corporate-magenta-500/10 blur-3xl" />
        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-corporate-teal-500/30 bg-corporate-teal-950/80 px-3.5 py-1 text-xs font-bold text-corporate-teal-200 backdrop-blur-md">
              <Coins size={14} className="text-emerald-400" />
              <span>DIREKTORI · HARGA EMAS MALAYSIA (HRGMS)</span>
            </div>
            <h2 className="flex items-center gap-2.5 text-2xl font-black tracking-tight text-white sm:text-3xl">
              Perbandingan Ar-Rahnu Malaysia
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-300 sm:text-sm">
              Bandingkan kadar upah simpan dan nilai pinjaman dari pelbagai institusi Ar-Rahnu. Halaman ini membandingkan harga marhun emas 999 (24K) daripada pelbagai institusi Ar-Rahnu di Malaysia. Gunakan jadual di bawah untuk semak harga rujukan, kemudian buka kalkulator Ar-Rahnu untuk anggaran pinjaman. Anggaran bukan tawaran rasmi institusi.
            </p>
            <p className="mt-2 text-[11px] text-slate-400">
              Data dikemas kini: {formatHrgmsDateTime(settings?.priceUpdatedAt)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void onRefresh()}
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-md transition-all hover:bg-white/20 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
            >
              <RefreshCw size={15} className={busy ? 'animate-spin' : ''} />
              <span>{busy ? 'Memuat semula...' : 'Muat Semula'}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsCompareMode(open => !open)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold backdrop-blur-md transition-all active:scale-95 sm:text-sm ${
                isCompareMode
                  ? 'border-corporate-magenta-400/60 bg-corporate-magenta-500/30 text-white'
                  : 'border-white/15 bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Layers size={15} />
              <span>Kalkulator Perbandingan</span>
            </button>
            {canManage && (
              <>
                <button
                  type="button"
                  onClick={onReset}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-md transition-all hover:bg-white/20 active:scale-95 sm:text-sm"
                >
                  <RefreshCw size={15} />
                  <span>Tetapan Semula</span>
                </button>
                <button
                  type="button"
                  onClick={onCreate}
                  className="inline-flex items-center gap-2 rounded-xl border border-corporate-teal-400/50 bg-corporate-teal-600 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-corporate-teal-950/40 backdrop-blur-md transition-all hover:bg-corporate-teal-500 active:scale-95 sm:text-sm"
                >
                  <Plus size={16} />
                  <span>Tambah Institusi</span>
                </button>
              </>
            )}
          </div>
        </div>
        <p className="relative z-10 mt-5 text-xs text-teal-100">
          Pintasan: <span className="font-mono font-bold text-corporate-teal-300">Ctrl</span> + <span className="font-mono font-bold text-corporate-teal-300">K</span> untuk carian · <span className="font-mono font-bold text-corporate-teal-300">Alt</span> + <span className="font-mono font-bold text-corporate-teal-300">N</span> untuk institusi baharu
        </p>
      </div>

      {/* STAT CARDS */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map(card => (
          <div key={card.title} className={`rounded-2xl border p-4 shadow-sm ${card.tone}`}>
            <div className="flex items-start justify-between gap-2">
              <p className="text-[10px] font-bold uppercase tracking-wider opacity-80">{card.title}</p>
              <span className="opacity-70">{card.icon}</span>
            </div>
            <p className="mt-2 truncate font-mono text-xl font-black tracking-tight">{card.value}</p>
            <p className="mt-0.5 truncate text-[11px] font-semibold opacity-70">{card.hint}</p>
          </div>
        ))}
      </div>

      {/* PILIH JENIS EMAS */}
      <div className={cardClass}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="flex items-center gap-2 text-sm font-bold text-slate-800">
              <Coins size={16} className="text-corporate-teal-600" />
              Pilih Jenis Emas
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              HRGMS kini memfokuskan kepada emas 999 (24K). Harga rujukan marhun bagi setiap gram.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {HRGMS_VISIBLE_PURITY_OPTIONS.map(option => {
              const isActive = option.key === purity;
              const count = activeInstitutions.filter(institution => getHrgmsPrice(institution, option.key) > 0).length;
              return (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => { setPurity(option.key); setPage(1); }}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition-all active:scale-95 ${
                    isActive
                      ? 'border-corporate-teal-500 bg-corporate-teal-600 text-white shadow-md shadow-corporate-teal-950/20'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-corporate-teal-300 hover:bg-corporate-teal-50'
                  }`}
                >
                  {option.label}
                  <span className={`ml-2 rounded-full px-1.5 py-0.5 text-[10px] font-black ${isActive ? 'bg-white/20' : 'bg-slate-200 text-slate-600'}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* LANGKAH RINGKAS */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {[
          { step: 'Langkah 1', title: 'Pilih jenis emas', copy: 'Fokus emas 999 (24K) sahaja.' },
          { step: 'Langkah 2', title: 'Kira anggaran pinjaman', copy: 'Tekan Kira Pinjaman pada institusi pilihan.' },
          { step: 'Langkah 3', title: 'Cari cawangan rasmi', copy: 'Buka lokasi cawangan selepas banding nilai.' }
        ].map(item => (
          <div key={item.step} className={cardClass}>
            <p className="text-[10px] font-black uppercase tracking-wider text-corporate-magenta-600">{item.step}</p>
            <p className="mt-1 text-sm font-bold text-slate-800">{item.title}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{item.copy}</p>
          </div>
        ))}
      </div>

      {/* PENAPIS */}
      <div className={cardClass}>
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-end">
          <div className="flex-1 space-y-1.5">
            <label className={labelClass} htmlFor="hrgms-search-input">Carian</label>
            <div className="relative">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                id="hrgms-search-input"
                value={query}
                onChange={event => { setQuery(event.target.value); setPage(1); }}
                placeholder="Nama institusi, pengendali, kategori atau negeri"
                className={`${inputClass} pl-9`}
              />
            </div>
          </div>
          <div className="space-y-1.5 sm:w-48">
            <label className={labelClass} htmlFor="hrgms-category">Kategori</label>
            <select
              id="hrgms-category"
              value={categoryFilter}
              onChange={event => { setCategoryFilter(event.target.value); setPage(1); }}
              className={inputClass}
            >
              <option value="Semua">Semua kategori</option>
              {categoryOptions.map(category => <option key={category} value={category}>{category}</option>)}
            </select>
          </div>
          <div className="space-y-1.5 sm:w-44">
            <label className={labelClass} htmlFor="hrgms-state">Negeri</label>
            <select
              id="hrgms-state"
              value={stateFilter}
              onChange={event => { setStateFilter(event.target.value); setPage(1); }}
              className={inputClass}
            >
              <option value="Semua">Semua negeri</option>
              {stateOptions.map(state => <option key={state} value={state}>{state}</option>)}
            </select>
          </div>
          <div className="space-y-1.5 sm:w-44">
            <label className={labelClass} htmlFor="hrgms-tier">Tier Pinjaman</label>
            <select
              id="hrgms-tier"
              value={tier}
              onChange={event => setTier(normalizeHrgmsTier(event.target.value))}
              className={inputClass}
            >
              {HRGMS_TIER_OPTIONS.map(option => <option key={option.key} value={option.key}>{option.label}</option>)}
            </select>
          </div>
          <button
            type="button"
            onClick={() => setOnlyWithPrice(value => !value)}
            aria-pressed={onlyWithPrice}
            className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition-all active:scale-95 ${
              onlyWithPrice
                ? 'border-corporate-teal-400 bg-corporate-teal-50 text-corporate-teal-700'
                : 'border-slate-200 bg-slate-50 text-slate-500'
            }`}
          >
            <SlidersHorizontal size={14} />
            <span>Hanya ada harga {getHrgmsPurityLabel(purity)}</span>
          </button>
          <button
            type="button"
            onClick={() => setSortDirection(direction => (direction === 'desc' ? 'asc' : 'desc'))}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-600 transition-all hover:border-corporate-teal-300 active:scale-95"
          >
            <ArrowDownUp size={14} />
            <span>{sortDirection === 'desc' ? 'Harga tertinggi dahulu' : 'Harga terendah dahulu'}</span>
          </button>
        </div>
      </div>

      {/* KALKULATOR PERBANDINGAN */}
      {isCompareMode && (
        <div className={cardClass}>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="flex items-center gap-2 text-sm font-bold text-slate-800">
                <Calculator size={16} className="text-corporate-teal-600" />
                Kalkulator Perbandingan Ar-Rahnu
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Tambah item emas anda dan bandingkan pinjaman dari pelbagai institusi Ar-Rahnu.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-corporate-teal-50 px-3 py-1 text-[11px] font-bold text-corporate-teal-700">
                {selectedIds.length} dipilih
              </span>
              <button
                type="button"
                onClick={selectAll}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-600 transition-all hover:border-corporate-teal-300 active:scale-95"
              >
                Pilih Semua
              </button>
              <button
                type="button"
                onClick={clearSelection}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-600 transition-all hover:border-corporate-magenta-300 active:scale-95"
              >
                Kosongkan
              </button>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                Pilih Institusi Ar-Rahnu
              </p>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-600">
                <input
                  type="checkbox"
                  id="hrgms-select-all"
                  checked={calculatorUniverse.length > 0 && selectedIds.length === calculatorUniverse.length}
                  onChange={event => (event.target.checked ? selectAll() : clearSelection())}
                  className="h-4 w-4 rounded border-slate-300 text-corporate-teal-600 focus:ring-corporate-teal-500"
                />
                <span>Pilih Semua</span>
              </label>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2 xl:grid-cols-3">
              {calculatorUniverse.map(entry => (
                <label
                  key={entry.id}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs transition-colors ${
                    selectedIds.includes(entry.id)
                      ? 'border-corporate-teal-300 bg-white'
                      : 'border-slate-200 bg-white/60'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(entry.id)}
                    onChange={() => toggleInstitution(entry.id)}
                    aria-label={`Pilih ${entry.name}`}
                    className="h-4 w-4 shrink-0 rounded border-slate-300 text-corporate-teal-600 focus:ring-corporate-teal-500"
                  />
                  <span className="min-w-0 flex-1 truncate font-semibold text-slate-700">{entry.name}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Item Emas Anda</p>
              <button
                type="button"
                id="hrgms-add-item-btn"
                onClick={addCompareItem}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-corporate-teal-400/50 bg-corporate-teal-600 px-4 py-2 text-xs font-bold text-white shadow-md transition-all hover:bg-corporate-teal-500 active:scale-95"
              >
                <Plus size={15} />
                <span>Tambah Item</span>
              </button>
            </div>

            {compareItems.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-6 text-center text-xs text-slate-500">
                Belum ada item. Klik &quot;Tambah Item&quot; untuk mula.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {compareItems.map((item, index) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 bg-white p-3"
                    data-hrgms-item={item.id}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-700">Item {index + 1}</p>
                      <button
                        type="button"
                        onClick={() => removeCompareItem(item.id)}
                        aria-label={`Hapus item ${index + 1}`}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-500 transition-colors hover:bg-slate-100 hover:text-corporate-magenta-700"
                      >
                        <Trash2 size={13} />
                        <span>Hapus</span>
                      </button>
                    </div>
                    <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <label className={labelClass} htmlFor={`hrgms-item-karat-${item.id}`}>Karat</label>
                        <select
                          id={`hrgms-item-karat-${item.id}`}
                          className={`${inputClass} hrgms-item-karat`}
                          value={item.karat}
                          onChange={event => updateCompareItem(item.id, { karat: normalizeHrgmsPurity(event.target.value) })}
                        >
                          {HRGMS_VISIBLE_PURITY_OPTIONS.map(option => (
                            <option key={option.key} value={option.key}>{option.label}</option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <label className={labelClass} htmlFor={`hrgms-item-weight-${item.id}`}>Berat (gram)</label>
                        <input
                          id={`hrgms-item-weight-${item.id}`}
                          className={`${inputClass} hrgms-item-weight`}
                          type="number"
                          min={0}
                          step={0.01}
                          placeholder="0.00"
                          value={item.weight === 0 ? '' : String(item.weight)}
                          onChange={event => {
                            const next = Number(event.target.value);
                            updateCompareItem(item.id, { weight: Number.isFinite(next) && next > 0 ? next : 0 });
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Jumlah Item</p>
              <p className="mt-1 font-mono text-lg font-black text-slate-800">{calculatorComparison.itemCount}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Jumlah Berat</p>
              <p className="mt-1 font-mono text-lg font-black text-slate-800">{formatHrgmsNumber(calculatorComparison.totalWeight, 2)} g</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Nilai Emas</p>
              <p className="mt-1 font-mono text-lg font-black text-slate-800">{formatHrgmsMoney(calculatorComparison.totalGoldValue)}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Institusi</p>
              <p className="mt-1 font-mono text-lg font-black text-slate-800">{calculatorComparison.selectedCount}</p>
            </div>
          </div>

          <div className="mt-4">
            <p className="mb-2 text-sm font-bold text-slate-800">Keputusan Perbandingan</p>
            {calculatorComparison.itemCount === 0 || calculatorComparison.selectedCount === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
                Tambah item emas dan pilih Ar-Rahnu untuk melihat perbandingan.
              </p>
            ) : calculatorComparison.results.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
                Tiada data untuk institusi yang dipilih.
              </p>
            ) : (
              <>
                <p className="mb-3 text-[11px] leading-relaxed text-slate-500">
                  Pinjaman dikira atas nilai emas setiap institusi (harga marhun sendiri, atau purata semua institusi jika
                  tiada harga diterbitkan), diikuti margin auto Tier 1/Tier 2. Upah simpan = jumlah pinjaman ÷ 100 × kadar
                  upah sebulan. Disusun mengikut pinjaman tertinggi.
                </p>
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2" role="region" aria-label="Keputusan perbandingan Ar-Rahnu" tabIndex={0}>
                  {calculatorComparison.results.map((result, index) => (
                    <div
                      key={result.institutionId}
                      className={`rounded-2xl border p-4 sm:p-5 ${
                        index === 0 ? 'border-emerald-400 bg-white shadow-sm' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white p-1 text-[11px] font-black text-corporate-teal-700">
                          {getHrgmsInitials(result.institutionName)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-semibold text-slate-800">{result.institutionName}</h3>
                            {index === 0 && (
                              <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-white">
                                Pinjaman Tertinggi
                              </span>
                            )}
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                              Margin: {formatHrgmsNumber(result.marginPercent, 0)}%
                            </span>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                              Tier {result.tier}
                            </span>
                            {result.usedAveragePrice && (
                              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                                Harga purata
                              </span>
                            )}
                          </div>
                        </div>
                        <span className="font-mono text-xs font-bold text-slate-400">#{index + 1}</span>
                      </div>

                      <div className="mb-0 mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
                        <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Nilai Emas</p>
                          <p className="mt-0.5 font-mono text-sm font-black text-slate-800">{formatHrgmsMoney(result.goldValue)}</p>
                        </div>
                        <div className="rounded-xl border border-slate-800 bg-[#282828] px-3 py-2">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-300">Pinjaman</p>
                          <p className="mt-0.5 font-mono text-sm font-black text-white">{formatHrgmsMoney(result.loanAmount)}</p>
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Upah / Bulan</p>
                          <p className="mt-0.5 font-mono text-sm font-black text-slate-800">{formatHrgmsMoney(result.storageFeeMonthly)}</p>
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Tempoh</p>
                          <p className="mt-0.5 font-mono text-sm font-black text-slate-800">
                            {result.loanTenure ? `${result.loanTenure} bulan` : result.tenureLabel}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[10px] leading-relaxed text-slate-500">
                          Harga marhun {formatHrgmsMoney(result.pricePerGram)}/g · Margin Tier 1 {formatHrgmsNumber(result.marginTier1Percent, 0)}% ·
                          {' '}had individu {result.maxLoanIndividual || 'N/A'}
                        </p>
                        {(() => {
                          const link = result.slug
                            ? buildHrgmsSourceUrl(result.slug)
                            : resolveExternalUrl(
                                activeInstitutions.find(institution => institution.id === result.storeId)?.branchUrl ||
                                activeInstitutions.find(institution => institution.id === result.storeId)?.officialUrl ||
                                ''
                              );
                          return link ? (
                            <a
                              href={link}
                              target="_blank"
                              rel="noreferrer noopener"
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-corporate-teal-700 transition-colors hover:text-corporate-teal-500"
                            >
                              <span>Lihat butiran lengkap</span>
                              <ExternalLink size={12} />
                            </a>
                          ) : null;
                        })()}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* JADUAL HARGA */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-2 border-b border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-slate-800">Senarai Harga Ar-Rahnu</p>
            <p className="mt-0.5 text-xs text-slate-500">
              Harga rujukan marhun (RM/gram) bagi 999 (24K). Klik Butiran untuk maklumat penuh institusi.
            </p>
          </div>
          <span className="text-[11px] font-semibold text-slate-500">
            {sorted.length} daripada {activeInstitutions.length} institusi
          </span>
        </div>

        <div className="overflow-x-auto custom-scrollbar" role="region" aria-label="Senarai harga Ar-Rahnu" tabIndex={0}>
          <table className="w-full min-w-max border-collapse text-left whitespace-nowrap">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                {isCompareMode && <th className="px-3 py-3">Pilih</th>}
                <th className="px-3 py-3">Institusi</th>
                <th className="px-3 py-3">Kategori</th>
                {HRGMS_VISIBLE_PURITY_OPTIONS.map(option => (
                  <th key={option.key} className={`px-3 py-3 text-right ${option.key === purity ? 'text-corporate-teal-700' : ''}`}>
                    {option.shortLabel}
                  </th>
                ))}
                <th className="px-3 py-3 text-right">Margin T1 / T2</th>
                <th className="px-3 py-3 text-right">Upah T1 / T2</th>
                <th className="px-3 py-3 text-right">Tempoh T1 / T2</th>
                <th className="px-3 py-3 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginated.length === 0 && (
                <tr>
                  <td colSpan={6 + HRGMS_VISIBLE_PURITY_OPTIONS.length + (isCompareMode ? 1 : 0)} className="p-8 text-center text-slate-600">
                    Tiada institusi ditemui. Ubah penapis atau tambah institusi baharu.
                  </td>
                </tr>
              )}
              {paginated.map(institution => {
                const tier1 = resolveHrgmsTierEstimate(institution, 'tier1');
                const tier2 = resolveHrgmsTierEstimate(institution, 'tier2');
                const branchUrl = resolveExternalUrl(institution.branchUrl || institution.officialUrl);
                return (
                  <tr key={institution.id} className="hover:bg-slate-50/50">
                    {isCompareMode && (
                      <td className="px-3 py-3">
                        <input
                          type="checkbox"
                          checked={calculatorIdByStoreId.has(institution.id)
                            ? selectedIds.includes(calculatorIdByStoreId.get(institution.id) as string)
                            : false}
                          disabled={!calculatorIdByStoreId.has(institution.id)}
                          onChange={() => {
                            const calculatorId = calculatorIdByStoreId.get(institution.id);
                            if (calculatorId) toggleInstitution(calculatorId);
                          }}
                          aria-label={`Pilih ${institution.name}`}
                          className="h-4 w-4 rounded border-slate-300 text-corporate-teal-600 focus:ring-corporate-teal-500 disabled:opacity-40"
                        />
                      </td>
                    )}
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-corporate-teal-600 to-corporate-green-700 text-[11px] font-black text-white">
                          {getHrgmsInitials(institution.shortName || institution.name)}
                        </span>
                        <div className="min-w-0">
                          <p className="max-w-[240px] truncate text-sm font-bold text-slate-800">{institution.name}</p>
                          <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
                            <span className="truncate">{institution.state}</span>
                            {!institution.tierDataVerified && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800" title="Data tier menggunakan nilai lalai industri">
                                <AlertTriangle size={10} /> Lalai
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs font-semibold text-slate-600">{institution.category}</td>
                    {HRGMS_VISIBLE_PURITY_OPTIONS.map(option => {
                      const price = getHrgmsPrice(institution, option.key);
                      const isActive = option.key === purity;
                      return (
                        <td
                          key={option.key}
                          className={`px-3 py-3 text-right font-mono text-sm ${
                            isActive ? 'bg-corporate-teal-50/60 font-black text-corporate-teal-800' : 'text-slate-700'
                          }`}
                        >
                          {price > 0 ? formatHrgmsNumber(price, 2) : <span className="text-slate-300">—</span>}
                        </td>
                      );
                    })}
                    <td className="px-3 py-3 text-right font-mono text-sm text-slate-700">
                      {formatHrgmsNumber(tier1.marginPercent, 0)}% / {formatHrgmsNumber(tier2.marginPercent, 0)}%
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-sm text-slate-700">
                      {formatHrgmsNumber(tier1.ujrahRatePerHundred, 2)} / {formatHrgmsNumber(tier2.ujrahRatePerHundred, 2)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-sm text-slate-700">
                      {tier1.termMonths} / {tier2.termMonths}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setDetailInstitutionId(institution.id);
                            setCalculatorPurity(purity);
                            setCalculatorTier(tier);
                          }}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 transition-all hover:border-corporate-teal-300 hover:text-corporate-teal-700 active:scale-95"
                        >
                          Butiran
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCalculatorInstitutionId(institution.id);
                            setDetailInstitutionId(institution.id);
                            setCalculatorPurity(purity);
                            setCalculatorTier(tier);
                          }}
                          className="rounded-lg border border-corporate-teal-400/50 bg-corporate-teal-50 px-2.5 py-1.5 text-[11px] font-bold text-corporate-teal-700 transition-all hover:bg-corporate-teal-100 active:scale-95"
                        >
                          Kira Pinjaman
                        </button>
                        {branchUrl && (
                          <a
                            href={branchUrl}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 transition-all hover:border-corporate-teal-300 hover:text-corporate-teal-700 active:scale-95"
                          >
                            <MapPin size={12} />
                            <span>Cawangan</span>
                          </a>
                        )}
                        {canManage && (
                          <>
                            <button
                              type="button"
                              onClick={() => onEdit(institution)}
                              aria-label={`Kemas kini ${institution.name}`}
                              className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-500 transition-all hover:border-corporate-teal-300 hover:text-corporate-teal-700 active:scale-95"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDelete(institution)}
                              aria-label={`Padam ${institution.name}`}
                              className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-500 transition-all hover:border-corporate-magenta-300 hover:text-corporate-magenta-700 active:scale-95"
                            >
                              <Trash2 size={13} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-4 py-3">
            <p className="text-[11px] text-slate-500">
              Halaman {currentPage} daripada {totalPages}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage(value => Math.max(1, value - 1))}
                disabled={currentPage <= 1}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-600 transition-all hover:border-corporate-teal-300 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ChevronLeft size={13} /> Sebelum
              </button>
              <button
                type="button"
                onClick={() => setPage(value => Math.min(totalPages, value + 1))}
                disabled={currentPage >= totalPages}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-600 transition-all hover:border-corporate-teal-300 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Seterusnya <ChevronRight size={13} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* RUJUKAN TAMBAHAN */}
      <div className={cardClass}>
        <details>
          <summary className="cursor-pointer select-none text-sm font-bold text-slate-800">
            <span className="inline-flex items-center gap-2">
              <Info size={16} className="text-corporate-teal-600" />
              Institusi Rujukan Tambahan ({HRGMS_REFERENCE_INSTITUTIONS.length})
            </span>
          </summary>
          <p className="mt-2 text-xs text-slate-500">
            Institusi ini tersenarai dalam direktori Ar-Rahnu Malaysia tetapi tidak menerbitkan harga marhun harian. Ia dipaparkan sebagai rujukan sahaja dan tidak digunakan dalam pengiraan pinjaman.
          </p>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {HRGMS_REFERENCE_INSTITUTIONS.map(reference => (
              <div key={reference.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <p className="text-sm font-bold text-slate-800">{reference.name}</p>
                <p className="mt-0.5 text-[11px] font-semibold text-corporate-teal-700">{reference.category}</p>
                <p className="mt-0.5 text-[11px] text-slate-500">{reference.operator}</p>
              </div>
            ))}
          </div>
        </details>
      </div>

      {/* BUTIRAN INSTITUSI */}
      {detailInstitution && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Butiran ${detailInstitution.name}`}
          className="fixed inset-0 z-[58] flex items-center justify-center bg-slate-900/70 p-2 backdrop-blur-sm animate-in fade-in duration-200 sm:p-4"
          onClick={() => { setDetailInstitutionId(null); setCalculatorInstitutionId(null); }}
        >
          <div
            className="max-h-[92dvh] w-full max-w-3xl overflow-y-auto custom-scrollbar rounded-2xl bg-white shadow-2xl"
            onClick={event => event.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-slate-100 bg-white px-5 py-4">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-corporate-teal-600 to-corporate-green-700 text-sm font-black text-white">
                  {getHrgmsInitials(detailInstitution.shortName || detailInstitution.name)}
                </span>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-corporate-magenta-600">
                    Butiran Pinjaman Ar-Rahnu
                  </p>
                  <h3 className="text-lg font-black tracking-tight text-slate-800">{detailInstitution.name}</h3>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {detailInstitution.category} · {detailInstitution.operator || 'Pengendali tidak dinyatakan'} · {detailInstitution.state}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => { setDetailInstitutionId(null); setCalculatorInstitutionId(null); }}
                aria-label="Tutup butiran institusi"
                className="rounded-lg border border-slate-200 bg-slate-50 p-2 text-slate-500 transition-all hover:text-corporate-magenta-700 active:scale-95"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-5 px-5 py-4">
              {!detailInstitution.tierDataVerified && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11px] font-semibold text-amber-900">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                  <span>Institusi ini tidak menerbitkan halaman butiran rasmi. Margin, tempoh dan kadar upah simpan menggunakan nilai lalai industri — sahkan dengan cawangan sebelum membuat keputusan.</span>
                </div>
              )}

              {/* Harga Emas Semasa */}
              <div>
                <p className="mb-2 text-sm font-bold text-slate-800">Harga Emas Semasa</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                  {HRGMS_VISIBLE_PURITY_OPTIONS.map(option => {
                    const price = getHrgmsPrice(detailInstitution, option.key);
                    return (
                      <div key={option.key} className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-center">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{option.label}</p>
                        <p className={`mt-1 font-mono text-sm font-black ${price > 0 ? 'text-slate-800' : 'text-slate-300'}`}>
                          {price > 0 ? formatHrgmsNumber(price, 2) : '—'}
                        </p>
                        <p className="text-[10px] text-slate-400">RM/gram</p>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-[10px] text-slate-400">
                  Dikemas kini {formatHrgmsDateTime(detailInstitution.priceUpdatedAt)} · Sumber: {buildHrgmsSourceUrl(detailInstitution.slug)}
                </p>
              </div>

              {/* Butiran Pinjaman */}
              <div>
                <p className="mb-2 text-sm font-bold text-slate-800">Butiran Pinjaman</p>
                <div className="overflow-x-auto custom-scrollbar" role="region" aria-label="Butiran pinjaman" tabIndex={0}>
                  <table className="w-full min-w-max border-collapse text-left whitespace-nowrap">
                    <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-3 py-2">Pakej</th>
                        <th className="px-3 py-2 text-right">Margin</th>
                        <th className="px-3 py-2 text-right">Tempoh</th>
                        <th className="px-3 py-2 text-right">Upah / RM100 / Bulan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {HRGMS_TIER_OPTIONS.map(option => {
                        const estimate = resolveHrgmsTierEstimate(detailInstitution, option.key);
                        return (
                          <tr key={option.key}>
                            <td className="px-3 py-2.5">
                              <p className="text-sm font-bold text-slate-800">{estimate.tierLabel}</p>
                              <p className="text-[11px] text-slate-500">{option.description}</p>
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-sm font-bold text-corporate-teal-700">
                              {formatHrgmsNumber(estimate.marginPercent, 0)}%
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-sm text-slate-700">
                              {estimate.termMonths} bulan
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-sm text-slate-700">
                              RM {formatHrgmsNumber(estimate.ujrahRatePerHundred, 2)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Had Maksimum Pinjaman */}
              <div>
                <p className="mb-2 text-sm font-bold text-slate-800">Had Maksimum Pinjaman</p>
                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {[
                    { label: 'Tier 1 (Asas)', value: detailInstitution.loanLimits?.tier1 },
                    { label: 'Tier 2 (Lanjutan)', value: detailInstitution.loanLimits?.tier2 },
                    { label: 'Tier 3 (Premium)', value: detailInstitution.loanLimits?.tier3 },
                    { label: 'Individu', value: detailInstitution.loanLimits?.individual },
                    { label: 'Syarikat', value: detailInstitution.loanLimits?.company }
                  ].map(item => (
                    <div key={item.label} className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2">
                      <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{item.label}</dt>
                      <dd className="text-xs font-semibold text-slate-800">{item.value || 'Tidak dinyatakan'}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              {/* Maklumat Tambahan */}
              <div>
                <p className="mb-2 text-sm font-bold text-slate-800">Maklumat Tambahan</p>
                <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {[
                    { label: 'Keahlian Diperlukan', value: detailInstitution.additionalInfo?.membershipRequired },
                    { label: 'Terima Barangan Bertatahkan', value: detailInstitution.additionalInfo?.acceptsEmbellished },
                    { label: 'Terima Jongkong / Syiling Emas', value: detailInstitution.additionalInfo?.acceptsBullion },
                    { label: 'Warganegara Malaysia Sahaja', value: detailInstitution.additionalInfo?.malaysianCitizenOnly }
                  ].map(item => (
                    <div key={item.label} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
                      <dt className="text-[11px] font-semibold text-slate-600">{item.label}</dt>
                      <dd>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                          item.value ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'
                        }`}>
                          {item.value ? 'Ya' : 'Tidak'}
                        </span>
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              {/* Kalkulator */}
              <div className="rounded-2xl border border-corporate-teal-200 bg-corporate-teal-50/50 p-4">
                <p className="flex items-center gap-2 text-sm font-bold text-slate-800">
                  <Calculator size={16} className="text-corporate-teal-600" />
                  Kira anggaran pinjaman
                </p>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  Berdasarkan harga emas {detailInstitution.shortName || detailInstitution.name} hari ini.
                </p>

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <label className={labelClass} htmlFor="hrgms-calc-purity">Karat</label>
                    <select
                      id="hrgms-calc-purity"
                      value={calculatorPurity}
                      onChange={event => setCalculatorPurity(normalizeHrgmsPurity(event.target.value))}
                      className={inputClass}
                    >
                      {HRGMS_VISIBLE_PURITY_OPTIONS.map(option => (
                        <option key={option.key} value={option.key} disabled={getHrgmsPrice(detailInstitution, option.key) <= 0}>
                          {option.label}{getHrgmsPrice(detailInstitution, option.key) <= 0 ? ' — tiada data' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className={labelClass} htmlFor="hrgms-calc-weight">Berat (gram)</label>
                    <input
                      id="hrgms-calc-weight"
                      type="number"
                      min={0.1}
                      step={0.1}
                      value={calculatorWeight}
                      onChange={event => setCalculatorWeight(event.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className={labelClass} htmlFor="hrgms-calc-tier">Tempoh / Tier</label>
                    <select
                      id="hrgms-calc-tier"
                      value={calculatorTier}
                      onChange={event => setCalculatorTier(normalizeHrgmsTier(event.target.value))}
                      className={inputClass}
                    >
                      {tierOptionsFor(detailInstitution).map(option => (
                        <option key={option.key} value={option.key}>
                          {option.estimate.tierLabel} · {option.estimate.termMonths} bulan
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {!detailEstimate.available ? (
                  <p className="mt-3 rounded-xl border border-dashed border-slate-300 bg-white px-3.5 py-3 text-xs text-slate-500">
                    {detailEstimate.message || 'Sila isi berat emas untuk lihat anggaran.'}
                  </p>
                ) : (
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {[
                      { label: 'Harga Rujukan', value: `${formatHrgmsMoney(detailEstimate.pricePerGram)}/g`, tone: 'text-slate-800' },
                      { label: 'Nilai Marhun', value: formatHrgmsMoney(detailEstimate.marhunValue), tone: 'text-slate-800' },
                      { label: 'Margin', value: `${formatHrgmsNumber(detailEstimate.marginPercent, 0)}%`, tone: 'text-slate-800' },
                      { label: 'Anggaran Pinjaman', value: formatHrgmsMoney(detailEstimate.financing), tone: 'text-corporate-teal-800' },
                      { label: 'Upah Simpan', value: formatHrgmsMoney(detailEstimate.ujrah), tone: 'text-slate-800' },
                      { label: 'Jumlah Bayaran', value: formatHrgmsMoney(detailEstimate.totalPayable), tone: 'text-slate-800' }
                    ].map(item => (
                      <div key={item.label} className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{item.label}</p>
                        <p className={`mt-0.5 font-mono text-sm font-black ${item.tone}`}>{item.value}</p>
                      </div>
                    ))}
                  </div>
                )}
                {detailEstimate.available && (
                  <p className="mt-2 text-[10px] text-slate-500">
                    Upah simpan: nilai marhun · 100 × RM{formatHrgmsNumber(detailEstimate.ujrahRatePerHundred, 2)} × {detailEstimate.termMonths} bulan
                    {' '}= {formatHrgmsMoney(detailEstimate.ujrah)} ({formatHrgmsMoney(detailEstimate.effectiveMonthlyUjrah)} sebulan).
                  </p>
                )}
                <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
                  Anggaran berdasarkan harga, margin tier dan upah simpan institusi ini. Bukan kelulusan pinjaman; nilai akhir tertakluk ujian emas, polisi cawangan dan had pinjaman.
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  {resolveExternalUrl(detailInstitution.branchUrl || detailInstitution.officialUrl) && (
                    <a
                      href={resolveExternalUrl(detailInstitution.branchUrl || detailInstitution.officialUrl)}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-2 rounded-xl border border-corporate-teal-400/50 bg-corporate-teal-600 px-3.5 py-2 text-xs font-bold text-white transition-all hover:bg-corporate-teal-500 active:scale-95"
                    >
                      <MapPin size={14} />
                      <span>Cari cawangan</span>
                    </a>
                  )}
                  <a
                    href={buildHrgmsSourceUrl(detailInstitution.slug)}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-600 transition-all hover:border-corporate-teal-300 active:scale-95"
                  >
                    <ExternalLink size={14} />
                    <span>Bandingkan dengan institusi lain</span>
                  </a>
                </div>
              </div>

              {/* Nota */}
              {detailInstitution.notes?.length > 0 && (
                <div>
                  <p className="mb-2 text-sm font-bold text-slate-800">Nota</p>
                  <ul className="space-y-1.5">
                    {detailInstitution.notes.map((note, index) => (
                      <li key={`${detailInstitution.id}-note-${index}`} className="flex items-start gap-2 text-xs leading-relaxed text-slate-600">
                        <Info size={13} className="mt-0.5 shrink-0 text-corporate-teal-600" />
                        <span>{note}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Jejak Audit</p>
                <p className="text-[11px] font-semibold text-slate-700">{getHrgmsAuditTrailLabel(detailInstitution)}</p>
                <p className="mt-0.5 text-[10px] text-slate-400">
                  Jenis rekod: {detailInstitution.recordType || 'hrgms_institution'} · ID: {detailInstitution.id}
                </p>
              </div>
            </div>

            <div className="sticky bottom-0 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-white px-5 py-3">
              {canManage && (
                <>
                  <button
                    type="button"
                    onClick={() => { setDetailInstitutionId(null); setCalculatorInstitutionId(null); onEdit(detailInstitution); }}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-600 transition-all hover:border-corporate-teal-300 active:scale-95"
                  >
                    <Pencil size={14} />
                    <span>Kemas kini</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setDetailInstitutionId(null); setCalculatorInstitutionId(null); onDelete(detailInstitution); }}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-600 transition-all hover:border-corporate-magenta-300 hover:text-corporate-magenta-700 active:scale-95"
                  >
                    <Trash2 size={14} />
                    <span>Padam</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => { setDetailInstitutionId(null); setCalculatorInstitutionId(null); }}
                className="inline-flex items-center gap-2 rounded-xl border border-corporate-teal-400/50 bg-corporate-teal-600 px-4 py-2 text-xs font-bold text-white transition-all hover:bg-corporate-teal-500 active:scale-95"
              >
                <Check size={14} />
                <span>Selesai</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LEGENDA */}
      <div className={`flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] ${mutedText}`}>
        <span className="inline-flex items-center gap-1.5">
          <BadgePercent size={13} className="text-corporate-teal-600" />
          Margin = peratus nilai marhun yang dibiayai (had {HRGMS_MIN_MARGIN_PERCENT}%–{HRGMS_MAX_MARGIN_PERCENT}%).
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Wallet size={13} className="text-corporate-teal-600" />
          Upah simpan = sewa penyimpanan marhun (RM per RM100 nilai marhun sebulan).
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Coins size={13} className="text-corporate-teal-600" />
          Harga rujukan institusi, bukan harga jualan emas fizikal.
        </span>
      </div>
    </div>
  );
}

export default HrgmsTab;
