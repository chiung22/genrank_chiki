// data/의 벽을 읽어 site/에 동네마다 한 페이지씩 만듭니다. 서버 없이 그대로 올립니다.
import fs from 'node:fs';
const here = u => new URL(u, import.meta.url), read = u => fs.readFileSync(here(u), 'utf8'), SITE = process.env.SITE_URL ?? '', HOME = 'seoul-seongdong';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const pins = JSON.parse(read('pins.json')), index = JSON.parse(read('data/index.json')).filter(r => pins[r.slug] || console.log('지도 위치가 없어 뺌', r.slug));
const day = w => { const [y, m, d] = w.split('-'); return `${y}년 ${+m}월 ${+d}일`; }, gen = s => `https://www.genrank.com/ko-kr/q/${encodeURIComponent(s)}`;
const TILT = [-2, 1.5, -1, 2, 1, -2, 2, -1.5, -1, 2, -2, 1];
const ld = o => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...o }).replaceAll('<', '\\u003c')}</script>\n`;
const share = (path, title, text, slug) => `${SITE ? `<link rel="canonical" href="${SITE}${path}">\n<meta property="og:url" content="${SITE}${path}">\n<meta property="og:image" content="${SITE}/og/${slug}.png">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta property="og:image:alt" content="빨간 벽에 음식 이름이 적힌 종이가 붙어 있고 한 장이 떨어진다">\n<meta name="twitter:card" content="summary_large_image">\n` : ''}<meta property="og:type" content="website">
<meta property="og:site_name" content="싫은 것만 떼기">
<meta property="og:locale" content="ko_KR">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(text)}">
`;
const SOURCE = { '@type': 'Dataset', name: 'GenRank.com', url: 'https://www.genrank.com/ko-kr' };
const AI_INFO = [
  { key: 'gpt', name: 'ChatGPT', group: 'global' },
  { key: 'claude', name: 'Claude', group: 'global' },
  { key: 'gemini', name: 'Gemini', group: 'global' },
  { key: 'google', name: '구글 AI', group: 'global' },
  { key: 'ntab', name: '네이버 탭', group: 'naver' },
  { key: 'nbrief', name: '네이버 브리핑', group: 'naver' },
];
function analyze(w) {
  const items = w.items, total = items.length;
  const hasN = x => (x.ais ?? []).some(k => k === 'ntab' || k === 'nbrief');
  const hasG = x => (x.ais ?? []).some(k => k === 'gpt' || k === 'claude' || k === 'gemini' || k === 'google');
  const both = items.filter(x => hasN(x) && hasG(x));
  const naverOnly = items.filter(x => hasN(x) && !hasG(x));
  const globalOnly = items.filter(x => !hasN(x) && hasG(x));
  const unanimous = items.filter(x => x.ai >= 6);
  const overlapPct = total ? Math.round((both.length / total) * 100) : 0;
  const byModel = AI_INFO.map(m => ({ ...m, count: items.filter(x => (x.ais ?? []).includes(m.key)).length })).sort((a, b) => b.count - a.count);
  return { total, both, naverOnly, globalOnly, unanimous, overlapPct, byModel };
}
function page(w, home, meta) {
  const path = home ? '/' : `/${w.slug}/`, title = home ? '이건 안 먹을래! | 둘이 메뉴 정하는 법' : `${w.place} 뭐 먹지? 이건 안 먹을래!`, dishes = w.items.slice(0, 5).map(i => i.dish).join(', ');
  const an = analyze(w);
  const desc = `${w.place}에서 GenRank 6대 AI가 추천한 가게 ${w.items.length}곳(네이버·글로벌 AI 일치율 ${an.overlapPct}%). 싫은 것만 떼면 남는 집으로 결정됩니다. ${dishes} 등.`;
  const qMain = `places-dining--${w.slug}`;
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${share(path, title, '싫은 것만 떼 줘. 남는 데로 가자.', w.slug)}${ld({ '@type': 'WebApplication', name: '이건 안 먹을래!', url: SITE + path, description: desc, inLanguage: 'ko', applicationCategory: 'LifestyleApplication', operatingSystem: '모든 브라우저', isAccessibleForFree: true, offers: { '@type': 'Offer', price: 0, priceCurrency: 'KRW' }, isBasedOn: SOURCE, areaServed: w.place })}<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' fill='%23c9372c'/%3E%3Cpath d='M9 6h14v20H9z' fill='%23fffdf6'/%3E%3Cpath d='M12 3h8v6h-8z' fill='%23ffd23e'/%3E%3C/svg%3E">
<link rel="preload" href="/font.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/leaflet/leaflet.css">
<link rel="stylesheet" href="/style.css">
</head>
<body>
<div id="app">
  <header><div class="top"><h1 id="t" tabindex="-1">싫은 것만 떼세요</h1><button class="place" id="place" aria-haspopup="dialog" aria-label="동네 바꾸기, 지금 ${esc(w.place)}">${esc(w.place)}<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="5.5"/><path d="m12.5 12.5 5 5"/></svg></button></div><p id="s">먹고 싶은 건 안 골라도 돼요.</p><div id="filters" class="filters" role="group" aria-label="AI 편애로 한 번에 떼기" hidden></div></header>
  <main><div id="wall" role="group" aria-label="${esc(w.place)} 가게">${w.items.map((x, i) => `<button class="slot" data-i="${i}" data-n="${esc(x.dish)}" style="--r:${TILT[i]}deg" aria-pressed="false" aria-label="${esc(`${x.dish}, ${x.shop} 떼기`)}"><b${x.shop.length >= 6 ? ' class="long-shop"' : ''} aria-hidden="true"><i${x.dish.length > 3 ? ` class="${x.dish.length > 4 ? 'l5' : 'l4'}"` : ''}>${esc(x.dish)}</i><small>${esc(x.shop)}</small>${x.isNew ? '<em class="stamp new">NEW</em>' : (x.ai >= 6 ? '<em class="stamp">6/6</em>' : '')}</b></button>`).join('')}</div>
  <div id="pass" hidden><svg viewBox="0 0 230 190" aria-hidden="true"><rect x="78" y="8" width="74" height="142" rx="12" fill="#26110d"/><rect x="85" y="20" width="60" height="112" fill="#fffdf6"/><path d="M95 76h34m-13-14 15 14-15 14" fill="none" stroke="#c9372c" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="M0 118q38-14 70-4l16 6q9 6 2 14-6 6-16 3l-14-3 28 20q9 9 1 16-7 5-15 0L36 154 0 164z" fill="#ffd9bd"/><path d="M230 78q-34-16-66-6l-18 7q-9 6-3 14 6 6 16 3l16-3-30 18q-9 9-2 16 7 6 16 0l36-20 35 8z" fill="#f0b48d"/></svg></div>
  <div id="why" hidden></div></main>
  <footer><div><p id="n" aria-live="polite">싫은 게 없으면 그냥 넘겨요.</p><span class="btns"><button class="go sub" id="b3" hidden></button><button class="go sub" id="b2" hidden></button><button class="go" id="b1">다 뗐어요</button></span></div></footer>
</div>
<section id="brief" aria-label="${esc(w.place)} AI 편애 분석">
  <div class="brief-in">
    <p class="brief-kicker">출처: <a href="${gen(qMain)}" target="_blank" rel="noopener">GenRank.com ${esc(w.place)} 맛집 질문</a> · ${day(w.week)} 주</p>
    <h2>${esc(w.place)} 6대 AI 편애 리포트</h2>
    <p class="brief-lead">AI 6곳이 ${esc(w.place)}에서 언급한 식당 <strong>${meta?.count ?? w.items.length}곳</strong> 중 2곳 이상 합의한 <strong>${an.total}곳</strong>을 분석한 결과, 네이버 AI와 글로벌 AI가 함께 꼽은 집은 <strong>${an.both.length}곳(일치율 ${an.overlapPct}%)</strong>입니다.${an.unanimous.length ? ` 6곳 만장일치는 <strong>${esc(an.unanimous.map(x => `${x.shop}(${x.dish})`).join(', '))}</strong>입니다.` : ` 최다 합의는 AI ${Math.max(...w.items.map(x => x.ai))}곳이 꼽은 <strong>${esc(w.items[0].shop)}(${esc(w.items[0].dish)})</strong>입니다.`}</p>
    <div class="brief-stats">
      <div class="stat"><b>${an.overlapPct}%</b><span>네이버·글로벌 AI 일치율 (${an.both.length}/${an.total})</span></div>
      <div class="stat"><b>${an.naverOnly.length}곳</b><span>네이버 AI 단독 픽${an.naverOnly.length ? `: ${esc(an.naverOnly.slice(0, 2).map(x => x.shop).join(', '))}` : ' 없음'}</span></div>
      <div class="stat"><b>${an.globalOnly.length}곳</b><span>글로벌 AI 단독 픽${an.globalOnly.length ? `: ${esc(an.globalOnly.slice(0, 2).map(x => x.shop).join(', '))}` : ' 없음'}</span></div>
    </div>
    <ul class="brief-models">${an.byModel.map(m => `<li><span>${esc(m.name)}</span><strong>${m.count}/${an.total}곳 추천</strong></li>`).join('')}</ul>
    <h3>${esc(w.place)} 벽보 가게 ${an.total}곳 한눈에 보기</h3>
    <ul class="brief-shops">${w.items.map((x, i) => `<li><a href="/${w.slug}/shop-${i + 1}/"><strong>${esc(x.dish)} · ${esc(x.full)}</strong></a> <span>AI 6곳 중 ${x.ai}곳</span>${x.say ? `<p>“${esc(x.say.text)}” <cite>— ${esc(x.say.ai)}</cite></p>` : ''}<p class="mini-src"><a href="${gen(x.q)}" target="_blank" rel="noopener">GenRank 원본 질문 (${esc(x.ask)})</a></p></li>`).join('')}</ul>
  </div>
</section>
<p class="from">출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a> (${day(w.week)} 주) · <a href="${gen(qMain)}" target="_blank" rel="noopener">${esc(w.place)} 원본 질문</a> · <a href="/${w.slug}/from/">어떻게 골랐나요</a></p>
<dialog id="find" data-slug="${w.slug}" aria-label="동네 찾기">
  <form id="ask"><input id="q" type="search" enterkeyhint="search" autocomplete="off" placeholder="동네 이름 (예: 홍대, 잠실)" aria-label="동네 이름"><button type="button" id="shut">닫기</button></form>
  <div class="row"><button type="button" id="near"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="5"/><path d="M10 1v4m0 10v4M1 10h4m10 0h4"/></svg>내 주변</button><p id="msg" aria-live="polite"></p></div>
  <ul id="hits" hidden></ul><div id="map"></div>
</dialog>
<script type="application/json" id="data">${JSON.stringify({ id: w.id, slug: w.slug, place: w.place, week: w.week, items: w.items.map(({ dish, shop, full, ai, ais, say, q, ask, isNew }) => ({ dish, shop, full, ai, ...(ais ? { ais } : {}), say, q, ask, ...(isNew ? { isNew: true } : {}) })) }).replaceAll('<', '\\u003c')}</script>
<script type="module" src="/app.js"></script>
<script type="module" src="/map.js"></script>
</body>
</html>
`;
}
function shopPage(w, x, i) {
  const p = `/${w.slug}/shop-${i + 1}/`, t = `${w.place} ${x.dish} 맛집 ${x.full} | 이건 안 먹을래!`;
  const desc = `${w.place} ${x.full}(${x.dish}): GenRank 6대 AI 중 ${x.ai}곳 추천. ${x.say ? x.say.text : ''}`.trim();
  const mapUrl = `https://map.naver.com/p/search/${encodeURIComponent(x.full.includes(w.place) ? x.full : w.place + ' ' + x.full)}`;
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(t)}</title>
<meta name="description" content="${esc(desc)}">
${share(p, t, desc, w.slug)}${ld({ '@type': 'Restaurant', name: x.full, servesCuisine: x.dish, url: SITE + p, address: { '@type': 'PostalAddress', addressLocality: w.place, addressCountry: 'KR' }, isBasedOn: SOURCE })}<link rel="preload" href="/font.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css">
</head>
<body>
<section id="list">
  <p><a href="/${w.slug}/">← ${esc(w.place)} 벽보로 돌아가기</a></p>
  <h1>${esc(x.dish)} · ${esc(x.full)}</h1>
  <p><strong>${esc(w.place)}</strong>에서 GenRank.com 6대 AI 중 <strong>${x.ai}곳</strong>이 추천한 가게입니다. (${day(w.week)} 주 측정)</p>
  ${x.say ? `<blockquote>“${esc(x.say.text)}” <cite>— ${esc(x.say.ai)}</cite></blockquote>` : ''}
  <h2>6대 AI 추천 현황</h2>
  <ul class="brief-models">${AI_INFO.map(m => { const yes = (x.ais ?? []).includes(m.key); return `<li><span>${esc(m.name)}</span><strong>${yes ? '찬성 (추천)' : '미추천'}</strong></li>`; }).join('')}</ul>
  <p class="shop-actions"><a class="map-btn" href="${mapUrl}" target="_blank" rel="noopener">네이버 지도에서 보기</a> <a class="src-btn" href="${gen(x.q)}" target="_blank" rel="noopener">출처: GenRank.com 원본 질문 (${esc(x.ask)})</a></p>
  <p class="src">출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a> (${day(w.week)} 주) · <a href="/${w.slug}/from/">${esc(w.place)} 선정 기준 보기</a></p>
</section>
</body>
</html>
`;
}
function from(w) {
  const t = `${w.place} 벽의 가게는 어떻게 골랐나요`, url = `${SITE}/${w.slug}/from/`;
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(t)}</title>
<meta name="description" content="${esc(`${w.place} 맛집을 AI 6곳에 물었을 때 두 곳 이상이 말한 가게와 그 답입니다. ${w.items.slice(0, 5).map(i => i.full).join(', ')} 등.`)}">
${share(`/${w.slug}/from/`, t, `${w.place}에서 AI 두 곳 이상이 말한 가게 ${w.items.length}곳`, w.slug)}${ld({ '@type': 'ItemList', name: t, url, numberOfItems: w.items.length, isBasedOn: SOURCE, itemListElement: w.items.map((x, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'Restaurant', name: x.full, servesCuisine: x.dish, address: { '@type': 'PostalAddress', addressLocality: w.place, addressCountry: 'KR' } } })) })}<link rel="preload" href="/font.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css">
</head>
<body>
<section id="list">
  <p><a href="/${w.slug}/">${esc(w.place)} 벽으로 돌아가기</a></p>
  <h1>${esc(w.place)} 벽, 이렇게 골랐습니다</h1>
  <p>AI 6곳에 “${esc(w.place)} 맛집 추천해 줘” 같은 질문을 했을 때, 두 곳 이상이 말한 가게에서 음식이 겹치지 않게 골랐습니다.</p>
  <ul>${w.items.map(x => `<li><h3>${esc(x.dish)} <span>${esc(x.full)}</span></h3>${x.say ? `<p>“${esc(x.say.text)}” <cite>${esc(x.say.ai)}</cite></p>` : ''}<p class="src">AI 6곳 중 ${x.ai}곳이 말함. <a href="${gen(x.q)}">${esc(x.ask)}, GenRank.com ${day(w.week)} 주</a></p></li>`).join('')}</ul>
  <p>AI가 많이 말했다는 뜻이고 맛의 순위는 아닙니다. 음식 이름은 AI 답에서 뽑았고, 문을 닫았거나 메뉴가 바뀐 곳이 있을 수 있으니 가기 전에 지도에서 확인하세요.</p>
  <h2>다른 동네</h2>
  <nav>${index.map(r => `<a href="/${r.slug}/from/">${esc(r.place)}</a>`).join(' ')}</nav>
  <p class="src">출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a> (${day(w.week)}에 시작한 주). 뗀 것은 링크에만 담기고 어디에도 저장하지 않습니다. ‘내 주변’의 위치는 이 기기 안에서만 계산합니다. 지도 그림은 OpenStreetMap에서 받아 오며, 동네 경계 자료는 통계청(2018)입니다.</p>
</section>
</body>
</html>
`;
}
fs.rmSync(here('site/'), { recursive: true, force: true }); fs.mkdirSync(here('site/data/'), { recursive: true });
let letters = '', allShopUrls = [];
for (const r of index) {
  const w = JSON.parse(read(`data/${r.id}.json`)), html = page(w, false, r); letters += html;
  fs.mkdirSync(here(`site/${r.slug}/`)); fs.writeFileSync(here(`site/${r.slug}/index.html`), html);
  const f = from(w); letters += f; fs.mkdirSync(here(`site/${r.slug}/from/`)); fs.writeFileSync(here(`site/${r.slug}/from/index.html`), f);
  w.items.forEach((x, i) => {
    const sp = shopPage(w, x, i); letters += sp;
    fs.mkdirSync(here(`site/${r.slug}/shop-${i + 1}/`)); fs.writeFileSync(here(`site/${r.slug}/shop-${i + 1}/index.html`), sp);
    allShopUrls.push([`${r.slug}/shop-${i + 1}/`, r.week]);
  });
  if (r.slug === HOME) { const h = page(w, true, r); letters += h; fs.writeFileSync(here('site/index.html'), h); }
}
// 지난주에 보낸 링크도 열리도록 지난 벽을 그대로 둡니다.
for (const f of fs.readdirSync(here('data/'))) if (/-\d{8}\.json$/.test(f)) { const t = read('data/' + f); letters += t; fs.writeFileSync(here('site/data/' + f), t); }
const regions = JSON.parse(read('regions.json')), dongs = JSON.parse(read('dongs.json')), places = JSON.stringify({ walls: index.map(r => ({ slug: r.slug, place: r.place, area: r.area, at: pins[r.slug], aliases: regions[r.slug] ?? [] })), ...dongs });
letters += places; fs.writeFileSync(here('site/places.json'), places);
const LEAF = import.meta.resolve('leaflet/dist/leaflet.js'); fs.mkdirSync(here('site/leaflet/')); for (const f of ['leaflet.js', 'leaflet.css']) fs.copyFileSync(new URL(f, LEAF), here('site/leaflet/' + f)); fs.copyFileSync(new URL('../LICENSE', LEAF), here('site/leaflet/LICENSE.txt'));
for (const f of ['app.js', 'engine.js', 'find.js', 'map.js', 'style.css']) { const t = read(f); letters += t; fs.writeFileSync(here('site/' + f), t); }
fs.mkdirSync(here('site/og/')); for (const r of index) fs.copyFileSync(here(`og/${r.slug}.png`), here(`site/og/${r.slug}.png`)); fs.copyFileSync(here('OFL.txt'), here('site/OFL.txt'));
fs.writeFileSync(here('site/404.html'), `<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>없는 주소</title><link rel="stylesheet" href="/style.css"><div id="app"><header><h1>없는 동네예요</h1><p><a href="/">벽으로 돌아가기</a></p></header></div></html>`);
fs.writeFileSync(here('site/vercel.json'), JSON.stringify({ trailingSlash: true, headers: [{ source: '/(.*)', headers: [{ key: 'Content-Security-Policy', value: "default-src 'self'; img-src 'self' data: https://tile.openstreetmap.org; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'" }, { key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }] }] }, null, 1));
fs.writeFileSync(here('site/robots.txt'), `User-agent: *\nAllow: /\n${SITE ? `Sitemap: ${SITE}/sitemap.xml\n` : ''}`);
if (SITE) fs.writeFileSync(here('site/sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[['', index.find(r => r.slug === HOME).week], ...index.flatMap(r => [[r.slug + '/', r.week], [r.slug + '/from/', r.week]]), ...allShopUrls].map(([p, d]) => `<url><loc>${SITE}/${p}</loc><lastmod>${d}</lastmod></url>`).join('')}</urlset>\n`);
// 글꼴은 화면에 쓰는 글자만 남깁니다(Do Hyeon, SIL OFL 1.1).
const ttf = here('raw/DoHyeon-Regular.ttf'); fs.mkdirSync(here('raw/'), { recursive: true });
if (!fs.existsSync(ttf)) { const r = await fetch('https://raw.githubusercontent.com/google/fonts/main/ofl/dohyeon/DoHyeon-Regular.ttf'); if (!r.ok) throw new Error('글꼴을 받지 못함 ' + r.status); fs.writeFileSync(ttf, Buffer.from(await r.arrayBuffer())); }
const { default: subset } = await import('subset-font');
fs.writeFileSync(here('site/font.woff2'), await subset(fs.readFileSync(ttf), [...new Set(letters + '0123456789')].join(''), { targetFormat: 'woff2' }));
console.log('페이지', index.length + 1, '글꼴', Math.round(fs.statSync(here('site/font.woff2')).size / 1024) + 'KB');
