import { start, add, left, chooseByAi, matchStats, matchAis, AI_MODELS, pack, unpack } from './engine.js';
const $ = i => document.getElementById(i), TILT = [-2, 1.5, -1, 2, 1, -2, 2, -1.5, -1, 2, -2, 1];
const here = JSON.parse($('data').textContent);
let wall = here, state, off = new Set(), step = 'turn', said = '', aiDuel = null;

const link = () => new URL(`/${wall.slug}/`, location.href).href + '#' + pack(wall.id, state);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const hasAis = () => wall.items.some(x => Array.isArray(x.ais) && x.ais.length);
function paper(i, on) {
  const { dish, shop, ai, isNew } = wall.items[i], b = el('button', '', 'slot'), p = el('b', '', shop.length >= 6 ? 'long-shop' : ''), big = el('i', dish);
  if (dish.length > 3) big.className = dish.length > 4 ? 'l5' : 'l4';
  b.dataset.i = i; b.dataset.n = dish; b.style.setProperty('--r', TILT[i % TILT.length] + 'deg'); p.setAttribute('aria-hidden', 'true');
  p.append(big, el('small', shop));
  if (isNew || ai >= 6) p.append(el('em', isNew ? 'NEW' : '6/6', isNew ? 'stamp new' : 'stamp'));
  b.append(p);
  if (step === 'turn') { b.setAttribute('aria-label', `${dish}, ${shop} 떼기`); b.setAttribute('aria-pressed', on); } else b.setAttribute('aria-label', `${dish}, ${shop}`);
  return b;
}
function peelByGroup(group, label) {
  const keep = wall.items.map((x, i) => ({ i, ok: (x.ais ?? []).some(k => AI_MODELS.find(m => m.key === k)?.group === group) }));
  const okCount = keep.filter(k => k.ok).length;
  if (!okCount) { $('n').textContent = `${label} 추천 집이 없어 못 뗐어요.`; return; }
  if (okCount === wall.items.length) { $('n').textContent = `모든 집이 ${label} 추천이에요.`; return; }
  const targets = keep.filter(k => !k.ok).map(k => k.i);
  off = new Set();
  [...$('wall').children].forEach(b => b.setAttribute('aria-pressed', 'false'));
  targets.forEach((idx, order) => {
    off.add(idx);
    setTimeout(() => {
      const btn = $('wall').querySelector(`.slot[data-i="${idx}"]`);
      if (btn && off.has(idx)) btn.setAttribute('aria-pressed', 'true');
    }, order * 45);
  });
  $('n').textContent = `${label} 추천 ${okCount}곳만 남기고 ${targets.length}개 한 번에 뗐어요.`;
  drawFilters();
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
  if (off.size) {
    const bAll = el('button', '다시 붙이기', 'chip reset'); bAll.type = 'button';
    bAll.onclick = () => { off = new Set(); [...$('wall').children].forEach(b => b.setAttribute('aria-pressed', 'false')); tell(); drawFilters(); };
    kids.push(bAll);
  }
  box.replaceChildren(...kids);
}
function why(x) {
  const nodes = [el('p', x.full, 'big')];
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
  if (x.ai) nodes.push(el('p', x.ai >= 6 ? 'AI 6곳 만장일치 추천' : `AI 6곳 중 ${x.ai}곳이 추천한 집`, x.ai >= 6 ? 'ai-badge unanimous' : 'ai-badge'));
  if (Array.isArray(x.ais) && x.ais.length) {
    const ox = el('div', '', 'ox-grid');
    for (const m of AI_MODELS) {
      const yes = x.ais.includes(m.key);
      ox.append(el('span', `${m.name} ${yes ? '✔' : '✖'}`, yes ? 'ox yes' : 'ox no'));
    }
    nodes.push(ox);
  }
  if (x.say?.text) {
    const q = el('blockquote', '', 'quote'), c = el('cite', x.say.ai ? `— ${x.say.ai}` : '');
    q.append(document.createTextNode(`“${x.say.text}” `), c);
    nodes.push(q);
  }
  const links = el('p', '', 'links'), map = el('a', '지도에서 보기', 'map');
  map.href = `https://map.naver.com/p/search/${encodeURIComponent(x.full.includes(wall.place) ? x.full : wall.place + ' ' + x.full)}`; map.target = '_blank'; map.rel = 'noopener';
  links.append(map);
  nodes.push(links);
  $('why').replaceChildren(...nodes);
}
async function saveCard(x) {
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
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.font = '400 66px "Do Hyeon", sans-serif';
    ctx.fillText(`오늘은 ${x.dish}`, 72, 198);
    ctx.fillStyle = '#ffe9df'; ctx.font = '400 30px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
    ctx.fillText('싫은 것만 떼고 살아남은 집', 72, 256);
    // 중앙 벽보 카드
    ctx.save(); ctx.translate(W / 2, 565); ctx.rotate(-0.025);
    ctx.fillStyle = '#8f1f17'; ctx.fillRect(-238, -238, 496, 510);
    ctx.fillStyle = '#fffdf6'; ctx.fillRect(-248, -248, 496, 510);
    ctx.fillStyle = '#ffd23ee6'; ctx.fillRect(-70, -272, 140, 44);
    ctx.fillStyle = '#26110d'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `400 ${x.dish.length > 4 ? 86 : 112}px "Do Hyeon", sans-serif`;
    ctx.fillText(x.dish, 0, -45);
    ctx.fillStyle = '#7a2018'; ctx.font = `400 ${x.shop.length > 8 ? 38 : 48}px "Do Hyeon", sans-serif`;
    ctx.fillText(x.shop, 0, 92);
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
    const badge = aiDuel
      ? `내 소울메이트 AI: ${aiDuel.best.name} (${aiDuel.best.pct}% 일치)`
      : (matchStats(state) ? `우리 입맛 궁합 ${matchStats(state).score}% · ${x.ai >= 6 ? 'AI 6곳 만장일치' : `AI 6곳 중 ${x.ai ?? 2}곳 추천`}` : (x.ai >= 6 ? 'AI 6곳 만장일치 추천' : `AI 6곳 중 ${x.ai ?? 2}곳이 추천한 집`));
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
    ctx.fillText(`싫은 것만 떼기 · tte-jwo.vercel.app · 자료 GenRank.com (${wall.week} 주)`, 72, 1284);
    const a = document.createElement('a');
    a.href = cv.toDataURL('image/png');
    a.download = `tte-jwo-${wall.place}-${x.dish}.png`;
    a.click();
    said = '전단지 그림을 저장했어요. 카톡에 올려 보세요.';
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
function go(next) { step = next; said = ''; if (next === 'turn') aiDuel = null; draw(); scrollTo(0, 0); $('t').focus({ preventScroll: true }); }
function reset() { state = start(wall.items.length); off = new Set(); aiDuel = null; history.replaceState(null, '', location.pathname); go('turn'); }

async function send() {
  const done = state.pick !== null, url = link();
  const text = done
    ? (aiDuel ? `오늘은 ${wall.items[state.pick].dish}, ${wall.items[state.pick].full} (내 입맛은 ${aiDuel.best.name}와 ${aiDuel.best.pct}% 일치!)` : `오늘은 ${wall.items[state.pick].dish}, ${wall.items[state.pick].full}`)
    : `${wall.place}에서 싫은 것만 떼 줘. 남는 데로 가자.`;
  try {
    if (navigator.share) { await navigator.share({ title: '싫은 것만 떼기', text, url }); said = '보냈어요. 답이 오면 그 링크를 여세요.'; if (done) said = '보냈어요.'; }
    else { await navigator.clipboard.writeText(`${text}\n${url}`); said = '링크를 복사했어요. 카톡에 붙여 넣으세요.'; }
  } catch (e) { if (e.name === 'AbortError') return; said = '복사가 안 돼요. 주소창의 주소를 보내 주세요.'; history.replaceState(null, '', '#' + pack(wall.id, state)); }
  $('n').textContent = said;
}
function draw() {
  const show = step === 'turn' || step === 'end'; $('wall').hidden = !show; $('pass').hidden = show; $('n').textContent = said; $('why').hidden = true;
  $('wall').className = step === 'end' ? 'few' : '';
  drawFilters();
  if (step === 'turn') {
    say('싫은 것만 떼세요', state.people ? `${state.people}명이 먼저 뗐어요. 뭘 뗐는지는 비밀이에요.` : '먹고 싶은 건 안 골라도 돼요.');
    $('wall').replaceChildren(...wall.items.map((_, i) => paper(i, off.has(i)))); tell();
    buttons([['다 뗐어요', () => { state = add(state, off); off = new Set(); go(state.people > 1 ? 'end' : 'next'); }]]);
  } else if (step === 'next') {
    say('상대 차례예요', hasAis() ? '링크를 보내거나, 혼자라면 AI 6명과 바로 대결해 보세요.' : '링크를 보내거나, 폰을 그대로 넘기세요.');
    buttons(hasAis() ? [['링크 보내기', send], ['폰 넘기기', () => go('turn')], ['AI 6명과 대결', startAiDuel]] : [['링크 보내기', send], ['폰 넘기기', () => go('turn')]]);
  } else {
    const { items, agreed } = left(state), one = state.pick ?? (items.length === 1 ? items[0] : null), all = state.people === 2 ? '둘 다' : '모두';
    if (one !== null) say(`오늘은 ${wall.items[one].dish}`, aiDuel ? `내 입맛은 ${aiDuel.best.name}와 ${aiDuel.best.pct}% 일치!` : (agreed ? '아무도 싫다고 안 했어요. 가요.' : (items.length > 1 ? '합의가 안 돼서 AI가 제일 많이 추천한 집을 살렸어요.' : '제일 적게 떼인 집이에요. 조금만 양보해 주세요.')));
    else say(agreed ? `${all} 괜찮은 건 ${items.length}개` : `${all} 괜찮은 건 없네요`, agreed ? '여기서 아무거나 골라도 아무도 안 싫어해요.' : '제일 적게 떼인 것만 다시 붙였어요. AI에게 맡겨 볼까요?');
    $('wall').replaceChildren(...(one !== null ? [one] : items).map(i => paper(i, false)));
    if (one !== null) { $('wall').className = 'one'; why(wall.items[one]); $('why').hidden = false; }
    buttons(one !== null
      ? [['결과 보내기', () => { state.pick = one; send(); }], ['전단지 저장', () => saveCard(wall.items[one])], ['처음부터', reset]]
      : [[agreed ? 'AI 추천으로 뽑기' : 'AI가 골라주기', () => { state = chooseByAi(state, wall.items); go('end'); }], ['한 명 더', () => go('turn')], ['처음부터', reset]]);
  }
}
function tell() { $('n').textContent = off.size ? `${off.size}개 뗐어요. 다시 누르면 붙어요.` : '싫은 게 없으면 그냥 넘겨요.'; }
$('wall').onclick = e => {
  const b = e.target.closest('.slot'); if (!b) return; const i = Number(b.dataset.i);
  if (step === 'end') { if (state.pick === null && left(state).items.length > 1) { state = { ...state, pick: i }; go('end'); } return; }
  if (off.has(i)) off.delete(i); else if (off.size === wall.items.length - 1) { $('n').textContent = '하나는 남겨 주세요.'; return; } else off.add(i);
  b.setAttribute('aria-pressed', off.has(i)); tell(); drawFilters();
};
async function open() {
  const got = unpack(location.hash); wall = here;
  try {
    if (got && got.wall !== here.id) { const r = await fetch(`/data/${got.wall}.json`); if (!r.ok) throw new Error(r.status); wall = await r.json(); }
    if (got && got.state.count.length !== wall.items.length) throw new Error('벽이 다름');
    state = got?.state ?? start(wall.items.length); off = new Set();
    go(got && (got.state.pick !== null || got.state.people > 1) ? 'end' : 'turn');
    if (!got && location.hash.length > 1) $('n').textContent = '링크가 잘려서 새로 시작해요.';
  } catch { wall = here; $('wall').hidden = $('why').hidden = true; say('이 링크의 벽을 못 불러왔어요', '인터넷을 확인하고 다시 눌러 주세요.'); $('n').textContent = ''; buttons([['다시', open], ['새로 시작', reset]]); }
}
addEventListener('hashchange', open);
let last = null; try { last = localStorage.getItem('place'); if (location.pathname !== '/') localStorage.setItem('place', here.slug); } catch {}
if (location.pathname === '/' && !location.hash && /^[a-z-]{2,40}$/.test(last ?? '') && last !== here.slug) location.replace(`/${last}/`); else open();
