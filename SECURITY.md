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

Repo GitHub `forz2hunn/ar-rahnu` adalah **awam**. `SUPABASE_SECRET_KEY` pernah
disimpan dalam sejarah Git dan boleh dicapai melalui ref PR pada GitHub. Ia
masih sah pada 1 Disember 2026. **Rotasi kunci itu di Supabase Dashboard >
Project Settings > API Keys sekarang**, kemudian ganti nilai dalam `.env`
tempatan. Rotasi ialah satu-satunya langkah yang benar-benar menutup pendedahan.

Status pembersihan setakat ini:

- `main` sudah ditulis semula: `.env` dan `.env.local` dibuang daripada semua
  commit, dua commit kosong dipangkas, dan sejarah baharu di-force-push dengan
  `--force-with-lease`. Disahkan dengan klon mirror baharu: tiada commit `.env`
  yang boleh dicapai daripada `refs/heads/main`.
- **PR #1 masih terbuka** dan `refs/pull/1/merge` di GitHub masih membawa commit
  lama yang mengandungi kunci. GitHub mengekalkan ref PR walaupun branch dipadam,
  jadi ini tidak boleh dibaiki dengan force-push. Tindakan: tutup PR #1, padam
  branch `agent-the-ar-rahnu-dashboard-e864`, dan hubungi GitHub Support untuk
  memohon pembersihan ref PR serta objek cache.
- Repo mempunyai 0 fork, jadi tiada salinan pihak ketiga yang diketahui.
- Ref tempatan `worktrees/*/HEAD` (dua worktree pool Kilo di
  `~/.local/share/kilo*/`) masih mengekalkan commit lama. Ia worktree bersih yang
  detached; buang dengan
  `git worktree remove --force <path>` kemudian `git gc --prune=now`.
  `npm run check:secrets` melaporkan ini sebagai `SEJARAH(tempatan)`.

Sandaran repo sebelum penulisan semula sejarah disimpan sebagai bundle di luar
projek (`ar-rahnu-backup-pre-purge-*.bundle`). Bundle itu masih mengandungi
kunci lama, jadi simpan ia dengan selamat atau hapus selepas kunci dirotasi.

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
