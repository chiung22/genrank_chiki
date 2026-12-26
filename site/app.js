import { start, add, left, chooseByAi, matchStats, matchAis, cryAis, aiReply, aiJoin, replayAi, mySide, josa, receiptData, AI_MODELS, pack, unpack } from './engine.js';
const $ = i => document.getElementById(i), TILT = [-2, 1.5, -1, 2, 1, -2, 2, -1.5, -1, 2, -2, 1];
let here = { id: '', slug: '', place: '', week: '', items: [] };
try { here = JSON.parse($('data').textContent); } catch {}
let wall = here, state, off = new Set(), step = 'turn', said = '', aiDuel = null, vsBattle = null, tearTimer = null;
let joined = null; // 둘이 다 뗀 뒤 AI가 뗀 종이. null 아직, false 도로 붙임, { key, pick } 뗌
let phase = 'dining', dinnerItem = null, cafeState = null;

const packOpts = (cafeIdx = null) => ({
  ...(aiDuel ? { duel: true } : {}),
  ...(vsBattle ? { vs: { aiKey: vsBattle.aiKey, mine: vsBattle.mine } } : {}),
  ...(joined ? { join: joined } : {}),
  ...(typeof cafeIdx === 'number' ? { cafe: cafeIdx } : {}),
});
const link = (cafeIdx = null) => new URL(`/${wall.slug}/`, location.href).href + '#' + pack(wall.id, state, packOpts(cafeIdx));
const dayKo = w => { const [y, m, d] = String(w || '').split('-'); return d ? `${y}년 ${+m}월 ${+d}일` : w; };
const koModel = raw => {
  const s = String(raw || ''), l = s.toLowerCase();
  if (l.includes('gpt')) return 'ChatGPT';
  if (l.includes('claude')) return 'Claude';
  if (l.includes('gemini')) return 'Gemini';
  if (l.includes('google')) return '구글 AI';
  if (l.includes('naver') && l.includes('tab')) return '네이버 탭';
  if (l.includes('naver') && l.includes('brief')) return '네이버 브리핑';
  return s;
};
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
function cafeIllust(dish = '', vibe = '') {
  const s = `${dish} ${vibe}`;
  const wrap = inner => `<svg class="c-art" viewBox="0 0 84 56" aria-hidden="true">${inner}</svg>`;
  if (/오션뷰|바다/.test(s)) return wrap(`<rect x="6" y="6" width="72" height="44" rx="10" fill="#dff4ff" stroke="#26110d" stroke-width="2.4"/><circle cx="62" cy="18" r="7" fill="#ffd23e" stroke="#26110d" stroke-width="2.2"/><path d="M6 34 Q20 27 34 34 T62 34 T78 34 L78 44 Q78 50 72 50 L12 50 Q6 50 6 44 Z" fill="#4aa8ff" stroke="#26110d" stroke-width="2.2"/><path d="M16 42 Q26 38 36 42 T56 42" fill="none" stroke="#fffdf6" stroke-width="2.4" stroke-linecap="round"/>`);
  if (/한옥|고즈넉/.test(s)) return wrap(`<path d="M10 26 Q42 8 74 26 L68 30 Q42 17 16 30 Z" fill="#4f5d75" stroke="#26110d" stroke-width="2.4" stroke-linejoin="round"/><rect x="20" y="28" width="44" height="22" fill="#f6ead9" stroke="#26110d" stroke-width="2.4"/><rect x="33" y="34" width="18" height="16" fill="#ffd23e" stroke="#26110d" stroke-width="2.2"/><path d="M42 34 V50 M33 42 H51" stroke="#26110d" stroke-width="1.8"/>`);
  if (/폐공장|빈티지|갤러리/.test(s)) return wrap(`<rect x="12" y="10" width="60" height="40" rx="6" fill="#d97757" stroke="#26110d" stroke-width="2.4"/><path d="M26 50 V26 A16 16 0 0 1 58 26 V50 Z" fill="#fffdf6" stroke="#26110d" stroke-width="2.4"/><path d="M42 10 V50 M26 32 H58" stroke="#26110d" stroke-width="2"/><circle cx="42" cy="22" r="4" fill="#ffd23e" stroke="#26110d" stroke-width="1.8"/>`);
  if (/루프탑|정원|자연/.test(s)) return wrap(`<rect x="6" y="8" width="72" height="42" rx="10" fill="#e8f8ea" stroke="#26110d" stroke-width="2.4"/><circle cx="28" cy="28" r="12" fill="#03c75a" stroke="#26110d" stroke-width="2.4"/><circle cx="44" cy="24" r="10" fill="#10a37f" stroke="#26110d" stroke-width="2.4"/><path d="M28 40 V50 M44 34 V50" stroke="#7a3e20" stroke-width="3.2" stroke-linecap="round"/><circle cx="64" cy="18" r="5.5" fill="#ffd23e" stroke="#26110d" stroke-width="2"/>`);
  if (/소금빵|베이커리|베이글|도넛/.test(s)) return wrap(`<path d="M14 38 C14 22 30 14 42 14 C54 14 70 22 70 38 C70 46 60 48 42 48 C24 48 14 46 14 38 Z" fill="#f3a847" stroke="#26110d" stroke-width="2.5"/><path d="M28 19 Q32 32 28 46 M42 15 V47 M56 19 Q52 32 56 46" fill="none" stroke="#9b5614" stroke-width="2.2" stroke-linecap="round"/><circle cx="67" cy="13" r="3" fill="#ffd23e"/><circle cx="18" cy="15" r="2.5" fill="#ffd23e"/>`);
  if (/케이크|파이|와플|구움과자|디저트|빙수/.test(s)) return wrap(`<path d="M16 46 L16 26 L68 18 L68 46 Z" fill="#ffe4b5" stroke="#26110d" stroke-width="2.4" stroke-linejoin="round"/><path d="M16 33 L68 27" stroke="#c9372c" stroke-width="4"/><path d="M16 26 L68 18 L68 24 L16 31 Z" fill="#fffdf6" stroke="#26110d" stroke-width="2"/><circle cx="44" cy="14" r="6.5" fill="#c9372c" stroke="#26110d" stroke-width="2.2"/><path d="M44 7 Q48 4 51 8" fill="none" stroke="#03c75a" stroke-width="2.4" stroke-linecap="round"/>`);
  if (/티하우스|차/.test(s)) return wrap(`<path d="M22 24 H62 V35 C62 45 53 50 42 50 C31 50 22 45 22 35 Z" fill="#68c17a" stroke="#26110d" stroke-width="2.4"/><path d="M62 28 H68 C72 28 72 39 68 39 H61" fill="none" stroke="#26110d" stroke-width="2.4"/><path d="M34 18 Q32 12 36 8 M44 17 Q42 11 46 7 M52 18 Q50 12 54 8" fill="none" stroke="#7a5248" stroke-width="2.2" stroke-linecap="round"/>`);
  if (/브런치/.test(s)) return wrap(`<ellipse cx="42" cy="34" rx="30" ry="16" fill="#fffdf6" stroke="#26110d" stroke-width="2.4"/><path d="M24 32 C22 24 36 22 44 26 C54 22 62 30 56 38 C50 44 28 42 24 32 Z" fill="#fff" stroke="#26110d" stroke-width="2"/><circle cx="40" cy="33" r="6.5" fill="#ffd23e" stroke="#26110d" stroke-width="2"/>`);
  if (/로스터리|에스프레소/.test(s)) return wrap(`<path d="M24 22 H56 L51 48 H29 Z" fill="#7a3e20" stroke="#26110d" stroke-width="2.4" stroke-linejoin="round"/><path d="M56 26 H63 C67 26 67 38 62 38 H54" fill="none" stroke="#26110d" stroke-width="2.4"/><path d="M33 16 Q31 11 35 7 M42 15 Q40 10 44 6 M50 16 Q48 11 52 7" fill="none" stroke="#c9372c" stroke-width="2.3" stroke-linecap="round"/>`);
  return wrap(`<path d="M22 22 H58 V36 C58 45 50 50 40 50 C30 50 22 45 22 36 Z" fill="#ffd23e" stroke="#26110d" stroke-width="2.4"/><path d="M58 26 H65 C70 26 70 39 65 39 H57" fill="none" stroke="#26110d" stroke-width="2.4"/><path d="M40 31 C37 27 31 29 33 34 C35 38 40 41 40 41 C40 41 45 38 47 34 C49 29 43 27 40 31 Z" fill="#c9372c"/><path d="M34 15 Q32 10 36 6 M46 15 Q44 10 48 6" fill="none" stroke="#7a5248" stroke-width="2.2" stroke-linecap="round"/>`);
}
function paper(i, on) {
  const x = curItems()[i], isCafe = phase === 'cafe';
  const mainTxt = isCafe ? x.shop : x.dish, subTxt = isCafe ? (x.dish || '카페') : x.shop;
  const b = el('button', '', isCafe ? 'slot cafe-slot' : 'slot'), p = el('b', '', (!isCafe && x.shop.length >= 6) ? 'long-shop' : ''), big = el('i', mainTxt);
  if (!isCafe && mainTxt.length > 3) big.className = mainTxt.length > 4 ? 'l5' : 'l4';
  b.dataset.i = i; b.dataset.n = mainTxt; b.style.setProperty('--r', TILT[i % TILT.length] + 'deg'); p.setAttribute('aria-hidden', 'true');
  if (isCafe) {
    const art = el('span', '', 'art-box'); art.innerHTML = cafeIllust(subTxt, x.vibe);
    p.append(art, big, el('small', subTxt));
    if (x.vibe) p.append(el('span', x.vibe, 'vibe'));
  } else p.append(big, el('small', subTxt));
  if (x.isNew || x.ai >= 6) p.append(el('em', x.isNew ? 'NEW' : '6/6', x.isNew ? 'stamp new' : 'stamp'));
  b.append(p);
  if (step === 'turn') { b.setAttribute('aria-label', `${subTxt}, ${mainTxt} 떼기`); b.setAttribute('aria-pressed', on); } else b.setAttribute('aria-label', `${subTxt}, ${mainTxt}`);
  return b;
}
function peelIndices(targets, msg) {
  clearJab();
  off = new Set();
  [...$('wall').children].forEach(b => b.setAttribute('aria-pressed', 'false'));
  targets.forEach((idx, order) => {
    off.add(idx);
    setTimeout(() => {
      const btn = $('wall').querySelector(`.slot[data-i="${idx}"]`);
      if (btn && off.has(idx)) btn.setAttribute('aria-pressed', 'true');
    }, order * 45);
  });
  $('wall').querySelector('.dare')?.classList.remove('dare');
  drawFaces(); drawQuip(); $('n').textContent = msg;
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
// 아래 막대의 말풍선. 꼬리가 말하는 AI의 얼굴을 가리킨다
let tailAt = -1;
function bubble(key, head, text, reply = null) {
  const box = $('quip'); tailAt = AI_MODELS.findIndex(m => m.key === (reply?.[2] ?? key));
  box.replaceChildren(el('b', head), document.createTextNode(' ' + text)); box.hidden = false;
  if (reply) { const p = el('span', '', 'reply'); p.append(el('b', reply[0]), document.createTextNode(' ' + reply[1])); box.append(p); }
  setTail();
}
function setTail() {
  const box = $('quip'), face = $('faces').hidden ? null : $('faces').children[tailAt]; box.classList.toggle('no-tail', !face); if (box.hidden || !face) return;
  const f = face.getBoundingClientRect(); box.style.setProperty('--x', `${f.left + f.width / 2 - box.getBoundingClientRect().left}px`);
}
const speaker = x => AI_MODELS.find(m => m.name === koModel(x?.say?.ai)); // 그 집 추천 문장을 쓴 AI
// 방금 떨어진 집을 추천했던 AI가 실제 추천 문장을 말한다
function drawQuip(i = null, peeled = false) {
  const x = (i !== null && peeled && step === 'turn') ? curItems()[i] : null;
  if (!x?.say?.text) { $('quip').hidden = true; $('quip').replaceChildren(); return; }
  const name = koModel(x.say.ai); bubble(AI_MODELS.find(m => m.name === name)?.key, name, `“${x.say.text}”`);
}
function aiNotRecCount(aiKey) {
  return wall.items.filter(x => !(x.ais ?? []).includes(aiKey)).length;
}
// 추천이 반쯤 갈리는 AI라야 뗄 집도 남길 집도 있다
function defaultFoe() {
  const counts = AI_MODELS.map(m => ({ ...m, cnt: aiNotRecCount(m.key) }));
  return counts.filter(m => m.cnt >= 3).sort((a, b) => Math.abs(a.cnt - 6) - Math.abs(b.cnt - 6))[0] ?? counts.sort((a, b) => b.cnt - a.cnt)[0];
}
// 첫 화면: 같이 뗄 AI가 자기가 추천한 집을 실제 문장으로 먼저 말한다
let dared = null;
function dare() {
  if (vsBattle || phase !== 'dining' || step !== 'turn' || state.people || !hasAis()) return false;
  const foe = defaultFoe(), said = wall.items.slice(0, 6).map((x, i) => ({ x, i, m: speaker(x) })).filter(t => t.m && t.x.say.text && aiNotRecCount(t.m.key) >= 3)
    .sort((a, b) => (b.x.say.text.length <= 45) - (a.x.say.text.length <= 45) || (b.m.key === foe.key) - (a.m.key === foe.key) || a.x.say.text.length - b.x.say.text.length), t = said[0];
  dared = t?.m.key ?? null; if (!t) return false;
  bubble(t.m.key, t.m.name, `“${t.x.say.text}”`);
  $('wall').querySelector(`.slot[data-i="${t.i}"]`)?.classList.add('dare');
  $('n').textContent = '한 장 떼 보세요. AI도 하나 떼요.';
  return true;
}
function startVsBattle(preferredKey = null, seed = null) {
  if (tearTimer) { clearTimeout(tearTimer); tearTimer = null; }
  const counts = AI_MODELS.map(m => ({ ...m, cnt: aiNotRecCount(m.key) }));
  let picked = preferredKey ? counts.find(m => m.key === preferredKey && m.cnt > 0) : null;
  if (!picked) picked = counts.find(m => m.key === dared && m.cnt >= 3) ?? defaultFoe();
  if (!picked || picked.cnt === 0) { $('n').textContent = '모든 AI가 다 추천한 벽이라 AI가 뗄 종이가 없어요.'; return; }
  off = new Set(); aiDuel = null;
  vsBattle = { aiKey: picked.key, aiModel: picked, mine: [], ai: [], max: 3, aiMax: Math.min(3, picked.cnt), busy: false, aiDone: false };
  if (seed) { vsBattle.mine = [seed.mine]; vsBattle.ai = [seed.pick]; off = new Set([seed.mine, seed.pick]); } // AI가 뗀 한 장에서 이어 간다
  draw();
}
function stopVsBattle() {
  if (tearTimer) { clearTimeout(tearTimer); tearTimer = null; }
  vsBattle = null; off = new Set(); draw();
}
function finishVsBattle() {
  if (!vsBattle) return;
  if (vsBattle.busy) aiTear(); // AI가 고르는 중에 끝내도 마지막 한 장은 뗀다
  mark(); recordHate(new Set(vsBattle.mine));
  state = add(add(start(wall.items.length), vsBattle.mine), vsBattle.ai);
  off = new Set();
  go('end');
}
function drawBattleBar() {
  const box = $('battle-bar'); if (!box) return;
  const on = Boolean(vsBattle) && step === 'turn' && phase === 'dining'; $('app').classList.toggle('battle-on', on);
  if (!on) { box.hidden = true; box.replaceChildren(); return; }
  box.hidden = false;
  if (!box.firstChild) { // 고르는 칸을 매번 새로 만들면 초점을 잃으므로 한 번만 만든다
    const who = el('select', '', 'battle-who'), quit = el('button', '그만', 'battle-quit'); who.setAttribute('aria-label', '같이 뗄 AI');
    AI_MODELS.forEach(m => { const cnt = aiNotRecCount(m.key), o = el('option', cnt ? m.name : `${m.name} (전부 추천해서 뗄 게 없음)`); o.value = m.key; o.disabled = cnt === 0; who.append(o); });
    who.onchange = () => startVsBattle(who.value); quit.type = 'button'; quit.onclick = stopVsBattle;
    box.append(el('span', '', 'battle-score'), who, el('span', '', 'battle-score'), quit);
  }
  const [mine, who, theirs] = box.children;
  mine.textContent = `나 ${vsBattle.mine.length}/${vsBattle.max}장`; who.value = vsBattle.aiKey; theirs.textContent = `${vsBattle.ai.length}/${vsBattle.aiMax}장`;
}
function drawFilters() {
  const box = $('filters'); if (!box) return;
  if (step !== 'turn' || !hasAis() || vsBattle) { box.hidden = true; placeBack(); return; }
  box.hidden = false;
  const kids = [], btn = (text, cls, fn) => { const b = el('button', text, cls); b.type = 'button'; b.onclick = fn; return b; };
  if (phase === 'dining' && state.people === 0 && AI_MODELS.some(m => aiNotRecCount(m.key) > 0)) kids.push(btn(jab ? '같이 더 떼기' : 'AI랑 같이 떼기', 'tape', () => jab ? startVsBattle(jab.key, jab) : startVsBattle()));
  const more = el('details', '', 'more'), menu = el('div', '', 'more-list');
  menu.append(btn('네이버 AI 추천만 남기기', '', () => peelByGroup('naver', '네이버 AI')), btn('글로벌 AI 추천만 남기기', '', () => peelByGroup('global', '글로벌 AI')));
  if (phase === 'dining') {
    const hate = loadHate(), hits = wall.items.map((x, i) => ({ i, d: x.dish })).filter(x => hate[x.d]);
    if (hits.length && hits.length < wall.items.length) {
      const preview = [...new Set(hits.map(x => x.d))].slice(0, 2).join('·');
      menu.append(btn(`지난번에 뗀 메뉴 떼기 (${preview})`, '', () => peelIndices(hits.map(x => x.i), `지난번에 뗀 ${preview} 등 ${hits.length}개를 한 번에 뗐어요.`)));
    }
  }
  more.append(el('summary', '한 번에 떼기'), menu); kids.push(more);
  if (off.size) kids.push(btn('다시 붙이기', 'undo', () => { clearJab(); off = new Set(); [...$('wall').children].forEach(b => b.setAttribute('aria-pressed', 'false')); tell(); drawFilters(); }));
  box.replaceChildren(...kids); placeBack();
}
const JURY_META = {
  gpt: { short: 'GPT', body: '#10a37f', ring: '#0b7a5e' },
  claude: { short: 'Claude', body: '#d97757', ring: '#b45638' },
  gemini: { short: 'Gemini', body: '#5b7cfa', ring: '#3857d6' },
  google: { short: 'Google', body: '#f5b400', ring: '#c78c00' },
  ntab: { short: 'N탭', body: '#03c75a', ring: '#029644' },
  nbrief: { short: '브리핑', body: '#00a878', ring: '#007d59' },
};
function jurorSvg(m, yes) {
  const c = JURY_META[m.key] ?? { short: m.name, body: '#888', ring: '#555' };
  const body = c.body, ring = c.ring;
  const eyes = '<circle cx="42" cy="33" r="3" fill="#26110d"/><circle cx="58" cy="33" r="3" fill="#26110d"/>', line = d => `${eyes}<path d="${d}" fill="none" stroke="#26110d" stroke-width="2.6" stroke-linecap="round"/>`;
  if (yes) {
    return `<svg viewBox="0 0 100 104" aria-hidden="true">
      <path d="M26 62 C12 58 7 40 13 24 C17 16 25 18 25 27 C25 36 27 46 34 50 Z" fill="${body}" stroke="#26110d" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M73 58 C84 61 87 73 82 79 C78 83 72 79 71 70 Z" fill="${body}" stroke="#26110d" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M31 53 C31 46 69 46 69 53 L71 78 C71 84 65 86 60 86 L57 96 C55 100 49 100 49 95 L49 85 L51 85 L51 95 C51 100 45 100 43 96 L40 86 C35 86 29 84 29 78 Z" fill="${body}" stroke="#26110d" stroke-width="2.6" stroke-linejoin="round"/>
      <ellipse cx="50" cy="36" rx="28" ry="23" fill="${body}" stroke="#26110d" stroke-width="2.8"/>
      <ellipse cx="50" cy="36" rx="21" ry="15.5" fill="#fffdf6" stroke="${ring}" stroke-width="2.2"/>
      ${line('M42 40q8 8 16 0')}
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
      ${line('M43 43h14')}
    </g>
    <g class="qmark"><circle cx="84" cy="14" r="10.5" fill="#fffdf6" stroke="#26110d" stroke-width="2.4"/><text x="84" y="16" text-anchor="middle" dominant-baseline="middle" fill="#c9372c" font-family="'Do Hyeon',sans-serif" font-size="15">?</text></g>
  </svg>`;
}
// 아래 막대의 얼굴 6개. 방금 뗀 집을 추천한 AI만 시무룩해진다
function drawFaces(i = null, peeled = true, foe = null) {
  const box = $('faces'); if (!box) return; box.hidden = step !== 'turn' || !hasAis(); if (box.hidden) return;
  const picked = i === null ? [] : curItems()[i].ais ?? [], side = vsBattle ? [] : (mySide([...off], curItems())?.models ?? []).map(m => m.key);
  box.replaceChildren(...AI_MODELS.map(m => {
    const mine = picked.includes(m.key), sad = mine && peeled, f = el('span', '', [mine ? (sad ? 'sad' : 'glad') : foe?.key === m.key ? 'glad' : '', side.includes(m.key) ? 'side' : ''].join(' ').trim());
    f.title = `${m.name}${mine ? (sad ? ' (추천 집 탈락)' : ' (추천 집 유지)') : ''}`;
    f.innerHTML = `<svg viewBox="0 0 40 36" aria-hidden="true"><ellipse cx="20" cy="18" rx="18" ry="16" fill="${JURY_META[m.key].body}" stroke="#fffdf6" stroke-width="1.6"/><ellipse cx="20" cy="18" rx="13" ry="10.5" fill="#fffdf6"/><path d="M15 15.5v2m10-2v2" stroke="#26110d" stroke-width="2.6" stroke-linecap="round"/><path d="${sad ? 'M15.5 24.5q4.5-4.5 9 0' : 'M15.5 21.5q4.5 4.5 9 0'}" fill="none" stroke="#26110d" stroke-width="2.2" stroke-linecap="round"/></svg>`;
    f.append(el('em', JURY_META[m.key].short, 'f-lbl'));
    return f;
  }));
}
function naverMap(full) {
  return `https://map.naver.com/p/search/${encodeURIComponent(full.includes(wall.place) ? full : wall.place + ' ' + full)}`;
}
function startCafe(dinner) {
  if (!wall.cafes?.length) return;
  mark();
  if (state.pick === null) state = { ...state, pick: wall.items.indexOf(dinner) }; // 한 곳만 남아 정해졌을 때도 링크에 담기게
  phase = 'cafe'; dinnerItem = dinner; cafeState = start(wall.cafes.length); off = new Set(); go('turn');
}
function formatCry(cry) {
  if (!cry?.count || !cry.models.length) return '';
  const names = cry.models.map(m => m.name).join(' · ');
  return `${names} (${cry.models.length > 1 ? '각 ' : ''}${cry.count}곳 탈락)`;
}
function receiptNode(idx) {
  const rcpt = receiptData({ wallItems: wall.items, state, pickIdx: idx, aiDuel, vsBattle, joined });
  const box = el('section', '', 'receipt');
  box.setAttribute('aria-label', '오늘의 식탁 영수증');
  const head = el('div', '', 'rcpt-head');
  head.append(el('span', `오늘의 식탁 영수증 · ${wall.place}`, 'rcpt-title'), el('span', `${rcpt.total}곳 중 ${rcpt.peeledCount}곳 뗌`, 'rcpt-sub'));
  const dl = el('dl', '', 'rcpt-rows');
  const row = (k, v) => { const d = el('div'); d.append(el('dt', k), el('dd', v)); dl.append(d); };
  if (rcpt.mode === 'battle') {
    row('같이 뗀 AI', `${vsBattle.aiModel.name} (나 ${vsBattle.mine.length}장 · AI ${vsBattle.ai.length}장)`);
    if (vsBattle.mine.length) row('내가 뗀 메뉴', vsBattle.mine.map(i => wall.items[i].dish).join(', '));
    row(`${josa(vsBattle.aiModel.name, '이/가')} 뗀 메뉴`, vsBattle.ai.length ? vsBattle.ai.map(i => wall.items[i].dish).join(', ') : '없음 (남은 집 전부 추천)');
    const liked = vsBattle.mine.filter(i => (wall.items[i].ais ?? []).includes(vsBattle.aiKey)).length;
    if (vsBattle.mine.length) row(`내가 뗀 ${vsBattle.aiModel.name} 추천`, liked ? `${liked}곳` : '없음');
  } else if (rcpt.mode === 'duel') {
    row('나랑 제일 잘 맞은 AI', `${tied(aiDuel.bests)} (${wall.items.length}곳 중 ${aiDuel.best.agree}곳 · ${aiDuel.best.pct}%)`);
    if (aiDuel.worst.agree < aiDuel.best.agree) row('가장 어긋난 AI', `${tied(aiDuel.worsts)} (${aiDuel.worst.pct}%${aiDuel.worsts.length === 1 && aiDuel.worst.killedRec ? ` · 내가 뗀 ${aiDuel.worst.killedRec}곳 추천` : ''})`);
    if (rcpt.publicOut.length) row('내가 뗀 메뉴', rcpt.publicOut.slice(0, 5).map(i => wall.items[i].dish).join(', '));
  } else if (rcpt.mode === 'group') {
    row('우리 입맛 궁합', `${rcpt.compat.score}% (${state.people}명 참여)`);
    if (rcpt.publicOut.length) row(`${state.people === 2 ? '둘 다' : '모두'} 뗀 메뉴`, rcpt.publicOut.slice(0, 5).map(i => wall.items[i].dish).join(', '));
    if (joined) row(`${josa(joiner().name, '이/가')} 뗀 메뉴`, menuName(joined.pick));
  } else if (rcpt.publicOut.length) {
    row('내가 뗀 메뉴', rcpt.publicOut.slice(0, 5).map(i => wall.items[i].dish).join(', '));
  }
  const cryTxt = formatCry(rcpt.cry);
  if (cryTxt) row(rcpt.mode === 'group' ? '함께 뗀 집으로 제일 운 AI' : '오늘 제일 많이 운 AI', cryTxt.split(' · ').map(t => t.replaceAll(' ', '\u00a0')).join(' · '));
  box.append(head, dl, el('p', rcpt.verdict, 'rcpt-verdict'));
  return box;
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
    const cafePeeled = cafeState ? cafeState.count.flatMap((n, i) => n > 0 ? [i] : []) : [];
    const cafeCry = formatCry(cryAis(cafePeeled, wall.cafes ?? []));
    if (cafeCry) tk.append(el('p', `2차에서 제일 많이 운 AI: ${cafeCry}`, 'c-cry'));
    nodes.push(tk);
  } else {
    nodes.push(el('p', x.full, 'big'));
  }
  const links = el('p', '', 'links'); nodes.splice(1, 0, links); // 갈 곳을 알았으면 지도부터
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
  if (!isCafe) nodes.push(receiptNode(idx));
  if (x.say?.text) {
    const q = el('blockquote', '', 'quote');
    if (x.say.ai) q.append(el('b', koModel(x.say.ai)), document.createTextNode(' '));
    q.append(document.createTextNode(`“${x.say.text}”`));
    nodes.push(q);
  }
  const srcBar = el('p', '', 'why-src');
  srcBar.append(document.createTextNode(`출처: GenRank.com (${dayKo(wall.week)} 주) · `));
  if (isCafe && dinnerItem.q) {
    const a1 = el('a', '1차 원본 질문 ↗', 'q-src'); a1.href = `https://www.genrank.com/ko-kr/q/${encodeURIComponent(dinnerItem.q)}`; a1.target = '_blank'; a1.rel = 'noopener';
    srcBar.append(a1, document.createTextNode(' · '));
  }
  if (x.q) {
    const a2 = el('a', isCafe ? '2차 카페 원본 질문 ↗' : '원본 질문 보기 ↗', 'q-src'); a2.href = `https://www.genrank.com/ko-kr/q/${encodeURIComponent(x.q)}`; a2.target = '_blank'; a2.rel = 'noopener';
    srcBar.append(a2);
  } else {
    const homeLink = el('a', 'GenRank.com ↗', 'q-src'); homeLink.href = 'https://www.genrank.com/ko-kr'; homeLink.target = '_blank'; homeLink.rel = 'noopener';
    srcBar.append(homeLink);
  }
  nodes.push(srcBar);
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
    if (wall.id === here.id && typeof idx === 'number') {
      const detail = el('a', '카페 상세 보기', 'detail-link');
      detail.href = `/${wall.slug}/cafe/${x.slug ?? `cafe-${idx + 1}`}/`;
      links.append(detail);
    }
  } else {
    const mapUrl = naverMap(x.full), map = el('a', '네이버 지도', 'map');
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
      detail.href = `/${wall.slug}/shop/${x.slug ?? `shop-${idx + 1}`}/`;
      links.append(detail);
    }
    if (wall.cafes?.length) {
      const cafeBtn = el('button', '2차 카페 이어서 떼기 →', 'cafe-next'); cafeBtn.type = 'button';
      cafeBtn.onclick = () => startCafe(x);
      nodes.push(el('p', '', 'cafe-cta'));
      nodes.at(-1).append(cafeBtn);
      $('why').replaceChildren(...nodes);
      return;
    }
  }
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
    ctx.fillText(wall.place, 177, 101, 190);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.font = '400 64px "Do Hyeon", sans-serif';
    ctx.fillText(dinner ? `오늘 ${wall.place} 풀코스` : `오늘은 ${x.dish}`, 72, 198, W - 144);
    ctx.fillStyle = '#ffe9df'; ctx.font = '400 30px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
    ctx.fillText(dinner ? `1차 ${dinner.dish}(${dinner.shop}) → 2차 ${x.shop}` : '싫은 것만 떼고 살아남은 집', 72, 256, W - 144);
    // 중앙 벽보 카드
    ctx.save(); ctx.translate(W / 2, 565); ctx.rotate(-0.025);
    ctx.fillStyle = '#8f1f17'; ctx.fillRect(-238, -238, 496, 510);
    ctx.fillStyle = '#fffdf6'; ctx.fillRect(-248, -248, 496, 510);
    ctx.fillStyle = '#ffd23ee6'; ctx.fillRect(-70, -272, 140, 44);
    ctx.fillStyle = '#26110d'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const cardMain = dinner ? x.shop : x.dish, cardSub = dinner ? `1차 ${dinner.shop} → 2차 카페` : x.shop;
    ctx.font = `400 ${cardMain.length > 5 ? 68 : (cardMain.length > 4 ? 86 : 112)}px "Do Hyeon", sans-serif`;
    ctx.fillText(cardMain, 0, -45, 440);
    ctx.fillStyle = '#7a2018'; ctx.font = `400 ${cardSub.length > 10 ? 34 : 46}px "Do Hyeon", sans-serif`;
    ctx.fillText(cardSub, 0, 92, 440);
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
    const cryInfo = !dinner ? formatCry(cryAis(state.count.flatMap((n, i) => n > 0 ? [i] : []), wall.items)) : '';
    const badge = dinner
      ? `1차 ${dinner.full} → 2차 ${x.full} (AI ${x.ai ?? 2}/6 추천)`
      : (vsBattle ? `${withAi(vsBattle.aiModel)} 같이 뗌${cryInfo ? ` · 가장 많이 운 AI: ${cryInfo}` : ''}`
        : (aiDuel ? `나랑 제일 잘 맞은 AI: ${tied(aiDuel.bests)} (${wall.items.length}곳 중 ${aiDuel.best.agree}곳 · ${aiDuel.best.pct}%)`
          : (matchStats(state) ? `우리 입맛 궁합 ${matchStats(state).score}% · ${x.ai >= 6 ? 'AI 6곳 만장일치' : `AI 6곳 중 ${x.ai ?? 2}곳 추천`}` : (x.ai >= 6 ? 'AI 6곳 만장일치 추천' : `AI 6곳 중 ${x.ai ?? 2}곳이 추천한 집`))));
    ctx.fillText(badge, 72, 944, W - 144);
    ctx.fillStyle = '#fff'; ctx.font = '400 50px "Do Hyeon", sans-serif';
    ctx.fillText(x.full, 72, 994, W - 144);
    const fallbackTxt = x.vibe
      ? `${x.dish} · ${x.vibe} 분위기로 AI 6곳 중 ${x.ai ?? 2}곳이 추천한 ${wall.place} 카페예요.`
      : `${wall.place}에서 AI 6곳 중 ${x.ai ?? 2}곳이 추천한 ${x.dish} 가게예요.`;
    const quoteBody = x.say?.text ? `“${x.say.text}”` : fallbackTxt;
    ctx.fillStyle = '#f6ead9'; ctx.font = '400 28px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
    const maxW = W - 144, lines = []; let line = '';
    for (const ch of quoteBody) {
      if (ctx.measureText(line + ch).width > maxW) { lines.push(line); line = ch; } else line += ch;
    }
    if (line) lines.push(line);
    lines.slice(0, 3).forEach((ln, idx) => ctx.fillText(ln, 72, 1072 + idx * 42));
    const credit = x.say?.ai ? `— ${koModel(x.say.ai)}` : (Array.isArray(x.ais) && x.ais.length ? `추천 AI: ${x.ais.map(k => AI_MODELS.find(m => m.key === k)?.name ?? k).join(', ')}` : '');
    if (credit) { ctx.fillStyle = '#ffd23ecc'; ctx.font = '400 24px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif'; ctx.fillText(credit, 72, 1072 + Math.min(lines.length, 3) * 42 + 8, maxW); }
    ctx.fillStyle = '#ffffff99'; ctx.font = '400 22px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
    ctx.fillText(`이건 안 먹을래! · tte-jwo.vercel.app · 출처: GenRank.com (${dayKo(wall.week)} 주)`, 72, 1284, W - 144);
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
  mark(); aiDuel = res; state = { ...state, pick: res.pick }; go('end');
}
function buttons(list) {
  ['b1', 'b2', 'b3'].forEach((id, i) => { const b = $(id), it = list[i]; b.hidden = !it; if (it) { b.textContent = it[0]; b.onclick = it[1]; } });
  $('b1').closest('footer > div').classList.toggle('solo', list.length === 1);
  document.querySelector('footer').classList.toggle('lined', list.length === 1 && step === 'turn'); setTail();
}
const tied = list => list.length > 3 ? `AI ${list.length}곳 동점` : list.map(m => m.name).join(' · ');
const withAi = m => m.name + (m.group === 'naver' ? '과' : '와'); // 네이버 탭과, Claude와
function say(title, sub) { $('t').textContent = title; $('s').textContent = sub; }
// 뒤로: 한 단계 넘어갈 때마다 그 앞 모습을 적어 두고, 화면의 단추와 폰의 뒤로가기가 같은 길로 되돌린다.
// 링크로 받은 사람은 적어 둔 것이 없어서 앞사람이 뗀 종이로는 돌아갈 수 없다.
let past = [], popHash = null, ahead = false; // ahead: 되돌아와서 앞쪽에 쓸모없는 기록이 남아 있다
const backBtn = $('back');
const holdHash = () => { popHash = location.hash; setTimeout(() => { popHash = null; }, 100); };
const hateRaw = () => { try { return localStorage.getItem('hate_dishes'); } catch { return null; } };
function mark() {
  past.push({ wall, step, phase, state: { ...state }, off: new Set(off), aiDuel, joined, dinnerItem, cafeState, vs: vsBattle && { ...vsBattle, mine: [...vsBattle.mine], ai: [...vsBattle.ai], busy: false }, hate: hateRaw() });
  history.pushState({ d: past.length }, ''); ahead = false;
}
function restore(k) {
  const p = past[k]; past.length = k;
  if (tearTimer) { clearTimeout(tearTimer); tearTimer = null; }
  ({ wall, step, phase, state, off, aiDuel, joined, dinnerItem, cafeState } = p); vsBattle = p.vs; said = '';
  try { if (p.hate === null) localStorage.removeItem('hate_dishes'); else localStorage.setItem('hate_dishes', p.hate); } catch {} // 다시 떼면 두 번 세지 않게
  draw(); scrollTo(0, 0); $('t').focus({ preventScroll: true });
}
const back = () => { if (!past.length) return; if (history.state?.d === past.length) history.back(); else restore(past.length - 1); };
addEventListener('popstate', e => {
  const d = e.state?.d; if (typeof d !== 'number') return;
  if (ahead || d < past.length) holdHash();
  if (d > past.length) history.back(); // 이미 지운 단계는 건너뛴다
  else if (d < past.length) { restore(d); ahead = true; }
});
function drawBack() { backBtn.hidden = !past.length; backBtn.textContent = step === 'next' ? '← 내가 뗀 것 고치기' : '← 뒤로'; backBtn.onclick = back; }
function placeBack() { const f = $('filters'); if (past.length && f && !f.hidden) f.prepend(backBtn); else document.querySelector('.top').before(backBtn); } // 떼는 화면에서는 단추 줄에 넣어 종이 자리를 아낀다
function go(next) { step = next; said = ''; if (next === 'turn' && phase === 'dining') { aiDuel = null; if (state.people > 0) vsBattle = null; } draw(); scrollTo(0, 0); document.documentElement.scrollTop = 0; requestAnimationFrame(() => scrollTo(0, 0)); $('t').focus({ preventScroll: true }); }
function reset() { past = []; ahead = false; if (tearTimer) { clearTimeout(tearTimer); tearTimer = null; } phase = 'dining'; dinnerItem = null; cafeState = null; state = start(wall.items.length); off = new Set(); aiDuel = null; vsBattle = null; joined = null; history.replaceState({ d: 0 }, '', location.pathname); go('turn'); }

async function sendCourse(cafe, cafeIdx) {
  const url = link(cafeIdx), text = `오늘 ${wall.place} 풀코스 확정! 1차 ${dinnerItem.full}(${dinnerItem.dish}) → 2차 ${cafe.full}(${cafe.dish})`;
  try {
    if (navigator.share) { await navigator.share({ title: '이건 안 먹을래!', text, url }); said = '풀코스 결과를 보냈어요.'; }
    else { await navigator.clipboard.writeText(`${text}\n${url}`); said = '풀코스 결과를 복사했어요. 카톡에 붙여 넣으세요.'; }
  } catch (e) { if (e.name === 'AbortError') return; said = '복사가 안 돼요. 주소창의 주소를 보내 주세요.'; history.replaceState({ d: past.length }, '', '#' + pack(wall.id, state, packOpts(cafeIdx))); }
  $('n').textContent = said;
}
async function send() {
  const done = state.pick !== null, url = link();
  const cryInfo = done ? formatCry(cryAis(state.count.flatMap((n, i) => n > 0 ? [i] : []), wall.items)) : '';
  const text = done
    ? (vsBattle ? `${withAi(vsBattle.aiModel)} 같이 떼고 정했어요. 오늘은 ${wall.items[state.pick].dish}, ${wall.items[state.pick].full}${cryInfo ? ` (제일 많이 운 AI: ${cryInfo})` : ''}`
      : aiDuel ? `오늘은 ${wall.items[state.pick].dish}, ${wall.items[state.pick].full} (${withAi(aiDuel.best)} ${wall.items.length}곳 중 ${aiDuel.best.agree}곳 일치!)`
      : `오늘은 ${wall.items[state.pick].dish}, ${wall.items[state.pick].full}`)
    : `${wall.place}에서 싫은 것만 떼 줘. 남는 데로 가자.`;
  try {
    if (navigator.share) { await navigator.share({ title: '이건 안 먹을래!', text, url }); said = '보냈어요. 답이 오면 그 링크를 여세요.'; if (done) said = '보냈어요.'; }
    else { await navigator.clipboard.writeText(`${text}\n${url}`); said = '링크를 복사했어요. 카톡에 붙여 넣으세요.'; }
  } catch (e) { if (e.name === 'AbortError') return; said = '복사가 안 돼요. 주소창의 주소를 보내 주세요.'; history.replaceState({ d: past.length }, '', '#' + pack(wall.id, state, packOpts())); }
  $('n').textContent = said;
}
const tornMark = (key = vsBattle.aiKey) => `${JURY_META[key].short}도 뗌`;
const slotAt = i => $('wall').querySelector(`.slot[data-i="${i}"]`);
// AI가 한 장 떼는 장면: 자기가 추천 안 한 집을 떼고, 그 집을 추천했던 AI가 실제 문장으로 한마디 한다
const menuName = i => { const x = wall.items[i]; return wall.items.some((y, k) => k !== i && y.dish === x.dish) ? `${x.shop} ${x.dish}` : x.dish; }; // 같은 메뉴가 둘이면 가게 이름까지 말한다
function showTear(me, r) {
  const b = slotAt(r.pick), t = wall.items[r.pick];
  if (b) { b.classList.add('ai-torn'); b.dataset.ai = tornMark(me.key); b.setAttribute('aria-pressed', 'true'); }
  drawFaces(r.pick, true, { key: me.key });
  const by = speaker(t), reply = by && t.say.text ? [`추천했던 ${by.name}`, `“${t.say.text}”`, by.key] : [`AI ${t.ais.length}곳이`, '추천한 집이에요.'];
  bubble(me.key, `${me.name}도 하나 뗐어요.`, `${josa(menuName(r.pick), '은/는')} 추천 안 했거든요.`, reply);
}
// 첫 화면에서 혼자 첫 장을 떼면 그 집을 추천한 AI도 곧바로 한 장을 뗀다.
// 사람이 싫다고 한 집이 아니므로 off에 넣지 않고, 이어서 떼거나 넘기면 도로 붙인다.
let jab = null;
function clearJab() {
  if (!vsBattle && tearTimer) { clearTimeout(tearTimer); tearTimer = null; }
  if (!jab) return;
  const b = slotAt(jab.pick); jab = null;
  if (b) { b.classList.remove('ai-torn'); b.removeAttribute('data-ai'); b.setAttribute('aria-pressed', 'false'); }
}
const joiner = () => AI_MODELS.find(m => m.key === joined.key);
const joinable = () => joined === null && phase === 'dining' && step === 'end' && state.pick === null && !vsBattle && !aiDuel ? aiJoin(state, wall.items) : null;
function markJoined() { const b = slotAt(joined.pick), x = wall.items[joined.pick]; if (!b) return; b.classList.add('ai-torn'); b.dataset.ai = tornMark(joined.key); b.setAttribute('aria-pressed', 'true'); b.setAttribute('aria-label', `${x.shop}, ${x.dish} 도로 붙이기`); }
function sayLeft() {
  const { items, agreed } = left(state), all = state.people === 2 ? '둘 다' : '모두';
  if (vsBattle) say(`같이 떼고 남은 집 ${items.length}곳`, '하나를 누르거나 AI 추천으로 뽑아 영수증을 받아 보세요.');
  else if (joined) { say(`남은 집 ${items.length - 1}곳`, `${all} 괜찮은 ${items.length}곳에서 ${joiner().name}도 하나 뗐어요.`); $('n').textContent = `${josa(joiner().name, '이/가')} 뗀 종이를 누르면 도로 붙어요.`; }
  else say(agreed ? `${all} 괜찮은 건 ${items.length}개` : `${all} 괜찮은 건 없네요`, agreed ? '여기서 아무거나 골라도 아무도 안 싫어해요.' : '제일 적게 떼인 것만 다시 붙였어요. AI에게 맡겨 볼까요?');
}
let holdTap = 0;
function joinTear() {
  tearTimer = null; const r = joinable(); if (!r) return;
  joined = r; showTear(joiner(), r); sayLeft();
  const b = slotAt(r.pick), over = b.getBoundingClientRect().bottom + 12 - document.querySelector('footer').getBoundingClientRect().top;
  if (over > 0) { scrollBy(0, over); holdTap = Date.now() + 450; } // 떼는 종이가 아래 막대에 가리면 보이게 올린다. 그 순간 누르던 손가락이 옆집을 고르지 않게 잠깐 받지 않는다
  markJoined();
}
function settleJoin(i = null) { const r = joinable(); if (r && r.pick !== i) joined = r; } // AI가 떼기 전에 고르면 기다리지 않는다. 막 떼려던 집을 고르면 떼지 않는다
function hitBack(i) {
  tearTimer = null;
  if (document.querySelector('.more[open]')) { tearTimer = setTimeout(hitBack, 400, i); return; } // 메뉴를 고르는 중에는 기다린다
  if (vsBattle || step !== 'turn' || !off.has(i) || off.size !== 1) return;
  const x = wall.items[i], first = speaker(x)?.key;
  const me = AI_MODELS.filter(m => x.ais?.includes(m.key)).sort((p, q) => (q.key === first) - (p.key === first)).find(m => aiReply(m.key, wall.items, [i], i));
  if (!me) return;
  const r = aiReply(me.key, wall.items, [i], i); jab = { key: me.key, mine: i, pick: r.pick };
  showTear(me, r); $('n').textContent = `혼자 더 떼면 ${josa(wall.items[r.pick].dish, '은/는')} 도로 붙어요.`;
  const t = document.querySelector('.tape'); if (t) t.textContent = '같이 더 떼기'; // 단추를 새로 만들면 누르던 손가락과 초점이 빠진다
}
function aiTear() {
  if (tearTimer) { clearTimeout(tearTimer); tearTimer = null; }
  if (!vsBattle) return;
  const me = vsBattle.aiModel, r = aiReply(me.key, wall.items, [...vsBattle.mine, ...vsBattle.ai], vsBattle.mine.at(-1));
  if (r) {
    vsBattle.ai.push(r.pick); off.add(r.pick); showTear(me, r);
  } else {
    vsBattle.aiDone = true;
    bubble(me.key, me.name, '나머지는 다 추천한 집이라 뗄 게 없어요.');
  }
  const more = vsBattle.max - vsBattle.mine.length;
  $('n').replaceChildren(el('span', more ? `내 차례예요. ${more}장 남았어요.` : `끝! 남은 ${wall.items.length - off.size}곳에서 골라요.`, 'routine')); // 작은 폰에서는 위쪽 점수와 단추가 같은 말을 하므로 이 줄만 숨긴다
  vsBattle.busy = false; drawBattleBar(); updateBattleButtons();
}
function updateBattleButtons() {
  if (!vsBattle) return;
  const remain = wall.items.length - off.size;
  if (vsBattle.mine.length >= vsBattle.max) {
    buttons([[`남은 ${remain}곳`, finishVsBattle]]);
  } else if (vsBattle.mine.length > 0) {
    buttons([['끝내기', finishVsBattle]]);
  } else {
    buttons([['그만하기', stopVsBattle]]);
  }
}
function draw() {
  if (!vsBattle && tearTimer) { clearTimeout(tearTimer); tearTimer = null; }
  jab = null;
  const show = step === 'turn' || step === 'end'; $('wall').hidden = !show; $('pass').hidden = show; $('n').textContent = said; $('why').hidden = true;
  $('wall').className = step === 'end' ? 'few' : (phase === 'cafe' ? 'cafes' : '');
  drawBack(); drawFilters(); drawBattleBar(); drawFaces(); drawQuip();
  if (phase === 'cafe') {
    const list = curItems();
    if (step === 'turn') {
      say('2차도 싫은 것만', `1차 ${dinnerItem.dish}(${dinnerItem.shop}) 확정! 안 갈 ${wall.place} 카페만 떼어내요.`);
      $('wall').replaceChildren(...list.map((_, i) => paper(i, off.has(i)))); tell();
      buttons([
        ['다 뗐어요', () => { mark(); cafeState = add(cafeState, off); off = new Set(); go('end'); }],
        ['1차로 돌아가기', () => past.length ? back() : (phase = 'dining', dinnerItem = null, cafeState = null, off = new Set(), go('end'))],
      ]);
    } else {
      const { items } = left(cafeState), one = cafeState.pick ?? (items.length === 1 ? items[0] : null);
      if (one !== null) say(`오늘 ${wall.place} 풀코스 확정!`, `1차 ${dinnerItem.dish}(${dinnerItem.shop}) → 2차 ${list[one].shop}`);
      else say(`남은 2차 카페 ${items.length}곳`, '하나를 누르거나 AI 추천 카페로 바로 확정해 보세요.');
      $('wall').replaceChildren(...(one !== null ? [one] : items).map(i => paper(i, false)));
      if (one !== null) { $('wall').className = 'one cafe-one'; why(list[one], one); $('why').hidden = false; }
      buttons(one !== null
        ? [['결과 보내기', () => sendCourse(list[one], one)], ['코스 전단지 저장', () => saveCard(list[one], dinnerItem)], ['처음부터', reset]]
        : [['AI 추천 카페 뽑기', () => { mark(); cafeState = chooseByAi(cafeState, list); go('end'); }], ['1차로 돌아가기', () => { mark(); phase = 'dining'; dinnerItem = null; cafeState = null; go('end'); }]]);
    }
    return;
  }
  if (step === 'turn') {
    if (vsBattle) {
      say(`${withAi(vsBattle.aiModel)} 떼기`, 'AI는 자기가 추천 안 한 집을 떼요.');
      $('wall').replaceChildren(...wall.items.map((_, i) => {
        const b = paper(i, off.has(i));
        if (vsBattle.ai.includes(i)) { b.classList.add('ai-torn'); b.dataset.ai = tornMark(); }
        return b;
      }));
      $('n').textContent = vsBattle.mine.length >= vsBattle.max ? '다 뗐어요. 마지막 종이를 누르면 도로 붙어요.' : `싫은 종이를 누르면 ${vsBattle.aiModel.name}도 하나 떼요.`;
      updateBattleButtons();
      return;
    }
    say('싫은 것만 떼세요', state.people ? `${state.people}명이 먼저 뗐어요. 뭘 뗐는지는 비밀이에요.` : `둘이 메뉴를 못 정할 때. AI 여럿이 추천한 ${wall.place} 맛집 ${wall.items.length}곳 중 남는 집으로 가요.`);
    $('wall').replaceChildren(...wall.items.map((_, i) => paper(i, off.has(i)))); tell();
    buttons([['다 뗐어요', () => { mark(); recordHate(off); state = add(state, off); off = new Set(); go(state.people > 1 ? 'end' : 'next'); }]]);
  } else if (step === 'next') {
    say('상대 차례예요', hasAis() ? '링크를 보내거나, 혼자라면 AI와 결과를 비교해 보세요.' : '링크를 보내거나, 폰을 그대로 넘기세요.');
    const hand = ['폰 넘기기', () => { mark(); go('turn'); }]; buttons(hasAis() ? [['링크 보내기', send], hand, ['AI와 결과 비교', startAiDuel]] : [['링크 보내기', send], hand]);
  } else {
    const { items, agreed } = left(state), one = state.pick ?? (items.length === 1 ? items[0] : null);
    if (one !== null) say(`오늘은 ${wall.items[one].dish}`, vsBattle ? `나와 ${josa(vsBattle.aiModel.name, '이/가')} 떼고 남은 집이에요.` : aiDuel ? `${withAi(aiDuel.best)} ${wall.items.length}곳 중 ${aiDuel.best.agree}곳(${aiDuel.best.pct}%) 일치!` : (agreed ? '아무도 싫다고 안 했어요. 가요.' : (items.length > 1 ? '합의가 안 돼서 AI가 제일 많이 추천한 집을 살렸어요.' : '제일 적게 떼인 집이에요. 조금만 양보해 주세요.')));
    else sayLeft();
    $('wall').replaceChildren(...(one !== null ? [one] : items).map(i => paper(i, false)));
    if (one !== null) { $('wall').className = 'one'; why(wall.items[one], one); $('why').hidden = false; }
    else if (items.length > 6 && !vsBattle) $('wall').className = ''; // 많이 남으면 떼던 때처럼 세 줄로 붙여 한눈에 보이게 한다
    if (one === null && joined) markJoined();
    else if (one === null && joinable()) tearTimer = setTimeout(joinTear, 1100); // 몇 곳이 남았는지 먼저 읽을 틈
    buttons(one !== null
      ? [['결과 보내기', () => { state.pick = one; send(); }], ['전단지 저장', () => saveCard(wall.items[one])], ['처음부터', reset]]
      : [[agreed ? 'AI 추천으로 뽑기' : 'AI가 골라주기', () => { settleJoin(); mark(); state = chooseByAi(state, wall.items, Math.random, joined ? joined.pick : null); go('end'); }], ...(vsBattle || state.people >= 9 ? [] : [['한 명 더', () => { mark(); joined = null; go('turn'); }]]), ['처음부터', reset]]);
  }
}
function tell(i = null) {
  const x = i === null ? null : curItems()[i], peeled = i !== null && off.has(i), n = x?.ais?.length ?? 0;
  drawFaces(i, peeled);
  drawQuip(i, peeled);
  $('wall').querySelector('.dare')?.classList.remove('dare');
  if (!off.size) { if (!dare()) $('n').textContent = '싫은 게 없으면 그냥 넘겨요.'; return; }
  const side = n < 6 && !vsBattle ? mySide([...off], curItems()) : null;
  if (side) {
    const names = side.models.map(m => m.name).join('·');
    $('n').textContent = `지금 내 편은 ${names}. 뗀 ${off.size}곳 중 ${side.hits ? `${side.hits}곳만 추천했어요.` : '한 곳도 추천 안 했어요.'}`;
    return;
  }
  if (peeled && n) {
    $('n').textContent = n >= 6 ? 'AI 6곳이 다 추천한 만장일치 집을 떼셨어요!'
      : n === 5 ? 'AI 6곳 중 5곳이 추천한 집이에요.'
      : n === 4 ? 'AI 4곳이 함께 추천한 집이었어요.'
      : `AI ${n}곳이 추천한 집이에요.`;
    return;
  }
  $('n').textContent = `${off.size}개 뗐어요. 다시 누르면 붙어요.`;
}
$('wall').onclick = e => {
  const b = e.target.closest('.slot'); if (!b || Date.now() < holdTap) return; const i = Number(b.dataset.i);
  if (step === 'end') {
    if (phase === 'cafe') { if (cafeState.pick === null && left(cafeState).items.length > 1) { mark(); cafeState = { ...cafeState, pick: i }; go('end'); } return; }
    if (joined && joined.pick === i && state.pick === null) { // AI가 뗀 종이를 도로 붙인다
      const x = wall.items[i]; joined = false; b.classList.remove('ai-torn'); b.removeAttribute('data-ai'); b.removeAttribute('aria-pressed'); b.setAttribute('aria-label', `${x.shop}, ${x.dish}`);
      drawQuip(); sayLeft(); $('n').textContent = `${josa(x.dish, '을/를')} 도로 붙였어요.`; return;
    }
    if (state.pick === null && left(state).items.length > 1) { settleJoin(i); mark(); state = { ...state, pick: i }; go('end'); } return;
  }
  if (vsBattle && phase === 'dining') {
    if (vsBattle.busy) aiTear(); // 기다리지 않고 바로 다음 장을 떼면 AI도 바로 뗀다
    if (vsBattle.mine.at(-1) === i) { // 마지막에 뗀 종이는 AI가 뒤따라 뗀 것과 함께 도로 붙인다
      if (vsBattle.ai.length === vsBattle.mine.length) vsBattle.ai.pop();
      vsBattle.mine.pop(); vsBattle.aiDone = false; off = new Set([...vsBattle.mine, ...vsBattle.ai]); draw(); slotAt(i)?.focus({ preventScroll: true }); $('n').textContent = '도로 붙였어요. 다른 종이를 떼 보세요.'; return;
    }
    if (vsBattle.mine.includes(i)) { $('n').textContent = '마지막에 뗀 종이부터 붙일 수 있어요.'; return; }
    if (vsBattle.ai.includes(i)) { $('n').textContent = `${josa(vsBattle.aiModel.name, '이/가')} 뗀 종이예요. 다른 집을 눌러 주세요.`; return; }
    if (vsBattle.mine.length >= vsBattle.max) { $('n').textContent = `이미 ${vsBattle.max}장을 다 뗐어요. 아래 버튼으로 남은 집을 보세요.`; return; }
    vsBattle.mine.push(i); off.add(i);
    b.setAttribute('aria-pressed', 'true');
    tell(i); drawBattleBar(); updateBattleButtons();
    if (vsBattle.ai.length < vsBattle.aiMax && !vsBattle.aiDone) {
      vsBattle.busy = true;
      tearTimer = setTimeout(aiTear, 1400); // 내가 뗀 집의 말풍선을 읽을 틈
    } else if (vsBattle.mine.length >= vsBattle.max) {
      $('n').textContent = `${vsBattle.max}장 다 뗐어요! 남은 ${wall.items.length - off.size}곳에서 골라 보세요.`;
    }
    return;
  }
  if (jab?.pick === i) { clearJab(); tell(); $('n').textContent = '도로 붙였어요.'; drawFilters(); return; }
  clearJab();
  const len = curItems().length;
  if (off.has(i)) off.delete(i); else if (off.size === len - 1) { $('n').textContent = '하나는 남겨 주세요.'; return; } else off.add(i);
  b.setAttribute('aria-pressed', off.has(i)); tell(i); drawFilters();
  if (phase === 'dining' && !state.people && off.size === 1 && off.has(i)) tearTimer = setTimeout(hitBack, 900, i);
};
async function open() {
  const got = unpack(location.hash); wall = here; vsBattle = null; joined = null; past = []; ahead = false; history.replaceState({ d: 0 }, ''); backBtn.hidden = true;
  if (tearTimer) { clearTimeout(tearTimer); tearTimer = null; }
  let slowTimer = null;
  try {
    if (got && got.wall !== here.id) {
      $('wall').hidden = $('why').hidden = $('pass').hidden = $('faces').hidden = true;
      $('filters').hidden = true; if ($('quip')) $('quip').hidden = true; if ($('battle-bar')) $('battle-bar').hidden = true;
      buttons([]); say('지난 벽을 불러오는 중이에요', '잠시만 기다려 주세요.');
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
    aiDuel = got?.duel ? matchAis(state.count.flatMap((n, i) => n > 0 ? [i] : []), wall.items) : null;
    if (got?.join) { const j = aiJoin(state, wall.items); joined = j && j.pick !== state.pick ? j : null; } // 끝이 잘리거나 고친 링크여도 규칙으로 다시 정해 보낸 사람과 같게 한다
    if (got?.vs) {
      const aiModel = AI_MODELS.find(m => m.key === got.vs.aiKey) ?? AI_MODELS[0];
      const mineSet = new Set(got.vs.mine);
      const aiTorn = state.count.flatMap((n, i) => (n > 0 && !mineSet.has(i)) ? [i] : []);
      vsBattle = { aiKey: aiModel.key, aiModel, mine: got.vs.mine, ai: replayAi(aiModel.key, wall.items, got.vs.mine, aiTorn), max: 3, aiMax: Math.min(3, aiNotRecCount(aiModel.key)), busy: false, aiDone: false };
    }
    if (got && typeof got.cafe === 'number' && got.state.pick !== null && wall.cafes?.[got.cafe]) {
      phase = 'cafe'; dinnerItem = wall.items[got.state.pick]; cafeState = { ...start(wall.cafes.length), pick: got.cafe };
      go('end');
    } else {
      phase = 'dining'; dinnerItem = null; cafeState = null;
      go(got && (got.state.pick !== null || got.state.people > 1) ? 'end' : 'turn');
    }
    if (!got && location.hash.length > 1 && location.hash !== '#brief') $('n').textContent = '링크가 잘려서 새로 시작해요.';
  } catch (err) {
    clearTimeout(slowTimer);
    wall = here; vsBattle = null; $('wall').hidden = $('why').hidden = $('faces').hidden = true; if ($('filters')) $('filters').hidden = true; if ($('quip')) $('quip').hidden = true; if ($('battle-bar')) $('battle-bar').hidden = true;
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    const detail = offline ? '인터넷 연결이 끊겨 있어요. 연결 후 다시 눌러 주세요.'
      : err?.name === 'TimeoutError' ? '응답이 너무 오래 걸려 멈췄어요. 다시 시도해 주세요.'
      : err?.message === 'EMPTY' ? '표시할 가게 자료가 비어 있어요.'
      : '이전 주 벽을 불러오지 못했어요. 새로 시작할 수 있어요.';
    say('이 링크의 벽을 못 불러왔어요', detail); $('n').textContent = ''; buttons([['다시 시도', open], ['새로 시작', reset]]);
  }
}
addEventListener('hashchange', () => { if (location.hash === popHash) return; if (location.hash !== '#brief') open(); else history.replaceState({ d: past.length }, ''); }); // 'AI 비교' 자리로 내려갈 때는 떼던 것을 지킨다
document.querySelector('a[href="#brief"]')?.addEventListener('click', e => { const b = $('brief'); if (!b) return; e.preventDefault(); b.scrollIntoView(); b.tabIndex = -1; b.focus({ preventScroll: true }); }); // 주소를 바꾸지 않아야 뒤로 가기가 엉키지 않는다
let last = null; try { last = localStorage.getItem('place'); if (location.pathname !== '/') localStorage.setItem('place', here.slug); } catch {}
if (location.pathname === '/' && !location.hash && /^[a-z-]{2,40}$/.test(last ?? '') && last !== here.slug) location.replace(`/${last}/`); else open();
addEventListener('click', e => { const d = document.querySelector('.more[open]'); if (d && !d.contains(e.target)) d.open = false; });
addEventListener('resize', setTail); document.fonts?.ready.then(setTail);
