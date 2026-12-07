// Fails when a client's name appears in anything the repository holds. The site and its code are public, and no
// client is named there. The names are assembled here rather than written out, so this file does not name them.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const names = [
  ['C', 'H', 'H'].join(''),
  ['Haus', 'mann'].join(''),
];
const pattern = new RegExp(`\\b(${names.join('|')})\\b`, 'i');
const binary = /\.(webp|png|jpe?g|gif|ico|woff2?|ttf|otf|pdf|zip)$/i;

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
  .split('\n')
  .filter((f) => f && !binary.test(f));

const found = [];
for (const file of files) {
  let text;
  try { text = readFileSync(file, 'utf8'); } catch { continue; }
  if (text.includes('\0')) continue;
  text.split('\n').forEach((line, i) => { if (pattern.test(line)) found.push(`${file}:${i + 1}`); });
}

if (found.length) {
  console.error(`A client's name appears in ${found.length} place(s); remove it before committing:\n  ${found.join('\n  ')}`);
  process.exit(1);
}
console.log(`No client names in ${files.length} files.`);
