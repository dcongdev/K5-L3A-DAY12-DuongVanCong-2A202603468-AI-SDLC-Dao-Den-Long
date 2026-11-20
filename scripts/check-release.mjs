import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const root = fileURLToPath(new URL('../', import.meta.url));
const html = new URL('../src/index.html', import.meta.url);
const fingerprint = () => createHash('sha256').update(readFileSync(html)).digest('hex');
const original = fingerprint();
const checks = [
  'src/build-web.mjs',
  'tests/phase1.mjs',
  'tests/phase2.mjs',
  'tests/phase3.mjs',
  'tests/playthrough.mjs',
];

for (const file of checks) {
  console.log('\n> node ' + file);
  const result = spawnSync(process.execPath, [file], { cwd: root, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
  if (file === 'src/build-web.mjs' && fingerprint() !== original) {
    console.error('Bản HTML đã được cập nhật. Kiểm tra chênh lệch rồi chạy lại.');
    process.exit(1);
  }
}

console.log('\nPASS bản HTML khớp mã nguồn và toàn bộ test headless đạt.');
