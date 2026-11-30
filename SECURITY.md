# Keselamatan Ar-Rahnu

## Kunci dan env

- `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` / `VITE_SUPABASE_PUBLISHABLE_KEY`
  adalah kunci **awam**. Ia dihantar ke pelayar oleh Vite dan dilindungi oleh RLS.
- `SUPABASE_SECRET_KEY` dan `SUPABASE_SERVICE_ROLE_KEY` **tidak boleh**
  digunakan oleh aplikasi pelayar. Simpan hanya dalam Edge Function secret atau
  alat tempatan, dan jangan letak dalam fail `VITE_*`.
- `.env`, `.env.local` dan `.env.*` sudah diabaikan Git. Hanya `.env.example`
  dikesan. `.env.local` telah dibuang daripada indeks Git.

## Tindakan segera

Sejarah Git mengandungi `SUPABASE_SECRET_KEY` dalam beberapa commit lama. Sesiapa
yang pernah mempunyai akses repo itu boleh membacanya. **Rotasi kunci itu di
Supabase Dashboard > Project Settings > API Keys**, kemudian ganti nilai dalam
`.env` tempatan. Pemeriksa `npm run check:secrets` akan terus melaporkan entri
sejarah sehingga sejarah dibersihkan; rotasi adalah langkah yang paling penting.

Membersihkan sejarah Git (`git filter-repo` / BFG + force push) akan menulis
semula commit dan menjejaskan semua colaborator. Lakukan hanya selepas rotasi
dan dengan kebenaran semua pihak.

## Edge Function `user-admin`

- Fungsi ini menggunakan `service_role`, jadi ia mesti kekal disekat oleh
  `auth.getUser(accessToken)` dan semakan peranan. Jangan hapus dua semakan itu.
- Tetapkan secret `ALLOWED_ORIGIN` kepada URL produksi, contoh
  `https://app.example.my`. Ini mengehadkan CORS dan, lebih penting,
  menentukan satu-satunya `redirectTo` yang dibenarkan untuk e-mel jemputan
  dan tetapan semula kata laluan. Tanpa secret ini, pautan guna redirect lalai
  Supabase, bukan `Origin` dari klien.
- Pasang `supabase/rate-limit.sql` sebelum deploy fungsi. Jika fungsi
  `ar_rahnu_check_rate_limit` tiada, fungsi kembali 503 dan bukannya
  membenarkan tindakan tanpa had.

## Semakan berkala

```
npm run check:secrets   # rahsia dalam fail dijejaki + sejarah Git
npm run check:keys      # status kunci Supabase
npx tsc --noEmit
npm run build
npm audit --omit=dev
```

## Status perlindungan

- Auth dan hashing kata laluan dikendalikan oleh Supabase Auth; aplikasi tidak
  menyimpan kata laluan.
- RLS diaktifkan pada jadual teras, storan lampiran dan foto profil.
- React melarikan semua teks secara lalai; tiada `dangerouslySetInnerHTML`.
- Eksport CSV sudah meletak `'` pada sel yang bermula `= + - @`.
- Header keselamatan ditetapkan dalam `vite.config.ts`, `public/_headers`
  (Netlify/Cloudflare Pages) dan `vercel.json` (Vercel).

CSP semasa membenarkan `'unsafe-inline'` dan `'unsafe-eval'` kerana Vite HMR
dan interrupt stack memerlukannya. Ini masih menghadkan sumber luar, framing,
object dan base-tag injection. Ketatkan selepas membina versi produksi tanpa
HMR dan menguji aliran OCR.
