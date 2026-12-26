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

export function chooseByAi(state, wallItems, random = Math.random, skip = null) {
  const items = left(state).items.filter(i => i !== skip);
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
  return { best, worst, bests: scores.filter(s => s.agree === best.agree), worsts: scores.filter(s => s.agree === worst.agree), scores, pick };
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

// 같이 떼기: AI도 자기가 추천하지 않은 집 중에서만 1장을 떼고, 무엇을 뗄지는 내가 방금 뗀 집(last)에 따라 달라진다.
// 내가 뗀 집이 그 AI의 추천이면, 그 집을 추천하지 않은 AI들이 추천한 집을 뗀다.
// 그 AI도 추천하지 않은 집이면, 그 집을 추천한 AI들이 추천한 다른 집을 뗀다.
export function aiReply(aiKey, wallItems, takenIndices, last) {
  const has = (i, k) => (wallItems[i]?.ais ?? []).includes(k), mad = has(last, aiKey);
  const rivals = AI_MODELS.filter(m => m.key !== aiKey && has(last, m.key) !== mad);
  const [pick] = wallItems.map((x, i) => ({ i, by: rivals.filter(m => has(i, m.key)), n: x.ai ?? 0 }))
    .filter(x => !takenIndices.includes(x.i) && !has(x.i, aiKey))
    .sort((a, b) => b.by.length - a.by.length || a.n - b.n || a.i - b.i);
  return pick ? { pick: pick.i, mad, by: pick.by } : null;
}
// 링크로 받은 결과에서 AI가 뗀 순서를 규칙대로 되살린다. 예전 규칙으로 만든 링크면 받은 집 목록을 그대로 쓴다.
// 둘 이상이 다 떼고 나면 AI 한 곳도 남은 집에서 하나를 뗀다. 여섯 AI가 가장 적게 추천한 집을, 그 집은 추천하지 않고 남은 다른 집을 가장 많이 추천한 AI가 뗀다.
// 다 떼고 남은 집만 보고 정하므로 누가 무엇을 뗐는지 드러나지 않는다. 고르는 것은 사람 몫이라 세 곳 이상 남았을 때만 뗀다.
export function aiJoin(state, wallItems) {
  const { items, agreed } = left(state);
  if (state.people < 2 || !agreed || items.length < 3) return null;
  const has = (i, k) => (wallItems[i]?.ais ?? []).includes(k);
  const [r] = items.filter(i => wallItems[i]?.ais?.length)
    .flatMap(i => AI_MODELS.filter(m => !has(i, m.key)).map(m => ({ pick: i, key: m.key, n: wallItems[i].ais.length, like: items.filter(x => has(x, m.key)).length })))
    .filter(x => x.like > 0).sort((a, b) => a.n - b.n || b.like - a.like || a.pick - b.pick);
  return r ? { key: r.key, pick: r.pick } : null;
}
export function replayAi(aiKey, wallItems, mine, torn) {
  const ai = [];
  mine.forEach((x, n) => { if (ai.length >= torn.length) return; const r = aiReply(aiKey, wallItems, [...mine.slice(0, n + 1), ...ai], x); if (r) ai.push(r.pick); });
  return ai.length === torn.length && ai.every(i => torn.includes(i)) ? ai : torn;
}
// 지금까지 뗀 집을 가장 적게 추천한 AI. 셋 이상이 같으면 편이 갈리지 않은 것으로 본다.
export function mySide(peeled, wallItems) {
  if (peeled.length < 2) return null;
  const rows = AI_MODELS.map(m => ({ ...m, hits: peeled.filter(i => (wallItems[i].ais ?? []).includes(m.key)).length }));
  const hits = Math.min(...rows.map(r => r.hits)), models = rows.filter(r => r.hits === hits);
  return models.length <= 2 && hits < peeled.length ? { models, hits } : null;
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
export function receiptData({ wallItems, state, pickIdx, aiDuel = null, vsBattle = null, joined = null }) {
  const total = wallItems.length, pickItem = wallItems[pickIdx];
  const anyPeeled = state.count.flatMap((n, i) => n > 0 ? [i] : []);
  const peeledCount = anyPeeled.length + (joined ? 1 : 0);
  const mode = vsBattle ? 'battle' : aiDuel ? 'duel' : state.people >= 2 ? 'group' : 'solo';
  const compat = mode === 'group' ? matchStats(state) : null;
  const publicOut = mode === 'group' ? (compat?.bothOut ?? []) : anyPeeled;
  // 2인 이상에서는 개인 비밀을 간접 노출하지 않도록 모두 함께 뗀 집(publicOut) 기준으로만 운 AI를 집계한다.
  const cry = cryAis(mode === 'group' ? publicOut : anyPeeled, wallItems);
  const droppedUnanimous = publicOut.filter(i => (wallItems[i]?.ai ?? 0) >= 6);
  let verdict = peeledCount === 0
    ? '아무것도 떼지 않고 바로 고른 집이에요.'
    : `${total}곳 중 ${peeledCount}곳이 떨어지고 살아남은 집이에요.`;
  if ((pickItem?.ai ?? 0) >= 6) {
    verdict = 'AI 6곳 만장일치 집이 끝까지 살아남았어요.';
  } else if (droppedUnanimous.length) {
    const names = droppedUnanimous.slice(0, 2).map(i => wallItems[i].shop).join(', ');
    verdict = `AI 6곳 만장일치 집(${names})을 떼고 골랐어요.`;
  } else if (mode === 'battle') {
    verdict = `나와 ${josa(vsBattle.aiModel.name, '이/가')} 번갈아 떼고 남은 집이에요.`;
  } else if (mode === 'group' && publicOut.length) {
    const who = state.people === 2 ? '둘 다' : '모두';
    const menuTxt = publicOut.slice(0, 3).map(i => wallItems[i].dish).join('·');
    verdict = `${who} 싫은 ${josa(menuTxt, '을/를')} 피해서 남은 집이에요.`;
  } else if ((pickItem?.ai ?? 0) <= 2 && anyPeeled.length > 0) {
    verdict = `AI 6곳 중 ${pickItem.ai}곳만 추천한 집이 끝까지 살아남았어요.`;
  }
  return { mode, total, peeledCount, publicOut, compat, cry, droppedUnanimous, verdict };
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
  else if (opts?.join && VALID_AI.has(opts.join.key)) base += `.w-${opts.join.key}-${opts.join.pick}`;
  if (typeof opts?.cafe === 'number' && opts.cafe >= 0) base += `.c${opts.cafe}`;
  return base;
}

export function unpack(text) {
  const m = /^#?([a-z0-9-]{1,60})\.([1-9])\.(\d{2,40})\.(\d{0,2})(?:\.(ai)|\.vs-([a-z]{2,10})-([0-9a-z]{0,12})|\.w-([a-z]{2,10})-(\d{1,2}))?(?:\.c(\d{1,2}))?$/.exec(text || '');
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
  if (m[8]) {
    const at = Number(m[9]);
    if (!VALID_AI.has(m[8]) || people < 2 || count[at] !== 0 || at === pick) return null;
    out.join = { key: m[8], pick: at };
  }
  if (m[10] !== undefined) out.cafe = Number(m[10]);
  return out;
}
