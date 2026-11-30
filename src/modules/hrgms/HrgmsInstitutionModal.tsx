/**
 * HRGMS — Borang selenggara institusi Ar-Rahnu.
 *
 * Borang ini menyelenggara data rujukan harga marhun (RM/gram), margin tier,
 * tempoh pinjaman, kadar upah simpan (RM per RM100 marhun/bulan), had maksimum
 * pinjaman dan maklumat tambahan institusi. Semua nilai disimpan sebagai data
 * rujukan dalaman — bukan tawaran rasmi institusi.
 */

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, Check, Info, Plus, Trash2, X } from 'lucide-react';
import {
  HRGMS_DEFAULT_PURITY,
  HRGMS_MAX_MARGIN_PERCENT,
  HRGMS_MAX_TERM_MONTHS,
  HRGMS_MAX_UJRAH_RATE,
  HRGMS_MIN_MARGIN_PERCENT,
  HRGMS_MIN_TERM_MONTHS,
  HRGMS_MIN_UJRAH_RATE,
  HRGMS_PURITY_OPTIONS,
  HRGMS_PURITIES,
  HRGMS_TIER_OPTIONS,
  createEmptyHrgmsInstitution,
  getHrgmsInstitutionLabel,
  type HrgmsInstitution,
  type HrgmsTierKey
} from './hrgmsData';

export type HrgmsInstitutionModalProps = {
  initialData: HrgmsInstitution | null;
  institutions: HrgmsInstitution[];
  onClose: () => void;
  onSave: (institution: HrgmsInstitution) => void;
};

type HrgmsFormState = {
  name: string;
  shortName: string;
  slug: string;
  category: string;
  operator: string;
  state: string;
  prices: Record<string, string>;
  margins: Record<HrgmsTierKey, string>;
  terms: Record<HrgmsTierKey, string>;
  ujrahRates: Record<HrgmsTierKey, string>;
  loanLimits: Record<string, string>;
  membershipRequired: boolean;
  acceptsEmbellished: boolean;
  acceptsBullion: boolean;
  malaysianCitizenOnly: boolean;
  notes: string[];
  branchUrl: string;
  officialUrl: string;
  tierDataVerified: boolean;
};

const fieldClass =
  'w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none transition-all focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500';
const labelClass = 'text-[11px] font-bold uppercase tracking-wide text-slate-500';
const sectionClass = 'rounded-2xl border border-slate-200 bg-slate-50/60 p-4';

const slugify = (value: string): string =>
  String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const toFormState = (institution: HrgmsInstitution | null): HrgmsFormState => {
  const base = institution || createEmptyHrgmsInstitution();
  const prices: Record<string, string> = {};
  HRGMS_PURITIES.forEach(purity => {
    const value = base.prices?.[purity];
    prices[purity] = Number.isFinite(value) && (value as number) > 0 ? String(value) : '';
  });
  const tierRecord = (source: Record<string, unknown>): Record<HrgmsTierKey, string> => ({
    tier1: Number.isFinite(source?.tier1) ? String(source.tier1) : '',
    tier2: Number.isFinite(source?.tier2) ? String(source.tier2) : '',
    tier3: Number.isFinite(source?.tier3) ? String(source.tier3) : ''
  });
  return {
    name: base.name || '',
    shortName: base.shortName || '',
    slug: base.slug || '',
    category: base.category || 'Koperasi',
    operator: base.operator || '',
    state: base.state || 'Kebangsaan',
    prices,
    margins: tierRecord(base.margins as unknown as Record<string, unknown>),
    terms: tierRecord(base.terms as unknown as Record<string, unknown>),
    ujrahRates: tierRecord(base.ujrahRates as unknown as Record<string, unknown>),
    loanLimits: {
      tier1: base.loanLimits?.tier1 || '',
      tier2: base.loanLimits?.tier2 || '',
      tier3: base.loanLimits?.tier3 || '',
      individual: base.loanLimits?.individual || '',
      company: base.loanLimits?.company || ''
    },
    membershipRequired: Boolean(base.additionalInfo?.membershipRequired),
    acceptsEmbellished: Boolean(base.additionalInfo?.acceptsEmbellished),
    acceptsBullion: Boolean(base.additionalInfo?.acceptsBullion),
    malaysianCitizenOnly: Boolean(base.additionalInfo?.malaysianCitizenOnly),
    notes: Array.isArray(base.notes) && base.notes.length > 0 ? base.notes : [''],
    branchUrl: base.branchUrl || '',
    officialUrl: base.officialUrl || '',
    tierDataVerified: base.tierDataVerified !== false
  };
};

const toNumber = (value: string): number => {
  const parsed = Number(String(value ?? '').replace(/,/g, '').trim());
  return Number.isFinite(parsed) ? parsed : 0;
};

export function HrgmsInstitutionModal({ initialData, institutions, onClose, onSave }: HrgmsInstitutionModalProps) {
  const [form, setForm] = useState<HrgmsFormState>(() => toFormState(initialData));
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    setForm(toFormState(initialData));
    setSubmitted(false);
  }, [initialData]);

  const categoryOptions = useMemo(() => {
    const values = new Set<string>();
    (institutions || []).forEach(item => {
      const category = String(item.category || '').trim();
      if (category) values.add(category);
    });
    ['Bank', 'Koperasi', 'Syarikat Swasta', 'Agensi Kerajaan', 'Pajak Gadai'].forEach(value => values.add(value));
    return [...values].sort();
  }, [institutions]);

  const stateOptions = useMemo(() => {
    const values = new Set<string>();
    (institutions || []).forEach(item => {
      const state = String(item.state || '').trim();
      if (state) values.add(state);
    });
    ['Kebangsaan', 'Selangor', 'Kuala Lumpur', 'Johor', 'Kelantan', 'Terengganu', 'Pulau Pinang', 'Perak', 'Sabah', 'Sarawak'].forEach(value => values.add(value));
    return [...values].sort();
  }, [institutions]);

  const nameKey = form.name.trim().replace(/\s+/g, ' ').toLowerCase();
  const slugValue = form.slug.trim() || slugify(form.name);
  const duplicateName = Boolean(nameKey) && (institutions || []).some(item =>
    item.id !== initialData?.id && !item.deletedAt && item.name.trim().toLowerCase() === nameKey
  );
  const duplicateSlug = Boolean(slugValue) && (institutions || []).some(item =>
    item.id !== initialData?.id && !item.deletedAt && String(item.slug || '').trim().toLowerCase() === slugValue.toLowerCase()
  );

  const priceValues = HRGMS_PURITIES.reduce<Record<string, number>>((accumulator, purity) => {
    const parsed = toNumber(form.prices[purity]);
    if (parsed > 0) accumulator[purity] = parsed;
    return accumulator;
  }, {});
  const priceCount = Object.keys(priceValues).length;

  const margins = HRGMS_TIER_OPTIONS.reduce<Record<HrgmsTierKey, number>>((accumulator, tier) => {
    accumulator[tier.key] = toNumber(form.margins[tier.key]);
    return accumulator;
  }, { tier1: 0, tier2: 0, tier3: 0 });
  const marginInvalid = HRGMS_TIER_OPTIONS.some(tier =>
    margins[tier.key] < HRGMS_MIN_MARGIN_PERCENT || margins[tier.key] > HRGMS_MAX_MARGIN_PERCENT
  );

  const nameError = !nameKey ? 'Nama institusi wajib diisi.' : duplicateName ? 'Nama institusi sudah digunakan.' : '';
  const slugError = duplicateSlug ? 'Slug institusi sudah digunakan.' : '';
  const priceError = priceCount === 0 ? 'Sekurang-kurangnya satu harga marhun (RM/gram) perlu diisi.' : '';
  const marginError = marginInvalid
    ? `Margin setiap tier mesti antara ${HRGMS_MIN_MARGIN_PERCENT}% dan ${HRGMS_MAX_MARGIN_PERCENT}% (had sistem).`
    : '';
  const blocked = Boolean(nameError || slugError || priceError || marginError);

  const setValue = (key: keyof HrgmsFormState, value: unknown) =>
    setForm(previous => ({ ...previous, [key]: value }));
  const setTierValue = (group: 'margins' | 'terms' | 'ujrahRates', tier: HrgmsTierKey, value: string) =>
    setForm(previous => ({ ...previous, [group]: { ...previous[group], [tier]: value } }));
  const setLimit = (key: string, value: string) =>
    setForm(previous => ({ ...previous, loanLimits: { ...previous.loanLimits, [key]: value } }));

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (blocked) return;
    const timestamp = new Date().toISOString();
    const institution: HrgmsInstitution = {
      ...(initialData || createEmptyHrgmsInstitution()),
      id: initialData?.id || '',
      slug: slugValue,
      name: form.name.trim().replace(/\s+/g, ' '),
      shortName: form.shortName.trim().replace(/\s+/g, ' ') || form.name.trim(),
      category: form.category.trim() || 'Belum Dikategorikan',
      operator: form.operator.trim(),
      state: form.state.trim() || 'Kebangsaan',
      prices: priceValues,
      margins,
      terms: HRGMS_TIER_OPTIONS.reduce<Record<HrgmsTierKey, number>>((accumulator, tier) => {
        const parsed = Math.round(toNumber(form.terms[tier.key]));
        accumulator[tier.key] = Math.min(HRGMS_MAX_TERM_MONTHS, Math.max(HRGMS_MIN_TERM_MONTHS, parsed || HRGMS_MIN_TERM_MONTHS));
        return accumulator;
      }, { tier1: 0, tier2: 0, tier3: 0 }),
      ujrahRates: HRGMS_TIER_OPTIONS.reduce<Record<HrgmsTierKey, number>>((accumulator, tier) => {
        const parsed = toNumber(form.ujrahRates[tier.key]);
        if (parsed < HRGMS_MIN_UJRAH_RATE || parsed > HRGMS_MAX_UJRAH_RATE) {
          accumulator[tier.key] = Math.min(HRGMS_MAX_UJRAH_RATE, Math.max(HRGMS_MIN_UJRAH_RATE, parsed));
        } else {
          accumulator[tier.key] = parsed;
        }
        return accumulator;
      }, { tier1: 0, tier2: 0, tier3: 0 }),
      loanLimits: {
        tier1: form.loanLimits.tier1.trim(),
        tier2: form.loanLimits.tier2.trim(),
        tier3: form.loanLimits.tier3.trim(),
        individual: form.loanLimits.individual.trim(),
        company: form.loanLimits.company.trim()
      },
      additionalInfo: {
        membershipRequired: form.membershipRequired,
        acceptsEmbellished: form.acceptsEmbellished,
        acceptsBullion: form.acceptsBullion,
        malaysianCitizenOnly: form.malaysianCitizenOnly
      },
      notes: form.notes.map(note => note.trim()).filter(Boolean),
      branchUrl: form.branchUrl.trim(),
      officialUrl: form.officialUrl.trim(),
      priceUpdatedAt: timestamp,
      tierDataVerified: form.tierDataVerified
    };
    onSave(institution);
  };

  return (
    <div className="fixed inset-0 z-[58] flex items-start justify-center overflow-y-auto bg-slate-900/70 p-2 backdrop-blur-sm animate-in fade-in duration-200 sm:p-4 custom-scrollbar">
      <div className="w-full max-w-4xl rounded-2xl bg-white shadow-2xl animate-in zoom-in-95 duration-200">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-5">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-corporate-magenta-600">
              HRGMS · Direktori Ar-Rahnu
            </p>
            <h3 className="mt-1 truncate text-lg font-bold text-slate-800">
              {initialData ? `Kemas kini ${getHrgmsInstitutionLabel(initialData)}` : 'Tambah institusi Ar-Rahnu'}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Data rujukan harga marhun, margin tier, tempoh dan upah simpan. Nilai akhir tertakluk ujian emas dan polisi cawangan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup borang"
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-5">
          <div className={sectionClass}>
            <h4 className="mb-3 text-sm font-bold text-slate-800">Maklumat institusi</h4>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="hrgms-name" className={labelClass}>Nama institusi *</label>
                <input
                  id="hrgms-name"
                  value={form.name}
                  onChange={event => setValue('name', event.target.value)}
                  placeholder="Cth: Ar-Rahnu X'Change"
                  aria-invalid={Boolean(submitted && nameError)}
                  className={fieldClass}
                />
                {submitted && nameError && <p className="text-xs text-red-700">{nameError}</p>}
              </div>
              <div className="space-y-1">
                <label htmlFor="hrgms-short-name" className={labelClass}>Nama ringkas</label>
                <input
                  id="hrgms-short-name"
                  value={form.shortName}
                  onChange={event => setValue('shortName', event.target.value)}
                  placeholder="Cth: X'Change"
                  className={fieldClass}
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="hrgms-slug" className={labelClass}>Slug rujukan</label>
                <input
                  id="hrgms-slug"
                  value={form.slug}
                  onChange={event => setValue('slug', event.target.value)}
                  placeholder={slugify(form.name) || 'ar-rahnu-institusi'}
                  aria-invalid={Boolean(submitted && slugError)}
                  className={fieldClass}
                />
                <p className="text-xs text-slate-500">Digunakan untuk pautan rujukan: {slugValue || '-'}</p>
                {submitted && slugError && <p className="text-xs text-red-700">{slugError}</p>}
              </div>
              <div className="space-y-1">
                <label htmlFor="hrgms-operator" className={labelClass}>Pengendali</label>
                <input
                  id="hrgms-operator"
                  value={form.operator}
                  onChange={event => setValue('operator', event.target.value)}
                  placeholder="Cth: Koperasi / Bank"
                  className={fieldClass}
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="hrgms-category" className={labelClass}>Kategori</label>
                <input
                  id="hrgms-category"
                  value={form.category}
                  onChange={event => setValue('category', event.target.value)}
                  list="hrgms-category-options"
                  className={fieldClass}
                />
                <datalist id="hrgms-category-options">
                  {categoryOptions.map(option => <option key={option} value={option} />)}
                </datalist>
              </div>
              <div className="space-y-1">
                <label htmlFor="hrgms-state" className={labelClass}>Negeri / Liputan</label>
                <input
                  id="hrgms-state"
                  value={form.state}
                  onChange={event => setValue('state', event.target.value)}
                  list="hrgms-state-options"
                  className={fieldClass}
                />
                <datalist id="hrgms-state-options">
                  {stateOptions.map(option => <option key={option} value={option} />)}
                </datalist>
              </div>
            </div>
          </div>

          <div className={sectionClass}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-slate-800">Harga marhun (RM / gram)</h4>
              <span className="rounded-full bg-white px-3 py-1 text-[11px] font-bold text-slate-500">
                {priceCount} daripada {HRGMS_PURITIES.length} karat diisi
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {HRGMS_PURITY_OPTIONS.map(option => (
                <div key={option.key} className="space-y-1">
                  <label htmlFor={`hrgms-price-${option.key}`} className={labelClass}>{option.label}</label>
                  <input
                    id={`hrgms-price-${option.key}`}
                    inputMode="decimal"
                    value={form.prices[option.key] ?? ''}
                    onChange={event => setForm(previous => ({
                      ...previous,
                      prices: { ...previous.prices, [option.key]: event.target.value }
                    }))}
                    placeholder={option.key === HRGMS_DEFAULT_PURITY ? 'Wajib' : '—'}
                    className={fieldClass}
                  />
                </div>
              ))}
            </div>
            {submitted && priceError && (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-red-700">
                <AlertTriangle size={13} /> {priceError}
              </p>
            )}
            <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
              <Info size={13} /> Harga rujukan institusi, bukan harga jualan emas fizikal.
            </p>
          </div>

          <div className={sectionClass}>
            <h4 className="mb-3 text-sm font-bold text-slate-800">Margin tier, tempoh &amp; upah simpan</h4>
            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    <th className="py-2 pr-3">Tier</th>
                    <th className="py-2 pr-3">Margin (%)</th>
                    <th className="py-2 pr-3">Tempoh (bulan)</th>
                    <th className="py-2 pr-3">Upah simpan (RM/100/bulan)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {HRGMS_TIER_OPTIONS.map(tier => (
                    <tr key={tier.key}>
                      <td className="py-2 pr-3">
                        <p className="font-semibold text-slate-700">{tier.label}</p>
                        <p className="text-[11px] text-slate-500">{tier.description}</p>
                      </td>
                      <td className="py-2 pr-3">
                        <input
                          aria-label={`Margin ${tier.label}`}
                          inputMode="decimal"
                          value={form.margins[tier.key]}
                          onChange={event => setTierValue('margins', tier.key, event.target.value)}
                          aria-invalid={Boolean(submitted && marginInvalid)}
                          className={fieldClass}
                        />
                      </td>
                      <td className="py-2 pr-3">
                        <input
                          aria-label={`Tempoh ${tier.label}`}
                          inputMode="numeric"
                          value={form.terms[tier.key]}
                          onChange={event => setTierValue('terms', tier.key, event.target.value)}
                          className={fieldClass}
                        />
                      </td>
                      <td className="py-2 pr-3">
                        <input
                          aria-label={`Upah simpan ${tier.label}`}
                          inputMode="decimal"
                          value={form.ujrahRates[tier.key]}
                          onChange={event => setTierValue('ujrahRates', tier.key, event.target.value)}
                          className={fieldClass}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {submitted && marginError && (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-red-700">
                <AlertTriangle size={13} /> {marginError}
              </p>
            )}
            <p className="mt-2 text-xs text-slate-500">
              Tempoh dibenarkan {HRGMS_MIN_TERM_MONTHS}–{HRGMS_MAX_TERM_MONTHS} bulan; kadar upah simpan dibenarkan {HRGMS_MIN_UJRAH_RATE}–{HRGMS_MAX_UJRAH_RATE} RM per RM100 marhun sebulan.
            </p>
          </div>

          <div className={sectionClass}>
            <h4 className="mb-3 text-sm font-bold text-slate-800">Had maksimum pinjaman</h4>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[
                { key: 'tier1', label: 'Tier 1 (Asas)' },
                { key: 'tier2', label: 'Tier 2 (Lanjutan)' },
                { key: 'tier3', label: 'Tier 3 (Premium)' },
                { key: 'individual', label: 'Individu' },
                { key: 'company', label: 'Syarikat / Korporat' }
              ].map(field => (
                <div key={field.key} className="space-y-1">
                  <label htmlFor={`hrgms-limit-${field.key}`} className={labelClass}>{field.label}</label>
                  <input
                    id={`hrgms-limit-${field.key}`}
                    value={form.loanLimits[field.key] || ''}
                    onChange={event => setLimit(field.key, event.target.value)}
                    placeholder="Cth: RM50,000 setiap transaksi"
                    className={fieldClass}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className={sectionClass}>
            <h4 className="mb-3 text-sm font-bold text-slate-800">Maklumat tambahan</h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                { key: 'membershipRequired' as const, label: 'Keahlian diperlukan' },
                { key: 'acceptsEmbellished' as const, label: 'Terima barangan bertatahkan' },
                { key: 'acceptsBullion' as const, label: 'Terima jongkong / syiling emas' },
                { key: 'malaysianCitizenOnly' as const, label: 'Warganegara Malaysia sahaja' }
              ].map(option => (
                <label
                  key={option.key}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 transition-colors hover:border-emerald-300"
                >
                  <input
                    type="checkbox"
                    checked={form[option.key]}
                    onChange={event => setValue(option.key, event.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </div>
            <label className="mt-3 flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 transition-colors hover:border-emerald-300">
              <input
                type="checkbox"
                checked={form.tierDataVerified}
                onChange={event => setValue('tierDataVerified', event.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span>
                Data tier disemak
                <span className="ml-1 text-xs text-slate-500">— nyahpilih jika margin/tempoh belum disahkan dengan institusi (akan ditanda “Lalai”).</span>
              </span>
            </label>
          </div>

          <div className={sectionClass}>
            <h4 className="mb-3 text-sm font-bold text-slate-800">Pautan &amp; nota</h4>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="hrgms-branch-url" className={labelClass}>Pautan cawangan</label>
                <input
                  id="hrgms-branch-url"
                  value={form.branchUrl}
                  onChange={event => setValue('branchUrl', event.target.value)}
                  placeholder="https://..."
                  className={fieldClass}
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="hrgms-official-url" className={labelClass}>Laman rasmi</label>
                <input
                  id="hrgms-official-url"
                  value={form.officialUrl}
                  onChange={event => setValue('officialUrl', event.target.value)}
                  placeholder="https://..."
                  className={fieldClass}
                />
              </div>
            </div>
            <div className="mt-4 space-y-2">
              <p className={labelClass}>Nota institusi</p>
              {form.notes.map((note, index) => (
                <div key={index} className="flex items-center gap-2">
                  <input
                    value={note}
                    onChange={event => setForm(previous => ({
                      ...previous,
                      notes: previous.notes.map((item, itemIndex) => itemIndex === index ? event.target.value : item)
                    }))}
                    placeholder="Cth: Kadar berbeza untuk pelanggan baharu."
                    className={fieldClass}
                  />
                  <button
                    type="button"
                    onClick={() => setForm(previous => ({
                      ...previous,
                      notes: previous.notes.length > 1 ? previous.notes.filter((_, itemIndex) => itemIndex !== index) : ['']
                    }))}
                    aria-label={`Padam nota ${index + 1}`}
                    className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-corporate-magenta-50 hover:text-corporate-magenta-600"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setForm(previous => ({ ...previous, notes: [...previous.notes, ''] }))}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-600 transition-colors hover:bg-slate-100"
              >
                <Plus size={14} /> Tambah nota
              </button>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-lg px-5 py-2.5 font-semibold text-slate-600 transition-colors hover:bg-slate-100 sm:w-auto"
            >
              Batal
            </button>
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 sm:w-auto"
            >
              <Check size={16} />
              {initialData ? 'Kemaskini Institusi' : 'Simpan Institusi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default HrgmsInstitutionModal;
