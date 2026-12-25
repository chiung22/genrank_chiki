// raw/의 답에서 동네마다 벽 하나(가게 12곳)를 만들어 data/에 저장합니다.
import fs from 'node:fs'; import { DISH, WIDE, about, bare, dish, isShop, stem } from './dish.mjs';
const RAW = new URL('raw/', import.meta.url), OUT = new URL('data/', import.meta.url), SIZE = 12;
const regions = JSON.parse(fs.readFileSync(new URL('regions.json', RAW)));
const AI_KEY = {
  'openai/gpt-6-luna': 'gpt',
  'anthropic/claude-haiku-5.5': 'claude',
  'google/gemini-3.5-flash-lite': 'gemini',
  'serpapi/google-ai-overview': 'google',
  'serpapi/naver-ai-mode': 'ntab',
  'serpapi/naver-ai-overview': 'nbrief',
};
const AI_ORDER = ['gpt', 'claude', 'gemini', 'google', 'ntab', 'nbrief'];
const toAiKey = id => AI_KEY[id] ?? (id.includes('gpt') ? 'gpt' : id.includes('claude') ? 'claude' : id.includes('gemini') ? 'gemini' : id.includes('google') ? 'google' : id.includes('naver-ai-mode') ? 'ntab' : id.includes('naver') ? 'nbrief' : id);
export function shops(raw, place) {
  const M = new Map(), key = n => stem(n, place), every = [...new Set(raw.results.flatMap(q => q.responses.flatMap(r => r.entities.map(e => e.name))))];
  for (const q of raw.results) for (const r of q.responses) {
    if (r.status !== 'ok') continue; const E = r.entities.filter(e => e.role === 'answer' && isShop(e.name));
    for (const e of E) { const k = key(e.name), s = M.get(k) ?? { names: new Map(), ais: new Set(), texts: [], said: new Map(), qs: new Set() }; M.set(k, s);
      s.names.set(e.name, { n: (s.names.get(e.name)?.n ?? 0) + 1, slug: e.slug }); s.ais.add(r.model_id); s.qs.add(q.question.slug); const t = about(r.response_text, e.name, every, place); if (t.length) { s.texts.push(t); s.said.set(r.model_id, [...(s.said.get(r.model_id) ?? []), t]); } }
  }
  return [...M.values()].map(s => { const [name, v] = [...s.names].sort((a, b) => b[1].n - a[1].n || a[0].length - b[0].length)[0]; const aiList = [...new Set([...s.ais].map(toAiKey))].sort((a, b) => AI_ORDER.indexOf(a) - AI_ORDER.indexOf(b)); return { name, slug: v.slug, ais: s.ais.size, aiList, qs: [...s.qs], texts: s.texts, said: s.said, ...(dish(name, s.said) ?? { dish: null }) }; }).sort((a, b) => b.ais - a.ais || b.texts.length - a.texts.length || a.name.localeCompare(b.name));
}
export function pick(list, size = SIZE) {
  const out = [], n = {}; for (const [max, need, wide] of [[1, true, false], [2, true, false], [1, true, true], [2, false, true]]) for (const s of list) if ((s.say || !need) && (wide || !WIDE.has(s.dish)) && out.length < size && s.dish && s.ais > 1 && s.votes * 2 >= s.said.size && !out.includes(s) && (n[s.dish] ?? 0) < max) { out.push(s); n[s.dish] = (n[s.dish] ?? 0) + 1; }
  return out;
}
// 답에서 그 음식이 나온 한 줄을 그대로 가져옵니다. 표시 기호와 주소만 지웁니다.
const clean = s => s.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\(?\s*(https?:\/\/|www\.)\S+\s*\)?|\([a-z0-9.-]+\.(com|co\.kr|kr|net)[^)]*\)/gi, '').replace(/\*\*|`|^[\s>*#•-]+|^\d+[.)]\s*/g, '').replace(/\s*\[[\d, ]+\]/g, '').replace(/\s+/g, ' ').trim();
export function quote(s, place, others) {
  const re = DISH.find(d => d[0] === s.dish)[1], me = stem(s.name, place), all = [], rest = others.map(o => stem(o, place)).filter(o => o.length > 1 && !me.includes(o) && !o.includes(me));
  for (const [ai, texts] of s.said) for (const lines of texts) for (const l of lines) if (!l.startsWith('|')) for (const p of clean(l).split(/(?<=[.!?])\s+/)) {
    const head = /^([^:：]{1,40})[:：]\s*/.exec(p), t = head && (bare(head[1]).includes(me) || /^(특징|포인트|추천 ?이유|분위기|설명|추천 ?포인트)$/.test(head[1].trim())) ? p.slice(head[0].length) : p;
    if (!re.test(t) || t.length < 12 || t.length > 90 || /[:：]|^#|★|평점|\d원|₩|\d\.\d ?\(|영업 ?(중|종료)|주차|보다는|카카오맵|다이닝코드|식신|목록|고르라면|있으신가요|\?$/.test(t) || rest.some(o => bare(t).includes(o)) || (t.match(/\(/g) ?? []).length !== (t.match(/\)/g) ?? []).length) continue;
    all.push({ ai, t, k: (/(요|다)\.?$/.test(t) ? 0 : 60) + Math.abs(t.length - 42) });
  }
  return all.sort((a, b) => a.k - b.k)[0] ?? null;
}
export function cafeQuote(s, place, others) {
  const me = stem(s.name, place), all = [], rest = others.map(o => stem(o, place)).filter(o => o.length > 1 && !me.includes(o) && !o.includes(me));
  for (const [ai, texts] of s.said) for (const lines of texts) for (const l of lines) if (!l.startsWith('|')) for (const p of clean(l).split(/(?<=[.!?])\s+/)) {
    const head = /^([^:：]{1,40})[:：]\s*/.exec(p), t = head && (bare(head[1]).includes(me) || /^(특징|포인트|추천 ?이유|분위기|설명|추천 ?포인트)$/.test(head[1].trim())) ? p.slice(head[0].length) : p;
    if (t.length < 12 || t.length > 90 || /[:：]|^#|★|평점|\d원|₩|\d\.\d ?\(|영업 ?(중|종료)|주차|보다는|카카오맵|다이닝코드|식신|목록|고르라면|있으신가요|\?$/.test(t) || rest.some(o => bare(t).includes(o)) || (t.match(/\(/g) ?? []).length !== (t.match(/\)/g) ?? []).length) continue;
    all.push({ ai, t, k: (/(요|다)\.?$/.test(t) ? 0 : 60) + (/(커피|라떼|디저트|베이커리|빵|케이크|뷰|분위기|인테리어|로스팅|브런치|카페|원두|시그니처)/.test(t) ? 0 : 25) + Math.abs(t.length - 42) });
  }
  return all.sort((a, b) => a.k - b.k)[0] ?? null;
}
export function buildCafes(cafeRaw, place) {
  if (!cafeRaw?.results?.length) return [];
  const C = shops(cafeRaw, place), names = Object.fromEntries(cafeRaw.results.flatMap(q => q.models.map(m => [m.model_id, m.name]))), text = Object.fromEntries(cafeRaw.results.map(q => [q.question.slug, q.question.text]));
  const picked = C.filter(s => s.ais > 1).slice(0, 6);
  if (picked.length < 6) for (const s of C) if (picked.length < 6 && !picked.includes(s)) picked.push(s);
  return picked.map(s => {
    const q = cafeQuote(s, place, C.map(x => x.name)), at = s.qs[0];
    return { dish: '카페', shop: short(s.name, place), full: s.name, ai: s.ais, ais: s.aiList, q: at, ask: text[at], say: q && { ai: names[q.ai] ?? q.ai, text: q.t } };
  });
}
export const short = (name, place) => name.replace(/\s*\(.*?\)/g, '').replace(new RegExp(`\\s+(더)?${place}(\\S*점)?$|\\s+\\S*(본점|직영점|점)$`), '').trim() || name;
const file = u => JSON.parse(fs.readFileSync(u));
if (process.argv[1]?.endsWith('walls.mjs')) {
  const look = process.argv.slice(2), index = []; fs.mkdirSync(OUT, { recursive: true });
  const by = Object.fromEntries(regions.map(r => [r.id, r])), read = (n, or) => { const u = new URL(n, OUT); return fs.existsSync(u) ? file(u) : or; }, old = read('index.json', []), seen = read('seen.json', {});
  // 이번 주 자료가 없거나 가게가 모자란 동네는 지난 벽을 그대로 둡니다. 화면에는 그 벽의 주가 적힙니다.
  const keep = r => { const o = old.find(o => o.slug === r.slug); if (o) index.push(o); return Boolean(o); };
  for (const r of regions) {
    const src = new URL(r.slug + '.json', RAW); if (look.length && !look.includes(r.slug)) continue; if (!fs.existsSync(src)) { keep(r); continue; }
    const raw = file(src), main = raw.results.find(q => q.question.slug === 'places-dining--' + r.slug) ?? raw.results[0], place = main.question.text.replace(/ 맛집.*/, ''), week = raw.results.map(q => q.week_start).sort().at(-1), S = shops(raw, place), all = pick(S.map(s => ({ ...s, say: s.dish ? quote(s, place, S.map(x => x.name)) : null }))), W = all.slice(0, all.length === SIZE ? SIZE : 9);
    const text = Object.fromEntries(raw.results.map(q => [q.question.slug, q.question.text])), names = Object.fromEntries(raw.results.flatMap(q => q.models.map(m => [m.model_id, m.name])));
    if (look.length) { console.log(`\n== ${place} ${week} 가게 ${S.length}, 벽 ${W.length}`); for (const s of W) { const q = s.say; console.log(` ${s.dish} | ${short(s.name, place)} (${s.name}) | AI ${s.ais} | ${s.votes}/${s.said.size} | ${q ? names[q.ai] + ': ' + q.t : '인용 없음'}`); } continue; }
    seen[r.slug] = week; if (W.length < 9) { console.log(keep(r) ? '지난 벽 유지' : '빠짐', place, W.length); continue; }
    const prevMeta = old.find(o => o.slug === r.slug && o.week < week), prevWall = prevMeta && read(prevMeta.id + '.json', null);
    const prevSet = prevWall ? new Set(prevWall.items.map(x => stem(x.full, place))) : null;
    const cafeSrc = new URL(r.slug + '-cafes.json', RAW), cafes = fs.existsSync(cafeSrc) ? buildCafes(file(cafeSrc), place) : [];
    const id = `${r.slug}-${week.replaceAll('-', '')}`, items = W.map(s => { const q = s.say, at = s.qs.find(x => /-(korean|japanese|chinese|western)--/.test(x)) ?? s.qs[0], isNew = prevSet ? !prevSet.has(stem(s.name, place)) : false; return { dish: s.dish, shop: short(s.name, place), full: s.name, ai: s.ais, ais: s.aiList, q: at, ask: text[at], say: q && { ai: names[q.ai] ?? q.ai, text: q.t }, ...(isNew ? { isNew: true } : {}) }; });
    fs.writeFileSync(new URL(id + '.json', OUT), JSON.stringify({ id, slug: r.slug, place, week, items, ...(cafes.length ? { cafes } : {}) }));
    index.push({ slug: r.slug, place, id, week, area: (r.level === 'sido' ? r : by[r.parent_id])?.name_ko ?? r.name_ko, count: S.length, size: W.length });
  }
  if (!look.length) { fs.writeFileSync(new URL('regions.json', import.meta.url), JSON.stringify(Object.fromEntries(regions.map(r => [r.slug, r.aliases])))); fs.writeFileSync(new URL('seen.json', OUT), JSON.stringify(seen)); fs.writeFileSync(new URL('index.json', OUT), JSON.stringify(index, null, 1)); console.log('벽', index.length, '곳, 가게', index.reduce((n, x) => n + x.size, 0), '곳, AI 답에 나온 이름', index.reduce((n, x) => n + x.count, 0)); }
}
