import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { thisWeek } from './week.mjs';
const u = f => new URL('site/' + f, import.meta.url), read = f => fs.readFileSync(u(f), 'utf8'), index = JSON.parse(fs.readFileSync(new URL('data/index.json', import.meta.url)));
const CATS = ['korean', 'japanese', 'chinese', 'western', 'cafes'];
const qSet = new Set();
const pages = ['', 'insights/', ...CATS.map(c => `category/${c}/`), ...index.flatMap(r => {
  const w = JSON.parse(fs.readFileSync(new URL(`data/${r.id}.json`, import.meta.url), 'utf8'));
  qSet.add(`places-dining--${r.slug}`);
  for (const x of [...w.items, ...(w.cafes ?? [])]) if (x.q) qSet.add(x.q);
  return [
    r.slug + '/',
    r.slug + '/from/',
    ...w.items.map((x, i) => `${r.slug}/shop/${x.slug ?? `shop-${i + 1}`}/`),
    ...(w.cafes ?? []).map((c, i) => `${r.slug}/cafe/${c.slug ?? `cafe-${i + 1}`}/`),
  ];
}), ...[...qSet].map(q => `q/${q}/`)];
const one = (h, re) => { const m = [...h.matchAll(re)]; assert.equal(m.length, 1, String(re)); return m[0][1]; };
test('한 주는 한국 시간 일요일에 시작한다', () => { assert.equal(thisWeek(new Date('2026-12-25T10:00:00Z')), '2026-12-20'); assert.equal(thisWeek(new Date('2026-12-26T14:59:00Z')), '2026-12-20'); assert.equal(thisWeek(new Date('2026-12-26T15:00:00Z')), '2026-12-27'); });
test('페이지마다 제목, 설명, 대표 주소가 다르고 공유 그림이 있다', () => {
  const seen = { t: new Set(), d: new Set(), c: new Set() };
  for (const p of pages) { const h = read(p + 'index.html'); seen.t.add(one(h, /<title>([^<]+)</g)); seen.d.add(one(h, /name="description" content="([^"]+)"/g)); const c = one(h, /rel="canonical" href="([^"]+)"/g); seen.c.add(c); assert.ok(c.endsWith('/' + p), c); const img = one(h, /property="og:image" content="([^"]+)"/g); assert.ok(fs.existsSync(u('og/' + img.split('/og/')[1])), img); const ld = JSON.parse(one(h, /ld\+json">(.*?)<\/script>/g)); assert.ok(ld['@type'] && ld.isBasedOn.url); }
  assert.equal(seen.t.size, pages.length); assert.equal(seen.c.size, pages.length); assert.ok(seen.d.size >= pages.length - 1);
});
test('사이트맵에 모든 페이지가 있다', () => assert.equal((read('sitemap.xml').match(/<loc>/g) ?? []).length, pages.length));
test('자바스크립트 없이도 첫 문서에 가게와 출처가 있다', () => { for (const r of index) { const w = JSON.parse(read(`data/${r.id}.json`)), h = read(r.slug + '/index.html'), f = read(r.slug + '/from/index.html'); for (const x of w.items) { assert.ok(h.includes(`<small>${x.shop.replaceAll('&', '&amp;')}</small>`), x.shop); assert.ok(f.includes('/q/' + x.q)); } assert.ok(h.includes('GenRank.com')); const data = JSON.parse(one(h, /id="data">([^<]+)<\/script>/g)); assert.ok(data.items.every(x => typeof x.ai === 'number' && typeof x.q === 'string')); } });
test('안쪽 링크가 모두 열린다', () => { for (const p of pages) for (const [, l] of read(p + 'index.html').matchAll(/<a href="(\/[^"#]*)"/g)) assert.ok(fs.existsSync(u(l.slice(1) + 'index.html')), p + ' → ' + l); });
test('올리는 파일에 키가 없다', () => { for (const f of fs.readdirSync(u(''), { recursive: true })) if (/\.(html|js|json|css|txt|xml)$/.test(f)) assert.ok(!/Bearer |GENRANK_API_KEY|proxy-injected/.test(read(f)), f); });
