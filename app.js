import { start, add, left, choose, pack, unpack } from './engine.js';
const $ = i => document.getElementById(i), TILT = [-2, 1.5, -1, 2, 1, -2, 2, -1.5, -1, 2, -2, 1];
const here = JSON.parse($('data').textContent);
let wall = here, state, off = new Set(), step = 'turn', said = '';

const link = () => new URL(`/${wall.slug}/`, location.href).href + '#' + pack(wall.id, state);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
function paper(i, on) {
  const { dish, shop } = wall.items[i], b = el('button', '', 'slot'), p = el('b'), big = el('i', dish);
  if (dish.length > 3) big.className = dish.length > 4 ? 'l5' : 'l4';
  b.dataset.i = i; b.dataset.n = dish; b.style.setProperty('--r', TILT[i % TILT.length] + 'deg'); p.setAttribute('aria-hidden', 'true'); p.append(big, el('small', shop)); b.append(p);
  if (step === 'turn') { b.setAttribute('aria-label', `${dish}, ${shop} 떼기`); b.setAttribute('aria-pressed', on); } else b.setAttribute('aria-label', `${dish}, ${shop}`);
  return b;
}
function why(x) {
  const map = el('a', '지도에서 보기', 'map'), p = el('p');
  map.href = `https://map.naver.com/p/search/${encodeURIComponent(x.full.includes(wall.place) ? x.full : wall.place + ' ' + x.full)}`; map.target = '_blank'; map.rel = 'noopener';
  p.append(map); $('why').replaceChildren(el('p', x.full, 'big'), p);
}
function buttons(list) {
  ['b1', 'b2', 'b3'].forEach((id, i) => { const b = $(id), it = list[i]; b.hidden = !it; if (it) { b.textContent = it[0]; b.onclick = it[1]; } });
}
function say(title, sub) { $('t').textContent = title; $('s').textContent = sub; }
function go(next) { step = next; said = ''; draw(); scrollTo(0, 0); $('t').focus({ preventScroll: true }); }
function reset() { state = start(wall.items.length); off = new Set(); history.replaceState(null, '', location.pathname); go('turn'); }

async function send() {
  const done = state.pick !== null, url = link(), text = done ? `오늘은 ${wall.items[state.pick].dish}, ${wall.items[state.pick].full}` : `${wall.place}에서 싫은 것만 떼 줘. 남는 데로 가자.`;
  try {
    if (navigator.share) { await navigator.share({ title: '싫은 것만 떼기', text, url }); said = '보냈어요. 답이 오면 그 링크를 여세요.'; if (done) said = '보냈어요.'; }
    else { await navigator.clipboard.writeText(`${text}\n${url}`); said = '링크를 복사했어요. 카톡에 붙여 넣으세요.'; }
  } catch (e) { if (e.name === 'AbortError') return; said = '복사가 안 돼요. 주소창의 주소를 보내 주세요.'; history.replaceState(null, '', '#' + pack(wall.id, state)); }
  $('n').textContent = said;
}
function draw() {
  const show = step === 'turn' || step === 'end'; $('wall').hidden = !show; $('pass').hidden = show; $('n').textContent = said; $('why').hidden = true;
  $('wall').className = step === 'end' ? 'few' : '';
  if (step === 'turn') {
    say('싫은 것만 떼세요', state.people ? `${state.people}명이 먼저 뗐어요. 뭘 뗐는지는 비밀이에요.` : '먹고 싶은 건 안 골라도 돼요.');
    $('wall').replaceChildren(...wall.items.map((_, i) => paper(i, off.has(i)))); tell();
    buttons([['다 뗐어요', () => { state = add(state, off); off = new Set(); go(state.people > 1 ? 'end' : 'next'); }]]);
  } else if (step === 'next') {
    say('상대 차례예요', '링크를 보내거나, 폰을 그대로 넘기세요.');
    buttons([['링크 보내기', send], ['폰 넘기기', () => go('turn')]]);
  } else {
    const { items, agreed } = left(state), one = state.pick ?? (items.length === 1 ? items[0] : null), all = state.people === 2 ? '둘 다' : '모두';
    if (one !== null) say(`오늘은 ${wall.items[one].dish}`, agreed ? '아무도 싫다고 안 했어요. 가요.' : '제일 적게 떼인 집이에요. 조금만 양보해 주세요.');
    else say(agreed ? `${all} 괜찮은 건 ${items.length}개` : `${all} 괜찮은 건 없네요`, agreed ? '여기서 아무거나 골라도 아무도 안 싫어해요.' : '제일 적게 떼인 것만 다시 붙였어요.');
    $('wall').replaceChildren(...(one !== null ? [one] : items).map(i => paper(i, false)));
    if (one !== null) { $('wall').className = 'one'; why(wall.items[one]); $('why').hidden = false; }
    buttons(one !== null ? [['결과 보내기', () => { state.pick = one; send(); }], ['처음부터', reset]] : [['하나만 뽑기', () => { state = choose(state); go('end'); }], ['한 명 더', () => go('turn')], ['처음부터', reset]]);
  }
}
function tell() { $('n').textContent = off.size ? `${off.size}개 뗐어요. 다시 누르면 붙어요.` : '싫은 게 없으면 그냥 넘겨요.'; }
$('wall').onclick = e => {
  const b = e.target.closest('.slot'); if (!b) return; const i = Number(b.dataset.i);
  if (step === 'end') { if (state.pick === null && left(state).items.length > 1) { state = { ...state, pick: i }; go('end'); } return; }
  if (off.has(i)) off.delete(i); else if (off.size === wall.items.length - 1) { $('n').textContent = '하나는 남겨 주세요.'; return; } else off.add(i);
  b.setAttribute('aria-pressed', off.has(i)); tell();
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
