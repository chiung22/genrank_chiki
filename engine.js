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

// 링크: #벽이름.사람수.떼인수들.뽑힌번호   예) #sample.1.010000000100.
export const pack = (wall, s) => `${wall}.${s.people}.${s.count.join('')}.${s.pick ?? ''}`;

export function unpack(text) {
  const m = /^#?([a-z0-9-]{1,60})\.([1-9])\.(\d{2,40})\.(\d{0,2})$/.exec(text || '');
  if (!m) return null;
  const people = Number(m[2]), count = [...m[3]].map(Number), pick = m[4] === '' ? null : Number(m[4]);
  if (count.some(n => n > people)) return null;
  const state = { people, count, pick };
  if (pick !== null && !left(state).items.includes(pick)) return null;
  return { wall: m[1], state };
}
