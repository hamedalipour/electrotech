/**
 * سنجش تکرار محتوای صفحات منطقه: کسر n-gram مشترک روی متن اصلی صفحه.
 * اجرا بعد از `npm run build`:  node scripts/measure-area-similarity.mjs
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const AREAS_DIR = 'out/areas';
const N = 5;

function mainText(html) {
  let s = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(nav|header|footer)[\s\S]*?<\/\1>/gi, ' ');
  const m = s.match(/<article[\s\S]*?<\/article>/i);
  if (m) s = m[0];
  return s
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/[\u200c\u200f\u200e]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function shingles(words) {
  const set = new Set();
  for (let i = 0; i + N <= words.length; i++) set.add(words.slice(i, i + N).join(' '));
  return set;
}

function jaccard(a, b) {
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

const slugs = readdirSync(AREAS_DIR, { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join(AREAS_DIR, d.name, 'index.html')))
  .map((d) => d.name);

const docs = slugs.map((slug) => {
  const words = mainText(readFileSync(join(AREAS_DIR, slug, 'index.html'), 'utf8'));
  return { slug, words, sh: shingles(words), len: words.length };
});

const pairs = [];
for (let i = 0; i < docs.length; i++) {
  for (let j = i + 1; j < docs.length; j++) {
    pairs.push({ a: docs[i].slug, b: docs[j].slug, sim: jaccard(docs[i].sh, docs[j].sh) });
  }
}
pairs.sort((x, y) => y.sim - x.sim);

const avg = pairs.reduce((s, p) => s + p.sim, 0) / pairs.length;
const shared = new Map();
for (const d of docs) for (const g of d.sh) shared.set(g, (shared.get(g) || 0) + 1);

const total = [...shared.values()].reduce((s, c) => s + c, 0);
const avgShingles = total / docs.length;

// سهم هر صفحه که روی همه‌ی ۲۴ صفحه تکرار شده = قالب مشترک
const allPresent = [...shared.values()].filter((c) => c === docs.length).length;

// سهم هر صفحه که هیچ صفحه‌ی دیگری ندارد = محتوای واقعاً یکتا
const uniqueRatio =
  docs.reduce((s, d) => {
    let u = 0;
    for (const g of d.sh) if (shared.get(g) === 1) u++;
    return s + u / d.sh.size;
  }, 0) / docs.length;

console.log(`pages: ${docs.length}  |  words/page: ${Math.min(...docs.map((d) => d.len))}-${Math.max(...docs.map((d) => d.len))}`);
console.log(`avg pairwise similarity: ${avg.toFixed(3)}`);
console.log(`max pairwise similarity: ${pairs[0].sim.toFixed(3)}  (${pairs[0].a} <-> ${pairs[0].b})`);
console.log(`boilerplate: ${((allPresent / avgShingles) * 100).toFixed(1)}% of an average page is text present on all ${docs.length} pages`);
console.log(`unique content: ${(uniqueRatio * 100).toFixed(1)}% of an average page is text found on no other page`);
console.log('top 5 pairs:');
for (const p of pairs.slice(0, 5)) console.log(`  ${p.sim.toFixed(3)}  ${p.a} <-> ${p.b}`);
