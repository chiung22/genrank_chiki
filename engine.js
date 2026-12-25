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
    return { ...m, pct: Math.round((agree / total) * 100), killedRec, keptRec, totalRec };
  }).sort((a, b) => b.pct - a.pct || b.keptRec - a.keptRec);
  const best = scores[0], worst = scores[scores.length - 1];
  const kept = wallItems.map((_, i) => i).filter(i => !off.has(i));
  const bestKept = kept.filter(i => (wallItems[i].ais ?? []).includes(best.key));
  const pool = bestKept.length ? bestKept : kept;
  const pick = pool.sort((a, b) => (wallItems[b].ai ?? 0) - (wallItems[a].ai ?? 0))[0] ?? 0;
  return { best, worst, scores, pick };
}

// 링크: #벽이름.사람수.떼인수들.뽑힌번호[.ai]   예) #sample.1.010000000100.
export const pack = (wall, s, duel = false) => `${wall}.${s.people}.${s.count.join('')}.${s.pick ?? ''}${duel ? '.ai' : ''}`;

export function unpack(text) {
  const m = /^#?([a-z0-9-]{1,60})\.([1-9])\.(\d{2,40})\.(\d{0,2})(\.ai)?$/.exec(text || '');
  if (!m) return null;
  const people = Number(m[2]), count = [...m[3]].map(Number), pick = m[4] === '' ? null : Number(m[4]);
  if (count.some(n => n > people)) return null;
  const state = { people, count, pick };
  if (pick !== null && !left(state).items.includes(pick)) return null;
  return m[5] ? { wall: m[1], state, duel: true } : { wall: m[1], state };
}
