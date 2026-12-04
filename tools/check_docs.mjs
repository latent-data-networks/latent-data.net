// Runs the documentation checks, and the product's import rules where tools/checks.mjs defines them.
// Stops with a list if anything fails.
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DOC_FOLDERS, findDocProblems } from './doc-checks.mjs';

const productChecks = new URL('./checks.mjs', import.meta.url);
const { findImportProblems } = existsSync(productChecks) ? await import(productChecks) : {};

async function filesIn(dir, ending) {
  if (!existsSync(dir)) return [];
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(entries.map((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return filesIn(path, ending);
    return ending.some((end) => path.endsWith(end)) ? [path] : [];
  }));
  return nested.flat();
}

const load = (paths) => Promise.all(paths.map(async (path) => ({ path, text: await readFile(path, 'utf8') })));

const inFolders = await Promise.all(DOC_FOLDERS.map((dir) => filesIn(dir, ['.md', '.html'])));
const docs = await load(['README.md', ...inFolders.flat()]);
const sources = findImportProblems ? await load(await filesIn('src', ['.js'])) : [];
const allFiles = (await Promise.all(DOC_FOLDERS.map((dir) => filesIn(dir, [''])))).flat();
const errors = [...findDocProblems(docs, existsSync, allFiles), ...(findImportProblems ? findImportProblems(sources) : [])];
if (errors.length) {
  console.error(`Documentation checks failed:\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log(`Documentation checks passed: ${docs.length} documents, ${sources.length} source files`);
