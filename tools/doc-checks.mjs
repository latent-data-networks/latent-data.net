// Documentation checks. They hold nothing specific to a client or product, so they are copied
// unchanged to each client's repository with docs/delivery/ (process.md, Section 16).
// They run through tools/check_docs.mjs.
// Every document sits in docs/: Markdown, and HTML for client documents, snapshots and the open items log.
export const DOC_FOLDERS = ['docs'];
// The delivery folder names are listed so that a path written without docs/ in front is reported.
const PATH = String.raw`(?:src|tests|tools|config|data|docs|evidence|\.github|delivery|client|records|product|work)\/[\w./-]+|README\.md|package\.json|playwright\.config\.js|vitest\.config\.js|pyproject\.toml`;
const NAMED_FILE = new RegExp(`\`(${PATH})\``, 'g');
const LINK = /\]\(([^)\s]+)\)/g;
const HTML_NAMED_FILE = new RegExp(`<code>(${PATH})</code>`, 'g');
const HTML_LINK = /\shref\s*=\s*["']([^"']+)["']/gi;
const DECISION_FILE = /^docs\/records\/decisions\/DEC-\d{4}-[\w-]+\.md$/;
const DECISION_INDEX = 'docs/records/decisions.md';
const DOC_INDEX = 'docs/readme.md';
const FINDINGS = 'docs/records/findings.md';
const OPEN_ITEMS = 'docs/records/open-items.html';
const TRACKER = 'docs/records/tracker.md';
const PROCESS = 'docs/delivery/process.md';
const REQUESTS = 'docs/records/requests.md';
const DELIVERED = 'docs/records/delivered.md';
const ISSUED = /^docs\/.+\/issued\/[^/]+\.pdf$/;
const DEFINING = ['specification.html', 'change-request.html'];
const WORK_ITEM = /^docs\/work\/[^/]+\/work-item\.md$/;
// A template placeholder, which must be replaced before a document is used.
const PLACEHOLDER = /\{\{[^{}\n]*\}\}/;
const TEMPLATES = 'docs/delivery/templates/';
const withoutCodeSpans = (text) => text.replace(/`[^`\n]*`/g, '');

const withoutFences = (text) => text.replace(/```[\s\S]*?```/g, '');
// Leaves the text an HTML reader sees: no comments, scripts, styles or preformatted blocks.
const withoutHtmlCode = (text) => text.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|pre)\b[\s\S]*?<\/\1>/gi, '');
const isHtml = (path) => path.endsWith('.html');
export const folderOf = (path) => path.split('/').slice(0, -1).join('/');

// Resolves a relative path against a folder, without touching the disk.
export function resolveFrom(folder, target) {
  const parts = folder ? folder.split('/') : [];
  for (const part of target.split('/')) {
    if (part === '..') parts.pop();
    else if (part !== '.' && part !== '') parts.push(part);
  }
  return parts.join('/');
}

// docs is a list of { path, text }. exists says whether a repository path exists.
// files lists every file under docs/, for the checks on issued documents.
export function findDocProblems(docs, exists, files = []) {
  const errors = [];
  for (const { path, text } of docs) {
    if (path.startsWith(TEMPLATES)) continue;
    const visible = isHtml(path) ? withoutHtmlCode(text) : withoutCodeSpans(withoutFences(text));
    const found = visible.match(PLACEHOLDER);
    if (found) errors.push(`${path} still has a template placeholder: ${found[0]}`);
  }
  for (const { path, text } of docs) {
    const html = isHtml(path);
    const body = html ? withoutHtmlCode(text) : withoutFences(text);
    for (const [, target] of body.matchAll(html ? HTML_LINK : LINK)) {
      if (/^[a-z]+:/i.test(target) || target.startsWith('#')) continue;
      const file = resolveFrom(folderOf(path), target.split('#')[0]);
      if (!exists(file)) errors.push(`${path} has a broken link to ${target}`);
    }
    for (const [, file] of body.matchAll(html ? HTML_NAMED_FILE : NAMED_FILE)) {
      if (!exists(file)) errors.push(`${path} names a file that does not exist: ${file}`);
    }
  }

  const index = docs.find((d) => d.path === DECISION_INDEX)?.text ?? '';
  const listed = new Map([...index.matchAll(/^\|\s*\[DEC-\d{4}\]\((decisions\/DEC-[\w-]+\.md)\)\s*\|.*\|\s*([^|]+?)\s*\|\s*$/gm)]
    .map(([, file, status]) => [`docs/records/${file}`, status]));
  const decisions = docs.filter((d) => DECISION_FILE.test(d.path));
  for (const { path, text } of decisions) {
    const status = text.match(/^\*\*Status:\*\*\s*(.+?)\s*$/m)?.[1];
    if (!status) errors.push(`${path} has no status`);
    else if (!listed.has(path)) errors.push(`${path} is not in the decisions record`);
    else if (listed.get(path) !== status) errors.push(`${path} has status "${status}", but the index says "${listed.get(path)}"`);
  }
  for (const path of listed.keys()) {
    if (!decisions.some((d) => d.path === path)) errors.push(`The decisions record lists ${path}, which does not exist`);
  }

  const findings = docs.find((d) => d.path === FINDINGS)?.text;
  const known = new Set([...(findings ?? '').matchAll(/^\| (F-\d+) \|/gm)].map(([, id]) => id));
  for (const { path, text } of docs) {
    for (const [id] of (isHtml(path) ? withoutHtmlCode(text) : withoutFences(text)).matchAll(/\bF-\d+\b/g)) {
      if (!findings) {
        errors.push(`${path} names ${id}, but there is no findings record`);
        break;
      }
      if (!known.has(id)) errors.push(`${path} names ${id}, which is not in the findings record`);
    }
  }

  const openItems = docs.find((d) => d.path === OPEN_ITEMS)?.text;
  const knownItems = new Set([...(openItems ?? '').matchAll(/<td class="ref">(OI-\d{4})<\/td>/g)].map(([, id]) => id));
  for (const { path, text } of docs) {
    for (const [id] of (isHtml(path) ? withoutHtmlCode(text) : withoutFences(text)).matchAll(/\bOI-\d{4}\b/g)) {
      if (!openItems) {
        errors.push(`${path} names ${id}, but there is no open items log`);
        break;
      }
      if (!knownItems.has(id)) errors.push(`${path} names ${id}, which is not in the open items log`);
    }
  }

  // Work item status, from the tracker: | WI-NNNN | Title | Route | Stage | Status | ...
  const tracker = docs.find((d) => d.path === TRACKER)?.text ?? '';
  const statusOf = new Map([...tracker.matchAll(/^\|\s*(WI-\d{4})\s*\|[^|]*\|[^|]*\|[^|]*\|\s*([^|]+?)\s*\|/gm)].map(([, id, status]) => [id, status]));

  // A work item that depends on another cannot reach the stage it names until the other is closed.
  for (const { path, text } of docs.filter((d) => WORK_ITEM.test(d.path))) {
    const id = text.match(/^# (WI-\d{4})/m)?.[1];
    const stage = Number(text.match(/\*\*Stage:\*\*\s*(\d)/)?.[1]);
    const line = text.match(/^\*\*Depends on:\*\*(.*)$/m)?.[1] ?? '';
    for (const [, dep, before] of line.matchAll(/(WI-\d{4}), closed before stage (\d)/g)) {
      if (!statusOf.has(dep)) errors.push(`${path} depends on ${dep}, which is not on the tracker`);
      else if (stage >= Number(before) && statusOf.get(dep) !== 'Closed') {
        errors.push(`${id} is at stage ${stage}, but ${dep} must be closed before stage ${before}, and it is ${statusOf.get(dep)}`);
      }
    }
  }

  // Each route's stages, read from the routes table in the process: | Route | 0, 1, 2, 4 to 9 | ...
  const processText = docs.find((d) => d.path === PROCESS)?.text ?? '';
  const routes = new Map();
  for (const [, name, stages] of processText.matchAll(/^\|\s*([A-Z][\w ]+?)\s*\|\s*(0[^|]*?)\s*\|/gm)) {
    const list = [];
    for (const part of stages.split(/,|then/)) {
      const range = part.match(/(\d)\s*to\s*(\d)/);
      if (range) for (let n = Number(range[1]); n <= Number(range[2]); n += 1) list.push(n);
      else if (/^\s*\d\s*$/.test(part)) list.push(Number(part));
    }
    routes.set(name, list);
  }
  const requests = new Set([...(docs.find((d) => d.path === REQUESTS)?.text ?? '').matchAll(/^\|\s*(RQ-\d{4})\s*\|/gm)].map(([, id]) => id));
  const itemStatus = new Map([...(openItems ?? '').matchAll(/<td class="ref">(OI-\d{4})<\/td>[\s\S]*?<span class="st">(\w+)<\/span>/g)].map(([, id, st]) => [id, st]));
  const notes = tracker.slice(tracker.indexOf('\n- **'));

  for (const { path, text } of docs.filter((d) => WORK_ITEM.test(d.path))) {
    const id = text.match(/^# (WI-\d{4})/m)?.[1];
    const route = text.match(/\*\*Route:\*\*\s*([^.]+)\./)?.[1];
    const stage = Number(text.match(/\*\*Stage:\*\*\s*(\d)/)?.[1]);
    const status = text.match(/\*\*Status:\*\*\s*([A-Za-z ]+?)[.,]/)?.[1];
    const row = tracker.match(new RegExp(`^\\|\\s*${id}\\s*\\|[^|]*\\|[^|]*\\|\\s*(\\d)[^|]*\\|\\s*([^|]+?)\\s*\\|`, 'm'));
    // The tracker and the work item agree.
    if (!row) errors.push(`${id} is not on the tracker`);
    else if (Number(row[1]) !== stage || row[2] !== status) errors.push(`${id} is at stage ${stage}, ${status} in ${path}, but stage ${row[1]}, ${row[2]} on the tracker`);
    // Every earlier gate of its route is recorded or waived, and a closed work item records its last gate.
    if (!routes.size) continue;
    if (!routes.has(route)) {
      errors.push(`${path} has route "${route}", which is not in the process`);
      continue;
    }
    const recorded = new Set([...text.matchAll(/^### Gate (\d)/gm)].map(([, n]) => Number(n)));
    const waivers = text.split(/^## Waivers\s*$/m)[1]?.split(/^## /m)[0] ?? '';
    const waived = new Set();
    for (const [, from, to] of waivers.matchAll(/^\|\s*Gates? (\d)(?: to (\d))?\s*\|/gm)) {
      for (let n = Number(from); n <= Number(to ?? from); n += 1) waived.add(n);
    }
    const due = routes.get(route).filter((n) => n < stage || (n === stage && status === 'Closed'));
    for (const n of due) if (!recorded.has(n) && !waived.has(n)) errors.push(`${id} is at stage ${stage}, but gate ${n} is neither recorded nor waived in ${path}`);
    // Past stage 0, the request is recorded, or the work is LDN's own.
    const request = text.match(/\*\*Request:\*\*([^\n]*)/)?.[1] ?? '';
    const rq = request.match(/RQ-\d{4}/)?.[0];
    if (stage >= 1 && !waived.has(0) && !(rq ? requests.has(rq) : /LDN's own work/.test(request))) {
      errors.push(`${id} is past stage 0, but its request is neither in the requests record nor LDN's own work`);
    }
    // Past stage 2, no question cited in its defining document is still open.
    if (stage >= 3 && routes.get(route).includes(2) && !waived.has(2)) {
      const folder = folderOf(path);
      for (const name of DEFINING) {
        const doc = docs.find((d) => d.path === `${folder}/${name}`);
        for (const [oi] of (doc ? withoutHtmlCode(doc.text) : '').matchAll(/\bOI-\d{4}\b/g)) {
          if (['Open', 'Waiting'].includes(itemStatus.get(oi))) errors.push(`${id} is past stage 2, but ${oi} in its ${name} is still ${itemStatus.get(oi)}`);
        }
      }
    }
    // A waiver shows on the tracker, in the work item's note.
    const note = notes.match(new RegExp(`^- \\*\\*${id}:\\*\\*.*$`, 'm'))?.[0] ?? '';
    if (/^\|(?!\s*Stage or item)(?!-)/m.test(waivers) && !/waived/i.test(note)) errors.push(`${id} has a waiver that its tracker note does not mention`);
  }

  // Findings and open items name work items that are on the tracker.
  const findingsText = docs.find((d) => d.path === FINDINGS)?.text ?? '';
  for (const [, ref, wi] of findingsText.matchAll(/^\| (F-\d+) \|(?:[^|]*\|){4}\s*([^|]*?)\s*\|/gm)) {
    for (const w of wi.match(/WI-\d{4}/g) ?? []) if (!statusOf.has(w)) errors.push(`${ref} names ${w}, which is not on the tracker`);
  }
  for (const [, ref, items] of (openItems ?? '').matchAll(/<td class="ref">(OI-\d{4})<\/td><td>[^<]*<\/td><td>[\s\S]*?<\/td><td>[^<]*<\/td><td>([^<]*)<\/td>/g)) {
    for (const w of items.match(/WI-\d{4}/g) ?? []) if (!statusOf.has(w)) errors.push(`${ref} names ${w}, which is not on the tracker`);
  }

  // Every issued document is in the delivered record.
  const delivered = docs.find((d) => d.path === DELIVERED)?.text ?? '';
  for (const file of files.filter((f) => ISSUED.test(f))) {
    if (!delivered.includes(file.split('/').pop())) errors.push(`${file} is issued, but not in the delivered record`);
  }

  // An open item still open cannot belong only to a closed work item.
  for (const [, ref, items] of (openItems ?? '').matchAll(/<tr class="s-(?:open|waiting)"><td class="ref">(OI-\d{4})<\/td><td>[^<]*<\/td><td>[\s\S]*?<\/td><td>[^<]*<\/td><td>([^<]*)<\/td>/g)) {
    const ids = items.match(/WI-\d{4}/g) ?? [];
    if (ids.length && ids.every((wi) => statusOf.get(wi) === 'Closed')) errors.push(`${ref} is open, but its work item is closed`);
  }

  const contents = docs.find((d) => d.path === DOC_INDEX)?.text ?? '';
  for (const { path } of docs) {
    // Only the product documents must be in the index: those directly in docs/, and those in docs/product/.
    const rest = path.slice('docs/'.length);
    if (!path.startsWith('docs/') || path === DOC_INDEX || (rest.includes('/') && !rest.startsWith('product/'))) continue;
    if (!contents.includes(`(${path.slice('docs/'.length)})`)) errors.push(`${path} is not listed in ${DOC_INDEX}`);
  }
  return errors;
}
