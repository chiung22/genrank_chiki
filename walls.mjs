// raw/의 답에서 동네마다 벽 하나(가게 12곳)를 만들어 data/에 저장합니다.
import fs from 'node:fs'; import { DISH, WIDE, about, bare, dish, isShop, stem } from './dish.mjs'; import { wallId } from './week.mjs';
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
const clean = s => s.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\(?\s*(https?:\/\/|www\.)\S+\s*\)?|\([a-z0-9.-]+\.(com|co\.kr|kr|net)[^)]*\)/gi, '').replace(/\\([~*_`])/g, '$1').replace(/\*\*|`|^[\s>*#•-]+|^\d+[.)]\s*/g, '').replace(/\s*\[[\d, ]+\]/g, '').replace(/\s+/g, ' ').trim();
const AI_KO = { gpt: 'ChatGPT', claude: 'Claude', gemini: 'Gemini', google: '구글 AI', ntab: '네이버 탭', nbrief: '네이버 브리핑' };
const koAi = id => AI_KO[toAiKey(id)] ?? id;
const BAD_QUOTE = /\| | \||^\|[:：]|[:：]|^#|★|평점|\d원|₩|\d\.\d ?\(|영업 ?(중|종료)|주차|보다는|카카오맵|다이닝코드|식신|목록|고르라면|있으신가요|1인당 ?예산|선호 ?메뉴|\?$|[—–]\s*\S+(구|동|로|길)/;
const COMPLETE = /(요|다|니다|네요|어요|아요|예요|에요|죠|음|됨|함)[.!]?$/;
export function quote(s, place, others) {
  const re = DISH.find(d => d[0] === s.dish)[1], me = stem(s.name, place), all = [], rest = others.map(o => stem(o, place)).filter(o => o.length > 1 && !me.includes(o) && !o.includes(me));
  for (const [ai, texts] of s.said) for (const lines of texts) for (const l of lines) if (!l.includes('|')) for (const p of clean(l).split(/(?<=[.!?])\s+/)) {
    const head = /^([^:：]{1,40})[:：]\s*/.exec(p), t = head && (bare(head[1]).includes(me) || /^(특징|포인트|추천 ?이유|분위기|설명|추천 ?포인트)$/.test(head[1].trim())) ? p.slice(head[0].length) : p;
    if (!re.test(t) || t.length < 12 || t.length > 90 || t.includes('|') || !COMPLETE.test(t) || BAD_QUOTE.test(t) || rest.some(o => bare(t).includes(o)) || (t.match(/\(/g) ?? []).length !== (t.match(/\)/g) ?? []).length) continue;
    all.push({ ai, t, k: Math.abs(t.length - 42) });
  }
  return all.sort((a, b) => a.k - b.k)[0] ?? null;
}
export function cafeQuote(s, place, others) {
  const me = stem(s.name, place), all = [], rest = others.map(o => stem(o, place)).filter(o => o.length > 1 && !me.includes(o) && !o.includes(me));
  for (const [ai, texts] of s.said) for (const lines of texts) for (const l of lines) if (!l.includes('|')) for (const p of clean(l).split(/(?<=[.!?])\s+/)) {
    const head = /^([^:：]{1,40})[:：]\s*/.exec(p), t = head && (bare(head[1]).includes(me) || /^(특징|포인트|추천 ?이유|분위기|설명|추천 ?포인트)$/.test(head[1].trim())) ? p.slice(head[0].length) : p;
    if (t.length < 12 || t.length > 90 || t.includes('|') || !COMPLETE.test(t) || BAD_QUOTE.test(t) || rest.some(o => bare(t).includes(o)) || (t.match(/\(/g) ?? []).length !== (t.match(/\)/g) ?? []).length) continue;
    all.push({ ai, t, k: (/(커피|라떼|디저트|베이커리|빵|케이크|뷰|분위기|인테리어|로스팅|브런치|카페|원두|시그니처)/.test(t) ? 0 : 25) + Math.abs(t.length - 42) });
  }
  return all.sort((a, b) => a.k - b.k)[0] ?? null;
}
const CAFE_KIND = [
  ['소금빵', /소금빵/],
  ['베이글', /베이글/],
  ['도넛', /도넛|도너츠/],
  ['파이·타르트', /파이|타르트|에그타르트|키슈/],
  ['케이크', /케이크|치즈케이크|티라미수|밀푀유|쇼트케이크/],
  ['와플·크로플', /크로플|와플|팬케이크|프렌치토스트/],
  ['구움과자', /휘낭시에|마들렌|까눌레|스콘|쿠키|마카롱|약과/],
  ['빙수·젤라또', /빙수|젤라또|아이스크림|파르페/],
  ['티하우스', /티하우스|티 ?룸|홍차|밀크티|말차|녹차|전통차|보이차|차 ?전문/],
  ['에스프레소바', /에스프레소 ?바|에스프레소/],
  ['브런치', /브런치|샌드위치|샐러드|파니니/],
  ['한옥 카페', /한옥/],
  ['오션뷰', /오션뷰|바다 ?뷰|바다가 ?보이|해변|바닷가/],
  ['루프탑·뷰', /루프탑|리버뷰|강뷰|시티뷰|남산뷰|전망|뷰 ?맛집/],
  ['갤러리 카페', /갤러리|전시|복합문화|창고형|폐공장/],
  ['북카페', /북카페|서점|책/],
  ['베이커리', /베이커리|빵집|빵|크루아상|바게트|식빵|브레드|페이스트리/],
  ['로스터리', /로스터리|로스팅|스페셜티|핸드드립|드립 ?커피|원두|싱글 ?오리진|브루잉/],
  ['디저트', /디저트|푸딩|크림|달콤/],
  ['대형 카페', /대형|넓은|정원|마당|테라스/],
];
export function cafeKind(name, said) {
  const all = [name, ...[...said.values()].flat(2)].join(' ');
  for (const [label, re] of CAFE_KIND) if (re.test(name)) return label;
  const counts = CAFE_KIND.map(([label, re]) => {
    let votes = 0;
    for (const texts of said.values()) if (re.test(texts.flat().join(' '))) votes++;
    return { label, votes };
  }).filter(x => x.votes > 0).sort((a, b) => b.votes - a.votes);
  return counts[0]?.label ?? (/커피|coffee|roast/i.test(all) ? '커피' : '카페');
}
const CAFE_VIBE = [
  ['폐공장·빈티지', /폐공장|인더스트리얼|벽돌|빈티지|창고형|레트로/],
  ['갤러리·전시', /갤러리|전시|복합문화|조형물|예술/],
  ['한옥·고즈넉', /한옥|고즈넉|전통|기와/],
  ['오션뷰', /오션뷰|바다 ?뷰|바다가|해변|바닷가/],
  ['정원·자연뷰', /정원|숲|산 ?뷰|강뷰|리버뷰|호수|마당|테라스|통창|야외/],
  ['루프탑', /루프탑|옥상/],
  ['조용·차분', /조용|차분|대화하기|작업|한적|여유|카공|독서/],
  ['아늑·우드톤', /아늑|따뜻|우드|포근|코지|소박|골목/],
  ['힙한·모던', /모던|미니멀|세련|감각적|유니크|트렌디|힙한|힙하|플래그십/],
  ['대형 공간', /대형|넓은|층고|복층|2층|3층|탁 ?트인/],
  ['유럽 감성', /유럽|파리|프랑스|이국적|앤틱|클래식/],
  ['포토존·감성', /포토존|사진|인스타|감성|예쁜|분위기/],
];
export function cafeVibe(name, said) {
  const hit = CAFE_VIBE.map(([label, re]) => {
    let votes = 0;
    for (const texts of said.values()) if (re.test(texts.flat().join(' '))) votes++;
    if (re.test(name)) votes += 2;
    return { label, votes };
  }).filter(x => x.votes > 0).sort((a, b) => b.votes - a.votes);
  if (hit.length) return hit.slice(0, 2).map(x => x.label).join(' · ');
  return '';
}
export function buildCafes(cafeRaw, place) {
  if (!cafeRaw?.results?.length) return [];
  const C = shops(cafeRaw, place), names = Object.fromEntries(cafeRaw.results.flatMap(q => q.models.map(m => [m.model_id, m.name]))), text = Object.fromEntries(cafeRaw.results.map(q => [q.question.slug, q.question.text]));
  const picked = C.filter(s => s.ais > 1).slice(0, 6);
  if (picked.length < 6) for (const s of C) if (picked.length < 6 && !picked.includes(s)) picked.push(s);
  const used = new Set();
  return picked.map((s, idx) => {
    const q = cafeQuote(s, place, C.map(x => x.name)), at = s.qs[0], kind = cafeKind(s.name, s.said), vibe = cafeVibe(s.name, s.said);
    let sl = safeSlug(s.slug, `cafe-${idx + 1}`);
    if (used.has(sl)) sl = `${sl}-${idx + 1}`;
    used.add(sl);
    return { slug: sl, dish: kind, ...(vibe ? { vibe } : {}), shop: short(s.name, place), full: s.name, ai: s.ais, ais: s.aiList, q: at, ask: text[at], say: q && { ai: koAi(q.ai), text: q.t } };
  });
}
export const short = (name, place) => {
  const ko = /^[A-Za-z0-9\s&.'\-]+\(([가-힣][^)]*)\)/.exec(name);
  const base = ko ? ko[1].trim() : name.replace(/\s*\(.*?\)/g, '');
  return base.replace(new RegExp(`\\s+(더)?${place}(\\S*점)?$|\\s+\\S*(본점|직영점|점)$`), '').trim() || name;
};
const safeSlug = (raw, fallback) => {
  const s = String(raw || '').trim().toLowerCase().replace(/[^a-z0-9가-힣-]+/g, '-').replace(/^-+|-+$/g, '');
  return s || fallback;
};
export const dishCat = (d, qs = [], name = '') => {
  if (/^(오마카세|초밥|돈카츠|라멘|철판요리|소바|우동|텐동|덮밥|회|야키토리|이자카야|일식)$/.test(d)) return 'japanese';
  if (/^(마라탕|훠궈|양꼬치|딤섬|만두|베이징덕|짬뽕|짜장면|탕수육|중화비빔밥|중국요리|우육면|야끼우동)$/.test(d)) return 'chinese';
  if (/^(피자|파스타|햄버거|스테이크|오므라이스|타코|커리|브런치|프랑스요리|태국요리|스페인요리|양식|빵)$/.test(d)) return 'western';
  const hasQ = c => qs.some(q => q.includes(`-${c}--`));
  if (/중화|반점|차이나/.test(name) || (hasQ('chinese') && !hasQ('korean'))) return 'chinese';
  if (/가마메시|스시|히츠마부시/.test(name) || (hasQ('japanese') && !hasQ('korean'))) return 'japanese';
  if (hasQ('western') && !hasQ('korean')) return 'western';
  return 'korean';
};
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
    if (look.length) { console.log(`\n== ${place} ${week} 가게 ${S.length}, 벽 ${W.length}`); for (const s of W) { const q = s.say; console.log(` ${s.dish} | ${short(s.name, place)} (${s.name}) | AI ${s.ais} | ${s.votes}/${s.said.size} | ${q ? koAi(q.ai) + ': ' + q.t : '인용 없음'}`); } continue; }
    if (W.length < 9) { seen[r.slug] = week; console.log(keep(r) ? '지난 벽 유지' : '빠짐', place, W.length); continue; }
    const prevMeta = old.find(o => o.slug === r.slug && o.week <= week), prevWall = prevMeta && read(prevMeta.id + '.json', null);
    const prevSet = (prevMeta && prevMeta.week < week && prevWall) ? new Set(prevWall.items.map(x => stem(x.full, place))) : null;
    const cafeSrc = new URL(r.slug + '-cafes.json', RAW), needCafe = r.leaves?.some(l => l.key === 'places-cafes');
    const hasCafeRaw = fs.existsSync(cafeSrc);
    const cafes = hasCafeRaw ? buildCafes(file(cafeSrc), place) : (prevWall?.cafes ?? []);
    if (!needCafe || hasCafeRaw) seen[r.slug] = week;
    const usedSlugs = new Set();
    const items = W.map((s, idx) => { const q = s.say, cat = dishCat(s.dish, s.qs, s.name), at = s.qs.find(x => x.includes(`-${cat}--`)) ?? s.qs.find(x => x.startsWith('places-dining--')) ?? s.qs[0], isNew = prevSet ? !prevSet.has(stem(s.name, place)) : Boolean(prevMeta?.week === week && prevWall?.items.find(x => x.full === s.name)?.isNew); let sl = safeSlug(s.slug, `shop-${idx + 1}`); if (usedSlugs.has(sl)) sl = `${sl}-${idx + 1}`; usedSlugs.add(sl); return { slug: sl, cat, dish: s.dish, shop: short(s.name, place), full: s.name, ai: s.ais, ais: s.aiList, q: at, ask: text[at], say: q && { ai: koAi(q.ai), text: q.t }, ...(isNew ? { isNew: true } : {}) }; });
    const id = wallId(`${r.slug}-${week.replaceAll('-', '')}`, { items, cafes }, n => read(n + '.json', null));
    fs.writeFileSync(new URL(id + '.json', OUT), JSON.stringify({ id, slug: r.slug, place, week, items, ...(cafes.length ? { cafes } : {}) }));
    index.push({ slug: r.slug, place, id, week, area: (r.level === 'sido' ? r : by[r.parent_id])?.name_ko ?? r.name_ko, count: S.length, size: W.length });
  }
  if (!look.length) { fs.writeFileSync(new URL('regions.json', import.meta.url), JSON.stringify(Object.fromEntries(regions.map(r => [r.slug, r.aliases])))); fs.writeFileSync(new URL('seen.json', OUT), JSON.stringify(seen)); fs.writeFileSync(new URL('index.json', OUT), JSON.stringify(index, null, 1)); console.log('벽', index.length, '곳, 가게', index.reduce((n, x) => n + x.size, 0), '곳, AI 답에 나온 이름', index.reduce((n, x) => n + x.count, 0)); }
}
