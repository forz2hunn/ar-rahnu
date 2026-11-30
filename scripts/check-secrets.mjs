#!/usr/bin/env node
/**
 * Imbas rahsia dalam fail yang dijejaki Git dan dalam sejarah commit.
 * Nilai yang sepadan disembunyikan; hanya nama pola, fail dan baris dipaparkan.
 *
 * Guna: npm run check:secrets
 *
 * Nota: imbasan ini mengurangkan risiko, bukan menggantikan rotasi kunci.
 * Kunci yang pernah masuk ke Git mesti dirotasi di pembekalnya.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
// `critical: true` bermaksud kunci itu tidak boleh pernah hadir dalam repo.
// Kunci publishable Supabase dan JWT anon adalah awam mengikut reka bentuk;
// ia dilaporkan sebagai maklumat sahaja.
const patterns = [
  ['supabase-secret', /sb_secret_[A-Za-z0-9_-]{16,}/g, true],
  ['openai-key', /sk-[A-Za-z0-9_-]{20,}/g, true],
  ['google-api-key', /AIza[0-9A-Za-z_-]{30,}/g, true],
  ['github-token', /gh[pousr]_[A-Za-z0-9]{30,}/g, true],
  ['aws-access-key', /AKIA[0-9A-Z]{16}/g, true],
  ['private-key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/g, true],
  ['assigned-secret', /(?:\b(?:password|passwd|secret|api[_-]?key|access[_-]?token|private[_-]?key)\b\s*[:=]\s*["'`])([^"'`\s]{12,})/gi, true],
  ['supabase-publishable', /sb_publishable_[A-Za-z0-9_-]{16,}/g, false],
  ['jwt', /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}/g, false]
];
const placeholders = /^(?:your|xxx|placeholder|example|changeme|todo|dummy|sample|none|null|true|false|0|1|test|contoh)/i;
const mask = value => (value.length <= 12 ? '***' : `${value.slice(0, 6)}…${value.slice(-4)}`);

const scan = (label, content) => {
  const found = [];
  for (const [name, re, critical] of patterns) {
    re.lastIndex = 0;
    let match;
    while ((match = re.exec(content)) !== null) {
      const value = match[1] || match[0];
      if (placeholders.test(value)) continue;
      const line = content.slice(0, match.index).split('\n').length;
      found.push({ label, name, line, value: mask(value), critical });
    }
  }
  return found;
};

const git = (args, options = {}) =>
  execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], ...options });

const tracked = git(['ls-files', '-z']).split('\0').filter(Boolean);
const hits = [];
for (const rel of tracked) {
  const abs = path.join(root, rel);
  if (!existsSync(abs) || !statSync(abs).isFile() || statSync(abs).size > 4 * 1024 * 1024) continue;
  hits.push(...scan(rel, readFileSync(abs, 'utf8')));
}

const report = hit => console.log(
  `  ${hit.critical ? 'KRITIKAL' : 'maklumat'} ${hit.label}:${hit.line || '-'} [${hit.name}] ${hit.value}`
);

console.log(`Fail dijejaki: ${tracked.length}`);
console.log(`Padanan dalam working tree: ${hits.length}`);
for (const hit of hits) report(hit);

// Sejarah fail .env: keluarkan senarai komit yang pernah menyimpan kunci.
// `--source` memberitahu ref mana yang membawa setiap komit, supaya pendedahan
// yang boleh ditolak ke GitHub (heads/remotes) berasingan daripada ref tempatan
// seperti worktree atau checkpoint sesi.
const envHistory = git(['log', '--all', '--source', '--format=%H|%S', '--', '.env', '.env.local'])
  .trim().split('\n').filter(Boolean);

let criticalRemote = 0;
let criticalLocal = 0;
let infoCount = 0;
const remoteCommits = new Set();
const localCommits = new Set();
for (const row of envHistory) {
  const [sha, source = ''] = row.split('|');
  const isRemote = /^refs\/(heads|remotes)\//.test(source);
  if (isRemote) remoteCommits.add(sha); else localCommits.add(sha);
  const files = git(['show', '--name-only', '--format=', sha]).trim().split('\n')
    .filter(file => file.startsWith('.env') && file !== '.env.example');
  for (const file of files) {
    let content = '';
    try { content = git(['show', `${sha}:${file}`]); } catch { continue; }
    for (const hit of scan(`${file}@${sha.slice(0, 8)}`, content)) {
      if (hit.critical) { if (isRemote) criticalRemote += 1; else criticalLocal += 1; }
      else infoCount += 1;
      report({ ...hit, label: `SEJARAH${isRemote ? '(remote)' : '(tempatan)'} ${hit.label}` });
    }
  }
}

const criticalCount = criticalRemote + criticalLocal + hits.filter(hit => hit.critical).length;
console.log(
  `Komit env: remote ${remoteCommits.size}, tempatan ${localCommits.size}; `
  + `kritikal remote ${criticalRemote}, kritikal tempatan ${criticalLocal}, maklumat ${infoCount}`
);

if (criticalRemote) {
  console.error('\nDITEMUI: kunci rahsia boleh dicapai daripada ref yang ditolak ke remote. '
    + 'Rotasi kunci itu, kemudian tulis semula sejarah dan force-push.');
  process.exitCode = 1;
} else if (criticalLocal) {
  console.error('\nPERHATIAN: sejarah bersih untuk remote, tetapi ref tempatan (worktree/checkpoint) '
    + 'masih menyimpan kunci. Buang worktree berkenaan atau jalankan semula pembersihan sebelum gc.');
  process.exitCode = 1;
} else if (criticalCount) {
  console.error('\nDITEMUI: kunci rahsia dalam fail yang dijejaki.');
  process.exitCode = 1;
} else {
  console.log('\nTiada kunci rahsia dikesan.');
}
