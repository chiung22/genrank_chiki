// GenRank.com에서 동네마다 이번 주 식당 질문의 AI 답을 받아 raw/에 둡니다(깃에는 올리지 않습니다).
// 사용: GENRANK_API_KEY=... node fetch.mjs [동네 ...]   이번 주 것을 이미 받은 동네는 건너뜁니다.
// 하루 한도에 걸리면 거기서 멈추고, 다음 날 다시 돌리면 남은 동네부터 받습니다.
import fs from 'node:fs'; import { thisWeek } from './week.mjs';
const KEY = process.env.GENRANK_API_KEY; if (!KEY) { console.error('GENRANK_API_KEY가 없습니다.'); process.exit(1); }
const RAW = new URL('raw/', import.meta.url), BASE = 'https://www.genrank.com/api/v2'; fs.mkdirSync(RAW, { recursive: true });
let last = 0;
async function get(path) {
  for (let i = 0; i < 4; i++) {
    const wait = last + 2200 - Date.now(); if (wait > 0) await new Promise(s => setTimeout(s, wait)); last = Date.now();
    const r = await fetch(BASE + path, { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(60000) }).catch(() => null);
    if (r?.ok) return { body: await r.json(), rest: r.headers.get('x-quota-remaining') };
    if (r && r.status !== 429 && r.status < 500) throw new Error(`${r.status} ${path}`);
    const s = Number(r?.headers.get('retry-after')) || 5 * 2 ** i; if (s > 120) throw new Error('조회 한도를 다 썼습니다. 받은 데까지는 남아 있습니다.');
    await new Promise(ok => setTimeout(ok, s * 1000));
  }
  throw new Error('다시 시도해도 받지 못함 ' + path);
}
const { body: { regions } } = await get('/regions?language=ko');
fs.writeFileSync(new URL('regions.json', RAW), JSON.stringify(regions));
const week = thisWeek(), seenFile = new URL('data/seen.json', import.meta.url), seen = fs.existsSync(seenFile) ? JSON.parse(fs.readFileSync(seenFile)) : {};
const have = f => fs.existsSync(f) && JSON.parse(fs.readFileSync(f)).results.some(q => q.week_start >= week);
const want = process.argv.slice(2).filter(a => a !== '--cafes-only'), cafesOnly = process.argv.includes('--cafes-only');
const todo = regions.filter(r => r.leaves.some(l => l.key === 'places-dining') && (want.length ? want.includes(r.slug) : (cafesOnly ? !fs.existsSync(new URL(r.slug + '-cafes.json', RAW)) : (seen[r.slug] ?? '') < week && !have(new URL(r.slug + '.json', RAW))))).sort((a, b) => (seen[a.slug] ?? '').localeCompare(seen[b.slug] ?? ''));
let bad = 0;
for (const r of todo) {
  const file = new URL(r.slug + '.json', RAW), cafeFile = new URL(r.slug + '-cafes.json', RAW);
  try {
    let diningBody = null, cafeBody = null;
    if (!cafesOnly) {
      const q = (await get(`/categories/places-dining/questions?language=ko&limit=200&region_id=${r.slug}`)).body.questions.filter(q => q.status === 'active' && q.region_id);
      const { body, rest } = await get(`/questions/results?language=ko&region_id=${r.slug}&slugs=${q.map(q => q.slug).join(',')}`);
      diningBody = body; console.log(r.slug, '식당 질문', body.results.length, '남은 조회', rest);
    }
    if (r.leaves.some(l => l.key === 'places-cafes')) {
      const { body: cbody, rest: crest } = await get(`/questions/results?language=ko&region_id=${r.slug}&slugs=places-cafes--${r.slug}`);
      cafeBody = cbody; console.log(r.slug, '카페 질문', cbody.results.length, '남은 조회', crest);
    }
    // 식당과 카페를 모두 받은 뒤에만 디스크에 기록해 카페 증발을 방지합니다.
    if (diningBody) fs.writeFileSync(file, JSON.stringify(diningBody));
    if (cafeBody) fs.writeFileSync(cafeFile, JSON.stringify(cafeBody));
  } catch (e) { bad++; console.log(r.slug, '실패', e.message); if (/한도/.test(e.message)) break; }
}
console.log('이번 주', week, '받을 곳', todo.length, '실패', bad); if (bad && bad === todo.length) process.exit(1);
