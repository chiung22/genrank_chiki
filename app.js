import { start, add, left, chooseByAi, matchStats, matchAis, AI_MODELS, pack, unpack } from './engine.js';
const $ = i => document.getElementById(i), TILT = [-2, 1.5, -1, 2, 1, -2, 2, -1.5, -1, 2, -2, 1];
const here = JSON.parse($('data').textContent);
let wall = here, state, off = new Set(), step = 'turn', said = '', aiDuel = null;
let phase = 'dining', dinnerItem = null, cafeState = null;

const link = () => new URL(`/${wall.slug}/`, location.href).href + '#' + pack(wall.id, state);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const curItems = () => phase === 'cafe' ? (wall.cafes ?? []) : wall.items;
const hasAis = () => curItems().some(x => Array.isArray(x.ais) && x.ais.length);
function loadHate() { try { return JSON.parse(localStorage.getItem('hate_dishes') || '{}'); } catch { return {}; } }
function recordHate(indices) {
  if (phase !== 'dining' || !indices.size) return;
  try {
    const h = loadHate();
    for (const i of indices) { const d = wall.items[i]?.dish; if (d) h[d] = (h[d] ?? 0) + 1; }
    const top = Object.fromEntries(Object.entries(h).sort((a, b) => b[1] - a[1]).slice(0, 20));
    localStorage.setItem('hate_dishes', JSON.stringify(top));
  } catch {}
}
function paper(i, on) {
  const x = curItems()[i], isCafe = phase === 'cafe';
  const mainTxt = isCafe ? x.shop : x.dish, subTxt = isCafe ? (x.dish || '감성 카페') : x.shop;
  const b = el('button', '', isCafe ? 'slot cafe-slot' : 'slot'), p = el('b', '', (!isCafe && x.shop.length >= 6) ? 'long-shop' : ''), big = el('i', mainTxt);
  if (!isCafe && mainTxt.length > 3) big.className = mainTxt.length > 4 ? 'l5' : 'l4';
  b.dataset.i = i; b.dataset.n = isCafe ? `${subTxt} · ${mainTxt}` : mainTxt; b.style.setProperty('--r', TILT[i % TILT.length] + 'deg'); p.setAttribute('aria-hidden', 'true');
  if (isCafe) {
    p.append(el('small', subTxt), big);
    if (x.vibe) p.append(el('span', x.vibe, 'vibe'));
  } else p.append(big, el('small', subTxt));
  if (x.isNew || x.ai >= 6) p.append(el('em', x.isNew ? 'NEW' : '6/6', x.isNew ? 'stamp new' : 'stamp'));
  b.append(p);
  if (step === 'turn') { b.setAttribute('aria-label', `${subTxt}, ${mainTxt} 떼기`); b.setAttribute('aria-pressed', on); } else b.setAttribute('aria-label', `${subTxt}, ${mainTxt}`);
  return b;
}
function peelIndices(targets, msg) {
  off = new Set();
  [...$('wall').children].forEach(b => b.setAttribute('aria-pressed', 'false'));
  targets.forEach((idx, order) => {
    off.add(idx);
    setTimeout(() => {
      const btn = $('wall').querySelector(`.slot[data-i="${idx}"]`);
      if (btn && off.has(idx)) btn.setAttribute('aria-pressed', 'true');
    }, order * 45);
  });
  $('n').textContent = msg;
  drawFilters();
}
function peelByGroup(group, label) {
  const list = curItems();
  const keep = list.map((x, i) => ({ i, ok: (x.ais ?? []).some(k => AI_MODELS.find(m => m.key === k)?.group === group) }));
  const okCount = keep.filter(k => k.ok).length;
  if (!okCount) { $('n').textContent = `${label} 추천 집이 없어 못 뗐어요.`; return; }
  if (okCount === list.length) { $('n').textContent = `모든 집이 ${label} 추천이에요.`; return; }
  const targets = keep.filter(k => !k.ok).map(k => k.i);
  peelIndices(targets, `${label} 추천 ${okCount}곳만 남기고 ${targets.length}개 한 번에 뗐어요.`);
}
function drawFilters() {
  const box = $('filters'); if (!box) return;
  if (step !== 'turn' || !hasAis()) { box.hidden = true; return; }
  box.hidden = false;
  const bNaver = el('button', '네이버 AI만 남기기', 'chip'), bGlobal = el('button', '글로벌 AI만 남기기', 'chip');
  bNaver.type = bGlobal.type = 'button';
  bNaver.onclick = () => peelByGroup('naver', '네이버 AI');
  bGlobal.onclick = () => peelByGroup('global', '글로벌 AI');
  const kids = [bNaver, bGlobal];
  if (phase === 'dining') {
    const hate = loadHate(), hits = wall.items.map((x, i) => ({ i, d: x.dish })).filter(x => hate[x.d]);
    if (hits.length && hits.length < wall.items.length) {
      const preview = [...new Set(hits.map(x => x.d))].slice(0, 2).join('·');
      const bHate = el('button', `지난번에 뗀 메뉴 떼기 (${preview})`, 'chip mem'); bHate.type = 'button';
      bHate.onclick = () => peelIndices(hits.map(x => x.i), `지난번에 뗀 ${preview} 등 ${hits.length}개를 한 번에 뗐어요.`);
      kids.push(bHate);
    }
  }
  if (off.size) {
    const bAll = el('button', '다시 붙이기', 'chip reset'); bAll.type = 'button';
    bAll.onclick = () => { off = new Set(); [...$('wall').children].forEach(b => b.setAttribute('aria-pressed', 'false')); tell(); drawFilters(); };
    kids.push(bAll);
  }
  box.replaceChildren(...kids);
}
const JURY_META = {
  gpt: { short: 'GPT', body: '#10a37f', ring: '#0b7a5e' },
  claude: { short: 'Claude', body: '#d97757', ring: '#b45638' },
  gemini: { short: 'Gemini', body: '#5b7cfa', ring: '#3857d6' },
  google: { short: 'Google', body: '#f5b400', ring: '#c78c00' },
  ntab: { short: 'N탭', body: '#03c75a', ring: '#029644' },
  nbrief: { short: 'N브리핑', body: '#00a878', ring: '#007d59' },
};
function jurorSvg(m, yes) {
  const c = JURY_META[m.key] ?? { short: m.name, body: '#888', ring: '#555' };
  const body = c.body, ring = c.ring;
  const fs = c.short.length > 4 ? 10.5 : (c.short.length > 3 ? 12 : 14);
  if (yes) {
    return `<svg viewBox="0 0 100 104" aria-hidden="true">
      <path d="M26 62 C12 58 7 40 13 24 C17 16 25 18 25 27 C25 36 27 46 34 50 Z" fill="${body}" stroke="#26110d" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M73 58 C84 61 87 73 82 79 C78 83 72 79 71 70 Z" fill="${body}" stroke="#26110d" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M31 53 C31 46 69 46 69 53 L71 78 C71 84 65 86 60 86 L57 96 C55 100 49 100 49 95 L49 85 L51 85 L51 95 C51 100 45 100 43 96 L40 86 C35 86 29 84 29 78 Z" fill="${body}" stroke="#26110d" stroke-width="2.6" stroke-linejoin="round"/>
      <ellipse cx="50" cy="36" rx="28" ry="23" fill="${body}" stroke="#26110d" stroke-width="2.8"/>
      <ellipse cx="50" cy="36" rx="21" ry="15.5" fill="#fffdf6" stroke="${ring}" stroke-width="2.2"/>
      <text x="50" y="38.5" text-anchor="middle" dominant-baseline="middle" fill="#26110d" font-family="'Do Hyeon',sans-serif" font-size="${fs}">${c.short}</text>
      <g class="sign"><circle cx="15" cy="14" r="11" fill="#ffd23e" stroke="#26110d" stroke-width="2.4"/><path d="M10.5 14.2 L13.8 17.5 L20 10.8" fill="none" stroke="#26110d" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></g>
    </svg>`;
  }
  return `<svg viewBox="0 0 100 104" aria-hidden="true">
    <path d="M31 55 C31 48 69 48 69 55 L71 78 C71 84 65 86 60 86 L57 96 C55 100 49 100 49 95 L49 85 L51 85 L51 95 C51 100 45 100 43 96 L40 86 C35 86 29 84 29 78 Z" fill="${body}" stroke="#26110d" stroke-width="2.6" stroke-linejoin="round"/>
    <path d="M30 61 L64 76" stroke="#26110d" stroke-width="11" stroke-linecap="round"/>
    <path d="M30 61 L64 76" stroke="${body}" stroke-width="6" stroke-linecap="round"/>
    <path d="M70 61 L36 76" stroke="#26110d" stroke-width="11" stroke-linecap="round"/>
    <path d="M70 61 L36 76" stroke="${body}" stroke-width="6" stroke-linecap="round"/>
    <g class="head-tilt">
      <ellipse cx="50" cy="36" rx="28" ry="23" fill="${body}" stroke="#26110d" stroke-width="2.8"/>
      <ellipse cx="50" cy="36" rx="21" ry="15.5" fill="#fffdf6" stroke="${ring}" stroke-width="2.2"/>
      <text x="50" y="38.5" text-anchor="middle" dominant-baseline="middle" fill="#26110d" font-family="'Do Hyeon',sans-serif" font-size="${fs}">${c.short}</text>
    </g>
    <g class="qmark"><circle cx="84" cy="14" r="10.5" fill="#fffdf6" stroke="#26110d" stroke-width="2.4"/><text x="84" y="16" text-anchor="middle" dominant-baseline="middle" fill="#c9372c" font-family="'Do Hyeon',sans-serif" font-size="15">?</text></g>
  </svg>`;
}
function naverMap(full) {
  return `https://map.naver.com/p/search/${encodeURIComponent(full.includes(wall.place) ? full : wall.place + ' ' + full)}`;
}
function startCafe(dinner) {
  if (!wall.cafes?.length) return;
  phase = 'cafe'; dinnerItem = dinner; cafeState = start(wall.cafes.length); off = new Set(); go('turn');
}
function why(x, idx) {
  const isCafe = phase === 'cafe' && dinnerItem;
  const nodes = [];
  if (isCafe) {
    const tk = el('div', '', 'course-ticket');
    tk.append(
      el('p', `1차 식사 · ${dinnerItem.full} (${dinnerItem.dish})`, 'c-step'),
      el('p', `2차 카페 · ${x.full}`, 'c-step now')
    );
    nodes.push(tk);
  } else {
    nodes.push(el('p', x.full, 'big'));
    if (aiDuel) {
      const d = el('div', '', 'duel-card');
      d.append(
        el('p', `내 소울메이트 AI: ${aiDuel.best.name} (${aiDuel.best.pct}% 일치)`, 'duel-best'),
        el('p', `가장 안 맞은 AI: ${aiDuel.worst.name} (${aiDuel.worst.pct}%${aiDuel.worst.killedRec ? ` · 내가 뗀 ${aiDuel.worst.killedRec}곳을 추천함` : ''})`, 'duel-worst')
      );
      nodes.push(d);
    } else {
      const st = matchStats(state);
      if (st) {
        const who = state.people === 2 ? '둘 다' : '모두';
        const outTxt = st.bothOut.length ? ` · ${who} 뗀 메뉴: ${st.bothOut.slice(0, 4).map(i => wall.items[i].dish).join(', ')}` : '';
        nodes.push(el('p', `우리 입맛 궁합 ${st.score}%${outTxt}`, 'compat'));
      }
    }
  }
  if (x.ai) nodes.push(el('p', x.ai >= 6 ? 'AI 배심원 6명 만장일치!' : `AI 배심원 6명 중 ${x.ai}명 찬성!`, x.ai >= 6 ? 'ai-badge unanimous' : 'ai-badge'));
  if (Array.isArray(x.ais) && x.ais.length) {
    const bench = el('div', '', 'jury-bench'), row = el('div', '', 'jury-row');
    AI_MODELS.forEach((m, i) => {
      const yes = x.ais.includes(m.key), fig = el('div', '', yes ? 'juror yes' : 'juror no');
      fig.style.setProperty('--d', `${i * 65}ms`);
      fig.setAttribute('aria-label', `${m.name} ${yes ? '찬성' : '미추천'}`);
      fig.innerHTML = jurorSvg(m, yes);
      fig.append(el('span', m.name, 'j-name'));
      row.append(fig);
    });
    bench.append(row, el('div', '', 'jury-desk'));
    nodes.push(bench);
  }
  if (x.say?.text) {
    const q = el('blockquote', '', 'quote'), meta = el('span', '', 'q-meta');
    meta.append(el('cite', x.say.ai ? `— ${x.say.ai}` : ''));
    if (x.q) {
      const src = el('a', '출처: GenRank.com 원본 질문 ↗', 'q-src');
      src.href = `https://www.genrank.com/ko-kr/q/${encodeURIComponent(x.q)}`; src.target = '_blank'; src.rel = 'noopener';
      meta.append(src);
    }
    q.append(document.createTextNode(`“${x.say.text}”`), meta);
    nodes.push(q);
  }
  const links = el('p', '', 'links');
  if (isCafe) {
    const m1 = el('a', '1차 지도', 'map'), m2 = el('a', '2차 카페 지도', 'map');
    m1.href = naverMap(dinnerItem.full); m1.target = '_blank'; m1.rel = 'noopener';
    m2.href = naverMap(x.full); m2.target = '_blank'; m2.rel = 'noopener';
    const planBtn = el('button', '풀코스 멘트 복사', 'copy-plan'); planBtn.type = 'button';
    planBtn.onclick = async () => {
      const msg = `오늘 ${wall.place} 풀코스 확정!\n1차 식사: ${dinnerItem.full}(${dinnerItem.dish}) ${naverMap(dinnerItem.full)}\n2차 카페: ${x.full} ${naverMap(x.full)}`;
      try { await navigator.clipboard.writeText(msg); said = '풀코스 약속 멘트를 복사했어요. 카톡방에 붙여 넣으세요.'; }
      catch { said = '복사가 안 돼요. 코스 전단지 저장을 써 주세요.'; }
      $('n').textContent = said;
    };
    links.append(m1, m2, planBtn);
  } else {
    const mapUrl = naverMap(x.full), map = el('a', '네이버 지도 길찾기', 'map');
    map.href = mapUrl; map.target = '_blank'; map.rel = 'noopener';
    const planBtn = el('button', '약속 멘트 복사', 'copy-plan'); planBtn.type = 'button';
    planBtn.onclick = async () => {
      const msg = `오늘 ${wall.place} ${x.full}(${x.dish}) 어때? AI 6곳 중 ${x.ai ?? 2}곳이 추천한 집!\n${mapUrl}`;
      try { await navigator.clipboard.writeText(msg); said = '약속 멘트를 복사했어요. 카톡방에 바로 붙여 넣으세요.'; }
      catch { said = '복사가 안 돼요. 결과 보내기를 써 주세요.'; }
      $('n').textContent = said;
    };
    links.append(map, planBtn);
    if (wall.id === here.id && typeof idx === 'number') {
      const detail = el('a', '상세 보기', 'detail-link');
      detail.href = `/${wall.slug}/shop-${idx + 1}/`;
      links.append(detail);
    }
    if (wall.cafes?.length) {
      const cafeBtn = el('button', '2차 카페 이어서 떼기 →', 'cafe-next'); cafeBtn.type = 'button';
      cafeBtn.onclick = () => startCafe(x);
      nodes.push(links, el('p', '', 'cafe-cta'));
      nodes.at(-1).append(cafeBtn);
      $('why').replaceChildren(...nodes);
      return;
    }
  }
  nodes.push(links);
  $('why').replaceChildren(...nodes);
}
async function saveCard(x, dinner = null) {
  try {
    await document.fonts?.ready;
    const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#c9372c'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#b52d23'; for (let gx = 74; gx < W; gx += 77) ctx.fillRect(gx, 0, 3, H);
    // 상단 헤더
    ctx.fillStyle = '#ffd23e'; ctx.beginPath(); ctx.roundRect(72, 68, 210, 62, 12); ctx.fill();
    ctx.fillStyle = '#26110d'; ctx.font = '400 34px "Do Hyeon", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(wall.place, 177, 101);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.font = '400 64px "Do Hyeon", sans-serif';
    ctx.fillText(dinner ? `오늘 ${wall.place} 풀코스` : `오늘은 ${x.dish}`, 72, 198);
    ctx.fillStyle = '#ffe9df'; ctx.font = '400 30px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
    ctx.fillText(dinner ? `1차 ${dinner.dish}(${dinner.shop}) → 2차 ${x.shop}` : '싫은 것만 떼고 살아남은 집', 72, 256);
    // 중앙 벽보 카드
    ctx.save(); ctx.translate(W / 2, 565); ctx.rotate(-0.025);
    ctx.fillStyle = '#8f1f17'; ctx.fillRect(-238, -238, 496, 510);
    ctx.fillStyle = '#fffdf6'; ctx.fillRect(-248, -248, 496, 510);
    ctx.fillStyle = '#ffd23ee6'; ctx.fillRect(-70, -272, 140, 44);
    ctx.fillStyle = '#26110d'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const cardMain = dinner ? x.shop : x.dish, cardSub = dinner ? `1차 ${dinner.shop} → 2차 카페` : x.shop;
    ctx.font = `400 ${cardMain.length > 5 ? 68 : (cardMain.length > 4 ? 86 : 112)}px "Do Hyeon", sans-serif`;
    ctx.fillText(cardMain, 0, -45);
    ctx.fillStyle = '#7a2018'; ctx.font = `400 ${cardSub.length > 10 ? 34 : 46}px "Do Hyeon", sans-serif`;
    ctx.fillText(cardSub, 0, 92);
    if (x.ai >= 6 || x.isNew) {
      ctx.save(); ctx.translate(-158, 192); ctx.rotate(-0.16);
      ctx.strokeStyle = x.isNew ? '#1b4d89' : '#c9372c'; ctx.lineWidth = 5; ctx.strokeRect(-58, -24, 116, 48);
      ctx.fillStyle = x.isNew ? '#1b4d89' : '#c9372c'; ctx.font = '400 26px "Do Hyeon", sans-serif';
      ctx.fillText(x.isNew ? 'NEW' : 'AI 6/6', 0, 2); ctx.restore();
    }
    ctx.restore();
    // 하단 AI 보증 영수증 영역
    ctx.fillStyle = '#26110d'; ctx.fillRect(0, 900, W, H - 900);
    ctx.fillStyle = '#ffd23e'; ctx.font = '400 32px "Do Hyeon", sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    const badge = dinner
      ? `1차 ${dinner.full} → 2차 ${x.full} (AI ${x.ai ?? 2}/6 추천)`
      : (aiDuel ? `내 소울메이트 AI: ${aiDuel.best.name} (${aiDuel.best.pct}% 일치)`
        : (matchStats(state) ? `우리 입맛 궁합 ${matchStats(state).score}% · ${x.ai >= 6 ? 'AI 6곳 만장일치' : `AI 6곳 중 ${x.ai ?? 2}곳 추천`}` : (x.ai >= 6 ? 'AI 6곳 만장일치 추천' : `AI 6곳 중 ${x.ai ?? 2}곳이 추천한 집`)));
    ctx.fillText(badge, 72, 944);
    ctx.fillStyle = '#fff'; ctx.font = '400 50px "Do Hyeon", sans-serif';
    ctx.fillText(x.full, 72, 994);
    if (x.say?.text) {
      ctx.fillStyle = '#f6ead9'; ctx.font = '400 28px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
      const quoteText = `“${x.say.text}”`, maxW = W - 144;
      const lines = []; let line = '';
      for (const ch of quoteText) {
        if (ctx.measureText(line + ch).width > maxW) { lines.push(line); line = ch; } else line += ch;
      }
      if (line) lines.push(line);
      lines.slice(0, 3).forEach((ln, idx) => ctx.fillText(ln, 72, 1072 + idx * 42));
      if (x.say.ai) { ctx.fillStyle = '#ffd23ecc'; ctx.font = '400 24px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif'; ctx.fillText(`— ${x.say.ai}`, 72, 1072 + Math.min(lines.length, 3) * 42 + 8); }
    }
    ctx.fillStyle = '#ffffff99'; ctx.font = '400 22px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
    ctx.fillText(`이건 안 먹을래! · tte-jwo.vercel.app · 출처: GenRank.com (${wall.week} 주)`, 72, 1284);
    const a = document.createElement('a');
    a.href = cv.toDataURL('image/png');
    a.download = dinner ? `tte-jwo-${wall.place}-코스.png` : `tte-jwo-${wall.place}-${x.dish}.png`;
    a.click();
    said = dinner ? '풀코스 전단지 그림을 저장했어요. 카톡에 올려 보세요.' : '전단지 그림을 저장했어요. 카톡에 올려 보세요.';
  } catch {
    said = '그림 저장에 실패했어요. 링크 보내기를 써 주세요.';
  }
  $('n').textContent = said;
}
function startAiDuel() {
  const peeled = state.count.flatMap((n, i) => n > 0 ? [i] : []);
  const res = matchAis(peeled, wall.items);
  if (!res) return;
  aiDuel = res; state = { ...state, pick: res.pick }; go('end');
}
function buttons(list) {
  ['b1', 'b2', 'b3'].forEach((id, i) => { const b = $(id), it = list[i]; b.hidden = !it; if (it) { b.textContent = it[0]; b.onclick = it[1]; } });
}
function say(title, sub) { $('t').textContent = title; $('s').textContent = sub; }
function go(next) { step = next; said = ''; if (next === 'turn' && phase === 'dining') aiDuel = null; draw(); scrollTo(0, 0); $('t').focus({ preventScroll: true }); }
function reset() { phase = 'dining'; dinnerItem = null; cafeState = null; state = start(wall.items.length); off = new Set(); aiDuel = null; history.replaceState(null, '', location.pathname); go('turn'); }

async function send() {
  const done = state.pick !== null, url = link();
  const text = done
    ? (aiDuel ? `오늘은 ${wall.items[state.pick].dish}, ${wall.items[state.pick].full} (내 입맛은 ${aiDuel.best.name}와 ${aiDuel.best.pct}% 일치!)` : `오늘은 ${wall.items[state.pick].dish}, ${wall.items[state.pick].full}`)
    : `${wall.place}에서 싫은 것만 떼 줘. 남는 데로 가자.`;
  try {
    if (navigator.share) { await navigator.share({ title: '이건 안 먹을래!', text, url }); said = '보냈어요. 답이 오면 그 링크를 여세요.'; if (done) said = '보냈어요.'; }
    else { await navigator.clipboard.writeText(`${text}\n${url}`); said = '링크를 복사했어요. 카톡에 붙여 넣으세요.'; }
  } catch (e) { if (e.name === 'AbortError') return; said = '복사가 안 돼요. 주소창의 주소를 보내 주세요.'; history.replaceState(null, '', '#' + pack(wall.id, state)); }
  $('n').textContent = said;
}
function draw() {
  const show = step === 'turn' || step === 'end'; $('wall').hidden = !show; $('pass').hidden = show; $('n').textContent = said; $('why').hidden = true;
  $('wall').className = step === 'end' ? 'few' : (phase === 'cafe' ? 'cafes' : '');
  drawFilters();
  if (phase === 'cafe') {
    const list = curItems();
    if (step === 'turn') {
      say('2차 카페, 싫은 것만 떼세요', `1차 ${dinnerItem.dish}(${dinnerItem.shop}) 확정! 안 갈 ${wall.place} 카페만 떼어내요.`);
      $('wall').replaceChildren(...list.map((_, i) => paper(i, off.has(i)))); tell();
      buttons([
        ['다 뗐어요', () => { cafeState = add(cafeState, off); off = new Set(); go('end'); }],
        ['1차로 돌아가기', () => { phase = 'dining'; dinnerItem = null; cafeState = null; off = new Set(); go('end'); }],
      ]);
    } else {
      const { items } = left(cafeState), one = cafeState.pick ?? (items.length === 1 ? items[0] : null);
      if (one !== null) say(`오늘 ${wall.place} 풀코스 확정!`, `1차 ${dinnerItem.dish}(${dinnerItem.shop}) → 2차 ${list[one].shop}`);
      else say(`남은 2차 카페 ${items.length}곳`, '하나를 누르거나 AI 추천 카페로 바로 확정해 보세요.');
      $('wall').replaceChildren(...(one !== null ? [one] : items).map(i => paper(i, false)));
      if (one !== null) { $('wall').className = 'one'; why(list[one], one); $('why').hidden = false; }
      buttons(one !== null
        ? [['코스 전단지 저장', () => saveCard(list[one], dinnerItem)], ['처음부터', reset]]
        : [['AI 추천 카페 뽑기', () => { cafeState = chooseByAi(cafeState, list); go('end'); }], ['1차로 돌아가기', () => { phase = 'dining'; dinnerItem = null; cafeState = null; go('end'); }]]);
    }
    return;
  }
  if (step === 'turn') {
    say('싫은 것만 떼세요', state.people ? `${state.people}명이 먼저 뗐어요. 뭘 뗐는지는 비밀이에요.` : `AI 6곳이 추천한 ${wall.place} 맛집 ${wall.items.length}곳, 싫은 것만 떼면 남는 집으로 정해져요.`);
    $('wall').replaceChildren(...wall.items.map((_, i) => paper(i, off.has(i)))); tell();
    buttons([['다 뗐어요', () => { recordHate(off); state = add(state, off); off = new Set(); go(state.people > 1 ? 'end' : 'next'); }]]);
  } else if (step === 'next') {
    say('상대 차례예요', hasAis() ? '링크를 보내거나, 혼자라면 AI랑 같이 떼어 보세요.' : '링크를 보내거나, 폰을 그대로 넘기세요.');
    buttons(hasAis() ? [['링크 보내기', send], ['폰 넘기기', () => go('turn')], ['AI랑 같이 떼기', startAiDuel]] : [['링크 보내기', send], ['폰 넘기기', () => go('turn')]]);
  } else {
    const { items, agreed } = left(state), one = state.pick ?? (items.length === 1 ? items[0] : null), all = state.people === 2 ? '둘 다' : '모두';
    if (one !== null) say(`오늘은 ${wall.items[one].dish}`, aiDuel ? `내 입맛은 ${aiDuel.best.name}와 ${aiDuel.best.pct}% 일치!` : (agreed ? '아무도 싫다고 안 했어요. 가요.' : (items.length > 1 ? '합의가 안 돼서 AI가 제일 많이 추천한 집을 살렸어요.' : '제일 적게 떼인 집이에요. 조금만 양보해 주세요.')));
    else say(agreed ? `${all} 괜찮은 건 ${items.length}개` : `${all} 괜찮은 건 없네요`, agreed ? '여기서 아무거나 골라도 아무도 안 싫어해요.' : '제일 적게 떼인 것만 다시 붙였어요. AI에게 맡겨 볼까요?');
    $('wall').replaceChildren(...(one !== null ? [one] : items).map(i => paper(i, false)));
    if (one !== null) { $('wall').className = 'one'; why(wall.items[one], one); $('why').hidden = false; }
    buttons(one !== null
      ? [['결과 보내기', () => { state.pick = one; send(); }], ['전단지 저장', () => saveCard(wall.items[one])], ['처음부터', reset]]
      : [[agreed ? 'AI 추천으로 뽑기' : 'AI가 골라주기', () => { state = chooseByAi(state, wall.items); go('end'); }], ['한 명 더', () => go('turn')], ['처음부터', reset]]);
  }
}
function tell() { $('n').textContent = off.size ? `${off.size}개 뗐어요. 다시 누르면 붙어요.` : '싫은 게 없으면 그냥 넘겨요.'; }
$('wall').onclick = e => {
  const b = e.target.closest('.slot'); if (!b) return; const i = Number(b.dataset.i);
  if (step === 'end') {
    if (phase === 'cafe') { if (cafeState.pick === null && left(cafeState).items.length > 1) { cafeState = { ...cafeState, pick: i }; go('end'); } return; }
    if (state.pick === null && left(state).items.length > 1) { state = { ...state, pick: i }; go('end'); } return;
  }
  const len = curItems().length;
  if (off.has(i)) off.delete(i); else if (off.size === len - 1) { $('n').textContent = '하나는 남겨 주세요.'; return; } else off.add(i);
  b.setAttribute('aria-pressed', off.has(i)); tell(); drawFilters();
};
async function open() {
  const got = unpack(location.hash); wall = here;
  let slowTimer = null;
  try {
    if (got && got.wall !== here.id) {
      $('wall').hidden = $('why').hidden = $('pass').hidden = true;
      say('지난 벽을 불러오는 중이에요', '잠시만 기다려 주세요.');
      $('n').textContent = '이전 주 데이터를 가져오고 있어요.';
      slowTimer = setTimeout(() => { $('n').textContent = '응답이 평소보다 느려요. 잠시만 기다려 주세요.'; }, 2000);
      const r = await fetch(`/data/${got.wall}.json`, { signal: AbortSignal.timeout(10000) });
      clearTimeout(slowTimer);
      if (!r.ok) throw new Error(r.status === 404 ? 'NOT_FOUND' : `HTTP_${r.status}`);
      wall = await r.json();
    }
    if (!wall.items?.length) throw new Error('EMPTY');
    if (got && got.state.count.length !== wall.items.length) throw new Error('MISMATCH');
    state = got?.state ?? start(wall.items.length); off = new Set();
    go(got && (got.state.pick !== null || got.state.people > 1) ? 'end' : 'turn');
    if (!got && location.hash.length > 1) $('n').textContent = '링크가 잘려서 새로 시작해요.';
  } catch (err) {
    clearTimeout(slowTimer);
    wall = here; $('wall').hidden = $('why').hidden = true;
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    const detail = offline ? '인터넷 연결이 끊겨 있어요. 연결 후 다시 눌러 주세요.'
      : err?.name === 'TimeoutError' ? '응답이 너무 오래 걸려 멈췄어요. 다시 시도해 주세요.'
      : err?.message === 'EMPTY' ? '표시할 가게 자료가 비어 있어요.'
      : '이전 주 벽을 불러오지 못했어요. 새로 시작할 수 있어요.';
    say('이 링크의 벽을 못 불러왔어요', detail); $('n').textContent = ''; buttons([['다시 시도', open], ['새로 시작', reset]]);
  }
}
addEventListener('hashchange', open);
let last = null; try { last = localStorage.getItem('place'); if (location.pathname !== '/') localStorage.setItem('place', here.slug); } catch {}
if (location.pathname === '/' && !location.hash && /^[a-z-]{2,40}$/.test(last ?? '') && last !== here.slug) location.replace(`/${last}/`); else open();
