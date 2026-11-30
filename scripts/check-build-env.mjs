#!/usr/bin/env node
/**
 * Semak bahawa binaan produksi akan menerima konfigurasi Supabase.
 * Dijalankan sebagai `prebuild` supaya `npm run build` gagal awal jika
 * VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY tiada, bukan menghasilkan
 * bundle yang memaparkan skrin "Konfigurasi Supabase diperlukan" di produksi.
 *
 * Sumber nilai mengikut keutamaan Vite: pemboleh ubah proses mengatasi fail
 * `.env.production`. Nilai kunci tidak dicetak.
 */
import { existsSync, readFileSync } from 'node:fs';

const readEnvFile = file => {
  if (!existsSync(file)) return {};
  return Object.fromEntries(
    readFileSync(file, 'utf8')
      .split(/\r?\n/)
      .filter(line => line && !line.trim().startsWith('#') && line.includes('='))
      .map(line => {
        const index = line.indexOf('=');
        return [line.slice(0, index).trim(), line.slice(index + 1).trim()];
      })
  );
};

const fileEnv = { ...readEnvFile('.env'), ...readEnvFile('.env.production') };
const resolve = name => process.env[name] || fileEnv[name] || '';
const masked = name => {
  const value = resolve(name);
  if (!value) return '(tiada)';
  return `${value.slice(0, 15)}...${value.slice(-4)} (${value.length})`;
};

const required = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY'];
const missing = required.filter(name => !resolve(name));

console.log(`Semakan konfigurasi binaan (${process.env.NODE_ENV || 'production'})`);
for (const name of required) console.log(`  ${name}: ${masked(name)}`);

if (missing.length) {
  console.error(`\nGAGAL: ${missing.join(', ')} tidak ditetapkan untuk binaan produksi.`);
  console.error('Tetapkan pemboleh ubah itu dalam persekitaran pembina, atau takrifkan dalam .env.production.');
  process.exitCode = 1;
} else {
  const url = resolve('VITE_SUPABASE_URL');
  if (!/^https?:\/\/[^/]+$/.test(url)) {
    console.error(`\nGAGAL: VITE_SUPABASE_URL mesti URL asas tanpa laluan, contohnya https://<ref>.supabase.co`);
    process.exitCode = 1;
  } else {
    console.log(`Projek: ${new URL(url).host}`);
    console.log('OK: bundle produksi akan menyambung ke Supabase.');
  }
}