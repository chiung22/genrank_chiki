// 규칙: 각자 싫은 것만 뗀다. 아무도 안 뗀 것이 남는다. 다 떼였으면 가장 적게 떼인 것을 남긴다.
// 누가 뗐는지는 저장하지 않고 메뉴마다 몇 명이 뗐는지만 센다.
export const start = size => ({ people: 0, count: Array(size).fill(0), pick: null });

export function add(state, off) {
  const set = new Set(off);
  return { people: state.people + 1, count: state.count.map((n, i) => n + (set.has(i) ? 1 : 0)), pick: null };
}

export function left(state) {
  const low = Math.min(...state.count);
  return { items: state.count.flatMap((n, i) => n === low ? [i] : []), agreed: low === 0 };
}

export function choose(state, random = Math.random) {
  const { items } = left(state);
  return { ...state, pick: items[Math.floor(random() * items.length)] };
}

export function chooseByAi(state, wallItems, random = Math.random) {
  const { items } = left(state);
  const maxAi = Math.max(...items.map(i => wallItems?.[i]?.ai ?? 0));
  const top = items.filter(i => (wallItems?.[i]?.ai ?? 0) === maxAi);
  return { ...state, pick: top[Math.floor(random() * top.length)] };
}

export function matchStats(state) {
  if (state.people < 2 || !state.count.length) return null;
  const bothOut = [], bothIn = [];
  state.count.forEach((n, i) => { if (n === 0) bothIn.push(i); else if (n === state.people) bothOut.push(i); });
  const score = Math.round(((bothIn.length + bothOut.length) / state.count.length) * 100);
  return { score, bothIn, bothOut };
}

export const AI_MODELS = [
  { key: 'gpt', name: 'ChatGPT', group: 'global' },
  { key: 'claude', name: 'Claude', group: 'global' },
  { key: 'gemini', name: 'Gemini', group: 'global' },
  { key: 'google', name: '구글 AI', group: 'global' },
  { key: 'ntab', name: '네이버 탭', group: 'naver' },
  { key: 'nbrief', name: '네이버 브리핑', group: 'naver' },
];

export function matchAis(offSet, wallItems) {
  const off = new Set(offSet), total = wallItems.length;
  if (!total || !wallItems.some(x => Array.isArray(x.ais) && x.ais.length)) return null;
  const scores = AI_MODELS.map(m => {
    let agree = 0, killedRec = 0, keptRec = 0, totalRec = 0;
    wallItems.forEach((x, i) => {
      const rec = (x.ais ?? []).includes(m.key), peeled = off.has(i);
      if (rec) { totalRec++; if (peeled) killedRec++; else keptRec++; }
      if ((rec && !peeled) || (!rec && peeled)) agree++;
    });
    return { ...m, agree, total, pct: Math.round((agree / total) * 100), killedRec, keptRec, totalRec };
  }).sort((a, b) => b.pct - a.pct || b.keptRec - a.keptRec);
  const best = scores[0], worst = scores[scores.length - 1];
  const kept = wallItems.map((_, i) => i).filter(i => !off.has(i));
  const bestKept = kept.filter(i => (wallItems[i].ais ?? []).includes(best.key));
  const pool = bestKept.length ? bestKept : kept;
  const pick = pool.sort((a, b) => (wallItems[b].ai ?? 0) - (wallItems[a].ai ?? 0))[0] ?? 0;
  return { best, worst, scores, pick };
}

// 떼어진 집들을 추천했던 AI 중 가장 많이 탈락한 AI를 찾는다(동점이면 모두 반환).
export function cryAis(peeledIndices, wallItems) {
  const peeled = [...new Set(peeledIndices)].filter(i => i >= 0 && i < wallItems.length);
  if (!peeled.length || !wallItems.some(x => Array.isArray(x.ais) && x.ais.length)) return { count: 0, models: [] };
  const rows = AI_MODELS.map(m => ({
    ...m,
    hits: peeled.filter(i => (wallItems[i].ais ?? []).includes(m.key)).length,
  }));
  const max = Math.max(...rows.map(r => r.hits));
  if (!max) return { count: 0, models: [] };
  return { count: max, models: rows.filter(r => r.hits === max) };
}

// 맞찢기: 상대 AI는 자기가 추천하지 않은 집 중에서만 1장을 찢는다(추천한 집은 절대 찢지 않음).
// 다른 AI들이 많이 추천한 집을 우선 찢어 AI 의견 갈림이 드러나게 한다.
export function pickAiTear(aiKey, wallItems, takenIndices = []) {
  const taken = new Set(takenIndices);
  const candidates = [];
  wallItems.forEach((x, i) => {
    if (taken.has(i)) return;
    if ((x.ais ?? []).includes(aiKey)) return;
    candidates.push(i);
  });
  if (!candidates.length) return null;
  candidates.sort((a, b) => (wallItems[b].ai ?? 0) - (wallItems[a].ai ?? 0) || a - b);
  return candidates[0];
}

// 한국어 받침 유무에 따른 조사 선택(예: josa('네이버 탭', '이/가') -> '네이버 탭이')
export function josa(word, pair) {
  const [withBat, withoutBat] = pair.split('/');
  const s = String(word || '').trim();
  if (!s) return s;
  const last = s.charCodeAt(s.length - 1);
  if (last >= 0xac00 && last <= 0xd7a3) return s + ((last - 0xac00) % 28 !== 0 ? withBat : withoutBat);
  return s + withoutBat;
}

// 실제 벽 데이터로만 영수증 요약 계산. 2인 이상일 때는 개인 비밀을 지키기 위해 모두 뗀 것만 공개한다.
export function receiptData({ wallItems, state, pickIdx, aiDuel = null, vsBattle = null }) {
  const total = wallItems.length, pickItem = wallItems[pickIdx];
  const anyPeeled = state.count.flatMap((n, i) => n > 0 ? [i] : []);
  const mode = vsBattle ? 'battle' : aiDuel ? 'duel' : state.people >= 2 ? 'group' : 'solo';
  const compat = mode === 'group' ? matchStats(state) : null;
  const publicOut = mode === 'group' ? (compat?.bothOut ?? []) : anyPeeled;
  // 2인 이상에서는 개인 비밀을 간접 노출하지 않도록 모두 함께 뗀 집(publicOut) 기준으로만 운 AI를 집계한다.
  const cry = cryAis(mode === 'group' ? publicOut : anyPeeled, wallItems);
  const droppedUnanimous = publicOut.filter(i => (wallItems[i]?.ai ?? 0) >= 6);
  let verdict = anyPeeled.length === 0
    ? '아무것도 떼지 않고 바로 고른 집이에요.'
    : `${total}곳 중 ${anyPeeled.length}곳이 떨어지고 살아남은 집이에요.`;
  if ((pickItem?.ai ?? 0) >= 6) {
    verdict = 'AI 6곳 만장일치 집이 끝까지 살아남았어요.';
  } else if (droppedUnanimous.length) {
    const names = droppedUnanimous.slice(0, 2).map(i => wallItems[i].shop).join(', ');
    verdict = `AI 6곳 만장일치 집(${names})을 떼고 골랐어요.`;
  } else if (mode === 'battle') {
    verdict = `나와 ${josa(vsBattle.aiModel.name, '이/가')} 번갈아 찢고 남은 집이에요.`;
  } else if (mode === 'group' && publicOut.length) {
    const who = state.people === 2 ? '둘 다' : '모두';
    const menuTxt = publicOut.slice(0, 3).map(i => wallItems[i].dish).join('·');
    verdict = `${who} 싫은 ${josa(menuTxt, '을/를')} 피해서 남은 집이에요.`;
  } else if ((pickItem?.ai ?? 0) <= 2 && anyPeeled.length > 0) {
    verdict = `AI 6곳 중 ${pickItem.ai}곳만 추천한 집이 끝까지 살아남았어요.`;
  }
  return { mode, total, peeledCount: anyPeeled.length, publicOut, compat, cry, droppedUnanimous, verdict };
}

// 링크: #벽이름.사람수.떼인수들.뽑힌번호[.ai | .vs-모델-내인덱스들][.c카페번호]
const VALID_AI = new Set(AI_MODELS.map(m => m.key));
export function pack(wall, s, opts = false) {
  let base = `${wall}.${s.people}.${s.count.join('')}.${s.pick ?? ''}`;
  if (opts === true || opts?.duel) base += '.ai';
  else if (opts?.vs?.aiKey && VALID_AI.has(opts.vs.aiKey)) {
    const mineCode = (opts.vs.mine ?? []).map(i => i.toString(36)).join('');
    base += `.vs-${opts.vs.aiKey}-${mineCode}`;
  }
  if (typeof opts?.cafe === 'number' && opts.cafe >= 0) base += `.c${opts.cafe}`;
  return base;
}

export function unpack(text) {
  const m = /^#?([a-z0-9-]{1,60})\.([1-9])\.(\d{2,40})\.(\d{0,2})(?:\.(ai)|\.vs-([a-z]{2,10})-([0-9a-z]{0,12}))?(?:\.c(\d{1,2}))?$/.exec(text || '');
  if (!m) return null;
  const people = Number(m[2]), count = [...m[3]].map(Number), pick = m[4] === '' ? null : Number(m[4]);
  if (count.some(n => n > people)) return null;
  const state = { people, count, pick };
  if (pick !== null && !left(state).items.includes(pick)) return null;
  const out = { wall: m[1], state };
  if (m[5]) out.duel = true;
  if (m[6]) {
    if (!VALID_AI.has(m[6])) return null;
    const mine = [...m[7]].map(ch => parseInt(ch, 36)).filter(i => i >= 0 && i < count.length);
    out.vs = { aiKey: m[6], mine };
  }
  if (m[8] !== undefined) out.cafe = Number(m[8]);
  return out;
}
