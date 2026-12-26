// data/의 벽을 읽어 site/에 동네마다 한 페이지씩 만듭니다. 서버 없이 그대로 올립니다.
import fs from 'node:fs';
const here = u => new URL(u, import.meta.url), read = u => fs.readFileSync(here(u), 'utf8'), SITE = process.env.SITE_URL ?? '', HOME = 'seoul-seongdong';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const pins = JSON.parse(read('pins.json')), index = JSON.parse(read('data/index.json')).filter(r => pins[r.slug] || console.log('지도 위치가 없어 뺌', r.slug));
const day = w => { const [y, m, d] = w.split('-'); return `${y}년 ${+m}월 ${+d}일`; }, gen = s => `https://www.genrank.com/ko-kr/q/${encodeURIComponent(s)}`;
const TILT = [-2, 1.5, -1, 2, 1, -2, 2, -1.5, -1, 2, -2, 1];
const ld = o => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...o }).replaceAll('<', '\\u003c')}</script>\n`;
const share = (path, title, text, slug, alt = '빨간 벽에 음식 이름이 적힌 종이가 붙어 있고 한 장이 떨어진다') => `${SITE ? `<link rel="canonical" href="${SITE}${path}">\n<meta property="og:url" content="${SITE}${path}">\n<meta property="og:image" content="${SITE}/og/${slug}.png">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta property="og:image:alt" content="${esc(alt)}">\n<meta name="twitter:card" content="summary_large_image">\n` : ''}<meta property="og:type" content="website">
<meta property="og:site_name" content="이건 안 먹을래!">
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
function nationalReport(allWalls) {
  const rows = allWalls.map(({ w, r }) => ({ w, r, an: analyze(w) })).sort((a, b) => b.an.overlapPct - a.an.overlapPct || a.w.place.localeCompare(b.w.place));
  const avgPct = Math.round(rows.reduce((s, x) => s + x.an.overlapPct, 0) / rows.length);
  // 일치율이 같은 동네는 같은 순위다
  const rankOf = Object.fromEntries(rows.map(x => { const n = 1 + rows.filter(y => y.an.overlapPct > x.an.overlapPct).length; return [x.w.slug, rows.filter(y => y.an.overlapPct === x.an.overlapPct).length > 1 ? `공동 ${n}위` : `${n}위`]; }));
  const dishStats = new Map();
  for (const { w } of rows) for (const x of w.items) {
    const d = dishStats.get(x.dish) ?? { dish: x.dish, total: 0, nSum: 0, gSum: 0 };
    d.total++;
    const ais = x.ais ?? [];
    d.nSum += ais.filter(k => k === 'ntab' || k === 'nbrief').length / 2;
    d.gSum += ais.filter(k => k === 'gpt' || k === 'claude' || k === 'gemini' || k === 'google').length / 4;
    dishStats.set(x.dish, d);
  }
  const dishes = [...dishStats.values()].filter(d => d.total >= 6).map(d => ({
    ...d, nPct: Math.round((d.nSum / d.total) * 100), gPct: Math.round((d.gSum / d.total) * 100),
  })).map(d => ({ ...d, diff: d.nPct - d.gPct })); // 화면에 적는 두 숫자의 차이로 줄을 세운다
  const naverFav = [...dishes].sort((a, b) => b.diff - a.diff || b.nPct - a.nPct || b.total - a.total).slice(0, 5);
  const globalFav = [...dishes].sort((a, b) => a.diff - b.diff || b.gPct - a.gPct || b.total - a.total).slice(0, 5);
  const totalShops = rows.reduce((s, x) => s + x.w.items.length, 0);
  const totalCafes = rows.reduce((s, x) => s + (x.w.cafes?.length ?? 0), 0);
  const totalUnanimous = rows.reduce((s, x) => s + x.an.unanimous.length, 0);
  return { rows, avgPct, rankOf, topAgree: rows.slice(0, 5), topSplit: [...rows].reverse().slice(0, 5), naverFav, globalFav, totalShops, totalCafes, totalUnanimous };
}
function insightsPage(nat, week) {
  const p = '/insights/', t = '대한민국 56개 상권 6대 AI 입맛 비교 리포트 | 이건 안 먹을래!';
  const desc = `전국 56개 상권 ${nat.totalShops}개 식당·${nat.totalCafes}개 카페를 6대 AI로 비교한 결과, 네이버·글로벌 AI 평균 일치율은 ${nat.avgPct}%였습니다.`;
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(t)}</title>
<meta name="description" content="${esc(desc)}">
${share(p, t, desc, 'insights', '전국 56개 상권 6대 AI 입맛 비교 리포트 요약 카드')}${ld({ '@type': 'Report', name: t, url: SITE + p, description: desc, isBasedOn: SOURCE })}<link rel="preload" href="/font.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css">
</head>
<body>
<section id="list" class="insights">
  <p><a href="/">← 벽보로 돌아가기</a></p>
  <p class="brief-kicker">출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a> · ${day(week)} 주 전국 ${nat.rows.length}개 상권 전체 비교</p>
  <h1>대한민국 56개 상권 6대 AI 입맛 비교 리포트</h1>
  <p>GenRank.com의 6대 AI(ChatGPT·Claude·Gemini·구글 AI·네이버 탭·네이버 브리핑)가 전국 <strong>${nat.rows.length}개 상권</strong>의 벽에 붙인 식당 <strong>${nat.totalShops}곳</strong>을 비교했습니다. 식당은 모두 두 곳 이상이 함께 말한 곳입니다. 일치율은 네이버 AI와 글로벌 AI가 한 곳 이상씩 함께 말한 식당의 비율이며, 네이버는 2개, 글로벌은 4개라 글로벌만 말한 집이 더 많이 나올 수 있습니다.</p>
  <dl class="facts">
    <div><dt>전국 평균 네이버·글로벌 AI 일치율</dt><dd>${nat.avgPct}% (${nat.rows.length}개 상권)</dd></div>
    <div><dt>전국 6대 AI 만장일치 식당</dt><dd>${nat.totalUnanimous}곳 (${nat.totalShops}곳 중 ${Math.round((nat.totalUnanimous / nat.totalShops) * 100)}%)</dd></div>
    <div><dt>연동된 2차 카페 코스</dt><dd>${nat.totalCafes}곳 (56개 상권)</dd></div>
  </dl>
  <h2>네이버 AI vs 글로벌 AI 의견이 가장 갈리는 동네 TOP 5</h2>
  <ul class="brief-shops">${nat.topSplit.map(x => `<li><a href="/${x.w.slug}/"><strong>${esc(x.w.place)} (${esc(x.r.area)})</strong></a> <span>일치율 ${x.an.overlapPct}% (${x.an.both.length}/${x.an.total})</span><p>네이버 AI만 추천한 집 ${x.an.naverOnly.length}곳${x.an.naverOnly.length ? `(${esc(x.an.naverOnly.slice(0, 2).map(s => s.shop).join(', '))})` : ''} · 글로벌 AI만 추천한 집 ${x.an.globalOnly.length}곳${x.an.globalOnly.length ? `(${esc(x.an.globalOnly.slice(0, 2).map(s => s.shop).join(', '))})` : ''}</p><p class="mini-src"><a href="/q/places-dining--${x.w.slug}/">질문별 결과 보기</a> · <a href="${gen('places-dining--' + x.w.slug)}" target="_blank" rel="noopener">출처: GenRank.com ${esc(x.w.place)} 원본 질문 (${day(x.w.week)} 주)</a></p></li>`).join('')}</ul>
  <h2>네이버 AI vs 글로벌 AI 의견이 가장 일치하는 동네 TOP 5</h2>
  <ul class="brief-shops">${nat.topAgree.map(x => `<li><a href="/${x.w.slug}/"><strong>${esc(x.w.place)} (${esc(x.r.area)})</strong></a> <span>일치율 ${x.an.overlapPct}% (${x.an.both.length}/${x.an.total})</span><p>${x.an.unanimous.length ? `6대 AI 만장일치: ${esc(x.an.unanimous.map(s => `${s.shop}(${s.dish})`).join(', '))}` : `최다 합의: ${esc(x.w.items[0].shop)}(${esc(x.w.items[0].dish)})`}</p><p class="mini-src"><a href="/q/places-dining--${x.w.slug}/">질문별 결과 보기</a> · <a href="${gen('places-dining--' + x.w.slug)}" target="_blank" rel="noopener">출처: GenRank.com ${esc(x.w.place)} 원본 질문 (${day(x.w.week)} 주)</a></p></li>`).join('')}</ul>
  <h2>메뉴별 추천 격차 — 모델당 평균 추천률 비교 (${day(week)} 주 · 전국 6곳 이상 등장 메뉴)</h2>
  <p class="src">네이버 AI(2개 모델)와 글로벌 AI(4개 모델)의 모델 수 차이를 보정해 각 그룹의 1개 모델당 평균 추천률로 비교했습니다. 벽보 자체가 2개 이상 AI 합의 식당으로 구성되므로 두 그룹의 모델 수 차이(2 vs 4)에 따른 표본 조건을 함께 참고해 주세요. 출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a></p>
  <div class="split-two">
    <div><h3>네이버 AI 모델이 더 자주 꼽는 메뉴 TOP 5</h3><ul class="brief-models">${nat.naverFav.map(d => `<li><span>${esc(d.dish)} (${d.total}곳)</span><strong>네이버 ${d.nPct}% vs 글로벌 ${d.gPct}%</strong></li>`).join('')}</ul></div>
    <div><h3>글로벌 AI 모델이 더 자주 꼽는 메뉴 TOP 5</h3><ul class="brief-models">${nat.globalFav.map(d => `<li><span>${esc(d.dish)} (${d.total}곳)</span><strong>글로벌 ${d.gPct}% vs 네이버 ${d.nPct}%</strong></li>`).join('')}</ul></div>
  </div>
  <h2>카테고리별 전국 모아보기</h2>
  <nav><a href="/category/korean/">한식</a> <a href="/category/japanese/">일식</a> <a href="/category/chinese/">중식</a> <a href="/category/western/">양식</a> <a href="/category/cafes/">2차 카페</a></nav>
  <h2>전국 56개 상권 바로가기</h2>
  <nav>${nat.rows.map(x => `<a href="/${x.w.slug}/">${esc(x.w.place)}(${x.an.overlapPct}%)</a>`).join(' ')}</nav>
  <p class="src">출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a> (${day(week)} 주 측정). 모든 수치는 GenRank API v2의 6대 AI 응답을 자동 집계한 결과입니다.</p>
</section>
</body>
</html>
`;
}
const CATS = [
  { slug: 'korean', label: '한식', test: x => (x.cat ?? 'korean') === 'korean' },
  { slug: 'japanese', label: '일식', test: x => x.cat === 'japanese' },
  { slug: 'chinese', label: '중식', test: x => x.cat === 'chinese' },
  { slug: 'western', label: '양식', test: x => x.cat === 'western' },
  { slug: 'cafes', label: '2차 카페', isCafe: true },
];
function categoryPage(cat, allWalls, week) {
  const rows = [];
  for (const { w } of allWalls) {
    if (cat.isCafe) (w.cafes ?? []).forEach((c, i) => rows.push({ w, x: c, href: `/${w.slug}/cafe/${c.slug ?? `cafe-${i + 1}`}/` }));
    else w.items.forEach((x, i) => { if (cat.test(x)) rows.push({ w, x, href: `/${w.slug}/shop/${x.slug ?? `shop-${i + 1}`}/` }); });
  }
  const p = `/category/${cat.slug}/`, t = `전국 ${cat.label} AI 추천 모아보기 (${rows.length}곳) | 이건 안 먹을래!`;
  const desc = `전국 56개 상권에서 GenRank 6대 AI가 추천한 ${cat.label} ${rows.length}곳 전체 목록과 원본 질문 출처(${day(week)} 주).`;
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(t)}</title>
<meta name="description" content="${esc(desc)}">
${share(p, t, desc, `category-${cat.slug}`, `전국 ${cat.label} AI 추천 모아보기 카드`)}${ld({ '@type': 'ItemList', name: t, url: SITE + p, numberOfItems: rows.length, isBasedOn: SOURCE })}<link rel="preload" href="/font.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css">
</head>
<body>
<section id="list">
  <p><a href="/">← 벽보로 돌아가기</a> · <a href="/insights/">전국 AI 비교 리포트</a></p>
  <p class="brief-kicker">출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a> · ${day(week)} 주 측정</p>
  <h1>전국 ${esc(cat.label)} AI 추천 모아보기 (${rows.length}곳)</h1>
  <nav>${CATS.map(c => `<a href="/category/${c.slug}/">${esc(c.label)}</a>`).join(' ')}</nav>
  <ul class="brief-shops">${rows.map(({ w, x, href }) => `<li><a href="${href}"><strong>[${esc(w.place)}] ${esc(x.dish)} · ${esc(x.full)}</strong></a> <span>AI 6곳 중 ${x.ai}곳</span>${x.say ? `<p>“${esc(x.say.text)}” <cite>— ${esc(x.say.ai)}</cite></p>` : ''}<p class="mini-src"><a href="/q/${x.q}/">${esc(x.ask)}</a> · <a href="${gen(x.q)}" target="_blank" rel="noopener">출처: GenRank.com (${day(w.week)} 주)</a></p></li>`).join('')}</ul>
  <p class="src">출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a> (${day(week)} 주). 동네별 전체 벽보는 상단 또는 <a href="/insights/">전국 56개 상권 리포트</a>에서 볼 수 있습니다.</p>
</section>
</body>
</html>
`;
}
function page(w, home, meta, nat, wallQs) {
  const path = home ? '/' : `/${w.slug}/`, title = home ? '이건 안 먹을래! | AI 6곳 추천 동네 맛집·카페 소거 코스' : `${w.place} 뭐 먹지? 이건 안 먹을래!`, dishes = w.items.slice(0, 5).map(i => i.dish).join(', ');
  const an = analyze(w), rank = nat.rankOf[w.slug], diffAvg = an.overlapPct - nat.avgPct;
  const desc = home
    ? `전국 56개 상권의 GenRank 6대 AI 추천 맛집 ${nat.totalShops}곳·2차 카페 ${nat.totalCafes}곳 중 싫은 것만 떼면 남는 집으로 정해집니다. 기본 ${w.place} 벽보와 전국 AI 비교 리포트를 바로 확인하세요.`
    : `${w.place}에서 GenRank 6대 AI 중 2곳 이상이 말한 맛집 ${w.items.length}곳과 2차 카페 ${w.cafes?.length ?? 0}곳(네이버·글로벌 AI 일치율 ${an.overlapPct}%, 전국 ${rank}). 싫은 것만 떼면 남는 집으로 결정됩니다. ${dishes} 등.`;
  const qMain = `places-dining--${w.slug}`;
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${share(path, title, desc, home ? 'home' : w.slug, home ? '전국 56개 상권 AI 6곳 추천 맛집과 2차 카페 소거 벽보 안내 카드' : `${w.place} 빨간 벽보에 음식 이름이 적힌 종이가 붙어 있고 한 장이 떨어진다`)}${ld({ '@type': 'WebApplication', name: '이건 안 먹을래!', url: SITE + path, description: desc, inLanguage: 'ko', applicationCategory: 'LifestyleApplication', operatingSystem: '모든 브라우저', isAccessibleForFree: true, offers: { '@type': 'Offer', price: 0, priceCurrency: 'KRW' }, isBasedOn: SOURCE, areaServed: w.place })}<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' fill='%23c9372c'/%3E%3Cpath d='M9 6h14v20H9z' fill='%23fffdf6'/%3E%3Cpath d='M12 3h8v6h-8z' fill='%23ffd23e'/%3E%3C/svg%3E">
<link rel="preload" href="/font.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/leaflet/leaflet.css">
<link rel="stylesheet" href="/style.css">
</head>
<body>
<div id="app">
  <header><button type="button" class="back" id="back" hidden>← 뒤로</button><div class="top"><h1 id="t" tabindex="-1">싫은 것만 떼세요</h1><button class="place" id="place" aria-haspopup="dialog" aria-label="동네 바꾸기, 지금 ${esc(w.place)}">${esc(w.place)}<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="5.5"/><path d="m12.5 12.5 5 5"/></svg></button></div><p id="s">둘이 메뉴를 못 정할 때. AI 여럿이 추천한 ${esc(w.place)} 맛집 ${w.items.length}곳 중 남는 집으로 가요.</p><div id="filters" class="filters" role="group" aria-label="AI 추천으로 한 번에 떼기" hidden></div><div id="battle-bar" class="battle-bar" hidden></div></header>
  <main><div id="wall" role="group" aria-label="${esc(w.place)} 가게">${w.items.map((x, i) => `<button class="slot" data-i="${i}" data-n="${esc(x.dish)}" style="--r:${TILT[i]}deg" aria-pressed="false" aria-label="${esc(`${x.dish}, ${x.shop} 떼기`)}"><b${x.shop.length >= 6 ? ' class="long-shop"' : ''} aria-hidden="true"><i${x.dish.length > 3 ? ` class="${x.dish.length > 4 ? 'l5' : 'l4'}"` : ''}>${esc(x.dish)}</i><small>${esc(x.shop)}</small>${x.isNew ? '<em class="stamp new">NEW</em>' : (x.ai >= 6 ? '<em class="stamp">6/6</em>' : '')}</b></button>`).join('')}</div>
  <p class="src-bar">출처: <a href="${gen(qMain)}" target="_blank" rel="noopener">GenRank.com</a> · ${day(w.week).replace(/^\d+년 /, '')} 주<span class="wk">, 매주 바뀜</span> · <a href="#brief">AI 비교 ↓</a></p>
  <div id="pass" hidden><svg viewBox="0 0 230 190" aria-hidden="true"><rect x="78" y="8" width="74" height="142" rx="12" fill="#26110d"/><rect x="85" y="20" width="60" height="112" fill="#fffdf6"/><path d="M95 76h34m-13-14 15 14-15 14" fill="none" stroke="#c9372c" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="M0 118q38-14 70-4l16 6q9 6 2 14-6 6-16 3l-14-3 28 20q9 9 1 16-7 5-15 0L36 154 0 164z" fill="#ffd9bd"/><path d="M230 78q-34-16-66-6l-18 7q-9 6-3 14 6 6 16 3l16-3-30 18q-9 9-2 16 7 6 16 0l36-20 35 8z" fill="#f0b48d"/></svg><div class="pass-card"><p>상대가 같은 벽에서 이어서 떼면, 둘 다 괜찮은 집만 남아요.</p></div></div>
  <div id="why" hidden></div></main>
  <footer><div class="talk"><p id="quip" aria-live="polite" hidden></p><span id="faces" aria-hidden="true"></span></div><div class="solo"><div class="now"><p id="n" aria-live="polite">싫은 게 없으면 그냥 넘겨요.</p></div><span class="btns"><button class="go sub" id="b3" hidden></button><button class="go sub" id="b2" hidden></button><button class="go" id="b1">다 뗐어요</button></span></div></footer>
</div>
<section id="brief" aria-label="${esc(w.place)} AI 입맛 비교">
  <div class="brief-in">
    <p class="brief-kicker">출처: <a href="${gen(qMain)}" target="_blank" rel="noopener">GenRank.com ${esc(w.place)} 맛집 질문</a> · ${day(w.week)} 주 · <a href="/insights/">전국 56개 상권 비교 리포트 보기 →</a></p>
    <h2>${esc(w.place)} 6대 AI 입맛 비교</h2>
    <p class="brief-lead">AI 6곳이 ${esc(w.place)}에서 언급한 식당 <strong>${meta?.count ?? w.items.length}곳</strong> 중 2곳 이상이 함께 말하고 음식이 되도록 겹치지 않게 고른 <strong>${an.total}곳</strong>을 비교한 결과, 네이버·글로벌 AI 일치율은 <strong>${an.overlapPct}%</strong>로 전국 56개 상권 평균(${nat.avgPct}%) 대비 <strong>${diffAvg >= 0 ? `+${diffAvg}%p` : `${diffAvg}%p`} (전국 ${rank})</strong>입니다. 일치율은 네이버 AI와 글로벌 AI가 한 곳 이상씩 함께 말한 가게의 비율입니다.${an.unanimous.length ? ` 6곳 만장일치는 <strong>${esc(an.unanimous.map(x => `${x.shop}(${x.dish})`).join(', '))}</strong>입니다.` : ` 최다 합의는 AI ${Math.max(...w.items.map(x => x.ai))}곳이 꼽은 <strong>${esc(w.items[0].shop)}(${esc(w.items[0].dish)})</strong>입니다.`}</p>
    <dl class="facts">
      <div><dt>네이버·글로벌 AI 일치율</dt><dd>${an.overlapPct}% (전국 ${rank} · 평균 ${nat.avgPct}%)</dd></div>
      <div><dt>네이버 AI만 추천한 집</dt><dd>${an.naverOnly.length ? `${an.naverOnly.length}곳 (${esc(an.naverOnly.slice(0, 2).map(x => x.shop).join(', '))})` : '없음'}</dd></div>
      <div><dt>글로벌 AI만 추천한 집</dt><dd>${an.globalOnly.length ? `${an.globalOnly.length}곳 (${esc(an.globalOnly.slice(0, 2).map(x => x.shop).join(', '))})` : '없음'}</dd></div>
    </dl>
    <ul class="brief-models">${an.byModel.map(m => `<li><span>${esc(m.name)}</span><strong>${m.count}/${an.total}곳 추천</strong></li>`).join('')}</ul>
    <h3>${esc(w.place)} 1차 맛집 벽보 ${an.total}곳</h3>
    <ul class="brief-shops">${w.items.map((x, i) => `<li><a href="/${w.slug}/shop/${x.slug ?? `shop-${i + 1}`}/"><strong>${esc(x.dish)} · ${esc(x.full)}</strong></a> <span>AI 6곳 중 ${x.ai}곳</span>${x.say ? `<p>“${esc(x.say.text)}” <cite>— ${esc(x.say.ai)}</cite></p>` : ''}<p class="mini-src"><a href="/q/${x.q}/">${esc(x.ask)}</a> · <a href="${gen(x.q)}" target="_blank" rel="noopener">출처: GenRank.com (${day(w.week)} 주)</a></p></li>`).join('')}</ul>
    ${w.cafes?.length ? `<h3>${esc(w.place)} 2차 카페 코스 ${w.cafes.length}곳</h3><ul class="brief-shops">${w.cafes.map((c, i) => `<li><a href="/${w.slug}/cafe/${c.slug ?? `cafe-${i + 1}`}/"><strong>${esc(c.dish)} · ${esc(c.full)}</strong></a> <span>AI 6곳 중 ${c.ai}곳${c.vibe ? ` · ${esc(c.vibe)}` : ''}</span>${c.say ? `<p>“${esc(c.say.text)}” <cite>— ${esc(c.say.ai)}</cite></p>` : ''}<p class="mini-src"><a href="/q/${c.q}/">${esc(c.ask)}</a> · <a href="${gen(c.q)}" target="_blank" rel="noopener">출처: GenRank.com (${day(w.week)} 주)</a></p></li>`).join('')}</ul>` : ''}
    ${wallQs.length ? `<p class="cat-nav">${esc(w.place)} 질문별 결과: ${wallQs.map(q => `<a href="/q/${q.qSlug}/">${esc(q.ask)}</a>`).join(' · ')}</p>` : ''}
    ${home ? `<h3>전국 ${nat.rows.length}개 상권 바로가기</h3><p class="cat-nav">${nat.rows.map(r => `<a href="/${r.w.slug}/">${esc(r.w.place)}</a>`).join(' · ')}</p>` : ''}
    <p class="cat-nav">카테고리별 전국 모아보기: ${CATS.map(c => `<a href="/category/${c.slug}/">${esc(c.label)}</a>`).join(' · ')}</p>
  </div>
</section>
<p class="from">출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a> (${day(w.week)} 주) · <a href="${gen(qMain)}" target="_blank" rel="noopener">${esc(w.place)} 원본 질문</a> · <a href="/insights/">전국 AI 비교 리포트</a> · <a href="/${w.slug}/from/">어떻게 골랐나요</a></p>
<dialog id="find" data-slug="${w.slug}" aria-label="동네 찾기">
  <form id="ask"><input id="q" type="search" enterkeyhint="search" autocomplete="off" placeholder="동네 이름 (예: 홍대, 잠실)" aria-label="동네 이름"><button type="button" id="shut">닫기</button></form>
  <div class="row"><button type="button" id="near"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="5"/><path d="M10 1v4m0 10v4M1 10h4m10 0h4"/></svg>내 주변</button><p id="msg" aria-live="polite"></p></div>
  <ul id="hits" hidden></ul><div id="map"></div>
</dialog>
<script type="application/json" id="data">${JSON.stringify({ id: w.id, slug: w.slug, place: w.place, week: w.week, items: w.items.map(({ slug, dish, shop, full, ai, ais, say, q, ask, isNew }) => ({ ...(slug ? { slug } : {}), dish, shop, full, ai, ...(ais ? { ais } : {}), say, q, ask, ...(isNew ? { isNew: true } : {}) })), ...(w.cafes?.length ? { cafes: w.cafes.map(({ slug, dish, vibe, shop, full, ai, ais, say, q, ask }) => ({ ...(slug ? { slug } : {}), dish, ...(vibe ? { vibe } : {}), shop, full, ai, ...(ais ? { ais } : {}), say, q, ask })) } : {}) }).replaceAll('<', '\\u003c')}</script>
<script type="module" src="/app.js"></script>
<script type="module" src="/map.js"></script>
</body>
</html>
`;
}
function shopPage(w, x, i, isCafe = false) {
  const kind = isCafe ? 'cafe' : 'shop', sl = x.slug ?? `${kind}-${i + 1}`, p = `/${w.slug}/${kind}/${sl}/`;
  const startsCafe = /^카페/.test(x.full);
  const cafeLabel = startsCafe ? x.dish.replace(/\s*카페$/, '').trim() : (x.dish.includes('카페') ? x.dish : `${x.dish} 카페`);
  const t = isCafe ? `${w.place}${cafeLabel ? ' ' + cafeLabel : ''} ${x.full} | 이건 안 먹을래!` : `${w.place} ${x.dish} 맛집 ${x.full} | 이건 안 먹을래!`;
  const desc = isCafe
    ? `${w.place} 2차 카페 ${x.full}(${x.dish}): GenRank 6대 AI 중 ${x.ai}곳 추천.${x.vibe ? ` ${x.vibe}.` : ''} ${x.say ? x.say.text : ''}`.trim()
    : `${w.place} ${x.full}(${x.dish}): GenRank 6대 AI 중 ${x.ai}곳 추천. ${x.say ? x.say.text : ''}`.trim();
  const mapUrl = `https://map.naver.com/p/search/${encodeURIComponent(x.full.includes(w.place) ? x.full : w.place + ' ' + x.full)}`;
  const schema = isCafe
    ? { '@type': 'CafeOrCoffeeShop', name: x.full, url: SITE + p, address: { '@type': 'PostalAddress', addressLocality: w.place, addressCountry: 'KR' }, isBasedOn: SOURCE }
    : { '@type': 'Restaurant', name: x.full, servesCuisine: x.dish, url: SITE + p, address: { '@type': 'PostalAddress', addressLocality: w.place, addressCountry: 'KR' }, isBasedOn: SOURCE };
  const ogSlug = isCafe ? 'category-cafes' : w.slug;
  const ogAlt = isCafe ? `${w.place} 2차 카페 ${x.full} AI 추천 상세 카드` : `${w.place} ${x.dish} 맛집 ${x.full} AI 추천 상세 카드`;
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(t)}</title>
<meta name="description" content="${esc(desc)}">
${share(p, t, desc, ogSlug, ogAlt)}${ld(schema)}<link rel="preload" href="/font.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css">
</head>
<body>
<section id="list">
  <p><a href="/${w.slug}/">← ${esc(w.place)} 벽보로 돌아가기</a>${isCafe ? ' · <a href="/category/cafes/">전국 2차 카페 모아보기</a>' : ''}</p>
  <h1>${esc(x.dish)} · ${esc(x.full)}</h1>
  <p><strong>${esc(w.place)}</strong>에서 GenRank.com 6대 AI 중 <strong>${x.ai}곳</strong>이 추천한 ${isCafe ? '2차 카페' : '가게'}입니다.${x.vibe ? ` (${esc(x.vibe)})` : ''} (${day(w.week)} 주 측정)</p>
  ${x.say ? `<blockquote>“${esc(x.say.text)}” <cite>— ${esc(x.say.ai)}</cite></blockquote>` : ''}
  <h2>6대 AI 추천 현황</h2>
  ${[['추천한 AI', true], ['추천 안 한 AI', false]].map(([t, yes]) => { const names = AI_INFO.filter(m => (x.ais ?? []).includes(m.key) === yes).map(m => m.name); return names.length ? `<p class="who-said">${t} <b>${esc(names.join(' · '))}</b></p>` : ''; }).join('')}
  <p class="shop-actions"><a class="map-btn" href="${mapUrl}" target="_blank" rel="noopener">네이버 지도에서 보기</a> <a class="src-btn" href="/q/${x.q}/">이 질문의 전체 결과 보기</a> <a class="src-btn" href="${gen(x.q)}" target="_blank" rel="noopener">출처: GenRank.com 원본 질문 (${esc(x.ask)})</a></p>
  <p class="src">출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a> (${day(w.week)} 주) · <a href="/${w.slug}/from/">${esc(w.place)} 선정 기준 보기</a></p>
</section>
</body>
</html>
`;
}
function questionPage(entry, otherQs) {
  const { qSlug, ask, w, shops, cafes } = entry, p = `/q/${qSlug}/`;
  const all = [...shops.map(s => ({ ...s, href: `/${w.slug}/shop/${s.slug}/` })), ...cafes.map(c => ({ ...c, href: `/${w.slug}/cafe/${c.slug}/` }))];
  const t = `${ask} — AI 6곳 추천 결과 | 이건 안 먹을래!`;
  const desc = `“${ask}” 질문에 GenRank 6대 AI가 추천한 ${w.place} ${cafes.length && !shops.length ? '카페' : '가게'} ${all.length}곳(${all.slice(0, 4).map(x => x.full).join(', ')})과 AI별 추천 현황(${day(w.week)} 주).`;
  const byModel = AI_INFO.map(m => ({ ...m, count: all.filter(x => (x.ais ?? []).includes(m.key)).length })).sort((a, b) => b.count - a.count);
  const isCafeQ = cafes.length > 0 && shops.length === 0;
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(t)}</title>
<meta name="description" content="${esc(desc)}">
${share(p, t, desc, isCafeQ ? 'category-cafes' : w.slug, `${ask} GenRank 6대 AI 추천 결과 요약 카드`)}${ld({ '@type': 'ItemList', name: ask, url: SITE + p, numberOfItems: all.length, isBasedOn: SOURCE, itemListElement: all.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.full, url: SITE + x.href })) })}<link rel="preload" href="/font.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css">
</head>
<body>
<section id="list">
  <p><a href="/${w.slug}/">← ${esc(w.place)} 벽보로 돌아가기</a> · <a href="/insights/">전국 AI 비교 리포트</a></p>
  <p class="brief-kicker">출처: <a href="${gen(qSlug)}" target="_blank" rel="noopener">GenRank.com 원본 질문 ↗</a> · ${day(w.week)} 주 측정</p>
  <h1>${esc(ask)}</h1>
  <p>GenRank.com에서 AI 6곳에 “<strong>${esc(ask)}</strong>”라고 물었을 때, <strong>${esc(w.place)}</strong> 벽보에 오른 <strong>${all.length}곳</strong>의 추천 결과입니다.</p>
  <h2>이 질문의 6대 AI별 추천 수</h2>
  <ul class="brief-models">${byModel.map(m => `<li><span>${esc(m.name)}</span><strong>${m.count}/${all.length}곳 추천</strong></li>`).join('')}</ul>
  <h2>벽보에 오른 가게 ${all.length}곳</h2>
  <ul class="brief-shops">${all.map(x => `<li><a href="${x.href}"><strong>${esc(x.dish)} · ${esc(x.full)}</strong></a> <span>AI 6곳 중 ${x.ai}곳${x.vibe ? ` · ${esc(x.vibe)}` : ''}</span>${x.say ? `<p>“${esc(x.say.text)}” <cite>— ${esc(x.say.ai)}</cite></p>` : ''}</li>`).join('')}</ul>
  <p class="shop-actions"><a class="map-btn" href="/${w.slug}/">${esc(w.place)} 벽보에서 싫은 것 떼기</a> <a class="src-btn" href="${gen(qSlug)}" target="_blank" rel="noopener">출처: GenRank.com 원본 답변 보기 ↗</a></p>
  ${otherQs.length ? `<h2>${esc(w.place)}의 다른 질문</h2><nav>${otherQs.map(o => `<a href="/q/${o.qSlug}/">${esc(o.ask)}</a>`).join(' ')}</nav>` : ''}
  <p class="src">출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a> (${day(w.week)} 주 측정). 모든 가게는 6대 AI 응답에서 자동 집계했습니다.</p>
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
  <ul>${w.items.map((x, i) => `<li><h3><a href="/${w.slug}/shop/${x.slug ?? `shop-${i + 1}`}/">${esc(x.dish)} <span>${esc(x.full)}</span></a></h3>${x.say ? `<p>“${esc(x.say.text)}” <cite>${esc(x.say.ai)}</cite></p>` : ''}<p class="src">AI 6곳 중 ${x.ai}곳이 말함. <a href="/q/${x.q}/">${esc(x.ask)} 결과</a> · <a href="${gen(x.q)}">GenRank.com ${day(w.week)} 주</a></p></li>`).join('')}</ul>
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
let letters = '', allShopUrls = [], allCafeUrls = [], allQuestionUrls = [];
const allWalls = index.map(r => ({ r, w: JSON.parse(read(`data/${r.id}.json`)) }));
const nat = nationalReport(allWalls), homeWeek = index.find(r => r.slug === HOME).week;
const qMap = new Map(), qByWall = new Map();
for (const { r, w } of allWalls) {
  const list = [];
  const touch = (qSlug, ask) => {
    if (!qSlug) return null;
    if (!qMap.has(qSlug)) {
      const entry = { qSlug, ask: ask || `${w.place} 추천`, w, r, shops: [], cafes: [] };
      qMap.set(qSlug, entry);
      list.push(entry);
    }
    return qMap.get(qSlug);
  };
  w.items.forEach((x, i) => { const e = touch(x.q, x.ask); if (e) e.shops.push({ ...x, slug: x.slug ?? `shop-${i + 1}` }); });
  (w.cafes ?? []).forEach((c, i) => { const e = touch(c.q, c.ask); if (e) e.cafes.push({ ...c, slug: c.slug ?? `cafe-${i + 1}` }); });
  // 56개 모든 상권의 대표 맛집 질문(/q/places-dining--{slug}/)이 빠짐없이 열리도록 보장
  const mainQ = `places-dining--${w.slug}`;
  if (!qMap.has(mainQ)) {
    const e = touch(mainQ, `${w.place} 맛집 추천해 줘`);
    w.items.forEach((x, i) => e.shops.push({ ...x, slug: x.slug ?? `shop-${i + 1}` }));
  }
  qByWall.set(w.slug, list);
}
const insHtml = insightsPage(nat, homeWeek); letters += insHtml;
fs.mkdirSync(here('site/insights/')); fs.writeFileSync(here('site/insights/index.html'), insHtml);
const catUrls = [];
for (const c of CATS) {
  const ch = categoryPage(c, allWalls, homeWeek); letters += ch;
  fs.mkdirSync(here(`site/category/${c.slug}/`), { recursive: true });
  fs.writeFileSync(here(`site/category/${c.slug}/index.html`), ch);
  catUrls.push([`category/${c.slug}/`, homeWeek]);
}
for (const { r, w } of allWalls) {
  const wallQs = qByWall.get(w.slug) ?? [];
  const html = page(w, false, r, nat, wallQs); letters += html;
  fs.mkdirSync(here(`site/${r.slug}/`)); fs.writeFileSync(here(`site/${r.slug}/index.html`), html);
  const f = from(w); letters += f; fs.mkdirSync(here(`site/${r.slug}/from/`)); fs.writeFileSync(here(`site/${r.slug}/from/index.html`), f);
  w.items.forEach((x, i) => {
    const sl = x.slug ?? `shop-${i + 1}`, sp = shopPage(w, x, i, false); letters += sp;
    fs.mkdirSync(here(`site/${r.slug}/shop/${sl}/`), { recursive: true }); fs.writeFileSync(here(`site/${r.slug}/shop/${sl}/index.html`), sp);
    allShopUrls.push([`${r.slug}/shop/${sl}/`, r.week]);
  });
  (w.cafes ?? []).forEach((c, i) => {
    const sl = c.slug ?? `cafe-${i + 1}`, cp = shopPage(w, c, i, true); letters += cp;
    fs.mkdirSync(here(`site/${r.slug}/cafe/${sl}/`), { recursive: true }); fs.writeFileSync(here(`site/${r.slug}/cafe/${sl}/index.html`), cp);
    allCafeUrls.push([`${r.slug}/cafe/${sl}/`, r.week]);
  });
  for (const entry of wallQs) {
    const others = wallQs.filter(o => o.qSlug !== entry.qSlug);
    const qh = questionPage(entry, others); letters += qh;
    fs.mkdirSync(here(`site/q/${entry.qSlug}/`), { recursive: true }); fs.writeFileSync(here(`site/q/${entry.qSlug}/index.html`), qh);
    allQuestionUrls.push([`q/${entry.qSlug}/`, r.week]);
  }
  if (r.slug === HOME) { const h = page(w, true, r, nat, wallQs); letters += h; fs.writeFileSync(here('site/index.html'), h); }
}
// 지난주에 보낸 링크도 열리도록 지난 벽을 그대로 둡니다.
for (const f of fs.readdirSync(here('data/'))) if (/-\d{8}[a-z]?\.json$/.test(f)) { const t = read('data/' + f); letters += t; fs.writeFileSync(here('site/data/' + f), t); }
const regions = JSON.parse(read('regions.json')), dongs = JSON.parse(read('dongs.json')), places = JSON.stringify({ walls: index.map(r => ({ slug: r.slug, place: r.place, area: r.area, at: pins[r.slug], aliases: regions[r.slug] ?? [] })), ...dongs });
letters += places; fs.writeFileSync(here('site/places.json'), places);
const LEAF = import.meta.resolve('leaflet/dist/leaflet.js'); fs.mkdirSync(here('site/leaflet/')); for (const f of ['leaflet.js', 'leaflet.css']) fs.copyFileSync(new URL(f, LEAF), here('site/leaflet/' + f)); fs.copyFileSync(new URL('../LICENSE', LEAF), here('site/leaflet/LICENSE.txt'));
for (const f of ['app.js', 'engine.js', 'find.js', 'map.js', 'style.css']) { const t = read(f); letters += t; fs.writeFileSync(here('site/' + f), t); }
fs.mkdirSync(here('site/og/')); for (const r of index) fs.copyFileSync(here(`og/${r.slug}.png`), here(`site/og/${r.slug}.png`));
for (const extra of ['home', 'insights', ...CATS.map(c => `category-${c.slug}`)]) {
  const src = here(`og/${extra}.png`);
  fs.copyFileSync(fs.existsSync(src) ? src : here(`og/${HOME}.png`), here(`site/og/${extra}.png`));
}
fs.copyFileSync(here('OFL.txt'), here('site/OFL.txt'));
fs.writeFileSync(here('site/404.html'), `<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>없는 주소</title><link rel="stylesheet" href="/style.css"><div id="app"><header><h1>없는 주소예요</h1><p>주소가 바뀌었거나 잘못 적혔어요. 벽에서 동네를 다시 찾아 주세요.</p></header><main class="lost"><span class="slot" style="--r:-2deg" aria-hidden="true"><b><i>여기</i><small>아니에요</small></b></span><a class="go" href="/">벽으로 가기</a></main></div></html>`);
fs.writeFileSync(here('site/vercel.json'), JSON.stringify({ trailingSlash: true, headers: [{ source: '/(.*)', headers: [{ key: 'Content-Security-Policy', value: "default-src 'self'; img-src 'self' data: https://tile.openstreetmap.org; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'" }, { key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }] }] }, null, 1));
fs.writeFileSync(here('site/robots.txt'), `User-agent: *\nAllow: /\n${SITE ? `Sitemap: ${SITE}/sitemap.xml\n` : ''}`);
if (SITE) fs.writeFileSync(here('site/sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[['', homeWeek], ['insights/', homeWeek], ...catUrls, ...index.flatMap(r => [[r.slug + '/', r.week], [r.slug + '/from/', r.week]]), ...allShopUrls, ...allCafeUrls, ...allQuestionUrls].map(([p, d]) => `<url><loc>${SITE}/${encodeURI(p)}</loc><lastmod>${d}</lastmod></url>`).join('')}</urlset>\n`);
// 글꼴은 화면에 쓰는 글자만 남깁니다(Do Hyeon, SIL OFL 1.1).
const ttf = here('raw/DoHyeon-Regular.ttf'); fs.mkdirSync(here('raw/'), { recursive: true });
if (!fs.existsSync(ttf)) { const r = await fetch('https://raw.githubusercontent.com/google/fonts/main/ofl/dohyeon/DoHyeon-Regular.ttf'); if (!r.ok) throw new Error('글꼴을 받지 못함 ' + r.status); fs.writeFileSync(ttf, Buffer.from(await r.arrayBuffer())); }
const { default: subset } = await import('subset-font');
fs.writeFileSync(here('site/font.woff2'), await subset(fs.readFileSync(ttf), [...new Set(letters + '0123456789')].join(''), { targetFormat: 'woff2' }));
console.log('페이지', 2 + catUrls.length + index.length * 2 + allShopUrls.length + allCafeUrls.length + allQuestionUrls.length, `(가게 ${allShopUrls.length}, 카페 ${allCafeUrls.length}, 질문 ${allQuestionUrls.length})`, '글꼴', Math.round(fs.statSync(here('site/font.woff2')).size / 1024) + 'KB');
